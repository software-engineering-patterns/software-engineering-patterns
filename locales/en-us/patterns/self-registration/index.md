---
title: Self Registration
slug: self-registration
category: microservices
kind: pattern
summary: Each service instance registers itself with the service registry on startup, keeps its registration alive with heartbeats, and deregisters on shutdown.
aliases:
  - Self-Registration
tags:
  - microservices
  - service-discovery
  - distributed-systems
  - lifecycle
related:
  - service-registry
  - third-party-registration
  - client-side-discovery
  - server-side-discovery
  - heartbeat
  - lease
  - microservice-chassis
  - health-endpoint-monitoring
---

# Self Registration

## Summary

With self registration, a service instance is responsible for its own entry in the [Service Registry](../service-registry/). When it is ready to serve, it registers its name and address; while it runs, it renews that registration periodically; when it shuts down, it removes it. If the instance dies without saying goodbye, the registration expires on its own.

## Also known as

Self-Registration, or the self-registration pattern. The counterpart is [Third-Party Registration](../third-party-registration/), where a separate registrar does the work.

## Intent

Keep the registry accurate by letting the one component that knows best when an instance is ready, healthy, and about to stop (the instance itself) report those facts directly.

## Problem

A logistics company runs its Tracking service on a fleet of virtual machines managed by its own scripts, with no container orchestrator. Other services find Tracking instances through a Consul registry using [Client-Side Discovery](../client-side-discovery/).

Someone has to put each new Tracking instance into the registry. The deployment scripts could do it, but they only know that a process was started, not that it finished loading its route cache and connecting to its database, which takes about forty seconds. Registering too early sends traffic to an instance that returns errors. The scripts also have no idea when an instance crashes at 3 a.m. Nothing in the infrastructure knows the instance's real lifecycle, and the platform has no hooks for a registrar. The instance itself, however, knows exactly when it is ready, when it is degraded, and when it has been asked to stop.

## Context and forces

- **The instance knows its own state best**: when it is ready, when it is shutting down, what version and capabilities it has.
- **Crashes do not announce themselves.** A dead instance cannot deregister, so registrations must expire unless renewed.
- **The platform may not help.** Plain virtual machines, bare metal, or older schedulers may offer no hook for third-party registration.
- **Coupling to the registry.** Registration code ties every service to a specific registry's API.
- **Every language needs it.** If services are written in several languages, each needs a correct registration client.
- **Graceful shutdown matters.** Deregistering before stopping avoids sending traffic to an instance that is going away.

## Solution

Build registration into the service's lifecycle, usually through a shared library or a [Microservice Chassis](../microservice-chassis/):

1. **On readiness**: after the instance has finished starting (connections open, caches warm, migrations checked), register with the registry. Include a unique instance ID, service name, address, port, and metadata such as version and zone.
2. **While running**: renew the registration on a timer, a [Heartbeat](../heartbeat/) that extends a time-limited [Lease](../lease/). Alternatively, register a health check URL that the registry probes. If a renewal finds that the registry no longer knows the instance (for example after a registry restart), register again.
3. **On shutdown**: when the instance receives a termination signal, deregister first, wait briefly for consumers to see the change, finish in-flight requests, then exit.
4. **On crash**: do nothing, because nothing can be done. The lease expires and the registry removes the entry.

The participants are:

- **Service instance**: runs the registration logic as part of its lifecycle.
- **Registration client**: the library that calls the registry's API and runs the heartbeat timer.
- **Service registry**: stores registrations and expires those that are not renewed.
- **Consumers**: clients or routers that read the registry.

Self registration answers "who writes to the registry?". It says nothing about who reads it, so it combines with either [Client-Side Discovery](../client-side-discovery/) or [Server-Side Discovery](../server-side-discovery/).

## Structure

```mermaid
stateDiagram-v2
    [*] --> Starting
    Starting --> Registered: ready, register(ttl)
    Registered --> Registered: heartbeat renews lease
    Registered --> Draining: SIGTERM, deregister
    Draining --> [*]: in-flight requests done
    Registered --> Expired: crash, heartbeats stop
    Expired --> [*]: registry removes entry after TTL
```

