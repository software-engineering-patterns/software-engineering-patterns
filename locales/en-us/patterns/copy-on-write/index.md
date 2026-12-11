---
title: Copy-on-Write
slug: copy-on-write
category: concurrency
kind: pattern
summary: Let many readers share one copy of some data, and make a private copy only at the moment someone needs to change it.
aliases:
  - COW
  - Implicit sharing
  - Lazy copy
tags:
  - concurrency
  - immutability
  - performance
  - memory
related:
  - immutable-object
  - read-write-lock
  - optimistic-concurrency-control
  - software-transactional-memory
  - prototype
  - flyweight
  - lazy-initialization
---

# Copy-on-Write

## Summary

Copy-on-write (COW) lets several owners share one copy of some data for as long as they only read it. The first owner that wants to change the data gets its own private copy, changes that, and leaves everyone else looking at the original. Copies cost nothing until a write happens, and readers never see a half-finished change.

## Also known as

COW, implicit sharing (the Qt name), lazy copy. When the copy is made by a writer and then published by swapping a single reference, the technique is often called "copy-on-write publication" or "read-copy-update", although Read-Copy-Update (RCU) in the Linux kernel is a more specialized relative with its own rules for reclaiming old versions.

## Intent

Make copying cheap by deferring it until it is needed, and make reading safe without locks by guaranteeing that data a reader holds is never modified in place.

## Problem

Picture an order service that keeps a list of listeners for "order placed" events: a fraud checker, an email sender, an analytics recorder. Dispatching an event walks the list and awaits each listener in turn. Meanwhile, a feature-flag change can subscribe a new listener, and a listener that fails three times unsubscribes itself.

With a plain mutable array, those two activities collide. The dispatcher is halfway through `for (const listener of listeners)` when an `await` yields control, a different request calls `unsubscribe`, and the array shifts under the loop. One listener is skipped, or another runs twice. In a multithreaded language the same code can throw a `ConcurrentModificationException` or corrupt memory. Wrapping every access in a lock fixes correctness, but now every dispatch, which happens thousands of times per second, pays for coordination that is only needed when the list changes, which happens a few times a day.

A second, related problem shows up in value types. A shopping cart service clones a cart so a customer can try a "what if I add this coupon" preview. Most previews are thrown away unchanged. Deep-copying a 200-line cart for every preview wastes memory and time on copies nobody writes to.

Both problems share a shape: reads are frequent, writes are rare, and the cost you want to avoid is paying for writes on every read.

## Context and forces

- **Reads vastly outnumber writes.** Listener lists, routing tables, configuration, and feature flags are read on every request and changed rarely.
- **Readers want a stable view.** A reader iterating over data, possibly across `await` points or thread switches, should see one consistent version from start to finish.
- **Locks on the read path are expensive.** They add latency, contention, and the risk of [deadlock](https://en.wikipedia.org/wiki/Deadlock).
- **Copies are expensive when they are large or frequent.** Copying on every clone wastes work if most clones are never modified.
- **Memory is finite.** Several live versions of the same data can coexist while old readers finish.
- **Writers must not lose each other's changes.** Two writers copying the same original and publishing independently can overwrite each other.

## Solution

Separate the identity of a piece of data from its storage, and never mutate storage that anyone else might be looking at.

There are two common forms.

**Lazy copy on shared storage.** A clone shares the original's storage and bumps a share count. Every mutating operation first asks "am I the only owner of this storage?" If yes, it mutates in place. If not, it copies the storage, drops its share of the old one, and mutates the fresh copy. This is how [`fork()`](https://en.wikipedia.org/wiki/Fork_(system_call)) shares memory pages between parent and child processes, how Swift arrays and Qt containers behave, and how Rust's `Cow` type works.

**Copy and publish.** Readers grab a reference to the current version and use it for as long as they like. A writer copies the current version, modifies the copy, and atomically replaces the reference. Readers already holding the old version keep it; new readers see the new one. Java's `CopyOnWriteArrayList` works this way.

The participants are:

- **Storage**: the actual bytes, array, or tree. Once shared, it is treated as read-only.
- **Handle**: what clients hold. It points at storage and knows whether it owns it exclusively.
- **Share tracking**: a reference count, an ownership flag, or the garbage collector, depending on the form.
- **Publication point**: in the copy-and-publish form, the single reference that writers swap and readers load.

Copy-on-write is closely related to the [Immutable Object](../immutable-object/) pattern. An immutable object never changes; a copy-on-write handle looks mutable to its owner while the storage underneath behaves as immutable whenever it is shared.

## Structure

```mermaid
sequenceDiagram
    participant A as Handle A
    participant B as Handle B
    participant S1 as Storage v1
    participant S2 as Storage v2
    A->>S1: owns (refs = 1)
    B->>S1: clone shares storage (refs = 2)
    A->>S1: read (no copy)
    B->>S1: write requested, refs > 1
    B->>S2: copy v1 into v2, mutate v2
    B-->>S1: release share (refs = 1)
    A->>S1: write in place (sole owner)
```

Handle A starts as the only owner of version 1. Cloning creates Handle B, which points at the same storage, so the clone costs one counter increment. Reads through either handle touch the shared storage directly. When B wants to write, it sees that someone else shares the storage, so it copies, releases its share, and writes to its private copy. A is now the sole owner again, so its next write happens in place with no copy at all.

## Example

The first example is the listener registry from the problem, using copy-and-publish. In JavaScript, a "write" and a "read" never run at literally the same instant, but an `await` in the middle of iteration creates exactly the interleaving that breaks naive code.

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  totalCents: number;
}

