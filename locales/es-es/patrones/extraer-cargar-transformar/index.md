---
title: Extraer, cargar, transformar
slug: extraer-cargar-transformar
category: data
kind: pattern
summary: Copia primero los datos crudos de la fuente a la plataforma destino, y luego transfórmalos ahí, usando el cómputo propio del destino y código de transformación versionado.
aliases:
  - ELT
  - Extracción
  - carga y transformación
  - Extract
  - Load
  - Transform
tags:
  - data-pipelines
  - data-warehousing
  - analytics-engineering
  - cloud
related:
  - extraer-transformar-cargar
  - lago-de-datos
  - lakehouse-de-datos
  - arquitectura-medallón
  - captura-de-datos-de-cambios
  - esquema-de-estrella
  - vista-materializada
  - procesamiento-de-flujos
---
# Extraer, cargar, transformar

## Resumen

Extraer, cargar, transformar (ELT) reordena el pipeline clásico: extraes los datos de las fuentes y los cargas en el destino casi tal cual, y luego ejecutas las transformaciones dentro del destino, normalmente como SQL, para construir tablas limpias y modeladas encima de las crudas. Los datos crudos siguen disponibles, así que puedes cambiar o añadir modelos después sin volver a las fuentes. ELT se convirtió en lo predeterminado para los almacenes de datos en la nube y los lakehouses porque su almacenamiento es barato y su cómputo es elástico.

## También conocido como

ELT. Algunos equipos llaman al trabajo de transformación dentro del almacén de datos «ingeniería analítica» (analytics engineering), por el rol que surgió alrededor de herramientas como dbt.

## Intención

Desacoplar el ingreso de los datos de la decisión sobre qué significan, para que la ingesta sea simple y genérica y toda la lógica de negocio viva como transformaciones versionadas y que se pueden probar, ejecutándose donde ya están los datos.

## Problema

Una empresa de software por suscripción ejecuta un proceso nocturno de [Extraer, transformar, cargar](../extraer-transformar-cargar/). Un servicio en Python extrae los clientes, las suscripciones y las facturas del sistema de facturación y de la base de datos del producto, los une y los limpia en un servidor dedicado, y carga una tabla terminada `monthly_recurring_revenue` en el almacén de datos.

Funcionó un tiempo. Luego el equipo de crecimiento quiso el MRR desglosado por canal de adquisición, que vive en la herramienta de marketing y nunca se extrajo. El equipo de finanzas descubrió que el proceso llevaba seis meses tratando las suscripciones pausadas como canceladas y quiso corregir la historia. Ambas solicitudes significaban cambiar código de Python que solo entendía una persona ingeniera, añadir una extracción nueva y hacer un relleno histórico volviendo a leer medio año de datos de la API de facturación, que limita mucho la tasa de solicitudes. Las personas analistas que sabían exactamente lo que querían podían escribir el SQL en una tarde, pero no tenían datos crudos sobre los cuales ejecutarlo: el almacén de datos guardaba solo la tabla final.

El almacén de datos tenía cómputo más que suficiente para hacer las uniones. La restricción era que los datos crudos nunca llegaban a él, y la lógica vivía en un lugar que quienes analizan no podían tocar.

## Contexto y fuerzas

- **El cómputo del destino es elástico y lo bastante barato.** Los almacenes de datos columnares modernos y los lakehouses escalan horizontalmente para el SQL pesado.
- **El almacenamiento es económico.** Conservar copias crudas de cada tabla de origen es asequible.
- **Los requisitos cambian más rápido que los pipelines.** Las preguntas nuevas necesitan datos que nadie ha modelado todavía.
- **Quienes analizan conocen SQL y el negocio.** Dejar que sean dueños de las transformaciones elimina una entrega de manos.
- **El gobierno sigue importando.** Los datos crudos en el destino incluyen datos personales y deben tener control de acceso.
- **El SQL sin control se expande.** Sin estructura, cientos de vistas ad hoc dependen unas de otras de formas no documentadas.

## Solución

Divide el pipeline en dos partes poco acopladas.

