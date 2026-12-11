---
title: Optimistic Concurrency Control
slug: optimistic-concurrency-control
category: concurrency
kind: pattern
summary: Let transactions proceed without locks, then check at commit time that nothing they read has changed, and retry or reject the ones that conflict.
aliases:
  - OCC
  - Optimistic locking
  - Optimistic concurrency
tags:
  - concurrency
  - transactions
  - databases
  - versioning
related:
  - optimistic-offline-lock
  - pessimistic-offline-lock
  - software-transactional-memory
  - versioned-value
  - conditional-request
  - retry
  - exponential-backoff-with-jitter
  - unit-of-work
---

# Optimistic Concurrency Control

## Summary

Optimistic concurrency control (OCC) assumes conflicts are rare and does not lock anything while work is in progress. Each transaction reads what it needs, computes its changes privately, and at commit checks that the data it read is still the version it saw. If it is, the changes are written; if not, the transaction is aborted and either retried or reported as a conflict.

## Also known as

OCC, optimistic locking (even though no lock is held), and optimistic concurrency. In HTTP APIs the same idea appears as conditional requests with entity tags (ETags).

## Intent

Prevent lost updates and inconsistent writes without making readers and writers wait for each other, by detecting conflicts at commit time instead of preventing them up front.

## Problem

