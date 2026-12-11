---
title: Hashed Feature
slug: hashed-feature
category: ai-and-ml
kind: pattern
summary: Map a categorical value to one of a fixed number of buckets with a deterministic hash, so a model can accept values it never saw in training while keeping its input size bounded.
aliases:
  - Feature Hashing
  - Hashing Trick
tags:
  - machine-learning
  - feature-engineering
  - categorical-data
  - hashing
related:
  - embeddings
  - feature-cross
  - transform-ml
  - feature-store
  - stateless-serving-function
  - model-versioning
---

# Hashed Feature

## Summary

A hashed feature replaces a vocabulary lookup with a [hash function](https://en.wikipedia.org/wiki/Hash_function): the raw categorical value is hashed, and the hash modulo N picks one of N buckets. The model's input size is fixed at N no matter how many distinct values exist, values unseen during training still land in a valid bucket, and you never have to build or ship a vocabulary. The price is that unrelated values occasionally share a bucket.

## Also known as

Feature Hashing, the Hashing Trick. The name Hashed Feature comes from *Machine Learning Design Patterns* by Lakshmanan, Robinson, and Munn.

## Intent

Represent high-cardinality or open-ended [categorical variables](https://en.wikipedia.org/wiki/Categorical_variable) with a bounded, deterministic encoding that needs no vocabulary and handles new values gracefully, accepting a controlled amount of collision.

## Problem

You are building a model that predicts delivery time for a food delivery marketplace. One of the most predictive inputs is the restaurant: some kitchens are consistently fast, others consistently slow. There are about 180,000 restaurants today, and 300 to 500 new ones join every week.

The standard approach is a vocabulary: list every restaurant id in the training data, assign each an index, and [one-hot](https://en.wikipedia.org/wiki/One-hot) encode it. That runs into three problems.

The vocabulary is incomplete at serving time. A model trained on Monday's snapshot will see restaurants on Tuesday that did not exist on Monday. A vocabulary has nowhere to put them except a single "unknown" slot, which lumps every new restaurant together.

The vocabulary is large and changes constantly. Every retraining produces a new 180,000-entry mapping, which must be shipped with the model and kept in sync with the serving code. If the serving side uses last week's vocabulary with this week's model, index 4,182 means a different restaurant, and nothing fails loudly.

The model input is huge. A 180,000-wide one-hot input means 180,000 weights per first-layer unit, most of them trained on a handful of orders. And this is the [cold start](https://en.wikipedia.org/wiki/Cold_start_(recommender_systems)) problem in miniature: new restaurants have no history at all.

## Context and forces

- **Cardinality is high and open.** New values arrive continuously, and you cannot enumerate them at training time.
- **Training and serving must agree.** Any encoding has to produce identical results in the training pipeline and the serving code, possibly in different languages.
- **Model size matters.** Input width drives parameter count, memory, and the amount of data needed per parameter.
- **Collisions lose information.** Fewer buckets means more unrelated values share one, which blurs their signal.
- **Popular values dominate.** When a busy value shares a bucket with a rare one, the bucket learns the busy value's behavior.

## Solution

Choose a number of buckets N. At training and serving time, compute a deterministic hash of the raw value (ideally a fingerprint function that is stable across platforms and releases, not a language runtime's default hash), take it modulo N, and use the result as the category index. Feed that index to the model as a one-hot vector, a sparse input, or an embedding lookup.

The participants are:

- **Raw categorical value**: the restaurant id, postal code, user agent, or word.
- **Hash function**: a fast, deterministic, well-distributed, non-cryptographic hash such as FarmHash fingerprint, MurmurHash, or [Fowler-Noll-Vo](https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function) (FNV). Optionally seeded with a salt.
- **Bucket count N**: a hyperparameter, set from the number of distinct values and the collision rate you can tolerate.
- **Bucket index**: the encoded feature the model consumes.
- **Optional sign hash**: for bag-of-words style features, a second hash that chooses +1 or -1 so that collisions cancel out in expectation, as in Weinberger and colleagues' formulation.

Hashing is easy to confuse with two neighbors. Unlike [Embeddings](../embeddings/), the mapping is fixed and arbitrary: restaurants that share a bucket have nothing in common. The two compose well: hash into N buckets, then learn an embedding per bucket. And unlike a [Feature Cross](../feature-cross/), hashing does not create new information; it compresses existing values. A feature cross of two categorical features is often hashed precisely because its cardinality is the product of theirs.

## Structure

```mermaid
flowchart LR
    A["restaurant_id = 'r-77120'"] --> B["fingerprint hash (FNV-1a, salted)"]
    B --> C["hash mod N (N = 50,000)"]
    C --> D[bucket 31,904]
    D --> E[One-hot, sparse input, or embedding lookup]
    E --> F[Model]
    G["new restaurant 'r-190455' (unseen)"] --> B
```

Every value, seen or unseen, follows the same path: hash, reduce modulo N, use the bucket. Training and serving run the identical function, so there is no vocabulary file to keep in sync. A new restaurant lands in some bucket, which at least gives it the averaged behavior of the restaurants that share that bucket, and later retraining folds its own orders in.

## Example

The hasher uses 32-bit FNV-1a over UTF-8 bytes. FNV-1a is simple enough to reimplement identically in the Python training pipeline and the TypeScript serving code, which is the property that matters most here. The salt lets you change the bucket assignment for a new model version without changing code.

```typescript
const utf8 = new TextEncoder();

/** 32-bit FNV-1a over UTF-8 bytes. Deterministic across runtimes and releases. */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (const byte of utf8.encode(input)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface HashedFeatureSpec {
  name: string;
  numBuckets: number;
  salt: string; // bump with the model version to reshuffle collisions
}

export class HashedFeature {
  constructor(readonly spec: HashedFeatureSpec) {
    if (!Number.isInteger(spec.numBuckets) || spec.numBuckets < 2) {
      throw new Error(`${spec.name}: numBuckets must be an integer >= 2`);
    }
  }

  bucket(value: string): number {
    const canonical = value.trim().toLowerCase();
    return fnv1a32(`${this.spec.salt}:${canonical}`) % this.spec.numBuckets;
  }

  /** Sparse bag of hashed tokens with a sign hash, so collisions cancel in expectation. */
  bag(tokens: readonly string[]): Map<number, number> {
    const out = new Map<number, number>();
    for (const token of tokens) {
      const index = this.bucket(token);
      const sign = fnv1a32(`sign:${this.spec.salt}:${token}`) & 1 ? 1 : -1;
      out.set(index, (out.get(index) ?? 0) + sign);
    }
    return out;
  }
}

/** Probability that a given value shares its bucket with at least one other of n values. */
export function collisionProbability(distinctValues: number, numBuckets: number): number {
  return 1 - Math.pow(1 - 1 / numBuckets, distinctValues - 1);
}
```

Here the features are used in a delivery-time serving function. The same specs are exported to the training pipeline from one shared config, and the model version records which specs it was trained with.

```typescript
interface DeliveryRequest {
  restaurantId: string;
  dropoffPostalCode: string;
  orderItems: string[];
  distanceKm: number;
}

interface ModelInput {
  restaurantBucket: number;
  postalBucket: number;
  itemTokens: Map<number, number>;
  distanceKm: number;
}

declare const deliveryModel: { version: string; predictMinutes(input: ModelInput): Promise<number> };

export const FEATURE_SPECS = {
  restaurant: { name: "restaurant_id", numBuckets: 50_000, salt: "delivery-v12" },
  postal: { name: "dropoff_postal_code", numBuckets: 5_000, salt: "delivery-v12" },
  items: { name: "order_item_tokens", numBuckets: 2 ** 16, salt: "delivery-v12" },
} as const satisfies Record<string, HashedFeatureSpec>;

const restaurant = new HashedFeature(FEATURE_SPECS.restaurant);
const postal = new HashedFeature(FEATURE_SPECS.postal);
const items = new HashedFeature(FEATURE_SPECS.items);

export async function predictDeliveryMinutes(req: DeliveryRequest): Promise<number> {
  return deliveryModel.predictMinutes({
    restaurantBucket: restaurant.bucket(req.restaurantId),
    postalBucket: postal.bucket(req.dropoffPostalCode),
    itemTokens: items.bag(req.orderItems.flatMap((item) => item.toLowerCase().split(/\s+/))),
    distanceKm: req.distanceKm,
  });
}

// Sizing check during design: 180,000 restaurants into 50,000 buckets.
console.log(collisionProbability(180_000, 50_000).toFixed(3)); // about 0.973
```

The last line is a useful sobering check. With 180,000 restaurants and 50,000 buckets, almost every restaurant shares its bucket with others, on average about 3.6 restaurants per bucket. That can still work well, because the model also sees distance, postal code, and items, and because busy restaurants dominate their buckets. But it is a deliberate trade, and the numbers should be in the design review. If per-restaurant precision matters more, raise N, or add an aggregate feature (such as the restaurant's historical median prep time from a [Feature Store](../feature-store/)) that carries per-value information hashing cannot.

## When to use

- Categorical features with high cardinality where a vocabulary would be large and costly to maintain (ids, postal codes, URLs, device models).
- Open vocabularies where new values appear between training and serving, and you want them to get a real bucket instead of one shared "unknown".
- Feature crosses whose combined cardinality explodes, such as origin airport by destination airport.
- Text features in linear models, using the hashing trick for bag-of-words or n-gram inputs without a dictionary.
- Situations where shipping and syncing a vocabulary file with every model is an operational risk.

## When to not use

- Low-cardinality features (payment method, day of week). A vocabulary is exact, small, and interpretable.
- When you need to explain or audit predictions per category value, since a bucket mixes unrelated values.
- When individual rare values matter a lot and collisions would hide them, for example fraud signals tied to a specific merchant. Use a vocabulary with an embedding, or add per-entity aggregate features.
- When the categories have meaningful similarity you want the model to exploit. Use [Embeddings](../embeddings/), possibly on top of hashed buckets.
- When the distribution of values is highly skewed and you have too few buckets: a few heavy hitters will swamp the buckets they land in.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Bounded input size regardless of cardinality | Collisions merge unrelated values and lose information |
| Unseen values map to a real bucket at serving time | Buckets are not interpretable; you cannot reverse a hash |
| No vocabulary to build, ship, or keep in sync | Popular values dominate their buckets and bias rare ones |
| Same function in training and serving, easy to port | Number of buckets is another hyperparameter to tune |
| Works naturally with feature crosses and text | Changing the hash, salt, or N invalidates the trained model |

The central tension is compactness against fidelity. Fewer buckets shrink the model and help rare values borrow strength from their bucket mates, but they also mix signals that should stay separate. More buckets preserve detail but bring back the sparsity and size problems you started with. Treat N as a hyperparameter, measure model quality at a few values, and compute the expected collision rate so the choice is explicit. Lakshmanan and colleagues note that hashing works best when combined with features that carry per-value information, such as aggregates, rather than as the only representation of an important entity.

## Implementation notes

- **Use a stable fingerprint hash.** Language default hashes (such as Python's built-in `hash` for strings, which is randomized per process) give different results across runs. Use a documented algorithm and test it with fixed vectors in every language.
- **Canonicalize before hashing.** Trimming and lowercasing must happen identically in training and serving, or "R-77120" and "r-77120" land in different buckets.
- **Version the spec.** Store numBuckets, salt, and hash algorithm with the model, through [Model Versioning](../model-versioning/). A mismatch produces wrong predictions, not errors.
- **Keep it in the model graph when you can.** Frameworks such as TensorFlow provide hashing preprocessing layers that run inside the exported model, which is the [Transform](../transform-ml/) pattern and removes the cross-language risk.
- **Cryptographic hashes are unnecessary.** You need speed and good distribution, not resistance to attack. If users can pick values freely and benefit from collisions, salt and rotate.
- **Add aggregate features.** Historical counts or rates per raw value restore per-entity signal that collisions erase.
- **Watch the modulo bias.** With 32-bit hashes and bucket counts far below 2^32, modulo bias is negligible; with very large N, use a 64-bit hash.
- **Test collisions explicitly.** Log the most populated buckets on real data and check that no single bucket mixes values with very different labels.

## Known uses

- Vowpal Wabbit popularized the hashing trick for large-scale online learning on text and sparse features.
- scikit-learn provides `FeatureHasher` and `HashingVectorizer` for hashed sparse features.
- TensorFlow provides the `tf.keras.layers.Hashing` preprocessing layer, and Lakshmanan and colleagues illustrate the pattern with a farm fingerprint hash in BigQuery.
- Apache Spark MLlib provides `HashingTF` and `FeatureHasher` transformers.

## Related patterns

- [Embeddings](../embeddings/): learn similarity between values; often applied to hashed buckets to combine bounded size with learned structure.
- [Feature Cross](../feature-cross/): creates high-cardinality combinations that are usually hashed.
- [Transform](../transform-ml/): puts the hashing inside the model so training and serving cannot diverge.
- [Feature Store](../feature-store/): supplies per-entity aggregates that compensate for collisions.
- [Stateless Serving Function](../stateless-serving-function/): where the hashing runs at prediction time when it is not in the model graph.
- [Model Versioning](../model-versioning/): ties the bucket count, salt, and hash algorithm to a specific model.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, chapter 2, "Data Representation Design Patterns". <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Kilian Weinberger, Anirban Dasgupta, John Langford, Alex Smola, and Josh Attenberg, "Feature Hashing for Large Scale Multitask Learning", Proceedings of the 26th International Conference on Machine Learning (ICML), 2009. <https://arxiv.org/abs/0902.2206>
- Qinfeng Shi, James Petterson, Gideon Dror, John Langford, Alex Smola, and S. V. N. Vishwanathan, "Hash Kernels for Structured Data", Journal of Machine Learning Research, 2009.
- scikit-learn documentation, "FeatureHasher". <https://scikit-learn.org/stable/modules/generated/sklearn.feature_extraction.FeatureHasher.html>
- TensorFlow documentation, "tf.keras.layers.Hashing". <https://www.tensorflow.org/api_docs/python/tf/keras/layers/Hashing>
- Wikipedia, "Feature hashing". <https://en.wikipedia.org/wiki/Feature_hashing>
- Wikipedia, "Fowler-Noll-Vo hash function". <https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function>
