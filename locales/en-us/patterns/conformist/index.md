---
title: Conformist
slug: conformist
category: domain-driven-design
kind: pattern
summary: When an upstream team will not accommodate you and translation costs more than it saves, adopt the upstream model as your own on purpose and spend your effort elsewhere.
aliases: []
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - integration
related:
  - anti-corruption-layer
  - customer-supplier
  - open-host-service
  - published-language
  - context-map
  - bounded-context
  - separate-ways
  - shared-kernel
---

# Conformist

## Summary

A Conformist is a downstream team that deliberately adopts the model of an upstream system as its own, without a translation layer. The upstream team has no reason or ability to meet the downstream team's needs, so the downstream team stops fighting the upstream model and builds on it directly. It trades design freedom for simplicity and speed, and it is a choice you record on the [Context Map](../context-map/) rather than something that just happens to you.

## Intent

Remove the cost of translating between two models when the upstream model is good enough for your purposes and you cannot influence it, by accepting the upstream's concepts, names, and structure as the language of your own [Bounded Context](../bounded-context/).

## Problem

Suppose you run a small team building a returns portal for an online retailer. Orders, line items, shipments, and refunds all live in a large commerce platform owned by another department, or bought from a vendor. That platform exposes an API with its own vocabulary: an `Order` has `fulfillments`, each fulfillment has `fulfillment_line_items`, and a refund is a `transaction` of kind `refund` attached to the order.

Your team sketches a cleaner model: a `Return` aggregate with `ReturnLines`, a `Parcel`, and a `Reimbursement`. To use it, you would need to translate every inbound order and every outbound refund between the two models. You estimate weeks of mapping code, plus tests, plus ongoing maintenance every time the platform adds a field.

You ask the platform team to add a "return" concept to their API. They politely decline: they serve dozens of consumers, your portal is a minor one, and their roadmap is full for the next year. If it is a vendor product, you do not even get a meeting.

Now you face a real decision. You can build an [Anti-Corruption Layer](../anti-corruption-layer/) and own your model, or you can accept that, for a returns portal, the platform's view of orders and refunds is perfectly adequate and simply use it. The second option is the Conformist pattern.

## Context and forces

- **The relationship is one-directional.** The upstream team does not depend on you and has no incentive to change for you. A [Customer-Supplier](../customer-supplier/) relationship, where your needs shape their roadmap, is not on offer.
- **Translation is expensive.** A translation layer is code you must write, test, and keep in step with every upstream change. It is worth it only when your own model buys you something.
- **The upstream model may be good.** Mature platforms often encode years of domain knowledge. Their model may be better than what your team would invent in a quarter.
- **Your context may not be strategic.** If the downstream system is a supporting or generic capability, a bespoke model is rarely where your competitive advantage lies.
- **Conformity spreads.** Once you adopt upstream concepts, they appear in your database schema, UI labels, and conversations. Changing your mind later is costly.
- **Upstream changes become your changes.** Without a translation layer, every breaking change upstream ripples straight into your code.

## Solution

Choose, explicitly, to adopt the upstream model in your bounded context. Use the upstream's entity names, identifiers, and relationships as your own [Ubiquitous Language](../ubiquitous-language/) for the parts of the domain you share. Write your own logic on top of that model instead of inventing a parallel one.

