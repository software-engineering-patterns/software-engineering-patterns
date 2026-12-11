---
title: Busy Database
slug: busy-database
category: anti-patterns
kind: anti-pattern
summary: Application processing such as formatting, string building, and business rules is pushed into the database server, which becomes the bottleneck because it is the hardest part of the system to scale.
aliases:
  - Logic in the database
  - Overloaded database
tags:
  - performance
  - databases
  - scalability
  - cloud
related:
  - extraneous-fetching
  - n-1-query-problem
  - chatty-i-o
  - busy-front-end
  - materialized-view
  - command-query-responsibility-segregation
  - cache-aside
  - service-layer
---

# Busy Database

## Summary

A busy database is one that spends a large share of its CPU, memory, and I/O on work that is not data access: formatting output, building documents, running complex business rules in stored procedures, or computing values the application could compute cheaply. The database is usually the most expensive and least elastic component in the system, a shared resource you scale up rather than out. Loading it with application work means every user waits on the one place that cannot easily grow.

## Also known as

The name and canonical description come from Microsoft's performance antipatterns for cloud applications in the Azure Architecture Center. People also call it "logic in the database" or "the database as an application server". It is not the same as using a database well: filtering, joining, sorting, and aggregating are exactly what a database is for. The anti-pattern is about processing that has no reason to be next to the data.

## Symptoms

- **High database CPU with modest data volume.** The database server sits at 80 to 100 percent CPU while the tables are small and the queries touch few rows.
- **Expensive queries that return little.** The top queries by CPU time are ones that build strings, render XML or JSON documents, call user-defined functions per row, or run procedural loops.
- **Application servers mostly idle.** Web and API instances wait on the database while their own CPUs are underused. Adding more application instances does not improve throughput and may make it worse.
- **Throughput that plateaus.** Requests per second stop rising long before network or application limits, and latency rises sharply with concurrency.
- **Stored procedures with presentation knowledge.** Procedures produce HTML fragments, localized currency strings, CSV files, or email bodies.
- **Database tier scaled up repeatedly.** The team has moved to a larger instance more than once, with each upgrade buying a few months.
- **Throttling or DTU (database transaction unit) limits on managed databases.** Cloud databases report resource-limit errors or throttled requests during peaks.

## Causes

- **"Keep logic close to the data" applied too broadly.** Stored procedures were once encouraged for performance and security, and that advice was sometimes stretched to cover all logic, including presentation.
- **Reducing round trips the wrong way.** To avoid [Chatty I/O](../chatty-i-o/) or the [N+1 Query Problem](../n-1-query-problem/), a team moves an entire workflow into one procedure, including the parts that do not need the data.
- **Database-centric teams and skills.** When the people who know the system best are database developers, logic accumulates where they are productive.
- **Convenient built-in functions.** `FOR XML`, `FOR JSON`, `json_build_object`, `to_char`, `string_agg`, and regular-expression functions make formatting in SQL easy to write, so it spreads.
- **Triggers for side effects.** Auditing, denormalization, and notification logic implemented as triggers runs inside every write transaction.
- **Reporting on the transactional database.** Analytical queries that scan large ranges share the same server as latency-sensitive order entry.

## Consequences

- **A single scaling bottleneck.** Application tiers scale horizontally with [Autoscaling](../autoscaling/). Relational databases usually scale vertically, and moving to a bigger machine has a ceiling and a price that grows faster than capacity.
- **Contention for everyone.** CPU spent formatting one report is CPU unavailable to the checkout query. Locks held during long procedures block other writers.
- **Higher cost.** Database compute and licensing are typically the most expensive per core in the stack.
- **Harder testing and deployment.** Logic in stored procedures is versioned, tested, and deployed with different tools than the application, and rolling it back is awkward.
- **Weaker observability.** Application performance monitoring sees one slow query, not which step inside a 600-line procedure is slow.
- **[Vendor Lock-In](../vendor-lock-in/).** Procedural SQL dialects (T-SQL, PL/pgSQL, PL/SQL) differ, so logic in them ties the application to one engine.

## Example

