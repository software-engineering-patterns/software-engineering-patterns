---
title: Flaky Test
slug: flaky-test
category: anti-patterns
kind: anti-pattern
summary: An automated test that passes or fails on the same code, depending on timing, ordering, or environment rather than on whether the code is correct.
aliases:
  - Nondeterministic Test
  - Erratic Test
  - Intermittent Test
tags:
  - testing
  - nondeterminism
  - continuous-integration
  - concurrency
related:
  - fragile-test
  - ice-cream-cone
  - hermetic-test
  - fresh-fixture
  - shared-fixture
  - shared-mutable-state
  - test-double
  - busy-waiting
---

# Flaky Test

## Summary

A flaky test is one that can both pass and fail against exactly the same code. Its result depends on something the test does not control: how long an asynchronous operation takes, which tests ran before it, what time it is, what a remote service returns, or how threads happen to interleave. A single flaky test is an annoyance; a suite full of them destroys the main thing tests are for, which is a trustworthy signal that a change broke something.

## Also known as

Nondeterministic Test, Intermittent Test. Gerard Meszaros catalogs the wider family as the Erratic Test smell in *xUnit Test Patterns*, with causes such as Interacting Tests, Resource Leakage, Resource Optimism, Unrepeatable Test, Test Run War, and Nondeterministic Test. People also say a test "flakes" or is "flappy".

Do not confuse flaky with [Fragile Test](../fragile-test/). A fragile test fails every time after an unrelated change to the code; it is deterministic but coupled to the wrong things. A flaky test fails some of the time with no change at all.

## Symptoms

- **"Just rerun it."** The standard reaction to a red build is to press retry, and it usually goes green.
- **Retry annotations and settings.** The suite configures automatic reruns (`retries: 3` in Playwright, `jest.retryTimes` in Jest, a `@Flaky` annotation) and nobody remembers why.
- **Passes locally, fails in CI (continuous integration).** Or the reverse. The CI machine is slower, has more cores, runs tests in parallel, or sits in another time zone.
- **Fails only in the full suite.** The test passes alone and fails when run after a particular other test, or passes alone and fails when run in a different order.
- **Time-of-day failures.** Tests that break near midnight, at month end, on February 29, or on the day daylight saving time changes.
- **`sleep` calls in tests.** Fixed waits such as `await delay(500)` that someone raised to 2000 "because CI is slow".
- **A quarantine list that only grows.** Tests are disabled "temporarily" and never return.

## Causes

The first large empirical study of the problem, by Luo, Hariri, Eloussi, and Marinov (2014), examined fixes for flaky tests across 51 open-source projects. Of the commits they could classify, 45% were **async wait** problems, 20% were **concurrency** problems, and 12% were **test order dependency**. The rest came from resource leaks, network, time, I/O, randomness, floating-point arithmetic, and unordered collections. Fowler's "Eradicating Non-Determinism in Tests" groups the causes similarly:

- **Asynchronous behavior.** The test starts work that finishes later (a message handler, a debounce, a background job) and then checks the result after a fixed sleep. On a fast machine the sleep is long enough; on a busy CI runner it is not. Polling with a fixed delay is a test-side form of [Busy Waiting](../busy-waiting/).
- **Lack of isolation.** Tests share a database, a file, a port, a cache, or a module-level variable. One test leaves data behind that changes another's outcome. Meszaros calls this a [Shared Fixture](../shared-fixture/) problem; in code it is usually [Shared Mutable State](../shared-mutable-state/).
- **Concurrency in the system under test.** A real [race condition](https://en.wikipedia.org/wiki/Race_condition) in production code shows up only occasionally. Here the flakiness is the test doing its job badly but honestly.
- **Time.** Calls to the system clock, time zones, and calendar edge cases.
- **Remote services.** Tests that call a real payment sandbox, a shared staging service, or the public internet inherit every outage and slowdown of those systems.
- **Unspecified ordering.** Assertions that assume an order the code never promised, for example rows from a SQL query without `ORDER BY`, or results gathered from parallel tasks.
- **Randomness.** Random test data without a fixed seed, so a rare value triggers a failure once a month.
- **Resource leaks.** Unclosed connections or timers that eventually exhaust a pool, so later tests fail.

Luo et al. also found that most flaky tests (78%) were flaky from the moment they were written, which suggests the fix starts in how tests are written, not only in how old ones are repaired.

## Consequences

- **Lost signal.** John Micco reported on the Google Testing Blog in 2016 that about 1.5% of all test runs at Google gave a flaky result, that almost 16% of tests had some level of flakiness, and that about 84% of observed pass-to-fail transitions in post-submit testing involved a flaky test. When most red is noise, people learn to ignore red.
- **Hidden real bugs.** If the root cause is a race in production code, ignoring the test means ignoring a production bug. Jeff Listfield makes this point in "Where do our flaky tests come from?" (2017).
- **Wasted time.** Engineers debug failures that have nothing to do with their change, and pipelines spend compute on reruns.
- **Slower delivery.** Merges queue behind retries, and teams add manual approval steps because they no longer trust automation.
- **Coverage decay.** Quarantined and deleted tests take their coverage with them, often for the riskiest, most concurrent parts of the system.

## Example

A reminder service schedules an email 24 hours before an appointment. The tests below were written quickly and pass most of the time.

```typescript
// reminders.ts
export interface Appointment { id: string; patientEmail: string; startsAt: Date }
export interface Mailer { send(to: string, subject: string): Promise<void> }

export const scheduled: Appointment[] = []; // module-level store

export class ReminderService {
  constructor(private readonly mailer: Mailer) {}

  book(appt: Appointment): void {
    scheduled.push(appt);
    // Fire-and-forget: the caller cannot wait for this.
    void this.mailer.send(appt.patientEmail, "Appointment booked");
  }

  due(): Appointment[] {
    const cutoff = Date.now() + 24 * 60 * 60 * 1000;
    return scheduled.filter((a) => a.startsAt.getTime() <= cutoff);
  }
}
```

```typescript
// reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ReminderService, scheduled, type Mailer } from "./reminders.js";

const sent: string[] = [];
const slowMailer: Mailer = {
  async send(to) {
    await new Promise((r) => setTimeout(r, Math.random() * 80)); // simulated SMTP latency
    sent.push(to);
  },
};

test("booking sends a confirmation", async () => {
  new ReminderService(slowMailer).book({ id: "a1", patientEmail: "ana@example.test", startsAt: new Date("2030-01-01T09:00:00Z") });
  await new Promise((r) => setTimeout(r, 50)); // usually long enough
  assert.deepEqual(sent, ["ana@example.test"]);
});

test("appointment tomorrow morning is due", () => {
  const tomorrow9am = new Date();
  tomorrow9am.setDate(tomorrow9am.getDate() + 1);
  tomorrow9am.setHours(9, 0, 0, 0);
  const svc = new ReminderService(slowMailer);
  svc.book({ id: "b2", patientEmail: "ben@example.test", startsAt: tomorrow9am });
  assert.equal(svc.due().length, 1);
});
```

Count the ways this can flake:

1. The first test waits 50 ms for a send that takes up to 80 ms. It passes roughly 60% of the time, more on a fast laptop where people write it, less on CI.
2. The second test is due only if 9:00 tomorrow is within 24 hours of now, which holds after 9:00 today and fails before it. It passes in the afternoon and fails in a morning CI run, and in a different time zone the boundary moves.
3. `scheduled` is shared by every test in the process. Run the first test before the second and `due()` sees both appointments; the 2030 one is not due, so the count still happens to be 1, until someone adds a third test that books a near appointment.
4. The late `send` from the second test lands in `sent` while another test is asserting on it.

## Refactored solution

The cure is to make every source of nondeterminism an explicit input the test controls. Fowler's advice and the Luo et al. fix data agree: wait for a condition rather than for a duration, inject time, isolate state, and replace remote services with [Test Doubles](../test-double/).

```typescript
// reminders.ts
export interface Appointment { id: string; patientEmail: string; startsAt: Date }
export interface Mailer { send(to: string, subject: string): Promise<void> }
export interface Clock { now(): Date }
export interface AppointmentStore { add(a: Appointment): void; all(): readonly Appointment[] }

export class InMemoryAppointmentStore implements AppointmentStore {
  readonly #items: Appointment[] = [];
  add(a: Appointment): void { this.#items.push(a); }
  all(): readonly Appointment[] { return [...this.#items]; }
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class ReminderService {
  constructor(
    private readonly mailer: Mailer,
    private readonly store: AppointmentStore,
    private readonly clock: Clock,
  ) {}

  // Returns the promise so callers (and tests) can await completion.
  async book(appt: Appointment): Promise<void> {
    this.store.add(appt);
    await this.mailer.send(appt.patientEmail, "Appointment booked");
  }

  due(): Appointment[] {
    const cutoff = this.clock.now().getTime() + DAY_MS;
    return this.store.all().filter((a) => a.startsAt.getTime() <= cutoff);
  }
}
```

```typescript
// reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryAppointmentStore, ReminderService, type Clock, type Mailer } from "./reminders.js";

class RecordingMailer implements Mailer {
  readonly sent: string[] = [];
  async send(to: string): Promise<void> { this.sent.push(to); }
}

const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) });

// Fresh fixture: every test builds its own world.
function setup(nowIso = "2030-03-10T12:00:00Z") {
  const mailer = new RecordingMailer();
  const service = new ReminderService(mailer, new InMemoryAppointmentStore(), fixedClock(nowIso));
  return { mailer, service };
}

test("booking sends a confirmation", async () => {
  const { mailer, service } = setup();
  await service.book({ id: "a1", patientEmail: "ana@example.test", startsAt: new Date("2030-03-12T09:00:00Z") });
  assert.deepEqual(mailer.sent, ["ana@example.test"]);
});

test("appointment within 24 hours is due, one just outside is not", async () => {
  const { service } = setup("2030-03-10T12:00:00Z");
  await service.book({ id: "in", patientEmail: "b@example.test", startsAt: new Date("2030-03-11T12:00:00Z") });
  await service.book({ id: "out", patientEmail: "c@example.test", startsAt: new Date("2030-03-11T12:00:00.001Z") });
  assert.deepEqual(service.due().map((a) => a.id), ["in"]);
});
```

Each test now owns its store, its mailer, and its clock (a [Fresh Fixture](../fresh-fixture/)). There are no sleeps: `book` returns a promise, so the test awaits the real completion. The time boundary is tested exactly, to the millisecond, and the result is the same in Tokyo at 3 a.m. and in Chicago at noon. The production code got better too: callers can now handle a failed confirmation email instead of losing it in a fire-and-forget promise.

When you truly cannot await completion (an external system processes a message later, or a browser renders asynchronously), poll for the condition with a generous overall timeout and a short interval, rather than sleeping a fixed time. Browser tools such as Playwright build this in as auto-waiting assertions; for timers in your own code, fake timers (as in Jest's timer mocks or `node:test` mock timers) let you advance time deterministically.

For an existing flaky suite:

1. **Measure.** Record pass and fail per test per commit. A test that both passed and failed on the same commit is flaky by definition.
2. **Quarantine with an owner and a deadline.** Move it out of the merge-blocking path so it stops eroding trust, but track it like a bug. Quarantine without follow-up is deletion with extra steps.
3. **Reproduce.** Run it hundreds of times, in random order, in parallel, under CPU stress, with the clock set to edge cases. Most flaky tests can be made to fail on demand.
4. **Fix the cause, not the symptom.** Raising a timeout or adding a retry hides the problem. If the cause is a race in production code, you have found a real bug.
5. **Prevent.** Randomize test order in CI, run new tests several times before merge, and lint for sleeps and direct clock calls in test code.

## When to use

You never want a flaky test, but tolerating some flakiness can be a deliberate trade-off:

- **High-level tests against real external systems.** A nightly [Smoke Test](../smoke-test/) against a partner's sandbox will sometimes fail because the sandbox is down. That is acceptable if it is outside the merge-blocking path and failures are triaged as environment issues.
- **Tests designed to find concurrency bugs.** Stress tests and randomized schedulers are intentionally nondeterministic. They belong in a separate suite, with a fixed seed logged on each run so failures can be replayed.
- **Property-based and fuzz testing with random seeds.** [Property-Based Testing](../property-based-testing/) explores new inputs on each run; when it finds a failure, the tool reports the seed and a shrunk case. That is useful nondeterminism, as long as found failures are always fixed.
- **Short-term quarantine while a fix is in progress.** Automatic retry with tracking can keep the pipeline moving for a few days while someone owns the root cause.

## When to not use

- **In the merge-blocking suite.** Every test that gates a merge must be deterministic, or the gate is meaningless.
- **When retries have become permanent.** A retry policy with no ticket and no owner hides real bugs and burns compute.
- **When a test sleeps for a fixed time.** Replace the sleep with an awaited promise, an event, or a bounded poll on the condition.
- **When tests share mutable state.** Give each test its own data, ports, directories, and in-memory stores.
- **When code reads the clock, randomness, or environment directly.** Inject them so tests can fix them.

## Related patterns

- [Fragile Test](../fragile-test/): fails deterministically after unrelated changes; flaky tests fail randomly without changes.
- [Ice Cream Cone](../ice-cream-cone/): top-heavy suites full of browser and end-to-end tests are the biggest source of flakiness.
- [Hermetic Test](../hermetic-test/): tests that depend on nothing outside themselves remove most environmental flakiness.
- [Fresh Fixture](../fresh-fixture/): building new state per test removes order dependency.
- [Shared Fixture](../shared-fixture/): sharing setup across tests is the usual path to interacting tests.
- [Shared Mutable State](../shared-mutable-state/): the production-code anti-pattern behind many concurrency flakes, and the test-code one behind order dependency.
- [Test Double](../test-double/): replaces slow, remote, or nondeterministic collaborators such as clocks and mailers.
- [Busy Waiting](../busy-waiting/): sleep-and-check loops in tests share its waste and fragility.

## References and further reading

- Qingzhou Luo, Farah Hariri, Lamyaa Eloussi, and Darko Marinov, "An Empirical Analysis of Flaky Tests", *Proceedings of the 22nd ACM SIGSOFT International Symposium on Foundations of Software Engineering (FSE)*, 2014. <https://doi.org/10.1145/2635868.2635920>
- John Micco, "Flaky Tests at Google and How We Mitigate Them", Google Testing Blog, 2016. <https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html>
- Jeff Listfield, "Where do our flaky tests come from?", Google Testing Blog, 2017. <https://testing.googleblog.com/2017/04/where-do-our-flaky-tests-come-from.html>
- Martin Fowler, "Eradicating Non-Determinism in Tests", martinfowler.com, 2011. <https://martinfowler.com/articles/nonDeterminism.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. The Erratic Test smell and its causes. <http://xunitpatterns.com/Erratic%20Test.html>
- Owain Parry, Gregory M. Kapfhammer, Michael Hilton, and Phil McMinn, "A Survey of Flaky Tests", *ACM Transactions on Software Engineering and Methodology*, 2021. <https://doi.org/10.1145/3476105>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020. Covers hermetic tests, test sizes, and flakiness. <https://abseil.io/resources/swe-book>
- Playwright documentation, "Auto-waiting". <https://playwright.dev/docs/actionability>
- Jest documentation, "Timer Mocks". <https://jestjs.io/docs/timer-mocks>
- Wikipedia, "Flaky test". <https://en.wikipedia.org/wiki/Flaky_test>
