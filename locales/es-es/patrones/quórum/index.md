---
title: Quórum
slug: quórum
category: distributed-systems
kind: pattern
summary: Exige que un número mínimo de réplicas, elegido para que cualquier par de esos grupos se solape, confirme una decisión antes de que el sistema la trate como tomada.
aliases:
  - Quórum de mayoría
  - Consenso por quórum
  - Quorum
  - Majority quorum
  - Quorum consensus
tags:
  - replication
  - consistency
  - fault-tolerance
  - distributed-systems
related:
  - replicación-sin-líder
  - líder-y-seguidores
  - paxos
  - registro-replicado
  - elección-de-líder
  - marca-de-agua-alta
  - valor-versionado
  - confirmación-en-dos-fases
---
# Quórum

## Resumen

Un quórum es el menor número de nodos que deben estar de acuerdo antes de que un clúster actúe sobre una decisión, con un tamaño tal que cualquier par de quórums comparta al menos un nodo. La elección clásica es una mayoría: con cinco réplicas, tres deben confirmar una escritura antes de que cuente, y cualquier mayoría posterior incluirá con garantía al menos un nodo que la vio. Los quórums permiten que un sistema replicado siga funcionando cuando algunos nodos están caídos, mientras impiden que las dos mitades de un clúster particionado tomen decisiones en conflicto.

## También conocido como

Quórum de mayoría (majority quorum), consenso por quórum (quorum consensus). Cuando las réplicas tienen distintos números de votos, el nombre original de Gifford es votación ponderada (weighted voting).

## Intención

Hacer una decisión durable y visible para cada decisión posterior sin esperar a cada réplica, y garantizar que dos grupos de nodos desconectados nunca puedan creer ambos que tienen la autoridad para decidir.

## Problema

Supón que guardas los niveles de existencias de un almacén en tres réplicas en tres zonas de disponibilidad, para que perder una zona no pierda los datos. La regla más simple, «escribe en las tres y espera a las tres», significa que una zona lenta o caída detiene cada escritura. La regla opuesta, «escribe en cualquiera y responde», es rápida y siempre está disponible, pero un lector que por casualidad pregunta a otra réplica ve el recuento de existencias antiguo, y después de una partición de red ambos lados siguen aceptando escrituras que se contradicen. Un almacén que vende dos veces la última unidad tiene un problema de atención al cliente, no uno teórico.

