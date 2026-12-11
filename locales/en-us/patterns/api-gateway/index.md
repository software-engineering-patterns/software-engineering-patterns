---
title: API Gateway
slug: api-gateway
category: microservices
kind: pattern
summary: Put a single entry point in front of your microservices that routes, composes, and secures client requests so clients never talk to internal services directly.
aliases:
  - Edge Service
  - Edge Gateway
tags:
  - microservices
  - api
  - routing
  - security
  - distributed-systems
related:
  - gateway-routing
  - gateway-aggregation
  - gateway-offloading
  - backends-for-frontends
  - api-composition
  - server-side-discovery
  - rate-limiting
  - facade
---

# API Gateway

## Summary

An API gateway is a server that sits between external clients and your microservices. Clients send every request to the gateway, which authenticates it, routes it to the right service, and sometimes fans it out to several services and merges the answers. The internal service landscape can then change freely while the public API stays stable.

## Also known as

Edge Service, Edge Gateway. Microsoft's Azure Architecture Center splits the responsibilities into three named patterns: [Gateway Routing](../gateway-routing/), [Gateway Aggregation](../gateway-aggregation/), and [Gateway Offloading](../gateway-offloading/).

## Intent

Give each kind of client one stable, coarse-grained, secured entry point, and hide from it how the system is partitioned into services, where those services run, and which protocols they speak internally.

## Problem

A food delivery company has a mobile app whose order screen shows the order status, the courier's location, the restaurant's details, the line items with prices, and any loyalty points earned. Behind the scenes that is five services: Order, Delivery, Restaurant, Pricing, and Loyalty.

If the app calls each service directly, a few things go wrong at once. The phone makes five round trips over a slow cellular link, so the screen takes seconds to load. Every service needs a public address, a TLS certificate, and its own copy of token validation and rate limiting. The app hard-codes the service decomposition: when the team later merges Pricing into Order, every installed copy of the app breaks, and app store releases take days to roll out. Some services speak [gRPC](https://en.wikipedia.org/wiki/GRPC) or consume messages, which a browser cannot easily call. And the attack surface is now every internal service instead of one hardened door.

## Context and forces

- **Fine-grained services, coarse-grained clients.** Services are split by business capability; a screen needs data from many of them.
- **Network cost differs by client.** Round trips are cheap inside a data center and expensive over mobile networks.
- **Clients update slowly.** Mobile apps and third-party integrations cannot be changed in lockstep with service refactoring.
- **Cross-cutting concerns repeat.** Authentication, TLS termination, rate limiting, request logging, and CORS (Cross-Origin Resource Sharing) would otherwise be reimplemented in every service.
- **Protocols vary.** Internal services may use gRPC, messaging, or HTTP with internal-only conventions.
- **A central component is a risk.** Anything every request passes through can become a bottleneck, a single point of failure, and an organizational choke point.

## Solution

Introduce a gateway service at the edge. Clients know only the gateway's address. The gateway performs some combination of three jobs:

- **Routing**: map an external path, such as `/api/orders/*`, to an internal service and forward the request, a [reverse proxy](https://en.wikipedia.org/wiki/Reverse_proxy) in its simplest form.
- **Composition**: handle one client request by calling several services, often concurrently, and assemble one response. This is [API Composition](../api-composition/) hosted at the edge.
- **Offloading**: perform cross-cutting work once, before the request reaches any service: TLS termination, validating an [Access Token](../access-token/), [Rate Limiting](../rate-limiting/), caching, compression, and request logging.

The gateway also translates between public and internal protocols, and it often finds service instances through [Server-Side Discovery](../server-side-discovery/) or a [Service Registry](../service-registry/).

When different clients need very different APIs, you run one gateway per client type instead of one shared gateway. That variant is [Backends for Frontends](../backends-for-frontends/): a mobile backend, a web backend, and a public partner API, each owned by the team that builds that client.

The participants are:

- **Clients**: browsers, mobile apps, partner systems.
- **API gateway**: the single entry point, holding the routing table, composition handlers, and edge policies.
- **Backend services**: the microservices that do the real work, reachable only from inside the network.
- **Identity provider**: issues tokens that the gateway validates.
- **Service registry or load balancer**: tells the gateway where healthy instances are.

## Structure

```mermaid
flowchart LR
    M[Mobile app] --> GW
    W[Web app] --> GW
    P[Partner system] --> GW
    subgraph Edge
        GW[API gateway<br/>auth, rate limits, routing, composition]
    end
    subgraph Internal["Internal network"]
        O[Order service]
        D[Delivery service]
        R[Restaurant service]
        L[Loyalty service]
    end
    GW -->|/api/orders/*| O
    GW -->|/api/deliveries/*| D
    GW -->|"GET /api/order-details/:id (fan-out)"| O
    GW --> D
    GW --> R
    GW --> L
```

Simple paths are forwarded to one service. The order-details endpoint is a composition: the gateway calls Order first, then Delivery, Restaurant, and Loyalty in parallel using identifiers from the order, and returns one document. Every request passes the edge policies before anything reaches the internal network.

## Example

This gateway uses the web-standard `Request` and `Response` types (available in Node.js 18 and later, Deno, and Bun). It validates a bearer token once, applies a per-client rate limit, routes plain paths, and composes the order-details screen with partial results when optional services fail.

```typescript
type Handler = (req: Request, ctx: RequestContext) => Promise<Response>;

interface RequestContext {
  userId: string;
  requestId: string;
}

interface TokenVerifier {
  verify(token: string): Promise<{ sub: string } | null>;
}

interface RateLimiter {
  tryAcquire(key: string): boolean;
}

const SERVICES = {
  orders: "http://orders.internal:8080",
  deliveries: "http://deliveries.internal:8080",
  restaurants: "http://restaurants.internal:8080",
  loyalty: "http://loyalty.internal:8080",
} as const;

async function callService<T>(base: string, path: string, ctx: RequestContext, timeoutMs = 800): Promise<T> {
  const res = await fetch(base + path, {
    headers: { "x-user-id": ctx.userId, "x-request-id": ctx.requestId },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${base}${path} returned ${res.status}`);
  return (await res.json()) as T;
}

