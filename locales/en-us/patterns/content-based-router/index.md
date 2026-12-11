---
title: Content-Based Router
slug: content-based-router
category: enterprise-integration
kind: pattern
summary: Inspect each message and send it to exactly one of several output channels based on what the message contains.
aliases:
  - Content Router
  - Choice
tags:
  - messaging
  - integration
  - routing
related:
  - message-router
  - message-filter
  - dynamic-router
  - recipient-list
  - routing-slip
  - selective-consumer
  - invalid-message-channel
  - rules-engine
---

# Content-Based Router

## Summary

A Content-Based Router reads each incoming message, evaluates its contents (body fields, headers, or both), and forwards the message to one of several output channels. Senders publish to a single channel and do not need to know which system handles which case. The routing decision lives in one place that you can read, test, and change.

## Also known as

Content Router; "choice" in several integration frameworks; [content-based routing](https://en.wikipedia.org/wiki/Content-based_routing) in general networking and middleware terms.

## Intent

Decouple senders from the set of receivers by moving the decision "who handles this message?" out of the sender and into a dedicated component that decides from the message's content.

## Problem

An online retailer takes orders through one checkout service, but fulfills them through three very different systems. Physical goods shipped domestically go to the main warehouse management system. International shipments go to a third-party logistics partner that handles customs. Gift cards and software licenses go to a digital fulfillment service that never touches a box.

The first version of checkout simply called all three systems with `if` statements: check the cart, then call the right API. Then hazardous materials (lithium batteries) needed a separate carrier. Then a marketplace program added a fourth system for orders fulfilled by third-party sellers. Each change meant editing and redeploying checkout, a service whose real job is taking payment and confirming orders. The checkout team became the bottleneck for every fulfillment decision, and the logic for "where does this order go" was scattered across `if` statements in three places.

You want checkout to publish "an order was placed" once, and you want something else to decide where it goes.

## Context and forces

- **Senders should not know the receiver topology.** Every receiver a sender knows about is a coupling point that changes with the business.
- **Each message must be handled exactly once.** For orders, sending a copy to two fulfillment systems ships two parcels.
- **Routing rules change.** New products, regions, and partners arrive regularly, and you want those changes in one small place.
- **The decision depends on data in the message.** Country, product type, customer tier, or amount drive the choice, rather than the message type alone.
- **Unknown cases must not vanish.** A message that matches no rule is a bug or a new business case, never something to drop silently.
- **Routing should be cheap.** The router sits in the path of every message, so it must be fast and must not need slow lookups for every decision.

## Solution

Insert a router between the sender's channel and the receivers' channels. For each message, the router evaluates an ordered list of conditions ([predicates](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic)) over the message) and forwards the message to the channel of the first condition that matches. If nothing matches, it sends the message to a default channel or an [Invalid Message Channel](../invalid-message-channel/).

The participants are:

- **Input channel**: where senders publish, unaware of the downstream split.
- **Router**: holds the rules, evaluates them, and forwards. It does not change the message and does not hold state between messages.
- **Rules**: ordered predicates, each paired with a destination. Rules are code, configuration, or entries in a table.
- **Output channels**: one per destination, each consumed by the system that owns that case.
- **Default or invalid channel**: catches messages that no rule claims.

A Content-Based Router is a specific kind of [Message Router](../message-router/). Its siblings differ in a single dimension each:

- A [Message Filter](../message-filter/) has one output and either forwards or drops.
- A [Recipient List](../recipient-list/) sends a message to several destinations at once.
- A [Dynamic Router](../dynamic-router/) has rules that receivers change at runtime through a control channel.
- A [Selective Consumer](../selective-consumer/) moves the decision to the receivers, each of which picks the messages it wants from a shared channel.

## Structure

```mermaid
flowchart LR
    C[Checkout] --> IN[(orders.placed)]
    IN --> R{Content-Based Router}
    R -->|all items digital| D[(fulfillment.digital)]
    R -->|contains hazmat| H[(fulfillment.hazmat)]
    R -->|destination not US| I[(fulfillment.international)]
    R -->|domestic, physical| W[(fulfillment.warehouse)]
    R -->|no rule matched| X[(orders.unroutable)]
```

