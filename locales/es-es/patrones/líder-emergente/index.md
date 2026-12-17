---
title: Líder emergente
slug: líder-emergente
category: distributed-systems
kind: pattern
summary: Ordena a los miembros del clúster por antigüedad y trata al miembro vivo más antiguo como líder, para que un líder surja de los datos de membresía compartidos sin ejecutar una elección explícita.
aliases:
  - Miembro más antiguo como líder
  - Líder por antigüedad
  - Emergent Leader
  - Oldest Member as Leader
  - Age-Based Leader
tags:
  - leadership
  - membership
  - coordination
  - distributed-systems
related:
  - elección-de-líder
  - latido
  - diseminación-por-chismes
  - particiones-fijas
  - reloj-de-generación
  - quórum
  - líder-y-seguidores
  - arrendamiento
---
# Líder emergente

## Resumen

El líder emergente evita un protocolo de elección aparte. Cada nodo conserva la misma lista de membresía, ordenada según cuándo se unió cada miembro al clúster. El miembro más antiguo que sigue vivo es el líder. Cuando falla, cada nodo lo quita de la lista y el siguiente miembro más antiguo se vuelve líder por sí solo, porque cada nodo aplica la misma regla a los mismos datos.

## También conocido como

Miembro más antiguo como líder (oldest member as leader), líder por antigüedad (age-based leader). Hazelcast llama a este nodo master (o miembro más antiguo); Akka Cluster lo llama leader.

## Intención

Darle a un clúster entre pares un solo coordinador para las decisiones de todo el clúster, como admitir miembros o asignar particiones, sin ejecutar un protocolo de votación, derivando el liderazgo de forma determinista a partir de la información de membresía que el clúster ya mantiene.

## Problema

Operas un clúster de caché en memoria de doce nodos. Los nodos son pares: cualquiera de ellos atiende lecturas y escrituras para las particiones que posee. Sin embargo, algunas decisiones debe tomarlas exactamente un nodo. Cuando un nodo se une, alguien debe asignarle un lugar en la lista de membresía y entregarle particiones. Cuando un nodo muere, alguien debe reasignar sus particiones a los sobrevivientes. Si cada nodo hiciera eso de forma independiente, dos nodos podrían mover la misma partición a lugares distintos.

La respuesta de libro de texto es la [Elección de líder](../elección-de-líder/) con un algoritmo de consenso, que necesita un [Quórum](../quórum/) mayoritario para cada periodo y agrega un protocolo que tu equipo debe entender y operar. Para una caché, eso es mucha maquinaria. El clúster ya rastrea quiénes son sus miembros, quién se unió cuándo y quién dejó de enviar latidos. ¿No puede simplemente ponerse de acuerdo en dejar que uno de ellos lidere, por regla y no por votación?

## Contexto y fuerzas

