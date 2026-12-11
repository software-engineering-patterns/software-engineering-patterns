---
title: Pessimistic Offline Lock
slug: pessimistic-offline-lock
category: enterprise-application
kind: pattern
summary: Prevent conflicts in a long-running business transaction by making a session acquire a lock on the data before it starts editing, so only one session at a time can work on it.
aliases:
  - Check-out Lock
  - Edit Lock
tags:
  - concurrency
  - transactions
  - persistence
  - locking
related:
  - optimistic-offline-lock
  - coarse-grained-lock
  - implicit-lock
  - lease
  - distributed-lock
  - read-write-lock
  - server-session-state
  - fencing-token
---

# Pessimistic Offline Lock

## Summary

A Pessimistic Offline Lock makes a business transaction claim the data it intends to change before it loads it. Locks are recorded in an application-managed lock table that survives between requests, so a user who opens a record for editing holds it until they save, cancel, or the lock times out. Anyone else who tries to edit it is turned away immediately, before they invest any effort, instead of discovering a conflict at save time.

## Also known as

Check-out lock, edit lock. It is the offline counterpart of database [record locking](https://en.wikipedia.org/wiki/Record_locking), which only lasts for one system transaction.

## Intent

Prevent conflicts between concurrent business transactions that span many requests, by allowing only one business transaction at a time to access the data, so that no session ever does work it will be unable to commit.

## Problem

An insurance company's claims adjusters work through damage claims in a web application. Reviewing a claim takes 30 to 90 minutes: the adjuster reads the police report, examines photos, enters line-item estimates for repairs, applies policy limits, and finally approves a payout. On a busy day after a hailstorm, claims are reassigned frequently, and two adjusters sometimes open the same claim.

The team first used [Optimistic Offline Lock](../optimistic-offline-lock/). It worked as designed: when the second adjuster saved, the version check failed and the save was rejected. But "as designed" meant an adjuster lost an hour of detailed estimates and had to start over from the other adjuster's version. After the third complaint, the claims manager asked for the obvious behavior: "If someone else is working on a claim, tell me when I open it, not when I try to save."

Database locks cannot provide that. A `SELECT ... FOR UPDATE` lock lives only as long as the database transaction, and you cannot keep a transaction open for an hour while someone looks at photos. The lock has to be remembered by the application between requests.

## Context and forces

- **Conflicts are likely or expensive.** Lost work costs real time or money, so detecting conflicts late is unacceptable.
- **Business transactions are long.** They span many requests and a lot of human think time.
- **Database transactions must stay short.** Connections and database locks cannot be held across requests.
- **Liveness suffers.** Every lock you hold blocks someone else; a forgotten lock blocks them indefinitely.
- **Sessions disappear.** Browsers close, laptops sleep, servers restart, and nobody calls "release".
- **The lock must be shared.** In a cluster, every application server needs to see the same locks.

## Solution

Introduce a lock manager that records which session owns which lockable item, stored somewhere every application server can see, usually a table in the same database. Before a business transaction loads data it intends to edit, it asks the lock manager for a lock. If the lock is free, the manager records the owner and the business transaction proceeds. If another session holds it, the request fails right away with a clear message ("Claim 81723 is being edited by Priya since 14:05"). When the business transaction commits or is abandoned, it releases its locks.

PoEAA describes three lock types. An **exclusive write lock** is required only to edit; anyone can still read. An **exclusive read lock** is required even to read, for when seeing stale data is itself harmful. A **read/write lock** allows many concurrent readers or one writer, as in a [Read-Write Lock](../read-write-lock/). Most applications choose the exclusive write lock: it is the simplest and the least restrictive that still prevents lost work.

Fowler also stresses the protocol: acquire the lock before loading the data (otherwise you might load a version that is about to change), decide what you lock (usually an ID, or a group via [Coarse-Grained Lock](../coarse-grained-lock/)), and decide when locks are released. Because sessions vanish, locks need a timeout, which in practice turns each lock into a [Lease](../lease/).

Participants:

- **Lockable item**: the thing being protected, identified by type and ID.
- **Lock manager**: acquires, checks, renews, and releases locks; the only code that touches the lock table.
- **Lock table**: shared storage of owner, item, and expiry.
- **Business transaction**: acquires locks before loading data and releases them when finished.
- **Owner identity**: a session or user ID that ties locks to the business transaction holding them.

## Structure

```mermaid
sequenceDiagram
    participant P as Priya
    participant M as Marco
    participant App as Claims service
    participant LM as Lock manager
    participant DB as Database
    P->>App: open claim 81723 for editing
    App->>LM: acquire(claim:81723, session P)
    LM->>DB: INSERT lock row (expires 14:35)
    LM-->>App: granted
    App-->>P: claim loaded for editing
    M->>App: open claim 81723 for editing
    App->>LM: acquire(claim:81723, session M)
    LM->>DB: INSERT conflicts, holder is P
    LM-->>App: denied (held by Priya)
    App-->>M: read-only view, "Priya is editing"
    P->>App: approve payout
    App->>DB: save claim (checks Priya still holds lock)
    App->>LM: release(claim:81723, session P)
```

Marco finds out the moment he opens the claim, not an hour later. Priya's save verifies that her lock is still valid (it might have expired while she was at lunch) before writing.

## Example

A lock manager backed by PostgreSQL, using a primary key on the lockable item so that acquiring a lock is a single atomic statement. Locks expire, and an active session renews its lock with a heartbeat.

```sql
CREATE TABLE edit_locks (
  item_type   text        NOT NULL,
  item_id     text        NOT NULL,
  owner_id    text        NOT NULL,
  owner_name  text        NOT NULL,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  PRIMARY KEY (item_type, item_id)
);
```

```typescript
// lock-manager.ts
export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface LockHolder {
  ownerId: string;
  ownerName: string;
  acquiredAt: Date;
  expiresAt: Date;
}

export class LockUnavailable extends Error {
  constructor(readonly itemType: string, readonly itemId: string, readonly holder: LockHolder) {
    super(`${itemType} ${itemId} is being edited by ${holder.ownerName} since ${holder.acquiredAt.toISOString()}`);
  }
}

export class LockLost extends Error {}

export class PessimisticLockManager {
  constructor(private readonly db: Db, private readonly ttlMs = 30 * 60_000) {}

  /** Acquires or renews an exclusive write lock. Idempotent for the same owner. */
  async acquire(itemType: string, itemId: string, ownerId: string, ownerName: string): Promise<void> {
    const expires = new Date(Date.now() + this.ttlMs);
    // Take the lock if it is free, expired, or already ours; otherwise leave it alone.
    const res = await this.db.query(
      `INSERT INTO edit_locks (item_type, item_id, owner_id, owner_name, expires_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (item_type, item_id) DO UPDATE
          SET owner_id = EXCLUDED.owner_id, owner_name = EXCLUDED.owner_name,
              acquired_at = CASE WHEN edit_locks.owner_id = EXCLUDED.owner_id
                                 THEN edit_locks.acquired_at ELSE now() END,
              expires_at = EXCLUDED.expires_at
        WHERE edit_locks.owner_id = EXCLUDED.owner_id OR edit_locks.expires_at < now()`,
      [itemType, itemId, ownerId, ownerName, expires],
    );
    if (res.rowCount === 1) return;

    const holder = await this.holder(itemType, itemId);
    if (!holder) return this.acquire(itemType, itemId, ownerId, ownerName); // released in between; try again
    throw new LockUnavailable(itemType, itemId, holder);
  }

  /** Throws unless `ownerId` holds a live lock. Call inside the commit transaction. */
  async assertHeld(itemType: string, itemId: string, ownerId: string): Promise<void> {
    const res = await this.db.query(
      `SELECT 1 FROM edit_locks
        WHERE item_type = $1 AND item_id = $2 AND owner_id = $3 AND expires_at > now()
        FOR UPDATE`,
      [itemType, itemId, ownerId],
    );
    if (res.rowCount !== 1) throw new LockLost(`lock on ${itemType} ${itemId} expired or was taken over`);
  }

  async release(itemType: string, itemId: string, ownerId: string): Promise<void> {
    await this.db.query("DELETE FROM edit_locks WHERE item_type = $1 AND item_id = $2 AND owner_id = $3", [
      itemType,
      itemId,
      ownerId,
    ]);
  }

  async releaseAll(ownerId: string): Promise<void> {
    await this.db.query("DELETE FROM edit_locks WHERE owner_id = $1", [ownerId]);
  }

  async holder(itemType: string, itemId: string): Promise<LockHolder | undefined> {
    const { rows } = await this.db.query<LockHolder>(
      `SELECT owner_id AS "ownerId", owner_name AS "ownerName", acquired_at AS "acquiredAt", expires_at AS "expiresAt"
         FROM edit_locks WHERE item_type = $1 AND item_id = $2 AND expires_at > now()`,
      [itemType, itemId],
    );
    return rows[0];
  }
}
```

The claims service follows the protocol: lock first, then load; check the lock again inside the commit transaction; release afterwards.

```typescript
// claim-editing-service.ts
import { LockUnavailable, PessimisticLockManager, Db } from "./lock-manager.js";

export interface Claim { id: string; status: "open" | "approved"; estimateCents: number; notes: string }
export interface User { id: string; name: string; sessionId: string }

export class ClaimEditingService {
  constructor(private readonly db: Db, private readonly locks: PessimisticLockManager) {}

  async openForEdit(claimId: string, user: User): Promise<{ claim: Claim; editable: boolean; lockedBy?: string }> {
    let editable = true;
    let lockedBy: string | undefined;
    try {
      await this.locks.acquire("claim", claimId, user.sessionId, user.name);
    } catch (err) {
      if (!(err instanceof LockUnavailable)) throw err;
      editable = false;
      lockedBy = err.holder.ownerName;
    }
    // Load after acquiring, so we never edit a copy that someone else is about to change.
    const { rows } = await this.db.query<Claim>(
      `SELECT id, status, estimate_cents AS "estimateCents", notes FROM claims WHERE id = $1`,
      [claimId],
    );
    if (!rows[0]) throw new Error(`claim ${claimId} not found`);
    return { claim: rows[0], editable, lockedBy };
  }

  /** Called every few minutes by the editing page while it stays open. */
  async heartbeat(claimId: string, user: User): Promise<void> {
    await this.locks.acquire("claim", claimId, user.sessionId, user.name);
  }

  async approve(claimId: string, estimateCents: number, notes: string, user: User): Promise<void> {
    await this.db.query("BEGIN");
    try {
      await this.locks.assertHeld("claim", claimId, user.sessionId);
      await this.db.query(
        "UPDATE claims SET status = 'approved', estimate_cents = $1, notes = $2, approved_by = $3 WHERE id = $4",
        [estimateCents, notes, user.id, claimId],
      );
      await this.db.query("COMMIT");
    } catch (err) {
      await this.db.query("ROLLBACK");
      throw err;
    }
    await this.locks.release("claim", claimId, user.sessionId);
  }

  async cancel(claimId: string, user: User): Promise<void> {
    await this.locks.release("claim", claimId, user.sessionId);
  }
}
```

Hook `releaseAll(sessionId)` into logout and session expiry so that a user who walks away frees everything they held. The timeout covers the cases where even that never runs.

## When to use

- Conflicts between concurrent sessions are frequent, or a failed commit would throw away substantial work.
- Business transactions are long and human-driven: case handling, document editing, claim adjustment, schedule planning.
- Users benefit from knowing who is working on what, and the "being edited by" message is itself useful information.
- Records have a natural single owner at any moment, as in work-queue or check-out workflows.
- You have already tried optimistic locking and conflicts are hurting people.

## When to not use

- Conflicts are rare. [Optimistic Offline Lock](../optimistic-offline-lock/) is simpler, cannot leave stale locks, and never blocks anyone.
- The whole change fits in one short database transaction. Use database row locks (`SELECT ... FOR UPDATE`) or isolation instead.
- The data is hot and widely shared, such as a product's stock level edited from many places. Pessimistic locking will serialize everybody behind one editor.
- Clients are anonymous, machine-driven, or untrusted, so you cannot rely on them to release locks or tolerate being blocked.
- You need mutual exclusion between processes or nodes in infrastructure, not between users' business transactions. That is a [Distributed Lock](../distributed-lock/) problem, with different failure modes.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Conflicts are reported before any work is done. | Reduces concurrency: one editor blocks everyone else. |
| No lost work and no merge screens. | Abandoned sessions hold locks until they time out. |
| Clear, human-readable "who is editing" information. | Needs a lock table, timeouts, heartbeats, and an admin override. |
| Works well for long, complex edits. | Locks must be checked at commit, or a timed-out lock lets two writers in. |
| Predictable for users in owner-based workflows. | Deadlock is possible if sessions lock several items in different orders. |

The central tension is safety against liveness. A pessimistic lock guarantees that nobody wastes effort on a conflicting edit, and it does so by making people wait, sometimes for a colleague who went home with the claim still open. Every implementation detail (timeouts, heartbeats, "break lock" buttons for supervisors) is a negotiation about how long safety is allowed to block progress. Use it where lost work is the bigger cost, and keep locks as narrow and short-lived as the workflow allows.

## Implementation notes

- **Lock before you load.** If you load and then lock, you may be editing data that changed between the two steps. Fowler is emphatic on this point.
- **Always set a timeout.** A lock without expiry is a ticket for a support call. Pair it with a heartbeat from the editing page and treat the lock as a [Lease](../lease/).
- **Verify at commit.** Because locks can expire, the commit transaction must check that the session still holds the lock, as `assertHeld` does. Adding an [Optimistic Offline Lock](../optimistic-offline-lock/) version check as well is a cheap second line of defense.
- **Fail fast rather than wait.** Offline lock requests should be denied immediately, not queued. A user waiting on an hour-long lock is worse than a clear message.
- **Lock in a fixed order.** If a business transaction needs several locks, acquire them in a canonical order (by type, then ID) to avoid [deadlock](https://en.wikipedia.org/wiki/Deadlock_(computer_science)), or lock the whole group with a [Coarse-Grained Lock](../coarse-grained-lock/).
- **Store locks where the data lives.** A lock table in the same database lets you acquire the lock and check it in the same transaction as the data change. An external store (Redis, ZooKeeper) introduces the timing problems that [Fencing Token](../fencing-token/) exists to solve.
- **Provide an override.** Supervisors need a way to break a lock, with an audit trail.
- **Make it automatic.** Developers forget to acquire locks; an [Implicit Lock](../implicit-lock/) in the framework or the application service layer removes the chance.

## Known uses

- Content management systems such as WordPress warn you when another user is already editing a post and offer a take-over option, backed by a post lock that expires unless the editor keeps sending heartbeats.
- Version control systems with exclusive checkouts, such as Perforce's exclusive file type and Subversion's `svn lock`, apply the pattern to files.
- Microsoft SharePoint document check-out prevents others from editing a document until it is checked in.
- Many case-management and claims systems lock a case to the handler who opened it for editing.

## Related patterns

- [Optimistic Offline Lock](../optimistic-offline-lock/): detects conflicts at commit instead of preventing them; the usual first choice.
- [Coarse-Grained Lock](../coarse-grained-lock/): locks a group of related objects with one lock, avoiding many locks and lock-ordering problems.
- [Implicit Lock](../implicit-lock/): has the framework acquire and release offline locks so application code cannot forget.
- [Lease](../lease/): the time-bounded grant that keeps abandoned locks from living forever.
- [Distributed Lock](../distributed-lock/): mutual exclusion between processes, a lower-level cousin with different guarantees.
- [Read-Write Lock](../read-write-lock/): the in-memory analog of PoEAA's read/write offline lock.
- [Server Session State](../server-session-state/): where the session identity that owns locks usually lives.
- [Fencing Token](../fencing-token/): guards writes when locks live outside the database that stores the data.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 5, "Concurrency", and chapter 16, "Offline Concurrency Patterns", where David Rice describes Pessimistic Offline Lock. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Pessimistic Offline Lock", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/pessimisticOfflineLock.html>
- Jim Gray and Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1993. The standard treatment of locking, lock modes, and deadlock.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 8 covers leases, lock expiry, and fencing.
- Martin Kleppmann, "How to do distributed locking", 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- PostgreSQL documentation, "Explicit Locking", including row-level and advisory locks. <https://www.postgresql.org/docs/current/explicit-locking.html>
- Ruby on Rails API, "ActiveRecord::Locking::Pessimistic", for the database-transaction form of pessimistic locking. <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Pessimistic.html>
- Wikipedia, "Record locking". <https://en.wikipedia.org/wiki/Record_locking>
- Wikipedia, "Lock (computer science)". <https://en.wikipedia.org/wiki/Lock_(computer_science)>
