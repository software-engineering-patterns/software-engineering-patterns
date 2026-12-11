---
title: Message Router
slug: message-router
category: enterprise-integration
kind: pattern
summary: A filter that reads each incoming message and forwards it, unchanged, to exactly one of several output channels chosen by a set of conditions.
aliases:
  - Router
tags:
  - messaging
  - routing
  - integration
  - eip
related:
  - content-based-router
  - message-filter
  - recipient-list
  - dynamic-router
  - routing-slip
  - pipes-and-filters
  - message-channel
  - invalid-message-channel
---

# Message Router

## Summary

A message router consumes messages from one channel and republishes each one, unmodified, to one of several output channels based on a set of conditions. Senders publish to a single, stable address, and the decision about where a message goes next lives in one small component instead of being smeared across every sender. Message Router is the general pattern; [Content-Based Router](../content-based-router/), [Message Filter](../message-filter/), [Recipient List](../recipient-list/), and [Dynamic Router](../dynamic-router/) are its specialized forms.

## Also known as

Router. Many integration frameworks use the bare word "router" for the component, and Apache Camel and Spring Integration both expose routers as first-class building blocks.

## Intent

Decouple individual processing steps so that messages can be passed to different filters depending on a set of conditions, without the sender knowing which receiver will handle the message and without the receivers knowing about each other.

## Problem

Picture an online store that sells to customers in North America and Europe. Orders arrive on one channel, `orders.accepted`, from the web storefront, the mobile app, and a marketplace integration. Fulfillment is split: a US warehouse ships North American orders, an EU warehouse ships European ones, and a drop-ship partner handles oversized furniture no matter where it goes.

The first version put the routing logic in each sender. The storefront checked the country and published to `fulfillment.us` or `fulfillment.eu`. The mobile backend did the same with a slightly different country list. The marketplace integration forgot about drop-ship furniture entirely. When the business opened a UK warehouse after the EU split, three teams had to change and redeploy their code, and for a week UK orders went to two different places depending on which app the customer used.

The alternative, sending every order to every warehouse and letting each one discard what it does not want, wastes bandwidth, gives every warehouse access to orders it has no business reading, and turns "who handles this order?" into a question nobody can answer by reading one piece of code.

What you want is a single place that knows the routing rules, sits between the senders and the possible receivers, and forwards each message to the right channel.

## Context and forces

- **Senders should not know the topology.** If a sender decides the destination, every topology change becomes a change to every sender.
- **Receivers should not filter each other's traffic.** Broadcasting and discarding wastes resources and leaks data to components that should not see it.
- **Routing rules change more often than business logic.** New warehouses, new partners, and failover arrangements appear on their own schedule.
- **The decision must be cheap and deterministic.** A router sits on the hot path for every message, so it cannot afford slow lookups or ambiguous outcomes.
- **Messages should arrive unchanged.** Mixing routing with transformation makes both harder to reason about and test.
- **Unroutable messages must go somewhere visible.** A message that matches no rule and silently disappears is a lost order.

## Solution

