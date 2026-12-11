---
title: Characterization Test
slug: characterization-test
category: testing
kind: pattern
summary: A test that records what existing code actually does today, right or wrong, so you can change the code and notice any behavior you did not mean to change.
aliases:
  - Golden Master Test
  - Pinning Test
tags:
  - legacy-code
  - regression-testing
  - refactoring
  - unit-testing
related:
  - seam
  - approval-testing
  - sprout-method
  - wrap-method
  - parameterized-test
  - property-based-testing
  - mutation-testing
  - extract-function
---

# Characterization Test

## Summary

A characterization test describes the actual behavior of a piece of code, not the behavior someone thinks it should have. You run the code, observe what it returns, and write that observation down as an assertion. A suite of such tests forms a safety net for refactoring legacy code: if any test fails after a change, you altered behavior, and you can decide whether you meant to. Michael Feathers named the technique in *Working Effectively with Legacy Code*.

## Also known as

Golden Master Test, when the recorded output is a large artifact such as a report or a full rendered page. Pinning Test, because the tests pin behavior in place while you work.

## Intent

Capture the current behavior of untested code quickly and accurately, so that refactoring and changes can be checked against it, without first having to know what the code is supposed to do.

## Problem

You have been asked to refactor the late-fee calculation in an invoicing system. The function is 90 lines of nested conditionals that has been patched over a decade: grace periods, caps, a special case for nonprofit customers, a rounding rule nobody remembers adding. There is no specification. The product manager who wrote the original requirements left years ago. Customers are billed with this code every day, so whatever it does now is, in practice, the contract.

Writing conventional unit tests is hard here, because a conventional test asserts what the code should do, and nobody knows. If you write `expect(lateFee(...)).toBe(1500)` because 15 dollars "seems right", and the code returns 1450, which one is the bug? Trying to answer that question for every branch before refactoring would take weeks, and the answer often depends on business history you cannot recover.

What you actually need is narrower: a way to know that after your refactoring the function still behaves exactly as it does now.

## Context and forces

- **Current behavior is the de facto specification.** Users, downstream systems, and reports depend on what the code does, including its quirks.
- **Intended behavior is unknown or disputed.** Documents are missing, stale, or contradict the code.
- **Refactoring needs fast feedback.** You want to run a suite after every small step and know immediately whether anything moved.
- **Bugs will turn up.** Exploring behavior surfaces oddities, and each one tempts you to fix it on the spot.
- **Coverage has limits.** You can only characterize the inputs you think of; untested branches remain unprotected.
- **Tests outlive their purpose.** Assertions that encode accidental behavior can later block legitimate changes.

## Solution

Use the code itself as the oracle. Feathers describes a simple loop:

1. Get the code into a test harness, using a [Seam](../seam/) if its dependencies are in the way.
2. Write an assertion that you know will fail, for example `expect(result).toBe(0)`.
3. Run the test. The failure message tells you the actual value.
4. Change the assertion to expect the actual value. The test now passes and describes current behavior.
5. Repeat with inputs chosen to exercise each branch you plan to touch.

Then refactor in small steps, running the characterization tests after each. Any failure means behavior changed.

