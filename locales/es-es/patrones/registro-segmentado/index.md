---
title: Registro segmentado
slug: registro-segmentado
category: distributed-systems
kind: pattern
summary: Divide un registro que crece sin parar en una secuencia de archivos de segmento acotados, para que los datos antiguos puedan borrarse un archivo a la vez y el arranque solo recorra el segmento más nuevo.
aliases:
  - Segmentos de registro
  - Registro rotativo
  - Segmented Log
  - Log Segments
  - Rolling Log
tags:
  - storage
  - log-management
  - recovery
  - distributed-systems
related:
  - registro-de-escritura-anticipada
  - marca-de-agua-baja
  - marca-de-agua-alta
  - registro-replicado
  - instantánea
  - fuente-de-eventos
  - particiones-fijas
---
# Registro segmentado

## Resumen

Un registro segmentado guarda un registro lógico como una serie de archivos físicos, cada uno con un rango contiguo de entradas. Las entradas nuevas van al segmento más nuevo, el activo; cuando llega a un límite de tamaño o de antigüedad, se cierra y empieza uno nuevo. Como los datos antiguos viven en archivos cerrados e inmutables, limpiar significa borrar archivos completos, y la recuperación solo necesita recorrer el activo.

## También conocido como

Segmentos de registro (Log Segments), registro rotativo (Rolling Log). Apache Kafka llama «rolar» (rolling) el registro al acto de empezar un segmento nuevo.

## Intención

Mantener manejable un [Registro de escritura anticipada](../registro-de-escritura-anticipada/) a medida que crece: hacer barata la limpieza, mantener rápida la recuperación y mantener los archivos individuales lo bastante pequeños como para copiarlos, verificarlos y razonar sobre ellos.

## Problema

Supón que un servicio de libro mayor de pagos anexa cada transferencia a un solo archivo de registro de escritura anticipada. Después de un mes, el archivo pesa 400 GB. Ahora duelen tres cosas.

Primero, la limpieza. Una instantánea nocturna captura los saldos del libro mayor, así que todo lo que hay en el registro antes de esa instantánea es redundante. Pero no puedes quitar de forma barata los primeros 390 GB de un archivo. Los sistemas operativos permiten truncar el final de un archivo, no el principio, así que tendrías que copiar los últimos 10 GB a un archivo nuevo e intercambiarlo, mientras siguen llegando escrituras.

Segundo, el arranque. El servidor debe encontrar el final del registro y la última entrada válida. Con un solo archivo gigante, encontrar dónde vive un índice dado implica recorrer desde el principio o mantener un índice separado que a su vez es costoso mantener correcto.

Tercero, las operaciones. Respaldar, replicar a un nuevo seguidor o verificar las sumas de verificación de un solo archivo enorme es lento y de todo o nada. Un solo bloque corrupto contamina todo.

## Contexto y fuerzas

- **Los registros solo crecen por el final.** Los anexados son secuenciales; el borrado ocurre al principio. Un solo archivo soporta bien lo primero y mal lo segundo.
- **Borrar un archivo es barato y atómico.** Reescribir el principio de un archivo grande no es ninguna de las dos cosas.
- **Los lectores necesitan acceso aleatorio por índice.** Los seguidores que se ponen al día y los consumidores que reproducen desde un offset deben encontrar rápido «la entrada 1 250 000».
- **Muchos archivos pequeños también cuestan algo.** Cada archivo abierto usa un descriptor y algo de memoria; demasiados segmentos hacen más lentos el listado del directorio y las búsquedas.
- **La recuperación debe seguir siendo correcta.** Solo el segmento activo puede tener una cola rota; los segmentos cerrados están completos por construcción.

## Solución

