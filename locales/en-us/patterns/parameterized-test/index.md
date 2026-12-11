---
title: Parameterized Test
slug: parameterized-test
category: testing
kind: pattern
summary: Write one test body and run it against a table of inputs and expected outputs, so each new case is a row of data instead of a copy of the test.
aliases:
  - Table-Driven Test
  - Data-Driven Test
  - Tabular Test
tags:
  - unit-testing
  - test-design
  - duplication
  - boundary-values
related:
  - property-based-testing
  - custom-assertion
  - test-data-builder
  - four-phase-test
  - arrange-act-assert
  - approval-testing
  - dont-repeat-yourself
---

# Parameterized Test

## Summary

A Parameterized Test separates the logic of a test from the data it runs on. You write the setup, action, and verification once, and supply a table of cases, each with its inputs, its expected result, and a name. The test runner turns every row into its own reported test, so adding coverage for a new boundary is one line, and the table itself becomes a readable specification of the behavior.

## Also known as

Table-Driven Test (the usual name in the Go community), Data-Driven Test, Tabular Test. Gerard Meszaros describes Tabular Test as a variation of Parameterized Test in *xUnit Test Patterns*; in that variation, several rows share one test method and are reported together. Most modern runners report each row separately, which is the form this page recommends.

## Intent

Remove duplication between tests that differ only in their data, make the set of covered cases visible at a glance, and make adding a new case cheap enough that people actually do it.

## Problem

An online store promises delivery dates at checkout. The rule sounds simple: standard shipping takes three business days, express takes one, orders placed after the 2 p.m. cutoff are dispatched the next business day, and weekends and public holidays do not count. Customers notice immediately when the promise is wrong, so the team wants thorough tests.

The first tests are written one by one:

```typescript
it("delivers standard orders placed Monday morning on Thursday", () => {
  expect(estimateDelivery(new Date("2026-03-02T10:00:00Z"), "standard")).toBe("2026-03-05");
});

it("delivers standard orders placed Monday afternoon on Friday", () => {
  expect(estimateDelivery(new Date("2026-03-02T15:00:00Z"), "standard")).toBe("2026-03-06");
});

// ...eleven more, each a copy with two values changed
```

By the fourteenth copy, three problems show. First, the interesting information (the inputs and outputs) is buried in boilerplate, so a reviewer cannot see which combinations are covered and which are missing. Is there a test for an order placed exactly at 14:00? For a Saturday order? For a holiday on the dispatch day? Answering means reading every test. Second, when the function signature changes to take a warehouse time zone, fourteen tests need the same edit. Third, writing a new case costs enough that people stop doing it, so the boundary at exactly 14:00 never gets a test, and that is where the bug lives.

## Context and forces

- **Many cases, one behavior.** Boundary rules (cutoffs, thresholds, calendars, tax brackets) need many examples to pin down, and the examples differ only in data.
- **Coverage should be visible.** Reviewers need to see which cases exist and which are missing, ideally as a table.
- **Failures must be specific.** When one case breaks, the report must say which one, by a meaningful name, and the other cases must still run.
- **Duplication makes tests expensive to change.** Copy-pasted tests multiply the cost of every signature change.
- **Generic test bodies can become clever.** A shared body that branches on row data to decide what to check is harder to read than separate tests.
- **Examples are finite.** A table checks only the cases someone thought of.

## Solution

Split the test into two parts:

1. **A case table**: an array of plain records. Each row has a human-readable `name`, the inputs, and the expected output. Rows are data only, with no logic.
2. **A test body**: a function that takes one row, performs the [Four-Phase Test](../four-phase-test/) steps (set up, exercise, verify, tear down), and asserts the expected output.

Then let the framework (or a plain loop) register one test per row. Each row passes or fails independently, appears in the report by its name, and can often be run on its own.

The participants are:

