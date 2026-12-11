---
title: Thread-Safe Interface
slug: thread-safe-interface
category: concurrency
kind: pattern
summary: Acquire locks only at a component's public entry points and do the real work in private methods that assume the lock is already held, so internal calls never lock twice.
aliases: []
tags:
  - posa2
  - locking
  - synchronization
  - deadlock
related:
  - scoped-locking
  - strategized-locking
  - monitor-object
  - active-object
  - read-write-lock
  - information-hiding
---

# Thread-Safe Interface

## Summary

Thread-Safe Interface splits a concurrent component into two layers. Public methods form the interface: each one acquires the component's lock once, calls into the implementation, and releases the lock. Private methods form the implementation: they assume the lock is held, never acquire it, and call each other freely. The split prevents a component from deadlocking on its own lock and stops it from paying to lock again and again for calls it makes to itself.

## Intent

Minimize locking overhead and ensure that intra-component method calls do not "self-deadlock" by trying to reacquire a lock that the component already holds.

## Problem

A fulfillment service keeps an in-memory ledger of stock reservations in front of a slower stock database. The ledger has a handful of methods: `available(sku)`, `reserve(orderId, lines)`, and `release(orderId)`, each protected by an asynchronous mutex because each one awaits the database in the middle of reading and updating shared state. The team uses [Scoped Locking](../scoped-locking/), so every method starts with `using guard = await this.mutex.lock()`, and the ledger has been correct for months.

Then customers get the ability to edit an order before it ships. The natural implementation reuses what is there:

```typescript
async replace(orderId: string, lines: OrderLine[]): Promise<void> {
  using guard = await this.mutex.lock();
  await this.release(orderId);       // tries to lock the same mutex: waits forever
  await this.reserve(orderId, lines);
}
```

