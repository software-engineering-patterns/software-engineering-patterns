---
title: Published Language
slug: published-language
category: domain-driven-design
kind: pattern
summary: Exchange information between bounded contexts in a well-documented, shared language that every side translates into and out of, instead of in any one context's internal model.
aliases:
  - PL
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - integration
  - schemas
related:
  - open-host-service
  - anti-corruption-layer
  - conformist
  - canonical-data-model
  - context-map
  - tolerant-reader
  - domain-event
  - consumer-driven-contracts
---

# Published Language

## Summary

A Published Language is a documented, shared format for exchanging domain information between [Bounded Contexts](../bounded-context/). Each context keeps its own internal model and translates to and from the published language at its boundary. The language might be an industry standard such as iCalendar or HL7 FHIR, or one your organization defines and owns, such as a versioned set of event schemas. Either way, it is written down, versioned, and independent of any single team's code.

## Also known as

PL, mostly on [Context Map](../context-map/) diagrams, where it often appears beside OHS ([Open Host Service](../open-host-service/)).

## Intent

Give two or more bounded contexts a common medium of communication that is precise, documented, and stable, so that translation happens once per context into a known language rather than once per pair of contexts into each other's internal models.

## Problem

A logistics company runs three systems that care about shipments: the booking context where customers create shipments, the routing context that plans truck legs, and the billing context that invoices customers. Early on, booking simply serialized its `Shipment` class to JSON and posted it to the others. Routing and billing each wrote code to parse that JSON.

Then booking renamed `weight` to `grossWeightKg` during a refactoring. Routing broke at 2 a.m. Billing did not break, but silently started invoicing every shipment at zero weight, because its parser defaulted missing fields to zero. Nobody had written down what the message meant, which fields were required, or what units they used. The "integration format" was whatever booking's class happened to look like that week.

Now a fourth context, customs, needs shipment data, and an external partner wants it too. Copying booking's internal model to them would chain all four to one team's refactoring schedule. Asking each pair of systems to agree on their own format would create a web of formats that grows with the square of the number of systems.

## Context and forces

- **Internal models should evolve freely.** Each bounded context refines its model as it learns. Exposing that model directly makes every refactoring a cross-team event.
- **Translation is unavoidable.** Contexts have different models on purpose, so something must translate. The question is between what.
- **Pairwise formats do not scale.** With n contexts exchanging data, pairwise translations approach n squared. A shared hub language needs only one translation per context.
- **Ambiguity is costly.** Units, time zones, optionality, and identifier formats cause real defects when they are implied rather than stated.
- **Standards may already exist.** Many domains have mature interchange languages. Inventing your own when one exists wastes effort and limits partners.
- **A shared language is itself a dependency.** Changing it requires coordination with every participant, so it must change slowly and compatibly.

## Solution

Pick, or design, a well-documented shared language that can carry the domain information the contexts need to exchange, and have each context translate into and out of it at its boundary. The language has a home: a specification, a schema repository, or a standards document, owned by someone and versioned explicitly.

The participants are:

- **Published language**: the vocabulary, structure, and semantics of the exchanged information, written as a specification (JSON Schema, Protocol Buffers, Avro, XML Schema, an OpenAPI or AsyncAPI document, or an industry standard), with prose describing meaning, units, and invariants.
- **Owner**: the team or standards body that maintains the language and its version policy.
- **Producers**: contexts that translate from their internal model into the language when sending.
- **Consumers**: contexts that translate from the language into their internal model when receiving, often in an [Anti-Corruption Layer](../anti-corruption-layer/), or that adopt it directly as a [Conformist](../conformist/).
- **Validators and tooling**: generated types, runtime validation, compatibility checks, and documentation produced from the specification.

Published Language is about the language; [Open Host Service](../open-host-service/) is about the protocol (the operations and access). They are often combined: an open host service speaks a published language. But a published language also works without any service, for example as a file format exchanged in batches or as event payloads on a message broker.

