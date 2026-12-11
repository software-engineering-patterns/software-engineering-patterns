---
title: Move Function
slug: move-function
category: refactorings
kind: refactoring
summary: Move a function from the module or class where it lives to the one whose data and collaborators it uses most, so related code sits together.
aliases:
  - Move Method
tags:
  - refactoring
  - modularity
  - cohesion
  - coupling
related:
  - move-field
  - feature-envy
  - extract-function
  - inline-function
  - change-function-declaration
  - information-expert
  - shotgun-surgery
  - pull-up-method
---

# Move Function

## Summary

Move Function relocates a function from its current home (a class, a module, or an enclosing function) to a better one: usually the place whose data it reads most and whose concepts it talks about. Callers are redirected to the new location, often through a short-lived delegating function in the old place. In the first edition of Martin Fowler's *Refactoring* it was called Move Method; the second edition widened the name because the same move applies to top-level functions in modules and to nested functions, not only to methods.

## Also known as

Move Method.

## Motivation

The heart of good modular design is that things which change together live together. Fowler puts it in terms of contexts: a function sits in a context (a class, a module, a scope), and the most important thing about that context is which other elements it lets the function see without effort. When a function constantly reaches into some other context for its data, it is in the wrong home. Moving it raises the [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) of both places and lowers the [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) between them.

Typical signals:

- **[Feature Envy](../feature-envy/).** A function in one class mostly reads fields of another. The usual cure is to move the function (or the envious part of it, after [Extract Function](../extract-function/)) to the data it envies.
- **The same function is needed somewhere new.** A calculation lives inside a service class, and now a second feature needs it without that service. Copying it would create [Duplicated Code](../duplicated-code/); moving it to the shared concept makes it available to both.
- **[Shotgun Surgery](../shotgun-surgery/).** One business change forces edits in many places. Moving the related functions together turns the next change of that kind into a single edit.
- **A nested helper outgrew its parent.** A function defined inside another function now has value on its own. Moving it to the top level of the module lets you test and reuse it.
- **Your understanding of the domain improved.** The first placement was a guess. Once you know which concepts really own which rules, you move functions to match. This is the [Information Expert](../information-expert/) principle from Craig Larman's GRASP: assign a responsibility to the element that has the information needed to fulfill it.

Move Function is often the second half of a two-step move. You extract a fragment into its own function, notice that it talks only about some other object, and then move it there. It is also frequently paired with [Move Field](../move-field/): moving data and the functions that use that data usually go together, and the question of which to move first is answered by which move makes the next one easier.

Deciding where a function belongs is often harder than moving it. Fowler suggests looking at what the function calls, what calls it, and what data it uses. If the answer is still unclear, it may not matter much, and you can leave it where it is until a later change makes the right home obvious. Because good tooling makes moves cheap, the cost of an early wrong choice is low, provided you are willing to move things again.

## Mechanics

1. **Examine what the function uses in its current context.** List every field, sibling function, and import it depends on. If some of those helpers should move too, consider moving them first, starting with the ones that have the fewest dependencies of their own. When several functions belong together, you can also move them as a group.
2. **Check for polymorphism.** If the function is a method that overrides a superclass method or is overridden in subclasses, every variant must move, or the move must preserve dispatch. This is the case where a simple move is not simple.
3. **Copy the function to the target context.** Adjust it to fit: references to the source's fields become parameters, or references to the source object itself become a parameter. References to the target's data become plain `this` access. Rename it if the new home suggests a better name.
4. **Do static analysis.** In TypeScript, run the compiler with `strict` on. Anything the moved function still reaches for in its old home shows up as a type error.
5. **Figure out how the source reaches the target.** Usually the source already holds a reference (a field, a parameter, a property of an argument). If not, you may need to pass one in or create one.
6. **Turn the source function into a delegating function.** Its body becomes a single call to the new location. Run the tests.
7. **Consider [Inline Function](../inline-function/) on the source function.** If the delegating function adds nothing, inline it so callers call the target directly. When the source is part of a published interface that you cannot change in one step, keep the delegate, mark it deprecated, and remove it later.

Most TypeScript-aware editors can move a top-level function to another file and fix the imports automatically. Moving a method between classes is still largely manual, so keep the steps small and run the tests after each.

