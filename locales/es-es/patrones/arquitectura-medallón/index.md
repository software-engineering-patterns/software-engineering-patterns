---
title: Arquitectura medallón
slug: arquitectura-medallón
category: data
kind: pattern
summary: Organiza los datos de un lago o un lakehouse en capas bronce (cruda), plata (limpia y conformada) y oro (lista para el negocio), y construye cada capa solo a partir de la anterior.
aliases:
  - Arquitectura de varios saltos
  - Capas bronce
  - plata y oro
  - Medallion Architecture
  - Multi-hop architecture
  - Bronze
  - silver
  - gold layers
tags:
  - data-engineering
  - lakehouse
  - data-quality
  - pipelines
related:
  - lakehouse-de-datos
  - lago-de-datos
  - tuberías-y-filtros
  - esquema-de-estrella
  - extraer-cargar-transformar
  - bóveda-de-datos
  - captura-de-datos-de-cambios
  - cuarentena
---
# Arquitectura medallón

## Resumen

La arquitectura medallón organiza los datos analíticos en tres capas de calidad creciente. Bronce guarda los datos crudos exactamente como llegaron, plata guarda los datos que se validaron, deduplicaron y conformaron en entidades limpias, y oro guarda tablas a nivel de negocio construidas para usos específicos como cuadros de mando o características de aprendizaje automático. Cada capa se calcula a partir de la anterior, así que siempre puedes rastrear un número hasta su fuente cruda y reconstruir una capa cuando cambie la lógica.

## También conocido como

Arquitectura de varios saltos (multi-hop architecture); capas bronce, plata y oro (bronze, silver, gold layers). Los diseños de lagos más antiguos usan la misma idea con otros nombres: zonas cruda, estandarizada o limpia, y curada; o de aterrizaje, de preparación y de presentación.

## Intención

Darle a cada conjunto de datos de un [Lago de datos](../lago-de-datos/) o un [Lakehouse de datos](../lakehouse-de-datos/) un lugar claro según su calidad y su propósito, separar las preocupaciones de capturar, limpiar y servir los datos, y hacer explícito y reproducible el camino desde el registro de origen hasta el número del informe.

## Problema

Una empresa de supermercado en línea tiene un lakehouse que creció sin un plan. Los eventos de pedidos se depositan en una tabla llamada `orders`. Un proceso los limpia en `orders_clean`, otro equipo escribe `orders_v2` con reglas de deduplicación distintas, y el cuadro de mando de finanzas lee `orders_final_fixed`, que une los eventos crudos con una lista de productos mantenida a mano. Cuando un proveedor de pagos reenvía un día de webhooks, los ingresos del cuadro de mando saltan un 4 % y nadie puede decir qué tabla introdujo los duplicados.

Cada equipo limpia los mismos datos crudos a su manera, así que «ingresos netos de ayer» tiene tres respuestas. Cuando se corrige un error en la lógica de limpieza, no hay una forma clara de recalcular todo lo que está aguas abajo, porque nadie sabe qué depende de qué. Y como algunos procesos sobrescribieron las tablas crudas en su lugar, los contenidos originales de la primavera pasada ya no están.

## Contexto y fuerzas

- **Trazabilidad.** Quienes auditan y quienes analizan necesitan explicar un número de un informe hasta los registros de origen.
- **Reprocesamiento.** La lógica de limpieza y de negocio va a cambiar; debes poder recalcular sin volver a extraer de fuentes que quizá ya no tengan los datos.
- **Limpieza compartida frente a necesidades locales.** La deduplicación, la corrección de tipos y la conformación de claves deberían ocurrir una vez, mientras que las agregaciones de negocio difieren por consumidor.
- **Frescura frente a coste.** Cada capa extra añade latencia, almacenamiento y cómputo.
- **Propiedad.** Los equipos de plataforma tienden a ser dueños de la ingesta; los equipos de dominio o de analítica son dueños de las definiciones de negocio.
- **Simplicidad.** Una convención de nombres que todos entienden le gana a un esquema sofisticado que solo sigue quien lo creó.

