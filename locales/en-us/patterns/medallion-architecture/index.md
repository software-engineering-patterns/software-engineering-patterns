---
title: Medallion Architecture
slug: medallion-architecture
category: data
kind: pattern
summary: Organize lake or lakehouse data into bronze (raw), silver (cleaned and conformed), and gold (business-ready) layers, with each layer built only from the one before it.
aliases:
  - Multi-hop architecture
  - Bronze, silver, gold layers
tags:
  - data-engineering
  - lakehouse
  - data-quality
  - pipelines
related:
  - data-lakehouse
  - data-lake
  - pipes-and-filters
  - star-schema
  - extract-load-transform
  - data-vault
  - change-data-capture
  - quarantine
---

# Medallion Architecture

## Summary

The medallion architecture organizes analytical data into three layers of increasing quality. Bronze holds raw data exactly as it arrived, silver holds data that has been validated, deduplicated, and conformed into clean entities, and gold holds business-level tables built for specific uses such as dashboards or machine learning features. Each layer is computed from the one before, so you can always trace a number back to its raw source and rebuild a layer when logic changes.

## Also known as

Multi-hop architecture; bronze, silver, and gold layers. Older lake designs use the same idea under other names: raw, standardized or cleansed, and curated zones; or landing, staging, and presentation.

## Intent

Give every dataset in a [Data Lake](../data-lake/) or [Data Lakehouse](../data-lakehouse/) a clear place according to its quality and purpose, separate the concerns of capturing, cleaning, and serving data, and make the path from source record to reported number explicit and reproducible.

## Problem

An online grocery company has a lakehouse that grew without a plan. Order events land in a table called `orders`. One job cleans them into `orders_clean`, another team writes `orders_v2` with different deduplication rules, and the finance dashboard reads `orders_final_fixed`, which joins raw events with a hand-maintained product list. When a payment provider resends a day of webhooks, revenue in the dashboard jumps 4% and nobody can tell which table introduced the duplicates.

Every team cleans the same raw data in its own way, so "net revenue for yesterday" has three answers. When a bug in the cleaning logic is fixed, there is no clear way to recompute everything downstream, because nobody knows what depends on what. And because some jobs overwrote raw tables in place, the original payloads for last spring are gone.

## Context and forces

- **Traceability.** Auditors and analysts need to explain a reported number down to the source records.
- **Reprocessing.** Cleaning and business logic will change; you must be able to recompute without re-extracting from sources that may no longer have the data.
- **Shared cleaning versus local needs.** Deduplication, type fixing, and key conformance should happen once, while business aggregations differ per consumer.
- **Freshness versus cost.** Each extra layer adds latency, storage, and compute.
- **Ownership.** Platform teams tend to own ingestion; domain or analytics teams own business definitions.
- **Simplicity.** A naming convention that everyone understands beats a sophisticated scheme that only its author follows.

## Solution

Divide tables into three layers and enforce a one-way flow: bronze to silver to gold.

- **Bronze (raw).** Append-only copies of source data, with ingestion metadata (load time, source file or offset, batch identifier). Schema is the source's schema, possibly stored as a raw string or semi-structured column. Nothing is dropped or fixed here, so bronze is your replayable history.
- **Silver (cleaned and conformed).** Data parsed into proper types, validated, deduplicated, and joined to conformed keys, so that each table represents one clean business entity or event: customers, orders, payments. Invalid records go to a quarantine table instead of disappearing. Silver is where most of the reusable logic lives, and where [Change Data Capture](../change-data-capture/) streams are merged into current-state tables.
- **Gold (business-ready).** Tables shaped for consumption: aggregates, [star schemas](../star-schema/) for BI, feature tables for machine learning, and data products for other teams. Gold encodes business definitions such as "net revenue" in one place.

The layers are a pipeline of [Pipes and Filters](../pipes-and-filters/) at the dataset level. Each hop is a job, batch or streaming, that reads only from the previous layer and writes idempotently to the next.

