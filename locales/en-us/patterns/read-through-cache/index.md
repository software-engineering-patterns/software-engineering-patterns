---
title: Read-Through Cache
slug: read-through-cache
category: data
kind: pattern
summary: Put a cache in front of a data store so that callers only ever ask the cache, and the cache itself loads missing entries from the store.
aliases:
  - Loading cache
  - Self-populating cache
tags:
  - caching
  - performance
  - data-access
  - scalability
related:
  - cache-aside
  - write-through-cache
  - write-behind-cache
  - request-coalescing
  - lazy-load
  - materialized-view
  - no-caching
  - busy-database
---

# Read-Through Cache

## Summary

A read-through cache sits between your application and a slower data store, and it owns the job of filling itself. Callers ask the cache for a key; on a hit they get the cached value, and on a miss the cache calls a loader you configured, stores the result, and returns it. Application code never talks to the database for those reads, so the caching policy lives in one place instead of being repeated at every call site.

## Also known as

Loading cache (the name used by Caffeine and Guava in the Java world), self-populating cache. Some vendor documentation simply says "read-through" as a property of a caching product rather than as a pattern name.

## Intent

Make cached reads look like plain reads. Move the "check the cache, load on miss, store the result" logic out of the application and into the cache, so it is written once, behaves the same everywhere, and can add protections such as collapsing concurrent loads for the same key.

## Problem

Picture a product catalog service for an online store. Every product page, search result card, and cart line needs product details: name, price, images, stock badge. The details live in a relational database, and a single product lookup joins four tables and takes around 15 ms. Product pages are hot: a few thousand products get most of the traffic, and a flash sale can send 20,000 requests per second at a single item.

