---
title: Hexagonal Architecture
slug: hexagonal-architecture
category: architecture
kind: pattern
summary: Put the application's logic at the center, let it talk to the outside world only through ports it defines, and connect each technology to a port with a replaceable adapter.
aliases:
  - Ports and Adapters
tags:
  - architecture-style
  - testability
  - dependency-inversion
  - domain-isolation
related:
  - onion-architecture
  - clean-architecture
  - layered-architecture
  - adapter
  - dependency-inversion-principle
  - functional-core-imperative-shell
  - anti-corruption-layer
  - test-double
---

# Hexagonal Architecture

## Summary

Hexagonal Architecture, which Alistair Cockburn also named Ports and Adapters, puts the application in the middle and everything else (user interfaces, databases, message brokers, other services, test harnesses) outside it. The application declares ports: interfaces, in its own vocabulary, for each conversation it has with the outside. Adapters translate between a port and one specific technology. Because the application depends only on its ports, you can drive it from a test as easily as from a web request, and swap a database or payment provider without touching the logic.

## Also known as

Ports and Adapters. Cockburn's later preferred name; "hexagonal" refers only to the drawing, whose six sides leave room to show several ports, and has nothing to do with there being six of anything.

## Intent

Allow an application to be driven equally by users, programs, automated tests, or batch scripts, and to be developed and tested in isolation from its eventual run-time devices and databases.

## Problem

Consider an order placement service. A typical first version has an HTTP route handler that parses the request, opens a database transaction, runs some SQL to load the customer and products, computes the total with a discount, calls the payment provider's software development kit (SDK), inserts the order, and sends a confirmation email. It is about 150 lines, and it works.

Six months later the problems show. Testing the discount rule requires a running database and a mocked HTTP layer, so the team writes few tests and they are slow. The business wants orders to arrive from a partner's message queue too, which means copying the handler and replacing the parsing at the top. The company moves to a new payment provider, and the SDK's types turn out to be woven through the order logic. Every change risks breaking something, because the business rules and the technology are tangled in one function.

[Layered Architecture](../layered-architecture/) was supposed to prevent this, but layers tend to leak: the "business layer" imports the database layer, the database types climb upward, and the user interface sneaks logic in. Cockburn observed that the asymmetry between "top" and "bottom" was the real culprit. Both the user interface and the database are just outside things the application talks to.

## Context and forces

- **Business logic should be testable without infrastructure.** Fast, deterministic tests need the logic to run without a database, network, or clock.
- **There is more than one way in.** HTTP, a command-line interface, a message consumer, a scheduled job, and tests all trigger the same use cases.
- **There is more than one way out.** Storage, payments, email, and other services each have real and fake versions, and they get replaced over the years.
- **Technology should not dictate the domain model.** An ORM's annotations or an SDK's types should not shape how you model an order.
- **Indirection has a cost.** Every port is an interface plus at least two implementations to keep in sync.
- **Team members need a simple rule.** A boundary that requires judgment on every file gets eroded; one rule about dependency direction is easier to keep.

## Solution

Divide the system into an inside and an outside, and make all dependencies point inward.

- **Application (the hexagon)**: the use cases and the domain logic. It imports nothing technical.
- **Ports**: interfaces owned by the application, named for the purpose of the conversation, not the technology. There are two kinds:
  - **Driving (primary) ports** are what the outside calls to make the application do something, such as `PlaceOrder`.
  - **Driven (secondary) ports** are what the application calls when it needs something from outside, such as `OrderRepository` or `PaymentGateway`.
- **Adapters**: one per technology per port. A **driving adapter** (HTTP handler, queue consumer, test) converts an external event into a call on a driving port. A **driven adapter** (Postgres repository, Stripe-backed gateway, in-memory fake) implements a driven port using a specific technology.
- **Configurator**: the startup code, often called the composition root, that picks the adapters and plugs them into the application.

Driven ports are the [Dependency Inversion Principle](../dependency-inversion-principle/) in action: the application defines the interface and the infrastructure implements it, so the source-code dependency points from database toward domain even though control flows from domain toward database. Each adapter is an instance of the [Adapter](../adapter/) design pattern.

## Structure

```mermaid
flowchart LR
    HTTP[HTTP adapter] --> PO
    Queue[Partner queue adapter] --> PO
    Test[Test harness] --> PO
    subgraph App["Application"]
        PO([Driving port: PlaceOrder]) --> UC[Order placement logic]
        UC --> Repo([Driven port: OrderRepository])
        UC --> Pay([Driven port: PaymentGateway])
    end
    Repo --> PG[Postgres adapter]
    Repo --> Mem[In-memory adapter]
    Pay --> Stripe[Payment provider adapter]
    Pay --> FakePay[Fake payment adapter]
```

On the left, every driving adapter calls the same port. On the right, every driven port has more than one adapter: a real one for production and a fake one for tests and local development. The left-right picture is deliberate. Cockburn redrew layers sideways so that no outside thing is "below" the application; each is simply outside.

