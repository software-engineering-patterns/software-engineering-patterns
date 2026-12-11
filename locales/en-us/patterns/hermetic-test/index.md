---
title: Hermetic Test
slug: hermetic-test
category: testing
kind: pattern
summary: Make each test carry everything it depends on, so it gives the same result on any machine, at any time, in any order.
aliases:
  - Hermetic Testing
  - Self-Contained Test
tags:
  - determinism
  - isolation
  - reliability
  - continuous-integration
related:
  - flaky-test
  - test-double
  - fake-object
  - fresh-fixture
  - service-virtualization
  - test-pyramid
  - dependency-injection
  - shared-fixture
---

# Hermetic Test

## Summary

A hermetic test is sealed off from everything it does not explicitly set up: shared databases, live third-party services, the wall clock, the machine's time zone, network ports, files left behind by earlier runs, and other tests. Everything it needs, it creates, controls, and tears down itself. The result is a test that passes or fails because of the code, not because of the weather.

## Also known as

Hermetic testing; self-contained test. Google, which popularized the term, applies it at every scale, from a single unit test to a "hermetic server" stack started on one machine for a large test.

## Intent

Make test outcomes depend only on the code and the test itself, so that every failure is worth investigating and every pass can be trusted.

## Problem

A billing team has a job that emails customers the day before an invoice falls due. Its integration test runs against the shared staging database, calls the real customer-preferences service in the staging environment, reads the current time with `new Date()`, writes an audit file to `/tmp/reminders.csv`, and starts a stub HTTP server on port 8080.

On a developer's laptop in New York the test usually passes. In [continuous integration](https://en.wikipedia.org/wiki/Continuous_integration) (CI), which runs in UTC, it fails every evening after 7 p.m. local time, because "tomorrow" has already started in UTC. It fails whenever another team reloads staging data, whenever the preferences service is being deployed, and whenever two CI jobs land on the same machine and fight over port 8080. Sometimes it fails because yesterday's audit file is still in `/tmp` and the assertion reads stale lines. Each failure looks like the last: a red build, a rerun, a green build.

After a month the team has learned to ignore the test, which is worse than having no test, because the one day it fails for a real reason nobody will look. This is the [Flaky Test](../flaky-test/) anti-pattern, and non-hermetic dependencies are its most common cause.

## Context and forces

- **Shared state is convenient.** A staging database already has data, and a live service already works. Building controlled replacements takes effort.
- **Time, randomness, and the environment are hidden inputs.** Code that calls `Date.now()`, `Math.random()`, or reads `process.env` takes inputs the test does not see.
- **Parallelism multiplies interference.** Tests that share ports, files, or rows collide as soon as you run them concurrently.
- **Fidelity matters.** Replacing a real database with an in-memory map can hide bugs in SQL; replacing it with a real database in a container costs seconds.
- **Developers rerun red builds.** Once a suite is known to be flaky, real failures get rerun into green and shipped.
- **Determinism makes failures cheap.** A test that fails the same way every time can be debugged on a laptop; one that fails one run in fifty usually cannot.

## Solution

Treat every input to a test as something the test must declare and control. *Software Engineering at Google* puts it plainly: "All tests should strive to be hermetic: a test should contain all of the information necessary to set up, execute, and tear down its environment."

In practice, that means controlling five kinds of dependency:

- **Time and time zone.** Inject a clock and pass the time zone explicitly. Never let code under test read the system clock directly.
- **Randomness and identifiers.** Inject a seeded generator or an ID factory, so generated values are known in advance.
- **Data stores.** Give each test its own data: an in-memory [Fake Object](../fake-object/), a fresh schema, or a database in a disposable container. Never rely on data someone else loaded. This is a [Fresh Fixture](../fresh-fixture/) applied to infrastructure.
- **Network services.** Replace third-party and sibling services with a [Test Double](../test-double/), a local stub server, or [Service Virtualization](../service-virtualization/) running inside the test's own environment. Bind to an ephemeral port chosen by the operating system.
- **Filesystem and process state.** Write to a fresh temporary directory, set environment variables explicitly, and restore any global you touch.

