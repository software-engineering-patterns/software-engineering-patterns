---
title: Semantic Caching
slug: semantic-caching
category: ai-and-ml
kind: pattern
summary: Reuse a stored model response when a new request means the same thing as an earlier one, judged by embedding similarity rather than exact text.
aliases:
  - Similarity Cache
  - LLM Response Cache
tags:
  - llm
  - caching
  - embeddings
  - cost-optimization
  - latency
related:
  - cache-aside
  - memoization
  - embeddings
  - retrieval-augmented-generation
  - llm-routing
  - guardrails
  - context-window-management
---

# Semantic Caching

## Summary

A semantic cache sits in front of a large language model and stores each answer together with an embedding of the request that produced it. When a new request arrives, the cache looks for a stored request whose embedding is close enough, and if it finds one, returns the stored answer without calling the model. Paraphrases such as "How do I reset my password?" and "I forgot my password, what now?" become cache hits, which an exact-match cache would never manage.

## Also known as

Similarity Cache, LLM Response Cache. Some vendors call it a "semantic layer cache" or "prompt cache", but the latter name is better kept for provider-side prefix caching, which is a different mechanism described below.

## Intent

Cut the cost and latency of [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) calls for workloads where many requests ask the same thing in different words, while keeping the rate of wrong answers served from the cache low enough to be acceptable.

## Problem

Picture a customer support assistant for an online store. It answers about 200,000 questions a day. Each answer takes two to four seconds and costs a fraction of a cent in model fees, which adds up to real money at that volume. When you look at the logs, a large share of the traffic is the same few hundred questions: where is my order, how do I return an item, do you ship to Canada, how do I change my delivery address.

You try a normal cache keyed on the request text. The hit rate is close to zero. Users never type the same sentence twice: "do u ship to canada", "Do you deliver to Canada?", and "Can I order from Toronto?" are three different keys. Lowercasing and stripping punctuation helps a little, but it cannot recognize that "deliver" and "ship" mean the same thing here, or that Toronto implies Canada.

What you want is a cache whose key is the *meaning* of the request. That is exactly what an embedding gives you: a vector where similar meanings sit close together. The difficulty is that "close together" is a matter of degree, so the cache can now be wrong in a way an exact-match cache never is. "How do I cancel my order?" and "How do I cancel my subscription?" are very close in embedding space and need very different answers.

## Context and forces

- **Model calls are slow and metered.** Seconds of latency and per-token billing make every avoided call valuable.
- **Natural language has no canonical form.** Exact-match keys almost never repeat, so traditional caches miss.
- **Similarity is not equivalence.** Two requests can be near neighbors and still need different answers, so every hit carries some risk of being wrong.
- **Answers can depend on hidden context.** The same question from two users, or under two versions of the system prompt, may need different answers. A cache that ignores that context leaks data or serves stale behavior.
- **Answers go stale.** Prices, policies, and stock levels change; a cached answer is a snapshot.
- **The cache itself costs something.** Every lookup needs an embedding call and a vector search, which adds latency to every miss.

## Solution

