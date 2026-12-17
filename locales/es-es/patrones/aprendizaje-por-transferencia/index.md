---
title: Aprendizaje por transferencia
slug: aprendizaje-por-transferencia
category: ai-and-ml
kind: pattern
summary: Parte de un modelo entrenado en una tarea grande y relacionada y adáptalo a tu tarea, para que necesites muchos menos datos etiquetados y mucho menos cómputo que entrenando desde cero.
aliases:
  - Ajuste fino
  - Preentrenar y después ajustar
  - Extracción de características de un modelo preentrenado
  - Transfer Learning
  - Fine-Tuning
  - Pretrain then Fine-Tune
  - Feature Extraction from a Pretrained Model
tags:
  - machine-learning
  - model-training
  - deep-learning
  - data-efficiency
related:
  - embeddings
  - puntos-de-control
  - prompting-con-pocos-ejemplos
  - versionado-de-modelos
  - generación-aumentada-por-recuperación
  - ensambles
  - replanteamiento
---
# Aprendizaje por transferencia

## Resumen

El [aprendizaje por transferencia](https://en.wikipedia.org/wiki/Transfer_learning) reutiliza lo que un modelo aprendió en una tarea como punto de partida para otra. Tomas una red preentrenada con un conjunto de datos grande, conservas la mayoría de sus capas (a menudo congeladas), reemplazas la capa de salida específica de la tarea y entrenas con tu propio conjunto pequeño de datos etiquetados. Las capas preentrenadas ya saben representar imágenes, texto o audio; tú solo le enseñas al modelo qué hacer con esas representaciones.

## También conocido como

Ajuste fino (fine-tuning, cuando se actualizan los pesos preentrenados), extracción de características (feature extraction, cuando se congelan), preentrenar y después ajustar (pretrain then fine-tune). Muy relacionado con la [adaptación de dominio](https://en.wikipedia.org/wiki/Domain_adaptation).

## Intención

Construir un modelo preciso para una tarea con datos etiquetados limitados, cómputo limitado o ambos, transfiriendo representaciones aprendidas de una tarea fuente más grande.

## Problema

Tu aseguradora quiere enrutar los correos de reclamaciones entrantes al equipo correcto: coches, hogar, viajes, salud o revisión de fraude. Tienes 3000 correos etiquetados, etiquetados por una supervisora de reclamaciones muy ocupada a lo largo de dos semanas. Un clasificador de texto entrenado desde cero con 3000 ejemplos aprende reglas frágiles de palabras clave: envía a coches cualquier cosa que mencione «coche», incluida una reclamación de hogar sobre un coche que se estrelló contra un garaje. No puede reconocer que «cancelaron mi vuelo y el hotel no me quiso reembolsar» es una reclamación de viajes, porque esas palabras exactas aparecen solo en unos cuantos correos de entrenamiento.

Conseguir 300 000 etiquetas llevaría años del tiempo de la supervisora. Entrenar un modelo de lenguaje grande desde cero costaría mucho más de lo que vale el proyecto, y de todos modos necesitaría esas etiquetas.

Lo que quieres es un modelo que ya entienda inglés, para que los 3000 ejemplos solo tengan que enseñarle las cinco categorías. Ese modelo existe: alguien más lo entrenó con miles de millones de frases. La tarea es tomar prestado su conocimiento sin heredar su trabajo original.

## Contexto y fuerzas

- **Las etiquetas son caras; los datos sin etiquetar y el cómputo del preentrenamiento son de alguien más.** Los modelos preentrenados públicos y comerciales encarnan presupuestos de entrenamiento enormes.
- **Las capas inferiores son generales, las superiores son específicas.** Las primeras capas de una red de visión detectan bordes y texturas; las primeras capas de un modelo de lenguaje codifican la sintaxis y el significado de las palabras. Estas se transfieren bien. Las capas finales codifican la tarea fuente y por lo general no.
- **La fuente y el destino deben estar relacionados.** La transferencia de fotografías a radiografías funciona en parte; la transferencia de texto en inglés a secuencias de proteínas funciona mal.
- **Los datos pequeños sobreajustan los modelos grandes.** Actualizar cada peso de un modelo de 100 millones de parámetros con 3000 ejemplos puede destruir lo que sabía, una forma de [interferencia catastrófica](https://en.wikipedia.org/wiki/Catastrophic_interference).
- **Los modelos preentrenados traen equipaje.** Sus licencias, sesgos, formatos de entrada y tamaño vienen junto con su conocimiento.
- **El coste de servicio sigue al modelo base.** Una cabeza pequeña sobre un codificador grande paga de todos modos el codificador en cada solicitud.

## Solución

Parte de un modelo preentrenado, córtalo en una capa cuya salida sea una representación general (a menudo llamada la capa cuello de botella), conéctale una nueva cabeza específica de la tarea y entrena.

Dos estrategias principales están en los extremos de un espectro:

1. **Extracción de características.** Congela por completo las capas preentrenadas. Pasa tus datos por ellas para obtener [embeddings](../embeddings/), y entrena solo la cabeza nueva. Rápida, barata, robusta con muy pocos datos, y puedes precalcular los embeddings una sola vez.
2. **Ajuste fino.** Inicializa con los pesos preentrenados y sigue entrenando algunas o todas las capas con tus datos, por lo general con una tasa de aprendizaje mucho menor que la del entrenamiento original. Es más preciso cuando tienes suficientes datos y el dominio destino difiere del de la fuente, a un coste mayor y con más riesgo de sobreajuste.

Entre ambas está el descongelamiento gradual: entrena primero la cabeza con todo congelado, después descongela el bloque superior, después el siguiente, cada uno con una tasa de aprendizaje menor. Las variantes eficientes en parámetros, como los adaptadores y la adaptación de rango bajo (LoRA), entrenan un número pequeño de pesos añadidos manteniendo fijos los originales.

Participantes:

- **Modelo fuente**: preentrenado con un conjunto de datos grande, cargado desde un [punto de control](../puntos-de-control/).
- **Cuello de botella**: la capa cuya salida pasa a ser la representación para la tarea nueva.
- **Cabeza de la tarea**: una capa nueva inicializada al azar (o una red pequeña) para las etiquetas destino.
- **Política de congelamiento**: qué capas se entrenan, y con qué tasa de aprendizaje.
- **Conjunto de datos destino**: el pequeño conjunto etiquetado para tu tarea.

## Estructura

```mermaid
flowchart LR
  subgraph Pretrained["Pretrained source model (frozen or slow learning rate)"]
    I[input text] --> L1[lower layers: tokens, syntax]
    L1 --> L2[middle layers: meaning]
    L2 --> BN[bottleneck representation]
    BN -.-> OH[original head: discarded]
  end
  BN --> H[new task head: 5 claim types]
  H --> Y[predicted team]
  D[(3,000 labeled emails)] --> H
```

Las capas preentrenadas convierten la entrada cruda en una representación rica. La capa de salida original se descarta. Una cabeza nueva mapea la representación a tus etiquetas y es la única parte que se entrena en el modo de extracción de características. En el modo de ajuste fino, los gradientes también fluyen de vuelta a las capas preentrenadas, por lo general con una tasa de aprendizaje mucho menor.

## Ejemplo

El servicio de enrutamiento de abajo usa un codificador de frases preentrenado como extractor de características congelado y entrena una cabeza [softmax](https://en.wikipedia.org/wiki/Softmax_function) con las reclamaciones etiquetadas. El codificador es una interfaz: en producción envuelve un modelo preentrenado servido por un runtime de inferencia; aquí un sustituto determinista mantiene el ejemplo autocontenido.

```typescript
interface SentenceEncoder {
  readonly modelId: string; // for example "multilingual-e5-small@v2"
  readonly dimensions: number;
  encode(texts: readonly string[]): Promise<Float32Array[]>;
}

const ClaimTeams = ['auto', 'home', 'travel', 'health', 'fraud-review'] as const;
type ClaimTeam = (typeof ClaimTeams)[number];

type LabeledClaim = { text: string; team: ClaimTeam };

class SoftmaxHead {
  readonly weights: Float32Array[]; // one row per class

  constructor(readonly dims: number, readonly classes: number) {
    this.weights = Array.from({ length: classes }, () => new Float32Array(dims + 1)); // +1 bias
  }

  probabilities(x: Float32Array): number[] {
    const logits = this.weights.map((w) => w[this.dims] + x.reduce((s, v, i) => s + v * w[i], 0));
    const max = Math.max(...logits);
    const exps = logits.map((l) => Math.exp(l - max));
    const total = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / total);
  }

  step(x: Float32Array, label: number, learningRate: number, l2: number): void {
    const p = this.probabilities(x);
    for (let c = 0; c < this.classes; c++) {
      const grad = p[c] - (c === label ? 1 : 0);
      const w = this.weights[c];
      for (let i = 0; i < this.dims; i++) w[i] -= learningRate * (grad * x[i] + l2 * w[i]);
      w[this.dims] -= learningRate * grad;
    }
  }
}

class ClaimRouter {
  private constructor(
    private readonly encoder: SentenceEncoder,
    private readonly head: SoftmaxHead,
  ) {}

  // Feature extraction: the encoder is frozen; only the head learns.
  static async train(encoder: SentenceEncoder, data: readonly LabeledClaim[], epochs = 30): Promise<ClaimRouter> {
    const embeddings = await encoder.encode(data.map((d) => d.text)); // computed once
    const labels = data.map((d) => ClaimTeams.indexOf(d.team));
    const head = new SoftmaxHead(encoder.dimensions, ClaimTeams.length);
    for (let epoch = 0; epoch < epochs; epoch++) {
      const lr = 0.5 / (1 + epoch * 0.1);
      embeddings.forEach((x, i) => head.step(x, labels[i], lr, 1e-4));
    }
    return new ClaimRouter(encoder, head);
  }

  async route(emailBody: string): Promise<{ team: ClaimTeam; confidence: number; encoder: string }> {
    const [x] = await this.encoder.encode([emailBody]);
    const p = this.head.probabilities(x);
    const best = p.indexOf(Math.max(...p));
    return { team: ClaimTeams[best], confidence: p[best], encoder: this.encoder.modelId };
  }
}

// Stand-in for a pretrained encoder: hashed, normalized bag of words.
const demoEncoder: SentenceEncoder = {
  modelId: 'demo-hash-encoder@1',
  dimensions: 256,
  async encode(texts) {
    return texts.map((text) => {
      const v = new Float32Array(256);
      for (const word of text.toLowerCase().match(/[a-z]+/g) ?? []) {
        let h = 0;
        for (const ch of word) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        v[h % 256] += 1;
      }
      const norm = Math.hypot(...v) || 1;
      return v.map((x) => x / norm);
    });
  },
};

const labeled: LabeledClaim[] = [
  { text: 'Rear-ended at a stop light, bumper and trunk damaged', team: 'auto' },
  { text: 'Pipe burst in the basement and flooded the kitchen', team: 'home' },
  { text: 'Flight canceled and the hotel refused to refund my booking', team: 'travel' },
  { text: 'Emergency room visit after a fall, need reimbursement', team: 'health' },
  { text: 'Same receipt submitted under three different policy numbers', team: 'fraud-review' },
];

const router = await ClaimRouter.train(demoEncoder, labeled);
console.log(await router.route('The airline canceled my flight and I lost two hotel nights'));
```

Las decisiones de diseño sostienen el patrón. La identidad del codificador viaja con cada predicción, así que puedes saber qué modelo base la produjo. Los embeddings se calculan una sola vez por ejemplo de entrenamiento, lo que hace casi gratis el entrenamiento de la cabeza y te permite reentrenarla en segundos cuando cambian las etiquetas. Y como el codificador está detrás de una interfaz, pasar más adelante al ajuste fino (donde los pesos del codificador también cambian) significa producir una versión nueva del codificador, no reescribir el enrutador.

## Cuándo usarlo

- Tienes desde unos cientos hasta unas decenas de miles de ejemplos etiquetados, muy pocos para entrenar un modelo profundo desde cero.
- Existe un modelo preentrenado para la misma modalidad (imágenes, texto, audio, código) y un dominio relacionado.
- Necesitas una línea base fuerte rápido; un codificador congelado más una cabeza lineal es a menudo una referencia sorprendentemente difícil de superar.
- Muchas tareas relacionadas comparten un tipo de entrada: un codificador puede alimentar varias cabezas baratas.
- El cómputo para entrenar es limitado, pero la inferencia con el modelo preentrenado es asequible.

## Cuándo no usarlo

- Tienes datos etiquetados abundantes en un dominio muy distinto de cualquier modelo preentrenado disponible; entrenar desde cero puede ser factible y mejor.
- Datos tabulares estructurados con columnas significativas, donde los árboles con gradient boosting por lo general superan a las representaciones profundas transferidas.
- La licencia, la procedencia o los sesgos conocidos del modelo preentrenado lo hacen inaceptable para tu uso.
- La inferencia debe ejecutarse en hardware diminuto y el modelo preentrenado adecuado más pequeño sigue siendo demasiado grande; considera la destilación o un modelo pequeño hecho a la medida.
- Un modelo de lenguaje grande con [Prompting con pocos ejemplos](../prompting-con-pocos-ejemplos/) ya alcanza tu objetivo de precisión; no entrenar nada puede ser más barato de construir y mantener.
- El conocimiento que necesitas es factual y cambia a menudo (catálogos de productos, políticas); la [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/) aporta los hechos en el momento de la consulta en lugar de grabarlos en los pesos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Buena precisión con conjuntos de datos etiquetados pequeños | Hereda los sesgos, los puntos ciegos y los términos de licencia del modelo fuente |
| Grandes ahorros de cómputo y tiempo de entrenamiento | El coste de servicio y la latencia los fija el tamaño del modelo base |
| Líneas base fuertes y rápidas | Transferencia negativa cuando los dominios fuente y destino difieren demasiado |
| Un codificador puede servir a muchas tareas | El ajuste fino con pocos datos puede borrar el conocimiento general (olvido catastrófico) |
| Los embeddings precalculados abaratan el reentrenamiento de la cabeza | Actualizar el modelo base invalida cada cabeza construida sobre él |

La tensión central está entre cuánto conservas y cuánto adaptas. Congelar todo es barato, estable y eficiente en datos, pero limita la precisión a lo que la representación fuente puede expresar sobre tu problema. Hacer ajuste fino de todo adapta por completo pero necesita más datos, tasas de aprendizaje cuidadosas y validación para no arruinar la representación. La mayoría de los equipos empieza con todo congelado, mide y descongela solo hasta donde los datos lo respaldan.

## Notas de implementación

- **Iguala exactamente el preprocesamiento.** Usa el tokenizador, el tamaño de imagen y la normalización del modelo base. Este es el patrón [Transformación](../transformación/) aplicado al modelo de alguien más.
- **Usa una tasa de aprendizaje pequeña para las capas preentrenadas**, a menudo de 10 a 100 veces menor que la de la cabeza nueva, y caliéntala de forma gradual.
- **Congela las estadísticas de la normalización por lotes** en los modelos de visión cuando hagas ajuste fino con lotes pequeños, o se van a alejar de lo que esperan los pesos preentrenados.
- **Versiona juntos el modelo base y la cabeza.** Una cabeza entrenada con los embeddings del codificador v1 no tiene sentido con el codificador v2. Registra el par en el [Versionado de modelos](../versionado-de-modelos/).
- **Evalúa contra una línea base entrenada desde cero** y una línea base con el codificador congelado antes de hacer ajuste fino. Si el ajuste fino no supera a las características congeladas con datos reservados, quédate con la configuración más simple.
- **Cuidado con el cambio de dominio.** Inspecciona los errores por subgrupo; los modelos preentrenados a menudo rinden menos con dialectos, condiciones de imagen o terminología poco representados en los datos fuente.
- **El ajuste fino eficiente en parámetros** (adaptadores, LoRA, prompt tuning) guarda un delta pequeño por tarea en lugar de una copia completa del modelo, lo que importa cuando sirves muchas tareas desde una sola base.

## Usos conocidos

- La clasificación de imágenes con backbones preentrenados en ImageNet de torchvision o Keras Applications, un punto de partida estándar en imágenes médicas, comercio minorista e inspección de manufactura.
- BERT y sus descendientes, publicados de forma explícita para que se les haga ajuste fino en tareas de lenguaje posteriores (Devlin et al., 2018).
- ULMFiT introdujo las tasas de aprendizaje discriminativas y el descongelamiento gradual para la clasificación de texto (Howard y Ruder, 2018).
- Hugging Face Transformers y su hub de modelos distribuyen puntos de control preentrenados con APIs diseñadas para el ajuste fino.
- La guía para desarrolladores de Keras documenta un flujo de congelar, entrenar la cabeza, descongelar y hacer ajuste fino.

## Patrones relacionados

- [Embeddings](../embeddings/): las representaciones que produce un modelo preentrenado congelado; el aprendizaje por transferencia a menudo es «entrenar una cabeza sobre embeddings».
- [Puntos de control](../puntos-de-control/): los estados guardados que hacen portables a los modelos preentrenados.
- [Prompting con pocos ejemplos](../prompting-con-pocos-ejemplos/): adapta un modelo grande mediante ejemplos en el prompt, sin ninguna actualización de pesos.
- [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/): añade conocimiento en el momento de la consulta en lugar de entrenarlo.
- [Versionado de modelos](../versionado-de-modelos/): da seguimiento a las versiones del modelo base y de la cabeza como una unidad.
- [Ensambles](../ensambles/): combinar varios modelos con ajuste fino es una forma común de exprimir más precisión.
- [Replanteamiento](../replanteamiento/): a veces replantear la tarea destino para que se parezca a la tarea fuente hace que la transferencia funcione mejor.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describe Transfer Learning entre los patrones que modifican el entrenamiento del modelo. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Sinno Jialin Pan y Qiang Yang, «A Survey on Transfer Learning», *IEEE Transactions on Knowledge and Data Engineering*, 22(10), 2010. <https://doi.org/10.1109/TKDE.2009.191>
- Jason Yosinski, Jeff Clune, Yoshua Bengio y Hod Lipson, «How transferable are features in deep neural networks?», Advances in Neural Information Processing Systems 27, 2014. <https://arxiv.org/abs/1411.1792>
- Jeremy Howard y Sebastian Ruder, «Universal Language Model Fine-tuning for Text Classification», ACL, 2018. <https://arxiv.org/abs/1801.06146>
- Jacob Devlin, Ming-Wei Chang, Kenton Lee y Kristina Toutanova, «BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding», 2018. <https://arxiv.org/abs/1810.04805>
- Edward J. Hu et al., «LoRA: Low-Rank Adaptation of Large Language Models», 2021. <https://arxiv.org/abs/2106.09685>
- Keras, «Transfer learning and fine-tuning», guías para desarrolladores de Keras. <https://keras.io/guides/transfer_learning/>
- Wikipedia, «Transfer learning». <https://en.wikipedia.org/wiki/Transfer_learning>