The participants are:

- **Test**: declares every input and creates its own environment.
- **System under test**: receives its dependencies through constructors or parameters (see [Dependency Injection](../dependency-injection/)) instead of reaching for globals.
- **Controlled substitutes**: fixed clocks, seeded generators, fakes, local stubs, containers.
- **Teardown**: releases ports, deletes temporary files, and stops containers, even when the test fails.

## Structure

```mermaid
flowchart LR
    subgraph Sealed[Test environment, created and destroyed per test]
        Test[Test] --> SUT[System under test]
        SUT --> Clock[Fixed clock]
        SUT --> Store[Fake or containerized store]
        SUT --> Stub[Local stub on ephemeral port]
        SUT --> Tmp[Fresh temp directory]
    end
    SUT -. no access .-> Shared[(Shared staging database)]
    SUT -. no access .-> Live[Live third-party APIs]
    SUT -. no access .-> Wall[System clock and time zone]
```

Everything inside the box is created by the test and dies with it. The dotted lines are the dependencies a hermetic test refuses to have. Nothing outside the box can change the outcome, so the same code produces the same result on a laptop, in CI, and when run in parallel with a thousand other tests.

## Example

The fix starts in the production code. The reminder job receives its clock, time zone, data access, mailer, service URL, and output directory as parameters instead of finding them on its own.

```typescript
// src/reminders.ts
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface Clock { now(): Date }

export interface Invoice {
  id: string;
  customerId: string;
  email: string;
  amountCents: number;
  dueDate: string; // YYYY-MM-DD in the business time zone
}

export interface InvoiceRepository {
  findUnpaidDueOn(date: string): Promise<Invoice[]>;
}

export interface Mailer {
  send(message: { to: string; subject: string; body: string }): Promise<void>;
}

export interface ReminderDeps {
  clock: Clock;
  timeZone: string;
  invoices: InvoiceRepository;
  mailer: Mailer;
  preferencesBaseUrl: string;
  auditDir: string;
}

function localDate(instant: Date, timeZone: string): string {
  // The en-CA locale formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(instant);
}

function nextDay(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

export async function sendDueTomorrowReminders(deps: ReminderDeps): Promise<string[]> {
  const tomorrow = nextDay(localDate(deps.clock.now(), deps.timeZone));
  const sent: string[] = [];

  for (const invoice of await deps.invoices.findUnpaidDueOn(tomorrow)) {
    const url = new URL(`/customers/${invoice.customerId}/preferences`, deps.preferencesBaseUrl);
    const response = await fetch(url, { signal: AbortSignal.timeout(2_000) });
    if (!response.ok) throw new Error(`preferences lookup failed: HTTP ${response.status}`);
    const preferences = (await response.json()) as { emailReminders: boolean };
    if (!preferences.emailReminders) continue;

    await deps.mailer.send({
      to: invoice.email,
      subject: `Invoice ${invoice.id} is due tomorrow`,
      body: `Amount due: $${(invoice.amountCents / 100).toFixed(2)}`,
    });
    sent.push(invoice.id);
  }

  await writeFile(join(deps.auditDir, `reminders-${tomorrow}.csv`), sent.map((id) => `${id}\n`).join(""));
  return sent;
}
```

The test then builds a sealed environment: a fixed instant chosen to sit right on the UTC date boundary, an explicit time zone, an in-memory repository, a recording mailer, a local preferences stub on a port the operating system picks, and a private temporary directory. Cleanup is registered with `t.after`, so it runs even when an assertion fails.

