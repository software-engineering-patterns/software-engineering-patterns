---
title: Watermark
slug: watermark-stream-processing
category: data
kind: pattern
summary: Track how far event time has progressed in a stream, so operators know when a time window is complete enough to emit and which data counts as late.
aliases:
  - Event-time watermark
  - Low watermark
tags:
  - stream-processing
  - event-time
  - late-data
  - data-engineering
related:
  - windowing-stream-processing
  - stream-processing
  - kappa-architecture
  - lambda-architecture
  - change-data-capture
  - backpressure
---

# Watermark

## Summary

A watermark is a timestamp that flows through a stream processing pipeline alongside the data and asserts "no more events with an event time earlier than this are expected". Operators use it to decide when an event-time window can be closed and its result emitted, and to classify anything that arrives behind it as late. A watermark is a judgment about completeness, not a guarantee, so a good design pairs it with an explicit policy for the stragglers it gets wrong.

## Also known as

Event-time watermark, low watermark. Unrelated to the "high-water mark" used in incremental batch loads (the largest key or timestamp copied so far), although the ideas rhyme: both summarize progress as a single value.

## Intent

Give every operator in a pipeline a shared, monotonically increasing estimate of event-time progress, so that time-based computations can produce results at a predictable moment instead of waiting forever, and so that late data is detected and handled deliberately rather than silently mixed in or lost.

## Problem

A utility company streams readings from two million smart electricity meters into Kafka. Each reading carries the time the meter took it. The billing team wants consumption per meter per 15-minute interval, and grid operators want the same totals per substation within a minute of each interval ending.

The pipeline uses tumbling 15-minute windows over the meter timestamp (see [Windowing](../windowing-stream-processing/)). The question is when to emit the total for 12:00 to 12:15. Not at 12:15 by the server clock: meters batch their uploads, cellular links drop, one Kafka partition is lagging behind the others, and a reading taken at 12:14:58 may arrive at 12:16 or, from a meter in a basement with poor reception, at 13:40. Emit too early and the totals are wrong. Wait for "all" the data and you wait forever, because on an unbounded stream you cannot know that the last 12:14 reading has arrived.

Worse, during a replay of last month's data after a bug fix, the server clock says nothing at all about event time: a whole day of readings flows through in a few minutes. You need a notion of "time" that comes from the data itself.

## Context and forces

- **Event time and processing time diverge.** The gap (skew) between them varies by source, by partition, and over the day.
- **Completeness is unknowable in general.** Some inputs, such as a log file with ordered timestamps, permit a perfect estimate. Most real sources do not.
- **Freshness has value.** The grid operator prefers a 99.5 percent answer now to a 100 percent answer tomorrow.
- **Correctness has value too.** Billing must eventually include every reading.
- **Partitions progress unevenly.** One slow or idle partition can hold back everything downstream if handled naively.
- **State must be freed.** Every window held open waiting for stragglers costs memory.
- **Replays must behave like live runs.** Logic tied to wall-clock time behaves differently during a replay.

## Solution

