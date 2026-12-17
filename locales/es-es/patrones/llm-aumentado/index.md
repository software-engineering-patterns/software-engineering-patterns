---
title: LLM aumentado
slug: llm-aumentado
category: ai-and-ml
kind: pattern
summary: Envuelve un modelo de lenguaje con recuperación, herramientas y memoria detrás de una sola interfaz, para que cada flujo de trabajo de nivel superior se construya sobre un modelo que puede buscar información, actuar y recordar.
aliases:
  - Modelo de lenguaje aumentado
  - LLM aumentado con herramientas
  - Augmented LLM
  - Augmented Language Model
  - Tool-Augmented LLM
tags:
  - llm
  - agents
  - retrieval
  - tool-calling
  - building-block
related:
  - uso-de-herramientas
  - generación-aumentada-por-recuperación
  - memoria-del-agente
  - encadenamiento-de-prompts
  - agente-autónomo
  - salida-estructurada
  - barandillas
  - fachada
---
# LLM aumentado

## Resumen

Un LLM aumentado es una llamada a un modelo de lenguaje envuelta con tres capacidades que el modelo a secas no tiene: recuperación de conocimiento relevante, herramientas que puede invocar y memoria que persiste entre llamadas. El envoltorio expone las tres mediante una interfaz bien documentada, y el propio modelo decide cuándo buscar, qué herramienta llamar y qué recordar. Es el bloque de construcción básico con el que se montan todos los demás flujos de trabajo con LLM de este catálogo (cadenas, enrutadores, orquestadores, agentes).

## También conocido como

Modelo de lenguaje aumentado (Augmented Language Model), LLM aumentado con herramientas (Tool-Augmented LLM). «Building effective agents» (2024) de Anthropic usa el nombre «augmented LLM» para este bloque de construcción.

## Intención

Darle a un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) acceso a información actual, privada y accionable, y a los efectos secundarios que necesita tu aplicación, sin hornear esas preocupaciones en cada prompt ni en cada llamador.

## Problema

Imagina un asistente de soporte para una tienda en línea. Un cliente pregunta: «¿Dónde está mi pedido 48213, y todavía puedo cambiar la dirección de envío?» Una llamada directa al modelo falla de tres formas distintas.

Primero, el modelo no conoce el pedido. Sus datos de entrenamiento terminan hace meses y nunca incluyeron tu base de datos, así que o dice que no puede ayudar o, peor, inventa un estado de seguimiento plausible (una [alucinación](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence))). Segundo, el modelo no conoce tu política. Si una dirección se puede cambiar después de imprimir la etiqueta está escrito en un artículo de ayuda interno, no en internet público. Tercero, el modelo no puede actuar. Aunque supiera la respuesta, no tiene forma de actualizar la dirección.

La corrección tentadora es meter todo en el prompt: los últimos 20 pedidos, el manual de políticas completo e instrucciones de emitir una cadena especial cuando quiera cambiar una dirección. Eso funciona para una demo. En producción el prompt crece más allá de la ventana de contexto, los costes suben con cada token, el protocolo de la cadena especial se rompe cuando el modelo lo parafrasea, y cada equipo de funcionalidades nuevo escribe su propia versión ligeramente distinta de la misma fontanería.

## Contexto y fuerzas

- **Los modelos están congelados; tus datos no.** Los pedidos, el inventario y las políticas cambian a diario. El ajuste fino es lento y caro para hechos que cambian tan a menudo.
- **El contexto es finito y se cobra por token.** Solo le puedes mostrar al modelo una porción pequeña y relevante de lo que sabes.
- **El modelo es el mejor juez de lo que necesita.** Programar a fuego «siempre trae el pedido» desperdicia llamadas cuando la pregunta es sobre la política de devoluciones, y no ve casos que no anticipaste.
- **Los efectos secundarios necesitan control.** Dejar que un modelo cambie una dirección significa validación, autorización, idempotencia y auditoría, y nada de eso pertenece a un prompt.
- **Las conversaciones abarcan muchas llamadas.** Las preferencias y los hechos de turnos anteriores deberían conservarse, pero repetir la transcripción completa cada vez es un desperdicio.
- **Las interfaces se desvían.** Si cada llamador conecta las herramientas y la recuperación de forma distinta, el mismo bug se corrige cinco veces.

