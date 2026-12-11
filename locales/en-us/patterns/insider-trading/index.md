---
title: Insider Trading
slug: insider-trading
category: code-smells
kind: code-smell
summary: Two modules trade private details with each other behind their public interfaces, so neither can change without breaking the other.
aliases:
  - Inappropriate Intimacy
tags:
  - coupling
  - encapsulation
  - refactoring
  - code-quality
related:
  - feature-envy
  - message-chains
  - middle-man
  - law-of-demeter
  - information-hiding
  - low-coupling
  - move-function
  - hide-delegate
---

# Insider Trading

## Summary

Insider Trading is what you smell when two modules know too much about each other's internals: one reads and writes the other's fields directly, relies on how it stores its data, or quietly coordinates with it through state that neither one owns outright. Martin Fowler renamed the smell in the second edition of *Refactoring* (2018); the first edition (1999) called it "Inappropriate Intimacy". Some exchange of data between modules is unavoidable. The smell is about how much is exchanged and through what channel: when the trading happens behind the public interface instead of through it, [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) grows quietly until you can no longer change one module on its own.

## Symptoms

- Class A reads or assigns class B's fields directly, and B does the same to A. The dependency runs in both directions.
- A module exports a type whose fields are all public and mutable "because the other module needs them", and the other module does need almost all of them.
- A change to how one module stores something (an array becomes a map, cents become a `Money` object) breaks code in a second module that was never supposed to care.
- Invariants are maintained by two modules together. For example, the order module sets a discount and the customer module recomputes loyalty points from the same numbers, and both must agree.
- Tests for one module have to construct and inspect the internal state of the other.
- A subclass overrides or reads protected members of its parent in ways the parent's author never planned for, and every change to the parent has to be checked against that subclass.
- Import graphs show a cycle between two packages that are supposed to be separate (see [Circular Dependency](../circular-dependency/)).

## Why it hurts

[Encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) exists so that a module can change its internals without telling anyone. Insider trading cancels that promise. Every private detail that another module depends on becomes, in effect, part of the public interface, except that nobody wrote it down, nobody tests it as an interface, and nobody knows it is there until a change breaks it.

The cost shows up in three ways. First, **changes spread**: you rename a field in the order module and have to fix the customer module, the loyalty job, and two report scripts. That is [Shotgun Surgery](../shotgun-surgery/) caused by leaked internals. Second, **invariants have no single owner**. If two modules both write to an order's discount, neither can guarantee the discount is valid, and bugs appear in the gap between them. Third, **the modules stop being separable**. You cannot extract one into its own package, service, or team without dragging the other along, because their boundary exists only on the folder structure, not in the code.

Two-way dependencies are especially expensive. A one-way dependency lets you reason about the lower module alone. A two-way dependency means neither can be understood, tested, or deployed alone.

## Causes

- **Expedience.** The other module already has the data, and a direct field access is one line, while adding a method means touching someone else's code.
- **Modules split along the wrong line.** Behavior that belongs together was placed in two classes, so each needs the other's data to do its job.
- **Data that drifted.** A field started in one class, a second class gradually took over all the logic that uses it, and the field never moved.
- **Inheritance used for reuse.** Subclasses reach into protected state for convenience. Fowler notes that subclasses always know more about their parents than the parents would like.
- **Missing concept.** Two modules share a concern (pricing, loyalty, scheduling rules) that deserves its own module, but nobody has named it, so it lives half in each.

## Example

An online store has an `orders` module and a `customers` module. The checkout code places an order, applies a gold-tier discount, and updates loyalty points. Look at how freely it reaches into both classes.

