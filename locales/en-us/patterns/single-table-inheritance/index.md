---
title: Single Table Inheritance
slug: single-table-inheritance
category: enterprise-application
kind: pattern
summary: Store every class of an inheritance hierarchy in one table, with a column for each field of every class and a type column that says which class a row holds.
aliases:
  - Table per Hierarchy
  - TPH
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - relational-databases
related:
  - class-table-inheritance
  - concrete-table-inheritance
  - data-mapper
  - active-record
  - identity-field
  - replace-type-code-with-subclasses
  - single-table-design
  - embedded-value
---

# Single Table Inheritance

## Summary

Single Table Inheritance maps a whole class hierarchy to one table. The table has a column for every field of every class in the hierarchy, plus a type column (often called the discriminator) that records which concrete class each row represents. Loading a row means reading the type, instantiating the matching subclass, and ignoring the columns that do not apply to it.

## Also known as

Table per hierarchy (TPH), the name Entity Framework Core uses. The Java Persistence API calls it `InheritanceType.SINGLE_TABLE`, and Rails calls it STI.

## Intent

Represent [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) in a relational database with no joins and no unions, so that polymorphic queries and loads are as fast and simple as a single-table query.

## Problem

A billing system lets customers keep several payment methods on file. There are three kinds: cards (brand, last four digits, expiry month and year), bank accounts (bank name, last four digits of the account, routing number), and digital wallets (provider and the account email). The domain model is a natural hierarchy: an abstract `PaymentMethod` with an ID, customer, nickname, and default flag, and three subclasses that add their own fields and their own behavior (a card can expire, a bank account needs verification, a wallet does neither).

Relational databases have no inheritance. Yet the most common query is polymorphic: "show me all payment methods for customer 81, default first". Any mapping you choose must answer that quickly, must let you add a fourth kind next quarter, and must let invoices hold a foreign key to "a payment method" without caring which kind.

There are three classic answers. You can give each class its own table and join them ([Class Table Inheritance](../class-table-inheritance/)), give each concrete class a full table and union them ([Concrete Table Inheritance](../concrete-table-inheritance/)), or put everything in one table. This entry is the third.

## Context and forces

- **Polymorphic queries are frequent.** Listing all of a customer's payment methods must not require a join or a union across three tables.
- **Foreign keys target the base type.** Invoices reference "a payment method", so the referenced key should live in one place.
- **Subclasses differ in a few fields.** Most columns are shared; each subclass adds a handful.
- **Hierarchies evolve.** Moving a field up or down the hierarchy, or adding a subclass, should not require restructuring several tables.
- **The database should still guard data.** A card row without an expiry date is a bug, even though bank rows never have one.
- **Wide, sparse rows waste space and attention.** Every row carries null columns for every other subclass.

## Solution

Create one table for the entire hierarchy. Give it:

- the columns of the base class (`id`, `customer_id`, `nickname`, `is_default`);
- the columns of every subclass, all nullable at the table level (`card_brand`, `card_last4`, `bank_name`, `wallet_provider`, and so on);
- a type column whose value identifies the concrete class (`'card'`, `'bank_account'`, `'wallet'`).

The mapper writes the type code and the fields of the concrete class on insert, leaving other subclasses' columns null. On load, it reads the type code and dispatches to the right subclass constructor. A polymorphic query is a plain `SELECT`; a query for one subclass adds `WHERE type = 'card'`.

Because table-level `NOT NULL` cannot express "required for cards only", restore integrity with check constraints keyed on the type column. That turns most of the "nullable everything" weakness into a schema rule the database enforces.

Participants:

- **The hierarchy**: an abstract base class and its concrete subclasses.
- **The table**, with base columns, subclass columns, and the type column.
- **The mapper** (or one mapper per class sharing a base [Data Mapper](../data-mapper/)), which writes the type code and dispatches on it when loading.

## Structure

