---
title: Chatty I/O
slug: chatty-i-o
category: anti-patterns
kind: anti-pattern
summary: An operation makes many small I/O requests (network calls, database queries, or file writes) where a few larger ones would do, so the fixed cost of each request dominates the total time.
aliases:
  - Chatty interface
  - Chattiness
tags:
  - performance
  - distributed-systems
  - networking
  - api-design
  - cloud
related:
  - n-1-query-problem
  - extraneous-fetching
  - remote-facade
  - data-transfer-object
  - batch-request
  - gateway-aggregation
  - backends-for-frontends
  - synchronous-i-o
---

# Chatty I/O

## Summary

Chatty I/O is what happens when code treats a remote resource as if it were local memory: it reads or writes one small piece at a time, making dozens or hundreds of calls to a service, database, or file system to complete a single logical operation. Each call carries a fixed overhead (a network round trip, connection handling, serialization, authentication, request parsing, disk seeks) that is often larger than the useful work. Bundle the work into fewer, coarser requests and the same operation becomes several times faster and puts much less load on the other side.

## Also known as

The name comes from Microsoft's performance antipatterns for cloud applications in the Azure Architecture Center. People also talk about "chatty interfaces" or "chattiness" between services. Martin Fowler's *Patterns of Enterprise Application Architecture* makes the same point from the design side: fine-grained object interfaces work well in process and badly across a network. The [N+1 Query Problem](../n-1-query-problem/) is the best-known special case, limited to a database and a loop over related rows.

## Symptoms

- **Many requests per user action.** One page load or API call produces tens or hundreds of outbound HTTP requests or queries. Distributed traces show a long staircase of short spans.
- **Total latency much larger than any single call.** Each call takes 5 to 20 ms, none looks slow, yet the operation takes seconds.
- **Fine-grained APIs.** Services expose `getName`, `getPrice`, `getStock` endpoints, or getter-style remote methods, and clients assemble an object from several of them.
- **Performance that varies with network distance.** The feature is fast in a single data center and slow when a dependency moves to another region or a mobile client is on a cellular network.
- **High request rates on downstream services with low payload sizes.** Rate limits and throttling trip even though data volume is small.
- **Many small writes.** Logs, exports, or uploads are written one line or one record at a time, each with its own system call, flush, or storage request.

## Causes

- **Object-oriented interfaces exposed over the network.** A remote object with property-style methods looks natural to callers and hides that every property is a round trip. The classic [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) list "latency is zero" for good reason.
- **Normalized resources mirrored directly in the API.** If a product's data lives in five tables, the API grows five endpoints and the client stitches them together.
- **Decomposition into many small services.** Splitting a system into fine-grained microservices turns in-process method calls into network calls. Taken far enough, this becomes [Nanoservices](../nanoservices/).
- **Code written for local resources then moved.** A file-based cache becomes a cloud blob store, or an embedded database becomes a remote one, and the access pattern stays the same.
- **Unbuffered writes.** Code appends to a file or a cloud blob one record at a time, or writes each event to a remote log separately.
- **Generic clients and loops.** A shared SDK offers `get(id)` but no `getMany(ids)`, so every caller writes a loop.

## Consequences

- **Latency multiplies.** Sequential calls add up: 60 calls at 15 ms each is nearly a second, before any real processing. Parallelizing helps latency but not load.
- **Load on servers and networks.** Every request costs connection handling, authentication, logging, and parsing on the receiver. The overhead per useful byte is high.
- **Throttling and cost.** Cloud services often bill or throttle per request (per storage transaction, per API call), so chatty access raises the bill and hits limits.
- **Fragility.** Each extra call is another chance for a timeout or transient error. An operation that needs 60 calls to succeed fails far more often than one that needs 2, which also drives more [Retry](../retry/) traffic.
- **Poor experience on high-latency links.** Mobile and cross-region clients suffer most, because their round trips are longest.

## Example

A storefront's product page service builds a "frequently bought together" panel. It calls the catalog service for each recommended SKU, and for each SKU separately asks the pricing and inventory services.

