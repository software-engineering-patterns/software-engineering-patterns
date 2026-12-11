---
title: Extract, Load, Transform
slug: extract-load-transform
category: data
kind: pattern
summary: Copy raw source data into the target platform first, then transform it there, using the target's own compute and versioned transformation code.
aliases:
  - ELT
tags:
  - data-pipelines
  - data-warehousing
  - analytics-engineering
  - cloud
related:
  - extract-transform-load
  - data-lake
  - data-lakehouse
  - medallion-architecture
  - change-data-capture
  - star-schema
  - materialized-view
  - stream-processing
---

# Extract, Load, Transform

## Summary

Extract, Load, Transform (ELT) reorders the classic pipeline: you extract data from sources and load it into the target largely as is, then run transformations inside the target, typically as SQL, to build cleaned and modeled tables on top of the raw ones. The raw data stays available, so you can change or add models later without going back to the sources. ELT became the default for cloud warehouses and lakehouses because their storage is cheap and their compute is elastic.

## Also known as

ELT. Some teams call the in-warehouse transformation work "analytics engineering", after the role that grew up around tools like dbt.

## Intent

Decouple getting data in from deciding what it means, so that ingestion is simple and generic and all business logic lives as versioned, testable transformations running where the data already is.

## Problem

A subscription software company runs a nightly [ETL](../extract-transform-load/) job. A Python service extracts customers, subscriptions, and invoices from the billing system and the product database, joins and cleans them on a dedicated server, and loads a finished `monthly_recurring_revenue` table into the warehouse.

It worked for a while. Then the growth team wanted MRR broken down by acquisition channel, which lives in the marketing tool and was never extracted. The finance team found that the job had been treating paused subscriptions as churned for six months and wanted history corrected. Both requests meant changing Python code that only one engineer understood, adding a new extract, and backfilling by re-reading half a year of data from the billing API, which rate-limits heavily. The analysts who knew exactly what they wanted could write the SQL in an afternoon, but they had no raw data to run it on: the warehouse held only the final table.

The warehouse had more than enough compute to do the joins. The constraint was that raw data never reached it, and the logic lived somewhere analysts could not touch.

## Context and forces

- **Target compute is elastic and cheap enough.** Modern columnar warehouses and lakehouses scale out for heavy SQL.
- **Storage is inexpensive.** Keeping raw copies of every source table is affordable.
- **Requirements change faster than pipelines.** New questions need data nobody modeled yet.
- **Analysts know SQL and the business.** Letting them own transformations removes a hand-off.
- **Governance still matters.** Raw data in the target includes personal data and must be access-controlled.
- **Uncontrolled SQL sprawls.** Without structure, hundreds of ad hoc views depend on each other in undocumented ways.

## Solution

Split the pipeline into two loosely coupled parts.

- **Extract and load (EL).** Generic connectors copy source tables, API responses, or event streams into a raw area of the target, with minimal change: no business logic, just type mapping and metadata such as load time and source. Loads are append-only or merge on a primary key, often fed by [Change Data Capture](../change-data-capture/).
- **Transform (T).** A set of transformation models, each a SQL query (or dataframe code) that reads raw or earlier models and materializes a table or view. Models form a [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph). They are version-controlled, code-reviewed, tested with data assertions, and run inside the target by an orchestrator.

Models are usually layered: *staging* models rename and type raw columns one-to-one with sources; *intermediate* models join and apply business rules; *mart* models present finished facts and dimensions, often as a [Star Schema](../star-schema/). The same layering is called bronze, silver, and gold in the [Medallion Architecture](../medallion-architecture/).

The participants are source connectors, the raw zone, the transformation models, the data tests, the orchestrator that runs models in dependency order, and the consumers who read marts. Because raw data is retained, a logic change is a code change followed by a rebuild of affected models, not a re-extraction.

## Structure

```mermaid
flowchart LR
    B[Billing API] --> EL[Extract and load connectors]
    P[(Product DB)] --> EL
    M[Marketing tool] --> EL
    subgraph Warehouse
        EL --> RAW[(raw.*)]
        RAW --> STG[staging models]
        STG --> INT[intermediate models]
        INT --> MART[(marts: fct_mrr, dim_customer)]
        TEST[data tests] -.assert.-> STG
        TEST -.assert.-> MART
    end
    MART --> BI[Dashboards and notebooks]
```

Connectors land raw data with no business logic. Everything after that line happens in the warehouse: staging models normalize names and types, intermediate models apply rules, and marts serve consumers. Tests run after each layer, and a failure stops downstream models from being rebuilt on bad data.

## Example

The TypeScript below shows both halves. A generic loader lands raw JSON rows with load metadata. A small runner then executes SQL models in dependency order inside the warehouse and runs data tests after each one. Real teams often use a tool such as dbt for the second half; the code shows what such a tool does.

