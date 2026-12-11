---
title: Inline Variable
slug: inline-variable
category: refactorings
kind: refactoring
summary: Replace references to a local variable with the expression assigned to it, then remove the variable, when its name says no more than the expression does.
aliases:
  - Inline Temp
tags:
  - refactoring
  - readability
  - expressions
  - local-variables
related:
  - extract-variable
  - inline-function
  - replace-temp-with-query
  - split-variable
  - extract-function
  - mysterious-name
  - long-function
---

# Inline Variable

## Summary

Inline Variable replaces each use of a local variable with the expression that was assigned to it and then deletes the variable. You use it when the variable's name communicates nothing that the expression does not already say, or when the variable gets in the way of another refactoring such as [Extract Function](../extract-function/). It is the inverse of [Extract Variable](../extract-variable/). The first edition of Martin Fowler's *Refactoring* called it Inline Temp, since such variables are usually temporaries.

## Motivation

Local variables are cheap, and naming things is usually good. But some variables are noise. `const status = response.status; if (status === 404)` introduces a name that is identical to the expression it holds. `const result = computeTotal(order); return result;` gives the value a name that means "the thing I am about to return", which the `return` keyword already says. Each such variable is one more line to read, one more name to hold in your head, and one more place where a later edit can accidentally reassign or shadow something.

There are two broad reasons to inline a variable:

- **The name adds nothing.** When the expression is short and its meaning is clear, a variable is an extra hop. `order.isPriority` is as readable as `isPriority`, and the property access is already a name. Variables called `result`, `tmp`, `data`, or a near copy of the expression are the usual suspects; see [Mysterious Name](../mysterious-name/).
- **The variable blocks another refactoring.** Locals are what make [Extract Function](../extract-function/) awkward. A fragment that reads five local variables needs five parameters when extracted. If some of those locals are just aliases for an expression on a parameter, inlining them shrinks the list of things the new function has to receive. Fowler pairs Inline Variable with [Replace Temp with Query](../replace-temp-with-query/) for this reason: both remove locals so the surrounding code can be split more easily.

Kent Beck makes a related point about readability in *Tidy First?*: tidyings run in both directions. Sometimes you add an explaining variable, sometimes you remove one, and the test is always whether the next reader understands the code faster.

Inline Variable is a purely local change. It never affects callers, it does not change any interface, and in a statically typed language with good tool support it is about as safe as a refactoring gets. Most of the risk lies in one question: does evaluating the expression at the point of use produce the same value it produced at the point of declaration?

## Mechanics

