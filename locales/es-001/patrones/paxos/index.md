---
title: Paxos
slug: paxos
category: distributed-systems
kind: pattern
summary: Permite que un grupo de servidores se ponga de acuerdo sobre un solo valor a pesar de caídas y mensajes perdidos, ejecutando dos fases basadas en quórum, preparar y aceptar, bajo números de boleta siempre crecientes.
aliases:
  - Paxos de un solo decreto
  - Algoritmo del Sínodo
  - Paxos
  - Single-Decree Paxos
  - Synod Algorithm
tags:
  - distributed-systems
  - consensus
  - fault-tolerance
  - quorum
related:
  - registro-replicado
  - quórum
  - reloj-de-generación
  - elección-de-líder
  - confirmación-en-dos-fases
  - arrendamiento
  - token-de-cercado
  - candado-distribuido
---
# Paxos

## Resumen

Paxos es un algoritmo de [consenso](https://en.wikipedia.org/wiki/Consensus_(computer_science)): permite que un grupo de servidores elija exactamente un valor aun cuando algunos de ellos se caen, los mensajes se pierden o se retrasan, y varios servidores proponen valores distintos a la vez. Un proponente primero reserva una boleta numerada con una mayoría de aceptadores (preparar), se entera de cualquier valor que ya hayan aceptado, y luego le pide a una mayoría que acepte un valor bajo esa boleta (aceptar). Una vez que una mayoría acepta, el valor queda elegido para siempre.

## También conocido como

Paxos de un solo decreto (Single-Decree Paxos), el algoritmo del Sínodo (Synod algorithm, el nombre de Lamport para el protocolo central en "The Part-Time Parliament"). Repetirlo para cada posición de un registro, con un líder estable, se llama Multi-Paxos.

## Intención

Llegar a un acuerdo sobre un valor entre un conjunto de servidores poco confiables, de modo que el valor elegido nunca se pierda ni cambie una vez que una mayoría lo aceptó, y de modo que el grupo todavía pueda decidir mientras una mayoría esté arriba y pueda comunicarse entre sí.

## Problema

Tu plataforma de facturación ejecuta un trabajo de facturación nocturno, y tres servidores planificadores pueden lanzarlo. Exactamente un worker debe ser dueño de la ejecución de cada noche: dos dueños les cobrarían dos veces a los clientes, y ningún dueño no le cobraría a nadie. Los planificadores deben ponerse de acuerdo en que "el dueño de la ejecución del 2026-12-11 es worker-b", y cada planificador, incluido uno que estaba dormido durante la decisión, debe enterarse después de la misma respuesta.

Los esquemas simples se rompen. "Decide el servidor con el ID más bajo" falla cuando ese servidor está caído. "Gana el primer mensaje" falla porque distintos servidores ven los mensajes en distinto orden. Pedirle a cada servidor que vote y exigir unanimidad falla cuando cualquier servidor es inalcanzable. La votación por mayoría es el instinto correcto, pero una votación por mayoría ingenua todavía puede dividirse cuando dos proponentes se ejecutan a la vez y cada uno reúne votos de servidores que se traslapan y que luego cambian de opinión.

Necesitas un protocolo en el que las propuestas en competencia no puedan ganar ambas, una decisión sobreviva a la caída de cualquier minoría, y los que llegan tarde estén obligados a adoptar la decisión existente en lugar de sobrescribirla.

## Contexto y fuerzas

- **Los servidores se caen y se reinician.** Cada uno debe recordar sus promesas entre reinicios, o se le puede engañar para que se contradiga.
- **Los mensajes se pierden, se retrasan, se duplican y se reordenan.** El protocolo no puede apoyarse en los tiempos para la seguridad.
- **Varios proponentes pueden actuar de forma concurrente.** La elección de líder es a su vez un problema de consenso, así que no puedes suponer un solo proponente.
- **La seguridad nunca debe violarse.** Elegir dos valores, aunque sea una vez, es inaceptable.
- **La vida puede retrasarse.** El [resultado de imposibilidad FLP](https://en.wikipedia.org/wiki/Consensus_(computer_science)) demuestra que ningún algoritmo determinista puede garantizar la terminación en un sistema completamente asíncrono con siquiera una caída, así que aceptas que el avance pueda estancarse bajo contención y usas tiempos de espera y retrocesos para restaurarlo.
- **Las mayorías se traslapan.** Cualquier par de mayorías del mismo grupo comparte al menos un miembro, que es la propiedad que explota Paxos.

## Solución

Paxos tiene tres papeles, que en la práctica cada servidor desempeña a la vez: los **proponentes** sugieren valores, los **aceptadores** votan y los **aprendices** averiguan qué se eligió. Cada propuesta lleva un **número de boleta** que es único y está totalmente ordenado, normalmente un par de (ronda, ID del proponente). Un [Reloj de generación](../reloj-de-generación/) es la misma idea.

**Fase 1, preparar.** Un proponente elige una boleta más alta que cualquiera que haya visto y envía `prepare(b)` a los aceptadores. Un aceptador que no ha prometido una boleta más alta promete no aceptar nada por debajo de `b`, registra de forma durable esa promesa y responde con el valor de boleta más alta que ya aceptó, si hay alguno.

**Fase 2, aceptar.** Si una mayoría prometió, el proponente elige su valor: si alguna respuesta contenía un valor aceptado, debe usar el valor con la boleta más alta entre ellos; solo si ninguna lo tenía puede usar el suyo. Envía `accept(b, value)`. Un aceptador acepta a menos que desde entonces haya prometido una boleta más alta, registra la aceptación de forma durable y responde.

**Elegido.** Una vez que una mayoría aceptó la misma boleta, el valor está elegido. Los aprendices lo descubren al saber de una mayoría, o porque el proponente se los dice.

¿Por qué funciona? Supón que el valor `v` se eligió en la boleta 5 por una mayoría. Cualquier proponente con una boleta más alta debe obtener promesas de una mayoría, y esa mayoría se traslapa con la que aceptó `v`. Así que al menos una promesa reporta `v`, y la prueba de Lamport muestra que el valor de boleta más alta reportado siempre es `v`, lo que obliga al nuevo proponente a proponer `v` otra vez. Los proponentes en competencia pueden hacer que los demás reintenten, pero no pueden hacer que el grupo elija dos valores.

Los participantes son:

- **Proponente**: impulsa las dos fases y reintenta con boletas más altas.
- **Aceptador**: guarda de forma durable la boleta prometida más alta y la última (boleta, valor) aceptada.
- **Aprendiz**: determina el valor elegido a partir de una mayoría de aceptaciones.
- **[Quórum](../quórum/)**: cualquier mayoría de aceptadores; Flexible Paxos muestra que solo los quórums de la fase 1 y de la fase 2 necesitan intersecarse.

## Estructura

```mermaid
sequenceDiagram
    participant P as Proposer (sched-1)
    participant A1 as Acceptor 1
    participant A2 as Acceptor 2
    participant A3 as Acceptor 3
    P->>A1: prepare(ballot 3.sched-1)
    P->>A2: prepare(ballot 3.sched-1)
    P->>A3: prepare(ballot 3.sched-1)
    A1-->>P: promise, accepted none
    A2-->>P: promise, accepted (2.sched-2, worker-b)
    Note over A3: crashed
    Note over P: majority promised; must propose worker-b
    P->>A1: accept(3.sched-1, worker-b)
    P->>A2: accept(3.sched-1, worker-b)
    A1-->>P: accepted
    A2-->>P: accepted
    Note over P: chosen = worker-b
```

Sched-1 quería a worker-a, pero el aceptador 2 reporta que una boleta anterior de sched-2 ya logró que se aceptara worker-b en algún lado. Sched-1 no sabe si worker-b fue elegido, así que va a lo seguro y propone worker-b. La caída del aceptador 3 no importa, porque dos de tres son mayoría.

## Ejemplo

El ejemplo implementa Paxos de un solo decreto para elegir al dueño de una ejecución de facturación. Los aceptadores persisten su estado antes de responder; el transporte está abstraído para que pueda ser HTTP o gRPC en producción y en memoria en las pruebas.

```typescript
interface Ballot { round: number; proposerId: string }

const compareBallots = (a: Ballot, b: Ballot): number =>
  a.round - b.round || a.proposerId.localeCompare(b.proposerId);

interface Accepted<V> { ballot: Ballot; value: V }

type PrepareReply<V> =
  | { ok: true; accepted?: Accepted<V> }
  | { ok: false; promised: Ballot };

type AcceptReply = { ok: true } | { ok: false; promised: Ballot };

interface AcceptorState<V> { promised?: Ballot; accepted?: Accepted<V> }

interface DurableStore<V> {
  load(): Promise<AcceptorState<V>>;
  save(state: AcceptorState<V>): Promise<void>; // must fsync before resolving
}

export class Acceptor<V> {
  private state: AcceptorState<V> = {};
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly store: DurableStore<V>) {}

  async init(): Promise<void> {
    this.state = await this.store.load();
  }

  prepare(ballot: Ballot): Promise<PrepareReply<V>> {
    return this.serialized(async () => {
      const { promised, accepted } = this.state;
      if (promised && compareBallots(ballot, promised) <= 0) return { ok: false, promised };
      this.state = { promised: ballot, accepted };
      await this.store.save(this.state); // a promise forgotten after a crash breaks safety
      return { ok: true, accepted };
    });
  }

  accept(ballot: Ballot, value: V): Promise<AcceptReply> {
    return this.serialized(async () => {
      const { promised } = this.state;
      if (promised && compareBallots(ballot, promised) < 0) return { ok: false, promised };
      this.state = { promised: ballot, accepted: { ballot, value } };
      await this.store.save(this.state);
      return { ok: true };
    });
  }

  // One request at a time, so a save cannot interleave with another check.
  private serialized<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

export interface AcceptorClient<V> {
  prepare(ballot: Ballot): Promise<PrepareReply<V>>;
  accept(ballot: Ballot, value: V): Promise<AcceptReply>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class Proposer<V> {
  private round = 0;

  constructor(
    private readonly id: string,
    private readonly acceptors: AcceptorClient<V>[],
    private readonly maxAttempts = 10,
  ) {}

  private get majority(): number {
    return Math.floor(this.acceptors.length / 2) + 1;
  }

  async propose(myValue: V): Promise<V> {
    for (let attempt = 0; attempt < this.maxAttempts; attempt++) {
      const ballot: Ballot = { round: ++this.round, proposerId: this.id };

      const promises = await this.ask((a) => a.prepare(ballot));
      const granted = promises.filter((r) => r.ok);
      if (granted.length >= this.majority) {
        // Adopt the highest-ballot value any acceptor has already accepted.
        const prior = granted
          .flatMap((r) => (r.ok && r.accepted ? [r.accepted] : []))
          .sort((x, y) => compareBallots(y.ballot, x.ballot))[0];
        const value = prior ? prior.value : myValue;

        const acks = await this.ask((a) => a.accept(ballot, value));
        if (acks.filter((r) => r.ok).length >= this.majority) return value;
        this.observe(acks);
      } else {
        this.observe(promises);
      }
      await sleep(20 + Math.random() * 100 * (attempt + 1)); // randomized backoff breaks duels
    }
    throw new Error(`no value chosen after ${this.maxAttempts} attempts`);
  }

  private async ask<R>(call: (a: AcceptorClient<V>) => Promise<R>): Promise<R[]> {
    const settled = await Promise.allSettled(this.acceptors.map(call));
    return settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
  }

  private observe(replies: ({ ok: true } | { ok: false; promised: Ballot })[]): void {
    for (const r of replies) if (!r.ok) this.round = Math.max(this.round, r.promised.round);
  }
}
```

Dos planificadores compiten por asignar la misma ejecución de facturación, cada uno prefiriendo un worker distinto. Termine el que termine, ambos se enteran del mismo dueño:

```typescript
interface RunOwner { runDate: string; workerId: string }

const memoryStore = <V>(): DurableStore<V> => {
  let saved: AcceptorState<V> = {};
  return { load: async () => saved, save: async (s) => { saved = structuredClone(s); } };
};

const acceptors = await Promise.all(
  [1, 2, 3].map(async () => {
    const a = new Acceptor<RunOwner>(memoryStore<RunOwner>());
    await a.init();
    return a;
  }),
);

const sched1 = new Proposer<RunOwner>("sched-1", acceptors);
const sched2 = new Proposer<RunOwner>("sched-2", acceptors);

const [seen1, seen2] = await Promise.all([
  sched1.propose({ runDate: "2026-12-11", workerId: "worker-a" }),
  sched2.propose({ runDate: "2026-12-11", workerId: "worker-b" }),
]);
console.log(seen1.workerId === seen2.workerId); // always true
```

En un despliegue real, indexarías el estado de los aceptadores por la fecha de la ejecución (una instancia de Paxos por decisión), agregarías un [Tiempo de espera](../tiempo-de-espera/) a cada llamada remota, y harías que el ganador usara la boleta como un [Token de cercado](../token-de-cercado/) cuando toque el sistema de facturación.

## Cuándo usarlo

- Un grupo de servidores debe ponerse de acuerdo sobre un hecho que no puede deshacerse: un líder, el dueño de un candado, una versión de configuración, la siguiente entrada de un registro.
- La seguridad debe mantenerse ante retrasos arbitrarios de los mensajes y caídas de los servidores, y puedes ejecutar al menos tres aceptadores.
- Estás construyendo un servicio de coordinación, un almacén de metadatos o una base de datos replicada, donde Multi-Paxos o un pariente ordena el registro.
- Necesitas semántica de comparar y fijar sobre una sola clave entre réplicas, como en las transacciones ligeras.

## Cuándo no usarlo

- Un servicio de coordinación existente (etcd, ZooKeeper, Consul) o una base de datos con escrituras condicionales ya te da el acuerdo que necesitas. Úsalo en lugar de implementar consenso.
- Necesitas todo un registro ordenado en lugar de un valor. Usa un [Registro replicado](../registro-replicado/) construido sobre Raft o Multi-Paxos; ejecutar instancias independientes de un solo decreto por entrada es lento.
- Cada participante debe estar de acuerdo con un cambio, como al confirmar una transacción entre bases de datos. Eso es confirmación atómica, el trabajo de la [Confirmación en dos fases](../confirmación-en-dos-fases/); Paxos solo necesita una mayoría y dejaría que un participante en desacuerdo quedara en minoría.
- Los nodos pueden mentir o estar comprometidos. Paxos tolera caídas, no [fallas bizantinas](https://en.wikipedia.org/wiki/Byzantine_fault); necesitas un protocolo tolerante a fallas bizantinas.
- El acuerdo eventual basta. La [Diseminación por chismes](../diseminación-por-chismes/) o un CRDT es mucho más barato.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Demostrado seguro ante caídas, pérdidas, retrasos y reordenamientos | Difícil de entender y fácil de implementar con errores sutiles |
| Tolera la falla de cualquier minoría de aceptadores | Dos viajes de ida y vuelta por decisión en su forma básica |
| No requiere un líder fijo para la seguridad | Los proponentes en duelo pueden retrasar el avance de forma indefinida sin retroceso ni un líder |
| Se generaliza a registros (Multi-Paxos), quórums flexibles y caminos rápidos | El artículo le deja a quien implementa la gestión del registro, el cambio de membresía y las instantáneas |
| Sostiene sistemas de producción ampliamente desplegados | Cada escritura de un aceptador debe ser durable, lo que agrega latencia de disco |

La tensión central está entre la seguridad y la vida. Paxos nunca compromete la seguridad: sin importar cómo se retrasen los mensajes, nunca se eligen dos valores. El precio es que no puede prometer terminar mientras los proponentes sigan adelantándose unos a otros. Los sistemas prácticos resuelven esto eligiendo un proponente distinguido (un líder que tiene un [Arrendamiento](../arrendamiento/)), lo que convierte a Paxos en un protocolo rápido de un viaje de ida y vuelta en el caso común, y recurren a las rondas completas de dos fases solo cuando cambia el liderazgo.

## Notas de implementación

- **Persiste antes de responder.** Un aceptador que olvida una promesa después de un reinicio puede romper la seguridad. Este es el error de implementación más común.
- **Haz únicas las boletas.** Incluye el ID del proponente en la boleta para que dos proponentes nunca usen el mismo número.
- **Retrocede de forma aleatoria.** Dos proponentes que se adelantan sin parar uno al otro es el livelock clásico; los retrasos aleatorios o un líder lo arreglan.
- **Usa Multi-Paxos para los registros.** Un líder estable ejecuta la fase 1 una vez para todas las posiciones futuras y luego emite solo mensajes de la fase 2, un viaje de ida y vuelta por entrada.
- **Aprende de forma eficiente.** Los aceptadores pueden avisarles directamente a los aprendices, o el proponente puede difundir el valor elegido después de la fase 2.
- **Lee los relatos de ingeniería.** "Paxos Made Live" describe lo que Google tuvo que agregar para construir Chubby: manejo de la corrupción de disco, arrendamientos del maestro, membresía del grupo y pruebas extensas.
- **Prefiere una biblioteca o un servicio.** A menos que el consenso sea tu producto, usa etcd, ZooKeeper o una biblioteca bien probada y dedica tu esfuerzo a la aplicación.

## Usos conocidos

- El servicio de candados Chubby de Google usa Multi-Paxos para replicar su base de datos, como se describe en el artículo de Burrows de 2006 y en "Paxos Made Live".
- Google Spanner replica cada división de datos con un grupo de Paxos.
- Apache Cassandra implementa las transacciones ligeras (comparar y fijar) con un protocolo basado en Paxos.
- Los monitores de Ceph usan Paxos para ponerse de acuerdo sobre el mapa del clúster.
- Raft, Zab (ZooKeeper) y Viewstamped Replication resuelven el mismo problema con diseños muy relacionados.

## Patrones relacionados

- [Registro replicado](../registro-replicado/): ejecuta el consenso una vez por entrada del registro; Multi-Paxos y Raft son sus motores habituales.
- [Quórum](../quórum/): las mayorías que se traslapan y que hacen seguro a Paxos.
- [Reloj de generación](../reloj-de-generación/): el número monotónicamente creciente que Paxos llama boleta.
- [Elección de líder](../elección-de-líder/): puede construirse sobre Paxos, y Multi-Paxos usa un líder para saltarse la fase 1.
- [Confirmación en dos fases](../confirmación-en-dos-fases/): la confirmación atómica necesita unanimidad; Paxos necesita una mayoría. Paxos Commit los combina.
- [Arrendamiento](../arrendamiento/): le da a un líder de Paxos un derecho con límite de tiempo para actuar solo, para lecturas rápidas y menos duelos.
- [Token de cercado](../token-de-cercado/): la boleta elegida protege a los recursos posteriores de un proponente depuesto.
- [Candado distribuido](../candado-distribuido/): una aplicación común cuya corrección depende del consenso por debajo.

## Referencias y lecturas adicionales

- Leslie Lamport, "The Part-Time Parliament", *ACM Transactions on Computer Systems*, 1998. El artículo original. <https://doi.org/10.1145/279227.279229>
- Leslie Lamport, "Paxos Made Simple", *ACM SIGACT News*, 2001. La versión corta y en lenguaje llano. <https://lamport.azurewebsites.net/pubs/paxos-simple.pdf>
- Tushar Chandra, Robert Griesemer y Joshua Redstone, "Paxos Made Live: An Engineering Perspective", *Proceedings of the 26th ACM Symposium on Principles of Distributed Computing* (PODC), 2007. <https://doi.org/10.1145/1281100.1281103>
- Mike Burrows, "The Chubby Lock Service for Loosely-Coupled Distributed Systems", *OSDI*, 2006. <https://www.usenix.org/legacy/event/osdi06/tech/burrows.html>
- Heidi Howard, Dahlia Malkhi y Alexander Spiegelman, "Flexible Paxos: Quorum Intersection Revisited", 2016. <https://arxiv.org/abs/1608.06696>
- Michael J. Fischer, Nancy A. Lynch y Michael S. Paterson, "Impossibility of Distributed Consensus with One Faulty Process", *Journal of the ACM*, 1985. <https://doi.org/10.1145/3149.214121>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Incluye el patrón Paxos. <https://martinfowler.com/articles/patterns-of-distributed-systems/paxos.html>
- Wikipedia, "Paxos (computer science)". <https://en.wikipedia.org/wiki/Paxos_(computer_science)>