Generate a watermark close to the source and propagate it through the [dataflow](https://en.wikipedia.org/wiki/Dataflow_programming) graph. A watermark with value *W* is a promise, perfect or heuristic, that the operator will not see further events with timestamps earlier than *W*. Operators fire event-time windows whose end is at or before *W*, and treat anything that later arrives with a timestamp below *W* as late.

There are two kinds:

- **Perfect watermarks** are possible when the source gives you full knowledge, for example a single ordered log or a partitioned source where every partition is in timestamp order. Nothing is ever late.
- **Heuristic watermarks** are estimates. The most common is *bounded out-of-orderness*: the watermark trails the largest event time seen so far by a fixed delay, such as 30 seconds. Smarter sources use knowledge about their inputs, such as the oldest unprocessed file in a directory or the backlog in a queue. Heuristic watermarks can be too fast (events arrive behind them and are late) or too slow (results are delayed).

The participants are:

- **Watermark generator**: at the source, per partition, computes the watermark from observed timestamps and source metadata.
- **Watermark combiner**: wherever streams merge (multiple partitions, a join, a union), the combined watermark is the *minimum* of the inputs, because the slowest input bounds what can be promised.
- **Idleness detector**: marks a partition that has produced nothing for a while as idle, so it stops holding back the minimum.
- **Event-time operators and triggers**: fire windows and timers when the watermark passes them.
- **Lateness policy**: an allowed-lateness horizon during which late events update already-fired results, and a side output for anything later.

Watermarks must never move backward. An operator that receives a lower value than it has already seen ignores it.

## Structure

```mermaid
flowchart LR
    P0["Partition 0<br/>wm = max(ts) - delay"] --> C["Combiner<br/>min over active partitions"]
    P1["Partition 1<br/>wm = max(ts) - delay"] --> C
    P2["Partition 2 (idle)<br/>excluded"] -.-> C
    C -->|"watermark W"| Op["Window operator"]
    Op -->|"window ended by W: on-time result"| Out["Results"]
    Op -->|"late, within allowed lateness: updated result"| Out
    Op -->|"later than allowed lateness"| Side["Late side output"]
```

Each partition reader derives its own watermark from the timestamps it sees. The combiner takes the minimum over partitions that are still active, so one slow partition delays results (correctly) while one empty partition does not stall them forever. The window operator emits each window once when the watermark passes its end, keeps the window's state a little longer to absorb late events and emit corrections, then drops it and routes anything later to a side output for audit or batch repair.

## Example

The TypeScript below implements per-partition bounded out-of-orderness watermarks with idleness detection, and a 15-minute window operator with allowed lateness. Frameworks provide both; the point is to show the rules they follow.

```typescript
export class BoundedOutOfOrderness {
  private maxTimestamp = Number.NEGATIVE_INFINITY;

  constructor(private readonly maxDelayMs: number) {}

  observe(eventTime: number): void {
    this.maxTimestamp = Math.max(this.maxTimestamp, eventTime);
  }

  /** Events at or below this time are not expected any more. */
  current(): number {
    return this.maxTimestamp - this.maxDelayMs - 1;
  }
}

interface PartitionState {
  generator: BoundedOutOfOrderness;
  lastActivity: number; // processing time
}

export class PartitionedWatermark {
  private readonly partitions = new Map<number, PartitionState>();
  private emitted = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly maxDelayMs: number,
    private readonly idleTimeoutMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  observe(partition: number, eventTime: number): void {
    let state = this.partitions.get(partition);
    if (!state) {
      state = { generator: new BoundedOutOfOrderness(this.maxDelayMs), lastActivity: 0 };
      this.partitions.set(partition, state);
    }
    state.generator.observe(eventTime);
    state.lastActivity = this.now();
  }

  /** Minimum over active partitions; never moves backward. */
  current(): number {
    const active = [...this.partitions.values()].filter(
      (p) => this.now() - p.lastActivity < this.idleTimeoutMs,
    );
    if (active.length > 0) {
      const candidate = Math.min(...active.map((p) => p.generator.current()));
      this.emitted = Math.max(this.emitted, candidate);
    }
    return this.emitted; // all idle: hold the watermark where it is
  }
}

export type WindowOutput =
  | { kind: "on-time" | "late-update"; meterId: string; windowStart: number; kwh: number }
  | { kind: "dropped"; meterId: string; eventTime: number; kwh: number };

export class MeterIntervalTotals {
  private readonly totals = new Map<string, { meterId: string; windowStart: number; kwh: number; fired: boolean }>();
  private watermark = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly windowMs: number,
    private readonly allowedLatenessMs: number,
    private readonly output: (result: WindowOutput) => void,
  ) {}

  add(meterId: string, eventTime: number, kwh: number): void {
    const windowStart = eventTime - (eventTime % this.windowMs);
    const windowEnd = windowStart + this.windowMs;
    if (windowEnd + this.allowedLatenessMs <= this.watermark) {
      this.output({ kind: "dropped", meterId, eventTime, kwh }); // state is gone; send to repair job
      return;
    }
    const id = `${meterId}|${windowStart}`;
    const entry = this.totals.get(id) ?? { meterId, windowStart, kwh: 0, fired: false };
    entry.kwh += kwh;
    this.totals.set(id, entry);
    if (entry.fired) this.output({ kind: "late-update", meterId, windowStart, kwh: entry.kwh });
  }

  onWatermark(watermark: number): void {
    if (watermark <= this.watermark) return;
    this.watermark = watermark;
    for (const [id, entry] of this.totals) {
      const windowEnd = entry.windowStart + this.windowMs;
      if (!entry.fired && windowEnd <= watermark) {
        entry.fired = true;
        this.output({ kind: "on-time", meterId: entry.meterId, windowStart: entry.windowStart, kwh: entry.kwh });
      }
      if (windowEnd + this.allowedLatenessMs <= watermark) this.totals.delete(id); // free state
    }
  }
}
```

Wiring it to a partitioned source looks like this. The sink upserts on meter and window, so a `late-update` simply overwrites the earlier total.

```typescript
interface MeterReading {
  meterId: string;
  takenAt: number; // event time, set by the meter
  kwh: number;
}

const MINUTE = 60_000;
const watermarks = new PartitionedWatermark(2 * MINUTE, 5 * MINUTE);
const totals = new MeterIntervalTotals(15 * MINUTE, 60 * MINUTE, (result) => {
  if (result.kind === "dropped") void sendToRepairQueue(result);
  else void upsertIntervalTotal(result.meterId, result.windowStart, result.kwh, result.kind);
});

export function onRecord(partition: number, reading: MeterReading): void {
  watermarks.observe(partition, reading.takenAt);
  totals.add(reading.meterId, reading.takenAt, reading.kwh);
}

// Called after each poll batch and on a periodic timer, so idle partitions are noticed.
export function onTick(): void {
  totals.onWatermark(watermarks.current());
}

declare function upsertIntervalTotal(meterId: string, windowStart: number, kwh: number, kind: string): Promise<void>;
declare function sendToRepairQueue(result: WindowOutput): Promise<void>;
```

The two-minute bound produces fast, usually complete results for the grid dashboard. The one-hour allowed lateness lets billing absorb readings from meters with flaky connections. Anything later than that goes to a repair queue, where a batch job recomputes the affected interval from the raw archive. Each of the three numbers is a business decision expressed in code.

## When to use

- You compute event-time windows, timers, or joins over a stream whose events can arrive out of order.
- Results must be emitted at a predictable point rather than "when the job ends", because the job never ends.
- You replay historical data through the same pipeline and need it to behave as it does live.
- Your source has several partitions or inputs that progress at different speeds.
- You need to know, and measure, how much data arrives late.

## When to not use

- You only need processing-time behavior, such as throughput counters or alerts on how far a consumer is behind. Use the wall clock.
- The data is bounded and processed as a batch. The end of the input is a perfect watermark, and you do not need anything more.
- Exactness is required and lateness is unbounded, for example financial settlement where a late correction can arrive weeks later. Use a batch reconciliation (or a [Lambda Architecture](../lambda-architecture/) batch layer) as the source of truth and treat streaming results as provisional.
- Every key needs its own notion of progress, for example devices whose clocks are wildly wrong. A single watermark cannot express that; per-key timers or processing-time triggers may serve better.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Lets event-time windows fire at a well-defined moment | Heuristic watermarks are guesses and will sometimes be wrong |
| Same results live and during replay | One slow partition delays the whole pipeline's output |
| Bounds state by giving windows a point after which they can be freed | Idle-partition handling can declare data late that was only quiet |
| Makes lateness measurable and explicit | Allowed lateness means downstream consumers must accept updates |
| Separates "where in time" from "when to emit" cleanly | Tuning delay and lateness requires knowledge of the data's skew distribution |

The central tension is between latency and completeness. A watermark that trails the data closely emits fresh results and declares more data late; one that trails far behind is rarely wrong but makes everyone wait. The Dataflow Model's answer, and the right default, is to stop treating this as a single knob: use the watermark for the main on-time result, add early triggers if you need speculative numbers sooner, and add allowed lateness plus updates (or a batch repair path) for correctness. Measure the actual delay distribution of your sources and pick the bound from data, not intuition.

## Implementation notes

- **Generate watermarks per partition, inside the source.** A watermark generated after partitions are merged sees interleaved timestamps and becomes either too aggressive or meaningless.
- **Always take the minimum at merges.** Joins, unions, and repartitioning (shuffles) combine inputs; their output watermark is the minimum of their inputs.
- **Handle idleness explicitly.** Without it, a Kafka partition that receives no traffic stalls every window. With it, a partition that resumes after a quiet spell may deliver data the pipeline already considers late. Size the idle timeout accordingly.
- **Guard against clock skew in producers.** One device with a clock set to next year will push the maximum timestamp, and therefore the watermark, far into the future, making everything else late. Clamp or reject implausible timestamps at ingestion.
- **Monitor the watermark.** Plot watermark lag (processing time minus watermark) and the count of late and dropped events. A stuck watermark is the stream processing equivalent of a deadlock, and it is silent unless you watch it.
- **Make sinks idempotent.** Late updates and replays mean the same window can be written more than once; upsert by key and window.
- **Test with synthetic disorder.** Shuffle timestamps, delay one partition, and pause another in tests, then assert on on-time, late, and dropped counts.

## Known uses

- Google MillWheel introduced low watermarks in production at Google, and Google Cloud Dataflow and Apache Beam carry the concept forward.
- Apache Flink generates watermarks through `WatermarkStrategy`, including bounded out-of-orderness and idleness detection, and supports allowed lateness and side outputs for late data.
- Spark Structured Streaming uses `withWatermark` to bound state for event-time aggregations and joins.
- Azure Stream Analytics applies out-of-order and late-arrival tolerance policies, which act as a watermark.
- Kafka Streams tracks stream time per task and applies a window grace period, a closely related mechanism.

## Related patterns

- [Windowing](../windowing-stream-processing/): defines which event-time window an event belongs to; the watermark decides when that window is done.
- [Stream Processing](../stream-processing/): the broader pattern that watermarks make correct for out-of-order data.
- [Kappa Architecture](../kappa-architecture/): depends on event-time progress so that replaying the log reproduces past results.
- [Lambda Architecture](../lambda-architecture/): an alternative that accepts imperfect streaming results and corrects them with batch recomputation.
- [Change Data Capture](../change-data-capture/): a source whose ordered log positions can support near-perfect watermarks.
- [Backpressure](../backpressure/): slows producers when operators fall behind, which also slows watermark progress.

## References and further reading

- Tyler Akidau, Slava Chernyak, and Reuven Lax, *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*, O'Reilly Media, 2018. Chapter 3 is devoted to watermarks.
- Tyler Akidau et al., "The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing", *Proceedings of the VLDB Endowment* 8(12), 2015. <https://doi.org/10.14778/2824032.2824076>
- Tyler Akidau et al., "Watermarks in Stream Processing Systems: Semantics and Comparative Analysis of Apache Flink and Google Cloud Dataflow", *Proceedings of the VLDB Endowment* 14(12), 2021. <https://doi.org/10.14778/3476311.3476389>
- Tyler Akidau et al., "MillWheel: Fault-Tolerant Stream Processing at Internet Scale", *Proceedings of the VLDB Endowment* 6(11), 2013.
- Tyler Akidau, "The world beyond batch: Streaming 102", O'Reilly Radar, 2016. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-102/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 11, "Stream Processing". <https://dataintensive.net/>
- Apache Flink documentation, "Timely Stream Processing". <https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/>
- Apache Beam documentation, "Beam Programming Guide", section on watermarks and late data. <https://beam.apache.org/documentation/programming-guide/>
- Microsoft, "Understand time handling in Azure Stream Analytics", Azure documentation. <https://learn.microsoft.com/en-us/azure/stream-analytics/stream-analytics-time-handling>
