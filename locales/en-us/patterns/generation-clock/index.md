---
title: Generation Clock
slug: generation-clock
category: distributed-systems
kind: pattern
summary: Number each leadership period with a monotonically increasing generation, persist it, and attach it to every message so that nodes can reject requests from a leader that has already been replaced.
aliases:
  - Epoch
  - Term
  - Leader epoch
tags:
  - leadership
  - consensus
  - distributed-systems
  - split-brain
related:
  - leader-election
  - leader-and-followers
  - fencing-token
  - lease
  - heartbeat
  - lamport-clock
  - replicated-log
  - quorum
---

# Generation Clock

## Summary

A generation clock is a single counter that goes up by one every time a cluster gets a new leader. The leader stamps every request it sends with its generation, and every other node remembers the highest generation it has seen and refuses anything older. A leader that was paused, partitioned, or simply slow to notice its own replacement is then harmless: the moment it speaks, its stale generation gives it away and the cluster tells it to step down.

## Also known as

Epoch (ZooKeeper's Zab, Kafka's controller epoch and leader epoch), term (Raft), ballot number or proposal number (Paxos, in a related role). The name "Generation Clock" comes from Unmesh Joshi's catalog.

## Intent

Detect and neutralize stale leaders by giving each leadership period a unique, ordered identity that all nodes can compare cheaply and that survives restarts.

## Problem

