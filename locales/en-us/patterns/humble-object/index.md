---
title: Humble Object
slug: humble-object
category: testing
kind: pattern
summary: Move the logic out of code that is hard to test (UI, timers, framework callbacks, I/O) into a separate, easily tested component, leaving behind a thin shell too simple to need tests.
aliases:
  - Humble Dialog
  - Humble Executable
  - Humble View
tags:
  - testability
  - unit-testing
  - separation-of-concerns
  - boundaries
related:
  - functional-core-imperative-shell
  - passive-view
  - model-view-presenter
  - hexagonal-architecture
  - test-double
  - seam
  - dependency-injection
  - presentation-model
---

# Humble Object

## Summary

Some code is hard to test because of where it runs: inside a UI framework, on a timer, in a message-queue callback, behind a database transaction. The Humble Object pattern splits such a component in two. All the decisions move into a plain object or function that you can test quickly and directly. What remains at the boundary, the humble object, only gathers inputs, calls the logic, and applies the result, and is kept so simple that it barely needs testing.

## Also known as

Humble Dialog, from Michael Feathers' 2002 article "The Humble Dialog Box", which applied the idea to desktop dialogs. Gerard Meszaros generalized it in *xUnit Test Patterns* and named variations such as Humble Dialog, Humble Executable, and Humble Transaction Controller. Humble View is common in UI architecture discussions.

## Intent

Make logic testable when it is tightly coupled to an environment that is slow, asynchronous, or awkward to construct in a test, by separating that logic from the environment-bound code that hosts it.

## Problem

A medical clinic sends text-message reminders before appointments: one 24 hours ahead and one 2 hours ahead. A scheduled job runs every five minutes. The first version looks like this:

```typescript
cron.schedule("*/5 * * * *", async () => {
  const { rows } = await db.query("select * from appointments where starts_at < now() + interval '25 hours'");
  for (const appt of rows) {
    const hoursLeft = (appt.starts_at.getTime() - Date.now()) / 3_600_000;
    if (appt.status === "canceled" || !appt.phone) continue;
    if (hoursLeft <= 24 && !(await alreadySent(appt.id, 24))) { /* format, send, record */ }
    if (hoursLeft <= 2 && !(await alreadySent(appt.id, 2))) { /* format, send, record */ }
  }
});
```

The business rules live inside a cron callback, mixed with SQL, the system clock, and an SMS client. To test "do not send the 24-hour reminder if the appointment was booked only three hours ahead" you need a database with fixtures, a fake SMS server, a way to trigger the callback, and control over `Date.now()`. Each test takes seconds and is fragile. So the team writes three tests, and the bug where patients who book late get two texts in one minute ships to production.

The same shape appears everywhere: a React component that computes discounts inside an event handler, a Lambda handler that validates and routes inside the framework callback, a message consumer that decides retries inside the broker client's handler. The logic is simple. The environment makes it expensive to reach.

## Context and forces

- **Some environments resist tests.** UI toolkits, schedulers, servers, message brokers, and transactions need heavy setup, real time, or real infrastructure.
- **Logic deserves fast tests.** Business decisions have many cases and change often; they need cheap, thorough tests.
- **Mocks can paper over the problem.** Mocking the framework lets you test, but the tests couple to framework details and still run the logic in an awkward host.
- **The boundary code still has to exist.** Something must read the clock, query the database, and send the message.
- **Integration still matters.** Splitting the logic out does not prove the wiring works; you still need a few tests through the real boundary.
- **Over-splitting costs readability.** Separating every two-line handler into two components makes simple code harder to follow.

## Solution

Split the hard-to-test component into two parts:

- **Testable logic**: a plain function or object that receives everything it needs as arguments (data, the current time, configuration) and returns decisions as values (what to send, what to render, what to commit). It has no knowledge of the framework.
- **Humble object**: the part that must live in the awkward environment. It gathers inputs from the environment, calls the logic, and carries out the returned decisions. It contains no conditionals worth testing; ideally it is straight-line code.

The participants are:

