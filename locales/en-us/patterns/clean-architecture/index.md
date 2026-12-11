---
title: Clean Architecture
slug: clean-architecture
category: architecture
kind: pattern
summary: Organize a system as concentric circles of entities, use cases, interface adapters, and frameworks, with source-code dependencies pointing only inward so business rules never depend on delivery or storage details.
aliases: []
tags:
  - architecture-style
  - dependency-inversion
  - testability
  - use-cases
related:
  - hexagonal-architecture
  - onion-architecture
  - layered-architecture
  - dependency-inversion-principle
  - humble-object
  - stable-dependencies-principle
  - vertical-slice-architecture
  - data-transfer-object
---

# Clean Architecture

## Summary

Clean Architecture is Robert C. Martin's synthesis of [Hexagonal](../hexagonal-architecture/), [Onion](../onion-architecture/), and similar architectures into one model of concentric circles: entities at the center, then use cases, then interface adapters, then frameworks and drivers. Its single governing rule, the Dependency Rule, says that source-code dependencies point only inward. Data crosses boundaries as simple structures, and control flows outward through interfaces that inner circles define, so the business rules can be tested, deployed, and reasoned about without the web framework, the database, or the user interface.

## Intent

Produce systems that are independent of frameworks, testable without external elements, independent of the user interface, independent of the database, and independent of any external agency, by arranging policy and detail so that detail always depends on policy.

## Problem

Consider the stock reservation feature of a warehouse system. When a customer checks out, the system must reserve the requested quantity of each item, refuse if stock is short, and respect a rule that a fraction of stock is held back as a safety buffer for high-priority customers.

In the existing code, the reservation logic lives in a web framework controller action. It reads framework request objects, calls the ORM to lock rows, applies the buffer rule inline, formats a JSON response with HTTP status codes, and logs through the framework's logger. The same rule is needed by a nightly batch job that re-reserves stock for backorders, so the batch job calls the controller action with a fake request object. Changing how the response looks risks changing the rule. Upgrading the framework means touching the business logic. And a test of the buffer rule boots the whole framework.

The question every architecture answers is which parts depend on which. Here, the most important code (the rule) depends on the least important details (the framework, the ORM, the JSON shape), so every detail change ripples into the rule.

## Context and forces

- **Policy is more valuable and more stable than detail.** Business rules change for business reasons; frameworks and databases change for technical ones.
- **Use cases should be visible.** Someone reading the codebase should see "reserve stock" and "release reservation", not "controllers" and "models".
- **Several delivery mechanisms share the same rules.** Web, batch jobs, message consumers, and tests all invoke the same use cases.
- **Presentation logic is hard to test** when it is tangled with the user interface toolkit.
- **Boundaries cost.** Each boundary adds interfaces and data structures; a full set of boundaries for every feature can double the code.
- **Frameworks want to own your code.** Inheriting from framework base classes ties your rules to the framework's lifetime.

## Solution

Arrange the system in four concentric circles (Martin stresses that four is typical, not mandatory) and obey the **Dependency Rule**: nothing in an inner circle can know anything about something in an outer circle, including names of functions, classes, and data formats.

- **Entities**: enterprise-wide business rules. Objects or functions that would exist even if there were no software to automate them, such as "a stock item cannot go below its safety buffer for standard customers".
- **Use cases**: application-specific business rules. Each use case (an interactor) orchestrates entities to achieve one user goal, and defines the boundary interfaces it needs.
- **Interface adapters**: convert data between the form convenient for use cases and the form convenient for external agencies. Controllers, presenters, view models, and gateways (repository implementations) live here.
- **Frameworks and drivers**: the web framework, the database, the message broker, the user interface toolkit. Mostly glue code.

Crossing boundaries follows a fixed recipe:

- A **controller** converts an incoming request into a plain **request model** and calls the use case through its **input boundary** (an interface).
- The use case does its work and passes a plain **response model** to its **output boundary** (another interface), implemented by a **presenter** in the adapter circle.
- The presenter converts the response model into a **view model**: strings and flags ready to display. The view itself is a [Humble Object](../humble-object/) that only copies view model fields to the screen.
- When a use case needs data, it calls a **gateway** interface it owns; an adapter implements it. This is the [Dependency Inversion Principle](../dependency-inversion-principle/) again, and it is how control can flow outward while dependencies point inward.

