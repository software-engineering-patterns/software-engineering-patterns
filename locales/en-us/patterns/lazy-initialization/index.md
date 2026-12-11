---
title: Lazy Initialization
slug: lazy-initialization
category: object-oriented-design
kind: pattern
summary: Delay creating an object, computing a value, or acquiring a resource until the first time it is actually needed, then keep the result for every later use.
aliases:
  - Lazy Instantiation
  - Initialization on Demand
tags:
  - creational
  - performance
  - startup-time
related:
  - lazy-load
  - lazy-evaluation
  - memoization
  - singleton
  - double-checked-locking
  - proxy
  - future-and-promise
  - object-pool
---

# Lazy Initialization

## Summary

Lazy initialization replaces "build it in the constructor" with "build it the first time someone asks, then remember it". The first access pays the cost and every later access gets the stored value. It shortens startup and skips work that a given run never needs, at the price of moving that cost, and any failure, to an unpredictable first use.

## Also known as

Lazy Instantiation, Initialization on Demand. Kircher and Jain describe the resource-management form as Lazy Acquisition in *Pattern-Oriented Software Architecture, Volume 3*.

## Intent

Defer the creation of an expensive object, the computation of a costly value, or the acquisition of a scarce resource until the moment it is first required, and perform that work at most once.

## Problem

A checkout service runs as a serverless function. Every cold start constructs the same set of collaborators in module scope: it parses a 40,000-row postal-code tax table from disk, compiles a few hundred fraud rules, and opens a connection to the reporting warehouse.

Most invocations are simple cart updates that need none of these. Yet every cold start pays for all three, adding about 1.2 seconds before the first byte. The warehouse connection is the worst part: it is used only by an end-of-day reporting endpoint, but every instance opens one, and on busy days hundreds of instances exhaust the warehouse's connection limit while sitting idle.

The obvious fix, "create it when needed", has traps of its own. If two concurrent requests on a cold instance both see "not created yet", both open a warehouse connection and one leaks. If the first attempt fails because the network blipped, a naive cache stores the failure and every later request fails too. And if the tax table loads lazily during a customer's checkout, that customer waits the extra 400 milliseconds instead of the deployment.

## Context and forces

- **Some work is expensive and often unused.** Many runs never touch a given dependency, so building it eagerly wastes time and memory.
- **Startup time matters.** Cold starts, command-line tools, test suites, and desktop applications all feel slow when everything is built up front.
- **Scarce resources should be held only when needed.** Connections, file handles, and licenses are limited.
- **Concurrent first access is real.** Threads, or overlapping async calls in JavaScript, can race to initialize the same thing.
- **Failures move.** An error that would have crashed startup now surfaces in the middle of a request.
- **Latency becomes uneven.** The first caller pays for everyone; tail latency suffers.

## Solution

Replace the field that holds the object with a holder that starts empty. On access, if the holder is empty, run the initialization, store the result, and return it; otherwise return the stored result. Wrap the check-then-create step so that concurrent first callers share one initialization instead of each starting their own, and decide explicitly what happens when initialization fails.

The participants are:

- **Client**: reads the value through an accessor, unaware of whether it was just created.
- **Lazy holder**: stores either "not yet initialized", "initializing", or the value. `Lazy<T>` and `AsyncLazy<T>` below are holders.
- **Factory**: the function that performs the expensive work, run at most once per successful initialization.

In single-threaded synchronous code the holder is a simple null check. In async JavaScript, store the promise rather than the value, so callers that arrive during initialization await the same promise. In multi-threaded languages, use the platform's thread-safe primitive (.NET `Lazy<T>`, Kotlin `by lazy`, Rust `OnceLock`, the Java holder class idiom) rather than writing [Double-Checked Locking](../double-checked-locking/) by hand.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Uninitialized
    Uninitialized --> Initializing : first access
    Initializing --> Ready : factory succeeds
    Initializing --> Uninitialized : factory fails (retry on next access)
    Ready --> Ready : later access returns stored value
```

The holder starts uninitialized. The first access runs the factory; accesses that arrive during initialization wait for it rather than starting another. Success moves the holder to ready, where it stays. Failure returns it to uninitialized, so a transient error does not poison every later call. Some designs cache failures on purpose; whichever you choose, make it explicit.

## Example

Two small holders cover most needs. The synchronous one guards against reentrant initialization; the async one shares the in-flight promise and clears it on failure.

```typescript
type LazyState<T> =
  | { kind: "pending"; factory: () => T }
  | { kind: "initializing" }
  | { kind: "ready"; value: T };

class Lazy<T> {
  #state: LazyState<T>;

