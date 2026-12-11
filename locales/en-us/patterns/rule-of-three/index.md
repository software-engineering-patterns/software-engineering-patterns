---
title: Rule of Three
slug: rule-of-three
category: principles
kind: principle
summary: Tolerate the second copy of similar code, and refactor to remove duplication when the third appears, because three examples reveal the right abstraction far better than two.
aliases:
  - Three Strikes and You Refactor
tags:
  - refactoring
  - duplication
  - abstraction
  - evolutionary-design
related:
  - dont-repeat-yourself
  - duplicated-code
  - you-arent-gonna-need-it
  - speculative-generality
  - extract-function
  - parameterize-function
  - copy-and-paste-programming
  - keep-it-simple
---

# Rule of Three

## Summary

The Rule of Three is a timing heuristic for removing duplication. The first time you write something, just write it. The second time you write something similar, notice the duplication but live with it. The third time, refactor: extract the shared part into one place. Waiting for the third example costs a little duplication for a short while, and in return you get an abstraction shaped by real variation instead of by a guess.

## Statement

The best-known formulation appears in Martin Fowler's *Refactoring* (1999), where Fowler credits it to Don Roberts:

> The first time you do something, you just do it. The second time you do something similar, you wince at the duplication, but you do the duplicate thing anyway. The third time you do something similar, you refactor.

The rule is often shortened to "three strikes and you refactor". It does not say that two copies are good. It says that two copies are usually not enough evidence to design a shared abstraction well, and that the cost of tolerating them briefly is lower than the cost of extracting the wrong thing.

## Origin

Don Roberts worked with Ralph Johnson at the University of Illinois on refactoring tools, including the Smalltalk Refactoring Browser, and contributed to *Refactoring*. Fowler recorded Roberts's guideline in the book's chapter on when to refactor, and it has been repeated in that form ever since. The [Rule of Three](https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)) entry on Wikipedia summarizes the same history.

A related rule appears in the reuse literature. Robert L. Glass, in *Facts and Fallacies of Software Engineering* (2002), describes two "rules of three" for reuse: building a reusable component is roughly three times as hard as building a single-use one, and a component should be tried in three different applications before it is general enough to go into a reuse library. The two rules share the same insight from different directions. Generality is learned from examples, and you need several examples to learn it.

The idea gained new prominence through Sandi Metz's 2016 essay "The Wrong Abstraction", which argued that "duplication is far cheaper than the wrong abstraction" and described how premature abstractions accumulate parameters and conditionals until they are harder to change than the copies they replaced.

## Explanation

Duplication is costly. When a business rule lives in three places, a change to the rule must be made three times, and someone will miss one. That is why [Duplicated Code](../duplicated-code/) was the first smell in the original edition of Fowler's catalog and why [Don't Repeat Yourself](../dont-repeat-yourself/) (DRY) is one of the most quoted principles in the field.

But abstraction is costly too, in a different way. An abstraction is a bet about what varies and what stays the same. With one example, you have no information about variation at all. With two, you can see one difference, and you cannot tell whether it is the important axis of change or an accident. If you extract a shared function from two examples, you will encode your guess in its parameters and its name. When the third case arrives and differs in a way you did not foresee, you face a choice: bend the abstraction with another parameter or flag, or undo it. Most people bend it, because undoing feels like going backward. After a few rounds the abstraction is a tangle of options serving callers that have little in common.

Three examples change the odds. With three, you can usually see which parts are truly common and which vary, and you can name the abstraction after what it actually does. The rule trades a short period of tolerated duplication for a much better chance of a correct design.

