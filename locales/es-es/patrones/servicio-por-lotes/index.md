---
title: Servicio por lotes
slug: servicio-por-lotes
category: ai-and-ml
kind: pattern
summary: Ejecuta un modelo sobre un conjunto de datos grande con un calendario, usando infraestructura distribuida de procesamiento de datos, y guarda las predicciones para que las aplicaciones las consulten en lugar de llamar al modelo.
aliases:
  - Predicción por lotes
  - Inferencia fuera de línea
  - Predicciones precalculadas
  - Batch Serving
  - Batch prediction
  - Offline inference
  - Precomputed predictions
tags:
  - machine-learning
  - model-serving
  - batch-processing
  - data-pipelines
related:
  - función-de-servicio-sin-estado
  - predicciones-en-dos-fases
  - pipeline-de-ml
  - almacén-de-características
  - arquitectura-lambda
  - vista-materializada
  - consumidores-en-competencia
  - evaluación-continua-del-modelo
---
# Servicio por lotes

## Resumen

El servicio por lotes califica muchos registros a la vez, de forma asíncrona, usando la misma infraestructura distribuida que usas para los trabajos de datos grandes. En lugar de responder una solicitud a la vez, un trabajo programado lee millones de entradas, ejecuta el modelo sobre ellas en paralelo y escribe las predicciones en una tabla o un almacén. Las aplicaciones después leen los resultados precalculados con una consulta simple, que es rápida y barata, al precio de predicciones que solo son tan frescas como la última ejecución.

## También conocido como

Predicción por lotes (batch prediction), inferencia fuera de línea (offline inference), calificación masiva, predicciones precalculadas (precomputed predictions). Las plataformas en la nube lo venden como «batch transform», «batch endpoints» o «batch prediction jobs».

## Intención

