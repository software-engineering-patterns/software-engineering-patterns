---
title: Evaluación continua del modelo
slug: evaluación-continua-del-modelo
category: ai-and-ml
kind: pattern
summary: Sigue midiendo un modelo desplegado contra la verdad de referencia fresca y los datos de entrada actuales, para detectar cuándo deja de ser lo bastante bueno y saber cuándo reentrenarlo.
aliases:
  - Evaluación continua
  - Monitorización de modelos
  - Continued Model Evaluation
  - Continuous evaluation
  - Model monitoring
tags:
  - machine-learning
  - monitoring
  - concept-drift
  - mlops
related:
  - pipeline-de-ml
  - versionado-de-modelos
  - servicio-por-lotes
  - función-de-servicio-sin-estado
  - pruebas-a-b
  - lanzamiento-canario
  - métricas-de-aplicación
  - rebalanceo
---
# Evaluación continua del modelo

## Resumen

La puntuación de un modelo en el conjunto de prueba describe el mundo tal como era cuando se recopilaron los datos. La evaluación continua del modelo sigue midiendo el modelo desplegado después del lanzamiento: registra cada predicción, une esas predicciones con la verdad de referencia conforme llega, calcula las mismas métricas de calidad usadas en el momento del entrenamiento y, mientras tanto, vigila las distribuciones de entrada y salida en busca de deriva. Cuando la calidad cae por debajo de un umbral acordado, el sistema alerta y dispara el reentrenamiento, en lugar de esperar a que lo note un cliente o un ejecutivo.

## También conocido como

Evaluación continua (continuous evaluation), monitorización de modelos (model monitoring), monitorización del rendimiento del modelo, monitorización de deriva.

## Intención

