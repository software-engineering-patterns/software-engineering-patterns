---
title: Arquitectura sin nada compartido
slug: arquitectura-sin-nada-compartido
category: architecture
kind: pattern
summary: Construye un sistema a partir de nodos independientes que tienen cada uno su propio procesador, memoria y almacenamiento, reparte los datos entre ellos y déjalos coordinarse solo intercambiando mensajes.
aliases:
  - Nada compartido
  - Arquitectura SN
  - Shared-Nothing Architecture
  - Shared nothing
  - SN architecture
tags:
  - scalability
  - distributed-systems
  - partitioning
  - databases
related:
  - fragmentación
  - hashing-consistente
  - arquitectura-basada-en-espacios
  - arquitectura-basada-en-celdas
  - base-de-datos-por-servicio
  - dispersión-recolección
  - saga
  - confirmación-en-dos-fases
---
# Arquitectura sin nada compartido

## Resumen

En una arquitectura sin nada compartido cada nodo es autosuficiente: tiene su propia CPU, su memoria y su disco, y es dueño absoluto de una partición de los datos. No hay dos nodos que compartan memoria ni almacenamiento, así que no hay un recurso central por el cual competir. Los nodos cooperan solo enviando mensajes por la red, lo que permite que el sistema escale agregando nodos y limita el daño cuando uno de ellos falla.

## También conocido como

Nada compartido (shared nothing), o SN. Michael Stonebraker nombró y defendió el enfoque en «The Case for Shared Nothing» (1986), contrastándolo con los diseños de memoria compartida y de disco compartido.

## Intención

Lograr una escalabilidad casi lineal y fallos independientes eliminando cada recurso compartido por el que los nodos competirían de otro modo, para que agregar un nodo agregue capacidad sin agregar coordinación.

## Problema

Supón que operas un servicio de pedidos en un servidor de base de datos grande. A medida que crece el negocio compras una máquina más grande, y luego otra más grande, hasta que ya no hay una más grande que comprar. Pruebas a poner varios servidores de aplicaciones frente a una cabina de almacenamiento compartida, pero ahora cada servidor compite por los mismos discos, el mismo gestor de bloqueos y el mismo tráfico de coherencia del búfer de caché. Agregar el quinto servidor te da una fracción del rendimiento que te dio el segundo. Y cuando la cabina de almacenamiento tiene una mala tarde, todos los servidores se caen con él.

