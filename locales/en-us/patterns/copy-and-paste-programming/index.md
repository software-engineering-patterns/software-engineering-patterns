---
title: Copy-and-Paste Programming
slug: copy-and-paste-programming
category: anti-patterns
kind: anti-pattern
summary: Code is reused by duplicating it instead of sharing it, so every copy must be found and fixed separately and the copies quietly drift apart.
aliases:
  - Cut-and-Paste Programming
  - Clipboard Coding
  - Software Cloning
tags:
  - duplication
  - maintainability
  - code-quality
  - refactoring
  - reuse
related:
  - duplicated-code
  - dont-repeat-yourself
  - rule-of-three
  - extract-function
  - parameterize-function
  - shotgun-surgery
  - cargo-cult-programming
  - pull-up-method
---

# Copy-and-Paste Programming

## Summary

Copy-and-paste programming is reuse by duplication: a developer needs behavior that already exists somewhere, copies the block, and edits the copy to fit. It is the fastest way to ship the second feature and the slowest way to maintain the tenth. Each copy becomes an independent fork of the same knowledge, so a bug fixed in one place survives in the others, and small edits make the copies drift until nobody can tell which differences are intended.

## Also known as

Brown, Malveau, McCormick, and Mowbray describe it as Cut-and-Paste Programming in *AntiPatterns* (1998). Researchers call the results [code clones](https://en.wikipedia.org/wiki/Duplicate_code) or "software clones", and the practice "cloning". Clipboard coding is a common informal name.

## Symptoms

- **The same bug, reported several times.** A rounding error is fixed in checkout, then reported again from the mobile app, then again from invoices. Each report lands in different code.
- **Near-identical blocks with tiny differences.** Two functions match line for line except for a constant, a field name, or one extra condition. Nobody remembers whether the difference is deliberate.
- **Fixes that need a search.** A change starts with grepping for a string or a comment to find every place it lives. This is the [Shotgun Surgery](../shotgun-surgery/) smell, caused by duplication.
- **Copied comments and typos.** The same misspelled variable or stale TODO appears in several files, a fingerprint of the clipboard.
- **Rising line counts with flat functionality.** The codebase grows faster than the feature list.
- **Clone detectors light up.** Tools such as PMD's Copy/Paste Detector (CPD) or jscpd report large duplicated regions, often across modules owned by different teams.
- **Divergent behavior between channels.** The web store and the mobile app compute different shipping fees for the same cart, because each has its own copy of the rule.

## Causes

- **It is genuinely fast.** Copying working code takes seconds and carries little immediate risk. The cost arrives later, and usually lands on someone else.
- **Fear of touching shared code.** If the original is untested, used by other teams, or owned by someone else, copying it avoids a review, a coordination meeting, and the risk of breaking another feature.
- **Productivity measured in output.** Metrics that reward lines written or tickets closed make duplication look productive.
- **Missing abstractions.** When the team has not named the concept (a "shipping policy", a "retry policy"), there is no obvious place to put shared code, so each feature grows its own.
- **Organizational boundaries.** Two teams in separate repositories cannot easily share a function, so each writes its own. Over time, Conway's law shows up as clones.
- **Examples and templates.** Starter projects, documentation snippets, and generated code are designed to be copied. The trouble starts when the copies are then edited and maintained by hand.

## Consequences

- **Bug fixes are partial.** The fix reaches the copies the developer knew about. Clone research, such as Juergens and colleagues' study "Do Code Clones Matter?", found that inconsistent changes to clones are a real source of defects.
- **Knowledge drifts.** Each copy encodes the same business rule, so the rule now has several versions. The [Don't Repeat Yourself](../dont-repeat-yourself/) principle exists precisely to give each piece of knowledge one authoritative home.
- **Change cost multiplies.** A new tax rule, a new field, or a new error code must be applied N times, tested N times, and reviewed N times.
- **Reading cost multiplies.** Readers must diff similar blocks by eye to find what is actually different.
- **Security exposure.** A vulnerable snippet (unsafe SQL concatenation, weak input checks) spreads to every place it was pasted, and a patch to one copy leaves the rest exposed.
- **Bloat hides design.** When the same steps appear everywhere, the real structure of the system is buried under repetition.

## Example

An online store has three places that compute shipping for an order: the web checkout, the public API used by the mobile app, and the nightly invoice job. All three started as the same pasted block.

```typescript
interface CartLine { sku: string; quantity: number; unitPriceCents: number; weightGrams: number }
interface Address { country: string; region: string }

// web/checkout.ts
export function checkoutShippingCents(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= 5_000) return 0; // free shipping over $50
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const base = to.country === "US" ? 599 : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.ceil(grams / 1_000) * perKg;
}

// api/quotes.ts (copied, then "fixed" for Alaska and Hawaii)
export function quoteShipping(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= 5_000) return 0;
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const remote = to.country === "US" && (to.region === "AK" || to.region === "HI");
  const base = to.country === "US" ? (remote ? 1_299 : 599) : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.ceil(grams / 1_000) * perKg;
}

// jobs/invoices.ts (copied from an older version, then edited)
export function invoiceShipping(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal > 5_000) return 0; // note: > not >=
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const base = to.country === "US" ? 599 : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.floor(grams / 1_000) * perKg; // floor, not ceil
}
```

There are now three shipping policies. A customer in Hawaii sees one price in the app and another at web checkout. An order of exactly $50.00 ships free on the website and is invoiced a fee. The invoice job rounds weight down. Nobody decided any of this: each difference is an accident of when a copy was made and who edited it. When marketing raises the free-shipping threshold to $75, someone has to know about all three files, and nothing in the code tells them.

## Refactored solution

Give the knowledge one home and make every caller use it. Fowler's [Extract Function](../extract-function/) pulls the shared logic out; [Parameterize Function](../parameterize-function/) turns the incidental differences into explicit inputs; when the duplicates live in sibling classes, [Pull Up Method](../pull-up-method/) moves them to the common parent. Before merging, decide for each difference whether it is intentional (keep it, as data) or a bug (delete it).

```typescript
// shipping/policy.ts: the one place shipping rules live.
export interface ShippingRates {
  freeShippingThresholdCents: number;
  zones: Array<{ matches: (to: Address) => boolean; baseCents: number; perKgCents: number }>;
}

export const defaultRates: ShippingRates = {
  freeShippingThresholdCents: 7_500,
  zones: [
    { matches: (a) => a.country === "US" && ["AK", "HI"].includes(a.region), baseCents: 1_299, perKgCents: 120 },
    { matches: (a) => a.country === "US", baseCents: 599, perKgCents: 120 },
    { matches: () => true, baseCents: 1_499, perKgCents: 450 },
  ],
};

export function shippingCents(lines: CartLine[], to: Address, rates: ShippingRates = defaultRates): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= rates.freeShippingThresholdCents) return 0;

  const zone = rates.zones.find((z) => z.matches(to));
  if (!zone) throw new Error(`No shipping zone for ${to.country}-${to.region}`);

  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  return zone.baseCents + Math.ceil(grams / 1_000) * zone.perKgCents;
}

// Callers: web checkout, API quotes, and invoices all delegate.
const cart: CartLine[] = [{ sku: "KETTLE-2L", quantity: 1, unitPriceCents: 4_200, weightGrams: 1_350 }];
console.log(shippingCents(cart, { country: "US", region: "HI" })); // 1_299 + 2 * 120 = 1_539
console.log(shippingCents(cart, { country: "US", region: "OR" })); // 599 + 2 * 120 = 839
```

Now a threshold change is one edit, the Hawaii rule applies in every channel, and a single set of tests pins the policy. The remote-zone difference that was real became data; the `>` versus `>=` and floor versus ceiling differences, which were bugs, disappeared.

A practical sequence for a real codebase:

1. **Find the clones.** Run a clone detector, then confirm by reading. Group clones by the knowledge they encode, not only by textual similarity.
2. **Pin current behavior** with tests for each copy, including the odd cases, so you notice when consolidation changes a result.
3. **Classify every difference** as intended or accidental, and ask the domain owner when you cannot tell.
4. **Extract and migrate one caller at a time**, leaving the old function as a thin delegate until all callers have moved.
5. **Add a guard.** Clone detection in continuous integration, with a sensible threshold, keeps new copies from piling up.

Be careful in the other direction too. Sandi Metz's essay "The Wrong Abstraction" argues that duplication is far cheaper than an abstraction that does not fit: if merging forces you to add flags and special cases for each caller, the copies were not really the same knowledge. The [Rule of Three](../rule-of-three/) is a useful default: tolerate a second copy, consolidate on the third.

## When to use

Deliberate duplication is sometimes the better choice:

- **Two copies of code that only look alike.** If the logic serves different business rules that happen to match today and will change for different reasons, keeping them separate avoids coupling unrelated concerns.
- **Across service or team boundaries.** Sharing a library between independently deployed services creates release coupling. A small amount of duplicated code, such as a mapping function, is often cheaper than a shared dependency.
- **Tests.** Test code favors readability over reuse. Some repetition in arrange steps keeps each test understandable on its own, though a [Test Data Builder](../test-data-builder/) helps when setup gets long.
- **Before the third occurrence.** Following the Rule of Three, a second copy while you learn what actually varies is reasonable, as long as you plan to revisit it.
- **Prototypes and spikes** that will be thrown away.

## When to not use

- **When the copies encode one business rule.** Prices, taxes, permissions, and validation must have one source of truth, or channels will disagree.
- **When the code is security-sensitive.** Authentication checks, input sanitization, and cryptographic code must be patched everywhere at once, which duplication makes unlikely.
- **When you are already editing copies in lockstep.** If every change to one copy is followed by the same change to the others, the duplication is costing you right now.
- **When the copies have started to drift.** Unexplained differences are latent bugs; consolidate while someone still remembers the original intent.
- **When you are copying code you do not understand.** That is [Cargo Cult Programming](../cargo-cult-programming/) as well as duplication, and the copy will carry its mysteries along.

## Related patterns

- [Duplicated Code](../duplicated-code/): the code smell that copy-and-paste programming produces; the smell describes the code, the anti-pattern describes the habit that created it.
- [Don't Repeat Yourself](../dont-repeat-yourself/): the principle being violated, which is about single sources of knowledge, not about identical characters.
- [Rule of Three](../rule-of-three/): a guard against premature consolidation, deciding when duplication has earned an abstraction.
- [Extract Function](../extract-function/) and [Parameterize Function](../parameterize-function/): the main refactorings for merging copies.
- [Pull Up Method](../pull-up-method/): consolidates duplicates that live in sibling subclasses.
- [Shotgun Surgery](../shotgun-surgery/): the change-time symptom of scattered copies.
- [Cargo Cult Programming](../cargo-cult-programming/): copying without understanding; often travels with copy-and-paste.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. "Skip" McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Includes Cut-and-Paste Programming among the development anti-patterns.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Duplicated Code is the first smell in the catalog, with the refactorings that address it. <https://refactoring.com/>
- Andrew Hunt and David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999; 20th anniversary edition, 2019. The origin of the DRY principle.
- Sandi Metz, "The Wrong Abstraction", 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Chanchal K. Roy, James R. Cordy, and Rainer Koschke, "Comparison and Evaluation of Code Clone Detection Techniques and Tools: A Qualitative Approach", *Science of Computer Programming* 74(7), 2009.
- Elmar Juergens, Florian Deissenboeck, Benjamin Hummel, and Stefan Wagner, "Do Code Clones Matter?", *Proceedings of the 31st International Conference on Software Engineering (ICSE)*, IEEE, 2009.
- Cory J. Kapser and Michael W. Godfrey, "'Cloning Considered Harmful' Considered Harmful: Patterns of Cloning in Software", *Empirical Software Engineering* 13(6), 2008. Argues that some cloning is a reasonable engineering choice.
- Wikipedia, "Copy-and-paste programming". <https://en.wikipedia.org/wiki/Copy-and-paste_programming>
- Wikipedia, "Duplicate code". <https://en.wikipedia.org/wiki/Duplicate_code>
