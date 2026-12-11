---
title: Replace Conditional Logic with Strategy
slug: replace-conditional-logic-with-strategy
category: refactorings
kind: refactoring
summary: Move each branch of a conditional that chooses among variants of a calculation into its own strategy object, and let the host delegate to whichever strategy it was given.
aliases: []
tags:
  - refactoring
  - conditionals
  - polymorphism
  - composition
related:
  - strategy
  - replace-conditional-with-polymorphism
  - replace-type-code-with-subclasses
  - conditional-complexity
  - repeated-switches
  - open-closed-principle
  - composition-over-inheritance
  - dependency-injection
---

# Replace Conditional Logic with Strategy

## Summary

Replace Conditional Logic with Strategy takes a method whose conditional logic picks one of several variants of a calculation, moves each variant into its own object behind a common interface, and makes the original class delegate to the strategy it holds. The result is the [Strategy pattern](https://en.wikipedia.org/wiki/Strategy_pattern) from *Design Patterns*. Joshua Kerievsky named and described this refactoring in *Refactoring to Patterns* (2004). It is a close relative of Fowler's [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/), with one important difference: the variants become separate objects that the host is composed with, rather than subclasses of the host.

## Motivation

Some methods are dominated by a conditional that answers one question: which variant of this algorithm applies? A shipping quote computed one way for ground, another for express, and a third for freight. A loan's capital calculation that differs for term loans, revolvers, and advised lines (Kerievsky's example). A tax rule that differs per jurisdiction. The method usually starts with two branches and grows one per business change, until it is the [Conditional Complexity](../conditional-complexity/) smell: long, nested, and risky to touch because every variant shares the same body and the same local variables.

Putting each variant in its own class buys you:

- **Isolation.** Each strategy holds one variant's logic and only the data it needs. Changing express pricing cannot break freight pricing, because they no longer share a method body.
- **Independent testing.** You can test each strategy with a few direct calls, without building a host object in the exact state that selects a branch.
- **Extension without editing.** Adding a variant means adding a class and registering it, not editing a conditional that every other variant passes through. That is the [Open-Closed Principle](../open-closed-principle/) in practice.
- **Runtime choice.** Because the host holds a strategy rather than being one, the variant can be chosen from configuration, swapped for a test double, or changed during the object's life.

That last point is the main reason to choose this refactoring over Replace Conditional with Polymorphism. Fowler's move creates a subclass per variant of the host itself, which works well when the variant is fixed for the object's lifetime and the host has little else going on. But inheritance gives you one axis of variation. If the host class already has subclasses, or the variant can change after construction (a shipment downgraded from express to ground), or the same calculation is needed by several unrelated hosts, subclassing the host is the wrong tool. Kerievsky's discussion of the trade-off is essentially [Composition over Inheritance](../composition-over-inheritance/) applied to one method.

Kerievsky is also candid about the cost: more classes, more indirection, and a need to pass data between host and strategy. If the conditional is small and stable, he recommends leaving it alone, or simply applying [Decompose Conditional](../decompose-conditional/) to make it readable.

## Mechanics

These steps follow Kerievsky's sequence, adapted to TypeScript.

1. **Identify the context:** the class whose method contains the conditional (the host). Write or confirm tests that cover every branch.
2. **Create a strategy class** named after the behavior (for example `ShippingRate`), and use [Move Function](../move-function/) to move the whole calculation method into it. Leave a delegating method on the host so callers are unaffected.
3. **Decide how the strategy gets its data.** Either pass the needed values as parameters, or pass the host itself and let the strategy call back for what it needs. Prefer passing specific values when there are few of them; passing the host couples the strategy to the host's whole interface.
4. **Give the host a field holding the strategy** and supply it through the constructor (or a factory), so the host no longer constructs it inline. This is a small application of [Dependency Injection](../dependency-injection/).
5. **Apply [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/) inside the strategy:** turn each branch into an implementation of the strategy interface. In TypeScript, an interface with several implementing classes is usually cleaner than an abstract base class. Move one branch at a time and run the tests after each.
6. **Move the selection** to where the host is created. The conditional that chooses a variant does not disappear; it shrinks to a single lookup (a map from key to strategy, or a factory) in one place.
7. **Delete the old type field** if the host stored a code only to drive the conditional.

