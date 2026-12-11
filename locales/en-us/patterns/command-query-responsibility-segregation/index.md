---
title: Command Query Responsibility Segregation
slug: command-query-responsibility-segregation
category: architecture
kind: pattern
summary: Use one model to change state and a separate, purpose-built model to read it, so each side can be designed, stored, and scaled for its own job.
aliases:
  - CQRS
tags:
  - data
  - domain-driven-design
  - scalability
  - read-models
related:
  - command-query-separation
  - event-sourcing
  - materialized-view
  - domain-event
  - transactional-outbox
  - aggregate
  - bounded-context
  - event-driven-architecture
---

# Command Query Responsibility Segregation

## Summary

Command Query Responsibility Segregation (CQRS) splits an application's model in two: a *write model* that validates and applies commands, and one or more *read models* shaped for the queries the screens and reports actually run. The two sides are kept in step, often asynchronously through events. You get simpler, faster reads and a write model free of reporting concerns, and you pay with duplicated data and [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency).

## Also known as

CQRS.

## Intent

Stop forcing one data model to serve two very different jobs. Let the side that enforces business rules be designed around consistency and invariants, and let the side that answers questions be designed around the shape of the answers.

## Problem

A wholesale ordering system has a normalized relational schema: `orders`, `order_lines`, `customers`, `products`, `shipments`. The `Order` class in the domain layer protects the rules: you cannot ship an order that was canceled, and you cannot add lines after it ships.

The trouble starts on the read side. The customer portal's "My orders" page needs the order number, the customer's display name, the number of items, the total, the shipping status, and the tracking link, for 50 orders at a time, sorted and filtered. Building that from the domain model means loading full `Order` aggregates with all their lines, then joining in customers and shipments. The query takes seven joins, the object-relational mapper issues dozens of extra queries, and the page is slow. Meanwhile the sales dashboard wants totals by region and day, and the warehouse wants a pick list grouped by bin.

The team tries to serve all of this from one model. They add denormalized columns to `orders` for the portal, which the write code must now remember to update. They add lazy-loaded properties to `Order` that only the dashboard uses. Reads are 50 times more frequent than writes, but both share one database, so a heavy report slows down order placement. Every change to a screen risks breaking a business rule, and every change to a business rule risks breaking a screen.

## Context and forces

- **Reads and writes have different shapes.** Writes touch one aggregate and must enforce invariants. Reads span many entities and want flat, precomputed rows.
- **Reads and writes have different volumes.** Many systems read far more than they write, and want to scale the two independently.
- **One model serving both becomes bloated.** It accumulates fields and methods that matter to only one side.
- **Consistency has a cost.** Keeping a separate read model in step introduces lag, which users and code must tolerate.
- **Complexity has a cost.** Two models, a synchronization mechanism, and their failure modes are more to build, operate, and explain.
- **Most of a system is simple.** CRUD screens with no real business rules gain nothing from the split.

## Solution

Divide the application into a command side and a query side, each with its own model.

- A **command** expresses an intent to change state: `PlaceOrder`, `ShipOrder`. Commands are validated, applied to the write model, and return little or nothing beyond success or failure.
- A **query** asks a question and never changes state: `ListOrdersForCustomer`. Queries read from a read model and do not touch the write model's domain objects at all.

The participants are:

- **Command handlers** load an [Aggregate](../aggregate/) from the write store, invoke behavior on it, and save it.
- **Write model**: the domain objects and the store optimized for consistent updates, often normalized.
- **Synchronization mechanism**: usually [Domain Events](../domain-event/) published reliably (for example with a [Transactional Outbox](../transactional-outbox/)), sometimes database triggers or change data capture, and in the simplest form a synchronous update in the same transaction.
- **Projections** (also called projectors or denormalizers) consume changes and update the read models.
- **Read models**: denormalized tables, documents, or search indexes, each shaped like one screen or one API response. Each is a kind of [Materialized View](../materialized-view/).
- **Query handlers** read from the read models and return data transfer objects directly.

The name comes from Greg Young, who generalized Bertrand Meyer's [Command-Query Separation](../command-query-separation/) principle from individual methods to the architecture of a system. Command-Query Separation says a single method should either change state or return a value, not both. CQRS says the *models* that change state and answer questions should be separate. CQRS is also often paired with [Event Sourcing](../event-sourcing/), where the write model is stored as a sequence of events, but the two are independent: the example below stores current state in an ordinary way and uses events only to update the read side.

Martin Fowler's 2011 description comes with a warning that applies here too: for most systems, CQRS adds risky complexity. Apply it to specific [Bounded Contexts](../bounded-context/) where the read and write needs truly diverge, never as a default for a whole system.

## Structure

```mermaid
flowchart LR
    UI[Client] -->|command| CH[Command handler]
    CH --> WM[Write model / aggregate]
    WM --> WS[(Write store + outbox)]
    WS -->|domain events| PR[Projection]
    PR --> RS[(Read store)]
    UI -->|query| QH[Query handler]
    QH --> RS
```