- **Environment**: the framework, scheduler, UI toolkit, or infrastructure that calls the humble object.
- **Humble object**: a thin adapter between environment and logic.
- **Logic component**: the extracted decisions, tested directly with fast [unit tests](https://en.wikipedia.org/wiki/Unit_testing).
- **Decision values**: plain data the logic returns and the humble object applies, such as a list of reminders to send or a view model to display.

There are two ways to connect the parts. In the first, the logic returns values and the humble object acts on them, which makes the logic a pure function and needs no [Test Double](../test-double/) at all. In the second, the logic calls back into the humble object through an interface (`view.showError(...)`), and tests substitute a fake view. Meszaros describes both; the first is usually easier to test and reason about.

How it relates to similar entries:

- [Functional Core, Imperative Shell](../functional-core-imperative-shell/) is an architectural style that pushes all side effects to an outer shell across a whole program. Humble Object is a local, testing-motivated move you can make at any single awkward boundary, and the extracted logic need not be purely functional.
- [Passive View](../passive-view/) and [Model-View-Presenter](../model-view-presenter/) are Humble Object applied to user interfaces: the view becomes humble, the presenter holds the logic.
- In [Hexagonal Architecture](../hexagonal-architecture/), adapters play the humble role around a testable core.

## Structure

```mermaid
flowchart LR
    Env["Environment<br/>(scheduler, UI, broker)"] --> H["Humble object<br/>gather, call, apply"]
    H -->|inputs as plain data| L["Logic<br/>pure decisions"]
    L -->|decisions as plain data| H
    H --> IO["Side effects<br/>(DB, SMS, DOM)"]
    T["Fast unit tests"] --> L
    IT["Few integration tests"] -.-> H
```

The environment calls the humble object. The humble object reads what it needs, hands it to the logic as plain data, receives plain data back, and applies it. Fast unit tests target the logic directly and cover every rule. A small number of slower integration tests exercise the humble object to check the wiring.

## Example

First, the extracted logic. It takes appointments, the set of reminders already sent, the current time, and a policy, and returns the reminders to send. It touches no clock, database, or network.

```typescript
// reminders/plan.ts
export interface Appointment {
  id: string;
  patientFirstName: string;
  phone: string | null;
  startsAt: Date;
  timeZone: string; // IANA zone of the clinic, for example "America/Chicago"
  status: "booked" | "canceled";
}

export interface ReminderPolicy {
  leadTimesHours: readonly number[]; // for example [24, 2]
}

export interface Reminder {
  key: string; // appointmentId:leadHours, used for idempotency
  appointmentId: string;
  phone: string;
  message: string;
}

const HOUR_MS = 3_600_000;

export function planReminders(
  appointments: readonly Appointment[],
  alreadySent: ReadonlySet<string>,
  now: Date,
  policy: ReminderPolicy,
): Reminder[] {
  const reminders: Reminder[] = [];
  const leads = [...policy.leadTimesHours].sort((a, b) => a - b); // closest first

  for (const appt of appointments) {
    if (appt.status !== "booked" || !appt.phone) continue;
    const msUntilStart = appt.startsAt.getTime() - now.getTime();
    if (msUntilStart <= 0) continue;

    // Only the closest due reminder matters; a late booking should not get two texts at once.
    const due = leads.find((lead) => msUntilStart <= lead * HOUR_MS);
    if (due === undefined) continue;

    const key = `${appt.id}:${due}`;
    if (alreadySent.has(key)) continue;

    const time = new Intl.DateTimeFormat("en-US", {
      timeZone: appt.timeZone, weekday: "long", hour: "numeric", minute: "2-digit",
    }).format(appt.startsAt);
    reminders.push({
      key,
      appointmentId: appt.id,
      phone: appt.phone,
      message: `Hi ${appt.patientFirstName}, this is a reminder of your appointment on ${time}. Reply C to cancel.`,
    });
  }
  return reminders;
}
```

Next, the humble object. It reads the clock and the database, calls the logic, and sends. There is one loop and no business decisions.

```typescript
// reminders/job.ts
import { planReminders, type Appointment } from "./plan";

interface Db {
  query<Row>(sql: string, params?: unknown[]): Promise<{ rows: Row[] }>;
}
interface SmsClient {
  send(to: string, body: string): Promise<void>;
}

export async function runReminderJob(db: Db, sms: SmsClient, now: Date = new Date()): Promise<number> {
  const { rows: appointments } = await db.query<Appointment>(
    `select id, patient_first_name as "patientFirstName", phone, starts_at as "startsAt",
            time_zone as "timeZone", status
       from appointments where starts_at between $1 and $1::timestamptz + interval '25 hours'`,
    [now],
  );
  const { rows: sent } = await db.query<{ key: string }>(
    "select key from reminders_sent where sent_at > $1::timestamptz - interval '2 days'", [now],
  );

  const reminders = planReminders(appointments, new Set(sent.map((r) => r.key)), now, { leadTimesHours: [24, 2] });

  for (const reminder of reminders) {
    await sms.send(reminder.phone, reminder.message);
    await db.query("insert into reminders_sent (key, sent_at) values ($1, $2) on conflict do nothing", [reminder.key, now]);
  }
  return reminders.length;
}

// Wiring, at the process entry point:
// cron.schedule("*/5 * * * *", () => runReminderJob(pool, smsClient));
```

The tests for the rules are fast, synchronous, and need no doubles. Time is just an argument.

```typescript
// reminders/plan.test.ts
import { describe, expect, it } from "vitest";
import { planReminders, type Appointment } from "./plan";

const policy = { leadTimesHours: [24, 2] } as const;
const now = new Date("2026-04-13T15:00:00Z");
const hoursFromNow = (h: number) => new Date(now.getTime() + h * 3_600_000);

const appointment = (overrides: Partial<Appointment> = {}): Appointment => ({
  id: "appt-1", patientFirstName: "Sam", phone: "+15555550100",
  startsAt: hoursFromNow(20), timeZone: "America/Chicago", status: "booked", ...overrides,
});

describe("planReminders", () => {
  it("sends the 24-hour reminder once the window opens", () => {
    const [reminder] = planReminders([appointment()], new Set(), now, policy);
    expect(reminder?.key).toBe("appt-1:24");
    expect(reminder?.message).toContain("Tuesday");
  });

  it("sends only the 2-hour reminder for a late booking", () => {
    const reminders = planReminders([appointment({ startsAt: hoursFromNow(1.5) })], new Set(), now, policy);
    expect(reminders.map((r) => r.key)).toEqual(["appt-1:2"]);
  });

  it("does not resend a reminder that was already sent", () => {
    expect(planReminders([appointment()], new Set(["appt-1:24"]), now, policy)).toEqual([]);
  });

  it("skips canceled appointments and patients without a phone", () => {
    const appts = [appointment({ status: "canceled" }), appointment({ id: "appt-2", phone: null })];
    expect(planReminders(appts, new Set(), now, policy)).toEqual([]);
  });

  it("sends nothing for appointments that have already started", () => {
    expect(planReminders([appointment({ startsAt: hoursFromNow(-0.5) })], new Set(), now, policy)).toEqual([]);
  });
});
```

The late-booking bug from the problem statement is now a one-line test that runs in a millisecond. The humble `runReminderJob` gets one or two integration tests against a real test database and a fake SMS client, to check that the SQL and the wiring are right.

## When to use

- Logic lives inside a framework callback, UI event handler, scheduled job, serverless handler, or message consumer, and testing it requires starting that environment.
- Tests depend on real time, threads, or asynchronous delivery, and are slow or flaky because of it.
- You find yourself mocking a framework's internals to reach a few lines of business rules.
- A UI component mixes rendering with calculations or validation that deserve thorough tests.
- You are adding tests to legacy code and need a safe, incremental way to pull rules out of an untestable host.

## When to not use

- The component has no real logic; it only wires a framework to a service. Splitting it adds a file and no test value.
- The environment is already cheap to test, such as a pure function framework or a UI library with fast, reliable component testing.
- The interesting risk is the integration itself (SQL correctness, framework configuration); extracting logic does not test that, so invest in integration tests instead.
- Extracting would require passing so much environment state across the boundary that the logic component becomes a mirror of the framework.
- The code is a short-lived prototype where test investment will not pay back.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Logic gets fast, deterministic, thorough tests | Two components where there was one |
| Tests need few or no test doubles | The humble part still needs some integration tests |
| Time, randomness, and I/O become explicit inputs | Mapping data across the boundary adds code |
| Logic becomes reusable in other hosts (CLI, API, job) | Logic can leak back into the humble side over time |
| Makes the boundary between policy and mechanism visible | Overuse fragments simple code into needless layers |

The central tension is how humble "humble" must be. The pattern only works if the boundary code is so simple that not unit-testing it is a reasonable risk. Each conditional that creeps back into the shell ("just skip this one case here") is logic that has escaped its tests. A practical rule: if a line in the humble object could be wrong in a way an integration test would not catch on the first run, it belongs in the logic component.

## Implementation notes

- **Pass time as data.** Read the clock once in the humble object and pass `now` in. The same goes for random numbers, environment variables, and configuration.
- **Return decisions, not effects.** A list of reminders, a view model, or a command object is easier to assert on than calls to a mock.
- **Keep the shell straight-line.** Loops over returned decisions are fine; branches based on business rules are not.
- **Make effects idempotent.** The humble object may crash halfway through applying decisions. Keys like `appt-1:24` with `on conflict do nothing` keep a rerun safe.
- **Test the shell sparingly but really.** One or two integration tests against real infrastructure catch wiring and query mistakes that unit tests never will.
- **Use it as a legacy-code technique.** Michael Feathers' [Seam](../seam/) and sprout techniques pair naturally with Humble Object: extract the logic first, then grow tests around it.
- **Inject dependencies at the edge.** The humble object receives its database and clients through parameters or [Dependency Injection](../dependency-injection/), which also makes its integration tests easier to set up.
- **For UIs, choose a presentation pattern.** [Passive View](../passive-view/), [Presentation Model](../presentation-model/), and [Model-View-Presenter](../model-view-presenter/) are established ways to make a view humble.

## Known uses

- Model-View-Presenter and Model-View-ViewModel frameworks, on desktop and mobile platforms, keep views humble so presenters and view models can be unit tested.
- Robert C. Martin's *Clean Architecture* describes presenters and views as an application of the Humble Object pattern at architectural boundaries.
- Serverless guidance for platforms such as AWS Lambda commonly recommends keeping the handler thin and moving logic into separately testable modules, which is this pattern applied to function handlers.
- Gary Bernhardt's "Boundaries" talk popularized the closely related functional core and imperative shell style, built on the same separation.

## Related patterns

- [Functional Core, Imperative Shell](../functional-core-imperative-shell/): the same split applied as an architecture-wide style with a pure core.
- [Passive View](../passive-view/): a humble view that the presenter drives completely.
- [Model-View-Presenter](../model-view-presenter/): the presentation pattern that moves UI logic out of the humble view.
- [Presentation Model](../presentation-model/): view state and logic in a testable model, with a thin view that binds to it.
- [Hexagonal Architecture](../hexagonal-architecture/): adapters are humble objects around a testable application core.
- [Test Double](../test-double/): needed when the logic calls back into the humble side; avoidable when it returns values.
- [Seam](../seam/): the legacy-code concept for places where you can alter behavior for tests, often created by this split.
- [Dependency Injection](../dependency-injection/): supplies infrastructure to the humble object without hard-coding it.

## References and further reading

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Humble Object and its variations. <http://xunitpatterns.com/Humble%20Object.html>
- Michael Feathers, "The Humble Dialog Box", Object Mentor, 2002.
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004.
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. Chapter "Presenters and Humble Objects".
- Martin Fowler, "Passive View", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/PassiveScreen.html>
- Gary Bernhardt, "Boundaries", talk at SCNA, 2012. <https://www.destroyallsoftware.com/talks/boundaries>
- Vladimir Khorikov, *Unit Testing: Principles, Practices, and Patterns*, Manning, 2020. Discusses the humble object approach to separating domain logic from controllers. <https://www.manning.com/books/unit-testing>
- Wikipedia, "Separation of concerns". <https://en.wikipedia.org/wiki/Separation_of_concerns>
