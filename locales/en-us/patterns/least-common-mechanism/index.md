---
title: Least Common Mechanism
slug: least-common-mechanism
category: security
kind: pattern
summary: Minimize the mechanisms that several users share and all depend on, because every shared mechanism is a path for information to leak, and a single point that every user must trust.
aliases:
  - Minimize shared mechanism
tags:
  - saltzer-schroeder
  - isolation
  - multi-tenancy
  - side-channels
related:
  - bulkhead
  - noisy-neighbor
  - shared-nothing-architecture
  - sandbox
  - cell-based-architecture
  - economy-of-mechanism
  - principle-of-least-privilege
  - defense-in-depth
---

# Least Common Mechanism

## Summary

Least common mechanism tells you to minimize the machinery that more than one user shares and that every user depends on. Shared caches, shared buffers, shared temp directories, shared worker pools, and shared credentials are all channels through which one user can observe or affect another. Give each user, tenant, or trust domain its own instance of the mechanism where you can, and design what must stay shared with great care.

## Also known as

Minimize shared mechanism. In modern infrastructure the same idea appears as tenant isolation, cache partitioning, and process-per-site isolation.

## Intent

Reduce the number of paths through which one principal can read, infer, or disturb another principal's information, and reduce the number of components that every principal must trust at once.

## Problem

Saltzer and Schroeder's 1975 wording is blunt: "Minimize the amount of mechanism common to more than one user and depended on by all users." They give two reasons. "Every shared mechanism (especially one involving shared variables) represents a potential information path between users." And "any mechanism serving all users must be certified to the satisfaction of every user."

Here is how that plays out today. A business intelligence product serves hundreds of companies from one Node.js service. Rendering reports is slow, so someone adds a process-wide cache:

```typescript
const renderCache = new Map<string, RenderedReport>(); // shared by every tenant

async function renderReport(reportId: string): Promise<RenderedReport> {
  const hit = renderCache.get(reportId);
  if (hit) return hit;
  const report = await renderUncached(reportId);
  renderCache.set(reportId, report);
  return report;
}

declare function renderUncached(reportId: string): Promise<RenderedReport>;
```