```typescript
// test/reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sendDueTomorrowReminders, type Invoice, type Mailer } from "../src/reminders.js";

class RecordingMailer implements Mailer {
  readonly sent: { to: string; subject: string; body: string }[] = [];
  async send(message: { to: string; subject: string; body: string }) {
    this.sent.push(message);
  }
}

async function startPreferencesStub(optedOut: ReadonlySet<string>) {
  const server = createServer((request, response) => {
    const match = request.url?.match(/^\/customers\/([^/]+)\/preferences$/);
    if (!match) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ emailReminders: !optedOut.has(match[1]!) }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const invoice = (id: string, customerId: string, dueDate: string): Invoice => ({
  id, customerId, dueDate, email: `${customerId}@example.com`, amountCents: 12_500,
});

test("reminds opted-in customers whose invoices are due tomorrow in the business time zone", async (t) => {
  const invoices = [
    invoice("INV-1001", "cus-ana", "2026-03-31"),
    invoice("INV-1002", "cus-ben", "2026-03-31"), // opted out of reminders
    invoice("INV-1003", "cus-cara", "2026-04-01"), // due the day after tomorrow
  ];
  const mailer = new RecordingMailer();
  const preferences = await startPreferencesStub(new Set(["cus-ben"]));
  const auditDir = await mkdtemp(join(tmpdir(), "reminders-"));
  t.after(async () => {
    await preferences.close();
    await rm(auditDir, { recursive: true, force: true });
  });

  const sent = await sendDueTomorrowReminders({
    // 23:30 UTC is still 19:30 on March 30 in New York, so "tomorrow" is March 31.
    clock: { now: () => new Date("2026-03-30T23:30:00Z") },
    timeZone: "America/New_York",
    invoices: { findUnpaidDueOn: async (date) => invoices.filter((i) => i.dueDate === date) },
    mailer,
    preferencesBaseUrl: preferences.baseUrl,
    auditDir,
  });

  assert.deepEqual(sent, ["INV-1001"]);
  assert.deepEqual(mailer.sent, [{
    to: "cus-ana@example.com",
    subject: "Invoice INV-1001 is due tomorrow",
    body: "Amount due: $125.00",
  }]);
  assert.equal(await readFile(join(auditDir, "reminders-2026-03-31.csv"), "utf8"), "INV-1001\n");
});
```

This test gives the same answer on any machine, in any time zone, at any hour, with any number of copies running in parallel. The chosen instant also turns the old intermittent failure into a deterministic check: a version of the job that used UTC dates would compute April 1 and fail every time, not just in the evening.

The repository here is an in-memory fake, which is right for a fast test of the job's logic. The SQL behind the real `findUnpaidDueOn` deserves its own hermetic integration test against a database started in a container for that test run, which keeps fidelity without giving up isolation.

## When to use

- Every automated test in a suite that runs in continuous integration, as a default expectation.
- Tests that touch time, dates, time zones, randomness, or generated identifiers.
- Integration tests that need a database, message broker, or HTTP dependency; give each run its own instance.
- Suites you want to run in parallel or shard across machines.
- Any test that has ever been "fixed" by rerunning it.

## When to not use

- Post-deployment checks whose whole point is to exercise the real environment, such as a [Smoke Test](../smoke-test/) or synthetic monitoring. Keep them few, and keep them out of the merge gate.
- Exploratory or manual testing against a shared staging environment, where realism is the goal.
- Contract verification against a provider's real deployment, when you deliberately want to know whether today's version of a partner API still matches your expectations; run it on a schedule, not on every commit.
- When the cost of full isolation far exceeds the risk, for example spinning up a heavyweight dependency for a check that a well-tested fake covers adequately. Hermeticity is a goal to approximate, and the [Test Pyramid](../test-pyramid/) suggests where to spend fidelity.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Deterministic: failures reproduce on any machine | Setting up controlled dependencies takes effort and code |
| Safe to run in parallel and in any order | Fakes and stubs can drift from the real services they imitate |
| Failures point to code changes, not environment noise | Containers and per-test databases add seconds of startup |
| No dependency on shared environments that others can break | Can miss integration problems that only appear with real infrastructure |
| Forces explicit dependencies, which improves design | Requires production code to accept injected clocks, URLs, and paths |

