---
title: Nanoservices
slug: nanoservices
category: anti-patterns
kind: anti-pattern
summary: Services are split so finely that the cost of running, calling, and coordinating each one outweighs the useful work it does.
aliases:
  - Nano-services
  - Function-per-service
tags:
  - microservices
  - distributed-systems
  - service-granularity
  - architecture
related:
  - microservice-architecture
  - distributed-monolith
  - decompose-by-business-capability
  - decompose-by-subdomain
  - modular-monolith
  - bounded-context
  - chatty-i-o
  - database-per-service
---

# Nanoservices

## Summary

Nanoservices are services cut so small that each one does almost nothing on its own. A single business operation, such as pricing a cart, fans out across a dozen network hops, each with its own deployment pipeline, monitoring, and on-call rotation. Arnon Rotem-Gal-Oz, who named the anti-pattern in 2014, defined it crisply: "A nanoservice is a service whose overhead (communications, maintenance, and so on) outweighs its utility." The system pays every cost of a distributed architecture and gets very little of the independence that was supposed to justify it.

## Also known as

Nano-services, function-per-service, or simply "microservices taken too far". Teams also describe the outcome as a service zoo or a death-star diagram, after the dense dependency graphs that some large organizations have published of their own service estates.

## Symptoms

- **Services named after functions, not capabilities.** `tax-rate-service`, `currency-format-service`, `validate-email-service`, `calculate-discount-service`. Each could be a single exported function, and in some cases it literally is one, wrapped in an HTTP server.
- **One request, many hops.** A single user action traverses five, ten, or twenty services in sequence. [Distributed tracing](../distributed-tracing/) views look like staircases.
- **Services that always change together.** A new discount rule needs coordinated releases of the discount, pricing, and cart services. Nobody deploys one of them alone.
- **Infrastructure dwarfs logic.** The Dockerfile, Helm chart, CI pipeline, dashboards, and alert rules for a service are longer than its business code.
- **Chatty, fine-grained APIs.** Callers loop over items and make one remote call per item, the [Chatty I/O](../chatty-i-o/) anti-pattern at the architecture level.
- **Ownership is thin or missing.** There are more services than engineers, so many services have no real owner, only a name in a spreadsheet.
- **Latency budgets consumed by plumbing.** Serialization, TLS (Transport Layer Security) handshakes, service-mesh sidecars, and retries take more time than the computation.

## Causes

- **Treating "micro" as a size target.** The word invites a race to the bottom. Teams equate smaller with better and measure success by service count or lines of code per service, instead of asking whether a service maps to a coherent business capability.
- **Decomposing by technical layer or verb.** Splitting along functions ("validate", "calculate", "format") instead of along [bounded contexts](../bounded-context/) produces services that share a single model and cannot change independently.
- **Copying the shape of large companies.** An organization with fifty engineers adopts the service-per-team-of-two layout that worked at a company with thousands, without the platform investment that made it affordable. This is [Cargo Cult Programming](../cargo-cult-programming/) at the architecture scale.
- **Cheap deployment platforms.** Function-as-a-service platforms and Kubernetes templates make a new service a few minutes of work, so the marginal cost of one more seems zero. The running cost arrives later.
- **Misreading reuse.** "Email validation is used in three places, so it should be a service." Shared logic is far cheaper to share as a library than as a network dependency.
- **Organizational boundaries drawn too small.** Following [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law), very small teams or individual ownership tend to yield very small services.

## Consequences

