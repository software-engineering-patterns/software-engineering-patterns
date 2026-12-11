---
title: N+1 Query Problem
slug: n-1-query-problem
category: anti-patterns
kind: anti-pattern
summary: Code loads a list with one query and then runs one more query per item to load related data, so a page that should cost one or two database round trips costs hundreds.
aliases:
  - N+1 Selects
  - SELECT N+1
  - N+1 Problem
tags:
  - performance
  - databases
  - orm
  - data-access
related:
  - chatty-i-o
  - extraneous-fetching
  - lazy-load
  - busy-database
  - data-mapper
  - active-record
  - identity-map
  - batch-request
---

# N+1 Query Problem

## Summary

The N+1 query problem happens when you fetch a list of N parent records with one query, then loop over them and issue a separate query for each one to load related data. One query becomes N+1, and every one of those queries pays a full network [round trip](https://en.wikipedia.org/wiki/Round-trip_delay) plus parsing and planning on the database. It is the most common performance bug in applications that use an [object-relational mapping](https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping) (ORM) library, because lazy loading makes the extra queries invisible in the code.

## Also known as

N+1 selects, SELECT N+1, or simply "the N+1". Some people write it "1+N", which better reflects the order: one query for the list, then N for the details. It is the database-specific and most frequent form of [Chatty I/O](../chatty-i-o/).

## Symptoms

- **Query counts that scale with page size.** A page showing 20 orders runs 21 queries; with 200 orders it runs 201. Response time grows linearly with the number of rows shown.
- **Repeated, near-identical statements in the log.** `SELECT * FROM customers WHERE id = $1` appears hundreds of times per request with different parameters.
- **Fast in development, slow in production.** Local databases with ten rows and sub-millisecond latency hide the cost. Production data and a database in another availability zone expose it.
- **Every individual query is fast.** Slow-query logs show nothing, because each query takes a millisecond. The time is in the count, not in any one statement.
- **Application performance monitoring (APM) traces shaped like a comb.** A trace view shows one span followed by a long row of tiny, identical database spans.
- **Templates or serializers that trigger queries.** Data access happens while rendering a view or serializing JSON, because a property access like `order.customer.name` is lazily loaded.

## Causes

- **Lazy loading by default.** Many ORMs implement [Lazy Load](../lazy-load/): related objects load on first access. This keeps simple code simple and hides the query inside a property getter. Code that looks like a loop over memory is a loop over the network.
- **Object-at-a-time thinking.** Relational databases work best on sets. Code that processes one object at a time, a symptom of the [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch), turns a set operation into a loop.
- **Layered code that hides data access.** A repository method `findCustomer(id)` is perfectly reasonable alone. Called from inside a loop three layers up, it becomes N queries, and nobody at the call site sees it.
- **GraphQL and nested serializers.** A resolver per field naturally resolves `order.customer` once per order unless something batches the calls.
- **Small test data.** With five rows in the fixture, the problem costs five milliseconds and nobody notices.
- **Features added over time.** A list page first showed order numbers. Later someone added the customer name, then the item count, then the shipping status; each addition was a new property access and a new query per row.

## Consequences

- **Latency proportional to N.** With 1 ms of network round trip and 0.5 ms of query time, 200 rows cost about 300 ms of pure overhead before any real work.
- **Database load.** Each query consumes a connection, parsing, planning, and locking work. Hundreds of tiny queries per request can saturate a database that would handle a few larger queries easily, and can exhaust a [Connection Pool](../connection-pool/).
- **Unpredictable performance.** Response time depends on how many rows a user happens to have. The customer with 2,000 orders times out while everyone else is fine.
- **Hidden cost growth.** As features add relations to the page, N+1 becomes 2N+1 or 3N+1.
- **Misleading diagnostics.** Because no single query is slow, teams add indexes or caches that do not help, or blame the database server.

## Example

An order history endpoint returns recent orders with the customer name and the number of line items. The code uses a small data-access layer over a PostgreSQL client.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

interface OrderRow { id: string; customer_id: string; placed_at: Date; total_cents: number }
interface CustomerRow { id: string; name: string }

export interface OrderSummary {
  id: string;
  placedAt: Date;
  totalCents: number;
  customerName: string;
  itemCount: number;
}

export class OrderHistory {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    // 1 query
    const orders = await this.db.query<OrderRow>(
      "SELECT id, customer_id, placed_at, total_cents FROM orders ORDER BY placed_at DESC LIMIT $1",
      [limit],
    );

    const result: OrderSummary[] = [];
    for (const order of orders) {
      // +N queries
      const [customer] = await this.db.query<CustomerRow>(
        "SELECT id, name FROM customers WHERE id = $1",
        [order.customer_id],
      );
      // +N more queries
      const [{ count }] = await this.db.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM order_items WHERE order_id = $1",
        [order.id],
      );
      result.push({
        id: order.id,
        placedAt: order.placed_at,
        totalCents: order.total_cents,
        customerName: customer?.name ?? "(deleted customer)",
        itemCount: count,
      });
    }
    return result;
  }
}

