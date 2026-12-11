---
title: Anti-Corruption Layer
slug: anti-corruption-layer
category: microservices
kind: pattern
summary: Put a translation layer between your model and a foreign or legacy system, so the other system's concepts, codes, and quirks stop at the boundary instead of leaking into your design.
aliases:
  - ACL
  - Anticorruption Layer
tags:
  - domain-driven-design
  - integration
  - legacy-modernization
  - microservices
  - bounded-context
related:
  - bounded-context
  - context-map
  - conformist
  - open-host-service
  - published-language
  - adapter
  - facade
  - strangler-fig-application
---

# Anti-Corruption Layer

## Summary

An anti-corruption layer (ACL) is a boundary component that translates between your model and the model of another system you have to integrate with, typically a legacy application or a third-party platform. Your code talks to the layer in your own terms; the layer talks to the other system in its terms and converts in both directions. When the other system changes or is replaced, the damage is contained in one place.

## Also known as

ACL. Eric Evans's *Domain-Driven Design* spells it "Anticorruption Layer". Do not confuse the abbreviation with access control lists.

## Intent

Isolate a [Bounded Context](../bounded-context/) from the model of a system it depends on, so you can design your own model cleanly even when the other system's model is awkward, outdated, or outside your control.

## Problem

You are building a new fulfillment service that tracks shipments for customers. The company's orders and warehouse operations still run on a twenty-year-old [enterprise resource planning](https://en.wikipedia.org/wiki/Enterprise_resource_planning) (ERP) system, and for the next two years fulfillment has to read shipment status from it.

The ERP's integration API returns records like this:

```json
{ "ORDNO": "0000481516", "STAT": "03", "WHSE": "W2", "SHPDT": "00000000",
  "CARR": "UPSG", "TRKNO": "", "LINES": [{ "ITMNO": "TOOL-0042", "QTY": "0005", "UOM": "EA" }] }
```

Status `"03"` means "picked", unless the warehouse is `W9`, where it means "returned to stock" for historical reasons. A shipping date of `"00000000"` means "not shipped". Quantities are zero-padded strings. Carrier codes are a four-letter mnemonic from a table that the ERP team maintains in a spreadsheet.

The fastest way to integrate is to use these records directly: pass `STAT` around, compare it to `"03"` in the customer notification code, parse `SHPDT` in the tracking page, and look up carriers in three different places. Within a year, the new service is full of ERP codes. Your domain experts talk about "shipments that are in transit", but the code talks about "STAT 04 with a nonzero SHPDT". The new service has quietly become an extension of the old one. When the ERP is finally replaced, every one of those places has to change, and nobody remembers why `W9` is special.

## Context and forces

- **You cannot change the other system.** It belongs to another team, a vendor, or the past.
- **You still need its data and behavior.** Integration is not optional.
- **Your model should reflect your domain.** Fulfillment has its own [ubiquitous language](../ubiquitous-language/), and code that mirrors the ERP's language erodes it.
- **The other system will change or disappear.** Modernization efforts usually aim to retire the legacy system, so the integration should be easy to cut over.
- **Translation costs effort and latency.** A layer of mapping code is more code to write, test, and run.
- **Semantics are subtle.** The hardest part is not renaming fields, it is reconciling different meanings (what counts as "shipped", which warehouse owns a return).

## Solution

Create a layer that belongs to your bounded context and sits between it and the external system. Inside your context, everything is expressed in your model. The layer's job is to provide your model's interfaces, implemented by calling the external system and translating.

Evans describes the layer as typically built from three kinds of piece, which map to the participants:

- **Domain-facing interface (port)**: an interface defined in your model's terms, such as `ShipmentTracking`. Your application code depends only on this.
- **Facade**: a simplified client for the external system that hides its protocol, authentication, paging, and error formats. It still speaks the external model. See [Facade](../facade/).
- **Translator**: pure functions that convert external records and codes to your domain objects, and your commands to external requests. This is where semantic decisions live.
- **Adapter**: the class that implements your port by combining the facade and the translator. See [Adapter](../adapter/).
- **External system**: the legacy or third-party system, unchanged.

The layer can run inside your service, which is the common case for one consumer, or as a separate service when several new services need the same translation. Microsoft's Azure Architecture Center describes both options and notes that a separate service adds a network hop and something else to scale and operate.

