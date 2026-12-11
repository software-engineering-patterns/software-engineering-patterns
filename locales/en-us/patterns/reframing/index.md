---
title: Reframing
slug: reframing
category: ai-and-ml
kind: pattern
summary: Change the output representation of a machine learning problem, for example turning a regression into a classification over buckets, so the model can express what it really needs to say.
aliases:
  - Problem reframing
  - Output reframing
tags:
  - machine-learning
  - problem-representation
  - uncertainty
  - model-design
related:
  - rebalancing
  - cascade
  - ensembles
  - embeddings
  - two-phase-predictions
  - continued-model-evaluation
---

# Reframing

## Summary

Reframing changes how a machine learning problem is posed: what the label is and what shape the model's output takes. The classic move is turning a [regression](https://en.wikipedia.org/wiki/Regression_analysis) into a [classification](https://en.wikipedia.org/wiki/Statistical_classification) over value buckets, so the model returns a full probability distribution instead of a single number; the reverse move, and changes of objective, are reframings too. You reach for it when the obvious framing hides uncertainty, ignores structure in the label, or optimizes the wrong thing.

## Also known as

Problem reframing, output reframing. The specific forms have their own names: bucketized regression, ordinal regression, classification-as-regression.

## Intent

Pick the output representation that best matches the decision the prediction will support, even when it differs from the most literal reading of the question.

## Problem

A food-delivery app shows an estimated delivery time at checkout. The first model is the obvious one: regression on minutes, trained with mean squared error on historical orders. Its average error looks fine on the dashboard. Customers are still unhappy.

Looking closer, the delivery times for many restaurants are bimodal. Either the courier is already nearby and the order arrives in about 20 minutes, or the restaurant is backed up and it takes 45. The regression model, minimizing squared error, predicts 32 minutes for these orders: a time at which almost no order actually arrives. Worse, the product team wants to show a range ("25 to 40 min") and to promise a late-delivery voucher when the 90th percentile exceeds the restaurant's target. A single number cannot support any of that.

The question "how many minutes until delivery?" sounds like regression. The decision it serves (what range to show, whether to warn the customer) needs a distribution.

## Context and forces

