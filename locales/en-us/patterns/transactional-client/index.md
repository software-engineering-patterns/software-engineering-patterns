---
title: Transactional Client
slug: transactional-client
category: enterprise-integration
kind: pattern
summary: Make a client's session with the messaging system transactional, so that a group of sends and receives, and sometimes database work, either all take effect or none do.
aliases:
  - Transacted Session
  - Transactional Messaging
tags:
  - messaging
  - endpoints
  - transactions
  - consistency
related:
  - transactional-outbox
  - transactional-inbox
  - idempotent-receiver
  - guaranteed-delivery
  - two-phase-commit
  - competing-consumers
  - event-driven-consumer
  - saga
---

# Transactional Client

## Summary

A Transactional Client groups messaging operations into a transaction. Messages it sends inside the transaction are not visible to receivers until it commits, and messages it receives are not removed from the channel until it commits. If anything fails, it rolls back: sent messages are discarded and received messages return to the channel for redelivery. Extended with a database, the same idea ties message processing to state changes so that they succeed or fail together.

## Also known as

Transacted session (the term used by the Java Message Service), transactional messaging. Kafka's version is usually called "transactions" or "exactly-once semantics" for consume-transform-produce loops.

## Intent

Let a messaging client control the scope of a transaction, so that receiving a message, doing the work it asks for, and sending the resulting messages behave as one atomic unit.

## Problem

An inventory service consumes `OrderPlaced` messages. For each one it reserves stock and publishes either `StockReserved` or `StockUnavailable`. A naive consumer does four things in sequence: receive the message (which the broker counts as delivered), update the reservation table, publish the result, and acknowledge.

Now consider what happens when the process crashes at each step:

- After receiving but before updating the database: if the message was auto-acknowledged on receipt, the order is lost. No reservation, no reply, and the order sits in "awaiting stock" forever.
- After updating the database but before publishing: stock is reserved, but nobody is told. The order service eventually times out and cancels, and the stock stays locked.
- After publishing but before acknowledging: the broker redelivers `OrderPlaced`, the service reserves stock a second time, and publishes a second `StockReserved`.

Each failure is rare, but at thousands of orders an hour across many instances, "rare" means "every week". The root cause is that receive, update, send, and acknowledge are four independent operations against two different systems, with no shared notion of all or nothing.

## Context and forces

- **Messaging clients normally commit each operation on its own.** A send is visible immediately; a receive is final when acknowledged.
- **Business operations span several steps.** Receiving a request, changing state, and replying form one logical unit.
- **Crashes happen between steps.** Processes are killed, containers rescheduled, networks partitioned.
- **The database and the broker are separate resource managers.** Making them commit together requires either a distributed transaction protocol or a design that avoids needing one.
- **Distributed transactions are expensive.** [Two-phase commit](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) adds latency, needs coordinator support in every participant, and blocks when the coordinator fails. Many modern brokers do not support it at all.
- **Redelivery is the usual recovery mechanism.** If work is rolled back, the message comes back, so the processing must tolerate seeing the same message again.

## Solution

Make the client's session with the messaging system transactional, and put the transaction boundary around the whole unit of work. The basic forms, from simplest to most demanding, are:

1. **Send-only transaction**: a producer sends several messages and commits them together, so receivers see all or none. Useful for publishing a batch or a set of related events.
2. **Receive-process-send transaction**: a consumer receives a message, sends the resulting messages, and commits. On commit, the input is consumed and the outputs become visible atomically. On rollback, the outputs vanish and the input is redelivered. This is the classic broker-local form, supported by JMS transacted sessions, Azure Service Bus transactions, and Kafka transactions.
3. **Messaging plus database**: the receive, the database update, and the sends all commit together. With a broker and a database that both support the X/Open XA protocol, a transaction manager can coordinate them with two-phase commit. More commonly today, you avoid the distributed transaction by putting both message state and business state in the database: outgoing messages go into an outbox table in the same local transaction ([Transactional Outbox](../transactional-outbox/)), and processed incoming message IDs go into an inbox table ([Transactional Inbox](../transactional-inbox/)).

The participants are:

- **Transactional client**: the producer or consumer that begins, commits, and rolls back.
- **Transactional session or producer**: the messaging API object that buffers sends and defers acknowledgments until commit.
- **Messaging system**: holds uncommitted sends invisible to receivers and keeps uncommitted receives locked or unacknowledged.
- **Other resources** (optional): a database, enlisted in the same transaction through a transaction manager, or kept consistent through an outbox.

Be clear about what this pattern does not give you. A transaction scopes one client's operations; it does not make a multi-service business process atomic. For that you need a [Saga](../saga/). And because rollback leads to redelivery, a Transactional Client still needs an [Idempotent Receiver](../idempotent-receiver/) whenever side effects escape the transaction, such as an email sent or an external API called.

## Structure

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Transactional consumer
    participant DB as Database
    B->>C: deliver OrderPlaced (locked, not yet consumed)
    C->>DB: BEGIN
    C->>DB: check inbox for message ID
    C->>DB: reserve stock
    C->>DB: insert StockReserved into outbox
    C->>DB: insert message ID into inbox
    C->>DB: COMMIT
    C->>B: acknowledge OrderPlaced
    Note over C,B: crash before ack: broker redelivers, inbox check skips it
    participant R as Outbox relay
    R->>DB: read unpublished outbox rows
    R->>B: publish StockReserved
    R->>DB: mark rows published
```

The diagram shows the database-centered form that most teams use today. The local database transaction is the real atomic unit: the reservation, the outgoing message, and the record of having processed the incoming message commit together. The broker acknowledgment happens after commit; if it is lost, redelivery hits the inbox check and becomes a no-op. A separate relay publishes outbox rows, giving at-least-once delivery of outgoing messages. The broker-local form looks simpler: the consumer opens a broker transaction, receives, sends, and commits, with the broker making the outputs visible and the input consumed in one step.

## Example

The first TypeScript example shows the broker-local form, a consume-transform-produce loop modeled on transactional broker clients such as Kafka's. The interfaces are small so the transaction boundaries stay visible.

```typescript
export interface IncomingMessage {
  id: string;
  topic: string;
  partition: number;
  offset: string;
  body: string;
}

export interface BrokerTransaction {
  send(topic: string, key: string, body: string): Promise<void>;
  markConsumed(message: IncomingMessage): Promise<void>; // commit input position with the transaction
  commit(): Promise<void>;
  abort(): Promise<void>;
}

export interface TransactionalProducer {
  beginTransaction(): Promise<BrokerTransaction>;
}

interface OrderPlaced { orderId: string; lines: { sku: string; quantity: number }[] }

// Pure decision logic: what to emit for a given order, given current stock.
function decide(order: OrderPlaced, available: Map<string, number>) {
  const short = order.lines.filter((l) => (available.get(l.sku) ?? 0) < l.quantity);
  return short.length === 0
    ? { topic: "inventory.stock-reserved", body: { orderId: order.orderId } }
    : { topic: "inventory.stock-unavailable", body: { orderId: order.orderId, skus: short.map((l) => l.sku) } };
}

