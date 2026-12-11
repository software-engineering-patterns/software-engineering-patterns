---
title: Durable Subscriber
slug: durable-subscriber
category: enterprise-integration
kind: pattern
summary: A subscription that the messaging system keeps alive while the subscriber is disconnected, saving published messages and delivering them when it reconnects.
aliases:
  - Durable Subscription
  - Persistent Session
tags:
  - messaging
  - publish-subscribe
  - reliability
  - integration
  - eip
related:
  - publish-subscribe-channel
  - guaranteed-delivery
  - message-expiration
  - point-to-point-channel
  - event-driven-consumer
  - idempotent-receiver
  - dead-letter-channel
  - event-sourcing
---

# Durable Subscriber

## Summary

A durable subscriber is a subscriber to a [Publish-Subscribe Channel](../publish-subscribe-channel/) whose subscription outlives its connection. While the subscriber is offline, for a deployment, a crash, or a network partition, the messaging system keeps storing the messages published to the channel on its behalf. When the subscriber reconnects, it receives everything it missed, in order, as if it had never left.

## Also known as

Durable Subscription. [MQTT](https://en.wikipedia.org/wiki/MQTT) calls the equivalent a persistent session. In log-based brokers such as Apache Kafka, a consumer group with committed offsets plays the same role.

## Intent

Prevent a subscriber from missing messages published while it is not connected, by making the messaging system retain those messages for the subscription until the subscriber returns.

## Problem

An online catalog publishes a `PriceChanged` event whenever a merchant changes a price. Several services subscribe: the search indexer updates prices in the search index, the storefront cache invalidates product pages, and a live operations dashboard shows a ticker of recent changes.

On a Tuesday morning the search indexer was redeployed. The deployment took four minutes, during which merchants changed 2,300 prices. The subscription was a plain, connection-scoped one: when the indexer disconnected, the broker forgot it existed, and the 2,300 events were delivered to the cache and the dashboard but to nobody on the indexer's behalf. For the next week, until a nightly full reindex caught up, customers searching for discounted products saw old prices, and some saw items as cheaper in search than on the product page.

The broker had the messages; publish-subscribe semantics just say "deliver to current subscribers", and for four minutes the indexer was not one. The dashboard, on the other hand, really did not care about the missed events: a ticker of four-minute-old price changes is useless.

## Context and forces

- **Subscribers go offline.** Deployments, crashes, scaling events, and network problems all make a subscriber briefly absent.
- **Some subscribers need every message.** Indexers, read models, audit trails, and integrations must see the complete stream to stay correct.
- **Some subscribers do not.** Live dashboards and caches can tolerate gaps, and replaying old messages to them is waste.
- **Storage is finite.** If a durable subscriber never returns, the broker keeps accumulating messages for it.
- **Producers should not care.** The catalog should publish once, without tracking which subscribers are up.
- **Replay creates bursts.** A subscriber that reconnects after an hour faces an hour of backlog at once.

## Solution

Make the subscription itself a durable object in the messaging system, identified by a stable name rather than by a connection. When the subscriber connects, it attaches to its named subscription. When it disconnects, the subscription remains, and the broker continues to store every message that matches it. When the subscriber reattaches with the same name, the broker delivers the stored messages, then live ones.

Hohpe and Woolf put it this way: the pattern makes "the messaging system save messages published while the subscriber is disconnected." They also stress that durability changes nothing while the subscriber is connected; the difference is entirely in how the broker behaves during the gap.

Be careful to distinguish this from [Guaranteed Delivery](../guaranteed-delivery/). Guaranteed delivery persists messages to disk so that a broker crash does not lose them. A durable subscription keeps a subscription alive so that a subscriber's absence does not lose them. You usually need both: a durable subscription on a broker that keeps everything in memory survives a subscriber restart but not a broker restart.

Under the hood, many brokers implement a durable subscription as a hidden queue per subscription: the topic copies each message into every subscription's queue, and each subscriber consumes its own queue like a [Point-to-Point Channel](../point-to-point-channel/). Log-based brokers instead keep one shared log and store a position (offset) per subscription, so "durable" means "remembers where you were" and retention is bounded by time or size rather than per subscriber.

The participants are:

- **Publisher**: publishes to the topic, unaware of who is connected.
- **Durable subscription**: a named, persistent entity in the broker that accumulates messages or tracks a position.
- **Subscriber**: connects with the subscription's name, consumes, and acknowledges.
- **Retention policy**: limits how much or how long the broker stores for an absent subscriber.

## Structure

```mermaid
sequenceDiagram
    participant P as Catalog service
    participant T as Topic
    participant S as search-indexer subscription
    participant I as Search indexer
    I->>S: attach (subscription name)
    P->>T: PriceChanged #1
    T->>S: store
    S->>I: deliver #1
    I-->>S: ack
    Note over I: indexer redeploys, disconnected
    P->>T: PriceChanged #2, #3
    T->>S: store #2, #3
    I->>S: attach again (same name)
    S->>I: deliver #2, #3
    I-->>S: ack
```

The subscription is independent of the subscriber's connection. Messages #2 and #3 are published while the indexer is away; the subscription stores them, and when the indexer reattaches under the same name it receives them before any new messages.

## Example

This example uses RabbitMQ through `amqplib`. In RabbitMQ, a durable subscription is a named, durable queue bound to the exchange; a non-durable subscription is an exclusive, server-named queue that disappears with its connection. The code shows both, because the catalog needs both.

```typescript
import amqp from "amqplib";
import type { Channel, ConsumeMessage } from "amqplib";

const EXCHANGE = "catalog.price-changed";

interface PriceChanged {
  eventId: string;
  sku: string;
  priceCents: number;
  currency: string;
  changedAt: string;
}

async function declareTopic(channel: Channel): Promise<void> {
  await channel.assertExchange(EXCHANGE, "fanout", { durable: true });
}

// Durable: the queue survives disconnects and broker restarts, and is removed
// only if no consumer has used it for 7 days.
export async function durableSubscribe(
  channel: Channel,
  subscriptionName: string,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  await declareTopic(channel);
  const { queue } = await channel.assertQueue(subscriptionName, {
    durable: true,
    exclusive: false,
    autoDelete: false,
    expires: 7 * 24 * 60 * 60 * 1000,
    maxLength: 500_000,
    deadLetterExchange: "catalog.dlx",
  });
  await channel.bindQueue(queue, EXCHANGE, "");
  await channel.prefetch(50);
  await channel.consume(queue, (msg) => void handleDelivery(channel, msg, handle), { noAck: false });
}

// Non-durable: the queue exists only while this connection is open.
export async function liveSubscribe(
  channel: Channel,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  await declareTopic(channel);
  const { queue } = await channel.assertQueue("", { exclusive: true, autoDelete: true });
  await channel.bindQueue(queue, EXCHANGE, "");
  await channel.consume(queue, (msg) => void handleDelivery(channel, msg, handle), { noAck: false });
}

async function handleDelivery(
  channel: Channel,
  msg: ConsumeMessage | null,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  if (msg === null) return;
  try {
    await handle(JSON.parse(msg.content.toString("utf8")) as PriceChanged);
    channel.ack(msg);
  } catch (error) {
    console.error("price-changed handling failed", error);
    channel.nack(msg, false, false); // to the dead-letter exchange
  }
}

export async function publishPriceChanged(channel: Channel, event: PriceChanged): Promise<void> {
  await declareTopic(channel);
  channel.publish(EXCHANGE, "", Buffer.from(JSON.stringify(event)), {
    persistent: true, // Guaranteed Delivery: written to disk on durable queues
    messageId: event.eventId,
    contentType: "application/json",
  });
}

// Usage in the search indexer: same name on every start, so it reattaches.
declare const searchIndex: {
  upsertPrice(sku: string, priceCents: number, asOf: string): Promise<void>;
};

const connection = await amqp.connect(process.env.AMQP_URL ?? "amqp://localhost");
const channel = await connection.createChannel();
await durableSubscribe(channel, "search-indexer.price-changed", (event) =>
  // Upsert guarded by changedAt, so replays and duplicates cannot regress a price.
  searchIndex.upsertPrice(event.sku, event.priceCents, event.changedAt),
);

// Usage in the dashboard: gaps are fine, so it uses a throwaway subscription.
// await liveSubscribe(channel, async (event) => ticker.push(event));
```

The difference between the two functions is a handful of queue options, and it is exactly the difference between losing 2,300 price changes and not. The durable queue has a stable name the indexer reuses on every start, survives broker restarts, and is not deleted when the consumer goes away. The `expires` and `maxLength` options are the retention policy: a subscription abandoned for a week is removed, and a backlog cannot grow without bound. Publishing with `persistent: true` adds [Guaranteed Delivery](../guaranteed-delivery/), so stored messages also survive a broker restart.

## When to use

- The subscriber maintains derived state (a search index, a read model, a cache that must be correct, a data warehouse feed) that becomes wrong if it misses an event.
- Subscribers are routinely offline for short periods: rolling deployments, autoscaling, maintenance, or intermittently connected devices.
- Downstream partners or integrations must receive every event even if their side is unavailable for a while.
- You cannot easily rebuild state from the source after a gap, so preventing gaps is cheaper than repairing them.

## When to not use

- The subscriber only cares about the present: live dashboards, presence indicators, real-time tickers. Replaying stale events to them is waste. Use a non-durable subscription.
- Subscribers come and go dynamically and in large numbers, such as one per browser session. Each durable subscription accumulates storage; abandoned ones become a leak.
- Messages lose value quickly. Combine [Message Expiration](../message-expiration/) with durability, or skip durability entirely.
- You need replay from an arbitrary point in history, for new subscribers too. A retained log or [Event Sourcing](../event-sourcing/) store is the better tool; a durable subscription only saves messages from the moment it was created.
- There is exactly one logical consumer. A plain queue on a [Point-to-Point Channel](../point-to-point-channel/) is simpler.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No messages lost during subscriber downtime | Broker storage grows with every absent subscriber |
| Subscribers can deploy and restart freely | Abandoned subscriptions silently accumulate backlog until cleaned up |
| Publishers stay unaware of subscriber availability | Reconnecting after a long outage produces a large burst |
| Ordering is preserved across the gap | Subscription names become shared, long-lived identifiers that need governance |
| Pairs naturally with idempotent processing for exactly-once effects | Durability without Guaranteed Delivery still loses messages on broker failure |

The central tension is between completeness and resource cost. Every durable subscription is a promise by the broker to remember messages for someone who might not come back. That promise is cheap when subscribers return in minutes and expensive when they never do. Make the promise explicit: set retention limits, alert on growing backlogs, and treat unsubscribing as a deliberate operation that happens when a consumer is retired. Durability is a property of each subscription, not of the topic, so choose it per subscriber.

## Implementation notes

- **Use stable names.** The subscription identity must be the same on every restart, for example derived from the service name, not from a host name or a random ID.
- **Unsubscribe deliberately.** When a service is retired, delete its subscription. Otherwise the broker keeps filling it until a limit is hit.
- **Bound retention.** Use maximum length, message time-to-live, or idle expiry, and route overflow to a [Dead Letter Channel](../dead-letter-channel/) rather than losing it silently if the data matters.
- **Monitor backlog per subscription.** A growing backlog on one subscription is either a slow consumer or a dead one; both deserve an alert.
- **Plan for catch-up bursts.** Limit prefetch and concurrency so a returning subscriber processes its backlog without overwhelming its own dependencies.
- **Expect duplicates.** Redelivery after reconnection is common; make handlers an [Idempotent Receiver](../idempotent-receiver/).
- **Scale a durable subscription with care.** Several instances sharing one durable subscription become competing consumers on it; this is what Jakarta Messaging's shared durable subscriptions and Kafka consumer groups provide.

## Known uses

- Jakarta Messaging (formerly JMS) defines durable subscriptions, identified by a client identifier and subscription name, and since JMS 2.0 also shared durable subscriptions.
- Azure Service Bus topic subscriptions are durable entities with optional auto-delete-on-idle.
- Google Cloud Pub/Sub subscriptions retain unacknowledged messages for a configurable period whether or not a subscriber is connected.
- Apache Kafka consumer groups commit offsets, so a restarted consumer resumes where it left off, within the topic's retention period.
- MQTT persistent sessions keep subscriptions and queued messages for clients that reconnect without a clean session, which suits intermittently connected devices.
- RabbitMQ achieves the effect with durable, named queues bound to exchanges.

## Related patterns

- [Publish-Subscribe Channel](../publish-subscribe-channel/): the channel whose subscriptions this pattern makes durable.
- [Guaranteed Delivery](../guaranteed-delivery/): persists messages against broker failure; durability protects against subscriber absence.
- [Message Expiration](../message-expiration/): limits how long stored messages remain worth delivering.
- [Point-to-Point Channel](../point-to-point-channel/): a durable subscription often behaves like a private queue per subscriber.
- [Event-Driven Consumer](../event-driven-consumer/): the usual way a durable subscriber receives once reconnected.
- [Idempotent Receiver](../idempotent-receiver/): handles the duplicates that reconnection produces.
- [Dead Letter Channel](../dead-letter-channel/): where overflow and failed messages go.
- [Event Sourcing](../event-sourcing/): retains the full history, enabling replay beyond what a subscription stored.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 10, "Messaging Endpoints".
- Gregor Hohpe and Bobby Woolf, "Durable Subscriber", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DurableSubscription.html>
- Jakarta EE, "Jakarta Messaging" specification. <https://jakarta.ee/specifications/messaging/>
- Microsoft, "Service Bus queues, topics, and subscriptions", Azure documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Google Cloud, "Subscription overview", Pub/Sub documentation. <https://cloud.google.com/pubsub/docs/subscription-overview>
- RabbitMQ documentation, "Queues". <https://www.rabbitmq.com/docs/queues>
- RabbitMQ, "Publish/Subscribe" tutorial (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-three-javascript>
- OASIS, "MQTT Version 5.0" standard. <https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html>
- Apache ActiveMQ Classic documentation, "How do durable queues and topics work". <https://activemq.apache.org/components/classic/documentation/how-do-durable-queues-and-topics-work>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 11 contrasts queue-based and log-based brokers and consumer offsets.
- Wikipedia, "Publish-subscribe pattern". <https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
