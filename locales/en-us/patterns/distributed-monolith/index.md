---
title: Distributed Monolith
slug: distributed-monolith
category: anti-patterns
kind: anti-pattern
summary: A system split into separately deployed services that are still so tightly coupled they must be changed, tested, and released together.
aliases:
  - Microlith
tags:
  - microservices
  - distributed-systems
  - coupling
  - architecture
  - deployment
related:
  - microservice-architecture
  - modular-monolith
  - shared-database
  - database-per-service
  - nanoservices
  - bounded-context
  - consumer-driven-contracts
  - strangler-fig-application
---

# Distributed Monolith

## Summary

A distributed monolith is a system that has the deployment topology of microservices and the coupling of a monolith. There are many services, each in its own repository and container, but a typical feature still touches five of them, they share a database or a domain-model library, they call each other synchronously in long chains, and they have to be deployed in a coordinated order. You pay every cost of a distributed system (network failures, latency, partial outages, operational overhead) and get none of the main benefit, which is changing and releasing one part independently.

## Also known as

Microlith (informal). Sam Newman discusses the distributed monolith at length in *Monolith to Microservices* and *Building Microservices*, describing it as a system of multiple services where the whole system must be deployed together. Chris Richardson's pattern language on microservices.io addresses the same problem through patterns such as Database per Service and Saga. It is distinct from [Nanoservices](../nanoservices/), which is about services that are too small; a distributed monolith can have services of any size, and is defined by coupling, not granularity.

## Symptoms

- **Lockstep releases.** A "release train" deploys many services together, often in a specific order written in a runbook. Deploying one service alone is considered risky or forbidden.
- **Features cross many services.** Adding a field to the checkout page requires pull requests to the web app, the order service, the pricing service, and the shared models library.
- **A shared database.** Several services read and write the same tables. A schema migration needs every owner to agree. This is the [Shared Database](../shared-database/) integration style, used where [Database per Service](../database-per-service/) was intended.
- **A shared domain library.** A `@company/models` package with `Order`, `Customer`, and `Product` classes that every service imports. Bumping it forces every service to rebuild and redeploy.
- **Long synchronous call chains.** A single user request fans out through six services in sequence. If any one is slow or down, the request fails. Availability multiplies: six services at 99.9% each give at most about 99.4% for the chain.
- **End-to-end test environments as the gate.** Nothing ships until the full integration environment, with every service at the right version, passes a long test suite.
- **Chatty interfaces.** Services ask each other for individual fields one call at a time, a sign that a single cohesive concept was split across a service boundary. See [Chatty I/O](../chatty-i-o/).
- **Outages cascade.** One service failing takes down most of the system, because everything depends on it synchronously.

## Causes

- **Splitting by technical layer.** Services named "data service", "business logic service", and "API service" cut every feature into horizontal slices, so every feature touches all of them.
- **Splitting by entity instead of capability.** A `customer-service`, `product-service`, and `order-service` that each own one table and expose CRUD (create, read, update, delete) endpoints. Every business process needs all of them. Boundaries should follow [Bounded Contexts](../bounded-context/) and business capabilities.
- **Decomposing too early.** Teams start with microservices before they understand the domain, then discover the boundaries are wrong when the cost of moving them is highest. Fowler's "MonolithFirst" argues for starting with a monolith for this reason.
- **Keeping the database.** Code is split but data is not, because untangling the schema is the hardest part. Services remain coupled through tables.
- **Sharing code to avoid duplication.** A shared library of domain types feels like good engineering, but it couples every service to one release cadence. Across services, some duplication is cheaper than shared coupling.
- **Synchronous-by-default integration.** Remote calls written as if they were local function calls, ignoring the [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing).
- **Organization structure.** By [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law), if one team owns all the services, or teams are organized by layer, the services will mirror that and stay entangled.

## Consequences

- **Worse than the monolith it replaced.** A monolith calls functions in memory and can use one transaction. A distributed monolith makes the same calls over the network, with serialization, timeouts, retries, and no shared transaction, and still releases everything together.
- **Slower delivery.** Coordinated releases, cross-team pull requests, and integration environments add lead time to every change. The ability to deploy small changes independently, one of the factors Forsgren, Humble, and Kim associate with high delivery performance, is gone.
- **Lower availability.** Each synchronous hop adds a failure point. Without careful use of [Timeout](../timeout/), [Retry](../retry/), and [Circuit Breaker](../circuit-breaker/), one slow dependency stalls everything.
- **Data consistency problems.** Business transactions that span services need [Saga](../saga/) or compensating logic, but teams in a distributed monolith often fall back on distributed transactions or ignore partial failure.
- **High operational cost.** Many deployables, pipelines, dashboards, and on-call rotations, for a system that behaves as one unit.
- **Hard to reverse.** Merging services back is politically and technically difficult, so the architecture tends to persist.

## Example

An online grocery split its monolith into services by entity. Here is the order service's checkout handler. All services import types from a shared package and call each other synchronously.

