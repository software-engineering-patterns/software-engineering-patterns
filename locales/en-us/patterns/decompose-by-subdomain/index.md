---
title: Decompose by Subdomain
slug: decompose-by-subdomain
category: microservices
kind: pattern
summary: Draw service boundaries around the subdomains and bounded contexts found through domain-driven design, so that each service owns one consistent domain model.
aliases:
  - Bounded-Context Decomposition
  - DDD Decomposition
tags:
  - microservices
  - decomposition
  - domain-driven-design
  - architecture
related:
  - bounded-context
  - decompose-by-business-capability
  - core-domain
  - context-map
  - ubiquitous-language
  - anti-corruption-layer
  - database-per-service
  - service-per-team
---

# Decompose by Subdomain

## Summary

Decompose by subdomain applies [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design) (DDD) to service boundaries. You split the business domain into subdomains, classify each as core, supporting, or generic, model each with its own [Bounded Context](../bounded-context/), and implement each bounded context as a service. The boundary follows where a domain model and its language stay consistent, so each service has one coherent model instead of a compromise shared with everyone.

## Also known as

Bounded-context decomposition, DDD decomposition.

## Intent

Find service boundaries where domain models naturally separate, so that each service owns one model with one [Ubiquitous Language](../ubiquitous-language/), and invest design effort where the business actually competes.

## Problem

A food delivery company has one `Order` class in its monolith. Customer-facing code uses it for the basket, prices, and promotions. The kitchen uses it for preparation tickets and timing. The courier dispatch code uses it for pickup and drop-off locations. Finance uses it for commission and tax. The class has 70 fields, half of them nullable because they only make sense in one phase, and a status enum with 23 values that no single person can explain.

When the team tries to split this into microservices by business capability, it gets an "Order Management" service and is right back where it started: one service holding a single, overloaded model that four groups of people change for four different reasons. The word "order" is not the problem. The problem is that the kitchen, the courier, and the accountant mean different things by it, and forcing one model to serve them all couples every change to every other.

You need a way to find boundaries at the places where meaning changes, and a way to decide which of those areas deserve your best people and your most careful design.

## Context and forces

- **One model per meaning.** A model that tries to serve every use becomes vague and fragile. Separate models drift less when they have separate owners.
- **Language tracks boundaries.** When the same word means different things to different groups, that is usually a boundary.
- **Limited design capacity.** You cannot model everything carefully. Effort should go where the business differentiates.
- **Service autonomy.** Services should change, deploy, and store data independently.
- **Collaboration overhead.** Every boundary adds translation, integration, and eventual consistency.
- **Learning takes time.** Domain understanding improves as you build, so first boundaries are rarely perfect.

## Solution

Analyze the problem space, then design the solution space.

In the **problem space**, divide the domain into subdomains: areas of the business with their own purpose and expertise. DDD classifies them:

- **Core subdomain**: where the business competes and differentiates. For the delivery company, dispatch optimization (matching couriers to orders) is core. Build it in-house with your strongest team; see [Core Domain](../core-domain/).
- **Supporting subdomain**: necessary and specific to the business, but not a differentiator, such as restaurant onboarding. Build it simply.
- **Generic subdomain**: solved problems every business has, such as payments, identity, or email. Buy or adopt an existing product.

In the **solution space**, model each subdomain with a bounded context: an explicit boundary inside which one model and one language apply consistently. Implement each bounded context as a service, with its own data store per [Database per Service](../database-per-service/). Where contexts collaborate, describe the relationship explicitly in a [Context Map](../context-map/): who is upstream, who conforms, and where an [Anti-Corruption Layer](../anti-corruption-layer/) translates.

The participants are:

- **Subdomain**: a part of the problem space, classified as core, supporting, or generic.
- **Bounded context**: the solution-space boundary of one model; ideally one per subdomain.
- **Service**: the deployable unit implementing a bounded context. A large context may be split into a few services, but one service should not span contexts.
- **Context map**: the documented relationships and translations between contexts.
- **Domain experts**: the people whose language defines each context's model.

The difference from [Decompose by Business Capability](../decompose-by-business-capability/) is the starting point. Capability decomposition starts from a business architecture map of what the organization does. Subdomain decomposition starts from models and language, and from the question of where the business competes. In practice the boundaries often coincide; where they differ, the subdomain view usually exposes a model that a capability name hid.

## Structure

