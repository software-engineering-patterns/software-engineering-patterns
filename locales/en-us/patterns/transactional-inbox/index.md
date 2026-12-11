---
title: Transactional Inbox
slug: transactional-inbox
category: distributed-systems
kind: pattern
summary: Record each incoming message's ID in an inbox table in the same database transaction as the state change it causes, so redelivered messages are detected and processed only once.
aliases:
  - Inbox
  - Inbox pattern
  - Idempotent Consumer
tags:
  - distributed-systems
  - microservices
  - messaging
  - idempotency
  - reliability
related:
  - transactional-outbox
  - idempotent-receiver
  - idempotency-key
  - saga
  - dead-letter-channel
  - competing-consumers
  - guaranteed-delivery
---

# Transactional Inbox

## Summary

Message brokers deliver at least once, so a consumer will sometimes receive the same message twice. The Transactional Inbox stores the ID of every processed message in an inbox table, and inserts that ID in the same local database transaction as the business change the message triggers. A redelivered message finds its ID already present and is acknowledged without being applied again, which gives you effectively-once processing on top of at-least-once delivery.

## Also known as

Inbox, Inbox pattern. Chris Richardson's catalog calls the general goal Idempotent Consumer; the inbox table is the most common way to implement it. Some frameworks, such as NServiceBus, bundle the inbox into a feature named "Outbox" that covers both directions.

## Intent

Make a message consumer apply each message's effects exactly once, even when the broker redelivers messages, by tying the record of "this message was handled" to the same atomic commit as the handling itself.

## Problem

A shipping service subscribes to `PaymentAuthorized` events and, for each one, creates a shipment and decrements a courier's daily capacity. The broker guarantees at-least-once delivery. That guarantee is honest: if the consumer crashes after committing its database transaction but before acknowledging the message, or if the acknowledgment is lost on the network, or if a consumer group rebalances, the broker sends the message again.

Most of the time a duplicate is harmless. Sometimes it is not. A second shipment for the same order means two parcels and a confused customer. A second decrement of courier capacity means the courier looks full when it is not. Upstream, a producer using a [Transactional Outbox](../transactional-outbox/) is designed to republish after a crash, so duplicates are a normal, expected part of the system, not a rare broker bug.

The obvious fix is "check whether we already did this", but where does that check live? An in-memory set of seen IDs disappears on restart and is not shared across instances. A check in Redis followed by a database write leaves a gap: crash between the two and the message is marked handled but its effects are lost, or the reverse. The record of handling must commit atomically with the effect.