An inventory service keeps a row per product: units on hand, units reserved, and so on. Two checkout requests for the last three keyboards arrive a few milliseconds apart. Each reads the row, sees three available, reserves two, and writes back `reserved = 2`. Both succeed. The warehouse now has four units promised and three on the shelf. This is a [lost update](https://en.wikipedia.org/wiki/Lost_update): the second write silently overwrote the first, based on data that was already stale.

The obvious fix is a lock: `SELECT ... FOR UPDATE`, or a mutex around the read-modify-write. It works, but every checkout for a popular product now queues behind the others, lock wait time shows up in tail latency, and a request that dies while holding a lock stalls everyone until a timeout. Most of the time, two checkouts touch different products, so all that waiting buys nothing.

The same problem shows up with people. A support agent opens a customer's address form, goes for coffee, and saves twenty minutes later, overwriting a correction the customer made in the meantime. You cannot hold a database lock for twenty minutes.

## Context and forces

- **Conflicts are uncommon.** Most concurrent transactions touch different records.
- **Waiting is costly.** Locks add latency, reduce throughput, and risk [deadlock](https://en.wikipedia.org/wiki/Deadlock) and stuck locks.
- **Lost updates are unacceptable.** Silent overwrites corrupt inventory, balances, and documents.
- **Some work spans long periods.** User edits and multi-request workflows cannot hold locks.
- **Rework must be affordable.** An aborted transaction redoes its reads and computation, which is fine if that is cheap and free of side effects.
- **Callers need a clear signal.** A conflict should be distinguishable from other errors so it can be retried or shown to a user.

## Solution

H. T. Kung and John T. Robinson described the scheme in 1981 as three phases:

1. **Read phase.** The transaction reads data, noting the version of each item, and computes its writes in private.
2. **Validation phase.** At commit, the system checks whether any item the transaction read has been changed by a transaction that committed after the read.
3. **Write phase.** If validation passes, the private writes become visible. If not, the transaction is aborted.

In application code, the most common form is a **version column** combined with a conditional write. Each row carries a version number (or a timestamp, hash, or ETag). The update says "set these values, and bump the version, only where the version is still the one I read". The database performs the validation and the write as one atomic statement. If zero rows were affected, someone else got there first.

The participants are:

- **Versioned record**: data plus a version that changes on every write.
- **Transaction**: reads records and remembers their versions.
- **Validator**: the conditional write, compare-and-swap operation, or commit-time check.
- **Conflict handler**: retries the whole read-compute-write cycle, merges, or reports the conflict to the caller.

The retry must start from a fresh read. Retrying only the write with the same stale values would just fail again, or worse, succeed against a version check you skipped.

OCC sits beside several catalog entries. [Optimistic Offline Lock](../optimistic-offline-lock/) is the enterprise application version from Martin Fowler's catalog, focused on business transactions that span several requests and a user's think time. [Software Transactional Memory](../software-transactional-memory/) applies OCC to in-memory variables. A [Conditional Request](../conditional-request/) carries the version check across HTTP with `If-Match`. [Pessimistic Offline Lock](../pessimistic-offline-lock/) is the opposite strategy: lock first, so conflicts cannot happen.

## Structure

```mermaid
sequenceDiagram
    participant A as Checkout A
    participant B as Checkout B
    participant DB as Inventory table
    A->>DB: read KB-101 (reserved 0, version 7)
    B->>DB: read KB-101 (reserved 0, version 7)
    A->>DB: update reserved = 2 where version = 7
    DB-->>A: 1 row updated (now version 8)
    B->>DB: update reserved = 2 where version = 7
    DB-->>B: 0 rows updated (conflict)
    B->>DB: re-read KB-101 (reserved 2, version 8)
    B-->>B: only 1 available, reject or reserve less
```

Both checkouts read version 7 and proceed without blocking each other. A commits first and the version becomes 8. B's conditional update matches no row, so B knows its view was stale. It re-reads, reapplies its business rule against the current state, and this time correctly discovers there is not enough stock.

## Example

The repository below uses a version column and a conditional `UPDATE`. The `Db` interface matches the shape of common PostgreSQL clients, where `rowCount` reports how many rows changed.

```typescript
interface QueryResult<Row> { rows: Row[]; rowCount: number | null }
interface Db { query<Row = unknown>(sql: string, params: unknown[]): Promise<QueryResult<Row>> }

export class ConcurrencyConflictError extends Error {
  constructor(public readonly entity: string, public readonly id: string, public readonly expectedVersion: number) {
    super(`${entity} ${id} changed since version ${expectedVersion}`);
    this.name = "ConcurrencyConflictError";
  }
}

export interface InventoryItem { sku: string; onHand: number; reserved: number; version: number }

export class InventoryRepository {
  constructor(private readonly db: Db) {}

  async get(sku: string): Promise<InventoryItem> {
    const { rows } = await this.db.query<InventoryItem>(
      `SELECT sku, on_hand AS "onHand", reserved, version FROM inventory WHERE sku = $1`,
      [sku],
    );
    const item = rows[0];
    if (!item) throw new Error(`unknown sku ${sku}`);
    return item;
  }

  async save(item: InventoryItem): Promise<InventoryItem> {
    const result = await this.db.query(
      `UPDATE inventory
          SET on_hand = $2, reserved = $3, version = version + 1
        WHERE sku = $1 AND version = $4`,
      [item.sku, item.onHand, item.reserved, item.version],
    );
    if (result.rowCount !== 1) throw new ConcurrencyConflictError("inventory", item.sku, item.version);
    return { ...item, version: item.version + 1 };
  }
}
```

A small helper reruns the whole read-validate-write cycle on conflict, with capped exponential backoff and full jitter so that colliding requests spread out instead of colliding again.

```typescript
export async function withOptimisticRetry<T>(
  operation: () => Promise<T>,
  { maxAttempts = 5, baseDelayMs = 10, maxDelayMs = 500 } = {},
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!(error instanceof ConcurrencyConflictError) || attempt >= maxAttempts) throw error;
      const ceiling = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      await new Promise((resolve) => setTimeout(resolve, Math.random() * ceiling));
    }
  }
}

export class InsufficientStockError extends Error {}

export function reserveStock(repo: InventoryRepository, sku: string, quantity: number): Promise<InventoryItem> {
  return withOptimisticRetry(async () => {
    const item = await repo.get(sku); // read phase: always fresh on each attempt
    const available = item.onHand - item.reserved;
    if (available < quantity) throw new InsufficientStockError(`${sku}: ${available} available`);
    return repo.save({ ...item, reserved: item.reserved + quantity }); // validate and write
  });
}
```

Automatic retry is right when a machine can safely recompute the change. When a person made the change, retrying would discard their judgment, so the conflict goes back to them instead. This handler exposes the version as an ETag and requires `If-Match` on updates, returning `412 Precondition Failed` on a mismatch.

```typescript
interface Address { line1: string; city: string; postalCode: string; country: string }

export function createAddressHandler(db: Db) {
  return async function updateCustomerAddress(request: Request, customerId: string): Promise<Response> {
    const ifMatch = request.headers.get("if-match");
    const expected = ifMatch?.match(/^"v(\d+)"$/)?.[1];
    if (expected === undefined) return new Response("If-Match header required", { status: 428 });

    const address = (await request.json()) as Address;
    const result = await db.query<{ version: number }>(
      `UPDATE customers SET address = $2, version = version + 1
        WHERE id = $1 AND version = $3 RETURNING version`,
      [customerId, JSON.stringify(address), Number(expected)],
    );
    const updated = result.rows[0];
    if (!updated) {
      return new Response("Customer changed since you loaded it; reload and reapply", { status: 412 });
    }
    return new Response(null, { status: 204, headers: { etag: `"v${updated.version}"` } });
  };
}
```

A production handler would also distinguish "no such customer" (404) from "version mismatch" (412), for example by checking existence when no row is returned.

## When to use

- Conflicts are rare relative to the number of transactions, such as most business records, user profiles, documents, and configuration.
- Work spans user think time or several requests, where holding locks is impossible.
- You want readers never to block, and writers to block only briefly in the database's atomic conditional write.
- The store offers a conditional write or compare-and-swap: SQL `WHERE version = ?`, DynamoDB condition expressions, etcd and ZooKeeper versions, HTTP `If-Match`.
- A rerun is cheap and has no external side effects.

## When to not use

- A few records are extremely hot, such as a global counter or the last seat for a sold-out concert. Under heavy contention most attempts fail and retries waste capacity; use pessimistic locking, a [Singular Update Queue](../singular-update-queue/), or an atomic increment instead.
- The transaction has side effects you cannot redo, such as charging a card or sending an email, before the commit point. Move them after the commit or into an outbox.
- Long transactions read many items. The chance that at least one changed grows with the read set, so long transactions starve.
- Users must be guaranteed that their work, once started, will be saved. Pessimistic locking gives them that promise at the cost of making others wait.
- The database already gives you the guarantee you need, for example a single atomic `UPDATE ... SET reserved = reserved + 2 WHERE on_hand - reserved >= 2`. That is simpler than a read-modify-write with a version check.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No locks held during work, so no lock waits or deadlocks | Conflicting transactions are aborted and redo their work |
| High throughput when conflicts are rare | Throughput collapses under high contention |
| Works across requests and user think time | Every writer must honor the version check, or it is meaningless |
| Simple to implement with a version column | Conflicts must be handled: retry, merge, or show the user |
| Maps cleanly onto HTTP ETags and conditional writes | Long or large transactions can starve |

The central tension is between waiting and redoing. Pessimistic locking makes everyone wait in case of a conflict; optimistic control lets everyone proceed and makes the losers redo their work. Which is cheaper depends almost entirely on the conflict rate and the cost of redoing. Measure conflict rates per entity type: optimistic is usually right for the long tail of ordinary records, and the handful of genuinely hot records deserve a different design.

## Implementation notes

- **Version, not timestamp, when you can.** A monotonically increasing integer is unambiguous. Timestamps can collide within clock resolution and drift between servers.
- **Every write path must check.** One admin script that updates rows without the version predicate reintroduces lost updates. Many object-relational mappers (Hibernate's `@Version`, Entity Framework concurrency tokens) add the check automatically.
- **Re-read and re-decide on retry.** The business rule must be evaluated again against the fresh state, as `reserveStock` does.
- **Bound retries and add jitter.** Pair the retry loop with [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/) and give up after a few attempts with a clear error.
- **Validate the whole read set when it matters.** A version check on the row you write does not protect decisions based on other rows you read. Include those versions in the check, or use the database's serializable isolation.
- **Know your isolation level.** Many databases implement [multiversion concurrency control](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) and [snapshot isolation](https://en.wikipedia.org/wiki/Snapshot_isolation), which are themselves optimistic. PostgreSQL's serializable level aborts conflicting transactions with a serialization failure you must retry.
- **Make conflicts observable.** Count conflict errors per entity; a rising rate is your signal that a record has become hot.

## Known uses

- Hibernate and the Jakarta Persistence API support optimistic locking through a `@Version` attribute.
- Entity Framework Core supports concurrency tokens and row versions.
- Amazon DynamoDB supports conditional writes, and its Java object mapper offers optimistic locking with a version attribute.
- Azure Cosmos DB uses ETags with `If-Match` for optimistic concurrency.
- Kubernetes rejects updates whose `resourceVersion` is stale, and etcd offers compare-and-swap transactions on revisions.
- HTTP conditional requests with `ETag` and `If-Match`, defined in RFC 9110, prevent lost updates in REST APIs.

## Related patterns

- [Optimistic Offline Lock](../optimistic-offline-lock/): the same idea applied to business transactions spanning several system transactions and user think time.
- [Pessimistic Offline Lock](../pessimistic-offline-lock/): the opposite strategy, preventing conflicts by locking before work begins.
- [Software Transactional Memory](../software-transactional-memory/): OCC for in-memory variables, with composable transactions.
- [Versioned Value](../versioned-value/): stores versions with values, which OCC uses for its check.
- [Conditional Request](../conditional-request/): carries the version check over HTTP with ETags.
- [Retry](../retry/): the usual response to a conflict, rerunning the whole read-validate-write cycle.
- [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/): keeps retried transactions from colliding again.
- [Unit of Work](../unit-of-work/): tracks changed objects and can apply the version check to each when it commits.

## References and further reading

- H. T. Kung and John T. Robinson, "On Optimistic Methods for Concurrency Control", *ACM Transactions on Database Systems*, 6(2), 1981. <https://doi.org/10.1145/319566.319567>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Optimistic Offline Lock" (with David Rice). <https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 7 covers lost updates, compare-and-set, and snapshot isolation.
- Philip A. Bernstein, Vassos Hadzilacos, and Nathan Goodman, *Concurrency Control and Recovery in Database Systems*, Addison-Wesley, 1987.
- R. Fielding, M. Nottingham, and J. Reschke (editors), "HTTP Semantics", RFC 9110, 2022, section 13, "Conditional Requests". <https://www.rfc-editor.org/rfc/rfc9110>
- Microsoft, "Database transactions and optimistic concurrency control", Azure Cosmos DB documentation. <https://learn.microsoft.com/en-us/azure/cosmos-db/nosql/database-transactions-optimistic-concurrency>
- Amazon Web Services, "DynamoDB and optimistic locking with version number", Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBMapper.OptimisticLocking.html>
- Wikipedia, "Optimistic concurrency control". <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