```typescript
interface ProductCard {
  sku: string;
  name: string;
  imageUrl: string;
  priceCents: number;
  inStock: boolean;
}

const CATALOG = "https://catalog.internal/api";
const PRICING = "https://pricing.internal/api";
const INVENTORY = "https://inventory.internal/api";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(2_000) });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function boughtTogether(sku: string, region: string): Promise<ProductCard[]> {
  const related = await getJson<string[]>(`${CATALOG}/products/${sku}/related`);
  const cards: ProductCard[] = [];
  for (const relatedSku of related) {
    const name = await getJson<{ value: string }>(`${CATALOG}/products/${relatedSku}/name`);
    const image = await getJson<{ url: string }>(`${CATALOG}/products/${relatedSku}/primary-image`);
    const price = await getJson<{ cents: number }>(`${PRICING}/prices/${relatedSku}?region=${region}`);
    const stock = await getJson<{ available: number }>(`${INVENTORY}/stock/${relatedSku}?region=${region}`);
    cards.push({ sku: relatedSku, name: name.value, imageUrl: image.url, priceCents: price.cents, inStock: stock.available > 0 });
  }
  return cards;
}

// Usage: 12 related products means 1 + 12 * 4 = 49 sequential HTTP calls.
// const panel = await boughtTogether("MUG-01", "us-east");
```

At 10 ms per call inside a data center, this panel costs about half a second. Move the pricing service to another region and it costs two seconds. The catalog service handles 37 requests for what is logically one read, and any one of the 49 calls timing out fails the whole panel.

The same shape appears in file and storage I/O. Code that loops over 50,000 log records and calls `appendFile` for each, or writes each record as a separate cloud storage request, pays a system call or an HTTP round trip per record instead of per batch.

## Refactored solution

Make each request carry more work. On the provider side, design coarse-grained operations that return everything a typical caller needs, in the style of a [Remote Facade](../remote-facade/) that returns a [Data Transfer Object](../data-transfer-object/). On the consumer side, ask for sets of things rather than one at a time, and run independent requests concurrently.

```typescript
interface CatalogSummary { sku: string; name: string; imageUrl: string }
interface PriceQuote { sku: string; cents: number }
interface StockLevel { sku: string; available: number }

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(2_000),
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function boughtTogetherBatched(sku: string, region: string): Promise<ProductCard[]> {
  // The catalog returns related products with their display fields in one response.
  const related = await getJson<CatalogSummary[]>(
    `${CATALOG}/products/${sku}/related?fields=sku,name,imageUrl`,
  );
  if (related.length === 0) return [];
  const skus = related.map((p) => p.sku);

  // Two batch calls, issued in parallel because they are independent.
  const [prices, stock] = await Promise.all([
    postJson<PriceQuote[]>(`${PRICING}/prices:batchGet`, { region, skus }),
    postJson<StockLevel[]>(`${INVENTORY}/stock:batchGet`, { region, skus }),
  ]);
  const priceBySku = new Map(prices.map((p) => [p.sku, p.cents]));
  const stockBySku = new Map(stock.map((s) => [s.sku, s.available]));

  return related
    .filter((p) => priceBySku.has(p.sku)) // do not show products without a price in this region
    .map((p) => ({
      sku: p.sku,
      name: p.name,
      imageUrl: p.imageUrl,
      priceCents: priceBySku.get(p.sku)!,
      inStock: (stockBySku.get(p.sku) ?? 0) > 0,
    }));
}

// Usage: 3 HTTP calls, 2 of them concurrent, regardless of how many products are related.
// const panel = await boughtTogetherBatched("MUG-01", "us-east");
```

Forty-nine sequential calls become three, with a critical path of two round trips. The downstream services each parse one request instead of a dozen. The `:batchGet` naming follows a convention used in several public API style guides; the important part is that the endpoint accepts a set of IDs and has a documented maximum (say, 100 per call), so callers chunk larger sets. See [Batch Request](../batch-request/) for designing those endpoints.

For file and storage I/O, buffer and write in blocks:

```typescript
import { createWriteStream } from "node:fs";
import { once } from "node:events";

export async function writeAuditLog(path: string, records: AsyncIterable<{ at: Date; event: string }>): Promise<void> {
  const out = createWriteStream(path, { flags: "a", highWaterMark: 1 << 20 }); // 1 MiB buffer
  for await (const r of records) {
    if (!out.write(`${r.at.toISOString()}\t${r.event}\n`)) await once(out, "drain");
  }
  out.end();
  await once(out, "finish");
}
```

A stream with a large buffer turns 50,000 tiny writes into a few dozen large ones, while still respecting backpressure through the `drain` event.

When many different clients need different combinations of data, add a layer that does the batching for them. [Gateway Aggregation](../gateway-aggregation/) fans out to back-end services from inside the data center, where round trips are cheap, and returns one response to a distant client. A [Backends for Frontends](../backends-for-frontends/) service does the same per client type. Protocol features help at the margin: HTTP keep-alive and HTTP/2 multiplexing (RFC 9113) cut connection setup cost and let concurrent requests share one connection, but they do not remove per-request processing on the server.

Watch for the opposite mistake. A coarse endpoint that always returns every field and every related collection fixes chattiness by causing [Extraneous Fetching](../extraneous-fetching/). Give batch operations a field selection or [Partial Response](../partial-response/) option, and size the default response to what most callers use.

## When to use

Fine-grained, frequent requests are a reasonable choice when:

- **The resource is local.** Calls inside one process, or to an in-memory cache on the same host, cost nanoseconds to microseconds. Chattiness only hurts across a boundary with real overhead.
- **Data is needed incrementally and most of it is never used.** An interactive tree view that loads children when a node is expanded avoids fetching the whole tree up front.
- **Streaming and real-time updates.** Sending small messages over a persistent connection (WebSocket, gRPC stream) is efficient because the per-message overhead is tiny compared to a new request.
- **Latency of the first item matters more than total time.** Progressive rendering may deliberately fetch the most important piece first and the rest afterward.
- **Writes must be durable one by one.** A payment ledger that must acknowledge each entry after it is safely stored cannot batch across entries without changing its guarantees.

## When to not use

- **Across networks with meaningful round-trip time.** Service-to-service calls across zones or regions, and anything to a mobile client, should be coarse.
- **When the provider bills or throttles per request.** Cloud storage, managed databases, and third-party APIs reward fewer, larger calls.
- **Inside loops over collections.** Any loop that issues I/O per element is a candidate for a batch call.
- **For writes that can be grouped.** Logs, metrics, analytics events, and exports should be buffered and sent in batches.
- **When building public or partner APIs.** Fine-grained public APIs force every client into chattiness; offer resources and batch operations shaped around real use cases.

## Related patterns

- [N+1 Query Problem](../n-1-query-problem/): the database-specific form of chatty I/O caused by loading related rows in a loop.
- [Extraneous Fetching](../extraneous-fetching/): the opposite failure, retrieving more than you need; good fixes avoid both.
- [Remote Facade](../remote-facade/) and [Data Transfer Object](../data-transfer-object/): Fowler's patterns for coarse-grained remote interfaces.
- [Batch Request](../batch-request/): API design for asking about many items in one call.
- [Gateway Aggregation](../gateway-aggregation/) and [Backends for Frontends](../backends-for-frontends/): move fan-out close to the services so distant clients make one call.
- [Synchronous I/O](../synchronous-i-o/): blocking on each of many calls compounds the cost of chattiness.
- [Nanoservices](../nanoservices/): over-fine service boundaries that make chatty communication unavoidable.

## References and further reading

- Microsoft, "Chatty I/O antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Microsoft, "Performance antipatterns for cloud applications", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The chapter on distribution strategies and the Remote Facade and Data Transfer Object patterns. <https://martinfowler.com/eaaCatalog/remoteFacade.html>
- Ilya Grigorik, *High Performance Browser Networking*, O'Reilly Media, 2013. Explains latency, TCP and TLS handshakes, and why round trips dominate. <https://hpbn.co/>
- Microsoft, "Gateway Aggregation pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly Media, 2021. Discusses chatty communication between services and how service boundaries affect it.
- M. Thomson and C. Benfield, editors, "HTTP/2", RFC 9113, IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9113>
- Wikipedia, "Fallacies of distributed computing". <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