In TypeScript you can stop earlier. If a strategy has one method and no state, a function type (`(shipment: Parcel) => number`) is a perfectly good strategy, and a record of functions keyed by the variant name replaces the class hierarchy. Use classes when strategies need constructor parameters, several methods, or names that show up in stack traces and logs.

## Example

An order fulfillment service quotes shipping costs. The `Shipment` class has grown a conditional with one branch per shipping method.

```typescript
type ShippingMethod = "ground" | "express" | "freight" | "pickup";

interface Parcel {
  weightKg: number;
  distanceKm: number;
  declaredValueCents: number;
}

class Shipment {
  constructor(
    readonly orderId: string,
    readonly parcel: Parcel,
    public method: ShippingMethod,
  ) {}

  costCents(): number {
    const { weightKg, distanceKm, declaredValueCents } = this.parcel;
    switch (this.method) {
      case "ground": {
        const base = 499 + Math.ceil(weightKg) * 120;
        return distanceKm > 800 ? base + 300 : base;
      }
      case "express": {
        const base = 1_499 + Math.ceil(weightKg) * 260;
        const insurance = Math.round(declaredValueCents * 0.01);
        return base + insurance;
      }
      case "freight": {
        if (weightKg < 70) throw new Error("Freight requires at least 70 kg");
        return 9_900 + Math.ceil(distanceKm / 100) * 1_250;
      }
      case "pickup":
        return 0;
    }
  }
}
```

It works, and the `switch` is exhaustive over a union type, so the compiler checks it. The trouble is growth. Next quarter brings same-day delivery with a city-zone surcharge, freight pricing per carrier, and a promotional "free ground over $75" rule. Each lands in this method, and the `express` rules are already tangled with insurance logic that ground shipping does not use. The same method choice also drives delivery estimates in another file, with its own `switch`: the [Repeated Switches](../repeated-switches/) smell.

**Step 1: define the strategy interface** and move the calculation behind it. The strategy needs only the parcel, so pass that rather than the whole shipment.

```typescript
interface ShippingRate {
  readonly method: ShippingMethod;
  costCents(parcel: Parcel): number;
}
```

**Step 2: one implementation per branch.** Move one branch at a time, delegating from the `switch` to the new class, and run the tests after each.

```typescript
class GroundRate implements ShippingRate {
  readonly method = "ground";
  costCents({ weightKg, distanceKm }: Parcel): number {
    const base = 499 + Math.ceil(weightKg) * 120;
    return distanceKm > 800 ? base + 300 : base;
  }
}

class ExpressRate implements ShippingRate {
  readonly method = "express";
  constructor(private readonly insuranceRate = 0.01) {}
  costCents({ weightKg, declaredValueCents }: Parcel): number {
    const base = 1_499 + Math.ceil(weightKg) * 260;
    return base + Math.round(declaredValueCents * this.insuranceRate);
  }
}

class FreightRate implements ShippingRate {
  readonly method = "freight";
  costCents({ weightKg, distanceKm }: Parcel): number {
    if (weightKg < 70) throw new RangeError("Freight requires at least 70 kg");
    return 9_900 + Math.ceil(distanceKm / 100) * 1_250;
  }
}

class PickupRate implements ShippingRate {
  readonly method = "pickup";
  costCents(): number {
    return 0;
  }
}
```

Note that `ExpressRate` now takes its insurance rate as a constructor parameter. That kind of per-variant configuration is awkward in a shared `switch` and natural in a strategy.

**Step 3: the host delegates,** and the selection moves to one registry.

```typescript
class Shipment {
  constructor(
    readonly orderId: string,
    readonly parcel: Parcel,
    private rate: ShippingRate,
  ) {}

  get method(): ShippingMethod {
    return this.rate.method;
  }

  costCents(): number {
    return this.rate.costCents(this.parcel);
  }

  changeRate(rate: ShippingRate): void {
    this.rate = rate;
  }
}

const shippingRates: Record<ShippingMethod, ShippingRate> = {
  ground: new GroundRate(),
  express: new ExpressRate(),
  freight: new FreightRate(),
  pickup: new PickupRate(),
};
```

