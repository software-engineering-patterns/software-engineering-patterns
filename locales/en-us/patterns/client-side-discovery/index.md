---
title: Client-Side Discovery
slug: client-side-discovery
category: microservices
kind: pattern
summary: The calling service queries a service registry itself and chooses which instance to call, using its own load-balancing logic.
aliases:
  - Client-Side Service Discovery
  - Client-Side Load Balancing
tags:
  - microservices
  - service-discovery
  - load-balancing
  - distributed-systems
related:
  - service-registry
  - server-side-discovery
  - self-registration
  - circuit-breaker
  - retry
  - microservice-chassis
  - service-mesh
---

# Client-Side Discovery

## Summary

In client-side discovery, the service that wants to make a request looks up the target's available instances in a [Service Registry](../service-registry/), picks one with a [load-balancing](https://en.wikipedia.org/wiki/Load_balancing_(computing)) algorithm, and calls it directly. There is no router or load balancer in the request path. The intelligence lives in a library inside every client.

## Also known as

Client-Side Service Discovery. The load-balancing half is often called client-side load balancing, as in Netflix Ribbon or gRPC's client load-balancing policies.

## Intent

Let a service find and call healthy instances of another service without an intermediary hop, while giving the caller full control over how it chooses among them.

## Problem

A Shipping service calls a Rates service to price parcels, about 2,000 times a second at peak. The Rates service runs twelve instances spread over three availability zones, and the fleet changes during every deployment.

Putting a load balancer between them adds a network hop and another component to provision and pay for, and that load balancer still needs to learn which Rates instances exist. It also makes every decision for the caller: it cannot know that this particular Shipping instance would rather stay in its own zone to avoid cross-zone data transfer charges, or that it should avoid an instance that has returned three errors in a row to this caller. The Shipping team wants to call Rates as directly as possible, with smart instance selection, and still cope with instances appearing and disappearing.

## Context and forces

- **Instances move.** Addresses change with scaling and deployments, so they must be looked up at runtime.
- **Every hop costs.** An intermediary adds latency, capacity planning, and a failure point.
- **Callers know things a central balancer does not**: their own zone, their recent error rates per instance, request affinity keys.
- **Every client needs the logic.** Discovery code in each service means one library per language and coordinated upgrades.
- **Coupling to the registry.** Clients that talk to the registry are bound to its API and availability.

## Solution

Embed a discovery client in each calling service. It does four things:

1. **Resolve**: query the registry for healthy instances of the target service, filtered by metadata such as version or zone.
2. **Cache and refresh**: keep the instance list in memory and update it through polling or watch notifications, so lookups do not hit the registry on every call.
3. **Select**: choose an instance per request with a load-balancing strategy: round robin, random, least outstanding requests, "power of two choices", zone preference, or [Consistent Hashing](../consistent-hashing/) for affinity.
4. **Report back**: track per-instance failures and temporarily skip instances that misbehave (outlier ejection), retrying the request on a different instance when it is safe.

The instances themselves get into the registry through [Self Registration](../self-registration/) or [Third-Party Registration](../third-party-registration/); client-side discovery is only the lookup side.

The participants are:

- **Service registry**: the source of instance locations.
- **Discovery client**: the library in the caller that caches the list and watches for changes.
- **Load balancer (in process)**: the selection strategy.
- **Caller**: the business code, which asks for "rates" and gets a concrete address.
- **Service instances**: the targets, called directly.

The contrast with [Server-Side Discovery](../server-side-discovery/) is the location of this logic. Here, it runs inside every client process. There, it runs in a router or load balancer that clients call by a fixed address.

## Structure

```mermaid
flowchart LR
    subgraph Shipping["Shipping service instance"]
        BL[Business code] --> DC[Discovery client<br/>cache + load balancer]
    end
    REG[(Service registry)]
    DC -- "watch(rates)" --> REG
    R1[Rates 10.0.1.5]
    R2[Rates 10.0.2.9]
    R3[Rates 10.0.3.4]
    R1 -. register .-> REG
    R2 -. register .-> REG
    R3 -. register .-> REG
    DC -- "direct HTTP call" --> R2
```

Instances register with the registry. The discovery client in Shipping keeps a cached, watched copy of the Rates instances. For each call, it chooses an instance locally and sends the request straight to it. The registry is consulted in the background, not in the request path.

## Example

This discovery client caches instances from the registry, prefers the caller's own zone, uses the "power of two choices" strategy based on in-flight requests, ejects instances after consecutive failures, and retries idempotent requests on a different instance.

