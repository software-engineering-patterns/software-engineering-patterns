---
title: Index Table
slug: index-table
category: cloud
kind: pattern
summary: Build your own secondary indexes as extra tables keyed by the fields you query on, so a data store that only looks up by primary key can answer other queries efficiently.
aliases:
  - Secondary index table
  - Lookup table
  - Inverted index table
tags:
  - cloud
  - data
  - nosql
  - query-performance
related:
  - materialized-view
  - sharding
  - denormalization
  - command-query-responsibility-segregation
  - change-data-capture
  - cache-aside
---

# Index Table

## Summary

An index table is a table you maintain yourself, whose key is a field you need to search by and whose value points to (or copies) the records that have that field value. It gives a store that can only look things up by primary key, such as many key-value and wide-column stores, a fast path for other queries. You pay for it with extra writes, extra storage, and the job of keeping the index consistent with the data.

## Also known as

Secondary index table, lookup table, inverted index table. Database documentation often calls the built-in equivalent a "global secondary index", which is the same idea maintained by the database for you.

## Intent

Make queries on non-key fields fast in data stores that do not support [secondary indexes](https://en.wikipedia.org/wiki/Database_index#Secondary_index), or that support them only within a partition, by maintaining separate tables keyed on the fields those queries use.

## Problem

An online grocery runs its order history in a [key-value store](https://en.wikipedia.org/wiki/Key%E2%80%93value_database) partitioned by order ID. Looking up order `ord_7f3a...` is a single-digit-millisecond read, no matter how many billions of orders there are. That was the whole reason for choosing the store.

Then product asks for three new screens. Customers want "my orders", which needs every order for a customer ID. Support agents want to find an order by the delivery driver's tracking code. Operations wants every order in status `picking` at a given store, to balance staff. None of these queries uses the order ID. The store's only answer is a full scan across every partition, which takes minutes and costs money on every call. Running it from a customer-facing page is out of the question.

A relational database would add an index and move on. This store cannot, or can only index within a partition, which does not help when the orders for one customer are spread across thousands of partitions.

## Context and forces

- **Primary-key access is fast and scalable; everything else is a scan.** That is the deal you made when you chose a partitioned key-value store.
- **Read patterns are known and repeated.** "Orders by customer" runs millions of times a day with the same shape.
- **Writes multiply.** Every index you add turns one write into several.
- **Consistency across tables is not free.** Most partitioned stores cannot update two keys atomically, or can do so only within one partition.
- **Storage is cheap; scans are not.** Duplicating some data to avoid scans is usually a good trade, until the duplicates fall out of sync.
- **Query needs change.** Each new query shape may need a new index, which must be backfilled from existing data.

## Solution

For each field you need to query by, create an index table whose key is that field's value (or a composite of it with something that makes the key unique and sortable) and whose entries identify matching records. Then query the index table first, and fetch the full records from the main table if needed.

There are three common shapes for an index entry:

- **Key only (normalized)**: the entry holds just the primary key of the main record. Smallest and easiest to keep correct, but every query needs a second lookup per result.
- **Fully denormalized**: the entry holds a complete copy of the record. One lookup answers the query, but every update to the record must update every copy. This is [Denormalization](../denormalization/) applied to indexing.
- **Partially denormalized**: the entry holds the primary key plus the fields the most common query displays (for "my orders": date, total, status). Most queries are answered from the index; the detail page fetches the full record.

The participants are:

- **Main table**: the system of record, keyed by primary key.
- **Index tables**: one per access path, keyed by the indexed field, often with a sort key such as a timestamp so range queries work.
- **Index maintainer**: application code, a database trigger, or a [Change Data Capture](../change-data-capture/) consumer that updates index tables when the main table changes.
- **Query code**: reads the index, then optionally resolves records from the main table.

Index Table is a narrower tool than [Materialized View](../materialized-view/). A materialized view precomputes the *result* of a query, often aggregating or joining data. An index table only maps a field value to the records that have it. Index tables are also a common way to locate data in a [Sharding](../sharding/) scheme, where a lookup table maps a key to its shard.

## Structure

```mermaid
flowchart LR
    W[Write path] --> M[(Orders<br/>key: orderId)]
    W --> I1[(OrdersByCustomer<br/>key: customerId + placedAt)]
    W --> I2[(OrdersByTrackingCode<br/>key: trackingCode)]
    Q1[My orders query] --> I1
    Q2[Support lookup] --> I2
    I1 -.orderId.-> M
    I2 -.orderId.-> M
```

Writes go to the main table and to each index table. The "my orders" query reads a range from `OrdersByCustomer`, already sorted by time, and gets enough summary data to render the list without touching the main table. The support lookup reads one entry from `OrdersByTrackingCode` and then fetches the full order by its key.

## Example

The repository below maintains a partially denormalized "orders by customer" index and a key-only "orders by tracking code" index on top of a generic key-value interface. It writes the main record first, then the indexes, and it verifies index hits against the main table on read, so a stale or orphaned index entry never shows wrong data.

```typescript
interface KeyValueStore {
  get<T>(table: string, key: string): Promise<T | undefined>;
  put<T>(table: string, key: string, value: T): Promise<void>;
  delete(table: string, key: string): Promise<void>;
  // Range read over keys that start with prefix, in key order.
  query<T>(table: string, prefix: string, options: { limit: number; descending?: boolean }): Promise<Array<{ key: string; value: T }>>;
}

type OrderStatus = "placed" | "picking" | "out-for-delivery" | "delivered" | "canceled";

interface Order {
  id: string;
  customerId: string;
  storeId: string;
  status: OrderStatus;
  trackingCode: string | null;
  placedAt: string;               // ISO 8601, sorts lexicographically
  lines: Array<{ sku: string; quantity: number; priceCents: number }>;
  totalCents: number;
  version: number;
}

// Partially denormalized: enough to render the "my orders" list.
interface CustomerOrderEntry { orderId: string; placedAt: string; status: OrderStatus; totalCents: number; version: number }

const customerKey = (o: Pick<Order, "customerId" | "placedAt" | "id">) => `${o.customerId}#${o.placedAt}#${o.id}`;

export class OrderRepository {
  constructor(private readonly kv: KeyValueStore) {}

  async save(order: Order): Promise<void> {
    const previous = await this.kv.get<Order>("orders", order.id);

    // 1. Main table first: it is the source of truth.
    await this.kv.put("orders", order.id, order);

    // 2. Then the indexes. A crash between steps leaves a missing or stale entry, never a wrong order.
    await this.kv.put<CustomerOrderEntry>("orders_by_customer", customerKey(order), {
      orderId: order.id,
      placedAt: order.placedAt,
      status: order.status,
      totalCents: order.totalCents,
      version: order.version,
    });

    if (previous?.trackingCode && previous.trackingCode !== order.trackingCode) {
      await this.kv.delete("orders_by_tracking", previous.trackingCode);
    }
    if (order.trackingCode) {
      await this.kv.put("orders_by_tracking", order.trackingCode, { orderId: order.id });
    }
  }

  async recentForCustomer(customerId: string, limit = 20): Promise<CustomerOrderEntry[]> {
    const rows = await this.kv.query<CustomerOrderEntry>("orders_by_customer", `${customerId}#`, { limit, descending: true });
    return rows.map((r) => r.value);
  }

  async findByTrackingCode(trackingCode: string): Promise<Order | undefined> {
    const entry = await this.kv.get<{ orderId: string }>("orders_by_tracking", trackingCode);
    if (!entry) return undefined;
    const order = await this.kv.get<Order>("orders", entry.orderId);
    // Verify: the index may point at an order whose code has since changed.
    if (!order || order.trackingCode !== trackingCode) {
      await this.kv.delete("orders_by_tracking", trackingCode); // repair the orphan
      return undefined;
    }
    return order;
  }
}
```

Using it from the two screens:

```typescript
declare const kv: KeyValueStore;
const repo = new OrderRepository(kv);

// Customer app: "My orders", newest first, no main-table reads at all.
const history = await repo.recentForCustomer("cus_2041");
for (const o of history) console.log(o.placedAt.slice(0, 10), o.status, (o.totalCents / 100).toFixed(2));

// Support desk: driver reads out a tracking code.
const order = await repo.findByTrackingCode("TRK-88K2-Q9");
console.log(order ? `${order.id}: ${order.lines.length} lines, ${order.status}` : "no such tracking code");
```

Two things are worth noticing. The customer index key embeds `placedAt`, so a prefix range read returns orders already sorted by time, which is how you get "newest 20" without sorting in memory. And because the status in that index is a denormalized copy, a crash after step 1 can briefly show "placed" when the order is already "picking". The `version` field lets a background reconciler find and fix such entries; for a status label in a history list, a few seconds of staleness is acceptable. For the tracking lookup, where wrong data would send a support agent to the wrong order, the code verifies against the main table every time.

## When to use

- Your data store offers fast primary-key access but no secondary indexes, or only partition-local ones, and you have frequent queries on other fields.
- A small number of access paths dominate your read traffic and are known in advance.
- Read volume on those paths is much higher than write volume, so the extra index writes pay for themselves.
- You need range queries on a non-key field (by date, by price band) and can encode that field in a sortable index key.
- You need to locate which shard holds a record when the shard key is not what callers have.

## When to not use

- Your database already provides secondary indexes that meet your needs. Use them; the database keeps them consistent for you, often atomically.
- Data changes very frequently, especially the indexed fields. Each change becomes a delete and an insert in every index, and the overhead can exceed the read savings.
- The indexed field has very low cardinality, such as a boolean or a five-value status across billions of rows. Each index key becomes a hot partition holding a huge list; add a second component (store ID, date bucket) or use a different approach.
- Queries are ad hoc and unpredictable, such as analyst exploration or full-text search. Use an analytics store or a search engine fed by [Change Data Capture](../change-data-capture/).
- You need strict, atomic consistency between the record and its index and your store cannot provide multi-key transactions. You will be fighting the store.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Turns full scans into single-partition reads | Every write becomes several writes |
| Works on stores with no secondary index support | Index and main table can diverge without atomic multi-key writes |
| Denormalized entries can answer queries with one read | Duplicated data must be updated everywhere it lives |
| Sortable index keys enable efficient range queries | Each new query shape needs a new index and a backfill |
| Each index can be partitioned for its own access pattern | Low-cardinality keys create hot partitions |

The central tension is read speed versus write cost and correctness. Each index makes one query cheap and every write more expensive and more fragile. Keep the index set small and driven by real queries, pick the least denormalized shape that meets your latency goal, and decide per index whether readers must verify against the main table or can tolerate brief staleness.

## Implementation notes

- **Order writes deliberately.** Write the main record first, then indexes, so failures produce missing or stale entries rather than entries pointing at nothing. Or write through an outbox and let a consumer update indexes asynchronously.
- **Use transactions where available.** Some stores allow multi-item transactions within limits, such as DynamoDB transactions or Azure Table storage entity group transactions within one partition. Use them when the index and record can share a partition or the limits allow.
- **Make index updates idempotent.** Use deterministic keys so a retried update overwrites rather than duplicates.
- **Reconcile in the background.** A periodic job that compares index entries with the main table finds orphans and stale copies before users do.
- **Backfill new indexes safely.** Start dual-writing first, then scan existing data to populate the index, then switch readers over.
- **Avoid hot keys.** Spread low-cardinality values by adding a bucket suffix and querying all buckets.
- **Consider managed alternatives.** DynamoDB global secondary indexes and Cassandra's storage-attached indexes maintain index tables for you, usually with eventual consistency.

## Known uses

- Amazon DynamoDB global secondary indexes are managed index tables, maintained asynchronously by the service, with their own partition keys and sort keys.
- Microsoft's Azure Table storage design guidance describes intra-partition and inter-partition secondary index patterns and an "index entities" pattern for querying on non-key properties.
- Apache Cassandra data modeling guidance favors query-specific tables, which are hand-maintained index tables keyed by the query's predicate.
- Search engines such as Apache Lucene build [inverted indexes](https://en.wikipedia.org/wiki/Inverted_index), the same idea applied to every term in a document.

## Related patterns

- [Materialized View](../materialized-view/): precomputes query results, including joins and aggregates; an index table only maps keys to records.
- [Sharding](../sharding/): partitions data across stores; a lookup-style index table can record which shard holds each key.
- [Denormalization](../denormalization/): copying data for read speed, which fully and partially denormalized index entries apply.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): separates read models from the write model; index tables are a simple kind of read model.
- [Change Data Capture](../change-data-capture/): a reliable way to keep index tables updated from the main table's change stream.
- [Cache-Aside](../cache-aside/): another way to speed up reads, by caching results on demand rather than maintaining an index on every write.

## References and further reading

- Microsoft, "Index Table pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/index-table>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, and Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014.
- Microsoft, "Design patterns for Azure Table storage", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/storage/tables/table-storage-design-patterns>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 6 discusses partitioning secondary indexes by document and by term. <https://dataintensive.net/>
- Amazon Web Services, "Using Global Secondary Indexes in DynamoDB", Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html>
- Microsoft, "Materialized View pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Microsoft, "Sharding pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
- Wikipedia, "Database index". <https://en.wikipedia.org/wiki/Database_index>