Divide el registro en segmentos. Cada segmento es un archivo nombrado según el índice de su primera entrada (su índice base), con ceros a la izquierda para que el orden léxico sea igual al orden numérico. Exactamente un segmento, el último, está activo y acepta anexados. Cuando el segmento activo excede un tamaño (o una antigüedad) configurado, el escritor lo cierra y abre un segmento nuevo cuyo índice base es el siguiente índice por escribir.

Los participantes son:

- **Segmento**: un archivo inmutable (una vez cerrado) que contiene las entradas desde su índice base hasta la entrada anterior al índice base del siguiente segmento.
- **Segmento activo**: el único segmento abierto para escritura.
- **Directorio de segmentos**: la lista ordenada de segmentos, reconstruida al arrancar solo a partir de los nombres de los archivos.
- **Búsqueda**: mapea un índice del registro al segmento que lo contiene, mediante una búsqueda binaria sobre los índices base.
- **Limpiador**: borra los segmentos completos cuyo último índice está por debajo de una [Marca de agua baja](../marca-de-agua-baja/).

El arranque se vuelve barato: lista el directorio, analiza los índices base a partir de los nombres y recorre solo el segmento activo para encontrar la última entrada y truncar cualquier cola rota. El último índice de cada segmento cerrado es simplemente el índice base del siguiente segmento menos uno.

## Estructura

```mermaid
flowchart LR
    W[Log writer] -->|append| A
    subgraph Log directory
      S1["00000000000000000001.log<br/>entries 1 to 48,211"]
      S2["00000000000000048212.log<br/>entries 48,212 to 97,530"]
      A["00000000000000097531.log<br/>active segment"]
    end
    R[Reader at index 60,000] -->|binary search on base index| S2
    C[Cleaner] -->|delete when below low-water mark| S1
```

El escritor solo toca el segmento activo. Un lector que pide el índice 60 000 encuentra el último segmento cuyo índice base es como mucho 60 000 (el segundo archivo) y lee hacia adelante desde ahí, cruzando a los segmentos posteriores según haga falta. El limpiador compara el último índice de cada segmento cerrado con la marca de agua baja y quita los archivos que quedan por completo debajo de ella. Los segmentos que atraviesan la marca se quedan, así que la limpieza es un poco conservadora pero nunca necesita reescribir un archivo.

## Ejemplo

El ejemplo guarda las entradas del libro mayor como JSON delimitado por saltos de línea para mantener el foco en la segmentación. En producción enmarcarías las entradas con longitudes y sumas de verificación y las vaciarías exactamente como muestra la entrada [Registro de escritura anticipada](../registro-de-escritura-anticipada/).

