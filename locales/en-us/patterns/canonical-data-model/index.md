---
title: Canonical Data Model
slug: canonical-data-model
category: enterprise-integration
kind: pattern
summary: Define one application-independent data format for the messages exchanged between systems, so each system translates only to and from that format instead of to every other system's format.
aliases:
  - Canonical Model
  - Common Data Model
  - Enterprise Data Model
tags:
  - messaging
  - message-transformation
  - data-modeling
  - integration
related:
  - normalizer
  - message-translator
  - bounded-context
  - published-language
  - anti-corruption-layer
  - tolerant-reader
  - consumer-driven-contracts
  - message-bus
---

# Canonical Data Model

## Summary

A Canonical Data Model is a shared, application-independent format for the data that systems exchange. Each application translates between its own internal model and the canonical one, and never directly into another application's format. With N applications you need about 2N translators instead of up to N × (N − 1), and adding an application means writing translators for one format, not for everyone else's.

## Also known as

Canonical model, common data model, enterprise data model (when it is scoped to a whole organization), common information model.

## Intent

Minimize dependencies between integrated applications that use different data formats, by introducing an intermediate format that all of them agree on and that none of them owns.

## Problem

A mid-sized retailer runs an online shop, a point-of-sale system in its stores, a warehouse management system, an [enterprise resource planning](https://en.wikipedia.org/wiki/Enterprise_resource_planning) (ERP) system for finance, and a customer relationship management (CRM) tool. Each one has its own notion of an order. The shop stores prices as decimal strings with a currency field. The point-of-sale system uses integer cents and assumes euros. The ERP has a header-and-lines structure with its own customer numbers. The warehouse cares about SKUs and quantities and nothing about prices.

The first integrations were built point to point. The shop sends orders to the ERP in the ERP's format and to the warehouse in the warehouse's format. The point-of-sale system does the same, with its own pair of translators. Then the CRM wants orders from both channels, so two more translators appear. Five systems that all exchange orders could need up to 20 directed translations, and every format change in one system ripples into every translator that touches it. When the ERP is replaced, the team discovers eleven pieces of code that produce ERP-format messages, owned by four teams.

The translation logic is not hard. The problem is its shape: a mesh of pairwise dependencies where each system's internal model leaks into everybody else's integration code.

## Context and forces

- **Applications keep their own models.** Packaged software, legacy systems, and acquired products will not adopt a common internal model, and they should not have to.
- **Pairwise translation scales badly.** The number of possible translators grows with the square of the number of applications.
- **Replacing a system should be local.** You want to swap the ERP without rewriting every integration that touches it.
- **A shared format is a shared contract.** Everyone depends on it, so changing it is expensive and needs governance.
- **Agreement is hard.** Different departments genuinely mean different things by "customer" or "order". A model that tries to satisfy all of them can become huge and vague.
- **Extra hops cost something.** Two translations instead of one adds processing time and another place for bugs.

## Solution

Design a data format, independent of any participating application, for each kind of business message that crosses system boundaries: `Order`, `Customer`, `Shipment`, and so on. Publish it as a schema with clear semantics: units, currencies, time zones, identifier schemes, required and optional fields. Every application that sends a message translates from its internal model into the canonical format; every application that receives one translates from the canonical format into its internal model. The messaging infrastructure, routers, and shared services only ever see canonical messages.

The participants are:

- **Canonical schema**: the agreed message formats, versioned and documented, often expressed in JSON Schema, Apache Avro, Protocol Buffers, or XML Schema.
- **Application translators**: one inbound and one outbound [Message Translator](../message-translator/) per application and message type, usually living in or next to the application's [Channel Adapter](../channel-adapter/).
- **Normalizers**: where several legacy formats feed the same canonical message, a [Normalizer](../normalizer/) converts them all.
- **Governance**: an owner and a change process for the schema, because every participant depends on it.

The canonical model is a data exchange format, not a database schema and not the internal domain model of any service. Keep that distinction sharp. Applications should never be forced to use canonical types internally; the point is that their internal types stay theirs.

It also helps to separate this pattern from its neighbors. A Normalizer is a mechanism that turns many formats of one message into a single format; the Canonical Data Model is the agreed format itself. A [Published Language](../published-language/), from domain-driven design, is a well-documented shared language used between bounded contexts, and a canonical model is one way to provide it. A [Shared Kernel](../shared-kernel/) shares actual model code between two teams; a canonical model shares only the wire format.

## Structure

```mermaid
flowchart LR
    SHOP[Online shop] -- shop to canonical --> BUS((Canonical Order messages))
    POS[Point of sale] -- POS to canonical --> BUS
    BUS -- canonical to ERP --> ERP[ERP]
    BUS -- canonical to WMS --> WMS[Warehouse]
    BUS -- canonical to CRM --> CRM[CRM]
```

Each edge is a translator owned by the application on that side. The center carries only canonical messages. Replacing the ERP means writing one new canonical-to-ERP translator; the shop, the point-of-sale system, the warehouse, and the CRM are untouched. Adding a mobile app as a new order source means one app-to-canonical translator, and every existing consumer receives its orders for free.

## Example

This TypeScript example defines version 2 of a canonical `Order` message, with explicit units and identifier schemes, and a runtime validator at the boundary. Then it shows the online shop's outbound translator and the ERP's inbound translator. The two applications never reference each other's types.

```typescript
// canonical/order.v2.ts: published by the integration team, consumed by everyone.
export interface CanonicalMoney {
  amountMinor: number;   // integer minor units, for example cents
  currency: string;      // ISO 4217 code, for example "EUR"
}

export interface CanonicalOrderLine {
  sku: string;           // global SKU from the product information system
  quantity: number;
  unitPrice: CanonicalMoney;
}

export interface CanonicalOrderV2 {
  schema: "com.example.order/v2";
  orderId: string;       // globally unique, assigned by the sales channel
  channel: "web" | "store" | "mobile";
  customerId: string;    // golden customer ID from the master data service
  placedAt: string;      // ISO 8601 in UTC
  lines: CanonicalOrderLine[];
  total: CanonicalMoney;
}

export function assertCanonicalOrder(value: unknown): asserts value is CanonicalOrderV2 {
  const o = value as Partial<CanonicalOrderV2>;
  const problems: string[] = [];
  if (o.schema !== "com.example.order/v2") problems.push("schema");
  if (typeof o.orderId !== "string" || o.orderId.length === 0) problems.push("orderId");
  if (typeof o.customerId !== "string") problems.push("customerId");
  if (typeof o.placedAt !== "string" || !o.placedAt.endsWith("Z")) problems.push("placedAt must be UTC");
  if (!Array.isArray(o.lines) || o.lines.length === 0) problems.push("lines");
  for (const line of o.lines ?? []) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) problems.push(`quantity for ${line.sku}`);
    if (!Number.isInteger(line.unitPrice.amountMinor)) problems.push(`unitPrice for ${line.sku}`);
  }
  if (problems.length > 0) throw new Error(`Invalid canonical order: ${problems.join(", ")}`);
}
```

The shop's internal model uses decimal strings and its own customer numbers. Its outbound translator owns that conversion:

```typescript
// shop/integration/to-canonical.ts
import type { CanonicalOrderV2 } from "../../canonical/order.v2";
import { assertCanonicalOrder } from "../../canonical/order.v2";

interface ShopOrder {
  id: string;
  webCustomerId: number;
  createdAt: Date;
  currency: "EUR" | "USD";
  items: { productCode: string; qty: number; price: string }[];
}

const toMinor = (decimal: string): number => Math.round(Number.parseFloat(decimal) * 100);

export function shopOrderToCanonical(
  order: ShopOrder,
  resolveCustomer: (webCustomerId: number) => string,
): CanonicalOrderV2 {
  const lines = order.items.map((item) => ({
    sku: item.productCode,
    quantity: item.qty,
    unitPrice: { amountMinor: toMinor(item.price), currency: order.currency },
  }));
  const canonical: CanonicalOrderV2 = {
    schema: "com.example.order/v2",
    orderId: `web-${order.id}`,
    channel: "web",
    customerId: resolveCustomer(order.webCustomerId),
    placedAt: order.createdAt.toISOString(),
    lines,
    total: {
      amountMinor: lines.reduce((sum, l) => sum + l.unitPrice.amountMinor * l.quantity, 0),
      currency: order.currency,
    },
  };
  assertCanonicalOrder(canonical); // fail at the sender, not at five receivers
  return canonical;
}
```

The ERP's inbound translator knows only the canonical format and the ERP's own document layout:

```typescript
// erp/integration/from-canonical.ts
import type { CanonicalOrderV2 } from "../../canonical/order.v2";
import { assertCanonicalOrder } from "../../canonical/order.v2";

interface ErpSalesDocument {
  docType: "SO";
  externalRef: string;
  debtor: string;
  postingDate: string; // YYYY-MM-DD
  currency: string;
  positions: { posNo: number; material: string; qty: number; netValue: number }[];
}

export function canonicalToErp(message: unknown, debtorFor: (customerId: string) => string): ErpSalesDocument {
  assertCanonicalOrder(message);
  return {
    docType: "SO",
    externalRef: message.orderId,
    debtor: debtorFor(message.customerId),
    postingDate: message.placedAt.slice(0, 10),
    currency: message.total.currency,
    positions: message.lines.map((line, index) => ({
      posNo: (index + 1) * 10,
      material: line.sku,
      qty: line.quantity,
      netValue: (line.unitPrice.amountMinor * line.quantity) / 100,
    })),
  };
}
```

Two details carry most of the value. The canonical schema states its units and identifier schemes explicitly (minor units, [ISO 4217](https://en.wikipedia.org/wiki/ISO_4217) currency codes, UTC timestamps, a master-data customer ID), which removes the silent disagreements that pairwise integrations accumulate. And both sides validate at the boundary, so a malformed message is caught where it was produced. The `schema` field acts as a version marker, so a v3 can be introduced alongside v2.

## When to use

- Several applications exchange the same kinds of business data, and the number of point-to-point translations is growing.
- You expect to replace or add applications over time, and want each change to stay local.
- You run shared integration services (routing, auditing, analytics) that should understand one format instead of many.
- Different systems disagree on units, identifiers, or time zones, and you need one authoritative definition at the boundary.
- You publish data to external partners and want a stable contract decoupled from your internal systems.

## When to not use

- Only two or three systems exchange data. Direct translators are simpler and the canonical layer adds hops for no gain.
- You are tempted to make the canonical model the internal model of every service. That turns a wire format into a distributed monolith; keep internal models separate.
- The participating domains mean genuinely different things by the same word, and forcing one definition would erase distinctions that matter. Model separate [Bounded Contexts](../bounded-context/) with explicit translation instead.
- You cannot staff governance for it. A canonical model with no owner decays into a dumping ground of optional fields.
- Teams need to evolve their contracts independently and quickly. Narrow, consumer-specific contracts checked with [Consumer-Driven Contracts](../consumer-driven-contracts/) may serve you better.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Translators grow linearly with the number of applications, not quadratically | Every message is translated twice, adding latency and code |
| Replacing or adding an application is a local change | The model becomes a shared dependency that is slow to change |
| One authoritative definition of units, identifiers, and semantics | Enterprise-wide models tend to bloat into vague, mostly optional structures |
| Shared infrastructure handles one format | Requires governance, versioning, and an owner |
| Natural foundation for external partner contracts | Can mask genuine semantic differences between domains |

The central tension is scope. A canonical model for one well-understood message type shared by a handful of systems is cheap and pays for itself quickly. An enterprise-wide canonical model that tries to describe every concept for every department tends to become the slowest-moving artifact in the company, with every change requiring sign-off from teams that do not care about it. Domain-driven design's critique of the "enterprise data model" applies here: meaning varies by context. The practical answer is to keep canonical models small, scoped to a domain or a [Message Bus](../message-bus/), versioned, and limited to what actually crosses boundaries.

## Implementation notes

- **Start from real messages, not an ideal model.** Define the canonical format from what systems actually exchange today, then grow it. A top-down model of "everything about a customer" rarely survives contact with integration work.
- **State semantics, not just structure.** A field named `amount` is useless without its unit, currency, and rounding rule. Document them in the schema.
- **Version deliberately.** Add optional fields in compatible versions; introduce a new major version for breaking changes and run both until consumers migrate. A schema registry helps enforce compatibility rules.
- **Make readers tolerant.** Consumers should ignore unknown fields, in the style of a [Tolerant Reader](../tolerant-reader/), so that additive changes do not break them.
- **Own translators with the application.** The team that knows the application's model should own its translators, often inside an [Anti-Corruption Layer](../anti-corruption-layer/). A central team that writes every translator becomes a bottleneck.
- **Keep master data references explicit.** Decide which system's identifiers the canonical model uses, and provide lookup services to translate local IDs.
- **Test with shared fixtures.** Publish example canonical messages with the schema, and run every translator against them in each application's test suite.

## Known uses

- Industry standards act as canonical models across organizations: HL7 FHIR in health care, ISO 20022 in financial messaging, and the OASIS Universal Business Language (UBL) for procurement and invoicing documents.
- The Distributed Management Task Force's Common Information Model (CIM) provides a canonical model for describing IT infrastructure.
- CloudEvents, a Cloud Native Computing Foundation specification, standardizes a canonical envelope for event metadata, leaving the payload to each domain.
- [Enterprise service bus](https://en.wikipedia.org/wiki/Enterprise_service_bus) deployments commonly define canonical message formats as the only format allowed on the bus, with adapters translating at each endpoint.

## Related patterns

- [Normalizer](../normalizer/): converts many incoming formats of one message into the canonical format.
- [Message Translator](../message-translator/): the building block of every edge in a canonical model.
- [Bounded Context](../bounded-context/): explains why one model for everything fails; a canonical model should respect context boundaries.
- [Published Language](../published-language/): the domain-driven design term for a documented shared exchange language; a canonical model is a common implementation.
- [Anti-Corruption Layer](../anti-corruption-layer/): protects an application's internal model from the canonical one, and vice versa.
- [Tolerant Reader](../tolerant-reader/): lets consumers survive additive changes to the canonical schema.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): an alternative or complement that keeps contracts narrow and tested.
- [Message Bus](../message-bus/): a shared messaging infrastructure that typically mandates a canonical format.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 8, "Message Transformation", introduces Canonical Data Model.
- Gregor Hohpe and Bobby Woolf, "Canonical Data Model", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Chapter 14, "Maintaining Model Integrity", covers bounded contexts, Published Language, and Anti-Corruption Layer.
- Martin Fowler, "BoundedContext", martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Martin Fowler, "TolerantReader", martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021.
- Confluent, "Schema Registry", Confluent documentation. <https://docs.confluent.io/platform/current/schema-registry/index.html>
- CloudEvents specification. <https://cloudevents.io/>
- Wikipedia, "Canonical model". <https://en.wikipedia.org/wiki/Canonical_model>
