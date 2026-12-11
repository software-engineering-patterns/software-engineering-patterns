---
title: Envelope Wrapper
slug: envelope-wrapper
category: enterprise-integration
kind: pattern
summary: Wrap application data in an envelope that carries the headers, encoding, and security the messaging infrastructure requires, and unwrap it again before the receiving application sees it.
aliases:
  - Envelope
  - Message envelope
tags:
  - messaging
  - transformation
  - integration
  - metadata
related:
  - message
  - message-translator
  - format-indicator
  - channel-adapter
  - messaging-gateway
  - claim-check
  - content-enricher
  - correlation-identifier
---

# Envelope Wrapper

## Summary

An envelope wrapper puts an application's message inside an envelope that the messaging infrastructure understands: routing headers, identifiers, timestamps, content type, and often encoding, compression, or a signature. The infrastructure reads only the envelope. At the other end an unwrapper removes the envelope and hands the original data to the receiver, which never has to know the envelope existed.

## Also known as

Envelope, message envelope. The SOAP Envelope and the CloudEvents specification are well-known standardized envelopes.

## Intent

Let systems that know nothing about the messaging infrastructure's requirements take part in a message exchange, by adding those requirements in a wrapping step on the way in and removing them in an unwrapping step on the way out.

## Problem

A regional grocery chain has a warehouse management system that was written fifteen years ago. Every five minutes it writes a stock-level report as a small JSON document. A new replenishment service at headquarters needs those reports, and the company's integration platform has rules for every message on it:

- Each message must carry a unique message ID, a type, a source, and a timestamp, so it can be routed, deduplicated, and audited.
- Messages crossing from a store network into headquarters must be signed, so the receiver can tell a real report from a forged one.
- Messages older than ten minutes must be discarded, because stale stock levels cause bad orders.

The warehouse system cannot be changed without a vendor engagement nobody wants to pay for. The replenishment service, for its part, should deal with stock levels, not with signatures and header formats. If each side handles the infrastructure's rules itself, the legacy system needs changes it cannot get and the new service gets cluttered with transport concerns. And when the platform changes its signing algorithm, every producer and consumer changes too.

## Context and forces

- **Infrastructure has requirements the application does not care about.** Routing headers, IDs, expiry, encryption, signatures.
- **Some participants cannot be changed.** Packaged and legacy applications produce what they produce.
- **Receivers want clean data.** Business code should not parse transport metadata.
- **Metadata and data have different owners.** The platform team owns headers and security; the business teams own payloads.
- **Layering helps.** Networks have shown for decades that [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(networking)) lets each layer add and remove its own header without understanding the layers above or below.
- **Each wrap is overhead.** Extra bytes, CPU for signing or encryption, and one more transformation step.

## Solution

Put a wrapper between the sending application and the channel, and an unwrapper between the channel and the receiving application. The wrapper takes the application data as an opaque payload, encodes it if necessary, and places it inside an envelope with the required headers. It may also encrypt or sign the payload. The messaging system routes and stores the envelope by its headers alone. The unwrapper verifies and decodes the envelope and passes the original payload to the receiver.

The participants are:

- **Source application**: produces data in its own format, unaware of the envelope.
- **Wrapper**: builds the envelope, assigns identifiers and timestamps, encodes, signs, or encrypts.
- **Envelope**: headers plus a body that holds the payload. Headers are what the infrastructure reads.
- **Messaging infrastructure**: channels, routers, and brokers that act on headers only.
- **Unwrapper**: validates the envelope (signature, expiry, version), decodes the payload, and delivers it.
- **Target application**: receives the original data.

The postal system is the natural analogy. You put a letter in an envelope and write an address on it; the postal service reads only the envelope, and the recipient throws the envelope away. Envelopes can also nest. A message wrapped in your platform's envelope may be wrapped again by a bridge to a partner's network, and unwrapped by the matching bridge on the far side.

Envelope Wrapper is a special kind of [Message Translator](../message-translator/), but it does not change the meaning or shape of the payload; it adds and removes a layer. That separates it from a [Content Enricher](../content-enricher/), which adds business data to the payload itself, and from a [Format Indicator](../format-indicator/), which is one header (often inside an envelope) that says what format the payload is in. A [Channel Adapter](../channel-adapter/) or [Messaging Gateway](../messaging-gateway/) is often where wrapping happens in practice.

## Structure

```mermaid
flowchart LR
    WMS[Warehouse system] -->|raw JSON| Wrap[Wrapper]
    Wrap -->|"envelope: id, type, source, time, signature + payload"| Channel[(Message channel)]
    Channel --> Router[Router reads headers]
    Router --> Unwrap[Unwrapper]
    Unwrap -->|raw JSON| Repl[Replenishment service]
```

