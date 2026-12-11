---
title: Datatype Channel
slug: datatype-channel
category: enterprise-integration
kind: pattern
summary: Use a separate channel for each type of data, so every receiver knows what kind of message it will get without inspecting it.
aliases:
  - Typed Channel
tags:
  - messaging
  - channel-design
  - schemas
  - integration
  - eip
related:
  - message-channel
  - format-indicator
  - content-based-router
  - selective-consumer
  - invalid-message-channel
  - canonical-data-model
  - point-to-point-channel
  - publish-subscribe-channel
---

# Datatype Channel

## Summary

A datatype channel carries messages of exactly one type. Instead of mixing purchase orders, price updates, and stock adjustments on one channel and making receivers work out what each message is, you give each type its own channel. The channel name then tells the receiver what it will get, and the receiver can process every message the same way.

## Also known as

Typed channel. In practice teams often express it as a naming convention, such as `inventory.stock-adjusted.v1`, rather than calling it by name.

## Intent

Let a receiver know how to process a message from the channel it arrived on, by dedicating each channel to a single data type.

## Problem

A retailer integrates with its suppliers through one inbound channel, `supplier.inbound`. Suppliers send three kinds of document on it: purchase order acknowledgments, price list updates, and stock availability reports. The receiving service reads each message, looks at the root element or a few fields, guesses which document it is, and dispatches to the right handler.

The guessing worked until one supplier added an `items` array to its price list, which the dispatcher used as a hint for "purchase order acknowledgment". For two days, price updates were processed as order acknowledgments, marking unrelated orders as confirmed. Meanwhile, every new document type required changing the dispatcher, the one piece of code every supplier integration depended on, and a burst of large price lists delayed stock reports that the store pages needed within minutes.

Receivers should not have to guess. A message's type should be obvious before anyone opens it.

## Context and forces

- **Receivers must know the type to process a message.** Parsing, validation, and business logic all depend on it.
- **Inspecting content to find the type is fragile.** Heuristics break when formats evolve, and they spread type-detection logic into every receiver.
- **Different types have different service levels.** Stock reports may need low latency; price lists may be large and can wait. Sharing a channel shares a backlog.
- **Different types have different audiences.** Purchasing cares about acknowledgments; merchandising cares about prices. Mixing them forces each consumer to read and skip the other's data.
- **Channels are not free.** Each one is configuration, monitoring, permissions, and naming to maintain. Hundreds of tiny channels become their own burden.
- **Types evolve.** A schema change must not break receivers that have not yet upgraded.

## Solution