An instance is invisible while starting, visible only once ready, kept visible by heartbeats, and removed either explicitly during a graceful shutdown or implicitly when its lease runs out after a crash.

## Example

This example registers a Tracking service instance with HashiCorp Consul's agent HTTP API, using a [time to live](https://en.wikipedia.org/wiki/Time_to_live) (TTL) check that the instance passes on a timer. It registers only after startup work is done, re-registers if Consul forgets it, and deregisters before draining on `SIGTERM`.

```typescript
import { createServer } from "node:http";
import { hostname } from "node:os";

interface Registration {
  serviceName: string;
  instanceId: string;
  address: string;
  port: number;
  tags: string[];
  meta: Record<string, string>;
}

export class ConsulSelfRegistration {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly reg: Registration,
    private readonly consulUrl = "http://127.0.0.1:8500",
    private readonly ttlSeconds = 15,
  ) {}

  private async put(path: string, body?: unknown): Promise<Response> {
    return fetch(this.consulUrl + path, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(2_000),
    });
  }

  private async register(): Promise<void> {
    const res = await this.put("/v1/agent/service/register", {
      ID: this.reg.instanceId,
      Name: this.reg.serviceName,
      Address: this.reg.address,
      Port: this.reg.port,
      Tags: this.reg.tags,
      Meta: this.reg.meta,
      Check: {
        TTL: `${this.ttlSeconds}s`,
        DeregisterCriticalServiceAfter: "1m", // clean up after a crash
      },
    });
    if (!res.ok) throw new Error(`Consul registration failed: ${res.status}`);
    await this.heartbeat();
  }

  private async heartbeat(): Promise<void> {
    const res = await this.put(`/v1/agent/check/pass/service:${encodeURIComponent(this.reg.instanceId)}`);
    if (res.status === 404 || res.status === 500) {
      // Consul no longer knows this check, for example after an agent restart.
      await this.register();
    }
  }

  async start(): Promise<void> {
    await this.register();
    const intervalMs = (this.ttlSeconds * 1000) / 3; // renew well before the TTL runs out
    this.timer = setInterval(() => {
      this.heartbeat().catch((err) => console.warn("heartbeat failed", err));
    }, intervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.put(`/v1/agent/service/deregister/${encodeURIComponent(this.reg.instanceId)}`).catch(() => {
      // If this fails, the TTL check and DeregisterCriticalServiceAfter clean up.
    });
  }
}

// Usage: the Tracking service
declare function loadRouteCache(): Promise<void>;
declare function handleRequest(req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse): void;

const port = Number(process.env.PORT ?? 8080);
const server = createServer(handleRequest);

await loadRouteCache(); // slow startup work happens before registration
await new Promise<void>((resolve) => server.listen(port, resolve));

const registration = new ConsulSelfRegistration({
  serviceName: "tracking",
  instanceId: `tracking-${hostname()}-${port}`,
  address: process.env.HOST_IP ?? "127.0.0.1",
  port,
  tags: ["http"],
  meta: { version: process.env.APP_VERSION ?? "dev", zone: process.env.ZONE ?? "eu-west-1a" },
});
await registration.start();
console.log("tracking registered and serving");

process.once("SIGTERM", async () => {
  await registration.stop(); // 1. stop new traffic
  await new Promise((r) => setTimeout(r, 5_000)); // 2. let consumers' caches catch up
  server.close(() => process.exit(0)); // 3. finish in-flight requests, then exit
});
```

The order of operations carries most of the value. Registering after `loadRouteCache` means consumers never see a half-started instance. Deregistering before `server.close` means consumers stop picking this instance while it can still answer the requests already on their way. The TTL check plus `DeregisterCriticalServiceAfter` covers the case the code cannot handle: a crash.

## When to use

- The deployment platform offers no registrar or hook, such as plain virtual machines, bare metal, or a custom scheduler.
- The instance's readiness depends on internal state that an external registrar cannot observe well.
- You have a [Microservice Chassis](../microservice-chassis/) or framework that already provides registration, such as Spring Cloud with Eureka or Consul, so the cost per service is a few lines of configuration.
- Services are written in one or two languages, so maintaining the registration library is manageable.
- Instances want to publish rich, self-describing metadata (API version, supported features, shard ranges).

