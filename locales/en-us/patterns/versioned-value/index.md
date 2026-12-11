---
title: Versioned Value
slug: versioned-value
category: distributed-systems
kind: pattern
summary: Store every update to a key as a new value tagged with a version number, so readers can see consistent past states and writers can detect conflicting updates.
aliases:
  - Multiversion storage
  - MVCC value
tags:
  - distributed-systems
  - storage
  - concurrency
  - consistency
related:
  - version-vector
  - lamport-clock
  - hybrid-logical-clock
  - follower-reads
  - optimistic-offline-lock
  - low-water-mark
  - temporal-table
  - event-sourcing
---

# Versioned Value

## Summary

A versioned value keeps each update to a key as a separate entry tagged with a monotonically increasing version, instead of overwriting the previous value. Readers ask for "the latest value" or "the value as of version N", and writers can make an update conditional on the version they last saw. This is the storage foundation of [multiversion concurrency control](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) (MVCC), consistent snapshots, and watch APIs in many distributed stores.

## Also known as

Multiversion storage, MVCC value. etcd calls the versions revisions; Bigtable and Spanner use timestamps as versions.

## Intent

Let a storage node answer reads at a consistent point in the past, let clients detect conflicting writes, and let replicas and watchers reason about the order of changes, by keeping multiple versions of each key, each tagged with a version that orders it.

## Problem

An inventory service stores stock levels in a replicated key-value store, one key per warehouse and SKU. A nightly report sums stock across 40,000 keys, which takes several minutes. While it runs, orders keep reserving stock and shipments keep moving items between warehouses.

With overwrite-in-place storage, the report reads warehouse A before a transfer and warehouse B after it, so ten units of SKU-42 are counted twice. The next night, the opposite happens and ten units vanish. Finance cannot reconcile the numbers because the report never saw the store in any state that actually existed.

At the same time, two operators correct the same stock count from different screens. Both read 120, one subtracts 5 for damage, the other adds 30 for a found pallet. The second write overwrites the first, and the store ends at 150 instead of 145. Nothing in the data says that a write was lost.

Both problems come from the same cause: the store forgets old values the moment it writes new ones, and it records no order that clients can refer to.

## Context and forces

- **Long reads need a stable view.** Reports, backups, and multi-key reads must see one consistent state, while writes continue.
- **Readers should not block writers.** Locking 40,000 keys for minutes is not an option for a live inventory.
- **Concurrent writers need conflict detection.** A writer must be able to say "apply this only if nobody changed the key since I read it".
- **Replicas and watchers need order.** Followers, caches, and change subscribers need to know which update is newer and what they have missed.
- **Storage is finite.** Keeping every version forever grows without bound, so old versions must be garbage collected without breaking readers that still need them.
- **Versions must be comparable across keys.** A snapshot spans many keys, so the version has to be a store-wide order, not a per-key counter.

## Solution

Change the storage key from `key` to the pair `(key, version)`. Every write creates a new entry with the next version from a store-wide counter (in a single-leader system, often the log index; in a multi-node system, a [Hybrid Logical Clock](../hybrid-logical-clock/) timestamp or a [Lamport Clock](../lamport-clock/)). Old entries stay until garbage collection removes them.

The participants are:

- **Version source**: produces increasing versions. A single leader can use a counter or its log index. Distributed systems use clock-based timestamps so that nodes can assign versions without coordination.
- **Versioned store**: holds entries ordered by key and then by version, so that "latest version of key K at or below V" is a fast lookup in a sorted structure (a skip list, B-tree, or log-structured merge tree).
- **Reader**: reads the latest version, or reads at a snapshot version V, seeing every key as it was at V.
- **Conditional writer**: writes with an expected version and fails if the key has a newer one, which is compare-and-set.
- **Compactor**: removes versions older than the oldest snapshot anyone still needs, a [Low-Water Mark](../low-water-mark/).

A delete is a write too: it stores a tombstone version, so a snapshot taken before the delete still sees the old value.

## Structure

```mermaid
flowchart LR
    W[Writer] -->|put stock:A:SKU-42 = 110| VS[Version source]
    VS -->|version 205| S[(Versioned store)]
    subgraph S2[Entries for stock:A:SKU-42]
        V1["v101 = 120"]
        V2["v205 = 110"]
        V3["v318 = 140"]
    end
    S --- S2
    R1[Report at snapshot 300] -->|latest at or below 300| V2
    R2[Current read] -->|latest| V3
    C[Compactor] -.->|drop below low-water mark| V1
```

Each write to `stock:A:SKU-42` adds an entry. A report that started at snapshot 300 sees version 205 for every read, even after version 318 is written. A current read sees 318. The compactor removes version 101 once no active snapshot is older than 205, because version 205 then answers every read that 101 used to.

## Example

The store below keeps versions per key in sorted order, supports snapshot reads, compare-and-set, tombstones, and compaction below a low-water mark.

