---
title: Message
slug: message
category: enterprise-integration
kind: pattern
summary: Package the data that one application sends to another as a self-contained record with a header the messaging system and receivers understand and a body the receiver interprets.
aliases:
  - Envelope
tags:
  - messaging
  - eip
  - message-construction
  - data-exchange
related:
  - messaging
  - message-channel
  - command-message
  - document-message
  - event-message
  - envelope-wrapper
  - correlation-identifier
  - format-indicator
---

# Message

## Summary

A message is the unit of data that travels through a messaging system: a header with metadata such as an identifier, a type, and timestamps, plus a body with the application data. Applications never push objects or call each other's functions through a channel; they agree on message shapes, turn their data into messages, and turn received messages back into data. Getting the message design right (what goes in the header, what goes in the body, and how it evolves) decides how robust the whole integration is.

## Also known as

Envelope, for the header-and-body structure. Specific products use their own terms: a record in Kafka, an event in CloudEvents, a datagram in network protocols.

## Intent

Transfer information between applications connected by a message channel by packaging it into a discrete, self-describing record that the messaging system can store and deliver and the receiver can understand without asking the sender anything.

## Problem

The order service and the warehouse service are connected by a channel. The order service's developers, used to calling functions, start by serializing their in-memory `Order` object with `JSON.stringify` and writing it to the channel.

It works for a week. Then the order team renames `shipping` to `shipTo`, and the warehouse crashes on every message. Support asks which message created a duplicate pick list; there is no identifier to search for. The warehouse receives a message delivered twice and has no way to tell. A cancellation arrives before the order it cancels, and nobody can say which happened first because there is no timestamp. When a malformed message lands on the dead-letter channel, nobody can tell what kind of message it was meant to be or which system sent it.

Each of these problems has the same cause: the payload was treated as the message. A function argument can rely on the caller and callee sharing a process, a version, and a moment in time. A message cannot. It must carry everything a receiver needs to interpret it, days later, in a different codebase, possibly after being stored, retried, and routed through several intermediaries.

## Context and forces

- **The receiver has only the message.** It cannot ask the sender what a field meant or which version it was using.
- **Infrastructure needs metadata it should not parse out of the body.** Routing, expiry, deduplication, and tracing must work without understanding the business data.
- **Messages outlive code.** A message written today may be replayed from a log next year, after both applications have changed.
- **Size matters.** Brokers have size limits and performance sweet spots; large payloads slow every hop.
- **Platform neutrality.** Sender and receiver may use different languages, so the format must be language-independent.
- **Intent matters.** The same data can mean "do this", "this happened", or "here is the current state", and a receiver must know which.

## Solution

Send data as messages made of two parts:

- **Header**: information *about* the message, used by the messaging system and by generic receiving code. Typical fields are a unique message identifier, a message type and version, the time it was created, the content type, a [correlation identifier](../correlation-identifier/), a [return address](../return-address/) for replies, and an expiry time.
- **Body (payload)**: the application data, in a format both sides agree on, usually JSON, Avro, Protocol Buffers, or XML. The messaging system treats it as opaque bytes.

The sending application builds messages through a deliberate step that maps its internal model to the agreed message format, and the receiving application does the reverse, validating as it goes. The message format is a public contract; the internal model is not.

Every message also has an intent, and Hohpe and Woolf name three common kinds:

- **[Command Message](../command-message/)**: asks the receiver to do something ("ShipOrder").
- **[Event Message](../event-message/)**: tells receivers that something happened ("OrderPlaced").
- **[Document Message](../document-message/)**: transfers a data structure and leaves what to do with it to the receiver ("CustomerProfile").

The participants are:

- **Sender**: maps its data into a message and sends it.
- **Message**: header plus body, immutable once sent.
- **Messaging system**: stores and delivers the message, reading only the header.
- **Receiver**: validates and maps the message back into its own model.

