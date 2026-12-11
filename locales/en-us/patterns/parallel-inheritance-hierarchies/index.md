---
title: Parallel Inheritance Hierarchies
slug: parallel-inheritance-hierarchies
category: code-smells
kind: code-smell
summary: Two class hierarchies that mirror each other, so every time you add a subclass to one you must add a matching subclass to the other.
aliases:
  - Mirrored Hierarchies
tags:
  - object-oriented-design
  - inheritance
  - refactoring
  - coupling
related:
  - shotgun-surgery
  - combinatorial-explosion
  - bridge
  - visitor
  - abstract-factory
  - move-function
  - move-field
  - composition-over-inheritance
---

# Parallel Inheritance Hierarchies

## Summary

Parallel inheritance hierarchies occur when two [class hierarchies](https://en.wikipedia.org/wiki/Class_hierarchy) grow in lockstep: for every `ParcelShipment` there is a `ParcelRateCalculator`, for every `FreightShipment` a `FreightRateCalculator`. Martin Fowler and Kent Beck listed the smell in the first edition of *Refactoring* (1999) as a special case of [Shotgun Surgery](../shotgun-surgery/): one conceptual change, a new kind of thing, forces edits in several hierarchies at once. The usual cure is to make one hierarchy refer to the other and then move behavior until one of them disappears.

## Symptoms

- Adding a subclass in one hierarchy always requires adding a subclass in another. Forgetting fails at run time, not compile time.
- Class names in two hierarchies share prefixes: `ParcelShipment`, `ParcelLabel`, `ParcelRateCalculator`. Fowler points to matching prefixes as the typical giveaway.
- A factory or lookup with an `instanceof` chain or a `switch` on type that maps each class in one hierarchy to its partner in another.
- Subclasses in the second hierarchy that downcast their argument to the matching subclass of the first, because they only work with that one.
- Pull requests titled "Add same-day delivery" that touch five directories and create five new files with the same prefix.
- A failing production path that reads "No rate calculator registered for SameDayShipment".

## Why it hurts

**One concept is spread across many places.** "Freight" is a single business idea, but its behavior lives in three classes in three files. To understand how freight works you must find all of them, and to change it you must change all of them consistently.

**Adding a variant is expensive and error-prone.** The cost of a new shipping method is not one class; it is one class per hierarchy, plus an entry in every mapping. That is the kind of friction that makes teams reluctant to model new cases properly, so the next variant gets wedged into an existing class with a flag.

**The pairing is enforced by convention, not by the compiler.** Nothing stops you from creating `SameDayShipment` without `SameDayRateCalculator`. The factory's `default` branch throws, and you find out when a customer does.

**Downcasts creep in.** The calculator for freight needs freight-specific fields (pallet count, liftgate), so it receives a general `Shipment` and casts it. Every cast is a place where the type system has been told to look away.

**Duplication follows.** Shared logic tends to be duplicated across the parallel subclasses, because the hierarchies are organized by type, and there is no natural home for logic that spans types within the second hierarchy.

## Causes

- **Separating responsibilities by type rather than by concern.** A team decides that rating and labeling should not live in the shipment class (often for good reasons), then reaches for inheritance to vary them per shipment type.
- **Framework conventions** that require a companion class per model, such as a serializer, validator, or view per entity.
- **Avoiding a cycle in dependencies.** The shipment module must not depend on the label printing library, so label code goes in a separate module, and a separate hierarchy feels like the natural shape for it.
- **Gradual growth.** The first parallel class was a reasonable extraction. The second and third copied its shape.
- **Inheritance as the default tool for variation**, where delegation or plain data would do. See [Composition over Inheritance](../composition-over-inheritance/).

## Example

A logistics service supports three shipping methods. Each has a shipment class, a rate calculator, and a label renderer, wired together by type checks.

```typescript
abstract class Shipment {
  constructor(public readonly id: string, public readonly weightKg: number) {}
}
class ParcelShipment extends Shipment {}
class FreightShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly pallets: number, public readonly liftgate: boolean) {
    super(id, weightKg);
  }
}
class InternationalShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly destinationCountry: string) {
    super(id, weightKg);
  }
}

abstract class RateCalculator { abstract rateCents(s: Shipment): number }
class ParcelRateCalculator extends RateCalculator {
  rateCents(s: Shipment) { return 599 + Math.ceil(s.weightKg) * 110; }
}
class FreightRateCalculator extends RateCalculator {
  rateCents(s: Shipment) {
    const f = s as FreightShipment; // downcast
    return 12_000 * f.pallets + (f.liftgate ? 7_500 : 0);
  }
}
class InternationalRateCalculator extends RateCalculator {
  rateCents(s: Shipment) { return 2_499 + Math.ceil(s.weightKg) * 450; }
}

abstract class LabelRenderer { abstract render(s: Shipment): string }
class ParcelLabelRenderer extends LabelRenderer { render(s: Shipment) { return `PARCEL ${s.id}`; } }
class FreightLabelRenderer extends LabelRenderer {
  render(s: Shipment) { return `FREIGHT ${s.id} x${(s as FreightShipment).pallets} PALLETS`; }
}
class InternationalLabelRenderer extends LabelRenderer {
  render(s: Shipment) { return `INTL ${s.id} TO ${(s as InternationalShipment).destinationCountry}`; }
}

function rateCalculatorFor(s: Shipment): RateCalculator {
  if (s instanceof ParcelShipment) return new ParcelRateCalculator();
  if (s instanceof FreightShipment) return new FreightRateCalculator();
  if (s instanceof InternationalShipment) return new InternationalRateCalculator();
  throw new Error(`No rate calculator for ${s.constructor.name}`);
}
function labelRendererFor(s: Shipment): LabelRenderer {
  if (s instanceof ParcelShipment) return new ParcelLabelRenderer();
  if (s instanceof FreightShipment) return new FreightLabelRenderer();
  if (s instanceof InternationalShipment) return new InternationalLabelRenderer();
  throw new Error(`No label renderer for ${s.constructor.name}`);
}
```

Three hierarchies, nine classes, two type-switching factories, and three downcasts. Notice that `ParcelRateCalculator` and `InternationalRateCalculator` have the same shape with different numbers; the hierarchy discourages anyone from noticing, because each lives in its own subclass of a different base. Adding same-day delivery means four new classes and two factory edits, and forgetting one compiles cleanly.

Fowler's suggested strategy is to make instances of one hierarchy refer to instances of the other, then use [Move Function](../move-function/) and [Move Field](../move-field/) until the referring hierarchy has nothing left. Here the calculators and renderers hold no state and exist only to vary behavior by shipment type, so their behavior moves into the shipment classes, where the specific fields already live:

```typescript
abstract class Shipment {
  constructor(public readonly id: string, public readonly weightKg: number) {}
  abstract rateCents(): number;
  abstract labelText(): string;
}

class ParcelShipment extends Shipment {
  rateCents() { return 599 + Math.ceil(this.weightKg) * 110; }
  labelText() { return `PARCEL ${this.id}`; }
}

class FreightShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly pallets: number, public readonly liftgate: boolean) {
    super(id, weightKg);
  }
  rateCents() { return 12_000 * this.pallets + (this.liftgate ? 7_500 : 0); }
  labelText() { return `FREIGHT ${this.id} x${this.pallets} PALLETS`; }
}

class InternationalShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly destinationCountry: string) {
    super(id, weightKg);
  }
  rateCents() { return 2_499 + Math.ceil(this.weightKg) * 450; }
  labelText() { return `INTL ${this.id} TO ${this.destinationCountry}`; }
}

// Usage
const batch: Shipment[] = [
  new ParcelShipment("shp_1", 1.4),
  new FreightShipment("shp_2", 640, 2, true),
  new InternationalShipment("shp_3", 3.2, "CA"),
];
for (const s of batch) console.log(s.labelText(), s.rateCents());
```

Now a new shipping method is one class, and the compiler refuses to build it until it implements both `rateCents` and `labelText`. The casts and factories are gone.

That move is right when the behavior belongs with the data. Sometimes it does not: label rendering might be a presentation concern owned by a different team, and pulling it into the domain class would mix layers. In that case keep the concerns apart, but replace the parallel class hierarchy with something the compiler checks. In TypeScript, a discriminated union plus a `Record` keyed by the discriminant does this neatly:

```typescript
type ShipmentData =
  | { kind: "parcel"; id: string; weightKg: number }
  | { kind: "freight"; id: string; weightKg: number; pallets: number; liftgate: boolean }
  | { kind: "international"; id: string; weightKg: number; destinationCountry: string };

type Renderers = { [K in ShipmentData["kind"]]: (s: Extract<ShipmentData, { kind: K }>) => string };

const labelRenderers: Renderers = {
  parcel: (s) => `PARCEL ${s.id}`,
  freight: (s) => `FREIGHT ${s.id} x${s.pallets} PALLETS`,
  international: (s) => `INTL ${s.id} TO ${s.destinationCountry}`,
};

function renderLabel(s: ShipmentData): string {
  // TypeScript cannot correlate s.kind with s here, so one local cast is needed.
  const render = labelRenderers[s.kind] as (x: ShipmentData) => string;
  return render(s);
}

console.log(renderLabel({ kind: "freight", id: "shp_2", weightKg: 640, pallets: 2, liftgate: true }));
```

The two "hierarchies" still exist, but as one type and one table. Adding `"same-day"` to the union makes `labelRenderers` fail to compile until a renderer is added, and each renderer receives the precise type with no downcast. The [Visitor](../visitor/) pattern achieves the same compile-time check in a class-based design.

How do you decide between the two cures? Ask which way change flows. If new shipping methods arrive often and new operations rarely, put the operations on the shipment classes: adding a type is then one class. If new operations (customs forms, carbon estimates, insurance quotes) arrive often and new types rarely, keep operations in separate tables or visitors: adding an operation is then one table. This trade-off is known as the [expression problem](https://en.wikipedia.org/wiki/Expression_problem), and parallel hierarchies are what you get when you pay the cost of both directions without the compile-time checking of either.

## Refactorings that help

- [Move Function](../move-function/) and [Move Field](../move-field/): the core moves in Fowler's strategy, shifting behavior from the referring hierarchy into the referenced one until it is empty.
- [Collapse Hierarchy](../collapse-hierarchy/): when subclasses in one hierarchy differ so little that a single class with data will do.
- [Replace Subclass with Delegate](../replace-subclass-with-delegate/): when the variation needs to live outside the main class but should be held as a field rather than looked up by type.
- [Remove Subclass](../remove-subclass/): when the subclasses in one hierarchy only exist to carry a few constants, replace them with fields. Its inverse, [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/), is often how the first hierarchy was born.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): to remove the type-switching factories once behavior has moved.

## When to use

Two mirrored hierarchies can be a deliberate design:

- **Layer boundaries.** Domain classes and their persistence mappers, or domain classes and their view components, are often kept separate on purpose. Keep the separation, but enforce the pairing at compile time with a typed registry or [Visitor](../visitor/).
- **Families of related objects** created together, where [Abstract Factory](../abstract-factory/) makes the pairing explicit: a `PostgresConnection` goes with a `PostgresDialect`.
- **Two dimensions that vary independently.** That is the [Bridge](../bridge/) pattern, and it is the opposite of this smell: Bridge keeps two hierarchies precisely so they do not have to grow in lockstep. If every abstraction needs exactly one matching implementation, you do not have a Bridge.
- **Test classes mirroring production classes**, one test file per class, which is a convention rather than a design dependency.

## When to not use

Fix the smell when:

- Every new variant requires a matching subclass elsewhere, and the pairing is one-to-one.
- The second hierarchy downcasts to reach fields of the first.
- Factories map types to partners with `instanceof` chains or string lookups that can fail at run time.
- The second hierarchy's classes hold no state and exist only to vary behavior by type.
- A missing partner class has already caused a production error.

## Related patterns

- [Shotgun Surgery](../shotgun-surgery/): the general smell of one change touching many places. Parallel hierarchies are the case where the places are subclasses.
- [Combinatorial Explosion](../combinatorial-explosion/): a different multiplication. Parallel hierarchies add classes in pairs (N plus N); combinatorial explosion multiplies them (N times M), one class per combination.
- [Bridge](../bridge/): a deliberate split into two independent hierarchies; useful when the dimensions vary independently, which parallel hierarchies do not.
- [Visitor](../visitor/): a sanctioned, compiler-checked way to keep an operation hierarchy separate from an element hierarchy.
- [Abstract Factory](../abstract-factory/): makes intended pairings explicit.
- [Composition over Inheritance](../composition-over-inheritance/): delegation often removes the need for a second hierarchy.
- [Move Function](../move-function/) and [Move Field](../move-field/): the refactorings Fowler recommends.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition, Addison-Wesley, 1999, chapter 3, "Bad Smells in Code" (with Kent Beck). The original description of the smell.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Describes Move Function, Move Field, and Replace Subclass with Delegate. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Describes Bridge, Visitor, and Abstract Factory.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Refactoring.Guru, "Parallel Inheritance Hierarchies". <https://refactoring.guru/smells/parallel-inheritance-hierarchies>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
- Wikipedia, "Bridge pattern". <https://en.wikipedia.org/wiki/Bridge_pattern>
