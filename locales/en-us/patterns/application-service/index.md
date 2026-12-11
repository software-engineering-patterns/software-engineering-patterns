---
title: Application Service
slug: application-service
category: domain-driven-design
kind: pattern
summary: A thin service at the edge of the domain model that runs one use case at a time, loading aggregates, telling them what to do, and committing the result, while keeping business rules out of itself.
aliases:
  - Use Case Handler
  - Command Handler
  - Interactor
tags:
  - domain-driven-design
  - application-layer
  - use-cases
  - transactions
related:
  - domain-service
  - service-layer
  - aggregate
  - repository
  - unit-of-work
  - domain-event
  - hexagonal-architecture
  - data-transfer-object
---

# Application Service

## Summary

An application service is the entry point for one use case of a bounded context. It receives a request from the outside world, loads the aggregates involved, asks them to do the work, persists the result inside a transaction, and returns something the caller can use. It coordinates; it does not decide. The business rules stay in the domain model, so the application service reads like a short script of the use case.

## Also known as

Use Case Handler, Command Handler (when each use case is a command object with its own handler), and Interactor in Robert C. Martin's Clean Architecture vocabulary.

## Intent

Give every use case a single, explicit home that handles the technical chores around the domain model (transactions, security, persistence, event publication, translation of inputs and outputs) so that the domain objects can stay free of them, and so that every adapter (HTTP, message consumer, command-line tool, test) drives the system through the same doorway.

## Problem

Picture an online shop whose order logic grew inside HTTP controllers. The `POST /orders` handler parses JSON, checks that the user owns the account, looks up prices, validates quantities, computes totals, writes three tables, and publishes a message to the warehouse. A year later the business adds a bulk import that creates orders from a CSV file, and a support tool that places orders on a customer's behalf. Each new entry point copies a slightly different slice of the controller. One copy forgets the currency check. Another publishes the warehouse message before the database commit, so a rolled-back order still gets picked and packed.

The opposite failure is just as common. A team that has read about rich domain models pushes everything into the `Order` class, including the database transaction, the permission check, and the message broker client. Now the order cannot be unit tested without a database, and the domain model depends on infrastructure it should not know about.

What is missing is a layer in between: a place that knows the steps of "place an order" as a use case, owns the transaction and the plumbing, and delegates every actual business decision to the model.

## Context and forces

