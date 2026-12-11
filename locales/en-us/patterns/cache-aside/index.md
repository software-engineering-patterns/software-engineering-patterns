---
title: Cache-Aside
slug: cache-aside
category: cloud
kind: pattern
summary: Let the application check a cache first, load from the data store on a miss and put the result in the cache, and invalidate cached entries when it changes the underlying data.
aliases:
  - Lazy loading cache
  - Look-aside cache
tags:
  - caching
  - performance
  - data
  - scalability
related:
  - read-through-cache
  - write-through-cache
  - write-behind-cache
  - materialized-view
  - request-coalescing
  - no-caching
  - lazy-load
  - busy-database
---

# Cache-Aside

## Summary

In Cache-Aside, the application owns the caching logic. To read, it looks in the cache; on a hit it uses the cached value, and on a miss it reads the data store, writes the value into the cache, and returns it. To write, it updates the data store and then removes (or updates) the cached entry. The cache never talks to the database on its own; it sits to the side of the data path, which is where the name comes from.

## Also known as

Lazy loading cache (the term AWS uses for this strategy), look-aside cache, demand-filled cache. The lazy-loading name refers to caching, not to the object-loading pattern [Lazy Load](../lazy-load/), although the idea is related.

## Intent

Improve read performance and reduce load on a data store by keeping frequently read data in a fast cache, loaded on demand, with the application controlling what is cached, for how long, and when it is invalidated.

## Problem

An online store's product page reads the product's name, description, price, images, and attributes from a relational database. Each page view runs three queries with joins. At normal traffic the database copes. During a holiday sale, traffic triples, and the same few hundred popular products are read thousands of times per second. Database CPU climbs to 95 percent, checkout queries (which also need the database) start timing out, and the team scales the database vertically at great expense, for data that changes a few times a day.

