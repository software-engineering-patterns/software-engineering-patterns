---
title: Static Stability
slug: static-stability
category: resilience
kind: pattern
summary: Design a system so that when a dependency fails it keeps doing exactly what it was already doing, without needing to make changes, call a control plane, or switch into a special recovery mode.
aliases:
  - Statically Stable Design
tags:
  - availability
  - cloud
  - control-plane
  - fault-isolation
related:
  - graceful-degradation
  - fallback
  - failover
  - steady-state
  - cell-based-architecture
  - bulkhead
  - cache-aside
  - externalized-configuration
---

# Static Stability

## Summary

A statically stable system keeps working as normal when one of its dependencies fails, without needing to change anything to cope. Capacity is already provisioned, configuration is already local, and nothing in the request path waits on the failed part. The failure-time behavior is the same as the everyday behavior, so there is no rarely exercised recovery path that can surprise you in the middle of an incident.

## Also known as

Statically stable design. The term comes from Amazon Web Services, where it is used in the Amazon Builders' Library and the AWS Well-Architected Framework (best practice REL11-BP05, "Use static stability to prevent bimodal behavior").

## Intent

Remove the need to *act* during a failure. Whatever the system would have to do to survive an outage (add capacity, fetch configuration, elect a new path), do it in advance, continuously, so that the outage does not require it.

## Problem

An order-fulfillment service decides which warehouse ships each order. The rules live in a configuration service: regions map to warehouses, warehouses have cut-off times, some are temporarily disabled. Each fulfillment instance asks the configuration service for the routing rules on startup and caches them for five minutes.

Two things go wrong on the same afternoon. First, the configuration service has a bad deployment and starts returning errors. Every fulfillment instance's cache expires within five minutes, every lookup turns into a failed remote call, and order routing stops. Second, an [availability zone](https://en.wikipedia.org/wiki/Availability_zone) (an isolated data center within a cloud region) goes down, taking a third of the fulfillment fleet with it. The autoscaling group tries to launch replacement instances in the remaining zones, but the cloud provider's instance-launch API is under heavy load from every other customer doing the same thing, and new instances take forty minutes to appear. When they do boot, they cannot start, because startup requires the configuration service.

In both cases the system had a plan for failure, and the plan required doing something at the worst possible moment: calling a dependency that was itself impaired, or provisioning capacity while everyone else was provisioning capacity. The recovery path was a different mode of operation from the everyday path, and it was the one that broke.

## Context and forces

