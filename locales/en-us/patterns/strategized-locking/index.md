---
title: Strategized Locking
slug: strategized-locking
category: concurrency
kind: pattern
summary: Make a component's synchronization mechanism a pluggable parameter, so the same code can run with no lock, a mutex, or a read-write lock depending on how it is used.
aliases: []
tags:
  - posa2
  - locking
  - synchronization
  - policy
related:
  - strategy
  - scoped-locking
  - thread-safe-interface
  - read-write-lock
  - null-object
  - monitor-object
  - dependency-injection
---

# Strategized Locking

## Summary

Strategized Locking takes the lock out of a component's source code and passes it in as a parameter. The component calls "acquire for reading" and "acquire for writing" on whatever lock strategy it was given, and the caller decides whether that means a no-op, a mutex, a read-write lock, or something more exotic. One implementation then serves single-threaded tools, highly concurrent servers, and tests, without copies that drift apart.

## Intent

Parameterize a component's synchronization mechanism so that it can be configured for the concurrency it will actually face, while keeping a single implementation of its functional logic.

## Problem

A payments platform keeps foreign exchange rates in a key-value store, one key per currency. A small `ExchangeRateTable` component wraps that store: `convert` reads two rates and computes an amount, `replaceAll` writes a fresh snapshot of 160 currencies, one key at a time. Because every store call is asynchronous, a `convert` that starts in the middle of a `replaceAll` can read a new euro rate and an old yen rate and produce a conversion nobody ever quoted. In the checkout service, which converts thousands of amounts a minute while a refresh job runs every few minutes, that inconsistency is a real bug.

The team's first fix is a mutex inside `ExchangeRateTable`. That makes checkout correct, but conversions now wait for each other even though reads never conflict with reads, and the p99 latency of checkout goes up. Meanwhile the finance team's nightly reconciliation job, which uses the same component from a single sequential loop, pays for a lock it never needs. Someone proposes a copy, `ExchangeRateTableUnsafe`, for the batch job, and someone else proposes `ExchangeRateTableRW` with a read-write lock for checkout. Now there are three versions of the conversion arithmetic, and the next rounding fix will land in one of them.

The functional logic is the same in every case. Only the synchronization differs, and it differs by *deployment context*, not by business rule.

## Context and forces

- **One component, several concurrency contexts.** The same code runs in a single-threaded batch, a busy concurrent server, and unit tests.
- **Locking has a cost.** Unneeded locks add latency and contention; the wrong kind of lock (exclusive where shared would do) wastes concurrency.
- **Duplicated logic drifts.** Copies that differ only in locking diverge as soon as one gets a bug fix the others miss.
- **Synchronization is a correctness concern.** Choosing "no lock" must be a deliberate decision by someone who knows the component is not shared.
- **Lock acquisition must stay safe.** Whatever the strategy, release must still happen on every exit path.
- **Indirection is not free.** A pluggable lock adds an interface and a constructor parameter, and in some languages a small run-time cost.

## Solution

Define a lock strategy interface that describes the operations the component needs (typically shared acquisition for reads and exclusive acquisition for writes) and returns a guard that releases the lock. Give the component a lock strategy through its constructor and use it, together with [Scoped Locking](../scoped-locking/), around every critical section. Provide a set of concrete strategies:

- **Null lock**: acquiring and releasing do nothing. It is a [Null Object](../null-object/) for synchronization, used when the component is confined to one task or thread.
- **Mutex lock**: every acquisition is exclusive.
- **Read-write lock**: reads share, writes exclude everyone; see [Read-Write Lock](../read-write-lock/).
- **Specialized locks**: recursive locks, file locks, locks over shared memory between worker threads, or instrumented locks for tests.

The participants are:

- **Component**: the code with critical sections, written once against the lock strategy interface.
- **Lock strategy**: the interface for acquiring guards.
- **Concrete lock strategies**: null, mutex, read-write, and others.
- **Guard**: the object that releases the lock at scope exit, so release does not depend on the strategy.
- **Configurer**: the client or composition root that picks a strategy for each use of the component.

This is [Strategy](../strategy/) specialized to synchronization, and the specialization matters. A behavioral Strategy changes *what* a component computes. A lock strategy must not change what the component computes at all; it only changes which interleavings are possible. That is why every strategy has to honor the same contract: a read guard excludes writers, a write guard excludes everyone, and the null lock is only legal when no interleaving can happen.

