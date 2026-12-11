---
title: Concrete Table Inheritance
slug: concrete-table-inheritance
category: enterprise-application
kind: pattern
summary: Map an inheritance hierarchy to relational tables with one self-contained table per concrete class, each holding every field that class has, inherited ones included.
aliases:
  - Table per Concrete Class
  - Table per Concrete Type
  - Leaf Table Inheritance
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - database-design
related:
  - class-table-inheritance
  - single-table-inheritance
  - data-mapper
  - identity-field
  - foreign-key-mapping
  - metadata-mapping
  - query-object
---

# Concrete Table Inheritance

## Summary

Concrete Table Inheritance stores each concrete class of an inheritance hierarchy in its own table, and each of those tables holds every column the class needs, including the fields it inherits. Abstract superclasses get no table at all. Reading or writing one object touches exactly one table, which makes single-class access fast and simple, while questions that span the whole hierarchy need a `UNION` and cross-table rules such as unique keys need extra care.

## Also known as

Table per Concrete Class in Hibernate (`InheritanceType.TABLE_PER_CLASS`), Table per Concrete Type (TPC) in Entity Framework Core, and Leaf Table Inheritance in some writing. SQLAlchemy calls it concrete table inheritance.

## Intent

Represent each concrete class as one complete, independent table, so that every object lives in exactly one row and the common case of working with one known type needs no joins and no unused columns.

## Problem

Picture a store that sells two very different kinds of product. Physical products have a weight, package dimensions, a shipping class, and a warehouse bin. Digital products have a download URL, a file size, and a license seat count. Both share a SKU (stock keeping unit), a name, a price, and an active flag, so in code you model an abstract `Product` with `PhysicalProduct` and `DigitalProduct` beneath it.

The fulfillment service only ever deals with physical products: it picks, packs, and weighs them, thousands of times an hour. The license service only ever deals with digital products. Neither wants to see the other's rows or columns.

With Single Table Inheritance, both services read one wide `products` table full of columns that are empty for half the rows, and you cannot make `weight_grams` `NOT NULL`. With Class Table Inheritance, every fulfillment lookup joins `products` to `physical_products`, and every insert touches two tables. Both pay a cost for a [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) that these services never use.

What you want is for "a physical product" to be one row in one table, with every column meaningful and constrained, and for the abstract `Product` to exist in code without forcing a table of its own.

## Context and forces

- **Most access is by known concrete type.** Each feature, screen, or service works with one kind of object.
- **Each table should be self-describing.** Every column applies to every row, so `NOT NULL` and `CHECK` constraints are honest.
- **Joins and multi-table writes add latency and lock contention.** Avoiding them helps hot paths.
- **Some questions still span the hierarchy.** Search by name, "is this SKU taken", or a sitewide price report need every product.
- **Identity must be unique across the hierarchy.** An order line that says "product 9f3c..." has to mean one product, whichever table it lives in.
- **Superclass changes ripple.** A field added to the abstract class must be added to every concrete table.

## Solution

Give each concrete class its own table. Into that table go the columns for the class's own fields and for every field it inherits from its superclasses. Abstract classes have no table; their fields appear, duplicated, in each concrete table below them. One object is one row in one table.

To load an object whose class you know, read the one table. To load an object whose class you do not know, either query every concrete table (usually with `UNION ALL` over the shared columns), or keep enough information elsewhere, such as in the referencing row, to know which table to look in.

Because there is no common table, the database cannot by itself guarantee that an identifier or a SKU is unique across tables. You solve that with keys that are unique by construction (UUIDs or a shared sequence), and with application checks or a small shared key table for business keys.

The participants are:

- **Concrete tables**: one per concrete class, each complete and independent.
- **Abstract classes**: exist only in code; their fields are repeated in each concrete table.
- **Per-class mappers**: usually one [Data Mapper](../data-mapper/) per concrete class, each trivially simple.
- **Polymorphic finder**: a component that answers hierarchy-wide questions by querying all concrete tables and combining the results.
- **Key generator**: the source of identifiers that are unique across all tables (see [Identity Field](../identity-field/)).

## Structure

```mermaid
flowchart LR
    subgraph Code
        Product["Product (abstract)<br/>id, sku, name, priceCents, active"]
        Physical["PhysicalProduct<br/>weightGrams, shippingClass"]
        Digital["DigitalProduct<br/>downloadUrl, fileSizeBytes, licenseSeats"]
        Product --> Physical
        Product --> Digital
    end
    subgraph Database
        PT[("physical_products<br/>id, sku, name, price_cents, active,<br/>weight_grams, shipping_class")]
        DT[("digital_products<br/>id, sku, name, price_cents, active,<br/>download_url, file_size_bytes, license_seats")]
    end
    Physical -. "one row" .-> PT
    Digital -. "one row" .-> DT
```

