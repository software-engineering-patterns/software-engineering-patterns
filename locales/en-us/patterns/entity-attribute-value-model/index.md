---
title: Entity-Attribute-Value Model
slug: entity-attribute-value-model
category: data
kind: pattern
summary: Store sparse, open-ended attributes as rows of (entity, attribute, value) instead of as columns, trading query simplicity and integrity for schema flexibility.
aliases:
  - EAV
  - Open schema
  - Vertical database model
  - Object-attribute-value model
tags:
  - relational-databases
  - schema-design
  - sparse-data
  - metadata-driven
related:
  - serialized-lob
  - single-table-inheritance
  - class-table-inheritance
  - concrete-table-inheritance
  - polyglot-persistence
  - denormalization
---

# Entity-Attribute-Value Model

## Summary

The Entity-Attribute-Value (EAV) model stores data as narrow rows of three parts: which entity, which attribute, and what value. Adding a new attribute means inserting a row into a metadata table, not altering a table. It suits sparse, fast-changing, user-defined attributes, and it is famous for being misused: as a general-purpose schema it gives up types, constraints, and simple queries, which is why Bill Karwin lists it among his SQL antipatterns.

## Also known as

EAV, open schema, vertical database model, object-attribute-value model, and, in clinical systems, the "row modeling" of observations. A variant with class and relationship metadata is called EAV/CR.

## Intent

Let a relational database hold entities whose set of attributes is large, sparse, and defined at run time, by moving attribute definitions from the schema into data, while keeping enough metadata (types, allowed values, required flags) to validate and present those attributes.

## Problem

You run an online marketplace. A laptop has screen size, RAM, CPU, and battery life. A T-shirt has size, color, fabric, and fit. A bicycle has frame size, wheel diameter, and number of gears. Category managers add new categories every week and want to add attributes ("refresh rate" for monitors, "vegan leather" for shoes) without waiting for a database migration and a deploy.

The obvious relational design, one column per attribute on a `product` table, ends up with hundreds of columns, almost all of them null for any given row. A table per category is cleaner but means a migration every time a category manager has an idea, and a search across categories becomes a union over dozens of tables. Clinical systems face the same shape at larger scale: there are tens of thousands of possible lab tests and observations, and any one patient visit records a handful.

You need to store attributes that the schema does not know about in advance, and still let people filter products by "RAM at least 16 GB".

## Context and forces

