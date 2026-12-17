---
title: ReAct
slug: react
category: ai-and-ml
kind: pattern
summary: Haz que un modelo de lenguaje alterne entre escribir un paso de razonamiento corto y realizar una acción, devolviéndole la observación de cada acción antes de que vuelva a razonar.
aliases:
  - Razonar y actuar
  - Bucle pensamiento-acción-observación
  - ReAct
  - Reason and Act
  - Thought-Action-Observation Loop
tags:
  - llm
  - agents
  - prompting
  - reasoning
related:
  - agente-autónomo
  - uso-de-herramientas
  - prompting-de-cadena-de-pensamiento
  - reflexión-del-agente
  - recuperación-agéntica
  - salida-estructurada
---
# ReAct

## Resumen

ReAct (abreviatura de «Reasoning and Acting», razonar y actuar) es un patrón de prompting en el que un modelo de lenguaje produce una traza intercalada: un *Pensamiento* (Thought) que razona sobre la situación, una *Acción* (Action) que llama a una herramienta y una *Observación* (Observation) que tu código rellena con el resultado real de la herramienta. El bucle se repite hasta que el modelo escribe una respuesta final. El razonamiento le dice al modelo qué acción tomar después; las observaciones mantienen el razonamiento anclado a los hechos en lugar de a la memoria del modelo.

## También conocido como

Razonar y actuar (Reason and Act), bucle pensamiento-acción-observación (Thought-Action-Observation loop). Los frameworks a menudo llaman «agente ReAct» a un agente construido así.

## Intención

Hacer que el uso de herramientas en varios pasos de un modelo sea a la vez más preciso y más inspeccionable, exigiéndole que diga por qué toma cada acción y anclando cada paso posterior en una observación que no escribió él.

## Problema

Una clienta le escribe al asistente de soporte de una tienda en línea: «El pedido 1182 sigue diciendo enviado. ¿Va a llegar antes de mi viaje del viernes?» Responder requiere tres consultas cuyas entradas dependen unas de otras: el registro del pedido da el id del envío, el id del envío da el último escaneo de la empresa de mensajería y la fecha prometida, y la fecha prometida se tiene que comparar contra el calendario de festivos de la empresa de mensajería.

Dos enfoques ingenuos fallan de formas instructivas. Solo con [Prompting de cadena de pensamiento](../prompting-de-cadena-de-pensamiento/), el modelo razona con fluidez y confianza, e inventa un estado de seguimiento, porque no tiene forma de buscar nada. Con llamadas a herramientas desnudas y sin razonamiento, el modelo dispara `track_shipment` con el número de pedido en lugar del id del envío, recibe un error y vuelve a intentar la misma llamada, porque nada en su salida conecta un paso con el siguiente. Cuando sí obtiene la respuesta correcta, no puedes saber por los logs si llegó ahí por pasos sólidos o por suerte.

## Contexto y fuerzas

- **Los hechos viven fuera del modelo.** El estado de los pedidos, el inventario y los precios cambian cada minuto; los datos de entrenamiento del modelo tienen meses.
- **Los pasos posteriores dependen de resultados anteriores.** No puedes planificar todas las llamadas de antemano.
- **El razonamiento ayuda a planificar.** Los modelos eligen mejores acciones cuando primero escriben lo que saben y lo que todavía necesitan.
- **El razonamiento solo se desvía.** Una cadena larga de razonamiento sin verificar acumula errores e invenciones.
- **Los operadores necesitan depurar el comportamiento.** Una traza de llamadas a herramientas sin el «por qué» es difícil de diagnosticar.
- **Los tokens cuestan dinero.** Cada pensamiento escrito se paga, y las trazas largas llenan la ventana de contexto.

## Solución

Pon al modelo en un bucle con un protocolo textual fijo. El prompt de sistema describe las herramientas y el formato, y por lo general incluye uno o dos ejemplos resueltos ([Prompting con pocos ejemplos](../prompting-con-pocos-ejemplos/)):

```text
Thought: what I know, what I need next, and why
Action: tool_name[input]
Observation: (filled in by the runtime)
... repeat ...
Thought: I have enough to answer
Final Answer: the answer for the user
```

Tu runtime llama al modelo con una *secuencia de parada* en `Observation:` para que el modelo no pueda inventar la salida de la herramienta. Interpreta la línea `Action`, ejecuta la herramienta, añade la `Observation` real y vuelve a llamar al modelo. Cuando el modelo emite `Final Answer`, el bucle termina.

Los participantes son:

