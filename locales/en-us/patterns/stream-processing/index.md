---
title: Stream Processing
slug: stream-processing
category: data
kind: pattern
summary: Compute results continuously over unbounded streams of events as they arrive, keeping state between events, instead of waiting to process stored data in batches.
aliases:
  - Event stream processing
  - Streaming
  - Dataflow processing
tags:
  - streaming
  - real-time
  - event-driven
  - stateful-processing
related:
  - kappa-architecture
  - lambda-architecture
  - windowing-stream-processing
  - watermark-stream-processing
  - mapreduce
  - event-driven-consumer
  - change-data-capture
  - backpressure
---

# Stream Processing

## Summary

Stream processing treats data as an unbounded sequence of events and computes over it continuously: filtering, enriching, joining, and aggregating each event moments after it happens. A stream processor keeps state (counts, sessions, lookup tables) between events, partitions that state by key across workers, and checkpoints it so that failures do not lose or double-count results. It turns "what happened yesterday" questions into "what is happening now" answers.

## Also known as

Event stream processing, streaming, dataflow processing. [Complex event processing](https://en.wikipedia.org/wiki/Complex_event_processing) is a related specialty focused on detecting patterns across events.

## Intent

Produce correct, low-latency results from data that never stops arriving, by processing each event incrementally and maintaining durable, partitioned state, rather than repeatedly recomputing over stored data.

## Problem

A payments company wants to block card-testing fraud: an attacker who has stolen a list of card numbers tries each with a small purchase to see which work. The signal is clear in hindsight: dozens of authorization attempts on one card, or from one device, within a few minutes, most of them declined.

The current setup copies authorization records into the warehouse every hour, and a [batch job](https://en.wikipedia.org/wiki/Batch_processing) flags suspicious cards. By the time it runs, the attacker has finished and moved on. Running the batch job every minute does not help much: it rescans an ever-growing table, costs a fortune, and still misses attacks that straddle two runs.

A first attempt at "real time" is a consumer that reads authorization events from a queue and keeps per-card counters in a hash map. It works in testing. In production, a deployment restarts the process and every counter resets to zero. Events from a mobile app arrive minutes late after a network outage and are counted in the wrong five-minute bucket. One instance cannot keep up with peak traffic, and splitting the work across three instances breaks the counts, because events for the same card go to different instances.

The team needs continuous computation with state that survives restarts, scales by key, and respects when events actually happened.

## Context and forces

- **Latency has business value.** Fraud, inventory, pricing, and monitoring decisions lose value by the minute.
- **The data is unbounded.** There is no "end of input" at which to compute a final answer.
- **State is necessary.** Aggregations, joins, and pattern detection need memory of past events.
- **Failures happen mid-stream.** Restarts must not lose state or double-count events.
- **Events arrive late and out of order.** Mobile clients, retries, and partitions all reorder events.
- **Throughput grows.** The processor must scale out without breaking per-key correctness.
- **Results may need correction.** A count emitted early may change when late events arrive.

## Solution

Model processing as a graph of operators that consume one or more input streams and produce output streams, and run that graph continuously on a framework that manages state, partitioning, time, and recovery.

The participants are:

- **Durable input stream**: an ordered, partitioned, replayable log (Apache Kafka, Amazon Kinesis, Apache Pulsar), often fed by applications directly or by [Change Data Capture](../change-data-capture/).
- **Operators**: stateless ones (map, filter, enrich) and stateful ones (aggregate, join, deduplicate, detect patterns).
- **Keyed partitioning**: events are routed by key (card number, order ID) so that all events for one key reach the same operator instance and its state.
- **State store**: local, fast state per key (in memory or an embedded store such as RocksDB), backed up through periodic checkpoints or a changelog.
- **Time handling**: operators work in *event time*, the time an event happened, rather than *processing time*. [Windowing](../windowing-stream-processing/) groups events into finite buckets, and [Watermarks](../watermark-stream-processing/) estimate when a window is complete enough to emit.
- **Checkpointing**: the processor periodically and atomically records its input offsets together with its state, so on failure it restores both and replays from the saved offsets. Combined with idempotent or transactional sinks, this yields effectively-once results.
- **Sinks**: databases, caches, topics, or alerting systems that receive results.

The key idea, as Tyler Akidau and colleagues put it in the Dataflow Model, is to separate *what* you compute from *where* in event time, *when* in processing time results are emitted, and *how* later refinements relate to earlier ones.

## Structure

```mermaid
flowchart LR
    A[Card authorizations] --> T[(Partitioned log)]
    T -->|partition by card| P1[Operator instance 1]
    T -->|partition by card| P2[Operator instance 2]
    P1 <--> S1[(Local state: counts per card and window)]
    P2 <--> S2[(Local state)]
    S1 -.checkpoint offsets and state.-> CK[(Checkpoint storage)]
    S2 -.-> CK
    P1 --> O[(Alerts topic)]
    P2 --> O
    O --> B[Blocking service]
```

The log partitions authorizations by card number, so each operator instance sees every event for its cards. Each instance updates local state per card and window and emits an alert when a threshold is crossed. Periodically, each instance writes its input offsets and its state to checkpoint storage as one consistent snapshot. After a crash, a replacement instance loads the last snapshot and resumes reading from the recorded offsets.

## Example

The TypeScript below is a keyed, event-time stream operator for card-testing detection. It uses five-minute tumbling windows, a watermark that tolerates two minutes of lateness, and checkpoints that save state and offsets together. Production systems would run this logic on Apache Flink, Kafka Streams, or a managed service; the structure is the same.

```typescript
interface Authorization {
  authId: string;
  cardFingerprint: string;
  merchantId: string;
  amountCents: number;
  approved: boolean;
  occurredAt: number; // epoch ms, event time from the card network
}

interface CardTestingAlert { cardFingerprint: string; windowStart: number; attempts: number; declineRate: number }

interface WindowState { attempts: number; declines: number; alerted: boolean }

interface Checkpoint {
  offsets: Record<number, string>;                   // partition -> next offset to read
  windows: [string, WindowState][];
  watermark: number;
}

const WINDOW_MS = 5 * 60_000;
const ALLOWED_LATENESS_MS = 2 * 60_000;
const MIN_ATTEMPTS = 8;
const MIN_DECLINE_RATE = 0.6;

export class CardTestingDetector {
  private windows = new Map<string, WindowState>();
  private maxEventTime = 0;
  private watermark = 0;
  private offsets: Record<number, string> = {};

  constructor(private readonly emit: (alert: CardTestingAlert) => Promise<void>,
              private readonly onLate: (a: Authorization) => void) {}

  static restore(cp: Checkpoint, emit: (a: CardTestingAlert) => Promise<void>, onLate: (a: Authorization) => void): CardTestingDetector {
    const d = new CardTestingDetector(emit, onLate);
    d.windows = new Map(cp.windows);
    d.watermark = cp.watermark;
    d.maxEventTime = cp.watermark + ALLOWED_LATENESS_MS;
    d.offsets = { ...cp.offsets };
    return d;
  }

  async process(event: Authorization, partition: number, nextOffset: string): Promise<void> {
    this.offsets[partition] = nextOffset;
    const windowStart = event.occurredAt - (event.occurredAt % WINDOW_MS);

    if (windowStart + WINDOW_MS <= this.watermark) {
      this.onLate(event); // window already closed: send to a side output for audit
      return;
    }

    const key = `${event.cardFingerprint}|${windowStart}`;
    const state = this.windows.get(key) ?? { attempts: 0, declines: 0, alerted: false };
    state.attempts += 1;
    if (!event.approved) state.declines += 1;
    this.windows.set(key, state);

    // Emit early, as soon as the pattern is clear; do not wait for the window to close.
    const declineRate = state.declines / state.attempts;
    if (!state.alerted && state.attempts >= MIN_ATTEMPTS && declineRate >= MIN_DECLINE_RATE) {
      state.alerted = true;
      await this.emit({ cardFingerprint: event.cardFingerprint, windowStart, attempts: state.attempts, declineRate });
    }

    this.advanceWatermark(event.occurredAt);
  }

  private advanceWatermark(eventTime: number): void {
    this.maxEventTime = Math.max(this.maxEventTime, eventTime);
    this.watermark = this.maxEventTime - ALLOWED_LATENESS_MS;
    for (const [key] of this.windows) {
      const windowStart = Number(key.slice(key.lastIndexOf("|") + 1));
      if (windowStart + WINDOW_MS <= this.watermark) this.windows.delete(key); // state cleanup
    }
  }

  checkpoint(): Checkpoint {
    return { offsets: { ...this.offsets }, windows: [...this.windows], watermark: this.watermark };
  }
}

// Usage: one detector per assigned set of partitions, checkpointing every 10 seconds.
interface Consumer {
  assign(offsets: Record<number, string>): Promise<void>;
  records(): AsyncIterable<{ partition: number; nextOffset: string; value: Authorization }>;
}
interface CheckpointStore { load(job: string): Promise<Checkpoint | undefined>; save(job: string, cp: Checkpoint): Promise<void> }
declare const consumer: Consumer;
declare const checkpoints: CheckpointStore;
declare function publishAlert(alert: CardTestingAlert): Promise<void>; // idempotent on (card, windowStart)

const saved = await checkpoints.load("card-testing");
const detector = saved
  ? CardTestingDetector.restore(saved, publishAlert, (e) => console.warn(`late event ${e.authId}`))
  : new CardTestingDetector(publishAlert, (e) => console.warn(`late event ${e.authId}`));
await consumer.assign(saved?.offsets ?? {});

let lastCheckpoint = Date.now();
for await (const record of consumer.records()) {
  await detector.process(record.value, record.partition, record.nextOffset);
  if (Date.now() - lastCheckpoint > 10_000) {
    await checkpoints.save("card-testing", detector.checkpoint()); // offsets and state together
    lastCheckpoint = Date.now();
  }
}
```

Three choices make this correct rather than merely fast. Windows are keyed by event time, so a late mobile event lands in the five-minute bucket when it actually happened. Offsets and state are saved in one checkpoint, so after a crash the detector replays exactly the events that its restored state has not seen. And because replay can re-trigger an alert that was emitted before the crash, `publishAlert` is idempotent on card and window (see [Idempotent Receiver](../idempotent-receiver/)). The watermark here is a simple "max event time minus allowed lateness" heuristic; real frameworks compute it per partition and take the minimum.

## When to use

- Results lose value quickly: fraud detection, alerting, dynamic pricing, inventory reservations, personalization.
- Data arrives continuously and you want incremental computation instead of repeated full recomputation.
- You need to maintain derived views (search indexes, caches, read models) in sync with a stream of changes.
- You are joining or correlating events from several sources within time windows.
- You are building a [Kappa Architecture](../kappa-architecture/), where streaming is the only processing path.

## When to not use

- Hourly or daily freshness is enough; a batch [Extract, Load, Transform](../extract-load-transform/) job is simpler to build, test, and run.
- Each event needs only an independent reaction with no state across events; a plain [Event-Driven Consumer](../event-driven-consumer/) is enough.
- The analysis is exploratory or ad hoc over historical data; a warehouse query or a [MapReduce](../mapreduce/)-style batch job is a better fit.
- Your team cannot yet operate a durable log, a stateful processor, and checkpoint storage; the operational cost is real.
- Exact global ordering across all events is a hard requirement; streams give per-partition order, not total order.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Results in seconds instead of hours | Stateful, distributed, always-on systems are hard to operate |
| Incremental work is cheaper than repeated recomputation | Event time, late data, and windows add conceptual complexity |
| Scales horizontally by key | Hot keys create skew that partitioning cannot fix alone |
| Checkpointed state survives failures with effectively-once results | Effectively-once requires idempotent or transactional sinks end to end |
| Unifies with batch when the processor can replay history | Testing and debugging continuous systems is harder than batch jobs |

The central tension is between latency and completeness. Emit early and you act fast, but on data that may be incomplete; wait for the watermark and you are more complete, but slower, and some data will still be late. Good stream designs make that trade explicit per output: early, speculative results for alerts; final, corrected results for billing; and a side output for anything later than you are willing to wait.

## Implementation notes

- **Pick the key carefully.** Partition by the entity whose state you need. Repartitioning mid-pipeline is possible but costs a network shuffle.
- **Bound your state.** Every stateful operator needs a cleanup rule (window expiry, time-to-live), or memory grows forever.
- **Checkpoint state and offsets atomically.** Saving one without the other causes loss or double-counting.
- **Make sinks idempotent or transactional.** Replays after failure will re-emit recent output.
- **Handle [Backpressure](../backpressure/).** When sinks slow down, the processor must slow its reads rather than buffer without limit.
- **Route late data explicitly.** Send events behind the watermark to a side output so you can measure lateness and tune the allowed delay.
- **Test with controlled time.** Feed events with chosen timestamps and advance the watermark explicitly, rather than relying on wall-clock time.

## Known uses

- Apache Flink, a stateful stream processor with event-time windows, watermarks, and distributed snapshots for exactly-once state.
- Kafka Streams, a Java library that runs stream processing inside ordinary applications, with state backed by changelog topics.
- Google Cloud Dataflow and Apache Beam, which implement the Dataflow Model described by Akidau and colleagues.
- Apache Spark Structured Streaming, which runs streaming queries on the Spark engine.
- Azure Stream Analytics and Amazon Managed Service for Apache Flink, managed services for streaming jobs.

## Related patterns

- [Kappa Architecture](../kappa-architecture/): an architecture that makes stream processing the only processing path, reprocessing history by replaying the log.
- [Lambda Architecture](../lambda-architecture/): pairs a streaming speed layer with a batch layer.
- [Windowing](../windowing-stream-processing/): how a stream processor groups unbounded events into finite buckets for aggregation.
- [Watermark](../watermark-stream-processing/): how a stream processor decides that a window is complete enough to emit.
- [MapReduce](../mapreduce/): the batch counterpart; stream processing applies similar keyed operators continuously.
- [Event-Driven Consumer](../event-driven-consumer/): reacts to messages one at a time without the state, time, and checkpointing machinery.
- [Change Data Capture](../change-data-capture/): turns database changes into streams that processors can consume.
- [Backpressure](../backpressure/): keeps a fast source from overwhelming a slow operator or sink.

## References and further reading

- Tyler Akidau, Slava Chernyak, and Reuven Lax, *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*, O'Reilly Media, 2018. <https://www.oreilly.com/library/view/streaming-systems/9781491983867/>
- Tyler Akidau et al., "The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing", *Proceedings of the VLDB Endowment* 8(12), 2015. <https://www.vldb.org/pvldb/vol8/p1792-Akidau.pdf>
- Tyler Akidau, "The world beyond batch: Streaming 101", O'Reilly Radar, 2015. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 11, "Stream Processing". <https://dataintensive.net/>
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly Media, 2014. <https://www.oreilly.com/library/view/i-heart-logs/9781491909379/>
- Apache Flink documentation. <https://nightlies.apache.org/flink/flink-docs-stable/>
- Apache Kafka documentation, "Kafka Streams". <https://kafka.apache.org/documentation/streams/>
- Wikipedia, "Stream processing". <https://en.wikipedia.org/wiki/Stream_processing>
