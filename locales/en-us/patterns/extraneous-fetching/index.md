---
title: Extraneous Fetching
slug: extraneous-fetching
category: anti-patterns
kind: anti-pattern
summary: An operation retrieves more data than it needs, such as every column, every row, or a whole object graph, and then discards most of it in application code.
aliases:
  - Overfetching
  - SELECT star
tags:
  - performance
  - databases
  - api-design
  - cloud
related:
  - n-1-query-problem
  - chatty-i-o
  - busy-database
  - pagination
  - partial-response
  - lazy-load
  - data-transfer-object
  - materialized-view
---

# Extraneous Fetching

## Summary

Extraneous fetching is retrieving data an operation does not use. Code selects every column when it needs two, loads every row and filters in memory, pulls a whole table to compute a total, or calls an API that returns complete objects when the screen shows a name and a price. Each unused byte still has to be read from disk, held in memory, serialized, sent over the network, and parsed. At small scale this is invisible; as data grows it becomes one of the most common reasons a system slows down and costs more.

## Also known as

The name comes from Microsoft's performance antipatterns for cloud applications in the Azure Architecture Center. In API discussions, especially around [GraphQL](https://en.wikipedia.org/wiki/GraphQL), the same problem is called overfetching. In SQL circles people point at `SELECT *` as the usual culprit. It is the mirror image of [Chatty I/O](../chatty-i-o/): chatty code makes too many small requests, extraneous fetching makes requests that are too big.

## Symptoms

- **Large responses for small screens.** A list page that shows 20 product names transfers megabytes of JSON.
- **`SELECT *` and whole-entity loads everywhere.** Queries return all columns, including large text, JSON, or binary columns the caller never reads.
- **Filtering, sorting, or aggregation in application code.** The application fetches rows and then calls `.filter`, `.sort`, `.slice`, or `.reduce` on them, work the database could have done with an index.
- **Memory spikes on the application tier.** Processes hold tens of thousands of objects for a request that returns a handful, and garbage collection pauses grow.
- **Database I/O high relative to useful results.** Query statistics show far more rows read and returned than the endpoint emits. Covering indexes cannot be used because every column is requested.
- **Network egress costs.** Cloud bills show large data transfer between the database and application tiers or out to clients.
- **Endpoints without limits.** List APIs return every record, and response time grows with the size of the table.

## Causes

- **Convenience of whole objects.** ORMs and repositories make it easy to load full entities, and `findAll()` returns everything by default.
- **Reuse of a general-purpose endpoint.** One `GET /products` serves the admin screen, the storefront, and the mobile app, so it returns the union of what all of them need.
- **Logic in the wrong tier by habit.** Developers comfortable in the application language filter and aggregate there instead of writing the SQL.
- **Fear of [Busy Database](../busy-database/).** Teams told to "keep logic out of the database" move set-based work like `WHERE`, `GROUP BY`, and `SUM` into the application, which is a misreading of that advice.
- **Eager loading as a blanket fix for N+1.** Turning on eager loading for every association fixes the [N+1 Query Problem](../n-1-query-problem/) by loading object graphs the page does not show.
- **Unknown future needs.** "Return everything; the client might need it later" feels flexible but makes every request pay for hypothetical use.
- **Small development data.** With 100 rows, `findAll().filter(...)` is instant.

## Consequences

- **Slower responses as data grows.** Time is spent reading, transferring, deserializing, and discarding data. Response time follows table size rather than result size.
- **Wasted resources on every tier.** Database I/O and buffer cache, network bandwidth, application memory, and CPU for serialization all scale with what is fetched, not with what is used.
- **Lost database optimizations.** Filtering in the application prevents index use, and selecting all columns prevents index-only scans.
- **Higher cost.** Cloud databases, networks, and serverless functions are billed by I/O, data transferred, memory, or duration.
- **Data exposure risk.** Returning whole objects to clients can leak fields that the client should not see, such as internal notes, cost prices, or personal data, even if the user interface hides them.
- **Fragile contracts.** Clients start to depend on fields that were returned by accident, making it hard to change the schema later.

## Example

A merchandising dashboard shows the top-selling products in a category over the last 30 days, and the total revenue for that category. The service uses a repository that returns full entities.

