---
title: Aggregator
slug: aggregator
category: enterprise-integration
kind: pattern
summary: Collect related messages, decide when the set is complete, and combine them into a single message.
aliases:
  - Message Aggregator
  - Gather
tags:
  - messaging
  - integration
  - stateful
  - correlation
related:
  - splitter
  - correlation-identifier
  - scatter-gather
  - composed-message-processor
  - resequencer
  - process-manager
  - windowing-stream-processing
  - idempotent-receiver
---

# Aggregator

## Summary

An Aggregator is a stateful filter that receives a stream of messages, groups related ones by a correlation identifier, and, when a group is complete, publishes one combined message built from the group. The three questions every aggregator must answer are: which messages belong together, when is a group done, and how do you combine it. Most of the difficulty lives in the second question.

## Also known as

Message Aggregator. In scatter-gather setups the aggregating step is often just called "gather" or "join".

Do not confuse it with the [Aggregate](../aggregate/) from domain-driven design, which is a consistency boundary around domain objects, or with [Gateway Aggregation](../gateway-aggregation/), which combines synchronous API calls inside a single request.

## Intent

Turn several individual but related messages back into one message that downstream consumers can handle as a whole, without those consumers needing to know that the work was ever split.

## Problem

Your order system splits each order into line items so that warehouses can reserve stock in parallel (see [Splitter](../splitter/)). Each warehouse worker publishes a result: reserved, backordered, or failed. The customer, however, should get one email that says "three items ship today, one is backordered", not four separate emails in random order. Billing should charge once for what actually ships.

So something has to listen to the result stream, which mixes lines from thousands of orders, and work out that these four results belong to order 81723 and that there should be four of them. Then it has to wait, because the results arrive at different times. And it must cope with the awkward cases: one warehouse is down and its result never comes; a result is delivered twice; a result arrives ten minutes after you already gave up and sent the email.

None of those are exotic. In any system where messages travel independently, they are the normal case.

## Context and forces

- **Related messages arrive interleaved and out of order.** The aggregator sees a mixed stream and must sort it by correlation.
- **Completeness is a business decision.** "All four lines answered" is one rule; "the best three quotes within two seconds" is another; "whatever we have at 6 p.m." is a third.
- **Some messages never arrive.** Waiting forever leaks memory and leaves customers without an answer, so you need a timeout and a policy for partial results.
- **Messages can be duplicated.** At-least-once delivery means the same part may show up twice and must not be counted twice.
- **State must survive restarts.** An aggregator that holds groups only in memory loses them on deploy.
- **Late arrivals need a home.** A part that arrives after its group was released must not start a fresh, never-completing group.

## Solution

Place an Aggregator on the channel where the related messages arrive. It keeps a store of open groups keyed by correlation identifier. For each incoming message, it:

1. **Correlates**: reads the [Correlation Identifier](../correlation-identifier/) and finds or creates the group. If the group was already closed, it handles the message as a late arrival (usually logs and discards it, or routes it elsewhere).
2. **Deduplicates**: ignores a part whose message ID it has already stored.
3. **Stores** the part in the group and persists the group.
4. **Checks completeness** using the chosen strategy.
5. **Releases** the group when complete: combines the parts with the aggregation algorithm, publishes the result, removes the group, and records the correlation ID as closed.

A separate timer checks open groups and releases (or fails) those that have waited too long.

Hohpe and Woolf list several completeness strategies, and you will meet all of them:

- **Wait for all**: complete when the expected number of parts has arrived. The expected count usually comes from the splitter's sequence metadata.
- **Timeout**: complete after a fixed time, with whatever has arrived.
- **First best**: complete as soon as the first acceptable response arrives.
- **Timeout with override**: wait until the timeout, but release early if a sufficiently good answer appears.
- **External event**: complete when a separate message says so, such as an end-of-day signal.

