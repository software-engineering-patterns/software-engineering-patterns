---
title: Mapper
slug: mapper
category: enterprise-application
kind: pattern
summary: Put an independent object between two subsystems that must exchange data, so that each can work without knowing the other or the mapper exists.
aliases: []
tags:
  - poeaa
  - decoupling
  - integration
  - translation
related:
  - data-mapper
  - gateway
  - mediator
  - observer
  - data-transfer-object
  - message-translator
  - messaging-mapper
  - anti-corruption-layer
---

# Mapper

## Summary

A mapper is an object that sets up communication between two independent objects or subsystems, where neither side should depend on the other. It reads from one side, translates, and writes to the other, and neither side knows that the mapper is there. Fowler lists it as a base pattern in *Patterns of Enterprise Application Architecture*; its best-known specialization is [Data Mapper](../data-mapper/), which connects a domain model to a relational database without either knowing about the other.

## Intent

Keep two subsystems fully insulated from each other while still moving data between them, by placing all knowledge of both sides in a third object that sits outside both.

## Problem

A furniture retailer has two subsystems built by different teams. The warehouse system tracks stock per site in its own terms: item codes like `SOFA-GRY-3S`, on-hand units, reserved units, and site identifiers for three distribution centers. The storefront catalog shows customers a product page with an availability badge ("In stock", "Only a few left", "Out of stock") and a "ships from" region, keyed by product IDs that marketing assigns.

The storefront needs to reflect stock changes within seconds. The obvious fix is to have the warehouse code call the catalog whenever stock changes, or to have the catalog query warehouse tables on every page view. Both create a dependency that neither team wants. If the warehouse calls the catalog, warehouse code now has to know about badges, marketing product IDs, and storefront regions, and every catalog change risks breaking stock processing. If the catalog reads warehouse tables, a warehouse schema change takes down product pages.

Worse, the mapping between the two is real business logic. One product ID can correspond to several item codes (the same sofa in a flat-packed and an assembled version). "Only a few left" means fewer than five sellable units across all sites, where sellable means on hand minus reserved. "Ships from" depends on which sites have stock. That logic belongs to neither team's core model, yet someone has to own it.

## Context and forces

- **Each subsystem should be understandable on its own.** Its model should reflect its own domain, not its neighbor's.
- **The subsystems must still exchange data.** Changes on one side need to show up on the other, sometimes quickly.
- **Translation logic is real logic.** Identifier mapping, unit conversion, aggregation, and thresholds need a home and tests.
- **Teams and release cycles differ.** Neither side should have to coordinate a release just because the other changed.
- **Something has to trigger the mapper.** If neither side knows about it, it must be invoked by a third party or by listening to events one side already publishes.
- **Extra layers cost effort.** A mapper is one more component with knowledge of two models, so it changes whenever either side does.

## Solution

Create an object that knows both sides and that neither side knows. The mapper reads data from one subsystem through that subsystem's normal interface, translates it into the other subsystem's terms, and writes it through the other's normal interface. Each subsystem keeps its own model and its own public API, unaware of the arrangement.

