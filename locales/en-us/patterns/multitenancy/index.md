---
title: Multitenancy
slug: multitenancy
category: architecture
kind: pattern
summary: Serve many customer organizations from one deployment of an application, sharing infrastructure while keeping each tenant's data, configuration, and performance isolated.
aliases:
  - Multi-tenant architecture
  - Multi-tenancy
tags:
  - saas
  - isolation
  - data
  - cloud
related:
  - deployment-stamps
  - sharding
  - cell-based-architecture
  - noisy-neighbor
  - throttling
  - bulkhead
  - federated-identity
  - shuffle-sharding
---

# Multitenancy

## Summary

A multitenant application serves many customers, called tenants, from shared code and shared infrastructure, while making each tenant feel as if it had the system to itself. The central design decision is *how much* to share: from one database with a tenant column on every row, through a database per tenant, to a full stack per tenant. Each step toward sharing lowers cost and operational effort; each step toward separation strengthens isolation and per-tenant flexibility.

## Also known as

Multi-tenant architecture, multi-tenancy. The opposite, one deployment per customer, is usually called single-tenant.

## Intent

Run one product for many organizations economically, with one codebase and one operational process, without letting one tenant see, slow down, or break another tenant's data and experience.

## Problem

A small company sells invoicing software to accounting firms. Its first ten customers each got their own server, their own database, and a copy of the application, configured by hand. It worked, and it was simple to reason about.

At 400 customers it no longer works. A security fix means 400 deployments, and some of them fail in ways that differ per customer because the copies have drifted. Most servers sit at 3% utilization, but each one still costs money. Onboarding a new firm takes a support engineer half a day. Reporting across customers, for billing or product analytics, means querying 400 databases.

The obvious fix, one shared deployment, raises new questions the team has never had to answer. How does every query know which firm's invoices it may return, and what happens the first time a developer forgets the filter? What stops one firm's year-end batch import from making the application slow for everyone else? How do you offer a large enterprise customer its own database, which its contract demands, without maintaining two products? How do you restore one firm's data after it deletes something by mistake, without rolling back everyone?

## Context and forces

