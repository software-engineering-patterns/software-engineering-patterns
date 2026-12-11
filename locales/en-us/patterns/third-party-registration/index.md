---
title: Third-Party Registration
slug: third-party-registration
category: microservices
kind: pattern
summary: A separate registrar component, not the service itself, records service instances in the service registry when they start and removes them when they stop.
aliases:
  - Registrar
  - External Registration
tags:
  - service-discovery
  - microservices
  - deployment
  - distributed-systems
related:
  - service-registry
  - self-registration
  - client-side-discovery
  - server-side-discovery
  - health-endpoint-monitoring
  - microservice-chassis
  - service-per-container
  - sidecar
---

# Third-Party Registration

## Summary

With third-party registration, a component outside your service, called the registrar, notices when instances of the service start and stop, and updates the service registry on their behalf. The service code knows nothing about the registry. The registrar usually lives in the deployment platform, so registration happens consistently for every service, whatever language it is written in.

## Also known as

Registrar, external registration. Kubernetes users rarely name it at all, because the platform's endpoint controller does it for them.

## Intent

Keep the [Service Registry](../service-registry/) accurate without putting registration logic inside every service, by giving that job to one component that watches the runtime environment and registers, health-checks, and deregisters instances.

## Problem

Picture an inventory service running as twelve containers across a cluster. The scheduler moves them around all day: a node is drained for patching, an autoscaler adds four instances at lunchtime, a deployment rolls out a new version one instance at a time. Each instance gets a new IP address and port every time it starts. Callers that want to reach inventory need an up-to-date list of where it is running, which is what a registry provides.

Someone has to write those addresses into the registry. The obvious answer is for each instance to register itself at startup and deregister at shutdown, which is [Self-Registration](../self-registration/). That works, until you look at your fleet. The inventory service is written in TypeScript, the pricing service in Go, a legacy reporting job in Java 8, and a vendor's fraud-scoring container you cannot change at all. Each one now needs a registry client, heartbeat logic, retry handling, and a correct shutdown hook. When an instance is killed with `SIGKILL` or its node loses power, no shutdown hook runs, and the registry keeps advertising a dead address until some timeout expires.

You end up with registration code duplicated in every language, inconsistent behavior between teams, and stale entries whenever a process dies badly. Worse, the service does not actually know the address callers should use: behind network address translation or in an overlay network, the address it sees for itself may not be the one anyone else can reach.

## Context and forces

- **Instances are ephemeral.** Addresses change with every deployment, scale event, and node failure. The registry must follow quickly.
- **Polyglot fleets.** A registry client per language means many implementations of the same tricky logic, each with its own bugs.
- **Code you cannot change.** Third-party images, legacy binaries, and managed components cannot be taught to register themselves.
- **Processes die without warning.** A crashed instance cannot deregister itself; something outside it has to notice.
- **The platform already knows.** The scheduler that started the container knows its address, its labels, and when it stopped.
- **Coupling to the platform.** Moving registration into the platform ties your discovery to that platform's capabilities.
- **One more moving part.** The registrar must itself be highly available, or registration stops for everyone.

## Solution

Run a registrar that subscribes to the deployment environment's lifecycle events, or polls its state, and reconciles the registry against it. When an instance starts and passes its health check, the registrar adds it. When an instance stops, fails its health check, or disappears from the platform's view, the registrar removes it.

The participants are:

- **Service instance**: does its business work and exposes a health endpoint. It contains no registry code.
- **Deployment platform**: the scheduler or orchestrator (Kubernetes, Nomad, an autoscaling group) that starts and stops instances and can report what is running.
- **Registrar**: watches the platform, health-checks instances, and writes to the registry. It is the "third party".
- **Service registry**: the database of available instances, read by clients ([Client-Side Discovery](../client-side-discovery/)) or by a router or load balancer ([Server-Side Discovery](../server-side-discovery/)).

The key design choice is to make the registrar **reconcile** rather than only react. Events get lost, the registrar restarts, the network partitions. A registrar that periodically compares "what the platform says is running and healthy" with "what the registry says" and fixes the difference recovers from all of those without special cases. This is the same level-triggered control loop that Kubernetes controllers use.

## Structure

```mermaid
flowchart LR
    Platform[Deployment platform] -- lifecycle events --> Registrar
    Registrar -- health checks --> A[Inventory instance A]
    Registrar -- health checks --> B[Inventory instance B]
    Registrar -- register / deregister --> Registry[(Service registry)]
    Client[Order service] -- lookup --> Registry
    Client -- request --> A
    Platform -- starts / stops --> A
    Platform -- starts / stops --> B
```

The platform starts and stops instances and tells the registrar about it. The registrar confirms each instance is healthy before registering it, keeps checking, and removes it when it stops or turns unhealthy. Clients, or a router acting for them, look up instances in the registry and call them directly. Neither the client nor the instance ever talks to the registrar.

