---
title: Splitter
slug: splitter
category: enterprise-integration
kind: pattern
summary: Break a message that contains several elements into a series of smaller messages, one per element, so each can be processed on its own.
aliases:
  - Message Splitter
  - Iterating Splitter
tags:
  - messaging
  - routing
  - integration
  - batch
related:
  - aggregator
  - message-sequence
  - composed-message-processor
  - correlation-identifier
  - recipient-list
  - content-filter
  - claim-check
  - idempotent-receiver
---

# Splitter

## Summary

A Splitter takes one composite message, such as an order with twenty line items or a file with fifty thousand payment records, and publishes a separate message for each element. Each new message carries enough context to be processed independently, plus metadata (a correlation identifier, a position, and a count or "last" flag) that lets a later step put the results back together. It is the first half of the most common pairing in message-based integration: split, process, aggregate.

## Also known as

Message Splitter. Hohpe and Woolf call the common variant that walks a collection inside the message an Iterating Splitter, and a splitter that always cuts a message into the same fixed set of parts a Static Splitter. In stream processing the same operation is a "flat map".

## Intent

Let downstream components work on one element at a time, at their own pace and possibly in parallel, even though the elements arrived bundled together in a single message.

## Problem

An online store receives orders as single messages. A typical order has a header (customer, shipping address, payment reference) and a list of line items. Fulfillment, however, works per item: each item may ship from a different warehouse, needs its own inventory reservation, and may be backordered while the rest of the order goes out.

If the fulfillment service receives the whole order, it has to loop over the items itself. Now one service owns the logic for every warehouse. One failing reservation fails the whole message, so the broker redelivers it and the items that already succeeded get reserved twice unless you add bookkeeping. An order with 400 items from a wholesale customer takes minutes to process while small orders wait behind it. And you cannot scale item processing across several consumers, because the unit of work the broker sees is the order.

The same shape shows up everywhere: a bank sends one settlement file with thousands of transactions; a supplier sends one catalog feed with every product; an API accepts a batch request with a hundred commands. The message is the unit of transport, but it is the wrong unit of work.

## Context and forces

- **Transport units and work units differ.** Senders batch for efficiency; receivers want small, independent tasks.
- **Each element needs some shared context.** A line item without the customer and shipping address is useless downstream, but copying the whole order into every part wastes space.
- **Results often have to come back together.** The customer gets one confirmation email, not twenty, so the parts must be correlatable later.
- **Failures should be isolated.** One bad record in a file of fifty thousand should not block the other 49,999.
- **Large inputs may not fit in memory.** A multi-gigabyte file must be split as a stream, without knowing the final count up front.
- **Splitting is not atomic.** If the splitter crashes after publishing twelve of twenty parts, a retry must not create a second copy of the first twelve.

## Solution

Insert a Splitter between the producer of the composite message and the consumers of its elements. For each incoming message, the Splitter:

1. **Extracts the elements**: the line items, records, or sub-documents that form the unit of work.
2. **Builds one message per element**, copying in the shared context each element needs (for example, the customer ID and shipping address) and leaving out the rest.
3. **Stamps sequence metadata**: a [Correlation Identifier](../correlation-identifier/) pointing back to the original message, the element's position, and either the total count or a "last element" flag. This is the same metadata a [Message Sequence](../message-sequence/) uses.
4. **Gives each part a deterministic identity**, such as `orderId:lineNumber`, so that if the split is retried, downstream [Idempotent Receivers](../idempotent-receiver/) recognize duplicates.
5. **Publishes the parts** to an output channel, from which they can be routed, processed in parallel by [Competing Consumers](../competing-consumers/), or sent to different destinations.

The participants are:

- **Composite message**: the input, containing a collection or several distinct parts.
- **Splitter**: knows the structure of the input and how to cut it.
- **Part messages**: self-contained, each with its own body and sequence metadata.
- **Downstream processors**: work on one part at a time.
- **Aggregator** (often): reassembles results using the correlation and sequence metadata.

A splitter differs from a [Content Filter](../content-filter/), which removes fields and keeps one message, and from a [Recipient List](../recipient-list/), which copies the whole message to several places. A splitter produces several different messages from one.

## Structure

```mermaid
flowchart LR
    O[Order service] --> IN[(orders)]
    IN --> S[[Splitter]]
    S -->|line 1 of 3| OUT[(order-lines)]
    S -->|line 2 of 3| OUT
    S -->|line 3 of 3| OUT
    OUT --> W1[Fulfillment worker]
    OUT --> W2[Fulfillment worker]
    W1 --> R[(line-results)]
    W2 --> R
    R --> A[[Aggregator]]
    A --> C[Order confirmation]
```

