---
title: Diseminación por chismes
slug: diseminación-por-chismes
category: distributed-systems
kind: pattern
summary: Difunde el estado del clúster haciendo que cada nodo intercambie periódicamente lo que sabe con unos cuantos pares elegidos al azar, para que la información llegue rápido a todos los nodos sin un difusor central.
aliases:
  - Protocolo de chismes
  - Protocolo epidémico
  - Antientropía
  - Gossip Dissemination
  - Gossip Protocol
  - Epidemic Protocol
  - Anti-Entropy
tags:
  - distributed-systems
  - membership
  - failure-detection
  - eventual-consistency
related:
  - latido
  - vector-de-versiones
  - replicación-sin-líder
  - líder-emergente
  - tipo-de-datos-replicado-libre-de-conflictos
  - hashing-consistente
  - arquitectura-entre-pares
  - canal-de-publicación-suscripción
---
# Diseminación por chismes

## Resumen

La diseminación por chismes difunde la información por un clúster de la misma forma en que un rumor se difunde por una oficina. A un intervalo fijo, cada nodo elige unos cuantos pares al azar e intercambia con ellos lo que sabe sobre el clúster; cada uno de esos pares hace lo mismo en su siguiente ronda. En un número de rondas que crece con el logaritmo del tamaño del clúster, cada nodo se ha enterado de cada actualización, y ningún nodo tiene que hablar nunca con todos.

## También conocido como

Protocolo de chismes (Gossip Protocol), protocolo epidémico (Epidemic Protocol). La variante en la que los nodos comparan el estado completo y reparan las diferencias suele llamarse antientropía (anti-entropy), un término del artículo de Demers y sus colegas que presentó la idea para las bases de datos replicadas.

## Intención

Permitir que cada nodo de un clúster grande conozca el estado de cada uno de los demás nodos (membresía, vida, carga, versión del esquema, propiedad de tokens) con un costo de red por nodo acotado, sin un único punto de falla y con tolerancia a los mensajes perdidos y a los pares caídos.

## Problema

Imagina un servicio de inventario que se ejecuta en 300 nodos que se reparten los datos de existencias. Cada nodo necesita saber qué otros nodos están vivos, qué rangos de claves poseen y qué versión del esquema ejecutan, para poder enrutar las solicitudes y rechazar las escrituras durante una migración.

El diseño obvio es que cada nodo envíe su estatus a cada uno de los demás. Con 300 nodos, son unos 90,000 mensajes por ronda, y la cuenta crece con el cuadrado del tamaño del clúster. La siguiente idea es enviar todo a un registro central y que los nodos lo sondeen. Eso funciona hasta que el registro está lento, queda particionado o se cae, y entonces todo el clúster queda ciego justo en el momento en que más necesita información fresca.

Quieres algo intermedio: cada nodo hace una cantidad de trabajo pequeña y constante por ronda, no hay ningún nodo especial, y una actualización de todos modos llega a todos en segundos aunque se pierdan algunos mensajes y algunos nodos estén caídos.

## Contexto y fuerzas

- **El tamaño del clúster cambia las cuentas.** La mensajería de todos contra todos está bien para 5 nodos y es ruinosa para 500.
- **Los coordinadores centrales son frágiles.** Un registro es simple de razonar, pero es un único punto de falla y un punto caliente.
- **Las redes pierden mensajes.** Cualquier esquema que suponga que cada mensaje llega dejará a algunos nodos desactualizados para siempre.
- **La frescura es relativa.** Los nodos normalmente toleran ver un cambio unos segundos tarde, siempre que al final coincidan.
- **La detección de fallas necesita evidencia de muchos lugares.** Que un nodo pierda contacto con otro puede ser un problema de su propia red, no la caída del otro nodo.
- **El ancho de banda no es gratis.** Enviar el estado completo en cada ronda desperdicia capacidad cuando casi nada ha cambiado.

## Solución

Cada nodo mantiene un mapa local de lo que cree sobre cada nodo del clúster, incluido él mismo. Cada entrada lleva una versión que solo su dueño incrementa, así que cualquier par de copias de una entrada puede compararse sin un reloj. Con un temporizador, normalmente cada segundo, un nodo:

