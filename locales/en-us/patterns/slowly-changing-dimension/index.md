---
title: Slowly Changing Dimension
slug: slowly-changing-dimension
category: data
kind: pattern
summary: Decide, attribute by attribute, how a data warehouse dimension handles changes to descriptive data, from overwriting the value to keeping a new versioned row with effective dates.
aliases:
  - SCD
  - Type 2 Dimension
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - history
related:
  - star-schema
  - snowflake-schema
  - temporal-table
  - bitemporal-data
  - change-data-capture
  - data-vault
  - data-lakehouse
---

# Slowly Changing Dimension

## Summary

In a dimensional data warehouse, facts (sales, shipments, clicks) are described by dimensions (customer, product, store). Those descriptions change: customers move, products get recategorized, stores change managers. A slowly changing dimension (SCD) is a dimension whose rows are deliberately designed to handle such changes in a chosen way. The best-known techniques are Type 1 (overwrite the attribute), Type 2 (add a new row version with effective dates and a new surrogate key), and Type 3 (keep the prior value in an extra column).

## Also known as

SCD. In practice people often say "Type 2 dimension" to mean a dimension that keeps full history, because Type 2 is by far the most common historical technique.

## Intent

Make analytic results honest about time, so that each fact is reported against the descriptive context that was true when the fact happened, or against today's context, according to a deliberate choice for each attribute.

## Problem

A retailer's warehouse has a sales [fact table](https://en.wikipedia.org/wiki/Fact_table) and a customer [dimension](https://en.wikipedia.org/wiki/Dimension_(data_warehouse)) with attributes such as name, email, city, sales region, and loyalty tier. A regional manager asks a simple question: "How much did the West region sell last year?"

Customer 8812 lived in Denver (West region) until July and then moved to Chicago (Central region). The nightly load from the customer relationship management (CRM) system simply overwrote her city and region. Now all of her purchases, including the eight months she spent in Denver, show up under Central. The West region's numbers for last year drop every time a customer moves away, and Central's grow. Last year's figures change depending on when you run the report, and nobody can reproduce the numbers that were presented at the board meeting.

The opposite mistake is just as real. When a customer fixes a typo in her email, nobody wants a new version of her history; it was always the same customer with the same email. And when marketing renames the "Gold" loyalty tier to "Premier", they probably want all history to show the new name.

So the question is not whether to keep history, but which changes matter historically, and how.

## Context and forces

- **Facts are immutable, descriptions are not.** A sale happened at one time; the customer's attributes may change many times afterward.
- **Different attributes need different treatment.** Corrections, renames, and real-world changes all arrive as the same "the value is different" signal from the source.
- **Reports must be reproducible.** Finance and management need last year's numbers to stay stable.
- **Some questions want today's view.** "Sales by customers' current region" is a legitimate question too.
- **Joins must stay simple.** The point of a [Star Schema](../star-schema/) is that analysts join facts to dimensions on one key.
- **Dimension size matters.** Tracking history on a frequently changing attribute can multiply the rows in a large dimension.

## Solution

