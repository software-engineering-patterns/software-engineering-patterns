---
title: Replicated Log
slug: replicated-log
category: distributed-systems
kind: pattern
summary: Keep several servers in sync by having a leader append every change to a log, copy it to followers, and apply an entry only after a majority has stored it.
aliases:
  - State Machine Replication
  - Consensus Log
tags:
  - distributed-systems
  - replication
  - consensus
  - fault-tolerance
  - raft
related:
  - write-ahead-log
  - leader-and-followers
  - quorum
  - high-water-mark
  - generation-clock
  - paxos
  - singular-update-queue
  - leader-election
---

# Replicated Log

## Summary

A replicated log keeps a group of servers identical by making them all execute the same commands in the same order. A leader appends each command to its log, sends the new entries to followers, and marks an entry committed once a majority has stored it durably. Every server then applies committed entries, in log order, to its own copy of the state. Because the log is the same everywhere, the state is the same everywhere, and the group survives the loss of any minority of servers.

## Also known as

State Machine Replication, Consensus Log. Raft, Multi-Paxos, Zab, and Viewstamped Replication are well-known protocols that implement it.

## Intent

Make a stateful service fault-tolerant by replicating its state across several servers, with a single, agreed order of updates, so that clients see one consistent service even when some servers crash or are partitioned away.

## Problem

Your scheduling platform keeps the authoritative list of which jobs run on which workers in a small metadata store. It must not lose an assignment, and it must not hand the same job to two workers. Running it on one server makes it a single point of failure. Running it on three servers with asynchronous primary-to-replica copying means a failover can lose the last few seconds of writes, and two servers that each think they are primary can accept conflicting assignments.

The deeper problem is ordering. If server A applies "assign job 7 to worker X" and then "worker X is drained, move its jobs", while server B receives them in the opposite order, they end up in different states, and nothing tells you which one is right. You need every server to apply the exact same sequence of updates, and you need a rule for deciding when an update is safe to act on, one that still holds after any single server dies.

## Context and forces

- **Deterministic state needs an agreed order.** Two replicas that apply the same commands in the same order end in the same state; any reordering breaks that.
- **Durability must survive crashes.** An acknowledged write cannot disappear because one disk or one server is lost.
- **Progress must survive failures.** The service should keep accepting writes while a minority of servers is down.
- **Networks partition.** Two groups that cannot see each other must not both accept writes.
- **Latency matters.** Every write waits for network round trips and disk flushes on several machines.
- **Logs grow forever.** Without compaction, restart and catch-up times grow without bound.

## Solution

Combine a per-server [Write-Ahead Log](../write-ahead-log/) with [Leader and Followers](../leader-and-followers/) and a majority [Quorum](../quorum/):

