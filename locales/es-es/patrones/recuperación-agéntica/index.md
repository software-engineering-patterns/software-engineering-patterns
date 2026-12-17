---
title: Recuperación agéntica
slug: recuperación-agéntica
category: ai-and-ml
kind: pattern
summary: Deja que un modelo de lenguaje conduzca él mismo la recuperación, decidiendo si buscar, qué fuentes y consultas usar, si los resultados bastan y cuándo volver a buscar.
aliases:
  - RAG agéntico
  - Recuperación iterativa
  - Recuperación activa
  - Agentic Retrieval
  - Agentic RAG
  - Iterative Retrieval
  - Active Retrieval
tags:
  - llm
  - retrieval
  - agents
  - search
related:
  - generación-aumentada-por-recuperación
  - agente-autónomo
  - react
  - uso-de-herramientas
  - reflexión-del-agente
  - enrutamiento-de-llm
  - gestión-de-la-ventana-de-contexto
---
# Recuperación agéntica

## Resumen

La recuperación agéntica pone a un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) a cargo del proceso de búsqueda. En lugar de una sola pasada fija de «calcula el embedding de la pregunta, trae los mejores pasajes, responde», el modelo divide la pregunta en subconsultas, elige en qué fuentes buscar, juzga si los resultados de verdad responden la pregunta y vuelve a buscar con mejores consultas cuando no lo hacen. Cambia latencia y coste extra por respuestas a preguntas que una sola búsqueda no puede resolver.

## También conocido como

RAG agéntico (Agentic RAG), recuperación iterativa (iterative retrieval), recuperación activa (active retrieval). Las variantes de investigación incluyen Self-RAG, Corrective RAG, FLARE e IRCoT, cada una una política distinta de cuándo y cómo recuperar.

## Intención

Responder preguntas complejas, de varias partes o redactadas de forma vaga a partir de corpus grandes o heterogéneos, dejando que el modelo planifique, critique y repita su propia recuperación hasta que tenga suficiente evidencia, dentro de un presupuesto.

## Problema

Una organización de ingeniería guarda notas de versión, informes de incidentes, postmortems y runbooks en tres sistemas distintos. Una ingeniera de guardia le pregunta al asistente interno: «La latencia p99 de checkout se duplicó después de la versión 3.14. ¿Ya había pasado esto antes, y qué lo arregló?»

Un pipeline clásico de [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/) calcula el embedding de toda esa frase y trae los seis mejores fragmentos. Obtiene las notas de la versión 3.14 y un runbook genérico sobre paneles de latencia. No obtiene el postmortem de hace ocho meses, porque ese documento nunca menciona «3.14»; habla de un cambio en el pool de conexiones del cliente de pagos que se entregó en la 3.6. Encontrarlo requiere dos saltos: primero aprender de las notas de la versión 3.14 que el cliente de pagos se actualizó otra vez, y después buscar en el historial de incidentes «pool de conexiones del cliente de pagos latencia». Un recuperador de una sola pasada no puede dar el segundo salto porque no sabe de él hasta que leyó el resultado del primero.

Peor aún, el pipeline responde de todos modos. Con seis fragmentos vagamente relacionados en el contexto, el modelo produce una respuesta segura y genérica sobre revisar los paneles y revertir.

## Contexto y fuerzas

- **Algunas preguntas son de varios saltos.** La consulta del paso dos depende de lo que encontró el paso uno.
- **Las preguntas se redactan distinto de los documentos.** Las personas usuarias preguntan por síntomas; los documentos describen causas.
- **El conocimiento está repartido entre fuentes** con distintas interfaces de búsqueda: un índice vectorial, un sistema de tickets, una búsqueda de código.
- **Los pasajes recuperados a menudo son irrelevantes.** El top-k siempre devuelve k resultados, sean buenos o no.
- **La mayoría de las preguntas son simples.** Pagar por un bucle iterativo en cada pregunta desperdicia dinero y tiempo.
- **Los presupuestos de latencia son reales.** Un chat de soporte puede esperar unos segundos; una caja de autocompletado no.

