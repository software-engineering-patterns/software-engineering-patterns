---
title: Lazy Load
slug: lazy-load
category: enterprise-application
kind: pattern
summary: Load an object without some of its related data, and fetch that data from the database only when the code actually asks for it.
aliases:
  - Lazy Loading
  - Deferred Loading
tags:
  - persistence
  - performance
  - object-relational-mapping
  - orm
related:
  - lazy-initialization
  - proxy
  - data-mapper
  - identity-map
  - active-record
  - foreign-key-mapping
  - lazy-evaluation
  - repository
---

# Lazy Load

## Summary

A Lazy Load is an object that does not contain all the data you need, but knows how to get it. When you load an order, its customer and its lines are not read yet; the order holds a placeholder that fetches them from the database the first time you use them. This keeps loads small when most callers need only part of the graph, at the risk of many small queries when a caller turns out to need all of it.

## Also known as

Lazy Loading, Deferred Loading. Object-relational mapping (ORM) documentation uses all three terms for the same idea.

## Intent

Avoid reading data from the database until it is needed, so that loading one object does not drag in its entire graph of related objects.

## Problem

An `Order` refers to a `Customer`, a list of `OrderLine` objects, a shipping `Address`, and a payment record. A `Customer` refers to all of her orders, each of which refers back to customers, lines, products, and suppliers. In a database, these are just foreign keys. In memory, they are object references, and if you load every referenced object eagerly, asking for one order can pull in a large slice of the database.

Most of the time you do not need it. The "change shipping address" screen needs the order and its address. The fraud check needs the order and its customer. The packing slip needs the lines. Loading everything for every use case wastes memory, database time, and network bandwidth. Writing a separate finder for every combination ("order with customer", "order with lines", "order with customer and lines") spreads loading decisions across the codebase and still guesses wrong.

You want an order to be loadable cheaply, with its related data arriving only if and when the code touches it.

## Context and forces

- **Object graphs are connected; useful subgraphs are small.** Following every reference eagerly loads far more than any single use case needs.
- **Callers do not know in advance what they will touch.** Generic code (serializers, templates, domain methods) may or may not follow a reference.
- **Every deferred load is a round trip.** One small query is cheap; hundreds in a loop are not. This is the "N+1 query problem": one query for a list plus one for each item.
- **Transparency competes with predictability.** Loading that is invisible to the caller is convenient and makes performance hard to reason about.
- **Sessions end.** A deferred load needs a live connection or session; accessing it after the session closes fails.
- **In JavaScript and TypeScript, I/O is asynchronous.** A plain property access cannot block for a query, so the laziness must surface as a `Promise` somewhere.

## Solution

Instead of a fully loaded related object, put a stand-in in the field. The stand-in knows how to load the real data (usually a mapper and a foreign key) and does so on first access, then keeps the result. Martin Fowler describes four ways to build the stand-in:

- **Lazy initialization**: the field starts empty and the getter checks for empty, then loads. Simple, and it puts persistence code into the domain object. This is the general technique in [Lazy Initialization](../lazy-initialization/) applied to database access.
- **Virtual proxy**: an object with the same interface as the real one that loads the real object when any method is called. This is a [Proxy](../proxy/). It keeps the domain clean, but the proxy is not the real object, which confuses identity checks and type tests.
- **Value holder**: a small wrapper whose `get` method loads and returns the value. The domain object knows it holds something lazy, which is explicit and not transparent.
- **Ghost**: the real object, created with only its id, which loads the rest of its own fields when any of them is first read. Identity is preserved; every accessor needs a guard.

The participants are:

- **Owner**: the object with the lazy field, such as `Order`.
- **Placeholder**: the proxy, value holder, or ghost that stands in for the related data.
- **Loader**: the mapper or query that fetches the data, captured when the owner is loaded.
- **Session or connection**: must still be available when the load happens.

Lazy Load differs from its neighbors in scope. [Lazy Initialization](../lazy-initialization/) is any deferred creation of an expensive value; Lazy Load is that idea specialized for object-relational mapping, where the expensive thing is a database read and the hard parts are identity, sessions, and round trips. [Lazy Evaluation](../lazy-evaluation/) is a language-level evaluation strategy for expressions. [Proxy](../proxy/) is the structural pattern behind one of the four implementations.

## Structure

```mermaid
sequenceDiagram
    participant C as Caller
    participant O as Order
    participant H as Value holder
    participant L as Customer loader
    participant D as Database
    C->>O: findRecent()
    Note over O,H: Order built with customer = holder(customerId)
    C->>H: order.customer.load()
    alt not loaded yet
        H->>L: load(customerId)
        L->>D: SELECT ... WHERE id = ANY(ids)
        D-->>L: rows
        L-->>H: Customer
    end
    H-->>C: Customer (cached for later calls)
```