1. **One leader per term.** Servers elect a leader for a numbered term (a [Generation Clock](../generation-clock/)). Only the leader appends new entries, so there is one source of order.
2. **Append locally, then replicate.** The leader writes the client's command to its own log with the current term and the next index, then sends it to followers in an append request that also names the index and term of the entry just before it.
3. **Consistency check.** A follower accepts the append only if its own log has an entry at that previous index with the same term. If not, it rejects, and the leader steps back one entry at a time (or faster, with hints) until they match, then overwrites the follower's divergent suffix. This guarantees that if two logs agree on one entry, they agree on everything before it.
4. **Commit on majority.** Once a majority of servers (leader included) has stored an entry durably, the leader marks it committed by advancing its commit index, the [High-Water Mark](../high-water-mark/). It sends the new commit index to followers in later messages.
5. **Apply in order.** Every server applies committed entries to its [state machine](https://en.wikipedia.org/wiki/State_machine_replication), one after another, in index order. The leader answers the client after applying.
6. **Safe elections.** A server votes only for a candidate whose log is at least as up to date as its own. Since any two majorities overlap, a new leader always holds every committed entry.

The participants are:

- **Log**: an ordered, durable sequence of entries, each with an index, a term, and a command.
- **Leader**: accepts client commands, replicates entries, and tracks each follower's progress.
- **Followers**: store entries, check consistency, and apply committed entries.
- **Commit index (high-water mark)**: the highest index known to be stored on a majority.
- **State machine**: the deterministic application logic, such as a key-value map or job assignment table.

## Structure

```mermaid
sequenceDiagram
    participant Client
    participant L as Leader (term 4)
    participant F1 as Follower 1
    participant F2 as Follower 2
    Client->>L: assign job-7 to worker-x
    Note over L: append index 52, term 4
    L->>F1: append [52] prev=(51, term 4), commit=51
    L->>F2: append [52] prev=(51, term 4), commit=51
    F1-->>L: ok, matched 52
    Note over L: 2 of 3 have 52, commitIndex = 52, apply
    L-->>Client: done
    F2-->>L: ok, matched 52
    L->>F1: heartbeat, commit=52
    L->>F2: heartbeat, commit=52
    Note over F1,F2: apply index 52
```

The leader does not wait for every follower, only for a majority. Follower 2's late acknowledgment changes nothing about the commit. Followers learn the commit index on the next message and apply up to it.

## Example

The example shows the replication core of a Raft-style log for the job assignment store: the follower's consistency check, the leader's majority commit, and in-order application. Leader election, persistence of term and vote, and snapshots are left out to keep it readable; the notes cover them.

```typescript
interface LogEntry<C> { index: number; term: number; command: C }

interface AppendRequest<C> {
  term: number;
  leaderId: string;
  prevIndex: number;
  prevTerm: number;
  entries: LogEntry<C>[];
  leaderCommit: number;
}

interface AppendResponse { term: number; success: boolean; matchIndex: number }

interface StateMachine<C> { apply(command: C): void }

class ReplicaLog<C> {
  readonly entries: LogEntry<C>[] = []; // entries[i] has index i + 1
  commitIndex = 0;
  private lastApplied = 0;

  constructor(private readonly machine: StateMachine<C>) {}

  get lastIndex(): number { return this.entries.length; }
  termAt(index: number): number { return index === 0 ? 0 : (this.entries[index - 1]?.term ?? -1); }

  append(entry: LogEntry<C>): void { this.entries.push(entry); } // real code: fsync before acknowledging

  truncateFrom(index: number): void { this.entries.length = index - 1; }

  advanceCommit(to: number): void {
    this.commitIndex = Math.max(this.commitIndex, Math.min(to, this.lastIndex));
    while (this.lastApplied < this.commitIndex) {
      this.lastApplied++;
      this.machine.apply(this.entries[this.lastApplied - 1]!.command);
    }
  }
}

export class Follower<C> {
  currentTerm = 0;
  constructor(readonly log: ReplicaLog<C>) {}

  handleAppend(req: AppendRequest<C>): AppendResponse {
    if (req.term < this.currentTerm) return { term: this.currentTerm, success: false, matchIndex: 0 };
    this.currentTerm = req.term;

    if (this.log.termAt(req.prevIndex) !== req.prevTerm) {
      return { term: this.currentTerm, success: false, matchIndex: 0 }; // leader will back up
    }
    for (const entry of req.entries) {
      if (this.log.termAt(entry.index) !== entry.term) {
        if (entry.index <= this.log.lastIndex) this.log.truncateFrom(entry.index); // drop divergent suffix
        this.log.append(entry);
      }
    }
    const matchIndex = req.prevIndex + req.entries.length;
    this.log.advanceCommit(Math.min(req.leaderCommit, matchIndex));
    return { term: this.currentTerm, success: true, matchIndex };
  }
}

type Send<C> = (peer: string, req: AppendRequest<C>) => Promise<AppendResponse>;

export class Leader<C> {
  private readonly nextIndex = new Map<string, number>();
  private readonly matchIndex = new Map<string, number>();

  constructor(
    readonly id: string,
    readonly term: number,
    private readonly log: ReplicaLog<C>,
    private readonly peers: string[],
    private readonly send: Send<C>,
  ) {
    for (const p of peers) { this.nextIndex.set(p, log.lastIndex + 1); this.matchIndex.set(p, 0); }
  }

  async propose(command: C): Promise<number> {
    const index = this.log.lastIndex + 1;
    this.log.append({ index, term: this.term, command });
    await Promise.allSettled(this.peers.map((p) => this.replicateTo(p)));
    if (this.log.commitIndex < index) throw new Error(`entry ${index} not committed; no majority reachable`);
    return index;
  }

  async replicateTo(peer: string): Promise<void> {
    for (;;) {
      const next = this.nextIndex.get(peer)!;
      const req: AppendRequest<C> = {
        term: this.term, leaderId: this.id,
        prevIndex: next - 1, prevTerm: this.log.termAt(next - 1),
        entries: this.log.entries.slice(next - 1),
        leaderCommit: this.log.commitIndex,
      };
      const res = await this.send(peer, req);
      if (res.term > this.term) throw new Error("newer term seen; stepping down");
      if (res.success) {
        this.matchIndex.set(peer, res.matchIndex);
        this.nextIndex.set(peer, res.matchIndex + 1);
        this.updateCommitIndex();
        return;
      }
      this.nextIndex.set(peer, Math.max(1, next - 1)); // walk back to the last matching entry
    }
  }

  private updateCommitIndex(): void {
    const acked = [this.log.lastIndex, ...this.matchIndex.values()].sort((a, b) => b - a);
    const majorityIndex = acked[Math.floor((this.peers.length + 1) / 2)]!;
    // Only entries from the current term are committed by counting replicas.
    if (majorityIndex > this.log.commitIndex && this.log.termAt(majorityIndex) === this.term) {
      this.log.advanceCommit(majorityIndex);
    }
  }
}
```

The state machine for job assignments is ordinary, deterministic code. Wiring three in-process replicas shows the flow:

```typescript
type JobCommand =
  | { type: "assign"; jobId: string; workerId: string }
  | { type: "drain"; workerId: string };

class JobAssignments implements StateMachine<JobCommand> {
  readonly byJob = new Map<string, string>();
  apply(cmd: JobCommand): void {
    if (cmd.type === "assign") this.byJob.set(cmd.jobId, cmd.workerId);
    else for (const [job, worker] of this.byJob) if (worker === cmd.workerId) this.byJob.delete(job);
  }
}

const followers = new Map([
  ["sched-2", new Follower(new ReplicaLog(new JobAssignments()))],
  ["sched-3", new Follower(new ReplicaLog(new JobAssignments()))],
]);
const leaderState = new JobAssignments();
const leader = new Leader<JobCommand>("sched-1", 1, new ReplicaLog(leaderState), [...followers.keys()],
  async (peer, req) => followers.get(peer)!.handleAppend(req));

await leader.propose({ type: "assign", jobId: "nightly-billing", workerId: "worker-x" });
await leader.propose({ type: "drain", workerId: "worker-x" });
console.log(leaderState.byJob.size); // 0 on the leader, and on each follower after the next append
```

The check `termAt(majorityIndex) === this.term` is subtle and essential: Raft's paper shows that a leader that counts replicas of an entry from an older term can commit something a later leader overwrites.

## When to use

- A small, critical store (configuration, metadata, locks, job assignments, partition ownership) must survive server failures without losing acknowledged writes.
- All replicas must apply updates in one agreed order, and clients need [linearizable](https://en.wikipedia.org/wiki/Linearizability) reads or writes.
- You can run three or five servers with reliable, low-latency links, for example within one region.
- You are building a database or broker where each partition needs a fault-tolerant leader and a durable, ordered history.

## When to not use

- A single server with backups and a recovery time of minutes is acceptable. Consensus adds latency and operational complexity.
- Write throughput across a whole large dataset matters more than ordering. One log serializes every write; partition the data and run one log per partition, or choose [Leaderless Replication](../leaderless-replication/).
- Replicas span continents and every write would pay intercontinental round trips. Consider [Multi-Leader Replication](../multi-leader-replication/) with conflict resolution.
- You only need to make one node's writes durable across its own crashes. A local [Write-Ahead Log](../write-ahead-log/) is enough.
- You are designing business events for other services to consume. That is [Event Sourcing](../event-sourcing/), a domain modeling choice; a replicated log is an infrastructure mechanism (though one can host the other).
- Asynchronous copies with possible data loss on failover are acceptable. Plain [Primary-Replica Replication](../primary-replica-replication/) is cheaper.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Survives the loss of any minority of servers without losing committed writes | Every write needs a majority round trip and durable flushes |
| One total order makes replicas identical and reasoning simple | Throughput bounded by one leader per log |
| Automatic leader failover without split brain | A majority must be reachable; a minority partition cannot write |
| The log doubles as an audit trail and a feed for change capture | Log compaction, snapshots, and membership changes add real complexity |
| Mature implementations exist (Raft libraries, etcd, ZooKeeper) | Subtle bugs hide in edge cases; homegrown versions are risky |

The central tension is between consistency and availability, as the [CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem) frames it. A replicated log chooses consistency: the minority side of a partition stops accepting writes rather than diverge. In exchange you get a system that behaves like one reliable server. Pay for it on the small, critical state that needs it, and keep bulk data elsewhere.

## Implementation notes

- **Persist before you acknowledge.** Followers must flush entries (and servers must flush their current term and vote) before replying, or a crash can unsay a vote or an acknowledgment.
- **Use a library.** Mature Raft libraries (etcd's raft, HashiCorp raft, Apache Ratis) encode years of fixes. Write your own only to learn.
- **Snapshot and truncate.** Periodically snapshot the state machine and discard the log before it; send snapshots to followers that are too far behind. A [Segmented Log](../segmented-log/) makes truncation cheap.
- **Apply on one thread.** A [Singular Update Queue](../singular-update-queue/) keeps application strictly ordered without locks.
- **Batch and pipeline.** Group client commands into one append and keep several appends in flight to each follower to recover throughput.
- **Reads need care.** Reading from the leader's state can return stale data if a newer leader exists; use read-index checks or a leader [Lease](../lease/), or route stale-tolerant reads to [Follower Reads](../follower-reads/).
- **Change membership one step at a time.** Adding or removing servers changes what "majority" means; use the protocol's joint consensus or single-server change procedure.
- **Test under faults.** Randomized tests that drop, delay, and reorder messages and crash servers (Jepsen-style) find bugs that unit tests never will.

## Known uses

- etcd and Consul store cluster configuration in a Raft-replicated log; Kubernetes keeps all its state in etcd.
- Apache ZooKeeper replicates its tree through the Zab atomic broadcast protocol.
- CockroachDB, TiKV, and YugabyteDB run one Raft group per data range.
- Apache Kafka replicates each partition's log to in-sync replicas, and its KRaft mode manages cluster metadata in a Raft-based log.
- Google Chubby and Spanner use Multi-Paxos to replicate their logs.

## Related patterns

- [Write-Ahead Log](../write-ahead-log/): the single-node building block; a replicated log is a write-ahead log copied by consensus.
- [Leader and Followers](../leader-and-followers/): the role structure every replicated log uses.
- [Quorum](../quorum/): the majority rule that makes commits survive failures.
- [High-Water Mark](../high-water-mark/): the commit index that tells servers what is safe to apply and expose.
- [Generation Clock](../generation-clock/): the term number that lets servers reject a deposed leader.
- [Paxos](../paxos/): the consensus algorithm that Multi-Paxos repeats per log slot.
- [Singular Update Queue](../singular-update-queue/): applies committed entries in order on a single thread.
- [Leader Election](../leader-election/): chooses the leader that orders the log.
- [Single-Socket Channel](../single-socket-channel/): keeps append messages to each follower in order.

## References and further reading

- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", *Proceedings of the USENIX Annual Technical Conference*, 2014. The Raft paper. <https://www.usenix.org/conference/atc14/technical-sessions/presentation/ongaro>
- The Raft website, with the paper, visualizations, and a list of implementations. <https://raft.github.io/>
- Fred B. Schneider, "Implementing Fault-Tolerant Services Using the State Machine Approach: A Tutorial", *ACM Computing Surveys*, 1990. <https://doi.org/10.1145/98163.98167>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Includes the Replicated Log pattern. <https://martinfowler.com/articles/patterns-of-distributed-systems/replicated-log.html>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, and Benjamin Reed, "ZooKeeper: Wait-free Coordination for Internet-scale Systems", *USENIX Annual Technical Conference*, 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Jay Kreps, "The Log: What every software engineer should know about real-time data's unifying abstraction", LinkedIn Engineering blog, 2013.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapters 5 and 9. <https://dataintensive.net/>
- Wikipedia, "State machine replication". <https://en.wikipedia.org/wiki/State_machine_replication>
- Wikipedia, "Raft (algorithm)". <https://en.wikipedia.org/wiki/Raft_(algorithm)>
