---
title: Gestión de la ventana de contexto
slug: gestión-de-la-ventana-de-contexto
category: ai-and-ml
kind: pattern
summary: Trata la ventana de contexto del modelo como un presupuesto escaso y monta cada prompt de forma deliberada, conservando lo que necesita el siguiente paso y compactando, recortando o posponiendo todo lo demás.
aliases:
  - Ingeniería de contexto
  - Presupuesto de contexto
  - Compactación de prompts
  - Context Window Management
  - Context Engineering
  - Context Budgeting
  - Prompt Compaction
tags:
  - llm
  - agents
  - prompting
  - cost-optimization
related:
  - memoria-del-agente
  - generación-aumentada-por-recuperación
  - encadenamiento-de-prompts
  - orquestador-trabajadores
  - uso-de-herramientas
  - agente-autónomo
  - caché-semántica
---
# Gestión de la ventana de contexto

## Resumen

Cada llamada a un modelo de lenguaje grande ve solo lo que cabe en su ventana de contexto, y tanto el coste como la calidad de la respuesta empeoran a medida que esa ventana se llena. La gestión de la ventana de contexto convierte el montaje del prompt en un paso explícito con un presupuesto de tokens: primero las instrucciones fijas, después el material más relevante en orden de prioridad, con la conversación más antigua compactada en resúmenes, la salida voluminosa de las herramientas recortada o limpiada, y los documentos grandes referenciados en lugar de pegados. El modelo recibe un contexto pequeño y con mucha señal en lugar de todo lo que por casualidad tienes.

## También conocido como

Ingeniería de contexto (Context Engineering, el término que usan Anthropic y otros para la disciplina más amplia), presupuesto de contexto (Context Budgeting), compactación de prompts (Prompt Compaction).

## Intención

Decidir, para cada llamada al modelo, qué tokens se ganan su lugar en la ventana de contexto, para que la llamada se mantenga dentro de los límites, cueste lo que esperas y le dé al modelo la información que necesita sin enterrarla.

## Problema

Operas un asistente de soporte para un producto de facturación de software como servicio (SaaS). Una conversación empieza de forma simple, pero los clientes que están teniendo un mal día escriben mucho. Cuarenta turnos después, el prompt contiene las instrucciones de sistema, la transcripción completa, tres artículos de la base de conocimiento recuperados en el turno 2 que ya no son relevantes, dos consultas de facturas devueltas como bloques JSON de 8000 tokens, y el log de auditoría completo de la cuenta, pegado por una herramienta en el turno 31.

Tres cosas salen mal a la vez. Primero, la solicitud termina por exceder el límite de contexto del modelo y la API la rechaza, así que la conversación muere a la mitad de un incidente. Segundo, mucho antes de eso, cada turno cuesta más que el anterior, porque pagas por cada token de entrada en cada llamada. Tercero, la calidad baja: el modelo empieza a ignorar una instrucción del prompt de sistema, recuerda mal qué factura disputó el cliente y cita una política de reembolsos de un artículo que se recuperó para otra pregunta. Liu y sus colegas midieron este efecto en «Lost in the Middle»: los modelos usan la información al principio y al final de un contexto largo con mucha más fiabilidad que la información a la mitad.

Simplemente truncar los mensajes más antiguos no es una solución. El número de cuenta del cliente y el id de la factura disputada se mencionaron en el turno 1.

## Contexto y fuerzas

- **Límites firmes.** Cada modelo tiene una longitud máxima de contexto, y los tokens de salida (y, en los modelos de razonamiento, los tokens de pensamiento) la comparten.
- **Coste lineal, valor peor que lineal.** Pagas por cada token de entrada en cada llamada, pero cada token extra aporta menos y puede distraer.
- **La atención es irregular.** La posición importa; los hechos clave a la mitad de un prompt largo se usan con menos fiabilidad.
- **La información tiene fecha de caducidad.** Un resultado de herramienta que importaba hace tres pasos puede ser ruido ahora; un identificador del primer mensaje puede importar para siempre.
- **La compactación pierde detalle.** Un resumen es más pequeño que la transcripción porque deja cosas fuera, y el modelo que lo escribe decide qué dejar fuera.
- **Los prefijos estables son baratos.** La caché de prompts del proveedor premia los prompts cuyo inicio se mantiene igual, lo que va en contra de reescribir la parte superior del prompt en cada turno.

