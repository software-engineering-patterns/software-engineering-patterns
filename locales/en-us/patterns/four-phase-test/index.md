---
title: Four-Phase Test
slug: four-phase-test
category: testing
kind: pattern
summary: Structure every test as setup, exercise, verify, and teardown, so the fixture is built and destroyed deliberately and each test leaves the world exactly as it found it.
aliases:
  - Setup-Exercise-Verify-Teardown
tags:
  - unit-testing
  - xunit
  - test-structure
  - test-fixture
related:
  - arrange-act-assert
  - given-when-then
  - fresh-fixture
  - shared-fixture
  - hermetic-test
  - flaky-test
  - test-double
---

# Four-Phase Test

## Summary

A Four-Phase Test runs in four distinct phases: **setup** builds the [test fixture](https://en.wikipedia.org/wiki/Test_fixture) (everything the test needs), **exercise** interacts with the system under test, **verify** checks the outcome, and **teardown** puts the world back the way it was. Gerard Meszaros named it in *xUnit Test Patterns* as the basic shape of every test in the xUnit family. Its distinctive contribution, compared to [Arrange-Act-Assert](../arrange-act-assert/), is that cleanup is a first-class phase rather than an afterthought.

## Also known as

Setup-Exercise-Verify-Teardown. In everyday conversation people often call it Arrange-Act-Assert, which covers the first three phases.

## Intent

Make each test independent and repeatable by giving it a clear lifecycle: build exactly the fixture the test needs, use it once, check the result, and release every resource the fixture acquired, whether the test passed or failed.

## Problem

An order service has a nightly job that writes the previous day's orders to a CSV file for the finance team. Its tests write real files, because the interesting bugs are in file handling: partial writes, wrong names, stale temporary files. The first tests were written quickly. Each one writes into `./tmp/exports`, reads the file back, and asserts.

Within a month the suite has problems. A test that checks "no file is written for a day with no orders" fails on one developer's machine and passes on another, because a file from an earlier test run is still sitting in the directory. Two tests that write `orders-2026-03-01.csv` pass alone and fail when the runner executes files in parallel. A test that fails halfway leaves a `.tmp` file behind, and the next run's assertion about the directory contents fails too, so one real bug shows up as three red tests. The CI agents slowly fill with junk.

The tests had setup, an action, and assertions. What they lacked was the fourth phase: nobody owned the cleanup, so every test leaked state into the next one. These are [Flaky Tests](../flaky-test/), and the cause is structural.

## Context and forces

- **Tests must be independent.** A test's result should not depend on which tests ran before it, or in parallel with it.
- **Some fixtures outlive the test.** Files, database rows, open sockets, child processes, timers, and environment variables are not garbage collected when the test function returns.
- **Failures interrupt the flow.** A failed assertion throws, so cleanup code placed after it never runs unless it is protected.
- **Setup is expensive.** Creating a database or starting a server per test is slow, which tempts people to share fixtures and skip cleanup.
- **Readers want the point of the test.** Cleanup code mixed into the middle of a test hides the behavior under test.
- **Pure in-memory tests need no teardown.** Forcing the phase where there is nothing to release adds noise.

## Solution

Give every test four phases, in this order:

1. **Setup.** Build the fixture: the system under test (SUT), its collaborators (real objects or a [Test Double](../test-double/)), the input data, and any external resources. Register how each resource will be released as soon as it is acquired.
2. **Exercise.** Interact with the SUT to trigger the behavior under test, usually with one call.
3. **Verify.** Check the outcome: return values, new state, side effects on resources, or calls made to collaborators.
4. **Teardown.** Release what setup acquired: delete files and directories, roll back transactions, close connections, stop servers, restore globals and clocks. Teardown runs whether verify passed or failed.

Meszaros catalogs several ways to implement setup and teardown. Setup can be *in-line* (in the test body), *delegated* (to creation helpers the test calls), or *implicit* (in a framework hook such as `beforeEach`). Teardown can be *garbage-collected* (nothing to do, the default for in-memory objects), *in-line* (a `try`/`finally` in the test), *implicit* (an `afterEach` hook), or *automated* (a registry that releases every resource created during the test). The pattern does not prescribe which; it prescribes that each phase exists and is clearly separated.

The participants are:

- **Test method**: owns the four phases and their order.
- **Fixture**: everything setup creates, including external resources.
- **System under test**: the object or component whose behavior is checked.
- **Test runner**: calls hooks, catches failures, and guarantees teardown hooks run.

## Structure

```mermaid
sequenceDiagram
    participant Runner as Test runner
    participant Test as Test method
    participant Fixture as Fixture (files, DB, server)
    participant SUT as System under test
    Runner->>Test: run
    Test->>Fixture: setup: create resources, register cleanup
    Test->>SUT: exercise: invoke behavior
    SUT->>Fixture: reads and writes
    Test->>SUT: verify: inspect result and state
    Test->>Fixture: verify: inspect side effects
    Runner->>Fixture: teardown: release resources (always, even on failure)
```

The runner is in charge of the last arrow. That is the key structural point: teardown must not depend on the test body reaching its final line, so it belongs in a `finally` block or a hook that the runner calls whatever happened.

## Example

Here is the export job. It writes to a temporary file and renames it, so readers never see a half-written CSV.

```typescript
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export interface Order {
  id: string;
  placedAt: Date;
  customerEmail: string;
  totalCents: number;
}

export class DailyOrderExport {
  constructor(private readonly outputDir: string) {}

  async export(day: string, orders: readonly Order[]): Promise<string | undefined> {
    const rows = orders
      .filter((o) => o.placedAt.toISOString().startsWith(day))
      .map((o) => [o.id, o.placedAt.toISOString(), o.customerEmail, (o.totalCents / 100).toFixed(2)].join(","));
    if (rows.length === 0) return undefined;

    await mkdir(this.outputDir, { recursive: true });
    const target = path.join(this.outputDir, `orders-${day}.csv`);
    const temp = `${target}.tmp`;
    await writeFile(temp, ["id,placed_at,email,total", ...rows].join("\n") + "\n", "utf8");
    await rename(temp, target);
    return target;
  }
}
```

The tests give each case its own temporary directory, and register its removal at the moment it is created. Node's test runner calls `t.after` callbacks when the test finishes, pass or fail:

```typescript
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DailyOrderExport, type Order } from "./daily-order-export.js";

// Delegated setup with automated teardown: whoever creates the directory schedules its removal.
async function tempExportDir(t: TestContext): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "order-export-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

const order = (id: string, placedAt: string, totalCents: number): Order => ({
  id,
  placedAt: new Date(placedAt),
  customerEmail: `${id}@example.com`,
  totalCents,
});

test("exports only the requested day's orders", async (t) => {
  // Setup
  const dir = await tempExportDir(t);
  const exporter = new DailyOrderExport(dir);
  const orders = [
    order("ord-1", "2026-03-01T09:15:00Z", 4_999),
    order("ord-2", "2026-03-02T00:05:00Z", 1_250),
    order("ord-3", "2026-03-01T23:59:00Z", 300),
  ];

  // Exercise
  const file = await exporter.export("2026-03-01", orders);

  // Verify
  assert.ok(file);
  const lines = (await readFile(file, "utf8")).trimEnd().split("\n");
  assert.deepEqual(lines, [
    "id,placed_at,email,total",
    "ord-1,2026-03-01T09:15:00.000Z,ord-1@example.com,49.99",
    "ord-3,2026-03-01T23:59:00.000Z,ord-3@example.com,3.00",
  ]);
  assert.deepEqual(await readdir(dir), ["orders-2026-03-01.csv"]); // no stray .tmp file

  // Teardown: handled by t.after, registered during setup
});

test("writes nothing for a day with no orders", async (t) => {
  const dir = await tempExportDir(t);
  const exporter = new DailyOrderExport(dir);

  const file = await exporter.export("2026-03-05", [order("ord-1", "2026-03-01T09:15:00Z", 4_999)]);

  assert.equal(file, undefined);
  assert.deepEqual(await readdir(dir), []);
});
```

The second test is the one that was flaky before. It now passes on every machine and in any order, because its directory is new and empty and is removed afterward. The phase comments appear in the first test only; the blank lines carry the structure in the second.

When a framework hook is not available, or when one test owns an unusual resource, in-line teardown with `try`/`finally` is the plain alternative:

```typescript
test("export can be re-run for the same day", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "order-export-"));
  try {
    const exporter = new DailyOrderExport(dir);
    const orders = [order("ord-1", "2026-03-01T09:15:00Z", 4_999)];
    await exporter.export("2026-03-01", orders);

    const file = await exporter.export("2026-03-01", orders);

    assert.ok(file);
    assert.equal((await readFile(file, "utf8")).split("\n").length, 3); // header, one row, trailing newline
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
```

This one has a step in setup that calls the SUT (the first export). That is deliberate: the first run is part of the context, the second run is the behavior under test. Keep such setup calls clearly above the blank line that starts the exercise phase.

## When to use

- Tests that touch anything outside the process heap: files, databases, queues, ports, environment variables, global singletons, fake timers.
- Integration tests against real infrastructure, where a leaked row or container affects later tests.
- Suites that run in parallel or in random order, where independence is a requirement rather than a nicety.
- Any xUnit-style suite, as the shared vocabulary for discussing where setup and cleanup code belongs.
- Teams fighting [Flaky Tests](../flaky-test/) whose root cause is leftover state.

## When to not use

- Pure in-memory unit tests. The teardown phase is garbage collection; writing it out adds nothing. [Arrange-Act-Assert](../arrange-act-assert/) is the same pattern minus the empty phase.
- Business-facing scenarios. [Given-When-Then](../given-when-then/) speaks the reader's language; cleanup belongs in hooks behind the steps.
- When the environment is disposable as a whole, for example a container per test job that is destroyed afterward. Per-test teardown may still help independence, but per-run cleanup is free.
- When a [Shared Fixture](../shared-fixture/) is unavoidably expensive (a seeded reference database, say) and is designed to be read-only. Tearing it down per test would defeat its purpose; tear it down once per suite.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Tests are independent and repeatable in any order | Teardown code is extra code to write, review, and get right |
| Failures do not leak state into later tests | Per-test setup and teardown of external resources can be slow |
| Clear vocabulary for where each kind of code goes | Implicit setup and teardown in hooks hides context from the reader |
| Resource leaks on CI machines disappear | Teardown that itself fails can mask the original test failure |
| Fits every xUnit framework and its lifecycle hooks | Over-applied to in-memory tests, it adds ceremony |

The central tension is between isolation and speed. A [Fresh Fixture](../fresh-fixture/) built and destroyed for every test gives the strongest isolation, and for files or in-memory fakes it is cheap. For databases and servers it can dominate the suite's run time, which pushes teams toward shared fixtures, which reintroduce coupling between tests. A good middle path is to share the expensive, immutable part (a database server) and give each test a fresh, cheap slice of it (a transaction rolled back in teardown, or a unique schema or key prefix).

## Implementation notes

- **Register cleanup at acquisition.** The safest place to schedule teardown is the line right after the resource is created, as `tempExportDir` does. It cannot be forgotten, and it runs even if a later setup step throws.
- **Tear down in reverse order.** Resources often depend on each other (a server uses a database). Release them last-in, first-out. Many frameworks run `after` callbacks in reverse registration order for you; check yours.
- **Make teardown robust.** Use `force: true` and similar options so that cleanup of a resource that was never fully created does not throw and hide the real failure.
- **Restore global state.** Environment variables, the system clock, module-level singletons, and fake timers are external resources too. Restore them in teardown, or better, inject them so there is nothing global to restore.
- **Prefer transactions for databases.** Start a transaction in setup and roll it back in teardown. It is fast and leaves nothing behind, with the caveat that code committing its own transactions defeats it.
- **Keep setup visible.** Implicit setup in `beforeEach` saves lines and costs readability. Delegated setup (a named helper the test calls) is usually the better compromise.
- **Make tests hermetic where you can.** A [Hermetic Test](../hermetic-test/) depends on nothing outside its own fixture, which makes the teardown phase small and sure.

## Known uses

- Gerard Meszaros named Four-Phase Test in *xUnit Test Patterns* (2007) as the canonical structure of xUnit tests.
- JUnit's `@BeforeEach` and `@AfterEach`, NUnit's `[SetUp]` and `[TearDown]`, and Python's `unittest` `setUp` and `tearDown` methods give the setup and teardown phases a dedicated place.
- pytest fixtures with `yield` put setup before the `yield` and teardown after it, and run the teardown even when the test fails.
- Node's built-in test runner offers `before`, `beforeEach`, `after`, and `afterEach` hooks plus per-test `t.after`; Jest and Vitest offer the same hook names.

## Related patterns

- [Arrange-Act-Assert](../arrange-act-assert/): the three-phase version; Four-Phase Test adds explicit teardown.
- [Given-When-Then](../given-when-then/): the same flow phrased for business readers, with teardown in hooks.
- [Fresh Fixture](../fresh-fixture/): a setup strategy that builds a new fixture for each test, which makes teardown simple.
- [Shared Fixture](../shared-fixture/): a setup strategy that reuses a fixture across tests, which makes teardown and isolation harder.
- [Hermetic Test](../hermetic-test/): keeps the fixture self-contained so setup and teardown are fully under the test's control.
- [Test Double](../test-double/): often created in setup to replace collaborators that would otherwise need real teardown.
- [Flaky Test](../flaky-test/): the anti-pattern that missing or unreliable teardown frequently causes.

## References and further reading

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <http://xunitpatterns.com/>
- Gerard Meszaros, "Four Phase Test", xunitpatterns.com. <http://xunitpatterns.com/Four%20Phase%20Test.html>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002.
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020. <https://www.manning.com/books/unit-testing>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020. See the chapters on testing.
- Node.js documentation, "Test runner". <https://nodejs.org/api/test.html>
- Wikipedia, "Test fixture". <https://en.wikipedia.org/wiki/Test_fixture>
- Wikipedia, "xUnit". <https://en.wikipedia.org/wiki/XUnit>
