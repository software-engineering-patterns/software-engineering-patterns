---
title: Encadenamiento de prompts
slug: encadenamiento-de-prompts
category: ai-and-ml
kind: pattern
summary: Divide una tarea en una secuencia fija de llamadas a un LLM, donde cada llamada trabaja sobre la salida de la anterior y el código verifica el resultado entre pasos.
aliases:
  - Cadena de LLM
  - Pipeline de prompts
  - Flujo de trabajo secuencial
  - Prompt Chaining
  - LLM Chain
  - Prompt Pipeline
  - Sequential Workflow
tags:
  - llm
  - workflows
  - pipelines
  - decomposition
related:
  - llm-aumentado
  - tuberías-y-filtros
  - enrutamiento-de-llm
  - orquestador-trabajadores
  - evaluador-optimizador
  - salida-estructurada
  - barandillas
  - prompting-de-cadena-de-pensamiento
---
# Encadenamiento de prompts

## Resumen

El encadenamiento de prompts descompone una tarea en una serie fija de pasos, cada uno atendido por su propia llamada a un modelo de lenguaje, y cada llamada consume la salida de la anterior. Entre pasos, código ordinario puede verificar el resultado intermedio (una «compuerta») y detenerse, reintentar o ramificarse. Cambias un poco de latencia por mayor precisión, porque cada llamada hace un solo trabajo acotado en el que el modelo es bueno.

## También conocido como

Cadena de LLM (LLM Chain), pipeline de prompts (Prompt Pipeline), flujo de trabajo secuencial (Sequential Workflow). La guía de orquestación de agentes de Microsoft llama a la versión con varios agentes «orquestación secuencial» (sequential orchestration).

## Intención

Obtener resultados fiables en una tarea de varios pasos dándole al modelo una subtarea bien delimitada a la vez, e insertando verificaciones programáticas donde un error en un paso temprano arruinaría todo lo que sigue.

## Problema

Tu marketplace permite que los vendedores suban algunas fotos y una nota aproximada («jersey de merino azul, talla M, usado dos veces, un pequeño enganchón en la manga izquierda»). Quieres un listado de producto terminado: atributos estructurados para los filtros de búsqueda, un título que cumpla las reglas, una descripción amigable y versiones en inglés y en español.

El primer intento es un prompt grande: «Extrae los atributos, escribe un título de menos de 80 caracteres, escribe una descripción que mencione los defectos, sigue nuestra lista de palabras prohibidas y devuelve inglés y español como JSON». Casi siempre funciona. Después llegan los informes. Algunos títulos pasan de 80 caracteres. Algunas descripciones omiten el defecto, lo que es un problema legal para artículos usados. El español a veces traduce el nombre de la marca. Cuando algo sale mal no puedes saber qué instrucción soltó el modelo, y cada corrección al prompt rompe otra cosa.

El modelo no está fallando porque la tarea lo supere. Está fallando porque una sola llamada hace malabares con una docena de instrucciones, y la atención repartida entre todas es más delgada en cada una.

## Contexto y fuerzas

- **Los prompts acotados son más precisos.** Un modelo al que se le pide hacer una cosa sigue mejor las instrucciones que uno al que se le piden seis.
- **Algunos pasos se pueden verificar con código.** Los límites de longitud, los campos obligatorios y las palabras prohibidas no necesitan un modelo para verificarse.
- **Los errores se acumulan.** Un atributo equivocado extraído en el paso uno envenena el título, la descripción y la traducción.
- **La latencia y el coste se suman.** Cada llamada extra añade un viaje de ida y vuelta y tokens.
- **La depurabilidad importa.** Cuando la salida está mal, quieres ver exactamente qué paso produjo el error.
- **Los pasos se conocen de antemano.** Para este tipo de tarea, puedes escribir la secuencia antes de ver la entrada.

## Solución

