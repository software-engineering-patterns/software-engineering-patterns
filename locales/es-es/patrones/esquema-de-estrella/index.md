---
title: Esquema de estrella
slug: esquema-de-estrella
category: data
kind: pattern
summary: Modela los datos analíticos como una tabla de hechos central con mediciones numéricas rodeada de tablas de dimensiones desnormalizadas que las describen, para que las consultas sean uniones simples y agregaciones rápidas.
aliases:
  - Esquema de unión en estrella
  - Modelo dimensional
  - Star Schema
  - Star Join Schema
  - Dimensional Model
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - sql
related:
  - esquema-de-copo-de-nieve
  - dimensión-de-cambio-lento
  - desnormalización
  - bóveda-de-datos
  - lakehouse-de-datos
  - vista-materializada
  - lago-de-datos
---
# Esquema de estrella

## Resumen

Un esquema de estrella organiza los datos analíticos alrededor de los procesos de negocio. Cada proceso, como las ventas minoristas o los envíos, recibe una tabla de hechos cuyas filas son mediciones (cantidad, importe, duración) a una granularidad declarada, más claves foráneas hacia las tablas de dimensiones. Cada tabla de dimensión (fecha, producto, tienda, cliente) es ancha, plana y desnormalizada, y guarda los atributos descriptivos por los que la gente filtra y agrupa. Dibujada en una pizarra, la tabla de hechos queda en el centro con las dimensiones alrededor, como una estrella.

## También conocido como

Esquema de unión en estrella (star join schema), modelo dimensional (dimensional model). Un modelo dimensional es el enfoque más amplio; el esquema de estrella es su forma física en una base de datos relacional.

## Intención

Hacer que los datos analíticos sean fáciles de entender y rápidos de consultar separando las mediciones del contexto, y aplanando el contexto en un número pequeño de tablas anchas y predecibles.

## Problema

Las personas analistas de una tienda consultan directamente la base de datos operativa de pedidos. Para responder «unidades vendidas por categoría de producto y región para cada semana del trimestre pasado», unen `orders`, `order_lines`, `products`, `product_subcategories`, `product_categories`, `stores`, `addresses`, `cities`, `regions` y un calendario hecho en casa, once tablas en total. Cada analista escribe las uniones un poco distinto. Una olvida que los pedidos cancelados se quedan en `orders` con una bandera de estado; otro cuenta dos veces los artículos devueltos. Las consultas compiten con el tráfico del pago por la misma base de datos y la ralentizan. Dos cuadros de mando que deberían coincidir muestran ingresos distintos para la misma semana, y nadie puede decir cuál es el correcto.

