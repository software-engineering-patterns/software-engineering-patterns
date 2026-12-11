---
title: Denormalization
slug: denormalization
category: data
kind: pattern
summary: Deliberately store redundant copies or precomputed aggregates of data so that important reads avoid expensive joins and calculations.
aliases:
  - Denormalized schema
tags:
  - data-modeling
  - performance
  - databases
  - read-optimization
related:
  - materialized-view
  - index-table
  - single-table-design
  - star-schema
  - command-query-responsibility-segregation
  - change-data-capture
  - read-through-cache
  - busy-database
---

# Denormalization

## Summary

Denormalization adds redundancy to a schema on purpose: copying a column into another table, storing a precomputed total, or embedding related records inside a document. Reads that matter get cheaper because they no longer join or aggregate at query time. In exchange, every write must keep the copies in step, and a bug or partial failure can leave them disagreeing.

## Also known as

Denormalized schema. In document and wide-column databases the same idea is usually called embedding or query-first modeling, and in analytics it is built into dimensional models such as the star schema.

## Intent

Shape stored data around the reads that need to be fast, by trading extra storage and more complex writes for fewer joins, fewer round-trips, and cheaper aggregates, while keeping one clearly identified source of truth for every redundant value.

## Problem

An online store keeps orders in a well [normalized](https://en.wikipedia.org/wiki/Database_normalization) relational schema: `customers`, `orders`, `order_lines`, `products`, `shipments`. Each fact lives in exactly one place. That is great for correctness, and it was fine at launch.

Two years later, the "My orders" page is the most visited page after the home page. It shows each order with the customer's display name, the number of items, the order total, and the latest shipment status. Producing one page of 20 orders requires joining five tables, summing line amounts, and picking the most recent shipment per order with a window function. At peak, that query runs thousands of times per second and takes 80 ms at the 99th percentile. The admin dashboard does the same aggregation for "orders over $500 this week", scanning millions of lines.

Indexes help, then stop helping: the cost is in the aggregation and the joins, not in finding rows. A cache in front of the page helps for repeat visits and does nothing for the first view after an order changes, which is exactly when customers look. The schema is optimized for writing facts once; the workload is dominated by reading the same combinations of facts over and over.

## Context and forces

- **Reads and writes have very different shapes.** A handful of writes per order, hundreds of reads.
- **Joins and aggregates cost real time at scale**, and the cost grows with data volume.
- **Correctness depends on copies agreeing.** If `orders.total_cents` disagrees with the sum of its lines, customers see wrong totals.
- **Some redundancy is actually history.** The price on an order line should not change when the product price changes later; that copy is a snapshot, not a cache.
- **Some stores cannot join at all.** Many key-value, document, and wide-column databases make denormalization the default rather than an optimization.
- **Every copy needs an owner.** Without a clear source of truth and an update path, redundant data drifts.

## Solution

Identify the reads that matter, and store the data those reads need in the shape they need it, even if that duplicates data held elsewhere. Then make the write path, inside the same transaction where possible, responsible for keeping the duplicates correct.

Common forms of denormalization:

- **Copied attributes.** Store `customer_display_name` on `orders` so the order list does not join `customers`.
- **Precomputed aggregates.** Store `item_count` and `total_cents` on `orders`, maintained as lines change.
- **Latest-state columns.** Store `latest_shipment_status` on `orders` instead of finding the newest shipment at read time.
- **Embedding.** In a document store, put order lines inside the order document.
- **Pre-joined tables.** Flatten dimensions into fact tables for analytics, as a [Star Schema](../star-schema/) does in a disciplined way.

The participants are:

- **Source of truth**: the normalized table or column that owns each fact.
- **Redundant copy**: the denormalized column, aggregate, or embedded record.
- **Maintenance path**: the code, trigger, or pipeline that updates copies when the source changes.
- **Reconciler**: a periodic check that detects and repairs drift.

Be precise about what you are doing, because several catalog entries sit nearby. A [Materialized View](../materialized-view/) is denormalized data kept in a separate structure that the database or a pipeline maintains for you, and it can be rebuilt from the source at any time. An [Index Table](../index-table/) duplicates data to support a different lookup key. [Single-Table Design](../single-table-design/) is an extreme, NoSQL-specific denormalization strategy. Denormalization, in this entry, is the general technique of putting redundancy into your primary schema and maintaining it yourself.

## Structure

```mermaid
flowchart LR
    W[Write: add order line] --> TX{{Single transaction}}
    TX --> L[(order_lines: source of truth)]
    TX --> O[(orders: item_count, total_cents copies)]
    R[Read: My orders page] --> O
    REC[Nightly reconciler] -. compares .-> L
    REC -. repairs .-> O
```

The write path updates the source of truth and the redundant columns together. The hot read touches only the `orders` table. A reconciler independently recomputes the aggregates from the source and repairs any row that has drifted, which turns silent corruption into a metric.

## Example

This repository maintains three kinds of redundancy on `orders`: aggregates from lines, the latest shipment status, and the customer's display name. Every change happens inside a transaction together with the source row.

```typescript
interface Tx {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  execute(sql: string, params: unknown[]): Promise<number>; // returns affected row count
}

interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

export interface OrderSummary {
  orderId: string;
  placedAt: string;
  customerDisplayName: string;
  itemCount: number;
  totalCents: number;
  latestShipmentStatus: "pending" | "shipped" | "delivered" | "returned";
}

export class OrderRepository {
  constructor(private readonly db: Database) {}

  // Hot read: one table, one index, no joins or aggregates.
  listForCustomer(customerId: string, limit = 20): Promise<OrderSummary[]> {
    return this.db.query<OrderSummary>(
      `SELECT id AS "orderId", placed_at AS "placedAt",
              customer_display_name AS "customerDisplayName",
              item_count AS "itemCount", total_cents AS "totalCents",
              latest_shipment_status AS "latestShipmentStatus"
         FROM orders WHERE customer_id = $1
        ORDER BY placed_at DESC LIMIT $2`,
      [customerId, limit],
    );
  }

  addLine(orderId: string, sku: string, quantity: number, unitPriceCents: number): Promise<void> {
    return this.db.transaction(async (tx) => {
      // unit_price_cents is a snapshot of the price at purchase time, not a cache of products.price.
      await tx.execute(
        `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)`,
        [orderId, sku, quantity, unitPriceCents],
      );
      const updated = await tx.execute(
        `UPDATE orders
            SET item_count = item_count + $2,
                total_cents = total_cents + $3
          WHERE id = $1 AND status = 'open'`,
        [orderId, quantity, quantity * unitPriceCents],
      );
      if (updated !== 1) throw new Error(`Order ${orderId} is not open`);
    });
  }

  recordShipmentEvent(orderId: string, status: OrderSummary["latestShipmentStatus"], at: Date): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        `INSERT INTO shipment_events (order_id, status, occurred_at) VALUES ($1, $2, $3)`,
        [orderId, status, at],
      );
      // Only move forward in time, so late-arriving events cannot regress the copy.
      await tx.execute(
        `UPDATE orders SET latest_shipment_status = $2, latest_shipment_at = $3
          WHERE id = $1 AND (latest_shipment_at IS NULL OR latest_shipment_at < $3)`,
        [orderId, status, at],
      );
    });
  }

  renameCustomer(customerId: string, displayName: string): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx.execute(`UPDATE customers SET display_name = $2 WHERE id = $1`, [customerId, displayName]);
      await tx.execute(`UPDATE orders SET customer_display_name = $2 WHERE customer_id = $1`, [customerId, displayName]);
    });
  }
}
```

