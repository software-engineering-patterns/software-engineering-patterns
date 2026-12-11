---
title: Sprout Method
slug: sprout-method
category: testing
kind: pattern
summary: Write new behavior as a fresh, fully tested method and call it from the untested legacy code, instead of mixing new logic into the old method.
aliases:
  - Sprout Class
tags:
  - legacy-code
  - testability
  - refactoring
  - unit-testing
related:
  - wrap-method
  - seam
  - characterization-test
  - extract-function
  - extract-class
  - pure-function
  - test-driven-development
  - boy-scout-rule
---

# Sprout Method

## Summary

When you must add a feature to a method that has no tests and that you cannot easily test, write the new behavior as a separate method, develop that method with tests, and insert a single call to it from the legacy code. The old code stays untested, but everything you added is covered. When even the host class cannot be created in a test, sprout a whole new class instead.

## Also known as

Sprout Class is the same move at the class level. Both come from Michael Feathers' *Working Effectively with Legacy Code*, in the chapter "I Don't Have Much Time and I Have to Change It".

## Intent

Add new behavior to legacy code so that the new part is clean, isolated, and tested, without first paying the cost of getting the whole old method under test.

## Problem

Your order service has a `finalizeOrder` method that is 250 lines long. It validates the cart, applies promotions, reserves stock, writes three tables, publishes an event, and sends a receipt. It was written years ago, it has no tests, and building an `OrderService` in a test requires a database connection, a message broker client, and a configuration object with forty fields.

Marketing wants loyalty points: one point per whole dollar spent on eligible items, gift cards excluded, double points for Gold members, and a bonus of 50 points on a customer's first order. The obvious edit is to add twenty lines in the middle of `finalizeOrder`, right after promotions are applied, using the local variables already in scope. That edit is quick, and it leaves you with new business rules buried in a method nobody can test. The next person to touch the rule will have no way to know whether gift cards were meant to be excluded or excluded by accident.

The responsible alternative, getting all of `finalizeOrder` under test first, might take days. You have an afternoon.

## Context and forces

- **The deadline is real.** Breaking every dependency of the host method before you change it is often more work than the feature.
- **New logic deserves tests.** The loyalty rules are fresh, specific, and likely to change; they are exactly the code that most needs tests.
- **Local variables are tempting.** The old method already has the subtotal, the customer, and the line items in scope, which pulls new code inline.
- **The old code is still untested.** Whatever you do, the call site in the legacy method remains unprotected, so the edit there must be tiny.
- **Small classes and methods are easier to move.** Code written separately today is easier to reuse or relocate tomorrow than code entangled with its host.

## Solution

Treat the new feature as a separate unit of code that happens to be called from an old place.