type Listener = (event: OrderPlaced) => Promise<void>;

export class OrderEventBus {
  // Every published version is frozen and never mutated again.
  private listeners: readonly Listener[] = Object.freeze([]);

  subscribe(listener: Listener): () => void {
    this.listeners = Object.freeze([...this.listeners, listener]);
    return () => this.unsubscribe(listener);
  }

  unsubscribe(listener: Listener): void {
    const next = this.listeners.filter((l) => l !== listener);
    if (next.length !== this.listeners.length) this.listeners = Object.freeze(next);
  }

  async publish(event: OrderPlaced): Promise<void> {
    const snapshot = this.listeners; // one stable version for this dispatch
    for (const listener of snapshot) {
      try {
        await listener(event);
      } catch (error) {
        console.error("order listener failed", { orderId: event.orderId, error });
      }
    }
  }
}

const bus = new OrderEventBus();
let fraudFailures = 0;

const stopFraudCheck = bus.subscribe(async (event) => {
  const ok = await checkFraud(event);
  if (!ok && ++fraudFailures >= 3) stopFraudCheck(); // safe during dispatch
});
bus.subscribe(async (event) => sendConfirmationEmail(event.customerId, event.orderId));

await bus.publish({ orderId: "ord_1042", customerId: "cus_77", totalCents: 12_950 });

declare function checkFraud(event: OrderPlaced): Promise<boolean>;
declare function sendConfirmationEmail(customerId: string, orderId: string): Promise<void>;
```

The second example is the lazy form: a cart line collection whose clones are free until changed. JavaScript has a garbage collector rather than deterministic destructors, so the share count only goes down when a sharer copies away. That is good enough: at worst, one extra copy happens after a clone is discarded unchanged.

```typescript
class SharedStorage<T> {
  refs = 1;
  constructor(public readonly items: T[]) {}
}

export class CowList<T> implements Iterable<T> {
  private constructor(private storage: SharedStorage<T>) {}

  static from<T>(items: Iterable<T>): CowList<T> {
    return new CowList(new SharedStorage([...items]));
  }

  clone(): CowList<T> {
    this.storage.refs++;
    return new CowList(this.storage); // O(1): no items copied
  }

  get length(): number {
    return this.storage.items.length;
  }

  at(index: number): T | undefined {
    return this.storage.items.at(index);
  }

  [Symbol.iterator](): Iterator<T> {
    return this.storage.items[Symbol.iterator]();
  }

  push(item: T): void {
    this.writable().push(item);
  }

  update(index: number, change: (item: T) => T): void {
    const items = this.writable();
    if (index < 0 || index >= items.length) throw new RangeError(`no line at ${index}`);
    items[index] = change(items[index]!);
  }

  private writable(): T[] {
    if (this.storage.refs > 1) {
      this.storage.refs--; // give up our share of the old storage
      this.storage = new SharedStorage(this.storage.items.slice());
    }
    return this.storage.items;
  }
}

interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const cart = CowList.from<CartLine>([
  { sku: "KB-101", quantity: 1, unitPriceCents: 8_900 },
  { sku: "MS-220", quantity: 2, unitPriceCents: 2_450 },
]);

const preview = cart.clone(); // shares storage
preview.update(0, (line) => ({ ...line, unitPriceCents: Math.round(line.unitPriceCents * 0.9) }));

