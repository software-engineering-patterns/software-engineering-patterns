---
title: Test-Driven Development
slug: test-driven-development
category: testing
kind: pattern
summary: Write a small failing test before the code that makes it pass, then clean up the design, in short repeated cycles.
aliases:
  - TDD
  - Test-First Development
  - Red-Green-Refactor
tags:
  - test-first
  - design
  - refactoring
  - extreme-programming
related:
  - behavior-driven-development
  - test-pyramid
  - arrange-act-assert
  - test-double
  - mutation-testing
  - characterization-test
  - keep-it-simple
  - continuous-integration
---

# Test-Driven Development

## Summary

Test-driven development (TDD) is a way of writing code in which you write a small automated test for the next bit of behavior, watch it fail, write just enough code to make it pass, and then improve the design while all tests stay green. You repeat this cycle every few minutes. The tests are a by-product; the main products are a design shaped by its use and the confidence to keep changing it.

## Also known as

TDD. Test-first development or test-first programming, the older name from [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming). Red-green-refactor, after the rhythm of the cycle.

## Intent

Drive the design of code from the outside, one concrete example at a time, so that every piece of behavior is specified by a test before it exists and the code can be [refactored](https://en.wikipedia.org/wiki/Code_refactoring) safely at any moment.

## Problem

A developer at an equipment rental company is asked to implement late fees: a 30-minute grace period, then $5 for each started hour, capped at $40 per day. She writes the whole function in one go, about forty lines with nested conditions for days and hours, and then writes a few tests afterward. The tests pass on the first run, which feels good and proves little: tests written after the code tend to confirm what the code does rather than what it should do. Two weeks later a customer who returned a pressure washer exactly 24 hours late is charged $40 plus $5 for a "started hour" of zero minutes. Fixing it is nerve-racking, because the function is hard to read and nobody is sure which of its branches the tests exercise.

The deeper problems are design and feedback. Code written before its tests often has hidden dependencies (it reads the system clock, it talks to the database), which makes it awkward to test at all. And a developer who writes forty lines between runs gets feedback on forty lines at once, which makes every mistake expensive to locate.

## Context and forces

- **Feedback gets more expensive with distance.** A mistake found seconds after you made it costs seconds; one found next week costs an afternoon.
- **Tests written after the fact are biased.** They tend to encode what the code happens to do, including its bugs.
- **Testability and good design overlap.** Code that is easy to call from a test usually has explicit inputs, few hidden dependencies, and a clear purpose.
- **Refactoring needs a safety net.** Without fast tests, people stop improving code because every change is a gamble.
- **Small steps feel slow.** Writing the test first, and the simplest code to pass it, looks like overhead to anyone measuring lines per hour.
- **Not everything is worth specifying up front.** Exploratory spikes, UI layout, and throwaway scripts change too fast for tests to pay off.

## Solution

Work in a tight loop with three steps, which Kent Beck described in *Test-Driven Development: By Example*:

1. **Red.** Write one small test for the next piece of behavior you want. Run it and watch it fail. A test you have never seen fail might not be testing anything.
2. **Green.** Write the simplest code that makes the test pass. Hard-coding the answer is allowed; the next test will force you to generalize.
3. **Refactor.** With all tests green, improve the design of both production and test code: remove duplication, name things well, extract functions. Run the tests after each change.

Beck's later summary, "Canon TDD", adds a step before the loop: keep a **test list** of the scenarios you expect to cover, pick one, and update the list as you learn. The participants are:

- **Test list**: a running to-do list of examples, ordered so each one forces a small, obvious step.
- **Test**: an executable example, usually in [Arrange-Act-Assert](../arrange-act-assert/) form, small enough to fail for exactly one reason.
- **Production code**: grows only in response to a failing test.
- **Test runner**: runs the whole suite in seconds, so you can run it after every change.

Two techniques make the green step easy. *Fake it*: return a constant that makes the test pass. *Triangulate*: add a second example that the constant cannot satisfy, which forces the real logic. When the implementation is obvious, just write it.

## Structure

```mermaid
stateDiagram-v2
    [*] --> PickTest: choose next item from test list
    PickTest --> Red: write a failing test
    Red --> Green: write the simplest code to pass
    Green --> Refactor: all tests pass
    Refactor --> Refactor: improve design, tests stay green
    Refactor --> PickTest: list not empty
    Refactor --> [*]: list empty
```

Each trip around the loop takes minutes. You are never more than one small step away from green, so when something breaks unexpectedly, the cause is in the last few lines you wrote. Refactoring happens continuously, in tiny moves, instead of in a dreaded "cleanup sprint".

## Example

Here is the late-fee function built with TDD. The test list at the start:

- Returned on time: no fee.
- Returned within the 30-minute grace period: no fee.
- 31 minutes late: one started hour, $5.
- 2 hours 10 minutes late: three started hours, $15.
- 9 hours late: capped at $40 for the day.
- 30 hours late: one full day plus six hours, $70.
- Exactly 24 hours late: $40, with no extra hour.

**Cycle 1, red.** The first test is trivial on purpose; it settles the function's name and signature.

```typescript
// test/late-fee.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { lateFeeCents } from "../src/late-fee.js";

const due = new Date("2026-03-02T17:00:00Z");
const minutesAfterDue = (minutes: number) => new Date(due.getTime() + minutes * 60_000);

test("no fee when returned on time", () => {
  assert.equal(lateFeeCents(due, due), 0);
});
```

**Cycle 1, green.** `export function lateFeeCents(dueAt: Date, returnedAt: Date): number { return 0; }` passes, and the grace-period test passes without changes, which is fine: it documents a rule.

**Cycles 2 and 3.** The 31-minute test fails. Faking it with `return 500` after a grace check passes. The 2h10m test triangulates and forces real arithmetic:

```typescript
// src/late-fee.ts, after cycle 3
export function lateFeeCents(dueAt: Date, returnedAt: Date): number {
  const lateMs = returnedAt.getTime() - dueAt.getTime();
  if (lateMs <= 30 * 60_000) return 0;
  return Math.ceil(lateMs / 3_600_000) * 500;
}
```

**Refactor.** The magic numbers are business rules that the rental desk wants to tune by store, so the refactoring step names them and turns them into a policy parameter with a default. All tests stay green.

**Cycles 4 to 6.** The 9-hour test fails (the code charges $45) and adds a cap. The 30-hour test fails (the cap applies to the whole period) and forces splitting the period into full days and a partial day. The exactly-24-hours test passes immediately with that design, which confirms the bug from the problem statement cannot happen. Here is the final code:

```typescript
// src/late-fee.ts
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export interface LateFeePolicy {
  graceMinutes: number;
  hourlyFeeCents: number;
  dailyCapCents: number;
}

export const STANDARD_POLICY: LateFeePolicy = {
  graceMinutes: 30,
  hourlyFeeCents: 500,
  dailyCapCents: 4_000,
};

export function lateFeeCents(
  dueAt: Date,
  returnedAt: Date,
  policy: LateFeePolicy = STANDARD_POLICY,
): number {
  const lateMs = returnedAt.getTime() - dueAt.getTime();
  if (lateMs <= policy.graceMinutes * MINUTE_MS) return 0;

  const fullDays = Math.floor(lateMs / DAY_MS);
  const startedHours = Math.ceil((lateMs % DAY_MS) / HOUR_MS);
  const partialDayFee = Math.min(startedHours * policy.hourlyFeeCents, policy.dailyCapCents);
  return fullDays * policy.dailyCapCents + partialDayFee;
}
```

And the tests that drove it, each added in its own cycle:

```typescript
test("no fee within the grace period", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(30)), 0);
});

test("charges one started hour just after the grace period", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(31)), 500);
});

test("charges every started hour", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(130)), 1_500);
});

test("caps the fee for a single day", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(9 * 60)), 4_000);
});

test("charges full days at the cap plus started hours", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(30 * 60)), 7_000);
});

test("exactly one day late is one capped day", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(24 * 60)), 4_000);
});

test("stores can configure their own policy", () => {
  const generous = { graceMinutes: 120, hourlyFeeCents: 300, dailyCapCents: 2_000 };
  assert.equal(lateFeeCents(due, minutesAfterDue(119), generous), 0);
  assert.equal(lateFeeCents(due, minutesAfterDue(121), generous), 900);
});
```

Notice the design pressure the tests applied. Because the first test had to call the function directly, the function takes `returnedAt` as a parameter instead of reading the clock, which keeps every test deterministic. Because the refactoring step happened while the code was small, the policy became data before anyone asked, and the final function is shorter than the untested forty-line original.

## When to use

- Business logic with clear rules and edge cases: pricing, scheduling, eligibility, calculations, state machines.
- Fixing a bug: write a failing test that reproduces it first, then fix it, and the bug cannot quietly return.
- Designing a new module's interface, when you want callers' needs to shape it.
- Code you expect to change often, where a fast safety net pays for itself many times over.
- Pair or ensemble programming, where the test list and the red-green rhythm keep a group aligned.

## When to not use

- Exploratory spikes whose purpose is to learn whether something is possible. Throw the spike away and test-drive the real version.
- Visual layout and styling, where the "right answer" is judged by eye. Visual snapshot tools or manual review fit better.
- Thin glue over a framework or external system with no logic of its own; an integration test is the more honest check.
- Untested legacy code you need to change today: start with [Characterization Test](../characterization-test/) runs to capture current behavior, then test-drive the new parts.
- As a ritual. If tests mirror every private method and break on each refactoring, you are testing the implementation, not driving behavior.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fast, precise feedback on every small change | Feels slower at first; the payoff comes later |
| Produces a thorough regression suite as a side effect | Tests coupled to implementation details become a drag on refactoring |
| Encourages small, decoupled, explicitly parameterized designs | Overuse of mocks can produce a design that exists only for tests |
| Makes refactoring routine and safe | Requires discipline and practice to keep steps small |
| Tests document behavior with runnable examples | Does not by itself ensure you built the right thing for users |

The central tension is between short-term speed and long-term changeability. TDD spends a little time on every step so that later changes are cheap; if the code will never change, that investment is wasted. A second tension lives inside the practice: tests should pin down behavior firmly enough to catch regressions, yet loosely enough not to resist refactoring. The 2014 "Is TDD Dead?" conversations between Kent Beck, Martin Fowler, and David Heinemeier Hansson are a good tour of where that balance goes wrong, especially through heavy mocking.

## Implementation notes

- **Keep the suite fast.** If the unit tests take more than a few seconds, the cycle breaks down. Keep I/O out of them; see the [Test Pyramid](../test-pyramid/).
- **Test behavior through public interfaces.** Tests that call private helpers resist refactoring.
- **Choose a school deliberately.** The "classicist" or Detroit style uses real collaborators where practical and checks state. The "mockist" or London style, described in Freeman and Pryce's *Growing Object-Oriented Software, Guided by Tests*, works outside in and uses a [Test Double](../test-double/) for each collaborator to discover interfaces. Both work; mixing them without thought does not.
- **Refactor test code too.** Duplicated setup becomes builders and helpers; unclear assertions become named ones.
- **Commit on green.** Small commits after each cycle make it easy to back out a wrong turn.
- **Check your tests occasionally.** [Mutation Testing](../mutation-testing/) shows whether the tests constrain the code as much as you think. TDD code usually scores well, because each line exists to pass a test.
- **Distinguish from BDD.** [Behavior-Driven Development](../behavior-driven-development/) grew out of TDD; it shifts the vocabulary from "tests" to "behavior" and adds collaboration with business stakeholders on examples. TDD is a programmer's design technique; BDD is a team's way of agreeing on what to build.

## Known uses

- Kent Beck popularized the practice through Extreme Programming in the late 1990s and wrote the canonical book in 2002.
- The xUnit family of frameworks (SUnit, JUnit, NUnit, and their descendants, including Node's built-in `node:test`) grew up alongside TDD.
- Steve Freeman and Nat Pryce described an outside-in, mock-driven variant built on years of practice in London.
- Many teams use TDD primarily for bug fixing: every defect gets a failing test before its fix, even where new features are not test-driven.

## Related patterns

- [Behavior-Driven Development](../behavior-driven-development/): an outgrowth of TDD focused on behavior and shared language with the business.
- [Test Pyramid](../test-pyramid/): TDD naturally fills its wide base with fast unit tests.
- [Arrange-Act-Assert](../arrange-act-assert/): the usual shape for each test written in the red step.
- [Test Double](../test-double/): isolates the unit under test, central to the mockist style.
- [Mutation Testing](../mutation-testing/): measures how well the resulting tests constrain the code.
- [Characterization Test](../characterization-test/): the starting point when code already exists without tests.
- [Keep It Simple](../keep-it-simple/): the green step's "simplest thing that could possibly work" applies it directly.
- [Continuous Integration](../continuous-integration/): relies on the fast, trustworthy suite that TDD produces.

## References and further reading

- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002. <https://www.informit.com/store/test-driven-development-by-example-9780321146533>
- Kent Beck, "Canon TDD", Software Design: Tidy First?, 2023. <https://newsletter.kentbeck.com/p/canon-tdd>
- Kent Beck with Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2nd edition, Addison-Wesley, 2004.
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <https://growing-object-oriented-software.com/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "TestDrivenDevelopment", martinfowler.com, 2023. <https://martinfowler.com/bliki/TestDrivenDevelopment.html>
- Martin Fowler, Kent Beck, and David Heinemeier Hansson, "Is TDD Dead?", martinfowler.com, 2014. <https://martinfowler.com/articles/is-tdd-dead/>
- Martin Fowler, "Mocks Aren't Stubs", martinfowler.com. <https://martinfowler.com/articles/mocksArentStubs.html>
- Wikipedia, "Test-driven development". <https://en.wikipedia.org/wiki/Test-driven_development>