The Rule of Three is easy to confuse with DRY, but they answer different questions. DRY, as Andy Hunt and Dave Thomas defined it, is about *knowledge*: every piece of knowledge should have a single, authoritative representation. It tells you *what* the goal is. The Rule of Three tells you *when* to act on textual similarity. Two pieces of code can look alike and encode different knowledge (a coincidence), in which case DRY does not ask you to merge them at all. And the rule sits close to [You Aren't Gonna Need It](../you-arent-gonna-need-it/): both say not to build generality before you have evidence for it. YAGNI applies to features; the Rule of Three applies to abstractions.

## Example

An online store sends transactional emails. The order confirmation came first.

```typescript
// emails/order-confirmation.ts
export function orderConfirmationLines(items: readonly { name: string; totalCents: number }[]): string[] {
  return items.map((item) => `${item.name}: $${(item.totalCents / 100).toFixed(2)}`);
}
```

A few weeks later, the shipment email needed the same kind of line. The developer winced and copied it. That was the right call. A shared `formatUsd(cents)` would have been easy to write, and it would have been the wrong abstraction.

```typescript
// emails/shipment-notice.ts
export function shipmentLines(parcels: readonly { trackingNumber: string; declaredValueCents: number }[]): string[] {
  return parcels.map((p) => `Parcel ${p.trackingNumber}: $${(p.declaredValueCents / 100).toFixed(2)}`);
}
```

Then the store launched in Canada and added refund emails. The third copy would need negative amounts, a currency other than dollars, and a locale for formatting. Now the real axes of variation are visible: currency, locale, and sign. None of them showed up in the first two cases. This is the moment to refactor.

```typescript
// money/format-money.ts
export type CurrencyCode = "USD" | "CAD" | "EUR";

export interface Money {
  amountMinor: number; // cents or equivalent minor unit; negative for refunds
  currency: CurrencyCode;
}

const formatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(money: Money, locale = "en-US"): string {
  const key = `${locale}|${money.currency}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: "currency", currency: money.currency });
    formatters.set(key, formatter);
  }
  return formatter.format(money.amountMinor / 100);
}
```

The three callers now delegate to the one place that knows how money is displayed.

```typescript
import { formatMoney, type Money } from "../money/format-money.js";

export const orderConfirmationLines = (items: readonly { name: string; total: Money }[], locale: string) =>
  items.map((item) => `${item.name}: ${formatMoney(item.total, locale)}`);

export const shipmentLines = (parcels: readonly { trackingNumber: string; declaredValue: Money }[], locale: string) =>
  parcels.map((p) => `Parcel ${p.trackingNumber}: ${formatMoney(p.declaredValue, locale)}`);

export const refundLines = (refunds: readonly { reason: string; amount: Money }[], locale: string) =>
  refunds.map((r) => `Refund (${r.reason}): ${formatMoney(r.amount, locale)}`);

