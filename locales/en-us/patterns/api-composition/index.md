---
title: API Composition
slug: api-composition
category: microservices
kind: pattern
summary: Answer a query that spans several services by calling each service that owns part of the data and joining the results in memory.
aliases:
  - API Composer
  - Query Composition
tags:
  - microservices
  - queries
  - distributed-systems
  - data-management
related:
  - api-gateway
  - gateway-aggregation
  - backends-for-frontends
  - command-query-responsibility-segregation
  - database-per-service
  - scatter-gather
  - timeout
  - circuit-breaker
---

# API Composition

## Summary

API Composition implements a query that needs data from several services by having one component, the API composer, call every service that owns a piece of the answer and stitch the replies together in memory. It is the simplest way to query across service boundaries when each service keeps its own database, and it works well until the joins get large or the composer starts waiting on too many slow dependencies.

## Also known as

API Composer, Query Composition. When the composer lives inside an API gateway, Microsoft's Azure Architecture Center calls the same idea Gateway Aggregation.

## Intent

Let a client ask one question ("show me order 8841 with its payment and delivery status") and get one answer, even though the data behind that answer is owned by several services with separate, private databases.

## Problem

You run an online store built as a set of microservices. The Order service owns orders and line items. The Payment service owns charges and refunds. The Shipping service owns shipments and tracking events. The Customer service owns names, addresses, and loyalty tiers. Each service follows [Database per Service](../database-per-service/), so no single database holds all of it.

The customer support team needs an "order details" screen. An agent types an order number and expects to see the customer's name, the items, whether the card was charged, and where the parcel is. In a monolith this is one SQL [join](https://en.wikipedia.org/wiki/Join_(SQL)) across four tables. In your system, those tables live in four databases, possibly of four different kinds, and you are not allowed to reach into another service's database.

You could make the support web app call all four services itself. That pushes the orchestration onto every client, multiplies round trips over slow networks, and leaks your internal service boundaries into the user interface. You could copy all the data into one place, but that is a real project with real consistency questions, and the support team wants the screen this sprint.

## Context and forces

- **Data ownership is deliberately split.** Each service encapsulates its data so that teams can change schemas independently. A query that crosses services cannot simply join tables.
- **Clients want one call.** Mobile and browser clients pay heavily for each round trip and should not know how your services are carved up.
- **Most cross-service queries are small.** Fetching one order and its related records touches a handful of rows, which is cheap to join in memory.
- **Availability multiplies.** If the composer needs four services to answer, the query's availability is roughly the product of their availabilities.
- **Latency is bounded by the slowest call.** Parallel calls help, but the composer still waits for the slowest required dependency.
- **Consistency is not transactional.** The four services are read at slightly different moments, so the combined view may be momentarily inconsistent.
- **Some data matters more than other data.** An order without its loyalty tier is still useful; an order without its line items is not.

## Solution

Introduce an API composer: a component that owns one cross-service query. It calls the provider services that hold the data, ideally in parallel where there are no dependencies between calls, and combines their responses into the shape the client asked for.

The participants are:

- **Client**: asks a single question through a single endpoint.
- **API composer**: knows which providers hold which parts of the answer, calls them, handles partial failure, and performs the in-memory join. It can live in an [API Gateway](../api-gateway/), in a [Backends for Frontends](../backends-for-frontends/) service, in a dedicated query service, or in the client itself.
- **Provider services**: each exposes a query API over the data it owns. They know nothing about the composition.

