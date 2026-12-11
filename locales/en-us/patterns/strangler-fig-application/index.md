---
title: Strangler Fig Application
slug: strangler-fig-application
category: architecture
kind: pattern
summary: Replace a legacy system gradually by routing one capability at a time to new code behind a shared entry point, until the old system can be switched off.
aliases:
  - Strangler Fig
  - Strangler Application
  - Strangler Pattern
tags:
  - legacy-modernization
  - migration
  - refactoring
  - routing
related:
  - branch-by-abstraction
  - parallel-run
  - big-bang-rewrite
  - anti-corruption-layer
  - gateway-routing
  - feature-toggle
  - expand-and-contract
  - change-data-capture
---

# Strangler Fig Application

## Summary

A strangler fig application replaces a legacy system piece by piece. You put a routing layer in front of the old system, build new implementations of individual capabilities, and redirect traffic for each capability to the new code once it is ready. The legacy system keeps running the parts not yet replaced, shrinks over time, and is finally retired. Every step delivers value and can be reversed, which makes the migration far less risky than a rewrite.

## Also known as

Strangler Fig, Strangler Application, Strangler Pattern. Martin Fowler named it "Strangler Application" in 2004 and renamed it "Strangler Fig Application" in 2019 to make the botanical metaphor explicit.

## Intent

Migrate away from a legacy system incrementally, so that the business gets value from new code early, risk is limited to one small slice at a time, and there is never a single high-stakes cutover.

## Problem

A retailer's e-commerce site runs on a twelve-year-old monolith. It handles the catalog, search, cart, checkout, orders, returns, and customer accounts in one codebase and one database. Deployments happen once a month after a two-week freeze. Few people understand the order-management code, and the original authors have left.

The leadership team approves a rewrite. The plan is to build the new platform alongside the old one for eighteen months, then switch over on a weekend. A year in, the new platform covers 60% of the features, the old one has kept changing because the business could not wait (so the target keeps moving), and nobody can say when the remaining 40% will be done. The weekend cutover looks more frightening every month, because it means migrating every customer, every open order, and every integration at once, with no way back if something subtle is wrong. This is the classic [Big Bang Rewrite](../big-bang-rewrite/), and it is how many modernization efforts fail.

The team needs a way to move off the monolith that produces working software in production every few weeks, lets them stop at any point with a better system than they started with, and never bets the business on one cutover.

## Context and forces

- **The legacy system works and earns money.** Stopping its evolution for a long rewrite is rarely acceptable.
- **Knowledge is buried in the old code.** Rules nobody documented must be discovered and preserved, often one by one.
- **Big cutovers are risky.** Risk grows with the size of the change and the time since the last real feedback.
- **Incremental migration has a carrying cost.** Running two systems, keeping their data consistent, and maintaining a routing layer all take effort.
- **Seams are uneven.** Some capabilities are easy to separate; others share tables and transactions with everything else.
- **Momentum matters.** Migrations that stall halfway leave you with two systems forever.

## Solution

Put an interception layer, often called a facade or proxy, between clients and the legacy system. At first it forwards everything unchanged. Then repeat a simple loop:

1. **Pick a capability** with a clear boundary and real value, such as product catalog reads.
2. **Build it new**, in the new architecture, with its own data where possible.
3. **Synchronize data** that both systems still need, using events, [Change Data Capture](../change-data-capture/), or calls back into the legacy system through an [Anti-Corruption Layer](../anti-corruption-layer/) so legacy concepts do not leak into the new model.
4. **Redirect traffic** for that capability at the interception layer, gradually if possible, with a quick path back.
5. **Remove the old code** for that capability once nothing calls it.

The participants are:

- **Interception layer**: an API gateway, reverse proxy, message router, or a routing component inside the user interface. It owns the routing table that decides which system serves each request, much like [Gateway Routing](../gateway-routing/).
- **Legacy system**: keeps serving everything not yet migrated; it should change as little as possible.
- **New components**: the replacements, built and deployed independently.
- **Data synchronization**: keeps shared data consistent in both directions during the transition.
- **Routing controls**: per-route switches and percentages, often driven by a [Feature Toggle](../feature-toggle/) system, for gradual rollout and fast rollback.

The pattern is easy to confuse with three close relatives. [Branch by Abstraction](../branch-by-abstraction/) does the same gradual replacement *inside* one codebase, behind an interface, when the thing you are replacing has no external entry point to intercept. [Parallel Run](../parallel-run/) sends the same request to both old and new implementations and compares their results before trusting the new one; it is a useful verification step within a strangler migration, not a replacement for it. [Expand and Contract](../expand-and-contract/) handles the same problem for a database schema or an API contract. A real migration usually uses all four.