console.log(cart.at(0)?.unitPriceCents);    // 8900: original untouched
console.log(preview.at(0)?.unitPriceCents); // 8010: preview has its own copy
```

Note that the line objects are replaced, never mutated. A copy-on-write container only protects its own structure; if `update` mutated `line.unitPriceCents` directly, the original cart would see the change through the shared object.

## When to use

- Data is read far more often than it is written, such as listener lists, routing tables, permission sets, and configuration snapshots.
- Readers need a consistent view across iteration, `await` points, or long computations, and should not block writers or be blocked by them.
- You clone values often and most clones are never modified, such as previews, undo checkpoints, and process forks.
- The data is small enough, or structured enough, that copying it on each write is affordable.
- You want value semantics (assignment behaves like a copy) without paying for eager copies.

## When to not use

- Writes are frequent. Copying a 10,000-element array on every insert turns an O(1) operation into O(n) and floods the garbage collector.
- The data is large and writes are scattered. Use a [persistent data structure](https://en.wikipedia.org/wiki/Persistent_data_structure) with structural sharing, which copies only the changed path, rather than a whole-collection copy.
- Writers must coordinate with each other on read-modify-write logic. Copy-on-write keeps readers safe but does nothing to stop two writers from losing each other's updates; you need [Optimistic Concurrency Control](../optimistic-concurrency-control/) or a lock around the writers.
- Readers must always see the very latest value. Copy-on-write readers can legitimately act on a slightly stale snapshot.
- Elements are mutable objects shared between versions. The container copy is shallow, so the pattern gives a false sense of isolation.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Lock-free, wait-free reads with a stable snapshot | Every write pays for a copy, O(n) for flat collections |
| Clones are O(1) until written | Several versions can be alive at once, raising peak memory |
| Readers and writers never block each other | Readers may act on stale data |
| Simple to reason about: shared storage is never mutated | Concurrent writers still need their own coordination |
| Natural fit for value semantics and undo | Shallow copies leak mutations through shared elements |

The central tension is between read cost and write cost. Copy-on-write makes reads as cheap as they can possibly be by pushing all the coordination and copying onto writers. That is a superb deal when writes are rare and a terrible one when they are common. Measure the read-to-write ratio and the size of the data before committing. If writes are frequent but readers still need snapshots, consider structural sharing, or a [Read-Write Lock](../read-write-lock/), which lets readers proceed in parallel but makes them wait while a writer holds the lock.

## Implementation notes

- **Publish atomically.** In multithreaded runtimes the reference swap must be atomic and must publish the fully built copy, for example through a `volatile` field in Java or an atomic pointer in C++ and Rust. In JavaScript a plain assignment suffices because code between `await` points runs without interruption.
- **Serialize writers.** Two writers that both read version 5, copy it, and publish will silently drop one change. Guard the write path with a mutex, a compare-and-swap loop, or a single writer task.
- **Freeze published versions.** `Object.freeze` in development catches code that mutates a shared snapshot by accident. TypeScript's `readonly` arrays catch it at compile time.
- **Know the uniqueness check.** With reference counting, "am I the only owner?" is a counter check (Swift's `isKnownUniquelyReferenced`, C++'s `use_count`). With garbage collection you cannot know, so you track sharing explicitly, as the example does.
- **Watch memory under long readers.** A reader that holds a snapshot for minutes keeps that whole version alive. In kernels and databases, reclaiming old versions is the hard part of the design.
- **Test interleavings.** Write tests that unsubscribe during dispatch and assert that every listener in the snapshot ran exactly once.

## Known uses

- Unix and Linux `fork()` shares the parent's memory pages with the child and copies a page only when either process writes to it.
- Java's `CopyOnWriteArrayList` and `CopyOnWriteArraySet` in `java.util.concurrent` copy the backing array on every mutation and give iterators a snapshot.
- Swift's standard library arrays, dictionaries, and strings use copy-on-write for value semantics.
- Qt's container classes and `QString` use implicit sharing.
- Rust's `std::borrow::Cow` holds either borrowed or owned data and clones only when mutable access is requested.
- Copy-on-write file systems such as ZFS and Btrfs never overwrite live blocks, which makes snapshots cheap.
- Immer, a JavaScript library, lets you write mutating code against a draft and produces a new immutable state with structural sharing.

## Related patterns

- [Immutable Object](../immutable-object/): the storage behind a shared copy-on-write handle is effectively immutable; copy-on-write adds cheap, owner-local mutation on top.
- [Read-Write Lock](../read-write-lock/): an alternative for read-heavy data that avoids copies but makes readers wait for writers.
- [Optimistic Concurrency Control](../optimistic-concurrency-control/): the usual companion that stops concurrent writers from overwriting each other when they publish new versions.
- [Software Transactional Memory](../software-transactional-memory/): generalizes "work on a private version, then publish" to many references at once.
- [Prototype](../prototype/): creates objects by cloning; copy-on-write makes those clones cheap when they are rarely changed.
- [Flyweight](../flyweight/): also shares state between many owners, but the shared state is intrinsic and never changes at all.
- [Lazy Initialization](../lazy-initialization/): defers creating something until first use, as copy-on-write defers copying until first write.

## References and further reading

- Wikipedia, "Copy-on-write". <https://en.wikipedia.org/wiki/Copy-on-write>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. Discusses copy-on-write collections and safe publication.
- Oracle, Java SE 21 API documentation, "CopyOnWriteArrayList". <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CopyOnWriteArrayList.html>
- The Rust standard library documentation, "Cow". <https://doc.rust-lang.org/std/borrow/enum.Cow.html>
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998. The standard treatment of persistent structures with structural sharing.
- Immer documentation. <https://immerjs.github.io/immer/>
- Wikipedia, "Persistent data structure". <https://en.wikipedia.org/wiki/Persistent_data_structure>
- Wikipedia, "fork (system call)". <https://en.wikipedia.org/wiki/Fork_(system_call)>
