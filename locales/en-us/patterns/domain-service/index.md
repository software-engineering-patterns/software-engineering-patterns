---
title: Domain Service
slug: domain-service
category: domain-driven-design
kind: pattern
summary: Put a significant domain operation that does not naturally belong to any entity or value object into a stateless service named in the ubiquitous language.
aliases:
  - Service (DDD)
tags:
  - domain-modeling
  - tactical-design
  - business-logic
related:
  - application-service
  - aggregate
  - entity
  - value-object
  - anemic-domain-model
  - service-layer
  - specification
  - pure-fabrication
---

# Domain Service

## Summary

A domain service is a stateless operation in the domain model that expresses a business concept which does not belong to any single [Entity](../entity/) or [Value Object](../value-object/). It is named with a verb or activity from the [Ubiquitous Language](../ubiquitous-language/), takes and returns domain objects, and contains real business logic. It is different from an [Application Service](../application-service/), which orchestrates a use case and holds no business rules.

## Also known as

Service, in Evans's original vocabulary. Because "service" is badly overloaded, most teams say "domain service" to distinguish it from application services, infrastructure services, web services, and microservices.

## Intent

Give important domain behavior that spans several objects, or that does not fit naturally on any of them, an explicit home in the model, without distorting entities with responsibilities they should not have and without leaking the logic out into application code.

## Problem

An online retailer ships from four regional warehouses. When an order is placed, the system must decide which warehouse or warehouses fulfill it. The rules come from the operations team: prefer a single warehouse that can ship everything, because split shipments cost more; among those, choose the one with the lowest shipping cost to the customer's region; if none can ship everything, split the order, filling as much as possible from the cheapest warehouse first; never allocate stock reserved for safety levels.

Where does that logic go? The team tried three places, and each felt wrong.

They first put `allocate()` on `Order`. But then `Order` needed access to every warehouse's stock and the shipping-cost table, which dragged inventory and logistics concepts into the order model and made it impossible to load an order without loading half the warehouse network.

They then put it on `Warehouse`. But allocation is not about one warehouse; it compares all of them. A `Warehouse.allocate(order, otherWarehouses)` method was a confession that the method did not belong there.

Finally they put it in the `PlaceOrderController`, next to the HTTP parsing, the transaction, and the email sending. That worked, until the batch re-allocation job and the customer-service tool each needed the same rules and copied them. Six months later the three copies disagreed about safety stock.

The allocation rules are a real domain concept, one the operations team talks about constantly. They simply do not belong to any one thing.

## Context and forces

- **Some domain operations are activities, not things.** "Allocate," "transfer," "price," "route," and "match" describe processes involving several objects.
- **Forcing behavior onto an entity distorts it.** An entity that reaches out to unrelated objects loses cohesion and gains dependencies.
- **Logic outside the domain layer leaks and duplicates.** Rules in controllers or application services get copied between entry points and drift apart.
- **Services are easy to overuse.** Every method can be moved into a service, which leads straight to an [Anemic Domain Model](../anemic-domain-model/) where entities are data bags.
- **Domain logic should be testable without infrastructure.** Rules buried in code that also does I/O are slow and awkward to test.
- **The language should be visible.** If the experts have a name for the operation, the model should have one too.

## Solution

When a significant process or transformation in the domain is not a natural responsibility of an entity or value object, add an operation to the model as a standalone interface declared as a service. Evans describes three characteristics of a good domain service:

1. The operation relates to a domain concept that is not a natural part of an entity or value object.
2. The interface is defined in terms of other elements of the domain model.
3. The operation is stateless: any client can use any instance, and the service keeps no state between calls (it may, of course, change the state of the domain objects passed to it or produce new ones).

Name the service and its operation after the activity, in the language of the domain: `FulfillmentAllocator.allocate`, `FundsTransfer.transfer`, `PricingPolicy.priceFor`. Make its parameters and results domain objects, not database rows or HTTP requests.

It helps to place the three kinds of service clearly:

