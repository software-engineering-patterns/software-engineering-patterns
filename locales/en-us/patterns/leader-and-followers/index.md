---
title: Leader and Followers
slug: leader-and-followers
category: distributed-systems
kind: pattern
summary: Have one node in a cluster accept and order all updates, and have the other nodes copy its decisions, so the cluster keeps a single consistent history.
aliases:
  - Leader-Follower
  - Single Leader
tags:
  - replication
  - consensus
  - coordination
  - distributed-systems
related:
  - leader-election
  - replicated-log
  - high-water-mark
  - heartbeat
  - generation-clock
  - quorum
  - primary-replica-replication
  - follower-reads
---

# Leader and Followers

## Summary

In a cluster that must agree on one sequence of updates, one node is chosen as the leader. It is the only node that accepts writes; it orders them in its log and streams them to the other nodes, the followers, which apply them in the same order. When the leader fails, the followers notice and choose a new one. The result is the simplicity of one decision-maker with the resilience of several copies.

## Also known as

Leader-Follower, Single Leader. Database literature often says primary and secondary (or replica) for the same roles. Do not confuse it with the Leader/Followers concurrency pattern from *Pattern-Oriented Software Architecture, Volume 2*, in which threads in a pool take turns waiting for I/O events: same name, unrelated problem.

## Intent

Give a replicated system exactly one place where conflicting updates are ordered, while keeping enough copies of the data that losing any single node, including the leader, loses nothing that was acknowledged.

## Problem

An order-management cluster runs on three nodes so that one can fail without an outage. Two customers try to buy the last unit of a limited-edition jacket at the same moment. Customer A's request lands on node 1; customer B's lands on node 3. Each node checks its local copy, sees one unit left, and accepts the order. A few milliseconds later they exchange updates and discover that the jacket has been sold twice.

You could have every node ask every other node before accepting a write, but that multiplies messages, and it does not settle what happens when two nodes ask at the same time. You could put a lock service in front, but then the lock service itself needs replication and failover. What the cluster needs is for every update to pass through one point that decides the order, and for that point to be replaceable when it fails.

## Context and forces

- **Conflicting writes need a single order.** "Reserve the last jacket" twice can only be resolved if someone decides which came first.
- **Every node can fail.** Including whichever node is doing the deciding.
- **Networks partition.** A node that cannot reach the others may still be running and still believe it is in charge.
- **Latency matters.** Coordinating every write with every node is slow; coordinating with a majority is the practical minimum for safety.
- **Reads are more frequent than writes.** It is tempting to serve reads from any node, which raises questions about staleness.
- **Simplicity matters.** Multi-leader and leaderless designs exist, but they push conflict resolution onto the application.

## Solution

Select one node as leader through [Leader Election](../leader-election/). All other nodes are followers. Then:

1. **Clients send writes to the leader.** A follower that receives a write rejects it and tells the client who the leader is, or forwards it.
2. **The leader appends the write to its [Write-Ahead Log](../write-ahead-log/)** with the next index and the current generation (term or epoch).
3. **The leader replicates the entry to its followers.** Each follower checks that the entry comes from a leader of the current or a newer generation, that its own log matches the leader's up to the previous index, and then appends.
4. **Once a [Quorum](../quorum/) has the entry, it is committed.** The leader advances its [High-Water Mark](../high-water-mark/), applies the entry, and answers the client.
5. **The leader sends regular [Heartbeat](../heartbeat/) messages**, usually empty replication requests that also carry the high-water mark.
6. **Followers that miss heartbeats for an election timeout start an election** for the next generation. A leader that hears of a higher generation steps down immediately.

The participants are:

- **Leader**: accepts writes, orders them, replicates them, decides when they are committed.
- **Followers**: store and apply the leader's log, monitor its heartbeats, and redirect clients.
- **Generation**: a number that increases with each new leader, attached to every message, so stale leaders are recognized and ignored. See [Generation Clock](../generation-clock/).
- **Client**: finds the leader, retries elsewhere on redirect or failure.

