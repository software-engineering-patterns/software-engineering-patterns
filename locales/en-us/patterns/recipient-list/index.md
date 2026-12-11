---
title: Recipient List
slug: recipient-list
category: enterprise-integration
kind: pattern
summary: Compute the set of interested recipients for each message, then send a copy of the message to every one of them.
aliases:
  - Recipient List Router
  - Multicast Router
tags:
  - messaging
  - routing
  - integration
  - fan-out
related:
  - content-based-router
  - publish-subscribe-channel
  - dynamic-router
  - scatter-gather
  - message-router
  - idempotent-receiver
  - routing-slip
  - splitter
---

# Recipient List

## Summary

A Recipient List is a router that inspects each incoming message, works out which recipients should get it, and sends a copy to each of them. The list can differ from message to message, and the sender of the original message does not need to know who the recipients are. It is the deliberate, sender-side counterpart of a publish-subscribe channel: the router decides who gets the message, rather than every subscriber deciding for itself.

## Also known as

Recipient List Router (Spring Integration), Multicast Router. A static recipient list, where every message goes to the same fixed set of destinations, is often just called a multicast.

## Intent

Deliver a single message to a variable, computed set of destinations, keeping the logic that decides "who needs this" in one place instead of spreading it across the sender and the receivers.

## Problem

Suppose you run a retail catalog service. When a product's price or stock changes, the change has to reach every sales channel where that product is listed: your own web shop, two third-party marketplaces, the point-of-sale system in physical stores, and a business-to-business portal. Not every product is listed everywhere. A clearance item might be sold only in stores; a bulk pack only on the B2B portal; a new gadget everywhere except one marketplace that bans the category.

You have three obvious options, and each hurts:

- **The catalog calls each sales channel itself.** Now the catalog service knows about five integrations, their queues, and their listing rules. Every new marketplace means a change to the catalog.
- **Broadcast every change to everyone through a [Publish-Subscribe Channel](../publish-subscribe-channel/).** Each sales channel adapter must then filter out updates for products it does not list, which means every adapter needs a copy of the listing data. Marketplaces that charge per API call, or that rate-limit you, are fed traffic you then throw away.
- **Use a [Content-Based Router](../content-based-router/).** A content-based router picks exactly one destination per message. A price change for a product listed in four places needs four destinations.

What you need is a component that looks up, per message, the set of destinations that care, and fans the message out to exactly that set.

## Context and forces

- **The sender should stay ignorant of receivers.** The catalog service owns products, not marketplace integrations. Coupling it to every consumer makes it change for the wrong reasons.
- **The set of recipients varies per message.** It depends on message content (which product), on reference data (listings), and sometimes on time or configuration.
- **Receivers should not filter what they never wanted.** Wasted deliveries cost bandwidth, money (per-call pricing), and attention when debugging.
- **Delivery to several destinations is not atomic.** Sending to five channels can succeed for three and fail for two. You need a story for partial failure.
- **Routing logic must be visible.** When a marketplace complains it never got a price change, someone has to answer "who was this sent to, and why?"

## Solution

Put a router between the sender and the receivers. For each incoming message, the router:

1. **Computes the recipient list.** It evaluates rules against the message content, consults reference data, or both, producing a set of destination channels.
2. **Sends a copy to each recipient.** Every recipient channel receives the same message, possibly with a header that records who it was addressed to.
3. **Accounts for the outcome.** It records which recipients have received the message, so that a retry after a crash or partial failure does not resend to the ones that already have it.

The participants are:

