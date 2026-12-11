---
title: Don't Repeat Yourself
slug: dont-repeat-yourself
category: principles
kind: principle
summary: Give every piece of knowledge in a system one authoritative home, and derive everything else from it, so a change in the knowledge is a change in one place.
aliases:
  - DRY
  - Single source of truth
  - Once and only once
tags:
  - duplication
  - maintainability
  - knowledge
  - refactoring
related:
  - duplicated-code
  - copy-and-paste-programming
  - rule-of-three
  - single-responsibility-principle
  - shotgun-surgery
  - extract-function
  - parameterize-function
  - you-arent-gonna-need-it
---

# Don't Repeat Yourself

## Summary

Don't Repeat Yourself (DRY) says that each piece of knowledge in a system, such as a business rule, a limit, a data format, or a mapping, should be written down in exactly one place. Everything that needs that knowledge should refer to it or be generated from it. When the rule changes, you change one thing, and nothing can be left behind out of date. DRY is about knowledge, not about lines of code that happen to look alike.

## Statement

Andy Hunt and Dave Thomas defined the principle in *The Pragmatic Programmer* (1999):

> Every piece of knowledge must have a single, unambiguous, authoritative representation within a system.

The opposite is sometimes jokingly called WET: "write everything twice" or "we enjoy typing".

## Origin

Hunt and Thomas introduced DRY in the section "The Evils of Duplication" of *The Pragmatic Programmer*. They applied it far beyond source code: to database schemas, build scripts, documentation, test plans, and configuration. They also sorted the ways duplication creeps in into four kinds: imposed, inadvertent, impatient, and interdeveloper.