1. Identify where in the legacy method the new behavior must happen.
2. Decide what the new code needs as input and what it returns. Prefer plain values passed as arguments over reaching into the host's fields.
3. Write a new method with that signature, using [test-driven development](https://en.wikipedia.org/wiki/Test-driven_development) or at least tests written alongside it. If it can be static or a [Pure Function](../pure-function/), make it one.
4. Insert one call to the new method in the legacy code, passing the values it needs and using its result.
5. Leave the rest of the legacy method alone for now.

The participants are:

- **Host method**: the existing, untested method that needs new behavior.
- **Sprout**: the new method (or class) containing all of the new logic, tested on its own.
- **Call site**: the single line in the host that invokes the sprout.

Use **Sprout Class** when the host class cannot be instantiated in a test harness at all, so even a new method on it would be untestable. The new logic goes in a new, small class with its own constructor, and the host creates or receives an instance of it. Feathers acknowledges the cost: a sprout class can look odd, holding behavior that arguably belongs to the host. Treat it as a step toward a better design rather than the design itself.

## Structure

```mermaid
flowchart TD
    Host["finalizeOrder() (legacy, untested)"] -->|"one new line"| Sprout["calculateLoyaltyPoints() (new, tested)"]
    Tests["Unit tests"] --> Sprout
    Host --> Old1["validate, promotions, stock, persistence (unchanged)"]
```

The host method keeps its old steps exactly as they were. The only change inside it is a call to the sprout and the use of its result. Tests exercise the sprout directly, with whatever inputs they like, and never need to construct the host.

## Example

Here is the relevant slice of the legacy method before the change.

```typescript
// order-service.ts (before, abridged)
export class OrderService {
  constructor(private readonly db: Database, private readonly broker: BrokerClient, private readonly config: AppConfig) {}

  async finalizeOrder(cartId: string): Promise<string> {
    const cart = await this.db.carts.load(cartId);
    const customer = await this.db.customers.load(cart.customerId);
    // ...80 lines of validation and promotions...
    const orderId = await this.db.orders.insert({ cart, customer, totalCents: cart.totalCents });
    // ...60 lines of stock reservation and events...
    return orderId;
  }
}
```

First, the sprout. It takes only plain data, so it can be a static method with no dependencies.

```typescript
// loyalty.ts
export type Tier = "standard" | "gold";

export interface PricedLine {
  sku: string;
  category: "merchandise" | "gift-card" | "shipping";
  lineTotalCents: number; // after promotions
}

export interface LoyaltyInput {
  lines: readonly PricedLine[];
  tier: Tier;
  isFirstOrder: boolean;
}

export const FIRST_ORDER_BONUS = 50;

export function calculateLoyaltyPoints({ lines, tier, isFirstOrder }: LoyaltyInput): number {
  const eligibleCents = lines
    .filter((line) => line.category === "merchandise")
    .reduce((sum, line) => sum + line.lineTotalCents, 0);
  const basePoints = Math.floor(eligibleCents / 100);
  const multiplier = tier === "gold" ? 2 : 1;
  return basePoints * multiplier + (isFirstOrder ? FIRST_ORDER_BONUS : 0);
}
```

Then the tests, written before or alongside the function. None of them touches a database.

```typescript
// loyalty.test.ts
import { describe, it, expect } from "vitest";
import { calculateLoyaltyPoints, FIRST_ORDER_BONUS, type PricedLine } from "./loyalty.js";

const shoes: PricedLine = { sku: "SHOE-42", category: "merchandise", lineTotalCents: 8_999 };
const giftCard: PricedLine = { sku: "GIFT-50", category: "gift-card", lineTotalCents: 5_000 };
const shipping: PricedLine = { sku: "SHIP-STD", category: "shipping", lineTotalCents: 599 };

describe("calculateLoyaltyPoints", () => {
  it("awards one point per whole dollar of merchandise", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes], tier: "standard", isFirstOrder: false })).toBe(89);
  });

  it("ignores gift cards and shipping", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes, giftCard, shipping], tier: "standard", isFirstOrder: false })).toBe(89);
  });

  it("doubles points for gold members but not the first-order bonus", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes], tier: "gold", isFirstOrder: true })).toBe(178 + FIRST_ORDER_BONUS);
  });

  it("awards only the bonus on a first order of gift cards", () => {
    expect(calculateLoyaltyPoints({ lines: [giftCard], tier: "standard", isFirstOrder: true })).toBe(FIRST_ORDER_BONUS);
  });
});
```

Finally, the edit to the legacy method: a few lines, all of them simple enough to verify by reading.

```typescript
// order-service.ts (after, abridged)
import { calculateLoyaltyPoints } from "./loyalty.js";

export class OrderService {
  constructor(private readonly db: Database, private readonly broker: BrokerClient, private readonly config: AppConfig) {}

  async finalizeOrder(cartId: string): Promise<string> {
    const cart = await this.db.carts.load(cartId);
    const customer = await this.db.customers.load(cart.customerId);
    // ...80 lines of validation and promotions, unchanged...
    const loyaltyPoints = calculateLoyaltyPoints({
      lines: cart.pricedLines,
      tier: customer.tier,
      isFirstOrder: customer.orderCount === 0,
    });
    const orderId = await this.db.orders.insert({ cart, customer, totalCents: cart.totalCents, loyaltyPoints });
    // ...60 lines of stock reservation and events, unchanged...
    return orderId;
  }
}
```

Notice the choices. The sprout receives `isFirstOrder` as a boolean instead of the whole `customer`, so the rule does not depend on how the customer record looks. It is a module-level function rather than a private method, because a private method on an untestable class would be untestable too; this is the Sprout Class idea in its lightest TypeScript form. The one thing left untested is the wiring: that `finalizeOrder` passes the right lines and stores the result. Keep that wiring dull, and cover it later with a [Characterization Test](../characterization-test/) or an integration test when you open up the host.

## When to use

- You need to add a distinct, describable piece of behavior (a calculation, a validation rule, a transformation) to an untested method.
- Getting the host method or class under test would take far longer than the change itself.
- The new behavior can be expressed with inputs and outputs that are easy to pass in and return.
- You want the new rule to be reusable or easy to relocate when the legacy code is eventually restructured.
- The host class can be constructed in a test but the method is a maze: sprout a method. The host class cannot be constructed: sprout a class.

## When to not use

- The host code already has decent tests. Then change it directly, refactoring as you go.
- The change is a modification of existing behavior woven through the method (changing how promotions stack, for example), not an addition. Sprouting cannot isolate a rule that is spread across old lines; reach for [Characterization Test](../characterization-test/) and careful refactoring.
- The new behavior must happen before or after the whole of an existing method. [Wrap Method](../wrap-method/) fits that case better.
- The sprout would need a dozen arguments of host state. That is a sign you are cutting at the wrong place; look for a smaller piece or a better [Seam](../seam/).
- As a reason never to improve the host. Sprouting forever produces a tidy ring of tested functions around an ever-growing, untested core.

## Trade-offs

| Pros | Cons |
| --- | --- |
| New logic is fully tested from day one | The host method stays untested and still risky |
| Clear separation between old code and new code | Behavior is split across places, which can make the overall flow harder to follow |
| Very small, reviewable edit to the legacy method | The call site itself (which values are passed) is unverified |
| New code tends to come out as small pure functions, easy to reuse | Sprout classes can look like odd design choices until the host is refactored |
| Lets you meet a deadline without adding to the untested mass | Easy to stop here and never pay down the legacy debt |

The central tension is between safety now and design later. Sprouting gives you an honest answer to "is the new rule right?" today, and defers the question "is the old method right?" That deferral is fine, even wise, under time pressure, as long as you treat each sprout as a foothold. When you next have time, the sprouts you created are natural starting points for [Extract Function](../extract-function/) and [Extract Class](../extract-class/) on the host.

## Implementation notes

- **Pass values, not the host.** If the sprout takes `this` or the whole host object, it inherits the host's untestability. Pass the specific fields it needs.
- **Return results rather than mutating.** A sprout that returns a value is easier to test than one that writes into a structure passed by reference.
- **Name it for the business rule.** `calculateLoyaltyPoints` says what the rule is; `processStep7` says where it was cut from.
- **Put the sprout where it belongs, not next to the host.** A loyalty rule belongs in a loyalty module, even if only the order service calls it today.
- **Review the call site with extra care.** It is the one unprotected change. Pair on it or have someone read it slowly.
- **Sprouting and [Test-Driven Development](../test-driven-development/) fit together.** The sprout is new code with clear inputs, the easiest possible place to write the test first.

## Known uses

- Feathers presents Sprout Method and Sprout Class as two of the four core techniques for changing code under time pressure, alongside Wrap Method and Wrap Class.
- The Gilded Rose refactoring kata, maintained by Emily Bache in many languages, is commonly used to practice this: the "Conjured items" requirement is often sprouted before the rest of the code is refactored.

## Related patterns

- [Wrap Method](../wrap-method/): the companion technique for adding behavior before or after an existing method rather than in the middle of it.
- [Seam](../seam/): what you create when you need to test the host itself, not only the new code.
- [Characterization Test](../characterization-test/): pins down the host's current behavior when you later refactor it.
- [Extract Function](../extract-function/): the refactoring that moves existing code out of a method; Sprout Method moves new code out before it ever gets in.
- [Extract Class](../extract-class/): where a sprout class often ends up once the host is refactored.
- [Pure Function](../pure-function/): the ideal shape for a sprout.
- [Boy Scout Rule](../boy-scout-rule/): sprouting is one way to leave code a little better than you found it without a risky rewrite.

## References and further reading

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Chapter 6, "I Don't Have Much Time and I Have to Change It". <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002.
- Emily Bache, Gilded Rose Refactoring Kata. <https://github.com/emilybache/GildedRose-Refactoring-Kata>
- Nicolas Carlo, "The key points of Working Effectively with Legacy Code", Understand Legacy Code. <https://understandlegacycode.com/blog/key-points-of-working-effectively-with-legacy-code/>
- Wikipedia, "Legacy code". <https://en.wikipedia.org/wiki/Legacy_code>
