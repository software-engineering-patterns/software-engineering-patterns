---
title: Uso de herramientas
slug: uso-de-herramientas
category: ai-and-ml
kind: pattern
summary: Describe funciones a un modelo de lenguaje con nombres y esquemas de entrada para que pueda pedirle a tu código que las ejecute, y después devuélvele los resultados para que los use en su respuesta.
aliases:
  - Llamadas a funciones
  - Llamadas a herramientas
  - Tool Use
  - Function Calling
  - Tool Calling
tags:
  - llm
  - agents
  - integration
  - json-schema
related:
  - llm-aumentado
  - agente-autónomo
  - react
  - salida-estructurada
  - barandillas
  - humano-en-el-circuito
  - validación-de-entradas
  - principio-de-mínimo-privilegio
---
# Uso de herramientas

## Resumen

El uso de herramientas permite que un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) llegue más allá de sus datos de entrenamiento. Describes un conjunto de funciones (nombre, propósito y un [JSON Schema](https://en.wikipedia.org/wiki/JSON_Schema) para la entrada), el modelo responde con una solicitud estructurada para llamar a una, tu código la valida y la ejecuta, y el resultado vuelve al modelo como un mensaje nuevo. El modelo decide *si* llamar a una herramienta y *con qué argumentos*; tu código decide *si atender* la solicitud y *cómo* llevarla a cabo.

## También conocido como

Llamadas a funciones (function calling), llamadas a herramientas (tool calling). Los proveedores usan ambos nombres para la misma funcionalidad de la API.

## Intención

Permitir que un modelo traiga datos en vivo y dispare acciones mediante una interfaz estrecha, tipada y auditable, para que pueda responder a partir de hechos y hacer trabajo útil mientras tu código mantiene el control total de la ejecución.

## Problema

Un grupo de clínicas quiere un asistente que ayude a los pacientes a pedir citas. Un paciente escribe: «¿Puedo ver a la Dra. Okafor para un seguimiento el jueves por la tarde? Estoy en la sucursal Riverside». Por sí solo, el modelo no sabe nada del calendario de la Dra. Okafor, qué horarios están libres ni cómo se llama una consulta de seguimiento en el sistema de citas. Pregúntale de todos modos y va a producir un horario amigable, específico e inventado.

Podrías traer el calendario de toda la semana de cada doctor y pegarlo en el prompt, pero son miles de horarios, la mayoría irrelevantes, y aun así no le permite al modelo *reservar* nada. Podrías interpretar el texto libre del modelo en busca de intenciones («parece una solicitud de cita para el jueves») con expresiones regulares, pero la redacción varía sin fin y una mala interpretación da cita al paciente equivocado. Lo que quieres es que el modelo diga, en una forma que tu código pueda verificar, «llama a `find_slots` con el proveedor `okafor`, la sucursal `riverside`, la fecha `2026-12-17`, después de las 12:00», y que tu código responda con horarios reales.

## Contexto y fuerzas

- **Los modelos están congelados; el mundo no.** Los calendarios, los precios y los niveles de inventario cambian constantemente.
- **Los modelos son buenos para mapear lenguaje desordenado a intenciones.** Son mucho mejores que los intérpretes escritos a mano para convertir una frase en argumentos estructurados.
- **Los modelos son ejecutores poco fiables.** Se equivocan en la aritmética, alucinan identificadores y no se les puede confiar acceso directo a una base de datos.
- **Los efectos secundarios necesitan control.** Reservar, pagar y enviar correos debe verificarse, autorizarse y registrarse.
- **El contexto es finito.** No puedes precargar todo lo que el modelo podría necesitar.
- **Las descripciones de las herramientas son prompts.** Su redacción cambia el comportamiento del modelo tanto como cualquier instrucción.

## Solución

Trata al modelo como un planificador que emite solicitudes tipadas, y a tu aplicación como el ejecutor:

1. **Declara las herramientas.** Cada una tiene un nombre, una descripción escrita para el modelo y un esquema de entrada.
2. **Llama al modelo** con la conversación y las declaraciones de las herramientas.
3. **Recibe las llamadas a herramientas.** En lugar de texto (o junto con él), el modelo devuelve una o más solicitudes: el nombre de la herramienta más argumentos que deberían coincidir con el esquema.
4. **Valida y autoriza.** Verifica los argumentos contra el esquema y tus reglas de negocio. Verifica que esta persona usuaria pueda realizar esta acción.
5. **Ejecuta** la función en tu propio código, con tus propias credenciales, tiempos de espera y gestión de errores.
6. **Devuelve los resultados** al modelo como mensajes de resultado de herramienta, incluidos los errores redactados para que el modelo se pueda corregir.
7. **Deja que el modelo responda**, ya sea con una respuesta final o con más llamadas a herramientas.

Los participantes son:

- **Definición de la herramienta**: nombre, descripción, esquema de entrada y una implementación.
- **Modelo**: elige las herramientas y rellena los argumentos.
- **Despachador**: mapea los nombres de las herramientas a las implementaciones, valida la entrada, aplica la política y da formato a los resultados.
- **Implementación**: la función real, a menudo un [Adaptador](../adaptador/) delgado sobre un servicio existente.
- **Conversación**: lleva las llamadas a herramientas y sus resultados para que el modelo pueda ver lo que pasó.

El uso de herramientas es un solo viaje de ida y vuelta (o unos cuantos). Cuando dejas que el modelo siga llamando herramientas hasta que decide que terminó, construiste un [Agente autónomo](../agente-autónomo/). Cuando usas el uso de herramientas solo para forzar la forma de la salida del modelo y nunca ejecutas nada, tienes [Salida estructurada](../salida-estructurada/).

## Estructura

```mermaid
sequenceDiagram
    participant U as User
    participant A as Application
    participant M as Model
    participant S as Booking service
    U->>A: "Thursday afternoon with Dr. Okafor?"
    A->>M: messages + tool definitions
    M-->>A: tool_use find_slots {provider, location, date, after}
    A->>A: validate schema, check policy
    A->>S: findSlots(...)
    S-->>A: [13:30, 15:00]
    A->>M: tool_result [13:30, 15:00]
    M-->>A: "Dr. Okafor has 1:30 or 3:00. Which works?"
    A-->>U: reply
```

El modelo nunca habla con el servicio de citas. Produce una solicitud, la aplicación decide qué hacer con ella, y el modelo solo ve lo que la aplicación decide devolverle.

## Ejemplo

Una capa de herramientas pequeña y tipada. Cada herramienta declara su esquema una vez para el modelo y valida su propia entrada en tiempo de ejecución, porque un esquema en un prompt es una petición, no una garantía.

```typescript
type JsonSchema = {
  type: "object";
  properties: Record<string, { type: "string" | "integer" | "boolean"; description?: string; enum?: string[]; pattern?: string }>;
  required: string[];
  additionalProperties: false;
};

interface ToolContext { patientId: string; signal: AbortSignal }

interface ToolDefinition<I> {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  parse(raw: unknown): I; // throws ToolInputError on bad input
  run(input: I, ctx: ToolContext): Promise<unknown>;
}

class ToolInputError extends Error {}

function field<T>(raw: unknown, key: string, check: (v: unknown) => v is T, hint: string): T {
  const value = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>)[key] : undefined;
  if (!check(value)) throw new ToolInputError(`"${key}" ${hint}`);
  return value;
}
const isString = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isIsoDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isHourMinute = (v: unknown): v is string => typeof v === "string" && /^\d{2}:\d{2}$/.test(v);

interface Slot { slotId: string; start: string; provider: string; location: string }
declare const booking: {
  findSlots(q: { provider: string; location: string; date: string; after: string }, signal: AbortSignal): Promise<Slot[]>;
  hold(slotId: string, patientId: string, visitType: string, signal: AbortSignal): Promise<{ holdId: string; expiresAt: string }>;
};

const VISIT_TYPES = ["follow_up", "new_patient", "annual_physical"] as const;
type VisitType = (typeof VISIT_TYPES)[number];

const findSlots: ToolDefinition<{ provider: string; location: string; date: string; after: string }> = {
  name: "find_slots",
  description:
    "Find open appointment slots for one provider at one location on one date. " +
    "Use provider ids like 'okafor'. Returns at most 10 slots with their slot_id.",
  inputSchema: {
    type: "object",
    properties: {
      provider: { type: "string", description: "Provider id, lowercase last name" },
      location: { type: "string", enum: ["riverside", "downtown", "northgate"] },
      date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "YYYY-MM-DD" },
      after: { type: "string", description: "Earliest start time, HH:MM, 24-hour" },
    },
    required: ["provider", "location", "date", "after"],
    additionalProperties: false,
  },
  parse: (raw) => ({
    provider: field(raw, "provider", isString, "must be a provider id"),
    location: field(raw, "location", (v): v is string => v === "riverside" || v === "downtown" || v === "northgate", "must be riverside, downtown, or northgate"),
    date: field(raw, "date", isIsoDate, "must be YYYY-MM-DD"),
    after: field(raw, "after", isHourMinute, "must be HH:MM"),
  }),
  run: async (input, ctx) => (await booking.findSlots(input, ctx.signal)).slice(0, 10),
};

const holdSlot: ToolDefinition<{ slotId: string; visitType: VisitType }> = {
  name: "hold_slot",
  description:
    "Place a 10-minute hold on a slot for the current patient. Only call after the patient has chosen a specific slot.",
  inputSchema: {
    type: "object",
    properties: {
      slot_id: { type: "string" },
      visit_type: { type: "string", enum: [...VISIT_TYPES] },
    },
    required: ["slot_id", "visit_type"],
    additionalProperties: false,
  },
  parse: (raw) => ({
    slotId: field(raw, "slot_id", isString, "must be a slot_id from find_slots"),
    visitType: field(raw, "visit_type", (v): v is VisitType => VISIT_TYPES.includes(v as VisitType), `must be one of ${VISIT_TYPES.join(", ")}`),
  }),
  // The patient id comes from the session, never from the model.
  run: (input, ctx) => booking.hold(input.slotId, ctx.patientId, input.visitType, ctx.signal),
};
```

El despachador ejecuta lo que el modelo haya pedido y siempre devuelve un resultado de herramienta, haya éxito o no:

```typescript
interface ToolCall { id: string; name: string; input: unknown }
interface ToolResult { toolUseId: string; content: string; isError: boolean }

// Erase the input type for storage; parse() restores it at the boundary.
type AnyTool = ToolDefinition<any>;

export class ToolDispatcher {
  private readonly byName: Map<string, AnyTool>;

  constructor(tools: AnyTool[], private readonly timeoutMs = 5_000) {
    this.byName = new Map(tools.map((t) => [t.name, t]));
  }

  declarations() {
    return [...this.byName.values()].map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
  }

  async execute(call: ToolCall, patientId: string): Promise<ToolResult> {
    const tool = this.byName.get(call.name);
    if (!tool) return { toolUseId: call.id, content: `Unknown tool "${call.name}".`, isError: true };
    try {
      const input = tool.parse(call.input);
      const output = await tool.run(input, { patientId, signal: AbortSignal.timeout(this.timeoutMs) });
      return { toolUseId: call.id, content: JSON.stringify(output), isError: false };
    } catch (error) {
      const message =
        error instanceof ToolInputError ? `Invalid input: ${error.message}. Fix the arguments and try again.`
        : error instanceof DOMException && error.name === "TimeoutError" ? "The booking system timed out. Try once more or apologize."
        : "The booking system returned an error.";
      return { toolUseId: call.id, content: message, isError: true };
    }
  }
}

// Usage with any tool-calling model client:
declare const model: {
  send(req: { messages: unknown[]; tools: ReturnType<ToolDispatcher["declarations"]> }): Promise<{ text: string; toolCalls: ToolCall[] }>;
};

const dispatcher = new ToolDispatcher([findSlots, holdSlot]);
const messages: unknown[] = [{ role: "user", content: "Can I see Dr. Okafor Thursday afternoon at Riverside?" }];

let reply = await model.send({ messages, tools: dispatcher.declarations() });
while (reply.toolCalls.length > 0) {
  const results = await Promise.all(reply.toolCalls.map((c) => dispatcher.execute(c, "patient-8812")));
  messages.push({ role: "assistant", toolCalls: reply.toolCalls }, { role: "tool", results });
  reply = await model.send({ messages, tools: dispatcher.declarations() });
}
console.log(reply.text);
```

Fíjate dónde está la confianza. El id del paciente viene de la sesión autenticada, no de los argumentos del modelo, así que ningún prompt puede reservar una cita para otra persona. Los errores de validación están redactados como instrucciones. Los detalles internos de los errores se quedan en tus logs, no en el contexto del modelo. Y `hold_slot` solo aparta el horario por poco tiempo; el paciente confirma la cita en la interfaz de usuario, lo que mantiene el paso irreversible fuera del alcance del modelo.

## Cuándo usarlo

- El modelo necesita datos actuales o privados: detalles de la cuenta, inventario, calendarios, resultados de búsqueda.
- El modelo debería realizar acciones en otros sistemas, como crear tickets, enviar mensajes o apartar horarios.
- La tarea necesita un cálculo exacto (aritmética de monedas, aritmética de fechas, conversión de unidades) que un modelo hace mal y una función hace perfecto.
- Quieres extraer intenciones estructuradas y validadas de lenguaje libre y después actuar sobre ellas.
- Estás construyendo un bucle de [Agente autónomo](../agente-autónomo/) o de [ReAct](../react/), que es uso de herramientas repetido.

## Cuándo no usarlo

- La información es pequeña, estable y cabe en el prompt. Ponla ahí; una herramienta añade un viaje de ida y vuelta para nada.
- Solo necesitas la salida del modelo en una forma fija y no vas a ejecutar nada. Usa [Salida estructurada](../salida-estructurada/).
- La decisión de qué llamar la determina por completo tu código. Llama tú a la función y pásale el resultado al modelo (un [LLM aumentado](../llm-aumentado/) con la recuperación conectada en código).
- La acción es peligrosa y no puedes validarla ni custodiarla. No la expongas como herramienta en absoluto.
- Piensas exponer directamente cientos de endpoints de grano fino. Los modelos eligen mal entre conjuntos de herramientas grandes y solapados; consolida primero.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las respuestas vienen de datos en vivo y autorizados en lugar de la memoria | Cada viaje de ida y vuelta a una herramienta añade latencia y coste en tokens |
| Las operaciones exactas se delegan a código que las hace bien | El modelo todavía puede elegir la herramienta equivocada o inventar argumentos |
| Interfaz tipada y validada entre el lenguaje y los sistemas | Las descripciones de las herramientas necesitan ajuste y evaluación al estilo de los prompts |
| Cada acción es un evento discreto, registrable y autorizable | Los resultados de las herramientas son un vector de [inyección de prompts](https://en.wikipedia.org/wiki/Prompt_injection) |
| Funciona igual entre proveedores y protocolos | Los conjuntos grandes de herramientas confunden a los modelos y consumen contexto |

La tensión central es la capacidad contra el control. Cada herramienta que añades hace al modelo más útil y le da una forma más de hacer lo equivocado. Mantén el conjunto de herramientas pequeño y de alto nivel, haz que cada herramienta sea segura de llamar con cualquier argumento que pase la validación, y deja la identidad, la autorización y el compromiso irreversible en tu código en lugar de en los argumentos del modelo.

## Notas de implementación

- **Escribe las descripciones para un colega nuevo.** Di qué hace la herramienta, cuándo usarla, qué aspecto tienen los ids y qué devuelve. La guía de Anthropic sobre escribir herramientas para agentes recomienda exactamente esto, y es la mejora de calidad más barata que puedes hacer.
- **Prefiere herramientas a nivel de tarea.** `schedule_follow_up` le gana a `list_providers`, `get_calendar`, `filter_slots` y `create_event` llamadas en secuencia.
- **Valida todo.** Incluso con los modos de esquema «estrictos» de los proveedores, aplica la [Validación de entradas](../validación-de-entradas/) y las reglas de negocio en la implementación.
- **Toma la identidad de la sesión.** Nunca aceptes ids de usuario, ids de tenant ni permisos como argumentos del modelo. Aplica el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/) a las credenciales que usa cada herramienta.
- **Devuelve resultados compactos y amigables para el modelo.** Recorta los campos, pon tope a la longitud de las listas y pagina. Usa nombres con significado para las personas junto a los ids opacos.
- **Haz accionables los errores.** «date debe ser YYYY-MM-DD» le permite al modelo corregirse en un turno.
- **Custodia los efectos secundarios.** Usa apartados, borradores y confirmaciones, o la aprobación de [Humano en el circuito](../humano-en-el-circuito/), para todo lo irreversible. Haz idempotentes las herramientas que modifican cuando puedas, por ejemplo con una [Clave de idempotencia](../clave-de-idempotencia/).
- **Usa tiempos de espera y gestiona los fallos parciales.** Una herramienta es una llamada remota; dale un [Tiempo de espera](../tiempo-de-espera/) y decide qué debería escuchar el modelo cuando falla.
- **Estandariza cuando tengas muchas integraciones.** El Model Context Protocol (MCP) define una forma común para que las aplicaciones descubran y llamen herramientas servidas por procesos separados.

## Usos conocidos

- Anthropic, OpenAI, Google y otros proveedores de modelos exponen llamadas a herramientas o a funciones en sus APIs, con definiciones de entrada en JSON Schema.
- El [Model Context Protocol](https://en.wikipedia.org/wiki/Model_Context_Protocol) lo admiten muchos asistentes e IDEs como una forma estándar de conectar herramientas.
- Toolformer mostró que un modelo puede aprender, en gran parte de forma autosupervisada, cuándo llamar a una calculadora, un motor de búsqueda, un calendario o un sistema de traducción.
- Gorilla estudió modelos que generan llamadas correctas sobre grandes colecciones de APIs y reducen el uso alucinado de APIs con recuperación.

## Patrones relacionados

- [LLM aumentado](../llm-aumentado/): el modelo mejorado con herramientas, recuperación y memoria; el uso de herramientas es su canal de acción.
- [Agente autónomo](../agente-autónomo/): uso de herramientas en un bucle, con el modelo decidiendo cuándo terminó.
- [ReAct](../react/): una disciplina de prompting que acompaña cada llamada a herramienta con razonamiento explícito.
- [Salida estructurada](../salida-estructurada/): la misma maquinaria de esquemas, usada para dar forma a la salida en lugar de para pedir ejecución.
- [Barandillas](../barandillas/): verificaciones sobre las entradas y salidas de las herramientas que viven fuera del modelo.
- [Humano en el circuito](../humano-en-el-circuito/): aprobación humana para las herramientas con efectos secundarios serios.
- [Adaptador](../adaptador/): la forma usual de la implementación de una herramienta sobre un servicio existente.

## Referencias y lecturas adicionales

- Timo Schick y colegas, «Toolformer: Language Models Can Teach Themselves to Use Tools», NeurIPS 2023. <https://arxiv.org/abs/2302.04761>
- Anthropic, «Tool use with Claude», documentación para desarrolladores de Claude. <https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview>
- Anthropic, «Writing effective tools for agents», 2025. <https://www.anthropic.com/research/writing-tools-for-agents>
- OpenAI, «Function calling», documentación de la API. <https://developers.openai.com/api/docs/guides/function-calling>
- Model Context Protocol, documentación oficial. <https://modelcontextprotocol.io/>
- Shishir G. Patil, Tianjun Zhang, Xin Wang y Joseph E. Gonzalez, «Gorilla: Large Language Model Connected with Massive APIs», 2023. <https://arxiv.org/abs/2305.15334>
- Shunyu Yao y colegas, «ReAct: Synergizing Reasoning and Acting in Language Models», ICLR 2023. <https://arxiv.org/abs/2210.03629>
- OWASP, «Top 10 for Large Language Model Applications». <https://genai.owasp.org/llm-top-10/>