```mermaid
flowchart LR
    subgraph Core
        D[Dispatch context: Delivery, Courier]
    end
    subgraph Supporting
        K[Kitchen context: Ticket, PrepTime]
        O[Ordering context: Basket, Order]
    end
    subgraph Generic
        P[Payments context: wraps external provider]
    end
    O -- OrderPlaced event --> K
    O -- OrderPlaced event --> D
    K -- TicketReady event --> D
    O -- via anti-corruption layer --> P
```

Each box is a bounded context implemented as a service, grouped by subdomain type. The Ordering context publishes `OrderPlaced`; Kitchen and Dispatch each translate it into their own model (a ticket, a delivery). Payments is generic, backed by an external provider, and the Ordering context reaches it through an anti-corruption layer so that the provider's model does not leak inward.

## Example

The single `Order` class becomes three models in three services. Each context keeps only what it needs and translates the shared event into its own language.

```typescript
// Published language: the event contract shared between contexts.
export interface OrderPlaced {
  type: "OrderPlaced";
  orderId: string;
  restaurantId: string;
  items: { menuItemId: string; name: string; quantity: number }[];
  deliveryAddress: { lat: number; lng: number; line1: string };
  placedAt: string; // ISO 8601
}

// Kitchen context: an order is a ticket to prepare.
namespace Kitchen {
  export type TicketState = "accepted" | "preparing" | "ready";

  export class Ticket {
    private state: TicketState = "accepted";
    constructor(
      readonly ticketId: string,
      readonly restaurantId: string,
      readonly lines: readonly { name: string; quantity: number }[],
      readonly readyBy: Date,
    ) {}

    startPreparing(): void {
      if (this.state !== "accepted") throw new Error(`cannot start a ${this.state} ticket`);
      this.state = "preparing";
    }
    markReady(): void {
      if (this.state !== "preparing") throw new Error("ticket is not being prepared");
      this.state = "ready";
    }
  }

  export function onOrderPlaced(event: OrderPlaced, prepMinutes: number): Ticket {
    const readyBy = new Date(Date.parse(event.placedAt) + prepMinutes * 60_000);
    return new Ticket(
      `ticket-${event.orderId}`,
      event.restaurantId,
      event.items.map(({ name, quantity }) => ({ name, quantity })),
      readyBy,
    );
  }
}

// Dispatch context (core): an order is a delivery to assign to a courier.
namespace Dispatch {
  export interface Location { lat: number; lng: number }
  export interface Courier { courierId: string; location: Location; available: boolean }

  export class Delivery {
    courierId?: string;
    constructor(
      readonly deliveryId: string,
      readonly pickup: Location,
      readonly dropOff: Location,
    ) {}

    assign(candidates: readonly Courier[]): Courier {
      const best = candidates
        .filter((c) => c.available)
        .sort((a, b) => distanceKm(a.location, this.pickup) - distanceKm(b.location, this.pickup))[0];
      if (!best) throw new Error(`no courier available for ${this.deliveryId}`);
      this.courierId = best.courierId;
      return best;
    }
  }

  export function onOrderPlaced(event: OrderPlaced, restaurantLocation: Location): Delivery {
    const { lat, lng } = event.deliveryAddress;
    return new Delivery(`delivery-${event.orderId}`, restaurantLocation, { lat, lng });
  }

  function distanceKm(a: Location, b: Location): number {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
}

// Usage: each service subscribes to the same event and builds its own model.
const event: OrderPlaced = {
  type: "OrderPlaced",
  orderId: "o-1042",
  restaurantId: "r-17",
  items: [{ menuItemId: "m-3", name: "Pad Thai", quantity: 2 }],
  deliveryAddress: { lat: 52.3702, lng: 4.8952, line1: "Damrak 1" },
  placedAt: new Date().toISOString(),
};

const ticket = Kitchen.onOrderPlaced(event, 15);
ticket.startPreparing();

const delivery = Dispatch.onOrderPlaced(event, { lat: 52.3676, lng: 4.9041 });
delivery.assign([
  { courierId: "c-1", location: { lat: 52.36, lng: 4.9 }, available: true },
  { courierId: "c-2", location: { lat: 52.39, lng: 4.88 }, available: true },
]);
```

In real code each namespace is a separate service with its own repository and database; namespaces keep the example in one listing. The kitchen never sees coordinates and the dispatcher never sees menu items. Each model enforces its own rules (a ticket cannot be marked ready before preparation starts), and the only coupling is the published `OrderPlaced` contract. Notice where the sophistication lives: dispatch, the core subdomain, is where you would invest in real routing and optimization, while the kitchen model stays deliberately simple.

## When to use