- **One use case, many entry points.** The same operation is triggered from a web API, a queue consumer, a scheduled job, and tests. The behavior must be identical in every case.
- **Rules belong in the model.** Domain-driven design (see [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design)) puts business invariants in entities and aggregates, where they are expressed in the ubiquitous language and tested in isolation.
- **Somebody has to own the transaction.** A [database transaction](https://en.wikipedia.org/wiki/Database_transaction) has to begin and end somewhere, and the aggregate should not be the one doing it.
- **Security and auditing are cross-cutting.** Checking whether this caller may perform this operation is an application concern, usually not a domain rule.
- **Infrastructure must stay replaceable.** Repositories, clocks, and message publishers are ports; something has to receive their implementations and wire them to the model.
- **Thin is good, empty is suspicious.** A coordinator that grows business logic becomes a [Transaction Script](../transaction-script/), and a model with no behavior becomes an [Anemic Domain Model](../anemic-domain-model/).

## Solution

Create an application layer that sits between the adapters and the domain model. Give it one method (or one handler class) per use case. Each method follows a recognizable rhythm:

1. Accept a plain input, usually a command or a [Data Transfer Object](../data-transfer-object/) with primitive fields.
2. Check that the caller is allowed to do this.
3. Fetch the aggregates it needs from [Repositories](../repository/), and any outside data the domain needs through ports.
4. Call intention-revealing methods on the aggregates (or on a [Domain Service](../domain-service/) when an operation spans several objects).
5. Save the aggregates and record the [Domain Events](../domain-event/) they raised, all within one transaction.
6. Return a small result, such as an identifier or a read model, never the live aggregate.

The participants are:

- **Application service**: the coordinator. Stateless apart from its injected collaborators.
- **Command or request object**: the input, shaped for the use case rather than for the database.
- **Aggregates and domain services**: where every business decision is made.
- **Ports**: interfaces for repositories, transaction control, clocks, and outboxes, implemented in the infrastructure layer.
- **Adapters**: controllers, consumers, and tests that translate their world into commands and call the service.

The test for whether a line belongs in the application service is simple: would a domain expert recognize it as a business rule? If yes, push it into the model. If it is about loading, saving, authorizing, or translating, it stays.

Vaughn Vernon also recommends that each application service method modify a single [Aggregate](../aggregate/) per transaction and use domain events for anything that should happen to other aggregates afterward. That keeps transactions short and contention low.

## Structure

```mermaid
flowchart LR
    HTTP[HTTP controller] --> AS
    Queue[Queue consumer] --> AS
    Test[Test] --> AS
    AS[Application service] -->|load and save| Repo[(Repository port)]
    AS -->|begin and commit| Tx[Transaction port]
    AS -->|tell| Agg[Aggregate]
    AS -->|append events| Outbox[Outbox port]
    Agg -->|raises| Events[Domain events]
```

Every adapter converts its input into a command and calls the same application service method. The service opens a transaction, loads the aggregate through a repository, tells the aggregate what to do, saves it, and appends the events the aggregate raised to an outbox in the same transaction. Arrows point inward: the domain model knows nothing about the service, and the service knows the infrastructure only through interfaces.

## Example

An ordering context exposes two use cases: placing an order and canceling one. First, an abridged domain model. Note that the business rules (at least one line, positive whole quantities, one currency) live here.

```typescript
// ---- Domain layer (abridged): business rules live here ----
export type Money = { amountCents: number; currency: "USD" | "EUR" };

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export interface OrderLine { sku: string; quantity: number; unitPrice: Money }

export type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; totalCents: number; occurredAt: Date }
  | { type: "OrderCanceled"; orderId: string; reason: string; occurredAt: Date };

export class Order {
  private events: OrderEvent[] = [];

  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    private status: "placed" | "canceled",
  ) {}

  static place(id: string, customerId: string, lines: OrderLine[], now: Date): Order {
    if (lines.length === 0) throw new DomainError("An order needs at least one line");
    if (lines.some((l) => !Number.isInteger(l.quantity) || l.quantity <= 0)) {
      throw new DomainError("Quantities must be positive whole numbers");
    }
    if (new Set(lines.map((l) => l.unitPrice.currency)).size > 1) {
      throw new DomainError("All lines must use one currency");
    }
    const order = new Order(id, customerId, lines, "placed");
    order.events.push({
      type: "OrderPlaced", orderId: id, customerId,
      totalCents: order.total().amountCents, occurredAt: now,
    });
    return order;
  }

  cancel(reason: string, now: Date): void {
    if (this.status === "canceled") return; // canceling twice is harmless
    this.status = "canceled";
    this.events.push({ type: "OrderCanceled", orderId: this.id, reason, occurredAt: now });
  }

  total(): Money {
    const amountCents = this.lines.reduce((sum, l) => sum + l.unitPrice.amountCents * l.quantity, 0);
    return { amountCents, currency: this.lines[0]!.unitPrice.currency };
  }

  pullEvents(): OrderEvent[] {
    const raised = this.events;
    this.events = [];
    return raised;
  }
}

// Ports, implemented in the infrastructure layer
export interface OrderRepository {
  nextId(): string;
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
export interface PriceList { unitPrice(sku: string): Promise<Money | undefined> }
export interface Outbox { append(events: readonly OrderEvent[]): Promise<void> }
export interface TransactionRunner { inTransaction<T>(work: () => Promise<T>): Promise<T> }
export interface Clock { now(): Date }
```

Now the application service. Each method is a short script: authorize, gather, tell, save, publish. No line in it computes a total or decides whether an order is valid.

```typescript
// ---- Application layer: one method per use case ----
export interface PlaceOrderCommand { customerId: string; lines: { sku: string; quantity: number }[] }
export interface CancelOrderCommand { orderId: string; reason: string }
export interface Caller { userId: string; roles: readonly string[] }

export class ForbiddenError extends Error {}
export class NotFoundError extends Error {}
export class UnknownProductError extends Error {}

export class OrderingService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly prices: PriceList,
    private readonly outbox: Outbox,
    private readonly tx: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  async placeOrder(command: PlaceOrderCommand, caller: Caller): Promise<{ orderId: string; totalCents: number }> {
    if (caller.userId !== command.customerId) {
      throw new ForbiddenError("Customers can only place orders for themselves");
    }

    const lines: OrderLine[] = [];
    for (const { sku, quantity } of command.lines) {
      const unitPrice = await this.prices.unitPrice(sku);
      if (!unitPrice) throw new UnknownProductError(sku);
      lines.push({ sku, quantity, unitPrice });
    }

    return this.tx.inTransaction(async () => {
      const order = Order.place(this.orders.nextId(), command.customerId, lines, this.clock.now());
      await this.orders.save(order);
      await this.outbox.append(order.pullEvents());
      return { orderId: order.id, totalCents: order.total().amountCents };
    });
  }

  async cancelOrder(command: CancelOrderCommand, caller: Caller): Promise<void> {
    await this.tx.inTransaction(async () => {
      const order = await this.orders.findById(command.orderId);
      if (!order) throw new NotFoundError(command.orderId);
      const allowed = order.customerId === caller.userId || caller.roles.includes("support");
      if (!allowed) throw new ForbiddenError("Not allowed to cancel this order");

      order.cancel(command.reason, this.clock.now());
      await this.orders.save(order);
      await this.outbox.append(order.pullEvents());
    });
  }
}
```

Finally, two adapters driving the same use case: an HTTP handler that maps errors to status codes, and a test that wires in-memory fakes.

```typescript
// ---- Adapter: HTTP (framework-neutral) ----
type HttpResponse = { status: number; body: unknown };

export async function postOrder(body: unknown, caller: Caller, service: OrderingService): Promise<HttpResponse> {
  const command = parsePlaceOrderCommand(body); // shape checks only, no business rules
  try {
    return { status: 201, body: await service.placeOrder(command, caller) };
  } catch (error) {
    if (error instanceof DomainError || error instanceof UnknownProductError) {
      return { status: 422, body: { error: error.message } };
    }
    if (error instanceof ForbiddenError) return { status: 403, body: { error: error.message } };
    throw error;
  }
}
declare function parsePlaceOrderCommand(body: unknown): PlaceOrderCommand;

// ---- Adapter: a test with in-memory fakes ----
class InMemoryOrders implements OrderRepository {
  readonly rows = new Map<string, Order>();
  private sequence = 0;
  nextId(): string { return `ord-${++this.sequence}`; }
  async findById(id: string) { return this.rows.get(id); }
  async save(order: Order) { this.rows.set(order.id, order); }
}

const published: OrderEvent[] = [];
const service = new OrderingService(
  new InMemoryOrders(),
  { unitPrice: async (sku) => (sku === "MUG-01" ? { amountCents: 1200, currency: "USD" } : undefined) },
  { append: async (events) => { published.push(...events); } },
  { inTransaction: (work) => work() },
  { now: () => new Date("2026-03-01T10:00:00Z") },
);

const result = await service.placeOrder(
  { customerId: "c-42", lines: [{ sku: "MUG-01", quantity: 2 }] },
  { userId: "c-42", roles: [] },
);
console.log(result, published.map((e) => e.type)); // { orderId: 'ord-1', totalCents: 2400 } [ 'OrderPlaced' ]
```

The test exercises the full use case, authorization and event publication included, in milliseconds. A separate set of unit tests covers `Order` directly, and a few integration tests check the real repository and transaction runner.

## When to use

- Your bounded context has a real domain model (aggregates with behavior) and you need a clean place to coordinate it.
- The same operation is triggered from more than one adapter: an API, a message consumer, a batch job, an admin tool.
- You want transactions, authorization, and event publication handled consistently, in one layer you can read top to bottom.
- You are using [Hexagonal Architecture](../hexagonal-architecture/) or a similar ports-and-adapters style; application services are the natural implementation of the inbound ports.
- You want fast tests of whole use cases with fake infrastructure.

## When to not use

- For simple create, read, update, and delete screens over a table, where there is no meaningful domain logic. A thin controller over a data access layer is honest and cheaper.
- When the logic is mostly procedural and you have deliberately chosen a [Transaction Script](../transaction-script/). Wrapping scripts in "application services" adds names without adding structure.
- For pure queries. Read-side requests can bypass the domain model and go straight to a query service or read model, especially under [Command Query Responsibility Segregation](../command-query-responsibility-segregation/).
- As a home for business rules that do not fit neatly on one entity. Those belong in a [Domain Service](../domain-service/), not in the coordinator.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One explicit place per use case, easy to find and read | Another layer and another set of types to maintain |
| Domain model stays free of transactions, security, and infrastructure | Easy to let business logic leak in, producing an anemic model |
| Every adapter gets identical behavior | Mapping between commands, aggregates, and results can feel repetitive |
| Whole use cases are testable with in-memory fakes | Transaction boundaries chosen per method can be too coarse or too fine |
| Natural place for authorization, auditing, and metrics | Large contexts can end up with sprawling service classes |

The central tension is between coordination and decision. The application service needs enough knowledge to sequence a use case, and that knowledge tempts you to add "just one" conditional that is really a business rule. Each such shortcut is small, but together they hollow out the domain model until the services are transaction scripts with extra ceremony. Resist it by asking whether a domain expert would recognize the rule, and by keeping the service methods short enough that an added `if` stands out in review.

## Implementation notes

- **Application service versus domain service.** A [Domain Service](../domain-service/) expresses a business operation in the ubiquitous language (for example, "transfer funds between accounts") and is part of the model. An application service expresses a use case and has no business vocabulary of its own beyond the steps. If you could explain the method to a domain expert without mentioning repositories or transactions, it is probably a domain service.
- **Application service versus Service Layer.** Martin Fowler's [Service Layer](../service-layer/) from *Patterns of Enterprise Application Architecture* is the broader idea: a layer that defines an application's boundary and its set of operations. Fowler describes a range from a thin "domain facade" over a rich model to an "operation script" style that contains logic. The DDD application service is the thin end of that range.
- **Return small results.** Return identifiers, status values, or purpose-built read models. Returning the aggregate invites callers to modify it outside the transaction.
- **Keep transactions in one place.** Either the application service controls the transaction directly, or it delegates to a [Unit of Work](../unit-of-work/) or a decorator. Do not let repositories commit on their own.
- **Publish events reliably.** Writing events to an outbox in the same transaction as the aggregate (see [Transactional Outbox](../transactional-outbox/)) avoids the classic bug where a message is sent for a change that was rolled back.
- **Commands as objects.** Many teams model each use case as a command type plus a handler class. This makes cross-cutting behavior (logging, retries, validation) easy to add with decorators or a [Mediator](../mediator/), at the cost of more files.
- **Validation split.** Check the shape of input (types, required fields, string lengths) in the adapter or command object. Check business validity in the model. The application service should not do either beyond what it needs to load data.
- **Idempotency.** Use cases triggered by messages may run twice. Accept an idempotency key or a client-generated identifier in the command and let the service detect duplicates.

## Known uses

- Vaughn Vernon's sample code for *Implementing Domain-Driven Design* (the IDDD_Samples repository) organizes each bounded context with an `application` package of application services in front of the domain model.
- Microsoft's eShopOnContainers reference application implements the ordering microservice's application layer as command handlers dispatched through MediatR, as described in the .NET microservices architecture guide.
- *Architecture Patterns with Python* (Percival and Gregory) builds its example system around a service layer of use-case functions that later become message handlers.

## Related patterns

- [Domain Service](../domain-service/): holds business operations that span entities; the application service calls it.
- [Service Layer](../service-layer/): Fowler's more general pattern of which the application service is a thin, DDD-flavored form.
- [Aggregate](../aggregate/): the unit an application service loads, changes, and saves, ideally one per transaction.
- [Repository](../repository/): how the application service obtains and stores aggregates.
- [Unit of Work](../unit-of-work/): a common way to implement the transaction the service controls.
- [Domain Event](../domain-event/): raised by aggregates and published by the application service after the change is saved.
- [Hexagonal Architecture](../hexagonal-architecture/): application services implement the inbound ports of the hexagon.
- [Data Transfer Object](../data-transfer-object/): the shape of commands and results crossing the application boundary.

## References and further reading

- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 14, "Application". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Introduces the application layer in the discussion of layered architecture. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Service Layer". <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Harry Percival and Bob Gregory, *Architecture Patterns with Python*, O'Reilly, 2020, chapter 4, "Our First Use Case: Flask API and Service Layer". <https://www.cosmicpython.com/book/chapter_04_service_layer.html>
- Microsoft, "Designing the microservice application layer and Web API", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-application-layer-web-api-design>
- Martin Fowler, "AnemicDomainModel", martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Vaughn Vernon, IDDD_Samples, GitHub. <https://github.com/VaughnVernon/IDDD_Samples>
