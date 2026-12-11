---
title: Controller
slug: controller-grasp
category: grasp
kind: pattern
summary: Route each system operation from the user interface to a non-UI object that represents the system or a use case, which then coordinates the domain objects that do the work.
aliases:
  - Use Case Controller
  - Facade Controller
  - Use Case Handler
tags:
  - grasp
  - responsibility-assignment
  - layering
  - use-cases
related:
  - model-view-controller
  - front-controller
  - application-controller
  - service-layer
  - facade
  - high-cohesion
  - pure-fabrication
  - information-expert
---

# Controller

## Summary

The GRASP (General Responsibility Assignment Software Patterns) Controller answers one question: which object, beyond the user interface layer, first receives and coordinates a system operation such as "place order" or "return item"? Larman's answer is an object that represents either the whole system (a facade controller) or one use case (a use case controller). It receives the request, delegates the real work to domain objects, and keeps business logic out of screens, routes, and message listeners.

## Also known as

Use Case Controller, Facade Controller, Use Case Handler. In modern code the same role goes by application service, command handler, or interactor. The name collides with the controller in [Model-View-Controller](../model-view-controller/), which is a different thing; see the distinctions below.

## Intent

Separate the user interface (or any other delivery mechanism) from the application logic by giving system operations a dedicated, non-UI receiver. That receiver coordinates the domain, so the same operation can be driven by a web page, a mobile app, a command-line tool, a queue consumer, or a test.

## Problem

A sporting goods retailer processes customer returns. The first implementation lived in a web route:

```typescript
app.post("/returns/:orderId", async (req, res) => {
  const order = await db.orders.find(req.params.orderId);
  if (!order) return res.status(404).send();
  const daysSince = (Date.now() - order.deliveredAt.getTime()) / 86_400_000;
  if (daysSince > 30) return res.status(422).json({ error: "Return window closed" });
  // ... compute refund, restock items, call the payment provider, send an email
});
```

Then the in-store point-of-sale terminal needed returns. Its developers copied the logic, with a 30-day window computed from purchase date instead of delivery. Then customer support asked for a bulk tool to process returns from a spreadsheet, and a third copy appeared. A rule change ("electronics have a 14-day window") now means three edits in three codebases that look nothing alike, and none of them can be tested without spinning up an HTTP server or a terminal emulator.

The deeper problem is that the system operation "process a return" has no home. It is smeared across whatever user interface happened to need it.

## Context and forces

- **System operations are the real interface of an application.** Use cases and their steps (start a return, add an item, complete the return) are stable; the screens that trigger them change often.
- **Several delivery mechanisms trigger the same operations.** Web, mobile, kiosks, batch jobs, and message consumers all need identical behavior.
- **User interface code is hard to test and short-lived.** Logic buried in event handlers or routes is expensive to verify and gets rewritten with every redesign.
- **Someone has to coordinate.** A return touches orders, inventory, payments, and notifications. Domain objects should not know about each other's infrastructure, so a coordinator is needed.
- **Coordinators attract logic.** The object that sees every request is the easiest place to add "just one more rule," and it can bloat into a [God Object](../god-object/).

## Solution

Assign the responsibility for receiving a system operation to an object in the application layer that represents one of the following:

- **The overall system, a root object, a device, or a major subsystem** (a facade controller). Examples: `StoreSystem`, `PosTerminal`. Good when there are few operations.
- **A use case scenario** in which the operation occurs (a use case or session controller), typically named `<UseCase>Handler` or `<UseCase>Session`. Good when there are many operations, because it keeps each controller cohesive.

The controller's job is narrow:

- **Receive** the system event as plain data, with no HTTP, widget, or framework types.
- **Load** the domain objects involved, usually through repositories.
- **Delegate** decisions and calculations to those domain objects, following [Information Expert](../information-expert/).
- **Coordinate** side effects, such as saving, publishing events, and calling gateways, and track the state of a multi-step use case if there is one.
- **Return** a result the user interface can render.

The participants are the user interface (any adapter), the controller, the domain objects, and infrastructure ports such as repositories and gateways. The controller is a [Pure Fabrication](../pure-fabrication/): it does not model a business concept, it exists to keep the user interface thin and the domain clean.

## Structure

```mermaid
sequenceDiagram
    participant UI as Web route / POS terminal / CLI
    participant C as ProcessReturnHandler
    participant O as Order
    participant I as Inventory
    participant P as PaymentGateway
    UI->>C: completeReturn(orderId, items)
    C->>O: createReturn(items, today)
    O-->>C: ReturnAuthorization
    C->>I: restock(items)
    C->>P: refund(paymentId, amount)
    C-->>UI: ReturnReceipt
```