- **Modelo**: escribe pensamientos, elige acciones y escribe la respuesta final.
- **Prompt y protocolo**: descripciones de las herramientas, el formato de la traza y ejemplos.
- **Intérprete**: convierte el texto del modelo en un nombre de herramienta y una entrada, y rechaza las líneas mal formadas.
- **Herramientas**: las funciones que producen observaciones.
- **Runtime**: ejecuta el bucle, hace cumplir el límite de pasos y registra la traza.

Yao y sus colegas presentaron ReAct en 2022 y mostraron que intercalar los dos tipos de salida le ganaba a las líneas base de solo razonar y solo actuar en tareas de respuesta a preguntas y de verificación de hechos que requerían buscar información, y en entornos interactivos de juegos de texto y de compras en la web. La observación clave fue que las dos mitades corrigen las debilidades de la otra: las acciones aportan hechos al razonamiento, y el razonamiento aporta dirección a las acciones.

Hoy la mayoría de las APIs de modelos tienen llamadas a herramientas nativas (ver [Uso de herramientas](../uso-de-herramientas/)), así que rara vez necesitas interpretar líneas `Action:` a mano. La idea de ReAct sobrevive intacta: le pides al modelo que explique su siguiente paso antes de cada llamada a herramienta o junto con ella, o usas un modelo que produce razonamiento visible entre llamadas a herramientas, y le devuelves los resultados reales después de cada una. El protocolo de texto de abajo sigue siendo útil cuando un modelo no tiene llamadas a herramientas, y hace fácil ver la mecánica.

## Estructura

```mermaid
sequenceDiagram
    participant R as Runtime
    participant M as Model
    participant T as Tool
    R->>M: prompt + trace so far (stop at "Observation:")
    M-->>R: Thought + Action
    R->>R: parse action
    R->>T: call tool with input
    T-->>R: result
    R->>R: append "Observation: result" to trace
    R->>M: prompt + longer trace
    M-->>R: Thought + Final Answer
```

Cada viaje de ida y vuelta añade un Pensamiento, una Acción y una Observación a la traza. El modelo solo escribe pensamientos y acciones; el runtime solo escribe observaciones. Esa separación es lo que mantiene honesto el razonamiento.

## Ejemplo

Un bucle ReAct con protocolo de texto para el caso de soporte. La función `complete` representa cualquier API de completado de texto que acepte secuencias de parada.

```typescript
interface CompletionModel {
  complete(prompt: string, options: { stop: string[]; maxTokens: number }): Promise<string>;
}

interface ReactTool {
  name: string;
  description: string;
  run(input: string): Promise<string>;
}

type ReactResult =
  | { ok: true; answer: string; trace: string }
  | { ok: false; reason: string; trace: string };

const ACTION = /^Action:\s*([a-z_]+)\[(.*)\]\s*$/m;
const FINAL = /^Final Answer:\s*([\s\S]+)$/m;

export async function runReact(
  model: CompletionModel,
  tools: ReactTool[],
  question: string,
  maxSteps = 8,
): Promise<ReactResult> {
  const toolList = tools.map((t) => `- ${t.name}[input]: ${t.description}`).join("\n");
  const header = [
    "Answer the customer's question using the tools below. Use this exact format:",
    "Thought: your reasoning about what to do next",
    "Action: tool_name[input]",
    "Observation: the tool result (provided to you)",
    "Repeat Thought/Action/Observation as needed, then finish with:",
    "Thought: I can answer now",
    "Final Answer: the reply to the customer",
    "Never write an Observation yourself. If a tool returns an error, reason about why.",
    "",
    "Tools:",
    toolList,
    "",
    `Question: ${question}`,
  ].join("\n");

  let trace = "";
  for (let step = 0; step < maxSteps; step++) {
    const output = await model.complete(`${header}\n${trace}Thought:`, {
      stop: ["\nObservation:"],
      maxTokens: 400,
    });
    trace += `Thought:${output}\n`;

    const final = FINAL.exec(output);
    if (final) return { ok: true, answer: final[1].trim(), trace };

    const action = ACTION.exec(output);
    if (!action) {
      trace += "Observation: Invalid format. Write exactly one Action line or a Final Answer.\n";
      continue;
    }
    const [, name, input] = action;
    const tool = tools.find((t) => t.name === name);
    const observation = tool
      ? await tool.run(input.trim()).catch((e: unknown) => `Error: ${e instanceof Error ? e.message : String(e)}`)
      : `Error: unknown tool "${name}". Available: ${tools.map((t) => t.name).join(", ")}`;
    trace += `Observation: ${observation.slice(0, 2_000)}\n`;
  }
  return { ok: false, reason: `no answer after ${maxSteps} steps`, trace };
}
```

