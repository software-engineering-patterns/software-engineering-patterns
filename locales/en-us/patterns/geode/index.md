---
title: Geode
slug: geode
category: cloud
kind: pattern
summary: Deploy complete copies of your backend in several geographic regions, each able to serve any user and any request against globally replicated data, and route users to the nearest healthy one.
aliases:
  - Geodes
  - Geographical node
  - Active-active multi-region
tags:
  - cloud
  - availability
  - latency
  - multi-region
related:
  - deployment-stamps
  - multi-leader-replication
  - conflict-free-replicated-data-type
  - failover
  - static-stability
  - gateway-routing
  - health-endpoint-monitoring
  - sharding
---

# Geode

## Summary

The Geode pattern deploys a set of geographical nodes (geodes), each a full copy of your application's compute, in several regions around the world. Any geode can serve any request from any user, because the data behind them is replicated across all regions. A global router sends each user to the closest healthy geode, so users get low latency in normal times and keep working when a whole region fails.

## Also known as

Geodes (the plural name Microsoft uses for the pattern), geographical node, active-active multi-region deployment.

## Intent

Lower latency for a globally distributed user base and survive regional outages by running interchangeable, active backends in many regions over a globally replicated data store, instead of a single primary region with passive standbys.

## Problem

Consider a loyalty program for an airline. Members earn points when they fly and redeem them for upgrades, at airport kiosks and in a mobile app, in Sydney, São Paulo, Frankfurt, and Chicago. The backend runs in one region in the eastern United States, with a warm standby in the western United States.

Members in Sydney wait 250 milliseconds or more for every request before any work happens, and a points balance check that makes three sequential calls takes over a second. Kiosk vendors complain. Then the primary region has a networking incident. Failing over to the standby takes forty minutes of runbook steps, DNS changes, and database promotion, during which no one anywhere can redeem points. The standby region, which you pay for every month, sat idle until that moment and turned out to have a stale configuration.

Adding a read replica in Asia helps reads but not writes, and every redemption is a write. What you want is for Sydney users to be served from Sydney, for writes to be accepted there too, and for a regional outage to be a non-event because other regions are already serving traffic.

## Context and forces

- **Users are everywhere.** The speed of light puts a floor of tens to hundreds of milliseconds on cross-continent round trips.
- **Regions fail.** Cloud providers publish regional outages; a single-region design inherits all of them.
- **Passive standbys rot.** Capacity that serves no traffic is expensive and tends to be broken when you finally need it.
- **Writes everywhere means conflicts.** If two regions accept writes to the same record concurrently, someone must decide what the result is.
- **Consistency costs latency.** Strong, globally consistent writes need cross-region coordination, which reintroduces the latency you were trying to remove (the trade-off formalized by the [CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem) and its latency-focused extension, PACELC).
- **Cost multiplies.** Every geode runs a full stack, and replication traffic between regions is billed.

## Solution

Build each geode as a complete, stateless deployment of your compute tier: the same code, the same configuration, the same APIs. Put the data in a store that replicates across all geode regions and accepts reads, and ideally writes, in each one. Put a global router in front.

The participants are:

- **Geode**: one regional deployment of the full backend. It is self-sufficient for serving requests and does not depend on any other region being up.
- **Globally replicated data store**: a multi-region database with local reads and local or multi-region writes, plus a conflict-resolution policy. Managed examples include Azure Cosmos DB with multi-region writes, Amazon DynamoDB global tables, and Apache Cassandra with multiple data centers.
- **Global router**: DNS-based latency routing, an [anycast](https://en.wikipedia.org/wiki/Anycast) front door, or a global load balancer that sends each user to the nearest healthy geode and stops sending traffic to an unhealthy one.
- **Health signal**: each geode exposes a health endpoint the router uses to make that call.

Two design choices dominate. First, decide which operations can tolerate [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) and design them to converge, for example with append-only records or [Conflict-Free Replicated Data Types](../conflict-free-replicated-data-type/). Second, for the few operations that cannot tolerate concurrent writes in different regions, pin them to a single home region per entity, or use a store that offers strongly consistent writes for that subset.

Geode differs from [Deployment Stamps](../deployment-stamps/), which also runs many copies of the stack. A stamp serves a fixed subset of tenants with its own data, so users must go to *their* stamp. A geode serves *anyone*, because every geode sees the same data. Stamps scale out tenants; geodes scale out geography.

## Structure

```mermaid
flowchart TB
    U1[Users in Asia-Pacific] --> R{Global router<br/>latency + health}
    U2[Users in Europe] --> R
    U3[Users in the Americas] --> R
    R --> G1[Geode: Australia East]
    R --> G2[Geode: West Europe]
    R --> G3[Geode: East US]
    G1 --> D1[(Data replica)]
    G2 --> D2[(Data replica)]
    G3 --> D3[(Data replica)]
    D1 <-.->|multi-region replication| D2
    D2 <-.-> D3
    D3 <-.-> D1
```

Each user reaches the geode with the lowest latency. That geode reads and writes its local replica, and the store propagates changes to other regions in the background. If West Europe goes down, the router sees its health checks fail and sends European users to the next-closest geode, which already has (nearly) all of the data and is already running hot.

## Example

The loyalty service below runs unchanged in every geode. Earning points appends an immutable ledger entry with a globally unique ID, so concurrent writes in different regions merge without conflict. Redemption is the dangerous case (two kiosks on two continents could spend the same points), so it is routed to the member's home region, which serializes redemptions for that member.

```typescript
interface LedgerEntry {
  id: string;            // globally unique; replication is idempotent on this key
  memberId: string;
  points: number;        // positive for earn, negative for redeem
  reason: string;
  region: string;        // geode that accepted the write
  createdAt: string;
}

interface Member { id: string; homeRegion: string; tier: "blue" | "silver" | "gold" }

// Implemented on a multi-region store; reads and writes hit the local replica.
interface RegionalStore {
  appendEntry(entry: LedgerEntry): Promise<void>;
  entriesFor(memberId: string): Promise<LedgerEntry[]>;
  member(memberId: string): Promise<Member | null>;
  replicationLagMs(): Promise<number>;
}

export class RedirectToHomeRegion extends Error {
  constructor(public readonly region: string) {
    super(`redemptions for this member are handled in ${region}`);
  }
}

export class InsufficientPoints extends Error {}

export class LoyaltyGeode {
  constructor(private readonly region: string, private readonly store: RegionalStore) {}

  async balance(memberId: string): Promise<number> {
    const entries = await this.store.entriesFor(memberId);
    return entries.reduce((sum, e) => sum + e.points, 0);
  }

  // Safe in any geode: appends commute, and duplicates collapse on id.
  async earn(memberId: string, flightNumber: string, points: number, idempotencyKey: string): Promise<LedgerEntry> {
    const entry: LedgerEntry = {
      id: `earn:${idempotencyKey}`,
      memberId,
      points,
      reason: `flight ${flightNumber}`,
      region: this.region,
      createdAt: new Date().toISOString(),
    };
    await this.store.appendEntry(entry);
    return entry;
  }

  // Not safe everywhere: concurrent redemptions in two regions could overspend.
  async redeem(memberId: string, points: number, idempotencyKey: string): Promise<LedgerEntry> {
    const member = await this.store.member(memberId);
    if (!member) throw new Error("unknown member");
    if (member.homeRegion !== this.region) throw new RedirectToHomeRegion(member.homeRegion);

    const available = await this.balance(memberId);
    if (available < points) throw new InsufficientPoints(`balance ${available} < ${points}`);

    const entry: LedgerEntry = {
      id: `redeem:${idempotencyKey}`,
      memberId,
      points: -points,
      reason: "upgrade",
      region: this.region,
      createdAt: new Date().toISOString(),
    };
    await this.store.appendEntry(entry);
    return entry;
  }

  // The global router probes this; a geode that cannot reach its own replica must say so.
  async health(): Promise<{ status: "healthy" | "degraded" | "unhealthy"; region: string; lagMs: number }> {
    try {
      const lagMs = await this.store.replicationLagMs();
      return { status: lagMs < 5_000 ? "healthy" : "degraded", region: this.region, lagMs };
    } catch {
      return { status: "unhealthy", region: this.region, lagMs: Number.POSITIVE_INFINITY };
    }
  }
}
```

The HTTP layer translates the redirect into something clients and the router understand:

```typescript
declare const geode: LoyaltyGeode;
declare const regionEndpoints: Record<string, string>; // for example { "westeurope": "https://weu.loyalty.example.com" }

export async function handleRedeem(request: Request, memberId: string): Promise<Response> {
  const { points } = (await request.json()) as { points: number };
  const key = request.headers.get("idempotency-key");
  if (!key || !Number.isInteger(points) || points <= 0) return new Response("bad request", { status: 400 });

  try {
    const entry = await geode.redeem(memberId, points, key);
    return Response.json(entry, { status: 201 });
  } catch (error) {
    if (error instanceof RedirectToHomeRegion) {
      const target = regionEndpoints[error.region];
      // 307 preserves method and body, so the client can replay the same POST.
      if (target) return new Response(null, { status: 307, headers: { location: target + new URL(request.url).pathname } });
      return new Response("home region unavailable", { status: 503, headers: { "retry-after": "30" } });
    }
    if (error instanceof InsufficientPoints) return new Response(error.message, { status: 409 });
    throw error;
  }
}
```

The balance a member sees in a non-home geode may be a few seconds behind, which is fine for display. The redemption, which must not overspend, runs only where the member's writes are serialized. If the home region is down, redemptions for those members pause (or fail over to a new home with a deliberate, audited step) while every other operation continues in the nearest geode. That split, where most operations run anywhere and a few run in one place, is typical of real geode designs.

## When to use

- Your users are spread across continents and latency to a single region hurts the experience.
- You need to keep serving through the loss of an entire cloud region, with recovery measured in seconds rather than a manual failover.
- Most of your operations are reads, or are writes that can be designed to merge (appends, counters, sets, last-writer-wins fields where that is acceptable).
- You already rely on, or can adopt, a managed database with multi-region replication and a documented conflict-resolution model.
- Your compute tier is stateless and identical across regions, so deploying it many times is cheap to automate.

## When to not use

- Your users are concentrated in one geography; a single region with availability zones gives most of the resilience at a fraction of the cost.
- Your core operations require strong consistency across all writes, such as a bank ledger where every transfer must see every prior transfer. You will end up serializing through one region anyway.
- Data residency rules forbid replicating some data out of its home jurisdiction. Partition that data with [Sharding](../sharding/) or [Deployment Stamps](../deployment-stamps/) by region instead.
- Your team cannot yet operate one region well. Multi-region active-active multiplies operational complexity; master single-region reliability first.
- Budget is tight. Running N full stacks plus cross-region replication can cost several times a single-region deployment.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Low latency for users everywhere | Concurrent writes in different regions can conflict |
| Survives regional outages with no failover runbook | Replication lag shows stale data across regions |
| No idle standby capacity; every region serves traffic | Cost of N full stacks and cross-region data transfer |
| Traffic can shift between regions for maintenance | Harder testing: partitions, lag, and conflicts are hard to reproduce |
| Each geode is identical, which simplifies deployment automation | Some operations still need a single home region, which complicates routing |

The central tension is between locality and consistency. Every operation you let complete locally is fast and survives outages, and every such operation can disagree with a concurrent one on another continent. Geode works when you classify operations honestly: make the many that can converge truly convergent, and route the few that cannot to a single owner per entity. Pretending all writes can be local leads to double spending; pretending none can turns your geodes back into a single region with extra steps.

## Implementation notes

- **Make geodes [statically stable](../static-stability/).** A geode must not call another region to serve a request. If it does, a remote outage becomes a local one.
- **Provision for failover load.** When one region fails, its users land on the others. Size each geode, or its autoscaling limits, to absorb that surge.
- **Design for idempotency.** Clients retry after a regional failover, possibly against a different geode. Idempotency keys that become record IDs make replicated retries collapse into one write.
- **Choose conflict resolution explicitly.** Last-writer-wins silently drops updates; append-only data and CRDTs converge without loss; custom merge procedures are flexible and hard to test.
- **Health checks must be meaningful.** Report unhealthy when the geode cannot reach its local data replica, not merely when the process is up. See [Health Endpoint Monitoring](../health-endpoint-monitoring/).
- **Exercise failover regularly.** Drain a region on purpose in production during business hours. Unexercised failover paths fail.
- **Watch clock assumptions.** Timestamps from different regions are not comparable to the millisecond; do not rely on them to order concurrent writes unless your store provides hybrid logical clocks or similar.

## Known uses

- Microsoft documents the Geodes pattern in the Azure Architecture Center, built on Azure Front Door for global routing and Azure Cosmos DB with multi-region writes for data.
- Amazon DynamoDB global tables provide multi-region, multi-active replication with last-writer-wins conflict resolution, a common basis for geode-style designs on AWS.
- Apache Cassandra's multi-data-center replication with local consistency levels (such as `LOCAL_QUORUM`) supports serving each region from its own data center.
- Global content delivery and edge compute platforms apply the same idea to stateless code, running it in many locations behind anycast routing.

## Related patterns

- [Deployment Stamps](../deployment-stamps/): many copies of the stack, each with its own data for a subset of tenants; geodes share data and serve anyone.
- [Multi-Leader Replication](../multi-leader-replication/): the replication model that makes write-anywhere geodes possible, with its conflict problems.
- [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/): data structures that let concurrent regional writes converge automatically.
- [Failover](../failover/): the traditional active-passive alternative that geodes replace with active-active.
- [Static Stability](../static-stability/): the property each geode needs so that other regions' failures do not affect it.
- [Gateway Routing](../gateway-routing/): routes requests within an application; the global router of a geode deployment routes between regions.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): supplies the signal the global router uses to avoid unhealthy geodes.
- [Sharding](../sharding/): partitions data by key or region when replicating everything everywhere is not possible or not allowed.

## References and further reading

- Microsoft, "Geode pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes>
- Microsoft, "Distribute data globally with Azure Cosmos DB", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/cosmos-db/distribute-data-globally>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 5 covers multi-leader replication and conflict handling. <https://dataintensive.net/>
- Giuseppe DeCandia et al., "Dynamo: Amazon's Highly Available Key-value Store", *Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP)*, 2007.
- Werner Vogels, "Eventually Consistent", *Communications of the ACM*, 2009.
- Marc Shapiro, Nuno Preguiça, Carlos Baquero, and Marek Zawirski, "Conflict-Free Replicated Data Types", *Stabilization, Safety, and Security of Distributed Systems (SSS)*, 2011.
- Eric Brewer, "CAP Twelve Years Later: How the 'Rules' Have Changed", *IEEE Computer*, 2012.
- Daniel Abadi, "Consistency Tradeoffs in Modern Distributed Database System Design", *IEEE Computer*, 2012. Introduces PACELC.
- Amazon Web Services, "Global tables: multi-Region replication for DynamoDB", Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html>