Escribe la tarea como un [pipeline](https://en.wikipedia.org/wiki/Pipeline_(software)) de llamadas al modelo. Cada paso tiene su propio prompt, sus propios tipos de entrada y salida y, cuando sirve, una compuerta que verifica la salida antes de que se ejecute el siguiente paso.

Los participantes son:

- **Pasos**: llamadas individuales al modelo, cada una con un prompt centrado. Un paso puede ser un [LLM aumentado](../llm-aumentado/) con sus propias herramientas o recuperación.
- **Compuertas**: verificaciones deterministas entre pasos (validación de esquema, verificación de longitud, contenido obligatorio). Una compuerta puede aprobar, fallar o pedirle al paso anterior que lo intente otra vez con retroalimentación.
- **Ejecutor de la cadena**: el código que ejecuta los pasos en orden, aplica las compuertas, registra cada salida intermedia y gestiona los fallos.
- **Contexto**: los datos tipados que pasan de un paso al siguiente. Mantenlos explícitos; cada paso debería recibir solo lo que necesita.

La secuencia la fijas tú, no la elige el modelo. Eso es lo que separa el encadenamiento de prompts de [Orquestador-trabajadores](../orquestador-trabajadores/), donde un modelo decide las subtareas en tiempo de ejecución, y del [Enrutamiento de LLM](../enrutamiento-de-llm/), donde un modelo elige uno de varios caminos. Una cadena puede contener un enrutador como uno de sus pasos, pero la cadena en sí es una línea recta.

El encadenamiento de prompts aplica el estilo general de [Tuberías y filtros](../tuberías-y-filtros/) a las llamadas al modelo. La diferencia está en qué son los filtros: componentes probabilísticos cuyas salidas necesitan verificación, y por eso las compuertas son una parte de primera clase del patrón y no algo pensado al final.

## Estructura

```mermaid
flowchart LR
    In[Seller notes] --> S1[Extract attributes]
    S1 --> G1{Gate: schema valid?}
    G1 -- no --> S1
    G1 -- yes --> S2[Write title and description]
    S2 --> G2{Gate: length, defects, banned words}
    G2 -- no --> S2
    G2 -- yes --> S3[Translate]
    S3 --> Out[Listing]
    G1 -- retries exhausted --> F[Flag for human review]
    G2 -- retries exhausted --> F
```

El ejecutor llama al paso de extracción, valida el resultado contra un esquema y vuelve a él con el error de validación si falla. El paso de redacción recibe solo los atributos validados, y su compuerta verifica reglas estrictas en código. El paso de traducción recibe el texto en inglés terminado. Si alguna compuerta sigue fallando después de algunos intentos, el artículo va a una persona en lugar de publicarse.

## Ejemplo

El ejemplo construye un listado en tres pasos con dos compuertas. Cada paso es una función pequeña; el ejecutor gestiona los reintentos y guarda una traza.

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; json?: boolean }): Promise<string>;
}

interface Attributes {
  category: string;
  brand: string | null;
  color: string;
  size: string | null;
  material: string | null;
  condition: "new" | "like-new" | "good" | "fair";
  defects: string[];
}

interface Copy { title: string; description: string }
interface Listing { attributes: Attributes; en: Copy; es: Copy }

class GateError extends Error {}

type Gate<T> = (value: T) => void; // throws GateError with a message the model can act on

interface TraceEntry { step: string; attempt: number; output: string; error?: string }

async function runStep<T>(
  name: string,
  trace: TraceEntry[],
  call: (feedback: string | null) => Promise<string>,
  parse: (raw: string) => T,
  gate: Gate<T>,
  maxAttempts = 3,
): Promise<T> {
  let feedback: string | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const raw = await call(feedback);
    try {
      const value = parse(raw);
      gate(value);
      trace.push({ step: name, attempt, output: raw });
      return value;
    } catch (error) {
      feedback = error instanceof Error ? error.message : String(error);
      trace.push({ step: name, attempt, output: raw, error: feedback });
    }
  }
  throw new GateError(`Step "${name}" failed after ${maxAttempts} attempts: ${feedback}`);
}

const CONDITIONS = ["new", "like-new", "good", "fair"] as const;
const BANNED = [/\bauthentic\b/i, /\bguaranteed\b/i, /\bbest price\b/i];

const attributesGate: Gate<Attributes> = (a) => {
  if (!a.category || !a.color) throw new GateError("category and color are required");
  if (!CONDITIONS.includes(a.condition)) throw new GateError(`condition must be one of ${CONDITIONS.join(", ")}`);
  if (!Array.isArray(a.defects)) throw new GateError("defects must be an array, possibly empty");
};

const copyGate = (attributes: Attributes): Gate<Copy> => (c) => {
  if (c.title.length > 80) throw new GateError(`title is ${c.title.length} characters; maximum is 80`);
  for (const defect of attributes.defects) {
    const keyword = defect.split(" ").at(-1) ?? defect;
    if (!c.description.toLowerCase().includes(keyword.toLowerCase())) {
      throw new GateError(`description must mention the defect "${defect}"`);
    }
  }
  const banned = BANNED.find((re) => re.test(c.title) || re.test(c.description));
  if (banned) throw new GateError(`remove the phrase matching ${banned}`);
};

const withFeedback = (prompt: string, feedback: string | null) =>
  feedback ? `${prompt}\n\nYour previous answer was rejected: ${feedback}. Fix that and answer again.` : prompt;