Las herramientas envuelven servicios reales y devuelven cadenas cortas y legibles, porque las observaciones las lee un modelo, no un intérprete de JSON:

```typescript
declare const model: CompletionModel;
declare const orders: { get(id: string): Promise<{ status: string; shipmentId: string | null } | null> };
declare const carrier: {
  track(shipmentId: string): Promise<{ lastScan: string; location: string; promisedDate: string }>;
  isServiceDay(isoDate: string): Promise<boolean>;
};

const tools: ReactTool[] = [
  {
    name: "get_order",
    description: "Look up an order by order number. Returns status and shipment id.",
    async run(orderId) {
      const order = await orders.get(orderId);
      return order ? `status=${order.status}, shipment_id=${order.shipmentId ?? "none"}` : "Error: no such order";
    },
  },
  {
    name: "track_shipment",
    description: "Track a shipment by shipment id (not order number). Returns last scan and promised date.",
    async run(shipmentId) {
      const t = await carrier.track(shipmentId);
      return `last_scan=${t.lastScan} at ${t.location}, promised_date=${t.promisedDate}`;
    },
  },
  {
    name: "is_service_day",
    description: "Check whether the carrier delivers on a date (YYYY-MM-DD).",
    run: async (date) => ((await carrier.isServiceDay(date)) ? "yes" : "no, carrier holiday"),
  },
];

const result = await runReact(model, tools, "Order 1182 still says shipped. Will it arrive before Friday 2026-12-18?");
if (result.ok) console.log(result.answer);
else console.error(result.reason, result.trace);
```

Una traza típica se lee así: un Pensamiento de que primero necesita el id del envío, `get_order[1182]`, una Observación con `shipment_id=SHP-77310`, un Pensamiento de que ahora lo puede rastrear, `track_shipment[SHP-77310]`, una Observación con una fecha prometida de 2026-12-17, un Pensamiento para confirmar que el 17 es día de servicio, una llamada más y una Respuesta final. Cuando algo sale mal, las líneas de Pensamiento te dicen exactamente dónde la comprensión del modelo se separó de la realidad.

## Cuándo usarlo

- Responder una pregunta requiere varias consultas dependientes, como preguntas de varios saltos sobre una base de conocimiento o una cadena de llamadas a APIs.
- Quieres un registro inspeccionable de por qué se hizo cada llamada a herramienta, para depuración, evaluación o auditoría.
- El modelo tiende a usar mal las herramientas cuando las llama sin explicación, por ejemplo pasando el identificador equivocado.
- Trabajas con un modelo o una API sin llamadas a herramientas nativas y necesitas un protocolo simple y portable.
- Estás construyendo un [Agente autónomo](../agente-autónomo/) y quieres un valor predeterminado bien estudiado para su bucle interno.

## Cuándo no usarlo

- Una sola llamada a herramienta o una sola recuperación responde la pregunta. Los pensamientos extra solo añaden latencia y tokens.
- La secuencia de llamadas es fija. Escribe la secuencia en código ([Encadenamiento de prompts](../encadenamiento-de-prompts/)) y usa el modelo solo donde se necesita criterio.
- No se necesitan hechos externos y la tarea es puro razonamiento. El [Prompting de cadena de pensamiento](../prompting-de-cadena-de-pensamiento/) basta.
- Necesitas una salida estricta y validada por máquina en cada paso. Las llamadas a herramientas nativas con esquemas ([Salida estructurada](../salida-estructurada/)) son más robustas que interpretar texto libre.
- La latencia es crítica, como en el autocompletado o los turnos de voz, y cada viaje extra al modelo duele.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Ancla el razonamiento en observaciones reales, lo que reduce los hechos inventados | Más llamadas al modelo y más tokens que una respuesta directa |
| Los pensamientos hacen explicable y depurable cada acción | Los pensamientos escritos son una historia plausible, no un relato garantizado de cómo decidió el modelo |
| Se recupera de los errores de las herramientas razonando sobre ellos | Interpretar texto es frágil; las acciones mal formadas necesitan gestión |
| Simple, portable e independiente del modelo | La traza crece en cada paso y puede saturar la ventana de contexto |
| Bien estudiado, con líneas base publicadas | El modelo puede dar vueltas, repitiendo la misma acción con la misma entrada |

