---
title: Consistent Hashing
slug: consistent-hashing
category: distributed-systems
kind: pattern
summary: Map keys and servers onto the same hash ring so that adding or removing a server moves only the keys next to it instead of reshuffling almost everything.
aliases:
  - Hash Ring
  - Ring Hashing
tags:
  - distributed-systems
  - partitioning
  - sharding
  - caching
  - load-balancing
related:
  - fixed-partitions
  - key-range-partitions
  - leaderless-replication
  - gossip-dissemination
  - shuffle-sharding
  - read-through-cache
  - multitenancy
---

# Consistent Hashing

## Summary

Consistent hashing places both servers and keys at positions on a circular hash space, and assigns each key to the first server found by walking clockwise from the key's position. When a server joins or leaves, only the keys in the arc next to it change owners, roughly 1/N of them, while every other key stays put. Virtual nodes, where each server takes many positions on the ring, smooth out the load.

## Also known as

Hash Ring, Ring Hashing. Rendezvous hashing (highest random weight) and jump consistent hash solve the same problem with different mechanics and are often grouped under the same name.

## Intent

Distribute keys across a changing set of servers so that load is balanced and so that membership changes move as few keys as possible, without a central lookup table that every client must consult.

## Problem

Suppose your session service caches shopping carts across eight cache servers. The client library picks a server with `hash(cartId) % 8`. It is fast, simple, and balanced.

Then Black Friday arrives and you add a ninth server. Now the formula is `hash(cartId) % 9`, and for almost every key the answer changes: about eight out of nine keys move. Every cache lookup misses at once, every miss falls through to the database, and the database, already under holiday load, falls over. The same thing happens in reverse when one cache server crashes: the modulus shrinks and nearly every key is remapped, so a single failure empties the whole cache.

The trouble is that modulo hashing makes every key's placement depend on the total number of servers. You need a placement rule in which a key's server depends only on that key and its neighbors on some fixed space, so that changes stay local.

## Context and forces

- **Membership changes are routine.** Servers are added for capacity, removed for maintenance, and lost to failure, often several times a day.
- **Moving data is expensive.** Each moved key is a cache miss, a network copy, or a rebalancing stream that competes with live traffic.
- **Load should be even.** A scheme that leaves one server with twice the keys of another wastes capacity and creates hotspots.
- **Clients want to route without asking.** A lookup service on every request adds latency and a dependency.
- **Servers differ in size.** A new machine may have twice the memory of an old one and should own proportionally more.
- **Replication needs distinct servers.** Storing three copies is pointless if two land on the same machine.

## Solution