The aggregation algorithm is just as varied: pick the best part (lowest quote), condense the parts into a summary (total amount, average), or collect them all into a list for later evaluation.

The participants are the input channel, the aggregator with its group store, the completeness strategy, the aggregation function, a timer, and the output channel.

## Structure

```mermaid
flowchart LR
    IN[(line-results)] --> A{{Aggregator}}
    A <--> ST[(Group store)]
    T[Timeout sweeper] --> A
    A -->|complete group| OUT[(order-confirmations)]
    A -->|timed-out group| OUT
    A -. late or duplicate .-> LOG[Discard and log]
```

Results for many orders arrive interleaved on one channel. The aggregator files each into a group in a durable store. When a group satisfies its completeness rule, the aggregator combines it and publishes one confirmation. A sweeper periodically releases groups that have waited too long, marking them as incomplete. Messages for groups that are already closed, and exact duplicates, are logged and dropped.

## Example

The aggregator below is generic over the part type and the output type. It supports a completeness predicate, a timeout with partial release, deduplication by message ID, and closed-group tracking for late arrivals. The store is an interface; an in-memory version is shown for clarity, but in production you would back it with a database or the broker's own state.

```typescript
export interface Part<T> {
  messageId: string;
  correlationId: string;
  sequence?: { position: number; size?: number; last: boolean };
  body: T;
}

export interface Group<T> {
  correlationId: string;
  parts: Map<string, Part<T>>;
  openedAt: number;
  expectedSize?: number;
}

export interface GroupStore<T> {
  load(correlationId: string): Promise<Group<T> | undefined>;
  save(group: Group<T>): Promise<void>;
  close(correlationId: string): Promise<void>; // removes the group and remembers it as closed
  isClosed(correlationId: string): Promise<boolean>;
  openedBefore(timestamp: number): Promise<Group<T>[]>;
}

export type IsComplete<T> = (group: Group<T>) => boolean;
export type Combine<T, R> = (correlationId: string, parts: T[], complete: boolean, expectedSize?: number) => R;

export const waitForAll = <T>(): IsComplete<T> => (group) =>
  group.expectedSize !== undefined && group.parts.size >= group.expectedSize;

export type AcceptOutcome = "pending" | "released" | "duplicate" | "late";

export class Aggregator<T, R> {
  private readonly now: () => number;

  constructor(
    private readonly options: {
      store: GroupStore<T>;
      isComplete: IsComplete<T>;
      combine: Combine<T, R>;
      emit: (result: R, correlationId: string) => Promise<void>;
      timeoutMs: number;
      now?: () => number;
    },
  ) {
    this.now = options.now ?? Date.now;
  }

  async accept(part: Part<T>): Promise<AcceptOutcome> {
    const { store } = this.options;
    if (await store.isClosed(part.correlationId)) return "late";

    const group = (await store.load(part.correlationId)) ?? {
      correlationId: part.correlationId,
      parts: new Map<string, Part<T>>(),
      openedAt: this.now(),
    };
    if (group.parts.has(part.messageId)) return "duplicate";

    group.parts.set(part.messageId, part);
    if (part.sequence?.size !== undefined) group.expectedSize = part.sequence.size;
    else if (part.sequence?.last) group.expectedSize = part.sequence.position;

    if (this.options.isComplete(group)) {
      await this.release(group, true);
      return "released";
    }
    await store.save(group);
    return "pending";
  }

  /** Call periodically; releases groups that waited longer than the timeout. */
  async sweep(): Promise<number> {
    const stale = await this.options.store.openedBefore(this.now() - this.options.timeoutMs);
    for (const group of stale) await this.release(group, false);
    return stale.length;
  }

  private async release(group: Group<T>, complete: boolean): Promise<void> {
    const ordered = [...group.parts.values()].sort(
      (a, b) => (a.sequence?.position ?? 0) - (b.sequence?.position ?? 0),
    );
    const result = this.options.combine(group.correlationId, ordered.map((p) => p.body), complete, group.expectedSize);
    await this.options.emit(result, group.correlationId);
    await this.options.store.close(group.correlationId);
  }
}

export class InMemoryGroupStore<T> implements GroupStore<T> {
  private readonly open = new Map<string, Group<T>>();
  private readonly closed = new Set<string>();

  async load(id: string) { return this.open.get(id); }
  async save(group: Group<T>) { this.open.set(group.correlationId, group); }
  async close(id: string) { this.open.delete(id); this.closed.add(id); }
  async isClosed(id: string) { return this.closed.has(id); }
  async openedBefore(ts: number) { return [...this.open.values()].filter((g) => g.openedAt < ts); }
}
```

