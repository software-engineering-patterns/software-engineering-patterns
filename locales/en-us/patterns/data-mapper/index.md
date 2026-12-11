---
title: Data Mapper
slug: data-mapper
category: enterprise-application
kind: pattern
summary: A layer of mapper objects that moves data between domain objects and the database while keeping each unaware of the other.
aliases: []
tags:
  - persistence
  - object-relational-mapping
  - databases
  - orm
  - layering
related:
  - active-record
  - repository
  - unit-of-work
  - identity-map
  - domain-model
  - metadata-mapping
  - mapper
  - table-data-gateway
---

# Data Mapper

## Summary

A Data Mapper is a separate object whose only job is to transfer data between in-memory domain objects and database tables. The domain objects contain business logic and know nothing about SQL; the database schema knows nothing about the objects; the mapper translates between the two. It costs more code than putting persistence on the objects themselves, and in return it lets the domain model and the schema each take the shape that suits them.

## Intent

Separate the in-memory object model from the database schema, so that each can evolve independently and the domain logic can be written and tested without any knowledge of persistence.

## Problem

Your order domain has outgrown its tables. An order has lines; each line has a SKU (stock keeping unit), a quantity, and a unit price; prices are money values with a currency, never bare numbers; the order total is derived from its lines; and placing an order enforces rules that look at all lines together. In code you want an `Order` object that holds a list of `OrderLine` objects and uses a `Money` [value object](../value-object/).

The database, meanwhile, has an `orders` table and an `order_lines` table, prices stored as two columns (`unit_price_cents` and `currency`), and a position column to keep lines in order. Other reporting jobs read the same tables, so you cannot reshape them to suit your classes.

With [Active Record](../active-record/), each class must mirror a table, so `Money` cannot exist as a real object, `Order` cannot simply own its lines, and every test of the "an order needs at least one line" rule needs a database. The shapes no longer match. This mismatch between graphs of objects and sets of rows is the [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch), and you need somewhere to resolve it that is not inside the domain objects.

## Context and forces

- **Rich domain logic deserves plain objects.** Rules about orders should be expressible with ordinary classes, collections, and value objects, and testable in milliseconds.
- **The schema has its own constraints.** Normalization, legacy columns, reporting needs, and other consumers of the same database shape the tables.
- **Translation is real work.** Splitting value objects into columns, assembling child collections, and converting types has to happen somewhere.
- **More layers mean more code.** A mapper per aggregate is more to write and maintain than methods on the objects.
- **Persistence concerns do not disappear.** Change tracking, identity, lazy loading, and transactions still have to be handled, now outside the objects.
- **Dependencies should point inward.** Business code should not import database code; the persistence layer may depend on the domain, not the reverse.

## Solution

Introduce a mapper for each domain class or [Aggregate](../aggregate/). The mapper:

- **Loads**: runs the queries, reads the rows, and builds fully formed domain objects, including child collections and value objects.
- **Saves**: reads the state of a domain object and writes it as inserts, updates, and deletes across however many tables it spans.
- **Finds**: offers query methods such as `findById` or `findPlacedBetween` that return domain objects, not rows.

The participants are:

- **Domain objects**: plain classes with state and behavior, and no reference to the mapper or the database. They need a way to be rebuilt from stored state without running creation rules again, such as a `reconstitute` factory.
- **Data mapper**: the translator. It depends on both the domain classes and the database, and neither depends on it.
- **Database**: tables, connection, transactions.
- **Supporting patterns**, which most real mappers add: an [Identity Map](../identity-map/) so each row is loaded only once per session, a [Unit of Work](../unit-of-work/) to track what changed and write it in one transaction, [Lazy Load](../lazy-load/) for associations, and [Identity Field](../identity-field/) to link each object to its row.

