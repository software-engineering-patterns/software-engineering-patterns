---
title: Resequencer
slug: resequencer
category: enterprise-integration
kind: pattern
summary: Buffer messages that arrive out of order and release them in their correct sequence.
aliases:
  - Reorder Buffer
tags:
  - messaging
  - ordering
  - integration
  - stateful
related:
  - message-sequence
  - aggregator
  - correlation-identifier
  - sequential-convoy
  - competing-consumers
  - splitter
  - backpressure
  - idempotent-receiver
---

# Resequencer

## Summary

A Resequencer sits on a channel where messages can arrive out of order, holds early arrivals in a buffer, and passes messages on strictly in sequence. It relies on each message carrying a sequence number, so it can tell which message should come next and whether something is missing. It changes nothing about the messages themselves; it only changes when they are delivered.

## Also known as

Reorder buffer. Apache Camel calls the two main variants batch resequencing and stream resequencing. The same mechanism lives inside [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol), which reorders segments before handing bytes to the application.

## Intent

Restore a known order to a stream of related messages after parallel processing, multiple delivery paths, or retries have shuffled it, so that order-sensitive consumers see them in the sequence the producer intended.

## Problem

A payment provider sends you account events through webhooks: `funds.deposited`, `funds.reserved`, `funds.captured`, `funds.released`. Each event carries the account ID and an account-scoped sequence number. Your balance projection must apply them in order, because applying "captured" before "reserved" makes the available balance briefly negative and triggers a fraud alert.

But webhooks are delivered by a fleet of senders over separate HTTP connections, retried on failure, and processed on your side by several instances behind a load balancer. Event 42 can arrive before event 41. Event 40 can be retried and arrive again after 43. Nothing in the network guarantees order, and you added parallelism on purpose for throughput.

