---
title: Modular Monolith
slug: modular-monolith
category: architecture
kind: pattern
summary: Deploy the application as one unit, but divide it inside into strongly bounded modules that each own their data and talk only through explicit public interfaces.
aliases:
  - Modulith
  - Modular Monolithic Architecture
tags:
  - architecture-style
  - modularity
  - boundaries
  - domain-driven-design
related:
  - monolithic-architecture
  - microservice-architecture
  - bounded-context
  - module
  - big-ball-of-mud
  - vertical-slice-architecture
  - information-hiding
  - architecture-fitness-function
---

# Modular Monolith

## Summary

A modular monolith is a single deployable application whose code is split into modules along business boundaries, each with a small public interface, private internals, and its own slice of the data. Modules call each other in process, or exchange in-process events, but never reach into each other's internals or tables. You get most of the design benefits of service boundaries while keeping the simplicity of one build, one deployment, and one database transaction when you need it.

## Also known as

Modulith (a contraction used by Spring Modulith and others), modular monolithic architecture. Simon Brown, Kamil Grzybek, and Shopify's engineering team are among those who popularized the term.

## Intent

Keep the operational simplicity of a [Monolithic Architecture](../monolithic-architecture/) while preventing it from decaying into a [Big Ball of Mud](../big-ball-of-mud/), by enforcing domain-aligned module boundaries that are cheap to change now and cheap to extract into services later.

## Problem

A subscription-box company runs a single TypeScript application: catalog, subscriptions, billing, fulfillment, and customer support all in one codebase on one database. Two years in, a change to how billing computes proration breaks the support dashboard, because support code reads the `invoices` table directly and depends on a column billing just renamed. The fulfillment code imports a helper from deep inside the subscriptions folder, so a refactor there fails fulfillment's tests. Nobody can say which code "owns" a customer's address.

The team considers microservices. But they are fifteen engineers, they deploy many times a day without trouble, and the thought of replacing one SQL transaction ("charge the card and mark the box as paid") with a distributed saga across two services is unappealing. Their problem is not deployment or scaling. Their problem is that nothing stops one part of the code from depending on any other part's internals.

## Context and forces

- **Coupling is the real pain.** Changes ripple unpredictably because there are no enforced boundaries.
- **Distribution is expensive.** Microservices would add network failure, eventual consistency, and an operations platform the team does not need yet.
- **Boundaries are still being discovered.** Moving a responsibility between modules should be a refactor, not a cross-team migration.
- **Future flexibility.** One capability may someday need independent scaling or ownership, so its extraction should be possible without a rewrite.
- **Language limits.** Most languages, TypeScript included, do not stop one folder from importing another; boundaries need tooling and discipline.
- **Shared database temptation.** One database makes cross-module joins easy, and those joins are exactly the coupling you want to avoid.

## Solution

Divide the application into modules aligned with business capabilities or [Bounded Contexts](../bounded-context/), not with technical layers. Each module is a vertical slice that contains its own domain logic, persistence, and API. Then enforce three rules:

1. **Public interface only.** Each module exposes a small, explicit API (a facade, a set of commands and queries, and the events it publishes). Everything else is private. This is [Information Hiding](../information-hiding/) applied at the scale of a subsystem.
2. **Data ownership.** Each module owns its tables (ideally a separate schema) and no other module reads or writes them. Data crosses boundaries only through the public API or events.
3. **Controlled dependencies.** Module dependencies form a directed acyclic graph that you write down and check automatically. Cycles are refactored away (see the [Acyclic Dependencies Principle](../acyclic-dependencies-principle/)).

The participants are:

- **Modules**: each a cohesive unit with a public API and private internals. The [Module](../module/) pattern at architectural scale.
- **Module API**: the facade, contracts, and event types other modules may depend on.
- **In-process event bus**: lets modules react to each other's events without direct calls, keeping dependencies one-way.
- **Host or shell**: the single process that composes the modules, wires dependencies, and exposes HTTP, jobs, and other entry points.
- **Boundary checks**: lint rules, dependency analysis, or architecture tests that fail the build when a module reaches into another's internals, an [Architecture Fitness Function](../architecture-fitness-function/).

