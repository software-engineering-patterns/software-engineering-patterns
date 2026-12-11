---
title: Software Transactional Memory
slug: software-transactional-memory
category: concurrency
kind: pattern
summary: Group reads and writes of shared memory into transactions that commit atomically or retry, instead of protecting the memory with locks.
aliases:
  - STM
  - Transactional memory
tags:
  - concurrency
  - transactions
  - lock-free
  - composability
related:
  - optimistic-concurrency-control
  - monitor-object
  - read-write-lock
  - actor-model
  - copy-on-write
  - unit-of-work
  - communicating-sequential-processes
---

# Software Transactional Memory

## Summary

Software transactional memory (STM) brings database-style transactions to ordinary in-memory variables. You wrap a block of code in `atomically`, read and write special transactional variables inside it, and the runtime makes the whole block appear to happen at a single instant. If another transaction changed something you read, yours is rolled back and rerun, so you never write a lock and small atomic operations compose into bigger ones.

## Also known as

STM. Transactional memory (TM) is the umbrella term that also covers hardware implementations such as Intel's Transactional Synchronization Extensions (TSX).

## Intent

Let programmers declare which operations must be atomic, and leave it to the runtime to run them concurrently, detect conflicts, and retry, so that correct concurrent code composes the way sequential code does.

## Problem

A ticketing service tracks seats per event and a prepaid wallet per customer. Buying tickets must debit the wallet and take the seats together: never one without the other. A refund does the reverse, and a transfer moves seats between two events when a show is rescheduled.