Separate the business's identifier for an entity (the natural key, such as a CRM customer ID) from the warehouse's identifier for one version of it (a [surrogate key](https://en.wikipedia.org/wiki/Surrogate_key), usually an integer). Facts reference the surrogate key of the version that was current when the fact occurred. Then choose a change-handling type for each attribute:

- **Type 0, retain original.** The value never changes after the first load, for example original credit score or date of first purchase.
- **Type 1, overwrite.** Replace the value in every version of the entity. History is restated with the new value. Use for corrections and for attributes nobody analyzes historically.
- **Type 2, add new row.** Expire the current row (set its end date and clear its current flag) and insert a new row with a new surrogate key, the new values, and an effective date. Old facts keep pointing to the old row; new facts point to the new one.
- **Type 3, add new attribute.** Keep a "prior value" column next to the current value, for example `current_region` and `previous_region`. Supports exactly one level of "before and after" comparison, typically around a planned reorganization.
- **Type 4, mini-dimension.** Move rapidly changing attributes, such as age band or income band, to a separate small dimension, so the main dimension does not explode.
- **Type 6, hybrid.** Combine 1, 2, and 3: Type 2 rows, plus a Type 1 "current value" column on every row, so you can report by either historical or current region with one join.

Kimball's later writing also names Types 5 and 7, which combine a mini-dimension or a dual join path with the other types.

The participants are:

- **Source system**: provides the current state of each entity, usually as a full extract or as change records from [Change Data Capture](../change-data-capture/).
- **Dimension table**: rows keyed by surrogate key, with the natural key, attributes, `valid_from`, `valid_to`, and `is_current`.
- **Dimension loader**: compares incoming records with current rows and applies the chosen type per attribute.
- **Fact loader**: looks up the surrogate key whose validity covers the fact's event date.

Compared with an operational [Temporal Table](../temporal-table/), which the database maintains using transaction time, a Type 2 dimension is maintained by the load process and its effective dates come from whatever the load decides, often the load date or a business effective date from the source. It usually records one timeline. If you need to distinguish when a change was true from when the warehouse learned it, that is [Bitemporal Data](../bitemporal-data/).

## Structure

```mermaid
erDiagram
    DIM_CUSTOMER ||--o{ FACT_SALES : "customer_key"
    DIM_CUSTOMER {
        int customer_key PK "surrogate"
        string customer_id "natural key"
        string email "Type 1"
        string city "Type 2"
        string region "Type 2"
        string current_region "Type 1 on all rows (Type 6)"
        date valid_from
        date valid_to
        boolean is_current
    }
    FACT_SALES {
        int date_key
        int customer_key FK
        int product_key
        int amount_cents
    }
```

Each customer can have several dimension rows, one per version, all sharing the natural key. Each sale references exactly one version. Grouping sales by `region` gives the historical view (where the customer was at the time of the sale); grouping by `current_region` gives today's view, without any change to the fact table.

## Example

This TypeScript dimension loader runs in a nightly extract, transform, and load ([ETL](https://en.wikipedia.org/wiki/Extract,_transform,_load)) job. City and region are Type 2, name and email are Type 1, and `currentRegion` is the Type 6 overlay. The in-memory store keeps the example self-contained; in production the same logic becomes a SQL `MERGE` or a dbt snapshot.

```typescript
type IsoDate = string; // "YYYY-MM-DD"
const OPEN_END: IsoDate = "9999-12-31";

interface CustomerSource {
  customerId: string;
  name: string;
  email: string;
  city: string;
  region: string;
}

interface CustomerDimRow extends CustomerSource {
  customerKey: number;
  currentRegion: string;
  validFrom: IsoDate;
  validTo: IsoDate;
  isCurrent: boolean;
}

const TYPE_2_ATTRIBUTES = ["city", "region"] as const;
const TYPE_1_ATTRIBUTES = ["name", "email"] as const;

export class CustomerDimension {
  private rows: CustomerDimRow[] = [];
  private nextKey = 1;

  /** Apply one day's extract. Returns counts for the load audit log. */
  load(extract: CustomerSource[], loadDate: IsoDate): { inserted: number; versioned: number; overwritten: number } {
    let inserted = 0, versioned = 0, overwritten = 0;

    for (const incoming of extract) {
      const current = this.rows.find((r) => r.customerId === incoming.customerId && r.isCurrent);

      if (!current) {
        this.insertVersion(incoming, loadDate);
        inserted++;
        continue;
      }

      const type2Changed = TYPE_2_ATTRIBUTES.some((a) => current[a] !== incoming[a]);
      const type1Changed = TYPE_1_ATTRIBUTES.some((a) => current[a] !== incoming[a]);

      if (type1Changed) {
        // Type 1: correct every version of this customer.
        for (const row of this.versionsOf(incoming.customerId)) {
          for (const a of TYPE_1_ATTRIBUTES) row[a] = incoming[a];
        }
        overwritten++;
      }

      if (type2Changed) {
        current.validTo = loadDate;
        current.isCurrent = false;
        this.insertVersion(incoming, loadDate);
        // Type 6 overlay: every version learns the latest region.
        for (const row of this.versionsOf(incoming.customerId)) row.currentRegion = incoming.region;
        versioned++;
      }
    }
    return { inserted, versioned, overwritten };
  }

  /** Surrogate key for the version in effect on the fact's date. */
  keyFor(customerId: string, eventDate: IsoDate): number {
    const row = this.rows.find(
      (r) => r.customerId === customerId && r.validFrom <= eventDate && eventDate < r.validTo,
    );
    if (!row) throw new Error(`No customer version for ${customerId} on ${eventDate}`);
    return row.customerKey;
  }

  byKey(customerKey: number): CustomerDimRow | undefined {
    return this.rows.find((r) => r.customerKey === customerKey);
  }

  private versionsOf(customerId: string): CustomerDimRow[] {
    return this.rows.filter((r) => r.customerId === customerId);
  }

  private insertVersion(source: CustomerSource, from: IsoDate): void {
    this.rows.push({
      ...source,
      customerKey: this.nextKey++,
      currentRegion: source.region,
      validFrom: from,
      validTo: OPEN_END,
      isCurrent: true,
    });
  }
}
```

The fact loader resolves surrogate keys by event date, and reports can then choose the historical or the current view.

```typescript
interface SaleFact { customerKey: number; saleDate: IsoDate; amountCents: number }

const customers = new CustomerDimension();
customers.load(
  [{ customerId: "C-8812", name: "Ana Ruiz", email: "ana@example.com", city: "Denver", region: "West" }],
  "2025-01-01",
);
customers.load(
  [{ customerId: "C-8812", name: "Ana Ruiz", email: "ana.ruiz@example.com", city: "Chicago", region: "Central" }],
  "2025-07-15",
);

const sales: SaleFact[] = [
  { saleDate: "2025-03-02", amountCents: 12_000 },
  { saleDate: "2025-09-18", amountCents: 8_500 },
].map((s) => ({ ...s, customerKey: customers.keyFor("C-8812", s.saleDate) }));

function totalsBy(view: "region" | "currentRegion"): Map<string, number> {
  const totals = new Map<string, number>();
  for (const sale of sales) {
    const region = customers.byKey(sale.customerKey)![view];
    totals.set(region, (totals.get(region) ?? 0) + sale.amountCents);
  }
  return totals;
}

console.log(totalsBy("region"));        // Map { "West" => 12000, "Central" => 8500 }
console.log(totalsBy("currentRegion")); // Map { "Central" => 20500 }
console.log(customers.byKey(1)?.email); // "ana.ruiz@example.com": Type 1 corrected history too
```

The March sale stays in the West region forever, so last year's regional report is stable. The email change did not create a new version; it simply corrected both rows. And the Type 6 column lets the same fact table answer "where are our customers now?" without a second model.

## When to use

- Analysts slice facts by descriptive attributes that change over time, and the historical context changes the answer.
- Reports must be reproducible after the source system has moved on.
- You are building a [Star Schema](../star-schema/) or similar dimensional model and need a standard, widely understood way to version dimension rows.
- Source systems keep only current state, so the warehouse is the only place history can live.
- You need both "as it was" and "as it is now" groupings from the same facts (Type 6).

## When to not use

- No one analyzes the attribute historically. Type 1 overwrite is simpler and keeps the dimension small.
- The attribute changes very frequently, such as a running account balance or a web session's page. That is a fact or a mini-dimension (Type 4), not a Type 2 attribute.
- Operational applications need history for transactions, audits, or disputes. Use a [Temporal Table](../temporal-table/) or [Bitemporal Data](../bitemporal-data/) in the operational database instead.
- You need to record corrections to history separately from real changes, with "as known at" reporting. Type 2 alone cannot express that; a bitemporal model can.
- Your raw integration layer must preserve every source change for auditing before any business rules are applied. A [Data Vault](../data-vault/) satellite or a raw change log is the better fit, with SCDs built on top.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Facts are reported in the context that was true when they happened | Type 2 dimensions grow with every tracked change |
| Historical reports stay stable and reproducible | Fact loads need a date-ranged lookup instead of a simple key match |
| Joins stay simple: one surrogate key per fact | Counting distinct entities requires the natural key, not the surrogate |
| Per-attribute choice matches business meaning | Choosing types wrongly silently restates history or bloats the table |
| Well-known technique supported by mainstream tools | Late-arriving facts and backdated changes complicate effective dates |

The central tension is between historical accuracy and simplicity. Every Type 2 attribute you add makes some report more truthful and every query slightly harder: counts must use the natural key, joins must understand current flags, and the dimension grows. Decide the type per attribute with the business owners who will read the reports, write those decisions down, and resist tracking history on attributes nobody has asked about.

## Implementation notes

- **Use a change hash.** Comparing a hash of the Type 2 attributes, stored on each row, is faster and less error-prone than comparing columns one by one in large loads.
- **Pick effective dates deliberately.** Load date is simple but may misattribute facts that occurred between the real change and the load. Prefer a business effective date from the source when one exists.
- **Handle late-arriving facts.** A fact dated before the current version must look up the version valid on its event date, which is why lookups use date ranges rather than `is_current`.
- **Handle late-arriving dimension members.** If a fact arrives for a customer the dimension has not seen, insert an "inferred" placeholder row and update it in place when the details arrive.
- **Keep both end conventions consistent.** Use half-open ranges (`valid_from <= d < valid_to`) and a fixed far-future end date, never `NULL`, to keep range joins simple.
- **Count with the natural key.** "How many customers bought in 2025" must count distinct `customer_id`, not `customer_key`.
- **Let tools do the plumbing.** Many transformation tools implement Type 2 directly, which reduces hand-written merge logic.

## Known uses

- dbt's snapshots implement Type 2 history on mutable source tables, adding validity columns automatically.
- SQL Server Integration Services (SSIS) has long shipped a Slowly Changing Dimension transformation.
- Microsoft's Power BI guidance on star schemas discusses Type 1 and Type 2 slowly changing dimensions.
- Kimball-style warehouses in retail, banking, insurance, and healthcare use Type 2 customer, product, and provider dimensions routinely.

## Related patterns

- [Star Schema](../star-schema/): the dimensional model whose dimensions SCD techniques maintain.
- [Snowflake Schema](../snowflake-schema/): normalized dimensions, where versioning must be coordinated across several tables.
- [Temporal Table](../temporal-table/): operational, database-maintained history by transaction time, rather than load-maintained effective dates.
- [Bitemporal Data](../bitemporal-data/): two timelines, for when corrections must be distinguished from real changes.
- [Change Data Capture](../change-data-capture/): a precise feed of source changes that makes Type 2 effective dates more accurate.
- [Data Vault](../data-vault/): keeps raw, insert-only history in satellites, from which SCD dimensions are often derived.
- [Data Lakehouse](../data-lakehouse/): a common modern home for dimensional models and their history.

## References and further reading

- Ralph Kimball and Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3rd edition, Wiley, 2013. The standard reference for SCD Types 0 to 7. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Ralph Kimball, "Slowly Changing Dimensions", Kimball Group, 2008. <https://www.kimballgroup.com/2008/08/slowly-changing-dimensions/>
- Kimball Group, "Type 2: Add New Row", Kimball Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/type-2/>
- Kimball Group, "Dimensional Modeling Techniques". <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/>
- dbt documentation, "Snapshots". <https://docs.getdbt.com/docs/build/snapshots>
- Microsoft, "Understand star schema and the importance for Power BI". <https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Wikipedia, "Slowly changing dimension". <https://en.wikipedia.org/wiki/Slowly_changing_dimension>
