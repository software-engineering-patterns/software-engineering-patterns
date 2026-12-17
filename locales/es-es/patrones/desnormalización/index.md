---
title: Desnormalización
slug: desnormalización
category: data
kind: pattern
summary: Guarda a propósito copias redundantes o agregados precalculados de los datos para que las lecturas importantes eviten uniones y cálculos costosos.
aliases:
  - Esquema desnormalizado
  - Denormalization
  - Denormalized schema
tags:
  - data-modeling
  - performance
  - databases
  - read-optimization
related:
  - vista-materializada
  - tabla-de-índices
  - diseño-de-tabla-única
  - esquema-de-estrella
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - captura-de-datos-de-cambios
  - caché-de-lectura-directa
  - base-de-datos-ocupada
---
# Desnormalización

## Resumen

La desnormalización agrega redundancia a un esquema a propósito: copiar una columna en otra tabla, guardar un total precalculado o incrustar registros relacionados dentro de un documento. Las lecturas que importan se vuelven más baratas porque ya no unen ni agregan en el momento de la consulta. A cambio, cada escritura debe mantener sincronizadas las copias, y un error o una falla parcial puede dejarlas en desacuerdo.

## También conocido como

Esquema desnormalizado (denormalized schema). En las bases de datos de documentos y de columnas anchas la misma idea suele llamarse incrustación o modelado orientado a las consultas, y en la analítica viene integrada en los modelos dimensionales como el esquema de estrella.

## Intención

Darles forma a los datos guardados alrededor de las lecturas que necesitan ser rápidas, cambiando almacenamiento extra y escrituras más complejas por menos uniones, menos viajes de ida y vuelta y agregados más baratos, mientras se mantiene una fuente de verdad claramente identificada para cada valor redundante.

## Problema

