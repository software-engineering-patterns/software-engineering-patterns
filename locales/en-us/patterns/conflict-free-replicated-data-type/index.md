---
title: Conflict-Free Replicated Data Type
slug: conflict-free-replicated-data-type
category: distributed-systems
kind: pattern
summary: Model replicated state as a data type whose concurrent updates always merge to the same result, so replicas can update independently and still converge without coordination.
aliases:
  - CRDT
  - Convergent Replicated Data Type
  - Commutative Replicated Data Type
tags:
  - replication
  - eventual-consistency
  - offline-first
  - collaboration
  - data-structures
related:
  - multi-leader-replication
  - leaderless-replication
  - version-vector
  - gossip-dissemination
  - lamport-clock
  - hybrid-logical-clock
  - optimistic-concurrency-control
---

# Conflict-Free Replicated Data Type

## Summary

A conflict-free replicated data type (CRDT) is a data structure, such as a counter, set, map, or text sequence, designed so that replicas can apply updates locally without coordination and still reach the same state once they have seen the same updates. Merging is built into the type and is mathematically guaranteed to converge, so there is no conflict-resolution step to get wrong.

## Also known as

CRDT. Shapiro and colleagues distinguish two styles: convergent replicated data types (CvRDTs), which ship whole states and merge them, and commutative replicated data types (CmRDTs), which ship operations that commute. Both are called CRDTs.

## Intent

Let any replica accept writes at any time, including while offline, and guarantee that all replicas converge to the same correct value without locks, consensus, or application-specific conflict handlers.

## Problem

A retail chain runs point-of-sale terminals in each store. The network to headquarters drops several times a week, and the business rule is clear: the tills must keep selling. Each terminal needs a local, writable copy of two things: the count of units sold per product (for replenishment) and the set of active promotional codes, which managers add and remove at any store.

With [Multi-Leader Replication](../multi-leader-replication/) and last writer wins, both go wrong. Store A sells 3 units of a product and Store B sells 5 while disconnected; both write their new totals, the later timestamp wins, and headquarters thinks 5 units were sold instead of 8. A manager in Store A removes the code SPRING10 while a manager in Store B, unaware, adds SUMMER15; whole-set last writer wins keeps one store's set and erases the other's change.

You could write a custom merge function for each record type, but custom merges are notoriously easy to get subtly wrong: they must give the same answer regardless of the order in which updates arrive, and regardless of whether an update arrives twice.

## Context and forces

- **Writes must succeed locally.** Offline clients, edge devices, and multi-region deployments cannot wait for coordination.
- **Updates arrive in any order, possibly duplicated.** Gossip, retries, and reconnecting devices all reorder and repeat messages.
- **Merges must converge.** Every replica that has seen the same updates must reach the same state, or the system drifts apart forever.
- **Intent must survive.** Converging is not enough; "8 units sold" is correct and "5 units sold" is convergent but wrong.
- **Metadata costs space.** Tracking who did what to reach a correct merge adds per-replica or per-element overhead.
- **Not every invariant can be merged.** "Stock never below zero" needs coordination; no data type can enforce it locally.

## Solution

Pick, or design, a data type whose merge has three properties. For state-based CRDTs, the merge function must be:

- **[Commutative](https://en.wikipedia.org/wiki/Commutative_property)**: merge(a, b) equals merge(b, a), so arrival order does not matter.
- **Associative**: merge(merge(a, b), c) equals merge(a, merge(b, c)), so grouping does not matter.
- **[Idempotent](https://en.wikipedia.org/wiki/Idempotence)**: merge(a, a) equals a, so duplicates do not matter.

Formally, the states form a join [semilattice](https://en.wikipedia.org/wiki/Semilattice) and merge computes the least upper bound. Every local update must move the state "upward" in that lattice. Under those conditions, any two replicas that have received the same set of updates, in any order and any number of times, hold the same state. Shapiro and colleagues call this strong eventual consistency.

The catalog of proven types is the practical value of the pattern:

- **G-Counter** (grow-only counter): one slot per replica; each replica increments only its own slot; merge takes the per-slot maximum; the value is the sum.
- **PN-Counter**: two G-Counters, one for increments and one for decrements; the value is their difference.
- **LWW-Register**: a single value with a timestamp; merge keeps the higher timestamp. Use it only where losing a concurrent write is acceptable.
- **MV-Register** (multi-value register): keeps all concurrent values, like siblings, for the application to choose.
- **OR-Set** (observed-remove set): each add gets a unique tag; a remove deletes only the tags it has observed. A concurrent add therefore survives a remove ("add wins").
- **Sequence CRDTs** (RGA, Logoot, and the structures inside Yjs and Automerge): ordered lists for collaborative text editing.
- **Maps** of any of the above, merged key by key.

The participants are:

- **Replicas**: each holds a full copy of the CRDT state and updates it locally.
- **CRDT type**: defines the state, the local update operations, the query function, and the merge.
- **Dissemination**: any channel that eventually delivers every state or operation to every replica, such as [Gossip Dissemination](../gossip-dissemination/), a message broker, or sync on reconnect.

## Structure

```mermaid
flowchart LR
    subgraph StoreA[Store A terminal]
      A1["sold: {A:3, B:0}"]
    end
    subgraph StoreB[Store B terminal]
      B1["sold: {A:0, B:5}"]
    end
    subgraph HQ[Headquarters]
      H["merge = per-slot max: {A:3, B:5}, value 8"]
    end
    A1 -->|sync when online| H
    B1 -->|sync when online| H
    H -->|merged state| A1
    H -->|merged state| B1
```

Each terminal increments only its own slot in a G-Counter while offline. Whenever states meet, in any direction, any order, and any number of times, they merge by taking the per-slot maximum. Every replica ends up with the same state and the correct total of 8.

## Example

The following TypeScript implements a PN-Counter for units sold (allowing refunds as decrements) and an OR-Set for promotion codes. States are plain JSON so they can be stored and sent over the wire as is.

```typescript
type ReplicaId = string;

// ---- PN-Counter ----
export interface PNCounterState {
  inc: Record<ReplicaId, number>;
  dec: Record<ReplicaId, number>;
}

export const PNCounter = {
  empty(): PNCounterState {
    return { inc: {}, dec: {} };
  },
  increment(s: PNCounterState, replica: ReplicaId, by = 1): PNCounterState {
    if (by < 0) throw new RangeError("use decrement for negative amounts");
    return { ...s, inc: { ...s.inc, [replica]: (s.inc[replica] ?? 0) + by } };
  },
  decrement(s: PNCounterState, replica: ReplicaId, by = 1): PNCounterState {
    if (by < 0) throw new RangeError("use increment for negative amounts");
    return { ...s, dec: { ...s.dec, [replica]: (s.dec[replica] ?? 0) + by } };
  },
  value(s: PNCounterState): number {
    const sum = (m: Record<ReplicaId, number>) => Object.values(m).reduce((a, b) => a + b, 0);
    return sum(s.inc) - sum(s.dec);
  },
  merge(a: PNCounterState, b: PNCounterState): PNCounterState {
    return { inc: maxMerge(a.inc, b.inc), dec: maxMerge(a.dec, b.dec) };
  },
};

function maxMerge(a: Record<ReplicaId, number>, b: Record<ReplicaId, number>): Record<ReplicaId, number> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

// ---- OR-Set (add-wins) ----
export interface ORSetState {
  adds: Record<string, string[]>; // element -> unique tags of adds
  removed: string[];               // tags whose adds were observed and removed
}

export const ORSet = {
  empty(): ORSetState {
    return { adds: {}, removed: [] };
  },
  add(s: ORSetState, element: string, replica: ReplicaId): ORSetState {
    const tag = `${replica}:${crypto.randomUUID()}`;
    return { ...s, adds: { ...s.adds, [element]: [...(s.adds[element] ?? []), tag] } };
  },
  remove(s: ORSetState, element: string): ORSetState {
    // Remove only the tags this replica has seen; concurrent adds elsewhere survive.
    return { ...s, removed: [...new Set([...s.removed, ...(s.adds[element] ?? [])])] };
  },
  has(s: ORSetState, element: string): boolean {
    const removed = new Set(s.removed);
    return (s.adds[element] ?? []).some((tag) => !removed.has(tag));
  },
  values(s: ORSetState): string[] {
    return Object.keys(s.adds).filter((e) => ORSet.has(s, e)).sort();
  },
  merge(a: ORSetState, b: ORSetState): ORSetState {
    const adds: Record<string, string[]> = { ...a.adds };
    for (const [element, tags] of Object.entries(b.adds)) {
      adds[element] = [...new Set([...(adds[element] ?? []), ...tags])];
    }
    return { adds, removed: [...new Set([...a.removed, ...b.removed])] };
  },
};
```

Here two store terminals diverge while offline and then sync. The order of merging does not matter, and merging twice changes nothing.

```typescript
interface TerminalState {
  unitsSold: Record<string, PNCounterState>; // sku -> counter
  promoCodes: ORSetState;
}

function mergeTerminal(a: TerminalState, b: TerminalState): TerminalState {
  const unitsSold: Record<string, PNCounterState> = { ...a.unitsSold };
  for (const [sku, counter] of Object.entries(b.unitsSold)) {
    unitsSold[sku] = PNCounter.merge(unitsSold[sku] ?? PNCounter.empty(), counter);
  }
  return { unitsSold, promoCodes: ORSet.merge(a.promoCodes, b.promoCodes) };
}

const shared: TerminalState = {
  unitsSold: { "SKU-1001": PNCounter.empty() },
  promoCodes: ORSet.add(ORSet.empty(), "SPRING10", "hq"),
};

// Offline in Store A: sell 3, a manager retires SPRING10.
const storeA = structuredClone(shared);
storeA.unitsSold["SKU-1001"] = PNCounter.increment(storeA.unitsSold["SKU-1001"], "store-a", 3);
storeA.promoCodes = ORSet.remove(storeA.promoCodes, "SPRING10");

// Offline in Store B: sell 5, refund 1, a manager adds SUMMER15.
const storeB = structuredClone(shared);
storeB.unitsSold["SKU-1001"] = PNCounter.increment(storeB.unitsSold["SKU-1001"], "store-b", 5);
storeB.unitsSold["SKU-1001"] = PNCounter.decrement(storeB.unitsSold["SKU-1001"], "store-b", 1);
storeB.promoCodes = ORSet.add(storeB.promoCodes, "SUMMER15", "store-b");

// Back online: sync both ways.
const atA = mergeTerminal(storeA, storeB);
const atB = mergeTerminal(storeB, mergeTerminal(storeB, storeA)); // duplicate delivery is harmless

console.log(PNCounter.value(atA.unitsSold["SKU-1001"]), ORSet.values(atA.promoCodes)); // 7 [ 'SUMMER15' ]
console.log(PNCounter.value(atB.unitsSold["SKU-1001"]), ORSet.values(atB.promoCodes)); // 7 [ 'SUMMER15' ]
```

Both terminals report 7 net units and the same set of codes. Had Store B concurrently re-added SPRING10, it would have come back, because its new tag was never observed by Store A's remove. That "add wins" behavior is a semantic choice of the OR-Set, and you should choose types whose semantics match what your users expect.

## When to use

- Clients must write while offline and sync later, as in mobile apps, point-of-sale systems, and field devices.
- Multi-region or [Multi-Leader Replication](../multi-leader-replication/) where you want conflicts resolved correctly by construction.
- Collaborative editing of documents, whiteboards, or to-do lists, where each user is a replica.
- Counters, sets, flags, and maps that many replicas update concurrently: likes, presence, view counts, feature toggles.
- [Leaderless Replication](../leaderless-replication/) stores where siblings would otherwise need hand-written merges.

## When to not use

- You need invariants across replicas: uniqueness, non-negative balances, "sell at most 100 tickets". A CRDT can count sales, but it cannot stop the 101st. Use coordination, such as a single leader, consensus, or escrow-style reservations.
- The data is updated in one place by one writer. Plain [Primary-Replica Replication](../primary-replica-replication/) is simpler.
- Your desired merge semantics do not match any proven type, and inventing a new CRDT is riskier than coordinating.
- The metadata overhead is unacceptable, for example a set with millions of elements and tombstones on a small device.
- Users would be confused by automatic merges and expect to be told about conflicts; consider keeping siblings or using [Optimistic Concurrency Control](../optimistic-concurrency-control/) instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Convergence is guaranteed, not hoped for | Only some data shapes have well-understood CRDTs |
| Local writes with no coordination, ideal for offline and multi-region | Cannot enforce global invariants |
| Tolerates reordered and duplicated delivery | Metadata and tombstones grow with replicas and history |
| Removes hand-written, error-prone merge code | Merge semantics (add wins, last writer wins) may surprise users |
| Composable: maps of counters, sets of registers, and so on | Garbage collection of tombstones needs some coordination after all |

The central tension is between freedom and expressiveness. CRDTs give you writes anywhere and convergence for free, but only for operations that can be made to commute. The moment a rule depends on what other replicas are doing right now, such as a limit, a uniqueness check, or a balance, the type cannot help, and you are back to coordination. Use CRDTs for the large part of most systems that can be merged, and coordinate only the small part that cannot.

## Implementation notes

- **Use a library.** Automerge, Yjs, Riak data types, and Akka Distributed Data have production-tested implementations. Sequence CRDTs in particular are hard to write correctly and efficiently.
- **Prove the merge laws in tests.** Property-based tests that check commutativity, associativity, and idempotence on random states catch most bugs in custom types.
- **Use delta-state CRDTs for large states.** Shipping whole states every time is wasteful; delta CRDTs ship only the recent changes while keeping the state-based merge.
- **Plan for tombstones.** OR-Set removals and deleted text characters leave metadata. Compact it only when every replica has seen the removal, which needs a causal-stability check, typically using a [Version Vector](../version-vector/).
- **Replica IDs must be unique and stable.** Reusing an ID after a device reset can make a G-Counter undercount.
- **Timestamps in LWW types need care.** Prefer a [Hybrid Logical Clock](../hybrid-logical-clock/) or [Lamport Clock](../lamport-clock/) to wall-clock time.

## Known uses

- Riak offered counters, sets, maps, and flags as built-in CRDT data types.
- Redis Enterprise Active-Active databases use CRDTs to replicate across regions.
- Automerge and Yjs provide CRDTs for collaborative and local-first applications.
- Akka Distributed Data replicates CRDTs across a cluster.
- Phoenix Presence in the Elixir Phoenix framework tracks online users with a CRDT.

## Related patterns

- [Multi-Leader Replication](../multi-leader-replication/): the topology where CRDTs remove most conflict-resolution code.
- [Leaderless Replication](../leaderless-replication/): CRDTs merge the siblings that quorum stores keep.
- [Version Vector](../version-vector/): closely related causal metadata; G-Counters and version vectors share the same shape.
- [Gossip Dissemination](../gossip-dissemination/): a natural way to spread CRDT states between replicas.
- [Lamport Clock](../lamport-clock/) and [Hybrid Logical Clock](../hybrid-logical-clock/): timestamps for LWW registers and sequence identifiers.
- [Optimistic Concurrency Control](../optimistic-concurrency-control/): the alternative when you prefer to detect and reject conflicts instead of merging them.

## References and further reading

- Marc Shapiro, Nuno Preguiça, Carlos Baquero, and Marek Zawirski, "Conflict-Free Replicated Data Types", Stabilization, Safety, and Security of Distributed Systems (SSS 2011), Lecture Notes in Computer Science 6976, Springer, 2011. <https://doi.org/10.1007/978-3-642-24550-3_29>
- Marc Shapiro, Nuno Preguiça, Carlos Baquero, and Marek Zawirski, "A Comprehensive Study of Convergent and Commutative Replicated Data Types", INRIA Research Report RR-7506, 2011. <https://inria.hal.science/inria-00555588>
- Martin Kleppmann and Alastair R. Beresford, "A Conflict-Free Replicated JSON Datatype", IEEE Transactions on Parallel and Distributed Systems, 2017. <https://arxiv.org/abs/1608.03960>
- Martin Kleppmann, Adam Wiggins, Peter van Hardenberg, and Mark McGranaghan, "Local-First Software: You Own Your Data, in Spite of the Cloud", Onward! 2019. <https://www.inkandswitch.com/local-first/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 5, "Replication", section "Handling Write Conflicts". <https://dataintensive.net/>
- CRDT.tech, a community index of CRDT papers and implementations. <https://crdt.tech/>
- Automerge documentation. <https://automerge.org/>
- Yjs documentation. <https://yjs.dev/>
- Wikipedia, "Conflict-free replicated data type". <https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type>
