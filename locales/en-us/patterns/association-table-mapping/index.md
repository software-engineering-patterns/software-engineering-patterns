---
title: Association Table Mapping
slug: association-table-mapping
category: enterprise-application
kind: pattern
summary: Store a many-to-many association between objects as a separate link table whose rows hold a foreign key to each side.
aliases:
  - Join Table
  - Link Table
  - Junction Table
tags:
  - object-relational-mapping
  - persistence
  - associations
  - relational-databases
related:
  - foreign-key-mapping
  - identity-field
  - identity-map
  - lazy-load
  - data-mapper
  - n-1-query-problem
  - entity-attribute-value-model
  - unit-of-work
---

# Association Table Mapping

## Summary

Association Table Mapping stores a many-to-many relationship in a table of its own. Each row of that link table pairs the key of one object with the key of another, so a product in three categories produces three rows. The link table has no counterpart class in memory: the mapper reads it to fill collections on both sides and writes it when those collections change.

## Also known as

Join table, link table, junction table, or cross-reference table. In data modeling the same structure is called an [associative entity](https://en.wikipedia.org/wiki/Associative_entity). ORMs name it through annotations such as `@ManyToMany` with `@JoinTable` in the Java Persistence API, `has_and_belongs_to_many` in Rails, and skip navigations in Entity Framework Core.

## Intent

Represent a [many-to-many](https://en.wikipedia.org/wiki/Many-to-many_(data_model)) association between objects in a relational schema without breaking normal form, while keeping the in-memory model free of an artificial link object.

## Problem

An online store sells products, and products belong to categories. A trail running shoe appears under "Running", "Footwear", and "Spring Sale". "Spring Sale" contains hundreds of products. In memory this is easy: each `Product` has an array of `Category` references.

[Foreign Key Mapping](../foreign-key-mapping/) cannot store it. A foreign key column on `products` holds one category, not three. Putting the key on `categories` gives each category one product. You could add `category_1`, `category_2`, `category_3` columns, but the fourth category breaks the schema and every query must check all three columns. You could store a comma-separated list of IDs in a text column, which Bill Karwin calls the "Jaywalking" antipattern: no constraint can protect the IDs, no index can find "all products in category 12" efficiently, and a renamed or deleted category leaves garbage behind.

The relational answer is a third table whose only job is to record which pairs exist. The challenge for the application is that this table has no natural object. Code that adds a category to a product should not have to construct a "ProductCategoryLink"; the mapper has to hide the table while still keeping it correct and keeping loads fast.

## Context and forces

- **Both sides have many partners.** Neither table can hold the link without repeating rows or columns.
- **The in-memory model wants plain collections.** A product's categories are a list of `Category` objects, and that is what domain code should see.
- **Integrity matters.** A link to a deleted product or a duplicate pair is a bug the database can prevent with constraints and a composite primary key.
- **Loading costs an extra hop.** Every product load must touch the link table, and loading a page of products one by one multiplies queries.
- **Collections change incrementally.** Domain code adds and removes categories; the mapper must translate that into inserts and deletes of link rows.
- **Links tend to grow data.** Product teams soon ask for "position within category" or "featured since", and a pure link table has nowhere to put it.

## Solution

Create a link table with two foreign key columns, one for each side of the association, and make the pair the [composite key](https://en.wikipedia.org/wiki/Composite_key). Both referenced classes need an [Identity Field](../identity-field/) to supply those keys.

To load an object's collection, select from the link table joined to the far table, filtered by the near key. To load the collections of many objects at once, filter by a set of near keys and group the result in memory. Run every far-side row through an [Identity Map](../identity-map/) so that "Running" is one object no matter how many products reference it.

To save, compare the collection in memory with the pairs stored in the link table, then delete the pairs that disappeared and insert the new ones. An alternative used by many tools is to delete every link row for the owner and reinsert the whole collection. That is simpler and safe because link rows carry no data of their own, though it writes more and can churn indexes.

Participants:

- **The two associated classes** (`Product` and `Category`), each holding a collection (or one of them, if the association is navigated in one direction).
- **The link table** (`product_categories`), with two foreign keys and a composite primary key.
- **The mapper** that owns the association, which reads and writes the link table and has no in-memory class for it.

## Structure

```mermaid
erDiagram
  PRODUCTS ||--o{ PRODUCT_CATEGORIES : "is listed in"
  CATEGORIES ||--o{ PRODUCT_CATEGORIES : "lists"
  PRODUCTS {
    int id PK
    string sku
    string name
  }
  PRODUCT_CATEGORIES {
    int product_id PK, FK
    int category_id PK, FK
  }
  CATEGORIES {
    int id PK
    string name
  }
```

The diagram shows the database side. A product has zero or more link rows, and so does a category; each link row belongs to exactly one of each. In memory there is no `ProductCategory` class. `Product.categories` is a plain array, and the `ProductMapper` is the only code that knows the link table exists.

## Example

The mapper loads a page of products and their categories in two queries regardless of page size, and saves category changes with a set difference.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class Category {
  constructor(readonly id: number, public name: string) {}
}

class Product {
  constructor(
    readonly id: number,
    readonly sku: string,
    public name: string,
    public categories: Category[] = [],
  ) {}

  addCategory(category: Category): void {
    if (!this.categories.some((c) => c.id === category.id)) this.categories.push(category);
  }

  removeCategory(categoryId: number): void {
    this.categories = this.categories.filter((c) => c.id !== categoryId);
  }
}

type ProductRow = { id: number; sku: string; name: string };
type LinkRow = { product_id: number; category_id: number; category_name: string };

class ProductMapper {
  private readonly categoryMap = new Map<number, Category>();

  constructor(private readonly db: Sql) {}

  async findPage(limit: number, offset: number): Promise<Product[]> {
    const rows = await this.db.query<ProductRow>(
      "SELECT id, sku, name FROM products ORDER BY id LIMIT $1 OFFSET $2",
      [limit, offset],
    );
    const products = rows.map((r) => new Product(r.id, r.sku, r.name));
    await this.loadCategories(products);
    return products;
  }

  // One query for the whole page avoids a link-table lookup per product.
  private async loadCategories(products: Product[]): Promise<void> {
    if (products.length === 0) return;
    const byId = new Map(products.map((p) => [p.id, p]));
    const links = await this.db.query<LinkRow>(
      `SELECT pc.product_id, c.id AS category_id, c.name AS category_name
         FROM product_categories pc
         JOIN categories c ON c.id = pc.category_id
        WHERE pc.product_id = ANY($1)
        ORDER BY c.name`,
      [[...byId.keys()]],
    );
    for (const link of links) {
      const category = this.category(link.category_id, link.category_name);
      byId.get(link.product_id)!.categories.push(category);
    }
  }

  private category(id: number, name: string): Category {
    let c = this.categoryMap.get(id);
    if (!c) {
      c = new Category(id, name);
      this.categoryMap.set(id, c);
    }
    return c;
  }

  async saveCategories(product: Product, db: Sql = this.db): Promise<void> {
    const stored = await db.query<{ category_id: number }>(
      "SELECT category_id FROM product_categories WHERE product_id = $1",
      [product.id],
    );
    const before = new Set(stored.map((r) => r.category_id));
    const after = new Set(product.categories.map((c) => c.id));

    const removed = [...before].filter((id) => !after.has(id));
    const added = [...after].filter((id) => !before.has(id));

    if (removed.length > 0) {
      await db.query(
        "DELETE FROM product_categories WHERE product_id = $1 AND category_id = ANY($2)",
        [product.id, removed],
      );
    }
    if (added.length > 0) {
      await db.query(
        `INSERT INTO product_categories (product_id, category_id)
         SELECT $1, unnest($2::int[])
         ON CONFLICT DO NOTHING`,
        [product.id, added],
      );
    }
  }
}

// Usage: move every product in a discontinued category into "Clearance".
export async function retireCategory(db: Sql, retiredId: number, clearance: Category): Promise<number> {
  const mapper = new ProductMapper(db);
  let changed = 0;
  for (let offset = 0; ; offset += 100) {
    const page = await mapper.findPage(100, offset);
    if (page.length === 0) break;
    const affected = page.filter((p) => p.categories.some((c) => c.id === retiredId));
    await db.transaction(async (tx) => {
      for (const product of affected) {
        product.removeCategory(retiredId);
        product.addCategory(clearance);
        await mapper.saveCategories(product, tx);
      }
    });
    changed += affected.length;
  }
  return changed;
}
```

The schema behind it:

```sql
CREATE TABLE product_categories (
  product_id  integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  category_id integer NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, category_id)
);
CREATE INDEX product_categories_by_category ON product_categories (category_id, product_id);
```

The composite primary key prevents duplicate pairs and serves lookups by product. The second index serves the reverse question, "which products are in this category", which the primary key's column order cannot answer efficiently. `ON DELETE CASCADE` is safe here because a link row means nothing once either end is gone.

## When to use

- The relationship is genuinely many-to-many: products and categories, users and roles, students and courses, articles and tags.
- You want the database to guarantee that every link points at real rows and that no pair is recorded twice.
- The link carries no data of its own, or only data you are comfortable treating as part of the mapping (such as a sort position).
- Queries from both directions matter, for example "categories of this product" and "products in this category".
- You need to replace a comma-separated ID column or a set of numbered columns (`tag1`, `tag2`, `tag3`) with something constraints and indexes can work with.

## When to not use

- The relationship is one-to-many. A single foreign key on the child, via [Foreign Key Mapping](../foreign-key-mapping/), needs one fewer table and one fewer join.
- The link has real business data and behavior, such as an enrollment with a grade and an enrollment date. Promote it to a first-class class and table, mapped with two Foreign Key Mappings, so the domain can talk about it.
- The "far side" is a small fixed set of flags. A few boolean columns, or an array column in a database that supports it, may be simpler when you never query by flag.
- The whole collection is only ever read and written as part of its owner and never queried across owners. A [Serialized LOB](../serialized-lob/) may be enough, at the cost of integrity.
- You are tempted to make one link table hold pairs of any types with a "type" column. That polymorphic link cannot have real foreign keys; consider separate link tables per pair instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Represents many-to-many links in normal form with full referential integrity. | Every load and save touches an extra table and an extra join. |
| Queries work in both directions with ordinary joins and indexes. | Loading collections one owner at a time causes the [N+1 Query Problem](../n-1-query-problem/). |
| The domain model stays clean: no link class, just collections. | The link table has no identity in memory, so tracking changes requires diffing. |
| Adding or removing a link is a small, cheap insert or delete. | When the link gains attributes, the mapping has to be reworked into a real entity. |
| Cascading deletes clean up links automatically. | Bidirectional collections must be kept in sync by hand if both sides are loaded. |

The central tension is between a domain model that wants to pretend links are free and a database that makes them a table. Association Table Mapping keeps the pretense in memory and pays for it in the mapper: extra queries, diffing logic, and careful batching. That works well while the link is purely structural. The moment the business starts asking questions about the link itself ("when was this product added to the sale?"), the pretense breaks, and you are better off modeling the link explicitly.

## Implementation notes

- **Choose one owning side.** If both `Product` and `Category` expose collections, let only one mapper write the link table. The Java Persistence API makes this explicit with `mappedBy` on the inverse side.
- **Batch both directions.** Load link rows for a set of owners with `ANY($1)` or `IN`, then group in memory. Apply [Lazy Load](../lazy-load/) only when collections are often unused.
- **Index the reverse direction.** The composite primary key covers one direction; add an index that starts with the other column.
- **Delete-and-reinsert is a valid shortcut** for small collections whose link rows hold no extra data. It is easier to get right than diffing, and a [Unit of Work](../unit-of-work/) can apply it at commit time.
- **Watch for ordered collections.** If order matters, add a `position` column to the link table and rewrite positions on save. At that point the link is starting to carry data; keep an eye on whether it deserves its own class.
- **Do not confuse it with Entity-Attribute-Value.** A link table pairs keys of two entity tables. The [Entity-Attribute-Value Model](../entity-attribute-value-model/) stores arbitrary attributes as rows, which is a different trade-off with weaker typing.

## Known uses

- The Java Persistence API's `@ManyToMany` with `@JoinTable`, implemented by Hibernate and EclipseLink.
- Ruby on Rails Active Record's `has_and_belongs_to_many` uses a bare join table, while `has_many :through` maps a join model when the link carries data.
- Entity Framework Core creates an implicit join entity for many-to-many relationships with skip navigations, and lets you configure an explicit join entity with payload.
- Django's `ManyToManyField` creates an intermediary table automatically and accepts a `through` model for links with extra fields.
- Prisma supports implicit many-to-many relations backed by a generated relation table, and explicit ones with a model for the link.

## Related patterns

- [Foreign Key Mapping](../foreign-key-mapping/): the simpler mapping for one-to-one and one-to-many links; each column of the link table is itself a foreign key.
- [Identity Field](../identity-field/): supplies the keys that the link table stores.
- [Identity Map](../identity-map/): keeps one in-memory object per shared row, such as a category referenced by many products.
- [Lazy Load](../lazy-load/): defers loading a collection that requires the extra join.
- [Data Mapper](../data-mapper/): the layer that hides the link table from the domain model.
- [Unit of Work](../unit-of-work/): can collect link inserts and deletes and apply them at commit.
- [N+1 Query Problem](../n-1-query-problem/): the performance trap of loading link rows owner by owner.
- [Entity-Attribute-Value Model](../entity-attribute-value-model/): a superficially similar table of rows that solves a different problem.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The source of the pattern. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Association Table Mapping", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/associationTableMapping.html>
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010. The "Jaywalking" chapter covers the comma-separated alternative and why an intersection table beats it. <https://pragprog.com/titles/bksqla/sql-antipatterns/>
- Scott W. Ambler, "Mapping Objects to Relational Databases: O/R Mapping In Detail", Agile Data. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, "Many-to-many relationships", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/modeling/relationships/many-to-many>
- Ruby on Rails Guides, "Active Record Associations". <https://guides.rubyonrails.org/association_basics.html>
- Prisma documentation, "Many-to-many relations". <https://www.prisma.io/docs/orm/prisma-schema/data-model/relations/many-to-many-relations>
- Wikipedia, "Associative entity". <https://en.wikipedia.org/wiki/Associative_entity>
- Wikipedia, "Many-to-many (data model)". <https://en.wikipedia.org/wiki/Many-to-many_(data_model)>