The ACL is one of the relationships on a [Context Map](../context-map/), and it is easiest to understand by contrast. A [Conformist](../conformist/) downstream team gives up and adopts the upstream model as is: cheap, and fine when the upstream model is good. An [Open Host Service](../open-host-service/) with a [Published Language](../published-language/) is the upstream side making itself easy to consume. An ACL is the downstream team's defensive choice when the upstream model is a poor fit and the upstream will not change. It is also more than an [Adapter](../adapter/): an adapter converts one interface to another, while an ACL converts one model to another, often across many interfaces and with real semantic decisions. And it is more than a [Tolerant Reader](../tolerant-reader/), which only makes parsing resilient to change; an ACL changes what the data means in your terms.

## Structure

```mermaid
flowchart LR
    subgraph Fulfillment context
        APP[Notification and tracking code] --> PORT[ShipmentTracking port]
        subgraph Anti-corruption layer
            AD[ErpShipmentTracking adapter] --> TR[ErpShipmentTranslator]
            AD --> FA[ErpClient facade]
        end
        PORT -.implemented by.-> AD
    end
    FA -->|ERP records and codes| ERP[(Legacy ERP)]
```

Application code calls the `ShipmentTracking` port and receives `Shipment` objects with statuses like `"in-transit"`. The adapter fetches raw records through the facade and hands them to the translator. Every ERP code, padded string, and warehouse exception is handled inside the dashed boundary. Nothing to the left of the layer imports an ERP type.

## Example

The fulfillment context's own model is small and expressed in its own language:

```typescript
// fulfillment/domain/shipment.ts
export type ShipmentStatus = "awaiting-pick" | "picked" | "in-transit" | "returned" | "canceled" | "on-hold";

export interface Shipment {
  orderId: string;
  status: ShipmentStatus;
  shippedOn: Date | null;
  carrier: { name: string; trackingUrl: string | null } | null;
  items: Array<{ sku: string; quantity: number }>;
}

export interface ShipmentTracking {
  forOrder(orderId: string): Promise<Shipment | null>;
  requestCancellation(orderId: string, reason: "customer-request" | "fraud"): Promise<void>;
}
```

The facade knows the ERP's protocol but makes no attempt to interpret its data:

```typescript
// fulfillment/erp-acl/erp-client.ts
export interface ErpOrderRecord {
  ORDNO: string;
  STAT: string;
  WHSE: string;
  SHPDT: string;
  CARR: string;
  TRKNO: string;
  LINES: Array<{ ITMNO: string; QTY: string; UOM: string }>;
}

export class ErpClient {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async getOrder(erpOrderNumber: string): Promise<ErpOrderRecord | null> {
    const response = await fetch(`${this.baseUrl}/api/ord/${erpOrderNumber}`, {
      headers: { "x-api-key": this.apiKey },
      signal: AbortSignal.timeout(3_000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`ERP returned ${response.status}`);
    return (await response.json()) as ErpOrderRecord;
  }

  async submitHold(erpOrderNumber: string, holdCode: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/ord/${erpOrderNumber}/hold`, {
      method: "POST",
      headers: { "x-api-key": this.apiKey, "content-type": "application/json" },
      body: JSON.stringify({ HOLDCD: holdCode }),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`ERP hold failed with ${response.status}`);
  }
}
```

The translator holds every semantic decision about the ERP, in pure functions that are easy to test:

```typescript
// fulfillment/erp-acl/erp-shipment-translator.ts
import type { Shipment, ShipmentStatus } from "../domain/shipment.js";
import type { ErpOrderRecord } from "./erp-client.js";

const CARRIERS: Record<string, { name: string; tracking: (n: string) => string }> = {
  UPSG: { name: "UPS Ground", tracking: (n) => `https://www.ups.com/track?tracknum=${n}` },
  FDXE: { name: "FedEx Express", tracking: (n) => `https://www.fedex.com/fedextrack/?trknbr=${n}` },
  LTL1: { name: "Regional freight", tracking: () => "" },
};

export class UntranslatableRecordError extends Error {}

export const erpOrderNumber = (orderId: string): string => orderId.replace(/^ORD-/, "").padStart(10, "0");
export const orderIdFromErp = (ordno: string): string => `ORD-${ordno.replace(/^0+/, "")}`;

