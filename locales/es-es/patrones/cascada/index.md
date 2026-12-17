---
title: Cascada
slug: cascada
category: ai-and-ml
kind: pattern
summary: Encadena modelos en secuencia para que cada etapa gestione las entradas de las que está segura y pase solo el resto a una etapa posterior, más especializada o más cara.
aliases:
  - Cascada de modelos
  - Clasificadores en cascada
  - Inferencia en varias etapas
  - Cascade
  - Model Cascade
  - Cascading Classifiers
  - Multi-Stage Inference
tags:
  - machine-learning
  - inference
  - cost-optimization
  - model-serving
related:
  - ensambles
  - enrutamiento-de-llm
  - predicciones-en-dos-fases
  - humano-en-el-circuito
  - pipeline-de-ml
  - cadena-de-responsabilidad
  - replanteamiento
  - alternativa-de-respaldo
---
# Cascada

## Resumen

Una cascada ejecuta una secuencia de modelos en la que las etapas iniciales deciden qué entradas pasan a las etapas posteriores. La forma común va de lo barato a lo caro: un modelo rápido responde la mayoría fácil y escala el resto difícil o ambiguo a un modelo más lento y más preciso, y al final a una persona. Una segunda forma divide un problema en subproblemas: un modelo detecta qué tipo de caso es una entrada, y un modelo especializado en ese tipo hace la predicción. De cualquier manera, cada etapa hace el trabajo en el que es buena, y el sistema en conjunto es más barato o más preciso que cualquier modelo individual.

## También conocido como