The idea had predecessors. [Database normalization](https://en.wikipedia.org/wiki/Database_normalization), formalized by Edgar F. Codd in the early 1970s, is DRY for stored data: store each fact once so updates cannot leave the database contradicting itself. In Extreme Programming, Kent Beck's rule "Once and Only Once" asked that every idea be expressed once in the code, and "no duplication" is one of his four rules of simple design.

In the 20th Anniversary Edition (2019), Hunt and Thomas noted that many readers had taken DRY to mean "don't copy and paste lines of source", and stressed that DRY concerns the duplication of knowledge and intent. Two identical-looking snippets that encode different decisions are not a DRY violation; one decision spread across code, a database constraint, and a document is.

## Explanation

The cost of duplicated knowledge appears at change time. A rule copied into four places has to be found and updated in four places, by someone who knows there are four. Miss one, and the system disagrees with itself: the cart says shipping is free, the invoice charges for it. These bugs are hard to find because each copy looks correct on its own. The code smell for this is [Shotgun Surgery](../shotgun-surgery/), where one conceptual change requires edits across many files.

Hunt and Thomas's four kinds of duplication are still a useful checklist:

- **Imposed duplication.** The environment seems to require it: the same rule in the browser for instant feedback and on the server for safety, or the same structure in a database schema and in application types.
- **Inadvertent duplication.** Nobody notices: a stored `total` field next to the line items it is computed from, or a constant redefined in two modules.
- **Impatient duplication.** Copying is faster today; see [Copy-and-Paste Programming](../copy-and-paste-programming/).
- **Interdeveloper duplication.** Two teams solve the same problem independently, each writing its own currency formatting or address validation.

The remedies are just as recognizable. Extract the knowledge into a function, type, or constant, and call it from every place that needs it. When the knowledge must appear in several forms (a TypeScript type, a JSON Schema for the API, an SQL constraint, a help text), choose one authoritative form and generate the others, with a code generator or at runtime. When the duplication is in data, store the fact once and compute the derived values.

The hard part is telling knowledge duplication from coincidental similarity. Two functions that both check `length >= 8`, one for passwords and one for product codes, look identical and represent different decisions made by different people. Merging them creates a coupling that did not exist: when security raises the password minimum to 12, product codes change too. This is the trap Sandi Metz describes in "The Wrong Abstraction" (2016), where she argues that duplication is far cheaper than the wrong abstraction. The [Single Responsibility Principle](../single-responsibility-principle/) gives the test: if the two copies would change for different reasons, they are different knowledge, and they should stay apart.

## Example

An online store offers free shipping above a threshold and limits each order to a maximum quantity per item. Over a year, this knowledge has spread.

```typescript
// cart-banner.ts (storefront)
export function shippingBanner(subtotalCents: number): string {
  const remaining = 50_00 - subtotalCents;
  return remaining > 0 ? `Add $${(remaining / 100).toFixed(2)} for free shipping` : "You get free shipping!";
}

// checkout-handler.ts (API)
export function shippingCents(subtotalCents: number, weightGrams: number): number {
  if (subtotalCents >= 5000) return 0;
  return weightGrams > 2000 ? 1299 : 599;
}

export function validateQuantity(quantity: number): string | null {
  return quantity >= 1 && quantity <= 10 ? null : "Quantity must be between 1 and 10";
}

// add-to-cart-form.ts (storefront)
export const MAX_QTY = 10;

// order-confirmation-email.ts (notifications)
export const footer = "Free shipping on orders over $50. Limit 10 per item.";
```

Marketing raises the threshold to 75 USD for the holidays. Someone updates the handler and the banner, misses the email footer, and the customer support queue fills with "your email promised free shipping". The quantity limit has the same problem, with the added twist that `5000` and `50_00` do not even look alike when you search.

The fix is to give the policy one authoritative home, and derive the rest from it.

```typescript
// shipping-policy.ts: the single source of truth for these rules.
export const shippingPolicy = {
  freeShippingThresholdCents: 75_00,
  maxQuantityPerItem: 10,
  rates: [
    { upToGrams: 2_000, priceCents: 5_99 },
    { upToGrams: Number.POSITIVE_INFINITY, priceCents: 12_99 },
  ],
} as const;

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function shippingCents(subtotalCents: number, weightGrams: number): number {
  if (subtotalCents >= shippingPolicy.freeShippingThresholdCents) return 0;
  const rate = shippingPolicy.rates.find((r) => weightGrams <= r.upToGrams);
  return rate?.priceCents ?? shippingPolicy.rates[shippingPolicy.rates.length - 1].priceCents;
}

export function amountUntilFreeShippingCents(subtotalCents: number): number {
  return Math.max(0, shippingPolicy.freeShippingThresholdCents - subtotalCents);
}

export function validateQuantity(quantity: number): string | null {
  const max = shippingPolicy.maxQuantityPerItem;
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= max
    ? null
    : `Quantity must be between 1 and ${max}`;
}

export function policySummary(): string {
  return `Free shipping on orders over ${usd.format(shippingPolicy.freeShippingThresholdCents / 100)}. ` +
    `Limit ${shippingPolicy.maxQuantityPerItem} per item.`;
}
```

Every consumer now asks the policy instead of restating it.

```typescript
// cart-banner.ts
export function shippingBanner(subtotalCents: number): string {
  const remaining = amountUntilFreeShippingCents(subtotalCents);
  return remaining > 0
    ? `Add ${usd.format(remaining / 100)} for free shipping`
    : "You get free shipping!";
}

// The browser and the server run the same validateQuantity, from a shared package.
const problem = validateQuantity(12);            // "Quantity must be between 1 and 10"
const footer = policySummary();                  // "Free shipping on orders over $75.00. Limit 10 per item."
const cost = shippingCents(60_00, 2_500);        // 1299
console.log(problem, footer, cost, shippingBanner(60_00));
```

For the database, you would generate the check constraint (`CHECK (quantity BETWEEN 1 AND 10)`) from the same policy in a migration script, or decide deliberately that the database constraint is the authority and read the limit from it at startup. Either way, one form is the source and the others are derived.

Now for the counterexample. Elsewhere in the codebase:

```typescript
// Security decided this. It will change when the security policy changes.
export const isAcceptablePassword = (p: string) => p.length >= 10;

// The warehouse decided this. It will change when the barcode format changes.
export const isValidBinCode = (c: string) => c.length >= 10;
```

These look like duplication and are not. Merging them into `hasMinimumLength10` would make the warehouse's barcode rules depend on security's password policy. DRY leaves them alone.

## When to use

- The same business rule, limit, or calculation appears in more than one module, service, or language.
- A conceptual change regularly requires edits in several files, and bugs come from the ones that were missed.
- The same structure is described by hand in several forms: application types, API schemas, database DDL, documentation.
- Derived data (totals, counts, statuses) is stored alongside the data it is derived from, without a mechanism to keep them consistent.
- Two teams have written the same integration, formatting, or validation logic independently.

## When to not use

- The similar code encodes different decisions that will change for different reasons. Keep the copies.
- You have seen the pattern only twice and are not sure what varies. Wait for the third occurrence; see the [Rule of Three](../rule-of-three/).
- Removing the duplication would couple independently deployed services through a shared library, so that every change requires coordinated releases. A little duplication across service boundaries is often cheaper.
- Tests: a test that spells out its expected values plainly is easier to read than one that computes them with the production logic it is supposed to check.
- Denormalized data kept deliberately for performance, with a clear owner and a mechanism (events, materialized views, scheduled jobs) to keep it in sync.

## Applying the principle

1. **Ask what the knowledge is.** Before extracting anything, state the rule in one sentence: "orders over the threshold ship free". If you cannot, the duplication may be coincidental.
2. **Choose the authoritative form.** A constant, a function, a type, a schema, a configuration entry, or a database table. Pick the one that the most important consumers can read directly.
3. **Derive the rest.** Call the function, import the type, generate the schema, or render the documentation from the source. Generated artifacts should be marked as generated and never edited by hand.
4. **Use refactorings.** [Extract Function](../extract-function/), [Parameterize Function](../parameterize-function/), [Replace Magic Literal](../replace-magic-literal/), and [Pull Up Method](../pull-up-method/) handle most code-level cases.
5. **Mind the boundaries.** Within one deployable unit, share freely. Across services, prefer sharing a published contract (a schema or API) over sharing implementation code.
6. **Revisit when copies start to diverge.** If a shared function grows flags and conditionals to serve its different callers, it is probably the wrong abstraction. Inline it back into the callers and let each evolve.

## Misapplication and limits

- **Merging coincidences.** The most common error, as in the password and bin code example. It produces abstractions with boolean parameters and mode flags, and every change risks breaking an unrelated caller.
- **Premature abstraction.** Extracting a generic helper after seeing two similar lines locks in a guess about what varies. Duplication is easier to remove later than a wrong abstraction is.
- **Over-shared libraries.** A company-wide "common" package that everything depends on turns every change into a coordination problem. This is a form of coupling DRY was never meant to encourage.
- **Unreadable indirection.** Replacing a clear, repeated three-line block with a call to a configurable mini-framework can make code harder to understand. Clarity is also a goal.
- **Ignoring non-code duplication.** DRY applies to documentation, configuration, and data. A runbook that restates timeouts from the config file will drift out of date just like duplicated code.

## Trade-offs

| Pros | Cons |
| --- | --- |
| A change in knowledge is a change in one place | Creates coupling between every consumer and the shared source |
| Eliminates inconsistencies between copies | Wrong abstractions are expensive to undo |
| Smaller codebase with clearer intent | Indirection can make simple code harder to follow |
| Rules become discoverable and testable in one spot | Sharing across services forces coordinated releases |
| Generated artifacts stay in sync automatically | Code generation adds build steps and tooling |

The central tension is between consistency and independence. Removing duplicated knowledge guarantees that everyone agrees, and makes everyone depend on the same source. That is exactly right for one business rule used in four places, and exactly wrong for two different rules that look alike today. Ask whether the copies would change together, for the same reason, decided by the same people. If yes, give the knowledge one home. If not, the duplication is protecting you.

## Related patterns

- [Duplicated Code](../duplicated-code/): the code smell that often, though not always, signals a DRY violation.
- [Copy-and-Paste Programming](../copy-and-paste-programming/): the anti-pattern that produces most accidental duplication.
- [Rule of Three](../rule-of-three/): a heuristic for when to remove duplication, which guards against premature abstraction.
- [Single Responsibility Principle](../single-responsibility-principle/): the test for whether two similar pieces are the same knowledge; different actors mean different knowledge.
- [Shotgun Surgery](../shotgun-surgery/): the symptom of knowledge scattered across many places.
- [Extract Function](../extract-function/) and [Parameterize Function](../parameterize-function/): the main refactorings for consolidating duplicated logic.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): a counterweight against building general abstractions for duplication that may never recur.
- [Canonical Data Model](../canonical-data-model/): DRY applied to message formats across integrated systems.

## References and further reading

- Andrew Hunt and David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999. The original statement of DRY.
- David Thomas and Andrew Hunt, *The Pragmatic Programmer: Your Journey to Mastery*, 20th Anniversary Edition, Addison-Wesley, 2019. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999.
- Martin Fowler, "BeckDesignRules", martinfowler.com. <https://martinfowler.com/bliki/BeckDesignRules.html>
- Sandi Metz, "The Wrong Abstraction", 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Covers Duplicated Code and Shotgun Surgery. <https://martinfowler.com/books/refactoring.html>
- E. F. Codd, "A Relational Model of Data for Large Shared Data Banks", *Communications of the ACM* 13(6), 1970. <https://doi.org/10.1145/362384.362685>
- Microsoft, "Architectural principles", .NET architecture guides. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Wikipedia, "Don't repeat yourself". <https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
- Wikipedia, "Single source of truth". <https://en.wikipedia.org/wiki/Single_source_of_truth>
