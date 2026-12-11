---
title: Quorum
slug: quorum
category: distributed-systems
kind: pattern
summary: Require a minimum number of replicas, chosen so that any two such groups overlap, to acknowledge a decision before the system treats it as made.
aliases:
  - Majority quorum
  - Quorum consensus
tags:
  - replication
  - consistency
  - fault-tolerance
  - distributed-systems
related:
  - leaderless-replication
  - leader-and-followers
  - paxos
  - replicated-log
  - leader-election
  - high-water-mark
  - versioned-value
  - two-phase-commit
---

# Quorum

## Summary

A quorum is the smallest number of nodes that must agree before a cluster acts on a decision, sized so that any two quorums share at least one node. The classic choice is a majority: with five replicas, three must acknowledge a write before it counts, and any later majority is guaranteed to include at least one node that saw it. Quorums let a replicated system keep working when some nodes are down while still preventing two halves of a partitioned cluster from making conflicting decisions.

## Also known as

Majority quorum, quorum consensus. When replicas carry different numbers of votes, Gifford's original name is weighted voting.

## Intent

Make a decision durable and visible to every later decision without waiting for every replica, and guarantee that two disconnected groups of nodes can never both believe they have the authority to decide.

## Problem

Suppose you store warehouse stock levels on three replicas in three availability zones, so losing a zone does not lose the data. The simplest rule, "write to all three and wait for all three", means one slow or failed zone stops every write. The opposite rule, "write to any one and return", is fast and always available, but a reader who happens to ask a different replica sees the old stock count, and after a network partition both sides keep accepting writes that contradict each other. A warehouse that sells the last unit twice has a customer service problem, not a theoretical one.

You need a rule in between: wait for enough replicas that a reader is guaranteed to find the latest write, and few enough that one or two failures do not stop the system. You also need the rule to settle leadership disputes: during a [network partition](https://en.wikipedia.org/wiki/Network_partition), at most one side may elect a leader, or you end up in [split-brain](https://en.wikipedia.org/wiki/Split-brain_(computing)) with two leaders accepting writes.

## Context and forces

- **Availability wants small groups.** The fewer acknowledgments you wait for, the more failures you tolerate and the lower your latency.
- **Consistency wants overlap.** A read only finds the latest write if the set of nodes it asks intersects the set that acknowledged the write.
- **Tail latency is set by the slowest member you wait for.** Waiting for the fastest majority hides one slow replica; waiting for all exposes it.
- **Partitions are inevitable.** Any rule must still give a single answer when the cluster splits in two.
- **Cluster size costs money.** Tolerating more failures takes more replicas: `2f + 1` nodes to survive `f` crash failures with majorities.
- **Reads and writes have different mixes.** A read-heavy workload may prefer small read quorums and large write quorums, or the reverse.

## Solution

Assign each operation a quorum size and only treat it as complete once that many distinct nodes have acknowledged it. With `N` replicas, a write quorum `W`, and a read quorum `R`, choose the sizes so that:

- `W + R > N`: every read quorum overlaps every write quorum, so a read sees at least one copy of the latest acknowledged write.
- `W > N / 2`: any two write quorums overlap, so two conflicting writes cannot both be acknowledged without one of them being visible to the other.

A majority, `floor(N / 2) + 1`, satisfies both for reads and writes, which is why consensus protocols such as [Paxos](../paxos/) and Raft use it for leader election and log replication. The overlap is a direct application of the [pigeonhole principle](https://en.wikipedia.org/wiki/Pigeonhole_principle): two groups each larger than half of `N` cannot fit into `N` nodes without sharing one.

The participants are:

- **Replicas**: the nodes that store data or cast votes.
- **Coordinator**: the client library, proxy, or leader that sends a request to replicas and counts responses.
- **Quorum policy**: the values of `N`, `R`, and `W` (or vote weights) and the rule for picking which replicas to ask.
- **Version**: every stored value carries a version, so the coordinator can tell which of the responses it received is newest. See [Versioned Value](../versioned-value/).

Quorum is a building block, not a whole protocol. In [Leader and Followers](../leader-and-followers/), the leader counts follower acknowledgments to decide when an entry is committed, and advances its [High-Water Mark](../high-water-mark/) accordingly. In [Leaderless Replication](../leaderless-replication/), clients or coordinators count replica responses directly. In [Leader Election](../leader-election/), a candidate needs votes from a quorum to win.

## Structure

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant A as Replica A
    participant B as Replica B
    participant D as Replica C (slow)
    C->>A: put(sku-42, 17, v8)
    C->>B: put(sku-42, 17, v8)
    C->>D: put(sku-42, 17, v8)
    A-->>C: ack
    B-->>C: ack
    Note over C: W = 2 reached, write succeeds
    D-->>C: ack (late, ignored)
    C->>A: get(sku-42)
    C->>D: get(sku-42)
    A-->>C: 17 @ v8
    D-->>C: 17 @ v8
    Note over C: R = 2 reached, return newest version
```

With `N = 3`, `W = 2`, and `R = 2`, the coordinator sends every request to all replicas and returns as soon as enough have answered. The write succeeds once A and B acknowledge it. A later read that happens to reach A and C still includes A, which holds version 8, so the coordinator returns it. If C had answered with an older version, the coordinator would also write version 8 back to C (read repair).

## Example

The example is a coordinator for stock levels replicated across three zones. The heart of it is a helper that resolves as soon as `needed` calls succeed and fails as soon as a quorum has become impossible.

```typescript
interface Versioned<T> {
  value: T;
  version: number; // assigned by the writer, for example from a Lamport or hybrid clock
}

interface Replica<T> {
  readonly id: string;
  put(key: string, entry: Versioned<T>): Promise<void>;
  get(key: string): Promise<Versioned<T> | undefined>;
}

export class QuorumNotReachedError extends Error {
  constructor(
    readonly needed: number,
    readonly succeeded: number,
    readonly failures: readonly unknown[],
  ) {
    super(`quorum not reached: needed ${needed}, got ${succeeded}`);
    this.name = "QuorumNotReachedError";
  }
}

function awaitQuorum<T>(calls: Promise<T>[], needed: number, timeoutMs: number): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const results: T[] = [];
    const failures: unknown[] = [];
    let done = false;

    const finish = (error?: Error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve([...results]);
    };
    const timer = setTimeout(
      () => finish(new QuorumNotReachedError(needed, results.length, failures)),
      timeoutMs,
    );

    for (const call of calls) {
      call.then(
        (result) => {
          results.push(result);
          if (results.length >= needed) finish();
        },
        (error: unknown) => {
          failures.push(error);
          if (calls.length - failures.length < needed) {
            finish(new QuorumNotReachedError(needed, results.length, failures));
          }
        },
      );
    }
  });
}