The first edit hangs, and so does every later call on the ledger, because `release` waits for a lock that its own caller holds. This is [self-deadlock](https://en.wikipedia.org/wiki/Deadlock_(computer_science)). Removing the lock from `replace` makes the hang go away and quietly breaks atomicity: between `release` and `reserve`, another order can take the stock the customer just gave back, and the edit fails with the customer's original items gone.

The deeper problem is that every method mixes two responsibilities: *synchronization* (getting exclusive access) and *functionality* (doing the work). As long as each method does both, methods cannot be composed.

## Context and forces

- **Components call themselves.** Larger operations are naturally built from smaller ones, and the smaller ones are already methods.
- **Most locks are not reentrant.** Many mutexes, and nearly all asynchronous ones, deadlock or fail when the holder acquires them again.
- **Reentrant locks hide problems.** A [reentrant mutex](https://en.wikipedia.org/wiki/Reentrant_mutex) avoids the hang but costs more per acquisition, and lets a method run while its caller has the object's invariants half updated.
- **Asynchronous code has no thread identity.** A lock in JavaScript cannot easily tell whether the task asking for it is the one that already holds it.
- **Locking costs something.** Each acquisition takes time even when uncontended, and holding and releasing repeatedly inside one operation opens windows for other tasks.
- **Callers outside the component should not need to know about the lock.** Thread safety is the component's job.

## Solution

Separate the interface from the implementation along the synchronization boundary:

- **Interface methods** are public. Each one acquires the component's lock exactly once, ideally with a scoped guard, delegates to one or more implementation methods, and releases the lock on exit. Interface methods never call other interface methods of the same component.
- **Implementation methods** are private. They trust that the caller holds the lock. They never acquire or release it, and they call only other implementation methods.

A naming convention makes the rule visible in every call site. This page uses the suffix `Locked`, which, as in the Linux kernel, means "the caller must hold the lock", not "this method locks". With the split in place, `replace` becomes an interface method that takes the lock once and composes `releaseLocked` and `reserveLocked`, so the whole edit is atomic and nothing locks twice.

The participants are:

- **Thread-safe component**: the object whose state is shared between concurrent tasks or threads.
- **Lock**: the component's synchronization mechanism, fixed or supplied through [Strategized Locking](../strategized-locking/).
- **Interface methods**: the public, locking entry points.
- **Implementation methods**: the private, non-locking workers that assume the lock is held.

## Structure

```mermaid
flowchart LR
    Client1[Client task] --> A[available]
    Client2[Client task] --> R[reserve]
    Client3[Client task] --> X[replace]
    subgraph Interface["Public interface: lock once"]
        A
        R
        X
        L[release]
    end
    subgraph Impl["Private implementation: lock already held"]
        AL[availableLocked]
        RL[reserveLocked]
        LL[releaseLocked]
    end
    A --> AL
    R --> RL
    RL --> AL
    L --> LL
    X --> LL
    X --> RL
```

Arrows from clients only ever enter the public layer. Arrows from the public layer only go down, never sideways to another public method. Inside the implementation layer, methods call each other freely because the lock is already held. If you ever draw an arrow from the bottom layer back to the top, you have reintroduced the self-deadlock.

## Example

The example includes a small asynchronous mutex so it stands alone. Its `lock` method returns a `Disposable` guard for use with `using`.

```typescript
class AsyncMutex {
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async lock(): Promise<Disposable> {
    if (this.locked) await new Promise<void>((grant) => this.waiters.push(grant));
    else this.locked = true;
    let held = true;
    return {
      [Symbol.dispose]: () => {
        if (!held) return;
        held = false;
        const next = this.waiters.shift();
        if (next) next();
        else this.locked = false;
      },
    };
  }
}

export interface OrderLine {
  sku: string;
  quantity: number;
}

export interface StockLevels {
  onHand(sku: string): Promise<number>; // slow: backed by the stock database
}

export class InsufficientStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`${sku}: requested ${requested}, available ${available}`);
    this.name = "InsufficientStockError";
  }
}
```

The ledger applies the pattern. Read the public section first: every method there is three lines of synchronization and delegation.

```typescript
export class ReservationLedger {
  private readonly mutex = new AsyncMutex();
  private readonly reservations = new Map<string, readonly OrderLine[]>();

  constructor(private readonly stock: StockLevels) {}

  // ----- Interface methods: acquire the lock once, then delegate. -----

  async available(sku: string): Promise<number> {
    using _guard = await this.mutex.lock();
    return this.availableLocked(sku);
  }

  async reserve(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    using _guard = await this.mutex.lock();
    await this.reserveLocked(orderId, lines);
  }

  async release(orderId: string): Promise<boolean> {
    using _guard = await this.mutex.lock();
    return this.releaseLocked(orderId);
  }

  // Atomic edit: no other task can take the released stock in between.
  async replace(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    using _guard = await this.mutex.lock();
    const previous = this.reservations.get(orderId);
    this.releaseLocked(orderId);
    try {
      await this.reserveLocked(orderId, lines);
    } catch (error) {
      if (previous) this.reservations.set(orderId, previous); // restore the original order
      throw error;
    }
  }

  // ----- Implementation methods: the caller holds the lock. Never lock here. -----

  private async availableLocked(sku: string): Promise<number> {
    const onHand = await this.stock.onHand(sku);
    let reserved = 0;
    for (const lines of this.reservations.values()) {
      for (const line of lines) if (line.sku === sku) reserved += line.quantity;
    }
    return onHand - reserved;
  }

  private async reserveLocked(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    if (this.reservations.has(orderId)) throw new Error(`order ${orderId} already has a reservation`);
    const wanted = new Map<string, number>();
    for (const { sku, quantity } of lines) wanted.set(sku, (wanted.get(sku) ?? 0) + quantity);

    for (const [sku, quantity] of wanted) {
      const free = await this.availableLocked(sku);
      if (free < quantity) throw new InsufficientStockError(sku, quantity, free);
    }
    this.reservations.set(orderId, lines);
  }

  private releaseLocked(orderId: string): boolean {
    return this.reservations.delete(orderId);
  }
}
```

Using the ledger looks like using any other object. Callers never see the lock:

```typescript
const stockDb: StockLevels = {
  async onHand(sku) {
    await new Promise((resolve) => setTimeout(resolve, 10)); // simulated query latency
    return ({ "CHAIR-OAK": 4, "TABLE-OAK": 1 } as Record<string, number>)[sku] ?? 0;
  },
};

const ledger = new ReservationLedger(stockDb);

await ledger.reserve("ord-501", [{ sku: "CHAIR-OAK", quantity: 2 }]);

// The customer edits the order while another customer tries to buy chairs.
const [edit, competitor] = await Promise.allSettled([
  ledger.replace("ord-501", [
    { sku: "CHAIR-OAK", quantity: 4 },
    { sku: "TABLE-OAK", quantity: 1 },
  ]),
  ledger.reserve("ord-502", [{ sku: "CHAIR-OAK", quantity: 1 }]),
]);

console.log(edit.status, competitor.status, await ledger.available("CHAIR-OAK"));
// fulfilled rejected 0: the edit ran atomically, and the competitor saw no chairs left
```

The edit and the competing reservation run concurrently, but because `replace` holds the lock for the whole release-and-reserve sequence, the competitor either runs entirely before it or entirely after it. Here it queued behind the edit and found no chairs left. Nothing hangs, and no public method ever waits on a lock its own caller holds.

## When to use

- A component protects its state with a lock and its methods call one another.
- The lock is not reentrant, which includes most asynchronous mutexes and many operating system mutexes.
- You want compound operations (edit, transfer, swap) to be atomic, built from smaller operations that are also offered on their own.
- Lock acquisition is expensive or contended enough that taking it repeatedly within one operation shows up in profiles.
- You are designing a [Monitor Object](../monitor-object/) or any class whose instances are shared between threads, workers, or concurrent asynchronous tasks.

## When to not use

- The component's methods never call each other. A lock per public method, with [Scoped Locking](../scoped-locking/), is already enough.
- The object is confined to one thread or task, or is immutable. There is nothing to lock.
- Clients need to compose several calls atomically from the outside, for example "check, then reserve". The pattern makes each call atomic, not sequences of calls; expose a compound method or a transaction instead.
- Callbacks into client code happen while the lock is held, and that code may call back into the component. The pattern cannot stop that re-entry; release the lock before calling out, or queue the callback.
- The component would be simpler as an [Active Object](../active-object/) or behind a single-writer queue, where serialization replaces locking entirely.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Eliminates self-deadlock from intra-component calls | Doubles the method count: a public wrapper and a private worker for each operation |
| Each public operation locks exactly once, reducing overhead | The "caller holds the lock" rule is a convention the compiler does not check |
| Compound operations become atomic and easy to build | Public methods cannot reuse each other, which can feel awkward |
| Works with cheap, non-reentrant locks | Does not protect against callbacks or other objects re-entering the component |
| Makes the synchronization boundary explicit and reviewable | Locks are held for the whole public method, possibly longer than necessary |

The central tension is between composability and discipline. The pattern gives you freely composable internal methods and a single lock acquisition per operation, but only as long as everyone respects the layering. One shortcut, an implementation method that calls a public one "just this once", brings back the deadlock. A reentrant lock removes that sharp edge at the cost of speed and of letting code run on top of half-updated state. Prefer the explicit split, back it with a naming convention, and check it in code review or with a lint rule that flags calls from `...Locked` methods to public methods of the same class.

## Implementation notes

- **Use a naming convention and keep to it.** A `Locked` suffix, an `_unlocked` suffix, or a separate inner class for the implementation all work. What matters is that a reader can tell at a call site which layer a method belongs to.
- **Consider an inner implementation object.** Moving the implementation methods to a private class that has no access to the lock makes the rule structural: the implementation cannot lock even by accident.
- **Pair with Scoped Locking.** Every interface method acquires its guard with `using`, so the lock is released on every exit, including the `throw` in `reserveLocked`.
- **Pair with Strategized Locking.** Because each public method locks exactly once, any strategy works, including non-reentrant mutexes and null locks.
- **Restore invariants before you throw.** The `replace` method restores the previous reservation when the new one fails. An atomic operation must leave the state as it found it when it fails.
- **Do not call out while holding the lock.** Invoking listeners, callbacks, or other components from an implementation method invites re-entry and lock-ordering deadlocks. Collect what needs to happen and do it after the guard is released.
- **Test with concurrency, not just sequential calls.** Run compound operations concurrently with simple ones and assert both on the results and on the absence of hangs, for example with a test timeout.

## Known uses

- The ACE framework applies the pattern throughout its concurrent components; the pattern's original paper uses an ACE-based file cache as its example.
- Go's standard library uses a `Locked` suffix for methods that require the caller to hold a mutex; in `net/http`, for example, `persistConn.CloseWithError` takes the connection's mutex and delegates to `persistConn.closeLocked`.
- The Linux kernel often pairs a locking function with a variant that expects the caller to hold the lock, marked by a `_locked` suffix or a double-underscore prefix: `skb_dequeue` takes the socket buffer queue's lock, while `__skb_dequeue` assumes it is held.

## Related patterns

- [Scoped Locking](../scoped-locking/): how each interface method acquires and releases the lock safely.
- [Strategized Locking](../strategized-locking/): makes the lock pluggable; Thread-Safe Interface keeps non-reentrant strategies from deadlocking.
- [Monitor Object](../monitor-object/): a synchronized object whose methods follow this split, plus condition variables for waiting on state.
- [Active Object](../active-object/): an alternative that serializes calls through a queue and a dedicated thread, so the component needs no lock.
- [Read-Write Lock](../read-write-lock/): interface methods can take a shared or exclusive guard depending on whether they modify state.
- [Information Hiding](../information-hiding/): the implementation layer is hidden precisely because calling it without the lock is unsafe.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. The canonical catalog entry. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, "Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components", *C++ Report*, 1999. <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. Chapter 4 discusses composing thread-safe classes and client-side locking.
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2nd edition, Addison-Wesley, 1999.
- Maurice Herlihy and Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008.
- Wikipedia, "Reentrant mutex". <https://en.wikipedia.org/wiki/Reentrant_mutex>
- Wikipedia, "Thread safety". <https://en.wikipedia.org/wiki/Thread_safety>
