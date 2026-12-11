---
title: Message Translator
slug: message-translator
category: enterprise-integration
kind: pattern
summary: A filter between two systems that converts messages from one data format into another so that applications with different data models can exchange them.
aliases:
  - Transformer
  - Translator
tags:
  - messaging
  - transformation
  - integration
  - eip
related:
  - normalizer
  - canonical-data-model
  - content-enricher
  - content-filter
  - envelope-wrapper
  - messaging-mapper
  - adapter
  - anti-corruption-layer
---

# Message Translator

## Summary

A message translator sits between two applications and converts each message from the format the sender produces into the format the receiver expects. Neither application has to learn the other's data model, so each can keep its own vocabulary and evolve on its own schedule. It is the messaging equivalent of the object-oriented [Adapter](../adapter/), applied to data in flight rather than to method calls.

## Also known as

Transformer (the term Spring Integration and many integration platforms use), Translator. In extract, transform, load (ETL) tooling the same idea is simply called a transformation or mapping step.

## Intent

Let systems that use different data formats communicate through messaging, by placing a dedicated component between them that translates one format into the other.

## Problem

Your company runs an order management system that publishes an `OrderPlaced` event for every new order: JSON, camelCase field names, amounts as integer cents, timestamps in ISO 8601 with a time zone, and country codes in ISO 3166 alpha-2. You have just signed with a third-party logistics provider whose warehouse system accepts shipment requests over a message queue. Its documentation asks for snake_case fields, decimal amounts as strings with two digits, dates as `YYYYMMDD`, a three-letter country code, and a flat list of line items with its own SKU numbers.

The tempting shortcuts both hurt. You could change the order system to publish the logistics provider's format, but then the order system's event schema is dictated by one vendor, and the next vendor will want something else. Or you could ask the vendor to consume your format, which they will politely decline. A third option, doing the conversion inside the order system's publishing code, couples your core service to an external format and means a vendor change forces a release of your most critical system.

You need the conversion to live somewhere that neither side owns as part of its domain, where it can be tested, versioned, and replaced on its own.

## Context and forces

- **Each application has its own model, for good reasons.** Formats reflect history, vendors, and domain language. Forcing them to agree is usually impossible and often undesirable.
- **Integration should not leak into domain code.** Vendor field names and date formats do not belong in your order aggregate.
- **Formats differ at several levels at once.** Hohpe and Woolf describe layers of transformation: the transport protocol, the data representation (JSON versus XML versus fixed-width text, character encodings, compression), the data types (cents versus decimals, date formats, code lists), and the data structures (one nested order versus flat lines, one-to-many relationships).
- **Mappings change.** Vendors publish new versions, codes get added, and a translator that was correct last month may be wrong today.
- **Translation can fail.** Missing fields, unknown codes, and out-of-range values must be surfaced, not guessed at.
- **Many-to-many integration explodes.** With n systems each translating directly to each other, you need up to n×(n−1) translators.

## Solution