interface QuorumPolicy {
  writeQuorum: number;
  readQuorum: number;
  timeoutMs: number;
}

export class QuorumStore<T> {
  constructor(
    private readonly replicas: readonly Replica<T>[],
    private readonly policy: QuorumPolicy,
  ) {
    const n = replicas.length;
    if (policy.writeQuorum + policy.readQuorum <= n) throw new Error("R + W must exceed N");
    if (policy.writeQuorum * 2 <= n) throw new Error("W must be a majority of N");
  }

  async write(key: string, entry: Versioned<T>): Promise<void> {
    const calls = this.replicas.map((r) => r.put(key, entry));
    await awaitQuorum(calls, this.policy.writeQuorum, this.policy.timeoutMs);
  }

  async read(key: string): Promise<Versioned<T> | undefined> {
    const calls = this.replicas.map(async (replica) => ({ replica, entry: await replica.get(key) }));
    const responses = await awaitQuorum(calls, this.policy.readQuorum, this.policy.timeoutMs);

    let newest: Versioned<T> | undefined;
    for (const { entry } of responses) {
      if (entry && (!newest || entry.version > newest.version)) newest = entry;
    }
    if (newest) this.repair(key, newest, responses);
    return newest;
  }

  private repair(
    key: string,
    newest: Versioned<T>,
    responses: { replica: Replica<T>; entry: Versioned<T> | undefined }[],
  ): void {
    for (const { replica, entry } of responses) {
      if (!entry || entry.version < newest.version) {
        replica.put(key, newest).catch(() => undefined); // best effort; anti-entropy catches the rest
      }
    }
  }
}
```

Using it for stock levels looks like this. Replicas compare versions on `put` and keep the higher one, so a late or repeated write cannot overwrite newer data.

```typescript
interface StockLevel { sku: string; onHand: number; warehouse: string }

declare function replicaClient(zone: string): Replica<StockLevel>;
declare function nextVersion(): number; // from a hybrid logical clock in practice

const stock = new QuorumStore<StockLevel>(
  [replicaClient("us-east-1a"), replicaClient("us-east-1b"), replicaClient("us-east-1c")],
  { writeQuorum: 2, readQuorum: 2, timeoutMs: 250 },
);

