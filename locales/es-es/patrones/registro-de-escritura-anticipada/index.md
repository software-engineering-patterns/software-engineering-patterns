---
title: Registro de escritura anticipada
slug: registro-de-escritura-anticipada
category: distributed-systems
kind: pattern
summary: Registra cada cambio de estado de forma durable en un registro de solo anexado antes de aplicarlo, para que un proceso caído pueda reconstruir su estado reproduciendo el registro.
aliases:
  - Registro de confirmaciones
  - Registro de rehacer
  - Write-Ahead Log
  - WAL
  - Commit Log
  - Redo Log
tags:
  - durability
  - storage
  - recovery
  - distributed-systems
related:
  - registro-segmentado
  - marca-de-agua-baja
  - marca-de-agua-alta
  - registro-replicado
  - fuente-de-eventos
  - instantánea
  - captura-de-datos-de-cambios
  - líder-y-seguidores
---
# Registro de escritura anticipada

## Resumen

Un registro de escritura anticipada (WAL, por sus siglas en inglés) es un archivo de solo anexado donde un servidor registra cada cambio que pretende hacer, y obliga a que ese registro llegue al almacenamiento estable, antes de tocar sus estructuras de datos principales. Si el proceso se cae, lee el registro al reiniciar y reproduce los cambios para llegar al mismo estado que les había prometido a quienes llaman. Casi todas las bases de datos, los brokers de mensajes y los sistemas de consenso de los que dependes están construidos sobre uno.

## También conocido como

WAL, registro de confirmaciones (Commit Log, el nombre que usa Apache Cassandra y, en sentido amplio, Apache Kafka), registro de rehacer (Redo Log, el nombre que usa el motor de almacenamiento InnoDB de MySQL) y diario (Journal, en los sistemas de archivos).

## Intención