```typescript
interface Instance {
  id: string;
  url: string; // e.g. "http://10.0.2.9:8080"
  zone: string;
}

interface RegistryClient {
  // Long-polls until the list changes after knownIndex; returns the new list and index.
  watch(service: string, knownIndex: number): Promise<{ instances: Instance[]; index: number }>;
}

interface InstanceStats {
  inFlight: number;
  consecutiveFailures: number;
  ejectedUntil: number;
}

export class NoInstanceAvailableError extends Error {
  constructor(service: string) {
    super(`No available instance of ${service}`);
    this.name = "NoInstanceAvailableError";
  }
}

export class DiscoveryClient {
  private instances: Instance[] = [];
  private readonly stats = new Map<string, InstanceStats>();
  private ready: Promise<void>;
  private stopped = false;

  constructor(
    private readonly registry: RegistryClient,
    private readonly service: string,
    private readonly localZone: string,
    private readonly maxFailures = 3,
    private readonly ejectionMs = 30_000,
  ) {
    this.ready = this.refreshLoop();
  }

  private refreshLoop(): Promise<void> {
    let index = -1;
    let resolveReady!: () => void;
    const firstLoad = new Promise<void>((r) => (resolveReady = r));
    void (async () => {
      while (!this.stopped) {
        try {
          const result = await this.registry.watch(this.service, index);
          this.instances = result.instances; // keep the old list if the registry fails
          index = result.index;
          resolveReady();
        } catch {
          await new Promise((r) => setTimeout(r, 2_000));
        }
      }
    })();
    return firstLoad;
  }

  private statsFor(id: string): InstanceStats {
    let s = this.stats.get(id);
    if (!s) this.stats.set(id, (s = { inFlight: 0, consecutiveFailures: 0, ejectedUntil: 0 }));
    return s;
  }

  private choose(exclude: Set<string>): Instance {
    const now = Date.now();
    const usable = this.instances.filter((i) => !exclude.has(i.id) && this.statsFor(i.id).ejectedUntil <= now);
    const local = usable.filter((i) => i.zone === this.localZone);
    const pool = local.length > 0 ? local : usable;
    if (pool.length === 0) throw new NoInstanceAvailableError(this.service);

    // Power of two choices: sample two, take the one with fewer requests in flight.
    const a = pool[Math.floor(Math.random() * pool.length)]!;
    const b = pool[Math.floor(Math.random() * pool.length)]!;
    return this.statsFor(a.id).inFlight <= this.statsFor(b.id).inFlight ? a : b;
  }

  async request(path: string, init: RequestInit = {}, attempts = 2): Promise<Response> {
    await this.ready;
    const idempotent = ["GET", "HEAD", "PUT", "DELETE"].includes(init.method ?? "GET");
    const tried = new Set<string>();
    let lastError: unknown;

    for (let attempt = 0; attempt < (idempotent ? attempts : 1); attempt++) {
      const instance = this.choose(tried);
      tried.add(instance.id);
      const s = this.statsFor(instance.id);
      s.inFlight++;
      try {
        const res = await fetch(instance.url + path, { ...init, signal: AbortSignal.timeout(1_000) });
        if (res.status >= 500) throw new Error(`${instance.id} returned ${res.status}`);
        s.consecutiveFailures = 0;
        return res;
      } catch (err) {
        lastError = err;
        if (++s.consecutiveFailures >= this.maxFailures) {
          s.ejectedUntil = Date.now() + this.ejectionMs;
          s.consecutiveFailures = 0;
        }
      } finally {
        s.inFlight--;
      }
    }
    throw lastError;
  }

  stop(): void {
    this.stopped = true;
  }
}

// Usage inside the Shipping service
declare const registry: RegistryClient;
const rates = new DiscoveryClient(registry, "rates", process.env.ZONE ?? "us-east-1a");

const res = await rates.request("/quotes?from=10115&to=80331&weightGrams=2300");
const quote = (await res.json()) as { carrier: string; priceCents: number };
console.log(`Cheapest: ${quote.carrier} at ${quote.priceCents / 100} EUR`);
```

The business code asks for "rates" and a path; everything else is the library's job. The registry is never in the request path, and if it becomes unreachable, the client keeps using its last known list. A real system would pair this with a [Circuit Breaker](../circuit-breaker/) per instance or per service and with backoff between retries.

## When to use

