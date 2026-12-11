---
title: Service Mesh
slug: service-mesh
category: cloud
kind: pattern
summary: A dedicated infrastructure layer of proxies, managed by a central control plane, that handles service-to-service traffic (encryption, identity, retries, timeouts, routing, and telemetry) outside your application code.
aliases:
  - Mesh
tags:
  - microservices
  - networking
  - security
  - observability
  - kubernetes
related:
  - sidecar
  - ambassador
  - api-gateway
  - microservice-chassis
  - server-side-discovery
  - circuit-breaker
  - distributed-tracing
  - canary-release
---

# Service Mesh

## Summary

A [service mesh](https://en.wikipedia.org/wiki/Service_mesh) puts a small proxy next to every service instance and routes all traffic between services through those proxies. A control plane configures the proxies centrally, so that encryption, service identity, retries, timeouts, load balancing, traffic splitting, and metrics behave the same way for every service, whatever language it is written in. Your services send plain requests to each other; the mesh makes those requests secure, observable, and resilient.

## Also known as

Mesh. Products describe the two halves as the data plane (the proxies) and the control plane (the component that configures them).

## Intent

Move the cross-cutting concerns of service-to-service communication out of every application and into a uniform, centrally managed infrastructure layer, so that platform teams can change networking policy without changing or redeploying application code.

## Problem

A logistics company runs 70 microservices. Most are in TypeScript, a few are in Go, and route optimization is in Python. Each team copied a "resilient HTTP client" from another team at some point, so there are now nine variants with different retry rules. Some retry on `POST`, some never time out, and one retries five times with no backoff, which turned a short database blip into a retry storm last quarter.

Security asked for encryption and authentication on every internal call. That means certificates in every service, rotation in every service, and verification code in three languages. Operations wants per-route latency and error rates across the whole call graph, which today depends on whether each team remembered to add metrics. Product wants to send 5 percent of traffic to a new version of the pricing service. Each of these is a library change, multiplied by 70 services and three languages, followed by 70 deploys.

The communication logic is the same everywhere. It just lives in the wrong place.

## Context and forces

- **Many services, many languages.** A shared library works only for the languages it supports, and only when every team upgrades it.
- **Uniform policy.** Security and reliability rules should be the same everywhere, and provably so.
- **Change velocity.** Platform teams want to adjust timeouts, routing, and certificates without waiting for 70 release trains.
- **Zero-trust networking.** Inside the cluster, network location is not a credential; every call should carry a verifiable workload identity.
- **Observability.** Consistent golden-signal metrics (latency, traffic, errors, saturation) are needed for every hop.
- **Overhead.** Every extra proxy hop adds latency, memory, and CPU, and the mesh itself is a complex distributed system to run.
- **Application knowledge.** Some resilience decisions (is this call idempotent? what is the fallback?) need business context that a proxy lacks.

## Solution

Deploy a proxy with every workload, usually as a [Sidecar](../sidecar/) container in the same pod, or as a per-node proxy in "sidecarless" designs. Redirect the workload's inbound and outbound traffic through it transparently. Run a control plane that knows every service and its endpoints, issues each workload a cryptographic identity, and pushes routing, security, and resilience configuration to the proxies.

Participants:

- **Data plane proxies**: intercept every request, establish mutual TLS ([mutual authentication](https://en.wikipedia.org/wiki/Mutual_authentication)) with the peer proxy, apply timeouts, retries, and load balancing, enforce authorization, and emit metrics and trace spans. Envoy and the Linkerd proxy are the common implementations.
- **Control plane**: watches the service registry (often the Kubernetes API), distributes endpoint lists and policy, and acts as a certificate authority for workload identities, often in the SPIFFE format.
- **Services**: talk to each other by logical name over plain HTTP or gRPC, propagate trace context headers, and expose health endpoints.
- **Operators**: declare policy (traffic splits, retry budgets, authorization rules) as configuration rather than code.

What a mesh typically provides:

- **Security**: automatic mutual TLS, certificate rotation, and identity-based authorization between services.
- **Reliability**: timeouts, retries with budgets, outlier detection that ejects unhealthy endpoints (a breaker-like behavior), and latency-aware load balancing.
- **Traffic management**: weighted splits, header-based routing, mirroring, and fault injection.
- **Observability**: per-route request metrics, access logs, and trace spans for every hop.

## Structure

```mermaid
flowchart LR
    subgraph CP[Control plane]
        CA[Certificate authority]
        CFG[Config and service discovery]
    end
    subgraph PodA[Orders pod]
        A[Orders service] <--> PA[Proxy]
    end
    subgraph PodB[Inventory pod]
        PB[Proxy] <--> B[Inventory service]
    end
    PA <-->|mutual TLS| PB
    CFG -.->|routes, policy, endpoints| PA
    CFG -.->|routes, policy, endpoints| PB
    CA -.->|workload certificates| PA
    CA -.->|workload certificates| PB
    PA -.->|metrics and spans| OBS[(Telemetry backend)]
    PB -.->|metrics and spans| OBS
```

The orders service sends an ordinary request to `http://inventory`. Its local proxy picks a healthy inventory endpoint, opens a mutual TLS connection to that endpoint's proxy using certificates from the control plane, applies the configured timeout and retry policy, and records the call. The receiving proxy checks the caller's identity against authorization policy before forwarding to the inventory service on localhost. Neither service handles certificates, retries, or metrics for the hop. The control plane is not in the request path; if it goes down, proxies keep working with their last known configuration.

## Example

The mesh itself is configured in YAML or through a platform API, so the TypeScript worth showing is what changes in the application. Before the mesh, each service carried its own retry, timeout, TLS, and metrics code. With the mesh, the client gets smaller, and the application keeps only what the proxy cannot know: deadlines from the user's request, trace context, and business-level fallbacks.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

// Trace headers the proxies emit spans for. The app must copy them from inbound to outbound requests,
// because the proxy cannot tell which outbound call belongs to which inbound one.
const PROPAGATED_HEADERS = ["traceparent", "tracestate", "baggage", "x-request-id"] as const;

interface RequestContext {
  headers: Record<string, string>;
  deadline: number; // epoch ms after which the user no longer cares
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

export class ServiceUnavailableError extends Error {
  constructor(public readonly service: string, public readonly status: number) {
    super(`${service} answered HTTP ${status}`);
  }
}

// No TLS, retries, or metrics here: the sidecar owns them. Plain HTTP to a logical name.
export async function callService<T>(service: string, path: string, init: RequestInit = {}): Promise<T> {
  const ctx = requestContext.getStore();
  const headers = new Headers(init.headers);
  for (const name of PROPAGATED_HEADERS) {
    const value = ctx?.headers[name];
    if (value) headers.set(name, value);
  }

  // Respect the caller's remaining time budget; the mesh timeout is only an upper bound.
  const remaining = ctx ? ctx.deadline - Date.now() : 5_000;
  if (remaining <= 0) throw new ServiceUnavailableError(service, 504);

  const response = await fetch(`http://${service}${path}`, {
    ...init,
    headers,
    signal: AbortSignal.timeout(remaining),
  });
  if (!response.ok) throw new ServiceUnavailableError(service, response.status);
  return (await response.json()) as T;
}
```

The service binds the context once per inbound request, then calls other services as if the network were simple.

```typescript
import { createServer, type IncomingMessage } from "node:http";

interface StockLevel { sku: string; available: number }

function contextFrom(req: IncomingMessage): RequestContext {
  const headers: Record<string, string> = {};
  for (const name of PROPAGATED_HEADERS) {
    const value = req.headers[name];
    if (typeof value === "string") headers[name] = value;
  }
  return { headers, deadline: Date.now() + 2_000 };
}

const server = createServer((req, res) => {
  requestContext.run(contextFrom(req), async () => {
    const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
    try {
      const stock = await callService<StockLevel>("inventory", `/stock/${encodeURIComponent(sku)}`);
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ sku, inStock: stock.available > 0 }));
    } catch (error) {
      // Business fallback the mesh cannot choose for us: show "availability unknown" instead of failing the page.
      const status = error instanceof ServiceUnavailableError ? error.status : 500;
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ sku, inStock: null, degraded: status }));
    }
  });
});

