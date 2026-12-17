---
title: Fragmentación
slug: fragmentación
category: cloud
kind: pattern
summary: Divide un conjunto de datos grande de forma horizontal entre varias bases de datos independientes, llamadas fragmentos, para que el almacenamiento, el rendimiento y los fallos escalen con el número de fragmentos en lugar de con los límites de un solo servidor.
aliases:
  - Particionamiento horizontal
  - Particionamiento
  - Sharding
  - Horizontal Partitioning
  - Partitioning
tags:
  - data
  - scalability
  - partitioning
  - distributed-systems
related:
  - particiones-fijas
  - particiones-por-rango-de-claves
  - hashing-consistente
  - tabla-de-índices
  - sellos-de-despliegue
  - fragmentación-aleatoria
  - vista-materializada
  - geodo
---
# Fragmentación

## Resumen

La fragmentación divide un conjunto de datos en particiones horizontales, llamadas fragmentos (shards), y guarda cada una en una base de datos separada. Cada fragmento tiene el mismo esquema y guarda un subconjunto distinto de las filas, elegido por una clave de fragmentación como un ID de tenant o un ID de cliente. La aplicación, o una capa de enrutamiento, usa la clave para enviar cada solicitud al fragmento correcto, así que ningún servidor individual tiene que guardar todos los datos ni absorber toda la carga.

## También conocido como

Particionamiento horizontal (horizontal partitioning). Muchas bases de datos simplemente dicen particionamiento; Kleppmann señala que el mismo concepto se llama shard en MongoDB, Elasticsearch y SolrCloud, region en HBase, tablet en Bigtable y vnode en Cassandra y Riak.

## Intención

Escalar un almacén de datos más allá de la capacidad de almacenamiento, cómputo y red de un solo servidor, y limitar el radio de impacto de los fallos, distribuyendo los datos entre almacenes independientes según una clave.

## Problema

Una plataforma de facturación entre empresas empezó con un servidor PostgreSQL. Cinco años después atiende a 12 000 empresas y guarda 4 TB de facturas. Ya usa el tipo de instancia más grande que ofrece el proveedor de nube, y la base de datos todavía se está quedando sin margen.

Los síntomas se acumulan. El fin de mes, cuando todos los clientes cierran sus libros a la vez, sube la latencia de escritura de 5 milisegundos a más de un segundo. El vacuum y el mantenimiento de índices batallan para seguir el ritmo de los cambios. Los respaldos tardan nueve horas y las restauraciones tardarían más, así que un desastre significaría un día de caída para cada cliente. Un informe desbocado de un cliente grande frena la facturación de los 12 000. Una actualización de versión mayor planificada se ha pospuesto dos veces porque significa una ventana de mantenimiento para todo el negocio.

Las réplicas de lectura ayudaron con las consultas de informes, pero cada escritura todavía va a un primario. El escalamiento vertical llegó al techo. Los datos y la carga de escritura necesitan repartirse entre más de una máquina.

## Contexto y fuerzas

- **Los servidores individuales tienen límites estrictos.** El almacenamiento, la CPU, la memoria, las IOPS (operaciones de entrada/salida por segundo) y el ancho de banda de red llegan a un tope, y las máquinas más grandes son desproporcionadamente caras.
- **Las escrituras no escalan con réplicas.** La replicación reparte las lecturas, pero en una configuración de un solo líder cada escritura todavía cae en un nodo.
- **La mayoría de las solicitudes tocan una entidad.** En muchos sistemas, una solicitud se refiere a un tenant, una persona usuaria o un pedido, lo que da una clave natural para dividir los datos.
- **Algunas consultas abarcan todo.** Los informes, las búsquedas y las revisiones de unicidad entre todos los clientes son más difíciles una vez que los datos están divididos.
- **Los datos y la carga están sesgados.** Unos cuantos tenants o claves pueden ser mucho más grandes o más ocupados que el resto.
- **Los datos crecen y se mueven.** Los fragmentos se llenan, y mover datos entre ellos debe ocurrir en línea.
- **Localidad y cumplimiento.** Algunos datos deben quedarse en una región o jurisdicción particular.

## Solución

