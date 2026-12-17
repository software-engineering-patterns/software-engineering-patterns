---
title: Extraer, transformar, cargar
slug: extraer-transformar-cargar
category: data
kind: pattern
summary: Saca los datos de los sistemas de origen, límpialos y dales forma en un paso de procesamiento separado, y solo entonces escribe el resultado terminado en el almacén destino.
aliases:
  - ETL
  - Extracción
  - transformación y carga
  - Extract
  - Transform
  - Load
tags:
  - data-pipelines
  - data-warehousing
  - batch
  - integration
related:
  - extraer-cargar-transformar
  - esquema-de-estrella
  - dimensión-de-cambio-lento
  - captura-de-datos-de-cambios
  - tuberías-y-filtros
  - lago-de-datos
  - procesamiento-de-flujos
  - traductor-de-mensajes
---
# Extraer, transformar, cargar

## Resumen

Extraer, transformar, cargar (ETL) mueve los datos de los sistemas operativos a un almacén analítico en tres pasos: leerlos de las fuentes, transformarlos en un motor dedicado fuera del destino (limpiar, conformar, unir, agregar) y cargar solo el resultado terminado y modelado. El destino nunca ve los datos crudos de la fuente. ETL ha sido la columna vertebral de los [almacenes de datos](https://en.wikipedia.org/wiki/Data_warehouse) desde la década de 1990 y sigue siendo la forma correcta cuando el destino es caro, estricto o no debe guardar datos crudos.

## También conocido como

ETL. Cuando las transformaciones se ejecutan dentro del destino después de cargar, el patrón se convierte en [Extraer, cargar, transformar](../extraer-cargar-transformar/) (ELT), que tiene su propia página.

## Intención

Entregar datos consistentes, conformados y listos para el análisis a un almacén destino haciendo todo el trabajo de reformado y de calidad en una etapa controlada antes de escribir cualquier cosa.

## Problema

Una tienda de muebles vende a través de su tienda web, un sistema de punto de venta en cuarenta tiendas y un socio de marketplace. Cada sistema registra las ventas de forma distinta. La tienda web guarda los precios en céntimos sin impuestos; las tiendas registran euros con impuestos incluidos como decimal; el marketplace envía un CSV nocturno con sus propios códigos de producto y marcas de tiempo locales. La clientela aparece en los tres con identificadores distintos.

El equipo de finanzas quiere un solo informe de ventas: ingresos por categoría de producto, región y semana, sin impuestos, en una sola moneda. Una persona analista intenta construirlo consultando directamente los tres sistemas. Las consultas son lentas y dañan la base de datos del punto de venta durante el horario de las tiendas. Cada informe reimplementa las reglas de impuestos y de moneda de forma un poco distinta, así que dos informes de la misma semana no coinciden. Los códigos de producto del marketplace no coinciden con el catálogo, así que una quinta parte de los ingresos del marketplace cae en «desconocido». Nadie puede decir qué informe es el correcto.

La organización necesita un solo lugar donde las reglas de «ingresos netos», «producto» y «región» se apliquen una vez, y un almacén destino que guarde solo datos limpios y conformados en los que quienes analizan puedan confiar.

## Contexto y fuerzas

- **Las fuentes son heterogéneas.** Hay que reconciliar esquemas, codificaciones, unidades, zonas horarias e identificadores distintos.
- **Hay que proteger los sistemas operativos.** Las lecturas analíticas pesadas durante el horario de negocio degradan los sistemas que atienden a la clientela.
- **El destino es estricto o costoso.** Un almacén de datos tradicional puede cobrar por cómputo, hacer cumplir esquemas o estar compartido por muchas personas usuarias que nunca deben ver datos a medio procesar.
- **Algunos datos no deben llegar al destino.** Los datos personales pueden necesitar enmascararse, y las regulaciones pueden prohibir copiar registros crudos a la analítica.
- **Las reglas cambian.** El tratamiento de impuestos, los mapeos de categorías y las reglas de moneda evolucionan, y la historia puede necesitar reprocesarse.
- **Frescura frente a coste.** Ejecutar a menudo es caro; ejecutar rara vez deja los datos desactualizados.

## Solución

Divide el pipeline en tres etapas distintas con un área de preparación en medio.

- **Extraer** lee de cada fuente con el menor impacto posible, preferiblemente de forma incremental: solo las filas cambiadas desde la última ejecución, usando una columna de fecha de actualización, un registro de cambios o la [Captura de datos de cambios](../captura-de-datos-de-cambios/). Las extracciones crudas se depositan en un área de preparación (archivos o tablas de preparación) que las personas usuarias del destino no pueden ver.
- **Transformar** se ejecuta en un motor fuera del destino, como un servidor de ETL dedicado, un clúster de Spark o código de aplicación. Analiza, valida, deduplica, convierte unidades, mapea los códigos a un vocabulario compartido (conformación), busca o crea las claves sustitutas de las dimensiones, gestiona la [Dimensión de cambio lento](../dimensión-de-cambio-lento/) y calcula los valores derivados. Las filas que fallan la validación van a un área de rechazos con un motivo.
- **Cargar** escribe los registros terminados en el modelo destino, normalmente un [Esquema de estrella](../esquema-de-estrella/) de tablas de hechos y de dimensiones, usando cargas masivas y un intercambio atómico o una fusión para que quienes leen vean los datos antiguos o los nuevos, nunca una mezcla.

Los participantes son los conectores de las fuentes, el área de preparación, el motor de transformación, el almacén de rechazos, el destino y un orquestador que programa las ejecuciones, rastrea las marcas de nivel máximo y reintenta los pasos fallidos. Ralph Kimball y Joe Caserta describen este flujo como extraer, limpiar, conformar y entregar, que es una lista de verificación más fina y útil para la etapa de transformación.

## Estructura

```mermaid
flowchart LR
    S1[(Web shop DB)] --> E[Extract]
    S2[(Point-of-sale DB)] --> E
    S3[Marketplace CSV] --> E
    E --> ST[(Staging area)]
    ST --> T[Transform engine: clean, conform, key lookup]
    T --> RJ[(Rejected rows)]
    T --> L[Load: bulk insert and swap]
    L --> W[(Warehouse: star schema)]
    O[Orchestrator] -.schedules and tracks watermarks.-> E
    O -.-> T
    O -.-> L
```

El orquestador inicia cada ejecución y recuerda hasta dónde llegó en cada fuente. La extracción copia las filas cambiadas a la preparación, el motor de transformación produce filas conformadas o rechazos, y la carga escribe las filas conformadas en el almacén de datos en un solo paso atómico. El almacén de datos guarda solo datos modelados; el desorden se queda aguas arriba.

## Ejemplo

El TypeScript de abajo es un proceso de ETL nocturno para la tabla de hechos de ventas. La extracción es incremental por fuente, la transformación es pura y se puede probar, y la carga escribe en una partición de preparación y la intercambia.

```typescript
interface WebOrderLine { orderId: string; sku: string; qty: number; unitPriceCentsExTax: number; customerEmail: string; placedAtUtc: string; updatedAt: string }
interface StoreSale { receiptNo: string; storeId: string; productCode: string; qty: number; totalEurIncTax: string; soldAtLocal: string; storeTz: string }

interface SalesFact {
  dateKey: number;      // yyyymmdd
  productKey: number;   // surrogate key from dim_product
  regionKey: number;
  channel: "web" | "store";
  quantity: number;
  netRevenueCents: number;
  sourceRef: string;    // for lineage and deduplication
}

interface Rejected { source: string; ref: string; reason: string }

interface Dimensions {
  productKeyBySku(sku: string): number | undefined;
  productKeyByStoreCode(code: string): number | undefined;
  regionKeyForStore(storeId: string): number | undefined;
  regionKeyForWeb(): number;
  vatRateFor(productKey: number, date: Date): number;   // for example 0.21
}

const toDateKey = (d: Date): number =>
  d.getUTCFullYear() * 10_000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();

function localToUtc(local: string, timeZone: string): Date {
  // Interpret wall-clock time in the store's zone (ignores the ambiguous hour at DST changes).
  const guess = new Date(`${local}Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(guess).map((p) => [p.type, p.value]),
  );
  const wallAtGuess = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return new Date(guess.getTime() - (wallAtGuess - guess.getTime()));
}