What distinguishes Clean Architecture from its predecessors is mostly this explicit treatment of the boundary: named circles, request and response models that are plain [Data Transfer Objects](../data-transfer-object/), and the presenter on the way out.

## Structure

```mermaid
flowchart LR
    subgraph FD["Frameworks and drivers"]
        Web[HTTP server]
        DB[(Database)]
    end
    subgraph IA["Interface adapters"]
        Ctrl[ReserveStockController]
        Pres[ReserveStockPresenter]
        Gw[SqlStockGateway]
    end
    subgraph UC["Use cases"]
        In[[ReserveStockInput]]
        Int[ReserveStockInteractor]
        Out[[ReserveStockOutput]]
        GwI[[StockGateway]]
    end
    subgraph EN["Entities"]
        Item[StockItem]
    end
    Web --> Ctrl --> In
    Int -. implements .-> In
    Int --> Item
    Int --> Out
    Pres -. implements .-> Out
    Int --> GwI
    Gw -. implements .-> GwI
    Gw --> DB
```

Every solid arrow that crosses a circle boundary points inward, toward entities. The two dotted "implements" arrows from the adapter circle into the use case circle are what make the outward flow of control possible: the interactor calls `ReserveStockOutput` and `StockGateway`, which it owns, and the adapter circle supplies the implementations.

## Example

Entities hold the rules that would be true in any application of the business.

```typescript
// entities/stock-item.ts
export type CustomerTier = "standard" | "priority";

export class StockItem {
  constructor(readonly sku: string, private onHand: number, private reserved: number, readonly safetyBuffer: number) {}

  available(tier: CustomerTier): number {
    const free = this.onHand - this.reserved;
    return tier === "priority" ? free : Math.max(0, free - this.safetyBuffer);
  }

  reserve(quantity: number, tier: CustomerTier): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("Quantity must be a positive integer");
    if (quantity > this.available(tier)) throw new InsufficientStock(this.sku, quantity, this.available(tier));
    this.reserved += quantity;
  }

  snapshot() {
    return { sku: this.sku, onHand: this.onHand, reserved: this.reserved, safetyBuffer: this.safetyBuffer };
  }
}

export class InsufficientStock extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Insufficient stock for ${sku}`);
  }
}
```

The use case circle defines its boundaries and plain data structures, then implements the interactor.

```typescript
// use-cases/reserve-stock.ts
import { type CustomerTier, InsufficientStock, type StockItem } from "../entities/stock-item.js";

export interface ReserveStockRequest { orderId: string; tier: CustomerTier; lines: { sku: string; quantity: number }[] }
export type ReserveStockResponse =
  | { kind: "reserved"; orderId: string; lines: { sku: string; quantity: number; remaining: number }[] }
  | { kind: "insufficient"; orderId: string; sku: string; requested: number; available: number }
  | { kind: "unknown-sku"; orderId: string; sku: string };

export interface ReserveStockInput { reserve(request: ReserveStockRequest): Promise<void> }
export interface ReserveStockOutput { present(response: ReserveStockResponse): void }

export interface StockGateway {
  // Loads items and runs the callback atomically; saves them if it returns normally.
  withItems<T>(skus: string[], work: (items: Map<string, StockItem>) => T): Promise<T>;
}

export class ReserveStockInteractor implements ReserveStockInput {
  constructor(private readonly stock: StockGateway, private readonly output: ReserveStockOutput) {}

  async reserve(request: ReserveStockRequest): Promise<void> {
    const skus = request.lines.map((l) => l.sku);
    try {
      const response = await this.stock.withItems(skus, (items): ReserveStockResponse => {
        const missing = skus.find((sku) => !items.has(sku));
        if (missing) return { kind: "unknown-sku", orderId: request.orderId, sku: missing };
        for (const line of request.lines) items.get(line.sku)!.reserve(line.quantity, request.tier);
        return {
          kind: "reserved",
          orderId: request.orderId,
          lines: request.lines.map((l) => ({ ...l, remaining: items.get(l.sku)!.available("standard") })),
        };
      });
      this.output.present(response);
    } catch (error) {
      if (!(error instanceof InsufficientStock)) throw error;
      this.output.present({ kind: "insufficient", orderId: request.orderId, sku: error.sku, requested: error.requested, available: error.available });
    }
  }
}
```

The interface adapters translate in and out. The presenter produces a view model with everything already formatted, so the view has no decisions to make.

```typescript
// adapters/reserve-stock-web.ts
import type { ReserveStockInput, ReserveStockOutput, ReserveStockResponse } from "../use-cases/reserve-stock.js";

