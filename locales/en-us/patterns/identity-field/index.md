---
title: Identity Field
slug: identity-field
category: enterprise-application
kind: pattern
summary: Store the database primary key inside each in-memory object, so the object always knows which row it belongs to.
aliases:
  - Primary Key Field
tags:
  - persistence
  - object-relational-mapping
  - identity
  - databases
  - orm
related:
  - identity-map
  - foreign-key-mapping
  - entity
  - value-object
  - embedded-value
  - data-mapper
  - layer-supertype
  - unit-of-work
---

# Identity Field

## Summary

An Identity Field is a field on a domain object that holds the [primary key](https://en.wikipedia.org/wiki/Primary_key) of the database row the object came from or will be saved to. It is the bridge between the two notions of identity: reference identity in memory and key identity in the database. The pattern is tiny; the decisions around it (which key, what type, who generates it, and when) shape the rest of your persistence layer.

## Also known as

Primary Key Field. Object-relational mapping (ORM) libraries usually call it the "id property" or "key property".

## Intent

Let each persistent object carry enough information to find, update, and reference its row, so that saving, loading, and linking objects is unambiguous.

## Problem

An object in memory is identified by its reference: two variables point to the same object or they do not. A row in a relational database is identified by its key. When you load a row into an object, change the object, and save it, the save must know which row to update. When an order refers to a customer in memory, saving the order must know which key to write into `orders.customer_id`. Without the key stored somewhere, the persistence code has nothing to go on.

Storing it is easy. Choosing it is not. Consider a shop that keyed customers by email address because "emails are unique". Then a customer changes her email. Every order, session, review, and analytics event that stored the old email must be updated, and the export to the warehouse system already used the old one. Or consider a shop that relies on the database to generate keys on insert: an order created in memory has no id until it is saved, so it cannot be put in an [Identity Map](../identity-map/), it cannot be referenced by the order lines created alongside it, and the API cannot return its id until after a round trip.

## Context and forces

- **Rows need stable keys.** A key that changes forces cascading updates in every table and system that refers to it.
- **Meaningful keys are tempting.** Order numbers, email addresses, and product codes already look unique, but business meaning tends to change.
- **Generation has to happen somewhere.** The database (auto-increment, sequences), the application ([universally unique identifiers](https://en.wikipedia.org/wiki/Universally_unique_identifier), or UUIDs), or a hybrid scheme.
- **New objects need identity early.** A [Unit of Work](../unit-of-work/) and an identity map work best when ids exist before insert.
- **Key size and ordering affect performance.** Random 128-bit keys fragment B-tree indexes; sequential 64-bit integers are compact but reveal row counts and need coordination.
- **Some tables have composite keys.** Join tables and dependent rows are often keyed by two or more columns.

## Solution

Add a field to each persistent class that holds the row's primary key. The mapper reads it when loading, writes it when inserting, and uses it in the `WHERE` clause when updating or deleting. Then make four decisions deliberately:

1. **Meaningful or meaningless key.** A [natural key](https://en.wikipedia.org/wiki/Natural_key) carries business meaning (an email, an ISBN). A [surrogate key](https://en.wikipedia.org/wiki/Surrogate_key) has none and exists only to identify the row. Prefer surrogate keys for identity and enforce natural uniqueness with separate unique constraints, so business data can change without touching identity.
2. **Simple or compound key.** A single column is easiest for mappers, identity maps, and foreign keys. Compound keys suit join tables and rows that exist only inside a parent, such as order line 3 of order 42; represent them with a small key object.
3. **Key type.** 64-bit integers are compact and fast. UUIDs can be generated anywhere without coordination. Time-ordered UUIDs (version 7 in RFC 9562) keep most of the index locality of integers.
4. **Who generates it, and when.** Database-generated keys arrive only after insert. Application-generated keys exist from construction. The [Hi/Lo algorithm](https://en.wikipedia.org/wiki/Hi/Lo_algorithm) is a hybrid: the application reserves a block of integers from the database and hands them out locally.

The participants are:

- **Entity**: the domain object with an identity field. In domain-driven design terms, this is what makes it an [Entity](../entity/) rather than a [Value Object](../value-object/).
- **Key**: a primitive, a branded type, or a key object for compound keys.
- **Key generator**: the database, a sequence, a UUID function, or a hi/lo allocator.
- **Mapper**: reads and writes the key and uses it for updates, deletes, and identity map lookups.

Identity Field is the foundation for several neighboring patterns. [Foreign Key Mapping](../foreign-key-mapping/) stores another object's identity field to represent a reference. [Identity Map](../identity-map/) indexes loaded objects by it. [Embedded Value](../embedded-value/) is the opposite case: an object stored in its owner's row with no identity field of its own.

## Structure

```mermaid
classDiagram
    class Entity~TId~ {
        <<abstract>>
        +id: TId
        +equals(other) boolean
    }
    class Order {
        +id: OrderId
        +customerId: CustomerId
        +lines: OrderLine[]
    }
    class OrderLine {
        +key: OrderLineKey
        +sku: string
        +quantity: number
    }
    class OrderLineKey {
        +orderId: OrderId
        +lineNo: number
    }
    Entity <|-- Order
    Order *-- OrderLine
    OrderLine --> OrderLineKey
```

A [Layer Supertype](../layer-supertype/) holds the identity field and the identity-based equality for every entity. `Order` uses a simple surrogate key generated in the application. `OrderLine` is a dependent row with a compound key made of its parent's id and a line number. The `customerId` field is a foreign key mapping that refers to another entity's identity field.

## Example

Branded string types keep an `OrderId` from being passed where a `CustomerId` is expected, at zero runtime cost. Keys are generated in the application as time-ordered UUIDs, so every object has its id from the moment it is constructed.

```typescript
// ids.ts
declare const brand: unique symbol;
type Id<Tag extends string> = string & { readonly [brand]: Tag };

export type OrderId = Id<"Order">;
export type CustomerId = Id<"Customer">;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Time-ordered UUID (version 7, RFC 9562): 48-bit Unix milliseconds, then random bits.
export function uuidv7(nowMs: number = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let ts = BigInt(nowMs);
  for (let i = 5; i >= 0; i--) {
    bytes[i] = Number(ts & 0xffn);
    ts >>= 8n;
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function parseId<T extends string>(kind: string, raw: string): T {
  if (!UUID_PATTERN.test(raw)) throw new Error(`Invalid ${kind} id: ${raw}`);
  return raw as T;
}

export const OrderId = {
  next: (): OrderId => uuidv7() as OrderId,
  parse: (raw: string): OrderId => parseId<OrderId>("order", raw),
};

export const CustomerId = {
  parse: (raw: string): CustomerId => parseId<CustomerId>("customer", raw),
};
```

A layer supertype gives every entity its identity field and identity-based equality. The order line has a compound key represented by a small value object.

```typescript
// domain.ts
import { OrderId, type CustomerId } from "./ids";

export abstract class Entity<TId> {
  protected constructor(readonly id: TId) {}

  equals(other: Entity<TId>): boolean {
    return other.constructor === this.constructor && this.idEquals(other.id);
  }

  protected idEquals(otherId: TId): boolean {
    return this.id === otherId;
  }
}

export class OrderLineKey {
  constructor(readonly orderId: OrderId, readonly lineNo: number) {}
  equals(other: OrderLineKey): boolean {
    return this.orderId === other.orderId && this.lineNo === other.lineNo;
  }
  toString(): string {
    return `${this.orderId}#${this.lineNo}`; // handy as an identity map key
  }
}

export class OrderLine extends Entity<OrderLineKey> {
  constructor(key: OrderLineKey, readonly sku: string, readonly quantity: number) {
    super(key);
  }
  protected override idEquals(otherId: OrderLineKey): boolean {
    return this.id.equals(otherId);
  }
}

export class Order extends Entity<OrderId> {
  private readonly lines: OrderLine[] = [];

  private constructor(id: OrderId, readonly customerId: CustomerId) {
    super(id);
  }

  static create(customerId: CustomerId): Order {
    return new Order(OrderId.next(), customerId); // id exists before any insert
  }

  static load(id: OrderId, customerId: CustomerId, lines: OrderLine[]): Order {
    const order = new Order(id, customerId);
    order.lines.push(...lines);
    return order;
  }

  addLine(sku: string, quantity: number): OrderLine {
    const line = new OrderLine(new OrderLineKey(this.id, this.lines.length + 1), sku, quantity);
    this.lines.push(line);
    return line;
  }

  get orderLines(): readonly OrderLine[] {
    return this.lines;
  }
}
```

The mapper writes keys explicitly. Because ids exist up front, the order and its lines can be inserted in one batch without reading back generated values.

```typescript
// order-mapper.ts
import { CustomerId, OrderId } from "./ids";
import { Order, OrderLine, OrderLineKey } from "./domain";

interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class OrderMapper {
  constructor(private readonly db: Database) {}

  async insert(order: Order): Promise<void> {
    await this.db.query("INSERT INTO orders (id, customer_id) VALUES ($1, $2)", [order.id, order.customerId]);
    for (const line of order.orderLines) {
      await this.db.query(
        "INSERT INTO order_lines (order_id, line_no, sku, quantity) VALUES ($1, $2, $3, $4)",
        [line.id.orderId, line.id.lineNo, line.sku, line.quantity],
      );
    }
  }

  async findById(id: OrderId): Promise<Order | null> {
    const [row] = await this.db.query<{ customer_id: string }>("SELECT customer_id FROM orders WHERE id = $1", [id]);
    if (!row) return null;
    const lineRows = await this.db.query<{ line_no: number; sku: string; quantity: number }>(
      "SELECT line_no, sku, quantity FROM order_lines WHERE order_id = $1 ORDER BY line_no",
      [id],
    );
    const lines = lineRows.map((l) => new OrderLine(new OrderLineKey(id, l.line_no), l.sku, l.quantity));
    return Order.load(id, CustomerId.parse(row.customer_id), lines);
  }
}

// Usage
async function placeOrder(mapper: OrderMapper, rawCustomerId: string) {
  const order = Order.create(CustomerId.parse(rawCustomerId));
  order.addLine("SKU-BLUE-KETTLE", 1);
  order.addLine("SKU-TEA-SAMPLER", 3);
  await mapper.insert(order);
  return order.id; // known before the insert, safe to return to the client
}
```

The schema side is plain: `orders.id` is a `uuid` primary key, `order_lines` has the composite primary key `(order_id, line_no)` with a foreign key to `orders`, and any natural identifier such as a customer-facing order number gets its own unique constraint.

## When to use

- Every persistent object that is an entity: anything you update, delete, or reference by identity.
- You use a [Data Mapper](../data-mapper/) or [Unit of Work](../unit-of-work/) and need a reliable way to match objects to rows.
- You maintain an [Identity Map](../identity-map/), which needs a key to index objects.
- Objects are referenced across tables, services, URLs, or messages, and those references must stay valid for years.

## When to not use

- For value objects such as money, addresses, or date ranges. They are defined by their attributes; store them with [Embedded Value](../embedded-value/) or [Serialized LOB](../serialized-lob/) and give them no id.
- Do not expose a meaningful natural key as the identity field when the business value can change (emails, phone numbers, product codes). Keep it as an ordinary attribute with a unique constraint.
- Do not use sequential integer ids in public URLs when they leak business volume or enable enumeration of other customers' records. Use a random or opaque public identifier.
- In pure read models and reports that never update rows. An id column may still be useful, but there is no identity to manage.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Unambiguous link between object and row for updates and deletes | Puts a database concept into every domain object |
| Enables identity maps, foreign key mappings, and caches | Bad key choices (meaningful, mutable) are expensive to undo |
| Application-generated keys give objects identity before insert | Random UUIDs are larger and can fragment indexes |
| Surrogate keys let business data change freely | Surrogate keys need separate unique constraints for natural uniqueness |
| Compound key objects model dependent rows faithfully | Compound keys complicate mappers, foreign keys, and identity maps |

The central tension is between meaning and stability. Keys that mean something are convenient now: they are readable, they double as business identifiers, and they need no generator. They also tie identity to business facts that eventually change. Meaningless surrogate keys cost a little more up front (a generator, an extra unique constraint) and never need to change. A second tension is between database-generated and application-generated keys: the database guarantees uniqueness with no thought, while the application gets identity earlier and avoids round trips. For most new systems, an application-generated, time-ordered surrogate key is the pragmatic default.

## Implementation notes

- **Treat ids as immutable.** Make the field read-only after construction. Changing an id is a new object.
- **Use typed ids.** Branded types or tiny wrapper classes catch "passed a customer id where an order id belongs" at compile time.
- **Decide how "new" is detected.** With database-generated keys, a null id often means "not yet inserted". With application keys, track newness separately, for example through the [Unit of Work](../unit-of-work/).
- **Mind index locality.** Random version 4 UUIDs scatter inserts across a B-tree; time-ordered schemes such as UUID version 7 or [Snowflake IDs](https://en.wikipedia.org/wiki/Snowflake_ID) keep recent inserts together.
- **Key uniqueness scope.** Keys unique per table are the norm. Keys unique across the whole database (or system) simplify identity maps, audit logs, and merging data from several sources.
- **Keep equality honest.** Two entities with the same type and id are the same entity. Unsaved entities with database-generated keys have no id yet, so compare them by reference.

## Known uses

- JPA and Hibernate mark the identity field with `@Id`, support generation strategies such as identity columns, sequences, and table-based allocators, and model compound keys with `@EmbeddedId` or `@IdClass`.
- Entity Framework Core treats a property named `Id` (or `<Type>Id`) as the key by convention and supports composite keys and value-generation strategies, including hi/lo on SQL Server.
- Ruby on Rails' Active Record uses an `id` column by default and supports composite primary keys in recent versions.
- PostgreSQL provides identity columns and sequences for database-generated keys, and a `uuid` type for application-generated ones.

## Related patterns

- [Identity Map](../identity-map/): indexes loaded objects by the identity field to guarantee one object per row.
- [Foreign Key Mapping](../foreign-key-mapping/): represents a reference by storing another object's identity field.
- [Entity](../entity/): the domain-driven design concept that identity fields implement in persistence.
- [Value Object](../value-object/): the opposite kind of object, defined by attributes and stored without an identity field.
- [Embedded Value](../embedded-value/): maps a value object into its owner's row, with no key of its own.
- [Layer Supertype](../layer-supertype/): a natural home for the identity field and identity-based equality.
- [Data Mapper](../data-mapper/): reads and writes the key and uses it to target updates and deletes.
- [Unit of Work](../unit-of-work/): benefits from keys that exist before insert, so new objects can reference each other.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 12 defines Identity Field and discusses meaningful versus meaningless keys, compound keys, and key generation. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Identity Field", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/identityField.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Entities and identity. <https://www.domainlanguage.com/ddd/>
- K. Davis, B. Peabody, and P. Leach, "Universally Unique IDentifiers (UUIDs)", RFC 9562, IETF, 2024. Defines UUID version 7. <https://www.rfc-editor.org/rfc/rfc9562>
- Microsoft, "Keys", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/modeling/keys>
- Microsoft, "Generated Values", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/modeling/generated-properties>
- Hibernate ORM User Guide, sections on identifiers and generators. <https://docs.hibernate.org/orm/current/userguide/html_single/>
- Wikipedia, "Surrogate key". <https://en.wikipedia.org/wiki/Surrogate_key>
- Wikipedia, "Hi/Lo algorithm". <https://en.wikipedia.org/wiki/Hi/Lo_algorithm>