Every delivery mechanism translates its input into one call on the controller. The controller asks the `Order` (the expert on return eligibility and refund amounts) to authorize the return, then coordinates inventory and payment. The user interface never talks to the domain objects or gateways directly.

## Example

The domain object owns the rules. The window, per-category exceptions, and the refund amount are all things the order knows about.

```typescript
type Category = "apparel" | "footwear" | "electronics";

interface OrderLine { sku: string; category: Category; quantity: number; unitPriceCents: number }
interface ReturnItem { sku: string; quantity: number }
interface ReturnAuthorization { orderId: string; items: ReturnItem[]; refundCents: number }

class Order {
  constructor(
    readonly id: string,
    readonly paymentId: string,
    private readonly deliveredAt: Date,
    private readonly lines: readonly OrderLine[],
  ) {}

  createReturn(items: ReturnItem[], today: Date): ReturnAuthorization {
    let refundCents = 0;
    for (const item of items) {
      const line = this.lines.find((l) => l.sku === item.sku);
      if (!line || item.quantity > line.quantity) throw new Error(`cannot return ${item.quantity} x ${item.sku}`);
      const windowDays = line.category === "electronics" ? 14 : 30;
      const daysSince = (today.getTime() - this.deliveredAt.getTime()) / 86_400_000;
      if (daysSince > windowDays) throw new Error(`return window closed for ${item.sku}`);
      refundCents += line.unitPriceCents * item.quantity;
    }
    return { orderId: this.id, items, refundCents };
  }
}
```

The controller is a use case handler. Its input and output are plain data, and its collaborators are interfaces:

```typescript
interface OrderRepository { find(id: string): Promise<Order | undefined> }
interface Inventory { restock(items: ReturnItem[]): Promise<void> }
interface PaymentGateway { refund(paymentId: string, amountCents: number, idempotencyKey: string): Promise<string> }
interface Clock { now(): Date }

interface CompleteReturn { orderId: string; items: ReturnItem[]; requestId: string }
interface ReturnReceipt { orderId: string; refundCents: number; refundReference: string }

class ProcessReturnHandler {
  constructor(
    private readonly orders: OrderRepository,
    private readonly inventory: Inventory,
    private readonly payments: PaymentGateway,
    private readonly clock: Clock,
  ) {}

  async completeReturn(cmd: CompleteReturn): Promise<ReturnReceipt> {
    const order = await this.orders.find(cmd.orderId);
    if (!order) throw new NotFoundError(`order ${cmd.orderId}`);

    const auth = order.createReturn(cmd.items, this.clock.now());
    await this.inventory.restock(auth.items);
    const refundReference = await this.payments.refund(order.paymentId, auth.refundCents, cmd.requestId);

    return { orderId: auth.orderId, refundCents: auth.refundCents, refundReference };
  }
}

class NotFoundError extends Error {}
```

Each user interface becomes a thin adapter. Here is a web handler written against the standard Fetch API `Request` and `Response` types, and a command-line entry point for support staff:

```typescript
// Web adapter
async function handleReturnRequest(req: Request, handler: ProcessReturnHandler): Promise<Response> {
  const body = (await req.json()) as { orderId: string; items: ReturnItem[] };
  try {
    const receipt = await handler.completeReturn({ ...body, requestId: req.headers.get("idempotency-key") ?? crypto.randomUUID() });
    return Response.json(receipt, { status: 201 });
  } catch (err) {
    if (err instanceof NotFoundError) return new Response(null, { status: 404 });
    return Response.json({ error: (err as Error).message }, { status: 422 });
  }
}

// CLI adapter for bulk returns, e.g. from a CSV export
async function processReturnsFromRows(rows: { orderId: string; sku: string; qty: number }[], handler: ProcessReturnHandler) {
  for (const row of rows) {
    const receipt = await handler.completeReturn({
      orderId: row.orderId,
      items: [{ sku: row.sku, quantity: row.qty }],
      requestId: `bulk-${row.orderId}-${row.sku}`,
    });
    console.log(`${receipt.orderId}: refunded ${(receipt.refundCents / 100).toFixed(2)}`);
  }
}
```

The 14-day electronics rule now lives in exactly one place, `Order.createReturn`. The controller can be tested with in-memory fakes for the repository, inventory, payments, and clock, without any web server.

A real system would make the restock and refund steps reliable together (for example with an outbox or a saga), but that is a separate concern from where the operation is received.

## When to use

- The same system operation is triggered from more than one delivery mechanism, or will be.
- Business logic is creeping into route handlers, button click handlers, or message listeners.
- A use case spans several steps or sessions (start, add items, complete) and needs somewhere to keep that conversational state.
- You want to test use cases without a user interface, web framework, or message broker.
- You are drawing the boundary of an application layer, as in a [Service Layer](../service-layer/) or a [Hexagonal Architecture](../hexagonal-architecture/).

