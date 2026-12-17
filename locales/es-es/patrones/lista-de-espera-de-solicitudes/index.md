---
title: Lista de espera de solicitudes
slug: lista-de-espera-de-solicitudes
category: distributed-systems
kind: pattern
summary: Estaciona una solicitud de cliente junto con la condición que espera, y complétala después cuando las respuestas de otros nodos satisfagan esa condición o venza un tiempo de espera.
aliases:
  - Purgatorio
  - Tabla de solicitudes pendientes
  - Request Waiting List
  - Purgatory
  - Pending request table
tags:
  - distributed-systems
  - replication
  - asynchronous-processing
  - consensus
related:
  - quórum
  - marca-de-agua-alta
  - registro-replicado
  - líder-y-seguidores
  - cola-de-actualización-singular
  - canalización-de-solicitudes
  - identificador-de-correlación
  - tiempo-de-espera
---
# Lista de espera de solicitudes

## Resumen

Una lista de espera de solicitudes retiene las solicitudes de clientes que todavía no pueden responderse porque la respuesta depende de otros nodos. Cada entrada registra la clave que espera, el callback que le responde al cliente y una fecha límite. Cuando llegan confirmaciones de los seguidores u otros eventos, el servidor revisa qué entradas ya están satisfechas y las completa; un barrido periódico hace fallar las que esperaron demasiado. El hilo del servidor que procesó la solicitud nunca se bloquea.

## También conocido como

Purgatorio (purgatory, el nombre que usa Apache Kafka), tabla de solicitudes pendientes (pending request table), operaciones diferidas (delayed operations).

## Intención

Permitir que un servidor le responda a un cliente solo después de que suficientes nodos más actuaron sobre la solicitud, sin ocupar un hilo ni la cola de actualización mientras espera, y sin perder de vista las solicitudes que nunca se satisfarán.

## Problema

Un clúster de tres nodos guarda los pedidos de los clientes. Las escrituras van al líder, que las anexa a su registro y las replica hacia dos seguidores. Un pedido está seguro, y puede confirmarse, solo una vez que una mayoría ([Quórum](../quórum/)) de nodos lo tiene. Así que el líder debe retener la respuesta de cada cliente hasta que al menos un seguidor haya confirmado la entrada.

La primera implementación hace lo obvio. El manejador de solicitudes anexa la entrada, la envía a los seguidores y espera las confirmaciones antes de responder. En un servidor con un hilo por solicitud, cada escritura ahora retiene un hilo durante todo un viaje de ida y vuelta de replicación, y bajo carga el pool de hilos se agota. En un bucle de eventos o en una [Cola de actualización singular](../cola-de-actualización-singular/), es peor: mientras el manejador espera a los seguidores, la cola no puede aplicar la siguiente escritura, así que el rendimiento se desploma a una escritura por viaje de ida y vuelta y la canalización pierde sentido.

Hay un segundo problema. Los seguidores confirman posiciones del registro, no solicitudes de clientes individuales. Una confirmación que dice «tengo todo hasta el índice 1042» satisface a cada cliente cuya entrada está en ese índice o por debajo, quizá cientos de ellos. Y un seguidor que se cayó nunca va a confirmar nada, así que el líder necesita una forma de dejar de esperar.

## Contexto y fuerzas

- **Las respuestas dependen de otros nodos.** El servidor no puede responder hasta que un quórum haya replicado una escritura, o hasta que los datos lleguen a alguna posición.
- **Los hilos y las colas son valiosos.** Bloquear un hilo o el único worker de actualización por cada solicitud pendiente destruye el rendimiento.
- **Un evento puede satisfacer muchas solicitudes.** Las confirmaciones son acumulativas, así que la lógica de finalización debe barrer por clave, no buscar una solicitud.
- **Algunas solicitudes nunca se completan.** Los nodos se caen y ocurren particiones. Cada solicitud pendiente necesita una fecha límite.
- **Los clientes pueden reintentar.** Un cliente cuyo tiempo de espera se agotó puede volver a enviar, así que la escritura subyacente debe ser segura de aplicar dos veces o deduplicarse.
- **El liderazgo puede cambiar.** Un líder que deja su puesto debe hacer fallar sus solicitudes pendientes, porque ya no puede satisfacerlas.

## Solución

Divide la gestión de las solicitudes en dos fases. En la primera fase, el servidor hace su trabajo local (anexar al registro, enviar a los seguidores) y luego, en lugar de esperar, agrega una entrada a la lista de espera y devuelve. En la segunda fase, que se ejecuta cada vez que llega un evento relevante, el servidor le pide a la lista de espera que complete cada entrada cuya condición ya se cumple.

