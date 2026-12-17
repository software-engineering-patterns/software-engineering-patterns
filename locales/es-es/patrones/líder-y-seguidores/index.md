---
title: Líder y seguidores
slug: líder-y-seguidores
category: distributed-systems
kind: pattern
summary: Haz que un nodo de un clúster acepte y ordene todas las actualizaciones, y que los demás nodos copien sus decisiones, para que el clúster mantenga una sola historia consistente.
aliases:
  - Líder-seguidor
  - Líder único
  - Leader and Followers
  - Leader-Follower
  - Single Leader
tags:
  - replication
  - consensus
  - coordination
  - distributed-systems
related:
  - elección-de-líder
  - registro-replicado
  - marca-de-agua-alta
  - latido
  - reloj-de-generación
  - quórum
  - replicación-primario-réplica
  - lecturas-en-seguidores
---
# Líder y seguidores

## Resumen

En un clúster que debe ponerse de acuerdo sobre una sola secuencia de actualizaciones, se elige a un nodo como líder. Es el único nodo que acepta escrituras; las ordena en su registro y las transmite a los demás nodos, los seguidores, que las aplican en el mismo orden. Cuando el líder falla, los seguidores lo notan y eligen uno nuevo. El resultado es la simplicidad de un solo tomador de decisiones con la resiliencia de varias copias.

## También conocido como

Líder-seguidor (Leader-Follower), líder único (Single Leader). La literatura de bases de datos suele decir primario y secundario (o réplica) para los mismos papeles. No lo confundas con el patrón de concurrencia Leader/Followers de *Pattern-Oriented Software Architecture, Volume 2*, en el que los hilos de un pool se turnan para esperar eventos de E/S: mismo nombre, problema no relacionado.

## Intención

Darle a un sistema replicado exactamente un lugar donde se ordenan las actualizaciones en conflicto, mientras se mantienen suficientes copias de los datos para que perder cualquier nodo, incluido el líder, no pierda nada que se haya confirmado.

## Problema

Un clúster de gestión de pedidos se ejecuta en tres nodos para que uno pueda fallar sin una interrupción. Dos clientes intentan comprar la última unidad de una chaqueta de edición limitada en el mismo momento. La solicitud del cliente A llega al nodo 1; la del cliente B llega al nodo 3. Cada nodo revisa su copia local, ve que queda una unidad y acepta el pedido. Unos milisegundos después intercambian actualizaciones y descubren que la chaqueta se vendió dos veces.

Podrías hacer que cada nodo le pregunte a cada uno de los demás antes de aceptar una escritura, pero eso multiplica los mensajes y no resuelve qué pasa cuando dos nodos preguntan al mismo tiempo. Podrías poner un servicio de cerrojos al frente, pero entonces el propio servicio de cerrojos necesita replicación y conmutación por error. Lo que el clúster necesita es que cada actualización pase por un punto que decide el orden, y que ese punto pueda reemplazarse cuando falla.

## Contexto y fuerzas

- **Las escrituras en conflicto necesitan un solo orden.** «Reserva la última chaqueta» dos veces solo puede resolverse si alguien decide cuál llegó primero.
- **Cualquier nodo puede fallar.** Incluido el que esté tomando las decisiones.
- **Las redes se particionan.** Un nodo que no puede alcanzar a los demás puede seguir ejecutándose y seguir creyendo que está a cargo.
- **La latencia importa.** Coordinar cada escritura con cada nodo es lento; coordinar con una mayoría es el mínimo práctico para la seguridad.
- **Las lecturas son más frecuentes que las escrituras.** Es tentador atender las lecturas desde cualquier nodo, lo que plantea preguntas sobre la desactualización.
- **La simplicidad importa.** Existen diseños multilíder y sin líder, pero empujan la resolución de conflictos hacia la aplicación.

## Solución

Selecciona un nodo como líder mediante la [Elección de líder](../elección-de-líder/). Todos los demás nodos son seguidores. Luego:

1. **Los clientes envían las escrituras al líder.** Un seguidor que recibe una escritura la rechaza y le dice al cliente quién es el líder, o la reenvía.
2. **El líder anexa la escritura a su [Registro de escritura anticipada](../registro-de-escritura-anticipada/)** con el siguiente índice y la generación actual (periodo o época).
3. **El líder replica la entrada hacia sus seguidores.** Cada seguidor revisa que la entrada venga de un líder de la generación actual o de una más nueva, que su propio registro coincida con el del líder hasta el índice anterior, y luego la anexa.
4. **Una vez que un [Quórum](../quórum/) tiene la entrada, está confirmada.** El líder avanza su [Marca de agua alta](../marca-de-agua-alta/), aplica la entrada y le responde al cliente.
5. **El líder envía mensajes regulares de [Latido](../latido/)**, normalmente solicitudes de replicación vacías que también llevan la marca de agua alta.
6. **Los seguidores que dejan de recibir latidos durante un tiempo de espera de elección inician una elección** para la siguiente generación. Un líder que se entera de una generación más alta deja su puesto de inmediato.

Los participantes son:

- **Líder**: acepta las escrituras, las ordena, las replica y decide cuándo están confirmadas.
- **Seguidores**: guardan y aplican el registro del líder, supervisan sus latidos y redirigen a los clientes.
- **Generación**: un número que aumenta con cada nuevo líder, adjunto a cada mensaje, para que los líderes obsoletos se reconozcan y se ignoren. Consulta [Reloj de generación](../reloj-de-generación/).
- **Cliente**: encuentra al líder y reintenta en otro sitio ante una redirección o un fallo.

La replicación puede ser por empuje (el líder envía las entradas, como en Raft) o por extracción (los seguidores obtienen las entradas del líder, como en Kafka). El patrón es el mismo de cualquier forma: un nodo decide, los demás siguen.

## Estructura

```mermaid
flowchart LR
    C1[Client A] -->|write| L
    C2[Client B] -->|write| F2
    F2 -.->|"redirect: leader is node-1"| C2
    subgraph Cluster, generation 5
      L["node-1<br/>leader"]
      F1["node-2<br/>follower"]
      F2["node-3<br/>follower"]
    end
    L -->|append entries + high-water mark| F1
    L -->|append entries + high-water mark| F2
    F1 -.->|ack| L
    F2 -.->|ack| L
```

El cliente A escribe directamente al líder. El cliente B llega a un seguidor, que lo redirige a node-1. El líder replica las entradas y los latidos hacia ambos seguidores y cuenta las confirmaciones; con tres nodos, una confirmación de un seguidor más la copia propia del líder son mayoría. Si node-1 se queda en silencio, node-2 o node-3 inicia una elección para la generación 6.

## Ejemplo

Este nodo desempeña ambos papeles para un servicio de pedidos. Redirige las escrituras cuando es seguidor, replica con una revisión de generación cuando es líder y recurre a un módulo de elección cuando se detienen los latidos. La elección en sí se cubre en [Elección de líder](../elección-de-líder/).

