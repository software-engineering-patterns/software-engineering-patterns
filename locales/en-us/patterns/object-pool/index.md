---
title: Object Pool
slug: object-pool
category: object-oriented-design
kind: pattern
summary: Keep a bounded set of initialized, reusable objects and lend them out on request, so expensive creation happens rarely and the number of live objects never exceeds a limit.
aliases:
  - Resource Pool
  - Pooling
tags:
  - creational
  - performance
  - resource-management
related:
  - connection-pool
  - thread-pool
  - flyweight
  - resource-acquisition-is-initialization
  - bulkhead
  - backpressure
  - lazy-initialization
  - premature-optimization
---

# Object Pool

## Summary

An object pool creates expensive objects ahead of time or on first demand, hands one out when a client asks, and takes it back when the client is done so the next client can reuse it. It bounds how many of those objects exist at once and makes clients wait, or fail fast, when all are in use. Database connection pools are the most familiar example, and the general pattern applies to any costly, reusable, interchangeable resource.

## Also known as

Resource Pool, Pooling. Mark Grand catalogs it as Object Pool in *Patterns in Java*; Michael Kircher and Prashant Jain describe the general form as Pooling in *Pattern-Oriented Software Architecture, Volume 3*.

## Intent

Improve performance and control resource use by reusing objects that are expensive to create or limited in number, instead of creating and destroying one for every use.

## Problem

An accounting service renders invoice PDFs by driving a headless browser. Each render needs a browser page: starting one takes around 300 milliseconds and 100 MB of memory, while rendering an invoice on a warm page takes 40 milliseconds. At month end, the service renders 50,000 invoices in bursts.

The first implementation launched a page per invoice and closed it afterward. Rendering time was dominated by startup, about 90 percent of it wasted. Worse, nothing limited concurrency: a burst of 200 parallel requests launched 200 pages, the container ran out of memory, and the orchestrator killed it, losing every in-flight render.

The team tried keeping one shared page. Throughput collapsed because renders now queued behind each other, and one tenant's invoice occasionally picked up fonts and cookies left behind by the previous tenant's render.

What the service needs is a small, fixed number of warm pages, each used by one render at a time, cleaned between uses, replaced if it crashes, and a queue for requests that arrive when every page is busy.

## Context and forces

- **Creation is expensive.** Construction involves process startup, network handshakes, authentication, or large allocations that dwarf the cost of using the object.
- **Objects are reusable and interchangeable.** Any idle instance serves any client equally well after a reset.
- **The resource is limited.** The database allows 100 connections, the license allows 8 seats, memory allows 4 browser pages.
- **Demand is bursty.** Without a bound, peaks create more objects than the system can hold.
- **Reuse risks leaking state.** An object returned dirty can expose one client's data to the next.
- **Borrowers forget to return.** Every pool must survive clients that crash, time out, or simply never release.

## Solution

Put a pool in front of object creation. Clients ask the pool to acquire an object instead of constructing one, and give it back by releasing it when done. The pool keeps idle objects in a list, creates new ones only while under its maximum, and makes callers wait (with a timeout) when everything is in use. On release it resets the object and either hands it straight to a waiting caller or puts it back on the idle list. Objects that fail validation are destroyed and replaced.

The participants are:

- **Pool**: owns the idle list, the borrowed set, the waiting queue, and the size limit. Exposes `acquire`, `release`, and `close`, and usually a `use(fn)` helper that guarantees release.
- **Factory**: knows how to create, reset, validate, and destroy the pooled type, so the pool itself stays generic.
- **Reusable object**: the expensive, interchangeable resource, such as a connection, page, or buffer.
- **Client**: borrows an object for one unit of work and returns it promptly.