- The domain is complex, and the same terms mean different things to different groups of experts.
- You have access to domain experts and can afford collaborative modeling, such as event storming workshops.
- You need to decide where to invest engineering effort, and the core, supporting, and generic classification gives a clear answer.
- A capability-based split produced a service whose model is still overloaded.
- You are already using DDD tactical patterns ([Aggregate](../aggregate/), [Domain Event](../domain-event/)) inside services and want the boundaries to match.

## When to not use

- The domain is simple CRUD (create, read, update, delete) with little behavior. Subdomain analysis adds ceremony without revealing much.
- Nobody with real domain knowledge is available. Bounded contexts guessed by engineers alone tend to mirror the database schema.
- A credible business capability map already exists and the domain models are straightforward. [Decompose by Business Capability](../decompose-by-business-capability/) gets you there faster.
- The product is early and the domain poorly understood. Start with modules in a [Modular Monolith](../modular-monolith/), where moving a boundary is a refactoring, not a migration.
- You are tempted to make every [Aggregate](../aggregate/) a service. Aggregates are consistency boundaries inside a context, far too small to be services on their own (see [Nanoservices](../nanoservices/)).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each service has one coherent model and language | Requires domain expertise and modeling skill that many teams lack |
| Boundaries fall where meanings change, which minimizes cross-service changes | Translating between models adds code, events, and eventual consistency |
| Core, supporting, and generic classification focuses effort and build-versus-buy decisions | Early boundaries are often wrong and expensive to move once data is split |
| Context maps make integration relationships explicit | DDD vocabulary can turn into jargon that excludes the business people it should include |
| Works well with event-driven integration and DDD tactical patterns | Overenthusiastic teams produce too many tiny contexts |

The central tension is between model purity and integration cost. Every new bounded context gives you a cleaner model and a new translation to maintain. Split where language and rules really diverge, and accept some duplication of data (an order ID, an address) across contexts as the price of independence. When two contexts translate every field one to one and change in lockstep, they are probably one context.

## Implementation notes

- **Listen for language.** Run event storming or similar workshops and note where experts use the same word differently or different words for the same thing. Those are candidate boundaries.
- **Map before you split.** Draw the [Context Map](../context-map/) of the current system, including the monolith's implicit contexts, before designing the target.
- **Share identifiers, not models.** Contexts refer to each other's entities by ID and copy only the attributes they need.
- **Use published contracts.** Define integration events and APIs as a published language, versioned and consumer-tested (see [Consumer-Driven Contracts](../consumer-driven-contracts/)).
- **Buy generic subdomains.** Payments, identity, and notifications are rarely worth building. Wrap the product behind an [Anti-Corruption Layer](../anti-corruption-layer/).
- **Keep the core small and well staffed.** Assign the most experienced engineers to the core subdomain, and resist moving generic concerns into it.
- **Revisit boundaries.** As the domain evolves, contexts may merge or split. Plan for it instead of treating the first map as permanent.

## Known uses

- Chris Richardson's FTGO example in *Microservices Patterns* identifies subdomains such as order taking, kitchen management, delivery, and accounting, and maps them to services.
- Microsoft's Azure Architecture Center guidance on designing microservices walks through domain analysis of a drone delivery application, from subdomains to bounded contexts to services.
- Vaughn Vernon's *Implementing Domain-Driven Design* works through subdomain and context mapping on a multi-context sample application.

## Related patterns

- [Bounded Context](../bounded-context/): the DDD building block this pattern turns into services.
- [Decompose by Business Capability](../decompose-by-business-capability/): the sibling strategy based on a capability map; often used first, then refined with subdomain analysis.
- [Core Domain](../core-domain/): the subdomain classification that decides where to invest.
- [Context Map](../context-map/): documents how the resulting services relate.
- [Ubiquitous Language](../ubiquitous-language/): the shared language whose boundaries reveal contexts.
- [Anti-Corruption Layer](../anti-corruption-layer/): protects a context's model from upstream or external models.
- [Database per Service](../database-per-service/): keeps each context's model in its own store.
- [Service per Team](../service-per-team/): gives each context a single owning team.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Eric Evans, *Domain-Driven Design Reference*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013.
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021.
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 2, "Decomposition strategies". <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Decompose by subdomain", microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- Martin Fowler, "BoundedContext", martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Microsoft, "Using domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Microsoft, "Identify domain-model boundaries for each microservice", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/architect-microservice-container-applications/identify-microservice-domain-model-boundaries>
- Wikipedia, "Domain-driven design". <https://en.wikipedia.org/wiki/Domain-driven_design>
