---
title: Noisy Neighbor
slug: noisy-neighbor
category: anti-patterns
kind: anti-pattern
summary: One tenant or workload in a shared system consumes so much of a common resource that other tenants see degraded performance.
aliases:
  - Noisy Tenant
  - Resource Hog
tags:
  - performance
  - multitenancy
  - cloud
  - isolation
related:
  - multitenancy
  - bulkhead
  - throttling
  - rate-limiting
  - shuffle-sharding
  - deployment-stamps
  - priority-queue
  - queue-based-load-leveling
---

# Noisy Neighbor

## Summary

A noisy neighbor is a tenant, customer, or workload whose activity on shared infrastructure degrades everyone else's experience. In a [multitenant](https://en.wikipedia.org/wiki/Multitenancy) system, tenants share CPUs, database connections, queues, caches, and network links. When nothing limits how much of those any single tenant may take, one tenant's bulk import, runaway script, or traffic spike becomes every tenant's outage. The anti-pattern is not the busy tenant; it is the design that lets a busy tenant crowd out the rest.

## Also known as

Microsoft's Azure Architecture Center describes it as the Noisy Neighbor antipattern. The same term is used for virtual machines that share a physical host, where one guest's disk or cache usage slows its neighbors. You will also hear "noisy tenant", "resource hog", or "the customer who ran the export".

## Symptoms

- **Performance problems that come and go with one customer's activity.** Latency for all tenants spikes at the same times, and those times line up with a single tenant's batch jobs or business hours.
- **Healthy averages hide unhappy tenants.** Aggregate metrics look acceptable, but the per-tenant breakdown shows most tenants suffering while one is consuming most of the capacity.
- **Queue wait times dominate latency.** Work items sit in a shared first-in, first-out queue behind thousands of items from one tenant.
- **Shared limits are hit unexpectedly.** Connection pools, API quotas from a third party, or database throughput units run out during one tenant's peak.
- **Support tickets cluster.** Many customers complain at once about slowness, and none of them did anything unusual.
- **No one can answer "who is using the capacity?"** Telemetry lacks a tenant dimension, so the noisy neighbor is invisible.

## Causes

- **Shared resources without per-tenant limits.** Pools, queues, and worker fleets are sized for the total load and assume tenants behave similarly.
- **Workloads with very different shapes.** Most tenants make small interactive requests; a few run large exports, imports, or analytics jobs on the same path.
- **Global first-in, first-out scheduling.** A single queue serves work in arrival order, so whoever submits the most work first gets served first.
- **Cost pressure toward dense packing.** Putting many tenants on shared infrastructure is the point of multitenancy and its main economic advantage. Isolation costs money, so it gets deferred.
- **Missing tenant-level telemetry.** Without per-tenant metrics, nobody sees an imbalance until it hurts.
- **Unbounded features.** An API that accepts "export everything" with no pagination or size cap invites unbounded resource use.

## Consequences

