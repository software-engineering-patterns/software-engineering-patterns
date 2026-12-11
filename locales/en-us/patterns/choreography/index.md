---
title: Choreography
slug: choreography
category: cloud
kind: pattern
summary: Let each service react to events from the others and publish its own, so a business process emerges from local decisions with no central coordinator.
aliases:
  - Event choreography
  - Service choreography
  - Choreography-based saga
tags:
  - microservices
  - event-driven
  - distributed-systems
  - messaging
related:
  - orchestration
  - saga
  - event-driven-architecture
  - publish-subscribe-channel
  - process-manager
  - transactional-outbox
  - idempotent-receiver
  - correlation-identifier
---

# Choreography

## Summary

In choreography, a multistep business process has no conductor. Each service subscribes to the events it cares about, does its own piece of work, and publishes an event describing what happened. The overall flow is the sum of these local reactions, and no single component holds the whole plan.

## Also known as

Event choreography, service choreography. When the process is a distributed transaction with compensations, it is often called a choreography-based saga.

## Intent

Coordinate work across independently deployed services without a central coordinator, so that each service stays autonomous, new participants can join by subscribing, and no single component becomes a bottleneck or a single point of failure for the process.

## Problem

Picture an online store split into an Order service, an Inventory service, a Payment service, and a Shipping service. Placing an order touches all four: reserve stock, charge the card, book a courier, and confirm the order. If anything fails, earlier steps need undoing: release the stock, refund the charge.

The first version is usually a chain of synchronous calls. The Order service calls Inventory, then Payment, then Shipping, and waits for each. That works until Payment is slow for ten minutes and order placement stops entirely, because every request is parked waiting for it. It also means the Order service knows the API of every other service, so a change to the shipping contract needs a coordinated release of Order. And when marketing asks for a loyalty-points service that awards points after payment, someone has to edit the Order service again, even though orders have nothing to do with loyalty points.

The team wants services that can be deployed, scaled, and taken down independently, and a process that tolerates one participant being temporarily unavailable. They also want to add new reactions to existing business events without touching the services that produce them.

## Context and forces

- **Autonomy.** Each team wants to own its service end to end and release it on its own schedule.
- **Temporal decoupling.** A participant that is down for a few minutes should delay the process, not break it.
- **Extensibility.** New consumers of a business fact ("payment captured") should be addable without changing the producer.
- **Visibility.** The business still needs to answer "where is order 4711, and why is it stuck?"
- **Consistency.** No shared database and no [two-phase commit](../two-phase-commit/), so the process must live with [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) and undo work through compensations.
- **Complexity budget.** A process with three steps is easy to reason about in any style; one with fifteen steps and many branches is not.

## Solution

Replace commands with events. Instead of the Order service telling Payment "charge this card", it announces "order placed" and stops. The Payment service decides on its own that an order being placed means it should charge the card, and when it is done it announces "payment captured" or "payment declined". Every other step follows the same rhythm: listen, act locally, publish the outcome.

Failure is handled the same way. When Payment publishes "payment declined", the Inventory service, which reserved stock earlier, reacts by releasing the reservation, and the Order service reacts by marking the order rejected. Each service knows how to compensate for its own work; nobody tells it to.

The participants are:

- **Event producers and consumers**: the services. Most are both. Each owns its own data and its own local transaction.
- **Event channel**: a broker or log offering a [Publish-Subscribe Channel](../publish-subscribe-channel/), such as a Kafka topic or a cloud event bus. It decouples producers from consumers in time and in identity.
- **Events**: immutable facts in past tense ("OrderPlaced", "StockReserved"), each carrying a [Correlation Identifier](../correlation-identifier/) that ties it to one business process instance.
- **Local state machines**: each service tracks where its part of each process stands, so it can ignore duplicates and know what to compensate.

The defining property is where the knowledge lives. In [Orchestration](../orchestration/), one component holds the process definition and sends commands. In choreography, the process definition is spread across the subscriptions and handlers of every participant.

## Structure