  constructor(factory: () => T) {
    this.#state = { kind: "pending", factory };
  }

  get value(): T {
    const state = this.#state;
    if (state.kind === "ready") return state.value;
    if (state.kind === "initializing") throw new Error("Circular lazy initialization");
    this.#state = { kind: "initializing" };
    try {
      const value = state.factory();
      this.#state = { kind: "ready", value };
      return value;
    } catch (error) {
      this.#state = state; // allow a retry on the next access
      throw error;
    }
  }

  get isInitialized(): boolean {
    return this.#state.kind === "ready";
  }
}

class AsyncLazy<T> {
  #promise: Promise<T> | undefined;

  constructor(private readonly factory: () => Promise<T>) {}

  get(): Promise<T> {
    this.#promise ??= this.factory().catch((error: unknown) => {
      this.#promise = undefined; // do not cache the failure
      throw error;
    });
    return this.#promise;
  }
}
```

The services hold lazy fields instead of eagerly built ones:

```typescript
import { readFileSync } from "node:fs";

class TaxService {
  // 40,000 rows; parsed only if this instance ever computes tax.
  readonly #ratesByPostalCode = new Lazy(() => {
    const rows = readFileSync("data/tax-rates.csv", "utf8").trim().split("\n").slice(1);
    return new Map(rows.map((row): [string, number] => {
      const [postalCode = "", ratePercent = "0"] = row.split(",");
      return [postalCode, Number(ratePercent)];
    }));
  });

  taxCents(postalCode: string, subtotalCents: number): number {
    const rate = this.#ratesByPostalCode.value.get(postalCode) ?? 0;
    return Math.round((subtotalCents * rate) / 100);
  }
}

interface Warehouse {
  query<Row>(sql: string, params: unknown[]): Promise<Row[]>;
}

declare function connectWarehouse(url: string): Promise<Warehouse>;

class RevenueReports {
  readonly #warehouse: AsyncLazy<Warehouse>;

  constructor(url: string) {
    this.#warehouse = new AsyncLazy(() => connectWarehouse(url));
  }

  async monthlyRevenue(month: string): Promise<number> {
    const db = await this.#warehouse.get();
    const [row] = await db.query<{ total_cents: number }>(
      "select sum(total_cents) as total_cents from orders where to_char(placed_at, 'YYYY-MM') = $1",
      [month],
    );
    return row?.total_cents ?? 0;
  }
}
```

Usage on a cold instance. Cart updates never touch either lazy field. When the reporting endpoint is hit with three concurrent requests, they share one connection attempt:

```typescript
const tax = new TaxService();          // instant: nothing parsed yet
const reports = new RevenueReports("postgres://reports.internal:5432/warehouse");

console.log(tax.taxCents("94103", 4_999)); // first call parses the table

