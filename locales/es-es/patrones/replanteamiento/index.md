---
title: Replanteamiento
slug: replanteamiento
category: ai-and-ml
kind: pattern
summary: Cambia la representación de salida de un problema de aprendizaje automático, por ejemplo convirtiendo una regresión en una clasificación sobre cubetas, para que el modelo pueda expresar lo que de verdad necesita decir.
aliases:
  - Replanteamiento del problema
  - Replanteamiento de la salida
  - Reframing
  - Problem reframing
  - Output reframing
tags:
  - machine-learning
  - problem-representation
  - uncertainty
  - model-design
related:
  - rebalanceo
  - cascada
  - ensambles
  - embeddings
  - predicciones-en-dos-fases
  - evaluación-continua-del-modelo
---
# Replanteamiento

## Resumen

El replanteamiento cambia cómo se plantea un problema de aprendizaje automático: cuál es la etiqueta y qué forma toma la salida del modelo. El movimiento clásico es convertir una [regresión](https://en.wikipedia.org/wiki/Regression_analysis) en una [clasificación](https://en.wikipedia.org/wiki/Statistical_classification) sobre cubetas de valores, para que el modelo devuelva una distribución de probabilidad completa en lugar de un solo número; el movimiento inverso, y los cambios de objetivo, también son replanteamientos. Recurres a él cuando el planteamiento obvio esconde la incertidumbre, ignora la estructura de la etiqueta u optimiza lo que no es.

## También conocido como

Replanteamiento del problema, replanteamiento de la salida. Las formas específicas tienen sus propios nombres: regresión por cubetas, regresión ordinal, clasificación como regresión.

## Intención

Elegir la representación de salida que mejor coincida con la decisión que apoyará la predicción, aun cuando difiera de la lectura más literal de la pregunta.

## Problema

Una app de entrega de comida muestra un tiempo estimado de entrega en el checkout. El primer modelo es el obvio: regresión sobre minutos, entrenada con el error cuadrático medio sobre los pedidos históricos. Su error medio parece correcto en el panel. Los clientes siguen descontentos.

Al mirar más de cerca, los tiempos de entrega de muchos restaurantes son bimodales. O el repartidor ya está cerca y el pedido llega en unos 20 minutos, o el restaurante está saturado y tarda 45. El modelo de regresión, al minimizar el error cuadrático, predice 32 minutos para esos pedidos: un momento en el que casi ningún pedido llega de verdad. Peor aún, el equipo de producto quiere mostrar un rango («de 25 a 40 min») y prometer un cupón por entrega tardía cuando el percentil 90 exceda el objetivo del restaurante. Un solo número no puede sostener nada de eso.

La pregunta «¿cuántos minutos faltan para la entrega?» suena a regresión. La decisión a la que sirve (qué rango mostrar, si avisarle al cliente) necesita una distribución.

## Contexto y fuerzas

- **El planteamiento literal no siempre es el útil.** La pregunta que hacen las personas usuarias y la representación que mejor aprende un modelo pueden diferir.
- **Las estimaciones puntuales esconden la incertidumbre.** La regresión entrenada con el error cuadrático devuelve una media condicional, que puede caer entre las modas de una distribución multimodal y no dice nada de la dispersión.
- **La clasificación da distribuciones gratis.** Una salida [softmax](https://en.wikipedia.org/wiki/Softmax_function) sobre cubetas produce probabilidades que puedes convertir en cuantiles, intervalos y estimaciones de riesgo.
- **Agrupar en cubetas pierde precisión.** Una cubeta de 40 a 50 minutos no puede distinguir 41 de 49, y demasiadas cubetas reparten demasiado los datos de entrenamiento.
- **El orden importa.** La clasificación simple trata «de 10 a 15 minutos» y «de 120 a 180 minutos» como respuestas igual de equivocadas para una entrega de 12 minutos; la etiqueta tiene un orden que la pérdida ignora.
- **Los objetivos se alejan de las metas del negocio.** Predecir clics es fácil y abundante; predecir la satisfacción es lo que quiere el negocio. Replantear el objetivo puede cerrar esa brecha, al coste de etiquetas más ruidosas.

## Solución

Pregúntate para qué se usará la predicción, y después elige la etiqueta y la forma de salida que sirvan a ese uso, aunque eso signifique plantear un problema de aprendizaje distinto. Los replanteamientos comunes son:

- **De regresión a clasificación.** Discretiza el objetivo continuo en cubetas y entrena un clasificador. La salida es una probabilidad por cubeta, de la que derivas una media, una mediana, cualquier cuantil o la probabilidad de exceder un umbral. Esto gestiona con elegancia los objetivos multimodales.
- **De clasificación a regresión.** Cuando las clases son en realidad puntos de una escala (satisfacción del cliente de 1 a 5, niveles de severidad), o cuando la clase se deriva de una cantidad continua (fraude si la pérdida excede un umbral), predice la cantidad subyacente y aplícale el umbral después. La [regresión ordinal](https://en.wikipedia.org/wiki/Ordinal_regression) está entre ambas.
- **De una sola etiqueta a varias etiquetas.** Cuando un elemento puede pertenecer a varias clases a la vez, replantéalo como [clasificación multietiqueta](https://en.wikipedia.org/wiki/Multi-label_classification) con salidas sigmoides independientes en lugar de un softmax que obliga a que haya un solo ganador.
- **Cambiar el objetivo.** Reemplaza una etiqueta sustituta fácil por una más cercana al objetivo real: predice el tiempo de visualización en lugar del clic, o predice el coste esperado de un caso de fraude en lugar de un indicador binario.
- **Planteamiento multitarea.** Entrena un modelo con dos cabezas, por ejemplo una cabeza de regresión y una cabeza de clasificación por cubetas, para que cada una regularice a la otra y obtengas ambas salidas.

Los participantes son:

- **Codificador de etiquetas**: mapea los resultados crudos (minutos, dólares, categorías) a la etiqueta de entrenamiento replanteada.
- **Modelo**: entrenado con la etiqueta replanteada y la pérdida correspondiente.
- **Decodificador de salida**: convierte la salida cruda del modelo de vuelta en las cantidades que necesita el producto (estimación puntual, intervalo, probabilidad de exceder un umbral).
- **Consumidor**: la funcionalidad de cara a la persona usuaria o el servicio posterior que toma la decisión.

El codificador y el decodificador deben coincidir exactamente en las fronteras de las cubetas o en las escalas, así que trátalos como una sola unidad versionada que se entrega con el modelo.

## Estructura

```mermaid
flowchart LR
    Outcome[Raw outcome: minutes to delivery] --> Encoder[Label encoder: minutes to bucket index]
    Encoder --> Training[Train classifier with softmax over buckets]
    Training --> Model[Model]
    Request[Checkout request] --> Model
    Model --> Probs[Bucket probabilities]
    Probs --> Decoder[Output decoder]
    Decoder --> Mean[Expected minutes]
    Decoder --> Range[P10 to P90 range]
    Decoder --> Risk[Probability of exceeding promise]
```

El lado izquierdo se ejecuta en el momento del entrenamiento y convierte cada resultado histórico en una etiqueta de cubeta. El lado derecho se ejecuta en el momento de servir: el modelo produce probabilidades sobre las mismas cubetas, y el decodificador calcula lo que pida el consumidor. Como el decodificador trabaja sobre una distribución completa, las nuevas preguntas de producto («¿cuál es la probabilidad de que este pedido tarde más de una hora?») rara vez necesitan un modelo nuevo.

## Ejemplo

Este módulo en TypeScript define el esquema de cubetas para los tiempos de entrega, codifica las etiquetas de entrenamiento y decodifica las probabilidades por cubeta de un modelo en los números que necesita la página de checkout. Dentro de una cubeta, supone que los valores están repartidos de forma uniforme, lo que mantiene continuos los cuantiles.

```typescript
export interface Bucket {
  lowerMinutes: number;
  upperMinutes: number; // exclusive; Infinity for the open-ended last bucket
  representativeMinutes: number; // value used when computing the mean
}

export function buildBuckets(edges: readonly number[], tailWidth: number): Bucket[] {
  const buckets: Bucket[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const lower = edges[i]!;
    const upper = edges[i + 1]!;
    buckets.push({ lowerMinutes: lower, upperMinutes: upper, representativeMinutes: (lower + upper) / 2 });
  }
  const last = edges.at(-1)!;
  buckets.push({ lowerMinutes: last, upperMinutes: Number.POSITIVE_INFINITY, representativeMinutes: last + tailWidth / 2 });
  return buckets;
}

// Narrow buckets where most orders land, wider ones in the tail.
export const ETA_BUCKETS: readonly Bucket[] = buildBuckets(
  [0, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120],
  60,
);

export function encodeLabel(actualMinutes: number, buckets: readonly Bucket[] = ETA_BUCKETS): number {
  if (!Number.isFinite(actualMinutes) || actualMinutes < 0) {
    throw new RangeError(`Invalid delivery time: ${actualMinutes}`);
  }
  const index = buckets.findIndex((b) => actualMinutes >= b.lowerMinutes && actualMinutes < b.upperMinutes);
  return index === -1 ? buckets.length - 1 : index;
}

export interface EtaSummary {
  expectedMinutes: number;
  p10Minutes: number;
  p50Minutes: number;
  p90Minutes: number;
  probabilityLaterThan(minutes: number): number;
}

export function decodeDistribution(probabilities: readonly number[], buckets: readonly Bucket[] = ETA_BUCKETS): EtaSummary {
  if (probabilities.length !== buckets.length) {
    throw new Error(`Expected ${buckets.length} probabilities, got ${probabilities.length}`);
  }
  const total = probabilities.reduce((sum, p) => sum + p, 0);
  if (Math.abs(total - 1) > 1e-3) throw new Error(`Probabilities sum to ${total}, not 1`);

  const cdf = (minutes: number): number => {
    let mass = 0;
    buckets.forEach((b, i) => {
      const p = probabilities[i]!;
      if (minutes >= b.upperMinutes) mass += p;
      else if (minutes > b.lowerMinutes && Number.isFinite(b.upperMinutes)) {
        mass += (p * (minutes - b.lowerMinutes)) / (b.upperMinutes - b.lowerMinutes);
      }
    });
    return Math.min(1, mass);
  };

  const quantile = (q: number): number => {
    let cumulative = 0;
    for (const [i, b] of buckets.entries()) {
      const p = probabilities[i]!;
      if (cumulative + p >= q && p > 0) {
        if (!Number.isFinite(b.upperMinutes)) return b.lowerMinutes; // open tail: report its floor
        return b.lowerMinutes + ((q - cumulative) / p) * (b.upperMinutes - b.lowerMinutes);
      }
      cumulative += p;
    }
    return buckets.at(-1)!.lowerMinutes;
  };

  return {
    expectedMinutes: buckets.reduce((sum, b, i) => sum + probabilities[i]! * b.representativeMinutes, 0),
    p10Minutes: quantile(0.1),
    p50Minutes: quantile(0.5),
    p90Minutes: quantile(0.9),
    probabilityLaterThan: (minutes) => 1 - cdf(minutes),
  };
}
```

El entrenamiento usa `encodeLabel` para construir los objetivos; el servicio usa `decodeDistribution` sobre la salida softmax. El servicio de checkout entonces toma decisiones de producto a partir de la distribución en lugar de a partir de una sola conjetura.

```typescript
interface EtaModel {
  version: string;
  predictProbabilities(features: Record<string, number>): Promise<number[]>;
}

declare const etaModel: EtaModel;

interface CheckoutQuote {
  label: string;
  promisedMinutes: number;
  offerLateVoucher: boolean;
  modelVersion: string;
}

export async function quoteDelivery(
  features: Record<string, number>,
  restaurantTargetMinutes: number,
): Promise<CheckoutQuote> {
  const probabilities = await etaModel.predictProbabilities(features);
  const eta = decodeDistribution(probabilities);

  const low = Math.round(eta.p10Minutes / 5) * 5;
  const high = Math.max(low + 5, Math.round(eta.p90Minutes / 5) * 5);
  return {
    label: `${low} to ${high} min`,
    promisedMinutes: high,
    // Offer a voucher when there is a meaningful chance of missing the restaurant's target.
    offerLateVoucher: eta.probabilityLaterThan(restaurantTargetMinutes) > 0.25,
    modelVersion: etaModel.version,
  };
}

// Training side: the same buckets turn historical outcomes into class labels.
const historical = [{ minutes: 18.4 }, { minutes: 47.0 }, { minutes: 133.5 }];
console.log(historical.map((o) => encodeLabel(o.minutes))); // [2, 8, 13]
```

Para el restaurante bimodal, el modelo pone la mayor parte de su masa en las cubetas de 15 a 25 y de 40 a 50. El rango de P10 a P90 es honesto sobre esa dispersión, y la lógica del cupón usa la probabilidad real de un pedido tardío en lugar de la distancia a una media engañosa.

## Cuándo usarlo

- El objetivo es continuo, y necesitas intervalos, cuantiles o la probabilidad de cruzar un umbral, no solo una estimación puntual.
- La distribución del objetivo es multimodal o muy sesgada, así que una media condicional cae donde ocurren pocos resultados reales.
- Las etiquetas de clase son en realidad niveles ordenados o umbrales sobre una cantidad continua, y tratarlas como categorías sin relación desperdicia información.
- La etiqueta que tienes es un sustituto débil del objetivo del negocio, y hay disponible una etiqueta distinta más cercana a ese objetivo.
- Un elemento puede llevar varias etiquetas a la vez, y un softmax de una sola etiqueta obliga a una elección falsa.

## Cuándo no usarlo

- Necesitas alta precisión en un valor continuo (calibración de sensores, importes financieros) y la tolerancia de error es más estrecha que cualquier ancho razonable de cubeta.
- El objetivo es unimodal y se comporta bien, y una estimación puntual con una banda de error conocida es todo lo que necesita el consumidor.
- Tienes muy pocos datos para rellenar muchas cubetas; las cubetas dispersas dan probabilidades ruidosas. Considera en su lugar la regresión por cuantiles.
- La etiqueta replanteada es mucho más difícil de recopilar o mucho más ruidosa que la original, así que el modelo aprendería menos, no más.
- El problema real es el desbalance de clases en un clasificador por lo demás bien planteado; el [Rebalanceo](../rebalanceo/) atiende eso de forma más directa.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Recoge la incertidumbre y la multimodalidad que esconde una estimación puntual | Agrupar en cubetas pierde resolución dentro de cada cubeta |
| Un modelo responde muchas preguntas de producto (media, rango, riesgo de exceder un umbral) | Las fronteras de las cubetas pasan a ser una decisión de diseño que necesita ajuste y versionado |
| La clasificación softmax es robusta a los valores atípicos del objetivo | La entropía cruzada simple ignora el orden entre las cubetas |
| Cambiar el objetivo puede alinear el modelo con el objetivo real del negocio | Un objetivo nuevo puede tener etiquetas más ruidosas o que llegan más lento |
| Replantear como regresión conserva la información ordinal que la clasificación descarta | Aplicarle un umbral a una regresión añade otro parámetro que ajustar |

La tensión central está entre la expresividad y la precisión. Una distribución sobre cubetas dice más del mundo que un solo número, pero dice cada parte con una resolución más burda. Las cubetas más finas restauran la precisión y dejan a cada cubeta con pocos ejemplos de entrenamiento. Una solución práctica es poner las fronteras de las cubetas donde cambian las decisiones (alrededor de los objetivos de los restaurantes, alrededor de los umbrales de la promesa) y mantenerlas burdas en lo demás, o entrenar un modelo multitarea que prediga tanto la distribución por cubetas como un valor de regresión.

## Notas de implementación

- **Elige las fronteras a partir de los datos y de la decisión.** Las fronteras basadas en cuantiles le dan a cada cubeta recuentos de entrenamiento parecidos. Las fronteras basadas en decisiones ponen la resolución donde importa. Mezclar ambas funciona bien.
- **Versiona el codificador y el decodificador con el modelo.** Un modelo entrenado con 14 cubetas no se puede decodificar con un esquema de 15 cubetas. Entrega la definición de las cubetas dentro del artefacto del modelo, o en el paso de [Transformación](../transformación/) que viaja con él.
- **Respeta el orden cuando existe.** Las opciones incluyen la regresión ordinal, las pérdidas de enlace acumulativo o el suavizado de etiquetas que reparte la masa del objetivo a las cubetas vecinas.
- **Verifica la calibración.** Las probabilidades por cubeta solo son útiles si están calibradas. Representa gráficamente las frecuencias predichas contra las observadas por cubeta con datos reservados, y vuelve a verificarlas en producción con la [Evaluación continua del modelo](../evaluación-continua-del-modelo/).
- **Considera alternativas que conservan la continuidad.** La [regresión por cuantiles](https://en.wikipedia.org/wiki/Quantile_regression) predice directamente cuantiles específicos; las redes de densidad de mezcla predicen los parámetros de un [modelo de mezcla](https://en.wikipedia.org/wiki/Mixture_model). Ambas evitan las cubetas al coste de un entrenamiento más complejo.
- **El replanteamiento también aplica a las clases raras.** Cuando los positivos son rarísimos, replantear un clasificador como detección de anomalías o como regresión sobre la pérdida esperada puede funcionar mejor que el remuestreo.

## Usos conocidos

- Lakshmanan, Robinson y Munn describen cómo replantear la predicción de lluvia como clasificación sobre cubetas de cantidad, para que el modelo pueda representar la probabilidad de que no llueva junto con una dispersión de cantidades.
- El artículo de recomendaciones de YouTube de Covington, Adams y Sargin describe cómo entrenar con el tiempo de visualización esperado en lugar de la tasa de clics, usando regresión logística ponderada, para no premiar el clickbait.
- WaveNet modela el audio crudo cuantizando los valores de las muestras en 256 niveles y prediciéndolos con un softmax, una regresión replanteada como clasificación.

## Patrones relacionados

- [Rebalanceo](../rebalanceo/): trata con frecuencias de clases sesgadas; replantear como detección de anomalías o regresión es una de sus salidas de emergencia.
- [Cascada](../cascada/): divide un problema en etapas, a veces después de replantear la primera etapa como una pregunta más simple.
- [Ensambles](../ensambles/): combinan varios modelos; un replanteamiento multitarea obtiene parte del mismo beneficio dentro de un solo modelo.
- [Embeddings](../embeddings/): replantean la representación de entrada, mientras que el replanteamiento cambia la representación de salida.
- [Predicciones en dos fases](../predicciones-en-dos-fases/): a menudo replantea la primera fase como una pregunta burda de sí o no para que quepa en un dispositivo pequeño.
- [Evaluación continua del modelo](../evaluación-continua-del-modelo/): verifica en producción que las probabilidades por cubeta sigan calibradas.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, capítulo 3, «Reframing». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Paul Covington, Jay Adams y Emre Sargin, «Deep Neural Networks for YouTube Recommendations», Proceedings of the 10th ACM Conference on Recommender Systems (RecSys), 2016.
- Aaron van den Oord y colegas, «WaveNet: A Generative Model for Raw Audio», 2016. <https://arxiv.org/abs/1609.03499>
- Christopher M. Bishop, «Mixture Density Networks», informe técnico NCRG/94/004, Aston University, 1994.
- Roger Koenker, *Quantile Regression*, Cambridge University Press, 2005.
- Ian Goodfellow, Yoshua Bengio y Aaron Courville, *Deep Learning*, MIT Press, 2016. <https://www.deeplearningbook.org/>
- Wikipedia, «Ordinal regression». <https://en.wikipedia.org/wiki/Ordinal_regression>
- Wikipedia, «Multi-label classification». <https://en.wikipedia.org/wiki/Multi-label_classification>
