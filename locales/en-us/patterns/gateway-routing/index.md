---
title: Gateway Routing
slug: gateway-routing
category: cloud
kind: pattern
summary: Expose many services, or many versions of one service, behind a single endpoint and let a gateway route each request to the right backend based on its path, host, headers, or other attributes.
aliases:
  - Layer 7 routing
  - Request routing
tags:
  - cloud
  - microservices
  - routing
  - deployment
related:
  - api-gateway
  - gateway-aggregation
  - gateway-offloading
  - content-based-router
  - strangler-fig-application
  - canary-release
  - blue-green-deployment
  - server-side-discovery
---

# Gateway Routing

## Summary

Gateway Routing places a gateway at one public endpoint and has it forward each request to the appropriate backend service, using rules that match on path, host name, HTTP method, headers, or query parameters. Clients know one address; the mapping from that address to services lives in gateway configuration. That indirection lets you split, merge, move, and version services without telling clients.

## Also known as

Layer 7 routing (after the application layer of the [OSI model](https://en.wikipedia.org/wiki/OSI_model)), request routing, path-based or host-based routing.

## Intent

Decouple the addresses clients use from the topology of your services by routing requests through a single endpoint that maps them to the correct backend service or version.

## Problem

A travel booking company starts with one application at `api.example.com`. Over two years it breaks the application into services: flights, hotels, car rentals, payments, and user profiles. Each service gets its own host name and port. The web front end, the iOS app, the Android app, and three partner integrations now each carry a list of five base URLs.

Then the hotel service is split into search and booking. Every client must learn a sixth address. The payments team wants to move to a new region, which changes its host name. A partner hard-coded the old flights URL in a system they update twice a year. Each infrastructure change becomes a coordinated release across teams and companies.

The same problem appears with versions. To roll out a new pricing engine for flights, you want 5 percent of traffic to go to version 2 while 95 percent stays on version 1. If clients pick the address, you cannot control that split; if each client must implement the split, you have six implementations of it.

## Context and forces

- **Clients should depend on a stable contract.** Addresses that change with your internal structure force client changes you do not control.
- **Service boundaries evolve.** Splitting, merging, and relocating services is a normal part of a healthy microservice architecture.
- **Deployments want traffic control.** Canary releases, blue-green switches, and A/B tests need someone to decide, per request, which version answers.
- **A single entry point is a single point of failure.** The gateway must be highly available and fast.
- **Routing rules accumulate.** Without ownership and tests, a gateway's routing table grows into an unreadable list of overlapping regular expressions.
- **Each hop costs latency.** Routing adds a small but real overhead to every request.

## Solution

Deploy a gateway, typically a reverse proxy, at the single public endpoint. Configure an ordered set of routing rules. Each rule has:

- **A match**: path prefix, exact path, host name, method, header value, query parameter, or a weighted random choice.
- **A destination**: a backend service, usually by logical name resolved through [Server-Side Discovery](../server-side-discovery/) or a load balancer.
- **Optional rewrites**: strip a path prefix, add a header, change the host.

The gateway evaluates each request against the rules and forwards it to the first match (or the most specific match, depending on the product). It does not change the meaning of the request or combine responses.

The participants are:

- **Clients**: use one base URL.
- **Routing gateway**: holds the route table and forwards requests.
- **Backend services and versions**: each registered as a destination.
- **Route table owner**: a platform team or a GitOps repository where each service team contributes its own routes.

This is the narrowest of the three Azure gateway patterns. [Gateway Aggregation](../gateway-aggregation/) sends one request to many services and merges the results. [Gateway Offloading](../gateway-offloading/) moves shared concerns like TLS into the gateway. Routing only answers "where does this request go?" Compare [Content-Based Router](../content-based-router/) from enterprise integration, which makes the same decision for messages on a channel rather than for synchronous HTTP requests, and Martin Fowler's [Gateway](../gateway/), an object that wraps access to an external system inside your code.

## Structure

```mermaid
flowchart LR
    C[Clients] --> G{Routing gateway<br/>api.example.com}
    G -->|/flights/*, 95%| F1[Flights v1]
    G -->|/flights/*, 5%| F2[Flights v2]
    G -->|/hotels/search/*| HS[Hotel search]
    G -->|/hotels/bookings/*| HB[Hotel booking]
    G -->|/payments/*| P[Payments]
    G -->|anything else| L[Legacy monolith]
```

Every request enters at one address. The gateway matches the path against its table, picks a destination (splitting flights traffic by weight), and forwards the request. The final catch-all route sends anything unmatched to the legacy monolith, which is exactly how the [Strangler Fig Application](../strangler-fig-application/) migration works: routes move one by one from the catch-all to new services.

## Example

The TypeScript router below supports path-prefix and header matches, weighted destinations for canaries, prefix stripping, and a sticky key so a given user consistently sees the same version during a canary.

```typescript
interface WeightedTarget { url: string; weight: number }

interface RouteRule {
  name: string;
  pathPrefix: string;
  methods?: ReadonlyArray<string>;
  header?: { name: string; equals: string };
  stripPrefix?: string; // remove this leading path before forwarding
  targets: ReadonlyArray<WeightedTarget>;
}

// Stable hash in [0, 1) so the same user lands on the same canary bucket.
function bucket(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) / 2 ** 32;
}

function chooseTarget(targets: ReadonlyArray<WeightedTarget>, stickyKey: string | null): WeightedTarget {
  const total = targets.reduce((sum, t) => sum + t.weight, 0);
  let point = (stickyKey ? bucket(stickyKey) : Math.random()) * total;
  for (const target of targets) {
    if ((point -= target.weight) < 0) return target;
  }
  return targets[targets.length - 1]!;
}

export class RoutingGateway {
  // Longest prefix first, so /hotels/search wins over /hotels.
  private readonly rules: RouteRule[];

  constructor(rules: RouteRule[], private readonly fallback: string) {
    this.rules = [...rules].sort((a, b) => b.pathPrefix.length - a.pathPrefix.length);
  }

  resolve(request: Request): { rule: string; target: URL } {
    const url = new URL(request.url);
    const rule = this.rules.find(
      (r) =>
        (url.pathname === r.pathPrefix || url.pathname.startsWith(r.pathPrefix + "/")) &&
        (!r.methods || r.methods.includes(request.method)) &&
        (!r.header || request.headers.get(r.header.name) === r.header.equals),
    );
    if (!rule) return { rule: "fallback", target: new URL(url.pathname + url.search, this.fallback) };

    const chosen = chooseTarget(rule.targets, request.headers.get("x-user-id"));
    const path = rule.stripPrefix && url.pathname.startsWith(rule.stripPrefix)
      ? url.pathname.slice(rule.stripPrefix.length) || "/"
      : url.pathname;
    return { rule: rule.name, target: new URL(path + url.search, chosen.url) };
  }

  async handle(request: Request): Promise<Response> {
    const { rule, target } = this.resolve(request);
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", new URL(request.url).host);
    headers.set("x-route", rule);
    return fetch(target, {
      method: request.method,
      headers,
      body: request.body,
      duplex: "half",
      redirect: "manual", // let the client see backend redirects
    } as RequestInit);
  }
}
```

The route table is data, which is what makes routing cheap to change:

```typescript
const gateway = new RoutingGateway(
  [
    {
      name: "flights",
      pathPrefix: "/flights",
      stripPrefix: "/flights",
      targets: [
        { url: "http://flights-v1.internal", weight: 95 },
        { url: "http://flights-v2.internal", weight: 5 }, // canary
      ],
    },
    {
      name: "flights-beta-testers",
      pathPrefix: "/flights/quotes",
      header: { name: "x-beta", equals: "pricing-v2" },
      stripPrefix: "/flights",
      targets: [{ url: "http://flights-v2.internal", weight: 1 }],
    },
    { name: "hotel-search", pathPrefix: "/hotels/search", targets: [{ url: "http://hotel-search.internal", weight: 1 }] },
    { name: "hotel-booking", pathPrefix: "/hotels/bookings", methods: ["GET", "POST", "DELETE"], targets: [{ url: "http://hotel-booking.internal", weight: 1 }] },
    { name: "payments", pathPrefix: "/payments", targets: [{ url: "http://payments.eu-west.internal", weight: 1 }] },
  ],
  "http://legacy-monolith.internal", // strangler fig: everything not yet migrated
);

const decision = gateway.resolve(new Request("https://api.example.com/flights/quotes?from=SEA&to=JFK", {
  headers: { "x-beta": "pricing-v2" },
}));
console.log(decision.rule, decision.target.href); // flights-beta-testers http://flights-v2.internal/quotes?from=SEA&to=JFK
```

The beta rule wins for that request because it has the longer prefix and its header matches. A user without the header falls through to the weighted `flights` rule, where their `x-user-id` decides, stably, whether they land in the 5 percent canary. Prefix stripping and base-path handling are the most common source of routing mistakes, so a route table deserves unit tests like this one that assert exact target URLs, query strings included.

## When to use

- Clients must reach several services and you want them to use one base URL that survives internal reorganization.
- You run several versions of a service at once and need to split traffic for a [Canary Release](../canary-release/), [Blue-Green Deployment](../blue-green-deployment/), or A/B test.
- You are migrating from a monolith with a [Strangler Fig Application](../strangler-fig-application/) approach and need to move endpoints one at a time.
- You want to consolidate public endpoints behind one domain for simpler TLS, DNS, and firewall rules.
- Different tenants or regions should be served by different backends while sharing a public address.

## When to not use

- A single service with a single version: a load balancer is enough.
- Internal service-to-service calls in a cluster that already has service discovery and a [Service Mesh](../service-mesh/); sending them back through an edge gateway adds latency and a bottleneck.
- When clients need data from several services in one response. Routing cannot combine responses; that is [Gateway Aggregation](../gateway-aggregation/).
- When routing decisions require business data, such as "send premium customers to the fast cluster" based on a database lookup. Keep the gateway stateless and put that decision in a service, or encode the attribute in a signed token claim the gateway can read.
- When very high throughput or very low latency traffic, such as streaming media, would pay the gateway's overhead on every byte. Route at the DNS or load-balancer level instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients see one stable endpoint | The gateway is a single point of failure unless replicated |
| Services can split, merge, or move without client changes | Adds a network hop and some latency to every request |
| Traffic splitting enables canaries, blue-green, and A/B tests | Route tables grow complex and overlapping without discipline |
| Simplifies TLS, DNS, and firewall configuration | A misconfigured route can break many services at once |
| Supports incremental migration from monoliths | Can hide which service actually handled a request unless you log it |

The central tension is indirection versus transparency. The gateway's value comes from hiding where requests go, and that same hiding makes failures harder to diagnose and misroutes harder to spot. Keep the indirection, but make it observable: log the matched rule and destination for every request, expose the route table, and test it like code.

## Implementation notes

- **Prefer longest-prefix or explicit priority.** Ambiguous ordering is the classic routing bug. Make the precedence rule explicit and test it.
- **Watch path boundaries.** A prefix of `/pay` also matches `/payments` unless you match on segment boundaries, as the example does.
- **Test the route table.** Assert exact target URLs for representative requests, including prefix stripping and query strings.
- **Make canaries sticky.** Hash a stable key (user ID, session ID) so a user does not flip between versions on every request.
- **Log the decision.** Record the matched rule and target on every request, and add it as a response header in non-production environments.
- **Distribute ownership.** Let service teams own their routes in a shared configuration repository with review, or use a model like the Kubernetes Gateway API, where application teams attach routes to a gateway the platform team runs.
- **Keep health checking in the loop.** Route only to healthy backends; combine with [Health Endpoint Monitoring](../health-endpoint-monitoring/).
- **Version deliberately.** Path-based (`/v2/`) and header-based versioning both work through routing; pick one and apply it consistently.

## Known uses

- NGINX, HAProxy, Envoy, and Traefik route by host and path in front of countless web applications.
- Kubernetes Ingress resources and the Kubernetes Gateway API's `HTTPRoute` express path, header, and weighted routing declaratively.
- Azure Application Gateway, Azure Front Door, Amazon API Gateway, and AWS Application Load Balancer listener rules provide managed path and host routing.
- Netflix Zuul served as the routing edge for Netflix's API and supported canary and stress testing by routing a fraction of traffic.

## Related patterns

- [API Gateway](../api-gateway/): the broader entry-point pattern; routing is its most basic duty.
- [Gateway Aggregation](../gateway-aggregation/): fans one request out to many services, where routing sends it to one.
- [Gateway Offloading](../gateway-offloading/): centralizes cross-cutting concerns, usually in the same gateway.
- [Content-Based Router](../content-based-router/): the messaging equivalent, choosing a channel based on message content.
- [Strangler Fig Application](../strangler-fig-application/): uses a routing layer to move functionality from a legacy system one route at a time.
- [Canary Release](../canary-release/): relies on weighted routing to expose a new version to a small share of users.
- [Blue-Green Deployment](../blue-green-deployment/): switches all traffic between two environments with a routing change.
- [Server-Side Discovery](../server-side-discovery/): resolves the logical destinations that routing rules name.

## References and further reading

- Microsoft, "Gateway Routing pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing>
- Microsoft, "Strangler Fig pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Chris Richardson, "Pattern: API Gateway / Backends for Frontends", microservices.io. <https://microservices.io/patterns/apigateway.html>
- Martin Fowler, "StranglerFigApplication", martinfowler.com, 2004. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Danilo Sato, "CanaryRelease", martinfowler.com, 2014. <https://martinfowler.com/bliki/CanaryRelease.html>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. See "Content-Based Router". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Kubernetes, "Gateway API" documentation. <https://gateway-api.sigs.k8s.io/>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021.