- **Control planes are less available than data planes.** The systems that create, configure, and scale resources (the [control plane](https://en.wikipedia.org/wiki/Control_plane)) are more complex and change more often than the systems that serve traffic (the data plane). They are also the systems everyone reaches for during an incident.
- **Recovery actions are correlated.** When a zone fails, every tenant in it reacts at once. Capacity that you plan to acquire reactively may not be there.
- **Rarely used code paths are untested.** A fallback that runs once a year has not been exercised under real load, with real data, by the current version of the code.
- **Bimodal behavior is dangerous.** A system that behaves one way normally and another way under stress can tip into the second mode and amplify the original failure.
- **Pre-provisioning costs money.** Holding enough idle capacity to lose a zone, or copying a full dataset to every instance, is a real expense.
- **Stale is often fine.** For many decisions, the configuration from ten minutes ago is far better than no configuration at all.

## Solution

Identify every dependency whose failure would force your system to change what it is doing, and arrange things so that the change is unnecessary. Three techniques do most of the work.

- **Pre-provision for the failure you expect.** If you run in three zones and want to survive losing one, run enough capacity in each zone that two zones can carry the full load: 50 percent of peak per zone, or 150 percent in total. Do not depend on autoscaling or a control plane call to make up the difference.
- **Keep the data plane independent of the control plane.** Push configuration and state to the serving components, store the last known good copy locally (in memory and on disk), and serve from it. A control plane outage then means "no changes for a while", not "no service".
- **Prefer active-active to active-standby.** If every replica is already serving traffic, losing one is a load change, not a mode change. A standby that must be promoted, warmed up, or reconfigured during an outage is a recovery path that can fail.

The participants are:

- **Data plane**: the components that serve requests. They must be able to keep serving using only local state.
- **Control plane**: the components that change the data plane (deploys, scaling, configuration). Its failure should freeze the system in place, not stop it.
- **Last known good state**: a complete, validated local copy of what the data plane needs, refreshed continuously, persisted across restarts.
- **Pre-provisioned headroom**: capacity held in reserve so that losing a fault domain needs no new resources.

Static stability is easy to confuse with its neighbors. [Fallback](../fallback/) and [Graceful Degradation](../graceful-degradation/) switch to different behavior when something fails; static stability tries to make sure there is nothing to switch. [Failover](../failover/) moves traffic to a standby at failure time; static stability prefers that the standby was already serving. [Steady State](../steady-state/), from Michael Nygard's *Release It!*, is about running indefinitely without human intervention (purging logs, bounding caches), a related but separate goal. And a [Cache-Aside](../cache-aside/) cache that fetches on a miss still depends on the source at failure time; a statically stable copy holds the whole dataset.

## Structure

```mermaid
flowchart TB
    subgraph CP[Control plane]
        Cfg[Routing config service]
    end
    subgraph AZ1[Zone A: 50% of peak]
        F1[Fulfillment instances] --- S1[(Local snapshot)]
    end
    subgraph AZ2[Zone B: 50% of peak]
        F2[Fulfillment instances] --- S2[(Local snapshot)]
    end
    subgraph AZ3[Zone C: 50% of peak]
        F3[Fulfillment instances] --- S3[(Local snapshot)]
    end
    Cfg -. "periodic full snapshot (async)" .-> F1
    Cfg -. "periodic full snapshot (async)" .-> F2
    Cfg -. "periodic full snapshot (async)" .-> F3
    LB[Load balancer] --> F1
    LB --> F2
    LB --> F3
```

Requests flow from the load balancer to fulfillment instances in all three zones, and each instance answers from its local snapshot. The configuration service pushes or serves full snapshots in the background; if it fails, the dotted lines go quiet and nothing on the request path notices. If a zone fails, the remaining two zones already hold enough capacity for the full load, so nothing has to be launched.

## Example

This TypeScript component holds the fulfillment service's routing rules. The request path (`warehousesFor`) is synchronous and purely local. Refreshes happen in the background, fetch the complete snapshot every time (a form of constant work that behaves the same whether one rule changed or none did), validate before adopting, and persist to disk so that a restarted instance can serve even if the configuration service is down.

```typescript
import { readFile, rename, writeFile } from "node:fs/promises";

export interface RoutingSnapshot {
  version: number;
  generatedAt: string;
  routes: Record<string, string[]>; // region -> warehouse IDs in preference order
}

function isRoutingSnapshot(value: unknown): value is RoutingSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Partial<RoutingSnapshot>;
  return (
    typeof v.version === "number" &&
    typeof v.generatedAt === "string" &&
    typeof v.routes === "object" && v.routes !== null &&
    Object.values(v.routes).every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"))
  );
}

export interface StableRoutingOptions {
  fetchSnapshot: (signal: AbortSignal) => Promise<unknown>;
  cachePath: string;
  refreshIntervalMs: number;
  fetchTimeoutMs: number;
  minRegions: number; // refuse snapshots that look truncated
}

export class StableRoutingTable {
  private snapshot: RoutingSnapshot | undefined;
  private lastSuccessfulRefresh = 0;

  constructor(private readonly options: StableRoutingOptions) {}

  /** Loads the last known good copy, then tries the control plane once. */
  async initialize(): Promise<void> {
    this.snapshot = await this.loadFromDisk();
    await this.refresh();
    if (!this.snapshot) throw new Error("no routing snapshot on disk or from the config service");
  }

  /** Background refresh; failures leave the current snapshot in place. */
  startRefreshing(signal: AbortSignal): void {
    const timer = setInterval(() => void this.refresh(), this.options.refreshIntervalMs);
    signal.addEventListener("abort", () => clearInterval(timer), { once: true });
  }

  /** The data plane: local, synchronous, never calls the control plane. */
  warehousesFor(region: string): readonly string[] {
    if (!this.snapshot) throw new Error("routing table not initialized");
    return this.snapshot.routes[region] ?? this.snapshot.routes["default"] ?? [];
  }

  get stalenessMs(): number {
    return Date.now() - this.lastSuccessfulRefresh;
  }

  private async refresh(): Promise<void> {
    try {
      const candidate = await this.options.fetchSnapshot(AbortSignal.timeout(this.options.fetchTimeoutMs));
      if (!isRoutingSnapshot(candidate)) throw new Error("malformed routing snapshot");
      if (Object.keys(candidate.routes).length < this.options.minRegions) {
        throw new Error(`snapshot has only ${Object.keys(candidate.routes).length} regions`);
      }
      if (this.snapshot && candidate.version < this.snapshot.version) return; // never move backward
      this.snapshot = candidate;
      this.lastSuccessfulRefresh = Date.now();
      await this.saveToDisk(candidate);
    } catch (error) {
      console.warn("routing refresh failed; keeping last known good snapshot", error);
    }
  }

  private async loadFromDisk(): Promise<RoutingSnapshot | undefined> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.options.cachePath, "utf8"));
      return isRoutingSnapshot(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  }

  private async saveToDisk(snapshot: RoutingSnapshot): Promise<void> {
    const temporary = `${this.options.cachePath}.tmp`;
    await writeFile(temporary, JSON.stringify(snapshot));
    await rename(temporary, this.options.cachePath); // atomic replace
  }
}
```

The capacity half of the pattern is arithmetic, and it is worth encoding so that nobody "optimizes" the headroom away in a cost review.

```typescript
/** Instances needed per zone so that losing some zones still leaves enough for peak load. */
export function instancesPerZone(peakRps: number, rpsPerInstance: number, zones: number, zonesLost = 1): number {
  if (zones <= zonesLost) throw new Error("cannot survive losing every zone");
  const totalNeeded = Math.ceil(peakRps / rpsPerInstance);
  return Math.ceil(totalNeeded / (zones - zonesLost));
}

// 3,000 requests/s at peak, 100 per instance, 3 zones: 15 per zone (45 total, 150%).
const perZone = instancesPerZone(3_000, 100, 3);
```

Using the routing table in the fulfillment service looks like this. Note that the request handler has no `await` on anything owned by the control plane.

```typescript
interface Order { id: string; shippingRegion: string }
declare function reserveAt(warehouseId: string, order: Order): Promise<boolean>;
declare function recordMetric(name: string, value: number): void;

const routing = new StableRoutingTable({
  fetchSnapshot: async (signal) => (await fetch("https://config.internal/routing/v1/snapshot", { signal })).json(),
  cachePath: "/var/lib/fulfillment/routing.json",
  refreshIntervalMs: 30_000,
  fetchTimeoutMs: 5_000,
  minRegions: 20,
});

await routing.initialize();
const stop = new AbortController();
routing.startRefreshing(stop.signal);
setInterval(() => recordMetric("routing.staleness_ms", routing.stalenessMs), 10_000);
recordMetric("fulfillment.instances_per_zone_target", perZone);

export async function routeOrder(order: Order): Promise<string> {
  for (const warehouseId of routing.warehousesFor(order.shippingRegion)) {
    if (await reserveAt(warehouseId, order)) return warehouseId;
  }
  throw new Error(`no warehouse could take order ${order.id}`);
}
```

When the configuration service fails, `routing.staleness_ms` climbs and an alert fires, but orders keep routing with the last good rules. When a zone fails, the other two already carry the load. When an instance restarts during either outage, it reads its snapshot from disk and serves immediately.

## When to use

- Your service depends on a control plane, configuration service, or metadata store that is not in the request path's critical availability budget.
- You run across multiple fault domains (zones, regions, racks) and want to survive losing one without scrambling for capacity.
- Recovery today depends on autoscaling, a failover script, or an operator action that would happen exactly when everyone else is doing the same.
- Slightly stale configuration or metadata is acceptable for minutes or hours.
- The service is foundational, so its outage would cascade into many others.

## When to not use

- The data must be fresh to be correct: authorization revocations, account balances, inventory counts at the last unit. Serving stale data is a correctness bug; design for strong consistency and accept the availability cost.
- The dataset is too large or too sensitive to copy to every serving node. Consider [Cell-Based Architecture](../cell-based-architecture/) so that each cell holds a smaller slice.
- The cost of permanent headroom outweighs the cost of the outage it prevents, such as an internal tool used during business hours.
- The system is early and changing fast. Reach for simpler [Failover](../failover/) or [Graceful Degradation](../graceful-degradation/) first, and invest in static stability once the dependency graph settles.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No special failure mode: the recovery path is the everyday path, exercised constantly | Permanent headroom (often 50 percent or more) costs money every day |
| Survives control plane outages and correlated capacity shortages | Serves stale configuration or metadata during outages |
| Faster recovery, because nothing has to be provisioned or promoted | Local copies need validation, versioning, and safe persistence |
| Easier to reason about and to test than conditional fallback logic | Bad configuration also propagates and persists; you need a way to roll back |
| Limits blast radius when combined with cells and zones | Requires discipline to keep control plane calls out of request paths |

The central tension is between efficiency and predictability. Every technique in this pattern spends resources in advance (idle capacity, duplicated data, constant refresh traffic) to avoid making decisions during a failure. That is wasteful on a good day and exactly right on a bad one. The AWS Builders' Library argues that this is worth it because systems that change mode under stress tend to fail in that mode, and because the moments when you most need to act are the moments when acting is hardest.

## Implementation notes

- **Audit the request path.** List every remote call a request makes. Any call to a control plane, metadata service, or configuration store is a static stability bug until proven otherwise.
- **Validate before adopting.** A truncated or empty snapshot that replaces a good one is worse than no update. Check sizes, schemas, and versions, and never move backward.
- **Persist the last known good copy.** In-memory caches vanish on restart, which is exactly when you need them. Write atomically (temporary file, then rename).
- **Alert on staleness.** Serving stale data silently is how a two-hour control plane outage becomes a two-day configuration drift. Emit a staleness metric.
- **Do constant work where practical.** Fetching the whole snapshot on a fixed schedule, rather than reacting to change notifications, means the system behaves identically under normal and abnormal conditions. See Colm MacCárthaigh's Builders' Library article on constant work.
- **Test by removing dependencies.** In a [Game Day](../game-day/) or with [Chaos Engineering](../chaos-engineering/), block the configuration service and terminate a zone's instances, and confirm that error rates and latency do not change.
- **Start instances without the control plane.** Boot-time dependencies are a common gap: the service runs fine without its config service, but cannot start without it.

## Known uses

- Amazon EC2 separates its control plane (launching and modifying instances) from its data plane (running instances and networking), so running instances keep working when the control plane is impaired.
- The AWS Well-Architected Framework recommends pre-provisioning capacity across Availability Zones rather than relying on scaling during a zone failure.
- Kubernetes nodes keep running their existing pods when the API server is unavailable; the cluster cannot change, but it keeps serving.
- Envoy proxies keep their last received configuration when the management server (xDS control plane) is unreachable.
- DNS resolvers implementing RFC 8767 serve expired cached records when authoritative servers cannot be reached.

## Related patterns

- [Graceful Degradation](../graceful-degradation/): reduces functionality under failure; static stability aims for no change at all.
- [Fallback](../fallback/): switches to an alternative at failure time, the very mode change static stability avoids.
- [Failover](../failover/): moves to a standby when the primary fails; an active-active, pre-provisioned design makes failover a non-event.
- [Steady State](../steady-state/): keeps a system running indefinitely without intervention; complementary.
- [Cell-Based Architecture](../cell-based-architecture/): limits how much data and capacity each statically stable unit must hold.
- [Bulkhead](../bulkhead/): isolates resources so one failure cannot drain others.
- [Cache-Aside](../cache-aside/): an on-demand cache that still needs its source on a miss, unlike a complete local snapshot.
- [Externalized Configuration](../externalized-configuration/): where the configuration comes from; static stability decides how to survive its absence.

## References and further reading

- Becky Weiss and Mike Furr, "Static stability using Availability Zones", Amazon Builders' Library. <https://aws.amazon.com/builders-library/static-stability-using-availability-zones/>
- Amazon Web Services, "REL11-BP05 Use static stability to prevent bimodal behavior", AWS Well-Architected Framework, Reliability Pillar. <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_withstand_component_failures_static_stability.html>
- Amazon Web Services, "Static stability", *AWS Fault Isolation Boundaries* whitepaper. <https://docs.aws.amazon.com/whitepapers/latest/aws-fault-isolation-boundaries/static-stability.html>
- Jacob Gabrielson, "Avoiding fallback in distributed systems", Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Colm MacCárthaigh, "Reliability, constant work, and a good cup of coffee", Amazon Builders' Library. <https://aws.amazon.com/builders-library/reliability-and-constant-work/>
- D. Lawrence, W. Kumari, and P. Sood, "Serving Stale Data to Improve DNS Resiliency", RFC 8767, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8767>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