export async function recordPick(sku: string, quantity: number): Promise<StockLevel> {
  const current = await stock.read(sku);
  const onHand = (current?.value.onHand ?? 0) - quantity;
  if (onHand < 0) throw new Error(`insufficient stock for ${sku}`);
  const next = { sku, onHand, warehouse: "reno-1" };
  await stock.write(sku, { value: next, version: nextVersion() });
  return next;
}
```

Be honest about what this code guarantees. Quorum reads and writes ensure that a read which starts after a write completed sees that write. They do not make `recordPick` safe when two pickers run it concurrently: both can read 5, both can write 4. Read-modify-write needs a conditional write (compare the version you read), a single leader per key, or consensus. That is why most systems that need strong guarantees use quorums inside a leader-based protocol rather than on their own.

## When to use

- You replicate data across failure domains and want writes to continue when a minority of replicas is down.
- You elect a leader or grant a lock and must guarantee that at most one candidate wins, even during a partition.
- You commit entries in a replicated log and need a rule for when an entry is durable.
- You want to hide one slow replica's tail latency by returning after the fastest majority answers.
- You need tunable consistency per operation, trading read and write quorum sizes for latency.

## When to not use

- A single node, or a primary with asynchronous backups, already meets your durability needs, and the extra round trips buy nothing.
- You have only two replicas. A majority of two is two, so a quorum tolerates no failures; add a third node or a lightweight witness.
- You need atomic commitment across different data sets, each of which must say yes; that is [Two-Phase Commit](../two-phase-commit/), where every participant votes, not a majority.
- Nodes may lie or be compromised. Crash-fault quorums assume honest nodes; [Byzantine fault](https://en.wikipedia.org/wiki/Byzantine_fault) tolerance needs larger quorums (typically `3f + 1` nodes).
- Your writes are naturally conflict-free and you prefer availability above all; a [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/) with "write to any replica" may fit better.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Tolerates the failure of a minority of nodes without losing data or availability | Needs `2f + 1` replicas to survive `f` failures, raising hardware cost |
| Prevents split-brain: only one side of a partition can form a majority | The minority side of a partition becomes unavailable for writes |
| Latency follows the fastest quorum, hiding a slow replica | Every operation contacts several nodes, raising network load |
| Tunable: `R` and `W` trade read latency against write latency | Quorum overlap alone does not give linearizability or safe read-modify-write |
| Simple, mathematically clear safety argument | Larger clusters slow down: a majority of nine is five round trips |

The central tension is between availability and agreement. The [CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem) says that during a partition you must choose, and a quorum is a precise way of choosing: the majority side stays consistent and available, and the minority side stops. That is usually what you want for metadata, leadership, and money. For data where staying writable everywhere matters more than agreement, relax the quorum (sloppy quorums, hinted handoff) and resolve conflicts afterward with [Version Vector](../version-vector/) or CRDTs.

## Implementation notes

- **Use odd cluster sizes.** Four nodes tolerate one failure, the same as three, at higher cost.
- **Count distinct nodes, not responses.** A retried request that is answered twice by the same replica is one vote.
- **Version everything.** Without versions, the coordinator cannot tell which response is newest. Use a [Lamport Clock](../lamport-clock/), a [Hybrid Logical Clock](../hybrid-logical-clock/), or a leader-assigned index.
- **Flexible quorums.** Howard, Malkhi, and Spiegelman showed that Paxos only needs leader-election quorums to intersect replication quorums, not replication quorums to intersect each other. This lets you shrink the common-case write quorum.
- **Sloppy quorums.** Dynamo-style stores accept writes on substitute nodes during failures and hand them back later. Availability improves; the overlap guarantee does not hold while hints are outstanding.
- **Weighted votes.** Gifford's scheme gives replicas different weights, so a well-connected data center can count more than a remote one. The intersection rule applies to the sum of weights.
- **Membership changes are dangerous.** Changing `N` while operations are in flight can create two quorums that do not overlap. Raft's joint consensus and single-server changes exist to handle this.
- **Test partitions.** Simulate a 2-3 split in a five-node cluster and verify that only the three-node side accepts writes.

## Known uses

- Raft-based stores such as etcd, Consul, and CockroachDB commit log entries once a majority of replicas has them.
- Apache ZooKeeper's Zab protocol requires a majority for leader election and for committing updates.
- Apache Cassandra offers per-request consistency levels such as `QUORUM` and `LOCAL_QUORUM`.
- Amazon's Dynamo paper describes configurable `N`, `R`, and `W` with sloppy quorums and hinted handoff; Riak exposes the same knobs.
- Apache Kafka's KRaft controller quorum uses majority voting for cluster metadata.

## Related patterns

- [Leaderless Replication](../leaderless-replication/): applies read and write quorums directly, with no leader in the path.
- [Leader and Followers](../leader-and-followers/): the leader counts follower acknowledgments against a quorum to decide what is committed.
- [Paxos](../paxos/): a consensus protocol whose safety rests on intersecting quorums across phases.
- [Replicated Log](../replicated-log/): commits each log entry once a quorum holds it.
- [Leader Election](../leader-election/): a candidate becomes leader only with votes from a quorum.
- [High-Water Mark](../high-water-mark/): marks the last log index a quorum has acknowledged.
- [Versioned Value](../versioned-value/): lets a coordinator pick the newest of several quorum responses.
- [Two-Phase Commit](../two-phase-commit/): requires unanimous votes from distinct participants instead of a majority of replicas.

## References and further reading

- David K. Gifford, "Weighted Voting for Replicated Data", Proceedings of the 7th ACM Symposium on Operating Systems Principles (SOSP), 1979.
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapter "Quorum". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Quorum", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/quorum.html>
- Giuseppe DeCandia and colleagues, "Dynamo: Amazon's Highly Available Key-value Store", SOSP, 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Heidi Howard, Dahlia Malkhi, and Alexander Spiegelman, "Flexible Paxos: Quorum intersection revisited", 2016. <https://arxiv.org/abs/1608.06696>
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 5, "Replication". <https://dataintensive.net/>
- Apache Cassandra documentation, "Dynamo". <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Wikipedia, "Quorum (distributed computing)". <https://en.wikipedia.org/wiki/Quorum_(distributed_computing)>
