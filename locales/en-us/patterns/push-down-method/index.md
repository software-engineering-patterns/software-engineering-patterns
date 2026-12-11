---
title: Push Down Method
slug: push-down-method
category: refactorings
kind: refactoring
summary: Move a method from a superclass into the one subclass, or the few subclasses, that actually need it, so the parent stops promising behavior most of its children cannot provide.
aliases: []
tags:
  - refactoring
  - inheritance
  - cohesion
  - object-oriented
related:
  - pull-up-method
  - push-down-field
  - refused-bequest
  - liskov-substitution-principle
  - replace-conditional-with-polymorphism
  - extract-superclass
  - remove-subclass
  - replace-subclass-with-delegate
---

# Push Down Method

## Summary

Push Down Method moves a method out of a superclass and into the subclass, or subclasses, where it is relevant. Everything else in the hierarchy stops inheriting it. It is the inverse of [Pull Up Method](../pull-up-method/), and it is how you fix a superclass that has accumulated behavior that only one kind of child really supports. In Martin Fowler's terms, it is one of the main cures for the [Refused Bequest](../refused-bequest/) smell.

## Motivation

A method on a superclass makes a promise: every instance of every subclass can do this. When that promise is false, the hierarchy starts lying. You see it in a few recognizable ways:

- A subclass overrides the method only to throw "not supported", return a dummy value, or do nothing.
- Callers check the concrete type with `instanceof` (or a type code) before calling the method, because they know it is only meaningful for one kind of object.
- The method's body reads fields that are only set for one subclass and are `undefined` or zero for the rest.
- Documentation says "only call this on X" next to a method declared on the parent.

These are signs that the method sits too high. It probably ended up there for a reasonable reason at the time: the superclass was written first, back when there was only one kind of object, or someone pulled it up anticipating that other subclasses would need it. Then the hierarchy grew in a different direction.

The cost of leaving it is real. Every subclass author has to think about a method that does not apply. Every caller holding a superclass reference can call it and get nonsense or an exception at run time instead of a compile error. And the [Liskov Substitution Principle](../liskov-substitution-principle/) is broken in a quiet way: a subclass that throws from an inherited method is not substitutable for its parent.

Push Down Method makes the type system tell the truth. Once the method lives on the subclass, the compiler only lets you call it on a reference of that subclass type. Callers that used to check at run time now narrow the type first, which TypeScript does naturally with `instanceof` and discriminated unions.

Fowler adds one important caveat: this refactoring works when callers already know they are dealing with a particular subclass. If callers invoke the method on superclass references and rely on each subclass doing something appropriate, even if "appropriate" means "nothing", then the method is part of a polymorphic contract. In that case you want [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/), possibly with a sensible default in the superclass, rather than Push Down Method.

## Mechanics

1. **Find every caller of the method** and note the static type each one calls it through. Callers that already hold a subclass type are unaffected. Callers that hold a superclass type will need to narrow it.
2. **Copy the method into each subclass that needs it.** If the method uses superclass members that are `private`, make them `protected`, or push those down too.
3. **Remove the method from the superclass.** If other superclass methods call it, you cannot remove it outright; either push those methods down as well, or leave an `abstract` declaration and reconsider whether this is really the right refactoring.
4. **Compile.** In TypeScript, every call through a superclass reference now fails to type-check. That list is your work queue. For each, narrow the type (`if (item instanceof PhysicalProduct)`) or change the variable's declared type if the caller always had the subclass in hand.
5. **Delete the method from any subclass that does not need it,** including overrides that threw or returned a dummy value.
6. **Run the tests.**

Do it per subclass: copy into the first subclass, run the tests, then the next. The compiler errors after step 3 are the main safety net, so this refactoring is much safer in TypeScript with `strict` mode than in plain JavaScript.

## Example

An online store sells physical goods and digital downloads. The `Product` class was written when the store sold only physical goods, and it still carries shipping logic.

```typescript
abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}

  shippingWeightGrams(): number {
    throw new Error("override in subclass");
  }

  requiresHazmatLabel(): boolean {
    return false;
  }
}

class PhysicalProduct extends Product {
  constructor(
    sku: string,
    name: string,
    priceCents: number,
    readonly weightGrams: number,
    readonly packagingGrams: number,
    readonly containsLithiumBattery: boolean,
  ) {
    super(sku, name, priceCents);
  }

  override shippingWeightGrams(): number {
    return this.weightGrams + this.packagingGrams;
  }

  override requiresHazmatLabel(): boolean {
    return this.containsLithiumBattery;
  }
}

class DigitalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly downloadUrl: string) {
    super(sku, name, priceCents);
  }

  override shippingWeightGrams(): number {
    return 0;
  }
}

// A caller in the fulfillment service
function buildParcel(items: Product[]) {
  const shippable = items.filter((i) => !(i instanceof DigitalProduct));
  return {
    weightGrams: shippable.reduce((sum, i) => sum + i.shippingWeightGrams(), 0),
    hazmat: shippable.some((i) => i.requiresHazmatLabel()),
  };
}
```

The tells are all here. `DigitalProduct` overrides `shippingWeightGrams` to return a meaningless zero. The superclass body throws. And the one caller filters out digital products by type before calling either method, so the polymorphism is never actually used.

**Steps 1 and 2.** The callers of both methods are in the fulfillment service and the warehouse picking report. `PhysicalProduct` already has full implementations, so there is nothing to copy; its overrides become the only definitions.

**Step 3: remove the methods from the superclass, and drop `override`.**

