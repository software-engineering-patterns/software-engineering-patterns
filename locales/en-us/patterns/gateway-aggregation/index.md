---
title: Gateway Aggregation
slug: gateway-aggregation
category: cloud
kind: pattern
summary: Let a gateway accept one client request, fan it out to several backend services, and return a single combined response, so clients stop paying for many round trips.
aliases:
  - Aggregation gateway
  - API aggregation
tags:
  - cloud
  - microservices
  - api-design
  - latency
related:
  - api-gateway
  - api-composition
  - backends-for-frontends
  - gateway-routing
  - gateway-offloading
  - chatty-i-o
  - scatter-gather
  - circuit-breaker
---

# Gateway Aggregation

## Summary

Gateway Aggregation puts a gateway between clients and your backend services and lets one client request trigger several backend requests. The gateway calls the services, usually in parallel, combines their results, and sends back a single response. Clients on slow or high-latency networks make one round trip instead of five.

## Also known as

Aggregation gateway, API aggregation. When the gateway is a general-purpose API layer that composes data from several services, Chris Richardson's catalog calls the technique [API Composition](../api-composition/).

## Intent

Reduce the number of calls a client must make, and hide the fine-grained decomposition of the backend, by aggregating several backend requests into one at a gateway that sits close to the services.

## Problem

Consider the order details screen in a retailer's mobile app. To render it, the app needs the order itself from the order service, the customer's name and loyalty tier from the customer service, live tracking from the shipping service, and "you might also like" items from the recommendation service. That is four HTTPS calls from a phone.

