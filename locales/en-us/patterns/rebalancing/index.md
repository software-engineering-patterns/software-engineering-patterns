---
title: Rebalancing
slug: rebalancing
category: ai-and-ml
kind: pattern
summary: Train a useful classifier on heavily imbalanced data by changing the class mix the model sees, the weight each class carries in the loss, or the way the problem is framed.
aliases:
  - Class rebalancing
  - Imbalanced-data handling
tags:
  - machine-learning
  - classification
  - imbalanced-data
  - training-data
related:
  - reframing
  - ensembles
  - cascade
  - continued-model-evaluation
  - ml-pipeline
  - feature-store
---

# Rebalancing

## Summary

Rebalancing is a family of techniques for training classifiers when one class is rare: fraud, defects, churn, rare diseases. You downsample the common class, upsample or synthesize the rare one, weight the rare class more heavily in the loss, or reframe the problem altogether, and then you evaluate with metrics that cannot be gamed by always predicting the majority. Done well, the model learns what the rare class looks like instead of learning that it can be safely ignored.

## Also known as

Class rebalancing, imbalanced-data handling, resampling. The individual techniques have their own names: undersampling (or downsampling), oversampling (or upsampling), SMOTE, class weighting, cost-sensitive learning.

## Intent

Give a model enough signal about a rare but important class that it learns to recognize it, while keeping its predictions honest about how rare that class really is in production.

## Problem

You are building a card-fraud model for a payments company. You pull a month of transactions: 4.2 million legitimate, 2,900 fraudulent. That is about 0.07 percent fraud. You train a gradient-boosted classifier, and the validation report says 99.93 percent accuracy. Everyone is pleased for about ten minutes, until someone notices that the model flags nothing. Predicting "legitimate" for every transaction gives exactly that accuracy. This is the accuracy paradox, and the model has found the laziest route to a low loss.

The issue goes deeper than a bad metric. During training, almost every gradient step is driven by legitimate transactions. The handful of fraud examples contribute so little to the total loss that the model has no reason to carve out a region of feature space for them. Even when it does learn something, its scores for fraud cluster near zero, and a default threshold of 0.5 never fires.

You need the model to pay attention to the rare class, you need a way to measure whether it does, and you need the final scores to mean something when the risk team sets a blocking rule.

## Context and forces

