---
title: Data Lakehouse
slug: data-lakehouse
category: data
kind: pattern
summary: Put a transactional table layer and warehouse features (schemas, ACID commits, indexing, governance) directly on open files in cheap object storage, so one copy of the data serves both BI and machine learning.
aliases:
  - Lakehouse
tags:
  - analytics
  - object-storage
  - table-formats
  - data-engineering
related:
  - data-lake
  - medallion-architecture
  - star-schema
  - lambda-architecture
  - kappa-architecture
  - change-data-capture
  - write-ahead-log
  - data-mesh
---

# Data Lakehouse

## Summary

A data lakehouse stores data as open columnar files in low-cost object storage, like a [Data Lake](../data-lake/), and adds a metadata layer that turns groups of files into real tables with [ACID](https://en.wikipedia.org/wiki/ACID) transactions, enforced schemas, versioning, and statistics for fast queries. BI dashboards, SQL analysts, streaming jobs, and machine learning code all read and write the same tables, which removes the separate warehouse copy that two-tier architectures maintain.

## Also known as

Lakehouse. The term was popularized by Databricks in 2020 and formalized in the CIDR 2021 paper by Armbrust, Ghodsi, Xin, and Zaharia.

## Intent

Get the reliability, performance, and governance of a data warehouse without giving up the cheap, open, scalable storage of a data lake, so that an organization keeps one authoritative copy of its analytical data in an open format.

## Problem

A streaming media company runs the common two-tier setup. Raw events and database extracts land in an object-storage lake as Parquet. Every night, an [Extract, Transform, Load](../extract-transform-load/) job copies a curated subset into a cloud warehouse for dashboards. The data science team trains recommendation models directly on the lake files.

The cracks show quickly. A Spark job that rewrites a partition fails halfway, and for six hours readers see a mix of old and new files. Two jobs append to the same table concurrently and one silently overwrites the other's output. A privacy request requires deleting a user's rows, which means rewriting hundreds of files by hand. The warehouse copy is a day stale, so the dashboards and the models disagree about last night's viewing numbers. The company pays to store and govern the same data twice, with two sets of access rules that drift apart.

The lake is cheap and open but unreliable; the warehouse is reliable but expensive, closed, and always behind. Nobody chose to maintain two systems; it just happened.

## Context and forces

- **Reliability on object storage.** Object stores offer durable writes of single objects, but no multi-object transactions, so a table made of many files has no atomic update.
- **One copy versus specialized copies.** Each extra copy costs storage, pipelines, staleness, and governance effort.
- **Open formats.** Teams want to query the same data from Spark, SQL engines, Python, and future tools without vendor lock-in.
- **BI performance.** Dashboards need warehouse-like speed, which needs statistics, file pruning, caching, and well-organized files.
- **Mutations.** Upserts from [Change Data Capture](../change-data-capture/), late corrections, and privacy deletes must be first-class operations.
- **Streaming and batch together.** The same table should accept streaming appends and serve batch queries.

## Solution

Keep the data in open columnar files ([Apache Parquet](https://en.wikipedia.org/wiki/Apache_Parquet) in practice) on object storage, and define each table by a transaction log or metadata tree stored next to the files. The log records which files make up each version of the table. A commit writes new data files first, then atomically adds a new log entry that references them. Readers pick a version from the log and read only the files it lists, so they never see a half-finished write. This is [multiversion concurrency control](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) built on files.

On top of that layer the lakehouse adds warehouse capabilities: schema enforcement and evolution, time travel to earlier versions, per-file statistics for data skipping, compaction and clustering, fine-grained access control through a catalog, and engines optimized for SQL over these tables.

The participants are:

- **Object storage**: cheap, durable storage for data files and logs.
- **Open table format**: [Delta Lake](https://en.wikipedia.org/wiki/Delta_Lake), [Apache Iceberg](https://en.wikipedia.org/wiki/Apache_Iceberg), or Apache Hudi; defines the log, snapshot, and commit protocol.
- **Catalog**: names tables, maps them to their current metadata, and enforces permissions (Unity Catalog, AWS Glue, Apache Polaris, Hive Metastore).
- **Engines**: Spark, Trino, Flink, warehouse engines, and Python libraries that read and write through the table format.
- **Table services**: background compaction, vacuuming of unreferenced files, and statistics collection.

## Structure

```mermaid
flowchart TB
    subgraph Engines
        BI[SQL and BI engine]
        SP[Spark batch jobs]
        ST[Streaming writer]
        ML[ML and Python]
    end
    CAT[[Catalog and access control]]
    subgraph Storage["Object storage"]
        LOG[(Transaction log: versions 0..n)]
        F1[(Parquet data files)]
    end
    BI --> CAT
    SP --> CAT
    ST --> CAT
    ML --> CAT
    CAT --> LOG
    LOG -->|lists files per version| F1
    TS[Table services: compaction, vacuum] --> LOG
```

Every engine resolves a table name through the catalog, reads the latest (or a requested) version from the log, and then reads only the data files that version lists. Writers add files and then race to create the next log entry; exactly one wins each version number, and the loser retries against the new state. Table services rewrite small files into large ones through ordinary commits, so readers are never disturbed.

## Example

Real table formats are large, but their core is small enough to show. The TypeScript below implements a minimal transactional table on an object store: an append-only log of JSON commit files where each version is created with a conditional "put if absent", optimistic retries on conflict, snapshot reads, and time travel. Most object stores, including Amazon S3, Azure Blob Storage, and Google Cloud Storage, now offer this kind of conditional write.

```typescript
import { randomUUID } from "node:crypto";

interface ObjectStore {
  /** Resolves false if the key already exists; the write is atomic. */
  putIfAbsent(key: string, body: string): Promise<boolean>;
  put(key: string, body: string): Promise<void>;
  get(key: string): Promise<string | undefined>;
  list(prefix: string): Promise<string[]>;
}

type Action =
  | { kind: "add"; path: string; rows: number; minDate: string; maxDate: string }
  | { kind: "remove"; path: string };

interface Commit {
  version: number;
  timestamp: string;
  operation: "append" | "overwrite" | "delete";
  actions: Action[];
}

interface Snapshot {
  version: number;
  files: Map<string, Extract<Action, { kind: "add" }>>;
}

class ConcurrentCommitError extends Error {}

class LakehouseTable {
  constructor(private readonly store: ObjectStore, private readonly root: string) {}

  private logKey(version: number): string {
    return `${this.root}/_log/${String(version).padStart(20, "0")}.json`;
  }

  async snapshot(asOfVersion?: number): Promise<Snapshot> {
    const keys = (await this.store.list(`${this.root}/_log/`)).sort();
    const files: Snapshot["files"] = new Map();
    let version = -1;
    for (const key of keys) {
      const body = await this.store.get(key);
      if (!body) continue;
      const commit = JSON.parse(body) as Commit;
      if (asOfVersion !== undefined && commit.version > asOfVersion) break;
      for (const a of commit.actions) {
        if (a.kind === "add") files.set(a.path, a);
        else files.delete(a.path);
      }
      version = commit.version;
    }
    return { version, files };
  }

  /** Data files are written first; the commit makes them visible atomically. */
  async commit(
    operation: Commit["operation"],
    build: (current: Snapshot) => Action[],
    maxAttempts = 5,
  ): Promise<number> {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const current = await this.snapshot();
      const next: Commit = {
        version: current.version + 1,
        timestamp: new Date().toISOString(),
        operation,
        actions: build(current),
      };
      if (await this.store.putIfAbsent(this.logKey(next.version), JSON.stringify(next))) {
        return next.version;
      }
      // Another writer took this version. Rebuild actions against the new snapshot.
    }
    throw new ConcurrentCommitError(`gave up after ${maxAttempts} attempts on ${this.root}`);
  }

  async writeDataFile(rowsAsParquet: string): Promise<string> {
    const path = `${this.root}/data/${randomUUID()}.parquet`;
    await this.store.put(path, rowsAsParquet);
    return path;
  }
}

// Usage: append a day of viewing events, then read with data skipping and time travel.
async function nightlyAppend(store: ObjectStore, encodedParquet: string) {
  const table = new LakehouseTable(store, "s3://media-lake/tables/viewing_events");
  const path = await table.writeDataFile(encodedParquet);

  const version = await table.commit("append", () => [
    { kind: "add", path, rows: 1_250_000, minDate: "2026-12-10", maxDate: "2026-12-10" },
  ]);

  const latest = await table.snapshot();
  const filesForDay = [...latest.files.values()].filter(
    (f) => f.minDate <= "2026-12-10" && f.maxDate >= "2026-12-10",
  );
  console.log(`v${version}: ${filesForDay.length} files to scan for 2026-12-10`);

  const yesterday = await table.snapshot(version - 1); // time travel
  console.log(`previous version had ${yesterday.files.size} files`);
}
```

Four lakehouse properties fall out of this small design. Writes are atomic because a version exists only when its log entry does. Concurrent writers are serialized by the conditional write, and the loser rebuilds against fresh state. Readers get consistent snapshots and can time travel by stopping early in the log. Per-file min and max statistics let a query skip files without opening them. Production formats add checkpoints so readers need not replay the whole log, conflict detection that lets non-overlapping writers both succeed, schema metadata, and much more.

## When to use

- You run, or are about to build, both a data lake and a warehouse, and the copying, staleness, and double governance between them hurt.
- BI, SQL analytics, streaming, and machine learning need the same data, and you want one copy in an open format that many engines can read.
- You need updates, merges, and deletes on large analytical tables, for example applying CDC streams or honoring privacy deletion requests.
- Reproducibility matters: you want to rerun a report or retrain a model against the exact table version used before.
- You want to avoid locking your analytical data into one vendor's proprietary storage.

## When to not use

- Your data fits comfortably in a managed warehouse and the team mostly writes SQL for dashboards. A warehouse alone is simpler, and many warehouses now read open table formats anyway.
- You need high-rate, row-level transactional updates with millisecond latency. That is an operational database workload; lakehouse commits are coarse and measured in seconds.
- You have no capacity to operate table maintenance (compaction, vacuum, statistics). Without it, small files and stale snapshots make performance and cost degrade steadily.
- Your workloads are almost entirely unstructured (images, audio) with no tabular querying; a plain [Data Lake](../data-lake/) with good cataloging is enough.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One copy of the data for BI, SQL, streaming, and ML | Requires discipline in table maintenance to stay fast |
| ACID commits, snapshots, and time travel on cheap storage | Commit throughput is limited; many tiny concurrent writes conflict |
| Open formats readable by many engines | Format and catalog ecosystems are still converging; interoperability needs testing |
| Updates, merges, and deletes on large tables | Deletes are logical until old files are vacuumed, which matters for privacy deadlines |
| Storage and compute scale independently | BI performance can lag a tuned warehouse for highly concurrent, small queries |

The central tension is between unification and specialization. A lakehouse bets that a single open storage layer, made transactional, can serve nearly every analytical workload well enough that a second, specialized copy is not worth its cost. That bet usually pays off for large, mixed workloads. It pays off less when one workload dominates and a specialized system serves it much better, and there the honest answer may be a lakehouse plus a small serving store.

## Implementation notes

- **Organize tables in layers.** Most lakehouses adopt the [Medallion Architecture](../medallion-architecture/): raw bronze tables, cleaned silver tables, and business-ready gold tables, often modeled as [star schemas](../star-schema/).
- **Fight small files.** Streaming and frequent appends create many small files. Schedule compaction, and use clustering or Z-ordering on common filter columns.
- **Vacuum with care.** Removing files no longer referenced by recent versions reclaims space and finalizes deletes, and also ends time travel to those versions. Set retention to cover your longest-running queries and audit needs.
- **Pick partitioning conservatively.** Over-partitioning by high-cardinality columns creates tiny files. Prefer coarse partitions plus file statistics or the format's own clustering features.
- **Choose one catalog.** Access control, lineage, and discovery belong in a single catalog that every engine uses; otherwise you rebuild the governance gap you were trying to close.
- **Test concurrent writers.** Simulate two jobs committing to the same table and confirm your format and settings produce retries, not lost updates.

## Known uses

- Delta Lake, created by Databricks and now a Linux Foundation project, is the table format underneath the Databricks platform.
- Apache Iceberg, originally developed at Netflix, is supported by Snowflake, AWS (Athena, EMR, S3 Tables), Google BigQuery, Trino, Spark, and Flink.
- Apache Hudi, originally developed at Uber, focuses on incremental upserts and change streams over lake tables.
- Microsoft Fabric stores its OneLake tables in the Delta Lake format.

## Related patterns

- [Data Lake](../data-lake/): the predecessor; a lakehouse is a lake with a transactional table layer and warehouse features added.
- [Medallion Architecture](../medallion-architecture/): the usual way to layer tables inside a lakehouse.
- [Star Schema](../star-schema/): the common model for gold-layer tables that serve BI.
- [Lambda Architecture](../lambda-architecture/) and [Kappa Architecture](../kappa-architecture/): streaming designs that a lakehouse simplifies, because one table can accept streaming writes and serve batch reads.
- [Change Data Capture](../change-data-capture/): feeds operational changes into lakehouse tables through merges.
- [Write-Ahead Log](../write-ahead-log/): the same idea at database scale; the table format's transaction log is a log of intended file changes.
- [Data Mesh](../data-mesh/): an organizational model that often uses a shared lakehouse platform for domain data products.

## References and further reading

- Michael Armbrust, Ali Ghodsi, Reynold Xin, and Matei Zaharia, "Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics", Conference on Innovative Data Systems Research (CIDR), 2021. <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Michael Armbrust et al., "Delta Lake: High-Performance ACID Table Storage over Cloud Object Stores", Proceedings of the VLDB Endowment 13(12), 2020. <https://www.vldb.org/pvldb/vol13/p3411-armbrust.pdf>
- Databricks, "What is a data lakehouse?", glossary. <https://www.databricks.com/glossary/data-lakehouse>
- Microsoft, "What is a data lakehouse?", Azure Databricks documentation. <https://learn.microsoft.com/en-us/azure/databricks/lakehouse/>
- Apache Iceberg documentation. <https://iceberg.apache.org/>
- Delta Lake documentation. <https://delta.io/>
- Apache Hudi documentation. <https://hudi.apache.org/>
- Joe Reis and Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022.
- Wikipedia, "Data lakehouse". <https://en.wikipedia.org/wiki/Data_lakehouse>
