---
title: Prompting con pocos ejemplos
slug: prompting-con-pocos-ejemplos
category: ai-and-ml
kind: pattern
summary: Muéstrale a un modelo de lenguaje un puñado de ejemplos resueltos de entrada y salida en el prompt para que infiera la tarea, el formato y el criterio que quieres sin ningún entrenamiento.
aliases:
  - Aprendizaje en contexto
  - Prompting con varios ejemplos
  - Prompting por ejemplo
  - Few-Shot Prompting
  - In-Context Learning
  - Multishot Prompting
  - Prompting by Example
tags:
  - llm
  - prompt-engineering
  - in-context-learning
related:
  - prompting-de-cadena-de-pensamiento
  - salida-estructurada
  - generación-aumentada-por-recuperación
  - embeddings
  - aprendizaje-por-transferencia
  - gestión-de-la-ventana-de-contexto
  - llm-como-juez
  - encadenamiento-de-prompts
---
# Prompting con pocos ejemplos

## Resumen

El prompting con pocos ejemplos pone en el prompt un número pequeño de entradas de ejemplo con sus salidas deseadas, antes de la entrada real. El modelo capta el patrón (las etiquetas, el formato, el nivel de detalle, la gestión de los casos límite) a partir de los ejemplos y lo aplica al caso nuevo. Es la forma más rápida de dirigir un modelo hacia un comportamiento específico, y a menudo la más efectiva, sin llegar a entrenarlo.

## También conocido como

Aprendizaje en contexto (In-Context Learning), prompting con varios ejemplos (Multishot Prompting), prompting por ejemplo (Prompting by Example). «Zero-shot» significa sin ejemplos, «one-shot» significa uno, y «few-shot» por lo general significa de dos a unas cuantas decenas.

## Intención

Comunicar una tarea mediante demostración y no solo mediante descripción, para que un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) de propósito general produzca salidas que coincidan con tus etiquetas, tu formato y tus decisiones de criterio, sin cambiar sus pesos.

## Problema

Operas una tienda en línea y quieres que un modelo dirija los correos de soporte entrantes a una de cinco colas: `shipping`, `returns`, `billing`, `product-question` y `account`. Escribes una instrucción cuidadosa que lista las colas y lo que pertenece a cada una. Funciona para los casos obvios y se tambalea con el resto.

«Mi paquete dice entregado pero nunca me llegó, ¿me podéis devolver el dinero?» va a `billing` en lugar de `shipping`, porque tu equipo gestiona los paquetes perdidos en envíos aunque el cliente mencione dinero. «¿Puedo cambiar el correo de mi pedido?» va a `account`, aunque tu equipo dirige los cambios de pedido a `shipping`. A veces el modelo responde «Shipping» con mayúscula, o añade una frase de explicación, y tu intérprete se atraganta.

Puedes seguir añadiendo reglas a la instrucción, pero cada regla engendra nuevas ambigüedades, y el prompt se convierte en un manual de políticas que nadie puede mantener. Estas decisiones son fáciles de mostrar y difíciles de describir. Tus líderes de soporte podrían etiquetar veinte correos limítrofes en diez minutos, y esos veinte ejemplos llevan más información sobre tus convenciones que dos páginas de reglas.

## Contexto y fuerzas

- **Algunas convenciones son más fáciles de mostrar que de enunciar.** El tono, el nivel de detalle y dónde trazar las fronteras difusas entre categorías se resisten a una descripción precisa.
- **El entrenamiento es lento y costoso.** El ajuste fino, una forma de [Aprendizaje por transferencia](../aprendizaje-por-transferencia/), necesita cientos o miles de ejemplos etiquetados, un pipeline de entrenamiento y decisiones sobre el alojamiento del modelo. Puede que todavía no tengas esos datos.
- **El contexto es finito y no es gratis.** Cada ejemplo usa tokens en cada solicitud, añade coste y latencia y compite con otro contenido por la [ventana de contexto](../gestión-de-la-ventana-de-contexto/).
- **Los modelos copian los ejemplos con demasiada fidelidad.** Imitan rasgos superficiales (longitud, redacción, distribución de etiquetas), no solo la regla que se pretende.
- **La selección y el orden importan.** La investigación ha mostrado que la elección y el orden de los ejemplos pueden mover la precisión de forma sustancial.
- **Los ejemplos se pudren.** Los cambios de producto hacen que los ejemplos antiguos queden mal, y nadie lo nota hasta que las salidas se degradan.

## Solución

