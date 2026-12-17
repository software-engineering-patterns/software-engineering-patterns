---
title: Particiones fijas
slug: particiones-fijas
category: distributed-systems
kind: pattern
summary: Divide el espacio de claves desde el principio en un número fijo y generoso de particiones, asigna las claves a las particiones por hash y mueve particiones completas entre nodos a medida que cambia el clúster.
aliases:
  - Particiones virtuales
  - Cubetas virtuales
  - Particionamiento por hash predividido
  - Fixed Partitions
  - Virtual Partitions
  - Virtual Buckets
  - Pre-Split Hash Partitioning
tags:
  - partitioning
  - sharding
  - scalability
  - distributed-systems
related:
  - particiones-por-rango-de-claves
  - hashing-consistente
  - líder-y-seguidores
  - diseminación-por-chismes
  - latido
  - replicación-primario-réplica
  - registro-replicado
---
# Particiones fijas

## Resumen

Las particiones fijas dividen los datos en muchas más particiones lógicas que nodos, y fijan ese número durante toda la vida del clúster. Una clave siempre produce el mismo hash hacia la misma partición, así que la asignación de clave a partición nunca cambia. Cuando entran o salen nodos, el clúster mueve particiones completas entre nodos y actualiza una pequeña tabla de particiones, en lugar de volver a calcular el hash y reacomodar claves individuales.

## También conocido como

Particiones virtuales (virtual partitions), cubetas virtuales (virtual buckets; Couchbase las llama vBuckets), slots (los 16,384 hash slots de Redis Cluster) o particionamiento por hash predividido (pre-split hash partitioning).

## Intención

Mantener estable para siempre la asignación de una clave a su partición, para que escalar el clúster solo cambie qué nodo es dueño de cada partición, y para que los datos que hay que mover durante el rebalanceo estén acotados, sean predecibles y se muevan en unidades grandes y manejables.

## Problema

Supón que operas un almacén de pedidos en tres nodos y eliges el nodo con la fórmula obvia: calcula el hash del ID del pedido y luego toma el resultado módulo el número de nodos. Funciona el primer día. Luego se acerca el Buen Fin, agregas un cuarto nodo y la fórmula cambia de `hash % 3` a `hash % 4`. Aproximadamente tres cuartas partes de todas las claves ahora se asignan a un nodo distinto. Cada nodo empieza a transmitir la mayoría de sus datos a todos los demás, las cachés se enfrían y, durante las horas que tarda la migración, el clúster no puede decir con certeza dónde vive cualquier pedido.

La causa raíz es que el número de nodos está dentro de la fórmula de ubicación de las claves. Cualquier cambio en el tamaño del clúster cambia la respuesta para la mayoría de las claves. Quieres un esquema de ubicación en el que agregar un nodo de cuatro mueva más o menos una cuarta parte de los datos, toda hacia el nodo nuevo, y en el que «¿qué nodo tiene el pedido 81723?» se responda con una búsqueda en una tabla pequeña que cambia de forma atómica.

## Contexto y fuerzas

- **Los clústeres cambian de tamaño.** Los nodos se agregan por capacidad, se quitan por costo y se pierden por fallas. La ubicación debe sobrevivir a las tres cosas.
- **Mover datos es caro.** Copiar datos consume red, disco y CPU, y compite con el tráfico en vivo. Quieres mover lo menos posible, y en unidades que puedas rastrear.
- **El enrutamiento debe ser barato.** Cada solicitud necesita encontrar el nodo correcto. Una tabla diminuta que se puede cachear es más barata que un directorio por clave.
- **La carga debe mantenerse pareja.** Las particiones deberían repartirse de forma pareja entre los nodos, incluso cuando el número de nodos cambia con el tiempo.
- **Hay que ponerse de acuerdo en algunos metadatos.** Cada cliente y cada nodo necesitan la misma vista de quién es dueño de qué, o las solicitudes van al lugar equivocado.
- **El número de particiones es difícil de cambiar después.** Elegirlo demasiado bajo limita tu crecimiento; elegirlo absurdamente alto desperdicia la sobrecarga por partición.

