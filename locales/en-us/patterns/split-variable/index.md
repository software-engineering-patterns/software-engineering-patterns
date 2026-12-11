---
title: Split Variable
slug: split-variable
category: refactorings
kind: refactoring
summary: Give each purpose its own variable when one variable is assigned several times for different reasons, so that each variable is assigned once and named for what it holds.
aliases:
  - Split Temporary Variable
  - Remove Assignments to Parameters
tags:
  - refactoring
  - variables
  - naming
  - immutability
related:
  - rename-variable
  - extract-variable
  - replace-temp-with-query
  - mutable-data
  - extract-function
  - split-loop
  - immutable-object
  - mysterious-name
---

# Split Variable

## Summary

Split Variable takes a local variable (or a parameter) that is assigned more than once for different purposes and replaces it with several variables, one per purpose, each assigned once and named for what it holds. The result is usually a set of `const` declarations where there used to be a single `let`. Martin Fowler's first edition of *Refactoring* called this Split Temporary Variable and had a separate entry, Remove Assignments to Parameters, for the parameter case. The second edition merges both under Split Variable.

## Motivation

A variable should have one meaning. When the same name holds a distance on line 10, a price on line 20, and a delivery estimate on line 30, every reader has to track which meaning is current at the line they are looking at. The name cannot fit all three meanings, so it ends up generic: `temp`, `value`, `result`, `amount`. Generic names are a symptom of [Mysterious Name](../mysterious-name/), and reused variables are one of their main causes.

Reuse also creates bugs. If you insert a line between two assignments, you have to know which meaning the variable has at that point. If someone moves the second assignment, everything below changes meaning silently. In TypeScript, the type system catches reuse when the meanings have different types, but many reused variables hold numbers or strings throughout, so the compiler is no help. A shipping fee in cents and an estimate in hours are both `number`.

Steve McConnell's advice in *Code Complete* is to use each variable for one purpose only, and Split Variable is how you get there when the code already exists. The goal state has a precise name in compiler theory: [static single-assignment form](https://en.wikipedia.org/wiki/Static_single-assignment_form), in which every variable is assigned exactly once. Compilers convert code to that form because it makes data flow explicit. Human readers benefit for the same reason.

Two kinds of repeated assignment are not targets of this refactoring:

- **Loop variables**, such as the index in `for (let i = 0; i < n; i++)`, change on each iteration but keep one meaning.
- **Collecting variables** (accumulators), such as a running total `sum += line.amountCents` or a string being built, also keep one meaning. Fowler distinguishes them explicitly: they accumulate one value, so they stay. If you dislike them, [Replace Loop with Pipeline](../replace-loop-with-pipeline/) is the tool, not Split Variable.

Parameters deserve their own mention. Reassigning a parameter (`code = code.trim().toUpperCase()`) means that the name refers to the caller's value at the top of the function and to something else below. Readers who skim the signature and then jump to the bottom will assume the original. ESLint's `no-param-reassign` rule exists to forbid this. In JavaScript, reassigning a parameter never affects the caller's variable, so there is no hidden output to worry about, only lost clarity.

Split Variable is also a frequent enabler. A variable assigned in two places for two purposes blocks [Extract Function](../extract-function/), because the fragment looks like it has an output that the caller needs. Splitting it often reveals that each fragment has one clean output. And once each variable is assigned once, [Replace Temp with Query](../replace-temp-with-query/) can turn it into a function.

## Mechanics

1. **Find a variable assigned more than once that is not a loop variable or an accumulator.**
2. **Change the name at the declaration and the first assignment.** Pick a name that describes the first purpose. If the declaration and first assignment are separate, combine them.
3. **Declare the new variable with `const` if possible.** If the compiler accepts `const`, you know the first purpose has only one assignment.
4. **Update all references between the first and second assignment to use the new name.** Stop at the second assignment.
5. **Run the tests.**
6. **Repeat for the next assignment.** Turn the second assignment into a declaration with its own descriptive name, and update the references that follow it. Continue until every purpose has its own variable.

For parameters, the first "assignment" is the call, so step 2 introduces a new local at the point of reassignment (`const normalizedCode = code.trim().toUpperCase()`) and updates every later reference.

Your editor's rename command helps, but be careful: a rename tool changes every occurrence of the symbol, which is exactly what you do not want here. Rename by hand, or introduce the new declaration first and let the compiler point out the references.

## Example

A delivery service quotes a price and an estimated delivery time for a parcel. The function grew over several releases:

```typescript
interface QuoteRequest {
  weightKg: number;
  distanceKm: number;
  express: boolean;
  promoCode?: string;
}

interface Quote {
  priceCents: number;
  estimatedHours: number;
  appliedPromo?: string;
}

const PROMOS: Record<string, number> = { SPRING10: 0.1, LOYAL5: 0.05 };

export function quoteDelivery(request: QuoteRequest, promoCode = request.promoCode): Quote {
  let value = Math.ceil(request.weightKg) * 150;
  value = value + Math.round(request.distanceKm * 12);
  if (request.express) value = Math.round(value * 1.5);

  if (promoCode) promoCode = promoCode.trim().toUpperCase();
  const discount = promoCode ? PROMOS[promoCode] ?? 0 : 0;
  const priceCents = Math.round(value * (1 - discount));

  value = request.distanceKm / (request.express ? 60 : 35);
  value = Math.ceil(value + (request.express ? 2 : 12));

  return {
    priceCents,
    estimatedHours: value,
    appliedPromo: discount > 0 ? promoCode : undefined,
  };
}
```

`value` is assigned five times with two different meanings: the undiscounted price and the delivery time. Within the price, the first three assignments are not one accumulator in the loop sense; they are three distinct quantities (weight charge, base charge, service-level charge). `promoCode` is a parameter reassigned to a normalized form.

