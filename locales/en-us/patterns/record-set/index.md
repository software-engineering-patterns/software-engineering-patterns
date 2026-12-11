---
title: Record Set
slug: record-set
category: enterprise-application
kind: pattern
summary: An in-memory representation of tabular data that looks like the result of a SQL query but can be passed around, edited, and written back to the database.
aliases:
  - Data Set
  - Row Set
  - Disconnected Result Set
tags:
  - persistence
  - data-access
  - tabular-data
  - databases
related:
  - table-module
  - table-data-gateway
  - unit-of-work
  - data-transfer-object
  - row-data-gateway
  - transaction-script
  - domain-model
  - optimistic-offline-lock
---

# Record Set

## Summary

A Record Set holds the rows and columns of a query result in memory, detached from the database connection that produced them. The rest of the application can read it, filter it, bind it to a grid, change values in it, and hand it back to be saved, all with an interface that mirrors the shape of the tables. It is the data structure that makes [Table Module](../table-module/) practical and that platforms such as ADO.NET built their tooling around.

## Also known as

Data Set (ADO.NET's `DataSet` and `DataTable`), Row Set (Java's `javax.sql.RowSet` family), [recordset](https://en.wikipedia.org/wiki/Recordset) (classic ADO and Microsoft Access), disconnected result set.

## Intent

Give the application a tabular structure that looks exactly like what a SQL query returns, yet lives independently of the connection, can be manipulated by code that knows nothing about SQL, and remembers what changed so the changes can be written back.

## Problem

You run a wholesale ordering back office. Sales staff open a customer's open orders in a grid, adjust quantities and discounts on several lines, delete one, add another, and press Save. Business logic in between recalculates line totals and checks credit limits. The data is naturally tabular: the screen shows rows, the database stores rows, and most of the rules ("total the discounted amounts for this customer") are set-oriented.

If you build this with a [Domain Model](../domain-model/), you write classes for orders and lines, map them with a [Data Mapper](../data-mapper/), and convert back to rows for the grid. That is a lot of machinery for logic that is mostly arithmetic over columns.

If you instead read rows with a raw database cursor, you hit other problems. A cursor such as a forward-only JDBC `ResultSet` is tied to an open connection, so you cannot hold it while a user edits for five minutes. It is read-only or awkwardly updatable. It does not remember which rows the user changed, so at save time you either rewrite every row or diff by hand. And the business logic that computes totals has to be written against whatever driver API you happened to use.

You want something in between: a table-shaped object you can fill from a query, disconnect, give to the grid and the business logic, and later reconcile with the database.

## Context and forces

- **The logic is tabular.** Set operations over columns are natural; object graphs add little.
- **Connections are scarce.** You cannot hold a database connection for the length of a user's edit session.
- **User interface tools want tables.** Data-bound grids, reports, and spreadsheets consume rows and columns directly.
- **Changes must be tracked.** Saving should issue only the inserts, updates, and deletes that actually happened.
- **Schema coupling.** A structure that mirrors the tables makes every caller depend on column names, so a schema change ripples outward.
- **Typing.** Generic column access by string is flexible and error-prone; generated typed wrappers are safer and need tooling.

## Solution

Build (or adopt from your platform) a class that holds a collection of tables, each with a column schema and a list of rows. Fill it from a query through a [Table Data Gateway](../table-data-gateway/), then close the connection. Code that works with the data reads and writes column values through the record set's interface. Each row keeps its original values and a state flag (unchanged, added, modified, deleted), so the record set acts as its own small [Unit of Work](../unit-of-work/): when you save, the gateway asks for the changes and writes only those.

Fowler's PoEAA stresses two properties. First, the record set should look exactly like a query result, so generic tools (grids, reporting, export) can consume it without knowing your domain. Second, it should be easy to disconnect from the data source and to manipulate in memory. He also distinguishes an implicit interface (`row["discount"]`) from an explicit one (`row.discount`), and favors explicit, typed access where the platform can generate it.

Participants:

- **Record Set**: the container of one or more tables, with schema and change tracking.
- **Row**: current values, original values, and a state flag.
- **Table Data Gateway**: runs queries that fill the record set and applies its changes back.
- **Table Module** or **Transaction Script**: business logic that reads and edits the record set.
- **Presentation**: grids and forms bound directly to the record set.

## Structure

```mermaid
sequenceDiagram
    participant UI as Order grid
    participant TM as OrderLinesModule
    participant RS as Record Set
    participant GW as OrderLineGateway
    participant DB as Database
    UI->>GW: loadOpenLines(customerId)
    GW->>DB: SELECT ... FROM order_lines
    DB-->>GW: rows
    GW-->>RS: fill and disconnect
    UI->>RS: edit quantity, delete row, add row
    UI->>TM: recalculate(rs)
    TM->>RS: write line totals
    UI->>GW: save(rs)
    GW->>RS: getChanges()
    GW->>DB: INSERT / UPDATE / DELETE (only changed rows)
    GW->>RS: acceptChanges()
```

The gateway is the only participant that touches the database. Between load and save the record set is an ordinary in-memory object: the grid edits it, the module computes over it, and nobody holds a connection.

## Example

A minimal typed record set with change tracking, a gateway that fills and saves it, and a Table Module that applies discount rules. The database client is any driver with a `query(text, params)` method, as `pg` provides.

```typescript
// record-set.ts
export type RowState = "unchanged" | "added" | "modified" | "deleted";

export class Row<T extends object> {
  private current: T;
  private original: T | undefined;
  state: RowState;

  constructor(values: T, state: RowState = "unchanged") {
    this.current = { ...values };
    this.original = state === "added" ? undefined : { ...values };
    this.state = state;
  }

  get<K extends keyof T>(column: K): T[K] {
    return this.current[column];
  }

  set<K extends keyof T>(column: K, value: T[K]): void {
    if (this.state === "deleted") throw new Error("cannot edit a deleted row");
    if (this.current[column] === value) return;
    this.current = { ...this.current, [column]: value };
    if (this.state === "unchanged") this.state = "modified";
  }

  delete(): void {
    this.state = "deleted";
  }

  values(): Readonly<T> {
    return this.current;
  }

  originalValues(): Readonly<T> | undefined {
    return this.original;
  }

  accept(): void {
    this.original = { ...this.current };
    this.state = "unchanged";
  }
}

export class RecordSet<T extends object> {
  private rows: Row<T>[] = [];

  constructor(readonly tableName: string, readonly columns: readonly (keyof T & string)[]) {}

  static fill<T extends object>(table: string, columns: readonly (keyof T & string)[], data: T[]): RecordSet<T> {
    const rs = new RecordSet<T>(table, columns);
    rs.rows = data.map((d) => new Row(d));
    return rs;
  }

  add(values: T): Row<T> {
    const row = new Row(values, "added");
    this.rows.push(row);
    return row;
  }

  /** Rows a user or grid should see: everything not deleted. */
  visible(): Row<T>[] {
    return this.rows.filter((r) => r.state !== "deleted");
  }

  getChanges(): Row<T>[] {
    return this.rows.filter((r) => r.state !== "unchanged");
  }

  acceptChanges(): void {
    this.rows = this.rows.filter((r) => r.state !== "deleted");
    for (const r of this.rows) r.accept();
  }
}
```

The gateway fills the record set, then writes back only what changed. Updates check the original `version` so that a concurrent edit is detected rather than silently overwritten.

```typescript
// order-line-gateway.ts
import { RecordSet } from "./record-set.js";

export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface OrderLine {
  id: string;
  orderId: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  discountPct: number;
  lineTotalCents: number;
  version: number;
}

const COLUMNS = ["id", "orderId", "sku", "quantity", "unitPriceCents", "discountPct", "lineTotalCents", "version"] as const;

export class OrderLineGateway {
  constructor(private readonly db: Db) {}

  async loadOpenLines(customerId: string): Promise<RecordSet<OrderLine>> {
    const { rows } = await this.db.query<OrderLine>(
      `SELECT l.id, l.order_id AS "orderId", l.sku, l.quantity,
              l.unit_price_cents AS "unitPriceCents", l.discount_pct AS "discountPct",
              l.line_total_cents AS "lineTotalCents", l.version
         FROM order_lines l JOIN orders o ON o.id = l.order_id
        WHERE o.customer_id = $1 AND o.status = 'open'`,
      [customerId],
    );
    return RecordSet.fill("order_lines", COLUMNS, rows);
  }

  async save(rs: RecordSet<OrderLine>): Promise<void> {
    await this.db.query("BEGIN");
    try {
      for (const row of rs.getChanges()) {
        const v = row.values();
        if (row.state === "added") {
          await this.db.query(
            `INSERT INTO order_lines (id, order_id, sku, quantity, unit_price_cents, discount_pct, line_total_cents, version)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 1)`,
            [v.id, v.orderId, v.sku, v.quantity, v.unitPriceCents, v.discountPct, v.lineTotalCents],
          );
        } else if (row.state === "modified") {
          const res = await this.db.query(
            `UPDATE order_lines SET quantity = $1, discount_pct = $2, line_total_cents = $3, version = version + 1
              WHERE id = $4 AND version = $5`,
            [v.quantity, v.discountPct, v.lineTotalCents, v.id, row.originalValues()!.version],
          );
          if (res.rowCount !== 1) throw new Error(`order line ${v.id} was changed by someone else`);
        } else if (row.state === "deleted" && row.originalValues()) {
          // rows added and deleted in the same session never reached the database
          await this.db.query("DELETE FROM order_lines WHERE id = $1 AND version = $2", [v.id, row.originalValues()!.version]);
        }
      }
      await this.db.query("COMMIT");
      rs.acceptChanges();
    } catch (err) {
      await this.db.query("ROLLBACK");
      throw err;
    }
  }
}
```

