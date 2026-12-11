---
title: Paxos
slug: paxos
category: distributed-systems
kind: pattern
summary: Let a group of servers agree on a single value despite crashes and lost messages by running two quorum-based phases, prepare and accept, under ever-increasing ballot numbers.
aliases:
  - Single-Decree Paxos
  - Synod Algorithm
tags:
  - distributed-systems
  - consensus
  - fault-tolerance
  - quorum
related:
  - replicated-log
  - quorum
  - generation-clock
  - leader-election
  - two-phase-commit
  - lease
  - fencing-token
  - distributed-lock
---

# Paxos

## Summary

Paxos is a [consensus](https://en.wikipedia.org/wiki/Consensus_(computer_science)) algorithm: it lets a group of servers choose exactly one value even when some of them crash, messages are lost or delayed, and several servers propose different values at once. A proposer first reserves a numbered ballot with a majority of acceptors (prepare), learns any value they may already have accepted, and then asks a majority to accept a value under that ballot (accept). Once a majority accepts, the value is chosen forever.

## Also known as

Single-Decree Paxos, the Synod algorithm (Lamport's name for the core protocol in "The Part-Time Parliament"). Repeating it for every slot of a log, with a stable leader, is called Multi-Paxos.

## Intent

Reach agreement on one value among a set of unreliable servers, so that the chosen value is never lost or changed once a majority has accepted it, and so that the group can still decide as long as a majority is up and can talk to each other.

## Problem

Your billing platform runs a nightly billing job, and three scheduler servers can launch it. Exactly one worker must own each night's run: two owners would charge customers twice, and no owner would charge nobody. The schedulers must agree on "the owner of the run for 2026-12-11 is worker-b", and every scheduler, including one that was asleep during the decision, must later learn the same answer.

Simple schemes break. "Lowest server ID decides" fails when that server is down. "First message wins" fails because different servers see messages in different orders. Asking every server to vote and requiring unanimity fails when any one server is unreachable. Majority voting is the right instinct, but a naive majority vote can still split when two proposers run at once and each gathers votes from overlapping servers that then change their minds.

You need a protocol in which competing proposals cannot both win, a decision survives the crash of any minority, and late arrivals are forced to adopt the existing decision rather than overwrite it.

## Context and forces

- **Servers crash and restart.** Each must remember its promises across restarts, or it can be tricked into contradicting itself.
- **Messages are lost, delayed, duplicated, and reordered.** The protocol cannot rely on timing for safety.
- **Several proposers may act concurrently.** Leader election is itself a consensus problem, so you cannot assume a single proposer.
- **Safety must never be violated.** Choosing two values, even once, is unacceptable.
- **Liveness can be delayed.** The [FLP impossibility result](https://en.wikipedia.org/wiki/Consensus_(computer_science)) proves that no deterministic algorithm can guarantee termination in a fully asynchronous system with even one crash, so you accept that progress may stall under contention and use timeouts and backoff to restore it.
- **Majorities overlap.** Any two majorities of the same group share at least one member, which is the property Paxos exploits.

## Solution

Paxos has three roles, which in practice every server plays at once: **proposers** suggest values, **acceptors** vote, and **learners** find out what was chosen. Every proposal carries a **ballot number** that is unique and totally ordered, typically a pair of (round, proposer ID). A [Generation Clock](../generation-clock/) is the same idea.

**Phase 1, prepare.** A proposer picks a ballot higher than any it has seen and sends `prepare(b)` to the acceptors. An acceptor that has not promised a higher ballot promises not to accept anything below `b`, durably records that promise, and replies with the highest-ballot value it has already accepted, if any.

**Phase 2, accept.** If a majority promised, the proposer chooses its value: if any reply contained an accepted value, it must use the value with the highest ballot among them; only if none did may it use its own. It sends `accept(b, value)`. An acceptor accepts unless it has since promised a higher ballot, records the acceptance durably, and replies.

**Chosen.** Once a majority has accepted the same ballot, the value is chosen. Learners discover this by hearing from a majority, or by being told by the proposer.

Why does this work? Suppose value `v` was chosen at ballot 5 by a majority. Any proposer with a higher ballot must get promises from a majority, and that majority overlaps the one that accepted `v`. So at least one promise reports `v`, and Lamport's proof shows that the highest-ballot value reported is always `v`, which forces the new proposer to propose `v` again. Competing proposers can make each other retry, but they cannot make the group choose two values.

The participants are:

- **Proposer**: drives the two phases and retries with higher ballots.
- **Acceptor**: stores the highest promised ballot and the last accepted (ballot, value), durably.
- **Learner**: determines the chosen value from a majority of acceptances.
- **[Quorum](../quorum/)**: any majority of acceptors; Flexible Paxos shows that only phase 1 and phase 2 quorums need to intersect.

## Structure

```mermaid
sequenceDiagram
    participant P as Proposer (sched-1)
    participant A1 as Acceptor 1
    participant A2 as Acceptor 2
    participant A3 as Acceptor 3
    P->>A1: prepare(ballot 3.sched-1)
    P->>A2: prepare(ballot 3.sched-1)
    P->>A3: prepare(ballot 3.sched-1)
    A1-->>P: promise, accepted none
    A2-->>P: promise, accepted (2.sched-2, worker-b)
    Note over A3: crashed
    Note over P: majority promised; must propose worker-b
    P->>A1: accept(3.sched-1, worker-b)
    P->>A2: accept(3.sched-1, worker-b)
    A1-->>P: accepted
    A2-->>P: accepted
    Note over P: chosen = worker-b
```

Sched-1 wanted worker-a, but acceptor 2 reports that an earlier ballot from sched-2 already got worker-b accepted somewhere. Sched-1 does not know whether worker-b was chosen, so it plays safe and proposes worker-b. Acceptor 3's crash does not matter, because two of three is a majority.

## Example

The example implements single-decree Paxos for choosing the owner of one billing run. Acceptors persist their state before replying; the transport is abstracted so it can be HTTP or gRPC in production and in-memory in tests.

```typescript
interface Ballot { round: number; proposerId: string }

const compareBallots = (a: Ballot, b: Ballot): number =>
  a.round - b.round || a.proposerId.localeCompare(b.proposerId);

interface Accepted<V> { ballot: Ballot; value: V }

type PrepareReply<V> =
  | { ok: true; accepted?: Accepted<V> }
  | { ok: false; promised: Ballot };

type AcceptReply = { ok: true } | { ok: false; promised: Ballot };

interface AcceptorState<V> { promised?: Ballot; accepted?: Accepted<V> }

interface DurableStore<V> {
  load(): Promise<AcceptorState<V>>;
  save(state: AcceptorState<V>): Promise<void>; // must fsync before resolving
}

export class Acceptor<V> {
  private state: AcceptorState<V> = {};
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly store: DurableStore<V>) {}

  async init(): Promise<void> {
    this.state = await this.store.load();
  }

  prepare(ballot: Ballot): Promise<PrepareReply<V>> {
    return this.serialized(async () => {
      const { promised, accepted } = this.state;
      if (promised && compareBallots(ballot, promised) <= 0) return { ok: false, promised };
      this.state = { promised: ballot, accepted };
      await this.store.save(this.state); // a promise forgotten after a crash breaks safety
      return { ok: true, accepted };
    });
  }

  accept(ballot: Ballot, value: V): Promise<AcceptReply> {
    return this.serialized(async () => {
      const { promised } = this.state;
      if (promised && compareBallots(ballot, promised) < 0) return { ok: false, promised };
      this.state = { promised: ballot, accepted: { ballot, value } };
      await this.store.save(this.state);
      return { ok: true };
    });
  }

  // One request at a time, so a save cannot interleave with another check.
  private serialized<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

export interface AcceptorClient<V> {
  prepare(ballot: Ballot): Promise<PrepareReply<V>>;
  accept(ballot: Ballot, value: V): Promise<AcceptReply>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class Proposer<V> {
  private round = 0;

  constructor(
    private readonly id: string,
    private readonly acceptors: AcceptorClient<V>[],
    private readonly maxAttempts = 10,
  ) {}

  private get majority(): number {
    return Math.floor(this.acceptors.length / 2) + 1;
  }

  async propose(myValue: V): Promise<V> {
    for (let attempt = 0; attempt < this.maxAttempts; attempt++) {
      const ballot: Ballot = { round: ++this.round, proposerId: this.id };

      const promises = await this.ask((a) => a.prepare(ballot));
      const granted = promises.filter((r) => r.ok);
      if (granted.length >= this.majority) {
        // Adopt the highest-ballot value any acceptor has already accepted.
        const prior = granted
          .flatMap((r) => (r.ok && r.accepted ? [r.accepted] : []))
          .sort((x, y) => compareBallots(y.ballot, x.ballot))[0];
        const value = prior ? prior.value : myValue;

        const acks = await this.ask((a) => a.accept(ballot, value));
        if (acks.filter((r) => r.ok).length >= this.majority) return value;
        this.observe(acks);
      } else {
        this.observe(promises);
      }
      await sleep(20 + Math.random() * 100 * (attempt + 1)); // randomized backoff breaks duels
    }
    throw new Error(`no value chosen after ${this.maxAttempts} attempts`);
  }

  private async ask<R>(call: (a: AcceptorClient<V>) => Promise<R>): Promise<R[]> {
    const settled = await Promise.allSettled(this.acceptors.map(call));
    return settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
  }

  private observe(replies: ({ ok: true } | { ok: false; promised: Ballot })[]): void {
    for (const r of replies) if (!r.ok) this.round = Math.max(this.round, r.promised.round);
  }
}
```

Two schedulers race to assign the same billing run, each preferring a different worker. Whichever finishes, both learn the same owner:

```typescript
interface RunOwner { runDate: string; workerId: string }

const memoryStore = <V>(): DurableStore<V> => {
  let saved: AcceptorState<V> = {};
  return { load: async () => saved, save: async (s) => { saved = structuredClone(s); } };
};

const acceptors = await Promise.all(
  [1, 2, 3].map(async () => {
    const a = new Acceptor<RunOwner>(memoryStore<RunOwner>());
    await a.init();
    return a;
  }),
);

const sched1 = new Proposer<RunOwner>("sched-1", acceptors);
const sched2 = new Proposer<RunOwner>("sched-2", acceptors);

const [seen1, seen2] = await Promise.all([
  sched1.propose({ runDate: "2026-12-11", workerId: "worker-a" }),
  sched2.propose({ runDate: "2026-12-11", workerId: "worker-b" }),
]);
console.log(seen1.workerId === seen2.workerId); // always true
```

In a real deployment you would key acceptor state by run date (one Paxos instance per decision), add a [Timeout](../timeout/) to each remote call, and have the winner use the ballot as a [Fencing Token](../fencing-token/) when it touches the billing system.

## When to use

- A group of servers must agree on one fact that cannot be undone: a leader, a lock owner, a configuration version, the next entry in a log.
- Safety must hold under arbitrary message delays and server crashes, and you can run at least three acceptors.
- You are building a coordination service, a metadata store, or a replicated database, where Multi-Paxos or a relative orders the log.
- You need compare-and-set semantics on a single key across replicas, as in lightweight transactions.

## When to not use

- An existing coordination service (etcd, ZooKeeper, Consul) or a database with conditional writes already gives you the agreement you need. Use it rather than implement consensus.
- You need a whole ordered log rather than one value. Use a [Replicated Log](../replicated-log/) built on Raft or Multi-Paxos; running independent single-decree instances per entry is slow.
- Every participant must agree to a change, as when committing a transaction across databases. That is atomic commit, the job of [Two-Phase Commit](../two-phase-commit/); Paxos only needs a majority and would let a dissenting participant be outvoted.
- Nodes may lie or be compromised. Paxos tolerates crashes, not [Byzantine faults](https://en.wikipedia.org/wiki/Byzantine_fault); you need a Byzantine fault tolerant protocol.
- Eventual agreement is good enough. [Gossip Dissemination](../gossip-dissemination/) or a CRDT is far cheaper.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Proven safe under crashes, loss, delay, and reordering | Hard to understand and easy to implement subtly wrong |
| Tolerates the failure of any minority of acceptors | Two round trips per decision in its basic form |
| No fixed leader required for safety | Dueling proposers can delay progress indefinitely without backoff or a leader |
| Generalizes to logs (Multi-Paxos), flexible quorums, and fast paths | The paper leaves log management, membership change, and snapshots to the implementer |
| Underpins widely deployed production systems | Every acceptor write must be durable, adding disk latency |

The central tension is between safety and liveness. Paxos never compromises safety: no matter how messages are delayed, two values are never chosen. The price is that it cannot promise to finish while proposers keep pre-empting one another. Practical systems resolve this by electing a distinguished proposer (a leader holding a [Lease](../lease/)), which turns Paxos into a fast, one-round-trip protocol in the common case, and fall back to full two-phase rounds only when leadership changes.

## Implementation notes

- **Persist before replying.** An acceptor that forgets a promise after a restart can break safety. This is the most common implementation bug.
- **Make ballots unique.** Include the proposer ID in the ballot so two proposers never use the same number.
- **Back off randomly.** Two proposers that keep pre-empting each other is the classic livelock; randomized delays or a leader fix it.
- **Use Multi-Paxos for logs.** A stable leader runs phase 1 once for all future slots and then issues only phase 2 messages, one round trip per entry.
- **Learn efficiently.** Acceptors can notify learners directly, or the proposer can broadcast the chosen value after phase 2.
- **Read the engineering accounts.** "Paxos Made Live" describes what Google had to add to build Chubby: disk corruption handling, master leases, group membership, and extensive testing.
- **Prefer a library or service.** Unless consensus is your product, use etcd, ZooKeeper, or a well-tested library and spend your effort on the application.

## Known uses

- Google's Chubby lock service uses Multi-Paxos to replicate its database, as described in Burrows' 2006 paper and "Paxos Made Live".
- Google Spanner replicates each data split with a Paxos group.
- Apache Cassandra implements lightweight transactions (compare-and-set) with a Paxos-based protocol.
- Ceph monitors use Paxos to agree on the cluster map.
- Raft, Zab (ZooKeeper), and Viewstamped Replication solve the same problem with closely related designs.

## Related patterns

- [Replicated Log](../replicated-log/): runs consensus once per log entry; Multi-Paxos and Raft are its usual engines.
- [Quorum](../quorum/): the overlapping majorities that make Paxos safe.
- [Generation Clock](../generation-clock/): the monotonically increasing number that Paxos calls a ballot.
- [Leader Election](../leader-election/): can be built on Paxos, and Multi-Paxos uses a leader to skip phase 1.
- [Two-Phase Commit](../two-phase-commit/): atomic commit needs unanimity; Paxos needs a majority. Paxos Commit combines them.
- [Lease](../lease/): gives a Paxos leader a time-bounded right to act alone, for fast reads and fewer duels.
- [Fencing Token](../fencing-token/): the chosen ballot protects downstream resources from a deposed proposer.
- [Distributed Lock](../distributed-lock/): a common application whose correctness depends on consensus underneath.

## References and further reading

- Leslie Lamport, "The Part-Time Parliament", *ACM Transactions on Computer Systems*, 1998. The original paper. <https://doi.org/10.1145/279227.279229>
- Leslie Lamport, "Paxos Made Simple", *ACM SIGACT News*, 2001. The short, plain-language version. <https://lamport.azurewebsites.net/pubs/paxos-simple.pdf>
- Tushar Chandra, Robert Griesemer, and Joshua Redstone, "Paxos Made Live: An Engineering Perspective", *Proceedings of the 26th ACM Symposium on Principles of Distributed Computing* (PODC), 2007. <https://doi.org/10.1145/1281100.1281103>
- Mike Burrows, "The Chubby Lock Service for Loosely-Coupled Distributed Systems", *OSDI*, 2006. <https://www.usenix.org/legacy/event/osdi06/tech/burrows.html>
- Heidi Howard, Dahlia Malkhi, and Alexander Spiegelman, "Flexible Paxos: Quorum Intersection Revisited", 2016. <https://arxiv.org/abs/1608.06696>
- Michael J. Fischer, Nancy A. Lynch, and Michael S. Paterson, "Impossibility of Distributed Consensus with One Faulty Process", *Journal of the ACM*, 1985. <https://doi.org/10.1145/3149.214121>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Includes the Paxos pattern. <https://martinfowler.com/articles/patterns-of-distributed-systems/paxos.html>
- Wikipedia, "Paxos (computer science)". <https://en.wikipedia.org/wiki/Paxos_(computer_science)>
