---
title: Dependent Mapping
slug: dependent-mapping
category: enterprise-application
kind: pattern
summary: Let the owner's mapper load and save a child class that has no identity of its own, so the child never needs a mapper, an identity field, or separate change tracking.
aliases:
  - Owned Collection
  - Element Collection
tags:
  - object-relational-mapping
  - persistence
  - aggregates
  - relational-databases
related:
  - foreign-key-mapping
  - embedded-value
  - aggregate
  - data-mapper
  - unit-of-work
  - identity-field
  - value-object
  - optimistic-offline-lock
---

# Dependent Mapping

## Summary

Dependent Mapping puts one class in charge of persisting another. The dependent (an order line, a route stop, an invoice item) belongs to exactly one owner and has no meaning on its own, so it gets no mapper, no [Identity Field](../identity-field/) of its own, and no entry in the identity map. The owner's mapper loads the dependents with the owner and, on save, usually deletes and rewrites them wholesale.

## Also known as

Owned collection or element collection. The Java Persistence API calls a collection of embeddable dependents an `@ElementCollection`, and Entity Framework Core calls them owned entity types when mapped with `OwnsMany`.

## Intent

Simplify persistence for objects that are only ever reached through a single owner, by making the owner responsible for their whole lifecycle in the database.

## Problem

A purchasing system has purchase orders, and each order has lines: a SKU, a quantity, and a unit price. A line is meaningless outside its order. Nobody looks up "line 3" directly, no other object holds a reference to it, and when the order is deleted, its lines go with it.

If you map lines like any other entity, you pay for machinery they do not need. Each line gets a surrogate key, a mapper, a slot in the identity map, and registration with the [Unit of Work](../unit-of-work/) for every insert, update, and delete. Code that edits a quantity has to remember to mark the line dirty. Code that removes a line has to mark it for deletion. When a buyer reorders lines, deletes two, and adds one, the mapper must work out a precise sequence of updates and deletes across rows. Every one of those steps is a place for a bug, and none of them serves a real requirement, because the only thing anyone ever does with the lines is load and save them along with the order.

## Context and forces

- **The child has one owner, for life.** It is never shared, never moved to another owner, and never referenced from elsewhere.
- **The child is read and written through the owner.** No query, screen, or service loads it alone.
- **Precise change tracking is costly.** Tracking each child's dirty state separately multiplies mapper code and Unit of Work entries.
- **Wholesale rewrites cost writes.** Deleting and reinserting every line on each save does more I/O than strictly needed.
- **Consistency rules span the owner and children.** An order's total, line limits, or credit checks involve all the lines at once, so they should change together.
- **Other code will be tempted to reach in.** If something outside the owner holds a reference to a dependent, the wholesale save can silently invalidate it.

## Solution

Give the owner's mapper all responsibility for the dependents.

- **Loading.** When the owner loads, the mapper loads its dependents in the same operation, either with a join or with a second query keyed by the owner's ID, and builds them as plain objects inside the owner.
- **Saving.** When the owner is inserted, the mapper inserts its dependents. When the owner is updated, the mapper deletes all of the owner's dependent rows and inserts the current ones. When the owner is deleted, the dependents are deleted too, typically by a cascading foreign key.
- **Change tracking.** Dependents are not registered with the Unit of Work. Any change to a dependent goes through a method on the owner, which marks the owner dirty. The owner is the unit of persistence.
- **Identity.** Dependent rows need a key in the database, but it can be derived: the owner's key plus a position or line number. No in-memory identity is required, which makes dependents good candidates for immutable [Value Objects](../value-object/).

Participants:

- **Owner** (`PurchaseOrder`), an entity with an identity field.
- **Dependent** (`OrderLine`), reachable only through the owner.
- **Owner mapper**, which reads and writes both tables.

The pattern is the persistence side of a domain-driven design [Aggregate](../aggregate/): the owner is the aggregate root, and dependents are internals that the outside world may not reference.

## Structure

```mermaid
classDiagram
  class PurchaseOrder {
    +id: number
    +supplierId: number
    +version: number
    +lines: OrderLine[]
    +addLine()
    +changeQuantity()
    +removeLine()
  }
  class OrderLine {
    +sku: string
    +quantity: number
    +unitPriceCents: number
  }
  class PurchaseOrderMapper {
    +find(id)
    +insert(order)
    +update(order)
  }
  PurchaseOrder *-- "0..*" OrderLine : owns
  PurchaseOrderMapper ..> PurchaseOrder : loads and saves
  PurchaseOrderMapper ..> OrderLine : loads and saves
```

