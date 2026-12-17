---
title: Tabla temporal
slug: tabla-temporal
category: data
kind: pattern
summary: Deja que la base de datos conserve cada versión pasada de cada fila con el periodo en que estuvo vigente, para que puedas consultar la tabla tal como era en cualquier momento.
aliases:
  - Tabla versionada por el sistema
  - Tabla de historial
  - Tabla de tiempo de transacción
  - Temporal Table
  - System-Versioned Table
  - History Table
  - Transaction-Time Table
tags:
  - databases
  - auditing
  - history
  - sql
related:
  - datos-bitemporales
  - borrado-lógico
  - pista-de-auditoría
  - dimensión-de-cambio-lento
  - fuente-de-eventos
  - captura-de-datos-de-cambios
  - valor-versionado
---
# Tabla temporal

## Resumen

Una tabla temporal empareja cada fila con un periodo que dice cuándo esa versión de la fila fue la vigente en la base de datos. Cuando una fila se actualiza o se borra, la versión antigua no se pierde; pasa al historial con su periodo cerrado. Luego puedes preguntarle a la tabla qué contenía en cualquier instante pasado, o cómo cambió una fila a lo largo de un intervalo, con SQL ordinario. El estándar SQL:2011 llama a esto una tabla versionada por el sistema, y varias bases de datos importantes la admiten de forma nativa.

## También conocido como

