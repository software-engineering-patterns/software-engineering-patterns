---
title: Rebalanceo
slug: rebalanceo
category: ai-and-ml
kind: pattern
summary: Entrena un clasificador útil con datos muy desbalanceados cambiando la mezcla de clases que ve el modelo, el peso que lleva cada clase en la pérdida o la forma en que se plantea el problema.
aliases:
  - Rebalanceo de clases
  - Manejo de datos desbalanceados
  - Rebalancing
  - Class rebalancing
  - Imbalanced-data handling
tags:
  - machine-learning
  - classification
  - imbalanced-data
  - training-data
related:
  - replanteamiento
  - ensambles
  - cascada
  - evaluación-continua-del-modelo
  - pipeline-de-ml
  - almacén-de-características
---
# Rebalanceo

## Resumen

El rebalanceo es una familia de técnicas para entrenar clasificadores cuando una clase es rara: fraude, defectos, abandono de clientes, enfermedades raras. Submuestreas la clase común, sobremuestreas o sintetizas la rara, le das más peso a la clase rara en la pérdida o replanteas el problema por completo, y luego evalúas con métricas que no se pueden engañar prediciendo siempre la mayoría. Bien hecho, el modelo aprende cómo se ve la clase rara en lugar de aprender que puede ignorarla sin riesgo.

## También conocido como

Rebalanceo de clases, manejo de datos desbalanceados, remuestreo. Las técnicas individuales tienen sus propios nombres: submuestreo (undersampling o downsampling), sobremuestreo (oversampling o upsampling), SMOTE, ponderación de clases, aprendizaje sensible al costo.

## Intención

Darle a un modelo suficiente señal sobre una clase rara pero importante para que aprenda a reconocerla, manteniendo honestas sus predicciones sobre qué tan rara es de verdad esa clase en producción.

## Problema

Estás construyendo un modelo de fraude con tarjetas para una empresa de pagos. Extraes un mes de transacciones: 4.2 millones legítimas, 2,900 fraudulentas. Eso es aproximadamente un 0.07 por ciento de fraude. Entrenas un clasificador con gradient boosting, y el reporte de validación dice 99.93 por ciento de exactitud. Todos están contentos durante unos diez minutos, hasta que alguien nota que el modelo no marca nada. Predecir "legítima" para cada transacción da exactamente esa exactitud. Esta es la paradoja de la exactitud, y el modelo encontró la ruta más perezosa hacia una pérdida baja.

El problema va más allá de una mala métrica. Durante el entrenamiento, casi cada paso del gradiente lo impulsan las transacciones legítimas. El puñado de ejemplos de fraude contribuye tan poco a la pérdida total que el modelo no tiene razón para reservarles una región del espacio de características. Incluso cuando aprende algo, sus puntuaciones para el fraude se agrupan cerca de cero, y un umbral predeterminado de 0.5 nunca se dispara.

Necesitas que el modelo le preste atención a la clase rara, necesitas una forma de medir si lo hace, y necesitas que las puntuaciones finales signifiquen algo cuando el equipo de riesgos fije una regla de bloqueo.

## Contexto y fuerzas