Necesitas una regla intermedia: esperar a suficientes réplicas para que un lector tenga la garantía de encontrar la última escritura, y a pocas como para que uno o dos fallos no detengan el sistema. También necesitas que la regla resuelva las disputas de liderazgo: durante una [partición de red](https://en.wikipedia.org/wiki/Network_partition), como mucho un lado puede elegir un líder, o terminas en [cerebro dividido](https://en.wikipedia.org/wiki/Split-brain_(computing)) con dos líderes aceptando escrituras.

## Contexto y fuerzas

- **La disponibilidad quiere grupos pequeños.** Cuantas menos confirmaciones esperes, más fallos toleras y menor es tu latencia.
- **La consistencia quiere solape.** Una lectura solo encuentra la última escritura si el conjunto de nodos al que pregunta se interseca con el conjunto que confirmó la escritura.
- **La latencia de cola la fija el miembro más lento que esperas.** Esperar a la mayoría más rápida oculta una réplica lenta; esperar a todas la expone.
- **Las particiones son inevitables.** Cualquier regla debe seguir dando una sola respuesta cuando el clúster se divide en dos.
- **El tamaño del clúster cuesta dinero.** Tolerar más fallos requiere más réplicas: `2f + 1` nodos para sobrevivir a `f` fallos por caída con mayorías.
- **Las lecturas y las escrituras tienen mezclas distintas.** Una carga con muchas lecturas puede preferir quórums de lectura pequeños y quórums de escritura grandes, o al revés.

## Solución

Asigna a cada operación un tamaño de quórum y trátala como completa solo cuando esa cantidad de nodos distintos la haya confirmado. Con `N` réplicas, un quórum de escritura `W` y un quórum de lectura `R`, elige los tamaños de modo que:

- `W + R > N`: cada quórum de lectura se solapa con cada quórum de escritura, así que una lectura ve al menos una copia de la última escritura confirmada.
- `W > N / 2`: cualquier par de quórums de escritura se solapa, así que dos escrituras en conflicto no pueden confirmarse ambas sin que una de ellas sea visible para la otra.

Una mayoría, `floor(N / 2) + 1`, satisface ambas condiciones para lecturas y escrituras, y por eso los protocolos de consenso como [Paxos](../paxos/) y Raft la usan para la elección de líder y la replicación del registro. El solape es una aplicación directa del [principio del palomar](https://en.wikipedia.org/wiki/Pigeonhole_principle): dos grupos, cada uno mayor que la mitad de `N`, no caben en `N` nodos sin compartir uno.

Los participantes son:

- **Réplicas**: los nodos que guardan datos o emiten votos.
- **Coordinador**: la biblioteca cliente, el proxy o el líder que envía una solicitud a las réplicas y cuenta las respuestas.
- **Política de quórum**: los valores de `N`, `R` y `W` (o los pesos de los votos) y la regla para elegir a qué réplicas preguntar.
- **Versión**: cada valor guardado lleva una versión, para que el coordinador pueda saber cuál de las respuestas que recibió es la más nueva. Consulta [Valor versionado](../valor-versionado/).

El quórum es un bloque de construcción, no un protocolo completo. En [Líder y seguidores](../líder-y-seguidores/), el líder cuenta las confirmaciones de los seguidores para decidir cuándo una entrada está confirmada, y avanza su [Marca de agua alta](../marca-de-agua-alta/) en consecuencia. En la [Replicación sin líder](../replicación-sin-líder/), los clientes o los coordinadores cuentan directamente las respuestas de las réplicas. En la [Elección de líder](../elección-de-líder/), un candidato necesita los votos de un quórum para ganar.

## Estructura

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant A as Replica A
    participant B as Replica B
    participant D as Replica C (slow)
    C->>A: put(sku-42, 17, v8)
    C->>B: put(sku-42, 17, v8)
    C->>D: put(sku-42, 17, v8)
    A-->>C: ack
    B-->>C: ack
    Note over C: W = 2 reached, write succeeds
    D-->>C: ack (late, ignored)
    C->>A: get(sku-42)
    C->>D: get(sku-42)
    A-->>C: 17 @ v8
    D-->>C: 17 @ v8
    Note over C: R = 2 reached, return newest version
```

Con `N = 3`, `W = 2` y `R = 2`, el coordinador envía cada solicitud a todas las réplicas y responde en cuanto suficientes respondieron. La escritura tiene éxito una vez que A y B la confirman. Una lectura posterior que por casualidad llega a A y C incluye igualmente a A, que tiene la versión 8, así que el coordinador la devuelve. Si C hubiera respondido con una versión más antigua, el coordinador también escribiría la versión 8 de vuelta en C (reparación en lectura).

## Ejemplo

El ejemplo es un coordinador para niveles de existencias replicados en tres zonas. Su núcleo es un auxiliar que se resuelve en cuanto tienen éxito `needed` llamadas y falla en cuanto un quórum se ha vuelto imposible.

```typescript
interface Versioned<T> {
  value: T;
  version: number; // assigned by the writer, for example from a Lamport or hybrid clock
}

interface Replica<T> {
  readonly id: string;
  put(key: string, entry: Versioned<T>): Promise<void>;
  get(key: string): Promise<Versioned<T> | undefined>;
}

export class QuorumNotReachedError extends Error {
  constructor(
    readonly needed: number,
    readonly succeeded: number,
    readonly failures: readonly unknown[],
  ) {
    super(`quorum not reached: needed ${needed}, got ${succeeded}`);
    this.name = "QuorumNotReachedError";
  }
}

function awaitQuorum<T>(calls: Promise<T>[], needed: number, timeoutMs: number): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const results: T[] = [];
    const failures: unknown[] = [];
    let done = false;

    const finish = (error?: Error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve([...results]);
    };
    const timer = setTimeout(
      () => finish(new QuorumNotReachedError(needed, results.length, failures)),
      timeoutMs,
    );

    for (const call of calls) {
      call.then(
        (result) => {
          results.push(result);
          if (results.length >= needed) finish();
        },
        (error: unknown) => {
          failures.push(error);
          if (calls.length - failures.length < needed) {
            finish(new QuorumNotReachedError(needed, results.length, failures));
          }
        },
      );
    }
  });
}

interface QuorumPolicy {
  writeQuorum: number;
  readQuorum: number;
  timeoutMs: number;
}

export class QuorumStore<T> {
  constructor(
    private readonly replicas: readonly Replica<T>[],
    private readonly policy: QuorumPolicy,
  ) {
    const n = replicas.length;
    if (policy.writeQuorum + policy.readQuorum <= n) throw new Error("R + W must exceed N");
    if (policy.writeQuorum * 2 <= n) throw new Error("W must be a majority of N");
  }

  async write(key: string, entry: Versioned<T>): Promise<void> {
    const calls = this.replicas.map((r) => r.put(key, entry));
    await awaitQuorum(calls, this.policy.writeQuorum, this.policy.timeoutMs);
  }

