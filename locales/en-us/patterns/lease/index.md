---
title: Lease
slug: lease
category: distributed-systems
kind: pattern
summary: Grant a node a right (ownership, leadership, a cached copy) that expires automatically after a bounded time unless the holder renews it, so a crashed or cut-off holder never blocks the system forever.
aliases:
  - Time-Bound Lease
  - Lease-Based Lock
tags:
  - coordination
  - fault-tolerance
  - leadership
  - distributed-systems
related:
  - distributed-lock
  - fencing-token
  - heartbeat
  - leader-election
  - generation-clock
  - state-watch
  - clock-bound-wait
  - replicated-log
---

# Lease

## Summary

A lease is a time-limited grant. A coordinator gives a node some right, such as "you are the only one allowed to run the billing job" or "you may cache this file", for a fixed duration. The holder must renew the lease before it expires. If the holder crashes, hangs, or loses its network, it stops renewing, the lease runs out, and the coordinator can safely grant it to someone else without ever hearing from the original holder again.

## Also known as

Time-bound lease. A lock built on a lease is sometimes called a lease-based lock; ZooKeeper's sessions and etcd's leases are lease implementations under other names.

## Intent

Give one node exclusive or privileged access to a resource for a bounded period, so that the system can recover automatically when the holder fails, without needing the holder's cooperation and without guessing whether it is dead or merely slow.

## Problem

You run a fleet of identical scheduler instances, and exactly one of them should run the nightly billing run at a time. Running it twice double-charges customers; not running it means nobody gets invoiced. A plain lock in a shared store looks like the answer: whoever writes `billing-run: owner=scheduler-2` first wins.

Then `scheduler-2` is terminated by an autoscaler halfway through. Its lock row stays there. No one else can take the lock, because as far as the store knows, `scheduler-2` still holds it. An operator gets paged at 3 a.m. to delete a row by hand.