Put a translator, a filter in a [Pipes and Filters](../pipes-and-filters/) chain, between the sender's channel and the receiver's channel. It consumes a message in the source format, produces an equivalent message in the target format, and publishes it. Its only job is [data transformation](https://en.wikipedia.org/wiki/Data_transformation_(computing)): it does not decide where messages go (that is a [Message Router](../message-router/)) and it does not hold business rules.

The participants are:

- **Source channel and format**: the messages as the sender produces them.
- **Translator**: parses the source, validates what it needs, maps fields, converts types and codes, reshapes structures, and serializes the result.
- **Target channel and format**: the messages as the receiver expects them.
- **Reference data** (optional): code tables such as country codes or SKU cross-references the mapping needs.
- **Error channel**: where messages that cannot be translated go, usually an [Invalid Message Channel](../invalid-message-channel/).

Keep translators narrow and compose them. A chain of small translators, each handling one layer (decode, map types, reshape), is easier to test than one large one. Several specialized forms have their own catalog entries: an [Envelope Wrapper](../envelope-wrapper/) adds and removes transport wrappers, a [Content Enricher](../content-enricher/) adds data the source lacks, a [Content Filter](../content-filter/) removes data the target should not see, and a [Normalizer](../normalizer/) routes several incoming formats to matching translators so they all leave in one format.

To avoid the n×(n−1) problem, pair translators with a [Canonical Data Model](../canonical-data-model/): each system translates to and from one shared format, so n systems need about 2n translators.

## Structure

```mermaid
flowchart LR
    OMS[Order management] -->|OrderPlaced v3 JSON| A[(orders.events)]
    A --> T[Message Translator]
    REF[(SKU and country<br/>reference data)] -.-> T
    T -->|shipment_request| B[(3pl.shipment-requests)]
    T -->|untranslatable| E[(3pl.invalid)]
    B --> WMS[Logistics provider WMS]
```

The order system publishes its own event to its own channel and has no idea a logistics provider exists. The translator subscribes, looks up reference data, and publishes a shipment request in the provider's format. Messages it cannot translate go to an error channel with the reason attached. Swapping logistics providers means replacing one translator, not touching the order system.

## Example

Here are the two formats as TypeScript types. The source belongs to your domain; the target is copied from the vendor's documentation.

```typescript
// Source: our domain event.
interface OrderPlacedV3 {
  type: "OrderPlaced";
  version: 3;
  orderId: string;
  placedAt: string; // ISO 8601, e.g. "2026-03-14T09:26:53-05:00"
  customer: { name: string; email: string };
  shipTo: { line1: string; line2?: string; city: string; postalCode: string; country: string }; // alpha-2
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  currency: "USD" | "EUR" | "GBP";
}

// Target: the logistics provider's shipment request.
interface ShipmentRequest {
  client_ref: string;
  order_date: string; // YYYYMMDD
  consignee: { name: string; address: string[]; zip: string; city: string; country_iso3: string };
  items: { item_no: string; qty: number; declared_value: string }[];
  currency: string;
}
```

The translator is a pure function plus the reference data it needs. It returns a result instead of throwing, so the caller can send failures to the error channel with a precise reason.

```typescript
type TranslationResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: string };

interface ReferenceData {
  iso3For(alpha2: string): string | undefined;
  vendorItemFor(sku: string): string | undefined;
}

const formatCents = (cents: number): string => (cents / 100).toFixed(2);

function toVendorDate(iso: string): string | undefined {
  // Keep the calendar date as the customer saw it, not the UTC date.
  const match = /^(\d{4})-(\d{2})-(\d{2})T/.exec(iso);
  return match ? match[1] + match[2] + match[3] : undefined;
}

export function translateOrder(
  event: OrderPlacedV3,
  ref: ReferenceData,
): TranslationResult<ShipmentRequest> {
  const country = ref.iso3For(event.shipTo.country);
  if (!country) return { ok: false, reason: "unknown country " + event.shipTo.country };

  const orderDate = toVendorDate(event.placedAt);
  if (!orderDate) return { ok: false, reason: "unparseable placedAt " + event.placedAt };

  const items: ShipmentRequest["items"] = [];
  for (const line of event.lines) {
    const itemNo = ref.vendorItemFor(line.sku);
    if (!itemNo) return { ok: false, reason: "no vendor item for SKU " + line.sku };
    items.push({ item_no: itemNo, qty: line.quantity, declared_value: formatCents(line.unitPriceCents * line.quantity) });
  }

  const { line1, line2, city, postalCode } = event.shipTo;
  return {
    ok: true,
    value: {
      client_ref: event.orderId,
      order_date: orderDate,
      consignee: {
        name: event.customer.name,
        address: line2 ? [line1, line2] : [line1],
        zip: postalCode,
        city,
        country_iso3: country,
      },
      items,
      currency: event.currency,
    },
  };
}
```

Notice what the translator leaves out: the customer's email. The vendor does not need it, so a translator is a natural place to apply data minimization. (When removing data is the main job, that is a [Content Filter](../content-filter/).)

The messaging shell around the pure function is thin. It decodes, translates, and either publishes or rejects:

```typescript
interface Envelope { id: string; headers: Record<string, string>; body: string }

interface Channel {
  publish(envelope: Envelope): Promise<void>;
}

export function makeTranslatorHandler(ref: ReferenceData, out: Channel, invalid: Channel) {
  return async (incoming: Envelope): Promise<void> => {
    const event = JSON.parse(incoming.body) as OrderPlacedV3;
    if (event.type !== "OrderPlaced" || event.version !== 3) {
      await invalid.publish({ ...incoming, headers: { ...incoming.headers, "x-error": "unsupported type or version" } });
      return;
    }

    const result = translateOrder(event, ref);
    if (!result.ok) {
      await invalid.publish({ ...incoming, headers: { ...incoming.headers, "x-error": result.reason } });
      return;
    }

    await out.publish({
      id: incoming.id,
      headers: { "content-type": "application/json", "correlation-id": event.orderId },
      body: JSON.stringify(result.value),
    });
  };
}
```

Testing is where this structure pays off. `translateOrder` is a pure function, so you can feed it fixtures captured from production (with personal data scrubbed) and compare against expected vendor payloads, with no broker and no network.

## When to use

- Two applications must exchange data through messaging and use different formats, field names, types, or code lists.
- You integrate a third-party or legacy system whose format you cannot change.
- You want to keep vendor or legacy formats out of your domain model and your core services.
- Several systems need to talk to each other and you are introducing a [Canonical Data Model](../canonical-data-model/) to keep the number of mappings manageable.
- You need to strip or reshape data on its way out of a trust boundary.

## When to not use

- Both sides already share a format, or one of them can cheaply adopt the other's. A translator that copies fields one-to-one is pure overhead.
- The receiver can read the sender's format directly with a [Tolerant Reader](../tolerant-reader/) that ignores what it does not need.
- The conversion needs business decisions, workflow state, or calls to many services. That belongs in a service or [Process Manager](../process-manager/), not a translator.
- The real problem is that the two models mean different things, not that they are spelled differently. Protecting a domain from a foreign model's concepts is the job of an [Anti-Corruption Layer](../anti-corruption-layer/), which may contain translators but is a design boundary, not a pipe component.
- You are mapping between domain objects and messages inside one application. That is a [Messaging Mapper](../messaging-mapper/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Sender and receiver keep their own formats and evolve independently | Another component to deploy, monitor, and version |
| Vendor and legacy formats stay out of domain code | Mappings drift silently when either side changes its schema |
| Pure translation functions are easy to test with fixtures | Lossy translations can drop data that someone later needs |
| Composable: small translators chain into larger conversions | Long chains add latency and make debugging harder |
| A natural point for data minimization and format validation | Reference data (code tables) becomes a dependency with its own freshness problems |

The central tension is between independence and drift. A translator lets two systems disagree about format forever, which is exactly what you want when you cannot or should not make them agree. The price is that the translator encodes knowledge of both schemas, and when either changes, the translator must change too, often without anyone telling you. Keep translators small and pure, version the schemas they depend on, run contract tests (see [Consumer-Driven Contracts](../consumer-driven-contracts/)) against both sides, and send failures somewhere loud.

## Implementation notes

- **Separate parsing from mapping.** Decode bytes into a typed structure, then map typed structure to typed structure. Most bugs live in the mapping, and it is easiest to test when it is pure.
- **Validate the input you rely on.** In TypeScript, a cast after `JSON.parse` is a promise, not a check. Use a schema validator such as JSON Schema or a runtime type library at the boundary.
- **Fail loudly and specifically.** Route untranslatable messages to an error channel with a reason header. Never fill in defaults for missing required data.
- **Keep identity.** Carry message and correlation identifiers across the translation so you can trace a vendor's shipment request back to your order (see [Correlation Identifier](../correlation-identifier/)).
- **Version explicitly.** Include a type and version in the message or a [Format Indicator](../format-indicator/) so the translator knows which mapping applies, and run old and new mappings side by side during migrations.
- **Mind numeric types.** Floating-point money and time-zone conversions are the classic translation bugs. Keep money in integer minor units until the last step, and decide deliberately which calendar date a timestamp maps to.
- **Prefer declarative mappings for simple cases.** XSLT, JSONata, or a mapping table can be easier for non-developers to review. Fall back to code when the mapping has logic.

## Known uses

- Apache Camel implements Message Translator through processors, beans, and data formats for JSON, XML, CSV, and more.
- Spring Integration's transformers convert payloads between objects, JSON, XML, and maps.
- XSLT was designed to transform XML documents and has been the workhorse of XML-based integration for decades.
- Integration platforms and enterprise service buses (MuleSoft, Azure Logic Apps, Boomi) center their tooling on visual data mappers that are message translators.
- Electronic data interchange (EDI) gateways translate between X12 or EDIFACT documents and internal formats.

## Related patterns

- [Normalizer](../normalizer/): routes many incoming formats to the right translator so they all emerge in one format.
- [Canonical Data Model](../canonical-data-model/): a shared format that keeps the number of translators linear in the number of systems.
- [Content Enricher](../content-enricher/): a translator that adds data the source did not include.
- [Content Filter](../content-filter/): a translator that removes or flattens data.
- [Envelope Wrapper](../envelope-wrapper/): wraps and unwraps transport-level headers and encryption around a message.
- [Messaging Mapper](../messaging-mapper/): maps between domain objects and messages inside an endpoint, rather than between two message formats in flight.
- [Adapter](../adapter/): the object-oriented counterpart that converts one interface into another.
- [Anti-Corruption Layer](../anti-corruption-layer/): the domain-driven design boundary that often uses translators to keep a foreign model out.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 3 introduces Message Translator; chapter 8, "Message Transformation", covers its variants.
- Gregor Hohpe and Bobby Woolf, "Message Translator", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Spring Integration reference documentation, "Transformer". <https://docs.spring.io/spring-integration/reference/transformer.html>
- Apache Camel documentation, "Enterprise Integration Patterns". <https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Chapter 14 describes the Anti-Corruption Layer and its use of translators.
- Martin Fowler, "TolerantReader", martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- JSON Schema. <https://json-schema.org/>
- Wikipedia, "Data transformation (computing)". <https://en.wikipedia.org/wiki/Data_transformation_(computing)>
- Wikipedia, "Data mapping". <https://en.wikipedia.org/wiki/Data_mapping>
