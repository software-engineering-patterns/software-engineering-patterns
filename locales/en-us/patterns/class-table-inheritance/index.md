---
title: Class Table Inheritance
slug: class-table-inheritance
category: enterprise-application
kind: pattern
summary: Map an inheritance hierarchy to relational tables with one table per class, each holding only the fields that class declares, joined by a shared primary key.
aliases:
  - Table per Type
  - Joined Table Inheritance
  - Multi-Table Inheritance
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - database-design
related:
  - single-table-inheritance
  - concrete-table-inheritance
  - data-mapper
  - identity-field
  - foreign-key-mapping
  - metadata-mapping
  - lazy-load
---

# Class Table Inheritance

## Summary

Class Table Inheritance stores an inheritance hierarchy in a relational database by giving every class, abstract or concrete, its own table. Each table holds only the columns for the fields that class declares, and the rows that make up one object share the same primary key. Loading an object means joining the tables along its inheritance chain, which keeps the schema clean and normalized at the cost of extra joins.

## Also known as

Table per Type (TPT) in Entity Framework, Joined Table Inheritance in Hibernate (`InheritanceType.JOINED`) and SQLAlchemy, and Multi-Table Inheritance in Django.

## Intent

Represent an object-oriented inheritance hierarchy in a relational schema so that the tables mirror the classes one for one, every column belongs to exactly one class, and the database can enforce the constraints of each class on its own columns.

## Problem

Suppose you run the payments side of an online store. Every payment has an order, an amount, a currency, and a timestamp. A card payment also has a card network, the last four digits, and an authorization code. A bank transfer has an IBAN (International Bank Account Number), a remittance reference, and a settlement date that stays empty until the money lands. In code, this is a textbook [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) hierarchy: an abstract `Payment` with `CardPayment` and `BankTransferPayment` beneath it.

Relational databases have no inheritance, so you have to choose a shape. If you put everything in one wide table (Single Table Inheritance), every bank transfer row carries three empty card columns and vice versa. You cannot declare `authorization_code NOT NULL`, because transfers have none, so the database stops protecting you and the rule moves into application code. The finance team, querying the warehouse directly, has to learn which columns are meaningful for which `kind` value.

If you give each concrete class its own complete table (Concrete Table Inheritance), the shared columns are duplicated, and "all payments for order 1042" becomes a `UNION` across tables. A refund table that wants a foreign key to "any payment" has nothing to point at.

You want the shared facts stored once, the subclass facts stored with real constraints, and a single place that every payment's identity lives. That is the gap this pattern fills, one of the classic faces of the [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch).

## Context and forces

- **The schema should be understandable on its own.** Analysts, reporting tools, and other services read the tables directly. Columns that mean nothing for half the rows confuse them.
- **The database should enforce invariants.** `NOT NULL`, `CHECK`, and foreign key constraints are cheap, reliable, and survive bugs in any one application.
- **Queries across the whole hierarchy are common.** "Total paid for this order" or "all payments yesterday" should not need to know every subclass.
- **Other tables need to reference the base type.** Refunds, disputes, and ledger entries point at "a payment", not at a card payment specifically.
- **Joins cost something.** Every level of the hierarchy adds a join to loads, and a multi-table insert per object.
- **Hierarchies change.** Adding a wallet payment type or moving a field up to the superclass should not require rewriting unrelated tables.

## Solution

Create one table per class in the hierarchy. The root table holds the root class's fields plus the primary key. Each subclass table holds only the fields that subclass adds, and its primary key is also a foreign key to its parent table's primary key. One object is therefore spread across one row in each table along its inheritance path, and all those rows share the same key value.

To load an object you join from the root table down. To know which subclass to build, you either store a type code in the root table or probe the subclass tables with outer joins and see which one has a row. A type code is cheaper and more explicit; probing avoids redundant data but grows more expensive with every subclass.

The participants are:

- **Root table**: one row per object of any type. It owns the identity (see [Identity Field](../identity-field/)) and the shared fields, and it is what other tables reference.
- **Subclass tables**: one per class below the root, each keyed by the root's identifier, holding only that class's own fields with full constraints.
- **Type discriminator** (optional but common): a column in the root table naming the concrete class.
- **Mapper**: usually a [Data Mapper](../data-mapper/) that writes the rows in one transaction, assembles the joins when reading, and instantiates the right class.

## Structure