- **Los pares quieren simplicidad.** Ejecutar un protocolo de consenso, o un servicio de coordinación aparte, cuesta esfuerzo de operación y latencia.
- **Alguien debe coordinar.** Admitir miembros y asignar particiones requiere un solo tomador de decisiones a la vez.
- **La membresía ya es compartida.** Los nodos intercambian listas de membresía y latidos de todos modos, así que una regla determinista sobre esa lista no cuesta casi nada.
- **La conmutación por error debería ser rápida.** Cuando el coordinador muere, el siguiente debería tomar el control en cuanto se detecte la falla, sin una ronda de elección.
- **Las redes se particionan.** Sin una regla de mayoría, ambos lados de una [partición de red](https://en.wikipedia.org/wiki/Network_partition) pueden elegir cada uno un líder.
- **La estabilidad importa.** El liderazgo no debería moverse cuando los miembros comunes entran o salen, porque cada cambio cuesta trabajo.

## Solución

Mantén una lista de membresía en la que cada miembro lleva una **antigüedad**: un número asignado cuando se unió, que aumenta con cada ingreso. Ordenar por antigüedad le da a cada nodo el mismo orden total de miembros. El líder es el primer miembro vivo en ese orden, el más antiguo.

El protocolo tiene unas cuantas piezas móviles:

1. **Arranque.** El primer nodo inicia el clúster consigo mismo con antigüedad 1 y, por lo tanto, es el líder.
2. **Ingreso.** Un nodo nuevo contacta a un nodo semilla conocido, que reenvía la solicitud al líder actual. El líder asigna la siguiente antigüedad, anexa al miembro, incrementa el número de versión de la lista y envía la nueva lista a cada miembro.
3. **Acuerdo sobre la lista.** Los miembros aceptan una lista de membresía solo si su versión es más nueva que la suya, así que las actualizaciones desactualizadas no pueden hacer retroceder a nadie. Las listas pueden enviarse desde el líder o difundirse con [Diseminación por chismes](../diseminación-por-chismes/).
4. **Detección de fallas.** Los miembros intercambian mensajes del patrón [Latido](../latido/). Cuando el líder detecta que un miembro falló, lo quita, incrementa la versión y la transmite.
5. **Falla del líder.** Cuando los miembros detectan que el propio líder falló, cada uno lo quita de su lista local. El siguiente miembro más antiguo ahora se ve a sí mismo al frente de la lista, toma el control y publica la lista actualizada con una versión más alta.

El liderazgo «emerge» porque no se votó nada. Cada nodo ejecuta la misma función determinista, «el miembro vivo más antiguo», sobre los mismos datos. El liderazgo solo cambia cuando el líder se va, porque los miembros nuevos siempre son más jóvenes.

Los participantes son:

- **Miembro**: un nodo con un ID, una dirección y una antigüedad.
- **Lista de membresía**: los miembros ordenados por antigüedad más un número de versión.
- **Detector de fallas**: el rastreo de latidos que marca a los miembros como sospechosos o caídos.
- **Líder**: el miembro vivo más antiguo; admite a los miembros nuevos, quita a los que fallaron y realiza las tareas de todo el clúster, como la asignación de particiones.
- **Nodos semilla**: direcciones bien conocidas que usan los nodos nuevos para encontrar el clúster.

## Estructura

```mermaid
flowchart LR
    subgraph List["Membership list v7 ordered by age"]
        A["cache-a age 1 (leader)"] --> B["cache-b age 2"] --> C["cache-c age 3"] --> D["cache-d age 4"]
    end
    New["cache-e"] -->|"join via seed"| B
    B -->|"forward join"| A
    A -->|"v8: add cache-e age 5"| C
    A -->|"v8"| D
    A -->|"v8"| B
```

cache-a es el miembro más antiguo y, por lo tanto, el líder. Un nodo nuevo le pide a cache-b, una semilla, unirse; cache-b reenvía la solicitud a cache-a, que asigna la antigüedad 5 y transmite la versión 8 de la lista. Si cache-a deja de enviar latidos, cada miembro lo quita de la lista, y cache-b, ahora el más antiguo, publica la versión 9 y empieza a actuar como líder.

## Ejemplo

Este modelo ejecuta un pequeño clúster de caché en un proceso. La red es un mapa de nodos, los latidos son marcas de tiempo, y el líder asigna [Particiones fijas](../particiones-fijas/) en round-robin sobre los miembros en orden de antigüedad cada vez que cambia la membresía.

```typescript
export interface Member {
  readonly id: string;
  readonly address: string;
  readonly age: number;
}

export interface MembershipList {
  readonly version: number;
  readonly members: readonly Member[]; // always sorted by age
}

interface Network {
  send(to: string, list: MembershipList): void;
  forwardJoin(to: string, joiner: Omit<Member, "age">): MembershipList;
}

const PARTITIONS = 12;

export class CacheNode {
  private membership: MembershipList = { version: 0, members: [] };
  private readonly lastHeard = new Map<string, number>();
  partitionOwners: string[] = [];

  constructor(
    readonly id: string,
    readonly address: string,
    private readonly network: Network,
    private readonly failureTimeoutMs = 3_000,
  ) {}

  get members(): readonly Member[] {
    return this.membership.members;
  }

  leader(): Member | undefined {
    return this.membership.members[0]; // oldest first
  }

  isLeader(): boolean {
    return this.leader()?.id === this.id;
  }

  bootstrap(): void {
    this.publish([{ id: this.id, address: this.address, age: 1 }]);
  }

  join(seedId: string): void {
    this.accept(this.network.forwardJoin(seedId, { id: this.id, address: this.address }));
  }

  handleJoin(joiner: Omit<Member, "age">): MembershipList {
    if (!this.isLeader()) return this.network.forwardJoin(this.leader()!.id, joiner);
    const nextAge = Math.max(...this.membership.members.map((m) => m.age)) + 1;
    this.publish([...this.membership.members, { ...joiner, age: nextAge }]);
    return this.membership;
  }

  accept(list: MembershipList): void {
    if (list.version <= this.membership.version) return; // stale or duplicate
    this.membership = list;
    for (const m of list.members) if (!this.lastHeard.has(m.id)) this.lastHeard.set(m.id, Date.now());
    this.partitionOwners = assignPartitions(list.members);
  }

  heartbeatFrom(memberId: string, at = Date.now()): void {
    this.lastHeard.set(memberId, at);
  }

  /** Run periodically: drop silent members; whoever is oldest afterward publishes. */
  detectFailures(now = Date.now()): void {
    const alive = this.membership.members.filter(
      (m) => m.id === this.id || now - (this.lastHeard.get(m.id) ?? 0) < this.failureTimeoutMs,
    );
    if (alive.length === this.membership.members.length) return;
    if (alive[0]?.id === this.id) this.publish(alive); // I am now the oldest live member
  }

  private publish(members: Member[]): void {
    const list: MembershipList = {
      version: this.membership.version + 1,
      members: [...members].sort((a, b) => a.age - b.age),
    };
    this.accept(list);
    for (const m of list.members) if (m.id !== this.id) this.network.send(m.id, list);
  }
}

function assignPartitions(members: readonly Member[]): string[] {
  return Array.from({ length: PARTITIONS }, (_, p) => members[p % members.length].id);
}
```

Conectar tres nodos muestra un ingreso, una caída del líder y al siguiente miembro más antiguo tomando el control sin ninguna votación.

```typescript
const nodes = new Map<string, CacheNode>();
const network: Network = {
  send: (to, list) => nodes.get(to)?.accept(list),
  forwardJoin: (to, joiner) => nodes.get(to)!.handleJoin(joiner),
};

for (const [id, address] of [["cache-a", "10.0.3.1"], ["cache-b", "10.0.3.2"], ["cache-c", "10.0.3.3"]]) {
  nodes.set(id, new CacheNode(id, address, network));
}
const [a, b, c] = [...nodes.values()];

a.bootstrap();
b.join("cache-a");
c.join("cache-b"); // cache-b is not the leader, so it forwards to cache-a

console.log(c.leader()?.id, c.members.map((m) => `${m.id}:${m.age}`)); // cache-a ["cache-a:1", "cache-b:2", "cache-c:3"]
console.log(b.partitionOwners.filter((o) => o === "cache-c").length);     // 4 of 12 partitions

// cache-a crashes. Survivors keep hearing from each other but not from cache-a.
nodes.delete("cache-a");
const later = Date.now() + 5_000;
for (const node of [b, c]) {
  for (const peer of [b, c]) node.heartbeatFrom(peer.id, later);
}
c.detectFailures(later); // cache-c is not the oldest survivor, so it waits for the update
b.detectFailures(later); // cache-b is now the oldest and publishes version 4

console.log(c.leader()?.id, b.isLeader(), c.partitionOwners.slice(0, 4)); // cache-b true [b, c, b, c]
```

Una implementación de producción agrega red real, envío periódico de latidos y sospecha antes de declarar muerto a un miembro, pero el núcleo sigue siendo el mismo: el liderazgo es una función pura de la lista de membresía compartida y versionada.

## Cuándo usarlo

- Operas un clúster entre pares (caché, data grid, sistema de actores) que ya mantiene una lista de membresía y latidos.
- El liderazgo se necesita para tareas de coordinación, como admitir miembros y asignar particiones, que pueden volver a ejecutarse con seguridad si dos líderes se traslapan brevemente.
- Quieres que el liderazgo se quede quieto mientras los miembros comunes van y vienen, para que el trabajo de rebalanceo y coordinación no vuelva a empezar con cada cambio.
- Los clústeres son de tamaño pequeño a mediano y están en una sola red, donde las particiones son raras y cortas.
- Quieres una toma de control rápida: el siguiente líder ya se conoce antes de que falle el actual.

## Cuándo no usarlo

- Dos líderes simultáneos corromperían los datos, por ejemplo, un líder que ordena las escrituras en un [Registro replicado](../registro-replicado/). Usa en su lugar la [Elección de líder](../elección-de-líder/) con un quórum mayoritario.
- El clúster abarca enlaces poco confiables o varias regiones donde las particiones de red son probables; cada lado coronará a su propio miembro más antiguo.
- Las listas de membresía no son consistentes de forma confiable entre nodos. La regla solo funciona si todos ven la misma lista.
- Ya operas un servicio de coordinación consistente (etcd, ZooKeeper, Consul). Tomar ahí un [Arrendamiento](../arrendamiento/) es más simple y seguro que inventar lógica de membresía.
- Clústeres muy grandes donde un líder no puede seguirles el paso a los ingresos, el manejo de fallas y las transmisiones; divide la coordinación por partición en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin protocolo de elección: el liderazgo se deriva de datos que ya se comparten | Sin regla de mayoría, así que las particiones de red pueden crear dos líderes (cerebro dividido) |
| La toma de control es inmediata una vez que se detecta una falla | La corrección depende de que todos los nodos converjan en la misma lista de membresía |
| El liderazgo es estable: los miembros nuevos nunca desplazan al líder | El nodo más antiguo puede estar en el hardware más débil o en el host más ocupado |
| Simple de explicar, probar y depurar | El trabajo del líder (ingresos, rebalanceo) se concentra en un nodo |
| Funciona bien en clústeres sin un servicio de coordinación aparte | Una detección de fallas falsa quita a un líder sano y causa una rotación innecesaria |

La tensión central es la simplicidad contra la seguridad ante las particiones. Una elección basada en consenso garantiza a lo más un líder por periodo a costa de un quórum en cada cambio; el líder emergente quita el quórum y gana simplicidad, pero una partición de [cerebro dividido](https://en.wikipedia.org/wiki/Split-brain_(computing)) puede producir dos líderes que creen estar a cargo. Haces eso aceptable restringiendo al líder a tareas que lo toleren, agregando una revisión de quórum antes de actuar (un líder que no puede ver a una mayoría de los últimos miembros conocidos se hace a un lado), o usando funciones de protección contra el cerebro dividido donde tu plataforma las ofrezca.

## Notas de implementación

- **Asigna las antigüedades de forma central.** Solo el líder reparte antigüedades, y las reparte en orden creciente, así que nunca hay empates. Si las antigüedades pudieran chocar, rompe los empates de forma determinista (por ID de nodo).
- **Versiona la lista de membresía.** Cada cambio incrementa la versión, y los nodos ignoran las versiones más bajas. Es la misma idea que un [Reloj de generación](../reloj-de-generación/) aplicada a la membresía.
- **Espera la convergencia antes de actuar.** El líder de Akka Cluster cumple sus funciones solo cuando los chismes han convergido, es decir, cuando todos los miembros han visto el estado actual. Eso evita que un líder actúe con base en una lista que otros no han recibido.
- **Trata la sospecha por separado de la falla.** Un latido perdido debería primero marcar a un miembro como sospechoso. Declarar caído a un nodo con demasiada prisa hace que el liderazgo oscile bajo carga o durante pausas de recolección de basura.
- **Protégete contra el cerebro dividido.** Antes de que un nuevo líder actúe, revisa que pueda alcanzar a una mayoría de la última membresía acordada, o exige un tamaño mínimo de clúster. Hazelcast y Akka proporcionan funciones de manejo del cerebro dividido por esta razón.
- **Haz que los nodos que devuelven vuelvan jóvenes.** Un nodo reiniciado debe unirse como un miembro nuevo con una antigüedad nueva. Si conservara su antigüedad vieja, recuperaría el liderazgo y provocaría un rebalanceo innecesario.
- **Haz idempotentes las tareas del líder.** Una asignación de particiones calculada como una función pura de la lista de membresía, como en el ejemplo, da la misma respuesta sin importar qué líder la calcule.

## Usos conocidos

- Akka Cluster determina a su líder a partir del estado de membresía convergido: el líder es el primer miembro en un orden de miembros capaces de asumir el rol, sin elección.
- Hazelcast trata al miembro más antiguo del clúster como el master que gestiona la membresía y la asignación de particiones; cuando se va, el siguiente más antiguo toma el control.
- Apache Ignite elige al nodo servidor más antiguo como coordinador en su protocolo de descubrimiento.

## Patrones relacionados

- [Elección de líder](../elección-de-líder/): liderazgo explícito, basado en votos, con garantías más fuertes y más maquinaria.
- [Latido](../latido/): la detección de fallas que decide cuándo se fue el miembro más antiguo.
- [Diseminación por chismes](../diseminación-por-chismes/): una forma de difundir la lista de membresía para que cada nodo calcule el mismo líder.
- [Particiones fijas](../particiones-fijas/): el líder emergente comúnmente calcula y publica las asignaciones de particiones.
- [Reloj de generación](../reloj-de-generación/): versionar la lista de membresía evita que las actualizaciones desactualizadas hagan retroceder a los miembros.
- [Quórum](../quórum/): agregar una revisión de mayoría es la defensa habitual contra el cerebro dividido.
- [Líder y seguidores](../líder-y-seguidores/): replicación con un solo líder; el liderazgo emergente es una forma de elegir quién coordina, aunque la replicación de datos normalmente necesita una elección basada en quórum.
- [Arrendamiento](../arrendamiento/): una alternativa cuando hay disponible un servicio de coordinación consistente.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, «Emergent Leader», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/emergent-leader.html>
- Documentación de Akka, «Cluster Specification» (membresía, convergencia de chismes y líder). <https://doc.akka.io/libraries/akka-core/current/typed/cluster-concepts.html>
- Documentación de Hazelcast, «Data Partitioning». <https://docs.hazelcast.com/hazelcast/latest/architecture/data-partitioning>
- Abhinandan Das, Indranil Gupta y Ashish Motivala, «SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol», International Conference on Dependable Systems and Networks (DSN), 2002.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 8, «The Trouble with Distributed Systems». <https://dataintensive.net/>
- Wikipedia, «Leader election». <https://en.wikipedia.org/wiki/Leader_election>
- Wikipedia, «Split-brain (computing)». <https://en.wikipedia.org/wiki/Split-brain_(computing)>