It also differs from a [Canonical Data Model](../canonical-data-model/), the enterprise integration pattern of one data model that all applications in an organization map to. A canonical model often aims to cover the whole enterprise and tends to become a slow-moving, everything-for-everyone schema. A published language is scoped to a specific exchange between specific contexts, and there may be several of them.

## Structure

```mermaid
flowchart LR
    Booking["Booking context<br/>internal Shipment model"] -- translate out --> PL[("Published language<br/>shipment.booked v1<br/>schema + docs")]
    PL -- translate in --> Routing["Routing context<br/>Leg, Load"]
    PL -- translate in --> Billing["Billing context<br/>ChargeableItem"]
    PL -- translate in --> Customs["Customs context<br/>Declaration"]
    PL -- as-is --> Partner["External partner"]
```

The published language sits in the middle as a documented artifact, not as a running component. Booking translates its internal `Shipment` into a `shipment.booked` v1 message. Each consumer translates that message into its own model. When booking refactors, only booking's outbound translation changes. When the language itself needs to grow, its owner adds optional fields in a compatible way or publishes a new version alongside the old.

## Example

The booking team owns a small published language for shipment events. The specification lives in a shared package; the TypeScript types and a runtime validator are its code form. Real teams often generate both from JSON Schema or Protocol Buffers; this hand-written version shows what matters.

```typescript
// @acme/shipping-language: the published language, versioned independently of any service.
export const SHIPMENT_BOOKED_V1 = "com.acme.shipping.shipment.booked.v1" as const;

/** Weights are in kilograms; dimensions in centimeters; times are ISO 8601 UTC. */
export interface ShipmentBookedV1 {
  type: typeof SHIPMENT_BOOKED_V1;
  shipmentId: string;          // "SHP-" followed by 10 digits
  bookedAt: string;
  origin: { countryCode: string; postalCode: string };      // ISO 3166-1 alpha-2
  destination: { countryCode: string; postalCode: string };
  pieces: { grossWeightKg: number; lengthCm: number; widthCm: number; heightCm: number }[];
  declaredValue?: { amount: string; currency: string };     // decimal string, ISO 4217
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isPositive = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

export function parseShipmentBookedV1(input: unknown): ValidationResult<ShipmentBookedV1> {
  const errors: string[] = [];
  if (!isRecord(input)) return { ok: false, errors: ["message must be an object"] };
  if (input.type !== SHIPMENT_BOOKED_V1) errors.push(`unexpected type ${String(input.type)}`);
  if (typeof input.shipmentId !== "string" || !/^SHP-\d{10}$/.test(input.shipmentId)) errors.push("shipmentId is malformed");
  if (typeof input.bookedAt !== "string" || Number.isNaN(Date.parse(input.bookedAt))) errors.push("bookedAt must be ISO 8601");
  for (const end of ["origin", "destination"] as const) {
    const place = input[end];
    if (!isRecord(place) || typeof place.countryCode !== "string" || !/^[A-Z]{2}$/.test(place.countryCode)) {
      errors.push(`${end}.countryCode must be ISO 3166-1 alpha-2`);
    }
  }
  if (!Array.isArray(input.pieces) || input.pieces.length === 0) errors.push("pieces must be a non-empty array");
  else input.pieces.forEach((p: unknown, i) => {
    const piece = isRecord(p) ? p : undefined;
    if (!piece || !["grossWeightKg", "lengthCm", "widthCm", "heightCm"].every((k) => isPositive(piece[k]))) {
      errors.push(`pieces[${i}] needs positive weight and dimensions`);
    }
  });
  // Unknown extra fields are ignored on purpose, so the language can grow additively.
  return errors.length ? { ok: false, errors } : { ok: true, value: input as unknown as ShipmentBookedV1 };
}
```

The booking context translates out of its own model. Its internal `Shipment` uses pounds and inches because its customers are mostly in the United States; the published language does not care.

