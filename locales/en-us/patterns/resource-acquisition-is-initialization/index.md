---
title: Resource Acquisition Is Initialization
slug: resource-acquisition-is-initialization
category: object-oriented-design
kind: pattern
summary: Tie every resource to the lifetime of an object that acquires it on creation and releases it automatically when it goes out of scope, so cleanup happens on every exit path.
aliases:
  - RAII
  - Scope-Bound Resource Management
  - SBRM
tags:
  - resource-management
  - exception-safety
  - idiom
  - cpp
related:
  - scoped-locking
  - connection-pool
  - object-pool
  - lease
  - structured-concurrency
  - unit-of-work
---

# Resource Acquisition Is Initialization

## Summary

Resource Acquisition Is Initialization (RAII) binds a resource, such as a file handle, a lock, a pooled database connection, or an open transaction, to an object. Creating the object acquires the resource; the end of the object's scope releases it, automatically, whether the scope ends normally, through an early `return`, or because an exception is unwinding. The idiom comes from C++, where destructors make it the default style. TypeScript and modern JavaScript now support it directly with `using` and `await using` declarations.

## Also known as

RAII; Scope-Bound Resource Management (SBRM), a name many people find more descriptive. Closely related language features go by other names: `using` in C#, try-with-resources in Java, `with` in Python, `defer` in Go and Swift, and the `Drop` trait in Rust.

## Intent

Make releasing a resource impossible to forget by attaching the release to something the language guarantees will happen: the end of a scope. Each kind of resource gets its cleanup written once, in one class, instead of once per use site.

## Problem

An inventory service moves stock between warehouses. Each transfer borrows a connection from a database pool, opens a transaction, locks two stock rows, checks quantities, and updates both rows. Written in the classic style, it looks like this:

```typescript
async function transferStock(pool: Pool, sku: string, from: string, to: string, qty: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    try {
      const onHand = await readOnHand(client, sku, from);
      if (onHand < qty) return { ok: false as const, reason: "insufficient" };
      await move(client, sku, from, to, qty);
      await client.query("COMMIT");
      return { ok: true as const };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  } finally {
    client.release();
  }
}
```

Look at the early `return` for insufficient stock. It skips both `COMMIT` and `ROLLBACK`, so the connection goes back to the pool with an open transaction holding row locks. The next request that borrows that connection inherits someone else's transaction. In production this shows up as mysterious lock waits and, eventually, pool exhaustion during a traffic spike, which takes the whole service down.

The bug is not exotic. Every function that touches the pool repeats the same nested `try`/`finally` dance, and every repetition is another chance to get one exit path wrong. Garbage collection does not help, because it reclaims memory at some unspecified later time and knows nothing about database connections or locks.

## Context and forces

- **Resources are scarce and external.** Connections, file descriptors, locks, and sockets are limited, and holding them too long hurts other requests.
- **Functions have many exit paths.** Early returns, thrown errors, and rejected promises all need the same cleanup.
- **Cleanup order matters.** A transaction must roll back before its connection returns to the pool; locks are released in reverse order of acquisition.
- **Garbage collection is not deterministic.** Finalizers may run late or never, so they cannot be trusted with anything but memory.
- **Duplicated cleanup code rots.** The more places that write `finally { release() }`, the more places that will eventually get it wrong.
- **Cleanup can fail too.** A rollback can throw while an earlier error is already propagating, and you want to keep both.

## Solution

Wrap each kind of resource in a small class. The constructor (or a static async factory, since constructors cannot be async) acquires the resource and fails if it cannot. A disposal method releases it, and is safe to call more than once. Then declare instances with a scope-bound construct so the language calls the disposal method on every exit from the scope, in reverse order of declaration.

In C++, that construct is the destructor of a local variable. In TypeScript 5.2 and later, it is the `using` declaration, which calls `[Symbol.dispose]()`, or `await using`, which awaits `[Symbol.asyncDispose]()`. These come from the ECMAScript Explicit Resource Management proposal.

Participants:

- **Resource**: the scarce external thing (connection, transaction, lock, file).
- **Resource handle**: the object that owns the resource. It acquires on creation, releases on disposal, and is often the only way to use the resource.
- **Scope**: the block whose end triggers disposal. It defines exactly how long the resource is held.
- **Client**: declares handles in the scope and uses them, with no cleanup code of its own.

The pattern applies the "write once" idea at the right level: each resource class knows how to release its resource, and the language knows when.

## Structure

```mermaid
sequenceDiagram
    participant F as transferStock
    participant C as LeasedConnection
    participant T as Transaction
    F->>C: acquire(pool)
    F->>T: begin(connection)
    F->>T: query, query
    alt success
        F->>T: commit()
    else error or early return
        Note over F: no explicit cleanup code
    end
    Note over F: scope ends
    F->>T: [Symbol.asyncDispose]() rolls back if not committed
    F->>C: [Symbol.dispose]() releases to pool
```