Where calls depend on each other (you need the order's customer ID before you can fetch the customer), the composer sequences them; everything else runs concurrently. The composer also decides, per provider, whether a failure is fatal or whether it can return a partial answer with a clear marker that something is missing.

## Structure

```mermaid
sequenceDiagram
    participant C as Support app
    participant A as Order details composer
    participant O as Order service
    participant P as Payment service
    participant S as Shipping service
    participant U as Customer service
    C->>A: GET /order-details/8841
    A->>O: GET /orders/8841
    O-->>A: order (customerId, items)
    par in parallel
        A->>P: GET /payments?orderId=8841
        A->>S: GET /shipments?orderId=8841
        A->>U: GET /customers/c-77
    end
    P-->>A: charges
    S-->>A: shipment
    U-->>A: customer
    A-->>C: combined order details
```

The composer first fetches the order because the customer lookup depends on it. It then fans out to the remaining three providers at once, waits for all of them (each with its own timeout), and merges the replies. Payment and shipping lookups only need the order ID, so a smarter composer could start them alongside the order call; the example below does exactly that.

## Example

The composer below builds the support screen's view. Order data is required; payment, shipping, and customer data are optional, so their failures produce a partial response instead of an error. Each call gets its own timeout, and calls that do not depend on each other run concurrently.

```typescript
interface Order {
  id: string;
  customerId: string;
  placedAt: string;
  items: { sku: string; quantity: number; unitPriceCents: number }[];
}
interface Payment { orderId: string; status: "authorized" | "captured" | "refunded" | "failed"; amountCents: number }
interface Shipment { orderId: string; carrier: string; trackingNumber: string; status: string }
interface Customer { id: string; name: string; loyaltyTier: "standard" | "gold" }

export class ProviderError extends Error {
  constructor(public readonly provider: string, public readonly status: number | "timeout" | "network") {
    super(`${provider} failed: ${status}`);
    this.name = "ProviderError";
  }
}

async function getJson<T>(provider: string, url: string, timeoutMs: number): Promise<T | null> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    throw new ProviderError(provider, timedOut ? "timeout" : "network");
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new ProviderError(provider, response.status);
  return (await response.json()) as T;
}

export interface OrderDetails {
  orderId: string;
  placedAt: string;
  items: Order["items"];
  totalCents: number;
  customer: Customer | null;
  payment: Payment | null;
  shipment: Shipment | null;
  missing: string[]; // providers that did not answer; the UI shows a banner
}

export class OrderDetailsComposer {
  constructor(
    private readonly urls: { orders: string; payments: string; shipping: string; customers: string },
    private readonly timeoutMs = 800,
  ) {}

  async compose(orderId: string): Promise<OrderDetails | null> {
    const id = encodeURIComponent(orderId);
    // Payment and shipping only need the order ID, so start them right away.
    const paymentP = getJson<Payment>("payments", `${this.urls.payments}/payments?orderId=${id}`, this.timeoutMs);
    const shipmentP = getJson<Shipment>("shipping", `${this.urls.shipping}/shipments?orderId=${id}`, this.timeoutMs);
    // Avoid unhandled rejections if the required call fails first.
    paymentP.catch(() => undefined);
    shipmentP.catch(() => undefined);

    // Required: if this fails, the whole query fails.
    const order = await getJson<Order>("orders", `${this.urls.orders}/orders/${id}`, this.timeoutMs);
    if (order === null) return null;

    const customerP = getJson<Customer>(
      "customers",
      `${this.urls.customers}/customers/${encodeURIComponent(order.customerId)}`,
      this.timeoutMs,
    );

    const [payment, shipment, customer] = await Promise.allSettled([paymentP, shipmentP, customerP]);
    const missing: string[] = [];
    const valueOf = <T>(result: PromiseSettledResult<T | null>, name: string): T | null => {
      if (result.status === "fulfilled") return result.value;
      missing.push(name);
      return null;
    };

    return {
      orderId: order.id,
      placedAt: order.placedAt,
      items: order.items,
      totalCents: order.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0),
      payment: valueOf(payment, "payments"),
      shipment: valueOf(shipment, "shipping"),
      customer: valueOf(customer, "customers"),
      missing,
    };
  }
}
```

Collection queries are where composition gets harder. Listing a customer's recent orders with their shipment status should not call the Shipping service once per order. Ask the provider for a batch and join by key:

```typescript
export async function recentOrdersWithShipping(
  urls: { orders: string; shipping: string },
  customerId: string,
): Promise<(Order & { shipmentStatus: string | null })[]> {
  const orders =
    (await getJson<Order[]>("orders", `${urls.orders}/orders?customerId=${encodeURIComponent(customerId)}&limit=20`, 800)) ?? [];
  if (orders.length === 0) return [];

  const ids = orders.map((o) => encodeURIComponent(o.id)).join(",");
  let shipments: Shipment[] = [];
  try {
    shipments = (await getJson<Shipment[]>("shipping", `${urls.shipping}/shipments?orderIds=${ids}`, 800)) ?? [];
  } catch {
    // Optional data: show orders without shipping status rather than failing.
  }

  const byOrder = new Map(shipments.map((s) => [s.orderId, s.status]));
  return orders.map((o) => ({ ...o, shipmentStatus: byOrder.get(o.id) ?? null }));
}

// Usage in an HTTP handler
const composer = new OrderDetailsComposer({
  orders: "http://orders.internal",
  payments: "http://payments.internal",
  shipping: "http://shipping.internal",
  customers: "http://customers.internal",
});

export async function handleOrderDetails(orderId: string): Promise<{ status: number; body: unknown }> {
  try {
    const details = await composer.compose(orderId);
    return details ? { status: 200, body: details } : { status: 404, body: { error: "order not found" } };
  } catch (error) {
    if (error instanceof ProviderError) return { status: 503, body: { error: error.message } };
    throw error;
  }
}
```

Three choices in this code are worth copying. The required and optional providers are explicit, so the response degrades rather than collapses. The batch endpoint (`?orderIds=...`) turns what would be the N+1 query problem into two calls. And the `missing` list tells the client honestly what it did not get, so the support agent sees "shipping status unavailable" instead of a silently empty field.

## When to use

- A client needs a read-only view that combines data owned by two to five services, and each piece is a small, keyed lookup.
- You have adopted [Database per Service](../database-per-service/) and need cross-service queries without sharing databases.
- You need the view quickly and the query is not yet important enough to justify a dedicated read model.
- The data must be current: you cannot tolerate the replication lag of a separately maintained view.
- Different clients need different combinations, and a [Backends for Frontends](../backends-for-frontends/) layer can host one composer per client.

## When to not use

- The query filters or sorts on fields owned by different services ("all gold-tier customers whose parcel is late"). The composer would have to pull large datasets from each provider and filter in memory. Build a read model with [CQRS](../command-query-responsibility-segregation/) instead.
- The join involves thousands of rows per request, or pagination must be consistent across providers.
- The query sits on a hot path with a tight latency budget, and one of the providers is regularly slow.
- The combined availability of all required providers falls below what the screen must deliver.
- You find yourself writing business rules (pricing, eligibility) inside the composer. That logic belongs in a service that owns it, not in a read-side join.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Simple to build and understand: plain calls and an in-memory join | Inefficient for large datasets, filters, and sorts across providers |
| Respects service data ownership; no shared database | Availability falls as the number of required providers grows |
| Always reads current data from the source of truth | Latency is at least that of the slowest required provider |
| Hides internal service boundaries from clients | Combined view is not transactionally consistent |
| Can degrade gracefully when optional providers fail | The composer can become a dumping ground for logic and coupling |

The central tension is freshness and simplicity against efficiency and availability. Composition reads live data from the owners, which keeps the design honest and cheap to start. Every provider you add, though, is another network call that can be slow or down, and every filter across providers is a dataset you must drag across the network. Start with composition for keyed lookups and small fan-outs; move to a CQRS view when the query needs cross-service filtering, high volume, or availability the providers cannot jointly deliver.

## Implementation notes

- **Parallelize by dependency graph.** Draw which calls need data from which others. Run everything without a dependency at once. Reactive or async libraries make this easy, but plain `Promise.all` is often enough.
- **Give each call its own [Timeout](../timeout/)**, and an overall deadline for the query. Wrap flaky providers in a [Circuit Breaker](../circuit-breaker/) so that a dead optional provider costs nothing instead of 800 milliseconds.
- **Classify providers as required or optional** and document it. Partial responses need a schema that can say "unknown", not just `null` that the UI mistakes for "none".
- **Ask providers for batch endpoints.** Fan-out per row is the most common performance bug in composers.
- **Accept [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) in the view.** A payment might be captured between your order read and your payment read. Show timestamps where it matters.
- **Cache carefully.** Caching provider responses in the composer helps, but each cache adds staleness on top of the inconsistency you already have.
- **Trace the fan-out.** Propagate a correlation ID to every provider so a slow composed query can be broken down call by call.
- **Placement matters.** In a gateway, composition is shared by all clients but couples the gateway to every query. In a BFF, it is tailored per client. In a dedicated query service, it can grow into its own domain with its own tests.

## Known uses

- Netflix's API layer historically composed calls to many backend services per device request, and its GraphQL federation work continues that approach.
- GraphQL servers and federation gateways, such as Apollo Federation, are general-purpose API composers: resolvers call different services and the server assembles one response.
- Chris Richardson's FTGO example application in *Microservices Patterns* implements `findOrder()` as a composition over the Order, Kitchen, Delivery, and Accounting services.

## Related patterns

- [API Gateway](../api-gateway/): a common home for composers; the gateway handles routing and edge concerns, composition is one job it may take on.
- [Gateway Aggregation](../gateway-aggregation/): Microsoft's name for composition placed specifically in the gateway, framed as a way to cut client chattiness.
- [Backends for Frontends](../backends-for-frontends/): a per-client gateway where client-specific composers live.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): the alternative when composition is too slow or too unavailable; maintain a precomputed view instead of joining at read time.
- [Database per Service](../database-per-service/): the data split that makes composition necessary.
- [Scatter-Gather](../scatter-gather/): the messaging cousin. Scatter-Gather broadcasts the same request to many recipients and aggregates their replies; API Composition sends different requests to different owners and joins the results.
- [Timeout](../timeout/) and [Circuit Breaker](../circuit-breaker/): keep one slow provider from stalling every composed query.

## References and further reading

- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, chapter 7, "Implementing queries in a microservice architecture". <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: API Composition", microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Chris Richardson, "Pattern: Command Query Responsibility Segregation (CQRS)", microservices.io. <https://microservices.io/patterns/data/cqrs.html>
- Microsoft, "Gateway Aggregation pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft, "Use API gateways in microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway>
- Sam Newman, "Backends For Frontends", samnewman.io. <https://samnewman.io/patterns/architectural/bff/>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2nd edition, O'Reilly, 2021.
- Gregor Hohpe and Bobby Woolf, "Scatter-Gather", *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Apollo GraphQL, "Apollo Federation" documentation. <https://www.apollographql.com/docs/federation/>
