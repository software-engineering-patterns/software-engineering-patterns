---
title: Kappa Architecture
slug: kappa-architecture
category: data
kind: pattern
summary: Treat an immutable, replayable log as the system of record and run every computation, live and historical, through one stream processing path.
aliases:
  - Log-centric architecture
tags:
  - streaming
  - event-log
  - data-pipelines
  - reprocessing
related:
  - lambda-architecture
  - stream-processing
  - event-sourcing
  - change-data-capture
  - materialized-view
  - windowing-stream-processing
  - watermark-stream-processing
  - command-query-responsibility-segregation
---

# Kappa Architecture

## Summary

Kappa Architecture keeps all incoming data in a durable, append-only log and derives every output from that log with a single stream processing job. When the logic changes, you do not run a separate batch system: you start a new version of the same job from the beginning of the log, let it catch up, and switch readers over to its output. One codebase, one processing model, and history is just a stream you read from an earlier offset.

## Also known as

Log-centric architecture. Jay Kreps coined the name "Kappa" in 2014 as a deliberate contrast to the [Lambda Architecture](../lambda-architecture/), and people often describe the idea simply as "reprocessing from the log".

## Intent

Get both low-latency results and correct, recomputable history from one processing path, so that you maintain a single implementation of your business logic instead of two that drift apart.

## Problem

Suppose you run an online marketplace and need a seller dashboard showing revenue per seller per hour, updated within seconds. You also need those numbers to be right: refunds arrive late, a bug in currency conversion gets fixed, and finance wants last quarter recomputed with the corrected rule.

The classic answer, Lambda Architecture, runs two systems side by side. A batch layer (say, nightly Spark jobs over the data lake) recomputes everything from raw data and is treated as the truth. A speed layer (a streaming job) produces approximate, recent numbers until the batch catches up. A serving layer merges the two.

After a year, the team has two implementations of "revenue per seller per hour" in two frameworks with two test suites. The streaming version handles refunds one way and the batch version another. Every change ships twice, and the dashboard occasionally jumps when the batch view replaces the speed view. Debugging a discrepancy means reading both codebases and asking which one is wrong. The batch layer exists mainly because nobody trusted the streaming job to be reprocessable.

The question Kappa asks is simple: if your stream processor can read the full history and produce correct results, why keep the batch layer at all?

## Context and forces

- **One logic, one place.** Duplicated business logic across batch and streaming code drifts, and the drift shows up as numbers that disagree.
- **Low latency matters.** Users expect seconds, not tomorrow morning.
- **Logic changes.** Bugs get fixed and definitions change, so you must be able to recompute history with new code.
- **Storage is cheap; compute at replay time is not free.** Keeping months or years of raw events in a log is affordable, but replaying them takes time and capacity.
- **Ordering and late data are real.** Events arrive out of order, and a correct streaming job must handle that with event time, windows, and watermarks.
- **Operational simplicity versus specialist tools.** One stack is easier to run, but some workloads (large ad hoc joins, model training) are more natural in batch engines.

## Solution

Make an immutable, partitioned, replayable log the source of truth, and treat every derived dataset as a [materialized view](../materialized-view/) of that log computed by a stream processor.

The participants are:

- **Event log**: a durable, ordered, append-only log (for example Apache Kafka or Apache Pulsar) with retention long enough to rebuild everything you care about, either by keeping events indefinitely or by using log compaction for keyed data.
- **Producers**: services that append facts to the log, often through [Change Data Capture](../change-data-capture/) or the [Transactional Outbox](../transactional-outbox/).
- **Stream processing job**: one versioned implementation of the business logic, reading from the log and writing results. It works in event time and is deterministic, so replaying the same input yields the same output.
- **Serving store**: a database, search index, or cache that holds the job's output tables for readers.
- **Version switch**: the mechanism (a config value, a database view, an alias) that tells readers which output table is current.

Reprocessing works like this. To change the logic, you deploy job version 2 alongside version 1. Version 2 starts at offset zero (or at the oldest offset you need) and writes to a new output table. When it has caught up to the head of the log, you point readers at the new table, then stop version 1 and drop its output. Nothing is mutated in place, so rollback means pointing readers back.

## Structure

```mermaid
flowchart LR
    P1[Order service] --> L[(Immutable event log)]
    P2[Refund service] --> L
    L --> J1[Job v1: live]
    L --> J2[Job v2: replaying from offset 0]
    J1 --> T1[(revenue_v1)]
    J2 --> T2[(revenue_v2)]
    T1 --> A{Current alias}
    T2 -.after catch-up.-> A
    A --> D[Seller dashboard]
```

Producers append facts to the log and never update them. Job v1 serves current traffic. When the logic changes, Job v2 replays the same log into a fresh table. The alias flips once v2 is caught up, and readers never see a half-built table. The dotted edge is the only coordination step in the whole design.