```mermaid
erDiagram
    payments ||--o| card_payments : "extended by"
    payments ||--o| bank_transfer_payments : "extended by"
    payments ||--o{ refunds : "refunded by"
    payments {
        uuid id PK
        uuid order_id
        int amount_cents
        char currency
        timestamptz created_at
        text kind
    }
    card_payments {
        uuid payment_id PK, FK
        text network
        char last4
        text authorization_code
    }
    bank_transfer_payments {
        uuid payment_id PK, FK
        text iban
        text reference
        timestamptz settled_at
    }
    refunds {
        uuid id PK
        uuid payment_id FK
        int amount_cents
    }
```

Every payment has exactly one row in `payments`. A card payment has one more row in `card_payments` with the same key; a bank transfer has one more row in `bank_transfer_payments`. The `refunds` table references `payments`, so a refund can point at any kind of payment with a real foreign key. Each subclass table declares its own columns `NOT NULL` where the domain says so, and `settled_at` is nullable only because an unsettled transfer genuinely has no settlement date.

## Example

The schema, in PostgreSQL:

```sql
CREATE TABLE payments (
  id           uuid PRIMARY KEY,
  order_id     uuid NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency     char(3) NOT NULL,
  created_at   timestamptz NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('card', 'bank_transfer'))
);

CREATE TABLE card_payments (
  payment_id         uuid PRIMARY KEY REFERENCES payments (id) ON DELETE CASCADE,
  network            text NOT NULL,
  last4              char(4) NOT NULL,
  authorization_code text NOT NULL
);

CREATE TABLE bank_transfer_payments (
  payment_id uuid PRIMARY KEY REFERENCES payments (id) ON DELETE CASCADE,
  iban       text NOT NULL,
  reference  text NOT NULL,
  settled_at timestamptz
);
```

The domain classes know nothing about tables:

```typescript
export type PaymentKind = "card" | "bank_transfer";
export type CardNetwork = "visa" | "mastercard" | "amex";

export interface PaymentBase {
  id: string;
  orderId: string;
  amountCents: number;
  currency: string;
  createdAt: Date;
}

export abstract class Payment {
  abstract readonly kind: PaymentKind;
  constructor(readonly base: PaymentBase) {}
  get id(): string {
    return this.base.id;
  }
}

export class CardPayment extends Payment {
  readonly kind = "card";
  constructor(
    base: PaymentBase,
    readonly network: CardNetwork,
    readonly last4: string,
    readonly authorizationCode: string,
  ) {
    super(base);
  }
}

export class BankTransferPayment extends Payment {
  readonly kind = "bank_transfer";
  constructor(
    base: PaymentBase,
    readonly iban: string,
    readonly reference: string,
    readonly settledAt: Date | null,
  ) {
    super(base);
  }
}
```

The mapper owns the tables. It writes one row per table inside a transaction, reads polymorphically with left joins, and reads a single subclass with an inner join that touches only the tables it needs.

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface PaymentRow {
  id: string;
  order_id: string;
  amount_cents: number;
  currency: string;
  created_at: Date;
  kind: PaymentKind;
  network: CardNetwork | null;
  last4: string | null;
  authorization_code: string | null;
  iban: string | null;
  reference: string | null;
  settled_at: Date | null;
}

const SELECT_ANY_PAYMENT = `
  SELECT p.id, p.order_id, p.amount_cents, p.currency, p.created_at, p.kind,
         c.network, c.last4, c.authorization_code,
         b.iban, b.reference, b.settled_at
  FROM payments p
  LEFT JOIN card_payments c ON c.payment_id = p.id
  LEFT JOIN bank_transfer_payments b ON b.payment_id = p.id`;

export class PaymentMapper {
  constructor(private readonly db: Sql) {}