Producir predicciones para un conjunto grande de entradas de forma eficiente y económica cuando ningún llamador necesita una respuesta inmediata, ejecutando la inferencia como un trabajo de [procesamiento por lotes](https://en.wikipedia.org/wiki/Batch_processing) y guardando los resultados para usarlos después.

## Problema

Un negocio de suscripciones quiere una puntuación de abandono para cada uno de sus 6 millones de clientes. El equipo de retención usa las puntuaciones cada mañana para elegir a quién llamar, la plataforma de correo las usa para elegir las variantes de campaña y el equipo de analítica construye paneles semanales con ellas. El modelo ya se ejecuta como un endpoint en línea para la app de soporte.

El primer plan es recorrer la tabla de clientes y llamar al endpoint en línea una vez por cliente. A 20 milisegundos por llamada y unos cientos de solicitudes concurrentes, eso lleva horas, compite con el tráfico en tiempo real de la app de soporte, dispara el escalado automático a docenas de réplicas a las 2:00 y falla a la mitad cuando se reinicia una réplica, sin ningún registro de qué clientes se calificaron. La plataforma de correo, mientras tanto, llama al endpoint por su cuenta para los mismos clientes, así que la misma puntuación se calcula dos veces al día sin razón.

Aquí nadie necesita una puntuación en menos de 100 milisegundos. Necesitan las 6 millones de puntuaciones para las 7:00, calculadas de forma consistente con una sola versión del modelo, al menor coste posible.

## Contexto y fuerzas

- **El rendimiento importa más que la latencia.** El objetivo es terminar millones de predicciones antes de una fecha límite, no responder rápido ninguna en particular.
- **La mayoría de las entradas cambian despacio.** Las características de los clientes, los catálogos de productos y los historiales de las personas usuarias cambian a diario, no cada segundo, así que la predicción de ayer por lo general sigue siendo buena.
- **La infraestructura en línea es la herramienta equivocada.** Los endpoints de solicitud y respuesta están optimizados para la latencia, cargan una sobrecarga por solicitud y se comparten con el tráfico interactivo.
- **Las plataformas de datos están hechas para el trabajo masivo.** Los motores distribuidos leen, particionan y escriben tablas enormes de forma eficiente y se recuperan de los fallos de los trabajadores.
- **Consistencia entre consumidores.** Varios equipos deberían ver la misma puntuación para el mismo cliente el mismo día.
- **Algunas predicciones se necesitan para entradas que nadie ha visto todavía.** Un lote solo puede calificar lo que existe cuando se ejecuta; los clientes nuevos o los artículos nuevos se quedan en los huecos.
- **Los trabajos fallan a la mitad.** Un trabajo largo debe poder reiniciarse sin duplicar ni corromper los resultados.

## Solución

Trata la inferencia como un paso más de un pipeline de datos. Con un calendario, o cuando llegan datos nuevos, un trabajo por lotes:

1. Lee el conjunto completo de entradas a calificar (o solo las que cambiaron) del data warehouse o del data lake.
2. Las particiona y ejecuta el modelo sobre cada partición en paralelo, usando lotes grandes para aprovechar al máximo cada CPU o GPU.
3. Escribe las predicciones con el identificador de la entrada como clave, etiquetadas con la versión del modelo y el identificador de la ejecución, en un almacén.
4. Valida la ejecución (recuentos de filas, distribución de las puntuaciones) y después la publica, para que los consumidores cambien a los resultados nuevos de forma atómica.

Los consumidores ya no llaman al modelo. Consultan la predicción guardada por clave, que es una lectura de base de datos. Para las entradas que faltan en el lote, usan un valor predeterminado, llaman a un modelo en línea como [Alternativa de respaldo](../alternativa-de-respaldo/) o esperan a la siguiente ejecución.

Los participantes son:

- **Programador o disparador**: inicia el trabajo a diario, cada hora o cuando los datos de origen están listos.
- **Lector de entradas**: lee las características a escala, a menudo de las tablas fuera de línea de un [Almacén de características](../almacén-de-características/) para mantenerse consistente con el entrenamiento.
- **Trabajadores de calificación**: cargan el modelo una sola vez y califican particiones en lotes grandes, en paralelo. Distribuir las particiones entre los trabajadores es una aplicación de [Consumidores en competencia](../consumidores-en-competencia/).
- **Almacén de predicciones**: una tabla, un almacén clave-valor o un índice de búsqueda que guarda los resultados con el identificador de la entrada como clave.
- **Publicador**: valida y promueve de forma atómica una ejecución terminada, para que los lectores nunca vean un resultado a medio escribir.
- **Consumidores**: las aplicaciones y los analistas que leen las predicciones guardadas.

El almacén de predicciones es en efecto una [Vista materializada](../vista-materializada/) de «el modelo aplicado a los datos actuales». Como cualquier vista materializada, intercambia frescura por velocidad de lectura.

## Estructura

```mermaid
flowchart LR
    Scheduler[Scheduler: daily at 02:00] --> Job[Batch scoring job]
    Warehouse[(Data warehouse: customer features)] --> Job
    Registry[(Model registry)] --> Job
    Job --> W1[Worker: partition 1]
    Job --> W2[Worker: partition 2]
    Job --> W3[Worker: partition N]
    W1 --> Staging[(Predictions, staged by run id)]
    W2 --> Staging
    W3 --> Staging
    Staging --> Validate[Validate and publish run]
    Validate --> Current[(Current predictions)]
    Current --> Retention[Retention dashboard]
    Current --> Email[Email platform]
    Current --> Support[Support app lookup]
```

El trabajo lee las entradas y una versión fija del modelo, reparte el trabajo entre los trabajadores y escribe en un área de preparación bajo su identificador de ejecución. Solo después de la validación el publicador apunta «actual» a la nueva ejecución. Los consumidores siempre leen de «actual», así que ven el resultado completo de ayer o el resultado completo de hoy, nunca una mezcla.

## Ejemplo

Este trabajo en TypeScript califica clientes por páginas usando paginación por conjunto de claves, ejecuta la inferencia en lotes de tamaño fijo con concurrencia acotada, escribe los resultados de forma idempotente, guarda puntos de control del progreso para que un reinicio continúe donde se quedó y publica la ejecución solo después de una verificación de cordura. En un despliegue real la misma lógica a menudo se ejecuta dentro de un motor distribuido (Spark, Beam o un endpoint por lotes gestionado), con cada trabajador gestionando una partición.

```typescript
export interface CustomerFeatures {
  tenureMonths: number;
  monthlySpendUsd: number;
  supportTickets90d: number;
  daysSinceLastLogin: number;
}

export interface CustomerRow {
  customerId: string;
  features: CustomerFeatures;
}

export interface PredictionRow {
  customerId: string;
  churnProbability: number;
  modelVersion: string;
  runId: string;
  scoredAt: string;
}

export interface CustomerSource {
  // Keyset pagination: stable under concurrent inserts, unlike OFFSET.
  readPage(afterCustomerId: string | undefined, limit: number): Promise<CustomerRow[]>;
}

export interface BatchModel {
  readonly version: string;
  predictBatch(features: readonly CustomerFeatures[]): Promise<number[]>;
}

export interface PredictionStore {
  upsertStaged(rows: readonly PredictionRow[]): Promise<void>; // keyed by (runId, customerId)
  loadCheckpoint(runId: string): Promise<string | undefined>;
  saveCheckpoint(runId: string, lastCustomerId: string): Promise<void>;
  stagedStats(runId: string): Promise<{ count: number; meanProbability: number }>;
  publish(runId: string): Promise<void>; // atomically repoint "current" to this run
}

export interface BatchOptions {
  runId: string;
  pageSize: number;
  batchSize: number;
  concurrency: number;
  expectedMinRows: number;
  meanProbabilityRange: [number, number];
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function mapWithConcurrency<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]!);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function runBatchScoring(
  source: CustomerSource,
  model: BatchModel,
  store: PredictionStore,
  options: BatchOptions,
): Promise<{ scored: number; published: boolean }> {
  let cursor = await store.loadCheckpoint(options.runId); // resume after a crash
  let scored = 0;

  for (;;) {
    const page = await source.readPage(cursor, options.pageSize);
    if (page.length === 0) break;

    const scoredAt = new Date().toISOString();
    await mapWithConcurrency(chunk(page, options.batchSize), options.concurrency, async (batch) => {
      const probabilities = await model.predictBatch(batch.map((row) => row.features));
      await store.upsertStaged(
        batch.map((row, i) => ({
          customerId: row.customerId,
          churnProbability: probabilities[i]!,
          modelVersion: model.version,
          runId: options.runId,
          scoredAt,
        })),
      );
    });

    cursor = page.at(-1)!.customerId;
    await store.saveCheckpoint(options.runId, cursor);
    scored += page.length;
  }

  const stats = await store.stagedStats(options.runId);
  const [low, high] = options.meanProbabilityRange;
  if (stats.count < options.expectedMinRows || stats.meanProbability < low || stats.meanProbability > high) {
    console.error(`Run ${options.runId} failed validation`, stats);
    return { scored, published: false }; // keep serving yesterday's predictions
  }
  await store.publish(options.runId);
  return { scored, published: true };
}
```

El punto de entrada nocturno fija la versión del modelo y deriva el identificador de la ejecución a partir de la fecha, así que volver a ejecutar el trabajo de la misma noche actualiza las mismas filas preparadas en lugar de crear duplicados.

```typescript
declare const warehouse: CustomerSource;
declare const predictions: PredictionStore;
declare function loadModelFromRegistry(name: string, version: string): Promise<BatchModel>;

const asOf = new Date().toISOString().slice(0, 10);
const model = await loadModelFromRegistry("churn", "2026-11-28");

const result = await runBatchScoring(warehouse, model, predictions, {
  runId: `churn-${asOf}-${model.version}`,
  pageSize: 50_000,
  batchSize: 1_024,
  concurrency: 4,
  expectedMinRows: 5_500_000,
  meanProbabilityRange: [0.02, 0.15],
});
console.log(`Scored ${result.scored} customers; published: ${result.published}`);
```

Del lado de la lectura, los consumidores hacen una consulta por clave y deciden qué hacer con los resultados faltantes u obsoletos:

```typescript
interface CurrentPredictions {
  get(customerId: string): Promise<PredictionRow | undefined>;
}

declare const current: CurrentPredictions;

export async function churnScoreFor(customerId: string): Promise<{ score: number; source: "batch" | "default" }> {
  const row = await current.get(customerId);
  const ageHours = row ? (Date.now() - Date.parse(row.scoredAt)) / 3_600_000 : Infinity;
  if (row && ageHours < 48) return { score: row.churnProbability, source: "batch" };
  return { score: 0.05, source: "default" }; // new or unscored customer: use the base rate
}
```

Tres propiedades lo hacen robusto. Las escrituras tienen como clave la ejecución y el cliente, así que los reintentos son [idempotentes](https://en.wikipedia.org/wiki/Idempotence). El punto de control permite que un trabajo fallido continúe en lugar de empezar de nuevo. Y el paso de validar y después publicar significa que un modelo roto o una tabla de entrada medio vacía nunca llega a los consumidores; siguen leyendo la ejecución de ayer.

## Cuándo usarlo

- Necesitas predicciones para un conjunto grande y conocido de entradas (todos los clientes, todos los productos, todos los pares de persona usuaria y artículo que valga la pena recomendar).
- Los consumidores pueden tolerar predicciones con horas o un día de antigüedad.
- Las mismas predicciones las usan varios consumidores, o analistas que las necesitan en el data warehouse.
- El modelo es lo bastante caro como para que calificar en lotes grandes en hardware dedicado sea mucho más barato que calificar por solicitud.
- Las solicitudes en tiempo real se deberían atender con una consulta barata en lugar de con inferencia del modelo, para mantener baja la latencia de cola.

## Cuándo no usarlo

- Las entradas solo existen en el momento de la solicitud: una consulta de búsqueda, una foto recién subida, una transacción que se está autorizando. Usa una [Función de servicio sin estado](../función-de-servicio-sin-estado/).
- La frescura importa en cuestión de minutos. Una puntuación de fraude calculada anoche no sirve para una tarjeta que robaron esta mañana.
- El espacio de entradas es demasiado grande para enumerarlo, por ejemplo cada par posible de persona usuaria y consulta. Precalcula los candidatos por lotes y califícalos en línea.
- Solo se lee una fracción diminuta de las predicciones precalculadas. Pagas por calificar millones de registros que nadie mira.
- Necesitas predicciones que reflejen la acción más reciente de la persona usuaria en una sesión, como «personas que acaban de añadir este artículo al carrito».

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Rendimiento muy alto a bajo coste por predicción, usando capacidad spot u ociosa | Las predicciones quedan obsoletas entre ejecuciones |
| Las lecturas son consultas simples por clave con latencia baja y predecible | No puede calificar entradas que no existían en el momento de la ejecución |
| Un conjunto consistente de resultados para cada consumidor y para la analítica | Calcula predicciones que quizá nunca se lean |
| Los fallos quedan contenidos: una ejecución mala no se publica y los resultados de ayer se mantienen | Los trabajos largos necesitan puntos de control, escrituras idempotentes y orquestación |
| Le quita carga de inferencia a la infraestructura en línea | El almacenamiento de resultados crece y necesita políticas de retención por ejecución |

La tensión central es la frescura contra el coste. Ejecutar el trabajo con más frecuencia mantiene actuales las predicciones y multiplica el gasto en cómputo; ejecutarlo con menos frecuencia ahorra dinero y deja que las predicciones queden obsoletas. Muchos sistemas lo resuelven combinando ambos modos, de forma parecida a como la [Arquitectura lambda](../arquitectura-lambda/) combina una capa por lotes con una capa de velocidad: califica todo por lotes cada noche y después refresca durante el día el subconjunto cuyas entradas cambiaron con un modelo en línea o un pequeño trabajo incremental.

## Notas de implementación

- **Fija la versión del modelo por ejecución.** Una ejecución debe usar exactamente una versión del modelo, registrada con cada fila. Mezclar versiones a mitad de la ejecución hace imposible interpretar los resultados.
- **Lee las mismas características que usó el entrenamiento.** Leer de las tablas fuera de línea de un almacén de características, o usar el código de transformación compartido, evita el desfase entre entrenamiento y servicio.
- **Procesa por lotes de forma agresiva.** La inferencia en lotes de cientos o miles es mucho más eficiente que de uno en uno, sobre todo en GPUs. Ajusta el tamaño del lote según la memoria.
- **Haz idempotentes las escrituras y atómicas las ejecuciones.** Usa la ejecución y el identificador de la entrada como clave de las filas preparadas, y publica intercambiando un puntero, una vista o un alias de tabla.
- **Valida antes de publicar.** Verifica los recuentos de filas, las tasas de nulos y la distribución de las puntuaciones contra la ejecución anterior. Un salto repentino en la puntuación media a menudo es un bug en los datos de origen, no un cambio en el mundo.
- **Califica solo lo que cambió, cuando puedas.** La calificación incremental de las entradas cuyas características cambiaron desde la última ejecución puede reducir mucho el coste; haz una recalificación completa cuando cambie el modelo.
- **Conserva las entradas calificadas.** Guardar las características usadas junto con cada predicción es lo que permite compararlas después con los resultados para la [Evaluación continua del modelo](../evaluación-continua-del-modelo/).
- **Orquéstalo en el pipeline.** La calificación por lotes pertenece al [Pipeline de ML](../pipeline-de-ml/), después del entrenamiento y del cálculo de las características, con reintentos y alertas.

## Usos conocidos

- Amazon SageMaker Batch Transform ejecuta un modelo sobre un conjunto de datos en Amazon S3 sin un endpoint persistente.
- Los batch endpoints de Azure Machine Learning ejecutan trabajos de calificación sobre datos grandes en paralelo en clústeres de cómputo.
- Google Cloud ofrece trabajos de predicción por lotes para los modelos de Vertex AI, y la función `ML.PREDICT` de BigQuery ML califica tablas directamente con SQL.
- Los pipelines de Spark y Apache Beam suelen aplicar modelos a tablas completas, a menudo cargando el modelo una vez por trabajador.
- Los sistemas de recomendación con frecuencia precalculan por lotes las recomendaciones candidatas para cada persona usuaria, y después las ordenan o filtran en línea.

## Patrones relacionados

- [Función de servicio sin estado](../función-de-servicio-sin-estado/): la contraparte en línea; úsala cuando las entradas llegan en el momento de la solicitud o cuando importa la frescura.
- [Predicciones en dos fases](../predicciones-en-dos-fases/): puede usar el servicio por lotes como su segunda fase cuando los resultados detallados pueden esperar.
- [Arquitectura lambda](../arquitectura-lambda/): combina los resultados por lotes con una capa en tiempo real, una forma común de remendar la obsolescencia de los lotes.
- [Vista materializada](../vista-materializada/): la idea general detrás de un almacén de predicciones precalculadas.
- [Consumidores en competencia](../consumidores-en-competencia/): cómo se distribuye el trabajo de calificación entre muchos trabajadores.
- [Pipeline de ML](../pipeline-de-ml/): el flujo orquestado del que la calificación por lotes es un paso.
- [Almacén de características](../almacén-de-características/): la fuente consistente de características para la calificación por lotes y en línea.
- [Evaluación continua del modelo](../evaluación-continua-del-modelo/): une las predicciones guardadas con los resultados posteriores para dar seguimiento a la precisión.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, capítulo 5, «Batch Serving». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Jeffrey Dean y Sanjay Ghemawat, «MapReduce: Simplified Data Processing on Large Clusters», OSDI 2004. <https://www.usenix.org/legacy/events/osdi04/tech/dean.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 10, «Batch Processing».
- Nathan Marz y James Warren, *Big Data: Principles and Best Practices of Scalable Realtime Data Systems*, Manning, 2015.
- Microsoft, «What are batch endpoints?», documentación de Azure Machine Learning. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-endpoints-batch>
- Amazon Web Services, «Batch transform for inference with Amazon SageMaker AI». <https://docs.aws.amazon.com/sagemaker/latest/dg/batch-transform.html>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022, capítulo 7, «Model Deployment and Prediction Service». <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
- Wikipedia, «Batch processing». <https://en.wikipedia.org/wiki/Batch_processing>