Reúne un conjunto de pares de entrada y salida de alta calidad y representativos, e incluye algunos en el prompt, con el formato exacto que quieres que tenga la salida del modelo. Pon primero la instrucción, después los ejemplos, después la entrada real, y deja que el modelo complete el patrón.

Brown y sus colegas (2020) mostraron con GPT-3 que los modelos lo bastante grandes realizan este tipo de [aprendizaje en contexto](https://en.wikipedia.org/wiki/In-context_learning): dadas unas cuantas demostraciones, realizan tareas para las que nunca se entrenaron explícitamente, a veces de forma competitiva con sistemas ajustados. Trabajos posteriores encontraron que gran parte del beneficio viene de mostrar el espacio de etiquetas, la distribución de las entradas y el formato, no solo de la corrección de cada par individual (Min y sus colegas, 2022). En otras palabras, los ejemplos sobre todo le enseñan al modelo *qué tipo de tarea es esta y qué aspecto tiene la respuesta*, que es justo con lo que tienen dificultades las descripciones.

Los participantes son:

- **Instrucción**: un enunciado corto de la tarea y sus restricciones. Los ejemplos no la reemplazan; la afinan.
- **Banco de ejemplos**: una colección curada y versionada de pares etiquetados, incluidos casos límite deliberados.
- **Selector**: elige qué ejemplos van en un prompt en particular. La selección estática usa un conjunto fijo; la selección dinámica recupera los ejemplos más parecidos a la entrada actual.
- **Formateador**: presenta los ejemplos de forma consistente, ya sea como turnos alternados de usuario y asistente o como bloques delimitados dentro de un mensaje.
- **Modelo**: completa el patrón para la entrada nueva.

La selección dinámica es una forma de recuperación: calcula el [embedding](../embeddings/) de cada ejemplo con un modelo de embeddings, calcula el de la entrada que llega y elige los vecinos más cercanos. Liu y sus colegas (2021) encontraron que los ejemplos semánticamente parecidos superan a los aleatorios. Es la misma maquinaria que la [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/), pero lo que recuperas son demostraciones de la tarea, no hechos a partir de los cuales responder.

## Estructura

```mermaid
flowchart LR
    I[New input] --> S[Selector]
    B[(Example bank)] --> S
    S --> F[Formatter]
    T[Instruction] --> F
    I --> F
    F --> P[Prompt: instruction, examples, input]
    P --> M[LLM]
    M --> O[Output in the demonstrated format]
```

El selector elige ejemplos del banco, ya sea fijos o en función de la entrada nueva. El formateador monta la instrucción, los ejemplos y la entrada nueva en un solo prompt, presentando cada ejemplo exactamente en el formato de salida que esperas. El modelo ve un patrón con un hueco al final y lo rellena.

## Ejemplo

Un enrutador de tickets con selección dinámica de ejemplos. Elige los correos etiquetados más parecidos, conserva al menos un ejemplo por cola para que el modelo vea el espacio completo de etiquetas, y da formato a los ejemplos como turnos previos de la conversación.

```typescript
const QUEUES = ["shipping", "returns", "billing", "product-question", "account"] as const;
type Queue = (typeof QUEUES)[number];

interface LabeledEmail {
  id: string;
  subject: string;
  body: string;
  queue: Queue;
  embedding: number[];
}

type Message = { role: "user" | "assistant"; content: string };

interface ChatModel {
  complete(args: { system: string; messages: Message[]; maxTokens: number; temperature: number }): Promise<string>;
}

interface Embedder {
  embed(text: string): Promise<number[]>;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

// Nearest neighbors, plus the best example of any queue not yet covered.
function selectExamples(bank: LabeledEmail[], query: number[], k: number): LabeledEmail[] {
  const ranked = bank
    .map((example) => ({ example, score: cosine(example.embedding, query) }))
    .sort((a, b) => b.score - a.score);

  const chosen = ranked.slice(0, k);
  for (const queue of QUEUES) {
    if (!chosen.some((c) => c.example.queue === queue)) {
      const best = ranked.find((r) => r.example.queue === queue);
      if (best) chosen.push(best);
    }
  }
  // Most similar last, closest to the real input.
  return chosen.sort((a, b) => a.score - b.score).map((c) => c.example);
}

const formatEmail = (subject: string, body: string) => `<email>\nSubject: ${subject}\n\n${body}\n</email>`;

const SYSTEM = `You route customer emails for an online store to one support queue.
Queues: ${QUEUES.join(", ")}.
Missing, late, or damaged deliveries go to shipping, even if the customer asks for money back.
Changes to an order that has not shipped go to shipping.
Answer with the queue name only.`;

export class TicketRouter {
  constructor(
    private readonly model: ChatModel,
    private readonly embedder: Embedder,
    private readonly bank: LabeledEmail[],
    private readonly k = 6,
  ) {}

  async route(subject: string, body: string): Promise<Queue> {
    const query = await this.embedder.embed(`${subject}\n${body}`);
    const examples = selectExamples(this.bank, query, this.k);

    const messages: Message[] = examples.flatMap((ex): Message[] => [
      { role: "user", content: formatEmail(ex.subject, ex.body) },
      { role: "assistant", content: ex.queue },
    ]);
    messages.push({ role: "user", content: formatEmail(subject, body) });

    const answer = (await this.model.complete({ system: SYSTEM, messages, maxTokens: 5, temperature: 0 })).trim();
    const queue = QUEUES.find((q) => q === answer.toLowerCase());
    if (!queue) throw new Error(`Unexpected routing answer: ${JSON.stringify(answer)}`);
    return queue;
  }
}

// Usage
declare const model: ChatModel;
declare const embedder: Embedder;
declare function loadExampleBank(version: string): Promise<LabeledEmail[]>;

const router = new TicketRouter(model, embedder, await loadExampleBank("2026-11"));
const queue = await router.route(
  "Where is my order?",
  "Tracking says delivered yesterday but there is nothing at my door. I'd like a refund.",
);
console.log(queue); // "shipping", following the demonstrated convention
```

La instrucción todavía enuncia las dos políticas que causaban problemas, y los ejemplos las demuestran. El banco de ejemplos se carga por versión, así que puedes atar una regresión del enrutamiento al cambio del banco que la causó. La salida se valida contra las etiquetas permitidas en lugar de confiar en ella; para algo más rico que una sola etiqueta, combina el prompting con pocos ejemplos con [Salida estructurada](../salida-estructurada/).

## Cuándo usarlo

- La tarea depende de convenciones que son más fáciles de demostrar que de describir: fronteras entre categorías, estilo de la casa, tono, nivel de detalle.
- Necesitas un formato de salida específico y el modelo se sigue desviando de él.
- Tienes unas cuantas decenas de buenos ejemplos pero no los miles que quiere el ajuste fino.
- Quieres iterar rápido: editar ejemplos lleva minutos, reentrenar lleva días.
- Las entradas varían mucho, y recuperar casos pasados parecidos le da al modelo precedentes directamente relevantes.

## Cuándo no usarlo

- Una instrucción clara ya obtiene el comportamiento que quieres. Los prompts sin ejemplos son más cortos, más baratos y no sesgan las salidas hacia los rasgos superficiales de los ejemplos.
- Tienes miles de ejemplos etiquetados y un volumen alto. Ajustar un modelo más pequeño puede ser más barato y más preciso que pagar por prompts largos en cada solicitud.
- La tarea necesita variedad creativa. Los ejemplos arrastran las salidas hacia su propia redacción y longitud.
- El contexto ya está apretado con documentos recuperados o historial de la conversación; los ejemplos compiten por el mismo presupuesto.
- Necesitas razonamiento paso a paso más que formato. Considera el [Prompting de cadena de pensamiento](../prompting-de-cadena-de-pensamiento/), posiblemente con unos cuantos ejemplos de razonamiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin entrenamiento, sin modelo nuevo, los cambios surten efecto de inmediato | Los ejemplos cuestan tokens, latencia y dinero en cada solicitud |
| Comunica convenciones difusas que las instrucciones no pueden | El modelo copia rasgos superficiales: longitud, redacción, frecuencias de etiquetas |
| Requisito de datos pequeño: de un puñado a unas cuantas decenas de ejemplos | Sensible a qué ejemplos se eligen y en qué orden |
| Los ejemplos sirven además como documentación y casos de prueba | El banco de ejemplos necesita curación y versionado a medida que cambia el producto |
| La selección dinámica se adapta a cada entrada | La selección dinámica añade una llamada de embeddings y un índice de recuperación |

La tensión central está entre la guía y el sesgo. Cada ejemplo le dice al modelo más sobre lo que quieres y también lo empuja hacia los rasgos particulares de ese ejemplo. Tres ejemplos que por casualidad son todos cortos y etiquetados `shipping` van a empujar las salidas hacia respuestas cortas y hacia `shipping`. Elige los ejemplos por diversidad de etiquetas, longitudes y dificultad; incluye los casos difíciles que te importan; y mide el efecto de cada cambio en un conjunto de evaluación reservado en lugar de en los casos que estabas mirando.

## Notas de implementación

- **Da a los ejemplos exactamente el formato de la salida esperada.** Si quieres etiquetas solas, muestra etiquetas solas. Si quieres JSON, muestra JSON con las mismas claves en el mismo orden.
- **Equilibra las etiquetas.** Zhao y sus colegas (2021) documentaron los sesgos de etiqueta mayoritaria y de recencia: los modelos favorecen las etiquetas que aparecen a menudo o que aparecen al final del prompt.
- **Prueba la sensibilidad al orden.** Lu y sus colegas (2022) mostraron que permutar los mismos ejemplos puede mover la precisión de forma sustancial. Evalúa algunas ordenaciones, o pon al final los ejemplos más parecidos y mantén fija esa regla.
- **Delimita con claridad.** Envuelve los ejemplos en etiquetas o usa turnos de conversación separados para que el modelo pueda distinguir los ejemplos de la entrada real.
- **Mantén separado el conjunto de prueba.** No evalúes con correos que también están en el banco de ejemplos.
- **Versiona el banco.** Guarda los ejemplos con IDs y una versión, registra qué ejemplos usó cada solicitud y revisa el banco cuando cambien las políticas.
- **Cuida la filtración de datos privados.** Los ejemplos tomados de mensajes reales de clientes necesitan el mismo ocultamiento que cualquier otro dato personal guardado.

## Usos conocidos

- El artículo de GPT-3, «Language Models are Few-Shot Learners», estableció el prompting con pocos ejemplos como una técnica general en traducción, respuesta a preguntas y aritmética.
- Las guías de prompting de Anthropic y de OpenAI recomiendan ejemplos para dirigir el formato y el estilo.
- Los frameworks de prompts como LangChain proporcionan selectores de ejemplos que eligen demostraciones por similitud semántica.
- DSPy automatiza la elección y el arranque de demostraciones para un prompt a partir de un conjunto de entrenamiento.

## Patrones relacionados

- [Prompting de cadena de pensamiento](../prompting-de-cadena-de-pensamiento/): los ejemplos con pocos casos que incluyen pasos de razonamiento fueron la forma en que se demostró por primera vez la cadena de pensamiento.
- [Salida estructurada](../salida-estructurada/): hace cumplir el formato que los ejemplos solo fomentan.
- [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/): comparte la maquinaria de recuperación, pero recupera hechos en lugar de demostraciones.
- [Embeddings](../embeddings/): impulsan la selección dinámica de ejemplos.
- [Aprendizaje por transferencia](../aprendizaje-por-transferencia/): el ajuste fino hornea el comportamiento en los pesos; el prompting con pocos ejemplos lo aporta en el momento de la solicitud.
- [Gestión de la ventana de contexto](../gestión-de-la-ventana-de-contexto/): decide cuántos ejemplos caben junto con todo lo demás.
- [LLM como juez](../llm-como-juez/): los jueces a menudo usan unos cuantos ejemplos calificados para anclar su puntuación.
- [Encadenamiento de prompts](../encadenamiento-de-prompts/): cada paso de una cadena puede llevar su propio conjunto pequeño de ejemplos.

## Referencias y lecturas adicionales

- Tom B. Brown y otros, «Language Models are Few-Shot Learners», NeurIPS 2020. <https://arxiv.org/abs/2005.14165>
- Jiachang Liu y otros, «What Makes Good In-Context Examples for GPT-3?», 2021. <https://arxiv.org/abs/2101.06804>
- Tony Z. Zhao, Eric Wallace, Shi Feng, Dan Klein y Sameer Singh, «Calibrate Before Use: Improving Few-Shot Performance of Language Models», ICML 2021. <https://arxiv.org/abs/2102.09690>
- Yao Lu y otros, «Fantastically Ordered Prompts and Where to Find Them: Overcoming Few-Shot Prompt Order Sensitivity», ACL 2022. <https://arxiv.org/abs/2104.08786>
- Sewon Min y otros, «Rethinking the Role of Demonstrations: What Makes In-Context Learning Work?», EMNLP 2022. <https://arxiv.org/abs/2202.12837>
- Anthropic, «Prompting best practices», documentación de Claude. <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices>
- Wikipedia, «Prompt engineering». <https://en.wikipedia.org/wiki/Prompt_engineering>
- Wikipedia, «Few-shot learning». <https://en.wikipedia.org/wiki/Few-shot_learning>
