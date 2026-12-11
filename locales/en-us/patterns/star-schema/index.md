---
title: Star Schema
slug: star-schema
category: data
kind: pattern
summary: Model analytic data as a central fact table of numeric measurements surrounded by denormalized dimension tables that describe them, so queries are simple joins and fast aggregations.
aliases:
  - Star Join Schema
  - Dimensional Model
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - sql
related:
  - snowflake-schema
  - slowly-changing-dimension
  - denormalization
  - data-vault
  - data-lakehouse
  - materialized-view
  - data-lake
---

# Star Schema

## Summary

A star schema organizes analytic data around business processes. Each process, such as retail sales or shipments, gets a fact table whose rows are measurements (quantity, amount, duration) at a declared grain, plus foreign keys to dimension tables. Each dimension table (date, product, store, customer) is wide, flat, and denormalized, holding the descriptive attributes people filter and group by. Drawn on a whiteboard, the fact table sits in the middle with dimensions around it, like a star.

## Also known as

Star Join Schema, Dimensional Model. A dimensional model is the broader approach; the star schema is its physical form in a relational database.

## Intent

Make analytic data easy to understand and fast to query by separating measurements from context, and by flattening context into a small number of wide, predictable tables.

## Problem

A retailer's analysts query the operational order database directly. To answer "units sold by product category and region for each week of last quarter", they join `orders`, `order_lines`, `products`, `product_subcategories`, `product_categories`, `stores`, `addresses`, `cities`, `regions`, and a homemade calendar, eleven tables in all. Each analyst writes the joins slightly differently. One forgets that canceled orders stay in `orders` with a status flag; another counts returned items twice. The queries compete with checkout traffic for the same database and slow it down. Two dashboards that should agree show different revenue for the same week, and nobody can say which is right.