## Solución

Dale al modelo la recuperación como un conjunto de acciones, y envuélvela en un bucle con pasos de juicio explícitos:

1. **Decide si recuperar.** Algunas preguntas no necesitan ninguna búsqueda; Self-RAG entrena al modelo para tomar esta decisión de forma explícita.
2. **Planifica las consultas.** Descompón la pregunta en subpreguntas y escribe consultas dirigidas para cada una, eligiendo una fuente por consulta ([Enrutamiento de LLM](../enrutamiento-de-llm/) aplicado a índices).
3. **Recupera** de las fuentes elegidas, en paralelo donde las consultas son independientes.
4. **Califica la evidencia.** Haz que el modelo (o un clasificador más barato) juzgue cada pasaje como relevante o no, y juzgue si la evidencia reunida responde la pregunta.
5. **Itera o detente.** Si la evidencia es insuficiente, escribe consultas nuevas informadas por lo que se encontró y lo que falta. Detente cuando la evidencia baste o se agote el presupuesto.
6. **Responde a partir de la evidencia**, citando los pasajes, y di lo que no se pudo encontrar.

Los participantes son:

- **Planificador**: convierte la pregunta y la evidencia hasta el momento en el siguiente conjunto de consultas.
- **Recuperadores**: herramientas de búsqueda sobre cada fuente (vectorial, por palabras clave, estructurada).
- **Calificador**: filtra los pasajes y decide si la evidencia es suficiente. Corrective RAG (CRAG) usa aquí un evaluador ligero aparte.
- **Almacén de evidencia**: los pasajes relevantes y sin duplicados reunidos a lo largo de las rondas.
- **Generador**: escribe la respuesta final con citas a partir del almacén de evidencia.
- **Controlador**: el bucle, su presupuesto y su regla de parada.

Puedes construirlo de dos formas. Como un *flujo de trabajo controlado*, tu código fija las fases (planificar, recuperar, calificar, decidir) y el modelo rellena cada una; esto es predecible y fácil de evaluar. Como un *agente que usa herramientas*, expones herramientas de búsqueda a un [Agente autónomo](../agente-autónomo/) y lo dejas llamarlas libremente, por lo general en un bucle [ReAct](../react/); esto es más flexible y menos predecible. El ejemplo usa la forma controlada.

## Estructura

```mermaid
flowchart TD
    Q[Question] --> Plan[Plan sub-queries and sources]
    Plan --> Ret[Retrieve in parallel]
    Ret --> Grade[Grade passages, keep relevant]
    Grade --> Ev[(Evidence)]
    Ev --> Suff{Enough to answer?}
    Suff -->|no, budget left| Plan
    Suff -->|yes| Gen[Generate cited answer]
    Suff -->|no, budget spent| Partial[Answer with stated gaps]
```

Cada ronda devuelve a la planificación la evidencia reunida hasta el momento, así que las consultas posteriores pueden usar nombres, versiones y términos descubiertos antes. La verificación de suficiencia es el corazón del patrón: es lo que le permite al sistema dar un segundo salto cuando hace falta y detenerse después de uno cuando no.

## Ejemplo

Un bucle de recuperación agéntica controlado sobre tres fuentes de ingeniería. El modelo devuelve JSON estructurado para la planificación y la calificación; el código es dueño del bucle y del presupuesto.