Elige una clave de fragmentación que incluyan la mayoría de las solicitudes, define una estrategia que mapee cada clave a un fragmento y enruta cada solicitud a través de ese mapeo. Cada fragmento es una base de datos completa e independiente, a menudo con sus propias réplicas para la disponibilidad. La guía de Azure describe tres estrategias:

- **Búsqueda.** Un mapa de fragmentos guarda qué fragmento tiene cada clave o grupo de claves. Ofrece el mayor control: puedes colocar un tenant grande en su propio fragmento o mover un tenant sin volver a aplicar el hash a nadie más. El coste es una búsqueda extra, que guardas en caché de forma agresiva, y un mapa que debe ser de alta disponibilidad por sí mismo.
- **Rango.** Las claves se mantienen en rangos ordenados, y cada rango vive en un fragmento, como en las [Particiones por rango de claves](../particiones-por-rango-de-claves/). Los escaneos por rango sobre claves adyacentes se quedan en un fragmento, lo que conviene a las series de tiempo y a los identificadores ordenados. El peligro son los puntos calientes: si las claves nuevas siempre van en aumento, cada escritura nueva le pega al último fragmento.
- **Hash.** Un hash de la clave decide el fragmento, lo que reparte las claves de forma pareja. El ingenuo «hash módulo número de fragmentos» obliga a mover casi todas las claves cuando agregas un fragmento, así que los sistemas prácticos aplican el hash hacia un número grande y fijo de cubetas virtuales y mapean las cubetas a los fragmentos ([Particiones fijas](../particiones-fijas/)), o usan el [Hashing consistente](../hashing-consistente/).

Los sistemas reales a menudo combinan estrategias: aplicar el hash a las claves hacia unos cuantos miles de cubetas, luego usar un mapa de búsqueda para asignar las cubetas a los fragmentos físicos, lo que da un reparto parejo más la libertad de mover las cubetas una a la vez.

Los participantes son:

- **Clave de fragmentación**: el atributo que determina la colocación. Debería estar presente en la mayoría de las consultas, tener alta cardinalidad y repartir la carga de forma pareja.
- **Mapa o función de fragmentos**: mapea las claves a los fragmentos.
- **Fragmentos**: bases de datos independientes con esquemas idénticos.
- **Enrutador**: la biblioteca de la aplicación, el proxy o la capa de base de datos que usa el mapa para enviar cada consulta al fragmento correcto.
- **Rebalanceador**: mueve datos entre fragmentos conforme crecen, sin tiempo de caída.