Una tienda en línea guarda los pedidos en un esquema relacional bien [normalizado](https://en.wikipedia.org/wiki/Database_normalization): `customers`, `orders`, `order_lines`, `products`, `shipments`. Cada hecho vive exactamente en un lugar. Eso es excelente para la corrección, y estaba bien en el lanzamiento.

Dos años después, la página «Mis pedidos» es la más visitada después de la página de inicio. Muestra cada pedido con el nombre visible del cliente, el número de artículos, el total del pedido y el estado del envío más reciente. Producir una página de 20 pedidos requiere unir cinco tablas, sumar los montos de las líneas y elegir el envío más reciente por pedido con una función de ventana. En el pico, esa consulta se ejecuta miles de veces por segundo y tarda 80 ms en el percentil 99. El tablero de administración hace la misma agregación para «pedidos de más de $500 esta semana», recorriendo millones de líneas.

Los índices ayudan, y luego dejan de ayudar: el costo está en la agregación y en las uniones, no en encontrar filas. Una caché frente a la página ayuda en las visitas repetidas y no hace nada por la primera vista después de que cambia un pedido, que es exactamente cuando la clientela mira. El esquema está optimizado para escribir los hechos una vez; la carga de trabajo está dominada por leer las mismas combinaciones de hechos una y otra vez.

## Contexto y fuerzas

- **Las lecturas y las escrituras tienen formas muy distintas.** Un puñado de escrituras por pedido, cientos de lecturas.
- **Las uniones y los agregados cuestan tiempo real a escala**, y el costo crece con el volumen de datos.
- **La corrección depende de que las copias coincidan.** Si `orders.total_cents` no coincide con la suma de sus líneas, la clientela ve totales equivocados.
- **Parte de la redundancia en realidad es historia.** El precio en una línea de pedido no debería cambiar cuando el precio del producto cambie después; esa copia es una instantánea, no una caché.
- **Algunos almacenes no pueden unir en absoluto.** Muchas bases de datos de clave-valor, de documentos y de columnas anchas hacen de la desnormalización lo predeterminado en lugar de una optimización.
- **Cada copia necesita un dueño.** Sin una fuente de verdad clara y un camino de actualización, los datos redundantes se desvían.

## Solución

Identifica las lecturas que importan, y guarda los datos que esas lecturas necesitan en la forma en que los necesitan, aunque eso duplique datos guardados en otro lado. Luego haz que el camino de escritura, dentro de la misma transacción cuando sea posible, sea responsable de mantener correctos los duplicados.

Formas comunes de desnormalización:

- **Atributos copiados.** Guarda `customer_display_name` en `orders` para que la lista de pedidos no una `customers`.
- **Agregados precalculados.** Guarda `item_count` y `total_cents` en `orders`, mantenidos a medida que cambian las líneas.
- **Columnas del estado más reciente.** Guarda `latest_shipment_status` en `orders` en lugar de buscar el envío más nuevo en el momento de la lectura.
- **Incrustación.** En un almacén de documentos, pon las líneas del pedido dentro del documento del pedido.
- **Tablas preunidas.** Aplana las dimensiones dentro de las tablas de hechos para la analítica, como hace de forma disciplinada un [Esquema de estrella](../esquema-de-estrella/).

Los participantes son:

- **Fuente de verdad**: la tabla o columna normalizada dueña de cada hecho.
- **Copia redundante**: la columna desnormalizada, el agregado o el registro incrustado.
- **Camino de mantenimiento**: el código, el trigger o el pipeline que actualiza las copias cuando cambia la fuente.
- **Reconciliador**: una revisión periódica que detecta y repara las desviaciones.

Sé preciso sobre lo que estás haciendo, porque varias entradas del catálogo están cerca. Una [Vista materializada](../vista-materializada/) son datos desnormalizados guardados en una estructura separada que la base de datos o un pipeline mantiene por ti, y puede reconstruirse a partir de la fuente en cualquier momento. Una [Tabla de índices](../tabla-de-índices/) duplica datos para admitir una clave de búsqueda distinta. El [Diseño de tabla única](../diseño-de-tabla-única/) es una estrategia de desnormalización extrema y específica de NoSQL. La desnormalización, en esta entrada, es la técnica general de poner redundancia en tu esquema principal y mantenerla tú.

## Estructura

```mermaid
flowchart LR
    W[Write: add order line] --> TX{{Single transaction}}
    TX --> L[(order_lines: source of truth)]
    TX --> O[(orders: item_count, total_cents copies)]
    R[Read: My orders page] --> O
    REC[Nightly reconciler] -. compares .-> L
    REC -. repairs .-> O
```

El camino de escritura actualiza la fuente de verdad y las columnas redundantes juntas. La lectura caliente toca solo la tabla `orders`. Un reconciliador recalcula de forma independiente los agregados a partir de la fuente y repara cualquier fila que se haya desviado, lo que convierte la corrupción silenciosa en una métrica.

## Ejemplo

Este repositorio mantiene tres tipos de redundancia en `orders`: los agregados de las líneas, el estado del envío más reciente y el nombre visible del cliente. Cada cambio ocurre dentro de una transacción junto con la fila de origen.

```typescript
interface Tx {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  execute(sql: string, params: unknown[]): Promise<number>; // returns affected row count
}

interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

export interface OrderSummary {
  orderId: string;
  placedAt: string;
  customerDisplayName: string;
  itemCount: number;
  totalCents: number;
  latestShipmentStatus: "pending" | "shipped" | "delivered" | "returned";
}

export class OrderRepository {
  constructor(private readonly db: Database) {}

  // Hot read: one table, one index, no joins or aggregates.
  listForCustomer(customerId: string, limit = 20): Promise<OrderSummary[]> {
    return this.db.query<OrderSummary>(
      `SELECT id AS "orderId", placed_at AS "placedAt",
              customer_display_name AS "customerDisplayName",
              item_count AS "itemCount", total_cents AS "totalCents",
              latest_shipment_status AS "latestShipmentStatus"
         FROM orders WHERE customer_id = $1
        ORDER BY placed_at DESC LIMIT $2`,
      [customerId, limit],
    );
  }

  addLine(orderId: string, sku: string, quantity: number, unitPriceCents: number): Promise<void> {
    return this.db.transaction(async (tx) => {
      // unit_price_cents is a snapshot of the price at purchase time, not a cache of products.price.
      await tx.execute(
        `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)`,
        [orderId, sku, quantity, unitPriceCents],
      );
      const updated = await tx.execute(
        `UPDATE orders
            SET item_count = item_count + $2,
                total_cents = total_cents + $3
          WHERE id = $1 AND status = 'open'`,
        [orderId, quantity, quantity * unitPriceCents],
      );
      if (updated !== 1) throw new Error(`Order ${orderId} is not open`);
    });
  }

  recordShipmentEvent(orderId: string, status: OrderSummary["latestShipmentStatus"], at: Date): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        `INSERT INTO shipment_events (order_id, status, occurred_at) VALUES ($1, $2, $3)`,
        [orderId, status, at],
      );
      // Only move forward in time, so late-arriving events cannot regress the copy.
      await tx.execute(
        `UPDATE orders SET latest_shipment_status = $2, latest_shipment_at = $3
          WHERE id = $1 AND (latest_shipment_at IS NULL OR latest_shipment_at < $3)`,
        [orderId, status, at],
      );
    });
  }

  renameCustomer(customerId: string, displayName: string): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx.execute(`UPDATE customers SET display_name = $2 WHERE id = $1`, [customerId, displayName]);
      await tx.execute(`UPDATE orders SET customer_display_name = $2 WHERE customer_id = $1`, [customerId, displayName]);
    });
  }
}
```