Garantizar la [durabilidad](https://en.wikipedia.org/wiki/Durability_(database_systems)) sin pagar el coste de escribir estructuras de datos complejas en disco en cada cambio: hacer durable un anexado secuencial barato, confirmarle al cliente y actualizar después las estructuras costosas, sabiendo que siempre pueden reconstruirse a partir del registro.

## Problema

Imagina un servicio de inventario que guarda los niveles de existencias en un mapa en memoria, porque las reservas deben ser rápidas. Una clienta reserva las últimas tres unidades de una tetera popular. El servicio actualiza el mapa, responde «reservado» y, un segundo después, la máquina pierde la energía. Al reiniciar, el mapa desapareció. Si el servicio había estado escribiendo periódicamente el mapa en disco, ahora tiene una copia de hace 30 segundos, que dice que las teteras siguen disponibles. Las vas a vender dos veces.

El arreglo obvio, escribir todo el mapa (o una página de un árbol B, o un índice) en disco después de cada cambio, es lento y aun así inseguro. Las estructuras de datos en disco abarcan muchos bloques, y una caída a la mitad de una actualización de varios bloques deja una estructura rota, mitad antigua y mitad nueva, que puede que ni siquiera se pueda analizar. Las escrituras aleatorias a páginas dispersas también son mucho más lentas que las escrituras secuenciales, tanto en discos giratorios como en SSD.

Así que necesitas dos cosas que tiran en sentidos opuestos: cada cambio confirmado debe sobrevivir a una caída, y la estructura de datos principal debe actualizarse de forma perezosa y en bloque. El registro de escritura anticipada las reconcilia.

## Contexto y fuerzas

- **Confirmado significa durable.** Una vez que le dices «listo» a quien llama, una caída no debe deshacerlo. Eso requiere un [fsync](https://en.wikipedia.org/wiki/Sync_(Unix)) exitoso (o un vaciado equivalente) antes de la respuesta.
- **Las escrituras secuenciales son baratas; las aleatorias no.** Anexar al final de un archivo es la escritura durable más rápida que ofrece un dispositivo de almacenamiento.
- **Las caídas pasan en el peor momento.** Un corte de energía puede interrumpir una escritura a la mitad, dejando un registro parcial al final de un archivo.
- **El tiempo de recuperación importa.** Un registro que crece para siempre tarda para siempre en reproducirse.
- **El orden importa.** Reproducir «reserva 3» antes de «fija las existencias en 10» da una respuesta distinta que al revés. El registro debe conservar el orden en que se aceptaron los cambios.
- **El rendimiento también importa.** Llamar a fsync una vez por solicitud puede limitarte a unos cuantos cientos o unos cuantos miles de escrituras por segundo, según el dispositivo.

## Solución

Antes de cambiar el estado, serializa el cambio como una entrada de registro, anéxala al final de un solo archivo y vacía ese archivo al almacenamiento estable. Solo después de que el vaciado tiene éxito aplicas el cambio al estado en memoria (o a las páginas en disco) y respondes. Al arrancar, lee el registro desde el principio, aplica en orden cada entrada completa y descarta cualquier entrada incompleta al final, ya que nunca se confirmó.

Los participantes son:

- **Entrada de registro**: una descripción autocontenida de un cambio, con un índice monotónicamente creciente (a veces llamado número de secuencia del registro, o LSN) y una suma de verificación para que la recuperación pueda detectar una escritura rota.
- **Escritor del registro**: anexa las entradas en orden, las vacía y asigna los índices. Exactamente un escritor por registro, para que el orden en disco sea el orden de aceptación.
- **Máquina de estados**: el mapa en memoria, el árbol B o el índice que protege el registro. Debe aplicar las entradas de forma determinista: las mismas entradas en el mismo orden siempre producen el mismo estado.
- **Lector de recuperación**: al reiniciar, recorre el registro, verifica las sumas de verificación, reproduce las entradas válidas en la máquina de estados y trunca la cola corrupta.
- **Punto de control**: una instantánea periódica de la máquina de estados, etiquetada con el último índice del registro que incluye, para que la recuperación pueda empezar desde la instantánea en lugar de desde el principio de los tiempos.

El registro es la fuente de verdad de la historia reciente del servidor; las estructuras de datos son una caché del efecto del registro. Esa inversión es el núcleo del patrón, y es la misma idea que hace funcionar la [Fuente de eventos](../fuente-de-eventos/) a nivel de aplicación.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Inventory server
    participant W as Write-ahead log
    participant D as Disk
    participant M as In-memory state
    C->>S: reserve(sku, 3)
    S->>S: validate against current state
    S->>W: append entry #42
    W->>D: write + fsync
    D-->>W: durable
    S->>M: apply entry #42
    S-->>C: reserved
    Note over S,D: After a crash: read log, verify checksums, replay entries 1..42 into M
```

El servidor valida la solicitud contra el estado actual, pero todavía no muta ese estado. Anexa la entrada y espera el vaciado. Solo entonces aplica el cambio y responde. Si la caída ocurre antes del vaciado, el cliente nunca recibió una respuesta y la entrada está ausente o rota; la recuperación la descarta. Si la caída ocurre después del vaciado, la recuperación reproduce la entrada y el estado coincide con lo que se le dijo al cliente.

## Ejemplo

El registro de abajo enmarca cada entrada como una longitud de 4 bytes, una [verificación de redundancia cíclica](https://en.wikipedia.org/wiki/Cyclic_redundancy_check) (CRC-32) de 4 bytes y una carga JSON. La recuperación se detiene en el primer marco que está incompleto o falla su suma de verificación y trunca el archivo ahí. Los anexados se serializan mediante una cadena de promesas para que el orden de los índices y el orden en el archivo siempre coincidan.

```typescript
import { open, readFile, truncate, type FileHandle } from "node:fs/promises";

export type InventoryCommand =
  | { type: "set-stock"; sku: string; quantity: number }
  | { type: "reserve"; sku: string; orderId: string; quantity: number };

export interface LogEntry {
  index: number;
  command: InventoryCommand;
}

const HEADER_BYTES = 8;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export class WriteAheadLog {
  private tail: Promise<unknown> = Promise.resolve();

  private constructor(private readonly handle: FileHandle, private nextIndex: number) {}

  /** Replays every valid entry through apply, drops a torn tail, and opens for appending. */
  static async open(path: string, apply: (entry: LogEntry) => void): Promise<WriteAheadLog> {
    let data: Buffer;
    try {
      data = await readFile(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      data = Buffer.alloc(0);
    }

    let offset = 0;
    let nextIndex = 1;
    while (offset + HEADER_BYTES <= data.length) {
      const length = data.readUInt32BE(offset);
      const checksum = data.readUInt32BE(offset + 4);
      const end = offset + HEADER_BYTES + length;
      if (end > data.length) break; // partial write at the tail
      const payload = data.subarray(offset + HEADER_BYTES, end);
      if (crc32(payload) !== checksum) break; // torn or corrupt entry
      const entry = JSON.parse(payload.toString("utf8")) as LogEntry;
      apply(entry);
      nextIndex = entry.index + 1;
      offset = end;
    }
    if (offset < data.length) await truncate(path, offset);

    const handle = await open(path, "a");
    return new WriteAheadLog(handle, nextIndex);
  }

  /** Resolves only after the entry is on stable storage. */
  append(command: InventoryCommand): Promise<LogEntry> {
    const result = this.tail.then(async () => {
      const entry: LogEntry = { index: this.nextIndex, command };
      const payload = Buffer.from(JSON.stringify(entry), "utf8");
      const header = Buffer.alloc(HEADER_BYTES);
      header.writeUInt32BE(payload.length, 0);
      header.writeUInt32BE(crc32(payload), 4);
      await this.handle.write(Buffer.concat([header, payload]));
      await this.handle.datasync();
      this.nextIndex++;
      return entry;
    });
    this.tail = result.catch(() => undefined);
    return result;
  }

  close(): Promise<void> {
    return this.handle.close();
  }
}
```

El almacén de inventario es dueño del estado y nunca lo muta sin pasar por el registro. Observa que la función de aplicar se usa tanto en la recuperación como durante la operación normal, que es lo que garantiza que el estado reproducido sea igual al estado en vivo.

```typescript
export class InsufficientStockError extends Error {
  constructor(readonly sku: string, readonly available: number) {
    super("Only " + available + " units of " + sku + " available");
    this.name = "InsufficientStockError";
  }
}

export class InventoryStore {
  private readonly stock = new Map<string, number>();
  private readonly reservations = new Set<string>();
  private log!: WriteAheadLog;

  static async open(logPath: string): Promise<InventoryStore> {
    const store = new InventoryStore();
    store.log = await WriteAheadLog.open(logPath, (entry) => store.apply(entry.command));
    return store;
  }

  available(sku: string): number {
    return this.stock.get(sku) ?? 0;
  }

  async setStock(sku: string, quantity: number): Promise<void> {
    const entry = await this.log.append({ type: "set-stock", sku, quantity });
    this.apply(entry.command);
  }

  async reserve(sku: string, orderId: string, quantity: number): Promise<void> {
    if (this.reservations.has(orderId)) return; // already reserved: idempotent
    const available = this.available(sku);
    if (available < quantity) throw new InsufficientStockError(sku, available);
    const entry = await this.log.append({ type: "reserve", sku, orderId, quantity });
    this.apply(entry.command);
  }

  private apply(command: InventoryCommand): void {
    switch (command.type) {
      case "set-stock":
        this.stock.set(command.sku, command.quantity);
        break;
      case "reserve":
        this.stock.set(command.sku, this.available(command.sku) - command.quantity);
        this.reservations.add(command.orderId);
        break;
    }
  }

  close(): Promise<void> {
    return this.log.close();
  }
}

// Usage
const store = await InventoryStore.open("/var/lib/inventory/wal.log");
await store.setStock("KETTLE-01", 3);
await store.reserve("KETTLE-01", "order-9001", 3);
console.log(store.available("KETTLE-01")); // 0, and still 0 after a crash and restart
await store.close();
```

Hay un hueco sutil: `reserve` valida antes de que el anexado termine, así que dos reservas concurrentes de la misma tetera podrían pasar ambas la validación. Los sistemas reales cierran ese hueco ejecutando todos los comandos por una sola cola (consulta [Cola de actualización singular](../cola-de-actualización-singular/)) o validando de nuevo dentro de `apply` y registrando una entrada de rechazo.

## Cuándo usarlo

- Guardas el estado en memoria o en estructuras complejas en disco y no debes perder los cambios confirmados después de una caída.
- Construyes un motor de almacenamiento, un broker de mensajes, un servicio de coordinación o cualquier servidor cuyos clientes dependan de «confirmado significa durable».
- Replicas el estado entre nodos: el registro se vuelve la unidad de replicación en [Líder y seguidores](../líder-y-seguidores/) y en el [Registro replicado](../registro-replicado/).
- Quieres alimentar a los consumidores posteriores con un flujo ordenado de cambios, como hace la [Captura de datos de cambios](../captura-de-datos-de-cambios/) al leer el registro de una base de datos.
- Las escrituras son frecuentes y pequeñas, y quieres agrupar el trabajo costoso de actualizar índices o páginas.

## Cuándo no usarlo

- Tu estado ya vive en una base de datos que ofrece transacciones. La base de datos tiene un WAL; agregar el tuyo encima solo duplica las escrituras.
- Los datos son una caché desechable que puedes reconstruir a partir de una fuente de verdad. La durabilidad que no necesitas es latencia que pagas a cambio de nada.
- Los cambios son raros y el estado es diminuto. Escribir un archivo nuevo y renombrarlo de forma atómica sobre el antiguo es más simple.
- En realidad quieres una historia a nivel de negocio de hechos del dominio que consultas y proyectas. Eso es la [Fuente de eventos](../fuente-de-eventos/): el WAL es un mecanismo privado y de bajo nivel que se trunca después de los puntos de control, mientras que un almacén de eventos es un registro permanente y público.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los cambios confirmados sobreviven a las caídas | Cada escritura espera un vaciado, lo que agrega latencia |
| Los anexados secuenciales son la escritura durable más rápida disponible | El registro crece sin límite a menos que hagas puntos de control y limpies |
| Las escrituras rotas se pueden detectar y son inofensivas | El tiempo de recuperación crece con la cantidad de registro desde el último punto de control |
| Las estructuras de datos principales pueden actualizarse de forma perezosa y en bloque | Cada cambio se escribe al menos dos veces (registro y datos) |
| El registro sirve también como flujo de replicación y de cambios | La reproducción determinista restringe cómo escribes el código que cambia el estado |

La tensión central está entre la durabilidad y la latencia. Vaciar en cada anexado hace cada escritura tan segura como sea posible y tan lenta como lo permita el dispositivo. Vaciar con menos frecuencia, o confirmar antes del vaciado, aumenta el rendimiento pero abre una ventana en la que pueden perderse escrituras confirmadas. La mayoría de los sistemas de producción lo resuelven con la confirmación en grupo: muchos anexados concurrentes comparten un vaciado, así que la latencia por solicitud se mantiene en aproximadamente un vaciado mientras el rendimiento escala con la concurrencia. Decide de forma explícita qué ventana de pérdida, si alguna, pueden tolerar quienes llaman, y documéntala.

## Notas de implementación

- **Vaciar significa vaciar.** En Linux, `fdatasync` suele bastar para un archivo de solo anexado abierto en modo de anexado, pero la entrada del directorio también necesita un `fsync` la primera vez que creas el archivo. Algunos discos y máquinas virtuales confirman vaciados que no realizaron; prueba en el hardware donde despliegas.
- **Confirmación en grupo.** Junta los anexados durante unos cuantos cientos de microsegundos, escríbelos en una sola llamada, vacía una vez y luego resuelve todas sus promesas. Esta es la mayor ganancia individual de rendimiento.
- **Pon una suma de verificación a cada entrada.** Sin una suma de verificación no puedes distinguir una cola rota de datos válidos, y reproducir basura es peor que perderla.
- **Haz puntos de control y limpia.** Toma instantáneas periódicas del estado, registra el índice del registro que cubren y borra los datos más antiguos del registro. Usa un [Registro segmentado](../registro-segmentado/) para que la limpieza borre archivos completos, y una [Marca de agua baja](../marca-de-agua-baja/) para decidir qué es seguro borrar. La entrada [Instantánea](../instantánea/) del catálogo cubre la misma idea para los agregados con fuente de eventos.
- **Aplicación idempotente.** Si puede ocurrir una caída entre aplicar una entrada y registrar que la aplicaste, la reproducción puede aplicarla dos veces. Haz idempotentes las entradas o lleva el registro del último índice aplicado junto con el estado.
- **Rehacer contra deshacer.** El ejemplo es un registro de rehacer: las entradas describen los valores nuevos. Las bases de datos construidas con el diseño ARIES también registran información para deshacer, para que las transacciones no confirmadas puedan revertirse después de una caída.
- **Prueba las caídas, no solo el código.** Mata el proceso en puntos aleatorios dentro de un bucle, reinícialo y compara el estado recuperado con las operaciones confirmadas. Trunca el archivo del registro en offsets de bytes aleatorios para ejercitar la gestión de la cola rota.

## Usos conocidos

- PostgreSQL escribe cada cambio en su WAL antes de modificar las páginas de datos, y transmite el mismo WAL a las réplicas.
- SQLite ofrece un modo de diario WAL en el que los cambios se anexan a un archivo separado y se integran después en la base de datos mediante puntos de control.
- El motor de almacenamiento InnoDB de MySQL usa un registro de rehacer para la recuperación ante caídas.
- Apache Cassandra anexa cada escritura a un registro de confirmaciones antes de actualizar la memtable en memoria.
- etcd persiste las entradas del registro de Raft en un registro de escritura anticipada antes de aplicarlas a su almacén de clave-valor.
- Apache Kafka lleva la idea más lejos: el registro de su partición es a la vez el registro durable y los datos que leen los consumidores.
- Los sistemas de archivos con diario, como ext4 y NTFS, registran los cambios de metadatos en un diario antes de aplicarlos.

## Patrones relacionados

- [Registro segmentado](../registro-segmentado/): divide el WAL en archivos para que las porciones antiguas puedan borrarse de forma barata.
- [Marca de agua baja](../marca-de-agua-baja/): marca el punto por debajo del cual ya no se necesitan las entradas del WAL.
- [Marca de agua alta](../marca-de-agua-alta/): marca el punto hasta el cual están confirmadas las entradas replicadas del WAL.
- [Registro replicado](../registro-replicado/): un WAL copiado a un grupo de nodos y mantenido consistente mediante consenso.
- [Líder y seguidores](../líder-y-seguidores/): el WAL del líder es el flujo que copian los seguidores.
- [Fuente de eventos](../fuente-de-eventos/): el primo a nivel de aplicación, donde el registro de eventos del dominio es la fuente de verdad permanente.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): lee el WAL de una base de datos para publicar los cambios hacia otros sistemas.
- [Instantánea](../instantánea/): el punto de control que permite que la recuperación se salte la mayor parte del registro.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulo «Write-Ahead Log». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Write-Ahead Log», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/write-ahead-log.html>
- C. Mohan, Don Haderle, Bruce Lindsay, Hamid Pirahesh y Peter Schwarz, «ARIES: A Transaction Recovery Method Supporting Fine-Granularity Locking and Partial Rollbacks Using Write-Ahead Logging», *ACM Transactions on Database Systems* 17(1), 1992. <https://doi.org/10.1145/128765.128770>
- Jim Gray y Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1993.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulos 3 y 5. <https://dataintensive.net/>
- Jay Kreps, «The Log: What every software engineer should know about real-time data's unifying abstraction», blog de LinkedIn Engineering, 2013.
- Documentación de PostgreSQL, «Write-Ahead Logging (WAL)». <https://www.postgresql.org/docs/current/wal-intro.html>
- Documentación de SQLite, «Write-Ahead Logging». <https://www.sqlite.org/wal.html>
- Wikipedia, «Write-ahead logging». <https://en.wikipedia.org/wiki/Write-ahead_logging>