A Message is the general concept; the command, event, and document patterns refine it by intent, and [Envelope Wrapper](../envelope-wrapper/) covers wrapping one message's format inside another's for a particular transport. A [Domain Event](../domain-event/) is a modeling concept inside one bounded context; when you publish it to other applications, it becomes the body of an event message.

## Structure

```mermaid
classDiagram
    class Message~T~ {
        +MessageHeaders headers
        +T body
    }
    class MessageHeaders {
        +string messageId
        +string type
        +number version
        +string occurredAt
        +string source
        +string contentType
        +string correlationId
        +string causationId
        +string replyTo
        +string expiresAt
    }
    Message *-- MessageHeaders
    Message <|-- CommandMessage
    Message <|-- EventMessage
    Message <|-- DocumentMessage
```

Every message has the same header shape, so generic code (deduplication, logging, tracing, expiry, routing) can work on any message. Only the body and the `type` differ. The command, event, and document specializations are distinguished by naming and handling conventions rather than by a different wire format.

## Example

The types below define a message envelope used across an order domain, factories that build commands and events with consistent headers, serialization to and from the wire, and receiver-side validation that rejects anything it does not understand. The header layout follows the spirit of the CloudEvents specification without depending on it.

```typescript
export interface MessageHeaders {
  messageId: string;       // unique per message; receivers deduplicate on it
  type: string;            // what the body is, e.g. "sales.order-placed"
  version: number;         // body schema version
  occurredAt: string;      // ISO 8601, set by the sender
  source: string;          // sending application
  contentType: "application/json";
  correlationId: string;   // ties together all messages of one business flow
  causationId?: string;    // the message that caused this one
  replyTo?: string;        // channel for a reply, if one is expected
  expiresAt?: string;      // after this, the message is worthless
}

export interface Message<T> {
  readonly headers: Readonly<MessageHeaders>;
  readonly body: Readonly<T>;
}

type HeaderInput = Pick<MessageHeaders, "type" | "version"> &
  Partial<Pick<MessageHeaders, "correlationId" | "replyTo" | "expiresAt">>;

export function createMessage<T>(source: string, header: HeaderInput, body: T, cause?: Message<unknown>): Message<T> {
  const messageId = crypto.randomUUID();
  return Object.freeze({
    headers: Object.freeze({
      ...header,
      messageId,
      occurredAt: new Date().toISOString(),
      source,
      contentType: "application/json" as const,
      correlationId: header.correlationId ?? cause?.headers.correlationId ?? messageId,
      causationId: cause?.headers.messageId,
    }),
    body: Object.freeze(structuredClone(body)),
  });
}

// Body contracts, versioned independently of the services' internal models.
export interface OrderPlacedV2 {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  currency: string;
}

export interface ShipOrderV1 {
  orderId: string;
  lines: { sku: string; quantity: number }[];
  shipTo: { name: string; line1: string; postalCode: string; country: string };
}
```

Serialization keeps headers and body separate on the wire, which is how most brokers carry them (AMQP properties and headers, Kafka record headers, HTTP headers). Deserialization treats the bytes as untrusted input:

```typescript
export interface WireMessage {
  headers: Record<string, string>;
  payload: Buffer;
}

export function toWire<T>(message: Message<T>): WireMessage {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(message.headers)) {
    if (value !== undefined) headers[key] = String(value);
  }
  return { headers, payload: Buffer.from(JSON.stringify(message.body), "utf8") };
}

export class InvalidMessageError extends Error {
  constructor(message: string, public readonly wire: WireMessage) {
    super(message);
    this.name = "InvalidMessageError";
  }
}

type BodyParser<T> = (raw: unknown) => T;

export function fromWire<T>(wire: WireMessage, expectedType: string, parsers: Record<number, BodyParser<T>>): Message<T> {
  const h = wire.headers;
  if (!h.messageId || !h.type || !h.version || !h.occurredAt || !h.source || !h.correlationId) {
    throw new InvalidMessageError("missing required header", wire);
  }
  if (h.type !== expectedType) throw new InvalidMessageError(`expected ${expectedType}, got ${h.type}`, wire);
  if (h.expiresAt && Date.parse(h.expiresAt) < Date.now()) throw new InvalidMessageError("message expired", wire);

  const parse = parsers[Number(h.version)];
  if (!parse) throw new InvalidMessageError(`unsupported version ${h.version} of ${h.type}`, wire);

  return {
    headers: {
      messageId: h.messageId,
      type: h.type,
      version: Number(h.version),
      occurredAt: h.occurredAt,
      source: h.source,
      contentType: "application/json",
      correlationId: h.correlationId,
      causationId: h.causationId,
      replyTo: h.replyTo,
      expiresAt: h.expiresAt,
    },
    body: parse(JSON.parse(wire.payload.toString("utf8"))),
  };
}
```