The reconciler recomputes aggregates from the source of truth and fixes drift. Run it nightly, and alert when it finds anything, because drift means a write path is broken.

```typescript
export async function reconcileOrderTotals(db: Database, since: Date): Promise<number> {
  const drifted = await db.query<{ id: string }>(
    `SELECT o.id
       FROM orders o
       LEFT JOIN (SELECT order_id, SUM(quantity) AS qty, SUM(quantity * unit_price_cents) AS total
                    FROM order_lines GROUP BY order_id) l ON l.order_id = o.id
      WHERE o.placed_at >= $1
        AND (o.item_count <> COALESCE(l.qty, 0) OR o.total_cents <> COALESCE(l.total, 0))`,
    [since],
  );
  for (const { id } of drifted) {
    await db.transaction((tx) =>
      tx.execute(
        `UPDATE orders o
            SET item_count = COALESCE((SELECT SUM(quantity) FROM order_lines WHERE order_id = o.id), 0),
                total_cents = COALESCE((SELECT SUM(quantity * unit_price_cents) FROM order_lines WHERE order_id = o.id), 0)
          WHERE o.id = $1`,
        [id],
      ),
    );
  }
  return drifted.length; // export as a metric; anything above zero deserves a look
}
```

Notice the three different flavors. `unit_price_cents` is not really denormalization: it records a historical fact and should never be updated. `total_cents` is a derived aggregate that must always equal the lines. `customer_display_name` is a copied attribute, and `renameCustomer` shows its cost: a rename rewrites every order the customer ever placed. For a customer with 3,000 orders that is acceptable; for a value shared by millions of rows it would not be, and you should keep the join or move the copy to an asynchronous path.

## When to use

