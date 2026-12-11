---
title: Windowing
slug: windowing-stream-processing
category: data
kind: pattern
summary: Slice an unbounded stream of events into finite, time-based groups so you can aggregate, join, and emit results continuously.
aliases:
  - Stream windowing
  - Windowed aggregation
tags:
  - stream-processing
  - event-time
  - aggregation
  - data-engineering
related:
  - stream-processing
  - watermark-stream-processing
  - kappa-architecture
  - lambda-architecture
  - materialized-view
  - change-data-capture
  - backpressure
---

# Windowing

## Summary

Windowing groups the events of an unbounded stream into finite chunks, usually by time, so that operations that need a beginning and an end (sums, counts, averages, joins, top-N) have something finite to work on. The three workhorse shapes are tumbling windows, hopping (sliding) windows, and session windows. Each window collects events, holds partial aggregates in state, and emits a result when the system decides the window is complete.

## Also known as

Stream windowing, windowed aggregation. Some products say "sliding window" for what this page calls a hopping window, and reserve "sliding" for a window that moves with every event.

## Intent

Make aggregation over an endless stream well defined by bounding it in time (or count), and assign each event to windows by the time the event happened rather than the time it arrived, so results are correct and reproducible even when data shows up late or out of order.

## Problem

Suppose you run a card payments platform and the fraud team asks for a simple rule: flag any card that makes more than five purchases in ten minutes. Another team wants revenue per merchant per minute on a live dashboard. A third wants to know how long shoppers browse before they buy.

In a batch job these are easy: load yesterday's data, group by card and ten-minute bucket, and count. On a stream there is no "yesterday's data". Events never stop arriving, so "count purchases per card" has no answer, only an answer so far. If you keep a running total forever, the number grows without bound and never tells you anything about the last ten minutes. If you use the wall clock of the processing machine ("count what arrived in the last ten minutes"), the answer changes depending on network delays, consumer lag, and whether you are replaying last week's data after a bug fix. A phone that buffered three purchases while offline in a tunnel delivers them twenty minutes late, and a processing-time window puts them in the wrong bucket or misses the fraud pattern entirely.

You need a way to say "these events belong together" that is precise, bounded, and based on when things actually happened.

## Context and forces

