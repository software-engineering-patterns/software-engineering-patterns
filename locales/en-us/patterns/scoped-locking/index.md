---
title: Scoped Locking
slug: scoped-locking
category: concurrency
kind: pattern
summary: Acquire a lock when control enters a scope and release it automatically when control leaves, however it leaves, by tying the lock to the lifetime of a guard object.
aliases:
  - Guard
  - Synchronized Block
tags:
  - posa2
  - locking
  - synchronization
  - idiom
related:
  - resource-acquisition-is-initialization
  - strategized-locking
  - thread-safe-interface
  - monitor-object
  - read-write-lock
  - implicit-lock
  - distributed-lock
---

# Scoped Locking

## Summary

Scoped Locking makes releasing a lock something the language does for you. You acquire the lock by creating a guard object at the top of a block, and the guard releases it when the block ends, whether by falling off the end, an early `return`, a `break`, or a thrown exception. It is [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/) applied to locks, and it removes the most common locking bug outright: forgetting to unlock on some path.

## Also known as

Guard, Synchronized Block. C++ programmers know it as `std::lock_guard` or `std::scoped_lock`; Java and C# build it into the language as `synchronized` and `lock` blocks.

## Intent

Ensure that a lock is acquired when control enters a critical section and released automatically when control leaves it, on every path out of the section.

## Problem

A warehouse service in Node.js handles stock reservations for an online shop. A reservation reads the current quantity from a key-value store, checks it, writes the new quantity, and records a stock movement. Each of those steps is an `await`. Node.js runs JavaScript on one thread, but every `await` is a point where another request's code can run. Two shoppers buying the last two units of the same lamp can both read "2 on hand", both subtract their quantity, and both succeed. That is a [race condition](https://en.wikipedia.org/wiki/Race_condition) as real as any in multithreaded code, and the shop has now promised a lamp it does not have.

The team adds a mutex. The first version looks like this:

```typescript
await mutex.acquire();
const onHand = await store.getOnHand(sku);
if (onHand < quantity) throw new OutOfStockError(sku, quantity, onHand); // lock never released
await store.setOnHand(sku, onHand - quantity);
mutex.release();
```

The out-of-stock path throws while the mutex is held, and every later reservation for that SKU waits forever. The fix (`mutex.release()` before the `throw`) works until someone adds a `return` for a new edge case, or `setOnHand` rejects because the store timed out. Every exit path is a chance to leak the lock, and the number of exit paths only grows. Code review catches some of them. Production finds the rest, usually as a slow, silent pile-up of stuck requests.

## Context and forces

- **Critical sections have many exits.** Early returns, thrown exceptions, rejected promises, and loop `break`s all leave the section.
- **A leaked lock is a silent outage.** Nothing crashes; requests simply wait until something times out, and the cause is far from the symptom.
- **Releasing twice is also a bug.** With some locks it corrupts state or releases a lock somebody else now holds.
- **Manual pairing does not scale.** Matching every acquire with a release by hand is easy to get wrong during maintenance, not during the first write.
- **Lock scope should be visible.** Readers need to see at a glance which statements run under the lock.
- **The language must cooperate.** The idiom depends on a construct that runs cleanup deterministically at scope exit.

## Solution

Define a guard whose creation acquires the lock and whose disposal releases it. Declare the guard at the start of the critical section using a construct the language guarantees to clean up at scope exit: a stack object's destructor in C++, `Drop` in Rust, a `with` statement in Python, a `using` declaration in C# and in modern JavaScript and TypeScript. The scope of the block becomes the scope of the lock.

The participants are:

- **Lock**: the underlying synchronization mechanism, such as a mutex, a [Read-Write Lock](../read-write-lock/), or a semaphore.
- **Guard**: a small object that acquires the lock when it is created and releases it in its cleanup hook. It remembers whether it still holds the lock, so a double release is harmless.
- **Critical section**: the block in which the guard lives.

In TypeScript 5.2 and later, the guard implements `Disposable` (a `[Symbol.dispose]()` method), and the critical section declares it with `using`. The compiler turns that into the equivalent of a `try`/`finally` that disposes the guard on every exit. If releasing the lock itself requires asynchronous work, for example a database advisory lock, the guard implements `AsyncDisposable` instead and you write `await using`.

## Structure

```mermaid
sequenceDiagram
    participant Caller
    participant Section as Critical section (block)
    participant Guard
    participant Lock
    Caller->>Section: enter block
    Section->>Lock: lock()
    Lock-->>Section: Guard (lock held)
    Section->>Section: work, may return or throw
    Section->>Guard: [Symbol.dispose]() at scope exit
    Guard->>Lock: release, or hand over to next waiter
    Section-->>Caller: result or exception
```

The block asks the lock for a guard and holds it in a `using` declaration. Whatever happens inside, leaving the block calls the guard's dispose method, which releases the lock or hands it directly to the next waiter. The caller sees the original result or exception, unchanged.

## Example

First, an asynchronous mutex whose `lock` method returns a guard. Waiters queue in order, and on release ownership passes straight to the next waiter, so no newcomer can sneak in between.

