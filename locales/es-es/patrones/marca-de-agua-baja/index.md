---
title: Marca de agua baja
slug: marca-de-agua-baja
category: distributed-systems
kind: pattern
summary: Sigue el índice más bajo del registro que alguien todavía necesita, y trata todo lo que esté por debajo como seguro de descartar.
aliases:
  - Marca baja
  - Offset de inicio del registro
  - Low-Water Mark
  - Low Watermark
  - Log Start Offset
tags:
  - log-management
  - storage
  - replication
  - distributed-systems
related:
  - registro-de-escritura-anticipada
  - registro-segmentado
  - marca-de-agua-alta
  - registro-replicado
  - instantánea
  - líder-y-seguidores
  - lecturas-en-seguidores
---
# Marca de agua baja

## Resumen

Una marca de agua baja es un índice dentro de un registro que dice «nada por debajo de este punto se necesita ya». Todo lo que está debajo de la marca está cubierto por una instantánea, ya salió de una ventana de retención o ya lo consumió cada lector que importa, así que un limpiador puede borrarlo. El patrón convierte la limpieza del registro de una suposición en una regla sobre la que todo el sistema puede razonar.

## También conocido como

Marca baja (Low Watermark). Apache Kafka la expone por partición como el offset de inicio del registro (log start offset). En las implementaciones de Raft suele aparecer como el último índice incluido de la instantánea.

## Intención

Permitir que un [Registro de escritura anticipada](../registro-de-escritura-anticipada/) se reduzca de forma segura: calcular, a partir de todo lo que todavía depende del registro, el índice más bajo que debe conservarse, y permitir que solo se quiten las entradas por debajo de ese índice.

## Problema

Imagina un servicio de emparejamiento de órdenes de tres nodos que replica su registro desde un líder hacia dos seguidores. Cada 10 minutos, cada nodo toma una instantánea de su libro de órdenes. El registro en disco sigue creciendo, así que una persona ingeniera agrega un cron job que borra los segmentos del registro más antiguos que la última instantánea.

Funciona durante semanas. Luego un seguidor se pausa para una actualización del kernel que toma 25 minutos. Mientras está caído, el líder toma dos instantáneas y borra el registro detrás de ellas. Cuando el seguidor vuelve y pide las entradas desde el índice 1 804 220 en adelante, ya no existen. El líder no puede ayudar, el seguidor no puede ponerse al día, y alguien de operaciones tiene que reconstruirlo a mano a las 3 de la mañana.

El error opuesto es igual de real. Un slot de replicación de PostgreSQL de una réplica de analítica dada de baja impide que el primario quite cualquier WAL que no haya consumido. Nadie se da cuenta hasta que el disco del primario se llena y la base de datos deja de aceptar escrituras.

Ambos fallos vienen del mismo hueco: ningún valor único y explícito dice hasta dónde debe llegar el registro, calculado a partir de quién todavía lo necesita.

## Contexto y fuerzas

- **Los discos son finitos.** Un registro que nunca se limpia tarde o temprano detiene el servicio.
- **Varias partes dependen de las entradas antiguas.** La recuperación necesita las entradas posteriores a la última instantánea; los seguidores rezagados necesitan las entradas que no han obtenido; los consumidores necesitan las entradas que no han procesado.
- **Algunos dependientes no deberían tener veto.** Un seguidor que lleva un día desconectado debería reconstruirse a partir de una instantánea, no tener permitido fijar el registro para siempre.
- **La limpieza debería ser barata.** Borrar entradas individuales es costoso; borrar archivos completos no.
- **Las marcas no deben retroceder.** Una vez que se borran las entradas no pueden volver, así que cualquier valor calculado después del borrado debe ser al menos tan alto como antes.

## Solución

Mantén una marca de agua baja por registro. Calcúlala periódicamente como el mínimo de las posiciones que todavía importan, acótala para que nunca disminuya y deja que un limpiador en segundo plano borre todo lo que esté estrictamente por debajo de ella.

Hay dos formas comunes de calcularla, y muchos sistemas las combinan:

- **Basada en instantáneas.** Después de una instantánea que incluye cada entrada hasta el índice N, la recuperación ya no necesita las entradas 1 a N, así que la marca candidata es N + 1. Raft, etcd y Apache ZooKeeper funcionan así.
- **Basada en tiempo o en tamaño.** Las entradas más antiguas que un periodo de retención, o que exceden un presupuesto de tamaño total, quedan debajo de la marca sin importar quién las haya leído. La retención por defecto de Kafka funciona así, porque se espera que los consumidores se mantengan al día o pierdan datos.