- **Unbounded input.** A [stream](https://en.wikipedia.org/wiki/Stream_processing) has no end, so any aggregate must be scoped to a finite piece of it.
- **Event time differs from processing time.** Events carry the time they occurred; they arrive later, sometimes much later, and not in order.
- **Latency matters.** Dashboards and fraud rules want results within seconds, not after a nightly batch.
- **Correctness matters too.** Finance wants the per-minute revenue to match the ledger, including the late events.
- **State costs memory.** Every open window holds partial aggregates for every key, and long or overlapping windows multiply that state.
- **Replays must agree with live runs.** When you reprocess history after a bug fix, you want the same answers you would have gotten live.
- **Business questions come in different shapes.** Fixed reporting intervals, smoothed rolling metrics, and activity bursts separated by idle time each need a different window shape.

## Solution

Split the stream with a **window assigner**, hold per-window state, and fire each window when a **trigger** says it is ready. Base the assignment on **event time**, the timestamp inside the event, so the same input always lands in the same windows regardless of when it is processed.

The common window shapes are:

- **Tumbling windows.** Fixed size, no overlap, no gaps: 12:00 to 12:01, 12:01 to 12:02. Each event belongs to exactly one window. Use them for reporting intervals such as revenue per minute.
- **Hopping windows.** Fixed size, advancing by a smaller step: ten minutes long, starting every minute. Each event belongs to size divided by step windows (ten here). Use them for rolling metrics such as "purchases in the last ten minutes, updated every minute". Apache Beam and Apache Flink call these sliding windows.
- **Session windows.** Variable size, per key, closed by a gap of inactivity: a session ends when a user has done nothing for thirty minutes. Sessions merge when a new event bridges two of them.
- **Global window with custom triggers.** One window for all time per key, fired on a count or a timer. Useful as an escape hatch, rarely the first choice.
- **Count windows.** "Every 100 events" instead of a time span. Simple, but results depend on arrival order and are harder to reason about.

The participants are:

- **Window assigner**: maps an event's timestamp to zero or more windows.
- **Window state**: per key and window, a partial aggregate (a running sum rather than a list of events, where possible).
- **Aggregation function**: an incremental fold with `init`, `add`, and, for sessions, `merge`.
- **Trigger**: decides when to emit. Usually "the [Watermark](../watermark-stream-processing/) has passed the end of the window", sometimes with early speculative results or late updates.
- **Lateness policy**: what to do with an event whose window has already fired: drop it, send it to a side output, or update the result.

Windowing answers *where* in event time each result is computed. The watermark answers *when* in processing time it is safe to emit it. You need both, which is why they are separate catalog entries.

## Structure

```mermaid
flowchart LR
    Source["Event source<br/>(Kafka topic, Kinesis stream)"] --> Assign["Window assigner<br/>tumbling / hopping / session"]
    Assign --> State["Per-key, per-window state<br/>(partial aggregates)"]
    WM["Watermark<br/>(event-time progress)"] --> Trigger["Trigger"]
    State --> Trigger
    Trigger -->|"window complete"| Sink["Results sink<br/>(table, topic, dashboard)"]
    Trigger -->|"late event"| Late["Side output or update"]
```

Events enter keyed by something meaningful (card, merchant, user). The assigner reads the event timestamp and places the event in one window (tumbling), several (hopping), or a new session that may merge with existing ones. Only the partial aggregate is stored. The trigger watches event-time progress, and when the watermark passes a window's end it emits the result and frees the state. Events that arrive after their window has fired go to a lateness policy instead of being silently lost.

## Example

The following TypeScript implements event-time window assigners, an incremental windowed aggregator, and a session windower. It is the logic that frameworks such as Flink, Beam, and Kafka Streams provide; writing it out shows exactly what those frameworks keep in state.

```typescript
/** A half-open event-time interval [start, end), in epoch milliseconds. */
export interface TimeWindow {
  readonly start: number;
  readonly end: number;
}

export interface WindowAssigner {
  assign(timestamp: number): TimeWindow[];
}

const floorTo = (ts: number, step: number, offset = 0): number =>
  ts - ((((ts - offset) % step) + step) % step);

export class TumblingWindows implements WindowAssigner {
  constructor(private readonly sizeMs: number, private readonly offsetMs = 0) {}

  assign(timestamp: number): TimeWindow[] {
    const start = floorTo(timestamp, this.sizeMs, this.offsetMs);
    return [{ start, end: start + this.sizeMs }];
  }
}

export class HoppingWindows implements WindowAssigner {
  constructor(private readonly sizeMs: number, private readonly advanceMs: number) {
    if (sizeMs % advanceMs !== 0) throw new Error("size must be a multiple of advance");
  }

  assign(timestamp: number): TimeWindow[] {
    const windows: TimeWindow[] = [];
    for (let start = floorTo(timestamp, this.advanceMs); start > timestamp - this.sizeMs; start -= this.advanceMs) {
      windows.push({ start, end: start + this.sizeMs });
    }
    return windows;
  }
}

export interface Aggregation<E, A> {
  init(): A;
  add(acc: A, event: E): A;
  merge(a: A, b: A): A;
}

export interface WindowResult<A> {
  key: string;
  window: TimeWindow;
  value: A;
}

interface Pane<A> {
  window: TimeWindow;
  acc: A;
}

export class WindowedAggregator<E, A> {
  private readonly panes = new Map<string, Pane<A>>(); // "key|start|end" -> pane
  private watermark = Number.NEGATIVE_INFINITY;
  lateEvents = 0;

  constructor(
    private readonly assigner: WindowAssigner,
    private readonly keyOf: (event: E) => string,
    private readonly timeOf: (event: E) => number,
    private readonly aggregation: Aggregation<E, A>,
    private readonly emit: (result: WindowResult<A>) => void,
  ) {}

  add(event: E): void {
    const key = this.keyOf(event);
    for (const window of this.assigner.assign(this.timeOf(event))) {
      if (window.end <= this.watermark) {
        this.lateEvents++; // window already fired; a real system might route this to a side output
        continue;
      }
      const id = `${key}|${window.start}|${window.end}`;
      const pane = this.panes.get(id) ?? { window, acc: this.aggregation.init() };
      pane.acc = this.aggregation.add(pane.acc, event);
      this.panes.set(id, pane);
    }
  }

  /** Called when the watermark advances: fire and discard every window that is now complete. */
  advanceWatermark(watermark: number): void {
    if (watermark <= this.watermark) return;
    this.watermark = watermark;
    const ready = [...this.panes.entries()]
      .filter(([, pane]) => pane.window.end <= watermark)
      .sort(([, a], [, b]) => a.window.end - b.window.end);
    for (const [id, pane] of ready) {
      this.panes.delete(id);
      this.emit({ key: id.split("|")[0], window: pane.window, value: pane.acc });
    }
  }
}

export class SessionWindower<E, A> {
  private readonly sessions = new Map<string, Pane<A>[]>();
  private watermark = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly gapMs: number,
    private readonly keyOf: (event: E) => string,
    private readonly timeOf: (event: E) => number,
    private readonly aggregation: Aggregation<E, A>,
    private readonly emit: (result: WindowResult<A>) => void,
  ) {}

  add(event: E): void {
    const key = this.keyOf(event);
    const ts = this.timeOf(event);
    if (ts + this.gapMs <= this.watermark) return; // too late to open or extend a session

    let merged: Pane<A> = {
      window: { start: ts, end: ts + this.gapMs },
      acc: this.aggregation.add(this.aggregation.init(), event),
    };
    const keep: Pane<A>[] = [];
    for (const s of this.sessions.get(key) ?? []) {
      const overlaps = s.window.start < merged.window.end && merged.window.start < s.window.end;
      if (!overlaps) {
        keep.push(s);
        continue;
      }
      merged = {
        window: {
          start: Math.min(s.window.start, merged.window.start),
          end: Math.max(s.window.end, merged.window.end),
        },
        acc: this.aggregation.merge(s.acc, merged.acc),
      };
    }
    keep.push(merged);
    this.sessions.set(key, keep);
  }

  advanceWatermark(watermark: number): void {
    this.watermark = Math.max(this.watermark, watermark);
    for (const [key, list] of this.sessions) {
      const open = list.filter((s) => s.window.end > this.watermark);
      for (const s of list) if (s.window.end <= this.watermark) this.emit({ key, window: s.window, value: s.acc });
      if (open.length) this.sessions.set(key, open);
      else this.sessions.delete(key);
    }
  }
}
```

Here is the fraud rule and a browsing-session metric wired up. In production the watermark comes from the source (see [Watermark](../watermark-stream-processing/)); here it is advanced by hand to keep the example self-contained.

```typescript
interface CardPayment {
  cardId: string;
  merchantId: string;
  amountCents: number;
  occurredAt: number; // event time from the terminal, not arrival time
}

interface PageView {
  userId: string;
  path: string;
  occurredAt: number;
}

const MINUTE = 60_000;

const countPayments: Aggregation<CardPayment, number> = {
  init: () => 0,
  add: (n) => n + 1,
  merge: (a, b) => a + b,
};

const fraudCheck = new WindowedAggregator<CardPayment, number>(
  new HoppingWindows(10 * MINUTE, MINUTE),
  (p) => p.cardId,
  (p) => p.occurredAt,
  countPayments,
  ({ key, window, value }) => {
    if (value > 5) console.warn(`card ${key}: ${value} payments in [${new Date(window.start).toISOString()}, +10m)`);
  },
);

const sessions = new SessionWindower<PageView, { views: number; paths: Set<string> }>(
  30 * MINUTE,
  (v) => v.userId,
  (v) => v.occurredAt,
  {
    init: () => ({ views: 0, paths: new Set<string>() }),
    add: (acc, v) => ({ views: acc.views + 1, paths: new Set([...acc.paths, v.path]) }),
    merge: (a, b) => ({ views: a.views + b.views, paths: new Set([...a.paths, ...b.paths]) }),
  },
  ({ key, window, value }) =>
    console.log(`user ${key}: ${value.views} views over ${(window.end - window.start) / MINUTE} min`),
);

const t0 = Date.UTC(2026, 5, 1, 12, 0);
for (let i = 0; i < 7; i++) {
  fraudCheck.add({ cardId: "card-42", merchantId: "m-9", amountCents: 1_999, occurredAt: t0 + i * 45_000 });
}
sessions.add({ userId: "u-7", path: "/shoes", occurredAt: t0 });
sessions.add({ userId: "u-7", path: "/cart", occurredAt: t0 + 20 * MINUTE });

fraudCheck.advanceWatermark(t0 + 11 * MINUTE); // fires the windows that ended by 12:11
sessions.advanceWatermark(t0 + 51 * MINUTE);   // session ended at 12:50, so it fires
```

Three details matter. Timestamps come from the payment terminal, so replaying the same events next week yields the same windows. State per window is a number, not a list of payments, which keeps memory proportional to keys times open windows rather than to event volume. And the session windower merges overlapping sessions, which is why its aggregation needs a `merge` function.

## When to use

- You aggregate or join over an unbounded stream and the business question has a natural time scope: per minute, per hour, last ten minutes, per visit.
- Events can arrive late or out of order, and you want results based on when things happened.
- You need near-real-time metrics for dashboards, alerting, fraud rules, or Internet of Things (IoT) telemetry.
- You want reprocessing of historical data to produce the same results as the live pipeline, as in a [Kappa Architecture](../kappa-architecture/).
- You are joining two streams (clicks with impressions, orders with shipments) and need to bound how long you wait for a match.

## When to not use

- The question is about all history, such as a customer's lifetime spend. Keep a running aggregate or a [Materialized View](../materialized-view/) instead.
- The data is bounded and arrives in batches you can process after the fact. A plain `GROUP BY` over a table is simpler.
- You need the current value of an entity (an account balance, an inventory count), not a time-scoped summary. That is a table or state store, not a window.
- Ordering by arrival is what the business actually means, for example rate limiting requests as the server receives them. Processing-time logic is simpler and correct there.
- Hopping windows with a tiny step over a long size (a 24-hour window advancing every second) would create tens of thousands of windows per event. Use a different structure, such as pre-aggregated buckets summed on read.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Turns an endless stream into finite, answerable questions | Adds state per key and window that must be checkpointed and restored |
| Event-time windows give reproducible results across replays | Requires a watermark strategy and a lateness policy, both hard to tune |
| Incremental aggregation keeps memory small | Some aggregates (exact distinct counts, medians) do not reduce to a small accumulator |
| Window shapes map directly to business questions | Hopping windows multiply work by size divided by step |
| Session windows capture user behavior without fixed boundaries | Session merges complicate state and make results harder to explain |

The central tension is between latency, completeness, and cost, the same three-way trade-off the Dataflow Model paper puts at its center. Short windows and early firing give fresh numbers that may later be revised. Waiting longer for stragglers gives complete numbers that arrive late. Holding windows open longer, or keeping many overlapping ones, costs memory. Pick the window shape from the question being asked, then decide how late you are willing to be, and make that choice explicit in the trigger and lateness policy rather than hoping data arrives in order.

## Implementation notes

- **Prefer incremental aggregation.** Store an accumulator, not the events. When the aggregate cannot be incremental (a percentile, a distinct count), consider a sketch such as HyperLogLog or t-digest.
- **Align windows deliberately.** Tumbling windows aligned to the epoch put every key's windows on the same boundaries, which produces bursts of output at each boundary. Most frameworks accept an offset for time zones (a daily window aligned to local midnight).
- **Treat windows as half-open intervals.** `[start, end)` avoids double counting an event that lands exactly on a boundary.
- **Decide on late data up front.** Options are drop, count and drop, side output, or allowed lateness that re-fires an updated result. Downstream consumers must handle updates if you choose the last one, typically by upserting on key and window.
- **Watch state growth.** Sessions for millions of users, or long hopping windows, can exhaust memory. Use a state backend that spills to disk (Flink uses RocksDB for this) and monitor state size.
- **Test with a controllable clock.** Feed events with explicit timestamps and advance the watermark by hand, as the example does. Include out-of-order and late events in every test.
- **Use processing-time windows only on purpose.** They are fine for operational metrics such as "messages consumed per second", where arrival is what you mean.

## Known uses

- Apache Flink provides tumbling, sliding, session, and global windows on keyed streams, with triggers, evictors, and allowed lateness.
- Apache Beam, and Google Cloud Dataflow which runs it, offers fixed, sliding, and session windows based on the Dataflow Model.
- Kafka Streams supports tumbling, hopping, sliding, and session windows, with a grace period for late records.
- Azure Stream Analytics exposes tumbling, hopping, sliding, session, and snapshot windows as SQL functions.
- Spark Structured Streaming groups by `window()` and `session_window()` over event-time columns with watermarks.

## Related patterns

- [Stream Processing](../stream-processing/): the broader pattern; windowing is how stream processors make aggregation finite.
- [Watermark](../watermark-stream-processing/): decides when an event-time window is complete enough to fire; windowing decides which window an event belongs to.
- [Kappa Architecture](../kappa-architecture/): relies on event-time windows so that replaying the log reproduces past results.
- [Lambda Architecture](../lambda-architecture/): pairs a windowed speed layer with a batch layer that corrects it later.
- [Materialized View](../materialized-view/): a common sink for window results, and the alternative when you need all-time aggregates.
- [Change Data Capture](../change-data-capture/): a frequent source of the event streams being windowed.
- [Backpressure](../backpressure/): keeps a slow windowed aggregation from being overwhelmed when input outpaces it.

## References and further reading

- Tyler Akidau, Slava Chernyak, and Reuven Lax, *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*, O'Reilly Media, 2018. Chapters 2 and 4 cover windowing in depth.
- Tyler Akidau et al., "The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing", *Proceedings of the VLDB Endowment* 8(12), 2015. <https://doi.org/10.14778/2824032.2824076>
- Tyler Akidau, "The world beyond batch: Streaming 101", O'Reilly Radar, 2015. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/>
- Tyler Akidau, "The world beyond batch: Streaming 102", O'Reilly Radar, 2016. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-102/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 11, "Stream Processing". <https://dataintensive.net/>
- Apache Flink documentation, "Windows". <https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/>
- Apache Beam documentation, "Beam Programming Guide", section on windowing. <https://beam.apache.org/documentation/programming-guide/>
- Apache Kafka documentation, "Streams DSL", section on windowing. <https://kafka.apache.org/documentation/streams/developer-guide/dsl-api.html>
- Microsoft, "Introduction to Stream Analytics windowing functions", Azure documentation. <https://learn.microsoft.com/en-us/azure/stream-analytics/stream-analytics-window-functions>