```mermaid
sequenceDiagram
    participant O as Order service
    participant B as Event channel
    participant I as Inventory service
    participant P as Payment service
    participant S as Shipping service
    O->>B: OrderPlaced
    B->>I: OrderPlaced
    I->>B: StockReserved
    B->>P: StockReserved
    P->>B: PaymentCaptured
    B->>S: PaymentCaptured
    B->>O: PaymentCaptured
    S->>B: ShipmentBooked
    B->>O: ShipmentBooked
    Note over P,I: On PaymentDeclined, Inventory releases stock and Order rejects the order
```

The Order service starts the process by publishing a fact. Inventory reacts to that fact, Payment reacts to Inventory's fact, and Shipping reacts to Payment's. The Order service listens to the later events to update the status it shows the customer. Nobody calls anybody; every arrow passes through the channel. The failure path is just more subscriptions: services that did work earlier listen for the events that mean "undo".

## Example

The example uses a small event bus interface so the services can be shown without a specific broker. In production the bus would be Kafka, RabbitMQ, or a managed event service, and publishing would go through a [Transactional Outbox](../transactional-outbox/) so that a state change and its event are never out of step.

```typescript
type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; lines: { sku: string; quantity: number }[]; totalCents: number }
  | { type: "StockReserved"; orderId: string; reservationId: string; totalCents: number; customerId: string }
  | { type: "StockUnavailable"; orderId: string; sku: string }
  | { type: "PaymentCaptured"; orderId: string; paymentId: string }
  | { type: "PaymentDeclined"; orderId: string; reason: string };

interface Envelope<E> {
  eventId: string;       // unique per event, used for deduplication
  correlationId: string; // the order id ties one process instance together
  occurredAt: string;
  payload: E;
}

type Handler = (event: Envelope<OrderEvent>) => Promise<void>;

interface EventBus {
  publish(event: OrderEvent): Promise<void>;
  subscribe<T extends OrderEvent["type"]>(
    type: T,
    consumer: string,
    handler: (event: Envelope<Extract<OrderEvent, { type: T }>>) => Promise<void>,
  ): void;
}

// In-memory bus for tests and local runs. Delivery is at-least-once in spirit:
// handlers must tolerate seeing the same event twice.
class InMemoryEventBus implements EventBus {
  private readonly handlers = new Map<string, Handler[]>();

  async publish(event: OrderEvent): Promise<void> {
    const envelope: Envelope<OrderEvent> = {
      eventId: crypto.randomUUID(),
      correlationId: event.orderId,
      occurredAt: new Date().toISOString(),
      payload: event,
    };
    for (const handler of this.handlers.get(event.type) ?? []) {
      queueMicrotask(() => void handler(envelope).catch((err) => console.error(event.type, err)));
    }
  }

  subscribe<T extends OrderEvent["type"]>(
    type: T,
    _consumer: string,
    handler: (event: Envelope<Extract<OrderEvent, { type: T }>>) => Promise<void>,
  ): void {
    const list = this.handlers.get(type) ?? [];
    list.push(handler as Handler);
    this.handlers.set(type, list);
  }
}

// Each service remembers which events it has processed (an idempotent receiver).
class ProcessedEvents {
  private readonly seen = new Set<string>();
  firstTime(eventId: string): boolean {
    if (this.seen.has(eventId)) return false;
    this.seen.add(eventId);
    return true;
  }
}
```

Now the services. Notice that none of them imports or calls another; each knows only the events.

