---
title: Decompose by Business Capability
slug: decompose-by-business-capability
category: microservices
kind: pattern
summary: Draw service boundaries around the business capabilities of the organization, so that each service owns one stable thing the business does.
aliases:
  - Capability-Based Decomposition
  - Business Capability Alignment
tags:
  - microservices
  - decomposition
  - architecture
  - business-architecture
related:
  - decompose-by-subdomain
  - service-per-team
  - microservice-architecture
  - database-per-service
  - conways-law
  - modular-monolith
  - strangler-fig-application
  - distributed-monolith
---

# Decompose by Business Capability

## Summary

Decompose by business capability means you find services by asking "what does this business do?" rather than "what does this code do?". Each service implements one business capability, such as order management, inventory, or payments, and owns its data and behavior. Because capabilities change far less often than processes, org charts, or technology, the resulting boundaries tend to stay put.

## Also known as

Capability-based decomposition, business capability alignment. Lewis and Fowler describe the same idea as "organized around business capabilities" in their 2014 description of microservices.

## Intent

Give a [Microservice Architecture](../microservice-architecture/) stable, cohesive, loosely coupled service boundaries by deriving them from the business capability model, so that most business changes land inside a single service owned by a single team.

## Problem

An online retailer has a monolith of 600,000 lines and wants to split it into microservices. The first proposal comes from the codebase: a "database service", a "notification service", a "validation service", and a "UI service". Each one is a technical layer. Shipping a feature as simple as "let customers choose a delivery time slot" now requires changes in the UI service, the validation service, the database service, and probably the notification service, coordinated across four teams and released together. The architecture went distributed, but every change still touches everything. That is a [Distributed Monolith](../distributed-monolith/).

The second proposal comes from the current process: one service per step in the checkout flow. That looks business-oriented, but processes change constantly. When the retailer adds click-and-collect, the "delivery step service" no longer makes sense, and responsibilities get reshuffled across services that were never designed to share them.

You need boundaries that follow something in the business that rarely changes, so that each service is about one thing, changes for one set of reasons, and can be owned by one team.

## Context and forces

