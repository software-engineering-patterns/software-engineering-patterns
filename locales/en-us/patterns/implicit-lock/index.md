---
title: Implicit Lock
slug: implicit-lock
category: enterprise-application
kind: pattern
summary: Let the framework or a layer supertype acquire, check, and release offline locks automatically, so application developers cannot forget to lock.
aliases:
  - Automatic Locking
  - Framework-Managed Locking
tags:
  - concurrency
  - transactions
  - persistence
  - locking
  - frameworks
related:
  - optimistic-offline-lock
  - pessimistic-offline-lock
  - coarse-grained-lock
  - layer-supertype
  - data-mapper
  - unit-of-work
  - decorator
  - scoped-locking
---

# Implicit Lock

## Summary

An Implicit Lock moves the work of locking out of application code and into the framework: the mappers, the unit of work, or the transaction wrapper. Developers write ordinary "load this, change that, save" code, and the infrastructure adds the version checks of an [Optimistic Offline Lock](../optimistic-offline-lock/) or acquires and releases the locks of a [Pessimistic Offline Lock](../pessimistic-offline-lock/). A locking scheme is only as good as its weakest code path, and Implicit Lock makes sure there is no code path that skips it.

## Also known as

Automatic locking, framework-managed locking. Most object-relational mappers implement the optimistic half of it when you declare a version attribute.

## Intent

Make offline concurrency control reliable by having the framework or a common supertype apply locks on every relevant operation, instead of trusting each developer to remember on every code path.

## Problem

An order fulfillment team adopted [Pessimistic Offline Lock](../pessimistic-offline-lock/) for shipment plans, which warehouse planners edit for long stretches. The lock manager works. The trouble is the code that uses it. The "edit plan" screen acquires the lock. The "reassign carrier" endpoint, written six months later by a different developer, loads the plan directly through the mapper and saves it, never touching the lock manager. A batch job that consolidates shipments does the same. The release path is fragile too: an exception between acquiring and releasing leaves the lock dangling until it times out, and planners call support to ask why a plan has been "locked by Dana" all afternoon.

The optimistic side has the same weakness. One hand-written `UPDATE` statement without the `AND version = $n` clause, added in a hurry to fix a bug, reopens the lost-update hole that the rest of the codebase carefully closed.

The argument for this pattern in PoEAA is simple: a locking scheme that relies on developers remembering to lock is a scheme with holes, and those holes produce the rare, hard-to-reproduce data corruption bugs that nobody can trace. The problem is not the lock design; it is that applying the lock is optional.

## Context and forces

- **Locking must be universal to work.** One unprotected path is enough to lose updates or let two writers in.
- **Developers forget.** Especially in new endpoints, batch jobs, and bug fixes written under pressure.
- **Locking code is boilerplate.** Acquire, check, release, and handle failure look the same everywhere, which is exactly what frameworks are for.
- **Some decisions stay with the application.** What to lock, which lock type, and how to present a conflict are business choices.
- **Hidden behavior can surprise.** Locks that appear without being visible in code can confuse developers who did not expect them.
- **Release must be guaranteed.** Locks must be released on commit, rollback, and every exception in between.

## Solution

Put the locking logic where every relevant operation already passes through, and make it unavoidable there.

