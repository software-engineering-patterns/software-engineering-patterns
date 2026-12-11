---
title: Bounded Context
slug: bounded-context
category: domain-driven-design
kind: pattern
summary: Draw an explicit boundary around one model and its language, so each part of a large system can have a consistent model of its own.
aliases:
  - Context
tags:
  - domain-modeling
  - strategic-design
  - modularity
  - microservices
related:
  - ubiquitous-language
  - context-map
  - anti-corruption-layer
  - decompose-by-subdomain
  - modular-monolith
  - microservice-architecture
  - shared-kernel
  - core-domain
---

# Bounded Context

## Summary

A bounded context is an explicit boundary within which one domain model, and one [Ubiquitous Language](../ubiquitous-language/), is defined and kept consistent. Inside the boundary every term has one meaning and the model has one owner. Outside it, other contexts are free to model the same real-world things differently, and the relationships between contexts are made explicit rather than accidental.

## Also known as

Context. People sometimes say "service boundary" or "module boundary," but those name implementation choices, not the modeling idea.

## Intent

Keep large systems comprehensible by giving up on one unified model for the whole enterprise, and instead dividing the system into parts that each have a single, coherent model, with clear translation between them.

## Problem

Consider an online retailer whose systems all share one `Product` class and one `products` table. Merchandising needs a product to have marketing copy, images, categories, and a price. The warehouse needs dimensions, weight, bin locations, and stock on hand. Shipping needs hazardous-materials flags and the carriers allowed to move it. Finance needs a tax code and a cost basis.

Over five years, `Product` has grown to 140 fields. Half are nullable because they apply only to some departments. The warehouse team wants "product" to mean a physical stock-keeping unit (SKU), so a T-shirt in three sizes is three products; merchandising wants it to mean the T-shirt, with sizes as variants. Both meanings are in the code, distinguished by a `parentId` and a lot of conditional logic. Every change to `Product` needs sign-off from four teams, and every deployment risks breaking a department that nobody consulted.

Each department is right about what a product is, for its own work. The mistake is the assumption that there must be one model. That assumption produces a model that is wrong for everybody, plus a coordination bottleneck around it.

## Context and forces

- **Large domains contain several valid models.** Words like "product," "customer," and "account" have legitimately different meanings in different parts of a business.
- **A unified model is expensive.** Reconciling every department's view requires endless negotiation and yields a bloated compromise.
- **Teams need autonomy.** A team should be able to change its model without coordinating with every other team.
- **The business still needs integration.** An order placed in sales must become a shipment in the warehouse and an invoice in finance.
- **Boundaries cost something.** Each boundary means translation, duplicated data, and possible inconsistency between contexts.
- **Unclear boundaries are the worst case.** Models that blur together without anyone noticing ([Big Ball of Mud](../big-ball-of-mud/)) give you the costs of integration and none of the clarity.

## Solution

Explicitly define the context within which a model applies. Evans's guidance is to set boundaries in terms of team organization, usage within specific parts of the application, and physical manifestations such as code bases and database schemas, and to keep the model strictly consistent within those bounds while not being distracted by issues outside them.

The essential moves are:

- **Name the context.** "Catalog," "Warehouse," "Shipping," "Billing." The name becomes part of how the organization talks.
- **Give it one model and one language.** Inside Warehouse, "product" can mean the physical SKU, period.
- **Give it one owner.** Ideally one team owns a context. Several teams sharing one context recreate the coordination problem. (A team can own more than one context.)
- **Make the boundary physical where you can.** A separate module or package, a separate schema, a separate deployable, a separate repository. The stronger the boundary, the less it erodes, and the more integration costs.
- **Integrate explicitly.** Contexts communicate through published contracts: events, APIs, or files, with translation at the edge. Record the relationships on a [Context Map](../context-map/).

The participants are:

- **The context**: a named boundary containing a model, its code, and usually its data.
- **The model and language**: consistent inside the context, free to differ from neighbors.
- **The owning team**.
- **Integration points**: published interfaces and translators, such as an [Anti-Corruption Layer](../anti-corruption-layer/) or [Open Host Service](../open-host-service/).

It helps to separate the problem space from the solution space. A *subdomain* (see [Decompose by Subdomain](../decompose-by-subdomain/) and [Core Domain](../core-domain/)) is a part of the business. A bounded context is a part of the software. They often line up one to one, and that is a good goal, but a legacy context may span several subdomains, and a complex subdomain may be served by more than one context.

## Structure

```mermaid
flowchart LR
    subgraph Catalog["Catalog context"]
        CP["Product: title, description, variants, price"]
    end
    subgraph Warehouse["Warehouse context"]
        WS["StockItem: sku, bin, quantity on hand"]
    end
    subgraph Shipping["Shipping context"]
        SP["Parcel: weight, dimensions, hazmat class"]
    end
    Catalog -- "ProductVariantPublished event" --> Warehouse
    Warehouse -- "StockReserved event" --> Shipping
```