Because the subsystems do not know the mapper, it cannot be called by them directly. Fowler notes two common ways to invoke it: a third party (such as a [Service Layer](../service-layer/) operation or the application's composition root) drives it, or the mapper registers as an [Observer](../observer/) of events that one subsystem already publishes for its own reasons.

The participants are:

- **Source subsystem**: owns its data and publishes it through its own interface or events.
- **Target subsystem**: accepts data through its own interface.
- **Mapper**: holds the translation rules, identifier correspondence, and any aggregation. It depends on both sides; nothing depends on it, apart from whatever starts it.
- **Trigger**: the event subscription or third-party caller that runs the mapper.

Mapper is easy to mix up with neighboring patterns:

- A [Gateway](../gateway/) is called by its client; the client knows the gateway and depends on its interface. With a mapper, neither side knows it exists.
- A [Mediator](../mediator/) coordinates objects that are aware of it and talk through it. A mapper's subsystems are unaware of it.
- A [Data Transfer Object](../data-transfer-object/) assembler is a mapper between a domain model and a wire format, and [Data Mapper](../data-mapper/) is one between a domain model and a database schema.
- In messaging systems, the same idea appears as [Message Translator](../message-translator/) (between message formats) and [Messaging Mapper](../messaging-mapper/) (between domain objects and messages).

## Structure

```mermaid
flowchart LR
    subgraph Warehouse
        L[StockLedger]
    end
    subgraph Storefront
        C[Catalog]
    end
    L -- "stockChanged event" --> M[StockAvailabilityMapper]
    M -- "reads per-site stock" --> L
    M -- "setAvailability(productId, badge, regions)" --> C
    Root[Composition root] -. "creates and subscribes" .-> M
```

The warehouse ledger publishes `stockChanged` events, which it would do anyway for its own reports and reorder logic. The composition root creates the mapper and subscribes it. On each event, the mapper looks up which product the item belongs to, reads stock for every item code of that product, computes the badge and regions, and calls the catalog. The arrows show that the warehouse and the storefront have no edge between them.

## Example

Each subsystem exposes its own interface in its own vocabulary. Neither imports anything from the other or from the mapper.

```typescript
// warehouse/ledger.ts: knows nothing about the storefront
export type SiteId = "ATL" | "DAL" | "RNO";
export interface StockLevel { itemCode: string; siteId: SiteId; onHandUnits: number; reservedUnits: number }
export interface StockChanged { itemCode: string; siteId: SiteId; occurredAt: Date }

export interface StockLedger {
  levelsFor(itemCode: string): Promise<StockLevel[]>;
  onStockChanged(listener: (event: StockChanged) => void | Promise<void>): () => void; // returns unsubscribe
}

// storefront/catalog.ts: knows nothing about the warehouse
export type AvailabilityBadge = "in-stock" | "low-stock" | "out-of-stock";
export type ShippingRegion = "east" | "central" | "west";

export interface Catalog {
  setAvailability(productId: string, badge: AvailabilityBadge, shipsFrom: ShippingRegion[]): Promise<void>;
}
```

The mapper knows both vocabularies and the rules that connect them:

```typescript
// integration/stock-availability-mapper.ts
import type { Catalog, ShippingRegion, AvailabilityBadge } from "../storefront/catalog";
import type { SiteId, StockChanged, StockLedger } from "../warehouse/ledger";

export interface ItemCatalogLink { itemCode: string; productId: string }

const REGION_BY_SITE: Record<SiteId, ShippingRegion> = { ATL: "east", DAL: "central", RNO: "west" };

export class StockAvailabilityMapper {
  private readonly productByItem = new Map<string, string>();
  private readonly itemsByProduct = new Map<string, string[]>();

  constructor(
    private readonly ledger: StockLedger,
    private readonly catalog: Catalog,
    links: ItemCatalogLink[],
    private readonly lowStockThreshold = 5,
  ) {
    for (const { itemCode, productId } of links) {
      this.productByItem.set(itemCode, productId);
      this.itemsByProduct.set(productId, [...(this.itemsByProduct.get(productId) ?? []), itemCode]);
    }
  }

  start(): () => void {
    return this.ledger.onStockChanged((event) => this.handle(event));
  }

  async handle(event: StockChanged): Promise<void> {
    const productId = this.productByItem.get(event.itemCode);
    if (!productId) return; // internal items (packaging, spare parts) are not sold online
    await this.syncProduct(productId);
  }

  async syncProduct(productId: string): Promise<void> {
    const itemCodes = this.itemsByProduct.get(productId) ?? [];
    const levels = (await Promise.all(itemCodes.map((code) => this.ledger.levelsFor(code)))).flat();

    const sellableBySite = new Map<SiteId, number>();
    for (const level of levels) {
      const sellable = Math.max(0, level.onHandUnits - level.reservedUnits);
      sellableBySite.set(level.siteId, (sellableBySite.get(level.siteId) ?? 0) + sellable);
    }

    const total = [...sellableBySite.values()].reduce((sum, units) => sum + units, 0);
    const badge: AvailabilityBadge =
      total === 0 ? "out-of-stock" : total < this.lowStockThreshold ? "low-stock" : "in-stock";
    const regions = [...sellableBySite]
      .filter(([, units]) => units > 0)
      .map(([site]) => REGION_BY_SITE[site])
      .sort();

    await this.catalog.setAvailability(productId, badge, regions);
  }
}
```

The composition root is the only place that knows all three:

```typescript
import { StockAvailabilityMapper } from "./integration/stock-availability-mapper";
import type { Catalog } from "./storefront/catalog";
import type { StockLedger } from "./warehouse/ledger";

declare const ledger: StockLedger;
declare const catalog: Catalog;
declare function loadItemCatalogLinks(): Promise<{ itemCode: string; productId: string }[]>;

const mapper = new StockAvailabilityMapper(ledger, catalog, await loadItemCatalogLinks());
const stop = mapper.start();

// A nightly reconciliation uses the same mapper as a third-party trigger.
export async function reconcileAll(productIds: string[]): Promise<void> {
  for (const id of productIds) await mapper.syncProduct(id);
}

process.on("SIGTERM", stop);
```

The warehouse team can rename sites, add a fourth distribution center, or change how reservations work, and the catalog team can redesign badges, without touching each other's code. Only the mapper and its tests change, and those tests are simple: a fake ledger with a few stock levels, a fake catalog that records calls, and assertions on the badge and regions.

## When to use

- Two subsystems must exchange data, and you do not want either to depend on the other.
- The subsystems are owned by different teams or released on different schedules.
- The translation involves real rules (identifier correspondence, aggregation, thresholds, unit conversion) that belong to neither side.
- One side already publishes events or exposes queries that a third party can use to drive the mapping.
- You expect either side to be replaced, such as a new warehouse system or a headless storefront, and want the change confined to one component.

## When to not use

- One subsystem is a client of the other and may reasonably depend on it. A [Gateway](../gateway/) owned by the client is simpler.
- The two sides are so tightly related that they share a model. Mapping between nearly identical structures produces boilerplate that only adds lag and bugs.
- You need to coordinate a conversation among several objects that can reasonably know a coordinator; that is a [Mediator](../mediator/).
- The integration crosses a messaging system between separately deployed services. Use the messaging forms, [Message Translator](../message-translator/) or [Messaging Mapper](../messaging-mapper/), which address delivery and format concerns as well.
- The relationship is between your domain and your database; use the specialized [Data Mapper](../data-mapper/) or an ORM rather than a hand-rolled general mapper.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Neither subsystem depends on the other or on the mapper | The mapper depends on both and must change when either changes |
| Translation rules live in one testable place | Invocation is indirect, which makes the flow harder to trace |
| Subsystems can be replaced or evolved independently | Event-driven mappers introduce lag and eventual consistency |
| Each subsystem keeps a clean model in its own vocabulary | Easy to overuse, adding mapping layers that translate nothing |
| Supports several triggers: events, batch jobs, explicit calls | Failures in the mapper can go unnoticed if no one owns it |

The central tension is insulation against indirection. A mapper gives each subsystem the freedom to ignore the other entirely, which is valuable when teams, release cycles, or vendors differ. The cost is that nothing in either codebase tells you the mapper is there: a reader of the warehouse code will not find any sign that a stock change updates product pages. Make the mapper easy to find (one integration module, clear naming, registration in the composition root) and give it an owner, metrics, and tests, or the freedom it buys turns into mystery.

## Implementation notes

- **Keep the mapper outside both subsystems.** Put it in an integration module that imports from both; nothing in either subsystem should import from it.
- **Read the full picture, not just the event.** Events may arrive out of order or be dropped. Recomputing from current state, as `syncProduct` does, is more robust than applying deltas.
- **Provide a reconciliation path.** A periodic full sync through the same mapper repairs anything an event-driven path missed.
- **Make it idempotent.** Running the mapper twice for the same change should leave the target in the same state.
- **Store correspondence data explicitly.** Identifier links such as item code to product ID often deserve their own table and admin screen.
- **Test it in isolation.** Fakes of both sides plus assertions on translated output give fast, focused tests; add one integration test for wiring.
- **Watch for bidirectional mapping.** Two-way mappers need loop prevention and a rule for which side wins on conflicting changes.

## Known uses

- Object-relational mapping tools such as Hibernate, Entity Framework, and TypeORM implement Data Mapper, the database form of this pattern.
- Object-to-object mapping libraries such as MapStruct for Java and AutoMapper for .NET generate mappers between domain objects and DTOs or view models.
- Integration platforms and enterprise service buses host translators that map between independent applications' formats, as described in *Enterprise Integration Patterns*.

## Related patterns

- [Data Mapper](../data-mapper/): the specialization that maps between in-memory objects and database tables.
- [Gateway](../gateway/): the client knows and calls the gateway; with a mapper, neither side knows.
- [Mediator](../mediator/): colleagues know the mediator and communicate through it; mapper's subsystems are oblivious.
- [Observer](../observer/): a common way to trigger a mapper without the source knowing about it.
- [Data Transfer Object](../data-transfer-object/): its assembler is a mapper between the domain model and the transfer format.
- [Message Translator](../message-translator/): the messaging counterpart that transforms message formats between systems.
- [Messaging Mapper](../messaging-mapper/): maps domain objects to and from messages without either knowing the other.
- [Anti-Corruption Layer](../anti-corruption-layer/): a larger boundary between bounded contexts, often built from mappers and gateways.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 18, "Base Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Mapper", catalog of *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/mapper.html>
- Martin Fowler, "Data Mapper", catalog of *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler, "Gateway", martinfowler.com, 2021. Compares gateway with mediator and adapter. <https://martinfowler.com/articles/gateway-pattern.html>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, "Messaging Mapper". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingMapper.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The source of Mediator and Observer.
- MapStruct documentation. <https://mapstruct.org/>