The name comes from strangler figs, which Fowler saw in the Queensland rainforest. A [strangler fig](https://en.wikipedia.org/wiki/Strangler_fig) seeds in the upper branches of a host tree, grows roots down to the ground, and gradually surrounds the host until the host dies and the fig stands on its own.

## Structure

```mermaid
flowchart LR
    C[Clients] --> F[Interception layer / routing table]
    F -->|catalog, search: 100%| N1[New catalog service]
    F -->|orders: 25% of customers| N2[New order service]
    F -->|everything else| L[Legacy monolith]
    L <-->|events, change data capture| N1
    L <-->|anti-corruption layer| N2
```

Clients see one entry point and do not know which system serves them. The routing table sends fully migrated capabilities to new services, partially migrated ones to new services for a share of users, and everything else to the monolith. Data flows between old and new systems through synchronization channels until the legacy side no longer needs it. Over time the legacy box handles less and less, and the last step is to delete it and, if it adds nothing by then, the interception layer too.

## Example

This routing layer is the heart of a strangler migration for the retailer. Each rule maps a method and path prefix to a target, with a rollout percentage. Customers are assigned to a bucket by hashing their id, so each customer consistently sees one system for a given capability, which matters when the two systems keep slightly different state.

```typescript
type Target = "legacy" | "modern";

interface RouteRule {
  name: string;
  methods: readonly string[]; // empty means all methods
  pathPrefix: string;
  modernUpstream: string;
  rolloutPercent: number; // 0..100 share of customers sent to the modern service
  fallbackToLegacyOnError: boolean; // only for safe, idempotent reads
}

function bucketOf(customerId: string): number {
  let hash = 2166136261; // FNV-1a, stable across processes and deploys
  for (let i = 0; i < customerId.length; i++) {
    hash ^= customerId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
}

export class StranglerRouter {
  constructor(
    private readonly rules: readonly RouteRule[],
    private readonly legacyUpstream: string,
    private readonly log: (entry: Record<string, unknown>) => void = console.log,
  ) {}

  decide(method: string, path: string, customerId: string | undefined): { target: Target; rule?: RouteRule } {
    const rule = this.rules.find(
      (r) => path.startsWith(r.pathPrefix) && (r.methods.length === 0 || r.methods.includes(method)),
    );
    if (!rule || rule.rolloutPercent <= 0) return { target: "legacy", rule };
    if (rule.rolloutPercent >= 100) return { target: "modern", rule };
    const inRollout = customerId !== undefined && bucketOf(customerId) < rule.rolloutPercent;
    return { target: inRollout ? "modern" : "legacy", rule };
  }

  async handle(request: Request, customerId: string | undefined): Promise<Response> {
    const url = new URL(request.url);
    const { target, rule } = this.decide(request.method, url.pathname, customerId);
    const upstream = target === "modern" && rule ? rule.modernUpstream : this.legacyUpstream;
    const started = Date.now();
    const canFallBack = target === "modern" && rule?.fallbackToLegacyOnError === true && request.method === "GET";

    try {
      const response = await this.forward(request, upstream, url);
      if (canFallBack && response.status >= 500) {
        this.log({ route: rule?.name, event: "fallback", status: response.status });
        return this.forward(request, this.legacyUpstream, url);
      }
      this.log({ route: rule?.name ?? "unmatched", target, status: response.status, ms: Date.now() - started });
      return response;
    } catch (error) {
      if (!canFallBack) throw error;
      this.log({ route: rule?.name, event: "fallback", error: String(error) });
      return this.forward(request, this.legacyUpstream, url);
    }
  }

  private forward(request: Request, upstream: string, url: URL): Promise<Response> {
    const destination = new URL(url.pathname + url.search, upstream);
    return fetch(destination, {
      method: request.method,
      headers: request.headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.clone().body,
      // Node's fetch requires this when streaming a request body.
      duplex: "half",
      signal: AbortSignal.timeout(5_000),
    } as RequestInit);
  }
}
```

The routing table is the migration plan, written down. Changing a percentage is a configuration change, not a deployment of either system, and setting it to zero is the rollback.

```typescript
const router = new StranglerRouter(
  [
    {
      name: "catalog-reads",
      methods: ["GET"],
      pathPrefix: "/api/catalog/",
      modernUpstream: "https://catalog.internal.example.com",
      rolloutPercent: 100,
      fallbackToLegacyOnError: true,
    },
    {
      name: "order-history",
      methods: ["GET"],
      pathPrefix: "/api/orders/",
      modernUpstream: "https://orders.internal.example.com",
      rolloutPercent: 25,
      fallbackToLegacyOnError: true,
    },
    // Checkout stays on the monolith until the new order service owns order writes.
  ],
  "https://legacy.internal.example.com",
);

declare function customerIdFromSession(request: Request): string | undefined;

export async function onRequest(request: Request): Promise<Response> {
  return router.handle(request, customerIdFromSession(request));
}
```

Notice the deliberate limits. Only reads fall back to the legacy system on errors, because replaying a write against a second system could charge a card twice. Checkout is not routed at all yet, because order writes still belong to the monolith's database; moving them is a later step that needs the new order service to own order data and to publish changes the monolith still depends on. And the logging per route and target is what lets you compare error rates and latency between old and new before you raise a percentage.

## When to use

- A legacy system that still delivers value must be replaced, and the business cannot pause it for a long rewrite.
- Requests reach the system through an interceptable entry point: HTTP, a message queue, a user interface shell, or a file drop.
- The system can be divided into capabilities that can move one at a time, even if some seams need work first.
- You want to deliver improvements to production continuously during the migration and keep the option to stop.
- Moving from a monolith to services, from one platform or language to another, or from on-premises to the cloud.

## When to not use

- The legacy system is small enough to rewrite and cut over in weeks, with low risk. The interception layer and dual running would cost more than they save.
- There is no way to intercept calls, for example a desktop application with no shared back end. Consider [Branch by Abstraction](../branch-by-abstraction/) inside the codebase instead.
- The data model is so entangled that no capability can be separated without moving nearly all of it. Invest in untangling the data first, or the "incremental" migration becomes a big bang in disguise.
- When nobody will commit to finishing. A strangler migration abandoned halfway leaves you running two systems and a router indefinitely.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Value reaches production early and continuously | Two systems run, and are paid for, for the whole transition |
| Risk is limited to one capability at a time, with fast rollback | Data synchronization between old and new is often the hardest part |
| Legacy behavior is discovered and preserved incrementally | The interception layer adds latency, a failure point, and operational work |
| The migration can pause or stop with a better system than before | Cross-cutting changes must be made in both systems during the transition |
| Learning from early slices improves later ones | Migrations can stall, leaving a permanent hybrid |

The central tension is between the safety of small steps and the cost of living in between. Each slice is low risk, but every month in the hybrid state costs money, attention, and duplicated effort. Successful migrations pick early slices that deliver visible value and teach the team the hard parts (data synchronization above all), keep a visible plan of what remains, and delete legacy code as soon as each slice is done, so the hybrid keeps shrinking.

## Implementation notes

- **Start with the interception layer alone.** Put it in front of the legacy system and route everything to legacy first. That proves the routing, logging, and performance with zero functional change.
- **Choose early slices for learning and value.** Read-heavy, low-risk capabilities with clear boundaries are good first candidates; the most tangled core is usually not.
- **Decide data ownership for each slice.** Exactly one system should own each piece of data at any time. Synchronize copies to the other side, and move ownership explicitly.
- **Protect the new model** with an [Anti-Corruption Layer](../anti-corruption-layer/) wherever it must talk to legacy code or data.
- **Verify before you switch.** Use [Parallel Run](../parallel-run/) or shadow traffic to compare outputs for risky capabilities, and roll out by percentage.
- **Measure per route.** Track error rates, latency, and business metrics per route and per target, and set clear criteria for raising a rollout percentage.
- **Delete aggressively.** Remove migrated code paths and tables from the legacy system as soon as they are unused. Dead legacy code invites accidental use and hides how much is left.
- **Keep event interception in mind.** For systems driven by messages or batch files, the interception layer is a message router or file splitter rather than an HTTP proxy, and the same loop applies.

## Known uses

- Fowler's original article described the approach from Thoughtworks projects, and the firm's later "Patterns of Legacy Displacement" series catalogs it alongside related techniques.
- Sam Newman's *Monolith to Microservices* devotes a chapter to the pattern, with HTTP proxy, message interception, and user interface composition variants.
- Microsoft documents it as the Strangler Fig pattern in the Azure Architecture Center, and AWS describes it in its prescriptive guidance for modernizing legacy applications.
- API gateways and reverse proxies such as NGINX, Envoy, and cloud API gateway services are commonly used as the interception layer.

## Related patterns

- [Branch by Abstraction](../branch-by-abstraction/): the in-codebase counterpart, replacing a component behind an interface when there is no external seam.
- [Parallel Run](../parallel-run/): runs old and new side by side and compares results, a verification step inside a strangler migration.
- [Big Bang Rewrite](../big-bang-rewrite/): the anti-pattern this pattern exists to avoid.
- [Anti-Corruption Layer](../anti-corruption-layer/): keeps legacy models out of new code while both systems coexist.
- [Gateway Routing](../gateway-routing/): the routing mechanism most strangler interception layers are built on.
- [Feature Toggle](../feature-toggle/): drives per-route switches and percentage rollouts.
- [Expand and Contract](../expand-and-contract/): migrates schemas and contracts in compatible steps, often needed alongside.
- [Change Data Capture](../change-data-capture/): streams legacy database changes to new services during the transition.

## References and further reading

- Martin Fowler, "Strangler Fig Application", martinfowler.com, 2004 (renamed 2019). <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Ian Cartwright, Rob Horn, and James Lewis, "Patterns of Legacy Displacement", martinfowler.com. <https://martinfowler.com/articles/patterns-legacy-displacement/>
- Microsoft, "Strangler Fig pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Chris Richardson, "Pattern: Strangler application", microservices.io. <https://microservices.io/patterns/refactoring/strangler-application.html>
- Sam Newman, *Monolith to Microservices*, O'Reilly, 2019. Chapter 3 covers the strangler fig pattern and its variants.
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Techniques for finding seams in legacy code.
- Wikipedia, "Strangler fig pattern". <https://en.wikipedia.org/wiki/Strangler_fig_pattern>