The data is read-heavy, rarely changes, and is the same for every visitor. Reading it from the system of record on every request is the [Busy Database](../busy-database/) problem in its plainest form. An in-memory store such as [Redis](https://en.wikipedia.org/wiki/Redis) or [Memcached](https://en.wikipedia.org/wiki/Memcached) could answer these reads in under a millisecond, but it does not know how to query the product database, and the team does not want to couple the cache product to their schema.

## Context and forces

- **Reads dominate.** Many data sets are read far more often than they are written.
- **The data store is the bottleneck.** It is slower, more expensive to scale, and shared with critical writes.
- **Freshness requirements vary.** Product descriptions can be a few minutes stale; stock levels and account balances often cannot.
- **Caches are not authoritative.** Cache nodes restart, evict entries under memory pressure, and can be unavailable.
- **Not everything is worth caching.** Most data is read rarely; filling the cache up front wastes memory.
- **Concurrency creates races.** Reads and writes interleave, and a careless order of operations leaves stale data in the cache.

## Solution

Put the caching logic in the application (or in a data-access layer it uses), around a cache that has no knowledge of the data store.

**Read path**

1. Look up the key in the cache.
2. On a hit, return the cached value.
3. On a miss, read from the data store, store the value in the cache with an expiration ([time to live](https://en.wikipedia.org/wiki/Time_to_live), or TTL), and return it.

**Write path**

1. Write the change to the data store.
2. Delete the cached entry, so the next read loads the fresh value.

Deleting rather than updating the cached entry is the usual choice: a delete is idempotent and cheap, and it avoids writing a value computed from a possibly concurrent, older read.

The participants are:

- **Application**: implements the read-through-on-miss and invalidate-on-write logic.
- **Cache**: a fast key-value store with expiration, such as Redis or Memcached, that knows nothing about the data store.
- **Data store**: the system of record.

Cache-Aside is one of several caching strategies, and the differences are about who does the loading and writing. In a [Read-Through Cache](../read-through-cache/), the cache itself loads missing entries from the data store through a configured loader, so the application only ever talks to the cache. In a [Write-Through Cache](../write-through-cache/), writes go through the cache, which writes to the store synchronously. In a [Write-Behind Cache](../write-behind-cache/), the cache writes to the store asynchronously later. Cache-Aside needs nothing from the cache beyond get, set, and delete, which is why it works with any cache product and is the most common choice. A [Materialized View](../materialized-view/) is different again: it is a precomputed, durable projection, not a transient copy loaded on demand.

## Structure

```mermaid
sequenceDiagram
    participant A as Application
    participant C as Cache
    participant D as Data store
    A->>C: GET product:v2:SKU-1042
    C-->>A: miss
    A->>D: SELECT product SKU-1042
    D-->>A: row
    A->>C: SET product:v2:SKU-1042 (TTL 10 min)
    Note over A,D: Later, a price change
    A->>D: UPDATE price for SKU-1042
    A->>C: DELETE product:v2:SKU-1042
```

The first read misses and populates the cache; subsequent reads hit until the entry expires or is deleted. A price change updates the database first, then deletes the entry, so the next read repopulates it with the new price. The TTL is the safety net: if an invalidation is lost, staleness is bounded by the TTL.

## Example

The catalog below wraps a database and a cache behind a small interface (adapt it to your Redis or Memcached client). It adds the details that make Cache-Aside work in production: a versioned key so a schema change does not read old shapes, TTL jitter so entries do not all expire at once, negative caching for products that do not exist, a fallback to the database when the cache is down, and coalescing of concurrent misses within one process.

```typescript
// product-catalog.ts
export interface Product {
  sku: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  imageUrls: string[];
}

export interface CacheClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface ProductDatabase {
  findBySku(sku: string): Promise<Product | null>;
  updatePrice(sku: string, priceCents: number): Promise<void>;
}

interface CacheEntry {
  product: Product | null; // null records "does not exist"
}

export interface CatalogOptions {
  ttlSeconds: number;
  negativeTtlSeconds: number;
  keyVersion: string;
}

const withJitter = (seconds: number) => Math.round(seconds * (0.9 + Math.random() * 0.2));

export class ProductCatalog {
  private readonly inFlight = new Map<string, Promise<Product | null>>();

  constructor(
    private readonly db: ProductDatabase,
    private readonly cache: CacheClient,
    private readonly options: CatalogOptions = { ttlSeconds: 600, negativeTtlSeconds: 30, keyVersion: "v2" },
  ) {}

  async getProduct(sku: string): Promise<Product | null> {
    const key = this.key(sku);
    const cached = await this.readCache(key);
    if (cached !== undefined) return cached;

    // Many requests for one hot key can miss at the same moment; load it once per process.
    const pending = this.inFlight.get(key);
    if (pending) return pending;
    const load = this.loadAndFill(sku, key).finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, load);
    return load;
  }

  async updatePrice(sku: string, priceCents: number): Promise<void> {
    await this.db.updatePrice(sku, priceCents); // the database is the source of truth
    try {
      await this.cache.delete(this.key(sku)); // invalidate; the next read reloads
    } catch (error) {
      console.error(`Cache invalidation failed for ${sku}; stale for up to ${this.options.ttlSeconds}s`, error);
    }
  }

  private key(sku: string): string {
    return `product:${this.options.keyVersion}:${sku}`;
  }

  private async readCache(key: string): Promise<Product | null | undefined> {
    try {
      const raw = await this.cache.get(key);
      return raw === null ? undefined : (JSON.parse(raw) as CacheEntry).product;
    } catch (error) {
      console.warn(`Cache read failed for ${key}; using the database`, error);
      return undefined;
    }
  }

  private async loadAndFill(sku: string, key: string): Promise<Product | null> {
    const product = await this.db.findBySku(sku);
    const ttl = product ? withJitter(this.options.ttlSeconds) : this.options.negativeTtlSeconds;
    const entry: CacheEntry = { product };
    try {
      await this.cache.set(key, JSON.stringify(entry), ttl);
    } catch (error) {
      console.warn(`Cache fill failed for ${key}`, error); // still return the data
    }
    return product;
  }
}
```

Using it looks like any repository. Callers do not know whether a value came from the cache.

```typescript
// product-page.ts
import { ProductCatalog, type CacheClient, type ProductDatabase } from "./product-catalog.js";

declare const productDb: ProductDatabase; // your SQL access layer
declare const redisCache: CacheClient;    // a thin adapter over your Redis client

const catalog = new ProductCatalog(productDb, redisCache);

export async function handleProductPage(sku: string): Promise<Response> {
  const product = await catalog.getProduct(sku);
  if (!product) return new Response("Not found", { status: 404 });
  return Response.json(product, { headers: { "cache-control": "public, max-age=60" } });
}

export async function handlePriceChange(sku: string, priceCents: number): Promise<void> {
  await catalog.updatePrice(sku, priceCents);
}
```

Stock levels are deliberately not in `Product`. They change with every order and must be accurate at checkout, so they are read from the inventory service directly. Deciding what *not* to cache is half of the design.

## When to use

- Data is read much more often than it is written, and the same items are read repeatedly.
- The cache product offers only get, set, and delete, with no built-in read-through or write-through support.
- The access pattern is unpredictable, so loading on demand beats preloading everything.
- Brief staleness, bounded by a TTL, is acceptable to the business.
- You want the system to keep working, more slowly, when the cache is unavailable.

## When to not use

- The data must be strongly consistent with the store on every read, such as balances or inventory reserved at checkout.
- The data set is small and static enough to load fully into memory at startup; a simple in-process copy is simpler.
- Writes are as frequent as reads, so entries are invalidated before they are reused.
- The cache serves as a session store or primary store for data that exists nowhere else; that is not caching.
- You want the cache to own loading so that every application gets identical behavior; a [Read-Through Cache](../read-through-cache/) centralizes that logic.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Works with any key-value cache; no cache-side integration | Every application path must implement the logic correctly |
| Only data that is actually read takes up cache memory | Every first read of an item, and every read after invalidation, is a slow miss |
| The system degrades to database speed when the cache fails | Races between reads and writes can leave stale entries until TTL |
| The application controls keys, TTLs, and serialization | Hot-key expiry can cause a stampede of identical database queries |
| Large reduction in database load for read-heavy data | Invalidation logic must reach every write path, including batch jobs |

The central tension is between freshness and load. Longer TTLs and broader caching cut database load and latency, and widen the window in which users see old data. Invalidation narrows the window, but only for writes that go through code that remembers to invalidate. Set TTLs from what the business can tolerate for each kind of data, invalidate on every write path you control, and treat the TTL as the guarantee for the ones you do not.

## Implementation notes

- **Know the stale-set race.** A reader misses and reads the old row; a writer updates the row and deletes the key; the reader then writes the old value into the cache. The TTL bounds this. Facebook's memcache paper describes "leases", tokens that let the cache reject such late sets, and the same mechanism throttles stampedes.
- **Prevent stampedes.** When a hot key expires, many requests miss at once. Coalesce misses per process, as above, add TTL jitter, and for very hot keys consider refreshing early in the background. The general technique is [Request Coalescing](../request-coalescing/); see also [cache stampede](https://en.wikipedia.org/wiki/Cache_stampede).
- **Cache negative results briefly.** Without it, requests for nonexistent keys always hit the database, which attackers can exploit.
- **Version your keys.** Include a schema version in the key so a deployment that changes the cached shape does not read old entries.
- **Prefer delete over set on writes.** Setting the new value from the writer risks overwriting a fresher value from a concurrent writer.
- **Watch the hit ratio.** Emit hits, misses, and fill errors. A low hit ratio means you are paying for a cache that does little.
- **Do not cache without measuring.** The opposite failure, [No Caching](../no-caching/), is real, but so is a cache that adds latency and inconsistency for data that was never a bottleneck.

## Known uses

- Facebook ran memcached as a "demand-filled look-aside cache" in front of MySQL, deleting keys after database writes, as described by Nishtala and colleagues at NSDI 2013.
- AWS documents this strategy for Amazon ElastiCache under the name lazy loading, alongside write-through.
- The Azure Architecture Center describes it as a standard pattern for Azure Cache for Redis.
- Spring Framework's caching annotations (`@Cacheable` and `@CacheEvict`) implement Cache-Aside declaratively around method calls.

## Related patterns

- [Read-Through Cache](../read-through-cache/): the cache loads missing entries itself, so the application only talks to the cache.
- [Write-Through Cache](../write-through-cache/): writes go through the cache to the store synchronously, keeping the cache fresh at write time.
- [Write-Behind Cache](../write-behind-cache/): writes are buffered in the cache and flushed to the store later.
- [Materialized View](../materialized-view/): a durable, precomputed read model rather than a transient, on-demand copy.
- [Request Coalescing](../request-coalescing/): merges concurrent identical requests, the main defense against stampedes on a miss.
- [Lazy Load](../lazy-load/): the object-level idea of loading data only when it is first needed.
- [No Caching](../no-caching/): the anti-pattern that Cache-Aside most often fixes.
- [Busy Database](../busy-database/): the symptom that usually prompts adding a cache.

## References and further reading

- Microsoft, "Cache-Aside pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Microsoft, "Caching guidance", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Rajesh Nishtala and colleagues, "Scaling Memcache at Facebook", 10th USENIX Symposium on Networked Systems Design and Implementation (NSDI 13), 2013. <https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala>
- Amazon Web Services, "Caching strategies", Amazon ElastiCache documentation. <https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. <https://dataintensive.net/>
- Wikipedia, "Cache (computing)". <https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia, "Cache stampede". <https://en.wikipedia.org/wiki/Cache_stampede>
