---
title: Agente autónomo
slug: agente-autónomo
category: ai-and-ml
kind: pattern
summary: Deja que un modelo de lenguaje decida su propio siguiente paso en un bucle, llamando herramientas y leyendo sus resultados, hasta que juzgue cumplido el objetivo o se agote un presupuesto.
aliases:
  - Agente de IA
  - Agente LLM
  - Bucle del agente
  - Autonomous Agent
  - AI Agent
  - LLM Agent
  - Agent Loop
tags:
  - llm
  - agents
  - tool-use
  - planning
related:
  - react
  - uso-de-herramientas
  - llm-aumentado
  - orquestador-trabajadores
  - encadenamiento-de-prompts
  - humano-en-el-circuito
  - barandillas
  - memoria-del-agente
---
# Agente autónomo

## Resumen

Un agente autónomo es un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) ejecutándose en un bucle: mira un objetivo y todo lo que ha pasado hasta el momento, elige una acción (por lo general una llamada a herramienta), ve el resultado y repite hasta que decide que el trabajo está hecho. Tu código proporciona las herramientas, el presupuesto y las reglas de parada; el modelo proporciona el flujo de control. Úsalo cuando no puedas escribir de antemano la secuencia de pasos, y solo entonces.

## También conocido como

Agente de IA (AI agent), agente LLM (LLM agent), bucle del agente (agent loop). «Building effective agents» de Anthropic traza la línea en la que se apoya esta página: en un *flujo de trabajo*, tu código decide el camino a través de las llamadas al LLM; en un *agente*, decide el modelo.

## Intención

Entregar tareas abiertas y de varios pasos a un modelo que puede elegir su propio camino, mientras tu código mantiene límites firmes sobre lo que puede tocar, cuánto tiempo puede ejecutarse y cuándo debe intervenir una persona.

## Problema

Supón que operas un sistema de gestión de almacenes y el recuento de inventario nocturno no coincide con el libro mayor en un puñado de SKUs (unidades de mantenimiento de existencias). Una analista de operaciones investiga cada uno a mano. Para el SKU `WID-4410` la causa fue una devolución que se recibió pero nunca se reubicó en inventario. Para `BOLT-220` fue una confusión de unidad de medida entre cajas y piezas en un pedido de compra. Para `CAB-9` fue una transferencia entre dos almacenes que se envió pero nunca llegó. Cada investigación usó un conjunto distinto de consultas en un orden distinto, y la analista solo sabía qué mirar después de ver la respuesta anterior.

Podrías intentar codificar esto como un pipeline fijo: consultar las recepciones, después las transferencias, después los ajustes, después resumir. Gestiona los casos que anticipaste y falla en los demás, y cada modo de fallo nuevo significa otra rama. También podrías darle al modelo todos los datos de una vez, pero los registros relevantes están repartidos en seis sistemas y millones de filas. Ninguno de los dos enfoques recoge lo que la analista de verdad hace: formar una hipótesis, buscar algo, revisar, buscar otra cosa y detenerse cuando la historia encaja.

## Contexto y fuerzas

- **El camino se desconoce de antemano.** El número y el orden de los pasos dependen de lo que revela cada paso.
- **Los modelos son buenos para elegir el siguiente paso y malos para ser fiables.** Un modelo puede elegir una consulta sensata en una situación desordenada, pero también malinterpreta resultados, se repite y de vez en cuando inventa hechos ([alucinación](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence))).
- **Los errores se acumulan.** Una probabilidad del 95 % de un paso correcto se convierte más o menos en una probabilidad del 60 % de diez pasos correctos seguidos.
- **Cada paso cuesta dinero y tiempo.** Los bucles largos queman tokens y tiempo real, y un bucle sin límites los puede quemar para siempre.
- **Las acciones pueden tener efectos secundarios.** Leer un libro mayor es inofensivo; registrar un ajuste no.
- **Necesitas explicar lo que pasó.** Los auditores y los ingenieros de guardia van a preguntar por qué el agente hizo lo que hizo.

## Solución

Dale al modelo un objetivo, un conjunto de herramientas y una transcripción, y después ejecuta un bucle del que tu código es dueño:

1. Envía al modelo el prompt de sistema, las definiciones de las herramientas y la transcripción.
2. Si el modelo pide llamadas a herramientas, verifica cada una contra la política, ejecuta las permitidas, añade los resultados a la transcripción y da otra vuelta.
3. Si el modelo responde sin una llamada a herramienta, trátalo como su afirmación de que la tarea está completa, valida la respuesta y detente.
4. Detente de todos modos cuando se agote un presupuesto (pasos, tokens, tiempo o dinero), e informa de que la tarea quedó sin terminar.