Encima de cualquiera de las dos, un líder que transmite su registro a seguidores o consumidores baja la candidata a la posición más antigua que todavía se está leyendo, pero solo para los lectores que están activos y no demasiado atrasados. Los lectores que pasan de un tope pierden su veto y deben ponerse al día a partir de una instantánea.

Los participantes son:

- **Registro**: normalmente un [Registro segmentado](../registro-segmentado/), para que la limpieza quite archivos completos.
- **Almacén de instantáneas**: informa del índice que cubre la última instantánea durable.
- **Rastreador de progreso**: informa del siguiente índice que leerá cada seguidor o consumidor, y cuándo se le vio por última vez.
- **Calculador de la marca de agua baja**: combina esas entradas con la política (tope de rezago, tiempo límite de inactividad, retención) en un solo índice.
- **Limpiador**: aplica la marca al registro e informa de qué la limitó, para que quienes operan puedan ver por qué el disco no se reduce.

## Estructura

```mermaid
flowchart LR
    D["Deleted segments<br/>(below low-water mark)"] --- L["Low-water mark<br/>first index kept"]
    L --- K["Entries kept for recovery<br/>and lagging followers"]
    K --- H["High-water mark<br/>last committed index"]
    H --- U["Uncommitted tail"]
```

Lee el registro de izquierda a derecha. Todo lo que está antes de la marca de agua baja ya no existe. Entre la marca de agua baja y la [Marca de agua alta](../marca-de-agua-alta/) están las entradas confirmadas que todavía se conservan, ya sea porque la última instantánea no las incluye o porque un seguidor todavía las necesita. Después de la marca de agua alta están las entradas que existen en el líder pero todavía no están confirmadas. Ambas marcas solo se mueven hacia la derecha.

## Ejemplo

El limpiador de abajo se ejecuta en un líder de un servicio de emparejamiento de órdenes. Empieza desde la instantánea, baja la marca para los seguidores activos que están dentro del tope de rezago, nunca mueve la marca hacia atrás e informa de qué entrada la limitó.

```typescript
export interface TruncatableLog {
  readonly firstIndex: number;
  readonly lastIndex: number;
  removeSegmentsBelow(lowWaterMark: number): Promise<number>;
}

export interface SnapshotStore {
  latest(): Promise<{ lastIncludedIndex: number } | undefined>;
}

export interface ReaderProgress {
  readerId: string;
  nextIndex: number; // next entry this reader will request
  lastSeenAt: number; // epoch milliseconds
}

export interface CleanerOptions {
  maxLagEntries: number; // readers further behind must use a snapshot
  staleReaderMs: number; // readers silent this long lose their veto
  now?: () => number;
}

export interface CleanResult {
  lowWaterMark: number;
  limitedBy: string;
  segmentsRemoved: number;
}

export class LogCleaner {
  private lowWaterMark: number;
  private readonly now: () => number;

  constructor(
    private readonly log: TruncatableLog,
    private readonly snapshots: SnapshotStore,
    private readonly readers: () => ReaderProgress[],
    private readonly options: CleanerOptions,
  ) {
    this.lowWaterMark = log.firstIndex;
    this.now = options.now ?? Date.now;
  }

  get current(): number {
    return this.lowWaterMark;
  }

  async runOnce(): Promise<CleanResult> {
    const snapshot = await this.snapshots.latest();
    if (!snapshot) {
      return { lowWaterMark: this.lowWaterMark, limitedBy: "no snapshot yet", segmentsRemoved: 0 };
    }

    let candidate = snapshot.lastIncludedIndex + 1;
    let limitedBy = "snapshot";
    const now = this.now();

    for (const reader of this.readers()) {
      const active = now - reader.lastSeenAt <= this.options.staleReaderMs;
      const withinLag = this.log.lastIndex - reader.nextIndex <= this.options.maxLagEntries;
      if (active && withinLag && reader.nextIndex < candidate) {
        candidate = reader.nextIndex;
        limitedBy = "reader " + reader.readerId;
      }
    }

    if (candidate <= this.lowWaterMark) {
      return { lowWaterMark: this.lowWaterMark, limitedBy, segmentsRemoved: 0 };
    }
    this.lowWaterMark = candidate; // monotonic: only ever moves forward
    const segmentsRemoved = await this.log.removeSegmentsBelow(candidate);
    return { lowWaterMark: candidate, limitedBy, segmentsRemoved };
  }

  start(intervalMs: number, onResult: (result: CleanResult) => void): () => void {
    let running = false;
    const timer = setInterval(async () => {
      if (running) return; // skip a tick rather than overlap
      running = true;
      try {
        onResult(await this.runOnce());
      } catch (error) {
        console.error("log cleaner failed", error);
      } finally {
        running = false;
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }
}
```

