---
title: Deployment Stamps
slug: deployment-stamps
category: cloud
kind: pattern
summary: Deploy many independent, identical copies of your whole application stack, each serving a subset of tenants or traffic, and route each request to its stamp.
aliases:
  - Deployment stamp
  - Scale unit
  - Service unit
tags:
  - scalability
  - multitenancy
  - fault-isolation
  - deployment
related:
  - cell-based-architecture
  - geode
  - sharding
  - multitenancy
  - bulkhead
  - infrastructure-as-code
  - canary-release
  - gateway-routing
---

# Deployment Stamps

## Summary

A deployment stamp is a complete, self-contained copy of your application: compute, data stores, queues, and caches, deployed from the same template. Instead of growing one enormous deployment, you add more stamps, assign each tenant (or each slice of traffic) to one of them, and put a thin routing layer in front that sends each request to the right stamp. Stamps are the unit of scale, the unit of deployment, and the boundary of most failures.

## Also known as

Deployment stamp, scale unit, service unit. Some vendors call their stamps "cells". The related but more isolation-focused style is described separately as [Cell-Based Architecture](../cell-based-architecture/).

## Intent

Scale a multi-tenant system past the limits of a single deployment, contain failures and bad releases to a fraction of customers, and meet data-residency or dedicated-capacity requirements, by repeating a known-good unit of infrastructure instead of stretching one.

## Problem

A software-as-a-service company sells a scheduling product to clinics. It started with one deployment in one region: a web tier, an API tier, a relational database, a cache, and a queue. Five years and four thousand clinics later, several things hurt at once.

The database is the largest instance size the provider sells, and month-end reporting still saturates it. Some cloud services the system depends on have per-account or per-resource limits (connections, throughput units, storage accounts) that the team keeps bumping into. A hospital group in Germany requires that its data stay in the European Union; a Canadian province requires the same for Canada. A large customer wants dedicated capacity in its contract. And last spring, a migration script with a bug locked a core table for forty minutes, taking every clinic offline at once.

Making the single deployment bigger has stopped being an option, and making it more resilient does not solve residency or dedicated capacity. The team needs a way to have more than one of everything without designing a different system for each case.

## Context and forces

- **Hard scale limits.** Every database, account, and managed service has ceilings that vertical scaling cannot pass.
- **Blast radius.** In a single deployment, one bad release, one poison tenant, or one exhausted resource affects everyone.
- **Data residency and compliance.** Some tenants' data must stay in a specific geography or on dedicated infrastructure.
- **Noisy tenants.** A few large customers can degrade service for many small ones.
- **Operational repeatability.** Each copy must be identical, or the team ends up running many snowflakes.
- **Cross-tenant features.** Anything that spans tenants (global search, analytics, billing) becomes harder once tenants live in different places.
- **Cost of the minimum unit.** Each stamp carries fixed costs, so very small stamps waste money.

## Solution

Define the full stack as a template, typically with [Infrastructure as Code](../infrastructure-as-code/), and deploy it repeatedly. Each deployment is a stamp with a known capacity, for example "up to 500 clinics or 2,000 requests per second". Keep a **tenant catalog** that records which stamp hosts which tenant. Put a **global routing layer** in front that looks up the tenant for each request and forwards it to that stamp. When stamps approach capacity, deploy a new one and place new tenants there. For residency, deploy stamps in the required regions; for dedicated capacity, give one tenant its own stamp.

The participants are:

- **Stamp**: one full copy of the application and its data stores, in one region, sized for a defined capacity. Stamps do not call each other on the request path.
- **Stamp template**: the infrastructure and application definition that every stamp is created from. All stamps run the same version, or are at most one release apart during a rollout.
- **Tenant catalog**: a small, highly available store that maps tenant identifiers to stamps, plus each stamp's region, capacity, and status.
- **Global router**: an edge component (a global load balancer, an API gateway, or DNS) that resolves the tenant and forwards to the stamp. See [Gateway Routing](../gateway-routing/).
- **Control plane**: the processes that create stamps, assign tenants, move tenants between stamps, and roll out releases stamp by stamp.

