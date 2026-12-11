---
title: Property-Based Testing
slug: property-based-testing
category: testing
kind: pattern
summary: State general rules your code must always obey, and let a tool generate hundreds of random inputs to try to break them, shrinking any failure to a minimal example.
aliases:
  - Generative Testing
  - QuickCheck-style Testing
tags:
  - test-generation
  - test-oracle
  - randomized-testing
  - unit-testing
related:
  - fuzz-testing
  - parameterized-test
  - mutation-testing
  - characterization-test
  - approval-testing
  - pure-function
  - design-by-contract
  - test-driven-development
---

# Property-Based Testing

## Summary

In property-based testing, you describe a property, a statement that should hold for every valid input ("splitting an amount into installments never loses a cent"), and the kind of inputs to try. The framework generates many random inputs, checks the property against each, and when one fails, shrinks it to the smallest input it can find that still fails. Koen Claessen and John Hughes introduced the approach with QuickCheck for Haskell in 2000; it now exists for most languages, including fast-check for TypeScript.

## Also known as

Generative testing. QuickCheck-style testing, after the original library.

## Intent

Find bugs in cases you did not think to write down, by testing general rules over a large, varied, automatically generated input space instead of a few hand-picked examples.

## Problem

Your payments team supports installment plans. A customer buying a 100 dollar item can pay in 3 parts, so the code must split 10,000 cents into 3 integer amounts. You write the obvious function and three example-based tests: 10,000 in 2 parts, 9,999 in 3 parts, 100 in 4 parts. All pass. You ship.

A month later, finance reports that a handful of plans have a final installment of minus one cent. The bug appears only for particular combinations of total and number of parts, where rounding each installment up adds more than the total. None of your three examples hit that combination, because you chose examples you already understood. Example-based tests check the cases the author imagined; bugs live in the cases the author did not.

You could write fifty more examples. You would still be guessing, and the test file would become a wall of numbers that hides the actual rules: the parts must add up to the total, none may be negative, and they should differ by at most one cent.

## Context and forces

- **Input spaces are huge.** Even two small integers give millions of combinations; strings, lists, and nested records give effectively infinite ones.
- **Authors share the code's blind spots.** The person who wrote the code picks examples from the same mental model that produced the bug.
- **Rules are often easier to state than answers.** You may not know the exact installments for 17 cents in 10 parts, but you know they must sum to 17.
- **Failures must be understandable.** A random failing input of 400 elements is useless unless it can be reduced.
- **Tests must be reproducible.** Randomness is valuable only if a failure can be replayed exactly.
- **Finding properties takes practice.** Developers used to examples often struggle at first to say what is always true.

## Solution

Write tests as universally quantified statements, and let a library search for counterexamples.

Each property-based test has three parts:

- **Generators (arbitraries).** Descriptions of the input space: integers in a range, arrays of records, strings matching a pattern. Libraries compose small generators into large ones.
- **Property.** A function that takes generated inputs and returns true, or throws, if the rule holds.
- **Runner.** Generates inputs (100 by default in many libraries), checks the property, and on failure **shrinks** the input: it tries simpler variations (smaller numbers, shorter lists, fewer fields) and keeps any that still fail, until it reaches a local minimum. It reports that minimal counterexample along with a seed to replay the run.

The hard part is choosing properties. Some reliable families:

