---
title: Content Enricher
slug: content-enricher
category: enterprise-integration
kind: pattern
summary: Add data a receiver needs but the sender does not have, by looking it up, computing it, or taking it from the environment while the message is in transit.
aliases:
  - Enricher
  - Data enricher
tags:
  - messaging
  - transformation
  - integration
  - data
related:
  - content-filter
  - claim-check
  - message-translator
  - event-carried-state-transfer
  - normalizer
  - scatter-gather
  - envelope-wrapper
  - cache-aside
---

# Content Enricher

## Summary

A content enricher sits on a message's path and fills in data the receiver requires but the sender never had. It reads keys from the incoming message, fetches or computes the missing fields (from a database, another service, a calculation, or the runtime environment), and forwards a fuller message. The sender stays simple and the receiver gets what it needs.

## Also known as

Enricher, data enricher (the pattern's page on the EIP website is named DataEnricher).

## Intent

Let a sender communicate with a receiver that needs more information than the sender holds, without making either of them know about the other's data or the systems that own it.

## Problem

An online furniture retailer publishes an `OrderPlaced` event from its storefront. The event is lean, as events should be: an order ID, a customer ID, and lines of SKU and quantity. The carrier booking system, a packaged product that talks to three freight companies, needs something very different to book a delivery: the recipient's name, phone, and full delivery address; the total weight and the largest package dimension; whether any item needs two-person delivery; and the service level the customer is entitled to.

None of that is in the event. The storefront could include it, but then the storefront must load customer profiles and product dimensions on every checkout, and it gains a dependency on the needs of a system it should not know about. The next consumer will want different data again, and the event will grow until it is a copy of half the database. The carrier system could look the data up itself, but it is a packaged product with no way to call the customer service.

You need someone in the middle who knows where the missing data lives and adds it.

## Context and forces

- **Senders know what they own.** The storefront owns the order; customer profiles and product dimensions belong to other systems.
- **Receivers have fixed demands.** Packaged applications and partner APIs require specific fields and will not chase references.
- **Lean messages age well.** Small events with identifiers are easier to evolve than fat ones built for one consumer.
- **Lookups cost something.** Every enrichment is a remote call that adds latency and can fail.
- **Data changes.** The address at enrichment time may differ from the address at order time; you have to decide which one is right.
- **Some missing data is not a lookup.** Totals can be computed; timestamps and environment names come from the runtime.

## Solution

Put an enricher between the sender and the receiver. For each message, the enricher extracts the keys it needs, obtains the extra data, merges it into the message, and sends the enriched message on. Depending on where the data comes from, the EIP book distinguishes three sources:

- **Computation**: derive the data from what is already in the message, such as a total weight or a state code from a postal code.
- **Environment**: take it from the runtime, such as a timestamp or the name of the data center.
- **Another system**: look it up in a database or service, which is the most common and most interesting case.

The participants are:

- **Incoming message**: carries the keys (customer ID, SKUs) but not the data.
- **Enricher**: knows which resources to consult and how to merge their answers.
- **Resources**: the systems of record that own the missing data.
- **Enriched message**: the original data plus the additions, in the shape the receiver expects.

A content enricher is a specialized [Message Translator](../message-translator/) that needs outside data. Its inverse is the [Content Filter](../content-filter/), which removes data a receiver does not need; the two often appear together, filtering a fat message down for one receiver and enriching a lean one for another. The [Claim Check](../claim-check/) is a particular pairing of both: strip a large payload and store it, then later enrich the message by retrieving it. And [Event-Carried State Transfer](../event-carried-state-transfer/) is the opposite design decision, where the sender includes the data up front so no one needs to enrich.

## Structure

```mermaid
flowchart LR
    Store[Storefront] -->|"OrderPlaced: orderId, customerId, lines"| Enricher[Delivery enricher]
    Enricher -->|customerId| Customers[(Customer service)]
    Enricher -->|SKUs| Catalog[(Product catalog)]
    Enricher -->|"DeliveryRequest: recipient, address, weight, service level"| Carrier[Carrier booking system]
```

The storefront sends the lean event. The enricher calls the customer service with the customer ID and the product catalog with the SKUs, computes the totals, stamps the request, and sends a complete delivery request to the carrier booking system. Neither the storefront nor the carrier system knows the other services exist.

## Example

The enricher below shows all three sources: a remote lookup (customer and products), a computation (weight, dimensions, two-person flag), and the environment (a timestamp and the warehouse that will ship). Product data changes rarely, so it is cached; customer data is fetched fresh.

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  placedAt: string;
  lines: { sku: string; quantity: number }[];
}

interface Customer {
  id: string;
  fullName: string;
  phone: string;
  tier: "standard" | "plus";
  deliveryAddress: { line1: string; line2?: string; city: string; region: string; postalCode: string; country: string };
}