```typescript
import { SHIPMENT_BOOKED_V1, type ShipmentBookedV1 } from "@acme/shipping-language";

interface Parcel { weightLb: number; dimsIn: [number, number, number] }
interface Shipment {
  id: string;
  createdAt: Date;
  from: { country: string; zip: string };
  to: { country: string; zip: string };
  parcels: Parcel[];
  insuredValueCents?: number;
}

const LB_TO_KG = 0.45359237;
const IN_TO_CM = 2.54;
const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

export function toShipmentBookedV1(s: Shipment): ShipmentBookedV1 {
  return {
    type: SHIPMENT_BOOKED_V1,
    shipmentId: s.id,
    bookedAt: s.createdAt.toISOString(),
    origin: { countryCode: s.from.country, postalCode: s.from.zip },
    destination: { countryCode: s.to.country, postalCode: s.to.zip },
    pieces: s.parcels.map((p) => ({
      grossWeightKg: round(p.weightLb * LB_TO_KG),
      lengthCm: round(p.dimsIn[0] * IN_TO_CM, 1),
      widthCm: round(p.dimsIn[1] * IN_TO_CM, 1),
      heightCm: round(p.dimsIn[2] * IN_TO_CM, 1),
    })),
    ...(s.insuredValueCents !== undefined && {
      declaredValue: { amount: (s.insuredValueCents / 100).toFixed(2), currency: "USD" },
    }),
  };
}
```

The billing context translates in, to a model that only knows about chargeable weight.

```typescript
import { parseShipmentBookedV1 } from "@acme/shipping-language";

interface ChargeableItem { shipmentRef: string; chargeableKg: number; lane: string }

const VOLUMETRIC_DIVISOR = 5000; // cm³ per kg, a common carrier convention

export function onShipmentBooked(raw: unknown): ChargeableItem {
  const parsed = parseShipmentBookedV1(raw);
  if (!parsed.ok) throw new Error(`Rejected shipment.booked message: ${parsed.errors.join("; ")}`);
  const m = parsed.value;

  const chargeableKg = m.pieces.reduce((sum, p) => {
    const volumetric = (p.lengthCm * p.widthCm * p.heightCm) / VOLUMETRIC_DIVISOR;
    return sum + Math.max(p.grossWeightKg, volumetric);
  }, 0);

  return {
    shipmentRef: m.shipmentId,
    chargeableKg: Math.ceil(chargeableKg * 2) / 2, // bill in half-kilogram steps
    lane: `${m.origin.countryCode}-${m.destination.countryCode}`,
  };
}
```

If booking later switches internally to metric, only `toShipmentBookedV1` changes. If routing needs a hazardous-goods flag, the language owner adds an optional `dangerousGoods` field to v1, and consumers that ignore unknown fields keep working.

## When to use

