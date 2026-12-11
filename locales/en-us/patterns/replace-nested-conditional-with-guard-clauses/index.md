---
title: Replace Nested Conditional with Guard Clauses
slug: replace-nested-conditional-with-guard-clauses
category: refactorings
kind: refactoring
summary: Handle unusual cases with early returns at the top of a function, so the normal path is no longer buried inside layers of nested if and else blocks.
aliases:
  - Guard Clauses
  - Early Return
tags:
  - refactoring
  - conditionals
  - readability
  - control-flow
related:
  - consolidate-conditional-expression
  - decompose-conditional
  - arrow-code
  - fail-fast
  - introduce-special-case
  - replace-conditional-with-polymorphism
  - extract-function
  - conditional-complexity
---

# Replace Nested Conditional with Guard Clauses

## Summary

Replace Nested Conditional with Guard Clauses takes a function whose normal path is wrapped in several levels of `if` and `else`, and pulls each unusual case out to the top as a check that returns (or throws) immediately. Each such check is a [guard](https://en.wikipedia.org/wiki/Guard_(computer_science)) clause. What remains below the guards is the main path, unindented and easy to find. Martin Fowler describes the refactoring in the chapter on simplifying conditional logic in *Refactoring*, and it is the standard cure for the triangle-shaped [Arrow Code](../arrow-code/).

## Motivation

Conditionals tend to come in two flavors. In the first, both branches are part of normal behavior and equally important: peak or off-peak pricing, domestic or international shipping. An `if` with an `else` expresses that well, because it gives the two legs equal weight. In the second flavor, one path is the normal case and the others are unusual conditions: the account is closed, the input is empty, the user lacks permission. Writing those as nested `if` and `else` blocks gives the unusual cases the same visual weight as the main logic, and buries the main logic deepest of all.

Fowler's framing is that a guard clause says "this is rare, and if it happens, do something and get out". That is a message to the reader. It tells them the case exists, that it is handled completely right here, and that they can forget about it for the rest of the function. Each guard reduces what the reader has to keep in mind, instead of adding one more level of indentation to track.

There is a long-standing rule, from the [structured programming](https://en.wikipedia.org/wiki/Structured_programming) tradition, that a function should have one entry point and one exit point. It made sense in languages where an early exit could skip resource cleanup. In TypeScript, with garbage collection, `try`/`finally`, and explicit resource management, that concern mostly disappears, and the rule mostly produces a mutable `result` variable threaded through every branch. Fowler is blunt about it: clarity is the key principle, and if a function is clearer with multiple exit points, use them.

Typical signals:

- Code that drifts to the right: three, four, or five levels of indentation before the real work starts. See [Arrow Code](../arrow-code/).
- A `let result` declared at the top, assigned in many branches, and returned once at the bottom.
- `else` blocks that are far from their `if`, so you cannot tell which condition they belong to without counting braces.
- Special cases (null input, disabled feature, missing permission) mixed in with business logic.
- Bugs where a new condition was added in the wrong nesting level.

## Mechanics

1. **Select the outermost condition that should be replaced, and change it into a guard clause.** Invert the condition if needed, so the guard checks for the unusual case and returns (or throws) right away. Everything that was in the "normal" branch moves out one level.
2. **Run the tests.**
3. **Repeat** for the next condition, working inward, until the main path is no longer nested.
4. **If all the guard clauses return the same result,** use [Consolidate Conditional Expression](../consolidate-conditional-expression/) to merge them.
5. **Remove the now-unneeded result variable,** returning values directly from each guard and from the main path. Commit.

Inverting conditions is where mistakes creep in. `if (a && b)` inverted is `if (!a || !b)`, not `if (!a && !b)`. Let the tests catch you, and prefer positive names for the guard predicates where you can: `if (!account.isOpen)` reads better than `if (account.status !== "open")` inside a chain of negations.

Tools can help. JetBrains editors such as WebStorm offer an "Invert 'if' condition" action, and ESLint's `no-else-return` rule flags `else` blocks that follow a `return`.

## Example

A marketplace pays out sellers once a week. The payout function handles closed accounts, sellers under review, pending identity verification, and a minimum payout threshold, and it has grown the classic nested shape.

```typescript
interface Seller {
  id: string;
  accountClosed: boolean;
  underReview: boolean;
  identityVerified: boolean;
  balanceCents: number;
  currency: "USD" | "EUR" | "GBP";
}

type PayoutResult =
  | { status: "paid"; amountCents: number; transferId: string }
  | { status: "skipped"; reason: string };

const MINIMUM_PAYOUT_CENTS = 2_500;

export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  let result: PayoutResult;
  if (!seller.accountClosed) {
    if (!seller.underReview) {
      if (seller.identityVerified) {
        if (seller.balanceCents >= MINIMUM_PAYOUT_CENTS) {
          const transferId = sendTransfer(seller, seller.balanceCents);
          result = { status: "paid", amountCents: seller.balanceCents, transferId };
        } else {
          result = { status: "skipped", reason: "below minimum" };
        }
      } else {
        result = { status: "skipped", reason: "identity not verified" };
      }
    } else {
      result = { status: "skipped", reason: "under review" };
    }
  } else {
    result = { status: "skipped", reason: "account closed" };
  }
  return result;
}
```

The interesting line, the one that moves money, sits at the fifth level of indentation. To find out what happens to a closed account you have to scroll to the bottom and match the last `else` with the first `if`.

**Steps 1 to 3: turn each condition into a guard, outermost first.** The first condition, "account not closed", becomes a guard for the closed case. Its `else` branch moves to the top and returns.

```typescript
export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  if (seller.accountClosed) return { status: "skipped", reason: "account closed" };

  let result: PayoutResult;
  if (!seller.underReview) {
    if (seller.identityVerified) {
      if (seller.balanceCents >= MINIMUM_PAYOUT_CENTS) {
        const transferId = sendTransfer(seller, seller.balanceCents);
        result = { status: "paid", amountCents: seller.balanceCents, transferId };
      } else {
        result = { status: "skipped", reason: "below minimum" };
      }
    } else {
      result = { status: "skipped", reason: "identity not verified" };
    }
  } else {
    result = { status: "skipped", reason: "under review" };
  }
  return result;
}
```

Run the tests, then repeat for the review flag, the identity check, and the minimum balance.

**Steps 4 and 5: remove the result variable.** The guards return different reasons, so they stay separate rather than being consolidated. The temporary variable has nothing left to do.

```typescript
export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  if (seller.accountClosed) return { status: "skipped", reason: "account closed" };
  if (seller.underReview) return { status: "skipped", reason: "under review" };
  if (!seller.identityVerified) return { status: "skipped", reason: "identity not verified" };
  if (seller.balanceCents < MINIMUM_PAYOUT_CENTS) return { status: "skipped", reason: "below minimum" };

  const transferId = sendTransfer(seller, seller.balanceCents);
  return { status: "paid", amountCents: seller.balanceCents, transferId };
}

// Usage
const fakeBank = (seller: Seller, cents: number): string => `tr_${seller.id}_${cents}`;

const sellers: Seller[] = [
  { id: "S-1", accountClosed: false, underReview: false, identityVerified: true, balanceCents: 18_450, currency: "USD" },
  { id: "S-2", accountClosed: false, underReview: false, identityVerified: false, balanceCents: 9_900, currency: "EUR" },
  { id: "S-3", accountClosed: false, underReview: false, identityVerified: true, balanceCents: 1_200, currency: "GBP" },
];

for (const seller of sellers) {
  console.log(seller.id, runPayout(seller, fakeBank));
}
// S-1 { status: 'paid', amountCents: 18450, transferId: 'tr_S-1_18450' }
// S-2 { status: 'skipped', reason: 'identity not verified' }
// S-3 { status: 'skipped', reason: 'below minimum' }
```

Each line now reads as a sentence: "closed accounts are skipped", "sellers under review are skipped". The money movement is at the left margin where it belongs. Adding a new rule, such as "skip sellers in a sanctioned country", is a single new line in an obvious place. TypeScript's [narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) also benefits: after a guard such as `if (!order.customer) return ...`, the compiler knows `order.customer` is defined for the rest of the function, with no extra nesting.

### Reversing the conditions

Sometimes the nested conditions check for the normal case and the `else` handles the unusual one. Fowler's second example in the book has exactly that shape. The move is the same, but each condition must be inverted first.

```typescript
function shippingSurchargeCents(weightKg: number, isRemoteArea: boolean): number {
  let surcharge = 0;
  if (weightKg > 0) {
    if (isRemoteArea) {
      surcharge = Math.ceil(weightKg) * 150;
    }
  }
  return surcharge;
}
```

Inverting each condition gives two guards that both return zero, which [Consolidate Conditional Expression](../consolidate-conditional-expression/) then merges:

```typescript
function shippingSurchargeCents(weightKg: number, isRemoteArea: boolean): number {
  if (weightKg <= 0 || !isRemoteArea) return 0;
  return Math.ceil(weightKg) * 150;
}
```

## When to use

- **When a function's main path is nested inside checks for unusual cases.** Pull the unusual cases to the top and let the main path run unindented.
- **When you see a result variable assigned in many branches** only to be returned at the end.
- **When validating inputs or preconditions.** Throwing or returning early on bad input is the code-level form of the [Fail Fast](../fail-fast/) principle.
- **When adding a new special case to already nested code.** Flatten first, and the new case becomes one more guard.
- **When TypeScript type narrowing would simplify the rest of the function,** such as ruling out `undefined` or a particular variant of a union at the top.

## When to not use

- **When both branches are equally normal.** "Domestic or international", "peak or off-peak": these are two halves of one rule, and an `if`/`else` (or [Decompose Conditional](../decompose-conditional/)) represents them honestly. Turning one into a guard implies it is an exception.
- **When the function must run cleanup at a single point** and you cannot use `try`/`finally` or a `using` declaration. This is rare in TypeScript but common in some lower-level code.
- **When there are so many guards that they hide the logic.** Fifteen early returns at the top of a function is a sign that the function does too much, or that the checks belong in a validation step of their own. Extract them with [Extract Function](../extract-function/), or move them into a validator that returns all errors at once.
- **When the special cases all depend on the type of the object.** If every guard checks "is this a premium account?", "is this a trial account?", the lasting fix is [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/).
- **When the special case is a missing or null-like object handled the same way everywhere.** A guard in every caller duplicates the handling. [Introduce Special Case](../introduce-special-case/) puts it in one place.
- **When your team's style guide or a safety standard mandates single exit.** Some coding standards for embedded or safety-critical systems do. Follow them there.

## Related patterns

- [Consolidate Conditional Expression](../consolidate-conditional-expression/): merges guard clauses that share a result into one named condition.
- [Decompose Conditional](../decompose-conditional/): names a condition and its branches when both are normal cases; the complement to guards.
- [Arrow Code](../arrow-code/): the deeply nested code smell this refactoring flattens.
- [Fail Fast](../fail-fast/): the principle behind guards that reject bad input immediately.
- [Introduce Special Case](../introduce-special-case/): replaces repeated guards for a missing or special object with an object that behaves correctly.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the next step when guards are really dispatching on type.
- [Extract Function](../extract-function/): moves a long block of guards into a named validation function.
- [Conditional Complexity](../conditional-complexity/): the broader smell of hard-to-follow branching.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 10, "Simplifying Conditional Logic", including the discussion of single exit points. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Nested Conditional with Guard Clauses", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceNestedConditionalWithGuardClauses.html>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Includes Guard Clause as a pattern for expressing exceptional flow.
- Edsger W. Dijkstra, "Guarded Commands, Nondeterminacy and Formal Derivation of Programs", *Communications of the ACM* 18(8), 1975. The origin of the term "guard" in programming. <https://doi.org/10.1145/360933.360975>
- Jeff Atwood, "Flattening Arrow Code", Coding Horror, 2006. <https://blog.codinghorror.com/flattening-arrow-code/>
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 17, "Unusual Control Structures", discusses multiple returns from a routine.
- TypeScript Handbook, "Narrowing". <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, "Guard (computer science)". <https://en.wikipedia.org/wiki/Guard_(computer_science)>