```typescript
// customers/customer.ts
import type { Order } from "../orders/order";

export class Customer {
  tier: "standard" | "gold" = "standard";
  pointsBalance = 0;
  lifetimeSpendCents = 0;
  orders: Order[] = [];

  constructor(readonly id: string, readonly email: string) {}

  // Reads the order's internal line array to find favorite products.
  favoriteSkus(): string[] {
    const counts = new Map<string, number>();
    for (const order of this.orders) {
      for (const line of order.lines) counts.set(line.sku, (counts.get(line.sku) ?? 0) + line.quantity);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([sku]) => sku);
  }
}

// orders/order.ts
import type { Customer } from "../customers/customer";

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  lines: OrderLine[] = [];
  discountCents = 0;
  status: "open" | "placed" = "open";

  constructor(readonly id: string, readonly customer: Customer) {}
}

// checkout/place-order.ts
export function placeOrder(order: Order): void {
  const subtotal = order.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  if (order.customer.tier === "gold") order.discountCents = Math.round(subtotal * 0.05);

  const paid = subtotal - order.discountCents;
  order.customer.pointsBalance += Math.floor(paid / 100);
  order.customer.lifetimeSpendCents += paid;
  if (order.customer.lifetimeSpendCents >= 500_000) order.customer.tier = "gold";

  order.customer.orders.push(order);
  order.status = "placed";
}
```

Nothing here is wrong in a single run. The trouble is structural. `Customer` imports `Order` and walks its lines; `Order` imports `Customer`; `placeOrder` writes four fields across two classes and owns the rule that turns spending into gold status. If the loyalty team changes points to accrue per currency unit instead of per hundred cents, or the order team switches `lines` to a map keyed by SKU, the change ripples into modules owned by other people.

The refactored version gives each module a small public interface and lets each one own its invariants. The order calculates its own totals and applies discounts through a method. The customer owns the loyalty rules and exposes one operation, `recordPurchase`. The purchase history that `Customer` needed is passed as a narrow value, not as a live `Order`.

```typescript
// customers/customer.ts
export interface PurchaseSummary { orderId: string; paidCents: number; skus: ReadonlyMap<string, number> }

export class Customer {
  #tier: "standard" | "gold" = "standard";
  #pointsBalance = 0;
  #lifetimeSpendCents = 0;
  readonly #purchases: PurchaseSummary[] = [];

  constructor(readonly id: string, readonly email: string) {}

  get isGold(): boolean { return this.#tier === "gold"; }
  get pointsBalance(): number { return this.#pointsBalance; }

  recordPurchase(purchase: PurchaseSummary): void {
    this.#purchases.push(purchase);
    this.#pointsBalance += Math.floor(purchase.paidCents / 100);
    this.#lifetimeSpendCents += purchase.paidCents;
    if (this.#lifetimeSpendCents >= 500_000) this.#tier = "gold";
  }

  favoriteSkus(limit = 5): string[] {
    const counts = new Map<string, number>();
    for (const p of this.#purchases) {
      for (const [sku, qty] of p.skus) counts.set(sku, (counts.get(sku) ?? 0) + qty);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([sku]) => sku);
  }
}

// orders/order.ts
import type { PurchaseSummary } from "../customers/customer";

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  readonly #lines: OrderLine[] = [];
  #discountRate = 0;
  #status: "open" | "placed" = "open";

  constructor(readonly id: string) {}

  addLine(line: OrderLine): void {
    if (this.#status !== "open") throw new Error(`Order ${this.id} is already placed`);
    this.#lines.push(line);
  }

  get subtotalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  get totalCents(): number {
    return this.subtotalCents - Math.round(this.subtotalCents * this.#discountRate);
  }

  place(discountRate: number): PurchaseSummary {
    this.#discountRate = discountRate;
    this.#status = "placed";
    const skus = new Map<string, number>();
    for (const l of this.#lines) skus.set(l.sku, (skus.get(l.sku) ?? 0) + l.quantity);
    return { orderId: this.id, paidCents: this.totalCents, skus };
  }
}

// checkout/place-order.ts
import { Customer, type PurchaseSummary } from "../customers/customer";
import { Order } from "../orders/order";

export function placeOrder(order: Order, customer: Customer): PurchaseSummary {
  const summary = order.place(customer.isGold ? 0.05 : 0);
  customer.recordPurchase(summary);
  return summary;
}

const customer = new Customer("c-42", "ada@example.com");
const order = new Order("o-1001");
order.addLine({ sku: "TEA-EARLGREY", quantity: 3, unitPriceCents: 899 });
const result = placeOrder(order, customer);
console.log(result.paidCents, customer.pointsBalance, customer.favoriteSkus());
```