```typescript
import { appendFile, mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface Entry<T> {
  index: number;
  data: T;
}

interface Segment {
  baseIndex: number;
  lastIndex: number; // baseIndex - 1 when empty
  sizeBytes: number;
  path: string;
}

const SUFFIX = ".log";
const segmentName = (baseIndex: number): string => String(baseIndex).padStart(20, "0") + SUFFIX;

async function readSegment<T>(path: string): Promise<{ entries: Entry<T>[]; validBytes: number }> {
  const text = await readFile(path, "utf8");
  const entries: Entry<T>[] = [];
  let validBytes = 0;
  for (const line of text.split("\n")) {
    if (line === "") break;
    try {
      entries.push(JSON.parse(line) as Entry<T>);
      validBytes += Buffer.byteLength(line, "utf8") + 1;
    } catch {
      break; // torn tail from a crash mid-append
    }
  }
  return { entries, validBytes };
}

export class SegmentedLog<T> {
  private segments: Segment[] = [];

  private constructor(private readonly dir: string, private readonly maxSegmentBytes: number) {}

  static async open<T>(dir: string, maxSegmentBytes = 64 * 1024 * 1024): Promise<SegmentedLog<T>> {
    await mkdir(dir, { recursive: true });
    const log = new SegmentedLog<T>(dir, maxSegmentBytes);
    const bases = (await readdir(dir))
      .filter((name) => name.endsWith(SUFFIX))
      .map((name) => Number(name.slice(0, -SUFFIX.length)))
      .sort((a, b) => a - b);

    for (const [i, baseIndex] of bases.entries()) {
      const path = join(dir, segmentName(baseIndex));
      const next = bases[i + 1];
      if (next !== undefined) {
        // Closed segment: its range follows from the file names alone.
        const { size } = await stat(path);
        log.segments.push({ baseIndex, lastIndex: next - 1, sizeBytes: size, path });
      } else {
        // Active segment: the only one that needs a scan.
        const { entries, validBytes } = await readSegment<T>(path);
        const { size } = await stat(path);
        if (validBytes < size) {
          const valid = (await readFile(path)).subarray(0, validBytes);
          await writeFile(path, valid);
        }
        log.segments.push({ baseIndex, lastIndex: entries.at(-1)?.index ?? baseIndex - 1, sizeBytes: validBytes, path });
      }
    }
    return log;
  }

  get firstIndex(): number {
    return this.segments[0]?.baseIndex ?? 1;
  }

  get lastIndex(): number {
    return this.segments.at(-1)?.lastIndex ?? 0;
  }

  async append(data: T): Promise<Entry<T>> {
    let active = this.segments.at(-1);
    if (!active || active.sizeBytes >= this.maxSegmentBytes) active = this.roll();
    const entry: Entry<T> = { index: this.lastIndex + 1, data };
    const line = JSON.stringify(entry) + "\n";
    await appendFile(active.path, line, "utf8"); // flush omitted; see Write-Ahead Log
    active.lastIndex = entry.index;
    active.sizeBytes += Buffer.byteLength(line, "utf8");
    return entry;
  }

  /** Reads up to maxEntries starting at fromIndex, crossing segment boundaries. */
  async read(fromIndex: number, maxEntries: number): Promise<Entry<T>[]> {
    const result: Entry<T>[] = [];
    for (let i = this.findSegment(fromIndex); i >= 0 && i < this.segments.length; i++) {
      const { entries } = await readSegment<T>(this.segments[i]!.path);
      for (const entry of entries) {
        if (entry.index < fromIndex) continue;
        result.push(entry);
        if (result.length === maxEntries) return result;
      }
    }
    return result;
  }

  /** Deletes closed segments whose entries are all below lowWaterMark. */
  async removeSegmentsBelow(lowWaterMark: number): Promise<number> {
    let removed = 0;
    while (this.segments.length > 1 && this.segments[0]!.lastIndex < lowWaterMark) {
      const [oldest] = this.segments.splice(0, 1);
      await unlink(oldest!.path);
      removed++;
    }
    return removed;
  }

  private roll(): Segment {
    const segment: Segment = {
      baseIndex: this.lastIndex + 1,
      lastIndex: this.lastIndex,
      sizeBytes: 0,
      path: join(this.dir, segmentName(this.lastIndex + 1)),
    };
    this.segments.push(segment);
    return segment;
  }

  private findSegment(index: number): number {
    let lo = 0;
    let hi = this.segments.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.segments[mid]!.baseIndex <= index) {
        found = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return found === -1 && this.segments.length > 0 ? 0 : found;
  }
}
```

Aquí el libro mayor anexa transferencias, en algún momento se toma una instantánea, y luego el limpiador quita cada segmento que la instantánea volvió redundante.

```typescript
interface Transfer {
  transferId: string;
  fromAccount: string;
  toAccount: string;
  amountCents: number;
}

declare function saveBalancesSnapshot(upToIndex: number): Promise<void>;

const ledgerLog = await SegmentedLog.open<Transfer>("/var/lib/ledger/log", 16 * 1024 * 1024);

await ledgerLog.append({ transferId: "t-1001", fromAccount: "acc-17", toAccount: "acc-42", amountCents: 12_500 });
await ledgerLog.append({ transferId: "t-1002", fromAccount: "acc-42", toAccount: "acc-08", amountCents: 3_000 });

// A follower that is behind asks for entries from its last known index.
const batch = await ledgerLog.read(1, 500);
console.log("sending " + batch.length + " entries to follower");

// After a snapshot covers everything up to lastIndex, older segments are redundant.
const snapshotIndex = ledgerLog.lastIndex;
await saveBalancesSnapshot(snapshotIndex);
const removed = await ledgerLog.removeSegmentsBelow(snapshotIndex + 1);
console.log("removed " + removed + " segments; log now starts at " + ledgerLog.firstIndex);
```

