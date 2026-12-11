---
title: Active Record
slug: active-record
category: enterprise-application
kind: pattern
summary: A domain object that wraps one database row, holds the business logic for that data, and knows how to load, save, and delete itself.
aliases: []
tags:
  - persistence
  - object-relational-mapping
  - databases
  - orm
related:
  - data-mapper
  - row-data-gateway
  - domain-model
  - transaction-script
  - identity-field
  - repository
  - table-data-gateway
  - layer-supertype
---

# Active Record

## Summary

An Active Record is an object that corresponds to one row in a database table. Its fields mirror the columns, it carries the business rules that operate on that data, and it has methods such as `save`, `delete`, and static finders that read and write the row directly. It is the simplest way to put behavior and persistence in the same place, which is exactly why it is so popular and exactly where its limits come from.

## Intent

Give each row of a table an object that both behaves like a domain object and persists itself, so that simple, table-shaped business logic needs no separate mapping layer.

## Problem

You are building the order-management part of a small online shop. There is an `orders` table with an id, a customer id, a status, a total in cents, and a placement timestamp. The business rules are modest: an order can only be placed while it is a draft, it must have a positive total, and a placed order can be canceled within a time window.

If you write these rules as standalone procedures (see [Transaction Script](../transaction-script/)), each procedure loads a row into a loose record, checks some fields, and writes an `UPDATE`. After a few months you have a dozen scripts that each reimplement "is this order still a draft?" in slightly different ways, and the SQL for the `orders` table is scattered across all of them.

If you go the other way and build a full [Domain Model](../domain-model/) with a separate [Data Mapper](../data-mapper/), you write two classes for every table, plus mapping code to copy fields back and forth, for objects whose shape is already identical to the table. That is a lot of ceremony for a schema with a one-to-one match between rows and objects.

You want one obvious home for the rules about an order, and one obvious home for the SQL about the `orders` table, and for a model this simple you would like those to be the same home.

## Context and forces

- **The domain logic is simple and table-shaped.** Each class corresponds closely to one table, and most rules concern a single row at a time.
- **Developer speed matters.** Create, read, update, delete (CRUD) screens make up most of the application, and you want them quick to build and easy to read.
- **Discoverability matters.** A newcomer should find everything about orders in one file: fields, rules, and queries.
- **Coupling to the schema is a cost.** Tying domain objects to table structure makes schema changes ripple into business code and makes the business code hard to test without a database.
- **Complex domains strain the pattern.** Inheritance, collections, value objects, and rules that span many objects do not map neatly onto "one object per row".
- **The [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) is real** but small when the object model is deliberately kept close to the relational one.

## Solution

Create a class per table. Each instance represents one row. The class has:

- **Fields** that correspond one-to-one with the table's columns, usually with light type conversion (timestamps to `Date`, integers to enums).
- **Finders**, usually static methods such as `find(id)` or `findOpenForCustomer(customerId)`, that run SQL and return instances.
- **Persistence methods** on the instance: `save` (insert or update, depending on whether the object has an id yet) and `delete`.
- **Domain logic**: methods such as `place()` or `cancel()` that enforce the business rules and change the fields.

The participants are:

- **Active Record class**: the combination of data, behavior, and persistence for one table.
- **Database connection**: a shared connection or pool that the records use, often held in a [Registry](../registry/) or set once at startup.
- **Layer supertype (optional)**: a [Layer Supertype](../layer-supertype/) that implements the generic parts of `save`, `delete`, and `find` once, so each concrete record only declares its table and columns. Every Active Record framework is essentially a very capable layer supertype.

Martin Fowler's definition in *Patterns of Enterprise Application Architecture* is the key distinction from its neighbors: an Active Record is a [Row Data Gateway](../row-data-gateway/) with domain logic added. A Row Data Gateway also wraps one row and knows how to save it, but it is deliberately dumb: it holds no business rules. Once you put `place()` and `cancel()` on the gateway, it has become an Active Record.

## Structure

```mermaid
classDiagram
    class Order {
        +id: number | null
        +customerId: number
        +status: OrderStatus
        +totalCents: number
        +placedAt: Date | null
        +find(id)$ Order
        +findOpenForCustomer(customerId)$ Order[]
        +place(now)
        +cancel(now)
        +save()
        +delete()
    }
    class Database {
        +query(sql, params) Row[]
    }
    class orders_table {
        id
        customer_id
        status
        total_cents
        placed_at
    }
    Order --> Database : uses
    Database --> orders_table : reads and writes
```

Application code calls a static finder, which runs a `SELECT`, builds an `Order` from each row, and returns it. The application then calls domain methods such as `place()`, which validate and change fields in memory. Finally it calls `save()`, which issues an `INSERT` or `UPDATE` for that single row. The class is both the domain concept and the table's spokesperson.

## Example

The example uses a minimal database interface in the shape of common Node.js drivers, so the persistence code is visible. A framework would generate most of this for you.

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

