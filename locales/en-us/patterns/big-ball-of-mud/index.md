---
title: Big Ball of Mud
slug: big-ball-of-mud
category: anti-patterns
kind: anti-pattern
summary: A system with no recognizable architecture, where every part reaches into every other part and structure exists only by accident.
aliases:
  - Shantytown
  - Spaghetti architecture
tags:
  - architecture
  - modularity
  - coupling
  - technical-debt
  - legacy-code
related:
  - spaghetti-code
  - god-object
  - lava-flow
  - modular-monolith
  - layered-architecture
  - strangler-fig-application
  - bounded-context
  - distributed-monolith
---

# Big Ball of Mud

## Summary

A big ball of mud is a system whose architecture you cannot draw, because there isn't one. Modules share tables, globals, and private helpers freely; dependencies run in every direction; and the only reliable map of the system lives in the heads of the people who have been there longest. Brian Foote and Joseph Yoder named it in 1997 and observed, uncomfortably, that it is probably the most common architecture in working software.

## Also known as

Foote and Yoder use "shantytown" for the same idea: housing built quickly, from whatever was at hand, by people with no plan beyond tonight's shelter. You will also hear "spaghetti architecture", "the monolith" (said with a sigh, and not to be confused with a deliberately designed [Modular Monolith](../modular-monolith/)), or simply the name of the product.

## Symptoms

A ball of mud is a whole-system property, so the symptoms show up in how the system is changed and talked about, not in any one file:

- **Nobody can draw the architecture.** Ask three senior engineers for a box-and-arrow diagram and you get three different pictures, each with a box labeled "core" that everything points to.
- **Dependencies run in every direction.** Billing imports orders, orders imports inventory, inventory imports billing. Cycles are normal. Removing any module breaks compilation in a dozen unrelated places.
- **Shared data with no owner.** Every module reads and writes the same database tables. A column added for reporting changes the behavior of checkout because both happen to use the same row.
- **Global state as the integration mechanism.** Modules talk through mutable singletons, environment flags, and shared caches rather than through explicit interfaces.
- **Changes ripple unpredictably.** A small feature requires edits in many places, the [Shotgun Surgery](../shotgun-surgery/) smell at system scale, and you only find the last place when production breaks.
- **Duplicated concepts with slightly different rules.** There are four functions that compute an order total, and they disagree about discounts.
- **Onboarding by apprenticeship.** New hires cannot learn the system from code or docs; they learn it by shadowing someone for months.
- **Fear-driven development.** Engineers prefer adding a new branch next to old code over changing old code, because nobody knows what else depends on it.

## Causes

Foote and Yoder were careful to say that mud is not simply the product of bad engineers. It is the natural result of forces that every project feels: time, cost, experience, skill, visibility, complexity, change, and scale. A few of those forces do most of the damage:

- **Throwaway code that was not thrown away.** A prototype or a quick script proves its value, gets users, and becomes the foundation. Nothing in it was designed to carry weight.
- **Piecemeal growth without stewardship.** Systems grow one feature at a time. Each feature lands wherever the code it needed already lived. Without someone periodically reshaping the whole, the shape becomes an accident of history. [Lehman's laws of software evolution](https://en.wikipedia.org/wiki/Lehman%27s_laws_of_software_evolution) predict exactly this: an evolving program's complexity increases unless work is done to reduce it.
- **Architecture is invisible to the people paying for it.** A customer sees features, not module boundaries. Under deadline pressure, the work nobody can see is the first to go, and the [technical debt](https://en.wikipedia.org/wiki/Technical_debt) compounds.
- **Turnover.** The people who knew why a boundary existed leave, and the next person crosses it because nothing stops them.
- **Unclear domain language.** When the team has never agreed what an "account" or an "order" is, there is no principled place to draw a line, so no line gets drawn.
- **Organizational structure.** By [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law), a system tends to mirror the communication structure of the organization that builds it. If everyone works on everything, the code will reflect that.

## Consequences

- **Change gets slower every quarter.** Fowler's Design Stamina Hypothesis captures the curve: a system without good internal design may be faster to build at first, but the cost of each new feature keeps rising until the team spends most of its time working around the code.
- **Risk is hard to estimate.** Because nothing is isolated, you cannot reason about the blast radius of a change. Every release is a gamble, so teams release less often, which makes each release bigger and riskier.
- **Testing is expensive.** Without seams between modules, the only reliable tests are end-to-end, and they are slow and brittle.
- **Knowledge concentrates in a few people.** Those people become bottlenecks and single points of failure.
- **Scaling the team does not scale output.** Adding developers adds merge conflicts and coordination, because everyone is editing the same tangle.
- **Rewrites look tempting and usually fail.** The mud contains years of undocumented business rules. A [Big Bang Rewrite](../big-bang-rewrite/) has to rediscover all of them while the old system keeps changing underneath it.

It is worth naming how a big ball of mud differs from its neighbors in this catalog. [Spaghetti Code](../spaghetti-code/) is tangled control flow inside a function or module; a ball of mud is tangled dependencies between modules, and it usually contains plenty of spaghetti. A [God Object](../god-object/) is one class that hoards responsibility; it is often the dense core of the mud. A [Distributed Monolith](../distributed-monolith/) is what you get if you split a ball of mud into services without fixing the coupling: the same tangle, now with network calls.

## Example

Here is a slice of an online store's backend. Three folders exist (`orders`, `inventory`, `billing`), which looks like structure, but the folders are decorative: each one reaches into the others' data and internals.

```typescript
// shared/db.ts: imported by every module
export declare const db: {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
};
export const globals = { currentUserId: "", freeShippingPromo: false, lastOrderId: "" };

// inventory/stock.ts
import { db, globals } from "../shared/db";
import { recalculateOrderTotal } from "../orders/checkout"; // cycle

export const stockCache = new Map<string, number>();

export async function reserveStock(sku: string, qty: number): Promise<void> {
  await db.query("UPDATE products SET stock = stock - $1 WHERE sku = $2", [qty, sku]);
  stockCache.set(sku, (stockCache.get(sku) ?? 0) - qty);
  // A backorder changes the price, so inventory "helps" by fixing the order.
  if ((stockCache.get(sku) ?? 0) < 0) await recalculateOrderTotal(globals.lastOrderId);
}

// orders/checkout.ts
import { db, globals } from "../shared/db";
import { reserveStock, stockCache } from "../inventory/stock";
import { issueInvoice } from "../billing/invoices";

export async function checkout(cartId: string): Promise<string> {
  const [cart] = await db.query<{ id: string; items_json: string }>(
    "SELECT id, items_json FROM carts WHERE id = $1", [cartId]);
  const items: { sku: string; qty: number }[] = JSON.parse(cart.items_json);

  const orderId = crypto.randomUUID();
  globals.lastOrderId = orderId; // read later by inventory and billing
  await db.query("INSERT INTO orders (id, user_id, status) VALUES ($1, $2, 'new')",
    [orderId, globals.currentUserId]);

  for (const item of items) {
    if (!stockCache.has(item.sku)) {
      // Reads inventory's table directly because the cache was cold once in 2021.
      const [row] = await db.query<{ stock: number }>("SELECT stock FROM products WHERE sku = $1", [item.sku]);
      stockCache.set(item.sku, row.stock);
    }
    await reserveStock(item.sku, item.qty);
  }
  await recalculateOrderTotal(orderId);
  await issueInvoice(); // which order? the one in globals, hopefully
  return orderId;
}

export async function recalculateOrderTotal(orderId: string): Promise<void> {
  const shipping = globals.freeShippingPromo ? 0 : 499;
  await db.query(
    "UPDATE orders SET total_cents = (SELECT SUM(price_cents * qty) FROM order_lines WHERE order_id = $1) + $2 WHERE id = $1",
    [orderId, shipping]);
}

// billing/invoices.ts
import { db, globals } from "../shared/db";

export async function issueInvoice(): Promise<void> {
  const [order] = await db.query<{ id: string; total_cents: number }>(
    "SELECT id, total_cents FROM orders WHERE id = $1", [globals.lastOrderId]);
  // Billing also flips order status, because that was the quickest place to add it.
  await db.query("UPDATE orders SET status = 'invoiced' WHERE id = $1", [order.id]);
  await db.query("INSERT INTO invoices (order_id, amount_cents) VALUES ($1, $2)", [order.id, order.total_cents]);
}
```

None of these lines is outrageous on its own. Each was a sensible local fix. Together they produce a system where two concurrent checkouts can invoice the wrong order through `globals.lastOrderId`, where inventory and orders cannot be loaded or tested without each other, and where three modules own the `orders.status` column. Ask "who is allowed to change an order's total?" and the honest answer is "anyone".

## Refactored solution

You do not fix a ball of mud with a rewrite. You fix it the way Foote and Yoder suggest: keep it working, sweep the worst messes behind an interface, and grow structure piece by piece. The target is usually a [Modular Monolith](../modular-monolith/): one deployable, with modules that own their data and talk only through published interfaces.

```typescript
// inventory/index.ts: the only file other modules may import
export interface Inventory {
  reserve(orderId: string, lines: ReadonlyArray<{ sku: string; qty: number }>): Promise<"reserved" | "backordered">;
}

// billing/index.ts
export interface OrderPlaced { orderId: string; customerId: string; totalCents: number }
export interface Billing {
  onOrderPlaced(event: OrderPlaced): Promise<void>;
}

// orders/checkout.ts: orders owns the orders tables and nothing else
import type { Inventory } from "../inventory";
import type { OrderPlaced } from "../billing";

export interface OrderStore {
  loadCart(cartId: string): Promise<{ customerId: string; lines: { sku: string; qty: number; priceCents: number }[] }>;
  saveOrder(order: { id: string; customerId: string; totalCents: number; status: "placed" | "backordered" }): Promise<void>;
}

export class CheckoutService {
  constructor(
    private readonly store: OrderStore,
    private readonly inventory: Inventory,
    private readonly publish: (event: OrderPlaced) => Promise<void>,
  ) {}

  async checkout(cartId: string, freeShipping: boolean): Promise<string> {
    const cart = await this.store.loadCart(cartId);
    const orderId = crypto.randomUUID();
    const subtotal = cart.lines.reduce((sum, l) => sum + l.priceCents * l.qty, 0);
    const totalCents = subtotal + (freeShipping ? 0 : 499);

    const reservation = await this.inventory.reserve(orderId, cart.lines);
    const status = reservation === "reserved" ? "placed" : "backordered";
    await this.store.saveOrder({ id: orderId, customerId: cart.customerId, totalCents, status });
    await this.publish({ orderId, customerId: cart.customerId, totalCents });
    return orderId;
  }
}

// architecture/boundaries.ts: run in CI so the structure stays real
const allowed: Record<string, readonly string[]> = {
  orders: ["inventory", "billing", "shared"],
  inventory: ["shared"],
  billing: ["shared"],
  shared: [],
};

export function boundaryViolations(imports: ReadonlyArray<{ from: string; to: string; path: string }>): string[] {
  return imports
    .filter(({ from, to, path }) =>
      from !== to && (!allowed[from]?.includes(to) || !/^\.\.\/[a-z]+(\/index)?$/.test(path)))
    .map(({ from, to, path }) => `${from} -> ${to} via "${path}"`);
}

// Usage in a test, fed by whatever import graph tool you already run:
console.assert(boundaryViolations([{ from: "inventory", to: "orders", path: "../orders/checkout" }]).length === 1);
```

What changed is not the amount of code but the direction of knowledge. Orders asks inventory a question through an interface and learns an answer; it no longer writes to the products table. Billing reacts to an `OrderPlaced` event and owns its own status, so orders no longer needs to know billing exists. Per-request data travels as parameters instead of through `globals`. And the boundary check turns the architecture from a diagram into something the build enforces, which is the only kind of architecture that survives turnover.

A practical sequence for real systems:

1. **Stabilize first.** Wrap the riskiest flows in [Characterization Test](../characterization-test/) suites so you can change structure without changing behavior.
2. **Name the domains.** Run an [Event Storming](../event-storming/) session or similar, and agree on the [Bounded Context](../bounded-context/) boundaries and their vocabulary.
3. **Pick one boundary and make it real.** Give the module an index file, move its tables under its ownership, and route other modules through the interface. Add the import check so it cannot regress.
4. **Sweep the rest under the rug, deliberately.** Foote and Yoder's "Sweeping It Under the Rug" means putting a facade in front of the worst area so the mess stops spreading, even before you clean it.
5. **Grow new features outside the mud.** Use the [Strangler Fig Application](../strangler-fig-application/) approach or [Branch by Abstraction](../branch-by-abstraction/) so new code lands in structured modules and old code is retired as callers move.
6. **Keep a steward.** Someone must own the shape of the system over time, or piecemeal growth will produce mud again.

Resist the urge to jump straight to microservices. Splitting a ball of mud into services without first separating data ownership gives you a [Distributed Monolith](../distributed-monolith/), with all of the coupling and none of the in-process debugging.

## When to use

A ball of mud is never something to aim for, but tolerating some mud is often the right call:

- **Throwaway prototypes and spikes.** If the code exists to answer a question and will be deleted, structure is wasted effort. Foote and Yoder's "Throwaway Code" is a legitimate pattern, as long as you actually throw it away.
- **Early product discovery.** When you do not yet know what the domain is, premature boundaries are often wrong boundaries. A small, muddy codebase that one or two people fully understand can be cheaper than a wrongly modularized one.
- **Systems near end of life.** If a system will be retired within months, invest in containment and monitoring, not restructuring.
- **Tiny internal tools.** A few hundred lines used by one team rarely needs explicit module boundaries.

## When to not use

- **When more than one team works in the codebase.** Without boundaries, teams step on each other constantly and nobody can own anything.
- **When the system is expected to live for years.** The cost of each change keeps rising, and so does the cost of introducing structure later.
- **When correctness matters more than speed.** Payments, medical data, and anything regulated need the ability to reason about who can change what.
- **When you plan to extract services.** Clear in-process boundaries are a prerequisite, not a by-product, of a healthy service split.
- **When the prototype has customers.** That is the moment throwaway code stops being throwaway, and the moment to start reshaping it.

## Related patterns

- [Spaghetti Code](../spaghetti-code/): tangled control flow inside code units; a ball of mud is the same disorder at the level of modules and data.
- [God Object](../god-object/): one class that centralizes everything, frequently found at the heart of the mud.
- [Lava Flow](../lava-flow/): hardened, unexplained code that nobody dares remove, one of the sediments a ball of mud is made of.
- [Modular Monolith](../modular-monolith/): the most common healthy target when you dig out of the mud.
- [Layered Architecture](../layered-architecture/): a simple, widely understood structure to impose when there is none.
- [Strangler Fig Application](../strangler-fig-application/): the incremental replacement strategy that avoids a risky rewrite.
- [Bounded Context](../bounded-context/): the domain-driven way to decide where module boundaries belong.
- [Distributed Monolith](../distributed-monolith/): the result of splitting mud into services without untangling it first.

## References and further reading

- Brian Foote and Joseph Yoder, "Big Ball of Mud", Fourth Conference on Pattern Languages of Programs (PLoP '97), 1997; later published in *Pattern Languages of Program Design 4*, Addison-Wesley, 2000. The original paper, including Throwaway Code, Piecemeal Growth, Keep It Working, Shearing Layers, Sweeping It Under the Rug, and Reconstruction. <https://www.laputan.org/mud/>
- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Architecture-level anti-patterns that often accompany the mud. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, "Design Stamina Hypothesis", martinfowler.com, 2007. <https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- Martin Fowler, "Strangler Fig Application", martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Techniques for adding seams and tests to code that has neither.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Bounded contexts and context maps for drawing boundaries in an existing system.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. On complexity as the accumulation of dependencies and obscurity.
- Meir M. Lehman, "Programs, Life Cycles, and Laws of Software Evolution", *Proceedings of the IEEE*, 1980. The empirical basis for "complexity increases unless work is done to reduce it".
- Wikipedia, "Anti-pattern". <https://en.wikipedia.org/wiki/Anti-pattern>
