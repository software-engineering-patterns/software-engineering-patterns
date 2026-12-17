---
title: Dimensión de cambio lento
slug: dimensión-de-cambio-lento
category: data
kind: pattern
summary: Decide, atributo por atributo, cómo gestiona una dimensión de un almacén de datos los cambios en los datos descriptivos, desde sobrescribir el valor hasta conservar una fila nueva versionada con fechas efectivas.
aliases:
  - SCD
  - Dimensión de tipo 2
  - Slowly Changing Dimension
  - Type 2 Dimension
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - history
related:
  - esquema-de-estrella
  - esquema-de-copo-de-nieve
  - tabla-temporal
  - datos-bitemporales
  - captura-de-datos-de-cambios
  - bóveda-de-datos
  - lakehouse-de-datos
---
# Dimensión de cambio lento

## Resumen

En un almacén de datos dimensional, los hechos (ventas, envíos, clics) se describen con dimensiones (cliente, producto, tienda). Esas descripciones cambian: la clientela se muda, los productos se recategorizan, las tiendas cambian de gerente. Una dimensión de cambio lento (SCD) es una dimensión cuyas filas están diseñadas a propósito para gestionar esos cambios de una forma elegida. Las técnicas más conocidas son el tipo 1 (sobrescribir el atributo), el tipo 2 (añadir una versión de fila nueva con fechas efectivas y una clave sustituta nueva) y el tipo 3 (conservar el valor anterior en una columna extra).

## También conocido como

SCD (slowly changing dimension). En la práctica la gente suele decir «dimensión de tipo 2» (type 2 dimension) para referirse a una dimensión que conserva la historia completa, porque el tipo 2 es con diferencia la técnica histórica más común.

## Intención

Hacer que los resultados analíticos sean honestos respecto al tiempo, para que cada hecho se informe contra el contexto descriptivo que era verdad cuando ocurrió el hecho, o contra el contexto de hoy, según una elección deliberada para cada atributo.

## Problema

