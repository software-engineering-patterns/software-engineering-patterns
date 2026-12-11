---
title: Backends for Frontends
slug: backends-for-frontends
category: cloud
kind: pattern
summary: Give each kind of user interface its own server-side backend, owned by the team that builds that interface, so that each client gets an API shaped for its screens instead of a compromise shared by all.
aliases:
  - BFF
  - Backend for Frontend
tags:
  - api
  - microservices
  - mobile
  - team-topology
related:
  - api-gateway
  - gateway-aggregation
  - api-composition
  - remote-facade
  - graceful-degradation
  - conways-law
  - schema-federation
  - stream-aligned-team
---

# Backends for Frontends

## Summary

Backends for Frontends (BFF) puts a thin server-side component behind each distinct user experience: one for the mobile app, one for the web app, perhaps one for partner integrations. Each BFF calls the shared downstream services, aggregates and trims their data, and exposes exactly the API its client needs. The team that builds the user interface usually owns its BFF too, so it can change both sides of that API together.

## Also known as

BFF, Backend for Frontend. Phil Calçado coined the name for the approach he helped build at SoundCloud, and Sam Newman's 2015 article made it widely known.

## Intent

Let each kind of client evolve quickly and efficiently by giving it a dedicated backend that tailors downstream services to that client's needs, instead of forcing all clients through one general-purpose API that fits none of them well.

## Problem

An online store has a web app and a native mobile app. Both talk to one general-purpose API that sits in front of the orders, catalog, and shipping services. The "My orders" screen shows recent orders with a thumbnail, a delivery estimate, and a total.

The web team wants rich data: full line items, large images, tracking history, return eligibility. The API returns all of it. The mobile app needs a fraction of that, but it receives the same 180 KB payload for ten orders, over a cellular connection, and then makes a separate call per order for tracking because the general API does not include it. The screen takes four seconds to load on a train.

The mobile team asks the API team for a compact endpoint. The API team is also handling a request from the web team, a partner integration, and the orders team's schema change, and has to balance them all. The mobile change lands three sprints later, behind a `?client=mobile` flag that the web team now has to know about. Over a year the general-purpose API fills with client-specific flags and special cases, and every change needs coordination among four teams. Newman describes exactly this drift: a shared API backend acquires many responsibilities, gets its own team, and becomes a bottleneck between client teams and the services they depend on.

## Context and forces

- **Clients differ.** Screen size, bandwidth, battery, interaction style, and release cadence vary widely between web, mobile, smart TVs, and partner systems.
- **Chatty clients are slow.** Several round trips from a phone over a high-latency network cost far more than the same calls inside a data center.
- **Teams want autonomy.** A UI team that must queue changes behind a shared API team ships slowly.
- **Downstream services should stay generic.** Domain services should not grow per-client endpoints.
- **Duplication creeps in.** Several BFFs may repeat similar aggregation and client code.
- **Every new backend costs.** Each BFF is a service to build, deploy, secure, and run.

## Solution

Create one backend per user experience. Each BFF:

- exposes an API designed around its client's screens and interactions,
- calls downstream services in parallel where possible and aggregates their results,
- trims, reshapes, and formats data for the client (image sizes, localized strings, pagination),
- decides how to degrade when a downstream service is slow or down,
- holds client-specific concerns such as session handling or token exchange for that client.

The participants are:

- **Client application**: the web, mobile, or partner front end.
- **BFF**: the server-side half of that client, inside your network perimeter.
- **Downstream services**: domain services such as orders, catalog, and shipping, which stay client-agnostic.
- **Owning team**: ideally the same team that builds the client, so the BFF changes in step with the UI.

