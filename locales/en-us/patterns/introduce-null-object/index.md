---
title: Introduce Null Object
slug: introduce-null-object
category: refactorings
kind: refactoring
summary: Replace repeated checks for a missing collaborator with an object of the same interface whose methods do the neutral, do-nothing thing, so callers can use it without asking whether it is there.
aliases: []
tags:
  - refactoring
  - null-handling
  - polymorphism
  - conditionals
related:
  - null-object
  - introduce-special-case
  - special-case
  - option-type
  - replace-conditional-with-polymorphism
  - duplicated-code
  - liskov-substitution-principle
  - tell-dont-ask
---

# Introduce Null Object

## Summary

Introduce Null Object finds code that checks for an absent collaborator (`null`, `undefined`, an optional field) before every use, and replaces the absent value with an object that implements the same interface and does nothing, or returns a neutral value, when called. Callers stop asking "is it there?" and just call it. The refactoring appears in the first edition of Martin Fowler's *Refactoring* (1999) and again, with a pattern-directed walk-through, in Joshua Kerievsky's *Refactoring to Patterns* (2004). Its result is the [Null Object](../null-object/) pattern, first written up by Bobby Woolf. The second edition of *Refactoring* generalized it into [Introduce Special Case](../introduce-special-case/); this page covers the narrower, classic form, where the replacement object stands for "nothing here" and its behavior is to do nothing.

## Motivation