export async function buildListing(model: ModelClient, sellerNotes: string): Promise<{ listing: Listing; trace: TraceEntry[] }> {
  const trace: TraceEntry[] = [];

  const attributes = await runStep(
    "extract",
    trace,
    (fb) => model.complete({
      system: "Extract product attributes from seller notes. Reply with JSON only. Use null when unknown.",
      prompt: withFeedback(`Seller notes:\n${sellerNotes}`, fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Attributes,
    attributesGate,
  );

  const en = await runStep(
    "copywrite",
    trace,
    (fb) => model.complete({
      system: "Write a marketplace title (max 80 characters) and a two-paragraph description. Mention every defect plainly. Reply as JSON {title, description}.",
      prompt: withFeedback(`Attributes:\n${JSON.stringify(attributes)}`, fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Copy,
    copyGate(attributes),
  );

  const es = await runStep(
    "translate",
    trace,
    (fb) => model.complete({
      system: "Translate this listing to Latin American Spanish. Keep brand names unchanged. Reply as JSON {title, description}.",
      prompt: withFeedback(JSON.stringify(en), fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Copy,
    (c) => {
      if (c.title.length > 80) throw new GateError("title over 80 characters");
      if (attributes.brand && !c.title.includes(attributes.brand)) throw new GateError(`keep the brand "${attributes.brand}" unchanged`);
    },
  );

  return { listing: { attributes, en, es }, trace };
}
```

Usarlo es código de aplicación ordinario. Un fallo de compuerta se convierte en una tarea de revisión en lugar de un mal listado.

```typescript
declare const model: ModelClient;
declare function publish(listing: Listing): Promise<void>;
declare function sendToReview(notes: string, reason: string): Promise<void>;

const notes = "Blue Patagonia merino sweater, size M, worn twice, small pull on left sleeve";
try {
  const { listing, trace } = await buildListing(model, notes);
  console.info(`built listing in ${trace.length} model calls`);
  await publish(listing);
} catch (error) {
  if (error instanceof GateError) await sendToReview(notes, error.message);
  else throw error;
}
```

Fíjate en que el paso de redacción nunca ve las notas crudas del vendedor, solo atributos validados. Ese aislamiento es deliberado: evita que el modelo reintroduzca afirmaciones no verificadas, y significa que un bug en la descripción siempre se puede rastrear a los atributos o al prompt de redacción.

## Cuándo usarlo

- La tarea se descompone limpiamente en una secuencia conocida y fija de subtareas (esquema, después borrador, después edición).
- Los prompts de una sola llamada están soltando instrucciones, y cada instrucción sería fácil por sí sola.
- Los resultados intermedios se pueden verificar barato en código, así que puedes detectar los errores pronto.
- Necesitas auditar o depurar la salida y quieres ver en qué parte del proceso entró un error.
- Distintos pasos se benefician de distintos modelos, temperaturas o herramientas (un modelo pequeño para la extracción, uno más fuerte para la redacción).

## Cuándo no usarlo

- Una sola llamada ya cumple tu estándar de calidad. Los pasos extra solo añaden latencia y coste.
- Las subtareas no se pueden conocer de antemano y dependen de la entrada. Usa [Orquestador-trabajadores](../orquestador-trabajadores/).
- Las subtareas son independientes entre sí. Ejecútalas en paralelo con [Seccionamiento y votación](../seccionamiento-y-votación/) en lugar de en secuencia.
- Los pasos necesitan un ida y vuelta estrecho con información que fluye en ambos sentidos. Una cadena solo fluye hacia adelante; considera un bucle de [Evaluador-optimizador](../evaluador-optimizador/) o un agente.
- La latencia interactiva es crítica y cada paso debe ocurrir en el camino de la solicitud de la persona usuaria.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada llamada tiene un trabajo acotado, lo que mejora el seguimiento de instrucciones | La latencia total es la suma de todos los pasos |
| Las compuertas detectan los errores antes de que se acumulen | Más prompts que escribir, versionar y evaluar |
| Las salidas intermedias hacen fácil localizar los fallos | La información perdida en un paso temprano no se puede recuperar después |
| Los pasos pueden usar distintos modelos y configuraciones | Dividir de más quita contexto que un paso necesita para hacer bien su trabajo |
| El flujo de control determinista es fácil de probar y de razonar | La secuencia rígida no se puede adaptar a entradas inusuales |

La tensión central está entre la descomposición y el contexto. Cada división hace un paso más fácil y más verificable, y estrecha lo que ese paso puede ver. Divide en los puntos donde la salida intermedia es un artefacto natural y verificable (atributos estructurados, un esquema, un borrador), y pasa hacia adelante todo lo que el siguiente paso de verdad necesita. Si te encuentras pasando la entrada original a cada paso «por si acaso», puede que la cadena esté dividida en el lugar equivocado.

## Notas de implementación

- **Tipa las fronteras.** Usa [Salida estructurada](../salida-estructurada/) o esquemas JSON entre pasos para que las compuertas puedan validar campos en lugar de interpretar prosa.
- **Devuelve los errores de compuerta.** Un reintento con la razón específica del rechazo converge mucho más rápido que un reintento a ciegas.
- **Pon un tope a los reintentos y escala.** Cada compuerta necesita una salida: una alternativa, una cola de revisión humana o un error claro. Combínalo con políticas de [Reintento](../reintento/) para los errores de transporte, que son una preocupación aparte de los fallos de compuerta.
- **Guarda una traza.** Almacena el prompt, la salida y el veredicto de la compuerta de cada paso. Es tu principal herramienta de depuración y evaluación.
- **Evalúa por paso.** Construye un conjunto de prueba pequeño para cada paso. Una regresión en la extracción debería aparecer en la evaluación de extracción, no solo en los puntajes de punta a punta.
- **No lo confundas con la cadena de pensamiento.** El [Prompting de cadena de pensamiento](../prompting-de-cadena-de-pensamiento/) le pide a una llamada que razone paso a paso; el encadenamiento de prompts hace llamadas separadas con código de por medio.
- **Cuida la inyección entre pasos.** La salida de un paso es la entrada del siguiente. Si un paso temprano procesa texto no fiable, trata su salida también como no fiable.

## Usos conocidos

- «Building effective agents» de Anthropic menciona el encadenamiento de prompts como el primer patrón de flujo de trabajo, con ejemplos como escribir texto de marketing y después traducirlo, o escribir un esquema, verificarlo y después escribir el documento.
- El estudio «AI Chains» de Wu, Terry y Cai (CHI 2022) encontró que el encadenamiento mejoraba la sensación de control de las personas usuarias y su capacidad de depurar el comportamiento del modelo.
- La abstracción central original de LangChain era la «cadena» de llamadas al modelo, y LangGraph, el Vercel AI SDK y Semantic Kernel de Microsoft documentan todos flujos de trabajo secuenciales con LLM.
- DSPy trata una cadena de llamadas al modelo como un programa cuyos prompts se pueden optimizar automáticamente.

## Patrones relacionados

- [LLM aumentado](../llm-aumentado/): el bloque de construcción usado en cada paso.
- [Tuberías y filtros](../tuberías-y-filtros/): el estilo arquitectónico general que el encadenamiento de prompts aplica a las llamadas al modelo.
- [Enrutamiento de LLM](../enrutamiento-de-llm/): elige un camino en lugar de recorrer una secuencia fija; a menudo es el primer paso de una cadena.
- [Orquestador-trabajadores](../orquestador-trabajadores/): úsalo cuando los pasos no se pueden fijar de antemano.
- [Seccionamiento y votación](../seccionamiento-y-votación/): la contraparte paralela para subtareas independientes.
- [Evaluador-optimizador](../evaluador-optimizador/): reemplaza una compuerta de código con un crítico modelo en un bucle cuando la calidad es subjetiva.
- [Salida estructurada](../salida-estructurada/): hace tipada y verificable la entrega entre pasos.
- [Barandillas](../barandillas/): las compuertas son una forma ligera y local a un paso de las barandillas.

## Referencias y lecturas adicionales

- Erik Schluntz y Barry Zhang, «Building effective agents», Anthropic Engineering, diciembre de 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, repositorio claude-cookbooks en GitHub, directorio «patterns/agents», que incluye un notebook de flujos de trabajo básicos que trata el encadenamiento. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Tongshuang Wu, Michael Terry y Carrie J. Cai, «AI Chains: Transparent and Controllable Human-AI Interaction by Chaining Large Language Model Prompts», CHI 2022. <https://arxiv.org/abs/2110.01691>
- Omar Khattab et al., «DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines», 2023. <https://arxiv.org/abs/2310.03714>
- Lei Wang et al., «Plan-and-Solve Prompting: Improving Zero-Shot Chain-of-Thought Reasoning by Large Language Models», ACL 2023. <https://arxiv.org/abs/2305.04091>
- Microsoft, «AI agent orchestration patterns», Azure Architecture Center. Trata la orquestación secuencial. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. El capítulo de Pipes and Filters describe el estilo subyacente. <https://www.enterpriseintegrationpatterns.com/>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025.
