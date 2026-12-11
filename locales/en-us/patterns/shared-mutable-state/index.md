---
title: Shared Mutable State
slug: shared-mutable-state
category: anti-patterns
kind: anti-pattern
summary: Data that several concurrent threads, tasks, or requests can both read and change without a clear owner or coordination, which produces races, lost updates, and bugs that are hard to reproduce.
aliases:
  - Unsynchronized Shared State
  - Shared Global State
tags:
  - concurrency
  - state-management
  - thread-safety
  - immutability
related:
  - mutable-data
  - global-data
  - immutable-object
  - actor-model
  - monitor-object
  - copy-on-write
  - optimistic-concurrency-control
  - singleton
---

# Shared Mutable State

## Summary

Shared mutable state is data that more than one concurrent flow of control can reach and change: threads in a Java service, overlapping `async` functions in Node.js, requests handled by the same process, workers sharing memory. Each piece is reasonable on its own; the combination is the problem. When two flows read and write the same data without coordination, the result depends on timing, so you get lost updates, half-updated objects, and data from one user leaking into another user's request.

## Also known as

Unsynchronized Shared State, Shared Global State. The Rust community summarizes the rule it violates as "aliasing XOR mutability": a value may have many readers or one writer, never both at once. Brian Goetz and his coauthors state the same idea at the start of *Java Concurrency in Practice* (2006): when several threads access a mutable state variable without synchronization, the program is broken, and you fix it by not sharing the variable, by making it immutable, or by synchronizing every access.

This entry is about the concurrency hazard. The neighboring code smells [Mutable Data](../mutable-data/) and [Global Data](../global-data/) from Fowler's *Refactoring* describe the same ingredients in single-threaded code, where the cost is mainly comprehension: you cannot tell who changed a value. Shared mutable state is what those smells become once two things run at the same time.

## Symptoms

