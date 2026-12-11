---
title: Message Sequence
slug: message-sequence
category: enterprise-integration
kind: pattern
summary: Send one large logical payload as a numbered series of messages that the receiver can recognize, order, and reassemble.
aliases:
  - Message Group
  - Chunked Message
tags:
  - messaging
  - integration
  - large-payloads
  - ordering
related:
  - splitter
  - aggregator
  - resequencer
  - claim-check
  - correlation-identifier
  - message
  - idempotent-receiver
  - sequential-convoy
---

# Message Sequence

## Summary

A Message Sequence carries one logical piece of data across a messaging system as several physical messages. Each message carries a sequence identifier shared by the whole set, its position within the set, and either the total count or an end marker. The receiver uses those three fields to tell when it has every part, put them in order, and rebuild the original payload.

## Also known as

Message Group (the term used by Java Message Service (JMS) properties and several brokers), Chunked Message, Multi-part Message.

## Intent

Move data that is too large, or too naturally incremental, for a single message, while keeping enough metadata on every part that the receiver can treat the parts as one unit and detect when something is missing.

## Problem

Suppose a warehouse system publishes a nightly stock snapshot to a pricing service: 400,000 rows, about 60 MB as JSON. The broker you use caps messages at around a megabyte, and even where the limit is configurable, huge messages make brokers slow, consume memory on every hop, and turn a single network hiccup into a full resend.

The obvious move is to cut the snapshot into 200-row pieces and send each as its own message. Now the pricing service receives a stream of fragments with no idea which night they belong to, whether they arrived in order, or whether it has them all. If it reprices as soon as fragments arrive, it may act on half a snapshot. If two nights' snapshots overlap because yesterday's run was delayed, fragments from both get mixed together. If fragment 1,412 of 2,000 is lost or lands on a [Dead Letter Channel](../dead-letter-channel/), nothing tells the receiver to wait or to give up.

Messaging systems deliberately treat each message as independent, which is great for scaling and terrible for data that only makes sense as a whole. You need a convention that restores the "whole" on top of independent messages.

## Context and forces

- **Size limits are real.** Brokers, queues, and HTTP gateways all impose maximum message sizes, and performance degrades well before the hard limit.
- **Messages are independent by default.** Brokers may deliver them out of order, to different consumers, or more than once.
- **Partial data can be dangerous.** Acting on 70 percent of a price list or a payroll file is often worse than acting on none of it.
- **The receiver must know when it is done.** Without a count or an end marker, "no more messages right now" is indistinguishable from "no more messages ever".
- **Retransmission should be cheap.** Losing one part should not require resending the whole payload.
- **State has a cost.** The receiver must buffer parts until the set is complete, which means memory, storage, and cleanup of sets that never finish.

## Solution

Tag every message in the set with three pieces of metadata, usually in headers rather than the body:

- **Sequence identifier**: a unique value shared by every part of one logical payload, such as a UUID or a business key plus a run timestamp.
- **Position**: the part's index within the set (0-based or 1-based; pick one and document it).
- **Size or end indicator**: either the total part count on every message, or a flag on the last message saying "this is the end". A total count is easier to work with, because the receiver can check completeness at any moment; an end flag lets the sender stream without knowing the length in advance.

The participants are:

- **Sender**: cuts the payload into parts, stamps the sequence metadata, and sends each part on the same channel.
- **Channel**: delivers the parts, possibly out of order or more than once.
- **Receiver (reassembler)**: groups parts by sequence identifier, stores them by position, ignores duplicates, and releases the reassembled payload once every position is present. It also enforces a deadline so that incomplete sets do not live forever.

The receiver side is a specialized [Aggregator](../aggregator/) whose completion rule is "all positions 0 to n-1 are present". If the payload must be processed in order but not as a whole, the receiver can instead act as a [Resequencer](../resequencer/), releasing parts in order as gaps close.

## Structure

```mermaid
sequenceDiagram
    participant S as Sender
    participant C as Channel
    participant R as Reassembler
    participant H as Handler
    S->>C: part 0 of 3 (seq=snap-42)
    S->>C: part 2 of 3 (seq=snap-42)
    S->>C: part 1 of 3 (seq=snap-42)
    C->>R: part 0
    C->>R: part 2
    Note over R: buffer, wait for gap at position 1
    C->>R: part 1
    Note over R: all 3 positions present
    R->>H: reassembled payload
```

The sender emits parts in order, but the channel may reorder them. The reassembler keys its buffer by sequence identifier, slots each part into its position, and hands the complete payload to the business handler only once the count matches. Parts for a different sequence identifier go into a different buffer, so overlapping runs cannot contaminate each other.

## Example

A warehouse publishes its stock snapshot in chunks; the pricing service reassembles it. The sender stamps headers, the receiver handles duplicates, out-of-order arrival, and expiry of incomplete sets.