The central tension is between isolation and fidelity. The more of the real world you seal out, the more deterministic the test becomes and the less it proves about the real world. The resolution is to be hermetic and realistic in different places: use the real database engine, but your own instance of it; use a real HTTP stack, but your own stub server; use real time-zone rules, but a fixed instant. Back that up with consumer-driven contract tests and a small number of deliberately non-hermetic checks after deployment.

## Implementation notes

- **Ban hidden inputs in code review.** Calls to `new Date()`, `Date.now()`, `Math.random()`, and `process.env` deep inside business logic are hermeticity bugs waiting to happen.
- **Use fake timers carefully.** Jest and Vitest can replace the global clock and timers; this helps with legacy code, but an injected clock is more explicit and survives refactoring.
- **Pin the time zone in CI anyway** (for example `TZ=UTC`) as a backstop, while making the code pass the zone explicitly.
- **Bind to port 0** and read back the assigned port; never hard-code ports in tests.
- **Create, do not clean.** Prefer a fresh temporary directory or schema per test over cleaning a shared one, which leaks state when cleanup fails. Compare [Fresh Fixture](../fresh-fixture/) and [Shared Fixture](../shared-fixture/).
- **Block the network in unit tests.** Some teams run tests in a sandbox or container without outbound network access, so an accidental live call fails loudly instead of intermittently.
- **Detect order dependence.** Run the suite in random order and in parallel regularly; failures that appear only then reveal leaked state.
- **Know the relatives.** Hermetic builds, as in Bazel, apply the same idea to compilation: the build declares all inputs and gets the same output everywhere.

## Known uses

- Google's guidance in *Software Engineering at Google* asks all tests to strive for hermeticity, and its continuous test platform historically admitted only hermetic tests.
- Google's "hermetic servers" approach runs an entire server stack on one machine with fake backends for end-to-end tests.
- Bazel enforces hermetic builds and sandboxed test execution.
- Testcontainers provides throwaway databases, brokers, and other services per test run for many languages, including Node.js.
- Jest, Vitest, and Sinon offer fake timers and clocks for controlling time in JavaScript tests.

## Related patterns

- [Flaky Test](../flaky-test/): the anti-pattern that hermetic tests prevent.
- [Test Double](../test-double/): the general tool for replacing a dependency; hermeticity is the goal that often calls for one.
- [Fake Object](../fake-object/): a working lightweight implementation, such as the in-memory repository in the example.
- [Fresh Fixture](../fresh-fixture/): isolation of test data within a test; hermeticity extends the idea to time, network, and environment.
- [Shared Fixture](../shared-fixture/): the opposite choice, trading isolation for setup speed.
- [Service Virtualization](../service-virtualization/): simulated network dependencies; hermetic when each test environment runs its own instance, not when teams share one.
- [Dependency Injection](../dependency-injection/): the design technique that makes clocks, stores, and services replaceable.
- [Test Pyramid](../test-pyramid/): hermetic tests at each layer keep the whole pyramid trustworthy.

## References and further reading

- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, chapter 11, "Testing Overview", by Adam Bender. <https://abseil.io/resources/swe-book/html/ch11.html>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, chapter 14, "Larger Testing", by Joseph Graves. <https://abseil.io/resources/swe-book/html/ch14.html>
- Chaitali Narla and Diego Salas, "Hermetic Servers", Google Testing Blog, 2012. <https://testing.googleblog.com/2012/10/hermetic-servers.html>
- Simon Stewart, "Test Sizes", Google Testing Blog, 2010. <https://testing.googleblog.com/2010/12/test-sizes.html>
- Martin Fowler, "Eradicating Non-Determinism in Tests", martinfowler.com, 2011. <https://martinfowler.com/articles/nonDeterminism.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007.
- Bazel documentation, "Hermeticity". <https://bazel.build/basics/hermeticity>
- Testcontainers. <https://testcontainers.com/>
