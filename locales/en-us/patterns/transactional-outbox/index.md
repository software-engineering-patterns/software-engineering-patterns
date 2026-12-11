---
title: Transactional Outbox
slug: transactional-outbox
category: distributed-systems
kind: pattern
summary: Write outgoing messages to an outbox table in the same database transaction as the business change, then publish them to the broker from that table, so state and messages never disagree.
aliases:
  - Outbox
  - Outbox pattern
tags:
  - distributed-systems
  - microservices
  - messaging
  - consistency
  - reliability
related:
  - transactional-inbox
  - polling-publisher
  - transaction-log-tailing
  - change-data-capture
  - saga
  - domain-event
  - guaranteed-delivery
  - idempotent-receiver
---

# Transactional Outbox

## Summary

A service that changes its database and also publishes a message faces the dual-write problem: one write can succeed while the other fails. The Transactional Outbox removes the problem by inserting the message into an outbox table inside the same local [database transaction](https://en.wikipedia.org/wiki/Database_transaction) as the business change. A separate relay process reads the outbox and publishes each message to the [message broker](https://en.wikipedia.org/wiki/Message_broker), retrying until the broker accepts it.

## Also known as

Outbox, Outbox pattern. Older messaging literature describes the same idea under "store and forward" and the producer side of [Guaranteed Delivery](../guaranteed-delivery/).

## Intent

Guarantee that a message is published if, and only if, the database transaction that produced it commits, without a distributed transaction spanning the database and the broker.

## Problem

An order service saves a new order and publishes an `OrderPlaced` event so that inventory, billing, and email services can react. The natural first draft looks like this: begin a transaction, insert the order, commit, then call `broker.publish(...)`.

Now walk through the failure cases. If the process crashes, is redeployed, or loses its network connection after the commit but before the publish, the order exists and nobody downstream ever hears about it. Stock is never reserved and the customer never gets a confirmation. Flip the order (publish first, then commit) and you get the opposite bug: the commit fails on a constraint violation or a deadlock, and downstream services act on an order that does not exist. Wrapping the publish inside the open transaction does not help either: the broker has accepted the message before the database decides whether to commit.

The textbook fix is a distributed transaction across the database and the broker using [Two-Phase Commit](../two-phase-commit/). In practice most modern brokers (Apache Kafka, Amazon SQS, most cloud pub/sub services) do not take part in XA transactions, and those that do pay for it in latency and operational fragility. You need atomicity between two systems that will not coordinate with each other.

## Context and forces

- **The database and the broker are separate systems.** There is no shared transaction, and a crash can land between any two writes.
- **Losing messages is unacceptable.** Downstream services, [Sagas](../saga/), and read models depend on every state change being announced.
- **Phantom messages are equally bad.** A message describing a change that was rolled back corrupts downstream state.
- **The request path should stay fast.** Users should not wait for a broker round trip, and a broker outage should not stop the service from accepting orders.
- **Order often matters.** Consumers usually expect events about one entity in the order they happened.
- **Exactly-once delivery is not on offer.** Any practical scheme delivers at least once, so consumers must cope with duplicates.

## Solution

Treat the database as the single source of truth for both state and intent to publish. In the same local transaction that changes business data, insert a row into an `outbox` table describing the message: an ID, the destination topic, a partition or aggregate key, the payload, and a creation timestamp. Either both rows commit or neither does.

A message relay then moves rows from the outbox to the broker. It publishes each row, waits for the broker's acknowledgment, and only then marks the row as published (or deletes it). If the relay crashes after publishing but before marking, the row is published again on restart. That duplicate is the price of never losing a message.

There are two common ways to build the relay:

- **[Polling Publisher](../polling-publisher/):** the relay periodically queries the outbox for unpublished rows. Simple, portable, and works on any database, at the cost of polling load and some latency.
- **[Transaction Log Tailing](../transaction-log-tailing/):** the relay reads the database's commit log (the PostgreSQL write-ahead log, the MySQL binlog) through [Change Data Capture](../change-data-capture/) and turns inserted outbox rows into messages. Lower latency, no polling queries, more infrastructure.

The participants are:

- **Business service**: performs the state change and writes the outbox row in the same transaction.
- **Outbox table**: durable, ordered storage for messages awaiting publication.
- **Message relay**: reads the outbox, publishes to the broker, and records progress.
- **Message broker**: delivers messages to subscribers.
- **Consumers**: process messages idempotently, because delivery is at least once. The [Transactional Inbox](../transactional-inbox/) is the consumer-side counterpart.

## Structure

```mermaid
flowchart LR
    C[Client] -->|place order| S[Order service]
    subgraph DB[Order database, one local transaction]
        T[(orders)]
        O[(outbox)]
    end
    S -->|insert order| T
    S -->|insert OrderPlaced| O
    R[Message relay] -->|poll or tail log| O
    R -->|publish, await ack| B[[Message broker]]
    R -->|mark published| O
    B --> I[Inventory service]
    B --> E[Email service]
```

The order service never talks to the broker. It commits the order and the outbox row together, so a crash at any point leaves either both or neither. The relay runs on its own schedule: it reads committed outbox rows, publishes them, and records which ones are done. Subscribers receive each event at least once, typically in per-aggregate order.

## Example

This example uses a minimal SQL client interface that matches the shape of common PostgreSQL drivers. The order service writes the order and its event in one transaction.

```typescript
interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}
interface Database {
  transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T>;
}

interface OutboxMessage {
  id: string;
  topic: string;
  aggregateId: string; // used as the partition key to keep per-order ordering
  type: string;
  payload: unknown;
}

async function appendToOutbox(tx: SqlClient, message: OutboxMessage): Promise<void> {
  await tx.query(
    `INSERT INTO outbox (id, topic, aggregate_id, type, payload, created_at)
     VALUES ($1, $2, $3, $4, $5, now())`,
    [message.id, message.topic, message.aggregateId, message.type, JSON.stringify(message.payload)],
  );
}

interface PlaceOrderCommand {
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function placeOrder(db: Database, command: PlaceOrderCommand): Promise<string> {
  const orderId = crypto.randomUUID();
  const totalCents = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO orders (id, customer_id, status, total_cents) VALUES ($1, $2, 'placed', $3)`,
      [orderId, command.customerId, totalCents],
    );
    for (const line of command.lines) {
      await tx.query(
        `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)`,
        [orderId, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    await appendToOutbox(tx, {
      id: crypto.randomUUID(),
      topic: "orders",
      aggregateId: orderId,
      type: "OrderPlaced",
      payload: { orderId, customerId: command.customerId, lines: command.lines, totalCents },
    });
  });

  return orderId; // no broker call on the request path
}
```

The relay is a polling publisher. `FOR UPDATE SKIP LOCKED` lets several relay instances share the work without publishing the same row twice concurrently, and the batch is published in creation order.

```typescript
interface MessagePublisher {
  // Resolves only after the broker has durably accepted the message.
  publish(topic: string, key: string, message: { id: string; type: string; body: string }): Promise<void>;
}