`Product` has no table. `PhysicalProduct` maps to `physical_products`, which repeats the shared columns (`id`, `sku`, `name`, `price_cents`, `active`) alongside its own. `DigitalProduct` does the same in `digital_products`. A fulfillment query reads one table with no joins. A catalog-wide search reads both tables and combines them, and only the shared columns line up across that combination.

## Example

The schema repeats the shared columns in each table. A small `product_skus` table enforces SKU uniqueness across the hierarchy, because neither concrete table can do it alone.

```sql
CREATE TABLE product_skus (
  sku  text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('physical', 'digital'))
);

CREATE TABLE physical_products (
  id             uuid PRIMARY KEY,
  sku            text NOT NULL UNIQUE REFERENCES product_skus (sku),
  name           text NOT NULL,
  price_cents    integer NOT NULL CHECK (price_cents >= 0),
  active         boolean NOT NULL,
  weight_grams   integer NOT NULL CHECK (weight_grams > 0),
  shipping_class text NOT NULL
);

CREATE TABLE digital_products (
  id              uuid PRIMARY KEY,
  sku             text NOT NULL UNIQUE REFERENCES product_skus (sku),
  name            text NOT NULL,
  price_cents     integer NOT NULL CHECK (price_cents >= 0),
  active          boolean NOT NULL,
  download_url    text NOT NULL,
  file_size_bytes bigint NOT NULL,
  license_seats   integer NOT NULL CHECK (license_seats > 0)
);
```

The domain classes:

```typescript
export type ProductKind = "physical" | "digital";
export type ShippingClass = "letter" | "parcel" | "freight";

export interface ProductFields {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
  active: boolean;
}

export abstract class Product {
  abstract readonly kind: ProductKind;
  constructor(readonly fields: ProductFields) {}
}

export class PhysicalProduct extends Product {
  readonly kind = "physical";
  constructor(fields: ProductFields, readonly weightGrams: number, readonly shippingClass: ShippingClass) {
    super(fields);
  }
}

export class DigitalProduct extends Product {
  readonly kind = "digital";
  constructor(
    fields: ProductFields,
    readonly downloadUrl: string,
    readonly fileSizeBytes: number,
    readonly licenseSeats: number,
  ) {
    super(fields);
  }
}
```

Each concrete class has a plain, single-table mapper. A shared base class handles the inherited columns so they are not written out twice.

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  price_cents: number;
  active: boolean;
}

const fieldsFrom = (row: ProductRow): ProductFields => ({
  id: row.id,
  sku: row.sku,
  name: row.name,
  priceCents: row.price_cents,
  active: row.active,
});

abstract class ConcreteProductMapper<T extends Product, Row extends ProductRow> {
  protected abstract readonly table: string;
  protected abstract readonly kind: ProductKind;
  protected abstract ownColumns(product: T): Record<string, unknown>;
  protected abstract load(row: Row): T;

  constructor(protected readonly db: Sql) {}

  async insert(product: T): Promise<void> {
    const f = product.fields;
    const columns: Record<string, unknown> = {
      id: f.id, sku: f.sku, name: f.name, price_cents: f.priceCents, active: f.active,
      ...this.ownColumns(product),
    };
    const names = Object.keys(columns);
    const placeholders = names.map((_, i) => `$${i + 1}`).join(", ");
    await this.db.transaction(async (tx) => {
      await tx.query("INSERT INTO product_skus (sku, kind) VALUES ($1, $2)", [f.sku, this.kind]);
      await tx.query(
        `INSERT INTO ${this.table} (${names.join(", ")}) VALUES (${placeholders})`,
        Object.values(columns),
      );
    });
  }

  async findById(id: string): Promise<T | undefined> {
    const [row] = await this.db.query<Row>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    return row ? this.load(row) : undefined;
  }

  async findActive(): Promise<T[]> {
    const rows = await this.db.query<Row>(`SELECT * FROM ${this.table} WHERE active ORDER BY name`);
    return rows.map((row) => this.load(row));
  }
}

interface PhysicalRow extends ProductRow {
  weight_grams: number;
  shipping_class: ShippingClass;
}