Treat the cache as a [nearest neighbor search](https://en.wikipedia.org/wiki/Nearest_neighbor_search) problem. For each request, compute an embedding, search the stored entries in the same scope for the most similar one, and serve its answer only if the similarity clears a threshold. On a miss, call the model, then store the request embedding and the answer for next time.

The participants are:

- **Client**: the application code that would otherwise call the model directly.
- **Embedder**: turns request text into a vector (see [Embeddings](../embeddings/)). Usually a small, cheap embedding model, not the generation model.
- **Vector index**: stores entries and returns the nearest neighbors by a similarity measure, most often [cosine similarity](https://en.wikipedia.org/wiki/Cosine_similarity). In production this is a [vector database](https://en.wikipedia.org/wiki/Vector_database) or a vector extension to an existing store.
- **Scope key**: the context that must match exactly before similarity is even considered, such as tenant, locale, model version, and system prompt version.
- **Similarity policy**: the threshold, plus any extra checks (exact-match fast path, entity checks, a verifier) that decide whether a candidate counts as a hit.
- **Admission and eviction policy**: which answers are allowed into the cache, and when they expire.
- **Model client**: the real LLM call, used on misses.

The shape is the same as [Cache-Aside](../cache-aside/): look in the cache, fall back to the source, populate the cache. The difference is the lookup. Cache-Aside asks "is this key present?" and gets a certain answer. A semantic cache asks "is anything close enough?" and gets a probabilistic one, so you must tune and monitor it like a classifier.

## Structure

```mermaid
flowchart TD
    A[Client request] --> B[Normalize text and build scope key]
    B --> C{Exact match in scope?}
    C -- yes --> H[Return cached answer]
    C -- no --> D[Embed request]
    D --> E[Search vector index within scope]
    E --> F{Best similarity >= threshold<br/>and not expired?}
    F -- yes --> H
    F -- no --> G[Call LLM]
    G --> I{Answer cacheable?}
    I -- yes --> J[Store embedding, answer, expiry]
    I -- no --> K[Return answer]
    J --> K
```

A request first gets a scope key and a normalized form. An exact-match lookup on the normalized text is nearly free and catches literal repeats. If that misses, the request is embedded and compared against entries in the same scope only. A candidate above the threshold that has not expired is a hit. Otherwise the model answers, and an admission check decides whether that answer may be reused for other people before it is stored.

## Example

The cache below uses an in-memory index to stay self-contained; in production you would swap `InMemoryVectorIndex` for a vector database behind the same interface.

```typescript
export interface Embedder {
  embed(text: string): Promise<Float32Array>;
}

export interface CacheEntry {
  id: string;
  scope: string;
  normalized: string;
  vector: Float32Array;
  answer: string;
  expiresAt: number;
}

export interface VectorIndex {
  findExact(scope: string, normalized: string): Promise<CacheEntry | undefined>;
  nearest(scope: string, vector: Float32Array): Promise<{ entry: CacheEntry; score: number } | undefined>;
  upsert(entry: CacheEntry): Promise<void>;
}

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

export class InMemoryVectorIndex implements VectorIndex {
  private readonly entries = new Map<string, CacheEntry[]>();

  async findExact(scope: string, normalized: string) {
    return this.entries.get(scope)?.find((e) => e.normalized === normalized);
  }

  async nearest(scope: string, vector: Float32Array) {
    let best: { entry: CacheEntry; score: number } | undefined;
    for (const entry of this.entries.get(scope) ?? []) {
      const score = cosine(vector, entry.vector);
      if (!best || score > best.score) best = { entry, score };
    }
    return best;
  }

  async upsert(entry: CacheEntry) {
    const list = this.entries.get(entry.scope) ?? [];
    this.entries.set(entry.scope, [...list.filter((e) => e.id !== entry.id), entry]);
  }
}

export interface SemanticCacheOptions {
  threshold: number; // e.g. 0.92 for cosine similarity
  ttlMs: number;
  now?: () => number;
}

export type CacheOutcome = "exact-hit" | "semantic-hit" | "miss";

export class SemanticCache {
  private readonly now: () => number;

  constructor(
    private readonly embedder: Embedder,
    private readonly index: VectorIndex,
    private readonly options: SemanticCacheOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  static normalize(text: string): string {
    return text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
  }

  async getOrCompute(
    scope: string,
    question: string,
    compute: () => Promise<{ answer: string; cacheable: boolean }>,
  ): Promise<{ answer: string; outcome: CacheOutcome; score?: number }> {
    const normalized = SemanticCache.normalize(question);
    const fresh = (e: CacheEntry) => e.expiresAt > this.now();

    const exact = await this.index.findExact(scope, normalized);
    if (exact && fresh(exact)) return { answer: exact.answer, outcome: "exact-hit", score: 1 };

    const vector = await this.embedder.embed(normalized);
    const candidate = await this.index.nearest(scope, vector);
    if (candidate && candidate.score >= this.options.threshold && fresh(candidate.entry)) {
      return { answer: candidate.entry.answer, outcome: "semantic-hit", score: candidate.score };
    }

    const { answer, cacheable } = await compute();
    if (cacheable) {
      await this.index.upsert({
        id: crypto.randomUUID(),
        scope,
        normalized,
        vector,
        answer,
        expiresAt: this.now() + this.options.ttlMs,
      });
    }
    return { answer, outcome: "miss", score: candidate?.score };
  }
}
```

Here is the cache in a support assistant. The scope includes everything that changes the right answer: locale, the model, and the version of the system prompt. Answers that mention the user's own order are not cacheable, because they would leak to the next person who asks a similar question.

```typescript
interface SupportRequest {
  locale: "en-US" | "fr-CA";
  question: string;
  customerId: string;
}

declare const embedder: Embedder;
declare function askModel(req: SupportRequest): Promise<{ text: string; usedCustomerData: boolean }>;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

const MODEL = "support-model-2026-10";
const PROMPT_VERSION = "support-prompt-v14";

const faqCache = new SemanticCache(embedder, new InMemoryVectorIndex(), {
  threshold: 0.93,
  ttlMs: 24 * 60 * 60 * 1000,
});

export async function answerSupportQuestion(req: SupportRequest): Promise<string> {
  const scope = [req.locale, MODEL, PROMPT_VERSION].join("|");

  const result = await faqCache.getOrCompute(scope, req.question, async () => {
    const reply = await askModel(req);
    return { answer: reply.text, cacheable: !reply.usedCustomerData };
  });

  metrics.increment("support.cache", { outcome: result.outcome });
  return result.answer;
}
```

Three choices carry most of the safety. The threshold is high, because a false hit is worse than a miss. The scope string means a prompt change silently starts a fresh cache instead of serving answers written under old instructions. And the admission check keeps personal answers out entirely.

## When to use

- A high-volume assistant or search feature where a few hundred intents account for most traffic (support FAQs, internal help desks, product questions).
- Answers depend on the question and shared knowledge, not on who is asking.
- A slightly imperfect but sensible answer is acceptable, or a hit can be shown with a "similar question" label.
- Model cost or latency is a real constraint, and you can measure the hit rate and false-hit rate.
- You already compute embeddings for other reasons, such as [Retrieval-Augmented Generation](../retrieval-augmented-generation/), so the extra lookup is cheap.

## When to not use

- Answers depend on per-user data, live state, or tool calls (order status, account balances, inventory). Cache the retrieved facts instead, or not at all.
- Small wording differences change the answer: legal, medical, or financial questions where "can I" and "can't I" must never collide.
- Traffic is mostly unique, such as open-ended creative writing or long multi-turn conversations, so hits will be rare and every miss pays for an embedding.
- You need deterministic, auditable behavior for each request. Use an exact-match cache or [Memoization](../memoization/) on a canonical input instead.
- Your goal is to reuse a long, fixed prompt prefix. Provider-side prompt caching does that with no correctness risk.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Large cost and latency savings on repetitive traffic | A hit can be confidently wrong, which an exact cache never is |
| Catches paraphrases that exact keys miss | Threshold tuning needs labeled data and ongoing monitoring |
| Reduces load on rate-limited model APIs | Every miss now pays for an embedding and a vector search |
| Gives consistent answers to the same intent | Risk of leaking one user's answer to another if scope or admission is wrong |
| Works with any model provider | Cached answers go stale when facts, prompts, or models change |

The central tension is hit rate against correctness. Lower the threshold and the cache serves more requests, and more of them wrongly. Raise it and the cache becomes safe and nearly useless. Settle it with data: sample pairs of near-threshold requests, label whether the cached answer was acceptable, and pick the threshold that keeps the false-hit rate under a budget you agreed with the product owner. Then keep sampling, because traffic drifts.

## Implementation notes

- **Scope before similarity.** Partition the index by everything that changes the correct answer: tenant, locale, model, system prompt version, and retrieval corpus version. Never rely on the embedding to separate them.
- **Normalize first, embed second.** A cheap exact-match lookup on normalized text catches literal repeats without an embedding call.
- **Watch for negation and entities.** Embeddings blur "cancel order" and "cancel subscription". Some teams add an entity or keyword check on top of similarity, or ask a small model to confirm that the cached question and the new one are equivalent before serving the hit.
- **Admit carefully.** Do not cache answers produced from personal data, tool results, or failed [Guardrails](../guardrails/) checks. Cache only answers you would be happy to show any user in the scope.
- **Expire on change.** Use a time-to-live, and also bump a version in the scope key when the knowledge base or prompt changes.
- **Measure four numbers.** Hit rate, false-hit rate (from sampled human or [LLM-as-a-Judge](../llm-as-a-judge/) review), added latency on misses, and money saved.
- **Index choice matters at scale.** Brute-force search is fine for thousands of entries; beyond that use an approximate index such as [Hierarchical Navigable Small World](https://en.wikipedia.org/wiki/Hierarchical_navigable_small_world) (HNSW) graphs.
- **Not the same as prompt caching.** Provider prompt caching stores the model's internal state for an identical prompt prefix and still runs generation. It is exact, safe, and saves on input tokens. A semantic cache skips the model call entirely and returns a stored output. They combine well.
- **Combine with routing.** A semantic cache is often the first stage before [LLM Routing](../llm-routing/): cached answers first, a small model next, a large model last.

## Known uses

- GPTCache, an open-source semantic cache from Zilliz, described in Fu Bang's 2023 paper, with pluggable embedders, vector stores, and similarity evaluators.
- Azure Cosmos DB documents a semantic cache pattern for LLM applications using its vector search.
- RedisVL, the Redis vector library for Python, ships a semantic cache for LLM responses.
- LangChain offers semantic cache integrations backed by several vector stores, including Redis.

## Related patterns

- [Cache-Aside](../cache-aside/): the same look-aside flow with exact keys; a semantic cache replaces the key lookup with a similarity search.
- [Memoization](../memoization/): caches pure function results by exact arguments; correct by construction, unlike a semantic cache.
- [Embeddings](../embeddings/): provide the vectors the cache compares.
- [Retrieval-Augmented Generation](../retrieval-augmented-generation/): uses the same embedding and vector search machinery to find documents, rather than finished answers.
- [LLM Routing](../llm-routing/): decides which model handles a miss; the cache is often the cheapest route.
- [Guardrails](../guardrails/): checks that run before an answer is admitted to the cache and before a hit is served.
- [Context Window Management](../context-window-management/): reduces the cost of each call that does reach the model.

## References and further reading

- Fu Bang, "GPTCache: An Open-Source Semantic Cache for LLM Applications Enabling Faster Answers and Cost Savings", Proceedings of the 3rd Workshop for Natural Language Processing Open Source Software (NLP-OSS 2023), Association for Computational Linguistics, 2023. <https://aclanthology.org/2023.nlposs-1.24/>
- GPTCache project repository, Zilliz. <https://github.com/zilliztech/GPTCache>
- Microsoft, "Semantic cache for large language models", Azure Cosmos DB documentation. <https://learn.microsoft.com/en-us/azure/cosmos-db/gen-ai/semantic-cache>
- Anthropic, "Prompt caching", Claude developer documentation. <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Yu. A. Malkov and D. A. Yashunin, "Efficient and Robust Approximate Nearest Neighbor Search Using Hierarchical Navigable Small World Graphs", IEEE Transactions on Pattern Analysis and Machine Intelligence, 2020. <https://arxiv.org/abs/1603.09320>
- Nils Reimers and Iryna Gurevych, "Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks", EMNLP-IJCNLP 2019. <https://arxiv.org/abs/1908.10084>
- Wikipedia, "Cache (computing)". <https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia, "Vector database". <https://en.wikipedia.org/wiki/Vector_database>
