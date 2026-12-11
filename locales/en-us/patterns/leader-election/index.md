---
title: Leader Election
slug: leader-election
category: distributed-systems
kind: pattern
summary: Let a group of interchangeable instances agree on exactly one of them to coordinate shared work, and choose a replacement automatically when it fails.
aliases:
  - Master Election
tags:
  - coordination
  - high-availability
  - cloud
  - distributed-systems
related:
  - leader-and-followers
  - lease
  - fencing-token
  - generation-clock
  - heartbeat
  - distributed-lock
  - emergent-leader
  - quorum
---

# Leader Election

## Summary

Leader election is how a set of identical instances picks one of them to do work that must happen in exactly one place: run a scheduled job, assign partitions, or order writes. The elected leader holds the role until it fails or gives it up, and the others stand by, ready to take over. Done well, there is never more than one leader whose actions take effect, and the gap without a leader stays short.

## Also known as

Master Election (older usage). In cloud architecture catalogs it appears simply as the Leader Election pattern.

## Intent

Coordinate the actions of a collection of collaborating instances by electing one as the leader responsible for managing the others or for performing a task that must not run concurrently, and detect its failure so a new leader takes over without human intervention.

## Problem

A billing service runs as six identical containers behind a load balancer. Every night at 01:00 it must generate invoices for the previous day. If no instance runs the job, customers are not billed. If two run it, customers are billed twice.

The first version puts the cron schedule in one designated container, "billing-0". That works until billing-0 is rescheduled to another host at 00:59 and comes back at 01:03, after the trigger. The second version lets every container run the job and relies on a database unique constraint to stop duplicates, which works for the invoice rows but not for the emails and payment-provider calls the job also makes.

What you actually want is for the six containers to agree, continuously, on which one of them is in charge, for that one to know it is in charge, and for the others to notice quickly when it disappears. You also want a leader that was paused (by a long garbage collection, a frozen virtual machine, or a network partition) to be unable to cause damage when it wakes up believing it still leads.

## Context and forces

- **Instances are interchangeable and disposable.** Any of them may be stopped, moved, or scaled away at any time.
- **Some work must happen exactly once at a time.** Concurrent execution causes duplicates, conflicts, or corrupted shared state.
- **Failure detection is imperfect.** A leader that stops answering may be dead, slow, or cut off. You cannot tell which from the outside.
- **Clocks drift and processes pause.** A leader can believe its term is valid for seconds after everyone else has moved on.
- **Elections cost availability.** While no leader exists, the coordinated work stops. Short timeouts shrink that gap but trigger false elections.
- **Infrastructure may already exist.** Many platforms provide a consistent store (etcd, Apache ZooKeeper, a cloud blob lease, a database) that can arbitrate elections for you.

## Solution

Use a single source of truth that can make an atomic, consistent decision, and make leadership a time-limited claim on it.

There are two broad approaches:

- **Delegate to a coordination service.** Instances compete to create or renew a record with compare-and-set semantics and a time-to-live: a [Lease](../lease/). The one that succeeds is leader until the lease expires. Kubernetes Lease objects, etcd's election API, ZooKeeper ephemeral sequential nodes, and cloud storage blob leases all work this way. This is what most application developers should use.
- **Run an election algorithm among the nodes themselves.** Nodes vote, and a candidate that collects a [Quorum](../quorum/) of votes for a new term wins, as in Raft. Classic algorithms such as the [bully algorithm](https://en.wikipedia.org/wiki/Bully_algorithm) choose the node with the highest identifier. This is how coordination services and databases implement [Leader and Followers](../leader-and-followers/) internally.

Either way, every new leadership term gets a strictly increasing number, a [Generation Clock](../generation-clock/). The leader passes that number along with every action that affects shared resources, and those resources reject actions carrying an older number. That number is a [Fencing Token](../fencing-token/), and it is what makes a paused ex-leader harmless.

The participants are:

- **Candidates**: the instances that want to lead.
- **Arbiter**: the consistent store or quorum that decides who won.
- **Leader**: the winner; it renews its claim and performs the coordinated work.
- **Followers**: the losers; they watch for the leader's claim to lapse.
- **Protected resources**: databases or services that check fencing tokens.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Follower
    Follower --> Candidate: lease missing or expired
    Candidate --> Leader: compare-and-set won (generation + 1)
    Candidate --> Follower: another instance won
    Leader --> Leader: renewal succeeded
    Leader --> Follower: renewal failed or local deadline passed
    Leader --> [*]: graceful shutdown releases lease
```

Every instance starts as a follower and periodically reads the lease record. If the record is missing or expired, it tries to claim it with a compare-and-set that bumps the generation. Exactly one claim succeeds. The winner renews on a timer well inside the lease duration. If a renewal fails, or if the leader cannot renew before its own conservative deadline, it stops leading immediately, even if it is not sure anyone else has taken over.

## Example

The elector below works against any store that offers versioned compare-and-set, such as etcd, a SQL row with a version column, or Kubernetes Lease objects. It uses wall-clock time only for the shared expiry and a local monotonic clock to decide when to step down.

```typescript
export interface LeaseRecord {
  holder: string;
  generation: number;
  expiresAt: number; // wall-clock epoch milliseconds, shared by all candidates
}

export interface LeaseStore {
  read(key: string): Promise<{ record: LeaseRecord; version: number } | undefined>;
  /** Writes only if the stored version still equals expectedVersion (null means "must not exist"). */
  compareAndSet(key: string, expectedVersion: number | null, record: LeaseRecord): Promise<boolean>;
  delete(key: string, expectedVersion: number): Promise<void>;
}

export interface Leadership {
  generation: number; // use as the fencing token
  signal: AbortSignal; // aborted the moment leadership is lost
}

export interface ElectorOptions {
  leaseMs: number;
  renewEveryMs: number;
  clockSkewMs: number;
  wallClock?: () => number;
  monotonic?: () => number;
}

export class LeaderElector {
  private version: number | null = null;
  private current: { generation: number; controller: AbortController; deadline: number } | undefined;
  private timers: ReturnType<typeof setInterval>[] = [];
  private inFlight = false;
  private readonly wallClock: () => number;
  private readonly monotonic: () => number;

  constructor(
    private readonly store: LeaseStore,
    private readonly key: string,
    private readonly candidateId: string,
    private readonly options: ElectorOptions,
    private readonly onElected: (leadership: Leadership) => void,
  ) {
    this.wallClock = options.wallClock ?? Date.now;
    this.monotonic = options.monotonic ?? (() => performance.now());
  }

  get isLeader(): boolean {
    return this.current !== undefined && this.monotonic() < this.current.deadline;
  }

  start(): void {
    void this.tick();
    this.timers.push(
      setInterval(() => void this.tick(), this.options.renewEveryMs),
      setInterval(() => this.checkDeadline(), 250), // watchdog, independent of the store
    );
  }

  async stop(): Promise<void> {
    for (const timer of this.timers) clearInterval(timer);
    if (this.current && this.version !== null) await this.store.delete(this.key, this.version);
    this.stepDown();
  }

  private async tick(): Promise<void> {
    if (this.inFlight) return; // a slow store must not cause overlapping claims
    this.inFlight = true;
    const startedAt = this.monotonic();
    try {
      const existing = await this.store.read(this.key);
      const now = this.wallClock();
      const mine = existing?.record.holder === this.candidateId && this.current !== undefined;
      const expired = !existing || now > existing.record.expiresAt + this.options.clockSkewMs;

      if (!mine && !expired) {
        this.stepDown(); // someone else holds a valid lease
        return;
      }

      const generation = mine ? existing!.record.generation : (existing?.record.generation ?? 0) + 1;
      const record: LeaseRecord = { holder: this.candidateId, generation, expiresAt: now + this.options.leaseMs };
      const won = await this.store.compareAndSet(this.key, existing?.version ?? null, record);
      if (!won) {
        this.stepDown();
        return;
      }

      this.version = (existing?.version ?? 0) + 1;
      // Count the lease from when we started asking, minus a safety margin.
      const deadline = startedAt + this.options.leaseMs - this.options.clockSkewMs;
      if (this.current) {
        this.current.deadline = deadline;
      } else {
        const controller = new AbortController();
        this.current = { generation, controller, deadline };
        this.onElected({ generation, signal: controller.signal });
      }
    } catch (error) {
      console.warn("lease renewal failed", error); // the watchdog steps down if this persists
    } finally {
      this.inFlight = false;
    }
  }

  private checkDeadline(): void {
    if (this.current && this.monotonic() >= this.current.deadline) this.stepDown();
  }

  private stepDown(): void {
    if (!this.current) return;
    this.current.controller.abort(new Error("leadership lost"));
    this.current = undefined;
    this.version = null;
  }
}
```

The example assumes the store increments the version by one on every successful write. Each billing container runs the elector; only the leader runs the nightly job, and the job stops as soon as leadership is lost. Every write to the invoice database carries the generation as a fencing token.

```typescript
interface InvoiceRepository {
  customersToBill(day: string): Promise<string[]>;
  /** Rejects the write if a newer fencing token has already been recorded for this day. */
  createInvoice(customerId: string, day: string, fencingToken: number): Promise<void>;
}

declare const leaseStore: LeaseStore;
declare const invoices: InvoiceRepository;
declare function previousDay(): string;
declare function waitUntilNextRun(signal: AbortSignal): Promise<void>;

const elector = new LeaderElector(
  leaseStore,
  "billing/nightly-invoicing",
  process.env.HOSTNAME ?? "billing-local",
  { leaseMs: 15_000, renewEveryMs: 5_000, clockSkewMs: 1_000 },
  ({ generation, signal }) => void runInvoicingWhileLeader(generation, signal),
);

async function runInvoicingWhileLeader(fencingToken: number, signal: AbortSignal): Promise<void> {
  console.info("elected leader for nightly invoicing, generation " + fencingToken);
  while (!signal.aborted) {
    await waitUntilNextRun(signal);
    const day = previousDay();
    for (const customerId of await invoices.customersToBill(day)) {
      if (signal.aborted) return; // stop the moment we are no longer leader
      await invoices.createInvoice(customerId, day, fencingToken);
    }
  }
}

elector.start();
process.once("SIGTERM", () => void elector.stop());
```

Two layers protect the invoices. The abort signal stops a leader that knows it lost the lease. The fencing token stops one that does not know, for example a container that froze for 20 seconds in the middle of the loop: when it resumes and calls `createInvoice` with generation 41, the repository has already seen generation 42 and refuses.

## When to use

- A task must run on exactly one instance at a time: scheduled jobs, queue partition assignment, cache warmers, or cleanup sweeps.
- Instances of your service are identical and may come and go, so no single one can be designated in configuration.
- A cluster needs one coordinator to order operations or hold metadata, which is the basis of [Leader and Followers](../leader-and-followers/).
- You already run, or can use, a consistent store that supports compare-and-set with expiry.
- A short pause in the coordinated work during failover (seconds) is acceptable.

## When to not use

- The work can be split so each instance handles its own share safely, for example with [Competing Consumers](../competing-consumers/) on a queue. No coordinator means no election and no single point of slowdown.
- You need short-lived mutual exclusion around one operation on one resource, not a long-lived role. Use a [Distributed Lock](../distributed-lock/), which is built on the same lease mechanics but released after each operation.
- Membership is already ordered and stable, and you can derive the leader without voting, such as "the oldest member of the cluster". That is [Emergent Leader](../emergent-leader/).
- Duplicates are harmless or can be made harmless with idempotent operations. Running the job everywhere and deduplicating may be simpler.
- You cannot provide a consistent arbiter. An election over an eventually consistent store, or by timeouts alone, can elect two leaders at once.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Exactly one instance coordinates, which removes conflicts | Leader failover leaves a gap of roughly the lease duration |
| Failover is automatic and needs no operator | The arbiter is a critical dependency that must itself be highly available |
| Works with ordinary, identical, disposable instances | Paused or partitioned ex-leaders can still act unless resources check fencing tokens |
| Builds on widely available primitives (etcd, ZooKeeper, cloud leases) | The leader can become a bottleneck if too much work is centralized |
| Generations make leadership history auditable | Clock skew and timeouts require careful, conservative tuning |

The central tension is between detection speed and false failovers. A short lease means a dead leader is replaced quickly, but a garbage-collection pause or network hiccup can cost a healthy leader its role, causing churn and duplicated startup work. A long lease is stable but leaves the work undone for longer after a real failure. Pick the lease from the outage you can tolerate, then make the leader's actions safe regardless of timing with fencing tokens, because no timeout setting can rule out two instances believing they lead at the same moment.

## Implementation notes

- **The leader must step down on its own clock.** Do not wait to be told. Track a local deadline from when you sent the renewal request, using a monotonic clock, and stop working when it passes.
- **Renew well inside the lease.** Renewing every third of the lease duration tolerates one or two failed renewals.
- **Fence every side effect.** Pass the generation to databases and services and have them reject older values. Martin Kleppmann's essay on distributed locking shows why leases alone cannot guarantee safety.
- **Release on shutdown.** Delete or expire the lease during graceful shutdown so a successor takes over immediately rather than after a timeout.
- **Watch instead of polling where you can.** ZooKeeper watches and etcd's election API notify followers the moment a leader's key disappears.
- **Avoid herding.** In ZooKeeper, each candidate watches only the node immediately before its own in sequence, rather than all of them watching the leader, so that a leader change wakes one process instead of hundreds.
- **Expose leadership.** Report "is leader" and the current generation as metrics. Two instances reporting leadership at once is an alert, not a curiosity.

## Known uses

- Kubernetes control-plane components such as the controller manager and scheduler use Lease objects for leader election, and the client-go library offers a leader-election helper for custom controllers.
- etcd provides an election API in its concurrency package, built on leases and revisions.
- Apache ZooKeeper documents a leader election recipe using ephemeral sequential nodes.
- Raft-based systems such as etcd, HashiCorp Consul, and CockroachDB elect leaders by majority vote for each term.
- Google's Chubby lock service was designed in large part to support leader election for systems such as the Google File System and Bigtable.
- Azure's Leader Election pattern guidance describes using a blob storage lease as a mutual-exclusion mechanism among cloud service instances.

## Related patterns

- [Leader and Followers](../leader-and-followers/): the replication arrangement that leader election makes possible.
- [Lease](../lease/): the time-bounded claim that most practical elections rely on.
- [Fencing Token](../fencing-token/): the generation number that makes stale leaders harmless.
- [Generation Clock](../generation-clock/): numbers each leadership term so the newest one wins.
- [Heartbeat](../heartbeat/): how followers detect that the leader is gone.
- [Distributed Lock](../distributed-lock/): short-lived mutual exclusion built on the same primitives.
- [Emergent Leader](../emergent-leader/): derives the leader from membership order instead of running an election.
- [Quorum](../quorum/): the majority vote used by consensus-based elections.

## References and further reading

- Microsoft, "Leader Election pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapters "Leader and Followers", "Generation Clock", and "Emergent Leader". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Marc Brooker, "Leader election in distributed systems", Amazon Builders' Library, 2019. <https://aws.amazon.com/builders-library/leader-election-in-distributed-systems/>
- Hector Garcia-Molina, "Elections in a Distributed Computing System", *IEEE Transactions on Computers* C-31(1), 1982.
- Cary Gray and David Cheriton, "Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency", ACM Symposium on Operating Systems Principles (SOSP), 1989.
- Mike Burrows, "The Chubby lock service for loosely-coupled distributed systems", OSDI, 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann, "How to do distributed locking", 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Kubernetes documentation, "Leases". <https://kubernetes.io/docs/concepts/architecture/leases/>
- Wikipedia, "Leader election". <https://en.wikipedia.org/wiki/Leader_election>
