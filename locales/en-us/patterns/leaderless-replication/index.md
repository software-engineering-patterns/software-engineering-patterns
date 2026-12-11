---
title: Leaderless Replication
slug: leaderless-replication
category: distributed-systems
kind: pattern
summary: Let clients write to and read from several replicas directly, with no leader, and use overlapping quorums plus repair to keep copies converging.
aliases:
  - Dynamo-Style Replication
  - Quorum Replication
tags:
  - replication
  - databases
  - high-availability
  - eventual-consistency
  - quorum
related:
  - quorum
  - version-vector
  - gossip-dissemination
  - consistent-hashing
  - primary-replica-replication
  - multi-leader-replication
  - conflict-free-replicated-data-type
  - heartbeat
---

# Leaderless Replication

## Summary

In leaderless replication every replica accepts reads and writes. A client, or a coordinator node acting for it, sends each write to all N replicas of a key and waits for W of them to acknowledge; it sends each read to the replicas and waits for R answers. When W + R > N, every read overlaps with the latest successful write, and background repair brings lagging replicas up to date.

## Also known as

Dynamo-style replication, after Amazon's 2007 Dynamo paper, and quorum replication.

## Intent

Stay available for reads and writes when individual nodes are down or slow, without a leader whose failure needs detection and failover, and let each operation choose how much consistency it pays for.

## Problem

An online retailer keeps every customer's shopping cart in a replicated store. Carts are written constantly, and a cart that cannot accept "add to cart" during a sale loses real money. With [Primary-Replica Replication](../primary-replica-replication/), every cart write goes through one primary per partition. When that primary's host dies, writes to its carts fail until failure detection notices (several seconds) and a replica is promoted. During a peak, a few seconds of failed writes on thousands of carts is a lot of abandoned checkouts. And a primary that is only slow, because of a long garbage collection pause or a noisy neighbor, is worse than one that is dead: it is not slow enough to trigger failover, yet slow enough to hurt every request.

What the retailer wants is a store where no single node matters, where a write succeeds as long as enough replicas are reachable, and where one slow replica simply gets outvoted.

## Context and forces

- **Availability over strict consistency.** The business prefers accepting a write that might need reconciling to rejecting it.
- **Failure detection is slow and error-prone.** Leader failover hinges on timeouts that are either too eager (false failovers) or too lazy (long outages).
- **Tail latency.** Waiting for the fastest W of N replicas hides one slow node; waiting for one specific leader exposes you to its worst moments.
- **Concurrent writes.** With no single orderer, two clients can write the same key concurrently, and the system must notice and reconcile.
- **Stale replicas.** A node that was down missed writes, and must catch up without blocking reads.
- **Tunable needs.** Some operations want fast and loose; others want stronger guarantees. One fixed level rarely suits them all.

## Solution

