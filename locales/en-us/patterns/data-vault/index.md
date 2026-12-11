---
title: Data Vault
slug: data-vault
category: data
kind: pattern
summary: A warehouse modeling method that separates business keys (hubs), relationships (links), and descriptive history (satellites) into insert-only tables, so many sources can be integrated and audited without remodeling.
aliases:
  - Data Vault modeling
  - Data Vault 2.0
tags:
  - data-warehousing
  - data-modeling
  - auditability
  - integration
related:
  - star-schema
  - snowflake-schema
  - slowly-changing-dimension
  - bitemporal-data
  - extract-load-transform
  - change-data-capture
  - medallion-architecture
  - data-lakehouse
---

# Data Vault

## Summary

Data Vault is a way to model the integration layer of an enterprise [data warehouse](https://en.wikipedia.org/wiki/Data_warehouse). It splits every business concept into three kinds of table: hubs that hold business keys, links that hold relationships between keys, and satellites that hold descriptive attributes with their full change history. All three are insert-only, so the vault keeps every version of every record from every source, and adding a new source means adding tables rather than changing existing ones.

## Also known as

Data Vault modeling; Data Vault 2.0 for the revised method that adds hash keys, a raw vault and business vault split, and prescribed loading and project practices.

## Intent

Integrate data from many changing source systems into one historized, auditable store that can absorb new sources and changed business rules without rewriting what is already loaded, and from which query-friendly marts can be rebuilt at any time.

## Problem

An insurance company has policies in a mainframe system, claims in a commercial claims package, customers in two CRMs inherited from an acquisition, and payments in a cloud billing service. The analytics team built a [star schema](../star-schema/) directly from these sources. Every time a source changes (the claims vendor adds a coverage type, the second CRM is migrated, finance redefines "active policy"), the dimension and fact tables must be redesigned and reloaded. History disappears whenever a type 1 overwrite was chosen to save effort. When an auditor asks "what did the warehouse say this policy's premium was on March 3, and which system said so?", nobody can answer.

The underlying issue is that a star schema mixes three things that change at different rates: the identity of business entities (a policy number rarely changes meaning), the relationships between them (a policy belongs to a customer), and the descriptive attributes and business rules applied to them (premium, status, risk band). Combining them in one table means a change to any of them touches everything.

## Context and forces

- **Many sources, overlapping entities.** The same customer appears in several systems with different keys and conflicting attributes.
- **Sources and rules change constantly.** New systems arrive, old ones retire, and the definition of business metrics shifts.
- **Auditability.** Regulated industries must show what was loaded, when, and from where, and must be able to reproduce past reports.
- **Load parallelism.** Large volumes and many sources push for loads that can run independently, without waiting on each other for surrogate keys.
- **Query usability.** Analysts need simple, fast structures, which a highly normalized integration model is not.
- **Team cost.** More tables and more modeling rules need tooling, automation, and training to stay manageable.

## Solution

Model the integration layer with three table types, each with a single job, and never update or delete rows in them.

- **Hub**: one row per unique business key for a core concept (customer number, policy number, order number). Columns: the business key, a hash of it as the hub's key, a load timestamp, and the record source. Hubs answer "which entities exist?"
- **Link**: one row per unique association of hub keys (customer holds policy, claim against policy). Columns: a hash key computed from the participating business keys, the hub hash keys, load timestamp, and record source. Links answer "which entities are related?" and are always many-to-many, so a change in cardinality never forces a remodel.
- **Satellite**: descriptive attributes for exactly one hub or link, with history. Columns: the parent hash key, the load timestamp (together the primary key), a "hash diff" over the attributes, the record source, and the attributes. A new row is inserted only when the hash diff changes. Typically one satellite per source system and rate of change, so new sources add satellites rather than altering existing ones.

Data Vault 2.0 computes keys by [hashing](https://en.wikipedia.org/wiki/Hash_function) normalized business keys instead of drawing [surrogate keys](https://en.wikipedia.org/wiki/Surrogate_key) from sequences. Because any loader can compute a key on its own, hubs, links, and satellites for different sources can load in parallel.

The vault is usually split into a **raw vault**, which stores source data with no business rules applied, and a **business vault**, which adds derived satellites, same-as links for deduplicated customers, and point-in-time and bridge tables that make querying cheaper. Downstream, **information marts** (often star schemas or [snowflake schemas](../snowflake-schema/)) are built as views or tables over the vault and can be dropped and rebuilt whenever reporting needs change.

## Structure

```mermaid
erDiagram
    HUB_CUSTOMER ||--o{ LNK_CUSTOMER_POLICY : "participates in"
    HUB_POLICY ||--o{ LNK_CUSTOMER_POLICY : "participates in"
    HUB_CUSTOMER ||--o{ SAT_CUSTOMER_CRM : "described by"
    HUB_POLICY ||--o{ SAT_POLICY_MAINFRAME : "described by"
    LNK_CUSTOMER_POLICY ||--o{ SAT_CUSTOMER_POLICY_ROLE : "described by"
    HUB_CUSTOMER {
        char customer_hk
        string customer_number
        timestamp load_ts
        string record_source
    }
    LNK_CUSTOMER_POLICY {
        char customer_policy_hk
        char customer_hk
        char policy_hk
        timestamp load_ts
        string record_source
    }
    SAT_POLICY_MAINFRAME {
        char policy_hk
        timestamp load_ts
        char hash_diff
        string status
        decimal annual_premium
    }
```

Hubs sit at the center of each business concept and contain nothing but identity. Links connect hubs and contain nothing but the association. Satellites hang off hubs or links and carry everything descriptive, one historized row per change. Reading the current premium of a policy means joining the policy hub to its satellite and picking the latest load timestamp; reading it "as of March 3" means picking the latest row at or before that time.

## Example

This TypeScript loader takes staged rows from the policy administration system and writes them into a hub, a link, and a satellite. It computes hash keys and hash diffs, inserts hubs and links only when the key is new, and inserts a satellite row only when the attributes have changed since the latest version. Every statement is an insert: nothing is updated.

```typescript
import { createHash } from "node:crypto";

interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

interface StagedPolicy {
  policyNumber: string;
  customerNumber: string;
  status: "quoted" | "active" | "lapsed" | "canceled";
  annualPremium: number;
  currency: string;
}

const RECORD_SOURCE = "policy-admin.mainframe";

// Normalize business keys before hashing so " p-001 " and "P-001" match.
const normalizeKey = (key: string): string => key.trim().toUpperCase();

function hashKey(...businessKeys: string[]): string {
  return createHash("sha256").update(businessKeys.map(normalizeKey).join("||")).digest("hex");
}

function hashDiff(attributes: Record<string, string | number>): string {
  const canonical = Object.keys(attributes)
    .sort()
    .map((k) => `${k}=${String(attributes[k]).trim()}`)
    .join("||");
  return createHash("sha256").update(canonical).digest("hex");
}

class PolicyVaultLoader {
  constructor(private readonly db: Sql) {}

  async load(batch: readonly StagedPolicy[], loadTs: Date): Promise<void> {
    for (const row of batch) {
      const policyHk = hashKey(row.policyNumber);
      const customerHk = hashKey(row.customerNumber);
      const linkHk = hashKey(row.customerNumber, row.policyNumber);

      await this.insertHub("hub_policy", "policy_hk", "policy_number", policyHk, row.policyNumber, loadTs);
      await this.insertHub("hub_customer", "customer_hk", "customer_number", customerHk, row.customerNumber, loadTs);

      await this.db.query(
        `INSERT INTO lnk_customer_policy (customer_policy_hk, customer_hk, policy_hk, load_ts, record_source)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (customer_policy_hk) DO NOTHING`,
        [linkHk, customerHk, policyHk, loadTs, RECORD_SOURCE],
      );

      await this.insertSatelliteIfChanged(policyHk, row, loadTs);
    }
  }

  private async insertHub(
    table: "hub_policy" | "hub_customer",
    hkColumn: string,
    bkColumn: string,
    hk: string,
    businessKey: string,
    loadTs: Date,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO ${table} (${hkColumn}, ${bkColumn}, load_ts, record_source)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (${hkColumn}) DO NOTHING`,
      [hk, normalizeKey(businessKey), loadTs, RECORD_SOURCE],
    );
  }

  private async insertSatelliteIfChanged(policyHk: string, row: StagedPolicy, loadTs: Date) {
    const diff = hashDiff({
      status: row.status,
      annual_premium: row.annualPremium.toFixed(2),
      currency: row.currency,
    });
    // Insert only if the latest version differs; the vault keeps every change.
    await this.db.query(
      `INSERT INTO sat_policy_mainframe
         (policy_hk, load_ts, hash_diff, record_source, status, annual_premium, currency)
       SELECT $1, $2, $3, $4, $5, $6, $7
       WHERE NOT EXISTS (
         SELECT 1 FROM (
           SELECT hash_diff FROM sat_policy_mainframe
           WHERE policy_hk = $1
           ORDER BY load_ts DESC
           LIMIT 1
         ) latest
         WHERE latest.hash_diff = $3
       )`,
      [policyHk, loadTs, diff, RECORD_SOURCE, row.status, row.annualPremium, row.currency],
    );
  }
}

