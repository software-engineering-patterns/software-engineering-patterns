---
title: Event Message
slug: event-message
category: enterprise-integration
kind: pattern
summary: A message that announces that something has happened, so that any interested application can react, without the sender asking anyone to do anything.
aliases:
  - Event Notification
tags:
  - messaging
  - integration
  - events
  - publish-subscribe
related:
  - message
  - command-message
  - document-message
  - publish-subscribe-channel
  - domain-event
  - event-carried-state-transfer
  - durable-subscriber
  - observer
---

# Event Message

## Summary

An event message is a [Message](../message/) that tells other applications that something happened: a payment was captured, a shipment left the warehouse, a sensor crossed a threshold. The sender states a fact and moves on; it neither knows nor cares which applications, if any, react. Event messages usually travel over a [Publish-Subscribe Channel](../publish-subscribe-channel/) so that every interested subscriber receives its own copy.

## Also known as

Event Notification, the name Martin Fowler uses for events that carry little more than "this happened". Event messages are the unit of communication in [event-driven architecture](https://en.wikipedia.org/wiki/Event-driven_architecture).

## Intent

Notify other applications of a change in a reliable, asynchronous way, without coupling the notifier to the applications that respond.

## Problem

Your payment service captures a card payment. Several things should follow. The order service marks the order paid. The email service sends a receipt. The fraud team's model logs the transaction. The finance data warehouse records revenue. Next quarter, the loyalty program will want to award points.

The naive approach has the payment service call each of them, or send each a [Command Message](../command-message/): "mark order paid", "send receipt", "record revenue". Now the payment service knows about every downstream process. Each new reactor requires a code change and a deployment in payments. If the email service is down, payment processing must decide whether to fail, retry, or skip. The payment team becomes a bottleneck for features that have nothing to do with payments.

Turn the question around. The payment service is the authority on one fact: payment P-88 for order 1042 was captured at 14:03:07. Everyone else wants to know that fact. If payments can announce it once, through a channel that delivers it to whoever is listening, the dependency arrows point the right way: consumers depend on payments, not the reverse.

## Context and forces

- **The producer should not know its consumers.** Coupling the producer to a growing list of reactions makes it brittle and slow to change.
- **Timing matters.** An event's value is often in its timeliness: a fraud check on a payment that happened yesterday is less useful.
- **Content varies.** Some consumers need only "it happened"; others need enough data to act without calling back. Deciding how much to include is the main design decision.
- **Consumers come and go.** A new subscriber should be able to start listening without any change to the producer.
- **Delivery is asynchronous and at least once.** Subscribers can receive duplicates and can lag behind; they must cope.
- **Events are facts.** Something that already happened cannot be refused or undone by a receiver, which changes how errors are handled.

## Solution

When a state change happens, publish a message describing it. Name the event in the past tense (`PaymentCaptured`, `ShipmentDispatched`), give it a unique identifier and a timestamp, identify its source, and send it to a publish-subscribe channel. Each subscriber receives its own copy and reacts independently.

Hohpe and Woolf distinguish the three message intents by what matters most. For a [Command Message](../command-message/), it is the operation to invoke. For a [Document Message](../document-message/), it is the content. For an event message, the timing and the fact of the change matter most, and the content may be minimal. They also relate the push and pull styles of the [Observer](../observer/) pattern to messaging: in a push model, the event carries the changed state; in a pull model, the event says only that something changed, and interested receivers request the details, often with [Request-Reply](../request-reply/).

The participants are:

- **Producer**: the application that owns the state change and publishes the event.
- **Event message**: carries a type, a unique identifier, the source, the occurrence time, the subject (which entity changed), and an optional payload.
- **Publish-subscribe channel**: delivers a copy to every subscriber. A [Durable Subscriber](../durable-subscriber/) keeps receiving events even while it is offline.
- **Subscribers**: independent applications that react, each for its own reasons.

The design spectrum for payload size runs from thin to fat:

- **Thin notification** (pull): `{ type: "PaymentCaptured", paymentId: "P-88" }`. Small and stable, but subscribers that need details must call back, which reintroduces time coupling and load on the producer.
- **Fat event** (push): the event carries the amount, currency, order identifier, and method. Subscribers act on their own, at the cost of a bigger contract. At the extreme, this becomes [Event-Carried State Transfer](../event-carried-state-transfer/), where the event doubles as a document.

## Structure

```mermaid
flowchart LR
    P[Payment service] -->|PaymentCaptured| T((payments.events))
    T --> O[Order service: mark paid]
    T --> E[Email service: send receipt]
    T --> F[Fraud scoring: log transaction]
    T --> W[Finance warehouse: record revenue]
    T -.later.-> L[Loyalty service: award points]
```

The payment service publishes one `PaymentCaptured` event. The channel delivers a copy to each subscription. Each subscriber decides what to do. When the loyalty team ships its service, it subscribes to the same channel; the payment service is untouched. If the email service is down, its durable subscription accumulates events until it recovers, and payments never notices.

## Example

This example uses an envelope modeled on the [CloudEvents](https://cloudevents.io/) specification, a vendor-neutral format for event metadata maintained under the Cloud Native Computing Foundation (CNCF). Its required attributes are `specversion`, `id`, `source`, and `type`.

```typescript
export interface CloudEvent<T> {
  specversion: "1.0";
  id: string;              // unique per source
  source: string;          // URI-reference identifying the producer
  type: string;            // reverse-DNS style event type
  time: string;            // when it happened, ISO 8601
  subject?: string;        // the entity the event is about
  datacontenttype?: string;
  data: T;
}

export interface PaymentCaptured {
  paymentId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  method: "card" | "wallet" | "bank-transfer";
  capturedAt: string;
}

export interface EventPublisher {
  publish(topic: string, event: CloudEvent<unknown>): Promise<void>;
}

export class PaymentEvents {
  constructor(private readonly publisher: EventPublisher) {}

  async paymentCaptured(payment: PaymentCaptured): Promise<void> {
    await this.publisher.publish("payments.events", {
      specversion: "1.0",
      id: crypto.randomUUID(),
      source: "/services/payments",
      type: "com.example.payments.PaymentCaptured.v1",
      time: payment.capturedAt,
      subject: `payments/${payment.paymentId}`,
      datacontenttype: "application/json",
      data: payment,
    });
  }
}
```

A subscriber filters by type, ignores events it does not understand (new event types must never break old subscribers), and deduplicates by event identifier.

```typescript
export interface Subscription {
  subscribe(
    topic: string,
    subscriptionName: string,
    handler: (event: CloudEvent<unknown>) => Promise<void>,
  ): void;
}

export interface SeenEvents {
  // Returns false if the id was already recorded.
  markSeen(source: string, id: string): Promise<boolean>;
}

type EventHandler = (event: CloudEvent<unknown>) => Promise<void>;

export class EventRouter {
  private readonly handlers = new Map<string, EventHandler>();

  constructor(private readonly seen: SeenEvents) {}

  on<T>(type: string, handler: (data: T, event: CloudEvent<T>) => Promise<void>): this {
    this.handlers.set(type, (event) => handler(event.data as T, event as CloudEvent<T>));
    return this;
  }

  async dispatch(event: CloudEvent<unknown>): Promise<void> {
    const handler = this.handlers.get(event.type);
    if (!handler) return; // not interesting to this subscriber
    if (!(await this.seen.markSeen(event.source, event.id))) return; // duplicate
    await handler(event);
  }
}
```

Two independent subscribers react to the same event. Neither knows about the other, and the payment service knows about neither.

```typescript
declare const broker: EventPublisher & Subscription;
declare const emailSeen: SeenEvents;
declare const ordersSeen: SeenEvents;
declare function sendReceipt(orderId: string, amountCents: number, currency: string): Promise<void>;
declare function markOrderPaid(orderId: string, paymentId: string, at: string): Promise<void>;

// Email service
const emailRouter = new EventRouter(emailSeen).on<PaymentCaptured>(
  "com.example.payments.PaymentCaptured.v1",
  (p) => sendReceipt(p.orderId, p.amountCents, p.currency),
);
broker.subscribe("payments.events", "email-receipts", (e) => emailRouter.dispatch(e));

// Order service
const orderRouter = new EventRouter(ordersSeen).on<PaymentCaptured>(
  "com.example.payments.PaymentCaptured.v1",
  (p, event) => markOrderPaid(p.orderId, p.paymentId, event.time),
);
broker.subscribe("payments.events", "orders", (e) => orderRouter.dispatch(e));

// Payment service, after the capture is committed
const events = new PaymentEvents(broker);
await events.paymentCaptured({
  paymentId: "P-88",
  orderId: "ord-1042",
  amountCents: 25_800,
  currency: "USD",
  method: "card",
  capturedAt: new Date().toISOString(),
});
```

Each subscription name ("email-receipts", "orders") gets its own copy of every event. Several instances of the order service sharing the "orders" subscription act as [Competing Consumers](../competing-consumers/), so each event is handled once per subscribing application, not once per instance.

## When to use

- Several applications need to react to the same change, and you expect that list to grow.
- The producer should not depend on, or even know about, the systems that react.
- You want to add new behavior (analytics, auditing, notifications) without changing the system where the change happens.
- Downstream reactions can happen a little later and independently, rather than inside the producer's transaction.
- You are building choreographed workflows, where each service reacts to others' events instead of being told what to do (see [Choreography](../choreography/)).

## When to not use

- You need a specific application to perform a specific action and to know whether it did. That is a [Command Message](../command-message/), possibly with a reply.
- The producer needs an answer before it can continue. Events are one-way.
- The "event" is really an instruction in disguise, such as `SendWelcomeEmailRequested` consumed by exactly one service. Naming it as an event hides the coupling instead of removing it.
- The workflow has strict ordering and compensation rules across many steps. Pure event choreography becomes hard to follow; an [Orchestration](../orchestration/) with commands may be clearer.
- Your goal is to replicate a full record to other systems. A [Document Message](../document-message/) or event-carried state transfer states that intent directly.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Producer is decoupled from consumers; new subscribers need no producer change | Hard to see the overall flow, since no single place lists who reacts |
| Natural fan-out to many independent reactions | Subscribers can lag, so the system is eventually consistent |
| Producer's availability does not depend on subscribers' availability | At-least-once delivery means every subscriber must handle duplicates |
| Events form an audit trail of what happened and when | Event schemas become public contracts that are hard to change |
| Encourages modeling the business in terms of facts | Thin events cause callback storms; fat events widen the contract |

The central tension is between decoupling and visibility. Event messages let the producer stop caring about consequences, which is exactly why they scale organizationally. The same property means that nobody holds the full picture of what happens after a payment is captured. Counter it with tooling, not by reintroducing coupling: an event catalog that lists types and subscribers, [Distributed Tracing](../distributed-tracing/) across event hops, and correlation identifiers that tie a business transaction's events together.

## Implementation notes

- **Name events in the past tense.** `OrderPlaced`, not `PlaceOrder`. If you cannot phrase it as a fact, it is probably a command.
- **Publish after commit, reliably.** Publishing before the database commit announces things that may not happen; publishing after it can be lost in a crash. A [Transactional Outbox](../transactional-outbox/) solves both.
- **Include identity and time.** A unique event identifier enables deduplication; an occurrence time (distinct from the time it was sent) lets subscribers reason about order and staleness.
- **Keep the payload deliberate.** Start with what most subscribers need to act without calling back, and resist adding every field "just in case". Every field becomes part of a public contract.
- **Tolerate unknown events and fields.** Subscribers must ignore event types and properties they do not understand, or every producer change breaks someone.
- **Do not rely on global ordering.** Most brokers order only within a partition or session. Key events by entity if per-entity order matters, and check versions or timestamps in subscribers.
- **Distinguish from domain events.** A [Domain Event](../domain-event/) is a modeling concept inside one bounded context; an event message is how you transmit some of those facts to other applications. Not every domain event deserves to be published.

## Known uses

- CloudEvents is a CNCF specification for describing event data in a common way, supported by Azure Event Grid, Knative Eventing, and other platforms.
- Amazon EventBridge, Azure Event Grid, and Google Cloud Eventarc route event messages from cloud services and applications to subscribers.
- Apache Kafka is widely used as an event log, with many consumer groups each reading the same events independently.
- Webhooks, as offered by GitHub and Stripe, deliver event messages over HTTP to subscriber-provided URLs.
- NServiceBus and MassTransit model events as messages that are published to all subscribers, as opposed to commands that are sent to one endpoint.

## Related patterns

- [Message](../message/): the general pattern; an event message is one of its intents.
- [Command Message](../command-message/): asks one receiver to act; an event asks nothing of anyone.
- [Document Message](../document-message/): emphasizes content over timing; a fat event shades into one.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): the usual channel for events, giving each subscriber its own copy.
- [Durable Subscriber](../durable-subscriber/): keeps events for subscribers that are temporarily offline.
- [Observer](../observer/): the in-process pattern that event messages extend across applications.
- [Domain Event](../domain-event/): the modeling concept that event messages often carry.
- [Event-Carried State Transfer](../event-carried-state-transfer/): events that carry enough state for subscribers to keep local copies.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Event Message", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventMessage.html>
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. Separates event notification, event-carried state transfer, event sourcing, and CQRS. <https://martinfowler.com/articles/201701-event-driven.html>
- Martin Fowler, "Event Collaboration", martinfowler.com. <https://martinfowler.com/eaaDev/EventCollaboration.html>
- CloudEvents, "CloudEvents Specification", version 1.0, CNCF. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- Chris Richardson, "Pattern: Domain event", microservices.io. <https://microservices.io/patterns/data/domain-event.html>
- Ben Stopford, *Designing Event-Driven Systems*, O'Reilly, 2018. <https://www.confluent.io/designing-event-driven-systems/>
- Microsoft, "Asynchronous messaging options", Azure Architecture Center. Discusses events versus commands and messages. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Wikipedia, "Event-driven architecture". <https://en.wikipedia.org/wiki/Event-driven_architecture>