The difference from its neighbors is worth spelling out. A [Table Data Gateway](../table-data-gateway/) or [Row Data Gateway](../row-data-gateway/) also hides SQL, but it hands back records shaped like the table, and the caller still builds domain objects from them. A Data Mapper hands back domain objects. A [Repository](../repository/) sits one level higher: it presents a collection-like interface in domain terms ("all overdue orders") and is usually implemented with one or more data mappers underneath. Data Mapper is a specialization of the general [Mapper](../mapper/) pattern, which connects any two subsystems that must stay ignorant of each other.

## Structure

```mermaid
classDiagram
    class Order {
        +id: string
        +customerId: string
        +lines: OrderLine[]
        +total: Money
        +addLine(sku, price, qty)
        +place(now)
        +reconstitute(state)$ Order
    }
    class OrderLine {
        +sku: string
        +unitPrice: Money
        +quantity: number
    }
    class OrderMapper {
        +findById(id) Order
        +save(order)
        -toDomain(orderRow, lineRows) Order
    }
    class Database {
        +query(sql, params)
        +transaction(work)
    }
    Order *-- OrderLine
    OrderMapper ..> Order : builds and reads
    OrderMapper --> Database : SQL
```

The application asks the mapper for an order. The mapper queries `orders` and `order_lines`, then calls `Order.reconstitute` to rebuild the object graph. The application calls domain methods on the order, which never touch the database. When it is done, it hands the order back to the mapper's `save`, which writes the order row and its lines in one transaction. Arrows point from the mapper to the domain and the database, never from the domain outward.

## Example

The domain module imports nothing from persistence.

```typescript
// domain/order.ts
export class Money {
  constructor(readonly cents: number, readonly currency: string) {
    if (!Number.isInteger(cents)) throw new Error("Money must be whole cents");
  }
  static zero(currency: string): Money {
    return new Money(0, currency);
  }
  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }
  times(quantity: number): Money {
    return new Money(this.cents * quantity, this.currency);
  }
}

export class OrderLine {
  constructor(readonly sku: string, readonly unitPrice: Money, readonly quantity: number) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be positive");
  }
  get total(): Money {
    return this.unitPrice.times(this.quantity);
  }
}

export type OrderStatus = "draft" | "placed";

export interface OrderState {
  id: string;
  customerId: string;
  currency: string;
  status: OrderStatus;
  placedAt: Date | null;
  lines: OrderLine[];
}

export class Order {
  private constructor(private state: OrderState) {}

  static create(customerId: string, currency: string): Order {
    return new Order({ id: crypto.randomUUID(), customerId, currency, status: "draft", placedAt: null, lines: [] });
  }

  // For mappers only: rebuild from storage without re-running creation rules.
  static reconstitute(state: OrderState): Order {
    return new Order({ ...state, lines: [...state.lines] });
  }

  get id(): string { return this.state.id; }
  get customerId(): string { return this.state.customerId; }
  get currency(): string { return this.state.currency; }
  get status(): OrderStatus { return this.state.status; }
  get placedAt(): Date | null { return this.state.placedAt; }
  get lines(): readonly OrderLine[] { return this.state.lines; }

  get total(): Money {
    return this.state.lines.reduce((sum, line) => sum.add(line.total), Money.zero(this.currency));
  }

  addLine(sku: string, unitPrice: Money, quantity: number): void {
    if (this.status !== "draft") throw new Error("Order is no longer editable");
    if (unitPrice.currency !== this.currency) throw new Error("Currency mismatch");
    this.state.lines.push(new OrderLine(sku, unitPrice, quantity));
  }

  place(now: Date): void {
    if (this.status !== "draft") throw new Error("Order already placed");
    if (this.state.lines.length === 0) throw new Error("Order has no lines");
    this.state.status = "placed";
    this.state.placedAt = now;
  }
}
```

The mapper lives in the persistence layer and knows both sides.

