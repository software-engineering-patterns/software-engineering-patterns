---
title: Collapse Hierarchy
slug: collapse-hierarchy
category: refactorings
kind: refactoring
summary: Merge a subclass into its superclass, or the superclass into the subclass, when the two have become so similar that keeping them apart only adds indirection.
aliases: []
tags:
  - refactoring
  - inheritance
  - simplification
related:
  - remove-subclass
  - extract-superclass
  - inline-class
  - pull-up-method
  - push-down-method
  - lazy-element
  - speculative-generality
  - yo-yo-problem
---

# Collapse Hierarchy

## Summary

Collapse Hierarchy merges a parent class and a child class into a single class when they are no longer different enough to deserve two. You pick one to keep, move every field and method from the other into it with the Pull Up or Push Down refactorings, point all references at the survivor, and delete the empty class. It appears in chapter 12 of Martin Fowler's *Refactoring*, second edition, and is one of the ways to pay down a [Lazy Element](../lazy-element/) or [Speculative Generality](../speculative-generality/) in an [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) hierarchy.

## Motivation

Hierarchies drift. A superclass was extracted because two subclasses were planned; one was deleted. A subclass once overrode five methods; four of those behaviors were pulled up when they turned out to be universal. A framework required a base class; the framework was removed and the base class stayed. In each case you end up with two classes where one would do, and every reader pays for the split:

- To understand one object, they have to read two files and work out which methods come from where.
- They wonder whether other subclasses exist, or are expected, and search to find out.
- They see `extends` and assume a design intent ("there are several kinds of this") that is no longer true.
- Tests are written for both levels, or for neither because nobody is sure which owns the behavior.

When a class and its parent are no longer different, Fowler's advice is simple: merge them. The test is not "is this hierarchy perfect?" but "does the separation still tell the reader something true?".

**Collapse Hierarchy versus Remove Subclass.** The two are easy to confuse, and the choice matters. [Remove Subclass](../remove-subclass/) applies when there are several subclasses whose remaining difference is data: you replace the subclasses with a field so the difference survives as a value. Collapse Hierarchy applies when the difference itself has disappeared: there is nothing to record in a field, so you simply merge. If you would end up with a field that has only one possible value, you wanted Collapse Hierarchy.

**Collapse Hierarchy versus Inline Class.** [Inline Class](../inline-class/) is the same idea for composition: a delegate object that does too little is folded back into its owner. Collapse Hierarchy is the inheritance version.

## Mechanics

These steps follow Fowler's second edition. Test after each step.

1. **Choose which class to remove.** Usually the survivor is whichever name better describes the merged class, which is often the one callers already use. If outside code instantiates the subclass, keeping the subclass name and removing the parent can be less disruptive; if code refers to the parent as a type in many places, keep the parent.
2. **Move everything into the survivor.** Use [Pull Up Field](../pull-up-field/) and [Pull Up Method](../pull-up-method/) if the subclass is going away, or [Push Down Field](../push-down-field/) and [Push Down Method](../push-down-method/) if the superclass is going away. Where a subclass method overrides a parent method, the subclass version usually wins; make sure nothing still relies on the old parent behavior.
3. **Adjust all references to the class being removed** so they use the survivor: type annotations, `new` expressions, `instanceof` checks, imports, dependency injection registrations, and serialization or mapping configuration keyed by class name.
4. **Delete the empty class.**
5. **Test.**

If other subclasses still extend the class you are removing, stop. You do not have a two-class hierarchy to collapse; you have a parent with several children, and the right move is probably [Remove Subclass](../remove-subclass/) or nothing at all.

## Example

A subscription service started with a generic base class because the team expected several billing models. Only monthly billing ever shipped.

```typescript
// subscription.ts
export abstract class Subscription {
  protected status: "active" | "paused" | "canceled" = "active";

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly planCode: string,
    protected nextRenewal: Date,
  ) {}

  get isActive(): boolean {
    return this.status === "active";
  }

  pause(): void {
    if (this.status !== "active") throw new Error(`Cannot pause a ${this.status} subscription`);
    this.status = "paused";
  }

  cancel(): void {
    this.status = "canceled";
  }

  abstract renew(today: Date): void;
  abstract priceCents(): number;
}

// monthly-subscription.ts
import { Subscription } from "./subscription.js";

export class MonthlySubscription extends Subscription {
  constructor(
    id: string,
    customerId: string,
    planCode: string,
    nextRenewal: Date,
    private readonly monthlyPriceCents: number,
  ) {
    super(id, customerId, planCode, nextRenewal);
  }

  renew(today: Date): void {
    if (!this.isActive || today < this.nextRenewal) return;
    const next = new Date(this.nextRenewal);
    next.setUTCMonth(next.getUTCMonth() + 1);
    this.nextRenewal = next;
  }

  priceCents(): number {
    return this.monthlyPriceCents;
  }
}

// checkout.ts
const sub = new MonthlySubscription("SUB-311", "CUST-88", "pro", new Date("2026-06-01"), 1_900);
```

There is one subclass, and the business has since decided that annual plans will be monthly plans billed twelve at a time through the invoicing system, not a new subscription type. The abstract base class now tells readers a story that is not true.

