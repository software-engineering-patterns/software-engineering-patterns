---
title: Magic Number
slug: magic-number
category: code-smells
kind: code-smell
summary: An unexplained numeric literal in the code whose meaning, origin, and relationship to other values the reader has to guess.
aliases:
  - Magic Literal
  - Unnamed Numerical Constant
tags:
  - readability
  - maintainability
  - refactoring
  - code-quality
related:
  - replace-magic-literal
  - hard-coding
  - primitive-obsession
  - mysterious-name
  - duplicated-code
  - shotgun-surgery
  - value-object
  - extract-variable
---

# Magic Number

## Summary

A [magic number](https://en.wikipedia.org/wiki/Magic_number_(programming)) is a numeric literal that appears in code without a name or explanation: `if (attempts > 3)`, `price * 0.0825`, `setTimeout(poll, 86400000)`. The computer does not care, but every human reader has to work out what the number means, where it came from, and whether the same number elsewhere is the same concept. Replace it with a well-named [constant](https://en.wikipedia.org/wiki/Constant_(computer_programming)), or with a richer type, so the code says what it means and the value lives in exactly one place. The same reasoning applies to "magic strings" such as status codes and role names; Fowler's refactoring for the cure is called Replace Magic Literal for that reason.

## Symptoms

- Literals other than 0, 1, and obvious identity values appear inside conditions and arithmetic: `0.2`, `7`, `1440`, `4096`.
- The same literal shows up in several files, and you cannot tell whether each occurrence means the same thing. Is this `30` the trial length in days, the session timeout in minutes, or the page size?
- A comment next to the number explains it: `// 15 minutes`. The comment is a name trying to get out.
- Two literals are secretly related (`60 * 60 * 24` in one place, `86400` in another) and only one gets updated.
- A code review asks "where does this number come from?" and nobody knows.
- Linters flag it: ESLint's `no-magic-numbers` rule (and its typescript-eslint extension) reports numeric literals outside an allowed list.

## Why it hurts

**It hides intent.** `if (score < 580)` is meaningless to anyone who does not already know the domain. `if (score < SUBPRIME_CREDIT_SCORE_CUTOFF)` explains itself, and gives the reader a word to search for and ask the business about.

**It invites inconsistent change.** When a tax rate, a retry limit, or a timeout changes, someone searches for the literal and edits the occurrences they find. They also edit occurrences that happen to share the value but mean something else, and they miss occurrences written differently (`0.25` versus `25 / 100`). That is [Shotgun Surgery](../shotgun-surgery/) with a search box, and it produces bugs that pass every test written before the change.

**It hides units.** A bare `5000` passed to a timeout could be milliseconds or seconds. Unit confusion is one of the most expensive classes of bugs in software, and a magic number gives the reader nothing to check against.

**It conflates coincidence with meaning.** Two separate rules that both use `30` look related when they are not, and two rules that should always agree look unrelated when one of them is written `29` by mistake.

**It blocks testing and tuning.** A threshold buried in an expression cannot be referred to by a test, and it cannot be adjusted without reading the whole function to find it.

## Causes

- **Writing code while the meaning is in your head.** You know that 0.0825 is the local sales tax rate when you type it. The next reader does not.
- **Copying formulas from specifications or spreadsheets** without carrying over the names of the terms.
- **Small, quick fixes.** "Bump the limit from 3 to 5" is easiest as a one-character edit.
- **No home for constants.** If the codebase has no obvious module for domain policies, people put the literal where they need it.
- **Bad names discourage naming.** Teams that have seen `const FIVE = 5` conclude that constants add nothing. The problem there was the name, not the practice.
- **Treating configuration as code.** Values that should be configurable per environment are typed inline, which drifts into the [Hard-Coding](../hard-coding/) anti-pattern.

## Example

A subscription billing module decides when to retry failed card charges, when to suspend an account, and how much tax to add.

```typescript
interface Subscription {
  id: string;
  planPriceCents: number;
  failedCharges: number;
  lastFailureAt: Date | null;
  region: "CA" | "NY" | "TX";
}

export function nextRetryAt(sub: Subscription, now: Date): Date | null {
  if (sub.failedCharges >= 4) return null;
  const delay = 2 ** sub.failedCharges * 3600000;
  return new Date(now.getTime() + Math.min(delay, 86400000));
}

export function shouldSuspend(sub: Subscription, now: Date): boolean {
  if (sub.lastFailureAt === null) return false;
  return sub.failedCharges >= 4 && now.getTime() - sub.lastFailureAt.getTime() > 604800000;
}

export function invoiceTotalCents(sub: Subscription): number {
  const rate = sub.region === "CA" ? 0.0725 : sub.region === "NY" ? 0.04 : 0.0625;
  return Math.round(sub.planPriceCents * (1 + rate));
}
```

Questions a reviewer has to answer before trusting this: Is `4` in `nextRetryAt` the same rule as `4` in `shouldSuspend`? (It is: "stop retrying and suspend after four failures", but the code does not say so.) What units are `3600000` and `604800000`? (One hour and seven days, in milliseconds.) What happens when product wants a ten-day grace period: does anyone remember that `604800000` is the number to change? And are those tax rates state rates, combined rates, or something the finance team will need to update every January?

Here is the same logic with names, units, and one home for each policy:

```typescript
const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export const dunningPolicy = {
  maxFailedCharges: 4,
  firstRetryDelayMs: 1 * MS_PER_HOUR,
  maxRetryDelayMs: 1 * MS_PER_DAY,
  gracePeriodMs: 7 * MS_PER_DAY,
} as const;

// Base state sales tax rates; finance reviews these each January.
export const STATE_SALES_TAX_RATE = {
  CA: 0.0725,
  NY: 0.04,
  TX: 0.0625,
} as const satisfies Record<Subscription["region"], number>;

interface Subscription {
  id: string;
  planPriceCents: number;
  failedCharges: number;
  lastFailureAt: Date | null;
  region: "CA" | "NY" | "TX";
}

const retriesExhausted = (sub: Subscription): boolean =>
  sub.failedCharges >= dunningPolicy.maxFailedCharges;

export function nextRetryAt(sub: Subscription, now: Date): Date | null {
  if (retriesExhausted(sub)) return null;
  const backoffMs = dunningPolicy.firstRetryDelayMs * 2 ** sub.failedCharges;
  return new Date(now.getTime() + Math.min(backoffMs, dunningPolicy.maxRetryDelayMs));
}

export function shouldSuspend(sub: Subscription, now: Date): boolean {
  if (sub.lastFailureAt === null || !retriesExhausted(sub)) return false;
  return now.getTime() - sub.lastFailureAt.getTime() > dunningPolicy.gracePeriodMs;
}

export function invoiceTotalCents(sub: Subscription): number {
  return Math.round(sub.planPriceCents * (1 + STATE_SALES_TAX_RATE[sub.region]));
}

// Usage
const sub: Subscription = {
  id: "sub_42", planPriceCents: 1999, failedCharges: 2,
  lastFailureAt: new Date("2026-03-01T09:00:00Z"), region: "NY",
};
console.log(nextRetryAt(sub, new Date("2026-03-01T10:00:00Z"))); // four hours later
console.log(invoiceTotalCents(sub)); // 2079
```

Three things improved beyond readability. The shared rule "four failures" now has one name, so the retry logic and the suspension logic cannot drift apart. Durations are built from named units, so `7 * MS_PER_DAY` is checkable at a glance. And the tax table uses `satisfies` with the region type, so adding a region without a rate fails to compile instead of silently falling through to Texas, as the nested ternary did.

A word on where named values should live. Resist the single `constants.ts` file that collects every number in the application. It turns into a junk drawer where `MAX_RETRIES`, `PAGE_SIZE`, and `VAT_RATE` sit side by side with no owner, and it couples unrelated modules through one import. Put each constant next to the policy it belongs to (the dunning module owns `dunningPolicy`, the tax module owns the rate table), and export it only if other modules genuinely need it. When a value has an owner outside engineering, such as finance for tax rates, say so in a short comment and consider whether it belongs in data that the owner can update.

Notice what was not named. The `2` in `2 ** sub.failedCharges` is the base of exponential backoff, and the `1` in `1 + rate` is arithmetic identity. Naming them `TWO` and `ONE` would add noise, not meaning. A good constant name describes the role of the value, never its digits.

## Refactorings that help

- [Replace Magic Literal](../replace-magic-literal/): the direct cure. Introduce a named constant, then replace each occurrence that means the same thing, checking each one rather than doing a blind search and replace.
- [Extract Variable](../extract-variable/): when a literal is part of an expression, naming the intermediate result often names the literal too.
- [Replace Primitive with Object](../replace-primitive-with-object/): when the number carries units or rules (money, durations, percentages), a [Value Object](../value-object/) such as `Duration` or `Money` removes a whole class of unit errors. See [Primitive Obsession](../primitive-obsession/).
- [Introduce Parameter Object](../introduce-parameter-object/): when several related thresholds travel together, group them, as `dunningPolicy` does above.
- Move the value into configuration when it must differ per environment or customer, or be changed by operators without a deploy.

## When to use

Leaving a literal inline is a reasonable choice when:

- **The value is self-evident in context**: 0 and 1 as starting values or increments, 2 for halving or doubling, 100 in a percentage conversion, 24 in `hours / 24` when the variable is already named.
- **The literal is the definition itself**, such as inside the constant declaration, a lookup table, or a test fixture where the concrete value is the point (`expect(total).toBe(2079)`).
- **The number comes from a mathematical formula** that readers will recognize in its standard form, and naming each coefficient would obscure it.
- **The value appears once, in a function whose name already explains it**, such as `isLeapYear` with `% 4`, `% 100`, and `% 400`.
- **Protocol or format constants used once next to a reference**, such as a byte offset in a parser with a comment citing the specification section.

## When to not use

Name the value when:

- It encodes a business rule: a price, fee, tax rate, limit, threshold, retry count, or grace period.
- It has units, especially time, money, or data sizes.
- It appears more than once, or is related to another literal elsewhere.
- Someone will plausibly ask to change it.
- Its meaning is not obvious to a new team member reading only this line.
- It controls security or safety behavior, such as lockout attempts, token lifetimes, or rate limits.

## Related patterns

- [Replace Magic Literal](../replace-magic-literal/): the refactoring that cures this smell.
- [Hard-Coding](../hard-coding/): the broader anti-pattern of embedding values that belong in configuration or data. A named constant cures a magic number but can still be hard-coded; the two problems are different and sometimes need different fixes.
- [Mysterious Name](../mysterious-name/): a magic number is the extreme case, a value with no name at all.
- [Primitive Obsession](../primitive-obsession/): bare numbers for money and durations are both smells at once.
- [Duplicated Code](../duplicated-code/) and [Shotgun Surgery](../shotgun-surgery/): what repeated magic numbers turn into when the value changes.
- [Value Object](../value-object/): a type that carries a quantity together with its unit and rules.

## References and further reading

- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Discusses avoiding magic numbers in its treatment of fundamental data types.
- Brian W. Kernighan and Rob Pike, *The Practice of Programming*, Addison-Wesley, 1999. Discusses magic numbers in its chapter on style.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Describes Replace Magic Literal. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Recommends replacing magic numbers with named constants.
- ESLint documentation, "no-magic-numbers" rule. <https://eslint.org/docs/latest/rules/no-magic-numbers>
- typescript-eslint documentation, "no-magic-numbers" rule. <https://typescript-eslint.io/rules/no-magic-numbers/>
- Wikipedia, "Magic number (programming)". <https://en.wikipedia.org/wiki/Magic_number_(programming)>
