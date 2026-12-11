---
title: Gateway Offloading
slug: gateway-offloading
category: cloud
kind: pattern
summary: Move shared, specialized concerns such as TLS termination, authentication, compression, and rate limiting out of every service and into a gateway, so services can focus on business logic.
aliases:
  - Edge offloading
  - TLS offloading
tags:
  - cloud
  - microservices
  - cross-cutting-concerns
  - operations
related:
  - api-gateway
  - gateway-routing
  - gateway-aggregation
  - sidecar
  - ambassador
  - gatekeeper
  - rate-limiting
  - service-mesh
---

# Gateway Offloading

## Summary

Gateway Offloading takes features that every service would otherwise implement for itself (TLS certificates, token validation, response compression, rate limiting, request logging) and runs them once, in a gateway in front of the services. The services receive requests that are already decrypted, authenticated, and within limits. Configuration for those concerns lives in one place, owned by people who specialize in it.

## Also known as

Edge offloading. When only encryption is moved, people speak of TLS offloading or [TLS termination](https://en.wikipedia.org/wiki/TLS_termination_proxy), and older literature calls it SSL offloading.

## Intent

Simplify services and reduce duplicated, error-prone infrastructure code by delegating shared cross-cutting functionality to a gateway that is managed as a single unit.

## Problem

Suppose a logistics company runs twelve services behind its public API: shipments, rates, labels, pickups, tracking, and so on. Each team built its service in whatever stack suited it: two Node.js services, several Java services, one in Go, one in Python.

Every one of them terminates TLS, so every one needs certificates. When the certificates expire, twelve teams scramble to rotate them, and one service is forgotten and goes down on a Saturday. Every service validates JSON Web Tokens (JWTs), using five different libraries; one of them accepts tokens signed with the `none` algorithm because of an outdated default. Rate limiting exists in three services, each with different semantics. Compression is enabled in some and not others. When security asks "which services still accept TLS 1.0?", nobody can answer without reading twelve configurations.

None of this is the shipment team's expertise, and all of it is identical in intent across services. Yet it is implemented twelve times, in twelve slightly different ways.

## Context and forces

- **Cross-cutting concerns are the same everywhere.** Every public service needs TLS, authentication, and request limits, and the rules should be consistent.
- **Specialized skills are scarce.** Few developers on a product team know the details of cipher suites, certificate rotation, or token validation edge cases.
- **Duplication creates drift.** Twelve implementations will diverge in version, configuration, and correctness.
- **Polyglot stacks make shared libraries hard.** A library helps only the services written in its language.
- **Centralizing creates coupling.** Put too much in the gateway and every change waits on the gateway team.
- **Trust boundaries shift.** Once TLS ends at the gateway, traffic behind it is plain unless you encrypt it again, and services must trust what the gateway tells them.

## Solution

Choose the concerns that are truly shared and technical, and implement them in the gateway instead of in the services:

- **TLS termination**: the gateway holds certificates, negotiates encryption with clients, and forwards traffic to services over a private network (re-encrypted when policy requires).
- **Authentication**: the gateway validates tokens against the identity provider's keys and passes verified identity to services as trusted headers or a re-minted internal token.
- **Rate limiting and quotas**: per-client or per-key limits are enforced before requests reach any service.
- **Compression and caching**: response compression and caching of public, cacheable responses.
- **Observability**: access logs, request IDs, and metrics for every request, in one format.
- **Protocol translation**: HTTP/2 or HTTP/3 to clients, HTTP/1.1 or gRPC to services.

The participants are:

- **Clients**, which see one consistent edge.
- **Offloading gateway**, a reverse proxy or API gateway configured with the shared policies.
- **Services**, which trust the gateway and receive normalized, pre-checked requests.
- **Platform team**, which owns the gateway configuration as a product.

What stays in the services is everything that depends on business meaning. The gateway can check that a token is valid and has the `shipments:write` scope. Only the shipment service can decide whether this customer may cancel this particular shipment.

## Structure

```mermaid
flowchart LR
    C[Clients] -->|HTTPS, JWT| G
    subgraph G[Offloading gateway]
      direction TB
      T[TLS termination] --> A[Token validation]
      A --> RL[Rate limiting]
      RL --> L[Logging, request IDs]
    end
    G -->|internal network,<br/>verified identity headers| S1[Shipments]
    G --> S2[Rates]
    G --> S3[Tracking]
```

Each request passes through the gateway's pipeline of shared concerns in order. A request that fails any step is rejected at the edge. One that passes arrives at the service decrypted, authenticated, counted, and labeled with a request ID. The services contain none of that code; they read a small set of headers the gateway guarantees.

## Example

Offloading is usually configuration in a reverse proxy, not application code. Still, the application side changes in an instructive way: services drop their own token handling and read a verified identity from the gateway. The sketch below shows a minimal TypeScript gateway pipeline built from composable middleware, then a service that relies on it.

```typescript
type Handler = (request: Request) => Promise<Response>;
type Middleware = (next: Handler) => Handler;

const compose = (...layers: Middleware[]) => (final: Handler): Handler =>
  layers.reduceRight((next, layer) => layer(next), final);

interface VerifiedToken { sub: string; tenant: string; scopes: string[] }
declare function verifyJwt(token: string): Promise<VerifiedToken | null>; // checks signature, issuer, audience, expiry

const requestId: Middleware = (next) => async (request) => {
  const id = crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set("x-request-id", id);
  const upstream = await next(new Request(request, { headers }));
  const response = new Response(upstream.body, upstream); // fetched headers are immutable, so copy
  response.headers.set("x-request-id", id);
  return response;
};

const authenticate: Middleware = (next) => async (request) => {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? await verifyJwt(header.slice(7)) : null;
  if (!token) return new Response("unauthorized", { status: 401, headers: { "www-authenticate": "Bearer" } });

  const headers = new Headers(request.headers);
  headers.delete("authorization");
  for (const name of [...headers.keys()]) if (name.startsWith("x-auth-")) headers.delete(name); // never trust client copies
  headers.set("x-auth-subject", token.sub);
  headers.set("x-auth-tenant", token.tenant);
  headers.set("x-auth-scopes", token.scopes.join(" "));
  return next(new Request(request, { headers }));
};

function rateLimit(limitPerMinute: number): Middleware {
  const windows = new Map<string, { start: number; count: number }>();
  return (next) => async (request) => {
    const key = request.headers.get("x-auth-tenant") ?? "anonymous";
    const now = Date.now();
    const window = windows.get(key);
    if (!window || now - window.start >= 60_000) windows.set(key, { start: now, count: 1 });
    else if (++window.count > limitPerMinute) {
      const retryAfter = Math.ceil((window.start + 60_000 - now) / 1000);
      return new Response("too many requests", { status: 429, headers: { "retry-after": String(retryAfter) } });
    }
    return next(request);
  };
}

const forwardTo = (baseUrl: string): Handler => async (request) => {
  const url = new URL(request.url);
  return fetch(new URL(url.pathname + url.search, baseUrl), {
    method: request.method,
    headers: request.headers,
    body: request.body,
    duplex: "half", // required by Node.js when streaming a request body
  } as RequestInit);
};

export const shipmentsEdge = compose(requestId, authenticate, rateLimit(600))(forwardTo("http://shipments.internal:8080"));
```

The shipment service now contains no JWT library and no certificate. It reads the identity the gateway verified:

```typescript
interface Identity { subject: string; tenant: string; scopes: Set<string> }

function identityFrom(request: Request): Identity {
  const subject = request.headers.get("x-auth-subject");
  const tenant = request.headers.get("x-auth-tenant");
  if (!subject || !tenant) throw new Error("request did not come through the gateway");
  return { subject, tenant, scopes: new Set((request.headers.get("x-auth-scopes") ?? "").split(" ")) };
}

declare const shipments: { cancel(tenant: string, shipmentId: string, by: string): Promise<"canceled" | "too-late"> };

export async function cancelShipment(request: Request, shipmentId: string): Promise<Response> {
  const identity = identityFrom(request);
  if (!identity.scopes.has("shipments:write")) return new Response("forbidden", { status: 403 });
  // Business authorization stays here: only the service knows whether cancellation is still possible.
  const outcome = await shipments.cancel(identity.tenant, shipmentId, identity.subject);
  return outcome === "canceled" ? new Response(null, { status: 204 }) : new Response("already dispatched", { status: 409 });
}
```

The in-memory rate limiter works for a single gateway instance only; a fleet needs a shared counter store or a gateway product with distributed limits. In production you would express almost all of the first listing as configuration in Envoy, NGINX, a managed API gateway, or a Kubernetes Gateway API implementation. The important part is the contract: the gateway strips client-supplied `x-auth-*` headers, sets its own, and the network ensures services can only be reached through the gateway.

## When to use

- Several services need the same technical capability (TLS, token validation, rate limits, compression) and you want one consistent implementation.
- Certificate management and other security configuration should be owned by specialists rather than repeated by each product team.
- You run services in several languages, so a shared library cannot cover them all.
- You need edge features that some services cannot provide at all, such as HTTP/3 to clients or legacy services that only speak plain HTTP.
- You need to apply a policy change (disabling an old TLS version, rotating a signing key) across all services at once.

## When to not use

- For business rules or domain authorization. "Can this customer cancel this shipment?" belongs in the service; moving it into the gateway couples the gateway to every domain.
- When you have one or two services and a managed platform that already terminates TLS for you. The extra component is not worth it yet.
- When regulations or a [Zero Trust Architecture](../zero-trust-architecture/) require end-to-end encryption and authentication at every hop. You can still offload at the edge, but services must also verify; consider a [Service Mesh](../service-mesh/) with mutual TLS.
- When the gateway team cannot keep up with change requests. If every new route or policy waits weeks, teams will route around the gateway, and you have the worst of both worlds.
- For per-instance concerns that are better co-located with each service, such as local retries to a database. Use a [Sidecar](../sidecar/) or [Ambassador](../ambassador/) instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One implementation of each shared concern, configured consistently | The gateway becomes critical infrastructure and a potential single point of failure |
| Services are smaller and focused on the domain | Services must trust the gateway, and the network must prevent bypassing it |
| Specialists own security-sensitive configuration | Shared ownership can slow teams that need gateway changes |
| Works across languages and frameworks | Extra hop adds latency and a place for misconfiguration to affect everything |
| Policy changes roll out everywhere at once | Traffic behind the gateway is unencrypted unless re-encrypted |

The central tension is centralization versus autonomy. Centralizing technical concerns removes duplication and makes them more correct, because experts maintain one copy. Centralizing too much turns the gateway into a shared dependency that every team must negotiate with. Draw the line at meaning: offload what is identical for every service and independent of the domain, keep everything that requires knowing what an order or shipment is.

## Implementation notes

- **Prevent bypass.** Services that trust gateway headers must be unreachable except through the gateway. Use private networking, network policies, or mutual TLS between gateway and services.
- **Strip before you set.** Remove any client-supplied copies of trusted headers, then add your own. Forgetting this lets a client claim any identity.
- **Prefer signed internal tokens for strong guarantees.** Instead of plain headers, the gateway can mint a short-lived internal token that services verify cheaply, which survives accidental exposure better.
- **Run the gateway redundantly.** Multiple instances, health checks, and capacity headroom, because every request depends on it. Distributed rate limiting needs a shared store or an approximate per-instance budget.
- **Treat configuration as code.** Version gateway configuration, review it, test it in a staging environment, and roll it out gradually.
- **Keep observability consistent.** Emit request IDs and W3C Trace Context at the gateway so service logs can be correlated.
- **Know where offloading ends.** Edge offloading handles north-south traffic (clients to services). East-west traffic between services needs its own controls, often a [Service Mesh](../service-mesh/).

## Known uses

- Reverse proxies such as NGINX, HAProxy, and Envoy are widely deployed for TLS termination, compression, and rate limiting in front of application servers.
- Managed gateways such as Azure Application Gateway, Azure API Management, Amazon API Gateway, and Google Cloud's API Gateway offload TLS, token validation, and quotas.
- Kubernetes Ingress controllers and implementations of the Kubernetes Gateway API terminate TLS for cluster services, often with certificates issued automatically by cert-manager.
- Content delivery networks offload TLS, caching, and compression at the network edge.

## Related patterns

- [API Gateway](../api-gateway/): the component that usually hosts offloaded concerns, along with routing and aggregation.
- [Gateway Routing](../gateway-routing/): directs requests to services; often configured in the same gateway as offloading.
- [Gateway Aggregation](../gateway-aggregation/): combines several backend calls; a separate responsibility the same gateway may take on.
- [Sidecar](../sidecar/): offloads cross-cutting concerns per service instance rather than at a central edge.
- [Ambassador](../ambassador/): an out-of-process helper for a service's outbound calls; the client-side cousin of offloading.
- [Gatekeeper](../gatekeeper/): isolates validation in a separate host for security, where offloading centralizes concerns for simplicity.
- [Rate Limiting](../rate-limiting/): one of the most common concerns to offload.
- [Service Mesh](../service-mesh/): extends offloading to service-to-service traffic with mutual TLS and policy everywhere.

## References and further reading

- Microsoft, "Gateway Offloading pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-offloading>
- Microsoft, "Sidecar pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar>
- Chris Richardson, "Pattern: API Gateway / Backends for Frontends", microservices.io. <https://microservices.io/patterns/apigateway.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021.
- E. Rescorla, "The Transport Layer Security (TLS) Protocol Version 1.3", RFC 8446, IETF, 2018. <https://www.rfc-editor.org/rfc/rfc8446>
- M. Jones, J. Bradley, and N. Sakimura, "JSON Web Token (JWT)", RFC 7519, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7519>
- Kubernetes, "Gateway API" documentation. <https://gateway-api.sigs.k8s.io/>
- Envoy Proxy documentation. <https://www.envoyproxy.io/docs>
- Wikipedia, "Reverse proxy". <https://en.wikipedia.org/wiki/Reverse_proxy>
