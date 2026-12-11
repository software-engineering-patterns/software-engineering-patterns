---
title: Fixed Partitions
slug: fixed-partitions
category: distributed-systems
kind: pattern
summary: Split the key space into a fixed, generous number of partitions up front, map keys to partitions by hash, and move whole partitions between nodes as the cluster changes.
aliases:
  - Virtual Partitions
  - Virtual Buckets
  - Pre-Split Hash Partitioning
tags:
  - partitioning
  - sharding
  - scalability
  - distributed-systems
related:
  - key-range-partitions
  - consistent-hashing
  - leader-and-followers
  - gossip-dissemination
  - heartbeat
  - primary-replica-replication
  - replicated-log
---

# Fixed Partitions

## Summary

Fixed Partitions divides the data into many more logical partitions than you have nodes, and fixes that number for the life of the cluster. A key always hashes to the same partition, so the key-to-partition mapping never changes. When nodes join or leave, the cluster moves whole partitions between nodes and updates a small partition table, instead of rehashing and reshuffling individual keys.

## Also known as

Virtual partitions, virtual buckets (Couchbase calls them vBuckets), slots (Redis Cluster's 16,384 hash slots), or pre-split hash partitioning.

## Intent

Keep the mapping from a key to its partition stable forever, so that scaling the cluster only changes which node owns each partition, and so that the data that has to move during rebalancing is bounded, predictable, and moved in large, manageable units.

## Problem

Suppose you run an order store across three nodes and pick the node with the obvious formula: hash the order ID, then take the result modulo the number of nodes. It works on day one. Then Black Friday approaches, you add a fourth node, and the formula changes from `hash % 3` to `hash % 4`. Roughly three quarters of all keys now map to a different node. Every node starts streaming most of its data to every other node, caches go cold, and for the hours the migration takes, the cluster cannot say with certainty where any given order lives.

The root cause is that the node count sits inside the key-placement formula. Any change in cluster size changes the answer for most keys. You want a placement scheme where adding one node out of four moves about a quarter of the data, all of it to the new node, and where "which node holds order 81723?" is answered by a lookup in a small table that changes atomically.

## Context and forces

- **Clusters change size.** Nodes are added for capacity, removed for cost, and lost to failures. Placement must survive all three.
- **Data movement is expensive.** Copying data consumes network, disk, and CPU, and it competes with live traffic. You want to move as little as possible, and in units you can track.
- **Routing must be cheap.** Every request needs to find the right node. A tiny, cacheable table is cheaper than a per-key directory.
- **Load must stay even.** Partitions should spread evenly across nodes, even when nodes differ in number over time.
- **Some metadata must be agreed on.** Every client and node needs the same view of who owns what, or requests go to the wrong place.
- **The partition count is hard to change later.** Picking it too low caps your growth; picking it absurdly high wastes per-partition overhead.

## Solution

Choose a partition count up front that is much larger than the number of nodes you expect, for example 271, 1,024, or 16,384, and never change it. Map a key to a partition with a stable [hash function](https://en.wikipedia.org/wiki/Hash_function): `partition = hash(key) % partitionCount`. Because `partitionCount` is constant, a key's partition is constant too.

Separately, keep a **partition table** that assigns each partition to a node. That table is the only thing that changes when the cluster changes. When a node joins, the cluster picks some partitions from the busiest nodes, copies them to the new node, and then flips ownership in the table. When a node dies, its partitions are reassigned to the survivors (usually to the nodes that already hold replicas of them).

The participants are:

- **Partition function**: a deterministic hash from key to partition ID. It must be identical across languages and versions of the client, so pick a well-specified hash, not a runtime's built-in one.
- **Partition table**: maps each partition ID to its owner (and, with replication, its followers). It carries a version number so stale copies can be detected.
- **Coordinator**: the component that computes assignments and publishes new table versions. In many systems this is a small, strongly consistent cluster (Joshi calls it a Consistent Core) or an elected leader.
- **Storage nodes**: hold the data for the partitions they own and reject requests for partitions they do not own.
- **Clients or routers**: cache the partition table and route each request directly to the owner, refreshing the table when a node says "not mine".

This is [partitioning](https://en.wikipedia.org/wiki/Partition_(database)), often called [sharding](https://en.wikipedia.org/wiki/Shard_(database_architecture)), with one extra layer of indirection. The layer costs a table lookup and buys you stable key placement.

## Structure

```mermaid
flowchart LR
    Client["Client or router"] -->|"hash(key) % 1024"| PID["Partition ID"]
    PID -->|"lookup"| Table["Partition table v42"]
    Table -->|"partition 17 owned by node B"| NodeB["Node B"]
    Coordinator["Coordinator"] -->|"publishes new versions"| Table
    Coordinator -->|"move partition 17 to node D"| NodeB
    NodeB -->|"copy partition data"| NodeD["Node D"]
```

The client never asks the coordinator where a key lives on the request path. It hashes the key, looks up the partition in its cached table, and sends the request to that node. The coordinator only gets involved when membership changes: it decides which partitions move, orchestrates the copy, and publishes a new table version. A node that receives a request for a partition it no longer owns replies with an error that carries its newer table version, and the client refreshes and retries.

## Example

The partition function uses FNV-1a, a simple hash that is easy to reproduce identically in any language. The rebalancer keeps every partition where it is unless its owner is gone or over its fair share, which keeps movement to the minimum.

```typescript
export type NodeId = string;

export const PARTITION_COUNT = 1024;

export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(input)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0; // unsigned 32-bit
}

export function partitionFor(key: string, partitionCount = PARTITION_COUNT): number {
  return fnv1a32(key) % partitionCount;
}

export interface PartitionTable {
  readonly version: number;
  readonly owners: readonly NodeId[]; // index is the partition ID
}

export interface PartitionMove {
  partition: number;
  from: NodeId | undefined;
  to: NodeId;
}

function quotas(nodes: readonly NodeId[], partitionCount: number): Map<NodeId, number> {
  const sorted = [...nodes].sort();
  const base = Math.floor(partitionCount / sorted.length);
  const remainder = partitionCount % sorted.length;
  return new Map(sorted.map((node, i) => [node, base + (i < remainder ? 1 : 0)]));
}

export function rebalance(
  current: PartitionTable | undefined,
  nodes: readonly NodeId[],
  partitionCount = PARTITION_COUNT,
): { table: PartitionTable; moves: PartitionMove[] } {
  if (nodes.length === 0) throw new Error("cannot assign partitions to an empty cluster");
  const quota = quotas(nodes, partitionCount);
  const counts = new Map<NodeId, number>(nodes.map((n) => [n, 0]));
  const owners: (NodeId | undefined)[] = new Array(partitionCount).fill(undefined);
  const orphans: number[] = [];

  // Pass 1: keep partitions on live owners that are within their quota.
  for (let p = 0; p < partitionCount; p++) {
    const owner = current?.owners[p];
    if (owner !== undefined && quota.has(owner) && counts.get(owner)! < quota.get(owner)!) {
      owners[p] = owner;
      counts.set(owner, counts.get(owner)! + 1);
    } else {
      orphans.push(p);
    }
  }

  // Pass 2: hand orphaned or excess partitions to nodes below quota.
  const moves: PartitionMove[] = [];
  const underloaded = [...quota.keys()];
  for (const p of orphans) {
    const target = underloaded.find((n) => counts.get(n)! < quota.get(n)!)!;
    owners[p] = target;
    counts.set(target, counts.get(target)! + 1);
    moves.push({ partition: p, from: current?.owners[p], to: target });
  }

  return {
    table: { version: (current?.version ?? 0) + 1, owners: owners as NodeId[] },
    moves,
  };
}
```

The router caches a table and refreshes it when a node reports a newer version.

```typescript
export class WrongOwnerError extends Error {
  constructor(public readonly partition: number, public readonly latestVersion: number) {
    super(`partition ${partition} has moved; table version ${latestVersion}`);
  }
}

interface NodeClient {
  get(node: NodeId, partition: number, key: string): Promise<string | undefined>;
}

export class PartitionRouter {
  constructor(
    private table: PartitionTable,
    private readonly fetchTable: () => Promise<PartitionTable>,
    private readonly nodes: NodeClient,
  ) {}

  async get(key: string): Promise<string | undefined> {
    const partition = partitionFor(key);
    for (let attempt = 0; attempt < 3; attempt++) {
      const owner = this.table.owners[partition];
      try {
        return await this.nodes.get(owner, partition, key);
      } catch (error) {
        if (!(error instanceof WrongOwnerError)) throw error;
        if (error.latestVersion > this.table.version) this.table = await this.fetchTable();
      }
    }
    throw new Error(`could not reach the owner of partition ${partition}`);
  }
}

// Growing an order store from three nodes to four.
const { table: v1 } = rebalance(undefined, ["orders-a", "orders-b", "orders-c"]);
const { table: v2, moves } = rebalance(v1, ["orders-a", "orders-b", "orders-c", "orders-d"]);

console.log(partitionFor("order-81723"));                  // stable forever
console.log(moves.length);                                 // 256 of 1024 partitions move
console.log(moves.every((m) => m.to === "orders-d"));      // true: only the new node receives data
console.log(v2.version);                                   // 2
```

Compare that with modulo-by-node-count placement, where going from three nodes to four would have moved about 768 partitions' worth of keys, and in every direction at once. Here exactly a quarter of the data moves, and all of it moves to the node that has capacity.

The data copy itself is infrastructure, not shown here. A typical sequence is: the new owner starts following the partition's log as a replica, catches up, the coordinator publishes the table version that makes it the owner, and the old owner then deletes its copy once in-flight requests drain.

## When to use

- You partition by hash because access is by exact key (orders by ID, sessions by token, carts by user) and you rarely need range scans.
- The cluster grows and shrinks over time, and you want rebalancing to move a predictable, bounded amount of data.
- You can estimate the maximum cluster size, so you can choose a partition count with headroom (a common rule is at least ten partitions per node at the largest size you foresee).
- You already have, or can run, a strongly consistent place to store the partition table.
- You want operational units: moving, replicating, backing up, or throttling "partition 17" is easier to reason about than moving a fuzzy set of keys.

## When to not use

- Your workload depends on range queries over ordered keys (time series, alphabetical listings, scans by prefix). Hashing scatters neighbors across partitions; use [Key-Range Partitions](../key-range-partitions/) instead.
- You cannot predict growth at all and the data per partition might eventually become too large to move. Key-range partitioning can split partitions dynamically; fixed partitions cannot without a disruptive repartition.
- The dataset is small enough for a single node or a single primary with replicas. Partitioning adds routing and operational cost you do not need.
- You have no reliable place to agree on the partition table. Without agreement, two nodes may both believe they own a partition.
- You need peer-to-peer placement without any central table. [Consistent Hashing](../consistent-hashing/) lets every node compute placement from membership alone.

## Trade-offs

| Pros | Cons |
| --- | --- |
| A key's partition never changes, so routing logic is trivial and stable | The partition count is fixed; changing it means a full repartition |
| Rebalancing moves whole partitions, so only the data that must move does | Too few partitions limit growth; too many add per-partition memory, file, and replication overhead |
| Partitions are natural units for replication, backup, and throttling | Needs a strongly consistent partition table and someone to manage it |
| Even spread across nodes is easy to compute and verify | Hashing destroys key order, so range scans hit every partition |
| Clients can route directly to owners with a small cached table | A hot key still lands on one partition; more partitions do not spread it |

The central tension is the choice of partition count. A larger count gives you finer-grained balancing and room to grow, but each partition carries fixed costs: open files, replication streams, metadata entries, and leader elections if each partition is a replicated group. A smaller count is cheap to run but caps the number of nodes that can usefully participate and makes each move larger. Pick the count from your largest foreseeable cluster, multiply for headroom, and accept that the choice is close to permanent.

## Implementation notes

- **Pick a portable hash.** Language runtimes often randomize or change their built-in string hash between versions. Use a published algorithm (FNV-1a, MurmurHash3, CRC32, xxHash) and test that every client produces the same partition for a fixed list of keys.
- **Hash the right part of the key.** If related records must live together (an order and its line items), hash only the shared prefix, such as the customer ID. Redis Cluster's hash tags are an example of this idea.
- **Version the table.** Nodes should reject requests for partitions they do not own and include the latest table version they know. Clients that see a newer version refresh. This avoids a separate push channel for the table.
- **Move partitions in stages.** Copy, catch up, switch ownership, then delete. Never delete the source until the new table version is committed and the new owner has confirmed it is serving.
- **Throttle migrations.** Limit how many partitions move at once so that rebalancing does not starve live traffic.
- **Combine with replication.** Each partition usually has a leader and followers ([Leader and Followers](../leader-and-followers/)). When a node fails, promote existing followers rather than copying data from scratch.
- **Spread membership changes with care.** In clusters without a central coordinator, the partition table can be disseminated with [Gossip Dissemination](../gossip-dissemination/), but you then need a way to settle conflicting versions.

## Known uses

- Apache Kafka fixes the number of partitions per topic at creation time and maps record keys to partitions by hash; increasing it later changes the mapping for keyed records, which is why the count is chosen carefully.
- Hazelcast distributes data across 271 partitions by default and migrates whole partitions when members join or leave.
- Couchbase Server maps keys to 1,024 vBuckets and moves vBuckets between nodes during rebalance.
- Redis Cluster divides the key space into 16,384 hash slots and migrates slots between nodes.
- Riak uses a fixed-size ring of partitions (virtual nodes) chosen at cluster creation.
- Amazon's Dynamo paper describes a variant with Q equal-sized partitions as the strategy with the best balancing and bootstrap properties.

## Related patterns

- [Key-Range Partitions](../key-range-partitions/): the alternative when you need ordered scans; partitions split and merge by key range instead of being fixed up front.
- [Consistent Hashing](../consistent-hashing/): places keys by hashing onto a ring of nodes so placement can be computed without a central table; fixed partitions trades that for an explicit, controllable table.
- [Leader and Followers](../leader-and-followers/): each partition is commonly replicated with a leader and followers.
- [Primary-Replica Replication](../primary-replica-replication/): the replication model most fixed-partition stores use per partition.
- [Replicated Log](../replicated-log/): the coordinator that owns the partition table is often a small cluster replicating a log.
- [Heartbeat](../heartbeat/): how the coordinator learns that a node has died and its partitions need new owners.
- [Gossip Dissemination](../gossip-dissemination/): a way to spread membership and partition-table updates without a central server.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, "Fixed Partitions", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/fixed-partitions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 6, "Partitioning". <https://dataintensive.net/>
- Giuseppe DeCandia et al., "Dynamo: Amazon's Highly Available Key-value Store", SOSP 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Hazelcast documentation, "Data Partitioning". <https://docs.hazelcast.com/hazelcast/latest/architecture/data-partitioning>
- Apache Kafka documentation. <https://kafka.apache.org/documentation/>
- Wikipedia, "Shard (database architecture)". <https://en.wikipedia.org/wiki/Shard_(database_architecture)>
- Wikipedia, "Partition (database)". <https://en.wikipedia.org/wiki/Partition_(database)>