How does this differ from the neighbors? A plain [Monolithic Architecture](../monolithic-architecture/) is one deployable unit with whatever internal structure the code happens to have, often a [Layered Architecture](../layered-architecture/) that slices by technical concern. A modular monolith is a monolith with deliberate, enforced, domain-aligned boundaries. A [Microservice Architecture](../microservice-architecture/) enforces the same kind of boundaries with process and network separation, gaining independent deployment and losing in-process calls and local transactions.

## Structure

```mermaid
flowchart TB
    subgraph Host[Single deployable application]
        HTTP[HTTP and job entry points]
        subgraph Subs[Subscriptions module]
            SA[Public API] --> SI[Internals]
        end
        subgraph Bill[Billing module]
            BA[Public API] --> BI[Internals]
        end
        subgraph Ful[Fulfillment module]
            FA[Public API] --> FI[Internals]
        end
        Bus{{In-process event bus}}
        HTTP --> SA
        HTTP --> BA
        SI -- calls --> BA
        BI -- InvoicePaid --> Bus
        Bus --> FA
    end
    SI --> SDB[(subscriptions schema)]
    BI --> BDB[(billing schema)]
    FI --> FDB[(fulfillment schema)]
```

All three modules run in one process and share one database server, but each owns a separate schema. Subscriptions calls billing only through billing's public API. Billing announces `InvoicePaid` on the in-process bus, and fulfillment reacts, so billing does not depend on fulfillment at all. The host wires everything together and owns the entry points.

## Example

The layout below uses one folder per module, each with an `index.ts` that is the only file other modules may import:

```text
src/
  modules/
    billing/
      index.ts          # public API: BillingApi, events, types
      internal/         # private: domain model, repository, proration rules
    subscriptions/
      index.ts
      internal/
    fulfillment/
      index.ts
      internal/
  shared/events.ts      # the in-process event bus
  main.ts               # host: composition root
```

The event bus and billing's public API:

```typescript
// src/shared/events.ts
type Listener<E> = (event: E) => Promise<void>;

export class InProcessEventBus<Events extends { type: string }> {
  private readonly listeners = new Map<string, Listener<any>[]>();

  on<T extends Events["type"]>(type: T, listener: Listener<Extract<Events, { type: T }>>): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  async emit(event: Events): Promise<void> {
    for (const listener of this.listeners.get(event.type) ?? []) {
      await listener(event); // sequential and in process; swap for a broker on extraction
    }
  }
}
```

```typescript
// src/modules/billing/index.ts
export interface InvoicePaid {
  type: "billing.InvoicePaid";
  invoiceId: string;
  subscriptionId: string;
  periodStart: string; // ISO date
}

export type BillingEvent = InvoicePaid;

export interface BillingApi {
  chargeForPeriod(input: { subscriptionId: string; customerId: string; amountCents: number; periodStart: string }): Promise<{ invoiceId: string }>;
}

export { createBillingModule } from "./internal/module.js";
```

Billing's internals stay private. Note that the module receives its own repository and publishes through the bus; it knows nothing about fulfillment.