The mapper builds each order with a value holder for its customer instead of the customer itself. The first call to `load` asks the loader for the customer; the loader collects all ids requested in the same tick and fetches them in one query. Later calls return the cached customer without touching the database.

## Example

TypeScript cannot hide a database call behind a synchronous property, so the honest form is a value holder that returns a promise. It caches the in-flight promise, so concurrent callers share one load, and forgets a failed load so it can be retried.

```typescript
export class Lazy<T> {
  private pending: Promise<T> | undefined;
  private value: { readonly current: T } | undefined;

  constructor(private readonly loader: () => Promise<T>) {}

  static of<T>(value: T): Lazy<T> {
    const lazy = new Lazy(() => Promise.resolve(value));
    lazy.value = { current: value };
    return lazy;
  }

  get isLoaded(): boolean {
    return this.value !== undefined;
  }

  load(): Promise<T> {
    if (this.value) return Promise.resolve(this.value.current);
    this.pending ??= this.loader().then(
      (current) => {
        this.value = { current };
        return current;
      },
      (error: unknown) => {
        this.pending = undefined; // allow a retry
        throw error;
      },
    );
    return this.pending;
  }
}
```

A naive loader runs one query per order. A batching loader collects every key requested during the same turn of the event loop and fetches them together, which turns N+1 queries into 2.

```typescript
export class BatchLoader<K, V> {
  private queue = new Map<K, Array<{ resolve: (v: V | undefined) => void; reject: (e: unknown) => void }>>();

  constructor(private readonly fetchMany: (keys: K[]) => Promise<Map<K, V>>) {}

  load(key: K): Promise<V | undefined> {
    return new Promise((resolve, reject) => {
      if (this.queue.size === 0) queueMicrotask(() => void this.flush());
      const waiters = this.queue.get(key) ?? [];
      waiters.push({ resolve, reject });
      this.queue.set(key, waiters);
    });
  }

  private async flush(): Promise<void> {
    const batch = this.queue;
    this.queue = new Map();
    try {
      const found = await this.fetchMany([...batch.keys()]);
      for (const [key, waiters] of batch) waiters.forEach((w) => w.resolve(found.get(key)));
    } catch (error) {
      for (const waiters of batch.values()) waiters.forEach((w) => w.reject(error));
    }
  }
}
```

The domain and the mapper that wires the placeholders:

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly riskScore: number) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly totalCents: number,
    readonly placedAt: Date,
    readonly customer: Lazy<Customer>,
  ) {}
}

export class OrderMapper {
  private readonly customers: BatchLoader<string, Customer>;

  constructor(private readonly db: Database) {
    this.customers = new BatchLoader(async (ids) => {
      const rows = await db.query<{ id: string; name: string; risk_score: number }>(
        "SELECT id, name, risk_score FROM customers WHERE id = ANY($1)",
        [ids],
      );
      return new Map(rows.map((r) => [r.id, new Customer(r.id, r.name, r.risk_score)]));
    });
  }