The team adds caching the obvious way. In the product controller, someone writes "look in Redis, if missing query the database, then put it in Redis". A month later the cart service needs product details, so a second developer copies that block and changes the key format slightly. The recommendation widget gets a third copy with a different [time to live](https://en.wikipedia.org/wiki/Time_to_live) (TTL). Now there are three key formats for the same product, three TTLs, and three ways of handling "product not found". When a flash sale starts, the cache entry for the featured product expires, and 400 concurrent requests all miss at the same instant and all run the 15 ms query together. The database CPU spikes and the sale page stalls.

Nothing here is exotic. The [cache](https://en.wikipedia.org/wiki/Cache_(computing)) logic was simply scattered across callers, and each copy had its own gaps.

## Context and forces

- **Reads vastly outnumber writes.** Product details, user profiles, configuration, and reference data are read thousands of times per change.
- **The source is slower or more expensive than the cache.** A database query, a remote API call, or a computation costs far more than a memory lookup.
- **Consistency of the caching policy matters.** Key formats, TTLs, and handling of missing data should not depend on which developer wrote the call site.
- **Concurrent misses are dangerous.** When a hot entry expires, many callers can miss together and stampede the source.
- **Some staleness is acceptable, within limits.** A product name can be a minute old; an account balance usually cannot.
- **The loader must be expressible as a function of the key.** The cache can only load what it can compute from the key alone.

## Solution

Give the cache a loader: a function from key to value that knows how to fetch from the system of record. Callers only call `cache.get(key)`. The cache checks its own storage; on a hit it returns the value, and on a miss it invokes the loader, stores the result with a TTL, and returns it.

The participants are:

- **Client**: application code that needs a value by key and calls only the cache.
- **Read-through cache**: holds entries, decides hits and misses, enforces TTL and size limits, and coordinates loads.
- **Loader**: the function or object that reads a value from the system of record. It is configured once, when the cache is built.
- **System of record**: the database or service that owns the data.

Two refinements turn a naive read-through cache into a good one. First, **load coalescing**: if a load for a key is already in flight, later callers wait for the same promise instead of starting their own. That is [Request Coalescing](../request-coalescing/) applied inside the cache, and it removes the stampede in the problem above. Second, **negative caching**: when the source reports "not found", remember that for a short time, so a bot probing nonexistent product IDs cannot turn every request into a database query.

The difference from [Cache-Aside](../cache-aside/) is about who does the work. In cache-aside, the application checks the cache, queries the database on a miss, and writes the result back. In read-through, the application hands the cache a loader once and never sees the miss path again. The data flow is the same; the responsibility moves.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant RC as Read-through cache
    participant L as Loader
    participant DB as System of record
    C->>RC: get(productId)
    alt entry present and fresh
        RC-->>C: cached value
    else miss or expired
        RC->>L: load(productId)
        L->>DB: SELECT ... WHERE id = ?
        DB-->>L: row
        L-->>RC: value
        RC->>RC: store with TTL
        RC-->>C: value
    end
```

The client never sees the loader or the database. On a hit the cache answers alone. On a miss it delegates to the loader, stores what comes back, and answers. If a second client asks for the same key while the load is still running, the cache hands it the same pending result rather than calling the loader again.

## Example

This TypeScript cache keeps entries in memory with a TTL, evicts the least recently used entry when full, coalesces concurrent loads, caches "not found" briefly, and lets writers invalidate a key safely even while a load is in flight.

```typescript
export interface CacheLoader<K, V> {
  load(key: K): Promise<V | undefined>;
}

export interface ReadThroughOptions<K> {
  ttlMs: number;
  negativeTtlMs: number; // how long to remember "not found"
  maxEntries: number;
  keyOf: (key: K) => string;
  now?: () => number;
}

interface Entry<V> {
  value: V | undefined;
  expiresAt: number;
}

export class ReadThroughCache<K, V> {
  private readonly entries = new Map<string, Entry<V>>();
  private readonly inFlight = new Map<string, Promise<V | undefined>>();
  private readonly now: () => number;
  readonly stats = { hits: 0, misses: 0, loads: 0 };

  constructor(
    private readonly loader: CacheLoader<K, V>,
    private readonly options: ReadThroughOptions<K>,
  ) {
    this.now = options.now ?? Date.now;
  }

  async get(key: K): Promise<V | undefined> {
    const id = this.options.keyOf(key);
    const entry = this.entries.get(id);
    if (entry && entry.expiresAt > this.now()) {
      this.entries.delete(id); // move to the most recently used position
      this.entries.set(id, entry);
      this.stats.hits++;
      return entry.value;
    }

    this.stats.misses++;
    const pending = this.inFlight.get(id);
    if (pending) return pending;

    this.stats.loads++;
    const load: Promise<V | undefined> = this.loader
      .load(key)
      .then((value) => {
        // Skip the store if the key was invalidated while we were loading.
        if (this.inFlight.get(id) === load) this.store(id, value);
        return value;
      })
      .finally(() => {
        if (this.inFlight.get(id) === load) this.inFlight.delete(id);
      });
    this.inFlight.set(id, load);
    return load;
  }

  invalidate(key: K): void {
    const id = this.options.keyOf(key);
    this.entries.delete(id);
    this.inFlight.delete(id);
  }

  private store(id: string, value: V | undefined): void {
    const ttl = value === undefined ? this.options.negativeTtlMs : this.options.ttlMs;
    this.entries.delete(id);
    this.entries.set(id, { value, expiresAt: this.now() + ttl });
    while (this.entries.size > this.options.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}
```

The loader is the only code that knows about SQL. Everything else in the service asks the cache.

```typescript
interface Product {
  id: string;
  name: string;
  priceCents: number;
  inStock: boolean;
}

interface Db {
  queryOne<T>(sql: string, params: unknown[]): Promise<T | undefined>;
}

class ProductLoader implements CacheLoader<string, Product> {
  constructor(private readonly db: Db) {}

  load(productId: string): Promise<Product | undefined> {
    return this.db.queryOne<Product>(
      `SELECT p.id, p.name, pr.amount_cents AS "priceCents", s.on_hand > 0 AS "inStock"
         FROM products p
         JOIN prices pr ON pr.product_id = p.id AND pr.currency = 'USD'
         JOIN stock s ON s.product_id = p.id
        WHERE p.id = $1`,
      [productId],
    );
  }
}

export function createProductCache(db: Db) {
  return new ReadThroughCache<string, Product>(new ProductLoader(db), {
    ttlMs: 60_000,
    negativeTtlMs: 5_000,
    maxEntries: 50_000,
    keyOf: (id) => `product:v2:${id}`,
  });
}

// In a request handler:
export async function productPage(products: ReadThroughCache<string, Product>, id: string) {
  const product = await products.get(id);
  if (!product) return { status: 404 as const };
  return { status: 200 as const, body: product };
}
```

When the flash sale starts and 400 requests miss on the same product, `stats.loads` goes up by one, not 400. The key prefix `product:v2:` exists so that a change to the `Product` shape can be rolled out under a new prefix instead of reading old, incompatible entries.

## When to use

- Data is read far more often than it changes, and a bounded amount of staleness is acceptable.
- Many call sites read the same kind of data by key, and you want one caching policy for all of them.
- Hot keys can receive bursts of concurrent requests, so coalescing loads protects the source.
- The value can be computed from the key alone: an ID lookup, a configuration key, a rendered fragment.
- You use a caching library or product that supports loaders natively, so the pattern costs you almost nothing.

## When to not use

- The data must always be current, such as account balances, inventory counts at the moment of reservation, or permission checks after revocation.
- Each read is unique (ad hoc reports, one-off queries), so the hit rate would be near zero.
- Loading needs context the key does not carry, such as the caller's permissions or a request-specific filter. Put that context in the key or use explicit [Cache-Aside](../cache-aside/) logic.
- The source is already fast enough. Adding a cache adds a consistency problem without a performance win.
- You need the cache to reflect writes immediately. Pair it with [Write-Through Cache](../write-through-cache/) or invalidation on write, or do not cache.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One caching policy in one place, instead of copies at every call site | Reads can return stale data until the TTL expires or someone invalidates |
| Callers stay simple: `get(key)` and nothing else | The first request for each key still pays the full load cost |
| Natural home for load coalescing and negative caching | Loader errors surface through the cache, which makes failures less obvious |
| Easy to swap the backing store or add metrics | The cache must be able to reach the source, coupling it to data access code |
| Works well with in-process and remote caches alike | A cold cache after a deploy or restart sends a burst of loads to the source |

The central tension is freshness against load. A long TTL keeps the source quiet and the hit rate high, and serves older data. A short TTL keeps data fresh, and sends more misses to the database. Pick the TTL per kind of data from how stale it may be, not from a global default, and pair read-through with explicit invalidation (or a write-through path) for data that users change and expect to see immediately.

## Implementation notes

- **Coalesce loads.** Without it, a read-through cache has the same [cache stampede](https://en.wikipedia.org/wiki/Cache_stampede) problem as naive cache-aside. Remote caches can coalesce per process; for cross-process protection, add a short lock or "stale while revalidate" behavior.
- **Decide what to do when the loader fails.** Usually you should not cache the error. Some systems serve the expired entry as a [Fallback](../fallback/) when the source is down, which is often better than an error page.
- **Cache "not found", briefly.** Negative entries with a short TTL defend against enumeration and against bugs that request missing keys in a loop.
- **Version your keys.** Put a schema version in the key so a deploy that changes the value shape does not read old entries.
- **Bound the size.** An unbounded in-memory cache is a memory leak with good intentions. Use least-recently-used (LRU) or a smarter admission policy.
- **Watch the hit rate.** Export hits, misses, and load latency. A hit rate that drops after a deploy usually means a key format changed.
- **Batch loads where possible.** Libraries such as Caffeine let a loader implement a bulk `loadAll`, so a page showing 40 products issues one query instead of 40.
- **Test with an injectable clock**, as the `now` option allows, so expiry tests do not sleep.

## Known uses

- Caffeine and Guava: a `LoadingCache` is built with a `CacheLoader` and calls it on a miss.
- Ehcache and other JSR 107 (JCache) implementations support read-through through a configured `CacheLoader`.
- Amazon DynamoDB Accelerator (DAX) is a read-through and write-through cache in front of DynamoDB tables: clients call DAX with the DynamoDB API, and DAX fetches from the table on a miss.
- Content delivery networks behave as read-through caches for HTTP: a miss at the edge fetches from the origin and stores the response.
- Operating system page caches read through to disk when a file page is not in memory.

## Related patterns

- [Cache-Aside](../cache-aside/): the same data flow, with the application performing the load instead of the cache.
- [Write-Through Cache](../write-through-cache/): the write-side companion that updates the cache as data is written, keeping read-through entries fresh.
- [Write-Behind Cache](../write-behind-cache/): the asynchronous write-side companion, trading durability for write latency.
- [Request Coalescing](../request-coalescing/): the technique that stops concurrent misses from stampeding the source.
- [Lazy Load](../lazy-load/): the object-level idea of loading data only when it is first needed.
- [Materialized View](../materialized-view/): precomputes read models ahead of time instead of loading on demand.
- [Busy Database](../busy-database/) and [No Caching](../no-caching/): the anti-patterns that a read-through cache often fixes.

## References and further reading

- Amazon Web Services, "Caching Best Practices". Covers lazy caching, write-through, and TTLs. <https://aws.amazon.com/caching/best-practices/>
- Amazon Web Services, "Caching strategies for Memcached", Amazon ElastiCache User Guide. <https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Amazon Web Services, "DAX and DynamoDB consistency models", Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.consistency.html>
- Microsoft, "Caching guidance", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Microsoft, "Cache-Aside pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Ben Manes, Caffeine wiki, "Population". <https://github.com/ben-manes/caffeine/wiki/Population>
- Ehcache 3.10 documentation, "Cache Loaders and Writers". <https://www.ehcache.org/documentation/3.10/writers.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Wikipedia, "Cache (computing)". <https://en.wikipedia.org/wiki/Cache_(computing)>