Conformity can be total or partial. In total conformity, your domain types are the upstream types (often generated from the upstream's schema). In partial conformity, you adopt the upstream model for the shared concepts and keep your own model only for concepts the upstream does not have at all, such as a return reason or an inspection result.

The participants are:

- **Upstream context**: owns the model and publishes it, often through an [Open Host Service](../open-host-service/) and sometimes a [Published Language](../published-language/).
- **Conformist downstream context**: consumes the upstream model directly and extends it only with concepts the upstream lacks.
- **Thin client**: a small module that performs transport concerns (authentication, pagination, retries) without renaming or reshaping data.
- **Context map entry**: a written record that this relationship is Conformist, why, and what would trigger a reconsideration.

Evans frames the choice as a release valve: when the upstream will not meet you halfway and an Anti-Corruption Layer is not justified, conforming removes the complexity of translation at the price of letting the upstream shape your design. The key word is deliberate. Teams drift into conformity all the time; the pattern is about choosing it with open eyes.

## Structure

```mermaid
flowchart LR
    subgraph Upstream["Commerce platform (upstream)"]
        API["Orders API<br/>Order, Fulfillment, Transaction"]
    end
    subgraph Downstream["Returns portal (conformist)"]
        Client["Thin client<br/>auth, paging, retries"]
        Logic["Return logic<br/>uses Order, Fulfillment as-is"]
        Own["Own concepts<br/>ReturnReason, Inspection"]
    end
    API -- "upstream model, unchanged" --> Client
    Client --> Logic
    Own --> Logic
```

Data flows from the upstream API through a thin client that handles transport only. The return logic works on the upstream types directly. The only types the downstream team designs itself are those for concepts the upstream does not model at all. Contrast this with an Anti-Corruption Layer, where a translator would sit between the client and the logic and reshape every type.

## Example

The returns portal conforms to the commerce platform's order model. It reuses the platform's types (here declared by hand; in practice you would generate them from the platform's OpenAPI document) and adds only what the platform lacks.

```typescript
// Upstream types, mirrored exactly. Field names stay in the platform's snake_case on purpose.
export interface PlatformLineItem {
  id: number;
  sku: string;
  title: string;
  quantity: number;
  price: string; // decimal string, as the platform sends it
}

export interface PlatformFulfillment {
  id: number;
  status: "pending" | "success" | "cancelled" | "failure";
  line_items: PlatformLineItem[];
  created_at: string;
}

export interface PlatformOrder {
  id: number;
  name: string; // human order number, for example "#1042"
  currency: string;
  fulfillments: PlatformFulfillment[];
}

export interface PlatformRefundRequest {
  order_id: number;
  note: string;
  refund_line_items: { line_item_id: number; quantity: number; restock_type: "return" | "no_restock" }[];
}

// Thin client: transport only, no renaming or reshaping.
export class CommercePlatformClient {
  constructor(private readonly baseUrl: string, private readonly token: string) {}

  async getOrder(orderId: number): Promise<PlatformOrder> {
    return this.request<PlatformOrder>(`/orders/${orderId}`);
  }

  async createRefund(refund: PlatformRefundRequest): Promise<{ id: number }> {
    return this.request<{ id: number }>(`/orders/${refund.order_id}/refunds`, {
      method: "POST",
      body: JSON.stringify({ refund }),
    });
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: { "content-type": "application/json", authorization: `Bearer ${this.token}` },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Commerce platform responded ${response.status} for ${path}`);
    return (await response.json()) as T;
  }
}
```

The downstream logic speaks the platform's language. Only the concepts the platform does not have, the return reason and the inspection outcome, are designed by the returns team.

```typescript
// Concepts the upstream does not model: these are ours.
export type ReturnReason = "damaged" | "wrong_item" | "no_longer_needed" | "size_issue";
export type InspectionOutcome = "resellable" | "damaged_in_transit" | "customer_damage";

export interface ReturnRequest {
  orderId: number;
  lineItemId: number; // the platform's identifier, used as-is
  quantity: number;
  reason: ReturnReason;
}

export class ReturnWindowClosedError extends Error {}

const RETURN_WINDOW_DAYS = 30;

export class ReturnsService {
  constructor(private readonly platform: CommercePlatformClient, private readonly now: () => Date = () => new Date()) {}

  async approveReturn(request: ReturnRequest, inspection: InspectionOutcome): Promise<{ refundId: number }> {
    const order = await this.platform.getOrder(request.orderId);

    // Work directly with the upstream structure: fulfillments contain line items.
    const fulfillment = order.fulfillments.find(
      (f) => f.status === "success" && f.line_items.some((li) => li.id === request.lineItemId),
    );
    if (!fulfillment) throw new Error(`Line item ${request.lineItemId} was never shipped on order ${order.name}`);

    const ageDays = (this.now().getTime() - Date.parse(fulfillment.created_at)) / 86_400_000;
    if (ageDays > RETURN_WINDOW_DAYS) throw new ReturnWindowClosedError(`Order ${order.name} is outside the return window`);

    const refund = await this.platform.createRefund({
      order_id: order.id,
      note: `Return: ${request.reason}, inspection: ${inspection}`,
      refund_line_items: [
        {
          line_item_id: request.lineItemId,
          quantity: request.quantity,
          restock_type: inspection === "resellable" ? "return" : "no_restock",
        },
      ],
    });
    return { refundId: refund.id };
  }
}

