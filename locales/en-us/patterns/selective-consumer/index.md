---
title: Selective Consumer
slug: selective-consumer
category: enterprise-integration
kind: pattern
summary: A consumer that declares criteria over message properties so the messaging system delivers only the messages it wants from a shared channel.
aliases:
  - Message Selector
  - Subscription Filter
tags:
  - messaging
  - filtering
  - routing
  - integration
  - eip
related:
  - message-filter
  - content-based-router
  - datatype-channel
  - publish-subscribe-channel
  - competing-consumers
  - durable-subscriber
  - message-dispatcher
  - message-expiration
---

# Selective Consumer

## Summary

A selective consumer tells the messaging system which messages it wants, using an expression over header values that producers set, and receives only those. Several consumers can share one channel, each seeing its own slice. When the broker evaluates the selection, unwanted messages never cross the network to the consumer at all.

## Also known as

Message Selector (the Jakarta Messaging, formerly JMS, term and the name of the pattern's page on the Enterprise Integration Patterns site). Subscription filter or filter policy in cloud brokers.

## Intent

Let a consumer receive only the messages that match its criteria from a channel that carries a broader mix, without requiring a separate channel for every combination of criteria.

## Problem

A retailer publishes every order to an `orders` topic. Three teams care about subsets of those orders:

- The European fulfillment center wants orders shipping to the EU.
- Fraud review wants orders over 1,000 dollars and every marketplace order regardless of value.
- The gift-wrapping service wants orders with gift options.

The first approach gave each team a subscription to everything. Each service received the full order firehose, deserialized every payload, checked a few fields, and threw away 80 to 95 percent of what it received. The European service was paying for cross-region bandwidth on American orders it never used. Then a schema change in the order body broke the gift-wrapping service's parser, even though gift orders had not changed, because it had to parse every message to find the few it wanted.

The alternative, creating a channel per interest (`orders-eu`, `orders-high-value`, `orders-marketplace`, `orders-gift`), pushed the problem onto the order service, which now had to know every consumer's interests and publish each order to several places. And fraud review's interest is a combination of two criteria, which does not map neatly onto one channel.

## Context and forces

- **Consumers want subsets.** Interests are often narrower than any channel you would reasonably create.
- **Interests overlap and change.** One order can matter to several teams, and teams add criteria without asking the producer.
- **Producers should stay ignorant.** The order service should publish facts about orders, not maintain a list of who wants what.
- **Waste is real.** Delivering messages only to discard them costs bandwidth, CPU, and, on metered services, money.
- **Channel sprawl has costs too.** Every extra channel needs naming, permissions, monitoring, and someone who remembers why it exists.
- **Selectors see only headers.** Brokers generally evaluate filters on properties, not on the body, so producers must promote the right fields.

## Solution

Have producers attach selection values to each message as properties, and have each consumer register a selector: a predicate over those properties. The messaging system evaluates the selector and delivers only matching messages to that consumer. Hohpe and Woolf identify three parts: the specifying producer, which sets the selection value; the selection value itself; and the selective consumer, which only receives messages that meet its criteria.

What happens to non-matching messages depends on the channel:

- **On a [Publish-Subscribe Channel](../publish-subscribe-channel/)**, each subscriber gets its own copy, and a copy that does not match is simply not delivered to that subscriber. This is the common and safe case.
- **On a [Point-to-Point Channel](../point-to-point-channel/)**, several selective consumers effectively become [Competing Consumers](../competing-consumers/) that only compete for matching messages. A message that matches no consumer stays on the queue indefinitely, or until [Message Expiration](../message-expiration/) removes it. Design selectors so that every valid selection value has a taker.

It helps to be precise about neighbors. A [Message Filter](../message-filter/) is a component in a pipeline that discards non-matching messages for everyone downstream. A [Content-Based Router](../content-based-router/) sends each message to one of several channels, centrally, and must know all destinations. A selective consumer keeps the channel shared and puts the selection with each consumer, so adding a new consumer with new criteria touches no existing component.

The participants are:

- **Specifying producer**: sets selection values as message properties.
- **Channel**: a topic or queue whose broker can evaluate selectors.
- **Selector**: an expression, often in a subset of [SQL](https://en.wikipedia.org/wiki/SQL), over message properties.
- **Selective consumer**: registers the selector and receives only matching messages.

## Structure

```mermaid
flowchart LR
    O[Order service] -->|"properties: region, totalCents, channel, gift"| T[[orders topic]]
    T -->|"region = 'EU'"| S1[(fulfillment-eu)]
    T -->|"totalCents >= 100000 OR channel = 'marketplace'"| S2[(fraud-review)]
    T -->|"gift = TRUE"| S3[(gift-wrapping)]
    S1 --> C1[EU fulfillment]
    S2 --> C2[Fraud review]
    S3 --> C3[Gift wrapping]
```

The order service publishes once, with a few properties copied from the order. Each subscription carries a filter rule evaluated by the broker. A message lands in every subscription whose rule it matches, and in none of the others. The consumers never see orders they did not ask for.

## Example

This example uses Azure Service Bus topics through the `@azure/service-bus` SDK. The producer promotes selection values to application properties; each team creates its subscription with a SQL filter; consumers then receive only matching orders.

```typescript
import { ServiceBusClient, ServiceBusAdministrationClient } from "@azure/service-bus";

interface Order {
  orderId: string;
  shipTo: { country: string; region: "EU" | "NA" | "APAC" };
  totalCents: number;
  salesChannel: "web" | "app" | "marketplace";
  giftOptions?: { wrap: boolean; message?: string };
}

const connectionString = process.env.SERVICEBUS_CONNECTION_STRING!;
const TOPIC = "orders";

// Specifying producer: copy the selection values into properties.
export async function publishOrder(client: ServiceBusClient, order: Order): Promise<void> {
  const sender = client.createSender(TOPIC);
  try {
    await sender.sendMessages({
      messageId: order.orderId,
      subject: "OrderPlaced",
      contentType: "application/json",
      body: order,
      applicationProperties: {
        region: order.shipTo.region,
        totalCents: order.totalCents,
        channel: order.salesChannel,
        gift: order.giftOptions?.wrap ?? false,
      },
    });
  } finally {
    await sender.close();
  }
}

// Each consumer owns its selector. Creating the subscription with the rule
// avoids a window where the default "accept everything" rule applies.
export async function ensureSelectiveSubscription(
  admin: ServiceBusAdministrationClient,
  subscription: string,
  sqlExpression: string,
): Promise<void> {
  if (await admin.subscriptionExists(TOPIC, subscription)) return;
  await admin.createSubscription(TOPIC, subscription, {
    maxDeliveryCount: 10,
    defaultRuleOptions: { name: "selector", filter: { sqlExpression } },
  });
}

// Usage: the fraud-review service.
const admin = new ServiceBusAdministrationClient(connectionString);
await ensureSelectiveSubscription(
  admin,
  "fraud-review",
  "totalCents >= 100000 OR channel = 'marketplace'",
);

const client = new ServiceBusClient(connectionString);
const receiver = client.createReceiver(TOPIC, "fraud-review");

receiver.subscribe(
  {
    async processMessage(message) {
      const order = message.body as Order;
      console.log(`review order ${order.orderId}: ${order.totalCents} via ${order.salesChannel}`);
      // Returning normally completes the message; throwing abandons it for redelivery.
    },
    async processError(args) {
      console.error("fraud-review receiver error", args.error);
    },
  },
  { maxConcurrentCalls: 8 },
);
```

The fraud-review service declares its interest in one line and never sees a 20-dollar web order. The European fulfillment service would call `ensureSelectiveSubscription(admin, "fulfillment-eu", "region = 'EU'")` and run its own receiver. The order service changes only when a new selection value is needed, not when a new consumer arrives.

Where the broker cannot filter, as with Apache Kafka, you can still apply the pattern on the client: read every record, check the selector against headers before parsing the body, and skip non-matching records while still committing their offsets. You keep the decoupling but pay the bandwidth.

## When to use

- Several consumers need different, possibly overlapping subsets of one stream, and the subsets are expressible over a few properties.
- Consumers' interests change more often than the producer does, and you want to add criteria without changing the producer or creating channels.
- Delivering unwanted messages is expensive: cross-region bandwidth, metered reads, or slow consumers.
- The broker supports server-side selectors (Jakarta Messaging selectors, Service Bus rules, Amazon SNS filter policies, Google Cloud Pub/Sub filters, RabbitMQ topic bindings).
- On a queue, you have a small, closed set of selection values and a consumer for each, for example a test environment reading only test messages.

## When to not use

- The subsets are stable, few, and correspond to distinct message types. A [Datatype Channel](../datatype-channel/) per type is clearer and easier to monitor.
- Selection depends on the message body, complex logic, or external data. Brokers filter on properties; use a [Content-Based Router](../content-based-router/) or filter in the consumer.
- On a point-to-point queue where some selection values might have no consumer. Those messages accumulate unseen; route them explicitly instead.
- The selection is a central business rule ("high-value orders go to fraud review") that should live in one auditable place rather than in a subscriber's configuration.
- You need every message eventually handled by exactly one of several specialized handlers in one process. A [Message Dispatcher](../message-dispatcher/) decides after receipt with full access to the body.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Consumers receive only what they want; less bandwidth and parsing | Producers must promote selection values into properties and keep them accurate |
| Adding a consumer with new criteria needs no producer or channel change | Selectors are configuration scattered across consumers, harder to audit |
| Fewer channels than one per interest | Broker-side filtering costs broker CPU; complex selectors slow throughput |
| Overlapping interests are natural on topics | On queues, unmatched messages can pile up silently |
| Consumers are insulated from body schema changes in messages they skip | Selector languages are vendor-specific and limited to properties |

The central tension is between decentralized selection and central visibility. Selective consumers let each team express its own interest, which scales organizationally and keeps producers simple. The price is that "who receives what" is no longer written down in one place, and a typo in a selector silently drops messages rather than raising an error. Keep selectors simple, version them with the consumer's code, and alert on subscriptions whose message counts look wrong.

## Implementation notes

- **Promote a small, stable set of properties.** Treat them as part of the message contract, documented alongside the schema. Avoid promoting fields that may be renamed.
- **Check for unmatched messages on queues.** If you use selectors on a point-to-point channel, add a catch-all consumer, an expiration time, or a periodic check for old messages.
- **Mind the default rule.** Some brokers create a subscription with an accept-everything filter; create the selector atomically or delete the default immediately.
- **Watch type coercion.** Selector languages compare types strictly or loosely depending on the broker. A number sent as a string may silently fail to match `totalCents >= 100000`.
- **Test selectors against real samples.** Keep a set of representative messages and assert which subscriptions each one reaches.
- **Prefer broker-side filtering where available.** Client-side selection gives the same decoupling but not the savings.

## Known uses

- Jakarta Messaging message selectors use a subset of SQL-92 conditional expressions over headers and properties.
- Azure Service Bus topic subscriptions use SQL filters and correlation filters.
- Amazon SNS subscription filter policies select which messages reach each subscribed queue or endpoint.
- Google Cloud Pub/Sub subscriptions can filter on message attributes.
- RabbitMQ topic and headers exchanges let each queue's bindings select which messages it receives.
- Apache ActiveMQ and Apache Camel implement JMS-style selectors.

## Related patterns

- [Message Filter](../message-filter/): discards non-matching messages in a pipeline; the selective consumer selects per consumer without removing messages for others.
- [Content-Based Router](../content-based-router/): central routing to separate channels, the opposite placement of the decision.
- [Datatype Channel](../datatype-channel/): separate channels per type; often the simpler alternative.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): the channel where selective consumers are safest.
- [Competing Consumers](../competing-consumers/): what selective consumers on a queue become.
- [Durable Subscriber](../durable-subscriber/): often combined, so a filtered subscription keeps messages while the consumer is offline.
- [Message Dispatcher](../message-dispatcher/): selects a handler after receipt, inside the consumer.
- [Message Expiration](../message-expiration/): cleans up messages no selector ever matches.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 10, "Messaging Endpoints".
- Gregor Hohpe and Bobby Woolf, "Selective Consumer", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSelector.html>
- Microsoft, "Topic filters and actions", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/topic-filters>
- Amazon Web Services, "Amazon SNS message filtering", Amazon SNS Developer Guide. <https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Google Cloud, "Filter messages from a subscription", Pub/Sub documentation. <https://cloud.google.com/pubsub/docs/subscription-message-filter>
- RabbitMQ, "Topics" tutorial (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-five-javascript>
- Apache ActiveMQ Classic documentation, "Selectors". <https://activemq.apache.org/components/classic/documentation/selectors>
- Apache Camel documentation, "Selective Consumer". <https://camel.apache.org/components/latest/eips/selective-consumer.html>
- Jakarta EE, "Jakarta Messaging" specification. <https://jakarta.ee/specifications/messaging/>
- Wikipedia, "Publish-subscribe pattern". <https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
