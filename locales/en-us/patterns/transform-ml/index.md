---
title: Transform
slug: transform-ml
category: ai-and-ml
kind: pattern
summary: Keep the model's feature transformations as an explicit, versioned artifact that is fitted once on training data and applied identically during training and serving.
aliases:
  - Preprocessing Artifact
  - Transform Function
  - Fitted Preprocessing Pipeline
tags:
  - machine-learning
  - mlops
  - reproducibility
  - training-serving-skew
related:
  - feature-store
  - ml-pipeline
  - stateless-serving-function
  - feature-cross
  - hashed-feature
  - model-versioning
  - continued-model-evaluation
---

# Transform

## Summary

The Transform pattern separates the raw inputs a caller sends from the engineered features a model consumes, and captures the mapping between them as a first-class artifact. Statistics the mapping needs (means, vocabularies, bucket boundaries) are computed once from training data, saved with the model, and reused verbatim at prediction time. The model and its transform deploy as a unit, so the serving path cannot drift from the training path.

## Also known as

Preprocessing artifact, fitted preprocessing pipeline, or transform function. TensorFlow Extended (TFX) calls its implementation tf.Transform; BigQuery ML exposes it as the `TRANSFORM` clause of `CREATE MODEL`.

## Intent

Eliminate [training-serving skew](https://developers.google.com/machine-learning/guides/rules-of-ml) caused by preprocessing that differs between the place a model is trained and the place it is used, and make every model reproducible from its raw inputs.

## Problem

Your payments team trains a fraud model in Python. The training notebook does a dozen things to the raw transaction before the model sees it: it log-transforms the amount, standardizes it with the training set's mean and standard deviation, maps the merchant category code through a vocabulary of the 500 most common codes, buckets the customer's account age, and derives "hour of day in the customer's local time zone".

The model ships to a TypeScript service that scores transactions at checkout. A backend engineer reimplements the preprocessing by reading the notebook. Three months later, precision has fallen and nobody can say why. The investigation finds that the service computes the hour in UTC rather than local time, that the vocabulary was regenerated from last week's data and now maps codes to different indices, and that the standardization uses a mean that someone hard-coded from an earlier training run. Each bug is small. Together they mean the model sees inputs at serving time that look nothing like what it trained on.

This is [concept drift](https://en.wikipedia.org/wiki/Concept_drift)'s quieter cousin: the world did not change, your code did. Sculley and colleagues list it among the hidden technical debts of machine learning systems, and it is one of the most common causes of a model that is excellent offline and mediocre in production.

## Context and forces

- **Raw inputs are not features.** Callers send transactions, not z-scores. Someone has to bridge the two, every time.
- **Some transformations are stateful.** Standardization needs a mean; one-hot encoding needs a vocabulary; quantile bucketing needs boundaries. That state comes from the training data and must be frozen with the model.
- **Training and serving often run in different languages and environments.** A batch job in Python, a low-latency service in TypeScript or Go, a mobile app on a phone.
- **Models get retrained.** Each retrain may compute new statistics. Mixing the new model with the old statistics, or the reverse, is a silent failure.
- **Clients should stay simple.** If every caller must preprocess, every caller can get it wrong.
- **Some features need context the model does not have.** A customer's 30-day spend comes from a database, not from the request; that is a feature retrieval problem, not a transform.

## Solution

Split preprocessing into two phases and package the result.

1. **Analyze**: a full pass over the training data computes the state each transformation needs (statistics, vocabularies, boundaries). This runs once per training run.
2. **Transform**: a pure function maps one raw input plus that frozen state to the model's feature vector. The training pipeline runs it over every example; the serving path runs it over every request.

The frozen state and the transform logic are saved as an artifact, versioned together with the model weights, and loaded together at serving time. Callers send raw inputs; the model bundle does the rest.

Participants:

- **Raw input schema**: what callers send, validated at the boundary.
- **Analyzer**: computes transformation state from the training set.
- **Transform state**: the serialized output of the analyzer, immutable once written.
- **Transform function**: pure, deterministic, shared by training and serving.
- **Model bundle**: transform state, transform function version, and model weights, deployed as one unit.

## Structure

```mermaid
flowchart TB
  subgraph Training
    D[(raw training data)] --> A[analyze: compute stats, vocab, boundaries]
    A --> S[transform state v42]
    D --> T1[transform]
    S --> T1
    T1 --> TR[train model]
    TR --> W[weights v42]
  end
  S --> B[[model bundle v42]]
  W --> B
  subgraph Serving
    R[raw request] --> T2[transform]
    B --> T2
    T2 --> M[model v42]
    B --> M
    M --> O[prediction]
  end
```

The analyzer runs only during training. The same transform code runs in both subgraphs, reading the same state from the bundle. Because state and weights share a version, a deployment can never pair a model with someone else's statistics.

## Example

The fraud service below loads a bundle containing transform state and model weights. The analyzer and transform live in a shared package used by the training job (here also written in TypeScript for illustration) and the checkout service.

```typescript
type RawTransaction = {
  amountCents: number;
  merchantCategoryCode: string;
  accountOpenedAt: string; // ISO 8601
  occurredAt: string; // ISO 8601
  customerTimeZone: string; // IANA name, for example "America/Chicago"
};

type TransformState = {
  version: string;
  logAmountMean: number;
  logAmountStd: number;
  mccVocabulary: string[]; // index 0 is reserved for out-of-vocabulary
  accountAgeBoundariesDays: number[];
};

// Analyze phase: runs once, over the training set.
function analyze(rows: readonly RawTransaction[], version: string): TransformState {
  const logAmounts = rows.map((r) => Math.log1p(r.amountCents / 100));
  const mean = logAmounts.reduce((a, b) => a + b, 0) / logAmounts.length;
  const variance = logAmounts.reduce((a, b) => a + (b - mean) ** 2, 0) / logAmounts.length;

  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.merchantCategoryCode, (counts.get(r.merchantCategoryCode) ?? 0) + 1);
  const topCodes = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 500)
    .map(([code]) => code);

  return {
    version,
    logAmountMean: mean,
    logAmountStd: Math.sqrt(variance) || 1,
    mccVocabulary: ['<oov>', ...topCodes],
    accountAgeBoundariesDays: [7, 30, 90, 365, 1825],
  };
}

function localHour(isoInstant: string, timeZone: string): number {
  const formatted = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date(isoInstant));
  return Number(formatted);
}

// Transform phase: pure and deterministic, shared by training and serving.
function transform(raw: RawTransaction, state: TransformState): Float32Array {
  const z = (Math.log1p(raw.amountCents / 100) - state.logAmountMean) / state.logAmountStd;

  const mccIndex = Math.max(0, state.mccVocabulary.indexOf(raw.merchantCategoryCode));

  const ageDays = (Date.parse(raw.occurredAt) - Date.parse(raw.accountOpenedAt)) / 86_400_000;
  const ageBucket = state.accountAgeBoundariesDays.findIndex((b) => ageDays < b);

  const hour = localHour(raw.occurredAt, raw.customerTimeZone);
  const angle = (2 * Math.PI * hour) / 24;

  return Float32Array.from([
    z,
    mccIndex,
    ageBucket === -1 ? state.accountAgeBoundariesDays.length : ageBucket,
    Math.sin(angle),
    Math.cos(angle),
  ]);
}

// Serving: the bundle travels as one artifact.
type ModelBundle = {
  transform: TransformState;
  predict: (features: Float32Array) => number; // returns fraud probability
};

class FraudScorer {
  constructor(private readonly bundle: ModelBundle) {}

  score(raw: RawTransaction): { probability: number; modelVersion: string } {
    const features = transform(raw, this.bundle.transform);
    return {
      probability: this.bundle.predict(features),
      modelVersion: this.bundle.transform.version,
    };
  }
}

// Usage with a stand-in model; in production, predict wraps the trained weights.
const trainingRows: RawTransaction[] = [
  { amountCents: 4_250, merchantCategoryCode: '5411', accountOpenedAt: '2023-01-04T00:00:00Z', occurredAt: '2026-02-10T17:30:00Z', customerTimeZone: 'America/Chicago' },
  { amountCents: 129_900, merchantCategoryCode: '5732', accountOpenedAt: '2026-02-01T00:00:00Z', occurredAt: '2026-02-10T03:12:00Z', customerTimeZone: 'America/Chicago' },
];
const state = analyze(trainingRows, 'fraud-2026-02-14');
const scorer = new FraudScorer({
  transform: state,
  predict: (f) => 1 / (1 + Math.exp(-(0.8 * f[0] - 0.3 * f[2] - 2))),
});

console.log(scorer.score({
  amountCents: 89_000,
  merchantCategoryCode: '5732',
  accountOpenedAt: '2026-02-08T00:00:00Z',
  occurredAt: '2026-02-12T09:45:00Z',
  customerTimeZone: 'America/New_York',
}));
```

Notice what the checkout service does not contain: no means, no vocabularies, no time zone logic of its own. It loads one bundle and calls `score`. When the training team adds a feature, they change `transform`, retrain, and ship a new bundle; the service code is unchanged. In a polyglot shop, the same effect comes from exporting the transform into the model graph itself (tf.Transform, ONNX preprocessing operators) or from wrapping model and transform in a single serving container.

## When to use

- Any model whose inputs need preprocessing beyond "pass the raw number through", which in practice is nearly every model.
- Training and serving run in different codebases, languages, or teams.
- Preprocessing depends on statistics computed from training data, such as normalization, vocabularies, or quantile buckets.
- You retrain on a schedule and need each model to carry exactly the statistics it was trained with.
- Several clients (web, mobile, batch) call the same model and you want them to send raw inputs only.

## When to not use

- The feature depends on data outside the request, such as a customer's lifetime spend; that belongs in a [Feature Store](../feature-store/), and the transform consumes its output.
- The transformation is expensive and shared by many models (for example, a large text encoder); computing it once upstream and storing the result can be cheaper than embedding it in every model.
- A throwaway analysis where the model never leaves the notebook. Keep it simple until something depends on it.
- Pure data cleaning that applies to all consumers of a dataset, such as fixing malformed records. That belongs in the data pipeline, not in a model's private transform.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes a major source of training-serving skew | Transform code must run in the serving environment, which may constrain language or libraries |
| Model and preprocessing version together; rollbacks are atomic | Serving latency includes the transform's cost |
| Clients send raw data and stay simple | Analyze pass adds a full scan over training data |
| Reproducible: any model can be rebuilt from raw data | Heavy transforms duplicated across models waste compute |
| Makes the feature contract explicit and testable | Debugging needs tooling that shows raw input, features, and prediction together |

The central tension is between putting logic close to the model and sharing it widely. Binding the transform to the model gives you consistency and atomic versioning. Pushing transformations upstream into shared pipelines or a feature store gives you reuse and lower serving latency, at the cost of a second artifact whose version must match. A good rule: transformations that depend on the model's training data (statistics, vocabularies) go in the model's Transform; features that depend on the world (aggregates, lookups) go in a shared store.

## Implementation notes

- **Make the transform pure.** No clock reads, no randomness, no network calls. Pass the current time in the raw input if you need it.
- **Freeze ordering and tie-breaking.** Vocabulary order must be deterministic, as with the `localeCompare` tie-break above, or two analyses of the same data produce different indices.
- **Reserve an out-of-vocabulary slot.** Unknown categories at serving time are a certainty, not an edge case.
- **Golden tests.** Run the training-side transform over a fixed sample, store the outputs, and assert that the serving-side transform produces identical vectors. Run this in CI for every change to either side.
- **Log raw inputs and features.** Logging the computed features at serving lets [Continued Model Evaluation](../continued-model-evaluation/) compare serving distributions with training distributions and catch skew early.
- **Version state with the weights.** Store them in the same directory or registry entry; see [Model Versioning](../model-versioning/).
- **Variations.** Embed the transform in the model graph (Keras preprocessing layers, tf.Transform), use a fitted pipeline object (scikit-learn `Pipeline` with `ColumnTransformer`), or declare it in SQL (BigQuery ML `TRANSFORM`).

## Known uses

- TensorFlow Extended's tf.Transform splits preprocessing into analyze and transform phases and exports the result as part of the serving graph.
- BigQuery ML's `CREATE MODEL ... TRANSFORM` clause stores preprocessing with the model and reapplies it automatically at prediction time.
- scikit-learn's `Pipeline` and `ColumnTransformer` bundle fitted preprocessing with an estimator so that a single pickled object handles both.
- Keras preprocessing layers such as `Normalization` and `StringLookup` have an `adapt` method that computes state from data and saves it inside the model.

## Related patterns

- [Feature Store](../feature-store/): stores and serves features that depend on external data; complements Transform, which handles request-local preprocessing.
- [ML Pipeline](../ml-pipeline/): orchestrates the analyze, transform, and train steps and records their artifacts.
- [Stateless Serving Function](../stateless-serving-function/): the serving wrapper that accepts raw input and runs the bundled transform and model.
- [Feature Cross](../feature-cross/) and [Hashed Feature](../hashed-feature/): typical transformations whose exact definition must match between training and serving.
- [Model Versioning](../model-versioning/): treats the transform state and weights as one versioned unit.
- [Continued Model Evaluation](../continued-model-evaluation/): detects the skew that a missing or mismatched transform causes.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describes Transform among the reproducibility patterns. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley et al., "Hidden Technical Debt in Machine Learning Systems", Advances in Neural Information Processing Systems 28, 2015. <https://papers.nips.cc/paper/5656-hidden-technical-debt-in-machine-learning-systems>
- Martin Zinkevich, "Rules of Machine Learning: Best Practices for ML Engineering", Google for Developers. <https://developers.google.com/machine-learning/guides/rules-of-ml>
- TensorFlow, "Get started with TensorFlow Transform". <https://www.tensorflow.org/tfx/transform/get_started>
- scikit-learn documentation, "Pipelines and composite estimators". <https://scikit-learn.org/stable/modules/compose.html>
- Google Cloud, "Feature preprocessing with the TRANSFORM clause", BigQuery ML documentation. <https://cloud.google.com/bigquery/docs/bigqueryml-transform>
- Wikipedia, "Data preprocessing". <https://en.wikipedia.org/wiki/Data_preprocessing>
- Wikipedia, "Feature scaling". <https://en.wikipedia.org/wiki/Feature_scaling>
