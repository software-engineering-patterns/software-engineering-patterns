---
title: Write-Through Cache
slug: write-through-cache
category: data
kind: pattern
summary: Every write goes to the system of record and to the cache in the same synchronous operation, so the cache never holds data older than the last successful write.
aliases:
  - Write-through caching
tags:
  - caching
  - consistency
  - data-access
  - performance
related:
  - read-through-cache
  - write-behind-cache
  - cache-aside
  - optimistic-concurrency-control
  - materialized-view
  - change-data-capture
---

# Write-Through Cache

## Summary

In a write-through cache, a write is not finished until both the system of record and the cache hold the new value. The caller waits for the database write, then the cache is updated with what was actually stored, and only then does the write return. Reads that follow find fresh data in the cache, at the price of slower writes and a cache that fills with data that may never be read.

## Also known as

Write-through caching. In hardware, the same term names a policy where a [CPU cache](https://en.wikipedia.org/wiki/CPU_cache) forwards every store to main memory immediately, as opposed to a write-back cache.

## Intent

Keep a cache consistent with its backing store on every write, so readers can trust cached values without short TTLs or a separate invalidation mechanism, while the system of record remains the durable copy.

## Problem

Consider a checkout service that reads the customer profile (shipping address, loyalty tier, saved payment method token) on every cart view and every checkout step. Profiles are cached with [Cache-Aside](../cache-aside/) and a 10-minute TTL to keep the database quiet.

A customer moves house. She updates her shipping address in the account page, then immediately goes back to her cart and checks out. The checkout service reads the profile from the cache, still sees the old address, and ships the order to her former apartment. Support gets a ticket, and the team shortens the TTL to 30 seconds. The database load triples, and the bug still happens, just less often.

The team then tries "delete the cache entry after updating the database". That mostly works, until a race shows up: a reader misses, loads the old row, gets delayed by a garbage collection pause, the writer updates the database and deletes the key, and then the delayed reader writes the old row back into the cache. The stale address is now cached for another 10 minutes.

What the team wants is simple to say: after a write succeeds, the cache should contain the new value. That is what write-through promises.

## Context and forces

- **Users read their own writes.** After someone changes something, the next screen must show the change.
- **Reads dominate, but writes matter.** The cache exists to absorb reads, and the data still changes often enough that staleness is visible.
- **The system of record must stay authoritative and durable.** Losing a write because only the cache had it is unacceptable here.
- **Write latency has some slack.** Adding a cache update to each write, typically a millisecond or two, is affordable.
- **Concurrent writers exist.** Two updates to the same key can race, and the cache must not end up with the older one.
- **The cache can fail independently.** A cache outage must not corrupt data or silently leave stale entries for hours.

## Solution

Route every write for cached data through a single component that writes to the system of record first and then updates the cache with the stored result, synchronously, before reporting success.

The participants are:

- **Client**: code that writes and reads the data.
- **Write-through cache** (or a repository wrapping one): the only path for writes. It calls the store, then updates the cache.
- **System of record**: the database that commits the write and assigns a version or timestamp.
- **Cache store**: the in-memory or remote cache holding entries by key.

A few rules make the pattern safe in practice:

1. **Write the store first.** If the database write fails, the cache is untouched and the caller sees the error. Writing the cache first would let readers see data that never committed.
2. **Cache what the store returned.** Use the persisted record, including server-assigned fields such as the version number and `updatedAt`, not the request payload.
3. **Never let an older version overwrite a newer one.** Two writers can commit in one order and reach the cache in the other. A version check on the cache update prevents that.
4. **If the cache update fails, delete the key.** A missing entry costs one load; a stale entry costs a wrong answer.

Write-through handles only the write side. Reads still need a policy for misses, which is why it is almost always paired with a [Read-Through Cache](../read-through-cache/) or cache-aside reads. Compare it with [Write-Behind Cache](../write-behind-cache/), which acknowledges the write once the cache has it and updates the store later: faster writes, weaker durability. Write-through keeps durability and pays in latency.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant WT as Write-through cache
    participant DB as System of record
    participant K as Cache store
    C->>WT: save(profile change)
    WT->>DB: UPDATE ... RETURNING version
    DB-->>WT: stored record (version 8)
    WT->>K: set if newer (version 8)
    K-->>WT: ok
    WT-->>C: stored record
    C->>WT: get(customerId)
    WT->>K: get
    K-->>WT: version 8
    WT-->>C: fresh profile
```

The client sees one operation. Internally the database commits first and hands back the stored record with its new version. The cache update uses that record and refuses to replace a newer version. A read right after the write is a cache hit with the new data.

## Example

The cache store interface includes a conditional set. For an in-process cache it is a simple comparison; for a remote cache such as Redis you would implement it atomically, for example with a small server-side script that compares versions before writing.

```typescript
export interface Versioned {
  version: number;
}

export interface CacheStore<V extends Versioned> {
  get(key: string): Promise<V | undefined>;
  setIfNewer(key: string, value: V, ttlMs: number): Promise<boolean>;
  delete(key: string): Promise<void>;
}

export class InMemoryCacheStore<V extends Versioned> implements CacheStore<V> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  async get(key: string): Promise<V | undefined> {
    const entry = this.entries.get(key);
    if (!entry || entry.expiresAt <= this.now()) return undefined;
    return entry.value;
  }

  async setIfNewer(key: string, value: V, ttlMs: number): Promise<boolean> {
    const current = await this.get(key);
    if (current && current.version >= value.version) return false;
    this.entries.set(key, { value, expiresAt: this.now() + ttlMs });
    return true;
  }

  async delete(key: string): Promise<void> {
    this.entries.delete(key);
  }
}
```

The repository is the only write path for customer profiles. It writes the database, then the cache, and degrades to "delete" if the cache misbehaves.

```typescript
export interface CustomerProfile extends Versioned {
  customerId: string;
  shippingAddress: { line1: string; city: string; postalCode: string; country: string };
  loyaltyTier: "standard" | "silver" | "gold";
  updatedAt: string;
}