export class PhysicalProductMapper extends ConcreteProductMapper<PhysicalProduct, PhysicalRow> {
  protected readonly table = "physical_products";
  protected readonly kind = "physical";
  protected ownColumns(p: PhysicalProduct) {
    return { weight_grams: p.weightGrams, shipping_class: p.shippingClass };
  }
  protected load(row: PhysicalRow) {
    return new PhysicalProduct(fieldsFrom(row), row.weight_grams, row.shipping_class);
  }
}

interface DigitalRow extends ProductRow {
  download_url: string;
  file_size_bytes: string; // bigint arrives as a string from most drivers
  license_seats: number;
}

export class DigitalProductMapper extends ConcreteProductMapper<DigitalProduct, DigitalRow> {
  protected readonly table = "digital_products";
  protected readonly kind = "digital";
  protected ownColumns(p: DigitalProduct) {
    return { download_url: p.downloadUrl, file_size_bytes: p.fileSizeBytes, license_seats: p.licenseSeats };
  }
  protected load(row: DigitalRow) {
    return new DigitalProduct(fieldsFrom(row), row.download_url, Number(row.file_size_bytes), row.license_seats);
  }
}
```

Hierarchy-wide questions go through a separate finder that unions the shared columns and then, if needed, delegates to the right concrete mapper:

```typescript
export interface ProductSummary extends ProductFields {
  kind: ProductKind;
}

export class ProductCatalog {
  constructor(
    private readonly db: Sql,
    private readonly physical: PhysicalProductMapper,
    private readonly digital: DigitalProductMapper,
  ) {}

  async search(term: string, limit = 20): Promise<ProductSummary[]> {
    const rows = await this.db.query<ProductRow & { kind: ProductKind }>(
      `SELECT id, sku, name, price_cents, active, 'physical' AS kind FROM physical_products
         WHERE active AND name ILIKE $1
       UNION ALL
       SELECT id, sku, name, price_cents, active, 'digital' AS kind FROM digital_products
         WHERE active AND name ILIKE $1
       ORDER BY name
       LIMIT $2`,
      [`%${term}%`, limit],
    );
    return rows.map((row) => ({ ...fieldsFrom(row), kind: row.kind }));
  }

  async load(summary: ProductSummary): Promise<Product | undefined> {
    return summary.kind === "physical"
      ? this.physical.findById(summary.id)
      : this.digital.findById(summary.id);
  }
}
```

In use, the fulfillment service touches one table and nothing else, while the storefront search pays for the union:

```typescript
const physical = new PhysicalProductMapper(db);
const digital = new DigitalProductMapper(db);
const catalog = new ProductCatalog(db, physical, digital);

await physical.insert(
  new PhysicalProduct(
    { id: crypto.randomUUID(), sku: "MUG-BLUE-12", name: "Blue mug", priceCents: 1_800, active: true },
    420,
    "parcel",
  ),
);