With locks, each of those operations needs to acquire several locks. If `buy` locks the wallet then the event, and `reschedule` locks the event then the wallet, two concurrent calls can [deadlock](https://en.wikipedia.org/wiki/Deadlock). You fix that with a global lock order, which every developer must remember forever. Worse, locks do not compose: you have a correct, thread-safe `debit` and a correct, thread-safe `takeSeats`, but calling one after the other is not atomic, and there is no way to combine them without opening both up and rewriting their locking.

The same issue exists in single-threaded asynchronous code. A purchase that reads the wallet, `await`s a fee quote, and then writes the new balance can interleave with another purchase at the `await`, and one debit is lost.

## Context and forces

- **Atomicity across several variables.** Business invariants span more than one piece of state.
- **Locks do not compose.** Two correct lock-based operations combined are not automatically correct, and lock ordering is a global, unenforced convention.
- **Coarse locks kill concurrency.** One big lock is safe and serializes everything.
- **Conflicts are usually rare.** Most concurrent operations touch different data.
- **Waiting for a condition is common.** "Block until seats are available" is hard to express correctly with locks and condition variables.
- **Side effects cannot be undone.** Anything that leaves memory (I/O, network calls) cannot be rolled back by the runtime.

## Solution

Replace shared mutable variables with transactional variables (TVars, or refs) and allow them to be touched only inside a transaction.

1. A transaction records each variable it reads, along with the version it saw, in a **read set**, and buffers each write in a **write set** without touching shared memory.
2. At commit, the runtime **validates**: every variable in the read set must still have the version the transaction saw. If so, it publishes the write set atomically and bumps the versions. If not, it discards the write set and reruns the transaction from the start.
3. A transaction can call **retry** to say "the state is not right for me yet". The runtime abandons it and reruns it only after one of the variables it read has changed, which replaces condition variables.

The participants are:

- **Transactional variable**: holds a value and a version number.
- **Transaction**: the read set, write set, and the snapshot version it started from.
- **Atomic block**: the code that runs as a transaction and may be rerun many times.
- **Runtime**: performs validation, commit, conflict handling, and wake-ups for retry.

This is [Optimistic Concurrency Control](../optimistic-concurrency-control/) applied to memory, with language support. What STM adds is composition: any function that takes a transaction can be called from any other, and the combined work commits as one. Tim Harris, Simon Marlow, Simon Peyton Jones, and Maurice Herlihy showed in 2005 how `retry` and `orElse` make even blocking operations composable.

## Structure

```mermaid
flowchart TD
    Start([atomically]) --> Run[run block: reads logged, writes buffered]
    Run --> Retry{called retry?}
    Retry -- yes --> Wait[wait until a variable in the read set changes]
    Wait --> Start
    Retry -- no --> Validate{read set unchanged?}
    Validate -- no --> Start
    Validate -- yes --> Commit[publish write set, bump versions, wake waiters]
    Commit --> Done([return result])
```

Each attempt runs the block against a consistent snapshot, logging reads and buffering writes. If the block asks to retry, the runtime parks it until something it read changes. Otherwise the runtime validates the read set. A conflict sends the transaction back to the start with a fresh snapshot; a clean read set lets the buffered writes become visible all at once.

## Example

This compact STM uses a global version clock, in the spirit of the Transactional Locking II (TL2) algorithm. In JavaScript the commit step runs synchronously, so it is atomic on the event loop without any locks. The interesting conflicts come from transactions that span `await` points.

```typescript
let globalClock = 0;

export class TVar<T> {
  version = 0;
  readonly waiters = new Set<() => void>();
  constructor(public value: T) {} // touch only through a Transaction
}

class ConflictSignal extends Error {}
class RetrySignal extends Error {}

export class Transaction {
  private readonly readVersion = globalClock;
  private readonly reads = new Map<TVar<unknown>, number>();
  private readonly writes = new Map<TVar<unknown>, unknown>();

  read<T>(tvar: TVar<T>): T {
    if (this.writes.has(tvar)) return this.writes.get(tvar) as T;
    // Changed since we started: reading it would mix two snapshots.
    if (tvar.version > this.readVersion) throw new ConflictSignal();
    this.reads.set(tvar, tvar.version);
    return tvar.value;
  }

  write<T>(tvar: TVar<T>, value: T): void {
    this.writes.set(tvar, value);
  }

  modify<T>(tvar: TVar<T>, change: (current: T) => T): void {
    this.write(tvar, change(this.read(tvar)));
  }

  retry(): never {
    throw new RetrySignal();
  }

  commit(): boolean {
    for (const [tvar, seen] of this.reads) if (tvar.version !== seen) return false;
    if (this.writes.size === 0) return true;
    const writeVersion = ++globalClock;
    const toWake = new Set<() => void>();
    for (const [tvar, value] of this.writes) {
      tvar.value = value;
      tvar.version = writeVersion;
      tvar.waiters.forEach((w) => toWake.add(w));
    }
    toWake.forEach((wake) => wake());
    return true;
  }

  waitForChange(signal?: AbortSignal): Promise<void> {
    if (this.reads.size === 0) throw new Error("retry() without reads would wait forever");
    return new Promise((resolve, reject) => {
      const vars = [...this.reads.keys()];
      const cleanup = () => {
        vars.forEach((v) => v.waiters.delete(wake));
        signal?.removeEventListener("abort", onAbort);
      };
      const wake = () => { cleanup(); resolve(); };
      const onAbort = () => { cleanup(); reject(signal?.reason); };
      if ([...this.reads].some(([v, seen]) => v.version !== seen)) return resolve();
      vars.forEach((v) => v.waiters.add(wake));
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
}

export async function atomically<T>(
  block: (tx: Transaction) => T | Promise<T>,
  options: { maxConflicts?: number; signal?: AbortSignal } = {},
): Promise<T> {
  const maxConflicts = options.maxConflicts ?? 100;
  for (let conflicts = 0; conflicts < maxConflicts; ) {
    options.signal?.throwIfAborted();
    const tx = new Transaction();
    try {
      const result = await block(tx);
      if (tx.commit()) return result;
      conflicts++;
    } catch (error) {
      if (error instanceof ConflictSignal) conflicts++;
      else if (error instanceof RetrySignal) await tx.waitForChange(options.signal);
      else throw error; // business error: abort, nothing was written
    }
  }
  throw new Error(`transaction gave up after ${maxConflicts} conflicts`);
}
```

Small operations take a transaction and compose freely. `buyTickets` is atomic because both helpers run inside the same transaction, and neither helper knows or cares.

```typescript
class InsufficientFundsError extends Error {}
class SoldOutError extends Error {}

function debit(tx: Transaction, wallet: TVar<number>, cents: number): void {
  const balance = tx.read(wallet);
  if (balance < cents) throw new InsufficientFundsError(`balance ${balance} < ${cents}`);
  tx.write(wallet, balance - cents);
}

function takeSeats(tx: Transaction, seats: TVar<number>, count: number): void {
  const available = tx.read(seats);
  if (available < count) throw new SoldOutError(`only ${available} seats left`);
  tx.write(seats, available - count);
}

const wallets = new Map([["cus_77", new TVar(20_000)], ["cus_91", new TVar(9_000)]]);
const concertSeats = new TVar(2);
const priceCents = 4_500;

async function buyTickets(customerId: string, count: number): Promise<number> {
  const wallet = wallets.get(customerId);
  if (!wallet) throw new Error(`unknown customer ${customerId}`);
  return atomically(async (tx) => {
    takeSeats(tx, concertSeats, count);
    const feeCents = await quoteServiceFee(count); // must be a pure, repeatable read
    const total = count * priceCents + feeCents;
    debit(tx, wallet, total);
    return total;
  });
}

// Waits (without polling) until a refund or a new release frees seats.
function waitForSeats(tx: Transaction, minimum: number): void {
  if (tx.read(concertSeats) < minimum) tx.retry();
}

const results = await Promise.allSettled([buyTickets("cus_77", 2), buyTickets("cus_91", 2)]);
// One purchase commits; the other reruns, sees 0 seats, and rejects with SoldOutError.

declare function quoteServiceFee(ticketCount: number): Promise<number>;
```

Both purchases read `concertSeats` at version 0 and then pause at the fee quote. The first to resume commits and bumps the version. The second fails validation, reruns against the new snapshot, and throws `SoldOutError`, leaving the wallet untouched. A waitlist worker could call `atomically((tx) => { waitForSeats(tx, 2); takeSeats(tx, concertSeats, 2); })` and sleep until seats appear.

## When to use

- Several shared variables must change together, and the combinations of operations are open-ended.
- Contention is low to moderate: many transactions run concurrently, but they rarely touch the same variables.
- You need composable blocking, such as "take from this queue, or else from that one", which is awkward with locks and condition variables.
- Your language or runtime has mature STM support, such as Haskell, Clojure, or Scala libraries.
- Correctness and maintainability matter more than squeezing out the last nanosecond.

## When to not use

- Transactions must perform I/O, send messages, or call external services with side effects. Those cannot be rolled back, and a rerun would repeat them.
- A few variables are extremely hot. Constant conflicts cause repeated reruns, wasted work, and possible [starvation](https://en.wikipedia.org/wiki/Starvation_(computer_science)) of long transactions; a lock or a single owner, as in the [Actor Model](../actor-model/), works better.
- The state is owned by one thread or one actor anyway. Message passing avoids sharing altogether.
- Your runtime has no STM and you would be rolling your own for production. The subtleties (opacity, memory reclamation, fairness) are substantial.
- The data lives in a database. Use the database's transactions or [Optimistic Concurrency Control](../optimistic-concurrency-control/) on rows, not an in-memory layer that can disagree with it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No deadlocks from lock ordering | Wasted work when transactions conflict and rerun |
| Atomic operations compose into larger atomic operations | No I/O or irreversible side effects inside transactions |
| `retry` gives blocking without condition variables | Bookkeeping overhead on every read and write |
| Readers and writers of disjoint data run fully in parallel | Long transactions can starve under contention |
| Code states what must be atomic, not how to lock it | Performance is harder to predict than with locks |

The central tension is between composability and predictability. Locks give you precise control over cost and ordering, and fall apart when you try to combine them. STM gives you composition and freedom from deadlock, and in exchange you accept reruns whose cost depends on contention you cannot see in the code. STM shines in languages that can enforce the "no side effects inside a transaction" rule, which is why Haskell's type system, where `STM` actions cannot perform `IO`, made it so successful there.

## Implementation notes

- **Keep transactions short and pure.** Do the I/O before or after. If you must read external data inside, as the fee quote does, make it idempotent and accept that it may run several times.
- **Guarantee consistent snapshots.** A transaction that sees half of another's writes can loop forever or divide by zero before validation catches it. A global version clock, as in the example, provides this property, called opacity.
- **Store immutable values.** A `TVar` holding a mutable object can be changed without the runtime noticing. Combine with [Copy-on-Write](../copy-on-write/) or immutable data.
- **Bound reruns and add backoff.** Under contention, back off between attempts and surface a clear error after too many conflicts.
- **Mind the hybrid.** Mixing STM-protected state with lock-protected or unprotected state reintroduces the races you removed.
- **Test with forced conflicts.** Insert `await` points or random delays between reads and commit to make reruns happen in tests.

## Known uses

- Glasgow Haskell Compiler (GHC) ships STM in the `stm` package, with `TVar`, `retry`, and `orElse`.
- Clojure's refs and `dosync` implement multiversion STM for coordinated changes to several references.
- ZIO and Cats Effect provide STM libraries for Scala.
- Intel TSX and IBM POWER processors implemented hardware transactional memory, and some runtimes used it to elide locks.
- Researchers ported STM to C++, Java, and .NET; Microsoft's experimental STM.NET was discontinued, which is itself a useful data point on the difficulty in impure languages.

## Related patterns

- [Optimistic Concurrency Control](../optimistic-concurrency-control/): the general read, validate, write scheme that STM applies to memory variables.
- [Monitor Object](../monitor-object/): the lock-based alternative that protects one object at a time and does not compose across objects.
- [Read-Write Lock](../read-write-lock/): improves read concurrency for one resource, but still requires lock ordering across several.
- [Actor Model](../actor-model/): avoids shared memory entirely by giving each piece of state one owner.
- [Communicating Sequential Processes](../communicating-sequential-processes/): coordinates through channels rather than shared variables.
- [Copy-on-Write](../copy-on-write/): keeps values stored in transactional variables safely immutable.
- [Unit of Work](../unit-of-work/): the enterprise counterpart that buffers changes to domain objects and commits them together to a database.

## References and further reading

- Nir Shavit and Dan Touitou, "Software Transactional Memory", *Proceedings of the 14th ACM Symposium on Principles of Distributed Computing (PODC)*, 1995. <https://doi.org/10.1145/224964.224987>
- Tim Harris, Simon Marlow, Simon Peyton Jones, and Maurice Herlihy, "Composable Memory Transactions", *Proceedings of the 10th ACM SIGPLAN Symposium on Principles and Practice of Parallel Programming (PPoPP)*, 2005. <https://doi.org/10.1145/1065944.1065952>
- Maurice Herlihy and J. Eliot B. Moss, "Transactional Memory: Architectural Support for Lock-Free Data Structures", *Proceedings of the 20th Annual International Symposium on Computer Architecture (ISCA)*, 1993. <https://doi.org/10.1145/165123.165164>
- Dave Dice, Ori Shalev, and Nir Shavit, "Transactional Locking II", *Distributed Computing (DISC 2006)*, Lecture Notes in Computer Science 4167, Springer, 2006.
- Simon Peyton Jones, "Beautiful Concurrency", in Andy Oram and Greg Wilson (editors), *Beautiful Code*, O'Reilly, 2007.
- Maurice Herlihy and Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008. Includes a chapter on transactional memory.
- Calin Cascaval and colleagues, "Software Transactional Memory: Why Is It Only a Research Toy?", *ACM Queue*, 2008.
- Haskell `stm` package documentation. <https://hackage.haskell.org/package/stm>
- Clojure documentation, "Refs and Transactions". <https://clojure.org/reference/refs>
- Wikipedia, "Software transactional memory". <https://en.wikipedia.org/wiki/Software_transactional_memory>