```typescript
type Version = number;

interface Entry<V> {
  version: Version;
  value: V | undefined; // undefined marks a delete (tombstone)
}

export class VersionConflictError extends Error {
  constructor(public readonly key: string, public readonly expected: Version, public readonly actual: Version) {
    super(`${key}: expected version ${expected}, found ${actual}`);
    this.name = "VersionConflictError";
  }
}

export class VersionedStore<V> {
  private readonly data = new Map<string, Entry<V>[]>(); // each list sorted by version
  private currentVersion: Version = 0;

  get latestVersion(): Version {
    return this.currentVersion;
  }

  put(key: string, value: V | undefined, expectedVersion?: Version): Version {
    const versions = this.data.get(key) ?? [];
    const latest = versions.at(-1)?.version ?? 0;
    if (expectedVersion !== undefined && expectedVersion !== latest) {
      throw new VersionConflictError(key, expectedVersion, latest);
    }
    const version = ++this.currentVersion;
    versions.push({ version, value });
    this.data.set(key, versions);
    return version;
  }

  delete(key: string, expectedVersion?: Version): Version {
    return this.put(key, undefined, expectedVersion);
  }

  get(key: string, atVersion: Version = this.currentVersion): { value: V; version: Version } | undefined {
    const versions = this.data.get(key);
    if (!versions) return undefined;
    // Binary search for the last entry with version <= atVersion.
    let lo = 0;
    let hi = versions.length - 1;
    let found: Entry<V> | undefined;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const entry = versions[mid]!;
      if (entry.version <= atVersion) {
        found = entry;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return found && found.value !== undefined ? { value: found.value, version: found.version } : undefined;
  }

  *scan(prefix: string, atVersion: Version): Generator<[string, V]> {
    const keys = [...this.data.keys()].filter((k) => k.startsWith(prefix)).sort();
    for (const key of keys) {
      const hit = this.get(key, atVersion);
      if (hit) yield [key, hit.value];
    }
  }

  // Keep, for each key, the newest version at or below the low-water mark and everything newer.
  compact(lowWaterMark: Version): number {
    let removed = 0;
    for (const [key, versions] of this.data) {
      const keepFrom = versions.findLastIndex((e) => e.version <= lowWaterMark);
      if (keepFrom > 0) {
        versions.splice(0, keepFrom);
        removed += keepFrom;
      }
      const first = versions[0];
      if (versions.length === 1 && first && first.value === undefined && first.version <= lowWaterMark) {
        this.data.delete(key);
        removed++;
      }
    }
    return removed;
  }
}
```

The inventory service uses snapshots for the report and compare-and-set for operator corrections.

```typescript
const stock = new VersionedStore<number>();
stock.put("stock:A:SKU-42", 120);
stock.put("stock:B:SKU-42", 40);

// The report pins a snapshot before it starts.
const snapshot = stock.latestVersion;

// A transfer of 10 units happens while the report runs.
stock.put("stock:A:SKU-42", 110);
stock.put("stock:B:SKU-42", 50);

let total = 0;
for (const [, units] of stock.scan("stock:", snapshot)) total += units;
console.log(`total at snapshot ${snapshot}: ${total}`); // 160, never 150 or 170

// Two operators read the same version and both try to correct it.
const seen = stock.get("stock:A:SKU-42")!;
stock.put("stock:A:SKU-42", seen.value - 5, seen.version); // succeeds
try {
  stock.put("stock:A:SKU-42", seen.value + 30, seen.version); // stale version
} catch (error) {
  if (error instanceof VersionConflictError) {
    const fresh = stock.get("stock:A:SKU-42")!;
    stock.put("stock:A:SKU-42", fresh.value + 30, fresh.version); // reapply on the fresh value
  }
}
console.log(stock.get("stock:A:SKU-42")?.value); // 135

// Once the report finishes, old versions can go.
stock.compact(stock.latestVersion);
```

The report sees both warehouses as of the same version, so the transfer is either entirely before or entirely after it. The second operator's write fails loudly instead of silently erasing the first, and the retry applies the change to the current value. Compaction keeps the newest version of each key and drops the rest.

## When to use

- Clients need consistent multi-key reads (reports, backups, exports) while writes continue, without locking.
- Concurrent writers must detect conflicts with compare-and-set rather than overwrite each other.
- Followers or caches need to say "I have everything up to version N", and clients need to read at or after a version, as in [Follower Reads](../follower-reads/).
- Clients watch keys for changes and must resume from the last version they saw without missing updates.
- You implement snapshot isolation or MVCC transactions in a storage engine.

## When to not use