The function acquires a connection, then a transaction on it. Whatever happens in the body, leaving the block disposes the transaction first (rolling back if it was not committed) and the connection second (returning it to the pool). The order is the reverse of declaration, which matches the dependency between them.

## Example

The handles wrap a minimal pool interface shaped like the popular `pg` driver for PostgreSQL.

```typescript
interface QueryResult { rows: Record<string, unknown>[] }
interface PoolClient {
  query(sql: string, params?: unknown[]): Promise<QueryResult>;
  release(): void;
}
interface Pool { connect(): Promise<PoolClient> }

class LeasedConnection implements Disposable {
  #released = false;
  private constructor(readonly client: PoolClient) {}

  static async acquire(pool: Pool): Promise<LeasedConnection> {
    return new LeasedConnection(await pool.connect());
  }

  [Symbol.dispose](): void {
    if (this.#released) return;
    this.#released = true;
    this.client.release();
  }
}

class Transaction implements AsyncDisposable {
  #finished = false;
  private constructor(private readonly client: PoolClient) {}

  static async begin(client: PoolClient): Promise<Transaction> {
    await client.query("BEGIN");
    return new Transaction(client);
  }

  query(sql: string, params: unknown[] = []): Promise<QueryResult> {
    if (this.#finished) throw new Error("transaction already finished");
    return this.client.query(sql, params);
  }

  async commit(): Promise<void> {
    await this.client.query("COMMIT");
    this.#finished = true;
  }

  async [Symbol.asyncDispose](): Promise<void> {
    if (this.#finished) return;
    this.#finished = true;
    await this.client.query("ROLLBACK");
  }
}
```

The business function now contains only business logic. Every exit path, including the early return, rolls back and releases:

```typescript
type TransferResult = { ok: true } | { ok: false; reason: "insufficient-stock"; onHand: number };

async function transferStock(pool: Pool, sku: string, from: string, to: string, qty: number): Promise<TransferResult> {
  using conn = await LeasedConnection.acquire(pool);
  await using tx = await Transaction.begin(conn.client);

  const { rows } = await tx.query(
    "SELECT on_hand FROM stock WHERE sku = $1 AND warehouse = $2 FOR UPDATE",
    [sku, from],
  );
  const onHand = Number(rows[0]?.on_hand ?? 0);
  if (onHand < qty) return { ok: false, reason: "insufficient-stock", onHand };

  await tx.query("UPDATE stock SET on_hand = on_hand - $1 WHERE sku = $2 AND warehouse = $3", [qty, sku, from]);
  await tx.query(
    "INSERT INTO stock (sku, warehouse, on_hand) VALUES ($1, $2, $3) " +
      "ON CONFLICT (sku, warehouse) DO UPDATE SET on_hand = stock.on_hand + EXCLUDED.on_hand",
    [sku, to, qty],
  );
  await tx.commit();
  return { ok: true };
}

const result = await transferStock(pool, "PUMP-220V", "DAL-1", "PHX-2", 12);
if (!result.ok) console.warn(`Only ${result.onHand} on hand in DAL-1`);
```

For one-off cleanup that does not deserve a class, `DisposableStack` acts as a scope guard, and any object with a `[Symbol.dispose]` method works with `using`:

```typescript
function timed(metric: string, record: (name: string, ms: number) => void): Disposable {
  const started = performance.now();
  return { [Symbol.dispose]: () => record(metric, performance.now() - started) };
}

async function nightlyReorderReport(pool: Pool, record: (name: string, ms: number) => void) {
  using _timer = timed("reports.reorder.duration_ms", record);
  using cleanup = new DisposableStack();
  const conn = cleanup.use(await LeasedConnection.acquire(pool));
  cleanup.defer(() => console.info("reorder report finished"));

  const { rows } = await conn.client.query("SELECT sku FROM stock WHERE on_hand < reorder_point");
  return rows.map((r) => String(r.sku));
}
```

To compile this, target a runtime that supports explicit resource management or include `esnext.disposable` in your `lib` setting and provide a polyfill for `Symbol.dispose`, `Symbol.asyncDispose`, and `DisposableStack`, as the TypeScript 5.2 release notes describe.

## When to use

- Any resource that must be released deterministically: pooled connections, transactions, file handles, sockets, locks, temporary directories, subscriptions, child processes.
- Functions with several exit paths, especially early returns and thrown errors.
- Several resources acquired in sequence that must be released in reverse order.
- Library APIs where you want callers to be unable to forget cleanup; return a disposable handle.
- Tests that create fixtures (temp files, servers, database schemas) that must be torn down even when an assertion fails.

## When to not use

