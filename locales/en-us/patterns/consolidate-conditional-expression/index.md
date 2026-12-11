---
title: Consolidate Conditional Expression
slug: consolidate-conditional-expression
category: refactorings
kind: refactoring
summary: When a series of separate checks all lead to the same result, combine them into a single condition and give it a name.
aliases: []
tags:
  - refactoring
  - conditionals
  - readability
  - boolean-logic
related:
  - decompose-conditional
  - replace-nested-conditional-with-guard-clauses
  - extract-function
  - separate-query-from-modifier
  - duplicated-code
  - conditional-complexity
  - arrow-code
---

# Consolidate Conditional Expression

## Summary

Consolidate Conditional Expression takes several conditional checks that are written separately but produce the same result, combines them into one condition with `||` or `&&`, and then usually extracts that condition into a well-named function. Four `if` statements that each return zero become a single `if (isIneligibleForRefund(booking)) return 0;`. The code then states one rule ("ineligible bookings get nothing") instead of four apparently unrelated checks. It is part of the chapter on simplifying conditional logic in Martin Fowler's *Refactoring*.

## Motivation

Code often grows one check at a time. A refund function starts with "no refund for non-refundable fares". A month later someone adds "no refund after departure". Then "no refund if already refunded", then "no refund for bookings flagged for fraud review". Each check was written by a different person for a different ticket, so each sits in its own `if` with its own `return 0`. The result is correct, but it misleads the reader in two ways.

First, it hides that the checks are one rule. A reader sees four separate decisions and has to notice that they all do exactly the same thing. Second, it makes the checks look independent, as if the order might matter or as if each one might grow its own special handling later. Combining them says clearly: these are all reasons for the same outcome, and the outcome is the point.

Consolidating also sets up [Extract Function](../extract-function/), which is where most of the value comes from. Once the checks are a single expression, you can give that expression a name that explains why they belong together, such as `isIneligibleForRefund`. The name turns a list of conditions into a statement of policy, which is exactly what [Decompose Conditional](../decompose-conditional/) does for a single condition.

The refactoring has two shapes, and they map to the two boolean operators:

- **A sequence of checks with the same result** combines with `||` (logical or). If any of them is true, the result follows.
- **Nested checks** combine with `&&` (logical and). `if (a) { if (b) { ... } }` with nothing else in the outer block is the same as `if (a && b) { ... }`.