## Solución

Divide las tablas en tres capas y haz cumplir un flujo en un solo sentido: de bronce a plata a oro.

- **Bronce (cruda).** Copias de solo anexión de los datos de origen, con metadatos de ingesta (momento de carga, archivo o desplazamiento de origen, identificador de lote). El esquema es el de la fuente, posiblemente guardado como una cadena cruda o una columna semiestructurada. Aquí no se descarta ni se corrige nada, así que bronce es tu historia que se puede repetir.
- **Plata (limpia y conformada).** Los datos se analizan en tipos adecuados, se validan, se deduplican y se unen a claves conformadas, para que cada tabla represente una entidad o un evento de negocio limpio: clientes, pedidos, pagos. Los registros inválidos van a una tabla de cuarentena en lugar de desaparecer. Plata es donde vive la mayor parte de la lógica reutilizable, y donde los flujos de [Captura de datos de cambios](../captura-de-datos-de-cambios/) se fusionan en tablas de estado actual.
- **Oro (lista para el negocio).** Tablas con forma para el consumo: agregados, esquemas de estrella para la BI (consulta [Esquema de estrella](../esquema-de-estrella/)), tablas de características para el aprendizaje automático y productos de datos para otros equipos. Oro codifica las definiciones de negocio como «ingresos netos» en un solo lugar.

Las capas son una cadena de [Tuberías y filtros](../tuberías-y-filtros/) a nivel de conjuntos de datos. Cada salto es un proceso, por lotes o en streaming, que lee solo de la capa anterior y escribe de forma idempotente en la siguiente.

## Estructura

```mermaid
flowchart LR
    S1[Order service CDC] --> B1
    S2[Payment webhooks] --> B2
    S3[Product catalog export] --> B3
    subgraph Bronze
        B1[(bronze.order_events)]
        B2[(bronze.payment_events)]
        B3[(bronze.catalog_files)]
    end
    subgraph Silver
        O[(silver.orders)]
        P[(silver.payments)]
        C[(silver.products)]
        Q[(silver.quarantine)]
    end
    subgraph Gold
        G1[(gold.daily_revenue)]
        G2[(gold.fact_order_line)]
        G3[(gold.customer_features)]
    end
    B1 --> O
    B2 --> P
    B3 --> C
    B1 -.invalid.-> Q
    B2 -.invalid.-> Q
    O --> G1
    P --> G1
    O --> G2
    C --> G2
    O --> G3
```

Las fuentes se depositan en bronce una a una; en este salto no hay lógica de negocio. El salto a plata aplica la limpieza por entidad y manda los rechazos a cuarentena. El salto a oro une y agrega las entidades de plata en tablas con la forma de cada consumidor. Las flechas nunca van hacia atrás y nunca se saltan plata: una tabla de oro construida directamente desde bronce es la primera señal de que la organización en capas se está deteriorando.

## Ejemplo

El TypeScript de abajo ejecuta los tres saltos para los webhooks de pagos. Una interfaz `Table` representa las tablas del lakehouse (en producción, tablas Delta o Iceberg escritas por Spark o por un motor SQL). El escritor de bronce guarda los contenidos sin tocarlos, el proceso de plata analiza, valida, deduplica y pone en cuarentena, y el proceso de oro agrega los ingresos diarios por moneda.

