---
title: Reloj de generación
slug: reloj-de-generación
category: distributed-systems
kind: pattern
summary: Numera cada periodo de liderazgo con una generación monotónicamente creciente, persístela y adjúntala a cada mensaje para que los nodos puedan rechazar las solicitudes de un líder que ya fue reemplazado.
aliases:
  - Época
  - Periodo
  - Época del líder
  - Generation Clock
  - Epoch
  - Term
  - Leader epoch
tags:
  - leadership
  - consensus
  - distributed-systems
  - split-brain
related:
  - elección-de-líder
  - líder-y-seguidores
  - token-de-cercado
  - arrendamiento
  - latido
  - reloj-de-lamport
  - registro-replicado
  - quórum
---
# Reloj de generación

## Resumen

Un reloj de generación es un solo contador que sube en uno cada vez que un clúster obtiene un nuevo líder. El líder marca cada solicitud que envía con su generación, y cada uno de los demás nodos recuerda la generación más alta que ha visto y rechaza cualquier cosa más antigua. Un líder que estuvo pausado, particionado o que simplemente tardó en notar su propio reemplazo se vuelve entonces inofensivo: en el momento en que habla, su generación obsoleta lo delata y el clúster le dice que deje su puesto.

## También conocido como

Época (epoch, en Zab de ZooKeeper y en la controller epoch y la leader epoch de Kafka), periodo (term, en Raft), número de boleta o número de propuesta (en Paxos, con un papel relacionado). El nombre «Generation Clock» viene del catálogo de Unmesh Joshi.

## Intención

Detectar y neutralizar a los líderes obsoletos dándole a cada periodo de liderazgo una identidad única y ordenada que todos los nodos puedan comparar de forma barata y que sobreviva a los reinicios.

## Problema

