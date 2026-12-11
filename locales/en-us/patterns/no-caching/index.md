---
title: No Caching
slug: no-caching
category: anti-patterns
kind: anti-pattern
summary: Fetching the same rarely changing data from its source on every request instead of keeping a copy close to where it is used.
aliases:
  - Missing Cache
  - Always Go to the Source
tags:
  - performance
  - caching
  - cloud
  - scalability
related:
  - cache-aside
  - read-through-cache
  - write-through-cache
  - memoization
  - request-coalescing
  - busy-database
  - conditional-request
  - static-content-hosting
---

# No Caching

## Summary

No Caching is what happens when an application retrieves the same data from a database, a remote service, or a disk over and over, even though the data changes rarely and the application could have kept a copy. Every request pays the full cost of the round trip, and the data store absorbs load that adds nothing new. The fix is usually a [cache](https://en.wikipedia.org/wiki/Cache_(computing)) with a sensible expiry, but the anti-pattern deserves its own name because it is so common and so easy to miss: the code is correct, the queries are fast in isolation, and the problem only appears in aggregate.

## Also known as

Microsoft's Azure performance antipatterns catalog calls it No Caching. In code review you will hear "we hit the database on every page load" or "we call the pricing service for every line item".

## Symptoms

- **The same query dominates the database's statistics.** One or two parameterized queries account for a large share of executions, almost always returning identical results.
- **Read traffic to a dependency tracks request traffic one to one.** Double the page views and the product service's load doubles, even though the catalog changes once a day.
- **Latency floors that never improve.** Every request carries the cost of at least one network round trip to fetch data the service saw a second ago.
- **Throttling or quota errors from a third party.** Calls to a rate-limited API (exchange rates, geocoding, feature flags) hit their limits under load.
- **Costs scale with traffic in surprising places.** Pay-per-request databases and APIs bill you for reading the same record thousands of times.
- **Spiky dependencies take you down.** When the source is slow, every request is slow, because there is no local copy to fall back on.

## Causes

- **Correctness first, then nothing.** The first version fetches fresh data because that is obviously correct. Caching is planned for later and never happens.
- **Fear of stale data.** Teams avoid caching because invalidation is hard, the joke attributed to Phil Karlton that Martin Fowler records: "There are only two hard things in Computer Science: cache invalidation and naming things." The result is no cache at all, even for data that could safely be minutes old.
- **Hidden repetition.** A helper deep in the call graph loads the tax rules; it is called once per line item, so a 40-line order loads them 40 times.
- **Stateless services taken literally.** "Our services are stateless" gets read as "our services may not hold any data", when it only means they must not hold data that cannot be rebuilt.
- **Missing HTTP caching headers.** Responses lack `Cache-Control` or validators such as `ETag`, so browsers, proxies, and content delivery networks cannot help.

## Consequences

- **Wasted capacity on the data store.** The database or upstream service spends most of its effort answering questions it has already answered. This is a frequent cause of a [Busy Database](../busy-database/).
- **Higher latency for users.** Every request waits on the slowest hop for data that could be read from memory in microseconds.
- **Poor scalability.** Adding application instances moves the bottleneck to the shared store, which is often the hardest component to scale.
- **Reduced resilience.** Without a local copy, a short outage of the source becomes an outage of every feature that reads from it.
- **Higher costs.** More database capacity, more API quota, and more egress bandwidth than the workload needs.

## Example

A storefront renders product pages. Each page shows the product, its price in the customer's currency, and a list of shipping options. The code is clean and correct, and it fetches everything from the source every time.

```typescript
interface Product {
  sku: string;
  name: string;
  description: string;
  basePriceCents: number;
}

interface ProductPage {
  product: Product;
  displayPrice: string;
  shippingOptions: string[];
}

declare const catalogDb: { findProduct(sku: string): Promise<Product | undefined> };
declare const fxService: { rate(from: string, to: string): Promise<number> };
declare const shippingDb: { optionsForCountry(country: string): Promise<string[]> };

export async function renderProductPage(sku: string, currency: string, country: string): Promise<ProductPage> {
  const product = await catalogDb.findProduct(sku);          // changes a few times a day
  if (!product) throw new Error(`Unknown SKU ${sku}`);
  const rate = await fxService.rate("USD", currency);         // third-party API, changes hourly, rate-limited
  const shippingOptions = await shippingDb.optionsForCountry(country); // changes a few times a year
  const displayPrice = new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format((product.basePriceCents * rate) / 100);
  return { product, displayPrice, shippingOptions };
}
```

During a promotion, 5,000 page views per second turn into 15,000 data store reads per second. The exchange-rate provider allows 100 calls per minute; the service exceeds that in the first second and starts failing every page. The shipping table, which changed last in March, is read 5,000 times per second.

## Refactored solution

Cache each piece of data according to how often it changes and how stale it may be. The common pattern is [Cache-Aside](../cache-aside/): look in the cache, and on a miss, load from the source and store the result with a time to live (TTL). The cache below also coalesces concurrent misses for the same key, so a popular entry that expires does not send a burst of identical requests to the source, and it adds a little random jitter to TTLs so entries loaded together do not expire together.

```typescript
interface Entry<V> {
  value: V;
  expiresAt: number;
}

export class TtlCache<V> {
  private readonly entries = new Map<string, Entry<V>>();
  private readonly inFlight = new Map<string, Promise<V>>();

  constructor(
    private readonly maxEntries: number,
    private readonly now: () => number = Date.now,
  ) {}

  async getOrLoad(key: string, ttlMs: number, load: () => Promise<V>): Promise<V> {
    const hit = this.entries.get(key);
    if (hit && hit.expiresAt > this.now()) {
      // Refresh recency for least-recently-used eviction.
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit.value;
    }
    const pending = this.inFlight.get(key);
    if (pending) return pending; // coalesce concurrent misses

    const promise = load()
      .then((value) => {
        const jitter = ttlMs * 0.1 * Math.random();
        this.entries.set(key, { value, expiresAt: this.now() + ttlMs - jitter });
        this.evictIfNeeded();
        return value;
      })
      .finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, promise);
    return promise;
  }

  invalidate(key: string): void {
    this.entries.delete(key);
  }

  private evictIfNeeded(): void {
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}
```

The page renderer now chooses a TTL per data type, and it caches "not found" results briefly so that requests for nonexistent SKUs cannot bypass the cache.

```typescript
const products = new TtlCache<Product | null>(50_000);
const fxRates = new TtlCache<number>(500);
const shipping = new TtlCache<string[]>(300);

export async function renderProductPage(sku: string, currency: string, country: string): Promise<ProductPage> {
  const [product, rate, shippingOptions] = await Promise.all([
    products.getOrLoad(`product:${sku}`, 5 * 60_000, async () => (await catalogDb.findProduct(sku)) ?? null),
    fxRates.getOrLoad(`fx:USD:${currency}`, 15 * 60_000, () => fxService.rate("USD", currency)),
    shipping.getOrLoad(`shipping:${country}`, 60 * 60_000, () => shippingDb.optionsForCountry(country)),
  ]);
  if (!product) throw new Error(`Unknown SKU ${sku}`);
  const displayPrice = new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format((product.basePriceCents * rate) / 100);
  return { product, displayPrice, shippingOptions };
}

// When the catalog team edits a product, the admin service publishes an event.
export function onProductUpdated(sku: string): void {
  products.invalidate(`product:${sku}`);
}
```

With a five-minute TTL on products, the catalog database sees at most one read per SKU per instance every five minutes, rather than one per page view. Exchange rates are fetched about four times an hour per currency per instance, well under the provider's limit. The fix also composes: the same responses can carry `Cache-Control: public, max-age=60` so a content delivery network absorbs much of the traffic before it reaches your service.

Choosing what and how to cache:

- **Start from the data's change rate and staleness tolerance.** Reference data (countries, tax tables, feature flags) tolerates minutes or hours. Prices may tolerate seconds. Inventory counts on a checkout path may tolerate none.
- **Pick the right layer.** An in-process cache is fastest but duplicated per instance and lost on restart. A shared distributed cache serves all instances consistently but adds a network hop. Many systems use both, with a short local TTL in front of a longer shared one.
- **Bound the cache.** An unbounded `Map` is a memory leak with good intentions. Set a maximum size and an eviction policy.
- **Plan for the cache being down.** Treat it as an optimization: on cache errors, fall back to the source, protected by a timeout and limited concurrency.
- **Watch for stampedes.** Coalescing concurrent loads (see [Request Coalescing](../request-coalescing/)) and jittered expiry prevent a popular key's expiry from flooding the source.
- **Measure hit rate.** A cache with a 20 percent hit rate is costing memory and complexity for little benefit; tune the keys or TTL, or remove it.
- **Use HTTP semantics at the edge.** `Cache-Control`, `ETag`, and [Conditional Request](../conditional-request/) handling let browsers and proxies cache for you, as described in RFC 9111.

## When to use

Skipping a cache is the right choice in several situations:

- **Data must be read fresh for correctness.** Account balances during a transfer, inventory at the moment of reservation, or authorization decisions after a permission is revoked.
- **Each item is read once.** Batch jobs that stream through a dataset, or unique per-user queries with no repetition, gain nothing from a cache.
- **The source is already fast and close.** Reading from an in-process data structure or a local embedded database leaves little to save.
- **Low traffic.** If a query runs a few times a minute, the operational cost of a cache may outweigh the benefit.
- **The data is highly sensitive.** Copying secrets or personal data into more places expands the attack surface; sometimes reading from the protected source every time is the safer design.

## When to not use

- **When the same data is read far more often than it changes.** Catalogs, configuration, reference data, and rendered fragments are prime candidates.
- **When a dependency has rate limits or per-call costs.** Cache third-party responses within the provider's terms.
- **When the source is the scaling bottleneck.** Caching is often the cheapest way to cut database load.
- **When you need resilience to short source outages.** A cache can serve slightly stale data while the source recovers, a form of [Graceful Degradation](../graceful-degradation/).

## Related patterns

- [Cache-Aside](../cache-aside/): the most common fix; the application manages loading and expiry.
- [Read-Through Cache](../read-through-cache/) and [Write-Through Cache](../write-through-cache/): variants where the cache layer itself loads from or writes to the source.
- [Memoization](../memoization/): caching the results of pure functions in process, the smallest-scale form of the fix.
- [Request Coalescing](../request-coalescing/): merges identical concurrent requests, preventing stampedes on cache misses.
- [Busy Database](../busy-database/): a frequent consequence of having no cache in front of the database.
- [Conditional Request](../conditional-request/): HTTP validators that let clients reuse cached responses safely.
- [Static Content Hosting](../static-content-hosting/): serving unchanging assets from storage and a content delivery network instead of the application.
- [Semantic Caching](../semantic-caching/): a specialized cache for large language model responses keyed by meaning rather than exact text.

## References and further reading

- Microsoft, "No Caching antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/no-caching/>
- Microsoft, "Cache-Aside pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Microsoft, "Caching guidance", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Amazon Builders' Library, "Caching challenges and strategies". <https://aws.amazon.com/builders-library/caching-challenges-and-strategies/>
- R. Fielding, M. Nottingham, and J. Reschke (editors), "HTTP Caching", RFC 9111, IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9111>
- Martin Fowler, "TwoHardThings", martinfowler.com. <https://martinfowler.com/bliki/TwoHardThings.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Discusses derived data, caches, and their consistency trade-offs.
- Wikipedia, "Cache (computing)". <https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia, "Cache stampede". <https://en.wikipedia.org/wiki/Cache_stampede>