  async insert(payment: Payment): Promise<void> {
    const b = payment.base;
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO payments (id, order_id, amount_cents, currency, created_at, kind)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [b.id, b.orderId, b.amountCents, b.currency, b.createdAt, payment.kind],
      );
      if (payment instanceof CardPayment) {
        await tx.query(
          `INSERT INTO card_payments (payment_id, network, last4, authorization_code)
           VALUES ($1, $2, $3, $4)`,
          [b.id, payment.network, payment.last4, payment.authorizationCode],
        );
      } else if (payment instanceof BankTransferPayment) {
        await tx.query(
          `INSERT INTO bank_transfer_payments (payment_id, iban, reference, settled_at)
           VALUES ($1, $2, $3, $4)`,
          [b.id, payment.iban, payment.reference, payment.settledAt],
        );
      }
    });
  }

  async findById(id: string): Promise<Payment | undefined> {
    const [row] = await this.db.query<PaymentRow>(`${SELECT_ANY_PAYMENT} WHERE p.id = $1`, [id]);
    return row ? this.load(row) : undefined;
  }

  async findByOrder(orderId: string): Promise<Payment[]> {
    const rows = await this.db.query<PaymentRow>(
      `${SELECT_ANY_PAYMENT} WHERE p.order_id = $1 ORDER BY p.created_at`,
      [orderId],
    );
    return rows.map((row) => this.load(row));
  }

  // Superclass-only question: no joins at all.
  async totalPaidCents(orderId: string): Promise<number> {
    const [row] = await this.db.query<{ total: string }>(
      "SELECT COALESCE(SUM(amount_cents), 0) AS total FROM payments WHERE order_id = $1",
      [orderId],
    );
    return Number(row?.total ?? 0);
  }

  // Subclass-only question: inner join, only the tables on this path.
  async findUnsettledTransfers(olderThan: Date): Promise<BankTransferPayment[]> {
    const rows = await this.db.query<PaymentRow>(
      `SELECT p.id, p.order_id, p.amount_cents, p.currency, p.created_at, p.kind,
              NULL AS network, NULL AS last4, NULL AS authorization_code,
              b.iban, b.reference, b.settled_at
       FROM bank_transfer_payments b
       JOIN payments p ON p.id = b.payment_id
       WHERE b.settled_at IS NULL AND p.created_at < $1`,
      [olderThan],
    );
    return rows.map((row) => this.load(row) as BankTransferPayment);
  }

  private load(row: PaymentRow): Payment {
    const base: PaymentBase = {
      id: row.id,
      orderId: row.order_id,
      amountCents: row.amount_cents,
      currency: row.currency,
      createdAt: row.created_at,
    };
    switch (row.kind) {
      case "card":
        if (!row.network || !row.last4 || !row.authorization_code) {
          throw new Error(`Payment ${row.id} is missing its card_payments row`);
        }
        return new CardPayment(base, row.network, row.last4, row.authorization_code);
      case "bank_transfer":
        if (!row.iban || !row.reference) {
          throw new Error(`Payment ${row.id} is missing its bank_transfer_payments row`);
        }
        return new BankTransferPayment(base, row.iban, row.reference, row.settled_at);
      default: {
        const unknownKind: never = row.kind;
        throw new Error(`Unknown payment kind: ${String(unknownKind)}`);
      }
    }
  }
}
```

Using it looks like any other mapper; callers never see the joins:

```typescript
const payments = new PaymentMapper(db);

await payments.insert(
  new CardPayment(
    { id: crypto.randomUUID(), orderId, amountCents: 4_999, currency: "USD", createdAt: new Date() },
    "visa",
    "4242",
    "A1B2C3",
  ),
);

const history = await payments.findByOrder(orderId);
for (const p of history) {
  console.log(p.kind, p.base.amountCents);
}