interface OutboxRow {
  id: string;
  topic: string;
  aggregate_id: string;
  type: string;
  payload: string;
}

export class OutboxRelay {
  private stopped = false;

  constructor(
    private readonly db: Database,
    private readonly publisher: MessagePublisher,
    private readonly batchSize = 100,
    private readonly idleDelayMs = 500,
  ) {}

  async runForever(): Promise<void> {
    while (!this.stopped) {
      const published = await this.publishBatch().catch((error: unknown) => {
        console.error("outbox relay batch failed", error);
        return 0;
      });
      if (published === 0) await new Promise((r) => setTimeout(r, this.idleDelayMs));
    }
  }

  stop(): void {
    this.stopped = true;
  }

  async publishBatch(): Promise<number> {
    return this.db.transaction(async (tx) => {
      const { rows } = await tx.query<OutboxRow>(
        `SELECT id, topic, aggregate_id, type, payload::text AS payload
           FROM outbox
          WHERE published_at IS NULL
          ORDER BY created_at, id
          LIMIT $1
          FOR UPDATE SKIP LOCKED`,
        [this.batchSize],
      );
      for (const row of rows) {
        // If this throws, the transaction rolls back and the rows stay unpublished.
        await this.publisher.publish(row.topic, row.aggregate_id, {
          id: row.id,
          type: row.type,
          body: row.payload,
        });
      }
      if (rows.length > 0) {
        await tx.query(`UPDATE outbox SET published_at = now() WHERE id = ANY($1)`, [rows.map((r) => r.id)]);
      }
      return rows.length;
    });
  }
}

declare const db: Database;
declare const kafkaPublisher: MessagePublisher;

