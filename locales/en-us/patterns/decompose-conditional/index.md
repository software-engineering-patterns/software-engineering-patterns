---
title: Decompose Conditional
slug: decompose-conditional
category: refactorings
kind: refactoring
summary: Extract the condition and each branch of a complicated if statement into functions named after their intent, so the conditional reads as a statement of the business rule.
aliases: []
tags:
  - refactoring
  - conditionals
  - readability
  - functions
related:
  - extract-function
  - consolidate-conditional-expression
  - replace-nested-conditional-with-guard-clauses
  - replace-conditional-with-polymorphism
  - extract-variable
  - conditional-complexity
  - long-function
  - comments-code-smell
---

# Decompose Conditional

## Summary

Decompose Conditional takes an `if` statement whose condition and branches are hard to read, and applies [Extract Function](../extract-function/) to each part: the condition becomes a function such as `isPeakPeriod(start)`, and each branch becomes a function such as `peakCharge(session)`. The conditional that remains is short and says what the rule is rather than how it is computed. Martin Fowler places it first in the chapter on simplifying conditional logic in *Refactoring*, and it is often the first move on any tangled [conditional](https://en.wikipedia.org/wiki/Conditional_(computer_programming)).

## Motivation

Conditional logic is one of the most common sources of complexity in a program. A function that computes a price, decides whether to send a notification, or routes a request usually spends most of its lines on checks and the work each check triggers. The code tells you precisely what happens in each case, but it rarely tells you why.

Compare these two lines:

```typescript
if (start.getUTCDay() !== 0 && start.getUTCDay() !== 6 && start.getUTCHours() >= 16 && start.getUTCHours() < 21) {
```

```typescript
if (isPeakPeriod(start)) {
```

The first is correct, and you can work out what it means in a few seconds. The second tells you immediately, and when the utility changes the definition of peak hours, there is one obviously named place to change it. That is the whole argument of the refactoring: a long condition mixes the intent ("is this peak time?") with the implementation (which days and hours), and naming it separates the two.

The same reasoning applies to the branches. When each leg of an `if` is several lines of arithmetic, the reader has to understand both legs to see the shape of the decision. Extracting each leg into a function named for its purpose, such as `peakCharge` and `offPeakCharge`, leaves a skeleton you can read at a glance.

Typical signals:

- A condition that spans several lines or combines more than two or three clauses with `&&` and `||`.
- A comment above an `if` explaining what the condition means ("weekday afternoons are peak"). The comment is the name the function should have (see [Comments](../comments-code-smell/)).
- Branches that are long enough that you cannot see the `else` and the `if` on one screen.
- The same condition repeated in several places, sometimes with slight variations that may be bugs.
- A [Long Function](../long-function/) where conditionals make up most of the length.

Decompose Conditional sits among several refactorings of conditional logic in Fowler's catalog, and it helps to know which one you are reaching for. Decompose Conditional keeps the structure of the decision exactly as it is and only adds names: one condition, two branches, same shape. [Consolidate Conditional Expression](../consolidate-conditional-expression/) changes the structure by merging several separate checks that lead to the same outcome into one. [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/) changes the structure by pulling special cases out to the top as early returns. [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/) removes the conditional altogether by moving each branch into a class. These often run in sequence: flatten with guard clauses, merge what belongs together, then decompose what is left so every remaining condition has a name. Decompose Conditional is the most conservative of the four, which is why it is usually safe to do first and why it rarely needs any change to tests.

A useful test for whether a decomposition succeeded is to read the remaining conditional aloud to someone who knows the business but not the code. "If the session started during the peak period, charge the peak rate; otherwise charge the off-peak rate" should sound like something they would say. If you still need to translate, the names are not right yet.

## Mechanics

1. **Apply [Extract Function](../extract-function/) on the condition.** Name the function as a question or predicate in the domain's language: `isPeakPeriod`, `isEligibleForFreeShipping`, `requiresManualReview`. A function that returns a boolean is a [predicate](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic)), and its name should read naturally after "if".
2. **Run the tests.**
3. **Apply Extract Function on each branch of the conditional.** Name each one after what it produces or does, not after its position ("thenBranch" is not a name).
4. **Run the tests.**
5. **Tidy the result.** With short branches, the `if` statement often becomes a [ternary](https://en.wikipedia.org/wiki/Ternary_conditional_operator) expression or a single return. Do this only if it reads better.
6. **Commit.**

If the condition is long but used only once and only locally, [Extract Variable](../extract-variable/) is a lighter alternative to Extract Function for step 1: `const isPeak = ...;` names the condition without creating a new function. Prefer a function when the condition is reused, when it deserves its own tests, or when it belongs to another object.

## Example

An electric vehicle charging network bills each charging session by the kilowatt-hour. During peak hours (weekdays from 16:00 to 21:00 UTC) a higher rate applies and there is no idle fee; off-peak sessions use a lower rate plus a per-minute fee for staying plugged in after the battery is full.

```typescript
interface Tariff {
  peakRatePerKwh: number; // in cents
  offPeakRatePerKwh: number;
  idleFeePerMinute: number;
  idleGraceMinutes: number;
}

interface ChargingSession {
  stationId: string;
  start: Date;
  energyKwh: number;
  idleMinutes: number;
}

export function sessionCharge(session: ChargingSession, tariff: Tariff): number {
  let charge: number;
  const day = session.start.getUTCDay();
  const hour = session.start.getUTCHours();
  if (day !== 0 && day !== 6 && hour >= 16 && hour < 21) {
    charge = Math.round(session.energyKwh * tariff.peakRatePerKwh);
  } else {
    const billableIdle = Math.max(0, session.idleMinutes - tariff.idleGraceMinutes);
    charge =
      Math.round(session.energyKwh * tariff.offPeakRatePerKwh) +
      billableIdle * tariff.idleFeePerMinute;
  }
  return charge;
}
```

It is not a terrible function. But the condition is a puzzle (what are days 0 and 6?), and the business rule "peak versus off-peak" is buried in the arithmetic.

**Step 1: extract the condition.** The predicate gets a name from the domain. Moving the hours into named constants is a small bonus that falls out naturally.

```typescript
const PEAK_START_HOUR_UTC = 16;
const PEAK_END_HOUR_UTC = 21;

function isWeekend(date: Date): boolean {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

function isPeakPeriod(start: Date): boolean {
  const hour = start.getUTCHours();
  return !isWeekend(start) && hour >= PEAK_START_HOUR_UTC && hour < PEAK_END_HOUR_UTC;
}
```

**Step 3: extract each branch.** Each leg becomes a function that computes one kind of charge.

```typescript
function peakCharge(session: ChargingSession, tariff: Tariff): number {
  return Math.round(session.energyKwh * tariff.peakRatePerKwh);
}

function offPeakCharge(session: ChargingSession, tariff: Tariff): number {
  const billableIdle = Math.max(0, session.idleMinutes - tariff.idleGraceMinutes);
  return Math.round(session.energyKwh * tariff.offPeakRatePerKwh) + billableIdle * tariff.idleFeePerMinute;
}
```

**Step 5: tidy.** With both branches reduced to a call, the mutable `charge` variable has no reason to exist, and a ternary states the rule in one line.

```typescript
export function sessionCharge(session: ChargingSession, tariff: Tariff): number {
  return isPeakPeriod(session.start) ? peakCharge(session, tariff) : offPeakCharge(session, tariff);
}

// Usage
const tariff: Tariff = { peakRatePerKwh: 45, offPeakRatePerKwh: 28, idleFeePerMinute: 40, idleGraceMinutes: 10 };

const commuterEvening: ChargingSession = {
  stationId: "SEA-0042",
  start: new Date("2026-05-13T17:30:00Z"), // Wednesday
  energyKwh: 32.5,
  idleMinutes: 25,
};
const saturdayMorning: ChargingSession = { ...commuterEvening, start: new Date("2026-05-16T09:00:00Z") };

console.log(sessionCharge(commuterEvening, tariff)); // 1463 (peak, no idle fee)
console.log(sessionCharge(saturdayMorning, tariff)); // 1510 (910 energy + 15 idle minutes x 40)
```

The top-level function now reads as the business rule. Each piece is also independently testable: you can write a table of dates for `isPeakPeriod` without constructing tariffs, and test the idle-fee arithmetic without caring what day it is. When the utility adds a "shoulder" period between peak and off-peak, the conditional structure is visible enough that you will spot the right next move, which might be a third branch or a lookup of rate periods.

## When to use

- **When a condition takes effort to read.** If you have to simulate it in your head to understand it, give it a name.
- **When a comment explains a condition or a branch.** Turn the comment into a function name and delete the comment.
- **When the branches are long enough to hide the shape of the decision.** Extracting them turns the conditional into a readable outline.
- **When the same condition appears in several places.** One named predicate removes the duplication and the risk of the copies drifting apart.
- **When you want to test the decision separately from the work.** Predicates and branch functions can each get focused unit tests.
- **As preparation for a bigger change,** such as [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/), which is easier once each branch is already a function.

## When to not use

- **When the condition is already clear.** `if (cart.items.length === 0)` does not need to become `if (isCartEmpty(cart))` unless the check is repeated or has subtleties. Extraction has a small cost in indirection; spend it where it buys understanding.
- **When the real problem is several conditions that all lead to the same result.** Merge them first with [Consolidate Conditional Expression](../consolidate-conditional-expression/), then decompose the combined condition if it is still hard to read.
- **When the real problem is nesting.** Deeply nested `if` statements that exist to handle special cases read better as early returns. Use [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/) first.
- **When the same switch on a type code appears all over the codebase.** Naming each condition and branch helps locally, but the lasting fix is [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/). See [Repeated Switches](../repeated-switches/).
- **When you cannot find honest names.** `checkCondition1` and `handleCaseA` hide the code without explaining it. If you do not understand the rule well enough to name it, ask someone who does before you refactor.

## Related patterns

- [Extract Function](../extract-function/): the underlying refactoring; Decompose Conditional is Extract Function applied to the parts of a conditional.
- [Extract Variable](../extract-variable/): a lighter way to name a condition used only once.
- [Consolidate Conditional Expression](../consolidate-conditional-expression/): merges several checks with the same outcome into one condition, which you then often decompose.
- [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/): flattens nesting so that the main path stands out; complements decomposition.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the next step when branches vary by type and recur across the code.
- [Conditional Complexity](../conditional-complexity/): the code smell this refactoring addresses most directly.
- [Long Function](../long-function/): long conditionals are a frequent cause of long functions.
- [Comments](../comments-code-smell/): a comment explaining a condition is a function name in disguise.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 10, "Simplifying Conditional Logic", opens with Decompose Conditional. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Decompose Conditional", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/decomposeConditional.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original description of the refactoring.
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. The Composed Method and Intention Revealing Selector patterns that motivate naming conditions and branches.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Larger refactorings of conditional logic, including Replace Conditional Logic with Strategy.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 19, "General Control Issues", covers boolean expressions and taming complicated conditions.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Advice on encapsulating conditionals in well-named functions.
- Wikipedia, "Cyclomatic complexity". A measure of the decision paths that conditionals add. <https://en.wikipedia.org/wiki/Cyclomatic_complexity>
