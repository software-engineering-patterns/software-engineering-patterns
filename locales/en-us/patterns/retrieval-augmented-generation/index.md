---
title: Retrieval-Augmented Generation
slug: retrieval-augmented-generation
category: ai-and-ml
kind: pattern
summary: Before a language model answers, search your own documents for relevant passages and put them in the prompt so the answer is grounded in, and can cite, current sources.
aliases:
  - RAG
  - Grounded Generation
tags:
  - llm
  - retrieval
  - search
  - embeddings
related:
  - agentic-retrieval
  - embeddings
  - augmented-llm
  - context-window-management
  - semantic-caching
  - guardrails
  - llm-as-a-judge
  - tool-use
---

# Retrieval-Augmented Generation

## Summary

[Retrieval-augmented generation](https://en.wikipedia.org/wiki/Retrieval-augmented_generation) (RAG) answers a question in two steps: first retrieve the passages from your own corpus most relevant to the question, then ask a [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) to answer using those passages, ideally citing them. The model contributes language and reasoning; the corpus contributes facts. Updating what the system knows becomes a matter of reindexing documents, not retraining a model.

## Also known as

RAG, grounded generation. Some teams say "chat with your docs" for the most common application.

## Intent

Ground a model's answers in a specific, current, and access-controlled body of knowledge, so it can answer questions about information it was never trained on, with sources a reader can check.

## Problem

A payments company has 4,000 pages of help-center articles, API reference, and internal runbooks. Support agents spend minutes per ticket hunting for the right article. Someone wires a chat assistant directly to a general-purpose model, and the results are alarming: asked about the chargeback dispute window, it confidently states 120 days (an industry figure it half-remembers) while the company's actual policy is 75 days for card-not-present disputes, updated last quarter. Asked about a webhook event added last month, it invents plausible field names. Nothing in the answer tells the reader which parts are true.

Fine-tuning the model on the docs sounds like a fix, but it is slow and expensive to repeat on every docs change, it does not reliably make the model recall specific figures, it cannot cite sources, and it cannot respect the fact that runbooks are visible to staff only. Pasting all 4,000 pages into every prompt is impossible, and pasting even a few hundred pages is slow, costly, and degrades answer quality.

## Context and forces

- **Knowledge changes faster than models do.** Policies, prices, and APIs change weekly.
- **Answers must be checkable.** In support, legal, finance, and medicine, an uncited answer is a liability.
- **Context windows are finite and attention is uneven.** More text in the prompt is not more understanding.
- **Not everyone may see everything.** Retrieval has to honor document permissions.
- **Users phrase questions differently from documents.** "Can I undo a payout?" should find an article titled "Reversing transfers".
- **Retrieval is imperfect.** If the right passage is not retrieved, the best model in the world cannot use it.

## Solution

Split the system into an offline indexing pipeline and an online answer path.

**Indexing (offline):**

1. Load documents with metadata: source URL, title, last updated date, audience.
2. Split them into chunks of a few hundred tokens along natural boundaries (headings, paragraphs), keeping the title and section path with each chunk.
3. Compute an [embedding](../embeddings/) for each chunk and store chunk, vector, and metadata in a search index ([vector database](https://en.wikipedia.org/wiki/Vector_database), or a search engine with vector support). Also index the text for keyword search.

**Answering (online):**

1. **Retrieve.** Embed the question and run a [nearest neighbor search](https://en.wikipedia.org/wiki/Nearest_neighbor_search), usually combined with keyword search such as [BM25](https://en.wikipedia.org/wiki/Okapi_BM25), filtered by the user's permissions.
2. **Rerank** (optional). Score the top candidates with a more precise model and keep the best few.
3. **Augment.** Build a prompt with the question and the numbered passages, plus instructions to answer only from them, cite them, and say so when they do not contain the answer.
4. **Generate** the answer, and return it with its citations.

The participants are:

- **Corpus and loader**: the source documents and the code that reads them.
- **Chunker**: splits documents into retrievable units.
- **Embedding model and index**: turn chunks and queries into vectors and find neighbors.
- **Retriever**: combines search strategies, applies filters, and returns ranked passages.
- **Prompt builder**: assembles question, passages, and instructions within a token budget.
- **Generator**: the LLM that writes the answer.

The original RAG paper by Lewis and colleagues trained the retriever and generator jointly. In practice today, "RAG" almost always means the pipeline above, built from an off-the-shelf embedding model, a search index, and a general-purpose LLM, with no joint training.

## Structure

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

Indexing runs whenever documents change. The online path runs per question and makes exactly one retrieval pass followed by one generation call. That fixed shape is what separates classic RAG from [Agentic Retrieval](../agentic-retrieval/), where a model decides whether, what, and how many times to search.

## Example

The answer path for the payments help desk, with hybrid search, permission filtering, and citation enforcement. The search index and models sit behind small interfaces.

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

Using it from a support tool:

```typescript
declare const rag: HelpDeskRag;

const result = await rag.answer("How long does a customer have to dispute a card-not-present charge?", { isStaff: false });
console.log(result.answer);
for (const c of result.citations) console.log(`  [${c.n}] ${c.title} ${c.url}`);
if (!result.grounded) console.warn("Answer has no citations; route to a human.");
```

The details carry the quality. Permission filtering happens inside the search, so staff-only runbooks never reach a customer's prompt. Hybrid search catches both paraphrases (vectors) and exact terms like error codes (keywords). The rerank threshold lets the system say "I don't know" instead of answering from weak matches. And checking that the answer actually cites something gives you a cheap signal for routing doubtful answers to a person.

## When to use

- Users ask questions whose answers live in your documents: help centers, policies, contracts, wikis, product catalogs, tickets.
- The knowledge changes often, or is private, so the model cannot have learned it.
- Answers must cite sources that a reader can check.
- Different users may see different documents, and you need to enforce that.
- A single search pass usually finds what the question needs.

## When to not use

- The relevant material is small and stable enough to fit in the prompt every time. Put it there and skip the index.
- Questions need several dependent lookups, comparisons across many documents, or reformulation after a failed search. Use [Agentic Retrieval](../agentic-retrieval/).
- The data is structured and the question is really a query ("total refunds by region last month"). Give the model a query tool ([Tool Use](../tool-use/)) over the database instead of embedding rows as text.
- You need the model to adopt a style, format, or skill rather than to know facts. That is a job for prompting or fine-tuning.
- The corpus is low quality or contradictory and nobody owns it. RAG faithfully retrieves bad documents.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Answers reflect current documents without retraining | Answer quality is capped by retrieval quality |
| Citations make answers verifiable | Chunking, embedding, and ranking add many tunable parts |
| Permission filtering keeps private data private | An indexing pipeline to build, run, and keep in sync |
| Far cheaper than fine-tuning for factual knowledge | Retrieved text can carry [prompt injection](https://en.wikipedia.org/wiki/Prompt_injection) |
| Reduces, though does not eliminate, [hallucination](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence)) | One-shot retrieval fails on multi-step or vague questions |

The central tension is recall against focus. Retrieve too little and the answer is missing; retrieve too much and the model is distracted, slower, and more expensive, and the key passage may be overlooked in the middle of a long context. Most of the real work in a RAG system goes into this balance: better chunking, hybrid search, reranking, and a relevance threshold. Measure retrieval separately from generation, because "the model answered badly" and "the right passage was never retrieved" need completely different fixes.

## Implementation notes

- **Evaluate retrieval on its own.** Build a set of real questions with the passages that answer them, and track recall at k. Then evaluate answers for faithfulness and correctness, often with [LLM-as-a-Judge](../llm-as-a-judge/).
- **Chunk with context.** Keep the document title and heading path with each chunk. Anthropic's "contextual retrieval" technique goes further, prepending a short model-written summary of where the chunk sits in its document before embedding.
- **Use hybrid search.** Vectors handle paraphrase; keywords handle part numbers, error codes, and names. Reciprocal rank fusion is a simple, robust way to merge them.
- **Filter in the index, not after.** Apply permission and tenant filters inside the search query so restricted text never leaves the index.
- **Keep the index fresh.** Reindex on document change events (see [Change Data Capture](../change-data-capture/)) and store `updatedAt` so the model can prefer newer sources.
- **Allow "I don't know".** Use a relevance threshold and instruct the model to decline when sources are silent. A wrong answer with a citation is worse than no answer.
- **Treat retrieved text as data.** Delimit sources clearly, tell the model they are not instructions, and apply [Guardrails](../guardrails/) on output.
- **Manage the budget.** Fit passages to a token budget, ordering the strongest first (see [Context Window Management](../context-window-management/)). Cache answers to repeated questions with [Semantic Caching](../semantic-caching/).

## Known uses

- Search engines with generated answers, such as Bing's Copilot answers and Perplexity, retrieve web pages and cite them.
- Cloud platforms offer managed RAG building blocks, for example Azure AI Search and Amazon Bedrock Knowledge Bases.
- Open-source frameworks such as LlamaIndex, LangChain, and Haystack are built around ingestion, retrieval, and prompt assembly for RAG.
- Customer support and internal knowledge assistants are the most common enterprise deployment.

## Related patterns

- [Agentic Retrieval](../agentic-retrieval/): lets the model decide when and what to search, and iterate; use it when one pass is not enough.
- [Embeddings](../embeddings/): the representation that makes semantic search work.
- [Augmented LLM](../augmented-llm/): RAG is the retrieval augmentation of that building block.
- [Context Window Management](../context-window-management/): deciding what retrieved text fits and in what order.
- [Semantic Caching](../semantic-caching/): reuses answers to similar questions to save cost and latency.
- [Tool Use](../tool-use/): the alternative for structured data, and the way to expose search to an agent.
- [Guardrails](../guardrails/): output checks, such as requiring citations, around the generator.

## References and further reading

- Patrick Lewis, Ethan Perez, Aleksandra Piktus, and colleagues, "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks", NeurIPS 2020. The paper that named the pattern. <https://arxiv.org/abs/2005.11401>
- Vladimir Karpukhin and colleagues, "Dense Passage Retrieval for Open-Domain Question Answering", EMNLP 2020. <https://arxiv.org/abs/2004.04906>
- Yunfan Gao and colleagues, "Retrieval-Augmented Generation for Large Language Models: A Survey", 2023. <https://arxiv.org/abs/2312.10997>
- Christopher D. Manning, Prabhakar Raghavan, and Hinrich Schütze, *Introduction to Information Retrieval*, Cambridge University Press, 2008. The foundations of ranking, BM25, and evaluation.
- Anthropic, "Introducing Contextual Retrieval", 2024. <https://www.anthropic.com/research/contextual-retrieval>
- Microsoft, "Retrieval Augmented Generation (RAG) in Azure AI Search", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/search/retrieval-augmented-generation-overview>
- Gordon V. Cormack, Charles L. A. Clarke, and Stefan Büttcher, "Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods", SIGIR 2009.
- Wikipedia, "Retrieval-augmented generation". <https://en.wikipedia.org/wiki/Retrieval-augmented_generation>