export function transformWeb(rows: WebOrderLine[], dims: Dimensions): { facts: SalesFact[]; rejects: Rejected[] } {
  const facts: SalesFact[] = [];
  const rejects: Rejected[] = [];
  for (const r of rows) {
    const productKey = dims.productKeyBySku(r.sku);
    if (productKey === undefined) { rejects.push({ source: "web", ref: r.orderId, reason: `unknown sku ${r.sku}` }); continue; }
    if (r.qty <= 0) { rejects.push({ source: "web", ref: r.orderId, reason: "non-positive quantity" }); continue; }
    facts.push({
      dateKey: toDateKey(new Date(r.placedAtUtc)),
      productKey,
      regionKey: dims.regionKeyForWeb(),
      channel: "web",
      quantity: r.qty,
      netRevenueCents: r.qty * r.unitPriceCentsExTax,
      sourceRef: `web:${r.orderId}:${r.sku}`,
      // customerEmail is deliberately dropped: personal data never reaches the warehouse.
    });
  }
  return { facts, rejects };
}

export function transformStore(rows: StoreSale[], dims: Dimensions): { facts: SalesFact[]; rejects: Rejected[] } {
  const facts: SalesFact[] = [];
  const rejects: Rejected[] = [];
  for (const r of rows) {
    const productKey = dims.productKeyByStoreCode(r.productCode);
    const regionKey = dims.regionKeyForStore(r.storeId);
    if (productKey === undefined || regionKey === undefined) {
      rejects.push({ source: "store", ref: r.receiptNo, reason: "unmapped product or store" });
      continue;
    }
    const soldAt = localToUtc(r.soldAtLocal, r.storeTz);
    const grossCents = Math.round(Number.parseFloat(r.totalEurIncTax) * 100);
    const net = Math.round(grossCents / (1 + dims.vatRateFor(productKey, soldAt)));
    facts.push({
      dateKey: toDateKey(soldAt), productKey, regionKey, channel: "store",
      quantity: r.qty, netRevenueCents: net, sourceRef: `store:${r.storeId}:${r.receiptNo}:${r.productCode}`,
    });
  }
  return { facts, rejects };
}

