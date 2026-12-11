---
title: Bitemporal Data
slug: bitemporal-data
category: data
kind: pattern
summary: Record two independent timelines for every fact, when it was true in the world and when the system knew it, so you can correct the past without losing what you believed before.
aliases:
  - Bitemporal History
  - Bitemporal Modeling
  - Valid Time and Transaction Time
tags:
  - databases
  - history
  - auditing
  - finance
related:
  - temporal-table
  - slowly-changing-dimension
  - event-sourcing
  - audit-trail
  - soft-delete
  - immutable-object
  - versioned-value
---

# Bitemporal Data

## Summary

Bitemporal data stores each fact with two time periods. Valid time says when the fact was true in the business world. Transaction time (also called record time or system time) says when the database held that belief. Corrections and retroactive changes never overwrite anything: they close the old belief in transaction time and add a new one. That lets you answer both "what was true on March 1?" and "what did we think, on March 15, was true on March 1?", which is exactly the question auditors, regulators, and payroll systems ask.

## Also known as

Bitemporal History, Bitemporal Modeling, Valid Time and Transaction Time. SQL:2011 calls the two axes application time and system time.

## Intent

Let a system accept late, retroactive, and corrective information while preserving every past state of its knowledge, so that any past decision can be explained with the data that was available when it was made.

## Problem

A payroll system stores each employee's monthly salary. Dana earns $5,000 from January 1. On February 28, payroll runs and pays her $5,000 for February. On March 20, her manager's approval finally reaches human resources (HR): Dana's raise to $5,500 was effective February 1. HR enters it.

Now look at what different people need. March payroll must pay $5,500, plus $500 of back pay for February. To compute that back pay, the system must know both what Dana's February salary actually was ($5,500, as we now know) and what was used when February was paid ($5,000, as we knew then). In June, Dana disputes her February payslip. Support must reproduce the payslip exactly as it was produced, from the data as it stood on February 28. And in an audit next year, someone will ask why the February ledger entry was later adjusted.

With a single-timeline design, you lose something whichever way you go. If HR's entry overwrites February, the February payslip can no longer be reproduced and the back pay calculation has no "before" to compare with. If HR's entry is dated March 20 in a [Temporal Table](../temporal-table/), the history shows that the record changed on March 20, but the salary appears to start in March, and the retroactive February is lost. If the entry is simply dated February 1 with the old row overwritten, you know the truth but not that you used to believe something else.

## Context and forces

- **The world and the database disagree in time.** Changes are often recorded late (a backdated contract), early (a price change scheduled for next month), or wrongly and then corrected.
- **Decisions must be reproducible.** Invoices, payslips, risk reports, and regulatory filings must be explainable using only the data available at the time.
- **Corrections must not destroy evidence.** Fixing an error should not erase the fact that the error existed and was acted on.
- **Queries get harder.** Two periods per row means every read must choose a point (or range) on both axes.
- **Writes get harder.** A single correction can split existing rows into several pieces.
- **Most people think in one timeline.** Developers and users need clear vocabulary or the model becomes a source of bugs.

## Solution

Give every row four timestamps, forming two half-open intervals:

- **Valid time** `[validFrom, validTo)`: the period during which the fact holds in the real world. Business users choose it.
- **Transaction time** `[recordedFrom, recordedTo)`: the period during which the database asserted this row. The system sets it from its own clock, and an open end means "still believed".

Rows are never updated in place except to close their transaction time. To record a change for some valid-time range, the system:

1. Finds the currently believed rows (open transaction time) whose valid time overlaps the new range.
2. Closes their transaction time at "now".
3. Re-inserts, with transaction time starting now, the parts of their valid time that the new fact does not cover, with their old values.
4. Inserts the new fact for its valid-time range, with transaction time starting now.

Reads specify both coordinates. "As of valid time V, as known at transaction time K" selects the row whose valid interval contains V and whose transaction interval contains K. Common shortcuts are "current knowledge" (K = now) and "as it was reported" (K = the time a report ran).