```typescript
// persistence/order-mapper.ts
import { Money, Order, OrderLine, type OrderStatus } from "../domain/order";

export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Database) => Promise<T>): Promise<T>;
}

interface OrderRow {
  id: string;
  customer_id: string;
  currency: string;
  status: OrderStatus;
  placed_at: Date | null;
}

interface OrderLineRow {
  sku: string;
  unit_price_cents: number;
  currency: string;
  quantity: number;
}

export class OrderMapper {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Order | null> {
    const [orderRow] = await this.db.query<OrderRow>(
      "SELECT id, customer_id, currency, status, placed_at FROM orders WHERE id = $1",
      [id],
    );
    if (!orderRow) return null;
    const lineRows = await this.db.query<OrderLineRow>(
      "SELECT sku, unit_price_cents, currency, quantity FROM order_lines WHERE order_id = $1 ORDER BY position",
      [id],
    );
    return this.toDomain(orderRow, lineRows);
  }

  async save(order: Order): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO orders (id, customer_id, currency, status, placed_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, placed_at = EXCLUDED.placed_at`,
        [order.id, order.customerId, order.currency, order.status, order.placedAt],
      );
      // Lines are owned by the order, so replace them wholesale.
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [order.id]);
      for (const [position, line] of order.lines.entries()) {
        await tx.query(
          "INSERT INTO order_lines (order_id, position, sku, unit_price_cents, currency, quantity) " +
            "VALUES ($1, $2, $3, $4, $5, $6)",
          [order.id, position, line.sku, line.unitPrice.cents, line.unitPrice.currency, line.quantity],
        );
      }
    });
  }

  private toDomain(row: OrderRow, lineRows: OrderLineRow[]): Order {
    return Order.reconstitute({
      id: row.id,
      customerId: row.customer_id,
      currency: row.currency,
      status: row.status,
      placedAt: row.placed_at,
      lines: lineRows.map(
        (l) => new OrderLine(l.sku, new Money(l.unit_price_cents, l.currency), l.quantity),
      ),
    });
  }
}
```

An application service ties them together, and a unit test of the domain needs no database at all:

```typescript
async function placeOrder(mapper: OrderMapper, orderId: string): Promise<void> {
  const order = await mapper.findById(orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);
  order.place(new Date());
  await mapper.save(order);
}