- **Sparsity.** The space of possible attributes is large; each entity uses a small subset. A column-per-attribute table is mostly [nulls](https://en.wikipedia.org/wiki/Null_(SQL)).
- **Change rate.** New attributes appear often, defined by domain experts rather than developers.
- **Relational infrastructure.** The rest of the system (orders, inventory, reporting) lives in a relational database with transactions, and you want product data there too.
- **Integrity.** You still want types, required fields, and allowed values, which a column definition would have given you for free.
- **Query cost.** Reconstructing one entity, or filtering on several attributes, requires pivoting rows back into columns.
- **Reporting.** Analysts and business intelligence tools expect one column per attribute.

## Solution

Split the data into three kinds of tables:

- **Entity table.** One row per thing (product, patient visit), with the attributes every entity has as normal columns: identifier, category, created date.
- **Attribute table (metadata).** One row per attribute definition: code, label, data type, unit, allowed values, whether it is required, and which category it applies to.
- **Value table.** One row per entity and attribute that has a value: entity id, attribute id, and the value.

The value is the hard part. A single `TEXT` column loses types and makes `ORDER BY` and range filters wrong. The usual fix is one typed column per data type (`value_text`, `value_number`, `value_date`, `value_boolean`) with a check that exactly one is set, or one value table per data type.

Applications never let users write arbitrary attribute names; every value refers to a defined attribute, and the application validates values against the attribute's metadata. This metadata-driven approach is what separates a disciplined EAV design, as in the clinical systems described by Prakash Nadkarni and colleagues, from the antipattern Karwin warns about, where a `(entity, attr_name, value)` table with free-text names quietly replaces the schema.

Keep EAV at the edges. The attributes every entity has, and anything you join, filter, or aggregate on constantly, belong in real columns.

## Structure

```mermaid
erDiagram
    CATEGORY ||--o{ PRODUCT : classifies
    CATEGORY ||--o{ ATTRIBUTE_DEFINITION : defines
    PRODUCT ||--o{ PRODUCT_ATTRIBUTE_VALUE : has
    ATTRIBUTE_DEFINITION ||--o{ PRODUCT_ATTRIBUTE_VALUE : types
    PRODUCT {
        uuid id PK
        text category_id FK
        text name
        int price_cents
    }
    ATTRIBUTE_DEFINITION {
        int id PK
        text category_id FK
        text code
        text data_type
        bool required
    }
    PRODUCT_ATTRIBUTE_VALUE {
        uuid product_id FK
        int attribute_id FK
        text value_text
        float value_number
        bool value_boolean
        date value_date
    }
```

`PRODUCT` holds what every product has. `ATTRIBUTE_DEFINITION` says which attributes each category may use and what type each one is. `PRODUCT_ATTRIBUTE_VALUE` holds one row per product and attribute, with the value in the column matching the attribute's type. The primary key of the value table is `(product_id, attribute_id)`, so a product cannot hold two values for one attribute.

## Example

The schema in PostgreSQL:

```sql
CREATE TABLE attribute_definition (
  id          serial PRIMARY KEY,
  category_id text NOT NULL REFERENCES category(id),
  code        text NOT NULL,
  label       text NOT NULL,
  data_type   text NOT NULL CHECK (data_type IN ('string', 'number', 'boolean', 'date')),
  required    boolean NOT NULL DEFAULT false,
  allowed     text[],
  UNIQUE (category_id, code)
);

CREATE TABLE product_attribute_value (
  product_id    uuid NOT NULL REFERENCES product(id) ON DELETE CASCADE,
  attribute_id  int  NOT NULL REFERENCES attribute_definition(id),
  value_text    text,
  value_number  double precision,
  value_boolean boolean,
  value_date    date,
  PRIMARY KEY (product_id, attribute_id),
  CHECK (num_nonnulls(value_text, value_number, value_boolean, value_date) = 1)
);
CREATE INDEX ON product_attribute_value (attribute_id, value_number);
CREATE INDEX ON product_attribute_value (attribute_id, value_text);
```

The application layer validates against the metadata, writes typed values, reassembles entities, and builds filter queries. Notice that each filter adds a join.

```typescript
type DataType = "string" | "number" | "boolean" | "date";
type AttributeValue = string | number | boolean | Date;

interface AttributeDefinition {
  id: number;
  code: string;
  label: string;
  dataType: DataType;
  required: boolean;
  allowed: string[] | null;
}

interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

const COLUMN: Record<DataType, string> = {
  string: "value_text",
  number: "value_number",
  boolean: "value_boolean",
  date: "value_date",
};

export class AttributeValidationError extends Error {}

export class ProductAttributeStore {
  constructor(private readonly db: Db) {}

  async definitions(categoryId: string): Promise<Map<string, AttributeDefinition>> {
    const rows = await this.db.query<AttributeDefinition>(
      `SELECT id, code, label, data_type AS "dataType", required, allowed
         FROM attribute_definition WHERE category_id = $1`,
      [categoryId],
    );
    return new Map(rows.map((d) => [d.code, d]));
  }

  async setAttributes(productId: string, categoryId: string, values: Record<string, AttributeValue>): Promise<void> {
    const defs = await this.definitions(categoryId);
    for (const def of defs.values()) {
      if (def.required && values[def.code] === undefined) {
        throw new AttributeValidationError(`${def.label} is required`);
      }
    }
    await this.db.transaction(async (tx) => {
      for (const [code, value] of Object.entries(values)) {
        const def = defs.get(code);
        if (!def) throw new AttributeValidationError(`Unknown attribute "${code}" for ${categoryId}`);
        checkType(def, value);
        const column = COLUMN[def.dataType];
        await tx.query(
          `INSERT INTO product_attribute_value (product_id, attribute_id, ${column})
           VALUES ($1, $2, $3)
           ON CONFLICT (product_id, attribute_id) DO UPDATE
             SET value_text = EXCLUDED.value_text, value_number = EXCLUDED.value_number,
                 value_boolean = EXCLUDED.value_boolean, value_date = EXCLUDED.value_date`,
          [productId, def.id, value],
        );
      }
    });
  }

  async getAttributes(productId: string): Promise<Record<string, AttributeValue>> {
    const rows = await this.db.query<{
      code: string;
      value_text: string | null;
      value_number: number | null;
      value_boolean: boolean | null;
      value_date: Date | null;
    }>(
      `SELECT d.code, v.value_text, v.value_number, v.value_boolean, v.value_date
         FROM product_attribute_value v
         JOIN attribute_definition d ON d.id = v.attribute_id
        WHERE v.product_id = $1`,
      [productId],
    );
    const result: Record<string, AttributeValue> = {};
    for (const r of rows) {
      result[r.code] = r.value_text ?? r.value_number ?? r.value_boolean ?? (r.value_date as Date);
    }
    return result;
  }

  /** Every filter becomes one more join against the value table. */
  async findProducts(
    categoryId: string,
    filters: { code: string; op: "=" | "<" | "<=" | ">" | ">="; value: AttributeValue }[],
  ): Promise<string[]> {
    const defs = await this.definitions(categoryId);
    const params: unknown[] = [categoryId];
    const joins = filters.map((f, i) => {
      const def = defs.get(f.code);
      if (!def) throw new AttributeValidationError(`Unknown attribute "${f.code}"`);
      checkType(def, f.value);
      params.push(def.id, f.value);
      const a = params.length - 1;
      return `JOIN product_attribute_value v${i}
                ON v${i}.product_id = p.id AND v${i}.attribute_id = $${a}
               AND v${i}.${COLUMN[def.dataType]} ${f.op} $${a + 1}`;
    });
    const rows = await this.db.query<{ id: string }>(
      `SELECT p.id FROM product p ${joins.join("\n")} WHERE p.category_id = $1`,
      params,
    );
    return rows.map((r) => r.id);
  }
}

function checkType(def: AttributeDefinition, value: AttributeValue): void {
  const ok =
    (def.dataType === "string" && typeof value === "string") ||
    (def.dataType === "number" && typeof value === "number" && Number.isFinite(value)) ||
    (def.dataType === "boolean" && typeof value === "boolean") ||
    (def.dataType === "date" && value instanceof Date);
  if (!ok) throw new AttributeValidationError(`${def.label} must be a ${def.dataType}`);
  if (def.allowed && !def.allowed.includes(String(value))) {
    throw new AttributeValidationError(`${def.label} must be one of ${def.allowed.join(", ")}`);
  }
}
```

Using it from a catalog service:

```typescript
declare const db: Db;
const attributes = new ProductAttributeStore(db);

await attributes.setAttributes("6f1c0e2a-8d4b-4c55-9a51-2d0c1b7e9f10", "laptops", {
  screen_inches: 14,
  ram_gb: 16,
  cpu_family: "arm",
  touchscreen: false,
});

const matches = await attributes.findProducts("laptops", [
  { code: "ram_gb", op: ">=", value: 16 },
  { code: "screen_inches", op: "<=", value: 14 },
]);
```

The validation code is the price of EAV made visible: everything that a column type, `NOT NULL`, and a `CHECK` constraint would have enforced is now application logic, and any writer that bypasses this class bypasses the rules. The filter query is the other price: two filters mean two joins against the same large table, and ten filters mean ten.

## When to use

- The attribute set is large and sparse, and most entities use few attributes: product specifications across many categories, clinical observations, laboratory results, sensor metadata.
- Domain experts, not developers, define new attributes, and they need to do so without schema migrations.
- You need attribute-level metadata anyway (labels, units, allowed values, display order) to drive generated forms and filters.
- You need per-value audit or history, where a row per value is a natural unit for timestamps and authorship.
- Your database lacks a good document type, or regulations require attributes to be individually addressable and auditable rows.

## When to not use

- The attributes are known at design time and change a few times a year. Use columns and migrations; see [Versioned Database Migrations](../versioned-database-migrations/).
- The variation follows a small, stable set of subtypes. Use [Single Table Inheritance](../single-table-inheritance/), [Class Table Inheritance](../class-table-inheritance/), or [Concrete Table Inheritance](../concrete-table-inheritance/).
- Your database has a good document column type such as PostgreSQL `jsonb` with indexing. A [Serialized LOB](../serialized-lob/) or JSON column with a schema in application code is usually simpler and faster.
- Data integrity rules matter more than flexibility: foreign keys from attribute values, uniqueness across entities, or cross-attribute constraints.
- The main workload is analytical. Pivoting EAV data for every report is slow and error-prone; load it into a wide table or [Star Schema](../star-schema/) first.

## Trade-offs

| Pros | Cons |
| --- | --- |
| New attributes without schema changes | Types, `NOT NULL`, foreign keys, and `CHECK` constraints move into application code |
| Storage proportional to values present, not to possible attributes | Reading one entity means many rows; filtering on N attributes means N joins |
| Metadata can drive forms, validation, and search facets | Queries are hard to write, optimize, and hand to analysts |
| Per-value auditing and history fit naturally | The query planner has poor statistics on a table that mixes every attribute |
| Works in any relational database | Easy to slide into the antipattern: free-text attribute names, untyped values, the whole domain in one table |

The central tension is between schema flexibility and everything the schema gives you for free. Every guarantee a column definition provides (a type, a constraint, a meaningful index, a readable query) has to be rebuilt by hand in an EAV design, and every developer who writes a query against it has to know the rebuilt rules. That cost is worth paying when attributes genuinely are data, defined and changed by the business at run time. It is not worth paying to avoid writing migrations. Today a typed JSON column is often the better compromise, and EAV earns its place mainly where per-value metadata, audit, or portability matter.

## Implementation notes

- **Use typed value columns,** or one value table per type. A single text column makes numeric comparisons and sorting wrong.
- **Never accept attribute names from users directly.** Always resolve through the attribute definition table, by id, as the example does.
- **Index for the filters you offer:** `(attribute_id, value_number)` and `(attribute_id, value_text)` let the planner find entities by one attribute value quickly.
- **Pivot for reads.** Build a materialized wide view, or a search index such as Elasticsearch or OpenSearch, for listing pages and faceted search, and keep EAV as the system of record.
- **Hybrid designs work well.** Common attributes as columns, sparse ones in EAV or JSON. Magento's catalog does this with static attributes on the entity table.
- **Version the metadata.** Changing an attribute's type or allowed values needs a migration of existing values, just like a column change would.
- **Test the validator as you would test a schema.** Missing required values, wrong types, unknown codes, and values outside the allowed list.

## Known uses

- Magento (Adobe Commerce) stores catalog and customer attributes in EAV tables split by data type.
- OpenMRS, the open-source medical record system, records clinical observations as concept and value rows.
- The i2b2 clinical research platform keeps facts in a central observation table keyed by patient, concept, and time.
- WordPress stores arbitrary post and user metadata in `wp_postmeta` and `wp_usermeta` key and value tables.

## Related patterns

- [Serialized LOB](../serialized-lob/): stores the flexible attributes as one serialized document per entity; today's JSON columns are its successor and the usual alternative to EAV.
- [Single Table Inheritance](../single-table-inheritance/): handles variation among a few known subtypes with nullable columns.
- [Class Table Inheritance](../class-table-inheritance/): one table per subtype; better when subtypes are stable.
- [Concrete Table Inheritance](../concrete-table-inheritance/): one complete table per concrete subtype, an option when subtypes rarely share queries.
- [Polyglot Persistence](../polyglot-persistence/): puts flexible attribute data in a document store instead of forcing it into relational rows.
- [Denormalization](../denormalization/): pivoting EAV rows into wide read models is a deliberate denormalization step.

## References and further reading

- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, chapter "Entity-Attribute-Value". <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Wikipedia, "Entity-attribute-value model". <https://en.wikipedia.org/wiki/Entity%E2%80%93attribute%E2%80%93value_model>
- Prakash M. Nadkarni, *Metadata-driven Software Systems in Biomedicine: Designing Systems that Can Adapt to Changing Knowledge*, Springer, 2011.
- Valentin Dinu and Prakash Nadkarni, "Guidelines for the effective use of entity-attribute-value modeling for biomedical databases", *International Journal of Medical Informatics*, 2007.
- Prakash M. Nadkarni et al., "Organization of heterogeneous scientific data using the EAV/CR representation", *Journal of the American Medical Informatics Association*, 1999.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Serialized LOB" and the inheritance mapping patterns, for the alternatives.
- PostgreSQL documentation, "JSON Types". <https://www.postgresql.org/docs/current/datatype-json.html>
- PostgreSQL documentation, "hstore". <https://www.postgresql.org/docs/current/hstore.html>