The underlying difficulty is that in a distributed system you cannot tell a crashed node from a slow one or one cut off by a [network partition](https://en.wikipedia.org/wiki/Network_partition). Any mechanism that waits for the holder to say "I am done" will wait forever when the holder cannot speak. You need a grant that ends on its own.

## Context and forces

- **Failures are silent.** A dead holder sends no goodbye. The system must make progress without it.
- **Exclusivity matters.** Two holders at once means duplicate work, conflicting writes, or split-brain leadership.
- **Clocks are imperfect.** Each node measures time with its own clock, and clocks drift. Durations measured on one machine only approximately match durations on another.
- **Processes pause.** Garbage collection, virtual machine migration, and swapping can freeze a process for seconds without it noticing.
- **Recovery speed competes with stability.** Short leases recover quickly but cost more renewal traffic and risk expiring during brief hiccups; long leases are cheap but leave the resource orphaned longer after a crash.
- **The coordinator must be reliable.** If the lease state itself can be lost or diverge across replicas, exclusivity is gone.

## Solution

Store leases in a coordinator that is itself fault tolerant, usually a small consensus-based cluster replicating its state through a [Replicated Log](../replicated-log/). A lease has a name, a holder, a time-to-live (TTL), and an expiry. The protocol is:

1. **Acquire.** A node asks for the lease with a TTL. If nobody holds it, or the current lease has expired, the coordinator grants it, records the holder, and returns a lease ID that increases on every new grant.
2. **Renew.** The holder periodically refreshes the lease, typically every third of the TTL, which pushes the expiry forward. Renewals act like a [Heartbeat](../heartbeat/) that carries authority.
3. **Release.** A holder that finishes early releases the lease explicitly so others need not wait.
4. **Expire.** The coordinator checks expiries using its own monotonic clock. An expired lease is removed, and the next acquirer gets it.

The crucial discipline is on the holder's side. The holder starts its own timer **before** sending the acquire or renew request and treats the lease as valid only until that start time plus the TTL, minus a safety margin for clock drift. Because the holder's timer starts earlier than the coordinator's, the holder always believes the lease ends before the coordinator does. When the holder cannot renew in time, it stops acting on the lease before anyone else can be granted it.

Clock drift between machines is bounded but real, so the margin matters. The lease ID also matters: a holder that was paused can wake up believing it still holds the lease. Passing the lease ID as a [Fencing Token](../fencing-token/) to downstream resources lets them reject the stale holder's writes.

The participants are:

- **Coordinator (lease manager)**: stores leases, grants, renews, and expires them, all using its own monotonic clock.
- **Lease holder**: acquires, renews, and releases the lease, and tracks its own conservative view of validity.
- **Protected resource**: the job, partition, or data the lease guards; ideally it checks the fencing token.
- **Contenders**: other nodes waiting to acquire the lease when it becomes free, often by watching the lease key.

## Structure

```mermaid
sequenceDiagram
    participant A as Scheduler A
    participant C as Lease coordinator
    participant B as Scheduler B
    A->>C: acquire("billing-run", ttl 15s)
    C-->>A: granted, leaseId 41
    loop every 5s
        A->>C: renew("billing-run", 41)
        C-->>A: renewed
    end
    Note over A: process pauses or crashes
    B->>C: acquire("billing-run")
    C-->>B: held by A
    Note over C: no renewal for 15s, lease 41 expires
    B->>C: acquire("billing-run", ttl 15s)
    C-->>B: granted, leaseId 42
```

Scheduler A acquires the lease and renews it well before each expiry. When A stops renewing, the coordinator keeps the lease for the full TTL, because it cannot tell whether A is dead or slow. Only after the TTL passes does B get the lease, with a higher lease ID. If A wakes up later, its own timer has already told it the lease is gone, and if it tries to write anyway, the higher lease ID lets the storage reject it.

## Example

The coordinator below is an in-memory model of what a consensus-backed store such as etcd provides. It uses `performance.now()`, a monotonic clock, so wall-clock adjustments cannot extend or shorten leases.

```typescript
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

export interface LeaseGrant {
  readonly name: string;
  readonly holder: string;
  readonly leaseId: number;
  readonly ttlMs: number;
}

interface LeaseRecord extends LeaseGrant {
  expiresAt: number; // coordinator's monotonic clock
}

export class LeaseCoordinator {
  private readonly leases = new Map<string, LeaseRecord>();
  private lastLeaseId = 0;

  constructor(private readonly now: () => number = () => performance.now()) {}

  acquire(name: string, holder: string, ttlMs: number): LeaseGrant | undefined {
    const current = this.leases.get(name);
    if (current && current.expiresAt > this.now()) return undefined;
    const record: LeaseRecord = {
      name, holder, ttlMs, leaseId: ++this.lastLeaseId, expiresAt: this.now() + ttlMs,
    };
    this.leases.set(name, record);
    return record;
  }

  renew(name: string, leaseId: number): boolean {
    const current = this.leases.get(name);
    if (!current || current.leaseId !== leaseId || current.expiresAt <= this.now()) return false;
    current.expiresAt = this.now() + current.ttlMs;
    return true;
  }

  release(name: string, leaseId: number): void {
    if (this.leases.get(name)?.leaseId === leaseId) this.leases.delete(name);
  }

  currentLeaseId(name: string): number | undefined {
    const current = this.leases.get(name);
    return current && current.expiresAt > this.now() ? current.leaseId : undefined;
  }
}
```

The holder keeps a conservative local deadline, renews at a third of the TTL, and exposes an `AbortSignal` that fires the moment it can no longer be sure it holds the lease.

```typescript
export class LeaseHolder {
  private grant: LeaseGrant | undefined;
  private validUntil = 0;
  private renewTimer: NodeJS.Timeout | undefined;
  private controller = new AbortController();

  constructor(
    private readonly coordinator: LeaseCoordinator,
    private readonly name: string,
    private readonly nodeId: string,
    private readonly ttlMs = 15_000,
    private readonly driftMarginMs = 500,
  ) {}

  get leaseId(): number | undefined {
    return this.isValid() ? this.grant?.leaseId : undefined;
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  isValid(): boolean {
    return this.grant !== undefined && performance.now() < this.validUntil;
  }

  async tryAcquire(): Promise<boolean> {
    const sentAt = performance.now(); // start the clock before the request
    const grant = this.coordinator.acquire(this.name, this.nodeId, this.ttlMs);
    if (!grant) return false;
    this.grant = grant;
    this.controller = new AbortController();
    this.validUntil = sentAt + this.ttlMs - this.driftMarginMs;
    this.scheduleRenewal();
    return true;
  }

  private scheduleRenewal(): void {
    this.renewTimer = setTimeout(() => this.renew(), this.ttlMs / 3);
  }

  private renew(): void {
    if (!this.grant) return;
    const sentAt = performance.now();
    if (sentAt < this.validUntil && this.coordinator.renew(this.name, this.grant.leaseId)) {
      this.validUntil = sentAt + this.ttlMs - this.driftMarginMs;
      this.scheduleRenewal();
    } else {
      this.lose();
    }
  }

  release(): void {
    if (this.grant) this.coordinator.release(this.name, this.grant.leaseId);
    this.lose();
  }

  private lose(): void {
    clearTimeout(this.renewTimer);
    this.grant = undefined;
    this.controller.abort(new Error(`lease ${this.name} lost`));
  }
}
```

Here two scheduler instances compete for the billing run. The winner passes its lease ID with every write so the invoice store can fence out a stale holder.

```typescript
interface InvoiceStore {
  writeInvoice(customerId: string, cents: number, fencingToken: number): Promise<void>;
}

async function runBillingIfLeader(holder: LeaseHolder, store: InvoiceStore, customers: string[]) {
  if (!(await holder.tryAcquire())) return "another instance is billing";
  try {
    for (const customerId of customers) {
      holder.signal.throwIfAborted(); // stop the moment the lease is in doubt
      const token = holder.leaseId;
      if (token === undefined) throw new Error("lease expired before write");
      await store.writeInvoice(customerId, 4_900, token);
    }
    return "billing complete";
  } finally {
    holder.release();
  }
}

const coordinator = new LeaseCoordinator();
const seenTokens = new Map<string, number>();
const store: InvoiceStore = {
  async writeInvoice(customerId, cents, token) {
    const highest = seenTokens.get("billing") ?? 0;
    if (token < highest) throw new Error(`stale lease ${token}; current is ${highest}`);
    seenTokens.set("billing", token);
    await sleep(5);
    console.log(`invoiced ${customerId} ${cents} cents under lease ${token}`);
  },
};

const a = new LeaseHolder(coordinator, "billing-run", "scheduler-a");
const b = new LeaseHolder(coordinator, "billing-run", "scheduler-b");
const results = await Promise.all([
  runBillingIfLeader(a, store, ["cus_1", "cus_2"]),
  runBillingIfLeader(b, store, ["cus_1", "cus_2"]),
]);
console.log(results); // one "billing complete", one "another instance is billing"
```

In production the coordinator is remote, so `acquire` and `renew` become network calls with timeouts. The important parts survive that change: the local deadline starts before the request is sent, the renewal interval leaves room for two or three failed attempts, and the fencing token travels with every side effect.

## When to use

- Exactly one node should perform a role at a time (scheduler, partition owner, leader of a group), and failures must be recovered automatically.
- You hand out a right that the holder might never give back because it can crash or become unreachable: locks, cached copies, ownership of a range.
- A replica needs to serve reads locally without a consensus round per read, and you can bound clock drift (leader leases, range leaseholders).
- Clients register ephemeral state (service registrations, presence) that should disappear when the client disappears.
- You already have a consistent coordinator such as etcd, ZooKeeper, Consul, or a database with conditional writes.

## When to not use

- Correctness depends on the holder never overlapping with a successor, and the protected resource cannot check a fencing token. A paused process can outlive its lease; a lease alone cannot prevent that.
- Clocks on your nodes can jump or run at wildly different rates (unmanaged hardware, suspended laptops, some virtualized environments) and you cannot bound drift.
- The work is idempotent and duplicates are harmless. Running it on every node, or using an [Idempotency Key](../idempotency-key/), is simpler than coordinating exclusivity.
- You only need liveness information, not authority. A [Heartbeat](../heartbeat/) is enough.
- The coordinator itself is a single non-replicated server. Its failure loses all leases, and its recovery must wait out the longest TTL before granting anything new.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Recovers automatically from crashed or partitioned holders | Recovery takes up to one full TTL, during which the resource is unowned |
| No need to distinguish dead from slow nodes | Relies on bounded clock drift between holder and coordinator |
| Renewals double as a liveness signal | A paused holder can still act after expiry unless fenced |
| Enables cheap local reads for leader and range leases | Renewal traffic grows with the number of leases and shrinks as TTL grows |
| Simple to build on any consistent store with conditional writes | Choosing the TTL is a real tuning problem with no universal answer |

The central tension is the TTL. A short TTL brings fast failover but more renewal load and more spurious expiries when a holder hits a brief network or garbage collection pause. A long TTL is calm and cheap but leaves the resource orphaned for longer after a real failure. Most systems settle between a few seconds and a minute, renew at a third of the TTL, and add fencing so that a spurious expiry costs some wasted work rather than corrupted data.

## Implementation notes

- **Use monotonic clocks.** Measure durations with `performance.now()` or `process.hrtime.bigint()`, never `Date.now()`, which can jump when NTP corrects the wall clock.
- **Start the holder's clock early.** Record the time before sending the request, not when the response arrives. Network delay then works in your favor.
- **Subtract a drift margin.** [Clock drift](https://en.wikipedia.org/wiki/Clock_drift) between machines is typically small, but a margin of a few percent of the TTL covers it.
- **Coordinator failover.** A new coordinator leader that does not know when existing leases were last renewed must assume they were just renewed and give each one a full TTL before expiring it. Joshi's description of the pattern makes this point; it keeps leases safe across leader changes.
- **Fence side effects.** Give each grant a strictly increasing ID ([Generation Clock](../generation-clock/) style) and have storage reject lower IDs. Martin Kleppmann's analysis of distributed locking explains why this is necessary.
- **Let contenders watch.** Instead of polling, contenders can subscribe to the lease key with [State Watch](../state-watch/) and try to acquire as soon as it is deleted or expires.
- **Test with an injectable clock.** The coordinator's `now` parameter lets tests advance time and verify expiry without sleeping.

## Known uses

- Gray and Cheriton introduced leases in 1989 to keep cached files consistent in the V distributed system.
- Google's Chubby lock service grants sessions and locks with leases, and Chubby's master itself holds a master lease.
- etcd exposes leases with TTLs; keys attached to a lease are deleted when it expires, and etcd-based leader election builds on them.
- Apache ZooKeeper sessions behave as leases: ephemeral nodes vanish when the session times out.
- Kubernetes uses Lease objects in the `coordination.k8s.io` API group for node heartbeats and for leader election among controller replicas.
- CockroachDB assigns each range a leaseholder that serves reads and coordinates writes for that range.
- HDFS clients hold leases on files they are writing, which the NameNode recovers when they expire.

## Related patterns

- [Distributed Lock](../distributed-lock/): a lock is a use of a lease; making the lock time-bound is what lets it survive a crashed holder.
- [Fencing Token](../fencing-token/): protects resources from a holder whose lease expired while it was paused.
- [Heartbeat](../heartbeat/): reports liveness without granting authority; lease renewals carry both.
- [Leader Election](../leader-election/): the elected leader often holds a lease that defines how long its leadership is guaranteed.
- [Generation Clock](../generation-clock/): increasing lease IDs act as generations to order successive holders.
- [State Watch](../state-watch/): lets contenders react to a lease being released or expiring.
- [Clock-Bound Wait](../clock-bound-wait/): another pattern that turns bounded clock uncertainty into a correctness argument.
- [Replicated Log](../replicated-log/): how the coordinator keeps lease state durable and consistent.

## References and further reading

- Cary G. Gray and David R. Cheriton, "Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency", Proceedings of the 12th ACM Symposium on Operating Systems Principles (SOSP), 1989. <https://doi.org/10.1145/74850.74870>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, "Lease", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/lease.html>
- Mike Burrows, "The Chubby lock service for loosely-coupled distributed systems", OSDI 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Martin Kleppmann, "How to do distributed locking", 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 8, "The Trouble with Distributed Systems". <https://dataintensive.net/>
- Kubernetes documentation, "Leases". <https://kubernetes.io/docs/concepts/architecture/leases/>
- etcd documentation, "etcd API" (lease API). <https://etcd.io/docs/v3.5/learning/api/>
- Wikipedia, "Lease (computer science)". <https://en.wikipedia.org/wiki/Lease_(computer_science)>
