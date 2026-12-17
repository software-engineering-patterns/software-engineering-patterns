---
title: Transformación
slug: transformación
category: ai-and-ml
kind: pattern
summary: Conserva las transformaciones de características del modelo como un artefacto explícito y versionado que se ajusta una sola vez con los datos de entrenamiento y se aplica de forma idéntica durante el entrenamiento y el servicio.
aliases:
  - Artefacto de preprocesamiento
  - Función de transformación
  - Pipeline de preprocesamiento ajustado
  - Transform
  - Preprocessing Artifact
  - Transform Function
  - Fitted Preprocessing Pipeline
tags:
  - machine-learning
  - mlops
  - reproducibility
  - training-serving-skew
related:
  - almacén-de-características
  - pipeline-de-ml
  - función-de-servicio-sin-estado
  - cruce-de-características
  - característica-con-hash
  - versionado-de-modelos
  - evaluación-continua-del-modelo
---
# Transformación

## Resumen

El patrón Transformación separa las entradas crudas que envía un llamador de las características elaboradas que consume un modelo, y recoge el mapeo entre ellas como un artefacto de primera clase. Las estadísticas que necesita el mapeo (medias, vocabularios, fronteras de cubetas) se calculan una sola vez a partir de los datos de entrenamiento, se guardan con el modelo y se reutilizan tal cual en el momento de predecir. El modelo y su transformación se despliegan como una unidad, así que el camino de servicio no se puede desviar del camino de entrenamiento.

## También conocido como

Artefacto de preprocesamiento (preprocessing artifact), pipeline de preprocesamiento ajustado (fitted preprocessing pipeline) o función de transformación (transform function). TensorFlow Extended (TFX) llama a su implementación tf.Transform; BigQuery ML la expone como la cláusula `TRANSFORM` de `CREATE MODEL`.

## Intención

