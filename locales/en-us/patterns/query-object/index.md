---
title: Query Object
slug: query-object
category: enterprise-application
kind: pattern
summary: Represent a database query as an object built from domain terms, which can then translate itself into SQL or another query language.
aliases:
  - Criteria Object
  - Criteria Query
tags:
  - object-relational-mapping
  - persistence
  - querying
  - domain-specific-language
related:
  - repository
  - specification
  - interpreter
  - metadata-mapping
  - data-mapper
  - fluent-interface
  - builder
  - composite
---

# Query Object

## Summary

A Query Object is an object that represents a database query in terms of the domain model: fields, comparisons, combinations, ordering, and paging. Callers build it by composing criteria, and the Query Object turns itself into SQL (or a document query, or an API call) only at the last moment. It lets the rest of the application ask questions of the database without writing SQL strings or knowing table and column names.

## Also known as

Criteria Object, Criteria Query. Hibernate and the Jakarta Persistence API call their versions the Criteria API; .NET's LINQ (Language Integrated Query) expression trees are a language-level relative.

## Intent

Let code express queries in the vocabulary of the domain, as composable objects, and keep the translation into the database's query language in one place.

## Problem

You run the back office of an online store. The order search screen has a dozen optional filters: status, minimum total, placed-after date, customer email contains, shipping country, and a few more. Each combination produces a different `WHERE` clause.

The first version concatenates strings: `if (filters.status) sql += " AND status = '" + filters.status + "'"`. It works until someone searches for a customer called O'Brien and the query breaks, which is also when you realize it was a [SQL injection](https://en.wikipedia.org/wiki/SQL_injection) hole all along. The second version uses placeholders, but now the code is a tangle of index counters, the column names (`total_cents`, `placed_at`, `ship_country`) are scattered through the service layer, and when the database team renames `ship_country` to `shipping_country_code` you are grepping string literals across the codebase.

Then the reporting team wants the same filters for a CSV export, and the customer service tool wants "orders for this customer that are still open", which is the same logic again. Each copy of the string-building code drifts a little. What you need is a way to describe "orders that are pending or paid, over 100 dollars, placed this month" as a value, pass it around, reuse it, test it, and let one piece of code turn it into correct SQL.

## Context and forces

- **Queries are assembled dynamically.** Optional filters, user-chosen sort orders, and paging mean the SQL text is not known until run time.
- **SQL strings are brittle.** Hand-built strings invite injection bugs, typos, and placeholder mismatches that only show up when a query runs.
- **Callers think in domain terms.** The service layer knows about "orders" and "total", not `orders.total_cents`.
- **Schema knowledge should be in one place.** Column names scattered through the code make every rename a hunt.
- **Queries should be reusable and testable.** The same criteria should serve a screen, an export, and a test, ideally without a database.
- **Abstraction can leak or cost.** A query language of your own can hide what SQL actually runs, and it never covers everything SQL can do.

## Solution

Model a query as a tree of objects. Leaf criteria compare one domain field to a value (`total >= 10000`, `status in (pending, paid)`). Composite criteria combine others with `and` and `or`. The Query Object holds the criteria plus ordering and paging, and exposes a method that renders the whole tree into a query string with bound parameters. Field names are domain names; the Query Object uses mapping information, often from [Metadata Mapping](../metadata-mapping/), to translate them into columns.

This is the [Interpreter](../interpreter/) pattern applied to queries: the criteria tree is the abstract syntax, and rendering to SQL is one interpretation. Because the tree is just data, you can add other interpretations, such as evaluating it against objects in memory for tests or caching.

The participants are:

- **Criterion**: a leaf condition on one field, or a composite combining other criteria (a [Composite](../composite/)).
- **Query Object**: holds the criteria, ordering, and paging; offers a [Fluent Interface](../fluent-interface/) for building them.
- **Field mapping**: translates domain field names to column names.
- **Renderer**: walks the criteria tree and produces query text plus parameters. It is often a method on the query itself.
- **Executor**: usually a [Repository](../repository/) or [Data Mapper](../data-mapper/), which runs the rendered query and turns rows into domain objects.

## Structure

```mermaid
classDiagram
    class Query~T~ {
        +where(criterion) Query
        +orderBy(field, direction) Query
        +page(number, size) Query
        +toSql(table, columns) SqlText
        +matches(entity: T) boolean
    }
    class Criterion~T~ {
        <<union>>
    }
    class Comparison {
        field
        op
        value
    }
    class InList {
        field
        values
    }
    class Junction {
        op: and or
        criteria
    }
    class OrderRepository {
        +search(query) Order[]
    }
    Query o-- Criterion
    Criterion <|-- Comparison
    Criterion <|-- InList
    Criterion <|-- Junction
    Junction o-- Criterion
    OrderRepository --> Query : renders and runs
```