Each box is a separate model of overlapping reality. The catalog's `Product` and the warehouse's `StockItem` refer to the same T-shirt, but neither model contains the other's fields. They share only an identifier (the SKU) and communicate through events whose shape is a deliberate contract. Inside each box, the team can rename, split, and refactor freely as long as the contract holds.

## Example

The example shows two contexts in one TypeScript codebase, structured as a [Modular Monolith](../modular-monolith/). Each context has its own model of a product. The catalog publishes an integration event; the warehouse translates it into its own terms at the boundary.

```typescript
// contexts/catalog/model.ts: the Catalog context's language
export interface Variant {
  sku: string;
  size: "S" | "M" | "L" | "XL";
  color: string;
}

export class Product {
  constructor(
    readonly productId: string,
    public title: string,
    public description: string,
    public priceCents: number,
    readonly variants: Variant[],
  ) {}
}

// contexts/catalog/contract.ts: the published contract, versioned on purpose
import type { Product } from "./model";

export interface ProductVariantPublishedV1 {
  type: "catalog.ProductVariantPublished.v1";
  sku: string;
  productTitle: string;
  size: string;
  color: string;
  shippingWeightGrams: number;
}

export function toPublishedEvents(product: Product, weights: Map<string, number>): ProductVariantPublishedV1[] {
  return product.variants.map((variant) => ({
    type: "catalog.ProductVariantPublished.v1",
    sku: variant.sku,
    productTitle: product.title,
    size: variant.size,
    color: variant.color,
    shippingWeightGrams: weights.get(variant.sku) ?? 0,
  }));
}
```

The warehouse does not import the catalog's `Product`. It knows only the published contract, and immediately converts it into its own model, where one SKU is one stock item with a bin location and a quantity.

```typescript
// contexts/warehouse/model.ts: the Warehouse context's language

export class StockItem {
  private onHand = 0;
  private reserved = 0;

  constructor(
    readonly sku: string,
    readonly label: string,
    readonly weightGrams: number,
    public binLocation: string | null = null,
  ) {}

  receive(quantity: number): void {
    if (quantity <= 0) throw new Error("Received quantity must be positive");
    this.onHand += quantity;
  }

  reserve(quantity: number): boolean {
    if (this.available < quantity) return false;
    this.reserved += quantity;
    return true;
  }

  get available(): number {
    return this.onHand - this.reserved;
  }
}

export interface StockItemRepository {
  findBySku(sku: string): Promise<StockItem | undefined>;
  save(item: StockItem): Promise<void>;
}

// contexts/warehouse/inbound.ts: translation at the boundary
import { StockItem, type StockItemRepository } from "./model";
import type { ProductVariantPublishedV1 } from "../catalog/contract";

export class CatalogEventTranslator {
  constructor(private readonly stockItems: StockItemRepository) {}

  async onVariantPublished(event: ProductVariantPublishedV1): Promise<void> {
    if (await this.stockItems.findBySku(event.sku)) return; // idempotent: already known
    const label = `${event.productTitle} / ${event.size} / ${event.color}`;
    await this.stockItems.save(new StockItem(event.sku, label, event.shippingWeightGrams));
  }
}
```

Wiring it together, here with an in-memory bus and repository for clarity:

```typescript
import { Product } from "./contexts/catalog/model";
import { toPublishedEvents } from "./contexts/catalog/contract";
import { StockItem, type StockItemRepository } from "./contexts/warehouse/model";
import { CatalogEventTranslator } from "./contexts/warehouse/inbound";

class InMemoryStockItems implements StockItemRepository {
  private readonly items = new Map<string, StockItem>();
  async findBySku(sku: string) { return this.items.get(sku); }
  async save(item: StockItem) { this.items.set(item.sku, item); }
}

const stockItems = new InMemoryStockItems();
const translator = new CatalogEventTranslator(stockItems);

const tee = new Product("prd-100", "Harbor Tee", "Heavyweight cotton tee", 2_800, [
  { sku: "HT-NVY-M", size: "M", color: "navy" },
  { sku: "HT-NVY-L", size: "L", color: "navy" },
]);

for (const event of toPublishedEvents(tee, new Map([["HT-NVY-M", 210], ["HT-NVY-L", 230]]))) {
  await translator.onVariantPublished(event);
}

const medium = await stockItems.findBySku("HT-NVY-M");
medium?.receive(40);
console.log(medium?.label, medium?.available); // "Harbor Tee / M / navy" 40
```