## When to not use

- The application is a thin create, read, update, and delete layer over a database with almost no rules. A route that validates and saves is enough; an extra controller adds ceremony.
- You would be creating a single facade controller for a large system. With dozens of operations it becomes bloated and incoherent. Split by use case instead.
- The controller would only forward each call unchanged to one domain object. If there is nothing to coordinate, let the adapter call the domain or an existing service directly.
- You are tempted to put business rules in the controller because it already has all the objects at hand. That leads to an [Anemic Domain Model](../anemic-domain-model/); push rules to the experts.

## Trade-offs

| Pros | Cons |
| --- | --- |
| User interfaces become thin, replaceable adapters | One more layer and class per use case to name and maintain |
| Each system operation has one obvious entry point | Controllers can bloat into god objects that hold all the logic |
| Use cases are testable without a user interface or framework | The name "controller" confuses readers who know MVC or web frameworks |
| A natural place for transactions, authorization, and conversational state | Adds indirection when the operation is trivial |
| Supports several delivery channels with consistent behavior | Overly granular controllers scatter a workflow across many small classes |

The central tension is between a clean boundary and an anemic, bloated middle. The controller must be close enough to the use case to coordinate it, but far enough from the rules that it does not become the place where they live. A good controller reads like a short recipe: load, ask the domain, save, notify. If it contains conditionals about business policy, those belong in domain objects.

## Implementation notes

- **Controller versus MVC controller.** The GRASP controller is in the application layer and knows nothing about views. An MVC controller (or a web framework's controller class) is part of the user interface layer: it handles input, picks a view, and should delegate to a GRASP-style controller or service. Many codebases conflate the two, which is how routes end up full of business rules.
- **Controller versus [Front Controller](../front-controller/) and [Page Controller](../page-controller/).** Those are web presentation patterns for dispatching HTTP requests. A front controller might route `POST /returns` to an adapter, which then calls the GRASP controller.
- **Controller versus [Application Controller](../application-controller/).** Fowler's Application Controller decides screen flow and navigation. The GRASP controller decides nothing about screens.
- **Controller versus [Facade](../facade/).** A facade controller is a Facade over the domain. The use case variety is closer to a command handler.
- **Prefer use case controllers as the system grows.** One handler per use case keeps each class cohesive, see [High Cohesion](../high-cohesion/), and maps well to command objects.
- **Keep transport types out.** No `Request`, `Response`, widget events, or framework decorators in the controller signature. Accept and return plain data.
- **Put cross-cutting concerns around, not inside.** Authorization checks, transactions, and logging can wrap the controller as decorators or middleware.

## Known uses

- Application services in domain-driven design and the "interactors" of Robert C. Martin's Clean Architecture play exactly this role.
- Command handler libraries such as MediatR in .NET dispatch each request type to a dedicated handler class, a use case controller.
- Jacobson's Object-Oriented Software Engineering method uses control objects alongside boundary and entity objects, a direct ancestor of the GRASP controller.
- Larman's point-of-sale case study uses a `Register` facade controller to receive operations such as `enterItem` and `endSale`.

## Related patterns

- [Model-View-Controller](../model-view-controller/): a user interface pattern whose controller handles input; it should delegate to a GRASP controller rather than replace it.
- [Front Controller](../front-controller/): a single web entry point that dispatches requests, in the presentation layer above a GRASP controller.
- [Page Controller](../page-controller/): one web handler per page or action, also in the presentation layer.
- [Application Controller](../application-controller/): manages screen navigation and flow, a different responsibility from use case coordination.
- [Service Layer](../service-layer/): an application boundary built from operations that are often GRASP controllers in all but name.
- [Facade](../facade/): the structural pattern behind facade controllers.
- [Pure Fabrication](../pure-fabrication/): a controller is a fabricated class, invented to keep cohesion high and coupling low.
- [Information Expert](../information-expert/): the principle that tells a controller where to delegate.

## References and further reading

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3rd edition, Prentice Hall, 2004. The source of the GRASP Controller, including the facade and use case variants and the bloated controller warning.
- Ivar Jacobson, Magnus Christerson, Patrik Jonsson, and Gunnar Overgaard, *Object-Oriented Software Engineering: A Use Case Driven Approach*, Addison-Wesley, 1992. Boundary, control, and entity objects.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Service Layer, Front Controller, Page Controller, and Application Controller. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Service Layer", in the Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Alistair Cockburn, "Hexagonal Architecture", 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Application services versus domain services.
- Wikipedia, "Entity-control-boundary". <https://en.wikipedia.org/wiki/Entity-control-boundary>
- Wikipedia, "GRASP (object-oriented design)". <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