A command travels through a handler into the write model, which enforces the rules and saves the new state together with the events describing the change. A projection consumes those events and updates one or more read stores. Queries go straight to a read store and never load a domain object. The gap between saving and projecting is where eventual consistency lives: a query issued a few milliseconds after a command may not see its effect yet.

## Example

The write side is a small `Order` aggregate and a command handler. Saving the aggregate also records the events in an outbox, in one transaction, so no change can be saved without its event.

```typescript
type OrderStatus = "placed" | "shipped" | "canceled";

interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; itemCount: number; totalCents: number; at: string }
  | { type: "OrderShipped"; orderId: string; trackingNumber: string; at: string };

class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly lines: readonly OrderLine[],
    private status: OrderStatus,
  ) {}

  static place(id: string, customerId: string, lines: OrderLine[], at: Date): [Order, OrderEvent] {
    if (lines.length === 0) throw new Error("An order needs at least one line");
    if (lines.some((l) => l.quantity <= 0)) throw new Error("Quantities must be positive");
    const order = new Order(id, customerId, lines, "placed");
    return [order, {
      type: "OrderPlaced", orderId: id, customerId,
      itemCount: lines.reduce((n, l) => n + l.quantity, 0),
      totalCents: lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0),
      at: at.toISOString(),
    }];
  }

  ship(trackingNumber: string, at: Date): OrderEvent {
    if (this.status !== "placed") throw new Error(`Cannot ship an order that is ${this.status}`);
    this.status = "shipped";
    return { type: "OrderShipped", orderId: this.id, trackingNumber, at: at.toISOString() };
  }
}

interface OrderWriteStore {
  load(orderId: string): Promise<Order | undefined>;
  saveWithEvents(order: Order, events: OrderEvent[]): Promise<void>; // one transaction: state + outbox
}

class OrderCommandHandler {
  constructor(private readonly store: OrderWriteStore, private readonly now: () => Date = () => new Date()) {}

  async placeOrder(cmd: { orderId: string; customerId: string; lines: OrderLine[] }): Promise<void> {
    if (await this.store.load(cmd.orderId)) return; // retried command: already placed
    const [order, event] = Order.place(cmd.orderId, cmd.customerId, cmd.lines, this.now());
    await this.store.saveWithEvents(order, [event]);
  }

  async shipOrder(cmd: { orderId: string; trackingNumber: string }): Promise<void> {
    const order = await this.store.load(cmd.orderId);
    if (!order) throw new Error(`Unknown order ${cmd.orderId}`);
    const event = order.ship(cmd.trackingNumber, this.now());
    await this.store.saveWithEvents(order, [event]);
  }
}
```

The read side knows nothing about `Order`. A projection turns events into flat rows shaped exactly like the "My orders" page, and the query handler returns them without joins or domain logic.

```typescript
interface OrderSummaryRow {
  orderId: string;
  customerId: string;
  customerName: string;
  itemCount: number;
  totalCents: number;
  status: "placed" | "shipped";
  trackingNumber?: string;
  placedAt: string;
}

interface OrderSummaryStore {
  get(orderId: string): Promise<OrderSummaryRow | undefined>;
  upsert(row: OrderSummaryRow): Promise<void>;
  listByCustomer(customerId: string, limit: number): Promise<OrderSummaryRow[]>;
}

class OrderSummaryProjection {
  constructor(
    private readonly rows: OrderSummaryStore,
    private readonly customerNames: (customerId: string) => Promise<string>,
  ) {}

  // Called by the outbox relay or message consumer, possibly more than once per event.
  async handle(event: OrderEvent): Promise<void> {
    switch (event.type) {
      case "OrderPlaced":
        await this.rows.upsert({
          orderId: event.orderId,
          customerId: event.customerId,
          customerName: await this.customerNames(event.customerId),
          itemCount: event.itemCount,
          totalCents: event.totalCents,
          status: "placed",
          placedAt: event.at,
        });
        break;
      case "OrderShipped": {
        const row = await this.rows.get(event.orderId);
        if (!row) throw new Error(`OrderShipped before OrderPlaced for ${event.orderId}; retry later`);
        await this.rows.upsert({ ...row, status: "shipped", trackingNumber: event.trackingNumber });
        break;
      }
    }
  }
}

class OrderQueries {
  constructor(private readonly rows: OrderSummaryStore) {}

  listForCustomer(customerId: string, limit = 50): Promise<OrderSummaryRow[]> {
    return this.rows.listByCustomer(customerId, Math.min(limit, 200));
  }
}

// Wiring, with stores provided by your infrastructure.
declare const writeStore: OrderWriteStore;
declare const summaryStore: OrderSummaryStore;
declare function lookupCustomerName(customerId: string): Promise<string>;

const commands = new OrderCommandHandler(writeStore);
const projection = new OrderSummaryProjection(summaryStore, lookupCustomerName);
const queries = new OrderQueries(summaryStore);

await commands.placeOrder({
  orderId: "ord-1042",
  customerId: "cust-77",
  lines: [{ sku: "BOLT-M8", quantity: 500, unitPriceCents: 12 }],
});
// The outbox relay delivers OrderPlaced to projection.handle(...) shortly afterward.
const page = await queries.listForCustomer("cust-77");
```

