---
title: Read-Write Lock
slug: read-write-lock
category: concurrency
kind: pattern
summary: A lock with two modes, shared for readers and exclusive for writers, so many readers can proceed together while a writer gets the data to itself.
aliases:
  - Readers-Writer Lock
  - Shared-Exclusive Lock
  - RW Lock
tags:
  - concurrency
  - locking
  - synchronization
  - performance
related:
  - monitor-object
  - copy-on-write
  - optimistic-concurrency-control
  - scoped-locking
  - strategized-locking
  - pessimistic-offline-lock
  - double-checked-locking
  - distributed-lock
---

# Read-Write Lock

## Summary

A read-write lock replaces one exclusive lock with two modes. Any number of readers may hold the lock at the same time, because reading does not change anything; a writer needs exclusive access, so it waits until no readers or writers remain and then blocks everyone else. When reads vastly outnumber writes and each read takes real time, this lets readers run in parallel instead of in single file.

## Also known as

Readers-Writer Lock, Shared-Exclusive Lock, RW Lock. In databases the same idea appears as shared (S) and exclusive (X) locks. Wikipedia files it under [readers-writer lock](https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock).

## Intent

Allow concurrent read-only access to shared data while guaranteeing that a writer has the data to itself, so that readers never see a half-finished update and writers never collide.

## Problem

An order service quotes prices from a set of regional price lists stored on local disk: a `manifest.json` holding the currency exchange rates and a catalog version, plus one file per region. A quote reads the manifest and then the region's file, and it must see both from the same publication; a manifest from version 42 combined with a price file from version 43 produces a wrong total.

Once an hour a sync job downloads new price lists and rewrites the files one by one. Each step is an asynchronous file operation, so quotes keep running between the writes. Without coordination, some quotes read a mix of old and new files.