The dependency now runs one way: `orders` imports a type from `customers`, and `customers` knows nothing about `Order`. Each class guards its own fields with private class members, and the only things that cross the boundary are an explicit value (`PurchaseSummary`) and a query (`isGold`). If you want to break even that type dependency, move `PurchaseSummary` into a small shared module that both depend on, which is Fowler's "third module" remedy.

## Refactorings that help

- [Move Function](../move-function/) and [Move Field](../move-field/): put behavior and data on the same side of the boundary. This is the first move, and often the only one needed.
- [Hide Delegate](../hide-delegate/): when one module must reach through another, give the middle module a method so callers stop depending on its internals.
- [Extract Class](../extract-class/): when two modules share a concern, pull it into a third module with its own clear interface.
- [Encapsulate Record](../encapsulate-record/) and [Encapsulate Collection](../encapsulate-collection/): stop exposing mutable fields and arrays that others can rewrite.
- [Replace Subclass with Delegate](../replace-subclass-with-delegate/) and [Replace Superclass with Delegate](../replace-superclass-with-delegate/): when the intimacy is between a parent and child class, swap inheritance for composition so the relationship goes through a public interface.
- [Change Value to Reference](../change-value-to-reference/) or its inverse, [Change Reference to Value](../change-reference-to-value/): pass a snapshot instead of a live object when the receiver only needs to read.

## When to use

Tolerating close coupling is reasonable in a few narrow cases:

- The two classes are really one concept split for readability, live in the same file or package, and change together anyway (for example a parser and its token type).
- One class is a private helper or builder of another, declared in the same module and never exported.
- Test code that deliberately inspects internals of the code under test, as long as production code does not.
- Performance-critical inner loops where an extra method call or copy is measurably too expensive and the code is well isolated.
- A short-lived spike or migration script that will be deleted.

## When to not use

Fix the smell when:

- The two modules are owned by different people or teams, or are expected to be split into separate packages or services.
- Invariants (totals, balances, statuses) are written from more than one module.
- The dependency between modules is circular.
- Changes in one module regularly break the other's tests.
- A subclass depends on protected state that its parent's author considers an implementation detail.

## Related patterns

- [Feature Envy](../feature-envy/): a single function more interested in another class than its own. Insider Trading is the module-level, often two-way version of the same imbalance.
- [Message Chains](../message-chains/): long navigation chains through other objects' structure, one common way insider knowledge leaks.
- [Middle Man](../middle-man/): the opposite risk when you overuse Hide Delegate; a class that only forwards calls.
- [Data Class](../data-class/): passive data holders invite other modules to manipulate their fields, which is how much insider trading starts.
- [Law of Demeter](../law-of-demeter/): the guideline of talking only to your immediate collaborators.
- [Information Hiding](../information-hiding/): the principle this smell violates.
- [Low Coupling](../low-coupling/): the design goal that the refactorings restore.
- [Circular Dependency](../circular-dependency/): the package-level symptom that often accompanies two-way intimacy.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (written with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition, Addison-Wesley, 1999, where the smell appears as "Inappropriate Intimacy".
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- David L. Parnas, "On the Criteria to Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- Karl J. Lieberherr and Ian M. Holland, "Assuring Good Style for Object-Oriented Programs", *IEEE Software*, 6(5), 1989. The paper that introduced the Law of Demeter.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
- Wikipedia, "Coupling (computer programming)". <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