Assign each key to N replicas, typically by [Consistent Hashing](../consistent-hashing/) around a ring. Any node can coordinate a request. For a write, the coordinator sends the new value, tagged with version metadata, to all N replicas and reports success once W acknowledge. For a read, it asks the replicas and returns once R have answered, choosing the newest version among them. When W + R > N, the set of nodes that acknowledged the last write and the set that answered the read must share at least one node, which is the core [quorum](https://en.wikipedia.org/wiki/Quorum_(distributed_computing)) argument. A common choice is N = 3, W = 2, R = 2.

Three mechanisms keep replicas converging:

- **Read repair.** When a read sees that some replicas returned an older version, the coordinator writes the newest version back to them.
- **Anti-entropy.** A background process compares replicas, often with [Merkle trees](https://en.wikipedia.org/wiki/Merkle_tree) so that only differing ranges are exchanged, and copies missing data.
- **Hinted handoff.** When a target replica is down, another node accepts the write on its behalf with a "hint" and forwards it when the target returns. Combined with a "sloppy quorum" (counting those stand-in nodes toward W), this keeps writes available during failures, at the cost of the W + R > N overlap guarantee.

Concurrent writes are detected with per-key causal metadata, usually a [Version Vector](../version-vector/). When two versions are concurrent, the store either keeps both as siblings for the client to merge, or picks one by timestamp (last writer wins), or merges them automatically using a [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/).

The participants are:

- **Replicas**: N nodes responsible for each key; all accept reads and writes.
- **Coordinator**: the node or client library that fans a request out and counts responses.
- **Quorum parameters**: N, W, and R, possibly chosen per request.
- **Version metadata**: version vectors or timestamps attached to each value.
- **Repair processes**: read repair, anti-entropy, and hinted handoff.
- **Membership**: which nodes exist and are alive, often spread by [Gossip Dissemination](../gossip-dissemination/) and [Heartbeat](../heartbeat/).

## Structure

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant A as Replica A
    participant B as Replica B
    participant D as Replica C
    C->>A: write cart v7
    C->>B: write cart v7
    C-xD: write cart v7 (node down)
    A-->>C: ack
    B-->>C: ack
    Note over C: W=2 reached, success
    C->>B: read cart
    C->>D: read cart
    B-->>C: v7
    D-->>C: v6 (stale)
    Note over C: R=2 reached, return v7
    C->>D: read repair: v7
```

With N = 3 and W = 2, the write succeeds while replica C is down. Later, C is back but stale. A read with R = 2 happens to reach B and C. Because the write quorum and read quorum overlap (B), the coordinator sees v7, returns it, and repairs C in passing.

## Example

This TypeScript coordinator implements quorum writes and reads with read repair. Each value carries a version vector so concurrent writes become siblings instead of silently overwriting each other. Network calls go through a small `ReplicaClient` interface.

```typescript
type VersionVector = Record<string, number>;

interface Versioned<T> { value: T; vector: VersionVector }

interface ReplicaClient {
  readonly nodeId: string;
  put<T>(key: string, item: Versioned<T>, signal: AbortSignal): Promise<void>;
  get<T>(key: string, signal: AbortSignal): Promise<Versioned<T>[]>; // siblings, possibly empty
}

export class QuorumNotReachedError extends Error {
  constructor(op: string, needed: number, got: number) {
    super(`${op} quorum not reached: needed ${needed}, got ${got}`);
  }
}

function dominates(a: VersionVector, b: VersionVector): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let strictlyGreater = false;
  for (const k of keys) {
    if ((a[k] ?? 0) < (b[k] ?? 0)) return false;
    if ((a[k] ?? 0) > (b[k] ?? 0)) strictlyGreater = true;
  }
  return strictlyGreater;
}

function sameVector(a: VersionVector, b: VersionVector): boolean {
  return !dominates(a, b) && !dominates(b, a) &&
    Object.keys({ ...a, ...b }).every((k) => (a[k] ?? 0) === (b[k] ?? 0));
}

/** Keep only versions not dominated by another; concurrent versions survive as siblings. */
function reconcile<T>(versions: Versioned<T>[]): Versioned<T>[] {
  const survivors: Versioned<T>[] = [];
  for (const v of versions) {
    if (versions.some((o) => dominates(o.vector, v.vector))) continue;
    if (survivors.some((s) => sameVector(s.vector, v.vector))) continue;
    survivors.push(v);
  }
  return survivors;
}

/** Resolves once `needed` promises fulfill; rejects with the failure count once that becomes impossible. */
function firstN<T>(promises: Promise<T>[], needed: number): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const results: T[] = [];
    let failures = 0;
    for (const p of promises) {
      p.then(
        (r) => { results.push(r); if (results.length === needed) resolve([...results]); },
        () => { failures++; if (promises.length - failures < needed) reject(failures); },
      );
    }
  });
}

export class QuorumCoordinator {
  constructor(
    private readonly preferenceList: (key: string) => ReplicaClient[], // N replicas for this key
    private readonly w: number,
    private readonly r: number,
    private readonly timeoutMs = 500,
  ) {}

