---
title: Messaging
slug: messaging
category: enterprise-integration
kind: pattern
summary: Integrate applications by sending small, self-contained messages through channels managed by a messaging system, so senders and receivers never have to be available at the same time.
aliases:
  - Message-Oriented Middleware
  - Asynchronous Messaging
tags:
  - integration-styles
  - asynchronous
  - eip
  - distributed-systems
related:
  - message-channel
  - message
  - message-endpoint
  - message-broker
  - remote-procedure-invocation
  - file-transfer
  - shared-database
  - event-driven-architecture
---

# Messaging

## Summary

Messaging connects applications by having them exchange small packets of data, called messages, through named channels provided by a messaging system. The sender hands a message to the messaging system and carries on; the system stores it and delivers it to the receiver whenever the receiver is ready. It combines the decoupling of file transfer with the speed of a remote call, and it is the integration style that the rest of the *Enterprise Integration Patterns* catalog is built on.

## Also known as

[Message-oriented middleware](https://en.wikipedia.org/wiki/Message-oriented_middleware) (MOM), asynchronous messaging, or simply "queues". The infrastructure is often called a message broker, a message queue, or an event streaming platform, depending on the product.

## Intent

Let applications transfer data and requests to each other frequently, immediately, reliably, and asynchronously, using agreed formats, without requiring both applications to be running at the same time or to know where the other one is.

## Problem

An online store confirms orders in its order service, and the warehouse system turns confirmed orders into pick lists. The first version had checkout call the warehouse's API directly. That worked until the warehouse system went down for a 2 a.m. database upgrade during a flash sale: every checkout that tried to notify the warehouse failed, and customers saw errors for an outage in a system they have never heard of. The fix added retries, which made checkout slower during the outage and did not help when the warehouse was down for an hour.

The team considered going back to nightly files, which is how the old warehouse integration had worked. But same-day shipping needs orders on the warehouse floor within minutes, not tomorrow.

What they need is somewhere for the order service to put "ship order 8812" that will hold it safely until the warehouse is ready, deliver it once the warehouse is back, and do so within milliseconds when everything is healthy. They also need the warehouse to be able to slow down during a sale without the order service having to know or care.

## Context and forces

- **Availability independence.** Each application should keep working when the other is down, slow, or being deployed.
- **Timeliness.** The business needs data to flow within seconds, which rules out batch files.
- **Reliability.** Data handed over must not be lost, even across crashes and restarts.
- **Different speeds.** Producers may burst; consumers may process at a steady rate. Something has to absorb the difference.
- **Location independence.** Senders should not need to know the host names, instance counts, or deployment topology of receivers.
- **Asynchrony is harder to think about.** No immediate answer, possible duplicates, possible reordering, and failures that surface later and elsewhere.
- **New infrastructure.** A messaging system is one more thing to operate, secure, and monitor.

## Solution

Use a messaging system to move data between applications as [messages](../message/) sent through [message channels](../message-channel/). A sending application packages its data into a message, a self-contained unit with a header and a body, and writes it to a channel. The messaging system stores the message durably and delivers it to the receiving application, retrying until the receiver acknowledges it. Neither application calls the other; each talks only to the messaging system.

Hohpe and Woolf describe five steps that every message goes through: the sender *creates* the message, *sends* it to a channel, the messaging system *delivers* it to the receiver's machine, the receiver *receives* it from the channel, and finally *processes* it. Between "send" and "receive" the message belongs to the messaging system, which is what lets the two sides run on separate timelines. This is often summarized as "send and forget" combined with "store and forward".

The participants are:

- **Messaging system**: the middleware that stores, routes, and delivers messages ([RabbitMQ](https://en.wikipedia.org/wiki/RabbitMQ), [Apache Kafka](https://en.wikipedia.org/wiki/Apache_Kafka), Amazon SQS, Azure Service Bus, IBM MQ, and many more).
- **Message channel**: a named, logical pipe that connects senders to receivers.
- **Message**: the data being transferred, plus headers that describe it.
- **Sender (producer)**: the application that creates and sends messages, through a [Message Endpoint](../message-endpoint/).
- **Receiver (consumer)**: the application that receives and processes messages, also through an endpoint.

Messaging is an integration *style*, a peer of [File Transfer](../file-transfer/), [Shared Database](../shared-database/), and [Remote Procedure Invocation](../remote-procedure-invocation/). It is distinct from a [Message Broker](../message-broker/), which is a specific routing topology inside a messaging solution, and from a [Message Bus](../message-bus/), which is an architecture for connecting many applications through shared channels and a common data model. It is also distinct from [Event-Driven Architecture](../event-driven-architecture/): messaging is the transport, and events are one of several kinds of message you can send over it, alongside commands and documents.

## Structure

```mermaid
flowchart LR
    subgraph Sender application
        O[Order service] --> SE[Sending endpoint]
    end
    SE -- send --> CH[["Channel: warehouse.ship-order"]]
    subgraph Messaging system
        CH
    end
    CH -- deliver --> RE[Receiving endpoint]
    subgraph Receiver application
        RE --> W[Warehouse service]
    end
    RE -. acknowledge .-> CH
```

The order service hands the message to its endpoint, which writes it to the channel and returns as soon as the messaging system has stored it. The message waits in the channel until the warehouse's endpoint receives it. Only when the warehouse has processed it does the endpoint acknowledge, which removes it from the channel. If the warehouse crashes first, the message is delivered again. That redelivery is why receivers must tolerate duplicates.

## Example

Application code should depend on a small messaging interface, not on a broker's client library. The interface below captures the essentials: send to a named channel, consume with acknowledgment by returning normally, and redelivery when the handler throws. The in-memory implementation makes the semantics concrete and doubles as a test fake; in production an adapter implements the same interface over RabbitMQ, Amazon SQS, or another broker.

```typescript
export interface Envelope<T> {
  messageId: string;
  type: string;
  sentAt: string;
  deliveryAttempt: number;
  body: T;
}

export type Handler<T> = (message: Envelope<T>) => Promise<void>;

export interface Messaging {
  send<T>(channel: string, type: string, body: T): Promise<string>;
  consume<T>(channel: string, handler: Handler<T>, options?: { maxAttempts?: number }): () => void;
}

export class InMemoryMessaging implements Messaging {
  private readonly queues = new Map<string, Envelope<unknown>[]>();
  private readonly consumers = new Map<string, { handler: Handler<unknown>; maxAttempts: number }>();
  private readonly draining = new Set<string>();
  readonly deadLetters: Envelope<unknown>[] = [];

  async send<T>(channel: string, type: string, body: T): Promise<string> {
    const message: Envelope<T> = {
      messageId: crypto.randomUUID(),
      type,
      sentAt: new Date().toISOString(),
      deliveryAttempt: 0,
      body: structuredClone(body), // the receiver gets a copy, never the sender's object
    };
    this.queueFor(channel).push(message);
    queueMicrotask(() => void this.drain(channel));
    return message.messageId;
  }

  consume<T>(channel: string, handler: Handler<T>, options: { maxAttempts?: number } = {}): () => void {
    this.consumers.set(channel, { handler: handler as Handler<unknown>, maxAttempts: options.maxAttempts ?? 5 });
    queueMicrotask(() => void this.drain(channel));
    return () => void this.consumers.delete(channel);
  }

  private queueFor(channel: string): Envelope<unknown>[] {
    let queue = this.queues.get(channel);
    if (!queue) this.queues.set(channel, (queue = []));
    return queue;
  }

  private async drain(channel: string): Promise<void> {
    if (this.draining.has(channel)) return;
    this.draining.add(channel);
    try {
      const queue = this.queueFor(channel);
      for (let consumer = this.consumers.get(channel); consumer; consumer = this.consumers.get(channel)) {
        const next = queue.shift();
        if (!next) break;
        const delivery = { ...next, deliveryAttempt: next.deliveryAttempt + 1 };
        try {
          await consumer.handler(delivery); // returning normally acknowledges the message
        } catch (error) {
          console.warn(`delivery ${delivery.deliveryAttempt} of ${delivery.messageId} failed`, error);
          if (delivery.deliveryAttempt >= consumer.maxAttempts) this.deadLetters.push(delivery);
          else queue.push(delivery);
        }
      }
    } finally {
      this.draining.delete(channel);
    }
  }
}
```

The order service sends a command and returns to the customer immediately. It does not know whether the warehouse is running, how many instances it has, or where they live.

```typescript
interface ShipOrder {
  orderId: string;
  lines: { sku: string; quantity: number }[];
  shipTo: { name: string; line1: string; postalCode: string; country: string };
  serviceLevel: "standard" | "same-day";
}

export class OrderService {
  constructor(private readonly messaging: Messaging) {}

  async confirm(order: ShipOrder): Promise<void> {
    // In production, write the order and this message in one transaction (Transactional Outbox).
    await this.messaging.send<ShipOrder>("warehouse.ship-order", "ShipOrder.v1", order);
  }
}

export function startWarehouse(messaging: Messaging, createPickList: (order: ShipOrder) => Promise<void>) {
  const alreadyPicked = new Set<string>(); // durable storage in production
  return messaging.consume<ShipOrder>("warehouse.ship-order", async (message) => {
    if (alreadyPicked.has(message.body.orderId)) return; // duplicates are normal; ignore them
    await createPickList(message.body);
    alreadyPicked.add(message.body.orderId);
  });
}

// The warehouse is offline when orders arrive. Nothing fails; the messages wait.
const messaging = new InMemoryMessaging();
const orders = new OrderService(messaging);
await orders.confirm({
  orderId: "8812",
  lines: [{ sku: "KETTLE-1", quantity: 2 }],
  shipTo: { name: "R. Alvarez", line1: "12 Elm St", postalCode: "02139", country: "US" },
  serviceLevel: "same-day",
});

// Later, the warehouse comes back and catches up.
startWarehouse(messaging, async (order) => console.info(`pick list created for ${order.orderId}`));
```

The test that matters is the last few lines: the sender succeeds while the receiver is down, and the receiver processes the backlog when it returns. No retries in checkout, no error pages, and no knowledge of the warehouse's deployment in the order service. The cost shows up in the consumer, which must ignore duplicates, and in the dead-letter list, which someone must monitor.

## When to use

- Applications should keep working when their integration partners are down, slow, or being deployed.
- The sender does not need an immediate answer, or can get one later through a reply message.
- Data must move within seconds, more often than a file schedule allows, and reliably enough that losing it is unacceptable.
- Load arrives in bursts and the receiver should process at its own pace, the idea behind [Queue-Based Load Leveling](../queue-based-load-leveling/).
- One change must reach several applications, and the sender should not need to know who they are.
- You need to add, remove, or scale receivers without changing senders.

## When to not use

- The caller genuinely needs an answer before it can continue, and the interaction is short. A synchronous [Remote Procedure Invocation](../remote-procedure-invocation/) is simpler.
- You are moving large bulk extracts on a schedule. [File Transfer](../file-transfer/) is cheaper and easier to audit.
- Several applications must see a single, strongly consistent value at all times. Messaging gives you [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency).
- The whole system is one small application in one process. A function call or an in-process event is enough; a broker adds operational cost for nothing.
- The team has no capacity to operate or pay for a messaging system and to build the idempotency, monitoring, and dead-letter handling that asynchronous flows require.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Sender and receiver need not be available at the same time | Harder to reason about: no immediate answer, flows span time |
| Messages survive crashes once the system has accepted them | Duplicates and reordering are normal; receivers must cope |
| Absorbs bursts and lets receivers scale independently | Another piece of infrastructure to run, secure, and monitor |
| Senders do not know receivers' locations or counts | End-to-end tracing and debugging need extra tooling |
| Supports one-to-one and one-to-many communication | Eventual consistency between applications |
| Small messages move data within milliseconds | Failed messages pile up silently unless someone watches them |

The central tension is between decoupling and immediacy. Messaging removes the requirement that both sides be up at once and removes knowledge of each other's location, and in exchange the sender gives up knowing, right now, what happened. Most of the other patterns in the catalog exist to manage that trade: [Request-Reply](../request-reply/) and [Correlation Identifier](../correlation-identifier/) bring answers back, [Guaranteed Delivery](../guaranteed-delivery/) and [Dead Letter Channel](../dead-letter-channel/) handle what does not arrive, and [Idempotent Receiver](../idempotent-receiver/) handles what arrives twice.

## Implementation notes

- **Assume at-least-once delivery.** Most brokers redeliver after a crash or a missed acknowledgment. Make every handler [idempotent](https://en.wikipedia.org/wiki/Idempotence), keyed by a business identifier or the message identifier.
- **Acknowledge after processing, not before.** Acknowledging on receipt loses messages when the handler crashes.
- **Send reliably with your database.** Writing to a database and then to a broker can leave one done and the other not. Use a [Transactional Outbox](../transactional-outbox/) so the message is stored in the same transaction as the state change.
- **Bound retries.** Retry a few times, then move the message to a dead-letter channel and alert. An endlessly retried poison message blocks everything behind it.
- **Hide the broker behind a port.** Keep broker client code in adapters, like the `Messaging` interface above, so application code stays testable and portable.
- **Version message formats.** Put a type and version in every message and accept old versions during rollouts.
- **Trace across hops.** Propagate correlation and trace identifiers in headers so you can follow one order through every service.
- **Measure backlog.** Queue depth and age of the oldest message are the most useful health signals of a messaging integration.

## Known uses

- Banking and payments systems have relied on IBM MQ (formerly MQSeries) for decades to move transactions between mainframe and distributed applications.
- The Java Message Service API and the Advanced Message Queuing Protocol (AMQP) standardized messaging for Java and for wire-level interoperability, respectively.
- Cloud providers offer managed messaging, such as Amazon SQS and SNS, Azure Service Bus, and Google Cloud Pub/Sub.
- Apache Kafka is widely used as a durable, replayable log for messaging between services and data pipelines.
- Microservice frameworks such as Spring Cloud Stream, MassTransit, and NServiceBus provide application-level abstractions over these brokers.

## Related patterns

- [Message Channel](../message-channel/): the logical pipe that messages travel through.
- [Message](../message/): the unit of data that messaging transfers.
- [Message Endpoint](../message-endpoint/): the code that connects an application to the messaging system.
- [Message Broker](../message-broker/): a hub that routes messages between many applications, one way of organizing a messaging solution.
- [Remote Procedure Invocation](../remote-procedure-invocation/): the synchronous alternative, simpler when an immediate answer is required.
- [File Transfer](../file-transfer/): the batch alternative, with similar decoupling but much higher latency.
- [Shared Database](../shared-database/): the alternative that shares one copy of the data instead of moving it.
- [Event-Driven Architecture](../event-driven-architecture/): an architectural style that usually runs on messaging.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Messaging", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Messaging.html>
- Chris Richardson, "Pattern: Messaging", microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- Gregor Hohpe, "Your Coffee Shop Doesn't Use Two-Phase Commit", *IEEE Software*, 2005. <https://www.enterpriseintegrationpatterns.com/docs/IEEE_Software_Design_2PC.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Covers message brokers and log-based messaging in the chapter on stream processing. <https://dataintensive.net/>
- Microsoft, "Asynchronous messaging options", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- RabbitMQ documentation, "AMQP 0-9-1 Model Explained". <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia, "Message-oriented middleware". <https://en.wikipedia.org/wiki/Message-oriented_middleware>
