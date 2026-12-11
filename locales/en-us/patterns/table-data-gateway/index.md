---
title: Table Data Gateway
slug: table-data-gateway
category: enterprise-application
kind: pattern
summary: One object per database table that holds all the SQL for that table, offering find, insert, update, and delete methods that take and return plain data.
aliases:
  - Data Access Object
  - DAO
tags:
  - poeaa
  - data-source
  - persistence
  - sql
related:
  - row-data-gateway
  - active-record
  - data-mapper
  - repository
  - gateway
  - table-module
  - transaction-script
  - record-set
---

# Table Data Gateway

## Summary

A table data gateway is a single object that knows how to talk to one database table. It holds every SQL statement for that table behind methods such as `findById`, `findByCustomer`, `insert`, and `updateStatus`, and it passes plain data in and out. There is one gateway instance per table, not one per row, and it contains no business logic. The rest of the application never writes SQL for that table directly.

## Also known as

Data Access Object (DAO), from the Core J2EE patterns catalog, is a close relative and in practice often means the same thing. See [data access object](https://en.wikipedia.org/wiki/Data_access_object) on Wikipedia.

## Intent

Separate SQL from application logic by giving each table one gateway that encapsulates all access to it, so queries are written once, can be reviewed and tuned in one place, and can be replaced by a fake in tests.

## Problem

You inherit a shipping service written as [transaction scripts](../transaction-script/). Every script builds its own SQL: one script selects shipments by order, another selects them by carrier and status, a third updates tracking numbers, and the admin screen has its own select with slightly different columns. The column `carrier_ref` was renamed to `tracking_number` last month, and three of the eight queries broke in production because nobody found them.

There are other problems too. One script builds a `WHERE` clause by string concatenation, an open door for [SQL injection](https://en.wikipedia.org/wiki/SQL_injection). The database administrator wants to add an index and asks which queries touch the `shipments` table; nobody can answer without a full-text search. And unit tests for the scripts need a real database, because the SQL is woven into the logic.

You want the SQL for each table in one place, behind an interface the scripts can call, without committing to a full object-relational mapping layer.

## Context and forces

- **SQL is a different language.** Mixing it into business code makes both harder to read and review.
- **Queries should be findable.** Schema changes, index tuning, and security reviews need to see every statement that touches a table.
- **Logic should not care about storage.** Scripts and modules want "open shipments for this carrier", not a `SELECT` string.
- **Simplicity matters.** A full mapping layer is too heavy for a codebase organized around procedures or record sets.
- **Tests need seams.** Replacing data access with an in-memory fake should be easy.
- **Tables are not objects.** The gateway mirrors the table's shape; it does not try to model behavior.

## Solution

Create one class per table (or view, or stored procedure set). Give it methods for every query and command the application needs against that table. Each method takes simple parameters (ids, filter values, plain data objects) and returns plain data: an array of row objects, a single row, a [Record Set](../record-set/), or an affected-row count. All SQL, parameter binding, and column-to-field translation live inside the gateway. The gateway is stateless apart from its connection, so one instance can serve the whole application.

The participants are:

- **Table data gateway**: `ShipmentGateway`, with `findById`, `findOpenByCarrier`, `insert`, `markDelivered`, and so on.
- **Row type**: a plain data structure for what a query returns. It has no behavior.
- **Connection or transaction**: passed in or injected, so callers control the transaction boundary.
- **Callers**: transaction scripts, [Table Module](../table-module/) classes, or a [Service Layer](../service-layer/).

How it differs from neighbors in this catalog:

- A [Row Data Gateway](../row-data-gateway/) has one object per row, with finders on a separate class; the table data gateway has one object per table and returns plain data.
- [Active Record](../active-record/) puts SQL and business logic on the same per-row object; the table data gateway has no business logic at all.
- A [Data Mapper](../data-mapper/) moves data between rich domain objects and tables, keeping both ignorant of each other; the table data gateway knows nothing of domain objects.
- A [Repository](../repository/) presents a collection of domain aggregates; the table data gateway presents a table.
- [Gateway](../gateway/) is the general pattern of wrapping any external resource; this is the version specialized for a database table.

## Structure

```mermaid
classDiagram
    class ShipmentGateway {
      +findById(id) ShipmentRow
      +findOpenByCarrier(carrier) ShipmentRow[]
      +insert(row) void
      +markDelivered(id, at) number
    }
    class ShipmentRow {
      id
      orderId
      carrier
      trackingNumber
      status
    }
    class DispatchScript
    class TrackingScript
    DispatchScript --> ShipmentGateway
    TrackingScript --> ShipmentGateway
    ShipmentGateway ..> ShipmentRow : returns
    ShipmentGateway --> Database
```

Scripts call gateway methods and receive `ShipmentRow` values. The gateway is the only class that knows the table and column names. When the schema changes, you change one class and its tests.

## Example

```typescript
// Minimal SQL client; pg, mysql2, or a query builder would provide the real one.
export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

export type ShipmentStatus = "pending" | "in_transit" | "delivered" | "lost";

export interface ShipmentRow {
  id: string;
  orderId: string;
  carrier: string;
  trackingNumber: string | null;
  status: ShipmentStatus;
  shippedAt: Date | null;
  deliveredAt: Date | null;
}

const COLUMNS = `id, order_id AS "orderId", carrier, tracking_number AS "trackingNumber",
  status, shipped_at AS "shippedAt", delivered_at AS "deliveredAt"`;

export class ShipmentGateway {
  constructor(private readonly db: SqlClient) {}

  async findById(id: string): Promise<ShipmentRow | null> {
    const { rows } = await this.db.query<ShipmentRow>(`SELECT ${COLUMNS} FROM shipments WHERE id = $1`, [id]);
    return rows[0] ?? null;
  }

  async findByOrder(orderId: string): Promise<ShipmentRow[]> {
    const { rows } = await this.db.query<ShipmentRow>(
      `SELECT ${COLUMNS} FROM shipments WHERE order_id = $1 ORDER BY shipped_at NULLS LAST`,
      [orderId],
    );
    return rows;
  }

  async findOpenByCarrier(carrier: string, limit = 500): Promise<ShipmentRow[]> {
    const { rows } = await this.db.query<ShipmentRow>(
      `SELECT ${COLUMNS} FROM shipments
        WHERE carrier = $1 AND status IN ('pending', 'in_transit')
        ORDER BY shipped_at LIMIT $2`,
      [carrier, limit],
    );
    return rows;
  }

  async insert(row: Omit<ShipmentRow, "deliveredAt">): Promise<void> {
    await this.db.query(
      `INSERT INTO shipments (id, order_id, carrier, tracking_number, status, shipped_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [row.id, row.orderId, row.carrier, row.trackingNumber, row.status, row.shippedAt],
    );
  }

  async updateTracking(id: string, trackingNumber: string, shippedAt: Date): Promise<number> {
    const { rowCount } = await this.db.query(
      `UPDATE shipments SET tracking_number = $2, status = 'in_transit', shipped_at = $3
        WHERE id = $1 AND status = 'pending'`,
      [id, trackingNumber, shippedAt],
    );
    return rowCount;
  }

  /** Returns the number of rows changed, so callers can detect a lost race. */
  async markDelivered(id: string, deliveredAt: Date): Promise<number> {
    const { rowCount } = await this.db.query(
      `UPDATE shipments SET status = 'delivered', delivered_at = $2
        WHERE id = $1 AND status = 'in_transit'`,
      [id, deliveredAt],
    );
    return rowCount;
  }
}
```

A transaction script that processes a carrier's tracking feed uses the gateway and never touches SQL:

```typescript
interface CarrierEvent { trackingNumber: string; shipmentId: string; type: "delivered" | "lost"; at: Date }