La fragmentación trata de la distribución, no de la redundancia. Normalmente se combina con la replicación, así que cada fragmento tiene su propio primario y sus réplicas. El [artículo de Wikipedia sobre los shards](https://en.wikipedia.org/wiki/Shard_(database_architecture)) y el tema más amplio del [particionamiento de bases de datos](https://en.wikipedia.org/wiki/Partition_(database)) cubren la terminología.

## Estructura

```mermaid
flowchart LR
    App[Invoicing API] --> Router[Shard router]
    Router -->|lookup tenant| Map[(Shard map, cached)]
    Router -->|tenants in buckets 0-1023| S1[(Shard 1)]
    Router -->|tenants in buckets 1024-2047| S2[(Shard 2)]
    Router -->|tenants in buckets 2048-4095| S3[(Shard 3)]
    Router -->|dedicated tenant| S4[(Shard 4: large tenant)]
    Report[Cross-tenant report] -.->|fan-out| S1
    Report -.-> S2
    Report -.-> S3
    Report -.-> S4
```

La API pasa el ID del tenant con cada solicitud. El enrutador primero revisa el mapa de fragmentos en busca de una colocación explícita (el tenant muy grande tiene su propio fragmento); si no, aplica el hash al tenant hacia una de 4096 cubetas y busca qué fragmento es dueño de esa cubeta. Las solicitudes de un solo tenant van a exactamente un fragmento. El informe ocasional entre tenants se distribuye a cada fragmento y fusiona los resultados, lo que es más lento y conviene atender desde una [Vista materializada](../vista-materializada/) separada o un almacén analítico.

## Ejemplo

Este enrutador en TypeScript combina cubetas de hash con un mapa de búsqueda, admite fijar tenants a fragmentos dedicados y rechaza las escrituras a cubetas que están a la mitad de una mudanza.

```typescript
import { createHash } from "node:crypto";

interface ShardConnection {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface ShardMap {
  version: number;
  bucketCount: number;                       // fixed forever, for example 4096
  bucketToShard: string[];                   // index = bucket, value = shard ID
  pinnedTenants: Record<string, string>;     // tenant ID -> shard ID
  movingBuckets: number[];                   // buckets being migrated right now
}

export class ShardMovingError extends Error {
  constructor(public readonly tenantId: string) {
    super(`Tenant ${tenantId} is being moved; retry shortly`);
  }
}

export class ShardRouter {
  constructor(
    private map: ShardMap,
    private readonly connections: Map<string, ShardConnection>,
  ) {}

  updateMap(next: ShardMap): void {
    if (next.version > this.map.version) this.map = next; // ignore stale map pushes
  }

  bucketFor(tenantId: string): number {
    const digest = createHash("sha256").update(tenantId).digest();
    return digest.readUInt32BE(0) % this.map.bucketCount;
  }

  shardIdFor(tenantId: string): string {
    return this.map.pinnedTenants[tenantId] ?? this.map.bucketToShard[this.bucketFor(tenantId)];
  }

  forTenant(tenantId: string, intent: "read" | "write"): ShardConnection {
    const pinned = this.map.pinnedTenants[tenantId];
    if (!pinned && intent === "write" && this.map.movingBuckets.includes(this.bucketFor(tenantId))) {
      throw new ShardMovingError(tenantId);
    }
    const shardId = pinned ?? this.map.bucketToShard[this.bucketFor(tenantId)];
    const connection = this.connections.get(shardId);
    if (!connection) throw new Error(`No connection configured for shard ${shardId}`);
    return connection;
  }

  // Cross-shard queries are explicit and visibly more expensive.
  async fanOut<T>(sql: string, params: unknown[]): Promise<T[]> {
    const shardIds = new Set([...this.map.bucketToShard, ...Object.values(this.map.pinnedTenants)]);
    const results = await Promise.all(
      [...shardIds].map((id) => this.connections.get(id)!.query<T>(sql, params)),
    );
    return results.flat();
  }
}
```

La capa de repositorio siempre pasa por el enrutador, y cada consulta incluye el ID del tenant incluso dentro del fragmento, lo que protege contra errores de enrutamiento que filtren los datos de un tenant a otro:

```typescript
interface Invoice { id: string; tenantId: string; customerName: string; totalCents: number; dueDate: string; status: "draft" | "sent" | "paid" }

export class InvoiceRepository {
  constructor(private readonly router: ShardRouter) {}

  async create(invoice: Invoice): Promise<void> {
    const db = this.router.forTenant(invoice.tenantId, "write");
    await db.query(
      "INSERT INTO invoices (id, tenant_id, customer_name, total_cents, due_date, status) VALUES ($1, $2, $3, $4, $5, $6)",
      [invoice.id, invoice.tenantId, invoice.customerName, invoice.totalCents, invoice.dueDate, invoice.status],
    );
  }

  async listOverdue(tenantId: string, today: string): Promise<Invoice[]> {
    const db = this.router.forTenant(tenantId, "read");
    return db.query<Invoice>(
      "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'sent' AND due_date < $2 ORDER BY due_date",
      [tenantId, today],
    );
  }

  // Platform-wide total for the operations dashboard: touches every shard.
  async totalOutstandingCents(): Promise<number> {
    const rows = await this.router.fanOut<{ total: string | null }>(
      "SELECT SUM(total_cents)::text AS total FROM invoices WHERE status = 'sent'",
      [],
    );
    return rows.reduce((sum, row) => sum + Number(row.total ?? 0), 0);
  }
}

declare const initialMap: ShardMap;
declare const connections: Map<string, ShardConnection>;

const router = new ShardRouter(initialMap, connections);
const invoices = new InvoiceRepository(router);
const overdue = await invoices.listOverdue("tenant-8812", "2026-12-11");
console.log(`${overdue.length} overdue invoices`);
```

Dos decisiones de este diseño rinden frutos después. El número de cubetas es fijo y grande, así que agregar un fragmento significa reasignar algunas cubetas, no volver a aplicar el hash a cada tenant. Y las mudanzas ocurren por cubeta: el rebalanceador marca una cubeta como en mudanza, copia sus filas, cambia la entrada del mapa y quita la bandera, así que solo los tenants de esa cubeta ven una breve pausa de escritura.

## Cuándo usarlo

- Un servidor de base de datos no puede guardar los datos ni sostener la carga de escritura, ni siquiera en el tamaño más grande que estás dispuesto a pagar.
- La mayoría de las operaciones incluyen de forma natural una clave, como un tenant, una persona usuaria o una cuenta, y rara vez necesitan datos de muchas claves a la vez.
- Quieres limitar el radio de impacto de los fallos, el mantenimiento y los tenants ruidosos a una fracción de tus clientes.
- Debes colocar algunos datos en regiones específicas por latencia o residencia de datos, y la clave de fragmentación puede expresarlo.
- Los tiempos de respaldo, restauración y actualización de una base de datos grande se volvieron riesgos operativos.

## Cuándo no usarlo

- Una sola base de datos bien afinada con réplicas de lectura, mejores índices o archivado de datos antiguos todavía cubriría tus necesidades. La fragmentación es difícil de deshacer; pospónla hasta que los números te obliguen.
- La mayoría de las consultas importantes unen o agregan sobre todas las claves. Pasarás la vida escribiendo consultas distribuidas y peleando con la consistencia entre fragmentos.
- No hay una buena clave de fragmentación: ningún atributo aparece en la mayoría de las consultas y reparte la carga de forma pareja.
- Necesitas transacciones de varias entidades sobre claves arbitrarias con consistencia fuerte. Las transacciones distribuidas entre fragmentos son lentas y complejas.
- Tienes disponible una base de datos distribuida gestionada que particiona de forma automática. Deja que ella gestione la colocación y el rebalanceo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El almacenamiento y el rendimiento de escritura escalan con el número de fragmentos | Las consultas, los joins y las transacciones entre fragmentos se vuelven lentos o no están disponibles |
| Un fallo o un evento de mantenimiento afecta solo las claves de un fragmento | Una clave de fragmentación mal elegida causa fragmentos calientes y es muy costosa de cambiar |
| Las bases de datos más pequeñas se respaldan, restauran y actualizan más rápido | Rebalancear datos en línea es complejo y arriesgado |
| Los tenants ruidosos pueden aislarse en fragmentos dedicados | Las restricciones de unicidad y las secuencias deben ser globales o rediseñarse |
| Los datos pueden colocarse cerca de las personas usuarias o dentro de las jurisdicciones requeridas | Más bases de datos que supervisar, parchar, asegurar y pagar |

La tensión central está entre la independencia y la cohesión. Entre más pueda cada fragmento atender solicitudes por su cuenta, mejor escala la fragmentación y mejor contiene los fallos. Entre más abarquen tus consultas e invariantes varios fragmentos, más pagas en latencia de distribución, coordinación distribuida y complejidad operativa. La clave de fragmentación es donde resuelves esto: elígela para que las operaciones que más te importan, y las transacciones que deben ser atómicas, se queden todas dentro de un solo fragmento. Espera que el trabajo que no encaja, como la analítica y la búsqueda global, se mueva a almacenes derivados separados.

## Notas de implementación

- **Elige la clave a partir de tus patrones de acceso.** Escribe tus diez consultas y transacciones más importantes; la clave de fragmentación debe aparecer en casi todas.
- **Planea para el sesgo.** Supervisa el tamaño y la carga por clave, y conserva una forma de darle a un tenant ballena su propio fragmento, como hace el mapa de tenants fijados.
- **Evita las claves que crecen de forma monótona con la fragmentación por rango.** Las marcas de tiempo y los IDs autoincrementales envían cada inserción al último fragmento. Aplícales un hash, o ponles como prefijo un valor mejor distribuido.
- **Genera IDs globalmente únicos.** Usa UUIDs o un esquema que incluya el fragmento o la cubeta, en lugar de secuencias por fragmento que colisionan.
- **Mantén pequeños y replicados los datos de referencia compartidos.** Los códigos de país y las tasas de impuestos pueden copiarse a cada fragmento; no hagas joins entre fragmentos por ellos.
- **Guarda en caché el mapa de fragmentos, versiónalo y gestiona la desactualización.** Un enrutador con un mapa antiguo debe recibir una señal clara de «fragmento equivocado» o «en mudanza», no escribir en silencio en la ubicación antigua.
- **Ensaya el rebalanceo.** Mover una cubeta implica copiar, ponerse al día con los cambios, un breve congelamiento de escrituras y un cambio del mapa. Automatízalo y practícalo antes de necesitarlo.
- **Prueba el enrutamiento con pruebas basadas en propiedades.** Genera muchas claves y verifica que cada clave mapee a exactamente un fragmento, antes y después de un rebalanceo simulado.

## Usos conocidos

- Vitess, construido originalmente en YouTube, fragmenta MySQL detrás de un proxy de enrutamiento.
- Citus extiende PostgreSQL con tablas distribuidas fragmentadas por una columna de distribución.
- Los clústeres fragmentados de MongoDB dividen las colecciones por una clave de fragmentación en chunks que se equilibran entre los fragmentos.
- Azure SQL Database ofrece herramientas de bases de datos elásticas con un gestor de mapas de fragmentos y enrutamiento dependiente de los datos.
- Amazon DynamoDB y Azure Cosmos DB particionan los datos de forma automática por una clave de partición que elige la aplicación.
- Google Bigtable y Apache HBase dividen las tablas en rangos de claves llamados tablets y regions.

## Patrones relacionados

- [Particiones fijas](../particiones-fijas/): un número fijo de particiones lógicas mapeadas a nodos, la técnica detrás de las cubetas del ejemplo.
- [Particiones por rango de claves](../particiones-por-rango-de-claves/): la estrategia por rango, con sus fortalezas para los escaneos y sus riesgos de puntos calientes.
- [Hashing consistente](../hashing-consistente/): una estrategia de hash que mueve pocas claves cuando se agregan o quitan nodos.
- [Tabla de índices](../tabla-de-índices/): proporciona búsquedas por atributos distintos de la clave de fragmentación, sin distribuir a cada fragmento.
- [Sellos de despliegue](../sellos-de-despliegue/): replica toda la pila de la aplicación por grupo de tenants; la fragmentación divide solo la capa de datos.
- [Fragmentación aleatoria](../fragmentación-aleatoria/): le asigna a cada cliente una combinación aleatoria de recursos para contener los fallos; a pesar del nombre, trata del aislamiento, no de la colocación de datos.
- [Vista materializada](../vista-materializada/): atiende las consultas entre fragmentos desde una copia precalculada con la forma de la consulta.
- [Geodo](../geodo/): despliega backends completos en muchas regiones; a menudo depende de datos fragmentados o replicados por geografía.

## Referencias y lecturas adicionales

- Microsoft, «Sharding pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
- Microsoft, «Data partitioning guidance», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/data-partitioning>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Capítulo 6, «Partitioning». <https://dataintensive.net/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Consulta «Fixed Partitions» y «Key-Range Partitions». <https://martinfowler.com/articles/patterns-of-distributed-systems/>
- David Karger, Eric Lehman, Tom Leighton, Rina Panigrahy, Matthew Levine y Daniel Lewin, «Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web», *Proceedings of the 29th Annual ACM Symposium on Theory of Computing*, ACM, 1997. <https://doi.org/10.1145/258533.258660>
- Giuseppe DeCandia y colegas, «Dynamo: Amazon's Highly Available Key-value Store», *Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP)*, 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Fay Chang y colegas, «Bigtable: A Distributed Storage System for Structured Data», *7th USENIX Symposium on Operating Systems Design and Implementation (OSDI)*, 2006. <https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- Microsoft, «Scaling out with Azure SQL Database», documentación de Azure SQL. <https://learn.microsoft.com/en-us/azure/azure-sql/database/elastic-scale-introduction>
- Wikipedia, «Shard (database architecture)». <https://en.wikipedia.org/wiki/Shard_(database_architecture)>
