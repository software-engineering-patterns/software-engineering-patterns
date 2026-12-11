---
title: Repository
slug: repository
category: enterprise-application
kind: pattern
summary: Give the domain a collection-like interface for finding and storing aggregates, and hide the mapping and query code behind it.
aliases: []
tags:
  - persistence
  - domain-driven-design
  - object-relational-mapping
  - testing
related:
  - data-mapper
  - query-object
  - unit-of-work
  - aggregate
  - specification
  - table-data-gateway
  - service-layer
  - identity-map
---

# Repository

## Summary

A Repository sits between the domain model and the data mapping layer and presents stored objects as if they were an in-memory collection. Domain and application code ask it to add, find, and remove whole domain objects in the language of the domain ("orders awaiting shipment"), and it takes care of queries, mapping, and storage behind an interface the domain owns. In [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design), there is one repository per aggregate root.

## Intent

Decouple the domain model from persistence technology by giving it an interface shaped like a collection of domain objects, so that business code expresses what it needs and never how it is fetched or saved.

## Problem

Consider an order fulfillment service. The `ShipOrder` use case loads an order, checks that it is paid, marks it shipped with a tracking number, and saves it. A second use case cancels stale unpaid orders. A third shows a customer's order history.

In the first version, each use case talks to the database directly. `ShipOrder` runs `SELECT * FROM orders WHERE id = $1`, then a second query for `order_lines`, then builds an `Order` object field by field, and finally runs two `UPDATE` statements. The cancellation job does the same loading with a different `WHERE` clause, and copies the field-by-field construction, but forgets the lines. The history screen does it a third way.

Now three problems appear. The business rules in `ShipOrder` are buried in SQL and row handling, so a reviewer cannot see them at a glance. Testing the rule "you cannot ship an unpaid order" requires a database, which makes the test slow and fiddly. And when the team adds a discount table that an order needs to be complete, there are three places to fix, and one of them will be missed. What the use cases really want is "give me order 42", "give me orders unpaid since Monday", and "keep this order", in their own vocabulary, with the details of how in one place.

## Context and forces

- **Domain code should express business intent.** Persistence details obscure the rules that matter.
- **Loading an aggregate correctly is subtle.** An order without its lines, or with stale ones, is a broken object. That logic belongs in one place.
- **Tests should not need a database for business rules.** A fake store lets rule tests run in milliseconds.
- **Query logic tends to duplicate.** Similar `WHERE` clauses appear in many use cases unless they have a home.
- **Abstraction can hide cost.** A collection-like interface invites calls in loops that each hit the database.
- **Persistence technology changes.** ORMs, databases, and caching strategies change over a system's life more often than its business rules.

## Solution

Define, in the domain layer, an interface that looks like a collection of one kind of domain object: add an object, get one by identity, find those matching some criteria, and remove one. Methods speak in domain terms and return fully formed domain objects, never rows. Implement that interface in the infrastructure layer using whatever persistence mechanism you have: a [Data Mapper](../data-mapper/), an ORM, a document store, or a remote API.

Following domain-driven design, create a repository only for each aggregate root (the entry point of a cluster of objects that change together, such as an order and its lines). Code reaches the inner objects through the root, never through a separate repository, which keeps each [Aggregate](../aggregate/) consistent.

There are two flavors, and Vaughn Vernon names them well:

- **Collection-oriented**: the repository mimics a set. You `add` new objects once; changes to objects already retrieved are tracked and written automatically, typically by a [Unit of Work](../unit-of-work/).
- **Persistence-oriented**: you explicitly `save` an object after changing it. This is simpler to implement without an ORM that tracks changes, and it is what the example below does.

The participants are:

- **Repository interface**: owned by the domain, phrased in domain language, one per aggregate root.
- **Repository implementation**: in infrastructure, uses mappers, query objects, or an ORM to fulfill the interface.
- **Aggregate root**: the domain object the repository stores and returns, always complete.
- **Criteria**: named finder methods, a [Query Object](../query-object/), or a [Specification](../specification/) that describes which objects to return.
- **Client**: usually an application service in a [Service Layer](../service-layer/), which coordinates a use case using one or more repositories.

## Structure

```mermaid
classDiagram
    direction LR
    class ShipOrderService {
        +ship(orderId, trackingNumber)
    }
    class OrderRepository {
        <<interface>>
        +nextId() OrderId
        +findById(id) Order
        +findUnpaidSince(cutoff) Order[]
        +save(order)
    }
    class PostgresOrderRepository {
        -db: Sql
    }
    class InMemoryOrderRepository {
        -orders: Map
    }
    class Order {
        +ship(trackingNumber)
        +cancel(reason)
    }
    ShipOrderService --> OrderRepository
    OrderRepository <|.. PostgresOrderRepository
    OrderRepository <|.. InMemoryOrderRepository
    OrderRepository ..> Order : stores and returns
```