The business logic is a Table Module that works on the whole set at once:

```typescript
// order-lines-module.ts
import { RecordSet } from "./record-set.js";
import { OrderLine, OrderLineGateway } from "./order-line-gateway.js";

export class OrderLinesModule {
  constructor(private readonly lines: RecordSet<OrderLine>) {}

  /** Volume discount: 5% off any line of 100 units or more. */
  applyVolumeDiscounts(): void {
    for (const row of this.lines.visible()) {
      if (row.get("quantity") >= 100 && row.get("discountPct") < 5) row.set("discountPct", 5);
    }
  }

  recalculateTotals(): void {
    for (const row of this.lines.visible()) {
      const gross = row.get("quantity") * row.get("unitPriceCents");
      row.set("lineTotalCents", Math.round(gross * (1 - row.get("discountPct") / 100)));
    }
  }

  openBalanceCents(): number {
    return this.lines.visible().reduce((sum, r) => sum + r.get("lineTotalCents"), 0);
  }
}

// usage in an application service
export async function updateOpenOrders(
  gateway: OrderLineGateway,
  customerId: string,
  edits: { lineId: string; quantity: number }[],
  creditLimitCents: number,
): Promise<number> {
  const lines = await gateway.loadOpenLines(customerId); // connection released here
  for (const e of edits) {
    const row = lines.visible().find((r) => r.get("id") === e.lineId);
    if (row) row.set("quantity", e.quantity);
  }
  const module = new OrderLinesModule(lines);
  module.applyVolumeDiscounts();
  module.recalculateTotals();
  const balance = module.openBalanceCents();
  if (balance > creditLimitCents) throw new Error("edit would exceed the customer's credit limit");
  await gateway.save(lines); // only changed rows are written
  return balance;
}
```