export async function handleInTransaction(
  producer: TransactionalProducer,
  message: IncomingMessage,
  stockLevels: () => Promise<Map<string, number>>,
): Promise<void> {
  const order = JSON.parse(message.body) as OrderPlaced;
  const tx = await producer.beginTransaction();
  try {
    const outcome = decide(order, await stockLevels());
    await tx.send(outcome.topic, order.orderId, JSON.stringify(outcome.body));
    await tx.markConsumed(message); // input is consumed only if the outputs commit
    await tx.commit();
  } catch (error) {
    await tx.abort(); // outputs discarded; the input will be read again
    throw error;
  }
}
```

This is atomic within the broker, but the stock levels live in a database the broker transaction cannot see. When the work changes database state, the database-centered form below is safer. It uses an inbox table for deduplication and an outbox table for outgoing messages, all in one local transaction.

```typescript
export interface Sql {
  query<T = unknown>(text: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}
export interface Database {
  transaction<T>(work: (sql: Sql) => Promise<T>): Promise<T>; // BEGIN ... COMMIT, ROLLBACK on throw
}

export interface Delivery {
  messageId: string;
  body: string;
  ack(): Promise<void>;
  nack(requeue: boolean): Promise<void>;
}

export async function reserveStock(db: Database, delivery: Delivery): Promise<void> {
  const order = JSON.parse(delivery.body) as OrderPlaced;
  try {
    await db.transaction(async (sql) => {
      const inbox = await sql.query(
        "INSERT INTO inbox (message_id, received_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
        [delivery.messageId],
      );
      if (inbox.rowCount === 0) return; // already processed; commit nothing new

      let reserved = true;
      for (const line of order.lines) {
        const updated = await sql.query(
          "UPDATE stock SET available = available - $2 WHERE sku = $1 AND available >= $2",
          [line.sku, line.quantity],
        );
        if (updated.rowCount === 0) { reserved = false; break; }
      }
      if (!reserved) throw new StockShortError(order.orderId);

      await sql.query(
        "INSERT INTO outbox (topic, message_key, body) VALUES ($1, $2, $3)",
        ["inventory.stock-reserved", order.orderId, JSON.stringify({ orderId: order.orderId })],
      );
    });
  } catch (error) {
    if (error instanceof StockShortError) {
      await recordUnavailable(db, delivery.messageId, order.orderId); // separate transaction, no partial reservation
    } else {
      await delivery.nack(true); // transient failure: roll back and let the broker redeliver
      return;
    }
  }
  await delivery.ack(); // after commit; a lost ack only causes a deduplicated redelivery
}

class StockShortError extends Error {
  constructor(readonly orderId: string) { super(`Insufficient stock for order ${orderId}`); }
}

async function recordUnavailable(db: Database, messageId: string, orderId: string): Promise<void> {
  await db.transaction(async (sql) => {
    const inbox = await sql.query(
      "INSERT INTO inbox (message_id, received_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
      [messageId],
    );
    if (inbox.rowCount === 0) return;
    await sql.query(
      "INSERT INTO outbox (topic, message_key, body) VALUES ($1, $2, $3)",
      ["inventory.stock-unavailable", orderId, JSON.stringify({ orderId })],
    );
  });
}
```

Walk through the crash cases from the problem again. A crash before commit rolls back the reservation, the outbox row, and the inbox row, and the broker redelivers. A crash after commit but before the acknowledgment leads to a redelivery that the inbox insert turns into a no-op. The outgoing event cannot be lost, because it is a row in the same transaction as the reservation. When stock is short, the first transaction rolls back completely, so a partial reservation of some lines never survives, and a second transaction records the negative outcome.

## When to use

- A consumer must turn each incoming message into outgoing messages, and losing or duplicating that step would cause visible business errors.
- A producer must publish several messages that only make sense together.
- Message processing changes database state, and the state change and the outgoing messages must agree.
- You need to recover from crashes by redelivery without manual cleanup.
- Your broker supports transactions natively, or you control a database where an outbox and inbox can live.

## When to not use

- Messages are independent, idempotent notifications where an occasional duplicate or loss is acceptable. Plain acknowledgments are cheaper.
- You need atomicity across several services. A transaction in one client cannot span them; use a [Saga](../saga/) with compensating steps.
- Throughput and latency matter more than atomicity, and an [Idempotent Receiver](../idempotent-receiver/) with at-least-once delivery already gives correct results.
- You would need XA two-phase commit between a broker and a database that do not support it well. Use an outbox instead of forcing a distributed transaction.
- The work calls external systems that cannot participate in the transaction, such as payment providers or email. Rollback cannot undo those calls; design them to be idempotent instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Eliminates partial outcomes within the transaction's scope | Lower throughput and higher latency than non-transactional messaging |
| Crash recovery reduces to redelivery | Long transactions hold locks and delay redelivery to other consumers |
| Clear, reviewable unit-of-work boundaries | Broker-local transactions do not cover database writes |
| Pairs naturally with outbox and inbox for database consistency | XA two-phase commit is complex, slow, and often unavailable |
| Supported natively by JMS, Kafka, Azure Service Bus, and others | Gives a false sense of safety when external side effects escape the transaction |

The central tension is between atomicity and scope. The broader you make the transaction (broker plus database plus more), the stronger the guarantee and the higher the cost, until you reach two-phase commit with all its operational burdens. The industry has largely settled on a middle path: keep the atomic unit local to one database or one broker, move messages into that unit with an outbox and inbox, and accept at-least-once delivery between units, with idempotent consumers making duplicates harmless.

## Implementation notes

- **Keep transactions short.** Receive, process, send, commit. Do not hold a transaction open while calling slow external services; that extends lock time and redelivery delay for every other consumer.
- **Acknowledge after commit**, never before. Auto-acknowledge modes defeat the pattern.
- **Expect redelivery.** Even with transactions, a crash between commit and acknowledgment, or a broker failover, can deliver a message twice. Deduplicate with an inbox or an [Idempotent Receiver](../idempotent-receiver/).
- **Limit poison messages.** A message that always fails will be rolled back and redelivered forever. Configure a maximum delivery count and a [Dead Letter Channel](../dead-letter-channel/).
- **Understand your broker's semantics.** Kafka transactions make outputs and consumer offsets atomic for readers using `read_committed` isolation, but do not cover external databases. RabbitMQ's AMQP 0-9-1 transactions are heavyweight, and its documentation recommends publisher confirms for most reliable publishing.
- **Mind the order with [Competing Consumers](../competing-consumers/).** Rollback and redelivery can reorder messages; if order matters, partition by key.
- **Test crash points.** Inject failures after each step in an integration test and assert that the final state is correct and that no message is lost or applied twice.

## Known uses

- The Java Message Service (JMS) supports transacted sessions in which sends and receives commit or roll back together, and Spring's `JmsTransactionManager` integrates them with declarative transactions.
- Apache Kafka has supported transactions since version 0.11, letting a producer atomically write to several partitions and commit consumer offsets, which Kafka Streams uses for exactly-once processing.
- Azure Service Bus supports transactions that group operations on a single messaging entity, including receive-and-send through a "send via" entity.
- RabbitMQ implements the AMQP 0-9-1 transaction class (`tx.select`, `tx.commit`, `tx.rollback`) for publishes and acknowledgments.
- Apache Camel and Spring Integration provide transacted routes and flows that wrap message handling in a transaction.

## Related patterns

- [Transactional Outbox](../transactional-outbox/): writes outgoing messages to the database in the same local transaction as state changes; the usual way to extend a Transactional Client to a database without two-phase commit.
- [Transactional Inbox](../transactional-inbox/): records incoming message IDs in the same transaction, making redelivery safe.
- [Idempotent Receiver](../idempotent-receiver/): makes duplicate processing harmless; required whenever effects escape the transaction.
- [Guaranteed Delivery](../guaranteed-delivery/): persists messages so they survive broker restarts; transactions decide when they count as sent or consumed.
- [Two-Phase Commit](../two-phase-commit/): the protocol that lets a broker and a database commit atomically, at significant cost.
- [Competing Consumers](../competing-consumers/): many transactional clients reading one queue; rollbacks return messages for another consumer to take.
- [Event-Driven Consumer](../event-driven-consumer/): the consumer style most transactional clients use, with the transaction wrapped around each handler call.
- [Saga](../saga/): coordinates a business transaction across services, where a single client transaction cannot reach.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 10, "Messaging Endpoints", introduces Transactional Client.
- Gregor Hohpe and Bobby Woolf, "Transactional Client", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/TransactionalClient.html>
- Chris Richardson, "Pattern: Transactional outbox", microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. Chapter 3 covers transactional messaging.
- Apurva Mehta and Jason Gustafson, "Transactions in Apache Kafka", Confluent blog, 2017. <https://www.confluent.io/blog/transactions-apache-kafka/>
- Microsoft, "Transactions in Azure Service Bus", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-transactions>
- RabbitMQ documentation, "Consumer Acknowledgements and Publisher Confirms". <https://www.rabbitmq.com/docs/confirms>
- Spring Integration reference documentation, "Transaction Support". <https://docs.spring.io/spring-integration/reference/transactions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 9 discusses distributed transactions, XA, and exactly-once message processing.
- Wikipedia, "Two-phase commit protocol". <https://en.wikipedia.org/wiki/Two-phase_commit_protocol>