- **Unpredictable service levels.** Your service level objectives depend on what the busiest tenant is doing, which you do not control.
- **Unfair outcomes.** Small tenants pay the price for a large tenant's usage, which undermines trust and can breach contractual commitments.
- **Expensive overprovisioning.** The usual reaction is to add capacity for everyone to absorb one tenant's peaks.
- **Escalation and churn.** Affected customers escalate, and some leave, while the noisy tenant may be unaware that it caused anything.
- **Harder incident response.** Without isolation, a single bad actor (or a single tenant's bug) has a system-wide blast radius.

## Example

A software-as-a-service (SaaS) invoicing platform lets tenants generate PDF invoice batches. All requests go into one in-memory queue served by a fixed pool of workers. Most tenants submit 10 to 50 invoices at month end; one large tenant submits 40,000.

```typescript
interface InvoiceJob {
  tenantId: string;
  invoiceId: string;
}

declare function renderInvoicePdf(job: InvoiceJob): Promise<void>;

export class InvoiceRenderer {
  private readonly queue: InvoiceJob[] = [];
  private active = 0;

  constructor(private readonly concurrency: number) {}

  submit(jobs: InvoiceJob[]): void {
    this.queue.push(...jobs); // one shared FIFO for everyone
    this.pump();
  }

  private pump(): void {
    while (this.active < this.concurrency && this.queue.length > 0) {
      const job = this.queue.shift()!;
      this.active++;
      renderInvoicePdf(job)
        .catch((error) => console.error("render failed", job, error))
        .finally(() => {
          this.active--;
          this.pump();
        });
    }
  }
}
```

At 9:00 on the first of the month the large tenant submits 40,000 invoices. With 16 workers at roughly 200 milliseconds per invoice, the queue takes over eight minutes to drain. A small tenant who submits 12 invoices at 9:01 waits behind all 40,000. Nothing is broken, yet hundreds of customers see their invoices "stuck" while one customer gets excellent throughput.

## Refactored solution

Give each tenant a bounded share of the shared resource, and schedule fairly across tenants instead of by arrival order. The scheduler below keeps one queue per tenant and serves tenants in round-robin order, with a cap on how many workers any single tenant may occupy at once. Admission control rejects submissions that would push a tenant's backlog beyond a quota, so the caller gets a clear signal instead of an ever-growing queue.

```typescript
interface InvoiceJob {
  tenantId: string;
  invoiceId: string;
}

export class TenantQuotaExceededError extends Error {
  constructor(public readonly tenantId: string, public readonly backlog: number) {
    super(`Tenant ${tenantId} has ${backlog} jobs queued; try again later`);
    this.name = "TenantQuotaExceededError";
  }
}

interface FairSchedulerOptions {
  concurrency: number;          // total workers
  maxActivePerTenant: number;   // cap on workers one tenant can hold
  maxBacklogPerTenant: number;  // admission control
}

export class FairInvoiceScheduler {
  private readonly queues = new Map<string, InvoiceJob[]>();
  private readonly activeByTenant = new Map<string, number>();
  private readonly ring: string[] = []; // tenants with queued work, in round-robin order
  private active = 0;

  constructor(
    private readonly options: FairSchedulerOptions,
    private readonly work: (job: InvoiceJob) => Promise<void>,
  ) {}

  submit(tenantId: string, jobs: InvoiceJob[]): void {
    const queue = this.queues.get(tenantId) ?? [];
    if (queue.length + jobs.length > this.options.maxBacklogPerTenant) {
      throw new TenantQuotaExceededError(tenantId, queue.length);
    }
    if (queue.length === 0) this.ring.push(tenantId);
    queue.push(...jobs);
    this.queues.set(tenantId, queue);
    this.pump();
  }

  private pump(): void {
    let skipped = 0;
    while (this.active < this.options.concurrency && this.ring.length > 0 && skipped < this.ring.length) {
      const tenantId = this.ring.shift()!;
      const queue = this.queues.get(tenantId)!;
      const tenantActive = this.activeByTenant.get(tenantId) ?? 0;

      if (tenantActive >= this.options.maxActivePerTenant) {
        this.ring.push(tenantId); // at its cap; give others a turn
        skipped++;
        continue;
      }

      skipped = 0;
      const job = queue.shift()!;
      if (queue.length > 0) this.ring.push(tenantId);
      else this.queues.delete(tenantId);

      this.active++;
      this.activeByTenant.set(tenantId, tenantActive + 1);
      this.work(job)
        .catch((error) => console.error("render failed", job, error))
        .finally(() => {
          this.active--;
          this.activeByTenant.set(tenantId, (this.activeByTenant.get(tenantId) ?? 1) - 1);
          this.pump();
        });
    }
  }
}

// Usage: 16 workers, no tenant may hold more than 6, backlog capped at 50,000.
declare function renderInvoicePdf(job: InvoiceJob): Promise<void>;

const scheduler = new FairInvoiceScheduler(
  { concurrency: 16, maxActivePerTenant: 6, maxBacklogPerTenant: 50_000 },
  renderInvoicePdf,
);

export function handleBatchRequest(tenantId: string, invoiceIds: string[]): { status: number; body: string } {
  try {
    scheduler.submit(tenantId, invoiceIds.map((invoiceId) => ({ tenantId, invoiceId })));
    return { status: 202, body: "accepted" };
  } catch (error) {
    if (error instanceof TenantQuotaExceededError) return { status: 429, body: error.message };
    throw error;
  }
}
```

Now the large tenant uses at most 6 of the 16 workers, its batch still finishes (in about 22 minutes instead of 8), and the small tenant's 12 invoices start within a fraction of a second. When nobody else is busy, a further refinement lets the large tenant borrow idle capacity; a work-conserving scheduler raises the per-tenant cap when other queues are empty.

Fair scheduling is one layer. A complete approach usually combines several:

- **Per-tenant [Rate Limiting](../rate-limiting/)** at the edge, often with a [token bucket](https://en.wikipedia.org/wiki/Token_bucket), so that request bursts are bounded before they reach shared resources. Rate limiting enforces a contract per client; [Throttling](../throttling/) is the broader practice of degrading or rejecting work when the whole system nears capacity. You often need both.
- **[Bulkhead](../bulkhead/) partitions** for different workload types, such as separate worker pools for interactive requests and bulk exports, so a batch can never starve interactive traffic.
- **Tiered placement.** Move tenants with outsized usage to dedicated capacity, using [Deployment Stamps](../deployment-stamps/) or a dedicated database. Many SaaS products sell this as a premium tier.
- **[Shuffle Sharding](../shuffle-sharding/)** assigns each tenant to a small, random subset of workers or nodes, so a noisy tenant affects only the few tenants that share its exact subset.
- **[Priority Queue](../priority-queue/)** handling when some work is more urgent, though priority alone is not fairness: a high-priority noisy tenant still starves its peers.
- **Per-tenant telemetry.** Tag every metric, log, and trace with a tenant identifier. You cannot manage what you cannot attribute.

## When to use

Accepting some noisy-neighbor risk is a reasonable, deliberate trade-off when:

- **Tenants are few, similar, and trusted.** Internal teams with comparable workloads may not justify per-tenant controls yet.
- **Cost dominates and service levels are best effort.** A free tier can share capacity loosely, as long as paid tiers are isolated from it.
- **Spare capacity is large relative to any one tenant.** If the biggest tenant can use at most a small fraction of the system, contention cannot hurt others much.
- **You are validating a product.** Early on, ship with simple shared infrastructure, instrument per-tenant usage, and add isolation once you see real imbalance.

## When to not use

- **When tenants have contractual service levels.** Paying customers should not depend on each other's behavior.
- **When workloads vary by orders of magnitude.** Bulk jobs and interactive requests must not share an unbounded pool.
- **When tenants run code or queries you do not control.** User-defined reports, scripts, or integrations can consume unbounded resources.
- **When a single tenant's failure mode can affect everyone.** A retry loop in one customer's integration should never become a system-wide incident.

## Related patterns

- [Multitenancy](../multitenancy/): the architecture that makes noisy neighbors possible; this anti-pattern is its main operational risk.
- [Bulkhead](../bulkhead/): partitions resources so one consumer cannot exhaust what others need.
- [Rate Limiting](../rate-limiting/): bounds each tenant's request rate at the edge.
- [Throttling](../throttling/): system-wide control that rejects or degrades work as capacity runs out.
- [Shuffle Sharding](../shuffle-sharding/): limits how many tenants share fate with any single noisy one.
- [Deployment Stamps](../deployment-stamps/): moves large tenants onto their own copy of the stack.
- [Priority Queue](../priority-queue/): orders work by importance, complementing fair scheduling.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): smooths bursts, but needs per-tenant fairness to avoid becoming the shared FIFO in the example.

## References and further reading

- Microsoft, "Noisy Neighbor antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
- Microsoft, "Architect multitenant solutions on Azure", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview>
- Microsoft, "Bulkhead pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead>
- David Yanacek, "Fairness in multi-tenant systems", Amazon Builders' Library. <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- Colm MacCárthaigh, "Workload isolation using shuffle-sharding", Amazon Builders' Library. <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 21, "Handling Overload", which covers per-customer limits. <https://sre.google/sre-book/handling-overload/>
- Wikipedia, "Multitenancy". <https://en.wikipedia.org/wiki/Multitenancy>
- Wikipedia, "Cloud computing issues", which discusses performance interference between tenants. <https://en.wikipedia.org/wiki/Cloud_computing_issues>