El problema de fondo es la competencia por los recursos compartidos. Cualquier recurso que todos los nodos tocan en cada solicitud, sea la memoria, una cabina de discos, una tabla de bloqueos o una sola base de datos, se vuelve a la vez el techo de rendimiento y el [punto único de fallo](https://en.wikipedia.org/wiki/Single_point_of_failure).

## Contexto y fuerzas

- **El escalado vertical se acaba.** Las máquinas más grandes cuestan desproporcionadamente más y al final no existen.
- **Los recursos compartidos necesitan coordinación.** La memoria compartida necesita coherencia de caché; los discos compartidos necesitan gestores de bloqueos distribuidos. Ambos escalan mal a medida que se agregan nodos.
- **La mayor parte del trabajo toca una porción pequeña de los datos.** Los pedidos de un solo cliente, una sola cuenta, la telemetría de un solo dispositivo.
- **Algo de trabajo abarca muchas porciones.** Los informes, la unicidad global, las transferencias entre cuentas.
- **Los fallos deberían ser locales.** Perder una máquina debería afectar solo los datos de los que esa máquina es dueña.
- **Las redes son más lentas y menos fiables que los buses de memoria.** Cada interacción entre nodos tiene un coste.

## Solución

Divide los datos en particiones y dale cada partición a exactamente un nodo, que la guarda en su propio almacenamiento local y la atiende con su propia memoria y su propia CPU. Enruta cada solicitud al nodo dueño de los datos que necesita. Mantén a los nodos sin saber nada de los detalles internos de los demás; cuando el trabajo deba abarcar varias particiones, los nodos intercambian mensajes.

Los participantes son:

- **Nodo**: una unidad completa e independiente de cómputo, memoria y almacenamiento. Ejecuta el mismo software que sus pares, pero contiene una porción distinta de los datos.
- **Función de particionamiento**: mapea una clave, como un ID de cliente, a la partición que es su dueña. Las opciones comunes son el particionamiento por hash, el particionamiento por rangos y el [Hashing consistente](../hashing-consistente/).
- **Enrutador o coordinador**: envía cada solicitud al nodo dueño. Puede ser una capa separada, una biblioteca cliente inteligente o cualquier nodo que reenvíe las solicitudes de las que no es dueño.
- **Réplicas** (normalmente): copias de cada partición en otros nodos, que se mantienen por disponibilidad. Las réplicas son copias con dueño, no almacenamiento compartido: cada nodo escribe en su propio disco.
- **Protocolo entre particiones**: cómo se hace el trabajo que abarca varias particiones, como las consultas de dispersión-recolección, la [Confirmación en dos fases](../confirmación-en-dos-fases/) o una [Saga](../saga/).

La jugada de diseño clave es elegir una clave de partición tal que la mayoría de las operaciones toquen exactamente una partición. Cuando eso se cumple, los nodos no hablan para nada entre sí en la ruta caliente, y el rendimiento crece con el número de nodos.

## Estructura

```mermaid
flowchart TB
    C[Clients] --> R[Router: partition = hash of key]
    R --> N1
    R --> N2
    R --> N3
    subgraph N1[Node 1]
      CPU1[CPU + memory] --- D1[(Local disk:<br/>partitions 0-3)]
    end
    subgraph N2[Node 2]
      CPU2[CPU + memory] --- D2[(Local disk:<br/>partitions 4-7)]
    end
    subgraph N3[Node 3]
      CPU3[CPU + memory] --- D3[(Local disk:<br/>partitions 8-11)]
    end
    N1 <-. messages .-> N2
    N2 <-. messages .-> N3
```

El enrutador calcula la partición de cada solicitud y la reenvía al nodo que es su dueño. Cada nodo hace su trabajo usando solo su propio procesador, su memoria y su disco. Las líneas punteadas son el único acoplamiento: mensajes para la replicación, el rebalanceo y alguna operación ocasional entre particiones. Compáralo con los diseños de disco compartido, donde cada nodo apuntaría a una sola caja de almacenamiento, o con los de memoria compartida, donde cada procesador apuntaría a una sola memoria.

## Ejemplo

El TypeScript de abajo modela un libro de pedidos particionado por cliente. Cada nodo es dueño de su propio almacén; el clúster enruta las operaciones de un solo cliente a un nodo y reparte la única consulta que necesita a todos los nodos. En producción los nodos serían procesos o máquinas separados, y `OrderNode` sería un cliente de red, pero el enrutamiento y las fronteras son los mismos.

```typescript
import { createHash } from "node:crypto";

interface Order {
  orderId: string;
  customerId: string;
  totalCents: number;
  placedAt: string;
}

// A node: its own storage, nothing shared with peers.
class OrderNode {
  private readonly ordersByCustomer = new Map<string, Order[]>();

  constructor(public readonly nodeId: string) {}

  async placeOrder(order: Order): Promise<void> {
    const list = this.ordersByCustomer.get(order.customerId) ?? [];
    if (list.some((o) => o.orderId === order.orderId)) return; // idempotent
    list.push(order);
    this.ordersByCustomer.set(order.customerId, list);
  }

  async ordersFor(customerId: string): Promise<Order[]> {
    return [...(this.ordersByCustomer.get(customerId) ?? [])];
  }

  // Local partial aggregate; the coordinator merges the partials.
  async revenueSince(since: string): Promise<number> {
    let sum = 0;
    for (const orders of this.ordersByCustomer.values()) {
      for (const o of orders) if (o.placedAt >= since) sum += o.totalCents;
    }
    return sum;
  }
}

class OrderCluster {
  constructor(
    private readonly nodes: readonly OrderNode[],
    private readonly partitionCount = 64,
  ) {
    if (nodes.length === 0) throw new Error("cluster needs at least one node");
  }

  private partitionOf(customerId: string): number {
    const digest = createHash("sha256").update(customerId).digest();
    return digest.readUInt32BE(0) % this.partitionCount;
  }

  // Fixed partitions assigned round-robin; rebalancing moves whole partitions.
  private nodeFor(customerId: string): OrderNode {
    return this.nodes[this.partitionOf(customerId) % this.nodes.length]!;
  }

  // Single-partition: touches exactly one node.
  placeOrder(order: Order): Promise<void> {
    return this.nodeFor(order.customerId).placeOrder(order);
  }

  ordersFor(customerId: string): Promise<Order[]> {
    return this.nodeFor(customerId).ordersFor(customerId);
  }

  // Cross-partition: scatter to all nodes, gather partial results.
  async revenueSince(since: string): Promise<number> {
    const partials = await Promise.all(this.nodes.map((n) => n.revenueSince(since)));
    return partials.reduce((a, b) => a + b, 0);
  }
}

// Usage
const cluster = new OrderCluster([new OrderNode("a"), new OrderNode("b"), new OrderNode("c")]);

await cluster.placeOrder({ orderId: "o-1001", customerId: "cust-42", totalCents: 4_999, placedAt: "2026-03-01T10:00:00Z" });
await cluster.placeOrder({ orderId: "o-1002", customerId: "cust-7", totalCents: 12_500, placedAt: "2026-03-01T10:05:00Z" });
await cluster.placeOrder({ orderId: "o-1003", customerId: "cust-42", totalCents: 1_250, placedAt: "2026-03-02T09:00:00Z" });

console.log(await cluster.ordersFor("cust-42"));                // one node answers
console.log(await cluster.revenueSince("2026-03-01T00:00:00Z")); // all nodes answer
```

Fíjate en lo que te compra la clave de partición. Hacer un pedido y listar los pedidos de un cliente involucran un nodo y ninguna coordinación. El informe de ingresos es la excepción: visita cada nodo, así que su latencia la marca el nodo más lento, y su coste crece con el clúster. Algo como «mover saldo a favor de un cliente a otro» sería todavía peor, porque escribe en dos particiones que pueden vivir en nodos distintos y necesita un protocolo entre particiones.

## Cuándo usarlo

- El volumen de datos o el rendimiento de escritura superaron a una sola máquina y seguirán creciendo.
- La carga de trabajo tiene una clave de partición natural (cliente, inquilino, cuenta, dispositivo, región) y la mayoría de las operaciones tocan una sola clave.
- Quieres que los fallos afecten solo una parte de los datos y no todos.
- Estás construyendo o eligiendo una plataforma de datos para analítica a gran escala, donde los recorridos masivamente paralelos sobre datos particionados son la carga de trabajo central.
- Quieres escalar agregando máquinas de uso general en lugar de comprar máquinas cada vez más grandes.

## Cuándo no usarlo

- Los datos caben holgadamente en un servidor de base de datos bien aprovisionado, con margen. Un solo nodo es más simple, más barato y soporta transacciones y joins con libertad.
- La mayoría de las operaciones abarcan muchas particiones: joins globales, transacciones frecuentes sobre varias entidades o recorridos de grafos sin localidad.
- No hay una buena clave de partición, así que cualquier elección crea puntos calientes (una cuenta de una celebridad, un inquilino gigante) que un solo nodo no puede gestionar.
- Tu equipo todavía no puede operar datos distribuidos: el rebalanceo, la reparación de réplicas y los fallos parciales se vuelven trabajo de todos los días.
- La consistencia fuerte entre entidades es esencial y el coste de las transacciones distribuidas dominaría.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Escalamiento casi lineal para el trabajo de una sola partición, porque los nodos no compiten | Las consultas y transacciones entre particiones son lentas, complejas o ambas cosas |
| No hay un recurso compartido que se vuelva cuello de botella o punto único de fallo | Elegir la clave de partición es difícil de deshacer, y una mala elección crea puntos calientes |
| Los fallos quedan contenidos en las particiones de las que es dueño un nodo | Rebalancear los datos al agregar o quitar nodos es caro y arriesgado |
| Funciona en hardware de uso general | Complejidad operativa: muchas máquinas, replicación, supervisión, fallos parciales |
| Cada nodo es simple: almacenamiento local, bloqueos locales, caché local | Las restricciones globales (correo único entre todos los clientes) necesitan maquinaria extra |

La tensión central está entre la independencia y la cooperación. Los sistemas sin nada compartido son rápidos exactamente en la medida en que los nodos no se necesitan entre sí, y cada operación que cruza la frontera de una partición paga el precio completo de la distribución. Resuélvela modelando alrededor de la clave de partición: pon en la misma partición los datos que cambian juntos, desnormaliza donde de otro modo sería común una lectura entre particiones, y acepta enfoques asíncronos o eventualmente consistentes para las raras operaciones que de verdad abarcan varias particiones.

## Notas de implementación

- **Usa muchas más particiones que nodos.** Las particiones fijas (como en el ejemplo) te permiten rebalancear moviendo particiones completas en lugar de volver a calcular el hash de cada clave. Ver [Particiones fijas](../particiones-fijas/) y [Particiones por rango de claves](../particiones-por-rango-de-claves/).
- **Replica por disponibilidad, no para compartir.** Cada réplica vive en el propio disco de otro nodo y se actualiza mediante mensajes, normalmente con [Líder y seguidores](../líder-y-seguidores/).
- **Cuídate de las claves calientes.** Supervisa la carga por partición, y prepárate para dividir una partición caliente o darle a un inquilino desproporcionado su propio nodo.
- **Haz explícito el trabajo entre particiones.** Exponlo como una ruta de código distinta y más lenta (dispersión-recolección, saga) para que nadie agregue una por accidente.
- **No confundas sin nada compartido con sin estado.** Los servidores de aplicaciones sin estado frente a una sola base de datos compartida son lo opuesto de sin nada compartido en la capa de datos, sin importar cuántos servidores ejecutes.

## Usos conocidos

- Teradata, una de las primeras bases de datos comerciales de procesamiento masivamente paralelo, tiene un diseño sin nada compartido.
- MapReduce y Bigtable de Google, y sus descendientes de código abierto como Apache Hadoop y Apache HBase, se apoyan en clústeres sin nada compartido de máquinas de uso general.
- Apache Cassandra, CockroachDB, Vitess para MySQL y Citus para PostgreSQL particionan los datos entre nodos que son cada uno dueño de su almacenamiento.
- VoltDB (basada en el proyecto de investigación H-Store) asigna las particiones a sitios de ejecución de un solo hilo que no comparten nada.

## Patrones relacionados

- [Fragmentación](../fragmentación/): la técnica de particionamiento de datos que usan los sistemas sin nada compartido; sin nada compartido describe el nodo completo, no solo los datos.
- [Hashing consistente](../hashing-consistente/): una función de particionamiento que reduce el movimiento de datos cuando los nodos entran o salen.
- [Arquitectura basada en espacios](../arquitectura-basada-en-espacios/): escala compartiendo datos mediante una malla replicada en memoria, la elección opuesta para la capa de datos.
- [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/): aplica el pensamiento sin nada compartido a pilas de servicios completas para limitar el radio de impacto de los fallos.
- [Base de datos por servicio](../base-de-datos-por-servicio/): la misma regla de «sé dueño de tus datos», aplicada entre servicios en lugar de entre nodos.
- [Dispersión-recolección](../dispersión-recolección/): la forma estándar de responder una consulta que abarca varias particiones.
- [Saga](../saga/) y [Confirmación en dos fases](../confirmación-en-dos-fases/): dos formas de coordinar un cambio que cruza particiones.

## Referencias y lecturas adicionales

- Michael Stonebraker, «The Case for Shared Nothing», *IEEE Database Engineering Bulletin* 9(1), 1986. <https://dsf.berkeley.edu/papers/hpts85-nothing.pdf>
- David DeWitt y Jim Gray, «Parallel Database Systems: The Future of High Performance Database Systems», *Communications of the ACM* 35(6), 1992. <https://doi.org/10.1145/129888.129894>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 6, «Partitioning». <https://dataintensive.net/>
- Jeffrey Dean y Sanjay Ghemawat, «MapReduce: Simplified Data Processing on Large Clusters», OSDI, 2004.
- Robert Kallman et al., «H-Store: A High-Performance, Distributed Main Memory Transaction Processing System», *Proceedings of the VLDB Endowment* 1(2), 2008.
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023.
- Wikipedia, «Shared-nothing architecture». <https://en.wikipedia.org/wiki/Shared-nothing_architecture>
