---
title: Cascade
slug: cascade
category: ai-and-ml
kind: pattern
summary: Chain models in sequence so that each stage handles the inputs it is confident about and passes only the rest to a later, more specialized or more expensive stage.
aliases:
  - Model Cascade
  - Cascading Classifiers
  - Multi-Stage Inference
tags:
  - machine-learning
  - inference
  - cost-optimization
  - model-serving
related:
  - ensembles
  - llm-routing
  - two-phase-predictions
  - human-in-the-loop
  - ml-pipeline
  - chain-of-responsibility
  - reframing
  - fallback
---

# Cascade

## Summary

A cascade runs a sequence of models in which earlier stages decide which inputs move on to later stages. The common shape is cheap-to-expensive: a fast model answers the easy majority and escalates the hard or ambiguous remainder to a slower, more accurate model, and finally to a human. A second shape splits a problem into sub-problems: one model detects which kind of case an input is, and a model specialized for that kind makes the prediction. Either way, each stage does the job it is good at, and the system as a whole is cheaper or more accurate than any single model.

## Also known as

Model cascade, [cascading classifiers](https://en.wikipedia.org/wiki/Cascading_classifiers), multi-stage inference, and, in search, multi-stage ranking or retrieve-then-rerank.

## Intent

Spend expensive computation, or human attention, only on the inputs that need it, and break problems with distinct sub-populations into stages that can each be solved well.

## Problem

Your marketplace receives two million product listings a day, and each must be checked for prohibited items before it goes live. You have a large multimodal model that reads the title, description, and photos and judges policy violations with excellent accuracy. It costs about a cent per listing and takes two seconds. Running it on every listing costs $20,000 a day and delays every seller.

Look at the traffic, though. Roughly 90% of listings are obviously fine: a used paperback, a phone case, a bicycle helmet. Another few percent are obviously bad: keywords and image hashes that match known counterfeit or banned products. A small logistic regression on text features and a perceptual hash lookup handle those in a millisecond for a tiny fraction of a cent. Only the ambiguous remainder, perhaps 5%, actually needs the large model, and a fraction of those need a trust-and-safety specialist.

The opposite problem shows up elsewhere in the same company. The shipping-time model performs badly because most parcels go through normal ground networks while a minority go through customs or freight brokers with completely different dynamics. One model trained on all of them is mediocre at both. You would do better to first decide "is this an international freight shipment?" and then predict with a model trained only on that kind.

## Context and forces

- **Input difficulty varies.** Most real traffic is easy; a long tail is hard. A single model sized for the hard tail wastes capacity on the easy bulk.
- **Cost and latency scale with model size.** Large models cost more per prediction and respond more slowly.
- **Confidence is imperfect.** Escalation depends on a stage knowing when it might be wrong. Uncalibrated scores make thresholds unreliable.
- **Errors compound.** A confidently wrong early stage never escalates; its mistake is final. The cascade's accuracy is bounded by the false confidence of its first stages.
- **Sub-populations differ.** When rare cases behave differently, a model trained on everything is dominated by the common case.
- **More stages, more operations.** Each stage has its own training data, thresholds, monitoring, and versions, and changes in one shift the traffic seen by the next.

## Solution

Arrange models as stages. Each stage produces a prediction with a confidence score, and a decision rule per stage either accepts the prediction and stops, or passes the input (and optionally the stage's output) to the next stage. The last stage always answers; often it is a human reviewer.

Set each stage's thresholds on validation data with the downstream cost in mind. For a cheap first stage, you usually want very high [precision](https://en.wikipedia.org/wiki/Precision_and_recall) on the decisions it accepts, and you accept that it will escalate more than strictly necessary. Calibrate each stage's scores so thresholds mean what they say.

For the problem-splitting variant, the first stage is a classifier that identifies the sub-population, and each later stage is a specialized model trained only on its sub-population. Train the later models on the cases the first stage actually sends them, not on ground-truth groupings, so they see realistic inputs including the first stage's mistakes.

Participants:

- **Stages**: models ordered from cheapest or most general to most expensive or most specialized.
- **Gate (decision rule)**: per stage, the thresholds that decide accept or escalate.
- **Cascade controller**: runs stages in order, records which stage decided, and enforces budgets.
- **Terminal stage**: the stage that always answers, such as a large model or a human queue.

## Structure

```mermaid
flowchart LR
  L[listing] --> S1[stage 1: rules and hash lookup]
  S1 -- confident --> D1[decision]
  S1 -- unsure --> S2[stage 2: small text model]
  S2 -- confident --> D2[decision]
  S2 -- unsure --> S3[stage 3: large multimodal model]
  S3 -- confident --> D3[decision]
  S3 -- unsure --> H[stage 4: human review queue]
  H --> D4[decision]
```

Each listing enters at the cheapest stage. A stage that is confident in either direction (clearly allowed or clearly prohibited) decides and stops. Otherwise the listing moves right. Traffic thins at every step, so the most expensive stages see a small fraction of the volume.

## Example

The moderation service below implements a generic cascade controller and three automated stages, with a human queue at the end. Each stage reports a probability of violation. Gates accept decisions only outside an uncertainty band, and the controller records the deciding stage and the accumulated cost.

```typescript
type Listing = {
  listingId: string;
  title: string;
  description: string;
  imageHashes: string[];
};

type Verdict = 'allow' | 'block' | 'review';

type StageResult = { violationProbability: number };

interface Stage<TInput> {
  readonly name: string;
  readonly costCents: number;
  readonly allowBelow: number; // accept "allow" when p < allowBelow
  readonly blockAbove: number; // accept "block" when p > blockAbove
  evaluate(input: TInput): Promise<StageResult>;
}

type CascadeOutcome = {
  verdict: Verdict;
  decidedBy: string;
  violationProbability: number | null;
  costCents: number;
  trail: { stage: string; p: number }[];
};

class Cascade<TInput> {
  constructor(
    private readonly stages: readonly Stage<TInput>[],
    private readonly onUnresolved: (input: TInput, trail: CascadeOutcome['trail']) => Promise<void>,
  ) {}

  async decide(input: TInput): Promise<CascadeOutcome> {
    const trail: CascadeOutcome['trail'] = [];
    let costCents = 0;

    for (const stage of this.stages) {
      const { violationProbability: p } = await stage.evaluate(input);
      costCents += stage.costCents;
      trail.push({ stage: stage.name, p });

      if (p < stage.allowBelow) return { verdict: 'allow', decidedBy: stage.name, violationProbability: p, costCents, trail };
      if (p > stage.blockAbove) return { verdict: 'block', decidedBy: stage.name, violationProbability: p, costCents, trail };
    }

    await this.onUnresolved(input, trail);
    return { verdict: 'review', decidedBy: 'human-queue', violationProbability: null, costCents, trail };
  }
}

// Stage 1: exact matches against known prohibited items, nearly free.
const knownBadHashes = new Set(['a91f03c2', '5be7d410']);
const hashLookup: Stage<Listing> = {
  name: 'hash-lookup',
  costCents: 0.001,
  allowBelow: -1, // never allows on its own: absence of a match proves little
  blockAbove: 0.5,
  evaluate: async (l) => ({ violationProbability: l.imageHashes.some((h) => knownBadHashes.has(h)) ? 1 : 0 }),
};

// Stage 2: a small calibrated text model, served in-process.
const riskyTerms = ['replica', 'counterfeit', 'unlocked firearm', 'prescription only'];
const textModel: Stage<Listing> = {
  name: 'text-logreg-v4',
  costCents: 0.01,
  allowBelow: 0.02,
  blockAbove: 0.97,
  evaluate: async (l) => {
    const text = `${l.title} ${l.description}`.toLowerCase();
    const hits = riskyTerms.filter((t) => text.includes(t)).length;
    return { violationProbability: 1 / (1 + Math.exp(-(-4.5 + 3 * hits))) };
  },
};

// Stage 3: a large multimodal model behind an HTTP API (stubbed here).
const largeModel: Stage<Listing> = {
  name: 'multimodal-large-2026-10',
  costCents: 1,
  allowBelow: 0.1,
  blockAbove: 0.9,
  evaluate: async (l) => ({ violationProbability: l.title.toLowerCase().includes('replica') ? 0.95 : 0.4 }),
};

const reviewQueue: Listing[] = [];
const moderation = new Cascade<Listing>([hashLookup, textModel, largeModel], async (listing) => {
  reviewQueue.push(listing);
});

// Usage
const listings: Listing[] = [
  { listingId: 'L-1', title: 'Hardcover cookbook, like new', description: 'Minor shelf wear', imageHashes: ['0c1d2e3f'] },
  { listingId: 'L-2', title: 'Designer bag replica', description: 'Looks just like the real thing', imageHashes: ['77aa0012'] },
  { listingId: 'L-3', title: 'Vintage watch', description: 'Unbranded, needs battery', imageHashes: ['a91f03c2'] },
  { listingId: 'L-4', title: 'Prescription only lenses', description: 'Unopened box', imageHashes: ['19fe88d0'] },
];

for (const listing of listings) {
  const outcome = await moderation.decide(listing);
  console.log(listing.listingId, outcome.verdict, 'by', outcome.decidedBy, `cost ${outcome.costCents.toFixed(3)}¢`);
}
console.log('awaiting human review:', reviewQueue.map((l) => l.listingId));
```

The gates carry the design. The hash lookup can block on a match but never allows on its own, because the absence of a match says little. The text model's band is narrow on the "allow" side (only very low risk is accepted) because a false allow is the expensive error in moderation. The trail of per-stage scores is logged with every outcome so you can later tune thresholds against reviewer decisions and see how traffic flows through the stages.

## When to use

- Inputs vary widely in difficulty and most are easy: moderation, fraud screening, document classification, spam filtering, search ranking.
- A high-accuracy model exists but is too slow or expensive to run on everything.
- You need a human-in-the-loop final stage and must keep the human queue small.
- The problem contains distinct sub-populations (typical versus unusual cases) that are better modeled separately.
- Strict latency targets apply to most requests, while a minority can tolerate a slower path.
- With LLMs, a small model can answer most queries and a frontier model is reserved for the rest, as explored in FrugalGPT.

## When to not use

- Every input is roughly equally hard; escalation rates will be high and the cascade adds latency without saving cost.
- Early stages cannot produce reliable confidence scores, so you cannot set thresholds that keep their accepted decisions accurate.
- The cost of an error made confidently in an early stage is unacceptable and cannot be bounded by thresholds; run the accurate model on everything.
- Total latency for the escalated path (sum of all stages) exceeds the budget; consider running stages in parallel, as an [Ensemble](../ensembles/), or routing directly.
- A single cheap classifier can pick the right model up front based on input features; that is [LLM Routing](../llm-routing/), which avoids paying for the failed early attempts.
- The model is failing rather than unsure (timeouts, errors); handle that with a [Fallback](../fallback/), which is about availability, not difficulty.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Large cost savings when most inputs are easy | Escalated inputs pay the latency of every stage they pass through |
| Low latency for the common case | Early-stage confident errors are never corrected |
| Keeps human review queues manageable | Thresholds need calibration and periodic retuning |
| Specialized stages model sub-populations better | Each stage's traffic depends on the ones before it, complicating training and evaluation |
| Stages can be improved or replaced independently | More models to version, monitor, and keep consistent |

The central tension is between savings and the risk of trusting cheap stages. Every input an early stage keeps is money saved and, if it was wrong, an error the better model never got to fix. Moving thresholds trades the two directly: a wider uncertainty band escalates more, costing money and latency, and catches more mistakes. Measure the curve on validation data, choose an operating point explicitly, and revisit it when traffic or models change.

## Implementation notes

- **Calibrate every stage.** Thresholds on uncalibrated scores drift whenever a model is retrained. Platt scaling or isotonic regression on held-out data keeps a probability of 0.97 meaning 97%.
- **Evaluate the cascade end to end.** Report accuracy, cost per input, latency percentiles, and escalation rate for the whole system, plus the accuracy of each stage on the traffic it actually decides.
- **Train downstream stages on realistic traffic.** Later stages see a skewed slice of inputs. Train and validate them on what earlier stages actually pass along.
- **Keep the stages in one pipeline.** When the cascade splits a problem into sub-problems, retrain and redeploy the stages together in an [ML Pipeline](../ml-pipeline/), because changing the first stage changes the training data for the rest.
- **Log the trail.** Store each stage's score with the outcome. Human verdicts on escalated items become labeled training data for earlier stages.
- **Cap the budget.** Enforce a per-request cost or time budget so a burst of hard inputs cannot overwhelm the expensive stage; shed to the review queue or to a conservative default.
- **Watch for drift in escalation rates.** A rising escalation rate is an early signal that inputs have changed or a stage has degraded.

## Known uses

- The Viola-Jones face detector (2001) used a boosted cascade of increasingly complex classifiers to reject most image regions after a few cheap tests; OpenCV's `CascadeClassifier` implements this approach.
- Search engines and recommenders use multi-stage ranking: a cheap retrieval stage selects candidates and progressively more expensive models rerank smaller sets (Wang, Lin, and Metzler, 2011).
- FrugalGPT (Chen, Zaharia, and Zou, 2023) studied LLM cascades that query cheaper models first and escalate based on a learned scorer.
- On-device wake-word detection followed by server-side verification, which this catalog describes as [Two-Phase Predictions](../two-phase-predictions/), is a two-stage cascade across hardware.

## Related patterns

- [Ensembles](../ensembles/): also combine several models, but every member answers every input; a cascade stops as soon as a stage is confident.
- [LLM Routing](../llm-routing/): picks one model up front from input features; a cascade tries the cheap model and escalates based on its own confidence.
- [Two-Phase Predictions](../two-phase-predictions/): a cascade split between an edge device and the cloud.
- [Human-in-the-Loop](../human-in-the-loop/): the usual terminal stage, and the source of labels for improving earlier ones.
- [ML Pipeline](../ml-pipeline/): trains and deploys the stages together so they stay consistent.
- [Chain of Responsibility](../chain-of-responsibility/): the object-oriented ancestor, where each handler handles a request or passes it on.
- [Reframing](../reframing/): splitting a problem into sub-problems is a form of reframing.
- [Fallback](../fallback/): escalates on failure rather than on uncertainty.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describes Cascade among the problem representation patterns. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Paul Viola and Michael Jones, "Rapid Object Detection using a Boosted Cascade of Simple Features", IEEE Conference on Computer Vision and Pattern Recognition, 2001. <https://doi.org/10.1109/CVPR.2001.990517>
- Lingjiao Chen, Matei Zaharia, and James Zou, "FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance", 2023. <https://arxiv.org/abs/2305.05176>
- Lidan Wang, Jimmy Lin, and Donald Metzler, "A Cascade Ranking Model for Efficient Ranked Retrieval", ACM SIGIR, 2011.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994, for Chain of Responsibility.
- OpenCV documentation, "Cascade Classifier". <https://docs.opencv.org/4.x/db/d28/tutorial_cascade_classifier.html>
- Wikipedia, "Cascading classifiers". <https://en.wikipedia.org/wiki/Cascading_classifiers>
- Wikipedia, "Viola-Jones object detection framework". <https://en.wikipedia.org/wiki/Viola%E2%80%93Jones_object_detection_framework>
