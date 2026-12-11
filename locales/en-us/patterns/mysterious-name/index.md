---
title: Mysterious Name
slug: mysterious-name
category: code-smells
kind: code-smell
summary: A function, variable, field, type, or module whose name does not tell you what it does or holds, so every reader has to reverse-engineer its meaning from the code.
aliases:
  - Uncommunicative Name
  - Poor Naming
tags:
  - readability
  - naming
  - refactoring
  - maintainability
related:
  - rename-variable
  - rename-field
  - change-function-declaration
  - ubiquitous-language
  - intention-revealing-interface
  - magic-number
  - comments-code-smell
  - flag-argument
---

# Mysterious Name

## Summary

A Mysterious Name is an identifier that hides its meaning: `calc`, `data2`, `tmp`, `handle`, `mgr`, `f`. You can read the code that uses it and still not know what it represents, so you open the definition, then the definition's callers, and rebuild the meaning in your head every time. Martin Fowler puts it first in the list of [code smells](https://en.wikipedia.org/wiki/Code_smell) in the second edition of *Refactoring*, because clear names are the cheapest and most effective thing you can do for readability. William Wake's *Refactoring Workbook* calls the same smell "Uncommunicative Name".

## Symptoms

- Single letters or abbreviations outside tiny scopes: `d`, `r`, `qty2`, `custAcctMgr`.
- Generic words that fit anything: `data`, `info`, `item`, `value`, `result`, `process`, `handle`, `manager`, `util`, `helper`.
- Numbered siblings: `calculate` and `calculate2`, `order` and `orderNew`, `tmp` and `tmp1`.
- Names that describe the mechanism rather than the purpose: `loopThroughList`, `stringMap`, `doHttpCall`.
- Names that lie. `getUser` that creates a user when none exists, `isValid` that also saves, `total` that excludes tax while every other "total" in the codebase includes it.
- Comments next to declarations that translate the name: `let t = 0; // total in cents`.
- Boolean parameters whose meaning is invisible at the call site: `calc(lines, true, 0.0825)`.
- Reviewers repeatedly asking "what is this?" in code review, or new team members asking the same question about the same identifier.

## Why it hurts

Code is read far more often than it is written. Each time someone reads a mysterious name, they pay a small tax: hold the identifier in working memory, go find out what it means, come back, and try not to forget it. Felienne Hermans's *The Programmer's Brain* describes why this is expensive: working memory is small, and every unexplained symbol occupies a slot that could have held the actual problem.

The tax compounds in four ways.

- **Misreading becomes bugs.** If `amount` is in dollars in one module and cents in another, someone eventually adds them. A name like `amountCents` makes that mistake visible on the line where it happens.
- **Search stops working.** You cannot grep for every place the code handles sales tax if the tax rate is called `r` in one file and `pct` in another.
- **Design problems hide.** A function you cannot name usually does more than one thing, or does something you do not fully understand yet. A vague name such as `processOrder` lets a function grow without anyone noticing that it now validates, prices, reserves stock, and sends email. A precise name would have made that drift obvious.
- **Knowledge stays in heads.** The author knows what `f` means. When they leave, that knowledge leaves with them, and the next person has to rediscover it from behavior, often by running the code under a debugger.

Fowler's point in *Refactoring* is that renaming is not cosmetic. When you struggle to find a good name, the struggle is information: it tells you the design is muddled.

## Causes

- **Naming is hard, and the first draft is written under pressure.** Phil Karlton's famous quip lists naming as one of the two hard things in computer science, and Fowler's bliki entry "TwoHardThings" collects the variants. The first name is often a placeholder that was never revisited.
- **Understanding arrives after the code.** You name a function before you know exactly what it will become. Once it works, the name no longer matches.
- **Fear of renaming.** In codebases without tests or good tooling, renaming feels risky, so people leave bad names alone. Exported names in public APIs feel even riskier.
- **Habits from other environments.** Short names made sense when identifiers had length limits or when screens were 80 columns wide. They carried over into languages and editors where those limits are gone.
- **Missing domain vocabulary.** If the team has no shared words for the business concepts, developers invent their own, and each invents differently. This is what [Ubiquitous Language](../ubiquitous-language/) addresses.
- **Copying names from a lower layer.** A database column called `STS_CD` becomes a field called `stsCd` and spreads upward through the code.

## Example

This function lives in the checkout service of an online store. It works, it has tests, and nobody wants to touch it.

```typescript
interface Itm {
  s: string;
  q: number;
  p: number;
  t: number;
}

export function calc(d: Itm[], f: boolean, r: number): number {
  let tmp = 0;
  for (const x of d) {
    let v = x.q * x.p;
    if (x.t === 2) v = v * 0.9;
    tmp += v;
  }
  if (f) tmp = tmp + tmp * r;
  return Math.round(tmp);
}

// Somewhere in the checkout handler:
const res = calc(cart.lines, !customer.taxExempt, region.rate);
```

To understand `calc` you have to answer a list of questions. What is `t === 2`? (A pricing tier; 2 means "member".) Is `p` in dollars or cents? (Cents.) What is `0.9`? (A 10 percent member discount.) What does `f` do? (It decides whether to add sales tax.) What is `r`? (The sales tax rate for the shipping region.) None of that is written down anywhere except in the heads of the people who wrote it.

Here is the same logic after a series of renames, one [Extract Function](../extract-function/), and replacing the magic numbers with named values. The behavior is identical.