- **Every call can fail.** Each hop is subject to the [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing): the network is not reliable, latency is not zero, and bandwidth is not infinite. What used to be a function call now needs timeouts, retries, and [circuit breakers](../circuit-breaker/).
- **Compounding latency and availability.** If ten services must all respond, and each is 99.9 percent available, the chain is roughly 99.0 percent available. Latency adds up the same way, and tail latency adds up worse.
- **Consistency becomes a distributed problem.** Data that belongs together is spread across services, so updates that were one database transaction now need a [Saga](../saga/) or accept inconsistency.
- **Operational cost scales with service count.** Every service needs builds, deployments, secrets, dashboards, alerts, dependency upgrades, and security patches. Fowler calls this the [microservice premium](https://martinfowler.com/bliki/MicroservicePremium.html); nanoservices pay it many times over for little return.
- **Change gets harder, not easier.** Because the pieces are not independent, a single feature touches several repositories and needs a choreographed release, which is the defining trait of a [Distributed Monolith](../distributed-monolith/).
- **Debugging spans the whole fleet.** Reproducing a bug may require running fifteen services locally, so developers test against shared environments and learn about breakages late.

## Example

An online store prices a shopping cart. Each step of the calculation lives in its own service, because each step "is a separate concern".

```typescript
interface CartLine { sku: string; quantity: number }
interface PricedCart { subtotalCents: number; discountCents: number; taxCents: number; totalCents: number; display: string }

async function call<T>(service: string, path: string, body: unknown): Promise<T> {
  const res = await fetch(`http://${service}.internal${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(500),
  });
  if (!res.ok) throw new Error(`${service} ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

export async function priceCart(customerId: string, region: string, lines: CartLine[]): Promise<PricedCart> {
  // One remote call per line, just to read a price.
  const prices = await Promise.all(
    lines.map((l) => call<{ unitPriceCents: number }>("unit-price-service", "/price", { sku: l.sku })),
  );

  const { subtotalCents } = await call<{ subtotalCents: number }>("subtotal-service", "/sum", {
    lines: lines.map((l, i) => ({ quantity: l.quantity, unitPriceCents: prices[i].unitPriceCents })),
  });
  const { tier } = await call<{ tier: "standard" | "gold" }>("loyalty-tier-service", "/tier", { customerId });
  const { discountCents } = await call<{ discountCents: number }>("discount-service", "/discount", { subtotalCents, tier });
  const { rate } = await call<{ rate: number }>("tax-rate-service", "/rate", { region });
  const { taxCents } = await call<{ taxCents: number }>("tax-amount-service", "/apply", { amountCents: subtotalCents - discountCents, rate });
  const totalCents = subtotalCents - discountCents + taxCents;
  const { display } = await call<{ display: string }>("currency-format-service", "/format", { cents: totalCents, currency: "USD" });

  return { subtotalCents, discountCents, taxCents, totalCents, display };
}
```

A cart with eight lines makes fourteen network calls, six of them in strict sequence. If any of the seven services is deploying, slow, or misconfigured, checkout fails. Adding a "buy two, get one free" rule means changing the subtotal, discount, and possibly unit-price services in lockstep, because the rule needs quantities and prices together. And `tax-amount-service` is a multiplication behind a load balancer: its availability target, its alerting, and its dependency upgrades all cost real engineering time for one line of arithmetic.

## Refactored solution

Merge the services that share a model and change together into one service aligned with a business capability, here "pricing", and keep the steps as ordinary modules inside it. Draw service boundaries with [Decompose by Business Capability](../decompose-by-business-capability/) or [Decompose by Subdomain](../decompose-by-subdomain/), not by verb. Shared helpers such as currency formatting become a library.

```typescript
// pricing/rules.ts: pure functions, tested without any network.
export type Tier = "standard" | "gold";
export interface PricedLine { sku: string; quantity: number; unitPriceCents: number }

export const subtotal = (lines: PricedLine[]): number =>
  lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

export function discount(subtotalCents: number, tier: Tier): number {
  const loyalty = tier === "gold" ? Math.round(subtotalCents * 0.1) : 0;
  const volume = subtotalCents > 10_000 ? 500 : 0;
  return loyalty + volume;
}

export const tax = (amountCents: number, rate: number): number => Math.round(amountCents * rate);

// pricing/service.ts: the one pricing service owns its data and its rules.
export interface PricingStore {
  unitPrices(skus: string[]): Promise<Map<string, number>>;
  taxRate(region: string): Promise<number>;
}
export interface CustomerDirectory { tier(customerId: string): Promise<Tier> }

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export class PricingService {
  constructor(private readonly store: PricingStore, private readonly customers: CustomerDirectory) {}

  async priceCart(customerId: string, region: string, lines: { sku: string; quantity: number }[]) {
    const [prices, rate, tier] = await Promise.all([
      this.store.unitPrices(lines.map((l) => l.sku)), // one batched query
      this.store.taxRate(region),
      this.customers.tier(customerId), // the only remote call: a different capability
    ]);
    const priced = lines.map((l) => {
      const unitPriceCents = prices.get(l.sku);
      if (unitPriceCents === undefined) throw new Error(`Unknown SKU ${l.sku}`);
      return { ...l, unitPriceCents };
    });
    const subtotalCents = subtotal(priced);
    const discountCents = discount(subtotalCents, tier);
    const taxCents = tax(subtotalCents - discountCents, rate);
    const totalCents = subtotalCents - discountCents + taxCents;
    return { subtotalCents, discountCents, taxCents, totalCents, display: usd.format(totalCents / 100) };
  }
}

// Usage
const pricing = new PricingService(
  {
    unitPrices: async (skus) => new Map(skus.map((s) => [s, 1_500])),
    taxRate: async () => 0.0725,
  },
  { tier: async () => "gold" },
);
pricing.priceCart("cust-42", "US-CA", [{ sku: "MUG-01", quantity: 4 }]).then((p) => console.log(p.display));
```

The fourteen calls become one database round trip and one remote call to the customer capability, which genuinely belongs to another team. A new promotion rule is a change to one function, covered by fast unit tests, shipped in one deployment. Pricing remains an independently deployable service, so you keep the benefits of [Microservice Architecture](../microservice-architecture/) where they matter: separate ownership, separate scaling, and a separate data store per [Database per Service](../database-per-service/).

To get there from an existing nanoservice estate:

1. **Map change coupling.** Look at version-control history and release notes for services that are usually deployed together. Those are merge candidates.
2. **Map runtime coupling.** Use traces to find services that are always called in sequence by the same caller and never by anyone else.
3. **Merge behind the existing API.** Move the code of the small services into the target service as modules, keep the old endpoints as thin forwards for a while, and redirect callers.
4. **Retire the shells.** Once traffic to the old endpoints drops to zero, delete their pipelines, dashboards, and alerts. The savings are real only when the infrastructure is gone too.
5. **Turn generic helpers into libraries.** Formatting, validation, and similar pure utilities ship as versioned packages.

If you are unsure where boundaries belong, a [Modular Monolith](../modular-monolith/) with enforced module boundaries lets you discover them cheaply before you pay for network hops.

## When to use

Very small services are occasionally a sound, deliberate choice:

- **Genuinely independent, event-driven glue.** A function that resizes uploaded images or forwards webhook payloads, with no shared model and no synchronous callers, can be a single tiny deployable without dragging others along.
- **Radically different runtime needs.** A small piece that needs a GPU, a special license, an isolated security zone, or a different scaling profile may justify its own process even if its code is short.
- **Isolation of risky dependencies.** Wrapping a crash-prone native library or an untrusted plugin in its own small service contains its failures.
- **A strong platform makes the overhead negligible.** If your organization already has mature, automated provisioning, observability, and ownership tooling, the break-even size of a service is smaller. It is still not zero.

## When to not use

- **When the pieces share a domain model.** If two services exchange the same entities and change together, they are one service split in half.
- **When calls are synchronous and sequential.** Latency and failure probability compound with every hop on the request path.
- **When you have more services than people to own them.** Unowned services rot, and their dependencies go unpatched.
- **When the domain is new or still shifting.** Boundaries drawn too early and too small are expensive to move, as Fowler argues in [MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html).
- **When "reuse" is the only reason.** Share a library, not a network endpoint.

## Related patterns

- [Microservice Architecture](../microservice-architecture/): the style that nanoservices overshoot; good microservices are sized around business capabilities.
- [Distributed Monolith](../distributed-monolith/): the common destination of nanoservices, where many deployables must still be released together. Nanoservices are about services that are too small; a distributed monolith is about services that are too coupled, and the two often coincide.
- [Decompose by Business Capability](../decompose-by-business-capability/) and [Decompose by Subdomain](../decompose-by-subdomain/): the decomposition strategies that produce sensibly sized services.
- [Bounded Context](../bounded-context/): the domain-driven design boundary that a service should usually match or contain.
- [Modular Monolith](../modular-monolith/): a lower-cost alternative that keeps boundaries without network hops.
- [Chatty I/O](../chatty-i-o/): the performance anti-pattern that fine-grained services almost always produce.
- [Database per Service](../database-per-service/): a good rule that becomes painful when services are too small to own meaningful data.

## References and further reading

- Arnon Rotem-Gal-Oz, "Services, Microservices, Nanoservices: oh my!", blog post, March 2014. The origin of the term and its definition. <https://arnon.me/2014/03/services-microservices-nanoservices/>
- Arnon Rotem-Gal-Oz, *SOA Patterns*, Manning, 2012. Service design patterns and anti-patterns from the service-oriented architecture era.
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, "MicroservicePremium", martinfowler.com, 2015. <https://martinfowler.com/bliki/MicroservicePremium.html>
- Martin Fowler, "MonolithFirst", martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly Media, 2021. Discusses service size, coupling, and when not to split.
- Neal Ford, Mark Richards, Pramod Sadalage, and Zhamak Dehghani, *Software Architecture: The Hard Parts*, O'Reilly Media, 2021. Covers granularity disintegrators and integrators for choosing service size.
- Chris Richardson, "Pattern: Decompose by business capability", microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-business-capability.html>
- Wikipedia, "Fallacies of distributed computing". <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
- Wikipedia, "Microservices". <https://en.wikipedia.org/wiki/Microservices>