server.listen(8080);
```

The platform team, meanwhile, declares the rest. In Istio terms, a `VirtualService` for `inventory` sets a 1.5 second timeout and up to two retries on connection failures and `503` responses, and splits traffic 95 to 5 between versions `v1` and `v2`. A `DestinationRule` turns on outlier detection, and a `PeerAuthentication` policy in `STRICT` mode requires mutual TLS for the namespace. Linkerd expresses similar intent with its own resources. None of this touches the TypeScript.

## When to use

- You run many services, in several languages, and need consistent security, reliability, and telemetry across them.
- Security requires encrypted, mutually authenticated service-to-service traffic, and managing certificates per service is not realistic.
- You need fine-grained traffic control (canaries, header-based routing, mirroring) across many services without code changes.
- A platform team exists, or is planned, with the skills and time to operate the mesh as a product for other teams.
- You already run on a container orchestrator such as Kubernetes, which most meshes assume.

## When to not use

- You have a handful of services in one language; a well-maintained shared library or [Microservice Chassis](../microservice-chassis/) gives most of the benefit at a fraction of the cost.
- Latency budgets are so tight that two extra proxy hops per call matter, as in some trading or real-time systems.
- No one can own the mesh. Upgrades, certificate authority health, and proxy configuration debugging are ongoing work, and an unowned mesh becomes the outage.
- Your main need is to manage traffic from outside clients into the system; that is the job of an [API Gateway](../api-gateway/).
- You hope the mesh will fix a [Distributed Monolith](../distributed-monolith/); it makes chatty, tightly coupled calls more observable, not less coupled.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Uniform mutual TLS and workload identity without application changes | Added latency and resource use from proxies on every hop |
| Consistent metrics, logs, and trace spans for every call | A complex distributed system to install, upgrade, and debug |
| Policy changes (timeouts, routing, authorization) without redeploying services | Failures can be harder to diagnose: was it the app, the proxy, or the config? |
| Language-agnostic: works the same for every runtime | Generic retries can be wrong for non-idempotent or deadline-bound calls |
| Enables canaries, mirroring, and fault injection at the platform level | Teams can lose understanding of how their own network calls behave |

The central tension is between uniformity and context. The mesh applies the same rules to every call, cheaply and reliably, because it knows nothing about what the calls mean. That is exactly why it cannot decide whether a `POST /payments` is safe to retry, what an acceptable fallback is, or how much of the user's deadline is left. Use the mesh for mechanism (encryption, identity, connection-level retries, routing, telemetry) and keep meaning (idempotency, deadlines, fallbacks) in the application. Teams that push everything into the mesh get retry storms with better dashboards.

## Implementation notes

- **Propagate trace headers.** Proxies emit spans, but only the application can link an inbound request to its outbound calls. Without propagation, [Distributed Tracing](../distributed-tracing/) shows disconnected fragments.
- **Retry carefully, once.** If both the application and the mesh retry, attempts multiply at every layer. Choose one owner per call path, retry only idempotent operations, and use retry budgets.
- **Keep deadlines in the app.** A mesh timeout is per hop; the user's deadline spans hops. See [Deadline Propagation](../deadline-propagation/).
- **Roll out gradually.** Start with permissive mutual TLS and observability only, then enforce strict mode namespace by namespace.
- **Watch startup and shutdown ordering.** An application that starts making calls before its sidecar is ready, or a sidecar that exits before the application finishes draining, causes spurious failures. Recent Kubernetes versions support native sidecar containers that start before and stop after the main container.
- **Consider sidecarless modes.** Istio's ambient mode and other per-node designs cut per-pod overhead, with different isolation trade-offs.
- **Budget resources.** Proxy CPU and memory add up across hundreds of pods; measure and set limits.
- **Test with fault injection.** Use the mesh's delay and abort injection to verify that the application's fallbacks really work.

## Known uses

- Istio, built on the Envoy proxy, with sidecar and ambient (sidecarless) data planes.
- Linkerd, created by Buoyant, with its own lightweight Rust proxy; the project that popularized the term "service mesh".
- Consul service mesh from HashiCorp, usable on Kubernetes and virtual machines.
- Cilium service mesh, which uses eBPF in the kernel plus a per-node Envoy for layer 7 features.
- Managed offerings such as the Istio-based service mesh add-on for Azure Kubernetes Service and Google Cloud Service Mesh.

## Related patterns

- [Sidecar](../sidecar/): the deployment mechanism most meshes use; a mesh is a fleet of sidecars plus a control plane.
- [Ambassador](../ambassador/): an out-of-process proxy for one service's outbound calls; a mesh generalizes it to every service with central management.
- [API Gateway](../api-gateway/): handles north-south traffic from external clients; the mesh handles east-west traffic between services. Many systems run both.
- [Microservice Chassis](../microservice-chassis/): the in-process alternative, putting the same concerns into a shared library per language.
- [Server-Side Discovery](../server-side-discovery/): the mesh proxy acts as the router that resolves logical names to endpoints.
- [Circuit Breaker](../circuit-breaker/): meshes approximate it with outlier detection and connection limits; application-level breakers still own fallbacks.
- [Distributed Tracing](../distributed-tracing/): the mesh emits spans, the application propagates context.
- [Canary Release](../canary-release/): weighted routing in the mesh is a common way to run one.

## References and further reading

- William Morgan, "What's a service mesh? And why do I need one?", Buoyant blog, 2017. The article that defined the term for most practitioners.
- Buoyant, "What is a service mesh?". <https://buoyant.io/what-is-a-service-mesh>
- Linkerd documentation, "What is a service mesh?". <https://linkerd.io/what-is-a-service-mesh/>
- Istio documentation, "The Istio service mesh". <https://istio.io/latest/about/service-mesh/>
- Envoy documentation, "What is Envoy". <https://www.envoyproxy.io/docs/envoy/latest/intro/what_is_envoy>
- Chris Richardson, "Pattern: Service mesh", microservices.io. <https://microservices.io/patterns/deployment/service-mesh.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021. Discusses service meshes and when they are worth adopting.
- SPIFFE, Secure Production Identity Framework for Everyone. <https://spiffe.io/>
- Wikipedia, "Service mesh". <https://en.wikipedia.org/wiki/Service_mesh>
