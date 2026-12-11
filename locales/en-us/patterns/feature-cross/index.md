---
title: Feature Cross
slug: feature-cross
category: ai-and-ml
kind: pattern
summary: Combine two or more categorical or bucketed features into one synthetic feature so that a simple model can learn how they interact.
aliases:
  - Feature Crossing
  - Crossed Feature
  - Interaction Feature
tags:
  - machine-learning
  - feature-engineering
  - data-representation
related:
  - hashed-feature
  - embeddings
  - transform-ml
  - feature-store
  - ml-pipeline
  - reframing
---

# Feature Cross

## Summary

A feature cross is a new input built by concatenating the values of two or more categorical (or bucketed numeric) features, such as `hour_of_day x day_of_week`. Each combination becomes its own category, so a model that can only add up per-feature weights gets a separate weight for "Friday at 6 p.m." instead of having to infer it from "Friday" and "6 p.m." separately. It is one of the oldest and cheapest ways to give a linear model the power to express interactions.

## Also known as

Feature crossing, crossed feature, interaction feature, or (in statistics) an interaction term between categorical variables.

## Intent

Let a model learn the joint effect of feature combinations explicitly, so that relationships which only exist when two conditions hold together become easy to represent, fast to learn, and cheap to serve.

## Problem

You run a grocery delivery service and predict how many orders each zone will receive in the next hour, so dispatch can schedule couriers. The first model is a [logistic regression](https://en.wikipedia.org/wiki/Logistic_regression) or a linear regressor with [one-hot](https://en.wikipedia.org/wiki/One-hot) inputs: hour of day, day of week, and pickup zone. It trains quickly, explains itself, and is wrong in exactly the places that matter.

The model learns that 6 p.m. is busy and that Sunday is busy, so it predicts that Sunday at 6 p.m. is very busy. In reality Sunday evenings are quiet because people cooked for the weekend, while weekday 6 p.m. is the peak. A linear model scores `w_hour + w_day`: it has no term that can say "this hour is busy, except on this day". The same problem shows up with zones: the university district is busy late at night during term and dead in August. No single per-feature weight can express that.

You could reach for a deep network or gradient-boosted trees, which can discover interactions on their own. Sometimes that is the right answer. But it costs training time, interpretability, and often data you do not have. And on very high-cardinality sparse inputs (millions of user or product IDs), linear and "wide" models are still standard because they train and serve cheaply.

## Context and forces

- **Linear models cannot represent interactions.** The decision boundary is a hyperplane in the input space. Patterns like XOR, or "busy only when both conditions hold", are invisible to it unless the inputs encode them.
- **Domain knowledge is cheap signal.** People on the operations team already know that time and day interact. Encoding that knowledge directly saves the model from having to discover it.
- **Cardinality multiplies.** Crossing 24 hours with 7 days yields 168 buckets; crossing 2,000 zones with 168 time buckets yields 336,000. Each bucket needs enough examples to learn a reliable weight.
- **Sparse combinations overfit.** A cross with few examples per bucket memorizes noise. You need regularization, bucketing, or hashing to keep it honest.
- **Serving must match training.** The cross has to be computed identically in both places, including the bucket boundaries and the hash function.

## Solution

Pick features whose interaction you believe matters. Turn any continuous ones into categories first by bucketing (for example, latitude into 0.01-degree bands, or price into deciles). Then form the cross: the string or tuple of all participating values, such as `"hour=18|dow=5"`. Treat that cross as a new categorical feature, one-hot encode it (or [hash](../hashed-feature/) it into a fixed number of buckets when the vocabulary is large or open-ended), and feed it to the model alongside the original features.

Keeping the original, uncrossed features matters. They give the model a fallback for rare combinations: when "zone 1417 at 3 a.m. on Tuesday" has three examples, the per-zone and per-hour weights still carry useful information, and [L1 or L2 regularization](https://en.wikipedia.org/wiki/Regularization_(mathematics)) keeps the cross weight small unless the data supports it.

Participants:

- **Source features**: the raw categorical or numeric inputs.
- **Bucketizer**: maps continuous values to discrete bins with fixed boundaries.
- **Crosser**: builds the combined key from two or more discrete values.
- **Encoder**: maps the key to a vector index, through a vocabulary or a hash.
- **Model**: usually linear, or the "wide" half of a wide-and-deep model, consuming the crossed indices with a learned weight per bucket.

## Structure

```mermaid
flowchart LR
  H[hour_of_day] --> X1[cross: hour x day]
  D[day_of_week] --> X1
  Z[zone_id] --> X2[cross: zone x time bucket]
  T[timestamp] --> B[bucketize into 4-hour bands] --> X2
  X1 --> E[hash into N buckets]
  X2 --> E
  H --> M[linear model]
  D --> M
  Z --> M
  E --> M
  M --> P[predicted orders]
```

Raw features flow to the model directly and also through crossers. Continuous inputs are bucketized before crossing. Each crossed key is encoded, here by hashing into a fixed-size index space, and the model learns one weight per index. At prediction time the same code computes the same keys.

## Example

The code below builds a small, framework-free feature encoder for the delivery-demand model. It produces sparse indices for a linear model and includes a cross of hour and weekday plus a cross of zone and a four-hour time band.

```typescript
type OrderContext = {
  zoneId: string;
  placedAt: Date;
  temperatureC: number;
};

type SparseVector = Map<number, number>;

// FNV-1a 32-bit: stable across runtimes, so training and serving agree.
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function bucketize(value: number, boundaries: readonly number[]): number {
  const index = boundaries.findIndex((b) => value < b);
  return index === -1 ? boundaries.length : index;
}

type FeatureSpec = {
  name: string;
  extract: (ctx: OrderContext) => string;
};

type CrossSpec = {
  name: string;
  parts: readonly FeatureSpec[];
};

class FeatureEncoder {
  constructor(
    private readonly features: readonly FeatureSpec[],
    private readonly crosses: readonly CrossSpec[],
    private readonly bucketCount: number,
  ) {}

  encode(ctx: OrderContext): SparseVector {
    const vector: SparseVector = new Map();
    const add = (key: string) => {
      const index = fnv1a(key) % this.bucketCount;
      vector.set(index, (vector.get(index) ?? 0) + 1);
    };

    for (const f of this.features) add(`${f.name}=${f.extract(ctx)}`);

    for (const cross of this.crosses) {
      const values = cross.parts.map((p) => `${p.name}=${p.extract(ctx)}`);
      add(`${cross.name}:${values.join('|')}`);
    }
    return vector;
  }
}

// Base features, all discrete.
const hour: FeatureSpec = { name: 'hour', extract: (c) => String(c.placedAt.getUTCHours()) };
const weekday: FeatureSpec = { name: 'dow', extract: (c) => String(c.placedAt.getUTCDay()) };
const zone: FeatureSpec = { name: 'zone', extract: (c) => c.zoneId };
const band: FeatureSpec = {
  name: 'band',
  extract: (c) => String(Math.floor(c.placedAt.getUTCHours() / 4)),
};
const temperature: FeatureSpec = {
  name: 'temp',
  extract: (c) => String(bucketize(c.temperatureC, [0, 10, 20, 30])),
};

const encoder = new FeatureEncoder(
  [hour, weekday, zone, temperature],
  [
    { name: 'hour_x_dow', parts: [hour, weekday] },
    { name: 'zone_x_band', parts: [zone, band] },
  ],
  1 << 18,
);

class LinearDemandModel {
  constructor(
    private readonly weights: Float32Array,
    private readonly bias: number,
  ) {}

  predictOrders(x: SparseVector): number {
    let logRate = this.bias;
    for (const [index, value] of x) logRate += this.weights[index] * value;
    return Math.exp(logRate); // Poisson-style regression on order counts
  }
}

// Usage: weights come from offline training that used the same encoder.
const weights = new Float32Array(1 << 18);
const model = new LinearDemandModel(weights, Math.log(12));

const friday6pm: OrderContext = {
  zoneId: 'zone-0417',
  placedAt: new Date('2026-03-13T18:05:00Z'),
  temperatureC: 14,
};
const features = encoder.encode(friday6pm);
console.log(features.size, 'active buckets');
console.log(model.predictOrders(features).toFixed(1), 'orders expected');
```

A few details are worth calling out. The hash is a fixed, documented function, not `String.prototype.hashCode` from some library that might change. The encoder is a single object shared by the training job and the serving path, which is the [Transform](../transform-ml/) pattern doing its job. The base features stay in the vector next to the crosses, so a rare combination still gets a sensible prediction from its parts.

## When to use

- You use a linear model, a generalized linear model, or the "wide" part of a wide-and-deep model and you know of specific interactions that matter.
- Domain experts can name pairs that matter together: time and day, origin and destination, device and country, product category and price band.
- You need fast, interpretable predictions, and a weight per combination is something an analyst can read and audit.
- You have enough data that most crossed buckets see a meaningful number of examples.
- You want to help a deep model converge faster on a known interaction it would otherwise need many examples to discover.

## When to not use

- You already use gradient-boosted trees or a deep network that learns the interaction on its own and you have no evidence a manual cross helps; measure before you add one.
- The crossed space is huge and the data is thin, so most buckets would hold only a handful of examples. Consider [Embeddings](../embeddings/) or factorization methods that share statistical strength across combinations.
- The features are continuous and their interaction is smooth (for example, distance times speed). A product term, a spline, or a nonlinear model fits better than coarse buckets.
- You cannot guarantee identical encoding at training and serving time; a mismatched cross silently degrades every prediction.
- You are crossing three or more high-cardinality features "just in case". The combinatorial explosion buys memorization, not generalization.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Gives simple models the ability to express interactions | Cardinality multiplies, so data per bucket shrinks fast |
| Fast to train and serve; works with sparse linear solvers | Sparse buckets overfit without regularization |
| Interpretable: one weight per combination | Requires domain knowledge to pick useful pairs |
| Encodes known structure, so the model needs less data to learn it | Hashing adds collisions; vocabularies need maintenance |
| Speeds convergence even for deep models | Another transformation that must match exactly between training and serving |

The central tension is between memorization and generalization. A cross lets the model memorize what happens for each combination, which is exactly what you want when the combinations are well populated and genuinely behave differently. The more you cross, the less each bucket generalizes to its neighbors. Embeddings and deep networks sit at the other end: they generalize across similar combinations but may blur sharp, specific exceptions. Google's wide-and-deep architecture exists because the two ends complement each other, and many production systems still feed a handful of hand-picked crosses into an otherwise deep model.

## Implementation notes

- **Bucketize first.** Never cross raw continuous values. Choose boundaries from training data (quantiles work well) and freeze them with the model artifact.
- **Keep the base features.** They act as a backoff for rare combinations.
- **Regularize.** L1 drives useless cross weights to zero; L2 shrinks noisy ones. Tune the strength on a validation set, not on training loss.
- **Hash or vocabulary.** A closed vocabulary (168 hour-day pairs) can be one-hot encoded directly. Open or huge crosses (user by item) should be hashed; see [Hashed Feature](../hashed-feature/) for sizing and collision trade-offs.
- **Cross deliberately.** Start with pairs the business already talks about. Validate each new cross by its effect on a held-out metric, and remove crosses that do not earn their keep.
- **Watch for leakage.** A cross that includes a feature only known after the label (such as "was refunded") will look brilliant offline and fail in production.
- **Test the encoder directly.** Golden tests that fix an input and assert the exact indices catch accidental changes to separators, bucket boundaries, or the hash function.
- **Variations.** Polynomial feature expansion generates all pairwise products automatically. Factorization machines learn a low-rank representation of every pairwise interaction. Deep and Cross Networks learn bounded-degree crosses inside a neural network.

## Known uses

- TensorFlow provides `tf.keras.layers.HashedCrossing` for hashed crosses in preprocessing, and the older feature column API offered `crossed_column`.
- Google's Wide & Deep recommender for Google Play used crossed features in its wide component (Cheng et al., 2016).
- BigQuery ML provides a `ML.FEATURE_CROSS` function for use in model `TRANSFORM` clauses.
- scikit-learn's `PolynomialFeatures` with `interaction_only=True` produces product interactions, the numeric analog of a cross.
- Vowpal Wabbit supports quadratic and cubic namespace interactions via command-line flags, a long-standing approach in online advertising models.

## Related patterns

- [Hashed Feature](../hashed-feature/): the usual way to keep a large cross to a fixed size.
- [Embeddings](../embeddings/): the alternative when combinations are too sparse to learn individually; embeddings share strength across similar values.
- [Transform](../transform-ml/): ensures the cross is computed identically during training and serving.
- [Feature Store](../feature-store/): a place to define, compute, and share crossed features across models.
- [ML Pipeline](../ml-pipeline/): the pipeline step where crosses are computed and versioned.
- [Reframing](../reframing/): another way of changing the problem's representation so a simpler model can solve it.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describes Feature Cross among the data representation patterns. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Google, "Feature crosses", Machine Learning Crash Course. <https://developers.google.com/machine-learning/crash-course/categorical-data/feature-crosses>
- Heng-Tze Cheng et al., "Wide & Deep Learning for Recommender Systems", Proceedings of the 1st Workshop on Deep Learning for Recommender Systems, 2016. <https://arxiv.org/abs/1606.07792>
- Ruoxi Wang, Bin Fu, Gang Fu, and Mingliang Wang, "Deep & Cross Network for Ad Click Predictions", 2017. <https://arxiv.org/abs/1708.05123>
- Steffen Rendle, "Factorization Machines", IEEE International Conference on Data Mining, 2010.
- Kilian Weinberger, Anirban Dasgupta, John Langford, Alex Smola, and Josh Attenberg, "Feature Hashing for Large Scale Multitask Learning", International Conference on Machine Learning, 2009. <https://arxiv.org/abs/0902.2206>
- Wikipedia, "Feature engineering". <https://en.wikipedia.org/wiki/Feature_engineering>
- scikit-learn documentation, "Preprocessing data: generating polynomial features". <https://scikit-learn.org/stable/modules/preprocessing.html#polynomial-features>