## Solución

Construye el prompt a partir de secciones tipadas, cada una con una prioridad y una política de qué hacer cuando falta espacio. Cuenta los tokens antes de enviar, y cuando el total exceda el presupuesto, encoge primero las secciones de menor prioridad.

Las técnicas comunes, más o menos de la más barata a la más elaborada:

- **Presupuesto y orden.** Reserva espacio para la salida, y después reparte el resto entre las secciones. Pon primero las instrucciones duraderas, al final la tarea actual, y el material de referencia en medio.
- **Ventana deslizante.** Conserva textualmente los últimos N turnos.
- **Compactación.** Cuando el historial crece más allá de un umbral, reemplaza los turnos más antiguos con un resumen escrito por el modelo que conserve los identificadores, las decisiones y las preguntas abiertas.
- **Limpieza de resultados de herramientas.** Una vez que se ha actuado a partir de un resultado de herramienta, reemplaza su cuerpo con una nota corta («factura INV-2291 consultada; estado en disputa»).
- **Recuperación justo a tiempo.** Conserva en el contexto referencias ligeras (rutas de archivos, ids de documentos, URLs) y deja que el agente traiga el contenido mediante herramientas cuando lo necesite, en lugar de pegar todo desde el principio.
- **Descarga.** Saca los hechos duraderos de la transcripción hacia la [Memoria del agente](../memoria-del-agente/) y tráelos de vuelta solo cuando sean relevantes.
- **Aislamiento del contexto.** Dales las subtareas a subagentes con contextos nuevos y centrados, y devuelve solo sus resultados condensados, como en [Orquestador-trabajadores](../orquestador-trabajadores/).

Los participantes son:

- **Constructor de contexto**: monta las secciones en orden y hace cumplir el presupuesto.
- **Contador de tokens**: mide los tokens usando el propio tokenizador del modelo o una API de recuento de tokens, no estimaciones por caracteres.
- **Secciones**: instrucciones de sistema, memoria, documentos recuperados, historial de la conversación, resultados de herramientas y la solicitud actual, cada una con una prioridad y una política de encogimiento.
- **Compactador**: resume el historial más antiguo en una nota compacta.
- **Cliente del modelo**: envía el prompt montado.

## Estructura

```mermaid
flowchart TD
    A[New user turn] --> B[Collect sections: system, memory, docs, history, tool results, request]
    B --> C[Count tokens per section]
    C --> D{Total + output reserve <= budget?}
    D -- yes --> G[Send to model]
    D -- no --> E[Shrink lowest-priority section: clear tool output, drop docs, compact history]
    E --> C
    G --> H[Append response to history]
    H --> I{History over compaction threshold?}
    I -- yes --> J[Summarize older turns, keep recent turns verbatim]
    I -- no --> K[Done]
    J --> K
```

El constructor parte del conjunto completo de contenido candidato y lo cuenta. Mientras supere el presupuesto, aplica la política de encogimiento de la sección de menor prioridad que todavía puede encogerse. Las secciones marcadas como obligatorias (las instrucciones de sistema y la solicitud actual) nunca se encogen; si solo ellas exceden el presupuesto, eso es un bug que hay que sacar a la luz, no un prompt que enviar. Después de la respuesta, una verificación aparte decide si compactar el historial para el siguiente turno.

## Ejemplo

El constructor de abajo hace cumplir un presupuesto con secciones priorizadas. Cada sección sabe cómo encogerse un paso a la vez, lo que mantiene simple el bucle y la política local al contenido.

