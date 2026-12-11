---
title: Cell-Based Architecture
slug: cell-based-architecture
category: architecture
kind: pattern
summary: Run many complete, independent copies of a workload, called cells, each serving a fixed subset of customers behind a thin router, so that any failure or bad deployment affects only one cell.
aliases:
  - Cellular architecture
  - Cell architecture
tags:
  - resilience
  - blast-radius
  - scalability
  - multitenancy
related:
  - bulkhead
  - shuffle-sharding
  - deployment-stamps
  - static-stability
  - shared-nothing-architecture
  - multitenancy
  - noisy-neighbor
  - sharding
---

# Cell-Based Architecture

## Summary

A cell-based architecture splits a service into many identical, fully independent instances called cells. Each cell runs the whole stack (compute, storage, queues) and serves only the customers assigned to it, and a deliberately simple cell router sends each request to the right cell. A bug, an overload, a poison request, or a bad deployment can then take down at most one cell, so the blast radius is a fraction of your customers instead of all of them.

## Also known as

Cellular architecture, cell architecture. AWS uses "cell-based architecture" in its Well-Architected guidance. Microsoft's [Deployment Stamps](../deployment-stamps/) is a close relative with a different emphasis (see below). Do not confuse it with the WSO2 "cell-based reference architecture", which uses "cell" for a group of microservices behind one gateway.

## Intent

Contain the impact of any single failure to a bounded, predictable fraction of the workload, and scale by adding cells of a known, tested size rather than by growing one ever-larger deployment.

## Problem

Imagine a payments API serving 20,000 merchants from one regional deployment: one load balancer, one fleet of application servers, one database cluster, one queue. It is horizontally scaled and redundant across availability zones, so a dead server is a non-event. Then one merchant starts sending a malformed batch that triggers a pathological query. The database CPU pins, every merchant's latency spikes, and the whole region is down. The next month, a configuration change rolled out to the fleet has a typo, and again every merchant is affected at once.

Redundancy protected you from hardware failure, but not from the failures that actually dominate at scale: bad deployments, configuration mistakes, poison inputs, and one tenant's load harming everyone else. These are correlated failures. They hit every replica because every replica runs the same code, the same configuration, and shares the same data store. And the deployment keeps growing, so the next failure will be bigger than the last, and you are running at a scale you have never tested.

## Context and forces

- **Correlated failures dominate.** Code and configuration changes, not disk crashes, cause most large outages.
- **Shared components spread failures.** Any database, cache, or queue used by all customers is a path for one problem to reach everyone.
- **Scale beyond tested limits is risky.** Systems behave differently at sizes nobody has load-tested.
- **Customers have very different sizes.** A few heavy tenants can dominate a shared deployment (the [Noisy Neighbor](../noisy-neighbor/) problem).
- **Some data and functions are global.** Account lookup, billing, and authentication may not partition cleanly.
- **Each extra copy costs money and operational effort.** Many small cells waste capacity; a few big ones offer little isolation.

## Solution

Partition the workload by a partition key, typically the customer, tenant, or account ID, and assign every key to exactly one cell. Each cell is a complete, self-sufficient deployment of the service with its own data stores. Cells share nothing at runtime and do not call each other. Put a cell router in front that looks up the cell for each request and forwards it, and nothing more.

The participants are:

- **Cell**: a complete, independent instance of the workload with a fixed maximum size. Cells are identical in code and configuration (apart from their identity) and are deployed one at a time.
- **Partition key**: the dimension used to split work, chosen so that almost every request touches exactly one key.
- **Cell router**: the thinnest possible layer that maps a partition key to a cell and forwards the request. It holds no business logic, because it is the one shared component left and its failure would affect every cell.
- **Control plane**: decides cell placement for new keys, creates and retires cells, migrates keys between cells, and publishes the mapping the router reads. It is off the request path.
- **Cell mapping**: the table from partition key to cell, cached by the router so that requests keep flowing even if the control plane is down.

Deploy changes cell by cell, starting with a low-traffic canary cell, and wait between waves. A bad change then hurts one cell and gets rolled back before it reaches the others. Grow by adding cells, never by making one cell bigger than the size you have tested.

## Structure

```mermaid
flowchart TB
    C[Clients] --> RT[Cell router<br/>key to cell lookup]
    CP[Control plane<br/>placement, migration] -. publishes mapping .-> RT
    RT --> C1
    RT --> C2
    RT --> C3
    subgraph C1[Cell 1: merchants A]
      A1[API] --> Q1[Queue] --> W1[Workers]
      A1 --> D1[(Database)]
      W1 --> D1
    end
    subgraph C2[Cell 2: merchants B]
      A2[API] --> Q2[Queue] --> W2[Workers]
      A2 --> D2[(Database)]
      W2 --> D2
    end
    subgraph C3[Cell 3: merchants C]
      A3[API] --> Q3[Queue] --> W3[Workers]
      A3 --> D3[(Database)]
      W3 --> D3
    end
```