## Structure

```mermaid
flowchart LR
    S1[Order service CDC] --> B1
    S2[Payment webhooks] --> B2
    S3[Product catalog export] --> B3
    subgraph Bronze
        B1[(bronze.order_events)]
        B2[(bronze.payment_events)]
        B3[(bronze.catalog_files)]
    end
    subgraph Silver
        O[(silver.orders)]
        P[(silver.payments)]
        C[(silver.products)]
        Q[(silver.quarantine)]
    end
    subgraph Gold
        G1[(gold.daily_revenue)]
        G2[(gold.fact_order_line)]
        G3[(gold.customer_features)]
    end
    B1 --> O
    B2 --> P
    B3 --> C
    B1 -.invalid.-> Q
    B2 -.invalid.-> Q
    O --> G1
    P --> G1
    O --> G2
    C --> G2
    O --> G3
```

Sources land in bronze one-to-one; there is no business logic at this hop. The hop to silver applies per-entity cleaning and sends rejects to quarantine. The hop to gold joins and aggregates silver entities into consumer-shaped tables. Arrows never go backward and never skip silver: a gold table built straight from bronze is the first sign the layering is decaying.

## Example

The TypeScript below runs the three hops for payment webhooks. A `Table` interface stands in for lakehouse tables (in production, Delta or Iceberg tables written by Spark or a SQL engine). The bronze writer stores payloads untouched, the silver job parses, validates, deduplicates, and quarantines, and the gold job aggregates daily revenue by currency.

```typescript
interface Table<Row> {
  append(rows: readonly Row[]): Promise<void>;
  /** Replaces rows whose key matches; inserts the rest. */
  merge(rows: readonly Row[], key: (r: Row) => string): Promise<void>;
  /** Replaces one partition atomically. */
  overwritePartition(partition: string, rows: readonly Row[]): Promise<void>;
  read(filter?: (r: Row) => boolean): Promise<Row[]>;
}

interface BronzePayment {
  payload: string;     // raw JSON as received
  source: string;
  ingestedAt: string;
  batchId: string;
}

interface SilverPayment {
  paymentId: string;
  orderId: string;
  amountMinor: number; // integer cents to avoid float drift
  currency: string;
  status: "captured" | "refunded";
  occurredOn: string;  // YYYY-MM-DD
  sourceBatchId: string;
}

interface QuarantineRow {
  layer: "silver";
  table: string;
  reason: string;
  payload: string;
  batchId: string;
}

interface GoldDailyRevenue {
  day: string;
  currency: string;
  netRevenueMinor: number;
  payments: number;
}

async function landBronze(bronze: Table<BronzePayment>, payloads: string[], batchId: string) {
  const ingestedAt = new Date().toISOString();
  await bronze.append(payloads.map((payload) => ({ payload, source: "psp-webhook", ingestedAt, batchId })));
}

function toSilver(row: BronzePayment): SilverPayment | string {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(row.payload) as Record<string, unknown>;
  } catch {
    return "unparseable JSON";
  }
  const { id, order_id, amount, currency, type, created_at } = data;
  if (typeof id !== "string" || typeof order_id !== "string") return "missing identifiers";
  if (typeof amount !== "number" || !Number.isInteger(amount)) return "amount must be integer minor units";
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return "invalid currency";
  if (type !== "payment.captured" && type !== "payment.refunded") return `unsupported type ${String(type)}`;
  if (typeof created_at !== "string" || Number.isNaN(Date.parse(created_at))) return "invalid timestamp";
  return {
    paymentId: id,
    orderId: order_id,
    amountMinor: amount,
    currency,
    status: type === "payment.captured" ? "captured" : "refunded",
    occurredOn: created_at.slice(0, 10),
    sourceBatchId: row.batchId,
  };
}

async function refineSilver(
  bronze: Table<BronzePayment>,
  silver: Table<SilverPayment>,
  quarantine: Table<QuarantineRow>,
  batchId: string,
) {
  const raw = await bronze.read((r) => r.batchId === batchId);
  const clean = new Map<string, SilverPayment>(); // dedupes webhook redeliveries
  const rejects: QuarantineRow[] = [];
  for (const row of raw) {
    const result = toSilver(row);
    if (typeof result === "string") {
      rejects.push({ layer: "silver", table: "payments", reason: result, payload: row.payload, batchId });
    } else {
      clean.set(`${result.paymentId}:${result.status}`, result);
    }
  }
  await silver.merge([...clean.values()], (p) => `${p.paymentId}:${p.status}`);
  await quarantine.append(rejects);
  return { accepted: clean.size, rejected: rejects.length };
}

async function buildGold(silver: Table<SilverPayment>, gold: Table<GoldDailyRevenue>, day: string) {
  const payments = await silver.read((p) => p.occurredOn === day);
  const byCurrency = new Map<string, GoldDailyRevenue>();
  for (const p of payments) {
    const agg = byCurrency.get(p.currency) ?? { day, currency: p.currency, netRevenueMinor: 0, payments: 0 };
    agg.netRevenueMinor += p.status === "captured" ? p.amountMinor : -p.amountMinor;
    agg.payments += 1;
    byCurrency.set(p.currency, agg);
  }
  // Recomputing the whole day keeps the hop idempotent.
  await gold.overwritePartition(day, [...byCurrency.values()]);
}

// Usage: one micro-batch through all three layers.
async function runPaymentsPipeline(
  tables: {
    bronze: Table<BronzePayment>;
    silver: Table<SilverPayment>;
    quarantine: Table<QuarantineRow>;
    gold: Table<GoldDailyRevenue>;
  },
  webhookPayloads: string[],
) {
  const batchId = crypto.randomUUID();
  await landBronze(tables.bronze, webhookPayloads, batchId);
  const stats = await refineSilver(tables.bronze, tables.silver, tables.quarantine, batchId);
  const affectedDays = new Set(
    (await tables.silver.read((p) => p.sourceBatchId === batchId)).map((p) => p.occurredOn),
  );
  for (const day of affectedDays) await buildGold(tables.silver, tables.gold, day);
  console.log(`batch ${batchId}: ${stats.accepted} accepted, ${stats.rejected} quarantined`);
}
```