La tensión central está entre pensar y hacer. Más razonamiento por paso tiende a producir acciones mejor elegidas y trazas más legibles, pero cuesta tokens y latencia; menos razonamiento es más barato pero hace que el modelo actúe por impulso. Mantén los pensamientos cortos y con propósito (qué se sabe, qué se necesita, qué herramienta), y deja que las observaciones hagan el trabajo pesado. Si ves que el modelo razona largo sin actuar, probablemente las herramientas son demasiado débiles o están mal descritas.

## Notas de implementación

- **Detente siempre en `Observation:`.** Sin la secuencia de parada, los modelos escriben muy contentos sus propias observaciones, lo que anula el patrón entero.
- **Haz las observaciones cortas y legibles.** Trunca los resultados largos y resume las listas. Un bloque JSON de 40 KB como observación desperdicia contexto y confunde al modelo.
- **Convierte los errores en observaciones con pistas.** «Error: track_shipment espera un id de envío como SHP-12345, no un número de pedido» le enseña al modelo en un solo paso.
- **Detecta los bucles.** Si la misma acción y la misma entrada se repiten, inyecta una observación que lo diga, o detente.
- **Prefiere las llamadas a herramientas nativas en código nuevo.** Conserva la disciplina de ReAct (razonar, actuar, observar) pero deja que la API gestione la sintaxis. Pídele al modelo que exprese su razonamiento en un bloque de texto antes de las llamadas a herramientas.
- **No trates los pensamientos como verdad.** La investigación sobre la fidelidad de la cadena de pensamiento muestra que el razonamiento escrito puede diferir de lo que de verdad impulsa la salida. Usa los pensamientos para depurar y para dirigir, y juzga al agente por los resultados.
- **Evalúa las trazas además de las respuestas.** Cuenta los pasos, las acciones inválidas y las llamadas repetidas por tarea. Un número de pasos al alza después de un cambio de prompt es una alerta temprana.

## Usos conocidos

- El artículo original evaluó ReAct en HotpotQA y FEVER (con una herramienta de búsqueda en Wikipedia), ALFWorld y WebShop.
- LangChain y LangGraph proporcionan constructores de agentes al estilo ReAct, y LlamaIndex trae un `ReActAgent`.
- La mayoría de los agentes de programación y de investigación siguen el mismo bucle de razonar, actuar y observar usando llamadas a herramientas nativas en lugar de texto interpretado.

## Patrones relacionados

- [Agente autónomo](../agente-autónomo/): el patrón más amplio de un bucle guiado por el modelo; ReAct es la forma más común de estructurar cada turno.
- [Uso de herramientas](../uso-de-herramientas/): la mitad de acción de ReAct; las llamadas a herramientas nativas reemplazan el protocolo de texto.
- [Prompting de cadena de pensamiento](../prompting-de-cadena-de-pensamiento/): la mitad de razonamiento por sí sola, sin acciones ni observaciones.
- [Reflexión del agente](../reflexión-del-agente/): añade una crítica después de un intento completo, mientras que ReAct razona antes de cada paso.
- [Recuperación agéntica](../recuperación-agéntica/): ReAct aplicado a la búsqueda, donde las acciones son consultas.
- [Salida estructurada](../salida-estructurada/): una alternativa más robusta a interpretar líneas de acción en texto libre.

## Referencias y lecturas adicionales

- Shunyu Yao, Jeffrey Zhao, Dian Yu, Nan Du, Izhak Shafran, Karthik Narasimhan y Yuan Cao, «ReAct: Synergizing Reasoning and Acting in Language Models», ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Jason Wei y colegas, «Chain-of-Thought Prompting Elicits Reasoning in Large Language Models», NeurIPS 2022. <https://arxiv.org/abs/2201.11903>
- Ofir Press y colegas, «Measuring and Narrowing the Compositionality Gap in Language Models», Findings of EMNLP 2023. Presenta el prompt relacionado Self-Ask. <https://arxiv.org/abs/2210.03350>
- Erik Schluntz y Barry Zhang, «Building effective agents», Anthropic, 2024. <https://www.anthropic.com/research/building-effective-agents>
- Noah Shinn y colegas, «Reflexion: Language Agents with Verbal Reinforcement Learning», NeurIPS 2023. Construye sobre ReAct con un paso de reflexión. <https://arxiv.org/abs/2303.11366>
- Lilian Weng, «LLM Powered Autonomous Agents», 2023. <https://lilianweng.github.io/posts/2023-06-23-agent/>
- Wikipedia, «Prompt engineering». <https://en.wikipedia.org/wiki/Prompt_engineering>