function status(record: ErpOrderRecord): ShipmentStatus {
  // W9 is the returns warehouse; there, "03" historically means back in stock.
  if (record.WHSE === "W9" && record.STAT === "03") return "returned";
  switch (record.STAT) {
    case "01":
    case "02": return "awaiting-pick";
    case "03": return "picked";
    case "04": return "in-transit";
    case "09": return "canceled";
    case "99": return "on-hold";
    default: throw new UntranslatableRecordError(`unknown ERP status ${record.STAT} on ${record.ORDNO}`);
  }
}

function date(yyyymmdd: string): Date | null {
  if (!/^\d{8}$/.test(yyyymmdd) || yyyymmdd === "00000000") return null;
  const [y, m, d] = [yyyymmdd.slice(0, 4), yyyymmdd.slice(4, 6), yyyymmdd.slice(6, 8)];
  return new Date(`${y}-${m}-${d}T00:00:00Z`);
}

export function toShipment(record: ErpOrderRecord): Shipment {
  const carrier = CARRIERS[record.CARR.trim()];
  const trackingNumber = record.TRKNO.trim();
  return {
    orderId: orderIdFromErp(record.ORDNO),
    status: status(record),
    shippedOn: date(record.SHPDT),
    carrier: carrier
      ? { name: carrier.name, trackingUrl: trackingNumber ? carrier.tracking(trackingNumber) || null : null }
      : null,
    items: record.LINES.filter((l) => l.UOM === "EA").map((l) => ({
      sku: l.ITMNO.trim(),
      quantity: Number.parseInt(l.QTY, 10),
    })),
  };
}

export function toHoldCode(reason: "customer-request" | "fraud"): string {
  return reason === "fraud" ? "FR" : "CX";
}
```

The adapter implements the domain's port by composing the two:

```typescript
// fulfillment/erp-acl/erp-shipment-tracking.ts
import type { Shipment, ShipmentTracking } from "../domain/shipment.js";
import { ErpClient } from "./erp-client.js";
import { erpOrderNumber, toHoldCode, toShipment } from "./erp-shipment-translator.js";

export class ErpShipmentTracking implements ShipmentTracking {
  constructor(private readonly erp: ErpClient) {}

  async forOrder(orderId: string): Promise<Shipment | null> {
    const record = await this.erp.getOrder(erpOrderNumber(orderId));
    return record ? toShipment(record) : null;
  }

  async requestCancellation(orderId: string, reason: "customer-request" | "fraud"): Promise<void> {
    // In the ERP, a cancellation request is a hold with a reason code; fulfillment staff release or cancel it.
    await this.erp.submitHold(erpOrderNumber(orderId), toHoldCode(reason));
  }
}
```

Application code reads like the domain, with no trace of the ERP:

```typescript
// fulfillment/app/notify-shipment.ts
import type { ShipmentTracking } from "../domain/shipment.js";

export async function shipmentNotice(tracking: ShipmentTracking, orderId: string): Promise<string> {
  const shipment = await tracking.forOrder(orderId);
  if (!shipment) return "We could not find that order.";
  if (shipment.status !== "in-transit") return `Your order is ${shipment.status.replace("-", " ")}.`;
  const where = shipment.carrier?.trackingUrl ? ` Track it at ${shipment.carrier.trackingUrl}` : "";
  return `Your order shipped on ${shipment.shippedOn?.toDateString() ?? "an unknown date"} via ${shipment.carrier?.name ?? "our carrier"}.${where}`;
}