Insert a router between the input channel and the candidate output channels. The router is a special kind of filter in a [Pipes and Filters](../pipes-and-filters/) chain: it consumes a message, evaluates its rules (a small, application-level form of [routing](https://en.wikipedia.org/wiki/Routing)), and publishes the same message to exactly one output channel. Unlike other filters, it does not change the message content.

The participants are:

- **Input channel**: the single [Message Channel](../message-channel/) that senders publish to.
- **Router**: holds an ordered set of rules and the mapping from each rule to an output channel. It evaluates the rules for each message and forwards it.
- **Output channels**: one per possible destination. Receivers subscribe only to their own.
- **Default or unroutable channel**: where messages go when no rule matches, so that a human or an automated process can deal with them. For messages that are malformed rather than merely unexpected, use an [Invalid Message Channel](../invalid-message-channel/).

Routing conditions fall into two families. Content-based conditions inspect the message (a header, a field in the body, its type). Context-based conditions inspect the environment: whether a destination is in maintenance, how loaded each output is, or which deployment slot is live. The first family is common enough that it has its own pattern, [Content-Based Router](../content-based-router/). This page treats the router as the general mechanism, including both families.

A message router is stateless by default: each message is routed independently. A stateful router remembers previous messages, for example to drop duplicates or to route a series of related messages to the same destination. Stateful routing is powerful and harder to scale, so reach for it only when you need it.

## Structure

```mermaid
flowchart LR
    S1[Storefront] --> IN[(orders.accepted)]
    S2[Mobile backend] --> IN
    S3[Marketplace adapter] --> IN
    IN --> R{Message Router}
    R -->|furniture| DS[(fulfillment.dropship)]
    R -->|US, CA, MX| US[(fulfillment.us)]
    R -->|EU countries| EU[(fulfillment.eu)]
    R -->|no rule matched| UN[(orders.unroutable)]
    DS --> W1[Drop-ship partner]
    US --> W2[US warehouse]
    EU --> W3[EU warehouse]
```

All senders publish to `orders.accepted` and know nothing else. The router evaluates its rules in order, so the furniture rule wins over the country rules. Each warehouse subscribes to its own channel. Anything that matches no rule lands on `orders.unroutable`, where an alert fires and a person looks at it. Adding a UK warehouse means adding one rule and one channel; no sender changes.

## Example

The application-side code below shows a router built against a minimal channel abstraction. In production the channels would be queues or topics on a [message broker](https://en.wikipedia.org/wiki/Message_broker); the router logic is the same.

```typescript
export interface Message<T> {
  id: string;
  headers: Readonly<Record<string, string>>;
  body: T;
}

export interface OutputChannel<T> {
  readonly name: string;
  send(message: Message<T>): Promise<void>;
}

export interface InputChannel<T> {
  readonly name: string;
  consume(handler: (message: Message<T>) => Promise<void>): () => Promise<void>;
}

export interface RouteRule<T> {
  name: string;
  matches(message: Message<T>): boolean;
  to: OutputChannel<T>;
}

export interface RouterMetrics {
  routed(rule: string, channel: string): void;
}

export class MessageRouter<T> {
  constructor(
    private readonly rules: readonly RouteRule<T>[],
    private readonly unroutable: OutputChannel<T>,
    private readonly metrics: RouterMetrics,
  ) {}

  /** Forwards the message, unchanged, to the first matching channel. */
  async route(message: Message<T>): Promise<string> {
    const rule = this.rules.find((r) => r.matches(message));
    const target = rule?.to ?? this.unroutable;
    await target.send(message);
    this.metrics.routed(rule?.name ?? "unroutable", target.name);
    return target.name;
  }

  start(input: InputChannel<T>): () => Promise<void> {
    return input.consume(async (message) => {
      await this.route(message);
    });
  }
}
```

The rules for the order domain combine content-based conditions (country, product category) with a context-based one (failover when the EU warehouse is in maintenance):

```typescript
interface AcceptedOrder {
  orderId: string;
  shipTo: { country: string; postalCode: string };
  lines: { sku: string; category: "furniture" | "electronics" | "apparel"; quantity: number }[];
}

const NORTH_AMERICA = new Set(["US", "CA", "MX"]);
const EUROPE = new Set(["DE", "FR", "NL", "BE", "IT", "ES", "AT", "IE", "PL", "SE"]);

interface WarehouseStatus {
  isAcceptingOrders(warehouse: "us" | "eu"): boolean;
}

function orderRules(
  channels: Record<"dropship" | "us" | "eu", OutputChannel<AcceptedOrder>>,
  status: WarehouseStatus,
): RouteRule<AcceptedOrder>[] {
  return [
    {
      name: "oversized-to-dropship",
      matches: (m) => m.body.lines.some((l) => l.category === "furniture"),
      to: channels.dropship,
    },
    {
      name: "north-america",
      matches: (m) => NORTH_AMERICA.has(m.body.shipTo.country),
      to: channels.us,
    },
    {
      name: "europe",
      matches: (m) => EUROPE.has(m.body.shipTo.country) && status.isAcceptingOrders("eu"),
      to: channels.eu,
    },
    {
      // Context-based failover: EU orders ship from the US while the EU site is down.
      name: "europe-failover",
      matches: (m) => EUROPE.has(m.body.shipTo.country) && !status.isAcceptingOrders("eu"),
      to: channels.us,
    },
  ];
}
```

Wiring it up is a few lines at startup. The broker client in `connect` is whatever your platform provides:

```typescript
declare function connect<T>(name: string): InputChannel<T> & OutputChannel<T>;
declare const warehouseStatus: WarehouseStatus;

const router = new MessageRouter<AcceptedOrder>(
  orderRules(
    {
      dropship: connect("fulfillment.dropship"),
      us: connect("fulfillment.us"),
      eu: connect("fulfillment.eu"),
    },
    warehouseStatus,
  ),
  connect("orders.unroutable"),
  { routed: (rule, channel) => console.info("routed", { rule, channel }) },
);

const stop = router.start(connect<AcceptedOrder>("orders.accepted"));
process.on("SIGTERM", () => void stop());
```

Because the rules are plain data and `route` returns the chosen channel name, the routing table is easy to unit test with in-memory channels. A table-driven test with one row per country and category is the best documentation of your topology you will ever have.

## When to use

- Several senders publish messages that must reach one of several receivers, and the choice depends on the message or the environment.
- The routing rules change independently of the senders, for example when warehouses, partners, or regions are added.
- You want to keep receivers from seeing messages that are not theirs, for data protection or cost.
- You need failover or maintenance routing that operators can switch without redeploying senders.
- You are building a [Pipes and Filters](../pipes-and-filters/) flow and want branching between filters.

## When to not use

- Every interested receiver should get a copy. That is a [Publish-Subscribe Channel](../publish-subscribe-channel/), or a [Recipient List](../recipient-list/) when the router must choose several destinations.
- Messages of different types already arrive on one channel only because nobody separated them. Fix the channel design with a [Datatype Channel](../datatype-channel/) instead of routing by type forever.
- The receiver can cheaply ignore messages it does not want and there is no confidentiality concern. A [Selective Consumer](../selective-consumer/) or broker-side subscription filter is simpler.
- The path is a multi-step workflow decided per message. A [Routing Slip](../routing-slip/) or [Process Manager](../process-manager/) fits better than chains of routers.
- There is only one destination and no prospect of another. A router with one rule is just latency.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Senders publish to one stable channel and never change when topology changes | Adds a hop, a deployable component, and some latency to every message |
| Routing rules live in one place, readable and testable | The router must know every destination, so it becomes a point of coupling and change |
| Receivers see only the messages meant for them | A buggy rule misroutes traffic for every sender at once |
| Supports context-based routing such as failover and maintenance | Stateful routing is harder to scale and recover |
| Easy to observe: every routing decision can be logged and counted | Overused, a chain of routers makes the flow hard to trace |

The central tension is between centralization and coupling. Putting all the rules in one router makes the topology visible and keeps senders ignorant, which is the point. It also means the router knows about every destination and must change whenever a destination appears or disappears. When that becomes painful (for example, when many teams add receivers independently), let receivers declare what they want, through a [Dynamic Router](../dynamic-router/) or broker subscription filters, instead of editing a central rule list.

## Implementation notes

- **Make rule order explicit.** Use an ordered list and "first match wins" semantics. Overlapping conditions in an unordered map are a source of nondeterministic bugs.
- **Always have a default.** Route unmatched messages to a visible channel and alert on it. Never drop them silently.
- **Keep the router dumb about content.** Read headers or a few well-known fields. If you need to transform the message to decide, the router is doing too much; put a [Message Translator](../message-translator/) before it.
- **Prefer headers for routing keys.** Putting the routing key in a header lets the router avoid parsing large bodies and lets the broker do the routing natively.
- **Use the broker when it can do the job.** RabbitMQ exchanges, Amazon SNS subscription filter policies, and Azure Service Bus topic filters all route inside the broker. An application-level router earns its keep when rules need data the broker cannot see.
- **Preserve delivery guarantees.** Acknowledge the input message only after the send to the output channel succeeds; otherwise a crash between the two loses the message.
- **Test the table, not the plumbing.** Unit test rules with in-memory channels and keep one integration test against the real broker.

## Known uses

- Apache Camel provides content-based routing through its `choice` construct, along with dynamic routers, recipient lists, and routing slips, all named after the book's patterns.
- Spring Integration offers payload-type, header-value, expression-based, and recipient-list routers.
- RabbitMQ direct, topic, and headers exchanges route messages to queues by routing key or header values inside the broker.
- Amazon SNS subscription filter policies and Azure Service Bus topic subscription rules let the broker deliver only matching messages to each subscriber.

## Related patterns

- [Content-Based Router](../content-based-router/): the most common specialization, routing on message content only.
- [Message Filter](../message-filter/): a router with one output channel that either forwards or discards.
- [Recipient List](../recipient-list/): routes one message to several channels instead of one.
- [Dynamic Router](../dynamic-router/): a router whose rules are configured at run time by the receivers themselves.
- [Routing Slip](../routing-slip/): attaches the whole route to the message instead of deciding hop by hop.
- [Pipes and Filters](../pipes-and-filters/): the architecture in which a router is a branching filter.
- [Message Channel](../message-channel/): the input and outputs the router connects.
- [Invalid Message Channel](../invalid-message-channel/): where malformed messages go, as distinct from merely unroutable ones.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 3 introduces Message Router; chapter 7, "Message Routing", covers its variants.
- Gregor Hohpe and Bobby Woolf, "Message Router", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageRouter.html>
- Apache Camel documentation, "Enterprise Integration Patterns". <https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Spring Integration reference documentation, "Routers". <https://docs.spring.io/spring-integration/reference/router.html>
- RabbitMQ documentation, "AMQP 0-9-1 Model Explained" (exchanges and routing). <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Amazon Web Services, "Amazon SNS message filtering". <https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Microsoft, "Service Bus queues, topics, and subscriptions", Azure documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Wikipedia, "Content-based routing". <https://en.wikipedia.org/wiki/Content-based_routing>
- Wikipedia, "Enterprise Integration Patterns". <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
