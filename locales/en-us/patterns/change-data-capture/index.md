---
title: Change Data Capture
slug: change-data-capture
category: data
kind: pattern
summary: Turn every committed insert, update, and delete in a database into an ordered stream of change events that other systems can consume.
aliases:
  - CDC
  - Log-based change capture
tags:
  - data-integration
  - streaming
  - databases
  - event-driven
related:
  - transaction-log-tailing
  - transactional-outbox
  - polling-publisher
  - event-sourcing
  - write-ahead-log
  - extract-transform-load
  - event-carried-state-transfer
  - idempotent-receiver
---

# Change Data Capture

## Summary

Change data capture (CDC) observes a database and emits an event for every committed change to the rows you care about, in commit order. The most robust form reads the database's own transaction log, so it sees every write, from any application, with no changes to the code that writes. Downstream systems such as search indexes, caches, data warehouses, and other services subscribe to the stream and keep themselves up to date.

## Also known as

CDC, log-based change capture. Trigger-based and query-based variants exist too, and the database-specific names include logical decoding (PostgreSQL), binlog replication (MySQL), change streams (MongoDB), and change feeds (Azure Cosmos DB).

## Intent

Make the changes already happening in a system of record available as a reliable, ordered event stream, so that derived data can be kept current continuously without dual writes, batch exports, or modifications to every writer.

## Problem

A marketplace keeps its product listings in PostgreSQL. Three other systems need to know when listings change: the search cluster, a Redis cache in front of the listing API, and the data warehouse used by the pricing team.

The first approach is dual writes: after each `UPDATE listings`, the listing service also calls the search engine and deletes the cache key. It works until it does not. When the search engine times out, the database commit has already happened, so search now shows the old price. A seller-tools service and a nightly repricing job also write to `listings` directly, and neither knows about search or the cache. Customers see items in search that were taken down hours ago.

