---
title: Open Host Service
slug: open-host-service
category: domain-driven-design
kind: pattern
summary: Give the many consumers of a bounded context one well-defined, documented protocol, instead of building a custom integration for each of them.
aliases:
  - OHS
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - api-design
  - integration
related:
  - published-language
  - anti-corruption-layer
  - conformist
  - customer-supplier
  - context-map
  - api-versioning
  - tolerant-reader
  - api-gateway
---

# Open Host Service

## Summary

An Open Host Service is a protocol that a bounded context opens up to everyone who needs to integrate with it: a documented, stable set of operations and data shapes, designed for consumers and kept separate from the internal model. Instead of writing a one-off translator for every new consumer, the upstream team maintains one public interface and extends it when a new need is common to many. It is the upstream's answer to "everyone wants our data", and it pairs naturally with a [Published Language](../published-language/).

## Also known as

OHS, especially on [Context Map](../context-map/) diagrams, where it is written as a label on the upstream end of a relationship.

## Intent

Make a [Bounded Context](../bounded-context/) cheap to integrate with by defining a single public protocol that serves all consumers, while keeping the internal model free to evolve behind it.

## Problem

Picture an inventory team in a growing retail company. At first, the storefront needs stock levels, so the inventory team adds an endpoint shaped exactly like what the storefront asks for. Then the warehouse system wants reservation events, so they add a message topic with fields named the way the warehouse team likes. Then the marketplace integration wants a nightly file. Then finance wants valuation data through a database view.

Two years later, the inventory team maintains seven integrations, each with its own data shapes, naming conventions, and quirks. Every internal refactoring breaks one of them. Every new consumer means another bespoke translator and another meeting. Worse, several consumers read the internal tables directly, so the team cannot rename a column without a cross-department change freeze.

Each integration made sense on its own. Together they turned the inventory model into a shared liability that nobody can change. What the team needs is one front door: a protocol designed once, for everyone, that hides the internal model and changes on a known schedule.

## Context and forces

- **Many consumers, similar needs.** When three or more teams need roughly the same capabilities, bespoke integrations multiply work without multiplying value.
- **The internal model must keep evolving.** If consumers couple to internal tables or classes, the upstream loses the ability to refactor its own domain.
- **Consumers want stability.** They need a contract that changes rarely, predictably, and with notice.
- **Not every request deserves a protocol change.** A truly unique need from one consumer may be better handled by that consumer, for example with its own translation.
- **Designing a public protocol takes care.** Naming, granularity, versioning, and documentation all need deliberate attention that a quick endpoint never gets.
- **Coupling at the protocol level is still coupling.** A public protocol is a promise; breaking it is expensive for everyone.

## Solution

Define a protocol that gives access to your bounded context as a set of services. Open it to everyone who needs to integrate. When a new consumer has a need, enhance and expand the protocol so it covers the general case, rather than bolting on a private path. When one consumer has a truly unusual requirement, let that consumer use a one-off translator on its side instead of distorting the shared protocol.