Checkout publishes every order to one channel. The router tests the rules in order and forwards each order to exactly one output. Rule order matters: an international order containing batteries must go to the hazardous materials carrier, so that rule comes before the international one. Anything unexpected lands on a channel that someone monitors.

## Example

This router uses an ordered rule table. Each rule has a name for logs and metrics, a predicate, and a destination. The router is stateless and knows nothing about specific fulfillment systems beyond their channel names.

```typescript
interface OrderLine {
  sku: string;
  quantity: number;
  kind: "physical" | "digital";
  hazardClass?: string; // for example "UN3481" for lithium-ion batteries
}

interface OrderPlaced {
  orderId: string;
  shipTo?: { country: string; postalCode: string };
  lines: OrderLine[];
  sellerId?: string; // set for marketplace orders
}

interface Message<T> {
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  readonly name: string;
  send(message: Message<T>): Promise<void>;
}

export interface Route<T> {
  name: string;
  matches: (message: Message<T>) => boolean;
  to: Channel<T>;
}

export class ContentBasedRouter<T> {
  constructor(
    private readonly routes: readonly Route<T>[],
    private readonly unroutable: Channel<T>,
    private readonly onRouted?: (routeName: string, message: Message<T>) => void,
  ) {}

  async route(message: Message<T>): Promise<string> {
    const route = this.routes.find((r) => r.matches(message));
    if (!route) {
      await this.unroutable.send({
        ...message,
        headers: { ...message.headers, "x-routing-failure": "no matching route" },
      });
      this.onRouted?.("unroutable", message);
      return "unroutable";
    }
    await route.to.send(message);
    this.onRouted?.(route.name, message);
    return route.name;
  }
}
```

The rules read like the business conversation that produced them. Each predicate is a small pure function, which makes the table easy to unit test without a broker.

```typescript
const isDigitalOnly = (o: OrderPlaced) => o.lines.every((l) => l.kind === "digital");
const hasHazmat = (o: OrderPlaced) => o.lines.some((l) => l.hazardClass !== undefined);
const isInternational = (o: OrderPlaced) => o.shipTo !== undefined && o.shipTo.country !== "US";
const isMarketplace = (o: OrderPlaced) => o.sellerId !== undefined;

const fulfillmentRouter = new ContentBasedRouter<OrderPlaced>(
  [
    { name: "digital", matches: (m) => isDigitalOnly(m.body), to: channel("fulfillment.digital") },
    { name: "marketplace", matches: (m) => isMarketplace(m.body), to: channel("fulfillment.marketplace") },
    { name: "hazmat", matches: (m) => hasHazmat(m.body), to: channel("fulfillment.hazmat") },
    { name: "international", matches: (m) => isInternational(m.body), to: channel("fulfillment.international") },
    { name: "warehouse", matches: (m) => m.body.shipTo !== undefined, to: channel("fulfillment.warehouse") },
  ],
  channel("orders.unroutable"),
  (routeName) => metrics.increment("orders.routed", { route: routeName }),
);

subscribe<OrderPlaced>("orders.placed", (message) => fulfillmentRouter.route(message).then(() => undefined));

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };
```

A table like this makes reviews easy: adding a region is one entry, reordering is visible in a diff, and a test can assert "this sample order goes to hazmat" for every rule. Note also what the router does not do: it does not split an order with mixed digital and physical lines. If that becomes a requirement, put a [Splitter](../splitter/) in front of the router and route each part separately.

## When to use

- One logical stream of messages must be handled by different systems depending on its content.
- Senders should stay unaware of how many receivers exist and how responsibility is divided among them.
- Each message must go to exactly one destination.
- The routing rules are stable enough to live in code or configuration that you deploy, and you want them visible in one place.
- You are integrating legacy or third-party systems that cannot filter for themselves.

## When to not use

