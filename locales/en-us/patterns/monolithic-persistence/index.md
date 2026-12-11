---
title: Monolithic Persistence
slug: monolithic-persistence
category: anti-patterns
kind: anti-pattern
summary: Storing every kind of data an application produces in one data store, so unrelated workloads compete for the same resources and none gets the storage it needs.
aliases:
  - One Database for Everything
  - Single Store Fits All
tags:
  - performance
  - cloud
  - data-storage
  - scalability
related:
  - polyglot-persistence
  - busy-database
  - shared-database
  - database-per-service
  - command-query-responsibility-segregation
  - transactional-outbox
  - materialized-view
  - sharding
---

# Monolithic Persistence

## Summary

Monolithic Persistence means putting all of an application's data, whatever its shape, volume, or access pattern, into a single data store, usually the [relational database](https://en.wikipedia.org/wiki/Relational_database) the team started with. Orders, audit logs, session state, clickstream events, uploaded documents, and search indexes all share one set of CPU cores, one disk, one lock manager, and one connection limit. The store becomes a bottleneck, and a burst of cheap, low-value writes (log lines, telemetry) can slow down the expensive, high-value ones (checkouts).

## Also known as

The name comes from Microsoft's Azure performance antipatterns catalog. Teams describe it as "one database for everything", "the database is the integration point", or simply "the big Postgres". It overlaps with the [Shared Database](../shared-database/) integration style, but the emphasis is different: Shared Database is about several applications coupling through one schema, while Monolithic Persistence is about one application forcing very different workloads into one store.

## Symptoms

- **Unrelated features slow each other down.** Checkout latency rises every time the marketing team's analytics job runs, or when a logging burst follows a deployment.
- **The database is the hottest resource in every incident.** CPU, I/O operations per second, or log write throughput is pinned, yet no single query looks expensive.
- **Some tables grow far faster than the rest.** An `audit_log` or `events` table holds 95 percent of the rows and most of the write traffic, while the core business tables are small.
- **Lock and latch contention.** Waits on the transaction log, index pages, or row locks appear in the database's wait statistics during peaks.
- **Awkward data in the wrong shape.** Large binary objects stored in table columns, JSON blobs queried with full scans, time-series data indexed by an ever-increasing timestamp, and full-text search done with `LIKE '%term%'`.
- **Scaling means a bigger machine.** The only lever anyone pulls is vertical scaling of the one database, and each step costs more than the last.

## Causes

- **It started small.** A single relational database is a sensible default for a new product. Each new kind of data was added there because the connection string already existed.
- **Transactions feel safer.** Writing the order and its audit entry in the same transaction gives strong consistency that nobody wants to give up, even when the audit entry does not need it.
- **Operational fear of new technology.** Running a second store means backups, monitoring, access control, and on-call knowledge for something new.
- **No one owns the data model as a whole.** Features add tables independently; nobody steps back to ask which data belongs together.
- **Reporting needs met in the operational store.** Analysts query production directly because there is no warehouse or read replica.

## Consequences

- **Contention between workloads.** High-volume, low-value writes share the transaction log, buffer pool, and I/O budget with critical transactions.
- **Mismatched storage.** Relational engines are excellent at transactional records and poor value for blobs, append-only time series, or search. You pay premium prices to store data in a form that serves it badly.
- **Limited scaling options.** You cannot scale the audit workload independently of the order workload. Everything scales together, or not at all.
- **Larger blast radius.** A runaway migration, a long lock, or a full disk caused by logs takes down the whole application.
- **Slower maintenance.** Backups, restores, index rebuilds, and schema migrations take longer because the database holds far more data than the core domain needs.

## Example

An online shop records each order, an audit trail entry, and an analytics event for every checkout. All three go into the same relational database, in the same transaction.

```typescript
import { Pool, type PoolClient } from "pg";

interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

const db = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });

export async function placeOrder(order: Order, requestMeta: { ip: string; userAgent: string }): Promise<void> {
  const client: PoolClient = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO orders (id, customer_id, status) VALUES ($1, $2, 'placed')", [order.id, order.customerId]);
    for (const line of order.lines) {
      await client.query(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    // Audit trail: append-only, kept for seven years, rarely read.
    await client.query(
      "INSERT INTO audit_log (entity, entity_id, action, payload, at) VALUES ('order', $1, 'placed', $2, now())",
      [order.id, JSON.stringify(order)],
    );
    // Clickstream analytics: high volume, read only by nightly reports.
    await client.query(
      "INSERT INTO analytics_events (type, customer_id, ip, user_agent, payload, at) VALUES ('checkout', $1, $2, $3, $4, now())",
      [order.customerId, requestMeta.ip, requestMeta.userAgent, JSON.stringify(order)],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

The same `analytics_events` table also receives page views, search queries, and product impressions from other endpoints, tens of thousands of rows per minute. During a sale, the transaction log fills with analytics inserts, the order transaction waits behind them, and checkout latency triples. A nightly report that scans `analytics_events` evicts the order tables from the buffer cache, so the morning's first checkouts are slow too.

## Refactored solution

Separate data by how it is used, and give each kind a store that fits it. This is [Polyglot Persistence](../polyglot-persistence/) applied in response to a measured problem. Keep the transactional core relational; move append-only, high-volume, or differently shaped data elsewhere.

```typescript
import { Pool } from "pg";

interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

interface DomainEvent {
  id: string;
  type: string;
  occurredAt: string;
  payload: unknown;
}

// Analytics events go to a stream or log store built for high-volume appends.
interface EventStream {
  publish(topic: string, events: DomainEvent[]): Promise<void>;
}

const orders = new Pool({ connectionString: process.env.ORDERS_DATABASE_URL, max: 20 });