export interface ReserveStockViewModel { status: number; body: { ok: boolean; message: string; lines?: string[] } }

export class ReserveStockPresenter implements ReserveStockOutput {
  viewModel: ReserveStockViewModel = { status: 500, body: { ok: false, message: "No response" } };

  present(response: ReserveStockResponse): void {
    switch (response.kind) {
      case "reserved":
        this.viewModel = {
          status: 200,
          body: { ok: true, message: `Stock reserved for ${response.orderId}`, lines: response.lines.map((l) => `${l.sku} x${l.quantity} (${l.remaining} left)`) },
        };
        break;
      case "insufficient":
        this.viewModel = { status: 409, body: { ok: false, message: `Only ${response.available} of ${response.sku} available, ${response.requested} requested` } };
        break;
      case "unknown-sku":
        this.viewModel = { status: 404, body: { ok: false, message: `Unknown product ${response.sku}` } };
        break;
    }
  }
}

export class ReserveStockController {
  constructor(private readonly useCase: ReserveStockInput) {}

  async handle(json: unknown, customerTier: "standard" | "priority"): Promise<void> {
    const body = json as { order_id?: string; items?: { sku: string; qty: number }[] };
    if (!body.order_id || !Array.isArray(body.items)) throw new TypeError("order_id and items are required");
    await this.useCase.reserve({ orderId: body.order_id, tier: customerTier, lines: body.items.map((i) => ({ sku: i.sku, quantity: i.qty })) });
  }
}
```

In the outermost circle, a request handler assembles a controller and presenter per request and copies the view model to the HTTP response. The gateway here is in memory; a SQL version would lock rows with `SELECT ... FOR UPDATE` inside `withItems`.

```typescript
// main.ts
import { StockItem } from "./entities/stock-item.js";
import { ReserveStockInteractor, type StockGateway } from "./use-cases/reserve-stock.js";
import { ReserveStockController, ReserveStockPresenter } from "./adapters/reserve-stock-web.js";

class InMemoryStockGateway implements StockGateway {
  private readonly items = new Map([
    ["KETTLE-01", new StockItem("KETTLE-01", 40, 0, 10)],
    ["TOASTER-02", new StockItem("TOASTER-02", 5, 0, 5)],
  ]);
  async withItems<T>(skus: string[], work: (items: Map<string, StockItem>) => T): Promise<T> {
    const found = new Map(skus.flatMap((s) => (this.items.has(s) ? [[s, this.items.get(s)!] as const] : [])));
    return work(found);
  }
}

const gateway = new InMemoryStockGateway();

export async function handleReserve(request: Request): Promise<Response> {
  const presenter = new ReserveStockPresenter();
  const controller = new ReserveStockController(new ReserveStockInteractor(gateway, presenter));
  const tier = request.headers.get("x-customer-tier") === "priority" ? "priority" : "standard";
  await controller.handle(await request.json(), tier);
  return Response.json(presenter.viewModel.body, { status: presenter.viewModel.status });
}