```typescript
interface Table<Row> {
  append(rows: readonly Row[]): Promise<void>;
  /** Replaces rows whose key matches; inserts the rest. */
  merge(rows: readonly Row[], key: (r: Row) => string): Promise<void>;
  /** Replaces one partition atomically. */
  overwritePartition(partition: string, rows: readonly Row[]): Promise<void>;
  read(filter?: (r: Row) => boolean): Promise<Row[]>;
}

interface BronzePayment {
  payload: string;     // raw JSON as received
  source: string;
  ingestedAt: string;
  batchId: string;
}

interface SilverPayment {
  paymentId: string;
  orderId: string;
  amountMinor: number; // integer cents to avoid float drift
  currency: string;
  status: "captured" | "refunded";
  occurredOn: string;  // YYYY-MM-DD
  sourceBatchId: string;
}

interface QuarantineRow {
  layer: "silver";
  table: string;
  reason: string;
  payload: string;
  batchId: string;
}

interface GoldDailyRevenue {
  day: string;
  currency: string;
  netRevenueMinor: number;
  payments: number;
}

async function landBronze(bronze: Table<BronzePayment>, payloads: string[], batchId: string) {
  const ingestedAt = new Date().toISOString();
  await bronze.append(payloads.map((payload) => ({ payload, source: "psp-webhook", ingestedAt, batchId })));
}

function toSilver(row: BronzePayment): SilverPayment | string {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(row.payload) as Record<string, unknown>;
  } catch {
    return "unparseable JSON";
  }
  const { id, order_id, amount, currency, type, created_at } = data;
  if (typeof id !== "string" || typeof order_id !== "string") return "missing identifiers";
  if (typeof amount !== "number" || !Number.isInteger(amount)) return "amount must be integer minor units";
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return "invalid currency";
  if (type !== "payment.captured" && type !== "payment.refunded") return `unsupported type ${String(type)}`;
  if (typeof created_at !== "string" || Number.isNaN(Date.parse(created_at))) return "invalid timestamp";
  return {
    paymentId: id,
    orderId: order_id,
    amountMinor: amount,
    currency,
    status: type === "payment.captured" ? "captured" : "refunded",
    occurredOn: created_at.slice(0, 10),
    sourceBatchId: row.batchId,
  };
}

async function refineSilver(
  bronze: Table<BronzePayment>,
  silver: Table<SilverPayment>,
  quarantine: Table<QuarantineRow>,
  batchId: string,
) {
  const raw = await bronze.read((r) => r.batchId === batchId);
  const clean = new Map<string, SilverPayment>(); // dedupes webhook redeliveries
  const rejects: QuarantineRow[] = [];
  for (const row of raw) {
    const result = toSilver(row);
    if (typeof result === "string") {
      rejects.push({ layer: "silver", table: "payments", reason: result, payload: row.payload, batchId });
    } else {
      clean.set(`${result.paymentId}:${result.status}`, result);
    }
  }
  await silver.merge([...clean.values()], (p) => `${p.paymentId}:${p.status}`);
  await quarantine.append(rejects);
  return { accepted: clean.size, rejected: rejects.length };
}

async function buildGold(silver: Table<SilverPayment>, gold: Table<GoldDailyRevenue>, day: string) {
  const payments = await silver.read((p) => p.occurredOn === day);
  const byCurrency = new Map<string, GoldDailyRevenue>();
  for (const p of payments) {
    const agg = byCurrency.get(p.currency) ?? { day, currency: p.currency, netRevenueMinor: 0, payments: 0 };
    agg.netRevenueMinor += p.status === "captured" ? p.amountMinor : -p.amountMinor;
    agg.payments += 1;
    byCurrency.set(p.currency, agg);
  }
  // Recomputing the whole day keeps the hop idempotent.
  await gold.overwritePartition(day, [...byCurrency.values()]);
}

// Usage: one micro-batch through all three layers.
async function runPaymentsPipeline(
  tables: {
    bronze: Table<BronzePayment>;
    silver: Table<SilverPayment>;
    quarantine: Table<QuarantineRow>;
    gold: Table<GoldDailyRevenue>;
  },
  webhookPayloads: string[],
) {
  const batchId = crypto.randomUUID();
  await landBronze(tables.bronze, webhookPayloads, batchId);
  const stats = await refineSilver(tables.bronze, tables.silver, tables.quarantine, batchId);
  const affectedDays = new Set(
    (await tables.silver.read((p) => p.sourceBatchId === batchId)).map((p) => p.occurredOn),
  );
  for (const day of affectedDays) await buildGold(tables.silver, tables.gold, day);
  console.log(`batch ${batchId}: ${stats.accepted} accepted, ${stats.rejected} quarantined`);
}
```