Choose a [hash function](https://en.wikipedia.org/wiki/Hash_function) with a large output space, for example 32 bits, and treat that space as a circle. Hash each server's identifier to place it on the circle. To find the owner of a key, hash the key and walk clockwise until you hit a server.

When a server is added, it takes over only the arc between its position and its counterclockwise neighbor; those keys move from the neighbor to the new server and nothing else changes. When a server is removed, its arc passes to its clockwise successor. In expectation, a change of one server among N moves about 1/N of the keys, the minimum possible.

With one position per server, arcs vary widely in length, so load is uneven. The standard fix is **virtual nodes**: hash each server many times (`cache-3#0`, `cache-3#1`, and so on) so that it owns many small arcs scattered around the ring. With 100 to 200 virtual nodes per server, load evens out, and when a server leaves, its keys spread across many successors rather than all landing on one. Weighting follows naturally: give a larger server more virtual nodes.

The participants are:

- **Ring**: a sorted array of (position, server) pairs, searched with binary search.
- **Hash function**: maps both keys and virtual node labels to positions; it must be stable across processes and languages, so never use a language's built-in, per-process randomized hash.
- **Membership source**: tells each client which servers exist, for example configuration, a registry, or [Gossip Dissemination](../gossip-dissemination/).
- **Preference list**: for replication, the first R distinct physical servers found walking clockwise from the key.

## Structure

```mermaid
flowchart LR
    K1([key cart:981]) -->|hash, walk clockwise| V1[cache-2 vnode 17]
    K2([key cart:442]) -->|hash, walk clockwise| V2[cache-1 vnode 3]
    V1 --> S2[(cache-2)]
    V2 --> S1[(cache-1)]
    subgraph Ring[Sorted ring of virtual node positions]
        V2 --> V3[cache-3 vnode 40] --> V1 --> V4[cache-1 vnode 88] --> V2
    end
```

Positions on the ring are sorted. A key's hash lands between two positions, and the next position clockwise names its virtual node, which belongs to one physical server. Adding a server inserts its virtual nodes at scattered positions; each insertion steals a small slice from one neighbor.

## Example

The example implements a ring with weighted virtual nodes, a lookup for the owning server, and a preference list for replication. It uses Node's built-in `crypto` module for a stable hash.

```typescript
import { createHash } from "node:crypto";

interface RingEntry { position: number; server: string }

function hash32(value: string): number {
  // First 4 bytes of MD5: stable everywhere and well distributed. Not used for security.
  return createHash("md5").update(value).digest().readUInt32BE(0);
}

export class HashRing {
  private entries: RingEntry[] = [];
  private readonly weights = new Map<string, number>();

  constructor(private readonly vnodesPerWeight = 160) {}

  addServer(server: string, weight = 1): void {
    if (this.weights.has(server)) throw new Error(`${server} already on ring`);
    this.weights.set(server, weight);
    const count = Math.round(weight * this.vnodesPerWeight);
    for (let i = 0; i < count; i++) {
      this.entries.push({ position: hash32(`${server}#${i}`), server });
    }
    this.entries.sort((a, b) => a.position - b.position || a.server.localeCompare(b.server));
  }

  removeServer(server: string): void {
    if (!this.weights.delete(server)) return;
    this.entries = this.entries.filter((e) => e.server !== server);
  }

  serverFor(key: string): string {
    const [first] = this.preferenceList(key, 1);
    if (!first) throw new Error("ring is empty");
    return first;
  }

  // The first `count` distinct physical servers clockwise from the key.
  preferenceList(key: string, count: number): string[] {
    if (this.entries.length === 0) return [];
    const wanted = Math.min(count, this.weights.size);
    const result: string[] = [];
    let index = this.firstAtOrAfter(hash32(key));
    while (result.length < wanted) {
      const { server } = this.entries[index % this.entries.length]!;
      if (!result.includes(server)) result.push(server);
      index++;
    }
    return result;
  }

  private firstAtOrAfter(position: number): number {
    let lo = 0;
    let hi = this.entries.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.entries[mid]!.position < position) lo = mid + 1;
      else hi = mid;
    }
    return lo === this.entries.length ? 0 : lo; // wrap around the circle
  }
}
```

A cart cache client uses the ring to route each request, and stores each cart on two servers so a single failure does not lose it:

```typescript
interface CacheConnection {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

class CartCache {
  constructor(
    private readonly ring: HashRing,
    private readonly connections: ReadonlyMap<string, CacheConnection>,
  ) {}

  async save(cartId: string, cartJson: string): Promise<void> {
    const targets = this.ring.preferenceList(`cart:${cartId}`, 2);
    await Promise.all(targets.map((s) => this.connections.get(s)!.set(`cart:${cartId}`, cartJson, 3_600)));
  }