## Example

The application-side TypeScript below is a deterministic, versioned stream job. It consumes order and refund events, aggregates revenue per seller per hour in event time, and writes idempotent upserts into a versioned output table. The same code serves live traffic and full replays; only the starting offset and output table differ.

```typescript
type MarketplaceEvent =
  | { type: "OrderPaid"; eventId: string; sellerId: string; amountCents: number; currency: string; occurredAt: string }
  | { type: "OrderRefunded"; eventId: string; sellerId: string; amountCents: number; currency: string; occurredAt: string };

interface LogRecord {
  partition: number;
  offset: bigint;
  value: MarketplaceEvent;
}

interface EventLog {
  read(topic: string, fromOffset: "earliest" | "committed", groupId: string): AsyncIterable<LogRecord>;
  commit(groupId: string, partition: number, offset: bigint): Promise<void>;
}

interface RevenueStore {
  upsertHourly(table: string, sellerId: string, hourStart: string, deltaCents: number, eventId: string): Promise<void>;
  setCurrentTable(alias: string, table: string): Promise<void>;
  lagBehindHead(groupId: string): Promise<number>;
}

interface FxRates {
  toUsdCents(amountCents: number, currency: string, at: Date): number;
}

const JOB_VERSION = 2; // bump when the logic changes; v2 fixed refund currency conversion

function hourBucket(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

// Pure and deterministic: same event in, same delta out, live or during replay.
export function revenueDelta(event: MarketplaceEvent, fx: FxRates): { sellerId: string; hour: string; cents: number } {
  const at = new Date(event.occurredAt); // event time, never wall-clock time
  const usd = fx.toUsdCents(event.amountCents, event.currency, at);
  const sign = event.type === "OrderRefunded" ? -1 : 1;
  return { sellerId: event.sellerId, hour: hourBucket(event.occurredAt), cents: sign * usd };
}

export async function runRevenueJob(log: EventLog, store: RevenueStore, fx: FxRates, replay: boolean): Promise<void> {
  const groupId = `seller-revenue-v${JOB_VERSION}`;
  const table = `seller_revenue_hourly_v${JOB_VERSION}`;
  let processed = 0;

  for await (const record of log.read("marketplace-events", replay ? "earliest" : "committed", groupId)) {
    const delta = revenueDelta(record.value, fx);
    // The store deduplicates on eventId, so a redelivered event is a no-op.
    await store.upsertHourly(table, delta.sellerId, delta.hour, delta.cents, record.value.eventId);

    if (++processed % 1_000 === 0) {
      await log.commit(groupId, record.partition, record.offset + 1n);
      if (replay && (await store.lagBehindHead(groupId)) < 100) {
        await store.setCurrentTable("seller_revenue_hourly", table); // cut readers over once caught up
        replay = false;
      }
    }
  }
}
```