```typescript
// src/modules/billing/internal/module.ts
import type { BillingApi, BillingEvent } from "../index.js";
import type { InProcessEventBus } from "../../../shared/events.js";

export interface PaymentGateway {
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<{ chargeId: string }>;
}
interface InvoiceRepository {
  insert(row: { id: string; subscriptionId: string; amountCents: number; chargeId: string; periodStart: string }): Promise<void>;
}

export function createBillingModule(deps: {
  invoices: InvoiceRepository;
  gateway: PaymentGateway;
  bus: InProcessEventBus<BillingEvent>;
}): BillingApi {
  return {
    async chargeForPeriod({ subscriptionId, customerId, amountCents, periodStart }) {
      const invoiceId = `inv_${subscriptionId}_${periodStart}`;
      const { chargeId } = await deps.gateway.charge(customerId, amountCents, invoiceId);
      await deps.invoices.insert({ id: invoiceId, subscriptionId, amountCents, chargeId, periodStart });
      await deps.bus.emit({ type: "billing.InvoicePaid", invoiceId, subscriptionId, periodStart });
      return { invoiceId };
    },
  };
}
```

The host composes the modules. Fulfillment subscribes to billing's event through billing's public types only:

```typescript
// src/main.ts
import { InProcessEventBus } from "./shared/events.js";
import { createBillingModule, type BillingEvent } from "./modules/billing/index.js";
import { createFulfillmentModule } from "./modules/fulfillment/index.js";
import { createSubscriptionsModule } from "./modules/subscriptions/index.js";
import { db, paymentGateway } from "./infrastructure.js";

type AppEvent = BillingEvent; // union grows as modules publish more events
const bus = new InProcessEventBus<AppEvent>();

const billing = createBillingModule({ invoices: db.billing.invoices, gateway: paymentGateway, bus });
const fulfillment = createFulfillmentModule({ shipments: db.fulfillment.shipments });
const subscriptions = createSubscriptionsModule({ subscriptions: db.subscriptions.subscriptions, billing });

bus.on("billing.InvoicePaid", (event) =>
  fulfillment.scheduleBox({ subscriptionId: event.subscriptionId, periodStart: event.periodStart }),
);

await subscriptions.renewDueSubscriptions(new Date());
```

Finally, make the rule executable. A lint rule such as ESLint's `no-restricted-imports` with a pattern like `**/modules/*/internal/**`, or a dependency-analysis tool such as dependency-cruiser, can fail the build when any file outside `billing` imports `billing/internal`. Without that check, the boundaries are suggestions, and suggestions erode. If billing later needs to become a service, its public API becomes an HTTP or message contract and the in-process bus becomes a broker; callers change little because they already depended only on the API.

## When to use

- A single team, or a few teams, own the product and deploy it together without pain.
- The codebase is growing and you see coupling problems: ripple effects, unclear ownership, slow tests.
- You are starting a new product and want room to extract services later without paying for them now, the path Fowler's "Monolith First" recommends.
- Many operations need consistency across what would otherwise be several services, and a local transaction is valuable.
- You are retreating from a microservice architecture that turned out too fine-grained or too costly to operate.

## When to not use

- Different parts of the system need truly independent deployment, scaling, runtime, or failure isolation now. That is what [Microservice Architecture](../microservice-architecture/) is for.
- Teams are numerous enough that a shared build and release pipeline is itself the bottleneck, even with good boundaries.
- The application is small and simple. Module ceremony for a CRUD app with three screens is [Speculative Generality](../speculative-generality/); a plain [Monolithic Architecture](../monolithic-architecture/) is fine.
- You have no way to enforce boundaries (no tooling, no review discipline). An unenforced modular monolith becomes an ordinary monolith with more folders.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One build, one deploy, one process to operate and debug | All modules share one release cadence and one failure domain |
| In-process calls: fast, typed, no network failure modes | Boundaries depend on tooling and discipline, not physics |
| Local transactions remain available where truly needed | Scaling is all-or-nothing for the process |
| Boundaries are cheap to move while the domain is still being learned | One runtime and language for everything |
| Clear ownership and smaller blast radius for code changes | A shared database server tempts teams into cross-schema joins |
| A ready path to extract services along proven seams | Requires upfront domain thinking that a plain monolith skips |

