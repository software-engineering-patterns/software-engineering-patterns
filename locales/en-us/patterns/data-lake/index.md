---
title: Data Lake
slug: data-lake
category: data
kind: pattern
summary: Land raw data from many sources in cheap, scalable storage in its original format, and apply structure only when someone reads it.
aliases:
  - Schema-on-read store
  - Enterprise data lake
tags:
  - analytics
  - big-data
  - object-storage
  - data-engineering
related:
  - data-lakehouse
  - medallion-architecture
  - extract-load-transform
  - extract-transform-load
  - star-schema
  - data-mesh
  - lambda-architecture
  - change-data-capture
---

# Data Lake

## Summary

A data lake is a central repository that stores raw data from many sources, structured or not, in its native format on cheap, scalable storage such as a distributed file system or [object storage](https://en.wikipedia.org/wiki/Object_storage). Data is written first and interpreted later: each consumer applies its own schema when it reads ("schema on read"). The lake trades the upfront modeling of a data warehouse for flexibility and low ingestion cost, and it needs deliberate cataloging and governance to stay useful.

## Also known as

Schema-on-read store; enterprise data lake. A lake that has lost its catalog and ownership is often called a [data swamp](https://en.wikipedia.org/wiki/Data_swamp).

## Intent

Capture all potentially useful data cheaply and completely, without first deciding every question it will answer, so that analysts, data scientists, and downstream pipelines can explore, reprocess, and model it later.

## Problem

A ride-hailing company runs a classic [data warehouse](https://en.wikipedia.org/wiki/Data_warehouse). Every new dataset goes through a request: an engineer designs tables, writes an [Extract, Transform, Load](../extract-transform-load/) job, and drops anything the target schema does not have room for. GPS pings from the driver app (billions per day), raw clickstream JSON, support chat transcripts, and the payment provider's daily CSV files are all either rejected as "not reporting data" or squeezed into columns that lose detail.

Then the data science team wants to train a pricing model on second-by-second GPS traces from last year. The traces were aggregated to one row per trip before loading, and the raw pings were deleted. The question cannot be answered, and no amount of SQL will bring the detail back.

The warehouse also costs too much to hold that volume. Its storage and compute are coupled and priced for interactive queries on modeled data, not for retaining petabytes of semi-structured files that might be read once a quarter.

## Context and forces

- **Unknown future questions.** Useful analyses are often discovered after the data is collected. Discarding detail at load time closes doors permanently.
- **Variety.** JSON events, CSV exports, images, logs, and database change streams do not fit one relational schema.
- **Volume and cost.** Keeping years of raw history in a warehouse is expensive; object storage is an order of magnitude cheaper per terabyte.
- **Ingestion speed.** Teams want to start collecting a new source today, not after a modeling project.
- **Findability and trust.** Raw files with no catalog, owner, or documentation quickly become unusable and unsafe.
- **Security and privacy.** A central copy of everything concentrates sensitive data and must be governed accordingly.

## Solution

Separate storing data from modeling it. Ingest each source as-is into durable, cheap storage, organized by source and arrival time, and record what was landed in a catalog. Let each consumer read the raw files with the schema it needs, using engines that can query files directly. Build curated, modeled datasets (including warehouse tables) downstream of the lake, so they can always be rebuilt from the raw copy.

The participants are:

- **Storage layer**: object storage (Amazon S3, Azure Data Lake Storage, Google Cloud Storage) or a distributed file system such as HDFS from [Apache Hadoop](https://en.wikipedia.org/wiki/Apache_Hadoop). Cheap, durable, effectively unlimited, decoupled from compute.
- **Ingestion**: batch file drops, streaming sinks, and [Change Data Capture](../change-data-capture/) feeds that land data unmodified, usually with an [Extract, Load, Transform](../extract-load-transform/) mindset.
- **Zones**: separate areas for raw (immutable landing), cleansed or standardized, and curated data. Naming varies; the [Medallion Architecture](../medallion-architecture/) is one popular convention.
- **Catalog and metadata**: a registry of datasets, schemas, owners, partitions, and lineage (Hive Metastore, AWS Glue Data Catalog, Unity Catalog). Without it, the lake is a pile of files.
- **Processing and query engines**: [Apache Spark](https://en.wikipedia.org/wiki/Apache_Spark), Trino, Presto, Hive, and serverless query services that read files in place.
- **Governance**: access control, encryption, retention rules, and data classification.

## Structure

```mermaid
flowchart LR
    subgraph Sources
        A[App events]
        B[Database CDC]
        C[Partner CSV files]
        D[Logs and images]
    end
    subgraph Lake["Object storage"]
        R[(raw zone)]
        S[(standardized zone)]
        K[(curated zone)]
    end
    CAT[[Catalog and lineage]]
    A --> R
    B --> R
    C --> R
    D --> R
    R --> S --> K
    R -.registers.-> CAT
    S -.registers.-> CAT
    K -.registers.-> CAT
    K --> WH[Warehouse and BI]
    S --> DS[Data science notebooks]
    R --> RE[Reprocessing jobs]
```

Everything enters through the raw zone untouched and is never edited there. Jobs read raw data, fix types and formats, and write the standardized zone, typically in a columnar format such as [Apache Parquet](https://en.wikipedia.org/wiki/Apache_Parquet). Curated datasets serve specific uses. Every write registers in the catalog. Because the raw zone is retained, any downstream dataset can be rebuilt when logic changes.

## Example

The TypeScript below is the application side of a lake: a lander that writes raw event batches to object storage under a predictable, partitioned path and registers them in a catalog, and a schema-on-read consumer that applies its own parsing rules when it reads. The `ObjectStore` and `Catalog` interfaces stand in for an S3-compatible client and a metastore.

```typescript
import { createHash, randomUUID } from "node:crypto";

interface ObjectStore {
  put(key: string, body: Uint8Array, metadata: Record<string, string>): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  list(prefix: string): Promise<string[]>;
}

interface DatasetRegistration {
  dataset: string;
  zone: "raw" | "standardized" | "curated";
  path: string;
  format: "jsonl" | "csv" | "parquet";
  owner: string;
  containsPersonalData: boolean;
  sourceSystem: string;
  recordCount: number;
  checksum: string;
  ingestedAt: string;
}

interface Catalog {
  register(entry: DatasetRegistration): Promise<void>;
}

class RawLander {
  private readonly encoder = new TextEncoder();

  constructor(
    private readonly store: ObjectStore,
    private readonly catalog: Catalog,
    private readonly owner: string,
  ) {}

  // Writes records exactly as received; no parsing, no dropped fields.
  async land(source: string, dataset: string, records: readonly unknown[], personal: boolean) {
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const key = `raw/${source}/${dataset}/ingest_date=${day}/${now.getTime()}-${randomUUID()}.jsonl`;
    const body = this.encoder.encode(records.map((r) => JSON.stringify(r)).join("\n"));
    const checksum = createHash("sha256").update(body).digest("hex");

    await this.store.put(key, body, { source, dataset, checksum });
    await this.catalog.register({
      dataset: `${source}.${dataset}`,
      zone: "raw",
      path: key,
      format: "jsonl",
      owner: this.owner,
      containsPersonalData: personal,
      sourceSystem: source,
      recordCount: records.length,
      checksum,
      ingestedAt: now.toISOString(),
    });
    return key;
  }
}

// One consumer's view of the raw GPS data. Another team may read the same files differently.
interface GpsPing {
  driverId: string;
  at: Date;
  lat: number;
  lon: number;
}

function parsePing(line: string): GpsPing | undefined {
  const raw: unknown = JSON.parse(line);
  if (typeof raw !== "object" || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  // Old app versions sent "ts" in seconds; newer ones send "timestamp" in ISO format.
  const at =
    typeof r.timestamp === "string" ? new Date(r.timestamp)
    : typeof r.ts === "number" ? new Date(r.ts * 1000)
    : undefined;
  const lat = Number(r.lat);
  const lon = Number(r.lon ?? r.lng);
  if (!at || typeof r.driver_id !== "string" || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return undefined;
  }
  return { driverId: r.driver_id, at, lat, lon };
}

async function readPings(store: ObjectStore, day: string): Promise<GpsPing[]> {
  const decoder = new TextDecoder();
  const keys = await store.list(`raw/driver-app/gps/ingest_date=${day}/`);
  const pings: GpsPing[] = [];
  for (const key of keys) {
    const text = decoder.decode(await store.get(key));
    for (const line of text.split("\n")) {
      if (!line) continue;
      const ping = parsePing(line);
      if (ping) pings.push(ping);
    }
  }
  return pings;
}

// Usage
async function demo(store: ObjectStore, catalog: Catalog, incoming: unknown[]) {
  const lander = new RawLander(store, catalog, "mobility-data-team");
  await lander.land("driver-app", "gps", incoming, true);

  const pings = await readPings(store, new Date().toISOString().slice(0, 10));
  console.log(`parsed ${pings.length} pings`);
}
```

The lander makes no decisions about meaning, which is the point: the raw file holds whatever the app sent, including fields nobody uses yet. The consumer carries the schema, including knowledge of two historical payload formats. That flexibility is also the risk: if five teams each write their own `parsePing`, they will disagree. Promote shared parsing into a standardized zone dataset as soon as more than one consumer needs it.

## When to use

- You need to retain high-volume, semi-structured, or unstructured data (events, logs, sensor readings, documents, images) at low cost.
- Future uses of the data are unknown, and keeping raw detail preserves the option to answer new questions.
- Data science and machine learning teams need raw, granular data that a modeled warehouse would have aggregated away.
- You want a replayable raw copy so that downstream models, including warehouse tables, can be rebuilt when logic changes.
- Many sources must be onboarded quickly, and modeling can follow later.

## When to not use

- Your data is mostly relational, moderately sized, and used for well-understood reporting. A warehouse with a [star schema](../star-schema/) serves that better and with less operational work.
- You cannot staff cataloging, ownership, and access control. An ungoverned lake becomes a swamp, and a compliance risk if it holds personal data.
- Users need transactional updates, deletes, and consistent concurrent reads on the same tables. A plain file lake lacks [ACID](https://en.wikipedia.org/wiki/ACID) guarantees; consider a [Data Lakehouse](../data-lakehouse/).
- Consumers need low-latency point lookups or interactive dashboards with sub-second response. Raw files are not indexed for that.
- "Store everything just in case" conflicts with data minimization obligations under privacy law for the data in question.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Very cheap storage for large volumes and long retention | Without a catalog and owners, data becomes unfindable and untrusted |
| Accepts any format; onboarding a source is fast | Every consumer must understand raw formats; schema logic gets duplicated |
| Raw history allows full reprocessing | No built-in transactions, updates, or deletes on plain files |
| Storage and compute scale independently | Query performance depends on file layout, formats, and partitioning discipline |
| Serves data science and ML directly | Concentrates sensitive data; access control at file level is coarse |

The central tension is between deferring decisions and making data usable. Schema on read is liberating at write time and expensive at read time: every question re-pays the cost of interpreting raw data, and every team can interpret it differently. Successful lakes keep the raw zone as an immutable archive and push quickly toward a small number of standardized, documented, owned datasets that most people read instead.

## Implementation notes

- **Make the raw zone append-only.** Never edit landed files. Corrections land as new files; downstream jobs decide which version wins.
- **Design paths for pruning.** Partition by date and source (`ingest_date=2026-12-11`) so engines can skip irrelevant files. Avoid millions of tiny files; compact them in later zones.
- **Convert to columnar formats early.** Parquet or ORC in the standardized zone cuts storage and scan cost dramatically compared with JSON or CSV.
- **Register everything.** Writes that bypass the catalog create orphaned data. Make registration part of the landing code, as in the example, and record [data lineage](https://en.wikipedia.org/wiki/Data_lineage).
- **Classify sensitive data at landing.** Tag personal data on arrival, encrypt it, and plan how you will honor deletion requests in immutable storage (for example by keeping personal fields in separate, deletable files or by crypto-shredding).
- **Set retention per zone.** Raw may be kept for years in an archive storage tier; intermediate zones can be shorter.

## Known uses

- James Dixon, then CTO of Pentaho, coined the term "data lake" in a 2010 blog post contrasting it with the "data mart", which he likened to bottled water.
- Hadoop clusters with HDFS and Hive were the first wave of enterprise data lakes; most have since moved to cloud object storage.
- Amazon S3 with AWS Lake Formation and Glue, Azure Data Lake Storage Gen2, and Google Cloud Storage with BigLake are the common cloud building blocks.

## Related patterns

- [Data Lakehouse](../data-lakehouse/): adds transactional table formats and warehouse features on top of lake storage, fixing the lake's weakest points.
- [Medallion Architecture](../medallion-architecture/): a naming and layering convention for the zones inside a lake or lakehouse.
- [Extract, Load, Transform](../extract-load-transform/): the loading style a lake implies, where raw data lands first and is transformed later.
- [Extract, Transform, Load](../extract-transform-load/): the warehouse-style alternative that shapes data before storing it.
- [Star Schema](../star-schema/): a common shape for curated, query-ready datasets built from the lake.
- [Data Mesh](../data-mesh/): an organizational answer to the central lake team becoming a bottleneck, distributing ownership by domain.
- [Lambda Architecture](../lambda-architecture/): often uses the lake as its immutable master dataset for the batch layer.
- [Change Data Capture](../change-data-capture/): a standard way to feed operational database changes into the raw zone.

## References and further reading

- James Dixon, "Pentaho, Hadoop, and Data Lakes", 2010. <https://jamesdixon.wordpress.com/2010/10/14/pentaho-hadoop-and-data-lakes/>
- Martin Fowler, "DataLake", martinfowler.com, 2015. <https://martinfowler.com/bliki/DataLake.html>
- Microsoft, "What is a data lake?", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/data-guide/scenarios/data-lake>
- Amazon Web Services, "What is a data lake?". <https://aws.amazon.com/what-is/data-lake/>
- Joe Reis and Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 10 discusses storing raw data in distributed file systems and interpreting it later. <https://dataintensive.net/>
- Michael Armbrust, Ali Ghodsi, Reynold Xin, and Matei Zaharia, "Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics", CIDR 2021. Describes the problems of two-tier lake and warehouse setups. <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Wikipedia, "Data lake". <https://en.wikipedia.org/wiki/Data_lake>