const shippable = await physical.findActive(); // one table, no joins
const hits = await catalog.search("mug");      // both tables, shared columns only
const first = hits[0] ? await catalog.load(hits[0]) : undefined;
console.log(shippable.length, first?.kind);
```

The table name in the mapper comes from a constant, never from user input, so the string interpolation is safe; every value still goes through a bound parameter to avoid [SQL injection](https://en.wikipedia.org/wiki/SQL_injection).

## When to use

- Almost all reads and writes target one known concrete class, and hierarchy-wide queries are rare or can be slower.
- The concrete classes share few fields and have many of their own, so a single table would be mostly empty.
- Different teams or services own different concrete types and want independent tables they can index, partition, and migrate on their own schedule.
- The superclass is a convenience for code reuse rather than a concept other tables need to reference.
- You want the fewest moving parts per object: one row, one table, one simple mapper.

## When to not use

- Other tables need a foreign key to "any product" (order lines, reviews, wishlists). Without a shared table there is nothing to reference; [Class Table Inheritance](../class-table-inheritance/) gives you one.
- Polymorphic queries are common, such as listing mixed collections in one sorted, paged feed. Unions over many tables are slow to write, hard to index, and painful to paginate.
- The superclass changes often. Every new shared field is a migration on every concrete table, which is easy to get wrong.
- The hierarchy is small and the subclasses differ by a column or two. [Single Table Inheritance](../single-table-inheritance/) is simpler and supports polymorphic queries for free.
- Objects change concrete class during their life, which here means moving a row from one table to another.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One object is one row in one table; no joins for single-class access | Hierarchy-wide queries need `UNION ALL` across every concrete table |
| Every column applies to every row, so constraints are honest | No single table to reference, so foreign keys to the base type are not possible |
| Each table can be indexed, partitioned, and tuned for its own workload | Identifiers and business keys must be kept unique across tables by other means |
| Simple mappers, simple inserts, no multi-table transactions for one object | Shared columns are duplicated; a superclass change is a migration on every table |
| Adding a concrete class adds a table without touching others | Moving an object to another class means moving its row between tables |
| Tables are easy for outside readers to understand | Reports over "all products" must know every table and keep up as tables are added |

The central tension is between fast, independent access to each concrete type and the ability to treat the hierarchy as one thing. Concrete Table Inheritance optimizes hard for the first: it is the simplest possible mapping when code works with one class at a time. It gives up the shared identity that makes references and cross-type queries easy. If you find yourself writing the same `UNION` in several places, or wishing for a foreign key to the base class, the hierarchy is being used polymorphically more than this pattern expects, and Class Table or Single Table Inheritance will serve you better.

## Implementation notes

- **Make primary keys unique across tables.** Use UUIDs or a single shared database sequence for all concrete tables. Separate per-table auto-increment counters will hand out the same `id` twice, and an [Identity Map](../identity-map/) keyed only by `id` will then confuse two objects.
- **Guard business keys explicitly.** A small key table (like `product_skus` above), a trigger, or a check in a single service is needed to keep values like SKUs unique across tables.
- **Handle references to the base type deliberately.** Common choices are a pair of columns (`product_kind`, `product_id`) with no database-enforced foreign key, or one nullable foreign key column per concrete table with a `CHECK` that exactly one is set. Both are workarounds, so count how many you need before choosing this pattern.
- **Keep the union in one place.** Put hierarchy-wide queries in one finder or a database view so a new concrete table is added in one spot. Select only the shared columns, padded with `NULL` for anything else, and list columns explicitly rather than relying on `SELECT *` column order.
- **Automate shared columns.** A superclass field change must hit every table; generate the migrations from the class definitions or a [Metadata Mapping](../metadata-mapping/) rather than editing each by hand.
- **Know your database's built-ins.** PostgreSQL table inheritance lets a parent table query its children automatically, which resembles this pattern, but its documentation warns that unique constraints and foreign keys do not span the parent and children.
- **Test cross-table invariants.** Write tests that try to insert duplicate identifiers and SKUs across tables, since no single constraint protects you.

## Known uses

- Hibernate and the Jakarta Persistence API support this mapping as `@Inheritance(strategy = InheritanceType.TABLE_PER_CLASS)`, using `UNION` queries for polymorphic loads.
- Entity Framework Core supports it as the table-per-concrete-type (TPC) strategy since EF Core 7.0, and its documentation recommends key generation that is unique across tables, such as sequences or GUIDs.
- SQLAlchemy supports concrete table inheritance, including polymorphic loading through a union.
- Django's abstract base classes produce the same table layout: each child model gets a table with the inherited fields, and the abstract parent gets none, although Django does not offer polymorphic queries across them.
- TypeORM documents this layout as "Concrete Table Inheritance" using an abstract base entity.

## Related patterns

- [Class Table Inheritance](../class-table-inheritance/): one table per class with shared keys; supports references to the base type at the cost of joins.
- [Single Table Inheritance](../single-table-inheritance/): the whole hierarchy in one table; cheap polymorphic queries, many empty columns.
- [Data Mapper](../data-mapper/): the layer that implements the mapping; here, typically one small mapper per concrete class.
- [Identity Field](../identity-field/): identity must be unique across all concrete tables, which shapes how you generate it.
- [Foreign Key Mapping](../foreign-key-mapping/): harder here, because there is no single target table for references to the base type.
- [Metadata Mapping](../metadata-mapping/): lets an ORM generate the repeated columns and union queries from one declaration.
- [Query Object](../query-object/): a good home for the hierarchy-wide union so callers do not repeat it.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The original catalog entry, including the discussion of keys that must be unique across tables. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Concrete Table Inheritance", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/concreteTableInheritance.html>
- Scott W. Ambler, "Mapping Objects to Relational Databases: O/R Mapping In Detail", agiledata.org. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, "Inheritance", Entity Framework Core documentation. Covers the TPC strategy and its key generation requirements. <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Hibernate ORM User Guide, "Inheritance" section. <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- SQLAlchemy documentation, "Mapping Class Inheritance Hierarchies". <https://docs.sqlalchemy.org/en/20/orm/inheritance.html>
- PostgreSQL documentation, "Inheritance". Includes the caveats on unique constraints and foreign keys across inheriting tables. <https://www.postgresql.org/docs/current/ddl-inherit.html>
- Wikipedia, "Object-relational mapping". <https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping>