Imagina un registro replicado de eventos de pedidos con tres nodos. El nodo A es el líder y replica cada pedido nuevo hacia B y C. Una pausa larga de [recolección de basura](https://en.wikipedia.org/wiki/Garbage_collection_(computer_science)) congela a A durante doce segundos. B y C dejan de recibir los mensajes del patrón [Latido](../latido/), deciden que A está muerto y eligen a B como nuevo líder. B empieza a aceptar pedidos.

Entonces A despierta. Desde el punto de vista de A, no pasó nada: su última instrucción fue «replica el pedido 9001 a los seguidores», así que lo hace. C recibe una solicitud de anexado de A y otra de B para la misma posición del registro. ¿Cuál debería aceptar?

Sin información extra, C no puede saberlo. Ambos dicen ser el líder. Si C acepta la escritura de A, puede sobrescribir un pedido que B ya le confirmó a un cliente. Preguntar «¿quién es el líder?» mediante marcas de tiempo tampoco ayuda: los relojes de pared de A y de B no coinciden, y el reloj de A no se detuvo durante su pausa. Lo que C necesita es un valor que diga qué líder es más nuevo, independiente de los relojes y de lo que cualquier nodo crea sobre sí mismo.

## Contexto y fuerzas

- **Los líderes pueden ser reemplazados sin saberlo.** Las pausas, las particiones y las redes lentas permiten que un líder antiguo siga actuando después de que el clúster siguió adelante.
- **Los relojes de pared no pueden ordenar el liderazgo.** El [desfase de relojes](https://en.wikipedia.org/wiki/Clock_drift) y los ajustes de sincronización de hora hacen que las marcas de tiempo no sean fiables para esto.
- **La revisión debe ser barata.** Se ejecuta en cada solicitud que recibe un seguidor.
- **Los reinicios no deben borrar la historia.** Un nodo que se reinicia y olvida la generación actual podría volver a aceptar a un líder obsoleto.
- **Aquí solo importan los cambios de liderazgo.** No necesitas ordenar cada evento, solo distinguir un periodo de liderazgo del siguiente.

## Solución

Mantén un entero, la generación, en cada nodo, y guárdalo de forma durable. Cada vez que un nodo inicia una elección o se vuelve líder, incrementa la generación más allá de cualquier valor que haya visto y persiste el nuevo valor antes de usarlo. Un nodo que gana una elección mediante un [Quórum](../quórum/) de votos tiene, por lo tanto, una generación que ningún líder anterior tuvo jamás.

Cada mensaje de un líder lleva su generación. Cada destinatario aplica tres reglas:

1. **Más baja que la mía**: rechazar, y responder con mi generación actual para que el emisor se entere de que es obsoleto.
2. **Más alta que la mía**: adoptar la nueva generación, persistirla y, si yo era líder o candidato, bajar a seguidor.
3. **Igual a la mía**: procesar con normalidad.

El líder depuesto, al recibir un rechazo que lleva una generación más alta, deja su puesto de inmediato. Los datos que escribe el registro también pueden etiquetarse con la generación que los produjo, lo que ayuda a los seguidores a encontrar y truncar las entradas escritas por un líder que nunca logró confirmarlas.

Los participantes son:

- **Generación**: un entero monotónicamente creciente, guardado de forma durable en cada nodo.
- **Líder**: obtiene una generación nueva al ser elegido y la adjunta a cada solicitud.
- **Seguidores**: comparan las generaciones entrantes con la suya y rechazan las obsoletas.
- **Mecanismo de elección**: decide qué nodo obtiene la nueva generación; consulta [Elección de líder](../elección-de-líder/).

El reloj de generación es un primo estrecho del [Reloj de Lamport](../reloj-de-lamport/). Ambos son contadores lógicos que ordenan cosas sin la hora de pared, pero un reloj de Lamport avanza con cada evento para ordenarlos todos, mientras que una generación avanza solo cuando cambia el liderazgo, para ordenar a los líderes.

## Estructura

```mermaid
sequenceDiagram
    participant A as Node A (old leader)
    participant B as Node B
    participant C as Node C
    Note over A,C: generation 4, A is leader
    Note over A: long GC pause
    B->>C: request vote, generation 5
    C-->>B: vote granted, C now at generation 5
    Note over B: B is leader in generation 5
    B->>C: append(order 9001), generation 5
    C-->>B: ok
    Note over A: A resumes
    A->>C: append(order 9001), generation 4
    C-->>A: rejected, current generation is 5
    Note over A: A steps down to follower
```

La elección de B lleva al clúster a la generación 5. C persiste 5 en cuanto vota. Cuando A despierta y envía una solicitud de la generación 4, C la rechaza y le dice a A la generación actual. A se entera de que fue reemplazado y se vuelve seguidor, sin que ningún nodo necesite consultar un reloj.

## Ejemplo

El ejemplo muestra una réplica del registro de eventos de pedidos. La generación se carga del almacenamiento durable al arrancar y se guarda antes de usarse, así que una caída no puede hacer que el nodo la olvide.

```typescript
interface OrderEvent {
  orderId: string;
  type: "placed" | "paid" | "shipped";
  generation: number; // the leadership period that wrote this entry
}

interface GenerationStore {
  load(): Promise<number>;
  save(generation: number): Promise<void>; // must be durable (fsync) before resolving
}

interface AppendRequest {
  leaderId: string;
  generation: number;
  entries: Omit<OrderEvent, "generation">[];
}

type AppendResponse =
  | { ok: true; generation: number }
  | { ok: false; generation: number; reason: "stale-generation" };

export class StaleLeaderError extends Error {
  constructor(readonly currentGeneration: number) {
    super(`leadership lost: cluster is at generation ${currentGeneration}`);
    this.name = "StaleLeaderError";
  }
}

export class OrderLogReplica {
  private role: "leader" | "follower" = "follower";
  private readonly log: OrderEvent[] = [];

  private constructor(
    readonly id: string,
    private generation: number,
    private readonly store: GenerationStore,
  ) {}

  static async open(id: string, store: GenerationStore): Promise<OrderLogReplica> {
    return new OrderLogReplica(id, await store.load(), store);
  }

  get currentGeneration(): number {
    return this.generation;
  }

  // Called when this node starts an election; votes are collected elsewhere.
  async nextGenerationForElection(): Promise<number> {
    const next = this.generation + 1;
    await this.store.save(next);
    this.generation = next;
    return next;
  }

  becomeLeader(wonGeneration: number): void {
    if (wonGeneration !== this.generation) throw new StaleLeaderError(this.generation);
    this.role = "leader";
  }

  async handleAppend(request: AppendRequest): Promise<AppendResponse> {
    if (request.generation < this.generation) {
      return { ok: false, generation: this.generation, reason: "stale-generation" };
    }
    if (request.generation > this.generation) {
      await this.adopt(request.generation);
    }
    for (const entry of request.entries) this.log.push({ ...entry, generation: request.generation });
    return { ok: true, generation: this.generation };
  }

  async replicate(
    entries: Omit<OrderEvent, "generation">[],
    followers: { send(request: AppendRequest): Promise<AppendResponse> }[],
  ): Promise<void> {
    if (this.role !== "leader") throw new StaleLeaderError(this.generation);
    const request: AppendRequest = { leaderId: this.id, generation: this.generation, entries };
    const responses = await Promise.allSettled(followers.map((f) => f.send(request)));

    for (const result of responses) {
      if (result.status === "fulfilled" && !result.value.ok && result.value.generation > this.generation) {
        await this.adopt(result.value.generation);
        throw new StaleLeaderError(result.value.generation);
      }
    }
    for (const entry of entries) this.log.push({ ...entry, generation: this.generation });
  }

  private async adopt(generation: number): Promise<void> {
    await this.store.save(generation); // persist before acting on it
    this.generation = generation;
    this.role = "follower";
  }
}
```

Aquí está el escenario del problema, ejecutado contra la clase. Un sistema real también esperaría un quórum de confirmaciones antes de confirmar, algo que este ejemplo le deja a [Líder y seguidores](../líder-y-seguidores/).

```typescript
declare function fileStore(path: string): GenerationStore;

const c = await OrderLogReplica.open("node-c", fileStore("/var/lib/orders/c/generation"));

// B won the election for generation 5 and replicates first.
const fromB = await c.handleAppend({
  leaderId: "node-b",
  generation: 5,
  entries: [{ orderId: "9001", type: "placed" }],
});
console.log(fromB); // { ok: true, generation: 5 }

// A wakes from its pause, still believing it leads generation 4.
const fromA = await c.handleAppend({
  leaderId: "node-a",
  generation: 4,
  entries: [{ orderId: "9001", type: "paid" }],
});
console.log(fromA); // { ok: false, generation: 5, reason: "stale-generation" }
```

Cuando la llamada `replicate` de A ve esa respuesta, adopta la generación 5, se vuelve seguidor y lanza `StaleLeaderError`, que sus manejadores de solicitudes convierten en una respuesta de «no soy líder, reintenta contra node-b» para los clientes.

## Cuándo usarlo

- Un clúster elige un líder, y un líder antiguo podría seguir actuando después de haber sido reemplazado.
- Los seguidores deben decidir, por mensaje, si obedecer al emisor.
- Replicas un registro y necesitas distinguir las entradas escritas bajo un líder de las escritas bajo otro, para truncar las entradas en conflicto después de una conmutación por error.
- Los controladores o coordinadores reparten asignaciones (particiones, shards, trabajos), y las asignaciones de un controlador depuesto deben ignorarse.
- Los clientes guardan en caché «quién es el líder» y necesitan una forma barata de enterarse de que su caché está obsoleta.

## Cuándo no usarlo

- No hay líder. Los sistemas entre pares que aceptan escrituras en cualquier lugar necesitan una historia por réplica, como un [Vector de versiones](../vector-de-versiones/), no un solo contador de liderazgo.
- Necesitas ordenar eventos comunes, no periodos de liderazgo; eso es un [Reloj de Lamport](../reloj-de-lamport/) o un [Reloj lógico híbrido](../reloj-lógico-híbrido/).
- El recurso que se protege está fuera del clúster (un almacén de archivos, una API de pagos) y no entiende tus números de generación. Pasa el número como un [Token de cercado](../token-de-cercado/) y haz que el recurso lo revise.
- No puedes guardar el contador de forma durable. Una generación que se reinicia al arrancar rompe la garantía; arregla primero el almacenamiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detecta a los líderes obsoletos sin confiar en ningún reloj | Requiere una escritura durable en cada cambio de generación |
| Una sola comparación de enteros por mensaje, barata y fácil de registrar | Solo protege a los componentes que revisan la generación |
| Los líderes depuestos se enteran rápido y dejan su puesto por su cuenta | Un líder antiguo particionado todavía puede atender lecturas obsoletas hasta que sepa del clúster |
| Etiquetar los datos con generaciones simplifica la reconciliación del registro después de una conmutación por error | Las elecciones que siguen fallando consumen generaciones y pueden ocultar inestabilidad |
| Funciona con cualquier mecanismo de elección | No da ningún orden de los eventos dentro de una generación |

La tensión central es que un reloj de generación es puramente reactivo. No puede impedir que un líder antiguo actúe; solo asegura que cada nodo que sepa del líder antiguo lo ignore. Cualquier cosa que el líder antiguo haga sin contactar a un nodo que conozca la nueva generación (atender lecturas desde el estado local, llamar a una API externa) se cuela. Cierra ese hueco combinando las generaciones con un [Arrendamiento](../arrendamiento/) que el líder antiguo deba tener para atender lecturas, y con tokens de cercado en los recursos externos.

## Notas de implementación

- **Persiste antes de usar.** Guarda una generación nueva de forma durable antes de enviar cualquier mensaje que la lleve, y antes de confirmar una solicitud que la elevó.
- **Responde con tu generación al rechazar.** Así es como un líder obsoleto se entera de que es obsoleto.
- **Los seguidores adoptan las generaciones más altas de cualquier mensaje,** incluidos los votos y los latidos, no solo las solicitudes de anexado.
- **Etiqueta las entradas del registro.** Raft guarda el periodo con cada entrada; ante un conflicto, un seguidor trunca las entradas cuyo periodo no coincide con el del líder.
- **Las generaciones son por grupo.** En un sistema particionado, el grupo de réplicas de cada partición tiene su propia generación; Kafka mantiene una leader epoch por partición y una controller epoch separada para el controlador.
- **Los clientes también pueden llevarla.** Incluir la generación en los metadatos visibles para los clientes les permite detectar un cambio de líder y refrescar su enrutamiento.
- **Prueba con pausas inyectadas.** Congela el proceso del líder en un clúster de prueba y confirma que sus escrituras se rechazan cuando se reanuda.

## Usos conocidos

- Raft llama a la generación «periodo» (term); cada RPC lo lleva, y un nodo que ve un periodo más alto vuelve a seguidor. etcd, Consul y TiKV usan Raft.
- El protocolo Zab de Apache ZooKeeper usa una época, incrustada en los 32 bits altos de cada ID de transacción (zxid).
- Apache Kafka usa una controller epoch para rechazar los comandos de un controlador obsoleto y una leader epoch por partición para reconciliar los registros de las réplicas después de los cambios de líder.
- Los proponentes de Paxos usan números de boleta para que los aceptadores puedan rechazar las propuestas de rondas superadas.

## Patrones relacionados

- [Elección de líder](../elección-de-líder/): decide quién lidera; el reloj de generación les dice a todos qué elección fue la más reciente.
- [Líder y seguidores](../líder-y-seguidores/): la estructura de replicación cuyos mensajes llevan la generación.
- [Token de cercado](../token-de-cercado/): la misma idea aplicada en un recurso externo, normalmente emitida por un servicio de candados.
- [Arrendamiento](../arrendamiento/): acota cuánto tiempo puede actuar un líder sin confirmación; complementa el rechazo a posteriori de la generación.
- [Latido](../latido/): los latidos del líder llevan la generación, que a menudo es como un líder obsoleto se entera de su reemplazo.
- [Reloj de Lamport](../reloj-de-lamport/): un reloj lógico para todos los eventos en lugar de para los cambios de liderazgo.
- [Registro replicado](../registro-replicado/): etiqueta cada entrada con su generación para resolver los conflictos después de una conmutación por error.
- [Quórum](../quórum/): garantiza que solo un candidato pueda ganar una generación dada.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulo «Generation Clock». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Generation Clock», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/generation.html>
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX Annual Technical Conference, 2014. La sección 5.1 presenta los periodos. <https://raft.github.io/raft.pdf>
- Leslie Lamport, «Paxos Made Simple», *ACM SIGACT News* 32(4), 2001.
- Flavio P. Junqueira, Benjamin C. Reed y Marco Serafini, «Zab: High-performance broadcast for primary-backup systems», Proceedings of the IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), 2011.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulos 8 y 9 sobre los tokens de cercado y los números de época. <https://dataintensive.net/>
- Documentación de Apache Kafka. <https://kafka.apache.org/documentation/>
- Wikipedia, «Raft (algorithm)». <https://en.wikipedia.org/wiki/Raft_(algorithm)>
