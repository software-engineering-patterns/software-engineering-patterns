---
title: Service Registry
slug: service-registry
category: microservices
kind: pattern
summary: Keep a live database of service instances and their network locations, so that clients and routers can find healthy instances at runtime.
aliases:
  - Service Directory
  - Discovery Server
tags:
  - microservices
  - service-discovery
  - distributed-systems
  - infrastructure
related:
  - client-side-discovery
  - server-side-discovery
  - self-registration
  - third-party-registration
  - health-endpoint-monitoring
  - heartbeat
  - lease
  - registry
---

# Service Registry

## Summary

A service registry is a database of the services in a system, the instances currently running for each, and where to reach them. Instances are added when they start and removed when they stop or stop answering health checks. Clients, gateways, and load balancers query it to turn a logical name like `payments` into a current list of addresses.

## Also known as

Service Directory, Discovery Server, Service Catalog (in some products). Not to be confused with the object-level [Registry](../registry/) from *Patterns of Enterprise Application Architecture*, which is a well-known in-process object for finding other objects, nor with a container image registry.

## Intent

Decouple service consumers from the network locations of service providers by maintaining an authoritative, continuously updated mapping from service names to healthy instance addresses.

## Problem

A payments service runs on an autoscaled cluster. On a quiet morning there are three instances; at lunchtime there are fourteen. Each one gets an IP address and port assigned by the container scheduler when it starts. Rolling deployments replace every instance several times a week, and the occasional instance crashes and is rescheduled on a different host.

The Checkout service needs to call Payments. A configuration file listing `10.0.4.17:8080` and friends is wrong within minutes. Pointing at one fixed load balancer address helps, but somebody still has to tell the load balancer which instances exist and which are healthy. A static DNS record is slow to change and ignores health. Whatever answers "where is Payments right now?" must change as fast as the fleet does, and must stop handing out addresses of instances that have died.

## Context and forces

- **Instances are dynamic.** Autoscaling, deployments, and failures change addresses constantly.
- **Consumers want stable names.** Code should say "payments", not an IP address.
- **Stale entries cause errors.** Routing traffic to a dead instance costs timeouts and retries.
- **The registry is critical.** If nothing can find anything, the whole system stops, so it must be highly available.
- **Consistency versus availability.** During a network partition, should the registry refuse to answer or answer with possibly stale data? (See the [CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem).)
- **Lookup load is high.** Every call could become a lookup; consumers need caching and change notifications.

## Solution

Run a dedicated, replicated registry service. It exposes a small API:

- **Register**: an instance (or something on its behalf) records service name, instance ID, address, port, and metadata such as version, zone, and protocol.
- **Renew or health check**: the registry learns that an instance is still alive, either through [Heartbeat](../heartbeat/) renewals of a time-limited [Lease](../lease/) or by actively probing a [health endpoint](../health-endpoint-monitoring/).
- **Deregister**: an instance is removed on graceful shutdown, or automatically when its lease expires or health checks fail.
- **Query and watch**: consumers ask for the healthy instances of a service, and can subscribe to changes instead of polling.

Two further decisions shape the rest of your discovery design:

- **Who registers?** The instance itself ([Self Registration](../self-registration/)) or a separate registrar that watches the deployment platform ([Third-Party Registration](../third-party-registration/)).
- **Who queries?** The calling client ([Client-Side Discovery](../client-side-discovery/)) or a router, load balancer, or gateway in the middle ([Server-Side Discovery](../server-side-discovery/)).

The participants are:

- **Registry**: the replicated store of instance records, usually built on a consensus protocol such as [Raft](https://en.wikipedia.org/wiki/Raft_(algorithm)) or on peer replication.
- **Service instance**: a running copy of a service with an address.
- **Registrar**: the instance itself or a platform component that writes records.
- **Consumer**: a client, gateway, or router that reads records.
- **Health checker**: the mechanism that decides which records are still valid.

## Structure

```mermaid
sequenceDiagram
    participant P as Payments instance
    participant R as Service registry
    participant C as Checkout (consumer)
    P->>R: register(payments, 10.0.4.17:8080, ttl=15s)
    loop every 5s
        P->>R: renew(instanceId)
    end
    C->>R: lookup(payments)
    R-->>C: [10.0.4.17:8080, 10.0.6.3:8080]
    C->>P: POST /charges
    Note over P,R: instance crashes, renewals stop
    R->>R: lease expires, remove instance
    R-->>C: change notification: instance removed
```

The instance registers with a time to live (TTL) and renews it on a fixed interval. The consumer looks up the current list and caches it. When renewals stop, the lease expires and the registry removes the instance and notifies watchers, so consumers stop sending it traffic within roughly one TTL.

## Example

This in-memory registry shows the core mechanics: lease-based registration, expiry, filtering by metadata, and versioned watches that let consumers wait for changes instead of polling. A production registry would replicate this state across several nodes.

```typescript
export interface InstanceRecord {
  service: string;
  instanceId: string;
  host: string;
  port: number;
  metadata: Record<string, string>; // e.g. { version: "2.3.1", zone: "us-east-1a" }
}

interface Entry extends InstanceRecord {
  expiresAt: number;
}

type Watcher = (instances: InstanceRecord[], index: number) => void;

export class ServiceRegistry {
  private readonly entries = new Map<string, Map<string, Entry>>();
  private readonly watchers = new Map<string, Set<Watcher>>();
  private index = 0; // increases on every change, like a version number
  private readonly sweeper: ReturnType<typeof setInterval>;

  constructor(
    private readonly ttlMs = 15_000,
    private readonly now: () => number = Date.now,
  ) {
    this.sweeper = setInterval(() => this.expire(), 1_000);
  }

  close(): void {
    clearInterval(this.sweeper);
  }

  register(record: InstanceRecord): void {
    const byId = this.entries.get(record.service) ?? new Map<string, Entry>();
    byId.set(record.instanceId, { ...record, expiresAt: this.now() + this.ttlMs });
    this.entries.set(record.service, byId);
    this.changed(record.service);
  }

  renew(service: string, instanceId: string): boolean {
    const entry = this.entries.get(service)?.get(instanceId);
    if (!entry) return false; // caller must re-register, e.g. after the registry restarted
    entry.expiresAt = this.now() + this.ttlMs;
    return true;
  }

  deregister(service: string, instanceId: string): void {
    if (this.entries.get(service)?.delete(instanceId)) this.changed(service);
  }

  lookup(service: string, filter: Record<string, string> = {}): InstanceRecord[] {
    const now = this.now();
    return [...(this.entries.get(service)?.values() ?? [])]
      .filter((e) => e.expiresAt > now)
      .filter((e) => Object.entries(filter).every(([k, v]) => e.metadata[k] === v))
      .map(({ expiresAt: _expiresAt, ...record }) => record);
  }

  // Resolves when the service's instance list changes after knownIndex, or after waitMs.
  watch(service: string, knownIndex: number, waitMs = 30_000): Promise<{ instances: InstanceRecord[]; index: number }> {
    if (this.index > knownIndex) return Promise.resolve({ instances: this.lookup(service), index: this.index });
    return new Promise((resolve) => {
      const set = this.watchers.get(service) ?? new Set<Watcher>();
      const done: Watcher = (instances, index) => {
        clearTimeout(timer);
        set.delete(done);
        resolve({ instances, index });
      };
      const timer = setTimeout(() => done(this.lookup(service), this.index), waitMs);
      set.add(done);
      this.watchers.set(service, set);
    });
  }

  private expire(): void {
    const now = this.now();
    for (const [service, byId] of this.entries) {
      let removed = false;
      for (const [id, entry] of byId) {
        if (entry.expiresAt <= now) {
          byId.delete(id);
          removed = true;
        }
      }
      if (removed) this.changed(service);
    }
  }

  private changed(service: string): void {
    this.index++;
    const instances = this.lookup(service);
    for (const notify of [...(this.watchers.get(service) ?? [])]) notify(instances, this.index);
  }
}

// Usage
const registry = new ServiceRegistry(15_000);
registry.register({
  service: "payments",
  instanceId: "payments-7f9c",
  host: "10.0.4.17",
  port: 8080,
  metadata: { version: "2.3.1", zone: "us-east-1a" },
});

const { index } = await registry.watch("payments", -1);
console.log(registry.lookup("payments", { zone: "us-east-1a" }));

// A consumer waits for the next change, then refreshes its cache.
registry.watch("payments", index).then(({ instances }) => {
  console.log(`payments now has ${instances.length} instance(s)`);
});
registry.deregister("payments", "payments-7f9c");
```

The `index` works like the modification index in Consul or the revision in etcd: a consumer remembers the last index it saw and asks to be woken only when something newer exists. That turns thousands of polling clients into a modest number of held requests, and it lets a consumer detect that it missed changes.

## When to use

- Service instances have dynamic addresses because of autoscaling, containers, or frequent deployments.
- You run outside a platform that already provides discovery, or across several platforms that need one shared view.
- Consumers need instance metadata (version, zone, protocol, weight) for smarter routing or canary releases.
- You are implementing [Client-Side Discovery](../client-side-discovery/) or need to feed a router for [Server-Side Discovery](../server-side-discovery/).

## When to not use

- Your platform already provides one. Kubernetes keeps endpoints for each Service and exposes them through cluster DNS; running a second registry beside it adds a source of truth to keep in sync.
- Addresses rarely change; a few fixed hosts behind a load balancer or a static DNS name are simpler.
- You only need to configure a handful of external dependencies; [Externalized Configuration](../externalized-configuration/) is enough.
- You cannot operate a replicated, highly available cluster. A fragile registry is worse than none.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Consumers use logical names, unaffected by scaling and redeployment | Another critical system to run, secure, upgrade, and monitor |
| Failed instances are removed automatically | Entries can be stale for up to one TTL, so clients still need retries |
| Rich metadata enables zone-aware routing and canaries | Registration and health logic must be integrated with every service or platform |
| Watches push changes quickly to many consumers | Choosing consistency or availability under partition has real consequences |

The central tension is freshness against availability. A strongly consistent registry (ZooKeeper, etcd, Consul servers) never gives conflicting answers but can refuse writes when it loses quorum. An availability-first registry (Netflix Eureka in its default mode) keeps answering during partitions, possibly with stale data, and even stops expiring entries when it suspects the network rather than the instances. For discovery, a slightly stale list that clients treat with retries and timeouts is usually better than no list at all, which is why many designs cache aggressively on the consumer side.

## Implementation notes

- **Use leases, not permanent records.** Every registration should expire unless renewed, or stopped instances will linger forever.
- **Tune TTL and renewal interval together.** Renew at a third of the TTL or less, so that one lost heartbeat does not evict a healthy instance.
- **Check readiness, not just liveness.** An instance that is up but still warming caches or migrating its schema should not receive traffic yet.
- **Cache in consumers** and keep using the last known list if the registry is unreachable.
- **Guard against mass eviction.** If most instances disappear at once, suspect a network problem before you empty the list (Eureka calls this self-preservation).
- **Secure writes.** Anyone who can register an instance can hijack traffic; require authentication and authorization for registration.
- **Testing.** Simulate crashes (no deregistration), slow heartbeats, and registry restarts in integration tests to check that instances re-register and consumers recover.

## Known uses

Netflix Eureka is a registry built for AWS and integrated into Spring Cloud. HashiCorp Consul provides a catalog with health checks, DNS and HTTP interfaces, and blocking queries. Apache ZooKeeper and etcd are consensus-based stores frequently used as registries; etcd backs the Kubernetes API, which tracks the endpoints of every Service. AWS Cloud Map offers a managed registry for cloud resources.

## Related patterns

- [Client-Side Discovery](../client-side-discovery/): consumers query the registry and pick an instance themselves.
- [Server-Side Discovery](../server-side-discovery/): a router or load balancer queries the registry on the consumer's behalf.
- [Self Registration](../self-registration/): each instance registers and renews its own record.
- [Third-Party Registration](../third-party-registration/): a separate registrar keeps the registry in sync with the deployment platform.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): how the registry or registrar decides an instance is healthy.
- [Heartbeat](../heartbeat/) and [Lease](../lease/): the liveness mechanisms behind expiring registrations.
- [Registry](../registry/): the in-process object pattern with a similar name and a much smaller scope.
- [Service Locator](../service-locator/): the in-process analog for finding dependencies by name.

## References and further reading

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, chapter 3, section on service discovery. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Service registry", microservices.io. <https://microservices.io/patterns/service-registry.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021, chapter on service discovery. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Netflix, Eureka project and wiki. <https://github.com/Netflix/eureka>
- HashiCorp, Consul documentation. <https://developer.hashicorp.com/consul/docs>
- Kubernetes documentation, "Service". <https://kubernetes.io/docs/concepts/services-networking/service/>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, and Benjamin Reed, "ZooKeeper: Wait-free coordination for Internet-scale systems", USENIX ATC 2010.
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", USENIX ATC 2014.
- Wikipedia, "Service discovery". <https://en.wikipedia.org/wiki/Service_discovery>