```typescript
export interface TokenCounter {
  count(text: string): Promise<number>;
}

export interface ContextSection {
  name: string;
  priority: number; // higher survives longer
  required: boolean;
  render(): string;
  shrink(): boolean; // returns false when it cannot shrink further
}

export class ContextBudgetError extends Error {}

export class ContextBuilder {
  constructor(
    private readonly counter: TokenCounter,
    private readonly maxContextTokens: number,
    private readonly outputReserve: number,
  ) {}

  async build(sections: ContextSection[]): Promise<{ prompt: string; tokens: number }> {
    const budget = this.maxContextTokens - this.outputReserve;
    const byPriority = [...sections].sort((a, b) => a.priority - b.priority);

    for (;;) {
      const prompt = sections.map((s) => s.render()).filter(Boolean).join("\n\n");
      const tokens = await this.counter.count(prompt);
      if (tokens <= budget) return { prompt, tokens };

      const victim = byPriority.find((s) => !s.required && s.shrink());
      if (!victim) {
        throw new ContextBudgetError(`Required sections need ${tokens} tokens; budget is ${budget}`);
      }
    }
  }
}
```

Las secciones concretas implementan las políticas de encogimiento. Los documentos descartan primero el elemento menos relevante. Los resultados de herramientas se limpian a notas cortas, los más antiguos primero. El historial compacta los turnos más antiguos en un resumen que se calcula antes de construir (resumir dentro del bucle haría de cada paso de encogimiento una llamada al modelo).

```typescript
interface Turn { role: "user" | "assistant"; text: string }
interface ToolResult { tool: string; summary: string; body: string; cleared?: boolean }
interface RetrievedDoc { id: string; title: string; text: string; score: number }

export const fixed = (name: string, text: string): ContextSection => ({
  name, priority: 100, required: true, render: () => text, shrink: () => false,
});

export function docsSection(docs: RetrievedDoc[]): ContextSection {
  const kept = [...docs].sort((a, b) => b.score - a.score);
  return {
    name: "docs", priority: 20, required: false,
    render: () => kept.map((d) => `<doc id="${d.id}" title="${d.title}">\n${d.text}\n</doc>`).join("\n"),
    shrink: () => kept.pop() !== undefined,
  };
}

export function toolResultsSection(results: ToolResult[]): ContextSection {
  return {
    name: "tools", priority: 30, required: false,
    render: () =>
      results.map((r) => (r.cleared ? `[${r.tool}: ${r.summary}]` : `[${r.tool}]\n${r.body}`)).join("\n"),
    shrink: () => {
      const oldest = results.find((r) => !r.cleared);
      if (!oldest) return false;
      oldest.cleared = true;
      return true;
    },
  };
}

export function historySection(summary: string | undefined, turns: Turn[], minRecent = 4): ContextSection {
  const recent = [...turns];
  return {
    name: "history", priority: 50, required: false,
    render: () =>
      [summary ? `<conversation_summary>\n${summary}\n</conversation_summary>` : "",
       ...recent.map((t) => `${t.role}: ${t.text}`)].filter(Boolean).join("\n"),
    shrink: () => (recent.length > minRecent ? (recent.shift(), true) : false),
  };
}

declare function summarize(previous: string | undefined, turns: Turn[]): Promise<string>;

export async function compactIfNeeded(
  state: { summary?: string; turns: Turn[] },
  counter: TokenCounter,
  thresholdTokens: number,
  keepRecent = 8,
): Promise<void> {
  const transcript = state.turns.map((t) => t.text).join("\n");
  if ((await counter.count(transcript)) < thresholdTokens || state.turns.length <= keepRecent) return;
  const older = state.turns.slice(0, -keepRecent);
  state.summary = await summarize(state.summary, older);
  state.turns = state.turns.slice(-keepRecent);
}
```

Juntándolo todo para un turno de soporte: compacta primero si hace falta, y después construye dentro del presupuesto, con el prompt de sistema al principio y el mensaje actual del cliente al final.