The composition diamond is the important part: a line exists only inside its order. There is no `OrderLineMapper`. In the database, `purchase_order_lines` has a foreign key to `purchase_orders` with `ON DELETE CASCADE` and a primary key of `(order_id, line_no)`, where `line_no` is the position the mapper assigns on save.

## Example

Lines are immutable values. Every change goes through the order, which tracks its own dirty flag. The mapper rewrites the lines inside the same transaction that updates the header, and uses a version column to detect concurrent edits.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class OrderLine {
  constructor(
    readonly sku: string,
    readonly quantity: number,
    readonly unitPriceCents: number,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("quantity must be a positive integer");
  }

  get totalCents(): number {
    return this.quantity * this.unitPriceCents;
  }
}

class PurchaseOrder {
  private dirty = false;

  constructor(
    readonly id: number,
    readonly supplierId: number,
    readonly version: number,
    private lines: OrderLine[],
  ) {}

  get items(): readonly OrderLine[] {
    return this.lines;
  }

  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.totalCents, 0);
  }

  get isDirty(): boolean {
    return this.dirty;
  }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    if (this.lines.length >= 200) throw new Error("an order holds at most 200 lines");
    this.lines = [...this.lines, new OrderLine(sku, quantity, unitPriceCents)];
    this.dirty = true;
  }

  changeQuantity(sku: string, quantity: number): void {
    this.lines = this.lines.map((l) => (l.sku === sku ? new OrderLine(l.sku, quantity, l.unitPriceCents) : l));
    this.dirty = true;
  }

  removeLine(sku: string): void {
    this.lines = this.lines.filter((l) => l.sku !== sku);
    this.dirty = true;
  }
}

type OrderRow = { id: number; supplier_id: number; version: number };
type LineRow = { sku: string; quantity: number; unit_price_cents: number };

class PurchaseOrderMapper {
  constructor(private readonly db: Sql) {}

  async find(id: number): Promise<PurchaseOrder | undefined> {
    const [row] = await this.db.query<OrderRow>(
      "SELECT id, supplier_id, version FROM purchase_orders WHERE id = $1",
      [id],
    );
    if (!row) return undefined;
    const lines = await this.db.query<LineRow>(
      "SELECT sku, quantity, unit_price_cents FROM purchase_order_lines WHERE order_id = $1 ORDER BY line_no",
      [id],
    );
    return new PurchaseOrder(
      row.id,
      row.supplier_id,
      row.version,
      lines.map((l) => new OrderLine(l.sku, l.quantity, l.unit_price_cents)),
    );
  }

  async update(order: PurchaseOrder): Promise<void> {
    if (!order.isDirty) return;
    await this.db.transaction(async (tx) => {
      const bumped = await tx.query<{ id: number }>(
        "UPDATE purchase_orders SET version = version + 1, total_cents = $3 WHERE id = $1 AND version = $2 RETURNING id",
        [order.id, order.version, order.totalCents],
      );
      if (bumped.length === 0) throw new Error(`Purchase order ${order.id} was changed by someone else`);

      // Dependents have no identity to track, so replace them wholesale.
      await tx.query("DELETE FROM purchase_order_lines WHERE order_id = $1", [order.id]);
      await this.insertLines(tx, order);
    });
  }

  private async insertLines(tx: Sql, order: PurchaseOrder): Promise<void> {
    const lines = order.items;
    if (lines.length === 0) return;
    await tx.query(
      `INSERT INTO purchase_order_lines (order_id, line_no, sku, quantity, unit_price_cents)
       SELECT $1, n, sku, qty, price
         FROM unnest($2::int[], $3::text[], $4::int[], $5::int[]) AS t(n, sku, qty, price)`,
      [
        order.id,
        lines.map((_, i) => i + 1),
        lines.map((l) => l.sku),
        lines.map((l) => l.quantity),
        lines.map((l) => l.unitPriceCents),
      ],
    );
  }
}