Typing the registry as `Record<ShippingMethod, ShippingRate>` keeps the exhaustiveness check you had with the `switch`: add `"same-day"` to the union and the compiler complains until you register a strategy for it.

And the usage:

```typescript
const parcel: Parcel = { weightKg: 3.2, distanceKm: 950, declaredValueCents: 45_000 };
const shipment = new Shipment("ORD-3301", parcel, shippingRates.express);

console.log(shipment.method, shipment.costCents()); // "express" 2989

// The customer downgrades at checkout: same shipment, different strategy.
shipment.changeRate(shippingRates.ground);
console.log(shipment.method, shipment.costCents()); // "ground" 1279

// In a test, any object with the right shape will do.
const flatRate: ShippingRate = { method: "ground", costCents: () => 500 };
console.log(new Shipment("ORD-TEST", parcel, flatRate).costCents()); // 500
```

The downgrade is the case that rules out subclassing `Shipment`: an object cannot change its class, but it can change its strategy. If the delivery-estimate `switch` also moves into `ShippingRate` as a second method, the repeated switch disappears too.

## When to use

- **When a conditional selects among variants of one calculation,** and those variants keep growing in number or complexity.
- **When the variant must be chosen or changed at runtime,** from configuration, user choice, a feature flag, or a later state change.
- **When the host already has an inheritance hierarchy,** or several unrelated classes need the same family of calculations. Subclassing the host would multiply classes or duplicate logic.
- **When the variants need their own configuration or dependencies,** such as per-carrier rate tables or an external tax service.
- **When you want to test each variant in isolation,** or substitute a simple one in tests.

## When to not use

- **When the conditional is small and stable.** Two branches that have not changed in a year are clearer as an `if`. Use [Decompose Conditional](../decompose-conditional/) to name them instead.
- **When the variant is fixed for the object's lifetime and the host has no other hierarchy.** [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/), or [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/), gives you the same separation with one fewer object.
- **When the variants need most of the host's private state.** If every strategy calls back into the host for half a dozen fields, the behavior belongs in the host, and the strategy is just a detour. Consider [Template Method](../template-method/) instead.
- **When the variation is data, not behavior.** If ground and express differ only in a base price and a per-kilogram rate, a table of numbers is simpler than four classes.
- **When the "variant" is really a lifecycle state** with transitions between states. That is the [State](../state/) pattern: structurally similar, but each state decides the next one.

## Inverse refactoring

Kerievsky does not name an inverse. When strategies turn out to be needless (only one is ever used, or the variants collapsed into one), inline the strategy back into the host with Fowler's Inline Class and put any remaining variation back into a simple conditional. Do this without guilt: a pattern that no longer pays for its indirection is a cost.

## Related patterns

- [Strategy](../strategy/): the design pattern this refactoring produces.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): Fowler's version, using subclasses of the host; also used inside step 5.
- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): the inheritance-based alternative when the type code is fixed at construction.
- [Conditional Complexity](../conditional-complexity/): the smell this refactoring treats.
- [Repeated Switches](../repeated-switches/): the same conditional in several places; a strategy with several methods removes all of them.
- [Open-Closed Principle](../open-closed-principle/): adding a strategy extends behavior without editing existing branches.
- [Composition over Inheritance](../composition-over-inheritance/): the design principle behind choosing a strategy over subclasses.
- [Dependency Injection](../dependency-injection/): how the host receives its strategy.

## References and further reading

- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. The source of Replace Conditional Logic with Strategy, with its mechanics and a worked loan-calculation example. <https://www.industriallogic.com/xp/refactoring/conditionalWithStrategy.html>
- Martin Fowler, "Refactoring to Patterns" (book page), martinfowler.com. <https://martinfowler.com/books/r2p.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Strategy pattern.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Replace Conditional with Polymorphism and Move Function, both used in the mechanics. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Conditional with Polymorphism", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Chapter 1 introduces Strategy and the case for composition over inheritance.
- Refactoring.Guru, "Strategy". <https://refactoring.guru/design-patterns/strategy>
- Wikipedia, "Strategy pattern". <https://en.wikipedia.org/wiki/Strategy_pattern>