```typescript
export class AsyncMutex {
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async lock(): Promise<Disposable> {
    if (this.locked) {
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    } else {
      this.locked = true;
    }
    let held = true;
    return {
      [Symbol.dispose]: () => {
        if (!held) return; // a second release is a no-op
        held = false;
        const next = this.waiters.shift();
        if (next) next(); // ownership passes directly to the next waiter
        else this.locked = false;
      },
    };
  }

  get isLocked(): boolean {
    return this.locked;
  }
}

// One mutex per key, so reservations for different SKUs do not wait on each other.
export class KeyedMutex {
  private readonly mutexes = new Map<string, AsyncMutex>();

  for(key: string): AsyncMutex {
    let mutex = this.mutexes.get(key);
    if (!mutex) {
      mutex = new AsyncMutex();
      this.mutexes.set(key, mutex);
    }
    return mutex;
  }
}
```

Now the reservation service. The critical section is the body of `reserve`, and the `using` declaration ties the lock to it:

```typescript
export class OutOfStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly onHand: number) {
    super(`${sku}: requested ${requested}, only ${onHand} on hand`);
    this.name = "OutOfStockError";
  }
}

export interface StockMovement {
  sku: string;
  delta: number;
  orderId: string;
  at: Date;
}

export interface StockStore {
  getOnHand(sku: string): Promise<number>;
  setOnHand(sku: string, onHand: number): Promise<void>;
  appendMovement(movement: StockMovement): Promise<void>;
}

export class InventoryService {
  private readonly locks = new KeyedMutex();

  constructor(private readonly store: StockStore) {}

  async reserve(sku: string, quantity: number, orderId: string): Promise<number> {
    if (quantity <= 0) throw new RangeError("quantity must be positive"); // no lock needed yet

    using guard = await this.locks.for(sku).lock();

    const onHand = await this.store.getOnHand(sku);
    if (onHand < quantity) throw new OutOfStockError(sku, quantity, onHand); // guard released
    const remaining = onHand - quantity;
    await this.store.setOnHand(sku, remaining); // if this rejects, guard released
    await this.store.appendMovement({ sku, delta: -quantity, orderId, at: new Date() });
    return remaining; // guard released after the return value is computed
  }
}
```

To check that it holds up, run a burst of concurrent reservations against an in-memory store that simulates network latency on every call:

```typescript
class SlowMemoryStore implements StockStore {
  readonly movements: StockMovement[] = [];
  constructor(private readonly levels: Map<string, number>) {}

  private latency(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, Math.random() * 20));
  }
  async getOnHand(sku: string): Promise<number> {
    await this.latency();
    return this.levels.get(sku) ?? 0;
  }
  async setOnHand(sku: string, onHand: number): Promise<void> {
    await this.latency();
    this.levels.set(sku, onHand);
  }
  async appendMovement(movement: StockMovement): Promise<void> {
    await this.latency();
    this.movements.push(movement);
  }
}

const store = new SlowMemoryStore(new Map([["LAMP-ARC-01", 5]]));
const inventory = new InventoryService(store);

const attempts = Array.from({ length: 8 }, (_, i) => inventory.reserve("LAMP-ARC-01", 1, `ord-${2000 + i}`));
const results = await Promise.allSettled(attempts);

const sold = results.filter((r) => r.status === "fulfilled").length;
console.log({ sold, rejected: results.length - sold, onHand: await store.getOnHand("LAMP-ARC-01") });
// { sold: 5, rejected: 3, onHand: 0 }
```

Remove the `using` line and run it again: several reservations read the same quantity, `sold` climbs to 8, and the store still claims some stock left. With the guard in place, exactly five succeed and the three rejections release the lock on their way out, so nobody waits forever. The variable name `guard` is never mentioned again, and that is the point: the declaration's only job is to own the lock for the rest of the block.

For comparison, `using` compiles to roughly this, which is what you would have to write, correctly, every time without it:

```typescript
async function reserveManually(mutex: AsyncMutex, work: () => Promise<number>): Promise<number> {
  const guard = await mutex.lock();
  try {
    return await work();
  } finally {
    guard[Symbol.dispose]();
  }
}
```

## When to use