Replication can be push-based (the leader sends entries, as in Raft) or pull-based (followers fetch from the leader, as in Kafka). The pattern is the same either way: one node decides, the rest follow.

## Structure

```mermaid
flowchart LR
    C1[Client A] -->|write| L
    C2[Client B] -->|write| F2
    F2 -.->|"redirect: leader is node-1"| C2
    subgraph Cluster, generation 5
      L["node-1<br/>leader"]
      F1["node-2<br/>follower"]
      F2["node-3<br/>follower"]
    end
    L -->|append entries + high-water mark| F1
    L -->|append entries + high-water mark| F2
    F1 -.->|ack| L
    F2 -.->|ack| L
```

Client A writes to the leader directly. Client B reaches a follower, which redirects it to node-1. The leader replicates entries and heartbeats to both followers and counts acknowledgments; with three nodes, one follower acknowledgment plus the leader's own copy is a majority. If node-1 goes silent, node-2 or node-3 starts an election for generation 6.

## Example

This node handles both roles for an order service. It redirects writes when it is a follower, replicates with a generation check when it is the leader, and calls out to an election module when heartbeats stop. The election itself is covered in [Leader Election](../leader-election/).

```typescript
export type OrderCommand =
  | { type: "place-order"; orderId: string; sku: string; quantity: number }
  | { type: "cancel-order"; orderId: string };

export interface LogEntry {
  index: number;
  generation: number;
  command: OrderCommand;
}

export interface AppendRequest {
  generation: number;
  leaderId: string;
  prevIndex: number;
  prevGeneration: number;
  entries: LogEntry[];
  highWaterMark: number;
}

export interface AppendResponse {
  generation: number;
  success: boolean;
  matchIndex: number;
}

export interface PeerTransport {
  append(peerId: string, request: AppendRequest): Promise<AppendResponse>;
}

export class NotLeaderError extends Error {
  constructor(readonly leaderHint: string | undefined) {
    super("Not the leader" + (leaderHint ? "; try " + leaderHint : ""));
    this.name = "NotLeaderError";
  }
}

export class ClusterNode {
  role: "leader" | "follower" = "follower";
  generation = 0;
  leaderId: string | undefined;
  highWaterMark = 0;
  private readonly log: LogEntry[] = [];
  private readonly matchIndex = new Map<string, number>();
  private lastHeartbeatAt: number;

  constructor(
    readonly id: string,
    private readonly peers: readonly string[],
    private readonly transport: PeerTransport,
    private readonly electionTimeoutMs: number,
    private readonly startElection: (nextGeneration: number) => void,
    private readonly now: () => number = Date.now,
  ) {
    this.lastHeartbeatAt = now();
  }

  /** Client entry point for writes. */
  async submit(command: OrderCommand): Promise<LogEntry> {
    if (this.role !== "leader") throw new NotLeaderError(this.leaderId);
    const entry: LogEntry = { index: this.log.length + 1, generation: this.generation, command };
    this.log.push(entry); // a real node appends durably here
    await this.replicateUntilMajority(entry.index);
    return entry;
  }

  /** Called by the election module once this node has won. */
  becomeLeader(generation: number): void {
    this.role = "leader";
    this.generation = generation;
    this.leaderId = this.id;
    for (const peer of this.peers) this.matchIndex.set(peer, 0);
  }

  /** Follower side of replication and heartbeats. */
  handleAppend(request: AppendRequest): AppendResponse {
    if (request.generation < this.generation) {
      return { generation: this.generation, success: false, matchIndex: 0 }; // stale leader
    }
    this.generation = request.generation;
    this.role = "follower";
    this.leaderId = request.leaderId;
    this.lastHeartbeatAt = this.now();

    const prev = this.log[request.prevIndex - 1];
    if (request.prevIndex > 0 && prev?.generation !== request.prevGeneration) {
      return { generation: this.generation, success: false, matchIndex: Math.min(this.log.length, request.prevIndex - 1) };
    }
    for (const entry of request.entries) {
      const existing = this.log[entry.index - 1];
      if (existing?.generation === entry.generation) continue; // already have it
      if (existing) this.log.length = entry.index - 1; // conflicting suffix from an old leader
      this.log.push(entry);
    }
    const lastNew = request.prevIndex + request.entries.length;
    this.highWaterMark = Math.max(this.highWaterMark, Math.min(request.highWaterMark, lastNew));
    return { generation: this.generation, success: true, matchIndex: lastNew };
  }

  /** Called on a timer: leaders send heartbeats, followers watch for silence. */
  tick(): void {
    if (this.role === "leader") {
      void this.replicateUntilMajority(this.log.length).catch(() => undefined);
    } else if (this.now() - this.lastHeartbeatAt > this.electionTimeoutMs) {
      this.lastHeartbeatAt = this.now();
      this.startElection(this.generation + 1);
    }
  }

  private replicateUntilMajority(index: number): Promise<void> {
    const needed = Math.floor((this.peers.length + 1) / 2); // acks needed besides our own
    if (needed === 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let acks = 0;
      let failures = 0;
      for (const peer of this.peers) {
        this.replicateTo(peer)
          .then((matched) => {
            if (matched >= index && ++acks === needed) {
              this.highWaterMark = Math.max(this.highWaterMark, index);
              resolve();
            } else if (matched < index && ++failures > this.peers.length - needed) {
              reject(new Error("Could not reach a majority for entry " + index));
            }
          })
          .catch((error: unknown) => {
            if (++failures > this.peers.length - needed) reject(error);
          });
      }
    });
  }

  private async replicateTo(peer: string): Promise<number> {
    const from = this.matchIndex.get(peer) ?? 0;
    const response = await this.transport.append(peer, {
      generation: this.generation,
      leaderId: this.id,
      prevIndex: from,
      prevGeneration: this.log[from - 1]?.generation ?? 0,
      entries: this.log.slice(from),
      highWaterMark: this.highWaterMark,
    });
    if (response.generation > this.generation) {
      this.role = "follower"; // a newer leader exists: step down
      this.generation = response.generation;
      this.leaderId = undefined;
      throw new NotLeaderError(undefined);
    }
    this.matchIndex.set(peer, response.matchIndex);
    return response.success ? response.matchIndex : -1;
  }
}
```

