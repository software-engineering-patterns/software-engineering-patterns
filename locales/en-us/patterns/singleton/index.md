---
title: Singleton
slug: singleton
category: object-oriented-design
kind: pattern
summary: Ensure a class has exactly one instance and give the program a well-known way to reach it, usually at the cost of hidden global state.
aliases: []
tags:
  - gof
  - creational
  - global-state
  - lifecycle
related:
  - multiton
  - dependency-injection
  - service-locator
  - lazy-initialization
  - double-checked-locking
  - registry
  - global-data
  - abstract-factory
---

# Singleton

## Summary

Singleton makes a class responsible for having only one instance and for handing that instance to anyone who asks, typically through a static `getInstance()` method. It solves a real problem (some resources must exist exactly once per process) and introduces a well-known one: every caller now depends on a global. Most modern code keeps the "one instance" part and drops the "global access" part by creating the instance once and passing it in.

## Intent

Ensure a class only has one instance, and provide a global point of access to it. That is the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book's definition, and it bundles two separate ideas. Keeping them apart in your head is the key to using the pattern well: "exactly one" is a lifecycle decision, while "reachable from anywhere" is a dependency decision.

## Problem

Your order service talks to PostgreSQL through a connection pool. The pool opens up to 20 connections, and the database allows 100 connections in total across all services. Early on, each repository created its own pool in its constructor:

```typescript
class OrderRepository {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
}
class InventoryRepository {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
}
// ...and five more repositories
```

Under load, seven pools of 20 connections each try to open 140 connections, the database refuses new ones, and requests fail across every service sharing that database. The same shape of bug appears with other resources that must be unique per process: an in-process cache that should be shared, a metrics registry that must not register the same counter twice, a rate limiter whose counters are meaningless if split across instances.

The obvious fix is "there must be exactly one pool". The question is how to enforce that, and how the seven repositories find it.

## Context and forces

- **Some resources must be unique per process.** Two instances waste capacity, split state, or corrupt shared resources.
- **Many parts of the code need the resource.** Threading it through every constructor feels tedious.
- **Initialization may be expensive or asynchronous.** You want it to happen once, possibly lazily, and never twice concurrently.
- **Tests need isolation.** Each test wants a fresh or fake instance, and state leaking between tests causes flaky failures.
- **Dependencies should be visible.** A class that reaches for a global hides what it needs, so readers and tests are surprised.
- **"Once per process" is fuzzier than it sounds.** Worker threads, serverless instances, multiple bundles, and duplicated packages can each have their own copy.

## Solution