console.log(formatMoney({ amountMinor: 1250, currency: "USD" }));   // "$12.50"
console.log(refundLines([{ reason: "damaged", amount: { amountMinor: -1999, currency: "CAD" } }], "en-CA"));
```

Compare this with what a two-example extraction would have produced: `formatUsd(cents: number)`. When Canada arrived, the likely next step would have been `formatUsd(cents, currency?)`, a name that now lies, and then a `locale` flag, and perhaps a `showSign` boolean. The third example let the abstraction be named and shaped after the real concept, `Money`, which is also a pattern in its own right (see [Money](../money/)).

## When to use

- You notice similar code appearing for the second time and are tempted to extract it immediately.
- The duplicated code is small and local, so living with two copies for a while is cheap.
- You do not yet know which parts of the similar code will vary independently.
- The code sits in an area of active change where requirements are still arriving.
- You want a team-wide, easily remembered default that discourages both copy-paste sprawl and premature frameworks.

## When to not use

- The duplicated code encodes a single business rule that must change in lockstep, such as a tax rate or a validation rule. Extract it the second time, or even the first, because the knowledge is already clear.
- The copies are large. Two copies of a 300-line function are already expensive and risky; extract as soon as you understand them.
- The similarity is coincidental. Two pieces of code that look alike but represent different concepts should stay separate even at five copies.
- You are publishing a library or public API, where the abstraction is the product and you must design it deliberately, often from more than three use cases.
- A bug fix had to be applied to both copies. That is evidence enough that the copies are one concept.

## Applying the principle

Leave a breadcrumb at the second copy. A short comment such as "similar to `orderConfirmationLines`" helps whoever writes the third copy see the pattern. Some teams prefer a ticket or a tag; the point is to make the third occurrence noticeable.

At the third copy, compare all three side by side before you write anything. Mark what is identical, what differs, and why it differs. The differences become parameters or polymorphic variations; the identical parts become the body.

Prefer small, mechanical refactorings. [Extract Function](../extract-function/) on the common part, then [Parameterize Function](../parameterize-function/) for the differences, then move callers one at a time. Keep tests green between steps.

Name the abstraction after the concept, not the code. `formatMoney` describes what it means; `formatLine2` describes where it came from. If you cannot find a good name, you may not have found a real concept, which is a reason to wait.

Be willing to inline. If an earlier abstraction has grown flags and special cases, inline it back into its callers and start again from the copies. Metz recommends exactly this, and it is often faster than untangling the wrong abstraction in place.

## Misapplication and limits

The number three is a heuristic, not a law. Treating it as a hard threshold leads to absurd outcomes: a developer refuses to extract an obviously shared invariant because "there are only two", or a team keeps a fourth and fifth copy because nobody wanted to be the one to refactor. Judgment should override the count in both directions.

The rule can also become an excuse for [Copy-and-Paste Programming](../copy-and-paste-programming/). "We will refactor at three" only works if someone actually does it. In practice, the third copy is often written by a different person who never saw the first two. Code search, review, and breadcrumbs make the rule enforceable.

It says nothing about which abstraction to choose. Three examples are better than two, but they can still mislead. The rule improves your odds; it does not replace design thinking.

Finally, the rule is about duplication within a codebase you control. Duplication across service or team boundaries is sometimes deliberate, to avoid coupling, and the right count there may be "never".

## Trade-offs

| Pros | Cons |
| --- | --- |
| Abstractions are based on real variation instead of guesses | Temporary duplication can cause missed changes |
| Avoids flag-ridden "wrong abstractions" | Relies on someone noticing the third occurrence |
| Simple, memorable default for a whole team | A fixed count ignores size and risk of the duplicated code |
| Keeps early code easy to read and change | Can be used to justify copy-paste habits |
| Pairs naturally with YAGNI and incremental design | Offers no guidance on which abstraction to pick |

The central tension is between the cost of duplication and the cost of a wrong abstraction. Duplication costs grow with every copy and every change to the rule. Wrong abstractions cost little up front and a great deal later, because they spread through callers and resist removal. The Rule of Three sets a default crossing point that suits most small, local cases. Move the point earlier when the duplicated code is large or carries critical knowledge, and later when the similarity might be coincidental.

## Related patterns

- [Don't Repeat Yourself](../dont-repeat-yourself/): the goal of a single representation of knowledge; the Rule of Three decides when to act on it.
- [Duplicated Code](../duplicated-code/): the code smell that the rule tells you how to time your response to.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): the same evidence-first attitude applied to features.
- [Speculative Generality](../speculative-generality/): the smell produced by abstracting before the evidence arrives.
- [Extract Function](../extract-function/): the usual first move once the third copy appears.
- [Parameterize Function](../parameterize-function/): folds the observed differences into parameters.
- [Copy-and-Paste Programming](../copy-and-paste-programming/): the anti-pattern the rule turns into if nobody refactors.
- [Keep It Simple](../keep-it-simple/): a little duplication is often simpler than a premature abstraction.

## References and further reading

- Martin Fowler, with Kent Beck, John Brant, William Opdyke, and Don Roberts, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Robert L. Glass, *Facts and Fallacies of Software Engineering*, Addison-Wesley, 2002.
- Sandi Metz, "The Wrong Abstraction", sandimetz.com, 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Andrew Hunt and David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999. The original statement of DRY.
- Martin Fowler, "Beck Design Rules", martinfowler.com, 2015. On the ordering of "no duplication" against "reveals intention". <https://martinfowler.com/bliki/BeckDesignRules.html>
- Wikipedia, "Rule of three (computer programming)". <https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)>
- Wikipedia, "Duplicate code". <https://en.wikipedia.org/wiki/Duplicate_code>
