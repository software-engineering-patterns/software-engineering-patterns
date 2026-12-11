---
title: Seam
slug: seam
category: testing
kind: pattern
summary: A place where you can change what a piece of code does without editing the code at that place, used to get legacy code under test.
aliases:
  - Test Seam
  - Legacy Seam
tags:
  - legacy-code
  - testability
  - dependency-breaking
  - unit-testing
related:
  - test-double
  - dependency-injection
  - sprout-method
  - wrap-method
  - characterization-test
  - branch-by-abstraction
  - humble-object
  - strangler-fig-application
---

# Seam

## Summary

A seam is a point in a program where you can swap one behavior for another without editing the code at that point. Michael Feathers introduced the idea in *Working Effectively with Legacy Code* as the key to getting untested code into a test harness: find or create a seam next to each awkward dependency (the database, the clock, the payment gateway), and your test can substitute something harmless there. Every seam comes with an enabling point, the place where you decide which behavior is used.

## Also known as

Test Seam. Martin Fowler uses "Legacy Seam" when he talks about seams as a tool for observing and replacing parts of an old system during modernization.

## Intent

Make it possible to run a piece of existing code in isolation, sense what it does, and replace the parts that are slow, nondeterministic, or dangerous, while changing the production code as little and as safely as possible.

## Problem

You inherit a monthly billing job. The class that runs it is 400 lines long and has no tests. Its `run()` method reads the current time with `new Date()`, opens a database connection through a module-level singleton, constructs an HTTP client for the payment gateway with a key from the environment, and calls an imported `sendEmail` function when a charge is declined. Finance wants a change: customers whose card fails three months in a row should be suspended instead of retried.

You would like to write a test first. You cannot. Instantiating the class does nothing interesting, and calling `run()` would charge real cards against a real gateway, using real data, on whatever day the test happens to run. You could try to restructure the whole class around interfaces, but that is a large edit to code with no safety net, which is exactly the risk you wanted tests to remove.