Tabla versionada por el sistema (system-versioned table), tabla de historial (history table), tabla de tiempo de transacción (transaction-time table). En la literatura de investigación el periodo se llama [tiempo de transacción](https://en.wikipedia.org/wiki/Transaction_time): el tiempo durante el cual un hecho estuvo guardado en la base de datos.

## Intención

Conservar un historial completo y resistente a manipulaciones de cada cambio a una tabla, mantenido por la propia base de datos, y hacer que ese historial se pueda consultar con el mismo lenguaje y las mismas herramientas que los datos actuales.

## Problema

Una tienda en línea guarda los precios de los productos en una tabla `product_prices` con una fila por producto. El equipo de comercialización actualiza los precios varias veces a la semana. Una clienta disputa un cargo: dice que la página de pago mostraba 49 $, pero le cobraron 59 $. La línea del pedido guarda el importe cobrado, así que puedes ver 59 $, pero nada registra qué decía el catálogo, ni cuándo lo decía. ¿Cambió el precio entre el momento en que añadió el artículo a su carrito y el momento en que pagó? La fila actual solo conoce el precio de hoy.

El equipo añade una columna `updated_at`. Eso te dice que el precio cambió recientemente, pero no desde qué valor. Después alguien añade un trigger `AFTER UPDATE` que escribe en una tabla `price_audit` hecha a mano. Funciona hasta que una migración añade una columna a la tabla principal y nadie actualiza el trigger, o una importación masiva desactiva los triggers por velocidad, y la auditoría tiene huecos en silencio. Seis meses después, finanzas pide «cada precio que estaba vigente el Black Friday a las 10:00», y la consulta contra la tabla de auditoría es una maraña de autouniones en la que nadie confía.

El problema de fondo es que una tabla ordinaria es una instantánea del presente. Cada actualización destruye información, y la historia tiene que reconstruirse con código que cada equipo escribe, un poco distinto y un poco mal.

## Contexto y fuerzas

- **Las actualizaciones sobrescriben.** Un `UPDATE` simple descarta el valor anterior; cualquier historia debe capturarse en el mismo momento, de forma atómica.
- **La historia debe ser fiable.** Para las auditorías y las disputas, el código de aplicación que puede olvidar u omitir escribir la historia es una base débil.
- **Las consultas deben seguir siendo simples.** Las preguntas «a fecha de» deberían ser una cláusula, no una unión hecha a mano sobre columnas de intervalos.
- **El almacenamiento crece.** Las filas que se actualizan con frecuencia producen muchas versiones; necesitas una estrategia de retención.
- **El esquema evoluciona.** Añadir o cambiar columnas debe mantener consistente la historia.
- **No todo el tiempo es igual.** El momento en que se registró un cambio a menudo es distinto del momento en que tuvo efecto en el negocio. Una tabla temporal captura solo el primero.

## Solución

Añade dos columnas de marca de tiempo que señalen el inicio y el fin del periodo de cada versión de fila, y deja que la base de datos las mantenga. La versión actual tiene un fin abierto (un valor máximo en un futuro lejano). En un `UPDATE`, la base de datos cierra el periodo de la versión antigua en el tiempo de la transacción e inserta la versión nueva con un periodo que empieza entonces. En un `DELETE`, cierra el periodo y no inserta nada. Las versiones antiguas viven en una tabla de historial, ya sea una tabla separada que gestiona la base de datos o la misma tabla, según el producto.

Las consultas ganan una cláusula `FOR SYSTEM_TIME`:

- `AS OF t` devuelve las filas como eran en el instante `t`.
- `FROM t1 TO t2` y `BETWEEN t1 AND t2` devuelven cada versión que estuvo vigente en algún punto del intervalo.
- `CONTAINED IN (t1, t2)` (en SQL Server) devuelve las versiones que se abrieron y se cerraron dentro del intervalo.
- Sin la cláusula, la consulta ve solo las filas actuales, así que el código existente sigue funcionando.

Los participantes son:

- **Tabla actual**: las filas que son verdad en la base de datos ahora, con periodos de fin abierto.
- **Tabla de historial**: las versiones de fila cerradas, de solo anexión desde el punto de vista de la aplicación.
- **Columnas de periodo**: las marcas de tiempo de inicio y fin, generadas por la base de datos y que las aplicaciones no pueden escribir.
- **Cláusula de consulta temporal**: la sintaxis de SQL que selecciona las versiones por tiempo.

Como la base de datos asigna el periodo a partir de su propio reloj de transacciones, el código de aplicación no puede antedatar ni falsificar la historia. Esa es la fortaleza del patrón, y también su límite. Una tabla temporal registra cuándo la base de datos se enteró de algo, no cuándo era verdad en el mundo. Cuando esos difieren, y necesitas ambos, necesitas [Datos bitemporales](../datos-bitemporales/). En los almacenes de datos, el primo analítico de este patrón es la [Dimensión de cambio lento](../dimensión-de-cambio-lento/) de tipo 2, que conserva versiones de las filas de dimensión con fechas efectivas elegidas por el proceso de carga.

## Estructura

```mermaid
flowchart LR
    App[Application] -->|INSERT / UPDATE / DELETE| Cur[(product_prices<br/>current rows)]
    Cur -->|old version moved on update or delete| Hist[(product_prices_history<br/>closed versions)]
    Q[Temporal query<br/>FOR SYSTEM_TIME AS OF t] --> Cur
    Q --> Hist
```

La aplicación escribe en la tabla actual exactamente como antes. El motor de la base de datos, dentro de la misma transacción, mueve al historial las versiones reemplazadas con sus periodos cerrados. Una consulta temporal lee ambas tablas, selecciona cada versión de fila cuyo periodo contiene el instante pedido y devuelve un solo resultado como si la tabla se hubiera congelado en ese momento.

## Ejemplo

Aquí está la tabla de precios en sintaxis de SQL Server. MariaDB e IBM Db2 usan una sintaxis de SQL:2011 muy parecida.

```sql
CREATE TABLE dbo.ProductPrice (
  ProductId   int         NOT NULL PRIMARY KEY,
  PriceCents  int         NOT NULL,
  Currency    char(3)     NOT NULL,
  ChangedBy   nvarchar(100) NOT NULL,
  SysStart    datetime2   GENERATED ALWAYS AS ROW START NOT NULL,
  SysEnd      datetime2   GENERATED ALWAYS AS ROW END   NOT NULL,
  PERIOD FOR SYSTEM_TIME (SysStart, SysEnd)
)
WITH (SYSTEM_VERSIONING = ON (HISTORY_TABLE = dbo.ProductPriceHistory));
```

El código de aplicación que cambia los precios no menciona para nada la historia. El código que investiga las disputas usa consultas temporales.

```typescript
interface Db {
  query<T>(sql: string, params: Record<string, unknown>): Promise<T[]>;
}

interface PriceVersion {
  productId: number;
  priceCents: number;
  currency: string;
  changedBy: string;
  sysStart: Date;
  sysEnd: Date;
}

const SELECT_PRICE = `
  SELECT ProductId AS productId, PriceCents AS priceCents, Currency AS currency,
         ChangedBy AS changedBy, SysStart AS sysStart, SysEnd AS sysEnd
  FROM dbo.ProductPrice`;

export class PriceCatalog {
  constructor(private readonly db: Db) {}

  async setPrice(productId: number, priceCents: number, currency: string, changedBy: string): Promise<void> {
    if (!Number.isInteger(priceCents) || priceCents < 0) throw new Error("Invalid price");
    await this.db.query(
      `UPDATE dbo.ProductPrice SET PriceCents = @priceCents, Currency = @currency, ChangedBy = @changedBy
       WHERE ProductId = @productId`,
      { productId, priceCents, currency, changedBy },
    );
  }

  /** The price the catalog held at an exact instant (database time, UTC). */
  async priceAsOf(productId: number, at: Date): Promise<PriceVersion | undefined> {
    const rows = await this.db.query<PriceVersion>(
      `${SELECT_PRICE} FOR SYSTEM_TIME AS OF @at WHERE ProductId = @productId`,
      { productId, at },
    );
    return rows[0];
  }

  /** Every version that was current at some point in [from, to). */
  async priceChangesBetween(productId: number, from: Date, to: Date): Promise<PriceVersion[]> {
    return this.db.query<PriceVersion>(
      `${SELECT_PRICE} FOR SYSTEM_TIME FROM @from TO @to
       WHERE ProductId = @productId ORDER BY SysStart`,
      { productId, from, to },
    );
  }
}
```

Una herramienta de soporte ahora puede responder la disputa directamente.

```typescript
interface DisputeFinding {
  priceAtCartAdd?: number;
  priceAtPayment?: number;
  changes: { priceCents: number; from: Date; by: string }[];
}

export async function investigatePriceDispute(
  catalog: PriceCatalog,
  productId: number,
  addedToCartAt: Date,
  paidAt: Date,
): Promise<DisputeFinding> {
  const [atAdd, atPay, changes] = await Promise.all([
    catalog.priceAsOf(productId, addedToCartAt),
    catalog.priceAsOf(productId, paidAt),
    catalog.priceChangesBetween(productId, addedToCartAt, paidAt),
  ]);
  return {
    priceAtCartAdd: atAdd?.priceCents,
    priceAtPayment: atPay?.priceCents,
    changes: changes.map((v) => ({ priceCents: v.priceCents, from: v.sysStart, by: v.changedBy })),
  };
}
```

Si el hallazgo muestra 49 $ en el momento del carrito y 59 $ en el pago, con un cambio de alguien de comercialización en medio, la disputa queda explicada y la tienda puede decidir si respeta el precio del carrito. Fíjate en que las marcas de tiempo son tiempo de la base de datos en Tiempo Universal Coordinado (UTC): SQL Server registra las columnas de periodo en UTC, así que convierte las horas locales que ven las personas usuarias antes de consultar.

## Cuándo usarlo

- Necesitas responder «¿qué decía esta fila en el tiempo t?» para auditorías, disputas o depuración.
- Las regulaciones o los controles internos exigen un registro inmutable de los cambios a los datos maestros como los precios, los límites, los permisos o las tarifas.
- Quieres recuperarte de las malas actualizaciones leyendo la versión anterior, sin restaurar una copia de seguridad.
- Tu base de datos admite el versionado por el sistema de forma nativa, así que la historia se mantiene en el motor en lugar de con triggers que escribes tú.
- Los cambios tienen efecto cuando se registran, así que el tiempo de transacción es el único tiempo que importa.

## Cuándo no usarlo

- Los cambios de negocio a menudo tienen efecto en un momento distinto de cuando se registran, por ejemplo, un cambio de salario capturado hoy pero efectivo desde el mes pasado. También necesitas el tiempo de validez; consulta [Datos bitemporales](../datos-bitemporales/).
- Solo necesitas esconder las filas borradas y quizá restaurarlas. El [Borrado lógico](../borrado-lógico/) es más simple.
- Necesitas saber por qué ocurrió un cambio y como evento de negocio, no solo las imágenes de la fila antes y después. Considera la [Fuente de eventos](../fuente-de-eventos/) o una [Pista de auditoría](../pista-de-auditoría/) con la intención.
- La tabla tiene muchísimas escrituras (contadores, estado de sesión), así que la historia empequeñecería los datos actuales con poco valor analítico.
- La historia debe fluir a otros sistemas en tiempo real. La [Captura de datos de cambios](../captura-de-datos-de-cambios/) publica los cambios; una tabla temporal solo los guarda.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La historia está completa y el motor la mantiene de forma atómica | Registra solo el tiempo de transacción, no cuándo los hechos eran verdad en el negocio |
| Las consultas «a fecha de» son una cláusula estándar | El almacenamiento crece con la frecuencia de actualización; necesita una política de retención |
| Las aplicaciones no pueden falsificar ni antedatar los periodos | Los cambios de esquema en las tablas versionadas tienen restricciones específicas de cada producto |
| Las consultas existentes siguen funcionando sin cambios | El soporte varía: nativo en SQL Server, MariaDB y Db2, ausente del núcleo de PostgreSQL |
| Simplifica la recuperación de las actualizaciones erróneas | Las filas registran los valores cambiados, no la intención ni la razón de negocio |

La tensión central está entre una historia automática y fiable y una historia expresiva. Como la base de datos es dueña del reloj, nadie puede reescribir el registro, que es exactamente lo que quieren quienes auditan. Pero esa misma regla significa que no puedes decir «este precio en realidad era válido desde el lunes» cuando lo capturas el miércoles. Si tu dominio solo se preocupa por cuándo el sistema sabía algo, una tabla temporal es historia casi gratis. Si se preocupa por cuándo las cosas eran verdad en el mundo, una tabla temporal es la mitad de la respuesta.

## Notas de implementación

- **Guarda quién lo cambió.** El periodo dice cuándo, no quién. Añade una columna `ChangedBy` o similar que la aplicación siempre asigne, para que las versiones del historial lleven al actor.
- **Planifica la retención.** SQL Server admite un periodo de retención del historial, y MariaDB admite particionar el historial por tiempo. Decide cuánto tiempo se conserva la historia antes de que la tabla crezca demasiado.
- **Indexa la tabla de historial.** Las consultas temporales filtran por las columnas de periodo y la clave; un índice agrupado sobre `(SysEnd, SysStart)` o sobre la clave más el periodo es lo típico.
- **Cuidado con el tiempo de transacción.** El inicio del periodo es la hora de inicio de la transacción en muchos motores, así que varias actualizaciones dentro de una transacción larga pueden compartir una marca de tiempo y algunas versiones intermedias pueden no aparecer como filas de historial separadas.
- **Cambios de esquema.** Algunos motores requieren desactivar el versionado por el sistema, alterar ambas tablas y volver a activarlo. Escríbelo como script en tus migraciones (consulta [Migraciones de base de datos versionadas](../migraciones-de-base-de-datos-versionadas/)) y pruébalo.
- **Sin soporte nativo.** En PostgreSQL, una tabla de historial basada en triggers o una extensión como `temporal_tables` da un efecto parecido, aunque el código de aplicación o las personas usuarias con privilegios pueden saltársela.
- **Recuperación barata a un punto en el tiempo.** Ante una actualización masiva equivocada, una consulta `AS OF` justo antes del error te da las filas que hay que restaurar.

## Usos conocidos

- Microsoft SQL Server (2016 y posteriores) y Azure SQL Database admiten tablas temporales versionadas por el sistema.
- MariaDB (10.3 y posteriores) admite tablas versionadas por el sistema, incluido el particionado del historial.
- IBM Db2 (versión 10 y posteriores) admite tablas temporales de periodo de sistema, así como tablas de periodo de aplicación y bitemporales.
- Time Travel de Snowflake te permite consultar una tabla `AT` o `BEFORE` un punto pasado en el tiempo dentro de una ventana de retención, un mecanismo relacionado a nivel de almacenamiento.

## Patrones relacionados

- [Datos bitemporales](../datos-bitemporales/): añade el tiempo de validez, para que puedas separar cuándo algo era verdad de cuándo se registró.
- [Borrado lógico](../borrado-lógico/): registra solo si una fila está borrada, no cómo cambió.
- [Pista de auditoría](../pista-de-auditoría/): registra las acciones y los actores, a menudo a nivel de negocio; una tabla temporal registra imágenes de filas.
- [Dimensión de cambio lento](../dimensión-de-cambio-lento/): las dimensiones de tipo 2 conservan versiones de filas con fechas efectivas en los almacenes de datos.
- [Fuente de eventos](../fuente-de-eventos/): guarda los cambios como eventos de dominio y deriva el estado, en lugar de guardar el estado y derivar los cambios.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): transmite los cambios de filas a otros sistemas en lugar de conservarlos en su lugar.
- [Valor versionado](../valor-versionado/): la misma idea a la escala de una sola clave en un almacén distribuido.