- **Sender**: publishes one message to the recipient list's input channel and knows nothing about the final destinations.
- **Recipient List (router)**: holds or looks up the rules, computes the destinations, and dispatches copies.
- **Recipient channels**: one per destination, typically point-to-point queues owned by each receiver.
- **Receivers**: consume from their own channel. They should be [idempotent](https://en.wikipedia.org/wiki/Idempotence), because at-least-once delivery means a copy may arrive twice.
- **Rule source** (optional): a configuration file, database table, or control channel that tells the router who wants what.

Hohpe and Woolf distinguish the Recipient List from its neighbors by who decides. In a [Publish-Subscribe Channel](../publish-subscribe-channel/), the channel delivers to every subscriber and each subscriber decides what to keep. In a Recipient List, the router decides, and receivers only see messages meant for them. When receivers register their own interest at run time over a control channel, you have a [Dynamic Router](../dynamic-router/) feeding a recipient list.

## Structure

```mermaid
flowchart LR
    S[Catalog service] --> IN[(product-updates)]
    IN --> RL{Recipient List}
    DIR[(Listing directory)] -. lookup .-> RL
    RL --> Q1[(webshop)]
    RL --> Q2[(marketplace-a)]
    RL --> Q3[(pos)]
    RL -. not listed .-> Q4[(marketplace-b)]
    Q1 --> W[Web shop adapter]
    Q2 --> M[Marketplace A adapter]
    Q3 --> P[POS adapter]
```

The catalog service publishes a product update to a single input channel. The Recipient List reads it, looks up where the product is listed, and puts a copy on each matching destination queue. Here the product is not listed on marketplace B, so that adapter never sees the update. Each adapter consumes from its own queue at its own pace, so a slow marketplace does not hold back the web shop.

## Example

The router below takes a resolver function, a map of named channels, and a delivery log. The delivery log is what makes partial failure survivable: if two out of five sends fail, the message is redelivered to the router, which skips the three recipients that already have it.

```typescript
export interface Message<T> {
  id: string;
  type: string;
  body: T;
  headers: Readonly<Record<string, string>>;
}

export interface Channel {
  readonly name: string;
  send(message: Message<unknown>): Promise<void>;
}

export interface DeliveryLog {
  delivered(messageId: string): Promise<ReadonlySet<string>>;
  markDelivered(messageId: string, recipient: string): Promise<void>;
}

export type RecipientResolver<T> = (message: Message<T>) => Promise<readonly string[]>;

export interface RoutingReport {
  messageId: string;
  delivered: string[];
  skipped: string[];
  failed: { recipient: string; reason: string }[];
  unknown: string[];
}

export class RecipientDeliveryError extends Error {
  constructor(public readonly report: RoutingReport) {
    super(`${report.failed.length} recipient(s) failed for message ${report.messageId}`);
    this.name = "RecipientDeliveryError";
  }
}

export class RecipientList<T> {
  constructor(
    private readonly resolve: RecipientResolver<T>,
    private readonly channels: ReadonlyMap<string, Channel>,
    private readonly log: DeliveryLog,
  ) {}

  async route(message: Message<T>): Promise<RoutingReport> {
    const recipients = [...new Set(await this.resolve(message))];
    const already = await this.log.delivered(message.id);

    const report: RoutingReport = { messageId: message.id, delivered: [], skipped: [], failed: [], unknown: [] };
    const targets: Channel[] = [];
    for (const name of recipients) {
      const channel = this.channels.get(name);
      if (!channel) report.unknown.push(name);
      else if (already.has(name)) report.skipped.push(name);
      else targets.push(channel);
    }

    const outcomes = await Promise.allSettled(
      targets.map(async (channel) => {
        await channel.send({ ...message, headers: { ...message.headers, "x-recipient": channel.name } });
        await this.log.markDelivered(message.id, channel.name);
      }),
    );

    outcomes.forEach((outcome, i) => {
      const name = targets[i].name;
      if (outcome.status === "fulfilled") report.delivered.push(name);
      else report.failed.push({ recipient: name, reason: String(outcome.reason) });
    });

    if (report.failed.length > 0) throw new RecipientDeliveryError(report);
    return report;
  }
}
```

Now the catalog-specific wiring. The resolver combines reference data (where the product is listed) with a business rule (discontinued products also go to the clearance team), and an audit channel always receives a copy.

```typescript
interface ProductUpdated {
  sku: string;
  priceCents: number;
  currency: string;
  stockLevel: number;
  discontinued: boolean;
}

type SalesChannel = "webshop" | "marketplace-a" | "marketplace-b" | "pos" | "b2b-portal";

interface ListingDirectory {
  channelsListing(sku: string): Promise<SalesChannel[]>;
}

declare const listings: ListingDirectory;
declare const deliveryLog: DeliveryLog;
declare function publishToQueue(queue: string, payload: string, messageId: string): Promise<void>;

const queueChannel = (name: string): Channel => ({
  name,
  send: (message) => publishToQueue(name, JSON.stringify(message), message.id),
});

const channels = new Map(
  ["webshop", "marketplace-a", "marketplace-b", "pos", "b2b-portal", "clearance", "pricing-audit"].map(
    (name) => [name, queueChannel(name)] as const,
  ),
);

const resolveProductRecipients: RecipientResolver<ProductUpdated> = async ({ body }) => {
  const recipients: string[] = await listings.channelsListing(body.sku);
  if (body.discontinued) recipients.push("clearance");
  recipients.push("pricing-audit");
  return recipients;
};

const productRouter = new RecipientList(resolveProductRecipients, channels, deliveryLog);

export async function onProductUpdated(message: Message<ProductUpdated>): Promise<void> {
  try {
    const report = await productRouter.route(message);
    if (report.unknown.length > 0) {
      console.warn(`no channel configured for ${report.unknown.join(", ")}`, { messageId: message.id });
    }
  } catch (error) {
    if (error instanceof RecipientDeliveryError) {
      console.error("partial delivery, will be redelivered", error.report);
    }
    throw error; // let the broker redeliver; the delivery log prevents duplicates to recipients already served
  }
}
```

A few choices worth calling out. Duplicates in the computed list are removed with a `Set`, because rules often overlap. Unknown recipients are reported, not thrown, because a typo in the listing table should not block delivery to everyone else; you may prefer to route such messages to a [Dead Letter Channel](../dead-letter-channel/) instead. And the router throws when any send fails, handing the retry to the messaging infrastructure rather than inventing its own retry loop.

## When to use

- Each message must reach several destinations, and which ones depends on the message content or on reference data.
- The sender should not know about the receivers, and the receivers should not have to discard messages that were never meant for them.
- Delivery to an uninterested receiver has a real cost: per-call fees, rate limits, bandwidth, or confidentiality (a supplier must not see another supplier's orders).
- You want one place to answer "who received this message and why", for auditing or support.
- You are building the "scatter" half of a [Scatter-Gather](../scatter-gather/) where the set of quote providers or responders is known and chosen up front.

## When to not use

- Every message goes to exactly one destination. That is a [Content-Based Router](../content-based-router/).
- Every interested party should receive every message of a type and is happy to filter for itself. A [Publish-Subscribe Channel](../publish-subscribe-channel/) is simpler and does not centralize knowledge of receivers.
- The message must visit destinations in a sequence, each step handing on to the next. That is a [Routing Slip](../routing-slip/) or a [Process Manager](../process-manager/).
- The routing rules change constantly and are owned by the receivers themselves. Let receivers declare interest through a [Dynamic Router](../dynamic-router/) or broker-side subscriptions, rather than editing a central rule file for every change.
- You need all recipients to succeed or none. A recipient list cannot give you atomic multi-destination delivery; you would need a transactional broker or a [Saga](../saga/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Senders and receivers stay decoupled from each other | The router knows every receiver, so it becomes a coupling point of its own |
| Receivers only get messages meant for them | Partial failure is normal and must be handled with idempotent sends and a delivery log |
| Routing decisions are centralized, inspectable, and testable | A central rule set can grow into a tangle of special cases |
| Recipients can be computed from reference data, not only message content | Looking up reference data adds latency and a dependency to every message |
| Each receiver consumes from its own channel, at its own pace | Fan-out multiplies message volume and storage |

The central tension is between central control and autonomy. A Recipient List gives you one place where "who gets this" is decided, which is exactly what you want for confidentiality, cost control, and auditing. It is also exactly what you do not want when ten teams each need to tweak their own subscriptions, because every change now goes through the router's owner. A useful rule of thumb: when the decision depends on business data that receivers do not have (listings, contracts, entitlements), use a recipient list. When receivers can judge relevance from the message alone and nobody is harmed by an extra delivery, prefer publish-subscribe.

## Implementation notes

- **Persist the list, or make it reproducible.** If the router crashes halfway through the fan-out, the redelivered message must yield the same recipients. Either store the computed list with the delivery log or make sure the resolver is deterministic for a given message (watch out for reference data that changed in between).
- **Make receivers idempotent.** Even with a delivery log, a crash between `send` and `markDelivered` resends to one recipient. Give each copy a stable message ID and use an [Idempotent Receiver](../idempotent-receiver/) on the other side.
- **Send in parallel, but bound it.** `Promise.allSettled` over five recipients is fine; over five thousand it will exhaust connections. Use a concurrency limit for large lists.
- **Do not let one slow recipient block the rest.** Put a timeout on each send, and remember that each recipient's own queue is the buffer: the router only has to hand off, not wait for processing.
- **Record the decision.** Logging the computed recipient list per message ID (or adding it as a header) makes "did marketplace B get this?" a lookup instead of an investigation.
- **Test the resolver in isolation.** The routing rules are pure business logic. Unit-test them with plain messages and fake reference data; test the dispatch mechanics separately.
- **Variation: recipient list carried in the message.** Some systems let the sender, or an earlier step, attach a list of destinations as a header, and the router just reads it. This is simpler but moves knowledge of receivers back toward the sender.

## Known uses

- Apache Camel provides a `recipientList` processor that evaluates an expression per message to obtain endpoints, with options for parallel processing and for ignoring invalid endpoints.
- Spring Integration offers a `RecipientListRouter` whose recipients can be paired with selector expressions, and which can be changed at run time.
- RabbitMQ supports "sender-selected distribution" through `CC` and `BCC` message headers, which let one published message be routed to several routing keys.
- Email is the everyday analog: the "To" and "Cc" fields are a recipient list computed by the sender, and the mail system fans the message out.

## Related patterns

- [Content-Based Router](../content-based-router/): picks exactly one destination per message; a recipient list picks any number.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): every subscriber gets every message and decides relevance itself; a recipient list decides on the receivers' behalf.
- [Dynamic Router](../dynamic-router/): lets receivers register their interest at run time, often feeding the rules a recipient list uses.
- [Message Router](../message-router/): the general family this pattern belongs to.
- [Scatter-Gather](../scatter-gather/): a recipient list for the outbound request, combined with an [Aggregator](../aggregator/) for the replies.
- [Splitter](../splitter/): sends different parts of a message to different places, whereas a recipient list sends the whole message to several places.
- [Routing Slip](../routing-slip/): sends a message to several destinations in sequence rather than in parallel.
- [Idempotent Receiver](../idempotent-receiver/): makes the inevitable duplicate deliveries from a fan-out harmless.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The "Recipient List" pattern. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Recipient List", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RecipientList.html>
- Apache Camel documentation, "Recipient List". <https://camel.apache.org/components/latest/eips/recipientList-eip.html>
- Spring Integration reference, "Router Implementations" (includes the recipient list router). <https://docs.spring.io/spring-integration/reference/router/implementations.html>
- Claus Ibsen and Jonathan Anstey, *Camel in Action*, 2nd edition, Manning, 2018. Covers the recipient list alongside Camel's other routing patterns. <https://www.manning.com/books/camel-in-action-second-edition>
- Microsoft, "Publisher-Subscriber pattern", Azure Architecture Center. Useful for the contrast with receiver-side filtering. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- RabbitMQ, "Publish/Subscribe" tutorial (JavaScript). Shows the broadcast alternative with fanout exchanges. <https://www.rabbitmq.com/tutorials/tutorial-three-javascript>
- Wikipedia, "Enterprise Integration Patterns". <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