The same problem appears after a [Splitter](../splitter/) and a pool of [Competing Consumers](../competing-consumers/): items finish in whatever order the workers happened to process them, and a downstream system that expects them in document order sees chaos. In general, this is [out-of-order delivery](https://en.wikipedia.org/wiki/Out-of-order_delivery), and any time you trade a single pipe for several parallel ones you invite it.

## Context and forces

- **Parallelism and ordering pull in opposite directions.** Competing consumers, multiple partitions, and retries raise throughput and break order.
- **Some consumers truly need order.** Balance projections, state machines, and append-only logs often cannot tolerate reordering.
- **Messages can go missing or arrive very late.** If message 41 never comes, waiting for it forever blocks every later message: classic [head-of-line blocking](https://en.wikipedia.org/wiki/Head-of-line_blocking).
- **Buffers are finite.** If the gap persists while the producer keeps sending, the buffer grows until it exhausts memory.
- **Order is usually needed per key, not globally.** Account A's events must be ordered; account A and account B need not be ordered relative to each other.
- **Duplicates happen.** A retried message whose sequence number has already been released must not be released again.

## Solution

Insert a Resequencer in front of the order-sensitive consumer. For each ordering key (for example, an account ID), it keeps the next expected sequence number and a buffer of messages that arrived early. For each incoming message, it:

1. **Drops duplicates and stale messages**: anything with a sequence number lower than the next expected one, or already buffered.
2. **Buffers** the message if it is ahead of the next expected number.
3. **Releases** the message if it is exactly the next expected one, then keeps releasing from the buffer for as long as the following numbers are present.
4. **Handles gaps** with a policy: if the oldest buffered message has waited longer than a gap timeout, either skip the missing numbers and continue, or stop and raise an alarm, depending on how harmful a skipped message is.
5. **Protects itself** by bounding the buffer and pushing back (refusing or delaying acknowledgment) when it fills.

The participants are:

- **Producer**: assigns gap-free, monotonically increasing sequence numbers per key. Without this, the pattern cannot work.
- **Unordered channel**: anything that can reorder, including parallel workers and retries.
- **Resequencer**: holds per-key state (next expected number, buffer, oldest wait time).
- **Ordered output channel** and the **order-sensitive consumer**.

There are two main styles. A **batch resequencer** collects a group of related messages (for example, all parts of one split order) and sorts them before release; it is close to an [Aggregator](../aggregator/) that emits the parts instead of combining them. A **stream resequencer** releases continuously as soon as the next number arrives, which suits unbounded flows such as account events. The example below is a stream resequencer.

## Structure

```mermaid
sequenceDiagram
    participant P as Webhook handlers
    participant R as Resequencer (account 7)
    participant C as Balance projection
    Note over R: next expected = 40
    P->>R: event 41
    Note over R: buffer {41}
    P->>R: event 43
    Note over R: buffer {41, 43}
    P->>R: event 40
    R->>C: event 40
    R->>C: event 41
    Note over R: next expected = 42, buffer {43}
    P->>R: event 42
    R->>C: event 42
    R->>C: event 43
    P->>R: event 40 (retry)
    Note over R: stale, dropped
```

Events 41 and 43 arrive before 40, so they wait in the buffer. When 40 arrives it is released along with 41, the next in line. Event 43 stays buffered until 42 shows up. A late retry of 40 is recognized as already released and dropped. If 42 had never arrived, the gap timeout would decide whether to skip it or stop.

## Example

The resequencer keeps per-key state and is driven by two entry points: `accept` for each message and `checkGaps` on a timer. The gap policy is configurable because the right answer differs by domain: for a balance projection, skipping an event is worse than stopping, while for a live price feed, skipping a stale tick is fine.

```typescript
export interface Sequenced<T> {
  key: string;
  sequence: number;
  body: T;
}

export type GapPolicy = "skip" | "halt";

export class ResequencerBufferFullError extends Error {
  constructor(public readonly key: string, public readonly size: number) {
    super(`resequencer buffer for ${key} is full (${size} messages)`);
    this.name = "ResequencerBufferFullError";
  }
}

interface KeyState<T> {
  next: number;
  buffer: Map<number, Sequenced<T>>;
  waitingSince?: number;
  halted: boolean;
}

export interface ResequencerOptions<T> {
  firstSequence: (key: string) => Promise<number>; // e.g. last applied + 1, from the consumer's store
  deliver: (message: Sequenced<T>) => Promise<void>;
  onGap: (key: string, missingFrom: number, missingTo: number, policy: GapPolicy) => void;
  gapTimeoutMs: number;
  maxBufferPerKey: number;
  gapPolicy: GapPolicy;
  now?: () => number;
}

export class Resequencer<T> {
  private readonly states = new Map<string, KeyState<T>>();
  private readonly now: () => number;

  constructor(private readonly options: ResequencerOptions<T>) {
    this.now = options.now ?? Date.now;
  }

  async accept(message: Sequenced<T>): Promise<"delivered" | "buffered" | "stale"> {
    const state = await this.stateFor(message.key);
    if (message.sequence < state.next || state.buffer.has(message.sequence)) return "stale";

    if (message.sequence === state.next && !state.halted) {
      await this.options.deliver(message);
      state.next++;
      await this.drain(message.key, state);
      return "delivered";
    }

    if (state.buffer.size >= this.options.maxBufferPerKey) {
      throw new ResequencerBufferFullError(message.key, state.buffer.size); // caller should not ack
    }
    state.buffer.set(message.sequence, message);
    state.waitingSince ??= this.now();
    return "buffered";
  }

  /** Call on a timer. Applies the gap policy to keys that have waited too long. */
  async checkGaps(): Promise<void> {
    const deadline = this.now() - this.options.gapTimeoutMs;
    for (const [key, state] of this.states) {
      if (state.halted || state.waitingSince === undefined || state.waitingSince > deadline) continue;
      const lowestBuffered = Math.min(...state.buffer.keys());
      this.options.onGap(key, state.next, lowestBuffered - 1, this.options.gapPolicy);
      if (this.options.gapPolicy === "halt") {
        state.halted = true; // an operator must resolve the gap; messages keep buffering until full
        continue;
      }
      state.next = lowestBuffered;
      await this.drain(key, state);
    }
  }

  private async drain(key: string, state: KeyState<T>): Promise<void> {
    let candidate = state.buffer.get(state.next);
    while (candidate) {
      await this.options.deliver(candidate);
      state.buffer.delete(state.next);
      state.next++;
      candidate = state.buffer.get(state.next);
    }
    state.waitingSince = state.buffer.size > 0 ? this.now() : undefined;
    if (state.buffer.size === 0) this.states.delete(key); // reload from the consumer next time
  }

  private async stateFor(key: string): Promise<KeyState<T>> {
    let state = this.states.get(key);
    if (!state) {
      state = { next: await this.options.firstSequence(key), buffer: new Map(), halted: false };
      this.states.set(key, state);
    }
    return state;
  }
}
```

Usage for the account events. The projection stores the last applied sequence per account, which doubles as the resequencer's starting point after a restart. The webhook handler only acknowledges the sender once the event is either delivered or safely buffered.

```typescript
type AccountEvent =
  | { type: "funds.deposited"; amountCents: number }
  | { type: "funds.reserved"; amountCents: number; reservationId: string }
  | { type: "funds.captured"; reservationId: string }
  | { type: "funds.released"; reservationId: string };

declare const projection: {
  lastAppliedSequence(accountId: string): Promise<number>;
  apply(accountId: string, sequence: number, event: AccountEvent): Promise<void>;
};
declare function alertOnCall(summary: string): void;

const accountResequencer = new Resequencer<AccountEvent>({
  firstSequence: async (accountId) => (await projection.lastAppliedSequence(accountId)) + 1,
  deliver: (m) => projection.apply(m.key, m.sequence, m.body),
  onGap: (accountId, from, to, policy) =>
    alertOnCall(`account ${accountId}: events ${from}-${to} missing, policy ${policy}`),
  gapTimeoutMs: 60_000,
  maxBufferPerKey: 500,
  gapPolicy: "halt", // a skipped ledger event corrupts the balance, so stop instead
});

export async function handleWebhook(accountId: string, sequence: number, event: AccountEvent): Promise<number> {
  try {
    await accountResequencer.accept({ key: accountId, sequence, body: event });
    return 200;
  } catch (error) {
    if (error instanceof ResequencerBufferFullError) return 503; // sender retries later
    throw error;
  }
}

setInterval(() => void accountResequencer.checkGaps().catch(console.error), 10_000);
```

This in-memory version assumes all events for a given account reach the same process instance, for example through sticky routing or a partitioned queue keyed by account, and that calls for one key are handled one at a time. Two concurrent copies of the same event could otherwise both pass the "next expected" check while the first delivery is still awaiting; a per-key queue or a partition consumer gives you that serialization for free. With several instances and no affinity, you would move the per-key state into a shared store and lock per key, which is a good reason to prefer partitioned delivery in the first place.

## When to use

- A consumer needs messages in producer order, and something upstream (parallel workers, retries, multiple network paths) reorders them.
- Messages carry, or can be given, gap-free sequence numbers per ordering key.
- You want to keep parallel processing upstream for throughput and restore order only at the one point that needs it.
- After a [Splitter](../splitter/) and parallel processing, parts must reach a downstream system in their original document order, without being combined.

## When to not use

- Your broker can preserve order per key for you, through partition keys, message sessions, or FIFO message groups. Use that, as in the [Sequential Convoy](../sequential-convoy/) pattern, instead of rebuilding ordering in application code.
- Messages do not have reliable sequence numbers. Timestamps from different machines are not a substitute; clocks drift and ties happen.
- The consumer can be made order-insensitive instead, for example by using commutative operations, version checks, or "last writer wins" on a version number. That is usually cheaper and more robust.
- You need to combine related messages into one. That is an [Aggregator](../aggregator/).
- Latency matters more than order, and stale messages can simply be dropped. A version check at the consumer is enough.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Restores order without giving up upstream parallelism | Adds latency: one late message delays everything behind it |
| Keeps order-sensitive logic simple downstream | Stateful, with buffers that need bounds and persistence |
| Detects missing messages explicitly | Gap handling is a business decision with no safe default |
| Drops duplicates and stale retries as a side effect | Requires gap-free sequence numbers from the producer |
| Works per key, so unrelated streams do not block each other | Scaling out needs key affinity or shared, locked state |

The central tension is between ordering and liveness. A strict resequencer never delivers out of order, but a single lost message stalls its key forever. A lenient one keeps flowing by skipping gaps, at the cost of occasionally delivering an incomplete history. Most systems need both, chosen per stream: halt and alert for financial ledgers, skip and log for telemetry. Whatever you choose, make gaps visible as metrics and alerts, because a silent stall looks exactly like a quiet day.

## Implementation notes

- **Sequence numbers come from the producer.** They must be assigned where the true order is known, usually at the source of truth, per key, without gaps. If the producer cannot guarantee gap-free numbers, gap detection becomes guesswork.
- **Persist the next expected number with the consumer's state.** Storing it next to the projection, in the same transaction as the applied event, makes restarts safe and makes the resequencer's own state reconstructible.
- **Bound the buffer and push back.** When a key's buffer fills, stop acknowledging new messages so the broker or sender holds them. Hohpe and Woolf suggest throttling the producer through acknowledgments for the same reason; see [Backpressure](../backpressure/).
- **Choose the ordering key carefully.** Too coarse (a single global sequence) serializes everything; too fine loses ordering you needed.
- **Prefer infrastructure ordering where available.** Kafka preserves order within a partition, Azure Service Bus sessions and Amazon SQS FIFO message groups preserve order per group. A resequencer is the fallback when the path between producer and consumer cannot preserve order.
- **Test the nasty cases.** Out of order, duplicate, gap then late arrival, buffer full, restart mid-gap. An injectable clock makes gap timeouts testable without sleeping.

## Known uses

- Apache Camel's `resequence` processor offers batch and stream resequencing, with configurable timeouts and capacity.
- Spring Integration provides a resequencer that uses the sequence-number header set by its splitters, with an option to release partial sequences.
- TCP numbers every byte and reorders received segments before delivering them to the application, as specified in RFC 9293.
- Azure Service Bus message sessions and Amazon SQS FIFO queues preserve order per group at the broker, removing the need for a resequencer in many designs.

## Related patterns

- [Message Sequence](../message-sequence/): defines the sequence metadata a resequencer depends on.
- [Aggregator](../aggregator/): also correlates and buffers, but combines messages into one instead of releasing them in order.
- [Correlation Identifier](../correlation-identifier/): identifies the ordering key or group a message belongs to.
- [Sequential Convoy](../sequential-convoy/): preserves order per group in the broker, often removing the need for a resequencer.
- [Competing Consumers](../competing-consumers/): the usual source of reordering that a resequencer repairs.
- [Splitter](../splitter/): stamps the positions a batch resequencer sorts by.
- [Backpressure](../backpressure/): what a full resequencer buffer must apply upstream.
- [Idempotent Receiver](../idempotent-receiver/): the duplicate dropping that a resequencer does as a side effect.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The "Resequencer" pattern. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Resequencer", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Resequencer.html>
- Apache Camel documentation, "Resequence". <https://camel.apache.org/components/latest/eips/resequence-eip.html>
- Spring Integration reference, "Resequencer". <https://docs.spring.io/spring-integration/reference/resequencer.html>
- Microsoft, "Sequential Convoy pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Microsoft, "Message sessions", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- W. Eddy (editor), "Transmission Control Protocol (TCP)", RFC 9293, IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9293>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 9, "Consistency and Consensus", discusses ordering guarantees and total order broadcast.