```typescript
type Source = "release_notes" | "incidents" | "runbooks";

interface Passage { id: string; source: Source; title: string; url: string; text: string }
interface Retriever { search(query: string, k: number): Promise<Passage[]> }

interface Llm {
  json<T>(system: string, user: string, schemaHint: string): Promise<T>;
  text(system: string, user: string): Promise<string>;
}

interface Plan { queries: { source: Source; query: string }[] }
interface Grade { relevantIds: string[]; sufficient: boolean; missing: string }

export interface ResearchAnswer {
  answer: string;
  citations: Passage[];
  rounds: number;
  complete: boolean;
}

export class AgenticRetriever {
  constructor(
    private readonly llm: Llm,
    private readonly retrievers: Record<Source, Retriever>,
    private readonly maxRounds = 3,
    private readonly maxQueriesPerRound = 4,
  ) {}

  async ask(question: string): Promise<ResearchAnswer> {
    const evidence = new Map<string, Passage>();
    const tried = new Set<string>();
    let missing = "everything";
    let sufficient = false;
    let round = 0;

    while (round < this.maxRounds && !sufficient) {
      round++;
      const plan = await this.llm.json<Plan>(
        "You plan searches over an engineering knowledge base. Sources: release_notes (what shipped in each version), " +
          "incidents (incident reports and postmortems), runbooks (operational procedures). " +
          "Write short keyword-rich queries. Use names and versions found in the evidence. Do not repeat earlier queries.",
        `Question: ${question}\nStill missing: ${missing}\nEarlier queries: ${[...tried].join(" | ") || "none"}\n` +
          `Evidence so far:\n${this.render(evidence)}`,
        '{"queries":[{"source":"incidents","query":"..."}]}',
      );

      const fresh = plan.queries
        .filter((q) => !tried.has(`${q.source}:${q.query}`))
        .slice(0, this.maxQueriesPerRound);
      if (fresh.length === 0) break; // the planner has run out of ideas
      fresh.forEach((q) => tried.add(`${q.source}:${q.query}`));

      const results = (await Promise.all(fresh.map((q) => this.retrievers[q.source].search(q.query, 5)))).flat();
      const candidates = results.filter((p) => !evidence.has(p.id));

      const grade = await this.llm.json<Grade>(
        "You judge search results. Keep only passages that help answer the question. " +
          "Then decide whether the kept evidence plus earlier evidence is sufficient for a specific, sourced answer.",
        `Question: ${question}\nEarlier evidence:\n${this.render(evidence)}\nNew candidates:\n` +
          candidates.map((p) => `<${p.id}> ${p.title}\n${p.text.slice(0, 800)}`).join("\n\n"),
        '{"relevantIds":["..."],"sufficient":false,"missing":"what is still unknown"}',
      );

      const keep = new Set(grade.relevantIds);
      for (const p of candidates) if (keep.has(p.id)) evidence.set(p.id, p);
      sufficient = grade.sufficient && evidence.size > 0;
      missing = grade.missing;
    }

    const citations = [...evidence.values()];
    const answer = await this.llm.text(
      "Answer for an on-call engineer using only the evidence. Cite passages like <id>. " +
        (sufficient ? "" : "The evidence is incomplete: state clearly what you could not confirm."),
      `Question: ${question}\nEvidence:\n${this.render(evidence)}`,
    );
    return { answer, citations, rounds: round, complete: sufficient };
  }

  private render(evidence: Map<string, Passage>): string {
    if (evidence.size === 0) return "(none)";
    return [...evidence.values()].map((p) => `<${p.id}> [${p.source}] ${p.title}\n${p.text.slice(0, 1_200)}`).join("\n\n");
  }
}
```

Usándolo:

```typescript
declare const llm: Llm;
declare const releaseNotesIndex: Retriever;
declare const incidentIndex: Retriever;
declare const runbookIndex: Retriever;

const researcher = new AgenticRetriever(llm, {
  release_notes: releaseNotesIndex,
  incidents: incidentIndex,
  runbooks: runbookIndex,
});

const result = await researcher.ask("Checkout p99 latency doubled after release 3.14. Has this happened before, and what fixed it?");
console.log(`${result.complete ? "Answer" : "Partial answer"} after ${result.rounds} round(s):\n${result.answer}`);
result.citations.forEach((c) => console.log(`  <${c.id}> ${c.title} ${c.url}`));
```

En la ronda uno el planificador busca «3.14» en las notas de versión y «latencia de checkout» en los incidentes. El calificador se queda con las notas de la 3.14, que mencionan una actualización del cliente de pagos, e informa de que todavía falta el historial. En la ronda dos el planificador, que ahora sabe del cliente de pagos, busca en los incidentes «pool de conexiones del cliente de pagos latencia» y encuentra el postmortem antiguo. El calificador declara suficiente la evidencia y el bucle termina con una respuesta que cita ambos documentos.