A pool is not a cache. A cache maps keys to specific values and any number of readers may share an entry; a pool's objects are interchangeable, and each one is lent to exactly one client at a time.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Pool
    participant F as Factory
    C->>P: acquire()
    alt idle object available and valid
        P-->>C: idle object
    else under max size
        P->>F: create()
        F-->>P: new object
        P-->>C: new object
    else pool exhausted
        P-->>P: queue caller until release or timeout
    end
    C->>C: do work
    C->>P: release(object)
    P->>F: reset(object)
    alt a caller is waiting
        P-->>C: hand object to waiting caller
    else
        P->>P: return to idle list
    end
```

The client's view is two calls, acquire and release. Behind them the pool makes three decisions: reuse, create, or wait on acquire; and reset then hand off, return to idle, or destroy on release. The factory isolates everything specific to the resource.

## Example

A generic, promise-based pool. It bounds total objects, queues callers with a timeout, validates on borrow and on return, resets between uses, and replaces broken objects so waiters are not stranded.

```typescript
interface PoolFactory<T> {
  create(): Promise<T>;
  destroy(resource: T): Promise<void>;
  validate?(resource: T): boolean;
  reset?(resource: T): Promise<void> | void;
}

interface PoolOptions {
  max: number;
  acquireTimeoutMs: number;
}

interface Waiter<T> {
  resolve(resource: T): void;
  reject(error: unknown): void;
}

class PoolTimeoutError extends Error {
  override name = "PoolTimeoutError";
}

class PoolClosedError extends Error {
  override name = "PoolClosedError";
}

class ObjectPool<T> {
  private readonly idle: T[] = [];
  private readonly borrowed = new Set<T>();
  private readonly waiters: Waiter<T>[] = [];
  private creating = 0;
  private closed = false;

  constructor(private readonly factory: PoolFactory<T>, private readonly options: PoolOptions) {}

  async acquire(): Promise<T> {
    if (this.closed) throw new PoolClosedError("pool is closed");

    while (this.idle.length > 0) {
      const candidate = this.idle.pop()!;
      if (this.isValid(candidate)) return this.lend(candidate);
      await this.factory.destroy(candidate);
    }

    if (this.borrowed.size + this.creating < this.options.max) return this.lend(await this.createOne());

    return this.waitForRelease();
  }

  async release(resource: T): Promise<void> {
    if (!this.borrowed.delete(resource)) throw new Error("resource is not borrowed from this pool");
    try {
      await this.factory.reset?.(resource);
    } catch {
      return this.replace(resource);
    }
    if (this.closed || !this.isValid(resource)) return this.replace(resource);

    const waiter = this.waiters.shift();
    if (waiter) waiter.resolve(this.lend(resource));
    else this.idle.push(resource);
  }

  async use<R>(work: (resource: T) => Promise<R>): Promise<R> {
    const resource = await this.acquire();
    try {
      return await work(resource);
    } finally {
      await this.release(resource);
    }
  }

  async close(): Promise<void> {
    this.closed = true;
    for (const waiter of this.waiters.splice(0)) waiter.reject(new PoolClosedError("pool is closed"));
    await Promise.all(this.idle.splice(0).map((r) => this.factory.destroy(r)));
  }

  get stats() {
    return { idle: this.idle.length, borrowed: this.borrowed.size, waiting: this.waiters.length };
  }

  private isValid(resource: T): boolean {
    return this.factory.validate?.(resource) ?? true;
  }

  private lend(resource: T): T {
    this.borrowed.add(resource);
    return resource;
  }

  private async createOne(): Promise<T> {
    this.creating++;
    try {
      return await this.factory.create();
    } finally {
      this.creating--;
    }
  }

  // Destroy a broken object; if someone is waiting, build its replacement for them.
  private async replace(resource: T): Promise<void> {
    await this.factory.destroy(resource);
    const waiter = this.closed ? undefined : this.waiters.shift();
    if (!waiter) return;
    try {
      waiter.resolve(this.lend(await this.createOne()));
    } catch (error) {
      waiter.reject(error);
    }
  }