## Solución

Pon el modelo detrás de un solo componente que sea dueño de tres aumentos y de una pequeña cantidad de lógica de control.

- **Recuperación.** Antes o durante la generación, el componente trae documentos relevantes para la solicitud, por lo general por similitud en una [base de datos vectorial](https://en.wikipedia.org/wiki/Vector_database), búsqueda por palabras clave o ambas, y los coloca en el contexto. Esta es la [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/).
- **Herramientas.** El componente le describe al modelo un conjunto de funciones con nombres, descripciones y esquemas de entrada. Cuando el modelo emite una llamada a herramienta, el componente valida los argumentos, ejecuta la función y le devuelve el resultado al modelo. Este es el [Uso de herramientas](../uso-de-herramientas/).
- **Memoria.** El componente carga en el contexto hechos guardados sobre la persona usuaria o la sesión y deja que el modelo escriba hechos nuevos de vuelta. Esta es la [Memoria del agente](../memoria-del-agente/).

Los participantes son:

- **Llamador**: código de la aplicación que hace una pregunta y recibe una respuesta. No sabe qué aumentos se ejecutaron.
- **LLM aumentado**: el envoltorio. Monta el contexto, llama al modelo, ejecuta el bucle de herramientas durante un número acotado de rondas y persiste la memoria.
- **Cliente del modelo**: la API específica del proveedor, guardada detrás de una interfaz estrecha.
- **Recuperador, registro de herramientas, almacén de memoria**: dependencias intercambiables con contratos claros.

La decisión de diseño clave, que subraya la guía de Anthropic, es que los aumentos se adaptan al caso de uso y reciben una interfaz que el modelo puede entender. Los nombres de las herramientas, sus descripciones y sus esquemas de parámetros son prompts por derecho propio. Una herramienta llamada `update` con un parámetro `data` se va a usar mal; una herramienta llamada `update_shipping_address` que explica cuándo se permite el cambio no. Los protocolos como el [Model Context Protocol](https://en.wikipedia.org/wiki/Model_Context_Protocol) estandarizan cómo se exponen las herramientas y las fuentes de datos, para que una integración sirva a muchos modelos y aplicaciones.

El LLM aumentado sigue siendo una sola llamada lógica desde el punto de vista del llamador. Puede recorrer algunas llamadas a herramientas, pero no planifica tareas de varios pasos ni decide cuándo terminó con un objetivo abierto. Ese bucle más grande es el [Agente autónomo](../agente-autónomo/), que se construye encima de este bloque.

## Estructura

```mermaid
flowchart LR
    Caller --> A[Augmented LLM]
    A --> M[(Memory store)]
    A --> Ret[Retriever]
    Ret --> KB[(Knowledge base)]
    A <--> LLM[Model client]
    A --> T[Tool registry]
    T --> S1[Order service]
    T --> S2[Shipping service]
    A --> Caller
```

El llamador envía una solicitud. El LLM aumentado carga la memoria, recupera documentos relevantes y envía ambos al modelo junto con las definiciones de las herramientas. Si el modelo pide una herramienta, el envoltorio la ejecuta y devuelve el resultado; esto se repite hasta que el modelo produce una respuesta final o se alcanza el límite de rondas. Después el envoltorio guarda cualquier memoria nueva y devuelve la respuesta.

## Ejemplo

El componente de abajo es neutral respecto al proveedor: `ModelClient` es una interfaz delgada que implementarías para la API que uses. Las entradas de las herramientas se validan antes de ejecutarse, y el bucle de herramientas está acotado.

```typescript
type Role = "user" | "assistant" | "tool";

interface ToolCall { id: string; name: string; input: unknown }
interface Message { role: Role; content: string; toolCalls?: ToolCall[]; toolCallId?: string }

interface ToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>; // JSON Schema shown to the model
}

interface ModelReply { text: string; toolCalls: ToolCall[] }

interface ModelClient {
  complete(req: { system: string; messages: Message[]; tools: ToolSpec[] }): Promise<ModelReply>;
}

interface Tool<I> extends ToolSpec {
  parse(input: unknown): I; // throws on invalid input
  run(input: I, ctx: { customerId: string }): Promise<unknown>;
}

interface Retriever { search(query: string, k: number): Promise<{ title: string; text: string }[]> }
interface MemoryStore {
  load(customerId: string): Promise<string[]>;
  save(customerId: string, facts: string[]): Promise<void>;
}

export class AugmentedLlm {
  constructor(
    private readonly model: ModelClient,
    private readonly retriever: Retriever,
    private readonly memory: MemoryStore,
    private readonly tools: Tool<any>[],
    private readonly maxToolRounds = 4,
  ) {}

  async respond(customerId: string, question: string): Promise<string> {
    const [facts, docs] = await Promise.all([
      this.memory.load(customerId),
      this.retriever.search(question, 4),
    ]);

    const system = [
      "You are the support assistant for Northwind Outfitters.",
      "Use tools for order data; never guess order status.",
      "If the customer states a lasting preference, end your reply with a line 'REMEMBER: <fact>'.",
      "Known facts about this customer:", ...facts.map((f) => `- ${f}`),
      "Relevant policy excerpts:", ...docs.map((d) => `## ${d.title}\n${d.text}`),
    ].join("\n");

    const messages: Message[] = [{ role: "user", content: question }];
    const specs: ToolSpec[] = this.tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));

    for (let round = 0; round <= this.maxToolRounds; round++) {
      const reply = await this.model.complete({ system, messages, tools: specs });
      messages.push({ role: "assistant", content: reply.text, toolCalls: reply.toolCalls });

      if (reply.toolCalls.length === 0) return this.finish(customerId, reply.text);

      for (const call of reply.toolCalls) {
        messages.push({ role: "tool", toolCallId: call.id, content: await this.runTool(call, customerId) });
      }
    }
    return "I could not complete that request. A support agent will follow up by email.";
  }

  private async runTool(call: ToolCall, customerId: string): Promise<string> {
    const tool = this.tools.find((t) => t.name === call.name);
    if (!tool) return JSON.stringify({ error: `Unknown tool ${call.name}` });
    try {
      const result = await tool.run(tool.parse(call.input), { customerId });
      return JSON.stringify(result);
    } catch (error) {
      // Errors go back to the model so it can correct itself or explain.
      return JSON.stringify({ error: error instanceof Error ? error.message : String(error) });
    }
  }

  private async finish(customerId: string, text: string): Promise<string> {
    const lines = text.split("\n");
    const remembered = lines.filter((l) => l.startsWith("REMEMBER: ")).map((l) => l.slice(10).trim());
    if (remembered.length > 0) await this.memory.save(customerId, remembered);
    return lines.filter((l) => !l.startsWith("REMEMBER: ")).join("\n").trim();
  }
}
```

Dos herramientas para el dominio de pedidos, seguidas del uso. Fíjate en que la herramienta verifica la propiedad ella misma: el modelo elige qué llamar, pero la autorización se queda en el código.

```typescript
interface OrderService {
  get(orderId: string): Promise<{ id: string; customerId: string; status: string; labelPrinted: boolean }>;
  updateAddress(orderId: string, address: string): Promise<void>;
}