A receiver that accepts both the current and the previous version of a message upgrades old bodies on the way in, so the rest of its code sees only one shape:

```typescript
interface OrderPlacedV1 { orderId: string; customerId: string; skus: string[]; totalCents: number }

const asRecord = (raw: unknown): Record<string, unknown> => {
  if (typeof raw !== "object" || raw === null) throw new TypeError("body is not an object");
  return raw as Record<string, unknown>;
};

const orderPlacedParsers: Record<number, BodyParser<OrderPlacedV2>> = {
  1: (raw) => {
    const v1 = asRecord(raw) as unknown as OrderPlacedV1;
    // V1 had no per-line quantities or prices; treat each SKU as one unit at an unknown price.
    return { orderId: v1.orderId, customerId: v1.customerId, currency: "USD",
      lines: v1.skus.map((sku) => ({ sku, quantity: 1, unitPriceCents: 0 })) };
  },
  2: (raw) => asRecord(raw) as unknown as OrderPlacedV2,
};

// Sender: the order service publishes an event, and the warehouse command it causes.
const placed = createMessage<OrderPlacedV2>("order-service", { type: "sales.order-placed", version: 2 }, {
  orderId: "8812", customerId: "c-1042", currency: "USD",
  lines: [{ sku: "KETTLE-1", quantity: 2, unitPriceCents: 4_499 }],
});
const ship = createMessage<ShipOrderV1>("order-service", {
  type: "warehouse.ship-order", version: 1,
  expiresAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
}, {
  orderId: "8812", lines: [{ sku: "KETTLE-1", quantity: 2 }],
  shipTo: { name: "R. Alvarez", line1: "12 Elm St", postalCode: "02139", country: "US" },
}, placed);

// Receiver: billing reads the event from the wire.
const received = fromWire(toWire(placed), "sales.order-placed", orderPlacedParsers);
console.info(received.headers.messageId, received.body.lines.length);
console.info(ship.headers.correlationId === placed.headers.correlationId); // true: same business flow
```

The example parsers only check that the body is an object; a production receiver validates every field, usually with a schema library or generated code. The structure is what matters: a stable header that any infrastructure can read, a versioned body that only the receiver interprets, and an explicit boundary where untrusted bytes become trusted data.

## When to use

- Every time you use [Messaging](../messaging/). The question is not whether to use messages, but how to design them.
- Infrastructure (routers, deduplicators, tracers, expiry checks) must handle messages without understanding their bodies.
- Messages may be stored, replayed, or read long after they were sent, so they must describe themselves.
- Several teams, languages, or versions must agree on what flows through a channel.
- You need to trace one business flow across many messages and services.

## When to not use