El líder conecta el limpiador con su registro, su almacén de instantáneas y el progreso de los seguidores que ya rastrea para la replicación. Cuando un seguidor pide una entrada por debajo de la marca de agua baja, el líder responde con una instantánea en su lugar.

```typescript
declare const orderLog: TruncatableLog & { read(from: number, max: number): Promise<unknown[]> };
declare const snapshotStore: SnapshotStore & { open(): Promise<ReadableStream<Uint8Array>> };
declare const followerProgress: Map<string, ReaderProgress>;

const cleaner = new LogCleaner(orderLog, snapshotStore, () => [...followerProgress.values()], {
  maxLagEntries: 5_000_000,
  staleReaderMs: 15 * 60_000,
});

const stopCleaner = cleaner.start(30_000, (result) => {
  if (result.segmentsRemoved > 0 || result.limitedBy.startsWith("reader")) {
    console.info("low-water mark " + result.lowWaterMark + " (limited by " + result.limitedBy + ")");
  }
});

type FetchReply =
  | { kind: "entries"; entries: unknown[] }
  | { kind: "install-snapshot"; stream: ReadableStream<Uint8Array> };

async function handleFetch(followerId: string, fromIndex: number): Promise<FetchReply> {
  followerProgress.set(followerId, { readerId: followerId, nextIndex: fromIndex, lastSeenAt: Date.now() });
  if (fromIndex < cleaner.current) {
    return { kind: "install-snapshot", stream: await snapshotStore.open() };
  }
  return { kind: "entries", entries: await orderLog.read(fromIndex, 1_000) };
}

process.once("SIGTERM", stopCleaner);
```

El seguidor de la historia del problema, de vuelta después de 25 minutos, o sigue dentro del tope de rezago (y su posición retuvo el registro para él) o lo superó (y recibe una instantánea). De cualquier forma, se recupera sin intervención humana.

## Cuándo usarlo

- Mantienes un [Registro de escritura anticipada](../registro-de-escritura-anticipada/) o un [Registro replicado](../registro-replicado/) y debes recuperar espacio mientras el sistema se ejecuta.
- Tomas instantáneas periódicas y quieres que la recuperación empiece a partir de ellas.
- Los seguidores, las réplicas o los consumidores leen tu registro a velocidades distintas, y algunos pueden desconectarse durante un rato.
- Necesitas explicarles a quienes operan por qué el registro se reduce o no.
- Tu registro es de solo anexado y se guarda en segmentos, así que descartar un prefijo es barato.

## Cuándo no usarlo

- El registro es el registro permanente y nunca debe truncarse, como en un almacén de [Fuente de eventos](../fuente-de-eventos/) o una pista de auditoría. Ahí las instantáneas aceleran las lecturas pero no autorizan el borrado.
- Necesitas decidir qué entradas pueden ver los lectores. Eso es la [Marca de agua alta](../marca-de-agua-alta/), que marca el punto de confirmación en el otro extremo del registro.
- Necesitas quitar registros específicos, no un prefijo: por ejemplo, los valores reemplazados de cada clave. Eso es la compactación del registro por clave, que reescribe los segmentos.
- Estás rastreando el progreso en tiempo de evento en un procesador de flujos (la «watermark» de Apache Flink o Apache Beam). Ese es un concepto distinto que de casualidad comparte nombre: estima lo completa que está la entrada, no qué puede borrarse.
- Cada lector es un consumidor durable cuyos datos nunca deben perderse, y no puedes permitirte un camino de instantáneas. Entonces la retención debe seguir al consumidor más lento, y deberías alertar sobre el rezago en lugar de ponerle un tope.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El uso del disco está acotado y es predecible | La limpieza es solo tan reciente como la última instantánea |
| Un solo valor explicable gobierna el borrado | Los lectores que pasan del tope necesitan una transferencia de instantánea, lo cual es costoso |
| Los seguidores rezagados pueden protegerse de forma deliberada | Retener la marca por los lectores intercambia espacio en disco por su conveniencia |
| Funciona de forma natural con los registros segmentados | Las marcas basadas en instantáneas requieren instantáneas deterministas y consistentes |
| Las marcas monotónicas simplifican el razonamiento y las pruebas | Un proceso en segundo plano más que supervisar y ajustar |

