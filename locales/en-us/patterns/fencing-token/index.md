---
title: Fencing Token
slug: fencing-token
category: distributed-systems
kind: pattern
summary: Issue a monotonically increasing number with every lock or lease grant, and have the protected resource reject any request carrying a number lower than one it has already seen.
aliases:
  - Fencing Number
  - Lock Sequencer
tags:
  - coordination
  - leases
  - split-brain
  - safety
related:
  - distributed-lock
  - lease
  - generation-clock
  - leader-election
  - optimistic-concurrency-control
  - primary-replica-replication
  - idempotent-receiver
---

# Fencing Token

## Summary

A fencing token is a number that a lock service hands out with every lock or lease, increasing each time. The holder sends the token with every write to the protected resource, and the resource remembers the highest token it has accepted and rejects anything older. A process that lost its lock without knowing it, because it paused or was partitioned, is thereby "fenced off" and cannot corrupt data.

## Also known as

Fencing number. Google's Chubby calls the equivalent a "sequencer". Consensus protocols and Joshi's [Generation Clock](../generation-clock/) use the same idea under the names epoch, term, or generation.

## Intent

Make mutual exclusion safe even when lock holders can stall, lose their lease, and resume without noticing, by moving the final check from the client, which cannot know it was paused, to the resource, which sees every write.

## Problem

A payments company runs a settlement exporter: a process that, once per hour, holds a [Distributed Lock](../distributed-lock/) and writes the hour's settlement file into a shared store from which the bank collects it. Two instances run for redundancy; the lock ensures only one writes.

