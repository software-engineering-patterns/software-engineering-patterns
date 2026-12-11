---
title: Extract, Transform, Load
slug: extract-transform-load
category: data
kind: pattern
summary: Pull data out of source systems, clean and reshape it in a separate processing step, and only then write the finished result into the target store.
aliases:
  - ETL
tags:
  - data-pipelines
  - data-warehousing
  - batch
  - integration
related:
  - extract-load-transform
  - star-schema
  - slowly-changing-dimension
  - change-data-capture
  - pipes-and-filters
  - data-lake
  - stream-processing
  - message-translator
---

# Extract, Transform, Load

## Summary

Extract, Transform, Load (ETL) moves data from operational systems into an analytical store in three steps: read it from the sources, transform it in a dedicated engine outside the target (cleaning, conforming, joining, aggregating), and load only the finished, modeled result. The target never sees raw source data. ETL has been the backbone of [data warehouses](https://en.wikipedia.org/wiki/Data_warehouse) since the 1990s and is still the right shape when the target is expensive, strict, or must not hold raw data.

## Also known as

ETL. When transformations run inside the target after loading, the pattern becomes [Extract, Load, Transform](../extract-load-transform/) (ELT), covered on its own page.

## Intent

Deliver consistent, conformed, analysis-ready data to a target store by doing all of the reshaping and quality work in a controlled stage before anything is written.

## Problem

A furniture retailer sells through its web shop, a point-of-sale system in forty stores, and a marketplace partner. Each system records sales differently. The web shop stores prices in cents with tax excluded; the stores record euros with tax included as a decimal; the marketplace sends a nightly CSV with its own product codes and local timestamps. Customers appear in all three with different identifiers.

The finance team wants a single sales report: revenue by product category, region, and week, net of tax, in one currency. An analyst tries to build it by querying the three systems directly. The queries are slow and hurt the point-of-sale database during store hours. Every report re-implements the tax and currency rules slightly differently, so two reports for the same week disagree. Product codes from the marketplace do not match the catalog, so a fifth of marketplace revenue falls into "unknown". Nobody can say which report is right.

The organization needs one place where the rules for "net revenue", "product", and "region" are applied once, and a target store that holds only clean, conformed data that analysts can trust.

## Context and forces

- **Sources are heterogeneous.** Different schemas, encodings, units, time zones, and identifiers must be reconciled.
- **Operational systems must be protected.** Heavy analytical reads during business hours degrade customer-facing systems.
- **The target is strict or costly.** A traditional warehouse may charge for compute, enforce schemas, or be shared by many users who must never see half-processed data.
- **Some data must not reach the target.** Personal data may need masking, and regulations may forbid copying raw records into analytics.
- **Rules change.** Tax treatment, category mappings, and currency rules evolve, and history may need reprocessing.
- **Freshness versus cost.** Running often is expensive; running rarely leaves data stale.

## Solution

Split the pipeline into three distinct stages with a staging area in between.

- **Extract** reads from each source with the least possible impact, preferably incrementally: only rows changed since the last run, using an updated-at column, a log of changes, or [Change Data Capture](../change-data-capture/). Raw extracts land in a staging area (files or staging tables) that the target's users cannot see.
- **Transform** runs in an engine outside the target, such as a dedicated ETL server, a Spark cluster, or application code. It parses, validates, deduplicates, converts units, maps codes to a shared vocabulary (conforming), looks up or creates surrogate keys for dimensions, handles [Slowly Changing Dimensions](../slowly-changing-dimension/), and computes derived values. Rows that fail validation go to a reject area with a reason.
- **Load** writes the finished records into the target model, commonly a [Star Schema](../star-schema/) of fact and dimension tables, using bulk loads and an atomic swap or merge so readers see either the old data or the new data, never a mix.

The participants are the source connectors, the staging area, the transformation engine, the reject store, the target, and an orchestrator that schedules runs, tracks high-water marks, and retries failed steps. Ralph Kimball and Joe Caserta describe this flow as extract, clean, conform, and deliver, which is a useful finer-grained checklist for the transform stage.

## Structure

```mermaid
flowchart LR
    S1[(Web shop DB)] --> E[Extract]
    S2[(Point-of-sale DB)] --> E
    S3[Marketplace CSV] --> E
    E --> ST[(Staging area)]
    ST --> T[Transform engine: clean, conform, key lookup]
    T --> RJ[(Rejected rows)]
    T --> L[Load: bulk insert and swap]
    L --> W[(Warehouse: star schema)]
    O[Orchestrator] -.schedules and tracks watermarks.-> E
    O -.-> T
    O -.-> L
```

The orchestrator starts each run and remembers how far it got in each source. Extract copies changed rows into staging, the transform engine produces conformed rows or rejects, and load writes conformed rows to the warehouse in one atomic step. The warehouse holds only modeled data; the mess stays upstream.

## Example

The TypeScript below is one nightly ETL job for the sales fact table. Extraction is incremental per source, transformation is pure and testable, and the load writes to a staging partition and swaps it in.

```typescript
interface WebOrderLine { orderId: string; sku: string; qty: number; unitPriceCentsExTax: number; customerEmail: string; placedAtUtc: string; updatedAt: string }
interface StoreSale { receiptNo: string; storeId: string; productCode: string; qty: number; totalEurIncTax: string; soldAtLocal: string; storeTz: string }

interface SalesFact {
  dateKey: number;      // yyyymmdd
  productKey: number;   // surrogate key from dim_product
  regionKey: number;
  channel: "web" | "store";
  quantity: number;
  netRevenueCents: number;
  sourceRef: string;    // for lineage and deduplication
}

interface Rejected { source: string; ref: string; reason: string }

interface Dimensions {
  productKeyBySku(sku: string): number | undefined;
  productKeyByStoreCode(code: string): number | undefined;
  regionKeyForStore(storeId: string): number | undefined;
  regionKeyForWeb(): number;
  vatRateFor(productKey: number, date: Date): number;   // for example 0.21
}

const toDateKey = (d: Date): number =>
  d.getUTCFullYear() * 10_000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();

function localToUtc(local: string, timeZone: string): Date {
  // Interpret wall-clock time in the store's zone (ignores the ambiguous hour at DST changes).
  const guess = new Date(`${local}Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(guess).map((p) => [p.type, p.value]),
  );
  const wallAtGuess = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return new Date(guess.getTime() - (wallAtGuess - guess.getTime()));
}

