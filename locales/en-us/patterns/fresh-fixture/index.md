---
title: Fresh Fixture
slug: fresh-fixture
category: testing
kind: pattern
summary: Give every test its own newly built fixture, used once and thrown away, so no test can see or disturb the state another test left behind.
aliases:
  - Fresh Context
  - Private Fixture
tags:
  - test-fixtures
  - unit-testing
  - xunit-patterns
  - test-isolation
related:
  - shared-fixture
  - four-phase-test
  - arrange-act-assert
  - object-mother
  - test-data-builder
  - fake-object
  - hermetic-test
  - flaky-test
---

# Fresh Fixture

## Summary

With a fresh fixture, each test builds the objects, data, and environment it needs from scratch, runs, and discards them. Nothing survives from one test to the next, so tests can run in any order, alone or in parallel, and still behave the same. It is the default fixture strategy for good reason: it trades a little setup time for a large amount of predictability.

## Also known as

Fresh Context, Private Fixture. Gerard Meszaros uses these names in *xUnit Test Patterns*, where Fresh Fixture is one of the two basic fixture strategies; the other is the [Shared Fixture](../shared-fixture/).

## Intent

Make every test independent of every other test, and of earlier runs of itself, by constructing a brand-new [test fixture](https://en.wikipedia.org/wiki/Test_fixture) for its exclusive use.

## Problem

A team tests an appointment booking service for a chain of clinics. To save effort, the first tests share one calendar object created at the top of the file. The test "books the 9:00 slot" runs first and passes. The test "lists free slots for Monday" expects eight slots and also passes, but only because it happens to run second and the author counted the 9:00 booking when writing it. Months later someone adds a test that cancels a booking, the runner's order changes, and "lists free slots" starts failing on Tuesdays in continuous integration but never on anyone's laptop.

Meszaros catalogs this family of failures under the Erratic Test smell. Interacting tests fail when another test changes shared state. A lonely test passes in the full suite but fails when run alone, because it secretly relied on setup another test did. An unrepeatable test passes on the first run and fails on the second, because the first run left data in a database. Each wastes hours, and each erodes trust in the suite until people start rerunning failures instead of reading them, which is how a [Flaky Test](../flaky-test/) culture begins.

The root cause in each case is the same: state that outlives a single test.

## Context and forces

- **Isolation makes failures meaningful.** If a test can only fail because of its own code and the SUT, a red test always means something.
- **Setup costs time.** Building a fixture per test repeats work, and for databases or external systems that can be slow.
- **Tests should be readable alone.** A reader should understand a test's starting state without scrolling through other tests or remembering what ran earlier.
- **Parallelism needs independence.** Modern runners execute tests concurrently; shared mutable state makes that unsafe.
- **Some fixtures persist on their own.** Anything written to a database, file system, or queue survives the test unless someone removes it.
- **Repetition creeps in.** Building everything per test can lead to copy-pasted setup, which is a maintenance cost of its own.

## Solution

Design each test so that the fixture it uses is created during that test's run and is never reused, by later tests or by later runs. Build it in the setup phase of the [Four-Phase Test](../four-phase-test/), use it in the exercise and verify phases, and let teardown remove it.

Meszaros distinguishes two variants by how the fixture dies:

- **Transient fresh fixture.** The fixture lives only in memory: plain objects, [Fake Objects](../fake-object/), in-memory stores. When the test ends, references are dropped and garbage collection is the teardown. This is the cheap, common case.
- **Persistent fresh fixture.** The fixture includes something that outlives the process's references, typically rows in a database or files on disk. The test is still meant to use it once, but it must be torn down explicitly (deleting rows, rolling back a transaction, dropping a schema) or made unique so later runs cannot collide with it.

The setup itself can be done in three styles:

- **In-line setup**: the test builds everything in its own body. Most explicit, most repetitive.
- **Delegated setup**: the test calls helper functions, such as an [Object Mother](../object-mother/) or a [Test Data Builder](../test-data-builder/), with intention-revealing names.
- **Implicit setup**: a `beforeEach` hook builds the fixture for every test in a group. Less repetition, but the starting state is out of sight.

## Structure

```mermaid
sequenceDiagram
    participant R as Test runner
    participant H as beforeEach / afterEach
    participant T1 as Test A
    participant T2 as Test B
    R->>H: setup
    H-->>T1: new fixture #1
    R->>T1: run
    R->>H: teardown fixture #1
    R->>H: setup
    H-->>T2: new fixture #2
    R->>T2: run
    R->>H: teardown fixture #2
```

Each test receives its own fixture instance. Fixture number 1 is gone before test B starts, so nothing test A did can affect test B. With a persistent fixture, the teardown step does real work; with a transient one, it can be empty.

## Example

The service under test books appointments into slots and refuses double booking. Its repository is an interface so that unit tests can use an in-memory fake and integration tests can use PostgreSQL.

```typescript
export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  startsAt: Date;
}

export interface AppointmentStore {
  insert(appointment: Appointment): Promise<void>;
  findByClinicAndStart(clinicId: string, startsAt: Date): Promise<Appointment | undefined>;
  listForDay(clinicId: string, day: string): Promise<Appointment[]>;
}

export class SlotTakenError extends Error {}

export class BookingService {
  constructor(private readonly store: AppointmentStore, private readonly newId: () => string) {}

  async book(clinicId: string, patientId: string, startsAt: Date): Promise<Appointment> {
    if (await this.store.findByClinicAndStart(clinicId, startsAt)) {
      throw new SlotTakenError(`${clinicId} is already booked at ${startsAt.toISOString()}`);
    }
    const appointment = { id: this.newId(), clinicId, patientId, startsAt };
    await this.store.insert(appointment);
    return appointment;
  }
}

export class InMemoryAppointmentStore implements AppointmentStore {
  private readonly rows: Appointment[] = [];
  async insert(a: Appointment) { this.rows.push({ ...a }); }
  async findByClinicAndStart(clinicId: string, startsAt: Date) {
    return this.rows.find((r) => r.clinicId === clinicId && r.startsAt.getTime() === startsAt.getTime());
  }
  async listForDay(clinicId: string, day: string) {
    return this.rows.filter((r) => r.clinicId === clinicId && r.startsAt.toISOString().startsWith(day));
  }
}
```

A transient fresh fixture. `beforeEach` builds a new store, a new ID sequence, and a new service for every test. Each test then arranges whatever extra state it needs, in its own body.

```typescript
import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";

describe("BookingService", () => {
  let store: InMemoryAppointmentStore;
  let service: BookingService;

  beforeEach(() => {
    store = new InMemoryAppointmentStore();
    let next = 0;
    service = new BookingService(store, () => `apt_${++next}`);
  });

  const monday9am = new Date("2026-06-01T09:00:00Z");

  test("books a free slot", async () => {
    const appointment = await service.book("clinic_north", "pat_1", monday9am);

    assert.equal(appointment.id, "apt_1");
    assert.equal((await store.listForDay("clinic_north", "2026-06-01")).length, 1);
  });

  test("refuses to double-book a slot", async () => {
    await service.book("clinic_north", "pat_1", monday9am);

    await assert.rejects(service.book("clinic_north", "pat_2", monday9am), SlotTakenError);
  });

  test("an empty day has no appointments", async () => {
    // Passes in any order, because this test never sees the bookings above.
    assert.deepEqual(await store.listForDay("clinic_north", "2026-06-01"), []);
  });
});
```

A persistent fresh fixture for the PostgreSQL-backed store. Each test gets its own schema, created and migrated before the test and dropped after it, so tests can run in parallel against one database server and a crashed run leaves nothing that a later run can trip over.

```typescript
import { randomUUID } from "node:crypto";

interface Sql {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  release(): Promise<void>;
}

declare function connect(options: { searchPath: string }): Promise<Sql>;
declare function migrate(sql: Sql): Promise<void>;
declare class PostgresAppointmentStore implements AppointmentStore {
  constructor(sql: Sql);
  insert(a: Appointment): Promise<void>;
  findByClinicAndStart(clinicId: string, startsAt: Date): Promise<Appointment | undefined>;
  listForDay(clinicId: string, day: string): Promise<Appointment[]>;
}

async function withFreshSchema<T>(run: (store: AppointmentStore) => Promise<T>): Promise<T> {
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  const admin = await connect({ searchPath: "public" });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const sql = await connect({ searchPath: schema });
  try {
    await migrate(sql);
    return await run(new PostgresAppointmentStore(sql));
  } finally {
    await sql.release();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.release();
  }
}

test("postgres store: refuses to double-book a slot", () =>
  withFreshSchema(async (store) => {
    const service = new BookingService(store, randomUUID);
    const slot = new Date("2026-06-01T09:00:00Z");
    await service.book("clinic_north", "pat_1", slot);
    await assert.rejects(service.book("clinic_north", "pat_2", slot), SlotTakenError);
  }));
```

Creating a schema and running migrations per test is the slowest option. Cheaper alternatives, in roughly increasing order of speed, are truncating tables in teardown, wrapping each test in a [database transaction](https://en.wikipedia.org/wiki/Database_transaction) that is rolled back, and giving each test unique keys (a fresh clinic ID per test) so that its rows cannot collide with anyone else's even without cleanup.

## When to use

- By default, for unit tests. Building in-memory objects is fast enough that sharing them is rarely worth the risk.
- Whenever tests mutate the fixture: booking, canceling, updating balances, consuming messages.
- When tests run in parallel or in random order, which modern runners increasingly do by default.
- When you have been bitten by interacting, lonely, or unrepeatable tests and need to restore trust in the suite.
- When the test should document its own preconditions so that a reader can understand it in isolation.
- For integration tests against a database, using the persistent variant with transaction rollback or unique keys.

## When to not use

- The fixture is genuinely expensive and read-only, for example a large reference dataset, a booted application server, or a compiled model. A [Shared Fixture](../shared-fixture/), ideally immutable, is the better trade.
- Setup cost dominates the suite so badly that developers stop running tests. Measure first, then share only the expensive, immutable part.
- The test is a deliberate end-to-end scenario whose steps build on each other. Make it one test with several steps rather than several tests that secretly depend on each other.
- The environment cannot be recreated cheaply at all, such as a third-party sandbox account. Isolate by unique keys within it instead of recreating it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Tests are independent: order, parallelism, and reruns do not matter | Setup runs once per test, which is slow for heavy fixtures |
| Failures point at the test and the SUT, never at a neighbor | Persistent fixtures need reliable teardown or unique keys |
| Each test documents its own starting state | Repeated setup code can grow unless factored into helpers |
| Encourages small, minimal fixtures | Implicit setup in `beforeEach` can hide what a test depends on |
| Makes it safe to run any single test alone | Per-test databases or containers can strain CI resources |

The central tension is isolation versus speed. A fresh fixture buys certainty that a test's result depends only on the test, and pays with setup time. For in-memory fixtures that cost is negligible and the choice is easy. For persistent fixtures, reduce the cost before you give up the isolation: roll back transactions instead of recreating schemas, use unique keys instead of cleanup, share only the immutable, expensive parts (a database server, a container) while keeping the data inside them fresh. That hybrid gives you most of a shared fixture's speed with most of a fresh fixture's safety.

## Implementation notes

- **Construct in setup, not at module load.** A `const store = new Store()` at the top of a test file is a shared fixture in disguise. Declare with `let` and assign in `beforeEach`.
- **Keep fixtures minimal.** Build only what the test needs. Meszaros calls this a Minimal Fixture; a general-purpose fixture that every test shares the setup of is hard to read and fragile.
- **Prefer delegated setup over large `beforeEach` blocks.** `const order = anOrder().withItems(2).build()` inside the test is fresh and readable.
- **Control nondeterminism.** A fresh fixture with a real clock or random IDs can still be unrepeatable. Inject a fixed clock and a deterministic ID generator.
- **Make teardown robust.** Use `finally` or `afterEach` so a failing assertion still cleans up. Prefer teardown that tolerates partial setup.
- **Watch for hidden globals.** Singletons, module-level caches, environment variables, and mocked timers are shared state too; reset them per test.

## Known uses

- xUnit frameworks run `setUp` before every test method by design: JUnit creates a new test class instance per test method by default, which gives fields a fresh value each time.
- Jest, Vitest, Mocha, and Node's built-in test runner provide `beforeEach` and `afterEach` hooks for per-test setup and teardown.
- pytest fixtures default to function scope, which creates a fresh fixture for every test function.
- Django's `TestCase` wraps each test in a transaction and rolls it back, a persistent fresh fixture at the database level.
- Testcontainers lets suites start throwaway databases and brokers, often per test class, with fresh data per test.

## Related patterns

- [Shared Fixture](../shared-fixture/): the opposite strategy, reusing one fixture across tests for speed.
- [Four-Phase Test](../four-phase-test/): setup, exercise, verify, teardown; a fresh fixture lives entirely inside one run of these phases.
- [Arrange-Act-Assert](../arrange-act-assert/): the arrange step is where a fresh fixture is built.
- [Object Mother](../object-mother/): a delegated-setup helper that hands out ready-made fixture objects.
- [Test Data Builder](../test-data-builder/): builds fresh fixture objects with only the relevant details spelled out.
- [Fake Object](../fake-object/): makes fresh fixtures cheap by replacing slow infrastructure with in-memory implementations.
- [Hermetic Test](../hermetic-test/): extends isolation from other tests to the outside world.
- [Flaky Test](../flaky-test/): the anti-pattern that leftover shared state so often produces.

## References and further reading

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, "Fresh Fixture", xunitpatterns.com. <http://xunitpatterns.com/Fresh%20Fixture.html>
- Gerard Meszaros, "Erratic Test", xunitpatterns.com. <http://xunitpatterns.com/Erratic%20Test.html>
- Martin Fowler, "Eradicating Non-Determinism in Tests", martinfowler.com, 2011. <https://martinfowler.com/articles/nonDeterminism.html>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002. <https://www.informit.com/store/test-driven-development-by-example-9780321146533>
- pytest documentation, "How to use fixtures". <https://docs.pytest.org/en/stable/how-to/fixtures.html>
- Jest documentation, "Setup and Teardown". <https://jestjs.io/docs/setup-teardown>
- JUnit 5 User Guide. <https://junit.org/junit5/docs/current/user-guide/>
- Wikipedia, "Test fixture". <https://en.wikipedia.org/wiki/Test_fixture>