```typescript
// Shared across every service, versioned together: "@grocer/models"
export interface Product { id: string; name: string; priceCents: number; taxCategory: "food" | "alcohol" | "general" }
export interface Customer { id: string; tier: "standard" | "plus"; region: string; creditHold: boolean }

// order-service/src/checkout.ts
interface CartLine { productId: string; qty: number }

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} failed with ${res.status}`);
  return (await res.json()) as T;
}

export async function checkout(customerId: string, lines: CartLine[]): Promise<{ orderId: string; totalCents: number }> {
  const customer = await getJson<Customer>(`http://customer-service/customers/${customerId}`);
  if (customer.creditHold) throw new Error("Customer on credit hold");

  let total = 0;
  for (const line of lines) {
    // One call per line, then another per line for tax.
    const product = await getJson<Product>(`http://product-service/products/${line.productId}`);
    const stock = await getJson<{ available: number }>(`http://inventory-service/stock/${line.productId}`);
    if (stock.available < line.qty) throw new Error(`Out of stock: ${product.name}`);
    const tax = await getJson<{ cents: number }>(
      `http://tax-service/tax?category=${product.taxCategory}&region=${customer.region}&amount=${product.priceCents * line.qty}`,
    );
    total += product.priceCents * line.qty + tax.cents;
  }

  // Inventory reservation, payment, and order creation: three services, no shared transaction.
  const res = await fetch("http://inventory-service/reservations", { method: "POST", body: JSON.stringify(lines) });
  if (!res.ok) throw new Error("Reservation failed");
  const payment = await fetch("http://payment-service/charges", { method: "POST", body: JSON.stringify({ customerId, total }) });
  if (!payment.ok) throw new Error("Payment failed"); // reservation is now orphaned
  const order = await getJson<{ orderId: string }>(`http://order-db-service/orders?customer=${customerId}&total=${total}`);
  return { orderId: order.orderId, totalCents: total };
}
```

Count the coupling. A ten-line cart makes over thirty sequential network calls. If the tax service is slow, checkout is slow; if it is down, checkout is down. Adding a `taxCategory` value such as `"tobacco"` means changing `@grocer/models`, then rebuilding and redeploying every service that imports it, in the right order, because older services will reject the new value. A payment failure leaves stock reserved with nobody to release it. And the order service cannot be tested without running five other services. Each service has its own repository and pipeline, yet the system can only be changed as a whole.

## Refactored solution

The goal is independent deployability: any one service can be changed and released without coordinating with others. Getting there usually means redrawing some boundaries and changing how services integrate, not adding infrastructure.

1. **Draw boundaries around business capabilities**, not entities or layers. Checkout (pricing a cart, taking payment, creating an order) is one capability. Tax rules and product prices are data checkout needs; they do not need to be live calls.
2. **Give each service its own data**, following [Database per Service](../database-per-service/). Other services get data through APIs or events, never through shared tables.
3. **Replicate reference data with events.** Instead of asking product-service for every price, the order service keeps a local, read-only copy updated from `ProductPriceChanged` events ([Event-Carried State Transfer](../event-carried-state-transfer/)).
4. **Prefer asynchronous integration for anything that does not need an immediate answer**, and coordinate multi-step business transactions with a [Saga](../saga/), publishing events reliably through a [Transactional Outbox](../transactional-outbox/).
5. **Replace the shared model library with versioned contracts.** Each service owns the shape of its API and events. Consumers parse only what they need, as a [Tolerant Reader](../tolerant-reader/), and [Consumer-Driven Contracts](../consumer-driven-contracts/) test compatibility without an end-to-end environment.

```typescript
// order-service/src/catalog-projection.ts
// Local copy of the product data checkout needs, kept fresh from events.
interface PriceEntry { priceCents: number; taxRateBasisPoints: number; version: number }

// The order service's own reading of the event; unknown fields are ignored.
type ProductPriceChanged = {
  type: "ProductPriceChanged";
  productId: string;
  priceCents: number;
  taxRateBasisPoints: number;
  version: number;
};

export class CatalogProjection {
  private readonly prices = new Map<string, PriceEntry>();

  apply(event: ProductPriceChanged): void {
    const current = this.prices.get(event.productId);
    if (current && current.version >= event.version) return; // idempotent and order-tolerant
    this.prices.set(event.productId, { priceCents: event.priceCents, taxRateBasisPoints: event.taxRateBasisPoints, version: event.version });
  }

  priceOf(productId: string): PriceEntry | undefined {
    return this.prices.get(productId);
  }
}

// order-service/src/checkout.ts
interface CartLine { productId: string; qty: number }
interface OrderPlaced { type: "OrderPlaced"; orderId: string; customerId: string; lines: CartLine[]; totalCents: number }
interface OrderStore {
  // Saves the order and the outgoing event in one local transaction (transactional outbox).
  saveWithEvent(order: { id: string; customerId: string; lines: CartLine[]; totalCents: number; status: "pending" }, event: OrderPlaced): Promise<void>;
}

export class Checkout {
  constructor(private readonly catalog: CatalogProjection, private readonly store: OrderStore) {}