export async function applyCarrierEvents(
  shipments: ShipmentGateway,
  events: CarrierEvent[],
): Promise<{ applied: number; skipped: string[] }> {
  let applied = 0;
  const skipped: string[] = [];

  for (const event of events) {
    if (event.type !== "delivered") {
      skipped.push(event.shipmentId);
      continue;
    }
    const changed = await shipments.markDelivered(event.shipmentId, event.at);
    if (changed === 1) applied++;
    else skipped.push(event.shipmentId); // unknown id, or not in transit
  }
  return { applied, skipped };
}

// In tests, a fake gateway stands in for the database.
class FakeShipmentGateway extends ShipmentGateway {
  delivered = new Map<string, Date>();
  constructor(private readonly inTransit: Set<string>) {
    super({ query: async () => ({ rows: [], rowCount: 0 }) });
  }
  override async markDelivered(id: string, at: Date): Promise<number> {
    if (!this.inTransit.has(id)) return 0;
    this.inTransit.delete(id);
    this.delivered.set(id, at);
    return 1;
  }
}
```

All eight queries for `shipments` now live in `ShipmentGateway`. Renaming a column is a one-file change, every statement uses bound parameters instead of string concatenation, and the database administrator can read the class to see which indexes matter. The gateway returns row counts from updates so the script can notice when a conditional update did not match, which is a simple and effective guard against concurrent changes.

## When to use

- Your domain logic is written as [Transaction Script](../transaction-script/) or [Table Module](../table-module/) and you want SQL out of it.
- You prefer writing SQL by hand (for performance, clarity, or database-specific features) but want it organized.
- The platform works naturally with record sets or plain row objects, so there is no domain object to map to.
- You need a seam for testing business logic without a database.
- You are wrapping stored procedures or views and want each set exposed through one typed interface.

## When to not use

- You have a rich [Domain Model](../domain-model/). A [Data Mapper](../data-mapper/) or [Repository](../repository/) fits better, because a table gateway would force your services to translate rows into objects by hand everywhere.
- Your logic is naturally per row and you want an object for each record; consider [Row Data Gateway](../row-data-gateway/) or [Active Record](../active-record/).
- An object-relational mapper or query builder already gives you typed, composable queries, and wrapping it again adds a layer with no benefit.
- Queries are mostly ad hoc reporting across many tables; a per-table gateway is the wrong unit, and a [Query Object](../query-object/) or dedicated read model fits better.

## Trade-offs

| Pros | Cons |
| --- | --- |
| All SQL for a table in one findable, reviewable place | Mirrors table structure, so it does not hide the schema from callers |
| Very simple: no mapping metadata, no identity tracking | Callers handle rows, not behavior-rich objects |
| Works with hand-tuned SQL and database-specific features | Finder methods multiply as query variations grow |
| Easy to fake in tests | Cross-table queries do not belong to any single gateway |
| Fits procedural and record-set code styles | No built-in change tracking or [Unit of Work](../unit-of-work/) |

The central tension is between simplicity and abstraction. A table data gateway is about the thinnest useful layer over a database: it hides SQL, not structure. That is exactly what Transaction Script and Table Module code needs, and exactly what a Domain Model does not, because the domain wants objects, not rows. The other pressure is method sprawl: every new filter tends to become a new finder. Keep finders named after real use cases, and when combinations explode, accept a small criteria object rather than adding `findByCarrierAndStatusAndDateRange`.

## Implementation notes

- **Always bind parameters.** Use [prepared statements](https://en.wikipedia.org/wiki/Prepared_statement) or the driver's placeholders. A gateway is the natural place to enforce this.
- **Let callers own transactions.** Accept a connection or transaction from the caller, or receive it at construction per unit of work, so several gateways can take part in one transaction.
- **Return plain data.** Rows as typed objects, arrays, or record sets. Avoid returning driver-specific types that leak the database library.
- **Map column names once.** Use column aliases or a small mapping function in the gateway so callers see consistent field names.
- **Report affected rows.** Returning counts from updates lets callers detect races and missing rows without an extra read.
- **Integration-test the gateway.** Test each gateway against a real database engine (often in a container), and use fakes for the logic above it.
- **One table, loosely.** A gateway can also wrap a view or a set of stored procedures, and a query that joins in a lookup table usually lives in the gateway of the main table it serves.

## Known uses

- The DAO pattern from the Core J2EE Patterns catalog, widely used in Java applications with JDBC.
- Spring's `JdbcTemplate` and Microsoft's ADO.NET `TableAdapter` classes are common building blocks for table gateways.
- Many Node.js codebases built on `pg`, Knex, or Kysely organize their queries into one module per table, which is this pattern.

## Related patterns

- [Row Data Gateway](../row-data-gateway/): one object per row instead of one per table.
- [Active Record](../active-record/): a row gateway with business logic added.
- [Data Mapper](../data-mapper/): maps rich domain objects to tables; use it with a domain model.
- [Repository](../repository/): a collection-like interface over domain aggregates, often built on top of mappers.
- [Gateway](../gateway/): the general pattern this specializes.
- [Table Module](../table-module/): its natural partner, consuming the record sets a gateway returns.
- [Transaction Script](../transaction-script/): another common caller.
- [Record Set](../record-set/): a typical return type on record-set platforms.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 10, "Data Source Architectural Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Table Data Gateway", PoEAA catalog. <https://martinfowler.com/eaaCatalog/tableDataGateway.html>
- Martin Fowler, "Gateway", martinfowler.com, 2021. <https://martinfowler.com/articles/gateway-pattern.html>
- Deepak Alur, John Crupi, and Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2nd edition, Prentice Hall, 2003. The Data Access Object pattern.
- Spring Framework documentation, "Using the JDBC Core Classes to Control Basic JDBC Processing and Error Handling". <https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html>
- OWASP, "SQL Injection Prevention Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html>
- Wikipedia, "Table data gateway". <https://en.wikipedia.org/wiki/Table_data_gateway>
- Wikipedia, "Data access object". <https://en.wikipedia.org/wiki/Data_access_object>