- **The rare class is the one that matters.** Missing a fraudulent charge costs real money; flagging a legitimate one costs a support call and some customer goodwill. The costs are asymmetric and usually known roughly.
- **Data is cheap in one direction only.** You have millions of majority examples and cannot easily get more minority ones without waiting months.
- **Standard losses treat every example equally.** [Cross-entropy](https://en.wikipedia.org/wiki/Cross-entropy) averaged over a dataset is dominated by whichever class is most common.
- **Accuracy lies.** With heavy imbalance, accuracy rewards the trivial model. [Precision and recall](https://en.wikipedia.org/wiki/Precision_and_recall), the [F-score](https://en.wikipedia.org/wiki/F-score), and the area under the precision-recall curve tell the truth.
- **Resampling distorts probabilities.** A model trained on a 50/50 mix believes fraud is common, and its raw scores overstate risk unless you correct them.
- **Synthetic examples can mislead.** Interpolated minority samples may land in regions where real fraud never occurs, especially with categorical or high-dimensional features.
- **Throwing data away feels wrong.** Downsampling discards most of what you collected, which costs information and invites the question of which subset you happened to keep.

## Solution

Change what the model learns from, how much each mistake costs, or what question it answers. Then measure with metrics suited to rare events and choose the operating threshold deliberately.

The main levers, roughly in the order you should try them:

1. **Choose the right evaluation metric first.** Use precision, recall, F1, and precision-recall area under the curve (PR AUC) on a test set that keeps the natural class distribution. Never rebalance the test or validation set; it must look like production.
2. **Class weighting.** Multiply the loss for minority examples by a weight, commonly `total / (classes * classCount)`. Nothing is thrown away and no fake data appears. Most libraries support this directly.
3. **Downsampling the majority.** Keep all minority examples and a random fraction of majority examples, so the training set has, say, 10 percent fraud. Training gets faster and the model sees fraud often. To use all the discarded data, train several models on different majority subsets and combine them, which is a natural fit for [Ensembles](../ensembles/).
4. **Upsampling the minority.** Repeat minority examples, or synthesize new ones. SMOTE (Synthetic Minority Over-sampling Technique) creates points along the line between a minority example and one of its minority neighbors. Use it with care on tabular data that mixes categorical and numeric features.
5. **Focal or cost-sensitive losses.** Losses such as focal loss down-weight easy examples automatically, which helps when the majority class is overwhelmingly easy.
6. **Reframing.** If the rare class is extremely rare, or poorly defined, treat it as [anomaly detection](https://en.wikipedia.org/wiki/Anomaly_detection), or predict a continuous quantity (expected loss in dollars) and threshold that. See [Reframing](../reframing/).

The participants are:

- **Sampler**: builds the training set by downsampling, upsampling, or both, and records the sampling rates.
- **Weighting policy**: computes per-class or per-example weights for the loss.
- **Trainer**: fits the model on the rebalanced data.
- **Calibrator**: maps raw scores back to real-world probabilities, undoing the prior shift that resampling introduced.
- **Threshold selector**: picks the decision threshold on a natural-distribution validation set, using business costs or a precision target.

## Structure

```mermaid
flowchart LR
    Raw[Raw labeled data, natural class mix] --> Split[Stratified split]
    Split --> Train[Training set]
    Split --> Holdout[Validation and test sets, natural mix]
    Train --> Sampler[Sampler: downsample or upsample]
    Sampler --> Trainer[Trainer with class weights]
    Trainer --> Model[Model]
    Model --> Calibrator[Calibrator: undo prior shift]
    Holdout --> Threshold[Threshold selector]
    Calibrator --> Threshold
    Threshold --> Deploy[Model plus operating threshold]
```

The split comes first, and it is stratified so that each partition gets its fair share of the rare class. Only the training partition is resampled. The model's scores are corrected for the sampling rate, then the threshold is chosen against held-out data that looks like production. What ships is the model together with its calibration and threshold, because a model without its threshold is only half a decision.

## Example

This TypeScript module handles the data-side work for the fraud model: a reproducible stratified split, downsampling of legitimate transactions, balanced class weights, prior correction for downsampled scores, and threshold selection against a precision target. Training itself is delegated to whatever library you use.

```typescript
export interface Transaction {
  id: string;
  features: number[];
  isFraud: boolean;
}

export interface ScoredExample {
  score: number;
  isFraud: boolean;
}

// Small seeded PRNG so every experiment can be reproduced exactly.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

// Each class is split separately so the rare class is represented in both parts.
export function stratifiedSplit<T>(
  rows: readonly T[],
  isPositive: (row: T) => boolean,
  testFraction: number,
  rand: () => number,
): { train: T[]; test: T[] } {
  const train: T[] = [];
  const test: T[] = [];
  for (const group of [rows.filter(isPositive), rows.filter((r) => !isPositive(r))]) {
    const shuffled = shuffle(group, rand);
    const cut = Math.round(shuffled.length * testFraction);
    test.push(...shuffled.slice(0, cut));
    train.push(...shuffled.slice(cut));
  }
  return { train: shuffle(train, rand), test };
}

export function downsampleNegatives<T>(
  rows: readonly T[],
  isPositive: (row: T) => boolean,
  targetPositiveShare: number,
  rand: () => number,
): { rows: T[]; negativeKeepRate: number } {
  const positives = rows.filter(isPositive);
  const negatives = rows.filter((r) => !isPositive(r));
  const wantedNegatives = (positives.length * (1 - targetPositiveShare)) / targetPositiveShare;
  const negativeKeepRate = Math.min(1, wantedNegatives / negatives.length);
  const kept = negatives.filter(() => rand() < negativeKeepRate);
  return { rows: shuffle([...positives, ...kept], rand), negativeKeepRate };
}

// The "balanced" heuristic: rarer classes get proportionally larger weights.
export function balancedClassWeights(positives: number, negatives: number): Record<"fraud" | "legit", number> {
  const total = positives + negatives;
  return { fraud: total / (2 * positives), legit: total / (2 * negatives) };
}

// Undo the prior shift: downsampling negatives by rate r inflates the odds by 1/r.
export function correctForDownsampling(score: number, negativeKeepRate: number): number {
  const scaled = score * negativeKeepRate;
  return scaled / (scaled + (1 - score));
}

// Highest-recall threshold that still meets the precision the risk team asked for.
export function chooseThreshold(
  scored: readonly ScoredExample[],
  minPrecision: number,
): { threshold: number; precision: number; recall: number } | undefined {
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const totalPositives = sorted.filter((s) => s.isFraud).length;
  if (totalPositives === 0) return undefined;

  let truePositives = 0;
  let falsePositives = 0;
  let best: { threshold: number; precision: number; recall: number } | undefined;
  for (const example of sorted) {
    if (example.isFraud) truePositives++;
    else falsePositives++;
    const precision = truePositives / (truePositives + falsePositives);
    const recall = truePositives / totalPositives;
    if (precision >= minPrecision && (best === undefined || recall > best.recall)) {
      best = { threshold: example.score, precision, recall };
    }
  }
  return best;
}
```

Here is the module in a training script. The test set keeps the natural 0.07 percent fraud rate, so the precision and recall it reports are the ones the risk team will see.

```typescript
interface FraudModel {
  predict(features: number[]): number; // probability of fraud on the training distribution
}

declare function loadTransactions(month: string): Promise<Transaction[]>;
declare function trainGradientBoosting(
  rows: Transaction[],
  options: { classWeights?: Record<"fraud" | "legit", number> },
): Promise<FraudModel>;

const rand = mulberry32(20261101);
const transactions = await loadTransactions("2026-10");
const { train, test } = stratifiedSplit(transactions, (t) => t.isFraud, 0.2, rand);

// Downsample to 10 percent fraud, then weight what imbalance remains.
const { rows: balanced, negativeKeepRate } = downsampleNegatives(train, (t) => t.isFraud, 0.1, rand);
const fraudCount = balanced.filter((t) => t.isFraud).length;
const model = await trainGradientBoosting(balanced, {
  classWeights: balancedClassWeights(fraudCount, balanced.length - fraudCount),
});

// Weighting also shifts scores, so production systems usually fit a
// calibration curve on held-out data instead of relying on the formula alone.
const scored = test.map((t) => ({
  score: correctForDownsampling(model.predict(t.features), negativeKeepRate),
  isFraud: t.isFraud,
}));

const operatingPoint = chooseThreshold(scored, 0.8);
if (!operatingPoint) throw new Error("No threshold reaches 80 percent precision; revisit features");
console.log(
  `Block above ${operatingPoint.threshold.toFixed(4)}: ` +
    `precision ${(operatingPoint.precision * 100).toFixed(1)}%, recall ${(operatingPoint.recall * 100).toFixed(1)}%`,
);
```

The details that matter are the ones that are easy to get wrong. The split happens before any resampling, so no duplicated or synthetic fraud example leaks into the test set. The sampling rate is returned and used later, because a score from a model trained on 10 percent fraud is not a probability in a world with 0.07 percent fraud. And the threshold comes from a business requirement ("at least 80 percent of blocked transactions should really be fraud") instead of the default 0.5.

## When to use

- The class you care about makes up a few percent of the data or less, and a baseline model mostly ignores it.
- The costs of false negatives and false positives differ, and you can express that difference as weights or a precision or recall target.
- Training on the full dataset is slow, and downsampling the majority would speed up experiments without losing much signal.
- You can keep a validation and test set with the natural class distribution to measure the effect honestly.
- Downstream consumers need calibrated probabilities, and you are prepared to correct scores after resampling.

## When to not use

- The imbalance is mild (say 30/70) and a plain model already reaches the required recall. Rebalancing then adds complexity and miscalibration for little gain.
- You have so few minority examples (a few dozen) that no resampling can teach the model what they look like. Collect more labels, use rules, or reframe as anomaly detection.
- The consumer of the scores needs raw probabilities and you have no way to calibrate them afterward.
- The minority examples are mostly label noise. Upsampling noise makes the model learn the noise.
- You only need a ranking (for example, the top 100 cases for manual review each day). A ranking metric and a fixed review budget may be enough without changing the training mix.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Makes the model actually learn the rare class instead of ignoring it | Shifts the model's prior, so raw scores overstate the rare class until corrected |
| Downsampling shrinks training sets and speeds up iteration | Downsampling discards information unless combined with ensembles |
| Class weights change nothing about the data and are cheap to try | Large weights make training noisier and can destabilize optimization |
| Upsampling and SMOTE preserve every majority example | Duplicated or synthetic minority examples encourage overfitting and can create unrealistic points |
| Forces you to pick metrics and thresholds that reflect real costs | Adds sampling rates, weights, and calibration as configuration that must travel with the model |

The central tension is between giving the rare class a louder voice and keeping the model's view of the world accurate. Every rebalancing technique tells the model a small lie about how common the rare class is, and that lie improves what it learns about the boundary between classes. You then have to take the lie back at inference time, through prior correction, calibration, or a threshold chosen on natural data. Teams that skip that second step end up with models that ring the alarm far too often in production.

## Implementation notes

- **Split first, resample second.** Resample only the training partition. If a duplicated or SMOTE-generated example has a near twin in the test set, your metrics will be wildly optimistic.
- **Stratify every split.** With 0.07 percent positives, a random 10 percent validation split can contain very few fraud cases. Stratified splits, or stratified cross-validation, keep the counts stable.
- **Prefer PR AUC over ROC AUC for rare classes.** The [receiver operating characteristic](https://en.wikipedia.org/wiki/Receiver_operating_characteristic) curve can look excellent even when precision at useful thresholds is poor, because the false positive rate is diluted by the huge majority.
- **Record sampling metadata with the model.** Store the negative keep rate, the class weights, and the calibration mapping alongside the model artifact so serving code applies the same correction.
- **Downsample plus ensemble.** Train N models on N disjoint majority subsets, each with all minority examples, and average them. You use all the data while each model trains quickly.
- **Combine with time awareness.** Fraud patterns drift. Split by time (train on September, test on October) as well as by class, and watch the class ratio in production with [Continued Model Evaluation](../continued-model-evaluation/).
- **Bake it into the pipeline.** Sampling is part of training, so it belongs in the reproducible [ML Pipeline](../ml-pipeline/), with a fixed seed.

## Known uses

- Scikit-learn exposes `class_weight="balanced"` on many estimators, using the same weighting formula as the example above.
- The imbalanced-learn library provides random under- and oversampling, SMOTE and its variants, and balanced ensemble classifiers that plug into scikit-learn pipelines.
- Keras accepts a `class_weight` argument in `Model.fit`, and XGBoost offers `scale_pos_weight` for binary imbalance.
- Focal loss was introduced for dense object detection, where background regions vastly outnumber objects, and is now common in detection libraries.
- Google's Machine Learning Crash Course recommends downsampling with upweighting for imbalanced datasets.

## Related patterns

- [Reframing](../reframing/): when rebalancing cannot help, turn the rare-class classifier into anomaly detection or a regression on expected cost.
- [Ensembles](../ensembles/): pair naturally with downsampling, letting each member see a different majority subset.
- [Cascade](../cascade/): another answer to rare cases, routing unusual inputs to a specialized model instead of reweighting a single one.
- [Continued Model Evaluation](../continued-model-evaluation/): watches whether the production class ratio and recall still match what you trained for.
- [ML Pipeline](../ml-pipeline/): where sampling, weighting, and calibration run reproducibly on every retrain.
- [Feature Store](../feature-store/): supplies consistent features for training and serving, which matters more when rare-class signal is thin.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, chapter 3, "Rebalancing". <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Nitesh V. Chawla, Kevin W. Bowyer, Lawrence O. Hall, and W. Philip Kegelmeyer, "SMOTE: Synthetic Minority Over-sampling Technique", *Journal of Artificial Intelligence Research* 16, 2002. <https://doi.org/10.1613/jair.953>
- Haibo He and Edwardo A. Garcia, "Learning from Imbalanced Data", *IEEE Transactions on Knowledge and Data Engineering* 21(9), 2009. <https://doi.org/10.1109/TKDE.2008.239>
- Tsung-Yi Lin, Priya Goyal, Ross Girshick, Kaiming He, and Piotr Dollár, "Focal Loss for Dense Object Detection", ICCV 2017. <https://arxiv.org/abs/1708.02002>
- Gary King and Langche Zeng, "Logistic Regression in Rare Events Data", *Political Analysis* 9(2), 2001.
- Google, Machine Learning Crash Course, "Imbalanced datasets". <https://developers.google.com/machine-learning/crash-course/overfitting/imbalanced-datasets>
- Guillaume Lemaître, Fernando Nogueira, and Christos K. Aridas, "Imbalanced-learn: A Python Toolbox to Tackle the Curse of Imbalanced Datasets in Machine Learning", *Journal of Machine Learning Research* 18, 2017. Documentation: <https://imbalanced-learn.org/stable/>
- Wikipedia, "Oversampling and undersampling in data analysis". <https://en.wikipedia.org/wiki/Oversampling_and_undersampling_in_data_analysis>