Cada salto tiene una sola tarea. Bronce nunca rechaza nada, así que un webhook malformado puede investigarse y repetirse. Plata deduplica los webhooks reenviados con una fusión con clave en el pago y el estado, que es exactamente el error que infló los ingresos en la historia del problema. Oro recalcula particiones de días completos, así que volver a ejecutarlo después de una corrección en plata da la respuesta corregida en lugar de contar dos veces.

## Cuándo usarlo

- Operas un lago o un lakehouse con varias fuentes y consumidores y necesitas una convención compartida sobre dónde viven los datos crudos, limpios y de negocio.
- Necesitas el linaje desde las cifras de los informes hasta los registros crudos de origen, para auditoría o depuración.
- La lógica de limpieza y conformación la comparten muchos consumidores y debería escribirse una sola vez.
- Esperas que cambien las reglas de negocio y quieres reconstruir las tablas aguas abajo a partir de la historia cruda retenida.
- Los equipos necesitan un límite claro de propiedad, por ejemplo, un equipo de plataforma dueño de bronce y plata y equipos de dominio dueños de oro.

## Cuándo no usarlo

- Tienes una fuente y un cuadro de mando. Tres capas triplican los procesos y las tablas por poco beneficio; un solo paso de transformación basta.
- Los requisitos de latencia son de menos de un segundo. Cada salto añade retraso; un pipeline de [Procesamiento de flujos](../procesamiento-de-flujos/) que sirva los resultados directamente encaja mejor.
- Las capas serían ceremoniales. Si plata es una copia de bronce con las columnas renombradas, quítala en lugar de pagar por ella.
- Tu organización ya usa una organización en capas distinta que funciona (por ejemplo, una bóveda cruda, una bóveda de negocio y data marts de [Bóveda de datos](../bóveda-de-datos/)). Renombrar las capas a bronce, plata y oro no aporta nada.
- Reglas estrictas de minimización de datos prohíben retener indefinidamente datos personales crudos, y no tienes un plan para vencer o censurar bronce.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una convención clara y ampliamente entendida para ubicar los conjuntos de datos | Almacenamiento y cómputo extra por cada copia |
| La historia cruda permite repetir y reconstruir todo | Latencia añadida por salto |
| La lógica de limpieza se comparte y se prueba una vez en plata | Las capas no dicen nada sobre cómo modelar los datos dentro de ellas |
| Linaje desde los números de oro hasta los registros de bronce | Fácil de imitar sin entender: las capas se multiplican («platino», «plata-2») sin propósito |
| La calidad mejora de forma predecible a lo largo del flujo | Los datos crudos retenidos aumentan las obligaciones de privacidad y retención |

La tensión central está entre la estructura y la sobrecarga. Tres capas son un valor predeterminado sensato porque separan preocupaciones que de verdad difieren: captura, conformación y consumo. Se convierten en sobrecarga cuando se aplican mecánicamente. Trata las capas como contratos de calidad (bronce está completa, plata es correcta, oro tiene significado) en lugar de como copias obligatorias, y sáltate o fusiona los saltos donde un contrato no aporte nada.

## Notas de implementación