let database: Database | undefined;

export function configureDatabase(db: Database): void {
  database = db;
}

function db(): Database {
  if (!database) throw new Error("Database not configured");
  return database;
}

type OrderStatus = "draft" | "placed" | "canceled";

interface OrderRow {
  id: number;
  customer_id: number;
  status: OrderStatus;
  total_cents: number;
  placed_at: Date | null;
}

const CANCELLATION_WINDOW_MS = 30 * 60 * 1000;

export class Order {
  id: number | null = null;
  status: OrderStatus = "draft";
  totalCents = 0;
  placedAt: Date | null = null;

  constructor(public readonly customerId: number) {}

  // Finders

  static async find(id: number): Promise<Order | null> {
    const rows = await db().query<OrderRow>(
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders WHERE id = $1",
      [id],
    );
    return rows[0] ? Order.fromRow(rows[0]) : null;
  }

  static async findOpenForCustomer(customerId: number): Promise<Order[]> {
    const rows = await db().query<OrderRow>(
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders " +
        "WHERE customer_id = $1 AND status <> 'canceled' ORDER BY id",
      [customerId],
    );
    return rows.map((row) => Order.fromRow(row));
  }

  private static fromRow(row: OrderRow): Order {
    const order = new Order(row.customer_id);
    order.id = row.id;
    order.status = row.status;
    order.totalCents = row.total_cents;
    order.placedAt = row.placed_at;
    return order;
  }

  // Domain logic

  addItem(unitPriceCents: number, quantity: number): void {
    if (this.status !== "draft") throw new Error("Only draft orders can change");
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    this.totalCents += unitPriceCents * quantity;
  }

  place(now: Date = new Date()): void {
    if (this.status !== "draft") throw new Error(`Order ${this.id} is already ${this.status}`);
    if (this.totalCents <= 0) throw new Error("Cannot place an empty order");
    this.status = "placed";
    this.placedAt = now;
  }

  cancel(now: Date = new Date()): void {
    if (this.status !== "placed" || !this.placedAt) throw new Error("Only placed orders can be canceled");
    if (now.getTime() - this.placedAt.getTime() > CANCELLATION_WINDOW_MS) {
      throw new Error("Cancellation window has closed");
    }
    this.status = "canceled";
  }

  // Persistence

  async save(): Promise<void> {
    if (this.id === null) {
      const [row] = await db().query<{ id: number }>(
        "INSERT INTO orders (customer_id, status, total_cents, placed_at) " +
          "VALUES ($1, $2, $3, $4) RETURNING id",
        [this.customerId, this.status, this.totalCents, this.placedAt],
      );
      this.id = row.id;
    } else {
      await db().query(
        "UPDATE orders SET status = $2, total_cents = $3, placed_at = $4 WHERE id = $1",
        [this.id, this.status, this.totalCents, this.placedAt],
      );
    }
  }

  async delete(): Promise<void> {
    if (this.id === null) return;
    await db().query("DELETE FROM orders WHERE id = $1", [this.id]);
    this.id = null;
  }
}
```

Using it reads like plain object code, which is the whole appeal:

```typescript
async function checkout(customerId: number, cart: { priceCents: number; quantity: number }[]) {
  const order = new Order(customerId);
  for (const item of cart) order.addItem(item.priceCents, item.quantity);
  order.place();
  await order.save(); // INSERT, assigns order.id
  return order.id;
}