The second approach is a nightly [ETL](https://en.wikipedia.org/wiki/Extract,_transform,_load) export: `SELECT * FROM listings WHERE updated_at > :last_run`. It misses deletes entirely (deleted rows have no `updated_at`), it misses updates whose code forgot to touch `updated_at`, and the warehouse is a day behind. Running it every minute instead hammers the database with scans.

Every one of these changes is already recorded, reliably and in order, in the database's [write-ahead log](https://en.wikipedia.org/wiki/Write-ahead_logging). The database uses it for crash recovery and replication. The problem is getting at it.

## Context and forces

- **Several systems derive data from one source.** Search, caches, analytics, and other services each need their own view.
- **Dual writes are not atomic.** Writing to a database and then to another system from application code leaves them inconsistent whenever the second write fails.
- **Not every writer is under your control.** Batch jobs, admin scripts, and other services write directly to tables.
- **Deletes and every intermediate update matter** for some consumers, such as audit and warehouse history.
- **Freshness matters.** Minutes or seconds, not a nightly batch.
- **The source database must not suffer.** Polling queries add load; reading the log is far cheaper.
- **Table schemas are internal details.** Exposing them to many consumers couples those consumers to the source's data model.

## Solution

Attach a CDC connector to the source database. The connector reads the transaction log through the database's replication interface, decodes each committed change into a structured event, and publishes events to a durable, ordered log such as Apache Kafka, partitioned by primary key so that all changes to a row stay in order. Consumers read at their own pace, track their own positions, and apply changes idempotently.

A change event typically contains:

- **Operation**: create, update, delete, or snapshot read.
- **Before and after images** of the row (the before image depends on database configuration).
- **Source position**: the log sequence number or binlog position, which gives ordering and supports resuming.
- **Metadata**: table, transaction ID, and commit timestamp.

The participants are:

- **Source database**: the system of record, configured to retain and expose its log for replication.
- **CDC connector**: reads the log, takes an initial consistent snapshot of existing rows, and emits change events, remembering its position across restarts.
- **Change log**: the durable, partitioned event stream.
- **Consumers**: indexers, cache invalidators, warehouse loaders, and other services that apply changes idempotently.

There are three ways to capture changes, and they are not equally good. **Log-based CDC** reads the transaction log: complete, ordered, low overhead, and sees deletes. **Trigger-based CDC** writes changes to a shadow table from database triggers: complete, and it adds write overhead to every transaction. **Query-based CDC** polls for rows with a newer timestamp: simple, and it misses deletes and intermediate updates. This page is mostly about log-based CDC.

Be clear about how CDC relates to its neighbors. [Transaction Log Tailing](../transaction-log-tailing/) is the microservices pattern of using this same mechanism to publish messages that a service wrote to an outbox table; it is CDC applied to a [Transactional Outbox](../transactional-outbox/). The difference matters: CDC on business tables exposes the table schema as a public contract, while CDC on an outbox publishes events the service designed on purpose. [Polling Publisher](../polling-publisher/) is the query-based alternative. [Event Sourcing](../event-sourcing/) makes events the source of truth; CDC derives events from state that remains the source of truth.

## Structure

```mermaid
flowchart LR
    W1[Listing service] -->|SQL writes| DB[(PostgreSQL)]
    W2[Repricing job] -->|SQL writes| DB
    DB -->|write-ahead log via logical replication| C[CDC connector]
    C -->|change events keyed by row| K[[Change log topic]]
    K --> S[Search indexer]
    K --> R[Cache invalidator]
    K --> WH[Warehouse loader]
```

Writers do nothing special; they commit to the database. The connector reads committed changes from the log, including the repricing job's writes, and publishes them in commit order. Each consumer keeps its own offset, so a slow warehouse loader does not delay search, and a new consumer can start from a fresh snapshot.

## Example

The events below follow the envelope shape used by Debezium, a widely used open-source CDC platform: `before`, `after`, `op`, and a `source` block with the log position. The consumer keeps a search index and a cache in step with the `listings` table.

```typescript
type Op = "c" | "u" | "d" | "r"; // create, update, delete, snapshot read

interface ListingRow {
  id: string;
  seller_id: string;
  title: string;
  price_cents: number;
  status: "active" | "paused" | "removed";
}

interface ChangeEvent<Row> {
  before: Row | null;
  after: Row | null;
  op: Op;
  ts_ms: number;
  source: { table: string; lsn: number; txId: number; snapshot?: string };
}

// The consumer abstraction: at-least-once delivery, ordered per key.
interface ChangeRecord<Row> {
  key: string;
  value: ChangeEvent<Row> | null; // null value is a tombstone that follows a delete
  commit(): Promise<void>;
}

interface SearchIndex {
  // Applies the document only if sourceLsn is newer than the stored one.
  upsertIfNewer(doc: { id: string; title: string; priceCents: number; sellerId: string; sourceLsn: number }): Promise<void>;
  deleteIfNewer(id: string, sourceLsn: number): Promise<void>;
}

interface Cache {
  delete(key: string): Promise<void>;
}

export class ListingChangeConsumer {
  constructor(
    private readonly search: SearchIndex,
    private readonly cache: Cache,
  ) {}

  async handle(record: ChangeRecord<ListingRow>): Promise<void> {
    const event = record.value;
    if (event !== null) await this.apply(event);
    await record.commit(); // only after the change is applied, so a crash means redelivery, not loss
  }

  private async apply(event: ChangeEvent<ListingRow>): Promise<void> {
    const lsn = event.source.lsn;
    const row = event.after ?? event.before;
    if (!row) return; // nothing usable, for example a delete without a before image configured

    await this.cache.delete(`listing:${row.id}`);

    const after = event.op === "d" ? null : event.after;
    if (!after || after.status !== "active") {
      await this.search.deleteIfNewer(row.id, lsn);
      return;
    }
    await this.search.upsertIfNewer({
      id: after.id,
      title: after.title,
      priceCents: after.price_cents,
      sellerId: after.seller_id,
      sourceLsn: lsn,
    });
  }
}

// Wiring with a generic consumer loop:
export async function runListingIndexer(
  records: AsyncIterable<ChangeRecord<ListingRow>>,
  consumer: ListingChangeConsumer,
): Promise<void> {
  for await (const record of records) {
    await consumer.handle(record);
  }
}
```

Several details carry the correctness here. The consumer commits its position only after applying a change, so it gets at-least-once delivery. Because redelivery happens, both index operations are conditional on the log sequence number, which makes them safe to repeat and safe if a snapshot replays rows the index already has (an [Idempotent Receiver](../idempotent-receiver/)). A listing paused by the repricing job disappears from search even though the repricing job knows nothing about search. And the cache is invalidated rather than updated, which keeps this consumer simple and leaves refilling to the read path. In production, check how your connector encodes large log positions; some are 64-bit values that you should compare as `bigint` or as strings.

## When to use

- Several downstream systems (search, caches, warehouses, other services) must stay in step with a database, and dual writes have proven unreliable.
- Writers you do not control modify the source tables, so application-level hooks cannot see every change.
- You need deletes and intermediate updates, not only the latest state, for example for audit or warehouse history.
- You want near-real-time propagation with minimal load on the source database.
- You are migrating data between systems, for instance during a strangler-style migration, and need the new store to track the old one continuously.

## When to not use

- Downstream consumers need meaningful business events ("OrderShipped"), not row diffs. Publish domain events through a [Transactional Outbox](../transactional-outbox/) instead, or apply CDC only to the outbox table.
- You would be exposing internal tables to other teams as an implicit contract. Every column rename becomes a breaking change for them.
- Your database or hosting does not give you access to the transaction log, and triggers would add unacceptable write overhead.
- A daily batch is genuinely good enough. [Extract, Transform, Load](../extract-transform-load/) jobs are simpler to operate than a streaming pipeline.
- There is one consumer, in the same service, that can be updated in the same transaction. Do that instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Captures every committed change, from every writer, with no application changes | Adds connectors, a log platform, and consumers to operate |
| Changes arrive in commit order, within seconds | Exposes physical table structure; schema changes ripple to consumers |
| Low load on the source compared with polling | Log retention and replication slots must be managed, or the source disk can fill |
| Eliminates dual writes and their inconsistencies | Events describe rows, not intent; consumers must infer meaning |
| Consumers are decoupled and can replay or rebuild from a snapshot | At-least-once delivery requires idempotent, order-aware consumers |

The central tension is between completeness and coupling. Log-based CDC sees everything, which is exactly why it is so useful for keeping derived data correct. It also publishes your internal schema, which is exactly why it is risky as an integration contract between teams. Use raw-table CDC freely for data you own and derive yourself (your own search index, your own cache, your own warehouse tables), and put a deliberately designed event contract, typically an outbox, between you and other teams.

## Implementation notes

- **Plan the initial snapshot.** Connectors read existing rows before streaming; for large tables, that takes hours and must be coordinated with log retention so no changes are lost in between.
- **Watch replication slots and log retention.** In PostgreSQL, an inactive logical replication slot prevents the server from discarding old log segments, and disk usage grows until the slot is consumed or dropped.
- **Configure before images deliberately.** Some databases include only the primary key in the before image of updates and deletes unless configured otherwise.
- **Key events by primary key** so every change to a row lands in the same partition, in order.
- **Handle schema evolution.** Use a schema registry or a [Tolerant Reader](../tolerant-reader/) on the consumer side, and announce column changes like any other API change.
- **Make consumers idempotent and order-aware**, using log positions or row versions, as in the example.
- **Filter and transform close to the source.** Drop columns consumers should not see, such as personal data, in the connector configuration rather than in every consumer.
- **Monitor end-to-end lag** from commit time to consumer apply time, not just connector health.

## Known uses

- Debezium provides log-based CDC connectors for PostgreSQL, MySQL, SQL Server, MongoDB, Oracle, and others, typically running on Kafka Connect.
- PostgreSQL exposes committed changes through logical decoding and replication slots, which CDC tools build on.
- Microsoft SQL Server has built-in change data capture that records changes from the transaction log into change tables.
- Amazon DynamoDB Streams, MongoDB change streams, and the Azure Cosmos DB change feed offer CDC-style change streams as database features.
- LinkedIn built and open-sourced Databus, a CDC system for propagating database changes to downstream consumers such as search indexes and caches.

## Related patterns

- [Transaction Log Tailing](../transaction-log-tailing/): CDC applied to an outbox table to publish messages reliably.
- [Transactional Outbox](../transactional-outbox/): records intended events in the same transaction as the state change; CDC is a common way to relay them.
- [Polling Publisher](../polling-publisher/): the query-based alternative, simpler and less complete.
- [Event Sourcing](../event-sourcing/): stores events as the source of truth instead of deriving them from state.
- [Write-Ahead Log](../write-ahead-log/): the database mechanism that log-based CDC reads.
- [Extract, Transform, Load](../extract-transform-load/): batch movement of data, which CDC often replaces for freshness.
- [Event-Carried State Transfer](../event-carried-state-transfer/): CDC events often carry full row state, which lets consumers keep local copies.
- [Idempotent Receiver](../idempotent-receiver/): required on the consumer side because delivery is at least once.

## References and further reading

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 11 covers change data capture and its relationship to event sourcing. <https://dataintensive.net/>
- Martin Kleppmann, "Turning the database inside-out with Apache Samza", Confluent blog, 2015. <https://www.confluent.io/blog/turning-the-database-inside-out-with-apache-samza/>
- Jay Kreps, "The Log: What every software engineer should know about real-time data's unifying abstraction", LinkedIn Engineering blog, 2013.
- Chris Richardson, "Pattern: Transaction log tailing", microservices.io. <https://microservices.io/patterns/data/transaction-log-tailing.html>
- Debezium documentation. <https://debezium.io/documentation/reference/stable/index.html>
- PostgreSQL documentation, "Logical Decoding". <https://www.postgresql.org/docs/current/logicaldecoding.html>
- Microsoft, "What is change data capture (CDC)?", SQL Server documentation. <https://learn.microsoft.com/en-us/sql/relational-databases/track-changes/about-change-data-capture-sql-server>
- Amazon Web Services, "Change data capture for DynamoDB Streams", Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html>
- MongoDB documentation, "Change Streams". <https://www.mongodb.com/docs/manual/changeStreams/>
- Wikipedia, "Change data capture". <https://en.wikipedia.org/wiki/Change_data_capture>
