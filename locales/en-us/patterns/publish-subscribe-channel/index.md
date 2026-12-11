---
title: Publish-Subscribe Channel
slug: publish-subscribe-channel
category: enterprise-integration
kind: pattern
summary: A channel that delivers a copy of each message to every subscriber, so one announcement can reach any number of independent receivers.
aliases:
  - Pub/Sub
  - Topic
  - Publisher-Subscriber
tags:
  - messaging
  - events
  - fan-out
  - integration
  - eip
related:
  - point-to-point-channel
  - observer
  - durable-subscriber
  - event-message
  - recipient-list
  - message-bus
  - event-driven-architecture
  - competing-consumers
---

# Publish-Subscribe Channel

## Summary

A publish-subscribe channel takes each message a sender publishes and delivers a separate copy to every receiver that has subscribed. The publisher does not know who the subscribers are or how many there are, and subscribers can be added or removed without touching the publisher. It is the natural channel for events: "an order was placed" is news that many parts of a system may want to hear.

## Also known as

Pub/sub, topic (Jakarta Messaging, Azure Service Bus, Kafka, Amazon SNS), Publisher-Subscriber (the Azure Architecture Center's name for the broader pattern), fan-out exchange (RabbitMQ).

## Intent

Broadcast an event to all interested receivers, delivering each subscriber its own copy, while keeping the sender ignorant of who receives it.

## Problem

When a customer places an order, the order service must tell several other parts of the business. The email service sends a confirmation. The loyalty service awards points. The analytics pipeline records the sale. The fraud service scores the order. Next quarter, the recommendations team wants to learn from purchases too.

The first implementation had the order service call each of them in turn: an HTTP call to email, one to loyalty, one to analytics, one to fraud. Every new consumer meant a change and release of the order service, which was the most critical and most carefully deployed service in the company. When the analytics endpoint was slow, checkout was slow. When loyalty was down, the order service had to decide whether to fail the order, retry, or skip, and it got that decision wrong in different ways for each dependency.

A single shared queue did not help either: with a [Point-to-Point Channel](../point-to-point-channel/), each order message goes to exactly one receiver, so email and loyalty would compete for messages instead of each getting all of them.

The order service should say once, "this order was placed", and every interested party should hear it, independently, at its own pace.

## Context and forces

- **The sender should not know its audience.** New consumers appear over time; the publisher should not change when they do.
- **Each consumer needs every message.** Unlike work distribution, an event matters to each interested party in full.
- **Consumers fail independently.** A slow or broken subscriber must not slow down the publisher or the other subscribers.
- **Consumers may be offline.** A subscriber that restarts should not miss events published while it was down, at least for the events that matter.
- **Broadcast costs resources.** Every subscriber means another copy stored, transmitted, and processed.
- **Loose coupling cuts both ways.** It is easy to publish to a topic nobody reads, and hard to see who depends on an event before you change it.

## Solution

Publish the message to a publish-subscribe channel. The channel has one input and one output per subscriber. When a message arrives, the channel delivers a copy to each output, and each copy is consumed independently. Once a subscriber has consumed its copy, that copy is gone for that subscriber only.

The participants are:

- **Publisher**: sends each message once to the channel and is done. It does not wait for subscribers.
- **Publish-subscribe channel** (topic): accepts messages and [fans them out](https://en.wikipedia.org/wiki/Fan-out_(software)) to every current subscription.
- **Subscriptions**: the per-subscriber outputs of the channel. In most brokers a subscription is a queue-like buffer that holds that subscriber's copies.
- **Subscribers**: the receivers. Each one registers interest and processes its copy of every message.

Two refinements matter in practice. First, a subscription that only exists while the subscriber is connected loses messages sent while it is away; making it persist is the [Durable Subscriber](../durable-subscriber/) pattern. Second, a subscriber that needs more throughput can run several instances that share one subscription, which makes them [Competing Consumers](../competing-consumers/) within that subscriber while each subscriber still gets every message. Combining the two channel types this way, topic for fan-out between services and queue-like sharing within a service, is how most production systems are built.

The pattern is the messaging, distributed relative of the object-oriented [Observer](../observer/). Observer notifies in-process listeners, usually synchronously, and the subject holds references to them. A publish-subscribe channel puts a broker between publisher and subscribers, so they share neither process, timing, nor references. Wikipedia's article on the [publish-subscribe pattern](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) covers the broader family, including topic-based and content-based subscription.

## Structure

```mermaid
flowchart LR
    O[Order service] -->|OrderPlaced| T((orders.events<br/>topic))
    T --> S1[(subscription: email)]
    T --> S2[(subscription: loyalty)]
    T --> S3[(subscription: analytics)]
    T --> S4[(subscription: fraud)]
    S1 --> E[Email service]
    S2 --> L1[Loyalty instance 1]
    S2 --> L2[Loyalty instance 2]
    S3 --> A[Analytics pipeline]
    S4 --> F[Fraud service]
```

The order service publishes each `OrderPlaced` once. The topic copies it into four subscriptions. Each service reads from its own subscription at its own pace, so a backlog in analytics does not delay email. The loyalty service runs two instances on one subscription; they compete for loyalty's copies, and together they still see every order exactly once as a group. Adding a recommendations service means creating a fifth subscription; the order service does not change.

## Example

The application code depends on a small topic abstraction. Each subscriber names its subscription, which is what makes it durable on brokers that support it.

```typescript
interface EventEnvelope<T> {
  id: string;
  type: string;
  occurredAt: string;
  data: T;
}

interface Topic<T> {
  publish(event: EventEnvelope<T>): Promise<void>;
  subscribe(subscription: string, handler: (event: EventEnvelope<T>) => Promise<void>): Promise<() => Promise<void>>;
}

interface OrderPlaced {
  orderId: string;
  customerId: string;
  email: string;
  totalCents: number;
  currency: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}
```

The publisher announces the fact and returns. It does not know email, loyalty, or analytics exist:

```typescript
class OrderService {
  constructor(private readonly orderEvents: Topic<OrderPlaced>) {}

  async placeOrder(order: OrderPlaced): Promise<void> {
    // ...persist the order first (see the outbox note below)...
    await this.orderEvents.publish({
      id: crypto.randomUUID(),
      type: "OrderPlaced",
      occurredAt: new Date().toISOString(),
      data: order,
    });
  }
}
```

Each subscriber registers its own subscription and does its own job:

```typescript
declare const orderEvents: Topic<OrderPlaced>;
declare const mailer: { sendOrderConfirmation(to: string, orderId: string): Promise<void> };
declare const loyalty: { award(customerId: string, points: number, reference: string): Promise<void> };
declare const warehouse: { record(row: Record<string, unknown>): Promise<void> };

await orderEvents.subscribe("email", async ({ data }) => {
  await mailer.sendOrderConfirmation(data.email, data.orderId);
});

await orderEvents.subscribe("loyalty", async ({ id, data }) => {
  // One point per whole dollar; the event ID makes the award idempotent.
  await loyalty.award(data.customerId, Math.floor(data.totalCents / 100), id);
});

await orderEvents.subscribe("analytics", async ({ occurredAt, data }) => {
  await warehouse.record({ orderId: data.orderId, totalCents: data.totalCents, currency: data.currency, occurredAt });
});
```

For tests and local development, an in-memory topic makes the semantics concrete: one buffer per subscription, a copy per subscriber, and failures isolated to the subscriber that caused them.

```typescript
class InMemoryTopic<T> implements Topic<T> {
  private readonly subscriptions = new Map<string, (event: EventEnvelope<T>) => Promise<void>>();

  async subscribe(name: string, handler: (event: EventEnvelope<T>) => Promise<void>) {
    if (this.subscriptions.has(name)) throw new Error("subscription already exists: " + name);
    this.subscriptions.set(name, handler);
    return async () => {
      this.subscriptions.delete(name);
    };
  }

  async publish(event: EventEnvelope<T>): Promise<void> {
    const deliveries = [...this.subscriptions].map(async ([name, handler]) => {
      try {
        await handler(structuredClone(event)); // each subscriber gets its own copy
      } catch (error) {
        console.error("subscriber failed", { subscription: name, eventId: event.id, error });
      }
    });
    await Promise.all(deliveries);
  }
}
```

A real broker goes further than this sketch: it stores each subscription's copies durably, retries failed deliveries, and dead-letters messages a subscriber cannot process. But the shape is the same, and `InMemoryTopic` is enough to test that the order service publishes the right event and that each subscriber reacts correctly.

## When to use

- Something happened that several independent parts of the system care about, such as order placed, user registered, or price changed.
- The set of interested receivers changes over time, and the sender should not change when it does.
- Receivers must be isolated from each other's speed and failures.
- You want to feed the same stream to both operational services and analytics or audit without separate integrations.
- You are building an [Event-Driven Architecture](../event-driven-architecture/) where services react to [Event Messages](../event-message/).

## When to not use

- The message is a command that must be done once. Use a [Point-to-Point Channel](../point-to-point-channel/); broadcasting "capture this payment" to every listener causes duplicate work.
- The sender must choose the exact set of receivers per message. That is a [Recipient List](../recipient-list/).
- The publisher needs a result from the receivers to continue. Pub/sub is fire-and-forget; use a synchronous call or [Request-Reply](../request-reply/).
- There is one consumer and there will only ever be one. A queue is simpler to operate and reason about.
- Within a single process, where an [Observer](../observer/) or an in-memory event emitter does the same job without a broker.
- The events carry sensitive data that most subscribers should not see. Broadcast plus "please ignore what you do not need" is a weak data-protection story; publish slimmer events or route explicitly.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Publisher is decoupled from the number and identity of subscribers | Hard to know who depends on an event before you change it |
| New consumers are added without changing the publisher | Every subscriber adds storage, network, and processing cost |
| Subscribers fail and scale independently | No end-to-end confirmation that anyone acted on the event |
| One event feeds operational, analytical, and audit uses alike | Consumers see eventually consistent state, which complicates user-facing flows |
| Encourages modeling the business as facts that happened | Event chains across many subscribers can be hard to trace and debug |

The central tension is between decoupling and visibility. Pub/sub gives the publisher the freedom to ignore its audience, which is what makes it so easy to add consumers. The same freedom means nobody has a single view of who reacts to what, and a schema change to a popular event can break consumers the publisher has never heard of. Keep the decoupling and buy back the visibility: register subscriptions in infrastructure code, document events in a catalog (AsyncAPI is one format for this), version event schemas, and trace messages end to end with correlation IDs.

## Implementation notes

- **Name subscriptions after the subscriber, not the instance.** A stable subscription name lets a subscriber restart and continue where it left off, and lets several instances share the work.
- **Expect duplicates and reordering.** Most brokers deliver at least once and do not order across partitions. Make subscribers idempotent, using the event ID as the key (see [Idempotent Receiver](../idempotent-receiver/)).
- **Publish reliably.** Writing the order and then publishing can lose the event if the process dies between the two steps. Use a [Transactional Outbox](../transactional-outbox/).
- **Decide how much data events carry.** Thin notifications force subscribers to call back for details; fat events let them act alone. Martin Fowler's distinction between event notification and [Event-Carried State Transfer](../event-carried-state-transfer/) is a good frame for the choice.
- **Filter at the broker when you can.** Subscription filters (Amazon SNS filter policies, Azure Service Bus rules, RabbitMQ topic bindings) spare subscribers from discarding messages themselves.
- **Choose between queues and logs on purpose.** Classic topics delete each subscriber's copy after consumption. Log-based systems such as Apache Kafka keep messages for a retention period and let each consumer group track its own position, which enables replay and late-joining subscribers.
- **Watch subscription backlogs.** One abandoned subscription on a durable topic grows without bound. Alert on backlog age and delete subscriptions when consumers are retired.

## Known uses

- Amazon SNS topics, often fanning out to Amazon SQS queues so that each subscriber gets a durable, independently consumed copy.
- Azure Service Bus topics and subscriptions, with per-subscription filter rules.
- Google Cloud Pub/Sub topics and subscriptions.
- Apache Kafka topics read by multiple consumer groups, each receiving every record.
- RabbitMQ fanout and topic exchanges bound to one queue per subscriber.
- Jakarta Messaging `Topic` destinations, with durable subscriptions.

## Related patterns

- [Point-to-Point Channel](../point-to-point-channel/): the other basic channel type; each message goes to one receiver instead of all.
- [Observer](../observer/): the in-process, object-oriented ancestor of publish-subscribe.
- [Durable Subscriber](../durable-subscriber/): keeps a subscriber's messages while it is disconnected.
- [Event Message](../event-message/): the kind of message pub/sub channels usually carry.
- [Recipient List](../recipient-list/): the sender or a router chooses the receivers explicitly, instead of receivers subscribing.
- [Message Bus](../message-bus/): an architecture of shared channels, typically pub/sub, that lets applications plug in.
- [Event-Driven Architecture](../event-driven-architecture/): the architectural style built on publishing and reacting to events.
- [Competing Consumers](../competing-consumers/): scales a single subscriber by sharing its subscription among instances.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 4, "Messaging Channels".
- Gregor Hohpe and Bobby Woolf, "Publish-Subscribe Channel", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PublishSubscribeChannel.html>
- Microsoft, "Publisher-Subscriber pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Patrick Th. Eugster, Pascal A. Felber, Rachid Guerraoui, and Anne-Marie Kermarrec, "The Many Faces of Publish/Subscribe", *ACM Computing Surveys* 35(2), 2003.
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 11, "Stream Processing", compares message brokers and logs.
- Amazon Web Services, "What is Amazon SNS?". <https://docs.aws.amazon.com/sns/latest/dg/welcome.html>
- Google Cloud, "What is Pub/Sub?". <https://cloud.google.com/pubsub/docs/overview>
- AsyncAPI documentation. <https://www.asyncapi.com/docs>
- Wikipedia, "Publish-subscribe pattern". <https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