Cascada de modelos (model cascade), [clasificadores en cascada](https://en.wikipedia.org/wiki/Cascading_classifiers) (cascading classifiers), inferencia en varias etapas y, en búsqueda, ranking en varias etapas o recuperar y después reordenar (retrieve-then-rerank).

## Intención

Gastar el cómputo caro, o la atención humana, solo en las entradas que lo necesitan, y dividir los problemas con subpoblaciones distintas en etapas que se puedan resolver bien cada una.

## Problema

Tu marketplace recibe dos millones de publicaciones de productos al día, y cada una se debe revisar en busca de artículos prohibidos antes de publicarse. Tienes un modelo multimodal grande que lee el título, la descripción y las fotos y juzga las violaciones de políticas con una precisión excelente. Cuesta alrededor de un céntimo por publicación y tarda dos segundos. Ejecutarlo sobre cada publicación cuesta 20 000 dólares al día y retrasa a cada vendedor.

Mira el tráfico, sin embargo. Aproximadamente el 90 % de las publicaciones están obviamente bien: un libro de bolsillo de segunda mano, una funda de teléfono, un casco de bicicleta. Otro pequeño porcentaje está obviamente mal: palabras clave y hashes de imagen que coinciden con productos falsificados o prohibidos conocidos. Una pequeña regresión logística sobre características de texto y una consulta de hash perceptual gestionan esos casos en un milisegundo por una fracción diminuta de céntimo. Solo el resto ambiguo, quizá el 5 %, de verdad necesita el modelo grande, y una fracción de esos necesita a una persona especialista en confianza y seguridad.

El problema opuesto aparece en otra parte de la misma empresa. El modelo de tiempos de envío rinde mal porque la mayoría de los paquetes van por redes terrestres normales mientras que una minoría pasa por aduanas o agentes de carga con dinámicas completamente distintas. Un solo modelo entrenado con todos es mediocre en ambos. Te iría mejor decidiendo primero «¿es este un envío de carga internacional?» y después prediciendo con un modelo entrenado solo con ese tipo.

## Contexto y fuerzas

- **La dificultad de las entradas varía.** La mayor parte del tráfico real es fácil; una cola larga es difícil. Un solo modelo dimensionado para la cola difícil desperdicia capacidad en el grueso fácil.
- **El coste y la latencia escalan con el tamaño del modelo.** Los modelos grandes cuestan más por predicción y responden más lento.
- **La confianza es imperfecta.** El escalado depende de que una etapa sepa cuándo podría estar equivocada. Las puntuaciones sin calibrar hacen poco fiables los umbrales.
- **Los errores se acumulan.** Una etapa inicial que se equivoca con confianza nunca escala; su error es definitivo. La precisión de la cascada está limitada por la falsa confianza de sus primeras etapas.
- **Las subpoblaciones difieren.** Cuando los casos raros se comportan distinto, un modelo entrenado con todo queda dominado por el caso común.
- **Más etapas, más operaciones.** Cada etapa tiene sus propios datos de entrenamiento, umbrales, monitorización y versiones, y los cambios en una mueven el tráfico que ve la siguiente.

## Solución

Organiza los modelos como etapas. Cada etapa produce una predicción con una puntuación de confianza, y una regla de decisión por etapa acepta la predicción y se detiene, o pasa la entrada (y opcionalmente la salida de la etapa) a la siguiente etapa. La última etapa siempre responde; a menudo es una persona revisora.

Fija los umbrales de cada etapa con datos de validación teniendo en mente el coste aguas abajo. Para una primera etapa barata, por lo general quieres una [precisión](https://en.wikipedia.org/wiki/Precision_and_recall) muy alta en las decisiones que acepta, y aceptas que escale más de lo estrictamente necesario. Calibra las puntuaciones de cada etapa para que los umbrales signifiquen lo que dicen.

Para la variante que divide el problema, la primera etapa es un clasificador que identifica la subpoblación, y cada etapa posterior es un modelo especializado entrenado solo con su subpoblación. Entrena los modelos posteriores con los casos que la primera etapa de verdad les envía, no con agrupaciones de la verdad de referencia, para que vean entradas realistas, incluidos los errores de la primera etapa.

Participantes:

- **Etapas**: modelos ordenados del más barato o más general al más caro o más especializado.
- **Compuerta (regla de decisión)**: por etapa, los umbrales que deciden aceptar o escalar.
- **Controlador de la cascada**: ejecuta las etapas en orden, registra qué etapa decidió y hace cumplir los presupuestos.
- **Etapa terminal**: la etapa que siempre responde, como un modelo grande o una cola de revisión humana.

## Estructura

```mermaid
flowchart LR
  L[listing] --> S1[stage 1: rules and hash lookup]
  S1 -- confident --> D1[decision]
  S1 -- unsure --> S2[stage 2: small text model]
  S2 -- confident --> D2[decision]
  S2 -- unsure --> S3[stage 3: large multimodal model]
  S3 -- confident --> D3[decision]
  S3 -- unsure --> H[stage 4: human review queue]
  H --> D4[decision]
```

Cada publicación entra en la etapa más barata. Una etapa que está segura en cualquier dirección (claramente permitida o claramente prohibida) decide y se detiene. Si no, la publicación se mueve a la derecha. El tráfico se adelgaza en cada paso, así que las etapas más caras ven una fracción pequeña del volumen.

## Ejemplo

El servicio de moderación de abajo implementa un controlador de cascada genérico y tres etapas automatizadas, con una cola humana al final. Cada etapa informa de una probabilidad de violación. Las compuertas aceptan decisiones solo fuera de una banda de incertidumbre, y el controlador registra la etapa que decidió y el coste acumulado.

```typescript
type Listing = {
  listingId: string;
  title: string;
  description: string;
  imageHashes: string[];
};

type Verdict = 'allow' | 'block' | 'review';

type StageResult = { violationProbability: number };

interface Stage<TInput> {
  readonly name: string;
  readonly costCents: number;
  readonly allowBelow: number; // accept "allow" when p < allowBelow
  readonly blockAbove: number; // accept "block" when p > blockAbove
  evaluate(input: TInput): Promise<StageResult>;
}

type CascadeOutcome = {
  verdict: Verdict;
  decidedBy: string;
  violationProbability: number | null;
  costCents: number;
  trail: { stage: string; p: number }[];
};

class Cascade<TInput> {
  constructor(
    private readonly stages: readonly Stage<TInput>[],
    private readonly onUnresolved: (input: TInput, trail: CascadeOutcome['trail']) => Promise<void>,
  ) {}

  async decide(input: TInput): Promise<CascadeOutcome> {
    const trail: CascadeOutcome['trail'] = [];
    let costCents = 0;

    for (const stage of this.stages) {
      const { violationProbability: p } = await stage.evaluate(input);
      costCents += stage.costCents;
      trail.push({ stage: stage.name, p });

      if (p < stage.allowBelow) return { verdict: 'allow', decidedBy: stage.name, violationProbability: p, costCents, trail };
      if (p > stage.blockAbove) return { verdict: 'block', decidedBy: stage.name, violationProbability: p, costCents, trail };
    }

    await this.onUnresolved(input, trail);
    return { verdict: 'review', decidedBy: 'human-queue', violationProbability: null, costCents, trail };
  }
}

// Stage 1: exact matches against known prohibited items, nearly free.
const knownBadHashes = new Set(['a91f03c2', '5be7d410']);
const hashLookup: Stage<Listing> = {
  name: 'hash-lookup',
  costCents: 0.001,
  allowBelow: -1, // never allows on its own: absence of a match proves little
  blockAbove: 0.5,
  evaluate: async (l) => ({ violationProbability: l.imageHashes.some((h) => knownBadHashes.has(h)) ? 1 : 0 }),
};

// Stage 2: a small calibrated text model, served in-process.
const riskyTerms = ['replica', 'counterfeit', 'unlocked firearm', 'prescription only'];
const textModel: Stage<Listing> = {
  name: 'text-logreg-v4',
  costCents: 0.01,
  allowBelow: 0.02,
  blockAbove: 0.97,
  evaluate: async (l) => {
    const text = `${l.title} ${l.description}`.toLowerCase();
    const hits = riskyTerms.filter((t) => text.includes(t)).length;
    return { violationProbability: 1 / (1 + Math.exp(-(-4.5 + 3 * hits))) };
  },
};

// Stage 3: a large multimodal model behind an HTTP API (stubbed here).
const largeModel: Stage<Listing> = {
  name: 'multimodal-large-2026-10',
  costCents: 1,
  allowBelow: 0.1,
  blockAbove: 0.9,
  evaluate: async (l) => ({ violationProbability: l.title.toLowerCase().includes('replica') ? 0.95 : 0.4 }),
};

const reviewQueue: Listing[] = [];
const moderation = new Cascade<Listing>([hashLookup, textModel, largeModel], async (listing) => {
  reviewQueue.push(listing);
});

// Usage
const listings: Listing[] = [
  { listingId: 'L-1', title: 'Hardcover cookbook, like new', description: 'Minor shelf wear', imageHashes: ['0c1d2e3f'] },
  { listingId: 'L-2', title: 'Designer bag replica', description: 'Looks just like the real thing', imageHashes: ['77aa0012'] },
  { listingId: 'L-3', title: 'Vintage watch', description: 'Unbranded, needs battery', imageHashes: ['a91f03c2'] },
  { listingId: 'L-4', title: 'Prescription only lenses', description: 'Unopened box', imageHashes: ['19fe88d0'] },
];

for (const listing of listings) {
  const outcome = await moderation.decide(listing);
  console.log(listing.listingId, outcome.verdict, 'by', outcome.decidedBy, `cost ${outcome.costCents.toFixed(3)}¢`);
}
console.log('awaiting human review:', reviewQueue.map((l) => l.listingId));
```

Las compuertas sostienen el diseño. La consulta de hash puede bloquear ante una coincidencia pero nunca permite por sí sola, porque la ausencia de una coincidencia dice poco. La banda del modelo de texto es estrecha del lado de «permitir» (solo se acepta un riesgo muy bajo) porque un falso permiso es el error caro en la moderación. El rastro de puntuaciones por etapa se registra con cada resultado para que después puedas ajustar los umbrales contra las decisiones de las personas revisoras y ver cómo fluye el tráfico por las etapas.

## Cuándo usarlo

- Las entradas varían mucho en dificultad y la mayoría son fáciles: moderación, detección de fraude, clasificación de documentos, filtrado de spam, ranking de búsqueda.
- Existe un modelo de alta precisión pero es demasiado lento o caro para ejecutarlo sobre todo.
- Necesitas una etapa final con un humano en el circuito y debes mantener pequeña la cola humana.
- El problema contiene subpoblaciones distintas (casos típicos frente a casos inusuales) que conviene modelar por separado.
- Aplican objetivos de latencia estrictos a la mayoría de las solicitudes, mientras que una minoría puede tolerar un camino más lento.
- Con LLMs, un modelo pequeño puede responder la mayoría de las consultas y un modelo de frontera se reserva para el resto, como se exploró en FrugalGPT.

## Cuándo no usarlo

- Todas las entradas son más o menos igual de difíciles; las tasas de escalado serán altas y la cascada añade latencia sin ahorrar coste.
- Las etapas iniciales no pueden producir puntuaciones de confianza fiables, así que no puedes fijar umbrales que mantengan precisas sus decisiones aceptadas.
- El coste de un error cometido con confianza en una etapa inicial es inaceptable y no se puede acotar con umbrales; ejecuta el modelo preciso sobre todo.
- La latencia total del camino escalado (la suma de todas las etapas) excede el presupuesto; considera ejecutar las etapas en paralelo, como un [Ensamble](../ensambles/), o enrutar directamente.
- Un solo clasificador barato puede elegir el modelo correcto de antemano a partir de las características de la entrada; eso es el [Enrutamiento de LLM](../enrutamiento-de-llm/), que evita pagar por los intentos iniciales fallidos.
- El modelo está fallando más que dudando (tiempos de espera agotados, errores); gestiona eso con una [Alternativa de respaldo](../alternativa-de-respaldo/), que trata de la disponibilidad, no de la dificultad.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Grandes ahorros de coste cuando la mayoría de las entradas son fáciles | Las entradas escaladas pagan la latencia de cada etapa por la que pasan |
| Baja latencia para el caso común | Los errores con confianza de las etapas iniciales nunca se corrigen |
| Mantiene gestionables las colas de revisión humana | Los umbrales necesitan calibración y reajustes periódicos |
| Las etapas especializadas modelan mejor las subpoblaciones | El tráfico de cada etapa depende de las anteriores, lo que complica el entrenamiento y la evaluación |
| Las etapas se pueden mejorar o reemplazar de forma independiente | Más modelos que versionar, monitorizar y mantener consistentes |

La tensión central está entre los ahorros y el riesgo de confiar en etapas baratas. Cada entrada que se queda en una etapa inicial es dinero ahorrado y, si se equivocó, un error que el mejor modelo nunca pudo corregir. Mover los umbrales intercambia ambos directamente: una banda de incertidumbre más ancha escala más, lo que cuesta dinero y latencia, y detecta más errores. Mide la curva con datos de validación, elige un punto de operación de forma explícita y revísalo cuando cambien el tráfico o los modelos.

## Notas de implementación

- **Calibra cada etapa.** Los umbrales sobre puntuaciones sin calibrar derivan cada vez que se reentrena un modelo. El escalado de Platt o la regresión isotónica con datos reservados hacen que una probabilidad de 0,97 siga significando 97 %.
- **Evalúa la cascada de punta a punta.** Informa de la precisión, el coste por entrada, los percentiles de latencia y la tasa de escalado de todo el sistema, más la precisión de cada etapa sobre el tráfico que de verdad decide.
- **Entrena las etapas posteriores con tráfico realista.** Las etapas posteriores ven una porción sesgada de las entradas. Entrénalas y valídalas con lo que las etapas anteriores de verdad les pasan.
- **Mantén las etapas en un solo pipeline.** Cuando la cascada divide un problema en subproblemas, reentrena y vuelve a desplegar las etapas juntas en un [Pipeline de ML](../pipeline-de-ml/), porque cambiar la primera etapa cambia los datos de entrenamiento del resto.
- **Registra el rastro.** Guarda la puntuación de cada etapa con el resultado. Los veredictos humanos sobre los elementos escalados se convierten en datos de entrenamiento etiquetados para las etapas anteriores.
- **Limita el presupuesto.** Haz cumplir un presupuesto de coste o de tiempo por solicitud para que una ráfaga de entradas difíciles no abrume la etapa cara; desvía la carga a la cola de revisión o a un valor predeterminado conservador.
- **Vigila la deriva en las tasas de escalado.** Una tasa de escalado en aumento es una señal precoz de que las entradas cambiaron o de que una etapa se degradó.

## Usos conocidos

- El detector de rostros de Viola-Jones (2001) usaba una cascada con boosting de clasificadores cada vez más complejos para descartar la mayoría de las regiones de la imagen después de unas cuantas pruebas baratas; el `CascadeClassifier` de OpenCV implementa este enfoque.
- Los motores de búsqueda y los recomendadores usan ranking en varias etapas: una etapa de recuperación barata selecciona candidatos y modelos progresivamente más caros reordenan conjuntos más pequeños (Wang, Lin y Metzler, 2011).
- FrugalGPT (Chen, Zaharia y Zou, 2023) estudió cascadas de LLMs que consultan primero modelos más baratos y escalan según un evaluador aprendido.
- La detección de la palabra de activación en el dispositivo seguida de una verificación del lado del servidor, que este catálogo describe como [Predicciones en dos fases](../predicciones-en-dos-fases/), es una cascada de dos etapas a través del hardware.

## Patrones relacionados

- [Ensambles](../ensambles/): también combinan varios modelos, pero cada integrante responde cada entrada; una cascada se detiene en cuanto una etapa está segura.
- [Enrutamiento de LLM](../enrutamiento-de-llm/): elige un modelo de antemano a partir de las características de la entrada; una cascada prueba el modelo barato y escala según su propia confianza.
- [Predicciones en dos fases](../predicciones-en-dos-fases/): una cascada dividida entre un dispositivo en el borde y la nube.
- [Humano en el circuito](../humano-en-el-circuito/): la etapa terminal usual, y la fuente de etiquetas para mejorar las anteriores.
- [Pipeline de ML](../pipeline-de-ml/): entrena y despliega las etapas juntas para que se mantengan consistentes.
- [Cadena de responsabilidad](../cadena-de-responsabilidad/): el ancestro orientado a objetos, donde cada gestor atiende una solicitud o la pasa.
- [Replanteamiento](../replanteamiento/): dividir un problema en subproblemas es una forma de replanteamiento.
- [Alternativa de respaldo](../alternativa-de-respaldo/): escala ante un fallo en lugar de ante la incertidumbre.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describe Cascade entre los patrones de representación del problema. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Paul Viola y Michael Jones, «Rapid Object Detection using a Boosted Cascade of Simple Features», IEEE Conference on Computer Vision and Pattern Recognition, 2001. <https://doi.org/10.1109/CVPR.2001.990517>
- Lingjiao Chen, Matei Zaharia y James Zou, «FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance», 2023. <https://arxiv.org/abs/2305.05176>
- Lidan Wang, Jimmy Lin y Donald Metzler, «A Cascade Ranking Model for Efficient Ranked Retrieval», ACM SIGIR, 2011.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994, para Chain of Responsibility.
- Documentación de OpenCV, «Cascade Classifier». <https://docs.opencv.org/4.x/db/d28/tutorial_cascade_classifier.html>
- Wikipedia, «Cascading classifiers». <https://en.wikipedia.org/wiki/Cascading_classifiers>
- Wikipedia, «Viola-Jones object detection framework». <https://en.wikipedia.org/wiki/Viola%E2%80%93Jones_object_detection_framework>
