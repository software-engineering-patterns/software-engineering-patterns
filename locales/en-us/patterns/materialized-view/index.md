---
title: Materialized View
slug: materialized-view
category: cloud
kind: pattern
summary: Precompute and store the data a query needs, in the shape it needs, so reads stay fast even when the source data is spread out or stored in a format that is awkward to query.
aliases:
  - Read Model
  - Projection
tags:
  - data
  - performance
  - cqrs
  - eventual-consistency
related:
  - command-query-responsibility-segregation
  - event-sourcing
  - index-table
  - cache-aside
  - denormalization
  - change-data-capture
  - event-carried-state-transfer
---

# Materialized View

## Summary

A materialized view is a copy of data that has been reshaped ahead of time for one particular kind of query. Instead of joining, filtering, and aggregating at read time, you do that work once when the source data changes and store the result. Reads become cheap lookups; the cost moves to the write path and to keeping the view up to date.

## Also known as

Read model and projection, especially in systems built with [Command Query Responsibility Segregation](../command-query-responsibility-segregation/) or [Event Sourcing](../event-sourcing/). Database products use "materialized view" for a built-in, engine-managed version of the same idea; "indexed view" is the SQL Server term.

## Intent

Serve a specific, frequent, or expensive query from storage that already holds the answer, so that the data model you write to can stay optimized for writing, and the query does not pay for that choice.

## Problem

Picture an online store whose orders live in a document database. Each order document holds the customer ID, line items, prices, and status. That model is great for placing and updating an order: one document, one write, no joins.

Now the account page needs to show each customer a summary: how many orders they have placed, how much they have spent this year, what their most recent order was, and how many orders are still in transit. With the current model, every page view loads every order for that customer and adds things up. For a customer with three orders that is fine. For a business account with 40,000 orders it takes seconds, it reads megabytes, and it runs on every single page load. The support dashboard has the same problem across all customers, and the finance team wants revenue per product per day, which means scanning every order ever placed.

You could change the order schema to suit those queries, but then the write path gets worse, and the next query will want a different shape anyway. You could add a cache, but a cache stores the result of the slow query after the fact; the first read is still slow, and you still need to know when to throw the cached value away. The core issue is that the data is stored in the shape that suits the writer, and the reader wants a different shape.

## Context and forces

- **Write models and read models want different shapes.** Normalized or aggregate-oriented storage makes updates safe and simple; queries want data pre-joined, pre-filtered, and pre-aggregated.
- **Some queries run far more often than the data changes.** Paying the full cost on every read is wasteful when the answer changes rarely.
- **Source data may be spread across stores or services.** A query that needs data from orders, customers, and shipping cannot join across three databases cheaply, or at all.
- **Some stores cannot run the query.** Key-value stores, blob storage, and many NoSQL databases offer limited query capabilities.
- **Freshness matters, but rarely to the millisecond.** Many read screens tolerate a view that lags the source by a second or a minute.
- **Every copy of data is a liability.** Each derived copy must be kept correct, rebuilt after bugs, and secured like the original.

## Solution

Build a separate, query-shaped dataset from the source data and keep it up to date as the source changes. The view is never the system of record: it can always be thrown away and rebuilt from the source. Writes go to the source; reads that need the precomputed shape go to the view.

There are two broad ways to keep the view current:

- **Incremental update.** Each change to the source (a domain event, a [Change Data Capture](../change-data-capture/) record, a message) is applied to the view as it happens. This keeps lag low and work proportional to the change.
- **Full or periodic refresh.** A job recomputes the whole view on a schedule or on demand. This is simpler and self-correcting, but the view is as stale as the time since the last refresh, and the refresh cost grows with the data.

Many systems use both: incremental updates for freshness, and an occasional full rebuild to repair drift and to apply changes in the view's own logic.

The participants are:

- **Source store**: the system of record that commands write to.
- **Change feed**: the stream of changes from the source, such as domain events, an outbox, or a database's change log.
- **Projector** (also called a view builder or denormalizer): consumes changes and updates the view. It must be [idempotent](https://en.wikipedia.org/wiki/Idempotence) and order-aware, because feeds redeliver and sometimes reorder.
- **View store**: holds the precomputed data. It can be a table in the same database, a different database, a search index, or a cache.
- **Query side**: application code that reads only from the view.

The idea is old and well studied: relational databases have offered a [materialized view](https://en.wikipedia.org/wiki/Materialized_view) feature for decades. The cloud pattern generalizes it to cases where the source and the view live in different stores, often owned by different services, and where the application rather than the database engine keeps the view current.

## Structure

```mermaid
flowchart LR
    Client[Client] -->|commands| Write[Order service]
    Write -->|writes| Source[(Order store)]
    Write -->|publishes| Feed[[Change feed]]
    Feed --> Projector[Projector]
    Projector -->|upserts| View[(Customer summary view)]
    Client -->|queries| Read[Account page API]
    Read -->|reads| View
    Rebuild[Rebuild job] -.->|replays source| Projector
```

Commands go to the order service, which writes to the order store and publishes a change for each state transition. The projector consumes those changes and updates one row per customer in the summary view. The account page reads only that row. When the projector's logic changes or a bug corrupts the view, a rebuild job replays the source data through the same projector into a fresh view, which then replaces the old one.

## Example

The order service publishes events with a per-order sequence number. The projector keeps a customer summary up to date and records, per order, the last sequence number it applied. That record makes redelivered events harmless and lets the projector ignore stale ones.

```typescript
type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; seq: number; totalCents: number; placedAt: string }
  | { type: "OrderShipped"; orderId: string; customerId: string; seq: number; shippedAt: string }
  | { type: "OrderDelivered"; orderId: string; customerId: string; seq: number; deliveredAt: string }
  | { type: "OrderCanceled"; orderId: string; customerId: string; seq: number; refundCents: number };

interface CustomerOrderSummary {
  customerId: string;
  orderCount: number;
  lifetimeSpendCents: number;
  inTransitCount: number;
  lastOrderId: string | null;
  lastOrderAt: string | null;
  version: number; // optimistic concurrency token for the view row
}

interface OrderProgress {
  lastSeq: number;
  status: "placed" | "shipped" | "delivered" | "canceled";
}

interface SummaryViewStore {
  getSummary(customerId: string): Promise<CustomerOrderSummary | undefined>;
  getProgress(orderId: string): Promise<OrderProgress | undefined>;
  // Writes both records atomically, failing if the summary version changed.
  save(summary: CustomerOrderSummary, orderId: string, progress: OrderProgress): Promise<boolean>;
}

export class CustomerSummaryProjector {
  constructor(private readonly store: SummaryViewStore) {}

  async apply(event: OrderEvent): Promise<void> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const progress = await this.store.getProgress(event.orderId);
      if (progress && event.seq <= progress.lastSeq) return; // duplicate or stale: already applied

      const current = (await this.store.getSummary(event.customerId)) ?? emptySummary(event.customerId);
      const { summary, status } = reduce(current, progress?.status, event);
      const saved = await this.store.save(
        { ...summary, version: current.version + 1 },
        event.orderId,
        { lastSeq: event.seq, status },
      );
      if (saved) return;
      // Another projector instance updated this customer first; reload and retry.
    }
    throw new Error(`Could not apply ${event.type} for order ${event.orderId}`);
  }
}

function emptySummary(customerId: string): CustomerOrderSummary {
  return { customerId, orderCount: 0, lifetimeSpendCents: 0, inTransitCount: 0, lastOrderId: null, lastOrderAt: null, version: 0 };
}

function reduce(
  s: CustomerOrderSummary,
  previous: OrderProgress["status"] | undefined,
  e: OrderEvent,
): { summary: CustomerOrderSummary; status: OrderProgress["status"] } {
  switch (e.type) {
    case "OrderPlaced": {
      const newer = !s.lastOrderAt || e.placedAt > s.lastOrderAt;
      return {
        summary: {
          ...s,
          orderCount: s.orderCount + 1,
          lifetimeSpendCents: s.lifetimeSpendCents + e.totalCents,
          lastOrderId: newer ? e.orderId : s.lastOrderId,
          lastOrderAt: newer ? e.placedAt : s.lastOrderAt,
        },
        status: "placed",
      };
    }
    case "OrderShipped":
      return { summary: { ...s, inTransitCount: s.inTransitCount + 1 }, status: "shipped" };
    case "OrderDelivered":
      return {
        summary: { ...s, inTransitCount: previous === "shipped" ? s.inTransitCount - 1 : s.inTransitCount },
        status: "delivered",
      };
    case "OrderCanceled":
      return {
        summary: {
          ...s,
          lifetimeSpendCents: s.lifetimeSpendCents - e.refundCents,
          inTransitCount: previous === "shipped" ? s.inTransitCount - 1 : s.inTransitCount,
        },
        status: "canceled",
      };
  }
}
```

The query side is now trivial, and a rebuild reuses the same projector against an empty store:

```typescript
export async function getAccountSummary(store: SummaryViewStore, customerId: string) {
  const summary = await store.getSummary(customerId);
  return summary ?? emptySummary(customerId); // a brand-new customer has no row yet
}

// Rebuild into a fresh store, then switch readers over once it has caught up.
export async function rebuildSummaries(
  history: AsyncIterable<OrderEvent>, // replayed from the order store or event log, in per-order sequence
  freshStore: SummaryViewStore,
): Promise<number> {
  const projector = new CustomerSummaryProjector(freshStore);
  let applied = 0;
  for await (const event of history) {
    await projector.apply(event);
    applied++;
  }
  return applied;
}
```

Three details carry the weight here. The per-order sequence check makes the projector safe against at-least-once delivery, which is what nearly every message broker gives you. The version check on the summary row stops two projector instances from overwriting each other's work. And because the view is derived, a bug fix in `reduce` is deployed by rebuilding, not by writing a one-off data migration.

## When to use

- A query is expensive to compute from the source (joins, aggregations, scans) and runs much more often than the underlying data changes.
- The source store cannot run the query at all, for example a key-value store or blob storage, or the data is spread across several services or databases.
- You use [CQRS](../command-query-responsibility-segregation/) or [Event Sourcing](../event-sourcing/), where the event log is a poor shape for queries and read models are the expected way to serve them.
- Different consumers need different shapes of the same data: a search index, a reporting table, and a per-customer summary.
- You want to expose a subset of data to a consumer without granting access to the full source, for example a reporting view that omits personal data.

## When to not use

- The source is simple and the query is already fast with an ordinary index. Add the index first; an [Index Table](../index-table/) or a database index is far cheaper to run.
- Readers need strictly current data immediately after a write, such as an account balance used to authorize a withdrawal. A lagging view will lie at the worst moment.
- The data changes far more often than it is read. You would spend most of your capacity updating a view that nobody looks at.
- The result of a slow query just needs to be reused for a while. [Cache-Aside](../cache-aside/) is simpler: it computes on demand and expires, with no change feed to operate.
- You have no reliable change feed and no way to rebuild. A view you cannot repair will drift silently.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Reads become cheap lookups in exactly the shape the query needs | Writes do extra work, either inline or in a projector you must operate |
| Write model stays optimized for consistency and simplicity | The view lags the source; readers see [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) |
| Works across stores and services that cannot be joined | More storage, more copies of data to secure and govern |
| Each consumer can get its own tailored view | Projectors must handle duplicates, reordering, and schema changes |
| Views are disposable: fix the logic and rebuild | Rebuilds of large views take time and capacity, and need a cutover plan |

The central tension is between read speed and freshness, paid for in operational complexity. A materialized view makes reads fast by doing the work early, and "early" means the answer can be out of date. Decide per screen how much lag is acceptable, measure the actual lag (time between a source change and its appearance in the view), and alert on it. When a user must see their own write immediately, handle that case explicitly, for example by returning the new state from the command or by reading the source for that one request, rather than abandoning the view for everyone.

## Implementation notes

- **Make the projector idempotent and order-aware.** Track the last applied position per entity or per partition. Without that, a redelivered "OrderPlaced" doubles a customer's spend.
- **Publish changes reliably.** If the service writes the order and then publishes an event in a separate step, a crash between the two loses the event forever. Use a [Transactional Outbox](../transactional-outbox/) or [Change Data Capture](../change-data-capture/) so the change feed cannot miss a committed write.
- **Plan rebuilds from day one.** Build the new view beside the old one, let it catch up, then switch readers and delete the old view. This blue-green approach also handles schema changes in the view.
- **Store what the query needs, and little else.** A view that copies whole source records invites people to treat it as a second source of truth.
- **Expose staleness.** Store the source position or timestamp that each row reflects, so the UI can say "updated 30 seconds ago" and operators can measure lag.
- **Know your engine's options.** In a single relational database, a native materialized view may be enough. PostgreSQL refreshes its materialized views on demand with `REFRESH MATERIALIZED VIEW`, and the `CONCURRENTLY` option lets reads continue during the refresh. Native views do not span databases or services, which is where the application-level pattern takes over.
- **Test the reducer as a pure function.** Feed it a sequence of events and assert on the resulting summary. Include duplicates and out-of-order events in the test data.

## Known uses

- PostgreSQL, Oracle Database, and other relational databases offer native materialized views; SQL Server offers indexed views, which the engine maintains on every write.
- Apache Kafka Streams and ksqlDB maintain continuously updated tables from event streams, which applications query as materialized views.
- Event-sourced systems built on frameworks such as Axon Framework or EventStoreDB use projections to build read models from the event log.
- Search indexes such as Elasticsearch or OpenSearch are frequently fed from a primary database as query-optimized views of the same data.

## Related patterns

- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): separates the write model from read models; materialized views are the usual read models.
- [Event Sourcing](../event-sourcing/): stores changes as events, which makes projections into views both necessary and easy to rebuild.
- [Index Table](../index-table/): a narrow secondary index over a store that lacks one; a materialized view is a full reshaped result, not just a lookup path.
- [Cache-Aside](../cache-aside/): caches query results on demand and expires them; a materialized view is computed ahead of time from changes.
- [Denormalization](../denormalization/): duplicates data inside one schema for read speed; a materialized view is denormalized data maintained as a separate, rebuildable artifact.
- [Change Data Capture](../change-data-capture/): a reliable source of change events for projectors.
- [Event-Carried State Transfer](../event-carried-state-transfer/): lets another service build its own local view from the data in events.

## References and further reading

- Microsoft, "Materialized View pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapters 3, 11, and 12 cover materialized views, derived data, and stream processing. <https://dataintensive.net/>
- Martin Kleppmann, *Making Sense of Stream Processing*, O'Reilly Media, 2016. Includes "Turning the database inside-out", which frames application caches and indexes as materialized views over a log.
- Ashish Gupta and Inderpal Singh Mumick (editors), *Materialized Views: Techniques, Implementations, and Applications*, MIT Press, 1999.
- Martin Fowler, "CQRS", martinfowler.com, 2011. <https://martinfowler.com/bliki/CQRS.html>
- Microsoft, "CQRS pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs>
- PostgreSQL Global Development Group, "Materialized Views", PostgreSQL documentation. <https://www.postgresql.org/docs/current/rules-materializedviews.html>
- Wikipedia, "Materialized view". <https://en.wikipedia.org/wiki/Materialized_view>