El almacén de datos de una tienda tiene una [tabla de hechos](https://en.wikipedia.org/wiki/Fact_table) de ventas y una [dimensión](https://en.wikipedia.org/wiki/Dimension_(data_warehouse)) de clientes con atributos como el nombre, el correo electrónico, la ciudad, la región de ventas y el nivel de fidelización. Un gerente regional hace una pregunta simple: «¿Cuánto vendió la región Oeste el año pasado?».

La clienta 8812 vivió en Denver (región Oeste) hasta julio y luego se mudó a Chicago (región Central). La carga nocturna desde el sistema de gestión de relaciones con clientes (CRM) simplemente sobrescribió su ciudad y su región. Ahora todas sus compras, incluidos los ocho meses que pasó en Denver, aparecen bajo Central. Las cifras de la región Oeste del año pasado bajan cada vez que un cliente se muda, y las de Central crecen. Las cifras del año pasado cambian según cuándo ejecutes el informe, y nadie puede reproducir los números que se presentaron en la reunión del consejo.

El error opuesto es igual de real. Cuando una clienta corrige una errata en su correo electrónico, nadie quiere una versión nueva de su historia; siempre fue la misma clienta con el mismo correo. Y cuando marketing renombra el nivel de fidelización «Gold» a «Premier», probablemente quiere que toda la historia muestre el nombre nuevo.

Así que la pregunta no es si conservar la historia, sino qué cambios importan históricamente, y cómo.

## Contexto y fuerzas

- **Los hechos son inmutables, las descripciones no.** Una venta ocurrió en un momento; los atributos del cliente pueden cambiar muchas veces después.
- **Atributos distintos necesitan tratamientos distintos.** Las correcciones, los cambios de nombre y los cambios del mundo real llegan todos desde la fuente como la misma señal de «el valor es distinto».
- **Los informes deben poder reproducirse.** Finanzas y la dirección necesitan que las cifras del año pasado se mantengan estables.
- **Algunas preguntas quieren la vista de hoy.** «Ventas por región actual de la clientela» también es una pregunta legítima.
- **Las uniones deben seguir siendo simples.** El sentido de un [Esquema de estrella](../esquema-de-estrella/) es que quienes analizan unan los hechos con las dimensiones mediante una sola clave.
- **El tamaño de la dimensión importa.** Rastrear la historia de un atributo que cambia con frecuencia puede multiplicar las filas de una dimensión grande.

## Solución

Separa el identificador del negocio para una entidad (la clave natural, como el ID de cliente del CRM) del identificador del almacén de datos para una versión de ella (una [clave sustituta](https://en.wikipedia.org/wiki/Surrogate_key), normalmente un entero). Los hechos hacen referencia a la clave sustituta de la versión que estaba vigente cuando ocurrió el hecho. Luego elige un tipo de gestión de cambios para cada atributo:

- **Tipo 0, conservar el original.** El valor nunca cambia después de la primera carga, por ejemplo, la calificación crediticia original o la fecha de la primera compra.
- **Tipo 1, sobrescribir.** Reemplaza el valor en cada versión de la entidad. La historia se reexpresa con el valor nuevo. Úsalo para las correcciones y para los atributos que nadie analiza históricamente.
- **Tipo 2, añadir una fila nueva.** Vence la fila actual (asigna su fecha de fin y limpia su bandera de vigente) e inserta una fila nueva con una clave sustituta nueva, los valores nuevos y una fecha efectiva. Los hechos antiguos siguen apuntando a la fila antigua; los hechos nuevos apuntan a la nueva.
- **Tipo 3, añadir un atributo nuevo.** Conserva una columna de «valor anterior» junto al valor actual, por ejemplo, `current_region` y `previous_region`. Admite exactamente un nivel de comparación de «antes y después», normalmente alrededor de una reorganización planificada.
- **Tipo 4, minidimensión.** Mueve los atributos que cambian rápido, como el rango de edad o el rango de ingresos, a una dimensión pequeña separada, para que la dimensión principal no explote.
- **Tipo 6, híbrido.** Combina 1, 2 y 3: filas de tipo 2, más una columna de «valor actual» de tipo 1 en cada fila, para que puedas obtener informes por la región histórica o por la actual con una sola unión.

Los escritos posteriores de Kimball también nombran los tipos 5 y 7, que combinan una minidimensión o un doble camino de unión con los otros tipos.

Los participantes son:

- **Sistema de origen**: proporciona el estado actual de cada entidad, normalmente como una extracción completa o como registros de cambios de la [Captura de datos de cambios](../captura-de-datos-de-cambios/).
- **Tabla de dimensión**: filas con la clave sustituta como clave, con la clave natural, los atributos, `valid_from`, `valid_to` e `is_current`.
- **Cargador de la dimensión**: compara los registros entrantes con las filas actuales y aplica el tipo elegido por atributo.
- **Cargador de hechos**: busca la clave sustituta cuya validez cubre la fecha del evento del hecho.

Comparada con una [Tabla temporal](../tabla-temporal/) operativa, que la base de datos mantiene usando el tiempo de transacción, una dimensión de tipo 2 la mantiene el proceso de carga y sus fechas efectivas vienen de lo que decida la carga, a menudo la fecha de carga o una fecha efectiva de negocio desde la fuente. Normalmente registra una sola línea de tiempo. Si necesitas distinguir cuándo un cambio era verdad de cuándo se enteró el almacén de datos, eso son los [Datos bitemporales](../datos-bitemporales/).

## Estructura

```mermaid
erDiagram
    DIM_CUSTOMER ||--o{ FACT_SALES : "customer_key"
    DIM_CUSTOMER {
        int customer_key PK "surrogate"
        string customer_id "natural key"
        string email "Type 1"
        string city "Type 2"
        string region "Type 2"
        string current_region "Type 1 on all rows (Type 6)"
        date valid_from
        date valid_to
        boolean is_current
    }
    FACT_SALES {
        int date_key
        int customer_key FK
        int product_key
        int amount_cents
    }
```

Cada cliente puede tener varias filas de dimensión, una por versión, todas con la misma clave natural. Cada venta hace referencia exactamente a una versión. Agrupar las ventas por `region` da la vista histórica (dónde estaba el cliente en el momento de la venta); agrupar por `current_region` da la vista de hoy, sin ningún cambio a la tabla de hechos.

## Ejemplo

Este cargador de dimensión en TypeScript se ejecuta en un proceso nocturno de extracción, transformación y carga ([ETL](https://en.wikipedia.org/wiki/Extract,_transform,_load)). La ciudad y la región son de tipo 2, el nombre y el correo electrónico son de tipo 1, y `currentRegion` es la capa de tipo 6. El almacén en memoria mantiene autocontenido el ejemplo; en producción la misma lógica se convierte en un `MERGE` de SQL o un snapshot de dbt.

```typescript
type IsoDate = string; // "YYYY-MM-DD"
const OPEN_END: IsoDate = "9999-12-31";

interface CustomerSource {
  customerId: string;
  name: string;
  email: string;
  city: string;
  region: string;
}

interface CustomerDimRow extends CustomerSource {
  customerKey: number;
  currentRegion: string;
  validFrom: IsoDate;
  validTo: IsoDate;
  isCurrent: boolean;
}

const TYPE_2_ATTRIBUTES = ["city", "region"] as const;
const TYPE_1_ATTRIBUTES = ["name", "email"] as const;

export class CustomerDimension {
  private rows: CustomerDimRow[] = [];
  private nextKey = 1;

  /** Apply one day's extract. Returns counts for the load audit log. */
  load(extract: CustomerSource[], loadDate: IsoDate): { inserted: number; versioned: number; overwritten: number } {
    let inserted = 0, versioned = 0, overwritten = 0;

    for (const incoming of extract) {
      const current = this.rows.find((r) => r.customerId === incoming.customerId && r.isCurrent);

      if (!current) {
        this.insertVersion(incoming, loadDate);
        inserted++;
        continue;
      }

      const type2Changed = TYPE_2_ATTRIBUTES.some((a) => current[a] !== incoming[a]);
      const type1Changed = TYPE_1_ATTRIBUTES.some((a) => current[a] !== incoming[a]);

      if (type1Changed) {
        // Type 1: correct every version of this customer.
        for (const row of this.versionsOf(incoming.customerId)) {
          for (const a of TYPE_1_ATTRIBUTES) row[a] = incoming[a];
        }
        overwritten++;
      }

      if (type2Changed) {
        current.validTo = loadDate;
        current.isCurrent = false;
        this.insertVersion(incoming, loadDate);
        // Type 6 overlay: every version learns the latest region.
        for (const row of this.versionsOf(incoming.customerId)) row.currentRegion = incoming.region;
        versioned++;
      }
    }
    return { inserted, versioned, overwritten };
  }

  /** Surrogate key for the version in effect on the fact's date. */
  keyFor(customerId: string, eventDate: IsoDate): number {
    const row = this.rows.find(
      (r) => r.customerId === customerId && r.validFrom <= eventDate && eventDate < r.validTo,
    );
    if (!row) throw new Error(`No customer version for ${customerId} on ${eventDate}`);
    return row.customerKey;
  }

  byKey(customerKey: number): CustomerDimRow | undefined {
    return this.rows.find((r) => r.customerKey === customerKey);
  }

  private versionsOf(customerId: string): CustomerDimRow[] {
    return this.rows.filter((r) => r.customerId === customerId);
  }

  private insertVersion(source: CustomerSource, from: IsoDate): void {
    this.rows.push({
      ...source,
      customerKey: this.nextKey++,
      currentRegion: source.region,
      validFrom: from,
      validTo: OPEN_END,
      isCurrent: true,
    });
  }
}
```

El cargador de hechos resuelve las claves sustitutas por la fecha del evento, y los informes luego pueden elegir la vista histórica o la actual.

```typescript
interface SaleFact { customerKey: number; saleDate: IsoDate; amountCents: number }

const customers = new CustomerDimension();
customers.load(
  [{ customerId: "C-8812", name: "Ana Ruiz", email: "ana@example.com", city: "Denver", region: "West" }],
  "2025-01-01",
);
customers.load(
  [{ customerId: "C-8812", name: "Ana Ruiz", email: "ana.ruiz@example.com", city: "Chicago", region: "Central" }],
  "2025-07-15",
);

const sales: SaleFact[] = [
  { saleDate: "2025-03-02", amountCents: 12_000 },
  { saleDate: "2025-09-18", amountCents: 8_500 },
].map((s) => ({ ...s, customerKey: customers.keyFor("C-8812", s.saleDate) }));

function totalsBy(view: "region" | "currentRegion"): Map<string, number> {
  const totals = new Map<string, number>();
  for (const sale of sales) {
    const region = customers.byKey(sale.customerKey)![view];
    totals.set(region, (totals.get(region) ?? 0) + sale.amountCents);
  }
  return totals;
}

console.log(totalsBy("region"));        // Map { "West" => 12000, "Central" => 8500 }
console.log(totalsBy("currentRegion")); // Map { "Central" => 20500 }
console.log(customers.byKey(1)?.email); // "ana.ruiz@example.com": Type 1 corrected history too
```

La venta de marzo se queda en la región Oeste para siempre, así que el informe regional del año pasado es estable. El cambio de correo electrónico no creó una versión nueva; simplemente corrigió ambas filas. Y la columna de tipo 6 permite que la misma tabla de hechos responda «¿dónde está nuestra clientela ahora?» sin un segundo modelo.

## Cuándo usarlo

- Quienes analizan dividen los hechos por atributos descriptivos que cambian con el tiempo, y el contexto histórico cambia la respuesta.
- Los informes deben poder reproducirse después de que el sistema de origen haya seguido adelante.
- Construyes un [Esquema de estrella](../esquema-de-estrella/) o un modelo dimensional parecido y necesitas una forma estándar y ampliamente entendida de versionar las filas de dimensión.
- Los sistemas de origen conservan solo el estado actual, así que el almacén de datos es el único lugar donde puede vivir la historia.
- Necesitas tanto agrupaciones «como era» como «como es ahora» a partir de los mismos hechos (tipo 6).

## Cuándo no usarlo

- Nadie analiza el atributo históricamente. La sobrescritura de tipo 1 es más simple y mantiene pequeña la dimensión.
- El atributo cambia con muchísima frecuencia, como el saldo corriente de una cuenta o la página de una sesión web. Eso es un hecho o una minidimensión (tipo 4), no un atributo de tipo 2.
- Las aplicaciones operativas necesitan historia para las transacciones, las auditorías o las disputas. Usa una [Tabla temporal](../tabla-temporal/) o [Datos bitemporales](../datos-bitemporales/) en la base de datos operativa en su lugar.
- Necesitas registrar las correcciones a la historia por separado de los cambios reales, con informes de «según se sabía en». El tipo 2 por sí solo no puede expresar eso; un modelo bitemporal sí.
- Tu capa de integración cruda debe conservar cada cambio de la fuente para la auditoría antes de aplicar cualquier regla de negocio. Un satélite de una [Bóveda de datos](../bóveda-de-datos/) o un registro de cambios crudo encaja mejor, con las SCD construidas encima.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los hechos se presentan en el contexto que era verdad cuando ocurrieron | Las dimensiones de tipo 2 crecen con cada cambio rastreado |
| Los informes históricos se mantienen estables y reproducibles | Las cargas de hechos necesitan una búsqueda por rango de fechas en lugar de una simple coincidencia de clave |
| Las uniones se mantienen simples: una clave sustituta por hecho | Contar entidades distintas requiere la clave natural, no la sustituta |
| La elección por atributo coincide con el significado de negocio | Elegir mal los tipos reexpresa la historia en silencio o infla la tabla |
| Una técnica muy conocida, admitida por las herramientas convencionales | Los hechos que llegan tarde y los cambios con fecha retroactiva complican las fechas efectivas |

La tensión central está entre la exactitud histórica y la simplicidad. Cada atributo de tipo 2 que añades hace más veraz algún informe y un poco más difícil cada consulta: los conteos deben usar la clave natural, las uniones deben entender las banderas de vigencia, y la dimensión crece. Decide el tipo por atributo con las personas dueñas del negocio que leerán los informes, anota esas decisiones y resiste la tentación de rastrear la historia de atributos por los que nadie ha preguntado.

## Notas de implementación

- **Usa un hash de cambios.** Comparar un hash de los atributos de tipo 2, guardado en cada fila, es más rápido y menos propenso a errores que comparar las columnas una por una en las cargas grandes.
- **Elige las fechas efectivas a propósito.** La fecha de carga es simple pero puede atribuir mal los hechos que ocurrieron entre el cambio real y la carga. Prefiere una fecha efectiva de negocio desde la fuente cuando exista.
- **Gestiona los hechos que llegan tarde.** Un hecho con fecha anterior a la versión actual debe buscar la versión válida en la fecha de su evento, que es por lo que las búsquedas usan rangos de fechas en lugar de `is_current`.
- **Gestiona los miembros de dimensión que llegan tarde.** Si llega un hecho de un cliente que la dimensión no ha visto, inserta una fila provisional «inferida» y actualízala en su lugar cuando lleguen los detalles.
- **Mantén consistentes ambas convenciones de fin.** Usa rangos semiabiertos (`valid_from <= d < valid_to`) y una fecha de fin fija en un futuro lejano, nunca `NULL`, para mantener simples las uniones por rango.
- **Cuenta con la clave natural.** «Cuántos clientes compraron en 2025» debe contar los `customer_id` distintos, no los `customer_key`.
- **Deja que las herramientas hagan el trabajo de fontanería.** Muchas herramientas de transformación implementan el tipo 2 directamente, lo que reduce la lógica de fusión escrita a mano.

## Usos conocidos

- Los snapshots de dbt implementan la historia de tipo 2 sobre tablas de origen mutables, añadiendo automáticamente las columnas de validez.
- SQL Server Integration Services (SSIS) incluye desde hace mucho una transformación de dimensión de cambio lento.
- La guía de Microsoft sobre los esquemas de estrella en Power BI trata las dimensiones de cambio lento de tipo 1 y de tipo 2.
- Los almacenes de datos al estilo Kimball en el comercio minorista, la banca, los seguros y la sanidad usan de forma rutinaria dimensiones de clientes, productos y proveedores de tipo 2.

## Patrones relacionados

- [Esquema de estrella](../esquema-de-estrella/): el modelo dimensional cuyas dimensiones mantienen las técnicas de SCD.
- [Esquema de copo de nieve](../esquema-de-copo-de-nieve/): dimensiones normalizadas, donde el versionado debe coordinarse entre varias tablas.
- [Tabla temporal](../tabla-temporal/): historia operativa mantenida por la base de datos según el tiempo de transacción, en lugar de fechas efectivas mantenidas por la carga.
- [Datos bitemporales](../datos-bitemporales/): dos líneas de tiempo, para cuando las correcciones deben distinguirse de los cambios reales.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): una fuente precisa de los cambios de origen que hace más exactas las fechas efectivas de tipo 2.
- [Bóveda de datos](../bóveda-de-datos/): conserva la historia cruda, de solo inserción, en satélites, a partir de los cuales a menudo se derivan las dimensiones SCD.
- [Lakehouse de datos](../lakehouse-de-datos/): un hogar moderno común para los modelos dimensionales y su historia.

## Referencias y lecturas adicionales

- Ralph Kimball y Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3.ª edición, Wiley, 2013. La referencia estándar de los tipos de SCD del 0 al 7. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Ralph Kimball, «Slowly Changing Dimensions», Kimball Group, 2008. <https://www.kimballgroup.com/2008/08/slowly-changing-dimensions/>
- Kimball Group, «Type 2: Add New Row», Kimball Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/type-2/>
- Kimball Group, «Dimensional Modeling Techniques». <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/>
- Documentación de dbt, «Snapshots». <https://docs.getdbt.com/docs/build/snapshots>
- Microsoft, «Understand star schema and the importance for Power BI». <https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Wikipedia, «Slowly changing dimension». <https://en.wikipedia.org/wiki/Slowly_changing_dimension>