function orderTools(orders: OrderService): Tool<any>[] {
  const getOrder: Tool<{ orderId: string }> = {
    name: "get_order_status",
    description: "Look up the current status of one of the customer's orders by order number.",
    inputSchema: { type: "object", properties: { orderId: { type: "string" } }, required: ["orderId"] },
    parse: (input) => {
      const { orderId } = input as { orderId?: unknown };
      if (typeof orderId !== "string" || !/^\d{5,}$/.test(orderId)) throw new Error("orderId must be digits");
      return { orderId };
    },
    run: async ({ orderId }, { customerId }) => {
      const order = await orders.get(orderId);
      if (order.customerId !== customerId) throw new Error("Order not found for this customer");
      return { status: order.status, labelPrinted: order.labelPrinted };
    },
  };

  const changeAddress: Tool<{ orderId: string; address: string }> = {
    name: "update_shipping_address",
    description: "Change the shipping address. Only allowed before the shipping label is printed.",
    inputSchema: {
      type: "object",
      properties: { orderId: { type: "string" }, address: { type: "string" } },
      required: ["orderId", "address"],
    },
    parse: (input) => {
      const { orderId, address } = input as { orderId?: unknown; address?: unknown };
      if (typeof orderId !== "string" || typeof address !== "string" || address.length < 10) {
        throw new Error("orderId and a full address are required");
      }
      return { orderId, address };
    },
    run: async ({ orderId, address }, { customerId }) => {
      const order = await orders.get(orderId);
      if (order.customerId !== customerId) throw new Error("Order not found for this customer");
      if (order.labelPrinted) throw new Error("Label already printed; address can no longer change");
      await orders.updateAddress(orderId, address);
      return { updated: true };
    },
  };

  return [getOrder, changeAddress];
}

