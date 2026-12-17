---
title: Particiones por rango de claves
slug: particiones-por-rango-de-claves
category: distributed-systems
kind: pattern
summary: Particiona los datos por rangos contiguos y ordenados de claves para que los recorridos por rango sigan siendo eficientes, y divide o fusiona los rangos a medida que crecen, se encogen o se calientan.
aliases:
  - Particionamiento por rango
  - Sharding por rango
  - Key-Range Partitions
  - Range Partitioning
  - Range Sharding
tags:
  - partitioning
  - sharding
  - range-queries
  - distributed-systems
related:
  - particiones-fijas
  - hashing-consistente
  - líder-y-seguidores
  - registro-replicado
  - latido
  - arrendamiento
---
# Particiones por rango de claves

## Resumen

Las particiones por rango de claves le asignan a cada partición una porción contigua del espacio de claves ordenado, como «cada clave desde `customer#4000` hasta `customer#7000`, sin incluirla». Como las claves vecinas viven juntas, un recorrido por rango toca solo las pocas particiones que se traslapan con el rango. Las particiones se dividen cuando crecen demasiado o están demasiado ocupadas, así que la distribución se adapta a los datos en lugar de fijarse desde el principio.

## También conocido como

Particionamiento por rango (range partitioning), sharding por rango (range sharding). Bigtable llama tablets a las particiones; HBase las llama regions; CockroachDB las llama ranges.

## Intención

Mantener las claves en orden en todo el clúster para que las consultas por rango sean baratas, mientras se siguen repartiendo los datos y la carga en muchos nodos dividiendo el espacio de claves en puntos de división elegidos y ajustando esos puntos a medida que cambian los datos.

## Problema

Imagina un servicio de historial de pedidos. Su consulta principal es «muestra los pedidos de este cliente de los últimos 90 días», y la clave natural es `customerId#orderDate#orderId`. Si calculas el hash de esa clave para ubicarla, como en las [Particiones fijas](../particiones-fijas/), cada uno de los pedidos del cliente cae en una partición arbitraria. Atender una página del historial significa preguntarle a cada partición del clúster y fusionar las respuestas. Con 200 particiones son 200 solicitudes para una sola pantalla de cliente, y la más lenta de ellas fija tu latencia.

Lo que quieres es que todos los pedidos de un cliente estén uno junto a otro, ordenados por fecha, en una partición, para que la consulta se vuelva una búsqueda y una lectura secuencial. Eso requiere ubicar los datos por orden de clave, no por hash. Ubicar los datos por orden de clave plantea sus propias preguntas. ¿Dónde van los límites cuando todavía no tienes idea de cómo se distribuirán las claves? ¿Qué pasa cuando un cliente, o un día, recibe mucho más tráfico que el resto?

## Contexto y fuerzas

- **Las consultas por rango importan.** Los recorridos por prefijo, las ventanas de tiempo y los listados paginados leen muchas claves adyacentes. La ubicación por hash convierte cada una de ellas en una dispersión-recolección por todo el clúster.
- **La distribución de las claves es desconocida y cambia.** Un límite elegido en el lanzamiento («de la A a la M, de la N a la Z») rara vez coincide con los datos reales un año después.
- **Los puntos calientes son reales.** La ubicación ordenada mantiene juntas las claves similares, lo que también mantiene junta la carga similar. Las claves que crecen de forma monotónica, como las marcas de tiempo, envían cada escritura al último rango.
- **Las particiones deben seguir siendo movibles.** Una partición que crece sin límite con el tiempo se vuelve demasiado grande para copiarla, recuperarla o rebalancearla.
- **El enrutamiento debe seguir siendo barato.** Los clientes necesitan asignar una clave a su partición sin consultar un servicio central en cada solicitud.
- **Las decisiones de división necesitan acuerdo.** Dos nodos que dividieran el mismo rango de forma distinta corromperían los metadatos de enrutamiento.

## Solución