For **optimistic** locking, that place is the mapper layer. A [Layer Supertype](../layer-supertype/) for mappers (or the ORM's metadata) adds the version to every `UPDATE` and `DELETE`, increments it, and raises a concurrency exception when no row matches. The [Unit of Work](../unit-of-work/) can additionally check versions of objects that were read but not changed. Application code never writes a version check.

For **pessimistic** locking, wrap the mappers so that loading an object for editing acquires the lock first. Fowler's example is a `LockingMapper` that decorates a regular mapper and acquires an exclusive read lock in its `find` method before delegating. Pair it with a business transaction wrapper that releases every lock the session holds when the business transaction ends, whatever the outcome. Then the common case requires no locking code at all.

What stays explicit is the design: which objects are lockable, whether a type uses optimistic, pessimistic, or [Coarse-Grained Lock](../coarse-grained-lock/) semantics, and how conflicts reach the user. Implicit Lock automates the mechanics, not the policy. Implicit does not mean invisible, though: developers still need to know that a find may throw "locked by someone else" and must handle it.

Participants:

- **Locking mapper**: a [Decorator](../decorator/) or supertype around data access that acquires or checks locks on every operation.
- **Lock manager**: the offline lock store used by pessimistic locking.
- **Business transaction wrapper**: starts the business transaction, and on completion releases all locks owned by the session.
- **Version-aware supertype**: adds version checks to updates and deletes for optimistic locking.
- **Application code**: loads and saves objects normally, and handles lock exceptions.

## Structure

```mermaid
classDiagram
    class Mapper~T~ {
        <<interface>>
        +find(id) Promise~T~
        +update(entity) Promise~void~
    }
    class ShipmentPlanMapper {
        +find(id)
        +update(entity)
    }
    class LockingMapper~T~ {
        -inner Mapper~T~
        -locks LockManager
        -session Session
        +find(id)
        +update(entity)
    }
    class LockManager {
        +acquire(type, id, owner)
        +assertHeld(type, id, owner)
        +releaseAll(owner)
    }
    class BusinessTransaction {
        +run(work)
    }
    Mapper <|.. ShipmentPlanMapper
    Mapper <|.. LockingMapper
    LockingMapper o-- Mapper : decorates
    LockingMapper --> LockManager
    BusinessTransaction --> LockManager : releaseAll on finish
```

The application asks a registry for "the shipment plan mapper" and receives a `LockingMapper` wrapped around the real one. Every `find` acquires the lock before loading; every `update` verifies it is still held. `BusinessTransaction.run` guarantees release.

## Example

A shipment planning service with pessimistic offline locks applied implicitly by a mapper decorator, plus an optimistic version check applied implicitly by a mapper supertype.

```typescript
// locking.ts
export interface Session { id: string; userName: string }

export interface LockManager {
  acquire(itemType: string, itemId: string, ownerId: string, ownerName: string): Promise<void>;
  assertHeld(itemType: string, itemId: string, ownerId: string): Promise<void>;
  releaseAll(ownerId: string): Promise<void>;
}

export interface Mapper<T extends { id: string }> {
  readonly entityType: string;
  find(id: string): Promise<T>;
  update(entity: T): Promise<void>;
}

/** Decorates any mapper so that loading acquires the lock and saving verifies it. */
export class LockingMapper<T extends { id: string }> implements Mapper<T> {
  constructor(
    private readonly inner: Mapper<T>,
    private readonly locks: LockManager,
    private readonly session: Session,
  ) {}

  get entityType(): string {
    return this.inner.entityType;
  }

  async find(id: string): Promise<T> {
    await this.locks.acquire(this.entityType, id, this.session.id, this.session.userName); // lock before load
    return this.inner.find(id);
  }

  async update(entity: T): Promise<void> {
    await this.locks.assertHeld(this.entityType, entity.id, this.session.id);
    await this.inner.update(entity);
  }
}

/** Runs one business transaction; locks are always released at the end. */
export class BusinessTransaction {
  constructor(private readonly locks: LockManager, private readonly session: Session) {}

  async run<R>(work: () => Promise<R>): Promise<R> {
    try {
      return await work();
    } finally {
      await this.locks.releaseAll(this.session.id);
    }
  }
}
```

The optimistic side lives in a mapper supertype. Subclasses describe columns; the supertype writes the version check so no subclass can forget it.

```typescript
// versioned-mapper.ts
import { Mapper } from "./locking.js";

export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}
export class ConcurrencyConflict extends Error {}

export abstract class VersionedMapper<T extends { id: string; version: number }> implements Mapper<T> {
  abstract readonly entityType: string;
  protected abstract readonly table: string;
  protected abstract columns(entity: T): Record<string, unknown>;
  protected abstract fromRow(row: Record<string, unknown>): T;

  constructor(protected readonly db: Db) {}

  async find(id: string): Promise<T> {
    const { rows } = await this.db.query<Record<string, unknown>>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    if (!rows[0]) throw new Error(`${this.entityType} ${id} not found`);
    return this.fromRow(rows[0]);
  }

  async update(entity: T): Promise<void> {
    const cols = Object.entries(this.columns(entity));
    const assignments = cols.map(([name], i) => `${name} = $${i + 1}`).join(", ");
    const n = cols.length;
    const res = await this.db.query(
      `UPDATE ${this.table} SET ${assignments}, version = version + 1 WHERE id = $${n + 1} AND version = $${n + 2}`,
      [...cols.map(([, v]) => v), entity.id, entity.version],
    );
    if (res.rowCount !== 1) throw new ConcurrencyConflict(`${this.entityType} ${entity.id} was changed by someone else`);
    entity.version += 1;
  }
}

// shipment-plan-mapper.ts
import { VersionedMapper } from "./versioned-mapper.js";

export interface ShipmentPlan { id: string; version: number; carrier: string; departureDate: string; palletCount: number }

export class ShipmentPlanMapper extends VersionedMapper<ShipmentPlan> {
  readonly entityType = "shipment_plan";
  protected readonly table = "shipment_plans";

  protected columns(p: ShipmentPlan) {
    return { carrier: p.carrier, departure_date: p.departureDate, pallet_count: p.palletCount };
  }

  protected fromRow(r: Record<string, unknown>): ShipmentPlan {
    return {
      id: String(r.id),
      version: Number(r.version),
      carrier: String(r.carrier),
      departureDate: String(r.departure_date),
      palletCount: Number(r.pallet_count),
    };
  }
}
```

Wiring happens once per request, and the application code contains no locking calls at all:

```typescript
// request-scope.ts
import { BusinessTransaction, LockingMapper, LockManager, Mapper, Session } from "./locking.js";
import { Db } from "./versioned-mapper.js";
import { ShipmentPlan, ShipmentPlanMapper } from "./shipment-plan-mapper.js";

export function createRequestScope(db: Db, locks: LockManager, session: Session) {
  const plans: Mapper<ShipmentPlan> = new LockingMapper(new ShipmentPlanMapper(db), locks, session);
  return { plans, tx: new BusinessTransaction(locks, session) };
}

// reassign-carrier.ts: the endpoint that used to skip locking
export async function reassignCarrier(
  scope: ReturnType<typeof createRequestScope>,
  planId: string,
  carrier: string,
): Promise<ShipmentPlan> {
  return scope.tx.run(async () => {
    const plan = await scope.plans.find(planId); // lock acquired here, implicitly
    plan.carrier = carrier;
    await scope.plans.update(plan); // lock verified and version checked, implicitly
    return plan;
  }); // all locks released here, even on error
}
```

The new endpoint and the batch job get the same protection as the original edit screen, because the only way to reach a `ShipmentPlan` is through a mapper that locks. If another planner holds the plan, `find` throws the lock manager's "locked by" error, and the HTTP layer turns it into a 409 response with the holder's name.

## When to use

- You use offline locking anywhere, and more than one developer or code path touches the locked data.
- Your application has a clear data access layer (mappers, repositories, an ORM) through which all loads and saves pass.
- Locks must be released reliably, including on exceptions and timeouts.
- You are building a framework or platform on which other teams write business code.
- An audit or incident has already found a code path that bypassed locking.

## When to not use

- Locking decisions vary so much per use case that a generic wrapper would need a flag for every call. Keep the mechanism shared but call it explicitly.
- Some reads must not lock (reports, search results, dashboards) and your data access layer cannot tell them apart from edits. Locking every read for editing will block users for no reason; provide separate read-only mappers or query paths first.
- There is no single data access path (raw SQL in many places, several services writing the same tables). Fix that first, or the implicit lock will cover only part of the system.
- A tiny application with one developer and one edit screen, where an explicit lock call is clearer than infrastructure.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No code path can forget to lock. | Locking becomes less visible, which can surprise developers. |
| Locks are released reliably on every outcome. | Generic wrappers may lock more than needed, such as on read-only views. |
| Removes repetitive locking boilerplate. | Requires all data access to go through the framework. |
| Policy is defined once and applied uniformly. | Debugging "why is this locked?" means understanding the framework. |
| New endpoints and jobs are safe by default. | Does not decide what to lock; bad lock design is automated just as faithfully. |

The central tension is safety by default against visibility. Making locking implicit closes the holes that come from human forgetfulness, which are the most common holes in practice. The price is that locking now happens in places a reader of the business code cannot see, so a developer who calls `find` in a loop for a report may be surprised to find they hold two hundred locks. Good implementations keep the mechanism implicit and the policy explicit: lockable types are declared, read-only paths are clearly separate, and lock exceptions are documented on the data access interface.

## Implementation notes

- **Separate loading for edit from loading for view.** Offer `findForEdit` (locking) and `findForView` (not locking), or distinct mappers, so reports do not take locks.
- **Always release in `finally`.** The business transaction wrapper is the right place, much as [Scoped Locking](../scoped-locking/) ties in-process locks to scope exit. Also release on session expiry and logout.
- **Lock before load, every time.** A decorator that delegates first and locks second reintroduces the race that pessimistic locking exists to prevent.
- **Apply group locks implicitly too.** With a [Coarse-Grained Lock](../coarse-grained-lock/), the locking mapper should resolve any member to its root and lock the root, so callers never have to know the group boundaries.
- **Interceptors work.** In frameworks with method interception, an [Interceptor](../interceptor/) or [aspect-oriented programming](https://en.wikipedia.org/wiki/Aspect-oriented_programming) advice around repository methods can apply the lock. Keep the rule simple enough that people can predict it.
- **Choose the strategy per type.** A registry that maps entity types to optimistic, pessimistic, or no locking keeps policy in one place, close to the idea of [Strategized Locking](../strategized-locking/).
- **Test the bypass.** Write a test that tries to update an entity through the normal application path without having loaded it for edit, and assert that it fails.

## Known uses

- Jakarta Persistence (JPA) and Hibernate: declaring an `@Version` attribute makes the provider add version checks to every update and delete without application code.
- Entity Framework Core: properties configured as concurrency tokens are checked automatically in `SaveChanges`.
- Ruby on Rails: adding a `lock_version` column enables optimistic locking for every save of that model.
- Hibernate and JPA also let a query or `find` request a pessimistic lock mode, which the provider turns into `SELECT ... FOR UPDATE` (a system-transaction lock rather than an offline one).

## Related patterns

- [Optimistic Offline Lock](../optimistic-offline-lock/): the version-check mechanism that Implicit Lock most often automates.
- [Pessimistic Offline Lock](../pessimistic-offline-lock/): the lock-manager mechanism that Implicit Lock wraps around mappers.
- [Coarse-Grained Lock](../coarse-grained-lock/): group locks are easiest to get right when applied implicitly.
- [Layer Supertype](../layer-supertype/): a common base class where version checks are written once.
- [Data Mapper](../data-mapper/): the data access layer that a locking decorator wraps.
- [Unit of Work](../unit-of-work/): runs implicit version checks at commit and marks the business transaction boundary.
- [Decorator](../decorator/): the structural pattern behind a locking mapper.
- [Scoped Locking](../scoped-locking/): the in-process counterpart that guarantees release when a scope ends.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 16, "Offline Concurrency Patterns", where David Rice describes Implicit Lock. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Implicit Lock", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/implicitLock.html>
- Jakarta EE, "Jakarta Persistence 3.1" specification, covering version attributes and lock modes. <https://jakarta.ee/specifications/persistence/3.1/>
- Hibernate ORM User Guide, "Locking". <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Microsoft, "Handling Concurrency Conflicts", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Ruby on Rails API, "ActiveRecord::Locking::Optimistic". <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Optimistic.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Defines Decorator, the structure of a locking mapper.
- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Describes Scoped Locking and Strategized Locking.
- Wikipedia, "Optimistic concurrency control". <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