  async write<T>(key: string, item: Versioned<T>): Promise<void> {
    const replicas = this.preferenceList(key);
    const signal = AbortSignal.timeout(this.timeoutMs);
    await firstN(replicas.map((rep) => rep.put(key, item, signal)), this.w).catch((failures: number) => {
      throw new QuorumNotReachedError("write", this.w, replicas.length - failures);
    });
  }

  async read<T>(key: string): Promise<Versioned<T>[]> {
    const replicas = this.preferenceList(key);
    const signal = AbortSignal.timeout(this.timeoutMs);
    const responses = await firstN(
      replicas.map(async (rep) => ({ rep, versions: await rep.get<T>(key, signal) })),
      this.r,
    ).catch((failures: number) => {
      throw new QuorumNotReachedError("read", this.r, replicas.length - failures);
    });

    const latest = reconcile(responses.flatMap((resp) => resp.versions));

    // Read repair: push the reconciled versions to any responder that lacked one of them.
    for (const { rep, versions } of responses) {
      const missing = latest.filter((l) => !versions.some((v) => sameVector(v.vector, l.vector)));
      for (const m of missing) void rep.put(key, m, AbortSignal.timeout(this.timeoutMs)).catch(() => {});
    }
    return latest;
  }
}
```

Using it for shopping carts, where siblings are merged by taking the union of items, the same strategy the Dynamo paper describes for Amazon's cart:

```typescript
interface Cart { items: Record<string, number> } // sku -> quantity

declare const ring: { replicasFor(key: string): ReplicaClient[] };
const carts = new QuorumCoordinator((key) => ring.replicasFor(key), 2, 2);

function mergeCarts(siblings: Versioned<Cart>[], writer: string): Versioned<Cart> {
  const items: Record<string, number> = {};
  const vector: VersionVector = {};
  for (const s of siblings) {
    for (const [sku, qty] of Object.entries(s.value.items)) items[sku] = Math.max(items[sku] ?? 0, qty);
    for (const [node, n] of Object.entries(s.vector)) vector[node] = Math.max(vector[node] ?? 0, n);
  }
  vector[writer] = (vector[writer] ?? 0) + 1;
  return { value: { items }, vector };
}