```typescript
declare const counter: TokenCounter;
declare function callModel(prompt: string, maxOutputTokens: number): Promise<string>;

const SYSTEM_PROMPT = "You are the billing support assistant for Ledgerly. Never promise refunds over $500.";

export async function handleTurn(
  conversation: { summary?: string; turns: Turn[]; tools: ToolResult[]; accountFacts: string },
  docs: RetrievedDoc[],
  userMessage: string,
): Promise<string> {
  await compactIfNeeded(conversation, counter, 30_000);

  const builder = new ContextBuilder(counter, 200_000, 4_096);
  const { prompt } = await builder.build([
    fixed("system", SYSTEM_PROMPT),
    fixed("account", `<account>\n${conversation.accountFacts}\n</account>`),
    docsSection(docs),
    toolResultsSection(conversation.tools),
    historySection(conversation.summary, conversation.turns),
    fixed("request", `user: ${userMessage}`),
  ]);

  const reply = await callModel(prompt, 4_096);
  conversation.turns.push({ role: "user", text: userMessage }, { role: "assistant", text: reply });
  return reply;
}
```

Los datos de la cuenta (id del cliente, plan, factura disputada) son una sección obligatoria, así que sobreviven a cualquier cantidad de recortes. Eso resuelve el problema del «identificador del turno 1» sin conservar el turno 1 en sí.

## Cuándo usarlo

- Conversaciones de varios turnos o bucles de agente que pueden durar lo suficiente para acercarse al límite de contexto.
- Agentes que llaman herramientas que devuelven cargas grandes: resultados de búsqueda, logs, filas de base de datos, páginas web.
- Funcionalidades con mucha recuperación donde los documentos candidatos exceden lo que te puedes permitir enviar.
- Funcionalidades de alto volumen y sensibles al coste donde los tokens de entrada dominan la factura.
- Cualquier funcionalidad donde hayas visto bajar la calidad a medida que crecen los prompts.

## Cuándo no usarlo

- Llamadas de un solo intento con prompts pequeños y fijos. Un constructor con presupuesto añade complejidad para nada.
- Tareas que de verdad necesitan toda la entrada a la vez, como revisar un contrato completo en busca de inconsistencias. Elige un modelo con una ventana lo bastante grande, o divide la tarea con [Encadenamiento de prompts](../encadenamiento-de-prompts/), en lugar de descartar partes en silencio.
- Cuando el problema real es que la información debería persistir entre sesiones. Eso es [Memoria del agente](../memoria-del-agente/).
- Cuando los resúmenes destruirían lo que importa, como los registros legales o médicos textuales. Prefiere la recuperación de pasajes exactos a la compactación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mantiene las llamadas dentro de los límites firmes en lugar de fallar en el turno 40 | La compactación y los recortes pueden descartar el único detalle que importaba |
| Baja y estabiliza el coste y la latencia por llamada | Más piezas móviles: contadores, políticas, prompts del resumidor |
| Mejora la calidad de las respuestas quitando el material que distrae | Los resúmenes son salida del modelo y pueden introducir errores |
| Hace explícito, inspeccionable y comprobable el contenido del prompt | Reescribir las secciones tempranas rompe la caché de prompts del proveedor |
| Hace posibles los agentes de larga duración | El comportamiento depende de la configuración del presupuesto, lo que complica la depuración |

La tensión central es la completitud contra el enfoque. Cada token que quitas arriesga perder información; cada token que conservas cuesta dinero y diluye la atención. La guía de ingeniería de contexto de Anthropic lo plantea como encontrar el conjunto más pequeño de tokens con mucha señal que obtiene el resultado que quieres. En la práctica eso significa fijar los pocos hechos que nunca se deben perder, hacer que todo lo demás sea reconstruible (mediante recuperación, memoria o herramientas) y compactar con agresividad solo lo que se puede reconstruir.

## Notas de implementación