```typescript
import { randomUUID } from "node:crypto";

interface SequenceHeaders {
  sequenceId: string;
  position: number; // 0-based
  size: number;     // total parts in this sequence
}

interface Envelope<T> {
  headers: SequenceHeaders & { messageId: string; sentAt: string };
  body: T;
}

interface StockRow { sku: string; warehouse: string; onHand: number }

interface Publisher {
  publish(channel: string, message: Envelope<StockRow[]>): Promise<void>;
}

export async function publishSnapshot(
  publisher: Publisher,
  rows: StockRow[],
  chunkSize = 200,
): Promise<string> {
  const sequenceId = `snapshot-${new Date().toISOString().slice(0, 10)}-${randomUUID()}`;
  const size = Math.max(1, Math.ceil(rows.length / chunkSize));
  for (let position = 0; position < size; position++) {
    const body = rows.slice(position * chunkSize, (position + 1) * chunkSize);
    await publisher.publish("inventory.snapshots", {
      headers: { sequenceId, position, size, messageId: randomUUID(), sentAt: new Date().toISOString() },
      body,
    });
  }
  return sequenceId;
}
```

The reassembler keeps one buffer per sequence. In production you would keep this state in a database or a key-value store so that a restart does not lose half-received sequences; an in-memory map keeps the example short.

```typescript
interface PartialSequence<T> {
  size: number;
  parts: Map<number, T>;
  firstSeenAt: number;
}

export class SequenceReassembler<T> {
  private readonly pending = new Map<string, PartialSequence<T>>();
  private readonly completed = new Set<string>(); // guards against late duplicates

  constructor(
    private readonly onComplete: (sequenceId: string, parts: T[]) => Promise<void>,
    private readonly onAbandoned: (sequenceId: string, received: number, size: number) => void,
    private readonly maxAgeMs = 15 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async accept(message: Envelope<T>): Promise<void> {
    const { sequenceId, position, size } = message.headers;
    if (this.completed.has(sequenceId)) return; // redelivery after completion
    if (!Number.isInteger(position) || position < 0 || position >= size) {
      throw new Error(`Invalid position ${position} for sequence ${sequenceId} of size ${size}`);
    }

    let seq = this.pending.get(sequenceId);
    if (!seq) {
      seq = { size, parts: new Map(), firstSeenAt: this.now() };
      this.pending.set(sequenceId, seq);
    } else if (seq.size !== size) {
      throw new Error(`Inconsistent size for sequence ${sequenceId}: ${seq.size} vs ${size}`);
    }

    if (!seq.parts.has(position)) seq.parts.set(position, message.body); // duplicates are ignored

    if (seq.parts.size === seq.size) {
      const ordered = Array.from({ length: seq.size }, (_, i) => seq.parts.get(i)!);
      this.pending.delete(sequenceId);
      this.completed.add(sequenceId);
      await this.onComplete(sequenceId, ordered);
    }
  }

  sweepExpired(): void {
    const cutoff = this.now() - this.maxAgeMs;
    for (const [id, seq] of this.pending) {
      if (seq.firstSeenAt < cutoff) {
        this.pending.delete(id);
        this.onAbandoned(id, seq.parts.size, seq.size);
      }
    }
  }
}

// Usage in the pricing service
const reassembler = new SequenceReassembler<StockRow[]>(
  async (sequenceId, chunks) => {
    const rows = chunks.flat();
    await repriceFromSnapshot(rows); // runs only on a complete snapshot
    console.info(`Repriced from ${sequenceId}: ${rows.length} rows`);
  },
  (sequenceId, received, size) =>
    console.error(`Abandoned ${sequenceId}: ${received}/${size} parts after timeout`),
);

setInterval(() => reassembler.sweepExpired(), 60_000);
subscribe("inventory.snapshots", (message: Envelope<StockRow[]>) => reassembler.accept(message));

declare function repriceFromSnapshot(rows: StockRow[]): Promise<void>;
declare function subscribe<T>(channel: string, handler: (message: T) => Promise<void>): void;
```

Three details matter. The size travels on every part, so the receiver can judge completeness no matter which part arrives first. Duplicate parts are dropped by position, which makes redelivery harmless (the same idea as an [Idempotent Receiver](../idempotent-receiver/)). And the sweeper turns "a part never arrived" into an explicit, logged event instead of a silent memory leak.

## When to use

- A payload exceeds the broker's message size limit, or is large enough to hurt throughput, and you cannot or do not want to store it elsewhere.
- The data is produced incrementally (a long query result, a file read in blocks) and you want to start sending before it is complete.
- The receiver must act only on a complete set, such as a full price list, a payroll batch, or a complete reconciliation file.
- You need cheap partial retransmission: losing one chunk should cost one chunk.
- Multiple messages form a logical group that must be handled by one consumer in order, and your broker supports group or session semantics.

## When to not use