- **La clase rara es la que importa.** No detectar un cargo fraudulento cuesta dinero real; marcar uno legítimo cuesta una llamada a soporte y algo de buena voluntad del cliente. Los costos son asimétricos y por lo general se conocen a grandes rasgos.
- **Los datos son baratos en una sola dirección.** Tienes millones de ejemplos de la mayoría y no puedes conseguir fácilmente más de la minoría sin esperar meses.
- **Las pérdidas estándar tratan igual a cada ejemplo.** La [entropía cruzada](https://en.wikipedia.org/wiki/Cross-entropy) promediada sobre un conjunto de datos la domina la clase que sea más común.
- **La exactitud miente.** Con un desbalance fuerte, la exactitud premia al modelo trivial. La [precisión y la exhaustividad](https://en.wikipedia.org/wiki/Precision_and_recall), la [puntuación F](https://en.wikipedia.org/wiki/F-score) y el área bajo la curva de precisión y exhaustividad dicen la verdad.
- **El remuestreo distorsiona las probabilidades.** Un modelo entrenado con una mezcla 50/50 cree que el fraude es común, y sus puntuaciones crudas exageran el riesgo a menos que las corrijas.
- **Los ejemplos sintéticos pueden engañar.** Las muestras interpoladas de la minoría pueden caer en regiones donde el fraude real nunca ocurre, sobre todo con características categóricas o de alta dimensión.
- **Tirar datos se siente mal.** El submuestreo descarta la mayor parte de lo que recolectaste, lo que cuesta información e invita a preguntarse qué subconjunto te tocó conservar.

## Solución

Cambia aquello con lo que aprende el modelo, cuánto cuesta cada error o qué pregunta responde. Luego mide con métricas adecuadas para eventos raros y elige el umbral de operación de forma deliberada.

Las palancas principales, más o menos en el orden en que deberías probarlas:

1. **Elige primero la métrica de evaluación correcta.** Usa la precisión, la exhaustividad, F1 y el área bajo la curva de precisión y exhaustividad (PR AUC) en un conjunto de prueba que conserve la distribución natural de clases. Nunca rebalancees el conjunto de prueba ni el de validación; debe verse como producción.
2. **Ponderación de clases.** Multiplica la pérdida de los ejemplos de la minoría por un peso, comúnmente `total / (classes * classCount)`. No se tira nada y no aparecen datos falsos. La mayoría de las bibliotecas lo soportan directamente.
3. **Submuestreo de la mayoría.** Conserva todos los ejemplos de la minoría y una fracción aleatoria de los de la mayoría, de modo que el conjunto de entrenamiento tenga, digamos, 10 por ciento de fraude. El entrenamiento se vuelve más rápido y el modelo ve fraude seguido. Para usar todos los datos descartados, entrena varios modelos con distintos subconjuntos de la mayoría y combínalos, lo que encaja de forma natural con los [Ensambles](../ensambles/).
4. **Sobremuestreo de la minoría.** Repite los ejemplos de la minoría, o sintetiza nuevos. SMOTE (Synthetic Minority Over-sampling Technique) crea puntos a lo largo de la línea entre un ejemplo de la minoría y uno de sus vecinos de la minoría. Úsalo con cuidado en datos tabulares que mezclan características categóricas y numéricas.
5. **Pérdidas focales o sensibles al costo.** Las pérdidas como la focal loss reducen automáticamente el peso de los ejemplos fáciles, lo que ayuda cuando la clase mayoritaria es abrumadoramente fácil.
6. **Replanteamiento.** Si la clase rara es extremadamente rara, o está mal definida, trátala como una [detección de anomalías](https://en.wikipedia.org/wiki/Anomaly_detection), o predice una cantidad continua (pérdida esperada en dólares) y aplícale un umbral. Ver [Replanteamiento](../replanteamiento/).

Los participantes son:

- **Muestreador**: construye el conjunto de entrenamiento submuestreando, sobremuestreando o ambas cosas, y registra las tasas de muestreo.
- **Política de ponderación**: calcula los pesos por clase o por ejemplo para la pérdida.
- **Entrenador**: ajusta el modelo con los datos rebalanceados.
- **Calibrador**: mapea las puntuaciones crudas de vuelta a probabilidades del mundo real, deshaciendo el cambio de la probabilidad a priori que introdujo el remuestreo.
- **Selector de umbral**: elige el umbral de decisión con un conjunto de validación de distribución natural, usando los costos del negocio o una meta de precisión.

## Estructura

```mermaid
flowchart LR
    Raw[Raw labeled data, natural class mix] --> Split[Stratified split]
    Split --> Train[Training set]
    Split --> Holdout[Validation and test sets, natural mix]
    Train --> Sampler[Sampler: downsample or upsample]
    Sampler --> Trainer[Trainer with class weights]
    Trainer --> Model[Model]
    Model --> Calibrator[Calibrator: undo prior shift]
    Holdout --> Threshold[Threshold selector]
    Calibrator --> Threshold
    Threshold --> Deploy[Model plus operating threshold]
```

La división va primero, y es estratificada para que cada partición reciba su parte justa de la clase rara. Solo se remuestrea la partición de entrenamiento. Las puntuaciones del modelo se corrigen según la tasa de muestreo, y luego el umbral se elige contra datos reservados que se ven como producción. Lo que se entrega es el modelo junto con su calibración y su umbral, porque un modelo sin su umbral es solo la mitad de una decisión.

## Ejemplo

Este módulo en TypeScript maneja el trabajo del lado de los datos para el modelo de fraude: una división estratificada reproducible, el submuestreo de las transacciones legítimas, pesos de clase balanceados, la corrección de la probabilidad a priori para las puntuaciones submuestreadas y la selección del umbral contra una meta de precisión. El entrenamiento en sí se delega a la biblioteca que uses.

```typescript
export interface Transaction {
  id: string;
  features: number[];
  isFraud: boolean;
}

export interface ScoredExample {
  score: number;
  isFraud: boolean;
}

// Small seeded PRNG so every experiment can be reproduced exactly.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

// Each class is split separately so the rare class is represented in both parts.
export function stratifiedSplit<T>(
  rows: readonly T[],
  isPositive: (row: T) => boolean,
  testFraction: number,
  rand: () => number,
): { train: T[]; test: T[] } {
  const train: T[] = [];
  const test: T[] = [];
  for (const group of [rows.filter(isPositive), rows.filter((r) => !isPositive(r))]) {
    const shuffled = shuffle(group, rand);
    const cut = Math.round(shuffled.length * testFraction);
    test.push(...shuffled.slice(0, cut));
    train.push(...shuffled.slice(cut));
  }
  return { train: shuffle(train, rand), test };
}

export function downsampleNegatives<T>(
  rows: readonly T[],
  isPositive: (row: T) => boolean,
  targetPositiveShare: number,
  rand: () => number,
): { rows: T[]; negativeKeepRate: number } {
  const positives = rows.filter(isPositive);
  const negatives = rows.filter((r) => !isPositive(r));
  const wantedNegatives = (positives.length * (1 - targetPositiveShare)) / targetPositiveShare;
  const negativeKeepRate = Math.min(1, wantedNegatives / negatives.length);
  const kept = negatives.filter(() => rand() < negativeKeepRate);
  return { rows: shuffle([...positives, ...kept], rand), negativeKeepRate };
}

// The "balanced" heuristic: rarer classes get proportionally larger weights.
export function balancedClassWeights(positives: number, negatives: number): Record<"fraud" | "legit", number> {
  const total = positives + negatives;
  return { fraud: total / (2 * positives), legit: total / (2 * negatives) };
}

// Undo the prior shift: downsampling negatives by rate r inflates the odds by 1/r.
export function correctForDownsampling(score: number, negativeKeepRate: number): number {
  const scaled = score * negativeKeepRate;
  return scaled / (scaled + (1 - score));
}

// Highest-recall threshold that still meets the precision the risk team asked for.
export function chooseThreshold(
  scored: readonly ScoredExample[],
  minPrecision: number,
): { threshold: number; precision: number; recall: number } | undefined {
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const totalPositives = sorted.filter((s) => s.isFraud).length;
  if (totalPositives === 0) return undefined;

  let truePositives = 0;
  let falsePositives = 0;
  let best: { threshold: number; precision: number; recall: number } | undefined;
  for (const example of sorted) {
    if (example.isFraud) truePositives++;
    else falsePositives++;
    const precision = truePositives / (truePositives + falsePositives);
    const recall = truePositives / totalPositives;
    if (precision >= minPrecision && (best === undefined || recall > best.recall)) {
      best = { threshold: example.score, precision, recall };
    }
  }
  return best;
}
```

Aquí está el módulo en un script de entrenamiento. El conjunto de prueba conserva la tasa natural de fraude de 0.07 por ciento, así que la precisión y la exhaustividad que reporta son las que va a ver el equipo de riesgos.

```typescript
interface FraudModel {
  predict(features: number[]): number; // probability of fraud on the training distribution
}

declare function loadTransactions(month: string): Promise<Transaction[]>;
declare function trainGradientBoosting(
  rows: Transaction[],
  options: { classWeights?: Record<"fraud" | "legit", number> },
): Promise<FraudModel>;

const rand = mulberry32(20261101);
const transactions = await loadTransactions("2026-10");
const { train, test } = stratifiedSplit(transactions, (t) => t.isFraud, 0.2, rand);

// Downsample to 10 percent fraud, then weight what imbalance remains.
const { rows: balanced, negativeKeepRate } = downsampleNegatives(train, (t) => t.isFraud, 0.1, rand);
const fraudCount = balanced.filter((t) => t.isFraud).length;
const model = await trainGradientBoosting(balanced, {
  classWeights: balancedClassWeights(fraudCount, balanced.length - fraudCount),
});

// Weighting also shifts scores, so production systems usually fit a
// calibration curve on held-out data instead of relying on the formula alone.
const scored = test.map((t) => ({
  score: correctForDownsampling(model.predict(t.features), negativeKeepRate),
  isFraud: t.isFraud,
}));

const operatingPoint = chooseThreshold(scored, 0.8);
if (!operatingPoint) throw new Error("No threshold reaches 80 percent precision; revisit features");
console.log(
  `Block above ${operatingPoint.threshold.toFixed(4)}: ` +
    `precision ${(operatingPoint.precision * 100).toFixed(1)}%, recall ${(operatingPoint.recall * 100).toFixed(1)}%`,
);
```

Los detalles que importan son los que es fácil hacer mal. La división ocurre antes de cualquier remuestreo, así que ningún ejemplo de fraude duplicado o sintético se filtra al conjunto de prueba. La tasa de muestreo se devuelve y se usa después, porque una puntuación de un modelo entrenado con 10 por ciento de fraude no es una probabilidad en un mundo con 0.07 por ciento de fraude. Y el umbral viene de un requisito del negocio ("al menos el 80 por ciento de las transacciones bloqueadas deberían ser fraude de verdad") en lugar del 0.5 predeterminado.

## Cuándo usarlo

- La clase que te importa representa unos cuantos puntos porcentuales de los datos o menos, y un modelo base la ignora casi siempre.
- Los costos de los falsos negativos y de los falsos positivos difieren, y puedes expresar esa diferencia como pesos o como una meta de precisión o de exhaustividad.
- Entrenar con el conjunto de datos completo es lento, y submuestrear la mayoría aceleraría los experimentos sin perder mucha señal.
- Puedes conservar un conjunto de validación y uno de prueba con la distribución natural de clases para medir el efecto con honestidad.
- Los consumidores posteriores necesitan probabilidades calibradas, y estás preparado para corregir las puntuaciones después del remuestreo.

## Cuándo no usarlo

- El desbalance es leve (digamos 30/70) y un modelo simple ya alcanza la exhaustividad requerida. El rebalanceo entonces agrega complejidad y descalibración a cambio de poca ganancia.
- Tienes tan pocos ejemplos de la minoría (unas cuantas docenas) que ningún remuestreo puede enseñarle al modelo cómo se ven. Recolecta más etiquetas, usa reglas o replantéalo como detección de anomalías.
- El consumidor de las puntuaciones necesita probabilidades crudas y no tienes forma de calibrarlas después.
- Los ejemplos de la minoría son sobre todo ruido en las etiquetas. Sobremuestrear el ruido hace que el modelo aprenda el ruido.
- Solo necesitas un ranking (por ejemplo, los 100 casos principales para revisión manual cada día). Una métrica de ranking y un presupuesto fijo de revisión pueden bastar sin cambiar la mezcla de entrenamiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Hace que el modelo de verdad aprenda la clase rara en lugar de ignorarla | Cambia la probabilidad a priori del modelo, así que las puntuaciones crudas exageran la clase rara hasta que se corrigen |
| El submuestreo encoge los conjuntos de entrenamiento y acelera la iteración | El submuestreo descarta información a menos que se combine con ensambles |
| Los pesos de clase no cambian nada de los datos y son baratos de probar | Los pesos grandes vuelven más ruidoso el entrenamiento y pueden desestabilizar la optimización |
| El sobremuestreo y SMOTE conservan cada ejemplo de la mayoría | Los ejemplos de la minoría duplicados o sintéticos fomentan el sobreajuste y pueden crear puntos poco realistas |
| Te obliga a elegir métricas y umbrales que reflejen los costos reales | Agrega tasas de muestreo, pesos y calibración como configuración que debe viajar con el modelo |

La tensión central está entre darle una voz más fuerte a la clase rara y mantener precisa la visión del mundo del modelo. Cada técnica de rebalanceo le dice al modelo una pequeña mentira sobre qué tan común es la clase rara, y esa mentira mejora lo que aprende sobre la frontera entre clases. Luego tienes que retirar la mentira al momento de la inferencia, mediante la corrección de la probabilidad a priori, la calibración o un umbral elegido con datos naturales. Los equipos que se saltan ese segundo paso terminan con modelos que hacen sonar la alarma demasiado seguido en producción.

## Notas de implementación

- **Primero divide, después remuestrea.** Remuestrea solo la partición de entrenamiento. Si un ejemplo duplicado o generado con SMOTE tiene un gemelo cercano en el conjunto de prueba, tus métricas serán descabelladamente optimistas.
- **Estratifica cada división.** Con 0.07 por ciento de positivos, una división de validación aleatoria del 10 por ciento puede contener muy pocos casos de fraude. Las divisiones estratificadas, o la validación cruzada estratificada, mantienen estables los conteos.
- **Prefiere PR AUC sobre ROC AUC para las clases raras.** La curva [característica operativa del receptor](https://en.wikipedia.org/wiki/Receiver_operating_characteristic) puede verse excelente incluso cuando la precisión en umbrales útiles es mala, porque la tasa de falsos positivos se diluye con la enorme mayoría.
- **Registra los metadatos del muestreo con el modelo.** Guarda la tasa de conservación de negativos, los pesos de clase y el mapeo de calibración junto con el artefacto del modelo para que el código de servicio aplique la misma corrección.
- **Submuestreo más ensamble.** Entrena N modelos con N subconjuntos disjuntos de la mayoría, cada uno con todos los ejemplos de la minoría, y promédialos. Usas todos los datos mientras cada modelo se entrena rápido.
- **Combínalo con conciencia del tiempo.** Los patrones de fraude derivan. Divide por tiempo (entrena con septiembre, prueba con octubre) además de por clase, y vigila la proporción de clases en producción con la [Evaluación continua del modelo](../evaluación-continua-del-modelo/).
- **Intégralo al pipeline.** El muestreo es parte del entrenamiento, así que pertenece al [Pipeline de ML](../pipeline-de-ml/) reproducible, con una semilla fija.

## Usos conocidos

- La biblioteca scikit-learn expone `class_weight="balanced"` en muchos estimadores, usando la misma fórmula de ponderación que el ejemplo de arriba.
- La biblioteca imbalanced-learn proporciona submuestreo y sobremuestreo aleatorios, SMOTE y sus variantes, y clasificadores de ensamble balanceados que se conectan a los pipelines de scikit-learn.
- Keras acepta un argumento `class_weight` en `Model.fit`, y XGBoost ofrece `scale_pos_weight` para el desbalance binario.
- La focal loss se introdujo para la detección densa de objetos, donde las regiones de fondo superan con mucho a los objetos, y ahora es común en las bibliotecas de detección.
- El Machine Learning Crash Course de Google recomienda submuestrear con aumento de peso para los conjuntos de datos desbalanceados.

## Patrones relacionados

- [Replanteamiento](../replanteamiento/): cuando el rebalanceo no puede ayudar, convierte el clasificador de la clase rara en una detección de anomalías o en una regresión sobre el costo esperado.
- [Ensambles](../ensambles/): se combinan de forma natural con el submuestreo, permitiendo que cada integrante vea un subconjunto distinto de la mayoría.
- [Cascada](../cascada/): otra respuesta a los casos raros, que enruta las entradas inusuales a un modelo especializado en lugar de reponderar uno solo.
- [Evaluación continua del modelo](../evaluación-continua-del-modelo/): vigila si la proporción de clases y la exhaustividad en producción todavía coinciden con aquello para lo que entrenaste.
- [Pipeline de ML](../pipeline-de-ml/): donde el muestreo, la ponderación y la calibración corren de forma reproducible en cada reentrenamiento.
- [Almacén de características](../almacén-de-características/): aporta características consistentes para el entrenamiento y el servicio, lo que importa más cuando la señal de la clase rara es escasa.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, capítulo 3, "Rebalancing". <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Nitesh V. Chawla, Kevin W. Bowyer, Lawrence O. Hall y W. Philip Kegelmeyer, "SMOTE: Synthetic Minority Over-sampling Technique", *Journal of Artificial Intelligence Research* 16, 2002. <https://doi.org/10.1613/jair.953>
- Haibo He y Edwardo A. Garcia, "Learning from Imbalanced Data", *IEEE Transactions on Knowledge and Data Engineering* 21(9), 2009. <https://doi.org/10.1109/TKDE.2008.239>
- Tsung-Yi Lin, Priya Goyal, Ross Girshick, Kaiming He y Piotr Dollár, "Focal Loss for Dense Object Detection", ICCV 2017. <https://arxiv.org/abs/1708.02002>
- Gary King y Langche Zeng, "Logistic Regression in Rare Events Data", *Political Analysis* 9(2), 2001.
- Google, Machine Learning Crash Course, "Imbalanced datasets". <https://developers.google.com/machine-learning/crash-course/overfitting/imbalanced-datasets>
- Guillaume Lemaître, Fernando Nogueira y Christos K. Aridas, "Imbalanced-learn: A Python Toolbox to Tackle the Curse of Imbalanced Datasets in Machine Learning", *Journal of Machine Learning Research* 18, 2017. Documentación: <https://imbalanced-learn.org/stable/>
- Wikipedia, "Oversampling and undersampling in data analysis". <https://en.wikipedia.org/wiki/Oversampling_and_undersampling_in_data_analysis>