Los participantes son:

- **Lista de espera**: una colección de entradas pendientes, indexadas por lo que esperan, como un índice del registro.
- **Entrada**: la clave, un callback o una promesa para completar la solicitud del cliente, la hora en que se creó y su fecha límite.
- **Condición de finalización**: decide si una entrada puede completarse. Para las escrituras por quórum, es «el índice confirmado por el quórum (la [Marca de agua alta](../marca-de-agua-alta/)) ya llegó a mi índice».
- **Fuente de eventos**: las confirmaciones de los seguidores, el progreso de la replicación o la llegada de datos nuevos.
- **Barredor de expiración**: hace fallar periódicamente las entradas cuya fecha límite ya pasó, para que la lista no pueda crecer sin límite.

Como las entradas están indexadas por un valor ordenado, como un índice del registro, la finalización es un barrido: quita cada entrada con una clave en la nueva marca de agua alta o por debajo. La conexión del cliente, o el [Identificador de correlación](../identificador-de-correlación/) en una [Canalización de solicitudes](../canalización-de-solicitudes/), le dice al callback a dónde enviar la respuesta.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant L as Leader
    participant W as Waiting list
    participant F1 as Follower 1
    participant F2 as Follower 2
    C->>L: write order (entry at index 7)
    L->>L: append to local log
    L->>F1: replicate up to 7
    L->>F2: replicate up to 7
    L->>W: park request, key 7, deadline now + 2 s
    Note over L: handler returns, leader serves other requests
    F1-->>L: acknowledged up to 7
    L->>L: quorum index advances to 7
    L->>W: complete all keys up to 7
    W-->>C: write acknowledged
```

El líder hace su trabajo local y estaciona la solicitud. Cuando llega la confirmación del seguidor 1, el líder recalcula el índice que tiene una mayoría. Dos de tres nodos ya tienen el índice 7, así que el líder le pide a la lista de espera que complete todo lo que esté en 7 o por debajo, lo que le responde a este cliente y a cualquier otro estacionado en índices más bajos. La confirmación del seguidor 2, cuando llega, ya no tiene nada que completar.

## Ejemplo

La lista de espera de abajo está indexada por el índice del registro. Completa las entradas en orden de índice, hace fallar las expiradas desde un temporizador y puede hacer fallar todo a la vez cuando el nodo pierde el liderazgo.

```typescript
export class RequestTimeoutError extends Error {
  constructor(public readonly key: number) {
    super(`request waiting for index ${key} timed out`);
    this.name = "RequestTimeoutError";
  }
}

interface WaitingEntry<T> {
  key: number;
  deadline: number;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

export class RequestWaitingList<T> {
  // Sorted by key; appends are usually in key order because log indexes grow.
  private entries: WaitingEntry<T>[] = [];
  private readonly sweeper: ReturnType<typeof setInterval>;

  constructor(
    private readonly timeoutMs: number,
    sweepIntervalMs = 100,
    private readonly now: () => number = Date.now,
  ) {
    this.sweeper = setInterval(() => this.expire(), sweepIntervalMs);
  }

  wait(key: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const entry = { key, deadline: this.now() + this.timeoutMs, resolve, reject };
      const last = this.entries.at(-1);
      if (!last || last.key <= key) {
        this.entries.push(entry);
      } else {
        const at = this.entries.findIndex((e) => e.key > key);
        this.entries.splice(at, 0, entry);
      }
    });
  }

  completeUpTo(key: number, valueFor: (entryKey: number) => T): number {
    let count = 0;
    while (this.entries.length > 0 && this.entries[0]!.key <= key) {
      const entry = this.entries.shift()!;
      entry.resolve(valueFor(entry.key));
      count++;
    }
    return count;
  }

  failAll(reason: Error): void {
    for (const entry of this.entries.splice(0)) entry.reject(reason);
  }

  get size(): number {
    return this.entries.length;
  }

  close(reason = new Error("waiting list closed")): void {
    clearInterval(this.sweeper);
    this.failAll(reason);
  }

  private expire(): void {
    const now = this.now();
    const kept: WaitingEntry<T>[] = [];
    for (const entry of this.entries) {
      if (entry.deadline <= now) entry.reject(new RequestTimeoutError(entry.key));
      else kept.push(entry);
    }
    this.entries = kept;
  }
}
```

El líder la usa para confirmar las escrituras de pedidos solo cuando una mayoría del clúster las tiene.

```typescript
interface PlaceOrder { orderId: string; customerId: string; totalCents: number }
interface WriteAck { orderId: string; logIndex: number }

