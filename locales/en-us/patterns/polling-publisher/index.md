---
title: Polling Publisher
slug: polling-publisher
category: microservices
kind: pattern
summary: Publish messages written to an outbox table by periodically querying the table for unpublished rows, sending them to the message broker, and marking them as published.
aliases:
  - Outbox Poller
  - Polling Message Relay
tags:
  - messaging
  - microservices
  - consistency
  - databases
related:
  - transactional-outbox
  - transaction-log-tailing
  - idempotent-receiver
  - change-data-capture
  - polling-consumer
  - competing-consumers
  - guaranteed-delivery
  - saga
---

# Polling Publisher

## Summary

A polling publisher is the simplest message relay for a [Transactional Outbox](../transactional-outbox/). A background process repeatedly [polls](https://en.wikipedia.org/wiki/Polling_(computer_science)) the outbox table for messages that have not been published yet, sends them to the message broker, and then marks them as published or deletes them. It needs nothing but ordinary SQL, so it works with any relational database, at the cost of query load and a delay of up to one polling interval.

## Also known as

Outbox poller, polling message relay.

## Intent

Move messages that a service committed to its outbox table onto the message broker reliably, using only plain database queries, so that every committed message is eventually published at least once.

## Problem

A small subscription business runs a billing service on MySQL. When an invoice is issued, the service must publish `InvoiceIssued` so the email service can send it and the accounting service can book it. The team already learned the hard way that publishing right after the database commit loses events when the process dies in between, so they adopted the [Transactional Outbox](../transactional-outbox/): the invoice and an outbox row commit together.

Now they need a relay. They looked at [Transaction Log Tailing](../transaction-log-tailing/), but their managed MySQL plan restricts binary log access, nobody on the team has run a CDC (change data capture) connector, and they issue about 40 invoices a minute. A relay that needs a dedicated cluster, replication privileges, and new monitoring is far more machinery than the problem deserves. They need something that runs inside the service they already deploy, uses the database connection they already have, and that any engineer can read in five minutes.

## Context and forces

- **Reliability.** No committed message may be lost, even if the relay crashes mid-batch.
- **Simplicity.** The relay should be easy to build, test, and operate with existing skills and infrastructure.
- **Portability.** It should work on any SQL database, including managed services that hide their logs.
- **Latency.** Messages should arrive reasonably soon, though not necessarily within milliseconds.
- **Database load.** Every poll is a query against the primary database.
- **Concurrency.** Several service instances may run the relay at once; they must not trample each other.
- **Ordering.** Consumers may need messages for the same entity in order.

## Solution

Run a loop, usually inside the service process or as a small worker next to it, that does this every interval:

1. Begin a transaction.
2. Select a batch of unpublished outbox rows, oldest first, locking them so that other relay instances skip them (`FOR UPDATE SKIP LOCKED` on PostgreSQL and MySQL 8).
3. Publish each row to the broker and wait for the acknowledgment.
4. Mark the rows as published (or delete them).
5. Commit.

If the relay crashes after publishing and before committing, the rows remain unpublished and will be sent again on the next pass. Delivery is therefore at least once, and consumers must be idempotent.

The participants are:

- **Service**: inserts business rows and outbox rows in the same local transaction.
- **Outbox table**: the queue of pending messages, with an index that makes "oldest unpublished" cheap to find.
- **Polling publisher**: the loop that reads, publishes, and marks rows.
- **Message broker**: receives the messages.
- **Consumers**: deduplicate by message ID, following [Idempotent Receiver](../idempotent-receiver/).

Do not confuse this with [Polling Consumer](../polling-consumer/), the messaging pattern where a receiver pulls messages from a channel when it is ready. The polling publisher sits on the sending side and polls a database table, not a message channel. Compared with [Transaction Log Tailing](../transaction-log-tailing/), which reads the database's own log, the polling publisher trades latency, throughput, and strict commit ordering for simplicity and portability.

## Structure

```mermaid
sequenceDiagram
    participant S as Billing service
    participant DB as Database
    participant P as Polling publisher
    participant B as Broker
    S->>DB: BEGIN; INSERT invoice; INSERT outbox row; COMMIT
    loop every interval
        P->>DB: BEGIN; SELECT unpublished rows FOR UPDATE SKIP LOCKED
        DB-->>P: batch of rows
        P->>B: publish each message
        B-->>P: ack
        P->>DB: UPDATE outbox SET published_at = now(); COMMIT
    end
```

The service only ever writes to its database. The publisher wakes up, claims a batch of rows under row locks, publishes them, and marks them in the same transaction that holds the locks. A second publisher instance running concurrently skips the locked rows and claims the next batch instead, so instances share the work in the style of [Competing Consumers](../competing-consumers/).

## Example

This publisher uses node-postgres and KafkaJS. It polls quickly while there is a backlog and backs off when the table is empty, and it can run safely in every instance of the service.

```typescript
import type { Pool } from "pg";
import type { Producer } from "kafkajs";

/*
CREATE TABLE outbox (
  id             uuid PRIMARY KEY,
  aggregate_type text        NOT NULL,
  aggregate_id   text        NOT NULL,
  event_type     text        NOT NULL,
  payload        jsonb       NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  published_at   timestamptz
);
CREATE INDEX outbox_unpublished ON outbox (created_at) WHERE published_at IS NULL;
*/

interface OutboxRow {
  id: string;
  aggregate_type: string;
  aggregate_id: string;
  event_type: string;
  payload: unknown;
}

export interface PollingPublisherOptions {
  batchSize: number;
  idleDelayMs: number;   // wait when nothing was found
  busyDelayMs: number;   // wait between full batches
}

export class PollingPublisher {
  private stopped = false;

  constructor(
    private readonly pool: Pool,
    private readonly producer: Producer,
    private readonly options: PollingPublisherOptions,
  ) {}

  async run(): Promise<void> {
    while (!this.stopped) {
      let published = 0;
      try {
        published = await this.publishBatch();
      } catch (error) {
        console.error("outbox publish failed; will retry", error);
      }
      const delay = published === this.options.batchSize ? this.options.busyDelayMs : this.options.idleDelayMs;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  stop(): void {
    this.stopped = true;
  }

  async publishBatch(): Promise<number> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query<OutboxRow>(
        `SELECT id, aggregate_type, aggregate_id, event_type, payload
           FROM outbox
          WHERE published_at IS NULL
          ORDER BY created_at
          LIMIT $1
          FOR UPDATE SKIP LOCKED`,
        [this.options.batchSize],
      );
      if (rows.length === 0) {
        await client.query("COMMIT");
        return 0;
      }

      // Group by topic so each send is one request per topic.
      await this.producer.sendBatch({
        topicMessages: groupByTopic(rows).map(([topic, batch]) => ({
          topic,
          messages: batch.map((row) => ({
            key: row.aggregate_id,
            value: JSON.stringify(row.payload),
            headers: { messageId: row.id, eventType: row.event_type },
          })),
        })),
      });

      await client.query("UPDATE outbox SET published_at = now() WHERE id = ANY($1::uuid[])", [
        rows.map((row) => row.id),
      ]);
      await client.query("COMMIT");
      return rows.length;
    } catch (error) {
      await client.query("ROLLBACK"); // rows stay unpublished and are retried
      throw error;
    } finally {
      client.release();
    }
  }
}

function groupByTopic(rows: readonly OutboxRow[]): [string, OutboxRow[]][] {
  const groups = new Map<string, OutboxRow[]>();
  for (const row of rows) {
    const topic = `${row.aggregate_type}-events`;
    groups.set(topic, [...(groups.get(topic) ?? []), row]);
  }
  return [...groups.entries()];
}

// Usage: started alongside the HTTP server in every billing-service instance.
await kafkaProducer.connect();
const publisher = new PollingPublisher(pool, kafkaProducer, {
  batchSize: 100,
  idleDelayMs: 500,
  busyDelayMs: 0,
});
void publisher.run();
process.on("SIGTERM", () => publisher.stop());
```

`pool` and `kafkaProducer` are the service's existing database pool and a KafkaJS producer. The partial index keeps the "unpublished" query cheap even when the table holds millions of published rows. A separate housekeeping job deletes rows published more than a few days ago, which keeps the table small and leaves a short audit trail for debugging.

## When to use

- You use a [Transactional Outbox](../transactional-outbox/) and message volume is low to moderate, say up to hundreds of messages per second.
- A delay of hundreds of milliseconds to a few seconds is acceptable.
- You cannot or do not want to access the database's transaction log (managed databases, limited privileges, no CDC experience).
- You want the relay to live in the service's own codebase, tested with its ordinary integration tests.
- You are starting out with the outbox and want the simplest correct relay, with the option to move to log tailing later.

## When to not use

- Throughput is high enough that polling queries would compete noticeably with the business workload.
- Consumers need strict global commit order. Concurrent transactions can commit out of `created_at` order, and multiple publisher instances interleave batches.
- Latency requirements are in the low milliseconds. Polling faster mostly burns database capacity.
- You already operate CDC infrastructure; [Transaction Log Tailing](../transaction-log-tailing/) is then nearly free and strictly better on latency and ordering.
- There is no outbox at all and you only want to stream table changes to another system. That is [Change Data Capture](../change-data-capture/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Works with any SQL database and ordinary privileges | Adds steady query load to the primary database |
| Simple to build, read, test, and debug | Latency of up to one polling interval |
| Runs inside the existing service; no new infrastructure | Ordering is approximate, especially with several publisher instances |
| Row locks with `SKIP LOCKED` let all instances share the work | Outbox table needs housekeeping to stay small and fast |
| Failure handling is plain transactions and retries | Delivery is at least once, so consumers must deduplicate |

The central tension is between simplicity and efficiency. The polling publisher asks the database "anything new?" over and over, which is wasteful when the answer is usually no and too slow when the answer is "a lot". In exchange, it needs no privileges, no connectors, and no new operational skills. For most services that publish modest volumes, that trade is excellent. Measure query cost and end-to-end latency, and move to log tailing when the numbers say so, not before.

## Implementation notes

- **Publish, then mark, in one transaction.** Marking first and publishing after loses messages on a crash. Holding the row locks until commit keeps concurrent publishers from double-sending in the normal case.
- **Index for the query.** A partial index on unpublished rows (or a separate pending table) keeps polling cheap as the table grows.
- **Back off when idle.** Adaptive delays cut load during quiet periods without hurting throughput during bursts.
- **Preserve per-entity order when needed.** Use the aggregate ID as the broker partition key. If strict per-aggregate order matters with several instances, run a single publisher (elected with a lease or advisory lock) or claim rows by aggregate.
- **Expect duplicates.** Every message carries a unique ID; consumers record processed IDs, as in [Idempotent Receiver](../idempotent-receiver/).
- **Watch the backlog.** Alert on the count and age of the oldest unpublished row. A growing backlog is the first sign of a broker outage or a stuck publisher.
- **Handle poison messages.** If one row always fails to publish (too large, invalid topic), record the error and move it aside instead of blocking the batch forever.
- **Do not hold transactions across long waits.** Use a broker timeout so a slow broker does not keep locks and connections open indefinitely.

## Known uses

- Chris Richardson's Eventuate Tram framework supports a polling mode for its CDC service as an alternative to log tailing.
- NServiceBus's outbox feature stores outgoing messages in the business database in the same transaction and dispatches them afterward, a closely related design built into the framework.
- Many teams implement the polling publisher directly in their services with PostgreSQL or MySQL `SKIP LOCKED` queries, which is why both databases' documentation describes `SKIP LOCKED` as suited to queue-like tables.

## Related patterns

- [Transactional Outbox](../transactional-outbox/): the pattern this relay completes.
- [Transaction Log Tailing](../transaction-log-tailing/): the alternative relay that reads the database log; better latency and ordering, more machinery.
- [Idempotent Receiver](../idempotent-receiver/): required on the consuming side because delivery is at least once.
- [Change Data Capture](../change-data-capture/): the general technique of streaming database changes, which log tailing applies to the outbox.
- [Polling Consumer](../polling-consumer/): a different pattern that polls a message channel on the receiving side.
- [Competing Consumers](../competing-consumers/): describes how several publisher instances share the outbox using row locks.
- [Guaranteed Delivery](../guaranteed-delivery/): the property the outbox and relay together provide.
- [Saga](../saga/): saga steps rely on reliable publication of their events and commands.

## References and further reading

- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 3, section on transactional messaging. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Polling publisher", microservices.io. <https://microservices.io/patterns/data/polling-publisher.html>
- Chris Richardson, "Pattern: Transactional outbox", microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- PostgreSQL documentation, "SELECT", section on the locking clause and `SKIP LOCKED`. <https://www.postgresql.org/docs/current/sql-select.html>
- Microsoft, "Implement the Transactional Outbox pattern by using Azure Cosmos DB", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/transactional-outbox-cosmos>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, "Guaranteed Delivery" and "Polling Consumer".
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 11, "Stream Processing".
- Wikipedia, "Polling (computer science)". <https://en.wikipedia.org/wiki/Polling_(computer_science)>
