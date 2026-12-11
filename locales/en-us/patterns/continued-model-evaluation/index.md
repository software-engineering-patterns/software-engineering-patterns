---
title: Continued Model Evaluation
slug: continued-model-evaluation
category: ai-and-ml
kind: pattern
summary: Keep measuring a deployed model against fresh ground truth and current input data, so you detect when it stops being good enough and know when to retrain.
aliases:
  - Continuous evaluation
  - Model monitoring
tags:
  - machine-learning
  - monitoring
  - concept-drift
  - mlops
related:
  - ml-pipeline
  - model-versioning
  - batch-serving
  - stateless-serving-function
  - a-b-testing
  - canary-release
  - application-metrics
  - rebalancing
---

# Continued Model Evaluation

## Summary

A model's test-set score describes the world as it was when the data was collected. Continued Model Evaluation keeps measuring the deployed model after launch: it logs every prediction, joins those predictions with ground truth as it arrives, computes the same quality metrics used at training time, and watches input and output distributions for drift in the meantime. When quality falls below an agreed threshold, the system alerts and triggers retraining, instead of waiting for a customer or an executive to notice.

## Also known as

Continuous evaluation, model monitoring, model performance monitoring, drift monitoring.

## Intent

Detect when a deployed model's predictive quality degrades, distinguish the causes (data drift, [concept drift](https://en.wikipedia.org/wiki/Concept_drift), or broken pipelines), and decide when to retrain or roll back, based on evidence rather than a calendar.

## Problem

A subscription company deployed a churn model in March. Its validation precision at the operating threshold was 0.71: of the customers it flagged, 71 percent really did cancel within 30 days. The retention team built its call schedule around those flags.

In September the company launched a cheaper annual plan and changed its cancellation flow. Customers on the new plan behave differently, and the old cancellation flow no longer exists, so one of the model's strongest features (visits to the cancellation page) now means something else. Nobody touched the model. The serving endpoint is healthy, latency is fine, error rate is zero. By November, precision has fallen to 0.38, and retention agents are spending most of their calls on customers who were never going to leave. The problem surfaces in a quarterly review as "the retention program isn't working".

All the information needed to catch this in October existed: predictions were made, and 30 days later the system knew who actually canceled. Nobody connected the two.

## Context and forces

- **The world changes.** Customer behavior, product offerings, fraud tactics, and seasonality all shift. A model trained on the past slowly stops describing the present.
- **Infrastructure monitoring is blind to model quality.** A model that returns confident nonsense has perfect uptime and latency. [Application Metrics](../application-metrics/) tell you the service is healthy, not that its answers are right.
- **Ground truth arrives late.** Whether a customer churns is known 30 days later; whether a loan defaults, months later; whether a recommendation was clicked, seconds later. Evaluation must work with the delay.
- **Ground truth may be partial or biased.** You only learn whether a blocked transaction was fraud if someone investigates; the model's own actions change which outcomes you see.
- **Proxies come sooner.** Input distributions and prediction distributions are available immediately and often shift before quality measurably drops, but a shift does not always mean harm.
- **Retraining costs money and carries risk.** Retraining on a fixed schedule wastes compute when nothing changed and is too slow when something changed abruptly.
- **Alerts must be trusted.** Noisy metrics on small windows produce false alarms that teams learn to ignore.

## Solution

Treat model quality as a production signal with the same rigor as latency and error rate. The core loop:

1. **Log predictions with identifiers.** For every prediction, record a prediction id, the entity id, the model version, the timestamp, the score or class, and ideally the features used. Batch and online serving both log.
2. **Collect ground truth.** Capture outcomes as they become known: cancellations, chargebacks, human review decisions, user clicks. Store them keyed so that they can be joined to predictions.
3. **Join and evaluate on a schedule.** Once the label delay has passed for a window of predictions, join them to outcomes and compute the same metrics used in offline evaluation (precision, recall, calibration, error), sliced by model version and by important segments.
4. **Monitor leading indicators continuously.** Between label arrivals, compare the distribution of inputs and predictions against a training-time baseline, using measures such as the population stability index (PSI) or statistical tests. Treat drift as a warning, not proof of degradation.
5. **Decide.** Compare metrics to thresholds agreed with the business. Within tolerance: do nothing. Degraded: alert, and trigger the [ML Pipeline](../ml-pipeline/) to retrain on recent data. Severely degraded or broken: roll back to a previous version with [Model Versioning](../model-versioning/).
6. **Evaluate the candidate before promoting it.** A retrained model must beat the current one on recent held-out data before it replaces it.

The participants are:

- **Prediction logger**: writes each prediction and its context to durable storage.
- **Ground-truth collector**: ingests outcomes from business systems or human labeling.
- **Evaluator**: joins predictions with outcomes and computes metrics per window, version, and segment.
- **Drift detector**: compares current input and prediction distributions with a baseline.
- **Policy**: thresholds and rules that turn metrics into actions (no action, alert, retrain, roll back).
- **Retraining trigger**: starts the training pipeline and feeds its candidate back into evaluation.

## Structure

```mermaid
flowchart LR
    Serving[Serving: online or batch] --> Log[(Prediction log)]
    Business[Business systems: cancellations, chargebacks] --> Truth[(Ground truth)]
    Log --> Drift[Drift detector vs training baseline]
    Log --> Evaluator[Evaluator: join after label delay]
    Truth --> Evaluator
    Evaluator --> Metrics[(Metrics by window, version, segment)]
    Drift --> Metrics
    Metrics --> Policy{Policy}
    Policy -->|within tolerance| Nothing[No action]
    Policy -->|degraded| Retrain[Trigger retraining pipeline]
    Policy -->|broken| Rollback[Roll back model version]
    Retrain --> Candidate[Candidate model evaluated on recent data]
    Candidate --> Serving
```

Serving writes to the prediction log. Drift detection reads the log right away and compares it with the training baseline. The evaluator waits for the label delay, joins predictions with outcomes, and writes metrics. A policy turns metrics into a decision, and a retrained candidate only reaches serving after it beats the incumbent.

## Example

This TypeScript module runs as a daily job for the churn model. It evaluates predictions made 30 or more days ago against actual cancellations, computes precision, recall, and the Brier score (a calibration-sensitive error), measures drift in today's prediction distribution with PSI, and turns the results into a decision.