## Structure

```mermaid
classDiagram
    class ExchangeRateTable {
        -store: RateStore
        -lock: LockStrategy
        +convert(amount, from, to)
        +replaceAll(snapshot)
    }
    class LockStrategy {
        <<interface>>
        +acquireRead() Guard
        +acquireWrite() Guard
    }
    class NullLock
    class MutexLock
    class ReadWriteLock
    class Guard {
        <<Disposable>>
        +[Symbol.dispose]()
    }
    ExchangeRateTable --> LockStrategy : uses
    LockStrategy <|.. NullLock
    LockStrategy <|.. MutexLock
    LockStrategy <|.. ReadWriteLock
    LockStrategy ..> Guard : returns
```

`ExchangeRateTable` knows only the `LockStrategy` interface. In each critical section it asks for a read or write guard and holds it with a `using` declaration. The composition root decides which concrete strategy to pass: a `ReadWriteLock` in the checkout service, a `NullLock` in the nightly job.

## Example

The lock strategies come first. Each returns a `Disposable` guard, either directly or through a promise, so components can always write `using guard = await lock.acquireRead()`.

```typescript
export interface LockStrategy {
  readonly name: string;
  acquireRead(): Disposable | Promise<Disposable>;
  acquireWrite(): Disposable | Promise<Disposable>;
}

function guardFor(release: () => void): Disposable {
  let held = true;
  return {
    [Symbol.dispose]() {
      if (!held) return;
      held = false;
      release();
    },
  };
}

// For components confined to a single task: no synchronization at all.
export class NullLock implements LockStrategy {
  readonly name = "none";
  private static readonly guard: Disposable = { [Symbol.dispose]() {} };
  acquireRead(): Disposable {
    return NullLock.guard;
  }
  acquireWrite(): Disposable {
    return NullLock.guard;
  }
}

// Every acquisition is exclusive.
export class MutexLock implements LockStrategy {
  readonly name = "mutex";
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async acquireRead(): Promise<Disposable> {
    return this.acquireWrite();
  }

  async acquireWrite(): Promise<Disposable> {
    if (this.locked) await new Promise<void>((grant) => this.waiters.push(grant));
    else this.locked = true;
    return guardFor(() => {
      const next = this.waiters.shift();
      if (next) next();
      else this.locked = false;
    });
  }
}

// Readers share; a writer excludes everyone. Requests are granted in arrival order.
export class ReadWriteLock implements LockStrategy {
  readonly name = "read-write";
  private readers = 0;
  private writing = false;
  private readonly queue: Array<{ mode: "read" | "write"; grant: () => void }> = [];

  async acquireRead(): Promise<Disposable> {
    if (!this.writing && this.queue.length === 0) this.readers++;
    else await new Promise<void>((grant) => this.queue.push({ mode: "read", grant }));
    return guardFor(() => {
      this.readers--;
      this.drain();
    });
  }

  async acquireWrite(): Promise<Disposable> {
    if (!this.writing && this.readers === 0 && this.queue.length === 0) this.writing = true;
    else await new Promise<void>((grant) => this.queue.push({ mode: "write", grant }));
    return guardFor(() => {
      this.writing = false;
      this.drain();
    });
  }

  private drain(): void {
    while (!this.writing && this.queue.length > 0) {
      const next = this.queue[0]!;
      if (next.mode === "write") {
        if (this.readers > 0) return;
        this.queue.shift();
        this.writing = true;
        next.grant();
        return;
      }
      this.queue.shift();
      this.readers++;
      next.grant();
    }
  }
}
```

The component is written once. It never mentions a concrete lock:

```typescript
export interface RateStore {
  get(currency: string): Promise<number | undefined>; // units per 1 USD
  set(currency: string, rate: number): Promise<void>;
}

export interface RateSnapshot {
  asOf: Date;
  rates: Record<string, number>;
}

export class ExchangeRateTable {
  private asOf: Date | null = null;

  constructor(private readonly store: RateStore, private readonly lock: LockStrategy) {}

  async convert(amountMinor: number, from: string, to: string): Promise<number> {
    using guard = await this.lock.acquireRead();
    const [fromRate, toRate] = await Promise.all([this.store.get(from), this.store.get(to)]);
    if (fromRate === undefined) throw new Error(`no rate for ${from}`);
    if (toRate === undefined) throw new Error(`no rate for ${to}`);
    return Math.round((amountMinor / fromRate) * toRate);
  }

  async replaceAll(snapshot: RateSnapshot): Promise<void> {
    using guard = await this.lock.acquireWrite();
    for (const [currency, rate] of Object.entries(snapshot.rates)) {
      await this.store.set(currency, rate);
    }
    this.asOf = snapshot.asOf;
  }

  get ratesAsOf(): Date | null {
    return this.asOf;
  }
}
```

