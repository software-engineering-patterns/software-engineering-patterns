---
title: Event-Driven Architecture
slug: event-driven-architecture
category: architecture
kind: pattern
summary: Build a system from components that announce facts about what happened as events and react to other components' events, instead of calling each other directly.
aliases:
  - EDA
  - Event-Based Architecture
tags:
  - architecture-style
  - asynchronous
  - messaging
  - distributed-systems
  - decoupling
related:
  - publish-subscribe-channel
  - event-sourcing
  - choreography
  - event-carried-state-transfer
  - transactional-outbox
  - idempotent-receiver
  - microservice-architecture
  - observer
---

# Event-Driven Architecture

## Summary

In an event-driven architecture, components communicate by publishing events, records of something that has already happened, such as "order placed" or "payment captured". Other components subscribe to the events they care about and react in their own time. The producer does not know who is listening, which lets you add behavior without touching the code that caused it, at the price of a system whose overall flow is harder to see.

## Also known as

EDA, event-based architecture. Mark Richards and Neal Ford describe two topologies of it, "broker" (no central coordinator) and "mediator" (an event mediator orchestrates the steps); this page uses the broker topology as its default.

## Intent

Decouple the component where something happens from the components that need to respond, so that each can be built, deployed, scaled, and failed independently, and so that new reactions can be added without changing the source.

## Problem

Picture an online store's order service. When a customer places an order, the service saves it and then, in the same request, calls the inventory service to reserve stock, the email service to send a confirmation, the loyalty service to award points, the fraud service to score the order, and the analytics pipeline to record the sale.

Every one of those calls is a reason for checkout to fail or slow down. If the loyalty service is down for a deploy, should the order fail? If analytics takes two seconds, should the customer wait two seconds? Worse, every new requirement lands in the same function. Marketing wants a "first order" coupon email; the warehouse wants a pick-list notification; finance wants a ledger entry. Each request means editing, testing, and redeploying the order service, whose team now owns the integration list for half the company.

The order service is not really responsible for loyalty points or analytics. It is responsible for orders. It knows one fact that many others care about: an order was placed. The design problem is how to share that fact without owning everybody's reaction to it.

## Context and forces

- **Many consumers, one fact.** A single business event (an order, a signup, a shipment) is interesting to several teams, and the list grows.
- **Different speeds and availability.** Some reactions must happen within milliseconds; others can wait minutes. Some consumers are flaky. You do not want the slowest or least available consumer to set the pace for the producer.
- **Independent change.** Teams want to add reactions without coordinating a release with the producing team.
- **Consistency expectations.** Users and downstream systems often tolerate a short delay, but some flows (charging a card before shipping) need clear ordering and guarantees.
- **Visibility.** Direct calls are easy to trace in code; indirect reactions are not.
- **Failure handling.** Asynchronous delivery means retries, duplicates, and out-of-order arrival are normal, not exceptional.

## Solution