Clients keep a hint of the current leader and follow redirects. A bounded number of attempts keeps a cluster in the middle of an election from turning into an infinite loop.

```typescript
type NodeDirectory = Map<string, Pick<ClusterNode, "submit">>;

export async function placeOrder(
  nodes: NodeDirectory,
  command: OrderCommand,
  startWith: string,
): Promise<LogEntry> {
  let target: string | undefined = startWith;
  for (let attempt = 0; attempt < 5; attempt++) {
    const node = target ? nodes.get(target) : undefined;
    const candidate = node ?? [...nodes.values()][attempt % nodes.size]!;
    try {
      return await candidate.submit(command);
    } catch (error) {
      if (!(error instanceof NotLeaderError)) throw error;
      target = error.leaderHint;
      await new Promise((r) => setTimeout(r, 50 * 2 ** attempt)); // election may be in progress
    }
  }
  throw new Error("No leader available for order " + command.orderId);
}
```

The example leaves out durable storage, retries of individual followers, and applying committed entries to the order state, each of which has its own catalog entry. Its point is the shape: writes go through one node, every message carries a generation, and anything from an older generation is refused.

## When to use

- Several nodes hold copies of the same data and updates can conflict, so they need a single order.
- You build a coordination service, metadata store, or replicated state machine that must remain consistent across failures.
- You partition data and need one authority per partition, as Kafka does per topic partition.
- Writes are moderate in volume and can be funneled through one node (per partition) without becoming a bottleneck.
- You want clients to see linearizable writes without resolving conflicts in application code.

## When to not use

