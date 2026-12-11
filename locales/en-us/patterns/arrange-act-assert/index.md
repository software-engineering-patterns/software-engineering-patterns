---
title: Arrange-Act-Assert
slug: arrange-act-assert
category: testing
kind: pattern
summary: Lay out every test as three visible blocks, setting up the situation, doing the one thing under test, and checking the outcome, so any reader can see what is being tested at a glance.
aliases:
  - AAA
  - 3A
tags:
  - unit-testing
  - test-structure
  - readability
related:
  - given-when-then
  - four-phase-test
  - custom-assertion
  - test-data-builder
  - fresh-fixture
  - parameterized-test
  - test-driven-development
---

# Arrange-Act-Assert

## Summary

Arrange-Act-Assert (AAA) structures a test body as three blocks in a fixed order: arrange the objects and data the test needs, act by invoking the one behavior under test, and assert that the expected outcome happened. The blocks are separated visually, usually by a blank line, sometimes by comments. It is the most widely used layout for [unit tests](https://en.wikipedia.org/wiki/Unit_testing), because it makes the purpose of a test readable in seconds.

## Also known as

AAA, or "3A", the name Bill Wake used when he described the pattern in 2001.

## Intent

Make every test tell one short, predictable story, so that a reader can find the behavior under test, the preconditions it depends on, and the expectation it checks without reading the test line by line.

## Problem

Picture a test file for an inventory service that has grown over two years. One test receives stock, reserves some, checks availability, reserves again, checks the error, releases a reservation, and checks availability once more. Another test creates the inventory halfway down, after two assertions about a different object. A third calls the method under test inside an `assert.equal` argument, so the call and the check are one line, and the reader has to work out which part is the behavior and which part is the expectation.

When one of these tests fails in continuous integration, the person on call opens the file and sees a red line in the middle of 40 lines of interleaved setup, calls, and checks. Was the failure in the first reservation or the second? Is the state wrong because of the behavior under test or because of an earlier step? Nobody can tell without a debugger. Worse, nobody can tell what the test was *for*, so nobody knows whether the right fix is in the code or in the test.

The root cause is not bad code under test. It is tests with no consistent shape. Each one was written in whatever order occurred to its author, and each one does several things.

## Context and forces

- **Tests are read far more often than they are written.** They are read during code review, when they fail, and when someone wants to know how a class is meant to be used.
- **A test should check one behavior.** A test that exercises three behaviors fails for three reasons and documents none of them clearly.
- **Setup is often long; the action rarely is.** The interesting line is easy to lose among the preparation.
- **Consistency lowers the cost of reading.** If every test in a codebase has the same shape, a reader's eye goes straight to the middle block.
- **Some behaviors produce a value, some change state, some throw.** The structure must work for all three.
- **Ceremony is a cost too.** Mandatory comments and helper layers on a three-line test add noise.

## Solution

Write each test as three blocks, in this order, and keep them apart:

- **Arrange.** Create the [system under test](https://en.wikipedia.org/wiki/System_under_test) (SUT), its collaborators, and the input data. Put the SUT into the state that the scenario needs. Nothing here should be the thing you are testing.
- **Act.** Invoke the behavior under test, ideally in a single statement. Capture the return value, or the thrown error, in a variable.
- **Assert.** Check the outcome: the returned value, the new state of the SUT, or the interaction with a collaborator. Assert only on things that follow from the act.

A blank line between the blocks is usually enough. Comments such as `// Arrange` help when the blocks are long or when a team is learning the habit, and are noise when each block is one line.

The rules that make the pattern work are short. Each test has exactly one act. Assertions never come before the act (except guard assertions that check the arrangement, which belong at the end of the arrange block). And the act block contains no setup and no checks, so a reader can point at it and say "this is what the test is about".

## Structure

```mermaid
flowchart LR
    A["Arrange: build SUT, collaborators, inputs"] --> B["Act: call one behavior"]
    B --> C["Assert: check result, state, or interactions"]
```

The flow runs strictly left to right, once. If you find yourself wanting an arrow from Assert back to Act, you have two tests in one, and the cure is to split them. The arrange block can be as long as the scenario needs, though a long one is a hint to extract a builder or a fixture helper. The act block should be short enough to read in one glance.

## Example

The inventory service below tracks stock on hand and reservations for an online store. It takes a clock function so tests can control time.

```typescript
type Sku = string;

export class OutOfStockError extends Error {
  constructor(readonly sku: Sku, readonly requested: number, readonly available: number) {
    super(`Cannot reserve ${requested} of ${sku}; only ${available} available`);
    this.name = "OutOfStockError";
  }
}

export interface Reservation {
  id: string;
  sku: Sku;
  quantity: number;
  expiresAt: Date;
}

export class Inventory {
  private readonly onHand = new Map<Sku, number>();
  private readonly reserved = new Map<Sku, number>();
  private nextId = 1;

  constructor(private readonly now: () => Date, private readonly holdMinutes = 15) {}

  receive(sku: Sku, quantity: number): void {
    this.onHand.set(sku, (this.onHand.get(sku) ?? 0) + quantity);
  }

  available(sku: Sku): number {
    return (this.onHand.get(sku) ?? 0) - (this.reserved.get(sku) ?? 0);
  }

  reserve(sku: Sku, quantity: number): Reservation {
    const available = this.available(sku);
    if (quantity > available) throw new OutOfStockError(sku, quantity, available);
    this.reserved.set(sku, (this.reserved.get(sku) ?? 0) + quantity);
    const expiresAt = new Date(this.now().getTime() + this.holdMinutes * 60_000);
    return { id: `res-${this.nextId++}`, sku, quantity, expiresAt };
  }
}
```

Here is the kind of test the problem section described. It works, but it tests three behaviors and interleaves setup, actions, and checks:

```typescript
test("inventory works", () => {
  const inventory = new Inventory(() => new Date("2026-03-01T10:00:00Z"));
  inventory.receive("KETTLE-01", 10);
  assert.equal(inventory.reserve("KETTLE-01", 3).quantity, 3);
  assert.equal(inventory.available("KETTLE-01"), 7);
  assert.throws(() => inventory.reserve("KETTLE-01", 8));
  inventory.receive("KETTLE-01", 5);
  assert.equal(inventory.reserve("KETTLE-01", 8).expiresAt.toISOString(), "2026-03-01T10:15:00.000Z");
});
```

Split by behavior and laid out as Arrange-Act-Assert, the same coverage reads like a specification. The tests use Node's built-in test runner and strict assertions:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { Inventory, OutOfStockError } from "./inventory.js";

const tenAm = () => new Date("2026-03-01T10:00:00Z");

test("reserving stock reduces what is available", () => {
  // Arrange
  const inventory = new Inventory(tenAm);
  inventory.receive("KETTLE-01", 10);

  // Act
  inventory.reserve("KETTLE-01", 3);

  // Assert
  assert.equal(inventory.available("KETTLE-01"), 7);
});

test("a reservation expires after the hold period", () => {
  const inventory = new Inventory(tenAm, 15);
  inventory.receive("KETTLE-01", 10);

  const reservation = inventory.reserve("KETTLE-01", 1);

  assert.deepEqual(reservation.expiresAt, new Date("2026-03-01T10:15:00Z"));
});

test("reserving more than is available is rejected and changes nothing", () => {
  const inventory = new Inventory(tenAm);
  inventory.receive("KETTLE-01", 2);

  const act = () => inventory.reserve("KETTLE-01", 5);

  assert.throws(act, OutOfStockError);
  assert.equal(inventory.available("KETTLE-01"), 2);
});
```

Notice a few details. The first test uses comments because it is the first one in the file and sets the convention; the others rely on blank lines. The third test captures the act as a function, `act`, because `assert.throws` needs to call it; the act is still a single, named line. And the third test has two assertions. That is fine: both describe the one outcome of one act ("rejected and changes nothing"). The rule is one behavior per test, not one assertion per test.

When the arrange block grows, move it out rather than letting it swamp the act. A small helper keeps the scenario visible:

```typescript
function inventoryWith(stock: Record<Sku, number>): Inventory {
  const inventory = new Inventory(tenAm);
  for (const [sku, quantity] of Object.entries(stock)) inventory.receive(sku, quantity);
  return inventory;
}

test("reservations for one SKU do not affect another", () => {
  const inventory = inventoryWith({ "KETTLE-01": 4, "TEAPOT-02": 6 });

  inventory.reserve("KETTLE-01", 4);

  assert.equal(inventory.available("TEAPOT-02"), 6);
});
```

## When to use

- Almost every unit test and most integration tests written in an [xUnit](https://en.wikipedia.org/wiki/XUnit) style framework (Jest, Vitest, Mocha, node:test, JUnit, NUnit, pytest).
- Code review guidelines, where a shared shape gives reviewers something concrete to check ("where is the act?").
- Teams practicing [Test-Driven Development](../test-driven-development/), where writing the assert block first and working backward is a common habit.
- Tests that will be read as documentation of how an API is meant to be called.
- Refactoring a legacy test suite: splitting long tests along their act lines is a safe, mechanical first step.

## When to not use

- Scenarios that stakeholders outside the team must read or write. [Given-When-Then](../given-when-then/) uses the same three-part idea in domain language and fits that audience better.
- Tests that need explicit cleanup of external resources such as temporary files, database rows, or servers. Use [Four-Phase Test](../four-phase-test/), which adds a teardown phase, or rely on fixture hooks.
- Deliberately sequential workflow tests (an end-to-end checkout flow, for example) where the point is the sequence. Forcing them into one act hides the steps; name the steps instead.
- [Property-Based Testing](../property-based-testing/), where the "arrange" block is a generator and the shape is "for all inputs, this property holds".
- Snapshot or [Approval Testing](../approval-testing/), where the assert block is a single comparison against an approved file and the labels add little.

## Trade-offs

| Pros | Cons |
| --- | --- |
| A reader finds the behavior under test instantly | Encourages more, smaller tests, which some teams resist as duplication |
| Each test checks one behavior, so failures point at one cause | Shared setup gets copied between tests unless you extract helpers |
| A uniform shape makes code review faster | Labels on trivial tests are noise |
| Long arrange blocks become visible, which pushes you toward better fixtures | Multi-step workflows do not fit one act without contortion |
| Works with any test framework and needs no tools | Says nothing about cleanup, which some tests need |

The central tension is between readability and duplication. A single test that exercises a whole workflow is short in total lines and hard to read; ten Arrange-Act-Assert tests are longer in total and each one is easy. Usually the readable option wins, because tests are read when something is broken and the reader is in a hurry. Pay down the duplication with [Test Data Builder](../test-data-builder/), [Object Mother](../object-mother/), or small factory functions, not by merging tests back together.

## Implementation notes

- **One act, one line, when possible.** If the act takes several statements, ask whether the API is awkward to call. Sometimes the test is telling you something about the design.
- **Name the act's result.** `const reservation = inventory.reserve(...)` reads better than asserting on the call expression directly, and keeps act and assert separate.
- **Guard assertions belong to arrange.** A check that the arrangement is what you think (for example that a fixture file exists) goes at the end of the arrange block, so it is not mistaken for the outcome.
- **Several assertions are fine when they describe one outcome.** Checking both the thrown error and the unchanged state is one outcome. Checking two unrelated behaviors is two tests. A [Custom Assertion](../custom-assertion/) can bundle related checks under one meaningful name.
- **Keep the arrange block honest.** Prefer a [Fresh Fixture](../fresh-fixture/) per test; hidden shared setup in `beforeEach` makes the arrange block lie by omission.
- **Use the test name for the "why".** Name the test after the behavior and expectation ("rejects reservations beyond available stock"), so the three blocks only need to show the "how".
- **Linters can help.** Some lint rules flag tests with no assertions, or assertions in hooks; they catch the most common breakage of the pattern.
- **Inputs that vary belong in a table.** When several tests share an act and differ only in data, a [Parameterized Test](../parameterized-test/) keeps the structure and drops the copies.

## Known uses

- Bill Wake described the "3A" layout on his XP123 site in 2001, and it spread through the Extreme Programming community.
- Microsoft's .NET unit testing best practices recommend the Arrange, Act, Assert layout explicitly.
- Vladimir Khorikov's *Unit Testing Principles, Practices, and Patterns* uses AAA as the standard test structure throughout and discusses its variations.
- Many IDE test templates and code generators emit `// Arrange`, `// Act`, `// Assert` comments by default.

## Related patterns

- [Given-When-Then](../given-when-then/): the same three-part shape expressed in business language for behavior-driven scenarios.
- [Four-Phase Test](../four-phase-test/): Meszaros's formulation, which adds an explicit teardown phase after verification.
- [Custom Assertion](../custom-assertion/): keeps the assert block short and intention-revealing.
- [Test Data Builder](../test-data-builder/): keeps the arrange block short when objects are complex.
- [Fresh Fixture](../fresh-fixture/): gives each test its own arrangement so tests stay independent.
- [Parameterized Test](../parameterized-test/): reuses one arrange-act-assert body across many inputs.
- [Test-Driven Development](../test-driven-development/): the practice in which AAA tests are most often written, often assert first.

## References and further reading

- William C. Wake, "3A: Arrange, Act, Assert", XP123. <https://xp123.com/3a-arrange-act-assert/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. See "Four-Phase Test". <http://xunitpatterns.com/Four%20Phase%20Test.html>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020. <https://www.manning.com/books/unit-testing>
- Microsoft, "Best practices for writing unit tests", .NET documentation. <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002.
- Roy Osherove, *The Art of Unit Testing*, 2nd edition, Manning, 2013.
- Martin Fowler, "GivenWhenThen", martinfowler.com, 2013. <https://martinfowler.com/bliki/GivenWhenThen.html>
- Wikipedia, "Unit testing". <https://en.wikipedia.org/wiki/Unit_testing>
