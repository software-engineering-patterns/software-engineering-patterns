---
title: Replace Conditional with Polymorphism
slug: replace-conditional-with-polymorphism
category: refactorings
kind: refactoring
summary: Move each branch of a conditional that switches on a type into a class of its own, and let the language's dynamic dispatch pick the right behavior.
aliases: []
tags:
  - refactoring
  - conditionals
  - polymorphism
  - object-oriented-design
related:
  - repeated-switches
  - replace-type-code-with-subclasses
  - replace-conditional-logic-with-strategy
  - introduce-special-case
  - strategy
  - state
  - decompose-conditional
  - open-closed-principle
---

# Replace Conditional with Polymorphism

## Summary

Replace Conditional with Polymorphism takes a `switch` or `if`/`else` chain that picks behavior based on the kind of thing it is looking at, and moves each branch into a class (or object) that represents that kind. The original conditional becomes a single method call, and [dynamic dispatch](https://en.wikipedia.org/wiki/Dynamic_dispatch) chooses the branch for you. It is one of the refactorings in the "Simplifying Conditional Logic" chapter of Martin Fowler's *Refactoring*, and it is the classic cure for the same type check repeated in many places.

## Motivation

A single `switch` on a type is rarely a problem. You read it once, you see every case, and you move on. The trouble starts when the same switch appears three, five, ten times across a codebase: one to compute a price, one to decide a limit, one to render a label, one to choose a support queue. Each switch encodes a slice of what it means to be a "pro plan" or a "freight shipment", and that knowledge is scattered. Adding a new kind means hunting down every switch, and the one you miss turns into a bug in production. Fowler names this smell [Repeated Switches](../repeated-switches/), and it is a specific, painful form of [Shotgun Surgery](../shotgun-surgery/).

[Polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) turns that around. Instead of many functions that each know about every kind, you get one class per kind that knows everything about itself. Adding a kind means adding one class. Changing how one kind behaves means editing one file. This is the [Open-Closed Principle](../open-closed-principle/) at the scale of a single refactoring: the set of kinds becomes open for extension while the calling code stays closed.

Fowler also points out a second, quieter use. Sometimes you have a base behavior with variations: most cases do the same thing, and a few do something special. Put the common behavior in a superclass and let subclasses override only what differs. The conditional that used to say "if it is one of these special cases, do this instead" disappears into the overrides.

Signals that this refactoring will pay off:

- The same `switch (x.type)` or `if (x.kind === ...)` chain appears in more than one function.
- Each branch is several lines long, so the conditional hides the real logic.
- New kinds arrive regularly, and each addition touches many files.
- Tests for one kind keep breaking when someone edits the branch for another.

## Mechanics

Fowler's steps, adapted to TypeScript. Run the tests after each step.

1. **Make sure there is something to hang behavior on.** If the type is a string or enum field on a plain record, create a class per kind first, typically with [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/). If the record is shared widely and cannot become a class, wrap it in a new class.
2. **Create a factory that returns the right instance for each kind.** This is the one place that still switches on type. [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/) describes the move.
3. **Change calling code to go through the factory.** Callers now hold an instance of the right class, even though every class still has the same behavior.
4. **Move the function that contains the conditional onto the base class.** If the conditional is only part of a larger function, use [Extract Function](../extract-function/) first so the conditional stands alone.
5. **Pick one subclass and override the method with a copy of that subclass's branch.** Adjust the body to use `this` instead of the type field. Run the tests.
6. **Repeat for each branch.** After each one, you can leave the branch in the base method as dead code until the end, or replace it with a throw to catch any missed dispatch.
7. **Leave the default case in the base class, or make the method abstract.** If every kind now overrides the method, declare it `abstract` so the compiler forces future kinds to implement it.
8. **Repeat for each function that switched on the same type.** Each one becomes a method on the hierarchy.

When the conditional describes a base behavior with a few exceptions, the steps are the same, but the base class keeps the common logic and only the exceptions get overrides.

## Example

A software-as-a-service product has three subscription plans. The plan is a string on the subscription record, and three different modules switch on it.

```typescript
type PlanCode = "free" | "pro" | "enterprise";

interface Subscription {
  accountId: string;
  plan: PlanCode;
  seats: number;
  annual: boolean;
  negotiatedSeatPriceCents?: number;
}

export function monthlyChargeCents(sub: Subscription): number {
  switch (sub.plan) {
    case "free":
      return 0;
    case "pro": {
      const perSeat = sub.annual ? 1_000 : 1_200;
      return perSeat * sub.seats;
    }
    case "enterprise": {
      const perSeat = sub.negotiatedSeatPriceCents ?? 2_500;
      return Math.max(perSeat * sub.seats, 50_000);
    }
  }
}

export function seatLimit(sub: Subscription): number {
  switch (sub.plan) {
    case "free":
      return 3;
    case "pro":
      return 100;
    case "enterprise":
      return Number.POSITIVE_INFINITY;
  }
}

export function supportResponseHours(sub: Subscription): number {
  if (sub.plan === "enterprise") return 1;
  if (sub.plan === "pro") return 24;
  return 72;
}
```

The billing team owns `monthlyChargeCents`, the product team owns `seatLimit`, and support owns `supportResponseHours`. When the company adds a "team" plan, all three teams have to remember to change their code. Somebody won't.

**Step 1 and 2: classes and a factory.** Wrap the record in a class per plan, with a factory that does the one remaining switch.

```typescript
abstract class Plan {
  constructor(protected readonly sub: Subscription) {}

  abstract monthlyChargeCents(): number;
  abstract seatLimit(): number;

  supportResponseHours(): number {
    return 72;
  }

  canAddSeat(): boolean {
    return this.sub.seats < this.seatLimit();
  }
}

export function planFor(sub: Subscription): Plan {
  switch (sub.plan) {
    case "free":
      return new FreePlan(sub);
    case "pro":
      return new ProPlan(sub);
    case "enterprise":
      return new EnterprisePlan(sub);
  }
}
```

**Steps 5 to 7: move each branch into its class.** The free plan keeps the default support response; the others override it.

```typescript
class FreePlan extends Plan {
  monthlyChargeCents(): number {
    return 0;
  }
  seatLimit(): number {
    return 3;
  }
}

class ProPlan extends Plan {
  private static readonly MONTHLY_SEAT_CENTS = 1_200;
  private static readonly ANNUAL_SEAT_CENTS = 1_000;

  monthlyChargeCents(): number {
    const perSeat = this.sub.annual ? ProPlan.ANNUAL_SEAT_CENTS : ProPlan.MONTHLY_SEAT_CENTS;
    return perSeat * this.sub.seats;
  }
  seatLimit(): number {
    return 100;
  }
  override supportResponseHours(): number {
    return 24;
  }
}

class EnterprisePlan extends Plan {
  private static readonly LIST_SEAT_CENTS = 2_500;
  private static readonly MINIMUM_CENTS = 50_000;

  monthlyChargeCents(): number {
    const perSeat = this.sub.negotiatedSeatPriceCents ?? EnterprisePlan.LIST_SEAT_CENTS;
    return Math.max(perSeat * this.sub.seats, EnterprisePlan.MINIMUM_CENTS);
  }
  seatLimit(): number {
    return Number.POSITIVE_INFINITY;
  }
  override supportResponseHours(): number {
    return 1;
  }
}
```

**After.** Callers ask the plan, and never look at the plan code again.

```typescript
const sub: Subscription = { accountId: "acct_481", plan: "pro", seats: 12, annual: true };
const plan = planFor(sub);

console.log(plan.monthlyChargeCents()); // 12000
console.log(plan.canAddSeat()); // true
console.log(plan.supportResponseHours()); // 24
```

Adding a "team" plan now means one new class and one new case in `planFor`. Because `monthlyChargeCents` and `seatLimit` are `abstract`, the TypeScript compiler refuses to build until the new class implements them. Because `supportResponseHours` has a default, the team plan gets 72-hour support unless someone decides otherwise, which is a product decision you can now see in one place. Notice also that `canAddSeat` lives on the base class and works for every plan; behavior that used to need its own switch can often be expressed in terms of the polymorphic methods.

### The TypeScript alternative: exhaustive unions

TypeScript gives you a strong alternative that classical object-oriented languages lacked. With a [tagged union](https://en.wikipedia.org/wiki/Tagged_union) and `strict` mode, a `switch` that misses a case fails to compile when the function must return a value, and a `never` check makes that explicit:

```typescript
function assertNever(value: never): never {
  throw new Error(`Unhandled plan: ${JSON.stringify(value)}`);
}

export function seatLimitOf(sub: Subscription): number {
  switch (sub.plan) {
    case "free": return 3;
    case "pro": return 100;
    case "enterprise": return Number.POSITIVE_INFINITY;
    default: return assertNever(sub.plan);
  }
}
```

This removes the worst risk of repeated switches (the missed case) without introducing classes. The choice between the two is the [expression problem](https://en.wikipedia.org/wiki/Expression_problem) in miniature. Classes make it cheap to add a new kind and expensive to add a new operation, because every class needs the new method. Exhaustive switches make it cheap to add an operation and expensive to add a kind. If your plans change often and your operations are stable, polymorphism wins. If the set of kinds is fixed and new operations (reports, exports, migrations) keep arriving, a union with exhaustive switches is usually better, and the [Visitor](../visitor/) pattern is the object-oriented way to get the same property.

## When to use

- **When the same type switch appears in several functions.** One class per kind collects the scattered knowledge into one place. This is the core case.
- **When new kinds are added more often than new operations.** Each new kind becomes one new class instead of edits to every switch.
- **When most kinds share behavior and a few differ.** A base class with overrides expresses "the usual, except for these" more clearly than a conditional full of special cases.
- **When the branches are long and carry their own data.** Enterprise pricing needs a negotiated price and a minimum; free pricing needs nothing. Classes let each kind hold exactly the state it needs.
- **When behavior should change at runtime as state changes.** Then the objects become states and the refactoring leads you to the [State](../state/) pattern.

## When to not use

- **When there is a single conditional in a single place.** A switch that appears once is already the most direct expression of the rule. A class hierarchy for it is [Speculative Generality](../speculative-generality/).
- **When the conditional is about values, not kinds.** `if (total > 5_000)` is a business rule, not a type. Polymorphism does not help; [Decompose Conditional](../decompose-conditional/) or [Consolidate Conditional Expression](../consolidate-conditional-expression/) does.
- **When the set of kinds is closed and operations multiply.** A discriminated union with exhaustive switches, as shown above, keeps each operation in one readable function and the compiler still catches missed cases.
- **When the data comes from serialization boundaries.** Records parsed from JSON or a database are plain objects. Wrapping them in classes at every boundary costs effort; a union type and pure functions may fit your architecture better.
- **When the "kinds" differ in only one small value.** If the only difference between plans is a number, put the number in a lookup table or configuration. A class per row of a table is overkill.
- **When you would need multiple dispatch.** If the behavior depends on the kinds of two objects at once (shipment type and carrier, for instance), single-dispatch polymorphism gets awkward. Consider a table, a [Visitor](../visitor/), or keep the conditional.

## Inverse refactoring

There is no single named inverse in Fowler's catalog, but you can walk the same path backward. [Remove Subclass](../remove-subclass/) folds subclasses back into a type field when they no longer carry enough behavior to justify themselves, and [Collapse Hierarchy](../collapse-hierarchy/) merges a subclass into its parent. After that, the behavior lives in conditionals again. This is the right move when a hierarchy has dwindled to classes that each override one trivial method.

## Related patterns

- [Repeated Switches](../repeated-switches/): the code smell this refactoring treats most directly.
- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): usually the first step, creating the classes that the branches move into.
- [Replace Conditional Logic with Strategy](../replace-conditional-logic-with-strategy/): Joshua Kerievsky's variant that moves the branches into separate strategy objects held by the original class instead of subclassing it. Prefer it when the host class already has a hierarchy or when the behavior should be swappable at runtime.
- [Strategy](../strategy/): the design pattern you end up with when the varying behavior lives in a delegate.
- [State](../state/): the design pattern you end up with when the kind changes over an object's lifetime.
- [Introduce Special Case](../introduce-special-case/): a focused application of the same idea to one particular kind, usually "missing" or "unknown".
- [Decompose Conditional](../decompose-conditional/): the right tool when the conditional tests values rather than types.
- [Open-Closed Principle](../open-closed-principle/): the principle this refactoring puts into practice.
- [Visitor](../visitor/): the alternative when operations change more often than kinds.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 10, "Simplifying Conditional Logic", presents Replace Conditional with Polymorphism with full mechanics. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Conditional with Polymorphism", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry under the same name.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Covers Replace Conditional Logic with Strategy and Replace State-Altering Conditionals with State.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Strategy, State, and Visitor patterns.
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. The source of the Open-Closed Principle and an extended argument for dynamic binding over type case analysis.
- Philip Wadler, "The Expression Problem", message to the Java Genericity mailing list, 1998. Names the trade-off between adding kinds and adding operations.
- TypeScript Handbook, "Narrowing", including discriminated unions and exhaustiveness checking with `never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, "Polymorphism (computer science)". <https://en.wikipedia.org/wiki/Polymorphism_(computer_science)>