```typescript
export type OrderCommand =
  | { type: "place-order"; orderId: string; sku: string; quantity: number }
  | { type: "cancel-order"; orderId: string };

export interface LogEntry {
  index: number;
  generation: number;
  command: OrderCommand;
}

export interface AppendRequest {
  generation: number;
  leaderId: string;
  prevIndex: number;
  prevGeneration: number;
  entries: LogEntry[];
  highWaterMark: number;
}

export interface AppendResponse {
  generation: number;
  success: boolean;
  matchIndex: number;
}

export interface PeerTransport {
  append(peerId: string, request: AppendRequest): Promise<AppendResponse>;
}

export class NotLeaderError extends Error {
  constructor(readonly leaderHint: string | undefined) {
    super("Not the leader" + (leaderHint ? "; try " + leaderHint : ""));
    this.name = "NotLeaderError";
  }
}

export class ClusterNode {
  role: "leader" | "follower" = "follower";
  generation = 0;
  leaderId: string | undefined;
  highWaterMark = 0;
  private readonly log: LogEntry[] = [];
  private readonly matchIndex = new Map<string, number>();
  private lastHeartbeatAt: number;

  constructor(
    readonly id: string,
    private readonly peers: readonly string[],
    private readonly transport: PeerTransport,
    private readonly electionTimeoutMs: number,
    private readonly startElection: (nextGeneration: number) => void,
    private readonly now: () => number = Date.now,
  ) {
    this.lastHeartbeatAt = now();
  }

  /** Client entry point for writes. */
  async submit(command: OrderCommand): Promise<LogEntry> {
    if (this.role !== "leader") throw new NotLeaderError(this.leaderId);
    const entry: LogEntry = { index: this.log.length + 1, generation: this.generation, command };
    this.log.push(entry); // a real node appends durably here
    await this.replicateUntilMajority(entry.index);
    return entry;
  }

  /** Called by the election module once this node has won. */
  becomeLeader(generation: number): void {
    this.role = "leader";
    this.generation = generation;
    this.leaderId = this.id;
    for (const peer of this.peers) this.matchIndex.set(peer, 0);
  }

  /** Follower side of replication and heartbeats. */
  handleAppend(request: AppendRequest): AppendResponse {
    if (request.generation < this.generation) {
      return { generation: this.generation, success: false, matchIndex: 0 }; // stale leader
    }
    this.generation = request.generation;
    this.role = "follower";
    this.leaderId = request.leaderId;
    this.lastHeartbeatAt = this.now();

    const prev = this.log[request.prevIndex - 1];
    if (request.prevIndex > 0 && prev?.generation !== request.prevGeneration) {
      return { generation: this.generation, success: false, matchIndex: Math.min(this.log.length, request.prevIndex - 1) };
    }
    for (const entry of request.entries) {
      const existing = this.log[entry.index - 1];
      if (existing?.generation === entry.generation) continue; // already have it
      if (existing) this.log.length = entry.index - 1; // conflicting suffix from an old leader
      this.log.push(entry);
    }
    const lastNew = request.prevIndex + request.entries.length;
    this.highWaterMark = Math.max(this.highWaterMark, Math.min(request.highWaterMark, lastNew));
    return { generation: this.generation, success: true, matchIndex: lastNew };
  }

  /** Called on a timer: leaders send heartbeats, followers watch for silence. */
  tick(): void {
    if (this.role === "leader") {
      void this.replicateUntilMajority(this.log.length).catch(() => undefined);
    } else if (this.now() - this.lastHeartbeatAt > this.electionTimeoutMs) {
      this.lastHeartbeatAt = this.now();
      this.startElection(this.generation + 1);
    }
  }

  private replicateUntilMajority(index: number): Promise<void> {
    const needed = Math.floor((this.peers.length + 1) / 2); // acks needed besides our own
    if (needed === 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let acks = 0;
      let failures = 0;
      for (const peer of this.peers) {
        this.replicateTo(peer)
          .then((matched) => {
            if (matched >= index && ++acks === needed) {
              this.highWaterMark = Math.max(this.highWaterMark, index);
              resolve();
            } else if (matched < index && ++failures > this.peers.length - needed) {
              reject(new Error("Could not reach a majority for entry " + index));
            }
          })
          .catch((error: unknown) => {
            if (++failures > this.peers.length - needed) reject(error);
          });
      }
    });
  }

  private async replicateTo(peer: string): Promise<number> {
    const from = this.matchIndex.get(peer) ?? 0;
    const response = await this.transport.append(peer, {
      generation: this.generation,
      leaderId: this.id,
      prevIndex: from,
      prevGeneration: this.log[from - 1]?.generation ?? 0,
      entries: this.log.slice(from),
      highWaterMark: this.highWaterMark,
    });
    if (response.generation > this.generation) {
      this.role = "follower"; // a newer leader exists: step down
      this.generation = response.generation;
      this.leaderId = undefined;
      throw new NotLeaderError(undefined);
    }
    this.matchIndex.set(peer, response.matchIndex);
    return response.success ? response.matchIndex : -1;
  }
}
```