const stale = await payments.findUnsettledTransfers(new Date(Date.now() - 3 * 86_400_000));
console.log(`${stale.length} transfers have not settled in three days`);
```

Note the defensive checks in `load`. With a type code in the root table, a missing subclass row is a data integrity bug, and it is better to fail loudly than to build a half-empty object.

## When to use

- The subclasses have substantially different fields, and a single wide table would be mostly empty columns.
- You want the database to enforce `NOT NULL`, `CHECK`, and foreign key constraints on subclass-specific fields.
- Other tables need a foreign key to the base type (refunds to any payment, comments to any document, invoices to any party).
- People and tools outside your application read the schema directly, and a table-per-class layout is the easiest to explain.
- Queries mostly target either the base fields across all types or one specific subclass, both of which this layout serves well.
- The hierarchy is likely to grow: a new subclass is a new table and a new branch in the mapper, without altering existing tables.

## When to not use

- The hierarchy is shallow and the subclasses add one or two fields each. [Single Table Inheritance](../single-table-inheritance/) is simpler and faster, and the empty columns are a small price.
- Hot paths load whole objects polymorphically and the hierarchy is deep. Every level is another join, and the left-join fan-out over many subclasses gets slow.
- You almost never query across the hierarchy and nothing references the base type. [Concrete Table Inheritance](../concrete-table-inheritance/) gives each class one self-contained table and avoids joins entirely.
- Write throughput is critical. Each insert touches one table per level, inside a transaction, and contends on the root table's indexes.
- The "hierarchy" is really variation in behavior, not data. Model it with [Strategy](../strategy/) or a type code on one table instead of inheritance in the schema.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Normalized: every column belongs to one class and is meaningful for every row | Loading a full object needs a join per hierarchy level |
| Subclass columns can be `NOT NULL` and carry real constraints | Polymorphic loads need outer joins to every subclass table, or a second query |
| Other tables can reference the root with a true foreign key | Inserts and deletes touch several tables and need a transaction |
| Schema mirrors the class model, so it is easy to read and explain | The root table becomes a hot spot for writes and locks |
| Adding a subclass adds a table without altering others | Moving a field up or down the hierarchy means migrating data between tables |
| Base-field queries ("sum of all payments") need no joins | Ad hoc reporting queries must know which tables to join |

The central tension is between schema clarity and read cost. Class Table Inheritance gives you the cleanest, most constrained relational model of an inheritance tree, and it pays for that with joins on every polymorphic read. When the hierarchy is shallow and most reads are either "base fields only" or "one known subclass", the joins are cheap and the clarity is worth a lot. When most reads load mixed collections of deep objects, the joins dominate and one of the other two inheritance patterns is usually a better fit. Many teams mix them: Class Table Inheritance at the top of a hierarchy where references matter, and Single Table Inheritance for a cluster of small leaf classes.

## Implementation notes

- **Store a discriminator in the root table.** Probing subclass tables with outer joins works, but a `kind` column makes the type explicit, lets you build the right object without scanning every subclass table, and helps people querying by hand. Add a `CHECK` constraint so it cannot drift.
- **Load in one query or two, on purpose.** A single query with left joins to every subclass is simple but widens with each subclass. The alternative is to read the root rows first, group by `kind`, then fetch each subclass's rows in one query per kind. Measure both on realistic data.
- **Use a transaction for every write.** An object is several rows; a crash between inserts leaves an orphan root row. `ON DELETE CASCADE` from subclass to root makes deletes atomic from the root.
- **Generate the identity in the application or the root table.** UUIDs ([universally unique identifiers](https://en.wikipedia.org/wiki/Universally_unique_identifier)) created in code avoid a round trip to learn the root row's key before inserting the subclass row.
- **Index the foreign keys you query by.** The subclass primary key is already indexed; columns like `order_id` on the root need their own indexes.
- **Watch type changes.** Changing an object's class (a pending payment becoming a card payment) means deleting one subclass row and inserting another, and updating the discriminator, in one transaction.
- **Consider views for readers.** A database view per concrete class that joins its chain gives analysts a flat table without giving up the normalized storage.
- **Test the mapper against a real database.** The interesting bugs are constraint violations, missing subclass rows, and join mistakes, which an in-memory fake will not reproduce.

## Known uses

- Hibernate and the Jakarta Persistence API support this mapping as `@Inheritance(strategy = InheritanceType.JOINED)`.
- Entity Framework Core supports it as the table-per-type (TPT) strategy, since EF Core 5.0, and its documentation discusses the performance cost relative to table-per-hierarchy.
- Django calls it multi-table inheritance: subclassing a concrete model creates a new table with a one-to-one link to the parent table.
- SQLAlchemy supports it as joined table inheritance, with options for loading subclass columns eagerly or on demand.

## Related patterns

- [Single Table Inheritance](../single-table-inheritance/): the whole hierarchy in one table with a type column; fewer joins, more empty columns, weaker constraints.
- [Concrete Table Inheritance](../concrete-table-inheritance/): one complete table per concrete class; no joins for single-class reads, but no shared table to reference or query across.
- [Data Mapper](../data-mapper/): the layer that usually implements this pattern, keeping the domain classes ignorant of the table layout.
- [Identity Field](../identity-field/): the shared key that ties an object's rows together across tables.
- [Foreign Key Mapping](../foreign-key-mapping/): how other objects reference the base type through the root table.
- [Metadata Mapping](../metadata-mapping/): how ORMs let you declare this strategy with annotations or configuration instead of writing the joins by hand.
- [Lazy Load](../lazy-load/): one way to defer loading subclass columns until they are needed.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The original catalog entry, with the comparison to Single Table and Concrete Table Inheritance. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Class Table Inheritance", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/classTableInheritance.html>
- Scott W. Ambler, "Mapping Objects to Relational Databases: O/R Mapping In Detail", agiledata.org. Compares the inheritance mapping strategies. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, "Inheritance", Entity Framework Core documentation. Covers TPH, TPT, and TPC mappings and their performance. <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Hibernate ORM User Guide, "Inheritance" section. <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Django documentation, "Models: Multi-table inheritance". <https://docs.djangoproject.com/en/stable/topics/db/models/>
- SQLAlchemy documentation, "Mapping Class Inheritance Hierarchies". <https://docs.sqlalchemy.org/en/20/orm/inheritance.html>
- Wikipedia, "Object-relational impedance mismatch". <https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch>
