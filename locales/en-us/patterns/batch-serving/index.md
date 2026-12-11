---
title: Batch Serving
slug: batch-serving
category: ai-and-ml
kind: pattern
summary: Run a model over a large dataset on a schedule, using distributed data-processing infrastructure, and store the predictions so applications can look them up instead of calling the model.
aliases:
  - Batch prediction
  - Offline inference
  - Precomputed predictions
tags:
  - machine-learning
  - model-serving
  - batch-processing
  - data-pipelines
related:
  - stateless-serving-function
  - two-phase-predictions
  - ml-pipeline
  - feature-store
  - lambda-architecture
  - materialized-view
  - competing-consumers
  - continued-model-evaluation
---

# Batch Serving

## Summary

Batch Serving scores many records at once, asynchronously, using the same distributed infrastructure you use for large data jobs. Instead of answering one request at a time, a scheduled job reads millions of inputs, runs the model over them in parallel, and writes the predictions to a table or store. Applications then read the precomputed results with a simple lookup, which is fast and cheap, at the price of predictions that are only as fresh as the last run.

## Also known as

Batch prediction, offline inference, bulk scoring, precomputed predictions. Cloud platforms sell it as "batch transform", "batch endpoints", or "batch prediction jobs".

## Intent

Produce predictions for a large set of inputs efficiently and economically when no caller needs an answer immediately, by running inference as a [batch processing](https://en.wikipedia.org/wiki/Batch_processing) job and storing the results for later use.

## Problem

A subscription business wants a churn score for each of its 6 million customers. The retention team uses the scores every morning to pick who gets a call, the email platform uses them to choose campaign variants, and the analytics team builds weekly dashboards from them. The model already runs as an online endpoint for the support app.

The first plan is to loop through the customer table and call the online endpoint once per customer. At 20 milliseconds per call and a few hundred concurrent requests, that takes hours, competes with real-time traffic from the support app, triggers autoscaling to dozens of replicas at 2 a.m., and fails halfway through when a replica restarts, with no record of which customers were scored. The email platform, meanwhile, calls the endpoint itself for the same customers, so the same score is computed twice a day for no reason.

Nobody here needs a score in under 100 milliseconds. They need all 6 million scores by 7 a.m., computed consistently with one model version, at the lowest possible cost.

## Context and forces

- **Throughput matters more than latency.** The goal is to finish millions of predictions by a deadline, not to answer any one quickly.
- **Most inputs change slowly.** Customer features, product catalogs, and user histories change daily, not every second, so yesterday's prediction is usually still good.
- **Online infrastructure is the wrong tool.** Request-response endpoints are optimized for latency, carry per-request overhead, and are shared with interactive traffic.
- **Data platforms are built for bulk work.** Distributed engines read, partition, and write huge tables efficiently and recover from worker failures.
- **Consistency across consumers.** Several teams should see the same score for the same customer on the same day.
- **Some predictions are needed for inputs nobody has seen yet.** A batch can only score what exists when it runs; new customers or new items fall through the gaps.
- **Jobs fail partway.** A long job must be restartable without duplicating or corrupting results.

## Solution

Treat inference as one more step in a data pipeline. On a schedule, or when new data lands, a batch job:

1. Reads the full set of inputs to score (or only the ones that changed) from the warehouse or data lake.
2. Partitions them and runs the model over each partition in parallel, using large batches to make the most of each CPU or GPU.
3. Writes predictions keyed by the input's identifier, tagged with the model version and run identifier, to a store.
4. Validates the run (row counts, score distribution) and then publishes it, so consumers switch to the new results atomically.

Consumers no longer call the model. They look up the stored prediction by key, which is a database read. For inputs missing from the batch, they either use a default, call an online model as a [Fallback](../fallback/), or wait for the next run.

The participants are:

- **Scheduler or trigger**: starts the job daily, hourly, or when upstream data is ready.
- **Input reader**: reads features at scale, often from a [Feature Store](../feature-store/)'s offline tables to stay consistent with training.
- **Scoring workers**: load the model once and score partitions in large batches, in parallel. Distributing partitions across workers is an application of [Competing Consumers](../competing-consumers/).
- **Prediction store**: a table, key-value store, or search index that holds results keyed by input identifier.
- **Publisher**: validates and atomically promotes a completed run, so readers never see a half-written result.
- **Consumers**: applications and analysts that read the stored predictions.

The prediction store is effectively a [Materialized View](../materialized-view/) of "model applied to current data". Like any materialized view, it trades freshness for read speed.

## Structure

```mermaid
flowchart LR
    Scheduler[Scheduler: daily at 02:00] --> Job[Batch scoring job]
    Warehouse[(Data warehouse: customer features)] --> Job
    Registry[(Model registry)] --> Job
    Job --> W1[Worker: partition 1]
    Job --> W2[Worker: partition 2]
    Job --> W3[Worker: partition N]
    W1 --> Staging[(Predictions, staged by run id)]
    W2 --> Staging
    W3 --> Staging
    Staging --> Validate[Validate and publish run]
    Validate --> Current[(Current predictions)]
    Current --> Retention[Retention dashboard]
    Current --> Email[Email platform]
    Current --> Support[Support app lookup]
```

The job reads inputs and a pinned model version, splits the work across workers, and writes to a staging area under its run identifier. Only after validation does the publisher point "current" at the new run. Consumers always read from "current", so they see either yesterday's complete result or today's complete result, never a mix.

## Example

This TypeScript job scores customers in pages using keyset pagination, runs inference in fixed-size batches with bounded concurrency, writes results idempotently, checkpoints progress so a restart resumes where it stopped, and publishes the run only after a sanity check. In a real deployment the same logic often runs inside a distributed engine (Spark, Beam, or a managed batch endpoint), with each worker handling one partition.

```typescript
export interface CustomerFeatures {
  tenureMonths: number;
  monthlySpendUsd: number;
  supportTickets90d: number;
  daysSinceLastLogin: number;
}

export interface CustomerRow {
  customerId: string;
  features: CustomerFeatures;
}

export interface PredictionRow {
  customerId: string;
  churnProbability: number;
  modelVersion: string;
  runId: string;
  scoredAt: string;
}

export interface CustomerSource {
  // Keyset pagination: stable under concurrent inserts, unlike OFFSET.
  readPage(afterCustomerId: string | undefined, limit: number): Promise<CustomerRow[]>;
}

export interface BatchModel {
  readonly version: string;
  predictBatch(features: readonly CustomerFeatures[]): Promise<number[]>;
}

export interface PredictionStore {
  upsertStaged(rows: readonly PredictionRow[]): Promise<void>; // keyed by (runId, customerId)
  loadCheckpoint(runId: string): Promise<string | undefined>;
  saveCheckpoint(runId: string, lastCustomerId: string): Promise<void>;
  stagedStats(runId: string): Promise<{ count: number; meanProbability: number }>;
  publish(runId: string): Promise<void>; // atomically repoint "current" to this run
}

export interface BatchOptions {
  runId: string;
  pageSize: number;
  batchSize: number;
  concurrency: number;
  expectedMinRows: number;
  meanProbabilityRange: [number, number];
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function mapWithConcurrency<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]!);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function runBatchScoring(
  source: CustomerSource,
  model: BatchModel,
  store: PredictionStore,
  options: BatchOptions,
): Promise<{ scored: number; published: boolean }> {
  let cursor = await store.loadCheckpoint(options.runId); // resume after a crash
  let scored = 0;

  for (;;) {
    const page = await source.readPage(cursor, options.pageSize);
    if (page.length === 0) break;

    const scoredAt = new Date().toISOString();
    await mapWithConcurrency(chunk(page, options.batchSize), options.concurrency, async (batch) => {
      const probabilities = await model.predictBatch(batch.map((row) => row.features));
      await store.upsertStaged(
        batch.map((row, i) => ({
          customerId: row.customerId,
          churnProbability: probabilities[i]!,
          modelVersion: model.version,
          runId: options.runId,
          scoredAt,
        })),
      );
    });

    cursor = page.at(-1)!.customerId;
    await store.saveCheckpoint(options.runId, cursor);
    scored += page.length;
  }

  const stats = await store.stagedStats(options.runId);
  const [low, high] = options.meanProbabilityRange;
  if (stats.count < options.expectedMinRows || stats.meanProbability < low || stats.meanProbability > high) {
    console.error(`Run ${options.runId} failed validation`, stats);
    return { scored, published: false }; // keep serving yesterday's predictions
  }
  await store.publish(options.runId);
  return { scored, published: true };
}
```

The nightly entry point pins the model version and derives the run identifier from the date, so rerunning the same night's job updates the same staged rows instead of creating duplicates.

```typescript
declare const warehouse: CustomerSource;
declare const predictions: PredictionStore;
declare function loadModelFromRegistry(name: string, version: string): Promise<BatchModel>;

const asOf = new Date().toISOString().slice(0, 10);
const model = await loadModelFromRegistry("churn", "2026-11-28");

const result = await runBatchScoring(warehouse, model, predictions, {
  runId: `churn-${asOf}-${model.version}`,
  pageSize: 50_000,
  batchSize: 1_024,
  concurrency: 4,
  expectedMinRows: 5_500_000,
  meanProbabilityRange: [0.02, 0.15],
});
console.log(`Scored ${result.scored} customers; published: ${result.published}`);
```

On the read side, consumers do a key lookup and decide what to do about missing or stale results:

```typescript
interface CurrentPredictions {
  get(customerId: string): Promise<PredictionRow | undefined>;
}

declare const current: CurrentPredictions;

export async function churnScoreFor(customerId: string): Promise<{ score: number; source: "batch" | "default" }> {
  const row = await current.get(customerId);
  const ageHours = row ? (Date.now() - Date.parse(row.scoredAt)) / 3_600_000 : Infinity;
  if (row && ageHours < 48) return { score: row.churnProbability, source: "batch" };
  return { score: 0.05, source: "default" }; // new or unscored customer: use the base rate
}
```

Three properties make this robust. Writes are keyed by run and customer, so retries are [idempotent](https://en.wikipedia.org/wiki/Idempotence). The checkpoint lets a failed job resume instead of starting over. And the validate-then-publish step means a broken model or a half-empty input table never reaches consumers; they keep reading yesterday's run.

## When to use

- You need predictions for a large, known set of inputs (all customers, all products, all user-item pairs worth recommending).
- Consumers can tolerate predictions that are hours or a day old.
- The same predictions are used by several consumers, or by analysts who need them in the warehouse.
- The model is expensive enough that scoring in large batches on dedicated hardware is much cheaper than scoring per request.
- Real-time requests should be served by a cheap lookup instead of model inference, to keep tail latency low.

## When to not use

- Inputs exist only at request time: a search query, a just-uploaded photo, a transaction being authorized. Use a [Stateless Serving Function](../stateless-serving-function/).
- Freshness matters within minutes. A fraud score computed last night is useless for a card that was stolen this morning.
- The input space is too large to enumerate, for example every possible pair of user and query. Precompute candidates in batch and score them online instead.
- Only a tiny fraction of precomputed predictions are ever read. You pay to score millions of records that nobody looks at.
- You need predictions that reflect the user's latest action in a session, such as "people who just added this item to the cart".

## Trade-offs

| Pros | Cons |
| --- | --- |
| Very high throughput at low cost per prediction, using spot or idle capacity | Predictions are stale between runs |
| Reads are simple key lookups with predictable, low latency | Cannot score inputs that did not exist at run time |
| One consistent set of results for every consumer and for analytics | Computes predictions that may never be read |
| Failures are contained: a bad run is not published and yesterday's results remain | Long jobs need checkpointing, idempotent writes, and orchestration |
| Takes inference load off online infrastructure | Results storage grows and needs retention policies per run |

The central tension is freshness against cost. Running the job more often keeps predictions current and multiplies compute spend; running it less often saves money and lets predictions go stale. Many systems resolve it by combining both modes, much as the [Lambda Architecture](../lambda-architecture/) combines a batch layer with a speed layer: batch-score everything nightly, then refresh the subset whose inputs changed during the day with an online model or a small incremental job.

## Implementation notes

- **Pin the model version per run.** A run must use exactly one model version, recorded with every row. Mixing versions mid-run makes results impossible to interpret.
- **Read the same features that training used.** Reading from a feature store's offline tables, or using the shared transformation code, avoids training-serving skew.
- **Batch aggressively.** Inference on batches of hundreds or thousands is far more efficient than one at a time, especially on GPUs. Tune batch size against memory.
- **Make writes idempotent and runs atomic.** Key staged rows by run and input identifier, and publish by swapping a pointer, a view, or a table alias.
- **Validate before publishing.** Check row counts, null rates, and the score distribution against the previous run. A sudden jump in mean score is often an upstream data bug, not a change in the world.
- **Score only what changed, when you can.** Incremental scoring of inputs whose features changed since the last run can cut cost dramatically; do a full rescore when the model changes.
- **Keep the scored inputs.** Storing the features used alongside each prediction is what allows later comparison with outcomes for [Continued Model Evaluation](../continued-model-evaluation/).
- **Orchestrate in the pipeline.** Batch scoring belongs in the [ML Pipeline](../ml-pipeline/), downstream of training and feature computation, with retries and alerts.

## Known uses

- Amazon SageMaker Batch Transform runs a model over a dataset in Amazon S3 without a persistent endpoint.
- Azure Machine Learning batch endpoints run scoring jobs over large data in parallel on compute clusters.
- Google Cloud offers batch prediction jobs for Vertex AI models, and BigQuery ML's `ML.PREDICT` function scores tables directly with SQL.
- Spark and Apache Beam pipelines commonly apply models to whole tables, often loading the model once per worker.
- Recommender systems frequently precompute candidate recommendations for each user in batch, then rank or filter them online.

## Related patterns

- [Stateless Serving Function](../stateless-serving-function/): the online counterpart; use it when inputs arrive at request time or freshness matters.
- [Two-Phase Predictions](../two-phase-predictions/): can use batch serving as its second phase when detailed results can wait.
- [Lambda Architecture](../lambda-architecture/): combines batch results with a real-time layer, a common way to patch batch staleness.
- [Materialized View](../materialized-view/): the general idea behind a store of precomputed predictions.
- [Competing Consumers](../competing-consumers/): how scoring work is distributed across many workers.
- [ML Pipeline](../ml-pipeline/): the orchestrated workflow in which batch scoring is one step.
- [Feature Store](../feature-store/): the consistent source of features for batch and online scoring.
- [Continued Model Evaluation](../continued-model-evaluation/): joins stored predictions with later outcomes to track accuracy.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, chapter 5, "Batch Serving". <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Jeffrey Dean and Sanjay Ghemawat, "MapReduce: Simplified Data Processing on Large Clusters", OSDI 2004. <https://www.usenix.org/legacy/events/osdi04/tech/dean.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 10, "Batch Processing".
- Nathan Marz and James Warren, *Big Data: Principles and Best Practices of Scalable Realtime Data Systems*, Manning, 2015.
- Microsoft, "What are batch endpoints?", Azure Machine Learning documentation. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-endpoints-batch>
- Amazon Web Services, "Batch transform for inference with Amazon SageMaker AI". <https://docs.aws.amazon.com/sagemaker/latest/dg/batch-transform.html>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022, chapter 7, "Model Deployment and Prediction Service". <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
- Wikipedia, "Batch processing". <https://en.wikipedia.org/wiki/Batch_processing>
