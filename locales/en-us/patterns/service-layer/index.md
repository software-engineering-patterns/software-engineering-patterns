---
title: Service Layer
slug: service-layer
category: enterprise-application
kind: pattern
summary: Define the application's boundary as a set of operations that coordinate domain logic, transactions, and side effects, so every client gets the same behavior.
aliases:
  - Application layer
  - Application service layer
tags:
  - poeaa
  - layering
  - transactions
  - application-boundary
related:
  - application-service
  - domain-service
  - domain-model
  - transaction-script
  - facade
  - remote-facade
  - layered-architecture
  - unit-of-work
---

# Service Layer

## Summary

A service layer is a set of application operations, such as `placeOrder` or `refundPayment`, that sits between the outside world (web controllers, message consumers, command-line tools) and the domain logic. Each operation owns the transaction, calls the domain logic, and triggers side effects like emails and events. Every client calls the same operations, so the web app, the mobile API, and the nightly job all behave the same way.

## Also known as

Application layer, or application service layer. In [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design), each operation of this layer is an [Application Service](../application-service/).

## Intent

Define an application's boundary with a layer of services that establishes a set of available operations and coordinates the application's response in each operation. That is close to the PoEAA catalog's own wording; the practical point is to keep coordination out of both the user interface and the domain model.

## Problem

An online marketplace started with a web storefront. The "place order" logic grew inside the HTTP controller: parse the request, start a transaction, load the cart, call the domain model to create an order, reserve stock, commit, send a confirmation email, publish an event for the warehouse.

Then came a mobile API. Someone copied the controller and adapted it, forgetting to publish the warehouse event. Then came a bulk-import job for business customers, which called the domain model directly and skipped stock reservation entirely. Then an admin screen. Four entry points now do roughly the same thing in slightly different ways, and every bug fix has to be applied four times.

The domain model is fine. What is missing is a single place that says "this is what placing an order means for this application": which objects to load, which transaction to open, which side effects to fire, and in what order.

## Context and forces

- **Many clients, one behavior.** Web, mobile, batch, messaging, and admin clients must all apply the same operation in the same way.
- **Transactions need an owner.** Somebody must decide where a transaction starts and ends. Controllers are the wrong place, and domain objects should not know about transactions.
- **Side effects span systems.** An operation often touches the database, a message broker, email, and a payment provider. Coordinating them is application logic, not domain logic.
- **Security and validation repeat.** Authorization checks and input validation belong at the boundary, once.
- **Thin is good, empty is wasteful.** A layer that only forwards calls adds indirection without value.
- **Domain logic should stay in the domain.** Coordination code that starts making business decisions leads to an [Anemic Domain Model](../anemic-domain-model/).

## Solution

Group the application's use cases into service classes or modules, one public operation per use case. Each operation:

1. Accepts plain input (a command or [Data Transfer Object](../data-transfer-object/)), not HTTP requests or UI types.
2. Checks authorization and validates input shape.
3. Opens a transaction, often through a [Unit of Work](../unit-of-work/).
4. Loads domain objects, calls their behavior, and saves them; or, for simpler applications, runs a [Transaction Script](../transaction-script/) directly.
5. Commits, then triggers side effects such as notifications and integration events.
6. Returns a plain result.

Fowler describes two flavors. In a **domain facade** style, the service layer is a thin [Facade](../facade/) over a rich [Domain Model](../domain-model/), and almost all business logic lives in the model. In an **operation script** style, the services contain the application logic themselves, as transaction scripts, and delegate only shared domain rules. He also distinguishes *domain logic* (rules about the business itself) from *application logic* (coordination, notifications, workflow), and the service layer is where application logic belongs.

The participants are:

- **Clients**: controllers, message handlers, schedulers, and tests. They translate their protocol into service calls.
- **Service operations**: one per use case, owning the transaction and coordination.
- **Domain logic**: a domain model, table modules, or shared rule functions.
- **Infrastructure ports**: repositories, gateways, notifiers, and event publishers, injected into the services.

## Structure

```mermaid
flowchart TB
    W[Web controller] --> S
    M[Mobile API] --> S
    B[Batch import job] --> S
    Q[Message consumer] --> S
    subgraph S[Service layer]
      PO[placeOrder]
      CO[cancelOrder]
    end
    PO --> D[Domain model]
    CO --> D
    PO --> R[(Repositories)]
    PO --> N[Notifier and event publisher]
    R --> DB[(Database)]
```