## Example

An online store calculates estimated delivery dates in its order service. The function was written there because that is where the first caller lived.

```typescript
type CarrierCode = "UPS" | "DHL" | "LOCAL";

interface Carrier {
  code: CarrierCode;
  transitDays: number;
  cutoffHourUtc: number;
  deliversOnSaturday: boolean;
}

interface Order {
  id: string;
  paidAt: Date;
  carrier: Carrier;
}

export class OrderService {
  constructor(private readonly holidays: ReadonlySet<string>) {}

  estimateDelivery(order: Order): Date {
    const carrier = order.carrier;
    const date = new Date(order.paidAt);
    if (date.getUTCHours() >= carrier.cutoffHourUtc) {
      date.setUTCDate(date.getUTCDate() + 1);
    }
    let remaining = carrier.transitDays;
    while (remaining > 0) {
      date.setUTCDate(date.getUTCDate() + 1);
      const weekday = date.getUTCDay();
      if (weekday === 0 || this.holidays.has(date.toISOString().slice(0, 10))) continue;
      if (weekday === 6 && !carrier.deliversOnSaturday) continue;
      remaining--;
    }
    return date;
  }

  confirmationMessage(order: Order): string {
    return `Order ${order.id} should arrive by ${this.estimateDelivery(order).toDateString()}`;
  }
}
```

Read `estimateDelivery` and count the references: `carrier` appears five times, `order` only to fetch `paidAt` and the carrier, and `this` only for the holiday calendar. The function is about carriers, not orders. That matters now because the product team wants delivery estimates on the checkout page, for each carrier the customer can choose, before any order exists. The checkout code would have to build a fake `Order` to call this method, which is a strong hint that the method is in the wrong place.

**Step 1: examine dependencies.** The function uses three things from its current context: the order's `paidAt`, the order's `carrier`, and the service's `holidays`. In the new home, the carrier's own fields become `this`, the payment time becomes a parameter, and the holiday calendar becomes a parameter too (the carrier should not own a store-wide calendar).

**Step 2: copy into the target.** `Carrier` is currently a plain interface. Turn it into a class (or, in a codebase that prefers plain data, a module of carrier functions) and copy the logic in, renaming the input to say what it really is.

```typescript
export class Carrier {
  constructor(
    readonly code: CarrierCode,
    readonly transitDays: number,
    readonly cutoffHourUtc: number,
    readonly deliversOnSaturday: boolean,
  ) {}

  estimateDelivery(readyAt: Date, holidays: ReadonlySet<string>): Date {
    const date = new Date(readyAt);
    if (date.getUTCHours() >= this.cutoffHourUtc) {
      date.setUTCDate(date.getUTCDate() + 1);
    }
    let remaining = this.transitDays;
    while (remaining > 0) {
      date.setUTCDate(date.getUTCDate() + 1);
      if (this.isDeliveryDay(date, holidays)) remaining--;
    }
    return date;
  }

  private isDeliveryDay(date: Date, holidays: ReadonlySet<string>): boolean {
    const weekday = date.getUTCDay();
    if (weekday === 0 || holidays.has(date.toISOString().slice(0, 10))) return false;
    return weekday !== 6 || this.deliversOnSaturday;
  }
}
```

The type checker now complains wherever an object literal was used as a `Carrier`, which is exactly the list of places that construct carriers. Fix those to call the constructor.

**Step 3: delegate.** The old method becomes a one-liner. Run the tests; nothing else changed.

```typescript
export class OrderService {
  constructor(private readonly holidays: ReadonlySet<string>) {}

  estimateDelivery(order: Order): Date {
    return order.carrier.estimateDelivery(order.paidAt, this.holidays);
  }

  confirmationMessage(order: Order): string {
    return `Order ${order.id} should arrive by ${this.estimateDelivery(order).toDateString()}`;
  }
}
```

**Step 4: decide whether to inline the delegate.** If `OrderService.estimateDelivery` has several callers that think in terms of orders, keeping it as a convenience is reasonable. If it has only one, inline it. Either way, the new checkout feature uses the carrier directly:

```typescript
const holidays = new Set(["2026-12-25", "2027-01-01"]);
const carriers = [
  new Carrier("UPS", 2, 17, false),
  new Carrier("DHL", 3, 15, true),
  new Carrier("LOCAL", 1, 12, true),
];

const now = new Date();
const quotes = carriers.map((carrier) => ({
  carrier: carrier.code,
  arrivesBy: carrier.estimateDelivery(now, holidays).toISOString().slice(0, 10),
}));
console.table(quotes);
```

The rule about cutoffs and Saturdays now lives with the data that defines it. When a new carrier with a Sunday service appears, the change goes in `Carrier`, and both the order confirmation and the checkout page pick it up. Splitting out `isDeliveryDay` during the move was a small [Extract Function](../extract-function/) that the new context made natural.

## When to use

- **When a function uses another object's data more than its own.** That is Feature Envy, and moving the function is the direct fix.
- **When a second caller needs a function but not the context it lives in.** Moving the function to a shared, more fundamental place avoids both duplication and awkward dependencies.
- **When one kind of change keeps touching several modules.** Gather the related functions so that change lands in one place.
- **When a nested function has become useful on its own.** Move it to module level so it can be tested and reused.
- **When you are preparing for a bigger restructuring.** Moving functions into a new class is often the step that makes [Extract Class](../extract-class/) or [Combine Functions into Class](../combine-functions-into-class/) possible.

## When to not use

- **When the function uses its current context and the target about equally.** You will only move the envy in the other direction. Extract the part that is clearly about the target and move just that.
- **When the move would create a dependency cycle.** If the target module cannot import the source's types without the source importing the target, the move is a sign that the boundary itself needs rethinking.
- **When the function is part of a published API.** External callers cannot follow the move. Keep a deprecated delegate for a release cycle, or leave the function where it is.
- **When the move breaks polymorphism.** A method overridden in subclasses cannot move to an unrelated class without moving every override and keeping the dispatch working. Consider [Pull Up Method](../pull-up-method/) or [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/) in the target hierarchy instead.
- **When the function is a deliberate translation between two concepts.** A mapper that converts orders into invoices uses both equally by design. It belongs to neither; leave it in its own module.
- **When the target is a data object you do not control.** Generated API types and third-party classes cannot host new methods. Put the function in a module next to the type instead.

## Inverse refactoring

Move Function has no named inverse; you undo it by moving the function back. Its close relatives handle the cases where the boundary itself was wrong: [Inline Function](../inline-function/) removes a delegate that no longer pulls its weight, and [Inline Class](../inline-class/) folds a class back into another when too many functions have moved out of it.

## Related patterns

- [Move Field](../move-field/): the companion move for data; functions and the fields they use usually travel together.
- [Feature Envy](../feature-envy/): the code smell this refactoring most often cures.
- [Extract Function](../extract-function/): pull out the envious fragment first, then move only that.
- [Inline Function](../inline-function/): remove the delegating function left behind after the move.
- [Change Function Declaration](../change-function-declaration/): adjust the name and parameters to suit the function's new home.
- [Information Expert](../information-expert/): the design principle that tells you where a function should end up.
- [Shotgun Surgery](../shotgun-surgery/): scattered related functions are gathered by repeated moves.
- [Pull Up Method](../pull-up-method/): a move along an inheritance hierarchy rather than between unrelated classes or modules.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Move Function opens the chapter on moving features, with a discussion of contexts and how to pick a function's home. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Move Function", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/moveFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Move Method entry.
- Martin Fowler, "Changes for the 2nd Edition of Refactoring", martinfowler.com. Lists how Move Method became Move Function. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3rd edition, Prentice Hall, 2004. The GRASP Information Expert, High Cohesion, and Low Coupling principles.
- David L. Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 15(12), 1972. The classic argument for grouping code by the design decisions it hides. <https://doi.org/10.1145/361598.361623>
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. Deep modules and information hiding as guides to where code belongs.
- Alexander Shvets, "Move Method", Refactoring.Guru. <https://refactoring.guru/move-method>
- Visual Studio Code documentation, "Refactoring", including the move refactorings that the TypeScript language service offers. <https://code.visualstudio.com/docs/editing/refactoring>
