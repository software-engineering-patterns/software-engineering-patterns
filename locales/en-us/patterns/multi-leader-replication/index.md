---
title: Multi-Leader Replication
slug: multi-leader-replication
category: distributed-systems
kind: pattern
summary: Let several nodes accept writes independently and replicate their changes to each other asynchronously, detecting and resolving the conflicts that result.
aliases:
  - Multi-Master Replication
  - Active-Active Replication
  - Multi-Primary Replication
tags:
  - replication
  - databases
  - geo-distribution
  - offline-first
  - conflict-resolution
related:
  - primary-replica-replication
  - leaderless-replication
  - conflict-free-replicated-data-type
  - version-vector
  - hybrid-logical-clock
  - lamport-clock
  - change-data-capture
---

# Multi-Leader Replication

## Summary

In multi-leader replication, more than one node accepts writes. Each leader applies writes locally, acknowledges them at once, and forwards them asynchronously to the other leaders. Because two leaders can change the same record at the same time, the system needs a deliberate way to detect and resolve conflicts.

## Also known as

Multi-master replication, active-active replication, and multi-primary replication. Offline-capable client apps that sync later are a special case, where every device is a leader.

## Intent

Keep writes fast and available in every location, even when locations are far apart or temporarily disconnected, by giving each location its own leader and reconciling their histories after the fact.

## Problem

A logistics company runs a dispatch system for warehouses in Frankfurt, Chicago, and Singapore. With [Primary-Replica Replication](../primary-replica-replication/) the primary sits in Chicago. A dispatcher in Singapore who reassigns a truck waits about 200 milliseconds for every write to cross the Pacific and back, and a screen that saves ten fields feels sluggish. Worse, when the trans-Pacific link degrades, Singapore cannot write at all, and trucks sit idle.

The company wants each region to write locally at local latency, and to keep working when another region is unreachable. That means each region needs its own leader. The cost shows up on the day a Frankfurt dispatcher and a Chicago dispatcher both edit shipment 4417 within the same second: one sets the delivery window to Tuesday, the other changes the carrier. Both writes succeed locally. When the changes cross, each region holds a different version, and something has to decide what the shipment looks like.

## Context and forces

- **Write latency across distance.** The speed of light makes cross-continent round trips cost tens to hundreds of milliseconds; local writes cost a few.
- **Availability during partitions.** A region that can write only through another region goes down with the link between them. The [CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem) says you must choose between availability and consistency while partitioned.
- **Conflicts are inevitable.** If two leaders accept writes to the same key without coordinating, sometimes they will disagree. The only question is how you resolve that.
- **Some invariants need coordination.** "Each seat is sold once" cannot be guaranteed by leaders that do not talk before acknowledging.
- **Clocks drift.** Resolving conflicts by wall-clock timestamp is tempting and silently loses data when clocks disagree.
- **Operational complexity.** Replication topologies, loops, schema changes, and conflict monitoring all become your problem.

## Solution

Run a leader in each location (data center, region, or device). Each leader is often itself a primary with its own local replicas. Clients write to their nearest leader. The leader commits locally, then sends the change, tagged with enough metadata to recognize concurrency, to every other leader through a replication channel. Each receiving leader decides whether the incoming change supersedes, is superseded by, or conflicts with its current state.

