---
title: Unit of Work
slug: unit-of-work
category: enterprise-application
kind: pattern
summary: Keep a list of the objects a business transaction creates, changes, and deletes, then write all of those changes to the database together in one go.
aliases: []
tags:
  - persistence
  - transactions
  - object-relational-mapping
  - databases
  - orm
related:
  - identity-map
  - data-mapper
  - repository
  - optimistic-offline-lock
  - transactional-outbox
  - active-record
  - service-layer
---

# Unit of Work

## Summary

A Unit of Work tracks every object that a business operation loads, creates, modifies, or removes. Instead of writing to the database each time something changes, the code works on objects in memory and, at the end, asks the unit of work to commit. The unit of work then opens a [database transaction](https://en.wikipedia.org/wiki/Database_transaction), issues the inserts, updates, and deletes in a sensible order, and commits, so the operation either lands completely or not at all.

## Intent

Coordinate the writing of all changes made during a business transaction, so that they reach the database atomically, in the right order, with as few round trips as possible, and without each domain object or service having to manage persistence itself.

## Problem

A customer checks out a cart with three items. For each item, the inventory service must find the stock record in the nearest warehouse, reserve the quantity, and create a reservation record tied to the order. The third item turns out to be short on stock.

If every step writes to the database as it goes, two reservations are already saved when the third fails. You now need cleanup code to undo them, and between the writes and the cleanup another checkout can see stock that is not really available. You could wrap the whole method in a database transaction from the start, but then the transaction stays open while the code makes decisions, calls a pricing service, and logs, which holds locks far longer than necessary.

There is also bookkeeping to get right. Which objects changed? An object loaded but never modified should not be written. An object created and then removed within the same operation should never reach the database. Child rows must be inserted after their parents and deleted before them to satisfy [referential integrity](https://en.wikipedia.org/wiki/Referential_integrity). Scattering that logic across services means each one gets it slightly wrong.

## Context and forces

- **Business transactions are larger than single statements.** One user action often changes several objects across several tables.
- **Atomicity is expected.** Users and other systems assume that an action either happened or did not.
- **Short database transactions are healthier.** Holding locks while running business logic or remote calls hurts throughput and invites deadlocks.
- **Round trips cost time.** Writing each field change immediately multiplies network chatter.
- **Domain objects should not manage persistence.** Especially with a [Data Mapper](../data-mapper/), objects do not know how to save themselves, so something else must remember to save them.
- **Ordering matters.** Foreign keys and unique constraints require inserts, updates, and deletes in a particular sequence.

## Solution

Create an object that lives for the duration of one business transaction (typically one request or one command) and records changes in three lists:

- **New objects**, registered when created, to be inserted.
- **Dirty objects**, registered when changed, to be updated.
- **Removed objects**, registered when deleted, to be deleted.

When the business logic is done, the caller invokes `commit`. The unit of work opens a database transaction, asks the appropriate mapper to insert, update, or delete each registered object in a safe order, and commits the transaction. If anything fails, it rolls back and nothing is written. If the business logic throws before commit, nothing was ever written.

There are three ways for the unit of work to learn about changes:

- **Caller registration**: the code that changes an object also calls `registerDirty`. Explicit, easy to forget.
- **Object registration**: the domain object registers itself from inside its own setters or methods. Reliable, but couples the domain to the unit of work.
- **Snapshot comparison**: the unit of work keeps a copy of each loaded object's original state and diffs at commit time. This is what most modern object-relational mappers (ORMs) do; it needs no registration calls and costs memory and CPU at commit.

The participants are:

- **Unit of Work**: the change lists, the commit logic, and the transaction boundary.
- **Mappers**: per-type objects that know how to insert, update, and delete.
- **Domain objects**: the things being changed.
- **Application code**: a [Service Layer](../service-layer/) or command handler that defines where the business transaction starts and ends.

Unit of Work is often confused with two neighbors. A database transaction is the low-level atomic boundary the unit of work uses at commit time; the unit of work itself spans the in-memory part of the operation too. An [Identity Map](../identity-map/) ensures each row is loaded as one object; it answers "have I already got this?", while the unit of work answers "what do I need to write?". The two usually live in the same session object, but they solve different problems.

## Structure

```mermaid
sequenceDiagram
    participant S as Service
    participant U as UnitOfWork
    participant M as Mappers
    participant D as Database
    S->>M: find stock items
    M->>D: SELECT
    S->>S: item.reserve(qty)
    S->>U: registerDirty(item)
    S->>U: registerNew(reservation)
    S->>U: commit()
    U->>D: BEGIN
    U->>M: insert new, update dirty, delete removed
    M->>D: INSERT, UPDATE, DELETE
    U->>D: COMMIT
```

The service reads what it needs and changes objects freely in memory, telling the unit of work what happened. No writes occur until `commit`. Then, inside one short database transaction, the unit of work dispatches every change to the right mapper and commits. If the service throws before commit, the unit of work is discarded and the database never knew.

## Example

The unit of work below uses caller registration, delegates SQL to per-type mappers, and opens a database transaction only at commit time.

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Database) => Promise<T>): Promise<T>;
}