Create one channel per message type and have senders publish each message to the channel for its type. Receivers subscribe to the channels for the types they handle (each channel is a [message queue](https://en.wikipedia.org/wiki/Message_queue) or topic on the broker) and can assume that everything arriving on a channel has that type. The channel name becomes part of the contract, alongside the schema of the message itself.

The participants are:

- **Sender**: knows the type of each message it produces and chooses the matching channel.
- **Datatype channels**: one [Message Channel](../message-channel/) per type. Each may be a [Point-to-Point Channel](../point-to-point-channel/) or a [Publish-Subscribe Channel](../publish-subscribe-channel/), depending on the delivery semantics the type needs.
- **Receivers**: subscribe per type and process messages without type detection. They still validate, because a channel convention is not a guarantee.
- **Invalid message channel**: where a receiver sends a message that does not match its channel's type, so the mistake is visible. See [Invalid Message Channel](../invalid-message-channel/).

If a sender cannot separate types (for example, a supplier gateway that receives everything on one endpoint), put a [Content-Based Router](../content-based-router/) at the edge to sort messages onto datatype channels once, so the rest of the system never sees a mixed stream.

Datatype Channel has one common alternative: keep one channel and tag each message with its type in a header, the [Format Indicator](../format-indicator/) pattern, and have receivers dispatch on the tag or filter with a [Selective Consumer](../selective-consumer/). That works well when types are closely related and share an audience. A tag in a header is still far better than guessing from content.

In typed languages you can carry the idea into the code: a channel handle that is parameterized by its message type makes publishing the wrong type to a channel a compile-time error. That is [type safety](https://en.wikipedia.org/wiki/Type_safety) extended across the process boundary, enforced by the compiler on the sending side and by validation on the receiving side.

## Structure

```mermaid
flowchart LR
    G[Supplier gateway] --> R{Content-Based Router}
    R -->|PurchaseOrderAck| C1[(supplier.po-ack.v1)]
    R -->|PriceListUpdate| C2[(supplier.price-list.v2)]
    R -->|StockReport| C3[(supplier.stock-report.v1)]
    C1 --> P[Purchasing service]
    C2 --> M[Merchandising service]
    C3 --> S[Storefront availability]
    C3 --> P
    P -.->|wrong type| X[(supplier.invalid)]
```

The supplier gateway still receives a mixed stream from the outside world, but a router at the edge sorts it once, by explicit document type. From then on, each type travels on its own channel with its own version in the name. Purchasing reads acknowledgments and stock reports, merchandising reads price lists, and the storefront reads stock reports. A burst of large price lists no longer delays stock reports, because they no longer share a backlog. A message that fails its channel's schema goes to the invalid message channel.

## Example

Start by declaring each channel together with its type and a runtime check. The generic parameter ties the channel's name to its payload type.

```typescript
interface ChannelDefinition<T> {
  readonly name: string;
  readonly is: (value: unknown) => value is T;
}

function defineChannel<T>(name: string, is: (value: unknown) => value is T): ChannelDefinition<T> {
  return { name, is };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

interface PurchaseOrderAck { poNumber: string; supplierId: string; accepted: boolean; promisedDate: string }
interface PriceListUpdate { supplierId: string; effectiveFrom: string; prices: { sku: string; unitCostCents: number }[] }
interface StockReport { supplierId: string; asOf: string; levels: { sku: string; available: number }[] }

export const SupplierChannels = {
  poAck: defineChannel<PurchaseOrderAck>("supplier.po-ack.v1", (v): v is PurchaseOrderAck =>
    isRecord(v) && typeof v.poNumber === "string" && typeof v.accepted === "boolean"),
  priceList: defineChannel<PriceListUpdate>("supplier.price-list.v2", (v): v is PriceListUpdate =>
    isRecord(v) && typeof v.effectiveFrom === "string" && Array.isArray(v.prices)),
  stockReport: defineChannel<StockReport>("supplier.stock-report.v1", (v): v is StockReport =>
    isRecord(v) && typeof v.asOf === "string" && Array.isArray(v.levels)),
} as const;
```

A typed messaging facade wraps the untyped broker client. Its `publish` method only accepts a payload that matches the channel's type, and its `subscribe` method validates every incoming message against the channel's guard before the handler sees it.

```typescript
interface RawBroker {
  publish(channel: string, body: string, headers: Record<string, string>): Promise<void>;
  subscribe(channel: string, handler: (body: string, headers: Record<string, string>) => Promise<void>): Promise<void>;
}

export class TypedMessaging {
  constructor(private readonly broker: RawBroker, private readonly invalidChannel = "supplier.invalid") {}

  publish<T>(channel: ChannelDefinition<T>, payload: T, correlationId: string): Promise<void> {
    return this.broker.publish(channel.name, JSON.stringify(payload), {
      "content-type": "application/json",
      "correlation-id": correlationId,
    });
  }

  subscribe<T>(channel: ChannelDefinition<T>, handler: (payload: T) => Promise<void>): Promise<void> {
    return this.broker.subscribe(channel.name, async (body, headers) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(body);
      } catch {
        parsed = undefined;
      }
      if (!channel.is(parsed)) {
        await this.broker.publish(this.invalidChannel, body, { ...headers, "x-expected-channel": channel.name });
        return;
      }
      await handler(parsed);
    });
  }
}
```

Usage reads naturally, and the compiler guards the sending side:

```typescript
declare const broker: RawBroker;
declare const storefront: { updateAvailability(sku: string, available: number): Promise<void> };
const messaging = new TypedMessaging(broker);

await messaging.subscribe(SupplierChannels.stockReport, async (report) => {
  // report is a StockReport here; no type sniffing.
  for (const { sku, available } of report.levels) {
    await storefront.updateAvailability(sku, available);
  }
});

await messaging.publish(
  SupplierChannels.stockReport,
  { supplierId: "acme-tools", asOf: "2026-05-04T06:00:00Z", levels: [{ sku: "DRILL-18V", available: 140 }] },
  "batch-2026-05-04",
);

// Compile-time error: a PriceListUpdate is not a StockReport.
// await messaging.publish(SupplierChannels.stockReport, { supplierId: "acme-tools", effectiveFrom: "2026-06-01", prices: [] }, "x");
```

The hand-written guards keep the example dependency-free. In a real system, generate both the TypeScript types and the validators from one schema (JSON Schema, Avro, or Protocol Buffers) so they cannot drift apart. The TypeScript handbook's chapter on narrowing explains the type-predicate signatures used above.

## When to use

- Several message types flow between the same systems, and receivers would otherwise inspect content to tell them apart.
- Types have different consumers, so mixing them forces consumers to read and discard each other's messages.
- Types need different service levels, retention, security permissions, or scaling.
- You want the channel catalog to double as documentation: each channel name tells you what flows through it.
- You are designing a new integration and can choose the channel layout from the start.

## When to not use

- Types are numerous, closely related, and consumed together, such as dozens of event types from one aggregate that every consumer wants in order. A single channel with a [Format Indicator](../format-indicator/) preserves ordering across types and avoids channel sprawl.
- Per-entity ordering across types matters, for example "order created" must be processed before "order canceled". Splitting them across channels loses their relative order.
- The broker charges or limits per channel and you would need thousands of them. Group by type family instead.
- The sender cannot know the type. Then route at the edge with a [Content-Based Router](../content-based-router/) rather than pushing the problem to every receiver.
- The only difference between "types" is a version number on the same concept and consumers can handle both. A [Tolerant Reader](../tolerant-reader/) may avoid a new channel altogether.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Receivers know the type from the channel; no content sniffing | More channels to create, secure, monitor, and name |
| Each type gets its own backlog, scaling, and permissions | Ordering between different types is lost |
| Channel names document the integration | Senders must know which channel each type belongs on |
| Enables compile-time checks in typed client code | A new type requires a new channel, which may need infrastructure changes |
| Bad messages are easy to detect as "wrong type for this channel" | Fine-grained channels can sprawl into hundreds of near-empty topics |

The central tension is between clarity and sprawl. One channel per type makes every channel simple and every receiver straightforward, and it puts the type system on the outside of the message where everyone can see it. Taken too far, it produces a forest of channels with unclear ownership, and it splits apart messages whose relative order matters. Draw the line where audiences and service levels differ: give a type its own channel when it has different consumers or needs, and use a [Format Indicator](../format-indicator/) inside a channel when types travel together.

## Implementation notes

- **Put the version in the channel name or the message.** `price-list.v2` makes breaking changes explicit; run old and new channels side by side during migration. Additive changes can stay on the same channel.
- **Still validate on receipt.** A datatype channel is a convention, not enforcement. Validate against the schema and send mismatches to an [Invalid Message Channel](../invalid-message-channel/).
- **Use a schema registry where available.** Tools such as Confluent Schema Registry tie a schema to a topic and reject incompatible publishes at the source.
- **Pick semantics per type.** Commands on their datatype channel are usually point-to-point; events are usually publish-subscribe. The type decides the channel kind.
- **Name consistently.** A convention such as `<domain>.<type>.v<major>` keeps channels discoverable and permissions easy to express with wildcards.
- **Combine with a canonical model carefully.** A [Canonical Data Model](../canonical-data-model/) defines the shared types; datatype channels give each of those types a home.

## Known uses

- Apache Kafka deployments commonly use one topic per event or record type, with Confluent Schema Registry's default subject naming tying each topic to a schema.
- Amazon SNS and Azure Service Bus topics are typically created per event type, with subscriptions per consumer.
- Spring Integration lets you declare the datatypes a channel accepts, so sending an incompatible payload fails (or is converted) at the channel.
- AsyncAPI documents describe channels together with the message schemas they carry, the documentation form of this pattern.

## Related patterns

- [Message Channel](../message-channel/): the general concept; a datatype channel is a channel with a one-type contract.
- [Format Indicator](../format-indicator/): the alternative of tagging each message with its type on a shared channel.
- [Content-Based Router](../content-based-router/): sorts a mixed stream onto datatype channels at the edge.
- [Selective Consumer](../selective-consumer/): lets a receiver take only some messages from a mixed channel, the other alternative.
- [Invalid Message Channel](../invalid-message-channel/): where messages that do not fit their channel's type go.
- [Canonical Data Model](../canonical-data-model/): defines the shared types that datatype channels carry.
- [Point-to-Point Channel](../point-to-point-channel/) and [Publish-Subscribe Channel](../publish-subscribe-channel/): the delivery semantics each datatype channel chooses.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 4, "Messaging Channels".
- Gregor Hohpe and Bobby Woolf, "Datatype Channel", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DatatypeChannel.html>
- Spring Integration reference documentation, "Message Channels". <https://docs.spring.io/spring-integration/reference/channel.html>
- Confluent documentation, "Schema Registry". <https://docs.confluent.io/platform/current/schema-registry/index.html>
- AsyncAPI documentation. <https://www.asyncapi.com/docs>
- TypeScript Handbook, "Narrowing". <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- JSON Schema. <https://json-schema.org/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 4, "Encoding and Evolution", covers schemas and compatibility.
- Wikipedia, "Type safety". <https://en.wikipedia.org/wiki/Type_safety>