Each hop has one job. Bronze never rejects anything, so a malformed webhook can be investigated and replayed. Silver deduplicates redelivered webhooks with a merge keyed on payment and status, which is exactly the bug that inflated revenue in the problem story. Gold recomputes whole day partitions, so rerunning it after a silver fix gives the corrected answer instead of double counting.

## When to use

- You run a lake or lakehouse with several sources and consumers and need a shared convention for where raw, cleaned, and business data lives.
- You need lineage from reported figures back to raw source records, for audit or debugging.
- Cleaning and conformance logic is shared by many consumers and should be written once.
- You expect business rules to change and want to rebuild downstream tables from retained raw history.
- Teams need a clear ownership boundary, for example a platform team owning bronze and silver and domain teams owning gold.

## When to not use

- You have one source and one dashboard. Three layers triple the jobs and tables for little benefit; a single transformation step is enough.
- Latency requirements are sub-second. Each hop adds delay; a [Stream Processing](../stream-processing/) pipeline serving results directly is a better fit.
- The layers would be ceremonial. If silver is a copy of bronze with renamed columns, drop it rather than paying for it.
- Your organization already uses a different, working layering (for example a raw vault, business vault, and marts from [Data Vault](../data-vault/)). Renaming layers to bronze, silver, and gold adds nothing.
- Strict data minimization rules forbid retaining raw personal data indefinitely, and you have no plan to expire or redact bronze.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clear, widely understood convention for dataset placement | Extra storage and compute for each copy |
| Raw history enables full replay and rebuilds | Added latency per hop |
| Cleaning logic is shared and tested once in silver | The layers say nothing about how to model data inside them |
| Lineage from gold numbers to bronze records | Easy to cargo-cult: layers multiply ("platinum", "silver-2") without purpose |
| Quality improves predictably along the flow | Retained raw data increases privacy and retention obligations |

