---
title: Registro replicado
slug: registro-replicado
category: distributed-systems
kind: pattern
summary: Mantén sincronizados varios servidores haciendo que un líder anexe cada cambio a un registro, lo copie a los seguidores y aplique una entrada solo después de que una mayoría la haya guardado.
aliases:
  - Replicación de máquinas de estados
  - Registro de consenso
  - Replicated Log
  - State Machine Replication
  - Consensus Log
tags:
  - distributed-systems
  - replication
  - consensus
  - fault-tolerance
  - raft
related:
  - registro-de-escritura-anticipada
  - líder-y-seguidores
  - quórum
  - marca-de-agua-alta
  - reloj-de-generación
  - paxos
  - cola-de-actualización-singular
  - elección-de-líder
---
# Registro replicado

## Resumen

Un registro replicado mantiene idéntico un grupo de servidores haciendo que todos ejecuten los mismos comandos en el mismo orden. Un líder anexa cada comando a su registro, envía las entradas nuevas a los seguidores y marca una entrada como confirmada una vez que una mayoría la guardó de forma durable. Luego, cada servidor aplica las entradas confirmadas, en el orden del registro, a su propia copia del estado. Como el registro es el mismo en todas partes, el estado es el mismo en todas partes, y el grupo sobrevive a la pérdida de cualquier minoría de servidores.

## También conocido como

Replicación de máquinas de estados (State Machine Replication), registro de consenso (Consensus Log). Raft, Multi-Paxos, Zab y Viewstamped Replication son protocolos muy conocidos que lo implementan.

## Intención

Hacer tolerante a fallas un servicio con estado replicando su estado en varios servidores, con un orden único y acordado de las actualizaciones, para que los clientes vean un solo servicio consistente aun cuando algunos servidores se caen o quedan particionados.

## Problema

Tu plataforma de planificación guarda la lista autoritativa de qué trabajos se ejecutan en qué workers en un pequeño almacén de metadatos. No debe perder una asignación, y no debe entregarle el mismo trabajo a dos workers. Ejecutarlo en un solo servidor lo vuelve un único punto de falla. Ejecutarlo en tres servidores con copia asíncrona de primario a réplica significa que una conmutación por error puede perder los últimos segundos de escrituras, y dos servidores que creen ser primarios pueden aceptar asignaciones en conflicto.

El problema de fondo es el orden. Si el servidor A aplica «asigna el trabajo 7 al worker X» y luego «el worker X se vació, mueve sus trabajos», mientras el servidor B los recibe en el orden contrario, terminan en estados distintos, y nada te dice cuál es el correcto. Necesitas que cada servidor aplique exactamente la misma secuencia de actualizaciones, y necesitas una regla para decidir cuándo es seguro actuar sobre una actualización, una que siga valiendo después de que muera cualquier servidor.

## Contexto y fuerzas

- **El estado determinista necesita un orden acordado.** Dos réplicas que aplican los mismos comandos en el mismo orden terminan en el mismo estado; cualquier reordenamiento lo rompe.
- **La durabilidad debe sobrevivir a las caídas.** Una escritura confirmada no puede desaparecer porque se pierde un disco o un servidor.
- **El avance debe sobrevivir a las fallas.** El servicio debería seguir aceptando escrituras mientras una minoría de servidores está caída.
- **Las redes se particionan.** Dos grupos que no pueden verse no deben aceptar escrituras ambos.
- **La latencia importa.** Cada escritura espera viajes de ida y vuelta por la red y vaciados de disco en varias máquinas.
- **Los registros crecen para siempre.** Sin compactación, los tiempos de reinicio y de puesta al día crecen sin límite.

## Solución

Combina un [Registro de escritura anticipada](../registro-de-escritura-anticipada/) por servidor con [Líder y seguidores](../líder-y-seguidores/) y un [Quórum](../quórum/) de mayoría:

1. **Un líder por periodo.** Los servidores eligen un líder para un periodo numerado (un [Reloj de generación](../reloj-de-generación/)). Solo el líder anexa entradas nuevas, así que hay una sola fuente de orden.
2. **Anexa localmente, luego replica.** El líder escribe el comando del cliente en su propio registro con el periodo actual y el siguiente índice, y luego lo envía a los seguidores en una solicitud de anexado que también nombra el índice y el periodo de la entrada inmediatamente anterior.
3. **Revisión de consistencia.** Un seguidor acepta el anexado solo si su propio registro tiene una entrada en ese índice anterior con el mismo periodo. Si no, rechaza, y el líder retrocede una entrada a la vez (o más rápido, con pistas) hasta que coinciden, y luego sobrescribe el sufijo divergente del seguidor. Esto garantiza que si dos registros coinciden en una entrada, coinciden en todo lo anterior.
4. **Confirma por mayoría.** Una vez que una mayoría de servidores (incluido el líder) guardó una entrada de forma durable, el líder la marca como confirmada avanzando su índice de confirmación, la [Marca de agua alta](../marca-de-agua-alta/). Envía el nuevo índice de confirmación a los seguidores en los mensajes posteriores.
5. **Aplica en orden.** Cada servidor aplica las entradas confirmadas a su [máquina de estados](https://en.wikipedia.org/wiki/State_machine_replication), una tras otra, en orden de índice. El líder le responde al cliente después de aplicar.
6. **Elecciones seguras.** Un servidor vota solo por un candidato cuyo registro esté al menos tan actualizado como el suyo. Como cualquier par de mayorías se traslapa, un nuevo líder siempre tiene cada entrada confirmada.

Los participantes son:

- **Registro**: una secuencia ordenada y durable de entradas, cada una con un índice, un periodo y un comando.
- **Líder**: acepta los comandos de los clientes, replica las entradas y rastrea el progreso de cada seguidor.
- **Seguidores**: guardan las entradas, revisan la consistencia y aplican las entradas confirmadas.
- **Índice de confirmación (marca de agua alta)**: el índice más alto que se sabe guardado en una mayoría.
- **Máquina de estados**: la lógica de aplicación determinista, como un mapa de llave-valor o una tabla de asignación de trabajos.

## Estructura

```mermaid
sequenceDiagram
    participant Client
    participant L as Leader (term 4)
    participant F1 as Follower 1
    participant F2 as Follower 2
    Client->>L: assign job-7 to worker-x
    Note over L: append index 52, term 4
    L->>F1: append [52] prev=(51, term 4), commit=51
    L->>F2: append [52] prev=(51, term 4), commit=51
    F1-->>L: ok, matched 52
    Note over L: 2 of 3 have 52, commitIndex = 52, apply
    L-->>Client: done
    F2-->>L: ok, matched 52
    L->>F1: heartbeat, commit=52
    L->>F2: heartbeat, commit=52
    Note over F1,F2: apply index 52
```

El líder no espera a cada seguidor, solo a una mayoría. La confirmación tardía del seguidor 2 no cambia nada de la confirmación. Los seguidores se enteran del índice de confirmación en el siguiente mensaje y aplican hasta él.

## Ejemplo

El ejemplo muestra el núcleo de replicación de un registro al estilo de Raft para el almacén de asignación de trabajos: la revisión de consistencia del seguidor, la confirmación por mayoría del líder y la aplicación en orden. La elección de líder, la persistencia del periodo y del voto, y las instantáneas se dejan fuera para mantenerlo legible; las notas las cubren.

```typescript
interface LogEntry<C> { index: number; term: number; command: C }

interface AppendRequest<C> {
  term: number;
  leaderId: string;
  prevIndex: number;
  prevTerm: number;
  entries: LogEntry<C>[];
  leaderCommit: number;
}

interface AppendResponse { term: number; success: boolean; matchIndex: number }

interface StateMachine<C> { apply(command: C): void }

class ReplicaLog<C> {
  readonly entries: LogEntry<C>[] = []; // entries[i] has index i + 1
  commitIndex = 0;
  private lastApplied = 0;

  constructor(private readonly machine: StateMachine<C>) {}

  get lastIndex(): number { return this.entries.length; }
  termAt(index: number): number { return index === 0 ? 0 : (this.entries[index - 1]?.term ?? -1); }

  append(entry: LogEntry<C>): void { this.entries.push(entry); } // real code: fsync before acknowledging

  truncateFrom(index: number): void { this.entries.length = index - 1; }

  advanceCommit(to: number): void {
    this.commitIndex = Math.max(this.commitIndex, Math.min(to, this.lastIndex));
    while (this.lastApplied < this.commitIndex) {
      this.lastApplied++;
      this.machine.apply(this.entries[this.lastApplied - 1]!.command);
    }
  }
}

export class Follower<C> {
  currentTerm = 0;
  constructor(readonly log: ReplicaLog<C>) {}

  handleAppend(req: AppendRequest<C>): AppendResponse {
    if (req.term < this.currentTerm) return { term: this.currentTerm, success: false, matchIndex: 0 };
    this.currentTerm = req.term;

    if (this.log.termAt(req.prevIndex) !== req.prevTerm) {
      return { term: this.currentTerm, success: false, matchIndex: 0 }; // leader will back up
    }
    for (const entry of req.entries) {
      if (this.log.termAt(entry.index) !== entry.term) {
        if (entry.index <= this.log.lastIndex) this.log.truncateFrom(entry.index); // drop divergent suffix
        this.log.append(entry);
      }
    }
    const matchIndex = req.prevIndex + req.entries.length;
    this.log.advanceCommit(Math.min(req.leaderCommit, matchIndex));
    return { term: this.currentTerm, success: true, matchIndex };
  }
}

type Send<C> = (peer: string, req: AppendRequest<C>) => Promise<AppendResponse>;

export class Leader<C> {
  private readonly nextIndex = new Map<string, number>();
  private readonly matchIndex = new Map<string, number>();

  constructor(
    readonly id: string,
    readonly term: number,
    private readonly log: ReplicaLog<C>,
    private readonly peers: string[],
    private readonly send: Send<C>,
  ) {
    for (const p of peers) { this.nextIndex.set(p, log.lastIndex + 1); this.matchIndex.set(p, 0); }
  }

  async propose(command: C): Promise<number> {
    const index = this.log.lastIndex + 1;
    this.log.append({ index, term: this.term, command });
    await Promise.allSettled(this.peers.map((p) => this.replicateTo(p)));
    if (this.log.commitIndex < index) throw new Error(`entry ${index} not committed; no majority reachable`);
    return index;
  }

  async replicateTo(peer: string): Promise<void> {
    for (;;) {
      const next = this.nextIndex.get(peer)!;
      const req: AppendRequest<C> = {
        term: this.term, leaderId: this.id,
        prevIndex: next - 1, prevTerm: this.log.termAt(next - 1),
        entries: this.log.entries.slice(next - 1),
        leaderCommit: this.log.commitIndex,
      };
      const res = await this.send(peer, req);
      if (res.term > this.term) throw new Error("newer term seen; stepping down");
      if (res.success) {
        this.matchIndex.set(peer, res.matchIndex);
        this.nextIndex.set(peer, res.matchIndex + 1);
        this.updateCommitIndex();
        return;
      }
      this.nextIndex.set(peer, Math.max(1, next - 1)); // walk back to the last matching entry
    }
  }

  private updateCommitIndex(): void {
    const acked = [this.log.lastIndex, ...this.matchIndex.values()].sort((a, b) => b - a);
    const majorityIndex = acked[Math.floor((this.peers.length + 1) / 2)]!;
    // Only entries from the current term are committed by counting replicas.
    if (majorityIndex > this.log.commitIndex && this.log.termAt(majorityIndex) === this.term) {
      this.log.advanceCommit(majorityIndex);
    }
  }
}
```

La máquina de estados para las asignaciones de trabajos es código común y determinista. Conectar tres réplicas dentro del proceso muestra el flujo:

```typescript
type JobCommand =
  | { type: "assign"; jobId: string; workerId: string }
  | { type: "drain"; workerId: string };

class JobAssignments implements StateMachine<JobCommand> {
  readonly byJob = new Map<string, string>();
  apply(cmd: JobCommand): void {
    if (cmd.type === "assign") this.byJob.set(cmd.jobId, cmd.workerId);
    else for (const [job, worker] of this.byJob) if (worker === cmd.workerId) this.byJob.delete(job);
  }
}

const followers = new Map([
  ["sched-2", new Follower(new ReplicaLog(new JobAssignments()))],
  ["sched-3", new Follower(new ReplicaLog(new JobAssignments()))],
]);
const leaderState = new JobAssignments();
const leader = new Leader<JobCommand>("sched-1", 1, new ReplicaLog(leaderState), [...followers.keys()],
  async (peer, req) => followers.get(peer)!.handleAppend(req));

await leader.propose({ type: "assign", jobId: "nightly-billing", workerId: "worker-x" });
await leader.propose({ type: "drain", workerId: "worker-x" });
console.log(leaderState.byJob.size); // 0 on the leader, and on each follower after the next append
```

La revisión `termAt(majorityIndex) === this.term` es sutil y esencial: el artículo de Raft muestra que un líder que cuenta réplicas de una entrada de un periodo anterior puede confirmar algo que un líder posterior sobrescriba.

## Cuándo usarlo

- Un almacén pequeño y crítico (configuración, metadatos, candados, asignaciones de trabajos, propiedad de particiones) debe sobrevivir a las fallas de servidores sin perder escrituras confirmadas.
- Todas las réplicas deben aplicar las actualizaciones en un solo orden acordado, y los clientes necesitan lecturas o escrituras [linealizables](https://en.wikipedia.org/wiki/Linearizability).
- Puedes ejecutar tres o cinco servidores con enlaces confiables y de baja latencia, por ejemplo, dentro de una región.
- Estás construyendo una base de datos o un broker donde cada partición necesita un líder tolerante a fallas y una historia durable y ordenada.

## Cuándo no usarlo

- Un solo servidor con respaldos y un tiempo de recuperación de minutos es aceptable. El consenso agrega latencia y complejidad operativa.
- El rendimiento de escritura sobre todo un conjunto de datos grande importa más que el orden. Un registro serializa cada escritura; particiona los datos y ejecuta un registro por partición, o elige la [Replicación sin líder](../replicación-sin-líder/).
- Las réplicas abarcan continentes y cada escritura pagaría viajes de ida y vuelta intercontinentales. Considera la [Replicación multilíder](../replicación-multilíder/) con resolución de conflictos.
- Solo necesitas que las escrituras de un nodo sean durables ante sus propias caídas. Un [Registro de escritura anticipada](../registro-de-escritura-anticipada/) local basta.
- Estás diseñando eventos de negocio para que otros servicios los consuman. Eso es la [Fuente de eventos](../fuente-de-eventos/), una decisión de modelado del dominio; un registro replicado es un mecanismo de infraestructura (aunque uno puede alojar al otro).
- Las copias asíncronas con posible pérdida de datos en una conmutación por error son aceptables. La [Replicación primario-réplica](../replicación-primario-réplica/) simple es más barata.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sobrevive a la pérdida de cualquier minoría de servidores sin perder escrituras confirmadas | Cada escritura necesita un viaje de ida y vuelta a una mayoría y vaciados durables |
| Un solo orden total hace idénticas las réplicas y simple el razonamiento | El rendimiento está acotado por un líder por registro |
| Conmutación por error automática del líder sin cerebro dividido | Una mayoría debe ser alcanzable; una partición minoritaria no puede escribir |
| El registro sirve también como pista de auditoría y como fuente para la captura de cambios | La compactación del registro, las instantáneas y los cambios de membresía agregan una complejidad real |
| Existen implementaciones maduras (bibliotecas de Raft, etcd, ZooKeeper) | Los errores sutiles se esconden en casos límite; las versiones caseras son riesgosas |

La tensión central está entre la consistencia y la disponibilidad, como la plantea el [teorema CAP](https://en.wikipedia.org/wiki/CAP_theorem). Un registro replicado elige la consistencia: el lado minoritario de una partición deja de aceptar escrituras en lugar de divergir. A cambio, obtienes un sistema que se comporta como un solo servidor confiable. Págalo en el estado pequeño y crítico que lo necesita, y guarda los datos masivos en otro lado.

## Notas de implementación

- **Persiste antes de confirmar.** Los seguidores deben vaciar las entradas (y los servidores deben vaciar su periodo actual y su voto) antes de responder, o una caída puede deshacer un voto o una confirmación.
- **Usa una biblioteca.** Las bibliotecas maduras de Raft (raft de etcd, raft de HashiCorp, Apache Ratis) codifican años de correcciones. Escribe la tuya solo para aprender.
- **Toma instantáneas y trunca.** Toma periódicamente una instantánea de la máquina de estados y descarta el registro anterior a ella; envía instantáneas a los seguidores que estén demasiado atrasados. Un [Registro segmentado](../registro-segmentado/) hace barato el truncado.
- **Aplica en un solo hilo.** Una [Cola de actualización singular](../cola-de-actualización-singular/) mantiene la aplicación estrictamente ordenada sin candados.
- **Agrupa y encadena.** Agrupa los comandos de los clientes en un solo anexado y mantén varios anexados en vuelo hacia cada seguidor para recuperar rendimiento.
- **Las lecturas necesitan cuidado.** Leer del estado del líder puede devolver datos obsoletos si existe un líder más nuevo; usa revisiones de read-index o un [Arrendamiento](../arrendamiento/) del líder, o enruta las lecturas que toleran desactualización a las [Lecturas en seguidores](../lecturas-en-seguidores/).
- **Cambia la membresía un paso a la vez.** Agregar o quitar servidores cambia lo que significa «mayoría»; usa el consenso conjunto del protocolo o su procedimiento de cambio de un solo servidor.
- **Prueba bajo fallas.** Las pruebas aleatorias que descartan, retrasan y reordenan mensajes y tiran servidores (al estilo de Jepsen) encuentran errores que las pruebas unitarias nunca encontrarán.

## Usos conocidos

- etcd y Consul guardan la configuración del clúster en un registro replicado con Raft; Kubernetes guarda todo su estado en etcd.
- Apache ZooKeeper replica su árbol mediante el protocolo de difusión atómica Zab.
- CockroachDB, TiKV y YugabyteDB ejecutan un grupo de Raft por rango de datos.
- Apache Kafka replica el registro de cada partición en las réplicas sincronizadas, y su modo KRaft gestiona los metadatos del clúster en un registro basado en Raft.
- Google Chubby y Spanner usan Multi-Paxos para replicar sus registros.

## Patrones relacionados

- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): el bloque de construcción de un solo nodo; un registro replicado es un registro de escritura anticipada copiado mediante consenso.
- [Líder y seguidores](../líder-y-seguidores/): la estructura de papeles que usa todo registro replicado.
- [Quórum](../quórum/): la regla de mayoría que hace que las confirmaciones sobrevivan a las fallas.
- [Marca de agua alta](../marca-de-agua-alta/): el índice de confirmación que les dice a los servidores qué es seguro aplicar y exponer.
- [Reloj de generación](../reloj-de-generación/): el número de periodo que permite a los servidores rechazar a un líder depuesto.
- [Paxos](../paxos/): el algoritmo de consenso que Multi-Paxos repite por cada posición del registro.
- [Cola de actualización singular](../cola-de-actualización-singular/): aplica las entradas confirmadas en orden en un solo hilo.
- [Elección de líder](../elección-de-líder/): elige al líder que ordena el registro.
- [Canal de un solo socket](../canal-de-un-solo-socket/): mantiene en orden los mensajes de anexado hacia cada seguidor.

## Referencias y lecturas adicionales

- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», *Proceedings of the USENIX Annual Technical Conference*, 2014. El artículo de Raft. <https://www.usenix.org/conference/atc14/technical-sessions/presentation/ongaro>
- El sitio web de Raft, con el artículo, visualizaciones y una lista de implementaciones. <https://raft.github.io/>
- Fred B. Schneider, «Implementing Fault-Tolerant Services Using the State Machine Approach: A Tutorial», *ACM Computing Surveys*, 1990. <https://doi.org/10.1145/98163.98167>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Incluye el patrón Replicated Log. <https://martinfowler.com/articles/patterns-of-distributed-systems/replicated-log.html>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira y Benjamin Reed, «ZooKeeper: Wait-free Coordination for Internet-scale Systems», *USENIX Annual Technical Conference*, 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Jay Kreps, «The Log: What every software engineer should know about real-time data's unifying abstraction», blog de LinkedIn Engineering, 2013.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulos 5 y 9. <https://dataintensive.net/>
- Wikipedia, «State machine replication». <https://en.wikipedia.org/wiki/State_machine_replication>
- Wikipedia, «Raft (algorithm)». <https://en.wikipedia.org/wiki/Raft_(algorithm)>