```typescript
class InventoryService {
  private readonly reservations = new Map<string, string>(); // orderId -> reservationId
  private readonly processed = new ProcessedEvents();

  constructor(private readonly bus: EventBus, private readonly stock: Map<string, number>) {
    bus.subscribe("OrderPlaced", "inventory", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      const missing = payload.lines.find((l) => (this.stock.get(l.sku) ?? 0) < l.quantity);
      if (missing) {
        await bus.publish({ type: "StockUnavailable", orderId: payload.orderId, sku: missing.sku });
        return;
      }
      for (const l of payload.lines) this.stock.set(l.sku, this.stock.get(l.sku)! - l.quantity);
      const reservationId = `res-${payload.orderId}`;
      this.reservations.set(payload.orderId, reservationId);
      await bus.publish({
        type: "StockReserved",
        orderId: payload.orderId,
        reservationId,
        totalCents: payload.totalCents,
        customerId: payload.customerId,
      });
    });

    // Compensation: Inventory undoes its own work when it hears payment failed.
    bus.subscribe("PaymentDeclined", "inventory", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      if (this.reservations.delete(payload.orderId)) {
        console.log(`inventory: released reservation for ${payload.orderId}`);
        // Restoring quantities is omitted for brevity.
      }
    });
  }
}

class PaymentService {
  private readonly processed = new ProcessedEvents();

  constructor(private readonly bus: EventBus, private readonly charge: (customerId: string, cents: number) => Promise<string | null>) {
    bus.subscribe("StockReserved", "payment", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      const paymentId = await this.charge(payload.customerId, payload.totalCents);
      await bus.publish(
        paymentId
          ? { type: "PaymentCaptured", orderId: payload.orderId, paymentId }
          : { type: "PaymentDeclined", orderId: payload.orderId, reason: "card_declined" },
      );
    });
  }
}

type OrderStatus = "pending" | "confirmed" | "rejected";

class OrderService {
  readonly statuses = new Map<string, OrderStatus>();

  constructor(private readonly bus: EventBus) {
    bus.subscribe("PaymentCaptured", "orders", async ({ payload }) => this.setStatus(payload.orderId, "confirmed"));
    bus.subscribe("PaymentDeclined", "orders", async ({ payload }) => this.setStatus(payload.orderId, "rejected"));
    bus.subscribe("StockUnavailable", "orders", async ({ payload }) => this.setStatus(payload.orderId, "rejected"));
  }

  async placeOrder(orderId: string, customerId: string, lines: { sku: string; quantity: number }[], totalCents: number) {
    this.statuses.set(orderId, "pending");
    await this.bus.publish({ type: "OrderPlaced", orderId, customerId, lines, totalCents });
  }

  private setStatus(orderId: string, status: OrderStatus): void {
    // Only move forward from pending; late or duplicate events cannot flip a final status.
    if (this.statuses.get(orderId) === "pending") this.statuses.set(orderId, status);
  }
}

// Wiring it together.
const bus = new InMemoryEventBus();
const orders = new OrderService(bus);
new InventoryService(bus, new Map([["KB-101", 5]]));
new PaymentService(bus, async (_customer, cents) => (cents <= 50_000 ? `pay-${crypto.randomUUID()}` : null));

await orders.placeOrder("ord-4711", "cust-9", [{ sku: "KB-101", quantity: 1 }], 12_900);
await new Promise((resolve) => setTimeout(resolve, 10));
console.log(orders.statuses.get("ord-4711")); // "confirmed"
```

Adding a loyalty service later is one new subscriber to `PaymentCaptured`. No existing service changes, and no deployment of Order, Inventory, or Payment is needed. That is the main payoff of choreography.

The example also shows the main cost. To learn what happens after an order is placed, you have to read three classes and mentally join their subscriptions. With four services that is fine. With twelve, you need tooling.

## When to use

- The process is short and mostly linear, with few branches, for example three to five steps.
- Each step is a natural reaction to a business fact that other parts of the organization may also care about.
- Teams own their services independently and you want to avoid a shared component that all of them must change.
- New consumers of existing events appear regularly (analytics, notifications, loyalty, fraud checks).
- You already run an event broker and have practices for [idempotent receivers](../idempotent-receiver/), outboxes, and schema evolution.
- Participants must keep working when one of them is briefly unavailable.

## When to not use

- The process has many steps, conditional branches, timeouts, or human approvals. Put that logic in an [Orchestration](../orchestration/) instead, where it can be read in one place.
- The business needs a precise, queryable status for every process instance and a single place to change the order of steps.
- Steps must run in a strict sequence that changes often. Every change would ripple through several services' subscriptions.
- You do not yet have reliable messaging, correlation, and [distributed tracing](../distributed-tracing/). Choreography without observability is guesswork.
- Two or three services in one team's control call each other synchronously and are happy doing so. Adding a broker would add moving parts without buying autonomy.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No central coordinator to build, scale, or keep available | The process exists only implicitly, spread across many handlers |
| Services stay loosely coupled; producers do not know consumers | Hard to answer "what state is this order in?" without extra tooling |
| New behavior can be added by subscribing, without touching producers | Cyclic dependencies between events can appear unnoticed |
| Tolerates temporary unavailability of participants | Compensation logic is scattered and easy to get wrong |
| Each team owns and releases its own logic | Changing the order of steps means coordinated changes in several services |
| Scales naturally with the broker | Testing the end-to-end flow needs integration environments or contract tests |