1. Incrementa su propio contador de latidos, que es un aumento de versión que demuestra que está vivo.
2. Elige al azar un pequeño número de pares (el fanout, a menudo de 1 a 3).
3. Le envía a cada par un resumen: por cada nodo que conoce, la última versión que tiene.
4. El par responde con las entradas que tiene que son más nuevas que el resumen, y lista las entradas en las que el emisor va adelante.
5. El emisor fusiona lo que recibió y le envía de vuelta las entradas que pidió el par.

Este intercambio de empuje y extracción significa que cada ronda reduce rápidamente el conjunto de nodos no informados. La difusión sigue la misma curva que un [modelo epidémico](https://en.wikipedia.org/wiki/Epidemic_model): lenta al principio, luego explosiva, y luego recogiendo los últimos nodos. El número esperado de rondas para llegar a los N nodos es proporcional a log N.

Los participantes son:

- **Estado del nodo**: una entrada por miembro del clúster, con una generación (que aumenta al reiniciar), una versión, un latido y atributos de la aplicación.
- **Chismoso (gossiper)**: el ciclo impulsado por temporizador que elige los pares y ejecuta los intercambios.
- **Resumen**: un resumen compacto de lo que sabe un nodo, para que los intercambios envíen solo las diferencias.
- **Regla de fusión**: conservar la entrada con la generación más alta, y luego con la versión más alta. Como solo el dueño escribe su propia entrada, esta regla nunca pierde una actualización.
- **Nodos semilla**: unas cuantas direcciones bien conocidas que un nodo nuevo contacta primero para unirse al clúster.
- **Detector de fallas**: un juicio local de que un nodo es sospechoso cuando su latido no ha avanzado durante un rato. Consulta [detector de fallas](https://en.wikipedia.org/wiki/Failure_detector) para la teoría.

Como cada entrada tiene un solo escritor y se fusiona por «gana la versión más alta», el estado se comporta como un [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/) simple. Los esquemas más ricos usan un [Vector de versiones](../vector-de-versiones/) por valor cuando varios nodos pueden actualizar la misma clave.

## Estructura

```mermaid
sequenceDiagram
    participant A as Node A
    participant B as Node B (random peer)
    participant C as Node C (random peer)
    Note over A: round tick, heartbeat++
    A->>B: digest {A: v12, B: v7, C: v3}
    B-->>A: newer entries {B: v9}, wants [A]
    A->>B: push {A: v12}
    Note over B: next tick
    B->>C: digest {A: v12, B: v10, C: v3}
    C-->>B: newer entries {C: v5}, wants [A, B]
    B->>C: push {A: v12, B: v10}
```

La actualización del nodo A llega a B en un intercambio y a C en el siguiente, sin que A contacte nunca a C. Cada intercambio es simétrico, así que ambos lados terminan con la unión de su conocimiento. Como cada nodo ejecuta el mismo ciclo y elige pares al azar, ningún nodo es especial y perder cualquier nodo no detiene la difusión.

## Ejemplo

El ejemplo muestra el núcleo de un chismoso para ese clúster de inventario. Cada nodo anuncia el rango de claves que posee y su versión del esquema. El transporte es una interfaz, así que puedes respaldarlo con HTTP, gRPC o datagramas UDP, y las pruebas pueden usar una versión en memoria.

```typescript
type NodeId = string;

interface Version { generation: number; version: number }

interface NodeState extends Version {
  nodeId: NodeId;
  attributes: Readonly<Record<string, string>>;
}

type Digest = Record<NodeId, Version>;

interface ExchangeReply { newer: NodeState[]; wanted: NodeId[] }

interface GossipTransport {
  exchange(peer: NodeId, digest: Digest): Promise<ExchangeReply>;
  push(peer: NodeId, states: NodeState[]): Promise<void>;
}

interface GossipOptions {
  fanout: number;
  suspectAfterMs: number;
  seeds: NodeId[];
  now?: () => number;
  random?: () => number;
}

const isNewer = (a: Version, b: Version): boolean =>
  a.generation > b.generation || (a.generation === b.generation && a.version > b.version);

export class GossipNode {
  private readonly states = new Map<NodeId, NodeState>();
  private readonly lastAdvancedAt = new Map<NodeId, number>();
  private readonly now: () => number;
  private readonly random: () => number;

  constructor(
    readonly self: NodeId,
    private readonly transport: GossipTransport,
    private readonly options: GossipOptions,
  ) {
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
    // A new generation on every start lets peers discard state from a previous incarnation.
    this.states.set(self, { nodeId: self, generation: this.now(), version: 0, attributes: {} });
    this.lastAdvancedAt.set(self, this.now());
  }

  setLocal(key: string, value: string): void {
    const me = this.states.get(this.self)!;
    this.states.set(this.self, { ...me, version: me.version + 1, attributes: { ...me.attributes, [key]: value } });
    this.lastAdvancedAt.set(this.self, this.now());
  }

  digest(): Digest {
    const d: Digest = {};
    for (const [id, s] of this.states) d[id] = { generation: s.generation, version: s.version };
    return d;
  }

  // Called by the transport when a peer starts an exchange with us.
  handleExchange(remote: Digest): ExchangeReply {
    const newer = [...this.states.values()].filter((s) => !remote[s.nodeId] || isNewer(s, remote[s.nodeId]));
    const wanted = Object.entries(remote)
      .filter(([id, v]) => !this.states.has(id) || isNewer(v, this.states.get(id)!))
      .map(([id]) => id);
    return { newer, wanted };
  }

  merge(incoming: NodeState[]): void {
    for (const s of incoming) {
      if (s.nodeId === this.self) continue; // only we write our own entry
      const local = this.states.get(s.nodeId);
      if (!local || isNewer(s, local)) {
        this.states.set(s.nodeId, s);
        this.lastAdvancedAt.set(s.nodeId, this.now());
      }
    }
  }

  async gossipOnce(): Promise<void> {
    this.setLocal("heartbeat", String(this.now())); // proves liveness by advancing our version
    await Promise.allSettled(
      this.pickPeers().map(async (peer) => {
        const reply = await this.transport.exchange(peer, this.digest());
        this.merge(reply.newer);
        const toPush = reply.wanted.flatMap((id) => this.states.get(id) ?? []);
        if (toPush.length > 0) await this.transport.push(peer, toPush);
      }),
    );
  }

  liveMembers(): NodeState[] {
    const cutoff = this.now() - this.options.suspectAfterMs;
    return [...this.states.values()].filter((s) => (this.lastAdvancedAt.get(s.nodeId) ?? 0) >= cutoff);
  }

  private pickPeers(): NodeId[] {
    const known = [...this.states.keys()].filter((id) => id !== this.self);
    const candidates = known.length > 0 ? known : this.options.seeds.filter((id) => id !== this.self);
    // Partial Fisher-Yates shuffle: pick `fanout` distinct peers uniformly.
    const pool = [...candidates];
    const count = Math.min(this.options.fanout, pool.length);
    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(this.random() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }
}
```

Aquí hay un clúster pequeño conectado con un transporte en memoria, que también es como probarías la convergencia:

```typescript
const nodes = new Map<NodeId, GossipNode>();

const inMemory: GossipTransport = {
  async exchange(peer, digest) {
    return nodes.get(peer)!.handleExchange(digest);
  },
  async push(peer, states) {
    nodes.get(peer)!.merge(states);
  },
};

const ids = Array.from({ length: 50 }, (_, i) => `inventory-${i}`);
for (const id of ids) {
  nodes.set(id, new GossipNode(id, inMemory, { fanout: 2, suspectAfterMs: 10_000, seeds: ["inventory-0"] }));
}

nodes.get("inventory-17")!.setLocal("schemaVersion", "42");

let rounds = 0;
const everyoneKnows = () =>
  [...nodes.values()].every((n) =>
    n.liveMembers().some((s) => s.nodeId === "inventory-17" && s.attributes.schemaVersion === "42"),
  );

while (!everyoneKnows() && rounds < 50) {
  await Promise.all([...nodes.values()].map((n) => n.gossipOnce()));
  rounds++;
}
console.log(`schema change reached all ${ids.length} nodes in ${rounds} rounds`);
```

En producción, cada nodo ejecutaría `gossipOnce` en un intervalo de un segundo, el transporte haría llamadas de red con un [Tiempo de espera](../tiempo-de-espera/), y los nodos se unirían chismeando con una semilla hasta conocer al resto del clúster.

## Cuándo usarlo

- Un clúster de decenas a miles de nodos necesita compartir membresía, vida o metadatos pequeños como la carga, la propiedad o las versiones.
- No quieres un coordinador único cuya falla deje ciego al clúster.
- El acuerdo eventual en segundos es aceptable, y ninguna decisión requiere que todos los nodos coincidan en un instante.
- Los mensajes pueden perderse o los nodos pueden ser inalcanzables temporalmente, y quieres que el protocolo se repare solo.
- Necesitas detección de fallas descentralizada, donde la evidencia sobre la salud de un nodo venga de muchos observadores.
- Las réplicas de una base de datos necesitan una reparación en segundo plano de los datos divergentes (antientropía), como en la [Replicación sin líder](../replicación-sin-líder/).

## Cuándo no usarlo

- Necesitas una decisión con consistencia fuerte, como quién tiene un candado o qué escritura gana. Usa en su lugar un núcleo basado en consenso como [Paxos](../paxos/) o un [Registro replicado](../registro-replicado/).
- El clúster es pequeño (un puñado de nodos). Los mensajes directos del patrón [Latido](../latido/) hacia cada par son más simples e igual de baratos.
- La carga es grande o cambia constantemente. Los chismes copian cada actualización a cada nodo, así que sirven para metadatos, no para datos masivos.
- Los clientes necesitan una entrega garantizada y ordenada de eventos de negocio a suscriptores conocidos. Un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) en un broker da eso; los chismes dan una difusión probabilística y sin orden.
- Tu red prohíbe el tráfico entre pares, por ejemplo, nodos detrás de firewalls estrictos que solo pueden alcanzar un servicio central.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Trabajo constante por nodo por ronda, sin importar el tamaño del clúster | La convergencia es probabilística y toma varias rondas |
| Sin un único punto de falla; cualquier nodo puede perderse | Los nodos ven distintas versiones del clúster durante un rato |
| Tolera de forma natural la pérdida de mensajes y los pares lentos | Depurar «quién sabía qué, y cuándo» es difícil |
| La detección de fallas se apoya en muchos observadores | Los intercambios de estado completo desperdician ancho de banda a menos que uses resúmenes |
| Las altas y las bajas se propagan sin reconfiguración | Los datos malos (el estado de un nodo con errores) también se difunden rápido a todos |

La tensión central está entre la descentralización y la inmediatez. Los chismes compran resiliencia y escala renunciando a cualquier momento en el que se garantice que todos los nodos coinciden. Ese es el intercambio correcto para los metadatos donde unos segundos de desacuerdo son inofensivos, y el equivocado para las decisiones que deben tomarse exactamente una vez. Muchos sistemas combinan ambos: chismes para la membresía y las pistas, y un pequeño grupo de consenso para los pocos hechos que deben ser autoritativos.

## Notas de implementación

- **Envía resúmenes, no estado.** Intercambiar primero las versiones y las entradas completas solo donde difieren mantiene diminuto el tráfico en estado estable. El protocolo Scuttlebutt de van Renesse y sus colegas formaliza esto.
- **Usa generaciones.** Un nodo que se reinicia vuelve a poner su versión en cero. Un número de generación (a menudo la hora de arranque) hace que su nuevo estado gane sobre las entradas obsoletas de la encarnación anterior.
- **Nunca declares la muerte por un latido perdido.** Marca primero los nodos como sospechosos, y déjalos refutar la sospecha. SWIM agrega sondas indirectas a través de otros nodos antes de sospechar de nadie.
- **Quita los nodos muertos con cuidado.** Si borras una entrada de inmediato, un par rezagado la vuelve a difundir. Conserva una lápida durante un rato y luego recolecta la basura.
- **Sesga la selección de pares cuando la topología importa.** Prefiere la mayor parte del tiempo los pares del mismo rack o zona, con intercambios ocasionales entre zonas, para limitar el tráfico costoso.
- **Acota el tamaño de los mensajes.** Pon un tope a cuántas entradas lleva un intercambio, para que un nodo que se reincorpora después de una ausencia larga no envíe una carga gigante.
- **Prueba con simulación.** Ejecuta cientos de nodos en memoria con pérdida de mensajes y mide las rondas hasta la convergencia, como en el ejemplo, antes de confiar en el protocolo en una red real.

## Usos conocidos

- Apache Cassandra usa chismes para compartir la membresía, la propiedad de tokens, las versiones del esquema y el estatus de los nodos.
- Dynamo de Amazon, como se describe en el artículo de SOSP de 2007, usaba chismes para la membresía y la detección de fallas.
- HashiCorp Serf y Consul usan la biblioteca memberlist, una implementación de chismes al estilo SWIM, para la membresía y la detección de fallas.
- Los nodos de Redis Cluster intercambian el estado del clúster mediante un bus de clúster basado en chismes.
- Akka Cluster difunde el estado de la membresía entre nodos con un protocolo de chismes.

## Patrones relacionados

- [Latido](../latido/): mensajes directos de vida hacia un par o un líder conocido; los chismes aprovechan los latidos y los difunden de forma indirecta.
- [Vector de versiones](../vector-de-versiones/): rastrea las actualizaciones concurrentes cuando varios nodos escriben el mismo valor; los chismes con entradas de un solo dueño solo necesitan una versión por nodo.
- [Replicación sin líder](../replicación-sin-líder/): a menudo usa antientropía al estilo de los chismes para reparar las réplicas en segundo plano.
- [Líder emergente](../líder-emergente/): elige un coordinador a partir de la membresía difundida por chismes (por ejemplo, el miembro más antiguo) sin una elección.
- [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/): la regla de fusión que hace que el estado difundido por chismes converja sin importar el orden de los mensajes.
- [Hashing consistente](../hashing-consistente/): el anillo del que los nodos a menudo se enteran mediante chismes.
- [Arquitectura entre pares](../arquitectura-entre-pares/): el estilo arquitectónico en el que los chismes viven de forma natural.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): difusión confiable de mensajes basada en un broker, en contraste con la difusión probabilística y sin broker de los chismes.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Incluye el patrón Gossip Dissemination. <https://martinfowler.com/articles/patterns-of-distributed-systems/gossip-dissemination.html>
- Alan Demers, Dan Greene, Carl Hauser, Wes Irish, John Larson, Scott Shenker, Howard Sturgis, Dan Swinehart y Doug Terry, «Epidemic Algorithms for Replicated Database Maintenance», *Proceedings of the Sixth ACM Symposium on Principles of Distributed Computing* (PODC), 1987. <https://doi.org/10.1145/41840.41841>
- Abhinandan Das, Indranil Gupta y Ashish Motivala, «SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol», *Proceedings of the International Conference on Dependable Systems and Networks* (DSN), 2002. <https://doi.org/10.1109/DSN.2002.1028914>
- Robbert van Renesse, Dan Dumitriu, Valient Gough y Chris Thomas, «Efficient Reconciliation and Flow Control for Anti-Entropy Protocols», taller LADIS, 2008. <https://www.cs.cornell.edu/home/rvr/papers/flowgossip.pdf>
- Giuseppe DeCandia y colegas, «Dynamo: Amazon's Highly Available Key-value Store», *Proceedings of the 21st ACM Symposium on Operating Systems Principles* (SOSP), 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- HashiCorp, «Gossip protocol», documentación de Consul. <https://developer.hashicorp.com/consul/docs/architecture/gossip>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. <https://dataintensive.net/>
- Wikipedia, «Gossip protocol». <https://en.wikipedia.org/wiki/Gossip_protocol>