1. **Check that the right-hand side has no side effects and is stable.** The expression will be evaluated at each place the variable was used, possibly several times, and possibly later than before. That is safe when the expression is [referentially transparent](https://en.wikipedia.org/wiki/Referential_transparency), such as a property read on an object nothing mutates or a pure computation. It is unsafe for a function that mutates state, reads a clock (`Date.now()`), generates an identifier (`crypto.randomUUID()`), makes a network call, or awaits a promise.
2. **Check that the inputs do not change between declaration and use.** If the variable captures `cart.items.length` and the code then pushes to `cart.items` before reading the variable, inlining changes the value. Look for assignments and mutating calls in between.
3. **If the variable is not already immutable, make it so and test.** In TypeScript, change `let` to `const`. If the compiler complains, the variable is assigned more than once, and you need [Split Variable](../split-variable/) first, or this is not a candidate.
4. **Replace the first reference with the right-hand side.** Wrap it in parentheses if operator precedence could change its meaning in the new position (for example, inlining `a + b` into `x * total`).
5. **Test.**
6. **Repeat for each remaining reference.**
7. **Remove the declaration and assignment.** Test again.

Editors can automate most of this. Recent versions of TypeScript ship an "Inline variable" code action, available in Visual Studio Code and other editors that use the TypeScript language service, and JetBrains IDEs have had an equivalent for years. The tool handles parentheses and references; you still need to judge side effects and mutation, which the tool cannot see.

## Example

Here is a function from a payment service that decides whether a card payment needs a manual review.

```typescript
interface Payment {
  id: string;
  amountCents: number;
  currency: "USD" | "EUR" | "GBP";
  cardCountry: string;
  billingCountry: string;
  customerAgeDays: number;
}

const HIGH_VALUE_THRESHOLD_CENTS = 100_000;
const NEW_CUSTOMER_DAYS = 30;

export function needsManualReview(payment: Payment): boolean {
  const amount = payment.amountCents;
  const cardCountry = payment.cardCountry;
  const billingCountry = payment.billingCountry;
  const countryMismatch = cardCountry !== billingCountry;
  const isHighValue = amount >= HIGH_VALUE_THRESHOLD_CENTS;
  const age = payment.customerAgeDays;
  const isNewCustomer = age < NEW_CUSTOMER_DAYS;
  const result = isHighValue && (countryMismatch || isNewCustomer);
  return result;
}
```

Some of these variables explain the rule: `countryMismatch`, `isHighValue`, and `isNewCustomer` name facts that the final expression combines. Others just copy a property into a shorter name (`amount`, `cardCountry`, `billingCountry`, `age`), and `result` exists only to be returned.

**Step 1: inline the aliases.** Every alias reads a property of `payment`, a plain object that nothing in this function mutates. The reads are pure and stable, so replace each reference with the property access and delete the declaration.

```typescript
export function needsManualReview(payment: Payment): boolean {
  const countryMismatch = payment.cardCountry !== payment.billingCountry;
  const isHighValue = payment.amountCents >= HIGH_VALUE_THRESHOLD_CENTS;
  const isNewCustomer = payment.customerAgeDays < NEW_CUSTOMER_DAYS;
  const result = isHighValue && (countryMismatch || isNewCustomer);
  return result;
}
```

Notice that `payment.amountCents` is clearer than `amount`: it carries the unit, which the alias had dropped.

**Step 2: inline the return variable.** `result` is assigned once and returned immediately.

```typescript
export function needsManualReview(payment: Payment): boolean {
  const countryMismatch = payment.cardCountry !== payment.billingCountry;
  const isHighValue = payment.amountCents >= HIGH_VALUE_THRESHOLD_CENTS;
  const isNewCustomer = payment.customerAgeDays < NEW_CUSTOMER_DAYS;
  return isHighValue && (countryMismatch || isNewCustomer);
}
```

We stop here. The three remaining variables are explaining variables in the sense of [Extract Variable](../extract-variable/): each names a fact that the business talks about, and inlining them would put the comparisons back into one dense line.

```typescript
const flagged = needsManualReview({
  id: "PAY-88123",
  amountCents: 245_000,
  currency: "USD",
  cardCountry: "BR",
  billingCountry: "US",
  customerAgeDays: 400,
});
console.log(flagged); // true: high value with a country mismatch
```

**When inlining would be a bug.** Consider this fragment from the same service:

```typescript
interface AuditEvent {
  id: string;
  occurredAt: number;
  paymentId: string;
  action: "authorized" | "captured";
}

declare function auditLog(event: AuditEvent): void;
declare function sendToProcessor(paymentId: string, idempotencyKey: string): Promise<void>;

export async function capture(payment: Payment): Promise<void> {
  const idempotencyKey = crypto.randomUUID();
  const capturedAt = Date.now();
  await sendToProcessor(payment.id, idempotencyKey);
  auditLog({ id: idempotencyKey, occurredAt: capturedAt, paymentId: payment.id, action: "captured" });
}
```

Inlining `idempotencyKey` would generate two different identifiers, so the audit record would no longer match the request sent to the processor, and a retry would lose its [idempotence](https://en.wikipedia.org/wiki/Idempotence) guarantee. Inlining `capturedAt` would record the time after the network call rather than before it. Both variables look like candidates (single assignment, simple expression) and both must stay. This is the judgment the tool cannot make for you.

## When to use

- **When the variable is an alias for a short, clear expression.** Copying `order.customerId` into `customerId` rarely helps; the property access already names the value.
- **When a variable exists only to be returned or passed on immediately.** `const result = f(); return result;` is one line too many.
- **When a variable is in the way of Extract Function.** Inline locals that alias parameters so the extracted function needs fewer inputs.
- **When the variable's name is worse than the expression.** An expression like `invoice.dueDate < today` beats a variable called `flag` or `check`.
- **When cleaning up after another refactoring.** Moving logic elsewhere often leaves behind a variable that holds a call result used once; inline it.
- **When undoing an Extract Variable that did not help.** If the extracted name turned out to be no clearer than the expression, put the expression back.

## When to not use

- **When the expression has side effects or is nondeterministic.** Calls that mutate state, read the clock, generate random values, or perform input and output must run exactly once, at the place they ran before.
- **When the inputs change between declaration and use.** A snapshot taken before a mutation is a different value from the expression read after it.
- **When the variable names a meaningful fact.** If the name states a business concept (`isOverdue`, `remainingCapacity`), it is doing work. Keep it, or promote it to a function with [Replace Temp with Query](../replace-temp-with-query/).
- **When the expression is expensive and used several times.** Inlining a database lookup or a large computation into a loop body multiplies its cost. Keep the variable, or memoize deliberately.
- **When the variable is assigned more than once.** Inlining is only safe for a single assignment. Use [Split Variable](../split-variable/) first if the variable has several roles.
- **When the variable holds the result of `await`.** Inlining an awaited value changes when, and how many times, the asynchronous work happens.

## Inverse refactoring

[Extract Variable](../extract-variable/) is the inverse. It takes an expression and names it with a local variable. The two are often used back to back: extract variables to understand a tangled expression, then inline the ones that turned out to be noise once the structure is clear.

## Related patterns

- [Extract Variable](../extract-variable/): the inverse; name an expression with a local variable.
- [Inline Function](../inline-function/): the same move at the function level, for a function whose body is as clear as its name.
- [Replace Temp with Query](../replace-temp-with-query/): removes a temporary by turning it into a function call; prefer it when the name is worth keeping and sharing.
- [Split Variable](../split-variable/): untangles a variable with several assignments so each one can be inlined or renamed.
- [Extract Function](../extract-function/): inlining locals often makes extraction possible.
- [Mysterious Name](../mysterious-name/): vague variable names are a strong signal to inline or rename.
- [Long Function](../long-function/): long functions accumulate locals that block decomposition.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 6 covers Inline Variable together with Extract Variable. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Inline Variable", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/inlineVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original "Inline Temp" entry.
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. Small, reversible tidyings and the idea that each can run in either direction.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 10, "General Issues in Using Variables", on scope, persistence, and using each variable for one purpose.
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992. Early formal treatment of the preconditions that make refactorings behavior-preserving.
- Visual Studio Code documentation, "Refactoring". <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, "Referential transparency", the property that makes an expression safe to inline. <https://en.wikipedia.org/wiki/Referential_transparency>