```typescript
abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}
}

class PhysicalProduct extends Product {
  constructor(
    sku: string,
    name: string,
    priceCents: number,
    readonly weightGrams: number,
    readonly packagingGrams: number,
    readonly containsLithiumBattery: boolean,
  ) {
    super(sku, name, priceCents);
  }

  shippingWeightGrams(): number {
    return this.weightGrams + this.packagingGrams;
  }

  requiresHazmatLabel(): boolean {
    return this.containsLithiumBattery;
  }
}

class DigitalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly downloadUrl: string) {
    super(sku, name, priceCents);
  }
}
```

**Step 4: fix the callers the compiler flags.** `buildParcel` fails to compile, because `filter` with a negated `instanceof` still returns `Product[]`. Replace the filter with a [type guard](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) that selects what you want rather than excluding what you do not:

```typescript
function buildParcel(items: readonly Product[]) {
  const shippable = items.filter((i): i is PhysicalProduct => i instanceof PhysicalProduct);
  return {
    weightGrams: shippable.reduce((sum, i) => sum + i.shippingWeightGrams(), 0),
    hazmat: shippable.some((i) => i.requiresHazmatLabel()),
  };
}

// Usage
const cart: Product[] = [
  new PhysicalProduct("CHG-65W", "65W USB-C charger", 3_999, 180, 60, false),
  new PhysicalProduct("PWR-20K", "20,000 mAh power bank", 5_499, 410, 90, true),
  new DigitalProduct("EBK-TS5", "TypeScript in Depth (ebook)", 2_900, "https://downloads.example.com/ebk-ts5"),
];

console.log(buildParcel(cart)); // { weightGrams: 740, hazmat: true }
```

The new filter is better than the old one for a reason beyond types. When the store adds a gift card class next quarter, the old `!(i instanceof DigitalProduct)` filter would have let gift cards through to the parcel builder, where they would throw from the superclass's `shippingWeightGrams`. The new filter only admits what it can handle.

**Step 5.** `DigitalProduct`'s zero-weight override is already gone. Run the tests.

## When to use

- **When a superclass method is relevant to only one subclass or a minority of them.** The method's natural home is where it means something.
- **When subclasses override an inherited method to throw, return a dummy, or do nothing.** That is [Refused Bequest](../refused-bequest/), and pushing the method down removes the bequest.
- **When callers check the concrete type before calling.** If every caller already narrows with `instanceof` or a type code, the method is not really polymorphic, and its declaration on the parent is misleading.
- **When the method reads fields that only one subclass sets.** Push down the method, then push down the field with [Push Down Field](../push-down-field/).
- **When cleaning up after a premature Pull Up Method.** Behavior pulled up in expectation of other subclasses needing it, which they never did, belongs back down.

## When to not use

- **When callers rely on polymorphism.** If code calls the method on a mix of subclasses through the superclass type and expects each to do its own thing, the method is part of the contract. Keep it on the superclass, possibly as `abstract`, and see [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/). For "nothing to do" cases, a superclass default or a [Null Object](../null-object/) is cleaner than forcing callers to narrow.
- **When the method is part of a published interface.** Removing a public method from a superclass that other teams or library users program against is a breaking change. Deprecate first.
- **When many subclasses need it and one does not.** Pushing a method down into nine of ten subclasses duplicates it nine times. Prefer an intermediate superclass for the nine, or ask whether the odd one out belongs in the hierarchy at all.
- **When other superclass methods call it.** If the superclass's own logic depends on the method, pushing it down breaks the parent. Either the parent design is a [Template Method](../template-method/) and the method should be an abstract step, or the calling code needs to move too.
- **When the real problem is the inheritance itself.** If a subclass refuses many inherited members, pushing them down one at a time treats symptoms. [Replace Subclass with Delegate](../replace-subclass-with-delegate/) or [Replace Superclass with Delegate](../replace-superclass-with-delegate/) may be the honest fix.

## Inverse refactoring

[Pull Up Method](../pull-up-method/) is the inverse. Use it when several subclasses carry identical copies of a method that belongs to all of them. The two are often applied back and forth as a hierarchy evolves; the deciding question each time is whether every subclass genuinely supports the behavior.

## Related patterns

- [Pull Up Method](../pull-up-method/): the inverse; move behavior up when every subclass shares it.
- [Push Down Field](../push-down-field/): the state counterpart, usually applied right after pushing down the methods that use the field.
- [Refused Bequest](../refused-bequest/): the code smell this refactoring most often treats.
- [Liskov Substitution Principle](../liskov-substitution-principle/): subclasses that throw from inherited methods violate it; pushing the method down restores substitutability.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the alternative when callers really do want each subclass to respond.
- [Remove Subclass](../remove-subclass/): if pushing methods down leaves a subclass with nothing distinctive, consider whether it should exist.
- [Replace Subclass with Delegate](../replace-subclass-with-delegate/): when the subclass relationship itself is causing the refused behavior.
- [Extract Superclass](../extract-superclass/): sometimes the right move is a new intermediate parent for the subclasses that share the method.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 12, "Dealing with Inheritance". <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Push Down Method", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/pushDownMethod.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Push Down Method entry and the Refused Bequest smell.
- Barbara Liskov and Jeannette Wing, "A Behavioral Notion of Subtyping", *ACM Transactions on Programming Languages and Systems*, 16(6), 1994. The formal basis for the substitutability argument. <https://doi.org/10.1145/197320.197383>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. The chapter on the Liskov Substitution Principle shows how methods that do not fit a subtype cause run-time surprises.
- TypeScript Handbook, "Narrowing", covering `instanceof` narrowing and user-defined type guards. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, "Liskov substitution principle". <https://en.wikipedia.org/wiki/Liskov_substitution_principle>