The central tension is between structure and overhead. Three layers are a sensible default because they separate concerns that genuinely differ: capture, conformance, and consumption. They become overhead when applied mechanically. Treat the layers as quality contracts (bronze is complete, silver is correct, gold is meaningful) rather than as mandatory copies, and skip or merge hops where a contract adds nothing.

## Implementation notes

- **Keep bronze append-only and complete.** Store the original payload, even if you also parse some columns. Record source offsets or file names so a bronze row can be traced to its origin.
- **Make every hop idempotent.** Use merges keyed on natural identifiers in silver and partition overwrites in gold. Reruns after failures then become routine.
- **Quarantine, do not drop.** Invalid records go to a [Quarantine](../quarantine/) table with the reason, and someone owns reviewing it. Track quarantine rate as a [data quality](https://en.wikipedia.org/wiki/Data_quality) metric.
- **Put data quality checks at the boundaries.** Assert expectations (non-null keys, valid ranges, referential integrity) when writing silver and gold, and fail or alert on violations.
- **Model inside the layers.** The medallion architecture is about flow, not modeling. Use [Star Schema](../star-schema/) or wide tables in gold, and consider [Data Vault](../data-vault/) or normalized entities in silver.
- **Process incrementally.** Read only new bronze data (by batch, offset, or change feed) rather than rescanning everything, and keep the ability to do a full rebuild.
- **Plan for deletion.** Privacy deletes must reach all three layers. Keep personal data in a few well-known columns and tables so it can be found.

## Known uses

- Databricks documents the medallion architecture as its recommended design pattern for lakehouse data, and its Lakeflow Declarative Pipelines (formerly Delta Live Tables) are commonly organized this way.
- Microsoft Fabric recommends the medallion pattern for OneLake lakehouses, with guidance on separate lakehouses or workspaces per layer.
- Azure Databricks documentation on Microsoft Learn describes the same layers and their expectations.

## Related patterns

- [Data Lakehouse](../data-lakehouse/): the platform on which the medallion architecture is most often applied.
- [Data Lake](../data-lake/): the earlier home of raw, cleansed, and curated zones that this pattern renames and formalizes.
- [Pipes and Filters](../pipes-and-filters/): the general shape of the flow; each hop is a filter over datasets.
- [Star Schema](../star-schema/): a typical model for gold tables that serve BI.
- [Data Vault](../data-vault/): an alternative or complementary layering, with a raw vault often placed in silver.
- [Extract, Load, Transform](../extract-load-transform/): the loading style medallion assumes: land first, transform inside the platform.
- [Change Data Capture](../change-data-capture/): a common bronze input that silver merges into current-state tables.
- [Quarantine](../quarantine/): where records that fail silver validation go.

## References and further reading

- Databricks, "What is the medallion lakehouse architecture?", Databricks documentation. <https://docs.databricks.com/aws/en/lakehouse/medallion>
- Databricks, "Medallion Architecture", glossary. <https://www.databricks.com/glossary/medallion-architecture>
- Microsoft, "What is the medallion lakehouse architecture?", Azure Databricks documentation. <https://learn.microsoft.com/en-us/azure/databricks/lakehouse/medallion>
- Microsoft, "Implement medallion lakehouse architecture in Microsoft Fabric", Microsoft Learn. <https://learn.microsoft.com/en-us/fabric/onelake/onelake-medallion-lakehouse-architecture>
- Michael Armbrust, Ali Ghodsi, Reynold Xin, and Matei Zaharia, "Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics", CIDR 2021. <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Joe Reis and Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022.
- Martin Fowler, "DataLake", martinfowler.com, 2015. Discusses keeping raw data and building curated views from it. <https://martinfowler.com/bliki/DataLake.html>