The classic form makes the constructor private, stores the single instance in a static field, and exposes a static accessor that creates the instance on first use ([lazy initialization](https://en.wikipedia.org/wiki/Lazy_initialization)) and returns it afterward.

The participants are:

- **Singleton**: the class with the private constructor, the static instance field, and the static accessor.
- **Clients**: any code that calls the accessor.

That is the whole pattern. Its simplicity is the reason it is overused. Because the accessor is static, callers reach it directly instead of receiving it, and you get the problems of [global variables](https://en.wikipedia.org/wiki/Global_variable): hidden coupling, order-dependent tests, and state that any code can change. Those problems led many practitioners (including some of the original authors, in later interviews) to regard Singleton as the most questionable pattern in the book.

The alternative most teams now prefer separates the two ideas. Create exactly one instance at the program's entry point (the composition root), and pass it to the classes that need it through their constructors, using [Dependency Injection](../dependency-injection/) by hand or through a container configured with a "singleton" lifetime. You still have one pool; you no longer have a global.

## Structure

```mermaid
classDiagram
    class Database {
        -Database instance$
        -pool: Pool
        -Database(config)
        +getInstance()$ Database
        +query(sql, params) Promise~Rows~
    }
    class OrderRepository
    class InventoryRepository
    OrderRepository ..> Database : getInstance()
    InventoryRepository ..> Database : getInstance()
```

`Database` hides its constructor and holds its one instance in a static field (shown with $ for static members). Repositories call `Database.getInstance()` directly. Note the dependency arrows: they point at a concrete class, through a static call, from anywhere in the codebase. With dependency injection, the same diagram would show repositories depending on a `Database` interface they receive in their constructors, and only the composition root would know there is exactly one.

## Example

First the classic form, adapted to the realities of JavaScript. Pool setup is asynchronous, so the instance is cached as a promise; otherwise two callers that arrive before the first initialization finishes would create two pools.

```typescript
import { Pool, type QueryResultRow } from "pg";

class Database {
  private static instance: Promise<Database> | undefined;

  private constructor(private readonly pool: Pool) {}

  static getInstance(): Promise<Database> {
    Database.instance ??= Database.connect();
    return Database.instance;
  }

  private static async connect(): Promise<Database> {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
    await pool.query("select 1"); // fail fast if the database is unreachable
    return new Database(pool);
  }

  async query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await this.pool.query<T>(sql, params);
    return result.rows;
  }

  async close(): Promise<void> {
    await this.pool.end();
    Database.instance = undefined;
  }
}

class OrderRepository {
  async findOpen(customerId: string) {
    const db = await Database.getInstance(); // hidden dependency
    return db.query<{ id: string; total_cents: number }>(
      "select id, total_cents from orders where customer_id = $1 and status = 'open'",
      [customerId],
    );
  }
}
```

This works, and it fixes the connection storm: every repository shares one pool. Now look at it from a test. `OrderRepository` has an empty constructor, so nothing tells you it needs a database. To test it with a fake you must reach into a private static field, or set `DATABASE_URL` and run a real PostgreSQL. Tests that run in parallel in the same process share the same instance and can see each other's data. And `Database` cannot be swapped for a read replica in one module without affecting all of them.

The injected form keeps the single instance and moves the decision to one place:

```typescript
interface Db {
  query<T extends QueryResultRow>(sql: string, params?: unknown[]): Promise<T[]>;
}

class PgDb implements Db {
  constructor(private readonly pool: Pool) {}
  async query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    return (await this.pool.query<T>(sql, params)).rows;
  }
}

class OrderRepo {
  constructor(private readonly db: Db) {}
  findOpen(customerId: string) {
    return this.db.query<{ id: string; total_cents: number }>(
      "select id, total_cents from orders where customer_id = $1 and status = 'open'",
      [customerId],
    );
  }
}

class InventoryRepo {
  constructor(private readonly db: Db) {}
  onHand(sku: string) {
    return this.db.query<{ warehouse: string; quantity: number }>("select warehouse, quantity from stock where sku = $1", [sku]);
  }
}

// Composition root (main.ts): the only place that knows there is exactly one pool.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
const db = new PgDb(pool);
const orders = new OrderRepo(db);
const inventory = new InventoryRepo(db);

process.once("SIGTERM", () => void pool.end());
```

The test is now trivial, and two tests can run side by side with different fakes:

```typescript
const fakeDb: Db = {
  query: async <T extends QueryResultRow>() => [{ id: "ord_1", total_cents: 4_200 }] as unknown as T[],
};
const open = await new OrderRepo(fakeDb).findOpen("cus_7");
// open[0].id === "ord_1"
```

In Node.js, a module-level `export const db = new PgDb(pool)` is also a singleton, because modules are evaluated once and cached. It is a perfectly good way to hold the instance at the composition root. It turns back into the classic problem only when deep code imports it directly instead of receiving it.

## When to use

- A resource must exist exactly once per process for correctness or capacity: a connection pool, a shared in-memory cache, a metrics registry, a hardware device handle.
- The instance is genuinely stateless or read-only after startup (a logger configured once, parsed configuration) and threading it everywhere would add noise without adding clarity.
- You are writing the composition root or framework glue, and a module-level instance is the simplest way to create the one object you will then inject.
- A platform API requires one instance per process and you are wrapping it.
- Your dependency injection container supports a singleton lifetime: register the service that way and get "exactly one" without global access.

## When to not use

- The real goal is convenient access, not uniqueness. Pass the object in; convenience is what [Global Data](../global-data/) also promises.
- The object holds mutable, request-specific, or user-specific state. A singleton will leak it between requests and users.
- You need one instance per key (per tenant, per region, per database). That is a [Multiton](../multiton/) or simply a map held by a factory.
- Tests need to substitute or reset the object. A static accessor fights them at every turn.
- "One per process" is not actually one: with worker threads, clustering, serverless functions, or several application instances, each has its own copy, and any guarantee you relied on (a single counter, a single lock) is false.
- You are tempted to use it as a lookup for many services. That is a [Service Locator](../service-locator/), with similar drawbacks.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Guarantees a single instance of a scarce or shared resource | Global access hides dependencies; constructors no longer tell the truth |
| Lazy creation defers expensive setup until first use | Hard to substitute in tests; state leaks between tests that share the process |
| Simple to write and understand | Couples callers to a concrete class through a static call |
| No need to thread the object through many layers | Lazy initialization races in multi-threaded runtimes unless carefully synchronized |
| Lifecycle is centralized in one class | Violates the single responsibility principle: the class manages its own lifecycle and does its real job |

The central tension is that Singleton bundles a reasonable constraint (one instance) with a costly convenience (global access). Accept the constraint whenever the domain demands it; be suspicious of the convenience. The guideline that has held up best is to decide uniqueness at the composition root and pass the instance down. You keep every benefit except not having to write a constructor parameter, and you get back honest dependencies and easy tests.

## Implementation notes

- **Cache the promise, not the result,** for asynchronous initialization in JavaScript, as in the example. Otherwise concurrent first callers each start their own initialization.
- **Thread safety in other runtimes.** In Java and C#, lazy initialization must be synchronized. Prefer language-supported idioms (a static holder class or an `enum` in Java, `Lazy<T>` in .NET) over hand-written [Double-Checked Locking](../double-checked-locking/), which is famously easy to get wrong.
- **Module duplication.** If two copies of a package end up in `node_modules` (different versions, or a package linked twice), each has its own module-level instance. The same happens across bundles and across worker threads.
- **Provide a reset for tests if you must keep a classic singleton.** A `resetForTests()` method or a setter for the instance is ugly but better than tests that depend on run order.
- **Avoid mutable singletons.** A singleton that only holds configuration or a pool is mostly harmless. One that accumulates state (a "current user", a request context) is a bug factory; use explicit parameters or async-local storage instead.
- **Watch shutdown.** A singleton that holds connections needs a close path, or tests and graceful shutdowns hang waiting for open handles.
- **Refactor away gradually.** Add a constructor parameter that defaults to `Database.getInstance()`, migrate callers to pass it, then remove the default. Kerievsky names the full move "Inline Singleton".

## Known uses

- Java's `Runtime.getRuntime()` returns the single `Runtime` object for the current Java application.
- Node.js caches modules after first load, so a module that exports an instance shares it with every importer in that process (see the Node.js modules documentation).
- Spring beans and ASP.NET Core services registered with `AddSingleton` have a singleton lifetime managed by the container, without a static accessor.
- Logging frameworks typically expose a process-wide root logger or logger repository.
- The Design Patterns book mentions a print spooler, a file system, and a window manager as resources a system should have only one of.

## Related patterns

- [Multiton](../multiton/): one instance per key instead of one in total, with the same global-access concerns.
- [Dependency Injection](../dependency-injection/): the usual replacement, keeping one instance while making the dependency explicit.
- [Service Locator](../service-locator/): a global registry of services, often implemented as a singleton, sharing its drawbacks.
- [Lazy Initialization](../lazy-initialization/): the technique most singletons use to defer creation.
- [Double-Checked Locking](../double-checked-locking/): a concurrency idiom for lazy singletons in multi-threaded runtimes, with well-known pitfalls.
- [Registry](../registry/): a well-known object for finding other objects, often itself a singleton.
- [Global Data](../global-data/): the code smell a misused singleton turns into.
- [Abstract Factory](../abstract-factory/): concrete factories are frequently implemented as singletons.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Singleton.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 3, "Enforce the singleton property with a private constructor or an enum type".
- Mark Seemann and Steven van Deursen, *Dependency Injection: Principles, Practices, and Patterns*, Manning, 2019. Covers lifetimes, including the singleton lifetime, and why Ambient Context and Service Locator are problematic.
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", 2004. <https://martinfowler.com/articles/injection.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Limit Instantiation with Singleton" and "Inline Singleton".
- Microsoft, "Dependency injection in .NET", .NET documentation. Describes transient, scoped, and singleton service lifetimes. <https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection>
- Node.js, "Modules: CommonJS modules", Node.js documentation, section on caching. <https://nodejs.org/api/modules.html>
- Refactoring.Guru, "Singleton". <https://refactoring.guru/design-patterns/singleton>
- Wikipedia, "Singleton pattern". <https://en.wikipedia.org/wiki/Singleton_pattern>