Eliminar el [desfase entre entrenamiento y servicio](https://developers.google.com/machine-learning/guides/rules-of-ml) causado por un preprocesamiento que difiere entre el lugar donde se entrena un modelo y el lugar donde se usa, y hacer que cada modelo sea reproducible a partir de sus entradas crudas.

## Problema

Tu equipo de pagos entrena un modelo de fraude en Python. El notebook de entrenamiento le hace una docena de cosas a la transacción cruda antes de que el modelo la vea: aplica un logaritmo al importe, lo estandariza con la media y la desviación estándar del conjunto de entrenamiento, mapea el código de categoría del comercio mediante un vocabulario de los 500 códigos más comunes, agrupa en cubetas la antigüedad de la cuenta del cliente y deriva la «hora del día en la zona horaria local del cliente».

El modelo se entrega a un servicio en TypeScript que califica las transacciones en el checkout. Un ingeniero de backend reimplementa el preprocesamiento leyendo el notebook. Tres meses después, la precisión cayó y nadie sabe por qué. La investigación encuentra que el servicio calcula la hora en UTC en lugar de la hora local, que el vocabulario se regeneró con los datos de la semana pasada y ahora mapea los códigos a índices distintos, y que la estandarización usa una media que alguien escribió a mano a partir de una ejecución de entrenamiento anterior. Cada bug es pequeño. Juntos significan que el modelo ve en el momento de servir entradas que no se parecen en nada a aquellas con las que se entrenó.

Este es el primo más silencioso de la [deriva de concepto](https://en.wikipedia.org/wiki/Concept_drift): el mundo no cambió, tu código sí. Sculley y sus colegas lo incluyen entre las deudas técnicas ocultas de los sistemas de aprendizaje automático, y es una de las causas más comunes de un modelo que es excelente fuera de línea y mediocre en producción.

## Contexto y fuerzas

- **Las entradas crudas no son características.** Los llamadores envían transacciones, no puntuaciones z. Alguien tiene que tender el puente entre ambos, cada vez.
- **Algunas transformaciones tienen estado.** La estandarización necesita una media; la codificación one-hot necesita un vocabulario; la agrupación por cuantiles necesita fronteras. Ese estado viene de los datos de entrenamiento y debe congelarse con el modelo.
- **El entrenamiento y el servicio a menudo se ejecutan en lenguajes y entornos distintos.** Un trabajo por lotes en Python, un servicio de baja latencia en TypeScript o Go, una app móvil en un teléfono.
- **Los modelos se reentrenan.** Cada reentrenamiento puede calcular estadísticas nuevas. Mezclar el modelo nuevo con las estadísticas antiguas, o al revés, es un fallo silencioso.
- **Los clientes deberían mantenerse simples.** Si cada llamador debe preprocesar, cada llamador se puede equivocar.
- **Algunas características necesitan contexto que el modelo no tiene.** El gasto de 30 días de un cliente viene de una base de datos, no de la solicitud; ese es un problema de recuperación de características, no una transformación.

## Solución

Divide el preprocesamiento en dos fases y empaqueta el resultado.

1. **Analizar**: una pasada completa sobre los datos de entrenamiento calcula el estado que necesita cada transformación (estadísticas, vocabularios, fronteras). Esto se ejecuta una vez por ejecución de entrenamiento.
2. **Transformar**: una función pura mapea una entrada cruda más ese estado congelado al vector de características del modelo. El pipeline de entrenamiento la ejecuta sobre cada ejemplo; el camino de servicio la ejecuta sobre cada solicitud.

El estado congelado y la lógica de transformación se guardan como un artefacto, versionado junto con los pesos del modelo, y se cargan juntos en el momento de servir. Los llamadores envían entradas crudas; el paquete del modelo hace el resto.

Participantes:

- **Esquema de entrada cruda**: lo que envían los llamadores, validado en la frontera.
- **Analizador**: calcula el estado de la transformación a partir del conjunto de entrenamiento.
- **Estado de la transformación**: la salida serializada del analizador, inmutable una vez escrita.
- **Función de transformación**: pura, determinista, compartida por el entrenamiento y el servicio.
- **Paquete del modelo**: el estado de la transformación, la versión de la función de transformación y los pesos del modelo, desplegados como una unidad.

## Estructura

```mermaid
flowchart TB
  subgraph Training
    D[(raw training data)] --> A[analyze: compute stats, vocab, boundaries]
    A --> S[transform state v42]
    D --> T1[transform]
    S --> T1
    T1 --> TR[train model]
    TR --> W[weights v42]
  end
  S --> B[[model bundle v42]]
  W --> B
  subgraph Serving
    R[raw request] --> T2[transform]
    B --> T2
    T2 --> M[model v42]
    B --> M
    M --> O[prediction]
  end
```

El analizador se ejecuta solo durante el entrenamiento. El mismo código de transformación se ejecuta en ambos subgrafos, leyendo el mismo estado del paquete. Como el estado y los pesos comparten versión, un despliegue nunca puede emparejar un modelo con las estadísticas de alguien más.

## Ejemplo

El servicio de fraude de abajo carga un paquete que contiene el estado de la transformación y los pesos del modelo. El analizador y la transformación viven en un paquete compartido que usan el trabajo de entrenamiento (aquí también escrito en TypeScript para ilustrar) y el servicio de checkout.

```typescript
type RawTransaction = {
  amountCents: number;
  merchantCategoryCode: string;
  accountOpenedAt: string; // ISO 8601
  occurredAt: string; // ISO 8601
  customerTimeZone: string; // IANA name, for example "America/Chicago"
};

type TransformState = {
  version: string;
  logAmountMean: number;
  logAmountStd: number;
  mccVocabulary: string[]; // index 0 is reserved for out-of-vocabulary
  accountAgeBoundariesDays: number[];
};

// Analyze phase: runs once, over the training set.
function analyze(rows: readonly RawTransaction[], version: string): TransformState {
  const logAmounts = rows.map((r) => Math.log1p(r.amountCents / 100));
  const mean = logAmounts.reduce((a, b) => a + b, 0) / logAmounts.length;
  const variance = logAmounts.reduce((a, b) => a + (b - mean) ** 2, 0) / logAmounts.length;

  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.merchantCategoryCode, (counts.get(r.merchantCategoryCode) ?? 0) + 1);
  const topCodes = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 500)
    .map(([code]) => code);

  return {
    version,
    logAmountMean: mean,
    logAmountStd: Math.sqrt(variance) || 1,
    mccVocabulary: ['<oov>', ...topCodes],
    accountAgeBoundariesDays: [7, 30, 90, 365, 1825],
  };
}

function localHour(isoInstant: string, timeZone: string): number {
  const formatted = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date(isoInstant));
  return Number(formatted);
}

// Transform phase: pure and deterministic, shared by training and serving.
function transform(raw: RawTransaction, state: TransformState): Float32Array {
  const z = (Math.log1p(raw.amountCents / 100) - state.logAmountMean) / state.logAmountStd;

  const mccIndex = Math.max(0, state.mccVocabulary.indexOf(raw.merchantCategoryCode));

  const ageDays = (Date.parse(raw.occurredAt) - Date.parse(raw.accountOpenedAt)) / 86_400_000;
  const ageBucket = state.accountAgeBoundariesDays.findIndex((b) => ageDays < b);

  const hour = localHour(raw.occurredAt, raw.customerTimeZone);
  const angle = (2 * Math.PI * hour) / 24;

  return Float32Array.from([
    z,
    mccIndex,
    ageBucket === -1 ? state.accountAgeBoundariesDays.length : ageBucket,
    Math.sin(angle),
    Math.cos(angle),
  ]);
}

// Serving: the bundle travels as one artifact.
type ModelBundle = {
  transform: TransformState;
  predict: (features: Float32Array) => number; // returns fraud probability
};

class FraudScorer {
  constructor(private readonly bundle: ModelBundle) {}

  score(raw: RawTransaction): { probability: number; modelVersion: string } {
    const features = transform(raw, this.bundle.transform);
    return {
      probability: this.bundle.predict(features),
      modelVersion: this.bundle.transform.version,
    };
  }
}

// Usage with a stand-in model; in production, predict wraps the trained weights.
const trainingRows: RawTransaction[] = [
  { amountCents: 4_250, merchantCategoryCode: '5411', accountOpenedAt: '2023-01-04T00:00:00Z', occurredAt: '2026-02-10T17:30:00Z', customerTimeZone: 'America/Chicago' },
  { amountCents: 129_900, merchantCategoryCode: '5732', accountOpenedAt: '2026-02-01T00:00:00Z', occurredAt: '2026-02-10T03:12:00Z', customerTimeZone: 'America/Chicago' },
];
const state = analyze(trainingRows, 'fraud-2026-02-14');
const scorer = new FraudScorer({
  transform: state,
  predict: (f) => 1 / (1 + Math.exp(-(0.8 * f[0] - 0.3 * f[2] - 2))),
});

console.log(scorer.score({
  amountCents: 89_000,
  merchantCategoryCode: '5732',
  accountOpenedAt: '2026-02-08T00:00:00Z',
  occurredAt: '2026-02-12T09:45:00Z',
  customerTimeZone: 'America/New_York',
}));
```

Fíjate en lo que no contiene el servicio de checkout: ni medias, ni vocabularios, ni lógica propia de zonas horarias. Carga un paquete y llama a `score`. Cuando el equipo de entrenamiento añade una característica, cambia `transform`, reentrena y entrega un paquete nuevo; el código del servicio no cambia. En una organización con varios lenguajes, el mismo efecto se obtiene exportando la transformación al propio grafo del modelo (tf.Transform, operadores de preprocesamiento de ONNX) o envolviendo el modelo y la transformación en un solo contenedor de servicio.

## Cuándo usarlo

- Cualquier modelo cuyas entradas necesiten preprocesamiento más allá de «pasar el número crudo», lo que en la práctica es casi cualquier modelo.
- El entrenamiento y el servicio se ejecutan en bases de código, lenguajes o equipos distintos.
- El preprocesamiento depende de estadísticas calculadas a partir de los datos de entrenamiento, como la normalización, los vocabularios o las cubetas por cuantiles.
- Reentrenas con un calendario y necesitas que cada modelo lleve exactamente las estadísticas con las que se entrenó.
- Varios clientes (web, móvil, lotes) llaman al mismo modelo y quieres que solo envíen entradas crudas.

## Cuándo no usarlo

- La característica depende de datos fuera de la solicitud, como el gasto histórico de un cliente; eso pertenece a un [Almacén de características](../almacén-de-características/), y la transformación consume su salida.
- La transformación es cara y la comparten muchos modelos (por ejemplo, un codificador de texto grande); calcularla una vez antes y guardar el resultado puede ser más barato que incrustarla en cada modelo.
- Un análisis desechable donde el modelo nunca sale del notebook. Mantenlo simple hasta que algo dependa de él.
- La limpieza de datos pura que aplica a todos los consumidores de un conjunto de datos, como corregir registros mal formados. Eso pertenece al pipeline de datos, no a la transformación privada de un modelo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina una fuente importante de desfase entre entrenamiento y servicio | El código de transformación debe ejecutarse en el entorno de servicio, lo que puede restringir el lenguaje o las bibliotecas |
| El modelo y el preprocesamiento se versionan juntos; las reversiones son atómicas | La latencia de servicio incluye el coste de la transformación |
| Los clientes envían datos crudos y se mantienen simples | La pasada de análisis añade un recorrido completo sobre los datos de entrenamiento |
| Reproducible: cualquier modelo se puede reconstruir a partir de los datos crudos | Las transformaciones pesadas duplicadas entre modelos desperdician cómputo |
| Hace explícito y comprobable el contrato de las características | Depurar necesita herramientas que muestren juntas la entrada cruda, las características y la predicción |

La tensión central está entre poner la lógica cerca del modelo y compartirla ampliamente. Atar la transformación al modelo te da consistencia y versionado atómico. Empujar las transformaciones hacia pipelines compartidos o un almacén de características te da reutilización y menor latencia de servicio, al coste de un segundo artefacto cuya versión debe coincidir. Una buena regla: las transformaciones que dependen de los datos de entrenamiento del modelo (estadísticas, vocabularios) van en la Transformación del modelo; las características que dependen del mundo (agregados, consultas) van en un almacén compartido.

## Notas de implementación

- **Haz pura la transformación.** Nada de lecturas del reloj, nada de aleatoriedad, nada de llamadas de red. Pasa la hora actual en la entrada cruda si la necesitas.
- **Congela el orden y los desempates.** El orden del vocabulario debe ser determinista, como con el desempate por `localeCompare` de arriba, o dos análisis de los mismos datos producen índices distintos.
- **Reserva una ranura para lo que está fuera del vocabulario.** Las categorías desconocidas en el momento de servir son una certeza, no un caso límite.
- **Pruebas de referencia.** Ejecuta la transformación del lado del entrenamiento sobre una muestra fija, guarda las salidas y verifica que la transformación del lado del servicio produzca vectores idénticos. Ejecuta esto en CI con cada cambio de cualquiera de los dos lados.
- **Registra las entradas crudas y las características.** Registrar las características calculadas al servir permite que la [Evaluación continua del modelo](../evaluación-continua-del-modelo/) compare las distribuciones de servicio con las de entrenamiento y detecte el desfase pronto.
- **Versiona el estado con los pesos.** Guárdalos en el mismo directorio o en la misma entrada del registro; ver [Versionado de modelos](../versionado-de-modelos/).
- **Variaciones.** Incrusta la transformación en el grafo del modelo (capas de preprocesamiento de Keras, tf.Transform), usa un objeto de pipeline ajustado (`Pipeline` de scikit-learn con `ColumnTransformer`) o declárala en SQL (`TRANSFORM` de BigQuery ML).

## Usos conocidos

- tf.Transform de TensorFlow Extended divide el preprocesamiento en las fases de análisis y transformación y exporta el resultado como parte del grafo de servicio.
- La cláusula `CREATE MODEL ... TRANSFORM` de BigQuery ML guarda el preprocesamiento con el modelo y lo vuelve a aplicar automáticamente en el momento de predecir.
- `Pipeline` y `ColumnTransformer` de scikit-learn empaquetan el preprocesamiento ajustado con un estimador para que un solo objeto serializado gestione ambos.
- Las capas de preprocesamiento de Keras como `Normalization` y `StringLookup` tienen un método `adapt` que calcula el estado a partir de los datos y lo guarda dentro del modelo.

## Patrones relacionados

- [Almacén de características](../almacén-de-características/): guarda y sirve características que dependen de datos externos; complementa a la Transformación, que gestiona el preprocesamiento local a la solicitud.
- [Pipeline de ML](../pipeline-de-ml/): orquesta los pasos de análisis, transformación y entrenamiento y registra sus artefactos.
- [Función de servicio sin estado](../función-de-servicio-sin-estado/): el envoltorio de servicio que acepta la entrada cruda y ejecuta la transformación y el modelo empaquetados.
- [Cruce de características](../cruce-de-características/) y [Característica con hash](../característica-con-hash/): transformaciones típicas cuya definición exacta debe coincidir entre el entrenamiento y el servicio.
- [Versionado de modelos](../versionado-de-modelos/): trata el estado de la transformación y los pesos como una sola unidad versionada.
- [Evaluación continua del modelo](../evaluación-continua-del-modelo/): detecta el desfase que causa una transformación faltante o desalineada.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describe Transform entre los patrones de reproducibilidad. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley et al., «Hidden Technical Debt in Machine Learning Systems», Advances in Neural Information Processing Systems 28, 2015. <https://papers.nips.cc/paper/5656-hidden-technical-debt-in-machine-learning-systems>
- Martin Zinkevich, «Rules of Machine Learning: Best Practices for ML Engineering», Google for Developers. <https://developers.google.com/machine-learning/guides/rules-of-ml>
- TensorFlow, «Get started with TensorFlow Transform». <https://www.tensorflow.org/tfx/transform/get_started>
- Documentación de scikit-learn, «Pipelines and composite estimators». <https://scikit-learn.org/stable/modules/compose.html>
- Google Cloud, «Feature preprocessing with the TRANSFORM clause», documentación de BigQuery ML. <https://cloud.google.com/bigquery/docs/bigqueryml-transform>
- Wikipedia, «Data preprocessing». <https://en.wikipedia.org/wiki/Data_preprocessing>
- Wikipedia, «Feature scaling». <https://en.wikipedia.org/wiki/Feature_scaling>
