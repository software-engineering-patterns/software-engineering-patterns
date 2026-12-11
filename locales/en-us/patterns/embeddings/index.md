---
title: Embeddings
slug: embeddings
category: ai-and-ml
kind: pattern
summary: Represent high-cardinality or unstructured inputs such as words, products, or users as dense, low-dimensional vectors learned so that similar items end up close together.
aliases:
  - Embedding
  - Dense Representation
  - Vector Embeddings
tags:
  - machine-learning
  - feature-engineering
  - representation-learning
  - vector-search
related:
  - hashed-feature
  - feature-cross
  - transfer-learning
  - feature-store
  - transform-ml
  - semantic-caching
  - retrieval-augmented-generation
  - agent-memory
---

# Embeddings

## Summary

An embedding maps an input with many possible values (a word, a product id, a user, an image, a sentence) to a short vector of real numbers. The mapping is learned, so inputs that behave similarly for the task end up near each other in the vector space. Models get a compact, information-rich input instead of a huge sparse one, and applications get a way to measure similarity between things that have no natural numeric form.

## Also known as

Embedding, Dense Representation, Vector Embeddings. In natural language processing the classic case is a [word embedding](https://en.wikipedia.org/wiki/Word_embedding).

## Intent

Turn categorical, textual, or other unstructured data into dense numeric features that preserve the relationships that matter for a task, so that models can generalize across similar inputs and so that similarity can be computed directly.

## Problem

You are building a demand forecasting model for an online grocery store with 60,000 products. Product id is obviously a key input. The textbook way to feed a categorical value to a model is [one-hot encoding](https://en.wikipedia.org/wiki/One-hot): a vector with 60,000 positions, all zero except one. This has three problems.

First, it is huge and sparse, so the first layer of the model needs 60,000 weights per unit, most of which are trained on very few examples. Second, it says nothing about relationships. Oat milk and almond milk are as different from each other as oat milk and charcoal briquettes: every pair of one-hot vectors is equally far apart. The model cannot borrow what it learned about almond milk when it sees oat milk. Third, a new product launched yesterday has no position at all.

The product team also wants a "customers also considered" widget and a search box that understands that "dairy-free milk" should match oat milk. Exact string matching cannot do that either. Both problems need the same thing: a representation in which meaning is geometry.

## Context and forces

- **Cardinality is high.** Ids, words, and postal codes can have thousands to millions of values.
- **Data per value is uneven.** A few values are common; most are rare, and rare values need to borrow strength from similar ones.
- **Similarity is the useful signal.** Downstream tasks (recommendation, search, clustering, deduplication) need a distance that reflects meaning.
- **Dimensions cost.** Wider vectors capture more nuance but take more memory, compute, and training data.
- **Learned representations are opaque.** Individual dimensions rarely mean anything a person can name, which complicates debugging and explanation.
- **Vectors are tied to the model that made them.** Retraining or changing the embedding model produces a new, incompatible space.

## Solution

Replace the sparse input with a lookup into an embedding table: a matrix with one row of D numbers (often 8 to 1,024) per vocabulary entry. During training, the table's values are learned along with the rest of the model, so rows move until items that affect the prediction in similar ways sit close together. A useful rule of thumb from practitioners is to start with a dimension around the fourth root of the number of categories and tune from there.

Embeddings come in two broad flavors:

- **Task-trained embeddings** are learned as the first layer of your own model, for example a product embedding inside the demand forecaster. They capture whatever is useful for that task.
- **Pretrained embeddings** come from a model trained on a large general corpus, such as word2vec for words or a sentence embedding model for text. You reuse them as features or for similarity search, which is a form of [Transfer Learning](../transfer-learning/).

The participants are:

- **Vocabulary**: maps raw values to row indexes, with a reserved row for out-of-vocabulary (OOV) values.
- **Embedding table**: the learned matrix, stored with the model and versioned with it.
- **Encoder**: for unstructured inputs such as text or images, a network that produces the vector directly instead of looking up a row.
- **Consumer**: the downstream model layer, or a similarity search over stored vectors using a measure such as [cosine similarity](https://en.wikipedia.org/wiki/Cosine_similarity).
- **Vector store**: for search use cases, an index that supports [nearest neighbor search](https://en.wikipedia.org/wiki/Nearest_neighbor_search) over many vectors.

The key difference from [Hashed Feature](../hashed-feature/) is that a hash bucket is fixed and arbitrary, so colliding values share a bucket by accident, while an embedding is learned, so values share structure because they behave alike. The two combine well: hash first to bound the vocabulary, then embed the buckets.

## Structure

```mermaid
flowchart LR
    A["Raw value: 'oat-milk-1l'"] --> B[Vocabulary lookup]
    B -- index 4182 --> C[Embedding table<br/>60,001 x 32]
    B -- unknown --> O[OOV row 0]
    O --> C
    C --> D["Dense vector [0.12, -0.53, ...]"]
    D --> E[Downstream model layers]
    D --> F[Vector store for similarity search]
```

A raw categorical value goes through the vocabulary to a row index, unknown values go to a shared OOV row, and the row becomes a dense vector. That vector feeds the rest of the model during training and serving. The same vectors, exported after training, can populate a vector store for similarity queries. For text and images, the vocabulary and table are replaced by an encoder model, but the output is the same kind of vector.

## Example

The first part shows serving-time use of a task-trained product embedding exported from training: a vocabulary, a table, an OOV row, and mean pooling for a multi-valued feature (the products in a shopping cart).

```typescript
export interface ExportedEmbedding {
  modelVersion: string;
  dimension: number;
  vocabulary: string[];   // index i + 1 maps to vocabulary[i]; row 0 is OOV
  weights: number[][];    // (vocabulary.length + 1) x dimension
}

export class EmbeddingTable {
  private readonly index = new Map<string, number>();
  private readonly rows: Float32Array[];

  constructor(private readonly exported: ExportedEmbedding) {
    if (exported.weights.length !== exported.vocabulary.length + 1) {
      throw new Error("weights must have one row per vocabulary entry plus an OOV row");
    }
    exported.vocabulary.forEach((value, i) => this.index.set(value, i + 1));
    this.rows = exported.weights.map((row) => Float32Array.from(row));
  }

  get version(): string {
    return this.exported.modelVersion;
  }

  lookup(value: string): Float32Array {
    return this.rows[this.index.get(value) ?? 0];
  }

  meanOf(values: readonly string[]): Float32Array {
    const out = new Float32Array(this.exported.dimension);
    if (values.length === 0) return out;
    for (const v of values) {
      const row = this.lookup(v);
      for (let d = 0; d < out.length; d++) out[d] += row[d] / values.length;
    }
    return out;
  }
}
```

The second part uses pretrained text embeddings for "similar products" and semantic search. Every stored vector records which model produced it, because vectors from different models live in different spaces and must never be compared.

```typescript
export interface SentenceEncoder {
  readonly modelId: string;
  encode(texts: string[]): Promise<Float32Array[]>;
}

function normalize(v: Float32Array): Float32Array {
  const norm = Math.hypot(...v);
  return norm === 0 ? v : v.map((x) => x / norm);
}

function dot(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

interface Product { sku: string; name: string; description: string }

export class ProductVectorIndex {
  private readonly vectors = new Map<string, Float32Array>();

  constructor(private readonly encoder: SentenceEncoder) {}

  async indexProducts(products: Product[], batchSize = 64): Promise<void> {
    for (let i = 0; i < products.length; i += batchSize) {
      const batch = products.slice(i, i + batchSize);
      const encoded = await this.encoder.encode(batch.map((p) => `${p.name}. ${p.description}`));
      batch.forEach((p, j) => this.vectors.set(p.sku, normalize(encoded[j])));
    }
  }

  async search(query: string, k = 10, excludeSku?: string): Promise<{ sku: string; score: number }[]> {
    const [q] = await this.encoder.encode([query]);
    return this.rank(normalize(q), k, excludeSku);
  }

  similarTo(sku: string, k = 10): { sku: string; score: number }[] {
    const v = this.vectors.get(sku);
    return v ? this.rank(v, k, sku) : [];
  }

  private rank(q: Float32Array, k: number, excludeSku?: string) {
    return [...this.vectors]
      .filter(([sku]) => sku !== excludeSku)
      .map(([sku, v]) => ({ sku, score: dot(q, v) })) // cosine, since both are unit length
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }
}
```

Usage ties the two together: the cart embedding becomes a feature for the forecaster, and the text index powers search.

```typescript
declare function loadExport(path: string): Promise<ExportedEmbedding>;
declare const sentenceEncoder: SentenceEncoder;
declare const catalog: Product[];

const productEmbeddings = new EmbeddingTable(await loadExport("models/demand-v7/product_embedding.json"));
const cartFeature = productEmbeddings.meanOf(["oat-milk-1l", "granola-500g", "new-sku-launched-today"]);
console.log(productEmbeddings.version, cartFeature.length); // new SKU silently used the OOV row

const productIndex = new ProductVectorIndex(sentenceEncoder);
await productIndex.indexProducts(catalog);
const hits = await productIndex.search("dairy-free milk for coffee", 5);
console.log(hits.map((h) => `${h.sku} ${h.score.toFixed(3)}`).join(", "));
```

In production the index would live in a vector database, keyed by SKU and encoder model id, and both parts would read their tables from a model registry so that serving uses exactly the version training produced.

## When to use

- Categorical features with high cardinality (product ids, user ids, postal codes, merchant ids) where one-hot encoding is too large or too sparse.
- Inputs whose values are related in ways that should help generalization, such as similar products, nearby locations, or related words.
- Text, images, or audio that need to become numeric features.
- Similarity-based features: recommendations, semantic search, deduplication, clustering, [Retrieval-Augmented Generation](../retrieval-augmented-generation/), and [Semantic Caching](../semantic-caching/).
- Reusing knowledge from a large pretrained model when your own labeled data is limited.

## When to not use

- Low-cardinality categories (a handful of payment methods or weekdays). One-hot encoding is simpler, exact, and easy to explain.
- When you need interpretable features for regulatory or audit reasons, for example credit decisions that must be explained feature by feature.
- When you have too little data to learn a good task-specific table and no suitable pretrained model exists.
- When exact matching is what users want, such as looking up an order number or SKU. Use an index, not a vector space.
- When the vocabulary churns so fast that most values are unseen at serving time. Consider a [Hashed Feature](../hashed-feature/) or features derived from attributes instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Compact representation of huge vocabularies | Dimensions are opaque and hard to explain |
| Similar items share statistical strength | Needs enough data, or a good pretrained model |
| Enables similarity search and clustering directly | Vectors are tied to one model version; changing it means re-embedding everything |
| Reusable across tasks and teams | Unseen values fall into an OOV row unless handled |
| Works for text, images, and other unstructured inputs | Can encode and amplify biases present in training data |

The central tension is expressiveness against control. An embedding captures relationships you never specified, which is why it generalizes, and also why it can surprise you: two items may end up close for reasons that have nothing to do with your intent, and bias in the training data becomes geometry. Keep embeddings evaluated on the task (offline metrics plus spot checks of nearest neighbors), and keep a simpler, explainable path for decisions that need one.

## Implementation notes

- **Version vectors with their model.** Store the encoder or model id next to every vector. Mixing spaces gives plausible-looking, meaningless similarities.
- **Re-embed on change.** Changing the encoder means recomputing the whole store. Plan the backfill, or run old and new indexes side by side during migration.
- **Normalize for cosine.** Normalizing to unit length lets you use a dot product and makes scores comparable.
- **Handle unknown values.** Reserve an OOV row, or hash unknown values into a few buckets so new items get something better than a single shared vector.
- **Share embeddings through a store.** Precomputed user and item embeddings are common entries in a [Feature Store](../feature-store/).
- **Inspect neighbors.** For a sample of items, look at the nearest neighbors. Nonsense neighbors reveal bad training data or leakage faster than aggregate metrics.
- **Combine with crosses.** Embedding a [Feature Cross](../feature-cross/) (for example, store by hour of day) can capture interactions compactly.
- **Use approximate search at scale.** Brute-force search is fine for tens of thousands of vectors; beyond that use an approximate nearest neighbor index.

## Known uses

- word2vec, from Mikolov and colleagues at Google, learned word vectors whose geometry captured analogies and popularized embeddings in industry.
- YouTube's recommender, described by Covington, Adams, and Sargin, learns user and video embeddings for candidate generation.
- Sentence-BERT and similar sentence embedding models power semantic search and retrieval for LLM applications.
- TensorFlow and PyTorch provide embedding layers (`tf.keras.layers.Embedding` and `torch.nn.Embedding`) as basic building blocks.

## Related patterns

- [Hashed Feature](../hashed-feature/): bounds vocabulary size with fixed, arbitrary buckets; embeddings learn which values belong together.
- [Feature Cross](../feature-cross/): creates combined categories that are often embedded.
- [Transfer Learning](../transfer-learning/): pretrained embeddings are the most common form of reuse.
- [Transform](../transform-ml/): keeps the vocabulary and preprocessing identical between training and serving.
- [Feature Store](../feature-store/): stores and serves precomputed embeddings.
- [Semantic Caching](../semantic-caching/): uses text embeddings to match equivalent requests.
- [Retrieval-Augmented Generation](../retrieval-augmented-generation/): uses embeddings to find relevant documents for a prompt.
- [Agent Memory](../agent-memory/): uses embeddings to retrieve relevant memories.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, chapter 2, "Data Representation Design Patterns". <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Tomas Mikolov, Kai Chen, Greg Corrado, and Jeffrey Dean, "Efficient Estimation of Word Representations in Vector Space", arXiv, 2013. <https://arxiv.org/abs/1301.3781>
- Paul Covington, Jay Adams, and Emre Sargin, "Deep Neural Networks for YouTube Recommendations", Proceedings of the 10th ACM Conference on Recommender Systems (RecSys), 2016. <https://doi.org/10.1145/2959100.2959190>
- Nils Reimers and Iryna Gurevych, "Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks", EMNLP-IJCNLP 2019. <https://arxiv.org/abs/1908.10084>
- Google, "Embeddings", Machine Learning Crash Course. <https://developers.google.com/machine-learning/crash-course/embeddings>
- Wikipedia, "Embedding (machine learning)". <https://en.wikipedia.org/wiki/Embedding_(machine_learning)>
- Wikipedia, "Word embedding". <https://en.wikipedia.org/wiki/Word_embedding>