  async read(key: string): Promise<Versioned<T> | undefined> {
    const calls = this.replicas.map(async (replica) => ({ replica, entry: await replica.get(key) }));
    const responses = await awaitQuorum(calls, this.policy.readQuorum, this.policy.timeoutMs);

    let newest: Versioned<T> | undefined;
    for (const { entry } of responses) {
      if (entry && (!newest || entry.version > newest.version)) newest = entry;
    }
    if (newest) this.repair(key, newest, responses);
    return newest;
  }

  private repair(
    key: string,
    newest: Versioned<T>,
    responses: { replica: Replica<T>; entry: Versioned<T> | undefined }[],
  ): void {
    for (const { replica, entry } of responses) {
      if (!entry || entry.version < newest.version) {
        replica.put(key, newest).catch(() => undefined); // best effort; anti-entropy catches the rest
      }
    }
  }
}
```

Usarlo para los niveles de existencias tiene este aspecto. Las réplicas comparan las versiones en `put` y conservan la más alta, así que una escritura tardía o repetida no puede sobrescribir datos más nuevos.

```typescript
interface StockLevel { sku: string; onHand: number; warehouse: string }

declare function replicaClient(zone: string): Replica<StockLevel>;
declare function nextVersion(): number; // from a hybrid logical clock in practice

const stock = new QuorumStore<StockLevel>(
  [replicaClient("us-east-1a"), replicaClient("us-east-1b"), replicaClient("us-east-1c")],
  { writeQuorum: 2, readQuorum: 2, timeoutMs: 250 },
);

