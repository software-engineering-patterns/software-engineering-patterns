---
title: Remove Subclass
slug: remove-subclass
category: refactorings
kind: refactoring
summary: Replace subclasses that no longer carry enough distinct behavior with a field on the superclass, so the variation becomes data instead of a type.
aliases:
  - Replace Subclass with Fields
tags:
  - refactoring
  - inheritance
  - simplification
related:
  - replace-type-code-with-subclasses
  - collapse-hierarchy
  - replace-constructor-with-factory-function
  - lazy-element
  - speculative-generality
  - extract-function
  - inline-class
---

# Remove Subclass

## Summary

Remove Subclass takes a group of subclasses that differ only in a little data, or in nothing at all, and replaces them with a field on the superclass. The variation that used to be expressed as "which class is this?" becomes "what value does this field hold?". In the first edition of Martin Fowler's *Refactoring* it was called Replace Subclass with Fields; the second edition renamed it and made it the inverse of [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/).

## Motivation

Subclasses, the tool [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) gives you, are a good way to express variation in behavior. They are a heavy way to express variation in data. Every subclass is a type that readers have to find, understand, and keep in mind, and a hierarchy invites people to believe the kinds behave differently. When they do not, the hierarchy misleads.

Subclasses become hollow in a few common ways:

- **They were built ahead of need.** Someone expected each kind to grow its own rules, and it never happened. That is [Speculative Generality](../speculative-generality/).
- **Their behavior moved away.** A refactoring moved the interesting logic into a service, a policy object, or a lookup table, leaving each subclass with a getter that returns a constant.
- **They now differ in configuration, not code.** Business people want to add a new kind through an admin screen. If each kind is a class, every new kind is a deployment.

In all three cases the subclasses are a [Lazy Element](../lazy-element/): structure that costs more to understand than it gives back. Fowler's own example in the second edition is a `Person` class with `Male` and `Female` subclasses that only answer a gender code; the subclasses do nothing a field could not.

The point is not that inheritance is bad. It is that the shape of the code should match the shape of the variation. If kinds differ in what they *do*, subclasses fit. If they differ only in what they *are*, a field fits. Remove Subclass is how you move from the first shape to the second when the variation has changed underneath you.

## Mechanics

These steps follow Fowler's second edition. Test after each one.

1. **Wrap subclass construction in factory functions.** Use [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/) on each subclass constructor, so callers no longer say `new DigitalProduct(...)`. If the choice of subclass is made by a conditional (for example, parsing a record), move that conditional into a single factory.
2. **Encapsulate type tests.** If any code checks the subclass with `instanceof`, use [Extract Function](../extract-function/) to wrap each check in a well-named function, then move it onto the superclass as a method (`isDigital()`). Now nobody outside the hierarchy depends on the subclass names.
3. **Create a field on the superclass** to represent the variation. Initialize it through the constructor.
4. **Change the methods that refer to the subclass** so they use the new field. Each overridden getter that returned a constant becomes a read of the field (or a lookup keyed by it).
5. **Delete the subclass.** Update the factory to call the superclass constructor with the right field value.
6. **Test.** Repeat steps 4 to 6 for each subclass.

Step 2 is the one people skip and regret. An `instanceof` check in a template, a serializer, or an analytics event survives the deletion of the class only as a compile error if you are lucky, and as a silently false check if the code was untyped.

## Example

An online store has a `Product` base class with two subclasses. Years ago they had different pricing logic; that logic now lives in a tax service. What is left:

```typescript
export abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}

  abstract get requiresShipping(): boolean;
  abstract get taxCategory(): "physical-goods" | "digital-services";
}

export class PhysicalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly weightGrams: number) {
    super(sku, name, priceCents);
  }
  get requiresShipping(): boolean {
    return true;
  }
  get taxCategory(): "physical-goods" {
    return "physical-goods";
  }
}

export class DigitalProduct extends Product {
  get requiresShipping(): boolean {
    return false;
  }
  get taxCategory(): "digital-services" {
    return "digital-services";
  }
}

// Elsewhere in the checkout code
function shippingWeightGrams(cart: Product[]): number {
  return cart
    .filter((p): p is PhysicalProduct => p instanceof PhysicalProduct)
    .reduce((sum, p) => sum + p.weightGrams, 0);
}

const cart: Product[] = [
  new PhysicalProduct("MUG-01", "Ceramic mug", 1_250, 410),
  new DigitalProduct("EBK-22", "Brewing guide (PDF)", 900),
];
```

The catalog team now wants to sell gift cards, which are physical (they ship) but taxed like a service. With subclasses that means a third class, and every future combination means another one.

**Step 1: factories.** Callers stop naming subclasses.

```typescript
export function createPhysicalProduct(sku: string, name: string, priceCents: number, weightGrams: number): Product {
  return new PhysicalProduct(sku, name, priceCents, weightGrams);
}

export function createDigitalProduct(sku: string, name: string, priceCents: number): Product {
  return new DigitalProduct(sku, name, priceCents);
}
```

**Step 2: encapsulate the type test.** The `instanceof` in checkout becomes a question the product answers.

```typescript
// On Product
get isShippable(): boolean {
  return this.requiresShipping;
}
```

`shippingWeightGrams` now filters on `p.isShippable` and reads `weightGrams`, which you will move up in a moment.

**Steps 3 to 5: fields replace subclasses.** The two independent facts, "does it ship?" and "how is it taxed?", become two fields. Weight moves up as a field that is zero for things that do not ship.