Here it is aggregating warehouse results into one order confirmation. If a warehouse never answers within 15 minutes, the customer still gets a confirmation, flagged as partial so customer service can follow up.

```typescript
interface LineResult {
  lineNumber: number;
  sku: string;
  status: "reserved" | "backordered" | "failed";
  warehouse?: string;
}

interface OrderConfirmation {
  orderId: string;
  complete: boolean;
  shipping: LineResult[];
  backordered: LineResult[];
  failed: LineResult[];
  missingLines: number;
}

declare function publish(channel: string, payload: unknown): Promise<void>;

const confirmations = new Aggregator<LineResult, OrderConfirmation>({
  store: new InMemoryGroupStore<LineResult>(),
  isComplete: waitForAll(),
  timeoutMs: 15 * 60_000,
  combine: (orderId, results, complete, expectedSize) => ({
    orderId,
    complete,
    shipping: results.filter((r) => r.status === "reserved"),
    backordered: results.filter((r) => r.status === "backordered"),
    failed: results.filter((r) => r.status === "failed"),
    missingLines: expectedSize === undefined ? 0 : Math.max(0, expectedSize - results.length),
  }),
  emit: (confirmation) => publish("order-confirmations", confirmation),
});

export async function onLineResult(message: Part<LineResult>): Promise<void> {
  const outcome = await confirmations.accept(message);
  if (outcome === "late") console.warn("late line result discarded", message.messageId);
}

setInterval(() => {
  confirmations.sweep().catch((error: unknown) => console.error("aggregator sweep failed", error));
}, 30_000);
```

Three details matter more than they look. The aggregator learns the expected size from the parts themselves, so it needs no side channel to the splitter. It records closed correlation IDs, so a straggler cannot open a zombie group that never completes. And it sorts parts by position before combining, so the output is deterministic even though arrival order was not.

## When to use

- You split a message earlier and need one combined result afterward.
- You sent one request to several responders and need to merge or choose among the replies, as in [Scatter-Gather](../scatter-gather/).
- Downstream systems want batches: for example, combine individual payment events into one settlement file per merchant per day.
- You need "first acceptable answer" or "best answer within a deadline" semantics across asynchronous responders.
- The related messages carry a correlation identifier or something that can serve as one.

## When to not use

- You only need the messages in the right order, not combined. Use a [Resequencer](../resequencer/).
- You are combining continuous, unbounded event streams into time buckets (for example, clicks per minute). Stream processing windows, as in [Windowing](../windowing-stream-processing/), handle event time, watermarks, and late data more robustly.
- The responses come back within a single synchronous request. Plain concurrent calls, as in [API Composition](../api-composition/) or [Gateway Aggregation](../gateway-aggregation/), are simpler than durable aggregation state.
- After combining, you must decide on further steps, compensate, or branch. That is a [Process Manager](../process-manager/) or [Saga](../saga/), of which an aggregator is a narrow special case.
- Nobody can tell you when a group is complete. An aggregator without a completeness rule just accumulates state until a timeout, which is a batch job in disguise.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Restores a single, coherent result after parallel or distributed work | Stateful: needs a durable store, cleanup, and capacity planning |
| Consumers downstream never see the split | Completeness rules and timeouts are hard to get right |
| Supports flexible policies: all, first, best, by deadline | Concurrency on the same group needs locking or partitioning |
| Deduplication and late-arrival handling live in one place | Introduces latency: the result waits for the slowest part |
| Combining logic is a pure function and easy to test | Partial results push hard decisions onto the business |