export async function recordPick(sku: string, quantity: number): Promise<StockLevel> {
  const current = await stock.read(sku);
  const onHand = (current?.value.onHand ?? 0) - quantity;
  if (onHand < 0) throw new Error(`insufficient stock for ${sku}`);
  const next = { sku, onHand, warehouse: "reno-1" };
  await stock.write(sku, { value: next, version: nextVersion() });
  return next;
}
```

Sé honesto sobre lo que garantiza este código. Las lecturas y escrituras por quórum aseguran que una lectura que empieza después de que una escritura terminó vea esa escritura. No hacen seguro a `recordPick` cuando dos preparadores de pedidos lo ejecutan de forma concurrente: ambos pueden leer 5, ambos pueden escribir 4. Leer-modificar-escribir necesita una escritura condicional (comparar la versión que leíste), un solo líder por clave o consenso. Por eso la mayoría de los sistemas que necesitan garantías fuertes usan los quórums dentro de un protocolo basado en líder en lugar de por sí solos.

## Cuándo usarlo

- Replicas datos entre dominios de fallo y quieres que las escrituras continúen cuando una minoría de las réplicas está caída.
- Eliges un líder u otorgas un candado y debes garantizar que gane como mucho un candidato, incluso durante una partición.
- Confirmas entradas en un registro replicado y necesitas una regla para saber cuándo una entrada es durable.
- Quieres ocultar la latencia de cola de una réplica lenta respondiendo en cuanto responde la mayoría más rápida.
- Necesitas una consistencia ajustable por operación, intercambiando los tamaños de los quórums de lectura y escritura por latencia.

## Cuándo no usarlo

- Un solo nodo, o un primario con respaldos asíncronos, ya cubre tus necesidades de durabilidad, y los viajes de ida y vuelta extra no aportan nada.
- Solo tienes dos réplicas. Una mayoría de dos es dos, así que un quórum no tolera ningún fallo; agrega un tercer nodo o un testigo ligero.
- Necesitas una confirmación atómica entre distintos conjuntos de datos, cada uno de los cuales debe decir que sí; eso es la [Confirmación en dos fases](../confirmación-en-dos-fases/), donde vota cada participante, no una mayoría.
- Los nodos pueden mentir o estar comprometidos. Los quórums para fallos por caída suponen nodos honestos; la tolerancia a [fallos bizantinos](https://en.wikipedia.org/wiki/Byzantine_fault) necesita quórums más grandes (normalmente `3f + 1` nodos).
- Tus escrituras están libres de conflictos por naturaleza y prefieres la disponibilidad por encima de todo; un [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/) con «escribe en cualquier réplica» puede encajar mejor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Tolera el fallo de una minoría de nodos sin perder datos ni disponibilidad | Necesita `2f + 1` réplicas para sobrevivir a `f` fallos, lo que eleva el coste de hardware |
| Evita el cerebro dividido: solo un lado de una partición puede formar una mayoría | El lado minoritario de una partición deja de estar disponible para escrituras |
| La latencia sigue al quórum más rápido, ocultando una réplica lenta | Cada operación contacta a varios nodos, lo que eleva la carga de red |
| Ajustable: `R` y `W` intercambian latencia de lectura por latencia de escritura | El solape de quórums por sí solo no da linealizabilidad ni un leer-modificar-escribir seguro |
| Un argumento de seguridad simple y matemáticamente claro | Los clústeres más grandes se vuelven más lentos: una mayoría de nueve son cinco viajes de ida y vuelta |

La tensión central está entre la disponibilidad y el acuerdo. El [teorema CAP](https://en.wikipedia.org/wiki/CAP_theorem) dice que durante una partición debes elegir, y un quórum es una forma precisa de elegir: el lado mayoritario se mantiene consistente y disponible, y el lado minoritario se detiene. Eso suele ser lo que quieres para los metadatos, el liderazgo y el dinero. Para los datos donde seguir aceptando escrituras en todas partes importa más que el acuerdo, relaja el quórum (quórums laxos, traspaso con pistas) y resuelve los conflictos después con un [Vector de versiones](../vector-de-versiones/) o CRDT.

## Notas de implementación

- **Usa tamaños de clúster impares.** Cuatro nodos toleran un fallo, igual que tres, con un coste mayor.
- **Cuenta nodos distintos, no respuestas.** Una solicitud reintentada que la misma réplica responde dos veces es un voto.
- **Versiona todo.** Sin versiones, el coordinador no puede saber qué respuesta es la más nueva. Usa un [Reloj de Lamport](../reloj-de-lamport/), un [Reloj lógico híbrido](../reloj-lógico-híbrido/) o un índice asignado por el líder.
- **Quórums flexibles.** Howard, Malkhi y Spiegelman demostraron que Paxos solo necesita que los quórums de elección de líder se intersequen con los quórums de replicación, no que los quórums de replicación se intersequen entre sí. Esto te permite reducir el quórum de escritura del caso común.
- **Quórums laxos.** Los almacenes al estilo Dynamo aceptan escrituras en nodos sustitutos durante los fallos y las devuelven después. La disponibilidad mejora; la garantía de solape no se cumple mientras haya pistas pendientes.
- **Votos ponderados.** El esquema de Gifford les da a las réplicas pesos distintos, para que un centro de datos bien conectado cuente más que uno remoto. La regla de intersección se aplica a la suma de los pesos.
- **Los cambios de membresía son peligrosos.** Cambiar `N` mientras hay operaciones en curso puede crear dos quórums que no se solapan. El consenso conjunto de Raft y los cambios de un solo servidor existen para gestionar esto.
- **Prueba las particiones.** Simula una división 2-3 en un clúster de cinco nodos y verifica que solo el lado de tres nodos acepte escrituras.

## Usos conocidos

- Los almacenes basados en Raft como etcd, Consul y CockroachDB confirman las entradas del registro una vez que una mayoría de réplicas las tiene.
- El protocolo Zab de Apache ZooKeeper requiere una mayoría para la elección de líder y para confirmar las actualizaciones.
- Apache Cassandra ofrece niveles de consistencia por solicitud como `QUORUM` y `LOCAL_QUORUM`.
- El artículo Dynamo de Amazon describe `N`, `R` y `W` configurables con quórums laxos y traspaso con pistas; Riak expone las mismas perillas.
- El quórum de controladores KRaft de Apache Kafka usa votación por mayoría para los metadatos del clúster.

## Patrones relacionados

- [Replicación sin líder](../replicación-sin-líder/): aplica directamente quórums de lectura y escritura, sin un líder en el camino.
- [Líder y seguidores](../líder-y-seguidores/): el líder cuenta las confirmaciones de los seguidores contra un quórum para decidir qué está confirmado.
- [Paxos](../paxos/): un protocolo de consenso cuya seguridad descansa en quórums que se intersecan entre fases.
- [Registro replicado](../registro-replicado/): confirma cada entrada del registro una vez que un quórum la tiene.
- [Elección de líder](../elección-de-líder/): un candidato se vuelve líder solo con los votos de un quórum.
- [Marca de agua alta](../marca-de-agua-alta/): marca el último índice del registro que confirmó un quórum.
- [Valor versionado](../valor-versionado/): permite que un coordinador elija la más nueva de varias respuestas de un quórum.
- [Confirmación en dos fases](../confirmación-en-dos-fases/): requiere votos unánimes de participantes distintos en lugar de una mayoría de réplicas.

## Referencias y lecturas adicionales

- David K. Gifford, «Weighted Voting for Replicated Data», Proceedings of the 7th ACM Symposium on Operating Systems Principles (SOSP), 1979.
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulo «Quorum». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Quorum», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/quorum.html>
- Giuseppe DeCandia y colegas, «Dynamo: Amazon's Highly Available Key-value Store», SOSP, 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Heidi Howard, Dahlia Malkhi y Alexander Spiegelman, «Flexible Paxos: Quorum intersection revisited», 2016. <https://arxiv.org/abs/1608.06696>
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 5, «Replication». <https://dataintensive.net/>
- Documentación de Apache Cassandra, «Dynamo». <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Wikipedia, «Quorum (distributed computing)». <https://en.wikipedia.org/wiki/Quorum_(distributed_computing)>
