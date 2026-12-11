---
title: Follower Reads
slug: follower-reads
category: distributed-systems
kind: pattern
summary: Serve read requests from follower replicas instead of the leader to spread load and cut latency, while controlling how stale the answers may be.
aliases:
  - Replica reads
  - Read from followers
tags:
  - distributed-systems
  - replication
  - consistency
  - latency
related:
  - leader-and-followers
  - primary-replica-replication
  - high-water-mark
  - versioned-value
  - hybrid-logical-clock
  - lease
  - command-query-responsibility-segregation
  - quorum
---

# Follower Reads

## Summary

Follower reads let clients read from follower replicas rather than always going to the leader. Followers already hold copies of the data, so using them for reads spreads load across the cluster and lets clients in distant regions read from a nearby copy. The price is that a follower can lag behind the leader, so the pattern always comes with a rule about how stale a read may be, and often with a mechanism that lets a client read its own writes.

## Also known as

Replica reads, read from followers, read from secondaries. MongoDB exposes it as read preference; CockroachDB calls it follower reads.

## Intent

Use the read capacity and geographic spread of follower replicas, while giving each client a consistency guarantee it can rely on, such as bounded staleness or read-your-writes.

## Problem

A product catalog runs on a cluster that uses [Leader and Followers](../leader-and-followers/) replication: one leader in Virginia and followers in Frankfurt and Singapore. Every read and write goes to the leader, because the leader always has the latest data.

Two things hurt. First, the leader is saturated. The catalog serves about a hundred reads for every write, and all of them hit one node while the followers sit nearly idle, holding the same data. Second, shoppers in Singapore wait more than 200 milliseconds for every product lookup, because each one crosses the Pacific to Virginia and back, even though a complete copy of the catalog sits in the same region as the shopper.

Sending reads to the nearest follower fixes both problems and introduces a third. A merchant in Singapore updates a price, the write goes to the leader, the page reloads from the Singapore follower before replication has caught up, and the merchant sees the old price. They update it again, assuming the first attempt failed. Now two price changes are in the log. Nobody lost data, but the system violated a guarantee users take for granted: that you can see what you just wrote.

## Context and forces

- **Reads usually outnumber writes**, often by one or two orders of magnitude, so the leader becomes a read bottleneck long before it is a write bottleneck.
- **Latency follows distance.** A replica in the client's region answers far faster than a leader on another continent.
- **Replication is asynchronous or lags.** Even with synchronous quorum replication, some followers trail the leader, sometimes by seconds under load or during a network hiccup.
- **Different reads need different guarantees.** A product listing can be a few seconds old. A user's own settings page must reflect their last save. An account balance used to authorize a payment must be current.
- **Monotonic behavior matters.** A client switching between followers can see data appear and then vanish if one follower is behind another.
- **Failover must still work.** A follower that serves reads must also know when it has fallen too far behind or lost contact with the leader.

## Solution

Let followers answer read requests, and attach a consistency requirement to every read so a follower can decide whether it is allowed to answer.

The participants are:

- **Leader**: accepts all writes, assigns each a position in the log (an index or timestamp), and replicates to followers.
- **Followers**: apply the log in order and track how far they have applied, their applied index, and how recently they heard from the leader.
- **Read router**: on the client side or in a proxy, picks a replica for each read, typically the nearest healthy follower.
- **Consistency token**: what the client knows about its own history, usually the log index or [Versioned Value](../versioned-value/) of its last write.
- **Staleness rule**: decides whether a follower may serve a read. Common rules are:
  - **Any follower (eventual consistency).** Answer immediately. Fine for listings, recommendations, and analytics.
  - **Bounded staleness.** Answer only if the follower is known to be no more than a configured interval behind the leader, using heartbeats or clock-based timestamps.
  - **Read-your-writes.** Answer only if the follower's applied index is at least the client's token; otherwise wait briefly or redirect to the leader.
  - **[Linearizable](https://en.wikipedia.org/wiki/Linearizability).** Go to the leader, or have the follower confirm the leader's current commit index before answering (Raft's ReadIndex approach).

Read-your-writes is one of the session guarantees defined by Terry and colleagues, along with monotonic reads, writes follow reads, and monotonic writes. Sticking a client to one follower per session gives monotonic reads cheaply; passing the highest index the client has seen gives it even across followers.

## Structure

```mermaid
sequenceDiagram
    participant C as Client (Singapore)
    participant L as Leader (Virginia)
    participant F as Follower (Singapore)
    C->>L: update price of SKU-42
    L-->>C: ok, written at index 9001
    L->>F: replicate entries (in progress)
    C->>F: read SKU-42, min index 9001
    alt follower has applied 9001
        F-->>C: price as of 9001
    else follower behind
        F->>F: wait up to 50 ms for index 9001
        F-->>C: price, or redirect to leader
    end
```

The client remembers the log index from its write and sends it with the next read. The nearby follower serves the read directly if it has applied that index. If not, it waits a short time for replication to catch up, and if that fails, it tells the client to read from the leader. Reads without a token, such as anonymous product browsing, are served straight from the follower.

## Example

The client below routes reads by consistency level and carries a session token for read-your-writes. Followers expose their applied index on every response, so the client can also maintain monotonic reads.

```typescript
type ReadConsistency =
  | { level: "eventual" }
  | { level: "bounded"; maxStalenessMs: number }
  | { level: "read-your-writes" }
  | { level: "strong" };

interface ReplicaReadResponse<T> {
  value: T | undefined;
  appliedIndex: number;
  stalenessMs: number; // time since this replica last heard from the leader
}

interface Replica {
  id: string;
  isLeader: boolean;
  latencyMs: number;
  read<T>(key: string, minIndex: number, waitMs: number): Promise<ReplicaReadResponse<T> | "behind">;
  write(key: string, value: unknown): Promise<{ index: number }>;
}

export class CatalogClient {
  private sessionIndex = 0; // highest log index this session has written or observed

  constructor(private readonly replicas: Replica[]) {}

  private get leader(): Replica {
    const leader = this.replicas.find((r) => r.isLeader);
    if (!leader) throw new Error("no known leader");
    return leader;
  }

  private nearestFollower(): Replica | undefined {
    return this.replicas
      .filter((r) => !r.isLeader)
      .sort((a, b) => a.latencyMs - b.latencyMs)[0];
  }

  async write(key: string, value: unknown): Promise<void> {
    const { index } = await this.leader.write(key, value);
    this.sessionIndex = Math.max(this.sessionIndex, index);
  }

  async read<T>(key: string, consistency: ReadConsistency): Promise<T | undefined> {
    const follower = this.nearestFollower();
    if (consistency.level === "strong" || !follower) return this.readFrom<T>(this.leader, key, 0);

    // Eventual and bounded reads still respect monotonic reads within the session.
    const minIndex = this.sessionIndex;
    const waitMs = consistency.level === "read-your-writes" ? 50 : 0;
    const response = await follower.read<T>(key, minIndex, waitMs);

    if (response === "behind") return this.readFrom<T>(this.leader, key, minIndex);
    if (consistency.level === "bounded" && response.stalenessMs > consistency.maxStalenessMs) {
      return this.readFrom<T>(this.leader, key, minIndex);
    }
    this.sessionIndex = Math.max(this.sessionIndex, response.appliedIndex);
    return response.value;
  }

  private async readFrom<T>(replica: Replica, key: string, minIndex: number): Promise<T | undefined> {
    const response = await replica.read<T>(key, minIndex, 0);
    if (response === "behind") throw new Error(`replica ${replica.id} cannot serve index ${minIndex}`);
    this.sessionIndex = Math.max(this.sessionIndex, response.appliedIndex);
    return response.value;
  }
}
```

The merchant dashboard and the public storefront use the same client with different guarantees.

```typescript
interface Product { sku: string; name: string; priceCents: number }
declare const replicas: Replica[];

const merchantSession = new CatalogClient(replicas);
await merchantSession.write("product:SKU-42", { sku: "SKU-42", name: "Trail Shoe", priceCents: 12_900 });
const updated = await merchantSession.read<Product>("product:SKU-42", { level: "read-your-writes" });
console.log(`merchant sees ${updated?.priceCents}`); // always 12900

const storefront = new CatalogClient(replicas);
const listing = await storefront.read<Product>("product:SKU-42", { level: "bounded", maxStalenessMs: 5_000 });
console.log(`shopper sees ${listing?.priceCents}`); // at most five seconds old
```

On the follower, `read` compares `minIndex` with its applied index. If it is behind, it waits up to `waitMs` for the log to apply (a small [Request Waiting List](../request-waiting-list/) keyed by index works well) and returns `"behind"` if the wait expires. In a real service, the session index would travel in a cookie or a response header so it survives across requests and server instances.

## When to use

- Reads greatly outnumber writes and the leader is the read bottleneck.
- Clients are spread across regions and a follower sits close to many of them.
- Many reads can tolerate data that is a few seconds old: catalogs, feeds, search results, dashboards, reports.
- You can identify the reads that need fresher data and give them a stronger rule (read-your-writes or leader reads).
- You want followers to keep serving reads during a brief leader election, accepting staleness rather than an outage.

## When to not use

- Reads must be linearizable, such as checking a balance before authorizing a payment or acquiring a lock, and you have no ReadIndex or lease mechanism. Read from the leader.
- Write volume is high relative to reads, so followers are rarely current and most reads end up redirected anyway.
- The application cannot carry a session token, yet users expect to see their own changes immediately.
- You need a different data shape for reads, not just more copies. That calls for [Command Query Responsibility Segregation](../command-query-responsibility-segregation/) with a separate read model or a [Materialized View](../materialized-view/).
- A small set of hot, rarely changing keys overloads the leader. A [Cache-Aside](../cache-aside/) cache in front of it may relieve the load with less machinery.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Spreads read load across all replicas | Reads may return stale data |
| Lower latency for clients near a follower | Read-your-writes and monotonic reads need tokens or session stickiness |
| Reads can continue during a leader election | Staleness bounds depend on heartbeats or clock accuracy |
| Uses replicas that exist anyway for durability | Redirects to the leader under lag add latency spikes |
| Per-request choice of consistency level | Application developers must understand and pick consistency levels correctly |

The central tension is freshness against cost. Every guarantee stronger than "eventual" requires the follower to know something about the leader's progress, by waiting, by checking, or by trusting clocks, and each of those costs latency or adds assumptions. Make the cheap path the default only for reads that truly tolerate staleness, and make the stronger levels easy to ask for. Monitor replication lag, because a lagging follower silently turns bounded-staleness reads into leader reads and moves the load back where it started.

## Implementation notes

- **Follower Reads versus Primary-Replica Replication.** [Primary-Replica Replication](../primary-replica-replication/) describes how data gets copied. Follower Reads is the decision to serve reads from those copies and the consistency rules that make it safe.
- **Track applied index, not received index.** A follower should compare tokens against the index it has applied to its state, not merely written to its log. With quorum systems, it should also only expose entries at or below the [High-Water Mark](../high-water-mark/), so a read never returns data that could still be rolled back.
- **Bounded staleness with clocks.** CockroachDB and Spanner serve reads at a timestamp slightly in the past that followers are guaranteed to have, using closed timestamps or safe time. [Hybrid Logical Clock](../hybrid-logical-clock/) timestamps make this practical without atomic clocks.
- **Linearizable reads from followers.** In Raft, a follower can ask the leader for its commit index (ReadIndex), wait to apply up to it, and then answer. A leader holding a [Lease](../lease/) can answer reads locally without a round trip.
- **Version tokens.** If values carry versions, as in [Versioned Value](../versioned-value/), the client can pass the version it last saw and the follower can serve a read at that version or newer.
- **Testing.** Simulate lag by pausing replication to one follower. Assert that read-your-writes reads either wait, redirect, or return the new value, and never return an older one.

## Known uses

- PostgreSQL hot standby servers answer read-only queries while applying the primary's WAL.
- MongoDB read preferences (`primary`, `primaryPreferred`, `secondary`, `secondaryPreferred`, `nearest`) route reads to secondaries, with `maxStalenessSeconds` for bounded staleness.
- CockroachDB follower reads serve slightly stale reads from the nearest replica using `AS OF SYSTEM TIME`.
- Apache Kafka, since version 2.4, lets consumers fetch from the closest replica (KIP-392).
- Apache ZooKeeper serves reads from whichever server a client is connected to, and offers `sync` for clients that need the latest data.
- Amazon RDS read replicas and Amazon Aurora replicas serve read traffic from asynchronously updated copies.

## Related patterns

- [Leader and Followers](../leader-and-followers/): the replication setup follower reads build on.
- [Primary-Replica Replication](../primary-replica-replication/): the copying mechanism; this pattern is about reading from the copies.
- [High-Water Mark](../high-water-mark/): limits what a follower may expose to readers.
- [Versioned Value](../versioned-value/): gives clients a version to read at or after.
- [Hybrid Logical Clock](../hybrid-logical-clock/): enables timestamp-based bounded-staleness reads.
- [Lease](../lease/): lets a leader serve linearizable reads without a quorum round trip.
- [Quorum](../quorum/): quorum reads are the alternative when no single follower can be trusted to be current.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): separates read models entirely rather than reading from replicas.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Follower Reads", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/follower-reads.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 5, "Replication". <https://dataintensive.net/>
- Douglas B. Terry, Alan J. Demers, Karin Petersen, Mike J. Spreitzer, Marvin M. Theimer, and Brent B. Welch, "Session Guarantees for Weakly Consistent Replicated Data", Parallel and Distributed Information Systems (PDIS), 1994.
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- MongoDB documentation, "Read Preference". <https://www.mongodb.com/docs/manual/core/read-preference/>
- CockroachDB documentation, "Follower Reads". <https://www.cockroachlabs.com/docs/stable/follower-reads>
- PostgreSQL documentation, "Hot Standby". <https://www.postgresql.org/docs/current/hot-standby.html>
- Wikipedia, "Eventual consistency". <https://en.wikipedia.org/wiki/Eventual_consistency>