The client builds a `Query` by adding criteria in domain terms. A `Junction` holds other criteria, so arbitrarily nested `and` and `or` conditions form a tree. The repository asks the query to render itself against a table and a field-to-column map, executes the resulting text with its parameters, and maps the rows back to orders. The same tree can be evaluated directly against objects with `matches`.

## Example

Start with the domain type and the criteria. The helper functions use the type system so that `gte("totalCents", "lots")` or `eq("stauts", "paid")` fails to compile.

```typescript
export type OrderStatus = "pending" | "paid" | "shipped" | "cancelled";

export interface Order {
  id: string;
  customerEmail: string;
  status: OrderStatus;
  totalCents: number;
  shippingCountry: string;
  placedAt: Date;
}

type Field<T> = keyof T & string;
type Scalar = string | number | boolean | Date;

export type Criterion<T> =
  | { kind: "compare"; field: Field<T>; op: "=" | "<>" | ">" | ">=" | "<" | "<="; value: Scalar }
  | { kind: "in"; field: Field<T>; values: readonly Scalar[] }
  | { kind: "contains"; field: Field<T>; text: string }
  | { kind: "junction"; op: "AND" | "OR"; criteria: readonly Criterion<T>[] };

export const eq = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: "=", value });
export const gte = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: ">=", value });
export const lt = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: "<", value });
export const isIn = <T, K extends Field<T>>(field: K, values: readonly (T[K] & Scalar)[]): Criterion<T> =>
  ({ kind: "in", field, values });
export const contains = <T, K extends Field<T>>(field: K, text: string): Criterion<T> =>
  ({ kind: "contains", field, text });
export const anyOf = <T>(...criteria: Criterion<T>[]): Criterion<T> =>
  ({ kind: "junction", op: "OR", criteria });
```

The Query Object collects criteria, ordering, and paging, and knows two interpretations: SQL rendering and in-memory matching.

```typescript
export type ColumnMap<T> = Record<Field<T>, string>;
export interface SqlText {
  text: string;
  params: unknown[];
}

export class Query<T> {
  private readonly criteria: Criterion<T>[] = [];
  private readonly ordering: { field: Field<T>; direction: "ASC" | "DESC" }[] = [];
  private limit?: number;
  private offset = 0;

  where(criterion: Criterion<T>): this {
    this.criteria.push(criterion);
    return this;
  }

  orderBy(field: Field<T>, direction: "ASC" | "DESC" = "ASC"): this {
    this.ordering.push({ field, direction });
    return this;
  }

  page(pageNumber: number, pageSize: number): this {
    this.limit = pageSize;
    this.offset = (Math.max(pageNumber, 1) - 1) * pageSize;
    return this;
  }

  toSql(table: string, columns: ColumnMap<T>): SqlText {
    const params: unknown[] = [];
    const bind = (value: unknown) => `$${params.push(value)}`;

    const render = (c: Criterion<T>): string => {
      switch (c.kind) {
        case "compare":
          return `${columns[c.field]} ${c.op} ${bind(c.value)}`;
        case "in":
          return c.values.length ? `${columns[c.field]} = ANY(${bind(c.values)})` : "FALSE";
        case "contains":
          return `${columns[c.field]} ILIKE ${bind(`%${c.text.replace(/[\\%_]/g, "\\$&")}%`)}`;
        case "junction":
          return c.criteria.length
            ? `(${c.criteria.map(render).join(` ${c.op} `)})`
            : c.op === "AND" ? "TRUE" : "FALSE";
      }
    };

    let text = `SELECT * FROM ${table}`;
    if (this.criteria.length) text += ` WHERE ${this.criteria.map(render).join(" AND ")}`;
    if (this.ordering.length) {
      text += ` ORDER BY ${this.ordering.map((o) => `${columns[o.field]} ${o.direction}`).join(", ")}`;
    }
    if (this.limit !== undefined) text += ` LIMIT ${bind(this.limit)} OFFSET ${bind(this.offset)}`;
    return { text, params };
  }

  // A second interpretation of the same tree, for in-memory fakes and caches.
  matches(entity: T): boolean {
    const test = (c: Criterion<T>): boolean => {
      if (c.kind === "junction") {
        return c.op === "AND" ? c.criteria.every(test) : c.criteria.some(test);
      }
      const actual = entity[c.field] as unknown;
      switch (c.kind) {
        case "in":
          return c.values.some((v) => sameValue(actual, v));
        case "contains":
          return String(actual).toLowerCase().includes(c.text.toLowerCase());
        case "compare":
          return compare(actual, c.op, c.value);
      }
    };
    return this.criteria.every(test);
  }
}

const comparable = (v: unknown) => (v instanceof Date ? v.getTime() : v) as string | number | boolean;
const sameValue = (a: unknown, b: unknown) => comparable(a) === comparable(b);

function compare(a: unknown, op: string, b: unknown): boolean {
  const [x, y] = [comparable(a), comparable(b)];
  switch (op) {
    case "=": return x === y;
    case "<>": return x !== y;
    case ">": return x > y;
    case ">=": return x >= y;
    case "<": return x < y;
    default: return x <= y;
  }
}
```