- The resource is plain memory in a garbage-collected language. Let the collector do its job.
- The resource's lifetime does not match any lexical scope, such as a connection held by a long-lived service object or a session that spans many requests. Use explicit ownership, a [Connection Pool](../connection-pool/), or a [Lease](../lease/) with expiry instead.
- Cleanup must happen across processes or machines. Scope exit in one process cannot release a distributed lock if that process crashes; that needs leases and timeouts.
- Your runtime and toolchain do not yet support `using` and you cannot polyfill. An execute-around helper, such as `withConnection(pool, async (conn) => ...)`, gives the same guarantee through a callback.
- The handle would escape the scope, for example by being returned or stored. A disposed handle that is still referenced is a use-after-release bug waiting to happen.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Cleanup runs on every exit path, including errors and early returns | Requires language support (destructors, `using`, `with`) or disciplined wrappers |
| Release logic is written once per resource type | Lifetime is tied to a scope, which does not fit every resource |
| Reverse-order disposal matches dependencies naturally | Hidden work at scope end can surprise readers, especially async disposal |
| Makes resource ownership explicit in the code | Errors during disposal need careful handling (TypeScript wraps them in `SuppressedError`) |
| Composes with pools, locks, and transactions | A handle that escapes its scope is disposed while still referenced |

The central tension is between automatic and explicit control. RAII moves cleanup out of sight so you cannot forget it, which is exactly what makes code shorter and safer, and also what makes the end of a block do real, possibly slow or failing, work. Keep disposal methods fast, idempotent, and quiet, and the trade is overwhelmingly in your favor for any resource with a scope-shaped lifetime.

## Implementation notes

- **Make disposal idempotent.** Track a flag so that double disposal (explicit release followed by scope exit) is harmless.
- **Acquire in the factory, not after it.** A half-constructed handle that has not yet acquired its resource, or has acquired it but failed later in construction, is the classic RAII bug. Use a static async factory and construct the handle only after acquisition succeeds.
- **Do not throw from disposal casually.** When the body already threw, a second error from disposal is wrapped in `SuppressedError` in JavaScript; in C++, throwing from a destructor during unwinding terminates the program.
- **Use `await using` for async cleanup.** A plain `using` on an object with only `Symbol.asyncDispose` is a type error, which is a helpful guardrail.
- **Lock guards are the canonical case.** C++'s `std::lock_guard` and the [Scoped Locking](../scoped-locking/) pattern are RAII specialized to mutual exclusion.
- **Commit explicitly, roll back implicitly.** For transactions, the safe default on scope exit is rollback; success must be a deliberate act.
- **Testing.** Use a fake pool that counts outstanding connections and assert it is zero after each test, including tests that exercise error paths.

## Known uses

- The C++ standard library: `std::unique_ptr`, `std::shared_ptr`, `std::lock_guard`, `std::scoped_lock`, `std::fstream`, and the containers all release their resources in destructors.
- Rust applies the idea to every owned value through the `Drop` trait; `MutexGuard` releases its lock when dropped.
- C# `using` statements and declarations call `IDisposable.Dispose`; Java's try-with-resources calls `AutoCloseable.close`; Python's `with` statement calls context manager methods.
- TypeScript 5.2 added `using` and `await using`, and Node.js and modern browsers have been adding native support for `Symbol.dispose` and `DisposableStack`.

## Related patterns

- [Scoped Locking](../scoped-locking/): RAII applied to locks, so a critical section ends exactly where its scope ends.
- [Connection Pool](../connection-pool/) and [Object Pool](../object-pool/): RAII handles are the safe way to borrow from a pool and guarantee the return.
- [Lease](../lease/): time-bounded ownership for distributed resources where scope exit cannot be relied on.
- [Structured Concurrency](../structured-concurrency/): the same scope-bound idea applied to concurrent tasks, which cannot outlive their block.
- [Unit of Work](../unit-of-work/): often wrapped in a disposable handle so that an uncommitted unit is discarded on scope exit.

## References and further reading

- Bjarne Stroustrup, *The Design and Evolution of C++*, Addison-Wesley, 1994. Discusses the origin of the idiom and the name.
- Bjarne Stroustrup, *The C++ Programming Language*, 4th edition, Addison-Wesley, 2013.
- Bjarne Stroustrup, "Why doesn't C++ provide a 'finally' construct?", C++ Style and Technique FAQ. <https://www.stroustrup.com/bs_faq2.html#finally>
- cppreference.com, "RAII". <https://en.cppreference.com/w/cpp/language/raii>
- TC39, "ECMAScript Explicit Resource Management" proposal. <https://github.com/tc39/proposal-explicit-resource-management>
- TypeScript documentation, "TypeScript 5.2" release notes, "using Declarations and Explicit Resource Management". <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- MDN Web Docs, "using". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using>
- Microsoft Learn, "using statement: ensure the correct use of disposable objects". <https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/using>
- Steve Klabnik and Carol Nichols, *The Rust Programming Language*, "Running Code on Cleanup with the Drop Trait". <https://doc.rust-lang.org/book/ch15-03-drop.html>
- Douglas Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Includes Scoped Locking.
- Wikipedia, "Resource acquisition is initialization". <https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization>