El reconciliador recalcula los agregados a partir de la fuente de verdad y corrige las desviaciones. Ejecútalo cada noche, y alerta cuando encuentre algo, porque una desviación significa que un camino de escritura está roto.

```typescript
export async function reconcileOrderTotals(db: Database, since: Date): Promise<number> {
  const drifted = await db.query<{ id: string }>(
    `SELECT o.id
       FROM orders o
       LEFT JOIN (SELECT order_id, SUM(quantity) AS qty, SUM(quantity * unit_price_cents) AS total
                    FROM order_lines GROUP BY order_id) l ON l.order_id = o.id
      WHERE o.placed_at >= $1
        AND (o.item_count <> COALESCE(l.qty, 0) OR o.total_cents <> COALESCE(l.total, 0))`,
    [since],
  );
  for (const { id } of drifted) {
    await db.transaction((tx) =>
      tx.execute(
        `UPDATE orders o
            SET item_count = COALESCE((SELECT SUM(quantity) FROM order_lines WHERE order_id = o.id), 0),
                total_cents = COALESCE((SELECT SUM(quantity * unit_price_cents) FROM order_lines WHERE order_id = o.id), 0)
          WHERE o.id = $1`,
        [id],
      ),
    );
  }
  return drifted.length; // export as a metric; anything above zero deserves a look
}
```

Fíjate en los tres sabores distintos. `unit_price_cents` en realidad no es desnormalización: registra un hecho histórico y nunca debería actualizarse. `total_cents` es un agregado derivado que siempre debe igualar a las líneas. `customer_display_name` es un atributo copiado, y `renameCustomer` muestra su costo: un cambio de nombre reescribe cada pedido que el cliente haya hecho. Para un cliente con 3,000 pedidos eso es aceptable; para un valor compartido por millones de filas no lo sería, y deberías conservar la unión o mover la copia a un camino asíncrono.

## Cuándo usarlo

- Un número pequeño de caminos de lectura domina la carga de trabajo, y el perfilado muestra que el costo está en las uniones o los agregados.
- Los datos copiados cambian poco en relación con con qué frecuencia se leen, como los nombres visibles, las etiquetas de categorías o los totales de los pedidos cerrados.
- Tu base de datos no puede unir los datos que necesitas (almacenes de clave-valor, de documentos o de columnas anchas), así que modelas alrededor de los patrones de acceso desde el principio.
- Construyes tablas de analítica o de informes donde la velocidad de lectura y la simplicidad de las consultas importan más que la eficiencia de escritura.
- Puedes mantener la fuente y sus copias en una sola transacción, o puedes tolerar un retraso corto y tienes un camino de propagación confiable.

## Cuándo no usarlo

- No has medido un problema de lectura. Los esquemas normalizados con buenos índices llegan muy lejos; empieza ahí.
- El valor copiado cambia seguido y está copiado en muchas filas, así que cada cambio se abre en abanico en una actualización costosa.
- Los requisitos de corrección son estrictos y no puedes actualizar la fuente y las copias de forma atómica ni reconciliarlas de forma confiable.
- Una [Vista materializada](../vista-materializada/) o una [Caché de lectura directa](../caché-de-lectura-directa/) darían la misma velocidad de lectura sin cambiar el esquema principal.
- Muchos equipos o servicios escriben en las mismas tablas. Cada escritor debe conocer cada copia, lo que rara vez sobrevive al contacto con la realidad.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las lecturas calientes evitan las uniones y los agregados, a menudo por un orden de magnitud | Cada camino de escritura debe actualizar las copias, y es fácil olvidar una |
| Las consultas se vuelven más simples y más fáciles de indexar | Las copias pueden desviarse, produciendo datos que se contradicen |
| Funciona en almacenes que no admiten uniones | Almacenamiento extra y filas más anchas |
| Los agregados están disponibles en el momento de la lectura sin recorrer nada | Las actualizaciones de valores copiados ampliamente se abren en abanico sobre muchas filas |
| Las columnas de instantánea capturan la historia que el modelo normalizado perdería | Los cambios de esquema tocan más lugares, y el modelo es más difícil de entender para quienes llegan nuevos |