// In a test: pure domain, no mapper, no SQL.
const order = Order.create("cust-17", "USD");
order.addLine("SKU-RED-MUG", new Money(1_250, "USD"), 2);
order.place(new Date("2026-03-01T10:00:00Z"));
console.assert(order.total.cents === 2_500);
```

Deleting and reinserting lines keeps the mapper short. A production mapper would usually diff the lines, or rely on a [Unit of Work](../unit-of-work/) that knows exactly which ones changed.

## When to use

- The domain model is rich enough that its shape should differ from the schema: value objects, aggregates with child collections, inheritance, or computed state.
- You want to unit-test business rules quickly and without a database.
- The schema is shared, legacy, or tuned for other consumers, and your objects must not be held hostage to it.
- You follow a layered or hexagonal architecture in which the domain must not depend on infrastructure.
- You use an object-relational mapping (ORM) library that already implements the pattern, so the cost of the extra layer is mostly paid for you.

## When to not use

- Objects and tables match one-to-one and the logic is thin. [Active Record](../active-record/) gives you the same result with a fraction of the code.
- There is no domain model at all, only reports or data pipelines. Use SQL directly, or a [Table Data Gateway](../table-data-gateway/).
- The team is small, the deadline is short, and nobody will maintain a hand-written mapping layer. A half-built data mapper is worse than a clean Active Record.
- Performance-critical reads need hand-tuned SQL that returns exactly what a screen shows. Read models that skip the domain entirely (see [Command Query Responsibility Segregation](../command-query-responsibility-segregation/)) fit better.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Domain objects are plain, focused, and testable without a database | An extra layer of code, often one mapper per aggregate |
| Object model and schema evolve independently | Mapping code is repetitive and a source of subtle bugs |
| Domain does not depend on infrastructure | Encapsulation is strained: mappers need to read and rebuild private state |
| Can map awkward or legacy schemas | Real implementations need identity maps, units of work, and lazy loading |
| Persistence technology can change behind the mapper | Harder to reason about which SQL runs when, especially with an ORM |

The central tension is between independence and cost. Data Mapper buys you a domain model that owes nothing to the database, and that independence pays off exactly when the domain is complex and long-lived. For simple applications, the same independence is overhead: you pay for translation between two shapes that were the same all along. A second, quieter tension is encapsulation. The mapper must read every field and rebuild objects without running constructors' business rules, so you need a deliberate back door such as `reconstitute`, a memento, or reflection. Choose one, document it, and keep it out of application code.

## Implementation notes

- **Map aggregates, not tables.** Write one mapper per aggregate root and let it handle child tables. Mapping `order_lines` separately invites partial saves.
- **Give the domain a reconstitution path.** A static factory that accepts stored state, or a [Memento](../memento/), avoids running creation rules (such as "new orders start as drafts") on loaded data.
- **Add an identity map early.** Without one, loading the same order twice gives two objects and later conflicting writes.
- **Prefer generated mapping for large models.** Hand-written mappers are clear for a handful of classes; beyond that, use [Metadata Mapping](../metadata-mapping/) through an ORM or a code generator.
- **Be explicit about loading.** Decide per query whether associations load eagerly or through [Lazy Load](../lazy-load/), and test list screens for N+1 queries.
- **Test mappers against a real database.** Round-trip tests (save, load, compare) catch column mix-ups that type checks cannot.

## Known uses

- Hibernate and the Jakarta Persistence API (JPA) in Java map plain entity classes through an entity manager, which acts as mapper, identity map, and unit of work.
- Entity Framework Core in .NET maps plain classes through a `DbContext`.
- SQLAlchemy's ORM in Python maps plain classes to tables and keeps them free of persistence methods.
- Doctrine ORM for PHP is an explicit Data Mapper, in contrast to Laravel's Active Record style Eloquent.
- TypeORM and MikroORM for TypeScript support a Data Mapper style through repositories and an entity manager.

## Related patterns

- [Active Record](../active-record/): the main alternative, putting persistence on the domain object; simpler when shapes match.
- [Repository](../repository/): a collection-like, domain-facing interface usually built on top of data mappers.
- [Unit of Work](../unit-of-work/): tracks changed objects so mappers can write them in one transaction.
- [Identity Map](../identity-map/): ensures each row becomes exactly one object per session.
- [Lazy Load](../lazy-load/): lets mappers defer loading associations until they are used.
- [Metadata Mapping](../metadata-mapping/): describes mappings as data so that generic mappers replace hand-written ones.
- [Domain Model](../domain-model/): the kind of object model that justifies a data mapper.
- [Mapper](../mapper/): the general pattern of which Data Mapper is the persistence-specific case.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 10 defines Data Mapper; chapters 11 and 12 cover the behavioral and structural patterns that support it. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Data Mapper", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler, "OrmHate", martinfowler.com, 2012. <https://martinfowler.com/bliki/OrmHate.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Aggregates and repositories as the boundaries a mapper serves. <https://www.domainlanguage.com/ddd/>
- Harry Percival and Bob Gregory, *Architecture Patterns with Python*, O'Reilly Media, 2020. Chapter 2 inverts the ORM dependency so the domain stays persistence-ignorant. <https://www.cosmicpython.com/book/chapter_02_repository.html>
- SQLAlchemy documentation, "ORM Mapped Class Overview". <https://docs.sqlalchemy.org/en/20/orm/mapping_styles.html>
- Microsoft, "Design the infrastructure persistence layer", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- TypeORM documentation, "Active Record vs Data Mapper". <https://typeorm.io/docs/guides/active-record-data-mapper/>
- Wikipedia, "Data mapper pattern". <https://en.wikipedia.org/wiki/Data_mapper_pattern>