The column mapping is the only place the schema appears. A repository runs the query:

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
}

const orderColumns: ColumnMap<Order> = {
  id: "id",
  customerEmail: "customer_email",
  status: "status",
  totalCents: "total_cents",
  shippingCountry: "shipping_country_code",
  placedAt: "placed_at",
};

interface OrderRow {
  id: string;
  customer_email: string;
  status: OrderStatus;
  total_cents: number;
  shipping_country_code: string;
  placed_at: Date;
}

export class OrderRepository {
  constructor(private readonly db: Sql) {}

  async search(query: Query<Order>): Promise<Order[]> {
    const { text, params } = query.toSql("orders", orderColumns);
    const rows = await this.db.query<OrderRow>(text, params);
    return rows.map((r) => ({
      id: r.id,
      customerEmail: r.customer_email,
      status: r.status,
      totalCents: r.total_cents,
      shippingCountry: r.shipping_country_code,
      placedAt: r.placed_at,
    }));
  }
}
```

The search screen translates its form into a query, without a single column name or SQL fragment:

```typescript
interface OrderSearchForm {
  statuses?: OrderStatus[];
  minTotalCents?: number;
  emailContains?: string;
  placedAfter?: Date;
  page?: number;
}

export function orderSearch(form: OrderSearchForm): Query<Order> {
  const q = new Query<Order>();
  if (form.statuses?.length) q.where(isIn<Order, "status">("status", form.statuses));
  if (form.minTotalCents !== undefined) q.where(gte<Order, "totalCents">("totalCents", form.minTotalCents));
  if (form.emailContains) q.where(contains<Order, "customerEmail">("customerEmail", form.emailContains));
  if (form.placedAfter) q.where(gte<Order, "placedAt">("placedAt", form.placedAfter));
  return q.orderBy("placedAt", "DESC").page(form.page ?? 1, 50);
}

const query = orderSearch({ statuses: ["pending", "paid"], minTotalCents: 10_000, emailContains: "o'brien" });
console.log(query.toSql("orders", orderColumns));
// { text: "SELECT * FROM orders WHERE status = ANY($1) AND total_cents >= $2
//          AND customer_email ILIKE $3 ORDER BY placed_at DESC LIMIT $4 OFFSET $5",
//   params: [["pending", "paid"], 10000, "%o'brien%", 50, 0] }

const results = await new OrderRepository(db).search(query);

