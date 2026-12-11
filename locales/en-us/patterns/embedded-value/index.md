---
title: Embedded Value
slug: embedded-value
category: enterprise-application
kind: pattern
summary: Store a small value object, such as a money amount or a date range, as a set of columns in its owner's table instead of in a table of its own.
aliases:
  - Aggregate Object Mapping
  - Component Mapping
  - Embeddable
tags:
  - object-relational-mapping
  - persistence
  - value-objects
  - relational-databases
related:
  - value-object
  - money
  - dependent-mapping
  - serialized-lob
  - foreign-key-mapping
  - data-mapper
  - primitive-obsession
  - data-clumps
---

# Embedded Value

## Summary

Embedded Value maps a small object into several columns of the table that stores its owner. A reservation's nightly rate becomes `rate_amount` and `rate_currency` on the `reservations` row, and its stay becomes `check_in` and `check_out`. The value gets no table, no key, and no mapper of its own; the owner's mapper builds it from those columns and flattens it back on save.

## Also known as

Aggregate object mapping in Oracle TopLink (unrelated to domain-driven design aggregates), component mapping in Hibernate, `@Embeddable` and `@Embedded` in the Java Persistence API, owned types and complex types in Entity Framework Core, and `composed_of` in Rails.

## Intent

Let the domain model use rich [value objects](https://en.wikipedia.org/wiki/Value_object) without paying for a separate table, a join, and an identity that values do not have.

## Problem

A hotel booking system has a `Reservation` with a nightly rate, an optional discount, and a stay from check-in to check-out. The domain code is far cleaner with a `Money` type, which refuses to add euros to dollars and handles rounding in one place, and a `DateRange` type, which knows how to count nights and test for overlap. Without them, every service passes around `amount` and `currency` pairs and `start` and `end` pairs, and sooner or later someone compares a start date with the wrong end date. That smell has names: [Primitive Obsession](../primitive-obsession/) and [Data Clumps](../data-clumps/).

Persisting the value objects naively makes things worse. A `money` table with an ID column, referenced by foreign key from `reservations`, turns every read into a join and every write into two inserts. Worse, it gives the money amount an identity it should not have: two reservations at 180 USD a night do not share a "money row", and updating one must not update the other. The table structure would be modeling something false about the domain.

What you want is the rich type in memory and plain columns on disk.

## Context and forces

- **Values have no identity.** Two `Money(180, "USD")` instances are interchangeable. Giving them a primary key invents identity that the domain does not have.
- **Values belong to one owner.** A reservation's rate is never shared with another reservation, so a foreign key adds nothing.
- **Joins and extra tables cost.** Every separate table adds a join to reads and a statement to writes.
- **Columns must stay queryable.** Reports need "revenue by currency" and "reservations overlapping next week", which require real, typed, indexable columns.
- **Optional values complicate flattening.** An absent discount must be distinguishable from a discount whose fields happen to be null or zero.
- **The schema becomes wider.** Each embedded value adds columns to the owner's table, and names must not clash when a class embeds the same value type twice.

## Solution

When the owner's mapper loads a row, it reads the value's columns and constructs the value object. When it saves the owner, it reads the value's fields and writes them into the same row. The value object itself knows nothing about the database.

Use a prefix to keep column names unique and readable: `rate_amount`, `rate_currency`, `discount_amount`, `discount_currency`. For an optional value, decide on a rule for absence, usually "the value is missing when all of its columns are null", and enforce it with a check constraint so that half-populated rows cannot exist.

Because the value is immutable and owned, you never update it in place. The domain replaces the whole value (`reservation.applyDiscount(new Money(...))`), the owner is marked dirty, and the next save writes every column of the new value.

Participants:

- **Owner** (`Reservation`), an entity with its own table and identity.
- **Embedded value** (`Money`, `DateRange`), an immutable [Value Object](../value-object/) with no persistence code.
- **Owner's mapper**, which flattens values into columns and rebuilds them on load.

## Structure

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    R["Reservation<br/>id, guestId"]
    S["DateRange<br/>start, end"]
    M1["Money (rate)<br/>amount, currency"]
    M2["Money (discount)<br/>optional"]
    R --> S
    R --> M1
    R --> M2
  end
  subgraph Table["reservations table"]
    C["id | guest_id<br/>check_in | check_out<br/>rate_amount | rate_currency<br/>discount_amount | discount_currency"]
  end
  Mapper["ReservationMapper"] -- "flatten on save" --> Table
  Mapper -- "rebuild on load" --> Memory
```

Three value objects in memory become six columns in one row. The mapper is the only code that knows the prefixes and the null rule. There is no join: the whole reservation, values included, comes back from a single-row read.

## Example

`Money` stores minor units (cents) as a `bigint` column to avoid floating-point errors. The discount is optional, and a check constraint keeps its two columns either both set or both null.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

class Money {
  constructor(readonly minorUnits: bigint, readonly currency: string) {
    if (!/^[A-Z]{3}$/.test(currency)) throw new RangeError(`bad currency ${currency}`);
  }
  times(n: number): Money {
    return new Money(this.minorUnits * BigInt(n), this.currency);
  }
  minus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("currency mismatch");
    return new Money(this.minorUnits - other.minorUnits, this.currency);
  }
  equals(other: Money): boolean {
    return this.minorUnits === other.minorUnits && this.currency === other.currency;
  }
}

class DateRange {
  constructor(readonly start: string, readonly end: string) {
    if (end <= start) throw new RangeError("end must be after start"); // ISO dates compare lexically
  }
  get nights(): number {
    return Math.round((Date.parse(this.end) - Date.parse(this.start)) / 86_400_000);
  }
  overlaps(other: DateRange): boolean {
    return this.start < other.end && other.start < this.end;
  }
}

class Reservation {
  constructor(
    readonly id: string,
    readonly guestId: string,
    public stay: DateRange,
    public nightlyRate: Money,
    public discount: Money | null = null,
  ) {}

  get total(): Money {
    const gross = this.nightlyRate.times(this.stay.nights);
    return this.discount ? gross.minus(this.discount) : gross;
  }
}

type ReservationRow = {
  id: string;
  guest_id: string;
  check_in: string;
  check_out: string;
  rate_amount: string; // bigint arrives as a string from most drivers
  rate_currency: string;
  discount_amount: string | null;
  discount_currency: string | null;
};

const COLUMNS =
  "id, guest_id, check_in::text, check_out::text, rate_amount, rate_currency, discount_amount, discount_currency";

class ReservationMapper {
  constructor(private readonly db: Sql) {}

  private static toMoney(amount: string | null, currency: string | null): Money | null {
    if (amount === null && currency === null) return null; // all-null means "no value"
    if (amount === null || currency === null) throw new Error("half-populated Money columns");
    return new Money(BigInt(amount), currency);
  }

  private static load(row: ReservationRow): Reservation {
    return new Reservation(
      row.id,
      row.guest_id,
      new DateRange(row.check_in, row.check_out),
      ReservationMapper.toMoney(row.rate_amount, row.rate_currency)!,
      ReservationMapper.toMoney(row.discount_amount, row.discount_currency),
    );
  }

  async find(id: string): Promise<Reservation | undefined> {
    const [row] = await this.db.query<ReservationRow>(`SELECT ${COLUMNS} FROM reservations WHERE id = $1`, [id]);
    return row && ReservationMapper.load(row);
  }

  // Embedded columns are ordinary columns, so the database can filter on them.
  async findOverlapping(roomId: string, stay: DateRange): Promise<Reservation[]> {
    const rows = await this.db.query<ReservationRow>(
      `SELECT ${COLUMNS} FROM reservations
        WHERE room_id = $1 AND check_in < $3 AND $2 < check_out`,
      [roomId, stay.start, stay.end],
    );
    return rows.map(ReservationMapper.load);
  }

  async save(r: Reservation): Promise<void> {
    await this.db.query(
      `UPDATE reservations
          SET check_in = $2, check_out = $3,
              rate_amount = $4, rate_currency = $5,
              discount_amount = $6, discount_currency = $7
        WHERE id = $1`,
      [
        r.id,
        r.stay.start,
        r.stay.end,
        r.nightlyRate.minorUnits.toString(),
        r.nightlyRate.currency,
        r.discount?.minorUnits.toString() ?? null,
        r.discount?.currency ?? null,
      ],
    );
  }
}

// Usage: extend a stay by one night and apply a loyalty discount.
export async function extendWithLoyalty(db: Sql, reservationId: string, roomId: string): Promise<Money> {
  const mapper = new ReservationMapper(db);
  const r = await mapper.find(reservationId);
  if (!r) throw new Error(`No reservation ${reservationId}`);

  const end = new Date(Date.parse(r.stay.end) + 86_400_000).toISOString().slice(0, 10);
  const longer = new DateRange(r.stay.start, end);
  const clashes = (await mapper.findOverlapping(roomId, longer)).filter((o) => o.id !== r.id);
  if (clashes.length > 0) throw new Error("room is booked for the extra night");

  r.stay = longer; // replace values, never mutate them
  r.discount = new Money(2_000n, r.nightlyRate.currency);
  await mapper.save(r);
  return r.total;
}
```

The supporting constraint keeps the optional value coherent:

```sql
ALTER TABLE reservations ADD CONSTRAINT discount_all_or_nothing
  CHECK ((discount_amount IS NULL) = (discount_currency IS NULL));
```

The overlap query shows the main advantage over storing the value as a blob or JSON document: `check_in` and `check_out` are real date columns, so an index on `(room_id, check_in)` can serve the availability check.

## When to use

- The object is a [Value Object](../value-object/): defined by its attributes, immutable, and never shared by identity. [Money](../money/), date ranges, addresses, coordinates, and measurements are the classic cases.
- The value has a handful of fields and a fixed shape.
- Each owner has at most one of each such value, or a small, fixed number (billing and shipping address).
- You need to query, sort, or index by the value's fields.
- You are refactoring away from Primitive Obsession and want the database schema to stay as it is: the columns already exist, and only the in-memory model changes.

## When to not use

- The owner has a variable number of the values, such as a list of phone numbers. Columns cannot repeat; use a child table with [Dependent Mapping](../dependent-mapping/).
- The object has identity or is shared, such as a customer referenced by many orders. Use [Foreign Key Mapping](../foreign-key-mapping/).
- The value is a deep or irregular structure (nested options, a configuration tree) that you never query by field. A [Serialized LOB](../serialized-lob/) avoids dozens of sparse columns.
- Many owners embed the same large value and table width is already a problem. Very wide rows hurt cache efficiency and make schemas hard to read.
- The value's shape changes often. Every new field is a schema migration on every owner table that embeds it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Rich value types in memory, plain columns on disk. | Owner tables grow wider with every embedded value. |
| No join and no extra insert: the value loads and saves with its owner. | Optional values need a convention for absence, plus a constraint to enforce it. |
| Columns stay typed, indexable, and queryable by any SQL tool. | Only works for single values or a fixed number of them, not collections. |
| Reflects the domain honestly: the value has no identity in the schema either. | Changing the value type's fields means migrating every table that embeds it. |
| Existing denormalized columns can be wrapped in value objects without schema changes. | Column prefixes and naming must be managed by hand or by ORM configuration. |

The central tension is between expressive types in code and a flat, fixed relational row. Embedded Value resolves it by keeping the database flat and moving the structure into the mapper, which is almost always the right call for small values. It stops working when the "value" stops being small and fixed: once you need a list, identity, or a deep structure, reach for a different mapping rather than adding more columns.

## Implementation notes

- **Write the null rule down.** "All columns null means absent" is the common convention. Enforce it with a check constraint, and make the mapper fail loudly on half-populated rows rather than guessing.
- **Watch the "empty value" trap.** Some ORMs cannot distinguish an absent embedded value from one whose fields are all null, and return `null` either way. If an all-null value is meaningful in your domain, add an explicit presence column.
- **Prefix consistently.** Choose `<role>_<field>` (`rate_amount`, `discount_amount`) so that two embeddings of the same type cannot collide.
- **Store money in minor units** as integers or fixed-point decimals, never floating point.
- **Nest sparingly.** An address that embeds a geo-coordinate works, but deep nesting produces long column names and complex mappers.
- **Compare by value.** Give value objects an `equals` method; dirty checking that compares references will think a freshly loaded value differs from the stored one.

## Known uses

- The Java Persistence API's `@Embeddable` classes, implemented by Hibernate (which calls them components) and EclipseLink, map value types into the owning entity's table, with `@AttributeOverride` for column names.
- Entity Framework Core maps owned entity types with `OwnsOne` to columns of the owner's table by default, and EF Core 8 added complex types for value-like objects.
- Ruby on Rails Active Record's `composed_of` builds value objects from several columns of a model.
- TypeORM supports embedded entities that add the embedded class's columns, with a prefix, to the parent table.

## Related patterns

- [Value Object](../value-object/): the kind of object this pattern persists.
- [Money](../money/): the most common embedded value.
- [Dependent Mapping](../dependent-mapping/): for owned values that come in variable-length collections and need a child table.
- [Serialized LOB](../serialized-lob/): stores a value or graph as one blob column, trading queryability for flexibility.
- [Foreign Key Mapping](../foreign-key-mapping/): for referenced objects that have their own identity.
- [Data Mapper](../data-mapper/): the owner's data mapper performs the flattening.
- [Primitive Obsession](../primitive-obsession/) and [Data Clumps](../data-clumps/): the code smells that embedded values help remove without changing the schema.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The source of the pattern. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Embedded Value", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/embeddedValue.html>
- Martin Fowler, "ValueObject", martinfowler.com bliki. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The chapter on value objects. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Microsoft, "Owned Entity Types", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/modeling/owned-entities>
- Microsoft, "What's New in EF Core 8" (value objects using complex types). <https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-8.0/whatsnew>
- Ruby on Rails API, "ActiveRecord::Aggregations::ClassMethods" (`composed_of`). <https://api.rubyonrails.org/classes/ActiveRecord/Aggregations/ClassMethods.html>
- TypeORM documentation, "Embedded Entities". <https://typeorm.io/embedded-entities>
- Hibernate ORM User Guide, "Embeddable values". <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
