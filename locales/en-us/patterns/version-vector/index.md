---
title: Version Vector
slug: version-vector
category: distributed-systems
kind: pattern
summary: Attach to each stored value a map from replica ID to update counter, so that comparing two maps tells you whether one version supersedes the other or whether they were written concurrently and conflict.
aliases:
  - Version vectors
  - Vector clock (loosely)
tags:
  - logical-time
  - causality
  - conflict-detection
  - replication
  - distributed-systems
related:
  - lamport-clock
  - hybrid-logical-clock
  - leaderless-replication
  - multi-leader-replication
  - conflict-free-replicated-data-type
  - versioned-value
  - gossip-dissemination
  - quorum
---

# Version Vector

## Summary

A version vector is a small map, one counter per replica, attached to every version of a data item. A replica that accepts a write increments its own entry. Comparing two vectors entry by entry tells you one of three things: one version descends from the other and can replace it, they are identical, or neither descends from the other, which means they were written concurrently and you have a conflict to resolve. That third answer is what a single timestamp can never give you.

## Also known as

Version vectors. People often say "vector clock", and the data structure is the same, but the purpose differs: a [vector clock](https://en.wikipedia.org/wiki/Vector_clock) tracks causality between events and messages in processes, while a version vector tracks the update history of replicated data items. Parker and colleagues introduced version vectors in 1983 for detecting conflicting copies of replicated files.

## Intent

Let replicas that accept writes independently decide, without coordination, whether two versions of the same item are ordered or in conflict, so they can discard obsolete versions safely and surface genuine conflicts instead of losing them.

## Problem

A field-service company gives technicians tablets that work offline in basements and rural sites. Each tablet keeps a local copy of the work orders assigned to it and syncs with headquarters when it gets a signal. Work order WO-5512 is assigned to two technicians.

Both tablets download the order while it says "scheduled". In the basement, technician A marks it "in progress" and notes "replaced filter". Across town, technician B, who also has no signal, marks it "on hold" and notes "part missing". Later both tablets sync.

If headquarters keeps whichever write has the later timestamp, one technician's notes vanish without a trace. A [Lamport Clock](../lamport-clock/) or [Hybrid Logical Clock](../hybrid-logical-clock/) does no better: both give a total order, so one write still "wins" and the other is silently discarded. And yet sometimes later really does mean newer: if technician A edits the order twice, the second edit should simply replace the first.

You need a version stamp that can tell "this edit was made with knowledge of that one" apart from "these two edits never saw each other".

## Context and forces

- **Replicas accept writes independently.** Offline devices, [Multi-Leader Replication](../multi-leader-replication/), and [Leaderless Replication](../leaderless-replication/) all allow two versions to be created without any communication between them.
- **Most writes are not conflicts.** Sequential edits should replace each other automatically, without bothering anyone.
- **Real conflicts must not be lost.** Two people's independent edits are information, and the business needs both.
- **No global clock or coordinator.** Comparison must work from the two versions alone.
- **Metadata has a cost.** Whatever you attach to each value is stored, transmitted, and compared on every sync.
- **The set of replicas changes.** Devices are added and retired; servers are replaced.

## Solution

Give every replica a unique ID. Attach to every stored version a map from replica ID to counter. Missing entries count as zero.

- **Local write**: take the vector of everything this replica currently holds for the item (merged, see below), increment this replica's entry, and stamp the new version with the result. The new version supersedes everything the writer saw.
- **Compare** two vectors `a` and `b`:
  - `a` is **before** `b` if every entry of `a` is less than or equal to the matching entry of `b`, and at least one is strictly less. Then `b` supersedes `a`.
  - They are **equal** if every entry matches.
  - They are **concurrent** if `a` has some entry larger than `b`'s and `b` has some entry larger than `a`'s.
- **Merge** two vectors by taking the maximum of each entry. The merged vector describes a version that has seen both histories.
- **Sync**: when replicas exchange versions, each keeps every version that is not superseded by another. Concurrent versions are kept side by side as "siblings".
- **Resolve**: an application, a user, or a merge function combines the siblings into one value and writes it with the merged vector, which supersedes all of them.

These comparisons define a [partial order](https://en.wikipedia.org/wiki/Partially_ordered_set), not a total one, and that is the point: "concurrent" is a real answer.

The participants are:

- **Replica**: any node or device that accepts writes and has an ID.
- **Version vector**: the per-version map of replica ID to counter.
- **Sibling set**: the collection of mutually concurrent versions a replica holds for an item.
- **Resolver**: the code or person that turns siblings into a single new version.

## Structure

```mermaid
flowchart LR
    HQ1["HQ writes 'scheduled'<br/>{hq:1}"] --> A1["Tablet A: 'in progress'<br/>{hq:1, tabA:1}"]
    HQ1 --> B1["Tablet B: 'on hold'<br/>{hq:1, tabB:1}"]
    A1 --> S["HQ after sync: two siblings<br/>concurrent"]
    B1 --> S
    S --> R["Resolved at HQ<br/>{hq:2, tabA:1, tabB:1}"]
```

Headquarters writes the order with `{hq:1}`. Each tablet edits its copy offline, producing `{hq:1, tabA:1}` and `{hq:1, tabB:1}`. Neither vector is at least as large as the other in every entry, so when both reach headquarters they are kept as siblings. A dispatcher reviews both notes and writes a merged order. Its vector `{hq:2, tabA:1, tabB:1}` dominates both siblings, so when it syncs back to the tablets they replace their copies with it automatically.

## Example

The vector operations are pure functions over plain objects.

```typescript
export type VersionVector = Readonly<Record<string, number>>;
export type Causality = "before" | "after" | "equal" | "concurrent";

export function compareVersions(a: VersionVector, b: VersionVector): Causality {
  let aAhead = false;
  let bAhead = false;
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id] ?? 0;
    const y = b[id] ?? 0;
    if (x > y) aAhead = true;
    else if (y > x) bAhead = true;
  }
  if (aAhead && bAhead) return "concurrent";
  if (aAhead) return "after";
  if (bAhead) return "before";
  return "equal";
}

export function mergeVersions(a: VersionVector, b: VersionVector): VersionVector {
  const merged: Record<string, number> = { ...a };
  for (const [id, counter] of Object.entries(b)) merged[id] = Math.max(merged[id] ?? 0, counter);
  return merged;
}

export function increment(v: VersionVector, replicaId: string): VersionVector {
  return { ...v, [replicaId]: (v[replicaId] ?? 0) + 1 };
}
```

Each replica, server or tablet, stores a set of siblings per item. A local write supersedes everything the replica currently holds, because the person writing has seen it. Syncing keeps only versions that nothing else supersedes.

```typescript
export interface Sibling<T> {
  value: T;
  version: VersionVector;
}

function reconcile<T>(candidates: Sibling<T>[]): Sibling<T>[] {
  const kept: Sibling<T>[] = [];
  for (const c of candidates) {
    const superseded = candidates.some((o) => compareVersions(c.version, o.version) === "before");
    const duplicate = kept.some((k) => compareVersions(c.version, k.version) === "equal");
    if (!superseded && !duplicate) kept.push(c);
  }
  return kept;
}

export class OfflineReplica<T> {
  private readonly items = new Map<string, Sibling<T>[]>();

  constructor(readonly replicaId: string) {}

  read(key: string): readonly Sibling<T>[] {
    return this.items.get(key) ?? [];
  }

  write(key: string, value: T): Sibling<T> {
    const seen = this.read(key).reduce<VersionVector>((acc, s) => mergeVersions(acc, s.version), {});
    const sibling = { value, version: increment(seen, this.replicaId) };
    this.items.set(key, [sibling]);
    return sibling;
  }

  syncFrom(other: OfflineReplica<T>): void {
    for (const [key, theirs] of other.items) {
      this.items.set(key, reconcile([...this.read(key), ...theirs]));
    }
  }
}
```

Now the scenario from the problem:

```typescript
interface WorkOrder {
  status: "scheduled" | "in-progress" | "on-hold" | "done";
  notes: string[];
}

const hq = new OfflineReplica<WorkOrder>("hq");
const tabletA = new OfflineReplica<WorkOrder>("tab-17");
const tabletB = new OfflineReplica<WorkOrder>("tab-22");

hq.write("WO-5512", { status: "scheduled", notes: [] });
tabletA.syncFrom(hq);
tabletB.syncFrom(hq);

// Both technicians work offline.
tabletA.write("WO-5512", { status: "in-progress", notes: ["Replaced filter"] });
tabletB.write("WO-5512", { status: "on-hold", notes: ["Part missing"] });

hq.syncFrom(tabletA);
hq.syncFrom(tabletB);
const siblings = hq.read("WO-5512");
console.log(siblings.length); // 2: the edits were concurrent, both are kept

// A dispatcher (or a merge function) resolves the conflict.
const resolved = hq.write("WO-5512", {
  status: "on-hold",
  notes: siblings.flatMap((s) => s.value.notes),
});
console.log(resolved.version); // { hq: 2, "tab-17": 1, "tab-22": 1 }

tabletA.syncFrom(hq);
console.log(tabletA.read("WO-5512").length); // 1: the resolution supersedes the tablet's edit
```

If technician A had edited twice before syncing, the second edit's vector `{hq:1, "tab-17":2}` would simply have replaced the first. Only edits that never saw each other produce siblings.

## When to use

- Several replicas accept writes without coordinating: offline-first apps, multi-region multi-leader databases, Dynamo-style leaderless stores.
- Losing a concurrent write is unacceptable, and you would rather show a conflict or merge it than drop it.
- You need to tell "newer" from "concurrent" to decide what anti-entropy or sync can discard.
- The number of replicas that write a given item is modest (servers, regions, or a user's few devices), so vectors stay small.
- You are building synchronization for files, documents, or records, the setting Parker and colleagues designed version vectors for.

## When to not use

- All writes go through a single leader; the leader's log order already decides everything. See [Leader and Followers](../leader-and-followers/).
- Last-writer-wins is acceptable for the data (cache entries, presence status, sensor readings). A [Lamport Clock](../lamport-clock/) or [Hybrid Logical Clock](../hybrid-logical-clock/) is far cheaper.
- The data type can merge itself automatically. A [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/) removes the need for siblings and manual resolution, although many CRDTs use version vectors internally.
- Thousands of short-lived clients would each get an entry. Vectors grow without bound; use server-side IDs or dotted version vectors instead.
- Nobody will ever resolve the siblings. Detecting conflicts is only useful if something acts on them.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Detects concurrent writes exactly, without clocks or coordination | Metadata grows with the number of replicas that have written an item |
| Sequential updates supersede each other automatically | Applications must handle siblings and provide resolution logic |
| Lets sync and anti-entropy discard obsolete versions safely | Removing retired replica IDs safely requires care |
| Comparison and merge are simple, local operations | Per-server vectors cannot distinguish concurrent clients writing through one server |
| Works across partitions, offline periods, and multi-region links | Siblings can accumulate if clients write without reading first |

The central tension is between precision and cost. A Lamport timestamp is one number and makes a decision for you; a version vector is a map and makes you decide. That is a good trade when concurrent writes are rare but precious, and a poor one when they are frequent and disposable. Keep vectors small by assigning entries to stable replicas rather than to every client, and invest in resolution: a merge function for common cases and a clear user interface for the rest.

## Implementation notes

- **Use stable, unique replica IDs.** Reusing an ID after a device is wiped can make new writes look like old ones.
- **Read before you write.** A write must carry the merged vector of what the writer saw, or it will appear concurrent with everything.
- **Beware per-server vectors in server-mediated stores.** If two clients write through the same server, a plain version vector cannot tell their writes apart. Dotted version vectors, from Almeida, Baquero, and colleagues, fix this and were adopted by Riak.
- **Prune with care.** Dropping entries to keep vectors small can make descendants look concurrent or, worse, make concurrent versions look ordered. Prefer pruning only entries older than any version that could still be in flight.
- **Encode compactly.** Sort entries by ID for a canonical form, which also makes equality checks and hashing straightforward.
- **Test the partial order.** Property-based tests should check that merge is commutative, associative, and idempotent, and that a written version is always "after" its inputs.

## Known uses

- Parker and colleagues, in Gerald Popek's group at UCLA (which also built the LOCUS distributed operating system), introduced version vectors to detect conflicting copies of replicated files after network partitions.
- Amazon's Dynamo paper describes vector clocks attached to objects, with siblings returned to the client for reconciliation (the shopping cart example).
- Riak attaches a causal context to objects, using vector clocks and later dotted version vectors, and exposes siblings to clients.
- Joshi's catalog describes version vectors for a leaderless key-value store, keeping concurrent values for the client to resolve.

## Related patterns

- [Lamport Clock](../lamport-clock/): one counter for the whole system; orders everything but cannot detect concurrency.
- [Hybrid Logical Clock](../hybrid-logical-clock/): adds physical time to a Lamport clock; still a total order, so still no conflict detection.
- [Leaderless Replication](../leaderless-replication/): a common home for version vectors, where any replica can accept a write.
- [Multi-Leader Replication](../multi-leader-replication/): leaders in different regions accept writes independently and need conflict detection.
- [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/): merges concurrent updates automatically instead of keeping siblings.
- [Versioned Value](../versioned-value/): keeps values under versions; a version vector is a richer kind of version.
- [Gossip Dissemination](../gossip-dissemination/): anti-entropy over gossip compares version vectors to decide what to send.
- [Quorum](../quorum/): quorum reads in leaderless stores may return concurrent siblings that version vectors identify.

## References and further reading

- Douglas Parker, Gerald J. Popek, Gerard Rudisin, Allen Stoughton, Bruce J. Walker, Evelyn Walton, Johanna M. Chow, David Edwards, Stephen Kiser, and Charles Kline, "Detection of Mutual Inconsistency in Distributed Systems", *IEEE Transactions on Software Engineering* SE-9(3), 1983.
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapter "Version Vector". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Version Vector", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/version-vector.html>
- Giuseppe DeCandia and colleagues, "Dynamo: Amazon's Highly Available Key-value Store", SOSP, 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Paulo Sérgio Almeida, Carlos Baquero, Ricardo Gonçalves, Nuno Preguiça, and Victor Fonte, "Scalable and Accurate Causality Tracking for Eventually Consistent Stores", Distributed Applications and Interoperable Systems (DAIS), 2014.
- Carlos Baquero and Nuno Preguiça, "Why Logical Clocks Are Easy", *ACM Queue* 14(1), 2016.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 5, "Detecting Concurrent Writes". <https://dataintensive.net/>
- Riak KV documentation, "Causal Context". <https://docs.riak.com/riak/kv/latest/learn/concepts/causal-context/index.html>
- Wikipedia, "Version vector". <https://en.wikipedia.org/wiki/Version_vector>