```typescript
interface Warehouse {
  execute(sql: string, params?: unknown[]): Promise<void>;
  queryScalar<T>(sql: string): Promise<T>;
}

// Extract and load: no business logic, only metadata.
export async function loadRaw(wh: Warehouse, source: string, table: string, records: object[]): Promise<number> {
  if (records.length === 0) return 0;
  const loadedAt = new Date().toISOString();
  const rows = records.map((r) => [JSON.stringify(r), source, loadedAt]);
  await wh.execute(
    `insert into raw.${table} (payload, _source, _loaded_at)
     select parse_json(column1), column2, column3::timestamp_tz
     from values ${rows.map(() => "(?, ?, ?)").join(", ")}`,
    rows.flat(),
  );
  return rows.length;
}

interface Model {
  name: string;               // schema-qualified target, for example "marts.fct_mrr"
  dependsOn: string[];
  sql: string;                // a select statement
  tests: { description: string; failingRowsSql: string }[];
}

const models: Model[] = [
  {
    name: "staging.stg_subscriptions",
    dependsOn: [],
    sql: `select payload:id::string as subscription_id,
                  payload:customer::string as customer_id,
                  payload:status::string as status,
                  payload:plan_amount_cents::int as amount_cents,
                  payload:interval::string as billing_interval,
                  _loaded_at
           from raw.billing_subscriptions
           qualify row_number() over (partition by payload:id order by _loaded_at desc) = 1`,
    tests: [{ description: "subscription_id is unique and not null",
      failingRowsSql: "select subscription_id from staging.stg_subscriptions group by 1 having count(*) > 1 or subscription_id is null" }],
  },
  {
    name: "marts.fct_mrr",
    dependsOn: ["staging.stg_subscriptions"],
    // Paused subscriptions are not churned: fixed here, and history rebuilds from raw.
    sql: `select customer_id,
                  sum(case billing_interval when 'year' then amount_cents / 12 else amount_cents end) as mrr_cents
           from staging.stg_subscriptions
           where status in ('active', 'past_due', 'paused')
           group by customer_id`,
    tests: [{ description: "mrr is never negative",
      failingRowsSql: "select * from marts.fct_mrr where mrr_cents < 0" }],
  },
];

function topologicalOrder(all: Model[]): Model[] {
  const byName = new Map(all.map((m) => [m.name, m]));
  const done = new Set<string>();
  const visiting = new Set<string>();
  const order: Model[] = [];
  const visit = (m: Model): void => {
    if (done.has(m.name)) return;
    if (visiting.has(m.name)) throw new Error(`cycle at ${m.name}`);
    visiting.add(m.name);
    for (const dep of m.dependsOn) {
      const d = byName.get(dep);
      if (!d) throw new Error(`${m.name} depends on unknown model ${dep}`);
      visit(d);
    }
    visiting.delete(m.name);
    done.add(m.name);
    order.push(m);
  };
  all.forEach(visit);
  return order;
}

export async function runTransformations(wh: Warehouse, all: Model[]): Promise<void> {
  for (const model of topologicalOrder(all)) {
    // Build in a temporary table, test it, then swap, so readers never see a broken model.
    const tmp = `${model.name}__next`;
    await wh.execute(`create or replace table ${tmp} as ${model.sql}`);
    for (const test of model.tests) {
      const failing = await wh.queryScalar<number>(
        `select count(*) from (${test.failingRowsSql.replaceAll(model.name, tmp)})`);
      if (failing > 0) throw new Error(`${model.name}: test failed (${test.description}), ${failing} rows`);
    }
    await wh.execute(`create table if not exists ${model.name} like ${tmp}`); // first run
    await wh.execute(`alter table ${tmp} swap with ${model.name}`);
  }
}

// Usage in a scheduled job
declare const warehouse: Warehouse;
declare function fetchSubscriptionsChangedSince(since: string): Promise<object[]>;

const changed = await fetchSubscriptionsChangedSince("2026-12-10T00:00:00Z");
await loadRaw(warehouse, "billing-api", "billing_subscriptions", changed);
await runTransformations(warehouse, models);
```

The loader knows nothing about subscriptions, which is why one connector can serve dozens of sources. All meaning lives in the models: the paused-subscription fix is a one-line change to `marts.fct_mrr`, reviewed like any code, and the next run rebuilds history from raw data already in the warehouse. The SQL dialect shown resembles Snowflake's; the shape is the same on BigQuery, Redshift, Databricks SQL, or DuckDB. The test runner swaps the model's name for its temporary table, a simplification that a real tool handles with proper references.

## When to use