## Example

The registrar below watches a platform for instance events, health-checks candidates, and reconciles the registry every few seconds. The platform and registry are interfaces, so the same registrar works against Kubernetes, Nomad, or a cloud API, and tests can use in-memory fakes.

```typescript
export interface Instance {
  id: string;
  service: string;
  host: string;
  port: number;
  healthPath: string;
  labels: Record<string, string>;
}

export type PlatformEvent =
  | { type: "started"; instance: Instance }
  | { type: "stopped"; instanceId: string };

export interface DeploymentPlatform {
  listRunning(): Promise<Instance[]>;
  watch(signal: AbortSignal): AsyncIterable<PlatformEvent>;
}

export interface ServiceRegistry {
  register(instance: Instance): Promise<void>;
  deregister(instanceId: string): Promise<void>;
  listRegistered(): Promise<Instance[]>;
}

export interface RegistrarOptions {
  reconcileIntervalMs: number;
  healthTimeoutMs: number;
  unhealthyThreshold: number; // consecutive failures before removal
  registerOnly?: (instance: Instance) => boolean;
}

export class Registrar {
  private readonly failures = new Map<string, number>();

  constructor(
    private readonly platform: DeploymentPlatform,
    private readonly registry: ServiceRegistry,
    private readonly options: RegistrarOptions,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const timer = setInterval(() => {
      this.reconcile().catch((error) => console.error("reconcile failed", error));
    }, this.options.reconcileIntervalMs);
    signal.addEventListener("abort", () => clearInterval(timer), { once: true });

    await this.reconcile();
    for await (const event of this.platform.watch(signal)) {
      // Events make the registry fast; reconciliation makes it correct.
      if (event.type === "started") await this.consider(event.instance);
      else await this.remove(event.instanceId);
    }
  }

  async reconcile(): Promise<void> {
    const [running, registered] = await Promise.all([
      this.platform.listRunning(),
      this.registry.listRegistered(),
    ]);
    const runningIds = new Set(running.map((i) => i.id));

    for (const stale of registered.filter((i) => !runningIds.has(i.id))) {
      await this.remove(stale.id);
    }
    await Promise.all(running.map((instance) => this.consider(instance)));
  }

  private async consider(instance: Instance): Promise<void> {
    if (this.options.registerOnly && !this.options.registerOnly(instance)) return;

    if (await this.isHealthy(instance)) {
      this.failures.delete(instance.id);
      await this.registry.register(instance); // must be idempotent
      return;
    }
    const count = (this.failures.get(instance.id) ?? 0) + 1;
    this.failures.set(instance.id, count);
    if (count >= this.options.unhealthyThreshold) {
      await this.registry.deregister(instance.id);
    }
  }

  private async remove(instanceId: string): Promise<void> {
    this.failures.delete(instanceId);
    await this.registry.deregister(instanceId);
  }

  private async isHealthy(instance: Instance): Promise<boolean> {
    const url = `http://${instance.host}:${instance.port}${instance.healthPath}`;
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(this.options.healthTimeoutMs),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

// Usage: register every instance labeled for discovery.
const controller = new AbortController();
const registrar = new Registrar(platformClient, consulRegistry, {
  reconcileIntervalMs: 10_000,
  healthTimeoutMs: 2_000,
  unhealthyThreshold: 3,
  registerOnly: (instance) => instance.labels["discovery"] === "enabled",
});