Report IDs are sequential per tenant, so tenant A's report 42 and tenant B's report 42 share a cache key. A customer opens their own report and sees a competitor's revenue figures. The fix seems obvious (put the tenant ID in the key) and it does stop the direct leak, but the cache is still shared. One tenant who renders thousands of reports evicts everyone else's entries. A curious tenant can time responses to learn whether a given report ID was recently viewed elsewhere, a small [side-channel attack](https://en.wikipedia.org/wiki/Side-channel_attack). And a single bug in key construction, anywhere in the codebase, reopens the leak for every tenant at once.

The deeper problem is not the cache key. It is that a mechanism holding everyone's data, sized by everyone's load, and reachable by everyone's requests sits in the middle of the system, and every tenant has to trust every line of code that touches it.

## Context and forces

- **Sharing is efficient.** One cache, one pool, one process uses less memory and fewer connections than hundreds.
- **Sharing creates channels.** Shared state can leak directly through bugs, and indirectly through timing, eviction, contention, and error messages. The classic name is a [covert channel](https://en.wikipedia.org/wiki/Covert_channel).
- **Shared mechanisms must satisfy everyone.** A component used by all tenants must be as trustworthy as the most demanding tenant requires, and its failure affects all of them.
- **Separate mechanisms cost more.** Per-tenant instances multiply memory, configuration, and operational work.
- **Some sharing is unavoidable.** You will share a kernel, a network, a database engine, or at least the hardware. The question is how much and which parts.
- **Fewer, simpler mechanisms are easier to review.** [Economy of Mechanism](../economy-of-mechanism/) pulls toward one well-audited component, while least common mechanism pulls toward many isolated copies.

## Solution

Inventory the mechanisms that cross trust boundaries: caches, queues, pools, temp storage, background workers, global variables, shared credentials, and shared hardware. For each one, ask whether each principal could have its own instance. Where it can, give each principal a separate instance that holds only that principal's state, created on demand and reachable only through that principal's authenticated context. Where it cannot, make the shared part as small and as simple as possible, keep secrets out of it, and treat it as a trusted component that deserves extra review.

The original paper gave a concrete preference: when you can implement a function either as a supervisor procedure shared by all users or as a library procedure each user runs as their own, choose the library. Today the equivalents are per-tenant state instead of global state, per-request objects instead of singletons, and per-site processes instead of one process for everything.

The participants are:

- **Principal**: a user, tenant, site, or trust domain whose information must stay separate.
- **Scoped mechanism**: an instance of a cache, pool, limiter, or key that serves exactly one principal.
- **Scope registry**: a deliberately tiny shared component that maps an authenticated principal to its scoped mechanisms.
- **Residual shared mechanism**: what must stay common, kept minimal and treated as part of the trusted base.

Distinguish this pattern from its neighbors. [Bulkhead](../bulkhead/) isolates resource pools so that a failure in one part cannot exhaust the rest; its goal is availability. Least common mechanism isolates mechanisms so that information cannot flow between principals; its goal is confidentiality and integrity, though you usually get bulkhead-style availability as a bonus. [Noisy Neighbor](../noisy-neighbor/) is the anti-pattern you see when tenants share too much capacity. [Shared-Nothing Architecture](../shared-nothing-architecture/) avoids sharing between nodes for scalability, which is a different axis from sharing between users.

## Structure

```mermaid
flowchart LR
    A[Request from tenant A] --> R[Scope registry]
    B[Request from tenant B] --> R
    R --> SA[Scope A: cache, render slots]
    R --> SB[Scope B: cache, render slots]
    SA --> DB[(Report store, queries filtered by tenant)]
    SB --> DB
```

Each request arrives with an authenticated tenant identity. The registry hands back that tenant's own scope, and the request can only reach the cache and concurrency slots in that scope. There is no API for one scope to name another. The report store is still shared, so every query takes the tenant ID from the authenticated context, never from user input, and the store remains a residual shared mechanism that deserves careful review.

## Example

The report service below replaces the global cache with per-tenant scopes. Each scope owns its own bounded cache and its own concurrency limit, so a tenant can neither read nor evict another tenant's entries, nor starve their renders.

```typescript
export type TenantId = string & { readonly __brand: "TenantId" };

export interface RenderedReport {
  reportId: string;
  html: string;
  renderedAt: Date;
}

class LruCache<K, V> {
  private readonly entries = new Map<K, V>();

  constructor(private readonly maxEntries: number) {}

  get(key: K): V | undefined {
    const value = this.entries.get(key);
    if (value !== undefined) {
      this.entries.delete(key); // refresh recency
      this.entries.set(key, value);
    }
    return value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
  }
}

class Semaphore {
  private active = 0;
  private readonly waiting: Array<() => void> = [];

  constructor(private readonly limit: number) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await task();
    } finally {
      this.release();
    }
  }

  private async acquire(): Promise<void> {
    if (this.active < this.limit) {
      this.active++;
      return;
    }
    await new Promise<void>((resolve) => this.waiting.push(resolve)); // slot is handed over on release
  }

  private release(): void {
    const next = this.waiting.shift();
    if (next) next();
    else this.active--;
  }
}

interface TenantLimits {
  cacheEntries: number;
  concurrentRenders: number;
}

class TenantScope {
  readonly reports: LruCache<string, RenderedReport>;
  readonly renderSlots: Semaphore;

  constructor(readonly tenantId: TenantId, limits: TenantLimits) {
    this.reports = new LruCache(limits.cacheEntries);
    this.renderSlots = new Semaphore(limits.concurrentRenders);
  }
}

// The only shared piece: small enough to review line by line.
export class TenantScopes {
  private readonly scopes = new Map<TenantId, TenantScope>();

  constructor(private readonly limits: TenantLimits) {}

  for(tenantId: TenantId): TenantScope {
    let scope = this.scopes.get(tenantId);
    if (!scope) {
      scope = new TenantScope(tenantId, this.limits);
      this.scopes.set(tenantId, scope);
    }
    return scope;
  }

  discard(tenantId: TenantId): void {
    this.scopes.delete(tenantId); // offboarding drops every cached byte for that tenant
  }
}
```

The service takes the tenant from the authenticated session and never from the URL. Cache keys no longer need the tenant ID, because the cache itself belongs to one tenant.

```typescript
interface ReportDefinition {
  reportId: string;
  query: string;
}

interface ReportRepository {
  load(tenantId: TenantId, reportId: string): Promise<ReportDefinition>;
}

interface ReportRenderer {
  render(definition: ReportDefinition): Promise<string>;
}

interface AuthenticatedSession {
  userId: string;
  tenantId: TenantId;
}

export class ReportService {
  constructor(
    private readonly scopes: TenantScopes,
    private readonly repository: ReportRepository,
    private readonly renderer: ReportRenderer,
  ) {}

  async render(session: AuthenticatedSession, reportId: string): Promise<RenderedReport> {
    const scope = this.scopes.for(session.tenantId);
    const cached = scope.reports.get(reportId);
    if (cached) return cached;

    return scope.renderSlots.run(async () => {
      const definition = await this.repository.load(session.tenantId, reportId);
      const report: RenderedReport = {
        reportId,
        html: await this.renderer.render(definition),
        renderedAt: new Date(),
      };
      scope.reports.set(reportId, report);
      return report;
    });
  }
}

declare const repository: ReportRepository;
declare const renderer: ReportRenderer;
declare function currentSession(): Promise<AuthenticatedSession>;

const reports = new ReportService(new TenantScopes({ cacheEntries: 200, concurrentRenders: 4 }), repository, renderer);

export async function handleReportRequest(reportId: string): Promise<string> {
  const session = await currentSession();
  const report = await reports.render(session, reportId);
  return report.html;
}
```

The process, the renderer code, and the report store are still shared. That is a deliberate choice: separate processes per tenant would cost far more. The mutable state that carried information between tenants is now separate, and the code that remains shared holds no tenant data between calls. For tenants with strict isolation requirements, you would push the boundary further out, to a separate process, container, or virtual machine.

## When to use

- Multi-tenant services where tenants must not see or infer each other's data.
- Caches, memoization, and connection pools that hold user-specific data or credentials.
- Plugin and extension systems where code from different authors runs in the same host.
- Browsers, hypervisors, and serverless platforms that run code from mutually distrusting parties.
- Anywhere a single shared component would have to be trusted by every user to the standard of the most demanding one.

## When to not use

- Truly public, identical data, such as static assets or a product catalog that every user sees the same way. Sharing that cache leaks nothing.
- Single-user or single-trust-domain systems, where every user already trusts every other user.
- When per-principal copies would multiply complex security code. A single, well-reviewed authorization library beats a hundred forks of it; duplicate state, not logic.
- When isolation cost is out of proportion to risk, for example a free hobby tier on a small service where a dedicated process per user would exhaust the host.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes direct leak paths through shared state | More memory, more instances, more configuration |
| Narrows timing and eviction side channels | Less efficient caching: hot data is duplicated per tenant |
| One tenant's bug or load cannot touch another's state | Operational overhead grows with the number of scopes |
| Smaller shared base to review and certify | Isolation is partial; hardware and kernels are still shared |
| Makes offboarding and data deletion simpler | Can conflict with economy of mechanism if logic is duplicated |

The central tension is between efficiency and isolation, and between least common mechanism and economy of mechanism. Sharing is cheaper, and one mechanism is easier to review than many. Resolve it by separating state while sharing code: each principal gets its own cache, pool, and keys, while the code that manages them is a single, small, reviewed implementation. Then choose how far out to draw the boundary (object, process, container, virtual machine, separate hardware) according to how much the principals distrust each other.

## Implementation notes

- **Derive scope from authentication.** The tenant ID that selects a scope must come from the verified session or token, never from a header or query parameter the client controls.
- **Bound every scope.** Unbounded per-tenant caches turn into a memory leak proportional to your customer count. Evict idle scopes.
- **Watch the residual shared parts.** Logs, metrics labels, error messages, and temp files are easy to forget. A stack trace that includes another tenant's query is a leak through a shared mechanism.
- **Prefer per-principal keys for shared storage.** When data must sit in a shared database or bucket, per-tenant encryption keys limit what a cross-tenant bug can expose.
- **Remember the hardware.** CPU caches, branch predictors, and memory are shared mechanisms too. The [Spectre](https://en.wikipedia.org/wiki/Spectre_(security_vulnerability)) class of attacks showed that process boundaries alone do not stop leaks between co-located code.
- **Test for leaks.** Write tests that run two tenants with identical IDs and assert that neither sees the other's results, including after eviction.

## Known uses

- Chromium's Site Isolation places pages from different sites in different renderer processes, a response to Spectre that reduces the mechanism shared between sites.
- Chrome partitions its HTTP cache by top-level site, so one site cannot probe whether a resource was cached by another.
- AWS Firecracker runs serverless functions in lightweight virtual machines rather than sharing one kernel between customers.
- Linux kernel page-table isolation (KPTI) stops sharing kernel mappings with user space to mitigate Meltdown.
- Many software-as-a-service platforms offer per-tenant encryption keys and dedicated "single-tenant" deployments for customers who need stronger isolation.

## Related patterns

- [Bulkhead](../bulkhead/): isolates capacity for availability; least common mechanism isolates state for confidentiality.
- [Noisy Neighbor](../noisy-neighbor/): the anti-pattern that appears when tenants share too much capacity.
- [Shared-Nothing Architecture](../shared-nothing-architecture/): avoids sharing between nodes for scale rather than between users for security.
- [Sandbox](../sandbox/): confines untrusted code, often the mechanism that gives each principal its own space.
- [Cell-Based Architecture](../cell-based-architecture/): pushes the same idea to whole stacks of infrastructure per group of tenants.
- [Economy of Mechanism](../economy-of-mechanism/): the competing principle; share simple code, separate state.
- [Principle of Least Privilege](../principle-of-least-privilege/): limits what each principal can do; least common mechanism limits what principals share.
- [Defense in Depth](../defense-in-depth/): isolation is one layer that still holds when access checks fail.

## References and further reading

- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, vol. 63, no. 9, 1975. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia, "Saltzer and Schroeder's design principles". <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
- Matt Bishop, *Computer Security: Art and Science*, 2nd edition, Addison-Wesley, 2018.
- Richard E. Smith, "A Contemporary Look at Saltzer and Schroeder's 1975 Design Principles", *IEEE Security & Privacy*, vol. 10, no. 6, 2012.
- Charles Reis, Alexander Moshchuk, and Nasko Oskov, "Site Isolation: Process Separation for Web Sites within the Browser", 28th USENIX Security Symposium, 2019. <https://www.usenix.org/conference/usenixsecurity19/presentation/reis>
- Alexandru Agache and others, "Firecracker: Lightweight Virtualization for Serverless Applications", 17th USENIX Symposium on Networked Systems Design and Implementation (NSDI), 2020. <https://www.usenix.org/conference/nsdi20/presentation/agache>
- Paul Kocher and others, "Spectre Attacks: Exploiting Speculative Execution", IEEE Symposium on Security and Privacy, 2019. <https://spectreattack.com/>
- Thomas Ristenpart, Eran Tromer, Hovav Shacham, and Stefan Savage, "Hey, You, Get Off of My Cloud: Exploring Information Leakage in Third-Party Compute Clouds", ACM CCS, 2009.
- Chrome for Developers, "Gaining security and privacy by partitioning the cache". <https://developer.chrome.com/blog/http-cache-partitioning>
- Microsoft, "Noisy Neighbor antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