## When to not use

- Your platform already knows where instances run and registers them for you, as Kubernetes does with Service endpoints or a cloud provider does with load balancer target groups. Use [Third-Party Registration](../third-party-registration/) and keep services registry-agnostic.
- Services are written in many languages, or include vendor software you cannot modify.
- You want to swap registry technology later without touching every service.
- You run a [Service Mesh](../service-mesh/) whose control plane already discovers workloads from the platform.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The instance registers exactly when it is ready and deregisters exactly when it stops | Every service is coupled to the registry's API and client library |
| No extra registrar component to deploy and operate | Registration logic must be implemented in every language you use |
| Instances can publish detailed metadata about themselves | A buggy instance can keep heartbeating while unable to serve real requests |
| Works on platforms with no discovery support | Crashes leave stale entries until the lease expires |

The central tension is knowledge against coupling. The instance knows its own lifecycle precisely, which makes its registrations accurate in the moments that matter: startup and graceful shutdown. But that knowledge comes at the price of tying every service to registry infrastructure, which is exactly the kind of concern that platforms now handle outside the application. On a modern orchestrator, third-party registration with readiness probes gives you most of the accuracy without the coupling.

## Implementation notes

- **Register on readiness, not on process start.** Hook registration to the point where the service can actually serve.
- **Heartbeat from a path that reflects health.** A timer that fires while the database pool is exhausted reports a healthy instance that is failing every request; base the heartbeat on a real readiness check, or let the registry probe a [health endpoint](../health-endpoint-monitoring/) instead.
- **Use a stable, unique instance ID** so that re-registration after a registry restart replaces the old entry instead of duplicating it.
- **Re-register when renewals are rejected.** Registries lose state after restarts or failovers; treat "unknown instance" as a signal to register again.
- **Handle termination signals.** Deregister, wait about one consumer cache refresh interval, drain, then exit. Container platforms send `SIGTERM` and wait a grace period before `SIGKILL`.
- **Register the right address.** Behind NAT (Network Address Translation) or in containers, the address the process sees may not be the one consumers can reach; pass it in from the environment.
- **Testing.** Kill the process with `SIGKILL` in an integration test and confirm the entry disappears within the TTL; restart the registry and confirm the instance comes back.

## Known uses

Netflix Eureka clients register themselves on startup and renew their leases every 30 seconds by default; Spring Cloud Netflix makes this automatic for Spring Boot applications. Spring Cloud Consul registers applications with Consul at startup and deregisters them on shutdown. Apache ZooKeeper-based systems commonly use ephemeral nodes, which a process creates for itself and which disappear when its session ends, as a self-registration mechanism.

## Related patterns

- [Service Registry](../service-registry/): where the registrations are stored.
- [Third-Party Registration](../third-party-registration/): the alternative, where a separate registrar watches the platform and registers instances.
- [Client-Side Discovery](../client-side-discovery/) and [Server-Side Discovery](../server-side-discovery/): the read side of discovery; either works with self registration.
- [Heartbeat](../heartbeat/) and [Lease](../lease/): the liveness mechanism that removes crashed instances.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): an alternative or complement to heartbeats, where the registry probes the instance.
- [Microservice Chassis](../microservice-chassis/): the natural home for registration code shared across services.

## References and further reading

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, chapter 3. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Self Registration", microservices.io. <https://microservices.io/patterns/self-registration.html>
- Chris Richardson, "Pattern: 3rd Party Registration", microservices.io. <https://microservices.io/patterns/3rd-party-registration.html>
- HashiCorp, Consul API documentation, "Service - Agent HTTP API". <https://developer.hashicorp.com/consul/api-docs/agent/service>
- Netflix, Eureka project and wiki. <https://github.com/Netflix/eureka>
- Spring Cloud Netflix reference documentation. <https://docs.spring.io/spring-cloud-netflix/reference/spring-cloud-netflix.html>
- Kubernetes documentation, "Pod Lifecycle", on termination and grace periods. <https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, and Benjamin Reed, "ZooKeeper: Wait-free coordination for Internet-scale systems", USENIX ATC 2010.
- Wikipedia, "Service discovery". <https://en.wikipedia.org/wiki/Service_discovery>