## Example

The application defines its ports and logic in plain TypeScript, with no imports from outside the hexagon.

```typescript
// application/ports.ts
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
export interface Order { id: string; customerId: string; lines: OrderLine[]; totalCents: number; status: "paid" | "payment-failed" }

export interface PlaceOrder {
  // Driving port
  execute(command: { customerId: string; lines: OrderLine[]; couponCode?: string }): Promise<Order>;
}

export interface OrderRepository {
  // Driven port
  save(order: Order): Promise<void>;
  countPaidOrders(customerId: string): Promise<number>;
}

export interface PaymentGateway {
  // Driven port
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<"approved" | "declined">;
}

export interface IdGenerator { next(): string }
```

```typescript
// application/place-order.ts
import type { IdGenerator, Order, OrderRepository, PaymentGateway, PlaceOrder } from "./ports.js";

export class PlaceOrderService implements PlaceOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly payments: PaymentGateway,
    private readonly ids: IdGenerator,
  ) {}

  async execute(command: Parameters<PlaceOrder["execute"]>[0]): Promise<Order> {
    if (command.lines.length === 0) throw new Error("An order needs at least one line");
    const subtotal = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const discount = await this.discountFor(command.customerId, command.couponCode, subtotal);
    const id = this.ids.next();
    const outcome = await this.payments.charge(command.customerId, subtotal - discount, id);
    const order: Order = {
      id,
      customerId: command.customerId,
      lines: command.lines,
      totalCents: subtotal - discount,
      status: outcome === "approved" ? "paid" : "payment-failed",
    };
    await this.orders.save(order);
    return order;
  }

  // Business rule: 10% off a first order with the WELCOME coupon.
  private async discountFor(customerId: string, coupon: string | undefined, subtotal: number): Promise<number> {
    if (coupon !== "WELCOME") return 0;
    return (await this.orders.countPaidOrders(customerId)) === 0 ? Math.round(subtotal * 0.1) : 0;
  }
}
```

Adapters live outside. Here is a driving adapter built on the standard `Request` and `Response` web types, and a driven adapter over a minimal SQL client interface:

```typescript
// adapters/http-place-order.ts
import type { PlaceOrder } from "../application/ports.js";

export function placeOrderHandler(useCase: PlaceOrder) {
  return async (request: Request): Promise<Response> => {
    const body = (await request.json()) as { customer_id?: string; items?: { sku: string; qty: number; price_cents: number }[]; coupon?: string };
    if (!body.customer_id || !Array.isArray(body.items)) return Response.json({ error: "customer_id and items are required" }, { status: 400 });
    try {
      const order = await useCase.execute({
        customerId: body.customer_id,
        lines: body.items.map((i) => ({ sku: i.sku, quantity: i.qty, unitPriceCents: i.price_cents })),
        couponCode: body.coupon,
      });
      return Response.json({ order_id: order.id, total_cents: order.totalCents, status: order.status }, { status: 201 });
    } catch (error) {
      return Response.json({ error: (error as Error).message }, { status: 422 });
    }
  };
}

// adapters/sql-order-repository.ts
import type { Order, OrderRepository } from "../application/ports.js";

export interface SqlClient { query<R>(sql: string, params: unknown[]): Promise<R[]> }

export class SqlOrderRepository implements OrderRepository {
  constructor(private readonly db: SqlClient) {}

  async save(order: Order): Promise<void> {
    await this.db.query(
      "INSERT INTO orders (id, customer_id, total_cents, status, lines) VALUES ($1, $2, $3, $4, $5)",
      [order.id, order.customerId, order.totalCents, order.status, JSON.stringify(order.lines)],
    );
  }

  async countPaidOrders(customerId: string): Promise<number> {
    const [row] = await this.db.query<{ n: string }>("SELECT count(*) AS n FROM orders WHERE customer_id = $1 AND status = 'paid'", [customerId]);
    return Number(row?.n ?? 0);
  }
}
```

The test is just another driving adapter, with in-memory driven adapters behind the hexagon:

```typescript
import { strict as assert } from "node:assert";
import { PlaceOrderService } from "./application/place-order.js";
import type { Order, OrderRepository, PaymentGateway } from "./application/ports.js";

class InMemoryOrders implements OrderRepository {
  readonly saved: Order[] = [];
  async save(order: Order) { this.saved.push(order); }
  async countPaidOrders(customerId: string) { return this.saved.filter((o) => o.customerId === customerId && o.status === "paid").length; }
}
const approveAll: PaymentGateway = { charge: async () => "approved" };
let seq = 0;

const orders = new InMemoryOrders();
const placeOrder = new PlaceOrderService(orders, approveAll, { next: () => `ord_${++seq}` });

const first = await placeOrder.execute({ customerId: "c1", lines: [{ sku: "MUG", quantity: 2, unitPriceCents: 1_500 }], couponCode: "WELCOME" });
assert.equal(first.totalCents, 2_700);
const second = await placeOrder.execute({ customerId: "c1", lines: [{ sku: "MUG", quantity: 2, unitPriceCents: 1_500 }], couponCode: "WELCOME" });
assert.equal(second.totalCents, 3_000);
```

