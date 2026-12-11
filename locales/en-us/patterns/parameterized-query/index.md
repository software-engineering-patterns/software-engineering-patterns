---
title: Parameterized Query
slug: parameterized-query
category: security
kind: pattern
summary: Send the SQL statement and its data to the database separately, with placeholders in the statement, so user-supplied values can never be parsed as SQL.
aliases:
  - Prepared Statement
  - Bind Variables
  - Query Parameterization
tags:
  - sql-injection
  - injection
  - owasp
  - databases
related:
  - input-validation
  - output-encoding
  - query-object
  - repository
  - defense-in-depth
  - principle-of-least-privilege
  - secure-by-default
---

# Parameterized Query

## Summary

A parameterized query keeps the shape of a SQL statement fixed in code and passes user-supplied values to the database as separate parameters, marked in the statement by placeholders such as `$1` or `?`. The database parses the statement first and binds the values afterward, so a value can only ever be a value. It is the standard, reliable defense against [SQL injection](https://en.wikipedia.org/wiki/SQL_injection).

## Also known as

Prepared Statement (strictly, a statement the database parses once and executes many times; most prepared-statement APIs are parameterized), Bind Variables (Oracle's term), Query Parameterization.

## Intent

Separate code from data in database access, so that no input, however crafted, can change what a query does.

## Problem

Picture the order history screen in a store's back office. Support agents search by customer email, filter by status, and sort by date or total. The first implementation builds SQL by concatenation:

```typescript
const sql = "SELECT id, email, status, total_cents FROM orders WHERE email = '" + email +
  "' AND status = '" + status + "' ORDER BY " + sortColumn;
```

It works in the demo. Then a customer named O'Brien cannot see their orders, because the apostrophe ends the string literal and the query fails. A curious user types `' OR '1'='1` in the email box and sees every order in the system. Someone else tries `'; UPDATE orders SET status = 'refunded' --`, and whether that runs depends only on whether the driver allows multiple statements per call. A request with `sortColumn=(SELECT password_hash FROM staff LIMIT 1)` probes the database through error messages.

The team tries escaping quotes with `replace(/'/g, "''")`. That fixes O'Brien, and fails against backslash tricks in some database configurations and multibyte character sets, against numeric fields where no quotes are involved, and against the `ORDER BY` clause, which escaping cannot help at all. Every new query is another chance to forget.

## Context and forces

- **SQL is a language, and concatenation builds programs.** Any value spliced into the text becomes part of the program the database compiles.
- **Escaping is context-dependent and fragile.** It depends on the database, its character set, server settings such as standard-conforming strings, and whether the value sits in a string, a number, or an identifier.
- **Queries are often dynamic.** Search screens add filters conditionally and let users pick sort orders, which tempts developers back toward string building.
- **Some parts cannot be parameters.** Table names, column names, sort directions, and SQL keywords are structure, not data, and no placeholder can stand in for them.
- **Performance and correctness matter too.** Databases can cache the [query plan](https://en.wikipedia.org/wiki/Query_plan) of a parameterized statement, and typed parameters avoid conversion bugs with dates and decimals.

## Solution

Write the SQL statement with placeholders where values go, and hand the values to the driver as a separate array. The driver sends the statement text and the parameters to the database separately (for example, in PostgreSQL's extended query protocol, as distinct parse and bind steps), or, in some client libraries, substitutes them with correct escaping for the exact server. Either way, the database parses the statement before it ever sees the values.

For the parts of a query that cannot be parameters, map user choices onto a fixed allowlist of SQL fragments in code. The user picks a key such as `"newest"`; your code translates it to `created_at DESC`. User text never reaches the SQL string.

The participants are:

- **Statement template**: SQL text with placeholders, written by developers and fixed at build time or assembled only from fragments in code.
- **Parameters**: the values, bound by position or name, typed by the driver.
- **Driver**: transports statement and parameters separately, or substitutes them safely.
- **Database**: parses and plans the statement, then executes it with the bound values.
- **Identifier allowlist**: maps user choices to known column names, sort directions, and other structural fragments.

A parameterized query differs from [Output Encoding](../output-encoding/): encoding makes data safe to embed in a single string, while parameterization avoids embedding altogether by using a separate channel. It also differs from [Input Validation](../input-validation/), which is a useful extra layer but cannot be the main defense, because legitimate data such as O'Brien contains SQL metacharacters. And it is lower level than [Query Object](../query-object/) or [Repository](../repository/): those organize queries, and their implementations should parameterize underneath.

## Structure

```mermaid
sequenceDiagram
    participant App as Order search
    participant Driver as Database driver
    participant DB as PostgreSQL
    App->>Driver: text "... WHERE email = $1 AND status = ANY($2)", values [email, statuses]
    Driver->>DB: Parse (statement text only)
    DB-->>Driver: statement parsed
    Driver->>DB: Bind ($1, $2 as typed values)
    Driver->>DB: Execute
    DB-->>App: rows
```

The statement crosses the wire before any user data. By the time values arrive, the database has already decided which parts of the statement are keywords, identifiers, and operators, so a quote or semicolon inside a value is just a character in a string. Drivers that substitute values on the client compress these steps into one message, but the separation still holds in your code.

## Example

The example uses a minimal database interface shaped like the popular node-postgres client (`query(text, values)` with `$1`, `$2` placeholders). A small builder keeps placeholder numbering correct when filters are optional, which is where hand-written parameterization usually breaks.

```typescript
interface Db {
  query<Row>(text: string, values: readonly unknown[]): Promise<{ rows: Row[] }>;
}

class SqlBuilder {
  private readonly parts: string[] = [];
  private readonly values: unknown[] = [];

  // Appends a fragment written in code; each "?" becomes the next $n placeholder.
  add(fragment: string, ...params: unknown[]): this {
    let i = 0;
    const text = fragment.replace(/\?/g, () => {
      if (i >= params.length) throw new Error(`Too few parameters for: ${fragment}`);
      this.values.push(params[i++]);
      return `$${this.values.length}`;
    });
    if (i !== params.length) throw new Error(`Too many parameters for: ${fragment}`);
    this.parts.push(text);
    return this;
  }

  build(): { text: string; values: readonly unknown[] } {
    return { text: this.parts.join(" "), values: [...this.values] };
  }
}

// Escape LIKE wildcards so a user's "%" matches a literal percent sign.
const likeContains = (term: string) => `%${term.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

const SORTS = {
  newest: "created_at DESC, id DESC",
  oldest: "created_at ASC, id ASC",
  largest: "total_cents DESC, id DESC",
} as const;

type OrderStatus = "pending" | "paid" | "shipped" | "refunded";

interface OrderSearch {
  email?: string;
  statuses?: OrderStatus[];
  noteContains?: string;
  placedAfter?: Date;
  sort: keyof typeof SORTS;
  limit: number;
}

interface OrderRow { id: string; email: string; status: OrderStatus; total_cents: number; created_at: Date }

export async function searchOrders(db: Db, s: OrderSearch): Promise<OrderRow[]> {
  const q = new SqlBuilder().add("SELECT id, email, status, total_cents, created_at FROM orders WHERE true");

  if (s.email) q.add("AND lower(email) = lower(?)", s.email);
  if (s.statuses?.length) q.add("AND status = ANY(?::text[])", s.statuses);
  if (s.noteContains) q.add("AND internal_note LIKE ? ESCAPE '\\'", likeContains(s.noteContains));
  if (s.placedAfter) q.add("AND created_at >= ?", s.placedAfter);

  q.add(`ORDER BY ${SORTS[s.sort]}`); // structure from an allowlist, never from the request
  q.add("LIMIT ?", Math.min(Math.max(1, Math.trunc(s.limit)), 200));

  const { text, values } = q.build();
  const { rows } = await db.query<OrderRow>(text, values);
  return rows;
}
```

The HTTP handler validates the request shape and then calls the search. Note that the hostile email from the problem is passed through untouched: it simply matches no rows.

```typescript
declare const db: Db;

function parseSort(raw: string | null): keyof typeof SORTS {
  return raw !== null && Object.hasOwn(SORTS, raw) ? (raw as keyof typeof SORTS) : "newest";
}

async function handleOrderSearch(params: URLSearchParams): Promise<OrderRow[]> {
  return searchOrders(db, {
    email: params.get("email") ?? undefined,           // "' OR '1'='1" is just an odd email address
    statuses: params.getAll("status").filter((s): s is OrderStatus =>
      ["pending", "paid", "shipped", "refunded"].includes(s)),
    noteContains: params.get("note") ?? undefined,
    sort: parseSort(params.get("sort")),               // "(SELECT ...)" falls back to "newest"
    limit: Number(params.get("limit") ?? 50) || 50,
  });
}

// Produces:
// text:   SELECT ... WHERE true AND lower(email) = lower($1) AND status = ANY($2::text[])
//         ORDER BY created_at DESC, id DESC LIMIT $3
// values: ["' OR '1'='1", ["paid", "shipped"], 50]
```

Two details are easy to miss. `= ANY($2)` passes a whole array as one parameter, which avoids building `IN ($2, $3, $4, ...)` by hand. And `LIKE` patterns need their own escaping of `%` and `_`, because parameterization protects the SQL grammar, not the pattern language inside the value. A wildcard there is not injection, but it can return surprising results or make a search expensive.

## When to use

- Every time a query includes a value that did not come from a constant in your code: request data, file contents, messages, and values read from your own database.
- In stored procedures that build dynamic SQL internally; use the database's parameterized execution (for example `EXECUTE ... USING` in PL/pgSQL or `sp_executesql` with parameters in SQL Server).
- With query builders and object-relational mappers (ORMs), whose normal APIs parameterize, especially when you drop into their raw SQL escape hatches.
- For other query languages that offer parameters: Cypher, SPARQL, LDAP libraries with filter builders, and search engines with templated queries.

## When to not use

- For identifiers and keywords: table names, column names, sort directions, and `LIMIT` in some databases cannot be placeholders. Use an allowlist mapping, or the driver's identifier-quoting function for names that come from your own configuration.
- When the database or driver does not support parameters for a statement type (some DDL commands, for instance). Avoid user input in such statements, or validate it against a strict allowlist.
- As a reason to skip [Input Validation](../input-validation/). Parameterization stops injection; it does not stop a negative quantity or a 10 MB string.
- As protection for the output. Data stored safely through parameters can still carry a script into an HTML page; encode it when rendering.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Eliminates SQL injection for every parameterized value, by construction | Does not cover identifiers, keywords, or dynamic structure |
| Handles quotes, Unicode, dates, and binary data correctly | Dynamic queries need a builder to keep placeholder numbering straight |
| Enables plan caching for statements executed repeatedly | Server-side prepared statements can interact badly with connection poolers in transaction mode |
| Easy to audit: SQL text is static and greppable | Generic cached plans can be slower than custom plans for skewed data |
| Supported by every mainstream driver and ORM | Raw SQL escape hatches in ORMs reintroduce the risk if misused |

The central tension is between dynamic queries and fixed structure. Users want flexible search, and flexibility pulls toward building SQL strings at run time. Keep the flexibility in the choice of fragments, all written in code, and keep every user-supplied value in the parameter list. When a requirement seems to demand user text in the SQL structure, that requirement needs an allowlist, not an escape function.

## Implementation notes

- **Ban string concatenation into SQL.** Static analysis rules and code review checklists can flag template literals or `+` passed to query functions. In TypeScript, a tagged template (the style postgres.js and Slonik use) that turns every interpolation into a parameter makes the safe form the easy form.
- **Know your driver's mode.** Some drivers substitute parameters on the client with escaping (for example, mysql2's `query`), while others use server-side binding (mysql2's `execute`, node-postgres). Both are safe when used properly; client-side substitution depends on the driver knowing the connection's character set.
- **Watch ORM escape hatches.** Prisma's `$queryRaw` tagged template parameterizes; `$queryRawUnsafe` does not. Sequelize and TypeORM have similar pairs. Make the unsafe forms rare and reviewed.
- **Second-order injection is still injection.** A value read from your own table and concatenated into another query is as dangerous as one read from a request.
- **Pair with least privilege.** Give the application's database account only the rights it needs, so a missed spot cannot drop tables; see [Principle of Least Privilege](../principle-of-least-privilege/).
- **Test with hostile values.** Include O'Brien, quotes, semicolons, comment markers, and wildcard characters in your test fixtures.

## Known uses

- JDBC's `PreparedStatement`, ADO.NET's `SqlParameter`, Python's DB-API placeholders, and PHP's PDO prepared statements are the standard database interfaces on their platforms.
- node-postgres accepts `query(text, values)` with numbered placeholders; postgres.js and Slonik use tagged templates that turn interpolations into parameters.
- PostgreSQL's extended query protocol separates Parse, Bind, and Execute messages at the wire level.
- ORMs such as Hibernate, Entity Framework Core, Django's ORM, and ActiveRecord parameterize the queries they generate.

## Related patterns

- [Input Validation](../input-validation/): a second layer that rejects nonsense; never a substitute for parameters.
- [Output Encoding](../output-encoding/): the same goal for HTML and other single-string outputs where no separate data channel exists.
- [Query Object](../query-object/): a higher-level way to build queries; its SQL generation should parameterize underneath.
- [Repository](../repository/): hides queries behind a collection-like interface, which keeps parameterized SQL in one place.
- [Principle of Least Privilege](../principle-of-least-privilege/): limits the damage if an injection slips through.
- [Defense in Depth](../defense-in-depth/): parameters, validation, least privilege, and monitoring together.
- [Secure by Default](../secure-by-default/): libraries whose simplest API is the parameterized one.

## References and further reading

- OWASP Cheat Sheet Series, "SQL Injection Prevention Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, "Query Parameterization Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html>
- OWASP, "A03:2021 Injection", OWASP Top 10. <https://owasp.org/Top10/A03_2021-Injection/>
- MITRE, "CWE-89: Improper Neutralization of Special Elements used in an SQL Command ('SQL Injection')". <https://cwe.mitre.org/data/definitions/89.html>
- node-postgres documentation, "Queries". <https://node-postgres.com/features/queries>
- Justin Clarke and others, *SQL Injection Attacks and Defense*, 2nd edition, Syngress, 2012.
- Bobby Tables, "A guide to preventing SQL injection". <https://bobby-tables.com/>
- Wikipedia, "Prepared statement". <https://en.wikipedia.org/wiki/Prepared_statement>
- Wikipedia, "SQL injection". <https://en.wikipedia.org/wiki/SQL_injection>