  async place(customerId: string, lines: CartLine[]): Promise<{ orderId: string; totalCents: number }> {
    let total = 0;
    for (const line of lines) {
      const price = this.catalog.priceOf(line.productId);
      if (!price) throw new Error(`Unknown product ${line.productId}`);
      const net = price.priceCents * line.qty;
      total += net + Math.round((net * price.taxRateBasisPoints) / 10_000);
    }
    const orderId = crypto.randomUUID();
    await this.store.saveWithEvent(
      { id: orderId, customerId, lines, totalCents: total, status: "pending" },
      { type: "OrderPlaced", orderId, customerId, lines, totalCents: total },
    );
    // Inventory and payment react to OrderPlaced; a saga marks the order confirmed or canceled.
    return { orderId, totalCents: total };
  }
}

// Usage
const catalog = new CatalogProjection();
catalog.apply({ type: "ProductPriceChanged", productId: "oat-milk-1l", priceCents: 289, taxRateBasisPoints: 0, version: 7 });
catalog.apply({ type: "ProductPriceChanged", productId: "wine-750ml", priceCents: 1_499, taxRateBasisPoints: 1_000, version: 3 });
declare const store: OrderStore;
const result = await new Checkout(catalog, store).place("c-204", [
  { productId: "oat-milk-1l", qty: 2 },
  { productId: "wine-750ml", qty: 1 },
]);
console.log(result.totalCents); // 578 + 1499 + 150 = 2227
```

Checkout now makes no synchronous calls to other services. It works while product, inventory, and payment services are down, and they catch up from events when they recover. The tax rate arrives as data with the price, so the tax team can change rules in their service and publish new values without a coordinated release. Each service defines its own types for the events it reads, so adding a field to `ProductPriceChanged` breaks nobody. Accepting the order as `pending` and confirming it later is a real product decision with user-visible consequences; make it with the business, not only in code.

Sometimes the honest fix is the opposite direction: merge services that always change together back into one, or retreat to a [Modular Monolith](../modular-monolith/) with strong internal boundaries, and extract services later along proven seams with the [Strangler Fig Application](../strangler-fig-application/) approach. Fewer, well-bounded services beat many entangled ones.

## When to use

A coupled multi-service system is occasionally a reasonable, temporary state:

- **Mid-migration from a monolith.** While strangling a monolith, early extracted services may still share a database or need coordinated releases. That is acceptable as a step, provided each step reduces coupling and the end state is planned.
- **Scaling or isolating one hot path.** Deploying the same codebase as separately scaled processes (for example, a web tier and a worker tier) is a legitimate monolith deployment pattern, not a failed microservice design, as long as nobody pretends the parts are independent.
- **Regulatory or security isolation** that requires separate processes, where independent deployability was never a goal and the team owns all parts.

## When to not use

- **When the reason for microservices was independent delivery.** If services must ship together, the architecture has failed its main purpose; either decouple or consolidate.
- **When a small team owns every service.** The coordination cost of many deployables outweighs any benefit; a [Modular Monolith](../modular-monolith/) is simpler.
- **When services share tables.** Shared schema is the strongest coupling there is between services; give data a single owner.
- **When request paths chain synchronous calls through many services.** Availability and latency degrade multiplicatively.
- **When a shared domain-model library is mandatory for every service.** Replace it with per-service contracts and tolerant readers.

## Related patterns

- [Microservice Architecture](../microservice-architecture/): the intended design; a distributed monolith is microservices without the independence.
- [Modular Monolith](../modular-monolith/): the healthy alternative that keeps modular boundaries without network costs, and a good starting point.
- [Shared Database](../shared-database/): the integration style that most often binds a distributed monolith together.
- [Database per Service](../database-per-service/): the data ownership rule that removes the strongest coupling.
- [Nanoservices](../nanoservices/): the related failure of splitting too finely; often a cause of chatty, coupled services, but defined by size rather than coupling.
- [Bounded Context](../bounded-context/): the domain-driven design tool for drawing service boundaries that match business capabilities.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): verifies compatibility between independently released services without lockstep end-to-end testing.
- [Strangler Fig Application](../strangler-fig-application/): the incremental migration approach that avoids building a distributed monolith in one big step.

## References and further reading

- Sam Newman, *Monolith to Microservices: Evolutionary Patterns to Transform Your Monolith*, O'Reilly Media, 2019. Discusses the distributed monolith and how to decompose without creating one. <https://samnewman.io/books/monolith-to-microservices/>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2nd edition, O'Reilly Media, 2021. Coupling types, independent deployability, and information hiding between services. <https://samnewman.io/books/building_microservices_2nd_edition/>
- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018. Database per service, sagas, the transactional outbox, and decomposition by business capability. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Shared database", microservices.io. <https://microservices.io/patterns/data/shared-database.html>
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, "MonolithFirst", martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Nicole Forsgren, Jez Humble, and Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution Press, 2018. Links loosely coupled architecture and independent deployment to delivery performance.
- Matthew Skelton and Manuel Pais, *Team Topologies*, IT Revolution Press, 2019. Aligning team boundaries and service boundaries.
- Wikipedia, "Fallacies of distributed computing". <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