- Nodes must accept writes while disconnected from each other, as in multi-region active-active or offline-first applications. Use [Multi-Leader Replication](../multi-leader-replication/) or a [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/).
- Availability under partition matters more than a single order, and per-key conflicts are acceptable: [Leaderless Replication](../leaderless-replication/) avoids failover pauses entirely.
- You only need read replicas of a database with asynchronous copying and manual or tool-driven failover. That is [Primary-Replica Replication](../primary-replica-replication/), a narrower, database-specific arrangement with no quorum commit.
- Only one instance should run a task, and no data is replicated. [Leader Election](../leader-election/) on its own is enough.
- Write volume exceeds what one node can handle. Partition first, then apply the pattern per partition.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One node orders writes, so conflicts cannot arise | The leader is a throughput bottleneck for writes |
| Committed data survives the loss of any minority | No writes are accepted during an election, typically for a second or more |
| Simple mental model for clients and operators | Clients need leader discovery and redirect handling |
| Followers provide redundancy and can serve reads | Follower reads can be stale unless extra steps are taken |
| Generations make stale leaders harmless | Requires a majority to be reachable; a minority side of a partition stops |

The central tension is between consistency and availability under failure, the trade-off the [CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem) names. Funneling writes through one leader that needs a majority gives you a single, linearizable history, and costs you write availability whenever the leader is being replaced or the majority is unreachable. Tune election timeouts to keep that window short without triggering elections on every network hiccup, and partition data so that one leader's failure affects only a slice of it.

## Implementation notes

- **Attach the generation to everything.** Requests, responses, and stored entries. A node that sees a higher generation adopts it and steps down; one that sees a lower generation rejects the message.
- **Check log consistency, not just generation.** The `prevIndex` and `prevGeneration` check is what guarantees followers' logs are prefixes of the leader's.
- **Randomize election timeouts.** Raft uses randomized timeouts so that followers do not all start elections at once and split the vote.
- **Leaders can be wrong about being leaders.** A partitioned leader may keep accepting writes it can never commit. It must not answer reads from its own state as if they were current unless it has recently confirmed its leadership with a majority or holds a [Lease](../lease/).
- **Batch and pipeline.** Send several entries per request and do not wait for one round trip to finish before starting the next; see the catalog's Request Batch and Request Pipeline entries.
- **Test with fault injection.** Partition the leader, pause it with a debugger or `SIGSTOP`, and resume it later. Tools such as Jepsen have found real bugs in many production systems this way.

## Known uses

- Raft-based systems such as etcd, HashiCorp Consul, CockroachDB, and TiKV elect a leader per group and replicate its log to followers.
- Apache ZooKeeper's ensemble has a leader that orders all writes through the Zab protocol.
- Apache Kafka elects a leader replica per partition; followers fetch from it, and the controller tracks which replicas are in sync. In KRaft mode the controllers themselves form a Raft-style quorum.
- MongoDB replica sets have one primary that accepts writes and secondaries that replicate its operation log.

## Related patterns

- [Leader Election](../leader-election/): how the leader is chosen and replaced.
- [Replicated Log](../replicated-log/): the leader's log as copied to followers, with consensus rules on top.
- [High-Water Mark](../high-water-mark/): how the leader decides an entry is committed and tells followers.
- [Heartbeat](../heartbeat/): how followers know the leader is alive.
- [Generation Clock](../generation-clock/): distinguishes current leaders from stale ones.
- [Quorum](../quorum/): the majority that must hold an entry before it counts.
- [Primary-Replica Replication](../primary-replica-replication/): the database-replication relative, usually asynchronous and without quorum commit.
- [Follower Reads](../follower-reads/): serving reads from followers, and what that does to consistency.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapter "Leader and Followers". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Leader and Followers", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/leader-follower.html>
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 5, "Replication". <https://dataintensive.net/>
- Patrick Hunt, Mahadev Konar, Flavio Junqueira, and Benjamin Reed, "ZooKeeper: Wait-free Coordination for Internet-scale Systems", USENIX Annual Technical Conference, 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Flavio Junqueira, Benjamin Reed, and Marco Serafini, "Zab: High-performance broadcast for primary-backup systems", IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), 2011.
- Apache Kafka documentation, "Replication" design section. <https://kafka.apache.org/documentation/>
- MongoDB documentation, "Replication". <https://www.mongodb.com/docs/manual/replication/>
- Douglas Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000 (for the unrelated concurrency pattern of the same name).