Notice what the split buys you. The `Order` class has no display fields, no lazy loading, and no reporting methods. The read rows carry a denormalized customer name, so the portal never joins. You could add a second projection that feeds a search index or a daily sales table without touching the write side at all. Notice also what it costs: the projection must be [idempotent](https://en.wikipedia.org/wiki/Idempotence) because messages can be delivered twice, it must cope with events arriving out of order, and `page` may not include `ord-1042` yet.

## When to use

- Read and write workloads differ sharply in shape, volume, or scaling needs, and one model serves neither well.
- A collaborative domain with real business rules on the write side, where you want aggregates free of display and reporting concerns.
- Several consumers need different views of the same data: a portal list, a search index, an analytics table.
- You already publish domain events, or use Event Sourcing, so projections are a natural next step.
- Users can tolerate a short delay between making a change and seeing it everywhere, or the UI can hide that delay.

## When to not use

- Simple CRUD screens where the read shape matches the write shape. A single model with a few well-chosen queries is far cheaper.
- The whole system by default. Apply CQRS to the bounded contexts that need it and leave the rest alone.
- Users or downstream processes require every read to reflect the latest write, and you cannot design around the lag.
- A team new to messaging, idempotency, and eventual consistency, on a deadline. The failure modes are subtle and the debugging is hard.
- When a read replica or a [Materialized View](../materialized-view/) in the same database would solve the performance problem on its own.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each model is simpler and focused on one job | Two models, plus synchronization code, to build and maintain |
| Read models are shaped per screen, so queries are fast and trivial | Eventual consistency surfaces as "I saved it but don't see it" |
| Reads and writes scale independently, even on different stores | Projections must handle duplicates, reordering, and rebuilds |
| New views can be added without touching business logic | More infrastructure: queues, relays, monitoring of projection lag |
| Write model stays free of reporting and display concerns | Easy to over-apply, turning simple features into distributed systems |

The central tension is between model clarity and system simplicity. The split makes each half dramatically easier to reason about, but the whole becomes a small distributed system, with lag, delivery guarantees, and rebuild procedures. That trade is worth it when read and write needs really diverge, and a poor one when they do not. A useful intermediate step is to keep separate command and query code paths over one database first; you gain most of the code clarity and can move to separate stores later if load demands it.

## Implementation notes

- **Start in one database.** Separate code paths and read tables in the same database, updated in the same transaction, give you CQRS without eventual consistency. Move to asynchronous projections only when you need to.
- **Publish events reliably.** Writing state and then publishing to a broker in two steps loses events on crashes. Use a [Transactional Outbox](../transactional-outbox/) or change data capture.
- **Make projections idempotent and rebuildable.** Track the last processed event position per projection, and keep a way to replay history into a fresh read model.
- **Handle read-your-writes in the UI.** Return the new identifier and version from the command, then either show an optimistic result or poll the read model until it reaches that version.
- **Keep commands small and intention-revealing.** `ShipOrder` is better than `UpdateOrder` with a status field, because it tells the write model what rule to enforce.
- **Monitor projection lag** as a first-class metric. Stale read models are an outage that no error log reports.

## Known uses

- Greg Young and Udi Dahan popularized the pattern in the .NET community around 2009 and 2010.
- Axon Framework, for Java, provides command buses, event handlers, and query handlers built around CQRS.
- Microsoft's eShopOnContainers reference application uses a simplified CQRS approach in its ordering microservice, documented in Microsoft's .NET microservices architecture guide.
- EventStoreDB (now KurrentDB) is commonly paired with CQRS projections in event-sourced systems.

## Related patterns

- [Command-Query Separation](../command-query-separation/): the method-level principle CQRS extends to whole models.
- [Event Sourcing](../event-sourcing/): a common partner that stores the write model as events; independent of CQRS.
- [Materialized View](../materialized-view/): the read models in CQRS are materialized views maintained from the write side.
- [Domain Event](../domain-event/): the usual messages that carry changes from the write model to the projections.
- [Transactional Outbox](../transactional-outbox/): publishes those events reliably alongside the state change.
- [Aggregate](../aggregate/): the consistency boundary command handlers load and save.
- [Bounded Context](../bounded-context/): the scope at which to decide whether CQRS is worth it.
- [Event-Driven Architecture](../event-driven-architecture/): the broader style that asynchronous projections belong to.

## References and further reading

- Greg Young, "CQRS Documents", 2010. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler, "CQRS", martinfowler.com, 2011. <https://martinfowler.com/bliki/CQRS.html>
- Udi Dahan, "Clarified CQRS", 2009. <https://udidahan.com/2009/12/09/clarified-cqrs/>
- Microsoft, "CQRS pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs>
- Chris Richardson, "Pattern: Command Query Responsibility Segregation (CQRS)", microservices.io. <https://microservices.io/patterns/data/cqrs.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. The source of Command-Query Separation.
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Chapter 4 covers CQRS as an architectural option.
- Wikipedia, "Command Query Responsibility Segregation". <https://en.wikipedia.org/wiki/Command_Query_Responsibility_Segregation>