How many BFFs? A guideline Newman credits to Stewart Gleadow is "one experience, one BFF". If the iOS and Android apps offer the same experience and one team builds both, they can share a BFF. If the experiences diverge, or different teams own them, separate BFFs keep each one focused. Team structure matters here, a direct consequence of [Conway's Law](../conways-law/).

BFF is often confused with its neighbors. An [API Gateway](../api-gateway/) is a single entry point for all clients that handles routing and cross-cutting concerns; you can run one gateway per client type, which is how Chris Richardson describes the BFF variant of the API gateway. [Gateway Aggregation](../gateway-aggregation/) and [API Composition](../api-composition/) describe the mechanism of combining several calls into one, which a BFF uses; the BFF's defining trait is that it is dedicated to one client and owned by that client's team.

## Structure

```mermaid
flowchart LR
    Web["Web app"] --> WebBFF["Web BFF"]
    Mobile["Mobile app (iOS and Android)"] --> MobBFF["Mobile BFF"]
    Partner["Partner integrations"] --> PartBFF["Partner BFF"]
    WebBFF --> Orders["Orders service"]
    WebBFF --> Catalog["Catalog service"]
    WebBFF --> Shipping["Shipping service"]
    MobBFF --> Orders
    MobBFF --> Catalog
    MobBFF --> Shipping
    PartBFF --> Orders
```

Each client calls only its own BFF. The mobile BFF turns one request for "My orders" into one call to the orders service followed by parallel calls to catalog and shipping, then returns a compact list of cards. The web BFF calls the same services but returns richer data. The partner BFF exposes a stable, versioned subset for third parties. Downstream services do not know which client is behind a request.

## Example

The mobile BFF below serves the "My orders" screen. Orders are required; thumbnails and tracking are optional and degrade gracefully, so a slow shipping service costs the user a tracking line, not the whole screen. Prices are formatted on the server in the user's locale, and image URLs are the thumbnail size the app actually displays.

```typescript
// mobile-bff/my-orders.ts
interface OrderLine { sku: string; quantity: number }
interface Order {
  id: string;
  status: "placed" | "packed" | "shipped" | "delivered" | "canceled";
  lines: OrderLine[];
  totalCents: number;
  currency: string;
  shipmentId?: string;
}
interface CatalogItem { sku: string; images: { size: "thumb" | "medium" | "large"; url: string }[] }
interface Shipment { id: string; carrier: string; estimatedDelivery?: string; latestEvent?: string }

export interface Downstream {
  listRecentOrders(customerId: string, limit: number, signal: AbortSignal): Promise<Order[]>;
  getCatalogItems(skus: string[], signal: AbortSignal): Promise<CatalogItem[]>;
  getShipments(ids: string[], signal: AbortSignal): Promise<Shipment[]>;
}

// Exactly what one card on the mobile screen shows.
export interface MobileOrderCard {
  orderId: string;
  headline: string;
  total: string;
  itemCount: number;
  thumbnails: string[];
  tracking: { carrier: string; latest: string } | null;
}

export interface MyOrdersResponse {
  cards: MobileOrderCard[];
  degraded: ("thumbnails" | "tracking")[];
}

function headlineFor(order: Order, shipment: Shipment | undefined, locale: string): string {
  if (order.status === "delivered") return "Delivered";
  if (order.status === "canceled") return "Canceled";
  if (shipment?.estimatedDelivery) {
    const day = new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric" });
    return `Arrives ${day.format(new Date(shipment.estimatedDelivery))}`;
  }
  return order.status === "shipped" ? "On its way" : "Preparing your order";
}

export async function getMyOrders(customerId: string, locale: string, downstream: Downstream): Promise<MyOrdersResponse> {
  const orders = await downstream.listRecentOrders(customerId, 10, AbortSignal.timeout(800));

  const skus = [...new Set(orders.flatMap((o) => o.lines.slice(0, 3).map((l) => l.sku)))];
  const shipmentIds = orders.flatMap((o) => (o.shipmentId ? [o.shipmentId] : []));

  const [catalog, shipping] = await Promise.allSettled([
    skus.length ? downstream.getCatalogItems(skus, AbortSignal.timeout(400)) : Promise.resolve([]),
    shipmentIds.length ? downstream.getShipments(shipmentIds, AbortSignal.timeout(400)) : Promise.resolve([]),
  ]);

  const degraded: MyOrdersResponse["degraded"] = [];
  if (catalog.status === "rejected") degraded.push("thumbnails");
  if (shipping.status === "rejected") degraded.push("tracking");

  const thumbBySku = new Map(
    (catalog.status === "fulfilled" ? catalog.value : []).map((item) => [
      item.sku,
      item.images.find((image) => image.size === "thumb")?.url,
    ]),
  );
  const shipmentById = new Map((shipping.status === "fulfilled" ? shipping.value : []).map((s) => [s.id, s]));

  const cards = orders.map((order): MobileOrderCard => {
    const shipment = order.shipmentId ? shipmentById.get(order.shipmentId) : undefined;
    return {
      orderId: order.id,
      headline: headlineFor(order, shipment, locale),
      total: new Intl.NumberFormat(locale, { style: "currency", currency: order.currency }).format(order.totalCents / 100),
      itemCount: order.lines.reduce((sum, line) => sum + line.quantity, 0),
      thumbnails: order.lines
        .slice(0, 3)
        .map((line) => thumbBySku.get(line.sku))
        .filter((url): url is string => url !== undefined),
      tracking: shipment?.latestEvent ? { carrier: shipment.carrier, latest: shipment.latestEvent } : null,
    };
  });

  return { cards, degraded };
}
```

The HTTP handler is thin. Authentication was handled at the edge, so the BFF reads the verified customer ID from a trusted header, and it tells caches that this response is private and short-lived.

```typescript
// mobile-bff/routes.ts
export async function handleMyOrders(request: Request, downstream: Downstream): Promise<Response> {
  const customerId = request.headers.get("x-verified-customer-id");
  if (!customerId) return new Response(null, { status: 401 });
  const locale = request.headers.get("accept-language")?.split(",")[0] ?? "en-US";

  try {
    const body = await getMyOrders(customerId, locale, downstream);
    return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
  } catch {
    // Orders are required for this screen; without them there is nothing useful to show.
    return Response.json({ title: "Orders are temporarily unavailable" }, { status: 503, headers: { "retry-after": "5" } });
  }
}
```

The mobile app makes one request and renders the cards. If `degraded` contains `"tracking"`, it hides the tracking row instead of showing an error. The web BFF, owned by the web team, exposes a different endpoint that returns full line items and the tracking timeline. Neither team waits for the other.

## When to use

- Clients differ significantly in the data they need, the shape they want it in, or the network conditions they work under.
- Mobile or embedded clients would otherwise make many round trips to assemble one screen.
- A shared general-purpose API has become a coordination bottleneck between client teams.
- Separate teams own separate clients, and you want each to ship without negotiating with the others.
- You need a place inside your perimeter for client-specific concerns such as token handling for single-page apps, server-side rendering, or response formatting.

## When to not use

- You have one client, or several clients with nearly identical needs. One API is simpler.
- The downstream services already expose coarse-grained, client-friendly APIs, so the BFF would be a pass-through.
- You cannot staff ownership. A BFF without a clear owning team becomes the shared bottleneck you were trying to escape.
- A single, flexible query layer such as [GraphQL](https://en.wikipedia.org/wiki/GraphQL) already lets each client ask for exactly what it needs, and your teams are comfortable with that model (see [Schema Federation](../schema-federation/)).
- Latency budgets cannot absorb an extra network hop, and clients can call well-designed services directly.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each client gets an API shaped for its screens and network | More services to build, deploy, monitor, and secure |
| Fewer round trips and smaller payloads for constrained clients | Aggregation and client code are duplicated across BFFs |
| Client teams change UI and backend together, without queuing | Another network hop between client and services |
| Domain services stay generic and free of client flags | Risk of business logic leaking into BFFs |
| Failure handling and degradation tuned per client | Needs clear team ownership to stay focused |

The central tension is between autonomy and duplication. Separate BFFs let each team move independently and keep each API tight, at the price of similar code in several places. Newman is explicit that he tolerates duplication across services more readily than duplication within one, because extracting shared code creates coupling. Keep BFFs thin: they compose and shape, and the business rules stay in domain services. When the same aggregation appears in a third BFF, consider pushing it into a downstream service.

## Implementation notes

- **Keep domain logic out.** A BFF decides what to show, not whether an order can be canceled. Put rules in the service that owns them.
- **Parallelize and set budgets.** Issue independent downstream calls concurrently, give each a [Timeout](../timeout/), and decide which ones are required.
- **Design for partial responses.** Return what you have and tell the client what is missing, as with the `degraded` list above, so it can render accordingly ([Graceful Degradation](../graceful-degradation/)).
- **Share infrastructure, not features.** Use a common service template for logging, tracing, and authentication plumbing; avoid a shared library of screen-specific logic.
- **Put cross-cutting edge concerns in front.** TLS, rate limiting, and token validation can live in an API gateway in front of the BFFs (see [Gateway Offloading](../gateway-offloading/)).
- **Version with the client.** Mobile apps stay installed for months; a BFF must support several app versions at once.

## Known uses

- SoundCloud, where Phil Calçado and colleagues introduced BFFs during their move away from a monolith; Calçado's 2015 article describes it.
- REA Group, where Newman describes the stricter model of one BFF per mobile platform.
- Netflix tailored its API per device family with client-specific adapter code running on the server, an early relative of the pattern described in its engineering blog.

## Related patterns

- [API Gateway](../api-gateway/): a single entry point for all clients; a BFF is a client-specific backend, sometimes implemented as one gateway per client type.
- [Gateway Aggregation](../gateway-aggregation/): the aggregation technique a BFF relies on.
- [API Composition](../api-composition/): composing data from several services for a query, which BFFs often perform.
- [Gateway Offloading](../gateway-offloading/): moves shared edge concerns out of BFFs into a common gateway.
- [Remote Facade](../remote-facade/): a coarse-grained interface over fine-grained objects to reduce round trips, the in-application ancestor of the idea.
- [Graceful Degradation](../graceful-degradation/): how a BFF keeps a screen useful when optional dependencies fail.
- [Schema Federation](../schema-federation/): a GraphQL alternative where clients query a unified schema instead of dedicated backends.
- [Conway's Law](../conways-law/): explains why BFF boundaries tend to follow team boundaries.

## References and further reading

- Sam Newman, "Pattern: Backends For Frontends", samnewman.io, 2015. <https://samnewman.io/patterns/architectural/bff/>
- Phil Calçado, "The Back-end for Front-end Pattern (BFF)", philcalcado.com, 2015. <https://philcalcado.com/2015/09/18/the_back_end_for_front_end_pattern_bff.html>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2nd edition, O'Reilly Media, 2021.
- Microsoft, "Backends for Frontends pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends>
- Chris Richardson, "Pattern: API Gateway / Backends for Frontends", microservices.io. <https://microservices.io/patterns/apigateway.html>
- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Remote Facade".