Configuration happens where each program is assembled. The checkout service shares one table across all requests, so it needs real locking, and since conversions vastly outnumber refreshes, a read-write lock lets them run side by side:

```typescript
class LatentStore implements RateStore {
  private readonly rates = new Map<string, number>();
  private pause(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 5));
  }
  async get(currency: string): Promise<number | undefined> {
    await this.pause();
    return this.rates.get(currency);
  }
  async set(currency: string, rate: number): Promise<void> {
    await this.pause();
    this.rates.set(currency, rate);
  }
}

// Checkout service: shared by every request.
const checkoutRates = new ExchangeRateTable(new LatentStore(), new ReadWriteLock());
await checkoutRates.replaceAll({ asOf: new Date("2026-03-02T08:00:00Z"), rates: { USD: 1, EUR: 0.9, JPY: 150 } });

const refresh = checkoutRates.replaceAll({
  asOf: new Date("2026-03-02T08:05:00Z"),
  rates: { USD: 1, EUR: 0.8, JPY: 120 },
});
const quotes = await Promise.all([
  checkoutRates.convert(10_000, "EUR", "JPY"), // queued behind the refresh
  checkoutRates.convert(10_000, "EUR", "JPY"),
]);
await refresh;
console.log(quotes, await checkoutRates.convert(10_000, "EUR", "JPY"));
// [ 1500000, 1500000 ] 1500000: new rates only, never a mix such as 0.8 with 150

// Nightly reconciliation: one sequential loop owns its own table.
const nightlyRates = new ExchangeRateTable(new LatentStore(), new NullLock());
```

The refresh took the write guard first, so the two quotes issued while it is pending wait for it and are then served from the complete new snapshot. Had they arrived first, they would have run together on the old snapshot and the refresh would have waited for them. Either way each quote sees one consistent set of rates, and quotes never block each other. Swap `ReadWriteLock` for `NullLock` in the checkout service and nothing stops a quote that overlaps the refresh from combining the new euro rate with the old yen rate. That is the risk the pattern introduces: the null lock is correct only where the component is not shared, and configuring it into a shared component brings the original bug back.

Testing gets a strategy of its own. A recording lock wraps any other strategy and logs what the component acquires, so a test can assert, for example, that `replaceAll` takes a write guard and `convert` only ever takes read guards:

```typescript
export class RecordingLock implements LockStrategy {
  readonly name: string;
  readonly events: string[] = [];

  constructor(private readonly inner: LockStrategy) {
    this.name = `recording(${inner.name})`;
  }

  async acquireRead(): Promise<Disposable> {
    return this.record("read", await this.inner.acquireRead());
  }

  async acquireWrite(): Promise<Disposable> {
    return this.record("write", await this.inner.acquireWrite());
  }

  private record(mode: string, guard: Disposable): Disposable {
    this.events.push(`acquire ${mode}`);
    return guardFor(() => {
      this.events.push(`release ${mode}`);
      guard[Symbol.dispose]();
    });
  }
}
```

## When to use

- A reusable component, library, or data structure will be used both in shared, concurrent settings and in confined, single-owner settings.
- Different deployments of the same component face different contention patterns, such as read-mostly in one service and write-heavy in another.
- You are tempted to copy a class to create "thread-safe" and "unsafe" variants.
- You want to swap synchronization mechanisms (in-process mutex, cross-worker lock over shared memory, file lock) without touching functional logic.
- Tests need to observe or control locking, for example to assert lock discipline or to force a particular interleaving.

## When to not use