interface Product { sku: string; weightKg: number; longestSideCm: number; twoPersonDelivery: boolean }

interface DeliveryRequest {
  orderId: string;
  recipient: { name: string; phone: string };
  address: Customer["deliveryAddress"];
  totalWeightKg: number;
  longestSideCm: number;
  twoPersonDelivery: boolean;
  serviceLevel: "standard" | "white-glove";
  shipFrom: string;
  enrichedAt: string;
}

interface CustomerDirectory { get(id: string, signal: AbortSignal): Promise<Customer | undefined> }
interface ProductCatalog { getMany(skus: string[], signal: AbortSignal): Promise<Product[]> }

class EnrichmentFailedError extends Error {
  constructor(public readonly orderId: string, public readonly missing: string[]) {
    super(`cannot enrich order ${orderId}: missing ${missing.join(", ")}`);
    this.name = "EnrichmentFailedError";
  }
}
```

The cache is deliberately small: a time-to-live map in front of the catalog. In production this might be a shared [cache](https://en.wikipedia.org/wiki/Cache_(computing)) following [Cache-Aside](../cache-aside/).

```typescript
class CachedCatalog implements ProductCatalog {
  private readonly entries = new Map<string, { product: Product; expiresAt: number }>();

  constructor(private readonly inner: ProductCatalog, private readonly ttlMs: number) {}

  async getMany(skus: string[], signal: AbortSignal): Promise<Product[]> {
    const now = Date.now();
    const hits = skus.flatMap((sku) => {
      const entry = this.entries.get(sku);
      return entry && entry.expiresAt > now ? [entry.product] : [];
    });
    const misses = skus.filter((sku) => !hits.some((p) => p.sku === sku));
    const fetched = misses.length ? await this.inner.getMany(misses, signal) : [];
    for (const product of fetched) this.entries.set(product.sku, { product, expiresAt: now + this.ttlMs });
    return [...hits, ...fetched];
  }
}

class DeliveryEnricher {
  constructor(
    private readonly customers: CustomerDirectory,
    private readonly catalog: ProductCatalog,
    private readonly shipFrom: string,          // environment: which warehouse this instance serves
    private readonly now: () => Date = () => new Date(),
  ) {}

  async enrich(order: OrderPlaced): Promise<DeliveryRequest> {
    const signal = AbortSignal.timeout(2_000);
    const skus = [...new Set(order.lines.map((l) => l.sku))];

    // Lookups are independent, so run them in parallel.
    const [customer, products] = await Promise.all([
      this.customers.get(order.customerId, signal),
      this.catalog.getMany(skus, signal),
    ]);

    const bySku = new Map(products.map((p) => [p.sku, p]));
    const missing = [
      ...(customer ? [] : [`customer ${order.customerId}`]),
      ...skus.filter((sku) => !bySku.has(sku)).map((sku) => `product ${sku}`),
    ];
    if (!customer || missing.length > 0) throw new EnrichmentFailedError(order.orderId, missing);

    // Computation: totals from the order lines and product data.
    const items = order.lines.map((l) => ({ product: bySku.get(l.sku)!, quantity: l.quantity }));
    const totalWeightKg = items.reduce((sum, i) => sum + i.product.weightKg * i.quantity, 0);
    const longestSideCm = Math.max(...items.map((i) => i.product.longestSideCm));
    const twoPersonDelivery = items.some((i) => i.product.twoPersonDelivery);

    return {
      orderId: order.orderId,
      recipient: { name: customer.fullName, phone: customer.phone },
      address: customer.deliveryAddress,
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
      longestSideCm,
      twoPersonDelivery,
      serviceLevel: customer.tier === "plus" || twoPersonDelivery ? "white-glove" : "standard",
      shipFrom: this.shipFrom,
      enrichedAt: this.now().toISOString(), // environment: when the data was gathered
    };
  }
}
```

Wiring it into a message flow: enrichment failures that will not fix themselves (an unknown SKU) go to an invalid message channel, while timeouts are rethrown so the broker redelivers later.

```typescript
interface Bus {
  consume<T>(topic: string, handler: (message: T) => Promise<void>): void;
  publish(topic: string, message: unknown): Promise<void>;
}

declare const bus: Bus;
declare const customerDirectory: CustomerDirectory;
declare const productCatalog: ProductCatalog;

const enricher = new DeliveryEnricher(customerDirectory, new CachedCatalog(productCatalog, 10 * 60_000), "warehouse-reno");