An invoicing service shows a customer's invoices as a formatted list. Someone moved the formatting into SQL "to save a round trip", so the database builds display strings, localizes currency, and assembles a JSON document for each request.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export class InvoiceListService {
  constructor(private readonly db: Db) {}

  // Returns a ready-to-send JSON document built entirely by PostgreSQL.
  async listForCustomer(customerId: string, locale: string): Promise<unknown> {
    const [row] = await this.db.query<{ doc: unknown }>(
      `SELECT json_build_object(
          'customer', initcap(c.name),
          'invoices', coalesce(json_agg(json_build_object(
              'number', 'INV-' || lpad(i.number::text, 8, '0'),
              'issued', to_char(i.issued_at, 'FMMonth DD, YYYY'),
              'total',  format_money(i.total_cents, i.currency, $2),
              'status', CASE WHEN i.paid_at IS NOT NULL THEN 'Paid'
                             WHEN i.due_at < now() THEN 'Overdue (' || (now()::date - i.due_at::date) || ' days)'
                             ELSE 'Due ' || to_char(i.due_at, 'Mon DD') END,
              'lines',  (SELECT string_agg(l.description || ' x' || l.quantity, '; ' ORDER BY l.position)
                           FROM invoice_lines l WHERE l.invoice_id = i.id)
            ) ORDER BY i.issued_at DESC), '[]'::json)
        ) AS doc
         FROM customers c
         LEFT JOIN invoices i ON i.customer_id = c.id
        WHERE c.id = $1
        GROUP BY c.id, c.name`,
      [customerId, locale],
    );
    return row?.doc ?? null;
  }
}
// format_money is a PL/pgSQL function with a locale lookup table and per-row string work.
```

This query is correct and only one round trip, which is why it looked like an improvement. But every invoice row runs a PL/pgSQL function, several string conversions, and a correlated subquery with `string_agg`, and the database assembles the whole JSON document in memory. Under load, the database CPU climbs while the Node.js instances in front of it idle. Changing a date format requires a database migration, and supporting a new locale means editing a lookup table that only the database team understands.

## Refactored solution

Let the database do what it is good at (selecting, joining, filtering, aggregating, sorting) and return compact, typed rows. Do formatting, localization, and document assembly in the application tier, which you can scale out cheaply. The Azure guidance puts it simply: move processing from the database server into other application tiers, but keep the operations the database is optimized for in the database.

```typescript
interface InvoiceRow {
  id: string;
  number: number;
  issued_at: Date;
  due_at: Date;
  paid_at: Date | null;
  total_cents: number;
  currency: string;
}
interface LineRow { invoice_id: string; description: string; quantity: number }

export interface InvoiceView {
  number: string;
  issued: string;
  total: string;
  status: string;
  lines: string;
}

export class InvoiceQueries {
  constructor(private readonly db: Db) {}

  async invoicesFor(customerId: string, limit = 50): Promise<{ name: string; invoices: InvoiceRow[]; lines: LineRow[] }> {
    const [customer] = await this.db.query<{ name: string }>("SELECT name FROM customers WHERE id = $1", [customerId]);
    if (!customer) throw new Error(`Unknown customer ${customerId}`);
    const invoices = await this.db.query<InvoiceRow>(
      `SELECT id, number, issued_at, due_at, paid_at, total_cents, currency
         FROM invoices WHERE customer_id = $1
        ORDER BY issued_at DESC LIMIT $2`,
      [customerId, limit],
    );
    const lines = invoices.length === 0 ? [] : await this.db.query<LineRow>(
      `SELECT invoice_id, description, quantity FROM invoice_lines
        WHERE invoice_id = ANY($1) ORDER BY invoice_id, position`,
      [invoices.map((i) => i.id)],
    );
    return { name: customer.name, invoices, lines };
  }
}

// Pure formatting, runs on horizontally scaled application instances.
export function toInvoiceViews(invoices: InvoiceRow[], lines: LineRow[], locale: string, now = new Date()): InvoiceView[] {
  const linesByInvoice = Map.groupBy(lines, (l) => l.invoice_id);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long" });
  const shortDate = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  const msPerDay = 86_400_000;

  return invoices.map((inv) => {
    const money = new Intl.NumberFormat(locale, { style: "currency", currency: inv.currency });
    const overdueDays = Math.floor((now.getTime() - inv.due_at.getTime()) / msPerDay);
    const status = inv.paid_at ? "Paid"
      : overdueDays > 0 ? `Overdue (${overdueDays} days)`
      : `Due ${shortDate.format(inv.due_at)}`;
    return {
      number: `INV-${String(inv.number).padStart(8, "0")}`,
      issued: date.format(inv.issued_at),
      total: money.format(inv.total_cents / 100),
      status,
      lines: (linesByInvoice.get(inv.id) ?? []).map((l) => `${l.description} x${l.quantity}`).join("; "),
    };
  });
}