Los clientes guardan una pista del líder actual y siguen las redirecciones. Un número acotado de intentos evita que un clúster a la mitad de una elección se vuelva un bucle infinito.

```typescript
type NodeDirectory = Map<string, Pick<ClusterNode, "submit">>;

export async function placeOrder(
  nodes: NodeDirectory,
  command: OrderCommand,
  startWith: string,
): Promise<LogEntry> {
  let target: string | undefined = startWith;
  for (let attempt = 0; attempt < 5; attempt++) {
    const node = target ? nodes.get(target) : undefined;
    const candidate = node ?? [...nodes.values()][attempt % nodes.size]!;
    try {
      return await candidate.submit(command);
    } catch (error) {
      if (!(error instanceof NotLeaderError)) throw error;
      target = error.leaderHint;
      await new Promise((r) => setTimeout(r, 50 * 2 ** attempt)); // election may be in progress
    }
  }
  throw new Error("No leader available for order " + command.orderId);
}
```

El ejemplo deja fuera el almacenamiento durable, los reintentos hacia seguidores individuales y la aplicación de las entradas confirmadas al estado de los pedidos, cada uno de los cuales tiene su propia entrada en el catálogo. Su punto es la forma: las escrituras pasan por un nodo, cada mensaje lleva una generación y cualquier cosa de una generación más antigua se rechaza.

## Cuándo usarlo

- Varios nodos tienen copias de los mismos datos y las actualizaciones pueden entrar en conflicto, así que necesitan un solo orden.
- Construyes un servicio de coordinación, un almacén de metadatos o una máquina de estados replicada que debe seguir siendo consistente a pesar de los fallos.
- Particionas los datos y necesitas una autoridad por partición, como hace Kafka por partición de tópico.
- Las escrituras tienen un volumen moderado y pueden canalizarse por un nodo (por partición) sin volverse un cuello de botella.
- Quieres que los clientes vean escrituras linealizables sin resolver conflictos en el código de la aplicación.

## Cuándo no usarlo

- Los nodos deben aceptar escrituras mientras están desconectados entre sí, como en las aplicaciones activo-activo multirregión o las que funcionan primero sin conexión. Usa la [Replicación multilíder](../replicación-multilíder/) o un [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/).
- La disponibilidad ante particiones importa más que un solo orden, y los conflictos por clave son aceptables: la [Replicación sin líder](../replicación-sin-líder/) evita por completo las pausas de conmutación por error.
- Solo necesitas réplicas de lectura de una base de datos con copia asíncrona y conmutación por error manual o mediante herramientas. Eso es la [Replicación primario-réplica](../replicación-primario-réplica/), un arreglo más estrecho y específico de bases de datos, sin confirmación por quórum.
- Solo una instancia debería ejecutar una tarea, y no se replican datos. La [Elección de líder](../elección-de-líder/) por sí sola basta.
- El volumen de escrituras excede lo que un nodo puede gestionar. Particiona primero, y luego aplica el patrón por partición.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un nodo ordena las escrituras, así que no pueden surgir conflictos | El líder es un cuello de botella de rendimiento para las escrituras |
| Los datos confirmados sobreviven a la pérdida de cualquier minoría | No se aceptan escrituras durante una elección, normalmente durante un segundo o más |
| Modelo mental simple para clientes y para quienes operan | Los clientes necesitan descubrir al líder y gestionar las redirecciones |
| Los seguidores dan redundancia y pueden atender lecturas | Las lecturas en los seguidores pueden estar desactualizadas a menos que se tomen pasos extra |
| Las generaciones vuelven inofensivos a los líderes obsoletos | Requiere que una mayoría sea alcanzable; el lado minoritario de una partición se detiene |