export interface Entity {
  readonly id: string;
}

export interface Mapper<T extends Entity> {
  insert(entity: T, tx: Database): Promise<void>;
  update(entity: T, tx: Database): Promise<void>;
  delete(entity: T, tx: Database): Promise<void>;
}

type EntityClass<T extends Entity> = abstract new (...args: never[]) => T;

export class UnitOfWork {
  private readonly newObjects = new Set<Entity>();
  private readonly dirtyObjects = new Set<Entity>();
  private readonly removedObjects = new Set<Entity>();
  private readonly mappers = new Map<object, Mapper<Entity>>();
  // Insert parents before children; delete in reverse.
  private readonly order: object[] = [];

  constructor(private readonly db: Database) {}

  registerMapper<T extends Entity>(type: EntityClass<T>, mapper: Mapper<T>): this {
    this.mappers.set(type, mapper as Mapper<Entity>);
    this.order.push(type);
    return this;
  }

  registerNew(entity: Entity): void {
    if (this.dirtyObjects.has(entity) || this.removedObjects.has(entity)) {
      throw new Error(`Entity ${entity.id} is already tracked`);
    }
    this.newObjects.add(entity);
  }

  registerDirty(entity: Entity): void {
    if (this.removedObjects.has(entity)) throw new Error(`Entity ${entity.id} was removed`);
    if (!this.newObjects.has(entity)) this.dirtyObjects.add(entity);
  }

  registerRemoved(entity: Entity): void {
    if (this.newObjects.delete(entity)) return; // never persisted, nothing to delete
    this.dirtyObjects.delete(entity);
    this.removedObjects.add(entity);
  }

  async commit(): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const e of this.sorted(this.newObjects)) await this.mapperFor(e).insert(e, tx);
      for (const e of this.sorted(this.dirtyObjects)) await this.mapperFor(e).update(e, tx);
      for (const e of this.sorted(this.removedObjects).reverse()) await this.mapperFor(e).delete(e, tx);
    });
    this.newObjects.clear();
    this.dirtyObjects.clear();
    this.removedObjects.clear();
  }

  private sorted(entities: Set<Entity>): Entity[] {
    return [...entities].sort(
      (a, b) => this.order.indexOf(a.constructor) - this.order.indexOf(b.constructor),
    );
  }

  private mapperFor(entity: Entity): Mapper<Entity> {
    const mapper = this.mappers.get(entity.constructor);
    if (!mapper) throw new Error(`No mapper for ${entity.constructor.name}`);
    return mapper;
  }
}
```

The inventory domain and its mappers. The stock mapper uses a version column, so a concurrent checkout that changed the same row makes the whole commit roll back (see [Optimistic Offline Lock](../optimistic-offline-lock/)).

```typescript
export class StockItem implements Entity {
  constructor(
    readonly id: string,
    readonly sku: string,
    public onHand: number,
    public reserved: number,
    public version: number,
  ) {}

  get available(): number {
    return this.onHand - this.reserved;
  }