A request arrives at the router, which looks up the merchant's cell in its cached mapping and forwards the request. Inside the cell, everything the request touches belongs to that cell. The control plane updates the mapping when it places new merchants or moves existing ones, but the router keeps working from its last known mapping if the control plane is unavailable. If cell 2 fails, merchants in cells 1 and 3 never notice.

## Example

This TypeScript cell router runs at the edge of a payments API. It keeps a local copy of the cell mapping, refreshes it in the background, and keeps serving from the last good copy when refresh fails (a form of [Static Stability](../static-stability/)). It also handles one piece of control-plane coordination: merchants being migrated between cells are briefly paused for writes.

```typescript
interface Cell {
  id: string;
  baseUrl: string;
}

type Placement =
  | { state: "active"; cellId: string }
  | { state: "migrating"; fromCellId: string; toCellId: string };

interface CellMapping {
  version: number;
  cells: Record<string, Cell>;
  merchants: Record<string, Placement>;
}

export class UnknownMerchantError extends Error {}
export class MerchantMigratingError extends Error {}

export class CellRouter {
  private mapping: CellMapping | undefined;

  constructor(
    private readonly loadMapping: () => Promise<CellMapping>,
    private readonly onRefreshError: (error: unknown) => void = console.error,
  ) {}

  async start(refreshMs = 15_000): Promise<void> {
    this.mapping = await this.loadMapping(); // must succeed once at boot
    setInterval(() => void this.refresh(), refreshMs).unref?.();
  }

  private async refresh(): Promise<void> {
    try {
      const next = await this.loadMapping();
      if (!this.mapping || next.version > this.mapping.version) this.mapping = next;
    } catch (error) {
      this.onRefreshError(error); // keep routing with the last known mapping
    }
  }

  resolve(merchantId: string, isWrite: boolean): Cell {
    const mapping = this.mapping;
    if (!mapping) throw new Error("router not started");
    const placement = mapping.merchants[merchantId];
    if (!placement) throw new UnknownMerchantError(merchantId);

    if (placement.state === "migrating") {
      if (isWrite) throw new MerchantMigratingError(merchantId);
      return mapping.cells[placement.fromCellId]!; // reads stay on the source until cut-over
    }
    return mapping.cells[placement.cellId]!;
  }

  async forward(request: Request): Promise<Response> {
    const merchantId = request.headers.get("x-merchant-id");
    if (!merchantId) return new Response("missing x-merchant-id", { status: 400 });

    const isWrite = !["GET", "HEAD", "OPTIONS"].includes(request.method);
    try {
      const cell = this.resolve(merchantId, isWrite);
      const url = new URL(request.url);
      const target = new URL(url.pathname + url.search, cell.baseUrl);
      const init: RequestInit & { duplex?: "half" } = {
        method: request.method,
        headers: request.headers,
        body: isWrite ? request.body : undefined,
        duplex: isWrite ? "half" : undefined,
        signal: AbortSignal.timeout(5_000),
      };
      const response = await fetch(target, init);
      const headers = new Headers(response.headers);
      headers.set("x-served-by-cell", cell.id);
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      if (error instanceof UnknownMerchantError) return new Response("unknown merchant", { status: 404 });
      if (error instanceof MerchantMigratingError) {
        return new Response("temporarily unavailable", { status: 503, headers: { "retry-after": "5" } });
      }
      throw error;
    }
  }
}
```

Wiring it up is short, which is the point: the router has no business logic and almost no dependencies.

```typescript
const router = new CellRouter(async () => {
  // In production: a versioned object in highly available storage, written by the control plane.
  const res = await fetch("https://control-plane.internal/cell-mapping.json", { signal: AbortSignal.timeout(2_000) });
  if (!res.ok) throw new Error("mapping fetch failed: " + res.status);
  return (await res.json()) as CellMapping;
});

await router.start();

export default { fetch: (request: Request) => router.forward(request) };
```

Two decisions matter more than the code. The mapping is static data the router caches, so a control-plane outage stops new placements and migrations but not traffic. And the router refuses writes for a merchant mid-migration rather than risk writing to two cells, trading a few seconds of unavailability for one merchant against correctness.

## When to use

- You run a multi-tenant service where an outage affecting all customers at once is unacceptable, and partial outages are survivable.
- Requests partition cleanly by customer, tenant, account, or a similar key, and cross-key operations are rare.
- You have outgrown the scale you can confidently test, and want to grow by adding units of a known size.
- Bad deployments and poison requests have caused full-fleet incidents in the past.
- A few large tenants threaten the experience of everyone else, and you want to isolate them in their own cells.

## When to not use