All four clients now call `placeOrder`. The service decides the transaction boundary, loads and saves aggregates through repositories, and calls the notifier after commit. The domain model below it knows nothing about who called or how the result will be shown.

## Example

```typescript
// Domain (simplified): the rules live here.
export class DomainError extends Error {}

export class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: ReadonlyArray<{ sku: string; quantity: number; unitPriceCents: number }>,
    private status: "placed" | "canceled",
  ) {}
  static place(customerId: string, lines: Order["lines"]): Order {
    if (lines.length === 0) throw new DomainError("Order needs at least one line");
    return new Order(crypto.randomUUID(), customerId, lines, "placed");
  }
  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  cancel(): void {
    if (this.status !== "placed") throw new DomainError(`Order is already ${this.status}`);
    this.status = "canceled";
  }
}

// Ports the service depends on.
export interface Catalog { pricesFor(skus: string[]): Promise<Map<string, number>> }
export interface Inventory { reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<void> }
export interface OrderRepository { get(id: string): Promise<Order>; save(order: Order): Promise<void> }
export interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }
export interface Notifier { orderConfirmation(order: Order): Promise<void> }
export interface EventPublisher { publish(type: string, payload: object): Promise<void> }

// Input and output are plain data, not HTTP types.
export interface PlaceOrderCommand {
  actorId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
}
export interface PlaceOrderResult { orderId: string; totalCents: number }

export class ForbiddenError extends Error {}

export class OrderService {
  constructor(
    private readonly deps: {
      uow: UnitOfWork;
      orders: OrderRepository;
      catalog: Catalog;
      inventory: Inventory;
      notifier: Notifier;
      events: EventPublisher;
      canActFor: (actorId: string, customerId: string) => Promise<boolean>;
    },
  ) {}

  async placeOrder(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    if (!(await this.deps.canActFor(command.actorId, command.customerId))) {
      throw new ForbiddenError("Not allowed to order for this customer");
    }

    const order = await this.deps.uow.run(async () => {
      const prices = await this.deps.catalog.pricesFor(command.lines.map((l) => l.sku));
      const priced = command.lines.map((l) => {
        const unitPriceCents = prices.get(l.sku);
        if (unitPriceCents === undefined) throw new DomainError(`Unknown product ${l.sku}`);
        return { ...l, unitPriceCents };
      });
      const placed = Order.place(command.customerId, priced); // domain rule
      await this.deps.inventory.reserve(placed.id, command.lines);
      await this.deps.orders.save(placed);
      return placed;
    });

    // Side effects after commit; failures here must not undo the order.
    await this.deps.events.publish("order.placed", { orderId: order.id, totalCents: order.totalCents });
    await this.deps.notifier.orderConfirmation(order).catch((e) => console.error("email failed", e));

    return { orderId: order.id, totalCents: order.totalCents };
  }

  async cancelOrder(actorId: string, orderId: string): Promise<void> {
    await this.deps.uow.run(async () => {
      const order = await this.deps.orders.get(orderId);
      if (!(await this.deps.canActFor(actorId, order.customerId))) throw new ForbiddenError("Not your order");
      order.cancel();
      await this.deps.orders.save(order);
    });
    await this.deps.events.publish("order.canceled", { orderId });
  }
}
```

Two clients using the same operation:

```typescript
declare const orderService: OrderService;
declare function currentUserId(request: Request): string;

// HTTP controller: translate protocol, call service, translate result.
export async function postOrder(request: Request): Promise<Response> {
  const body = (await request.json()) as Omit<PlaceOrderCommand, "actorId">;
  try {
    const result = await orderService.placeOrder({ ...body, actorId: currentUserId(request) });
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ForbiddenError) return new Response(null, { status: 403 });
    if (error instanceof DomainError) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
}

// Bulk import job: same operation, same rules, no copy-paste.
export async function importOrders(rows: { customerId: string; sku: string; quantity: number }[]): Promise<void> {
  for (const row of rows) {
    await orderService.placeOrder({
      actorId: "system:bulk-import",
      customerId: row.customerId,
      lines: [{ sku: row.sku, quantity: row.quantity }],
    });
  }
}
```

The controller knows HTTP and nothing about transactions. The import job knows CSV rows and nothing about stock reservation. `Order.place` and `Order.cancel` hold the business rules. `OrderService` holds the recipe: authorize, open a unit of work, call the domain, save, then notify. Publishing events after commit is simple but can lose an event if the process crashes in between; the [Transactional Outbox](../transactional-outbox/) pattern closes that gap.

## When to use

