---
title: Lambda Architecture
slug: lambda-architecture
category: data
kind: pattern
summary: Process an immutable master dataset twice, with a slow, accurate batch layer and a fast, approximate speed layer, and merge their views at query time.
aliases:
  - Lambda
tags:
  - big-data
  - stream-processing
  - batch-processing
  - analytics
related:
  - kappa-architecture
  - stream-processing
  - mapreduce
  - event-sourcing
  - materialized-view
  - data-lake
  - data-lakehouse
  - command-query-responsibility-segregation
---

# Lambda Architecture

## Summary

The Lambda Architecture, described by Nathan Marz, computes results over big data with two parallel paths. A batch layer periodically recomputes complete, accurate views from an immutable log of all data ever received. A speed layer processes only recent data, incrementally and with low latency, to cover the hours the batch layer has not yet reached. A serving layer answers queries by merging the batch view with the real-time view.

## Also known as

Lambda. The name is unrelated to AWS Lambda or to lambda expressions in programming languages, although the pattern does lean on a functional idea: every view is a pure function of all the data.

## Intent

Provide low-latency answers over very large, continuously growing datasets while keeping the system robust to human and software errors, by making the authoritative result a pure recomputation from immutable raw data and confining fast, incremental, error-prone processing to a small, disposable window.

## Problem

An advertising platform must show each advertiser how many impressions and clicks their campaigns received, by hour, over the last 90 days. Traffic is around a million events per second. Advertisers expect today's numbers to update within seconds, and they are billed from the same numbers, so the totals must be right.

The first design used an incremental stream processor that updated counters in a database for every event. It was fast, and it went wrong in exactly the ways incremental systems go wrong. A deployment with a bug double-counted clicks for two hours; the corrupted counters could not be repaired because the raw events had not been kept. A network partition caused retries that were applied twice. Every schema change required a careful in-place migration of billions of mutable counters.

A pure batch design, recomputing everything from raw logs every few hours with [MapReduce](../mapreduce/), would be correct and repairable but hours behind, which the product cannot accept.

## Context and forces