El esquema operativo no está mal. Está en [tercera forma normal](https://en.wikipedia.org/wiki/Third_normal_form), optimizado para muchas escrituras pequeñas y consistentes. El análisis necesita lo contrario: pocas escrituras, recorridos enormes y una estructura que una persona usuaria de negocio pueda leer.

## Contexto y fuerzas

- **Las consultas analíticas recorren y agregan.** Leen millones de filas y las agrupan por un puñado de atributos.
- **La gente necesita entender el modelo.** Las personas analistas, las herramientas de inteligencia de negocio (BI) y ahora los asistentes basados en modelos de lenguaje funcionan mejor con unas cuantas tablas obvias que con docenas de tablas normalizadas.
- **La consistencia entre informes importa.** Los ingresos deben significar lo mismo en cada cuadro de mando.
- **Los procesos de negocio tienen mediciones y contexto naturales.** Las ventas tienen importes; ocurren en una fecha, en una tienda, de un producto, a un cliente.
- **El almacenamiento es barato, las uniones y la confusión son caras.** Repetir «Bebidas» en cada fila de producto cuesta poco; una unión de cinco tablas para encontrarlo cuesta mucho.
- **La historia debe gestionarse.** Los atributos descriptivos cambian con el tiempo.

## Solución

Modela cada proceso de negocio como una tabla de hechos más las dimensiones que le dan contexto.

- **Declara primero la granularidad.** Di exactamente qué representa una fila de hechos, como «una línea de producto en un ticket de venta». Cada medición y cada dimensión deben ser fieles a esa granularidad.
- **Tabla de hechos**: estrecha y larga. Guarda las claves foráneas hacia cada dimensión y medidas numéricas, preferiblemente aditivas, como la cantidad y el importe neto. También puede guardar dimensiones degeneradas, identificadores como el número de ticket que no tienen atributos propios.
- **Tablas de dimensiones**: anchas y cortas. Cada una tiene una [clave sustituta](https://en.wikipedia.org/wiki/Surrogate_key), la clave natural de la fuente y cada atributo descriptivo aplanado en una sola tabla: nombre del producto, marca, subcategoría, categoría, departamento.
- **Dimensión de fecha**: una fila de dimensión por día del calendario, con los periodos fiscales, los días festivos, los nombres de los días de la semana y cualquier otra cosa por la que filtre el negocio. Reemplaza la aritmética de fechas en cada consulta.
- **Dimensiones conformadas**: dimensiones compartidas entre tablas de hechos (las mismas tablas de producto y de fecha para las ventas, el inventario y las devoluciones), para que procesos distintos puedan compararse de forma fiable.

Las consultas siguen una sola forma, la unión en estrella: filtra las dimensiones, únelas al hecho por las claves sustitutas, agrupa por los atributos de dimensión y agrega las medidas del hecho. Muchas bases de datos reconocen esta forma y la optimizan.

Las dimensiones cambian con el tiempo; cómo lo registran es el trabajo de las técnicas de [Dimensión de cambio lento](../dimensión-de-cambio-lento/). Si en cambio normalizas las dimensiones en subtablas (producto a subcategoría a categoría), tienes un [Esquema de copo de nieve](../esquema-de-copo-de-nieve/): menos redundancia, más uniones. Un esquema de estrella es [Desnormalización](../desnormalización/) deliberada aplicada solo a las tablas de contexto; las tablas de hechos se mantienen ligeras.

## Estructura

```mermaid
erDiagram
    FACT_SALES }o--|| DIM_DATE : date_key
    FACT_SALES }o--|| DIM_PRODUCT : product_key
    FACT_SALES }o--|| DIM_STORE : store_key
    FACT_SALES }o--|| DIM_CUSTOMER : customer_key
    FACT_SALES {
        int date_key FK
        int product_key FK
        int store_key FK
        int customer_key FK
        string receipt_number "degenerate dimension"
        int quantity
        int net_amount_cents
        int discount_cents
    }
    DIM_DATE {
        int date_key PK
        date full_date
        string day_of_week
        string fiscal_quarter
        boolean is_holiday
    }
    DIM_PRODUCT {
        int product_key PK
        string sku
        string product_name
        string brand
        string category
        string department
    }
    DIM_STORE {
        int store_key PK
        string store_code
        string city
        string region
    }
    DIM_CUSTOMER {
        int customer_key PK
        string customer_id
        string loyalty_tier
        string region
    }
```

La tabla de hechos hace referencia a cada dimensión mediante una sola clave entera. Las dimensiones no se hacen referencia entre sí. Cualquier pregunta de la forma «medida por atributo, filtrada por atributo» se convierte en una tabla de hechos más las dimensiones que necesita, nunca una cadena de uniones.

## Ejemplo

El proceso de ETL (extracción, transformación y carga) convierte las líneas de pedidos operativas en filas de hechos. Su trabajo principal es resolver las claves naturales a claves sustitutas y mapear las referencias faltantes a un miembro «desconocido» para que ningún hecho se descarte en silencio.

```typescript
interface OrderLine {
  receiptNumber: string;
  soldAt: Date;
  sku: string;
  storeCode: string;
  customerId: string | null; // anonymous checkouts have none
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
}

interface SalesFact {
  dateKey: number;
  productKey: number;
  storeKey: number;
  customerKey: number;
  receiptNumber: string;
  quantity: number;
  netAmountCents: number;
  discountCents: number;
}

const UNKNOWN_MEMBER = -1; // every dimension has a row with this key

/** Date keys are yyyymmdd integers: readable, sortable, and stable. */
export function toDateKey(d: Date): number {
  return d.getUTCFullYear() * 10_000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

export class SalesFactBuilder {
  constructor(
    private readonly productKeys: ReadonlyMap<string, number>,
    private readonly storeKeys: ReadonlyMap<string, number>,
    private readonly customerKeys: ReadonlyMap<string, number>,
    private readonly onUnknown: (dimension: string, naturalKey: string) => void,
  ) {}

  build(line: OrderLine): SalesFact {
    return {
      dateKey: toDateKey(line.soldAt),
      productKey: this.lookup("product", this.productKeys, line.sku),
      storeKey: this.lookup("store", this.storeKeys, line.storeCode),
      customerKey: line.customerId
        ? this.lookup("customer", this.customerKeys, line.customerId)
        : UNKNOWN_MEMBER,
      receiptNumber: line.receiptNumber,
      quantity: line.quantity,
      netAmountCents: line.quantity * line.unitPriceCents - line.discountCents,
      discountCents: line.discountCents,
    };
  }

  private lookup(dimension: string, keys: ReadonlyMap<string, number>, naturalKey: string): number {
    const key = keys.get(naturalKey);
    if (key === undefined) {
      this.onUnknown(dimension, naturalKey); // flag for a data-quality report, do not drop the sale
      return UNKNOWN_MEMBER;
    }
    return key;
  }
}
```

Del lado de la lectura, cada informe tiene la misma forma. Una pequeña función de consulta con tipos mantiene la unión en estrella en un solo lugar y permite que quienes llaman elijan los atributos de agrupación de una lista permitida, lo que además mantiene la entrada de las personas usuarias fuera del texto SQL.

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

const GROUPABLE = {
  category: "p.category",
  brand: "p.brand",
  region: "s.region",
  fiscalQuarter: "d.fiscal_quarter",
  dayOfWeek: "d.day_of_week",
  loyaltyTier: "c.loyalty_tier",
} as const;

type GroupBy = keyof typeof GROUPABLE;

export async function salesReport(
  db: Db,
  groupBy: GroupBy[],
  fromDate: Date,
  toDate: Date,
): Promise<Record<string, string | number>[]> {
  if (groupBy.length === 0) throw new Error("Choose at least one grouping");
  const select = groupBy.map((g) => `${GROUPABLE[g]} AS "${g}"`).join(", ");
  const group = groupBy.map((g) => GROUPABLE[g]).join(", ");

  return db.query(
    `SELECT ${select},
            SUM(f.quantity)          AS "units",
            SUM(f.net_amount_cents)  AS "netAmountCents",
            COUNT(DISTINCT f.receipt_number) AS "receipts"
     FROM fact_sales f
     JOIN dim_date d     ON d.date_key = f.date_key
     JOIN dim_product p  ON p.product_key = f.product_key
     JOIN dim_store s    ON s.store_key = f.store_key
     JOIN dim_customer c ON c.customer_key = f.customer_key
     WHERE d.full_date >= $1 AND d.full_date < $2
     GROUP BY ${group}
     ORDER BY ${group}`,
    [fromDate, toDate],
  );
}

// "Units and revenue by category and region for each fiscal quarter of 2025"
declare const warehouse: Db;
const rows = await salesReport(
  warehouse,
  ["fiscalQuarter", "category", "region"],
  new Date("2025-01-01"),
  new Date("2026-01-01"),
);
console.table(rows);
```

La pregunta original de once tablas ahora son cuatro uniones que cada analista escribe de la misma forma. Los pedidos cancelados y las devoluciones se tratan una sola vez, en el proceso de ETL, mediante la definición de la granularidad y las medidas de la tabla de hechos, en lugar de en cada consulta.

## Cuándo usarlo

- Construyes un almacén de datos, un data mart o una capa semántica para informes y análisis.
- Las personas usuarias dividen las mismas mediciones por muchos atributos descriptivos y necesitan que las respuestas sean consistentes entre herramientas.
- Herramientas de inteligencia de negocio, como Power BI, Tableau o Looker, consultarán los datos; están diseñadas alrededor de tablas de hechos y de dimensiones.
- Varios procesos de negocio comparten contexto (producto, cliente, fecha) y deberían poder compararse mediante dimensiones conformadas.
- Quieres el rendimiento de consultas de un motor columnar: las uniones en estrella sobre una tabla de hechos [orientada a columnas](https://en.wikipedia.org/wiki/Column-oriented_DBMS) son lo que mejor hacen estos motores.

## Cuándo no usarlo

- Para el sistema operativo de registro. El procesamiento de transacciones necesita tablas normalizadas, restricciones y escrituras pequeñas, no dimensiones anchas y desnormalizadas.
- Cuando necesitas una capa de integración auditable y fiel a la fuente que absorba los cambios frecuentes de la fuente. Una [Bóveda de datos](../bóveda-de-datos/) o una zona cruda en un [Lago de datos](../lago-de-datos/) encaja mejor, con las estrellas construidas aguas abajo.
- Cuando las dimensiones son enormes, profundamente jerárquicas y compartidas entre muchos equipos con presión de almacenamiento. Un [Esquema de copo de nieve](../esquema-de-copo-de-nieve/) puede ser más fácil de mantener, a costa de más uniones.
- Cuando la carga de trabajo es ciencia de datos exploratoria sobre eventos crudos, y todavía no existe un proceso de negocio ni una granularidad estables.
- Cuando una sola respuesta precalculada es todo lo que necesitas. Una [Vista materializada](../vista-materializada/) sobre la fuente puede ser más barata que todo un modelo dimensional.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Consultas simples y predecibles: los hechos se unen a las dimensiones con una clave cada una | Valores de atributos redundantes en las dimensiones, y un ETL para mantenerlos consistentes |
| Fácil de entender para las personas usuarias de negocio y las herramientas de BI | Trabajo de modelado por adelantado: hay que acordar la granularidad, las medidas y las dimensiones conformadas |
| Agregación rápida, sobre todo en motores columnares | Menos flexible para preguntas fuera de los procesos modelados |
| Una sola definición de cada medida, aplicada una vez en la carga | Las relaciones de muchos a muchos necesitan tablas puente, que complican la estrella |
| Las dimensiones conformadas permiten comparar procesos distintos | La historia en las dimensiones requiere técnicas de dimensión de cambio lento |

La tensión central está entre la facilidad de uso y la flexibilidad. Un esquema de estrella incorpora el significado de negocio en su estructura: la granularidad, las medidas y las jerarquías de atributos. Eso es exactamente lo que lo hace fácil de consultar y difícil de usar mal, y también lo que lo hace más lento de cambiar cuando el negocio hace una pregunta que el modelo no anticipó. Resuélvelo modelando un proceso de negocio a la vez, a la granularidad más atómica que puedas permitirte, para que las preguntas nuevas sean normalmente agrupaciones nuevas sobre los hechos existentes en lugar de modelos nuevos.

## Notas de implementación

- **Elige la granularidad más atómica.** Siempre puedes agregar una tabla de hechos detallada; nunca puedes desglosar una agregada.
- **Prefiere las medidas aditivas.** Guarda cantidades e importes que se sumen a través de todas las dimensiones. Guarda los ratios como numerador y denominador, y calcula el ratio en el momento de la consulta.
- **Incluye siempre un miembro desconocido.** Una clave como -1 con atributos «Unknown» en cada dimensión evita que los hechos desaparezcan en las uniones internas.
- **Construye una dimensión de fecha de verdad.** Genera una fila por día durante décadas, con calendarios fiscales y días festivos. Es pequeña y se paga sola en cada informe.
- **Usa claves sustitutas.** Aíslan el almacén de datos de los cambios en las claves naturales y hacen posible la [Dimensión de cambio lento](../dimensión-de-cambio-lento/) de tipo 2.
- **Conforma las dimensiones temprano.** Ponerse de acuerdo en una sola dimensión de producto para las ventas, el inventario y las devoluciones es una conversación de gobierno; tenla antes de que tres equipos construyan tres versiones.
- **Planifica los agregados.** Para hechos muy grandes, las tablas de agregados o las vistas materializadas a granularidades más gruesas (semana por categoría por región) responden al instante las preguntas comunes.

## Usos conocidos

- Microsoft recomienda los esquemas de estrella como la base de los modelos semánticos de Power BI.
- Las técnicas de modelado dimensional del Kimball Group, construidas sobre esquemas de estrella, son la base de una gran parte de los almacenes de datos empresariales.
- Las bases de datos analíticas como Snowflake, Amazon Redshift, Google BigQuery y Microsoft Fabric suelen modelarse con esquemas de estrella para las cargas de trabajo de BI.
- El benchmark de soporte a decisiones TPC-DS usa un esquema dimensional al estilo de copo de nieve con varias tablas de hechos, un pariente cercano.

## Patrones relacionados

- [Esquema de copo de nieve](../esquema-de-copo-de-nieve/): normaliza las dimensiones en jerarquías; menos valores redundantes, más uniones.
- [Dimensión de cambio lento](../dimensión-de-cambio-lento/): técnicas para gestionar los cambios en los atributos de dimensión a lo largo del tiempo.
- [Desnormalización](../desnormalización/): la técnica general que un esquema de estrella aplica a sus dimensiones.
- [Bóveda de datos](../bóveda-de-datos/): un modelo de capa de integración que a menudo alimenta esquemas de estrella aguas abajo.
- [Lakehouse de datos](../lakehouse-de-datos/): una plataforma moderna común sobre la que se construyen esquemas de estrella sobre formatos de tabla abiertos.
- [Lago de datos](../lago-de-datos/): almacenamiento crudo del que a menudo se derivan los esquemas de estrella.
- [Vista materializada](../vista-materializada/): agregados precalculados sobre un esquema de estrella, o una alternativa más ligera a uno.

## Referencias y lecturas adicionales

- Ralph Kimball y Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3.ª edición, Wiley, 2013. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Kimball Group, «Star Schema OLAP Cube», Kimball Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/star-schema-olap-cube/>
- Kimball Group, «Dimensional Modeling Techniques». <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/>
- Microsoft, «Understand star schema and the importance for Power BI». <https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Ralph Kimball, Margy Ross, Warren Thornthwaite, Joy Mundy y Bob Becker, *The Data Warehouse Lifecycle Toolkit*, 2.ª edición, Wiley, 2008.
- Christopher Adamson, *Star Schema: The Complete Reference*, McGraw-Hill, 2010.
- Wikipedia, «Star schema». <https://en.wikipedia.org/wiki/Star_schema>
- Wikipedia, «Dimensional modeling». <https://en.wikipedia.org/wiki/Dimensional_modeling>