## Cuándo usarlo

- Las preguntas a menudo necesitan más de un salto, donde las búsquedas posteriores dependen de lo que encontraron las anteriores.
- El conocimiento está repartido en varias fuentes con distintas interfaces de búsqueda, y la fuente correcta depende de la pregunta.
- Las personas usuarias preguntan con sus propias palabras (síntomas, objetivos) mientras los documentos usan otro vocabulario (causas, nombres internos).
- Una respuesta equivocada o genérica es lo bastante cara para justificar segundos y tokens extra, como en investigación, diagnóstico, debida diligencia y herramientas para analistas.
- Mediste el RAG clásico con preguntas reales y encontraste que sus fallos son fallos de recuperación, no de generación.

## Cuándo no usarlo

- La mayoría de las preguntas son consultas simples que una sola búsqueda responde. Usa [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/), y quizá envía solo las preguntas difíciles al camino agéntico.
- La latencia debe ser baja y predecible, como en el autocompletado al escribir, la voz o el chat de alto volumen.
- El corpus es lo bastante pequeño para ponerlo directamente en la ventana de contexto.
- No puedes evaluar la calidad de la recuperación. Sin un conjunto de prueba, no puedes saber si las rondas extra ayudan o solo cuestan dinero.
- La tarea es en realidad un flujo de trabajo de acciones, no una pregunta de investigación. Usa un [Agente autónomo](../agente-autónomo/) general con la búsqueda entre sus herramientas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Responde preguntas de varios saltos que la recuperación de una sola pasada no ve | Varias llamadas al modelo por pregunta: más latencia y coste |
| Filtra los pasajes irrelevantes en lugar de dárselos al generador | El calificador puede rechazar por error evidencia buena o aceptar evidencia mala |
| Puede decir «no pude encontrar X» a partir de una verificación de suficiencia explícita | El comportamiento varía entre ejecuciones; es más difícil de probar |
| Enruta cada subconsulta a la fuente más adecuada | Más piezas móviles: planificador, calificador, presupuestos y reglas de parada que ajustar |
| Adapta las consultas al vocabulario del corpus a medida que lo aprende | Puede dar vueltas con preguntas sin respuesta si no hay un presupuesto firme |

La tensión central es la exhaustividad contra el coste. Cada ronda extra puede encontrar el pasaje que hace correcta la respuesta, y cada una añade segundos y llamadas al modelo, encuentre algo o no. El juicio de suficiencia decide dónde caes: un calificador estricto produce más rondas y mejores respuestas, uno indulgente se detiene antes. Ajústalo con un conjunto de preguntas etiquetado, pon un tope firme a las rondas y considera un enrutador que envíe las preguntas simples por el camino de una sola pasada.

## Notas de implementación

- **Enruta por dificultad.** Un clasificador barato o la primera llamada de planificación pueden decidir que una pregunta necesita una sola búsqueda; sáltate el bucle para esas.
- **Usa modelos más baratos para calificar.** Calificar la relevancia es una tarea de clasificación acotada. Un modelo pequeño o un reordenador a menudo la hace bien por una fracción del coste.
- **Quita los duplicados de consultas y pasajes.** Lleva registro de lo que ya se intentó y de lo que ya está en la evidencia para que el bucle no pueda repetirse.
- **Devuelve a la planificación los términos descubiertos.** El segundo salto funciona porque el planificador ve la evidencia. Muéstrale títulos y fragmentos clave, no solo ids.
- **Acota el contexto.** La evidencia crece en cada ronda; trunca los pasajes y pon tope al almacén de evidencia (ver [Gestión de la ventana de contexto](../gestión-de-la-ventana-de-contexto/)).
- **Ejecuta en paralelo las consultas independientes.** Planificar por ronda, con recuperación paralela dentro de la ronda, mantiene la latencia cerca de rondas por una búsqueda, no de consultas por una búsqueda.
- **Registra cada ronda.** Guarda los planes, las consultas, los resultados y las calificaciones. La mayoría de los problemas de calidad aparecen como una mala consulta o una calificación equivocada en una ronda específica.
- **Evalúa por etapa.** Mide la calidad de la respuesta final, y también el recall de la recuperación por ronda y la precisión del calificador. Reutiliza el conjunto de prueba de tu sistema RAG.
- **Verifica las afirmaciones del generador.** Un paso de [Reflexión del agente](../reflexión-del-agente/) o de crítica después de la generación puede verificar que cada afirmación esté respaldada por evidencia citada, que es también lo que hacen los tokens de crítica de Self-RAG.