const [oct, nov, dec] = await Promise.all([
  reports.monthlyRevenue("2026-10"),
  reports.monthlyRevenue("2026-11"),
  reports.monthlyRevenue("2026-12"),
]);
// connectWarehouse ran once; all three queries used the same connection.
```

If `connectWarehouse` rejects, all three callers see the error, the holder resets, and the next request tries again. Without the `catch` in `AsyncLazy`, a five-second network blip would break reporting until the instance was recycled.

## When to use

- An object is expensive to build and many runs of the program never use it: optional features, rarely used endpoints, error-reporting clients.
- Startup time is user-visible or billed: serverless cold starts, command-line tools, mobile and desktop launch, large test suites.
- A scarce resource such as a connection or license should be acquired only by the instances that need it.
- A value depends on configuration or context that is not available at construction time, but will be by first use.
- You are breaking a construction-order cycle, where two objects each need the other, and one can defer its access.
- A computed property is costly and the object is immutable, so computing it once and caching it is safe.

## When to not use

- The object is cheap. The holder, the check, and the indirection cost more than the work you defer.
- The object is always used. You save nothing and move the cost from startup to the first request, where it hurts a customer instead of a deployment.
- Predictable latency matters more than startup time. Trading systems, real-time control, and request paths with tight tail-latency targets should warm up eagerly.
- Failure should stop the deployment. A misconfigured database URL found at startup fails a health check and rolls back; found lazily, it fails customer requests.
- You need lazy loading of related domain objects from a database. That is [Lazy Load](../lazy-load/), which deals with identity, sessions, and query counts that a simple holder ignores.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Faster startup and lower memory when features go unused | The first caller pays the full cost, which raises tail latency |
| Scarce resources are held only where needed | Configuration and connection errors surface late, in the middle of requests |
| Can break construction-order cycles | Concurrent first access needs care in every language, including async JavaScript |
| The holder is a single, reusable abstraction | Debugging is harder: "when was this created?" depends on run-time history |
| Avoids work that depends on information not yet available | Hidden state transitions make tests order-dependent if instances are shared |

The central tension is startup cost against first-use cost. Lazy initialization does not remove work; it moves it to a later, less predictable moment and to whichever caller happens to arrive first. That trade is excellent when much of the work never happens and poor when it always does. Measure which work your typical run actually needs, defer that, and warm up the rest explicitly before you take traffic.

## Implementation notes

- **Store the promise, not the value, in async code.** Caching only the resolved value leaves a window in which concurrent callers each start their own initialization.
- **Decide how failures behave.** Clearing the holder lets transient errors heal; caching the failure avoids hammering a broken dependency. If you retry, add a backoff.
- **Use platform primitives for threads.** .NET's `Lazy<T>` and `LazyInitializer`, Kotlin's `by lazy` (synchronized by default), Java's initialization-on-demand holder idiom, and Rust's `OnceLock` and `LazyLock` are all correct under concurrency. Hand-written double-checked locking was famously broken in Java before the Java 5 memory model and is still easy to get wrong.
- **Avoid lazy singletons as hidden globals.** Lazy initialization is a common way to implement a [Singleton](../singleton/), and the combination hides both creation time and dependencies. Prefer injecting a lazy holder.
- **Do not confuse it with Lazy Evaluation or Memoization.** [Lazy Evaluation](../lazy-evaluation/) is a language-level strategy for deferring expressions. [Memoization](../memoization/) caches results per argument; lazy initialization is the zero-argument case of it.
- **Hide laziness behind an interface when callers should not know.** A virtual [Proxy](../proxy/) implements the real interface and initializes the real object on first call.
- **Provide a warm-up path.** Expose a way to force initialization (call `.value` or `.get()` from a readiness check) so production can choose eager behavior without code changes.
- **Test both paths.** Assert that construction does no work, that the first access does, that concurrent first access initializes once, and that a failure followed by a success recovers.

## Known uses

- .NET's `System.Lazy<T>` and `LazyInitializer`, with configurable thread-safety modes.
- Kotlin's `lazy` delegate, Swift's `lazy var`, and Scala's `lazy val`.
- Python's `functools.cached_property`, which computes an attribute on first access and stores it on the instance.
- Rust's `std::sync::OnceLock` and `LazyLock` in the standard library.
- Java's initialization-on-demand holder idiom, which relies on the JVM's guarantee that a class is initialized on first use.
- Browsers support `loading="lazy"` on images and iframes, deferring network requests until the element nears the viewport.

## Related patterns

- [Lazy Load](../lazy-load/): Fowler's enterprise pattern for loading domain objects from a database on demand; lazy initialization is one of its implementation techniques.
- [Lazy Evaluation](../lazy-evaluation/): the language-level counterpart, where expressions are evaluated only when their values are needed.
- [Memoization](../memoization/): caches results for each distinct input; lazy initialization caches the single result of a zero-argument computation.
- [Singleton](../singleton/): often implemented lazily, though the two are independent ideas.
- [Double-Checked Locking](../double-checked-locking/): a thread-safe implementation technique with well-known pitfalls.
- [Proxy](../proxy/): a virtual proxy hides lazy initialization behind the real object's interface.
- [Future and Promise](../future-and-promise/): the async holder stores a promise so concurrent callers share one initialization.
- [Object Pool](../object-pool/): pools commonly create their members lazily, up to a maximum.

## References and further reading

- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 83, "Use lazy initialization judiciously".
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. Covers safe publication, the lazy initialization holder class idiom, and why double-checked locking fails without a proper memory model.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Lazy Load". <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Michael Kircher and Prashant Jain, *Pattern-Oriented Software Architecture, Volume 3: Patterns for Resource Management*, Wiley, 2004. Describes Lazy Acquisition and its counterpart, Eager Acquisition.
- Microsoft, "Lazy Initialization", .NET documentation. <https://learn.microsoft.com/en-us/dotnet/framework/performance/lazy-initialization>
- Kotlin documentation, "Delegated properties", section on lazy properties. <https://kotlinlang.org/docs/delegated-properties.html>
- David Bacon, Joshua Bloch, and others, "The 'Double-Checked Locking is Broken' Declaration". <https://www.cs.umd.edu/~pugh/java/memoryModel/DoubleCheckedLocking.html>
- Wikipedia, "Lazy initialization". <https://en.wikipedia.org/wiki/Lazy_initialization>