export type ProfileChange = Partial<Pick<CustomerProfile, "shippingAddress" | "loyaltyTier">>;

export interface ProfileTable {
  find(customerId: string): Promise<CustomerProfile | undefined>;
  // Applies the change with optimistic locking and returns the stored row.
  update(customerId: string, change: ProfileChange, expectedVersion: number): Promise<CustomerProfile>;
}

export class CustomerProfileRepository {
  private readonly ttlMs = 30 * 60_000;

  constructor(
    private readonly table: ProfileTable,
    private readonly cache: CacheStore<CustomerProfile>,
    private readonly onCacheError: (error: unknown) => void = console.warn,
  ) {}

  private key(customerId: string): string {
    return `customer-profile:v1:${customerId}`;
  }

  async get(customerId: string): Promise<CustomerProfile | undefined> {
    const key = this.key(customerId);
    const cached = await this.cache.get(key).catch(() => undefined);
    if (cached) return cached;
    const row = await this.table.find(customerId);
    if (row) await this.cache.setIfNewer(key, row, this.ttlMs).catch(this.onCacheError);
    return row;
  }

  async update(customerId: string, change: ProfileChange, expectedVersion: number): Promise<CustomerProfile> {
    const stored = await this.table.update(customerId, change, expectedVersion); // system of record first
    const key = this.key(customerId);
    try {
      await this.cache.setIfNewer(key, stored, this.ttlMs);
    } catch (error) {
      this.onCacheError(error);
      await this.cache.delete(key).catch(this.onCacheError); // a miss is better than a stale hit
    }
    return stored;
  }
}

// Usage in the account page handler and in checkout:
export async function changeAddress(
  profiles: CustomerProfileRepository,
  customerId: string,
  address: CustomerProfile["shippingAddress"],
  expectedVersion: number,
) {
  const saved = await profiles.update(customerId, { shippingAddress: address }, expectedVersion);
  return { version: saved.version, address: saved.shippingAddress };
}