Observa que `removeSegmentsBelow` nunca toca el segmento activo, y nunca borra un segmento que todavía contiene una entrada en la marca o por encima de ella. Si la instantánea cubría el índice 97 600 y el segmento activo empezaba en 97 531, las entradas 97 531 a 97 600 se quedan en disco hasta que ese segmento se cierre y una limpieza posterior lo quite.

## Cuándo usarlo

- Ejecutas un [Registro de escritura anticipada](../registro-de-escritura-anticipada/) o un [Registro replicado](../registro-replicado/) que vive más que un intervalo entre puntos de control.
- Necesitas descartar con regularidad los datos antiguos del registro, por instantánea, por tiempo de retención o por límite de tamaño.
- Los lectores (seguidores, consumidores, recuperación) deben poder buscar índices arbitrarios de forma eficiente.
- Quieres enviar, archivar o verificar los datos del registro en trozos independientes y acotados, por ejemplo, subiendo los segmentos cerrados a un almacenamiento de objetos.
- El tiempo de arranque importa, y quieres que la recuperación inspeccione solo el archivo más nuevo.

## Cuándo no usarlo

- El registro es de vida corta y siempre pequeño, como un registro que se reproduce por completo y se borra después de cada trabajo por lotes. Un solo archivo es más simple.
- Quieres dividir los datos por clave para que distintos escritores y lectores trabajen de forma independiente. Eso es particionar, como en [Particiones fijas](../particiones-fijas/) o [Particiones por rango de claves](../particiones-por-rango-de-claves/); cada partición tiene entonces su propio registro segmentado.
- Necesitas quitar entradas individuales de en medio del registro, por ejemplo, para olvidar los datos de un cliente. La segmentación borra rangos desde el frente; la eliminación a nivel de registro individual necesita compactación del registro (reescribir los segmentos sin las claves obsoletas) o cifrado con claves que se pueden borrar.
- Solo necesitas archivos de log de texto rotativos para el diagnóstico de la aplicación. Las herramientas estándar de [rotación de logs](https://en.wikipedia.org/wiki/Log_rotation) lo resuelven sin la maquinaria de indexación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los datos antiguos se quitan borrando archivos, lo cual es barato y atómico | Más archivos que abrir, listar y gestionar |
| La recuperación recorre solo el segmento activo | La granularidad de la limpieza es un segmento completo, así que algunos datos redundantes se quedan |
| La búsqueda por índice es una búsqueda binaria sobre una lista corta | Las lecturas que abarcan varios segmentos deben cruzar fronteras de archivos |
| Los segmentos cerrados son inmutables, fáciles de copiar, cachear y archivar | El tamaño del segmento es un parámetro más que ajustar |
| La corrupción queda contenida en un segmento | Rolar agrega una pequeña pausa y una actualización del directorio al camino de escritura |

La tensión central es el tamaño del segmento. Los segmentos pequeños hacen precisa la limpieza y rápida la recuperación, pero multiplican los descriptores de archivos y las búsquedas. Los segmentos grandes mantienen bajo el número de archivos, pero retienen datos redundantes por más tiempo y hacen más lento recorrer el segmento activo al arrancar. Un punto de partida común está entre decenas de megabytes y un gigabyte, elegido para que la limpieza de un día quite un puñado de archivos, no miles. Agrega también un límite de antigüedad, para que un registro tranquilo rote igualmente y sus datos antiguos puedan irse con el tiempo.

## Notas de implementación

- **Nombra los segmentos por índice base.** Los índices base con ceros a la izquierda hacen del listado del directorio un mapa completo y ordenado del registro, sin un archivo de metadatos separado que mantener consistente.
- **Mantén un índice de offsets por segmento.** Kafka guarda junto a cada segmento un archivo de índice disperso que mapea algunos offsets de entradas a posiciones en bytes, para que un lector pueda saltar a la mitad de un segmento en lugar de recorrerlo.
- **Vacía el directorio al rolar.** Crear un archivo de segmento nuevo cambia el directorio; en Linux, llama a `fsync` sobre el directorio para que el archivo nuevo sobreviva a una caída.
- **Preasigna si puedes.** Algunos sistemas crean los archivos de segmento con su tamaño completo desde el principio (los archivos WAL de PostgreSQL tienen un tamaño fijo), lo que evita actualizaciones de metadatos del sistema de archivos en cada anexado.
- **Nunca dejes que el limpiador compita con el lector.** Un seguidor puede estar leyendo un segmento justo cuando el limpiador lo borra. En los sistemas POSIX, un archivo abierto sigue siendo legible después de desvincularlo, pero un lector que lo abre por nombre después del borrado fallará. Coordina mediante la [Marca de agua baja](../marca-de-agua-baja/): los lectores por debajo de ella deben cambiar a una instantánea.
- **Prueba las fronteras.** Ejercita lecturas que empiezan exactamente en un índice base, en la última entrada de un segmento y a través de varios segmentos; provoca una caída justo después de rolar.

## Usos conocidos

- Apache Kafka guarda cada partición como archivos de segmento nombrados por offset base, controlados por ajustes como `log.segment.bytes` y `log.roll.ms`, y borra o compacta segmentos completos según la política de retención.
- PostgreSQL divide su WAL en archivos de segmento de tamaño fijo, de 16 MB por defecto, y los recicla o los quita después de los puntos de control.
- El registro de confirmaciones de Apache Cassandra está hecho de segmentos que se descartan una vez que todos los datos que contienen se vaciaron a SSTables.
- El registro de escritura anticipada de etcd es una secuencia de archivos, y los archivos más antiguos se liberan una vez que una instantánea los cubre.

## Patrones relacionados

- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): el registro que la segmentación vuelve manejable.
- [Marca de agua baja](../marca-de-agua-baja/): decide qué segmentos es seguro borrar.
- [Marca de agua alta](../marca-de-agua-alta/): acota lo que pueden ver los lectores, normalmente dentro del segmento activo.
- [Registro replicado](../registro-replicado/): los seguidores obtienen datos de registros segmentados y mantienen los suyos.
- [Instantánea](../instantánea/): el punto de control que vuelve redundantes los segmentos antiguos.
- [Fuente de eventos](../fuente-de-eventos/): los almacenes de eventos a menudo usan almacenamiento segmentado por debajo.
- [Particiones fijas](../particiones-fijas/): divide los datos por clave entre registros, que es un eje distinto de dividir un registro por posición.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulo «Segmented Log». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Segmented Log», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/segmented-log.html>
- Documentación de Apache Kafka, en especial las secciones sobre la configuración del registro y la implementación del registro. <https://kafka.apache.org/documentation/>
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly, 2014.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 3 (segmentos de registro y compactación). <https://dataintensive.net/>
- Documentación de PostgreSQL, «WAL Configuration». <https://www.postgresql.org/docs/current/wal-configuration.html>
- Documentación de Apache Cassandra, «Storage Engine». <https://cassandra.apache.org/doc/latest/cassandra/architecture/storage-engine.html>
- Código fuente de etcd, el paquete `wal`. <https://github.com/etcd-io/etcd/tree/main/server/storage/wal>