  reserve(quantity: number): void {
    if (quantity > this.available) {
      throw new Error(`Insufficient stock for ${this.sku}: wanted ${quantity}, have ${this.available}`);
    }
    this.reserved += quantity;
  }
}

export class Reservation implements Entity {
  readonly id = crypto.randomUUID();
  constructor(readonly orderId: string, readonly stockItemId: string, readonly quantity: number) {}
}

export class StockItemMapper implements Mapper<StockItem> {
  constructor(private readonly db: Database) {}

  async findBySku(sku: string): Promise<StockItem> {
    const [row] = await this.db.query<{ id: string; on_hand: number; reserved: number; version: number }>(
      "SELECT id, on_hand, reserved, version FROM stock_items WHERE sku = $1",
      [sku],
    );
    if (!row) throw new Error(`Unknown SKU ${sku}`);
    return new StockItem(row.id, sku, row.on_hand, row.reserved, row.version);
  }

  async insert(item: StockItem, tx: Database): Promise<void> {
    await tx.query(
      "INSERT INTO stock_items (id, sku, on_hand, reserved, version) VALUES ($1, $2, $3, $4, 1)",
      [item.id, item.sku, item.onHand, item.reserved],
    );
  }

  async update(item: StockItem, tx: Database): Promise<void> {
    const rows = await tx.query(
      "UPDATE stock_items SET on_hand = $2, reserved = $3, version = version + 1 " +
        "WHERE id = $1 AND version = $4 RETURNING id",
      [item.id, item.onHand, item.reserved, item.version],
    );
    if (rows.length === 0) throw new Error(`Stock item ${item.sku} was changed concurrently`);
    item.version += 1;
  }

  async delete(item: StockItem, tx: Database): Promise<void> {
    await tx.query("DELETE FROM stock_items WHERE id = $1", [item.id]);
  }
}