export async function shippingAddressForCheckout(profiles: CustomerProfileRepository, customerId: string) {
  const profile = await profiles.get(customerId);
  if (!profile) throw new Error(`No profile for customer ${customerId}`);
  return profile.shippingAddress; // fresh, because every update wrote through
}
```

The `expectedVersion` argument is [Optimistic Concurrency Control](../optimistic-concurrency-control/) on the database side; the version it produces is what lets `setIfNewer` order cache updates correctly. The read path also uses `setIfNewer`, which closes the race from the problem statement: a delayed reader holding version 7 cannot overwrite the version 8 the writer just cached.

## When to use

- Users expect to see their own changes immediately, and you want to keep serving those reads from the cache.
- Writes are much less frequent than reads, so the extra work per write is a small cost overall.
- All writes to the cached data go through code you control, so you can guarantee they pass through the cache.
- The data has a natural version, sequence number, or update timestamp you can use to order cache updates.
- You need the system of record to stay the durable, authoritative copy at all times.

## When to not use

- Write latency is critical and every millisecond on the write path matters. Consider [Write-Behind Cache](../write-behind-cache/) if you can tolerate the durability risk.
- Data is written much more than it is read, such as logs, metrics, or audit trails. You would fill the cache with entries nobody reads.
- Other systems write to the same tables directly (batch jobs, admin SQL, another service). Their writes bypass the cache; use [Change Data Capture](../change-data-capture/) to update or invalidate it instead.
- The value cached is a derived view over many rows, so one write would need to recompute many entries. A [Materialized View](../materialized-view/) fits better.
- A short TTL on cache-aside reads already gives acceptable freshness. Simpler wins.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Reads after writes see the new value, with no TTL wait | Every write pays for the cache update as well as the database write |
| The system of record stays durable and authoritative | Cache fills with written data that may never be read (write amplification) |
| Fewer misses after updates, since the cache is refreshed rather than emptied | Only covers writes that go through the cache; out-of-band writes leave stale entries |
| Simple mental model: the cache mirrors the last successful write | Dual writes are not atomic: a crash between the two steps can leave the old value cached until TTL |
| Pairs naturally with read-through for a complete caching layer | Concurrent writers need versioning to keep cache order correct |

The central tension is between freshness and the cost of keeping two copies in step without a shared transaction. Write-through gets close to "the cache always matches the database", but the two writes are still separate operations, so a crash or network failure between them leaves a window. Keep a TTL as a safety net, delete on cache errors, order updates by version, and for data written outside your service, add change data capture rather than trusting every writer to remember the cache.

## Implementation notes

- **Order matters: database, then cache.** Updating the cache first exposes uncommitted data, and a failed commit leaves a lie in the cache.
- **Keep a TTL anyway.** Write-through reduces staleness but does not eliminate it. A TTL bounds the damage from a missed update.
- **Use atomic conditional sets in remote caches.** A read-compare-write from the client is racy across processes. Do the comparison inside the cache server.
- **Consider "update" versus "invalidate".** Deleting the key on write (write-invalidate) is simpler and avoids caching data that is never read, at the cost of a miss on the next read. Write-through updates in place. Many teams start with invalidation and move to write-through for hot keys.
- **Decide whether to cache on every write or only hot keys.** For large datasets, only update entries that are already cached, to avoid write amplification.
- **Test the failure paths.** Simulate a cache timeout after a successful commit and check that the key ends up deleted, not stale.

## Known uses

- Amazon DynamoDB Accelerator (DAX) describes itself as a write-through cache: writes go to DynamoDB synchronously, and the item cache is updated afterward.
- Amazon ElastiCache documentation describes write-through as one of its two main caching strategies, alongside lazy loading.
- JCache (JSR 107) implementations such as Ehcache support write-through through a configured `CacheWriter` or `CacheLoaderWriter`.
- Hazelcast's `MapStore` runs in write-through mode when its write delay is zero.
- CPU caches in many processor designs offer write-through as an alternative to write-back for some memory regions.

## Related patterns

- [Read-Through Cache](../read-through-cache/): the usual read-side partner; together they form a complete caching layer.
- [Write-Behind Cache](../write-behind-cache/): acknowledges writes from the cache and persists later; faster, with a durability risk write-through avoids.
- [Cache-Aside](../cache-aside/): the application manages the cache directly, typically invalidating on write rather than writing through.
- [Optimistic Concurrency Control](../optimistic-concurrency-control/): supplies the version numbers that keep concurrent cache updates in order.
- [Change Data Capture](../change-data-capture/): updates or invalidates caches from the database log, catching writes that bypass the application.
- [Materialized View](../materialized-view/): for derived read models that one write cannot refresh cheaply.

## References and further reading

- Amazon Web Services, "Caching strategies for Memcached", Amazon ElastiCache User Guide. Compares lazy loading and write-through. <https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Amazon Web Services, "Caching Best Practices". <https://aws.amazon.com/caching/best-practices/>
- Amazon Web Services, "DAX and DynamoDB consistency models", Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.consistency.html>
- Microsoft, "Caching guidance", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Ehcache 3.10 documentation, "Cache Loaders and Writers". <https://www.ehcache.org/documentation/3.10/writers.html>
- Hazelcast documentation, "Working with External Data" (MapStore). <https://docs.hazelcast.com/hazelcast/latest/mapstore/working-with-external-data>
- John L. Hennessy and David A. Patterson, *Computer Architecture: A Quantitative Approach*, Morgan Kaufmann. The standard treatment of write-through and write-back policies in hardware caches.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Wikipedia, "Cache (computing)", section on writing policies. <https://en.wikipedia.org/wiki/Cache_(computing)>