Imagine a replicated order-event log with three nodes. Node A is the leader and replicates every new order to B and C. A long [garbage collection](https://en.wikipedia.org/wiki/Garbage_collection_(computer_science)) pause freezes A for twelve seconds. B and C stop receiving [heartbeats](../heartbeat/), decide A is dead, and elect B as the new leader. B starts accepting orders.

Then A wakes up. From A's point of view, nothing happened: its last instruction was "replicate order 9001 to followers", so it does. C receives an append request from A and an append request from B for the same log position. Which one should it accept?

Without extra information, C cannot tell. Both claim to be the leader. If C accepts A's write, it may overwrite an order that B has already acknowledged to a customer. Asking "who is the leader?" through timestamps does not help either: A's and B's wall clocks disagree, and A's clock did not stop during its pause. What C needs is a value that says which leader is newer, independent of clocks and of what any one node believes about itself.

## Context and forces

- **Leaders can be replaced without knowing it.** Pauses, partitions, and slow networks let an old leader keep acting after the cluster has moved on.
- **Wall clocks cannot order leadership.** [Clock drift](https://en.wikipedia.org/wiki/Clock_drift) and time synchronization adjustments make timestamps unreliable for this.
- **The check must be cheap.** It runs on every request a follower receives.
- **Restarts must not reset history.** A node that restarts and forgets the current generation could accept a stale leader again.
- **Only leadership changes matter here.** You do not need to order every event, only to tell one leadership period from the next.

## Solution

Keep an integer, the generation, on every node, and store it durably. Whenever a node starts an election or becomes leader, it increments the generation beyond any value it has seen and persists the new value before using it. A node that wins an election through a [Quorum](../quorum/) of votes therefore holds a generation that no earlier leader ever had.

Every message from a leader carries its generation. Every recipient applies three rules:

1. **Lower than mine**: reject, and reply with my current generation so the sender learns it is stale.
2. **Higher than mine**: adopt the new generation, persist it, and if I was a leader or candidate, step down to follower.
3. **Equal to mine**: process normally.

The deposed leader, on receiving a rejection carrying a higher generation, steps down immediately. Data written by the log can also be tagged with the generation that produced it, which helps followers find and truncate entries written by a leader that never got them committed.

The participants are:

- **Generation**: a monotonically increasing integer, stored durably on each node.
- **Leader**: obtains a fresh generation on election and attaches it to every request.
- **Followers**: compare incoming generations with their own and reject stale ones.
- **Election mechanism**: decides which node gets the new generation; see [Leader Election](../leader-election/).

The generation clock is a narrow cousin of the [Lamport Clock](../lamport-clock/). Both are logical counters that order things without wall time, but a Lamport clock ticks on every event to order all of them, while a generation ticks only when leadership changes, to order leaders.

## Structure

```mermaid
sequenceDiagram
    participant A as Node A (old leader)
    participant B as Node B
    participant C as Node C
    Note over A,C: generation 4, A is leader
    Note over A: long GC pause
    B->>C: request vote, generation 5
    C-->>B: vote granted, C now at generation 5
    Note over B: B is leader in generation 5
    B->>C: append(order 9001), generation 5
    C-->>B: ok
    Note over A: A resumes
    A->>C: append(order 9001), generation 4
    C-->>A: rejected, current generation is 5
    Note over A: A steps down to follower
```

B's election moves the cluster to generation 5. C persists 5 as soon as it votes. When A wakes and sends a request from generation 4, C rejects it and tells A the current generation. A learns it has been replaced and becomes a follower, without any node needing to consult a clock.

## Example

The example shows one replica of the order-event log. The generation is loaded from durable storage on start and saved before it is used, so a crash cannot make the node forget it.

```typescript
interface OrderEvent {
  orderId: string;
  type: "placed" | "paid" | "shipped";
  generation: number; // the leadership period that wrote this entry
}

interface GenerationStore {
  load(): Promise<number>;
  save(generation: number): Promise<void>; // must be durable (fsync) before resolving
}

interface AppendRequest {
  leaderId: string;
  generation: number;
  entries: Omit<OrderEvent, "generation">[];
}

type AppendResponse =
  | { ok: true; generation: number }
  | { ok: false; generation: number; reason: "stale-generation" };

export class StaleLeaderError extends Error {
  constructor(readonly currentGeneration: number) {
    super(`leadership lost: cluster is at generation ${currentGeneration}`);
    this.name = "StaleLeaderError";
  }
}

export class OrderLogReplica {
  private role: "leader" | "follower" = "follower";
  private readonly log: OrderEvent[] = [];

  private constructor(
    readonly id: string,
    private generation: number,
    private readonly store: GenerationStore,
  ) {}

  static async open(id: string, store: GenerationStore): Promise<OrderLogReplica> {
    return new OrderLogReplica(id, await store.load(), store);
  }

  get currentGeneration(): number {
    return this.generation;
  }

  // Called when this node starts an election; votes are collected elsewhere.
  async nextGenerationForElection(): Promise<number> {
    const next = this.generation + 1;
    await this.store.save(next);
    this.generation = next;
    return next;
  }

  becomeLeader(wonGeneration: number): void {
    if (wonGeneration !== this.generation) throw new StaleLeaderError(this.generation);
    this.role = "leader";
  }

  async handleAppend(request: AppendRequest): Promise<AppendResponse> {
    if (request.generation < this.generation) {
      return { ok: false, generation: this.generation, reason: "stale-generation" };
    }
    if (request.generation > this.generation) {
      await this.adopt(request.generation);
    }
    for (const entry of request.entries) this.log.push({ ...entry, generation: request.generation });
    return { ok: true, generation: this.generation };
  }

  async replicate(
    entries: Omit<OrderEvent, "generation">[],
    followers: { send(request: AppendRequest): Promise<AppendResponse> }[],
  ): Promise<void> {
    if (this.role !== "leader") throw new StaleLeaderError(this.generation);
    const request: AppendRequest = { leaderId: this.id, generation: this.generation, entries };
    const responses = await Promise.allSettled(followers.map((f) => f.send(request)));

    for (const result of responses) {
      if (result.status === "fulfilled" && !result.value.ok && result.value.generation > this.generation) {
        await this.adopt(result.value.generation);
        throw new StaleLeaderError(result.value.generation);
      }
    }
    for (const entry of entries) this.log.push({ ...entry, generation: this.generation });
  }

  private async adopt(generation: number): Promise<void> {
    await this.store.save(generation); // persist before acting on it
    this.generation = generation;
    this.role = "follower";
  }
}
```

Here is the scenario from the problem, played out against the class. A real system would also wait for a quorum of acknowledgments before committing, which this example leaves to [Leader and Followers](../leader-and-followers/).

```typescript
declare function fileStore(path: string): GenerationStore;

const c = await OrderLogReplica.open("node-c", fileStore("/var/lib/orders/c/generation"));

// B won the election for generation 5 and replicates first.
const fromB = await c.handleAppend({
  leaderId: "node-b",
  generation: 5,
  entries: [{ orderId: "9001", type: "placed" }],
});
console.log(fromB); // { ok: true, generation: 5 }

// A wakes from its pause, still believing it leads generation 4.
const fromA = await c.handleAppend({
  leaderId: "node-a",
  generation: 4,
  entries: [{ orderId: "9001", type: "paid" }],
});
console.log(fromA); // { ok: false, generation: 5, reason: "stale-generation" }
```

When A's `replicate` call sees that response, it adopts generation 5, becomes a follower, and throws `StaleLeaderError`, which its request handlers turn into a "not leader, retry against node-b" reply to clients.

## When to use

- A cluster elects a leader, and an old leader might keep acting after it has been replaced.
- Followers must decide, per message, whether to obey the sender.
- You replicate a log and need to tell entries written under one leader from entries written under another, to truncate conflicting entries after failover.
- Controllers or coordinators hand out assignments (partitions, shards, jobs), and assignments from a deposed controller must be ignored.
- Clients cache "who is the leader" and need a cheap way to learn their cache is stale.

## When to not use

- There is no leader. Peer-to-peer systems that accept writes anywhere need per-replica history, such as a [Version Vector](../version-vector/), not a single leadership counter.
- You need to order ordinary events, not leadership periods; that is a [Lamport Clock](../lamport-clock/) or [Hybrid Logical Clock](../hybrid-logical-clock/).
- The resource being protected is outside the cluster (a file store, a payment API) and does not understand your generation numbers. Pass the number as a [Fencing Token](../fencing-token/) and make the resource check it.
- You cannot store the counter durably. A generation that resets on restart breaks the guarantee; fix storage first.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Detects stale leaders without trusting any clock | Requires a durable write on every generation change |
| A single integer comparison per message, cheap and easy to log | Only protects components that check the generation |
| Deposed leaders learn quickly and step down on their own | A partitioned old leader can still serve stale reads until it hears from the cluster |
| Tagging data with generations simplifies log reconciliation after failover | Elections that keep failing burn generations and can mask instability |
| Works with any election mechanism | Gives no ordering of events within a generation |

The central tension is that a generation clock is purely reactive. It cannot stop an old leader from acting; it only ensures that every node that hears from the old leader ignores it. Anything the old leader does without contacting a node that knows the new generation (serving reads from local state, calling an external API) slips through. Close that gap by combining generations with a [Lease](../lease/) that the old leader must hold to serve reads, and with fencing tokens at external resources.

## Implementation notes

- **Persist before you use.** Save a new generation durably before sending any message that carries it, and before acknowledging a request that raised it.
- **Reply with your generation on rejection.** That is how a stale leader learns it is stale.
- **Followers adopt higher generations from any message,** including votes and heartbeats, not only append requests.
- **Tag log entries.** Raft stores the term with each entry; on conflict, a follower truncates entries whose term does not match the leader's.
- **Generations are per group.** In a partitioned system, each partition's replica group has its own generation; Kafka keeps a leader epoch per partition and a separate controller epoch for the controller.
- **Clients can carry it too.** Including the generation in client-visible metadata lets clients detect a leader change and refresh their routing.
- **Test with injected pauses.** Freeze the leader's process in a test cluster and confirm that its writes are rejected when it resumes.

## Known uses

- Raft calls the generation a "term"; every RPC carries it, and a node that sees a higher term reverts to follower. etcd, Consul, and TiKV use Raft.
- Apache ZooKeeper's Zab protocol uses an epoch, embedded in the high 32 bits of every transaction ID (zxid).
- Apache Kafka uses a controller epoch to reject commands from a stale controller and a per-partition leader epoch to reconcile replica logs after leader changes.
- Paxos proposers use ballot numbers so that acceptors can refuse proposals from superseded rounds.

## Related patterns

- [Leader Election](../leader-election/): decides who leads; the generation clock tells everyone which election was most recent.
- [Leader and Followers](../leader-and-followers/): the replication structure whose messages carry the generation.
- [Fencing Token](../fencing-token/): the same idea applied at an external resource, usually issued by a lock service.
- [Lease](../lease/): bounds how long a leader may act without confirmation; complements the generation's after-the-fact rejection.
- [Heartbeat](../heartbeat/): leader heartbeats carry the generation, which is often how a stale leader learns of its replacement.
- [Lamport Clock](../lamport-clock/): a logical clock for all events rather than for leadership changes.
- [Replicated Log](../replicated-log/): tags each entry with its generation to resolve conflicts after failover.
- [Quorum](../quorum/): guarantees that only one candidate can win a given generation.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapter "Generation Clock". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Generation Clock", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/generation.html>
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", USENIX Annual Technical Conference, 2014. Section 5.1 introduces terms. <https://raft.github.io/raft.pdf>
- Leslie Lamport, "Paxos Made Simple", *ACM SIGACT News* 32(4), 2001.
- Flavio P. Junqueira, Benjamin C. Reed, and Marco Serafini, "Zab: High-performance broadcast for primary-backup systems", Proceedings of the IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), 2011.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapters 8 and 9 on fencing tokens and epoch numbers. <https://dataintensive.net/>
- Apache Kafka documentation. <https://kafka.apache.org/documentation/>
- Wikipedia, "Raft (algorithm)". <https://en.wikipedia.org/wiki/Raft_(algorithm)>
