---
title: Esquema de copo de nieve
slug: esquema-de-copo-de-nieve
category: data
kind: pattern
summary: Un modelo dimensional cuyas tablas de dimensiones están normalizadas en cadenas de tablas de consulta más pequeñas, que cambia un mantenimiento más simple y menos redundancia por más uniones en el momento de la consulta.
aliases:
  - Modelo de copo de nieve
  - Dimensiones en copo de nieve
  - Snowflake Schema
  - Snowflake model
  - Snowflaked dimensions
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - normalization
related:
  - esquema-de-estrella
  - dimensión-de-cambio-lento
  - desnormalización
  - bóveda-de-datos
  - extraer-transformar-cargar
  - vista-materializada
  - arquitectura-medallón
---
# Esquema de copo de nieve

## Resumen

Un esquema de copo de nieve es un esquema de estrella (consulta [Esquema de estrella](../esquema-de-estrella/)) cuyas tablas de dimensiones se normalizaron. En lugar de una dimensión `product` ancha que repite la subcategoría y la categoría en cada fila, la fila del producto apunta a una fila de subcategoría, que apunta a una fila de categoría. Dibujadas en una pizarra, las cadenas ramificadas de dimensiones alrededor de la tabla de hechos central parecen un copo de nieve, de ahí el nombre.

## También conocido como

Modelo de copo de nieve (snowflake model); dimensiones en copo de nieve (snowflaked dimensions). Ralph Kimball llama al acto de normalizar una dimensión «snowflaking», y a una sola tabla lateral normalizada a propósito que cuelga de una dimensión, un «outrigger».

## Intención

