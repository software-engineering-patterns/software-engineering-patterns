---
title: Multiton
slug: multiton
category: object-oriented-design
kind: pattern
summary: Guarantee exactly one instance of a class per key, and give callers a single access point that returns the instance for a key, creating it on first request.
aliases:
  - Registry of Singletons
  - Keyed Singleton
tags:
  - creational
  - instance-control
  - caching
  - global-state
related:
  - singleton
  - flyweight
  - object-pool
  - registry
  - lazy-initialization
  - identity-map
  - dependency-injection
  - factory-method
---

# Multiton

## Summary

Multiton generalizes [Singleton](../singleton/) from "one instance" to "one instance per key". A class keeps a private map from keys to instances and exposes a lookup such as `forRegion("eu-west")` that returns the existing instance for that key or creates it the first time. Every caller asking for the same key gets the same object, so expensive or stateful resources are shared instead of duplicated.

## Also known as

Registry of Singletons, Keyed Singleton. The [Wikipedia article](https://en.wikipedia.org/wiki/Multiton_pattern) uses "multiton"; some Java texts describe the same idea as a "registry of singletons", which is also how the Design Patterns book suggests subclassed singletons can be looked up by name.

## Intent

Control instance creation so that there is at most one live instance for each key in a known or growing key space, and give the whole program one place to get that instance.

## Problem

Your order service ships to customers in three regions. Each region has its own inventory database, and each database client holds a connection pool of twenty sockets, a prepared-statement cache, and a background health check. Opening one is slow (a TLS handshake per socket) and holding one is expensive.

The first version created a client wherever it was needed:

```typescript
async function reserveStock(order: Order): Promise<void> {
  const db = await InventoryDb.connect(regionConfig[order.region]);
  await db.reserve(order.lines);
}
```

Under load, every request opened a fresh pool, the databases hit their connection limits, and the health-check timers leaked. Someone made the client a Singleton, which fixed the leak for one region and broke the other two. Someone else added a module-level `Map<Region, InventoryDb>`, and then a second module added its own map, so the process held two pools per region again. A third developer noticed that two concurrent first requests for `"ap-south"` both missed the map and both connected.

What you want is simple to state: one client per region, created the first time someone needs it, shared by everyone after that, and impossible to construct any other way.

## Context and forces

- **Instances are expensive or stateful.** Connections, caches, rate-limit buckets, and file handles should not be duplicated for the same underlying resource.
- **Identity matters per key.** Two objects for the same currency, tenant, or printer would disagree about state or waste resources.
- **The key space is known or grows slowly.** A handful of regions, a few hundred currencies, a set of tenants that changes daily rather than per request.
- **Callers are spread across the codebase.** Passing one map everywhere feels heavy, so people reach for a global access point.
- **Global access is a liability.** A static lookup is hidden coupling: tests cannot substitute fakes easily, and state leaks between test cases.
- **Instances may need to go away.** A tenant is offboarded, a region is drained; an ever-growing map is a memory leak in disguise.
- **Creation can be asynchronous and concurrent.** In JavaScript, two callers can both miss the cache before either has finished creating the instance.

## Solution

Make the constructor private. Keep a private, static map from key to instance. Expose a static accessor that looks up the key, creates and stores the instance on a miss, and returns it. Creation is lazy ([Lazy Initialization](../lazy-initialization/)) unless the key space is a small closed set, in which case you can create every instance up front.

The participants are:

- **Multiton class**: the type whose instances are controlled. It hides its constructor.
- **Key**: a value that identifies an instance, such as a region code, currency code, or tenant ID. Keys must have stable equality (strings, numbers, or a canonical string form of a composite key).
- **Instance map**: the private storage from key to instance. In TypeScript, a `Map`, often a `Map<Key, Promise<Instance>>` when creation is asynchronous.
- **Accessor**: the static method (`for(key)`, `of(code)`, `getInstance(name)`) that returns the instance for a key.
- **Optional lifecycle operations**: methods to release one key or clear all keys, for shutdown and for tests.

The underlying data structure is just an [associative array](https://en.wikipedia.org/wiki/Associative_array). What makes it a pattern is the guarantee: because nobody else can call the constructor, the map is the only source of instances.

## Structure

```mermaid
classDiagram
    class InventoryDb {
        -instances: Map$
        -constructor(region, pool)
        +forRegion(region)$ Promise~InventoryDb~
        +release(region)$ Promise~void~
        +reserve(lines) Promise~void~
    }
    class Client {
        +placeOrder(order)
    }
    class Pool {
        +query(sql, params)
        +end()
    }
    Client ..> InventoryDb : forRegion(order.region)
    InventoryDb --> Pool : owns one
    InventoryDb --> InventoryDb : instances by key
```

A client calls the static `forRegion` accessor with a key. The accessor checks the private map; on a hit it returns the stored instance, and on a miss it builds a new one through the private constructor, stores it, and returns it. Each instance owns its own pool. Clients never see the map and never call `new`.

## Example

The inventory client below is a Multiton keyed by region. Creation is asynchronous because connecting takes time, so the map stores promises: a second caller that arrives while the first connection is still being made gets the same in-flight promise instead of starting another connect. A failed connection is removed from the map so the next caller can retry.

```typescript
type Region = "us-east" | "eu-west" | "ap-south";

interface Pool {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  end(): Promise<void>;
}

interface OrderLine { sku: string; quantity: number }

// Assume this is provided by your database driver.
declare function createPool(connectionString: string, size: number): Promise<Pool>;

const connectionStrings: Record<Region, string> = {
  "us-east": "postgres://inventory.us-east.internal/inv",
  "eu-west": "postgres://inventory.eu-west.internal/inv",
  "ap-south": "postgres://inventory.ap-south.internal/inv",
};

export class InventoryDb {
  static readonly #instances = new Map<Region, Promise<InventoryDb>>();

  private constructor(readonly region: Region, private readonly pool: Pool) {}

  static forRegion(region: Region): Promise<InventoryDb> {
    const existing = InventoryDb.#instances.get(region);
    if (existing) return existing;

    const created = createPool(connectionStrings[region], 20).then(
      (pool) => new InventoryDb(region, pool),
    );
    InventoryDb.#instances.set(region, created);
    // Do not cache failures: drop the entry so a later call can retry.
    created.catch(() => InventoryDb.#instances.delete(region));
    return created;
  }

  static async release(region: Region): Promise<void> {
    const pending = InventoryDb.#instances.get(region);
    InventoryDb.#instances.delete(region);
    const db = await pending?.catch(() => undefined);
    await db?.pool.end();
  }

  static async releaseAll(): Promise<void> {
    await Promise.all([...InventoryDb.#instances.keys()].map((r) => InventoryDb.release(r)));
  }

  async reserve(lines: readonly OrderLine[]): Promise<void> {
    for (const line of lines) {
      const rows = await this.pool.query<{ reserved: boolean }>(
        "UPDATE stock SET on_hand = on_hand - $1 WHERE sku = $2 AND on_hand >= $1 RETURNING true AS reserved",
        [line.quantity, line.sku],
      );
      if (rows.length === 0) throw new Error(`Out of stock in ${this.region}: ${line.sku}`);
    }
  }
}
```

Callers ask for the region they need and never manage the connection:

```typescript
interface Order { id: string; region: Region; lines: OrderLine[] }

async function placeOrder(order: Order): Promise<void> {
  const db = await InventoryDb.forRegion(order.region);
  await db.reserve(order.lines);
}

// Two concurrent first requests for the same region share one connect.
const [a, b] = await Promise.all([
  InventoryDb.forRegion("eu-west"),
  InventoryDb.forRegion("eu-west"),
]);
console.log(a === b); // true

// On shutdown, close every pool that was opened.
process.once("SIGTERM", () => void InventoryDb.releaseAll());
```

When the key space is small and closed, a Multiton can create every instance eagerly and make identity comparison safe. A currency type is the classic case: `Currency.of("USD") === Currency.of("USD")` holds, so you can compare currencies with `===` and use them as map keys.

```typescript
export class Currency {
  static readonly #byCode = new Map<string, Currency>();

  private constructor(readonly code: string, readonly minorUnits: number) {}

  static {
    for (const [code, minor] of [["USD", 2], ["EUR", 2], ["JPY", 0], ["KWD", 3]] as const) {
      Currency.#byCode.set(code, new Currency(code, minor));
    }
  }

  static of(code: string): Currency {
    const currency = Currency.#byCode.get(code.toUpperCase());
    if (!currency) throw new RangeError(`Unsupported currency: ${code}`);
    return currency;
  }
}

const price = { amountMinor: 1_999, currency: Currency.of("usd") };
console.log(price.currency === Currency.of("USD")); // true
```

A testing note: because both classes hold static state, tests that touch them must reset it. `releaseAll()` in an `afterEach` hook keeps the inventory tests independent, but nothing lets a test inject a fake pool. That limitation is the main reason to read the trade-offs below before choosing this pattern.

## When to use

- You need at most one object per external resource (one client per database shard, one rate limiter per API key, one printer driver per device) and creating duplicates would waste resources or corrupt state.
- A value type has a small closed set of members and identity comparison is useful, as with currencies, units of measure, or HTTP methods.
- Instances are expensive to create and are requested repeatedly with the same key from unrelated parts of a program.
- You are writing a library and the instances must be shared across callers who cannot coordinate, as with named loggers.
- Concurrent first requests must not create duplicates, and you want that rule enforced in one place.

## When to not use

- Only one instance exists, ever. Use [Singleton](../singleton/), or better, create one object at startup and pass it in.
- The application can own the instances. A map built at startup and handed to consumers through [Dependency Injection](../dependency-injection/) gives the same sharing without static state and is far easier to test.
- The key space is unbounded or driven by user input (session IDs, request IDs). The map grows forever; use a cache with eviction or an [Object Pool](../object-pool/) instead.
- You want to share immutable intrinsic state among many lightweight objects. That is [Flyweight](../flyweight/), which usually lives behind a factory and does not need a global access point.
- You need one in-memory object per database row within a unit of work. That is an [Identity Map](../identity-map/), scoped to a session rather than to the process.
- The instances must be interchangeable and recycled rather than identified by key. That is an [Object Pool](../object-pool/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Exactly one instance per key, enforced by the class itself | Global, static state: hidden coupling between every caller and the class |
| Lazy creation means you only pay for keys that are used | Tests cannot substitute a fake without extra hooks, and state leaks between tests |
| Identity comparison (`===`) is valid for instances of the same key | The map can grow without bound and leak memory and resources |
| One place to handle concurrency, retries, and shutdown | Lifetime is the process lifetime unless you build release logic |
| Callers need no wiring; any module can get an instance | Dependencies are invisible in constructor signatures, which hurts readability |

The central tension is between convenient sharing and explicit ownership. A Multiton makes sharing effortless because any code can call the accessor, and that same convenience is what makes the dependency invisible and the state global. If your application has a clear startup path, build the keyed map there and pass it to the code that needs it; you keep the one-per-key guarantee without the static accessor. Keep the classic Multiton for libraries and closed value sets, where there is no composition root to own the instances.

## Implementation notes

- **Store promises for asynchronous creation.** Caching the instance only after `await` lets concurrent callers create duplicates. Caching the promise immediately closes that window. Remove rejected promises so one transient failure is not cached forever.
- **Normalize keys.** `"usd"` and `"USD"` should map to one instance. For composite keys, build a canonical string (`${tenantId}:${region}`) because JavaScript `Map` compares object keys by reference.
- **Plan for release.** Provide `release(key)` and `releaseAll()` for tenant offboarding, graceful shutdown, and tests. For caches of instances that can be recreated, a [weak reference](https://en.wikipedia.org/wiki/Weak_reference) map (`WeakRef` plus `FinalizationRegistry`) lets unused instances be collected, though collection timing is not guaranteed.
- **Watch module duplication.** In Node.js, two copies of a package in `node_modules`, or a module loaded under both ESM and CommonJS, give you two maps and two "single" instances per key. If that matters, anchor the map on `globalThis` under a `Symbol.for` key.
- **Multi-threaded runtimes need locking.** In Java or C#, use a concurrent map with an atomic compute-if-absent operation (`ConcurrentHashMap.computeIfAbsent`, `ConcurrentDictionary.GetOrAdd` with `Lazy<T>` values) rather than check-then-put.
- **Hide the Multiton behind an interface for testability.** Consumers can depend on a `(region: Region) => Promise<Inventory>` function that is wired to `InventoryDb.forRegion` in production and to an in-memory fake in tests. That small seam removes most of the testing pain.
- **Do not confuse it with a cache.** A cache may hand out different instances over time as entries expire; a Multiton promises the same instance for the life of the key.

## Known uses

- Java's `java.util.Currency.getInstance` returns one `Currency` object per ISO 4217 code; its documentation states there is never more than one instance for a given currency.
- Python's `logging.getLogger(name)` returns the same logger object for every call with the same name, which is how separate modules share logging configuration.
- Java's `java.util.logging.Logger.getLogger(name)` and the SLF4J `LoggerFactory.getLogger` family follow the same named-instance approach.
- Java `enum` types are a compile-time Multiton: a fixed set of instances, one per constant, looked up by name with `valueOf`.

## Related patterns

- [Singleton](../singleton/): the special case with a single key. Multiton inherits all of Singleton's global-state concerns.
- [Flyweight](../flyweight/): also shares instances by key, but to reduce memory for many fine-grained immutable objects; the factory is an implementation detail, not a global access point.
- [Object Pool](../object-pool/): manages several interchangeable instances that are borrowed and returned; Multiton manages distinct instances identified by key.
- [Registry](../registry/): a well-known object for finding other objects; a Multiton is a registry that also owns creation of its entries.
- [Lazy Initialization](../lazy-initialization/): the usual way a Multiton creates each instance on first request.
- [Identity Map](../identity-map/): one in-memory object per database identity, scoped to a unit of work rather than the whole process.
- [Dependency Injection](../dependency-injection/): the usual alternative; an injected keyed map gives the same sharing without static access.
- [Factory Method](../factory-method/): the accessor is a factory method that sometimes returns an existing object instead of a new one.

## References and further reading

- Wikipedia, "Multiton pattern". <https://en.wikipedia.org/wiki/Multiton_pattern>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Singleton entry discusses a registry of singletons looked up by name, the root of this pattern.
- Wikipedia, "Singleton pattern". <https://en.wikipedia.org/wiki/Singleton_pattern>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Covers static factory methods that control instances and enum types as a fixed set of instances.
- Oracle, Java SE 21 API documentation, "Currency". <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Currency.html>
- Python Software Foundation, "logging: Logging facility for Python". <https://docs.python.org/3/library/logging.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. See "Registry" and "Identity Map". <https://martinfowler.com/eaaCatalog/registry.html>
- Mark Seemann and Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. Explains why ambient static access is a problem and how to manage lifetimes explicitly instead. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