```typescript
type Cents = number;
type PricingTier = "standard" | "member";

interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: Cents;
  pricingTier: PricingTier;
}

const MEMBER_DISCOUNT_RATE = 0.1;

function lineSubtotalCents(line: CartLine): Cents {
  const gross = line.quantity * line.unitPriceCents;
  return line.pricingTier === "member" ? gross * (1 - MEMBER_DISCOUNT_RATE) : gross;
}

export function cartTotalCents(lines: readonly CartLine[], salesTaxRate: number): Cents {
  const subtotal = lines.reduce((sum, line) => sum + lineSubtotalCents(line), 0);
  return Math.round(subtotal * (1 + salesTaxRate));
}

// The checkout handler now reads like a sentence.
const salesTaxRate = customer.taxExempt ? 0 : region.salesTaxRate;
const totalCents = cartTotalCents(cart.lines, salesTaxRate);
```

Three things changed beyond the letters. The boolean `f` disappeared: a zero tax rate already means "no tax", so the caller expresses tax exemption where the decision belongs (see [Flag Argument](../flag-argument/)). The numeric tier code became a union of string literals, so `2` can no longer be confused with some other tier. And the unit appears in the names (`Cents`, `unitPriceCents`), which makes a dollars-plus-cents bug look wrong on sight.

If `calc` is exported from a shared package and other teams call it, you cannot rename it in one commit. Use the migration form of [Change Function Declaration](../change-function-declaration/): add the new function, make the old one delegate to it, mark the old one deprecated, and remove it once callers have moved.

```typescript
/** @deprecated Use cartTotalCents. Remove after the mobile app release that stops calling it. */
export function calc(d: CartLine[], f: boolean, r: number): Cents {
  return cartTotalCents(d, f ? r : 0);
}
```

## Refactorings that help

- [Rename Variable](../rename-variable/): the everyday fix for locals and parameters. With a typed language and an IDE rename command, it is close to risk-free.
- [Change Function Declaration](../change-function-declaration/): renames functions and methods, and reshapes their parameters when the name change reveals that the inputs were wrong too. Use its migration mechanics for published APIs.
- [Rename Field](../rename-field/): renames fields in records and classes. Harder than a local rename when the field is persisted or serialized, because the old name lives on in databases and JSON payloads.
- [Extract Function](../extract-function/): when a block of code needs a comment to explain it, extract it and let the function name carry the explanation.
- [Extract Variable](../extract-variable/): gives a name to a sub-expression such as `x.q * x.p`.
- [Replace Magic Literal](../replace-magic-literal/): turns `0.9` and `2` into named constants (see [Magic Number](../magic-number/)).
- [Replace Primitive with Object](../replace-primitive-with-object/): when a name keeps needing a unit suffix, a small type can carry the meaning instead.

A practical approach is "naming as a process", a phrase Arlo Belshee used for a series of articles on the subject: you do not need the perfect name in one step. Move from a nonsense name to an honest one ("`doesTaxAndDiscountAndRounding`"), then split the function until each piece has a name that is both honest and short.

## When to use

Tolerating a short or terse name is reasonable in these situations:

- Very small scopes, where the definition and every use fit on one screen: `i` in a three-line loop, `a` and `b` in a comparator, `x` and `y` for coordinates.
- Strong conventions in the domain or language, where the short name is the clear one: `id`, `url`, `db`, `ctx` for a request context, `T` for a generic type parameter, `err` in a `catch` block.
- Mathematical or scientific code that mirrors a published formula, where `mu`, `sigma`, and `n` match the paper the reader is checking against. Cite the formula in a comment.
- Throwaway spikes and exploratory notebooks that will be deleted, as long as they really are deleted.
- Generated code, where you fix the generator, not its output.

## When to not use

Rename, and do not defer it, in these situations:

- The identifier is exported, appears in a public API, or crosses a module boundary. Its readers do not have the surrounding context.
- The name contains a unit or meaning that is wrong or missing, and the value is money, time, or a quantity that could be confused (cents versus dollars, seconds versus milliseconds, UTC versus local).
- The name lies about behavior, for example a "get" that writes or an "is" that has side effects.
- You had to read the implementation to understand the call site, or you are about to write a comment explaining what the name means.
- Two names refer to one concept (`customer`, `client`, `account`), or one name refers to two concepts. Align them with the team's domain vocabulary.
- You are already changing the code. Renaming as you go is the cheapest moment, and it is the spirit of the [Boy Scout Rule](../boy-scout-rule/).

## Related patterns

- [Magic Number](../magic-number/): a mysterious name's close cousin, where a literal value has no name at all.
- [Comments](../comments-code-smell/): comments that explain what an identifier means are often a deodorant for this smell; a better name removes the need.
- [Flag Argument](../flag-argument/): boolean parameters are mysterious at every call site, even when the parameter itself is well named.
- [Primitive Obsession](../primitive-obsession/): names such as `amountCents` are a step forward; a `Money` type is often the step after.
- [Ubiquitous Language](../ubiquitous-language/): the domain-driven design practice that gives a team one shared vocabulary for names.
- [Intention-Revealing Interface](../intention-revealing-interface/): the design principle that names should describe effect and purpose, not mechanism.
- [Long Function](../long-function/): a function that is hard to name is often doing too much.
- [Rename Variable](../rename-variable/) and [Change Function Declaration](../change-function-declaration/): the main refactorings that remove the smell.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (written with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "CodeSmell", martinfowler.com, 2006. <https://martinfowler.com/bliki/CodeSmell.html>
- Martin Fowler, "TwoHardThings", martinfowler.com. <https://martinfowler.com/bliki/TwoHardThings.html>
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, chapter 2, "Meaningful Names".
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004.
- Felienne Hermans, *The Programmer's Brain*, Manning, 2021. <https://www.manning.com/books/the-programmers-brain>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Wikipedia, "Naming convention (programming)". <https://en.wikipedia.org/wiki/Naming_convention_(programming)>