The typed `get` and `set` give you Fowler's explicit interface: a misspelled column name is a compile error, not a runtime `undefined`.

## When to use

- Your business logic is organized as [Table Module](../table-module/) or [Transaction Script](../transaction-script/) and mostly operates on sets of rows.
- Your platform has strong record set support (ADO.NET, Delphi, Java `RowSet`) and data-aware UI controls that bind to it.
- Users edit tabular data in grids and save in batches, and you want only the real changes written.
- You need a generic, schema-shaped container to move query results between layers or to reporting and export tools.
- You must release the database connection while data is being viewed or edited.

## When to not use

- The domain logic is rich, with behavior that belongs on entities and invariants spanning object graphs. Use a [Domain Model](../domain-model/) with a [Data Mapper](../data-mapper/).
- Each row has meaningful behavior of its own and the logic is simple: [Active Record](../active-record/) or [Row Data Gateway](../row-data-gateway/) keep code next to the data.
- You are sending data across a service boundary to clients you do not control. A purpose-built [Data Transfer Object](../data-transfer-object/) gives a stable contract; a record set leaks your table schema.
- You only need to stream a large result once. A forward-only cursor uses far less memory than materializing every row.
- Your language and tooling have no good record set support and you would be writing the change tracking yourself for a single screen.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Mirrors the database, so mapping is trivial. | Couples every user of the record set to the table schema. |
| Works offline: no connection held during edits. | Holds the whole result in memory. |
| Built-in change tracking saves only what changed. | Generic string-keyed access is easy to get wrong without typed wrappers. |
| Generic tools (grids, reports, exports) consume it directly. | Behavior has nowhere natural to live on rows, so logic spreads across modules. |
| Pairs naturally with set-oriented Table Module logic. | A poor fit as a public wire format between services. |