async function cancelOrder(orderId: number): Promise<void> {
  const order = await Order.find(orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);
  order.cancel();
  await order.save(); // UPDATE
}
```

Notice what the `Order` class knows: its business rules, its table name, its column names, its SQL dialect, and where the connection lives. That is a lot of responsibilities for one class. For a model like this one, it is a fair price for having everything in one place. Note also that `id` doubles as the "is this row new?" flag, which is a small application of [Identity Field](../identity-field/).

## When to use

- The domain logic is simple: validations, derived values, and state changes that mostly concern one row at a time.
- Your classes map closely to tables, with few value objects, little inheritance, and few complex associations.
- You are building CRUD-heavy applications, admin tools, internal systems, or prototypes where speed of development dominates.
- Your team uses a framework built around the pattern (Ruby on Rails, Laravel, Django) and the application fits the framework's grain.
- You want new developers to find a table's fields, rules, and queries in one file.

## When to not use

- The domain model is rich: aggregates spanning several tables, deep inheritance, polymorphic behavior, or rules that coordinate many objects. Use a [Domain Model](../domain-model/) with a [Data Mapper](../data-mapper/).
- You want to unit-test business rules without a database. Active Records can be tested in memory, but the class still drags its persistence along, and frameworks often make it hard to construct one without a connection.
- The object model and the schema need to evolve independently, for example when a legacy schema is awkward or shared with other systems.
- There is no business logic at all, just data in and out. A plain [Row Data Gateway](../row-data-gateway/) or [Table Data Gateway](../table-data-gateway/) is simpler and more honest.
- Persistence must stay swappable, or the same objects must be stored in several back ends.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Very little code for simple models; frameworks generate most of it | Couples domain objects tightly to the table structure |
| One place per table for fields, rules, and queries | Business logic is hard to test in isolation from the database |
| Easy to learn and read; object code looks like the data | Breaks down with inheritance, collections, and complex associations |
| Fast feedback for CRUD screens and prototypes | Encourages lazy, per-row queries that cause the "N+1 query" problem |
| Mature framework support in many languages | Classes grow large as rules accumulate next to SQL and callbacks |

The central tension is between simplicity now and flexibility later. Active Record wins by refusing to separate the domain from the database: when the two have the same shape, that refusal saves a whole layer of code. As the domain grows richer than the schema, the same refusal becomes the problem, because every rule now lives in a class that is also a table and the two shapes pull against each other. Choose Active Record deliberately for models that will stay close to their tables, and watch for the signs that you have outgrown it: fat model classes, tests that need a database for pure business rules, and SQL tricks to make objects fit.

## Implementation notes

- **Keep finders on the class and logic on the instance.** Static methods for queries, instance methods for rules and persistence. Resist putting unrelated queries on whichever model happens to be nearby.
- **Use a layer supertype.** Implement generic `save`, `delete`, and `find` once, driven by a table name and a column list (a light form of [Metadata Mapping](../metadata-mapping/)).
- **Watch for N+1 queries.** A loop over 100 orders that reads `order.customer` can trigger 100 extra queries if associations load lazily (see [Lazy Load](../lazy-load/)). Frameworks offer eager loading, for example `includes` in Rails; use it in list views.
- **Be careful with callbacks.** Hooks such as "before save" and "after commit" are convenient, but hidden side effects in them (sending emails, calling other services) are a common source of surprises. Prefer explicit calls in a [Service Layer](../service-layer/) for anything beyond the row itself.
- **Duplicate objects for one row.** Calling `Order.find(42)` twice gives two independent objects; updating both leads to lost updates. An [Identity Map](../identity-map/) or [Optimistic Offline Lock](../optimistic-offline-lock/) addresses this when it matters.
- **Migrating out.** When a model outgrows the pattern, extract the business rules into plain classes first, keep the Active Record as a persistence object behind a [Repository](../repository/), and move to a data mapper gradually.

## Known uses

- Ruby on Rails' Active Record library, named after the pattern, is the best-known implementation and shaped how a generation of web frameworks handle persistence.
- Laravel's Eloquent ORM for PHP follows the pattern: models extend a base class and expose `save`, `delete`, and static query methods.
- Django's ORM gives model instances `save()` and `delete()` and puts queries on a manager, which is an Active Record style.
- TypeORM for TypeScript supports both styles; entities that extend `BaseEntity` get Active Record methods, while the alternative uses repositories in a Data Mapper style.
- Yii, CakePHP, and Sequelize also offer Active Record style models.

## Related patterns

- [Row Data Gateway](../row-data-gateway/): the same one-object-per-row shape without domain logic; add business rules and it becomes an Active Record.
- [Data Mapper](../data-mapper/): the main alternative, which separates domain objects from persistence entirely, at the cost of more code.
- [Domain Model](../domain-model/): Active Record is one way to persist a simple domain model; rich models usually need a data mapper.
- [Transaction Script](../transaction-script/): the procedural alternative when logic is too thin to deserve objects.
- [Table Data Gateway](../table-data-gateway/): one object per table instead of per row, with no domain logic.
- [Identity Field](../identity-field/): how each record remembers which row it came from.
- [Layer Supertype](../layer-supertype/): the base class that most Active Record implementations rely on.
- [Repository](../repository/): a way to hide Active Record queries behind a collection-like interface when migrating toward a richer model.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 10 defines Active Record and contrasts it with Row Data Gateway and Data Mapper. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Active Record", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/activeRecord.html>
- Martin Fowler, "OrmHate", martinfowler.com, 2012. A balanced take on what object-relational mappers can and cannot do. <https://martinfowler.com/bliki/OrmHate.html>
- Ruby on Rails Guides, "Active Record Basics". <https://guides.rubyonrails.org/active_record_basics.html>
- Ruby on Rails Guides, "Active Record Query Interface", including eager loading to avoid N+1 queries. <https://guides.rubyonrails.org/active_record_querying.html>
- Laravel documentation, "Eloquent: Getting Started". <https://laravel.com/docs/eloquent>
- TypeORM documentation, "Active Record vs Data Mapper". <https://typeorm.io/docs/guides/active-record-data-mapper/>
- Harry Percival and Bob Gregory, *Architecture Patterns with Python*, O'Reilly Media, 2020. Chapter 2 explains why the authors keep their domain model independent of the ORM. <https://www.cosmicpython.com/book/chapter_02_repository.html>
- Wikipedia, "Active record pattern". <https://en.wikipedia.org/wiki/Active_record_pattern>