Compare this with neighbors in the catalog. [Sharding](../sharding/) partitions only the data; the compute is shared. A stamp partitions everything. A [Geode](../geode/) deploys full copies too, but each geode can serve any user against globally replicated data, whereas a tenant lives in exactly one stamp. [Cell-Based Architecture](../cell-based-architecture/) uses the same structure with a stronger emphasis on fault isolation and a deliberately minimal router; in practice, a well-built stamp design is a cell design.

## Structure

```mermaid
flowchart TB
    U["Clients"] --> R["Global router"]
    R --> CAT[("Tenant catalog")]
    R --> S1
    R --> S2
    R --> S3
    subgraph S1["Stamp 1 (US East)"]
        A1["API"] --> D1[("Database")]
        A1 --> Q1["Queue"]
    end
    subgraph S2["Stamp 2 (US East)"]
        A2["API"] --> D2[("Database")]
        A2 --> Q2["Queue"]
    end
    subgraph S3["Stamp 3 (EU West, residency)"]
        A3["API"] --> D3[("Database")]
        A3 --> Q3["Queue"]
    end
    CP["Control plane"] -.->|deploy, assign, migrate| S1
    CP -.-> S2
    CP -.-> S3
    CP -.-> CAT
```

A request reaches the global router, which identifies the tenant (from the host name, a token claim, or a path segment), looks up its stamp in the catalog (usually through a cache), and forwards it. Inside the stamp, everything is local: the API, database, and queue belong to that stamp alone. The control plane sits outside the request path. If Stamp 2 fails, tenants on Stamps 1 and 3 do not notice.

## Example

The application side has three jobs: placing new tenants, routing requests, and rolling releases through stamps in waves. Infrastructure creation itself would live in templates (Bicep, Terraform, CloudFormation, or similar) that the control plane invokes.

```typescript
type Region = "us-east" | "eu-west" | "ca-central";

interface Stamp {
  id: string;
  region: Region;
  baseUrl: string;
  capacityTenants: number;
  assignedTenants: number;
  status: "provisioning" | "active" | "draining" | "unhealthy";
  dedicatedTo?: string; // tenant id for dedicated stamps
  version: string;
}

interface TenantPlacement {
  tenantId: string;
  stampId: string;
}

interface TenantCatalog {
  stamps(): Promise<Stamp[]>;
  placementOf(tenantId: string): Promise<TenantPlacement | undefined>;
  assign(tenantId: string, stampId: string): Promise<void>; // must be atomic with the capacity count
}

class NoCapacityError extends Error {
  constructor(region: Region) {
    super(`No active stamp with capacity in ${region}; provision a new stamp`);
    this.name = "NoCapacityError";
  }
}

class StampPlacementService {
  constructor(private readonly catalog: TenantCatalog, private readonly targetFill = 0.8) {}

  async placeTenant(tenantId: string, residency: Region, dedicated = false): Promise<Stamp> {
    const existing = await this.catalog.placementOf(tenantId);
    if (existing) return this.stampById(existing.stampId);

    const stamps = await this.catalog.stamps();
    const candidates = stamps
      .filter((s) => s.status === "active" && s.region === residency)
      .filter((s) => (dedicated ? s.dedicatedTo === tenantId : s.dedicatedTo === undefined))
      .filter((s) => s.assignedTenants < s.capacityTenants * this.targetFill)
      // Fill the emptiest stamp first to spread risk and load.
      .sort((a, b) => a.assignedTenants / a.capacityTenants - b.assignedTenants / b.capacityTenants);

    const chosen = candidates[0];
    if (!chosen) throw new NoCapacityError(residency);
    await this.catalog.assign(tenantId, chosen.id);
    return chosen;
  }

  private async stampById(id: string): Promise<Stamp> {
    const stamp = (await this.catalog.stamps()).find((s) => s.id === id);
    if (!stamp) throw new Error(`Unknown stamp ${id}`);
    return stamp;
  }
}
```