- **Cuenta tokens reales.** Las heurísticas por caracteres fallan con el código, el texto que no está en inglés y el JSON. Usa el tokenizador o el endpoint de recuento de tokens del proveedor.
- **Reserva espacio para la salida.** La respuesta, y cualquier pensamiento extendido, comparten la ventana. Presupuéstalos primero.
- **Ordena pensando en la caché.** Mantén el contenido estable (prompt de sistema, definiciones de herramientas, hechos fijados) al principio para que la caché de prompts del proveedor lo pueda reutilizar, y pon el contenido volátil después.
- **Fija los identificadores.** Extrae los ids, los nombres y las decisiones a una sección obligatoria en cuanto aparezcan.
- **Escribe un buen prompt de compactación.** Pide las decisiones tomadas, las preguntas abiertas, los identificadores y las preferencias de la persona usuaria, no una narración. Pruébalo con transcripciones reales y revisa qué descarta.
- **Limpia pronto la salida de las herramientas.** Los resultados crudos de las herramientas suelen ser los tokens más grandes y menos reutilizables. Muchos frameworks de agentes ya limpian automáticamente los resultados antiguos de las herramientas.
- **Registra el prompt montado.** Cuando una respuesta está mal, la primera pregunta es qué vio realmente el modelo.
- **Distínguela de la caché.** La [Caché semántica](../caché-semántica/) evita llamadas; la gestión del contexto hace más pequeñas y mejores las llamadas que sí haces.

## Usos conocidos

- La API de Claude de Anthropic ofrece compactación del lado del servidor y edición de contexto que limpia los resultados antiguos de las herramientas a medida que una conversación se acerca al límite, junto con un endpoint de recuento de tokens.
- Claude Code compacta las sesiones largas en resúmenes y permite que las personas usuarias disparen la compactación de forma manual.
- MemGPT gestiona un contexto principal de tamaño fijo y pagina información hacia y desde un almacenamiento externo con llamadas a funciones.
- LangChain y LangGraph proporcionan utilidades de recorte y resumen de mensajes para el historial de chat.

## Patrones relacionados

- [Memoria del agente](../memoria-del-agente/): guarda conocimiento entre sesiones; la gestión del contexto decide cuánto de él aparece en cada llamada.
- [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/): aporta documentos candidatos que compiten por el presupuesto.
- [Encadenamiento de prompts](../encadenamiento-de-prompts/): divide el trabajo en pasos para que cada llamada necesite un contexto más pequeño.
- [Orquestador-trabajadores](../orquestador-trabajadores/): aísla las subtareas en contextos nuevos y devuelve resultados condensados.
- [Uso de herramientas](../uso-de-herramientas/): hace posible la recuperación justo a tiempo y produce los resultados grandes que necesitan limpieza.
- [Agente autónomo](../agente-autónomo/): los bucles largos son donde la presión sobre el contexto es peor.
- [Caché semántica](../caché-semántica/): se salta por completo las llamadas cuando existe una respuesta equivalente.

## Referencias y lecturas adicionales

- Anthropic, «Effective context engineering for AI agents», 2025. <https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents>
- Anthropic, «Context windows», documentación para desarrolladores de Claude. <https://platform.claude.com/docs/en/build-with-claude/context-windows>
- Anthropic, «Token counting», documentación para desarrolladores de Claude. <https://platform.claude.com/docs/en/build-with-claude/token-counting>
- Anthropic, «Prompt caching», documentación para desarrolladores de Claude. <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Nelson F. Liu, Kevin Lin, John Hewitt, Ashwin Paranjape, Michele Bevilacqua, Fabio Petroni y Percy Liang, «Lost in the Middle: How Language Models Use Long Contexts», Transactions of the Association for Computational Linguistics, 2024. <https://arxiv.org/abs/2307.03172>
- Charles Packer et al., «MemGPT: Towards LLMs as Operating Systems», arXiv, 2023. <https://arxiv.org/abs/2310.08560>
- Erik Schluntz y Barry Zhang, «Building effective agents», Anthropic, 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- OpenAI, tiktoken, un tokenizador de codificación por pares de bytes para los modelos de OpenAI. <https://github.com/openai/tiktoken>
- Wikipedia, «Large language model». <https://en.wikipedia.org/wiki/Large_language_model>