// main.ts
const tracking = new ErpShipmentTracking(new ErpClient("https://erp.internal", process.env.ERP_API_KEY ?? ""));
console.log(await shipmentNotice(tracking, "ORD-481516"));
```

When the ERP is replaced by a new order management service, you write a second implementation of `ShipmentTracking` and swap it in. The domain model, the notification code, and the tests for both are untouched.

## When to use

- You must integrate with a legacy system whose model is confusing, inconsistent, or full of codes that would pollute your design.
- You depend on a third-party platform (a payments provider, an ERP, a CRM) whose model reflects its vendor's view of the world rather than yours.
- You are carving services out of a monolith with a [Strangler Fig Application](../strangler-fig-application/) and the new services must still read or write the old system's data during the transition.
- The upstream team cannot or will not change its interface for you, and its model differs meaningfully from your domain's.
- You expect to replace the external system later and want the replacement to touch only one component.

## When to not use

- The upstream model is good, or close enough to yours. Being a [Conformist](../conformist/) is cheaper and perfectly respectable.
- The upstream already offers an [Open Host Service](../open-host-service/) with a clean [Published Language](../published-language/) that fits your needs.
- The integration is small and short-lived, such as a one-off data import. A simple mapping script is enough.
- Latency is critical and translation would require extra round trips or aggregation you cannot afford.
- Your team does not own a distinct model yet. Translating into a model that does not exist produces a layer of renamed fields with no protective value.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Keeps your domain model and language clean | Adds code, tests, and possibly a service to maintain |
| Concentrates knowledge of the external system in one place | Translation can add latency, especially as a separate service |
| Makes replacing the external system a local change | Translators can become large if the external model is sprawling |
| Pure translator functions are easy to unit test | Semantic mismatches still need human decisions; the layer only gives them a home |
| Limits the blast radius of upstream changes | Some concepts translate poorly in both directions, causing lossy round trips |

The central tension is between model integrity and integration cost. Every concept the ACL translates is a concept your domain does not have to bend around, and every one is mapping code someone must write and maintain. Spend the effort where the external model is most at odds with yours and where your code depends on it most, and conform where the external concepts are already a good fit.

## Implementation notes

- **Define the port from your domain inward.** Write `ShipmentTracking` as if the ERP did not exist, then make the ERP fit it. If the port mentions external codes, the layer is leaking.
- **Keep the translator pure.** No I/O in translation functions; it makes them trivial to test with recorded external records.
- **Fail loudly on unknown codes** you depend on, and route them to monitoring. A silent default (treating an unknown status as "awaiting pick") hides real problems.
- **Record the semantic decisions.** Comments such as the `W9` note in the translator are the institutional memory that the legacy system never wrote down.
- **Translate in both directions.** Outbound commands (cancellations, holds) deserve the same care as inbound data.
- **Consider events.** When the external system can publish changes, or you can capture them with [Change Data Capture](../change-data-capture/), the ACL can translate them into your own [Domain Events](../domain-event/) and keep a local read model, which removes runtime coupling.
- **Deploy separately only for a reason.** A shared ACL service makes sense when several services need identical translation; otherwise keep it in-process to avoid an extra hop.
- **Test with real samples.** Collect anonymized records from the external system, including odd ones, and use them as translator fixtures.

## Known uses

- Eric Evans introduced the pattern in *Domain-Driven Design* (2003), in the part of the book on maintaining model integrity between bounded contexts, and illustrated it with the cargo shipping domain that runs through the book.
- Microsoft's Azure Architecture Center documents the pattern for legacy migration and for integrating systems with different semantics.
- Chris Richardson's microservices.io catalogs it among the refactoring patterns for moving from a monolith to microservices.
- Sam Newman's *Monolith to Microservices* and Vaughn Vernon's *Implementing Domain-Driven Design* both discuss ACLs as the standard defensive integration between bounded contexts.

## Related patterns

- [Bounded Context](../bounded-context/): the boundary an ACL protects.
- [Context Map](../context-map/): where you record that one context protects itself from another with an ACL.
- [Conformist](../conformist/): the opposite choice, adopting the upstream model without translation.
- [Open Host Service](../open-host-service/): the upstream's way of making itself easy to consume, which can make an ACL unnecessary.
- [Published Language](../published-language/): a well-documented shared model that downstream contexts translate from.
- [Adapter](../adapter/): converts one interface to another; an ACL uses adapters but translates whole models.
- [Facade](../facade/): simplifies access to the external system inside the layer.
- [Strangler Fig Application](../strangler-fig-application/): ACLs let new services coexist with the legacy system during an incremental migration.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 14, "Maintaining Model Integrity". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft, "Anti-corruption Layer pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Chris Richardson, "Pattern: Anti-corruption layer", microservices.io. <https://microservices.io/patterns/refactoring/anti-corruption-layer.html>
- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019. <https://samnewman.io/books/monolith-to-microservices/>
- Martin Fowler, "BoundedContext", martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Gregor Hohpe and Bobby Woolf, "Message Translator", *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Wikipedia, "Domain-driven design". <https://en.wikipedia.org/wiki/Domain-driven_design>