- **Cohesion.** Things that change together should live together, which is the [Common Closure Principle](../common-closure-principle/) applied to services.
- **Loose coupling.** Each service should be able to change and deploy without coordinating with others.
- **Stability.** Boundaries are expensive to move once they have their own databases, APIs, and teams.
- **Team ownership.** Services should be small enough for one team to understand fully, and team structure tends to mirror system structure ([Conway's Law](../conways-law/)).
- **Business alignment.** Product managers and engineers should be able to talk about the same units.
- **Data ownership.** Each service needs a clear answer to "who is the source of truth for this data?".

## Solution

Model the [business capabilities](https://en.wikipedia.org/wiki/Capability_management_in_business) of the organization and create one service per capability. A business capability is something a business does to generate value: what it does, not how it does it or who does it. Capabilities are usually named as nouns or noun phrases: "Product Catalog Management", "Inventory Management", "Order Management", "Payment Processing", "Shipment Delivery", "Customer Support".

Capabilities form a hierarchy. "Supplier Management" breaks down into "Supplier Onboarding", "Purchase Ordering", and "Supplier Invoicing". You pick the level of the hierarchy that gives services of a sensible size, often the second or third level, and you are free to split a capability later if it grows too big for one team.

The participants are:

- **Capability map**: a hierarchical model of what the business does, built with business stakeholders. It is a [business architecture](https://en.wikipedia.org/wiki/Business_architecture) artifact, independent of software.
- **Service**: implements one capability (or one sub-capability). It owns the capability's data in its own store, per [Database per Service](../database-per-service/), and exposes an API shaped by the capability.
- **Team**: owns one or more capability-aligned services end to end.
- **Collaborations**: business processes that span capabilities, implemented as API calls, events, or sagas between services.

The crucial shift is that a business process such as "place order" stops being a service. It becomes a collaboration between the Order, Inventory, Payment, and Shipping services, each doing its own part.

## Structure

```mermaid
flowchart TB
    subgraph Map[Business capability map]
        C1[Product Catalog Management]
        C2[Inventory Management]
        C3[Order Management]
        C4[Payment Processing]
        C5[Shipment Delivery]
    end
    C1 --> S1[Catalog service]
    C2 --> S2[Inventory service]
    C3 --> S3[Order service]
    C4 --> S4[Payment service]
    C5 --> S5[Shipping service]
    S3 -- reserve stock --> S2
    S3 -- authorize payment --> S4
    S3 -- OrderPlaced event --> S5
```

The capability map comes first and exists independently of software. Each capability, at the chosen level, maps to one service that owns its data. Cross-capability processes such as order placement show up as arrows between services: the Order service coordinates, while Inventory, Payment, and Shipping each make their own decisions about their own data.

## Example

Decomposition is a design activity, but you can encode its result and keep it honest. The TypeScript below describes the capability map, declares which service implements which capability, and checks two rules in continuous integration: every capability has exactly one owning service, and no service reaches into another capability's data. Then it shows the service contracts that fall out of the decomposition.

```typescript
type CapabilityId =
  | "catalog" | "inventory" | "orders" | "payments" | "shipping";

interface Capability {
  id: CapabilityId;
  name: string;
  owns: readonly string[]; // business entities this capability is the source of truth for
}

interface ServiceDeclaration {
  name: string;
  implements: readonly CapabilityId[];
  readsTablesOf: readonly CapabilityId[]; // detected by a schema-access scan
}

const capabilities: readonly Capability[] = [
  { id: "catalog", name: "Product Catalog Management", owns: ["Product", "Category"] },
  { id: "inventory", name: "Inventory Management", owns: ["StockLevel", "Reservation"] },
  { id: "orders", name: "Order Management", owns: ["Order", "OrderLine"] },
  { id: "payments", name: "Payment Processing", owns: ["Payment", "Refund"] },
  { id: "shipping", name: "Shipment Delivery", owns: ["Shipment", "Parcel"] },
];

export function checkDecomposition(
  caps: readonly Capability[],
  services: readonly ServiceDeclaration[],
): string[] {
  const problems: string[] = [];
  for (const cap of caps) {
    const owners = services.filter((s) => s.implements.includes(cap.id));
    if (owners.length !== 1) {
      problems.push(`${cap.name} is implemented by ${owners.length} services`);
    }
  }
  for (const service of services) {
    if (service.implements.length > 1) {
      problems.push(`${service.name} spans ${service.implements.join(", ")}; consider splitting`);
    }
    for (const foreign of service.readsTablesOf) {
      if (!service.implements.includes(foreign)) {
        problems.push(`${service.name} reads ${foreign} data directly; call its API instead`);
      }
    }
  }
  return problems;
}

// Contracts that follow from the decomposition: each speaks its own capability's language.
export interface InventoryApi {
  reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<
    { status: "reserved"; reservationId: string } | { status: "insufficient"; skus: string[] }
  >;
  release(reservationId: string): Promise<void>;
}

export interface PaymentApi {
  authorize(orderId: string, amountCents: number, currency: string): Promise<
    { status: "authorized"; paymentId: string } | { status: "declined"; reason: string }
  >;
}

export class PlaceOrderHandler {
  constructor(
    private readonly inventory: InventoryApi,
    private readonly payments: PaymentApi,
    private readonly orders: { save(order: { id: string; status: string }): Promise<void> },
  ) {}

  async handle(orderId: string, lines: { sku: string; quantity: number }[], totalCents: number) {
    const stock = await this.inventory.reserve(orderId, lines);
    if (stock.status === "insufficient") return { ok: false, reason: `out of stock: ${stock.skus}` };

    const payment = await this.payments.authorize(orderId, totalCents, "USD");
    if (payment.status === "declined") {
      await this.inventory.release(stock.reservationId); // compensate
      return { ok: false, reason: payment.reason };
    }
    await this.orders.save({ id: orderId, status: "placed" });
    return { ok: true };
  }
}

// In CI:
const problems = checkDecomposition(capabilities, [
  { name: "catalog-service", implements: ["catalog"], readsTablesOf: ["catalog"] },
  { name: "inventory-service", implements: ["inventory"], readsTablesOf: ["inventory"] },
  { name: "order-service", implements: ["orders"], readsTablesOf: ["orders", "inventory"] },
  { name: "payment-service", implements: ["payments"], readsTablesOf: ["payments"] },
  { name: "shipping-service", implements: ["shipping"], readsTablesOf: ["shipping"] },
]);
if (problems.length > 0) throw new Error(problems.join("\n"));
// Fails: "order-service reads inventory data directly; call its API instead"
```

The order service owns orders and nothing else. To check stock it calls the inventory capability through its API, and the check catches the shortcut of reading the inventory tables directly, which is how capability boundaries quietly erode. The place-order logic is a collaboration, with a compensating action when payment fails. For longer processes that collaboration grows into a [Saga](../saga/).

## When to use

- You are designing a new microservice architecture, or splitting a monolith, and need a defensible first cut at service boundaries.
- The organization already has, or can quickly produce, a business capability map (common in enterprises with a business architecture practice).
- You want services and teams aligned with how business stakeholders think, so that product conversations map onto services.
- Business processes change often, and you want boundaries that survive process redesigns.
- Several teams need to work in parallel with minimal coordination.

## When to not use

- The business is young and still discovering what it does. Capabilities are not stable yet; start with a [Modular Monolith](../modular-monolith/) and extract services later.
- The system is small enough for one team. Splitting five capabilities into five services for six engineers mostly buys operational overhead.
- The hard part of the domain is a complex model that crosses capability names, such as pricing rules used everywhere. [Decompose by Subdomain](../decompose-by-subdomain/), with its focus on models and language, fits better.
- The capability map was produced by a consultant and nobody in the business recognizes it. A map that does not reflect reality gives you arbitrary boundaries with official-looking labels.
- You need boundaries for technical reasons (a hardware integration, an isolated security zone). Those are legitimate, but they are not capabilities.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Boundaries are stable because capabilities change slowly | Building a good capability map takes time and business involvement |
| Services are cohesive: most changes land in one service | Capability names can hide very different internal models; one capability may still need splitting |
| Maps naturally to team ownership and to business conversations | Business processes span services, so you need sagas, events, and careful API design |
| Encourages each service to own its data | Some data (customer, product) is referenced by nearly every capability, which tempts teams to share it |
| Survives reorganizations and process redesigns better than process-based splits | Choosing the right level of the capability hierarchy is a judgment call with no formula |

The central tension is between stability and fidelity. Capabilities are stable because they are abstract: "Order Management" will exist as long as the business sells things. The same abstraction can hide the interesting part. Two capabilities can share a model so intricate that splitting them makes every change a distributed one, and one capability can hide two very different models. Use the capability map for the first cut, then test each boundary against real change history and domain models, and adjust.

## Implementation notes

- **Build the map with the business.** Capability workshops with product owners and operations people beat a map drawn by architects alone.
- **Name capabilities by what, not how.** "Payment Processing", not "Stripe Integration". "Shipment Delivery", not "Warehouse Batch Job".
- **Start coarse.** Pick the higher level of the hierarchy first. Splitting a service later is easier than merging two services whose data has diverged.
- **Assign every entity one owner.** When two capabilities claim the same entity, they usually mean different things by it (a product in the catalog versus a stock-keeping unit in inventory). Give each its own model and share only identifiers.
- **Mine your change history.** Files and tables that change together in the same commits belong in the same service. Use version control data to validate the proposed split.
- **Extract incrementally.** Use the [Strangler Fig Application](../strangler-fig-application/) approach to move one capability at a time out of a monolith.
- **Watch for chatty boundaries.** If two services call each other on nearly every request, the boundary is probably in the wrong place.

## Known uses

- Amazon's well-documented move from a monolithic retail application to services owned by small teams is widely cited as the canonical example of capability-aligned services.
- Lewis and Fowler's 2014 article on microservices lists "organized around business capabilities" as a defining characteristic and uses it to explain team structure.
- Chris Richardson's FTGO (Food to Go) reference application in *Microservices Patterns* derives its Order, Kitchen, Delivery, and Accounting services from a business capability analysis.
- Business architecture frameworks such as the Business Architecture Guild's BIZBOK Guide and The Open Group's TOGAF treat capability maps as a core artifact, which makes them available input for service design in many enterprises.

## Related patterns

- [Decompose by Subdomain](../decompose-by-subdomain/): the domain-driven design alternative. It starts from domain models and language rather than a capability map; the two often produce similar boundaries and are best used together.
- [Service per Team](../service-per-team/): assigns each capability-aligned service to one team.
- [Database per Service](../database-per-service/): gives each capability its own data, which is what makes the boundary real.
- [Conway's Law](../conways-law/): explains why team structure and service boundaries must agree.
- [Modular Monolith](../modular-monolith/): the same capability boundaries, enforced as modules inside one deployable.
- [Strangler Fig Application](../strangler-fig-application/): the usual way to extract capabilities from an existing system.
- [Distributed Monolith](../distributed-monolith/): the anti-pattern you get when boundaries follow technical layers instead.
- [Saga](../saga/): implements business processes that span capability services.

## References and further reading

- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 2, "Decomposition strategies". <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Decompose by business capability", microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-business-capability.html>
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Zhamak Dehghani, "How to break a Monolith into Microservices", martinfowler.com, 2018. <https://martinfowler.com/articles/break-monolith-into-microservices.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021.
- Ulrich Homann, "A Business-Oriented Foundation for Service Orientation", Microsoft, 2006.
- Microsoft, "Using domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Wikipedia, "Capability management in business". <https://en.wikipedia.org/wiki/Capability_management_in_business>
- Wikipedia, "Business architecture". <https://en.wikipedia.org/wiki/Business_architecture>