const relay = new OutboxRelay(db, kafkaPublisher);
void relay.runForever();
await placeOrder(db, { customerId: "cus-311", lines: [{ sku: "KB-TKL-RED", quantity: 1, unitPriceCents: 12_900 }] });
```

Note what happens when the broker accepts the first three messages of a batch and then fails on the fourth: the whole batch rolls back, so the first three are published again on the next pass. Every consumer must therefore deduplicate on the message `id`, which the relay forwards unchanged.

## When to use

- A service must change its own database and notify other services about that change, and losing or inventing a notification would cause real harm.
- Your broker cannot join a distributed transaction with your database, which is the usual case.
- You run [Sagas](../saga/) or event-driven workflows where each step commits local state and then emits the next command or event.
- You want the service to keep accepting writes while the broker is down, publishing the backlog when it returns.
- You publish [Domain Events](../domain-event/) raised by aggregates and want them stored atomically with the aggregate.

## When to not use

- The message is best-effort, such as a cache-warming hint or a metrics ping, and occasional loss is fine. Publish directly.
- The service uses [Event Sourcing](../event-sourcing/), where the event store already is the record of state and can be read by subscribers; an outbox would duplicate it.
- The datastore has no transactions spanning the business data and the outbox (some key-value stores). Look for a native change stream or restructure the write instead.
- Consumers need the message synchronously, within the same request. A queue in the middle, outbox or not, will not give you that.
- The broker and the database are the same system and already commit together, for example a queue table in the same database consumed directly.

## Trade-offs

| Pros | Cons |
| --- | --- |
| State changes and messages are atomic with only a local transaction | Delivery becomes at least once, so every consumer must be idempotent |
| The request path does not depend on broker availability | Adds latency between commit and publication (polling interval or log lag) |
| Works with any broker, including those without XA support | The outbox table needs indexing, cleanup, and monitoring |
| Preserves per-aggregate ordering when the relay publishes in order | A single ordered relay limits throughput; scaling it out risks reordering |
| Messages are inspectable and replayable from the database | Log tailing adds Change Data Capture infrastructure to operate |

The central tension is between reliability and simplicity. A direct publish is one line of code and is right almost all the time; the outbox adds a table, a relay process, and a duplicate-handling obligation for every consumer, to cover the rare crash in the gap between two writes. For anything financial, inventory-related, or feeding a saga, that rare crash will happen at scale, so the extra machinery pays for itself. Decide per message type, and be honest about what a lost message would cost.

## Implementation notes

- **Clean up the outbox.** Delete or archive published rows on a schedule. An ever-growing outbox slows the relay's query and bloats backups.
- **Index the relay query.** A partial index on unpublished rows (`WHERE published_at IS NULL`) keeps polling cheap.
- **Keep ordering per key, not globally.** Publish with the aggregate ID as the partition key. If you shard the relay, shard by aggregate ID so one order's events stay on one relay.
- **Watch for poison messages.** A message the broker rejects permanently (too large, invalid topic) blocks the batch forever. Count attempts and move persistent failures to a [Dead Letter Channel](../dead-letter-channel/) table with an alert.
- **Do not hold the transaction open too long.** Publishing inside a database transaction, as the example does, keeps row locks for the duration of broker calls. Small batches keep this cheap. An alternative is to claim rows with a lease column, publish outside the transaction, and mark them afterward.
- **Separate the event from the table.** Store a deliberate, versioned message payload, not a dump of the row. The outbox is part of your public contract.
- **Monitor lag.** Alert on the age of the oldest unpublished row; it is the single best health signal for the relay.
- **Distinguish from neighbors.** [Polling Publisher](../polling-publisher/) and [Transaction Log Tailing](../transaction-log-tailing/) are ways to implement the relay, not alternatives to the outbox. Raw [Change Data Capture](../change-data-capture/) on business tables publishes row changes without an outbox, which couples consumers to your schema. The [Transactional Inbox](../transactional-inbox/) solves the mirror-image problem on the consuming side.

## Known uses

- Debezium provides an Outbox Event Router that turns inserts into an outbox table, captured from the database log, into Kafka messages.
- NServiceBus has a built-in Outbox feature that stores outgoing messages with the handler's database transaction and also deduplicates incoming messages.
- MassTransit offers transactional outbox support for Entity Framework Core and MongoDB.
- Eventuate Tram, by Chris Richardson, implements the outbox with both polling and log-tailing relays.
- Microsoft's Azure Architecture Center documents an implementation of the outbox on Azure Cosmos DB using transactional batches and the change feed.

## Related patterns

- [Transactional Inbox](../transactional-inbox/): the consumer-side counterpart that deduplicates and records received messages.
- [Polling Publisher](../polling-publisher/): one way to implement the relay, by querying the outbox.
- [Transaction Log Tailing](../transaction-log-tailing/): the other way, by reading the database commit log.
- [Change Data Capture](../change-data-capture/): the underlying technique for log tailing.
- [Saga](../saga/): relies on outboxes so each step's state change and next message commit together.
- [Domain Event](../domain-event/): the kind of message most often written to the outbox.
- [Guaranteed Delivery](../guaranteed-delivery/): the broker-side durability that the outbox extends back into the producer.
- [Idempotent Receiver](../idempotent-receiver/): what consumers need, because the outbox delivers at least once.

## References and further reading

- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 3, "Interprocess communication in a microservice architecture". <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Transactional outbox", microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Chris Richardson, "Pattern: Polling publisher", microservices.io. <https://microservices.io/patterns/data/polling-publisher.html>
- Chris Richardson, "Pattern: Transaction log tailing", microservices.io. <https://microservices.io/patterns/data/transaction-log-tailing.html>
- Gunnar Morling, "Reliable Microservices Data Exchange With the Outbox Pattern", Debezium blog, 2019. <https://debezium.io/blog/2019/02/19/reliable-microservices-data-exchange-with-the-outbox-pattern/>
- Debezium documentation, "Outbox Event Router". <https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- Microsoft, "Transactional Outbox pattern with Azure Cosmos DB", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos>
- Particular Software, NServiceBus documentation, "Outbox". <https://docs.particular.net/nservicebus/outbox/>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, "Guaranteed Delivery" and "Transactional Client". <https://www.enterpriseintegrationpatterns.com/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 11, "Stream Processing".