- **Invariants.** Something that is always true of the output: the parts sum to the total, a sorted list is ordered and has the same elements.
- **Round trips.** Encoding then decoding returns the input: `parse(format(x))` equals `x`. See [round-trip conversion](https://en.wikipedia.org/wiki/Round-trip_format_conversion).
- **Oracles.** Compare against a simpler, slower, or older implementation known to be right. During a rewrite, the legacy code makes a fine oracle.
- **Metamorphic relations.** How the output changes when the input changes: adding an item never lowers the cart total.
- **Idempotence.** Doing something twice equals doing it once: normalizing an address twice gives the same result as once.
- **Stateful models.** Run random sequences of commands against the system and a simple model (for example, an in-memory map standing in for a cache), and check they agree after each step.

Property-based tests do not replace examples. A few examples document typical behavior and pin known cases; properties explore the space around them.

## Structure

```mermaid
flowchart LR
    Gen["Generators"] --> Input["Random input"]
    Input --> Prop{"Property holds?"}
    Prop -->|yes, more runs left| Gen
    Prop -->|yes, all runs done| Pass["Pass"]
    Prop -->|no| Shrink["Shrink: try simpler inputs that still fail"]
    Shrink --> Report["Report minimal counterexample and seed"]
```

The runner loops until it has checked the configured number of inputs or found a failure. On failure, shrinking explores simpler inputs derived from the failing one, keeping only those that still fail. The report gives the smallest counterexample found and the seed needed to reproduce the exact run.

## Example

The buggy splitter from the problem rounds each installment and puts the remainder in the last one.

```typescript
// installments.ts (first version)
export function splitIntoInstallments(totalCents: number, parts: number): number[] {
  const each = Math.round(totalCents / parts);
  const installments = Array<number>(parts - 1).fill(each);
  installments.push(totalCents - each * (parts - 1));
  return installments;
}
```

The property-based test states the rules directly, using fast-check inside Vitest.

```typescript
// installments.property.test.ts
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { splitIntoInstallments } from "./installments.js";

const totalCents = fc.integer({ min: 0, max: 10_000_000 });
const parts = fc.integer({ min: 1, max: 48 });

describe("splitIntoInstallments", () => {
  it("never loses or invents money", () => {
    fc.assert(
      fc.property(totalCents, parts, (total, n) => {
        const result = splitIntoInstallments(total, n);
        expect(result).toHaveLength(n);
        expect(result.reduce((sum, cents) => sum + cents, 0)).toBe(total);
      }),
    );
  });

  it("produces installments that are non-negative and within one cent of each other", () => {
    fc.assert(
      fc.property(totalCents, parts, (total, n) => {
        const result = splitIntoInstallments(total, n);
        expect(Math.min(...result)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...result) - Math.min(...result)).toBeLessThanOrEqual(1);
      }),
    );
  });
});
```

The first property passes: the remainder trick does preserve the total. The second fails within a few runs, and fast-check shrinks whatever large random case it found down to something small. For this bug the minimal cases look like 6 cents in 4 parts, which yields `[2, 2, 2, 0]` (a spread of two cents), or 2 cents in 4 parts, which yields `[1, 1, 1, -1]`. The report includes a seed and path you can pass back to `fc.assert` to replay exactly that run.

The fix distributes the remainder one cent at a time.

```typescript
// installments.ts (fixed)
export function splitIntoInstallments(totalCents: number, parts: number): number[] {
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw new RangeError("totalCents must be a non-negative integer");
  if (!Number.isInteger(parts) || parts < 1) throw new RangeError("parts must be a positive integer");
  const base = Math.floor(totalCents / parts);
  const remainder = totalCents % parts;
  return Array.from({ length: parts }, (_, i) => base + (i < remainder ? 1 : 0));
}
```

Round-trip properties are just as quick to write. Here, formatting amounts for display and parsing them back from a form field must agree for every amount, including zero, single-digit cents, and large values.

```typescript
// money-format.property.test.ts
import { it } from "vitest";
import fc from "fast-check";

export function formatCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function parseCents(text: string): number {
  const match = /^(-?)(\d+)\.(\d{2})$/.exec(text.trim());
  if (!match) throw new Error(`Not a money amount: ${text}`);
  const [, sign, units, hundredths] = match;
  const value = Number(units) * 100 + Number(hundredths);
  return sign === "-" ? -value : value;
}

it("parse(format(x)) returns x for every safe integer amount", () => {
  fc.assert(
    fc.property(fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }), (cents) => parseCents(formatCents(cents)) === cents),
    { numRuns: 1_000 },
  );
});
```

Try changing `padStart(2, "0")` to nothing: the property fails, and shrinking reports a one-digit cents value such as 1, formatted as `0.1`, which is exactly the case a human would most likely forget.

## When to use

- The code has clear rules that hold for all inputs: conversions, parsers and serializers, calculations on money or time, data structures, sorting and merging, encoders.
- A trusted oracle exists: an old implementation you are replacing, a slow reference version, or a simpler model.
- The input space is large or structured enough that hand-picked examples feel arbitrary.
- You want to harden code that has already had edge-case bugs in production.
- You are testing stateful components (caches, queues, account ledgers) and can describe a simple model of their behavior.

## When to not use

- The behavior is a list of specific business decisions with no general rule ("Gold members in Ohio get free shipping on Tuesdays"). Examples, perhaps as a [Parameterized Test](../parameterized-test/), express that more clearly.
- The only property you can think of restates the implementation. A test that computes the expected value with the same algorithm proves nothing.
- The code is slow or has expensive side effects (real network calls, real databases), making hundreds of runs per test impractical. Test a [Pure Function](../pure-function/) core instead.
- You want to find crashes and security holes in a parser or binary format from the outside, with coverage guidance over hours of runs. That is [Fuzz Testing](../fuzz-testing/), which complements property-based tests.
- The team needs a regression safety net for legacy output first. [Characterization Test](../characterization-test/) or [Approval Testing](../approval-testing/) gets you there faster.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Finds edge cases nobody thought to write | Good properties are harder to think of than examples |
| Shrinking produces small, readable counterexamples | Random generation can miss narrow cases without well-designed generators |
| Tests express rules, which documents intent | Runs are slower than single examples |
| One property replaces many repetitive examples | Nondeterminism needs seed management to stay reproducible |
| Oracles and models make rewrites and refactorings safer | Custom generators for complex domain data take real effort |

The central tension is between breadth and precision. A property covers far more inputs than any example, but it says something weaker about each one: "the parts sum to the total" does not say what the parts are. Examples are precise and narrow. The strongest suites use both: a few examples that pin down the expected answers for typical cases, and a few properties that guard the rules across everything else.

## Implementation notes

- **Constrain generators to valid inputs.** Generate what the function accepts, and test rejection of invalid inputs separately. Filtering generated values after the fact (`.filter`) wastes runs if most are discarded.
- **Tune the distribution.** Small values and boundary values find most bugs; good libraries bias toward them, and you can add explicit edge cases.
- **Record the seed.** Print it on failure, and replay it in CI logs or locally. Many teams also keep each shrunk counterexample as a permanent example test.
- **Keep properties fast.** Hundreds of runs per property add up; keep the code under test in memory, without I/O.
- **Avoid restating the code.** If your property contains the same arithmetic as the implementation, look for an invariant, a round trip, or an oracle instead.
- **Try stateful testing for systems.** fast-check's `fc.commands` and Hypothesis's stateful testing generate sequences of operations against a model, which has found serious bugs in databases and distributed systems.
- **Check the tests themselves.** [Mutation Testing](../mutation-testing/) reveals properties that are too weak to notice real changes.
- **Properties are executable contracts.** They pair well with [Design by Contract](../design-by-contract/): preconditions become generator constraints, postconditions become properties.

## Known uses

- QuickCheck for Haskell, the original library, from Claessen and Hughes' 2000 paper.
- Quviq QuickCheck for Erlang has been used to test industrial systems; John Hughes and colleagues have published case studies, including one on the Dropbox file synchronization service.
- Hypothesis is the standard property-based testing library for Python, with shrinking and stateful testing.
- fast-check provides property-based testing for JavaScript and TypeScript and integrates with Vitest and Jest.
- jqwik (Java), FsCheck (.NET), ScalaCheck (Scala), and PropEr (Erlang) bring the approach to other platforms.

## Related patterns

- [Fuzz Testing](../fuzz-testing/): also generates inputs, but mostly malformed ones, usually coverage-guided, looking for crashes rather than checking stated rules.
- [Parameterized Test](../parameterized-test/): runs one test over a fixed table of hand-written examples; properties generate the table.
- [Mutation Testing](../mutation-testing/): evaluates whether tests, including properties, detect injected faults.
- [Characterization Test](../characterization-test/): records specific current outputs; an old implementation used as an oracle turns characterization into a property.
- [Approval Testing](../approval-testing/): verifies whole outputs against approved files, the opposite end of the precision scale.
- [Pure Function](../pure-function/): the easiest code to test with properties, because it is fast and deterministic.
- [Design by Contract](../design-by-contract/): contracts state the same kinds of rules that properties check.
- [Test-Driven Development](../test-driven-development/): properties can drive design as well as examples can.

## References and further reading

- Koen Claessen and John Hughes, "QuickCheck: A Lightweight Tool for Random Testing of Haskell Programs", *Proceedings of the Fifth ACM SIGPLAN International Conference on Functional Programming (ICFP)*, 2000. <https://doi.org/10.1145/351240.351266>
- John Hughes, "Experiences with QuickCheck: Testing the Hard Stuff and Staying Sane", in *A List of Successes That Can Change the World*, Springer, 2016.
- John Hughes, Benjamin C. Pierce, Thomas Arts, and Ulf Norell, "Mysteries of Dropbox: Property-Based Testing of a Distributed Synchronization Service", IEEE International Conference on Software Testing, Verification and Validation (ICST), 2016.
- Fred Hebert, *Property-Based Testing with PropEr, Erlang, and Elixir*, Pragmatic Bookshelf, 2019. <https://pragprog.com/titles/fhproper/property-based-testing-with-proper-erlang-and-elixir/>
- Scott Wlaschin, "Choosing properties for property-based testing", F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/property-based-testing-2/>
- David R. MacIver, "What is Property Based Testing?", Hypothesis. <https://hypothesis.works/articles/what-is-property-based-testing/>
- fast-check documentation. <https://fast-check.dev/>
- Hypothesis documentation. <https://hypothesis.readthedocs.io/>
- Wikipedia, "QuickCheck". <https://en.wikipedia.org/wiki/QuickCheck>