The application service depends only on the `OrderRepository` interface, which lives beside `Order` in the domain. In production, a `PostgresOrderRepository` loads and saves orders with their lines. In tests, an `InMemoryOrderRepository` stores orders in a `Map`. Neither the service nor `Order` can tell which one it has, which is the point. This is the [Dependency Inversion Principle](../dependency-inversion-principle/) at the persistence boundary.

## Example

The domain layer holds the aggregate and the repository interface:

```typescript
// domain/order.ts
export type OrderStatus = "pending_payment" | "paid" | "shipped" | "cancelled";

export interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class Order {
  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    private _status: OrderStatus,
    readonly placedAt: Date,
    private _trackingNumber: string | null = null,
    readonly version = 0,
  ) {}

  get status(): OrderStatus { return this._status; }
  get trackingNumber(): string | null { return this._trackingNumber; }
  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  markPaid(): void {
    if (this._status !== "pending_payment") throw new Error(`Order ${this.id} is ${this._status}`);
    this._status = "paid";
  }

  ship(trackingNumber: string): void {
    if (this._status !== "paid") throw new Error(`Order ${this.id} cannot ship while ${this._status}`);
    this._status = "shipped";
    this._trackingNumber = trackingNumber;
  }

  cancel(): void {
    if (this._status === "shipped") throw new Error(`Order ${this.id} has already shipped`);
    this._status = "cancelled";
  }
}

export class ConcurrentModificationError extends Error {}

// domain/order-repository.ts
export interface OrderRepository {
  nextId(): string;
  findById(id: string): Promise<Order | undefined>;
  findByCustomer(customerId: string): Promise<Order[]>;
  findUnpaidSince(cutoff: Date): Promise<Order[]>;
  save(order: Order): Promise<void>;
}
```

The application service is pure business coordination. It cannot tell whether orders live in PostgreSQL or a `Map`:

```typescript
// application/fulfillment.ts
export class FulfillmentService {
  constructor(private readonly orders: OrderRepository) {}

  async ship(orderId: string, trackingNumber: string): Promise<void> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    order.ship(trackingNumber);
    await this.orders.save(order);
  }

  async cancelStaleOrders(now: Date): Promise<number> {
    const cutoff = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const stale = await this.orders.findUnpaidSince(cutoff);
    for (const order of stale) {
      order.cancel();
      await this.orders.save(order);
    }
    return stale.length;
  }
}
```

The production implementation loads the whole aggregate (order plus lines) and saves it in one transaction with an optimistic version check, so two concurrent updates cannot silently overwrite each other:

```typescript
// infrastructure/postgres-order-repository.ts
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface OrderRow {
  id: string;
  customer_id: string;
  status: OrderStatus;
  placed_at: Date;
  tracking_number: string | null;
  version: number;
}
interface LineRow {
  order_id: string;
  sku: string;
  quantity: number;
  unit_price_cents: number;
}

export class PostgresOrderRepository implements OrderRepository {
  constructor(private readonly db: Sql) {}

  nextId(): string {
    return crypto.randomUUID();
  }

  async findById(id: string): Promise<Order | undefined> {
    const [order] = await this.loadWhere("id = $1", [id]);
    return order;
  }

  findByCustomer(customerId: string): Promise<Order[]> {
    return this.loadWhere("customer_id = $1 ORDER BY placed_at DESC", [customerId]);
  }

  findUnpaidSince(cutoff: Date): Promise<Order[]> {
    return this.loadWhere("status = 'pending_payment' AND placed_at < $1", [cutoff]);
  }

  async save(order: Order): Promise<void> {
    await this.db.transaction(async (tx) => {
      const updated = await tx.query<{ id: string }>(
        `INSERT INTO orders (id, customer_id, status, placed_at, tracking_number, version)
         VALUES ($1, $2, $3, $4, $5, $6 + 1)
         ON CONFLICT (id) DO UPDATE
           SET status = EXCLUDED.status, tracking_number = EXCLUDED.tracking_number,
               version = orders.version + 1
           WHERE orders.version = $6
         RETURNING id`,
        [order.id, order.customerId, order.status, order.placedAt, order.trackingNumber, order.version],
      );
      if (updated.length === 0) {
        throw new ConcurrentModificationError(`Order ${order.id} was changed by someone else`);
      }
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [order.id]);
      for (const line of order.lines) {
        await tx.query(
          "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [order.id, line.sku, line.quantity, line.unitPriceCents],
        );
      }
    });
  }

  // Two queries per call, regardless of how many orders match: no N+1.
  private async loadWhere(condition: string, params: unknown[]): Promise<Order[]> {
    const orderRows = await this.db.query<OrderRow>(`SELECT * FROM orders WHERE ${condition}`, params);
    if (orderRows.length === 0) return [];
    const lineRows = await this.db.query<LineRow>(
      "SELECT * FROM order_lines WHERE order_id = ANY($1)",
      [orderRows.map((r) => r.id)],
    );
    const linesByOrder = Map.groupBy(lineRows, (l) => l.order_id);
    return orderRows.map(
      (r) =>
        new Order(
          r.id,
          r.customer_id,
          (linesByOrder.get(r.id) ?? []).map((l) => ({
            sku: l.sku,
            quantity: l.quantity,
            unitPriceCents: l.unit_price_cents,
          })),
          r.status,
          r.placed_at,
          r.tracking_number,
          r.version,
        ),
    );
  }
}
```

