---
title: Distributed Lock
slug: distributed-lock
category: distributed-systems
kind: pattern
summary: Use a shared, fault-tolerant lock service so that only one process across many machines performs a given piece of work at a time.
aliases:
  - Distributed Mutex
  - Cluster Lock
tags:
  - coordination
  - concurrency
  - mutual-exclusion
  - leases
related:
  - lease
  - fencing-token
  - leader-election
  - pessimistic-offline-lock
  - optimistic-concurrency-control
  - heartbeat
  - quorum
---

# Distributed Lock

## Summary

A distributed lock gives [mutual exclusion](https://en.wikipedia.org/wiki/Mutual_exclusion) across processes on different machines. A process acquires the lock from a shared lock service before touching a shared resource and releases it afterward. Because the holder can crash or stall, the lock expires after a time-to-live, which means it is really a lease, and correctness then needs a [Fencing Token](../fencing-token/) as well.

## Also known as

Distributed mutex, cluster lock. Lock services usually implement it with a [Lease](../lease/).

## Intent

Ensure that at most one process at a time performs an operation that must not run concurrently, even when the processes run on different machines and any of them can fail.

## Problem

A billing platform runs its nightly invoice job on six identical worker instances, for redundancy. Each worker wakes at 02:00 and generates invoices for customers whose billing period has ended. On the first night, all six do it: every customer gets six invoices and six charges on their card.

An in-process mutex does not help, because the six workers share no memory. A row lock held inside one database transaction for the whole run works until the run takes forty minutes and the transaction blocks vacuum, replication, and every other writer to that table. What the workers need is a lock that lives outside all of them, that every one of them can see, and that does not stay locked forever if the worker holding it crashes halfway through.

The same shape of problem appears everywhere: only one instance should run a schema migration, rebuild a cache, rotate a credential, or process files from a shared bucket.

## Context and forces

- **No shared memory.** Processes coordinate only through messages or a shared store.
- **Holders fail.** A process can crash while holding the lock, so the lock must eventually free itself.
- **Holders stall.** A garbage collection pause, a swapped-out page, or a frozen virtual machine can stop a process for seconds without it noticing. When it resumes, it may believe it still holds a lock that has expired.
- **Clocks are unreliable.** Expiry depends on time, and [clock skew](https://en.wikipedia.org/wiki/Clock_skew) between machines breaks naive expiry logic.
- **Efficiency versus correctness.** Sometimes a lock only prevents duplicated work (annoying but harmless); sometimes it prevents corruption (unacceptable). The two need very different strength.
- **The lock service can fail too.** A lock stored on a single node vanishes with it, or, after failover to a stale replica, may be granted twice.

## Solution

Store lock state in a shared service and acquire it with an atomic conditional write: "set this key to my unique owner ID only if it does not exist", with a time-to-live (TTL). The holder does its work, renews the TTL periodically if the work is long, and releases the lock with another conditional operation: "delete this key only if it still holds my owner ID". The owner ID check stops a process whose lock has expired from deleting someone else's lock.

Martin Kleppmann's analysis separates two purposes, and you should know which one you have:

- **Efficiency.** The lock stops duplicate work. If it occasionally fails and two processes run, you pay some wasted computation or a duplicate email. A single Redis node or a database row is usually good enough.
- **Correctness.** Two concurrent holders would corrupt data or charge a customer twice. Then you need a lock service built on consensus (ZooKeeper, etcd, Consul, or Chubby), and you need every write to the protected resource to carry a [Fencing Token](../fencing-token/) that the resource checks. A TTL-based lock alone cannot be correct, because a paused holder cannot know its lease expired.

The participants are:

- **Lock service**: holds lock state, enforces atomic acquire and release, and expires abandoned locks. Ideally replicated with consensus.
- **Lock client**: generates a unique owner ID, acquires, renews, and releases.
- **Protected resource**: the database, file store, or external API being guarded; for correctness it must validate fencing tokens.
- **Lease**: the TTL that bounds how long a dead holder can block others.

## Structure

```mermaid
sequenceDiagram
    participant W1 as Worker 1
    participant L as Lock service
    participant W2 as Worker 2
    W1->>L: SET lock:invoices owner=w1 NX PX 30000
    L-->>W1: OK
    W2->>L: SET lock:invoices owner=w2 NX PX 30000
    L-->>W2: nil (held)
    loop every 10 s while working
        W1->>L: extend if owner=w1
    end
    W1->>L: delete if owner=w1
    L-->>W1: released
    W2->>L: SET lock:invoices owner=w2 NX PX 30000
    L-->>W2: OK
```

Worker 1 acquires the lock atomically; Worker 2's attempt fails because the key exists. Worker 1 renews while it works and deletes the key only after checking it still owns it. On the next attempt, Worker 2 acquires the lock. If Worker 1 had crashed, the key would have expired after 30 seconds and Worker 2 would have acquired it then.

## Example

This TypeScript lock uses Redis commands through a small client interface: `SET key value NX PX ttl` to acquire, and Lua scripts to extend and release only when the caller is still the owner. It is suitable for efficiency locks. The usage section shows where a correctness lock would add fencing.

```typescript
export interface RedisLike {
  set(key: string, value: string, mode: "NX", expiry: "PX", ttlMs: number): Promise<"OK" | null>;
  eval(script: string, keys: string[], args: (string | number)[]): Promise<number>;
}

const EXTEND_IF_OWNER = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("PEXPIRE", KEYS[1], ARGV[2])
  end
  return 0
`;

const RELEASE_IF_OWNER = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("DEL", KEYS[1])
  end
  return 0
`;

export class LockLostError extends Error {}

export class DistributedLock {
  constructor(
    private readonly redis: RedisLike,
    private readonly ttlMs = 30_000,
  ) {}

  /** Runs work while holding the lock; returns undefined if another process holds it. */
  async withLock<T>(name: string, work: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> {
    const key = `lock:${name}`;
    const owner = crypto.randomUUID();

    const acquired = await this.redis.set(key, owner, "NX", "PX", this.ttlMs);
    if (acquired !== "OK") return undefined;

    const lost = new AbortController();
    const renew = setInterval(async () => {
      try {
        const extended = await this.redis.eval(EXTEND_IF_OWNER, [key], [owner, this.ttlMs]);
        if (extended !== 1) lost.abort(new LockLostError(`lost lock ${name}`));
      } catch (error) {
        lost.abort(error); // cannot confirm ownership: assume it is gone
      }
    }, Math.floor(this.ttlMs / 3));

    try {
      return await work(lost.signal);
    } finally {
      clearInterval(renew);
      await this.redis.eval(RELEASE_IF_OWNER, [key], [owner]).catch(() => 0); // expiry cleans up anyway
    }
  }
}
```

The nightly invoice job uses it so that only one of the six workers does the run. The work checks the abort signal between customers, so a worker that loses its lock stops quickly instead of carrying on blindly.

```typescript
interface Customer { id: string }

declare const redis: RedisLike;
declare function customersDueForInvoice(): AsyncIterable<Customer>;
declare function generateInvoice(customerId: string, period: string): Promise<void>;

const locks = new DistributedLock(redis, 30_000);

export async function runNightlyInvoicing(period: string): Promise<void> {
  const result = await locks.withLock(`invoicing:${period}`, async (signal) => {
    let count = 0;
    for await (const customer of customersDueForInvoice()) {
      signal.throwIfAborted();
      // generateInvoice is idempotent per (customer, period), so a rare double run is harmless.
      await generateInvoice(customer.id, period);
      count++;
    }
    return count;
  });

  if (result === undefined) console.info(`invoicing ${period}: another worker holds the lock`);
  else console.info(`invoicing ${period}: ${result} invoices generated`);
}
```

Notice the comment on `generateInvoice`. The abort check narrows the window in which two workers overlap, but cannot close it: a worker can pause right after `throwIfAborted` returns, its lock can expire, and another worker can start. That is why this lock is paired with an idempotent operation (a unique constraint on customer and period). If you cannot make the operation idempotent, issue a fencing token on acquisition and have the database reject stale tokens; see [Fencing Token](../fencing-token/).

## When to use

- Several instances of a service could run the same scheduled job, and you want one to do it.
- Exactly one process should perform a migration, a cache rebuild, a credential rotation, or a compaction at a time.
- A shared external resource (a file, a third-party account, a legacy system) cannot handle concurrent writers and offers no transactions of its own.
- You need a short critical section across services, and you can also fence or make idempotent the writes it protects.

## When to not use

- The resource is a database that supports transactions or conditional writes. Use [Optimistic Concurrency Control](../optimistic-concurrency-control/), a unique constraint, or a row lock in a short transaction instead.
- You need a long-lived single active instance, such as a scheduler or primary. [Leader Election](../leader-election/) is the purpose-built pattern, though it usually rests on the same lease mechanism.
- You are locking a business record while a user edits it over minutes or hours; that is a [Pessimistic Offline Lock](../pessimistic-offline-lock/), a different, application-level concern.
- You need correctness, but your lock service is a single node or a replicated store without consensus, and you cannot add fencing.
- High-throughput work that could be partitioned instead: give each worker its own shard of keys and avoid the lock altogether.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Simple mental model: acquire, work, release | Cannot guarantee exclusion on its own; pauses and clock problems break it |
| Works across languages, hosts, and services | Adds a dependency on the lock service's availability |
| Expiry prevents crashed holders from blocking forever | TTL tuning is a trade between recovery time and false expiry |
| Consensus-based services give strong guarantees | Consensus-based services add latency and operational cost |
| Cheap to add for efficiency use cases | Easy to mistake an efficiency lock for a correctness lock |

The central tension is between liveness and safety. A lock that never expires is safe while its holder lives and blocks the system forever when it dies. A lock that expires keeps the system moving but allows, in rare timing, two holders. No TTL value removes that window, because a process cannot detect its own pause. The honest resolution is to decide which kind of lock you need: accept rare overlap and make work idempotent, or make the protected resource enforce exclusion with fencing tokens.

## Implementation notes

- **Unique owner per acquisition.** Use a random value per acquire, not a hostname, so a restarted process cannot release a lock it no longer holds.
- **Release only if owner.** Plain `DEL` after expiry deletes another process's lock. Always compare and delete atomically.
- **Renew at a fraction of the TTL.** Renewing at one-third leaves room for a missed renewal. Stop work when renewal fails.
- **Pick the TTL deliberately.** It is your worst-case recovery time after a crash, and also the minimum pause that causes overlap.
- **Know your lock service's failure model.** Redis with asynchronous replication can lose a lock on failover. The Redlock algorithm, which acquires a majority of independent Redis nodes, was debated at length by Kleppmann and Redis's author Salvatore Sanfilippo; read both sides before relying on it for correctness.
- **Prefer consensus services for correctness.** ZooKeeper ephemeral sequential nodes, etcd leases with the `Lock` API, and Consul sessions are built for this, and they expose monotonically increasing revisions you can use as fencing tokens.
- **Avoid lock-holding across slow I/O** when you can; shorter critical sections leave less room for pauses.

## Known uses

- Google's Chubby lock service, which Bigtable and GFS used for leader election and coarse-grained locking.
- Apache ZooKeeper, whose lock recipe uses ephemeral sequential znodes.
- etcd, whose concurrency API offers `Lock` and `Unlock` tied to a lease.
- HashiCorp Consul sessions and the `consul lock` command.
- Redis `SET NX PX` locks and the Redlock algorithm.
- PostgreSQL advisory locks, for processes that already share one database.

## Related patterns

- [Lease](../lease/): a time-bounded grant; most distributed locks are leases, and the lease's expiry is where the safety gap comes from.
- [Fencing Token](../fencing-token/): the monotonically increasing number that lets the protected resource reject a stale lock holder; needed for correctness.
- [Leader Election](../leader-election/): a long-lived lock that makes one instance the leader; same mechanism, different lifetime and purpose.
- [Pessimistic Offline Lock](../pessimistic-offline-lock/): locks business records across user sessions inside one application's database.
- [Optimistic Concurrency Control](../optimistic-concurrency-control/): detects conflicting writes at commit instead of preventing them; often a better fit when the resource is a database.
- [Heartbeat](../heartbeat/): how lock services learn that a holder is still alive and keep its lease.
- [Quorum](../quorum/): the majority agreement that makes consensus-based lock services safe across node failures.

## References and further reading

- Martin Kleppmann, "How to do distributed locking", 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Salvatore Sanfilippo, "Is Redlock safe?", antirez.com, 2016. <http://antirez.com/news/101>
- Mike Burrows, "The Chubby lock service for loosely-coupled distributed systems", 7th USENIX Symposium on Operating Systems Design and Implementation (OSDI), 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, and Benjamin Reed, "ZooKeeper: Wait-free coordination for Internet-scale systems", USENIX Annual Technical Conference, 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 8, "The Trouble with Distributed Systems". <https://dataintensive.net/>
- Redis, "Distributed Locks with Redis", Redis documentation. <https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/>
- etcd, "API reference: concurrency", etcd documentation. <https://etcd.io/docs/v3.5/dev-guide/api_concurrency_reference_v3/>
- Cary G. Gray and David R. Cheriton, "Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency", Proceedings of the 12th ACM Symposium on Operating Systems Principles (SOSP), 1989.
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; the "Lease" pattern is online at martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/time-bound-lease.html>
- Wikipedia, "Distributed lock manager". <https://en.wikipedia.org/wiki/Distributed_lock_manager>