Detecting conflicts needs causal metadata. A [version vector](https://en.wikipedia.org/wiki/Version_vector) records, per leader, how many updates to a record that leader has seen. If one vector is greater than or equal to the other in every position, one version descends from the other and there is no conflict. If each is ahead in some position, the writes were concurrent.

Resolving conflicts has a menu of options, from crude to careful:

- **Avoid them.** Route all writes for a given record to one "home" leader (for example, a customer's home region). This is the most effective strategy, and it fails only when the home changes or is unreachable.
- **Last writer wins (LWW).** Pick the version with the highest timestamp and discard the other. Simple and convergent, but it silently drops concurrent writes.
- **Field-level merge.** Merge record fields independently, so that a carrier change and a delivery-window change both survive.
- **Data-type merge.** Use a [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/) whose merge is defined to be correct for that kind of value, such as a set or counter.
- **Record and defer.** Keep both versions as siblings and let application code or a person choose later.

The participants are:

- **Leaders**: accept writes locally and exchange changes.
- **Replication channel**: carries changes between leaders, usually built from the database log or [Change Data Capture](../change-data-capture/).
- **Causal metadata**: version vectors, or [Hybrid Logical Clock](../hybrid-logical-clock/) timestamps for ordering.
- **Conflict resolver**: the policy that turns concurrent versions into one.

## Structure

```mermaid
sequenceDiagram
    participant FRA as Frankfurt leader
    participant CHI as Chicago leader
    Note over FRA: set window = Tue
    Note over CHI: set carrier = DHL
    FRA->>CHI: change {window}, vector {FRA:3, CHI:5}
    CHI->>FRA: change {carrier}, vector {FRA:2, CHI:6}
    Note over CHI: vectors concurrent, merge fields
    Note over FRA: vectors concurrent, merge fields
    Note over FRA,CHI: both hold window = Tue, carrier = DHL
```

Both leaders start from the same version of shipment 4417 and accept a local write. Each sends its change with its version vector. On arrival, neither vector dominates the other, so each leader runs the same deterministic merge, and both converge on the same result. The key property is that the resolver is deterministic and gives the same answer regardless of which change arrives first.

## Example

This TypeScript code is the receiving side of a replication channel for shipments. It compares version vectors, applies changes that descend from the local version, ignores stale ones, and merges concurrent ones field by field. For fields edited on both sides it uses a hybrid logical timestamp, with the leader ID as a tiebreaker, so every leader picks the same winner.

```typescript
type LeaderId = string;
type VersionVector = Record<LeaderId, number>;

interface FieldVersion<T> {
  value: T;
  hlc: number;        // hybrid logical clock timestamp of the last write to this field
  writer: LeaderId;
}

interface Shipment {
  id: string;
  vector: VersionVector;
  fields: {
    carrier: FieldVersion<string>;
    deliveryWindow: FieldVersion<string>;
    status: FieldVersion<"booked" | "in-transit" | "delivered">;
  };
}

type Ordering = "before" | "after" | "equal" | "concurrent";

export function compare(a: VersionVector, b: VersionVector): Ordering {
  let aAhead = false;
  let bAhead = false;
  for (const leader of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[leader] ?? 0;
    const y = b[leader] ?? 0;
    if (x > y) aAhead = true;
    if (y > x) bAhead = true;
  }
  if (aAhead && bAhead) return "concurrent";
  if (aAhead) return "after";
  if (bAhead) return "before";
  return "equal";
}

function mergeVectors(a: VersionVector, b: VersionVector): VersionVector {
  const out: VersionVector = { ...a };
  for (const [leader, n] of Object.entries(b)) out[leader] = Math.max(out[leader] ?? 0, n);
  return out;
}

function newerField<T>(a: FieldVersion<T>, b: FieldVersion<T>): FieldVersion<T> {
  if (a.hlc !== b.hlc) return a.hlc > b.hlc ? a : b;
  return a.writer > b.writer ? a : b; // deterministic tiebreak
}

export function applyRemote(local: Shipment | undefined, remote: Shipment): { result: Shipment; conflict: boolean } {
  if (!local) return { result: remote, conflict: false };

  switch (compare(local.vector, remote.vector)) {
    case "before":
      return { result: remote, conflict: false };
    case "after":
    case "equal":
      return { result: local, conflict: false };
    case "concurrent": {
      const fields = {
        carrier: newerField(local.fields.carrier, remote.fields.carrier),
        deliveryWindow: newerField(local.fields.deliveryWindow, remote.fields.deliveryWindow),
        status: newerField(local.fields.status, remote.fields.status),
      };
      return {
        result: { id: local.id, vector: mergeVectors(local.vector, remote.vector), fields },
        conflict: true,
      };
    }
  }
}
```

The consumer that runs in each region reads changes from the other regions' change streams and applies them:

```typescript
interface ShipmentStore {
  get(id: string): Promise<Shipment | undefined>;
  put(shipment: Shipment): Promise<void>;
}

interface ConflictLog {
  record(entry: { shipmentId: string; local?: Shipment; remote: Shipment; merged: Shipment }): Promise<void>;
}

export async function onRemoteChange(store: ShipmentStore, conflicts: ConflictLog, remote: Shipment) {
  const local = await store.get(remote.id);
  const { result, conflict } = applyRemote(local, remote);
  if (result !== local) await store.put(result);
  if (conflict) {
    // Merged automatically, but keep evidence so you can audit how often this happens.
    await conflicts.record({ shipmentId: remote.id, local, remote, merged: result });
  }
}
```

Two details matter. The local leader increments its own entry in the vector on every local write, which is what lets the receiver tell "descends from" apart from "concurrent with". And because `applyRemote` is deterministic and does not depend on arrival order, all three regions converge even when changes arrive in different orders. In production, the `get` and `put` pair must be atomic against local writes (a transaction or a compare-and-set on the vector), or a local write can slip in between them.

## When to use

- Users in several regions need low-latency writes, and cross-region round trips are too slow.
- Each location must keep accepting writes while disconnected from the others, such as stores, ships, field devices, or offline-first mobile apps.
- Most records have a natural home (a customer, a tenant, a document owner), so true conflicts are rare.
- The data has merge semantics you can define: sets, counters, independent fields, append-only logs.
- Collaborative editing, where each client is effectively a leader, and merging is the product.

## When to not use

- You need invariants that span writers, such as unique usernames, non-negative balances, or seat inventory. Leaders that do not coordinate cannot enforce these; use a single leader or consensus for that data.
- All users are in one region. [Primary-Replica Replication](../primary-replica-replication/) gives you availability with none of the conflict handling.
- You would resolve every conflict with last writer wins and nobody has accepted that some writes will be lost.
- Your database's multi-leader support is an add-on that the team has never operated; the failure modes are subtle and the tooling is often weak.
- You want availability during node failures within one region. [Leaderless Replication](../leaderless-replication/) or consensus-based replication handles that with fewer moving parts.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Local write latency in every location | Concurrent writes conflict and must be resolved |
| Each location keeps writing during network partitions | Cross-location invariants cannot be enforced |
| Tolerates the loss of a whole data center | Conflict resolution logic is subtle and hard to test |
| Supports offline clients and collaborative editing | Replication topology, loops, and schema changes add operational burden |
| Changes propagate in the background, decoupling regions | Readers in different regions see different data for a while |

The central tension is between availability and agreement. Every leader acknowledges writes without asking the others, which is exactly what makes the system fast and partition tolerant, and exactly why it can never promise that everyone agrees right now. You buy availability with conflicts. Keep the bill small by avoiding conflicts through home-region routing, shrinking what can conflict to independent fields, and using data types whose merges are correct by construction.

## Implementation notes

- **Prefer conflict avoidance.** Routing each record's writes to its home leader eliminates most conflicts; true multi-leader writes then only happen during failover.
- **Avoid wall-clock last writer wins.** Clock skew between leaders can make an older write win. Use a [Hybrid Logical Clock](../hybrid-logical-clock/) or a [Lamport Clock](../lamport-clock/) plus a tiebreaker if you must pick a winner.
- **Track causality per record.** A [Version Vector](../version-vector/) per record is what separates "newer" from "concurrent".
- **Prevent replication loops.** In circular or all-to-all topologies, tag each change with its origin and the leaders it has passed through, so no leader applies or forwards the same change twice.
- **Deletes need tombstones.** If you remove a record outright, a late concurrent update can resurrect it. Keep a tombstone until every leader has seen the delete.
- **Count conflicts.** Log every automatic merge. A rising conflict rate often means a routing bug sends a customer's writes to the wrong region.
- **Test with partitions.** Inject delays and reorder changes in tests; check that all leaders converge on the same state.

## Known uses

- Azure Cosmos DB with multi-region writes offers last-writer-wins and custom conflict resolution policies.
- Apache CouchDB replicates between peers in any direction and keeps conflicting revisions for the application to resolve; PouchDB brings the same model to browsers.
- MySQL Group Replication supports a multi-primary mode.
- EDB Postgres Distributed (formerly BDR) provides multi-master PostgreSQL replication.
- Collaborative editors such as Google Docs-style applications treat each client as a leader and merge through operational transformation or CRDTs.

## Related patterns

- [Primary-Replica Replication](../primary-replica-replication/): one leader orders every write, so there are no conflicts; the default choice.
- [Leaderless Replication](../leaderless-replication/): no leaders at all; clients write to a quorum, and conflicts are handled with similar causal metadata.
- [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/): data types whose merges always converge, ideal for multi-leader data.
- [Version Vector](../version-vector/): the causal metadata that tells concurrent writes from sequential ones.
- [Hybrid Logical Clock](../hybrid-logical-clock/): timestamps that respect causality while staying close to wall-clock time, for deterministic tiebreaks.
- [Lamport Clock](../lamport-clock/): the simplest logical clock for total ordering of events.
- [Change Data Capture](../change-data-capture/): a common way to build the replication channel between leaders.

## References and further reading

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 5, "Replication", section "Multi-Leader Replication". <https://dataintensive.net/>
- Douglas B. Terry, Marvin M. Theimer, Karin Petersen, Alan J. Demers, Mike J. Spreitzer, and Carl H. Hauser, "Managing Update Conflicts in Bayou, a Weakly Connected Replicated Storage System", Proceedings of the 15th ACM Symposium on Operating Systems Principles (SOSP), 1995.
- Yasushi Saito and Marc Shapiro, "Optimistic Replication", ACM Computing Surveys 37(1), 2005.
- Microsoft, "Conflict resolution types and resolution policies", Azure Cosmos DB documentation. <https://learn.microsoft.com/en-us/azure/cosmos-db/conflict-resolution-policies>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; the "Version Vector" pattern is online at martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/version-vector.html>
- Martin Kleppmann, Adam Wiggins, Peter van Hardenberg, and Mark McGranaghan, "Local-First Software: You Own Your Data, in Spite of the Cloud", Onward! 2019. <https://www.inkandswitch.com/local-first/>
- Wikipedia, "Multi-master replication". <https://en.wikipedia.org/wiki/Multi-master_replication>
- Wikipedia, "Optimistic replication". <https://en.wikipedia.org/wiki/Optimistic_replication>