Ordena el espacio de claves con un orden total, normalmente el [orden lexicográfico](https://en.wikipedia.org/wiki/Lexicographic_order) byte por byte, y divídelo en rangos semiabiertos `[start, end)` que juntos cubran cada clave posible sin huecos ni traslapes. El primer rango empieza en la clave vacía y el último no tiene límite superior. Cada rango es una partición, cuyo dueño es un nodo (y que normalmente se replica).

Una **tabla de rangos** (a veces un meta-rango guardado en la propia base de datos) lista los rangos en orden. Para encontrar la partición de una clave, haz una búsqueda binaria en la tabla del último rango cuyo inicio sea menor o igual que la clave. Para atender una [consulta por rango](https://en.wikipedia.org/wiki/Range_query_(database)), encuentra cada rango que se traslape con el intervalo pedido y lee de cada uno en orden.

Los rangos no son estáticos. Cuando un rango excede un umbral de tamaño o de carga, su dueño elige una clave de división (a menudo la clave mediana, o una clave cercana a la mitad por tamaño) y el coordinador reemplaza un rango por dos. Dividir es barato porque, al principio, ambas mitades se quedan en el mismo nodo; solo cambian los metadatos. Después, el coordinador puede mover una mitad a un nodo menos ocupado. Los rangos vecinos pequeños pueden fusionarse.

Los participantes son:

- **Tabla de rangos**: la lista ordenada de rangos con sus dueños y un número de versión.
- **Coordinador**: decide las divisiones, las fusiones y los movimientos, y publica las nuevas versiones de la tabla de rangos. Normalmente es un almacén fuertemente consistente o el líder de un clúster pequeño.
- **Dueños de rangos**: nodos de almacenamiento que atienden las lecturas y escrituras de sus rangos, rastrean el tamaño y la carga de cada rango y rechazan las claves fuera de sus rangos.
- **Clientes o enrutadores**: cachean la tabla de rangos, enrutan las solicitudes de una sola clave y los recorridos por rango, y refrescan cuando se les dice que su tabla está desactualizada.

## Estructura

```mermaid
flowchart TB
    Client["Client"] -->|"scan customer#4512 orders"| Router["Router with cached range table"]
    Router -->|"customer#4000 to customer#7000"| R2["Range 2 on node B"]
    Coordinator["Coordinator"] -->|"split range 2 at customer#5500"| R2
    Coordinator -->|"publish table v8"| Router
    subgraph Ranges["Sorted key space"]
        R1["Range 1: empty to customer#4000"]
        R2
        R3["Range 3: customer#7000 to end"]
    end
```

El enrutador hace una búsqueda binaria en su tabla cacheada y envía el recorrido del cliente al único rango que contiene el prefijo de clave de ese cliente. Mientras tanto, el dueño del rango 2 reporta que el rango creció más allá de su límite de tamaño. El coordinador elige una clave de división, registra dos rangos donde había uno y publica una nueva versión de la tabla. Los enrutadores que todavía tienen la versión vieja reciben una respuesta de «rango movido o dividido» en su siguiente solicitud y refrescan.

## Ejemplo

La tabla de rangos de abajo mantiene los rangos ordenados por clave de inicio, enruta las búsquedas puntuales y los recorridos con búsqueda binaria, y divide un rango en su lugar. JavaScript compara las cadenas por unidad de código UTF-16, lo que coincide con el orden de bytes para claves ASCII como estas; consulta las notas de implementación para las claves binarias.

```typescript
export type NodeId = string;

export interface KeyRange {
  readonly id: string;
  readonly start: string;        // inclusive; "" is the smallest key
  readonly end: string | null;   // exclusive; null means unbounded
  readonly owner: NodeId;
  readonly approxBytes: number;
}

export class RangeTable {
  private ranges: KeyRange[];
  private nextId = 1;

  constructor(initialOwner: NodeId, public version = 1) {
    this.ranges = [{ id: "r0", start: "", end: null, owner: initialOwner, approxBytes: 0 }];
  }

  all(): readonly KeyRange[] {
    return this.ranges;
  }

  /** Index of the last range whose start is <= key. */
  private indexFor(key: string): number {
    let lo = 0;
    let hi = this.ranges.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.ranges[mid].start <= key) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  rangeFor(key: string): KeyRange {
    return this.ranges[this.indexFor(key)];
  }

  /** Every range that overlaps [from, to). */
  rangesFor(from: string, to: string): KeyRange[] {
    const result: KeyRange[] = [];
    for (let i = this.indexFor(from); i < this.ranges.length; i++) {
      const range = this.ranges[i];
      if (range.start >= to) break;
      result.push(range);
    }
    return result;
  }

  split(rangeId: string, splitKey: string, newOwner?: NodeId): [KeyRange, KeyRange] {
    const i = this.ranges.findIndex((r) => r.id === rangeId);
    if (i < 0) throw new Error(`unknown range ${rangeId}`);
    const range = this.ranges[i];
    const insideRange = splitKey > range.start && (range.end === null || splitKey < range.end);
    if (!insideRange) throw new Error(`split key ${splitKey} is not inside range ${rangeId}`);

    const half = Math.floor(range.approxBytes / 2);
    const left: KeyRange = { ...range, end: splitKey, approxBytes: half };
    const right: KeyRange = {
      id: `r${this.nextId++}`,
      start: splitKey,
      end: range.end,
      owner: newOwner ?? range.owner,
      approxBytes: range.approxBytes - half,
    };
    this.ranges.splice(i, 1, left, right);
    this.version++;
    return [left, right];
  }

  recordWrite(key: string, bytes: number): KeyRange {
    const i = this.indexFor(key);
    const range = this.ranges[i];
    this.ranges[i] = { ...range, approxBytes: range.approxBytes + bytes };
    return this.ranges[i];
  }
}
```

Una pequeña política de división vigila los tamaños de los rangos y le pide al dueño una clave de división. Aquí el dueño responde con la mediana de una muestra de sus claves.

```typescript
const MAX_RANGE_BYTES = 64 * 1024 * 1024;

interface RangeOwnerClient {
  sampleMedianKey(rangeId: string): Promise<string | undefined>;
}

export async function splitIfTooLarge(
  table: RangeTable,
  range: KeyRange,
  owners: RangeOwnerClient,
): Promise<boolean> {
  if (range.approxBytes < MAX_RANGE_BYTES) return false;
  const splitKey = await owners.sampleMedianKey(range.id);
  if (splitKey === undefined || splitKey === range.start) return false; // one huge key: cannot split
  table.split(range.id, splitKey);
  return true;
}

function orderKey(customerId: string, isoDate: string, orderId: string): string {
  return `customer#${customerId.padStart(8, "0")}#${isoDate}#${orderId}`;
}

// Usage: an order-history store.
const table = new RangeTable("history-a");
table.split("r0", orderKey("00004000", "", ""), "history-b");
table.split("r1", orderKey("00007000", "", ""), "history-c");

const key = orderKey("4512", "2026-11-28", "ord-99121");
console.log(table.rangeFor(key).owner); // "history-b"

const from = orderKey("4512", "2026-09-01", "");
const to = orderKey("4512", "2026-12-01", "");
console.log(table.rangesFor(from, to).map((r) => r.owner)); // ["history-b"]: one partition serves the scan

const fakeOwners: RangeOwnerClient = {
  sampleMedianKey: async () => orderKey("00005500", "", ""),
};
const hot = table.recordWrite(key, 70 * 1024 * 1024);
console.log(await splitIfTooLarge(table, hot, fakeOwners), table.all().length, table.version); // true 4 4
```

Fíjate en cómo se diseñó la clave: rellenar con ceros el ID del cliente hace que el orden lexicográfico coincida con el orden numérico, y poner primero al cliente mantiene contiguo el historial de cada cliente. El diseño de las claves es la mitad de este patrón.

## Cuándo usarlo

- Tus consultas dominantes leen claves contiguas: historiales por cliente, ventanas de tiempo dentro de una entidad, búsquedas por prefijo, listados ordenados y paginados.
- No puedes predecir de antemano la distribución de las claves y quieres que la distribución se adapte de forma automática mediante divisiones.
- El volumen de datos crece sin un techo conocido, así que las particiones deben mantenerse lo bastante pequeñas para moverlas mediante divisiones.
- Quieres que los registros relacionados estén ubicados juntos por prefijo de clave para que las operaciones de varias filas sobre ellos toquen una sola partición.
- Operas (o compras) un sistema con un coordinador confiable para los metadatos de los rangos, como una base de datos que guarda su tabla de rangos en sus propios meta-rangos replicados.

## Cuándo no usarlo

- El acceso es casi por completo por clave exacta y nunca haces recorridos. La ubicación por hash con [Particiones fijas](../particiones-fijas/) o [Hashing consistente](../hashing-consistente/) reparte la carga de forma más pareja con menos maquinaria.
- Tus claves crecen de forma monotónica (marcas de tiempo, números de secuencia) y no puedes rediseñarlas. Cada escritura va al último rango, y dividir solo mueve el punto caliente a un nuevo último rango.
- No tienes un almacén fuertemente consistente para la tabla de rangos. Las divisiones concurrentes y sin coordinar corrompen el enrutamiento.
- El conjunto de datos cabe con holgura en un solo primario. Un solo nodo con un índice ordenado te da recorridos por rango sin particionar en absoluto.
- Necesitas una distribución pareja de las escrituras para un flujo de eventos con muchos anexados, y el orden en todo el flujo no importa.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los recorridos por rango tocan solo los rangos que se traslapan con la consulta | La ubicación ordenada concentra la carga: las claves secuenciales crean puntos calientes |
| La distribución se adapta a los datos mediante divisiones y fusiones | Las divisiones, las fusiones y los movimientos necesitan un coordinador y actualizaciones cuidadosas de los metadatos |
| Las particiones se mantienen lo bastante pequeñas para moverlas y recuperarlas rápido | El enrutamiento necesita una tabla ordenada y búsqueda binaria, y los clientes deben manejar tablas desactualizadas |
| Los registros relacionados quedan ubicados juntos por prefijo de clave | El buen rendimiento depende mucho del diseño de las claves |
| La división puede empezar antes de que existan datos, dividiendo de antemano en límites conocidos | La carga inicial sobre una tabla vacía pega en un solo rango a menos que la dividas de antemano |

La tensión central está entre la localidad y el balance. Mantener juntas las claves vecinas es lo que hace rápidos los recorridos, y también es lo que hace que un vecindario ocupado sobrecargue un nodo. El particionamiento por hash tiene el perfil opuesto. Resuelves la tensión sobre todo con el diseño de las claves (pon primero un componente de alta cardinalidad y con acceso parejo, y en segundo lugar el componente ordenable) y con divisiones basadas en la carga, y aceptas que una sola clave de verdad caliente no puede dividirse en absoluto.

## Notas de implementación

- **Compara bytes, no cadenas según la configuración regional.** Los sistemas reales ordenan las claves como arreglos de bytes sin signo. En TypeScript, guarda las claves como `Uint8Array` y compáralas byte por byte si pueden contener datos no ASCII o binarios; nunca uses `localeCompare` para enrutar.
- **Divide de antemano para las cargas masivas.** Si conoces los límites (cubetas de ID de cliente, IDs de inquilino), crea los rangos antes de cargar para que las primeras horas no martillen un solo nodo.
- **Divide por carga además de por tamaño.** Un rango pequeño todavía puede ser el más ocupado. Rastrea las consultas por segundo por rango y divide los rangos calientes en una clave que balancee la carga, no los bytes.
- **Evita las claves iniciales monotónicas.** Antepón a las claves ordenadas por tiempo una cubeta o un ID de entidad, o acepta un camino de escritura dedicado para la cola. Tanto la documentación de Bigtable como la de HBase advierten sobre las claves de fila que empiezan con una marca de tiempo.
- **Haz que las divisiones solo toquen metadatos.** Primero divide en su lugar y luego mueve una mitad por separado. Esto mantiene la parte cara (copiar datos) desacoplada del cambio de enrutamiento.
- **Usa revisiones de versión en el enrutamiento.** Los dueños deben rechazar las claves fuera de sus rangos actuales y devolver la versión más nueva de la tabla para que los clientes refresquen.
- **Protege la propiedad con arrendamientos.** Los sistemas comúnmente le dan a cada rango un titular de arrendamiento para que solo una réplica a la vez atienda lecturas consistentes de él; consulta [Arrendamiento](../arrendamiento/).
- **Prueba los límites.** La mayoría de los errores viven en los bordes de los rangos: la clave de división exacta, la clave de inicio vacía y el final sin límite.

## Usos conocidos

- Google Bigtable particiona cada tabla en tablets por rango de clave de fila y divide las tablets a medida que crecen.
- Apache HBase, modelado a partir de Bigtable, guarda las tablas como regions con claves de fila de inicio y de fin, divide las regions de forma automática y admite la división de antemano.
- CockroachDB divide su espacio de claves ordenado en ranges, los divide por tamaño y carga, y los encuentra mediante meta ranges.
- Google Spanner fragmenta los datos en splits por rango de claves que mueve entre servidores para balancear la carga.
- MongoDB admite el sharding por rangos, donde los chunks cubren rangos contiguos de la clave de shard, además del sharding por hash.
- YugabyteDB y TiDB (las regions de TiKV) también particionan por rango de claves.

## Patrones relacionados

- [Particiones fijas](../particiones-fijas/): alternativa basada en hash con un número fijo de particiones; mejor reparto, sin recorridos por rango eficientes.
- [Hashing consistente](../hashing-consistente/): otro esquema de ubicación basado en hash, calculado a partir de la membresía en lugar de una tabla de rangos.
- [Líder y seguidores](../líder-y-seguidores/): cada rango es normalmente un grupo replicado con un líder.
- [Registro replicado](../registro-replicado/): cómo se mantienen consistentes las réplicas de los rangos y los metadatos de los rangos.
- [Arrendamiento](../arrendamiento/): los titulares de arrendamiento de los rangos atienden lecturas sin una ronda de consenso.
- [Latido](../latido/): permite que el coordinador note a los dueños que fallaron y reasigne sus rangos.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, «Key-Range Partitions», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/key-range-partitions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 6, «Partitioning». <https://dataintensive.net/>
- Fay Chang y colegas, «Bigtable: A Distributed Storage System for Structured Data», OSDI 2006. <https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- James C. Corbett y colegas, «Spanner: Google's Globally-Distributed Database», OSDI 2012. <https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Cockroach Labs, «Distribution Layer», documentación de CockroachDB. <https://www.cockroachlabs.com/docs/stable/architecture/distribution-layer>
- Wikipedia, «Partition (database)». <https://en.wikipedia.org/wiki/Partition_(database)>
