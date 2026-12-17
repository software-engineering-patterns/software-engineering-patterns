---
title: Orquestador-trabajadores
slug: orquestador-trabajadores
category: ai-and-ml
kind: pattern
summary: Un LLM central divide una tarea en subtareas en tiempo de ejecución, delega cada una a una llamada a un LLM trabajador y sintetiza los resultados de los trabajadores en una sola respuesta.
aliases:
  - Orquestador-trabajador
  - Planificador-ejecutor
  - Agente líder y subagentes
  - Orchestrator-Workers
  - Orchestrator-Worker
  - Planner-Executor
  - Lead Agent and Subagents
tags:
  - llm
  - workflows
  - multi-agent
  - planning
  - parallelism
related:
  - seccionamiento-y-votación
  - encadenamiento-de-prompts
  - agente-autónomo
  - llm-aumentado
  - orquestación
  - dispersión-recolección
  - gestor-de-procesos
  - evaluador-optimizador
---
# Orquestador-trabajadores

## Resumen

En el patrón orquestador-trabajadores, una llamada a un modelo de lenguaje (el orquestador) lee la tarea, decide qué subtareas necesita y le entrega cada una a una llamada trabajadora con su propio prompt y contexto específicos. Los trabajadores por lo general se ejecutan en paralelo, y el orquestador, o un paso de síntesis aparte, combina sus salidas. El rasgo que lo define es que las subtareas no se conocen de antemano: el modelo las planifica para cada entrada.

## También conocido como

Orquestador-trabajador (Orchestrator-Worker), planificador-ejecutor (Planner-Executor), agente líder y subagentes (Lead Agent and Subagents, en sistemas de varios agentes), orquestación magentic (Magentic orchestration, el nombre de Microsoft para una variante con varios agentes dirigida por un gestor).

## Intención

Gestionar tareas complejas cuya descomposición depende de la entrada, dejando que un modelo planifique el desglose mientras cada unidad de trabajo se mantiene pequeña, centrada y verificable, y ejecutando de forma concurrente las unidades independientes.

## Problema

Un equipo de compras pide un informe de debida diligencia antes de firmar con un proveedor nuevo: «Evalúa a Lakeside Fasteners como proveedor de tornillos de acero inoxidable para nuestra planta de México». Para un proveedor, el informe necesita la salud financiera, la revisión de sanciones, las certificaciones de calidad y la logística hacia Monterrey. Para otro, un proveedor de software, necesita protección de datos, historial de disponibilidad y términos del contrato. Para un tercero, la pregunta es acotada y necesita solo dos verificaciones.

Podrías escribir un pipeline fijo de [Encadenamiento de prompts](../encadenamiento-de-prompts/) o un conjunto fijo de secciones paralelas, pero el conjunto correcto de verificaciones cambia con cada solicitud. Programar a fuego el superconjunto desperdicia llamadas y produce informes inflados llenos de secciones irrelevantes. Un solo prompt grande al que se le pide «haz toda la investigación relevante» se queda sin contexto a la mitad, entrelaza hilos a medio terminar y cubre cada uno de forma superficial.

Necesitas algo que pueda mirar la solicitud, decidir qué trabajo implica y después hacer ese trabajo a fondo, pieza por pieza.

## Contexto y fuerzas

- **La descomposición depende de la entrada.** No puedes listar las subtareas antes de ver la solicitud.
- **Cada subtarea se beneficia de la concentración.** Un trabajador con una sola pregunta y su propia ventana de contexto llega más hondo que una llamada que hace malabares con todo.
- **Las subtareas a menudo son independientes.** Ejecutarlas de forma concurrente recorta el tiempo real.
- **Los planes pueden ser malos.** El orquestador puede inventar subtareas redundantes, solapadas o fuera de alcance, o demasiadas.
- **El coste se multiplica.** Cada trabajador es al menos una llamada más al modelo, a menudo con herramientas y recuperación.
- **La síntesis pierde detalle.** Fusionar muchos informes de trabajadores en una sola respuesta arriesga perder o distorsionar hallazgos.

