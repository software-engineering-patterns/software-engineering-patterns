---
title: Open-Closed Principle
slug: open-closed-principle
category: principles
kind: principle
summary: Design modules so you can add new behavior by writing new code, instead of editing code that already works and that other code depends on.
aliases:
  - OCP
  - Open/Closed Principle
tags:
  - solid
  - extensibility
  - polymorphism
  - object-oriented-design
related:
  - protected-variations
  - strategy
  - plugin
  - replace-conditional-with-polymorphism
  - repeated-switches
  - liskov-substitution-principle
  - dependency-inversion-principle
  - you-arent-gonna-need-it
---

# Open-Closed Principle

## Summary

The Open-Closed Principle (OCP) says a software module should be open for extension and closed for modification. When requirements grow in a predictable direction, such as a new payment method, a new discount type, or a new export format, you should be able to support them by adding a new piece of code, without reopening and re-testing the module that already works. The tool that makes this possible is an abstraction placed exactly where variation is expected.

## Statement

Bertrand Meyer introduced the principle in *Object-Oriented Software Construction* (1988): modules should be both open and closed. A module is open if you can still extend it, for example by adding fields or operations. It is closed if it is available for other modules to use, with a stable, well-defined description.

Robert C. Martin's wording, which most people quote today, is:

> Software entities (classes, modules, functions, etc.) should be open for extension, but closed for modification.

It is the "O" in SOLID.

## Origin

Meyer's problem was the tension between reuse and evolution. Once a library module is published and other teams compile against it, changing it is expensive and risky: every client may need to be recompiled, re-tested, or fixed. Yet requirements keep growing. Meyer's answer was implementation [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)): leave the published class untouched and create a subclass that adds what you need. The original stays closed, the hierarchy stays open.

Martin revisited the principle in a 1996 *C++ Report* article, "The Open-Closed Principle", and later in *Agile Software Development* (2002) and *Clean Architecture* (2017). His version shifts the mechanism from inheriting implementation to depending on abstract interfaces. Client code depends on an abstraction; new behavior arrives as new implementations of that abstraction. This "polymorphic OCP" is the form most engineers use now, and it works just as well with TypeScript interfaces and function types as with abstract base classes.

Craig Larman later framed a closely related idea as [Protected Variations](../protected-variations/): identify points of predicted variation or instability and wrap them in a stable interface. He presents OCP as essentially another expression of the same principle.

## Explanation

OCP is a statement about the cost of change. Editing a working module has costs beyond the edit itself: you have to understand the existing code, avoid breaking its other callers, re-run and maybe rewrite its tests, and redeploy everything that bundles it. If you add a new case to a `switch` statement in a central pricing function, every caller of that function is now running changed code. If you add a new class that implements an existing interface, nothing that already works has changed at all.

The principle is about direction. No module can be closed against every possible change, and Martin is explicit about this: closure must be strategic. You choose the kinds of change you want to absorb cheaply, put an abstraction at that point, and accept that other kinds of change will still require modification. A tax engine might be open to new jurisdictions and closed against them, while being completely open to modification when the whole concept of an invoice changes.

Three ideas make OCP work in practice:

- **An abstraction at the point of variation.** An interface, a function type, a [discriminated union](https://en.wikipedia.org/wiki/Tagged_union) with a registry, or a configuration table. The client depends on it, not on the concrete variants.
- **A composition point.** Somewhere, often at application startup, concrete variants are registered or injected. This is the one place that does change when you add a variant, and it should be small and boring.
- **Substitutability.** New implementations must honor the contract of the abstraction, or the client has to start checking which variant it got, which reopens it to modification. This is why OCP depends on the [Liskov Substitution Principle](../liskov-substitution-principle/).

There is a known limit, the [expression problem](https://en.wikipedia.org/wiki/Expression_problem). Object-oriented designs make it easy to add new types (new classes) and hard to add new operations (every class must change). Functional designs with tagged unions make it easy to add new operations (new functions) and hard to add new types (every function must change). OCP in either style is about picking the axis along which you expect change.

## Example

An e-commerce checkout applies promotions to a cart. The first version switches on a promotion type.

```typescript
interface CartLine {
  sku: string;
  category: string;
  quantity: number;
  unitPriceCents: number;
}

interface Cart {
  customerId: string;
  lines: CartLine[];
  couponCodes: string[];
}

type Promotion =
  | { kind: "percent-off-cart"; percent: number }
  | { kind: "buy-x-get-y"; sku: string; buy: number; free: number }
  | { kind: "category-discount"; category: string; percent: number };

// Before: every new promotion type means editing this function.
export function discountCents(cart: Cart, promotions: Promotion[]): number {
  let total = 0;
  for (const promo of promotions) {
    switch (promo.kind) {
      case "percent-off-cart":
        total += Math.round(subtotal(cart.lines) * promo.percent / 100);
        break;
      case "buy-x-get-y": {
        const line = cart.lines.find((l) => l.sku === promo.sku);
        if (line) {
          const groups = Math.floor(line.quantity / (promo.buy + promo.free));
          total += groups * promo.free * line.unitPriceCents;
        }
        break;
      }
      case "category-discount":
        total += Math.round(
          subtotal(cart.lines.filter((l) => l.category === promo.category)) * promo.percent / 100,
        );
        break;
    }
  }
  return total;
}

function subtotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
}
```

Marketing launches a new promotion idea every few weeks. Each one edits `discountCents`, and the same `switch` tends to show up again in the code that describes promotions on the receipt and in the code that validates them in the admin screen. That is the [Repeated Switches](../repeated-switches/) smell, and each copy must change in lockstep.

The refactored version puts an abstraction at the point where variation is predicted: the promotion rule.

```typescript
export interface PromotionRule {
  readonly id: string;
  describe(): string;
  discountCents(cart: Cart): number;
}

export class PercentOffCart implements PromotionRule {
  constructor(readonly id: string, private readonly percent: number) {}
  describe() { return `${this.percent}% off your order`; }
  discountCents(cart: Cart) { return Math.round(subtotal(cart.lines) * this.percent / 100); }
}

export class BuyXGetY implements PromotionRule {
  constructor(
    readonly id: string,
    private readonly sku: string,
    private readonly buy: number,
    private readonly free: number,
  ) {}
  describe() { return `Buy ${this.buy}, get ${this.free} free on ${this.sku}`; }
  discountCents(cart: Cart) {
    const line = cart.lines.find((l) => l.sku === this.sku);
    if (!line) return 0;
    const groups = Math.floor(line.quantity / (this.buy + this.free));
    return groups * this.free * line.unitPriceCents;
  }
}

// The checkout is closed: it knows only the PromotionRule contract.
export class PromotionEngine {
  constructor(private readonly rules: readonly PromotionRule[]) {}

  apply(cart: Cart): { totalDiscountCents: number; applied: string[] } {
    const applied: string[] = [];
    let totalDiscountCents = 0;
    for (const rule of this.rules) {
      const amount = rule.discountCents(cart);
      if (amount > 0) {
        totalDiscountCents += amount;
        applied.push(rule.describe());
      }
    }
    const cap = subtotal(cart.lines);
    return { totalDiscountCents: Math.min(totalDiscountCents, cap), applied };
  }
}
```

Now marketing wants a loyalty promotion: returning customers with a coupon get a fixed amount off orders above a threshold. You add a class and register it. `PromotionEngine` and the existing rules are untouched.

```typescript
interface LoyaltyDirectory {
  isReturningCustomer(customerId: string): boolean;
}

export class LoyaltyCoupon implements PromotionRule {
  constructor(
    readonly id: string,
    private readonly code: string,
    private readonly minimumCents: number,
    private readonly amountOffCents: number,
    private readonly loyalty: LoyaltyDirectory,
  ) {}
  describe() { return `${this.amountOffCents / 100} USD off for returning customers`; }
  discountCents(cart: Cart) {
    const eligible =
      cart.couponCodes.includes(this.code) &&
      this.loyalty.isReturningCustomer(cart.customerId) &&
      subtotal(cart.lines) >= this.minimumCents;
    return eligible ? this.amountOffCents : 0;
  }
}

// Composition root: the one place that changes when a rule is added.
declare const loyalty: LoyaltyDirectory;

const engine = new PromotionEngine([
  new PercentOffCart("spring-10", 10),
  new BuyXGetY("socks-3for2", "SOCK-01", 2, 1),
  new LoyaltyCoupon("welcome-back", "THANKYOU", 50_00, 5_00, loyalty),
]);

const result = engine.apply({
  customerId: "c-42",
  couponCodes: ["THANKYOU"],
  lines: [
    { sku: "SOCK-01", category: "apparel", quantity: 3, unitPriceCents: 8_00 },
    { sku: "BOOT-07", category: "footwear", quantity: 1, unitPriceCents: 120_00 },
  ],
});
console.log(result.applied, result.totalDiscountCents);
```

Two things remain open for modification on purpose. The composition root changes whenever a rule is added, which is fine because it contains no logic. And the engine's stacking policy (here, a cap at the subtotal) is still a single decision inside the engine: if marketing later wants "best single promotion wins", you will modify the engine. That is strategic closure: you closed the design against new rule types, the change you expect weekly, and not against a new stacking policy, which you expect rarely.

## When to use

- New variants of the same concept arrive regularly: payment providers, shipping carriers, file formats, notification channels, pricing rules.
- The same `switch` or `if` chain on a type code appears in several places and must be kept in sync.
- The module is used by other teams or published as a library, so modifying it forces their re-testing or redeployment.
- You want third parties or other teams to add behavior without access to your source, as in a [Plugin](../plugin/) system.
- A core module is critical and well tested, and you want new features to land with zero risk to existing paths.

## When to not use

- You have one variant today and only a vague guess about others. Build the simple version; [You Aren't Gonna Need It](../you-arent-gonna-need-it/) applies.
- The variation is along the "new operations" axis rather than "new types", for example many new reports over a fixed set of order types. A closed set of types with exhaustive `switch` statements, checked by the compiler, may serve you better.
- You own all the callers and can change and deploy them together in one commit. Modification is cheap there.
- The abstraction would have one implementation forever, and exists only to satisfy the principle.
- Early in a product, when you do not yet know which dimension will vary.

## Applying the principle

1. **Find the axis of change.** Look at recent history. Which kind of request keeps arriving? Martin suggests waiting until a change of a given kind actually happens once, then protecting against further changes of that kind. This aligns with the [Rule of Three](../rule-of-three/).
2. **Name the abstraction after the domain concept**, such as `PromotionRule`, `ShippingCarrier`, or `ExportFormat`, not after the mechanism.
3. **Move each variant into its own implementation.** [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/) is the standard refactoring. In functional code, a map from keys to functions often suffices.
4. **Keep the composition point small.** Register variants in one place: a constructor list, a dependency injection container, or a plugin loader.
5. **Test the contract.** Write a shared test suite that every implementation must pass, so new variants cannot break the client's assumptions.
6. **Pick a structure.** [Strategy](../strategy/) swaps one algorithm; [Decorator](../decorator/) layers behavior; [Template Method](../template-method/) fixes a skeleton and opens steps; [Observer](../observer/) lets new listeners react without changing the publisher.

## Misapplication and limits

- **Speculative extension points.** Interfaces, factories, and registries built for variations that never arrive are [Speculative Generality](../speculative-generality/). They cost reading time and make simple changes harder.
- **Closed against the wrong thing.** If you guessed wrong about the axis of change, the abstraction gets in the way and you modify it anyway, now in more places.
- **Fear of editing.** OCP is not a rule against modifying code. Bug fixes, refactoring, and changes the design was never meant to absorb are modifications, and that is normal. Taken literally, "never modify" produces layers of subclasses patching each other.
- **Inheritance-heavy versions.** Meyer's original mechanism, subclassing implementation to extend it, tends to produce deep, fragile hierarchies. Prefer interfaces and composition; see [Composition over Inheritance](../composition-over-inheritance/).
- **Leaky abstractions.** If the client starts asking `if (rule instanceof LoyaltyCoupon)`, the module is no longer closed. That usually means a [Liskov Substitution Principle](../liskov-substitution-principle/) violation or an abstraction that is missing an operation.

## Trade-offs

| Pros | Cons |
| --- | --- |
| New variants ship without touching tested code | Extra abstraction layers and indirection |
| Lower regression risk in central modules | Requires predicting the axis of change, and predictions can be wrong |
| Enables plugins and contributions from other teams | Behavior is spread across many small classes |
| Removes duplicated type switches | Adding a new operation may now touch every implementation |
| Variants are easy to test in isolation | Composition and registration logic adds its own complexity |

The central tension is between flexibility and simplicity. Every extension point is a bet that a particular kind of change will come. When the bet pays off, adding features is cheap and safe. When it does not, you have paid for indirection that nobody uses. Make the bet with evidence: let the first concrete change of a kind show you where the seam belongs, then close the design against that kind of change only.

## Related patterns

- [Protected Variations](../protected-variations/): Larman's generalization of the same idea, beyond classes.
- [Strategy](../strategy/): the most direct structural pattern for keeping a client closed while algorithms vary.
- [Plugin](../plugin/): OCP at the deployment level, adding behavior through separately delivered modules.
- [Liskov Substitution Principle](../liskov-substitution-principle/): new implementations must be substitutable, or closure breaks.
- [Dependency Inversion Principle](../dependency-inversion-principle/): makes the high-level module own the abstraction that variants implement.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the refactoring that usually introduces OCP into existing code.
- [Repeated Switches](../repeated-switches/): the smell OCP most often cures.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): the counterweight that keeps OCP from becoming speculative design.

## References and further reading

- Bertrand Meyer, *Object-Oriented Software Construction*, Prentice Hall, 1988; 2nd edition, Prentice Hall, 1997. The origin of the principle.
- Robert C. Martin, "The Open-Closed Principle", *C++ Report*, 1996.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, chapter 8, "OCP: The Open-Closed Principle". <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, "The Open Closed Principle", The Clean Code Blog, 2014. <https://blog.cleancoder.com/uncle-bob/2014/05/12/TheOpenClosedPrinciple.html>
- Craig Larman, *Applying UML and Patterns*, 3rd edition, Prentice Hall, 2004. Introduces Protected Variations and relates it to OCP.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Wikipedia, "Open-closed principle". <https://en.wikipedia.org/wiki/Open%E2%80%93closed_principle>
