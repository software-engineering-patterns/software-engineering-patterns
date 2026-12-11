---
title: Inline Class
slug: inline-class
category: refactorings
kind: refactoring
summary: Fold a class that no longer does enough to justify itself into the class that uses it, moving its fields and methods across and deleting it.
aliases: []
tags:
  - refactoring
  - classes
  - simplification
related:
  - extract-class
  - lazy-element
  - inline-function
  - collapse-hierarchy
  - move-field
  - move-function
  - remove-middle-man
  - speculative-generality
---

# Inline Class

## Summary

Inline Class moves every feature of a small class into another class, usually its only client, and then deletes the small class. It is the inverse of [Extract Class](../extract-class/). You use it when a class has shrunk until it no longer represents a useful concept, when it was created for a future that never arrived, or as a deliberate intermediate step: merge two badly split classes into one so you can split them again along a better line.

## Motivation

Classes are not free. Each one is a name a reader has to learn, a file to open, a constructor to call in tests, and a boundary that every caller has to navigate. That cost is worth paying when the class captures a real concept with its own data and rules. It stops being worth paying when the class is a shell.

Classes become shells in a few common ways:

- **Responsibilities moved out.** A class used to do real work, but refactorings over the past year moved its logic elsewhere, and now it holds two fields and a getter.
- **It was extracted too eagerly.** Someone split a class in anticipation of reuse or variation that never happened. The result is [Speculative Generality](../speculative-generality/): an abstraction with exactly one user and nothing to abstract.
- **It is a pure pass-through.** Every method forwards to the owner or to another object. That is close to the [Middle Man](../middle-man/) smell, though for a whole class rather than a delegating method or two.
- **Two classes are really one concept.** Every change touches both, every method of one reads the fields of the other, and you cannot explain the difference between them in one sentence.

Fowler's catalog names the smell behind the first three [Lazy Element](../lazy-element/): a program element that does not pull its weight. Inline Class is the class-sized cure, as [Inline Function](../inline-function/) is for functions and [Collapse Hierarchy](../collapse-hierarchy/) is for a subclass that has become nearly identical to its parent.

The fourth case is the more interesting one. Sometimes the problem is not that a class is too small, but that the line between two classes is in the wrong place. Moving features one by one across a bad boundary is slow and leaves the code in strange intermediate states. It is often faster to inline one class into the other, get a single combined class that is temporarily larger, and then use Extract Class to split it along the right line. Fowler recommends this two-step move explicitly: inline to remove a bad boundary, extract to create a good one.

## Mechanics

1. **Choose the target class**, usually the one that holds a reference to the class you want to remove.
2. **In the target class, create a function for every public function of the source class.** Each one, for now, simply delegates to the source object. Callers that went through the source class can now go through the target instead.
3. **Change every reference to a source method so it calls the target's delegating method.** Test after each change, or after a small batch.
4. **Move each function and field from the source class into the target** with [Move Function](../move-function/) and [Move Field](../move-field/), testing as you go. The delegating methods become real implementations.
5. **Delete the source class.** Hold a small ceremony if you like; Fowler suggests a simple funeral.

If the source class is used from several places, not only by the target, check each client first. Inlining is easiest when there is one owner. If several classes use it, inlining into one of them forces the others to depend on that class, which may create coupling you do not want.

## Example

An e-commerce fulfillment service has a `Shipment` class and a separate `TrackingInformation` class. Originally `TrackingInformation` held the carrier integration: it built tracking URLs, polled the carrier's API, and parsed status codes. Last quarter that logic moved into dedicated carrier adapters, one per carrier, and `TrackingInformation` was left with this:

```typescript
export class TrackingInformation {
  constructor(
    private _carrier: string,
    private _trackingNumber: string,
  ) {}

  get carrier(): string {
    return this._carrier;
  }
  set carrier(value: string) {
    this._carrier = value;
  }

  get trackingNumber(): string {
    return this._trackingNumber;
  }
  set trackingNumber(value: string) {
    this._trackingNumber = value;
  }

  get display(): string {
    return `${this.carrier}: ${this.trackingNumber}`;
  }
}

export class Shipment {
  constructor(
    readonly orderId: string,
    readonly packedAt: Date,
    public trackingInformation: TrackingInformation,
  ) {}

  get trackingInfo(): string {
    return this.trackingInformation.display;
  }
}

// label-printing.ts
export function attachTracking(shipment: Shipment, carrier: string, trackingNumber: string): void {
  shipment.trackingInformation.carrier = carrier;
  shipment.trackingInformation.trackingNumber = trackingNumber;
}
```

Every caller that touches tracking data reaches through `Shipment` into `TrackingInformation`. Nothing else in the codebase creates a `TrackingInformation` except the code that creates a `Shipment`. The class has no rules, no validation, and no independent life. Time to inline it.

**Step 2: add delegating methods on the target.**

```typescript
export class Shipment {
  // ...constructor and trackingInfo as before

  get carrier(): string {
    return this.trackingInformation.carrier;
  }
  set carrier(value: string) {
    this.trackingInformation.carrier = value;
  }

  get trackingNumber(): string {
    return this.trackingInformation.trackingNumber;
  }
  set trackingNumber(value: string) {
    this.trackingInformation.trackingNumber = value;
  }
}
```

