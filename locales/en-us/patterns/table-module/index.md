---
title: Table Module
slug: table-module
category: enterprise-application
kind: pattern
summary: Put the business logic for each database table in one class that operates on a whole record set of that table's rows, rather than one object per row.
aliases: []
tags:
  - poeaa
  - domain-logic
  - record-set
  - persistence
related:
  - transaction-script
  - domain-model
  - record-set
  - table-data-gateway
  - service-layer
  - row-data-gateway
---

# Table Module

## Summary

A table module is a single class that holds the business logic for all rows of one [database table](https://en.wikipedia.org/wiki/Table_%28database%29) (or view). Instead of one `Invoice` object per invoice, you have one `InvoiceModule` instance wrapping a [Record Set](../record-set/) of invoice rows, and its methods take a row identifier: `module.amountDue(invoiceId)`. It gives you more structure than a pile of procedures while keeping the tabular shape of the data, which makes it a natural fit for platforms built around record sets.

## Intent

Organize domain logic by table, so each table's rules live in one place, while keeping data in the tabular form that the database, the data access layer, and data-bound UI components already understand.

## Problem

You maintain an accounts receivable application built on a platform where the data access library returns tables of rows (an in-memory `DataTable`, a result set, or a dataframe). Screens are bound directly to those tables: a grid of open invoices, a form showing one customer. The business logic is modest but real. An invoice's amount due is its total minus payments. An invoice is overdue when the due date has passed and something is still owed. Late fees depend on the customer's payment terms. Payments are applied oldest invoice first.

The original code put this logic in transaction scripts and UI event handlers. "Amount due" is computed in four places: the invoice grid, the dunning letter job, the customer statement, and the payment screen. One of them forgot to subtract credit notes.

A full [Domain Model](../domain-model/) would mean mapping every row into objects and back, fighting a platform whose tooling (grids, reports, data binding) all expects tables. You want one home per concept without giving up record sets.

## Context and forces

- **The platform speaks tables.** Data access returns record sets, and UI and reporting tools bind to them directly.
- **Logic deserves a home.** Rules for invoices should live in one place, not in event handlers and scripts.
- **Set operations are common.** Many operations work across many rows: total outstanding, apply a payment to the oldest invoices, list overdue accounts.
- **Object identity is not needed.** Rows are identified by keys, and nothing gains from wrapping each row in its own object.
- **Complexity is moderate.** There are rules, but not so many interacting ones that you need polymorphism, inheritance, or fine-grained objects.
- **Objects cannot reference each other directly.** Cross-row and cross-table logic must go through keys, which limits how far the pattern scales.

## Solution

Create one class per table that matters for business logic. Construct it with a record set containing the rows it should operate on (often loaded by a [Table Data Gateway](../table-data-gateway/)). Each method that concerns a single row takes that row's key. Methods that concern many rows operate across the whole set. Changes are made to the record set, which the gateway then writes back.

The participants are:

- **Table module**: one class per table, such as `InvoiceModule` or `CustomerModule`. It has no identity of its own; there is one instance per record set, not one per row.
- **Record set**: the in-memory tabular data the module wraps, typically the same structure the database query produced.
- **Table data gateway**: loads and saves record sets with SQL. The module itself stays free of SQL.
- **Caller**: a [Service Layer](../service-layer/) operation, a transaction script, or a presentation layer that asks modules for answers and changes.

Compared with [Transaction Script](../transaction-script/), the table module organizes logic by noun (invoices) rather than by verb (apply payment). Compared with [Domain Model](../domain-model/), it has one instance per table instead of one per row, so you cannot use per-row polymorphism or rich object graphs.

## Structure

```mermaid
flowchart LR
    S[Service or screen] --> IM[InvoiceModule]
    S --> CM[CustomerModule]
    IM --> RS1[(Invoice record set)]
    CM --> RS2[(Customer record set)]
    G[InvoiceGateway] -->|loads, saves| RS1
    G2[CustomerGateway] -->|loads, saves| RS2
    G --> DB[(Database)]
    G2 --> DB
    UI[Data-bound grid] --> RS1
```

A service loads record sets through gateways and hands each one to its module. The modules answer questions and modify rows by key. A data-bound grid can show the same record set the module just updated, which is the pattern's main convenience on record-set platforms. When the work is done, the gateway persists the changed rows.

## Example

TypeScript has no built-in `DataTable`, so the example uses a tiny record set class. In a real codebase the record set might come from your driver, a dataframe library, or a generated type.

```typescript
// A minimal record set: rows plus key lookup and change tracking.
export class RecordSet<Row extends { id: string }> {
  private readonly byId: Map<string, Row>;
  private readonly dirty = new Set<string>();

  constructor(readonly rows: Row[]) {
    this.byId = new Map(rows.map((r) => [r.id, r]));
  }
  get(id: string): Row {
    const row = this.byId.get(id);
    if (!row) throw new Error(`No row with id ${id}`);
    return row;
  }
  update(id: string, changes: Partial<Omit<Row, "id">>): void {
    Object.assign(this.get(id), changes);
    this.dirty.add(id);
  }
  changedRows(): Row[] {
    return [...this.dirty].map((id) => this.get(id));
  }
}

export interface InvoiceRow {
  id: string;
  customer_id: string;
  issued_on: Date;
  due_on: Date;
  total_cents: number;
  paid_cents: number;
  credited_cents: number;
  status: "open" | "paid" | "void";
}

export class InvoiceModule {
  constructor(private readonly invoices: RecordSet<InvoiceRow>) {}

  amountDue(invoiceId: string): number {
    const row = this.invoices.get(invoiceId);
    if (row.status === "void") return 0;
    return Math.max(0, row.total_cents - row.paid_cents - row.credited_cents);
  }

  isOverdue(invoiceId: string, today: Date): boolean {
    return this.invoices.get(invoiceId).due_on < today && this.amountDue(invoiceId) > 0;
  }

  outstandingFor(customerId: string): number {
    return this.invoices.rows
      .filter((r) => r.customer_id === customerId)
      .reduce((sum, r) => sum + this.amountDue(r.id), 0);
  }

  overdueInvoiceIds(today: Date): string[] {
    return this.invoices.rows.filter((r) => this.isOverdue(r.id, today)).map((r) => r.id);
  }

  /** Apply a payment to the customer's oldest open invoices first. Returns any unapplied remainder. */
  applyPayment(customerId: string, amountCents: number): number {
    let remaining = amountCents;
    const open = this.invoices.rows
      .filter((r) => r.customer_id === customerId && this.amountDue(r.id) > 0)
      .sort((a, b) => a.issued_on.getTime() - b.issued_on.getTime());

    for (const row of open) {
      if (remaining === 0) break;
      const applied = Math.min(remaining, this.amountDue(row.id));
      const paid = row.paid_cents + applied;
      remaining -= applied;
      this.invoices.update(row.id, {
        paid_cents: paid,
        status: paid + row.credited_cents >= row.total_cents ? "paid" : "open",
      });
    }
    return remaining;
  }
}
```

A service operation loads the record set through a gateway, lets the module do the work, and saves the changed rows in one transaction:

```typescript
interface Tx {}
interface Database { transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> }
interface InvoiceGateway {
  findOpenByCustomer(tx: Tx, customerId: string): Promise<InvoiceRow[]>;
  updatePayments(tx: Tx, rows: InvoiceRow[]): Promise<void>;
}
interface CreditGateway {
  insert(tx: Tx, customerId: string, amountCents: number): Promise<void>;
}

export async function receivePayment(
  db: Database,
  gateways: { invoices: InvoiceGateway; credits: CreditGateway },
  customerId: string,
  amountCents: number,
): Promise<{ unappliedCents: number }> {
  return db.transaction(async (tx) => {
    const rows = new RecordSet(await gateways.invoices.findOpenByCustomer(tx, customerId));
    const module = new InvoiceModule(rows);

    const unapplied = module.applyPayment(customerId, amountCents);
    await gateways.invoices.updatePayments(tx, rows.changedRows());
    if (unapplied > 0) await gateways.credits.insert(tx, customerId, unapplied);

    return { unappliedCents: unapplied };
  });
}
```

The rule for amount due now exists once, in `InvoiceModule.amountDue`, and the statement job, the dunning job, and the payment screen all ask the module rather than recomputing it. The module is also easy to unit test: build a `RecordSet` from a literal array and call its methods. What the module cannot do is give an individual invoice its own behavior. If wholesale invoices and retail invoices needed different late-fee rules, you would end up switching on a type column inside the module, which is the signal that a [Domain Model](../domain-model/) would serve better.

## When to use

- Your platform and tools are built around record sets: .NET `DataSet` and `DataTable`, data-bound grids and reports, or dataframe-centric code.
- Business logic is moderate: more than a few scripts can hold cleanly, less than a rich object model needs.
- Much of the logic operates across many rows of a table at once (totals, allocations, batch status changes).
- You want each table's rules in one class without the cost of mapping every row to an object.
- Screens bind directly to tabular data and you want the same data to flow through business logic unchanged.

## When to not use

- The domain needs per-row polymorphism, inheritance, or rich relationships between objects. Use a [Domain Model](../domain-model/).
- The logic is so thin that one procedure per operation is clearer; use [Transaction Script](../transaction-script/).
- Your language and libraries do not offer a convenient record set abstraction, and you would have to build and maintain one just for this pattern.
- Rules span several tables in complicated ways, so that every method needs three modules and a handful of foreign keys to answer a question.
- Record sets would be very large, so loading a whole table's worth of rows into memory is impractical.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One home for each table's rules, removing duplication found in scripts | No per-row identity, so no per-row polymorphism or object graphs |
| Works with record sets, data binding, and reporting tools | Cross-table logic requires passing keys between modules |
| Natural fit for set-based operations across many rows | Type-specific behavior turns into conditionals on columns |
| Little mapping code: data stays in tabular form | Couples logic to the table structure; schema changes ripple into modules |
| Easy to test with in-memory record sets | Less familiar today outside .NET and data-centric environments |

The central tension is between structure and the shape of the data. Table Module adds structure that Transaction Script lacks, organizing rules by table, but it deliberately keeps data in tables, so it cannot express the fine-grained behavior a Domain Model can. Fowler positions it as the middle option: choose it when your environment rewards working with record sets and the logic is neither trivial nor deeply intricate. When you find yourself writing `if (row.kind === ...)` in several methods, the data wants to be objects.

## Implementation notes

- **Instance or static.** Fowler describes table modules as instances wrapping a record set, and also notes a static variant where methods take the record set as a parameter. Instances are easier to test and carry state such as a cached lookup.
- **Pass keys, not rows.** Methods that concern one row take its key, which keeps callers from mutating rows behind the module's back.
- **Let the gateway own SQL.** A [Table Data Gateway](../table-data-gateway/) that returns record sets pairs naturally with this pattern; the module never builds queries.
- **Scope record sets.** Load only the rows an operation needs (one customer's open invoices), not the whole table.
- **Views and queries are fine too.** A table module can wrap the result of a join or a database view, not only a physical table.
- **Track changes.** Write back only modified rows. Many record set libraries track row state for you; the example shows the idea by hand.

## Known uses

- Microsoft's ADO.NET `DataSet` and `DataTable` were designed around this style, and Fowler's PoEAA uses .NET to illustrate it.
- Data-bound desktop applications built with Visual Basic, Delphi, and Windows Forms commonly organized logic by table over record sets.
- Data-centric code built on dataframes (pandas, for example) often ends up with one module per table-like frame, applying the same idea.

## Related patterns

- [Transaction Script](../transaction-script/): organizes logic by operation instead of by table; simpler and less structured.
- [Domain Model](../domain-model/): organizes logic by object, one per row or concept; richer and more expensive.
- [Record Set](../record-set/): the in-memory tabular data a table module operates on.
- [Table Data Gateway](../table-data-gateway/): the usual data source, loading and saving record sets for one table.
- [Row Data Gateway](../row-data-gateway/): one object per row; a poor fit here because the module wants the whole set.
- [Service Layer](../service-layer/): coordinates several modules and defines the transaction boundary.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapters 2 and 9. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Table Module", PoEAA catalog. <https://martinfowler.com/eaaCatalog/tableModule.html>
- Martin Fowler, "Record Set", PoEAA catalog. <https://martinfowler.com/eaaCatalog/recordSet.html>
- Microsoft, "ADO.NET DataSets", .NET Framework documentation. <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/ado-net-datasets>
- Microsoft, "DataTable Class", .NET API reference. <https://learn.microsoft.com/en-us/dotnet/api/system.data.datatable>
- Dino Esposito and Andrea Saltarello, *Microsoft .NET: Architecting Applications for the Enterprise*, 2nd edition, Microsoft Press, 2014.
- Wikipedia, "Table (database)". <https://en.wikipedia.org/wiki/Table_(database)>