Quitar la redundancia de las tablas de dimensiones de un [modelo dimensional](https://en.wikipedia.org/wiki/Dimensional_modeling) para que cada atributo descriptivo, como el nombre de una categoría o el gerente de una región, se guarde una vez y se cambie en un solo lugar, mientras se mantienen la tabla de hechos y su granularidad exactamente como serían en un esquema de estrella.

## Problema

Imagina el data mart de ventas de una tienda con 400 000 productos, 2000 tiendas y unos cuantos miles de millones de líneas de venta. La dimensión de producto en un esquema de estrella es una sola tabla ancha: SKU, nombre del producto, marca, subcategoría, comprador de la subcategoría, categoría, objetivo de margen de la categoría, departamento, etcétera. La dimensión de tienda repite la ciudad, el estado, la región, el gerente de la región y el país en cada fila de tienda.

Eso funciona hasta que el negocio se reorganiza. Comercialización fusiona dos categorías y reasigna 60 000 productos. Una región tiene un gerente nuevo. En la dimensión ancha, cada uno de esos cambios es una actualización masiva sobre decenas de miles de filas, y si el proceso de carga actualiza la mitad antes de fallar, los informes discrepan brevemente sobre a qué categoría pertenece un producto. Los mismos atributos de categoría se copian en un segundo data mart para el inventario, y las dos copias se desvían.

Una presión aparte viene del lado de la fuente. El catálogo de productos en el sistema operativo ya está normalizado: los productos, las subcategorías, las categorías y los departamentos son tablas separadas con sus propias claves y dueños. Aplanarlos en una sola dimensión significa escribir y mantener lógica de transformación, y el equipo responsable del almacén de datos preferiría reflejar la jerarquía de la fuente en lugar de reinventarla.

## Contexto y fuerzas

- **Redundancia frente a coste de uniones.** Una dimensión plana repite los atributos de la jerarquía en cada fila; una normalizada los guarda una vez pero cuesta una unión por nivel de jerarquía en el momento de la consulta.
- **Anomalías de actualización.** La [normalización de bases de datos](https://en.wikipedia.org/wiki/Database_normalization) existe para impedir que un solo hecho se guarde en varios lugares que pueden discrepar. Las dimensiones anchas reintroducen ese riesgo.
- **El almacenamiento es barato; las dimensiones son pequeñas.** En la mayoría de los almacenes de datos la tabla de hechos es órdenes de magnitud más grande que todas las dimensiones juntas, así que el espacio que se ahorra al normalizar las dimensiones suele ser trivial.
- **Las personas usuarias de negocio y las herramientas de BI quieren modelos simples.** Las personas analistas que escriben SQL, y las capas semánticas en herramientas como Power BI, funcionan mejor cuando cada dimensión es una sola tabla unida directamente al hecho.
- **Jerarquías compartidas.** Algunas jerarquías (geografía, calendario, organización) se reutilizan en varias dimensiones y data marts; mantenerlas en una sola tabla les da un solo dueño.
- **Dimensiones muy grandes o volátiles.** Una dimensión de clientes con decenas de millones de filas y un rango demográfico que cambia con frecuencia puede beneficiarse de separar la parte volátil.

## Solución

Mantén la tabla de hechos exactamente como en un esquema de estrella: una fila por evento de negocio a una granularidad declarada, medidas numéricas y claves foráneas hacia las dimensiones. Luego normaliza algunas o todas las dimensiones, normalmente a [tercera forma normal](https://en.wikipedia.org/wiki/Third_normal_form), a lo largo de sus jerarquías naturales. Cada nivel de una jerarquía se convierte en su propia tabla con una [clave sustituta](https://en.wikipedia.org/wiki/Surrogate_key), y cada nivel inferior lleva una clave foránea hacia el nivel de arriba.

Los participantes son:

- **Tabla de hechos**: medidas a una granularidad fija, con claves foráneas hacia el nivel más bajo de cada dimensión.
- **Tabla de dimensión base**: la fila de dimensión a la que hace referencia el hecho, como `dim_product` o `dim_store`.
- **Tablas de jerarquía**: una tabla por nivel de jerarquía (`dim_subcategory`, `dim_category`, `dim_city`, `dim_region`), cada una referida por el nivel de abajo.
- **Cargador**: el paso de [Extraer, transformar, cargar](../extraer-transformar-cargar/) que resuelve o crea cada fila de jerarquía antes de insertar la fila de dimensión base, para que las claves existan de arriba hacia abajo.
- **Vistas de presentación** (opcionales pero recomendadas): vistas o vistas materializadas (consulta [Vista materializada](../vista-materializada/)) que unen cada cadena de vuelta en una dimensión plana con forma de estrella para quienes analizan.

En la práctica, pocos equipos normalizan todo. La forma común y defendible es la normalización parcial: mantén planas la mayoría de las dimensiones y normaliza solo una jerarquía compartida o muy grande en un outrigger.

## Estructura

```mermaid
erDiagram
    FACT_SALES }o--|| DIM_DATE : "sold on"
    FACT_SALES }o--|| DIM_PRODUCT : "for"
    FACT_SALES }o--|| DIM_STORE : "at"
    DIM_PRODUCT }o--|| DIM_SUBCATEGORY : "belongs to"
    DIM_SUBCATEGORY }o--|| DIM_CATEGORY : "belongs to"
    DIM_STORE }o--|| DIM_CITY : "located in"
    DIM_CITY }o--|| DIM_REGION : "part of"
    FACT_SALES {
        int date_key
        int product_key
        int store_key
        int quantity
        decimal net_amount
    }
    DIM_PRODUCT {
        int product_key
        string sku
        string name
        int subcategory_key
    }
    DIM_CATEGORY {
        int category_key
        string name
        decimal margin_target
    }
```

La tabla de hechos del centro no cambia respecto a un esquema de estrella. La dimensión de fecha se queda plana porque los atributos del calendario nunca cambian y son baratos de repetir. Producto y tienda están en copo de nieve: una consulta que agrupa las ventas por categoría debe recorrer de hecho a producto a subcategoría a categoría, tres uniones donde un esquema de estrella necesitaría una. Cambiar la objetivo de margen de una categoría es una actualización de una sola fila.

## Ejemplo

El TypeScript de abajo muestra los dos lados que importan: un cargador que normaliza en copo de nieve las filas de productos que llegan del sistema de catálogo, resolviendo cada nivel de jerarquía de arriba hacia abajo, y un auxiliar de consultas que produce la cadena de uniones para un informe de ventas a nivel de categoría. La interfaz `Sql` representa cualquier cliente al estilo de PostgreSQL.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

interface CatalogProduct {
  sku: string;
  name: string;
  brand: string;
  subcategory: string;
  category: string;
  categoryMarginTarget: number;
}

class ProductDimensionLoader {
  // Caches natural key -> surrogate key for the duration of one load.
  private readonly categoryKeys = new Map<string, number>();
  private readonly subcategoryKeys = new Map<string, number>();

  constructor(private readonly db: Sql) {}

  async load(products: readonly CatalogProduct[]): Promise<number> {
    let loaded = 0;
    for (const p of products) {
      const categoryKey = await this.categoryKey(p.category, p.categoryMarginTarget);
      const subcategoryKey = await this.subcategoryKey(p.subcategory, categoryKey);
      await this.db.query(
        `INSERT INTO dim_product (sku, name, brand, subcategory_key)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (sku) DO UPDATE
           SET name = EXCLUDED.name,
               brand = EXCLUDED.brand,
               subcategory_key = EXCLUDED.subcategory_key`,
        [p.sku, p.name, p.brand, subcategoryKey],
      );
      loaded++;
    }
    return loaded;
  }

  private async categoryKey(name: string, marginTarget: number): Promise<number> {
    const cached = this.categoryKeys.get(name);
    if (cached !== undefined) return cached;
    const [row] = await this.db.query<{ category_key: number }>(
      `INSERT INTO dim_category (name, margin_target) VALUES ($1, $2)
       ON CONFLICT (name) DO UPDATE SET margin_target = EXCLUDED.margin_target
       RETURNING category_key`,
      [name, marginTarget],
    );
    if (!row) throw new Error(`could not resolve category ${name}`);
    this.categoryKeys.set(name, row.category_key);
    return row.category_key;
  }

  private async subcategoryKey(name: string, categoryKey: number): Promise<number> {
    const cacheKey = `${categoryKey}/${name}`;
    const cached = this.subcategoryKeys.get(cacheKey);
    if (cached !== undefined) return cached;
    const [row] = await this.db.query<{ subcategory_key: number }>(
      `INSERT INTO dim_subcategory (name, category_key) VALUES ($1, $2)
       ON CONFLICT (name, category_key) DO UPDATE SET name = EXCLUDED.name
       RETURNING subcategory_key`,
      [name, categoryKey],
    );
    if (!row) throw new Error(`could not resolve subcategory ${name}`);
    this.subcategoryKeys.set(cacheKey, row.subcategory_key);
    return row.subcategory_key;
  }
}

interface CategorySales {
  category: string;
  region: string;
  net_amount: string; // numeric columns arrive as strings from most drivers
}

async function salesByCategoryAndRegion(db: Sql, fromDate: string, toDate: string) {
  return db.query<CategorySales>(
    `SELECT c.name AS category, r.name AS region, SUM(f.net_amount) AS net_amount
     FROM fact_sales f
     JOIN dim_date d         ON d.date_key = f.date_key
     JOIN dim_product p      ON p.product_key = f.product_key
     JOIN dim_subcategory sc ON sc.subcategory_key = p.subcategory_key
     JOIN dim_category c     ON c.category_key = sc.category_key
     JOIN dim_store s        ON s.store_key = f.store_key
     JOIN dim_city ci        ON ci.city_key = s.city_key
     JOIN dim_region r       ON r.region_key = ci.region_key
     WHERE d.calendar_date BETWEEN $1 AND $2
     GROUP BY c.name, r.name
     ORDER BY net_amount DESC`,
    [fromDate, toDate],
  );
}

// Usage: nightly load, then a report.
async function nightly(db: Sql, catalog: () => Promise<CatalogProduct[]>) {
  const loader = new ProductDimensionLoader(db);
  const count = await loader.load(await catalog());
  console.log(`loaded ${count} products`);

  const rows = await salesByCategoryAndRegion(db, "2026-11-01", "2026-11-30");
  for (const r of rows) console.log(r.category, r.region, Number(r.net_amount).toFixed(2));
}
```

Fíjate en el coste de ambos lados. El cargador debe crear los padres antes que los hijos y guardar en caché sus claves, algo que una dimensión plana nunca necesita. El informe necesita siete uniones; la consulta equivalente en un esquema de estrella necesita tres. El beneficio es igual de visible: cuando comercialización cambia la objetivo de margen de una categoría, cambia una fila en `dim_category` y cada producto la hereda.

## Cuándo usarlo

- Una jerarquía es compartida por varias dimensiones o data marts (la geografía que usan las dimensiones de tienda, cliente y proveedor) y quieres un solo dueño y una sola copia.
- Una dimensión es muy grande y un pequeño grupo de sus atributos cambia a menudo; separar esos atributos en un outrigger evita que la historia de [Dimensión de cambio lento](../dimensión-de-cambio-lento/) multiplique la tabla grande.
- Tu motor de almacén de datos o tu herramienta OLAP está diseñado alrededor de jerarquías normalizadas, y su cubo o capa semántica las aplana para las personas usuarias de todos modos.
- Expones vistas aplanadas a quienes analizan y mantienes las tablas en copo de nieve como una capa interna cómoda para la integración.
- Los atributos de la jerarquía los editan personas (por ejemplo, un equipo de planificación que mantiene los objetivos de las categorías) y deben cambiar de forma consistente e inmediata.

## Cuándo no usarlo

- Las personas analistas y las herramientas de BI consultan las tablas directamente. Las uniones extra hacen el SQL más difícil de escribir, más fácil de equivocar y más difícil de modelar para las herramientas.
- El objetivo principal es la velocidad de consulta en un almacén de datos columnar. Los motores modernos tratan de forma muy eficiente las columnas de dimensión anchas y repetitivas mediante la compresión, así que la redundancia que quitas casi no cuesta nada.
- La única motivación es ahorrar espacio. Las dimensiones son pequeñas junto a los hechos; el ahorro rara vez importa.
- Tus jerarquías son irregulares o cambian de forma (productos que se saltan un nivel de subcategoría). Las tablas de nivel rígidas les quedan mal; una tabla puente o una columna con la ruta aplanada suele ser mejor.
- Necesitas historia a lo largo de toda la jerarquía. Rastrear cambios de tipo 2 en cada nivel de un copo de nieve hace las uniones a un punto en el tiempo considerablemente más difíciles que en una dimensión plana.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada atributo de la jerarquía se guarda una vez, así que las actualizaciones son de una sola fila y consistentes | Más uniones por consulta, y más formas de escribir una equivocada |
| Refleja los sistemas de origen normalizados, lo que simplifica algunas cargas | Las cargas deben respetar el orden de padre antes que hijo y resolver las claves nivel por nivel |
| Las jerarquías compartidas tienen un solo dueño entre data marts | Más difícil de entender para las personas usuarias de negocio y las capas semánticas de BI |
| Tablas de dimensión más pequeñas | El ahorro de espacio suele ser despreciable junto a las tablas de hechos |
| Los atributos volátiles pueden aislarse en outriggers | La historia a un punto en el tiempo a lo largo de varios niveles se complica |

La tensión central está entre la integridad que compra la normalización y la usabilidad que el modelado dimensional existe para proporcionar. El consejo de Kimball de toda la vida es resistir la normalización en copo de nieve porque un modelo dimensional es para que lo consulten personas, y los motores columnares modernos debilitan el argumento de rendimiento para normalizar las dimensiones. Normaliza cuando una jerarquía específica tenga un problema real de propiedad o de gestión de cambios, y esconde el resultado detrás de vistas planas para que el modelo que ven las personas usuarias siga siendo una estrella.

## Notas de implementación

- **Normaliza de forma parcial.** Normaliza las una o dos jerarquías que lo justifiquen; deja planas la fecha, las tablas de códigos pequeñas y las dimensiones basura.
- **Publica vistas planas.** Crea una vista o una vista materializada por dimensión que vuelva a unir la cadena. Apunta las herramientas de BI a esas vistas.
- **Carga de arriba hacia abajo, resuelve las claves de abajo hacia arriba.** Haz upsert de los niveles padre primero, guarda en caché sus claves sustitutas para el lote, y solo entonces inserta los hijos. Haz idempotente cada paso para que volver a ejecutar después de un fallo sea seguro.
- **Cuida la semántica de la historia.** Si una subcategoría se mueve a una categoría nueva y quieres informes «como era», decide si la historia vive en la dimensión base (tipo 2 en producto) o en la tabla de jerarquía. Mezclar ambas es una fuente común de conteos dobles.
- **Revisa el optimizador.** La mayoría de los almacenes de datos reconocen las uniones en estrella y las optimizan; revisa los planes de consulta de las cadenas en copo de nieve, sobre todo en motores sin un buen reordenamiento de uniones.
- **Prueba con totales conocidos.** Una fila de jerarquía faltante convierte una unión interna en hechos descartados en silencio. Concilia los totales de los hechos con y sin las uniones del copo de nieve en pruebas automatizadas.

## Usos conocidos

- El esquema de copo de nieve es una opción estándar en los motores OLAP relacionales (ROLAP); los modelos multidimensionales de Microsoft SQL Server Analysis Services admiten dimensiones construidas a partir de varias tablas relacionadas.
- Las plataformas de almacén de datos como Snowflake, Amazon Redshift, Google BigQuery y Azure Synapse Analytics ejecutan todas esquemas de copo de nieve, aunque su documentación generalmente orienta a las personas usuarias hacia los esquemas de estrella para las cargas de trabajo de BI.
- La guía de Power BI de Microsoft describe las dimensiones en copo de nieve y recomienda aplanarlas en tablas de modelo únicas para los informes.

## Patrones relacionados

- [Esquema de estrella](../esquema-de-estrella/): el punto de partida desnormalizado; un copo de nieve es una estrella con algunas dimensiones normalizadas.
- [Desnormalización](../desnormalización/): el movimiento opuesto, que las vistas de presentación aplican para convertir un copo de nieve de vuelta en una estrella.
- [Dimensión de cambio lento](../dimensión-de-cambio-lento/): el rastreo de la historia que se complica cuando una dimensión abarca varias tablas.
- [Bóveda de datos](../bóveda-de-datos/): otro modelo de almacén de datos normalizado, orientado a la integración y la auditabilidad más que a las consultas.
- [Extraer, transformar, cargar](../extraer-transformar-cargar/): el proceso de carga que debe resolver en orden las claves de la jerarquía.
- [Vista materializada](../vista-materializada/): una forma de servir dimensiones aplanadas sin renunciar al almacenamiento normalizado.
- [Arquitectura medallón](../arquitectura-medallón/): en un lakehouse, los data marts en estrella o en copo de nieve normalmente viven en la capa oro.

## Referencias y lecturas adicionales

- Ralph Kimball y Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3.ª edición, Wiley, 2013. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/books/data-warehouse-dw-toolkit/>
- Kimball Group, «Snowflaked Dimensions», Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/snowflake-dimension/>
- Kimball Group, «Outrigger Dimensions», Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/outrigger-dimension/>
- W. H. Inmon, *Building the Data Warehouse*, 4.ª edición, Wiley, 2005. <https://www.wiley.com/en-us/Building+the+Data+Warehouse%2C+4th+Edition-p-9780764599446>
- Microsoft, «Understand star schema and the importance for Power BI», Microsoft Learn. <https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Wikipedia, «Snowflake schema». <https://en.wikipedia.org/wiki/Snowflake_schema>
- Wikipedia, «Star schema». <https://en.wikipedia.org/wiki/Star_schema>
- Joe Reis y Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022. El capítulo 8 compara el modelado de Inmon, de Kimball y de Data Vault.