- **Mantén bronce de solo anexión y completa.** Guarda el contenido original, aunque también analices algunas columnas. Registra los desplazamientos o los nombres de archivo de origen para que una fila de bronce pueda rastrearse hasta su origen.
- **Haz idempotente cada salto.** Usa fusiones con claves en identificadores naturales en plata y sobrescrituras de particiones en oro. Volver a ejecutar después de un fallo pasa a ser rutina.
- **Pon en cuarentena, no descartes.** Los registros inválidos van a una tabla de [Cuarentena](../cuarentena/) con el motivo, y alguien es responsable de revisarla. Rastrea la tasa de cuarentena como una métrica de [calidad de datos](https://en.wikipedia.org/wiki/Data_quality).
- **Pon las comprobaciones de calidad de datos en los límites.** Comprueba las expectativas (claves no nulas, rangos válidos, integridad referencial) al escribir plata y oro, y falla o alerta ante las violaciones.
- **Modela dentro de las capas.** La arquitectura medallón trata del flujo, no del modelado. Usa un [Esquema de estrella](../esquema-de-estrella/) o tablas anchas en oro, y considera la [Bóveda de datos](../bóveda-de-datos/) o entidades normalizadas en plata.
- **Procesa de forma incremental.** Lee solo los datos nuevos de bronce (por lote, desplazamiento o fuente de cambios) en lugar de recorrer todo de nuevo, y conserva la capacidad de hacer una reconstrucción completa.
- **Planifica los borrados.** Los borrados por privacidad deben llegar a las tres capas. Mantén los datos personales en unas cuantas columnas y tablas bien conocidas para que puedan encontrarse.

## Usos conocidos

- Databricks documenta la arquitectura medallón como su patrón de diseño recomendado para los datos de un lakehouse, y sus Lakeflow Declarative Pipelines (antes Delta Live Tables) suelen organizarse así.
- Microsoft Fabric recomienda el patrón medallón para los lakehouses de OneLake, con guía sobre lakehouses o espacios de trabajo separados por capa.
- La documentación de Azure Databricks en Microsoft Learn describe las mismas capas y sus expectativas.

## Patrones relacionados

- [Lakehouse de datos](../lakehouse-de-datos/): la plataforma sobre la que más a menudo se aplica la arquitectura medallón.
- [Lago de datos](../lago-de-datos/): el hogar anterior de las zonas cruda, limpia y curada que este patrón renombra y formaliza.
- [Tuberías y filtros](../tuberías-y-filtros/): la forma general del flujo; cada salto es un filtro sobre conjuntos de datos.
- [Esquema de estrella](../esquema-de-estrella/): un modelo típico para las tablas de oro que sirven a la BI.
- [Bóveda de datos](../bóveda-de-datos/): una organización en capas alternativa o complementaria, con una bóveda cruda a menudo colocada en plata.
- [Extraer, cargar, transformar](../extraer-cargar-transformar/): el estilo de carga que supone la arquitectura medallón: depositar primero, transformar dentro de la plataforma.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): una entrada común de bronce que plata fusiona en tablas de estado actual.
- [Cuarentena](../cuarentena/): adonde van los registros que fallan la validación de plata.

## Referencias y lecturas adicionales

- Databricks, «What is the medallion lakehouse architecture?», documentación de Databricks. <https://docs.databricks.com/aws/en/lakehouse/medallion>
- Databricks, «Medallion Architecture», glosario. <https://www.databricks.com/glossary/medallion-architecture>
- Microsoft, «What is the medallion lakehouse architecture?», documentación de Azure Databricks. <https://learn.microsoft.com/en-us/azure/databricks/lakehouse/medallion>
- Microsoft, «Implement medallion lakehouse architecture in Microsoft Fabric», Microsoft Learn. <https://learn.microsoft.com/en-us/fabric/onelake/onelake-medallion-lakehouse-architecture>
- Michael Armbrust, Ali Ghodsi, Reynold Xin y Matei Zaharia, «Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics», CIDR 2021. <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Joe Reis y Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022.
- Martin Fowler, «DataLake», martinfowler.com, 2015. Trata cómo conservar los datos crudos y construir vistas curadas a partir de ellos. <https://martinfowler.com/bliki/DataLake.html>