  async load(cartId: string): Promise<string | undefined> {
    for (const server of this.ring.preferenceList(`cart:${cartId}`, 2)) {
      try {
        const value = await this.connections.get(server)!.get(`cart:${cartId}`);
        if (value !== undefined) return value;
      } catch {
        // fall through to the replica
      }
    }
    return undefined;
  }
}
```

You can check the central promise directly. Add a ninth server and count how many of 100,000 keys change owners:

```typescript
const ring = new HashRing();
for (let i = 1; i <= 8; i++) ring.addServer(`cache-${i}`);

const keys = Array.from({ length: 100_000 }, (_, i) => `cart:${i}`);
const before = new Map(keys.map((k) => [k, ring.serverFor(k)]));

ring.addServer("cache-9", 2); // a bigger machine takes a double share
const moved = keys.filter((k) => ring.serverFor(k) !== before.get(k)).length;

console.log(`${((moved / keys.length) * 100).toFixed(1)}% of keys moved`);
// Roughly 20% (2 of 10 weight units), and every moved key went to cache-9.
// With hash % 9 it would be close to 89%.
```

## When to use

- Keys must be spread across a set of servers that changes over time: cache clusters, sharded key-value stores, partitioned queues.
- Each client should compute placement locally from a shared membership list, with no lookup service on the request path.
- Moving data is costly, so a membership change should disturb as few keys as possible.
- You need sticky routing in a load balancer, so requests for the same user or session tend to reach the same backend even as backends scale.
- Servers have different capacities and should own proportional shares.

## When to not use

- The server set is fixed for the life of the data. Plain modulo hashing is simpler and perfectly balanced.
- You need range scans over ordered keys. Hashing destroys order; use [Key-Range Partitions](../key-range-partitions/).
- You want explicit, operator-controlled placement and the ability to move whole partitions. [Fixed Partitions](../fixed-partitions/) with a mapping table gives you that, and many databases moved from pure rings to fixed partition counts for exactly this reason.
- A few keys are extremely hot. Consistent hashing balances key counts, not request rates, so a celebrity key still lands on one server.
- Your goal is to limit the blast radius of one noisy tenant. [Shuffle Sharding](../shuffle-sharding/) assigns each tenant a random subset of servers for isolation, which a ring does not do.

## Trade-offs

| Pros | Cons |
| --- | --- |
| A membership change moves about 1/N of keys | Without many virtual nodes, load is noticeably uneven |
| No central directory; clients route locally | Every client must see the same membership, or keys go to different places |
| Weighting by capacity is straightforward | Virtual nodes cost memory and make lookups a binary search |
| Replicas on distinct servers come naturally from the preference list | Hot keys are not helped at all |
| Works with any stable hash and any server identifier | Order-based queries are impossible |

The central tension is between locality of change and control. Consistent hashing makes rebalancing automatic and minimal, but it hands placement to a hash function, so you cannot easily say "move these keys there" or guarantee that a particular server's share is exactly right. Systems that need operational control often keep the spirit (hash keys into a fixed space) and replace the ring with a fixed number of partitions assigned to servers by a coordinator.

## Implementation notes

- **Agree on membership.** Two clients with different server lists route the same key to different servers. Distribute membership through one source, and tolerate brief disagreement during changes.
- **Use a stable hash.** MD5, MurmurHash, xxHash, and CRC32 are common. Whatever you choose, every client in every language must compute identical values.
- **Tune virtual node counts.** Around 100 to 200 per server gives a few percent of imbalance; measure with your real server count.
- **Break ties deterministically.** Two virtual nodes can hash to the same position; sort by server name too, as the example does.
- **Plan data movement.** Rings tell you who owns a key now. For stateful stores you still need to stream the moved arcs to their new owners before cutting over reads.
- **Consider alternatives.** Rendezvous hashing scores every server per key and picks the highest; it needs no ring and handles weights cleanly at O(N) per lookup. Jump consistent hash needs no memory at all, but only supports adding or removing the highest-numbered bucket.

## Known uses

- Karger and colleagues introduced consistent hashing in 1997 for distributing web caches, and the work became the foundation of Akamai's content delivery network.
- Amazon's Dynamo partitions data on a consistent hash ring with virtual nodes and builds preference lists from it, as described in its 2007 paper.
- Apache Cassandra assigns token ranges on a ring, with virtual nodes (vnodes) per server.
- The Chord distributed hash table locates keys with a consistent hashing ring.
- Envoy offers ring hash and Maglev load balancing policies for sticky routing.
- The ketama algorithm in memcached clients popularized consistent hashing for cache clusters.

## Related patterns

- [Fixed Partitions](../fixed-partitions/): hashes keys into a fixed number of partitions and maps partitions to servers explicitly; more control, less automatic.
- [Key-Range Partitions](../key-range-partitions/): partitions by ordered key ranges, keeping range scans possible.
- [Leaderless Replication](../leaderless-replication/): Dynamo-style stores use the ring's preference list to pick replicas.
- [Gossip Dissemination](../gossip-dissemination/): a common way to tell every node which servers own which positions.
- [Shuffle Sharding](../shuffle-sharding/): assigns each customer a random server subset to isolate failures, a different goal from balancing keys.
- [Read-Through Cache](../read-through-cache/): the caching pattern most often sitting on top of a consistently hashed cache cluster.
- [Multitenancy](../multitenancy/): tenant placement across shards is a frequent use of hashing schemes.

## References and further reading

- David Karger, Eric Lehman, Tom Leighton, Rina Panigrahy, Matthew Levine, and Daniel Lewin, "Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web", *Proceedings of the 29th ACM Symposium on Theory of Computing* (STOC), 1997. <https://doi.org/10.1145/258533.258660>
- Giuseppe DeCandia and colleagues, "Dynamo: Amazon's Highly Available Key-value Store", SOSP, 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- John Lamping and Eric Veach, "A Fast, Minimal Memory, Consistent Hash Algorithm", 2014. <https://arxiv.org/abs/1406.2294>
- David G. Thaler and Chinya V. Ravishankar, "Using Name-Based Mappings to Increase Hit Rates", *IEEE/ACM Transactions on Networking*, 1998. The rendezvous hashing paper.
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. See Fixed Partitions, the main alternative to a hash ring in many data stores. <https://martinfowler.com/articles/patterns-of-distributed-systems/fixed-partitions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 6, "Partitioning". <https://dataintensive.net/>
- Apache Cassandra documentation, "Dynamo". <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Wikipedia, "Consistent hashing". <https://en.wikipedia.org/wiki/Consistent_hashing>
- Wikipedia, "Rendezvous hashing". <https://en.wikipedia.org/wiki/Rendezvous_hashing>