```mermaid
classDiagram
  class PaymentMethod {
    <<abstract>>
    +id
    +customerId
    +nickname
    +isDefault
  }
  class Card {
    +brand
    +last4
    +expMonth
    +expYear
  }
  class BankAccount {
    +bankName
    +last4
    +routingNumber
  }
  class Wallet {
    +provider
    +email
  }
  PaymentMethod <|-- Card
  PaymentMethod <|-- BankAccount
  PaymentMethod <|-- Wallet
  class payment_methods {
    <<table>>
    id, customer_id, nickname, is_default
    type
    card_brand, card_last4, card_exp_month, card_exp_year
    bank_name, bank_last4, bank_routing_number
    wallet_provider, wallet_email
  }
  PaymentMethod ..> payment_methods : all rows
```

Four classes, one table. Each row fills the base columns and one subclass's group of columns; the `type` value says which group. Prefixing subclass columns (`card_`, `bank_`) avoids clashes when two subclasses have a field with the same name, such as `last4`.

## Example

The type code maps to a constructor through a registry object, so adding a subclass means adding one entry. Each subclass knows how to write its own columns.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

type PaymentMethodRow = {
  id: string;
  customer_id: string;
  nickname: string;
  is_default: boolean;
  type: "card" | "bank_account" | "wallet";
  card_brand: string | null;
  card_last4: string | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
  bank_name: string | null;
  bank_last4: string | null;
  bank_routing_number: string | null;
  wallet_provider: string | null;
  wallet_email: string | null;
};

type Base = Pick<PaymentMethodRow, "id" | "customer_id" | "nickname" | "is_default">;
type Columns = Partial<Omit<PaymentMethodRow, keyof Base>>;

abstract class PaymentMethod {
  constructor(
    readonly id: string,
    readonly customerId: string,
    public nickname: string,
    public isDefault: boolean,
  ) {}
  abstract readonly type: PaymentMethodRow["type"];
  abstract isUsable(today: Date): boolean;
  abstract label(): string;
  abstract columns(): Columns;
}

class Card extends PaymentMethod {
  readonly type = "card";
  constructor(base: Base, readonly brand: string, readonly last4: string, readonly expMonth: number, readonly expYear: number) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(today: Date): boolean {
    const y = today.getUTCFullYear();
    const m = today.getUTCMonth() + 1;
    return this.expYear > y || (this.expYear === y && this.expMonth >= m);
  }
  label(): string {
    return `${this.brand} ending ${this.last4}`;
  }
  columns(): Columns {
    return { card_brand: this.brand, card_last4: this.last4, card_exp_month: this.expMonth, card_exp_year: this.expYear };
  }
}

class BankAccount extends PaymentMethod {
  readonly type = "bank_account";
  constructor(base: Base, readonly bankName: string, readonly last4: string, readonly routingNumber: string) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(): boolean {
    return true;
  }
  label(): string {
    return `${this.bankName} account ending ${this.last4}`;
  }
  columns(): Columns {
    return { bank_name: this.bankName, bank_last4: this.last4, bank_routing_number: this.routingNumber };
  }
}

class Wallet extends PaymentMethod {
  readonly type = "wallet";
  constructor(base: Base, readonly provider: string, readonly email: string) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(): boolean {
    return true;
  }
  label(): string {
    return `${this.provider} (${this.email})`;
  }
  columns(): Columns {
    return { wallet_provider: this.provider, wallet_email: this.email };
  }
}

// The discriminator registry: one entry per concrete class.
const loaders: { [K in PaymentMethodRow["type"]]: (r: PaymentMethodRow) => PaymentMethod } = {
  card: (r) => new Card(r, r.card_brand!, r.card_last4!, r.card_exp_month!, r.card_exp_year!),
  bank_account: (r) => new BankAccount(r, r.bank_name!, r.bank_last4!, r.bank_routing_number!),
  wallet: (r) => new Wallet(r, r.wallet_provider!, r.wallet_email!),
};

const SUBCLASS_COLUMNS = [
  "card_brand", "card_last4", "card_exp_month", "card_exp_year",
  "bank_name", "bank_last4", "bank_routing_number",
  "wallet_provider", "wallet_email",
] as const;

class PaymentMethodMapper {
  constructor(private readonly db: Sql) {}