La tensión central está entre la [integridad referencial](https://en.wikipedia.org/wiki/Referential_integrity) por construcción y el rendimiento de lectura por diseño. Un esquema normalizado hace imposible la inconsistencia porque cada hecho se guarda una vez. Un esquema desnormalizado hace baratas ciertas lecturas guardando los hechos varias veces, y hace posible la inconsistencia. Desnormaliza de forma acotada, para caminos calientes medidos, mantén obvia la fuente de verdad de cada copia, actualiza las copias en la misma transacción donde puedas y reconcilia lo que no puedas.

## Notas de implementación

- **Nombra la fuente de verdad de cada copia**, en los comentarios del esquema o en un documento de diseño. Si dos columnas pueden ser «el» valor, obtendrás dos respuestas.
- **Prefiere el mantenimiento en la misma transacción.** Es la única forma de mantener las copias exactamente correctas. Los triggers de la base de datos pueden hacerlo, a costa de esconder la lógica de las personas desarrolladoras de la aplicación.
- **Usa propagación asíncrona para los abanicos amplios.** Para las copias entre servicios o con muchas filas, propaga con [Captura de datos de cambios](../captura-de-datos-de-cambios/) o eventos de dominio y acepta un retraso corto.
- **Separa las instantáneas de las cachés.** Un precio pagado o una dirección a la que se envió deberían congelarse; un nombre visible probablemente debería seguir a la fuente. Anota cuál es cuál.
- **Protégete contra las actualizaciones fuera de orden** con marcas de tiempo o versiones, como hace `recordShipmentEvent`.
- **Reconcilia y alerta.** Un proceso programado que recalcula las copias a partir de la fuente es un seguro barato y atrapa los errores que las pruebas no ven.
- **Prueba los caminos de escritura, no solo las lecturas.** Para cada operación que toca la fuente, comprueba que las copias coincidan después.

## Usos conocidos

- Los almacenes de datos dimensionales desnormalizan los atributos descriptivos dentro de las tablas de dimensiones, siguiendo el enfoque de Ralph Kimball, para que las consultas analíticas necesiten pocas uniones.
- La guía de modelado de datos de Apache Cassandra está dirigida por las consultas: diseñas una tabla por consulta y duplicas los datos entre tablas.
- La documentación de Azure Cosmos DB y de MongoDB recomienda incrustar los datos relacionados en un solo documento cuando se leen juntos y tienen un tamaño acotado.
- Quienes usan Amazon DynamoDB suelen modelar con el [Diseño de tabla única](../diseño-de-tabla-única/), guardando juntos los elementos relacionados bajo claves de partición compartidas.
- Muchas aplicaciones relacionales mantienen cachés de contadores, como el número de comentarios de una publicación; Ruby on Rails lo admite directamente con su opción `counter_cache`.

## Patrones relacionados

- [Vista materializada](../vista-materializada/): datos desnormalizados mantenidos en una estructura separada y reconstruible en lugar de en el esquema principal.
- [Tabla de índices](../tabla-de-índices/): una redundancia específica que admite búsquedas por una clave secundaria.
- [Diseño de tabla única](../diseño-de-tabla-única/): la desnormalización llevada a su extremo lógico en los almacenes de clave-valor y de documentos.
- [Esquema de estrella](../esquema-de-estrella/): desnormalización disciplinada para la analítica.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): separa los modelos de escritura y de lectura, para que el modelo de lectura pueda desnormalizarse libremente.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): propaga de forma asíncrona los cambios de la fuente a las copias desnormalizadas.
- [Caché de lectura directa](../caché-de-lectura-directa/): una alternativa que acelera las lecturas sin cambiar el esquema.
- [Base de datos ocupada](../base-de-datos-ocupada/): el antipatrón al que puede llevar el exceso de cómputo en el momento de la consulta.

## Referencias y lecturas adicionales

- E. F. Codd, «A Relational Model of Data for Large Shared Data Banks», *Communications of the ACM* 13(6), 1970. El origen de la normalización. <https://doi.org/10.1145/362384.362685>
- Ralph Kimball y Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3.ª edición, Wiley, 2013. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 2 trata la normalización, la desnormalización y los modelos de documentos. <https://dataintensive.net/>
- Pramod J. Sadalage y Martin Fowler, *NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*, Addison-Wesley, 2012. <https://martinfowler.com/books/nosql.html>
- Microsoft, «Data modeling in Azure Cosmos DB», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/cosmos-db/modeling-data>
- Documentación de Apache Cassandra, «Introduction» al modelado de datos. <https://cassandra.apache.org/doc/latest/cassandra/developing/data-modeling/intro.html>
- Microsoft, «Materialized View pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Wikipedia, «Denormalization». <https://en.wikipedia.org/wiki/Denormalization>
