---
title: Sharding
slug: sharding
category: cloud
kind: pattern
summary: Split one large dataset horizontally across several independent databases, called shards, so storage, throughput, and failures scale with the number of shards instead of one server's limits.
aliases:
  - Horizontal Partitioning
  - Partitioning
tags:
  - data
  - scalability
  - partitioning
  - distributed-systems
related:
  - fixed-partitions
  - key-range-partitions
  - consistent-hashing
  - index-table
  - deployment-stamps
  - shuffle-sharding
  - materialized-view
  - geode
---

# Sharding

## Summary

Sharding divides a dataset into horizontal partitions, called shards, and stores each one in a separate database. Every shard has the same schema and holds a distinct subset of the rows, chosen by a shard key such as a tenant ID or customer ID. The application, or a routing layer, uses the key to send each request to the right shard, so no single server has to hold all the data or absorb all the load.

## Also known as

Horizontal partitioning. Many databases simply say partitioning; Kleppmann notes that the same concept is called a shard in MongoDB, Elasticsearch, and SolrCloud, a region in HBase, a tablet in Bigtable, and a vnode in Cassandra and Riak.

## Intent

Scale a data store beyond the storage, compute, and network capacity of a single server, and limit the blast radius of failures, by distributing the data across independent stores according to a key.

## Problem

A business-to-business invoicing platform started with one PostgreSQL server. Five years later it serves 12,000 companies and stores 4 TB of invoices. The largest instance type the cloud provider offers is already in use, and the database is still running out of headroom.

The symptoms accumulate. Month-end, when every customer closes their books at once, pushes write latency from 5 milliseconds to over a second. Vacuum and index maintenance struggle to keep up with the churn. Backups take nine hours and restores would take longer, so a disaster would mean a day of downtime for every customer. A runaway report from one large customer slows invoicing for all 12,000. A planned major-version upgrade has been postponed twice because it means a maintenance window for the entire business.

Read replicas helped with reporting queries, but every write still goes to one primary. Vertical scaling has hit the ceiling. The data and the write load need to be spread across more than one machine.

## Context and forces

- **Single servers have hard limits.** Storage, CPU, memory, IOPS (input/output operations per second), and network bandwidth all cap out, and the largest machines are disproportionately expensive.
- **Writes do not scale with replicas.** Replication spreads reads, but in a single-leader setup every write still lands on one node.
- **Most requests touch one entity.** In many systems, a request concerns one tenant, one user, or one order, which makes a natural key for splitting data.
- **Some queries span everything.** Reports, searches, and uniqueness checks across all customers are harder once the data is split.
- **Data and load are skewed.** A few tenants or keys can be far bigger or busier than the rest.
- **Data grows and moves.** Shards fill up, and moving data between them must happen online.
- **Locality and compliance.** Some data must stay in a particular region or jurisdiction.

## Solution

Choose a shard key that most requests include, define a strategy that maps each key to a shard, and route every request through that mapping. Each shard is a full, independent database, often with its own replicas for availability. Azure's guidance describes three strategies:

- **Lookup.** A shard map stores which shard holds each key or group of keys. It offers the most control: you can place a large tenant on its own shard or move a tenant without rehashing anyone else. The cost is an extra lookup, which you cache aggressively, and a map that must itself be highly available.
- **Range.** Keys are kept in sorted ranges, and each range lives on one shard, as in [Key-Range Partitions](../key-range-partitions/). Range scans over adjacent keys stay on one shard, which suits time series and ordered identifiers. The danger is hot spots: if new keys are always increasing, every new write hits the last shard.
- **Hash.** A hash of the key decides the shard, which spreads keys evenly. Naive "hash modulo shard count" forces almost every key to move when you add a shard, so practical systems hash into a large, fixed number of virtual buckets and map buckets to shards ([Fixed Partitions](../fixed-partitions/)), or use [Consistent Hashing](../consistent-hashing/).