Tony Hoare has called his invention of the null reference his "billion-dollar mistake". A [null pointer](https://en.wikipedia.org/wiki/Null_pointer) is a value of every reference type that supports none of the type's operations, so each use needs a guard. TypeScript's `strictNullChecks` makes those guards mandatory, which is a huge improvement over crashing at runtime. But it does not reduce the number of guards. It just makes sure you write all of them.

The smell this refactoring targets is a specific one: the same null check, followed by the same default behavior, repeated across many call sites. For example, an order may or may not have a coupon, and everywhere the order is priced, displayed, audited, or exported, someone writes:

- `const discount = order.coupon ? order.coupon.discountFor(subtotal) : 0;`
- `const label = order.coupon?.code ?? "None";`
- `if (order.coupon && order.coupon.isExpired(now)) { … }`

Each line is small and correct. Together they are [Duplicated Code](../duplicated-code/) of a subtle kind: the decision "no coupon means zero discount, the label 'None', and never expired" is spread over the codebase. A new caller that forgets one guard crashes, or with optional chaining silently produces `undefined` where a number was expected. And when the business decides that "no coupon" should show an empty string instead of "None", you hunt for every place that chose the default.

A null object gathers that decision into one class. `NoCoupon` answers `discountFor` with zero, `code` with "None", `isExpired` with `false`. Callers trust that the order always has a coupon object and [tell it what to do](../tell-dont-ask/) instead of interrogating it first.

Optional chaining (`?.`) and nullish coalescing (`??`) are sometimes offered as the modern alternative. They make each guard shorter, which is welcome, but they leave the duplication in place: every call site still picks its own default. If the defaults are the same everywhere, a null object is the better fix. If they differ per call site, optional chaining is honest about that and a null object would be wrong.

## Mechanics

The steps follow Fowler's first edition, adapted to TypeScript, where an interface often replaces the subclass.

1. **Extract an interface** for the collaborator if one does not exist, containing the operations callers use. (In a class-based design, you can subclass instead, as Fowler originally did.)
2. **Create the null class** implementing that interface. Give each method the neutral behavior: do nothing for commands, return zero, an empty collection, or a harmless default for queries. Add an `isNull` property only if some caller genuinely needs to tell the difference.
3. **Find the places that produce the absent value** (constructors, factories, repository lookups, deserializers) and make them return an instance of the null class instead of `null` or `undefined`. Change the field or return type so it is no longer optional.
4. **Compile.** With `strictNullChecks` on, the compiler now flags every optional-chaining expression and `!== undefined` check that has become unnecessary, which gives you a precise to-do list.
5. **Replace each guard** whose default matches the null object's behavior with a direct call. Run the tests after each group.
6. **Look at the guards that remain.** If a caller uses a different default from the null object, decide whether the null object's behavior is wrong, or whether that caller really has special needs and should keep an explicit check.
7. **Share the instance** if the null class is stateless. A single frozen instance avoids needless allocation and makes identity comparisons possible.

## Example

An online store prices orders. Coupons are optional, and every module that touches an order knows it.

```typescript
interface Coupon {
  readonly code: string;
  discountFor(subtotalCents: number): number;
  isExpired(now: Date): boolean;
}

class PercentOffCoupon implements Coupon {
  constructor(
    readonly code: string,
    private readonly percent: number,
    private readonly expiresAt: Date,
  ) {}

  discountFor(subtotalCents: number): number {
    return Math.round((subtotalCents * this.percent) / 100);
  }

  isExpired(now: Date): boolean {
    return now >= this.expiresAt;
  }
}

interface Order {
  id: string;
  subtotalCents: number;
  coupon?: Coupon;
}

function totalCents(order: Order, now: Date): number {
  const usable = order.coupon !== undefined && !order.coupon.isExpired(now);
  const discount = usable ? order.coupon!.discountFor(order.subtotalCents) : 0;
  return order.subtotalCents - discount;
}

function receiptLine(order: Order): string {
  return `Coupon: ${order.coupon?.code ?? "None"}`;
}

function analyticsEvent(order: Order) {
  return {
    orderId: order.id,
    couponCode: order.coupon ? order.coupon.code : "None",
    discountCents: order.coupon?.discountFor(order.subtotalCents),
  };
}
```

Three functions, three styles of guard, one non-null assertion (`!`) that the compiler cannot verify, and one bug: `analyticsEvent` reports `discountCents: undefined` for orders without a coupon, which breaks a dashboard that sums the field.

**Step 1: create the null class.** The interface already exists, so implement it with neutral behavior.

```typescript
class NoCoupon implements Coupon {
  readonly code = "None";

  discountFor(_subtotalCents: number): number {
    return 0;
  }

  isExpired(_now: Date): boolean {
    return false;
  }
}

export const NO_COUPON: Coupon = Object.freeze(new NoCoupon());
```

Is "never expired" the right answer for no coupon? Think it through with the domain expert. Here the only question callers ask is "should I apply this coupon?", and applying a zero discount is harmless, so `false` works. If some caller shows "Your coupon has expired" when `isExpired` is true, it is good that the null object never triggers it.

**Step 2: make the field required and supply the null object where orders are built.**

```typescript
interface Order {
  id: string;
  subtotalCents: number;
  coupon: Coupon;
}

function createOrder(id: string, subtotalCents: number, coupon?: Coupon): Order {
  return { id, subtotalCents, coupon: coupon ?? NO_COUPON };
}
```

The one remaining `??` sits at the boundary, where outside data with a genuinely optional coupon enters the domain. Everywhere inside, the absence is represented by an object.

**Step 3: remove the guards.** With the field no longer optional, the compiler (and a linter rule such as typescript-eslint's `no-unnecessary-condition`) points at each guard.

```typescript
function totalCents(order: Order, now: Date): number {
  const { coupon } = order;
  const discount = coupon.isExpired(now) ? 0 : coupon.discountFor(order.subtotalCents);
  return order.subtotalCents - discount;
}

function receiptLine(order: Order): string {
  return `Coupon: ${order.coupon.code}`;
}

function analyticsEvent(order: Order) {
  return {
    orderId: order.id,
    couponCode: order.coupon.code,
    discountCents: order.coupon.discountFor(order.subtotalCents),
  };
}
```

And the usage:

```typescript
const now = new Date("2026-11-27T12:00:00Z");
const blackFriday = new PercentOffCoupon("BF20", 20, new Date("2026-11-30T00:00:00Z"));

const withCoupon = createOrder("ORD-77", 8_000, blackFriday);
const without = createOrder("ORD-78", 8_000);

console.log(totalCents(withCoupon, now), receiptLine(withCoupon)); // 6400 "Coupon: BF20"
console.log(totalCents(without, now), receiptLine(without)); // 8000 "Coupon: None"
console.log(analyticsEvent(without)); // { orderId: "ORD-78", couponCode: "None", discountCents: 0 }
```

The non-null assertion is gone, the analytics bug is fixed as a side effect, and the next developer who adds a feature that uses coupons cannot forget a guard, because there is nothing to guard.

## When to use

- **When many call sites check for the same absent collaborator and do the same thing when it is missing.** That repeated default is what the null object captures.
- **When "absent" has a natural do-nothing behavior.** A logger that discards messages, a discount of zero, an event listener that ignores events, an empty permission set. These are the classic uses.
- **When you want an optional dependency without branching.** Passing a `NullLogger` or `NullMetrics` to a component in tests or in a minimal deployment is cleaner than making every call `this.metrics?.increment(…)`.
- **When guards keep being forgotten.** If production incidents keep tracing back to an unchecked `undefined`, removing the need for the check is more reliable than adding more checks.

## When to not use

- **When callers need different defaults.** If one caller treats a missing coupon as zero and another must reject the order, the null object would hide a decision that belongs to each caller. Keep explicit checks, or model absence with an [Option Type](../option-type/).
- **When absence is an error.** A missing payment method on a checkout should stop the operation, not silently do nothing. A null object here turns a loud failure into a quiet one, which is a form of [Error Hiding](../error-hiding/).
- **When the "missing" case has real behavior, not just neutral behavior.** An unknown customer who still gets a default billing plan, a guest name, and a reduced feature set is not a null object; that is a [Special Case](../special-case/). Use [Introduce Special Case](../introduce-special-case/), the generalization of this refactoring.
- **When there are only one or two guards.** A single `?.` is clearer than a new class. Wait until the duplication is real.
- **When the interface is large.** A null implementation of a twenty-method interface invites mistakes, and every new method on the interface must be added to the null class too. Consider narrowing the interface first.
- **When queries on the null object have no honest neutral answer.** If `NoCustomer.creditLimit` could reasonably be zero or infinity, any choice will mislead some caller. That ambiguity is a sign absence should stay visible.

## Inverse refactoring

There is no named inverse in Fowler's or Kerievsky's catalogs. To undo the refactoring, make the field optional again, return `undefined` where the null object was produced, and let the compiler show you every call site that now needs a guard. You would do this when callers turned out to need different defaults, or when the null object started accumulating conditional logic of its own.

## Related patterns

- [Null Object](../null-object/): the design pattern this refactoring produces.
- [Introduce Special Case](../introduce-special-case/): the second-edition generalization, for special values with real behavior rather than do-nothing behavior.
- [Special Case](../special-case/): Fowler's enterprise pattern that subsumes Null Object.
- [Option Type](../option-type/): the alternative that keeps absence explicit in the type, appropriate when callers must decide what to do.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the general move of which this is a special case, with the null check as the conditional.
- [Duplicated Code](../duplicated-code/): repeated null checks with the same default are the duplication this removes.
- [Liskov Substitution Principle](../liskov-substitution-principle/): the null object must honor the interface's contract, or substituting it breaks callers.
- [Tell, Don't Ask](../tell-dont-ask/): callers stop asking whether a collaborator exists and simply tell it what to do.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Introduce Null Object.
- Martin Fowler, "Introduce Special Case", Refactoring catalog, refactoring.com. The second-edition generalization, which lists Introduce Null Object as an alias. <https://refactoring.com/catalog/introduceSpecialCase.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Includes Introduce Null Object with a step-by-step, pattern-directed treatment. <https://www.industriallogic.com/xp/refactoring/nullObject.html>
- Bobby Woolf, "Null Object", in Robert C. Martin, Dirk Riehle, and Frank Buschmann (eds.), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998. The original pattern write-up.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The Special Case pattern. <https://martinfowler.com/eaaCatalog/specialCase.html>
- Tony Hoare, "Null References: The Billion Dollar Mistake", QCon London, 2009. <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- MDN Web Docs, "Optional chaining (?.)". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining>
- Wikipedia, "Null object pattern". <https://en.wikipedia.org/wiki/Null_object_pattern>