- The application has more than one kind of client (web, mobile, API, batch, messaging) that performs the same operations.
- Operations need transactions that span several domain objects or repositories.
- Operations trigger side effects across systems: emails, events, payment calls, audit logs.
- You want a clear list of what the application can do, useful for authorization, documentation, and testing.
- You use a [Domain Model](../domain-model/) and need somewhere outside it to coordinate persistence and infrastructure.
- You plan to expose operations remotely and want a local interface to put a [Remote Facade](../remote-facade/) in front of.

## When to not use

- A small application with a single client and simple logic, where controllers calling transaction scripts directly are clear enough.
- When every service method would only forward a call to one domain method with no transaction, authorization, or side effects. That layer is pure overhead.
- As a place to put business rules because it is convenient. Rules that belong to the business belong in the domain; moving them up yields an [Anemic Domain Model](../anemic-domain-model/).
- As a network boundary by default. A service layer is an in-process API; making every call remote adds latency and failure modes. Add remoting deliberately.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One implementation of each use case for every client | Adds a layer, and its indirection, to every request |
| Clear owner for transactions and side effects | Risk of becoming a dumping ground for business logic |
| Central place for authorization and input validation | Can grow into large "god services" if not split by use case or area |
| Domain model stays free of infrastructure concerns | Thin services can feel like boilerplate in simple applications |
| Easy to test use cases with fake repositories and notifiers | Deciding what is application logic versus domain logic takes judgment |
| Natural seam for remote facades, APIs, and messaging | Coarse transaction boundaries can hide contention problems |

The central tension is between thin coordination and creeping logic. A good service layer reads like a short recipe: check, load, call, save, notify. The moment it starts computing discounts or deciding whether an order can be canceled, business rules are leaking out of the domain, and the next client that bypasses the service will get them wrong. Fowler's advice is to keep the layer as thin as you can, and to remember that if you have only one client and no transactional complexity, you may not need it at all.

## Implementation notes

- **One operation per use case.** Name operations after what the user wants (`placeOrder`, `requestRefund`), not after CRUD verbs on tables.
- **Plain input and output.** Accept commands or DTOs and return plain results. Never let HTTP, UI, or ORM types cross the boundary.
- **Own the transaction.** Open and commit it in the service, typically through a [Unit of Work](../unit-of-work/). Keep transactions short and avoid network calls inside them when you can.
- **Side effects after commit.** Send emails and publish events after the transaction succeeds, or record them in an outbox inside it.
- **Split by area.** Group operations by subdomain (`OrderService`, `BillingService`) or use one class per use case to avoid a single bloated service.
- **Distinguish from domain services.** A [Domain Service](../domain-service/) holds business logic that does not fit a single entity and lives in the domain layer. A service layer operation coordinates; it should not be the home of business rules.
- **Test at this layer.** Service-level tests with in-memory fakes give you fast, behavior-focused coverage of every use case.

## Known uses

- Spring applications conventionally use `@Service` classes with `@Transactional` methods as the service layer.
- The .NET microservices architecture guide from Microsoft describes an application layer of commands and handlers coordinating a DDD domain model.
- Clean Architecture's "use case interactors" and Hexagonal Architecture's application core are variations of the same idea.
- Fowler's PoEAA uses a revenue recognition service that coordinates the domain and sends notifications, illustrating the domain facade style.

## Related patterns

- [Application Service](../application-service/): the DDD name for an operation in this layer.
- [Domain Service](../domain-service/): business logic that belongs to the domain but not to one entity; called by the service layer.
- [Domain Model](../domain-model/): what the service layer usually coordinates.
- [Transaction Script](../transaction-script/): an alternative or a building block; service operations can be scripts themselves.
- [Facade](../facade/): the general pattern; a service layer is a facade over the domain.
- [Remote Facade](../remote-facade/): a coarse-grained remote interface often placed in front of the service layer.
- [Layered Architecture](../layered-architecture/): the service layer is one of the layers.
- [Unit of Work](../unit-of-work/): the usual mechanism for the transaction the service owns.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 9 (Service Layer, contributed by Randy Stafford). <https://martinfowler.com/books/eaa.html>
- Randy Stafford, "Service Layer", PoEAA catalog. <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The application layer and services. <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 14, "Application". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft, "Design a DDD-oriented microservice", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Alistair Cockburn, "Hexagonal Architecture", 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Martin Fowler, "AnemicDomainModel", martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia, "Service layer pattern". <https://en.wikipedia.org/wiki/Service_layer_pattern>
