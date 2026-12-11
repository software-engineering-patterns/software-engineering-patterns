---
title: Mutation Testing
slug: mutation-testing
category: testing
kind: pattern
summary: Judge a test suite by planting small, deliberate bugs in the code and checking whether the tests notice.
aliases:
  - Mutation Analysis
  - Fault-Based Testing
tags:
  - test-quality
  - test-adequacy
  - coverage
  - automation
related:
  - property-based-testing
  - fuzz-testing
  - test-driven-development
  - characterization-test
  - parameterized-test
  - test-pyramid
  - custom-assertion
---

# Mutation Testing

## Summary

Mutation testing measures how good your tests are at catching bugs. A tool makes many small changes to the production code, one at a time (flip a `>=` to `>`, replace a condition with `true`, delete a statement), and runs the tests against each changed copy. A change the tests fail on is "killed"; a change that passes every test "survives" and points at behavior your suite does not actually check.

## Also known as

Mutation analysis, when the emphasis is on measuring a suite rather than on writing tests. Fault-based testing, the broader family it belongs to.

## Intent

Give you an honest, mechanical answer to "would my tests catch a bug here?", and show you exactly which lines and conditions your tests execute without verifying.

## Problem

Your team has a rule: no pull request merges below 90% [code coverage](https://en.wikipedia.org/wiki/Code_coverage). The shipping-fee module sits at 100% line coverage, so everyone trusts it. Then a pricing change moves the free-shipping threshold, a developer flips `>=` to `>` while refactoring, and for a week customers whose cart totals exactly $50.00 are charged shipping. Support tickets pile up. Every test stayed green.

Nothing was wrong with the coverage report. Coverage tells you which lines ran during the tests. It says nothing about whether any assertion would have changed if those lines had behaved differently. A test that calls `shippingFeeCents(cart)` and asserts only that the result is a number executes every line and protects nothing. Real suites are rarely that blatant, but they are full of quieter gaps: boundaries nobody tested exactly, flags that are always false in the fixtures, branches whose two outcomes happen to produce the same value for the chosen inputs.

You need a measure that rewards checking, not just executing.

## Context and forces

- **Coverage is cheap and misleading.** It is easy to compute and easy to game, often by accident.
- **Real bugs are mostly small.** The *competent programmer hypothesis* holds that programmers write code that is close to correct, so typical faults are small deviations such as an off-by-one or a wrong operator.
- **Small faults couple to big ones.** The *coupling effect* observes that tests which catch simple faults tend to catch the complex faults built from them as well.
- **Running the suite is not free.** Each mutant needs at least a partial test run, and a modest codebase produces thousands of mutants.
- **Some mutants cannot be killed.** An *equivalent mutant* changes the code without changing its behavior, and no test can tell it apart from the original.
- **Developer attention is the scarcest resource.** A report with 400 surviving mutants gets ignored; a report with five relevant ones gets fixed.

## Solution

Treat each mutant as a hypothetical bug and ask the suite to find it. The *mutation score* is the fraction of non-equivalent mutants your tests kill. A surviving mutant is a concrete, reviewable finding: "if this line said `>` instead of `>=`, nothing would fail".

The participants are:

- **Program under test**: the production code, usually limited to the files or functions you care about right now.
- **Mutation operators**: rules that produce mutants. Common ones replace relational operators (`<` with `<=`), arithmetic operators (`+` with `-`), boolean literals and conditions (`a && b` with `a || b`, `cond` with `true`), remove statements or method calls, and replace return values or string literals with empty ones.
- **Mutants**: copies of the program, each differing from the original by one operator application.
- **Test runner**: runs the relevant tests against each mutant. Good tools run only the tests that cover the mutated line, and stop at the first failure.
- **Report**: lists killed, survived, timed-out, and no-coverage mutants, and computes the score.

The idea dates from Richard DeMillo, Richard Lipton, and Frederick Sayward's 1978 paper, which framed test-data selection around detecting such small faults. Tooling only caught up decades later, once machines were fast enough and tools learned to skip redundant work.

## Structure

```mermaid
flowchart LR
    Source[Production code] --> Ops[Mutation operators]
    Ops --> M1[Mutant 1]
    Ops --> M2[Mutant 2]
    Ops --> Mn[Mutant N]
    M1 --> Run[Run covering tests]
    M2 --> Run
    Mn --> Run
    Run -->|a test fails| Killed[Killed]
    Run -->|all tests pass| Survived[Survived: review]
    Survived -->|behavior differs| NewTest[Add or sharpen a test]
    Survived -->|behavior identical| Equivalent[Mark equivalent]
```

The tool parses the source, usually into an [abstract syntax tree](https://en.wikipedia.org/wiki/Abstract_syntax_tree), and applies each operator at each eligible location to produce mutants. For each mutant it runs the tests that cover that location. A failing test kills the mutant. Survivors land in a report, where a person decides whether the mutant reveals a missing test or is equivalent to the original. Mutants with no covering test are reported separately, since they are ordinary coverage gaps.

## Example

Here is a shipping-fee function from an online store, and the tests that gave it 100% line coverage.

```typescript
// src/shipping.ts
export type Destination = "domestic" | "international";
export type MemberTier = "none" | "plus";

export interface Cart {
  subtotalCents: number;
  itemCount: number;
  destination: Destination;
  memberTier: MemberTier;
}

export const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;
const BASE_FEE_CENTS: Record<Destination, number> = { domestic: 599, international: 1_999 };
const INCLUDED_ITEMS = 3;
const EXTRA_ITEM_FEE_CENTS = 150;

export function shippingFeeCents(cart: Cart): number {
  if (cart.itemCount === 0) return 0;

  const qualifiesForFree =
    cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
  if (cart.destination === "domestic" && qualifiesForFree) return 0;

  const extraItems = cart.itemCount > INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;
  return BASE_FEE_CENTS[cart.destination] + extraItems * EXTRA_ITEM_FEE_CENTS;
}
```

```typescript
// test/shipping.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { shippingFeeCents, type Cart } from "../src/shipping.js";

const cart = (overrides: Partial<Cart>): Cart => ({
  subtotalCents: 2_000,
  itemCount: 1,
  destination: "domestic",
  memberTier: "none",
  ...overrides,
});

test("an empty cart ships free", () => {
  assert.equal(shippingFeeCents(cart({ itemCount: 0 })), 0);
});

test("large domestic orders ship free", () => {
  assert.equal(shippingFeeCents(cart({ subtotalCents: 8_000 })), 0);
});

test("small domestic orders pay the base fee", () => {
  assert.equal(shippingFeeCents(cart({})), 599);
});

test("international orders pay per extra item", () => {
  assert.equal(shippingFeeCents(cart({ destination: "international", itemCount: 5 })), 2_299);
});
```

A mutation tool such as StrykerJS, configured to mutate `src/**/*.ts` and run these tests, reports something like this (abridged):

```text
[Survived] EqualityOperator  src/shipping.ts:21
-   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
+   cart.subtotalCents > FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";

[Survived] ConditionalExpression  src/shipping.ts:21
-   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
+   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || false;

[Survived] EqualityOperator  src/shipping.ts:24
-   const extraItems = cart.itemCount > INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;
+   const extraItems = cart.itemCount >= INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;

Mutation score: 81.25% (13 killed, 3 survived)
```

Each survivor tells a different story:

1. **The threshold boundary.** No test uses a subtotal of exactly 5,000 cents, so `>=` and `>` are indistinguishable. This is precisely the production bug from the problem statement.
2. **The member perk.** Every fixture has `memberTier: "none"`, so the "plus members ship free" rule could vanish without a failing test.
3. **The extra-item boundary.** This one is an equivalent mutant. When `itemCount` is 3, the original computes 0 extra items and the mutant computes `3 - 3`, which is also 0. No input can tell them apart, so you mark it as equivalent (StrykerJS supports a `// Stryker disable next-line` comment with a reason) or rewrite the line as `Math.max(0, cart.itemCount - INCLUDED_ITEMS)`, which removes the redundant comparison altogether.

The fix for the first two is a few sharper tests:

```typescript
test("the free-shipping threshold is inclusive", () => {
  assert.equal(shippingFeeCents(cart({ subtotalCents: 4_999 })), 599);
  assert.equal(shippingFeeCents(cart({ subtotalCents: 5_000 })), 0);
});

test("plus members ship free domestically regardless of subtotal", () => {
  assert.equal(shippingFeeCents(cart({ memberTier: "plus", subtotalCents: 100 })), 0);
});

test("plus members still pay for international shipping", () => {
  assert.equal(
    shippingFeeCents(cart({ memberTier: "plus", destination: "international" })),
    1_999,
  );
});
```

Rerun the tool and the score reaches 100% of killable mutants. More useful than the number: the suite now pins down the two business rules that the coverage report claimed were already tested.

A minimal StrykerJS configuration for this project lives in `stryker.config.json`. It sets `testRunner` to the runner you use (with the matching plugin installed), `mutate` to the source globs, `checkers` to `["typescript"]` so that mutants which fail type checking are discarded before any test runs, and `thresholds.break` to fail the build below a chosen score.

## When to use

- Core business rules (pricing, eligibility, permissions, money movement) where a silent regression is expensive.
- When coverage is high but defects still escape, and you need to find out why.
- To review the quality of tests in a pull request, by mutating only the changed lines.
- When deciding whether a legacy module's tests are trustworthy enough to refactor against.
- When teaching a team what a good assertion looks like; surviving mutants make the lesson concrete.

## When to not use

- On a whole large codebase in every continuous integration (CI) run. The cost is too high; restrict it to changed code or run it nightly.
- On glue code, generated code, logging, and configuration, where mutants are mostly noise.
- When the test suite is slow or flaky. Mutation testing multiplies runtime and turns each flaky test into false "killed" results; fix the suite first (see [Flaky Test](../flaky-test/)).
- As a target to maximize. Chasing 100% invites tests that assert implementation details and break on every refactor.
- For finding new crashing inputs. That is the job of [Fuzz Testing](../fuzz-testing/), which mutates inputs rather than code.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Measures whether tests check behavior, not just whether they run code | Expensive: many test runs per source file |
| Produces specific, actionable findings at exact lines | Equivalent mutants need human judgment and suppression |
| Exposes missing boundary and branch tests that coverage hides | Reports can be long and noisy without filtering |
| Hard to game without writing real assertions | Encourages over-specified tests if the score becomes a goal |
| Works with your existing test framework | Tool support varies by language and test runner |

The central tension is between thoroughness and cost, in machine time and in human attention. Mutating everything gives the most complete picture and the least usable report. The practical resolution, which Google's published experience supports, is to mutate only the lines a change touches, suppress operators that rarely lead to useful tests, and surface a handful of survivors during code review where a developer is already thinking about that code.

## Implementation notes

- **Run incrementally.** StrykerJS has an incremental mode that reuses results for unchanged code and tests; PIT for Java offers similar history support. Diff-based runs in pull requests keep feedback in minutes.
- **Use per-test coverage.** Tools that know which tests execute which lines run only those tests per mutant, which is the single biggest speedup.
- **Set a timeout.** Some mutants create infinite loops (`i++` becomes `i--`). Tools treat a timeout as a kill, so make sure the timeout is generous relative to normal test time.
- **Discard type-invalid mutants.** In TypeScript, a type-checker plugin removes mutants that would not compile, which saves time and avoids false survivors.
- **Read survivors, do not just count them.** A survivor can mean a missing test, a missing assertion, an equivalent mutant, or dead code. Removing dead code is a perfectly good way to kill a mutant.
- **Pair with other techniques.** Mutation testing grades a suite; [Property-Based Testing](../property-based-testing/) and [Parameterized Test](../parameterized-test/) are efficient ways to write the boundary-heavy tests it asks for.
- **Mind your test doubles.** Tests that mock everything can kill mutants in the code under test while missing contract bugs between components; the score measures only what the tests exercise.

## Known uses

- StrykerJS (JavaScript and TypeScript), Stryker.NET, and Stryker4s (Scala) from the Stryker Mutator project.
- PIT (PITest), the common choice for Java and other JVM languages, with Maven and Gradle plugins.
- mutmut and Cosmic Ray for Python; cargo-mutants for Rust; Infection for PHP.
- Google runs diff-based mutation testing in code review across several languages, as described by Petrović and Ivanković in "State of Mutation Testing at Google".

## Related patterns

- [Fuzz Testing](../fuzz-testing/): mutates inputs to find crashes; mutation testing mutates code to grade tests.
- [Property-Based Testing](../property-based-testing/): generates many inputs against stated properties, which tends to kill boundary mutants.
- [Test-Driven Development](../test-driven-development/): tests written first, for one behavior at a time, tend to score well because each line exists to pass a test.
- [Characterization Test](../characterization-test/): mutation testing tells you whether characterization tests pin down enough behavior before a refactoring.
- [Parameterized Test](../parameterized-test/): a compact way to add the boundary cases that survivors point to.
- [Test Pyramid](../test-pyramid/): mutation testing is cheapest and most useful at the fast unit layer.
- [Custom Assertion](../custom-assertion/): sharper assertions kill more mutants per test.

## References and further reading

- Richard A. DeMillo, Richard J. Lipton, and Frederick G. Sayward, "Hints on Test Data Selection: Help for the Practicing Programmer", *Computer*, IEEE, 1978. <https://doi.org/10.1109/C-M.1978.218136>
- Yue Jia and Mark Harman, "An Analysis and Survey of the Development of Mutation Testing", *IEEE Transactions on Software Engineering*, 2011. <https://doi.org/10.1109/TSE.2010.62>
- Goran Petrović and Marko Ivanković, "State of Mutation Testing at Google", ICSE Software Engineering in Practice, 2018. <https://research.google/pubs/state-of-mutation-testing-at-google/>
- Stryker Mutator documentation. <https://stryker-mutator.io/docs/>
- PIT mutation testing for the JVM. <https://pitest.org/>
- Martin Fowler, "TestCoverage", martinfowler.com, 2012. <https://martinfowler.com/bliki/TestCoverage.html>
- Wikipedia, "Mutation testing". <https://en.wikipedia.org/wiki/Mutation_testing>