- **Domain service**: business rules that span objects. Lives in the domain layer. Example: allocation rules.
- **[Application Service](../application-service/)**: coordinates a use case: loads aggregates through repositories, calls domain objects and domain services, commits the transaction, publishes events. Contains no business rules. Example: `PlaceOrder`. A [Service Layer](../service-layer/) is Fowler's name for a layer of such services.
- **Infrastructure service**: technical capability such as sending email or calling a payment gateway. The domain may define an interface for it, but the implementation lives outside the domain.

The participants are the domain service (stateless, often a plain function or a class with injected read-only policies), the domain objects it takes and returns, and the application service that calls it.

## Structure

```mermaid
flowchart LR
    API[HTTP controller] --> App[PlaceOrder application service]
    App -- "load" --> Repo[(Repositories)]
    App -- "allocate(order, stock, rates)" --> DS[FulfillmentAllocator domain service]
    DS -- "Allocation value" --> App
    App -- "order.assignFulfillment(allocation)" --> Order[Order aggregate]
    App -- "save, publish events" --> Repo
```

The application service does the plumbing: it loads the order, a snapshot of stock levels, and the shipping rate table, then asks the domain service for an allocation. The domain service applies the business rules and returns an `Allocation` value object. The application service hands that value to the `Order` aggregate, which validates and records it, and then saves. Only the domain service knows the allocation rules; only the aggregate guards the order's own invariants.

## Example

```typescript
// Domain values
export type WarehouseId = "east" | "central" | "west" | "south";
export type Region = "NE" | "SE" | "MW" | "SW" | "NW";

export interface OrderLineRequest {
  sku: string;
  quantity: number;
}

export interface StockLevel {
  warehouse: WarehouseId;
  sku: string;
  onHand: number;
  safetyStock: number;
}

export interface ShippingRates {
  costCents(from: WarehouseId, to: Region): number;
}

export interface Shipment {
  warehouse: WarehouseId;
  lines: OrderLineRequest[];
}

export class Allocation {
  constructor(readonly shipments: readonly Shipment[]) {
    if (shipments.length === 0) throw new Error("An allocation needs at least one shipment");
  }
  get isSplit(): boolean {
    return this.shipments.length > 1;
  }
}

export class InsufficientStockError extends Error {
  constructor(readonly shortages: OrderLineRequest[]) {
    super(`Cannot allocate: short on ${shortages.map((s) => `${s.quantity} x ${s.sku}`).join(", ")}`);
    this.name = "InsufficientStockError";
  }
}

// Domain service: stateless, named in the language of the operations team.
export class FulfillmentAllocator {
  constructor(private readonly rates: ShippingRates) {}

  allocate(lines: readonly OrderLineRequest[], destination: Region, stock: readonly StockLevel[]): Allocation {
    const available = this.availability(stock);
    const byCost = [...available.keys()].sort(
      (a, b) => this.rates.costCents(a, destination) - this.rates.costCents(b, destination),
    );

    // Rule 1: prefer the cheapest single warehouse that can ship everything.
    const single = byCost.find((w) => lines.every((l) => (available.get(w)?.get(l.sku) ?? 0) >= l.quantity));
    if (single) return new Allocation([{ warehouse: single, lines: lines.map((l) => ({ ...l })) }]);

    // Rule 2: otherwise split, filling from the cheapest warehouse first.
    const remaining = new Map(lines.map((l) => [l.sku, l.quantity]));
    const shipments: Shipment[] = [];
    for (const warehouse of byCost) {
      const shipmentLines: OrderLineRequest[] = [];
      for (const [sku, needed] of remaining) {
        const take = Math.min(needed, available.get(warehouse)?.get(sku) ?? 0);
        if (take > 0) {
          shipmentLines.push({ sku, quantity: take });
          remaining.set(sku, needed - take);
        }
      }
      if (shipmentLines.length > 0) shipments.push({ warehouse, lines: shipmentLines });
    }

    const shortages = [...remaining].filter(([, qty]) => qty > 0).map(([sku, quantity]) => ({ sku, quantity }));
    if (shortages.length > 0) throw new InsufficientStockError(shortages);
    return new Allocation(shipments);
  }

  // Rule 3: safety stock is never allocatable.
  private availability(stock: readonly StockLevel[]): Map<WarehouseId, Map<string, number>> {
    const result = new Map<WarehouseId, Map<string, number>>();
    for (const level of stock) {
      const free = Math.max(0, level.onHand - level.safetyStock);
      const skus = result.get(level.warehouse) ?? new Map<string, number>();
      skus.set(level.sku, free);
      result.set(level.warehouse, skus);
    }
    return result;
  }
}
```