- **Latency versus correctness.** Users want fresh numbers; billing wants exact ones.
- **Human fault tolerance.** Bugs will ship. If the only copy of the truth is mutable state that a bug corrupted, recovery is impossible.
- **Scale.** Data volume rules out recomputing everything on every query.
- **Tooling of the time.** When the pattern was described (around 2011), stream processors such as [Apache Storm](https://en.wikipedia.org/wiki/Apache_Storm) offered at-least-once delivery and little support for exactly-once state or reprocessing, while [Apache Hadoop](https://en.wikipedia.org/wiki/Apache_Hadoop) batch jobs were reliable but slow.
- **Operational cost.** Every additional processing path must be built, deployed, monitored, and kept consistent with the others.

## Solution

Split the system into three layers around an immutable master dataset.

- **Batch layer.** Stores the master dataset: every raw event, append-only, never updated. Periodically runs [batch processing](https://en.wikipedia.org/wiki/Batch_processing) jobs that recompute batch views from scratch, as pure functions of all the data. Because recomputation starts from raw data each time, a bug is fixed by correcting the code and rerunning.
- **Serving layer.** Indexes and serves the batch views for random reads. It is bulk-loaded by the batch layer and swapped atomically when a new batch view is ready, so it needs no random writes.
- **Speed layer.** Consumes the same event stream with [stream processing](../stream-processing/) and maintains real-time views covering only data newer than the last completed batch run. Its views are incremental and may be approximate. When a batch run catches up, the corresponding speed-layer state is discarded, so any error in it is short-lived.

A query merges the two: result = merge(batch view, real-time view). The fundamental equation from Marz and Warren's book is query = function(all data), with the batch and speed layers as two ways of computing that function over different time ranges.

## Structure

```mermaid
flowchart LR
    E[Event stream] --> M[(Master dataset: immutable, append-only)]
    E --> SL[Speed layer: incremental stream processing]
    M --> BL[Batch layer: recompute views from all data]
    BL --> SV[(Serving layer: batch views)]
    SL --> RT[(Real-time views)]
    Q[Query] --> SV
    Q --> RT
    SV --> MG{Merge}
    RT --> MG
    MG --> A[Answer]
```

Every event goes to two places: appended to the master dataset and processed by the speed layer. The batch layer runs on a schedule; each run produces views complete up to a horizon timestamp. The speed layer covers everything after that horizon. At query time, the serving layer returns batch results up to the horizon and adds real-time results after it. When the next batch run finishes, the horizon moves forward and the speed layer drops the state it no longer needs.

## Example

The TypeScript below shows the query-side logic that makes Lambda work, for counting campaign clicks per hour: a batch view with a horizon, a speed layer that counts only events after the horizon and expires state when the horizon moves, and a query that merges them. The batch computation itself would run as a Spark or MapReduce job over the master dataset; here it is a pure function so its role is clear.

```typescript
interface ClickEvent {
  eventId: string;
  campaignId: string;
  occurredAt: number; // epoch milliseconds
}

type HourKey = `${string}@${number}`; // campaignId@hourStartMs

const HOUR = 3_600_000;
const hourOf = (ms: number): number => Math.floor(ms / HOUR) * HOUR;
const keyOf = (campaignId: string, hourStart: number): HourKey => `${campaignId}@${hourStart}`;

interface BatchView {
  horizon: number; // complete for every event with occurredAt < horizon
  counts: ReadonlyMap<HourKey, number>;
}

/** Batch layer: a pure function of the whole master dataset. Rerun to fix bugs. */
function computeBatchView(masterDataset: Iterable<ClickEvent>, horizon: number): BatchView {
  const seen = new Set<string>();
  const counts = new Map<HourKey, number>();
  for (const e of masterDataset) {
    if (e.occurredAt >= horizon || seen.has(e.eventId)) continue; // exact dedupe
    seen.add(e.eventId);
    const k = keyOf(e.campaignId, hourOf(e.occurredAt));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return { horizon, counts };
}

/** Speed layer: incremental, recent data only, disposable. */
class SpeedLayer {
  private counts = new Map<HourKey, number>();
  private horizon = 0;

  onEvent(e: ClickEvent): void {
    if (e.occurredAt < this.horizon) return; // batch layer already owns this range
    const k = keyOf(e.campaignId, hourOf(e.occurredAt));
    this.counts.set(k, (this.counts.get(k) ?? 0) + 1); // at-least-once: may overcount briefly
  }

  /** Called when a new batch view is published; drops state the batch now covers. */
  advanceHorizon(horizon: number): void {
    this.horizon = horizon;
    for (const k of this.counts.keys()) {
      const hourStart = Number(k.slice(k.lastIndexOf("@") + 1));
      if (hourStart + HOUR <= horizon) this.counts.delete(k);
    }
  }

  countFor(campaignId: string, hourStart: number): number {
    return this.counts.get(keyOf(campaignId, hourStart)) ?? 0;
  }
}

class ServingLayer {
  private view: BatchView = { horizon: 0, counts: new Map() };

  constructor(private readonly speed: SpeedLayer) {}

  publish(view: BatchView): void {
    this.view = view; // atomic swap of the whole batch view
    this.speed.advanceHorizon(view.horizon);
  }

  /** Merge: batch is authoritative before the horizon, speed covers the rest. */
  clicks(campaignId: string, fromHour: number, toHour: number): Map<number, number> {
    const result = new Map<number, number>();
    for (let h = hourOf(fromHour); h <= hourOf(toHour); h += HOUR) {
      const fromBatch = this.view.counts.get(keyOf(campaignId, h)) ?? 0;
      const fromSpeed = h + HOUR > this.view.horizon ? this.speed.countFor(campaignId, h) : 0;
      result.set(h, fromBatch + fromSpeed);
    }
    return result;
  }
}

// Usage
const master: ClickEvent[] = [];
const speed = new SpeedLayer();
const serving = new ServingLayer(speed);

function ingest(e: ClickEvent): void {
  master.push(e);     // in production: append to the data lake
  speed.onEvent(e);   // in production: a stream processor consuming the same topic
}

function nightlyBatch(now: number): void {
  const horizon = hourOf(now); // only whole hours, so each hour has one owner
  serving.publish(computeBatchView(master, horizon));
}

const t0 = Date.UTC(2026, 11, 10, 9);
ingest({ eventId: "e1", campaignId: "winter-sale", occurredAt: t0 + 60_000 });
ingest({ eventId: "e1", campaignId: "winter-sale", occurredAt: t0 + 60_000 }); // duplicate delivery
ingest({ eventId: "e2", campaignId: "winter-sale", occurredAt: t0 + HOUR + 5_000 });

console.log(serving.clicks("winter-sale", t0, t0 + HOUR)); // speed layer: 2 then 1 (overcounted)
nightlyBatch(t0 + HOUR + 10_000);
console.log(serving.clicks("winter-sale", t0, t0 + HOUR)); // batch fixed the first hour: 1 then 1
```

The duplicate delivery shows the pattern's promise in miniature. The speed layer overcounts the first hour because it cannot afford exact deduplication across all history. When the batch run passes that hour, the batch view's exact count replaces it, and the speed layer drops its now-redundant state. The error lived only until the next batch.

## When to use

- You need both low-latency results and exact, reproducible results over the same large dataset, and your streaming stack cannot provide exactly-once, reprocessable state on its own.
- Batch recomputation from raw data is your main defense against bugs, and you want fresh numbers in between runs.
- The batch logic already exists (for example in a mature Spark or SQL pipeline) and you are adding a real-time view for the latest hours.
- Approximate real-time numbers are acceptable as long as they are corrected later, for example dashboards that show "provisional" values for today.

## When to not use

- Your stream processor supports exactly-once state, event-time windows, and replay from a retained log. Then a single streaming path, the [Kappa Architecture](../kappa-architecture/), gives the same correctness with one codebase.
- Batch latency is acceptable. If results a few hours old are fine, run only the batch layer.
- The team cannot maintain two implementations of the same business logic and keep them consistent. Divergence between batch and speed code is the most common Lambda failure.
- Your platform is a [Data Lakehouse](../data-lakehouse/) whose tables accept streaming writes and serve batch reads; one pipeline with incremental processing usually covers both needs.
- Data volumes are modest enough that a single database with [materialized views](../materialized-view/) can answer queries quickly.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Immutable master dataset makes errors recoverable by recomputation | Same logic implemented twice, in two frameworks, which drift apart |
| Low-latency results from the speed layer | Merge logic at query time adds complexity and subtle boundary bugs |
| Speed-layer errors are temporary; batch overwrites them | Two systems to deploy, monitor, scale, and pay for |
| Batch views are simple to serve (bulk load, no random writes) | Real-time numbers can visibly change when batch results replace them |
| Works with streaming tools that lack exactly-once guarantees | Much of its original motivation has been removed by newer stream processors |

The central tension is between correctness through recomputation and the cost of doing the work twice. Lambda accepts a double implementation to get both freshness and a reliable path to correct answers. Jay Kreps's 2014 critique, which introduced the Kappa Architecture, argued that the batch path exists only because stream processors were weak, and that a stream processor able to replay a retained log can do both jobs. Since then, engines such as [Apache Flink](https://en.wikipedia.org/wiki/Apache_Flink) and Spark Structured Streaming have made that argument stronger. Lambda remains reasonable when you already own a trusted batch pipeline and need only a thin, disposable speed layer on top.

## Implementation notes

- **Share business logic.** Write the core transformations once and run them in both layers, for example with a framework that supports batch and streaming from the same code (Apache Beam, Spark), or by generating both from a declarative definition.
- **Define the horizon precisely.** Batch views must state exactly which events they include. Align horizons to whole windows, as the example does with hours, so that no window is split between layers.
- **Choose event time over processing time.** Late events must land in the correct window; the batch layer handles them naturally, and the speed layer needs a policy for them.
- **Make the master dataset immutable and complete.** Store raw events, never aggregates. A [Data Lake](../data-lake/) raw zone or a long-retention log is the usual home.
- **Swap batch views atomically.** Publish a new version and switch readers to it; never update a serving view in place.
- **Reconcile continuously.** Compare speed-layer results with batch results once batch catches up, and alert on drift. That measures how much users see their numbers change.

## Known uses

- Nathan Marz developed the ideas while building analytics at BackType and Twitter, where he also created Apache Storm, and described them in a 2011 blog post and the book *Big Data* with James Warren.
- Many Hadoop-era analytics platforms paired Hadoop or Spark batch jobs with Storm, Samza, or Spark Streaming speed layers; Microsoft's Azure Architecture Center describes the Lambda and Kappa architectures as reference big data designs.
- Systems such as Apache Druid, which combine historical segments built in batch with real-time ingestion of recent data, follow the same batch-plus-realtime merge at query time.

## Related patterns

- [Kappa Architecture](../kappa-architecture/): removes the batch layer and reprocesses by replaying the log through the stream processor.
- [Stream Processing](../stream-processing/): the technique the speed layer uses.
- [MapReduce](../mapreduce/): the classic engine for the batch layer.
- [Event Sourcing](../event-sourcing/): the same idea at application scale: an immutable event log as the source of truth, with views derived from it.
- [Materialized View](../materialized-view/): batch and real-time views are materialized views over the master dataset.
- [Data Lake](../data-lake/): the usual store for the master dataset.
- [Data Lakehouse](../data-lakehouse/): a platform that lets one table serve streaming and batch, reducing the need for two paths.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): also separates the write model (immutable facts) from precomputed read models.

## References and further reading

- Nathan Marz and James Warren, *Big Data: Principles and best practices of scalable realtime data systems*, Manning, 2015. <https://www.manning.com/books/big-data>
- Nathan Marz, "How to beat the CAP theorem", 2011. <http://nathanmarz.com/blog/how-to-beat-the-cap-theorem.html>
- Jay Kreps, "Questioning the Lambda Architecture", O'Reilly Radar, 2014. <https://www.oreilly.com/radar/questioning-the-lambda-architecture/>
- Microsoft, "Big data architectures", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/databases/guide/big-data-architectures>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 11 discusses the Lambda architecture and unifying batch and stream processing. <https://dataintensive.net/>
- Tyler Akidau, Slava Chernyak, and Reuven Lax, *Streaming Systems*, O'Reilly, 2018.
- Wikipedia, "Lambda architecture". <https://en.wikipedia.org/wiki/Lambda_architecture>