  // Polymorphic query: one table, no joins, no unions.
  async findForCustomer(customerId: string): Promise<PaymentMethod[]> {
    const rows = await this.db.query<PaymentMethodRow>(
      "SELECT * FROM payment_methods WHERE customer_id = $1 ORDER BY is_default DESC, nickname",
      [customerId],
    );
    return rows.map((r) => loaders[r.type](r));
  }

  // Subclass query: same table, filtered by the type column.
  async findCardsExpiringBy(year: number, month: number): Promise<Card[]> {
    const rows = await this.db.query<PaymentMethodRow>(
      `SELECT * FROM payment_methods
        WHERE type = 'card' AND (card_exp_year, card_exp_month) <= ($1, $2)`,
      [year, month],
    );
    return rows.map((r) => loaders.card(r) as Card);
  }

  async insert(pm: PaymentMethod): Promise<void> {
    const own = pm.columns();
    // Write every subclass column, null where it does not apply to this type.
    const values = SUBCLASS_COLUMNS.map((c) => own[c] ?? null);
    const placeholders = SUBCLASS_COLUMNS.map((_, i) => `$${i + 6}`).join(", ");
    await this.db.query(
      `INSERT INTO payment_methods (id, customer_id, nickname, is_default, type, ${SUBCLASS_COLUMNS.join(", ")})
       VALUES ($1, $2, $3, $4, $5, ${placeholders})`,
      [pm.id, pm.customerId, pm.nickname, pm.isDefault, pm.type, ...values],
    );
  }
}