- Any critical section that has more than one exit, including ones that can throw or reject.
- Asynchronous code where a read-check-write sequence spans an `await` and other tasks touch the same state.
- Multithreaded code in languages with deterministic cleanup (C++, Rust, C#, Python, Java with `synchronized` or try-with-resources).
- Code that will be maintained by people other than its author, which is to say nearly all code.
- Any resource with paired acquire and release operations, not only locks: file handles, database transactions, semaphores, connection leases.

## When to not use

- When the lock must outlive the block that acquired it, for example a lock handed between callbacks or held across several requests. Scope-based release would drop it too early; manage that lifetime explicitly and carefully, or redesign.
- When you need hand-over-hand locking (lock A, lock B, release A, lock C), where locks are released in a different order from how they were taken. Nested scopes cannot express that.
- When the state is protected across processes or machines. A process-local mutex does nothing for two service instances; use a database transaction, optimistic concurrency, or a [Distributed Lock](../distributed-lock/).
- In languages or runtimes without deterministic cleanup at scope exit, where finalizers run at an unknown time. Use `try`/`finally` or a higher-order "with lock" function instead.
- When a lock is the wrong tool altogether: single-writer designs, immutable data, or message passing may remove the need to lock.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The lock is released on every exit path, including exceptions and early returns | Lock scope equals block scope, which can be wider than the state that needs protecting |
| Lock scope is visible in the code's indentation | Hides the release, so readers may not notice how long a lock is held |
| Removes repetitive `try`/`finally` boilerplate | Does not help with deadlock, lock ordering, or holding a lock across slow I/O |
| Double release becomes harmless when the guard tracks state | Requires language support (`using`, destructors, `with`) and, in JavaScript, a runtime with `Symbol.dispose` or a polyfill |
| Works for any paired acquire and release resource | Releasing early, before the block ends, needs an explicit method or an extra nested block |

The central tension is between safety and precision. Tying the lock to a block makes release automatic and correct, but it also makes the block the unit of locking, and blocks tend to grow. A guard declared at the top of a 60-line function holds the lock for all 60 lines, including the logging call and the metrics update that never needed it. Keep critical sections small: compute what you can before taking the guard, and introduce a nested block or a helper function when only part of a function needs the lock.

## Implementation notes

- **Make release idempotent.** The guard should record whether it still holds the lock, as `held` does above. Explicit early release followed by scope exit then does no harm.
- **Do not let the guard escape.** Returning a guard, storing it in a field, or capturing it in a callback breaks the scope guarantee.
- **Mind the `await` inside the lock.** Every `await` under a guard extends the time other tasks wait. Fetch read-only data you need before acquiring the lock when correctness allows.
- **Watch for self-deadlock.** A non-reentrant lock taken by a method that then calls another method taking the same lock waits forever. [Thread-Safe Interface](../thread-safe-interface/) is the standard cure.
- **Set up the toolchain.** TypeScript needs version 5.2 or later and the `esnext.disposable` library (or a newer ECMAScript library that includes it). When the runtime lacks native `using`, TypeScript compiles it to `try`/`finally`, but `Symbol.dispose` must still exist at run time. With `noUnusedLocals` enabled, the compiler reports a guard that is never read; prefix its name with an underscore (`_guard`) to signal that the declaration exists only for its scope.
- **Clean up keyed locks.** A `KeyedMutex` that never forgets keys grows with the number of SKUs seen. Remove a key's mutex when it is unlocked and has no waiters if the key space is large.
- **Test the unhappy paths.** Write tests that throw, return early, and reject inside the critical section, then assert that the next caller acquires the lock promptly.

## Known uses

- C++ `std::lock_guard`, `std::scoped_lock`, and `std::unique_lock` acquire a mutex in their constructors and release it in their destructors.
- Rust's `Mutex::lock` returns a `MutexGuard`; the protected data is reachable only through the guard, and dropping it unlocks the mutex.
- Java's `synchronized` blocks and C#'s `lock` statement release the monitor on every exit, including exceptions.
- Python's `threading.Lock` supports the `with` statement, which releases the lock when the block exits.
- The ACE framework's `ACE_Guard` template is the original POSA2 example of the idiom.
- TypeScript 5.2 introduced `using` and `await using` declarations for objects that implement `Symbol.dispose` and `Symbol.asyncDispose`.

## Related patterns

- [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/): the general idiom; Scoped Locking is its application to locks.
- [Strategized Locking](../strategized-locking/): makes the kind of lock a guard acquires pluggable, so one component can run with a real lock or no lock.
- [Thread-Safe Interface](../thread-safe-interface/): decides *where* guards go (public methods only) to avoid self-deadlock and redundant locking.
- [Monitor Object](../monitor-object/): an object whose synchronized methods each use a scoped lock, plus condition variables for waiting.
- [Read-Write Lock](../read-write-lock/): a lock with separate read and write guards, each usable with this idiom.
- [Implicit Lock](../implicit-lock/): moves lock acquisition into a framework layer so application code cannot forget it, the same goal at a coarser grain.
- [Distributed Lock](../distributed-lock/): what you need when the state is shared across processes, where a process-local guard does not reach.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. The canonical catalog entry. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, "Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components", *C++ Report*, 1999. <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Bjarne Stroustrup, *The C++ Programming Language*, 4th edition, Addison-Wesley, 2013. Explains resource management through constructors and destructors.
- TypeScript team, "TypeScript 5.2 release notes", section on `using` declarations and explicit resource management. <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- MDN Web Docs, "using". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using>
- cppreference.com, "std::lock_guard". <https://en.cppreference.com/w/cpp/thread/lock_guard>
- Rust standard library documentation, "MutexGuard". <https://doc.rust-lang.org/std/sync/struct.MutexGuard.html>
- Microsoft, "The lock statement", C# language reference. <https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/lock>
- Wikipedia, "Lock (computer science)". <https://en.wikipedia.org/wiki/Lock_(computer_science)>