This is the [legacy code](https://en.wikipedia.org/wiki/Legacy_code) dilemma as Feathers frames it: to change code safely you need tests, and to put tests in place you often have to change the code. Seams are how you break that loop with the smallest, most mechanical edits possible.

## Context and forces

- **Tests need control.** A useful test fixes the inputs (including time and randomness) and observes the outputs (including side effects such as emails and charges).
- **Legacy code hard-wires its collaborators.** Objects are created with `new` inside methods, globals are read directly, and modules are imported by fixed path.
- **Edits without tests are risky.** Every change you make to get tests in place is itself unprotected, so those changes must be small and close to mechanical.
- **Production behavior must not move.** The code should behave identically in production after you add the seam.
- **Seams cost clarity.** Each added parameter, override hook, or module indirection is something the next reader has to understand.
- **Some seams are cheaper than others.** A language and toolchain offer different places to intervene, and they differ in how explicit and how fragile they are.

## Solution

Look for a place where behavior can be substituted, and for its enabling point. Feathers puts the definition plainly: "A seam is a place where you can alter behavior in your program without editing in that place." He describes three kinds, and each has a direct TypeScript counterpart.

- **Object seam.** A call goes through a reference whose concrete type can vary. The enabling point is wherever the object is created or passed in. In TypeScript this means constructor or function parameters (plain [dependency injection](https://en.wikipedia.org/wiki/Dependency_injection)), or a protected method that a test subclass overrides. Object seams are the most explicit and usually the best choice.
- **Link seam.** The call is resolved at link or load time, so you change what gets linked. Feathers' examples are C and Java class paths; the TypeScript analog is the module system. Test runners such as Vitest and Jest can replace a module in their registry (`vi.mock`, `jest.mock`), so an `import { sendEmail }` resolves to a fake. The enabling point is the test configuration, outside the code.
- **Preprocessing seam.** A preprocessor or build step rewrites the code before it runs. In C this is a macro; in a TypeScript build it is a bundler `define` or an environment flag replaced at build time. These are the least visible seams and best kept for cases the other two cannot reach.

The participants are:

- **Code under test**: the legacy method you want to exercise.
- **Dependency**: the collaborator that makes the code hard to test (clock, database, gateway, mailer).
- **Seam**: the call site where the dependency is reached through something replaceable.
- **Enabling point**: where the choice of behavior is made (a constructor argument, a subclass, a module mock, a build flag).
- **Substitute**: the [Test Double](../test-double/) that stands in during tests.

Several of the dependency-breaking techniques in Feathers' catalog exist mainly to create object seams: Parameterize Constructor, Extract and Override Call, Extract and Override Factory Method, Extract Interface. Each is a small, nearly mechanical edit that keeps production behavior the same.

## Structure

```mermaid
flowchart LR
    Caller["Code under test"] --> Seam{{"Seam: call through a replaceable reference"}}
    Seam -->|"production wiring"| Real["Real dependency (gateway, clock, mailer)"]
    Seam -->|"test wiring"| Double["Test double"]
    Enabling["Enabling point (constructor, subclass, module mock)"] -.decides.-> Seam
```

The code under test never changes between production and test runs. It always calls through the seam. What differs is the decision made at the enabling point: production wiring passes the real collaborator, while a test passes a double. If you cannot name the enabling point, you have not found a seam, only a call.

## Example

Here is the billing job as you found it, reduced to the parts that matter.

```typescript
// monthly-billing-run.ts (before)
import { sendEmail } from "./mailer.js";
import { PaymentGatewayClient } from "./payment-gateway.js";
import { subscriptions } from "./db.js";

export class MonthlyBillingRun {
  async run(): Promise<number> {
    const today = new Date();
    const gateway = new PaymentGatewayClient(process.env.GATEWAY_KEY ?? "");
    const due = await subscriptions.findDue(today);
    let charged = 0;
    for (const sub of due) {
      const result = await gateway.charge(sub.customerId, sub.priceCents, `${sub.id}:${today.toISOString().slice(0, 7)}`);
      if (result.ok) {
        await subscriptions.markBilled(sub.id, today);
        charged++;
      } else {
        await sendEmail(sub.email, "Payment declined", `We could not charge your card (${result.declineCode}).`);
      }
    }
    return charged;
  }
}
```

Three edits create object seams without changing behavior. Parameterize Constructor moves the hard-wired collaborators into constructor parameters whose defaults are exactly the old values, so every existing caller keeps working. The mailer stays as an import; you will reach it through a link seam instead.

```typescript
// monthly-billing-run.ts (after)
import { sendEmail } from "./mailer.js";
import { PaymentGatewayClient } from "./payment-gateway.js";
import { subscriptions } from "./db.js";

export interface Subscription { id: string; customerId: string; email: string; priceCents: number }
export interface ChargeResult { ok: boolean; declineCode?: string }
export interface ChargeGateway {
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<ChargeResult>;
}
export interface SubscriptionStore {
  findDue(asOf: Date): Promise<Subscription[]>;
  markBilled(id: string, billedAt: Date): Promise<void>;
}
export interface Clock { now(): Date }

const systemClock: Clock = { now: () => new Date() };

export class MonthlyBillingRun {
  constructor(
    private readonly store: SubscriptionStore = subscriptions,
    private readonly gateway: ChargeGateway = new PaymentGatewayClient(process.env.GATEWAY_KEY ?? ""),
    private readonly clock: Clock = systemClock,
  ) {}

  async run(): Promise<number> {
    const today = this.clock.now();
    const due = await this.store.findDue(today);
    let charged = 0;
    for (const sub of due) {
      const period = today.toISOString().slice(0, 7);
      const result = await this.gateway.charge(sub.customerId, sub.priceCents, `${sub.id}:${period}`);
      if (result.ok) {
        await this.store.markBilled(sub.id, today);
        charged++;
      } else {
        await sendEmail(sub.email, "Payment declined", `We could not charge your card (${result.declineCode}).`);
      }
    }
    return charged;
  }
}
```

Now a test can pin the clock, fake the store and gateway through the object seams, and replace the mailer through the link seam. Vitest hoists `vi.mock` above the imports, so `monthly-billing-run.ts` receives the fake `sendEmail`.

```typescript
// monthly-billing-run.test.ts
import { describe, it, expect, vi } from "vitest";
import { sendEmail } from "./mailer.js";
import { MonthlyBillingRun, type ChargeGateway, type Subscription, type SubscriptionStore } from "./monthly-billing-run.js";

vi.mock("./mailer.js", () => ({ sendEmail: vi.fn(async () => undefined) }));
vi.mock("./db.js", () => ({ subscriptions: {} })); // keep the real database out of the test process

const alice: Subscription = { id: "sub_1", customerId: "cus_1", email: "alice@example.com", priceCents: 1_900 };
const bob: Subscription = { id: "sub_2", customerId: "cus_2", email: "bob@example.com", priceCents: 4_900 };

describe("MonthlyBillingRun", () => {
  it("charges due subscriptions and emails customers whose card is declined", async () => {
    const billed: string[] = [];
    const store: SubscriptionStore = {
      findDue: async () => [alice, bob],
      markBilled: async (id) => { billed.push(id); },
    };
    const gateway: ChargeGateway = {
      charge: async (customerId) => (customerId === "cus_1" ? { ok: true } : { ok: false, declineCode: "insufficient_funds" }),
    };
    const clock = { now: () => new Date("2026-03-01T06:00:00Z") };

    const charged = await new MonthlyBillingRun(store, gateway, clock).run();

    expect(charged).toBe(1);
    expect(billed).toEqual(["sub_1"]);
    expect(sendEmail).toHaveBeenCalledWith("bob@example.com", "Payment declined", expect.stringContaining("insufficient_funds"));
  });
});
```

With this test green, you can add the suspension rule with a test of its own. Notice the trade you made: the object seams are now part of the class's public shape, which is a lasting design improvement, while the module mock is a test-only trick that couples the test to a file path.

## When to use

- You need to change code that has no tests and cannot be instantiated or run in a test harness as it stands.
- A method reaches a slow, nondeterministic, or dangerous dependency directly: the system clock, random numbers, network calls, the file system, a production database.
- You want to observe a side effect (an email sent, a charge made) that the code never returns to its caller.
- You are preparing a larger restructuring, such as [Branch by Abstraction](../branch-by-abstraction/) or a [Strangler Fig Application](../strangler-fig-application/), and need a place to redirect calls.
- You must keep the edit small because the code is risky and the change window is short.

## When to not use

- In new code you are designing now. Pass dependencies explicitly from the start with [Dependency Injection](../dependency-injection/); a seam is a retrofit.
- When the logic you care about can be extracted into a pure function with no dependencies at all. Test the function directly and skip the substitution.
- When a module mock would be the only seam and it would need to fake half the program. That is a sign the test is at the wrong level; consider an integration test against a real but local dependency.
- As a permanent home for preprocessing seams or global mocks that nobody remembers. Hidden enabling points make production behavior hard to reason about.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Gets untestable code under test with small, low-risk edits | Adds parameters, override hooks, or indirection that readers must understand |
| Production behavior stays the same when defaults match the old wiring | Default parameters can hide which collaborators a class really uses |
| Object seams usually leave the design better than before | Link seams (module mocks) couple tests to file paths and load order |
| Lets tests control time, randomness, and side effects | Too many doubles produce tests that verify the mocks rather than the code |
| Gives later refactorings a place to redirect behavior | Subclass-and-override seams break if the overridden method is renamed or inlined |

The central tension is between getting tests in place quickly and keeping the design honest. The fastest seam (a module mock or an overridden protected method) asks almost nothing of the production code, but leaves the real dependency structure hidden. The cleanest seam (an explicit constructor parameter typed by a small interface) takes a little more editing and makes dependencies visible. Prefer object seams, use link seams to get a foothold, and treat each link seam as a note to come back and make the dependency explicit once tests protect you.

## Implementation notes

- **Keep defaults identical to the old wiring.** Parameterize Constructor is safe only when the default value is exactly what the code created before. Review this line carefully: it is the riskiest part of the edit.
- **Extract and Override is a good first move.** When you cannot change the constructor (because a framework creates the object), move the dependency call into a `protected` method and override it in a test subclass.
- **Introduce small interfaces.** `ChargeGateway` above declares only the one method the billing run needs. A narrow interface makes the double trivial to write and follows the [Interface Segregation Principle](../interface-segregation-principle/).
- **Watch the import side effects.** Importing a module that opens a connection at load time defeats an object seam; you may need a link seam for that module as well, as the example does for `db.js`.
- **Seams work for production too.** Fowler notes that the same places let you insert probes for observability and redirect program flow during legacy displacement.
- **Once a seam exists, the next steps get easier.** [Sprout Method](../sprout-method/) and [Wrap Method](../wrap-method/) add new behavior next to old code; [Characterization Test](../characterization-test/) records what the old code does through the seams you created.

## Known uses

- Vitest's `vi.mock` and Jest's `jest.mock` replace modules in the runner's registry, which is a link seam for JavaScript and TypeScript.
- Python's `unittest.mock.patch` substitutes attributes at run time, a seam built on [monkey patching](https://en.wikipedia.org/wiki/Monkey_patch).
- C and C++ test suites commonly use link seams by linking test objects in place of production libraries.
- Fowler's "Legacy Seam" note describes seams as a standard technique in legacy modernization work.

## Related patterns

- [Test Double](../test-double/): the substitute that a seam lets you insert.
- [Dependency Injection](../dependency-injection/): the design that makes object seams the default instead of a retrofit.
- [Sprout Method](../sprout-method/) and [Wrap Method](../wrap-method/): ways to add behavior to legacy code, usually right after you have opened a seam.
- [Characterization Test](../characterization-test/): the tests you typically write once a seam lets the code run in a harness.
- [Humble Object](../humble-object/): moves logic away from a hard-to-test boundary, so fewer seams are needed there.
- [Branch by Abstraction](../branch-by-abstraction/): grows a seam into a full abstraction that lets you replace an implementation gradually.
- [Strangler Fig Application](../strangler-fig-application/): replaces a system piece by piece, often by routing calls through seams.

## References and further reading

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Chapter 4, "The Seam Model", and the dependency-breaking techniques catalog. <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Martin Fowler, "Legacy Seam", martinfowler.com, 2024. <https://martinfowler.com/bliki/LegacySeam.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <http://xunitpatterns.com/>
- Martin Fowler, "Mocks Aren't Stubs", martinfowler.com, 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Vitest documentation, "Mocking". <https://vitest.dev/guide/mocking>
- Wikipedia, "Legacy code". <https://en.wikipedia.org/wiki/Legacy_code>