interface ReplicatedLog {
  append(command: PlaceOrder): number; // returns the new entry's index
  replicateToFollowers(): void;        // sends new entries, does not wait
}

export class OrderLeader {
  private readonly matchIndex = new Map<string, number>(); // follower id -> acknowledged index
  private readonly pending = new RequestWaitingList<number>(2_000);
  private highWaterMark = 0;

  constructor(
    private readonly log: ReplicatedLog,
    private readonly followerIds: string[],
  ) {}

  async placeOrder(command: PlaceOrder): Promise<WriteAck> {
    const index = this.log.append(command);
    this.log.replicateToFollowers();
    const committedIndex = await this.pending.wait(index); // parked, not blocking
    return { orderId: command.orderId, logIndex: committedIndex };
  }

  // Called by the network layer when a follower acknowledges replication.
  onFollowerAck(followerId: string, acknowledgedIndex: number, leaderLastIndex: number): void {
    this.matchIndex.set(followerId, Math.max(this.matchIndex.get(followerId) ?? 0, acknowledgedIndex));
    const indexes = [leaderLastIndex, ...this.followerIds.map((id) => this.matchIndex.get(id) ?? 0)]
      .sort((a, b) => b - a);
    const quorumIndex = indexes[Math.floor(indexes.length / 2)]!;
    if (quorumIndex > this.highWaterMark) {
      this.highWaterMark = quorumIndex;
      this.pending.completeUpTo(quorumIndex, (entryIndex) => entryIndex);
    }
  }

