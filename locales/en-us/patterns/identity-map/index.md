---
title: Identity Map
slug: identity-map
category: enterprise-application
kind: pattern
summary: Keep a per-session map from database identity to loaded object, so that each row is loaded into exactly one object and every lookup returns that same object.
aliases: []
tags:
  - persistence
  - object-relational-mapping
  - consistency
  - orm
related:
  - unit-of-work
  - data-mapper
  - identity-field
  - lazy-load
  - repository
  - cache-aside
  - registry
---

# Identity Map

## Summary

An Identity Map records every object loaded from the database during a session, keyed by its type and primary key. Before building a new object from a row, the data access code checks the map; if the object is already there, it returns the existing instance. The result is that, within one session, one database row corresponds to exactly one object in memory, so changes made through one reference are visible through every other.

## Intent

Ensure that each database record is loaded only once per session, so that object identity in memory matches row identity in the database and different parts of the code never work on inconsistent copies of the same data.

## Problem

An order-approval request does two things. The credit service loads customer 17 to reserve the order total against her credit limit, and the loyalty service, called from the same request, loads customer 17 to add points. Each service calls `customerMapper.findById("17")` and gets back its own fresh `Customer` object.

The credit service lowers `availableCreditCents` on its copy. The loyalty service raises `loyaltyPoints` on its copy. Both copies are saved at the end of the request. Whichever save runs second writes its stale view of the other field, and either the credit reservation or the loyalty points silently disappear. Nothing threw an error; two objects claimed to be the same customer and disagreed.

There is a quieter version of the same problem. The credit service changes the customer, then calls a validation routine that loads the customer again to check a rule. The validation sees the database version, not the in-memory change, and approves something it should have rejected. And there is a cost version: a page that lists 50 orders, all for 3 customers, loads the same 3 customers 50 times.

## Context and forces