// Usage: a buyer edits a draft order.
export async function reviseDraft(db: Sql, orderId: number): Promise<number> {
  const mapper = new PurchaseOrderMapper(db);
  const order = await mapper.find(orderId);
  if (!order) throw new Error(`No purchase order ${orderId}`);

  order.changeQuantity("BOLT-M8-50", 400);
  order.removeLine("WASHER-M8");
  order.addLine("NUT-M8", 400, 4);

  await mapper.update(order);
  return order.totalCents;
}
```

Notice what is missing. There is no `OrderLineMapper`, no line IDs in memory, and no per-line dirty flags. The order guards its own invariants (the 200-line limit, positive quantities) and the mapper treats the whole order as one unit. The version check on the header row also protects the lines, because no one can rewrite lines without bumping the header; that is a small instance of [Optimistic Offline Lock](../optimistic-offline-lock/) applied at the owner level.

## When to use

- Child objects have exactly one owner for their entire life: order lines, invoice items, route stops, recipe ingredients, address history entries.
- Nothing outside the owner holds a reference to a child, and no query loads children without their owner.
- Collections are small to moderate, so rewriting them on save is cheap.
- You are modeling a DDD aggregate and want the persistence boundary to match the consistency boundary.
- The children are naturally values, and you would like to make them immutable.

## When to not use

- Other objects need to reference the child directly, for example a shipment that points at specific order lines. The child now needs its own identity; map it with [Foreign Key Mapping](../foreign-key-mapping/).
- The collection is large (thousands of rows) or changes one element at a time at a high rate. Delete-and-reinsert generates heavy write traffic and lock contention; track changes per row instead.
- Child rows are the target of other tables' foreign keys or of audit triggers that treat delete-and-insert as real deletions.
- The "child" is a single value with a few fields rather than a collection. [Embedded Value](../embedded-value/) stores it in the owner's row with no second table.
- Reports and other services query the children heavily on their own. They will see line numbers churn on every save, which can break their assumptions.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One mapper per aggregate; no mappers, identity fields, or identity-map entries for children. | Every save of the owner rewrites all of its children, even if one changed. |
| Change tracking collapses to a single dirty flag on the owner. | Children cannot be referenced from outside, which must be enforced by convention or design. |
| Dependents can be immutable values, which removes a class of aliasing bugs. | Row-level history and triggers see deletes and inserts rather than updates. |
| Owner-level locking protects the whole aggregate consistently. | Line numbers or positions are reassigned on save, so they are not stable identifiers. |
| Loading and saving align with the domain's consistency boundary. | Large collections make the wholesale approach slow. |

The central tension is precision against simplicity. Tracking each child row individually gives you minimal writes and stable row identities, and it costs a lot of code and a lot of bugs. Dependent Mapping gives up that precision on purpose: the owner is the only thing with identity, and its children are rewritten as a block. The bet pays off when children are small in number, private to their owner, and always handled together, which is exactly the shape of a well-designed aggregate.

## Implementation notes

- **Route all changes through the owner.** Expose the collection as read-only (`readonly OrderLine[]`) and give the owner methods for edits. If callers can push into the array, the owner cannot know it is dirty.
- **Make dependents immutable** when you can. Replacing a line rather than mutating it means no stale reference can change it behind the owner's back.
- **Diff instead of rewrite** if the collection grows. You can keep Dependent Mapping's ownership rules and still compute inserts, updates, and deletes by comparing with a snapshot taken at load time.
- **Use cascading deletes** on the dependent table's foreign key so that deleting the owner cannot leave orphans.
- **Nest carefully.** A dependent can own dependents of its own (a route stop with its delivery windows). The root mapper handles all levels, so keep the depth shallow.
- **Test with a round trip.** Load an owner, change it, save, reload, and compare. That catches ordering bugs and forgotten columns faster than unit tests of the mapper's SQL.

## Known uses

- The Java Persistence API's `@ElementCollection` maps a collection of basic or embeddable values to a collection table owned by the entity, with no separate entity identity. For unordered collections without a key, Hibernate generally recreates the collection rows when they change, which is the same delete-and-reinsert strategy.
- Entity Framework Core's owned entity types with `OwnsMany` store owned collections in a separate table, loaded and saved through the owner.
- Document databases such as MongoDB embed child arrays inside the parent document, which gives the same ownership semantics with a different storage layout.

## Related patterns

- [Aggregate](../aggregate/): the domain-driven design concept that Dependent Mapping implements in the persistence layer.
- [Foreign Key Mapping](../foreign-key-mapping/): the general mapping for children that have their own identity and can move between owners.
- [Embedded Value](../embedded-value/): stores a single dependent value in the owner's own row instead of a child table.
- [Value Object](../value-object/): the natural shape for dependents, since they need no identity.
- [Identity Field](../identity-field/): required by the owner, not by its dependents.
- [Unit of Work](../unit-of-work/): tracks the owner only; dependents are never registered.
- [Data Mapper](../data-mapper/): the owner's data mapper does all the work.
- [Optimistic Offline Lock](../optimistic-offline-lock/): a version on the owner protects the whole collection.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The source of the pattern. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Dependent Mapping", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/dependentMapping.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Defines aggregates, the domain-side counterpart of this pattern. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Practical guidance on aggregate design and persistence.
- Microsoft, "Owned Entity Types", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/modeling/owned-entities>
- Hibernate ORM User Guide, "Collections". <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Jakarta Persistence specification. <https://jakarta.ee/specifications/persistence/>
- Wikipedia, "Object composition". <https://en.wikipedia.org/wiki/Object_composition>