```typescript
export interface PredictionRecord {
  predictionId: string;
  customerId: string;
  modelVersion: string;
  predictedAt: Date;
  churnProbability: number;
}

export interface Outcome {
  customerId: string;
  canceledAt?: Date; // absent means still subscribed
}

export interface WindowMetrics {
  modelVersion: string;
  evaluated: number;
  positives: number;
  precision: number;
  recall: number;
  brierScore: number;
}

const LABEL_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

export function evaluateWindow(
  predictions: readonly PredictionRecord[],
  outcomes: ReadonlyMap<string, Outcome>,
  threshold: number,
  now: Date,
): WindowMetrics[] {
  const byVersion = new Map<string, { tp: number; fp: number; fn: number; n: number; positives: number; squaredError: number }>();

  for (const p of predictions) {
    const labelKnownAt = p.predictedAt.getTime() + LABEL_WINDOW_DAYS * DAY_MS;
    if (labelKnownAt > now.getTime()) continue; // label not mature yet

    const canceledAt = outcomes.get(p.customerId)?.canceledAt;
    const churned = canceledAt !== undefined && canceledAt.getTime() <= labelKnownAt && canceledAt >= p.predictedAt;
    const flagged = p.churnProbability >= threshold;

    const s = byVersion.get(p.modelVersion) ?? { tp: 0, fp: 0, fn: 0, n: 0, positives: 0, squaredError: 0 };
    s.n++;
    if (churned) s.positives++;
    if (flagged && churned) s.tp++;
    else if (flagged) s.fp++;
    else if (churned) s.fn++;
    s.squaredError += (p.churnProbability - (churned ? 1 : 0)) ** 2;
    byVersion.set(p.modelVersion, s);
  }

  return [...byVersion].map(([modelVersion, s]) => ({
    modelVersion,
    evaluated: s.n,
    positives: s.positives,
    precision: s.tp + s.fp === 0 ? Number.NaN : s.tp / (s.tp + s.fp),
    recall: s.tp + s.fn === 0 ? Number.NaN : s.tp / (s.tp + s.fn),
    brierScore: s.squaredError / s.n,
  }));
}

// Population stability index between a baseline and a current sample of scores.
export function populationStabilityIndex(baseline: readonly number[], current: readonly number[], bins = 10): number {
  const sorted = [...baseline].sort((a, b) => a - b);
  const edges = Array.from({ length: bins - 1 }, (_, i) => sorted[Math.floor(((i + 1) * sorted.length) / bins)]!);
  const share = (values: readonly number[]): number[] => {
    const counts = new Array<number>(bins).fill(0);
    for (const v of values) {
      const bin = edges.findIndex((edge) => v < edge);
      counts[bin === -1 ? bins - 1 : bin]!++;
    }
    return counts.map((c) => Math.max(c / values.length, 1e-4)); // avoid log(0)
  };
  const expected = share(baseline);
  const actual = share(current);
  return expected.reduce((psi, e, i) => psi + (actual[i]! - e) * Math.log(actual[i]! / e), 0);
}

export interface EvaluationPolicy {
  minPrecision: number;
  minRecall: number;
  rollbackPrecision: number;
  maxPsi: number;
  minSamples: number;
}

export type Decision =
  | { action: "none" }
  | { action: "alert"; reason: string }
  | { action: "retrain"; reason: string }
  | { action: "rollback"; reason: string };

export function decide(metrics: WindowMetrics, psi: number, policy: EvaluationPolicy): Decision {
  if (metrics.evaluated < policy.minSamples) return { action: "none" }; // too few labels to judge
  if (metrics.precision < policy.rollbackPrecision) {
    return { action: "rollback", reason: `precision ${metrics.precision.toFixed(2)} below rollback floor` };
  }
  if (metrics.precision < policy.minPrecision || metrics.recall < policy.minRecall) {
    return {
      action: "retrain",
      reason: `precision ${metrics.precision.toFixed(2)}, recall ${metrics.recall.toFixed(2)} below target`,
    };
  }
  if (psi > policy.maxPsi) return { action: "alert", reason: `prediction drift PSI ${psi.toFixed(3)}` };
  return { action: "none" };
}
```

The daily job wires these pieces to storage, the pipeline, and alerting:

```typescript
declare function loadPredictions(from: Date, to: Date): Promise<PredictionRecord[]>;
declare function loadOutcomes(customerIds: readonly string[]): Promise<Map<string, Outcome>>;
declare function loadTrainingBaselineScores(modelVersion: string): Promise<number[]>;
declare function recordMetrics(metrics: WindowMetrics, psi: number): Promise<void>;
declare function triggerRetraining(reason: string): Promise<void>;
declare function rollBackTo(previousVersion: string, reason: string): Promise<void>;
declare function notifyOnCall(message: string): Promise<void>;
declare const deployment: { currentVersion: string; previousVersion: string; threshold: number };

const now = new Date();
const matured = await loadPredictions(new Date(now.getTime() - 37 * DAY_MS), new Date(now.getTime() - 30 * DAY_MS));
const recent = await loadPredictions(new Date(now.getTime() - DAY_MS), now);
const outcomes = await loadOutcomes(matured.map((p) => p.customerId));

const psi = populationStabilityIndex(
  await loadTrainingBaselineScores(deployment.currentVersion),
  recent.filter((p) => p.modelVersion === deployment.currentVersion).map((p) => p.churnProbability),
);

const policy: EvaluationPolicy = { minPrecision: 0.6, minRecall: 0.5, rollbackPrecision: 0.3, maxPsi: 0.2, minSamples: 2_000 };

for (const metrics of evaluateWindow(matured, outcomes, deployment.threshold, now)) {
  await recordMetrics(metrics, psi);
  if (metrics.modelVersion !== deployment.currentVersion) continue;

  const decision = decide(metrics, psi, policy);
  switch (decision.action) {
    case "retrain":
      await triggerRetraining(decision.reason);
      await notifyOnCall(`Churn model degraded: ${decision.reason}; retraining started`);
      break;
    case "rollback":
      await rollBackTo(deployment.previousVersion, decision.reason);
      await notifyOnCall(`Churn model rolled back: ${decision.reason}`);
      break;
    case "alert":
      await notifyOnCall(`Churn model input drift: ${decision.reason}`);
      break;
    case "none":
      break;
  }
}
```

A few choices here are deliberate. Metrics are computed per model version, so a mixed week during a rollout is not misread. The evaluator only uses predictions whose 30-day window has closed; evaluating earlier would count future cancellations as non-churn and make recall look worse than it is. Drift only raises an alert, because a shift in scores might be a real change in customers that the model handles correctly. And there is a minimum sample size, so a quiet week cannot trigger a retrain on noise.

## When to use

- The model is in production and its decisions matter enough that silent degradation would cost money, trust, or safety.
- The environment changes over time: user behavior, adversaries, products, seasons, upstream data sources.
- Ground truth eventually becomes available, even with delay or only for a sample.
- You want to retrain based on evidence instead of a fixed calendar, or validate that scheduled retraining actually helps.
- Several model versions run at once (canaries, regional variants), and you need to compare them on live data.

## When to not use

- The model is a one-off analysis that will not be used for ongoing decisions.
- The relationship being modeled is stable by construction, for example a model approximating a fixed physical simulation; spot checks may suffice.
- Ground truth never arrives and no reasonable proxy exists. Drift monitoring alone is still worth doing, but full continued evaluation is not possible; invest in sampling and human labeling first.
- You want to compare two candidate models on business outcomes. That is [A/B Testing](../a-b-testing/), which can use the same logging but answers a different question.
- You only need to know whether the serving infrastructure is up. [Health Endpoint Monitoring](../health-endpoint-monitoring/) and application metrics cover that more cheaply.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Catches silent quality loss that infrastructure monitoring cannot see | Requires durable prediction logging and reliable ground-truth pipelines |
| Retrains when needed instead of on a guess | Label delay means degradation is detected weeks after it starts |
| Per-version, per-segment metrics show where and why the model fails | Feedback loops: the model's own actions bias which outcomes you observe |
| Drift signals give early warning before labels arrive | Drift alerts are noisy and do not prove harm |
| Creates an auditable record of model quality over time | Logging features and predictions raises storage cost and privacy obligations |

The central tension is between speed and certainty. Ground-truth metrics are trustworthy but late; drift metrics are early but ambiguous. Waiting for labels means customers live with a degraded model for a full label window; acting on drift alone means retraining when nothing was wrong. Use both, with different consequences: drift raises a human-reviewed alert, while a measured drop in ground-truth quality triggers automated retraining or rollback.

## Implementation notes