An order with three lines arrives on the `orders` channel. The splitter publishes three line messages, each tagged with the order ID, its position, and the total of three. Several fulfillment workers compete for those messages, so lines are reserved in parallel. Results flow to an [Aggregator](../aggregator/) that waits until it has seen three results for the order, then produces one confirmation. The aggregator is optional; if nothing needs a combined answer, the split parts simply flow on.

## Example

The example shows two splitters. The first is an iterating splitter for orders, where the whole message is in memory and the count is known. The second is a streaming splitter for a settlement file, where the count is unknown until the end, so each part carries a "last" flag instead.

```typescript
export interface Envelope<T> {
  messageId: string;
  correlationId: string;
  sequence?: { position: number; size?: number; last: boolean };
  body: T;
}

interface Address { line1: string; city: string; postalCode: string; country: string }
interface OrderLine { lineNumber: number; sku: string; quantity: number; unitPriceCents: number }
interface Order {
  orderId: string;
  customerId: string;
  shipTo: Address;
  paymentReference: string;
  lines: OrderLine[];
}

// What fulfillment needs per line: the line plus a little shared context.
export interface LineFulfillmentTask {
  orderId: string;
  customerId: string;
  shipTo: Address;
  line: OrderLine;
}

export function splitOrder(message: Envelope<Order>): Envelope<LineFulfillmentTask>[] {
  const { orderId, customerId, shipTo, lines } = message.body;
  if (lines.length === 0) return [];

  return lines.map((line, index) => ({
    messageId: `${orderId}:line:${line.lineNumber}`, // deterministic, so a retried split is deduplicated downstream
    correlationId: orderId,
    sequence: { position: index + 1, size: lines.length, last: index === lines.length - 1 },
    body: { orderId, customerId, shipTo, line },
  }));
}
```

The streaming splitter uses an async generator. It holds back one record so it can tell whether the current one is the last, which is how you set a "last" flag without knowing the total in advance.

```typescript
export interface SettlementRecord {
  transactionId: string;
  merchantId: string;
  amountCents: number;
  currency: string;
}

function parseSettlementLine(line: string): SettlementRecord {
  const [transactionId, merchantId, amount, currency] = line.split(",");
  if (!transactionId || !merchantId || !amount || !currency) {
    throw new Error(`malformed settlement line: ${line}`);
  }
  return { transactionId, merchantId, amountCents: Number.parseInt(amount, 10), currency };
}

export async function* splitSettlementFile(
  batchId: string,
  lines: AsyncIterable<string>,
): AsyncGenerator<Envelope<SettlementRecord>> {
  let pending: SettlementRecord | undefined;
  let position = 0;

  for await (const raw of lines) {
    if (raw.trim() === "" || raw.startsWith("#")) continue;
    const record = parseSettlementLine(raw);
    if (pending) yield toPart(batchId, pending, ++position, false);
    pending = record;
  }
  if (pending) yield toPart(batchId, pending, ++position, true);
}

function toPart(batchId: string, record: SettlementRecord, position: number, last: boolean): Envelope<SettlementRecord> {
  return {
    messageId: `${batchId}:${record.transactionId}`,
    correlationId: batchId,
    sequence: { position, last },
    body: record,
  };
}
```

Usage: the order splitter runs inside a message handler, and the file splitter streams from object storage to the broker without ever holding the whole file.

```typescript
declare function publish(channel: string, message: Envelope<unknown>): Promise<void>;
declare function readLines(objectKey: string): AsyncIterable<string>;

export async function onOrderPlaced(message: Envelope<Order>): Promise<void> {
  const parts = splitOrder(message);
  // Publish sequentially to keep ordering simple; a retry republishes the same deterministic IDs.
  for (const part of parts) await publish("order-lines", part);
}

export async function onSettlementFileArrived(objectKey: string, batchId: string): Promise<number> {
  let count = 0;
  for await (const part of splitSettlementFile(batchId, readLines(objectKey))) {
    await publish("settlement-records", part);
    count++;
  }
  return count;
}
```

Notice what is copied into each line task: the order ID, customer ID, and shipping address, because fulfillment needs them. The payment reference is left out, because fulfillment does not need it, and every field you copy is a field that can go stale or leak.

## When to use

- A message bundles several elements that downstream steps must handle one at a time.
- Elements need different treatment or different destinations, for example items shipping from different warehouses.
- You want to process elements in parallel across several consumers, or isolate failures so one bad element does not fail the batch.
- A large file or batch arrives and should be fed into a message-driven system incrementally, as a stream.
- You plan to reassemble results later with an [Aggregator](../aggregator/), possibly as part of a [Composed Message Processor](../composed-message-processor/).

## When to not use