- **Cost and operations favor sharing.** One deployment, one schema migration, and pooled capacity are far cheaper than hundreds of copies.
- **Security and compliance favor separation.** A data leak between tenants is among the worst failures a [software as a service](https://en.wikipedia.org/wiki/Software_as_a_service) (SaaS) product can have, and some customers contractually require dedicated resources or data residency.
- **Performance isolation is hard on shared resources.** A busy tenant can starve the others, the [Noisy Neighbor](../noisy-neighbor/) anti-pattern.
- **Tenants differ.** A five-person firm and a 5,000-person enterprise want different limits, features, and sometimes different isolation.
- **Per-tenant operations still happen.** Backups, restores, exports, migrations between tiers, and offboarding all need to work for one tenant at a time.
- **Every layer must agree on who the tenant is.** Identity, routing, data access, caching, logging, and billing all need the same tenant context.

## Solution

Make the tenant a first-class concept that flows through the whole system, and choose a tenancy model for each layer deliberately.

The common models for data are:

- **Pooled (shared schema).** All tenants share tables; every row carries a `tenant_id`, and every query filters on it. Cheapest and simplest to operate, with the weakest isolation.
- **Bridge (schema or database per tenant on shared servers).** Each tenant gets its own schema or database, hosted on shared database servers. Stronger isolation and easy per-tenant restore, at the cost of many more objects to migrate.
- **Silo (dedicated stack).** A tenant gets its own database or its whole stack. Strongest isolation and flexibility, highest cost. Often reserved for premium tiers.

Most mature products mix these: pooled for the long tail, siloed for the largest or most regulated tenants, all running the same code.

The participants are:

- **Tenant catalog**: the authoritative record of tenants, their plan, their isolation model, their region, and where their data lives.
- **Tenant resolution**: establishes the tenant for each request from a trusted source, typically a claim in a verified identity token, often issued through [Federated Identity](../federated-identity/).
- **Tenant context**: carries the resolved tenant through the request so every layer uses the same value.
- **Data access layer**: routes to the tenant's database and enforces tenant filtering, ideally backed by database [row-level security](https://en.wikipedia.org/wiki/Row-level_security) so a forgotten filter fails closed.
- **Per-tenant limits**: quotas and [Throttling](../throttling/) that stop one tenant from consuming shared capacity.

Multitenancy is the architectural goal; several catalog patterns help implement it. [Sharding](../sharding/) partitions data across databases, and tenant id is a natural shard key. [Deployment Stamps](../deployment-stamps/) run several independent copies of the whole stack, each hosting a group of tenants, which caps the blast radius and scales out. [Cell-Based Architecture](../cell-based-architecture/) applies the same idea with stricter isolation and routing. [Bulkhead](../bulkhead/) and [Shuffle Sharding](../shuffle-sharding/) contain the impact of a misbehaving tenant.

## Structure

```mermaid
flowchart LR
    U[User of tenant Acme] -->|token with tenant claim| API[Application]
    API --> RES[Tenant resolution]
    RES --> CAT[(Tenant catalog)]
    RES --> CTX[Tenant context]
    CTX --> Q[Per-tenant quota]
    CTX --> ROUTER[Data router]
    ROUTER -->|pooled tenants| POOL[(Shared database, row-level security)]
    ROUTER -->|enterprise tenant| DED[(Dedicated database)]
```

A request arrives with an identity token. Tenant resolution reads the tenant claim, looks the tenant up in the catalog, and builds a context that the rest of the request uses. The quota check applies the tenant's plan limits. The data router picks the tenant's database, pooled or dedicated, and sets the tenant on the connection so row-level security filters every query. The application code above the router is identical for every tenant.

## Example

An invoicing service resolves the tenant from a verified token, enforces plan limits, and runs every query in a transaction that tells PostgreSQL which tenant is active. A row-level security policy in the database (shown after the code) makes the tenant filter a guarantee rather than a convention.

```typescript
type IsolationModel = "pooled" | "dedicated";
type Plan = "starter" | "business" | "enterprise";

interface TenantRecord {
  id: string;
  name: string;
  isolation: IsolationModel;
  databaseKey: string; // for example "pool-eu-1" or "dedicated-acme"
  plan: Plan;
  status: "active" | "suspended";
}

interface VerifiedToken {
  subject: string;
  tenantId: string; // claim set by the identity provider, never by the client
}

interface SqlClient {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  transaction<R>(fn: (tx: SqlClient) => Promise<R>): Promise<R>;
}

class TenantAccessError extends Error {}
class QuotaExceededError extends Error {}

interface TenantContext {
  readonly tenant: TenantRecord;
  readonly userId: string;
}

class TenantCatalog {
  constructor(private readonly records: ReadonlyMap<string, TenantRecord>) {}

  resolve(token: VerifiedToken): TenantContext {
    const tenant = this.records.get(token.tenantId);
    if (!tenant) throw new TenantAccessError(`Unknown tenant ${token.tenantId}`);
    if (tenant.status !== "active") throw new TenantAccessError(`Tenant ${tenant.id} is suspended`);
    return { tenant, userId: token.subject };
  }
}

class TenantQuota {
  private static readonly perMinute: Record<Plan, number> = { starter: 60, business: 600, enterprise: 6_000 };
  private readonly windows = new Map<string, { windowStart: number; count: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  consume(ctx: TenantContext): void {
    const minute = Math.floor(this.now() / 60_000);
    const current = this.windows.get(ctx.tenant.id);
    const window = current && current.windowStart === minute ? current : { windowStart: minute, count: 0 };
    if (window.count >= TenantQuota.perMinute[ctx.tenant.plan]) {
      throw new QuotaExceededError(`Tenant ${ctx.tenant.id} exceeded its ${ctx.tenant.plan} plan limit`);
    }
    window.count++;
    this.windows.set(ctx.tenant.id, window);
  }
}

class TenantDataRouter {
  constructor(private readonly databases: ReadonlyMap<string, SqlClient>) {}

  // Every unit of work runs in a transaction scoped to exactly one tenant.
  withTenant<R>(ctx: TenantContext, work: (tx: SqlClient) => Promise<R>): Promise<R> {
    const db = this.databases.get(ctx.tenant.databaseKey);
    if (!db) throw new Error(`No database configured for key ${ctx.tenant.databaseKey}`);
    return db.transaction(async (tx) => {
      // "true" makes the setting local to this transaction, so pooled connections never leak it.
      await tx.query("select set_config('app.tenant_id', $1, true)", [ctx.tenant.id]);
      return work(tx);
    });
  }
}

interface OverdueInvoice {
  invoiceNumber: string;
  clientName: string;
  amountCents: number;
  dueDate: string;
}

class InvoiceRepository {
  constructor(private readonly router: TenantDataRouter) {}

  listOverdue(ctx: TenantContext, asOf: Date): Promise<OverdueInvoice[]> {
    return this.router.withTenant(ctx, (tx) =>
      tx.query<OverdueInvoice>(
        `select invoice_number as "invoiceNumber", client_name as "clientName",
                amount_cents as "amountCents", due_date as "dueDate"
           from invoices
          where tenant_id = $1 and paid_at is null and due_date < $2
          order by due_date`,
        [ctx.tenant.id, asOf.toISOString()],
      ),
    );
  }
}

// Usage inside a request handler
declare const catalog: TenantCatalog;
declare const router: TenantDataRouter;
const quota = new TenantQuota();
const invoices = new InvoiceRepository(router);

async function getOverdueInvoices(token: VerifiedToken): Promise<OverdueInvoice[]> {
  const ctx = catalog.resolve(token);
  quota.consume(ctx);
  return invoices.listOverdue(ctx, new Date());
}
```

The pooled database carries a policy like this, so a query that forgets `where tenant_id = $1` returns nothing rather than everyone's invoices:

```sql
alter table invoices enable row level security;
alter table invoices force row level security;
create policy tenant_isolation on invoices
  using (tenant_id = current_setting('app.tenant_id', true));
```

The explicit `tenant_id` filter in the query is still worth keeping: it lets the database use the composite index that starts with `tenant_id`, and it documents intent. The policy is the safety net, and the application must connect as a role that is subject to it, not as the table owner or a superuser. Moving a tenant from pooled to dedicated is a data migration plus a catalog update; no application code changes.

## When to use

- You sell the same product to many organizations and want one codebase, one release process, and pooled infrastructure.
- Most tenants are small and their individual load is low or bursty, so sharing capacity saves a lot of money.
- You need fast, self-service onboarding, where creating a tenant is a catalog entry rather than a project.
- Some customers need stronger isolation than others, and you want tiers rather than separate products.
- You need cross-tenant operations such as billing, analytics, and fleet-wide upgrades.

## When to not use

- You have a handful of very large customers, each with heavy, unique customization. Separate single-tenant deployments may be simpler and are easier to sell.
- Regulation or contracts forbid any shared infrastructure for your entire market. Then you need silo everywhere, and the pooled machinery is overhead.
- An internal application with one organization as its only user. Multitenancy solves a problem you do not have.
- When "tenant" is really just a user or a team inside one customer. Ordinary authorization is enough; tenancy is about isolation between customers.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Much lower cost per tenant through shared capacity | Risk of cross-tenant data leaks if isolation is enforced only by convention |
| One deployment and one migration path for everyone | Noisy neighbors can degrade performance for all tenants on shared resources |
| Fast, automated onboarding | Per-tenant backup, restore, and export are harder in pooled models |
| Cross-tenant analytics and billing are straightforward | Every layer (cache keys, logs, queues, search) must carry tenant context |
| Tiers can mix pooled and dedicated isolation on the same code | Larger blast radius: one bad release or outage hits every tenant |

The central tension is between economies of sharing and strength of isolation. Every shared resource is both a saving and a channel through which one tenant can affect another. Decide per layer and per tier rather than once for the whole system: pooled compute with per-tenant quotas, pooled data with row-level security for small tenants, dedicated databases for regulated ones, and [Deployment Stamps](../deployment-stamps/) to limit how many tenants any single failure can reach.

## Implementation notes

- **Derive the tenant from authenticated identity.** Never trust a tenant id from a header, query string, or request body alone. A subdomain can select a login page, but the token decides access.
- **Fail closed.** Use row-level security or separate databases so that missing tenant context returns nothing or errors, never all rows.
- **Put `tenant_id` first in composite keys and indexes** in pooled tables, and include it in every unique constraint.
- **Scope everything else too.** Cache keys, object storage prefixes, search indexes, message metadata, log fields, and metrics labels all need the tenant.
- **Test isolation explicitly.** Write tests that create two tenants and assert that every API, report, and export for one never returns the other's data.
- **Plan for tenant moves.** Keep the tenant-to-database mapping in the catalog, so you can rebalance tenants across shards or promote one to a dedicated database.
- **Apply per-tenant limits** at the edge and on expensive operations such as imports and reports, and measure resource use per tenant to price plans and spot noisy neighbors.

## Known uses

- Salesforce built its platform on a shared, metadata-driven multitenant database, a design it has described publicly.
- PostgreSQL row-level security and the Citus extension are commonly used to implement pooled tenancy with tenant id as the distribution key.
- Microsoft's Azure Architecture Center publishes extensive multitenant guidance, including tenancy models and deployment stamps.
- AWS publishes SaaS guidance describing silo, pool, and bridge isolation models.

## Related patterns

- [Deployment Stamps](../deployment-stamps/): copies of the whole stack, each serving a group of tenants, to scale and limit blast radius.
- [Sharding](../sharding/): partitions data across databases; tenant id is often the shard key.
- [Cell-Based Architecture](../cell-based-architecture/): strongly isolated cells with a routing layer, a stricter form of stamps.
- [Noisy Neighbor](../noisy-neighbor/): the anti-pattern where one tenant degrades others on shared resources.
- [Throttling](../throttling/): enforces per-tenant limits on shared capacity.
- [Bulkhead](../bulkhead/): partitions resources so one tenant's failure or load cannot exhaust them all.
- [Federated Identity](../federated-identity/): lets tenants bring their own identity providers while the application receives a trusted tenant claim.
- [Shuffle Sharding](../shuffle-sharding/): assigns tenants to overlapping subsets of resources to shrink the impact of one bad tenant.

## References and further reading

- Microsoft, "Architect multitenant solutions on Azure", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview>
- Microsoft, "Tenancy models to consider for a multitenant solution", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/considerations/tenancy-models>
- Microsoft, "Multitenant SaaS database tenancy patterns", Azure SQL documentation. <https://learn.microsoft.com/en-us/azure/azure-sql/database/saas-tenancy-app-design-patterns>
- Amazon Web Services, "SaaS Tenant Isolation Strategies", AWS whitepaper. <https://docs.aws.amazon.com/whitepapers/latest/saas-tenant-isolation-strategies/saas-tenant-isolation-strategies.html>
- Tod Golding, *Building Multi-Tenant SaaS Architectures*, O'Reilly, 2024.
- Frederick Chong, Gianpaolo Carraro, and Roger Wolter, "Multi-Tenant Data Architecture", Microsoft, 2006.
- PostgreSQL documentation, "Row Security Policies". <https://www.postgresql.org/docs/current/ddl-rowsecurity.html>
- Wikipedia, "Multitenancy". <https://en.wikipedia.org/wiki/Multitenancy>
