---
title: Transaction Log Tailing
slug: transaction-log-tailing
category: microservices
kind: pattern
summary: Publish messages written to an outbox table by reading the database's transaction log, so every committed change is relayed to the message broker in commit order without polling.
aliases:
  - Log-Based Message Relay
  - Outbox via Change Data Capture
tags:
  - messaging
  - microservices
  - change-data-capture
  - consistency
related:
  - transactional-outbox
  - polling-publisher
  - change-data-capture
  - idempotent-receiver
  - write-ahead-log
  - event-sourcing
  - saga
  - message-broker
---

# Transaction Log Tailing

## Summary

Transaction log tailing is one way to implement the message relay of a [Transactional Outbox](../transactional-outbox/). A relay process reads the database's transaction log (the PostgreSQL write-ahead log, the MySQL binary log, a MongoDB oplog), picks out the rows inserted into the outbox table, and publishes them to a message broker. Because the log records only committed changes, in commit order, the relay publishes exactly what the application committed, with low latency and no polling queries against the tables.

## Also known as

Log-based message relay, outbox via [change data capture](https://en.wikipedia.org/wiki/Change_data_capture) (CDC). Debezium calls its implementation the "outbox event router".

## Intent

Reliably publish messages that a service committed to its outbox table, in order and with low latency, without adding query load to the database or requiring the application to do anything beyond inserting the outbox row.

## Problem

An order service writes a new order to PostgreSQL and must tell the rest of the system with an `OrderCreated` event on Kafka. Writing to the database and then publishing to Kafka is a dual write: if the process crashes between the two, the order exists and nobody hears about it; if it publishes first, consumers may hear about an order that was rolled back. The [Transactional Outbox](../transactional-outbox/) fixes this by inserting the event into an `outbox` table in the same local transaction as the order. Now something has to move rows from that table to Kafka.

The simplest relay is a [Polling Publisher](../polling-publisher/) that queries the outbox table every few hundred milliseconds. At 3,000 orders per second, that relay becomes a problem. Frequent polling queries compete with the order workload, latency is bounded by the poll interval, and publishing in strict commit order across concurrent transactions is surprisingly hard with queries alone: a row with a lower ID can commit after a row with a higher ID, so "everything after the last ID I saw" silently skips messages.

The database already maintains a perfect, ordered record of every committed change for its own durability and replication. You want to read that instead.

## Context and forces

- **Atomicity.** The business change and the message must commit or fail together, which the outbox already provides.
- **Ordering.** Consumers often need events for one aggregate in the order they were committed.
- **Latency.** Downstream services want events within milliseconds, not after the next poll.
- **Database load.** Polling queries and index maintenance on a hot outbox table cost real capacity.
- **Operational complexity.** Log readers are database-specific, need replication privileges, and must track their position carefully.
- **Duplicates.** Any relay that crashes between publishing and recording progress will republish some messages.

## Solution

Run a relay that connects to the database as a replication client, or uses the database's change stream API, and reads committed changes from the transaction log. The relay filters for inserts into the outbox table, converts each into a broker message, publishes it, and then records how far it has read (the log position) so it can resume after a restart.

The participants are:

- **Service**: inserts business rows and outbox rows in one local transaction. It never talks to the broker for these messages.
- **Outbox table**: holds the messages: an ID, aggregate type and ID, event type, payload, and headers.
- **Transaction log**: the database's own durable, ordered log of committed changes; see [Write-Ahead Log](../write-ahead-log/).
- **Log tailer (message relay)**: reads the log, filters outbox inserts, publishes them, and checkpoints its position. Debezium running on Kafka Connect is a widespread example.
- **Message broker**: receives the messages, typically partitioned by aggregate ID to keep per-aggregate order.
- **Consumers**: process messages, deduplicating with an [Idempotent Receiver](../idempotent-receiver/) because delivery is at least once.

How this relates to its neighbors: [Change Data Capture](../change-data-capture/) is the general technique of streaming database changes from the log. Transaction log tailing is CDC applied to one table, the outbox, whose rows are deliberately designed messages rather than raw table changes. [Polling Publisher](../polling-publisher/) is the other way to relay the same outbox, trading latency and load for simplicity.

## Structure

```mermaid
sequenceDiagram
    participant S as Order service
    participant DB as PostgreSQL
    participant L as Log tailer
    participant B as Kafka
    participant C as Consumer
    S->>DB: BEGIN; INSERT order; INSERT outbox; COMMIT
    DB-->>L: committed change from WAL (outbox insert)
    L->>B: publish OrderCreated (key = orderId)
    B-->>L: ack
    L->>DB: confirm log position (LSN)
    B->>C: deliver OrderCreated
    C->>C: deduplicate by message ID, then handle
```

The service commits once, to its own database. The database writes the commit to its log, as it always does. The tailer receives the committed outbox insert, publishes it, waits for the broker's acknowledgment, and only then confirms the log position. If the tailer crashes before confirming, it rereads from the last confirmed position, so nothing is lost and some messages may be published twice.

## Example

The service side is ordinary: one transaction writes the order and its outbox row. The relay below consumes a decoded logical replication stream. The `ChangeStream` interface stands for the decoder you use (for example a `pgoutput` client library, or Debezium if you prefer not to write the tailer at all); publishing uses the KafkaJS producer API.

```typescript
import type { Pool } from "pg";
import type { Producer } from "kafkajs";
import { randomUUID } from "node:crypto";

// Service side: business row and message in one local transaction.
export async function createOrder(pool: Pool, customerId: string, totalCents: number): Promise<string> {
  const orderId = randomUUID();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO orders (id, customer_id, total_cents, status) VALUES ($1, $2, $3, 'created')",
      [orderId, customerId, totalCents],
    );
    await client.query(
      `INSERT INTO outbox (id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, 'order', $2, 'OrderCreated', $3)`,
      [randomUUID(), orderId, JSON.stringify({ orderId, customerId, totalCents })],
    );
    await client.query("COMMIT");
    return orderId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Relay side: tail the log, publish outbox inserts, then confirm the position.
export interface RowInsert {
  lsn: bigint;                       // log sequence number of the commit
  table: string;
  row: Record<string, string | null>;
}

export interface ChangeStream {
  start(fromLsn: bigint | null): AsyncIterable<RowInsert[]>; // one batch per transaction
  confirm(lsn: bigint): Promise<void>; // lets the database recycle older WAL
}

export class OutboxLogTailer {
  constructor(
    private readonly changes: ChangeStream,
    private readonly producer: Producer,
    private readonly topicFor: (aggregateType: string) => string,
  ) {}

  async run(resumeFrom: bigint | null): Promise<void> {
    for await (const transaction of this.changes.start(resumeFrom)) {
      const outboxRows = transaction.filter((change) => change.table === "outbox");
      if (outboxRows.length > 0) {
        await this.producer.send({
          topic: this.topicFor(outboxRows[0].row.aggregate_type ?? "unknown"),
          messages: outboxRows.map(({ row }) => ({
            key: row.aggregate_id,            // same key, same partition, same order
            value: row.payload,
            headers: { messageId: row.id ?? "", eventType: row.event_type ?? "" },
          })),
        });
      }
      // Confirm only after the broker has acknowledged.
      const last = transaction.at(-1);
      if (last) await this.changes.confirm(last.lsn);
    }
  }
}

// Usage
const tailer = new OutboxLogTailer(walStream, kafkaProducer, (type) => `${type}-events`);
await kafkaProducer.connect();
await tailer.run(await checkpoints.lastConfirmedLsn("order-outbox"));
```

`walStream`, `kafkaProducer`, and `checkpoints` are created at startup. The example assumes one aggregate type per transaction for brevity; a production relay groups rows by topic. On the database side you would create a publication for the outbox table and a logical replication slot for the tailer, and keep the slot from falling far behind, because PostgreSQL retains WAL until the slot confirms it. Many teams delete outbox rows soon after insert, or partition the table and drop old partitions, since the log already captured them.

## When to use

- You use a [Transactional Outbox](../transactional-outbox/) and need low latency or high throughput that polling cannot deliver cheaply.
- Consumers need messages in commit order, at least per aggregate.
- The outbox table is hot enough that polling queries would compete with the business workload.
- Your database exposes a supported log or change stream: PostgreSQL logical decoding, MySQL binary log, MongoDB change streams, DynamoDB Streams.
- You already run CDC infrastructure, such as Debezium on Kafka Connect, for other purposes.

## When to not use

- Message volume is modest and a few hundred milliseconds of delay is fine. A [Polling Publisher](../polling-publisher/) is far simpler to build, test, and operate.
- You cannot get replication privileges or log access, which is common on some managed database tiers and in locked-down environments.
- The database has no stable, documented change log interface. Parsing an undocumented log format ties you to internal details that change between versions.
- Your team has no experience operating replication slots, connectors, or log retention. A stuck slot can fill a database disk.
- You want to stream raw table changes to other systems rather than relay deliberate messages. That is general [Change Data Capture](../change-data-capture/), with different design concerns around schema coupling.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No polling load on the database | Database-specific, and often needs elevated replication privileges |
| Low latency: messages flow as soon as transactions commit | A stalled tailer makes the database retain log segments, which can exhaust disk |
| Publishes in commit order, including across concurrent transactions | More infrastructure: connectors, offset storage, monitoring |
| The application only inserts rows; no publishing code in the service | Harder to test locally than a simple polling loop |
| Scales to high throughput | Delivery is at least once, so consumers must deduplicate |

The central tension is between operational simplicity and efficiency. Polling is easy to reason about and runs anywhere SQL runs, but it costs queries, adds latency, and gets ordering subtly wrong under concurrency. Log tailing gets ordering and latency right by reusing the database's own log, at the price of depending on low-level, database-specific machinery that must be monitored carefully. If you already run CDC tooling, the price is mostly paid. If you do not, start with polling and switch when you can measure the need.

## Implementation notes

- **Checkpoint after publishing.** Confirm the log position only after the broker acknowledges. The reverse order loses messages on a crash.
- **Expect duplicates.** Include a unique message ID in every message and make consumers idempotent; see [Idempotent Receiver](../idempotent-receiver/).
- **Key by aggregate.** Use the aggregate ID as the partition key so that events for one order stay in order.
- **Monitor lag.** Alert on the distance between the current log position and the tailer's confirmed position, and on replication slot retained size.
- **Plan for slot loss and failover.** Replication slots may not survive a database failover in every setup. Know how your tailer recovers, and expect a burst of duplicates when it does.
- **Keep the outbox schema stable.** The tailer depends on it. Version the payload, not the table shape.
- **Prefer an existing tailer.** Debezium's outbox event router handles routing, keys, and headers; writing your own log decoder is rarely worth it.

## Known uses

- Debezium, an open-source CDC platform, provides connectors for PostgreSQL, MySQL, MongoDB, SQL Server, and others, plus an outbox event router transformation designed for this pattern.
- Chris Richardson's Eventuate Tram framework includes a CDC service that tails the MySQL binary log or PostgreSQL WAL to relay outbox messages, and can also poll.
- Amazon DynamoDB Streams and MongoDB change streams expose the same capability as a supported API, which makes log tailing the natural relay on those databases.
- Microsoft documents a transactional outbox implementation for Azure Cosmos DB that relays outbox documents using the Cosmos DB change feed.

## Related patterns

- [Transactional Outbox](../transactional-outbox/): the pattern this relay serves.
- [Polling Publisher](../polling-publisher/): the alternative relay that queries the outbox table periodically.
- [Change Data Capture](../change-data-capture/): the general technique; log tailing is CDC focused on an outbox of deliberate messages.
- [Write-Ahead Log](../write-ahead-log/): the database mechanism the tailer reads.
- [Idempotent Receiver](../idempotent-receiver/): handles the duplicates that at-least-once relaying produces.
- [Event Sourcing](../event-sourcing/): when the event store is the database, tailing its log publishes the events.
- [Saga](../saga/): saga participants depend on reliable event and command publication.
- [Message Broker](../message-broker/): the destination of relayed messages.

## References and further reading

- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 3, section on transactional messaging. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Transaction log tailing", microservices.io. <https://microservices.io/patterns/data/transaction-log-tailing.html>
- Chris Richardson, "Pattern: Transactional outbox", microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Debezium documentation, "Outbox Event Router". <https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- PostgreSQL documentation, "Logical Decoding". <https://www.postgresql.org/docs/current/logicaldecoding.html>
- MongoDB documentation, "Change Streams". <https://www.mongodb.com/docs/manual/changeStreams/>
- Amazon Web Services, "Change data capture for DynamoDB Streams", Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html>
- Microsoft, "Implement the Transactional Outbox pattern by using Azure Cosmos DB", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/transactional-outbox-cosmos>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 11, "Stream Processing".
- Wikipedia, "Change data capture". <https://en.wikipedia.org/wiki/Change_data_capture>