The `condition` strings are private constants inside the repository, never caller input. The `Order` object keeps the version it was loaded with; the repository bumps the stored version on each save, so the next save of a stale copy fails. A caller that wants to save twice reloads first.

For tests, an in-memory implementation honors the same interface. It returns copies so that tests behave like the real database, where changing a loaded object does nothing until `save`:

```typescript
// test/in-memory-order-repository.ts
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();
  private seq = 0;

  nextId(): string { return `order-${++this.seq}`; }
  async findById(id: string) { const o = this.orders.get(id); return o && clone(o); }
  async findByCustomer(customerId: string) {
    return [...this.orders.values()].filter((o) => o.customerId === customerId).map(clone);
  }
  async findUnpaidSince(cutoff: Date) {
    return [...this.orders.values()]
      .filter((o) => o.status === "pending_payment" && o.placedAt < cutoff)
      .map(clone);
  }
  async save(order: Order) { this.orders.set(order.id, clone(order)); }
}

const clone = (o: Order) =>
  new Order(o.id, o.customerId, o.lines.map((l) => ({ ...l })), o.status, o.placedAt, o.trackingNumber, o.version);

// A fast rule test, no database:
const repo = new InMemoryOrderRepository();
const order = new Order(repo.nextId(), "cust-7", [{ sku: "MUG-BLUE-12", quantity: 2, unitPriceCents: 1_800 }],
  "pending_payment", new Date("2026-03-01"));
await repo.save(order);

const fulfillment = new FulfillmentService(repo);
await fulfillment.ship(order.id, "1Z999").catch((e: Error) => console.log(e.message));
// "Order order-1 cannot ship while pending_payment"
console.log(await fulfillment.cancelStaleOrders(new Date("2026-03-10"))); // 1
```

The in-memory version does not check versions; keep a small integration test suite that runs the same scenarios against `PostgresOrderRepository` and a real database.

## When to use

- You have a rich [Domain Model](../domain-model/) with aggregates whose loading and saving rules should live in one place.
- Business logic should be testable without a database, through an in-memory implementation of the same interface.
- Query logic for an aggregate is repeated across use cases and needs a single, named home.
- You want the domain to own the persistence interface so infrastructure can change (ORM upgrade, new database, added cache) without touching business code.
- Several storage mechanisms serve the same objects, such as a primary database with a cache or a remote service, and callers should not care which answers.

## When to not use

- The application is mostly CRUD (create, read, update, delete) over tables with little domain logic. A [Table Data Gateway](../table-data-gateway/) or [Active Record](../active-record/) is simpler, and a repository adds a layer with nothing to hide.
- Your ORM's session or context already is a repository and unit of work, and wrapping it in a thin generic `Repository<T>` with `getAll` and `update` only hides useful features. Wrap it only when you gain a domain-shaped interface.
- Read-heavy screens need flexible projections, joins, and aggregates across many tables. Query those through a dedicated read model or plain SQL, in the spirit of [Command Query Responsibility Segregation](../command-query-responsibility-segregation/), rather than loading whole aggregates.
- You need bulk operations ("reprice 2 million products"). Loading aggregates one by one through a collection interface is the wrong tool; write a set-based statement.
- There is no aggregate boundary. Repositories for every table, including child entities, undermine the consistency they are supposed to protect.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Domain code expresses intent; persistence details live in one place | Another layer and interface to write and maintain |
| Business rules are testable with an in-memory implementation | In-memory fakes can diverge from database behavior (transactions, versions, ordering) |
| Aggregate loading and saving rules are centralized and consistent | A collection-like interface hides cost and invites N+1 queries |
| Persistence technology can change behind a stable interface | Loading whole aggregates is wasteful for read-only screens that need a few fields |
| Query logic gets named, reusable methods in domain language | Finder methods multiply unless you introduce query objects or specifications |
| The domain owns the interface, enforcing a clean dependency direction | Generic repositories over ORMs often add ceremony with little gain |