- **Object identity and row identity differ.** In memory, two objects are the same only if they are the same reference. In the database, two rows are the same if they have the same [primary key](https://en.wikipedia.org/wiki/Primary_key). Mapping code has to reconcile the two.
- **Code is modular.** Different services and helpers load data independently; they should not have to pass objects around just to stay consistent.
- **Changes are made in memory before being saved.** With a [Unit of Work](../unit-of-work/), writes are deferred, so in-memory state is the truth until commit.
- **Repeated reads waste time.** Loading the same row many times in one request costs round trips.
- **Stale data is a danger.** A map that lives too long serves outdated objects and grows without bound.
- **Concurrency boundaries matter.** Objects shared across requests or threads need locking; objects scoped to one session do not.

## Solution

Give each session (usually one request, message, or command) an identity map. It is a dictionary keyed by type and primary key, or a set of dictionaries, one per type. All data access code follows two rules:

1. **On lookup by id**, check the map first. If the object is there, return it without querying.
2. **On loading any row**, whether by id or by a broader query, check the map for that row's key. If an object exists, return the existing object and ignore the freshly read row; otherwise build a new object, add it to the map, and return it.

Rule 2 is the one people forget. A query like "all customers in region West" must still go to the database, because the map cannot know which rows match, but every row it returns is resolved through the map, so you never end up with two objects for one row.

The participants are:

- **Identity map**: the per-session dictionary.
- **Mappers or repositories**: the data access code that consults the map on every load.
- **Identity field**: the key, usually the primary key stored on each object (see [Identity Field](../identity-field/)).
- **Session**: whatever owns the map and defines its lifetime, often the same object as the unit of work.

Identity Map is easy to confuse with a cache, and the difference is important. A cache, such as [Cache-Aside](../cache-aside/), exists for performance, is usually shared across requests, and tolerates some staleness. An identity map exists for correctness, is scoped to one session, and must never return a different object for the same row. It does save some queries, but that is a side effect. It also differs from a [Registry](../registry/) or a global keyed singleton: those are process-wide, while an identity map deliberately dies with its session.

## Structure

```mermaid
flowchart TD
    A[findById type, id] --> B{In identity map?}
    B -- yes --> C[Return existing object]
    B -- no --> D[SELECT row from database]
    D --> E{Row found?}
    E -- no --> F[Return null]
    E -- yes --> G[Build object from row]
    G --> H[Add to identity map]
    H --> I[Return new object]
    Q[Query by criteria] --> R[SELECT rows]
    R --> S{For each row: in map?}
    S -- yes --> C2[Use existing object]
    S -- no --> G
```

A lookup by id may skip the database entirely. A lookup by criteria always queries, then resolves each row through the map, so already-loaded objects are reused and their in-memory changes are preserved.

## Example

A small, typed identity map keyed by class and id:

```typescript
type EntityClass<T> = abstract new (...args: never[]) => T;

export class IdentityMap {
  private readonly byType = new Map<EntityClass<unknown>, Map<string, unknown>>();

  get<T>(type: EntityClass<T>, id: string): T | undefined {
    return this.byType.get(type)?.get(id) as T | undefined;
  }

  add<T>(type: EntityClass<T>, id: string, entity: T): void {
    let objects = this.byType.get(type);
    if (!objects) {
      objects = new Map();
      this.byType.set(type, objects);
    }
    if (objects.has(id)) throw new Error(`${type.name} ${id} is already mapped`);
    objects.set(id, entity);
  }

  remove<T>(type: EntityClass<T>, id: string): void {
    this.byType.get(type)?.delete(id);
  }

  clear(): void {
    this.byType.clear();
  }
}
```

The customer mapper consults the map on every load path:

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class Customer {
  constructor(
    readonly id: string,
    public name: string,
    public availableCreditCents: number,
    public loyaltyPoints: number,
  ) {}

  reserveCredit(amountCents: number): void {
    if (amountCents > this.availableCreditCents) throw new Error("Credit limit exceeded");
    this.availableCreditCents -= amountCents;
  }

  addPoints(points: number): void {
    this.loyaltyPoints += points;
  }
}

interface CustomerRow {
  id: string;
  name: string;
  available_credit_cents: number;
  loyalty_points: number;
}

const COLUMNS = "id, name, available_credit_cents, loyalty_points";

export class CustomerMapper {
  constructor(private readonly db: Database, private readonly identityMap: IdentityMap) {}

  async findById(id: string): Promise<Customer | null> {
    const known = this.identityMap.get(Customer, id);
    if (known) return known; // no query at all

    const [row] = await this.db.query<CustomerRow>(`SELECT ${COLUMNS} FROM customers WHERE id = $1`, [id]);
    return row ? this.resolve(row) : null;
  }

  async findByRegion(region: string): Promise<Customer[]> {
    // Criteria queries always hit the database; each row is resolved through the map.
    const rows = await this.db.query<CustomerRow>(
      `SELECT ${COLUMNS} FROM customers WHERE region = $1 ORDER BY name`,
      [region],
    );
    return rows.map((row) => this.resolve(row));
  }

  private resolve(row: CustomerRow): Customer {
    const known = this.identityMap.get(Customer, row.id);
    if (known) return known; // keep in-memory changes; ignore the fresh row
    const customer = new Customer(row.id, row.name, row.available_credit_cents, row.loyalty_points);
    this.identityMap.add(Customer, row.id, customer);
    return customer;
  }
}
```

Each request gets a fresh map, so both services see the same `Customer` object:

```typescript
async function approveOrder(db: Database, customerId: string, orderTotalCents: number) {
  const identityMap = new IdentityMap(); // one per request
  const customers = new CustomerMapper(db, identityMap);

  const forCredit = await customers.findById(customerId);
  const forLoyalty = await customers.findById(customerId);
  if (!forCredit || !forLoyalty) throw new Error("Unknown customer");

  console.assert(forCredit === forLoyalty); // same object, not just equal data

  forCredit.reserveCredit(orderTotalCents);
  forLoyalty.addPoints(Math.floor(orderTotalCents / 100));
  // Both changes live on one object; a unit of work saves it once.
}
```

Without the map, `forCredit` and `forLoyalty` would be two objects, and saving both would lose one of the changes.

## When to use

- You use a [Data Mapper](../data-mapper/) or a hand-written persistence layer, and the same rows can be loaded from several places during one operation.
- You defer writes with a [Unit of Work](../unit-of-work/), so the in-memory object is the authoritative version until commit.
- Object graphs contain shared references (many orders pointing at one customer) and you want them to be shared in memory too.
- Domain logic compares entities by reference, or relies on changes being visible to every holder of a reference.
- You want to avoid redundant loads of the same row within one request.

## When to not use

- As a cross-request performance cache. Use a real cache with expiration and invalidation; an identity map has neither.
- In long-running processes or batch jobs that stream millions of rows. The map grows without bound; clear it periodically or turn tracking off.
- For read-only queries that build view models or reports. Tracking every object costs memory and time for no benefit; most ORMs offer a "no tracking" mode for this.
- For immutable [Value Objects](../value-object/), which have no identity to preserve.
- With [Active Record](../active-record/) code that intentionally treats each load as an independent snapshot and resolves conflicts with [Optimistic Offline Lock](../optimistic-offline-lock/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| One object per row per session, so no conflicting in-memory copies | Every load path must go through the map; one bypass breaks the guarantee |
| In-memory changes are visible everywhere in the session | Can serve stale data if the session lives too long |
| Saves repeated queries for lookups by id | Criteria queries still hit the database, which surprises people |
| Makes cyclic and shared object graphs possible to load | Memory grows with every object loaded in the session |
| Supports the unit of work in tracking and saving changes | Database changes made by others during the session are ignored |

The central tension is between consistency inside a session and freshness from outside it. The identity map deliberately prefers its own copy: once a row is loaded, fresh data for that row is ignored so that in-memory changes are not overwritten. Within a short session that is exactly right. Over a long session it means you act on data the database has since changed. Keep sessions short, use one map per request or command, and rely on optimistic locking at commit to catch the cases where someone else changed the row in the meantime.

## Implementation notes

- **Scope per session.** Create the map with the unit of work, discard it at the end. Never make it global or share it between concurrent requests.
- **Key by type and id.** With inheritance, key by the root type so that loading a `Customer` and a `PremiumCustomer` with the same id resolves to one object.
- **Resolve every load path.** Finders by id, criteria queries, and associations loaded through [Lazy Load](../lazy-load/) must all go through the map.
- **Decide what a fresh row means.** Returning the existing object is the norm. Some ORMs offer an explicit "refresh" to overwrite it with database state; use it deliberately.
- **Use explicit keys.** The id must be known before the object is added; [Identity Field](../identity-field/) covers the choice of key and when it is assigned.
- **Weak references are rarely needed.** A per-request map is collected with the request. Only long-lived sessions might need `WeakRef`, and those are usually better split into shorter sessions.

## Known uses

- Hibernate's persistence context (the first-level cache of a `Session` or `EntityManager`) guarantees one instance per row per session.
- Entity Framework Core's `DbContext` tracks entities so that a tracking query returns the same instance for the same key; `AsNoTracking` turns this off.
- SQLAlchemy's `Session` keeps an identity map, documented under that name.
- MikroORM for TypeScript has an identity map per request context.
- Doctrine ORM keeps an identity map inside its unit of work.

## Related patterns

- [Unit of Work](../unit-of-work/): tracks what to write; the identity map ensures there is only one object to write per row. They usually live in the same session.
- [Data Mapper](../data-mapper/): the data access code that consults the map.
- [Identity Field](../identity-field/): provides the key the map is indexed by.
- [Lazy Load](../lazy-load/): associations loaded on demand must also go through the map, or they create duplicates.
- [Repository](../repository/): repositories built on mappers inherit the map's guarantee.
- [Cache-Aside](../cache-aside/): a shared performance cache, not a per-session identity guarantee.
- [Registry](../registry/): a process-wide lookup, in contrast to the session-scoped map.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 11 defines Identity Map. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Identity Map", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/identityMap.html>
- SQLAlchemy documentation, "Session Basics", including what the identity map does and does not do. <https://docs.sqlalchemy.org/en/20/orm/session_basics.html>
- Microsoft, "Tracking vs. No-Tracking Queries", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/querying/tracking>
- MikroORM documentation, "Identity Map". <https://mikro-orm.io/docs/identity-map>
- Doctrine ORM documentation, "Doctrine Internals explained". <https://www.doctrine-project.org/projects/doctrine-orm/en/latest/reference/unitofwork.html>
- Hibernate ORM User Guide. <https://docs.hibernate.org/orm/current/userguide/html_single/>
- Wikipedia, "Identity map pattern". <https://en.wikipedia.org/wiki/Identity_map_pattern>
