---
title: Self-Contained Systems
slug: self-contained-systems
category: architecture
kind: pattern
summary: Split a large application into a handful of autonomous web applications, each owning one business domain end to end with its own user interface, logic, and data, integrated mainly through links and asynchronous events.
aliases:
  - SCS
tags:
  - decomposition
  - web-architecture
  - team-autonomy
  - ui-integration
related:
  - microservice-architecture
  - micro-frontends
  - modular-monolith
  - bounded-context
  - decompose-by-business-capability
  - database-per-service
  - event-carried-state-transfer
  - progressive-enhancement
---

# Self-Contained Systems

## Summary

A self-contained system (SCS) is an autonomous web application that covers one business domain completely: its own user interface, its own business logic, and its own data store. A large system is built from several of them, typically 5 to 25 rather than hundreds, each owned by one team. They integrate primarily in the browser, through hyperlinks and included page fragments, and in the back end through asynchronous messages and replicated data rather than synchronous calls.

## Also known as

SCS. The approach is described and maintained by INNOQ and contributors at scs-architecture.org, and was shaped by large e-commerce rebuilds such as otto.de's move away from its monolithic shop.

## Intent

Let several teams build, deploy, and run parts of a large web application independently, with each part able to fulfill its primary use cases even when the others are down, by cutting the system vertically along domain lines and keeping integration loose.

## Problem

Picture an online retailer with one large web application: product catalog, search, shopping cart, checkout, customer accounts, and order history, all in one codebase with one database. Eight teams work on it. Every release requires coordinating all of them, a broken migration in the accounts schema blocks the checkout team's urgent fix, and the build takes forty minutes.

The obvious move is microservices, but a common version of that move creates new problems. The teams carve the back end into dozens of small services while a separate frontend team keeps one big single-page application that calls all of them. Now every feature needs a change in a back-end service and in the shared frontend, so teams are still coupled through the user interface. Showing an order page requires synchronous calls to the order, catalog, pricing, and account services, so if any one is slow, the page is slow; if any one is down, the page is broken. The organization has the operational cost of a distributed system and much of the coupling of the monolith (see [Distributed Monolith](../distributed-monolith/)).

## Context and forces

- **Several teams need to move independently.** Release coordination is the main bottleneck.
- **Most features belong to one business domain.** Checkout changes rarely need catalog changes.
- **The user sees one product.** Navigation, look and feel, and login must feel seamless across parts.
- **Synchronous call chains are fragile.** Each runtime dependency multiplies failure probability and latency.
- **Some data is needed everywhere.** Product names and prices show up in the cart, in orders, and in search.
- **Too many small parts is costly.** Hundreds of services need platform investment that many organizations do not have.

## Solution

Decompose the application vertically into self-contained systems, one per business domain or [Bounded Context](../bounded-context/). Each SCS is a complete web application with its own UI, logic, and storage, deployed independently and owned by one team. The characteristics listed at scs-architecture.org can be summarized as:

- **Autonomous.** An SCS contains all data, logic, and UI rendering for its domain and can fulfill its primary use cases on its own.
- **Own UI.** It serves its own web pages. There is no shared UI layer between systems, though pages can link to each other.
- **Own data and logic.** Each SCS brings its own storage; redundant copies of other systems' data are fine as long as the owner remains authoritative.
- **Asynchronous dependencies.** Other systems are not called synchronously within the SCS's own request-response cycle. Data from elsewhere is replicated in advance, or requests are buffered.
- **One team.** Each SCS is owned by one team, which has the final say on its code.
- **Optional service API.** An SCS may offer an API for mobile apps or other systems, but its main face is its web UI.
- **No shared business logic, little shared infrastructure.** Libraries such as database drivers are fine; shared domain code is not.

Integration happens in three ways, in order of preference:

1. **Links.** Navigation from one SCS to another is a plain hyperlink, with redirects to come back. This is [hypermedia](https://en.wikipedia.org/wiki/Hypermedia) doing what it was designed for.
2. **Transclusion.** A page includes a fragment served by another SCS, such as the header with the login status or a product teaser. This can happen on the server (Edge Side Includes, Server Side Includes) or in the browser via a small script that replaces a link with its content, which keeps the page usable if the fragment fails.
3. **Asynchronous back-end integration.** Systems publish events or feeds; others keep local copies of the data they need, an application of [Event-Carried State Transfer](../event-carried-state-transfer/) with [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency).

## Structure

```mermaid
flowchart LR
    B[Browser] --> CAT
    B --> ORD
    B --> ACC
    subgraph CAT[Catalog SCS]
      CUI[Web UI] --> CL[Logic] --> CDB[(Catalog DB)]
    end
    subgraph ORD[Ordering SCS]
      OUI[Web UI] --> OL[Logic] --> ODB[(Orders DB +<br/>product replica)]
    end
    subgraph ACC[Account SCS]
      AUI[Web UI and header fragment] --> AL[Logic] --> ADB[(Accounts DB)]
    end
    CL -. product events .-> OL
    OUI -. links .-> CUI
    OUI -. transcludes header .-> AUI
```

The browser talks to each SCS directly, typically through a reverse proxy that routes by URL path. The ordering SCS renders its own pages; it links to product pages served by the catalog SCS and includes the header fragment served by the account SCS. Product data it needs arrives asynchronously as events from the catalog and is stored locally, so showing and placing orders works even while the catalog is being redeployed.

## Example

The TypeScript below is part of an ordering SCS. It consumes product events from the catalog SCS into a local replica, and serves an order page that links to the catalog and transcludes the account header. It uses the standard Fetch API \`Request\` and \`Response\` types rather than a framework.

```typescript
// Local replica of catalog data, owned by the catalog SCS, copied here.
interface ProductSnapshot {
  sku: string;
  name: string;
  priceCents: number;
  version: number;
}

interface ProductChanged {
  type: "ProductChanged";
  sku: string;
  name: string;
  priceCents: number;
  version: number;
}

interface ProductReplica {
  get(sku: string): Promise<ProductSnapshot | undefined>;
  upsertIfNewer(snapshot: ProductSnapshot): Promise<void>;
}

// Runs in the background; the catalog SCS can be down without affecting order pages.
export async function consumeCatalogEvents(events: AsyncIterable<ProductChanged>, replica: ProductReplica) {
  for await (const event of events) {
    await replica.upsertIfNewer({ sku: event.sku, name: event.name, priceCents: event.priceCents, version: event.version });
  }
}

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Order { id: string; customerId: string; placedAt: string; lines: OrderLine[] }

interface OrderStore {
  find(orderId: string, customerId: string): Promise<Order | undefined>;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const money = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

export function orderPageHandler(orders: OrderStore, products: ProductReplica) {
  return async (request: Request, customerId: string): Promise<Response> => {
    const orderId = new URL(request.url).pathname.split("/").pop() ?? "";
    const order = await orders.find(orderId, customerId);
    if (!order) return new Response("Order not found", { status: 404 });

    const rows = await Promise.all(
      order.lines.map(async (line) => {
        const product = await products.get(line.sku);
        const name = escapeHtml(product?.name ?? line.sku);
        // Link to the catalog SCS: navigation is the loosest integration there is.
        return `<tr><td><a href="/catalog/products/${encodeURIComponent(line.sku)}">${name}</a></td>
          <td>${line.quantity}</td><td>${money(line.unitPriceCents * line.quantity)}</td></tr>`;
      }),
    );
    const total = order.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);

    const html = `<!doctype html>
<html lang="en">
<head><title>Order ${escapeHtml(order.id)}</title><link rel="stylesheet" href="/assets/shop.css"></head>
<body>
  <!-- Transclusion: a script swaps this link for the account SCS fragment; without it, the link still works. -->
  <a href="/account/fragments/header" data-transclude>Your account</a>
  <main>
    <h1>Order ${escapeHtml(order.id)}</h1>
    <table>${rows.join("")}</table>
    <p>Total: ${money(total)}</p>
  </main>
  <script src="/assets/transclude.js" defer></script>
</body>
</html>`;
    return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
  };
}
```

The small client-side transclusion script, typically shared as a static asset, looks like this:

```typescript
// /assets/transclude.ts, compiled to transclude.js
for (const link of document.querySelectorAll<HTMLAnchorElement>("a[data-transclude]")) {
  fetch(link.href, { headers: { accept: "text/html" } })
    .then((res) => (res.ok ? res.text() : Promise.reject(new Error(String(res.status)))))
    .then((html) => {
      const wrapper = document.createElement("div");
      wrapper.innerHTML = html; // same-origin fragment served by the account SCS
      link.replaceWith(...wrapper.childNodes);
    })
    .catch(() => {
      // Leave the plain link in place: the order page still works.
    });
}
```

Look at what the order page does not do. It does not call the catalog or the account system while rendering. Product names come from the local replica, navigation uses links, and the header arrives in the browser after the page is already usable. Any of the other systems can be down or mid-deployment and customers can still see their orders. Note that order lines store the unit price at the time of purchase; the replica supplies display names, never prices for past orders.

## When to use

- A large web application is built by several teams, and coordination between them is the main bottleneck.
- The domain splits into a handful of clear business areas (catalog, checkout, accounts, fulfillment) that mostly change independently.
- The product is primarily a web application, so UI integration through links and fragments is natural.
- You are replacing a monolith step by step and want each extracted part to be a complete, useful application.
- You want resilience against partial outages without building and operating hundreds of services.

## When to not use

- One or two teams build the whole thing; a [Modular Monolith](../modular-monolith/) gives most of the structure for far less cost.
- The user experience demands tight, highly interactive integration across domains on one screen, such as a single rich client where everything updates together.
- The main consumers are mobile apps or other machines, not browsers; the UI-centric integration buys little.
- Domains are so entangled that every feature crosses system boundaries; fix the domain boundaries first.
- The business cannot tolerate eventual consistency between parts, for example a price change that must appear everywhere in the same instant.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Teams deliver end to end, including UI, without cross-team coordination | A consistent look and feel across systems requires a shared style guide and assets |
| Failures stay inside one system; other systems keep working | Replicated data is eventually consistent and needs event plumbing |
| Fewer, larger units than microservices, so less operational overhead | Each system duplicates some infrastructure: build, deployment, monitoring |
| Technology choices can differ per system | Cross-domain pages (dashboards, a combined search) are awkward |
| Supports gradual migration from a monolith | Transclusion needs care with performance, caching, and security |

The central tension is between autonomy and a unified experience. Users expect one coherent product, which pulls toward shared UI code and live calls between systems; teams need independence, which pulls toward separate applications that know little about each other. SCS resolves it by pushing integration to the loosest point that still works: links before fragments, fragments before back-end calls, asynchronous replication before synchronous queries. Visual consistency comes from a shared style guide and static assets rather than a shared frontend codebase.

## Implementation notes

- **Draw boundaries along domains.** Use [Decompose by Business Capability](../decompose-by-business-capability/) or bounded contexts. A wrong cut forces constant cross-system traffic.
- **Route by URL path.** A reverse proxy that sends /catalog to one system and /orders to another keeps one domain name and avoids cross-origin issues for fragments.
- **Share assets, not code.** A versioned CSS and icon package gives a consistent look without coupling deployments.
- **Make fragments degrade gracefully.** Prefer [Progressive Enhancement](../progressive-enhancement/): render a link that works, and enhance it into included content when possible.
- **Replicate with versions.** Events should carry a version or timestamp so the replica can ignore out-of-order updates, as `upsertIfNewer` does.
- **Authentication is shared infrastructure.** [Single Sign-On](../single-sign-on/) with tokens or cookies valid across systems is one of the few things worth centralizing.
- **An SCS may contain microservices internally.** That is an implementation detail of the owning team.

## Known uses

- otto.de, a large German online retailer, rebuilt its shop in the early 2010s as independent vertical systems per business domain, an architecture widely cited as an SCS example.
- The scs-architecture.org site maintains a list of published case studies from organizations using the approach.
- INNOQ, whose consultants maintain the SCS website, has applied and documented the approach in client projects.

## Related patterns

- [Microservice Architecture](../microservice-architecture/): SCS can be seen as a specialization: fewer, larger units that include their UI and avoid synchronous calls to each other.
- [Micro Frontends](../micro-frontends/): splits the frontend by team; SCS goes further by making each part a full application with its own back end and data.
- [Modular Monolith](../modular-monolith/): the same domain boundaries inside one deployable unit, often a good first step toward SCS.
- [Bounded Context](../bounded-context/): the domain-driven design concept that usually defines an SCS's scope.
- [Database per Service](../database-per-service/): SCSs follow the same rule of owning their data.
- [Event-Carried State Transfer](../event-carried-state-transfer/): how an SCS keeps local copies of other systems' data.
- [Vertical Slice Architecture](../vertical-slice-architecture/): the same vertical-cut idea at the level of features inside one codebase.
- [Distributed Monolith](../distributed-monolith/): the failure mode SCS is designed to avoid.

## References and further reading

- INNOQ and contributors, "Self-contained Systems". <https://scs-architecture.org/>
- INNOQ and contributors, "SCS vs. Microservices". <https://scs-architecture.org/vs-ms.html>
- Eberhard Wolff, *Microservices: Flexible Software Architecture*, Addison-Wesley, 2016.
- Michael Geers, *Micro Frontends in Action*, Manning, 2020. <https://www.manning.com/books/micro-frontends-in-action>
- Cam Jackson, "Micro Frontends", martinfowler.com, 2019. <https://martinfowler.com/articles/micro-frontends.html>
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- "ROCA: Resource-oriented Client Architecture", web frontend recommendations often paired with SCS. <https://roca-style.org/>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly Media, 2021.