## Referencias y lecturas adicionales

- Richard T. Snodgrass, *Developing Time-Oriented Database Applications in SQL*, Morgan Kaufmann, 2000. El autor puso el libro a disposición como PDF gratuito. <https://www2.cs.arizona.edu/~rts/tdbbook.pdf>
- Krishna Kulkarni y Jan-Eike Michels, «Temporal features in SQL:2011», *ACM SIGMOD Record*, volumen 41, número 3, 2012. <https://doi.org/10.1145/2380776.2380786>
- Microsoft, «Temporal tables», documentación de SQL Server. <https://learn.microsoft.com/en-us/sql/relational-databases/tables/temporal-tables>
- Microsoft, «Temporal table usage scenarios», documentación de SQL Server. <https://learn.microsoft.com/en-us/sql/relational-databases/tables/temporal-table-usage-scenarios>
- Documentación de MariaDB, «System-Versioned Tables». <https://mariadb.com/kb/en/system-versioned-tables/>
- Tom Johnston y Randall Weis, *Managing Time in Relational Databases: How to Design, Update and Query Temporal Data*, Morgan Kaufmann, 2010.
- Martin Fowler, «Temporal Patterns», martinfowler.com. <https://martinfowler.com/eaaDev/timeNarrative.html>
- Wikipedia, «Temporal database». <https://en.wikipedia.org/wiki/Temporal_database>
- Wikipedia, «SQL:2011». <https://en.wikipedia.org/wiki/SQL:2011>