- Several contexts, or external partners, exchange the same kind of information.
- You want producers to refactor their internal models without coordinating with every consumer.
- The meaning of the data (units, codes, time zones, optionality) has caused or could cause defects.
- An industry standard already exists for the exchange: calendars, healthcare records, financial messages, [electronic data interchange](https://en.wikipedia.org/wiki/Electronic_data_interchange).
- You publish [domain events](../domain-event/) that many consumers subscribe to, and those events need a durable contract.
- You expose an [Open Host Service](../open-host-service/) and need a precise description of its messages.

## When to not use

- Two contexts with one close-knit team and one integration point. A [Shared Kernel](../shared-kernel/) or a simple agreed format may be cheaper than a formal language.
- The domain is still volatile and nobody yet knows what the right concepts are. Formalizing too early freezes guesses.
- You are tempted to model the whole enterprise in one schema. That is a [Canonical Data Model](../canonical-data-model/), with its own costs; keep published languages scoped to real exchanges.
- The data is purely internal to one bounded context. Internal persistence formats need no publication.
- An existing standard fits but you would rather invent your own for comfort. Adopting the standard is usually cheaper in the long run.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Producers and consumers evolve their internal models independently | Every context pays for translation into and out of the language |
| Translations grow linearly with participants, not quadratically | The language becomes a shared dependency that changes slowly |
| Precise semantics (units, codes, optionality) reduce integration defects | Designing a good language takes domain expertise and care |
| Standard languages open the door to partners and off-the-shelf tools | Standards can be large, complex, and only partly relevant |
| Specifications enable generated types, validation, and documentation | Governance (ownership, review, versioning) adds process |

The central tension is between a language general enough to serve many participants and one specific enough to be precise. A language that tries to cover every use becomes a sprawling, vague schema; one that is too tightly fitted to a single producer is just that producer's internal model with a version number. Scope each published language to a clear exchange, write down semantics as carefully as syntax, and evolve it additively.

## Implementation notes

- **Write the semantics, not only the schema.** A schema says `grossWeightKg` is a number. The documentation must say it is gross, in kilograms, per piece, and greater than zero.
- **Version the language separately from services.** Package it on its own, with its own version number, ideally following [Semantic Versioning](../semantic-versioning/).
- **Prefer additive change.** Add optional fields; never repurpose an existing one. Consumers should read tolerantly (see [Tolerant Reader](../tolerant-reader/)).
- **Check compatibility automatically.** Schema registries for Avro, Protocol Buffers, or JSON Schema can reject incompatible changes at publish time. [Consumer-Driven Contracts](../consumer-driven-contracts/) add evidence of what consumers actually rely on.
- **Use envelopes for metadata.** Standards such as CloudEvents separate event metadata (type, source, time, id) from the domain payload, which keeps your language focused.
- **Keep translation at the edge.** Producers and consumers translate in a dedicated mapping module, never scattered through domain code.
- **Do not let a library become the language.** Shipping generated classes is convenient, but the specification, not the package, is the source of truth.

## Known uses

- iCalendar (RFC 5545) is a published language for calendar data that calendar applications from different vendors translate to and from.
- HL7 FHIR defines resources such as `Patient` and `Observation` as a published language for healthcare data exchange.
- ISO 20022 defines financial messages used by payment systems and banks worldwide.
- Electronic data interchange standards such as UN/EDIFACT and ANSI X12 have long served as published languages between trading partners.
- CloudEvents, a Cloud Native Computing Foundation specification, standardizes the envelope of event messages across platforms.

## Related patterns

- [Open Host Service](../open-host-service/): the protocol through which a context offers access; it typically speaks a published language.
- [Anti-Corruption Layer](../anti-corruption-layer/): where a consumer translates from the published language into its own model.
- [Conformist](../conformist/): a consumer that adopts the published language as its model; much safer when the language is a well-designed standard.
- [Canonical Data Model](../canonical-data-model/): an enterprise-wide shared model; a published language is narrower and scoped to particular exchanges.
- [Domain Event](../domain-event/): events crossing context boundaries are prime candidates for a published language.
- [Tolerant Reader](../tolerant-reader/): the consumer discipline that lets the language grow without breaking anyone.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): tests that reveal which parts of the language consumers depend on.
- [Context Map](../context-map/): where PL relationships are recorded.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 14, "Maintaining Model Integrity". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 3, "Context Maps", and chapter 13, "Integrating Bounded Contexts". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, chapter 4, "Integrating Bounded Contexts". <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Gregor Hohpe and Bobby Woolf, "Canonical Data Model", *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Microsoft, "Using domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- B. Desruisseaux (editor), "Internet Calendaring and Scheduling Core Object Specification (iCalendar)", RFC 5545, IETF, 2009. <https://www.rfc-editor.org/rfc/rfc5545>
- HL7, "FHIR". <https://hl7.org/fhir/>
- CloudEvents specification, Cloud Native Computing Foundation. <https://cloudevents.io/>
- Wikipedia, "ISO 20022". <https://en.wikipedia.org/wiki/ISO_20022>