```typescript
interface Product {
  id: string;
  name: string;
  category: string;
  description: string;      // long marketing text
  specificationsJson: string; // often tens of kilobytes
  costCents: number;        // confidential
  priceCents: number;
}

interface Sale { id: string; productId: string; quantity: number; amountCents: number; soldAt: Date }

interface Repository<T> { findAll(): Promise<T[]> }

export interface TopSeller { productId: string; name: string; revenueCents: number }

export class MerchandisingService {
  constructor(private readonly products: Repository<Product>, private readonly sales: Repository<Sale>) {}

  async categoryReport(category: string, now = new Date()): Promise<{ total: number; top: TopSeller[] }> {
    const since = new Date(now.getTime() - 30 * 86_400_000);

    const allProducts = await this.products.findAll(); // every column of every product
    const inCategory = allProducts.filter((p) => p.category === category);
    const ids = new Set(inCategory.map((p) => p.id));

    const allSales = await this.sales.findAll(); // every sale ever recorded
    const recent = allSales.filter((s) => ids.has(s.productId) && s.soldAt >= since);

    const revenue = new Map<string, number>();
    for (const s of recent) revenue.set(s.productId, (revenue.get(s.productId) ?? 0) + s.amountCents);

    const top = inCategory
      .map((p) => ({ productId: p.id, name: p.name, revenueCents: revenue.get(p.id) ?? 0 }))
      .sort((a, b) => b.revenueCents - a.revenueCents)
      .slice(0, 10);
    const total = [...revenue.values()].reduce((a, b) => a + b, 0);
    return { total, top };
  }
}
```

To show ten names and one number, this code reads every product with its descriptions and specification blobs, and every sale since the store opened. With 50,000 products and 20 million sales, the request moves gigabytes between the database and the application, holds them in memory, and then throws nearly all of it away. The `soldAt` index and the `category` index are never used.

## Refactored solution

Ask the database for exactly the result you need. Use a projection to select only the needed columns, push filters into `WHERE` clauses so indexes do the work, aggregate and rank with `GROUP BY`, `ORDER BY`, and `LIMIT`, and return a [Data Transfer Object](../data-transfer-object/) shaped for the caller.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export class MerchandisingQueries {
  constructor(private readonly db: Db) {}

  async categoryReport(category: string, now = new Date()): Promise<{ total: number; top: TopSeller[] }> {
    const since = new Date(now.getTime() - 30 * 86_400_000);

    const [top, [totals]] = await Promise.all([
      this.db.query<{ product_id: string; name: string; revenue_cents: number }>(
        `SELECT p.id AS product_id, p.name, sum(s.amount_cents)::bigint AS revenue_cents
           FROM sales s
           JOIN products p ON p.id = s.product_id
          WHERE p.category = $1 AND s.sold_at >= $2
          GROUP BY p.id, p.name
          ORDER BY revenue_cents DESC
          LIMIT 10`,
        [category, since],
      ),
      this.db.query<{ total_cents: number | null }>(
        `SELECT sum(s.amount_cents)::bigint AS total_cents
           FROM sales s
           JOIN products p ON p.id = s.product_id
          WHERE p.category = $1 AND s.sold_at >= $2`,
        [category, since],
      ),
    ]);

    return {
      total: Number(totals?.total_cents ?? 0),
      top: top.map((r) => ({ productId: r.product_id, name: r.name, revenueCents: Number(r.revenue_cents) })),
    };
  }
}