- A small number of read paths dominate the workload, and profiling shows joins or aggregates as the cost.
- The copied data changes rarely relative to how often it is read, such as display names, category labels, or totals on closed orders.
- Your database cannot join across the data you need (key-value, document, or wide-column stores), so you model around access patterns from the start.
- You are building analytics or reporting tables where read speed and simplicity of queries matter more than write efficiency.
- You can keep the source and its copies in one transaction, or you can tolerate a short lag and have a reliable propagation path.

## When to not use

- You have not measured a read problem. Normalized schemas with good indexes go a very long way; start there.
- The copied value changes often and is copied into many rows, so each change fans out into an expensive update.
- Correctness requirements are strict and you cannot update source and copies atomically or reconcile them reliably.
- A [Materialized View](../materialized-view/) or a [Read-Through Cache](../read-through-cache/) would give the same read speed without changing the primary schema.
- Many teams or services write to the same tables. Each writer must know about every copy, which rarely survives contact with reality.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Hot reads avoid joins and aggregates, often by an order of magnitude | Every write path must update the copies, and it is easy to forget one |
| Queries become simpler and easier to index | Copies can drift, producing data that contradicts itself |
| Works in stores that do not support joins | Extra storage and wider rows |
| Aggregates are available at read time without scanning | Updates to widely copied values fan out across many rows |
| Snapshot columns capture history the normalized model would lose | Schema changes touch more places, and the model is harder for newcomers to understand |

The central tension is between [referential integrity](https://en.wikipedia.org/wiki/Referential_integrity) by construction and read performance by design. A normalized schema makes inconsistency impossible because each fact is stored once. A denormalized schema makes certain reads cheap by storing facts several times, and makes inconsistency possible. Denormalize narrowly, for measured hot paths, keep each copy's source of truth obvious, update copies in the same transaction where you can, and reconcile what you cannot.

## Implementation notes

- **Name the source of truth for every copy**, in the schema comments or a design document. If two columns can both be "the" value, you will get two answers.
- **Prefer same-transaction maintenance.** It is the only way to keep copies exactly correct. Database triggers can do it, at the cost of hiding logic from application developers.
- **Use asynchronous propagation for wide fan-outs.** For copies across services or large row counts, propagate with [Change Data Capture](../change-data-capture/) or domain events and accept a short lag.
- **Separate snapshots from caches.** A price paid or an address shipped to should be frozen; a display name probably should follow the source. Write down which is which.
- **Guard against out-of-order updates** with timestamps or versions, as `recordShipmentEvent` does.
- **Reconcile and alert.** A scheduled job that recomputes copies from the source is cheap insurance and catches bugs that tests miss.
- **Test the write paths, not only the reads.** For each operation that touches the source, assert that the copies match afterward.

## Known uses

- Dimensional data warehouses denormalize descriptive attributes into dimension tables, following Ralph Kimball's approach, so analytical queries need few joins.
- Apache Cassandra's data modeling guidance is query-driven: you design one table per query and duplicate data across tables.
- Azure Cosmos DB and MongoDB documentation recommend embedding related data in a single document when it is read together and bounded in size.
- Amazon DynamoDB users commonly model with [Single-Table Design](../single-table-design/), storing related items together under shared partition keys.
- Many relational applications keep counter caches, such as a comment count on a post; Ruby on Rails supports this directly with its `counter_cache` option.

## Related patterns

- [Materialized View](../materialized-view/): denormalized data maintained in a separate, rebuildable structure rather than in the primary schema.
- [Index Table](../index-table/): a specific redundancy that supports lookups by a secondary key.
- [Single-Table Design](../single-table-design/): denormalization taken to its logical end in key-value and document stores.
- [Star Schema](../star-schema/): disciplined denormalization for analytics.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): separates write and read models, so the read model can be denormalized freely.
- [Change Data Capture](../change-data-capture/): propagates source changes to denormalized copies asynchronously.
- [Read-Through Cache](../read-through-cache/): an alternative that speeds reads without changing the schema.
- [Busy Database](../busy-database/): the anti-pattern that excessive query-time computation can lead to.

## References and further reading

- E. F. Codd, "A Relational Model of Data for Large Shared Data Banks", *Communications of the ACM* 13(6), 1970. The origin of normalization. <https://doi.org/10.1145/362384.362685>
- Ralph Kimball and Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3rd edition, Wiley, 2013. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 2 discusses normalization, denormalization, and document models. <https://dataintensive.net/>
- Pramod J. Sadalage and Martin Fowler, *NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*, Addison-Wesley, 2012. <https://martinfowler.com/books/nosql.html>
- Microsoft, "Data modeling in Azure Cosmos DB", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/cosmos-db/modeling-data>
- Apache Cassandra documentation, "Introduction" to data modeling. <https://cassandra.apache.org/doc/latest/cassandra/developing/data-modeling/intro.html>
- Microsoft, "Materialized View pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Wikipedia, "Denormalization". <https://en.wikipedia.org/wiki/Denormalization>