Some handlers are naturally [idempotent](https://en.wikipedia.org/wiki/Idempotence), such as "set the order status to shipped". Many are not: "add 1 to a counter", "insert a shipment", "send an email". You need a mechanism that works for all of them.

## Context and forces

- **At-least-once is the realistic delivery guarantee.** Exactly-once delivery across a network is not achievable in general; deduplication at the consumer is how you get exactly-once effects.
- **Effects and bookkeeping must agree.** The marker "message handled" and the business change must both commit or both roll back.
- **Many handlers are not naturally idempotent.** Inserts, increments, and calls to external systems repeat their effect when repeated.
- **Consumers scale out.** Several instances may receive the same redelivered message at nearly the same time, so the check must be safe under concurrency.
- **Storage is not free.** Recording every message ID forever grows without bound.
- **Messages need stable IDs.** Deduplication only works if the producer assigns an ID once and every redelivery carries the same one.

## Solution

Create an `inbox` table in the consumer's own database, keyed by message ID (often combined with the consumer or handler name, so several handlers in one service can process the same message independently). When a message arrives:

1. Begin a local transaction.
2. Insert the message ID into the inbox. If the insert hits the primary key constraint, the message was already processed: commit nothing, acknowledge the message, and stop.
3. Apply the business change in the same transaction.
4. Commit, then acknowledge the message to the broker.

If the process crashes before the commit, nothing was recorded and the redelivery is processed normally. If it crashes after the commit but before the acknowledgment, the redelivery finds the ID and is skipped. Concurrent duplicates race on the primary key: the database lets one insert win and makes the other wait, then fail.

A second variant, sometimes called the store-then-process inbox, writes the whole message into the inbox table and acknowledges the broker immediately; a separate worker then processes inbox rows in order and marks them done. This decouples consumption from processing, smooths bursts, and lets you reorder or retry locally, at the cost of a second processing loop.

The participants are:

- **Message broker**: delivers messages at least once.
- **Consumer**: receives messages and runs the handler inside a transaction.
- **Inbox table**: durable record of processed message IDs, with a uniqueness constraint.
- **Handler**: the business logic, which only has to be correct for a single execution.
- **Cleanup job**: removes inbox rows older than the broker's maximum redelivery window.

## Structure

```mermaid
sequenceDiagram
    participant B as Message broker
    participant C as Shipping consumer
    participant D as Shipping database
    B->>C: PaymentAuthorized (id m-42)
    C->>D: BEGIN; INSERT inbox(m-42)
    C->>D: INSERT shipment; UPDATE courier capacity; COMMIT
    C--xB: ack lost (crash or network)
    B->>C: PaymentAuthorized (id m-42) again
    C->>D: BEGIN; INSERT inbox(m-42)
    D-->>C: duplicate key
    C->>D: ROLLBACK
    C->>B: ack
```

The first delivery commits the inbox row and the business change together. The acknowledgment is lost, so the broker redelivers. The second attempt collides with the existing inbox row, so the consumer rolls back its empty transaction and acknowledges. The shipment exists exactly once.

## Example

The consumer below uses the same small SQL client interface as the outbox example. It relies on PostgreSQL's `INSERT ... ON CONFLICT DO NOTHING`, which reports zero affected rows for a duplicate instead of throwing.

```typescript
interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}
interface Database {
  transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T>;
}

interface IncomingMessage<T> {
  id: string;   // assigned once by the producer, stable across redeliveries
  type: string;
  body: T;
}

type Handler<T> = (tx: SqlClient, message: IncomingMessage<T>) => Promise<void>;
type Outcome = "processed" | "duplicate";

export class InboxConsumer {
  constructor(private readonly db: Database, private readonly consumerName: string) {}

  async handle<T>(message: IncomingMessage<T>, handler: Handler<T>): Promise<Outcome> {
    return this.db.transaction(async (tx) => {
      const inserted = await tx.query(
        `INSERT INTO inbox (consumer, message_id, message_type, received_at)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (consumer, message_id) DO NOTHING`,
        [this.consumerName, message.id, message.type],
      );
      if (inserted.rowCount === 0) return "duplicate";
      await handler(tx, message); // runs once per message ID, inside the same transaction
      return "processed";
    });
  }
}
```

Here is the shipping handler. It inserts a shipment and decrements capacity, neither of which is idempotent on its own.

```typescript
interface PaymentAuthorized {
  orderId: string;
  customerId: string;
  shippingAddressId: string;
}

class CourierFullError extends Error {}

const createShipment: Handler<PaymentAuthorized> = async (tx, message) => {
  const { orderId, shippingAddressId } = message.body;
  const capacity = await tx.query<{ courier_id: string }>(
    `UPDATE courier_capacity
        SET remaining = remaining - 1
      WHERE ship_date = current_date
        AND courier_id = (
          SELECT courier_id FROM courier_capacity
           WHERE ship_date = current_date AND remaining > 0
           ORDER BY remaining DESC
           LIMIT 1
           FOR UPDATE SKIP LOCKED)
      RETURNING courier_id`,
  );
  const courier = capacity.rows[0];
  if (!courier) throw new CourierFullError(`No courier capacity for order ${orderId}`);

  await tx.query(
    `INSERT INTO shipments (id, order_id, courier_id, address_id, status)
     VALUES ($1, $2, $3, $4, 'scheduled')`,
    [crypto.randomUUID(), orderId, courier.courier_id, shippingAddressId],
  );
};

interface BrokerDelivery {
  message: IncomingMessage<PaymentAuthorized>;
  ack(): Promise<void>;
  nack(options: { requeue: boolean }): Promise<void>;
}

declare const db: Database;
declare function subscribe(topic: string, onDelivery: (d: BrokerDelivery) => Promise<void>): void;

const inbox = new InboxConsumer(db, "shipping.create-shipment");

subscribe("payments", async (delivery) => {
  try {
    const outcome = await inbox.handle(delivery.message, createShipment);
    if (outcome === "duplicate") console.info(`Skipped duplicate ${delivery.message.id}`);
    await delivery.ack(); // ack only after commit
  } catch (error) {
    // Nothing committed, inbox row included, so a redelivery will try again.
    await delivery.nack({ requeue: !(error instanceof CourierFullError) });
  }
});
```

Two details matter. The acknowledgment happens strictly after the commit, never before, so a crash can only cause a redelivery, never a lost message. And when the handler throws, the inbox insert rolls back with everything else, so a failed attempt does not mark the message as handled. A business failure like a full courier is not requeued forever; in a real system it would go to a [Dead Letter Channel](../dead-letter-channel/) or trigger a compensating step in a [Saga](../saga/).

## When to use

- Your broker delivers at least once (nearly all do), and applying a message twice would cause a visible error: duplicate records, double counting, double charges.
- The handler's effects live in a transactional database that you control, so the inbox row and the effect can commit together.
- Upstream producers use a [Transactional Outbox](../transactional-outbox/) or retries that deliberately republish after failures.
- You participate in a [Saga](../saga/) and must tolerate repeated commands and compensations.
- You want a local, queryable audit of which messages each consumer has handled.

## When to not use

- The handler is naturally idempotent, for example an upsert that sets a field to a value carried in the message, with a version check. A table of IDs adds nothing.
- The handler's main effect is an external call (sending an email, charging a card) that cannot join your database transaction. Pass an [Idempotency Key](../idempotency-key/) to the external system instead, or combine the inbox with an outbox that schedules the call.
- The consumer has no transactional store, such as a stateless transformer that republishes messages. Rely on downstream deduplication or broker features.
- The broker's own deduplication is sufficient and its window covers your redelivery cases, for example a short-lived duplicate detection window on a queue fed by a single producer.
- Throughput is extreme and losing or repeating an occasional message is acceptable, as with telemetry streams.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Exactly-once effects on top of at-least-once delivery | One extra insert, and an index entry, per message |
| Works for handlers that are not naturally idempotent | Only covers effects inside the same database transaction |
| Safe under concurrent duplicate deliveries via the unique key | Requires a cleanup policy, and deleting too early reopens the duplicate window |
| Gives an auditable record of what each consumer processed | Depends on producers assigning stable message IDs |
| Store-then-process variant decouples consumption from processing | The variant adds a second processing loop to build and monitor |

The central tension is between generality and reach. The inbox makes any handler safe, without asking you to redesign it around idempotent operations, but only for the effects that share its database transaction. Anything outside that boundary, an email or a call to a payment provider, still runs twice when the message arrives twice. Use the inbox for local state and pair it with idempotency keys or an outbox for everything external.

## Implementation notes

- **Key by consumer and message ID.** Two handlers in one service may each need to process the same event. A composite key (`consumer, message_id`) keeps them independent.
- **Use the producer's ID, not the broker's.** Broker delivery tags or offsets can change on redelivery or republication. The outbox row ID, carried in a message header, is stable.
- **Choose retention deliberately.** Keep inbox rows at least as long as the longest plausible redelivery delay, including replays from a retained log. Days to weeks is common; delete in batches by `received_at`.
- **Watch for poison messages.** A handler that always throws rolls back the inbox row each time, so the message is redelivered forever. Count attempts in a separate table or rely on the broker's maximum delivery count and a dead letter destination.
- **Mind isolation.** The unique constraint makes concurrent duplicates safe at any isolation level; you do not need serializable transactions for the dedupe itself.
- **Ordering is a separate concern.** The inbox prevents repeats, not reordering. If order matters, partition by entity key or keep a per-entity version and reject stale messages.
- **Distinguish from neighbors.** [Idempotent Receiver](../idempotent-receiver/) is the general enterprise integration pattern; the inbox is a specific, transactional way to build one. An [Idempotency Key](../idempotency-key/) is supplied by a client on a synchronous API request, while the inbox deduplicates asynchronous messages. The [Transactional Outbox](../transactional-outbox/) is the producer-side mirror image, and the two are usually deployed together.

## Known uses

- NServiceBus's Outbox feature stores incoming message IDs in the handler's database and skips messages it has already processed, alongside storing outgoing messages.
- MassTransit's transactional outbox for Entity Framework Core includes an inbox state table used for consumer-side deduplication.
- Eventuate Tram, by Chris Richardson, records processed message IDs in a table to implement idempotent consumers.
- Azure Service Bus offers broker-side duplicate detection within a configurable time window, a complementary mechanism that removes some but not all duplicates.

## Related patterns

- [Transactional Outbox](../transactional-outbox/): the producer-side counterpart; the two together give end-to-end effectively-once processing.
- [Idempotent Receiver](../idempotent-receiver/): the general pattern the inbox implements.
- [Idempotency Key](../idempotency-key/): deduplication for synchronous requests and external calls.
- [Saga](../saga/): saga participants must tolerate repeated commands and compensations.
- [Dead Letter Channel](../dead-letter-channel/): where messages go when processing fails repeatedly.
- [Competing Consumers](../competing-consumers/): scaled-out consumers that can receive the same redelivered message concurrently.
- [Guaranteed Delivery](../guaranteed-delivery/): the at-least-once broker guarantee that makes the inbox necessary.

## References and further reading

- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 3, "Interprocess communication in a microservice architecture". <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Idempotent Consumer", microservices.io. <https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Chris Richardson, "Pattern: Transactional outbox", microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, "Idempotent Receiver". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/IdempotentReceiver.html>
- Particular Software, NServiceBus documentation, "Outbox". <https://docs.particular.net/nservicebus/outbox/>
- Microsoft, "Duplicate detection", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 11, "Stream Processing".
- Pat Helland, "Life beyond Distributed Transactions: an Apostate's Opinion", Conference on Innovative Data Systems Research (CIDR), 2007.