export function transformWeb(rows: WebOrderLine[], dims: Dimensions): { facts: SalesFact[]; rejects: Rejected[] } {
  const facts: SalesFact[] = [];
  const rejects: Rejected[] = [];
  for (const r of rows) {
    const productKey = dims.productKeyBySku(r.sku);
    if (productKey === undefined) { rejects.push({ source: "web", ref: r.orderId, reason: `unknown sku ${r.sku}` }); continue; }
    if (r.qty <= 0) { rejects.push({ source: "web", ref: r.orderId, reason: "non-positive quantity" }); continue; }
    facts.push({
      dateKey: toDateKey(new Date(r.placedAtUtc)),
      productKey,
      regionKey: dims.regionKeyForWeb(),
      channel: "web",
      quantity: r.qty,
      netRevenueCents: r.qty * r.unitPriceCentsExTax,
      sourceRef: `web:${r.orderId}:${r.sku}`,
      // customerEmail is deliberately dropped: personal data never reaches the warehouse.
    });
  }
  return { facts, rejects };
}

export function transformStore(rows: StoreSale[], dims: Dimensions): { facts: SalesFact[]; rejects: Rejected[] } {
  const facts: SalesFact[] = [];
  const rejects: Rejected[] = [];
  for (const r of rows) {
    const productKey = dims.productKeyByStoreCode(r.productCode);
    const regionKey = dims.regionKeyForStore(r.storeId);
    if (productKey === undefined || regionKey === undefined) {
      rejects.push({ source: "store", ref: r.receiptNo, reason: "unmapped product or store" });
      continue;
    }
    const soldAt = localToUtc(r.soldAtLocal, r.storeTz);
    const grossCents = Math.round(Number.parseFloat(r.totalEurIncTax) * 100);
    const net = Math.round(grossCents / (1 + dims.vatRateFor(productKey, soldAt)));
    facts.push({
      dateKey: toDateKey(soldAt), productKey, regionKey, channel: "store",
      quantity: r.qty, netRevenueCents: net, sourceRef: `store:${r.storeId}:${r.receiptNo}:${r.productCode}`,
    });
  }
  return { facts, rejects };
}