The warehouse system emits its usual JSON. The wrapper adds the platform's headers and a signature. Everything in the middle, including routers and auditing, reads only the headers. The unwrapper verifies the signature and the age of the message, strips the envelope, and the replenishment service receives exactly the JSON the warehouse wrote.

## Example

The envelope below follows the shape of CloudEvents (`specversion`, `id`, `source`, `type`, `time`, `datacontenttype`), with two extension attributes for expiry and an HMAC signature. The payload is carried base64-encoded so that the signature covers the exact bytes the source produced.

```typescript
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

interface Envelope {
  specversion: "1.0";
  id: string;
  source: string;
  type: string;
  time: string;
  datacontenttype: string;
  expiresat: string;
  correlationid?: string;
  signature: string;     // hex HMAC-SHA256 over headers and payload
  data_base64: string;
}

interface WrapOptions {
  source: string;
  type: string;
  contentType: string;
  ttlMs: number;
  correlationId?: string;
}

class EnvelopeRejectedError extends Error {
  constructor(public readonly reason: "bad-signature" | "expired" | "unsupported-version", public readonly envelopeId: string) {
    super(`envelope ${envelopeId} rejected: ${reason}`);
    this.name = "EnvelopeRejectedError";
  }
}

function signingInput(e: Omit<Envelope, "signature">): string {
  // Fixed field order, so wrapper and unwrapper sign the same string.
  return [e.specversion, e.id, e.source, e.type, e.time, e.datacontenttype, e.expiresat, e.correlationid ?? "", e.data_base64].join("\n");
}

export class EnvelopeWrapper {
  constructor(private readonly signingKey: Buffer, private readonly now: () => Date = () => new Date()) {}

  wrap(payload: Uint8Array, options: WrapOptions): Envelope {
    const time = this.now();
    const unsigned = {
      specversion: "1.0" as const,
      id: randomUUID(),
      source: options.source,
      type: options.type,
      time: time.toISOString(),
      datacontenttype: options.contentType,
      expiresat: new Date(time.getTime() + options.ttlMs).toISOString(),
      correlationid: options.correlationId,
      data_base64: Buffer.from(payload).toString("base64"),
    };
    return { ...unsigned, signature: this.sign(unsigned) };
  }

  unwrap(envelope: Envelope): { payload: Buffer; contentType: string; type: string } {
    if (envelope.specversion !== "1.0") throw new EnvelopeRejectedError("unsupported-version", envelope.id);

    const { signature, ...unsigned } = envelope;
    const expected = Buffer.from(this.sign(unsigned), "hex");
    const actual = Buffer.from(signature, "hex");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      throw new EnvelopeRejectedError("bad-signature", envelope.id);
    }
    if (Date.parse(envelope.expiresat) <= this.now().getTime()) {
      throw new EnvelopeRejectedError("expired", envelope.id);
    }
    return { payload: Buffer.from(envelope.data_base64, "base64"), contentType: envelope.datacontenttype, type: envelope.type };
  }

  private sign(unsigned: Omit<Envelope, "signature">): string {
    return createHmac("sha256", this.signingKey).update(signingInput(unsigned)).digest("hex");
  }
}
```

On the store side, a small adapter picks up the legacy system's files and wraps them. On the headquarters side, the consumer unwraps before any business code runs:

```typescript
interface Channel {
  publish(topic: string, envelope: Envelope): Promise<void>;
  consume(topic: string, handler: (envelope: Envelope) => Promise<void>): void;
}

interface StockReport { storeId: string; takenAt: string; levels: { sku: string; onHand: number }[] }

declare const channel: Channel;
declare const signingKey: Buffer;
declare function readNewReportFiles(): AsyncIterable<{ storeId: string; bytes: Uint8Array }>;
declare function planReplenishment(report: StockReport): Promise<void>;
declare function quarantine(envelope: Envelope, reason: string): Promise<void>;

const wrapper = new EnvelopeWrapper(signingKey);

// Store side: the warehouse system is unchanged; the adapter adds the envelope.
for await (const file of readNewReportFiles()) {
  const envelope = wrapper.wrap(file.bytes, {
    source: `urn:store:${file.storeId}:wms`,
    type: "com.example.inventory.stock-report.v1",
    contentType: "application/json",
    ttlMs: 10 * 60_000,
  });
  await channel.publish("inventory.stock-reports", envelope);
}

// Headquarters side: business code sees a StockReport, never an envelope.
channel.consume("inventory.stock-reports", async (envelope) => {
  try {
    const { payload } = wrapper.unwrap(envelope);
    await planReplenishment(JSON.parse(payload.toString("utf8")) as StockReport);
  } catch (error) {
    if (error instanceof EnvelopeRejectedError) return quarantine(envelope, error.reason);
    throw error;
  }
});
```

The warehouse system did not change, and `planReplenishment` has no idea that signatures or expiry exist. When the platform rotates keys or switches algorithms, only the wrapper changes.

## When to use