- **Extraer y cargar (EL).** Conectores genéricos copian las tablas de origen, las respuestas de API o los flujos de eventos a un área cruda del destino, con cambios mínimos: sin lógica de negocio, solo mapeo de tipos y metadatos como el momento de carga y la fuente. Las cargas son de solo anexión o fusionan sobre una clave primaria, a menudo alimentadas por la [Captura de datos de cambios](../captura-de-datos-de-cambios/).
- **Transformar (T).** Un conjunto de modelos de transformación, cada uno una consulta SQL (o código de dataframes) que lee los datos crudos o modelos anteriores y materializa una tabla o una vista. Los modelos forman un [grafo acíclico dirigido](https://en.wikipedia.org/wiki/Directed_acyclic_graph). Están bajo control de versiones, pasan por revisión de código, se prueban con aserciones sobre los datos y un orquestador los ejecuta dentro del destino.

Los modelos suelen organizarse en capas: los modelos de *staging* renombran y tipan las columnas crudas una a una con las fuentes; los modelos *intermedios* unen y aplican las reglas de negocio; los modelos de *mart* presentan los hechos y las dimensiones terminados, a menudo como un [Esquema de estrella](../esquema-de-estrella/). La misma organización en capas se llama bronce, plata y oro en la [Arquitectura medallón](../arquitectura-medallón/).

Los participantes son los conectores de las fuentes, la zona cruda, los modelos de transformación, las pruebas de datos, el orquestador que ejecuta los modelos en orden de dependencia y los consumidores que leen los marts. Como los datos crudos se conservan, un cambio de lógica es un cambio de código seguido de una reconstrucción de los modelos afectados, no una nueva extracción.

## Estructura

```mermaid
flowchart LR
    B[Billing API] --> EL[Extract and load connectors]
    P[(Product DB)] --> EL
    M[Marketing tool] --> EL
    subgraph Warehouse
        EL --> RAW[(raw.*)]
        RAW --> STG[staging models]
        STG --> INT[intermediate models]
        INT --> MART[(marts: fct_mrr, dim_customer)]
        TEST[data tests] -.assert.-> STG
        TEST -.assert.-> MART
    end
    MART --> BI[Dashboards and notebooks]
```

Los conectores depositan los datos crudos sin lógica de negocio. Todo lo que sigue después de esa línea ocurre en el almacén de datos: los modelos de staging normalizan los nombres y los tipos, los modelos intermedios aplican las reglas y los marts sirven a los consumidores. Las pruebas se ejecutan después de cada capa, y un fallo impide que los modelos aguas abajo se reconstruyan sobre datos malos.

## Ejemplo

El TypeScript de abajo muestra ambas mitades. Un cargador genérico deposita filas JSON crudas con metadatos de carga. Después un pequeño ejecutor ejecuta los modelos SQL en orden de dependencia dentro del almacén de datos y ejecuta las pruebas de datos después de cada uno. Los equipos reales suelen usar una herramienta como dbt para la segunda mitad; el código muestra lo que hace una herramienta así.

```typescript
interface Warehouse {
  execute(sql: string, params?: unknown[]): Promise<void>;
  queryScalar<T>(sql: string): Promise<T>;
}

// Extract and load: no business logic, only metadata.
export async function loadRaw(wh: Warehouse, source: string, table: string, records: object[]): Promise<number> {
  if (records.length === 0) return 0;
  const loadedAt = new Date().toISOString();
  const rows = records.map((r) => [JSON.stringify(r), source, loadedAt]);
  await wh.execute(
    `insert into raw.${table} (payload, _source, _loaded_at)
     select parse_json(column1), column2, column3::timestamp_tz
     from values ${rows.map(() => "(?, ?, ?)").join(", ")}`,
    rows.flat(),
  );
  return rows.length;
}

interface Model {
  name: string;               // schema-qualified target, for example "marts.fct_mrr"
  dependsOn: string[];
  sql: string;                // a select statement
  tests: { description: string; failingRowsSql: string }[];
}

const models: Model[] = [
  {
    name: "staging.stg_subscriptions",
    dependsOn: [],
    sql: `select payload:id::string as subscription_id,
                  payload:customer::string as customer_id,
                  payload:status::string as status,
                  payload:plan_amount_cents::int as amount_cents,
                  payload:interval::string as billing_interval,
                  _loaded_at
           from raw.billing_subscriptions
           qualify row_number() over (partition by payload:id order by _loaded_at desc) = 1`,
    tests: [{ description: "subscription_id is unique and not null",
      failingRowsSql: "select subscription_id from staging.stg_subscriptions group by 1 having count(*) > 1 or subscription_id is null" }],
  },
  {
    name: "marts.fct_mrr",
    dependsOn: ["staging.stg_subscriptions"],
    // Paused subscriptions are not churned: fixed here, and history rebuilds from raw.
    sql: `select customer_id,
                  sum(case billing_interval when 'year' then amount_cents / 12 else amount_cents end) as mrr_cents
           from staging.stg_subscriptions
           where status in ('active', 'past_due', 'paused')
           group by customer_id`,
    tests: [{ description: "mrr is never negative",
      failingRowsSql: "select * from marts.fct_mrr where mrr_cents < 0" }],
  },
];

function topologicalOrder(all: Model[]): Model[] {
  const byName = new Map(all.map((m) => [m.name, m]));
  const done = new Set<string>();
  const visiting = new Set<string>();
  const order: Model[] = [];
  const visit = (m: Model): void => {
    if (done.has(m.name)) return;
    if (visiting.has(m.name)) throw new Error(`cycle at ${m.name}`);
    visiting.add(m.name);
    for (const dep of m.dependsOn) {
      const d = byName.get(dep);
      if (!d) throw new Error(`${m.name} depends on unknown model ${dep}`);
      visit(d);
    }
    visiting.delete(m.name);
    done.add(m.name);
    order.push(m);
  };
  all.forEach(visit);
  return order;
}

export async function runTransformations(wh: Warehouse, all: Model[]): Promise<void> {
  for (const model of topologicalOrder(all)) {
    // Build in a temporary table, test it, then swap, so readers never see a broken model.
    const tmp = `${model.name}__next`;
    await wh.execute(`create or replace table ${tmp} as ${model.sql}`);
    for (const test of model.tests) {
      const failing = await wh.queryScalar<number>(
        `select count(*) from (${test.failingRowsSql.replaceAll(model.name, tmp)})`);
      if (failing > 0) throw new Error(`${model.name}: test failed (${test.description}), ${failing} rows`);
    }
    await wh.execute(`create table if not exists ${model.name} like ${tmp}`); // first run
    await wh.execute(`alter table ${tmp} swap with ${model.name}`);
  }
}

// Usage in a scheduled job
declare const warehouse: Warehouse;
declare function fetchSubscriptionsChangedSince(since: string): Promise<object[]>;

const changed = await fetchSubscriptionsChangedSince("2026-12-10T00:00:00Z");
await loadRaw(warehouse, "billing-api", "billing_subscriptions", changed);
await runTransformations(warehouse, models);
```

El cargador no sabe nada de suscripciones, que es por lo que un solo conector puede servir a docenas de fuentes. Todo el significado vive en los modelos: la corrección de las suscripciones pausadas es un cambio de una línea en `marts.fct_mrr`, revisado como cualquier código, y la siguiente ejecución reconstruye la historia a partir de los datos crudos que ya están en el almacén de datos. El dialecto de SQL que se muestra se parece al de Snowflake; la forma es la misma en BigQuery, Redshift, Databricks SQL o DuckDB. El ejecutor de pruebas cambia el nombre del modelo por su tabla temporal, una simplificación que una herramienta real resuelve con referencias adecuadas.

## Cuándo usarlo

- Tu destino es un almacén de datos en la nube o un lakehouse que puede guardar datos crudos de forma barata y escalar el cómputo para las transformaciones.
- Los requisitos cambian a menudo, y quieres responder preguntas nuevas a partir de datos ya cargados en lugar de construir extracciones nuevas.
- Las personas analistas o ingenieras analíticas que saben SQL deberían ser dueñas de la lógica de negocio, con revisión de código y pruebas.
- Necesitas reconstruir la historia después de cambios de lógica sin volver a leer fuentes lentas o con límites de tasa.
- Ingieres muchas fuentes con conectores listos para usar y quieres que la ingesta siga siendo genérica.

## Cuándo no usarlo

- Las regulaciones o los contratos prohíben guardar ciertos datos crudos en la plataforma analítica; enmascáralos o descártalos antes de cargar, lo que es [Extraer, transformar, cargar](../extraer-transformar-cargar/) (ETL), al menos para esos campos.
- El destino no puede transformar datos, o su cómputo es escaso y está compartido con cargas de trabajo sensibles a la latencia.
- Las transformaciones necesitan lógica que el SQL expresa mal, como analizar formatos binarios o llamar a modelos de aprendizaje automático fila por fila; haz eso antes de cargar o en un motor separado.
- Necesitas frescura de menos de un segundo en los datos derivados; usa [Procesamiento de flujos](../procesamiento-de-flujos/), posiblemente cargando su salida en el almacén de datos.
- Los volúmenes de datos son diminutos y unas cuantas vistas sobre una réplica operativa bastarían.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los datos crudos se conservan, así que los modelos nuevos y los rellenos históricos no necesitan volver a extraer | Los datos crudos, incluidos los personales, ahora viven en el destino y deben gobernarse |
| La ingesta es genérica y simple; la lógica vive en un solo lugar | Las facturas de cómputo del almacén de datos pueden crecer rápido con modelos descuidados |
| Las transformaciones son SQL, versionado, revisado y probado | Los grafos de modelos grandes resultan difíciles de entender sin herramientas de linaje |
| Usa el motor escalable del destino en lugar de un servidor separado | Acopla el código de transformación al dialecto de SQL de una sola plataforma |
| Quienes analizan pueden ser dueños de la lógica de negocio y cambiarla directamente | Los datos malos se depositan antes de revisarse, así que las pruebas deben proteger los marts |

La tensión central está entre la flexibilidad y el control. ELT mantiene abiertas todas las opciones: los datos crudos están ahí, y cualquiera con SQL puede construir sobre ellos. Esa misma apertura significa que datos crudos, sin validar y posiblemente sensibles quedan en tu plataforma analítica, y que el código de transformación puede expandirse sin control. La respuesta es conservar la flexibilidad de ELT pero añadir estructura: acceso restringido a los esquemas crudos, un grafo de modelos en capas, pruebas que bloqueen la promoción y monitorización de costes por modelo.

## Notas de implementación

- **Mantén tontos a los cargadores.** En el momento en que un conector empieza a aplicar reglas de negocio, tienes dos lugares donde buscar la lógica.
- **Registra los metadatos de carga.** Las columnas `_source` y `_loaded_at` hacen posibles la deduplicación, la depuración y los modelos incrementales.
- **Deduplica en staging.** Las cargas suelen ser al menos una vez; elige la versión más reciente por clave en la capa de staging.
- **Restringe los esquemas crudos.** Solo el pipeline y unas cuantas personas ingenieras deberían leer `raw.*`; los consumidores leen los marts.
- **Usa modelos incrementales para las tablas grandes.** Reconstruir cada noche una tabla de hechos de mil millones de filas es un desperdicio; procesa solo las particiones nuevas, y programa reconstrucciones completas periódicas.
- **Prueba antes de intercambiar.** Las pruebas de unicidad, no nulos, integridad referencial y valores aceptados deberían impedir que un modelo reemplace la versión actual.
- **Vigila la factura.** Etiqueta las consultas por modelo y revisa con regularidad las más caras.

## Usos conocidos

- dbt (data build tool) popularizó los modelos de ELT basados en SQL y bajo control de versiones, con pruebas y documentación.
- Conectores gestionados como Fivetran y Airbyte implementan la mitad de extraer y cargar para cientos de fuentes.
- Los almacenes de datos en la nube, incluidos Snowflake, Google BigQuery, Amazon Redshift y Databricks SQL, son destinos comunes de ELT.
- Microsoft Fabric y Azure Synapse Analytics documentan pipelines de ELT que cargan en un lago o un almacén de datos y transforman con SQL o Spark.

## Patrones relacionados

- [Extraer, transformar, cargar](../extraer-transformar-cargar/): el orden original, que transforma antes de cargar; elígelo cuando los datos crudos no deban llegar al destino.
- [Arquitectura medallón](../arquitectura-medallón/): una convención de capas (bronce, plata, oro) para el ELT sobre lakehouses.
- [Lago de datos](../lago-de-datos/) y [Lakehouse de datos](../lakehouse-de-datos/): destinos comunes de ELT que guardan datos crudos de forma barata.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): una forma de bajo impacto de alimentar continuamente el paso de carga.
- [Esquema de estrella](../esquema-de-estrella/): una forma común para los modelos de mart de ELT.
- [Vista materializada](../vista-materializada/): lo que en la práctica es cada modelo de ELT, materializado dentro del almacén de datos.
- [Procesamiento de flujos](../procesamiento-de-flujos/): la alternativa cuando la frescura del ELT por lotes no basta.

## Referencias y lecturas adicionales

- Joe Reis y Matt Housley, *Fundamentals of Data Engineering*, O'Reilly Media, 2022, que compara a fondo ETL y ELT. <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- dbt Labs, «What is dbt?», documentación de dbt. <https://docs.getdbt.com/docs/introduction>
- Microsoft, «Extract, transform, load (ETL)», Azure Architecture Center, que también cubre ELT. <https://learn.microsoft.com/en-us/azure/architecture/data-guide/relational-data/etl>
- Ralph Kimball y Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3.ª edición, Wiley, 2013, para el modelado de la capa de marts en el que ELT todavía se apoya. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 10, «Batch Processing». <https://dataintensive.net/>
- Wikipedia, «Extract, load, transform». <https://en.wikipedia.org/wiki/Extract,_load,_transform>
- Wikipedia, «Extract, transform, load». <https://en.wikipedia.org/wiki/Extract,_transform,_load>