// Usage: pick the payment method to charge for a renewal.
export async function chooseRenewalMethod(db: Sql, customerId: string, today = new Date()): Promise<string> {
  const methods = await new PaymentMethodMapper(db).findForCustomer(customerId);
  const usable = methods.filter((m) => m.isUsable(today)); // polymorphic behavior
  if (usable.length === 0) throw new Error("no usable payment method on file");
  return usable[0].label();
}
```

The schema carries the integrity that nullable columns lose:

```sql
ALTER TABLE payment_methods ADD CONSTRAINT payment_method_shape CHECK (
  (type = 'card' AND card_brand IS NOT NULL AND card_last4 IS NOT NULL
     AND card_exp_month BETWEEN 1 AND 12 AND card_exp_year IS NOT NULL)
  OR (type = 'bank_account' AND bank_name IS NOT NULL AND bank_last4 IS NOT NULL
     AND bank_routing_number IS NOT NULL)
  OR (type = 'wallet' AND wallet_provider IS NOT NULL AND wallet_email IS NOT NULL)
);
```

The non-null assertions (`!`) in the loaders are justified by that constraint: the database guarantees that a `card` row has its card columns. Without the constraint, those assertions would be wishful thinking.

## When to use

- The hierarchy is shallow and the subclasses add only a few fields each, so the table does not become absurdly wide.
- Polymorphic queries ("all payment methods", "all accounts") dominate, and you want them to be single-table reads.
- Other tables need a foreign key to the base type, and you want that key to point at a single table.
- The hierarchy changes often (fields moving between classes, new subclasses) and you want those changes to be column additions, not table restructuring.
- You use an [Active Record](../active-record/) framework such as Rails, where single table inheritance is the built-in, well-trodden path.

## When to not use

- Subclasses have many fields of their own, so rows would be mostly nulls and the table would carry dozens of columns irrelevant to any one row. [Class Table Inheritance](../class-table-inheritance/) normalizes them into one table per class.
- Subclasses are queried almost exclusively on their own and rarely together. [Concrete Table Inheritance](../concrete-table-inheritance/) gives each a clean, fully constrained table.
- Your database cannot express per-type check constraints and the data is important. Nullable columns with no shape checks invite corrupt rows.
- Different subclasses have very different write volumes or retention rules. One table forces one storage, indexing, and partitioning strategy on all of them.
- You are designing a NoSQL key-value schema that stores many entity types in one table for access-pattern reasons. That is [Single-Table Design](../single-table-design/), a different technique with a similar name.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One table: no joins to load an object, no unions for polymorphic queries. | Subclass columns must be nullable, so plain `NOT NULL` cannot protect them. |
| Foreign keys to the base type point at one table. | Rows are wide and sparse, wasting some space and making the table harder to read. |
| Moving fields within the hierarchy needs no data migration between tables. | All subclasses share one set of indexes, locks, and storage settings. |
| Simplest mapping to implement and to debug with SQL. | Column name clashes between subclasses must be avoided with prefixes. |
| Supported out of the box by most ORMs. | The table can only grow; dropping a subclass leaves columns behind unless you clean up. |

The central tension is speed and simplicity against schema precision. Single Table Inheritance makes every read a single-table read and keeps the mapper trivial, and in return it gives up the database's ability to say "this column is required" in the straightforward way. Per-type check constraints recover most of that precision. When the hierarchy grows deep or the subclasses diverge so much that most of each row is null, the trade flips and a multi-table mapping becomes worth its joins.

## Implementation notes

- **Choose type codes carefully.** Store stable codes (`card`) rather than class names (`CardPaymentMethod`). Rails stores the class name by default, which makes renaming a class a data migration.
- **Index the type column with its common companions.** A composite index such as `(type, card_exp_year, card_exp_month)` or a partial index on `WHERE type = 'card'` serves subclass queries well.
- **Write per-type check constraints.** They are the main defense against corrupt rows; generate them from the mapping metadata if the hierarchy is large.
- **Handle unknown type codes explicitly.** A loader that meets a code it does not recognize (from a newer deployment, say) should fail with a clear error, not instantiate the base class.
- **Mix strategies when needed.** Some ORMs let one hierarchy use a single table for most subclasses and a secondary table for a field-heavy one.
- **Arriving from a type code field?** If the table already has a `type` column and the code is full of switches on it, [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/) in memory, and keep this mapping on disk.

## Known uses

- Ruby on Rails Active Record uses single table inheritance automatically when a model's table has a `type` column.
- The Java Persistence API supports `@Inheritance(strategy = InheritanceType.SINGLE_TABLE)` with `@DiscriminatorColumn`; it is the default strategy, and Hibernate and EclipseLink implement it.
- Entity Framework Core maps hierarchies with table per hierarchy by default, using a `Discriminator` column.
- Doctrine ORM for PHP offers single table inheritance with a discriminator map.

## Related patterns

- [Class Table Inheritance](../class-table-inheritance/): one table per class, joined on load; normalized but slower for polymorphic reads.
- [Concrete Table Inheritance](../concrete-table-inheritance/): one table per concrete class, unioned for polymorphic reads; no nulls but duplicated base columns.
- [Data Mapper](../data-mapper/): the mapper dispatches on the type code to build the right subclass.
- [Active Record](../active-record/): frameworks built on it commonly use this mapping for inheritance.
- [Identity Field](../identity-field/): the hierarchy shares one key space because all rows live in one table.
- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): the in-memory refactoring that often pairs with this mapping.
- [Single-Table Design](../single-table-design/): a NoSQL modeling technique that shares the name but not the purpose.
- [Embedded Value](../embedded-value/): another way to put structured data into one row, for values rather than subclasses.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The source of the pattern, alongside Class Table and Concrete Table Inheritance. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Single Table Inheritance", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/singleTableInheritance.html>
- Scott W. Ambler, "Mapping Objects to Relational Databases: O/R Mapping In Detail", Agile Data. Compares the inheritance mapping strategies. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, "Inheritance", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Ruby on Rails API, "ActiveRecord::Inheritance". <https://api.rubyonrails.org/classes/ActiveRecord/Inheritance.html>
- Hibernate ORM User Guide, "Inheritance". <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Christian Bauer, Gavin King, and Gary Gregory, *Java Persistence with Hibernate*, 2nd edition, Manning, 2015. <https://www.manning.com/books/java-persistence-with-hibernate-second-edition>
- Wikipedia, "Single Table Inheritance". <https://en.wikipedia.org/wiki/Single_Table_Inheritance>