  private waitForRelease(): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const index = this.waiters.indexOf(waiter);
        if (index >= 0) this.waiters.splice(index, 1);
        reject(new PoolTimeoutError(`no resource free within ${this.options.acquireTimeoutMs} ms`));
      }, this.options.acquireTimeoutMs);
      const waiter: Waiter<T> = {
        resolve: (r) => { clearTimeout(timer); resolve(r); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      };
      this.waiters.push(waiter);
    });
  }
}
```

The invoice service supplies a factory for its rendering pages and never constructs one directly:

```typescript
interface RenderPage {
  readonly crashed: boolean;
  render(html: string): Promise<Uint8Array>;
  clearState(): Promise<void>; // drop cookies, storage, and per-tenant fonts
  close(): Promise<void>;
}

interface Invoice {
  id: string;
  tenantId: string;
  html: string;
}

// Starts a headless browser page; roughly 300 ms and 100 MB each.
declare function openRenderPage(): Promise<RenderPage>;

const pages = new ObjectPool<RenderPage>(
  {
    create: () => openRenderPage(),
    destroy: (page) => page.close(),
    validate: (page) => !page.crashed,
    reset: (page) => page.clearState(),
  },
  { max: 4, acquireTimeoutMs: 10_000 },
);

async function renderInvoice(invoice: Invoice): Promise<Uint8Array> {
  return pages.use((page) => page.render(invoice.html));
}

declare const monthEndBatch: Invoice[];

// 500 invoices at once, never more than 4 pages alive.
const pdfs = await Promise.all(monthEndBatch.slice(0, 500).map(renderInvoice));
console.log(pdfs.length, pages.stats); // 500 { idle: 4, borrowed: 0, waiting: 0 }