- The message type alone decides the destination. Separate channels per type ([Datatype Channel](../datatype-channel/)) are simpler than a router.
- Several receivers need the same message. Use a [Recipient List](../recipient-list/) or a publish-subscribe channel instead.
- Receivers want to opt in to messages independently and the broker supports subscription filters. A [Selective Consumer](../selective-consumer/) or broker-side filtering avoids a central component.
- Receivers come and go at runtime and must announce what they handle. A [Dynamic Router](../dynamic-router/) fits better than redeploying the rule table.
- The routing logic needs data that is not in the message, such as a customer's credit status. Enrich the message first ([Content Enricher](../content-enricher/)) instead of making the router call other services.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Senders are decoupled from the receiver topology | The router must know every destination and its rules |
| Routing logic lives in one testable place | Adding a receiver means changing the router |
| Each message goes to exactly one handler | Router becomes a shared component that every team touches |
| Rules can be ordered to express priority | Overlapping rules depend on order, which is easy to get wrong |
| Unroutable messages surface on a dedicated channel | Adds a hop of latency and another thing to deploy and monitor |

The central tension is between central knowledge and distributed ownership. A Content-Based Router is efficient and easy to reason about because it knows everything about who handles what. That same knowledge makes it a coordination point: every new receiver needs a router change. For a handful of stable destinations, that is a good deal. When destinations multiply or change weekly, push the decision outward, either to receivers (Selective Consumer) or to a router whose rules receivers maintain themselves (Dynamic Router).

## Implementation notes

- **Always have a default.** An explicit unroutable channel turns gaps in the rules into visible work items.
- **Make order explicit.** Use first-match semantics and keep rules in an ordered list. If rules must be mutually exclusive instead, test that no sample message matches two.
- **Keep predicates pure and fast.** No network calls, no database lookups. If a decision needs external data, enrich the message earlier in the pipeline.
- **Route on headers when you can.** Header-based routing avoids deserializing the body and works even when the body is encrypted or in an unknown format. A [Format Indicator](../format-indicator/) is a common routing key.
- **Do not transform in the router.** A router that also reshapes messages is two components in one. Put a [Message Translator](../message-translator/) on the outgoing channel instead.
- **Emit a metric per route.** Route counts are a cheap business dashboard and an early warning when a rule stops matching.
- **Consider a [Rules Engine](../rules-engine/) only for complex, frequently changing rules** owned by non-developers. For most teams, a code table with tests is easier to change safely.

## Known uses

- Apache Camel implements the pattern with its Choice EIP (`choice().when(...).otherwise(...)`).
- Spring Integration provides payload-type, header-value, and expression-based routers.
- RabbitMQ's direct, topic, and headers exchanges route messages to queues based on routing keys or header values.
- Amazon EventBridge rules match events against JSON event patterns and send matching events to targets.
- Azure Logic Apps and similar integration platforms offer condition and switch actions that route messages by content.

## Related patterns

- [Message Router](../message-router/): the general pattern; a Content-Based Router chooses based on the message's content.
- [Message Filter](../message-filter/): a router with one output that either forwards or discards.
- [Dynamic Router](../dynamic-router/): a content-based router whose rules receivers update at runtime.
- [Recipient List](../recipient-list/): sends one message to many destinations rather than one.
- [Selective Consumer](../selective-consumer/): moves the routing decision to each receiver.
- [Routing Slip](../routing-slip/): attaches a sequence of destinations to the message instead of deciding one hop at a time.
- [Invalid Message Channel](../invalid-message-channel/): where messages that match no rule should go.
- [Rules Engine](../rules-engine/): an option when routing rules outgrow code.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Defines the Content-Based Router as a core routing pattern.
- Gregor Hohpe, "Content-Based Router", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Gregor Hohpe, "Message Router", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageRouter.html>
- Apache Camel documentation, "Choice". <https://camel.apache.org/components/latest/eips/choice-eip.html>
- Spring Integration reference, "Routers". <https://docs.spring.io/spring-integration/reference/router.html>
- RabbitMQ documentation, "Exchanges". <https://www.rabbitmq.com/docs/exchanges>
- Amazon Web Services, "Amazon EventBridge event patterns", Amazon EventBridge User Guide. <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html>
- Claus Ibsen and Jonathan Anstey, *Camel in Action*, 2nd edition, Manning, 2018.
- Wikipedia, "Content-based routing". <https://en.wikipedia.org/wiki/Content-based_routing>