La tensión central está entre la consistencia y la disponibilidad ante los fallos, el intercambio que nombra el [teorema CAP](https://en.wikipedia.org/wiki/CAP_theorem). Canalizar las escrituras por un líder que necesita una mayoría te da una sola historia linealizable, y te cuesta la disponibilidad de escritura siempre que se está reemplazando al líder o la mayoría es inalcanzable. Ajusta los tiempos de espera de elección para mantener corta esa ventana sin disparar elecciones con cada tropiezo de la red, y particiona los datos para que el fallo de un líder afecte solo una parte de ellos.

## Notas de implementación

- **Adjunta la generación a todo.** Solicitudes, respuestas y entradas guardadas. Un nodo que ve una generación más alta la adopta y deja su puesto; uno que ve una generación más baja rechaza el mensaje.
- **Revisa la consistencia del registro, no solo la generación.** La revisión de `prevIndex` y `prevGeneration` es lo que garantiza que los registros de los seguidores sean prefijos del registro del líder.
- **Aleatoriza los tiempos de espera de elección.** Raft usa tiempos de espera aleatorios para que los seguidores no inicien todos una elección a la vez y dividan el voto.
- **Los líderes pueden equivocarse sobre ser líderes.** Un líder particionado puede seguir aceptando escrituras que nunca podrá confirmar. No debe responder lecturas a partir de su propio estado como si estuvieran al día, a menos que haya confirmado recientemente su liderazgo con una mayoría o tenga un [Arrendamiento](../arrendamiento/).
- **Agrupa y encadena.** Envía varias entradas por solicitud y no esperes a que termine un viaje de ida y vuelta antes de empezar el siguiente; consulta las entradas Request Batch y Request Pipeline del catálogo.
- **Prueba con inyección de fallas.** Particiona al líder, páusalo con un depurador o con `SIGSTOP` y reanúdalo después. Herramientas como Jepsen han encontrado de esta forma errores reales en muchos sistemas de producción.

## Usos conocidos

- Los sistemas basados en Raft como etcd, HashiCorp Consul, CockroachDB y TiKV eligen un líder por grupo y replican su registro hacia los seguidores.
- El ensemble de Apache ZooKeeper tiene un líder que ordena todas las escrituras mediante el protocolo Zab.
- Apache Kafka elige una réplica líder por partición; los seguidores obtienen datos de ella, y el controlador rastrea qué réplicas están sincronizadas. En el modo KRaft, los propios controladores forman un quórum al estilo de Raft.
- Los replica sets de MongoDB tienen un primario que acepta las escrituras y secundarios que replican su registro de operaciones.

## Patrones relacionados

- [Elección de líder](../elección-de-líder/): cómo se elige y se reemplaza al líder.
- [Registro replicado](../registro-replicado/): el registro del líder tal como se copia a los seguidores, con reglas de consenso encima.
- [Marca de agua alta](../marca-de-agua-alta/): cómo decide el líder que una entrada está confirmada y se lo dice a los seguidores.
- [Latido](../latido/): cómo saben los seguidores que el líder está vivo.
- [Reloj de generación](../reloj-de-generación/): distingue a los líderes actuales de los obsoletos.
- [Quórum](../quórum/): la mayoría que debe tener una entrada antes de que cuente.
- [Replicación primario-réplica](../replicación-primario-réplica/): el pariente de la replicación de bases de datos, normalmente asíncrono y sin confirmación por quórum.
- [Lecturas en seguidores](../lecturas-en-seguidores/): atender lecturas desde los seguidores, y lo que eso le hace a la consistencia.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulo «Leader and Followers». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Leader and Followers», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/leader-follower.html>
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 5, «Replication». <https://dataintensive.net/>
- Patrick Hunt, Mahadev Konar, Flavio Junqueira y Benjamin Reed, «ZooKeeper: Wait-free Coordination for Internet-scale Systems», USENIX Annual Technical Conference, 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Flavio Junqueira, Benjamin Reed y Marco Serafini, «Zab: High-performance broadcast for primary-backup systems», IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), 2011.
- Documentación de Apache Kafka, sección de diseño «Replication». <https://kafka.apache.org/documentation/>
- Documentación de MongoDB, «Replication». <https://www.mongodb.com/docs/manual/replication/>
- Douglas Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000 (sobre el patrón de concurrencia no relacionado del mismo nombre).