The router resolves the tenant once per request and caches placements, because the catalog must not become a bottleneck or a single point of failure.

```typescript
class StampRouter {
  private readonly cache = new Map<string, { stamp: Stamp; expiresAt: number }>();

  constructor(private readonly catalog: TenantCatalog, private readonly ttlMs = 60_000) {}

  async resolve(tenantId: string): Promise<Stamp> {
    const hit = this.cache.get(tenantId);
    if (hit && hit.expiresAt > Date.now()) return hit.stamp;

    const placement = await this.catalog.placementOf(tenantId);
    if (!placement) throw new Error(`Tenant ${tenantId} is not provisioned`);
    const stamp = (await this.catalog.stamps()).find((s) => s.id === placement.stampId);
    if (!stamp) throw new Error(`Tenant ${tenantId} points at missing stamp ${placement.stampId}`);

    this.cache.set(tenantId, { stamp, expiresAt: Date.now() + this.ttlMs });
    return stamp;
  }

  async forward(request: Request): Promise<Response> {
    const tenantId = new URL(request.url).hostname.split(".")[0]; // acme.clinicbook.example
    const stamp = await this.resolve(tenantId);
    if (stamp.status === "unhealthy") {
      return new Response("Service temporarily unavailable", { status: 503, headers: { "retry-after": "30" } });
    }
    const target = new URL(new URL(request.url).pathname + new URL(request.url).search, stamp.baseUrl);
    return fetch(target, {
      method: request.method,
      headers: request.headers,
      body: request.body,
      // Required by Node's fetch when streaming a request body.
      duplex: "half",
    } as RequestInit);
  }
}
```

Releases go out stamp by stamp. A canary stamp gets the new version first, then progressively larger waves, with a health gate between waves.

```typescript
async function rollOut(
  version: string,
  stamps: Stamp[],
  deploy: (stamp: Stamp, version: string) => Promise<void>,
  healthy: (stamp: Stamp) => Promise<boolean>,
): Promise<void> {
  const ordered = [...stamps].sort((a, b) => a.assignedTenants - b.assignedTenants); // smallest first
  const waves = [ordered.slice(0, 1), ordered.slice(1, 3), ordered.slice(3)];

  for (const [index, wave] of waves.entries()) {
    if (wave.length === 0) continue;
    await Promise.all(wave.map((s) => deploy(s, version)));
    await new Promise((r) => setTimeout(r, 15 * 60_000)); // bake time
    const results = await Promise.all(wave.map(healthy));
    if (results.includes(false)) {
      throw new Error(`Wave ${index + 1} unhealthy on ${version}; halting rollout`);
    }
  }
}
```

A bad migration like the one in the problem statement now stops at the first, smallest stamp, affecting perhaps a few dozen clinics instead of four thousand.

## When to use

- You have hit, or will soon hit, the scale limits of a single deployment or of the managed services it depends on.
- You serve many tenants and want to limit the blast radius of failures, noisy tenants, and bad releases.
- Some tenants need data residency in particular regions or dedicated infrastructure by contract.
- Tenant workloads are mostly independent, so few requests need data from more than one tenant.
- You can define the full stack as code and deploy it repeatably.
- You want progressive, stamp-by-stamp rollouts as a release safety mechanism.

## When to not use

- One deployment comfortably handles your load and is likely to for years. Stamps multiply fixed cost and operational work.
- Users routinely need data across tenants in real time, such as a social network where any user can interact with any other. Consider a [Geode](../geode/) or data-level [Sharding](../sharding/) instead.
- Your infrastructure is still hand-built. Stamps without automation become drifting snowflakes.
- The only problem is a database that is too large. Partition the data first; a full stamp may be more than you need.
- You cannot afford the minimum size of a stamp, for example because each needs a costly dedicated database cluster and you have few tenants.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Near-linear scale by adding stamps | Fixed cost per stamp; small stamps are inefficient |
| Failures and bad releases are contained to one stamp | Cross-tenant queries, reporting, and search need separate pipelines |
| Natural fit for data residency and dedicated tenants | Tenant catalog and router are critical global components |
| Safe, progressive rollouts by stamp | Moving a tenant between stamps is a hard data-migration problem |
| Noisy tenants affect only their stamp neighbors | More deployments to monitor, patch, and keep in version step |
| Each stamp stays within tested, known limits | Capacity planning per stamp and rebalancing take ongoing effort |

