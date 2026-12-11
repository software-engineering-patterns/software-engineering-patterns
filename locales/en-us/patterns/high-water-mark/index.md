---
title: High-Water Mark
slug: high-water-mark
category: distributed-systems
kind: pattern
summary: Track the highest log index that a quorum of replicas has stored, and treat only entries up to that index as committed and visible.
aliases:
  - Commit Index
  - High Watermark
tags:
  - replication
  - consistency
  - consensus
  - distributed-systems
related:
  - replicated-log
  - quorum
  - leader-and-followers
  - low-water-mark
  - write-ahead-log
  - generation-clock
  - follower-reads
  - request-waiting-list
---

# High-Water Mark

## Summary

In a replicated log, the leader appends entries locally before the followers have them. The high-water mark is the index of the last entry that a [quorum](https://en.wikipedia.org/wiki/Quorum_(distributed_computing)) of replicas has durably stored. Entries at or below the mark are committed: they survive the loss of any minority of nodes, so they can be applied, acknowledged to clients, and shown to readers. Entries above it are still provisional.

## Also known as

Commit Index (the term in Raft), High Watermark (the term in Apache Kafka), and the majority commit point in some databases. Do not confuse it with the buffer-size threshold called `highWaterMark` in Node.js streams, which is about backpressure, not replication.

## Intent

Draw a clear line in a replicated log between what is safe and what is not, so that nobody, client or replica, acts on an entry that a leader failure could still erase.

## Problem

Take a three-node ledger cluster. The leader receives "credit account 42 with $500", appends it to its own [Write-Ahead Log](../write-ahead-log/) as entry 108, and starts sending it to the two followers. A reader asks the leader for the balance of account 42. The leader has entry 108 in its log, so it is tempted to include the $500.

Now the leader's network cable is pulled before either follower receives entry 108. The followers elect a new leader, which has never heard of the credit. The reader has already seen $500 that no longer exists anywhere the cluster can reach. If the reader was a payment screen that let the customer spend that money, you now have a real loss.

The same issue appears on the followers. A follower that has received entries 106 to 110 from the old leader cannot know which of them the cluster as a whole will keep. If it applies them all to its state and serves reads, it may expose entries that the new leader later overwrites.

You need a rule that every node can apply locally: up to this index the log is final, and beyond it nothing should be visible.

## Context and forces

- **Replication is not instantaneous.** There is always a window in which the leader has entries the followers lack.
- **Any minority may fail.** An entry stored on a majority will be present on at least one node of any future majority, so a correctly elected new leader will have it. An entry on a minority has no such guarantee.
- **Clients want fast acknowledgments.** Waiting for every replica would make the slowest node set the latency; waiting for a majority is the minimum that guarantees safety.
- **Followers lag by design.** They learn about commitment after the leader does, usually on the next replication message or heartbeat.
- **Leaders change.** A new leader may hold entries from an earlier leader whose commit status is unknown, and it must not count replicas of those entries naively.

## Solution

The leader tracks, for each follower, the highest log index that follower has acknowledged (its match index). After each acknowledgment, it computes the highest index that is present on a majority of nodes, counting itself. That index, if it is higher than the current mark, becomes the new high-water mark.

The leader then:

- applies committed entries to its state machine, in order;
- completes the client requests waiting on those entries (a [Request Waiting List](../request-waiting-list/));
- includes the current high-water mark in every replication request and heartbeat to followers.

Each follower applies entries only up to the high-water mark it last received, and serves reads (if it serves any) only from that applied state.

Two rules keep the mark safe:

- **It never moves backward.** Once an entry is committed it stays committed.
- **A leader only advances it by counting entries from its own term.** In Raft, a new leader does not declare an old entry committed merely because a majority now holds it; it commits an entry of its own generation, which implicitly commits everything before it. This is where a [Generation Clock](../generation-clock/) earns its keep.

The participants are the leader's replication tracker (match indexes and the mark), the waiting list of pending client requests, the followers that store entries and learn the mark, and the state machines on every node that apply only committed entries.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant L as Leader
    participant F1 as Follower 1
    participant F2 as Follower 2
    C->>L: credit acc-42 $500
    L->>L: append entry 108
    par replicate
      L->>F1: append 108 (high-water mark 107)
      L->>F2: append 108 (high-water mark 107)
    end
    F1-->>L: ack, match index 108
    L->>L: 108 is on 2 of 3 nodes: high-water mark = 108
    L->>L: apply 108
    L-->>C: committed
    L->>F1: heartbeat (high-water mark 108)
    L->>F2: heartbeat (high-water mark 108)
    F1->>F1: apply up to 108
```

With three nodes, the leader plus one follower is a majority. As soon as Follower 1 acknowledges entry 108, the leader can raise the mark, apply the entry, and answer the client, without waiting for the slower Follower 2. Followers learn the new mark on the next message and apply up to it.

## Example

The tracker below runs inside the leader of a ledger cluster. It computes the mark from match indexes, refuses to commit by counting entries from an earlier generation, and resolves waiting client requests once their entries are committed.

```typescript
export class CommitTimeoutError extends Error {
  constructor(readonly index: number) {
    super("Entry " + index + " was not committed in time");
    this.name = "CommitTimeoutError";
  }
}

interface Waiter {
  index: number;
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class HighWaterMarkTracker {
  private highWaterMark = 0;
  private readonly matchIndex = new Map<string, number>();
  private waiters: Waiter[] = [];

  constructor(
    private readonly followerIds: readonly string[],
    private readonly currentGeneration: number,
    private readonly generationOf: (index: number) => number,
    private readonly onCommit: (upTo: number) => void,
  ) {
    for (const id of followerIds) this.matchIndex.set(id, 0);
  }

  get current(): number {
    return this.highWaterMark;
  }

  /** Called after the leader durably appends locally and after each follower ack. */
  update(leaderLastIndex: number, followerId?: string, followerMatchIndex?: number): void {
    if (followerId !== undefined && followerMatchIndex !== undefined) {
      const previous = this.matchIndex.get(followerId) ?? 0;
      this.matchIndex.set(followerId, Math.max(previous, followerMatchIndex));
    }

    const indexes = [leaderLastIndex, ...this.matchIndex.values()].sort((a, b) => b - a);
    const majority = Math.floor(indexes.length / 2) + 1;
    const candidate = indexes[majority - 1] ?? 0;

    if (candidate <= this.highWaterMark) return; // never move backward
    if (this.generationOf(candidate) !== this.currentGeneration) return; // see Raft section 5.4.2

    this.highWaterMark = candidate;
    this.onCommit(candidate);
    this.releaseWaiters();
  }

  waitForCommit(index: number, timeoutMs: number): Promise<void> {
    if (index <= this.highWaterMark) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const waiter: Waiter = {
        index,
        resolve,
        reject,
        timer: setTimeout(() => {
          this.waiters = this.waiters.filter((w) => w !== waiter);
          reject(new CommitTimeoutError(index));
        }, timeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  /** Fails all pending requests, for example when this node stops being leader. */
  abandon(reason: Error): void {
    for (const w of this.waiters) {
      clearTimeout(w.timer);
      w.reject(reason);
    }
    this.waiters = [];
  }

  private releaseWaiters(): void {
    const ready = this.waiters.filter((w) => w.index <= this.highWaterMark);
    this.waiters = this.waiters.filter((w) => w.index > this.highWaterMark);
    for (const w of ready) {
      clearTimeout(w.timer);
      w.resolve();
    }
  }
}
```

The leader wires the tracker into its write path and its replication responses. Note that the client is answered only after commitment, and that reads are served from the applied state, which never runs ahead of the mark.

```typescript
interface LedgerEntry {
  index: number;
  generation: number;
  accountId: string;
  deltaCents: number;
}

declare function appendDurably(entry: LedgerEntry): Promise<void>;
declare function replicateToFollowers(entry: LedgerEntry, highWaterMark: number): void;

const GENERATION = 7;
const log: LedgerEntry[] = [];
const balances = new Map<string, number>();
let appliedIndex = 0;

const tracker = new HighWaterMarkTracker(
  ["ledger-2", "ledger-3"],
  GENERATION,
  (index) => log[index - 1]?.generation ?? -1,
  (upTo) => {
    for (; appliedIndex < upTo; appliedIndex++) {
      const entry = log[appliedIndex]!;
      balances.set(entry.accountId, (balances.get(entry.accountId) ?? 0) + entry.deltaCents);
    }
  },
);

export async function credit(accountId: string, deltaCents: number): Promise<number> {
  const entry: LedgerEntry = { index: log.length + 1, generation: GENERATION, accountId, deltaCents };
  log.push(entry);
  await appendDurably(entry);
  replicateToFollowers(entry, tracker.current);
  tracker.update(log.length);
  await tracker.waitForCommit(entry.index, 2_000);
  return balances.get(accountId) ?? 0;
}

// Called by the replication layer when a follower acknowledges.
export function onFollowerAck(followerId: string, matchIndex: number): void {
  tracker.update(log.length, followerId, matchIndex);
}

export function readBalance(accountId: string): number {
  return balances.get(accountId) ?? 0; // only committed entries are ever applied
}
```

If the leader loses its position before entry 108 reaches a follower, `waitForCommit` times out or `abandon` rejects it, and the client receives an error instead of a false "done". The client should then retry with an idempotency key, because the entry might still commit under the new leader.

## When to use

- You replicate a log across nodes with [Leader and Followers](../leader-and-followers/) and acknowledge writes before every replica has them.
- Clients or downstream consumers must never observe data that a failover could roll back.
- Followers apply the log to a state machine and may serve reads.
- You need a single number to describe replication progress for monitoring and for deciding what consumers may read.

## When to not use

- Replication is asynchronous by design and you accept losing recent writes on failover, as in many primary-replica database setups. There is no quorum to compute; see [Primary-Replica Replication](../primary-replica-replication/).
- You use [Leaderless Replication](../leaderless-replication/) with per-request read and write quorums. Each operation decides its own consistency; there is no single log position to mark.
- You are deciding what can be deleted. That is the [Low-Water Mark](../low-water-mark/) at the opposite end of the log.
- You are tracking event-time progress in a stream processor. "Watermark" there means something unrelated.
- A single node holds the data. Its own flushed log is already the commit point.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients only see data that survives any minority failure | Write latency includes at least one round trip to a follower |
| Fast followers carry commitment; slow ones do not hold it up | Followers see commits one message later than the leader |
| One monotonic number captures replication safety | Needs careful handling across leader changes |
| Naturally drives the apply loop and client acknowledgments | A partitioned leader keeps accepting entries that may never commit |
| Easy to monitor as lag between last index and the mark | Reads from followers can be stale relative to the leader |

The central tension is between latency and safety. Advancing the mark with a majority, rather than all replicas, keeps one slow node from stalling the cluster while preserving the guarantee that committed entries survive failover. The price is that a minority of replicas may be behind at any moment, which matters when you read from them: [Follower Reads](../follower-reads/) must either accept that staleness or ask the leader for the current mark first.

## Implementation notes

- **Generation checks matter.** The classic bug is a new leader committing an entry from an old term because it now sits on a majority, after which a different node elected later overwrites it. Raft's paper walks through this case in detail; commit only entries from the current generation and let them carry the earlier ones.
- **Followers may truncate.** On a leader change, a follower may have uncommitted entries that conflict with the new leader's log. Truncating everything above the high-water mark on restart was Kafka's original approach, and KIP-101 replaced it with leader-epoch-based truncation after it was shown to lose or diverge data in some failure sequences.
- **Persist what you need.** Raft does not require the commit index to be persisted, since it can be recomputed; many implementations persist it anyway to speed up restart.
- **Expose it to consumers.** In Kafka, consumers can read only up to the high watermark, which keeps them from processing messages that could disappear.
- **Watch the gap.** Alert when the distance between the leader's last index and the mark grows: it means followers are slow or unreachable, and writes are about to start timing out.

## Known uses

- Raft maintains a `commitIndex` on every server; implementations such as etcd, HashiCorp Consul, and CockroachDB build on it.
- Apache Kafka tracks a high watermark per partition, advanced when all in-sync replicas have an offset, and lets consumers read only below it.
- Apache ZooKeeper's Zab protocol commits a proposal once a quorum of followers has acknowledged it.
- MongoDB replica sets track a majority commit point that backs writes with write concern "majority" and reads with read concern "majority".

## Related patterns

- [Replicated Log](../replicated-log/): the log whose commit point this pattern defines.
- [Quorum](../quorum/): the majority rule that decides when an entry is safe.
- [Leader and Followers](../leader-and-followers/): the leader computes the mark and distributes it.
- [Low-Water Mark](../low-water-mark/): the discard point at the other end of the log.
- [Write-Ahead Log](../write-ahead-log/): each node's local, durable copy of the entries.
- [Generation Clock](../generation-clock/): prevents a new leader from committing old entries by counting alone.
- [Request Waiting List](../request-waiting-list/): holds client requests until the mark passes their entries.
- [Follower Reads](../follower-reads/): followers serve reads only from state at or below the mark they know.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapter "High-Water Mark". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "High-Water Mark", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/high-watermark.html>
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Apache Kafka, "KIP-101: Alter Replication Protocol to use Leader Epoch rather than High Watermark for Truncation". <https://cwiki.apache.org/confluence/display/KAFKA/KIP-101+-+Alter+Replication+Protocol+to+use+Leader+Epoch+rather+than+High+Watermark+for+Truncation>
- Apache Kafka documentation, "Replication" design section. <https://kafka.apache.org/documentation/>
- Flavio Junqueira, Benjamin Reed, and Marco Serafini, "Zab: High-performance broadcast for primary-backup systems", IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), 2011.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapters 5 and 9. <https://dataintensive.net/>
- MongoDB documentation, "Write Concern". <https://www.mongodb.com/docs/manual/reference/write-concern/>