A few details carry the pattern. `revenueDelta` uses `occurredAt`, not `Date.now()`, so a replay months later puts each event in the same hour bucket. The exchange rate is looked up as of the event time, which is why fixing the conversion bug in v2 produces corrected history. Writes are [idempotent](https://en.wikipedia.org/wiki/Idempotence), keyed on `eventId` (see [Idempotent Receiver](../idempotent-receiver/)), so at-least-once delivery during replay cannot double-count. And the cut-over happens through an alias, never by rewriting v1's table.

In infrastructure terms, the topic `marketplace-events` needs retention that covers your full recompute horizon, enough partitions to replay in parallel, and a consumer group per job version so v1 and v2 keep independent offsets.

## When to use

- Your derived data can be expressed as a function of an ordered event history, and the same logic serves both "now" and "recompute everything".
- You already run, or are willing to run, a durable log with long retention as core infrastructure.
- You have a Lambda Architecture whose batch and speed layers keep disagreeing and you want one implementation.
- Latency requirements are seconds to minutes, and correctness requirements include recomputing history after logic changes.
- Your outputs are views that can be rebuilt side by side and swapped, such as dashboards, search indexes, feature tables, or read models.

## When to not use

- Most of your workload is ad hoc analysis over large historical datasets (complex joins, exploratory SQL). A warehouse or [Data Lakehouse](../data-lakehouse/) fits better.
- Replaying the full history would take days and you cannot afford parallel capacity for two job versions; consider snapshots plus partial replay, or keep a batch path.
- The source of truth is a mutable relational database that nobody will turn into an event stream, and daily freshness is enough. A scheduled [Extract, Transform, Load](../extract-transform-load/) job is simpler.
- Your logic depends on external state that cannot be reproduced at replay time (for example, calling a live pricing API), so a replay would not yield the same answer.
- Regulations require deleting personal data from history, and you have no plan for crypto-shredding or compaction to honor that in an immutable log.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One implementation of business logic instead of two | Requires long log retention and enough throughput to replay quickly |
| Low-latency outputs and correct history from the same code | Replays compete with live traffic unless you provision extra capacity |
| Logic changes become "deploy v2, replay, flip alias", with easy rollback | Stream jobs must be deterministic and event-time aware, which takes discipline |
| Derived stores are disposable, so you can add new views cheaply | Some batch-shaped workloads are clumsy as streams |
| Clear lineage: every output is a function of the log | Deleting data from an immutable log is hard |

The central tension is between simplicity of code and cost of reprocessing. Kappa removes the second codebase, but it moves the burden onto the log and the stream processor: the log must hold enough history, and the processor must replay it fast enough that a logic change is a routine afternoon, not a week-long project. Measure your replay throughput early. If a full replay is quick, Kappa is usually a clear win; if it is painfully slow, invest in snapshots, compaction, and parallelism before you delete the batch layer.

## Implementation notes

- **Use event time everywhere.** Bucketing by processing time makes replays produce different results. Pair event time with [Windowing](../windowing-stream-processing/) and [Watermark](../watermark-stream-processing/) to handle late arrivals.
- **Version jobs, consumer groups, and output tables together.** A shared name makes side-by-side replay impossible.
- **Keep external lookups reproducible.** If enrichment data changes over time (exchange rates, product catalogs), put it in the log too, or look it up as of the event time.
- **Plan retention explicitly.** Either keep raw events forever in tiered storage, or use log compaction for entity-keyed topics and accept that you can rebuild only latest state, not every intermediate value.
- **Throttle replays.** A replay reads at full speed and can starve live consumers of broker bandwidth. Use quotas or a separate cluster for historical reads.
- **Test with recorded streams.** Feed a fixed sequence of events to the pure transformation and assert outputs. Then replay the same sequence shuffled within your allowed lateness to prove order-insensitivity.
- **Handle personal data.** Encrypt personal fields with per-subject keys so you can "forget" a person by deleting the key, a technique often called crypto-shredding.

## Known uses

- LinkedIn, where Jay Kreps and colleagues built Apache Kafka and Apache Samza around the idea of the log as a unifying abstraction.
- Apache Kafka Streams and ksqlDB, which treat tables as materializations of changelog topics that can be rebuilt by replaying them.
- Apache Flink, whose documentation positions it for both unbounded and bounded streams with one API, the processing model Kappa relies on.
- Uber has described Kappa-style backfills for streaming pipelines on its engineering blog, reusing streaming jobs over historical data instead of maintaining separate batch code.

## Related patterns

- [Lambda Architecture](../lambda-architecture/): the two-path design that Kappa replaces with a single streaming path.
- [Stream Processing](../stream-processing/): the processing model Kappa is built on; Kappa is an architecture decision about making it the only path.
- [Event Sourcing](../event-sourcing/): the same "log is the truth, state is derived" idea applied inside one service rather than across an analytics platform.
- [Change Data Capture](../change-data-capture/): the usual way to turn existing databases into the event log Kappa needs.
- [Materialized View](../materialized-view/): every Kappa output is one, rebuilt by replaying the log.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): read models in CQRS are often maintained Kappa-style.
- [Windowing](../windowing-stream-processing/) and [Watermark](../watermark-stream-processing/): the tools that make event-time aggregation correct during both live processing and replay.

## References and further reading

- Jay Kreps, "Questioning the Lambda Architecture", O'Reilly Radar, 2014. The article that named Kappa. <https://www.oreilly.com/radar/questioning-the-lambda-architecture/>
- Jay Kreps, "The Log: What every software engineer should know about real-time data's unifying abstraction", LinkedIn Engineering blog, 2013.
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly Media, 2014. <https://www.oreilly.com/library/view/i-heart-logs/9781491909379/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 11, "Stream Processing". <https://dataintensive.net/>
- Tyler Akidau, Slava Chernyak, and Reuven Lax, *Streaming Systems*, O'Reilly Media, 2018. <https://www.oreilly.com/library/view/streaming-systems/9781491983867/>
- Nathan Marz and James Warren, *Big Data: Principles and best practices of scalable realtime data systems*, Manning, 2015. The source of Lambda Architecture, useful for the contrast. <https://www.manning.com/books/big-data>
- Microsoft, "Big data architectures", Azure Architecture Center, which describes both Lambda and Kappa. <https://learn.microsoft.com/en-us/azure/architecture/databases/guide/big-data-architectures>
- Apache Kafka documentation, "Kafka Streams". <https://kafka.apache.org/documentation/streams/>
- Wikipedia, "Lambda architecture", which also covers the Kappa alternative. <https://en.wikipedia.org/wiki/Lambda_architecture>
