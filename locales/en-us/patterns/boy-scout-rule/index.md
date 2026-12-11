---
title: Boy Scout Rule
slug: boy-scout-rule
category: principles
kind: principle
summary: Whenever you touch code, leave it a little cleaner than you found it, so that routine work steadily improves the codebase instead of slowly degrading it.
aliases:
  - Campsite Rule
  - Campground Rule
  - Opportunistic Refactoring
tags:
  - refactoring
  - clean-code
  - technical-debt
  - team-practice
related:
  - collective-code-ownership
  - code-review
  - extract-function
  - rename-variable
  - replace-magic-literal
  - big-ball-of-mud
  - big-bang-rewrite
  - continuous-integration
---

# Boy Scout Rule

## Summary

The Boy Scout Rule asks you to leave every piece of code you work on slightly better than it was when you arrived. Not rewritten, not perfected: a clearer name, a smaller function, a removed dead branch, a missing test. Done by everyone, every day, these small improvements add up, and they push against the natural drift of a codebase toward disorder. The rule is a habit rather than a project, and it works because it costs almost nothing each time.

## Statement

Robert C. Martin popularized the rule for software in *Clean Code* (2008) and in his essay for *97 Things Every Programmer Should Know* (2010), adapting a scouting maxim:

> Leave the campground cleaner than you found it.

Applied to code: when you check a module in, it should be a little cleaner than when you checked it out. The improvement can be tiny. What matters is the direction of every change.

## Origin

The phrase borrows from the Boy Scouts, whose campers are taught to leave a campsite cleaner than they found it, even if the mess was someone else's. Robert Baden-Powell's farewell message to scouts is often quoted for the same idea: try to leave the world a little better than you found it.

In software, the idea grew out of the refactoring and agile movements of the late 1990s. Andrew Hunt and David Thomas's *The Pragmatic Programmer* (1999) warned against living with "broken windows", borrowing the criminological [broken windows theory](https://en.wikipedia.org/wiki/Broken_windows_theory): visible neglect invites more neglect. Martin Fowler's *Refactoring* (1999) made small, behavior-preserving changes a routine technique. Martin's *Clean Code* gave the habit its catchy name, and Fowler's 2011 article "Opportunistic Refactoring" describes the same practice, which he calls following the camp site rule: "always leave the code behind in a better state than you found it." His later "Workflows of Refactoring" talk and article distinguish several such small refactorings, including "litter-pickup" refactoring, which is the Boy Scout Rule by another name.

## Explanation