- Latency and throughput between services matter enough that an extra proxy hop is unwelcome.
- Callers benefit from making their own routing decisions: zone affinity, sticky routing by key, per-caller outlier detection.
- Your services are written in one or two languages, so a shared discovery library (or a [Microservice Chassis](../microservice-chassis/)) is practical.
- You already run a registry such as Eureka or Consul and a framework that integrates with it, such as Spring Cloud.
- You use gRPC with long-lived connections, where per-connection load balancing at a proxy spreads load poorly.

## When to not use

- Services are written in many languages; maintaining equivalent, well-tested discovery libraries for each is costly.
- Your platform already gives you [Server-Side Discovery](../server-side-discovery/), for example Kubernetes Services or a cloud load balancer, and its behavior is good enough.
- You run a [Service Mesh](../service-mesh/). The sidecar proxy does discovery and balancing out of process, so the application should use a plain local address.
- Clients are outside your control (browsers, mobile apps, partners); they should call a stable endpoint such as an [API Gateway](../api-gateway/).
- You want security teams to control traffic policies centrally instead of trusting every client library to enforce them.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No extra network hop or proxy to run | Discovery logic must exist in every client, in every language |
| Callers make smart, context-aware load-balancing decisions | Clients are coupled to the registry's API and semantics |
| No central load balancer bottleneck | Library upgrades require redeploying every caller |
| Works well with long-lived connections such as gRPC | Policy (timeouts, retries, TLS) is scattered across many services |

The central tension is control against uniformity. Putting discovery in the client gives each caller the most information and the shortest path, but it also turns a piece of infrastructure into application code that every team carries and every language reimplements. Many organizations that started with client-side libraries have since moved that logic into sidecar proxies, which keep the direct path while taking the code out of the application.

## Implementation notes

- **Never resolve on every request.** Cache the list and refresh it through watches; the registry should see a handful of requests per client, not one per call.
- **Survive registry outages.** Keep serving from the cached list. A registry outage should block deployments, not traffic.
- **Treat the list as a hint.** It can be stale for a few seconds, so combine discovery with timeouts and retries on another instance.
- **Retry only idempotent operations**, or use an idempotency key, so a retry after a timeout does not charge a customer twice.
- **Pick the strategy deliberately.** Round robin is fine for uniform requests; least outstanding requests or power of two choices handles uneven request costs much better.
- **Watch for thundering herds.** When a new instance appears, clients that all prefer the least loaded instance can flood it at once; slow-start ramps help.
- **Testing.** Unit-test the selection logic with a fake registry and fake clock; integration-test with instances that are killed mid-request.

## Known uses

Netflix Eureka with the Ribbon client load balancer was the canonical implementation; Spring Cloud now provides Spring Cloud LoadBalancer for the same role. gRPC clients support name resolvers and load-balancing policies such as `round_robin`, including resolution through xDS from a control plane. Finagle, Twitter's RPC library, performs client-side load balancing over addresses from a service discovery system. Consul clients can query its HTTP API directly for healthy instances.

## Related patterns

- [Service Registry](../service-registry/): the database this pattern queries.
- [Server-Side Discovery](../server-side-discovery/): the alternative, where a router does the lookup and selection.
- [Self Registration](../self-registration/) and [Third-Party Registration](../third-party-registration/): how instances get into the registry in the first place.
- [Circuit Breaker](../circuit-breaker/) and [Retry](../retry/): the resilience patterns a discovery client should be combined with.
- [Microservice Chassis](../microservice-chassis/): a common home for the discovery client library.
- [Service Mesh](../service-mesh/): moves client-side discovery into a sidecar proxy, out of the application.
- [Consistent Hashing](../consistent-hashing/): a selection strategy that keeps requests for the same key on the same instance.

## References and further reading

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, chapter 3. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Client-side service discovery", microservices.io. <https://microservices.io/patterns/client-side-discovery.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Netflix, Ribbon project. <https://github.com/Netflix/ribbon>
- Spring Cloud Commons documentation, "Spring Cloud LoadBalancer". <https://docs.spring.io/spring-cloud-commons/reference/spring-cloud-commons/loadbalancer.html>
- gRPC documentation, "Load Balancing in gRPC". <https://github.com/grpc/grpc/blob/master/doc/load-balancing.md>
- Michael Mitzenmacher, "The Power of Two Choices in Randomized Load Balancing", IEEE Transactions on Parallel and Distributed Systems, 2001.
- Wikipedia, "Service discovery". <https://en.wikipedia.org/wiki/Service_discovery>