- **The literal framing is not always the useful one.** The question users ask and the representation a model learns best can differ.
- **Point estimates hide uncertainty.** Regression trained on squared error returns a conditional mean, which can fall between modes of a multimodal distribution and says nothing about spread.
- **Classification gives distributions for free.** A [softmax](https://en.wikipedia.org/wiki/Softmax_function) output over buckets yields probabilities that you can turn into quantiles, intervals, and risk estimates.
- **Bucketing loses precision.** A bucket from 40 to 50 minutes cannot distinguish 41 from 49, and too many buckets spread the training data thin.
- **Ordering matters.** Plain classification treats "10 to 15 minutes" and "120 to 180 minutes" as equally wrong answers for a 12-minute delivery; the label has an order that the loss ignores.
- **Objectives drift from goals.** Predicting clicks is easy and plentiful; predicting satisfaction is what the business wants. Reframing the target can close that gap, at the cost of noisier labels.

## Solution

Ask what the prediction will be used for, then choose the label and output shape that serve that use, even if it means posing a different learning problem. The common reframings are:

- **Regression to classification.** Discretize the continuous target into buckets and train a classifier. The output is a probability for each bucket, from which you derive a mean, a median, any quantile, or the probability of exceeding a threshold. This handles multimodal targets gracefully.
- **Classification to regression.** When classes are really points on a scale (customer satisfaction from 1 to 5, severity levels), or when the class is derived from a continuous quantity (fraud if loss exceeds a threshold), predict the underlying quantity and threshold it afterward. [Ordinal regression](https://en.wikipedia.org/wiki/Ordinal_regression) sits between the two.
- **Single label to multiple labels.** When an item can belong to several classes at once, reframe as [multi-label classification](https://en.wikipedia.org/wiki/Multi-label_classification) with independent sigmoid outputs instead of a softmax that forces one winner.
- **Changing the objective.** Replace an easy proxy label with one closer to the goal: predict watch time instead of click, or predict the expected cost of a fraud case instead of a binary flag.
- **Multitask framing.** Train one model with two heads, for example a regression head and a bucketed classification head, so each regularizes the other and you get both outputs.

The participants are:

- **Label encoder**: maps raw outcomes (minutes, dollars, categories) to the reframed training label.
- **Model**: trained on the reframed label with the matching loss.
- **Output decoder**: turns the model's raw output back into the quantities the product needs (point estimate, interval, probability of exceeding a threshold).
- **Consumer**: the user-facing feature or downstream service that makes the decision.

The encoder and decoder must agree exactly on bucket boundaries or scales, so treat them as one versioned unit shipped with the model.

## Structure

```mermaid
flowchart LR
    Outcome[Raw outcome: minutes to delivery] --> Encoder[Label encoder: minutes to bucket index]
    Encoder --> Training[Train classifier with softmax over buckets]
    Training --> Model[Model]
    Request[Checkout request] --> Model
    Model --> Probs[Bucket probabilities]
    Probs --> Decoder[Output decoder]
    Decoder --> Mean[Expected minutes]
    Decoder --> Range[P10 to P90 range]
    Decoder --> Risk[Probability of exceeding promise]
```

The left side runs at training time and turns each historical outcome into a bucket label. The right side runs at serving time: the model produces probabilities over the same buckets, and the decoder computes whatever the consumer asks for. Because the decoder works on a full distribution, new product questions ("what is the chance this order takes over an hour?") rarely need a new model.

## Example

This TypeScript module defines the bucket scheme for delivery times, encodes training labels, and decodes a model's bucket probabilities into the numbers the checkout page needs. Within a bucket, it assumes values are spread uniformly, which keeps the quantiles continuous.

```typescript
export interface Bucket {
  lowerMinutes: number;
  upperMinutes: number; // exclusive; Infinity for the open-ended last bucket
  representativeMinutes: number; // value used when computing the mean
}

export function buildBuckets(edges: readonly number[], tailWidth: number): Bucket[] {
  const buckets: Bucket[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const lower = edges[i]!;
    const upper = edges[i + 1]!;
    buckets.push({ lowerMinutes: lower, upperMinutes: upper, representativeMinutes: (lower + upper) / 2 });
  }
  const last = edges.at(-1)!;
  buckets.push({ lowerMinutes: last, upperMinutes: Number.POSITIVE_INFINITY, representativeMinutes: last + tailWidth / 2 });
  return buckets;
}

// Narrow buckets where most orders land, wider ones in the tail.
export const ETA_BUCKETS: readonly Bucket[] = buildBuckets(
  [0, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120],
  60,
);

export function encodeLabel(actualMinutes: number, buckets: readonly Bucket[] = ETA_BUCKETS): number {
  if (!Number.isFinite(actualMinutes) || actualMinutes < 0) {
    throw new RangeError(`Invalid delivery time: ${actualMinutes}`);
  }
  const index = buckets.findIndex((b) => actualMinutes >= b.lowerMinutes && actualMinutes < b.upperMinutes);
  return index === -1 ? buckets.length - 1 : index;
}

export interface EtaSummary {
  expectedMinutes: number;
  p10Minutes: number;
  p50Minutes: number;
  p90Minutes: number;
  probabilityLaterThan(minutes: number): number;
}

export function decodeDistribution(probabilities: readonly number[], buckets: readonly Bucket[] = ETA_BUCKETS): EtaSummary {
  if (probabilities.length !== buckets.length) {
    throw new Error(`Expected ${buckets.length} probabilities, got ${probabilities.length}`);
  }
  const total = probabilities.reduce((sum, p) => sum + p, 0);
  if (Math.abs(total - 1) > 1e-3) throw new Error(`Probabilities sum to ${total}, not 1`);

  const cdf = (minutes: number): number => {
    let mass = 0;
    buckets.forEach((b, i) => {
      const p = probabilities[i]!;
      if (minutes >= b.upperMinutes) mass += p;
      else if (minutes > b.lowerMinutes && Number.isFinite(b.upperMinutes)) {
        mass += (p * (minutes - b.lowerMinutes)) / (b.upperMinutes - b.lowerMinutes);
      }
    });
    return Math.min(1, mass);
  };

  const quantile = (q: number): number => {
    let cumulative = 0;
    for (const [i, b] of buckets.entries()) {
      const p = probabilities[i]!;
      if (cumulative + p >= q && p > 0) {
        if (!Number.isFinite(b.upperMinutes)) return b.lowerMinutes; // open tail: report its floor
        return b.lowerMinutes + ((q - cumulative) / p) * (b.upperMinutes - b.lowerMinutes);
      }
      cumulative += p;
    }
    return buckets.at(-1)!.lowerMinutes;
  };

  return {
    expectedMinutes: buckets.reduce((sum, b, i) => sum + probabilities[i]! * b.representativeMinutes, 0),
    p10Minutes: quantile(0.1),
    p50Minutes: quantile(0.5),
    p90Minutes: quantile(0.9),
    probabilityLaterThan: (minutes) => 1 - cdf(minutes),
  };
}
```

Training uses `encodeLabel` to build the targets; serving uses `decodeDistribution` on the softmax output. The checkout service then makes product decisions from the distribution instead of from a single guess.

```typescript
interface EtaModel {
  version: string;
  predictProbabilities(features: Record<string, number>): Promise<number[]>;
}

declare const etaModel: EtaModel;

interface CheckoutQuote {
  label: string;
  promisedMinutes: number;
  offerLateVoucher: boolean;
  modelVersion: string;
}

export async function quoteDelivery(
  features: Record<string, number>,
  restaurantTargetMinutes: number,
): Promise<CheckoutQuote> {
  const probabilities = await etaModel.predictProbabilities(features);
  const eta = decodeDistribution(probabilities);

  const low = Math.round(eta.p10Minutes / 5) * 5;
  const high = Math.max(low + 5, Math.round(eta.p90Minutes / 5) * 5);
  return {
    label: `${low} to ${high} min`,
    promisedMinutes: high,
    // Offer a voucher when there is a meaningful chance of missing the restaurant's target.
    offerLateVoucher: eta.probabilityLaterThan(restaurantTargetMinutes) > 0.25,
    modelVersion: etaModel.version,
  };
}

// Training side: the same buckets turn historical outcomes into class labels.
const historical = [{ minutes: 18.4 }, { minutes: 47.0 }, { minutes: 133.5 }];
console.log(historical.map((o) => encodeLabel(o.minutes))); // [2, 8, 13]
```

For the bimodal restaurant, the model puts most of its mass in the 15 to 25 and 40 to 50 buckets. The P10 to P90 range is honest about that spread, and the voucher logic uses the real probability of a late order instead of a distance from a misleading mean.

## When to use

- The target is continuous, and you need intervals, quantiles, or the probability of crossing a threshold, not only a point estimate.
- The target distribution is multimodal or heavily skewed, so a conditional mean lands where few real outcomes occur.
- Class labels are really ordered levels or thresholds on a continuous quantity, and treating them as unrelated categories throws away information.
- The label you have is a weak proxy for the business goal, and a different label closer to the goal is available.
- An item can carry several labels at once, and a single-label softmax forces a false choice.

## When to not use

- You need high precision on a continuous value (sensor calibration, financial amounts) and the error tolerance is narrower than any reasonable bucket width.
- The target is unimodal and well behaved, and a point estimate with a known error band is all the consumer needs.
- You have too little data to fill many buckets; sparse buckets give noisy probabilities. Consider quantile regression instead.
- The reframed label is much harder to collect or much noisier than the original, so the model would learn less, not more.
- The real problem is class imbalance in an otherwise well-framed classifier; [Rebalancing](../rebalancing/) addresses that more directly.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Captures uncertainty and multimodality that a point estimate hides | Bucketing loses resolution within each bucket |
| One model answers many product questions (mean, range, risk of exceeding a threshold) | Bucket boundaries become a design decision that needs tuning and versioning |
| Softmax classification is robust to outliers in the target | Plain cross-entropy ignores the ordering between buckets |
| Changing the objective can align the model with the real business goal | A new objective may have noisier or slower-arriving labels |
| Reframing to regression keeps ordinal information that classification discards | Thresholding a regression adds another tunable parameter |

The central tension is between expressiveness and precision. A distribution over buckets says more about the world than a single number, but it says each part with coarser resolution. Finer buckets restore precision and starve each bucket of training examples. A practical resolution is to place bucket edges where decisions change (around the restaurant targets, around the promise thresholds) and keep them coarse elsewhere, or to train a multitask model that predicts both the bucket distribution and a regression value.

## Implementation notes

- **Choose edges from the data and the decision.** Quantile-based edges give each bucket similar training counts. Decision-based edges put resolution where it matters. Mixing both works well.
- **Version encoder and decoder with the model.** A model trained on 14 buckets cannot be decoded with a 15-bucket scheme. Ship the bucket definition inside the model artifact, or in the [Transform](../transform-ml/) step that travels with it.
- **Respect order when it exists.** Options include ordinal regression, cumulative-link losses, or label smoothing that spreads target mass to neighboring buckets.
- **Check calibration.** Bucket probabilities are only useful if they are calibrated. Plot predicted versus observed frequencies per bucket on held-out data, and recheck in production with [Continued Model Evaluation](../continued-model-evaluation/).
- **Consider alternatives that keep continuity.** [Quantile regression](https://en.wikipedia.org/wiki/Quantile_regression) predicts specific quantiles directly; mixture density networks predict the parameters of a [mixture model](https://en.wikipedia.org/wiki/Mixture_model). Both avoid bucketing at the cost of more complex training.
- **Reframing also applies to rare classes.** When positives are vanishingly rare, reframing a classifier as anomaly detection or as a regression on expected loss can work better than resampling.

## Known uses

- Lakshmanan, Robinson, and Munn describe reframing rainfall prediction as classification over amount buckets, so the model can represent the probability of no rain alongside a spread of amounts.
- The YouTube recommendation paper by Covington, Adams, and Sargin describes training on expected watch time rather than click-through, using weighted logistic regression, to avoid rewarding clickbait.
- WaveNet models raw audio by quantizing sample values into 256 levels and predicting them with a softmax, a regression reframed as classification.

## Related patterns

- [Rebalancing](../rebalancing/): deals with skewed class frequencies; reframing to anomaly detection or regression is one of its escape hatches.
- [Cascade](../cascade/): splits a problem into stages, sometimes after reframing the first stage as a simpler question.
- [Ensembles](../ensembles/): combine several models; a multitask reframing gets some of the same benefit inside one model.
- [Embeddings](../embeddings/): reframe the input representation, where reframing changes the output representation.
- [Two-Phase Predictions](../two-phase-predictions/): often reframes the first phase as a coarse yes-or-no question so it fits on a small device.
- [Continued Model Evaluation](../continued-model-evaluation/): verifies in production that the bucket probabilities stay calibrated.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, chapter 3, "Reframing". <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Paul Covington, Jay Adams, and Emre Sargin, "Deep Neural Networks for YouTube Recommendations", Proceedings of the 10th ACM Conference on Recommender Systems (RecSys), 2016.
- Aaron van den Oord and colleagues, "WaveNet: A Generative Model for Raw Audio", 2016. <https://arxiv.org/abs/1609.03499>
- Christopher M. Bishop, "Mixture Density Networks", Technical Report NCRG/94/004, Aston University, 1994.
- Roger Koenker, *Quantile Regression*, Cambridge University Press, 2005.
- Ian Goodfellow, Yoshua Bengio, and Aaron Courville, *Deep Learning*, MIT Press, 2016. <https://www.deeplearningbook.org/>
- Wikipedia, "Ordinal regression". <https://en.wikipedia.org/wiki/Ordinal_regression>
- Wikipedia, "Multi-label classification". <https://en.wikipedia.org/wiki/Multi-label_classification>