interface Warehouse {
  bulkInsert(table: string, rows: SalesFact[]): Promise<void>;
  mergeInto(target: string, staging: string, keyColumn: "sourceRef"): Promise<number>;
  truncate(table: string): Promise<void>;
}
interface Sources {
  webLinesChangedSince(since: string): Promise<WebOrderLine[]>;
  storeSalesForBusinessDate(date: string): Promise<StoreSale[]>;
}
interface JobState { get(key: string): Promise<string>; set(key: string, value: string): Promise<void> }

export async function runNightlySalesEtl(src: Sources, dims: Dimensions, wh: Warehouse, state: JobState,
  saveRejects: (r: Rejected[]) => Promise<void>, businessDate: string): Promise<void> {
  // Extract: incremental web lines, one business day of store sales (read from a replica).
  const since = await state.get("web.highWaterMark");
  const [webRows, storeRows] = await Promise.all([src.webLinesChangedSince(since), src.storeSalesForBusinessDate(businessDate)]);

  // Transform: outside the warehouse, pure functions.
  const web = transformWeb(webRows, dims);
  const store = transformStore(storeRows, dims);

  // Load: stage, then merge atomically on sourceRef so reruns are safe.
  await wh.truncate("stg_fact_sales");
  await wh.bulkInsert("stg_fact_sales", [...web.facts, ...store.facts]);
  const merged = await wh.mergeInto("fact_sales", "stg_fact_sales", "sourceRef");
  await saveRejects([...web.rejects, ...store.rejects]);

  const newMark = webRows.reduce((max, r) => (r.updatedAt > max ? r.updatedAt : max), since);
  await state.set("web.highWaterMark", newMark); // only after a successful load
  console.info(`fact_sales: merged ${merged}, rejected ${web.rejects.length + store.rejects.length}`);
}
```

Las funciones de transformación reciben arrays simples y devuelven arrays simples, así que las pruebas unitarias no necesitan una base de datos. La fusión con clave en `sourceRef` hace seguro volver a ejecutar el proceso después de un fallo, y la marca de nivel máximo se mueve solo después de que la carga tiene éxito. Los datos personales (`customerEmail`) se quitan en la etapa de transformación, así que nunca llegan al almacén de datos; con ELT llegarían ahí primero.

## Cuándo usarlo

- El destino es un almacén de datos o una base de datos donde el cómputo es caro, los esquemas son estrictos o muchas personas usuarias solo deben ver datos terminados.
- Los datos personales o regulados deben enmascararse, tokenizarse o descartarse antes de llegar al almacén analítico.
- Las fuentes necesitan limpieza, análisis o reconciliación pesados que son incómodos en SQL, como archivos de ancho fijo, extracciones de mainframe o CSV desordenados.
- Cargas en un destino que no puede transformar datos por sí mismo, como un índice de búsqueda, una base de datos de informes o una aplicación SaaS.
- La frescura por lotes (cada hora o diaria) basta, y valoras una ejecución predecible y auditable por periodo.

## Cuándo no usarlo

- Tu destino es un almacén de datos en la nube moderno o un lakehouse con cómputo barato y elástico, y quienes analizan quieren iterar sobre las transformaciones en SQL. [Extraer, cargar, transformar](../extraer-cargar-transformar/) suele ser más flexible.
- Necesitas resultados segundos después de que ocurran los eventos; usa [Procesamiento de flujos](../procesamiento-de-flujos/).
- Quieres conservar la historia cruda para volver a derivar modelos después y no tienes una razón de cumplimiento para evitar guardarla; deposita los datos crudos en un [Lago de datos](../lago-de-datos/) o usa ELT.
- La «transformación» es una copia directa. Una herramienta de replicación o la captura de datos de cambios es más simple que un proceso de ETL.
- Una sola aplicación es dueña tanto de la fuente como del consumidor; una [Vista materializada](../vista-materializada/) o un modelo de lectura pueden bastar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El destino guarda solo datos limpios, conformados y modelados | Los datos crudos no se conservan en el destino, así que las preguntas nuevas pueden necesitar una extracción nueva |
| Los datos sensibles pueden quitarse antes de guardarse | Un motor de transformación separado que construir, operar y escalar |
| El procesamiento pesado no consume cómputo del destino | La lógica a menudo vive en herramientas o en código que quienes analizan no pueden cambiar fácilmente |
| Los rechazos y las comprobaciones de calidad de datos ocurren en un solo lugar controlado | Las ventanas de lotes añaden latencia, y los procesos largos pueden excederlas |
| Herramientas, prácticas y guías de modelado dimensional maduras | Reprocesar la historia después de un cambio de reglas requiere volver a extraer de las fuentes |

La tensión central está entre el control y la flexibilidad. ETL decide por adelantado qué contendrá el destino y garantiza su calidad, que es exactamente lo que quieres para un informe financiero gobernado y exactamente lo que te frena cuando una persona analista hace una pregunta que nadie modeló. Si tu destino puede guardar barato los datos crudos y ejecutar las transformaciones por sí mismo, gran parte del control puede moverse al destino sin perder calidad, y ese es el intercambio de ELT.

## Notas de implementación

- **Extrae de forma incremental.** Las extracciones completas son más lentas cada mes. Usa columnas de fecha de actualización con un solapamiento de seguridad, o la captura de datos de cambios cuando las fuentes la admitan.
- **Lee de las réplicas.** Apunta la extracción a réplicas de lectura o a copias de seguridad, nunca a la primaria durante las horas punta.
- **Haz idempotentes las cargas.** Fusiona sobre una clave natural o de origen, o reemplaza particiones completas, para que volver a ejecutar no duplique filas (consulta [Receptor idempotente](../receptor-idempotente/)).
- **Mantén puras las transformaciones.** Separa la E/S de la lógica para que las reglas de impuestos, moneda y mapeo se puedan probar unitariamente con datos de prueba.
- **Nunca descartes en silencio las filas malas.** Envíalas a una tabla de rechazos con un motivo y alerta cuando la tasa de rechazos salte.
- **Avanza las marcas de agua al final.** Mueve la marca de nivel máximo solo después de una carga exitosa, o una ejecución fallida pierde datos.
- **Piensa en etapas.** ETL es un pipeline de [Tuberías y filtros](../tuberías-y-filtros/): los pasos pequeños y componibles son más fáciles de volver a ejecutar y de razonar que un solo script gigante.

## Usos conocidos

- Herramientas empresariales de ETL como Informatica PowerCenter, IBM DataStage, Microsoft SQL Server Integration Services (SSIS) y Talend.
- Azure Data Factory y AWS Glue proporcionan ETL gestionado con pasos de transformación basados en código o visuales.
- Los procesos de Apache Spark se usan ampliamente como el motor de transformación para el ETL a gran escala hacia almacenes de datos.
- Los almacenes de datos dimensionales al estilo Kimball han usado ETL para poblar esquemas de estrella desde la década de 1990.

## Patrones relacionados

- [Extraer, cargar, transformar](../extraer-cargar-transformar/): la variante reordenada que carga primero los datos crudos y transforma dentro del destino.
- [Esquema de estrella](../esquema-de-estrella/): el modelo destino más común para las cargas de ETL.
- [Dimensión de cambio lento](../dimensión-de-cambio-lento/): una técnica que aplica el paso de transformación para conservar la historia de las dimensiones.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): un método de extracción eficiente y de bajo impacto.
- [Tuberías y filtros](../tuberías-y-filtros/): el estilo arquitectónico general que sigue un pipeline de ETL.
- [Traductor de mensajes](../traductor-de-mensajes/): el primo, entre los patrones de integración, de la transformación por registro de ETL.
- [Procesamiento de flujos](../procesamiento-de-flujos/): la alternativa continua cuando la latencia de los lotes es demasiado alta.
- [Lago de datos](../lago-de-datos/): una zona de depósito crudo que a menudo se ubica antes o al lado del ETL.

## Referencias y lecturas adicionales

- Ralph Kimball y Joe Caserta, *The Data Warehouse ETL Toolkit: Practical Techniques for Extracting, Cleaning, Conforming, and Delivering Data*, Wiley, 2004. <https://www.wiley.com/en-us/The+Data+Warehouse+ETL+Toolkit%3A+Practical+Techniques+for+Extracting%2C+Cleaning%2C+Conforming%2C+and+Delivering+Data-p-9780764567575>
- Ralph Kimball y Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3.ª edición, Wiley, 2013. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Kimball Group, artículos y consejos de diseño sobre ETL y modelado dimensional. <https://www.kimballgroup.com/>
- Microsoft, «Extract, transform, load (ETL)», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/data-guide/relational-data/etl>
- Joe Reis y Matt Housley, *Fundamentals of Data Engineering*, O'Reilly Media, 2022. <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 3 sobre almacenes de datos y capítulo 10 sobre procesamiento por lotes. <https://dataintensive.net/>
- Wikipedia, «Extract, transform, load». <https://en.wikipedia.org/wiki/Extract,_transform,_load>
