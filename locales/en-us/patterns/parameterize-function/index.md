---
title: Parameterize Function
slug: parameterize-function
category: refactorings
kind: refactoring
summary: Merge several functions that do the same thing with different literal values into one function that takes those values as parameters.
aliases:
  - Parameterize Method
tags:
  - refactoring
  - duplication
  - functions
  - api-design
related:
  - duplicated-code
  - remove-flag-argument
  - change-function-declaration
  - introduce-parameter-object
  - replace-parameter-with-query
  - dont-repeat-yourself
  - rule-of-three
  - replace-magic-literal
---

# Parameterize Function

## Summary

Parameterize Function spots two or more functions whose logic is the same except for some literal values, such as `tenPercentRaise` and `fivePercentRaise`, and replaces them with one function that takes the differing values as [parameters](https://en.wikipedia.org/wiki/Parameter_(computer_programming)). The duplication disappears, and the new function usually handles cases that nobody had written a copy for yet. Martin Fowler presents it in the "Refactoring APIs" chapter of the second edition of *Refactoring*; in the first edition it was Parameterize Method.

## Motivation

Copy, paste, and tweak a number is the fastest way to add a feature, and it leaves a trail. You get `freeTierUsage`, `standardTierUsage`, and `volumeTierUsage`, each fifteen lines long, differing in two constants. Each one is easy to read, but together they are [Duplicated Code](../duplicated-code/). A bug fix in one (say, an off-by-one at the boundary) has to be repeated in all three, and usually isn't.

Parameterizing turns the varying literals into inputs:

- **The logic exists once.** Fix the boundary bug once, test it once.
- **The variation becomes visible.** Callers say `usageInBand(calls, 10_000, 100_000)`, so the numbers that matter are at the call site rather than buried in three function bodies.
- **New cases are free.** When product adds an "enterprise" tier, no new function is needed.
- **The function becomes more general and more useful.** Fowler notes that this generality is what lets you apply the function elsewhere.

The key distinction is what the parameter carries. Parameterize Function is for data: numbers, strings, dates, thresholds. If the "parameter" you are tempted to add is a boolean or enum that selects between different blocks of logic, that is a flag, and it makes the function worse. That case is the job of [Remove Flag Argument](../remove-flag-argument/), which goes in the opposite direction and splits a function apart. The test is whether the body would branch on the new parameter. If the body uses it as a value in the same calculation, parameterize. If the body says `if (mode === ...)`, don't.

## Mechanics

Fowler's steps, with tests after each.

1. **Pick one of the similar functions.** Choose the one whose shape is most general, or simply the first one.
2. **Add parameters for the literals that vary**, using [Change Function Declaration](../change-function-declaration/). Give each parameter a name that says what it means (`bottom`, `top`, `ratePerCall`), not where it came from.
3. **Update every caller of that function** to pass the literal values it used to have built in.
4. **Test.**
5. **Change the body to use the new parameters** instead of the literals. Test after each one.
6. **For each other similar function, replace its body (or its callers) with a call to the parameterized function**, passing its literals. Test after each. If a case does not quite fit, adjust the parameterized function so it handles both, then continue.
7. **Inline the old functions** with [Inline Function](../inline-function/) once they are only thin wrappers, unless their names still carry useful domain meaning.

Step 6 often reveals that the "similar" functions handle edges differently: one uses `<`, another `<=`. Decide which behavior is right, which is a product decision as much as a code one, and make that decision on purpose.

## Example

**Before.** A usage-based API product bills in three tiers: the first 10,000 calls a month are free, calls 10,001 to 100,000 cost 0.2 cents each, and anything above that costs 0.1 cents. The billing code has a function per tier.

```typescript
interface MonthlyUsage {
  accountId: string;
  apiCalls: number;
}

function freeTierCalls(usage: MonthlyUsage): number {
  return Math.min(usage.apiCalls, 10_000);
}

function standardTierCalls(usage: MonthlyUsage): number {
  return usage.apiCalls > 10_000 ? Math.min(usage.apiCalls, 100_000) - 10_000 : 0;
}

function volumeTierCalls(usage: MonthlyUsage): number {
  return usage.apiCalls > 100_000 ? usage.apiCalls - 100_000 : 0;
}

export function usageChargeMillicents(usage: MonthlyUsage): number {
  return standardTierCalls(usage) * 200 + volumeTierCalls(usage) * 100;
}
```

The three functions compute the same thing, "how many calls fall between a bottom and a top", in three slightly different ways. The free tier has no explicit bottom, and the volume tier has no top at all.

**Steps 1 to 5.** Start with `standardTierCalls`, which has both a bottom and a top, so it is the most general. Add parameters and replace the literals.

```typescript
function callsInBand(usage: MonthlyUsage, bottom: number, top: number): number {
  return usage.apiCalls > bottom ? Math.min(usage.apiCalls, top) - bottom : 0;
}
```

**Step 6.** Replace the other two. The free tier is the band from 0 to 10,000. The volume tier is the band from 100,000 to infinity, and `Math.min(x, Infinity)` is `x`, so the same function works. Note the free tier: with `bottom = 0`, an account with zero calls gets `0` either way, so the behavior matches.

```typescript
const freeCalls = callsInBand(usage, 0, 10_000);
const volumeCalls = callsInBand(usage, 100_000, Number.POSITIVE_INFINITY);
```

**After.** With one band function, the tiers stop being code and become data. That makes the next step natural: describe the price list as a table.

```typescript
interface PriceBand {
  name: string;
  bottom: number;
  top: number;
  millicentsPerCall: number;
}

const API_PRICE_BANDS: readonly PriceBand[] = [
  { name: "free", bottom: 0, top: 10_000, millicentsPerCall: 0 },
  { name: "standard", bottom: 10_000, top: 100_000, millicentsPerCall: 200 },
  { name: "volume", bottom: 100_000, top: Number.POSITIVE_INFINITY, millicentsPerCall: 100 },
];

function callsInBand(calls: number, band: PriceBand): number {
  return calls > band.bottom ? Math.min(calls, band.top) - band.bottom : 0;
}

export function usageChargeMillicents(
  usage: MonthlyUsage,
  bands: readonly PriceBand[] = API_PRICE_BANDS,
): number {
  return bands.reduce((sum, band) => sum + callsInBand(usage.apiCalls, band) * band.millicentsPerCall, 0);
}

console.log(usageChargeMillicents({ accountId: "acct_9", apiCalls: 8_000 })); // 0
console.log(usageChargeMillicents({ accountId: "acct_9", apiCalls: 150_000 })); // 23000000
```

Two further moves happened in that last step. The three band parameters became a `PriceBand` record, which is [Introduce Parameter Object](../introduce-parameter-object/), because they always travel together. And `callsInBand` now takes the call count instead of the whole usage record, since it never needed anything else. When sales negotiates a custom price list for a large customer, you pass a different array; there is no new code to write.

### A smaller case

The textbook form is even simpler. Two functions:

```typescript
function applyStandardLateFee(invoiceCents: number): number {
  return Math.round(invoiceCents * 1.015);
}
function applyEnterpriseLateFee(invoiceCents: number): number {
  return Math.round(invoiceCents * 1.01);
}
```

become one:

```typescript
function applyLateFee(invoiceCents: number, monthlyRate: number): number {
  return Math.round(invoiceCents * (1 + monthlyRate));
}

applyLateFee(12_000, 0.015); // 12180
```

If `0.015` now appears at many call sites, give it a name with [Replace Magic Literal](../replace-magic-literal/), or move the rate onto the contract so callers ask for it.

## When to use

- **When two or more functions have the same logic and differ only in literal values.** This is the core case, and the more copies there are, the stronger it is.
- **When you are about to write the third copy.** The [Rule of Three](../rule-of-three/) is a good trigger: tolerate two similar functions, parameterize before the third.
- **When the varying values are business data that will keep changing.** Price bands, thresholds, retry limits, and percentages belong in parameters or configuration, not in function names.
- **When a bug fix had to be applied to several near-identical functions.** That is proof that the copies are the same logic.
- **When you want to move the variation into data.** Parameterizing is usually the step before turning a family of functions into a table, as in the example.

## When to not use

- **When the parameter would select behavior rather than supply a value.** A `boolean` or mode string that the body branches on is a [Flag Argument](../flag-argument/). Keep separate functions, or use [Remove Flag Argument](../remove-flag-argument/).
- **When the similarity is a coincidence.** Two functions that happen to share a formula today but represent different business rules (a late fee and a sales tax) will diverge. Merging them couples rules that should change independently. This is the main misreading of [Don't Repeat Yourself](../dont-repeat-yourself/), which is about knowledge, not text.
- **When the named versions are clearer at the call site.** `startOfQuarter(date)` may read better than `startOfPeriod(date, 3)`. You can parameterize the implementation and keep the named functions as thin, well-named wrappers.
- **When the parameter list grows long.** If unifying the functions needs five new parameters, the functions differ in more than literals. You are building a configurable monster. See [Long Parameter List](../long-parameter-list/).
- **When every caller would compute the same argument.** If the parameter can be derived from something the function already has, use [Replace Parameter with Query](../replace-parameter-with-query/) instead and keep the signature small.

## Inverse refactoring

Fowler's second edition does not list a strict inverse. The closest move is [Remove Flag Argument](../remove-flag-argument/), which splits one function into several explicit ones. In the first edition its predecessor, Replace Parameter with Explicit Methods, played that counterpart role to Parameterize Method. Use it when a parameter turned out to select different logic rather than feed the same logic, or when callers only ever pass two or three fixed values that deserve names.

## Related patterns

- [Duplicated Code](../duplicated-code/): the smell this refactoring removes.
- [Remove Flag Argument](../remove-flag-argument/): the opposite direction, for parameters that pick behavior instead of supplying data.
- [Change Function Declaration](../change-function-declaration/): the mechanical step used to add the new parameters.
- [Introduce Parameter Object](../introduce-parameter-object/): the natural follow-up when the new parameters travel together.
- [Replace Parameter with Query](../replace-parameter-with-query/): removes a parameter the function could compute itself.
- [Replace Magic Literal](../replace-magic-literal/): names the literal values callers now pass.
- [Don't Repeat Yourself](../dont-repeat-yourself/): the principle, with its warning about merging coincidental duplication.
- [Rule of Three](../rule-of-three/): a heuristic for when to parameterize.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 11, "Refactoring APIs", presents Parameterize Function, including a tiered-charging example. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Parameterize Function", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/parameterizeFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition, Addison-Wesley, 1999. The Parameterize Method and Replace Parameter with Explicit Methods entries.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Shows how removing duplication between similar methods leads toward patterns such as Template Method.
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. The original statement of Don't Repeat Yourself as a principle about knowledge.
- Sandi Metz, "The Wrong Abstraction", sandimetz.com, 2016. A widely cited warning about merging code that only looks alike. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Wikipedia, "Duplicate code". <https://en.wikipedia.org/wiki/Duplicate_code>