export const reservationMapper: Mapper<Reservation> = {
  async insert(r, tx) {
    await tx.query(
      "INSERT INTO reservations (id, order_id, stock_item_id, quantity) VALUES ($1, $2, $3, $4)",
      [r.id, r.orderId, r.stockItemId, r.quantity],
    );
  },
  async update() {
    throw new Error("Reservations are immutable");
  },
  async delete(r, tx) {
    await tx.query("DELETE FROM reservations WHERE id = $1", [r.id]);
  },
};
```

The checkout service never writes directly. If the third item is short, `reserve` throws, `commit` is never called, and no reservation exists.

```typescript
async function reserveForOrder(
  db: Database,
  orderId: string,
  lines: { sku: string; quantity: number }[],
): Promise<void> {
  const stockItems = new StockItemMapper(db);
  const uow = new UnitOfWork(db)
    .registerMapper(StockItem, stockItems)
    .registerMapper(Reservation, reservationMapper);

  for (const line of lines) {
    const item = await stockItems.findBySku(line.sku);
    item.reserve(line.quantity); // may throw: nothing has been written yet
    uow.registerDirty(item);
    uow.registerNew(new Reservation(orderId, item.id, line.quantity));
  }

  await uow.commit(); // one short transaction: updates and inserts together
}
```

Mapper registration order doubles as dependency order: stock items are written before the reservations that reference them, and deletes run the other way.

## When to use

- A single business operation changes several objects or tables and must be atomic.
- You use a [Data Mapper](../data-mapper/) or [Repository](../repository/), so domain objects cannot save themselves and something must remember what to write.
- You want database transactions to be short, opened only once decisions are made.
- You want to batch writes to reduce round trips, or to order them to satisfy foreign keys.
- You need one place to add cross-cutting commit behavior: optimistic lock checks, audit records, or outbox messages.

## When to not use

- Each operation changes one row. A direct update, or an [Active Record](../active-record/) `save`, is clearer.
- The work spans several services or databases. A unit of work cannot make those atomic; use a [Saga](../saga/) or a [Transactional Outbox](../transactional-outbox/) instead.
- Long-running conversations where users edit over minutes or hours. Keeping a unit of work open across requests holds stale objects; use [Optimistic Offline Lock](../optimistic-offline-lock/) and a fresh unit of work per request.
- Bulk data operations over thousands of rows. Tracking each object in memory is wasteful; use set-based SQL.
- Your ORM already provides one (most do). Write your own only when you are building the persistence layer yourself.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Business operations commit atomically with one short transaction | Another object to thread through services, or to scope per request |
| Domain and service code stay free of persistence calls | Changes are invisible to the database until commit, which surprises people |
| Writes can be batched and ordered for constraints | Caller registration is easy to forget; snapshot diffing costs memory and CPU |
| A single hook point for locking, auditing, and events | Long-lived units of work accumulate stale objects and memory |
| Nothing is written if business logic fails partway | Errors surface at commit, far from the code that caused them |

The central tension is between deferred writing and immediacy. Deferring all writes to one commit gives atomicity, short transactions, and clean domain code. The same deferral means that a constraint violation or concurrency conflict appears at commit time, away from the line that caused it, and that queries run before commit do not see pending changes unless the unit of work flushes first. Most teams accept that trade: scope one unit of work per request or command, commit once at the end, and treat commit failures as a normal outcome the caller handles.

## Implementation notes

- **Scope it to one business transaction.** One per HTTP request, message, or command handler. Do not share one across threads or keep it in a global.
- **Pair it with an identity map.** If the same row can be loaded as two objects, the unit of work may write conflicting updates. Most ORMs combine both in a "session" or "context".
- **Order writes.** Insert parents before children, delete children before parents. Real ORMs compute this from the mapping's foreign keys.
- **Flush before queries when needed.** If code queries the database after changing objects, the ORM may "auto-flush" pending changes inside the open transaction first. Know whether yours does.
- **Make commit the place for side effects.** Record domain events or outbox rows in the same transaction (see [Transactional Outbox](../transactional-outbox/)), and publish only after commit succeeds.
- **Test with a fake.** A fake unit of work that records registrations keeps service tests fast and free of a database.

## Known uses

- Hibernate's `Session` and JPA's `EntityManager` act as units of work: managed entities are dirty-checked and flushed on commit.
- Entity Framework Core's `DbContext` tracks changes and writes them on `SaveChanges`.
- SQLAlchemy's `Session` is explicitly documented as a unit of work, with `flush` and `commit`.
- Doctrine ORM's `EntityManager` is backed by a class literally named `UnitOfWork`.
- MikroORM for TypeScript implements the pattern and documents it under that name.

## Related patterns

- [Identity Map](../identity-map/): guarantees one object per row; the unit of work relies on it to avoid conflicting writes.
- [Data Mapper](../data-mapper/): does the actual SQL for each object at commit time.
- [Repository](../repository/): a collection-like interface for loading and adding aggregates; repositories often register their objects with a unit of work.
- [Optimistic Offline Lock](../optimistic-offline-lock/): version checks the unit of work runs at commit to detect concurrent edits.
- [Transactional Outbox](../transactional-outbox/): writes outgoing messages in the same commit so events and state never disagree.
- [Service Layer](../service-layer/): defines where each unit of work begins and ends.
- [Active Record](../active-record/): the alternative where each object saves itself, with no central tracking.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 11 defines Unit of Work, including caller and object registration. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Unit of Work", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/unitOfWork.html>
- Harry Percival and Bob Gregory, *Architecture Patterns with Python*, O'Reilly Media, 2020. Chapter 6, "Unit of Work Pattern". <https://www.cosmicpython.com/book/chapter_06_uow.html>
- SQLAlchemy documentation, "Session Basics". <https://docs.sqlalchemy.org/en/20/orm/session_basics.html>
- Microsoft, "Change Tracking in EF Core". <https://learn.microsoft.com/en-us/ef/core/change-tracking/>
- Doctrine ORM documentation, "Doctrine Internals explained", covering its UnitOfWork. <https://www.doctrine-project.org/projects/doctrine-orm/en/latest/reference/unitofwork.html>
- MikroORM documentation, "Unit of Work". <https://mikro-orm.io/docs/unit-of-work>
- Microsoft, "Design the infrastructure persistence layer", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- Wikipedia, "Unit of work". <https://en.wikipedia.org/wiki/Unit_of_work>