- **Case table**: the rows, typed so that a missing field is a compile error.
- **Test body**: the shared logic, kept free of conditionals on row content.
- **Runner integration**: `it.each` in Vitest and Jest, `@ParameterizedTest` with sources in JUnit 5, `[TestCase]` in NUnit, `pytest.mark.parametrize`, or `t.Run` inside a loop in Go.
- **Case name**: a description that identifies the row in failure output, such as "standard, ordered Monday exactly at cutoff".

Choosing the rows is where the craft lies. Use [equivalence partitioning](https://en.wikipedia.org/wiki/Equivalence_partitioning) to find the groups of inputs that should behave alike, take one representative from each, and add [boundary values](https://en.wikipedia.org/wiki/Boundary-value_analysis) on both sides of every threshold: 13:59 and 14:00, not 10:00 and 16:00.

How it differs from its neighbors: [Property-Based Testing](../property-based-testing/) also runs one test body over many inputs, but a generator invents the inputs and the test checks a general property (for example, "the delivery date is never a weekend"). A parameterized test uses hand-picked examples with exact expected outputs. The two combine well: the table pins down the rules people care about, and properties search for the cases nobody thought of.

## Structure

```mermaid
flowchart LR
    T["Case table<br/>name, inputs, expected"] --> R["Runner<br/>it.each / loop"]
    R -->|row 1| B1["Test body"]
    R -->|row 2| B2["Test body"]
    R -->|row n| B3["Test body"]
    B1 --> S["System under test"]
    B2 --> S
    B3 --> S
    B1 --> Rep["Report: one result per named row"]
    B2 --> Rep
    B3 --> Rep
```

The runner reads the table and creates one test per row, passing the row to the same body. Each body calls the system under test with the row's inputs and checks the row's expected output. Results are reported per row, using the row's name, so a single failing case is easy to spot and rerun.

## Example

The function under test estimates a delivery date. It works in UTC to keep the example deterministic.

```typescript
// shipping/delivery.ts
export type Service = "standard" | "express";

const TRANSIT_BUSINESS_DAYS: Record<Service, number> = { standard: 3, express: 1 };
const CUTOFF_HOUR_UTC = 14;

const isoDay = (d: Date): string => d.toISOString().slice(0, 10);

function isBusinessDay(d: Date, holidays: ReadonlySet<string>): boolean {
  const weekday = d.getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(isoDay(d));
}

function nextDay(d: Date): Date {
  const next = new Date(d);
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

export function estimateDelivery(
  orderedAt: Date,
  service: Service,
  holidays: ReadonlySet<string> = new Set(),
): string {
  if (Number.isNaN(orderedAt.getTime())) throw new RangeError("Invalid order timestamp");

  let day = new Date(Date.UTC(orderedAt.getUTCFullYear(), orderedAt.getUTCMonth(), orderedAt.getUTCDate()));
  const missedCutoff = orderedAt.getUTCHours() >= CUTOFF_HOUR_UTC;
  if (missedCutoff || !isBusinessDay(day, holidays)) {
    do day = nextDay(day); while (!isBusinessDay(day, holidays));
  }

  for (let remaining = TRANSIT_BUSINESS_DAYS[service]; remaining > 0; ) {
    day = nextDay(day);
    if (isBusinessDay(day, holidays)) remaining--;
  }
  return isoDay(day);
}
```

The tests are a typed table and one body. Vitest's `it.each` interpolates `$name` from each row into the test title.

```typescript
// shipping/delivery.test.ts
import { describe, expect, it } from "vitest";
import { estimateDelivery, type Service } from "./delivery";

interface DeliveryCase {
  name: string;
  orderedAt: string; // ISO timestamp, UTC
  service: Service;
  holidays?: readonly string[];
  expected: string;
}

// 2026-03-02 is a Monday; 2026-05-25 is Memorial Day (a Monday).
const cases: readonly DeliveryCase[] = [
  { name: "standard, Monday morning", orderedAt: "2026-03-02T10:00:00Z", service: "standard", expected: "2026-03-05" },
  { name: "standard, one minute before cutoff", orderedAt: "2026-03-02T13:59:00Z", service: "standard", expected: "2026-03-05" },
  { name: "standard, exactly at cutoff", orderedAt: "2026-03-02T14:00:00Z", service: "standard", expected: "2026-03-06" },
  { name: "standard, Friday morning spans weekend", orderedAt: "2026-03-06T10:00:00Z", service: "standard", expected: "2026-03-11" },
  { name: "standard, Saturday order waits for Monday", orderedAt: "2026-03-07T09:00:00Z", service: "standard", expected: "2026-03-12" },
  { name: "express, Friday morning arrives Monday", orderedAt: "2026-03-06T10:00:00Z", service: "express", expected: "2026-03-09" },
  { name: "express, Friday after cutoff arrives Tuesday", orderedAt: "2026-03-06T16:30:00Z", service: "express", expected: "2026-03-10" },
  {
    name: "standard, holiday inside transit window",
    orderedAt: "2026-05-22T10:00:00Z", service: "standard", holidays: ["2026-05-25"], expected: "2026-05-28",
  },
  {
    name: "express, ordered on a holiday",
    orderedAt: "2026-05-25T08:00:00Z", service: "express", holidays: ["2026-05-25"], expected: "2026-05-27",
  },
];

describe("estimateDelivery", () => {
  it.each(cases)("$name", ({ orderedAt, service, holidays = [], expected }) => {
    const actual = estimateDelivery(new Date(orderedAt), service, new Set(holidays));
    expect(actual).toBe(expected);
  });

  it("rejects an invalid timestamp", () => {
    expect(() => estimateDelivery(new Date("not a date"), "standard")).toThrow(RangeError);
  });
});
```

The error case is a separate test on purpose. Folding it into the table would need an `expectError` flag and an `if` in the body, which is exactly the conditional test logic the pattern should avoid. If you have several error cases, give them their own table and their own body.

You do not need framework support. With Node's built-in runner, a loop does the same job, and this is how Go's table-driven tests look in spirit:

```typescript
// shipping/delivery.node.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateDelivery } from "./delivery";
import { cases } from "./delivery.cases";

for (const c of cases) {
  test(`estimateDelivery: ${c.name}`, () => {
    assert.equal(estimateDelivery(new Date(c.orderedAt), c.service, new Set(c.holidays ?? [])), c.expected);
  });
}
```

Here the table lives in its own module, `delivery.cases.ts`, which makes it easy to share between runners or to review with a product owner who cares about delivery promises but not about TypeScript.

## When to use

- One behavior needs many examples that differ only in inputs and expected outputs: calculations, parsers, validators, calendars, pricing and tax rules, state transition tables.
- You are covering boundaries and partitions systematically and want the coverage to be reviewable as a table.
- A bug report gives you a concrete failing input; adding it as a new row is the fastest regression test.
- Several near-identical tests already exist and keep needing the same edits.
- Non-programmers (analysts, product owners) should be able to read or suggest cases.

## When to not use

- The cases need different setup or different assertions. Separate tests are clearer than a body full of `if` statements.
- There are only one or two cases; a table adds ceremony without benefit.
- Each case is a distinct business scenario with its own story; named, individual tests (perhaps in [Given-When-Then](../given-when-then/) form) communicate better.
- You want to explore a huge input space rather than enumerate examples; use [Property-Based Testing](../property-based-testing/).
- The expected output is large and complex (a rendered report, a big JSON document); [Approval Testing](../approval-testing/) handles that better than hand-written expected values in a table.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Adding a case costs one row | The shared body is easy to overgeneralize with conditionals |
| Covered cases are visible and reviewable as a table | A failing row's stack trace points at the shared body, not the row |
| One place to update when the API changes | Long rows with many fields become hard to scan |
| Each row reports and fails independently | Tables encourage many similar cases over a few well-chosen ones |
| Works with any runner, even a plain loop | Only covers the examples someone thought to write down |

The central tension is between generality and clarity. The shared body is the whole point, but every time you widen it to accept one more kind of case (an optional flag, a different assertion, a special setup step), it gets harder to read and easier to get wrong. Keep the body boring and the rows dumb. When a new case does not fit, write a new test or a second table, rather than teaching the existing body a new trick.

## Implementation notes

- **Always name rows.** Index-based names ("case 7") make failures cryptic. Put the name first in each row so it doubles as documentation.
- **Type the table.** A typed interface for rows catches missing fields and typos at compile time.
- **Keep rows as data.** If rows contain closures or builder calls, keep them short and declarative. A [Test Data Builder](../test-data-builder/) with one or two overrides per row works well for complex inputs; build the object inside the body from the row's overrides so each row gets a fresh object.
- **Avoid shared mutable state.** Rows that share an object can leak changes into each other, and some runners execute rows concurrently.
- **Use a cross product sparingly.** `describe.each` over one table and `it.each` over another multiplies cases quickly. A [combinatorial explosion](https://en.wikipedia.org/wiki/Combinatorial_explosion) of slow tests helps nobody; choose pairs deliberately.
- **Use a custom assertion for rich results.** If the verification needs several checks, a [Custom Assertion](../custom-assertion/) keeps the body short and the failure message specific to the row.
- **Sort and group rows.** Group by partition (before cutoff, after cutoff, weekend, holiday) so gaps are visible.
- **Check that rows can fail.** When adding a batch of rows, temporarily break the implementation and confirm the expected rows fail; it catches tables that test less than they appear to.

## Known uses

- JUnit 5 provides `@ParameterizedTest` with sources such as `@ValueSource`, `@CsvSource`, and `@MethodSource`.
- Go's standard `testing` package has no special syntax, and the community idiom is a slice of structs iterated with `t.Run`, documented on the Go wiki as table-driven tests.
- pytest offers `@pytest.mark.parametrize`; NUnit offers `[TestCase]` and `[TestCaseSource]`; xUnit.net offers `[Theory]` with `[InlineData]`.
- Jest and Vitest provide `it.each` and `describe.each`, with both array and tagged-template table syntax.
- GoogleTest supports value-parameterized tests through `TEST_P` and `INSTANTIATE_TEST_SUITE_P`.

## Related patterns

- [Property-Based Testing](../property-based-testing/): generated inputs and general properties instead of hand-picked rows and exact outputs.
- [Custom Assertion](../custom-assertion/): keeps the shared body's verification short and its failures descriptive.
- [Test Data Builder](../test-data-builder/): lets each row state only the overrides that make it special.
- [Four-Phase Test](../four-phase-test/): the structure the shared body follows for every row.
- [Arrange-Act-Assert](../arrange-act-assert/): the same structure in the more common vocabulary.
- [Approval Testing](../approval-testing/): the better fit when expected outputs are too large to write in a table.
- [Don't Repeat Yourself](../dont-repeat-yourself/): the principle the pattern applies to test code, within limits.

## References and further reading

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Parameterized Test and its Tabular Test and Loop-Driven Test variations. <http://xunitpatterns.com/Parameterized%20Test.html>
- Go wiki, "TableDrivenTests". <https://go.dev/wiki/TableDrivenTests>
- Dave Cheney, "Prefer table driven tests", 2019. <https://dave.cheney.net/2019/05/07/prefer-table-driven-tests>
- JUnit 5 User Guide, "Parameterized Tests". <https://junit.org/junit5/docs/current/user-guide/>
- Vitest API reference, `test.each` and `describe.each`. <https://vitest.dev/api/>
- pytest documentation, "How to parametrize fixtures and test functions". <https://docs.pytest.org/en/stable/how-to/parametrize.html>
- Node.js documentation, "Test runner". <https://nodejs.org/api/test.html>
- Wikipedia, "Data-driven testing". <https://en.wikipedia.org/wiki/Data-driven_testing>