**Step 3: move clients onto the delegating methods.**

```typescript
export function attachTracking(shipment: Shipment, carrier: string, trackingNumber: string): void {
  shipment.carrier = carrier;
  shipment.trackingNumber = trackingNumber;
}
```

Run the tests. Search for any remaining `.trackingInformation.` outside `Shipment`; with TypeScript you can also temporarily make the field `private` and let the compiler list every violation.

**Steps 4 and 5: move the data and behavior, then delete the class.**

```typescript
export class Shipment {
  carrier: string | undefined;
  trackingNumber: string | undefined;

  constructor(
    readonly orderId: string,
    readonly packedAt: Date,
  ) {}

  get trackingInfo(): string {
    if (this.carrier === undefined || this.trackingNumber === undefined) {
      return "not yet shipped";
    }
    return `${this.carrier}: ${this.trackingNumber}`;
  }
}

// usage
const shipment = new Shipment("ORD-58213", new Date("2026-11-02T14:05:00Z"));
console.log(shipment.trackingInfo); // not yet shipped

attachTracking(shipment, "UPS", "1Z999AA10123456784");
console.log(shipment.trackingInfo); // UPS: 1Z999AA10123456784
```

Two things changed beyond the move. The getter-setter pairs became plain public fields, because with no logic in them they were ceremony; if a rule appears later, TypeScript lets you turn a field back into an accessor without changing callers. And the move surfaced a hidden question: the old code required tracking data at construction time, which forced the packing station to create shipments with empty strings as placeholders. Now that the data lives on `Shipment`, it was natural to model "not yet shipped" explicitly with `undefined`. Inlining often exposes awkward decisions that a needless boundary was hiding.

## When to use

- **When a class has almost no behavior left** after other refactorings moved its responsibilities elsewhere, and it is used by one other class.
- **When a class exists only because someone expected a second implementation** or a reuse that never came. One user and no variation means the abstraction is not earning its keep.
- **When two classes always change together** and you cannot state the difference between their responsibilities. Merging them makes the real concept visible.
- **As the first half of a re-split.** When the boundary between two classes is wrong, inline one into the other, then apply [Extract Class](../extract-class/) along a better line. This is often quicker than moving features across piecemeal.
- **When every method on a class forwards elsewhere.** A class made of pure delegation adds a hop without adding meaning; folding it into its client or removing it with [Remove Middle Man](../remove-middle-man/) shortens the path.

## When to not use

- **When the small class represents a real domain concept.** A `Money`, `EmailAddress`, or `DateRange` class may be tiny, but it carries rules and makes types say what they mean. Small is fine; meaningless is the problem. See [Value Object](../value-object/).
- **When several classes use it.** Inlining into one client forces the others to depend on that client. Either leave the class alone or find a common home first.
- **When the class is a deliberate seam.** A thin wrapper around a third-party library, a port in a [Hexagonal Architecture](../hexagonal-architecture/), or a test seam may look like it does nothing, but its job is to isolate a dependency. Inlining it spreads the dependency into your core code.
- **When the class sits at a module or package boundary.** Merging it may create a dependency between modules that the architecture deliberately keeps apart.
- **When the target class is already a [Large Class](../large-class/).** Adding more to an overloaded class makes it worse. Consider whether the small class should absorb features from the large one instead.

## Inverse refactoring

[Extract Class](../extract-class/) is the exact inverse: it creates a new class from a group of fields and methods. Fowler presents the two as a pair, and the "inline then extract" combination is one of the most effective ways to fix a poor division of responsibilities.

## Related patterns

- [Extract Class](../extract-class/): the inverse, and the usual partner when re-splitting responsibilities.
- [Lazy Element](../lazy-element/): the code smell of a class or function that no longer pulls its weight.
- [Inline Function](../inline-function/): the same idea at the scale of a single function.
- [Collapse Hierarchy](../collapse-hierarchy/): merges a subclass into its parent when they are no longer different enough; Inline Class merges two collaborating classes rather than a parent and child.
- [Remove Middle Man](../remove-middle-man/): lets clients call a delegate directly when a class only forwards calls; Inline Class instead removes the class that was being delegated to.
- [Move Field](../move-field/) and [Move Function](../move-function/): the steps that carry the features across.
- [Speculative Generality](../speculative-generality/): a common cause of classes that end up inlined.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 7, "Encapsulation", presents Inline Class alongside Extract Class. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Inline Class", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/inlineClass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry, in the "Moving Features Between Objects" chapter, where the smell was called Lazy Class.
- Martin Fowler, "CodeSmell", martinfowler.com. A short explanation of smells as signals rather than rules. <https://martinfowler.com/bliki/CodeSmell.html>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Discusses the cost of each class a reader must learn and when a class earns its place.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. The chapters on deep versus shallow modules argue against classes that add interface without adding functionality.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Exercises on Lazy Class and Middle Man.
- Wikipedia, "Code refactoring". <https://en.wikipedia.org/wiki/Code_refactoring>