In production, the composition root builds `new PlaceOrderService(new SqlOrderRepository(pool), new ProviderPaymentGateway(apiKey), uuidGenerator)` and passes it to `placeOrderHandler`. A partner queue consumer receives the same `PlaceOrderService` instance. No business code changes for either.

## When to use

- The application has meaningful business logic that deserves fast, isolated tests.
- The same use cases are triggered from several channels: HTTP, messaging, scheduled jobs, command-line tools.
- External dependencies (databases, payment providers, email, other services) are likely to be replaced or need realistic fakes.
- You want to delay technology decisions and build the core first against in-memory adapters.
- Several teams work on the same service, and a single, simple dependency rule helps them keep the boundary.

## When to not use

- The service is mostly data in, data out: a thin create, read, update, and delete (CRUD) layer over a database. Ports would mirror the tables and add nothing.
- The application is a small script or short-lived prototype, where indirection costs more than it saves.
- Performance depends on technology-specific features (bulk loading, database-side computation) that a generic port would hide. You can still use the pattern, with ports shaped around those capabilities.
- The team is not prepared to maintain fakes. A driven port with only one adapter and no tests against it is ceremony.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Business logic is testable without infrastructure | More interfaces, files, and mapping code |
| New channels are new adapters, not copies of logic | Mapping between external and internal models is repetitive |
| Technology can be replaced behind a port | Ports designed too generically hide useful capabilities |
| One clear rule: dependencies point inward | Fakes can drift from real behavior unless tested against the same contract |
| Encourages modeling in business terms rather than table terms | Newcomers may find the indirection confusing at first |

The central tension is isolation against directness. Each port buys you a seam for testing and replacement, and each port is a translation layer you have to write and keep correct. Put ports where the outside world is genuinely variable or slow (storage, external services, clocks, messaging), and keep the inside free to be ordinary code, without inventing ports between pieces of your own logic.

## Implementation notes

- **Name ports for purpose.** `PaymentGateway.charge` reads as business intent; `StripeClient.createPaymentIntent` leaks a vendor.
- **Write contract tests for driven ports.** Run the same test suite against the real adapter and the fake, so the fake stays honest.
- **Keep translation in adapters.** Snake-case JSON, database rows, and SDK types stop at the adapter. Inside, use your own types.
- **Transactions are an outside concern** that the inside still needs. A common approach is a driven port such as `UnitOfWork`, or a driving adapter that wraps the use case in a transaction.
- **Do not confuse it with layers.** Hexagonal has two zones (inside and outside), not a stack. [Onion Architecture](../onion-architecture/) and [Clean Architecture](../clean-architecture/) refine the inside into rings; Hexagonal leaves its internal structure open.
- **Anti-corruption at the edge.** When an external model is messy, a driven adapter can grow into an [Anti-Corruption Layer](../anti-corruption-layer/).

## Known uses

- Alistair Cockburn developed the idea in the 1990s and published it as "Hexagonal Architecture" on his website in 2005.
- *Growing Object-Oriented Software, Guided by Tests* by Steve Freeman and Nat Pryce applies ports and adapters throughout its worked example.
- Vaughn Vernon's *Implementing Domain-Driven Design* recommends Hexagonal as a natural home for a domain model.
- Microsoft's .NET architecture guidance describes "Clean Architecture" as also known as Hexagonal or Ports-and-Adapters, and shows it in the eShopOnWeb reference application.

## Related patterns

- [Onion Architecture](../onion-architecture/): adds concentric layers inside the hexagon, with the domain model at the center.
- [Clean Architecture](../clean-architecture/): a synthesis of Hexagonal, Onion, and others, with named rings and a strict dependency rule.
- [Layered Architecture](../layered-architecture/): the top-to-bottom style Hexagonal reacts against.
- [Adapter](../adapter/): the design pattern each adapter instantiates.
- [Dependency Inversion Principle](../dependency-inversion-principle/): the principle behind driven ports.
- [Functional Core, Imperative Shell](../functional-core-imperative-shell/): a functional take on the same inside and outside split.
- [Anti-Corruption Layer](../anti-corruption-layer/): a rich adapter that protects the inside from a foreign model.
- [Test Double](../test-double/): what test-side driven adapters are.

## References and further reading

- Alistair Cockburn, "Hexagonal architecture", alistair.cockburn.us, 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Alistair Cockburn and Juan Manuel Garrido de Paz, *Hexagonal Architecture Explained*, Humans and Technology, 2024.
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Chapter 4 discusses Hexagonal among other architectures.
- Microsoft, "Common web application architectures", .NET architecture guides. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Martin Fowler, "Presentation Domain Data Layering", martinfowler.com, 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Wikipedia, "Hexagonal architecture (software)". <https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)>