bus.consume<OrderPlaced>("orders.placed", async (order) => {
  try {
    await bus.publish("carrier.delivery-requests", await enricher.enrich(order));
  } catch (error) {
    if (error instanceof EnrichmentFailedError) {
      await bus.publish("orders.enrichment-failed", { order, missing: error.missing });
      return;
    }
    throw error; // transient: let the broker redeliver
  }
});
```

## When to use

- A receiver, often a packaged application or partner API, requires data the sender does not own and should not have to fetch.
- You want events to stay lean and owner-focused, and to adapt them per consumer at the edge.
- The missing data can be computed or taken from the environment, such as totals, codes, or timestamps.
- Several receivers need different additions to the same message; give each its own enricher on its own path.
- A [Claim Check](../claim-check/) stored part of a message earlier and a later step needs it back.

## When to not use

- The receiver can look the data up itself, and it is a service you control. Let it; the enricher only adds a hop.
- The data must reflect the state at the moment of the event (the price the customer saw, the address they confirmed). Include it in the event, using [Event-Carried State Transfer](../event-carried-state-transfer/), because a later lookup may return newer data.
- Enrichment requires many slow lookups for high-volume messages, and latency matters. Consider replicating the reference data near the enricher or pushing it to the sender.
- The enricher would start deciding business outcomes (approving, pricing). That belongs in a service, not in an integration step.
- You find yourself enriching only to strip most of it again downstream. Fix the receiver's contract instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Senders stay simple and own only their data | Adds latency and remote calls to every message |
| Receivers get complete messages in the shape they need | The enricher depends on, and can be broken by, every resource it consults |
| Events stay lean and reusable across consumers | Looked-up data may be newer than the event it is attached to |
| One place knows where reference data lives | Caches add staleness and memory concerns |
| Enrichment can differ per receiver path | Failures need careful handling: retry, park, or forward partially |

The central tension is between lean messages and temporal accuracy. Enriching at the edge keeps events small and keeps each sender ignorant of downstream needs, which is a large win for evolvability. But the enricher looks things up later than the event happened, so it can attach data that was not true when the event occurred. For reference data that rarely changes (product dimensions, region codes) that risk is small and enrichment is the right call. For data that defines the business fact (prices, confirmed addresses), the sender should include it.

## Implementation notes

- **Decide what happens when data is missing.** Fail and park the message, forward it with a flag, or retry later. Make the choice per field; a missing phone number may be tolerable, a missing address is not.
- **Distinguish transient from permanent failures.** Timeouts deserve a retry; an unknown SKU will not appear by itself.
- **Bound every lookup with a timeout.** A slow resource should not hold the message channel hostage. See [Timeout](../timeout/).
- **Cache reference data, not transactional data.** Product attributes cache well; balances and inventory levels do not.
- **Batch lookups.** Fetch all SKUs in one call instead of one per line.
- **Record provenance.** An `enrichedAt` timestamp, and the versions of the data used, make later investigations far easier.
- **Test with fakes.** The enricher takes its resources as interfaces, so tests can cover missing customers, unknown SKUs, and timeouts without a network.

## Known uses

- Apache Camel provides `enrich` and `pollEnrich` processors that call another endpoint and merge the result with an aggregation strategy.
- Spring Integration offers header and payload enrichers.
- Amazon EventBridge Pipes includes an optional enrichment step that calls a Lambda function, Step Functions workflow, API destination, or API Gateway before delivery.
- Log and telemetry pipelines (Logstash filters such as GeoIP, or OpenTelemetry Collector processors) add host, region, and location fields to records in flight.
- [Geocoding](https://en.wikipedia.org/wiki/Geocoding) services are a common enrichment step, adding coordinates to address records before routing or analytics.

## Related patterns

- [Content Filter](../content-filter/): the inverse operation, removing data a receiver does not need.
- [Claim Check](../claim-check/): stores data out of the message and enriches it back in later.
- [Message Translator](../message-translator/): the general transformation pattern; an enricher is a translator with outside data.
- [Event-Carried State Transfer](../event-carried-state-transfer/): the alternative of putting the data in the event at the source.
- [Normalizer](../normalizer/): converts formats, often before enrichment so the enricher sees one shape.
- [Scatter-Gather](../scatter-gather/): fans out to several resources and merges the answers, a technique an enricher may use internally.
- [Envelope Wrapper](../envelope-wrapper/): adds infrastructure metadata around the payload rather than business data inside it.
- [Cache-Aside](../cache-aside/): the usual way to keep enrichment lookups fast.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The original catalog entry for Content Enricher. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Content Enricher", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DataEnricher.html>
- Apache Camel documentation, "Content Enricher". <https://camel.apache.org/components/latest/eips/content-enricher.html>
- Apache Camel documentation, "Enrich". <https://camel.apache.org/components/latest/eips/enrich-eip.html>
- Spring Integration reference, "Content Enricher". <https://docs.spring.io/spring-integration/reference/content-enrichment.html>
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. Contrasts event notification with event-carried state transfer. <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft, "Claim-Check pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Wikipedia, "Enterprise Integration Patterns". <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