// The same query object filters an in-memory list in a unit test:
const fixture: Order[] = [
  { id: "o1", customerEmail: "kate.obrien@example.com", status: "paid", totalCents: 12_500, shippingCountry: "IE", placedAt: new Date() },
];
console.log(new Query<Order>().where(anyOf<Order>(eq<Order, "status">("status", "paid"), lt<Order, "totalCents">("totalCents", 500))).matches(fixture[0]!));
```

The apostrophe in the email is harmless because every value is a bound parameter, and the rename of the country column touched one line in `orderColumns`. The explicit type arguments are only there because the helpers are generic over the entity; in a real codebase you would bind them once, for example with a small `orderCriteria` object whose functions are typed for `Order`.

## When to use

- Queries are built dynamically from optional filters, sort choices, and paging, and string concatenation is getting unsafe or unreadable.
- You want callers to query in domain terms and keep column names and SQL dialect details in one layer.
- The same criteria must run in several places: a screen, an export, a background job, and tests.
- You want an in-memory fake repository in tests that honors the same queries as the real database.
- You are building a [Repository](../repository/) and want a general `matching(query)` method rather than a long list of special-purpose finders.
- You target more than one backend (SQL plus a search index, say) and want one query representation with several renderers.

## When to not use

- Your queries are few and fixed. A named repository method with a hand-written, parameterized SQL statement is clearer and easier to tune.
- You already use an ORM or query builder with a good criteria API, LINQ, or a type-safe builder such as Kysely. Use that rather than writing your own.
- Queries need SQL features beyond simple criteria: window functions, recursive common table expressions, lateral joins, vendor-specific hints. A homemade query language will lag behind, and raw SQL is the honest choice.
- The requirement is a business rule ("an order is overdue if...") evaluated mostly in memory. That is [Specification](../specification/); a query object may render it, but the rule is the point.
- Reporting and analytics, where analysts need full SQL. Give them views and a read-only connection, not your domain query API.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Queries expressed in domain terms, independent of column names | Another abstraction to learn; developers must know what SQL it produces |
| Bound parameters by construction, eliminating string-built injection bugs | Never covers all of SQL; complex queries need an escape hatch |
| Criteria compose, so filters are reusable across screens and jobs | Generated SQL can be harder to tune than hand-written SQL |
| One place to change when the schema or dialect changes | Writing a full-featured query object is a big job; usually you should not |
| Queries are values: easy to log, cache, test, and pass around | In-memory and SQL interpretations can disagree (collation, null handling, case) |
| Several renderers can target different backends | Type safety of field names and values takes careful generic typing |

The central tension is between abstraction and access to the full power of the database. A Query Object gives you safety, reuse, and a domain vocabulary, and it hides the database just enough that you may forget what it is doing. The sweet spot is the large class of everyday filtered lists and searches, where criteria are simple and composition matters. When a query needs real SQL craft, step outside the Query Object, write the SQL, and give it a name in the repository. Fowler notes that a full Query Object is sophisticated to build and that most teams get one from a mapping tool rather than writing it themselves. That advice holds even more today, when mature query builders and ORMs exist in every major language.

## Implementation notes

- **Prefer immutability for reuse.** The example mutates for brevity. If queries are shared (a base query extended by several screens), have each builder method return a new instance so one caller cannot change another's query.
- **Keep the renderer dialect-aware.** Placeholder syntax (`$1` versus `?`), `ILIKE`, `= ANY(...)`, and paging syntax differ between databases. Put dialect choices in the renderer, not the criteria.
- **Escape wildcard characters in `LIKE` patterns.** Bound parameters prevent injection, but a user typing `%` still changes the meaning of a pattern.
- **Watch the two interpretations.** If you evaluate queries in memory for tests, the results must match the database on case sensitivity, null comparisons, and time zones. Keep an integration test that runs the same queries against a real database.
- **Whitelist sortable and filterable fields.** Taking field names from request parameters is safe only when they are checked against the column map, which typed `keyof` fields do at compile time but not at the HTTP boundary.
- **Consider Query by Example.** For simple equality searches, a partial domain object ("orders with this status and this country") can serve as the query, and the Query Object builds criteria from its non-empty fields.
- **Log the rendered SQL.** Debugging a query object without seeing its output is guesswork.

## Known uses

- Hibernate's Criteria API and the Jakarta Persistence Criteria API build queries as object graphs that are translated into SQL.
- LINQ in .NET represents queries over `IQueryable` as expression trees, which Entity Framework Core translates into SQL.
- SQLAlchemy's SQL expression language and ORM query API compose `select()` objects from column expressions and render them per dialect.
- Kysely and Knex.js are TypeScript and JavaScript query builders that represent queries as objects and compile them to SQL with bound parameters.
- Spring Data JPA supports Query by Example and specifications on top of the Jakarta Persistence Criteria API.

## Related patterns

- [Repository](../repository/): commonly accepts query objects (`matching(query)`) and executes them; the repository is the collection, the query object is the question.
- [Specification](../specification/): a domain rule object with `isSatisfiedBy`; a query object can render specifications to SQL, but a specification is first a business predicate.
- [Interpreter](../interpreter/): a Query Object is an interpreter for a small query language, with SQL rendering as one interpretation.
- [Metadata Mapping](../metadata-mapping/): supplies the field-to-column translation that lets queries use domain names.
- [Data Mapper](../data-mapper/): runs the rendered query and turns rows into objects.
- [Composite](../composite/): nested `and` and `or` criteria form a composite tree.
- [Fluent Interface](../fluent-interface/): the usual style for building queries step by step.
- [Builder](../builder/): related in construction style; a Builder assembles a product, while a Query Object is itself the product and can interpret itself.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The original catalog entry, including its relationship to Interpreter and Query by Example. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Query Object", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/queryObject.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. See Interpreter and Composite.
- Eric Evans and Martin Fowler, "Specifications". The paper that connects specification objects to query generation. <https://martinfowler.com/apsupp/spec.pdf>
- Oracle, "Using the Criteria API to Create Queries", The Java EE 7 Tutorial. <https://docs.oracle.com/javaee/7/tutorial/persistence-criteria.htm>
- Microsoft, "Language Integrated Query (LINQ)", C# documentation. <https://learn.microsoft.com/en-us/dotnet/csharp/linq/>
- Microsoft, "Querying Data", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/querying/>
- Kysely documentation. <https://kysely.dev/>
- Wikipedia, "Query by Example". <https://en.wikipedia.org/wiki/Query_by_Example>