- The data is too large to travel comfortably through the messaging system (images, documents, large extracts). Store it elsewhere and send a reference with [Claim Check](../claim-check/).
- A sequence of data really belongs together as one unit, such as a multi-part document. Use [Message Sequence](../message-sequence/) rather than inventing ad hoc chunking in the body.
- Do not use a full, generic header design inside a single process where components already share types and memory. A plain function call or an in-memory event object is enough.
- Do not use the message as a remote object: messages carry data, not behavior or references back into the sender's memory.
- Do not serialize internal domain objects directly as message bodies. Map them to an explicit contract, or your internal refactoring becomes a breaking change for every receiver.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Self-contained: the receiver needs nothing but the message | Metadata adds bytes and design effort to every message |
| Generic infrastructure works from headers alone | Header conventions must be agreed and enforced across teams |
| Explicit contracts decouple internal models from the wire | Mapping code on both sides of every channel |
| Versioned bodies allow independent deployment | Supporting old versions accumulates upgrade code |
| Identifiers enable deduplication, tracing, and auditing | Larger or richer messages cost bandwidth and storage |

The central tension is between self-sufficiency and size. The more a message carries (full state, rich metadata, history), the less a receiver depends on anything else, and the heavier and more coupled to the sender's model each message becomes. Thin messages carrying only identifiers force receivers to call back for details, which reintroduces the temporal coupling that [Messaging](../messaging/) set out to remove. Most designs settle on a consistent, compact header plus a body with exactly what known receivers need, and grow it deliberately through versions.

## Implementation notes

- **Generate message identifiers at the sender.** Use a [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier) or another unique key, and have receivers deduplicate on it or on a business key.
- **Make messages immutable.** Once sent, a message is a fact about the past. Never edit it; send a new one.
- **Version every body.** Put the version in the header, add fields compatibly, and keep parsers for at least the previous version during rollouts. A [Format Indicator](../format-indicator/) is the pattern for this.
- **Propagate correlation and causation.** Copy the correlation identifier from the incoming message to every message it causes, and record the incoming message's identifier as the causation identifier.
- **Name types after intent.** `OrderPlaced` is an event, `ShipOrder` is a command. Mixing the grammar confuses everyone about who owns the decision.
- **Set expiry for time-sensitive messages.** A price quote or a same-day shipping command may be harmful if processed late. See [Message Expiration](../message-expiration/).
- **Validate at the boundary.** Parse untrusted bytes into typed data in one place and route failures to an invalid message channel.
- **Consider a standard envelope.** CloudEvents defines common header attributes and bindings for many transports, which helps when many teams or vendors share channels.

## Known uses

- The Java Message Service API defines messages as headers, properties, and a body, with distinct message types for text, bytes, maps, and objects.
- AMQP 0-9-1 messages carry a set of standard properties (such as message ID, correlation ID, reply-to, content type, and expiration) alongside an opaque body.
- Apache Kafka records carry a key, a value, a timestamp, and optional headers.
- The CloudEvents specification, a Cloud Native Computing Foundation project, standardizes event metadata such as `id`, `source`, `type`, and `time` across transports.
- Email follows the same structure: headers for routing and metadata, a body for content, as specified by the Internet Message Format.

## Related patterns

- [Messaging](../messaging/): the integration style in which messages are the unit of exchange.
- [Message Channel](../message-channel/): the pipe through which messages travel.
- [Command Message](../command-message/): a message that asks the receiver to act.
- [Event Message](../event-message/): a message that announces something that happened.
- [Document Message](../document-message/): a message that transfers data and leaves the decision to the receiver.
- [Envelope Wrapper](../envelope-wrapper/): wraps a message inside another format for transport through a particular system.
- [Correlation Identifier](../correlation-identifier/): a header that links related messages, such as a request and its reply.
- [Format Indicator](../format-indicator/): a header or field that tells the receiver which version of the format it is reading.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Message", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Message.html>
- Gregor Hohpe and Bobby Woolf, "Introduction to Message Construction", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- CloudEvents specification, Cloud Native Computing Foundation. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. The chapter on encoding and evolution covers schema evolution for data in messages. <https://dataintensive.net/>
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- P. Resnick (editor), "Internet Message Format", RFC 5322, 2008. <https://www.rfc-editor.org/rfc/rfc5322>
- RabbitMQ documentation, "AMQP 0-9-1 Model Explained". <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia, "Message passing". <https://en.wikipedia.org/wiki/Message_passing>