- The payload can live in blob storage and travel as a reference. A [Claim Check](../claim-check/) is usually simpler than chunking and reassembling.
- The parts are meaningful on their own. If each order line can be processed independently, use a [Splitter](../splitter/) and let each message stand alone, with no reassembly step.
- The data is a continuous stream with no natural end. Treat it as a stream of events, not a sequence you wait to complete.
- Consumers are scaled out as [Competing Consumers](../competing-consumers/) without group affinity, and you have no shared store for partial sequences. Parts will scatter across instances that cannot see each other's buffers.
- The receiver cannot afford to hold state, for example a stateless function with tight memory limits.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Works within broker size limits without external storage | The receiver must hold state for partial sequences |
| Lost or failed parts can be resent individually | Requires a timeout policy and handling for incomplete sets |
| Receiver can verify completeness before acting | Ordering and completeness logic is easy to get subtly wrong |
| Sender can stream data before knowing its full size (with an end marker) | An end marker alone makes gap detection harder than a total count |
| Group semantics in brokers can route all parts to one consumer | Group affinity reduces the parallelism of competing consumers |

The central tension is between keeping messages small and keeping data whole. Every chunk you add is another message that can be delayed, duplicated, or lost, and the receiver pays for that with state and timeouts. If the only reason for chunking is size, a claim check usually wins. Reach for a Message Sequence when the data is genuinely produced in parts, when storage outside the messaging system is not an option, or when you need the broker to keep a group together.

## Implementation notes

- **Prefer a total count over an end flag.** With only an end flag, the receiver knows the total only after the last part arrives, and must keep waiting if it arrived early. If you stream and cannot know the count upfront, send the end flag with the final position so the receiver can still check for gaps.
- **Make the sequence identifier unique per run.** "inventory-snapshot" is not an identifier; "inventory-snapshot-2026-12-11-<uuid>" is. Reused identifiers merge runs.
- **Persist partial state.** If the receiver restarts, an in-memory buffer loses every partial sequence. Store parts in a database table keyed by sequence and position, or use broker features that keep groups intact.
- **Decide what an incomplete sequence means.** Abandon and alert, ask the sender to resend missing positions, or process what you have and mark it partial. Write the choice down.
- **Use broker group support where it exists.** Brokers that route all messages with the same group key to one consumer remove the cross-instance buffering problem, at the cost of parallelism.
- **Validate consistency.** Reject a part whose size disagrees with the parts already received; it usually means two runs share an identifier.
- **Test with shuffled, duplicated, and missing parts.** A property-based test that permutes delivery order catches most reassembly bugs.

## Known uses

- The JMS specification defines the optional properties `JMSXGroupID` and `JMSXGroupSeq` for identifying a message group and a message's position in it, and brokers such as Apache ActiveMQ use the group ID to send all messages of a group to the same consumer.
- Azure Service Bus sessions group related messages under a session ID and deliver them in order to a single receiver.
- Amazon SQS FIFO queues use a message group ID to keep messages in a group ordered and processed one at a time.
- Apache Camel and Spring Integration both set sequence headers when splitting a message (for example Camel's `CamelSplitIndex` and `CamelSplitSize` exchange properties, Spring Integration's `sequenceNumber` and `sequenceSize` headers) so that a downstream aggregator can reassemble the set.
- Network protocols use the same idea at a lower level: [IP fragmentation](https://en.wikipedia.org/wiki/IP_fragmentation) carries an identifier, offset, and more-fragments flag, and TCP numbers every byte so the receiver can reorder and detect gaps.

## Related patterns

- [Splitter](../splitter/): breaks a composite message into independent messages; a sequence breaks one payload into dependent parts.
- [Aggregator](../aggregator/): the general pattern for combining related messages; a sequence reassembler is an aggregator with a positional completeness rule.
- [Resequencer](../resequencer/): restores order to a stream without necessarily waiting for the whole set.
- [Claim Check](../claim-check/): the usual alternative for large payloads, storing the data and sending a reference.
- [Correlation Identifier](../correlation-identifier/): links a reply to its request; the sequence identifier plays a similar linking role for parts.
- [Message](../message/): the unit that a sequence spreads one payload across.
- [Idempotent Receiver](../idempotent-receiver/): makes redelivered parts harmless.
- [Sequential Convoy](../sequential-convoy/): processes related messages in order while still scaling across unrelated groups.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> The book that names the pattern.
- Gregor Hohpe, "Message Sequence", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSequence.html>
- Gregor Hohpe, "Aggregator", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Aggregator.html>
- Jakarta Messaging 3.1 specification, Eclipse Foundation. Defines the `JMSXGroupID` and `JMSXGroupSeq` properties. <https://jakarta.ee/specifications/messaging/3.1/>
- Microsoft, "Message sessions", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- Amazon Web Services, "Amazon SQS FIFO queues", Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues.html>
- Microsoft, "Sequential Convoy pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 11 covers ordering and partitioning in message brokers.
- Wikipedia, "Enterprise Integration Patterns". <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