// Usage:
// const report = await new MerchandisingQueries(db).categoryReport("kitchen");
// report.top.length <= 10; only id, name, and a sum crossed the network.
```

(PostgreSQL drivers often return `bigint` as a string to avoid precision loss, hence the `Number(...)` conversions; amounts here fit safely in a JavaScript number.)

Two queries now return at most eleven rows of three columns. An index on `sales (sold_at, product_id)` or a composite index that includes `amount_cents` lets the database read only the relevant range. One behavioral difference: the original listed products with zero sales when a category had fewer than ten sellers; the `JOIN` version omits them. Decide which you want and test it, since refactors like this often change edge cases.

If the report is requested often and tolerates a few minutes of staleness, precompute it with a [Materialized View](../materialized-view/) or a scheduled rollup table, so even the aggregation is not repeated per request.

Apply the same thinking at the API boundary:

- **Return only what the client needs.** Offer field selection, as in [Partial Response](../partial-response/), JSON:API sparse fieldsets, or GraphQL queries, and set a narrow default.
- **Always bound collections.** Use [Pagination](../pagination/) with a maximum page size; never return an unbounded list.
- **Use purpose-built endpoints when one size does not fit all.** A [Backends for Frontends](../backends-for-frontends/) service lets the mobile app get a compact shape without forcing the admin screen to lose fields.
- **Load big fields lazily.** Keep large text and binary columns out of default projections, and fetch them only on detail views; [Lazy Load](../lazy-load/) is appropriate here as long as it is not used in a loop.

Be careful not to overcorrect. Pushing filtering and aggregation into the database is right; pushing formatting and heavy business processing there turns this into [Busy Database](../busy-database/). And splitting one wide query into many narrow ones can create [Chatty I/O](../chatty-i-o/). The goal is one appropriately sized request, not the smallest possible ones.

To find extraneous fetching, compare bytes or rows read with bytes or rows returned. Database statistics (rows examined versus rows sent), application performance monitoring payload sizes, and memory allocation profiles per endpoint are good starting points. Code review rules that flag `SELECT *` and `findAll()` in request paths catch many cases early.

## When to use

Fetching more than an operation needs right now is acceptable when:

- **The extra data will be used soon and fetching it later costs more.** Loading a product's full detail along with the list item may be cheaper than a second round trip when users usually open the detail, especially on high-latency mobile links.
- **The data is small and bounded.** A configuration table of 40 rows can be loaded whole and cached in memory; filtering it in code is simpler and faster than repeated queries.
- **You are populating a cache.** A [Cache-Aside](../cache-aside/) or [Read-Through Cache](../read-through-cache/) may deliberately store whole entities so many different callers can be served from one copy.
- **Offline-first clients.** A field app that must work without a connection syncs a full working set while it can.
- **Exploratory analysis.** In a notebook or one-off script, pulling a sample of whole rows to look at them is a reasonable way to learn the data.

## When to not use

- **Request paths that serve users.** Every interactive endpoint should fetch only what it returns.
- **Large or growing tables.** Anything that can reach thousands of rows must be filtered, paginated, and aggregated in the database.
- **Wide rows with large columns.** Text, JSON, and binary columns should never ride along by default.
- **Public APIs and untrusted clients.** Returning whole objects risks exposing sensitive fields and freezing accidental contracts.
- **Metered environments.** Serverless functions, cloud databases, and cross-region links bill for exactly the waste this anti-pattern creates.

## Related patterns

- [Chatty I/O](../chatty-i-o/): the opposite problem of too many small requests; good designs avoid both.
- [N+1 Query Problem](../n-1-query-problem/): blanket eager loading to fix N+1 is a common route into extraneous fetching.
- [Busy Database](../busy-database/): the counterweight; push set-based filtering and aggregation into the database, but not presentation or heavy processing.
- [Pagination](../pagination/): bounds the number of items returned per request.
- [Partial Response](../partial-response/): lets clients choose the fields they receive.
- [Data Transfer Object](../data-transfer-object/): shapes results for a specific caller rather than exposing whole entities.
- [Lazy Load](../lazy-load/): defers expensive fields until they are needed.
- [Materialized View](../materialized-view/): precomputes aggregated results so each request reads only the answer.

## References and further reading

- Microsoft, "Extraneous Fetching antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/extraneous-fetching/>
- Microsoft, "Performance antipatterns for cloud applications", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Markus Winand, *SQL Performance Explained*, self-published, 2012. Covers indexing, index-only scans, and why selecting fewer columns and rows matters. <https://sql-performance-explained.com/>
- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022. Includes discussion of implicit columns and the problems with `SELECT *`. <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Data Transfer Object and Lazy Load. <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- JSON:API specification, "Sparse Fieldsets". <https://jsonapi.org/format/#fetching-sparse-fieldsets>
- GraphQL Foundation, "Learn GraphQL". <https://graphql.org/learn/>
- Microsoft, "Web API design best practices", Azure Architecture Center, on filtering, pagination, and partial responses. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