async function addToCart(customerId: string, sku: string, qty: number, writer: string) {
  const key = `cart:${customerId}`;
  const siblings = await carts.read<Cart>(key);
  const merged = mergeCarts(siblings.length ? siblings : [{ value: { items: {} }, vector: {} }], writer);
  merged.value.items[sku] = (merged.value.items[sku] ?? 0) + qty;
  await carts.write(key, merged);
}
```

The union merge has a known flaw that the Dynamo authors accepted: an item removed on one side and kept on the other can reappear. For a cart, that is a better failure than losing an added item. If removals matter, use an observed-remove set from the [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/) family.

## When to use

- High write availability matters more than reading the very latest value, as in carts, session stores, sensor data, and activity feeds.
- You want to tolerate node failures and slow nodes with no failover step at all.
- Tail latency matters, and answering from the fastest W or R replicas helps.
- You need to tune consistency per operation, for example W = 1 for telemetry and W = N for configuration.
- Your values have merge semantics, or last writer wins is genuinely acceptable for them.

## When to not use

- You need [linearizability](https://en.wikipedia.org/wiki/Linearizability), uniqueness constraints, or transactions across keys. Even with strict quorums, edge cases (concurrent writes, partially failed writes, sloppy quorums) break those guarantees. Use consensus or a single leader.
- Your team cannot handle siblings and merges in application code, and last writer wins would lose important writes.
- The data fits comfortably on one primary with replicas and failover times are acceptable; [Primary-Replica Replication](../primary-replica-replication/) is simpler.
- Read-modify-write sequences, such as balance updates, must be atomic. Quorums give no isolation between concurrent clients.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No leader, no failover, no election | Weaker consistency; stale reads possible even with quorums in edge cases |
| Writes stay available while up to N - W replicas are down | Concurrent writes produce conflicts the application must resolve |
| Slow replicas are outvoted, improving tail latency | Every request fans out to N nodes, multiplying network traffic |
| Consistency tunable per request via W and R | Repair processes (read repair, anti-entropy, hints) add operational load |
| Scales horizontally with consistent hashing | Reasoning about correctness is harder than with one ordered log |

The central tension is that the same freedom that removes the leader also removes the single order of writes. A leader gives you one history for free; without it you get several partial histories that must be merged. Quorum overlap narrows the gap, so most reads see the latest write, but it does not give you transactions or linearizability. Leaderless replication pays off when your data can be merged sensibly and your business values "always writable" over "always current".

## Implementation notes

- **W + R > N is necessary, not sufficient.** Sloppy quorums, writes that succeed on fewer than W nodes but are not rolled back, and concurrent writes can still produce stale or surprising reads.
- **Do not use wall-clock last writer wins unless losing writes is acceptable.** Clock skew silently discards concurrent updates. Cassandra uses per-cell timestamps; know what that implies for your data.
- **Deletes need tombstones**, kept long enough that every replica sees them; otherwise anti-entropy resurrects deleted data.
- **Bound version vectors.** Use vectors keyed by replica (not by client) or the vectors grow without limit.
- **Watch repair.** Monitor hinted handoff backlogs and anti-entropy progress; a replica that never repairs drifts further away.
- **Test with fault injection.** Kill nodes during writes, partition the network, and check that reads converge.

## Known uses

- Amazon's internal Dynamo key-value store, described in the 2007 SOSP paper.
- Apache Cassandra, with tunable consistency levels such as ONE, QUORUM, and ALL.
- Riak, which kept siblings and offered CRDT data types.
- ScyllaDB, which follows Cassandra's replication model.
- Project Voldemort, LinkedIn's Dynamo-inspired store.

## Related patterns

- [Quorum](../quorum/): the majority and overlap rules that underpin W and R.
- [Version Vector](../version-vector/): detects concurrent writes to the same key.
- [Consistent Hashing](../consistent-hashing/): assigns each key to its N replicas.
- [Gossip Dissemination](../gossip-dissemination/): spreads membership and failure information without a central coordinator.
- [Heartbeat](../heartbeat/): tells nodes which peers are alive for hinted handoff decisions.
- [Primary-Replica Replication](../primary-replica-replication/): one leader orders writes; simpler and stronger, less available.
- [Multi-Leader Replication](../multi-leader-replication/): a few leaders accept writes and reconcile; similar conflict handling, different topology.
- [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/): values that merge siblings automatically and correctly.

## References and further reading

- Giuseppe DeCandia, Deniz Hastorun, Madan Jampani, Gunavardhan Kakulapati, Avinash Lakshman, Alex Pilchin, Swaminathan Sivasubramanian, Peter Vosshall, and Werner Vogels, "Dynamo: Amazon's Highly Available Key-value Store", Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP), 2007. <https://doi.org/10.1145/1294261.1294281>
- Werner Vogels, "Amazon's Dynamo", All Things Distributed, 2007. <https://www.allthingsdistributed.com/2007/10/amazons_dynamo.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 5, "Replication", section "Leaderless Replication". <https://dataintensive.net/>
- Avinash Lakshman and Prashant Malik, "Cassandra: A Decentralized Structured Storage System", ACM SIGOPS Operating Systems Review 44(2), 2010. <https://doi.org/10.1145/1773912.1773922>
- Apache Cassandra, "Dynamo", Cassandra architecture documentation. <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; the "Quorum" pattern is online at martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/quorum.html>
- Peter Bailis and Ali Ghodsi, "Eventual Consistency Today: Limitations, Extensions, and Beyond", ACM Queue 11(3), 2013.
- Wikipedia, "Dynamo (storage system)". <https://en.wikipedia.org/wiki/Dynamo_(storage_system)>
- Wikipedia, "Eventual consistency". <https://en.wikipedia.org/wiki/Eventual_consistency>