The central tension is convenience against coupling. A record set is convenient exactly because it is the database's shape in memory: no mapping, rich tooling, change tracking for free. The same property means your presentation, logic, and sometimes your integrations all know column names. That is a fine bargain for a back-office application whose screens are the tables; it is a poor one for a domain where the model and the schema should evolve independently.

## Implementation notes

- **Prefer explicit interfaces.** ADO.NET's typed data sets and the generic `Row<T>` above both catch column mistakes at compile time. Implicit, string-keyed access is acceptable only for generic tooling.
- **Keep original values.** They let the gateway build precise `WHERE` clauses for [Optimistic Offline Lock](../optimistic-offline-lock/) checks and let you show users "your value versus theirs" on conflict.
- **Order matters when saving.** With several related tables in one record set, insert parents before children and delete children before parents, just as a [Unit of Work](../unit-of-work/) does.
- **Bound the size.** Page results or restrict queries; a record set that loads 200,000 rows for a grid will exhaust memory long before the user scrolls.
- **Separate filling from logic.** The gateway owns SQL; modules own rules. If business code starts building queries against the record set, it is turning into a gateway.
- **Test with literal data.** Because a record set is plain data, tests can construct one with `RecordSet.fill` and an array of rows, with no database.

## Known uses

- ADO.NET's `DataSet`, `DataTable`, and `DataRow`, with `RowState`, `GetChanges`, and `AcceptChanges`, updated through `DataAdapter`.
- Java's `javax.sql.rowset.CachedRowSet`, a disconnected, scrollable, updatable row set that can synchronize changes back to its data source.
- Classic ADO `Recordset` objects in Visual Basic and Active Server Pages applications, including disconnected recordsets with batch updates.
- Delphi's `TClientDataSet` (and later FireDAC datasets), the backbone of many data-aware desktop applications.

## Related patterns

- [Table Module](../table-module/): the business logic style a record set was designed to serve.
- [Table Data Gateway](../table-data-gateway/): fills record sets from queries and applies their changes.
- [Unit of Work](../unit-of-work/): the change-tracking role a record set plays for its own rows.
- [Data Transfer Object](../data-transfer-object/): a record set can act as a generic DTO; a dedicated DTO is safer across service boundaries.
- [Row Data Gateway](../row-data-gateway/): one object per row instead of one structure for the whole result.
- [Transaction Script](../transaction-script/): another procedural style that often works directly on record sets.
- [Domain Model](../domain-model/): the alternative when logic is too rich for tables.
- [Optimistic Offline Lock](../optimistic-offline-lock/): uses the record set's original values to detect conflicting edits.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 18, "Base Patterns", describes Record Set; chapter 9 shows it with Table Module. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Record Set", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/recordSet.html>
- Microsoft, "DataSets, DataTables, and DataViews", ADO.NET documentation. <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/dataset-datatable-dataview/>
- Microsoft, "DataSet Class", .NET API reference. <https://learn.microsoft.com/en-us/dotnet/api/system.data.dataset>
- Oracle, "CachedRowSet", Java Platform SE 8 API documentation. <https://docs.oracle.com/javase/8/docs/api/javax/sql/rowset/CachedRowSet.html>
- Oracle, "ResultSet", Java Platform SE 8 API documentation. <https://docs.oracle.com/javase/8/docs/api/java/sql/ResultSet.html>
- Wikipedia, "Recordset". <https://en.wikipedia.org/wiki/Recordset>
- Wikipedia, "ADO.NET". <https://en.wikipedia.org/wiki/ADO.NET>