**Step 1: choose the survivor.** Callers construct `MonthlySubscription`, but the type annotations throughout the code base say `Subscription`, and "subscription" is what the business calls it. Keep `Subscription`; remove `MonthlySubscription`.

**Step 2: push everything up.** The constructor parameter, the field, and both concrete methods move into the parent. The `abstract` declarations disappear because the bodies are now there, and the class is no longer abstract.

```typescript
// subscription.ts
export class Subscription {
  private status: "active" | "paused" | "canceled" = "active";

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly planCode: string,
    private nextRenewal: Date,
    private readonly monthlyPriceCents: number,
  ) {}

  get isActive(): boolean {
    return this.status === "active";
  }

  get renewsOn(): Date {
    return new Date(this.nextRenewal);
  }

  pause(): void {
    if (this.status !== "active") throw new Error(`Cannot pause a ${this.status} subscription`);
    this.status = "paused";
  }

  cancel(): void {
    this.status = "canceled";
  }

  renew(today: Date): void {
    if (!this.isActive || today < this.nextRenewal) return;
    const next = new Date(this.nextRenewal);
    next.setUTCMonth(next.getUTCMonth() + 1);
    this.nextRenewal = next;
  }

  priceCents(): number {
    return this.monthlyPriceCents;
  }
}
```

Note the small cleanups that fall out. `protected` becomes `private`, because there are no subclasses left to share with. A `renewsOn` getter was added because a test previously reached into the subclass to check the date; the merged class can expose it honestly.

**Steps 3 to 5: update references and delete the file.**

```typescript
// checkout.ts
import { Subscription } from "./subscription.js";

const sub = new Subscription("SUB-311", "CUST-88", "pro", new Date("2026-06-01"), 1_900);
sub.renew(new Date("2026-06-01"));
console.log(sub.renewsOn.toISOString().slice(0, 10)); // 2026-07-01
console.log(sub.priceCents()); // 1900
```

A project-wide search for `MonthlySubscription` should now return nothing, including in configuration files, database mapping metadata, and logging or analytics code that records class names. The TypeScript compiler finds the code references; it does not find a string `"MonthlySubscription"` in a JSON mapping.

If a second billing model does arrive later, that is fine. You can run [Extract Superclass](../extract-superclass/) again, this time with two real examples to generalize from instead of one imagined one. Hierarchies extracted from concrete duplication tend to be better than hierarchies designed in advance.

## When to use

- **When a superclass has exactly one subclass and no plans for more.** The abstraction is not abstracting anything.
- **When a subclass adds nothing, or almost nothing.** Over time its overrides were pulled up or deleted, and what remains is a name.
- **When a framework or library that required the base class has been removed.** The base class is a fossil of that dependency.
- **When readers keep getting lost between two levels.** If people routinely open the parent to understand the child and vice versa, one class is easier to hold in your head.
- **After other refactorings leave a level empty.** Pull Up Method and Push Down Method often leave one class hollow; collapse it while the context is fresh.

## When to not use

- **When other subclasses exist.** Collapsing a parent into one of several children breaks the others. Consider [Remove Subclass](../remove-subclass/) or leave the hierarchy alone.
- **When the remaining difference is real data.** If the subclass still means "this is the express kind", collapsing loses that information. Use [Remove Subclass](../remove-subclass/), which keeps the difference as a field.
- **When the superclass is a published extension point.** If a library exposes an abstract class for users to extend, your code having one subclass does not mean the world has one. Removing it breaks consumers.
- **When the base class exists for testing or mocking.** Some code bases use an abstract class as an interface for test doubles. In TypeScript, prefer an `interface` for that role, then collapse the concrete classes.
- **When a second subclass is genuinely imminent.** If the second kind is scheduled for next sprint, not "someday", collapsing now only to re-extract next week is churn.

## Inverse refactoring

There is no single inverse in Fowler's catalog. [Extract Superclass](../extract-superclass/) recreates a parent from existing classes, and the Push Down refactorings or [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/) recreate a subclass when kind-specific behavior returns.

## Related patterns

- [Remove Subclass](../remove-subclass/): use when the subclasses still differ, but only in data; Collapse Hierarchy is for when they no longer differ at all.
- [Extract Superclass](../extract-superclass/): the move that often created the hierarchy, and the one to reach for if it is needed again.
- [Inline Class](../inline-class/): the composition analog, folding a too-small delegate back into its owner.
- [Pull Up Method](../pull-up-method/) and [Push Down Method](../push-down-method/): the individual moves that empty one class into the other.
- [Lazy Element](../lazy-element/): the smell of a class that no longer pays for itself.
- [Speculative Generality](../speculative-generality/): the smell behind base classes built for kinds that never arrived.
- [Yo-yo Problem](../yo-yo-problem/): the reading cost of deep or needless hierarchies that collapsing reduces.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 12, "Dealing with Inheritance", includes Collapse Hierarchy. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Collapse Hierarchy", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/collapseHierarchy.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Argues for refactoring away from patterns and abstractions that are no longer needed.
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999. Its emphasis on simplicity and on not building for imagined futures motivates removing unused abstraction.
- TypeScript Handbook, "Classes", for `abstract`, `protected`, and `private` members. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, "Yo-yo problem". <https://en.wikipedia.org/wiki/Yo-yo_problem>
- Wikipedia, "Inheritance (object-oriented programming)". <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