```typescript
type TaxCategory = "physical-goods" | "digital-services";
type Fulfillment = "ship" | "download";

interface ProductSpec {
  sku: string;
  name: string;
  priceCents: number;
  fulfillment: Fulfillment;
  taxCategory: TaxCategory;
  weightGrams?: number;
}

export class Product {
  readonly sku: string;
  readonly name: string;
  readonly priceCents: number;
  readonly fulfillment: Fulfillment;
  readonly taxCategory: TaxCategory;
  readonly weightGrams: number;

  constructor(spec: ProductSpec) {
    if (spec.fulfillment === "ship" && spec.weightGrams === undefined) {
      throw new Error(`Shippable product ${spec.sku} needs a weight`);
    }
    this.sku = spec.sku;
    this.name = spec.name;
    this.priceCents = spec.priceCents;
    this.fulfillment = spec.fulfillment;
    this.taxCategory = spec.taxCategory;
    this.weightGrams = spec.fulfillment === "ship" ? (spec.weightGrams ?? 0) : 0;
  }

  get isShippable(): boolean {
    return this.fulfillment === "ship";
  }
}

export function createPhysicalProduct(sku: string, name: string, priceCents: number, weightGrams: number): Product {
  return new Product({ sku, name, priceCents, weightGrams, fulfillment: "ship", taxCategory: "physical-goods" });
}

export function createDigitalProduct(sku: string, name: string, priceCents: number): Product {
  return new Product({ sku, name, priceCents, fulfillment: "download", taxCategory: "digital-services" });
}

function shippingWeightGrams(cart: readonly Product[]): number {
  return cart.filter((p) => p.isShippable).reduce((sum, p) => sum + p.weightGrams, 0);
}
```

And the gift card is no longer a new class. It is a new combination of values, which can just as easily come from the catalog database:

```typescript
const cart = [
  createPhysicalProduct("MUG-01", "Ceramic mug", 1_250, 410),
  createDigitalProduct("EBK-22", "Brewing guide (PDF)", 900),
  new Product({
    sku: "GC-50",
    name: "Gift card, $50",
    priceCents: 5_000,
    fulfillment: "ship",
    taxCategory: "digital-services",
    weightGrams: 20,
  }),
];

console.log(shippingWeightGrams(cart)); // 430
```

Two things to notice. First, the factories survived. They are cheap, they document the common cases, and they meant the deletion of the subclasses touched no callers. Second, removing the subclasses exposed that "physical versus digital" was really two independent dimensions. The hierarchy had fused them; the fields separate them. That is a frequent, useful side effect of this refactoring.

## When to use

- **When subclasses only override getters that return constants.** That is data dressed up as types.
- **When new kinds should be configuration.** If product managers or operators need to add kinds without a deployment, the kinds have to be data.
- **When the subclasses were speculative.** The hierarchy was designed for divergence that never arrived.
- **When behavior has already moved out.** After behavior moves into a service, a policy table, or a [Strategy](../strategy/) object, the subclasses are often empty shells.
- **When the hierarchy fuses independent dimensions.** If you find yourself wanting `ShippableDigitalProduct`, separate fields for each dimension are a better model.

## When to not use

- **When the subclasses still hold real behavior.** If `PhysicalProduct` computes dimensional weight and `DigitalProduct` generates license keys, removing them means pushing that logic into conditionals on the new field, which is the [Repeated Switches](../repeated-switches/) smell you would then have to undo.
- **When subclasses carry fields that make no sense on the others.** Moving them up means every instance carries optional fields, and the type system no longer prevents invalid states. Consider a discriminated union instead.
- **When outside code depends on the subclass types.** A public library API, a serialization format keyed by class name, or a dependency injection container wired by type all need a migration plan before you delete classes.
- **When the subclasses differ by nothing at all.** If there is one subclass that adds nothing and no type field is needed, you want [Collapse Hierarchy](../collapse-hierarchy/), which merges the classes without introducing a field.

## Inverse refactoring

[Replace Type Code with Subclasses](../replace-type-code-with-subclasses/) is the inverse. Expect to go back and forth over a system's life: a kind that starts as a field earns a subclass once its behavior grows, and a subclass whose behavior moves elsewhere goes back to being a field.

## Related patterns

- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): the inverse, promoting a type field to subclasses when behavior starts to vary.
- [Collapse Hierarchy](../collapse-hierarchy/): merges a subclass into its parent when they are no longer different; Remove Subclass is for when the difference survives as data.
- [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/): the first step, so deleting subclasses does not break callers.
- [Extract Function](../extract-function/): used to wrap `instanceof` checks before moving them onto the superclass.
- [Lazy Element](../lazy-element/): the smell of a class that does too little to justify itself.
- [Speculative Generality](../speculative-generality/): the smell behind subclasses that were added for a future that never came.
- [Inline Class](../inline-class/): the analogous move for a delegate object that no longer pulls its weight.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 12, "Dealing with Inheritance", includes Remove Subclass. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Remove Subclass", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/removeSubclass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The same refactoring under its original name, Replace Subclass with Fields.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The introduction's discussion of class inheritance versus object composition.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Discusses when to move away from patterns, including over-engineered hierarchies.
- TypeScript Handbook, "Narrowing", for the discriminated-union alternative when variants carry different fields. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, "Inheritance (object-oriented programming)". <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