// Usage: 100 orders means 201 sequential round trips.
// const summaries = await new OrderHistory(db).recent(100);
```

With an ORM the same problem is shorter and harder to see. `orders.map(o => ({ name: o.customer.name, items: o.items.length }))` looks like pure computation, but each `o.customer` and `o.items` access fires a query if those relations are lazy.

Wrapping the loop body in `Promise.all` would not fix it. The queries would run concurrently, so latency drops, but the database still parses and executes 2N+1 statements, and 200 concurrent queries from one request can starve the connection pool for everybody else.

## Refactored solution

Ask the database for the whole set at once. There are three standard shapes, and which one fits depends on the data.

**Join and aggregate in one query** when you need a fixed, small set of columns from the related tables:

```typescript
export class OrderHistoryJoined {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    const rows = await this.db.query<{
      id: string; placed_at: Date; total_cents: number; customer_name: string | null; item_count: number;
    }>(
      `SELECT o.id, o.placed_at, o.total_cents, c.name AS customer_name,
              (SELECT count(*)::int FROM order_items i WHERE i.order_id = o.id) AS item_count
         FROM orders o
         LEFT JOIN customers c ON c.id = o.customer_id
        ORDER BY o.placed_at DESC
        LIMIT $1`,
      [limit],
    );
    return rows.map((r) => ({
      id: r.id,
      placedAt: r.placed_at,
      totalCents: r.total_cents,
      customerName: r.customer_name ?? "(deleted customer)",
      itemCount: r.item_count,
    }));
  }
}
```

**Batch load by key** (the "1 + 1" approach) when the related data is wide, reused, or comes from a different store. Load the parents, collect the distinct foreign keys, and fetch all related rows with one `IN` or `= ANY` query:

```typescript
export class OrderHistoryBatched {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    const orders = await this.db.query<OrderRow>(
      "SELECT id, customer_id, placed_at, total_cents FROM orders ORDER BY placed_at DESC LIMIT $1",
      [limit],
    );
    if (orders.length === 0) return [];

    const customerIds = [...new Set(orders.map((o) => o.customer_id))];
    const orderIds = orders.map((o) => o.id);

    const [customers, counts] = await Promise.all([
      this.db.query<CustomerRow>("SELECT id, name FROM customers WHERE id = ANY($1)", [customerIds]),
      this.db.query<{ order_id: string; count: number }>(
        "SELECT order_id, count(*)::int AS count FROM order_items WHERE order_id = ANY($1) GROUP BY order_id",
        [orderIds],
      ),
    ]);

    const nameById = new Map(customers.map((c) => [c.id, c.name]));
    const countByOrder = new Map(counts.map((c) => [c.order_id, c.count]));

    return orders.map((o) => ({
      id: o.id,
      placedAt: o.placed_at,
      totalCents: o.total_cents,
      customerName: nameById.get(o.customer_id) ?? "(deleted customer)",
      itemCount: countByOrder.get(o.id) ?? 0,
    }));
  }
}
```

Three queries, regardless of N. Note the `?? 0`: orders with no items do not appear in a `GROUP BY` result, a detail that is easy to miss.

**Batch automatically at the call site** when the loop is spread across code you cannot restructure, such as GraphQL resolvers. A small loader collects keys requested in the same tick and issues one query, the approach popularized by Facebook's DataLoader library:

```typescript
export class BatchLoader<K, V> {
  private pending = new Map<K, Array<(v: V | undefined) => void>>();
  private scheduled = false;

  constructor(private readonly loadMany: (keys: K[]) => Promise<Map<K, V>>) {}

  load(key: K): Promise<V | undefined> {
    return new Promise((resolve) => {
      const waiters = this.pending.get(key) ?? [];
      waiters.push(resolve);
      this.pending.set(key, waiters);
      if (!this.scheduled) {
        this.scheduled = true;
        queueMicrotask(() => void this.flush());
      }
    });
  }