Codebases decay by default. Each change is made under time pressure by someone who understands part of the system. A name stops fitting after a requirement changes, a function grows one more `if`, a workaround stays after the bug it worked around is fixed. None of these is serious alone. Together they produce [Technical debt](https://en.wikipedia.org/wiki/Technical_debt) and eventually a [Big Ball of Mud](../big-ball-of-mud/).

There are two broad responses. One is the periodic cleanup: a "refactoring sprint", a tech-debt quarter, or a [Big Bang Rewrite](../big-bang-rewrite/). These are expensive, hard to justify to stakeholders, and frequently canceled. The other is continuous: improve the code as part of the work that already brings you to it. The Boy Scout Rule is the continuous response.

The rule has some useful properties.

- **Effort follows traffic.** You only clean code you are already touching. Code that changes often gets cleaned often; code nobody touches stays as it is, which is fine, because its mess costs nobody anything.
- **Context is fresh.** You have just read the code and understood it. That is the cheapest moment to encode your understanding in a better name or a clearer structure. Fowler calls this comprehension refactoring.
- **The increments are safe.** Small changes are easy to review, easy to test, and easy to revert.
- **It sets a norm.** When everyone cleans a little, nobody feels that a messy area is "someone else's problem". This depends on [Collective Code Ownership](../collective-code-ownership/): you may not be allowed to tidy code you do not feel entitled to change.

The rule is about *slightly* better. It is not a license to redesign the module you came to fix a typo in. A bounded improvement keeps the diff reviewable and keeps your actual task on schedule.

## Example

You are asked to fix a bug in the shipping calculator of an online store: orders over $50 should ship free, but customers report being charged anyway. Here is the code you find.

```typescript
export interface Item { sku: string; w: number; q: number; p: number } // kg, qty, cents
export interface Order { items: Item[]; country: string }

export function calc(o: Order): number {
  let x = 0;
  let y = 0;
  for (const i of o.items) {
    x += i.w * i.q;
    y += i.p * i.q;
  }
  if (x >= 5000) return 0; // free shipping over $50
  if (o.country !== "US") return 1500 + Math.ceil(x) * 400;
  return 599 + Math.ceil(x) * 150;
}
```

The bug is that the threshold compares `x` (weight) instead of `y` (subtotal). The terse names are why nobody noticed. A strict "fix only the bug" change would swap `x` for `y` and leave the trap for the next person. The Boy Scout change fixes the bug and spends a few more minutes making that class of bug hard to repeat.

```typescript
export interface Item { sku: string; w: number; q: number; p: number } // kg, qty, cents
export interface Order { items: Item[]; country: string }

const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;
const DOMESTIC_RATE = { baseCents: 599, perKgCents: 150 } as const;
const INTERNATIONAL_RATE = { baseCents: 1_500, perKgCents: 400 } as const;

const sumOf = <T>(values: readonly T[], pick: (value: T) => number): number =>
  values.reduce((total, value) => total + pick(value), 0);

export function shippingCostCents(order: Order): number {
  const subtotalCents = sumOf(order.items, (item) => item.p * item.q);
  if (subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) return 0;

  const weightKg = sumOf(order.items, (item) => item.w * item.q);
  const rate = order.country === "US" ? DOMESTIC_RATE : INTERNATIONAL_RATE;
  return rate.baseCents + Math.ceil(weightKg) * rate.perKgCents;
}

/** @deprecated Use shippingCostCents. Kept so callers can migrate separately. */
export const calc = shippingCostCents;
```

Notice what was *not* changed. The `Item` fields `w`, `q`, and `p` are just as cryptic, but they are part of an exported type used across the codebase, and renaming them would turn a bug fix into a sweeping change. That is a candidate for its own planned task. The exported function got a better name, with a deprecated alias so callers keep compiling. The improvements stayed inside the campsite.

A test pins the bug and the intended behavior, so the cleanup is protected too.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { shippingCostCents } from "./shipping.js";

test("orders at or above $50 ship free regardless of weight", () => {
  const order = { country: "US", items: [{ sku: "ANVIL-01", w: 40, q: 1, p: 6_000 }] };
  assert.equal(shippingCostCents(order), 0);
});

test("international orders below the threshold pay base plus per-kg rate", () => {
  const order = { country: "DE", items: [{ sku: "MUG-02", w: 0.4, q: 3, p: 900 }] };
  assert.equal(shippingCostCents(order), 1_500 + 2 * 400); // 1.2 kg rounds up to 2
});
```

In the pull request, the cleanest history has two commits: one that refactors without changing behavior (renames, constants, extraction), and one that fixes the comparison. Reviewers can verify each on its own terms, and [Code Review](../code-review/) stays quick.

## When to use

- You are already changing a file to fix a bug or add a feature, and you notice something confusing nearby.
- You had to work hard to understand a piece of code; capture that understanding in names, extracted functions, or a test before you move on.
- The codebase is long-lived and actively changed, so small improvements will be paid back many times.
- The team shares ownership of the code and agrees that small cleanups belong in ordinary pull requests.
- You have tests, or can add one quickly, that protect the behavior you are tidying around.

## When to not use

- During an emergency fix to production. Ship the smallest safe change, then come back and clean up in a separate change.
- When the "small" cleanup ripples across module boundaries, public APIs, or database schemas. That is a planned refactoring, not a scouting habit.
- In code with no tests and subtle behavior, where even a rename could hide a change in meaning. Add a characterization test first or leave it.
- In generated, vendored, or third-party code that will be overwritten.
- When the team has not agreed on what "better" looks like. Unilateral style changes create churn and noisy diffs.
- In code that is about to be deleted. Cleaning a condemned building is wasted effort.

## Applying the principle

Keep a time box. A useful rule of thumb is that the cleanup should take a small fraction of the main task. If it grows, stop, finish your task, and record the larger idea as a backlog item.

Pick improvements that remove a trap. The best Boy Scout changes are the ones that would have prevented the bug or confusion you just hit: [Rename Variable](../rename-variable/) for a misleading name, [Extract Function](../extract-function/) for a block that needed a comment, [Replace Magic Literal](../replace-magic-literal/) for an unexplained number, removing a dead branch that misled you.

Separate refactoring from behavior change. Use separate commits, or at least clearly separated hunks, so reviewers can check that the refactoring preserves behavior and the fix does what it says.

Lean on tooling. Automated renames, formatters, and linters make many cleanups mechanical and safe. [Continuous Integration](../continuous-integration/) catches the occasional mistake within minutes.

Make it a team norm, not a personal crusade. Agree on it in a working agreement or retrospective, and treat small cleanups in pull requests as welcome rather than as scope creep.

## Misapplication and limits

The most common misuse is scope creep disguised as virtue. A developer fixes a one-line bug and submits a 900-line diff that reformats the file, renames half the module, and changes a public signature. The review takes days, the merge conflicts with three other branches, and nobody can tell which line fixed the bug. That is the opposite of leaving the campsite cleaner; it is moving the campsite.

A second misuse is taste-driven churn: replacing one acceptable style with another because you prefer it. If the team has not agreed that the new form is better, the change is noise. Formatting debates are best settled once, by a formatter.

The rule also has limits. It cannot fix structural problems that span the system, such as a tangled dependency graph or a wrong domain model. Those need deliberate, planned work, perhaps a [Strangler Fig Application](../strangler-fig-application/) or a series of larger refactorings. And the rule only helps where people work. A neglected module that nobody touches will never be cleaned by it, which is usually fine, until someone needs to change it.

Finally, the rule needs room. If every task is estimated as if cleanup does not exist, people will skip it. Teams that want the benefit have to accept that a bug fix sometimes takes twenty minutes longer.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Continuous, low-cost improvement without dedicated cleanup projects | Each change takes slightly longer |
| Effort goes where the code is actually changing | Untouched areas never improve |
| Uses fresh understanding while it is cheapest to record | Mixed refactoring and behavior changes can confuse review |
| Small, safe, reviewable increments | Easily slides into scope creep or style churn |
| Builds a shared culture of care for the codebase | Cannot fix system-wide structural problems |

The central tension is between focus and stewardship. Every minute spent tidying is a minute not spent on the task you were asked to do, yet a team that never tidies pays a growing tax on every future task. The rule resolves this by keeping each improvement small, local, and tied to work already in progress. Keep the cleanup proportional, keep it separate in the history, and let large improvements become planned work instead of hitchhikers.

## Related patterns

- [Collective Code Ownership](../collective-code-ownership/): gives everyone permission to improve any code they touch, a prerequisite for the rule.
- [Code Review](../code-review/): where small cleanups are checked; separate commits keep reviews fast.
- [Extract Function](../extract-function/): one of the most common small improvements the rule calls for.
- [Rename Variable](../rename-variable/): the cheapest way to record new understanding in the code.
- [Replace Magic Literal](../replace-magic-literal/): turns unexplained numbers into named constants, as in the example.
- [Big Ball of Mud](../big-ball-of-mud/): the state that codebases drift toward when nobody cleans as they go.
- [Big Bang Rewrite](../big-bang-rewrite/): the expensive, risky alternative to continuous small improvement.
- [Continuous Integration](../continuous-integration/): catches mistakes from frequent small changes quickly.

## References and further reading

- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008.
- Robert C. Martin, "The Boy Scout Rule", in Kevlin Henney (editor), *97 Things Every Programmer Should Know*, O'Reilly Media, 2010.
- Martin Fowler, "Opportunistic Refactoring", martinfowler.com, 2011. <https://martinfowler.com/bliki/OpportunisticRefactoring.html>
- Martin Fowler, "Workflows of Refactoring", martinfowler.com, 2014. <https://martinfowler.com/articles/workflowsOfRefactoring/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Andrew Hunt and David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999. See the discussion of software entropy and broken windows.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Techniques for adding tests before cleaning code that has none.
- Martin Fowler, "TechnicalDebt", martinfowler.com, 2019. <https://martinfowler.com/bliki/TechnicalDebt.html>