- **Design logging before launch.** Retrofitting prediction ids and model versions into logs after an incident is painful. Make the serving function, whether a [Stateless Serving Function](../stateless-serving-function/) or [Batch Serving](../batch-serving/), write them from day one.
- **Mind feedback loops.** If the retention team calls every flagged customer and some of them stay because of the call, the model looks wrong when it was right. Keep a small random holdout that receives no intervention to measure true quality.
- **Slice metrics.** Aggregate precision can hold steady while one region or plan collapses. Track metrics for the segments that matter to the business.
- **Watch the class balance.** If the share of positives changes, thresholds chosen during [Rebalancing](../rebalancing/) may no longer give the intended precision.
- **Gate rollouts on evaluation.** Combine with a [Canary Release](../canary-release/): send a little traffic to the new version and compare its metrics with the incumbent before promoting it.
- **Pick drift measures that suit the data.** PSI and similar divergence measures are common for scores and binned numeric features. Statistical tests on high-dimensional inputs need care with multiple comparisons.
- **Version the policy.** Thresholds and sample sizes are decisions; store them with the model and review them when the business changes.

## Known uses

- Amazon SageMaker Model Monitor captures endpoint data, compares it with a baseline, and can merge ground-truth labels to compute model quality metrics.
- Google Cloud's Vertex AI Model Monitoring detects skew and drift in feature and prediction distributions for deployed models.
- Azure Machine Learning model monitoring tracks data drift, prediction drift, and model performance against ground truth for deployed models.
- TensorFlow Model Analysis, used by the TFX Evaluator component, computes sliced metrics and validates candidate models against a baseline before they are pushed.
- Open-source libraries such as Evidently provide drift and quality reports that teams run in their own pipelines.

## Related patterns

- [ML Pipeline](../ml-pipeline/): the retraining workflow that continued evaluation triggers, and where candidate models are validated.
- [Model Versioning](../model-versioning/): makes per-version metrics and fast rollback possible.
- [Batch Serving](../batch-serving/) and [Stateless Serving Function](../stateless-serving-function/): the serving modes whose logs feed the evaluator.
- [A/B Testing](../a-b-testing/): compares variants on business outcomes; continued evaluation watches one model's predictive quality over time.
- [Canary Release](../canary-release/): limits the blast radius of a new version while its live metrics accumulate.
- [Application Metrics](../application-metrics/): the operational signals (latency, errors) that complement model-quality signals.
- [Rebalancing](../rebalancing/): its thresholds and class assumptions are exactly what continued evaluation should verify over time.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, chapter 5, "Continued Model Evaluation". <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley and colleagues, "Hidden Technical Debt in Machine Learning Systems", NeurIPS 2015. <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Eric Breck, Shanqing Cai, Eric Nielsen, Michael Salib, and D. Sculley, "The ML Test Score: A Rubric for ML Production Readiness and Technical Debt Reduction", IEEE International Conference on Big Data, 2017. <https://research.google/pubs/the-ml-test-score-a-rubric-for-ml-production-readiness-and-technical-debt-reduction/>
- João Gama, Indrė Žliobaitė, Albert Bifet, Mykola Pechenizkiy, and Abdelhamid Bouchachia, "A Survey on Concept Drift Adaptation", *ACM Computing Surveys* 46(4), 2014. <https://doi.org/10.1145/2523813>
- Stephan Rabanser, Stephan Günnemann, and Zachary C. Lipton, "Failing Loudly: An Empirical Study of Methods for Detecting Dataset Shift", NeurIPS 2019. <https://arxiv.org/abs/1810.11953>
- Danilo Sato, Arif Wider, and Christoph Windheuser, "Continuous Delivery for Machine Learning", martinfowler.com, 2019. <https://martinfowler.com/articles/cd4ml.html>
- Martin Zinkevich, "Rules of Machine Learning: Best Practices for ML Engineering", Google for Developers. <https://developers.google.com/machine-learning/guides/rules-of-ml>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022, chapter 8, "Data Distribution Shifts and Monitoring". <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
- Microsoft, "Model monitoring in production", Azure Machine Learning documentation. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-model-monitoring>
- Amazon Web Services, "Data and model quality monitoring with Amazon SageMaker Model Monitor". <https://docs.aws.amazon.com/sagemaker/latest/dg/model-monitor.html>