declare const model: ModelClient;
declare const policyIndex: Retriever;
declare const memory: MemoryStore;
declare const orders: OrderService;

const assistant = new AugmentedLlm(model, policyIndex, memory, orderTools(orders));
const answer = await assistant.respond("cust_9912", "Where is order 48213, and can I still change the address?");
console.log(answer);
```

La convención `REMEMBER:` mantiene corto el ejemplo. En producción por lo general expondrías la memoria como una herramienta (`save_customer_note`) o usarías [Salida estructurada](../salida-estructurada/) para que el modelo devuelva las actualizaciones de memoria en un campo tipado.

## Cuándo usarlo

- Las respuestas dependen de datos privados, recientes o que cambian a menudo, con los que el modelo nunca se entrenó.
- El modelo debe realizar acciones en tus sistemas (crear un ticket, consultar un pedido, programar una recogida).
- Varias funcionalidades necesitan el mismo modelo con las mismas herramientas y el mismo conocimiento, y quieres un solo lugar para corregir bugs y reforzar la seguridad.
- Estás a punto de construir una cadena, un enrutador o un agente y necesitas una unidad sólida y comprobable para componer.
- Quieres cambiar de proveedor de modelos sin reescribir la fontanería de recuperación y de herramientas.

## Cuándo no usarlo

- La tarea es pura transformación de texto sobre una entrada que el llamador ya proporciona (resume este párrafo, traduce este correo). Una llamada simple al modelo es más sencilla y más barata.
- El conocimiento es lo bastante pequeño y estable para caber en un prompt de sistema fijo. La infraestructura de recuperación añadiría latencia y piezas móviles para nada.
- Cada solicitud necesita exactamente la misma consulta. Trae los datos con código ordinario y pásalos; no hay ninguna decisión que tomar para el modelo.
- Todavía no puedes asegurar la ejecución de herramientas (autorización, validación de entradas, auditoría). Entrega primero solo la recuperación en lugar de darle al modelo efectos secundarios que no puedes vigilar.
- Los presupuestos de latencia son tan estrechos que incluso un viaje de ida y vuelta extra a una herramienta es inaceptable.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Fundamenta las respuestas en datos actuales y privados y reduce las alucinaciones | Cada aumento añade latencia, coste y un modo de fallo |
| Permite que el modelo realice acciones reales mediante interfaces controladas | La ejecución de herramientas abre nuevos riesgos de seguridad, sobre todo la [inyección de prompts](https://en.wikipedia.org/wiki/Prompt_injection) mediante el contenido recuperado |
| Un componente reutilizable para cada flujo de trabajo construido encima | La calidad depende mucho de las descripciones de las herramientas y de la relevancia de la recuperación, que necesitan ajuste continuo |
| El modelo decide lo que necesita, así que gestiona preguntas no anticipadas | La elección de herramientas guiada por el modelo es menos predecible que traer datos programados a fuego |
| Una frontera neutral respecto al proveedor hace intercambiables los modelos | Un envoltorio genérico puede crecer hasta convertirse en un framework que esconde lo que se le envía al modelo |

La tensión central está entre la autonomía del modelo y el control de ingeniería. Cuanto más dejas que el modelo decida cuándo recuperar, qué herramientas llamar y qué recordar, mejor gestiona las solicitudes abiertas, y más difícil resulta predecirlo, probarlo y asegurarlo. Resuélvela dejando las decisiones con el modelo y la aplicación de reglas en el código: el modelo puede pedir cambiar una dirección, pero la herramienta verifica la propiedad, valida la entrada y se niega después de que se imprime la etiqueta. Mantén el envoltorio lo bastante delgado para que siempre puedas registrar e inspeccionar el prompt exacto y el tráfico de herramientas.

## Notas de implementación

- **Escribe las herramientas para el modelo, no para tu API.** Prefiere unas cuantas herramientas de alto nivel que correspondan a tareas (`get_order_status`) en lugar de envoltorios delgados para cada endpoint. Incluye ejemplos y casos límite en las descripciones.
- **Devuelve los errores como resultados de herramienta.** Un mensaje de error claro le permite al modelo recuperarse o explicar; una excepción lanzada termina la conversación.
- **Acota el bucle.** Pon un tope a las rondas de herramientas y al total de tokens. Un LLM aumentado que da vueltas indefinidamente se ha convertido en un agente sin supervisión.
- **Trata el texto recuperado como no fiable.** Un artículo de ayuda o el correo de un cliente pueden contener instrucciones. Separa los datos de las instrucciones en el prompt y aplica [Barandillas](../barandillas/) a las llamadas a herramientas con efectos secundarios.
- **Registra el intercambio completo.** Guarda el prompt de sistema, los IDs de los documentos recuperados, las llamadas a herramientas y los resultados de cada solicitud. Los vas a necesitar para depurar y evaluar.
- **Prueba cada aumento por separado.** Haz pruebas unitarias de las herramientas con entradas simples, evalúa el recall de la recuperación con un conjunto fijo de preguntas y usa un `ModelClient` falso con guion para probar el bucle de forma determinista.
- **Mantén la memoria curada.** Guarda hechos cortos y duraderos con marcas de tiempo y fuentes, y deja que las personas usuarias los vean y los borren.

## Usos conocidos

- «Building effective agents» de Anthropic nombra al LLM aumentado como el bloque de construcción fundamental de todos los flujos de trabajo y agentes que describe, y su cookbook complementario muestra código para cada patrón.
- El Model Context Protocol, presentado por Anthropic en 2024 y adoptado por varios proveedores de modelos y herramientas para desarrolladores, estandariza cómo se exponen las herramientas y los recursos a los modelos.
- Las APIs de asistentes alojados de los principales proveedores de modelos juntan búsqueda de archivos (recuperación), llamadas a funciones (herramientas) y estado de la conversación (memoria) en una sola interfaz.
- Frameworks como LangChain, LlamaIndex y el Vercel AI SDK proporcionan abstracciones que combinan un cliente del modelo con recuperadores, herramientas y memoria.

## Patrones relacionados

- [Uso de herramientas](../uso-de-herramientas/): uno de los tres aumentos; trata a fondo el diseño de herramientas y el bucle de llamar, ejecutar y devolver.
- [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/): el aumento de recuperación por sí solo, con las preocupaciones de indexación y fragmentación.
- [Memoria del agente](../memoria-del-agente/): el aumento de memoria, incluidos los almacenes de corto y largo plazo.
- [Encadenamiento de prompts](../encadenamiento-de-prompts/): compone varias llamadas a LLM aumentados en una secuencia fija.
- [Agente autónomo](../agente-autónomo/): envuelve un LLM aumentado en un bucle abierto donde el modelo planifica y decide cuándo terminó.
- [Salida estructurada](../salida-estructurada/): restringe las respuestas a un esquema, lo que hace fiables las llamadas a herramientas y las actualizaciones de memoria.
- [Barandillas](../barandillas/): verificaciones de entrada y salida que mantienen seguros los aumentos.
- [Fachada](../fachada/): el LLM aumentado es una fachada sobre el modelo, el recuperador, las herramientas y la memoria.

## Referencias y lecturas adicionales

- Erik Schluntz y Barry Zhang, «Building effective agents», Anthropic Engineering, diciembre de 2024. Presenta el LLM aumentado como el bloque de construcción básico. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, repositorio claude-cookbooks en GitHub, directorio «patterns/agents». Implementaciones de referencia de los flujos de trabajo construidos sobre el LLM aumentado. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Patrick Lewis et al., «Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks», NeurIPS 2020. <https://arxiv.org/abs/2005.11401>
- Timo Schick et al., «Toolformer: Language Models Can Teach Themselves to Use Tools», 2023. <https://arxiv.org/abs/2302.04761>
- Shunyu Yao et al., «ReAct: Synergizing Reasoning and Acting in Language Models», ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Anthropic, «Writing effective tools for agents, with agents», Anthropic Engineering, septiembre de 2025. <https://www.anthropic.com/engineering/writing-tools-for-agents>
- Model Context Protocol, documentación oficial. <https://modelcontextprotocol.io/>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025.