The central tension is between a clean domain model and full use of the database. A Repository lets business code pretend that aggregates live in memory, which makes rules easy to read and test. The database does not disappear, though, and pretending it has can produce slow code, especially for reads. Use repositories for the write side of a rich domain, where loading a complete, consistent aggregate is exactly what you need, and let read-heavy screens bypass them with queries shaped for the screen.

## Implementation notes

- **One repository per aggregate root.** Order lines are reached through the order, not through an `OrderLineRepository`.
- **Name finders in domain language.** `findUnpaidSince(cutoff)` beats `findByStatusAndPlacedAtLessThan`. When finders multiply, accept a [Query Object](../query-object/) or [Specification](../specification/) in a single `matching` method.
- **Return complete aggregates.** Load child objects eagerly in a fixed number of queries, as `loadWhere` does, or use [Lazy Load](../lazy-load/) deliberately with its costs in mind.
- **Decide collection-oriented or persistence-oriented.** With an ORM that tracks changes, collection-oriented repositories plus a [Unit of Work](../unit-of-work/) feel natural. Without one, an explicit `save` is simpler and more honest.
- **Handle concurrency.** Use an optimistic version check, as above, or another locking strategy so that two users editing the same aggregate do not lose each other's changes.
- **Keep transactions in the application service when a use case spans aggregates.** The repository saves one aggregate; the service decides the transaction boundary. Prefer one aggregate change per transaction where you can.
- **Use an [Identity Map](../identity-map/) if objects are loaded repeatedly in one request**, so the same row yields the same object.
- **Avoid leaking the ORM.** Returning `IQueryable` or an ORM query builder from a repository puts persistence back in the domain's hands.
- **Run contract tests against every implementation.** The same test suite, parameterized by repository, catches divergence between the in-memory fake and the real store.

## Known uses

- Spring Data generates repository implementations from interfaces such as `CrudRepository` and supports derived query methods, Query by Example, and specifications.
- Microsoft's .NET microservices architecture guide (eShopOnContainers) uses one repository per aggregate over Entity Framework Core, combined with a unit of work.
- Doctrine ORM for PHP provides entity repositories as the standard way to find entities.
- TypeORM exposes a `Repository` per entity, and many Node.js applications wrap it in domain-specific repositories.

## Related patterns

- [Data Mapper](../data-mapper/): the layer a repository usually delegates to; the mapper moves data, the repository presents a collection to the domain.
- [Query Object](../query-object/): a way to pass criteria to a repository instead of adding a finder for every question.
- [Specification](../specification/): business rules as objects that a repository can accept as selection criteria.
- [Unit of Work](../unit-of-work/): tracks changes to objects retrieved from repositories and commits them together.
- [Aggregate](../aggregate/): the consistency boundary that decides which objects get a repository.
- [Table Data Gateway](../table-data-gateway/): a table-shaped data access object that returns rows; a repository returns domain objects and speaks domain language.
- [Service Layer](../service-layer/): the usual client of repositories, coordinating use cases and transactions.
- [Identity Map](../identity-map/): ensures each record is loaded into one object per session, often used inside repositories.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The original catalog entry, with Edward Hieatt and Rob Mee. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Repository", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/repository.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Chapter 6 introduces repositories alongside aggregates and factories. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Chapter 12 contrasts collection-oriented and persistence-oriented repositories. <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Jimmy Nilsson, *Applying Domain-Driven Design and Patterns: With Examples in C# and .NET*, Addison-Wesley, 2006.
- Microsoft, "Designing the infrastructure persistence layer", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- Spring Data Commons reference, "Core concepts" of repositories. <https://docs.spring.io/spring-data/commons/reference/repositories/core-concepts.html>
- Martin Fowler, "DDD_Aggregate", martinfowler.com bliki. <https://martinfowler.com/bliki/DDD_Aggregate.html>
