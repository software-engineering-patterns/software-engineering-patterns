---
title: Message Channel
slug: message-channel
category: enterprise-integration
kind: pattern
summary: Connect a sending application to receiving applications through a named, logical pipe in the messaging system, so senders address a channel rather than a receiver.
aliases:
  - Channel
  - Queue
  - Topic
tags:
  - messaging
  - eip
  - channels
  - asynchronous
related:
  - messaging
  - message
  - point-to-point-channel
  - publish-subscribe-channel
  - datatype-channel
  - dead-letter-channel
  - invalid-message-channel
  - message-endpoint
---

# Message Channel

## Summary

A message channel is a named, logical address inside a messaging system. A sender writes a message to a channel; a receiver reads messages from a channel; neither needs to know who is on the other end. The set of channels in a system, with their names, semantics, and the kind of data each one carries, is the real interface between the applications that use them.

## Also known as

Channel. Products use their own names: a *queue* for one-to-one delivery and a *topic* (or an exchange, or a subject) for one-to-many delivery. Kafka calls its channels topics, partitioned for scale.

## Intent

Give senders and receivers a shared, stable address through which messages flow, so that applications agree on *where* to exchange data without knowing anything about each other's identity, location, or number.

## Problem

An online store adopts [Messaging](../messaging/) and starts small: one queue called `orders`. The order service puts every order-related message in it: new orders, cancellations, address changes, and refunds, each with a `type` field. The warehouse service consumes from `orders` and handles new orders and cancellations.

Then the billing team needs refunds and new orders too, so they also consume from `orders`. Within an hour, both teams report missing messages. They are not missing: a queue delivers each message to exactly one consumer, so the warehouse and billing services are competing for the same messages, and each one sees roughly half of them. Billing invoices half the orders; the warehouse ships half of them.

The team fixes it by having billing re-publish what it receives, which creates a loop. Someone suggests consumers should "peek and put back" what they do not want. Meanwhile the warehouse code has a growing `switch` on `type`, and every new message type, even one meant only for billing, must be deployed to the warehouse first so it does not crash on an unknown type.

The underlying mistake is treating "the channel" as an implementation detail. Which channels exist, whether each delivers to one receiver or to all, and what each carries are design decisions, and here nobody made them.

## Context and forces

- **Senders should not know receivers.** Adding a new receiver must not require changing the sender.
- **Delivery semantics differ.** Some messages are work to be done once by one of many workers; others are news that every interested party should see.
- **Receivers need to know what they are getting.** A channel carrying many unrelated types forces every receiver to understand all of them.
- **Channels are not free.** Each one is configuration to create, secure, monitor, and eventually retire. Thousands of ad hoc channels are as hard to manage as one overloaded channel.
- **Channels are long-lived contracts.** Renaming one means coordinating every sender and receiver.
- **Invalid and undeliverable messages need somewhere to go**, or they block or vanish.

## Solution

Connect applications through explicitly designed channels. Each channel has a name, a delivery semantic, and a contract for the messages it carries. A sender writes to a channel by name; the messaging system holds the message there; receivers read from the channel by name. The channel decouples the two sides in identity (the sender does not know who reads), in number (one receiver or a hundred), and in time (the receiver may read later).

Channels come in two fundamental kinds:

- **[Point-to-Point Channel](../point-to-point-channel/)**: each message is consumed by exactly one receiver, even when several receivers listen. Use it for commands and work items. Several receivers on one point-to-point channel act as [Competing Consumers](../competing-consumers/).
- **[Publish-Subscribe Channel](../publish-subscribe-channel/)**: each message is delivered to every subscriber. Use it for events that several applications care about.

Good channel design follows a few rules drawn from the *Enterprise Integration Patterns* catalog:

- **One data type per channel**, the [Datatype Channel](../datatype-channel/) pattern, so receivers know what they will get from where it arrives.
- **Separate channels for failures**: an [Invalid Message Channel](../invalid-message-channel/) for messages a receiver cannot understand, and a [Dead Letter Channel](../dead-letter-channel/) for messages the messaging system cannot deliver.
- **Name channels for the data, not for the consumer**: `sales.order-placed` survives the arrival of a third subscriber; `warehouse-feed` does not.