Because JavaScript and TypeScript use [short-circuit evaluation](https://en.wikipedia.org/wiki/Short-circuit_evaluation), the combined expression evaluates the conditions in the same order as the original statements and stops at the first one that decides the result. That preserves behavior for conditions that guard later ones, such as a null check before a property access.

Typical signals:

- Several consecutive `if` statements that return, throw, or assign the same value.
- Nested `if` statements where the outer block contains nothing but the inner `if`.
- A comment above a group of checks, such as "reasons we cannot refund", that describes them as one thing.
- [Duplicated Code](../duplicated-code/) in the form of the same early return repeated three or four times.

## Mechanics

1. **Ensure that none of the conditions has side effects.** A condition that logs, increments a counter, or modifies state changes meaning when combined, because short-circuiting may skip it. If one does, apply [Separate Query from Modifier](../separate-query-from-modifier/) first, so every condition is a pure query.
2. **Take two of the conditional statements and combine their conditions using a logical operator.** Sequenced checks combine with `||`; nested checks combine with `&&`. Keep the original order.
3. **Run the tests.**
4. **Repeat** for the remaining conditions until there is a single conditional.
5. **Consider applying [Extract Function](../extract-function/) on the resulting condition,** and name it after what the conditions mean together.
6. **Run the tests and commit.**

A few practical tips. Mixed `&&` and `||` expressions should be parenthesized even when operator precedence would make the parentheses unnecessary; readers should not have to remember the precedence table. If a combined condition reads as a double negative, [De Morgan's laws](https://en.wikipedia.org/wiki/De_Morgan%27s_laws) let you flip it: `!(a || b)` is `!a && !b`. And if the conditions are numerous, an array of named predicates with `.some()` or `.every()` can be clearer than one very long expression.

## Example

An airline's booking service calculates how much to refund when a passenger cancels. Over time, several rules have accumulated for when the refund is zero.

```typescript
type FareClass = "basic" | "standard" | "flexible";

interface Booking {
  reference: string;
  fareClass: FareClass;
  departure: Date;
  paidCents: number;
  refundedCents: number;
  fraudHold: boolean;
}

export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (booking.fareClass === "basic") return 0;
  if (canceledAt >= booking.departure) return 0;
  if (booking.refundedCents >= booking.paidCents) return 0;
  if (booking.fraudHold) return 0;

  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  const rate = booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
  return Math.round((booking.paidCents - booking.refundedCents) * rate);
}
```

**Step 1: check for side effects.** All four conditions read fields and compare values. None of them modifies anything, so combining them is safe.

**Steps 2 to 4: combine the conditions.** The checks are in sequence and share a result, so they join with `||`, in the same order.

```typescript
export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (
    booking.fareClass === "basic" ||
    canceledAt >= booking.departure ||
    booking.refundedCents >= booking.paidCents ||
    booking.fraudHold
  ) {
    return 0;
  }

  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  const rate = booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
  return Math.round((booking.paidCents - booking.refundedCents) * rate);
}
```

**Step 5: extract the condition and name it.** The combined condition is the airline's definition of an ineligible booking. That deserves a name, and it may well be needed elsewhere: the "Cancel booking" screen can use the same predicate to tell the passenger up front that no refund applies.

```typescript
export function isIneligibleForRefund(booking: Booking, canceledAt: Date): boolean {
  return (
    booking.fareClass === "basic" ||
    canceledAt >= booking.departure ||
    booking.refundedCents >= booking.paidCents ||
    booking.fraudHold
  );
}

function refundRate(booking: Booking, canceledAt: Date): number {
  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  return booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
}

export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (isIneligibleForRefund(booking, canceledAt)) return 0;
  return Math.round((booking.paidCents - booking.refundedCents) * refundRate(booking, canceledAt));
}

// Usage
const booking: Booking = {
  reference: "QX7P2L",
  fareClass: "standard",
  departure: new Date("2026-09-20T08:15:00Z"),
  paidCents: 42_000,
  refundedCents: 0,
  fraudHold: false,
};

console.log(refundAmount(booking, new Date("2026-09-10T12:00:00Z"))); // 42000 (more than 72 hours out)
console.log(refundAmount(booking, new Date("2026-09-19T12:00:00Z"))); // 21000 (inside 72 hours)
console.log(refundAmount({ ...booking, fareClass: "basic" }, new Date("2026-09-10T12:00:00Z"))); // 0
```

The refund calculation now reads as two steps: rule out ineligible bookings, then apply the rate. Extracting `refundRate` was [Decompose Conditional](../decompose-conditional/) applied to the second condition while you were there.

### The nested shape

The `&&` form shows up when an `if` exists only to hold another `if`. Here is a loyalty program that grants a lounge pass:

```typescript
interface Member {
  tier: "silver" | "gold" | "platinum";
  suspended: boolean;
}

function grantsLoungePass(member: Member, isInternational: boolean): boolean {
  if (member.tier !== "silver") {
    if (!member.suspended) {
      if (isInternational) {
        return true;
      }
    }
  }
  return false;
}
```

Three levels of nesting, no `else` branches, and nothing in the outer blocks besides the inner `if`. That is one condition written as three:

```typescript
function grantsLoungePass(member: Member, isInternational: boolean): boolean {
  return member.tier !== "silver" && !member.suspended && isInternational;
}
```

If any outer block had contained other statements, or an `else`, the combination would no longer be equivalent. That is the situation for [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/) instead.

## When to use

- **When several checks lead to exactly the same result** and together express one rule, such as all the reasons a request is rejected or an amount is zero.
- **When nested `if` statements have no other code in the outer blocks** and no `else` branches.
- **When a combined, named condition would be useful elsewhere,** for example to disable a button or show a message before the user tries the action.
- **When you are about to add one more check of the same kind.** Consolidating first means the new check goes into a named rule rather than becoming a fifth scattered `if`.
- **After [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/)** has produced several guard clauses with identical results.

## When to not use

- **When the checks are truly independent reasons that happen to share a result today.** If "no refund for basic fares" and "no refund under fraud hold" are likely to diverge (one may soon return a partial credit, the other an error), combining them couples rules that will have to be pulled apart again. Fowler makes this point too: the refactoring states that the checks are one thing, so only use it when they are.
- **When each check needs a different message or error.** If the caller needs to know why the refund is zero, separate checks that each return or throw something specific are the right structure. Validation that reports every failure to a user is the classic example.
- **When a condition has side effects you cannot separate,** such as a check that also records an audit event. Short-circuiting would skip the side effect for later conditions.
- **When the combined expression becomes harder to read than the separate checks.** Ten conditions joined with `||` across mixed concerns is not an improvement. Group them into two or three named predicates first, then combine those.
- **When the outer block of a nested conditional does other work.** Merging it into the inner condition with `&&` would change behavior.

## Inverse refactoring

Fowler does not name an inverse. In practice, splitting a combined condition back into separate checks is what you do when the reasons start to need different outcomes, which is ordinary feature work rather than a catalog refactoring.

## Related patterns

- [Decompose Conditional](../decompose-conditional/): names a single complex condition and its branches; often applied right after consolidating.
- [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/): flattens nesting where outer blocks do real work; its guard clauses are frequent candidates for consolidation.
- [Extract Function](../extract-function/): the step that turns the combined condition into a named rule.
- [Separate Query from Modifier](../separate-query-from-modifier/): removes side effects from conditions so they can be combined safely.
- [Duplicated Code](../duplicated-code/): repeated identical early returns are a small form of duplication.
- [Conditional Complexity](../conditional-complexity/): the broader smell of tangled decision logic.
- [Arrow Code](../arrow-code/): the deeply nested shape that the `&&` form of this refactoring can flatten.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 10, "Simplifying Conditional Logic". <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Consolidate Conditional Expression", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/consolidateConditionalExpression.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry, alongside the now-retired Consolidate Duplicate Conditional Fragments.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 19, "General Control Issues", on simplifying boolean expressions.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. On encapsulating conditionals behind descriptive names.
- Wikipedia, "Short-circuit evaluation". <https://en.wikipedia.org/wiki/Short-circuit_evaluation>
- Wikipedia, "De Morgan's laws". <https://en.wikipedia.org/wiki/De_Morgan%27s_laws>
- MDN Web Docs, "Logical OR (||)". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_OR>