The catalog can now add SEO fields, bundle products, or rename `title` without the warehouse noticing, as long as `ProductVariantPublishedV1` stays stable. The warehouse can add lot numbers and expiry dates without bloating the catalog. In a real modular monolith, you would enforce the rule "warehouse imports only `catalog/contract`" with a lint rule or an architecture test, because the boundary is only as strong as its enforcement. In microservices, the event would travel over a broker, and the boundary would be enforced by the network and by [Database per Service](../database-per-service/).

## When to use

- The system is large enough that one model would need to serve departments with conflicting views of the same concepts.
- You hear the same word used with different meanings in different meetings ("account" in billing versus "account" in identity).
- Several teams work on the system and step on each other's changes to shared classes or tables.
- You are planning a decomposition into services and need boundaries that follow the business rather than the technology.
- You integrate with a legacy or third-party system whose model you do not want to adopt.

## When to not use

- A small application with one team and one coherent vocabulary. One context is the whole system; drawing internal boundaries adds translation without benefit.
- To split by technical layer (a "UI context" and a "database context"). Contexts follow models and language, not tiers; see [Layered Architecture](../layered-architecture/) for that concern.
- When boundaries are drawn before anyone understands the domain. Premature, hard boundaries (especially as separate services) are expensive to move; start with modules and firm them up later.
- As an excuse to duplicate a genuinely shared, stable concept that both sides should agree on. Sometimes a small [Shared Kernel](../shared-kernel/) is cheaper than two models plus translation.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each model stays coherent and small enough to understand | Translation code at every boundary |
| Teams can change their model independently | Data about the same thing is duplicated across contexts |
| Language is precise because its scope is limited | Cross-context consistency is usually eventual, not immediate |
| Natural seams for modules, services, and team ownership | Wrong boundaries are costly to move, especially once distributed |
| Legacy and third-party models can be isolated | Requires organizational agreement on ownership |

The central tension is between autonomy and integration. Strong, explicit boundaries let each context evolve quickly and keep its model clean, but every boundary needs translation, duplicated data, and contracts that someone must maintain. Weak boundaries make integration cheap today and turn the system into one tangled model tomorrow. Choose boundaries where the language changes and where team ownership naturally divides, and make their strength proportional to how independently the two sides need to move.

## Implementation notes

- **Look for linguistic seams.** The places where a word changes meaning, or where experts from different departments disagree, are strong candidates for boundaries.
- **Align with teams.** [Conway's Law](../conways-law/) says your system structure will mirror your communication structure. Use it on purpose: one team per context where possible.
- **Context does not mean microservice.** A bounded context can be a package in a monolith, a set of services, or one service. Microservices should not be smaller than a context in a way that splits one model across a network.
- **Share identifiers, not models.** Contexts commonly share IDs (SKU, customer number) and translate everything else.
- **Version integration contracts.** Treat published events and APIs as products with versions, and consider [Consumer-Driven Contracts](../consumer-driven-contracts/) to test them.
- **Enforce the boundary.** Dependency rules, separate schemas, and code ownership files keep an in-process boundary from eroding.
- **Revisit boundaries.** As understanding grows, contexts split and occasionally merge. Draw the current [Context Map](../context-map/) and update it when reality changes.

## Known uses

- Evans's *Domain-Driven Design* introduced the pattern with examples such as booking and shipping contexts in a cargo system.
- Microsoft's microservices architecture guidance uses bounded contexts as the starting point for service boundaries, including in its eShopOnContainers reference application.
- Chris Richardson's microservices.io catalog relates service decomposition by subdomain directly to DDD bounded contexts.
- Self-contained systems and many modular monolith designs use bounded contexts as their unit of modularity.

## Related patterns

- [Ubiquitous Language](../ubiquitous-language/): the language whose scope a bounded context defines.
- [Context Map](../context-map/): the map of contexts and the relationships between them.
- [Anti-Corruption Layer](../anti-corruption-layer/): a translating boundary that protects a context from a foreign model.
- [Shared Kernel](../shared-kernel/): a deliberate, small overlap between two contexts.
- [Decompose by Subdomain](../decompose-by-subdomain/): uses subdomains and contexts to find service boundaries.
- [Core Domain](../core-domain/): the subdomain whose context deserves the most modeling investment.
- [Modular Monolith](../modular-monolith/): one deployable with contexts as enforced modules.
- [Microservice Architecture](../microservice-architecture/): a style where contexts often become independently deployable services.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 14, "Maintaining Model Integrity". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 2, "Domains, Subdomains, and Bounded Contexts". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Martin Fowler, "BoundedContext", martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021.
- Microsoft, "Designing a DDD-oriented microservice", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Chris Richardson, "Pattern: Decompose by subdomain", microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- Wikipedia, "Domain-driven design". <https://en.wikipedia.org/wiki/Domain-driven_design>