The participants are:

- **Channel**: a named, logical address with delivery semantics and an expected message type.
- **Sender**: writes messages to a channel through a sending endpoint.
- **Receiver**: reads messages from a channel through a receiving endpoint.
- **Messaging system**: creates channels, stores messages in them, and enforces their semantics.

A channel is a *logical* concept. In RabbitMQ a point-to-point channel is usually a durable queue and a publish-subscribe channel is a fanout or topic exchange with one queue per subscriber; in Kafka both are topics, and the difference comes from whether receivers share a consumer group. Application code should express the logical channel and let an adapter map it to the product.

## Structure

```mermaid
flowchart LR
    O[Order service] -- ShipOrder --> P2P[["warehouse.ship-order (point-to-point)"]]
    P2P --> W1[Warehouse worker 1]
    P2P -. or .-> W2[Warehouse worker 2]
    O -- OrderPlaced --> PS[["sales.order-placed (publish-subscribe)"]]
    PS --> B[Billing]
    PS --> L[Loyalty]
    PS --> A[Analytics]
    P2P -. rejected .-> DL[["dead-letter"]]
```

The order service now sends to two channels with different semantics. A `ShipOrder` command goes to a point-to-point channel, where exactly one warehouse worker picks it up. An `OrderPlaced` event goes to a publish-subscribe channel, and billing, loyalty, and analytics each receive their own copy. Messages that cannot be processed go to a dead-letter channel instead of looping or disappearing. Adding a fourth subscriber means creating one new subscription, with no change to the order service.

## Example

The application describes its channels once, in code, with their names, semantics, and message parsers. An adapter maps those logical definitions onto RabbitMQ using the `amqplib` client; another adapter could map the same definitions onto Kafka or a cloud service.

```typescript
// channels.ts: the catalog of channels, shared by senders and receivers
export type ChannelKind = "point-to-point" | "publish-subscribe";

export interface ChannelDefinition<T> {
  name: string;
  kind: ChannelKind;
  parse: (raw: unknown) => T; // throws when the message does not match the channel's type
}

export const defineChannel = <T>(name: string, kind: ChannelKind, parse: (raw: unknown) => T): ChannelDefinition<T> =>
  ({ name, kind, parse });

export interface ShipOrder { orderId: string; lines: { sku: string; quantity: number }[] }
export interface OrderPlaced { orderId: string; customerId: string; totalCents: number; placedAt: string }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export const Channels = {
  shipOrder: defineChannel<ShipOrder>("warehouse.ship-order", "point-to-point", (raw) => {
    if (!isRecord(raw) || typeof raw.orderId !== "string" || !Array.isArray(raw.lines)) {
      throw new TypeError("not a ShipOrder");
    }
    return raw as unknown as ShipOrder;
  }),
  orderPlaced: defineChannel<OrderPlaced>("sales.order-placed", "publish-subscribe", (raw) => {
    if (!isRecord(raw) || typeof raw.orderId !== "string" || typeof raw.totalCents !== "number") {
      throw new TypeError("not an OrderPlaced");
    }
    return raw as unknown as OrderPlaced;
  }),
} as const;
```

The RabbitMQ adapter turns each logical channel into the right broker objects and applies the same acknowledgment and dead-letter rules everywhere:

```typescript
import amqp, { type ConfirmChannel, type ConsumeMessage } from "amqplib";
import type { ChannelDefinition } from "./channels.js";

const DEAD_LETTER = "dead-letter";

export class RabbitChannels {
  private constructor(private readonly broker: ConfirmChannel) {}

  static async connect(url: string): Promise<RabbitChannels> {
    const connection = await amqp.connect(url);
    const broker = await connection.createConfirmChannel();
    await broker.prefetch(20);
    await broker.assertExchange(DEAD_LETTER, "fanout", { durable: true });
    await broker.assertQueue(DEAD_LETTER, { durable: true });
    await broker.bindQueue(DEAD_LETTER, DEAD_LETTER, "");
    return new RabbitChannels(broker);
  }

  async send<T>(channel: ChannelDefinition<T>, body: T, correlationId?: string): Promise<void> {
    await this.declare(channel);
    const content = Buffer.from(JSON.stringify(body));
    const options = { persistent: true, contentType: "application/json", messageId: crypto.randomUUID(), correlationId };
    if (channel.kind === "point-to-point") this.broker.sendToQueue(channel.name, content, options);
    else this.broker.publish(channel.name, "", content, options);
    await this.broker.waitForConfirms(); // resolve only once the broker has stored the message
  }

  async receive<T>(
    channel: ChannelDefinition<T>,
    subscriber: string,
    handler: (body: T, raw: ConsumeMessage) => Promise<void>,
  ): Promise<void> {
    await this.declare(channel);
    let queue = channel.name;
    if (channel.kind === "publish-subscribe") {
      // Each subscriber gets its own durable queue bound to the exchange, so each sees every message.
      queue = `${channel.name}.${subscriber}`;
      await this.broker.assertQueue(queue, { durable: true, deadLetterExchange: DEAD_LETTER });
      await this.broker.bindQueue(queue, channel.name, "");
    }

    await this.broker.consume(queue, async (message) => {
      if (!message) return; // the broker canceled this consumer
      let body: T;
      try {
        body = channel.parse(JSON.parse(message.content.toString("utf8")));
      } catch {
        this.broker.nack(message, false, false); // wrong type for this channel: dead-letter, never requeue
        return;
      }
      try {
        await handler(body, message);
        this.broker.ack(message);
      } catch {
        this.broker.nack(message, false, !message.fields.redelivered); // retry once, then dead-letter
      }
    });
  }

  private async declare<T>(channel: ChannelDefinition<T>): Promise<void> {
    if (channel.kind === "point-to-point") {
      await this.broker.assertQueue(channel.name, { durable: true, deadLetterExchange: DEAD_LETTER });
    } else {
      await this.broker.assertExchange(channel.name, "fanout", { durable: true });
    }
  }
}
```

Senders and receivers now talk in terms of channels, and the semantics follow from the definition:

```typescript
import { Channels } from "./channels.js";

const channels = await RabbitChannels.connect(process.env.AMQP_URL ?? "amqp://localhost");

// Order service: one command for the warehouse, one event for whoever cares.
await channels.send(Channels.shipOrder, { orderId: "8812", lines: [{ sku: "KETTLE-1", quantity: 2 }] });
await channels.send(Channels.orderPlaced, {
  orderId: "8812", customerId: "c-1042", totalCents: 8_998, placedAt: new Date().toISOString(),
});

// Billing and loyalty each receive every OrderPlaced; warehouse workers share ShipOrder.
await channels.receive(Channels.orderPlaced, "billing", async (order) => console.info(`invoice ${order.orderId}`));
await channels.receive(Channels.orderPlaced, "loyalty", async (order) => console.info(`points for ${order.customerId}`));
await channels.receive(Channels.shipOrder, "warehouse", async (cmd) => console.info(`pick ${cmd.orderId}`));
```

Notice that the type of `body` in each handler comes from the channel definition: a Datatype Channel enforced by the compiler on the sending side and by the parser on the receiving side. Notice also that billing and loyalty no longer compete, because the publish-subscribe channel gives each subscriber its own queue.

## When to use

- Any time applications communicate through [Messaging](../messaging/): every message travels on some channel, so the question is only whether you design the channels deliberately.
- You need to add receivers without changing senders, for example new consumers of order events.
- Work must be distributed across a pool of interchangeable workers (point-to-point).
- Several applications must react to the same fact (publish-subscribe).
- You want to separate traffic by type, priority, or tenant so that one flow cannot starve or corrupt another.

## When to not use

