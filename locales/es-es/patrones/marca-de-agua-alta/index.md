---
title: Marca de agua alta
slug: marca-de-agua-alta
category: distributed-systems
kind: pattern
summary: Sigue el índice más alto del registro que un quórum de réplicas ha guardado, y trata como confirmadas y visibles solo las entradas hasta ese índice.
aliases:
  - Índice de confirmación
  - Marca alta
  - High-Water Mark
  - Commit Index
  - High Watermark
tags:
  - replication
  - consistency
  - consensus
  - distributed-systems
related:
  - registro-replicado
  - quórum
  - líder-y-seguidores
  - marca-de-agua-baja
  - registro-de-escritura-anticipada
  - reloj-de-generación
  - lecturas-en-seguidores
  - lista-de-espera-de-solicitudes
---
# Marca de agua alta

## Resumen

En un registro replicado, el líder anexa las entradas de forma local antes de que las tengan los seguidores. La marca de agua alta es el índice de la última entrada que un [quórum](https://en.wikipedia.org/wiki/Quorum_(distributed_computing)) de réplicas ha guardado de forma durable. Las entradas en la marca o por debajo están confirmadas: sobreviven a la pérdida de cualquier minoría de nodos, así que pueden aplicarse, confirmarse a los clientes y mostrarse a los lectores. Las entradas por encima siguen siendo provisionales.

## También conocido como

Índice de confirmación (Commit Index, el término en Raft), marca alta (High Watermark, el término en Apache Kafka) y el punto de confirmación por mayoría en algunas bases de datos. No la confundas con el umbral de tamaño de búfer llamado `highWaterMark` en los streams de Node.js, que trata de la contrapresión, no de la replicación.

## Intención

Trazar en un registro replicado una línea clara entre lo que es seguro y lo que no, para que nadie, ni cliente ni réplica, actúe sobre una entrada que un fallo del líder todavía podría borrar.

## Problema

Toma un clúster de libro mayor de tres nodos. El líder recibe «abona 500 dólares a la cuenta 42», lo anexa a su propio [Registro de escritura anticipada](../registro-de-escritura-anticipada/) como la entrada 108 y empieza a enviarla a los dos seguidores. Un lector le pide al líder el saldo de la cuenta 42. El líder tiene la entrada 108 en su registro, así que siente la tentación de incluir los 500 dólares.

Ahora alguien desconecta el cable de red del líder antes de que cualquiera de los seguidores reciba la entrada 108. Los seguidores eligen un nuevo líder, que nunca oyó hablar del abono. El lector ya vio 500 dólares que ya no existen en ningún lugar que el clúster pueda alcanzar. Si el lector era una pantalla de pagos que dejó a la persona cliente gastar ese dinero, ahora tienes una pérdida real.

El mismo problema aparece en los seguidores. Un seguidor que recibió las entradas 106 a 110 del líder anterior no puede saber cuáles de ellas conservará el clúster en conjunto. Si las aplica todas a su estado y atiende lecturas, puede exponer entradas que el nuevo líder sobrescriba después.

Necesitas una regla que cada nodo pueda aplicar de forma local: hasta este índice el registro es definitivo, y más allá nada debería ser visible.

## Contexto y fuerzas

- **La replicación no es instantánea.** Siempre hay una ventana en la que el líder tiene entradas que les faltan a los seguidores.
- **Cualquier minoría puede fallar.** Una entrada guardada en una mayoría estará presente en al menos un nodo de cualquier mayoría futura, así que un nuevo líder elegido correctamente la tendrá. Una entrada en una minoría no tiene esa garantía.
- **Los clientes quieren confirmaciones rápidas.** Esperar a cada réplica haría que el nodo más lento fijara la latencia; esperar a una mayoría es lo mínimo que garantiza la seguridad.
- **Los seguidores se rezagan por diseño.** Se enteran de la confirmación después que el líder, normalmente en el siguiente mensaje de replicación o latido.
- **Los líderes cambian.** Un nuevo líder puede tener entradas de un líder anterior cuyo estatus de confirmación se desconoce, y no debe contar las réplicas de esas entradas de forma ingenua.

## Solución

El líder rastrea, por cada seguidor, el índice más alto del registro que ese seguidor ha confirmado (su índice de coincidencia). Después de cada confirmación, calcula el índice más alto que está presente en una mayoría de nodos, contándose a sí mismo. Ese índice, si es más alto que la marca actual, se vuelve la nueva marca de agua alta.

Luego el líder:

- aplica las entradas confirmadas a su máquina de estados, en orden;
- completa las solicitudes de clientes que esperan esas entradas (una [Lista de espera de solicitudes](../lista-de-espera-de-solicitudes/));
- incluye la marca de agua alta actual en cada solicitud de replicación y en cada latido hacia los seguidores.

Cada seguidor aplica las entradas solo hasta la marca de agua alta que recibió por última vez, y atiende lecturas (si atiende alguna) solo a partir de ese estado aplicado.

Dos reglas mantienen segura la marca:

- **Nunca retrocede.** Una vez que una entrada está confirmada, sigue confirmada.
- **Un líder solo la avanza contando entradas de su propio periodo.** En Raft, un nuevo líder no declara confirmada una entrada antigua solo porque ahora la tiene una mayoría; confirma una entrada de su propia generación, lo que implícitamente confirma todo lo anterior. Aquí es donde un [Reloj de generación](../reloj-de-generación/) demuestra su valor.

Los participantes son el rastreador de replicación del líder (los índices de coincidencia y la marca), la lista de espera de solicitudes de clientes pendientes, los seguidores que guardan las entradas y se enteran de la marca, y las máquinas de estados de cada nodo que aplican solo las entradas confirmadas.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant L as Leader
    participant F1 as Follower 1
    participant F2 as Follower 2
    C->>L: credit acc-42 $500
    L->>L: append entry 108
    par replicate
      L->>F1: append 108 (high-water mark 107)
      L->>F2: append 108 (high-water mark 107)
    end
    F1-->>L: ack, match index 108
    L->>L: 108 is on 2 of 3 nodes: high-water mark = 108
    L->>L: apply 108
    L-->>C: committed
    L->>F1: heartbeat (high-water mark 108)
    L->>F2: heartbeat (high-water mark 108)
    F1->>F1: apply up to 108
```

Con tres nodos, el líder más un seguidor son mayoría. En cuanto el seguidor 1 confirma la entrada 108, el líder puede subir la marca, aplicar la entrada y responderle al cliente, sin esperar al seguidor 2, más lento. Los seguidores se enteran de la nueva marca en el siguiente mensaje y aplican hasta ella.

## Ejemplo

El rastreador de abajo se ejecuta dentro del líder de un clúster de libro mayor. Calcula la marca a partir de los índices de coincidencia, se niega a confirmar contando entradas de una generación anterior y resuelve las solicitudes de clientes en espera una vez que sus entradas están confirmadas.

```typescript
export class CommitTimeoutError extends Error {
  constructor(readonly index: number) {
    super("Entry " + index + " was not committed in time");
    this.name = "CommitTimeoutError";
  }
}

interface Waiter {
  index: number;
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class HighWaterMarkTracker {
  private highWaterMark = 0;
  private readonly matchIndex = new Map<string, number>();
  private waiters: Waiter[] = [];

  constructor(
    private readonly followerIds: readonly string[],
    private readonly currentGeneration: number,
    private readonly generationOf: (index: number) => number,
    private readonly onCommit: (upTo: number) => void,
  ) {
    for (const id of followerIds) this.matchIndex.set(id, 0);
  }

  get current(): number {
    return this.highWaterMark;
  }

  /** Called after the leader durably appends locally and after each follower ack. */
  update(leaderLastIndex: number, followerId?: string, followerMatchIndex?: number): void {
    if (followerId !== undefined && followerMatchIndex !== undefined) {
      const previous = this.matchIndex.get(followerId) ?? 0;
      this.matchIndex.set(followerId, Math.max(previous, followerMatchIndex));
    }

    const indexes = [leaderLastIndex, ...this.matchIndex.values()].sort((a, b) => b - a);
    const majority = Math.floor(indexes.length / 2) + 1;
    const candidate = indexes[majority - 1] ?? 0;

    if (candidate <= this.highWaterMark) return; // never move backward
    if (this.generationOf(candidate) !== this.currentGeneration) return; // see Raft section 5.4.2

    this.highWaterMark = candidate;
    this.onCommit(candidate);
    this.releaseWaiters();
  }

  waitForCommit(index: number, timeoutMs: number): Promise<void> {
    if (index <= this.highWaterMark) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const waiter: Waiter = {
        index,
        resolve,
        reject,
        timer: setTimeout(() => {
          this.waiters = this.waiters.filter((w) => w !== waiter);
          reject(new CommitTimeoutError(index));
        }, timeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  /** Fails all pending requests, for example when this node stops being leader. */
  abandon(reason: Error): void {
    for (const w of this.waiters) {
      clearTimeout(w.timer);
      w.reject(reason);
    }
    this.waiters = [];
  }

  private releaseWaiters(): void {
    const ready = this.waiters.filter((w) => w.index <= this.highWaterMark);
    this.waiters = this.waiters.filter((w) => w.index > this.highWaterMark);
    for (const w of ready) {
      clearTimeout(w.timer);
      w.resolve();
    }
  }
}
```

El líder conecta el rastreador a su camino de escritura y a sus respuestas de replicación. Observa que al cliente se le responde solo después de la confirmación, y que las lecturas se atienden a partir del estado aplicado, que nunca se adelanta a la marca.

```typescript
interface LedgerEntry {
  index: number;
  generation: number;
  accountId: string;
  deltaCents: number;
}

declare function appendDurably(entry: LedgerEntry): Promise<void>;
declare function replicateToFollowers(entry: LedgerEntry, highWaterMark: number): void;

const GENERATION = 7;
const log: LedgerEntry[] = [];
const balances = new Map<string, number>();
let appliedIndex = 0;

const tracker = new HighWaterMarkTracker(
  ["ledger-2", "ledger-3"],
  GENERATION,
  (index) => log[index - 1]?.generation ?? -1,
  (upTo) => {
    for (; appliedIndex < upTo; appliedIndex++) {
      const entry = log[appliedIndex]!;
      balances.set(entry.accountId, (balances.get(entry.accountId) ?? 0) + entry.deltaCents);
    }
  },
);

export async function credit(accountId: string, deltaCents: number): Promise<number> {
  const entry: LedgerEntry = { index: log.length + 1, generation: GENERATION, accountId, deltaCents };
  log.push(entry);
  await appendDurably(entry);
  replicateToFollowers(entry, tracker.current);
  tracker.update(log.length);
  await tracker.waitForCommit(entry.index, 2_000);
  return balances.get(accountId) ?? 0;
}

// Called by the replication layer when a follower acknowledges.
export function onFollowerAck(followerId: string, matchIndex: number): void {
  tracker.update(log.length, followerId, matchIndex);
}

export function readBalance(accountId: string): number {
  return balances.get(accountId) ?? 0; // only committed entries are ever applied
}
```

Si el líder pierde su posición antes de que la entrada 108 llegue a un seguidor, `waitForCommit` agota su tiempo de espera o `abandon` la rechaza, y el cliente recibe un error en lugar de un falso «listo». El cliente debería entonces reintentar con una clave de idempotencia, porque la entrada todavía podría confirmarse bajo el nuevo líder.

## Cuándo usarlo

- Replicas un registro entre nodos con [Líder y seguidores](../líder-y-seguidores/) y confirmas las escrituras antes de que las tenga cada réplica.
- Los clientes o los consumidores posteriores nunca deben observar datos que una conmutación por error podría revertir.
- Los seguidores aplican el registro a una máquina de estados y pueden atender lecturas.
- Necesitas un solo número que describa el progreso de la replicación para la supervisión y para decidir qué pueden leer los consumidores.

## Cuándo no usarlo

- La replicación es asíncrona por diseño y aceptas perder las escrituras recientes en una conmutación por error, como en muchas configuraciones de bases de datos primario-réplica. No hay quórum que calcular; consulta [Replicación primario-réplica](../replicación-primario-réplica/).
- Usas [Replicación sin líder](../replicación-sin-líder/) con quórums de lectura y escritura por solicitud. Cada operación decide su propia consistencia; no hay una sola posición del registro que marcar.
- Estás decidiendo qué puede borrarse. Eso es la [Marca de agua baja](../marca-de-agua-baja/), en el extremo opuesto del registro.
- Estás rastreando el progreso en tiempo de evento en un procesador de flujos. Ahí «watermark» significa algo no relacionado.
- Un solo nodo tiene los datos. Su propio registro vaciado ya es el punto de confirmación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes solo ven datos que sobreviven al fallo de cualquier minoría | La latencia de escritura incluye al menos un viaje de ida y vuelta a un seguidor |
| Los seguidores rápidos llevan la confirmación; los lentos no la detienen | Los seguidores ven las confirmaciones un mensaje después que el líder |
| Un solo número monotónico captura la seguridad de la replicación | Necesita una gestión cuidadosa a través de los cambios de líder |
| Impulsa de forma natural el bucle de aplicación y las confirmaciones a los clientes | Un líder particionado sigue aceptando entradas que quizá nunca se confirmen |
| Fácil de supervisar como el rezago entre el último índice y la marca | Las lecturas en los seguidores pueden estar desactualizadas respecto del líder |

La tensión central está entre la latencia y la seguridad. Avanzar la marca con una mayoría, en lugar de con todas las réplicas, evita que un nodo lento detenga el clúster mientras se conserva la garantía de que las entradas confirmadas sobreviven a la conmutación por error. El precio es que una minoría de réplicas puede estar atrasada en cualquier momento, lo cual importa cuando lees de ellas: las [Lecturas en seguidores](../lecturas-en-seguidores/) deben aceptar esa desactualización o pedirle primero al líder la marca actual.

## Notas de implementación

- **Las revisiones de generación importan.** El error clásico es un nuevo líder que confirma una entrada de un periodo antiguo porque ahora está en una mayoría, después de lo cual un nodo distinto elegido más tarde la sobrescribe. El artículo de Raft recorre este caso a detalle; confirma solo las entradas de la generación actual y deja que ellas arrastren a las anteriores.
- **Los seguidores pueden truncar.** En un cambio de líder, un seguidor puede tener entradas no confirmadas que entran en conflicto con el registro del nuevo líder. Truncar todo lo que está por encima de la marca de agua alta al reiniciar era el enfoque original de Kafka, y la KIP-101 lo reemplazó con un truncamiento basado en la época del líder después de que se demostró que perdía datos o divergía en algunas secuencias de fallos.
- **Persiste lo que necesitas.** Raft no requiere que el índice de confirmación se persista, ya que puede recalcularse; muchas implementaciones lo persisten igualmente para acelerar el reinicio.
- **Exponla a los consumidores.** En Kafka, los consumidores solo pueden leer hasta la marca alta, lo que evita que procesen mensajes que podrían desaparecer.
- **Vigila el hueco.** Alerta cuando crezca la distancia entre el último índice del líder y la marca: significa que los seguidores están lentos o inalcanzables, y que las escrituras están por empezar a agotar su tiempo de espera.

## Usos conocidos

- Raft mantiene un `commitIndex` en cada servidor; implementaciones como etcd, HashiCorp Consul y CockroachDB se construyen sobre él.
- Apache Kafka rastrea una marca alta por partición, que avanza cuando todas las réplicas sincronizadas tienen un offset, y permite que los consumidores lean solo por debajo de ella.
- El protocolo Zab de Apache ZooKeeper confirma una propuesta una vez que un quórum de seguidores la confirmó.
- Los replica sets de MongoDB rastrean un punto de confirmación por mayoría que respalda las escrituras con write concern «majority» y las lecturas con read concern «majority».

## Patrones relacionados

- [Registro replicado](../registro-replicado/): el registro cuyo punto de confirmación define este patrón.
- [Quórum](../quórum/): la regla de mayoría que decide cuándo una entrada es segura.
- [Líder y seguidores](../líder-y-seguidores/): el líder calcula la marca y la distribuye.
- [Marca de agua baja](../marca-de-agua-baja/): el punto de descarte en el otro extremo del registro.
- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): la copia local y durable de las entradas en cada nodo.
- [Reloj de generación](../reloj-de-generación/): evita que un nuevo líder confirme entradas antiguas solo contando.
- [Lista de espera de solicitudes](../lista-de-espera-de-solicitudes/): retiene las solicitudes de clientes hasta que la marca pasa sus entradas.
- [Lecturas en seguidores](../lecturas-en-seguidores/): los seguidores atienden lecturas solo a partir del estado en la marca que conocen o por debajo.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulo «High-Water Mark». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «High-Water Mark», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/high-watermark.html>
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Apache Kafka, «KIP-101: Alter Replication Protocol to use Leader Epoch rather than High Watermark for Truncation». <https://cwiki.apache.org/confluence/display/KAFKA/KIP-101+-+Alter+Replication+Protocol+to+use+Leader+Epoch+rather+than+High+Watermark+for+Truncation>
- Documentación de Apache Kafka, sección de diseño «Replication». <https://kafka.apache.org/documentation/>
- Flavio Junqueira, Benjamin Reed y Marco Serafini, «Zab: High-performance broadcast for primary-backup systems», IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), 2011.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulos 5 y 9. <https://dataintensive.net/>
- Documentación de MongoDB, «Write Concern». <https://www.mongodb.com/docs/manual/reference/write-concern/>