interface Warehouse {
  bulkInsert(table: string, rows: SalesFact[]): Promise<void>;
  mergeInto(target: string, staging: string, keyColumn: "sourceRef"): Promise<number>;
  truncate(table: string): Promise<void>;
}
interface Sources {
  webLinesChangedSince(since: string): Promise<WebOrderLine[]>;
  storeSalesForBusinessDate(date: string): Promise<StoreSale[]>;
}
interface JobState { get(key: string): Promise<string>; set(key: string, value: string): Promise<void> }

export async function runNightlySalesEtl(src: Sources, dims: Dimensions, wh: Warehouse, state: JobState,
  saveRejects: (r: Rejected[]) => Promise<void>, businessDate: string): Promise<void> {
  // Extract: incremental web lines, one business day of store sales (read from a replica).
  const since = await state.get("web.highWaterMark");
  const [webRows, storeRows] = await Promise.all([src.webLinesChangedSince(since), src.storeSalesForBusinessDate(businessDate)]);

  // Transform: outside the warehouse, pure functions.
  const web = transformWeb(webRows, dims);
  const store = transformStore(storeRows, dims);

  // Load: stage, then merge atomically on sourceRef so reruns are safe.
  await wh.truncate("stg_fact_sales");
  await wh.bulkInsert("stg_fact_sales", [...web.facts, ...store.facts]);
  const merged = await wh.mergeInto("fact_sales", "stg_fact_sales", "sourceRef");
  await saveRejects([...web.rejects, ...store.rejects]);

  const newMark = webRows.reduce((max, r) => (r.updatedAt > max ? r.updatedAt : max), since);
  await state.set("web.highWaterMark", newMark); // only after a successful load
  console.info(`fact_sales: merged ${merged}, rejected ${web.rejects.length + store.rejects.length}`);
}
```

The transform functions take plain arrays and return plain arrays, so unit tests need no database. The merge keyed on `sourceRef` makes the job safe to rerun after a failure, and the high-water mark moves only after the load succeeds. Personal data (`customerEmail`) is removed in the transform stage, so it never reaches the warehouse at all; with ELT it would land there first.

## When to use

- The target is a warehouse or database where compute is expensive, schemas are strict, or many users must only ever see finished data.
- Personal or regulated data must be masked, tokenized, or dropped before it reaches the analytical store.
- Sources need heavy cleaning, parsing, or reconciliation that is awkward in SQL, such as fixed-width files, mainframe extracts, or messy CSV.
- You are loading into a target that cannot transform data itself, such as a search index, a reporting database, or a SaaS application.
- Batch freshness (hourly or daily) is enough, and you value a predictable, auditable run per period.

## When to not use

- Your target is a modern cloud warehouse or lakehouse with cheap, elastic compute, and analysts want to iterate on transformations in SQL. [Extract, Load, Transform](../extract-load-transform/) is usually more flexible.
- You need results within seconds of events happening; use [Stream Processing](../stream-processing/).
- You want to keep raw history to re-derive models later and have no compliance reason to avoid storing it; land raw data in a [Data Lake](../data-lake/) or use ELT.
- The "transformation" is a straight copy. A replication tool or change data capture is simpler than an ETL job.
- A single application owns both source and consumer; a [Materialized View](../materialized-view/) or a read model may suffice.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Target holds only clean, conformed, modeled data | Raw data is not kept in the target, so new questions may need a new extract |
| Sensitive data can be removed before it is stored | A separate transform engine to build, run, and scale |
| Heavy processing does not consume target compute | Logic often lives in tools or code analysts cannot easily change |
| Rejects and data quality checks happen in one controlled place | Batch windows add latency, and long jobs can overrun them |
| Mature tools, practices, and dimensional modeling guidance | Reprocessing history after a rule change requires re-extracting from sources |

The central tension is between control and flexibility. ETL decides up front what the target will contain and guarantees its quality, which is exactly what you want for a governed financial report and exactly what slows you down when an analyst asks a question nobody modeled. If your target can cheaply store raw data and run transformations itself, much of the control can move into the target without losing quality, and that is the ELT trade.

## Implementation notes

- **Extract incrementally.** Full extracts get slower every month. Use updated-at columns with a safety overlap, or change data capture when sources support it.
- **Read from replicas.** Point extraction at read replicas or backups, never at the primary during peak hours.
- **Make loads idempotent.** Merge on a natural or source key, or replace whole partitions, so reruns do not duplicate rows (see [Idempotent Receiver](../idempotent-receiver/)).
- **Keep transforms pure.** Separate I/O from logic so the rules for tax, currency, and mapping are unit-testable with fixtures.
- **Never drop bad rows silently.** Route them to a reject table with a reason and alert when the reject rate jumps.
- **Advance watermarks last.** Move the high-water mark only after a successful load, or a failed run loses data.
- **Think in stages.** ETL is a [Pipes and Filters](../pipes-and-filters/) pipeline: small, composable steps are easier to rerun and reason about than one giant script.

## Known uses

- Enterprise ETL tools such as Informatica PowerCenter, IBM DataStage, Microsoft SQL Server Integration Services (SSIS), and Talend.
- Azure Data Factory and AWS Glue provide managed ETL with code-based or visual transformation steps.
- Apache Spark jobs are widely used as the transform engine for large-scale ETL into warehouses.
- Kimball-style dimensional warehouses have used ETL to populate star schemas since the 1990s.

## Related patterns

- [Extract, Load, Transform](../extract-load-transform/): the reordered variant that loads raw data first and transforms inside the target.
- [Star Schema](../star-schema/): the most common target model for ETL loads.
- [Slowly Changing Dimension](../slowly-changing-dimension/): a technique the transform step applies to keep dimension history.
- [Change Data Capture](../change-data-capture/): an efficient, low-impact extraction method.
- [Pipes and Filters](../pipes-and-filters/): the general architectural style an ETL pipeline follows.
- [Message Translator](../message-translator/): the integration-pattern cousin of ETL's per-record transformation.
- [Stream Processing](../stream-processing/): the continuous alternative when batch latency is too high.
- [Data Lake](../data-lake/): a raw landing zone that often sits before or beside ETL.

## References and further reading

- Ralph Kimball and Joe Caserta, *The Data Warehouse ETL Toolkit: Practical Techniques for Extracting, Cleaning, Conforming, and Delivering Data*, Wiley, 2004. <https://www.wiley.com/en-us/The+Data+Warehouse+ETL+Toolkit%3A+Practical+Techniques+for+Extracting%2C+Cleaning%2C+Conforming%2C+and+Delivering+Data-p-9780764567575>
- Ralph Kimball and Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3rd edition, Wiley, 2013. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Kimball Group, articles and design tips on ETL and dimensional modeling. <https://www.kimballgroup.com/>
- Microsoft, "Extract, transform, load (ETL)", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/data-guide/relational-data/etl>
- Joe Reis and Matt Housley, *Fundamentals of Data Engineering*, O'Reilly Media, 2022. <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 3 on data warehousing and chapter 10 on batch processing. <https://dataintensive.net/>
- Wikipedia, "Extract, transform, load". <https://en.wikipedia.org/wiki/Extract,_transform,_load>