The central tension is between autonomy and legibility. Choreography maximizes the independence of each service, and it pays for that by making the overall process invisible in the code. Sam Newman's rule of thumb in *Building Microservices* is a good starting point: choreography tends to suit processes owned by several teams, while orchestration is often easier when a single team owns the whole flow. When a choreography grows past the point where anyone can explain it from memory, introduce an orchestrator for that process instead of piling on more events.

## Implementation notes

- **Publish facts, not commands in disguise.** An event called `ChargeCustomer` is a command routed through a broker; it couples the producer to one consumer. Name events after what happened.
- **Use an outbox.** Writing to your database and publishing to the broker are two operations. Use a [Transactional Outbox](../transactional-outbox/) so that neither can succeed without the other.
- **Expect duplicates and reordering.** Brokers deliver at least once, and events from different producers can arrive in any order. Deduplicate by event id and guard state transitions, as the `OrderService` does with its "only from pending" rule.
- **Carry a correlation id everywhere.** Every event in one process instance should share it, and your logs and traces should index it.
- **Make the flow visible after the fact.** Build a read model that listens to all process events and records the timeline per correlation id. Some teams call this a process monitor; it observes and never commands.
- **Watch for event cycles.** If A reacts to B's event and B reacts to A's, a bug can produce an infinite loop. Keep an event-flow diagram in the repository and review changes to it.
- **Version event schemas.** Consumers you have never met depend on your event shape. Add fields; do not rename or remove them without a migration plan. A [Tolerant Reader](../tolerant-reader/) on the consumer side helps.

## Known uses

- Choreography-based sagas are one of the two saga styles described in Chris Richardson's *Microservices Patterns*, with examples built on his Eventuate Tram framework.
- Amazon EventBridge, Azure Event Grid, and Google Cloud Eventarc are managed event routers commonly used to build choreographed workflows between serverless functions and services.
- Apache Kafka is widely used as the event backbone for choreographed microservices, with each service consuming topics in its own consumer group.
- The Microsoft Azure Architecture Center documents choreography as a cloud design pattern, with a drone-delivery reference scenario.

## Related patterns

- [Orchestration](../orchestration/): the alternative, with a central coordinator that owns the process and issues commands.
- [Saga](../saga/): a sequence of local transactions with compensations; it can be implemented with choreography or with orchestration.
- [Event-Driven Architecture](../event-driven-architecture/): the broader architectural style that choreography lives in.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): the messaging channel that lets one event reach many independent consumers.
- [Process Manager](../process-manager/): the Enterprise Integration Patterns name for a central coordinator, the opposite of choreography.
- [Routing Slip](../routing-slip/): a middle ground where the message carries its own itinerary, so there is a plan but no running coordinator.
- [Transactional Outbox](../transactional-outbox/): makes state changes and event publication atomic.
- [Idempotent Receiver](../idempotent-receiver/): lets handlers survive the duplicate deliveries that brokers produce.
- [Event-Carried State Transfer](../event-carried-state-transfer/): enriches events so consumers do not need to call back the producer.

## References and further reading

- Microsoft, "Choreography pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/choreography>
- Microsoft, "Saga distributed transactions pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 4, "Managing transactions with sagas". <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Saga", microservices.io. <https://microservices.io/patterns/data/saga.html>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2nd edition, O'Reilly, 2021, chapter 6, "Workflow".
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- Gregor Hohpe, "Starbucks Does Not Use Two-Phase Commit", 2004. <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Bernd Ruecker, *Practical Process Automation*, O'Reilly, 2021.
- Wikipedia, "Service choreography". <https://en.wikipedia.org/wiki/Service_choreography>