  async findPlacedSince(since: Date): Promise<Order[]> {
    const rows = await this.db.query<{ id: string; total_cents: number; placed_at: Date; customer_id: string }>(
      "SELECT id, total_cents, placed_at, customer_id FROM orders WHERE placed_at >= $1 ORDER BY placed_at",
      [since],
    );
    return rows.map(
      (r) =>
        new Order(r.id, r.total_cents, r.placed_at, new Lazy(async () => {
          const customer = await this.customers.load(r.customer_id);
          if (!customer) throw new Error(`Customer ${r.customer_id} missing for order ${r.id}`);
          return customer;
        })),
    );
  }
}
```

A fraud report that needs customers for high-value orders only. Small orders never load their customer, and the large ones share one batched query:

```typescript
async function flagRiskyOrders(mapper: OrderMapper, since: Date): Promise<string[]> {
  const orders = await mapper.findPlacedSince(since); // 1 query
  const large = orders.filter((o) => o.totalCents >= 100_000);
  const customers = await Promise.all(large.map((o) => o.customer.load())); // 1 batched query
  return large.filter((_, i) => customers[i].riskScore > 70).map((o) => o.id);
}
```

Had the loop awaited `o.customer.load()` one order at a time, each call would flush separately and the N+1 problem would return. Batching only helps when requests are issued together.

## When to use

- Related data is large or expensive to load and many use cases do not need it: order history, attachments, audit trails, large text columns.
- Object graphs are deeply connected and eager loading would pull in far more than any single operation touches.
- Which associations are needed depends on runtime decisions, such as a rule that inspects the customer only for large orders.
- You can batch deferred loads, or the number of objects per operation is small enough that per-object queries are acceptable.

## When to not use

- You know the caller will need the related data, for example a list screen that shows each order's customer name. Load it eagerly with a join or a batched query up front.
- Inside loops over many objects without batching. That is the textbook N+1 problem.
- When objects outlive their session, such as when they are serialized into an API response after the connection is closed. Deferred loads then fail or, worse, open new connections at unpredictable times.
- Across a network boundary where each load is a remote call. The latency multiplies; fetch what you need in one request (see [Data Transfer Object](../data-transfer-object/)).
- When predictable, reviewable SQL matters more than convenience, for example in performance-critical read paths.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Loads only what a use case actually touches | Easy to cause N+1 queries without noticing |
| Keeps finders simple; no combinatorial "with X and Y" methods | Database access hides behind innocent-looking field access |
| Lower memory use for large, connected graphs | Loads can fail late, after the session or connection is gone |
| Lets runtime decisions drive what is loaded | Proxies and ghosts complicate identity, equality, and type checks |
| Can be combined with batching to stay efficient | Performance depends on access patterns that are hard to see in code review |

The central tension is between loading too much and querying too often. Eager loading makes performance predictable and wastes work when data goes unused; lazy loading saves that work and turns a single join into dozens of round trips when data is used after all. There is no universally right default. The practical answer is to make the choice per use case: lazy by default for rarely used or large associations, eager (or batched) for the specific queries that you know will traverse them, and monitoring that counts queries per request so that a regression shows up before users feel it.

## Implementation notes

- **Count queries in tests.** A test that asserts "this endpoint runs at most 3 queries" catches N+1 regressions early.
- **Go through the identity map.** A lazily loaded customer must be resolved through the [Identity Map](../identity-map/), or two orders for one customer get two customer objects.
- **Prefer explicit placeholders in TypeScript.** Value holders returning promises make the cost visible. Transparent proxies built with JavaScript's `Proxy` object cannot make a synchronous property access wait for I/O.
- **Cache in-flight promises, not just results.** Otherwise two concurrent callers trigger two loads.
- **Handle closed sessions deliberately.** Either load what a response needs before closing the session, or fail loudly; avoid silently opening new connections.
- **Know your ORM's defaults.** Some ORMs make many-to-one associations eager and collections lazy by default; others require you to opt in to lazy loading. Read the defaults before tuning.
- **Avoid lazy loading inside serializers.** Converting an entity to JSON touches every property and can trigger a cascade of queries.

## Known uses

- Hibernate and JPA support lazy associations through generated proxies and lazy collection wrappers, with fetch strategies configurable per association and per query.
- Entity Framework Core supports lazy loading through proxies or an injected lazy loader service; it is opt-in and documented together with eager and explicit loading.
- SQLAlchemy offers several "relationship loading techniques", with lazy select loading as the default and options such as `selectinload` and `joinedload` for eager loading.
- Ruby on Rails' Active Record loads associations lazily and provides `includes`, `preload`, and `eager_load` to avoid N+1 queries.
- The DataLoader library, widely used with GraphQL servers, batches and caches deferred loads in the way the example above shows.

## Related patterns

- [Lazy Initialization](../lazy-initialization/): the general technique of deferring creation; Lazy Load applies it to persistence.
- [Proxy](../proxy/): the virtual proxy is one of the four ways to implement a lazy load.
- [Lazy Evaluation](../lazy-evaluation/): the language-level cousin that defers evaluating expressions.
- [Identity Map](../identity-map/): lazily loaded objects must be resolved through it to preserve identity.
- [Data Mapper](../data-mapper/): usually the component that installs placeholders when it builds objects.
- [Foreign Key Mapping](../foreign-key-mapping/): the foreign key a placeholder holds is what it uses to load the related object.
- [Active Record](../active-record/): frameworks built on it usually load associations lazily, which is where N+1 queries are most common.
- [Repository](../repository/): a good place to offer explicit eager-loading options per use case.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 11 defines Lazy Load and its four variants: lazy initialization, virtual proxy, value holder, and ghost. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Lazy Load", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Proxy pattern, including the virtual proxy.
- Microsoft, "Lazy Loading of Related Data", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/querying/related-data/lazy>
- Microsoft, "Efficient Querying", Entity Framework Core documentation, on avoiding unnecessary round trips. <https://learn.microsoft.com/en-us/ef/core/performance/efficient-querying>
- SQLAlchemy documentation, "Relationship Loading Techniques". <https://docs.sqlalchemy.org/en/20/orm/queryguide/relationships.html>
- Ruby on Rails Guides, "Active Record Query Interface", section on eager loading associations. <https://guides.rubyonrails.org/active_record_querying.html>
- DataLoader, source repository and documentation, GitHub. <https://github.com/graphql/dataloader>
- Wikipedia, "Lazy loading". <https://en.wikipedia.org/wiki/Lazy_loading>