The central tension is between isolation and global coherence. Every property that makes stamps attractive (independence, containment, locality) makes anything that spans tenants harder: global admin views, cross-tenant analytics, user accounts that belong to several tenants, and tenant moves. Decide early which features are truly global, build them as separate, asynchronous services fed from all stamps, and keep the request path strictly inside one stamp.

## Implementation notes

- **Keep the router thin and static.** The global router should only look up and forward. Cache placements and design it to keep working from its cache if the catalog is unavailable, in the spirit of [Static Stability](../static-stability/).
- **Size stamps by tested limits.** Load-test a stamp to find its real ceiling, then set its capacity well below that. Stop placing tenants at a target fill, such as 80 percent.
- **Plan tenant moves from day one.** Large tenants grow. Build a migration path (copy data, dual-write or freeze, switch the catalog entry, drain) before you need it.
- **Version skew is normal.** During a rollout, stamps run different versions. Shared contracts (catalog schema, router protocol, events sent to global services) must work across adjacent versions.
- **Tag all telemetry with the stamp id.** Dashboards and alerts should show per-stamp health so that one bad stamp is visible and not averaged away.
- **Use stamps as rollout rings.** Combine with [Canary Release](../canary-release/) by deploying to an internal or low-risk stamp first.
- **Do not let stamps call each other synchronously.** Any cross-stamp call on the request path reintroduces the shared fate you were trying to remove.

## Known uses

- Microsoft documents the Deployment Stamps pattern in the Azure Architecture Center, and its multitenancy guidance uses stamps as a primary scaling approach for SaaS products.
- Microsoft's Azure Mission-Critical guidance uses regional, independently deployable "stamps" as its core resilience building block.
- Slack described migrating its most critical user-facing services to a cellular architecture, organized around availability zones, to limit the impact of zonal failures.
- AWS documents cell-based architecture as a way to reduce the scope of impact, with guidance on cell sizing, routing, and migration.

## Related patterns

- [Cell-Based Architecture](../cell-based-architecture/): the same structure framed around fault isolation; stamps and cells are close cousins.
- [Geode](../geode/): full copies of the stack that can each serve any user, rather than owning a fixed tenant set.
- [Sharding](../sharding/): partitions data only; stamps partition the whole stack.
- [Multitenancy](../multitenancy/): stamps are one way to host many tenants, between "everything shared" and "one deployment per tenant".
- [Bulkhead](../bulkhead/): the general idea of separate compartments, applied here at the level of whole deployments.
- [Infrastructure as Code](../infrastructure-as-code/): what makes identical, repeatable stamps feasible.
- [Canary Release](../canary-release/): stamps make natural canary rings.
- [Gateway Routing](../gateway-routing/): the routing layer in front of the stamps.
- [Shuffle Sharding](../shuffle-sharding/): a refinement that assigns each tenant a combination of resources to shrink shared fate further.

## References and further reading

- Microsoft, "Deployment Stamps pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp>
- Microsoft, "Architectural approaches for a multitenant solution", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/overview>
- Microsoft, "Application design of mission-critical workloads on Azure", Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/mission-critical/mission-critical-application-design>
- Microsoft, "Geode pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes>
- AWS, "Reducing the Scope of Impact with Cell-Based Architecture", AWS Well-Architected whitepaper. <https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html>
- Slack Engineering, "Slack's Migration to a Cellular Architecture". <https://slack.engineering/slacks-migration-to-a-cellular-architecture/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. Background on bulkheads and limiting shared fate. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Kief Morris, *Infrastructure as Code*, 2nd edition, O'Reilly, 2020.