On a good Wi-Fi connection the screen loads acceptably. On a congested cellular network, each [round trip](https://en.wikipedia.org/wiki/Round-trip_delay) costs 200 to 400 milliseconds, and the app has a limited number of concurrent connections to work with. Worse, some calls depend on each other: the app cannot ask for tracking until it has read the shipment ID from the order. The screen takes two seconds to paint, drains the battery, and fails in confusing ways when one of the four calls times out.

The backend team also has a problem. Because the app knows about all four services, every time they split, merge, or rename a service, they must ship a new app version and wait months for users to upgrade. The service boundaries have leaked into the client. This is the [Chatty I/O](../chatty-i-o/) anti-pattern stretched across the public internet.

## Context and forces

- **Network latency between client and data center dominates.** Calls inside the data center take a millisecond or two; calls from a phone take hundreds.
- **Microservices are fine-grained on purpose.** You do not want to merge services just because one screen needs data from four of them.
- **Clients are hard to update.** Mobile apps, embedded devices, and partner integrations change slowly, so you want them coupled to a stable contract, not your internal topology.
- **Partial failure is normal.** With four backends, the chance that at least one is slow or down at any moment is much higher than for any single one.
- **The gateway must not become a monolith.** Every aggregation endpoint is code someone owns; pile enough of them into one shared gateway and you have rebuilt the bottleneck you split apart.
- **Fan-out amplifies load.** One client request becomes several backend requests, so a traffic spike multiplies.

## Solution

Add an aggregation endpoint to a gateway that runs near the backend services. The client calls that endpoint once. The gateway:

1. Authenticates and parses the request.
2. Issues the backend calls, in parallel where they are independent and in sequence where one needs another's output.
3. Applies a timeout to each backend call and to the whole aggregation.
4. Combines the results into a response shaped for the client, dropping fields the client does not need.
5. Decides what to do when a part fails: fail the whole request for mandatory parts, or omit or default optional parts and say so in the response.

The participants are:

- **Client**: makes one request and receives one response.
- **Aggregating gateway**: owns the fan-out, the combination, and the failure policy for each endpoint.
- **Backend services**: unaware of aggregation; they expose their normal APIs.

Gateway Aggregation is about *combining responses*. Deciding which single backend receives a request is [Gateway Routing](../gateway-routing/), and moving shared concerns like TLS and authentication to the gateway is [Gateway Offloading](../gateway-offloading/). Real gateways usually do all three, but the patterns solve different problems.

## Structure

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant GW as Aggregating gateway
    participant O as Order service
    participant Cu as Customer service
    participant Sh as Shipping service
    participant Re as Recommendation service
    App->>GW: GET /screens/order-details/ord_123
    GW->>O: GET /orders/ord_123
    O-->>GW: order (customerId, shipmentId)
    par independent calls
        GW->>Cu: GET /customers/{customerId}
        GW->>Sh: GET /shipments/{shipmentId}
        GW->>Re: GET /recommendations?order=ord_123
    end
    Cu-->>GW: customer
    Sh-->>GW: tracking
    Re--xGW: timeout
    GW-->>App: one combined response (recommendations omitted)
```

The gateway first fetches the order, because the other calls need IDs from it. It then fans out the three independent calls at once. The recommendation service times out, so the gateway returns the screen without recommendations and flags the gap, instead of failing the whole response. The app waits for one round trip over the slow network; the four backend calls happen over the fast internal one.

## Example

This TypeScript aggregation handler builds the order details screen. Mandatory parts fail the request; optional parts degrade. Each backend call has its own timeout, and the whole aggregation has an overall deadline.

```typescript
interface Order { id: string; customerId: string; shipmentId: string | null; totalCents: number; status: string }
interface Customer { id: string; displayName: string; loyaltyTier: "standard" | "gold" | "platinum" }
interface Tracking { carrier: string; status: string; estimatedDelivery: string | null }
interface Recommendation { sku: string; title: string; priceCents: number }

interface OrderDetailsScreen {
  order: Pick<Order, "id" | "status" | "totalCents">;
  customer: Pick<Customer, "displayName" | "loyaltyTier">;
  tracking: Tracking | null;
  recommendations: Recommendation[];
  degraded: string[]; // names of optional parts that could not be loaded
}

class UpstreamError extends Error {
  constructor(public readonly service: string, public readonly status: number) {
    super(`${service} responded ${status}`);
  }
}

async function getJson<T>(service: string, url: string, timeoutMs: number, deadline: AbortSignal): Promise<T> {
  const signal = AbortSignal.any([deadline, AbortSignal.timeout(timeoutMs)]);
  const response = await fetch(url, { signal, headers: { accept: "application/json" } });
  if (!response.ok) throw new UpstreamError(service, response.status);
  return (await response.json()) as T;
}

const services = {
  orders: "http://orders.internal",
  customers: "http://customers.internal",
  shipping: "http://shipping.internal",
  recommendations: "http://recommendations.internal",
} as const;

export async function orderDetailsScreen(orderId: string): Promise<OrderDetailsScreen> {
  const deadline = AbortSignal.timeout(1_500); // the whole screen must answer within 1.5 s

  // Step 1: mandatory, and the other calls depend on it.
  const order = await getJson<Order>("orders", `${services.orders}/orders/${encodeURIComponent(orderId)}`, 500, deadline);

  // Step 2: fan out the independent calls.
  const [customer, tracking, recommendations] = await Promise.allSettled([
    getJson<Customer>("customers", `${services.customers}/customers/${order.customerId}`, 400, deadline),
    order.shipmentId
      ? getJson<Tracking>("shipping", `${services.shipping}/shipments/${order.shipmentId}`, 400, deadline)
      : Promise.resolve(null),
    getJson<Recommendation[]>("recommendations", `${services.recommendations}/recommendations?order=${order.id}&limit=4`, 250, deadline),
  ]);

  // Customer is mandatory: without a name the screen is wrong, not just incomplete.
  if (customer.status === "rejected") throw customer.reason;

  const degraded: string[] = [];
  if (tracking.status === "rejected") degraded.push("tracking");
  if (recommendations.status === "rejected") degraded.push("recommendations");

  return {
    order: { id: order.id, status: order.status, totalCents: order.totalCents },
    customer: { displayName: customer.value.displayName, loyaltyTier: customer.value.loyaltyTier },
    tracking: tracking.status === "fulfilled" ? tracking.value : null,
    recommendations: recommendations.status === "fulfilled" ? recommendations.value : [],
    degraded,
  };
}
```

And the gateway endpoint that exposes it:

```typescript
export async function handleOrderDetails(request: Request): Promise<Response> {
  const orderId = new URL(request.url).pathname.split("/").at(-1) ?? "";
  if (!/^ord_[a-z0-9]+$/.test(orderId)) return Response.json({ error: "invalid order id" }, { status: 400 });
  try {
    const screen = await orderDetailsScreen(orderId);
    return Response.json(screen, { headers: { "cache-control": "private, max-age=5" } });
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) return Response.json({ error: "not found" }, { status: 404 });
    return Response.json({ error: "temporarily unavailable" }, { status: 503 });
  }
}
```

Note the explicit classification of each part as mandatory or optional. That decision belongs to the product, not the gateway framework, and writing it down per endpoint is most of the work. The `degraded` list lets the app show "tracking unavailable" instead of silently rendering an empty box. `AbortSignal.any` requires Node.js 20.3 or later.

## When to use

- Clients reach your services over high-latency or metered networks (mobile, satellite, remote sites) and need data from several services to render one view.
- One user action requires calls to several services, and you want those calls to travel over the fast internal network rather than the slow external one.
- You want to hide your service decomposition from clients so you can refactor backends without forcing client releases.
- Different client types need different combinations of the same data; pair aggregation with [Backends for Frontends](../backends-for-frontends/) so each client gets its own aggregator.
- You are migrating from a monolith and want to keep an old, coarse-grained endpoint working while the data behind it moves into separate services.

## When to not use

- The client and services are already in the same data center, so round trips are cheap and aggregation adds a hop without saving anything.
- The client genuinely needs only one service per interaction. Route to it with [Gateway Routing](../gateway-routing/).
- The combined operation must be atomic across services. Aggregating reads is fine; aggregating writes that must succeed or fail together calls for a [Saga](../saga/), not a gateway that hopes for the best.
- The aggregation needs heavy joins, sorting, or filtering across large data sets. Precompute it with a [Materialized View](../materialized-view/) instead of joining at request time.
- When one shared gateway team would own every aggregation for every client. That recreates a central bottleneck; push aggregation into per-client BFFs or the owning services.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One client round trip instead of many | The gateway's latency is the slowest mandatory call plus overhead |
| Backend calls run over the fast internal network, in parallel | Fan-out multiplies backend load per client request |
| Clients are decoupled from service boundaries | Aggregation code is coupled to several services' contracts |
| Central place for partial-failure policy and response shaping | A shared aggregation layer can turn into a new monolith |
| Smaller, client-shaped payloads | Errors become harder to diagnose without distributed tracing |

The central tension is between client simplicity and gateway responsibility. Every aggregation you add makes clients simpler and faster, and every one also moves knowledge about multiple services into a component that must change whenever any of them does. Keep aggregations thin (call, combine, shape), assign each one a clear owner, and resist putting business rules there. When the logic starts making decisions about orders rather than merely combining them, it belongs in a service.

## Implementation notes

- **Parallelize independent calls and sequence only real dependencies.** The latency of the endpoint is the length of the longest dependency chain, so keep chains short.
- **Give every backend call a timeout, plus an overall deadline.** Without them, the slowest service sets the latency of every screen. Pair with a [Circuit Breaker](../circuit-breaker/) per backend so a dead service is skipped fast.
- **Decide mandatory versus optional per field.** Return partial results with an explicit marker for optional parts rather than failing everything.
- **Avoid retries inside a tight deadline.** A retry of a 250 ms call within a 1.5 s budget is affordable once; nested retries across layers multiply into a retry storm.
- **Propagate trace context.** Pass W3C Trace Context headers to every backend so one client request shows up as one trace.
- **Cache carefully.** Cache stable parts (catalog data, customer tier) in the gateway; never cache a combined response that mixes per-user data under a shared key.
- **Consider GraphQL.** A GraphQL server is a generalized aggregator where the client describes the combination. It trades per-endpoint code for schema design and query-cost controls.
- **Test failure combinations.** Use fakes that can be slow, fail, or return 404 independently, and assert the response for each combination of failures.

## Known uses

- Netflix redesigned its API around server-side adapters that combine many backend calls into device-specific responses, described by Daniel Jacobson on the Netflix Tech Blog.
- Spring Cloud Gateway, Kong, and Azure API Management can host aggregation logic in custom filters, plugins, or policies (Azure API Management's `send-request` policy issues extra backend calls from within a request).
- GraphQL servers, including federated setups such as Apollo Federation, act as aggregation gateways over many services.
- Ocelot, an open-source .NET API gateway, has a built-in "aggregates" feature that merges responses from several routes.

## Related patterns

- [API Gateway](../api-gateway/): the broader single-entry-point pattern; aggregation is one of its responsibilities.
- [API Composition](../api-composition/): the same idea framed as a query strategy for microservices, which may run in a gateway or in a service.
- [Backends for Frontends](../backends-for-frontends/): one aggregating gateway per client type, so each can shape its own responses.
- [Gateway Routing](../gateway-routing/): sends a request to one backend; aggregation sends it to several and combines the answers.
- [Gateway Offloading](../gateway-offloading/): moves shared concerns into the gateway; often deployed in the same component.
- [Chatty I/O](../chatty-i-o/): the anti-pattern that aggregation fixes at the network boundary.
- [Scatter-Gather](../scatter-gather/): the messaging pattern for broadcasting a request and combining replies, of which aggregation is a synchronous form.
- [Circuit Breaker](../circuit-breaker/): protects the aggregator from slow backends so one failure does not stall every response.

## References and further reading

- Microsoft, "Gateway Aggregation pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft, "Backends for Frontends pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. Chapter 8 covers the API gateway and API composition. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: API Composition", microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Chris Richardson, "Pattern: API Gateway / Backends for Frontends", microservices.io. <https://microservices.io/patterns/apigateway.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021.
- Sam Newman, "Pattern: Backends For Frontends", samnewman.io, 2015. <https://samnewman.io/patterns/architectural/bff/>
- Daniel Jacobson, "Embracing the Differences: Inside the Netflix API Redesign", Netflix Tech Blog, 2012.
- Wikipedia, "API management". <https://en.wikipedia.org/wiki/API_management>