The participants are:

- **Bitemporal record**: the fact plus its two intervals.
- **Writer**: applies changes and corrections through the split-and-close algorithm, never by overwriting.
- **Clock**: the source of transaction time, owned by the system, never by callers.
- **Query layer**: exposes reads parameterized by valid time and known-at time.

Compare this with its neighbors. A [Temporal Table](../temporal-table/) gives you only transaction time, maintained by the database. A Type 2 [Slowly Changing Dimension](../slowly-changing-dimension/) usually gives you only valid time (effective dates) in a warehouse, and overwrites or appends without recording corrections as corrections. [Event Sourcing](../event-sourcing/) records transaction time naturally (the event's append time) and can carry valid time as an "effective date" in the event payload, which makes it a good foundation for bitemporal projections.

## Structure

```mermaid
flowchart TB
    subgraph K1["Known Jan 1 to Mar 20 (closed)"]
        A["Salary 5,000<br/>valid Jan 1 to forever"]
    end
    subgraph K2["Known from Mar 20 (current)"]
        B["Salary 5,000<br/>valid Jan 1 to Feb 1"]
        C["Salary 5,500<br/>valid Feb 1 to forever"]
    end
    Q1["Query: valid Feb 15, known Feb 28"] --> A
    Q2["Query: valid Feb 15, known now"] --> C
```

Before March 20 the system holds one belief, row A. On March 20 the retroactive raise closes A in transaction time and replaces it with two rows: B keeps the part of A's validity that the raise does not touch, and C records the raise from February 1. A query about February as known on February 28 still finds A and returns $5,000. The same question asked with current knowledge finds C and returns $5,500. The difference between those two answers is the back pay.

## Example

This in-memory store shows the algorithm clearly. A production system would put the same logic in SQL against a table with the four columns, or use a database with native bitemporal support. Valid time uses calendar dates as `YYYY-MM-DD` strings, which compare correctly as strings. Transaction time uses milliseconds since the epoch.

```typescript
type BusinessDate = string; // "YYYY-MM-DD"
const END_OF_TIME: BusinessDate = "9999-12-31";

interface BitemporalRow<T> {
  key: string;
  value: T;
  validFrom: BusinessDate;
  validTo: BusinessDate;   // exclusive
  recordedFrom: number;
  recordedTo: number;      // exclusive; Infinity while still believed
}

export class BitemporalStore<T> {
  private rows: BitemporalRow<T>[] = [];

  constructor(private readonly clock: () => number = Date.now) {}

  /** Assert that `value` holds for `key` during [validFrom, validTo). */
  assert(key: string, value: T, validFrom: BusinessDate, validTo: BusinessDate = END_OF_TIME): void {
    if (validFrom >= validTo) throw new Error("validFrom must be before validTo");
    const now = this.clock();
    const overlapping = this.rows.filter(
      (r) => r.key === key && r.recordedTo === Infinity && r.validFrom < validTo && validFrom < r.validTo,
    );

    const additions: BitemporalRow<T>[] = [];
    for (const old of overlapping) {
      old.recordedTo = now; // we no longer believe this row as a whole
      if (old.validFrom < validFrom) {
        additions.push({ ...old, validTo: validFrom, recordedFrom: now, recordedTo: Infinity });
      }
      if (validTo < old.validTo) {
        additions.push({ ...old, validFrom: validTo, recordedFrom: now, recordedTo: Infinity });
      }
    }
    additions.push({ key, value, validFrom, validTo, recordedFrom: now, recordedTo: Infinity });
    this.rows.push(...additions);
  }

  /** What was true at `validAt`, according to what we knew at `knownAt`. */
  get(key: string, validAt: BusinessDate, knownAt: number = this.clock()): T | undefined {
    return this.rows.find(
      (r) =>
        r.key === key &&
        r.validFrom <= validAt && validAt < r.validTo &&
        r.recordedFrom <= knownAt && knownAt < r.recordedTo,
    )?.value;
  }

  /** Full audit history for a key, oldest belief first. */
  history(key: string): readonly BitemporalRow<T>[] {
    return this.rows
      .filter((r) => r.key === key)
      .sort((a, b) => a.recordedFrom - b.recordedFrom || a.validFrom.localeCompare(b.validFrom));
  }
}
```

Now the payroll scenario. A controllable clock stands in for the passage of real time.

```typescript
interface Salary { monthlyCents: number; currency: "USD" }

let now = Date.parse("2026-01-01T09:00:00Z");
const salaries = new BitemporalStore<Salary>(() => now);

salaries.assert("emp-1042", { monthlyCents: 500_000, currency: "USD" }, "2026-01-01");

// February payroll runs; remember exactly when.
now = Date.parse("2026-02-28T18:00:00Z");
const februaryRunAt = now;
const paidForFebruary = salaries.get("emp-1042", "2026-02-15", februaryRunAt)!; // 5,000.00

// March 20: HR records a raise effective February 1.
now = Date.parse("2026-03-20T11:30:00Z");
salaries.assert("emp-1042", { monthlyCents: 550_000, currency: "USD" }, "2026-02-01");

function backPayCents(employeeId: string, month: BusinessDate, paidAt: number): number {
  const paid = salaries.get(employeeId, month, paidAt);
  const owed = salaries.get(employeeId, month); // current knowledge
  return (owed?.monthlyCents ?? 0) - (paid?.monthlyCents ?? 0);
}

console.log(paidForFebruary.monthlyCents);                          // 500000
console.log(salaries.get("emp-1042", "2026-02-15")?.monthlyCents);  // 550000
console.log(backPayCents("emp-1042", "2026-02-15", februaryRunAt)); // 50000
console.log(salaries.get("emp-1042", "2026-01-15")?.monthlyCents);  // 500000, January untouched
```

Every question in the problem statement has a direct answer. The February payslip is reproducible by querying with `knownAt` set to the run time. The back pay is the difference between two queries that vary only in `knownAt`. And `history` shows the auditor that the system believed one thing until March 20 and something else after.

## When to use

- Retroactive changes are routine: backdated contracts, late-arriving trades, corrected meter readings, insurance policy endorsements.
- You must reproduce past outputs (statements, payslips, regulatory reports) exactly as they were produced, even after the underlying data is corrected.
- You must compute adjustments, such as back pay, premium refunds, or restated figures, as the difference between "then" and "now" knowledge.
- Future-dated changes are entered ahead of time, such as a price that takes effect next month.
- Regulators or auditors require that corrections be visible as corrections, not silent overwrites.

## When to not use

- Changes always take effect when recorded. Transaction time alone is enough; use a [Temporal Table](../temporal-table/).
- You only need effective dating for analysis, and corrections are rare and can simply overwrite. A Type 2 [Slowly Changing Dimension](../slowly-changing-dimension/) is simpler.
- You only need to know who changed what and when. An [Audit Trail](../audit-trail/) is cheaper to build and query.
- The team cannot invest in the discipline: every query must pick both times, and getting one default wrong produces plausible but incorrect answers.
- Data volume is high and updates frequent, and nobody actually asks "as known at" questions.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Corrections and retroactive changes never destroy information | Two intervals on every row make queries and indexes more complex |
| Past outputs are exactly reproducible | Writes must split and close rows correctly, which is easy to get subtly wrong |
| Adjustments fall out as the difference of two queries | Storage grows with every correction, not just every change |
| Future-dated changes are first-class | Developers need training and shared vocabulary for two kinds of time |
| Strong audit story: the system's beliefs are themselves history | Native database support is limited; much is built by hand |

The central tension is between expressiveness and everyday simplicity. Bitemporal data can answer any question about the past, including questions about the system's own mistakes, but it makes every simple question ("what is Dana's salary?") carry two implicit parameters. Teams that succeed hide that complexity behind a small, well-tested query layer with sensible defaults (current valid time, current knowledge) and make the "as known at" parameter explicit only in the places that need it, such as report reproduction and adjustment calculations.

## Implementation notes

- **Use half-open intervals.** `[from, to)` makes adjacent periods meet without overlap or gaps, and makes "contains" a simple pair of comparisons. See [Allen's interval algebra](https://en.wikipedia.org/wiki/Allen%27s_interval_algebra) for the full set of interval relations.
- **Own the transaction clock.** Never let callers supply transaction time. Use the database's transaction timestamp so that all rows written together share one instant.
- **Constrain against overlaps.** Within current knowledge, a key must not have two rows with overlapping valid time. PostgreSQL exclusion constraints with range types, or the `WITHOUT OVERLAPS` primary keys added in PostgreSQL 18, can enforce this for one axis.
- **Index for the common query.** Most reads use current knowledge, so a partial index on rows with an open transaction end keeps them fast.
- **Store the knowledge time with outputs.** When you generate a payslip or report, store the `knownAt` instant you used. Reproducing it later is then a single query.
- **Test with tables of scenarios.** Write tests as grids: given these assertions at these times, querying at (valid, known) returns this value. Corrections that split rows in the middle are where bugs live.
- **Consider event sourcing as the source.** Events with an effective date already carry both times, and bitemporal tables can be rebuilt from them as projections.

## Known uses

- IBM Db2 supports bitemporal tables that combine a system-time period and a business-time period, following SQL:2011.
- XTDB is a database designed around bitemporal queries, with valid time and system time on every document.
- Teradata Database supports temporal tables with both valid time and transaction time.
- Insurance policy administration, payroll, and trading systems commonly use bitemporal models to handle endorsements, retroactive pay changes, and late trade bookings.

## Related patterns

- [Temporal Table](../temporal-table/): transaction time only, maintained by the database; half of a bitemporal model.
- [Slowly Changing Dimension](../slowly-changing-dimension/): versioned dimension rows with effective dates in a warehouse, typically one timeline.
- [Event Sourcing](../event-sourcing/): an append-only log that naturally records transaction time and can carry valid time in events.
- [Audit Trail](../audit-trail/): records who did what, a lighter answer when "as known at" queries are not needed.
- [Soft Delete](../soft-delete/): marks deletion only; in a bitemporal model, a deletion is just a fact that ends a valid-time period.
- [Immutable Object](../immutable-object/): bitemporal rows are effectively immutable apart from closing their transaction period.
- [Versioned Value](../versioned-value/): versioning by logical time in distributed stores, a single-axis relative.

## References and further reading

- Martin Fowler, "Bitemporal History", martinfowler.com, 2021. A clear introduction with examples. <https://martinfowler.com/articles/bitemporal-history.html>
- Richard T. Snodgrass, *Developing Time-Oriented Database Applications in SQL*, Morgan Kaufmann, 2000. Free PDF from the author. <https://www2.cs.arizona.edu/~rts/tdbbook.pdf>
- Tom Johnston and Randall Weis, *Managing Time in Relational Databases: How to Design, Update and Query Temporal Data*, Morgan Kaufmann, 2010.
- Tom Johnston, *Bitemporal Data: Theory and Practice*, Morgan Kaufmann, 2014.
- Krishna Kulkarni and Jan-Eike Michels, "Temporal features in SQL:2011", *ACM SIGMOD Record*, volume 41, issue 3, 2012. <https://doi.org/10.1145/2380776.2380786>
- Martin Fowler, "Temporal Patterns", martinfowler.com. <https://martinfowler.com/eaaDev/timeNarrative.html>
- XTDB documentation. <https://docs.xtdb.com/>
- Wikipedia, "Bitemporal modeling". <https://en.wikipedia.org/wiki/Bitemporal_modeling>
- Wikipedia, "Valid time". <https://en.wikipedia.org/wiki/Valid_time>