// Usage: an hourly job over the staging area.
async function loadPolicies(db: Sql, staged: readonly StagedPolicy[]) {
  const loader = new PolicyVaultLoader(db);
  await loader.load(staged, new Date());

  // An information mart is just a query over the vault, here "premium as of" a date.
  return db.query<{ policy_number: string; status: string; annual_premium: string }>(
    `SELECT h.policy_number, s.status, s.annual_premium
     FROM hub_policy h
     JOIN LATERAL (
       SELECT status, annual_premium FROM sat_policy_mainframe
       WHERE policy_hk = h.policy_hk AND load_ts <= $1
       ORDER BY load_ts DESC LIMIT 1
     ) s ON true`,
    [new Date("2026-03-03T23:59:59Z")],
  );
}
```

Three properties of the code carry the pattern. Keys come from hashing, so the hub, link, and satellite inserts have no ordering dependency on sequences and could run as separate parallel jobs. Each table has exactly one kind of content. And reruns are safe: loading the same batch twice inserts nothing new, which makes the loader [idempotent](https://en.wikipedia.org/wiki/Idempotence).

## When to use

- You integrate many operational sources, with overlapping entities and frequent source changes, into one enterprise warehouse.
- Regulation or internal audit requires full history with lineage back to the source record and load time.
- Business rules are unsettled or contested, and you want raw history stored before anyone decides how to interpret it.
- Several teams load different sources in parallel and must not block each other on shared surrogate key sequences.
- You can invest in automation (code generation from metadata) because hand-writing hundreds of hub, link, and satellite loaders is not sustainable.

## When to not use

- You have one or two stable sources and a handful of reports. A [star schema](../star-schema/) built directly from the sources is far cheaper.
- Nobody on the team knows the method and there is no tooling. A half-applied vault, with updates sneaking in and satellites of mixed grain, is worse than either a vault or a plain dimensional model.
- Users need to query the integration layer directly. Vault queries need many joins and point-in-time logic; build marts first.
- Your platform already gives you cheap immutable history (for example table snapshots in a [data lakehouse](../data-lakehouse/)) and your auditors are satisfied with raw source copies plus [Change Data Capture](../change-data-capture/) logs.
- Latency targets are seconds. Vault loading and mart building is typically batch or micro-batch.

## Trade-offs

| Pros | Cons |
| --- | --- |
| New sources add tables without changing existing ones | Many more tables than a dimensional model, and many more joins |
| Insert-only history gives a complete audit trail | Not query-friendly; requires marts, point-in-time tables, or bridges on top |
| Hash keys allow parallel, independent loads | Hash collisions, key normalization, and hash diff design need care |
| Raw history survives changes to business rules, so marts can be rebuilt | Storage grows with every change; satellites need splitting by change rate |
| Highly regular structure lends itself to code generation | Steep learning curve; benefits depend on discipline and automation |

The central tension is between adaptability and directness. Data Vault defers every interpretation, keeps every version, and isolates every concern, which makes the warehouse resilient to change and easy to audit. The price is an extra modeling layer that nobody queries directly and that needs its own tooling. Choose it when the cost of reworking a warehouse for each new source or rule change is clearly higher than the cost of that layer.

## Implementation notes

- **Generate, do not hand-write.** Hubs, links, and satellites follow strict templates. Drive loaders and DDL from metadata so a new source is configuration, not code.
- **Normalize keys before hashing.** Trim, upper-case, and use a delimiter between composite parts. Inconsistent normalization creates duplicate hubs that look correct.
- **Split satellites by source and rate of change.** A satellite that mixes a daily-changing balance with a rarely changing name stores the name again on every balance change.
- **Use point-in-time (PIT) and bridge tables.** They precompute "which satellite row was current at time T" for each hub key, which turns vault queries back into simple equi-joins.
- **Treat late or corrected data explicitly.** Insert-only loading with load timestamps records when the warehouse learned something. If you also need when it was true in the business, add an effective-time column and read [Bitemporal Data](../bitemporal-data/).
- **Test loaders by replay.** Load the same staging batch twice and assert zero new rows; load a changed batch and assert one new satellite row per changed key.

## Known uses

- Dan Linstedt developed the method in the 1990s and published it in a series of articles starting in 2000; Data Vault 2.0 followed in the 2010s.
- Automation tools such as dbt packages (for example AutomateDV), WhereScape, and VaultSpeed generate Data Vault structures and loaders.
- Data warehouse vendors including Snowflake and Databricks publish guidance on implementing Data Vault on their platforms, often mapping the raw vault to a silver layer in a [Medallion Architecture](../medallion-architecture/).

## Related patterns

- [Star Schema](../star-schema/): the usual shape of the information marts built on top of a vault; optimized for queries, not integration.
- [Snowflake Schema](../snowflake-schema/): normalizes dimensions for maintenance, whereas Data Vault normalizes the whole model for integration and history.
- [Slowly Changing Dimension](../slowly-changing-dimension/): dimension history inside a mart; a vault satellite is effectively type 2 history for everything.
- [Bitemporal Data](../bitemporal-data/): adds business-effective time to the vault's load-time history.
- [Change Data Capture](../change-data-capture/): a common feed for the staging area that the vault loads from.
- [Extract, Load, Transform](../extract-load-transform/): the raw vault fits an ELT flow, with business rules applied later inside the warehouse.
- [Medallion Architecture](../medallion-architecture/) and [Data Lakehouse](../data-lakehouse/): platforms and layering where a vault is often placed.

## References and further reading

- Dan Linstedt and Michael Olschimke, *Building a Scalable Data Warehouse with Data Vault 2.0*, Morgan Kaufmann, 2015.
- Hans Hultgren, *Modeling the Agile Data Warehouse with Data Vault*, 2012.
- Ralph Kimball and Margy Ross, *The Data Warehouse Toolkit*, 3rd edition, Wiley, 2013. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/books/data-warehouse-dw-toolkit/>
- W. H. Inmon, *Building the Data Warehouse*, 4th edition, Wiley, 2005. <https://www.wiley.com/en-us/Building+the+Data+Warehouse%2C+4th+Edition-p-9780764599446>
- Joe Reis and Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022. Chapter 8 compares Inmon, Kimball, and Data Vault.
- Data Vault Alliance, the training and community organization founded by Dan Linstedt. <https://datavaultalliance.com/>
- Wikipedia, "Data vault modeling". <https://en.wikipedia.org/wiki/Data_vault_modeling>