## Usos conocidos

- Self-RAG entrena un modelo para emitir tokens especiales de reflexión que deciden cuándo recuperar y si los pasajes recuperados y las afirmaciones generadas son relevantes y están respaldados.
- Corrective RAG añade un evaluador de recuperación que dispara una búsqueda web o una reescritura de la consulta cuando los documentos recuperados parecen pobres.
- FLARE recupera de forma activa durante la generación, lanzando una búsqueda nueva cada vez que la siguiente frase del modelo tiene tokens de baja confianza.
- Azure AI Search de Microsoft ofrece una funcionalidad de «agentic retrieval» en la que un modelo planifica subconsultas, las ejecuta en paralelo y fusiona los resultados.
- Las funcionalidades de «deep research» de varios proveedores de IA ejecutan bucles de búsqueda largos de varias rondas que producen informes con citas.

## Patrones relacionados

- [Generación aumentada por recuperación](../generación-aumentada-por-recuperación/): la línea base de una sola pasada; la recuperación agéntica la envuelve en un bucle con juicio.
- [Agente autónomo](../agente-autónomo/): el bucle general; la recuperación agéntica es un agente especializado en reunir evidencia.
- [ReAct](../react/): razonamiento y acciones de búsqueda intercalados, el escenario original de respuesta a preguntas de varios saltos.
- [Uso de herramientas](../uso-de-herramientas/): cómo se exponen las herramientas de búsqueda cuando se usa la forma agéntica.
- [Reflexión del agente](../reflexión-del-agente/): crítica de borradores; el calificador de este patrón es la reflexión aplicada a la evidencia.
- [Enrutamiento de LLM](../enrutamiento-de-llm/): elegir una fuente por subconsulta, o elegir entre el camino de una sola pasada y el agéntico.
- [Gestión de la ventana de contexto](../gestión-de-la-ventana-de-contexto/): mantener la evidencia acumulada dentro del presupuesto.

## Referencias y lecturas adicionales

- Akari Asai, Zeqiu Wu, Yizhong Wang, Avirup Sil y Hannaneh Hajishirzi, «Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection», ICLR 2024. <https://arxiv.org/abs/2310.11511>
- Shi-Qi Yan, Jia-Chen Gu, Yun Zhu y Zhen-Hua Ling, «Corrective Retrieval Augmented Generation», 2024. <https://arxiv.org/abs/2401.15884>
- Zhengbao Jiang y colegas, «Active Retrieval Augmented Generation» (FLARE), EMNLP 2023. <https://arxiv.org/abs/2305.06983>
- Harsh Trivedi, Niranjan Balasubramanian, Tushar Khot y Ashish Sabharwal, «Interleaving Retrieval with Chain-of-Thought Reasoning for Knowledge-Intensive Multi-Step Questions» (IRCoT), ACL 2023. <https://arxiv.org/abs/2212.10509>
- Ofir Press y colegas, «Measuring and Narrowing the Compositionality Gap in Language Models» (Self-Ask), Findings of EMNLP 2023. <https://arxiv.org/abs/2210.03350>
- Shunyu Yao y colegas, «ReAct: Synergizing Reasoning and Acting in Language Models», ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Microsoft, «Agentic retrieval in Azure AI Search», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/search/agentic-retrieval-overview>
- Patrick Lewis y colegas, «Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks», NeurIPS 2020. <https://arxiv.org/abs/2005.11401>