## Solución

Elige desde el principio un número de particiones mucho mayor que el número de nodos que esperas, por ejemplo 271, 1,024 o 16,384, y nunca lo cambies. Asigna una clave a una partición con una [función hash](https://en.wikipedia.org/wiki/Hash_function) estable: `partition = hash(key) % partitionCount`. Como `partitionCount` es constante, la partición de una clave también lo es.

Por separado, mantén una **tabla de particiones** que asigne cada partición a un nodo. Esa tabla es lo único que cambia cuando cambia el clúster. Cuando entra un nodo, el clúster elige algunas particiones de los nodos más ocupados, las copia al nodo nuevo y luego cambia la propiedad en la tabla. Cuando un nodo muere, sus particiones se reasignan a los sobrevivientes (normalmente a los nodos que ya tienen réplicas de ellas).

Los participantes son:

- **Función de partición**: un hash determinista de la clave al ID de partición. Debe ser idéntica entre lenguajes y versiones del cliente, así que elige un hash bien especificado, no el que viene integrado en un entorno de ejecución.
- **Tabla de particiones**: asigna cada ID de partición a su dueño (y, con replicación, a sus seguidores). Lleva un número de versión para que las copias desactualizadas puedan detectarse.
- **Coordinador**: el componente que calcula las asignaciones y publica las nuevas versiones de la tabla. En muchos sistemas es un clúster pequeño y fuertemente consistente (Joshi lo llama Consistent Core) o un líder elegido.
- **Nodos de almacenamiento**: guardan los datos de las particiones que poseen y rechazan las solicitudes para particiones que no poseen.
- **Clientes o enrutadores**: cachean la tabla de particiones y enrutan cada solicitud directamente al dueño, refrescando la tabla cuando un nodo dice «no es mía».

Esto es el [particionamiento](https://en.wikipedia.org/wiki/Partition_(database)), a menudo llamado [sharding](https://en.wikipedia.org/wiki/Shard_(database_architecture)), con una capa extra de indirección. La capa cuesta una búsqueda en una tabla y te compra una ubicación estable de las claves.

## Estructura

```mermaid
flowchart LR
    Client["Client or router"] -->|"hash(key) % 1024"| PID["Partition ID"]
    PID -->|"lookup"| Table["Partition table v42"]
    Table -->|"partition 17 owned by node B"| NodeB["Node B"]
    Coordinator["Coordinator"] -->|"publishes new versions"| Table
    Coordinator -->|"move partition 17 to node D"| NodeB
    NodeB -->|"copy partition data"| NodeD["Node D"]
```

El cliente nunca le pregunta al coordinador dónde vive una clave en el camino de la solicitud. Calcula el hash de la clave, busca la partición en su tabla cacheada y envía la solicitud a ese nodo. El coordinador solo interviene cuando cambia la membresía: decide qué particiones se mueven, orquesta la copia y publica una nueva versión de la tabla. Un nodo que recibe una solicitud para una partición que ya no posee responde con un error que lleva su versión más nueva de la tabla, y el cliente la refresca y reintenta.

## Ejemplo

La función de partición usa FNV-1a, un hash simple que es fácil de reproducir de forma idéntica en cualquier lenguaje. El rebalanceador deja cada partición donde está a menos que su dueño se haya ido o tenga más de su parte justa, lo que reduce el movimiento al mínimo.

```typescript
export type NodeId = string;

export const PARTITION_COUNT = 1024;

export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(input)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0; // unsigned 32-bit
}

export function partitionFor(key: string, partitionCount = PARTITION_COUNT): number {
  return fnv1a32(key) % partitionCount;
}

export interface PartitionTable {
  readonly version: number;
  readonly owners: readonly NodeId[]; // index is the partition ID
}

export interface PartitionMove {
  partition: number;
  from: NodeId | undefined;
  to: NodeId;
}

function quotas(nodes: readonly NodeId[], partitionCount: number): Map<NodeId, number> {
  const sorted = [...nodes].sort();
  const base = Math.floor(partitionCount / sorted.length);
  const remainder = partitionCount % sorted.length;
  return new Map(sorted.map((node, i) => [node, base + (i < remainder ? 1 : 0)]));
}

export function rebalance(
  current: PartitionTable | undefined,
  nodes: readonly NodeId[],
  partitionCount = PARTITION_COUNT,
): { table: PartitionTable; moves: PartitionMove[] } {
  if (nodes.length === 0) throw new Error("cannot assign partitions to an empty cluster");
  const quota = quotas(nodes, partitionCount);
  const counts = new Map<NodeId, number>(nodes.map((n) => [n, 0]));
  const owners: (NodeId | undefined)[] = new Array(partitionCount).fill(undefined);
  const orphans: number[] = [];

  // Pass 1: keep partitions on live owners that are within their quota.
  for (let p = 0; p < partitionCount; p++) {
    const owner = current?.owners[p];
    if (owner !== undefined && quota.has(owner) && counts.get(owner)! < quota.get(owner)!) {
      owners[p] = owner;
      counts.set(owner, counts.get(owner)! + 1);
    } else {
      orphans.push(p);
    }
  }

  // Pass 2: hand orphaned or excess partitions to nodes below quota.
  const moves: PartitionMove[] = [];
  const underloaded = [...quota.keys()];
  for (const p of orphans) {
    const target = underloaded.find((n) => counts.get(n)! < quota.get(n)!)!;
    owners[p] = target;
    counts.set(target, counts.get(target)! + 1);
    moves.push({ partition: p, from: current?.owners[p], to: target });
  }

  return {
    table: { version: (current?.version ?? 0) + 1, owners: owners as NodeId[] },
    moves,
  };
}
```

El enrutador cachea una tabla y la refresca cuando un nodo reporta una versión más nueva.

```typescript
export class WrongOwnerError extends Error {
  constructor(public readonly partition: number, public readonly latestVersion: number) {
    super(`partition ${partition} has moved; table version ${latestVersion}`);
  }
}

interface NodeClient {
  get(node: NodeId, partition: number, key: string): Promise<string | undefined>;
}

export class PartitionRouter {
  constructor(
    private table: PartitionTable,
    private readonly fetchTable: () => Promise<PartitionTable>,
    private readonly nodes: NodeClient,
  ) {}

  async get(key: string): Promise<string | undefined> {
    const partition = partitionFor(key);
    for (let attempt = 0; attempt < 3; attempt++) {
      const owner = this.table.owners[partition];
      try {
        return await this.nodes.get(owner, partition, key);
      } catch (error) {
        if (!(error instanceof WrongOwnerError)) throw error;
        if (error.latestVersion > this.table.version) this.table = await this.fetchTable();
      }
    }
    throw new Error(`could not reach the owner of partition ${partition}`);
  }
}

// Growing an order store from three nodes to four.
const { table: v1 } = rebalance(undefined, ["orders-a", "orders-b", "orders-c"]);
const { table: v2, moves } = rebalance(v1, ["orders-a", "orders-b", "orders-c", "orders-d"]);

console.log(partitionFor("order-81723"));                  // stable forever
console.log(moves.length);                                 // 256 of 1024 partitions move
console.log(moves.every((m) => m.to === "orders-d"));      // true: only the new node receives data
console.log(v2.version);                                   // 2
```

Compara eso con la ubicación por módulo del número de nodos, donde pasar de tres nodos a cuatro habría movido el equivalente a unas 768 particiones de claves, y en todas direcciones a la vez. Aquí se mueve exactamente una cuarta parte de los datos, y todo hacia el nodo que tiene capacidad.

La copia de los datos en sí es infraestructura y no se muestra aquí. Una secuencia típica es: el nuevo dueño empieza a seguir el registro de la partición como réplica, se pone al día, el coordinador publica la versión de la tabla que lo hace dueño, y el dueño anterior borra su copia una vez que se drenan las solicitudes en vuelo.

## Cuándo usarlo

- Particionas por hash porque el acceso es por clave exacta (pedidos por ID, sesiones por token, carritos por persona usuaria) y rara vez necesitas recorridos por rango.
- El clúster crece y se encoge con el tiempo, y quieres que el rebalanceo mueva una cantidad de datos predecible y acotada.
- Puedes estimar el tamaño máximo del clúster, así que puedes elegir un número de particiones con margen (una regla común es al menos diez particiones por nodo en el tamaño más grande que prevés).
- Ya tienes, o puedes operar, un lugar fuertemente consistente para guardar la tabla de particiones.
- Quieres unidades operativas: mover, replicar, respaldar o limitar «la partición 17» es más fácil de razonar que mover un conjunto difuso de claves.

## Cuándo no usarlo

- Tu carga de trabajo depende de consultas por rango sobre claves ordenadas (series de tiempo, listados alfabéticos, recorridos por prefijo). El hash dispersa a los vecinos entre particiones; usa en su lugar [Particiones por rango de claves](../particiones-por-rango-de-claves/).
- No puedes predecir el crecimiento en absoluto y los datos por partición podrían volverse con el tiempo demasiado grandes para moverlos. El particionamiento por rango de claves puede dividir particiones de forma dinámica; las particiones fijas no pueden sin un reparticionamiento disruptivo.
- El conjunto de datos es lo bastante pequeño para un solo nodo o un solo primario con réplicas. El particionamiento agrega un costo de enrutamiento y de operación que no necesitas.
- No tienes un lugar confiable para ponerte de acuerdo sobre la tabla de particiones. Sin acuerdo, dos nodos podrían creer ambos que son dueños de una partición.
- Necesitas una ubicación entre pares sin ninguna tabla central. El [Hashing consistente](../hashing-consistente/) permite que cada nodo calcule la ubicación solo a partir de la membresía.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La partición de una clave nunca cambia, así que la lógica de enrutamiento es trivial y estable | El número de particiones es fijo; cambiarlo significa un reparticionamiento completo |
| El rebalanceo mueve particiones completas, así que solo se mueven los datos que deben moverse | Pocas particiones limitan el crecimiento; demasiadas agregan sobrecarga de memoria, archivos y replicación por partición |
| Las particiones son unidades naturales para la replicación, los respaldos y la limitación | Necesita una tabla de particiones fuertemente consistente y alguien que la gestione |
| Un reparto parejo entre nodos es fácil de calcular y verificar | El hash destruye el orden de las claves, así que los recorridos por rango pegan en cada partición |
| Los clientes pueden enrutar directamente a los dueños con una pequeña tabla cacheada | Una clave caliente sigue cayendo en una sola partición; más particiones no la reparten |

La tensión central es la elección del número de particiones. Un número mayor te da un balanceo de grano más fino y espacio para crecer, pero cada partición carga costos fijos: archivos abiertos, flujos de replicación, entradas de metadatos y elecciones de líder si cada partición es un grupo replicado. Un número menor es barato de operar, pero limita cuántos nodos pueden participar de forma útil y hace más grande cada movimiento. Elige el número a partir de tu clúster más grande previsible, multiplícalo para tener margen y acepta que la elección es casi permanente.

## Notas de implementación

- **Elige un hash portable.** Los entornos de ejecución de los lenguajes a menudo aleatorizan o cambian entre versiones su hash de cadenas integrado. Usa un algoritmo publicado (FNV-1a, MurmurHash3, CRC32, xxHash) y prueba que cada cliente produzca la misma partición para una lista fija de claves.
- **Calcula el hash de la parte correcta de la clave.** Si los registros relacionados deben vivir juntos (un pedido y sus partidas), calcula el hash solo del prefijo compartido, como el ID del cliente. Los hash tags de Redis Cluster son un ejemplo de esta idea.
- **Versiona la tabla.** Los nodos deberían rechazar las solicitudes para particiones que no poseen e incluir la versión más reciente de la tabla que conocen. Los clientes que ven una versión más nueva refrescan. Esto evita un canal de envío separado para la tabla.
- **Mueve las particiones por etapas.** Copia, ponte al día, cambia la propiedad y luego borra. Nunca borres el origen hasta que la nueva versión de la tabla esté confirmada y el nuevo dueño haya confirmado que está atendiendo.
- **Limita las migraciones.** Limita cuántas particiones se mueven a la vez para que el rebalanceo no deje sin recursos al tráfico en vivo.
- **Combínalo con replicación.** Cada partición normalmente tiene un líder y seguidores ([Líder y seguidores](../líder-y-seguidores/)). Cuando falla un nodo, promueve a los seguidores existentes en lugar de copiar los datos desde cero.
- **Difunde con cuidado los cambios de membresía.** En clústeres sin un coordinador central, la tabla de particiones puede difundirse con [Diseminación por chismes](../diseminación-por-chismes/), pero entonces necesitas una forma de resolver las versiones en conflicto.

## Usos conocidos

- Apache Kafka fija el número de particiones por tópico al crearlo y asigna las claves de los registros a las particiones por hash; aumentarlo después cambia la asignación de los registros con clave, por eso el número se elige con cuidado.
- Hazelcast distribuye los datos en 271 particiones de forma predeterminada y migra particiones completas cuando entran o salen miembros.
- Couchbase Server asigna las claves a 1,024 vBuckets y mueve vBuckets entre nodos durante el rebalanceo.
- Redis Cluster divide el espacio de claves en 16,384 hash slots y migra slots entre nodos.
- Riak usa un anillo de particiones (nodos virtuales) de tamaño fijo elegido al crear el clúster.
- El artículo de Dynamo de Amazon describe una variante con Q particiones de igual tamaño como la estrategia con las mejores propiedades de balanceo y de arranque.

## Patrones relacionados

- [Particiones por rango de claves](../particiones-por-rango-de-claves/): la alternativa cuando necesitas recorridos ordenados; las particiones se dividen y fusionan por rango de claves en lugar de fijarse desde el principio.
- [Hashing consistente](../hashing-consistente/): ubica las claves calculando su hash sobre un anillo de nodos para que la ubicación pueda calcularse sin una tabla central; las particiones fijas cambian eso por una tabla explícita y controlable.
- [Líder y seguidores](../líder-y-seguidores/): cada partición se replica comúnmente con un líder y seguidores.
- [Replicación primario-réplica](../replicación-primario-réplica/): el modelo de replicación que usan por partición la mayoría de los almacenes con particiones fijas.
- [Registro replicado](../registro-replicado/): el coordinador que es dueño de la tabla de particiones a menudo es un clúster pequeño que replica un registro.
- [Latido](../latido/): cómo se entera el coordinador de que un nodo murió y sus particiones necesitan nuevos dueños.
- [Diseminación por chismes](../diseminación-por-chismes/): una forma de difundir las actualizaciones de membresía y de la tabla de particiones sin un servidor central.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, «Fixed Partitions», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/fixed-partitions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 6, «Partitioning». <https://dataintensive.net/>
- Giuseppe DeCandia y colegas, «Dynamo: Amazon's Highly Available Key-value Store», SOSP 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Documentación de Hazelcast, «Data Partitioning». <https://docs.hazelcast.com/hazelcast/latest/architecture/data-partitioning>
- Documentación de Apache Kafka. <https://kafka.apache.org/documentation/>
- Wikipedia, «Shard (database architecture)». <https://en.wikipedia.org/wiki/Shard_(database_architecture)>
- Wikipedia, «Partition (database)». <https://en.wikipedia.org/wiki/Partition_(database)>
