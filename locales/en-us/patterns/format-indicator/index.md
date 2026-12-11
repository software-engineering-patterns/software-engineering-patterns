---
title: Format Indicator
slug: format-indicator
category: enterprise-integration
kind: pattern
summary: Put a field in every message that says which format or version it uses, so receivers can parse it correctly while the format evolves.
aliases:
  - Message Version
  - Schema Identifier
tags:
  - messaging
  - integration
  - versioning
  - schema-evolution
related:
  - message
  - datatype-channel
  - message-translator
  - normalizer
  - tolerant-reader
  - api-versioning
  - canonical-data-model
  - envelope-wrapper
---

# Format Indicator

## Summary

A Format Indicator is a piece of data in a message that tells the receiver how to read the rest of it. It can be a version number, a reference to a schema held elsewhere, or the schema itself. With it, producers can change a message format over time, and receivers can handle old and new formats side by side instead of guessing.

## Also known as

Message Version, Schema Identifier, content type (when expressed as a [media type](https://en.wikipedia.org/wiki/Media_type)).

## Intent

Allow a message format to change without a coordinated, all-at-once upgrade of every sender and receiver, by making each message self-describing about its own format.

## Problem

An order service publishes `OrderPlaced` events consumed by billing, shipping, analytics, and a loyalty program. The team needs to support multiple currencies, so the total changes from `"total": 49.90` (implicitly US dollars) to `"total": { "amountMinor": 4990, "currency": "USD" }`.

Four consumers, owned by three teams, cannot all deploy at the same moment. Some events already sit in queues and topics in the old format; analytics replays a year of history every quarter. Billing receives an event where `total` is an object, tries to treat it as a number, and either crashes or, worse, computes `NaN` and quietly writes it to an invoice.

The receivers could sniff the shape ("if `total` is an object, it must be the new format"), but sniffing breaks down quickly. Two versions may have the same shape with different meanings (cents versus dollars), a third version may look like the first, and every consumer ends up with its own fragile heuristics. What the receiver needs is for the message to say plainly which format it is in.

## Context and forces

- **Formats evolve.** Business requirements change field meanings, add structures, and retire fields. [Schema evolution](https://en.wikipedia.org/wiki/Schema_evolution) is a fact of life.
- **Senders and receivers deploy independently.** In any integration with more than one team, there will be a window where old and new versions coexist.
- **Messages outlive code.** Messages wait in queues, sit in logs and topics, and get replayed months later.
- **Shape is not meaning.** Two formats can be structurally identical and semantically different, so receivers cannot infer the format reliably.
- **Self-description costs bytes.** Shipping a full schema with every message is expensive; shipping only a number needs somewhere to look the number up.
- **Separate channels per format multiply infrastructure.** A [Datatype Channel](../datatype-channel/) per version is clean but hard to scale to many versions.

## Solution

Add a format indicator to every message, in the header or at a fixed position in the body, and have receivers read it before interpreting anything else. The Enterprise Integration Patterns book describes three forms:

- **Version number**: a simple identifier such as `2` or `orders.order-placed.v2`. Senders and receivers share the definition of each version through documentation, code, or contracts.
- **Foreign key**: an identifier that points to a format document held elsewhere, such as a schema ID in a schema registry or a URL to a JSON Schema. Small on the wire, but the receiver needs access to the registry.
- **Format document**: the schema itself, embedded in the message. Fully self-contained, and expensive in size; used mostly for files and batch containers rather than individual messages.

The participants are:

- **Sender**: stamps the indicator on every message it produces, always matching the format it actually wrote.
- **Format registry or contract**: defines what each indicator value means. It may be a shared code library, a document, or a schema registry service.
- **Receiver**: reads the indicator first, then dispatches to the parser or upgrader for that format. Unknown formats are rejected explicitly, for example to an [Invalid Message Channel](../invalid-message-channel/).

A common receiver technique is to "upcast" every known older version into the current in-memory model as soon as it is parsed, so the business logic only sees one shape. That is a small, local [Message Translator](../message-translator/), and a fleet of them in front of a shared channel is a [Normalizer](../normalizer/).

## Structure

```mermaid
flowchart LR
    P1[Order service v1] -->|"format: order-placed/1"| CH[(orders channel)]
    P2[Order service v2] -->|"format: order-placed/2"| CH
    CH --> R[Receiver]
    R --> D{Read format indicator}
    D -->|order-placed/1| U1[Parse v1, upcast to v2]
    D -->|order-placed/2| U2[Parse v2]
    D -->|unknown| INV[(Invalid message channel)]
    U1 --> B[Business logic on current model]
    U2 --> B
```

Both producer versions write to the same channel. The receiver looks only at the indicator to decide which parser to use, converts older formats to the current model, and sends anything it does not recognize to an invalid message channel instead of guessing.

## Example

The order service tags each event with a `format` header. Billing registers one decoder per version and upcasts version 1 to the version 2 model.

```typescript
interface Envelope {
  headers: {
    messageId: string;
    format: string; // for example "orders.order-placed/2"
    contentType: "application/json";
  };
  payload: string; // serialized body
}

// The current in-memory model that business logic uses.
interface OrderPlaced {
  orderId: string;
  customerId: string;
  total: { amountMinor: number; currency: string };
  placedAt: Date;
}

// Wire shapes for each published version.
interface OrderPlacedV1 { orderId: string; customerId: string; total: number; placedAt: string }
interface OrderPlacedV2 {
  orderId: string;
  customerId: string;
  total: { amountMinor: number; currency: string };
  placedAt: string;
}

type Decoder<T> = (payload: string) => T;

class UnknownFormatError extends Error {
  constructor(public readonly format: string) {
    super(`No decoder registered for format "${format}"`);
    this.name = "UnknownFormatError";
  }
}

export class FormatDispatcher<T> {
  private readonly decoders = new Map<string, Decoder<T>>();

  register(format: string, decoder: Decoder<T>): this {
    this.decoders.set(format, decoder);
    return this;
  }

  decode(envelope: Envelope): T {
    const decoder = this.decoders.get(envelope.headers.format);
    if (!decoder) throw new UnknownFormatError(envelope.headers.format);
    return decoder(envelope.payload);
  }
}

const orderPlaced = new FormatDispatcher<OrderPlaced>()
  .register("orders.order-placed/1", (payload) => {
    const v1 = JSON.parse(payload) as OrderPlacedV1;
    // Version 1 totals were US dollars as a decimal number.
    return {
      orderId: v1.orderId,
      customerId: v1.customerId,
      total: { amountMinor: Math.round(v1.total * 100), currency: "USD" },
      placedAt: new Date(v1.placedAt),
    };
  })
  .register("orders.order-placed/2", (payload) => {
    const v2 = JSON.parse(payload) as OrderPlacedV2;
    return { ...v2, placedAt: new Date(v2.placedAt) };
  });
```

On the producing side, the format string lives next to the serializer, so it cannot drift from the shape actually written. On the consuming side, unknown formats are routed aside rather than crashing the consumer loop.

```typescript
// Producer: one constant per published format, kept next to the serializer.
const ORDER_PLACED_FORMAT = "orders.order-placed/2";

export function serializeOrderPlaced(event: OrderPlaced, messageId: string): Envelope {
  const wire: OrderPlacedV2 = { ...event, placedAt: event.placedAt.toISOString() };
  return {
    headers: { messageId, format: ORDER_PLACED_FORMAT, contentType: "application/json" },
    payload: JSON.stringify(wire),
  };
}

// Consumer: billing.
export async function onOrderMessage(envelope: Envelope): Promise<void> {
  let event: OrderPlaced;
  try {
    event = orderPlaced.decode(envelope);
  } catch (error) {
    if (error instanceof UnknownFormatError) {
      await invalidMessages.send("billing.invalid", envelope, error.message);
      return;
    }
    throw error;
  }
  await createInvoice(event.orderId, event.customerId, event.total);
}

declare const invalidMessages: { send(channel: string, envelope: Envelope, reason: string): Promise<void> };
declare function createInvoice(
  orderId: string,
  customerId: string,
  total: { amountMinor: number; currency: string },
): Promise<void>;
```

The upcast from version 1 encodes real knowledge ("version 1 meant dollars"), which is exactly the knowledge a shape-sniffing heuristic would get wrong. Once no version 1 messages remain anywhere, including in replayable history, you can delete that decoder.

## When to use

- A message format will change while old messages, old producers, or old consumers still exist.
- Messages are stored and replayed, as in event logs or [Event Sourcing](../event-sourcing/), so old formats must stay readable indefinitely.
- Several formats share one channel and creating a channel per format is impractical.
- Producers and consumers belong to different teams or organizations with independent release schedules.
- You want to reject unknown formats explicitly instead of failing deep inside business logic.

## When to not use

- Producer and consumer are deployed together as one unit and no messages persist between versions; a format field adds ceremony with no benefit.
- Your serialization format already handles compatible evolution and you only ever make compatible changes. Adding optional fields to a [Tolerant Reader](../tolerant-reader/) does not need a version bump.
- Each format has its own natural channel, and a [Datatype Channel](../datatype-channel/) per type is simpler for your topology.
- You are tempted to version every tiny change. A version per field addition creates dozens of decoders; reserve new versions for breaking changes.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Producers and consumers can upgrade independently | Receivers must keep decoders for every version still in circulation |
| Old messages in queues and logs stay readable | Indicator and actual content can drift if set by hand |
| Unknown formats fail fast and visibly | Foreign-key indicators make receivers depend on a registry |
| Several formats can share one channel | Embedded format documents inflate every message |
| Upcasting keeps business logic on a single model | Deciding what counts as a "breaking change" needs team discipline |

The central tension is between flexibility and accumulated cost. Every format you publish becomes a promise that receivers keep honoring, often for as long as messages are retained. A Format Indicator makes coexistence possible; it does not make it free. Pair it with compatibility rules (additive changes stay on the same version, breaking ones get a new version), with a deprecation process, and with a way to know when the last old message is gone.

## Implementation notes

- **Put the indicator where it can be read without parsing the body.** A header or a fixed prefix works. If the indicator is inside a JSON body, the receiver must parse before it knows how to parse.
- **Name formats, not just numbers.** `orders.order-placed/2` survives being copied into logs and dashboards; `2` does not.
- **Generate the indicator from the serializer.** Hand-set version strings drift. Tie each format constant to the code or schema that produces it.
- **Use media types where they fit.** Over HTTP and in many brokers, a content type such as `application/vnd.example.order-placed.v2+json` is a standard place for the indicator; [RFC 6838](https://www.rfc-editor.org/rfc/rfc6838) covers vendor media types.
- **Separate encoding from format.** "This is JSON" and "this is order-placed version 2" are different facts. Keep both if your channel carries more than one serialization.
- **Upcast at the edge.** Convert old formats to the current model right after decoding, in one place, so business logic does not branch on versions.
- **Test every decoder with recorded samples.** Keep real example messages for each version in the test suite; consumer-driven contract tests help here.

## Known uses

- MIME uses the `Content-Type` header to describe the format of a body ([RFC 2045](https://www.rfc-editor.org/rfc/rfc2045)), and HTTP reuses it for requests and responses.
- The CloudEvents specification defines `specversion` for the envelope format, `datacontenttype` for the encoding of the data, and an optional `dataschema` URI that identifies the data's schema.
- Confluent Schema Registry serializers prefix each Kafka record with a magic byte and a schema ID, a foreign-key style format indicator that consumers resolve against the registry.
- Apache Avro object container files embed the writer's schema in the file header, an example of shipping the format document itself.
- XML documents commonly use namespaces that include a version, so receivers can tell schema versions apart.

## Related patterns

- [Datatype Channel](../datatype-channel/): the alternative of separating formats by channel instead of labeling them in the message.
- [Message Translator](../message-translator/): converts one format to another; upcasters are small translators.
- [Normalizer](../normalizer/): uses format detection to route each message to the right translator, producing one common format.
- [Canonical Data Model](../canonical-data-model/): reduces the number of formats in play; versions of the canonical model still need an indicator.
- [Envelope Wrapper](../envelope-wrapper/): provides the header space where the indicator usually lives.
- [Tolerant Reader](../tolerant-reader/): absorbs compatible changes so that fewer versions are needed.
- [API Versioning](../api-versioning/): the synchronous API counterpart of the same problem.
- [Message](../message/): the format indicator is part of a message's header.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Describes the version number, foreign key, and format document forms.
- Gregor Hohpe, "Format Indicator", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/FormatIndicator.html>
- CloudEvents specification, Cloud Native Computing Foundation. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- N. Freed and N. Borenstein, "Multipurpose Internet Mail Extensions (MIME) Part One: Format of Internet Message Bodies", RFC 2045, IETF, 1996. <https://www.rfc-editor.org/rfc/rfc2045>
- N. Freed, J. Klensin, and T. Hansen, "Media Type Specifications and Registration Procedures", RFC 6838, IETF, 2013. <https://www.rfc-editor.org/rfc/rfc6838>
- Confluent documentation, "Formats, Serializers, and Deserializers", Schema Registry. <https://docs.confluent.io/platform/current/schema-registry/fundamentals/serdes-develop/index.html>
- Apache Avro documentation. <https://avro.apache.org/docs/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 4, "Encoding and Evolution".
- Greg Young, *Versioning in an Event Sourced System*, Leanpub, 2017.
- Martin Fowler, "TolerantReader", martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
