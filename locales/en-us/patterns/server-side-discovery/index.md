---
title: Server-Side Discovery
slug: server-side-discovery
category: microservices
kind: pattern
summary: Clients send requests to a router or load balancer at a well-known address, and that router looks up the service registry and forwards each request to a healthy instance.
aliases:
  - Server-Side Service Discovery
tags:
  - microservices
  - service-discovery
  - load-balancing
  - distributed-systems
  - infrastructure
related:
  - service-registry
  - client-side-discovery
  - third-party-registration
  - api-gateway
  - service-mesh
  - sidecar
  - health-endpoint-monitoring
---

# Server-Side Discovery

## Summary

In server-side discovery, a client calls a service through a router (often a [load balancer](https://en.wikipedia.org/wiki/Load_balancing_(computing))) at a stable address. The router consults the [Service Registry](../service-registry/), chooses a healthy instance, and forwards the request. Clients contain no discovery logic at all: they just call a name.

## Also known as

Server-Side Service Discovery. In practice it appears under product names: a Kubernetes Service, a cloud load balancer target group, or a proxy with dynamic upstreams.

## Intent

Keep discovery and load balancing out of client code by placing them in shared infrastructure, so that any client in any language can reach any service through a fixed address.

## Problem

An insurance company runs services in Java, Python, Go, and Node.js, plus a few vendor products it cannot modify. The Quotes service needs to call Underwriting; a Python batch job needs to call Policies; a packaged claims product needs to call Documents.

Instances of each of these services come and go. With [Client-Side Discovery](../client-side-discovery/), every one of these callers would need a discovery library that speaks the registry's protocol, caches instance lists, balances load, and ejects failing instances, in four languages, kept consistent, and impossible for the vendor product. The platform team wants every caller to be able to say `http://underwriting/` and have the request land on a healthy instance, with the logic maintained in exactly one place.

## Context and forces

- **Heterogeneous clients.** Services in many languages, and some code you cannot change.
- **Instances are dynamic.** The set of healthy instances changes constantly.
- **Central control is attractive.** One place for load-balancing policy, TLS, connection limits, and metrics.
- **Every hop costs.** A router in the path adds latency and must scale with traffic.
- **The router must be highly available.** If it fails, every client of that service fails.
- **Platforms already provide routers.** Container orchestrators and clouds include load balancers that integrate with their own registries.

## Solution

Place a router between clients and service instances. The router has a stable address, usually a DNS name or virtual IP, per service or per group of services. Clients send requests to that address. The router keeps an up-to-date view of healthy instances, obtained from the service registry or from the deployment platform directly, and forwards each request (or each new connection) to one of them using its load-balancing policy.

The router can sit at different places:

- **A dedicated load balancer** per service or shared by many, such as a cloud application load balancer.
- **A node-level proxy** on every host, such as Kubernetes' kube-proxy, which programs the kernel to translate a service's virtual IP to a pod IP.
- **A sidecar proxy** next to each instance, as in a [Service Mesh](../service-mesh/). The application calls localhost, and the [Sidecar](../sidecar/) does discovery and balancing out of process.

Instances usually get into the registry through [Third-Party Registration](../third-party-registration/), because the platform that starts them already knows their addresses. [Self Registration](../self-registration/) also works.

The participants are:

- **Client**: any process, unaware of instances, calling a stable address.
- **Router or load balancer**: resolves the service to instances and forwards traffic.
- **Service registry**: the source of instance locations and health.
- **Service instances**: the targets.
- **Health checker**: often part of the router, removing instances that fail probes.

The difference from [Client-Side Discovery](../client-side-discovery/) is where the lookup and selection happen: in shared infrastructure instead of in each client. The difference from an [API Gateway](../api-gateway/) is purpose: a gateway is a public entry point that also authenticates, composes, and translates APIs for external clients, while server-side discovery is about routing any request, usually internal, to an instance. A gateway frequently uses server-side discovery to reach backends.

## Structure

```mermaid
flowchart LR
    C1[Quotes service<br/>Java] --> LB
    C2[Batch job<br/>Python] --> LB
    LB["Router / load balancer<br/>underwriting.internal"]
    REG[(Service registry)]
    LB -- "watch(underwriting)" --> REG
    LB --> U1[Underwriting 10.0.1.12]
    LB --> U2[Underwriting 10.0.2.40]
    LB --> U3[Underwriting 10.0.3.7]
    U1 -. registered by platform .-> REG
    U2 -. registered by platform .-> REG
    U3 -. registered by platform .-> REG
```

Clients know only `underwriting.internal`. The router watches the registry, keeps the healthy instance list, and spreads requests across it. When an instance dies, the router stops sending it traffic; the clients never notice anything except perhaps one failed request.

## Example

Most teams use an existing router (a cloud load balancer, kube-proxy, Envoy, NGINX, HAProxy) rather than writing one. The router below is deliberately small, to show the mechanics: it watches the registry, health-checks instances itself, and proxies HTTP requests round robin. The client code at the end shows the point of the pattern: it contains nothing about discovery.

```typescript
interface Instance {
  id: string;
  url: string;
}

interface RegistryClient {
  watch(service: string, knownIndex: number): Promise<{ instances: Instance[]; index: number }>;
}

class UpstreamPool {
  private instances: Instance[] = [];
  private readonly unhealthy = new Set<string>();
  private next = 0;

  constructor(
    private readonly service: string,
    private readonly registry: RegistryClient,
  ) {}

  async start(): Promise<void> {
    void this.watchRegistry();
    setInterval(() => void this.probeAll(), 5_000);
  }

  private async watchRegistry(): Promise<void> {
    let index = -1;
    for (;;) {
      try {
        const result = await this.registry.watch(this.service, index);
        this.instances = result.instances;
        index = result.index;
      } catch {
        await new Promise((r) => setTimeout(r, 2_000)); // keep the last known list
      }
    }
  }

  // Active health checks, independent of what the registry says.
  private async probeAll(): Promise<void> {
    await Promise.all(
      this.instances.map(async (i) => {
        try {
          const res = await fetch(`${i.url}/health/ready`, { signal: AbortSignal.timeout(1_000) });
          if (res.ok) this.unhealthy.delete(i.id);
          else this.unhealthy.add(i.id);
        } catch {
          this.unhealthy.add(i.id);
        }
      }),
    );
  }

  pick(): Instance | undefined {
    const healthy = this.instances.filter((i) => !this.unhealthy.has(i.id));
    if (healthy.length === 0) return undefined;
    return healthy[this.next++ % healthy.length];
  }
}

export function createRouter(pools: Map<string, UpstreamPool>) {
  // The service name comes from the Host header, e.g. "underwriting.internal".
  return async (req: Request): Promise<Response> => {
    const host = (req.headers.get("host") ?? "").split(":")[0]!;
    const pool = pools.get(host.replace(/\.internal$/, ""));
    if (!pool) return new Response(`Unknown service ${host}`, { status: 404 });

    const instance = pool.pick();
    if (!instance) return new Response("No healthy upstream", { status: 503 });

    const url = new URL(req.url);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    const headers = new Headers(req.headers);
    headers.delete("host"); // the upstream gets its own Host header
    headers.set("x-forwarded-host", host);
    try {
      return await fetch(instance.url + url.pathname + url.search, {
        method: req.method,
        headers,
        body: hasBody ? await req.arrayBuffer() : undefined,
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      return new Response("Upstream unavailable", { status: 502 });
    }
  };
}

// Router startup
declare const registry: RegistryClient;
const pools = new Map<string, UpstreamPool>();
for (const service of ["underwriting", "policies", "documents"]) {
  const pool = new UpstreamPool(service, registry);
  await pool.start();
  pools.set(service, pool);
}
export const route = createRouter(pools);

// Client code in the Quotes service: no registry, no load balancer, just a name.
interface RiskAssessment { riskClass: "A" | "B" | "C"; premiumFactor: number }

export async function assessRisk(applicantId: string): Promise<RiskAssessment> {
  const res = await fetch("http://underwriting.internal/assessments", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ applicantId, product: "home-contents" }),
    signal: AbortSignal.timeout(3_000),
  });
  if (!res.ok) throw new Error(`Underwriting returned ${res.status}`);
  return (await res.json()) as RiskAssessment;
}
```

The router combines two sources of truth: the registry tells it which instances exist, and its own probes tell it which are ready right now. That pairing is common in production load balancers too, because a registry entry can be seconds out of date while a failed probe is current. The `assessRisk` function would be identical in Python, Go, or a vendor product configured with a URL, which is the whole argument for the pattern.

## When to use

- Clients are written in many languages, or include software you cannot modify.
- Your platform already provides it: Kubernetes Services, cloud load balancers integrated with autoscaling groups, or a service mesh.
- You want load-balancing, TLS, and connection policies managed centrally by a platform team.
- You want application code to stay simple, depending only on a DNS name or URL from configuration.

## When to not use

- Every millisecond counts and you can afford a discovery library in a small number of languages; [Client-Side Discovery](../client-side-discovery/) removes the extra hop.
- Callers need routing decisions only they can make, such as per-caller outlier detection or affinity, and the router cannot express them.
- You would have to build, scale, and operate the router yourself and nothing in your platform provides one.
- Traffic is long-lived gRPC or HTTP/2 through a connection-level (layer 4) balancer: connections pin to one instance and load spreads badly. Use a request-level proxy or client-side balancing instead.
- External clients need a public API with authentication and composition; that is the job of an [API Gateway](../api-gateway/), which may use server-side discovery internally.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients contain no discovery code, in any language | An extra network hop on every request (unless the router is a local sidecar or kernel rule) |
| Policy, health checking, and metrics are centralized | The router is another highly available component to run and scale |
| Often free with the platform (Kubernetes, cloud load balancers) | Clients lose fine-grained control over instance selection |
| Easy to change balancing strategy without redeploying clients | Connection-level balancers handle long-lived connections poorly |

The central tension is simplicity for clients against an extra component in the path. Server-side discovery is the default on most modern platforms because it makes the common case trivial: call a name. Its costs are the hop and the dependency on the router's availability, and service meshes exist largely to shrink both, by putting the router in a local sidecar so the hop stays on the same host.

## Implementation notes

- **Balance requests, not just connections.** For HTTP/2 and gRPC, use a layer 7 (application layer) proxy that spreads individual requests across instances.
- **Combine registry data with active or passive health checks** so the router reacts faster than registry TTLs.
- **Make the router redundant.** Run several instances behind DNS or a virtual IP; a single router is a single point of failure.
- **Mind DNS caching.** When the stable address is a DNS name, clients that cache DNS forever will miss router changes; respect TTLs.
- **Drain connections on deployment.** Remove an instance from the router before stopping it, and give in-flight requests time to finish.
- **Watch for retries in two places.** If both the client and the router retry, a failing call can multiply; decide which layer owns [Retry](../retry/).
- **Testing.** Run chaos tests where instances are killed during load and check that error rates stay within your budget while the router converges.

## Known uses

Kubernetes Services give each service a stable virtual IP and DNS name; kube-proxy, or an equivalent data plane, forwards traffic to the pods listed in the service's endpoints. AWS Elastic Load Balancing registers targets from autoscaling groups and container services and routes to healthy ones. Envoy, the proxy in Istio and other meshes, receives endpoints from a control plane over its xDS APIs. Consul can render NGINX or HAProxy configuration from its catalog through Consul Template.

## Related patterns

- [Service Registry](../service-registry/): the router's source of instance locations.
- [Client-Side Discovery](../client-side-discovery/): the alternative, where each client queries the registry and chooses an instance.
- [Third-Party Registration](../third-party-registration/): the usual way instances are registered when the platform provides the router.
- [Self Registration](../self-registration/): the alternative registration style, also compatible with a router.
- [API Gateway](../api-gateway/): a public entry point that adds authentication and composition and typically relies on server-side discovery.
- [Service Mesh](../service-mesh/) and [Sidecar](../sidecar/): server-side discovery with the router moved next to each instance.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): the probes the router uses to stop sending traffic to unhealthy instances.

## References and further reading

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, chapter 3. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Server-side service discovery", microservices.io. <https://microservices.io/patterns/server-side-discovery.html>
- Kubernetes documentation, "Service". <https://kubernetes.io/docs/concepts/services-networking/service/>
- Kubernetes documentation, "Virtual IPs and Service Proxies". <https://kubernetes.io/docs/reference/networking/virtual-ips/>
- Kubernetes documentation, "DNS for Services and Pods". <https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/>
- Envoy documentation, "Service discovery". <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/service_discovery>
- Amazon Web Services, "What is an Application Load Balancer?", Elastic Load Balancing documentation. <https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Wikipedia, "Load balancing (computing)". <https://en.wikipedia.org/wiki/Load_balancing_(computing)>