## Solución

Reparte la responsabilidad entre un modelo que planifica, muchos modelos que trabajan y código que hace cumplir los límites.

Los participantes son:

- **Orquestador**: una llamada a un LLM que recibe la tarea y devuelve un plan, una lista de subtareas con objetivos claros, formato de salida esperado y límites. La salida estructurada hace que el plan sea legible por máquina.
- **Validador del plan**: código que verifica el plan antes de que algo se ejecute. Pone un tope al número de subtareas, quita los duplicados, rechaza herramientas o alcances que los trabajadores no pueden usar y recurre a un plan predeterminado si la salida del orquestador no sirve.
- **Trabajadores**: llamadas a LLM independientes, por lo general instancias de [LLM aumentado](../llm-aumentado/) con herramientas de búsqueda o de acceso a datos. Cada una recibe solo la descripción de su subtarea y el contexto que necesita, no la conversación completa.
- **Sintetizador**: una llamada a un LLM (a menudo el orquestador de nuevo) que combina los resultados de los trabajadores en la salida final, señalando huecos y conflictos.
- **Ejecutor**: código que despacha a los trabajadores con concurrencia acotada, tiempos de espera y gestión de fallos.

En qué se distingue de sus vecinos en el catálogo:

- De [Seccionamiento y votación](../seccionamiento-y-votación/): ahí, tú escribes las secciones en código. Aquí, el modelo las escribe para cada solicitud.
- Del [Encadenamiento de prompts](../encadenamiento-de-prompts/): los pasos de una cadena son fijos y secuenciales; las subtareas del orquestador son dinámicas y por lo general paralelas.
- Del [Agente autónomo](../agente-autónomo/): un agente da vueltas de forma abierta, decidiendo cada acción siguiente a partir de la retroalimentación del entorno hasta que juzga que terminó. Orquestador-trabajadores es un flujo de trabajo acotado: planificar, ejecutar, sintetizar, quizá una ronda más, y detenerse. En la práctica, los trabajadores pueden ser agentes pequeños, y el orquestador puede ser el agente líder de un sistema más grande.
- De la [Orquestación](../orquestación/) de servicios y del [Gestor de procesos](../gestor-de-procesos/): esos coordinan servicios predefinidos mediante un flujo de trabajo conocido. La versión con LLM inventa el flujo de trabajo para cada solicitud.

## Estructura

```mermaid
sequenceDiagram
    participant C as Caller
    participant O as Orchestrator LLM
    participant V as Plan validator
    participant W1 as Worker 1
    participant W2 as Worker 2
    participant W3 as Worker 3
    participant S as Synthesizer LLM
    C->>O: task
    O-->>V: plan (subtasks as JSON)
    V->>V: cap, dedupe, check tools
    par run workers
        V->>W1: subtask 1
        V->>W2: subtask 2
        V->>W3: subtask 3
    end
    W1-->>S: report
    W2-->>S: report
    W3-->>S: report
    S-->>C: synthesized answer with gaps noted
```

El orquestador produce un plan, el código lo valida y lo recorta, los trabajadores se ejecutan de forma concurrente con un límite de concurrencia, y el sintetizador fusiona sus informes. Si el sintetizador informa de huecos importantes, el ejecutor puede permitir una ronda de seguimiento con subtareas dirigidas antes de rendirse.

## Ejemplo

Este constructor de informes pone un tope de seis subtareas al plan, ejecuta como mucho tres trabajadores a la vez y permite una sola ronda de seguimiento. Los trabajadores usan una herramienta de búsqueda mediante una interfaz al estilo de `AugmentedLlm`.

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; json?: boolean }): Promise<string>;
}

interface Worker {
  // An augmented LLM with access to search and company databases.
  run(objective: string, opts: { tools: string[]; maxToolCalls: number }): Promise<string>;
}

