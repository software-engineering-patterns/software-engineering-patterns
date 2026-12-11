---
title: Normalizer
slug: normalizer
category: enterprise-integration
kind: pattern
summary: Route each incoming message to a translator chosen by its format, so that semantically equivalent messages arriving in different shapes all leave in one common format.
aliases: []
tags:
  - messaging
  - message-transformation
  - data-formats
  - integration
related:
  - message-translator
  - canonical-data-model
  - content-based-router
  - format-indicator
  - datatype-channel
  - invalid-message-channel
  - anti-corruption-layer
  - tolerant-reader
---

# Normalizer

## Summary

A Normalizer accepts messages that mean the same thing but arrive in different formats, detects which format each one uses, and hands it to the matching translator. Every translator produces the same output format, so everything downstream sees one shape. It is a [Content-Based Router](../content-based-router/) followed by a set of [Message Translators](../message-translator/), packaged as a single component.

## Intent

Let a system receive the same kind of business message from many sources, each with its own format, while the rest of the system deals with exactly one format.

## Problem

Consider a logistics company that tracks parcels shipped through several carriers. Each carrier pushes tracking updates to a [webhook](https://en.wikipedia.org/wiki/Webhook) endpoint, and each one speaks its own dialect:

- Carrier A sends JSON with `trackingNumber`, an [ISO 8601](https://en.wikipedia.org/wiki/ISO_8601) timestamp, and status codes like `"OUT_FOR_DELIVERY"`.
- Carrier B sends JSON with `awb` (air waybill), a Unix timestamp in seconds, and numeric status codes where `30` means "in transit".
- Carrier C, an older regional partner, uploads semicolon-separated text lines with a local date format and a free-text status column.

All three describe the same event: "parcel X reached status Y at time Z, at location L". Yet if each format flows straight into the tracking service, the customer notification service, and the delivery analytics pipeline, each of those consumers grows three parsing branches. Adding a fourth carrier means changing all of them. Worse, the branches drift apart: analytics maps carrier B's code `35` to "delayed" while notifications treat it as "in transit", and customers get emails that contradict the dashboard.

What you want is one place where "a carrier tracking update in whatever format" becomes "a tracking event in our format".

## Context and forces

- **Sources are outside your control.** Partners, acquired systems, and vendors each have their own formats and will not change them for you.
- **The meaning is shared, the syntax is not.** The messages carry the same business facts, so a common representation is possible.
- **Consumers should not know about sources.** A consumer that must recognize every source format couples itself to every partner.
- **New sources arrive over time.** Adding one should be a local change.
- **Format detection is not always trivial.** Sometimes a header, endpoint, or channel identifies the format; sometimes you must sniff the content.
- **Unrecognized input must go somewhere.** Silently dropping or half-parsing a message is worse than rejecting it loudly.

## Solution

Put a Normalizer at the entry point for this kind of message. It has two parts that work together:

- **Format detector (router)**: examines each incoming message and decides which format it is in. It may use a header such as a [Format Indicator](../format-indicator/), the channel or endpoint the message arrived on, or the content itself (a root element, a field name, a magic prefix).
- **Translators**: one per source format, each converting that format into the common output format. Each translator knows exactly one dialect.

Everything the translators produce goes to a single output channel. Messages the detector cannot classify, or that a translator cannot parse, go to an [Invalid Message Channel](../invalid-message-channel/) for inspection.

The output format is usually a [Canonical Data Model](../canonical-data-model/) message, though it does not have to be. The distinction matters: the Canonical Data Model is the agreed target format shared across many integrations, while the Normalizer is the mechanism that converts many variants of one message type into a single format. You can normalize into a format that is private to one consumer.

Compare the neighbors. A plain Message Translator converts one known format into another. A Content-Based Router chooses a destination without changing the message. The Normalizer combines them, and its defining feature is the many-to-one shape: many input formats, one output format, for one kind of message.

## Structure

```mermaid
flowchart LR
    IN[Incoming tracking updates] --> D{Format detector}
    D -->|carrier A JSON| TA[Translator A]
    D -->|carrier B JSON| TB[Translator B]
    D -->|carrier C text| TC[Translator C]
    D -->|unknown| INV[Invalid message channel]
    TA --> OUT[Normalized TrackingEvent channel]
    TB --> OUT
    TC --> OUT
```

The detector sits in front of the translators and never changes a message; it only classifies. Each translator handles one source and emits the common format. Downstream consumers subscribe to the single output channel and never see a carrier-specific message. Adding a carrier means adding one translator and one detection rule.

## Example

This TypeScript Normalizer handles the three carrier formats from the problem. The detection rules use the webhook source header when present and fall back to sniffing the content. Each translator is a small object with a `canHandle` check and a `translate` function, so adding a carrier is a matter of adding an entry to the list.

```typescript
export type TrackingStatus = "label-created" | "in-transit" | "out-for-delivery" | "delivered" | "exception";

export interface TrackingEvent {
  carrier: "carrier-a" | "carrier-b" | "carrier-c";
  trackingNumber: string;
  status: TrackingStatus;
  occurredAt: string; // ISO 8601, UTC
  location?: string;
}

export interface RawMessage {
  headers: Record<string, string | undefined>;
  body: string;
}

interface FormatTranslator {
  readonly name: TrackingEvent["carrier"];
  canHandle(message: RawMessage): boolean;
  translate(message: RawMessage): TrackingEvent[];
}

class UnparseableMessageError extends Error {}

const carrierA: FormatTranslator = {
  name: "carrier-a",
  canHandle: (m) => m.headers["x-source"] === "carrier-a" || m.body.includes('"trackingNumber"'),
  translate(m) {
    const data = JSON.parse(m.body) as { trackingNumber: string; status: string; timestamp: string; city?: string };
    const statuses: Record<string, TrackingStatus> = {
      LABEL_CREATED: "label-created",
      IN_TRANSIT: "in-transit",
      OUT_FOR_DELIVERY: "out-for-delivery",
      DELIVERED: "delivered",
    };
    return [{
      carrier: "carrier-a",
      trackingNumber: data.trackingNumber,
      status: statuses[data.status] ?? "exception",
      occurredAt: new Date(data.timestamp).toISOString(),
      location: data.city,
    }];
  },
};

const carrierB: FormatTranslator = {
  name: "carrier-b",
  canHandle: (m) => m.headers["x-source"] === "carrier-b" || m.body.includes('"awb"'),
  translate(m) {
    const data = JSON.parse(m.body) as { awb: string; code: number; ts: number; hub?: string };
    const status: TrackingStatus =
      data.code === 10 ? "label-created"
      : data.code === 30 ? "in-transit"
      : data.code === 40 ? "out-for-delivery"
      : data.code === 50 ? "delivered"
      : "exception";
    return [{
      carrier: "carrier-b",
      trackingNumber: data.awb,
      status,
      occurredAt: new Date(data.ts * 1000).toISOString(),
      location: data.hub,
    }];
  },
};

const carrierC: FormatTranslator = {
  name: "carrier-c",
  canHandle: (m) => m.headers["x-source"] === "carrier-c" || /^[A-Z0-9]+;\d{2}\.\d{2}\.\d{4}/.test(m.body),
  translate(m) {
    // One update per line: TRACKING;DD.MM.YYYY HH:MM;STATUS TEXT;DEPOT
    return m.body.trim().split("\n").map((line) => {
      const [trackingNumber, when, statusText, depot] = line.split(";");
      const match = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/.exec(when ?? "");
      if (!trackingNumber || !match || !statusText) throw new UnparseableMessageError(`Bad line: ${line}`);
      const [, dd, mm, yyyy, hh, min] = match;
      const text = statusText.toLowerCase();
      const status: TrackingStatus =
        text.includes("zugestellt") || text.includes("delivered") ? "delivered"
        : text.includes("zustellung") ? "out-for-delivery"
        : text.includes("transit") ? "in-transit"
        : "exception";
      return {
        carrier: "carrier-c" as const,
        trackingNumber,
        status,
        occurredAt: new Date(Date.UTC(+yyyy, +mm - 1, +dd, +hh, +min)).toISOString(),
        location: depot?.trim() || undefined,
      };
    });
  },
};

export class TrackingNormalizer {
  constructor(
    private readonly translators: readonly FormatTranslator[],
    private readonly publish: (event: TrackingEvent) => Promise<void>,
    private readonly reject: (message: RawMessage, reason: string) => Promise<void>,
  ) {}

  async handle(message: RawMessage): Promise<void> {
    const translator = this.translators.find((t) => t.canHandle(message));
    if (!translator) {
      await this.reject(message, "unrecognized format");
      return;
    }
    let events: TrackingEvent[];
    try {
      events = translator.translate(message);
    } catch (error) {
      await this.reject(message, `${translator.name}: ${(error as Error).message}`);
      return;
    }
    for (const event of events) await this.publish(event);
  }
}
```

Wiring it up takes the list of translators and two channels:

```typescript
const normalizer = new TrackingNormalizer(
  [carrierA, carrierB, carrierC],
  (event) => broker.send("tracking.events", JSON.stringify(event)),
  (message, reason) => broker.send("tracking.invalid", JSON.stringify({ reason, message })),
);

await normalizer.handle({
  headers: { "x-source": "carrier-b" },
  body: '{"awb":"7781200045","code":30,"ts":1765440000,"hub":"Leipzig"}',
});

declare const broker: { send(channel: string, body: string): Promise<void> };
```

Notice that the source header wins over sniffing. Content sniffing is a fallback, and the order of the list matters when two sniffers could match. Carrier C's translator also shows that a Normalizer may split one input into several output messages, which is common with batch formats. (Carrier C's local timestamps are treated as UTC here for brevity; a real translator would apply the partner's time zone.)

## When to use

- Several sources send the same kind of business message in different formats, and you cannot make them agree.
- You integrate partners, acquired companies, or vendor products, and new ones appear over time.
- Several consumers would otherwise each parse every source format.
- You are adopting a [Canonical Data Model](../canonical-data-model/) and need a place to convert legacy formats into it.
- You need one place to enforce consistent semantics, such as mapping status codes or time zones identically for everyone.

## When to not use

- There is only one source format. A single [Message Translator](../message-translator/) is enough.
- The messages are not semantically equivalent. Forcing an order and an invoice into one schema produces a vague union type that helps nobody. Use separate channels and a [Datatype Channel](../datatype-channel/) per type.
- Sources differ only in optional fields that a [Tolerant Reader](../tolerant-reader/) can ignore.
- Consumers genuinely need source-specific detail that the common format would discard, such as a carrier's proprietary diagnostic fields. Normalize the common core and pass the original along, or let that consumer read the raw feed.
- Each source already has its own channel and you control both ends. A translator on each channel is simpler than a router plus translators.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Consumers see one format and stay unaware of sources | The common format can lose source-specific detail |
| Adding a source is a local change: one translator, one rule | Content sniffing can misclassify messages when formats look alike |
| One place to enforce semantic mapping (codes, units, time zones) | Becomes a bottleneck and a coordination point if every team edits it |
| Unrecognized input fails visibly in one place | Translators silently mapping unknown values to defaults can hide data quality problems |
| Easy to test: each translator is a pure function with sample inputs | Changes to the common format ripple through every translator |

The central tension is between uniformity and fidelity. The more aggressively you normalize, the simpler consumers become, and the more source nuance you discard. Choose the output format by what consumers actually need, keep a raw copy of the original (or a reference to it) for diagnosis, and route anything you cannot map with confidence to an explicit exception status or the invalid channel instead of guessing.

## Implementation notes

- **Prefer explicit format identification.** Separate endpoints per source, a source header, or a [Format Indicator](../format-indicator/) beat content sniffing. Sniff only as a fallback, and make the rules mutually exclusive.
- **Keep translators pure.** A translator that only converts data is easy to unit test with recorded sample messages from each source. Store those samples in the repository as fixtures.
- **Count unknown values.** Mapping an unrecognized status code to `"exception"` is reasonable, but emit a metric when it happens, or a partner's new code will go unnoticed for months.
- **Preserve provenance.** Carry the source name and original message ID in the normalized output so that support staff can trace a strange event back to its raw input.
- **Normalize at the edge.** Put the Normalizer as close to the entry point as possible, in the same spirit as an [Anti-Corruption Layer](../anti-corruption-layer/), so foreign formats never leak inward.
- **Version the output.** When the common format changes, publish the new version alongside the old one until consumers migrate.

## Known uses

- Apache Camel documents the Normalizer EIP as a Content-Based Router combined with Message Translators, using its routing and transformation building blocks.
- Integration platforms such as MuleSoft Anypoint, Azure Logic Apps, and Spring Integration commonly implement normalization as a router step followed by per-format transformers.
- Electronic Data Interchange (EDI) gateways routinely normalize partner documents in formats such as ANSI X12, EDIFACT, and partner-specific flat files into an internal format before passing them to enterprise resource planning systems.
- Payment and banking hubs normalize legacy message formats into ISO 20022 representations during migration programs.

## Related patterns

- [Message Translator](../message-translator/): converts one format to another; a Normalizer contains one translator per source format.
- [Content-Based Router](../content-based-router/): chooses a destination by content; the Normalizer's detector is one.
- [Canonical Data Model](../canonical-data-model/): the shared target format a Normalizer often produces.
- [Format Indicator](../format-indicator/): a field or header that tells the detector which format it has, avoiding guesswork.
- [Datatype Channel](../datatype-channel/): one channel per message type; normalization happens within a type, not across types.
- [Invalid Message Channel](../invalid-message-channel/): where messages go when no translator accepts them.
- [Anti-Corruption Layer](../anti-corruption-layer/): a domain-driven design boundary that translates foreign models; a Normalizer is often its messaging-side implementation.
- [Tolerant Reader](../tolerant-reader/): absorbs minor variations without a translator; use it when formats differ only slightly.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 8, "Message Transformation", introduces Normalizer.
- Gregor Hohpe and Bobby Woolf, "Normalizer", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Normalizer.html>
- Gregor Hohpe and Bobby Woolf, "Message Translator", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Apache Camel documentation, "Normalizer". <https://camel.apache.org/components/latest/eips/normalizer.html>
- Spring Integration reference documentation, "Transformer". <https://docs.spring.io/spring-integration/reference/transformer.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Chapter 14 covers the Anti-Corruption Layer.
- Martin Fowler, "TolerantReader", martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia, "Data mapping". <https://en.wikipedia.org/wiki/Data_mapping>
- Wikipedia, "Electronic Data Interchange". <https://en.wikipedia.org/wiki/Electronic_Data_Interchange>