La tensión central está entre recuperar espacio y atender a los lectores lentos. Una marca que solo sigue a la instantánea mantiene los discos pequeños, pero obliga a cada seguidor rezagado a pasar por una transferencia completa de instantánea, que puede ser mucho más grande que el registro que se perdió. Una marca que espera a cada lector es amable con los seguidores hasta que uno de ellos muere y el disco se llena. Un tope de rezago (en entradas, bytes o tiempo) y un tiempo límite de inactividad te dan una perilla explícita entre ambos extremos. El ajuste `max_slot_wal_keep_size` de PostgreSQL existe exactamente por esta razón.

## Notas de implementación

- **Primero la instantánea, luego avanza.** Solo sube la marca después de que la instantánea sea durable, incluida una entrada de directorio vaciada. Una marca que se adelanta a una instantánea perdida pierde datos.
- **Nunca retrocedas.** Persiste la marca, o derívala del primer segmento restante al arrancar, y acota cada candidata calculada para que sea al menos el valor actual.
- **Informa de qué limita la marca.** «Limitada por el lector follower-3» en un panel ahorra mucha depuración cuando los discos crecen.
- **Acota las transferencias de instantáneas.** Instalar una instantánea compite por el ancho de banda con la replicación normal. Transmítela en trozos y limita su tasa.
- **Combínala con la retención.** La retención basada en tiempo les da a los consumidores una garantía predecible («7 días de historia»), mientras que las marcas basadas en instantáneas protegen la recuperación. Muchos sistemas conservan la más tardía de las dos.
- **Prueba el borde.** Simula un seguidor que se detiene justo debajo del tope, uno justo arriba, y uno que vuelve exactamente cuando se está borrando su segmento.

## Usos conocidos

- El artículo de Raft describe la compactación del registro mediante instantáneas: una vez que se escribe una instantánea, el registro hasta su último índice incluido puede descartarse, y los seguidores rezagados reciben la instantánea mediante una llamada InstallSnapshot.
- etcd toma instantáneas de Raft y libera los archivos más antiguos del registro de escritura anticipada; por separado, su almacén de clave-valor compacta la historia de revisiones por debajo de una revisión elegida.
- Apache ZooKeeper escribe instantáneas y registros de transacciones periódicos, y sus ajustes de purga quitan los antiguos mientras conservan un número configurado de instantáneas recientes.
- Apache Kafka avanza el offset de inicio del registro de cada partición mediante la retención basada en tiempo o en tamaño, o de forma explícita mediante la API DeleteRecords.
- PostgreSQL quita o recicla los segmentos del WAL después de los puntos de control, conserva WAL extra para los slots de replicación y limita esa retención con `max_slot_wal_keep_size`.

## Patrones relacionados

- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): el registro cuyo prefijo la marca de agua baja te permite descartar.
- [Registro segmentado](../registro-segmentado/): hace que descartar un prefijo sea cuestión de borrar archivos.
- [Marca de agua alta](../marca-de-agua-alta/): el punto de confirmación en el otro extremo; la marca de agua baja siempre está en ella o por debajo.
- [Instantánea](../instantánea/): el punto de control que vuelve redundantes las entradas antiguas.
- [Registro replicado](../registro-replicado/): los seguidores rezagados en un registro replicado son la razón principal para retener la marca.
- [Líder y seguidores](../líder-y-seguidores/): el líder rastrea el progreso de los seguidores y les sirve instantáneas a los que se quedaron atrás.
- [Lecturas en seguidores](../lecturas-en-seguidores/): los seguidores que atienden lecturas deben mantenerse razonablemente al día, lo que hace visibles los topes de rezago para las personas usuarias.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulo «Low-Water Mark». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Low-Water Mark», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/low-watermark.html>
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX Annual Technical Conference, 2014, sección 7 sobre la compactación del registro. <https://raft.github.io/raft.pdf>
- Diego Ongaro, *Consensus: Bridging Theory and Practice*, tesis doctoral, Stanford University, 2014.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Documentación de etcd, «Maintenance» (compactación de la historia y desfragmentación). <https://etcd.io/docs/v3.5/op-guide/maintenance/>
- Documentación de PostgreSQL, configuración de «Replication», incluido `max_slot_wal_keep_size`. <https://www.postgresql.org/docs/current/runtime-config-replication.html>
- Documentación de Apache Kafka, ajustes de retención del registro. <https://kafka.apache.org/documentation/>
