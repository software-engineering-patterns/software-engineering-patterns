---
title: Extract Variable
slug: extract-variable
category: refactorings
kind: refactoring
summary: Give a complex expression, or a meaningful part of one, a name by assigning it to a local variable and using the variable in its place.
aliases:
  - Introduce Explaining Variable
  - Explaining Variable
tags:
  - refactoring
  - readability
  - expressions
  - naming
related:
  - inline-variable
  - extract-function
  - replace-temp-with-query
  - decompose-conditional
  - replace-magic-literal
  - split-variable
  - comments-code-smell
  - mysterious-name
---

# Extract Variable

## Summary

Extract Variable takes an expression that is hard to read, or a piece of one, and assigns it to a local variable whose name says what the expression means. The original expression is then replaced by the variable. It is the smallest naming refactoring there is: it adds no new function, changes no interface, and stays entirely inside one scope. The first edition of Martin Fowler's *Refactoring* called it Introduce Explaining Variable, and Kent Beck's *Tidy First?* calls the same move "Explaining Variables".

## Motivation

Expressions grow. A condition that started as `order.total > 0` picks up a currency check, a customer flag, and a date comparison, and soon it fills two lines with nested parentheses. The code still works, but every reader has to parse it from the inside out and hold the pieces in their head. A local variable lets you name each piece, so the reader sees the meaning first and the arithmetic second.

The benefits are practical:

- **Names replace comments.** A comment like `// at least two hours' notice` above a timestamp subtraction is a variable name waiting to happen. Unlike a comment, a name cannot drift out of date silently, because it sits on the code it describes. See [Comments](../comments-code-smell/).
- **Debugging gets easier.** A named intermediate value is something you can inspect in a debugger, log, or set a breakpoint on. A subexpression buried inside a call is not.
- **The structure of a rule becomes visible.** Once the parts of a condition have names, the final line reads like the rule a product manager would state: "has enough notice, and has capacity, and is within the customer's allowed hours".
- **It prepares further refactoring.** A named value is easy to promote into a function later with [Replace Temp with Query](../replace-temp-with-query/) or [Extract Function](../extract-function/), and the name you chose becomes the function's name.

Fowler's guidance in the second edition of *Refactoring* adds a useful question: how wide is the meaning? If the name only makes sense inside this function, a local variable is the right scope. If the same concept matters elsewhere (the class, the module, the domain), extract a function instead so that other code can use the name too. Extract Variable is the right tool when the clarity you want is local.

The same reasoning covers literals. A bare `7_200_000` in a condition is unreadable; `minimumNoticeMs` is not. When the value is a constant of the domain rather than a computed intermediate, the related move is [Replace Magic Literal](../replace-magic-literal/), which usually lifts it to a module-level constant.

## Mechanics