- One receiver needs to pick a subset of messages from a busy channel based on content. Consider routing with a [Content-Based Router](../content-based-router/) or a [Message Filter](../message-filter/) rather than multiplying near-identical channels by hand.
- You are tempted to create a channel per receiving instance or per request. Use a [Return Address](../return-address/) and correlation for replies instead of thousands of short-lived channels, unless the broker is designed for that.
- Two components live in the same process and the same deployment. An in-process queue or a direct call is simpler than a broker channel.
- The channel would carry many unrelated types "for flexibility". That recreates the overloaded `orders` queue; split by type.
- The interaction needs an immediate synchronous answer and both sides are always available. [Remote Procedure Invocation](../remote-procedure-invocation/) may be the better fit.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Senders and receivers are decoupled in identity, number, and time | Channels are long-lived contracts that are hard to rename |
| Delivery semantics (one or all) are explicit | Too many channels become an operational and governance burden |
| Typed channels make receivers simpler and safer | Too few channels push routing and type checks into every receiver |
| New receivers can be added without touching senders | Product differences (queues, exchanges, topics, partitions) leak if not abstracted |
| Failures have a defined destination | Channel topology is invisible in code unless you keep a catalog |

The central tension is between few channels and many. Few, general-purpose channels are easy to set up and make every receiver sort and filter. Many specific channels make receivers simple and turn channel management into real work. Hohpe and Woolf observe that channels are usually fixed at design time rather than created dynamically, which is the right default: treat the set of channels as an API, keep it in a catalog like the `Channels` object above, and review changes to it as you would review an API change.

## Implementation notes

- **Keep a channel catalog.** List every channel with its owner, semantics, message type, and consumers. Generate broker configuration from it where you can.
- **Use a naming convention.** Something like `<owning-domain>.<message-name>` (`sales.order-placed`, `warehouse.ship-order`) tells readers who owns the channel and what flows through it.
- **Declare idempotently.** Asserting a queue or exchange that already exists with the same settings is safe in RabbitMQ; mismatched settings fail, which catches configuration drift early.
- **Separate invalid from undeliverable.** A malformed message belongs on an invalid message channel; a well-formed message that keeps failing belongs on a dead-letter channel. Many teams merge them; keep the reason in a header if you do.
- **Mind ordering.** A point-to-point channel with competing consumers does not preserve processing order. If order matters, partition by key or use a single consumer per key.
- **Secure per channel.** Grant each application send or receive rights only on the channels it uses.
- **Monitor per channel.** Depth, age of the oldest message, and consumer count per channel are the core health metrics.

## Known uses

- RabbitMQ implements channels as queues and exchanges (direct, fanout, topic, and headers) under the AMQP 0-9-1 model.
- The Java Message Service API defines `Queue` and `Topic` destinations for point-to-point and publish-subscribe channels.
- Apache Kafka topics act as publish-subscribe channels, and consumer groups make a topic behave like a point-to-point channel within each group.
- Amazon SQS queues and SNS topics, and Azure Service Bus queues and topics with subscriptions, map directly onto the two channel kinds.

## Related patterns

- [Messaging](../messaging/): the integration style that channels make possible.
- [Message](../message/): what travels through a channel.
- [Point-to-Point Channel](../point-to-point-channel/): a channel that delivers each message to one receiver.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): a channel that delivers each message to every subscriber.
- [Datatype Channel](../datatype-channel/): one message type per channel, so receivers know what to expect.
- [Dead Letter Channel](../dead-letter-channel/): where the messaging system puts messages it cannot deliver.
- [Invalid Message Channel](../invalid-message-channel/): where receivers put messages they cannot understand.
- [Message Endpoint](../message-endpoint/): the application code that connects to a channel.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Message Channel", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageChannel.html>
- Gregor Hohpe and Bobby Woolf, "Introduction to Messaging Channels", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingChannelsIntro.html>
- RabbitMQ documentation, "AMQP 0-9-1 Model Explained". <https://www.rabbitmq.com/tutorials/amqp-concepts>
- RabbitMQ documentation, "Queues". <https://www.rabbitmq.com/docs/queues>
- amqplib documentation, "Channel API reference". <https://amqp-node.github.io/amqplib/channel_api.html>
- Apache Kafka documentation. <https://kafka.apache.org/documentation/>
- Microsoft, "Publisher-Subscriber pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Wikipedia, "Message queue". <https://en.wikipedia.org/wiki/Message_queue>