// On shutdown:
await pages.close();
```

The four pages pay their startup cost once, the waiting queue absorbs bursts, `clearState` keeps tenants apart, and a crashed page is replaced instead of handed to the next caller.

## When to use

- Objects are expensive to create (process startup, TLS and authentication handshakes, large native allocations) and cheap to reset.
- An external limit caps how many may exist: database connection limits, license seats, file handles, GPU contexts.
- You need to bound concurrency against a downstream system, so excess requests wait instead of overwhelming it.
- A real-time loop (a game, an audio engine, a visualization) allocates and discards many short-lived objects, and profiling shows garbage collection pauses causing frame drops.
- Pooled objects are interchangeable and can be returned to a known clean state.

## When to not use

- The objects are cheap. Modern allocators and generational garbage collectors make short-lived small objects nearly free; pooling them adds bookkeeping, bugs, and often slows things down. This is classic [Premature Optimization](../premature-optimization/).
- The objects cannot be reliably reset. Reusing an object that carries old state is a correctness and security bug waiting to happen.
- A mature library already pools the resource for you. Use your database driver's [Connection Pool](../connection-pool/) or your platform's [Thread Pool](../thread-pool/) rather than writing your own.
- You want to share one immutable object among many clients at once. That is [Flyweight](../flyweight/); a pool gives exclusive use of mutable objects.
- You need values looked up by key. That is a cache, not a pool.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Creation cost is paid once and amortized over many uses | Clients must release reliably; a leak eventually exhausts the pool |
| A hard cap protects memory and downstream systems | Waiting for a free object adds latency under load |
| Bursts are absorbed by a queue instead of crashing the process | Dirty objects can leak data between clients if reset is incomplete |
| Fewer allocations reduce garbage collection pressure | Idle objects hold memory and remote resources even when unused |
| One place to add health checks, metrics, and limits | Sizing is hard: too small throttles throughput, too large defeats the cap |

The central tension is reuse against isolation. Every benefit of a pool comes from handing the same object to different clients over time, and every pool bug comes from the same fact: leaked state, leaked objects, or a broken object passed along. Pool only when creation is demonstrably expensive or the resource is externally limited, keep the reset logic in the factory where it cannot be skipped, and make release automatic with a `use` helper so no client has to remember it.

## Implementation notes

- **Make release automatic.** Expose a `use(fn)` helper with `try`/`finally`, or return a handle that works with TypeScript's `await using` declarations and `Symbol.asyncDispose`. This is [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/) applied to borrowing.
- **Always time out acquisition.** An unbounded wait turns a leak into a hang. Fail fast with a clear error, and treat that error as a signal of [Backpressure](../backpressure/) to callers.
- **Validate on borrow, not only on return.** Remote connections die while idle. Check cheaply on borrow, and run a periodic idle check or maximum lifetime for objects that age badly.
- **Size from measurement.** Start from the external limit and the downstream system's capacity, not the number of incoming requests. For databases, a small pool often outperforms a large one because the database itself has limited cores.
- **Separate pools per dependency.** One pool per downstream system keeps a slow dependency from exhausting resources for the others, which is the [Bulkhead](../bulkhead/) pattern.
- **Create lazily or warm up eagerly.** The example creates on demand, which is [Lazy Initialization](../lazy-initialization/). Pre-warming a minimum number of objects at startup removes first-request latency at the cost of slower boot.
- **Detect leaks.** Record the stack or request identifier at acquire time and log objects held longer than a threshold. Most production pools offer this as a "leak detection" setting.
- **Expose metrics.** Idle, borrowed, waiting, wait time, and creation failures tell you when the pool is too small or a dependency is unhealthy.

## Known uses

- Database connection pools such as HikariCP for Java and the `Pool` class in node-postgres.
- .NET's `ArrayPool<T>` for reusable buffers and `Microsoft.Extensions.ObjectPool` for general objects in ASP.NET Core.
- Go's `sync.Pool`, a pool of temporary objects that the garbage collector may empty at any time, used for buffers in the standard library.
- Apache Commons Pool, the generic Java pooling library behind several connection pools.
- Game engines pool bullets, particles, and enemies to avoid allocation during gameplay, as described in Robert Nystrom's *Game Programming Patterns*.

## Related patterns

- [Connection Pool](../connection-pool/): the most common specialization, for database and network connections.
- [Thread Pool](../thread-pool/): pools workers and adds a task queue; you submit work rather than borrowing an object.
- [Flyweight](../flyweight/): shares immutable objects among many clients at once; a pool lends mutable objects to one client at a time.
- [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/): ties release to scope so borrowers cannot forget it.
- [Bulkhead](../bulkhead/): uses separate, bounded pools to isolate failures between dependencies.
- [Backpressure](../backpressure/): an exhausted pool is a natural backpressure signal to upstream callers.
- [Lazy Initialization](../lazy-initialization/): pools often create their members lazily, up to the maximum.
- [Premature Optimization](../premature-optimization/): the trap of pooling cheap objects without measurement.

## References and further reading

- Mark Grand, *Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*, Wiley, 1998. Catalogs Object Pool as a creational pattern.
- Michael Kircher and Prashant Jain, *Pattern-Oriented Software Architecture, Volume 3: Patterns for Resource Management*, Wiley, 2004. Describes Pooling alongside Lazy Acquisition, Eager Acquisition, Leasing, and Evictor.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, "Object Pool". <https://gameprogrammingpatterns.com/object-pool.html>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 6, "Avoid creating unnecessary objects", warns against pooling lightweight objects.
- Microsoft, "Object reuse with ObjectPool in ASP.NET Core". <https://learn.microsoft.com/en-us/aspnet/core/performance/objectpool>
- Microsoft, `ArrayPool<T>` class reference. <https://learn.microsoft.com/en-us/dotnet/api/system.buffers.arraypool-1>
- Go standard library, `sync.Pool` documentation. <https://pkg.go.dev/sync#Pool>
- HikariCP project and its wiki article "About Pool Sizing". <https://github.com/brettwooldridge/HikariCP>
- Wikipedia, "Object pool pattern". <https://en.wikipedia.org/wiki/Object_pool_pattern>