process.on("SIGTERM", () => controller.abort());
await registrar.run(controller.signal);
```

`platformClient` and `consulRegistry` stand for adapters around your orchestrator's API and your registry's API. Notice what the inventory service itself contains: nothing. It only has to serve `/health` honestly. The `registerOnly` predicate lets teams opt in with a label, which is how real registrars such as Registrator and the Kubernetes endpoints machinery decide what to publish.

## When to use

- Your services run on an orchestrator or autoscaling platform that already knows when instances start and stop.
- The fleet is polyglot, and you do not want a registry client and heartbeat loop in every language.
- You run software you cannot modify: vendor images, legacy binaries, databases, or managed proxies that still need to be discoverable.
- Instances often die abruptly (spot instances, preemptible nodes, out-of-memory kills) and stale registry entries have caused outages.
- A platform team owns discovery and wants registration to behave identically for every team.

## When to not use

- Your platform already does it. On Kubernetes, the endpoint controller is a third-party registrar; building another one on top usually duplicates it.
- You have a handful of long-lived instances on fixed hosts. A static configuration file or DNS records are simpler than any registry.
- Instances must publish rich, runtime-specific metadata (which partitions they own, which feature set they loaded) that only the process knows. [Self-Registration](../self-registration/) puts that knowledge where it lives.
- You run on a platform with no lifecycle API to watch. A registrar that guesses by scanning ports is fragile.
- You cannot run the registrar with high availability. A single registrar that crashes freezes the registry, which is worse than per-service registration.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Services contain no registration code and stay platform-neutral | Discovery now depends on the platform providing lifecycle information |
| Works for any language and for code you cannot change | The registrar is another highly available component to build, run, and monitor |
| Crashed instances are removed even though they cannot clean up themselves | Registration lags slightly behind reality, depending on event delivery and check intervals |
| Registration policy (health thresholds, opt-in labels) is consistent across teams | The registrar only sees what it can observe: addresses, labels, and health, not internal state |
| The registrar knows the externally reachable address, not the one the process sees | Debugging "why is my instance not registered" spans two components and two teams |

The central tension is where knowledge about an instance should live. The platform knows the facts that matter for routing (address, lifecycle, health) with more authority than the process itself, especially after a crash. The process knows its own readiness and metadata in more detail. Third-party registration bets that platform knowledge plus a good health endpoint is enough, which is true for most stateless request-response services. When an instance's routability depends on internal state, push that state into the health endpoint or the platform labels rather than abandoning the pattern.

## Implementation notes

- **Reconcile, do not only react.** Treat events as a latency optimization and periodic reconciliation as the source of correctness. Lost events, registrar restarts, and partitions are all handled by the next reconcile pass.
- **Make registration idempotent.** Registering the same instance twice must be harmless. Key registry entries by a stable instance ID from the platform.
- **Separate liveness from readiness.** Register only when the instance reports ready to serve, not merely alive. A JVM that is still warming up is alive but not ready.
- **Drain before removal.** On a planned shutdown, deregister first, wait for clients' caches to expire, then let the platform stop the process. Kubernetes achieves this ordering with readiness changes and a pre-stop delay.
- **Run several registrars safely.** Either elect a leader (see [Leader Election](../leader-election/)) or make every write idempotent so that two registrars agree.
- **Use registry-side expiry as a backstop.** Give entries a time to live that the registrar refreshes. If the registrar dies, stale entries still age out eventually.
- **Test with fakes.** In-memory platform and registry implementations let you simulate lost events, flapping health checks, and registrar restarts in fast unit tests.

## Known uses

- Kubernetes: the endpoint and EndpointSlice controllers watch Pods and record ready Pod addresses for each Service, which kube-proxy and service meshes then use for routing.
- Registrator, an open-source tool from Glider Labs, watches the Docker daemon and registers containers in Consul, etcd, or SkyDNS.
- AWS Auto Scaling groups register and deregister EC2 instances with Elastic Load Balancing target groups as they launch and terminate.
- HashiCorp Consul can register external services through its catalog API, with Consul ESM (External Service Monitor) performing their health checks.
- Netflix Prana, a sidecar that registered non-JVM services with Eureka, is an early variant where the third party runs beside each instance rather than centrally.

## Related patterns

- [Service Registry](../service-registry/): the database the registrar keeps up to date.
- [Self-Registration](../self-registration/): the alternative, where each instance registers itself. Choose it when the instance holds metadata the platform cannot see.
- [Client-Side Discovery](../client-side-discovery/) and [Server-Side Discovery](../server-side-discovery/): the two ways callers consume what the registrar writes.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): the endpoint the registrar relies on to decide who is healthy.
- [Sidecar](../sidecar/): a registrar can run as a sidecar per instance instead of as a central component.
- [Service per Container](../service-per-container/): container orchestrators are the natural home for a third-party registrar.
- [Microservice Chassis](../microservice-chassis/): the place to put registration code if you choose self-registration instead.

## References and further reading

- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 3, "Interprocess communication in a microservice architecture". <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: 3rd Party Registration", microservices.io. <https://microservices.io/patterns/3rd-party-registration.html>
- Chris Richardson, "Pattern: Self Registration", microservices.io. <https://microservices.io/patterns/self-registration.html>
- Chris Richardson, "Pattern: Service registry", microservices.io. <https://microservices.io/patterns/service-registry.html>
- Kubernetes documentation, "EndpointSlices". <https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/>
- Kubernetes documentation, "Service". <https://kubernetes.io/docs/concepts/services-networking/service/>
- Glider Labs, Registrator. <https://github.com/gliderlabs/registrator>
- Amazon Web Services, "Use Elastic Load Balancing to distribute incoming application traffic in your Auto Scaling group", Amazon EC2 Auto Scaling User Guide. <https://docs.aws.amazon.com/autoscaling/ec2/userguide/autoscaling-load-balancer.html>
- HashiCorp, "Register and monitor external services with Consul ESM", Consul tutorials. <https://developer.hashicorp.com/consul/tutorials/connect-services/service-registration-external-services>
- Wikipedia, "Service discovery". <https://en.wikipedia.org/wiki/Service_discovery>
