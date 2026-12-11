---
title: Coarse-Grained Lock
slug: coarse-grained-lock
category: enterprise-application
kind: pattern
summary: Lock a whole group of related objects with a single lock, so that changing any member of the group means acquiring or checking that one lock.
aliases:
  - Aggregate Lock
  - Root Lock
  - Shared Version
tags:
  - concurrency
  - transactions
  - persistence
  - locking
  - domain-driven-design
related:
  - optimistic-offline-lock
  - pessimistic-offline-lock
  - implicit-lock
  - aggregate
  - unit-of-work
  - dependent-mapping
  - identity-map
---

# Coarse-Grained Lock

## Summary

A Coarse-Grained Lock treats a cluster of objects that change together as one lockable unit. Instead of a version or a lock on every row, the group shares a single version (for optimistic locking) or a single lock on its root (for pessimistic locking). Changing any part of the group, whether the order header or one of its fifty lines, goes through that one lock, which makes locking simpler, cheaper, and correct for invariants that span the group.

## Also known as

Aggregate lock, root lock, shared version (the optimistic form), shared lock (the pessimistic form). Database engines apply a related idea under the name [multiple granularity locking](https://en.wikipedia.org/wiki/Multiple_granularity_locking).

## Intent

Lock a set of related objects as a single unit, so that a business transaction acquires or checks one lock for the whole set instead of one per object, and so that concurrency control matches the boundaries of the business invariants.

## Problem

A B2B ordering system stores a purchase order as an `orders` row with many `order_lines` and a `shipping_addresses` row. The business rule is that an order's total may not exceed the customer's approved credit for that order. Every row has its own version column, as [Optimistic Offline Lock](../optimistic-offline-lock/) suggests.

Two buyers at the customer's company edit the same draft order. Lin raises the quantity on line 3. Sam adds a new line 12. Each change, checked against the order's total at the time it was loaded, fits within the credit limit. Each change touches different rows, so both version checks succeed. Together they push the order over the limit, and nothing caught it.

There are smaller problems too. To load the order for editing with pessimistic locking, you need a lock on the header, the address, and every line, which is many lock rows and a deadlock risk if two sessions lock them in different orders. With optimistic locking, you must remember to check the version of every line you read, even the ones you did not change, or you get inconsistent reads. And when a new line is inserted, there is no existing row to lock at all.

The real unit of consistency here is the order, not the row. The locking should say so.

## Context and forces

- **Invariants span objects.** Rules like "total within credit" depend on several rows at once.
- **Objects are edited together.** Users load, change, and save a whole order, not a single line.
- **Many fine-grained locks are expensive.** Each lock is a row, a check, and a chance to forget one.
- **Lock ordering causes deadlocks.** Locking many items one by one invites sessions to cross.
- **Inserts have nothing to lock.** A new child row has no version to check.
- **Coarser locks reduce concurrency.** Locking a whole group blocks or fails edits that touch unrelated members.

## Solution

Choose a group of objects that should be locked together, and give the group a single point of control. PoEAA describes two mechanisms.

**Shared version (optimistic).** Every object in the group refers to one version value, usually the version column on the group's root. Any change to any member, including inserting or deleting a child, increments the root's version with a check that it still equals the version read. If two sessions change different lines, both try to increment the same version, and the second one fails. Inconsistent reads within the group disappear too, because reading the group means reading its one version.

**Shared lock (pessimistic).** The group has one lock, usually on its root object. A session that wants to edit any member resolves the member to its root and locks the root. Fowler calls this a root lock and notes that it requires navigation from any member to the root, which is cheap if children hold a reference or foreign key to their root.

The natural choice of group is an [Aggregate](../aggregate/) from domain-driven design: a cluster with a root entity, a consistency boundary, and a rule that outsiders refer only to the root. Eric Evans's guidance that invariants are enforced within an aggregate and that each transaction modifies one aggregate lines up exactly with coarse-grained locking.

Participants:

- **Group (aggregate)**: the set of objects locked as one.
- **Root**: the member that owns the shared version or the lock.
- **Members**: children that resolve to the root before being changed.
- **Lock or version store**: the root's version column, or the offline lock table keyed by root ID.
- **Mapper or repository**: increments or checks the root's version whenever any member is written.

## Structure

```mermaid
classDiagram
    class PurchaseOrder {
        +id
        +version
        +customerId
        +creditLimitCents
        +lines
        +addLine()
        +changeQuantity()
        +totalCents()
    }
    class OrderLine {
        +id
        +orderId
        +sku
        +quantity
        +unitPriceCents
    }
    class ShippingAddress {
        +orderId
        +street
        +city
    }
    class PurchaseOrderRepository {
        +load(orderId)
        +save(order)
    }
    PurchaseOrder "1" *-- "many" OrderLine
    PurchaseOrder "1" *-- "1" ShippingAddress
    PurchaseOrderRepository ..> PurchaseOrder : checks and bumps root version
```

`PurchaseOrder` is the root and owns the only version. `OrderLine` and `ShippingAddress` have no versions of their own. The repository saves the whole group in one transaction, starting with a version-checked update of the root, so any concurrent change to any part of the order makes the save fail.

## Example

An order aggregate saved with a shared version. The repository bumps the root version first, which also takes a database row lock on the root for the rest of the transaction, then writes the lines.

```typescript
// purchase-order.ts
export interface OrderLine {
  id: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class CreditLimitExceeded extends Error {}

export class PurchaseOrder {
  private constructor(
    readonly id: string,
    readonly version: number,
    readonly creditLimitCents: number,
    private lines: OrderLine[],
  ) {}

  static rehydrate(id: string, version: number, creditLimitCents: number, lines: OrderLine[]): PurchaseOrder {
    return new PurchaseOrder(id, version, creditLimitCents, lines.map((l) => ({ ...l })));
  }

  get orderLines(): readonly OrderLine[] {
    return this.lines;
  }

  totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  addLine(line: OrderLine): void {
    this.lines = [...this.lines, line];
    this.assertWithinCredit();
  }

  changeQuantity(lineId: string, quantity: number): void {
    if (quantity <= 0) throw new Error("quantity must be positive");
    this.lines = this.lines.map((l) => (l.id === lineId ? { ...l, quantity } : l));
    this.assertWithinCredit();
  }

  removeLine(lineId: string): void {
    this.lines = this.lines.filter((l) => l.id !== lineId);
  }

  private assertWithinCredit(): void {
    if (this.totalCents() > this.creditLimitCents) {
      throw new CreditLimitExceeded(`order ${this.id} would exceed its credit limit`);
    }
  }
}
```

```typescript
// purchase-order-repository.ts
import { PurchaseOrder, OrderLine } from "./purchase-order.js";

export interface Tx {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}
export interface Db extends Tx {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export class ConcurrencyConflict extends Error {}

export class PurchaseOrderRepository {
  constructor(private readonly db: Db) {}

  async load(orderId: string): Promise<PurchaseOrder> {
    const head = await this.db.query<{ version: number; creditLimitCents: number }>(
      `SELECT version, credit_limit_cents AS "creditLimitCents" FROM orders WHERE id = $1`,
      [orderId],
    );
    if (!head.rows[0]) throw new Error(`order ${orderId} not found`);
    const lines = await this.db.query<OrderLine>(
      `SELECT id, sku, quantity, unit_price_cents AS "unitPriceCents"
         FROM order_lines WHERE order_id = $1 ORDER BY id`,
      [orderId],
    );
    return PurchaseOrder.rehydrate(orderId, head.rows[0].version, head.rows[0].creditLimitCents, lines.rows);
  }

  /** Saves the whole aggregate. One version guards the header and every line. */
  async save(order: PurchaseOrder): Promise<number> {
    return this.db.transaction(async (tx) => {
      // 1. Check and bump the shared version. This also row-locks the root until commit.
      const bumped = await tx.query<{ version: number }>(
        "UPDATE orders SET version = version + 1, updated_at = now() WHERE id = $1 AND version = $2 RETURNING version",
        [order.id, order.version],
      );
      if (bumped.rowCount !== 1) {
        throw new ConcurrencyConflict(`order ${order.id} changed since version ${order.version}`);
      }

      // 2. Members have no versions of their own: replace the line set wholesale.
      const ids = order.orderLines.map((l) => l.id);
      await tx.query("DELETE FROM order_lines WHERE order_id = $1 AND NOT (id = ANY($2::text[]))", [order.id, ids]);
      for (const l of order.orderLines) {
        await tx.query(
          `INSERT INTO order_lines (id, order_id, sku, quantity, unit_price_cents)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO UPDATE SET quantity = EXCLUDED.quantity, unit_price_cents = EXCLUDED.unit_price_cents`,
          [l.id, order.id, l.sku, l.quantity, l.unitPriceCents],
        );
      }
      return bumped.rows[0]!.version;
    });
  }
}
```

Usage in the scenario from the problem section:

```typescript
// two buyers editing draft order PO-1001 (credit limit $10,000, current total $9,200)
import { ConcurrencyConflict, Db, PurchaseOrderRepository } from "./purchase-order-repository.js";

declare const db: Db; // your connection pool wrapper
const repo = new PurchaseOrderRepository(db);

const linsCopy = await repo.load("PO-1001"); // version 14
const samsCopy = await repo.load("PO-1001"); // version 14

linsCopy.changeQuantity("line-3", 12); // +$500, total $9,700: fine on its own
samsCopy.addLine({ id: "line-12", sku: "TONER-XL", quantity: 1, unitPriceCents: 60_000 }); // +$600, total $9,800

await repo.save(linsCopy); // version 14 -> 15
try {
  await repo.save(samsCopy); // expects 14, finds 15
} catch (err) {
  if (!(err instanceof ConcurrencyConflict)) throw err;
  const fresh = await repo.load("PO-1001"); // total $9,700
  // Reapplying Sam's line now throws CreditLimitExceeded, which is the correct outcome.
}
```

With per-row versions, both saves would have succeeded and the order would stand at $10,300. With one shared version, the second save fails, and the invariant is rechecked against the real current state.

For the pessimistic form, resolve any member to its root and lock the root through your [Pessimistic Offline Lock](../pessimistic-offline-lock/) manager:

```typescript
import type { Tx } from "./purchase-order-repository.js";

async function lockOrderForLine(db: Tx, locks: { acquire(type: string, id: string, owner: string, name: string): Promise<void> }, lineId: string, user: { sessionId: string; name: string }) {
  const { rows } = await db.query<{ orderId: string }>(`SELECT order_id AS "orderId" FROM order_lines WHERE id = $1`, [lineId]);
  if (!rows[0]) throw new Error(`line ${lineId} not found`);
  await locks.acquire("order", rows[0].orderId, user.sessionId, user.name); // one lock covers the whole order
  return rows[0].orderId;
}
```

## When to use

- Objects form a cluster that is loaded, edited, and saved together, such as an order and its lines or a policy and its coverages.
- Business invariants span several objects in the cluster and must be checked against a consistent state.
- You would otherwise need many fine-grained locks per business transaction, with the cost and deadlock risk that brings.
- Child objects are created and deleted often, so there is nothing stable to lock at row level.
- Your domain model already defines [Aggregates](../aggregate/) with clear roots.

## When to not use

- Members of the group are routinely edited independently by different people, and those edits do not interact. A coarse lock turns harmless parallel work into conflicts.
- The group is very large or open-ended (a customer and all their orders ever). The lock becomes a hot spot that serializes unrelated work.
- There is no clear root or the objects belong to several groups. Forcing a single owner distorts the model.
- Each object is a fully independent record with no shared invariants. Plain per-row [Optimistic Offline Lock](../optimistic-offline-lock/) is simpler.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One lock or version per business transaction instead of many. | Less concurrency: unrelated edits within a group now conflict. |
| Invariants across the group are protected. | Every write to a member must touch the root, adding a write. |
| No lock-ordering deadlocks within the group. | Members need a cheap way to find their root. |
| Inserts and deletes of children are covered. | Choosing group boundaries is a design decision that is easy to get wrong. |
| Matches DDD aggregate boundaries. | A large group becomes a contention hot spot. |

The central tension is granularity. Fine-grained locks give maximum concurrency and miss conflicts that only show up across objects; coarse-grained locks catch those conflicts and serialize work that did not need it. The right grain is the consistency boundary of the business rules. If an invariant crosses the boundary, the group is too small; if users constantly collide on unrelated members, it is too big. Aggregate design and lock design are the same decision.

## Implementation notes

- **Bump the root on every member change.** The most common bug is a code path that updates a line directly without touching the root's version. Route all writes through the aggregate's repository, or enforce it in an [Implicit Lock](../implicit-lock/).
- **Shared version object.** PoEAA's version of the optimistic form uses a shared version object referenced by every member, loaded once per session through an [Identity Map](../identity-map/). A version column on the root row is the simplest relational equivalent.
- **Check the version even when nothing changed?** If the business transaction makes a decision based on the group without writing it, increment the root version anyway (JPA names this a forced increment) or re-read it in the commit transaction to detect inconsistent reads.
- **Keep groups small.** Evans and Vernon both advise small aggregates. A smaller group gives you finer locks without giving up the invariants.
- **Map children as dependents.** [Dependent Mapping](../dependent-mapping/) suits members that have no identity outside the group, and makes "replace the children on save" straightforward.
- **Testing.** Write a test with two copies of the same aggregate that change different members, and assert that the second save fails.

## Known uses

- Jakarta Persistence (JPA) providers such as Hibernate offer `OPTIMISTIC_FORCE_INCREMENT` lock mode, used to bump a root entity's version when only its children changed.
- Domain-driven design implementations commonly put a single version on the aggregate root and treat child entities as covered by it, which is the shared-version form of this pattern.
- Document databases such as Azure Cosmos DB store an aggregate as one document with one `ETag`, which makes every write to any part of it a coarse-grained optimistic check.
- Relational database engines use intention locks on tables and pages above row locks, the system-transaction form of multiple-granularity locking.

## Related patterns

- [Optimistic Offline Lock](../optimistic-offline-lock/): the per-record mechanism; Coarse-Grained Lock widens it to a shared version.
- [Pessimistic Offline Lock](../pessimistic-offline-lock/): the per-record mechanism; Coarse-Grained Lock widens it to a root lock.
- [Implicit Lock](../implicit-lock/): makes sure every member write goes through the group's lock.
- [Aggregate](../aggregate/): the domain-driven design concept that defines the natural lock group.
- [Unit of Work](../unit-of-work/): commits the whole group in one transaction and runs the root version check.
- [Dependent Mapping](../dependent-mapping/): maps children that live and die with their root.
- [Identity Map](../identity-map/): ensures every member sees the same shared version object.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 16, "Offline Concurrency Patterns", where David Rice and Matt Foemmel describe Coarse-Grained Lock. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Coarse Grained Lock", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/coarseGrainedLock.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Chapter 6 introduces Aggregates and their consistency boundaries.
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Chapter 10, "Aggregates", covers small aggregates and concurrency.
- Jim Gray, Raymond A. Lorie, Gianfranco R. Putzolu, and Irving L. Traiger, "Granularity of Locks and Degrees of Consistency in a Shared Data Base", 1976. The origin of multiple-granularity locking.
- Hibernate ORM User Guide, "Locking". <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Microsoft, "Handling Concurrency Conflicts", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Wikipedia, "Multiple granularity locking". <https://en.wikipedia.org/wiki/Multiple_granularity_locking>