  stepDown(): void {
    this.pending.failAll(new Error("no longer leader; retry against the new leader"));
  }
}
```

Con tres nodos, la lista ordenada tiene tres índices y el del medio es el índice más alto que tienen al menos dos nodos. Cuando avanza, cada escritura estacionada en él o por debajo se completa a la vez. Una escritura cuyos seguidores nunca responden falla con `RequestTimeoutError` después de dos segundos; el cliente puede reintentar con el mismo ID de pedido, que el manejador de pedidos debería deduplicar.

## Cuándo usarlo

- Un líder debe confirmar las escrituras solo después de que un quórum de seguidores las replicó.
- Una solicitud debe esperar hasta que los datos lleguen a alguna posición, como en una obtención con long polling que devuelve cuando llegan registros nuevos o se acumula una cantidad mínima.
- Un servidor coordina una solicitud entre varios nodos más y debe reunir sus respuestas antes de contestar, sin bloquear un hilo.
- El servidor usa una [Cola de actualización singular](../cola-de-actualización-singular/) o un bucle de eventos, donde esperar dentro del manejador detendría todo el demás trabajo.
- La finalización la disparan eventos acumulativos (un índice o un offset que avanza) que pueden satisfacer muchas solicitudes a la vez.

## Cuándo no usarlo

- El servidor puede responder de inmediato a partir del estado local. Una lista de espera solo agrega contabilidad.
- Las respuestas vienen de una sola llamada posterior que tu entorno de ejecución ya puede esperar sin bloquear nada, y no hay finalización acumulativa. Una promesa simple con un [Tiempo de espera](../tiempo-de-espera/) basta.
- Quien debería esperar es el cliente, no el servidor, por ejemplo, para trabajos que tardan minutos. Devuelve en su lugar una URL de estado, como en la [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/).
- Necesitas combinar el contenido de varias respuestas en un mensaje en un sistema de mensajería. Eso es un [Agregador](../agregador/) o una [Dispersión-recolección](../dispersión-recolección/), que trabajan a nivel de mensajes y no dentro de un servidor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los hilos del servidor y la cola de actualización nunca se bloquean esperando a otros nodos | Estado extra que gestionar: entradas, fechas límite, barredor |
| Una confirmación completa muchas solicitudes de forma eficiente | Los tiempos de espera son ambiguos: la escritura todavía puede confirmarse después de que el cliente se rindió |
| Lugar natural para hacer cumplir las fechas límite y acotar la memoria | Debe hacer fallar correctamente todas las entradas ante un cambio de liderazgo o un apagado |
| Funciona con la canalización, ya que las solicitudes se completan sin importar el orden de llegada | Barrer por clave necesita una estructura ordenada; las listas ingenuas cuestan O(n) por inserción |
| Hace observable el trabajo pendiente (tamaño, antigüedad) para la supervisión | Los clientes deben estar listos para reintentar, así que las escrituras deben ser idempotentes |

La tensión central está entre la capacidad de respuesta y la certeza. La lista de espera permite que el servidor siga atendiendo mientras espera, y la fecha límite evita que los clientes esperen para siempre, pero un tiempo de espera agotado no significa «no se escribió». Significa «no se confirmó a tiempo». La entrada todavía puede llegar a un quórum un momento después. Diseña para esa ambigüedad: dale a cada escritura una identidad idempotente, deja que los clientes reintenten de forma segura y documenta que un tiempo de espera agotado significa «resultado desconocido», no «fallo».

## Notas de implementación

- **Elección de la clave.** Para las escrituras por quórum, indexa por el índice del registro y completa con la [Marca de agua alta](../marca-de-agua-alta/). Para las solicitudes de leer después de escribir o de obtención, indexa por offset. Para las lecturas en varios nodos, indexa por ID de solicitud y cuenta las respuestas por entrada.
- **Estructura de datos.** Los índices del registro crecen, así que los anexados suelen ser al final y la finalización quita desde el frente, algo que una deque gestiona en tiempo constante. Para claves arbitrarias, usa un mapa ordenado o una cola de prioridad. Kafka usa ruedas de temporización jerárquicas para gestionar millones de operaciones diferidas de forma barata.
- **Expiración.** Barre periódicamente en lugar de crear un temporizador por entrada cuando la lista es grande. Publica la antigüedad y el tamaño como métricas; una lista que crece suele ser la primera señal de que un seguidor está rezagado.
- **Cambios de liderazgo.** Cuando un líder deja su puesto, haz fallar cada entrada pendiente con un error que le diga al cliente que reintente contra el nuevo líder, como hace `stepDown` en el ejemplo. Un [Reloj de generación](../reloj-de-generación/) ayuda a detectar que el nodo ya no es líder.
- **Orden de las respuestas.** En una conexión canalizada, puede que las respuestas deban salir en el orden de las solicitudes. Si las entradas se completan fuera de orden, almacena en búfer las respuestas por conexión hasta que se completen las anteriores.
- **Pruebas.** Inyecta un reloj. Comprueba que las confirmaciones completen exactamente las entradas correctas, que las entradas expiradas se rechacen y que `failAll` deje vacía la lista.

## Usos conocidos

- Los brokers de Apache Kafka estacionan en el «purgatorio» las solicitudes de producción con `acks=all` y las solicitudes de obtención con un número mínimo de bytes, hasta que pueden satisfacerse o agotan su tiempo de espera.
- Los sistemas basados en Raft como etcd retienen las propuestas de los clientes hasta que la entrada correspondiente se confirma, y luego responden.
- El líder de Apache ZooKeeper le responde a una escritura de cliente solo después de que un quórum de seguidores confirma la propuesta.

## Patrones relacionados

- [Quórum](../quórum/): define cuántas confirmaciones completan una solicitud.
- [Marca de agua alta](../marca-de-agua-alta/): el índice que, al avanzar, completa las escrituras en espera.
- [Registro replicado](../registro-replicado/) y [Líder y seguidores](../líder-y-seguidores/): el escenario habitual para esperar la replicación.
- [Cola de actualización singular](../cola-de-actualización-singular/): sigue procesando mientras las solicitudes esperan en la lista.
- [Canalización de solicitudes](../canalización-de-solicitudes/): muchas solicitudes por conexión, cada una completada por la lista de espera cuando está lista.
- [Identificador de correlación](../identificador-de-correlación/): enruta la respuesta final hacia quien llamó.
- [Tiempo de espera](../tiempo-de-espera/): cada entrada en espera necesita uno.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Request Waiting List», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/request-waiting-list.html>
- Yasuhiro Matsuda, «Apache Kafka, Purgatory, and Hierarchical Timing Wheels», blog de Confluent, 2015. <https://www.confluent.io/blog/apache-kafka-purgatory-hierarchical-timing-wheels/>
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Documentación de Apache Kafka, configuración de `acks` del productor y `fetch.min.bytes` del consumidor. <https://kafka.apache.org/documentation/>
- George Varghese y Tony Lauck, «Hashed and Hierarchical Timing Wheels: Data Structures for the Efficient Implementation of a Timer Facility», ACM Symposium on Operating Systems Principles, 1987.
- Wikipedia, «Quorum (distributed computing)». <https://en.wikipedia.org/wiki/Quorum_(distributed_computing)>