The central tension is between completeness and timeliness. Waiting for every part gives the most accurate result and the worst latency, and if any part is lost it gives no result at all. Releasing early gives fast answers that may be wrong or incomplete. There is no technical answer to this: ask the business what a partial result is worth and how long a customer can wait, then encode that as a timeout and a "partial" flag that downstream systems must handle explicitly.

## Implementation notes

- **Guard against concurrent updates.** If two consumers process parts of the same group at once, both can load, add, and save, and one write wins. Partition the input channel by correlation ID so one consumer owns each group, or use optimistic concurrency on the group record.
- **Persist state, and bound it.** Use a store that survives restarts. Expire closed-ID markers after a sensible period, or they will grow without limit.
- **Release exactly once.** Emitting the result and closing the group are two steps. If you crash between them, the group will be released again; make the output idempotent, for example by using the correlation ID as the output's message ID.
- **Watch for the empty group.** If a splitter produces zero parts, the aggregator never sees anything and never fires. Handle that at the splitter.
- **Choose the timeout relative to the slowest healthy responder**, not the average one, and measure how often groups time out. A high rate means a broken responder, not a tuning problem.
- **Keep the combine step pure.** Given the same parts in the same order, it should produce the same output. That makes it trivial to unit-test, and replays safe.
- **Test with an injectable clock.** The `now` option lets tests advance time to trigger the sweeper without sleeping.

## Known uses

- Apache Camel's `aggregate` processor uses a pluggable `AggregationStrategy`, completion conditions such as size, timeout, interval, and predicate, and a pluggable `AggregationRepository` for persistent state.
- Spring Integration's aggregator uses a `MessageGroupStore`, a release strategy, and a correlation strategy, with support for group timeouts and for discarding late messages.
- MuleSoft's Scatter-Gather router aggregates the results of its parallel routes into a single message.
- Stream processors such as Apache Flink and Kafka Streams provide windowed aggregation, a time-oriented relative of this pattern.

## Related patterns

- [Splitter](../splitter/): produces the parts an aggregator later reassembles.
- [Correlation Identifier](../correlation-identifier/): how the aggregator knows which messages belong together.
- [Scatter-Gather](../scatter-gather/): broadcasts a request and uses an aggregator to collect the replies.
- [Composed Message Processor](../composed-message-processor/): splitter, router, and aggregator working together.
- [Resequencer](../resequencer/): also stateful and correlation-driven, but reorders messages instead of combining them.
- [Process Manager](../process-manager/): a general stateful coordinator; an aggregator is a specialized one that only waits and combines.
- [Windowing](../windowing-stream-processing/): aggregation over time windows in stream processing.
- [Idempotent Receiver](../idempotent-receiver/): the deduplication the aggregator performs per part.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The "Aggregator" pattern, including completeness conditions and aggregation algorithms. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Aggregator", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Aggregator.html>
- Apache Camel documentation, "Aggregate". <https://camel.apache.org/components/latest/eips/aggregate-eip.html>
- Spring Integration reference, "Aggregator". <https://docs.spring.io/spring-integration/reference/aggregator.html>
- Claus Ibsen and Jonathan Anstey, *Camel in Action*, 2nd edition, Manning, 2018. <https://www.manning.com/books/camel-in-action-second-edition>
- Apache Flink documentation, "Windows". <https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/>
- Microsoft, "Gateway Aggregation pattern", Azure Architecture Center. The synchronous, request-time cousin. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 11, "Stream Processing", covers joins, windows, and fault tolerance for stateful stream operators.