interface Subtask { id: string; objective: string; tools: string[] }
interface WorkerReport { subtask: Subtask; ok: boolean; text: string }
interface Synthesis { brief: string; gaps: string[] }

const ALLOWED_TOOLS = new Set(["web_search", "sanctions_db", "credit_reports", "certifications_db"]);
const MAX_SUBTASKS = 6;

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const lanes = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(lanes);
  return results;
}

export class DueDiligenceOrchestrator {
  constructor(private readonly model: ModelClient, private readonly worker: Worker) {}

  async plan(task: string, already: Subtask[] = [], gaps: string[] = []): Promise<Subtask[]> {
    const raw = await this.model.complete({
      system: [
        "You plan supplier due diligence research. Break the request into independent research subtasks.",
        `Each subtask needs an id, a one-paragraph objective with the expected output, and tools from: ${[...ALLOWED_TOOLS].join(", ")}.`,
        `Return at most ${MAX_SUBTASKS} subtasks as JSON {"subtasks": [...]}. Do not repeat completed work.`,
      ].join("\n"),
      prompt: JSON.stringify({ task, completed: already.map((s) => s.objective), gaps }),
      json: true,
    });
    return this.validate(raw, already);
  }

  private validate(raw: string, already: Subtask[]): Subtask[] {
    let candidates: Subtask[];
    try {
      candidates = (JSON.parse(raw) as { subtasks?: Subtask[] }).subtasks ?? [];
    } catch {
      candidates = [];
    }
    const seen = new Set(already.map((s) => s.objective.toLowerCase()));
    return candidates
      .filter((s) => typeof s.objective === "string" && s.objective.length > 20)
      .filter((s) => !seen.has(s.objective.toLowerCase()) && seen.add(s.objective.toLowerCase()))
      .map((s, i) => ({ id: s.id || `task-${i + 1}`, objective: s.objective, tools: (s.tools ?? []).filter((t) => ALLOWED_TOOLS.has(t)) }))
      .slice(0, MAX_SUBTASKS);
  }

  private async execute(subtasks: Subtask[]): Promise<WorkerReport[]> {
    return mapWithConcurrency(subtasks, 3, async (subtask) => {
      try {
        const text = await this.worker.run(subtask.objective, { tools: subtask.tools, maxToolCalls: 8 });
        return { subtask, ok: true, text };
      } catch (error) {
        return { subtask, ok: false, text: error instanceof Error ? error.message : String(error) };
      }
    });
  }

  private async synthesize(task: string, reports: WorkerReport[]): Promise<Synthesis> {
    const raw = await this.model.complete({
      system: [
        "Write a due diligence brief from the research reports. Cite which report supports each claim by subtask id.",
        "Flag conflicts between reports. Do not add facts that are not in the reports.",
        'Reply as JSON {"brief": string, "gaps": string[]} where gaps lists important unanswered questions.',
      ].join("\n"),
      prompt: JSON.stringify({ task, reports: reports.map((r) => ({ id: r.subtask.id, ok: r.ok, text: r.text })) }),
      json: true,
    });
    const parsed = JSON.parse(raw) as Partial<Synthesis>;
    return { brief: parsed.brief ?? "", gaps: Array.isArray(parsed.gaps) ? parsed.gaps : [] };
  }

  async run(task: string): Promise<Synthesis & { subtasks: number }> {
    const first = await this.plan(task);
    if (first.length === 0) throw new Error("Orchestrator produced no usable plan");

    let reports = await this.execute(first);
    let result = await this.synthesize(task, reports);

    if (result.gaps.length > 0) {
      const followUp = await this.plan(task, first, result.gaps); // one bounded extra round
      if (followUp.length > 0) {
        reports = [...reports, ...(await this.execute(followUp))];
        result = await this.synthesize(task, reports);
      }
    }
    return { ...result, subtasks: reports.length };
  }
}
```

Llamarlo es una sola línea; todo el comportamiento dinámico se queda dentro.

```typescript
declare const model: ModelClient;
declare const researchWorker: Worker;