// Plain routing: forward the request to one service, keeping method and body.
function forwardTo(base: string): Handler {
  return async (req, ctx) => {
    const url = new URL(req.url);
    const headers = new Headers(req.headers);
    headers.delete("authorization"); // services trust the gateway, not raw client tokens
    headers.set("x-user-id", ctx.userId);
    headers.set("x-request-id", ctx.requestId);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    return fetch(base + url.pathname.replace(/^\/api/, "") + url.search, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
      signal: AbortSignal.timeout(2000),
    });
  };
}

interface Order { id: string; restaurantId: string; deliveryId: string; status: string; totalCents: number }

// Composition: one client call, four service calls, one response.
const orderDetails: Handler = async (req, ctx) => {
  const orderId = new URL(req.url).pathname.split("/").pop()!;
  const order = await callService<Order>(SERVICES.orders, `/orders/${orderId}`, ctx);

  const [delivery, restaurant, loyalty] = await Promise.allSettled([
    callService(SERVICES.deliveries, `/deliveries/${order.deliveryId}`, ctx),
    callService(SERVICES.restaurants, `/restaurants/${order.restaurantId}`, ctx),
    callService(SERVICES.loyalty, `/points?orderId=${orderId}`, ctx, 300),
  ]);

  const value = (r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? r.value : null);
  return Response.json({
    order,
    delivery: value(delivery),
    restaurant: value(restaurant),
    loyalty: value(loyalty), // optional: the screen hides the badge when null
  });
};

const routes: Array<[RegExp, Handler]> = [
  [/^\/api\/order-details\/[\w-]+$/, orderDetails],
  [/^\/api\/orders(\/|$)/, forwardTo(SERVICES.orders)],
  [/^\/api\/deliveries(\/|$)/, forwardTo(SERVICES.deliveries)],
];

export function createGateway(tokens: TokenVerifier, limiter: RateLimiter) {
  return async (req: Request): Promise<Response> => {
    const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
    const claims = token ? await tokens.verify(token) : null;
    if (!claims) return new Response("Unauthorized", { status: 401 });
    if (!limiter.tryAcquire(claims.sub)) {
      return new Response("Too Many Requests", { status: 429, headers: { "retry-after": "1" } });
    }

    const path = new URL(req.url).pathname;
    const route = routes.find(([pattern]) => pattern.test(path));
    if (!route) return new Response("Not Found", { status: 404 });

    try {
      return await route[1](req, { userId: claims.sub, requestId });
    } catch (err) {
      console.error(JSON.stringify({ requestId, path, error: String(err) }));
      return new Response("Bad Gateway", { status: 502 });
    }
  };
}