1. **Check that the expression has no side effects.** Extracting it changes when it is evaluated: once, at the point of declaration, rather than inline at each use. That is safe for pure expressions. For anything that writes state, reads a clock, or calls the network, think first.
2. **Check that evaluation is unconditional.** In `a && b`, `a ?? b`, `a || b`, or `cond ? b : c`, the right-hand side may never run, because of [short-circuit evaluation](https://en.wikipedia.org/wiki/Short-circuit_evaluation). If you extract `b` to a variable above the expression, it always runs, which can throw (for example, reading a property of `undefined`) or waste work. Either keep the guard in the extracted expression, or use optional chaining, or extract a function instead.
3. **Declare an immutable variable and assign it a copy of the expression.** In TypeScript, use `const`. Choose a name that states what the value means in the domain, not how it is computed.
4. **Replace the original expression with the variable.** If the same expression appears more than once in the scope, replace every occurrence.
5. **Test.**

Many editors automate steps 3 and 4. In Visual Studio Code, select the expression and choose "Extract to constant in enclosing scope" from the refactoring menu; the TypeScript language service will also offer to replace duplicate occurrences. Rename the generated variable immediately, because the tool cannot guess the meaning.

## Example

Here is a check from a delivery scheduling service. It decides whether a customer may book a delivery slot.

```typescript
type CustomerTier = "standard" | "premium";

interface Customer {
  id: string;
  tier: CustomerTier;
}

interface DeliverySlot {
  id: string;
  start: Date;
  capacity: number;
  bookedOrderIds: string[];
}

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  return (
    slot.start.getTime() - now.getTime() >= 2 * 60 * 60 * 1000 &&
    slot.capacity - slot.bookedOrderIds.length > 0 &&
    (customer.tier === "premium" ||
      (slot.start.getUTCHours() >= 8 && slot.start.getUTCHours() < 20))
  );
}
```

It is correct, and it takes a minute to understand. The reader has to work out that the first line is a notice period, that the second is remaining capacity, and that the third is "premium customers can book any hour; everyone else only during standard hours".

**Step 1: name the notice period.** The expression `2 * 60 * 60 * 1000` is a magic number, and the subtraction is a lead time. Both are pure, so extraction is safe. The constant is a policy of the business, so it moves to module scope; the lead time only matters in this function, so it stays local.

```typescript
const MINIMUM_NOTICE_MS = 2 * 60 * 60 * 1000;

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  const leadTimeMs = slot.start.getTime() - now.getTime();
  return (
    leadTimeMs >= MINIMUM_NOTICE_MS &&
    slot.capacity - slot.bookedOrderIds.length > 0 &&
    (customer.tier === "premium" ||
      (slot.start.getUTCHours() >= 8 && slot.start.getUTCHours() < 20))
  );
}
```

**Step 2: name each clause.** Each top-level operand of the `&&` becomes a boolean with a name that reads as a fact. All the operands here are cheap and pure, so evaluating them eagerly is harmless.

**Step 3: name the inner rule.** The hour check is used only when the customer is not premium. Extracting `withinStandardHours` evaluates it for premium customers too, which is fine here because it is two integer comparisons. Note that `slot.start.getUTCHours()` was computed twice; the extraction also removes that duplication.

**After:**

```typescript
const MINIMUM_NOTICE_MS = 2 * 60 * 60 * 1000;
const STANDARD_HOURS_START_UTC = 8;
const STANDARD_HOURS_END_UTC = 20;

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  const leadTimeMs = slot.start.getTime() - now.getTime();
  const hasEnoughNotice = leadTimeMs >= MINIMUM_NOTICE_MS;

  const remainingCapacity = slot.capacity - slot.bookedOrderIds.length;
  const hasCapacity = remainingCapacity > 0;

  const startHourUtc = slot.start.getUTCHours();
  const withinStandardHours =
    startHourUtc >= STANDARD_HOURS_START_UTC && startHourUtc < STANDARD_HOURS_END_UTC;
  const hourAllowed = customer.tier === "premium" || withinStandardHours;

  return hasEnoughNotice && hasCapacity && hourAllowed;
}
```

And the usage, which is unchanged:

```typescript
const slot: DeliverySlot = {
  id: "SLOT-0915",
  start: new Date("2026-05-04T21:00:00Z"),
  capacity: 12,
  bookedOrderIds: ["ORD-1", "ORD-2"],
};

const now = new Date("2026-05-04T09:00:00Z");
console.log(canBook({ id: "C-17", tier: "standard" }, slot, now)); // false: outside standard hours
console.log(canBook({ id: "C-42", tier: "premium" }, slot, now)); // true
```

The return line now states the business rule in words. If someone asks "why could this customer not book?", you can log the three booleans and answer in seconds.

**Where to stop.** `remainingCapacity` is a property of the slot, not of this booking check. Inventory reports and the admin dashboard probably need it too. That is Fowler's "wider meaning" signal: the next step is to turn it into a function or a getter on the slot with [Extract Function](../extract-function/) or [Replace Temp with Query](../replace-temp-with-query/), so every caller shares one definition.

**A guarded clause, done wrong and right.** Suppose the slot had an optional `zone?: { surchargeCents: number }` and the rule read `slot.zone !== undefined && slot.zone.surchargeCents === 0`. Extracting `const noSurcharge = slot.zone.surchargeCents === 0` above the `&&` breaks the guard: under `strict` the compiler rejects it because `slot.zone` may be undefined, and in plain JavaScript it would throw at run time. Keep the guard inside the extracted expression, for example `const noSurcharge = slot.zone?.surchargeCents === 0`. TypeScript's strict null checks catch most of these mistakes, which is one more reason to keep `strict` on.

## When to use

- **When you have to parse an expression to understand it.** If you find yourself mentally naming the parts, write the names down.
- **When a comment explains part of an expression.** Turn the comment into a variable name and delete the comment.
- **When a long condition combines several independent facts.** Name each fact as a boolean, then combine the names. See [Decompose Conditional](../decompose-conditional/) for the function-level version.
- **When the same subexpression appears more than once in a function.** One variable removes the duplication and the risk that the copies drift apart.
- **When you need to debug or log an intermediate value.** A named variable gives you somewhere to put the breakpoint.
- **As a first step toward extracting a function.** Naming the value locally lets you test the name before you commit to a wider abstraction.

## When to not use

- **When the expression is already clear.** `const isEmpty = items.length === 0;` followed by `if (isEmpty)` adds a line without adding meaning. Prefer the plain expression.
- **When the meaning matters beyond this function.** If other code needs the same concept, a local variable hides it. Use [Extract Function](../extract-function/) or [Replace Temp with Query](../replace-temp-with-query/) instead, so the name is shared.
- **When extraction would defeat a guard or short circuit.** Moving the right side of `&&`, `||`, `??`, or a ternary branch above the expression runs it unconditionally. If it can throw, is expensive, or has side effects, extract a function or keep it inline.
- **When the expression has side effects or depends on time.** Extracting `Date.now()` or `queue.shift()` changes how often and when it runs. Sometimes that is exactly what you want (one consistent timestamp), but decide deliberately.
- **When you cannot find a better name than the expression itself.** A variable named `tmp`, `result2`, or `value` is noise. See [Mysterious Name](../mysterious-name/).
- **When the function is long and the variable would be read far from where it is set.** Many locals in a long function make extraction of smaller functions harder later. Fix the [Long Function](../long-function/) first, or prefer queries.

## Inverse refactoring

[Inline Variable](../inline-variable/) is the inverse. It replaces a variable with the expression it holds, which is the right move when the name says nothing more than the expression, or when the variable is in the way of another refactoring. It is normal to extract a variable to understand a piece of code and then inline it again once a better structure appears.

## Related patterns

- [Inline Variable](../inline-variable/): the inverse; remove a variable that does not add meaning.
- [Extract Function](../extract-function/): the bigger sibling, for when the meaning is wider than one function or the logic deserves its own tests.
- [Replace Temp with Query](../replace-temp-with-query/): turns an extracted variable into a function so other code can use the same name.
- [Decompose Conditional](../decompose-conditional/): extracts functions for a condition and its branches; Extract Variable is the lighter local version.
- [Replace Magic Literal](../replace-magic-literal/): names a constant value rather than a computed expression.
- [Split Variable](../split-variable/): when one variable holds several meanings in turn, give each meaning its own variable.
- [Comments](../comments-code-smell/): a comment that explains an expression is often an explaining variable in disguise.
- [Mysterious Name](../mysterious-name/): the smell that a badly chosen variable name introduces.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 6 covers Extract Variable and its inverse, Inline Variable. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Extract Variable", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/extractVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original "Introduce Explaining Variable" entry.
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. The "Explaining Variables" and "Explaining Constants" tidyings.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Discusses local variables and naming them for their role.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 11, "The Power of Variable Names", and the discussion of simplifying complicated boolean expressions with well-named variables.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Chapter 2, "Meaningful Names".
- Visual Studio Code documentation, "Refactoring", including Extract to constant for TypeScript and JavaScript. <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, "Short-circuit evaluation", for the evaluation-order hazard when extracting operands of logical operators. <https://en.wikipedia.org/wiki/Short-circuit_evaluation>