- Your target is a cloud warehouse or lakehouse that can store raw data cheaply and scale compute for transformations.
- Requirements change often, and you want to answer new questions from data already loaded instead of building new extracts.
- Analysts or analytics engineers who know SQL should own business logic, with code review and tests.
- You need to rebuild history after logic changes without re-reading rate-limited or slow sources.
- You ingest many sources with off-the-shelf connectors and want ingestion to stay generic.

## When to not use

- Regulations or contracts forbid storing certain raw data in the analytical platform; mask or drop it before load, which is [ETL](../extract-transform-load/), at least for those fields.
- The target cannot transform data, or its compute is scarce and shared with latency-sensitive workloads.
- Transformations need logic that SQL expresses poorly, such as parsing binary formats or calling machine learning models row by row; do that before load or in a separate engine.
- You need sub-second freshness on derived data; use [Stream Processing](../stream-processing/), possibly loading its output into the warehouse.
- Data volumes are tiny and a few views on an operational replica would do.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Raw data is retained, so new models and backfills need no re-extraction | Raw data, including personal data, now lives in the target and must be governed |
| Ingestion is generic and simple; logic lives in one place | Warehouse compute bills can grow quickly with careless models |
| Transformations are SQL, versioned, reviewed, and tested | Large model graphs become hard to understand without lineage tooling |
| Uses the target's scalable engine instead of a separate server | Couples transformation code to one platform's SQL dialect |
| Analysts can own and change business logic directly | Bad data lands before it is checked, so tests must gate the marts |

The central tension is between flexibility and control. ELT keeps every option open: raw data is there, and anyone with SQL can build on it. That same openness means raw, unvalidated, possibly sensitive data sits in your analytical platform, and transformation code can sprawl. The answer is to keep ELT's flexibility but add structure: restricted access to raw schemas, a layered model graph, tests that block promotion, and cost monitoring per model.

## Implementation notes

- **Keep loaders dumb.** The moment a connector starts applying business rules, you have two places to look for logic.
- **Record load metadata.** `_source` and `_loaded_at` columns make deduplication, debugging, and incremental models possible.
- **Deduplicate in staging.** Loads are often at-least-once; pick the latest version per key in the staging layer.
- **Restrict raw schemas.** Only the pipeline and a few engineers should read `raw.*`; consumers read marts.
- **Use incremental models for large tables.** Rebuilding a billion-row fact table nightly is wasteful; process only new partitions, and schedule periodic full rebuilds.
- **Test before you swap.** Uniqueness, not-null, referential, and accepted-value tests should block a model from replacing the current version.
- **Watch the bill.** Tag queries per model and review the most expensive ones regularly.

## Known uses

- dbt (data build tool) popularized SQL-based, version-controlled ELT models with tests and documentation.
- Managed connectors such as Fivetran and Airbyte implement the extract-and-load half for hundreds of sources.
- Cloud warehouses including Snowflake, Google BigQuery, Amazon Redshift, and Databricks SQL are common ELT targets.
- Microsoft Fabric and Azure Synapse Analytics document ELT pipelines that load into a lake or warehouse and transform with SQL or Spark.

## Related patterns

- [Extract, Transform, Load](../extract-transform-load/): the original ordering, which transforms before load; choose it when raw data must not reach the target.
- [Medallion Architecture](../medallion-architecture/): a layering convention (bronze, silver, gold) for ELT on lakehouses.
- [Data Lake](../data-lake/) and [Data Lakehouse](../data-lakehouse/): common ELT targets that store raw data cheaply.
- [Change Data Capture](../change-data-capture/): a low-impact way to feed the load step continuously.
- [Star Schema](../star-schema/): a common shape for ELT mart models.
- [Materialized View](../materialized-view/): what each ELT model effectively is, materialized inside the warehouse.
- [Stream Processing](../stream-processing/): the alternative when batch ELT freshness is not enough.

## References and further reading

- Joe Reis and Matt Housley, *Fundamentals of Data Engineering*, O'Reilly Media, 2022, which compares ETL and ELT in depth. <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- dbt Labs, "What is dbt?", dbt documentation. <https://docs.getdbt.com/docs/introduction>
- Microsoft, "Extract, transform, load (ETL)", Azure Architecture Center, which also covers ELT. <https://learn.microsoft.com/en-us/azure/architecture/data-guide/relational-data/etl>
- Ralph Kimball and Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3rd edition, Wiley, 2013, for the mart-layer modeling ELT still relies on. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 10, "Batch Processing". <https://dataintensive.net/>
- Wikipedia, "Extract, load, transform". <https://en.wikipedia.org/wiki/Extract,_load,_transform>
- Wikipedia, "Extract, transform, load". <https://en.wikipedia.org/wiki/Extract,_transform,_load>