The `Order` aggregate does not know how allocation works, but it does guard its own rules about accepting one: it must still be awaiting fulfillment, and the allocation must cover exactly what was ordered.

```typescript
export class Order {
  private allocation: Allocation | null = null;

  constructor(
    readonly id: string,
    readonly destination: Region,
    readonly lines: readonly OrderLineRequest[],
  ) {}

  assignFulfillment(allocation: Allocation): void {
    if (this.allocation) throw new Error(`Order ${this.id} is already allocated`);
    const allocated = new Map<string, number>();
    for (const shipment of allocation.shipments) {
      for (const line of shipment.lines) allocated.set(line.sku, (allocated.get(line.sku) ?? 0) + line.quantity);
    }
    const matches = this.lines.length === allocated.size
      && this.lines.every((l) => allocated.get(l.sku) === l.quantity);
    if (!matches) throw new Error(`Allocation does not match order ${this.id}`);
    this.allocation = allocation;
  }
}
```

The application service is thin by design. Everything in it is coordination; nothing in it is a business rule.

```typescript
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
interface StockQuery {
  levelsFor(skus: string[]): Promise<StockLevel[]>;
}

export class AllocateOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly stock: StockQuery,
    private readonly allocator: FulfillmentAllocator,
  ) {}

  async execute(orderId: string): Promise<Allocation> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Unknown order ${orderId}`);
    const levels = await this.stock.levelsFor(order.lines.map((l) => l.sku));
    const allocation = this.allocator.allocate(order.lines, order.destination, levels);
    order.assignFulfillment(allocation);
    await this.orders.save(order);
    return allocation;
  }
}
```

Because the domain service is pure apart from its injected rate table, its tests need no database, no mocks of repositories, and no clock:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const rates: ShippingRates = {
  costCents: (from, to) => ({ east: { NE: 500 }, central: { NE: 900 } } as Record<string, Record<string, number>>)[from]?.[to] ?? 1_500,
};
const allocator = new FulfillmentAllocator(rates);

test("prefers one warehouse that can ship everything, even if not the cheapest", () => {
  const allocation = allocator.allocate(
    [{ sku: "LAMP-01", quantity: 2 }, { sku: "SHADE-07", quantity: 1 }],
    "NE",
    [
      { warehouse: "east", sku: "LAMP-01", onHand: 5, safetyStock: 1 },
      { warehouse: "east", sku: "SHADE-07", onHand: 1, safetyStock: 1 }, // only safety stock left
      { warehouse: "central", sku: "LAMP-01", onHand: 8, safetyStock: 2 },
      { warehouse: "central", sku: "SHADE-07", onHand: 4, safetyStock: 1 },
    ],
  );
  assert.equal(allocation.isSplit, false);
  assert.equal(allocation.shipments[0]?.warehouse, "central");
});
```

Notice the result: east is cheaper, but its last shade is safety stock, so the allocator chooses central to avoid a split. That rule now lives in exactly one place, and the batch job and the customer-service tool call the same `FulfillmentAllocator`.

## When to use

- A business operation involves several entities or aggregates and does not naturally belong to any one of them (allocation, matching, transfer between accounts, routing, pricing across a basket).
- Domain experts name the operation as an activity in its own right.
- Putting the behavior on an entity would force that entity to depend on objects outside its natural responsibility.
- The same rules are needed from several entry points (API, batch job, admin tool) and are drifting apart in application code.
- A calculation needs read-only reference data, such as rate tables or policies, that should not be part of any entity's state.

## When to not use