// Usage
const service = new ReturnsService(new CommercePlatformClient("https://commerce.example.com/api/2024-10", "secret-token"));
await service.approveReturn({ orderId: 5012, lineItemId: 88123, quantity: 1, reason: "size_issue" }, "resellable");
```

Notice what is absent: no `toDomain` or `fromDomain` mapping functions, no parallel `Return` aggregate shadowing the platform's order. The cost is visible too: if the platform renames `line_items` or changes `price` from a string to an object, this code changes. Pinning the API version in the base URL buys time, but not immunity.

## When to use

- The upstream team cannot or will not accommodate your needs, for example a vendor product, a large shared platform, or a regulator-defined interface.
- The upstream model is reasonably clean and fits your use cases well enough.
- Your bounded context is a supporting or generic capability, not your [Core Domain](../core-domain/).
- The cost of an Anti-Corruption Layer (building, testing, and maintaining translations) clearly exceeds the benefit of an independent model.
- You need to ship quickly and the upstream API is stable and versioned.
- The upstream offers a well-documented [Published Language](../published-language/), so conforming means adopting a standard rather than a quirk.

## When to not use

- The downstream context is your core domain. Letting someone else's model shape your most valuable logic gives away the thing you are supposed to be best at.
- The upstream model is confusing, legacy-shaped, or full of overloaded fields. Conforming to a mess spreads the mess; use an [Anti-Corruption Layer](../anti-corruption-layer/).
- You can get real influence over the upstream. Negotiate a [Customer-Supplier](../customer-supplier/) relationship instead.
- The upstream changes often and without notice, so direct coupling would cause constant breakage.
- You depend on several upstreams with conflicting models. You cannot conform to all of them at once.
- The integration provides little value. Consider [Separate Ways](../separate-ways/) and drop it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No translation layer to write, test, or maintain | Your design is constrained by decisions you do not control |
| Faster delivery, especially early on | Upstream breaking changes hit your code directly |
| Shared vocabulary with the upstream team and its documentation | Concepts that matter to you may be awkward or missing in the upstream model |
| Benefits from domain knowledge already encoded upstream | Hard to reverse once the upstream model spreads through your schema and UI |
| Fewer bugs from mapping mistakes | Can quietly turn into dependence on a vendor ([vendor lock-in](https://en.wikipedia.org/wiki/Vendor_lock-in)) |

The central tension is autonomy versus effort. An independent model gives you freedom to express your domain precisely, but it costs a translation layer that never stops needing care. Conforming gives you that effort back but hands design authority to someone who does not know or care about your needs. The deciding question is where your differentiating value lives. If the downstream context is a commodity, conform and move on. If it is where you compete, pay for the translation.

## Implementation notes

- **Write it down.** Record the Conformist relationship on the context map with the reason and the conditions that would change it ("if we start offering exchanges, revisit").
- **Generate the types.** When the upstream publishes a schema (OpenAPI, JSON Schema, Protocol Buffers), generate your types from it rather than hand-copying. Hand-copied types drift.
- **Keep a thin seam anyway.** A small client module for transport concerns costs little and gives you one place to introduce translation later if the relationship changes.
- **Pin versions and watch changelogs.** Conforming to a versioned API is far safer than conforming to an unversioned one. Subscribe to deprecation notices.
- **Read tolerantly.** Ignore fields you do not use so that additive upstream changes do not break you (see [Tolerant Reader](../tolerant-reader/)).
- **Test against the real contract.** Contract tests or recorded responses catch upstream changes before production does.
- **Partial conformity is normal.** Conform on the shared concepts, own the concepts the upstream does not have. Keep those owned concepts clearly separated so nobody mistakes them for upstream fields.

## Known uses

- Applications built on large commerce, CRM, or ERP platforms commonly adopt the platform's object model (orders, accounts, opportunities, materials) directly, because those vendors do not tailor their models to individual customers.
- Teams integrating with payment networks or tax authorities usually conform to the externally defined message formats, since there is no negotiating with the standard.
- Evans describes conformity as a common, sometimes wise, response when a team depends on a large off-the-shelf component with a sound model.

## Related patterns

- [Anti-Corruption Layer](../anti-corruption-layer/): the alternative when the upstream model would damage yours; you translate instead of conforming.
- [Customer-Supplier](../customer-supplier/): the relationship you would prefer, where the upstream plans for your needs; Conformist is what remains when that is unavailable.
- [Open Host Service](../open-host-service/): an upstream that offers a clean, stable protocol makes conforming much safer.
- [Published Language](../published-language/): conforming to a documented, shared language is lower risk than conforming to an ad hoc model.
- [Shared Kernel](../shared-kernel/): two teams share part of a model and change it jointly; a Conformist shares the model but has no say in it.
- [Separate Ways](../separate-ways/): the option of not integrating at all, when the value of integration is low.
- [Context Map](../context-map/): where the Conformist relationship is recorded.
- [Bounded Context](../bounded-context/): the boundary whose language you are choosing to borrow.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 14, "Maintaining Model Integrity". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 3, "Context Maps". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016.
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, chapter 4, "Integrating Bounded Contexts". <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- DDD Crew, "Context Mapping" reference and cheat sheet. <https://github.com/ddd-crew/context-mapping>
- Microsoft, "Using domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Martin Fowler, "BoundedContext", martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Wikipedia, "Domain-driven design". <https://en.wikipedia.org/wiki/Domain-driven_design>