Real systems often combine strategies: hash keys into a few thousand buckets, then use a lookup map to assign buckets to physical shards, which gives an even spread plus the freedom to move buckets one at a time.

The participants are:

- **Shard key**: the attribute that determines placement. It should be present in most queries, have high cardinality, and spread load evenly.
- **Shard map or function**: maps keys to shards.
- **Shards**: independent databases with identical schemas.
- **Router**: the application library, proxy, or database layer that uses the map to send each query to the right shard.
- **Rebalancer**: moves data between shards as they grow, without downtime.

Sharding is about distribution, not redundancy. It is usually combined with replication, so each shard has its own primary and replicas. The [Wikipedia article on shards](https://en.wikipedia.org/wiki/Shard_(database_architecture)) and the broader topic of [database partitioning](https://en.wikipedia.org/wiki/Partition_(database)) cover the terminology.

## Structure

```mermaid
flowchart LR
    App[Invoicing API] --> Router[Shard router]
    Router -->|lookup tenant| Map[(Shard map, cached)]
    Router -->|tenants in buckets 0-1023| S1[(Shard 1)]
    Router -->|tenants in buckets 1024-2047| S2[(Shard 2)]
    Router -->|tenants in buckets 2048-4095| S3[(Shard 3)]
    Router -->|dedicated tenant| S4[(Shard 4: large tenant)]
    Report[Cross-tenant report] -.->|fan-out| S1
    Report -.-> S2
    Report -.-> S3
    Report -.-> S4
```

The API passes the tenant ID with every request. The router first checks the shard map for an explicit placement (the very large tenant has its own shard); otherwise it hashes the tenant into one of 4,096 buckets and looks up which shard owns that bucket. Single-tenant requests go to exactly one shard. The occasional cross-tenant report fans out to every shard and merges the results, which is slower and is best served from a separate [Materialized View](../materialized-view/) or analytics store.

## Example

This TypeScript router combines hash buckets with a lookup map, supports pinning tenants to dedicated shards, and refuses writes to buckets that are mid-move.

```typescript
import { createHash } from "node:crypto";

interface ShardConnection {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface ShardMap {
  version: number;
  bucketCount: number;                       // fixed forever, for example 4096
  bucketToShard: string[];                   // index = bucket, value = shard ID
  pinnedTenants: Record<string, string>;     // tenant ID -> shard ID
  movingBuckets: number[];                   // buckets being migrated right now
}

export class ShardMovingError extends Error {
  constructor(public readonly tenantId: string) {
    super(`Tenant ${tenantId} is being moved; retry shortly`);
  }
}

export class ShardRouter {
  constructor(
    private map: ShardMap,
    private readonly connections: Map<string, ShardConnection>,
  ) {}

  updateMap(next: ShardMap): void {
    if (next.version > this.map.version) this.map = next; // ignore stale map pushes
  }

  bucketFor(tenantId: string): number {
    const digest = createHash("sha256").update(tenantId).digest();
    return digest.readUInt32BE(0) % this.map.bucketCount;
  }

  shardIdFor(tenantId: string): string {
    return this.map.pinnedTenants[tenantId] ?? this.map.bucketToShard[this.bucketFor(tenantId)];
  }

  forTenant(tenantId: string, intent: "read" | "write"): ShardConnection {
    const pinned = this.map.pinnedTenants[tenantId];
    if (!pinned && intent === "write" && this.map.movingBuckets.includes(this.bucketFor(tenantId))) {
      throw new ShardMovingError(tenantId);
    }
    const shardId = pinned ?? this.map.bucketToShard[this.bucketFor(tenantId)];
    const connection = this.connections.get(shardId);
    if (!connection) throw new Error(`No connection configured for shard ${shardId}`);
    return connection;
  }

  // Cross-shard queries are explicit and visibly more expensive.
  async fanOut<T>(sql: string, params: unknown[]): Promise<T[]> {
    const shardIds = new Set([...this.map.bucketToShard, ...Object.values(this.map.pinnedTenants)]);
    const results = await Promise.all(
      [...shardIds].map((id) => this.connections.get(id)!.query<T>(sql, params)),
    );
    return results.flat();
  }
}
```

The repository layer always goes through the router, and every query includes the tenant ID even inside the shard, which guards against routing bugs leaking one tenant's data to another:

```typescript
interface Invoice { id: string; tenantId: string; customerName: string; totalCents: number; dueDate: string; status: "draft" | "sent" | "paid" }

export class InvoiceRepository {
  constructor(private readonly router: ShardRouter) {}

  async create(invoice: Invoice): Promise<void> {
    const db = this.router.forTenant(invoice.tenantId, "write");
    await db.query(
      "INSERT INTO invoices (id, tenant_id, customer_name, total_cents, due_date, status) VALUES ($1, $2, $3, $4, $5, $6)",
      [invoice.id, invoice.tenantId, invoice.customerName, invoice.totalCents, invoice.dueDate, invoice.status],
    );
  }

  async listOverdue(tenantId: string, today: string): Promise<Invoice[]> {
    const db = this.router.forTenant(tenantId, "read");
    return db.query<Invoice>(
      "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'sent' AND due_date < $2 ORDER BY due_date",
      [tenantId, today],
    );
  }

  // Platform-wide total for the operations dashboard: touches every shard.
  async totalOutstandingCents(): Promise<number> {
    const rows = await this.router.fanOut<{ total: string | null }>(
      "SELECT SUM(total_cents)::text AS total FROM invoices WHERE status = 'sent'",
      [],
    );
    return rows.reduce((sum, row) => sum + Number(row.total ?? 0), 0);
  }
}

declare const initialMap: ShardMap;
declare const connections: Map<string, ShardConnection>;

const router = new ShardRouter(initialMap, connections);
const invoices = new InvoiceRepository(router);
const overdue = await invoices.listOverdue("tenant-8812", "2026-12-11");
console.log(`${overdue.length} overdue invoices`);
```

Two choices in this design pay off later. The bucket count is fixed and large, so adding a shard means reassigning some buckets, not rehashing every tenant. And moves happen per bucket: the rebalancer marks a bucket as moving, copies its rows, flips the map entry, and clears the flag, so only tenants in that one bucket see a brief write pause.

## When to use

- One database server cannot hold the data or sustain the write load, even at the largest size you are willing to pay for.
- Most operations naturally include a key, such as a tenant, user, or account, and rarely need data from many keys at once.
- You want to limit the blast radius of failures, maintenance, and noisy tenants to a fraction of your customers.
- You must place some data in specific regions for latency or data residency, and the shard key can express that.
- Backup, restore, and upgrade times for one big database have become operational risks.

## When to not use

- A single, well-tuned database with read replicas, better indexes, or archiving of old data would still meet your needs. Sharding is hard to undo; postpone it until the numbers force it.
- Most important queries join or aggregate across all keys. You will spend your life writing fan-out queries and fighting cross-shard consistency.
- There is no good shard key: no attribute appears in most queries and spreads load evenly.
- You need multi-entity transactions across arbitrary keys with strong consistency. Distributed transactions across shards are slow and complex.
- A managed distributed database that partitions automatically is available to you. Let it handle placement and rebalancing.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Storage and write throughput scale out with the number of shards | Cross-shard queries, joins, and transactions become slow or unavailable |
| A failure or maintenance event affects only one shard's keys | A poorly chosen shard key causes hot shards and is very costly to change |
| Smaller databases back up, restore, and upgrade faster | Rebalancing data online is complex and risky |
| Noisy tenants can be isolated on dedicated shards | Unique constraints and sequences must be global or redesigned |
| Data can be placed near users or within required jurisdictions | More databases to monitor, patch, secure, and pay for |

The central tension is between independence and cohesion. The more each shard can serve requests on its own, the better sharding scales and contains failures. The more your queries and invariants span shards, the more you pay in fan-out latency, distributed coordination, and operational complexity. The shard key is where you resolve this: choose it so that the operations you care about most, and the transactions that must be atomic, all stay within a single shard. Expect the work that does not fit, such as analytics and global search, to move to separate, derived stores.

## Implementation notes

- **Choose the key from your access patterns.** Write down your ten most important queries and transactions; the shard key must appear in nearly all of them.
- **Plan for skew.** Monitor size and load per key, and keep a way to give a whale tenant its own shard, as the pinned-tenant map does.
- **Avoid monotonically increasing keys with range sharding.** Timestamps and auto-incrementing IDs send every insert to the last shard. Hash them, or prefix them with a better-distributed value.
- **Generate globally unique IDs.** Use UUIDs or a scheme that embeds the shard or bucket, rather than per-shard sequences that collide.
- **Keep shared reference data small and replicated.** Country codes and tax rates can be copied to every shard; do not join across shards for them.
- **Cache the shard map, version it, and handle staleness.** A router with an old map must get a clear "wrong shard" or "moving" signal, not silently write to the old location.
- **Rehearse rebalancing.** Moving a bucket involves copying, catching up with changes, a brief write freeze, and a map switch. Automate it and practice it before you need it.
- **Test routing with property-based tests.** Generate many keys and assert that every key maps to exactly one shard, before and after a simulated rebalance.

## Known uses

- Vitess, originally built at YouTube, shards MySQL behind a routing proxy.
- Citus extends PostgreSQL with distributed tables sharded by a distribution column.
- MongoDB sharded clusters split collections by a shard key into chunks that are balanced across shards.
- Azure SQL Database offers elastic database tools with a shard map manager and data-dependent routing.
- Amazon DynamoDB and Azure Cosmos DB partition data automatically by a partition key that the application chooses.
- Google Bigtable and Apache HBase split tables into key ranges called tablets and regions.

## Related patterns

- [Fixed Partitions](../fixed-partitions/): a fixed number of logical partitions mapped to nodes, the technique behind the example's buckets.
- [Key-Range Partitions](../key-range-partitions/): the range strategy, with its strengths for scans and risks of hot spots.
- [Consistent Hashing](../consistent-hashing/): a hash strategy that moves few keys when nodes are added or removed.
- [Index Table](../index-table/): provides lookups by attributes other than the shard key, without fanning out to every shard.
- [Deployment Stamps](../deployment-stamps/): replicates the whole application stack per group of tenants; sharding splits only the data tier.
- [Shuffle Sharding](../shuffle-sharding/): assigns each customer a random combination of resources to contain failures; despite the name, it is about isolation, not data placement.
- [Materialized View](../materialized-view/): serves cross-shard queries from a precomputed, query-shaped copy.
- [Geode](../geode/): deploys full backends in many regions; it often relies on data sharded or replicated by geography.

## References and further reading

- Microsoft, "Sharding pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
- Microsoft, "Data partitioning guidance", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/data-partitioning>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 6, "Partitioning". <https://dataintensive.net/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. See "Fixed Partitions" and "Key-Range Partitions". <https://martinfowler.com/articles/patterns-of-distributed-systems/>
- David Karger, Eric Lehman, Tom Leighton, Rina Panigrahy, Matthew Levine, and Daniel Lewin, "Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web", *Proceedings of the 29th Annual ACM Symposium on Theory of Computing*, ACM, 1997. <https://doi.org/10.1145/258533.258660>
- Giuseppe DeCandia et al., "Dynamo: Amazon's Highly Available Key-value Store", *Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP)*, 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Fay Chang et al., "Bigtable: A Distributed Storage System for Structured Data", *7th USENIX Symposium on Operating Systems Design and Implementation (OSDI)*, 2006. <https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- Microsoft, "Scaling out with Azure SQL Database", Azure SQL documentation. <https://learn.microsoft.com/en-us/azure/azure-sql/database/elastic-scale-introduction>
- Wikipedia, "Shard (database architecture)". <https://en.wikipedia.org/wiki/Shard_(database_architecture)>