- When the behavior belongs to one entity or value object. If a method only reads and changes one object's data, put it there, and keep that object rich. Reaching for services first produces an [Anemic Domain Model](../anemic-domain-model/).
- For use-case orchestration, transactions, security, and I/O. That is an [Application Service](../application-service/), even if it is called `OrderService`.
- For technical capabilities (sending email, calling a payment provider). Those are infrastructure services behind interfaces.
- As a place to bypass an aggregate's invariants by changing its internals from outside. A domain service calls aggregate methods; it does not reach past them.
- When the operation is a reusable rule about whether something qualifies; a [Specification](../specification/) may express it more precisely.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Gives cross-object business rules a single, named home | Easy to overuse, draining behavior from entities |
| Keeps entities cohesive and free of unrelated dependencies | "Service" naming confuses domain, application, and infrastructure roles |
| Stateless and pure, so fast and simple to test | Logic split between services and entities can be harder to find |
| Reusable across use cases and entry points | Services that grow into "managers" become procedural code |
| Makes a domain activity visible in the language | Needs discipline to keep I/O and orchestration out |

The central tension is between a rich model and a convenient one. Domain services are a legitimate part of a rich model when the concept really is an activity spanning objects. They are also the most common escape hatch toward procedural code, because any method can be moved into one. A useful test: if you can explain the operation to a domain expert as "the X does Y," it belongs on X; if the explanation is "we Y, considering these X's and Z's," it is likely a domain service.

## Implementation notes

- **Keep it stateless.** Inject only read-only collaborators such as policies and rate tables. Do not cache per-request data in fields.
- **Prefer pure functions where you can.** Have the application service load data and pass it in, so the domain service does no I/O. If the service must query (for example, to check uniqueness), depend on an interface defined in the domain.
- **Return values, then let aggregates apply them.** Returning an `Allocation` that the `Order` accepts keeps each aggregate in charge of its own invariants.
- **Respect aggregate boundaries.** A domain service that modifies two aggregates in one transaction undermines the [Aggregate](../aggregate/) rules. If both must change, prefer events and eventual consistency, unless the experts insist on atomicity and the aggregates share a store.
- **Name it for the activity.** `FulfillmentAllocator`, `TransferFunds`, `PremiumCalculator`; not `OrderManager` or `OrderHelper`.
- **Functions are fine.** In TypeScript, a module exporting an `allocate` function is a perfectly good domain service; a class is useful mainly for injecting policies.
- **Relation to GRASP.** A domain service is often a [Pure Fabrication](../pure-fabrication/) in the domain layer, justified because the experts actually talk about the activity.

## Known uses

- Evans's *Domain-Driven Design* uses a funds transfer between accounts and a cargo routing service as examples of domain services.
- Vernon's *Implementing Domain-Driven Design* dedicates a chapter to services and shows domain services for authentication and calculations, separating them from application services.
- Microsoft's .NET microservices guidance distinguishes domain services from application services in its layered DDD microservice design.

## Related patterns

- [Application Service](../application-service/): orchestrates use cases and calls domain services; holds no business rules.
- [Service Layer](../service-layer/): Fowler's application-boundary layer, which corresponds to application services rather than domain services.
- [Aggregate](../aggregate/): domain services work with aggregates through their public methods and respect their boundaries.
- [Entity](../entity/) and [Value Object](../value-object/): the default homes for behavior; use a service only when neither fits.
- [Anemic Domain Model](../anemic-domain-model/): the anti-pattern that results from moving all behavior into services.
- [Specification](../specification/): an alternative for encapsulating a reusable business rule or selection criterion.
- [Pure Fabrication](../pure-fabrication/): the GRASP principle for inventing a class that is not a domain concept; a domain service is the domain-language version.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 5, "A Model Expressed in Software". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 7, "Services". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, "AnemicDomainModel", martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002 (Service Layer).
- Microsoft, "Design a microservice domain model", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft, "Using tactical DDD to design microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Scott Millett and Nick Tune, *Patterns, Principles, and Practices of Domain-Driven Design*, Wrox, 2015. <https://www.wiley.com/en-us/Patterns%2C+Principles%2C+and+Practices+of+Domain+Driven+Design-p-9781118714706>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021.