- A legacy or packaged application must send or receive messages on infrastructure that requires headers, encoding, or security it cannot produce.
- You want routers, auditing, and monitoring to work from a standard set of headers, whatever the payload format.
- Messages cross a trust boundary and need a signature or encryption applied and checked in one consistent place.
- Payloads are binary or in a format the transport cannot carry directly, and need encoding.
- You bridge between messaging systems that use different envelope conventions.

## When to not use

- Your messaging product already supplies the headers you need as native message properties. Use those rather than building a second envelope inside the body.
- Every producer and consumer is modern code that can set headers itself through a shared library. A [Messaging Gateway](../messaging-gateway/) may be the cleaner seam.
- You need to change the payload's structure or meaning. That is a [Message Translator](../message-translator/) or [Content Enricher](../content-enricher/), not an envelope.
- The payload is very large. Wrapping does not help; store it elsewhere and send a reference with a [Claim Check](../claim-check/).
- Transport-level security, such as mutual TLS between all parties, already gives you the guarantees you were going to add per message.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Unchanged applications can join an exchange with strict requirements | Adds size, CPU, and a transformation step to every message |
| Infrastructure works from a standard set of headers | Wrapper and unwrapper must agree exactly on format and keys |
| Security and encoding are applied consistently in one place | Nested envelopes can make debugging and tracing harder |
| Receivers get clean data, free of transport concerns | Duplicates native broker features if applied without thought |
| Envelope format can evolve without touching payloads | Losing the envelope at unwrap time can drop useful metadata, such as the correlation ID |

The central tension is between separation and duplication. A clean envelope lets the platform and the business evolve independently, and that separation is what makes wrapping worthwhile for legacy systems and cross-boundary traffic. But every messaging product already has some envelope of its own, and wrapping an envelope inside another one you control should be a deliberate choice. Use the native headers where they suffice, and add your own layer only for what they cannot express, such as end-to-end signatures that survive a hop through a different broker.

## Implementation notes

- **Sign a canonical form.** JSON key order and whitespace are not stable. Sign a deterministic string, as above, or sign the encoded payload bytes plus a fixed header list.
- **Pass useful metadata through.** The unwrapper should hand the correlation ID and message ID to the receiver's logging context even though business code never sees the envelope. See [Correlation Identifier](../correlation-identifier/).
- **Version the envelope.** A `specversion` field lets you change the envelope without breaking old consumers.
- **Use a standard where you can.** CloudEvents defines attributes and bindings for HTTP, AMQP, Kafka, and others, so tooling on both sides already understands the envelope.
- **Check expiry on unwrap.** Wrapping is the natural place to set an expiry and unwrapping the natural place to enforce it (see [Message Expiration](../message-expiration/)).
- **Test round trips.** For every payload type, wrap then unwrap and compare bytes. Add a tampering test that flips one byte and expects `bad-signature`.

## Known uses

- SOAP messages, where an Envelope element contains an optional Header and a Body.
- CloudEvents, a Cloud Native Computing Foundation specification for describing event data in a common envelope across transports.
- Email under RFC 5322, where header fields such as From, To, and Message-ID wrap the message body and mail servers act on the headers.
- The TCP/IP protocol stack, where each layer wraps the data from the layer above with its own header.
- Messaging frameworks such as NServiceBus and MassTransit, which wrap application messages with their own headers for type, correlation, and conversation tracking.

## Related patterns

- [Message](../message/): the basic structure of header and body that an envelope formalizes.
- [Message Translator](../message-translator/): the general transformation pattern; an envelope wrapper is a translator that adds and removes a layer.
- [Format Indicator](../format-indicator/): the header that tells receivers how to read the payload, usually carried in the envelope.
- [Channel Adapter](../channel-adapter/): connects an application to a channel, and is a common place to wrap and unwrap.
- [Messaging Gateway](../messaging-gateway/): hides messaging from application code, including envelope handling.
- [Claim Check](../claim-check/): replaces a large payload with a reference; often combined with an envelope.
- [Content Enricher](../content-enricher/): adds business data to the payload itself rather than wrapping it.
- [Correlation Identifier](../correlation-identifier/): one of the most important headers an envelope carries.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The original catalog entry for Envelope Wrapper. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Envelope Wrapper", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EnvelopeWrapper.html>
- CloudEvents, "CloudEvents Specification", version 1.0. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- W3C, "SOAP Version 1.2 Part 1: Messaging Framework". <https://www.w3.org/TR/soap12-part1/>
- P. Resnick (editor), "Internet Message Format", RFC 5322, IETF, 2008. <https://www.rfc-editor.org/rfc/rfc5322>
- RabbitMQ documentation, "AMQP 0-9-1 Model Explained". <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia, "Encapsulation (networking)". <https://en.wikipedia.org/wiki/Encapsulation_(networking)>
- Wikipedia, "SOAP". <https://en.wikipedia.org/wiki/SOAP>