// Usage (Node.js with a fetch-style server adapter, or Deno.serve / Bun.serve)
declare const verifier: TokenVerifier;
declare const limiter: RateLimiter;
const gateway = createGateway(verifier, limiter);
const res = await gateway(
  new Request("https://api.example.com/api/order-details/ord-981", {
    headers: { authorization: "Bearer eyJhbGciOi..." },
  }),
);
console.log(res.status, await res.json());
```

The order itself is required, so its failure becomes a `502`. Delivery, restaurant, and loyalty data are useful but not essential, so `Promise.allSettled` lets the screen render with what is available, and the loyalty call gets a tighter [Timeout](../timeout/) because it is the least important. Internal services receive a trusted `x-user-id` header instead of the raw token, which is common but means the internal network must not be reachable from outside.

## When to use

- External clients would otherwise call many fine-grained services to render one screen.
- You need to refactor service boundaries without breaking mobile apps or partner integrations.
- Several services need the same edge policies: authentication, TLS, rate limits, CORS, request logging.
- Internal services use protocols that clients cannot or should not speak.
- You want one place to observe, version, and document your public API.

## When to not use

- You have a monolith or a handful of services behind one load balancer; a reverse proxy with routing rules is enough.
- The traffic is service to service inside your network. East-west concerns such as mutual TLS and retries belong in a [Service Mesh](../service-mesh/) or a library, not an edge gateway.
- Different clients need very different APIs and one team would end up owning everyone's composition logic; use [Backends for Frontends](../backends-for-frontends/) instead.
- You are tempted to put business rules, workflow, or data ownership in the gateway. That logic belongs in services.
- Latency budgets are so tight that an extra network hop is unacceptable and clients are trusted internal systems.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients see one stable API, insulated from decomposition changes | Another component to build, deploy, scale, and keep highly available |
| Fewer round trips for chatty screens | An extra network hop on every request |
| Cross-cutting policies implemented once | Risk of a shared bottleneck that every team must change |
| Smaller attack surface; internal services stay private | Composition code can grow into a "smart" layer full of business logic |
| Protocol translation between public and internal APIs | Partial failure handling in compositions is easy to get wrong |

The central tension is between centralization and autonomy. Putting edge concerns in one place removes duplication and shields clients, but every team now depends on the gateway's code, configuration, and release cycle. Keep the gateway thin: routing, policies, and simple composition. When the gateway becomes the place where every feature waits in line, split it by client type or by domain.

## Implementation notes

- **Prefer configuration for routing and policies.** Products such as Kong, NGINX, Envoy, AWS API Gateway, and Azure API Management handle routing, auth, and rate limiting declaratively; write code only for composition.
- **Make the gateway non-blocking.** It spends most of its time waiting on downstream services. An asynchronous runtime and connection pooling matter more than raw CPU.
- **Protect every downstream call** with timeouts, a [Circuit Breaker](../circuit-breaker/), and a clear policy for partial results.
- **Propagate context.** Forward a request ID and trace headers (for example W3C Trace Context) so you can follow a request across services.
- **Separate edge authentication from authorization.** The gateway checks that a token is valid; services still decide whether this user may do this thing to this resource.
- **Version the public API** at the gateway, and map old versions to new service APIs there, so services do not carry legacy endpoints forever.
- **Distinguish rate limiting from throttling.** The gateway enforces per-client quotas ([Rate Limiting](../rate-limiting/)); protecting a struggling backend by slowing everyone is [Throttling](../throttling/).
- **Testing.** Contract-test each route against the services it calls, and run failure-injection tests where one downstream service is slow or down.

## Known uses

Netflix built its API layer and later the Zuul gateway to give many device types one entry point to its services. Amazon API Gateway, Azure API Management, Google Cloud's Apigee, Kong, Tyk, and Spring Cloud Gateway are widely used gateway products. Envoy is commonly deployed as an edge proxy, and Kubernetes standardizes edge routing through the Gateway API.

## Related patterns

- [Gateway Routing](../gateway-routing/), [Gateway Aggregation](../gateway-aggregation/), [Gateway Offloading](../gateway-offloading/): the three responsibilities of an API gateway, described separately.
- [Backends for Frontends](../backends-for-frontends/): one gateway per client type, owned by the client team.
- [API Composition](../api-composition/): the query technique a gateway uses to join data from several services.
- [Server-Side Discovery](../server-side-discovery/): how the gateway, acting as a router, finds service instances.
- [Facade](../facade/): the object-level ancestor; a gateway is a facade over a set of services.
- [Service Mesh](../service-mesh/): handles service-to-service (east-west) traffic, where the gateway handles client-to-service (north-south) traffic.
- [Rate Limiting](../rate-limiting/) and [Access Token](../access-token/): policies typically enforced at the gateway.

## References and further reading

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, chapter 8, "External API patterns". <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: API Gateway / Backends for Frontends", microservices.io. <https://microservices.io/patterns/apigateway.html>
- Microsoft, "API gateways", Azure Architecture Center, microservices design guide. <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway>
- Microsoft, "Gateway Routing pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing>
- Microsoft, "Gateway Aggregation pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft, "Gateway Offloading pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-offloading>
- Sam Newman, "Pattern: Backends For Frontends", samnewman.io, 2015. <https://samnewman.io/patterns/architectural/bff/>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Kubernetes Gateway API documentation. <https://gateway-api.sigs.k8s.io/>