Model significant state changes as events and publish them to an [event](https://en.wikipedia.org/wiki/Event_(computing)) channel, usually a [message broker](https://en.wikipedia.org/wiki/Message_broker) or a log such as Apache Kafka. Producers record the fact and move on. Consumers subscribe to the event types they need and react independently, often publishing events of their own. The architecture rests on [publish-subscribe](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) messaging rather than request and response.

The participants are:

- **Event**: an immutable record of a fact, named in the past tense (`OrderPlaced`, not `PlaceOrder`). It has an identifier, a type, a timestamp, a schema version, and a payload.
- **Producer** (or publisher): the component where the fact originates. It owns the event's schema.
- **Event channel**: the broker, topic, stream, or bus that stores and delivers events. See [Publish-Subscribe Channel](../publish-subscribe-channel/) and [Message Broker](../message-broker/).
- **Consumer** (or subscriber): a component that reacts to an event. It owns its reaction and must tolerate duplicates and delays.
- **Event mediator** (mediator topology only): a coordinator that receives an initiating event and dispatches the steps of a workflow, which is [Orchestration](../orchestration/) by another name.

Martin Fowler's 2017 article points out that "event-driven" is used for at least four different things: event notification (a thin "something happened, ask me for details" message), [Event-Carried State Transfer](../event-carried-state-transfer/) (the event carries the data so consumers do not call back), [Event Sourcing](../event-sourcing/) (events are the system of record), and [CQRS](../command-query-responsibility-segregation/) (separate write and read models, often fed by events). Decide which one you mean. Event-Driven Architecture is the overall style; the other three are specific techniques you may or may not use inside it.

## Structure

```mermaid
flowchart LR
    OS[Order service] -- OrderPlaced --> CH[(Event channel)]
    CH -- OrderPlaced --> INV[Inventory service]
    CH -- OrderPlaced --> EM[Email service]
    CH -- OrderPlaced --> LOY[Loyalty service]
    CH -- OrderPlaced --> AN[Analytics]
    INV -- StockReserved / StockShortage --> CH
    CH -- StockShortage --> OS
```

The order service writes the order and publishes `OrderPlaced` to the channel. Four consumers receive their own copy and act independently. The inventory service, in turn, publishes `StockReserved` or `StockShortage`, and the order service subscribes to the shortage event to cancel or backorder. No component calls another; each one knows only the event types it produces and consumes. That is the broker topology, and the chain of reactions is [Choreography](../choreography/).

## Example

The example shows the application side in TypeScript: a typed event envelope, a small bus interface that a real broker client would implement, a producer that writes through a [Transactional Outbox](../transactional-outbox/) so the event is never lost, and an idempotent consumer.

```typescript
import { randomUUID } from "node:crypto";

interface EventEnvelope<TType extends string, TPayload> {
  id: string;            // unique per event, used for deduplication
  type: TType;
  version: number;       // schema version of the payload
  occurredAt: string;    // ISO 8601
  source: string;
  correlationId: string;
  payload: TPayload;
}

type OrderPlaced = EventEnvelope<"OrderPlaced", {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  totalCents: number;
  currency: string;
}>;

type StockShortage = EventEnvelope<"StockShortage", { orderId: string; sku: string; missing: number }>;

type DomainEvent = OrderPlaced | StockShortage;

type Handler<E extends DomainEvent> = (event: E) => Promise<void>;

interface EventBus {
  publish(event: DomainEvent): Promise<void>;
  subscribe<T extends DomainEvent["type"]>(
    type: T,
    consumerGroup: string,
    handler: Handler<Extract<DomainEvent, { type: T }>>,
  ): void;
}
```

The producer saves the order and the event in one database transaction. A separate relay reads the outbox table and publishes, so a crash between "commit" and "publish" cannot drop the event.

```typescript
interface Tx {
  insertOrder(order: { id: string; customerId: string; totalCents: number; status: string }): Promise<void>;
  insertOutbox(event: DomainEvent): Promise<void>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

class OrderService {
  constructor(private readonly db: Database) {}

  async placeOrder(customerId: string, lines: OrderPlaced["payload"]["lines"]): Promise<string> {
    const orderId = randomUUID();
    const totalCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

    await this.db.transaction(async (tx) => {
      await tx.insertOrder({ id: orderId, customerId, totalCents, status: "placed" });
      await tx.insertOutbox({
        id: randomUUID(),
        type: "OrderPlaced",
        version: 1,
        occurredAt: new Date().toISOString(),
        source: "order-service",
        correlationId: orderId,
        payload: { orderId, customerId, lines, totalCents, currency: "USD" },
      });
    });

    return orderId; // the customer gets an answer without waiting for any consumer
  }
}
```

A consumer records which events it has processed. Brokers deliver "at least once", so the same event can arrive twice; the [Idempotent Receiver](../idempotent-receiver/) check makes the second delivery harmless.

```typescript
interface ProcessedEvents {
  // Returns false if the id was already recorded.
  tryRecord(consumer: string, eventId: string): Promise<boolean>;
}

interface LoyaltyLedger {
  award(customerId: string, points: number, reason: string): Promise<void>;
}

function registerLoyaltyConsumer(bus: EventBus, processed: ProcessedEvents, ledger: LoyaltyLedger): void {
  const consumer = "loyalty-service";

  bus.subscribe("OrderPlaced", consumer, async (event) => {
    if (!(await processed.tryRecord(consumer, event.id))) return; // duplicate delivery

    const points = Math.floor(event.payload.totalCents / 100); // one point per dollar
    await ledger.award(event.payload.customerId, points, `order:${event.payload.orderId}`);
  });
}
```

Adding the warehouse pick-list or the finance ledger is now another `subscribe` call in another service. The order service does not change, does not redeploy, and does not need to know these consumers exist. In production, `tryRecord` and `award` should share a transaction, or the ledger write should itself be keyed by event id, so a crash between them cannot lose or double the points.

## When to use

- One business fact must trigger several independent reactions owned by different teams.
- Producers should keep working when consumers are slow, down, or being deployed.
- Load arrives in bursts and you want consumers to process at their own pace, with the channel acting as a buffer (see [Queue-Based Load Leveling](../queue-based-load-leveling/)).
- You expect new consumers to appear regularly, such as analytics, audit, search indexing, or notifications.
- Data must flow between [bounded contexts](../bounded-context/) or services without each one querying the other's database.
- You need a durable history of what happened, for replay, audit, or building new read models.

## When to not use

- The caller needs an answer now to continue, such as "is this card valid?" or "what is the price?". Use a synchronous request and response.
- The workflow is a strict sequence with one owner and complex rollback rules. A plain function, or an explicit [Orchestration](../orchestration/) or [Saga](../saga/) coordinator, is easier to reason about than a chain of reactions nobody can see whole.
- The system is small, one team owns all of it, and an in-process call or the [Observer](../observer/) pattern would do. A broker is infrastructure you must run, monitor, and secure.
- Users cannot tolerate [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency), for example a bank balance that must reflect a transfer immediately on the next screen.
- Your team has no tooling for tracing across asynchronous hops. Without [Distributed Tracing](../distributed-tracing/) and correlation identifiers, debugging becomes archaeology.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Producers and consumers deploy, scale, and fail independently | End-to-end flow is implicit and hard to see in any one codebase |
| New reactions need no change to the producer | Eventual consistency; users may see stale data for a moment |
| The channel absorbs load spikes and consumer outages | Duplicates, retries, and out-of-order delivery must be handled everywhere |
| Events form a natural audit trail and can be replayed | Event schemas become public contracts that are hard to change |
| High throughput through parallel, asynchronous processing | A broker is critical infrastructure to operate, secure, and pay for |

The central tension is between decoupling and comprehensibility. Each component gets simpler because it stops knowing about the others, while the system as a whole gets harder to understand because nobody's code describes the full flow. Fowler warns about exactly this: event notification makes it easy to add behavior and hard to answer "what happens when an order is placed?". Manage the tension by keeping event catalogs and schemas in one discoverable place, by tracing every event with a correlation identifier, and by switching to explicit orchestration for workflows where the sequence itself is the business rule.

## Implementation notes

- **Name events as facts.** `OrderPlaced` invites consumers to react; `SendConfirmationEmail` is a command in disguise and couples the producer to a consumer. See [Event Message](../event-message/) and [Command Message](../command-message/).
- **Never publish outside the transaction without a safety net.** Writing to the database and then calling the broker is a dual write that will lose events on a crash. Use the [Transactional Outbox](../transactional-outbox/) or [Change Data Capture](../change-data-capture/).
- **Assume at-least-once delivery.** Make every consumer idempotent and send poison messages to a [Dead Letter Channel](../dead-letter-channel/) instead of retrying forever.
- **Version schemas.** Add fields, do not rename or remove them, and have consumers be a [Tolerant Reader](../tolerant-reader/). A schema registry helps when many teams publish.
- **Decide on payload size deliberately.** Thin notifications force consumers to call back, recreating coupling and load; fat events copy data and leak internals. [Event-Carried State Transfer](../event-carried-state-transfer/) explains the trade.
- **Partition for ordering.** Most brokers order only within a partition. Key events by aggregate id (for example `orderId`) so the events of one order arrive in sequence.
- **Test with contracts.** Producer tests should assert the event shape; consumer tests should feed recorded events. [Consumer-Driven Contracts](../consumer-driven-contracts/) work for events as well as HTTP.

## Known uses

- LinkedIn built Apache Kafka to move activity events between systems, and Kafka is now the common backbone for event-driven systems.
- Cloud event routers such as Amazon EventBridge, Azure Event Grid, and Google Cloud Eventarc exist to route events between services and functions.
- Webhooks from services such as GitHub and Stripe are event notifications delivered over HTTP to external consumers.
- Graphical user interfaces, from browser DOM events to desktop toolkits, are event-driven at the scale of one process.

## Related patterns

- [Publish-Subscribe Channel](../publish-subscribe-channel/): the messaging channel that delivers one event to many consumers.
- [Event Sourcing](../event-sourcing/): stores events as the source of truth; an event-driven system can use it or not.
- [Choreography](../choreography/): the broker topology's way of running a workflow through reactions; [Orchestration](../orchestration/) is the mediator alternative.
- [Event-Carried State Transfer](../event-carried-state-transfer/): put enough data in events that consumers need not call back.
- [Transactional Outbox](../transactional-outbox/): publish events reliably alongside a database write.
- [Idempotent Receiver](../idempotent-receiver/): makes duplicate deliveries safe.
- [Microservice Architecture](../microservice-architecture/): often uses events to keep services decoupled; [Serverless Architecture](../serverless-architecture/) uses them as the trigger for functions.
- [Observer](../observer/): the same idea inside one process, with synchronous, in-memory delivery.

## References and further reading

- Mark Richards and Neal Ford, *Fundamentals of Software Architecture: An Engineering Approach*, O'Reilly Media, 2020. The chapter on event-driven architecture covers the broker and mediator topologies. <https://www.oreilly.com/library/view/fundamentals-of-software/9781492043447/>
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 11, "Stream Processing". <https://dataintensive.net/>
- Microsoft, "Event-driven architecture style", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/event-driven>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. Covers domain events, the transactional outbox, and sagas. <https://www.manning.com/books/microservices-patterns>
- Jonas Bonér, Dave Farley, Roland Kuhn, and Martin Thompson, "The Reactive Manifesto", 2014. <https://www.reactivemanifesto.org/>
- Wikipedia, "Event-driven architecture". <https://en.wikipedia.org/wiki/Event-driven_architecture>
