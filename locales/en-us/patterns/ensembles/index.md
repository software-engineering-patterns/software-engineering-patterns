---
title: Ensembles
slug: ensembles
category: ai-and-ml
kind: pattern
summary: Combine the predictions of several models trained to solve the same problem so that their individual errors partly cancel and the combined prediction is more accurate and more stable than any one of them.
aliases:
  - Ensemble Learning
  - Model Ensembling
  - Committee of Models
tags:
  - machine-learning
  - model-training
  - bias-variance
  - accuracy
related:
  - cascade
  - sectioning-and-voting
  - transfer-learning
  - llm-as-a-judge
  - continued-model-evaluation
  - model-versioning
  - strategy
---

# Ensembles

## Summary

An ensemble trains several models on the same task and aggregates their outputs, by averaging, voting, or a learned combiner. Because different models make different mistakes, the aggregate is usually better than its best member. The three classic families are bagging (many models on resampled data, to reduce variance), boosting (models trained in sequence to fix each other's errors, to reduce bias), and stacking (a second-level model learns how to combine the first-level ones).

## Also known as

[Ensemble learning](https://en.wikipedia.org/wiki/Ensemble_learning), model ensembling, committee of models, model averaging.

## Intent

Reduce prediction error, especially the variance of high-capacity models and the bias of simple ones, by combining multiple diverse models rather than searching for a single best one.

## Problem

Your lending team predicts the probability that a small-business loan will default within a year. Three models exist. A gradient-boosted tree model on application data scores best overall. A logistic regression on bureau data is weaker, but it is steady and well calibrated. A neural network trained on transaction histories is brilliant on businesses with rich bank data and erratic on new ones.

Each model has a different failure profile. The trees overfit to quirks of last year's applicants; retrain on a slightly different sample and individual scores move by several points. The logistic regression misses nonlinear patterns. The network is noisy for thin-file applicants. Picking "the best" model means accepting its particular weaknesses, and the [bias-variance tradeoff](https://en.wikipedia.org/wiki/Bias%E2%80%93variance_tradeoff) says no single model sits at a free lunch point.

Looking at validation errors, you notice that the models are often wrong on different applicants. When the trees overrate a risk, the regression frequently does not. That disagreement is information you are throwing away by choosing one.

## Context and forces

- **Errors have structure.** Every model's error decomposes into bias (systematic misses), variance (sensitivity to the training sample), and irreducible noise. Different techniques attack different parts.
- **Diversity is what pays.** Averaging ten copies of the same model gains nothing. Members must err differently, through different data samples, features, algorithms, or random initializations.
- **Compute and latency multiply.** Five members cost five times the training and, unless distilled, five times the inference.
- **Explanations get harder.** Regulators and customers may require reasons for a decision; a committee is harder to explain than a single scorecard.
- **Operations multiply too.** Each member needs monitoring, retraining, and versioning, and they must stay compatible.
- **Calibration matters for combining.** Averaging probabilities only makes sense if each member's probabilities mean roughly the same thing.

## Solution

Train several models that are individually reasonable and collectively diverse, then combine their predictions.

- **Bagging** ([bootstrap aggregating](https://en.wikipedia.org/wiki/Bootstrap_aggregating)): train each member on a bootstrap sample (drawn with replacement) of the training data, then average or vote. This reduces variance and suits unstable, high-capacity learners such as deep trees. [Random forests](https://en.wikipedia.org/wiki/Random_forest) add random feature subsets at each split for extra diversity.
- **[Boosting](https://en.wikipedia.org/wiki/Boosting_(machine_learning))**: train weak learners in sequence, each focusing on the examples the previous ones got wrong (AdaBoost) or fitting the residual errors (gradient boosting). This reduces bias. The result is a single additive model, which is why gradient-boosted trees feel like one model in practice.
- **Stacking** (stacked generalization): train heterogeneous base models, then train a meta-model on their out-of-fold predictions to learn how much to trust each one, possibly depending on the input.
- **Simple averaging or voting** across independently trained models, including several deep networks with different random seeds, is the cheapest variant and is often surprisingly effective.

Participants:

- **Base models (members)**: each trained to solve the whole problem.
- **Diversity source**: resampling, feature subsets, different algorithms, or different seeds.
- **Combiner**: an averaging rule, a vote, or a trained meta-model.
- **Ensemble facade**: presents the committee to callers as a single model.

## Structure

```mermaid
flowchart LR
  X[loan application] --> M1[gradient-boosted trees]
  X --> M2[logistic regression]
  X --> M3[neural network]
  M1 --> C{combiner}
  M2 --> C
  M3 --> C
  C --> Y[default probability]
  C --> U[disagreement score]
```

Every member receives the same input and produces its own prediction. The combiner merges them, either by a fixed rule or with a meta-model trained on held-out member predictions. A useful by-product is the spread of the members' outputs, which signals how uncertain the ensemble is about this input.

## Example

The scoring service below wraps three existing credit models. It supports weighted averaging and stacking, where a small logistic meta-model is fitted on held-out predictions. It also reports the members' disagreement, which the loan workflow uses to send uncertain applications to an underwriter.

```typescript
type LoanApplication = {
  applicantId: string;
  annualRevenue: number;
  yearsInBusiness: number;
  requestedAmount: number;
  bureauScore: number | null;
};

interface RiskModel {
  readonly name: string;
  predictDefault(app: LoanApplication): Promise<number>; // probability in [0, 1]
}

interface Combiner {
  combine(memberProbabilities: readonly number[]): number;
}

class WeightedAverage implements Combiner {
  constructor(private readonly weights: readonly number[]) {}
  combine(p: readonly number[]): number {
    const total = this.weights.reduce((a, b) => a + b, 0);
    return p.reduce((sum, v, i) => sum + v * this.weights[i], 0) / total;
  }
}

const logit = (p: number) => Math.log(Math.max(p, 1e-6) / Math.max(1 - p, 1e-6));
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

// Stacking: a logistic meta-model over member logits, fitted on held-out data.
class LogisticStacker implements Combiner {
  private constructor(private readonly coefficients: number[]) {}

  static fit(heldOut: readonly { members: number[]; defaulted: 0 | 1 }[], epochs = 500): LogisticStacker {
    const k = heldOut[0].members.length;
    const w = Array(k + 1).fill(0); // last entry is the intercept
    for (let e = 0; e < epochs; e++) {
      for (const row of heldOut) {
        const z = row.members.reduce((s, p, i) => s + w[i] * logit(p), w[k]);
        const err = sigmoid(z) - row.defaulted;
        row.members.forEach((p, i) => (w[i] -= 0.05 * (err * logit(p) + 0.01 * w[i])));
        w[k] -= 0.05 * err;
      }
    }
    return new LogisticStacker(w);
  }

  combine(p: readonly number[]): number {
    const k = p.length;
    return sigmoid(p.reduce((s, v, i) => s + this.coefficients[i] * logit(v), this.coefficients[k]));
  }
}

type EnsembleScore = {
  probability: number;
  disagreement: number; // standard deviation of member probabilities
  members: Record<string, number>;
};

class RiskEnsemble {
  constructor(
    private readonly members: readonly RiskModel[],
    private readonly combiner: Combiner,
  ) {}

  async score(app: LoanApplication): Promise<EnsembleScore> {
    const probabilities = await Promise.all(this.members.map((m) => m.predictDefault(app)));
    const mean = probabilities.reduce((a, b) => a + b, 0) / probabilities.length;
    const variance = probabilities.reduce((a, b) => a + (b - mean) ** 2, 0) / probabilities.length;
    return {
      probability: this.combiner.combine(probabilities),
      disagreement: Math.sqrt(variance),
      members: Object.fromEntries(this.members.map((m, i) => [m.name, probabilities[i]])),
    };
  }
}

// Stand-ins for deployed models, each with a different view of risk.
const trees: RiskModel = {
  name: 'gbt-application-v7',
  predictDefault: async (a) => sigmoid(-1.5 - 0.4 * a.yearsInBusiness + 2 * (a.requestedAmount / a.annualRevenue)),
};
const bureau: RiskModel = {
  name: 'logreg-bureau-v3',
  predictDefault: async (a) => (a.bureauScore === null ? 0.15 : sigmoid(4 - a.bureauScore / 150)),
};
const transactions: RiskModel = {
  name: 'nn-transactions-v12',
  predictDefault: async (a) => (a.yearsInBusiness < 1 ? 0.35 : 0.08),
};

const heldOut = [
  { members: [0.10, 0.12, 0.08], defaulted: 0 as const },
  { members: [0.62, 0.40, 0.55], defaulted: 1 as const },
  { members: [0.20, 0.05, 0.30], defaulted: 0 as const },
  { members: [0.45, 0.50, 0.70], defaulted: 1 as const },
  { members: [0.30, 0.20, 0.40], defaulted: 0 as const },
  { members: [0.25, 0.30, 0.35], defaulted: 1 as const },
];

const ensemble = new RiskEnsemble([trees, bureau, transactions], LogisticStacker.fit(heldOut));
const result = await ensemble.score({
  applicantId: 'biz-88231',
  annualRevenue: 420_000,
  yearsInBusiness: 0.5,
  requestedAmount: 150_000,
  bureauScore: null,
});

const needsUnderwriter = result.disagreement > 0.12 || result.probability > 0.3;
console.log(result, needsUnderwriter ? 'route to underwriter' : 'auto-decision');

// A simpler alternative when no held-out data is available yet.
const averaged = new RiskEnsemble([trees, bureau, transactions], new WeightedAverage([2, 1, 1]));
console.log((await averaged.score({ applicantId: 'biz-1', annualRevenue: 1_000_000, yearsInBusiness: 6, requestedAmount: 80_000, bureauScore: 720 })).probability);
```

The stacker is fitted on predictions the members made on data none of them trained on. Fitting it on training-set predictions would teach it to trust whichever member overfit the most. The six held-out rows here only keep the example short; in practice you use thousands, usually from [k-fold cross-validation](https://en.wikipedia.org/wiki/Cross-validation_(statistics)). Members run concurrently through `Promise.all`, so latency is that of the slowest member rather than the sum.

## When to use

- Accuracy improvements of a percent or two are worth real money, as in credit, fraud, ads, and search ranking.
- Your best single model is high-variance: its predictions shift noticeably when retrained on a new sample or seed.
- You already have several decent, different models (for example, from different teams or data sources) and must choose among them.
- You want a cheap uncertainty signal: member disagreement is a practical proxy for "this input is unusual".
- Tabular problems where gradient-boosted trees or random forests are the default; you are already using an ensemble, and tuning it is the main work.

## When to not use

- Latency or cost budgets cannot absorb several models per request; consider [knowledge distillation](https://en.wikipedia.org/wiki/Knowledge_distillation) into one model, or a [Cascade](../cascade/) that calls expensive models only when needed.
- Decisions must be explained to regulators or customers with simple reason codes, and the ensemble's gain does not justify the explanation burden.
- Members are highly correlated (same data, same features, same algorithm); you pay several times for nearly the same prediction.
- The problem is limited by data quality or label noise rather than model variance; combining models does not fix wrong labels.
- You are choosing a different model per input; that is routing, as in [LLM Routing](../llm-routing/) or [Cascade](../cascade/), not an ensemble, where every member answers every question.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Usually more accurate than any single member | Training and inference cost multiply |
| Reduces variance (bagging) or bias (boosting) | Harder to explain and audit |
| More stable predictions across retrains | More artifacts to version, monitor, and keep compatible |
| Member disagreement gives an uncertainty signal | Gains shrink sharply when members are correlated |
| Lets teams combine models from different data sources | Stacking adds another model that can overfit |

The central tension is between accuracy and simplicity. Ensembles win benchmarks and competitions reliably, which is why they are everywhere in tabular machine learning. Every member, though, is another thing that can drift, break, or need explaining. Ask how much of the gain survives in production, after latency budgets and operational cost, before committing. Often a well-tuned gradient-boosted model, which is internally an ensemble, plus at most one heterogeneous partner, captures most of the benefit.

## Implementation notes

- **Engineer diversity.** Vary data (bootstrap, time windows), features, algorithms, and seeds. Measure pairwise correlation of member errors on validation data; members that agree on nearly everything add little.
- **Calibrate before averaging.** Apply [calibration](https://en.wikipedia.org/wiki/Calibration_(statistics)) such as Platt scaling or isotonic regression to each member, or let a stacker learn the weighting.
- **Stack on out-of-fold predictions only.** Leakage from training-set predictions is the classic stacking bug.
- **Version the ensemble as a unit.** Replacing one member changes the meaning of the stacker's weights; retrain the combiner and publish a new ensemble version with [Model Versioning](../model-versioning/).
- **Degrade gracefully.** Decide in advance what happens if a member times out: drop it and renormalize weights, or fail the request.
- **Monitor members individually.** [Continued Model Evaluation](../continued-model-evaluation/) per member catches the one that drifted while the ensemble average still looks fine.
- **Consider distillation** when serving cost matters: train a single student model to mimic the ensemble's outputs.

## Known uses

- Random forests (Breiman, 2001) and gradient-boosted tree libraries such as XGBoost, LightGBM, and CatBoost, the standard tools for tabular data.
- scikit-learn provides `BaggingClassifier`, `RandomForestClassifier`, `GradientBoostingClassifier`, `VotingClassifier`, and `StackingClassifier`.
- The Netflix Prize was won in 2009 by a team whose solution blended a large number of models.
- Image classification benchmarks routinely report results from ensembles of networks trained with different seeds or architectures.

## Related patterns

- [Cascade](../cascade/): also uses several models, but calls them in sequence and stops early; ensembles call all members for every input.
- [Sectioning and Voting](../sectioning-and-voting/): the LLM-workflow counterpart, running several model calls in parallel and voting on the result.
- [LLM-as-a-Judge](../llm-as-a-judge/): uses one model to evaluate another's output rather than to combine independent answers.
- [Transfer Learning](../transfer-learning/): several fine-tuned variants of one pretrained model are a common source of ensemble members.
- [Continued Model Evaluation](../continued-model-evaluation/): monitors each member and the combined output in production.
- [Model Versioning](../model-versioning/): tracks the members and the combiner as one deployable version.
- [Strategy](../strategy/): the combiner is a strategy object; averaging, voting, and stacking are interchangeable.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describes Ensembles among the problem representation patterns. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Thomas G. Dietterich, "Ensemble Methods in Machine Learning", in *Multiple Classifier Systems* (MCS 2000), Lecture Notes in Computer Science 1857, Springer, 2000. <https://doi.org/10.1007/3-540-45014-9_1>
- Leo Breiman, "Bagging Predictors", *Machine Learning* 24, 1996. <https://doi.org/10.1007/BF00058655>
- Leo Breiman, "Random Forests", *Machine Learning* 45, 2001. <https://doi.org/10.1023/A:1010933404324>
- David H. Wolpert, "Stacked Generalization", *Neural Networks* 5(2), 1992. <https://doi.org/10.1016/S0893-6080(05)80023-1>
- Tianqi Chen and Carlos Guestrin, "XGBoost: A Scalable Tree Boosting System", KDD, 2016. <https://arxiv.org/abs/1603.02754>
- Geoffrey Hinton, Oriol Vinyals, and Jeff Dean, "Distilling the Knowledge in a Neural Network", 2015. <https://arxiv.org/abs/1503.02531>
- scikit-learn documentation, "Ensembles: Gradient boosting, random forests, bagging, voting, stacking". <https://scikit-learn.org/stable/modules/ensemble.html>
- Wikipedia, "Ensemble learning". <https://en.wikipedia.org/wiki/Ensemble_learning>