- The elements are only meaningful together, for example the debit and credit legs of one ledger entry. Splitting them invites partial processing of something that must be atomic.
- The downstream system already accepts batches efficiently, such as a bulk database insert or a bulk API. Splitting and then re-batching just adds overhead.
- The message is large only because of an attachment. Use a [Claim Check](../claim-check/) to move the payload out of the message instead.
- You want to drop irrelevant fields, not create several messages. That is a [Content Filter](../content-filter/).
- You want to send the same whole message to several places. That is a [Recipient List](../recipient-list/) or a [Publish-Subscribe Channel](../publish-subscribe-channel/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Small, independent units of work that can be retried individually | More messages, more broker load, and more per-message overhead |
| Enables parallel processing with competing consumers | Ordering across parts is lost unless you add a [Resequencer](../resequencer/) |
| Failures are isolated to the element that caused them | Reassembly needs correlation metadata and an aggregator with state |
| Streaming splits handle inputs larger than memory | Partial splits after a crash must be made safe with deterministic IDs |
| Each part carries only the context it needs | Copied context can drift from the source and must be chosen carefully |

The central tension is between independence and coherence. Splitting buys you parallelism and failure isolation, but it breaks the original message's natural transaction boundary: once twenty line items are in flight separately, "the order" exists only as a correlation ID. If the business needs an all-or-nothing outcome, you will need an aggregator to detect incomplete sets and possibly a [Saga](../saga/) or compensating steps to undo partial work. Split when the elements are genuinely independent at the business level, not merely because they are physically separate in the data.

## Implementation notes

- **Always stamp sequence metadata, even if nothing reassembles today.** Adding it later means changing every consumer. A correlation ID, position, and size or last flag cost a few bytes.
- **Make child IDs deterministic.** Derive them from the parent ID and a stable element key, not from a random UUID. That turns a retried split into harmless duplicates instead of double work.
- **Handle the empty case explicitly.** An order with zero lines produces zero parts, so an aggregator waiting for "size" parts will never fire. Either send a single "empty" marker message or skip aggregation for that message.
- **Decide about bad elements.** In a streaming split, a malformed record can either abort the whole split or be routed to an [Invalid Message Channel](../invalid-message-channel/) while the rest continue. The example throws; production feeds usually divert.
- **Mind the transaction boundary.** If consuming the input and publishing the parts are not in one transaction, use a [Transactional Outbox](../transactional-outbox/) or rely on idempotent consumers to tolerate replays.
- **Variation: hierarchical splits.** Nested structures (order, then shipment groups, then lines) can be split in stages. Keep a correlation chain so each level can be reassembled in turn.
- **Testing.** Splitting is usually a pure function from one message to a list. Test it as one: count, positions, last flag, copied context, and the empty and single-element cases.

## Known uses

- Apache Camel's `split` processor supports streaming, parallel processing, and an optional aggregation strategy, and sets headers such as `CamelSplitIndex`, `CamelSplitSize`, and `CamelSplitComplete` on each part.
- Spring Integration splitters, by default, apply sequence details (correlation ID, sequence number, and sequence size headers) that its aggregators and resequencers understand.
- AWS Step Functions' Map state runs a set of steps for each element of an input array, and its distributed mode can iterate over large datasets stored in Amazon S3.
- Stream processors such as Kafka Streams and Apache Flink expose the same idea as a `flatMap` operation that turns one record into zero or more records.

## Related patterns

- [Aggregator](../aggregator/): the inverse; collects related messages back into one.
- [Message Sequence](../message-sequence/): splits a single large payload for transport and reassembles it at the receiver, whereas a splitter creates independent units of work.
- [Composed Message Processor](../composed-message-processor/): splitter, router, and aggregator combined to process a composite message.
- [Correlation Identifier](../correlation-identifier/): the metadata that ties parts back to their parent.
- [Recipient List](../recipient-list/): copies a whole message to several destinations rather than cutting it into parts.
- [Content Filter](../content-filter/): reduces one message to fewer fields instead of producing several messages.
- [Claim Check](../claim-check/): handles large messages by storing the payload, not by splitting it.
- [Idempotent Receiver](../idempotent-receiver/): makes duplicate parts from a retried split harmless.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The "Splitter" pattern, including iterating and static splitters. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Splitter", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Sequencer.html>
- Gregor Hohpe and Bobby Woolf, "Message Sequence", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSequence.html>
- Apache Camel documentation, "Split". <https://camel.apache.org/components/latest/eips/split-eip.html>
- Spring Integration reference, "Splitter". <https://docs.spring.io/spring-integration/reference/splitter.html>
- AWS documentation, "Map workflow state", AWS Step Functions Developer Guide. <https://docs.aws.amazon.com/step-functions/latest/dg/state-map.html>
- Claus Ibsen and Jonathan Anstey, *Camel in Action*, 2nd edition, Manning, 2018. <https://www.manning.com/books/camel-in-action-second-edition>
- Wikipedia, "Batch processing". <https://en.wikipedia.org/wiki/Batch_processing>