One day, instance A acquires the lock with a 30-second lease and starts writing. Partway through, its runtime performs a long [garbage collection](https://en.wikipedia.org/wiki/Tracing_garbage_collection) pause, its virtual machine is live-migrated, and it freezes for 40 seconds. The lease expires. Instance B acquires the lock, writes a complete, correct file, and finishes. Then A wakes up. From A's point of view no time has passed; it still "holds" the lock, and it writes its half-finished, now stale settlement rows over B's file. The bank collects a corrupted file.

A checked the lock before writing, and it renewed its lease on schedule. None of that helped, because the pause happened between the check and the write. No amount of client-side checking closes that window: a process cannot detect its own pause at the moment it is paused. This is the gap Martin Kleppmann highlighted in his 2016 analysis of distributed locking.

## Context and forces

- **Processes pause without warning.** Garbage collection, virtual machine suspension, swapping, and blocked I/O can stop a process for seconds or minutes.
- **Networks delay messages.** A write sent before the lease expired can arrive after it expired.
- **Leases must expire.** Without expiry a crashed holder blocks everyone forever; with expiry, two processes can believe they hold the lock.
- **Only the resource sees the truth.** The storage system sees writes in the order it applies them, regardless of what each client believes.
- **Resources vary in capability.** Some can store and compare a token; some third-party APIs cannot.
- **Tokens must be totally ordered.** The resource needs to decide "newer or older" without consulting the lock service.

## Solution

Have the lock service attach a monotonically increasing number to every grant. Each successful acquisition gets a higher number than any previous acquisition of that lock. Consensus-based lock services already have such numbers: ZooKeeper's transaction ID (zxid) or a znode's version, etcd's revision, a Raft term, a database sequence.

The client includes its token in every request to the protected resource. The resource keeps, per protected object, the highest token it has accepted. It applies a request only if the request's token is greater than or equal to that stored value, updating the stored value as it goes, and rejects the request otherwise. The check and the write must be one atomic step, typically a conditional update.

Now replay the problem. A acquires token 33. B later acquires token 34 and writes with it; the store records 34. A wakes and writes with token 33. The store sees 33 < 34 and rejects the write. A learns it has lost the lock and stops. B's file is intact.

The participants are:

- **Token issuer**: the lock or lease service; guarantees strictly increasing tokens per lock.
- **Client**: acquires the lock, receives the token, and sends it with every write.
- **Protected resource**: stores the highest token seen per object and rejects older tokens atomically.
- **Token**: an integer, or a tuple such as (term, sequence), with a total order.

## Structure

```mermaid
sequenceDiagram
    participant A as Exporter A
    participant L as Lock service
    participant B as Exporter B
    participant S as Settlement store
    A->>L: acquire lock
    L-->>A: granted, token 33
    Note over A: long pause, lease expires
    B->>L: acquire lock
    L-->>B: granted, token 34
    B->>S: write file, token 34
    S-->>B: ok (highest = 34)
    A->>S: write file, token 33
    S-->>A: rejected, 33 < 34
```

The lock service is the only party that issues tokens, and it only ever increases them. The store is the only party that enforces them. Neither depends on clocks, and neither needs to know whether A was paused, partitioned, or simply slow: an older token is always refused once a newer one has been used.

## Example

The following TypeScript uses PostgreSQL for both roles, which is realistic for many teams: a `locks` table with a sequence issues tokens, and the `settlement_files` table enforces them. The same structure works with etcd revisions or ZooKeeper zxids as tokens and any store that supports conditional writes.

```typescript
export interface SqlClient {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Grant { name: string; owner: string; token: bigint }

export class StaleTokenError extends Error {
  constructor(public readonly fileId: string, public readonly token: bigint) {
    super(`write to ${fileId} rejected: token ${token} is older than the latest accepted`);
    this.name = "StaleTokenError";
  }
}

// Schema:
//   CREATE SEQUENCE lock_tokens;
//   CREATE TABLE locks (name text PRIMARY KEY, owner text NOT NULL, token bigint NOT NULL, expires_at timestamptz NOT NULL);
//   CREATE TABLE settlement_files (id text PRIMARY KEY, body text NOT NULL, fencing_token bigint NOT NULL);

export class LeaseLockService {
  constructor(private readonly db: SqlClient) {}

  /** Grants the lock with a fresh, strictly higher token, or returns undefined if it is held. */
  async acquire(name: string, ttlMs: number): Promise<Grant | undefined> {
    const owner = crypto.randomUUID();
    const rows = await this.db.query<{ token: string }>(
      `INSERT INTO locks (name, owner, token, expires_at)
       VALUES ($1, $2, nextval('lock_tokens'), now() + $3 * interval '1 millisecond')
       ON CONFLICT (name) DO UPDATE
         SET owner = EXCLUDED.owner, token = EXCLUDED.token, expires_at = EXCLUDED.expires_at
         WHERE locks.expires_at < now()
       RETURNING token::text AS token`,
      [name, owner, ttlMs],
    );
    return rows[0] ? { name, owner, token: BigInt(rows[0].token) } : undefined;
  }
}

export class SettlementStore {
  constructor(private readonly db: SqlClient) {}

  /** Writes only if no newer token has already written this file. */
  async writeFile(fileId: string, body: string, token: bigint): Promise<void> {
    const rows = await this.db.query<{ id: string }>(
      `INSERT INTO settlement_files (id, body, fencing_token)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE
         SET body = EXCLUDED.body, fencing_token = EXCLUDED.fencing_token
         WHERE settlement_files.fencing_token <= EXCLUDED.fencing_token
       RETURNING id`,
      [fileId, body, token.toString()],
    );
    if (rows.length === 0) throw new StaleTokenError(fileId, token);
  }
}
```

The exporter acquires a grant and passes its token on every write. If the write is rejected, the exporter knows for certain that someone else holds a newer lock, and stops.

```typescript
declare const db: SqlClient;
declare function buildSettlementFile(hour: string): Promise<string>;

const lockService = new LeaseLockService(db);
const store = new SettlementStore(db);

export async function exportSettlement(hour: string): Promise<"written" | "skipped" | "fenced"> {
  const grant = await lockService.acquire(`settlement:${hour}`, 30_000);
  if (!grant) return "skipped";

  const body = await buildSettlementFile(hour); // may take a while; we might pause here

  try {
    await store.writeFile(`settlement-${hour}`, body, grant.token);
    return "written";
  } catch (error) {
    if (error instanceof StaleTokenError) {
      console.warn(`exporter fenced off for ${hour}: a newer holder has written`);
      return "fenced";
    }
    throw error;
  }
}
```

The store uses `<=` rather than `<` so that one holder can write the same file several times with its own token, for example in chunks or on retry. Because the comparison and the update happen in one statement, there is no window between check and write, which is exactly the window that broke the lock-only design.

## When to use

- A [Distributed Lock](../distributed-lock/) or [Lease](../lease/) protects data whose corruption would be unacceptable, not just duplicated work.
- After failover in [Primary-Replica Replication](../primary-replica-replication/), to stop a deposed primary from accepting or shipping writes.
- A leader elected through [Leader Election](../leader-election/) writes to shared storage, and an old leader might still be running.
- The protected resource is under your control and can store a number and compare it atomically.
- Writers can pause for unpredictable periods: garbage-collected runtimes, virtual machines, containers on busy hosts.

## When to not use

- The lock only prevents duplicate work, and the work is idempotent. Make the operation an [Idempotent Receiver](../idempotent-receiver/) instead and skip the token plumbing.
- The resource cannot check tokens, such as a third-party API you do not control. Fencing cannot help there; you need idempotency keys, reconciliation, or a different design.
- A single database already serializes the writers. [Optimistic Concurrency Control](../optimistic-concurrency-control/) with a version column gives the same protection per row without a separate lock service.
- The token issuer is not itself safe. Tokens from a lock service that can grant the same lock twice, such as a single node with asynchronous failover, are not guaranteed to increase.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Makes lock-based exclusion safe despite pauses and delays | Every protected resource must store and check tokens |
| Needs no synchronized clocks | Cannot protect resources outside your control |
| Simple, local check at the resource | Requires a lock service that issues strictly increasing numbers |
| Stale holders learn definitively that they lost the lock | Tokens must flow through every layer between client and storage |
| Same mechanism protects data after leader failover | Work done by the stale holder before rejection is wasted |

The central tension is about where safety lives. A lock is a client-side promise: "I believe I hold it". A fencing token turns that promise into a server-side check: "I will accept only the newest holder". That shift is what makes it correct, and it is also what makes it intrusive, because every resource in the protected path has to take part. In practice that means applying fencing to the few resources where a stale write is a disaster, and relying on idempotency for the rest.

## Implementation notes

- **Use the lock service's own counter.** etcd's revision of the lock key, ZooKeeper's zxid or znode version, and a Raft term already increase monotonically under consensus. Do not generate tokens from a wall clock.
- **Scope tokens per lock.** Comparing tokens across unrelated locks is meaningless; store the highest seen token per protected object.
- **Make check-and-write atomic.** A separate read of the stored token followed by a write reintroduces the race.
- **Propagate through every hop.** If the client writes through a queue or another service, the token must travel with the message and be checked at the final store.
- **Combine with expiry handling.** Clients should still stop work when renewal fails; fencing is the safety net, not a substitute for being well behaved.
- **Fencing for replicas.** In failover, the new primary's term or epoch serves as the token, and replicas or storage nodes reject writes from older terms. This is what [Generation Clock](../generation-clock/) describes.
- **Test with injected pauses.** Freeze a client (for example with SIGSTOP), let its lease expire, resume it, and assert that the store rejects its writes.

## Known uses

- Google's Chubby lock service issues sequencers that clients pass to servers, which check them before acting.
- Apache ZooKeeper's zxid and znode versions are commonly used as fencing tokens, as Kleppmann describes.
- etcd revisions serve as fencing tokens for its leases and locks.
- The HDFS NameNode high availability Quorum Journal Manager uses epoch numbers so that journal nodes reject writes from a previous active NameNode.
- Apache Kafka uses controller and leader epochs to reject requests from stale controllers and partition leaders.

## Related patterns

- [Distributed Lock](../distributed-lock/): provides mutual exclusion under normal conditions; fencing makes it safe under pauses and delays.
- [Lease](../lease/): the time-bounded grant whose expiry creates the gap that fencing closes.
- [Generation Clock](../generation-clock/): the cluster-level equivalent, a monotonically increasing epoch that marks each new leader.
- [Leader Election](../leader-election/): a new leader's term acts as its fencing token.
- [Optimistic Concurrency Control](../optimistic-concurrency-control/): a per-record version check; similar mechanics, but it detects any concurrent change rather than ordering lock holders.
- [Primary-Replica Replication](../primary-replica-replication/): uses fencing to stop a deposed primary after failover.
- [Idempotent Receiver](../idempotent-receiver/): the cheaper alternative when duplicate execution is harmless.

## References and further reading

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 8, "The Trouble with Distributed Systems", section "The Truth Is Defined by the Majority". <https://dataintensive.net/>
- Martin Kleppmann, "How to do distributed locking", 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Mike Burrows, "The Chubby lock service for loosely-coupled distributed systems", 7th USENIX Symposium on Operating Systems Design and Implementation (OSDI), 2006. <https://www.usenix.org/legacy/event/osdi06/tech/burrows.html>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; the "Generation Clock" pattern is online at martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/generation.html>
- Unmesh Joshi, "Lease", Patterns of Distributed Systems, martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/time-bound-lease.html>
- Salvatore Sanfilippo, "Is Redlock safe?", antirez.com, 2016. A counterpoint on how much fencing a lock service needs. <http://antirez.com/news/101>
- etcd, "API reference: concurrency", etcd documentation. <https://etcd.io/docs/v3.5/dev-guide/api_concurrency_reference_v3/>
- Wikipedia, "Fencing (computing)". <https://en.wikipedia.org/wiki/Fencing_(computing)>
