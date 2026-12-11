---
title: Aggregate
slug: aggregate
category: domain-driven-design
kind: pattern
summary: Group entities and value objects into a cluster with one root that guards its invariants and is loaded, changed, and saved as a single unit.
aliases:
  - Aggregate Root
  - Consistency Boundary
tags:
  - domain-modeling
  - tactical-design
  - consistency
  - transactions
related:
  - entity
  - value-object
  - repository
  - domain-event
  - factory
  - optimistic-concurrency-control
  - saga
  - transactional-outbox
---

# Aggregate

## Summary

An aggregate is a cluster of [Entities](../entity/) and [Value Objects](../value-object/) treated as one unit for data changes. One entity is the aggregate root: outside code may hold references only to the root, and every change goes through it, so the root can enforce the rules that must always hold across the cluster. Each transaction changes one aggregate, and aggregates refer to each other by identity.

## Also known as

Aggregate Root (strictly, the root is the entry entity, and the aggregate is the whole cluster). Consistency Boundary, which describes its purpose. Not to be confused with the [Aggregator](../aggregator/) messaging pattern, which combines related messages, or with aggregate functions such as `SUM` in SQL.

## Intent

Define clear boundaries around groups of objects that must be consistent together, so that [invariants](https://en.wikipedia.org/wiki/Class_invariant) are enforced in one place, transactions stay small, and concurrent users do not corrupt each other's changes.

## Problem

A company's purchasing system lets several employees edit the same purchase order. Each order has lines (a part, a quantity, a price) and an approved spending limit. The rule is simple: the total of the lines must never exceed the approved limit.

The code models `PurchaseOrder` and `OrderLine` as separate objects, each loaded and saved on its own, and the limit check runs in the controller that adds a line. Alice opens order PO-881, limit $5,000, current total $4,200, and adds a $500 line. At the same moment, Bob opens the same order and changes the quantity on an existing line, adding $600. Each check passes against what each person saw. Both saves succeed, because they wrote different rows. The order now totals $5,300 and nobody broke a rule on their own.

There is a second, opposite failure in the same codebase. To be "safe," another team made `Supplier` hold a list of every purchase order ever placed with it, all loaded together. Saving any order now locks the supplier row, and during month-end, buyers time out waiting for each other on supplier records they never meant to change.

So the system has boundaries that are both too small (an invariant spanning order and lines is not protected) and too large (unrelated orders contend over a supplier). What it lacks is a deliberate decision about which objects must change together and which need not.

## Context and forces

- **Some rules span several objects.** "Total of lines within the limit" involves the order and all its lines.
- **Concurrency is real.** Several users and processes change data at once; checks against stale reads lie.
- **Large transactions hurt.** Locking or versioning many objects together causes contention, deadlocks, and failed saves under load.
- **Object graphs invite wandering.** If every object can navigate to every other, any change can touch anything, and nothing has a clear owner.
- **Not every rule must be immediately true.** Many cross-object rules can be satisfied within seconds instead of within the same transaction, and the business is often fine with that.
- **Distribution raises the stakes.** In a system with several databases or services, there is no cheap transaction across everything; see [Pat Helland's argument](https://www.cidrdb.org/cidr2007/papers/cidr07p15.pdf) that scalable systems must work within such boundaries.

## Solution

Cluster the entities and value objects into aggregates and define boundaries around each. Choose one entity to be the root of each aggregate, and allow external objects to hold references to the root only. Within the boundary, apply all invariants at the end of every operation. Persist and retrieve whole aggregates, through one [Repository](../repository/) per aggregate root.

Vaughn Vernon's "Effective Aggregate Design" turned this into four practical rules:

1. **Model true invariants in consistency boundaries.** The boundary is drawn around what must be consistent at the end of every transaction, not around what is conceptually "part of" something.
2. **Design small aggregates.** Most aggregates are a root entity plus a few value objects. Large clusters contend and load slowly.
3. **Reference other aggregates by identity.** A `PurchaseOrder` holds a `SupplierId`, not a `Supplier` object. This keeps boundaries explicit and lets aggregates live in different stores.
4. **Use eventual consistency outside the boundary.** One transaction modifies one aggregate. When a change must cause changes elsewhere, publish a [Domain Event](../domain-event/) and update the other aggregate in a separate transaction.

The participants are:

- **Aggregate root**: an entity with global identity, the only entry point for changes, and the guardian of invariants.
- **Internal entities**: have identity local to the aggregate (line 3 of PO-881), and are never handed out for modification.
- **Value objects**: immutable parts such as money amounts and quantities.
- **Repository**: loads and saves the whole aggregate atomically, usually with a version number for [Optimistic Concurrency Control](../optimistic-concurrency-control/).
- **Domain events**: announce changes that other aggregates or contexts react to.

## Structure

```mermaid
classDiagram
    direction LR
    class PurchaseOrder {
        <<aggregate root>>
        +PurchaseOrderId id
        +SupplierId supplierId
        -Money approvedLimit
        -int version
        +addLine(partNumber, quantity, unitPrice)
        +changeQuantity(lineNo, quantity)
        +submit()
        -assertWithinLimit()
    }
    class OrderLine {
        <<entity>>
        +int lineNo
        +string partNumber
        +int quantity
        +Money unitPrice
    }
    class Money {
        <<value object>>
    }
    class Supplier {
        <<separate aggregate root>>
        +SupplierId id
    }
    PurchaseOrder "1" *-- "many" OrderLine
    OrderLine --> Money
    PurchaseOrder ..> Supplier : references by id only
```

`PurchaseOrder` owns its lines; nothing outside can reach an `OrderLine` except through the root. Every operation that could affect the total runs through the root, which checks the limit before returning. The supplier is a separate aggregate referenced by ID, so changing an order never loads or locks the supplier. The `version` field lets the repository detect concurrent saves of the same order.

## Example

```typescript
export class Money {
  private constructor(readonly cents: number, readonly currency: string) {}
  static of(cents: number, currency = "USD"): Money {
    if (!Number.isInteger(cents)) throw new Error("Money must be whole cents");
    return new Money(cents, currency);
  }
  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }
  times(quantity: number): Money {
    return new Money(this.cents * quantity, this.currency);
  }
  greaterThan(other: Money): boolean {
    return this.cents > other.cents;
  }
}

class OrderLine {
  constructor(
    readonly lineNo: number,
    readonly partNumber: string,
    private _quantity: number,
    readonly unitPrice: Money,
  ) {}
  get quantity(): number { return this._quantity; }
  get subtotal(): Money { return this.unitPrice.times(this._quantity); }
  // Only the root calls this; the class is not exported.
  setQuantity(quantity: number): void { this._quantity = quantity; }
}

export class LimitExceededError extends Error {
  constructor(orderId: string, total: Money, limit: Money) {
    super(`Purchase order ${orderId} would total ${total.cents} cents, over its limit of ${limit.cents}`);
    this.name = "LimitExceededError";
  }
}

export type PurchaseOrderEvent =
  | { type: "PurchaseOrderSubmitted"; orderId: string; supplierId: string; totalCents: number };

type Status = "draft" | "submitted";

export interface PurchaseOrderView {
  id: string;
  supplierId: string;
  status: Status;
  totalCents: number;
  lines: ReadonlyArray<{ lineNo: number; partNumber: string; quantity: number; unitPriceCents: number }>;
}

export class PurchaseOrder {
  private readonly lines: OrderLine[] = [];
  private status: Status = "draft";
  private readonly events: PurchaseOrderEvent[] = [];

  constructor(
    readonly id: string,
    readonly supplierId: string, // a reference by identity, not a Supplier object
    private readonly approvedLimit: Money,
    public version = 0,
  ) {}

  addLine(partNumber: string, quantity: number, unitPrice: Money): void {
    this.ensureDraft();
    if (quantity <= 0) throw new Error("Quantity must be positive");
    const lineNo = this.lines.length + 1;
    this.lines.push(new OrderLine(lineNo, partNumber, quantity, unitPrice));
    this.assertWithinLimit(() => this.lines.pop());
  }

  changeQuantity(lineNo: number, quantity: number): void {
    this.ensureDraft();
    const line = this.lines.find((l) => l.lineNo === lineNo);
    if (!line) throw new Error(`No line ${lineNo} on ${this.id}`);
    if (quantity <= 0) throw new Error("Quantity must be positive");
    const previous = line.quantity;
    line.setQuantity(quantity);
    this.assertWithinLimit(() => line.setQuantity(previous));
  }

  submit(): void {
    this.ensureDraft();
    if (this.lines.length === 0) throw new Error("Cannot submit an empty purchase order");
    this.status = "submitted";
    this.events.push({ type: "PurchaseOrderSubmitted", orderId: this.id, supplierId: this.supplierId, totalCents: this.total.cents });
  }

  get total(): Money {
    return this.lines.reduce((sum, line) => sum.add(line.subtotal), Money.of(0, this.approvedLimit.currency));
  }

  // Outsiders get a read-only view, never the internal OrderLine objects.
  view(): PurchaseOrderView {
    return {
      id: this.id, supplierId: this.supplierId, status: this.status, totalCents: this.total.cents,
      lines: this.lines.map((l) => ({ lineNo: l.lineNo, partNumber: l.partNumber, quantity: l.quantity, unitPriceCents: l.unitPrice.cents })),
    };
  }

  pullEvents(): PurchaseOrderEvent[] {
    return this.events.splice(0, this.events.length);
  }

  private assertWithinLimit(undo: () => void): void {
    const total = this.total;
    if (total.greaterThan(this.approvedLimit)) {
      undo(); // leave the aggregate exactly as it was
      throw new LimitExceededError(this.id, total, this.approvedLimit);
    }
  }

  private ensureDraft(): void {
    if (this.status !== "draft") throw new Error(`Purchase order ${this.id} is ${this.status}`);
  }
}
```

The repository saves the whole aggregate with a version check. That is what turns Alice and Bob's race into a clean conflict instead of a silent rule violation.

```typescript
export class ConcurrencyConflictError extends Error {}

export interface PurchaseOrderRepository {
  findById(id: string): Promise<PurchaseOrder | undefined>;
  // Saves root, lines, and pending events atomically if the stored version still equals order.version.
  save(order: PurchaseOrder): Promise<void>;
}

export class AddLineHandler {
  constructor(private readonly orders: PurchaseOrderRepository) {}

  async handle(cmd: { orderId: string; partNumber: string; quantity: number; unitPriceCents: number }): Promise<void> {
    const order = await this.orders.findById(cmd.orderId);
    if (!order) throw new Error(`Unknown purchase order ${cmd.orderId}`);
    order.addLine(cmd.partNumber, cmd.quantity, Money.of(cmd.unitPriceCents));
    await this.orders.save(order); // one aggregate per transaction
  }
}

// What happens to Alice and Bob now:
// 1. Both load PO-881 at version 7 (total $4,200, limit $5,000).
// 2. Alice adds a $500 line; the root checks $4,700 <= $5,000 and her save moves it to version 8.
// 3. Bob raises a quantity by $600; his in-memory check passes against version 7,
//    but save() finds version 8 in storage and throws ConcurrencyConflictError.
// 4. Bob's client reloads (total $4,700) and retries: the root now rejects $5,300 with LimitExceededError.
```

Reacting to submission happens outside the aggregate. A handler listening for `PurchaseOrderSubmitted` updates the supplier's open-commitments figure in its own transaction. If the supplier update fails, it is retried; the purchase order does not wait for it, and it never locks the supplier.

```typescript
interface SupplierRepository {
  findById(id: string): Promise<{ recordCommitment(cents: number, orderId: string): void } | undefined>;
  save(supplier: unknown): Promise<void>;
}

export async function onPurchaseOrderSubmitted(
  event: Extract<PurchaseOrderEvent, { type: "PurchaseOrderSubmitted" }>,
  suppliers: SupplierRepository,
): Promise<void> {
  const supplier = await suppliers.findById(event.supplierId);
  if (!supplier) return;
  supplier.recordCommitment(event.totalCents, event.orderId); // idempotent per orderId
  await suppliers.save(supplier);
}
```

In production you would store the events in the same transaction as the order, using a [Transactional Outbox](../transactional-outbox/), so an event is never lost if the process crashes between saving and publishing.

## When to use

- You have a [Domain Model](../domain-model/) with invariants that span several objects and must hold after every change.
- Several users or processes modify the same business objects concurrently.
- You need clear rules for what a transaction may touch, particularly as the system grows or becomes distributed.
- You want each repository, event stream, or service to own well-defined units of data. Aggregates are the natural unit for [Event Sourcing](../event-sourcing/) streams.
- Object graphs have grown so connected that any change seems to load and lock half the database.

## When to not use

- For simple CRUD screens with no cross-object invariants; a [Transaction Script](../transaction-script/) or [Active Record](../active-record/) is less ceremony.
- For read models, reports, and search. Query them directly, or build projections with [CQRS](../command-query-responsibility-segregation/); loading aggregates to display lists is slow and pointless.
- When a rule truly must hold across many instances at once (for example, "usernames are globally unique") and you try to force it into one huge aggregate. Use a database constraint, a reservation aggregate, or a [Domain Service](../domain-service/) with a dedicated check.
- When the business cannot tolerate any delay between related changes and those changes cannot share a boundary. Revisit the model or accept a larger boundary knowingly, instead of pretending small aggregates are free.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Invariants are enforced in exactly one place | Choosing boundaries is hard and mistakes are costly to undo |
| Small, predictable transactions with little contention | Cross-aggregate rules become eventually consistent |
| Clear unit for persistence, caching, events, and sharding | More events, handlers, and failure modes to manage |
| Concurrent edits fail loudly instead of corrupting data | Some queries need projections instead of navigation |
| Boundaries map well onto services and databases | Developers used to rich object graphs find ID references awkward |

The central tension is between consistency and concurrency. A larger aggregate can enforce more rules atomically, but it is loaded more often, locked more often, and conflicts more often. A smaller aggregate scales and stays fast, but pushes rules into eventual consistency, with events and compensations. Vernon's advice is to start small and enlarge a boundary only when a true invariant demands it, and to ask domain experts how quickly a cross-aggregate rule really needs to be satisfied. The answer is often "within a few minutes is fine."

## Implementation notes

- **Find invariants first.** Ask "what must be true after every single change?" Those rules, and only those, define the boundary.
- **Keep internals private.** Do not export internal entity classes or return mutable collections. Return copies or read-only views.
- **One repository per aggregate root.** There is no `OrderLineRepository`.
- **Version the root.** Increment a version on every save of any part of the aggregate, and check it, so changes to lines also conflict correctly.
- **Leave the aggregate valid on failure.** Validate before mutating, or undo as the example does, so a thrown error never leaves half-applied state in memory.
- **Coordinate across aggregates with events.** Use handlers for simple reactions and a [Saga](../saga/) or [Process Manager](../process-manager/) for multi-step workflows with compensation.
- **Watch the size.** Aggregates with thousands of children (all comments on a post, all transactions on an account) usually signal a missing aggregate. Model the children as their own aggregates referencing the parent by ID.
- **Do not confuse it with [Unit of Work](../unit-of-work/).** A unit of work tracks changes within a business transaction; the aggregate defines what that transaction should be allowed to change.

## Known uses

- Evans's *Domain-Driven Design* uses a purchase order with an approved limit and line items to illustrate aggregate invariants, and the cargo shipping example for boundaries.
- Vernon's "Effective Aggregate Design" essays and *Implementing Domain-Driven Design* use a Scrum product backlog to show why large aggregates fail under concurrency.
- Event-sourcing databases such as EventStoreDB (now KurrentDB) organize streams per aggregate instance, and frameworks such as Axon Framework (Java) build their command model around aggregates.
- Microsoft's eShopOnContainers reference application models `Order` as an aggregate root with order items in its ordering microservice.

## Related patterns

- [Entity](../entity/): the root and any internal objects with identity.
- [Value Object](../value-object/): the immutable parts that make aggregates small and safe.
- [Repository](../repository/): loads and saves whole aggregates, one repository per root.
- [Factory](../factory/): creates complex aggregates in a valid initial state.
- [Domain Event](../domain-event/): how aggregates announce changes that others react to.
- [Optimistic Concurrency Control](../optimistic-concurrency-control/): detects concurrent saves of the same aggregate.
- [Saga](../saga/): coordinates long-running work across several aggregates or services.
- [Transactional Outbox](../transactional-outbox/): publishes an aggregate's events reliably with its state change.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 6, "The Life Cycle of a Domain Object". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, "Effective Aggregate Design", parts I to III, 2011. <https://www.dddcommunity.org/library/vernon_2011/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 10, "Aggregates". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, "DDD_Aggregate", martinfowler.com, 2013. <https://martinfowler.com/bliki/DDD_Aggregate.html>
- Pat Helland, "Life beyond Distributed Transactions: an Apostate's Opinion", Conference on Innovative Data Systems Research (CIDR), 2007. <https://www.cidrdb.org/cidr2007/papers/cidr07p15.pdf>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Microsoft, "Design a microservice domain model", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft, "Using tactical DDD to design microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021.