// Usage in a request handler:
// const { name, invoices, lines } = await new InvoiceQueries(db).invoicesFor(customerId);
// res.json({ customer: name, invoices: toInvoiceViews(invoices, lines, req.locale) });
```

(`Map.groupBy` is ES2024; on older runtimes, build the map with a loop.)

The database now runs three indexed lookups that return narrow rows; it never parses a locale or builds a string. Formatting is a pure function that you can unit test with fixed dates, and adding a locale is a code change, not a migration. The query count is still small and constant, so you have not traded one anti-pattern for [Chatty I/O](../chatty-i-o/).

Beyond moving formatting, look at the other common sources of load:

- **Reports and dashboards:** serve them from a read replica, a [Materialized View](../materialized-view/), or a separate read model, as in [Command Query Responsibility Segregation](../command-query-responsibility-segregation/).
- **Hot, rarely changing reads:** put a [Cache-Aside](../cache-aside/) layer in front so repeated reads never reach the database.
- **Trigger-based side effects:** replace them with application events or [Change Data Capture](../change-data-capture/), so the write transaction stays short.
- **Business rules in procedures:** move them to a [Service Layer](../service-layer/) or domain model where they can be tested with the rest of the code.

Measure before and after. Use the database's own tools (`EXPLAIN ANALYZE` in PostgreSQL, Query Store in SQL Server) to find the queries with the highest total CPU, not just the slowest single execution, and load test with realistic concurrency.

## When to use

Keeping processing in the database is the right call in some situations:

- **Set-based work that reduces data.** Filtering, joining, grouping, and aggregating in SQL is cheaper than shipping rows to the application. Moving a `SUM` out of the database is the [Extraneous Fetching](../extraneous-fetching/) anti-pattern, not a cure for this one.
- **Data integrity rules.** Constraints, foreign keys, and uniqueness checks belong in the database, because only it can enforce them across all writers.
- **Bulk data operations.** Large `UPDATE ... FROM` or `INSERT ... SELECT` statements that touch millions of rows are far faster in place than row by row through the application.
- **Low, predictable load.** An internal tool with a few dozen users on an oversized database will never hit the bottleneck; consolidating logic in procedures may be acceptable if the team is fluent in them.
- **Security boundaries.** Some organizations expose only stored procedures to applications for auditing and least privilege. Keep those procedures thin.

## When to not use

- **Formatting and presentation.** Dates, currency, localization, HTML, and document assembly belong in the application or the client.
- **CPU-heavy computation.** Pricing engines, scoring models, text processing, and cryptography scale better on stateless application instances.
- **Logic that changes often.** Business rules that change every sprint need the application's testing and deployment pipeline.
- **High-concurrency online transaction processing (OLTP) systems.** Every millisecond of database CPU per request is multiplied by peak traffic on the least elastic tier.
- **Multi-tenant shared databases.** One tenant's heavy procedure degrades everyone, the [Noisy Neighbor](../noisy-neighbor/) problem.

## Related patterns

- [Extraneous Fetching](../extraneous-fetching/): the opposite error; pulling raw data to the application to filter or aggregate. Fix busy database without causing it.
- [Busy Front End](../busy-front-end/): the same problem one tier up, when the web tier does heavy work on request threads.
- [Chatty I/O](../chatty-i-o/) and [N+1 Query Problem](../n-1-query-problem/): the round-trip problems teams sometimes try to solve by moving everything into one procedure.
- [Materialized View](../materialized-view/): precomputes expensive query results so they are not recomputed on every request.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): separates read workloads from the write database.
- [Cache-Aside](../cache-aside/): reduces repeated reads against the database.
- [Service Layer](../service-layer/): a home for business operations outside stored procedures.

## References and further reading

- Microsoft, "Busy Database antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-database/>
- Microsoft, "Performance antipatterns for cloud applications", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Background on scaling databases, replication, and separating read workloads.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Discusses where domain logic should live, including the trade-offs of stored procedures. <https://martinfowler.com/books/eaa.html>
- Baron Schwartz, Peter Zaitsev, and Vadim Tkachenko, *High Performance MySQL*, 3rd edition, O'Reilly Media, 2012. Practical guidance on query cost, profiling, and server load.
- PostgreSQL documentation, "Using EXPLAIN". <https://www.postgresql.org/docs/current/using-explain.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. Covers stability antipatterns, scaling effects, and capacity in production systems. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, "Stored procedure". <https://en.wikipedia.org/wiki/Stored_procedure>
