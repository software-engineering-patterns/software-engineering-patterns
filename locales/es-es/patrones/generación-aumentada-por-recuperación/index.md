---
title: Generación aumentada por recuperación
slug: generación-aumentada-por-recuperación
category: ai-and-ml
kind: pattern
summary: Antes de que un modelo de lenguaje responda, busca en tus propios documentos los pasajes relevantes y ponlos en el prompt para que la respuesta se fundamente en fuentes actuales y pueda citarlas.
aliases:
  - RAG
  - Generación fundamentada
  - Retrieval-Augmented Generation
  - Grounded Generation
tags:
  - llm
  - retrieval
  - search
  - embeddings
related:
  - recuperación-agéntica
  - embeddings
  - llm-aumentado
  - gestión-de-la-ventana-de-contexto
  - caché-semántica
  - barandillas
  - llm-como-juez
  - uso-de-herramientas
---
# Generación aumentada por recuperación

## Resumen

La [generación aumentada por recuperación](https://en.wikipedia.org/wiki/Retrieval-augmented_generation) (RAG, por sus siglas en inglés) responde una pregunta en dos pasos: primero recupera de tu propio corpus los pasajes más relevantes para la pregunta, y después le pide a un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) que responda usando esos pasajes, idealmente citándolos. El modelo aporta el lenguaje y el razonamiento; el corpus aporta los hechos. Actualizar lo que sabe el sistema pasa a ser cuestión de reindexar documentos, no de reentrenar un modelo.

## También conocido como

RAG, generación fundamentada (grounded generation). Algunos equipos dicen «chatea con tus documentos» para la aplicación más común.

## Intención

Fundamentar las respuestas de un modelo en un cuerpo de conocimiento específico, actual y con control de acceso, para que pueda responder preguntas sobre información con la que nunca se entrenó, con fuentes que quien lee puede verificar.

## Problema

Una empresa de pagos tiene 4000 páginas de artículos del centro de ayuda, referencia de la API y runbooks internos. Los agentes de soporte pasan minutos por ticket buscando el artículo correcto. Alguien conecta un asistente de chat directamente a un modelo de propósito general, y los resultados son alarmantes: cuando se le pregunta por la ventana de disputa de contracargos, afirma con seguridad 120 días (una cifra de la industria que recuerda a medias) mientras que la política real de la empresa es de 75 días para disputas con tarjeta no presente, actualizada el trimestre pasado. Cuando se le pregunta por un evento de webhook añadido el mes pasado, inventa nombres de campos plausibles. Nada en la respuesta le dice a quien lee qué partes son ciertas.

Hacer ajuste fino del modelo con los documentos suena a solución, pero es lento y caro de repetir con cada cambio en los documentos, no hace de forma fiable que el modelo recuerde cifras específicas, no puede citar fuentes y no puede respetar el hecho de que los runbooks solo los puede ver el personal. Pegar las 4000 páginas en cada prompt es imposible, y pegar incluso unos cuantos cientos de páginas es lento, costoso y degrada la calidad de las respuestas.

## Contexto y fuerzas

- **El conocimiento cambia más rápido que los modelos.** Las políticas, los precios y las APIs cambian cada semana.
- **Las respuestas deben ser verificables.** En soporte, legal, finanzas y medicina, una respuesta sin citas es un riesgo.
- **Las ventanas de contexto son finitas y la atención es irregular.** Más texto en el prompt no es más comprensión.
- **No todos pueden ver todo.** La recuperación tiene que respetar los permisos de los documentos.
- **Las personas usuarias redactan las preguntas distinto de los documentos.** «¿Puedo deshacer un pago?» debería encontrar un artículo titulado «Revertir transferencias».
- **La recuperación es imperfecta.** Si el pasaje correcto no se recupera, ni el mejor modelo del mundo puede usarlo.

## Solución

Divide el sistema en un pipeline de indexación fuera de línea y un camino de respuesta en línea.

**Indexación (fuera de línea):**

1. Carga los documentos con metadatos: URL de origen, título, fecha de última actualización, audiencia.
2. Divídelos en fragmentos de unos cuantos cientos de tokens siguiendo fronteras naturales (encabezados, párrafos), conservando con cada fragmento el título y la ruta de secciones.
3. Calcula un [embedding](../embeddings/) para cada fragmento y guarda el fragmento, el vector y los metadatos en un índice de búsqueda ([base de datos vectorial](https://en.wikipedia.org/wiki/Vector_database), o un motor de búsqueda compatible con vectores). Indexa también el texto para la búsqueda por palabras clave.

**Respuesta (en línea):**

1. **Recupera.** Calcula el embedding de la pregunta y ejecuta una [búsqueda del vecino más cercano](https://en.wikipedia.org/wiki/Nearest_neighbor_search), por lo general combinada con búsqueda por palabras clave como [BM25](https://en.wikipedia.org/wiki/Okapi_BM25), filtrada por los permisos de la persona usuaria.
2. **Reordena** (opcional). Califica a los mejores candidatos con un modelo más preciso y quédate con los mejores pocos.
3. **Aumenta.** Monta un prompt con la pregunta y los pasajes numerados, más instrucciones de responder solo a partir de ellos, citarlos y decirlo cuando no contengan la respuesta.
4. **Genera** la respuesta, y devuélvela con sus citas.

Los participantes son:

- **Corpus y cargador**: los documentos fuente y el código que los lee.
- **Fragmentador**: divide los documentos en unidades recuperables.
- **Modelo de embeddings e índice**: convierten los fragmentos y las consultas en vectores y encuentran vecinos.
- **Recuperador**: combina estrategias de búsqueda, aplica filtros y devuelve pasajes ordenados.
- **Constructor del prompt**: monta la pregunta, los pasajes y las instrucciones dentro de un presupuesto de tokens.
- **Generador**: el LLM que escribe la respuesta.

El artículo original de RAG de Lewis y sus colegas entrenaba el recuperador y el generador de forma conjunta. En la práctica de hoy, «RAG» casi siempre significa el pipeline de arriba, construido con un modelo de embeddings listo para usar, un índice de búsqueda y un LLM de propósito general, sin entrenamiento conjunto.

## Estructura

```mermaid
flowchart LR
    subgraph Offline indexing
        D[Documents] --> C[Chunk + metadata]
        C --> E[Embed]
        E --> I[(Search index)]
    end
    subgraph Online answering
        Q[Question] --> R[Retrieve: vector + keyword, ACL filter]
        I --> R
        R --> RR[Rerank, keep top k]
        RR --> P[Build prompt with numbered sources]
        P --> G[LLM generates cited answer]
        G --> A[Answer + citations]
    end
```

La indexación se ejecuta cada vez que cambian los documentos. El camino en línea se ejecuta por pregunta y hace exactamente una pasada de recuperación seguida de una llamada de generación. Esa forma fija es lo que separa el RAG clásico de la [Recuperación agéntica](../recuperación-agéntica/), donde un modelo decide si buscar, qué buscar y cuántas veces.

## Ejemplo

El camino de respuesta para la mesa de ayuda de pagos, con búsqueda híbrida, filtrado por permisos y exigencia de citas. El índice de búsqueda y los modelos están detrás de interfaces pequeñas.

```typescript
interface Chunk {
  id: string;
  docTitle: string;
  sectionPath: string;
  url: string;
  updatedAt: string;
  audience: "public" | "staff";
  text: string;
}

interface SearchIndex {
  vectorSearch(vector: number[], k: number, filter: { audience: Chunk["audience"][] }): Promise<Chunk[]>;
  keywordSearch(query: string, k: number, filter: { audience: Chunk["audience"][] }): Promise<Chunk[]>;
}
interface Embedder { embed(text: string): Promise<number[]> }
interface Reranker { score(query: string, passages: string[]): Promise<number[]> }
interface Llm { generate(system: string, user: string): Promise<string> }

export interface GroundedAnswer {
  answer: string;
  citations: { n: number; title: string; url: string }[];
  grounded: boolean;
}

// Reciprocal rank fusion: merge ranked lists without comparing their raw scores.
function fuse(lists: Chunk[][], k = 60): Chunk[] {
  const scores = new Map<string, { chunk: Chunk; score: number }>();
  for (const list of lists) {
    list.forEach((chunk, rank) => {
      const entry = scores.get(chunk.id) ?? { chunk, score: 0 };
      entry.score += 1 / (k + rank + 1);
      scores.set(chunk.id, entry);
    });
  }
  return [...scores.values()].sort((a, b) => b.score - a.score).map((e) => e.chunk);
}

export class HelpDeskRag {
  constructor(
    private readonly index: SearchIndex,
    private readonly embedder: Embedder,
    private readonly reranker: Reranker,
    private readonly llm: Llm,
    private readonly minRerankScore = 0.3,
  ) {}

  async answer(question: string, user: { isStaff: boolean }): Promise<GroundedAnswer> {
    const audience: Chunk["audience"][] = user.isStaff ? ["public", "staff"] : ["public"];
    const vector = await this.embedder.embed(question);
    const [semantic, lexical] = await Promise.all([
      this.index.vectorSearch(vector, 30, { audience }),
      this.index.keywordSearch(question, 30, { audience }),
    ]);

    const candidates = fuse([semantic, lexical]).slice(0, 20);
    const scores = await this.reranker.score(question, candidates.map((c) => `${c.docTitle} > ${c.sectionPath}\n${c.text}`));
    const top = candidates
      .map((chunk, i) => ({ chunk, score: scores[i] ?? 0 }))
      .filter((c) => c.score >= this.minRerankScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((c) => c.chunk);

    if (top.length === 0) {
      return { answer: "I couldn't find this in our documentation. I've flagged it for a specialist.", citations: [], grounded: false };
    }

    const sources = top
      .map((c, i) => `[${i + 1}] ${c.docTitle} > ${c.sectionPath} (updated ${c.updatedAt})\n${c.text}`)
      .join("\n\n");
    const system =
      "You answer questions about our payments product for support staff and customers. " +
      "Use only the numbered sources. Cite each claim like [2]. " +
      "If the sources do not answer the question, say so plainly and do not guess. " +
      "If sources conflict, prefer the most recently updated one and mention the conflict.";
    const answer = await this.llm.generate(system, `Sources:\n${sources}\n\nQuestion: ${question}`);

    const cited = new Set([...answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
    const citations = top
      .map((c, i) => ({ n: i + 1, title: c.docTitle, url: c.url }))
      .filter((c) => cited.has(c.n));
    return { answer, citations, grounded: citations.length > 0 };
  }
}
```

Usándolo desde una herramienta de soporte:

```typescript
declare const rag: HelpDeskRag;

const result = await rag.answer("How long does a customer have to dispute a card-not-present charge?", { isStaff: false });
console.log(result.answer);
for (const c of result.citations) console.log(`  [${c.n}] ${c.title} ${c.url}`);
if (!result.grounded) console.warn("Answer has no citations; route to a human.");
```

Los detalles cargan con la calidad. El filtrado por permisos ocurre dentro de la búsqueda, así que los runbooks exclusivos del personal nunca llegan al prompt de un cliente. La búsqueda híbrida detecta tanto las paráfrasis (vectores) como los términos exactos como los códigos de error (palabras clave). El umbral de reordenamiento le permite al sistema decir «no sé» en lugar de responder a partir de coincidencias débiles. Y verificar que la respuesta de verdad cite algo te da una señal barata para enviar las respuestas dudosas a una persona.

## Cuándo usarlo

- Las personas usuarias hacen preguntas cuyas respuestas viven en tus documentos: centros de ayuda, políticas, contratos, wikis, catálogos de productos, tickets.
- El conocimiento cambia a menudo, o es privado, así que el modelo no pudo haberlo aprendido.
- Las respuestas deben citar fuentes que quien lee pueda verificar.
- Distintas personas usuarias pueden ver distintos documentos, y necesitas hacer cumplir eso.
- Una sola pasada de búsqueda por lo general encuentra lo que la pregunta necesita.

## Cuándo no usarlo

- El material relevante es lo bastante pequeño y estable para caber en el prompt cada vez. Ponlo ahí y sáltate el índice.
- Las preguntas necesitan varias consultas dependientes, comparaciones entre muchos documentos o reformular después de una búsqueda fallida. Usa [Recuperación agéntica](../recuperación-agéntica/).
- Los datos son estructurados y la pregunta es en realidad una consulta («total de reembolsos por región el mes pasado»). Dale al modelo una herramienta de consulta ([Uso de herramientas](../uso-de-herramientas/)) sobre la base de datos en lugar de convertir filas en embeddings como texto.
- Necesitas que el modelo adopte un estilo, un formato o una habilidad en lugar de saber hechos. Ese es trabajo del prompting o del ajuste fino.
- El corpus es de baja calidad o contradictorio y nadie es su dueño. El RAG recupera fielmente documentos malos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las respuestas reflejan los documentos actuales sin reentrenar | La calidad de las respuestas tiene como techo la calidad de la recuperación |
| Las citas hacen verificables las respuestas | La fragmentación, los embeddings y la ordenación añaden muchas piezas ajustables |
| El filtrado por permisos mantiene privados los datos privados | Un pipeline de indexación que construir, operar y mantener sincronizado |
| Mucho más barato que el ajuste fino para el conocimiento factual | El texto recuperado puede traer [inyección de prompts](https://en.wikipedia.org/wiki/Prompt_injection) |
| Reduce, aunque no elimina, la [alucinación](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence)) | La recuperación de una sola pasada falla con preguntas de varios pasos o vagas |

La tensión central es la exhaustividad contra la concentración. Recupera muy poco y falta la respuesta; recupera demasiado y el modelo se distrae, es más lento y más caro, y el pasaje clave puede pasarse por alto en medio de un contexto largo. La mayor parte del trabajo real en un sistema RAG va a este equilibrio: mejor fragmentación, búsqueda híbrida, reordenamiento y un umbral de relevancia. Mide la recuperación por separado de la generación, porque «el modelo respondió mal» y «el pasaje correcto nunca se recuperó» necesitan correcciones completamente distintas.

## Notas de implementación

- **Evalúa la recuperación por sí sola.** Construye un conjunto de preguntas reales con los pasajes que las responden, y haz un seguimiento del recall en k. Después evalúa las respuestas por fidelidad y corrección, a menudo con [LLM como juez](../llm-como-juez/).
- **Fragmenta con contexto.** Conserva con cada fragmento el título del documento y la ruta de encabezados. La técnica de «recuperación contextual» de Anthropic va más allá, anteponiendo un resumen corto escrito por el modelo de dónde se ubica el fragmento en su documento antes de calcular el embedding.
- **Usa búsqueda híbrida.** Los vectores gestionan las paráfrasis; las palabras clave gestionan los números de pieza, los códigos de error y los nombres. La fusión por rango recíproco es una forma simple y robusta de combinarlas.
- **Filtra en el índice, no después.** Aplica los filtros de permisos y de tenant dentro de la consulta de búsqueda para que el texto restringido nunca salga del índice.
- **Mantén fresco el índice.** Reindexa con los eventos de cambio de los documentos (ver [Captura de datos de cambios](../captura-de-datos-de-cambios/)) y guarda `updatedAt` para que el modelo pueda preferir las fuentes más nuevas.
- **Permite el «no sé».** Usa un umbral de relevancia e indícale al modelo que se abstenga cuando las fuentes no dicen nada. Una respuesta equivocada con cita es peor que no responder.
- **Trata el texto recuperado como datos.** Delimita claramente las fuentes, dile al modelo que no son instrucciones y aplica [Barandillas](../barandillas/) a la salida.
- **Gestiona el presupuesto.** Ajusta los pasajes a un presupuesto de tokens, ordenando primero los más fuertes (ver [Gestión de la ventana de contexto](../gestión-de-la-ventana-de-contexto/)). Guarda en caché las respuestas a preguntas repetidas con [Caché semántica](../caché-semántica/).

## Usos conocidos

- Los motores de búsqueda con respuestas generadas, como las respuestas de Copilot en Bing y Perplexity, recuperan páginas web y las citan.
- Las plataformas en la nube ofrecen bloques de construcción de RAG gestionados, por ejemplo Azure AI Search y Amazon Bedrock Knowledge Bases.
- Los frameworks de código abierto como LlamaIndex, LangChain y Haystack están construidos alrededor de la ingesta, la recuperación y el montaje de prompts para RAG.
- Los asistentes de soporte al cliente y de conocimiento interno son el despliegue empresarial más común.

## Patrones relacionados

- [Recuperación agéntica](../recuperación-agéntica/): deja que el modelo decida cuándo y qué buscar, e iterar; úsala cuando una pasada no basta.
- [Embeddings](../embeddings/): la representación que hace funcionar la búsqueda semántica.
- [LLM aumentado](../llm-aumentado/): el RAG es el aumento de recuperación de ese bloque de construcción.
- [Gestión de la ventana de contexto](../gestión-de-la-ventana-de-contexto/): decidir qué texto recuperado cabe y en qué orden.
- [Caché semántica](../caché-semántica/): reutiliza respuestas a preguntas parecidas para ahorrar coste y latencia.
- [Uso de herramientas](../uso-de-herramientas/): la alternativa para datos estructurados, y la forma de exponer la búsqueda a un agente.
- [Barandillas](../barandillas/): verificaciones de la salida, como exigir citas, alrededor del generador.

## Referencias y lecturas adicionales

- Patrick Lewis, Ethan Perez, Aleksandra Piktus y colegas, «Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks», NeurIPS 2020. El artículo que le dio nombre al patrón. <https://arxiv.org/abs/2005.11401>
- Vladimir Karpukhin y colegas, «Dense Passage Retrieval for Open-Domain Question Answering», EMNLP 2020. <https://arxiv.org/abs/2004.04906>
- Yunfan Gao y colegas, «Retrieval-Augmented Generation for Large Language Models: A Survey», 2023. <https://arxiv.org/abs/2312.10997>
- Christopher D. Manning, Prabhakar Raghavan y Hinrich Schütze, *Introduction to Information Retrieval*, Cambridge University Press, 2008. Los fundamentos de la ordenación, BM25 y la evaluación.
- Anthropic, «Introducing Contextual Retrieval», 2024. <https://www.anthropic.com/research/contextual-retrieval>
- Microsoft, «Retrieval Augmented Generation (RAG) in Azure AI Search», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/search/retrieval-augmented-generation-overview>
- Gordon V. Cormack, Charles L. A. Clarke y Stefan Büttcher, «Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods», SIGIR 2009.
- Wikipedia, «Retrieval-augmented generation». <https://en.wikipedia.org/wiki/Retrieval-augmented_generation>