const orchestrator = new DueDiligenceOrchestrator(model, researchWorker);
const { brief, gaps, subtasks } = await orchestrator.run(
  "Assess Lakeside Fasteners as a supplier of stainless bolts for our Monterrey plant.",
);
console.log(`${subtasks} subtasks; unresolved: ${gaps.join("; ") || "none"}`);
console.log(brief);
```

Tres detalles cargan con la mayor parte de la seguridad. El validador descarta las herramientas que los trabajadores no pueden usar, sin importar lo que pida el orquestador. El tope y la única ronda de seguimiento ponen un techo firme al coste. Y al sintetizador se le pide citar los ids de las subtareas, para que quien lea pueda rastrear cada afirmación hasta el informe de un trabajador.

## Cuándo usarlo

- Las subtareas dependen de la entrada y no se pueden enumerar en código (cambios de código que tocan un conjunto desconocido de archivos, preguntas de investigación de alcance variable).
- Cada subtarea necesita una atención profunda, sus propias herramientas o más contexto del que cabe en una llamada.
- Muchas subtareas son independientes y pueden ejecutarse en paralelo para recortar la latencia.
- La salida es una síntesis de varias investigaciones, como un informe, una revisión o un cambio en varios archivos.
- Quieres un comportamiento acotado y auditable en lugar de un bucle de agente abierto.

## Cuándo no usarlo

- Las subtareas son las mismas para cada entrada. Escríbelas y usa [Seccionamiento y votación](../seccionamiento-y-votación/) o [Encadenamiento de prompts](../encadenamiento-de-prompts/); te ahorras una llamada de planificación y quitas un modo de fallo.
- La tarea está fuertemente acoplada, con cada parte dependiendo de todas las demás. Los trabajadores aislados van a producir piezas que no encajan entre sí.
- La tarea necesita adaptarse continuamente a la retroalimentación de un entorno durante muchos pasos. Eso es un [Agente autónomo](../agente-autónomo/).
- Una sola llamada con un buen prompt ya la resuelve. Los sistemas de varias llamadas pueden usar varias veces los tokens de una sola llamada.
- No te puedes permitir, o todavía no puedes evaluar, la variabilidad que introducen los planes hechos por el modelo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Adapta la descomposición a cada entrada | La calidad del plan varía y es difícil de probar de forma exhaustiva |
| Los trabajadores reciben contextos limpios y centrados | El coste en tokens es varias veces el de una sola llamada |
| Las subtareas independientes se ejecutan en paralelo | La síntesis puede perder, difuminar o atribuir mal los detalles |
| El informe de cada trabajador es un artefacto intermedio rastreable | Las subtareas solapadas desperdician esfuerzo y producen contradicciones |
| Las rondas acotadas mantienen predecibles el coste y el tiempo de ejecución | Más piezas móviles: planificador, validador, trabajadores, sintetizador |

La tensión central está entre la flexibilidad y el control. Dejar que un modelo decida el trabajo es lo que hace que el patrón gestione entradas variadas, y también lo que lo hace caro e impredecible. Deja la planificación con el modelo y los límites en el código: pon tope a las subtareas y las rondas, restringe las herramientas, exige planes estructurados y registra cada plan para que puedas ver lo que el orquestador de verdad hace con el tráfico real. El informe de Anthropic sobre su sistema de investigación con varios agentes describe orquestadores tempranos que lanzaban demasiados subagentes para preguntas simples; unas pautas de esfuerzo explícitas en el prompt fueron parte de la corrección.

## Notas de implementación

- **Escribe descripciones detalladas de las subtareas.** Los objetivos vagos («investiga al proveedor») llevan a que los trabajadores se dupliquen entre sí. Pídele al orquestador el objetivo, la salida esperada y los límites de cada subtarea.
- **Ajusta el esfuerzo a la tarea.** Dile al orquestador cuántas subtareas son apropiadas para solicitudes simples, medianas y complejas.
- **Valida los planes en código.** Trata el plan como entrada no fiable: pon tope a la longitud, filtra las herramientas, quita duplicados y ten un plan predeterminado para la salida basura.
- **Aísla el contexto de los trabajadores.** Dale a cada trabajador su subtarea y solo el contexto que necesita. El contexto compartido invita a los trabajadores a desviarse al territorio de los demás.
- **Devuelve resultados condensados.** Los trabajadores deberían devolver hallazgos compactos, no transcripciones crudas, para que la síntesis quepa en el contexto.
- **Gestiona los fallos parciales.** Un trabajador fallido se convierte en un hueco señalado, no una omisión silenciosa.
- **Evalúa de punta a punta y por etapa.** Califica por separado los planes (cobertura, redundancia), los informes de los trabajadores (precisión) y las salidas finales; un bucle de [Evaluador-optimizador](../evaluador-optimizador/) sobre el paso de síntesis es una adición común.

## Usos conocidos

- «Building effective agents» de Anthropic cita productos de programación que hacen cambios complejos en varios archivos y tareas de búsqueda que reúnen y analizan información de varias fuentes.
- La funcionalidad Research de Anthropic usa un agente líder que planifica y lanza subagentes para buscar en paralelo, como se describe en «How we built our multi-agent research system» (2025).
- HuggingGPT usa un modelo de lenguaje para planificar tareas, seleccionar modelos especialistas de Hugging Face para cada una y resumir los resultados.
- La guía de orquestación de agentes de Microsoft documenta el patrón de orquestación magentic, en el que un agente gestor construye y adapta un libro de tareas (un plan en curso) para agentes especializados.

## Patrones relacionados

- [Seccionamiento y votación](../seccionamiento-y-votación/): subtareas paralelas fijas; úsalo cuando puedas escribir la división.
- [Encadenamiento de prompts](../encadenamiento-de-prompts/): pasos secuenciales fijos; un trabajador puede ser en sí una cadena.
- [Agente autónomo](../agente-autónomo/): el bucle abierto; orquestador-trabajadores es su primo acotado, en forma de flujo de trabajo.
- [LLM aumentado](../llm-aumentado/): el bloque de construcción de cada trabajador.
- [Evaluador-optimizador](../evaluador-optimizador/): a menudo envuelve el paso de síntesis para verificar la cobertura y la precisión.
- [Dispersión-recolección](../dispersión-recolección/): el patrón de mensajería para repartir en abanico y agregar, con destinatarios fijos en lugar de planificados.
- [Orquestación](../orquestación/): coordinación central de servicios mediante un flujo de trabajo predefinido.
- [Gestor de procesos](../gestor-de-procesos/): enruta mensajes por pasos que un componente central decide en tiempo de ejecución, el análogo clásico más cercano.

## Referencias y lecturas adicionales

- Erik Schluntz y Barry Zhang, «Building effective agents», Anthropic Engineering, diciembre de 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Jeremy Hadfield, Barry Zhang, Kenneth Lien, Florian Scholz, Jeremy Fox y Daniel Ford, «How we built our multi-agent research system», Anthropic Engineering, junio de 2025. <https://www.anthropic.com/engineering/built-multi-agent-research-system>
- Anthropic, repositorio claude-cookbooks en GitHub, directorio «patterns/agents», que incluye un ejemplo de orquestador-trabajadores. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Yongliang Shen et al., «HuggingGPT: Solving AI Tasks with ChatGPT and its Friends in Hugging Face», NeurIPS 2023. <https://arxiv.org/abs/2303.17580>
- Lei Wang et al., «Plan-and-Solve Prompting: Improving Zero-Shot Chain-of-Thought Reasoning by Large Language Models», ACL 2023. <https://arxiv.org/abs/2305.04091>
- Microsoft, «AI agent orchestration patterns», Azure Architecture Center. Trata la orquestación magentic y la concurrente. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. Ver «Process Manager» y «Scatter-Gather». <https://www.enterpriseintegrationpatterns.com/>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025.