Detectar cuándo se degrada la calidad predictiva de un modelo desplegado, distinguir las causas (deriva de datos, [deriva de concepto](https://en.wikipedia.org/wiki/Concept_drift) o pipelines rotos) y decidir cuándo reentrenar o revertir, a partir de evidencia y no de un calendario.

## Problema

Una empresa de suscripciones desplegó un modelo de abandono en marzo. Su precisión de validación en el umbral de operación era de 0,71: de los clientes que marcaba, el 71 % de verdad cancelaba en el plazo de 30 días. El equipo de retención montó su calendario de llamadas alrededor de esas marcas.

En septiembre la empresa lanzó un plan anual más barato y cambió su flujo de cancelación. Los clientes del plan nuevo se comportan distinto, y el antiguo flujo de cancelación ya no existe, así que una de las características más fuertes del modelo (las visitas a la página de cancelación) ahora significa otra cosa. Nadie tocó el modelo. El endpoint de servicio está sano, la latencia está bien, la tasa de errores es cero. Para noviembre, la precisión cayó a 0,38, y los agentes de retención pasan la mayoría de sus llamadas con clientes que nunca se iban a ir. El problema sale a la luz en una revisión trimestral como «el programa de retención no está funcionando».

Toda la información necesaria para detectarlo en octubre existía: se hicieron predicciones, y 30 días después el sistema sabía quién canceló de verdad. Nadie conectó ambas cosas.

## Contexto y fuerzas

- **El mundo cambia.** El comportamiento de los clientes, las ofertas de productos, las tácticas de fraude y la estacionalidad se mueven. Un modelo entrenado con el pasado deja de describir el presente poco a poco.
- **La monitorización de infraestructura es ciega a la calidad del modelo.** Un modelo que devuelve tonterías con confianza tiene una disponibilidad y una latencia perfectas. Las [Métricas de aplicación](../métricas-de-aplicación/) te dicen que el servicio está sano, no que sus respuestas sean correctas.
- **La verdad de referencia llega tarde.** Si un cliente abandona se sabe 30 días después; si un préstamo cae en impago, meses después; si se hizo clic en una recomendación, segundos después. La evaluación debe funcionar con el retraso.
- **La verdad de referencia puede ser parcial o sesgada.** Solo sabes si una transacción bloqueada era fraude si alguien investiga; las propias acciones del modelo cambian qué resultados ves.
- **Los indicadores sustitutos llegan antes.** Las distribuciones de entrada y de predicciones están disponibles de inmediato y a menudo se mueven antes de que la calidad caiga de forma medible, pero un cambio no siempre significa daño.
- **Reentrenar cuesta dinero y conlleva riesgo.** Reentrenar con un calendario fijo desperdicia cómputo cuando nada cambió y es demasiado lento cuando algo cambió de golpe.
- **Las alertas deben ser fiables.** Las métricas ruidosas sobre ventanas pequeñas producen falsas alarmas que los equipos aprenden a ignorar.

## Solución

Trata la calidad del modelo como una señal de producción con el mismo rigor que la latencia y la tasa de errores. El bucle central:

1. **Registra las predicciones con identificadores.** Para cada predicción, registra un id de predicción, el id de la entidad, la versión del modelo, la marca de tiempo, la puntuación o clase e idealmente las características usadas. Tanto el servicio por lotes como el servicio en línea registran.
2. **Recopila la verdad de referencia.** Recoge los resultados conforme se conocen: cancelaciones, contracargos, decisiones de revisión humana, clics de las personas usuarias. Guárdalos con claves para que se puedan unir con las predicciones.
3. **Une y evalúa con un calendario.** Una vez que pasó el retraso de las etiquetas para una ventana de predicciones, únelas con los resultados y calcula las mismas métricas usadas en la evaluación fuera de línea (precisión, exhaustividad, calibración, error), segmentadas por versión del modelo y por los segmentos importantes.
4. **Monitoriza los indicadores adelantados de forma continua.** Entre la llegada de etiquetas, compara la distribución de las entradas y las predicciones contra una línea base del momento del entrenamiento, usando medidas como el índice de estabilidad de la población (PSI) o pruebas estadísticas. Trata la deriva como una advertencia, no como prueba de degradación.
5. **Decide.** Compara las métricas con umbrales acordados con el negocio. Dentro de la tolerancia: no hagas nada. Degradado: alerta y dispara el [Pipeline de ML](../pipeline-de-ml/) para reentrenar con datos recientes. Muy degradado o roto: revierte a una versión anterior con el [Versionado de modelos](../versionado-de-modelos/).
6. **Evalúa al candidato antes de promoverlo.** Un modelo reentrenado debe superar al actual con datos recientes reservados antes de reemplazarlo.

Los participantes son:

- **Registrador de predicciones**: escribe cada predicción y su contexto en un almacenamiento duradero.
- **Recopilador de la verdad de referencia**: ingiere los resultados de los sistemas del negocio o del etiquetado humano.
- **Evaluador**: une las predicciones con los resultados y calcula las métricas por ventana, versión y segmento.
- **Detector de deriva**: compara las distribuciones actuales de entradas y predicciones con una línea base.
- **Política**: umbrales y reglas que convierten las métricas en acciones (ninguna acción, alerta, reentrenar, revertir).
- **Disparador de reentrenamiento**: inicia el pipeline de entrenamiento y devuelve su candidato a la evaluación.

## Estructura

```mermaid
flowchart LR
    Serving[Serving: online or batch] --> Log[(Prediction log)]
    Business[Business systems: cancellations, chargebacks] --> Truth[(Ground truth)]
    Log --> Drift[Drift detector vs training baseline]
    Log --> Evaluator[Evaluator: join after label delay]
    Truth --> Evaluator
    Evaluator --> Metrics[(Metrics by window, version, segment)]
    Drift --> Metrics
    Metrics --> Policy{Policy}
    Policy -->|within tolerance| Nothing[No action]
    Policy -->|degraded| Retrain[Trigger retraining pipeline]
    Policy -->|broken| Rollback[Roll back model version]
    Retrain --> Candidate[Candidate model evaluated on recent data]
    Candidate --> Serving
```

El servicio escribe en el log de predicciones. La detección de deriva lee el log de inmediato y lo compara con la línea base del entrenamiento. El evaluador espera el retraso de las etiquetas, une las predicciones con los resultados y escribe las métricas. Una política convierte las métricas en una decisión, y un candidato reentrenado solo llega al servicio después de superar al titular.

## Ejemplo

Este módulo en TypeScript se ejecuta como un trabajo diario para el modelo de abandono. Evalúa las predicciones hechas hace 30 días o más contra las cancelaciones reales, calcula la precisión, la exhaustividad y la puntuación de Brier (un error sensible a la calibración), mide la deriva en la distribución de predicciones de hoy con PSI y convierte los resultados en una decisión.

```typescript
export interface PredictionRecord {
  predictionId: string;
  customerId: string;
  modelVersion: string;
  predictedAt: Date;
  churnProbability: number;
}

export interface Outcome {
  customerId: string;
  canceledAt?: Date; // absent means still subscribed
}

export interface WindowMetrics {
  modelVersion: string;
  evaluated: number;
  positives: number;
  precision: number;
  recall: number;
  brierScore: number;
}

const LABEL_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

export function evaluateWindow(
  predictions: readonly PredictionRecord[],
  outcomes: ReadonlyMap<string, Outcome>,
  threshold: number,
  now: Date,
): WindowMetrics[] {
  const byVersion = new Map<string, { tp: number; fp: number; fn: number; n: number; positives: number; squaredError: number }>();

  for (const p of predictions) {
    const labelKnownAt = p.predictedAt.getTime() + LABEL_WINDOW_DAYS * DAY_MS;
    if (labelKnownAt > now.getTime()) continue; // label not mature yet

    const canceledAt = outcomes.get(p.customerId)?.canceledAt;
    const churned = canceledAt !== undefined && canceledAt.getTime() <= labelKnownAt && canceledAt >= p.predictedAt;
    const flagged = p.churnProbability >= threshold;

    const s = byVersion.get(p.modelVersion) ?? { tp: 0, fp: 0, fn: 0, n: 0, positives: 0, squaredError: 0 };
    s.n++;
    if (churned) s.positives++;
    if (flagged && churned) s.tp++;
    else if (flagged) s.fp++;
    else if (churned) s.fn++;
    s.squaredError += (p.churnProbability - (churned ? 1 : 0)) ** 2;
    byVersion.set(p.modelVersion, s);
  }

  return [...byVersion].map(([modelVersion, s]) => ({
    modelVersion,
    evaluated: s.n,
    positives: s.positives,
    precision: s.tp + s.fp === 0 ? Number.NaN : s.tp / (s.tp + s.fp),
    recall: s.tp + s.fn === 0 ? Number.NaN : s.tp / (s.tp + s.fn),
    brierScore: s.squaredError / s.n,
  }));
}

// Population stability index between a baseline and a current sample of scores.
export function populationStabilityIndex(baseline: readonly number[], current: readonly number[], bins = 10): number {
  const sorted = [...baseline].sort((a, b) => a - b);
  const edges = Array.from({ length: bins - 1 }, (_, i) => sorted[Math.floor(((i + 1) * sorted.length) / bins)]!);
  const share = (values: readonly number[]): number[] => {
    const counts = new Array<number>(bins).fill(0);
    for (const v of values) {
      const bin = edges.findIndex((edge) => v < edge);
      counts[bin === -1 ? bins - 1 : bin]!++;
    }
    return counts.map((c) => Math.max(c / values.length, 1e-4)); // avoid log(0)
  };
  const expected = share(baseline);
  const actual = share(current);
  return expected.reduce((psi, e, i) => psi + (actual[i]! - e) * Math.log(actual[i]! / e), 0);
}

export interface EvaluationPolicy {
  minPrecision: number;
  minRecall: number;
  rollbackPrecision: number;
  maxPsi: number;
  minSamples: number;
}

export type Decision =
  | { action: "none" }
  | { action: "alert"; reason: string }
  | { action: "retrain"; reason: string }
  | { action: "rollback"; reason: string };

export function decide(metrics: WindowMetrics, psi: number, policy: EvaluationPolicy): Decision {
  if (metrics.evaluated < policy.minSamples) return { action: "none" }; // too few labels to judge
  if (metrics.precision < policy.rollbackPrecision) {
    return { action: "rollback", reason: `precision ${metrics.precision.toFixed(2)} below rollback floor` };
  }
  if (metrics.precision < policy.minPrecision || metrics.recall < policy.minRecall) {
    return {
      action: "retrain",
      reason: `precision ${metrics.precision.toFixed(2)}, recall ${metrics.recall.toFixed(2)} below target`,
    };
  }
  if (psi > policy.maxPsi) return { action: "alert", reason: `prediction drift PSI ${psi.toFixed(3)}` };
  return { action: "none" };
}
```

El trabajo diario conecta estas piezas con el almacenamiento, el pipeline y las alertas:

```typescript
declare function loadPredictions(from: Date, to: Date): Promise<PredictionRecord[]>;
declare function loadOutcomes(customerIds: readonly string[]): Promise<Map<string, Outcome>>;
declare function loadTrainingBaselineScores(modelVersion: string): Promise<number[]>;
declare function recordMetrics(metrics: WindowMetrics, psi: number): Promise<void>;
declare function triggerRetraining(reason: string): Promise<void>;
declare function rollBackTo(previousVersion: string, reason: string): Promise<void>;
declare function notifyOnCall(message: string): Promise<void>;
declare const deployment: { currentVersion: string; previousVersion: string; threshold: number };

const now = new Date();
const matured = await loadPredictions(new Date(now.getTime() - 37 * DAY_MS), new Date(now.getTime() - 30 * DAY_MS));
const recent = await loadPredictions(new Date(now.getTime() - DAY_MS), now);
const outcomes = await loadOutcomes(matured.map((p) => p.customerId));

const psi = populationStabilityIndex(
  await loadTrainingBaselineScores(deployment.currentVersion),
  recent.filter((p) => p.modelVersion === deployment.currentVersion).map((p) => p.churnProbability),
);

const policy: EvaluationPolicy = { minPrecision: 0.6, minRecall: 0.5, rollbackPrecision: 0.3, maxPsi: 0.2, minSamples: 2_000 };

for (const metrics of evaluateWindow(matured, outcomes, deployment.threshold, now)) {
  await recordMetrics(metrics, psi);
  if (metrics.modelVersion !== deployment.currentVersion) continue;

  const decision = decide(metrics, psi, policy);
  switch (decision.action) {
    case "retrain":
      await triggerRetraining(decision.reason);
      await notifyOnCall(`Churn model degraded: ${decision.reason}; retraining started`);
      break;
    case "rollback":
      await rollBackTo(deployment.previousVersion, decision.reason);
      await notifyOnCall(`Churn model rolled back: ${decision.reason}`);
      break;
    case "alert":
      await notifyOnCall(`Churn model input drift: ${decision.reason}`);
      break;
    case "none":
      break;
  }
}
```

Algunas decisiones aquí son deliberadas. Las métricas se calculan por versión del modelo, así que una semana mixta durante un despliegue gradual no se malinterpreta. El evaluador solo usa las predicciones cuya ventana de 30 días ya se cerró; evaluar antes contaría las cancelaciones futuras como no abandono y haría que la exhaustividad pareciera peor de lo que es. La deriva solo genera una alerta, porque un cambio en las puntuaciones puede ser un cambio real en los clientes que el modelo gestiona correctamente. Y hay un tamaño mínimo de muestra, para que una semana tranquila no pueda disparar un reentrenamiento por puro ruido.

## Cuándo usarlo

- El modelo está en producción y sus decisiones importan lo suficiente como para que una degradación silenciosa cueste dinero, confianza o seguridad.
- El entorno cambia con el tiempo: el comportamiento de las personas usuarias, los adversarios, los productos, las temporadas, las fuentes de datos de origen.
- La verdad de referencia termina por estar disponible, aunque sea con retraso o solo para una muestra.
- Quieres reentrenar a partir de evidencia en lugar de un calendario fijo, o validar que el reentrenamiento programado de verdad ayuda.
- Varias versiones del modelo se ejecutan a la vez (canarios, variantes regionales), y necesitas compararlas con datos en vivo.

## Cuándo no usarlo

- El modelo es un análisis único que no se usará para decisiones continuas.
- La relación que se modela es estable por construcción, por ejemplo un modelo que aproxima una simulación física fija; las revisiones puntuales pueden bastar.
- La verdad de referencia nunca llega y no existe ningún sustituto razonable. La monitorización de deriva por sí sola todavía vale la pena, pero la evaluación continua completa no es posible; invierte primero en muestreo y etiquetado humano.
- Quieres comparar dos modelos candidatos según los resultados del negocio. Eso son las [Pruebas A/B](../pruebas-a-b/), que pueden usar el mismo registro pero responden una pregunta distinta.
- Solo necesitas saber si la infraestructura de servicio está operativa. El [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/) y las métricas de aplicación cubren eso de forma más barata.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detecta la pérdida silenciosa de calidad que la monitorización de infraestructura no puede ver | Requiere un registro duradero de predicciones y pipelines fiables de verdad de referencia |
| Reentrena cuando hace falta en lugar de a ciegas | El retraso de las etiquetas significa que la degradación se detecta semanas después de que empieza |
| Las métricas por versión y por segmento muestran dónde y por qué falla el modelo | Bucles de retroalimentación: las propias acciones del modelo sesgan qué resultados observas |
| Las señales de deriva dan un aviso previo antes de que lleguen las etiquetas | Las alertas de deriva son ruidosas y no prueban daño |
| Crea un registro auditable de la calidad del modelo a lo largo del tiempo | Registrar características y predicciones eleva el coste de almacenamiento y las obligaciones de privacidad |

La tensión central está entre la velocidad y la certeza. Las métricas de verdad de referencia son fiables pero llegan tarde; las métricas de deriva llegan pronto pero son ambiguas. Esperar las etiquetas significa que los clientes viven con un modelo degradado durante toda una ventana de etiquetas; actuar solo a partir de la deriva significa reentrenar cuando nada estaba mal. Usa ambas, con consecuencias distintas: la deriva genera una alerta que revisa una persona, mientras que una caída medida en la calidad según la verdad de referencia dispara un reentrenamiento o una reversión automáticos.

## Notas de implementación

- **Diseña el registro antes del lanzamiento.** Añadir después de un incidente los ids de predicción y las versiones del modelo a los logs es doloroso. Haz que la función de servicio, ya sea una [Función de servicio sin estado](../función-de-servicio-sin-estado/) o el [Servicio por lotes](../servicio-por-lotes/), los escriba desde el primer día.
- **Cuidado con los bucles de retroalimentación.** Si el equipo de retención llama a cada cliente marcado y algunos se quedan por la llamada, el modelo parece equivocado cuando tenía razón. Conserva un pequeño grupo de control aleatorio que no reciba ninguna intervención para medir la calidad real.
- **Segmenta las métricas.** La precisión agregada puede mantenerse estable mientras una región o un plan se desploma. Da seguimiento a las métricas de los segmentos que le importan al negocio.
- **Vigila el balance de clases.** Si cambia la proporción de positivos, los umbrales elegidos durante el [Rebalanceo](../rebalanceo/) pueden dejar de dar la precisión deseada.
- **Condiciona los despliegues a la evaluación.** Combínalo con un [Lanzamiento canario](../lanzamiento-canario/): envía un poco de tráfico a la versión nueva y compara sus métricas con las del titular antes de promoverla.
- **Elige medidas de deriva que se adapten a los datos.** El PSI y medidas de divergencia parecidas son comunes para las puntuaciones y las características numéricas agrupadas en intervalos. Las pruebas estadísticas sobre entradas de alta dimensión necesitan cuidado con las comparaciones múltiples.
- **Versiona la política.** Los umbrales y los tamaños de muestra son decisiones; guárdalos con el modelo y revísalos cuando cambie el negocio.

## Usos conocidos

- Amazon SageMaker Model Monitor recoge los datos de los endpoints, los compara con una línea base y puede combinar etiquetas de verdad de referencia para calcular métricas de calidad del modelo.
- Vertex AI Model Monitoring de Google Cloud detecta el desfase y la deriva en las distribuciones de características y de predicciones de los modelos desplegados.
- La monitorización de modelos de Azure Machine Learning hace un seguimiento a la deriva de datos, la deriva de predicciones y el desempeño del modelo contra la verdad de referencia para los modelos desplegados.
- TensorFlow Model Analysis, usado por el componente Evaluator de TFX, calcula métricas segmentadas y valida los modelos candidatos contra una línea base antes de publicarlos.
- Las bibliotecas de código abierto como Evidently proporcionan informes de deriva y de calidad que los equipos ejecutan en sus propios pipelines.

## Patrones relacionados

- [Pipeline de ML](../pipeline-de-ml/): el flujo de reentrenamiento que dispara la evaluación continua, y donde se validan los modelos candidatos.
- [Versionado de modelos](../versionado-de-modelos/): hace posibles las métricas por versión y la reversión rápida.
- [Servicio por lotes](../servicio-por-lotes/) y [Función de servicio sin estado](../función-de-servicio-sin-estado/): los modos de servicio cuyos logs alimentan al evaluador.
- [Pruebas A/B](../pruebas-a-b/): comparan variantes según los resultados del negocio; la evaluación continua vigila la calidad predictiva de un modelo a lo largo del tiempo.
- [Lanzamiento canario](../lanzamiento-canario/): limita el radio de impacto de una versión nueva mientras se acumulan sus métricas en vivo.
- [Métricas de aplicación](../métricas-de-aplicación/): las señales operativas (latencia, errores) que complementan las señales de calidad del modelo.
- [Rebalanceo](../rebalanceo/): sus umbrales y supuestos de clases son exactamente lo que la evaluación continua debería verificar con el tiempo.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, capítulo 5, «Continued Model Evaluation». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley y colegas, «Hidden Technical Debt in Machine Learning Systems», NeurIPS 2015. <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Eric Breck, Shanqing Cai, Eric Nielsen, Michael Salib y D. Sculley, «The ML Test Score: A Rubric for ML Production Readiness and Technical Debt Reduction», IEEE International Conference on Big Data, 2017. <https://research.google/pubs/the-ml-test-score-a-rubric-for-ml-production-readiness-and-technical-debt-reduction/>
- João Gama, Indrė Žliobaitė, Albert Bifet, Mykola Pechenizkiy y Abdelhamid Bouchachia, «A Survey on Concept Drift Adaptation», *ACM Computing Surveys* 46(4), 2014. <https://doi.org/10.1145/2523813>
- Stephan Rabanser, Stephan Günnemann y Zachary C. Lipton, «Failing Loudly: An Empirical Study of Methods for Detecting Dataset Shift», NeurIPS 2019. <https://arxiv.org/abs/1810.11953>
- Danilo Sato, Arif Wider y Christoph Windheuser, «Continuous Delivery for Machine Learning», martinfowler.com, 2019. <https://martinfowler.com/articles/cd4ml.html>
- Martin Zinkevich, «Rules of Machine Learning: Best Practices for ML Engineering», Google for Developers. <https://developers.google.com/machine-learning/guides/rules-of-ml>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022, capítulo 8, «Data Distribution Shifts and Monitoring». <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
- Microsoft, «Model monitoring in production», documentación de Azure Machine Learning. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-model-monitoring>
- Amazon Web Services, «Data and model quality monitoring with Amazon SageMaker Model Monitor». <https://docs.aws.amazon.com/sagemaker/latest/dg/model-monitor.html>