The protocol can be a [REST](https://en.wikipedia.org/wiki/REST) or gRPC API, a set of event streams, or both. The technology matters less than three properties: it is designed for consumers, it is separate from the internal model, and it is documented and versioned.

The participants are:

- **Host context**: the upstream bounded context that owns the domain logic and data.
- **Public protocol**: the operations and message shapes that consumers use, often expressed in a [Published Language](../published-language/) such as an OpenAPI or AsyncAPI document.
- **Protocol mapping**: code inside the host that translates between the internal model and the public representations. This is an anti-corruption layer facing outward, protecting consumers from your internals and your internals from consumers.
- **Consumers**: downstream contexts. They may conform to the protocol (see [Conformist](../conformist/)) or translate it through their own [Anti-Corruption Layer](../anti-corruption-layer/).
- **Versioning policy**: the rules for how the protocol changes, how long old versions live, and how consumers are told.

An Open Host Service is a strategic, context-level idea. It is not the same as an [API Gateway](../api-gateway/), which is an infrastructure component that routes and secures traffic to many services. A gateway can front an Open Host Service, but the gateway does not make a protocol well designed.

## Structure

```mermaid
flowchart LR
    subgraph Host["Inventory context (host)"]
        Domain["Internal model<br/>StockItem, Reservation, Bin"]
        Mapping["Protocol mapping"]
        Protocol["Public protocol v1<br/>REST + events"]
        Domain --> Mapping --> Protocol
    end
    Storefront["Storefront<br/>(conformist)"] --> Protocol
    Warehouse["Warehouse system<br/>(own ACL)"] --> Protocol
    Marketplace["Marketplace sync"] --> Protocol
    Finance["Finance reporting"] --> Protocol
```

All consumers reach the inventory context through the same public protocol. Internally the team can split a `StockItem` into several aggregates, move bins between tables, or rewrite the reservation logic; as long as the protocol mapping still produces the same public representations, no consumer notices. Each consumer then decides on its own side whether to conform to the protocol or translate it.

## Example

The inventory context has a rich internal model with warehouse bins and reservations. Its public protocol exposes a simpler, consumer-oriented view: availability per SKU, with versioned resource shapes. The handler uses the standard `Request` and `Response` types, which work in Node.js 18 and later, Deno, and Bun.

```typescript
// ----- Internal model: free to change -----
interface Bin {
  warehouseCode: string;
  binId: string;
  onHand: number;
  quarantined: boolean;
}

interface Reservation {
  orderId: string;
  quantity: number;
  expiresAt: Date;
}

class StockItem {
  constructor(
    readonly sku: string,
    private readonly bins: Bin[],
    private readonly reservations: Reservation[],
  ) {}

  sellableQuantity(at: Date): number {
    const onHand = this.bins.filter((b) => !b.quarantined).reduce((sum, b) => sum + b.onHand, 0);
    const reserved = this.reservations.filter((r) => r.expiresAt > at).reduce((sum, r) => sum + r.quantity, 0);
    return Math.max(0, onHand - reserved);
  }

  warehouses(): string[] {
    return [...new Set(this.bins.filter((b) => b.onHand > 0 && !b.quarantined).map((b) => b.warehouseCode))];
  }
}

interface StockRepository {
  findBySku(sku: string): Promise<StockItem | undefined>;
}

// ----- Public protocol v1: designed for consumers, documented, stable -----
export interface AvailabilityV1 {
  sku: string;
  available: number;
  status: "in_stock" | "low_stock" | "out_of_stock";
  shipsFrom: string[];
  asOf: string; // ISO 8601 timestamp
}

export interface ProblemV1 {
  type: string;
  title: string;
  status: number;
}

const LOW_STOCK_THRESHOLD = 5;

// ----- Protocol mapping: the only code that knows both shapes -----
function toAvailabilityV1(item: StockItem, at: Date): AvailabilityV1 {
  const available = item.sellableQuantity(at);
  return {
    sku: item.sku,
    available,
    status: available === 0 ? "out_of_stock" : available <= LOW_STOCK_THRESHOLD ? "low_stock" : "in_stock",
    shipsFrom: item.warehouses(),
    asOf: at.toISOString(),
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": status < 400 ? "application/json" : "application/problem+json" },
  });
}

export function createInventoryHost(repository: StockRepository, clock: () => Date = () => new Date()) {
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/v1\/availability\/([A-Z0-9-]+)$/);
    if (request.method !== "GET" || !match) {
      return json({ type: "about:blank", title: "Not Found", status: 404 } satisfies ProblemV1, 404);
    }

    const item = await repository.findBySku(match[1]);
    if (!item) {
      return json({ type: "https://inventory.example.com/problems/unknown-sku", title: "Unknown SKU", status: 404 } satisfies ProblemV1, 404);
    }
    return json(toAvailabilityV1(item, clock()));
  };
}
```

A consumer uses the protocol without ever seeing bins or reservations.

```typescript
const repository: StockRepository = {
  async findBySku(sku) {
    if (sku !== "TEE-BLK-M") return undefined;
    return new StockItem(
      sku,
      [
        { warehouseCode: "DAL1", binId: "A-14", onHand: 12, quarantined: false },
        { warehouseCode: "RNO2", binId: "C-02", onHand: 3, quarantined: true },
      ],
      [{ orderId: "ord_771", quantity: 9, expiresAt: new Date(Date.now() + 600_000) }],
    );
  },
};

const handle = createInventoryHost(repository);
const response = await handle(new Request("https://inventory.example.com/v1/availability/TEE-BLK-M"));
const availability = (await response.json()) as AvailabilityV1;
console.log(availability); // { sku: "TEE-BLK-M", available: 3, status: "low_stock", shipsFrom: ["DAL1"], ... }
```

When the inventory team later introduces per-channel allocation, they change `StockItem` freely. If marketplaces need allocation-aware availability, the team adds an optional `channel` query parameter to v1, because that is a general need. If only one consumer wants a raw dump of bins, the team says no and suggests that consumer subscribe to events and build its own view.

## When to use

- Several downstream contexts need to integrate with yours, and their needs overlap substantially.
- Your internal model is changing quickly and you need a stable surface to protect consumers from that churn.
- Consumers have been reaching into your database or internal classes, and you need to give them something better.
- You are a platform or shared-capability team whose job is to be integrated with.
- You want to publish your interface to external partners or the public, where you cannot coordinate with each consumer.

## When to not use

- You have exactly one consumer and a close working relationship with it. A [Partnership](../partnership/) or [Customer-Supplier](../customer-supplier/) arrangement with a tailored interface is cheaper.
- The two contexts are so intertwined that a small shared model works better; see [Shared Kernel](../shared-kernel/).
- Your domain model is still being discovered and changes weekly at the conceptual level. Publishing a protocol too early freezes the wrong concepts.
- The consumers' needs conflict deeply. One protocol that tries to serve all of them becomes a bloated compromise; consider separate interfaces per audience, as in [Backends for Frontends](../backends-for-frontends/).
- Integration is not actually needed. [Separate Ways](../separate-ways/) may be the honest answer.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One integration surface instead of one per consumer | Designing a good general protocol takes skill and time |
| Internal model can be refactored freely behind the protocol | The protocol mapping is extra code to maintain |
| Consumers get stability, documentation, and versioning | A general protocol may serve each individual consumer slightly less well |
| New consumers onboard without meetings | Breaking changes become expensive and require a version policy |
| Clear ownership of the contract | Pressure to add one-off features can bloat the protocol over time |

The central tension is generality versus fit. The more general the protocol, the more consumers it serves without change, and the less precisely it serves any one of them. Push too hard toward generality and the protocol becomes vague; give in to every consumer and it becomes a pile of special cases. The pattern's own rule is a good guide: extend the protocol for needs that are common, and let a single consumer with an unusual need translate on its own side.

## Implementation notes

- **Separate public types from internal types.** Never serialize domain entities directly. The mapping layer is what lets you change one without the other.
- **Version explicitly.** Put the version in the path, a header, or the media type, and publish a deprecation policy. See [API Versioning](../api-versioning/).
- **Make additive changes the default.** New optional fields and new operations should not break anyone, provided consumers follow the [Tolerant Reader](../tolerant-reader/) approach.
- **Document the protocol as a Published Language.** An OpenAPI or AsyncAPI document, with examples and error formats, turns the protocol from tribal knowledge into a contract. Standard error bodies such as RFC 9457 problem details help.
- **Verify with consumer-driven contracts.** [Consumer-Driven Contracts](../consumer-driven-contracts/) tell you which parts of the protocol consumers actually depend on, which makes deprecation decisions safer.
- **Offer events as well as requests.** Many consumers want to react to changes rather than poll. Publishing [domain events](../domain-event/) through the same documented protocol often reduces load and coupling.
- **Watch for "one more field".** Review protocol changes as you would a public library release.

## Known uses

- Public web APIs from payment, messaging, and source-hosting providers (for example the Stripe and GitHub REST APIs) work as Open Host Services: one documented, versioned protocol for every customer, kept separate from internal storage.
- Internal platform teams in microservice organizations commonly expose a capability such as identity, inventory, or pricing through a single versioned API and event stream for all other teams.
- Microsoft's guidance on domain analysis for microservices uses Open Host Service and Published Language when describing how bounded contexts integrate.

## Related patterns

- [Published Language](../published-language/): the documented language in which an Open Host Service usually speaks; the two are often used together.
- [Anti-Corruption Layer](../anti-corruption-layer/): the downstream's protection; an Open Host Service reduces how much translation an ACL must do.
- [Conformist](../conformist/): a consumer that adopts the open protocol directly; a good protocol makes that a safe choice.
- [Customer-Supplier](../customer-supplier/): a relationship where one downstream's needs drive the upstream's plans; an Open Host Service serves many downstreams equally.
- [Context Map](../context-map/): where the OHS label is attached to the upstream end of relationships.
- [API Gateway](../api-gateway/): infrastructure for routing and securing traffic; it can expose an Open Host Service but does not replace its design.
- [API Versioning](../api-versioning/): the mechanics of evolving the protocol without breaking consumers.
- [Tolerant Reader](../tolerant-reader/): the consumer-side discipline that lets the protocol grow additively.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 14, "Maintaining Model Integrity". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 3, "Context Maps", and chapter 13, "Integrating Bounded Contexts". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, chapter 4, "Integrating Bounded Contexts". <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, "Using domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, "Context Mapping" reference and cheat sheet. <https://github.com/ddd-crew/context-mapping>
- M. Nottingham, E. Wilde, and S. Dalal, "Problem Details for HTTP APIs", RFC 9457, IETF, 2023. <https://www.rfc-editor.org/rfc/rfc9457>
- OpenAPI Initiative, "OpenAPI Specification". <https://spec.openapis.org/oas/latest.html>
- Martin Fowler, "TolerantReader", martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