  private async flush(): Promise<void> {
    const batch = this.pending;
    this.pending = new Map();
    this.scheduled = false;
    const values = await this.loadMany([...batch.keys()]);
    for (const [key, waiters] of batch) waiters.forEach((resolve) => resolve(values.get(key)));
  }
}

// Usage, one loader per request so results are not shared across users:
// const customers = new BatchLoader<string, CustomerRow>(async (ids) =>
//   new Map((await db.query<CustomerRow>("SELECT id, name FROM customers WHERE id = ANY($1)", [ids]))
//     .map((c) => [c.id, c])));
// await Promise.all(orders.map((o) => customers.load(o.customer_id)));  // one query
```

A production loader also needs error propagation to every waiter and a maximum batch size; use a maintained library rather than this sketch.

In ORMs, the fix is usually a one-word change that tells the library to eager load: `includes` or `preload` in Rails Active Record, `Include` in Entity Framework Core, `select_related` and `prefetch_related` in Django, `JOIN FETCH` or entity graphs in Hibernate, and `include` in Prisma. These generate either a join or the batched `IN` query shown above.

**Make it stay fixed.** Add a test that counts queries for a list endpoint with, say, 50 rows and asserts a small constant. Tools such as the Bullet gem for Rails and strict-loading modes in some ORMs raise an error when a lazy association is loaded in a loop.

## When to use

There are narrow cases where per-item queries are a reasonable choice:

- **N is small and bounded.** Loading the three addresses on a user's profile with three primary-key lookups is simpler than a batched query, and costs almost nothing.
- **Most items do not need the relation.** If you show 100 orders but only expand details for the one a user clicks, lazy loading the details on demand is the right trade.
- **A cache absorbs the lookups.** Per-item reads against an in-process [Identity Map](../identity-map/) or a [Cache-Aside](../cache-aside/) cache with a high hit rate may cost microseconds. Check the hit rate under real traffic before relying on it.
- **Latency is negligible and the code is a one-off.** A nightly script against an embedded database such as SQLite, where a "query" is a function call, does not pay network round trips.

## When to not use

- **Any list or report whose length depends on user data.** If N can grow, the cost grows with it.
- **Request paths with latency targets.** Interactive pages and APIs should have a bounded number of queries per request.
- **When the database is remote.** Every network hop multiplies the per-query cost; cloud databases in another zone make it worse.
- **Inside GraphQL resolvers or serializers.** Nested resolution produces N+1 by default; batch there from the start.
- **When the fix would be a join that returns too much.** Then use the batched `IN` form instead of a wide join, so you avoid both N+1 and [Extraneous Fetching](../extraneous-fetching/).

## Related patterns

- [Chatty I/O](../chatty-i-o/): the general anti-pattern of many small I/O requests; N+1 is its most common database form.
- [Extraneous Fetching](../extraneous-fetching/): the opposite mistake; over-eager joins that fetch whole object graphs to avoid N+1 can land here.
- [Lazy Load](../lazy-load/): the ORM pattern whose default behavior usually causes N+1.
- [Busy Database](../busy-database/): fixing N+1 with ever larger SQL is fine for set operations, but pushing presentation work into the database is a different problem.
- [Data Mapper](../data-mapper/) and [Active Record](../active-record/): the ORM styles where eager-loading options live.
- [Identity Map](../identity-map/): avoids loading the same row twice within a unit of work, which softens but does not remove N+1.
- [Batch Request](../batch-request/): the API-level equivalent of batching queries by key.

## References and further reading

- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022. A catalog of common SQL mistakes and how to restructure queries around sets. <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Ruby on Rails Guides, "Active Record Query Interface", section on eager loading associations and the N+1 queries problem. <https://guides.rubyonrails.org/active_record_querying.html>
- Microsoft, "Load related data" in the Entity Framework Core documentation, covering eager, explicit, and lazy loading. <https://learn.microsoft.com/en-us/ef/core/querying/related-data/>
- Django documentation, "QuerySet API reference", `select_related` and `prefetch_related`. <https://docs.djangoproject.com/en/stable/ref/models/querysets/#prefetch-related>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Defines Lazy Load and discusses the cost of loading object graphs. <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Markus Winand, "Nested Loops Join and the N+1 Problem", *Use The Index, Luke!*. <https://use-the-index-luke.com/sql/join/nested-loops-join-n1-problem>
- GraphQL DataLoader, the reference batching and caching library for GraphQL servers. <https://github.com/graphql/dataloader>
- Vlad Mihalcea, *High-Performance Java Persistence*, 2016. Detailed coverage of fetching strategies and N+1 detection in JPA and Hibernate.
- Microsoft, "Chatty I/O antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
