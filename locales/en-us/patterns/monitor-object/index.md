---
title: Monitor Object
slug: monitor-object
category: concurrency
kind: pattern
summary: Make an object safe for concurrent callers by letting only one of them run its methods at a time, with condition variables for callers that must wait for the object's state to change.
aliases:
  - Thread-Safe Passive Object
  - Monitor
tags:
  - concurrency
  - synchronization
  - posa2
  - condition-variables
related:
  - active-object
  - scoped-locking
  - thread-safe-interface
  - guarded-suspension
  - producer-consumer
  - read-write-lock
  - balking
---

# Monitor Object

## Summary

A monitor object bundles shared state with the lock that protects it and the conditions callers can wait on. Every public method acquires the object's lock on entry and releases it on exit, so at most one caller is inside the object at a time. When a caller cannot proceed (the buffer is full, no resource is free), it waits on a condition, which releases the lock until another method signals that the state has changed.

## Also known as

Thread-Safe Passive Object, from POSA2. The underlying language construct is simply a [monitor](https://en.wikipedia.org/wiki/Monitor_(synchronization)), and Java's `synchronized` methods with `wait` and `notify` are the most familiar implementation.

## Intent

Synchronize concurrent method execution so that only one method runs within an object at a time, and let methods cooperatively schedule their execution by waiting for, and signaling, changes to the object's state.

## Problem

A distribution center has six loading docks. Trucks from several carriers arrive throughout the day, and the yard management service assigns each truck a dock. The service exposes `acquireDock(truckId)` and `releaseDock(dockId)`. Each assignment is also written to an audit log, because the carrier contracts charge for waiting time.

The first version kept a set of free docks and checked it in each method. Under load it went wrong in two ways. Two trucks occasionally got the same dock, because the assignment read the free set, awaited the audit write, and only then removed the dock; another request ran in that gap. And trucks that arrived when the yard was full got an error, so the calling app retried every few seconds, filling the logs and giving later trucks a chance to jump the line.

You need two things: mutual exclusion, so the check and the update happen as one step, and a way for a caller to wait until a dock is free without spinning. Spreading locks across callers ("remember to lock the yard before calling these three methods") has failed before; the protection belongs in the object.

## Context and forces

- **Many callers, one piece of shared state.** Correctness requires that state transitions do not interleave.
- **Callers should not have to know about locking.** If every caller must lock correctly, one will not.
- **Some callers must wait for a state change** that another caller will cause, and they should sleep rather than poll.
- **Waiting must not hold the lock,** or nobody else can make the change being waited for.
- **The work inside each method is short,** and callers are happy to run it on their own thread rather than hand it off.

## Solution

Make the object itself responsible for synchronization. Its participants are:

- **Monitor object**: the class with the shared state and the public methods. It is passive; it has no thread of its own and runs in whichever caller's thread invokes it.
- **Synchronized methods**: each acquires the monitor lock on entry and releases it on every exit path, including exceptions.
- **Monitor lock**: a [mutual exclusion](https://en.wikipedia.org/wiki/Mutual_exclusion) lock, one per object, that serializes the synchronized methods.
- **Monitor conditions**: [condition variables](https://en.wikipedia.org/wiki/Condition_variable) tied to the lock. `wait()` atomically releases the lock and suspends the caller; `signal()` wakes one waiter and `broadcast()` wakes all of them. A woken caller reacquires the lock before it continues.

Always wait in a loop that re-checks the condition. Most real monitors follow "Mesa" semantics: a signal is a hint that the state may have changed, and by the time the waiter gets the lock back, another caller may have changed it again. Hoare's original monitors handed the lock directly to the woken waiter, which guaranteed the condition still held, but that is rarely what you get today.

## Structure

```mermaid
sequenceDiagram
    participant T1 as Truck A caller
    participant M as LoadingDocks monitor
    participant T2 as Truck B caller
    T1->>M: acquireDock() (lock)
    Note over M: no dock free
    M-->>M: dockFreed.wait() releases lock
    T2->>M: releaseDock(3) (lock)
    M-->>M: dockFreed.signal()
    M-->>T2: return (unlock)
    M-->>M: Truck A reacquires lock, re-checks
    M-->>T1: dock 3 (unlock)
```

Truck A enters the monitor, finds no free dock, and waits on the `dockFreed` condition, which releases the lock. Truck B can then enter, release dock 3, and signal. When Truck B leaves, Truck A reacquires the lock, re-checks the condition in its loop, finds dock 3, and returns it. At no point are two callers inside the monitor at once.

## Example

JavaScript has a single thread per event loop, so you might expect monitors to be unnecessary. They are needed the moment a method awaits something in the middle of a state change, because any `await` lets other callers run. This example builds an async monitor lock and condition, then uses them to implement the loading docks.

```typescript
class MonitorLock {
  private held = false;
  private readonly queue: Array<() => void> = [];

  async acquire(): Promise<void> {
    if (!this.held) {
      this.held = true;
      return;
    }
    // Ownership is handed over directly in release(), so no re-check is needed.
    await new Promise<void>((resolve) => this.queue.push(resolve));
  }

  release(): void {
    const next = this.queue.shift();
    if (next) next();
    else this.held = false;
  }
}

class MonitorCondition {
  private readonly waiters: Array<() => void> = [];

  constructor(private readonly lock: MonitorLock) {}

  // Caller must hold the lock. Releases it while waiting, reacquires before returning.
  async wait(): Promise<void> {
    const signaled = new Promise<void>((resolve) => this.waiters.push(resolve));
    this.lock.release();
    await signaled;
    await this.lock.acquire();
  }

  signal(): void {
    this.waiters.shift()?.();
  }

  broadcast(): void {
    for (const wake of this.waiters.splice(0)) wake();
  }
}

abstract class MonitorObject {
  protected readonly lock = new MonitorLock();

  protected async synchronized<T>(body: () => Promise<T> | T): Promise<T> {
    await this.lock.acquire();
    try {
      return await body();
    } finally {
      this.lock.release();
    }
  }
}
```

The `synchronized` helper is [Scoped Locking](../scoped-locking/): the `finally` block guarantees the lock is released on every path. Now the monitor object itself:

```typescript
interface AuditLog {
  record(event: { type: "assigned" | "released"; dockId: number; truckId: string; at: Date }): Promise<void>;
}

export class LoadingDocks extends MonitorObject {
  private readonly free: number[];
  private readonly occupiedBy = new Map<number, string>();
  private readonly dockFreed = new MonitorCondition(this.lock);
  private readonly allIdle = new MonitorCondition(this.lock);
  private closed = false;

  constructor(dockCount: number, private readonly audit: AuditLog) {
    super();
    this.free = Array.from({ length: dockCount }, (_, i) => i + 1);
  }

  acquireDock(truckId: string): Promise<number> {
    return this.synchronized(async () => {
      while (this.free.length === 0 && !this.closed) {
        await this.dockFreed.wait(); // Mesa semantics: always re-check in a loop
      }
      if (this.closed) throw new Error("yard is closed for the day");
      const dockId = this.free.shift()!;
      this.occupiedBy.set(dockId, truckId);
      // Safe to await while holding the lock: nobody else can see a half-made change.
      await this.audit.record({ type: "assigned", dockId, truckId, at: new Date() });
      return dockId;
    });
  }

  releaseDock(dockId: number): Promise<void> {
    return this.synchronized(async () => {
      const truckId = this.occupiedBy.get(dockId);
      if (truckId === undefined) throw new Error(`dock ${dockId} is not occupied`);
      this.occupiedBy.delete(dockId);
      this.free.push(dockId);
      await this.audit.record({ type: "released", dockId, truckId, at: new Date() });
      this.dockFreed.signal();
      if (this.occupiedBy.size === 0) this.allIdle.broadcast();
    });
  }

  // End of day: refuse new trucks, wake waiters so they fail, wait for docks to empty.
  closeAndDrain(): Promise<void> {
    return this.synchronized(async () => {
      this.closed = true;
      this.dockFreed.broadcast();
      while (this.occupiedBy.size > 0) {
        await this.allIdle.wait();
      }
    });
  }

  snapshot(): Promise<{ free: number; occupied: number }> {
    return this.synchronized(() => ({ free: this.free.length, occupied: this.occupiedBy.size }));
  }
}
```

And in use, with more trucks than docks:

```typescript
const audit: AuditLog = {
  async record(event) {
    await new Promise((r) => setTimeout(r, 5)); // simulated I/O
    console.log(`${event.type} dock ${event.dockId} for ${event.truckId}`);
  },
};

const docks = new LoadingDocks(2, audit);

async function unloadTruck(truckId: string, minutes: number): Promise<void> {
  const dockId = await docks.acquireDock(truckId); // waits if the yard is full
  try {
    await new Promise((r) => setTimeout(r, minutes * 10)); // compressed time
  } finally {
    await docks.releaseDock(dockId);
  }
}

await Promise.all([
  unloadTruck("TRK-ACME-17", 3),
  unloadTruck("TRK-NORTH-02", 1),
  unloadTruck("TRK-ACME-18", 2), // waits for the first free dock
  unloadTruck("TRK-FAST-44", 1), // waits too
]);
await docks.closeAndDrain();
console.log(await docks.snapshot()); // { free: 2, occupied: 0 }
```

Two details matter. First, the `while` loops around `wait()`: when a waiter wakes, another caller may already have taken the dock, so it must look again. Second, `closeAndDrain` uses `broadcast` because every waiting truck needs to see the closed flag, whereas `releaseDock` uses `signal` because one free dock can satisfy at most one waiter.

## When to use

- Several threads or async callers share a small piece of mutable state, and each operation is short.
- Operations must sometimes wait for a state change caused by another caller: a bounded buffer, a resource pool, a rate gate, a latch.
- You want synchronization to be the object's job, so callers cannot forget it.
- Callers can afford to run the operation on their own thread and wait for the lock; they do not need a future.

## When to not use

- Methods do long or blocking work. Holding the monitor lock across it serializes every caller behind the slowest one; consider an [Active Object](../active-object/) or restructure so the slow part happens outside the lock.
- Reads vastly outnumber writes. One lock for everything wastes concurrency; a [Read-Write Lock](../read-write-lock/) or [Copy-on-Write](../copy-on-write/) fits better.
- The object's methods call other monitors while holding their lock. Nested monitor calls are a classic source of deadlock.
- The state lives in a database or another process. An in-process monitor protects nothing once you run a second instance; use transactions, [Optimistic Concurrency Control](../optimistic-concurrency-control/), or a [Distributed Lock](../distributed-lock/).
- A caller that finds the object in the wrong state should give up rather than wait. That is [Balking](../balking/), which needs only the lock, not conditions.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Callers get thread safety without writing any locking code | Only one caller runs inside the object at a time, even for independent operations |
| Condition variables let callers wait without polling | Easy to misuse: waiting with `if` instead of `while`, signaling the wrong condition, forgetting to signal |
| Synchronous call style; no futures or callbacks | Holding the lock during slow work serializes everyone |
| Simple to reason about: invariants hold whenever the lock is free | Nested monitor calls can deadlock |
| Low overhead compared with handing work to another thread | Fairness depends on the lock and the scheduler; waiters can starve |

The central tension is between coarse-grained safety and concurrency. One lock around the whole object makes correctness easy to argue, because every method sees a consistent state, but it means two callers doing unrelated things still queue for each other. Start with one lock per object; split it only when profiling shows contention, and when you do, write down which lock guards which field.

## Implementation notes

- **Always re-check in a loop.** Spurious wakeups (see [spurious wakeup](https://en.wikipedia.org/wiki/Spurious_wakeup)) and lost races make `if (!ready) wait()` a bug in most runtimes.
- **Signal after changing state, while holding the lock.** Signaling before the change, or outside the lock, opens windows where a waiter wakes, sees the old state, and goes back to sleep forever.
- **Prefer `signal` when exactly one waiter can proceed,** and `broadcast` when the change might let several proceed or when different waiters wait for different predicates on the same condition.
- **Do not call out to unknown code while holding the lock.** A listener callback that calls back into the monitor will deadlock with a non-reentrant lock and corrupt invariants with a reentrant one. The [Thread-Safe Interface](../thread-safe-interface/) pattern separates locked public methods from unlocked internal ones to avoid self-deadlock.
- **In JavaScript,** the lock matters only across `await`. If a method has no `await` between reading and writing state, it is already atomic on the event loop.
- **Test with deliberate interleavings.** Inject a slow `AuditLog` to widen race windows, and assert invariants (no dock assigned twice) after thousands of randomized runs.

## Known uses

- Java builds monitors into every object: `synchronized` methods take the object's intrinsic lock, and `wait`, `notify`, and `notifyAll` act on its single condition. `java.util.concurrent.locks.ReentrantLock` with `Condition` gives multiple named conditions.
- C# offers the `lock` statement and the `System.Threading.Monitor` class with `Wait`, `Pulse`, and `PulseAll`.
- POSIX threads provide `pthread_mutex_t` and `pthread_cond_t`, the building blocks for monitor objects in C and C++.
- Concurrent Pascal, designed by Per Brinch Hansen, was the first language with monitors as a built-in construct.
- Go's `sync.Mutex` with `sync.Cond`, and Python's `threading.Condition`, follow the same model.

## Related patterns

- [Active Object](../active-object/): the asynchronous alternative; the object runs calls on its own thread and returns futures, instead of running them on the caller's thread under a lock.
- [Scoped Locking](../scoped-locking/): ensures the monitor lock is released on every exit path.
- [Thread-Safe Interface](../thread-safe-interface/): avoids self-deadlock when monitor methods call each other.
- [Guarded Suspension](../guarded-suspension/): the "wait until a condition holds" part of a monitor, as a pattern of its own.
- [Balking](../balking/): returns immediately when the state is wrong, instead of waiting.
- [Producer-Consumer](../producer-consumer/): a bounded buffer is the textbook monitor object.
- [Read-Write Lock](../read-write-lock/): relaxes the one-caller-at-a-time rule for readers.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> Chapter 5 covers Monitor Object.
- C. A. R. Hoare, "Monitors: An Operating System Structuring Concept", *Communications of the ACM* 17(10), 1974. <https://doi.org/10.1145/355620.361161>
- Per Brinch Hansen, "The Programming Language Concurrent Pascal", *IEEE Transactions on Software Engineering* SE-1(2), 1975.
- Butler W. Lampson and David D. Redell, "Experience with Processes and Monitors in Mesa", *Communications of the ACM* 23(2), 1980.
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, chapter 14, "Building Custom Synchronizers". <https://jcip.net/>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2nd edition, Addison-Wesley, 1999.
- Wikipedia, "Monitor (synchronization)". <https://en.wikipedia.org/wiki/Monitor_(synchronization)>