Los participantes son:

- **Modelo**: elige la siguiente acción a partir del objetivo y la transcripción. Nunca toca el mundo exterior directamente.
- **Herramientas**: funciones tipadas que el modelo puede solicitar, cada una con un nombre, una descripción y un esquema de entrada (ver [Uso de herramientas](../uso-de-herramientas/)).
- **Runtime del agente (arnés)**: el bucle. Llama al modelo, despacha las herramientas, hace cumplir los presupuestos, registra la transcripción y decide cuándo detenerse.
- **Política**: reglas que permiten, niegan o escalan cada acción solicitada. Las acciones con efectos secundarios a menudo requieren la aprobación de [Humano en el circuito](../humano-en-el-circuito/).
- **Entorno**: los sistemas reales detrás de las herramientas, cuyas respuestas son la única verdad del agente.
- **Memoria**: la transcripción, más cualquier cosa que persista entre ejecuciones (ver [Memoria del agente](../memoria-del-agente/)).

Este es el bucle clásico del [agente inteligente](https://en.wikipedia.org/wiki/Intelligent_agent) de percibir, decidir y actuar, con un LLM como función de decisión. La diferencia con las arquitecturas de agentes más antiguas es que la política es un modelo de propósito general guiado por lenguaje natural en lugar de un planificador construido a mano.

## Estructura

```mermaid
flowchart TD
    Goal[Goal and system prompt] --> Model
    Model -->|tool calls| Policy{Policy check}
    Policy -->|allowed| Tools[Execute tools]
    Policy -->|needs approval| Human[Human approval]
    Human -->|approved| Tools
    Human -->|denied| Transcript
    Policy -->|denied| Transcript
    Tools --> Transcript[Append results to transcript]
    Transcript --> Budget{Budget left?}
    Budget -->|yes| Model
    Budget -->|no| Stop[Stop: report unfinished]
    Model -->|final answer| Done[Validate and return]
```

El runtime envía la transcripción al modelo. El modelo pide acciones o se declara terminado. Las acciones solicitadas pasan por una compuerta de política: algunas se ejecutan de inmediato, algunas esperan a una persona y algunas se rechazan, con el rechazo escrito de vuelta en la transcripción para que el modelo se pueda adaptar. Cada iteración verifica el presupuesto antes de volver a llamar al modelo. Las únicas salidas son una respuesta final o un presupuesto agotado, así que el bucle siempre termina.

## Ejemplo

El ejemplo investiga una discrepancia de inventario. Las herramientas de solo lectura se ejecutan libremente; la única herramienta de escritura requiere aprobación. El cliente del modelo es una pequeña interfaz neutral respecto al proveedor; cualquier SDK de proveedor con llamadas a herramientas cabe detrás de ella.

```typescript
type JsonSchema = Record<string, unknown>;

type Block =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; toolUseId: string; content: string; isError?: boolean };

interface Message { role: "user" | "assistant"; content: Block[] }

interface ModelResponse {
  content: Block[];
  stopReason: "end_turn" | "tool_use" | "max_tokens";
  usage: { inputTokens: number; outputTokens: number };
}

interface ChatModel {
  complete(request: {
    system: string;
    messages: Message[];
    tools: { name: string; description: string; inputSchema: JsonSchema }[];
    maxTokens: number;
  }): Promise<ModelResponse>;
}

interface Tool {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  sideEffects: "none" | "write";
  run(input: Record<string, unknown>): Promise<unknown>;
}

interface Budget { maxSteps: number; maxTokens: number; deadline: number }

type AgentOutcome =
  | { status: "done"; answer: string; steps: number }
  | { status: "unfinished"; reason: string; steps: number; transcript: Message[] };

export class Agent {
  constructor(
    private readonly model: ChatModel,
    private readonly tools: Tool[],
    private readonly approve: (tool: Tool, input: Record<string, unknown>) => Promise<boolean>,
    private readonly system: string,
  ) {}

  async run(goal: string, budget: Budget): Promise<AgentOutcome> {
    const messages: Message[] = [{ role: "user", content: [{ type: "text", text: goal }] }];
    let tokens = 0;

    for (let step = 1; step <= budget.maxSteps; step++) {
      if (Date.now() > budget.deadline) return this.unfinished("deadline passed", step - 1, messages);
      if (tokens > budget.maxTokens) return this.unfinished("token budget spent", step - 1, messages);

      const response = await this.model.complete({
        system: this.system,
        messages,
        tools: this.tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
        maxTokens: 2_000,
      });
      tokens += response.usage.inputTokens + response.usage.outputTokens;
      messages.push({ role: "assistant", content: response.content });

      const calls = response.content.filter((b): b is Extract<Block, { type: "tool_use" }> => b.type === "tool_use");
      if (calls.length === 0) {
        const answer = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
        return { status: "done", answer, steps: step };
      }

      const results: Block[] = [];
      for (const call of calls) results.push(await this.dispatch(call));
      messages.push({ role: "user", content: results });
    }
    return this.unfinished("step budget spent", budget.maxSteps, messages);
  }

  private async dispatch(call: { id: string; name: string; input: Record<string, unknown> }): Promise<Block> {
    const tool = this.tools.find((t) => t.name === call.name);
    const result = (content: string, isError = false): Block =>
      ({ type: "tool_result", toolUseId: call.id, content, isError });

    if (!tool) return result(`Unknown tool "${call.name}".`, true);
    if (tool.sideEffects === "write" && !(await this.approve(tool, call.input))) {
      return result("A human reviewer declined this action. Propose an alternative or finish.", true);
    }
    try {
      return result(JSON.stringify(await tool.run(call.input)));
    } catch (error) {
      // Errors go back to the model as observations, not up the stack.
      return result(`Tool failed: ${error instanceof Error ? error.message : String(error)}`, true);
    }
  }

  private unfinished(reason: string, steps: number, transcript: Message[]): AgentOutcome {
    return { status: "unfinished", reason, steps, transcript };
  }
}
```

Conectándolo para el caso del almacén:

```typescript
declare const model: ChatModel;
declare const ledger: {
  movements(sku: string, sinceIso: string): Promise<unknown[]>;
  postAdjustment(sku: string, quantity: number, reason: string): Promise<{ adjustmentId: string }>;
};
declare const receiving: { returnsAwaitingRestock(sku: string): Promise<unknown[]> };
declare const transfers: { inTransit(sku: string): Promise<unknown[]> };
declare function askOperationsLead(summary: string): Promise<boolean>;

const skuInput = { type: "object", properties: { sku: { type: "string" } }, required: ["sku"] };

const tools: Tool[] = [
  {
    name: "ledger_movements",
    description: "List ledger movements for a SKU in the last 30 days, newest first.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => ledger.movements(String(sku), new Date(Date.now() - 30 * 86_400_000).toISOString()),
  },
  {
    name: "returns_awaiting_restock",
    description: "List customer returns received at the dock but not yet put back on shelves.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => receiving.returnsAwaitingRestock(String(sku)),
  },
  {
    name: "transfers_in_transit",
    description: "List inter-warehouse transfers for a SKU that shipped but have not been received.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => transfers.inTransit(String(sku)),
  },
  {
    name: "post_adjustment",
    description: "Post a stock adjustment to the ledger. Requires human approval. Use only when the cause is proven.",
    inputSchema: {
      type: "object",
      properties: { sku: { type: "string" }, quantity: { type: "integer" }, reason: { type: "string" } },
      required: ["sku", "quantity", "reason"],
    },
    sideEffects: "write",
    run: ({ sku, quantity, reason }) => ledger.postAdjustment(String(sku), Number(quantity), String(reason)),
  },
];

const agent = new Agent(
  model,
  tools,
  (tool, input) => askOperationsLead(`${tool.name} ${JSON.stringify(input)}`),
  "You investigate inventory discrepancies. Gather evidence with the tools before concluding. " +
    "Finish with: cause, evidence (record ids), and recommended fix. Say 'unknown' rather than guess.",
);

const outcome = await agent.run(
  "Physical count for WID-4410 at warehouse DAL-1 is 118; the ledger says 124. Find out why.",
  { maxSteps: 12, maxTokens: 150_000, deadline: Date.now() + 5 * 60_000 },
);
console.log(outcome.status === "done" ? outcome.answer : `Escalating: ${outcome.reason}`);
```

Tres decisiones cargan con la mayor parte de la seguridad. Los errores de las herramientas se convierten en observaciones, así que el modelo se puede recuperar en lugar de tumbar la ejecución. La herramienta de escritura está custodiada por una persona, así que una conclusión equivocada cuesta una solicitud rechazada en lugar de un libro mayor corrompido. Y cada camino de salida es explícito: un presupuesto superado devuelve la transcripción para que una persona la retome.

## Cuándo usarlo

- La tarea es abierta y el número o el orden de los pasos depende de resultados intermedios, como en la depuración, la investigación o los cambios de código en varios archivos.
- Una persona hace hoy la tarea buscando algo una y otra vez y decidiendo qué mirar después.
- Puedes darle al agente un entorno que informe la verdad después de cada acción: resultados de pruebas, resultados de consultas, errores del compilador.
- Los errores son baratos de detectar y revertir, o las acciones arriesgadas se pueden custodiar detrás de una aprobación.
- El valor de una tarea completada justifica un coste y una latencia varias veces mayores que una sola llamada al modelo.

## Cuándo no usarlo

- Los pasos se conocen de antemano. Usa [Encadenamiento de prompts](../encadenamiento-de-prompts/) o código ordinario con llamadas al LLM en puntos fijos; es más barato, más rápido y más fácil de probar.
- La tarea se descompone en subtareas conocidas que pueden ejecutarse en paralelo. [Orquestador-trabajadores](../orquestador-trabajadores/) o [Seccionamiento y votación](../seccionamiento-y-votación/) te dan el paralelismo con menos impredecibilidad.
- Una sola llamada con un buen prompt y contexto recuperado lo resuelve. Empieza con un [LLM aumentado](../llm-aumentado/).
- Las acciones son irreversibles y de alto riesgo, y no puedes poner una compuerta humana delante de ellas.
- Necesitas límites estrictos de latencia o un coste predecible por solicitud.
- No tienes forma de evaluar el éxito. Un agente que no puedes medir es un agente que no puedes mejorar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Gestiona tareas cuyo camino no se puede escribir de antemano | El comportamiento no es determinista y es más difícil de probar que el código |
| Un bucle general reemplaza muchos pipelines de casos especiales | El coste y la latencia varían mucho y crecen con la dificultad de la tarea |
| Se recupera de los errores leyéndolos e intentando otra cosa | Los errores se acumulan en las ejecuciones largas; el agente puede divagar o dar vueltas |
| Mejora a medida que mejoran los modelos, a menudo sin cambios de código | Mayor superficie de ataque: la [inyección de prompts](https://en.wikipedia.org/wiki/Prompt_injection) mediante los resultados de las herramientas puede dirigir las acciones |
| La transcripción es un rastro de auditoría natural del razonamiento y las acciones | Las transcripciones largas fuerzan la ventana de contexto y necesitan gestión |

La tensión central es la autonomía contra el control. Cada decisión que le entregas al modelo quita código que de otro modo tendrías que escribir, y también quita un lugar donde podrías garantizar el comportamiento. Resuélvela otorgando autonomía donde el entorno da retroalimentación rápida y fiable y los errores son reversibles, y manteniendo el control (pasos fijos, compuertas de aprobación, herramientas estrechas) en todo lo demás. La mayoría de los sistemas de producción que funcionan bien son en su mayor parte flujo de trabajo, con un bucle de agente en el único lugar que de verdad lo necesita.

## Notas de implementación

- **Ponle presupuesto a todo.** Pasos, tokens, tiempo real y dinero. Un agente desbocado es la versión de IA de un bucle infinito, y te cobra por iteración.
- **Diseña las herramientas para el modelo, no para tu API.** Menos herramientas, de más alto nivel, con descripciones claras y mensajes de error útiles, le ganan a un envoltorio delgado sobre cada endpoint. Ver [Uso de herramientas](../uso-de-herramientas/).
- **Devuelve los errores como observaciones.** Un modelo que ve «SKU no encontrado; ¿quisiste decir WID-4401?» se puede recuperar. Una excepción que aborta la ejecución no.
- **Custodia los efectos secundarios.** Clasifica cada herramienta como de solo lectura o con efectos secundarios. Aplica el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/) a las credenciales, ejecuta el código en una [Caja de arena](../caja-de-arena/) y dirige las acciones irreversibles a la aprobación de [Humano en el circuito](../humano-en-el-circuito/).
- **Trata la salida de las herramientas como entrada no fiable.** Una página web o un correo que lee el agente pueden contener instrucciones. Mantén las [Barandillas](../barandillas/) fuera del modelo, donde el texto no las pueda convencer de abandonar su trabajo.
- **Gestiona la ventana de contexto.** Resume o descarta los resultados antiguos de las herramientas en las ejecuciones largas (ver [Gestión de la ventana de contexto](../gestión-de-la-ventana-de-contexto/)).
- **Registra la transcripción completa.** Guarda cada prompt, llamada a herramienta y resultado con un id de ejecución. Las convenciones del [Trazado distribuido](../trazado-distribuido/) funcionan bien; las vas a necesitar para la evaluación y la revisión de incidentes.
- **Evalúa con tareas reales.** Construye un conjunto de tareas representativas con resultados conocidos y haz un seguimiento de la tasa de éxito, los pasos y el coste por tarea a través de los cambios de modelo y de prompt. [LLM como juez](../llm-como-juez/) ayuda cuando los resultados no se pueden verificar por máquina.
- **Haz verificable la condición de parada.** «Terminado cuando pasen las pruebas» es mucho mejor que «terminado cuando creas que terminaste». Combínalo con [Reflexión del agente](../reflexión-del-agente/) o un paso de [Evaluador-optimizador](../evaluador-optimizador/) cuando una segunda mirada detecta errores reales.

## Usos conocidos

- Los agentes de programación como Claude Code, el modo agente de GitHub Copilot y el sistema de investigación SWE-agent ejecutan este bucle sobre herramientas de archivos, shell y pruebas.
- Los productos de «deep research» de OpenAI y de Google ejecutan bucles largos de buscar y leer para producir informes con citas.
- Los frameworks de agentes, incluidos LangGraph, LlamaIndex, el OpenAI Agents SDK y el Claude Agent SDK, traen este bucle como su abstracción central.
- Experimentos tempranos de código abierto como AutoGPT y BabyAGI popularizaron los bucles completamente autónomos en 2023 y también demostraron con qué facilidad divagan los agentes sin presupuesto.

## Patrones relacionados

- [ReAct](../react/): un formato de prompting específico para el bucle del agente que intercala razonamiento escrito con acciones.
- [Uso de herramientas](../uso-de-herramientas/): el mecanismo mediante el cual actúa el agente; un agente es uso de herramientas en un bucle con el modelo eligiendo cuándo detenerse.
- [LLM aumentado](../llm-aumentado/): el bloque de construcción, un modelo con herramientas, recuperación y memoria, llamado una vez.
- [Orquestador-trabajadores](../orquestador-trabajadores/): un flujo de trabajo donde un modelo planifica subtareas y las delega; a menudo los trabajadores son en sí agentes.
- [Encadenamiento de prompts](../encadenamiento-de-prompts/): la alternativa de camino fijo que conviene preferir cuando conoces los pasos.
- [Humano en el circuito](../humano-en-el-circuito/): la compuerta de aprobación para las acciones arriesgadas.
- [Barandillas](../barandillas/): verificaciones de entrada, salida y acciones que se ubican fuera del modelo.
- [Memoria del agente](../memoria-del-agente/): lo que el agente conserva más allá de una ventana de contexto o de una ejecución.

## Referencias y lecturas adicionales

- Erik Schluntz y Barry Zhang, «Building effective agents», Anthropic, 2024. La distinción entre flujo de trabajo y agente que se usa aquí. <https://www.anthropic.com/research/building-effective-agents>
- Shunyu Yao, Jeffrey Zhao, Dian Yu, Nan Du, Izhak Shafran, Karthik Narasimhan y Yuan Cao, «ReAct: Synergizing Reasoning and Acting in Language Models», ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Stuart Russell y Peter Norvig, *Artificial Intelligence: A Modern Approach*, 4.ª edición, Pearson, 2020. El capítulo 2, «Intelligent Agents», define el bucle de percibir y actuar.
- Lilian Weng, «LLM Powered Autonomous Agents», 2023. Un panorama muy citado de la planificación, la memoria y el uso de herramientas. <https://lilianweng.github.io/posts/2023-06-23-agent/>
- Lei Wang y colegas, «A Survey on Large Language Model based Autonomous Agents», *Frontiers of Computer Science*, 2024. <https://arxiv.org/abs/2308.11432>
- John Yang, Carlos E. Jimenez y colegas, «SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering», NeurIPS 2024. Muestra cuánto importa el diseño de las herramientas. <https://arxiv.org/abs/2405.15793>
- Anthropic, «Effective context engineering for AI agents», 2025. <https://www.anthropic.com/research/effective-context-engineering-for-ai-agents>
- OWASP, «Top 10 for Large Language Model Applications». Trata la inyección de prompts y la agencia excesiva. <https://genai.owasp.org/llm-top-10/>
- Wikipedia, «Intelligent agent». <https://en.wikipedia.org/wiki/Intelligent_agent>