**Step 1: split the price computation.** Rename the first assignment and make it `const`, then give each later assignment its own name.

```typescript
const weightChargeCents = Math.ceil(request.weightKg) * 150;
const baseChargeCents = weightChargeCents + Math.round(request.distanceKm * 12);
const serviceChargeCents = request.express ? Math.round(baseChargeCents * 1.5) : baseChargeCents;
```

The `if` that reassigned the variable became a conditional expression, which is what lets the third name be `const`.

**Step 2: split the delivery estimate.** The fourth assignment starts a new meaning entirely, so it gets a new declaration.

**Step 3: stop reassigning the parameter.** Introduce `normalizedPromo` and use it everywhere below.

```typescript
export function quoteDelivery(request: QuoteRequest, promoCode = request.promoCode): Quote {
  const weightChargeCents = Math.ceil(request.weightKg) * 150;
  const baseChargeCents = weightChargeCents + Math.round(request.distanceKm * 12);
  const serviceChargeCents = request.express ? Math.round(baseChargeCents * 1.5) : baseChargeCents;

  const normalizedPromo = promoCode?.trim().toUpperCase();
  const discount = normalizedPromo ? PROMOS[normalizedPromo] ?? 0 : 0;
  const priceCents = Math.round(serviceChargeCents * (1 - discount));

  const travelHours = request.distanceKm / (request.express ? 60 : 35);
  const handlingHours = request.express ? 2 : 12;
  const estimatedHours = Math.ceil(travelHours + handlingHours);

  return {
    priceCents,
    estimatedHours,
    appliedPromo: discount > 0 ? normalizedPromo : undefined,
  };
}

// Usage
const quote = quoteDelivery({ weightKg: 3.2, distanceKm: 140, express: true, promoCode: " spring10 " });
console.log(quote); // { priceCents: 3078, estimatedHours: 5, appliedPromo: "SPRING10" }
```

Every variable is now `const`, and each name says what it holds. Splitting exposed something the old version hid: `handlingHours` was an unnamed magic number buried inside an expression, and it now has a name that a product manager would recognize. The function also falls apart naturally into two independent halves, price and time, that share only the request. That is the setup for [Extract Function](../extract-function/): `quotePrice(request, promoCode)` and `estimateHours(request)` each come out with no shared state, and each can be tested on its own. Without the split, extracting either half would have meant passing `value` in and out.

The `noUncheckedIndexedAccess` compiler option would also flag `PROMOS[normalizedPromo]` as possibly `undefined`, which the `?? 0` already handles.

## When to use

- **When a variable is assigned more than once and the assignments mean different things.** The give-away is a generic name like `temp`, `value`, `result`, or `data`.
- **When you cannot find a good name for a variable.** It may be because it holds two things. Split it, and each half will have an obvious name.
- **When a function reassigns one of its parameters.** Introduce a new local for the transformed value so the parameter name always means what the caller passed.
- **When a `let` could be a `const` if it were not reused.** ESLint's `prefer-const` rule reports variables that are never reassigned; splitting turns many more variables into that category.
- **Before Extract Function or Replace Temp with Query.** Both work best with single-assignment variables.
- **After Split Loop.** Splitting a loop often reveals a temporary that served two jobs inside the original body.

## When to not use

- **When the variable is a loop counter or an accumulator.** `total += price` and `i++` keep one meaning. Splitting them makes no sense; replace the loop with a pipeline if the mutation bothers you.
- **When the repeated assignments refine one value.** Parsing input in stages (`let input = raw.trim(); input = input.toLowerCase();`) arguably holds one value throughout. Splitting is still often clearer, but if the stages are trivial and the variable has one good name, a chain of expressions or a single well-named `const` may be better than three intermediate names.
- **When performance genuinely depends on reusing a buffer.** Numeric code that reuses a preallocated typed array or scratch object across iterations to avoid allocation is doing so on purpose. Keep the reuse, name the buffer for its role, and leave a comment.
- **When the variable is state in a state machine.** A `status` that moves from `"pending"` to `"shipped"` to `"delivered"` has one meaning (the current status) with changing values. That is not reuse.
- **When the variable is a field rather than a local.** Splitting a field changes the shape of an object and its callers. That is a bigger change; see [Rename Field](../rename-field/) and related data refactorings, and treat it as its own decision.

## Related patterns

- [Rename Variable](../rename-variable/): after a split, each new variable may need a better name than your first guess.
- [Extract Variable](../extract-variable/): names an expression with a new variable; Split Variable gives a reused variable separate names.
- [Replace Temp with Query](../replace-temp-with-query/): once a variable is assigned exactly once, it can become a function.
- [Mutable Data](../mutable-data/): reused locals are the smallest form of the mutability this smell warns about.
- [Extract Function](../extract-function/): split variables remove the false outputs that block extraction.
- [Split Loop](../split-loop/): the loop-level counterpart, giving each job its own loop instead of each meaning its own variable.
- [Immutable Object](../immutable-object/): the same single-assignment idea applied to object state.
- [Mysterious Name](../mysterious-name/): generic names often signal a variable that holds more than one thing.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 9, "Organizing Data", covers Split Variable and notes its former names. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Split Variable", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/splitVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. Contains Split Temporary Variable and Remove Assignments to Parameters.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 10, "General Issues in Using Variables", recommends using each variable for one purpose only.
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. The "Explaining Variables" tidying gives intermediate values their own names.
- ESLint documentation, "no-param-reassign" rule. <https://eslint.org/docs/latest/rules/no-param-reassign>
- ESLint documentation, "prefer-const" rule. <https://eslint.org/docs/latest/rules/prefer-const>
- Wikipedia, "Static single-assignment form". <https://en.wikipedia.org/wiki/Static_single-assignment_form>