export async function placeOrder(order: Order): Promise<void> {
  const client = await orders.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO orders (id, customer_id, status) VALUES ($1, $2, 'placed')", [order.id, order.customerId]);
    await client.query(
      `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents)
       SELECT $1, l.sku, l.quantity, l.unit_price_cents
       FROM jsonb_to_recordset($2::jsonb) AS l(sku text, quantity int, unit_price_cents int)`,
      [order.id, JSON.stringify(order.lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unit_price_cents: l.unitPriceCents })))],
    );
    // One small outbox row replaces the audit and analytics inserts.
    await client.query(
      "INSERT INTO outbox (id, type, payload) VALUES (gen_random_uuid(), 'OrderPlaced', $1)",
      [JSON.stringify(order)],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// A relay drains the outbox to the event stream. Audit and analytics consumers
// subscribe and write to their own stores (object storage, a columnar warehouse).
export async function relayOutbox(stream: EventStream, batchSize = 500): Promise<number> {
  const client = await orders.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string; type: string; payload: unknown; created_at: Date }>(
      "SELECT id, type, payload, created_at FROM outbox ORDER BY created_at LIMIT $1 FOR UPDATE SKIP LOCKED",
      [batchSize],
    );
    if (rows.length > 0) {
      await stream.publish(
        "orders",
        rows.map((r) => ({ id: r.id, type: r.type, occurredAt: r.created_at.toISOString(), payload: r.payload })),
      );
      await client.query("DELETE FROM outbox WHERE id = ANY($1::uuid[])", [rows.map((r) => r.id)]);
    }
    await client.query("COMMIT");
    return rows.length;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

The page-view and search events that never needed a transaction in the first place skip the database entirely: those endpoints publish straight to the event stream. Downstream:

- **Audit consumer** writes events to append-only, immutable object storage partitioned by date, with a retention policy matching the seven-year requirement. It is cheap, durable, and never competes with checkouts.
- **Analytics consumer** loads events into a columnar warehouse where the nightly reports run, away from the operational database.
- **Session state** moves to a key-value store with expiry, and product images move from a `bytea` column to object storage behind a content delivery network.

The [Transactional Outbox](../transactional-outbox/) keeps the guarantee that matters (an order is never placed without its event) while moving the heavy data out. Some guidance for the migration:

- **Measure before you split.** Use the database's statistics to find which tables take the most writes, I/O, and storage. Move the biggest, least-transactional workload first.
- **Ask what consistency each piece of data really needs.** Audit and analytics usually tolerate seconds of delay. Inventory reservations usually do not.
- **Count the operational cost.** Each new store needs backups, monitoring, security, and expertise. Two or three well-chosen stores often beat seven.
- **Separate reads too.** When reporting queries are the problem, a read replica or a [Materialized View](../materialized-view/) may be enough, without changing where data is written. [CQRS](../command-query-responsibility-segregation/) formalizes that split.
- **Partition within a store when the shape fits.** If one huge table is the issue but its access pattern suits the engine, [Sharding](../sharding/) or table partitioning may be simpler than a new technology.

## When to use

A single store is often the right, deliberate choice:

- **Early products and small teams.** One well-run relational database is cheaper to operate and easier to reason about than several. Split later, when measurements say so.
- **Data that genuinely needs cross-entity transactions.** If audit entries are legally required to commit atomically with the change they record, keeping them together may be correct; consider partitioning the table instead.
- **Modest, predictable volume.** When total load is a small fraction of the database's capacity and growth is slow, contention will not appear.
- **A store that already fits several shapes well.** Modern databases offer JSON, full-text search, and partitioning. Using those features is reasonable when the workloads are small.

## When to not use

- **When high-volume, low-value writes share resources with critical transactions.** Logs, telemetry, and clickstream data should not compete with payments.
- **When data has a clearly different shape.** Large binaries, time series, graphs, and search indexes each have stores built for them.
- **When retention requirements differ wildly.** Seven years of audit data should not slow down backups of today's orders.
- **When you need independent scaling.** If one workload must grow tenfold during peaks while another stays flat, separate them.
- **When reporting queries run against the operational store.** Move analytics to a replica or warehouse.

## Related patterns

- [Polyglot Persistence](../polyglot-persistence/): the positive pattern; choose stores per data type and access pattern.
- [Busy Database](../busy-database/): a sibling anti-pattern about putting too much processing in the database, which often appears alongside this one.
- [Shared Database](../shared-database/): several applications integrating through one schema, a different but related kind of coupling.
- [Database per Service](../database-per-service/): the microservices variant, where each service owns its own store.
- [Transactional Outbox](../transactional-outbox/): keeps an atomic hand-off when you move secondary data out of the main store.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): separates write and read models, often into different stores.
- [Materialized View](../materialized-view/): precomputes read models so reports stop hitting transactional tables.
- [Sharding](../sharding/): spreads one store's data across nodes when the issue is volume rather than shape.

## References and further reading

- Microsoft, "Monolithic Persistence antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/monolithic-persistence/>
- Microsoft, "Busy Database antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-database/>
- Martin Fowler, "PolyglotPersistence", martinfowler.com, 2011. <https://martinfowler.com/bliki/PolyglotPersistence.html>
- Pramod J. Sadalage and Martin Fowler, *NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*, Addison-Wesley, 2012.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapters on storage engines, replication, and derived data explain why one store rarely fits every workload.
- Chris Richardson, "Pattern: Database per service", microservices.io. <https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson, "Pattern: Transactional outbox", microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Wikipedia, "Polyglot persistence". <https://en.wikipedia.org/wiki/Polyglot_persistence>