Choosing inputs is where the skill lies. Read the code and aim at boundaries (the day the grace period ends, the amount where the cap kicks in), special cases (nonprofit customers, zero balances), and values just either side of each condition. Coverage tools help: if a branch you plan to change is not executed by any test, add an input that reaches it. [Mutation testing](https://en.wikipedia.org/wiki/Mutation_testing) goes further by checking that your tests would actually notice a change in that branch.

When a test reveals behavior that looks wrong, do not fix it in the same step. Record it as-is, name the test so the oddity is visible, and raise it with whoever owns the business rule. Refactoring and behavior change are separate activities; mixing them destroys the safety the tests give you.

The participants are:

- **Code under characterization**: the legacy function or module.
- **Characterization tests**: assertions recording observed outputs for chosen inputs.
- **Harness**: the minimal setup (and seams) needed to run the code in a test.
- **Refactoring or change**: the work the tests protect.

## Structure

```mermaid
flowchart LR
    Pick["Pick an input near a branch"] --> Assert["Write a failing assertion"]
    Assert --> Run["Run: read the actual value"]
    Run --> Record["Record actual value as expected"]
    Record --> More{"Branches you will touch still uncovered?"}
    More -->|yes| Pick
    More -->|no| Refactor["Refactor in small steps, rerunning tests"]
    Refactor --> Check{"Any test fails?"}
    Check -->|yes| Decide["Intended change? Update test. Accident? Revert."]
    Check -->|no| Refactor
```

The loop has two phases. In the first, you learn and record behavior. In the second, you change the code and use the record as an alarm. A failing test in the second phase is a question, not a verdict: did you mean to change this?

## Example

The legacy function, as found. Its rules are not obvious from reading.

```typescript
// late-fee.ts (legacy)
export interface Invoice {
  amountDueCents: number;
  daysOverdue: number;
  customerType: "business" | "consumer" | "nonprofit";
  priorLateInvoices: number;
}

export function lateFeeCents(inv: Invoice): number {
  if (inv.daysOverdue <= 10) return 0;
  let fee = inv.amountDueCents * 0.015;
  if (inv.daysOverdue > 30) fee = fee * 2;
  if (inv.priorLateInvoices >= 3) fee += 2500;
  if (inv.customerType === "nonprofit") {
    if (inv.daysOverdue < 60) return 0;
    fee = fee / 2;
  }
  if (fee > 20000) fee = 20000;
  if (inv.customerType === "consumer" && fee < 500) fee = 500;
  return Math.round(fee);
}
```

You start with a placeholder expectation of zero for each case, run the suite, and read the failures. Vitest reports, for instance, `expected 1500 to be +0`, so you paste 1500 in. After a few rounds the table describes the function's real behavior, boundaries included.

```typescript
// late-fee.characterization.test.ts
import { describe, it, expect } from "vitest";
import { lateFeeCents, type Invoice } from "./late-fee.js";

const base: Invoice = { amountDueCents: 100_000, daysOverdue: 15, customerType: "business", priorLateInvoices: 0 };

describe("lateFeeCents (characterization: records current behavior, not intended behavior)", () => {
  it.each<[string, Partial<Invoice>, number]>([
    ["no fee within 10-day grace period", { daysOverdue: 10 }, 0],
    ["1.5% from day 11", { daysOverdue: 11 }, 1_500],
    ["still single rate at exactly 30 days", { daysOverdue: 30 }, 1_500],
    ["double rate from day 31", { daysOverdue: 31 }, 3_000],
    ["flat 25.00 surcharge for repeat offenders", { priorLateInvoices: 3 }, 4_000],
    ["cap at 200.00", { amountDueCents: 2_000_000, daysOverdue: 45 }, 20_000],
    ["consumer minimum of 5.00", { customerType: "consumer", amountDueCents: 10_000 }, 500],
    ["nonprofit pays nothing before day 60", { customerType: "nonprofit", daysOverdue: 59 }, 0],
    ["nonprofit pays half the doubled rate from day 60", { customerType: "nonprofit", daysOverdue: 60 }, 1_500],
    // Oddity: the surcharge is halved for nonprofits too. Raised with billing; kept as-is for now.
    ["nonprofit repeat surcharge is halved", { customerType: "nonprofit", daysOverdue: 60, priorLateInvoices: 3 }, 2_750],
    // Oddity: the fee is computed in fractional cents and rounded only at the end.
    ["fractional cents are rounded at the end", { amountDueCents: 1_033, daysOverdue: 11 }, 15],
  ])("%s", (_label, overrides, expected) => {
    expect(lateFeeCents({ ...base, ...overrides })).toBe(expected);
  });
});
```

The suite now pins eleven behaviors, two of them flagged as questionable. With it green you can restructure the function, perhaps into a pipeline of small rules, confident that any change in output will fail a test. Notice what the tests do not claim: they say nothing about whether a nonprofit surcharge should be halved. That conversation happens separately, and if billing decides to change the rule, you update the one test that records it, in a commit that says so.

The labels matter. "characterization" in the file name and describe block tells the next developer that these expectations are observations, so a failing test means "behavior changed", not necessarily "you broke a requirement".

## When to use

- You need to refactor or change code that has no tests, and nobody can tell you exactly what it should do.
- The code's current output is relied on by users or other systems, so preserving it is the safe default.
- You want to understand an unfamiliar module; writing characterization tests is an effective way to learn it.
- You are about to replace an implementation (a rewrite, a library swap, a port) and need to check that the new one matches the old.
- Before a [Sprout Method](../sprout-method/) or [Wrap Method](../wrap-method/) change, when you also intend to tidy the host.

## When to not use

- For new code. Write tests that express intended behavior, ideally first, as in [Test-Driven Development](../test-driven-development/).
- When the requirements are known and the code is known to be wrong. Write tests for the correct behavior and fix the code.
- As a permanent replacement for specification tests. Once you understand the module, rewrite the important characterization tests as tests that state intent, and delete the ones that pin accidental details.
- When the output is huge and textual (reports, documents, API responses). [Approval Testing](../approval-testing/) tooling records and diffs those more effectively than hand-written assertions.
- When the input space is vast and you care about general rules rather than specific examples. [Property-Based Testing](../property-based-testing/) may find more.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fast to write: the code supplies the expected values | Encodes bugs as expected behavior |
| Needs no specification or domain expert | Protects only the inputs you chose; unexplored branches are unguarded |
| Makes refactoring safe and incremental | Can pin incidental details (formatting, ordering) and make legitimate changes noisy |
| Teaches you how the code really behaves | Easy to mistake for requirements later unless clearly labeled |
| Surfaces oddities worth raising with the business | Requires a test harness, which may itself need seams |

The central tension is between preserving behavior and endorsing it. Characterization tests are deliberately neutral: they say "this is what happens", never "this is right". That neutrality is what makes them safe for refactoring, and it is also their main hazard, because a future reader may treat recorded bugs as rules. Keep the label visible, write down oddities as you find them, and plan to convert the important tests into intent-revealing ones once the code is understood.

## Implementation notes

- **Start with a failing assertion on purpose.** It avoids the temptation to guess, and the failure message gives you the exact value, including floating-point surprises.
- **Use a table.** [Parameterized Test](../parameterized-test/) syntax (`it.each`) keeps dozens of cases readable and makes gaps easy to spot.
- **Aim at the code you will change.** You do not need to characterize the whole module, only the paths your change touches. Feathers calls this targeted testing.
- **Control nondeterminism.** Fix the clock, seed random numbers, and sort unordered collections before asserting, or the tests will flicker.
- **For large outputs, compare to a stored master.** Recording a whole report and diffing it is the "golden master" variant; approval-testing tools automate it.
- **Check that the tests can fail.** Temporarily break a branch, or run a mutation testing tool, to confirm the suite notices.
- **Commit the tests before the refactoring.** A separate commit makes it obvious in review which changes were observations and which were edits.

## Known uses

- Feathers' book made characterization testing a standard technique for legacy code; Wikipedia's "Characterization test" article follows his definition.
- The Gilded Rose refactoring kata is commonly approached by first writing characterization or approval tests, then refactoring.
- TextTest, an open source tool, is built around comparing a program's text output and logs against previously accepted versions, an automated golden-master approach.

## Related patterns

- [Approval Testing](../approval-testing/): tooling that records outputs as approved files and shows diffs, a mechanized form of characterization for large outputs.
- [Seam](../seam/): needed to get legacy code into a harness before you can characterize it.
- [Sprout Method](../sprout-method/) and [Wrap Method](../wrap-method/): add behavior without characterization; combine them with it when you also refactor the host.
- [Parameterized Test](../parameterized-test/): the usual shape for a table of characterized cases.
- [Property-Based Testing](../property-based-testing/): checks general rules across generated inputs instead of recording specific outputs; comparing old and new implementations is a property in itself.
- [Mutation Testing](../mutation-testing/): measures whether your characterization tests would detect a change.
- [Extract Function](../extract-function/): a typical first refactoring once the tests are in place.

## References and further reading

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Chapter 13, "I Need to Make a Change, but I Don't Know What Tests to Write". <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Wikipedia, "Characterization test". <https://en.wikipedia.org/wiki/Characterization_test>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Self Testing Code", martinfowler.com. <https://martinfowler.com/bliki/SelfTestingCode.html>
- Emily Bache, Gilded Rose Refactoring Kata. <https://github.com/emilybache/GildedRose-Refactoring-Kata>
- TextTest. <https://texttest.org/>
- Wikipedia, "Regression testing". <https://en.wikipedia.org/wiki/Regression_testing>