The first fix is a plain [mutex](https://en.wikipedia.org/wiki/Lock_(computer_science)) around both quoting and syncing. That is correct, but quotes now run one at a time. There are hundreds of quotes per second and one sync per hour, and you have made the hundreds wait on each other to protect against the one. Reads do not conflict with reads; only the writer is dangerous.

## Context and forces

- **Reads dominate.** The data is read far more often than it changes, often by orders of magnitude.
- **Reads take long enough to matter.** If a read is a few nanoseconds of in-memory work, a plain lock is cheaper than the bookkeeping of a read-write lock. The pattern pays off when reads involve I/O, large traversals, or multiple steps.
- **Writers need exclusivity.** A writer that changes several related pieces must not be observed halfway.
- **Writers must not starve.** With a steady stream of overlapping readers, a naive lock never reaches zero readers, and the writer waits forever.
- **Readers must not starve either.** A policy that always favors writers can stall readers under write-heavy load.
- **Upgrades are tempting and dangerous.** Code that holds a read lock and then wants to write is a classic [deadlock](https://en.wikipedia.org/wiki/Deadlock) source when two readers try to upgrade at once.

## Solution

Track two things: how many readers currently hold the lock, and whether a writer holds it. Grant requests according to a few rules:

- A **read** request is granted when no writer holds the lock and, under a writer-preferring or fair policy, no writer is waiting.
- A **write** request is granted when no writer and no readers hold the lock.
- When a writer releases, wake either the next writer or the whole batch of waiting readers, depending on the policy.
- When the last reader releases, wake the next waiting writer.

The participants are:

- **Shared resource**: the data or external state being protected (the price files).
- **Read-write lock**: holds the reader count, the writer flag, and the queue of waiters, and enforces the policy.
- **Readers**: acquire the lock in shared mode and must not modify the resource.
- **Writers**: acquire the lock in exclusive mode and may modify anything.

The policy is the real design decision. **Reader preference** maximizes read throughput and can starve writers. **Writer preference** makes new readers queue behind any waiting writer, which keeps data fresh and can starve readers under heavy writes. **Fair (FIFO, or phase-fair)** policies grant in arrival order, batching consecutive readers together. Courtois, Heymans, and Parnas described the first two variants in 1971 as the [readers-writers problem](https://en.wikipedia.org/wiki/Readers%E2%80%93writers_problem).

## Structure

```mermaid
sequenceDiagram
    participant R1 as Reader 1
    participant R2 as Reader 2
    participant L as Read-write lock
    participant W as Writer
    participant R3 as Reader 3
    R1->>L: acquire read
    L-->>R1: granted (readers = 1)
    R2->>L: acquire read
    L-->>R2: granted (readers = 2)
    W->>L: acquire write
    Note over L: writer queued, readers active
    R3->>L: acquire read
    Note over L: queued behind the writer
    R1->>L: release read
    R2->>L: release read
    L-->>W: granted (exclusive)
    W->>L: release write
    L-->>R3: granted
```

Readers 1 and 2 share the lock. The writer arrives and queues because readers are active. Reader 3 arrives after the writer and, under this fair policy, waits behind it rather than jumping ahead; that is what prevents writer starvation. When the last early reader leaves, the writer runs alone, and then the queued reader proceeds.

## Example

In JavaScript, plain synchronous code cannot be interrupted, so a lock only matters when a critical section spans `await` points, which is exactly the situation with multi-step file I/O. This lock grants requests in arrival order and lets consecutive readers in together.

```typescript
type Waiter = { mode: "read" | "write"; grant: () => void };

export class AsyncReadWriteLock {
  private readers = 0;
  private writing = false;
  private readonly waiters: Waiter[] = [];

  async withRead<T>(work: () => Promise<T>): Promise<T> {
    await this.acquire("read");
    try {
      return await work();
    } finally {
      this.readers--;
      this.drain();
    }
  }

  async withWrite<T>(work: () => Promise<T>): Promise<T> {
    await this.acquire("write");
    try {
      return await work();
    } finally {
      this.writing = false;
      this.drain();
    }
  }

  private acquire(mode: "read" | "write"): Promise<void> {
    return new Promise<void>((grant) => {
      this.waiters.push({ mode, grant });
      this.drain();
    });
  }

  // Grant from the head of the queue: a batch of readers, or one writer.
  private drain(): void {
    while (this.waiters.length > 0 && !this.writing) {
      const next = this.waiters[0]!;
      if (next.mode === "write") {
        if (this.readers > 0) return;
        this.waiters.shift();
        this.writing = true;
        next.grant();
        return;
      }
      this.waiters.shift();
      this.readers++;
      next.grant();
    }
  }
}
```

The store uses the lock so that a quote always sees the manifest and the region file from the same publication.

```typescript
import { readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";

interface Manifest { version: number; usdRates: Record<string, number> }
interface PriceList { currency: string; prices: Record<string, number> } // sku -> minor units

export class PriceListStore {
  private readonly lock = new AsyncReadWriteLock();

  constructor(private readonly directory: string) {}

  async quote(region: string, sku: string, quantity: number) {
    return this.lock.withRead(async () => {
      const manifest = await this.readJson<Manifest>("manifest.json");
      const list = await this.readJson<PriceList>(`${region}.json`);
      const unitPrice = list.prices[sku];
      if (unitPrice === undefined) throw new Error(`no price for ${sku} in ${region}`);
      const rate = manifest.usdRates[list.currency] ?? 1;
      return { version: manifest.version, totalUsdCents: Math.round(unitPrice * quantity * rate) };
    });
  }

  async publish(manifest: Manifest, lists: Map<string, PriceList>): Promise<void> {
    await this.lock.withWrite(async () => {
      for (const [region, list] of lists) await this.writeJson(`${region}.json`, list);
      await this.writeJson("manifest.json", manifest); // manifest last
    });
  }

  private async readJson<T>(name: string): Promise<T> {
    return JSON.parse(await readFile(path.join(this.directory, name), "utf8")) as T;
  }

  private async writeJson(name: string, value: unknown): Promise<void> {
    const target = path.join(this.directory, name);
    await writeFile(`${target}.tmp`, JSON.stringify(value));
    await rename(`${target}.tmp`, target); // each file replaced atomically
  }
}

const store = new PriceListStore("/var/lib/orders/prices");

// Hundreds of concurrent quotes share the read lock...
const quotes = await Promise.all(
  cartLines.map((line) => store.quote("eu-west", line.sku, line.quantity)),
);
// ...while the hourly sync waits for them, then runs alone.
setInterval(async () => {
  const { manifest, lists } = await downloadPriceLists();
  await store.publish(manifest, lists);
}, 60 * 60 * 1_000);

declare const cartLines: { sku: string; quantity: number }[];
declare function downloadPriceLists(): Promise<{ manifest: Manifest; lists: Map<string, PriceList> }>;
```

Notice that the download happens outside the write lock. Only the short publication step is exclusive; holding a write lock across a slow network call would block every quote for its duration.

## When to use

- Shared data is read much more often than it is written, and individual reads are long enough (I/O, multi-step, large scans) that running them in parallel pays off.
- A writer updates several related pieces that must appear to change together.
- You need in-place updates and cannot afford to copy the whole structure on every write.
- Your platform offers a well-tested implementation (`ReentrantReadWriteLock` in Java, `ReaderWriterLockSlim` in .NET, `RwLock` in Rust, `sync.RWMutex` in Go, `pthread_rwlock_t` in POSIX).

## When to not use

- Critical sections are tiny. The extra bookkeeping (and the cache-line contention on the shared reader count) can make a read-write lock slower than a plain mutex. Measure before switching.
- Writes are frequent. With roughly balanced reads and writes, the lock behaves like a mutex with extra overhead.
- The data is small enough to copy. [Copy-on-Write](../copy-on-write/), where writers build a new immutable snapshot and swap one reference, gives readers no locking at all. In the example, writing each version to a new directory and swapping a pointer would remove the lock entirely.
- Conflicts are rare and readers can retry. [Optimistic Concurrency Control](../optimistic-concurrency-control/) (or Java's `StampedLock` optimistic reads) avoids blocking writers.
- The protection must span processes or machines. An in-process lock does nothing for another instance; use database locking, file locks, or a [Distributed Lock](../distributed-lock/).
- The lock would be held across a user's think time. That is a business transaction; see [Pessimistic Offline Lock](../pessimistic-offline-lock/), which offers its own shared and exclusive variants.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Readers run in parallel, multiplying read throughput | More complex than a mutex, with a policy you must choose |
| Writers still get full exclusivity and a consistent view | Writer or reader [starvation](https://en.wikipedia.org/wiki/Starvation_(computer_science)) under the wrong policy |
| Drop-in replacement for a mutex in read-heavy code | Shared reader counter can become a contention point on many cores |
| Supports in-place updates without copying | Lock upgrades from read to write invite deadlock |
| Widely available in standard libraries | A long reader delays every writer, and a queued writer then delays every new reader |

The central tension is between read concurrency and write latency. Every policy is a choice about who waits: favor readers and writes may never happen; favor writers and a busy writer stalls reads; be fair and you accept some of both. The second tension is against simpler designs. A read-write lock is a refinement of a mutex, and for many read-mostly workloads, a snapshot that is replaced wholesale beats both. Reach for a read-write lock when updates must be in place and reads are long; otherwise consider whether you need a lock at all.

## Implementation notes

- **Pick and document the policy.** The example is fair: requests are granted in arrival order, and consecutive readers are batched. Java's `ReentrantReadWriteLock` offers a fair mode and a non-fair default; check what your library does.
- **Do not upgrade.** Most implementations forbid acquiring the write lock while holding the read lock, because two readers upgrading at once deadlock. Release the read lock, acquire the write lock, and re-check state ([Double-Checked Locking](../double-checked-locking/) style). Downgrading from write to read is usually allowed.
- **Keep writes short.** Prepare the new data outside the lock and hold the write lock only to install it.
- **Always release.** Use `try`/`finally` or [Scoped Locking](../scoped-locking/) so an exception cannot leave the lock held forever.
- **Reentrancy varies.** Some locks let a thread re-acquire a read lock it holds; others deadlock if a writer is queued in between. Async locks like the example are not reentrant at all, so do not call `quote` from inside `publish`.
- **Test starvation explicitly.** Start a stream of overlapping readers, queue a writer, and assert the writer completes within a bound. Then do the reverse.
- **Make the lock strategy swappable** when you are unsure whether it beats a mutex; [Strategized Locking](../strategized-locking/) describes that design.

## Known uses

- Java's `java.util.concurrent.locks.ReentrantReadWriteLock` and `StampedLock`, which adds optimistic reads.
- .NET's `System.Threading.ReaderWriterLockSlim`.
- Rust's `std::sync::RwLock` and Go's `sync.RWMutex`.
- POSIX threads' `pthread_rwlock_t`.
- The Linux kernel's `rwlock_t` and `rw_semaphore`, used for structures such as process address-space mappings.
- Database engines' shared and exclusive locks on rows, pages, and tables.

## Related patterns

- [Monitor Object](../monitor-object/): the single-mode alternative; simpler, and better when sections are short.
- [Copy-on-Write](../copy-on-write/): readers take a snapshot without locking and writers swap in a new one; often the better choice for read-mostly data.
- [Optimistic Concurrency Control](../optimistic-concurrency-control/): validates instead of blocking, which suits low-conflict workloads.
- [Scoped Locking](../scoped-locking/): guarantees release on every exit path.
- [Strategized Locking](../strategized-locking/): makes the choice between a mutex, a read-write lock, or no lock configurable.
- [Pessimistic Offline Lock](../pessimistic-offline-lock/): the business-transaction version of shared and exclusive locks.
- [Double-Checked Locking](../double-checked-locking/): the re-check-after-acquire discipline you need when moving from a read lock to a write lock.
- [Distributed Lock](../distributed-lock/): what you need when the readers and writers live in different processes.

## References and further reading

- P. J. Courtois, F. Heymans, and D. L. Parnas, "Concurrent Control with 'Readers' and 'Writers'", *Communications of the ACM* 14(10), 1971. <https://doi.org/10.1145/362759.362813>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, chapter 13, "Explicit Locks". <https://jcip.net/>
- Maurice Herlihy, Nir Shavit, Victor Luchangco, and Michael Spear, *The Art of Multiprocessor Programming*, 2nd edition, Morgan Kaufmann, 2020. Covers readers-writers lock implementations and fairness.
- Oracle, "ReentrantReadWriteLock", Java SE 21 API documentation. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/ReentrantReadWriteLock.html>
- Oracle, "StampedLock", Java SE 21 API documentation. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/StampedLock.html>
- Microsoft, "ReaderWriterLockSlim Class", .NET API documentation. <https://learn.microsoft.com/en-us/dotnet/api/system.threading.readerwriterlockslim>
- Rust standard library documentation, "RwLock". <https://doc.rust-lang.org/std/sync/struct.RwLock.html>
- Wikipedia, "Readers-writer lock". <https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock>