const res = await handleReserve(new Request("http://localhost/reservations", {
  method: "POST",
  body: JSON.stringify({ order_id: "ord_501", items: [{ sku: "TOASTER-02", qty: 1 }] }),
}));
console.log(res.status, await res.json()); // 409: the whole toaster stock is the safety buffer
```

The nightly backorder job gets its own controller and presenter (perhaps one that writes a report line) around the same interactor. The buffer rule is tested by constructing a `StockItem`, with no framework involved. (A production gateway must roll back reservations if `work` throws partway through a multi-line order; the in-memory version skips that for brevity.)

## When to use

- Business rules are substantial and will outlive the current framework, database, or user interface.
- The same use cases are invoked from several delivery mechanisms.
- You want the structure of the code to reveal what the system does, organized around use cases.
- Presentation logic (formatting, status mapping, error messages) is complex enough to deserve its own tests.
- Teams need clear rules about what may import what, enforceable by tooling.

## When to not use

- Simple CRUD services where the use cases are "save this row" and "read that row". Four circles of mapping for each would be mostly boilerplate.
- Prototypes and short-lived tools.
- When full request model, response model, presenter, and view model sets for every use case would swamp a small team. Martin himself discusses partial boundaries as a cheaper option.
- When a framework's conventions give you most of the value and the team is unlikely to replace it. Fighting the framework has its own cost.
- When features change as whole vertical slices and shared horizontal rings add friction; consider [Vertical Slice Architecture](../vertical-slice-architecture/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Business rules testable without frameworks, user interface, or database | Many small types per use case: request, response, boundaries, presenter, view model |
| Frameworks and databases become replaceable details | Mapping between circles is repetitive and easy to get subtly wrong |
| Use cases are explicit and easy to find | Output boundaries with presenters feel unnatural in request-response code |
| One simple, checkable rule about dependencies | Teams over-apply it to trivial features |
| Presenters make presentation logic testable | Indirection makes code paths longer to follow |

The central tension is protection against ceremony. Every boundary keeps a detail from leaking into policy, and every boundary needs its own interfaces and data structures. Martin's own advice is that architects should judge where full boundaries are worth it, and that the cost of a boundary should be weighed against the cost of not having one. Draw full boundaries around the volatile and expensive details (persistence, delivery, external services) and be willing to collapse them for features that are small and stable.

## Implementation notes

- **Dependencies, not calls, define the rule.** The interactor calls the presenter, yet does not depend on it. Check imports, not call graphs.
- **Keep request and response models plain.** Do not pass entities or ORM rows across boundaries; pass data structures shaped for the use case.
- **A return value can replace the output boundary.** In TypeScript services, many teams have the interactor return the response model and let the controller hand it to a presenter. The Dependency Rule still holds; you lose only the ability for the use case to present more than once.
- **Enforce with tooling.** Put circles in separate packages or add import-boundary lint rules, and consider the [Stable Dependencies Principle](../stable-dependencies-principle/) when deciding where shared code goes.
- **Organize by use case, not by circle alone.** Within each circle, group files by feature so the top-level folders say "reservations" and "billing", which Martin calls a screaming architecture.
- **Know the family.** [Hexagonal Architecture](../hexagonal-architecture/) has an inside and an outside with ports. [Onion Architecture](../onion-architecture/) names rings around a domain model. Clean Architecture names four circles and spells out how data crosses them. The shared idea is the inward dependency rule, so code following one is usually close to the others.

## Known uses

- Robert C. Martin introduced the model in the 2012 blog post "The Clean Architecture" and expanded it in his 2017 book of the same name.
- Microsoft's .NET architecture guidance describes Clean Architecture and its relationship to Hexagonal and Onion, using the eShopOnWeb reference application.
- Android's official guide to app architecture has a domain layer of use cases, and community templates for Android and iOS often follow Clean Architecture explicitly.

## Related patterns

- [Hexagonal Architecture](../hexagonal-architecture/): one of the predecessors Martin cites; ports and adapters correspond to boundaries and the adapter circle.
- [Onion Architecture](../onion-architecture/): another predecessor, with nearly the same rings and the same inward rule.
- [Layered Architecture](../layered-architecture/): the traditional stacked style whose downward dependency on the database Clean Architecture reverses.
- [Dependency Inversion Principle](../dependency-inversion-principle/): the mechanism for every outward flow of control.
- [Humble Object](../humble-object/): the pattern behind presenters and dumb views.
- [Stable Dependencies Principle](../stable-dependencies-principle/): the component-level rule that the Dependency Rule expresses for architecture.
- [Vertical Slice Architecture](../vertical-slice-architecture/): an alternative that organizes by feature first and shares fewer layers.
- [Data Transfer Object](../data-transfer-object/): the shape of request and response models crossing boundaries.

## References and further reading

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, "The Clean Architecture", The Clean Code Blog, 2012. <https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html>
- Alistair Cockburn, "Hexagonal architecture", alistair.cockburn.us, 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Jeffrey Palermo, "The Onion Architecture: part 1", jeffreypalermo.com, 2008. <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/>
- Ivar Jacobson, Magnus Christerson, Patrik Jonsson, and Gunnar Övergaard, *Object-Oriented Software Engineering: A Use Case Driven Approach*, Addison-Wesley, 1992. The source of the entity-control-boundary split Martin credits.
- Microsoft, "Common web application architectures", .NET architecture guides. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Tom Hombergs, *Get Your Hands Dirty on Clean Architecture*, Packt, 2019.
- Wikipedia, "Dependency inversion principle". <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