- The component has exactly one usage context and always will. Hard-code the right lock; a parameter nobody varies is [Speculative Generality](../speculative-generality/).
- Choosing the wrong strategy would be easy and dangerous, and the people configuring the component cannot reasonably know whether it is shared. A component that is always safe is better than a flexible one that is sometimes wrong.
- The component's correctness depends on a specific lock's semantics, such as reentrancy or condition variables. Then the "strategy" is not really interchangeable.
- Synchronization should not be in the component at all. Immutable data, [Copy-on-Write](../copy-on-write/), message passing, or confining state to one owner may remove locking entirely.
- When the locking must span several components, a lock parameter on each one does not give you atomicity across them; coordinate at a higher level.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One implementation of the functional logic for every concurrency context | Someone must choose the right strategy, and a wrong choice is a silent race |
| Pay for exactly the synchronization each deployment needs | An extra parameter and interface on every locked component |
| New lock types plug in without editing the component | All strategies must honor the same semantic contract, which is easy to violate |
| Lock discipline becomes testable through instrumented strategies | Run-time indirection; in JavaScript even a null lock adds an `await` per call |
| Encourages clear critical sections, written once against an interface | Strategies that are not truly interchangeable (reentrant versus not) cause deadlocks |

The central tension is between flexibility and safety. Making the lock a parameter means one component fits every context, but it also hands a correctness decision to whoever constructs the component. Default to a safe strategy (a mutex or read-write lock) and require an explicit, visibly named choice, such as `new NullLock()` in the composition root, to opt out. Make sure the component's documentation states which contract every strategy must meet.

## Implementation notes

- **Combine with Scoped Locking.** Strategies return guards, and components always hold them in `using` declarations, so release is correct regardless of strategy.
- **Combine with Thread-Safe Interface.** Lock only in public methods and call unlocked internal methods from there. Otherwise a non-reentrant strategy deadlocks the component on itself. See [Thread-Safe Interface](../thread-safe-interface/).
- **Compile-time versus run-time configuration.** C++ often passes the lock as a template parameter, a form of [policy-based design](https://en.wikipedia.org/wiki/Policy-based_design), so a null lock compiles away to nothing. TypeScript generics are erased, so the strategy is an object chosen at run time; the cost is small but not zero.
- **Keep the interface minimal.** Read and write acquisition cover most components. Add try-acquire or timeouts only when a component needs them, since every strategy must then implement them.
- **Name the null lock loudly.** Searching for `NullLock` should find every place where someone decided a component is unshared.
- **Avoid mixing strategies on one resource.** Two components guarding the same underlying store with different lock instances protect nothing. Share the strategy instance when they share state.
- **Beyond one process.** Worker threads can share a lock built on `SharedArrayBuffer` and `Atomics`, which slots in as another strategy. Locks across processes or machines are a different problem; see [Distributed Lock](../distributed-lock/).

## Known uses

- The ACE framework parameterizes many components, such as its message queues and memory allocators, by lock type, with `ACE_Null_Mutex` as the null strategy.
- The Booch Components, an early C++ class library, parameterized locking policies with templates; the pattern's original paper cites them.
- Andrei Alexandrescu's Loki library uses a threading model policy class (`SingleThreaded`, `ClassLevelLockable`, `ObjectLevelLockable`) for the same purpose.
- Java's `java.util.concurrent.locks.Lock` and `ReadWriteLock` interfaces let components accept any lock implementation, including `ReentrantReadWriteLock` and the lock views that `StampedLock` provides.

## Related patterns

- [Strategy](../strategy/): the general pattern; Strategized Locking applies it to synchronization, where every variant must preserve the component's behavior.
- [Scoped Locking](../scoped-locking/): the guard idiom that makes any strategy release correctly.
- [Thread-Safe Interface](../thread-safe-interface/): the companion pattern that prevents self-deadlock when the strategy is not reentrant.
- [Read-Write Lock](../read-write-lock/): one of the most useful concrete strategies for read-mostly components.
- [Null Object](../null-object/): the null lock is a Null Object that turns synchronization off without conditionals.
- [Monitor Object](../monitor-object/): a fixed, built-in form of synchronization, the opposite design choice.
- [Dependency Injection](../dependency-injection/): how the configurer supplies the chosen strategy to the component.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. The canonical catalog entry. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, "Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components", *C++ Report*, 1999. <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Andrei Alexandrescu, *Modern C++ Design: Generic Programming and Design Patterns Applied*, Addison-Wesley, 2001. Introduces policy-based design, including threading policies.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Strategy pattern this specializes.
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. Chapter 13 covers explicit and read-write locks.
- MDN Web Docs, "Atomics". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics>
- Wikipedia, "Readers-writer lock". <https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock>