The operational schema is not wrong. It is in [third normal form](https://en.wikipedia.org/wiki/Third_normal_form), optimized for many small, consistent writes. Analysis needs the opposite: few writes, huge scans, and a structure that a business user can read.

## Context and forces

- **Analytic queries scan and aggregate.** They read millions of rows and group them by a handful of attributes.
- **People need to understand the model.** Analysts, business intelligence (BI) tools, and now language-model assistants do better with a few obvious tables than with dozens of normalized ones.
- **Consistency across reports matters.** Revenue must mean the same thing on every dashboard.
- **Business processes have natural measurements and context.** Sales have amounts; they happen on a date, in a store, for a product, to a customer.
- **Storage is cheap, joins and confusion are expensive.** Repeating "Beverages" on every product row costs little; a five-table join to find it costs a lot.
- **History must be handled.** Descriptive attributes change over time.

## Solution

Model each business process as one fact table plus the dimensions that give it context.

- **Declare the grain first.** State exactly what one fact row represents, such as "one product line on one sales receipt". Every measurement and dimension must be true to that grain.
- **Fact table**: narrow and long. It holds foreign keys to each dimension and numeric, preferably additive, measures such as quantity and net amount. It may also hold degenerate dimensions, identifiers like the receipt number that have no attributes of their own.
- **Dimension tables**: wide and short. Each has a [surrogate key](https://en.wikipedia.org/wiki/Surrogate_key), the natural key from the source, and every descriptive attribute flattened into one table: product name, brand, subcategory, category, department.
- **Date dimension**: a dimension row per calendar day, carrying fiscal periods, holidays, weekday names, and anything else the business filters on. It replaces date arithmetic in every query.
- **Conformed dimensions**: dimensions shared across fact tables (the same product and date tables for sales, inventory, and returns), so that different processes can be compared reliably.

Queries follow one shape, the star join: filter dimensions, join them to the fact on surrogate keys, group by dimension attributes, and aggregate fact measures. Many databases recognize this shape and optimize it.

Dimensions change over time; how they record that is the job of the [Slowly Changing Dimension](../slowly-changing-dimension/) techniques. If you instead normalize dimensions into sub-tables (product to subcategory to category), you have a [Snowflake Schema](../snowflake-schema/): less redundancy, more joins. A star schema is deliberate [Denormalization](../denormalization/) applied to context tables only; fact tables stay lean.

## Structure

```mermaid
erDiagram
    FACT_SALES }o--|| DIM_DATE : date_key
    FACT_SALES }o--|| DIM_PRODUCT : product_key
    FACT_SALES }o--|| DIM_STORE : store_key
    FACT_SALES }o--|| DIM_CUSTOMER : customer_key
    FACT_SALES {
        int date_key FK
        int product_key FK
        int store_key FK
        int customer_key FK
        string receipt_number "degenerate dimension"
        int quantity
        int net_amount_cents
        int discount_cents
    }
    DIM_DATE {
        int date_key PK
        date full_date
        string day_of_week
        string fiscal_quarter
        boolean is_holiday
    }
    DIM_PRODUCT {
        int product_key PK
        string sku
        string product_name
        string brand
        string category
        string department
    }
    DIM_STORE {
        int store_key PK
        string store_code
        string city
        string region
    }
    DIM_CUSTOMER {
        int customer_key PK
        string customer_id
        string loyalty_tier
        string region
    }
```

The fact table references every dimension by a single integer key. Dimensions do not reference each other. Any question of the form "measure by attribute, filtered by attribute" becomes one fact table plus the dimensions it needs, never a chain of joins.

## Example

The ETL (extract, transform, load) job turns operational order lines into fact rows. Its main work is resolving natural keys to surrogate keys and mapping missing references to an "unknown" member so that no fact is silently dropped.

```typescript
interface OrderLine {
  receiptNumber: string;
  soldAt: Date;
  sku: string;
  storeCode: string;
  customerId: string | null; // anonymous checkouts have none
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
}

interface SalesFact {
  dateKey: number;
  productKey: number;
  storeKey: number;
  customerKey: number;
  receiptNumber: string;
  quantity: number;
  netAmountCents: number;
  discountCents: number;
}

const UNKNOWN_MEMBER = -1; // every dimension has a row with this key

/** Date keys are yyyymmdd integers: readable, sortable, and stable. */
export function toDateKey(d: Date): number {
  return d.getUTCFullYear() * 10_000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

export class SalesFactBuilder {
  constructor(
    private readonly productKeys: ReadonlyMap<string, number>,
    private readonly storeKeys: ReadonlyMap<string, number>,
    private readonly customerKeys: ReadonlyMap<string, number>,
    private readonly onUnknown: (dimension: string, naturalKey: string) => void,
  ) {}

  build(line: OrderLine): SalesFact {
    return {
      dateKey: toDateKey(line.soldAt),
      productKey: this.lookup("product", this.productKeys, line.sku),
      storeKey: this.lookup("store", this.storeKeys, line.storeCode),
      customerKey: line.customerId
        ? this.lookup("customer", this.customerKeys, line.customerId)
        : UNKNOWN_MEMBER,
      receiptNumber: line.receiptNumber,
      quantity: line.quantity,
      netAmountCents: line.quantity * line.unitPriceCents - line.discountCents,
      discountCents: line.discountCents,
    };
  }

  private lookup(dimension: string, keys: ReadonlyMap<string, number>, naturalKey: string): number {
    const key = keys.get(naturalKey);
    if (key === undefined) {
      this.onUnknown(dimension, naturalKey); // flag for a data-quality report, do not drop the sale
      return UNKNOWN_MEMBER;
    }
    return key;
  }
}
```

On the read side, every report has the same shape. A small, typed query function keeps the star join in one place and lets callers choose the grouping attributes from an allow list, which also keeps user input out of the SQL text.

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

const GROUPABLE = {
  category: "p.category",
  brand: "p.brand",
  region: "s.region",
  fiscalQuarter: "d.fiscal_quarter",
  dayOfWeek: "d.day_of_week",
  loyaltyTier: "c.loyalty_tier",
} as const;

type GroupBy = keyof typeof GROUPABLE;

export async function salesReport(
  db: Db,
  groupBy: GroupBy[],
  fromDate: Date,
  toDate: Date,
): Promise<Record<string, string | number>[]> {
  if (groupBy.length === 0) throw new Error("Choose at least one grouping");
  const select = groupBy.map((g) => `${GROUPABLE[g]} AS "${g}"`).join(", ");
  const group = groupBy.map((g) => GROUPABLE[g]).join(", ");

  return db.query(
    `SELECT ${select},
            SUM(f.quantity)          AS "units",
            SUM(f.net_amount_cents)  AS "netAmountCents",
            COUNT(DISTINCT f.receipt_number) AS "receipts"
     FROM fact_sales f
     JOIN dim_date d     ON d.date_key = f.date_key
     JOIN dim_product p  ON p.product_key = f.product_key
     JOIN dim_store s    ON s.store_key = f.store_key
     JOIN dim_customer c ON c.customer_key = f.customer_key
     WHERE d.full_date >= $1 AND d.full_date < $2
     GROUP BY ${group}
     ORDER BY ${group}`,
    [fromDate, toDate],
  );
}

// "Units and revenue by category and region for each fiscal quarter of 2025"
declare const warehouse: Db;
const rows = await salesReport(
  warehouse,
  ["fiscalQuarter", "category", "region"],
  new Date("2025-01-01"),
  new Date("2026-01-01"),
);
console.table(rows);
```

The original eleven-table question is now four joins that every analyst writes the same way. Canceled orders and returns are handled once, in the ETL job, by the definition of the fact table's grain and measures, instead of in every query.

## When to use

- You are building a data warehouse, data mart, or semantic layer for reporting and analysis.
- Users slice the same measurements by many descriptive attributes and need answers to be consistent across tools.
- Business intelligence tools, such as Power BI, Tableau, or Looker, will query the data; they are designed around fact and dimension tables.
- Several business processes share context (product, customer, date) and should be comparable through conformed dimensions.
- You want query performance from a columnar engine: star joins over a [column-oriented](https://en.wikipedia.org/wiki/Column-oriented_DBMS) fact table are what these engines do best.

## When to not use

- For the operational system of record. Transaction processing needs normalized tables, constraints, and small writes, not wide denormalized dimensions.
- When you need an auditable, source-faithful integration layer that absorbs frequent source changes. A [Data Vault](../data-vault/) or raw zone in a [Data Lake](../data-lake/) fits better, with stars built downstream.
- When dimensions are huge, deeply hierarchical, and shared across many teams with storage pressure. A [Snowflake Schema](../snowflake-schema/) may be easier to maintain, at the cost of more joins.
- When the workload is exploratory data science over raw events, and no stable business process or grain exists yet.
- When one precomputed answer is all you need. A [Materialized View](../materialized-view/) over the source may be cheaper than a whole dimensional model.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Simple, predictable queries: facts join to dimensions on one key each | Redundant attribute values in dimensions, and ETL to keep them consistent |
| Easy for business users and BI tools to understand | Upfront modeling work: grain, measures, and conformed dimensions must be agreed |
| Fast aggregation, especially on columnar engines | Less flexible for questions outside the modeled processes |
| One definition of each measure, applied once in the load | Many-to-many relationships need bridge tables, which complicate the star |
| Conformed dimensions let different processes be compared | History in dimensions requires slowly changing dimension techniques |

The central tension is between ease of use and flexibility. A star schema bakes business meaning into its structure: the grain, the measures, and the attribute hierarchies. That is exactly what makes it easy to query and hard to misuse, and also what makes it slower to change when the business asks a question the model did not anticipate. Resolve it by modeling one business process at a time, at the most atomic grain you can afford, so that new questions are usually new groupings over existing facts rather than new models.

## Implementation notes

- **Choose the most atomic grain.** You can always aggregate a detailed fact table; you can never break down an aggregated one.
- **Prefer additive measures.** Store quantities and amounts that sum across all dimensions. Store ratios as numerator and denominator, and compute the ratio at query time.
- **Always include an unknown member.** A key such as -1 with "Unknown" attributes in every dimension keeps facts from disappearing in inner joins.
- **Build a real date dimension.** Generate one row per day for decades, with fiscal calendars and holidays. It is small and pays for itself in every report.
- **Use surrogate keys.** They insulate the warehouse from natural-key changes and make [Slowly Changing Dimension](../slowly-changing-dimension/) Type 2 possible.
- **Conform dimensions early.** Agreeing on one product dimension across sales, inventory, and returns is a governance conversation; have it before three teams build three versions.
- **Plan aggregates.** For very large facts, aggregate tables or materialized views at coarser grains (week by category by region) answer common questions instantly.

## Known uses

- Microsoft recommends star schemas as the basis for Power BI semantic models.
- The Kimball Group's dimensional modeling techniques, built on star schemas, are the basis of a large share of enterprise data warehouses.
- Analytic databases such as Snowflake, Amazon Redshift, Google BigQuery, and Microsoft Fabric are commonly modeled with star schemas for BI workloads.
- The TPC-DS decision-support benchmark uses a snowflake-style dimensional schema with multiple fact tables, a close relative.

## Related patterns

- [Snowflake Schema](../snowflake-schema/): normalizes dimensions into hierarchies; fewer redundant values, more joins.
- [Slowly Changing Dimension](../slowly-changing-dimension/): techniques for handling changes to dimension attributes over time.
- [Denormalization](../denormalization/): the general technique a star schema applies to its dimensions.
- [Data Vault](../data-vault/): an integration-layer model that often feeds star schemas downstream.
- [Data Lakehouse](../data-lakehouse/): a common modern platform on which star schemas are built over open table formats.
- [Data Lake](../data-lake/): raw storage that star schemas are often derived from.
- [Materialized View](../materialized-view/): precomputed aggregates over a star schema, or a lighter alternative to one.

## References and further reading

- Ralph Kimball and Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3rd edition, Wiley, 2013. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Kimball Group, "Star Schema OLAP Cube", Kimball Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/star-schema-olap-cube/>
- Kimball Group, "Dimensional Modeling Techniques". <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/>
- Microsoft, "Understand star schema and the importance for Power BI". <https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Ralph Kimball, Margy Ross, Warren Thornthwaite, Joy Mundy, and Bob Becker, *The Data Warehouse Lifecycle Toolkit*, 2nd edition, Wiley, 2008.
- Christopher Adamson, *Star Schema: The Complete Reference*, McGraw-Hill, 2010.
- Wikipedia, "Star schema". <https://en.wikipedia.org/wiki/Star_schema>
- Wikipedia, "Dimensional modeling". <https://en.wikipedia.org/wiki/Dimensional_modeling>