- The workload is small enough that a single, well-redundant deployment covers it with headroom. Cells multiply operational cost.
- There is no good partition key, or most requests must touch data from many keys (social graphs, global search, marketplaces matching any buyer with any seller).
- Your deployment automation cannot yet roll out to many identical stacks safely. Cells without automation become snowflakes.
- You need fine-grained, in-process isolation between components of one service. A [Bulkhead](../bulkhead/) is cheaper.
- The team is small and the main risk is shipping, not blast radius.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Failures and bad deployments affect one cell, a known fraction of customers | Many copies of every component raise cost and operational load |
| Scale by adding tested cells instead of growing one unknown-size system | Cross-cell features (global search, reporting, account moves) are hard |
| Natural canary units for safe, wave-based deployments | Cell router and mapping are critical shared components that must be kept tiny |
| Heavy tenants can be isolated in dedicated cells | Cell migration is complex and must be practiced |
| Each cell is small enough to reason about and test at full size | Capacity is fragmented; spare room in one cell cannot help another |

The central tension is between isolation and efficiency. Smaller cells mean a smaller blast radius and easier testing, but more copies, more fragmentation, and more cost. Larger cells use capacity better but bring back the risks you were trying to escape. Pick a maximum cell size from load tests, choose the number of cells so that one cell failing is a tolerable incident, and resist the temptation to add shared services "just for convenience", because each one quietly reconnects the cells.

## Implementation notes

- **Keep the router dumb.** It should do lookup and forwarding only. No authentication service calls, no aggregation, no feature logic. AWS guidance stresses keeping this layer as thin as possible.
- **Make the mapping statically stable.** Cache it in the router, version it, and never let a control-plane outage block the data plane.
- **Decide what is global.** Some functions (sign-up, account lookup by email) need a global index to find the cell. Keep that index small, read-mostly, and replicated.
- **Practice migration.** Moving a tenant between cells involves copying data, catching up on changes, a short write freeze, and a mapping flip. Automate it and run it routinely, not only in emergencies.
- **Deploy in waves.** One canary cell, then a small percentage, then the rest, with automated rollback on alarm.
- **Combine with Shuffle Sharding where appropriate.** [Shuffle Sharding](../shuffle-sharding/) assigns each customer to a random combination of workers so that two customers rarely share the same set, which reduces correlated impact further within or across cells.
- **Monitor per cell.** Dashboards and alarms per cell make it obvious when one cell is unhealthy rather than averaging the problem away.

## Known uses

- AWS uses cell-based designs in many of its services and documents the approach in its Well-Architected whitepaper; Physalia, the configuration store behind Amazon EBS, takes cell isolation to an extreme with millions of tiny cells.
- Slack migrated its most critical user-facing services to a cellular architecture aligned with availability zones, as described on its engineering blog in 2023.
- Salesforce partitions customer orgs into "pods" that each run a full stack, a widely cited cell-like design.
- Microsoft's Azure Architecture Center documents the closely related Deployment Stamps pattern.

## Related patterns

- [Deployment Stamps](../deployment-stamps/): very close; stamps emphasize repeatable scale units and tenant placement, cells emphasize blast-radius containment and a minimal router.
- [Bulkhead](../bulkhead/): the same isolation idea inside one process or service; cells apply it to entire stacks.
- [Shuffle Sharding](../shuffle-sharding/): reduces how often two customers share fate; often used together with cells.
- [Static Stability](../static-stability/): the property the router needs to keep working when the control plane fails.
- [Shared-Nothing Architecture](../shared-nothing-architecture/): cells are shared-nothing at the level of whole deployments.
- [Sharding](../sharding/): partitions data; cells partition everything, data and compute together.
- [Multitenancy](../multitenancy/): cells are one way to arrange tenants on shared infrastructure.
- [Noisy Neighbor](../noisy-neighbor/): the anti-pattern cells contain.

## References and further reading

- Amazon Web Services, "Reducing the Scope of Impact with Cell-Based Architecture", AWS Well-Architected whitepaper, 2023. <https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html>
- Marc Brooker, Tao Chen, and Fan Ping, "Millions of Tiny Databases", 17th USENIX Symposium on Networked Systems Design and Implementation (NSDI), 2020. <https://www.usenix.org/conference/nsdi20/presentation/brooker>
- Peter Vosshall, "How AWS Minimizes the Blast Radius of Failures" (ARC338), AWS re:Invent, 2018.
- Colm MacCárthaigh, "Workload isolation using shuffle-sharding", Amazon Builders' Library. <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Amazon Web Services, "Static stability using Availability Zones", Amazon Builders' Library. <https://aws.amazon.com/builders-library/static-stability-using-availability-zones/>
- Microsoft, "Deployment Stamps pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp>
- Slack Engineering, "Slack's Migration to a Cellular Architecture", Slack Engineering blog, 2023. <https://slack.engineering/slacks-migration-to-a-cellular-architecture/>