The central tension is between enforcement and convenience. Every boundary you enforce makes some change slightly harder today: you must add a method to a public API instead of reaching into another module's repository. That friction is the point, because it keeps the cost of tomorrow's change predictable. If the friction is too low (no checks), coupling creeps back; if it is too high (every module a separate package with versioned releases), you have rebuilt microservices' coordination overhead without their deployment benefits. Aim for automated checks that fail fast and a culture where changing a module's API is normal and reviewed.

## Implementation notes

- **Slice by domain, not by layer.** Folders named `controllers`, `services`, and `repositories` at the top level are a [Layered Architecture](../layered-architecture/). Put layers inside modules if you want them. [Vertical Slice Architecture](../vertical-slice-architecture/) can organize the inside of each module.
- **Separate schemas.** Give each module its own database schema and, if possible, its own database user with access only to that schema. That makes the data rule enforceable by the database itself.
- **Prefer events for reactions, calls for questions.** Use the public API when a module needs an answer; use events when it is announcing a fact. That keeps the dependency graph acyclic.
- **Be careful with transactions across modules.** It is tempting to wrap two modules' writes in one transaction. Do it rarely and on purpose, since it is the hardest coupling to remove at extraction time.
- **Test at module level.** Each module's tests use its public API with real internals and fake neighbors. A few end-to-end tests cover the composition.
- **Write it down.** Keep a module map and dependency rules in an [Architecture Decision Record](../architecture-decision-record/), and check them with an [Architecture Fitness Function](../architecture-fitness-function/).
- **Reuse framework support where it exists.** Spring Modulith (Java) verifies module structure and publishes events; .NET projects often use separate assemblies with `internal` visibility.

## Known uses

- Shopify restructured its large Ruby on Rails monolith into components with enforced boundaries rather than splitting it into microservices, and open-sourced Packwerk, a tool for enforcing those boundaries.
- Spring Modulith is a Spring project for building and verifying modular monoliths in Java.
- Basecamp, whose founders' "Majestic Monolith" essay argues for well-structured monoliths over service sprawl, runs its products as single Rails applications.

## Related patterns

- [Monolithic Architecture](../monolithic-architecture/): the general single-deployable style; a modular monolith adds enforced internal boundaries.
- [Microservice Architecture](../microservice-architecture/): the same boundaries enforced by the network; modules are often the seam for later extraction.
- [Bounded Context](../bounded-context/): the domain-driven design concept that usually defines module boundaries.
- [Module](../module/): the code-level pattern that the architecture applies at subsystem scale.
- [Big Ball of Mud](../big-ball-of-mud/): what a monolith without boundaries tends to become.
- [Vertical Slice Architecture](../vertical-slice-architecture/): organizes code by feature, a natural fit inside each module.
- [Information Hiding](../information-hiding/): the principle behind keeping module internals private.
- [Strangler Fig Application](../strangler-fig-application/): the technique for extracting a module into a service when the time comes.

## References and further reading

- Sam Newman, *Monolith to Microservices: Evolutionary Patterns to Transform Your Monolith*, O'Reilly Media, 2019. Discusses the modular monolith as a valid destination as well as a stepping stone. <https://www.oreilly.com/library/view/monolith-to-microservices/9781492047834/>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- Kirsten Westeinde, "Deconstructing the Monolith: Designing Software that Maximizes Developer Productivity", Shopify Engineering, 2019. <https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity>
- Kamil Grzybek, "Modular Monolith: A Primer", 2019. <https://www.kamilgrzybek.com/blog/posts/modular-monolith-primer>
- Martin Fowler, "MonolithFirst", martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Stefan Tilkov, "Don't start with a monolith", martinfowler.com, 2015. A counterpoint arguing for early service boundaries. <https://martinfowler.com/articles/dont-start-monolith.html>
- Spring Modulith reference documentation. <https://docs.spring.io/spring-modulith/reference/>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The source of bounded contexts and modules.
- David Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 1972.
- Wikipedia, "Modular programming". <https://en.wikipedia.org/wiki/Modular_programming>
