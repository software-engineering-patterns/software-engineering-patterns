---
title: Stovepipe System
slug: stovepipe-system
category: anti-patterns
kind: anti-pattern
summary: Subsystems built and integrated one at a time with ad hoc, point-to-point connections, so the whole is brittle, hard to extend, and impossible to reason about.
aliases:
  - Ad hoc integration
  - Point-to-point spaghetti
  - Integration spaghetti
tags:
  - architecture
  - integration
  - interoperability
  - coupling
related:
  - canonical-data-model
  - anti-corruption-layer
  - message-broker
  - published-language
  - open-host-service
  - big-ball-of-mud
  - vendor-lock-in
  - distributed-monolith
---

# Stovepipe System

## Summary

A stovepipe system is a set of subsystems that were each built for one purpose, then wired together one connection at a time, with no shared interfaces, no shared vocabulary, and no architecture for how they talk. Every new integration is custom work: a bespoke file export here, a direct database read there, a hand-written mapping in between. The result works, mostly, but it is brittle and expensive to change, and adding the next subsystem costs more than adding the last one.

The term comes from the image of a vertical pipe: each subsystem is a tall, narrow column that does its own job and has no horizontal connections to its neighbors except the ones someone cut through by hand. Brown, Malveau, McCormick, and Mowbray made it a named anti-pattern in *AntiPatterns* (1998), and the [Wikipedia article on stovepipe systems](https://en.wikipedia.org/wiki/Stovepipe_system) traces the same usage in government and military procurement.

## Also known as

People describe this as "ad hoc integration", "point-to-point spaghetti", or "integration spaghetti". Brown et al. also describe a larger relative, the Stovepipe Enterprise, where whole departments build incompatible systems because nobody coordinates technology choices across the organization; that version is often called "islands of automation", and its organizational cause is an [information silo](https://en.wikipedia.org/wiki/Information_silo). This page covers the system level: one product or platform whose internal parts are integrated by hand.

Keep it separate from two neighbors. A [Big Ball of Mud](../big-ball-of-mud/) has no discernible structure *inside* a codebase; a stovepipe system may have perfectly clean subsystems with tangled connections *between* them. A [Distributed Monolith](../distributed-monolith/) is a set of services so coupled that they must deploy together; a stovepipe system's parts often deploy independently, but every integration is a one-off that breaks when either end changes.

## Symptoms

- **The integration diagram is a mesh.** With *n* subsystems connected point to point, you can need up to *n(n-1)/2* connections. Five systems, ten integrations; ten systems, forty-five. Each line on the diagram is its own code, its own format, and its own failure mode.
- **The same concept has many shapes.** "Customer" is `cust_no` in billing, `customerId` in orders, and `ACCOUNT_REF` in the warehouse. Each integration maps between two of these by hand, and the mappings disagree about edge cases.
- **Integrations use whatever was handy.** A nightly CSV (comma-separated values) file, a direct query against another team's database, a SOAP call, a shared folder. There is no house style because nobody decided one.
- **Small changes cause distant breakage.** Renaming a column in the warehouse database breaks a report in finance that nobody knew read it.
- **Knowledge lives in people.** Only one engineer understands how orders get to billing, and the documentation is a whiteboard photo from three years ago.
- **Estimates for "just connect X to Y" are large and unpredictable.** Every new integration rediscovers the quirks of both ends.
- **Duplicated logic at the seams.** Validation, currency conversion, and identifier lookup are implemented in several integration scripts, slightly differently each time.

## Causes

- **Incremental delivery without integration architecture.** Each subsystem was delivered on its own schedule, and integration was treated as a task at the end of each project rather than a design concern for the whole.
- **No shared data model or interface standard.** Without an agreed [canonical model](https://en.wikipedia.org/wiki/Canonical_model) or protocol, every pair of systems negotiates its own.
- **Separate teams, separate budgets.** By [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law), systems owned by groups that do not coordinate end up with interfaces that do not coordinate either.
- **Acquisitions and packaged software.** A purchased product and an acquired company's platform arrive with their own models, and the quickest way to connect them is a direct, custom bridge.
- **Short-term incentives.** A direct database read takes an afternoon. A proper interface takes a design review. Under deadline pressure, the afternoon wins, and the debt compounds.
- **Lack of abstraction.** Brown et al. identify the missing piece as an architecture that defines common, abstract interfaces across subsystems, so each subsystem exposes the same kind of service rather than its internals.

## Consequences

- **Change is slow and risky.** Every integration point is a contract nobody wrote down. Changing a subsystem means finding all its unseen consumers first.
- **Integration cost grows faster than the system.** Each new subsystem must be connected to several existing ones, and each connection is custom work.
- **Data quality suffers.** Inconsistent mappings mean the same customer has different addresses in different places, and reconciliation becomes a recurring job.
- **Operations are fragile.** Batch files arrive late or half-written, direct queries lock tables, and failures surface hours later in a system far from the cause.
- **Replacement is very hard.** Retiring a subsystem means rebuilding every bespoke integration it had. This is how a stovepipe system turns into [Vendor Lock-In](../vendor-lock-in/) even with no vendor involved.
- **[Interoperability](https://en.wikipedia.org/wiki/Interoperability) with outside partners is poor.** If you cannot integrate your own systems consistently, exposing a clean interface to customers or partners means building yet another custom adapter.

## Example

An online retailer has three subsystems: an order service, a billing system bought from a vendor, and a warehouse system built in-house years ago. Each integration was written when it was needed.

```typescript
// Order service: its own model.
interface Order {
  orderId: string;
  customerId: string;
  lines: { sku: string; qty: number; priceCents: number }[];
  placedAt: Date;
}

// Integration 1: orders -> billing, hand-written CSV export dropped on a share.
export function exportOrdersForBilling(orders: Order[]): string {
  const rows = orders.flatMap((o) =>
    o.lines.map((l) =>
      // Billing wants dollars with two decimals and a "CUST-" prefix.
      [`CUST-${o.customerId}`, o.orderId, l.sku, l.qty, (l.priceCents / 100).toFixed(2)].join(","),
    ),
  );
  return ["cust_no,order_ref,item,quantity,amount", ...rows].join("\n");
}

// Integration 2: orders -> warehouse, direct insert into the warehouse database.
export async function pushOrderToWarehouse(db: SqlClient, order: Order): Promise<void> {
  for (const line of order.lines) {
    await db.query(
      "INSERT INTO PICK_REQ (ACCOUNT_REF, ORD, ITEM_CODE, QTY, REQ_DATE) VALUES (?, ?, ?, ?, ?)",
      // Warehouse item codes are upper case and padded to 12 characters.
      [order.customerId.padStart(10, "0"), order.orderId, line.sku.toUpperCase().padEnd(12), line.qty, order.placedAt],
    );
  }
}

// Integration 3: warehouse -> billing, a script that reads warehouse tables
// to bill for shipping, with its own copy of the identifier rules.
export async function billShipping(warehouseDb: SqlClient, billingApi: BillingApi): Promise<void> {
  const shipped = await warehouseDb.query<{ ACCOUNT_REF: string; ORD: string; WEIGHT_KG: number }>(
    "SELECT ACCOUNT_REF, ORD, WEIGHT_KG FROM SHIPMENTS WHERE BILLED = 'N'",
  );
  for (const s of shipped) {
    const custNo = `CUST-${s.ACCOUNT_REF.replace(/^0+/, "")}`;
    await billingApi.addCharge(custNo, s.ORD, "SHIPPING", s.WEIGHT_KG * 1.25);
    await warehouseDb.query("UPDATE SHIPMENTS SET BILLED = 'Y' WHERE ORD = ?", [s.ORD]);
  }
}

interface SqlClient {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}
interface BillingApi {
  addCharge(custNo: string, orderRef: string, kind: string, amountDollars: number): Promise<void>;
}
```

Each function is small and was reasonable on the day it was written. Together they form a stovepipe:

- Three different encodings of customer identity, with conversion rules duplicated in two places. A customer ID that legitimately starts with zero is silently corrupted by the `replace(/^0+/, "")` in integration 3.
- The warehouse's table layout is now a public interface used by two other systems, so the warehouse team cannot rename a column.
- Money moves as cents, dollars-as-string, and dollars-as-float, depending on the path.
- Adding a fourth subsystem, say a returns service, means writing integrations to all three, each with its own copy of these rules.

## Refactored solution

The cure is to introduce the architecture that was missing: a small number of well-defined, shared interfaces that every subsystem speaks, plus translation at each subsystem's edge. Brown et al. frame this as defining common abstract interfaces across subsystems; the integration literature gives you the concrete tools. Hohpe and Woolf's *Enterprise Integration Patterns* recommend a [Canonical Data Model](../canonical-data-model/) so each system translates once to a shared format rather than to every other format, and a [Message Broker](../message-broker/) so systems publish and subscribe instead of calling each other point to point. In domain-driven design terms, each subsystem offers an [Open Host Service](../open-host-service/) with a [Published Language](../published-language/), and legacy or vendor systems sit behind an [Anti-Corruption Layer](../anti-corruption-layer/).

```typescript
// The published language: one shape for each shared concept.
export interface CustomerRef { readonly id: string } // opaque, never reformatted
export interface Money { readonly amountMinor: number; readonly currency: "USD" | "EUR" }

export type IntegrationEvent =
  | { type: "order.placed"; orderId: string; customer: CustomerRef; lines: { sku: string; qty: number; price: Money }[]; at: string }
  | { type: "shipment.dispatched"; orderId: string; customer: CustomerRef; weightKg: number; at: string };

export interface EventBus {
  publish(event: IntegrationEvent): Promise<void>;
  subscribe<T extends IntegrationEvent["type"]>(
    type: T,
    handler: (event: Extract<IntegrationEvent, { type: T }>) => Promise<void>,
  ): void;
}

// Each legacy or vendor system gets exactly one translator at its edge.
export class WarehouseAdapter {
  constructor(private readonly db: SqlClient, private readonly bus: EventBus) {
    bus.subscribe("order.placed", (e) => this.createPickRequest(e));
  }

  private async createPickRequest(e: Extract<IntegrationEvent, { type: "order.placed" }>): Promise<void> {
    for (const line of e.lines) {
      await this.db.query(
        "INSERT INTO PICK_REQ (ACCOUNT_REF, ORD, ITEM_CODE, QTY, REQ_DATE) VALUES (?, ?, ?, ?, ?)",
        [toWarehouseAccount(e.customer), e.orderId, line.sku.toUpperCase().padEnd(12), line.qty, new Date(e.at)],
      );
    }
  }

  // Called by the warehouse's own dispatch job, which owns its tables.
  async onDispatched(row: { ORD: string; ACCOUNT_REF: string; WEIGHT_KG: number }): Promise<void> {
    await this.bus.publish({
      type: "shipment.dispatched",
      orderId: row.ORD,
      customer: fromWarehouseAccount(row.ACCOUNT_REF),
      weightKg: row.WEIGHT_KG,
      at: new Date().toISOString(),
    });
  }
}

// Identifier translation lives in one place per system, and is reversible.
const accountMap = new Map<string, string>(); // warehouse ref -> canonical id
function toWarehouseAccount(c: CustomerRef): string {
  const ref = c.id.padStart(10, "0");
  accountMap.set(ref, c.id);
  return ref;
}
function fromWarehouseAccount(ref: string): CustomerRef {
  const id = accountMap.get(ref);
  if (!id) throw new Error(`Unknown warehouse account ${ref}`);
  return { id };
}

export class BillingAdapter {
  constructor(private readonly api: BillingApi, bus: EventBus) {
    bus.subscribe("shipment.dispatched", async (e) => {
      const cents = Math.round(e.weightKg * 125);
      await this.api.addCharge(`CUST-${e.customer.id}`, e.orderId, "SHIPPING", cents / 100);
    });
  }
}

interface SqlClient { query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]> }
interface BillingApi { addCharge(custNo: string, orderRef: string, kind: string, amountDollars: number): Promise<void> }
```

The order service now publishes `order.placed` and knows nothing about the warehouse or billing. Each vendor or legacy quirk (zero padding, the `CUST-` prefix, dollars as decimals) appears exactly once, inside the adapter for that system. A returns service joins by subscribing to the events it needs and publishing its own; it writes one adapter instead of three integrations. In production, the identifier map would be a persistent lookup table rather than an in-memory `Map`.

You do not need to do this in one step. A workable migration:

1. **Inventory the integrations.** Draw the actual mesh, including the direct database reads nobody admits to.
2. **Define the published language** for the two or three concepts that cross the most boundaries, usually customer, order, and money.
3. **Wrap one subsystem** behind an adapter that speaks the new language, and run the old and new paths side by side using a [Parallel Run](../parallel-run/) until they agree.
4. **Move consumers one at a time** off direct access and onto the published interface, using the [Strangler Fig Application](../strangler-fig-application/) approach.
5. **Close the back doors.** Revoke cross-system database credentials once nothing uses them.

Be careful not to replace a stovepipe with an "enterprise model" so large and abstract that every team fights over it. A canonical model should cover what crosses boundaries, not everything each system stores internally.

## When to use

A point-to-point, ad hoc connection is sometimes the right call:

- **Two systems, one integration, no plans for more.** An architecture for integration is overhead when there is only one line on the diagram.
- **A short-lived bridge during a migration.** A direct sync between an old system and its replacement, scheduled for deletion, does not need a canonical model.
- **Prototypes and proofs of concept.** You are testing whether the integration is valuable, not building it to last.
- **A system that is about to be retired.** Investing in clean interfaces for a system with six months to live is waste; contain it instead.

## When to not use

- **When three or more systems share the same concepts.** The mesh grows quadratically, and translation logic starts to duplicate.
- **When subsystems are owned by different teams.** Undocumented, ad hoc contracts across team boundaries break silently, and coordination becomes the bottleneck.
- **When you expect to add, replace, or outsource subsystems.** Clean interfaces are what make replacement possible.
- **When the integration reads another system's database directly.** This turns private schemas into public contracts. Prefer [Database per Service](../database-per-service/) with an explicit interface.
- **When data consistency matters to customers or auditors.** Inconsistent mappings across many integrations are a reliable source of billing and reporting errors.

## Related patterns

- [Canonical Data Model](../canonical-data-model/): the shared format that collapses many pairwise mappings into one per system.
- [Message Broker](../message-broker/): replaces point-to-point calls with publish and subscribe through a central hub.
- [Anti-Corruption Layer](../anti-corruption-layer/): isolates a legacy or vendor subsystem's model from the rest.
- [Published Language](../published-language/) and [Open Host Service](../open-host-service/): the domain-driven design names for a shared, documented integration interface.
- [Big Ball of Mud](../big-ball-of-mud/): the same lack of structure, inside a codebase rather than between systems.
- [Distributed Monolith](../distributed-monolith/): services that look separate but cannot change independently, a modern form of the same coupling.
- [Vendor Lock-In](../vendor-lock-in/): stovepipe integrations against a vendor's proprietary interfaces are one of the main ways lock-in happens.
- [Strangler Fig Application](../strangler-fig-application/): the incremental way out.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. "Skip" McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. The original entries for Stovepipe System and Stovepipe Enterprise.
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- Gregor Hohpe and Bobby Woolf, "Canonical Data Model". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Context maps, Open Host Service, Published Language, and Anti-Corruption Layer.
- Microsoft, "Anti-corruption Layer pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Martin Fowler, "StranglerFigApplication", martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Martin Fowler, "ConwaysLaw", martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- Wikipedia, "Stovepipe system". <https://en.wikipedia.org/wiki/Stovepipe_system>
- Wikipedia, "Enterprise application integration". <https://en.wikipedia.org/wiki/Enterprise_application_integration>