- **Heisenbugs.** Failures that vanish when you add logging or attach a debugger, because those change the timing. The term is a pun on the Heisenberg uncertainty principle; see [Heisenbug](https://en.wikipedia.org/wiki/Heisenbug).
- **Lost updates and impossible totals.** Inventory goes negative, counters undercount, two customers get the same seat, a balance is off by exactly one transaction.
- **Data from the wrong user.** A response contains another tenant's name or another request's ID, usually under load.
- **Problems only under load or in production.** Everything works in a single-user local run and breaks with 50 concurrent requests.
- **Flaky tests around concurrency.** Tests that pass alone and fail in parallel, or fail once in a hundred runs. See [Flaky Test](../flaky-test/).
- **Defensive locks everywhere.** Code sprinkled with `synchronized` or mutex calls that nobody can justify, plus the deadlocks and contention they cause.
- **Module-level `let` variables or mutable singletons** that hold per-request data such as "current user", "current tenant", or "current transaction".

## Causes

- **Treating concurrency as an afterthought.** Code written for one caller at a time is later run by a thread pool, an async web framework, or a serverless runtime that reuses instances.
- **Convenience of globals.** A module-level map or a [Singleton](../singleton/) is the easiest place to cache data or stash "the current request", and it works perfectly in a demo.
- **Misunderstanding the runtime.** "JavaScript is single-threaded, so there are no races" is half true. JavaScript has no data races on ordinary objects, but every `await` is a point where other tasks run, so a check-then-act sequence that spans an `await` is a [race condition](https://en.wikipedia.org/wiki/Race_condition).
- **Aliasing.** Returning an internal array or map from a method hands out a mutable reference. Fowler's bliki calls the single-threaded version an aliasing bug; with concurrency it becomes a race.
- **Check-then-act and read-modify-write.** "If stock is enough, decrement it" and `count = count + 1` are two or three steps that must happen as one. Without [atomicity](https://en.wikipedia.org/wiki/Linearizability), another flow can slip in between. This is the same shape as the [time-of-check to time-of-use](https://en.wikipedia.org/wiki/Time_of_check_to_time_of_use) security bug.
- **Scaling out without rethinking state.** An in-memory cache that was the source of truth on one server is wrong the moment a second instance starts.

## Consequences

- **Corrupted data.** Lost updates and inconsistent invariants reach the database and the ledger, where they are expensive to find and repair.
- **Security and privacy incidents.** Per-request data in shared variables leaks between users.
- **Unreproducible defects.** The bug depends on a specific interleaving, so it shows up in production at peak traffic and never on a developer's machine. Debugging costs are very high.
- **Fear of change.** People are afraid to touch code they cannot reason about, so it calcifies.
- **Lock-related failures.** Fixing races piecemeal with locks introduces deadlocks, priority inversion, and throughput collapse under contention.
- **Blocked scaling.** You cannot run more instances or more threads safely, so performance work stalls.

## Example

A ticketing service sells general-admission tickets. A middleware sets the current customer, and the reservation code checks stock, places a payment hold, then decrements stock.

```typescript
// tickets.ts
export interface PaymentHolds { hold(customerId: string, cents: number): Promise<string> }
export interface Reservation { holdId: string; customerId: string; sku: string; quantity: number }

const PRICE_CENTS = 5_000;
export const stock = new Map<string, number>([["GA-2030-06-01", 2]]);
export const reservations: Reservation[] = [];
let currentCustomerId = "anonymous";

// Called by request middleware before the handler runs.
export function setCurrentCustomer(id: string): void { currentCustomerId = id; }

export async function reserve(sku: string, quantity: number, payments: PaymentHolds): Promise<Reservation> {
  const available = stock.get(sku) ?? 0;
  if (available < quantity) throw new Error(`Sold out: ${sku}`);

  const holdId = await payments.hold(currentCustomerId, quantity * PRICE_CENTS); // other requests run here

  stock.set(sku, available - quantity);
  const reservation = { holdId, customerId: currentCustomerId, sku, quantity };
  reservations.push(reservation);
  return reservation;
}

export function allReservations(): Reservation[] { return reservations; } // hands out the live array
```

Two requests arrive close together:

```typescript
import { allReservations, reserve, setCurrentCustomer, stock, type PaymentHolds } from "./tickets.js";

const payments: PaymentHolds = {
  async hold(customerId, cents) {
    await new Promise((r) => setTimeout(r, 20)); // network latency
    return `hold-${customerId}-${cents}`;
  },
};

setCurrentCustomer("alice");
const forAlice = reserve("GA-2030-06-01", 2, payments);
setCurrentCustomer("bob");
const forBob = reserve("GA-2030-06-01", 2, payments);

console.log(await Promise.all([forAlice, forBob]));
// [ { holdId: 'hold-alice-10000', customerId: 'bob', ... },
//   { holdId: 'hold-bob-10000',   customerId: 'bob', ... } ]
console.log(stock.get("GA-2030-06-01")); // 0, after selling 4 tickets out of 2

allReservations().length = 0; // any caller can wipe the live list
```

Three distinct bugs come from one cause:

1. **Lost update (oversell).** Both requests read `available = 2` before either reaches `stock.set`, so both succeed and both write 0. Four tickets are sold for a venue section with two.
2. **Context leak.** `currentCustomerId` is read again after the `await`, by which time Bob's middleware has overwritten it. Alice's paid reservation is recorded under Bob's name.
3. **Aliasing.** `allReservations` returns the internal array, so a reporting endpoint that sorts or clears its result changes the service's own data.

No threads are involved. The same code in Java or Go, with real threads, would add torn reads and memory-visibility problems on top.

## Refactored solution

Goetz's three fixes are the menu: do not share, share only immutable data, or coordinate every access. In practice you combine them. Give each piece of mutable state one owner, make everything that crosses a boundary immutable, and make each check-and-update a single atomic step.

```typescript
// tickets.ts
export interface PaymentHolds { hold(customerId: string, cents: number): Promise<string> }
export interface Reservation {
  readonly holdId: string;
  readonly customerId: string;
  readonly sku: string;
  readonly quantity: number;
}
export interface RequestContext { readonly customerId: string }

const PRICE_CENTS = 5_000;

// Owns the counts. Every method is synchronous, so in JavaScript's event loop
// each call runs to completion with no other task interleaving.
export class Inventory {
  readonly #onHand: Map<string, number>;
  constructor(initial: Iterable<readonly [string, number]>) { this.#onHand = new Map(initial); }

  tryTake(sku: string, quantity: number): boolean {
    const available = this.#onHand.get(sku) ?? 0;
    if (available < quantity) return false;
    this.#onHand.set(sku, available - quantity);
    return true;
  }

  giveBack(sku: string, quantity: number): void {
    this.#onHand.set(sku, (this.#onHand.get(sku) ?? 0) + quantity);
  }

  snapshot(): ReadonlyMap<string, number> { return new Map(this.#onHand); }
}

export class TicketDesk {
  readonly #reservations: Reservation[] = [];
  constructor(private readonly inventory: Inventory, private readonly payments: PaymentHolds) {}

  // Context is a parameter, not a global, so it cannot change under us.
  async reserve(ctx: RequestContext, sku: string, quantity: number): Promise<Reservation> {
    if (!this.inventory.tryTake(sku, quantity)) throw new Error(`Sold out: ${sku}`);
    try {
      const holdId = await this.payments.hold(ctx.customerId, quantity * PRICE_CENTS);
      const reservation: Reservation = Object.freeze({ holdId, customerId: ctx.customerId, sku, quantity });
      this.#reservations.push(reservation);
      return reservation;
    } catch (err) {
      this.inventory.giveBack(sku, quantity); // compensate if the hold fails
      throw err;
    }
  }

  reservations(): readonly Reservation[] { return [...this.#reservations]; }
}
```

```typescript
import { Inventory, TicketDesk, type PaymentHolds } from "./tickets.js";

const payments: PaymentHolds = {
  async hold(customerId, cents) {
    await new Promise((r) => setTimeout(r, 20));
    return `hold-${customerId}-${cents}`;
  },
};

const desk = new TicketDesk(new Inventory([["GA-2030-06-01", 2]]), payments);
const results = await Promise.allSettled([
  desk.reserve({ customerId: "alice" }, "GA-2030-06-01", 2),
  desk.reserve({ customerId: "bob" }, "GA-2030-06-01", 2),
]);
console.log(results.map((r) => (r.status === "fulfilled" ? r.value.customerId : String(r.reason))));
// [ 'alice', 'Error: Sold out: GA-2030-06-01' ]
console.log(desk.reservations().length); // 1, and callers get a copy
```

What changed:

- **One owner, atomic operations.** `Inventory` is the only code that touches the counts, and `tryTake` checks and decrements in one synchronous step. The `await` now sits after the stock is already taken, with a compensating `giveBack` if payment fails. In a threaded language, the same class would guard its methods with a lock, which is the [Monitor Object](../monitor-object/) pattern.
- **No ambient context.** The customer travels as a parameter. When threading a parameter through many layers is impractical, use a per-task mechanism such as Node's `AsyncLocalStorage` or thread-local storage, never a module variable.
- **Immutable values at the boundary.** Reservations are frozen [Immutable Objects](../immutable-object/), and collections are returned as copies. Callers can read freely without coordination. For read-heavy collections, [Copy-on-Write](../copy-on-write/) gives the same guarantee without copying on every read.

This fixes the race inside one process. Once you run two instances, in-memory stock is wrong no matter how carefully you guard it, because each instance has its own copy. Move the shared state to the system built to coordinate it, and make the update conditional:

```typescript
interface Sql { query(text: string, params: unknown[]): Promise<{ rowCount: number | null }> }

export async function tryTakeInDb(db: Sql, sku: string, quantity: number): Promise<boolean> {
  const result = await db.query(
    "UPDATE ticket_stock SET on_hand = on_hand - $1 WHERE sku = $2 AND on_hand >= $1",
    [quantity, sku],
  );
  return result.rowCount === 1;
}
```

The database performs the check and the decrement as one atomic statement. For updates that need a read first, use version columns and [Optimistic Concurrency Control](../optimistic-concurrency-control/). For state with complex invariants and many writers, consider the [Actor Model](../actor-model/): one actor owns the state and processes messages one at a time, so the state is never shared at all, only the messages.

## When to use

Shared mutable state is sometimes the right tool, as long as it is deliberate, owned, and coordinated:

- **Performance-critical data structures.** Concurrent queues, caches, and counters inside runtimes and databases share memory on purpose, built by specialists with atomics and careful memory-ordering reasoning (Java's `java.util.concurrent` is the canonical example). Use these libraries rather than rolling your own.
- **Parallel numeric work.** Workers that split a large buffer into disjoint regions (for example `SharedArrayBuffer` with `Atomics` in JavaScript) avoid copying gigabytes of data. Each region still has exactly one writer at a time.
- **Process-wide, read-mostly configuration and caches** that are written once at startup, or replaced wholesale with an atomic reference swap, so readers always see a complete version.
- **Single-threaded tools and scripts** where nothing runs concurrently. Then you have, at most, the milder [Mutable Data](../mutable-data/) and [Global Data](../global-data/) smells.

## When to not use

- **For per-request or per-user data.** Current user, tenant, locale, and transaction belong in parameters or task-local context, never in module variables or singletons.
- **When a check and an update span an `await` or a lock release.** Make the pair atomic or compensate for failure.
- **When the data must be correct across instances.** In-memory state in a horizontally scaled service is a cache at best; keep the source of truth in a store with transactions or conditional updates.
- **When you return internal collections or objects.** Return copies or immutable views.
- **When you cannot name the owner.** If nobody can say which component is allowed to change the data, the design needs an owner before it needs a lock.

## Related patterns

- [Mutable Data](../mutable-data/): the code smell of data changed from many places; shared mutable state adds concurrency to it.
- [Global Data](../global-data/): the smell of data reachable from anywhere, a common carrier for shared mutable state.
- [Immutable Object](../immutable-object/): state that cannot change can be shared without coordination.
- [Actor Model](../actor-model/): avoids sharing by giving each piece of state one owner that processes messages sequentially.
- [Monitor Object](../monitor-object/): coordinates access by guarding an object's methods with a lock.
- [Copy-on-Write](../copy-on-write/): lets many readers share a value while writers work on private copies.
- [Optimistic Concurrency Control](../optimistic-concurrency-control/): detects conflicting updates to shared data at commit time.
- [Singleton](../singleton/): a frequent home for accidental shared mutable state.

## References and further reading

- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. Thread safety, atomicity, visibility, and the three ways to fix unsafe sharing. <https://jcip.net/>
- Maurice Herlihy and Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008. The theory of linearizability and concurrent data structures.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. The Mutable Data and Global Data smells. <https://refactoring.com/>
- Martin Fowler, "Aliasing Bug", martinfowler.com. <https://martinfowler.com/bliki/AliasingBug.html>
- Ben Moseley and Peter Marks, "Out of the Tar Pit", 2006. Argues that mutable state is the main source of accidental complexity.
- Steve Klabnik and Carol Nichols, *The Rust Programming Language*, chapter "Fearless Concurrency". How ownership rules prevent data races at compile time. <https://doc.rust-lang.org/book/ch16-00-concurrency.html>
- Node.js documentation, "Asynchronous context tracking" (`AsyncLocalStorage`). <https://nodejs.org/api/async_context.html>
- MDN Web Docs, "SharedArrayBuffer". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer>
- Wikipedia, "Thread safety". <https://en.wikipedia.org/wiki/Thread_safety>
