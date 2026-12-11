---
title: Request Coalescing
slug: request-coalescing
category: resilience
kind: pattern
summary: When many callers ask for the same thing at the same time, make one call to the backend and share its result with all of them.
aliases:
  - Request Collapsing
  - Single Flight
  - Request Deduplication
tags:
  - caching
  - concurrency
  - load-reduction
  - cache-stampede
related:
  - cache-aside
  - read-through-cache
  - memoization
  - request-batch
  - hedged-requests
  - load-shedding
  - retry-storm
---

# Request Coalescing

## Summary

Request coalescing merges identical requests that are in flight at the same moment into a single call. The first caller for a given key does the work; everyone who asks for the same key while that work is running waits for it and receives the same result. It is the standard defense against a [cache stampede](https://en.wikipedia.org/wiki/Cache_stampede), where a popular cache entry expires and hundreds of requests hit the database at once.

## Also known as

Request Collapsing (the usual term in content delivery networks), Single Flight (after Go's `singleflight` package), Request Deduplication, and, in the caching literature, cache locking or the dogpile lock.

## Intent

Ensure that, for any given key, at most one expensive computation or backend call is in progress at a time, and that every concurrent caller for that key shares its outcome, so load on the backend depends on the number of distinct keys rather than on the number of callers.

## Problem

An online store caches each product's price and stock for 30 seconds. The home page features a flash sale item, and 2,000 requests per second ask for it. While the entry is cached, the database never sees those requests.

Then the entry expires. In the 80 ms it takes to query the database and refill the cache, around 160 requests arrive, find the cache empty, and each one queries the database for the same row. The database, sized for the usual trickle of cache misses, suddenly has 160 identical queries for the hottest row in the system. They contend for the same locks and pages, so each takes longer than 80 ms, which means more requests arrive during the gap, which means more identical queries. This feedback loop is a classic [thundering herd](https://en.wikipedia.org/wiki/Thundering_herd_problem).

The same thing happens without a cache. A service that has just restarted, a configuration file fetched by every worker at startup, an authentication token that every request refreshes when it expires: whenever many concurrent callers want the same expensive result at the same time, doing the work once per caller is wasteful at best and an outage at worst.

## Context and forces

- **Popularity is skewed.** A small number of keys get most of the traffic, so expirations of those keys cause the biggest bursts.
- **Backends are sized for averages.** Caches hide the true read load, and the backend cannot absorb it when the cache stops helping.
- **Results for the same key are interchangeable.** If two callers ask for product 42 within the same few milliseconds, either one would be satisfied with the other's answer.
- **Waiting is cheaper than duplicating.** A caller that waits 80 ms for an in-flight result is better off than one that starts its own 200 ms query against a struggling database.
- **Failures are shared too.** If the single call fails, every waiting caller fails with it, unless you plan otherwise.
- **Callers have different deadlines and cancellations.** One impatient caller should not cancel the shared work for everyone else.

## Solution

Keep a table of in-flight operations, keyed by whatever identifies an equivalent request. When a call arrives:

1. If the table already holds an in-flight operation for this key, attach to it and wait for its result.
2. Otherwise, start the operation, store its pending result in the table, and wait for it like everyone else.
3. When the operation completes, successfully or not, remove it from the table and deliver the outcome to every waiter.

The table only holds work that is currently running. It is not a cache: once the operation finishes, the next caller starts a fresh one. That is why coalescing pairs so naturally with [Cache-Aside](../cache-aside/) or [Read-Through Cache](../read-through-cache/). The cache absorbs repeated requests over time, and coalescing absorbs concurrent requests during the moment the cache is empty.

The participants are:

- **Callers**: many concurrent requests that want the same result.
- **Coalescer**: the in-flight table and the logic that attaches callers to existing work.
- **Key function**: maps a request to an identity; two requests with the same key must be fully interchangeable.
- **Loader**: the expensive operation, such as a database query or upstream HTTP call.

In a single process, the in-flight table is just a map of promises. Across a fleet of servers, each instance coalesces its own callers, which already reduces load from "number of requests" to "number of instances". For stricter control, use a distributed lock or a lease in the shared cache, as in Facebook's memcache leases, so that only one instance in the fleet refills a given key.

## Structure

```mermaid
sequenceDiagram
    participant C1 as Caller 1
    participant C2 as Caller 2
    participant C3 as Caller 3
    participant K as Coalescer
    participant DB as Database
    C1->>K: get(price:42)
    K->>DB: SELECT ... WHERE sku = 42
    C2->>K: get(price:42)
    Note over K: already in flight, attach
    C3->>K: get(price:42)
    Note over K: already in flight, attach
    DB-->>K: row
    K-->>C1: price
    K-->>C2: same price
    K-->>C3: same price
    Note over K: remove price:42 from in-flight table
```

Caller 1 finds nothing in flight for `price:42`, so the coalescer starts the query. Callers 2 and 3 arrive before it finishes and attach to the same pending result. The database runs one query; three callers get answers; the in-flight entry is removed as soon as the result is delivered.

## Example

This TypeScript coalescer keeps a map of pending promises. It lets each caller apply its own `AbortSignal` without canceling the shared work, and it reports whether a result was shared, which is useful for metrics.

```typescript
export interface CoalescedResult<T> {
  value: T;
  shared: boolean; // true if this caller joined someone else's call
}

export class RequestCoalescer<T> {
  private readonly inFlight = new Map<string, Promise<T>>();

  constructor(private readonly onShared?: (key: string) => void) {}

  async run(
    key: string,
    loader: () => Promise<T>,
    signal?: AbortSignal,
  ): Promise<CoalescedResult<T>> {
    let pending = this.inFlight.get(key);
    const shared = pending !== undefined;

    if (pending === undefined) {
      pending = loader().finally(() => this.inFlight.delete(key));
      this.inFlight.set(key, pending);
    } else {
      this.onShared?.(key);
    }

    const value = await (signal ? raceAbort(pending, signal) : pending);
    return { value, shared };
  }

  get size(): number {
    return this.inFlight.size;
  }
}

/** Stop waiting when the caller aborts, without canceling the shared work. */
function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}
```

Here it is protecting a product price lookup. A cache sits in front, and coalescing guards the miss path so that an expired hot key triggers one database query per instance.

```typescript
interface PriceQuote { sku: string; priceCents: number; currency: string; asOf: string }

interface Cache {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

interface PriceRepository {
  findCurrentPrice(sku: string): Promise<PriceQuote | undefined>;
}

export class PriceService {
  private readonly coalescer = new RequestCoalescer<PriceQuote | undefined>((key) =>
    metrics.increment("price.coalesced", { cache: key.split(":")[0] }),
  );

  constructor(private readonly cache: Cache, private readonly repository: PriceRepository) {}

  async getPrice(sku: string, signal?: AbortSignal): Promise<PriceQuote | undefined> {
    const cacheKey = `price:v2:${sku}`;
    const cached = await this.cache.get(cacheKey);
    if (cached !== null) return JSON.parse(cached) as PriceQuote;

    const { value } = await this.coalescer.run(
      cacheKey,
      async () => {
        const quote = await this.repository.findCurrentPrice(sku);
        if (quote) {
          // Jittered TTL so hot keys do not all expire in the same second.
          const ttl = 30 + Math.floor(Math.random() * 10);
          await this.cache.set(cacheKey, JSON.stringify(quote), ttl);
        }
        return quote;
      },
      signal,
    );
    return value;
  }
}

declare const metrics: { increment(name: string, tags: Record<string, string>): void };

// 500 concurrent lookups for the same SKU cause one repository call.
declare const priceService: PriceService;
const quotes = await Promise.all(
  Array.from({ length: 500 }, () => priceService.getPrice("SKU-FLASH-01", AbortSignal.timeout(250))),
);
console.log(quotes[0]?.priceCents);
```

Three choices are worth pointing out. The key includes a version (`price:v2`) so that a schema change does not mix old and new shapes. The loader writes the cache inside the coalesced section, so the refill also happens once. And the TTL is jittered, which spreads expirations of hot keys and makes simultaneous misses less likely in the first place.

## When to use

- Hot keys behind a cache, where expiry or eviction of one entry can send a burst of identical queries to the backend.
- Expensive, read-only computations that many concurrent requests need: rendering a shared report, resolving configuration, fetching a feature-flag snapshot.
- Token or credential refresh, where many requests notice expiry at once and only one refresh should happen.
- Cold starts and deploys, when a new instance with an empty cache receives full traffic.
- Proxies and content delivery networks that must not forward a flood of identical misses to the origin server.

## When to not use

- Writes or other operations with side effects. Two "create order" calls with the same body are two orders, not one.
- When requests that look alike are not actually interchangeable, for example responses that depend on the caller's permissions, locale, or session. If the key misses a dimension, users see each other's data.
- When concurrency for each key is low. If identical requests almost never overlap, the in-flight table adds complexity without savings.
- When callers need guaranteed-fresh results that start after their own request. A waiter might receive a result that began loading just before a write it made.
- As the only overload protection. Coalescing helps with duplicate keys, not with many distinct keys; for that, use [Load Shedding](../load-shedding/) or [Bulkhead](../bulkhead/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Backend load scales with distinct keys, not with concurrent callers | One failure is delivered to every waiter at once |
| Prevents cache stampedes and thundering herds | A slow loader makes every waiter slow; one hang blocks many |
| Simple to implement in a single process | Wrong keys leak data between users or return wrong answers |
| Reduces tail latency for waiters during cache refills | Fleet-wide coalescing needs distributed locks or leases |
| Composes cleanly with any cache strategy | Results may be slightly staler than a dedicated call would return |

The central tension is between sharing and isolation. Sharing an in-flight result saves enormous amounts of work, but it ties the fate of many callers to a single operation. If that operation hangs, every waiter hangs; if it fails, every waiter fails. Protect the shared call with a [Timeout](../timeout/) inside the loader, let each caller enforce its own deadline outside the shared promise (as `raceAbort` does), and decide deliberately whether a failure should be cached briefly or retried by the next caller.

## Implementation notes

- **Remove the entry on failure as well as success.** Using `finally` guarantees the next caller retries rather than receiving a stale rejection forever.
- **Bound the shared call.** Put a timeout inside the loader. Otherwise one hung database query pins every waiter for that key.
- **Separate caller cancellation from shared cancellation.** A single caller aborting should stop its own wait, not the work other callers depend on. Cancel the shared work only when the last waiter leaves, if you implement reference counting.
- **Choose keys carefully.** Include everything that affects the result: tenant, locale, API version, user permissions. When in doubt, coalesce less.
- **Consider serving stale data during refresh.** A popular variant is stale-while-revalidate: keep serving the expired value while one background refresh runs. HTTP caches support this through the `stale-while-revalidate` Cache-Control extension.
- **Consider probabilistic early expiration.** Vattani, Chierichetti, and Lowenstein show how to refresh a key with increasing probability as it approaches expiry, so that one request usually refreshes it before anyone sees a miss.
- **Distinguish it from batching.** [Request Batch](../request-batch/) combines different requests into one network round trip; coalescing merges identical requests into one execution. [Memoization](../memoization/) caches results after completion; coalescing shares results during execution.
- **Distinguish it from hedging.** [Hedged Requests](../hedged-requests/) intentionally duplicate a request to cut latency; coalescing removes duplicates to cut load. A client can do both: coalesce identical callers, then hedge the single remaining call.
- **Measure the hit ratio.** Count how often callers join an existing flight. A high ratio during incidents confirms the pattern is doing its job.

## Known uses

- Go's `golang.org/x/sync/singleflight` package provides `Group.Do`, which suppresses duplicate function calls for the same key.
- groupcache, the Go caching library by Brad Fitzpatrick, uses the same mechanism to ensure that a missing key is loaded once across concurrent requests.
- NGINX's `proxy_cache_lock` directive lets only one request at a time populate a new cache element, while others wait.
- Varnish Cache coalesces concurrent requests for the same object on a cache miss, holding them on a waiting list while one fetch goes to the backend.
- Fastly documents request collapsing for its content delivery network.
- Facebook's memcache deployment uses leases so that only one client refills a missing key, as described in "Scaling Memcache at Facebook".

## Related patterns

- [Cache-Aside](../cache-aside/): the most common place to add coalescing, on the miss path.
- [Read-Through Cache](../read-through-cache/): a cache that loads on miss is the natural home for a built-in coalescer.
- [Memoization](../memoization/): caches completed results; coalescing shares results that are still being computed.
- [Request Batch](../request-batch/): groups different requests into one message; coalescing merges identical ones.
- [Hedged Requests](../hedged-requests/): adds duplicates on purpose to cut latency, the reverse trade.
- [Load Shedding](../load-shedding/): protects the backend when distinct keys, not duplicates, cause the overload.
- [Retry Storm](../retry-storm/): another source of synchronized duplicate load that coalescing can soften.

## References and further reading

- Wikipedia, "Cache stampede". <https://en.wikipedia.org/wiki/Cache_stampede>
- Andrea Vattani, Flavio Chierichetti, and Keegan Lowenstein, "Optimal Probabilistic Cache Stampede Prevention", *Proceedings of the VLDB Endowment* 8(8), 2015. <https://www.vldb.org/pvldb/vol8/p886-vattani.pdf>
- Rajesh Nishtala and others, "Scaling Memcache at Facebook", USENIX NSDI, 2013. <https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala>
- Go package documentation, `golang.org/x/sync/singleflight`. <https://pkg.go.dev/golang.org/x/sync/singleflight>
- groupcache source repository. <https://github.com/golang/groupcache>
- NGINX documentation, `ngx_http_proxy_module`, directive `proxy_cache_lock`. <https://nginx.org/en/docs/http/ngx_http_proxy_module.html>
- Microsoft, "Cache-Aside pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Wikipedia, "Thundering herd problem". <https://en.wikipedia.org/wiki/Thundering_herd_problem>