- The data is a single counter or flag updated at a very high rate, and nobody reads old values. Version history then costs memory and compaction work for no benefit.
- Replicas accept writes independently and you need to detect concurrent updates rather than order them. A single version number cannot express "these two happened concurrently"; use a [Version Vector](../version-vector/).
- The business needs a queryable history of what was true when, with valid-time ranges. That is a [Temporal Table](../temporal-table/) or bitemporal model at the application level, not storage-level versions that compaction will delete.
- You need the full history of changes as the source of truth. That is [Event Sourcing](../event-sourcing/), which stores the events rather than successive values.
- A row-level version column for optimistic locking in an existing relational database is enough. That is [Optimistic Offline Lock](../optimistic-offline-lock/), which keeps one value plus a version, not many values.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Readers never block writers, and writers never block readers | Storage grows until compaction removes old versions |
| Consistent snapshots across many keys | Compaction must respect the oldest active snapshot, which needs tracking |
| Compare-and-set detects lost updates | Long-running readers pin old versions and bloat storage |
| Versions give replicas, caches, and watchers a common order | A store-wide version source can become a coordination point |
| Natural basis for watch APIs and change streams | Reads must search versions, which costs more than a plain lookup |

The central tension is history against space. The more versions you keep, the longer snapshots can live, the further back watchers can resume, and the more conflicts you can detect, but the more storage and compaction work you pay for. Set a retention policy explicitly, such as "keep versions for the last hour" or "keep everything above the oldest open snapshot", and make long readers either finish within it or fail clearly when their snapshot has been compacted away. etcd, for example, returns an error when a client asks for a revision that has been compacted.

## Implementation notes

- **Versioned Value versus Version Vector.** A versioned value uses one totally ordered version per write. A [Version Vector](../version-vector/) keeps one counter per replica to detect concurrent writes in leaderless or multi-leader systems. Use versioned values when a leader or a clock provides a total order.
- **Versioned Value versus Optimistic Offline Lock.** An [Optimistic Offline Lock](../optimistic-offline-lock/) stores a version alongside a single current value, only to detect conflicts. Versioned values keep the old values too, which enables snapshot reads.
- **Choosing the version source.** In a single-leader system, the [Replicated Log](../replicated-log/) index is a natural version because it is already a total order. In a multi-leader or multi-region system, use [Hybrid Logical Clock](../hybrid-logical-clock/) timestamps; Spanner uses TrueTime timestamps with a [Clock-Bound Wait](../clock-bound-wait/).
- **Key encoding.** Storage engines often encode `(key, version)` as one binary key with the version inverted (for example, max minus version), so that the newest version sorts first and a seek finds it immediately.
- **Tombstones.** Deletes must be versions, or snapshot reads before the delete would wrongly see nothing. Drop tombstones only once they fall below the low-water mark.
- **Watches.** With versioned values, a watch is "give me every change to these keys after version N". See [State Watch](../state-watch/).
- **Testing.** Property-based tests work well: generate random sequences of puts and deletes, take snapshots at random points, and check that every snapshot read matches a model that replays the operations up to that version.

## Known uses

- etcd keeps a multiversion key space with a store-wide revision; clients can read at a revision, watch from a revision, and compact old revisions.
- PostgreSQL implements MVCC by keeping multiple row versions, with `VACUUM` removing those no transaction can see.
- Google Bigtable stores multiple timestamped versions per cell and garbage collects by count or age.
- Google Spanner and CockroachDB store values with timestamps and serve snapshot reads at a timestamp.
- Apache ZooKeeper keeps a version number per znode for conditional updates, though not old values.

## Related patterns

- [Version Vector](../version-vector/): detects concurrent updates across replicas, where a single version cannot.
- [Lamport Clock](../lamport-clock/) and [Hybrid Logical Clock](../hybrid-logical-clock/): sources of versions in multi-node systems.
- [Follower Reads](../follower-reads/): uses versions to serve reads at or after a client's last-seen version.
- [Low-Water Mark](../low-water-mark/): decides which old versions compaction may remove.
- [Optimistic Offline Lock](../optimistic-offline-lock/): uses a version for conflict detection only.
- [Temporal Table](../temporal-table/): application-level history with time ranges.
- [Event Sourcing](../event-sourcing/): keeps the changes themselves as the record of truth.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Versioned Value", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/versioned-value.html>
- Philip A. Bernstein and Nathan Goodman, "Multiversion Concurrency Control: Theory and Algorithms", *ACM Transactions on Database Systems*, 1983.
- Fay Chang and others, "Bigtable: A Distributed Storage System for Structured Data", OSDI, 2006. <https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- James C. Corbett and others, "Spanner: Google's Globally-Distributed Database", OSDI, 2012. <https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 7, "Transactions". <https://dataintensive.net/>
- etcd documentation, "Data model". <https://etcd.io/docs/v3.5/learning/data_model/>
- PostgreSQL documentation, "Concurrency Control: Introduction". <https://www.postgresql.org/docs/current/mvcc-intro.html>
- Wikipedia, "Multiversion concurrency control". <https://en.wikipedia.org/wiki/Multiversion_concurrency_control>
