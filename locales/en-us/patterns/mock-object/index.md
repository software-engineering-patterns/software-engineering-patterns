---
title: Mock Object
slug: mock-object
category: testing
kind: pattern
summary: Replace a collaborator with an object that is told in advance which calls to expect and fails the test when the code under test does not make exactly those calls.
aliases:
  - Mock
  - Expectation-based test double
tags:
  - unit-testing
  - test-doubles
  - interaction-testing
  - tdd
related:
  - test-double
  - test-spy
  - test-stub
  - fake-object
  - dependency-injection
  - tell-dont-ask
  - fragile-test
  - test-driven-development
---

# Mock Object

## Summary

A mock object is a [Test Double](../test-double/) that verifies behavior. Before the test exercises the code, you tell the mock which calls it should receive and with what arguments; during the test the mock checks each call as it arrives; at the end you ask the mock to verify that nothing expected is missing. Mocks test the *indirect outputs* of an object, the commands it sends to its neighbors, which are often the only observable result of the code you are testing.

## Also known as

Mock, expectation-based test double. In everyday use "mock" has drifted into a synonym for any test double, and many libraries call every double they create a mock. This entry uses the narrow meaning from Mackinnon, Freeman, and Craig and from Meszaros: a double with preprogrammed expectations that verifies itself.

## Intent

Let a test specify and verify how an object talks to its collaborators, so you can test objects whose job is to coordinate others and that have little or no state of their own to inspect.

## Problem

A warehouse system has a fulfillment service. When an order is released, the service checks stock levels across warehouses, picks one that can ship the whole order, and sends a "schedule shipment" command to that warehouse's scheduler. If no warehouse can ship it, the service must not schedule anything and must instead notify the customer of a backorder.

None of that leaves state in the fulfillment service. It returns `void`. Its entire value lies in which commands it sends to whom. A test that only checks the return value tests nothing. You could wire up a real scheduler and inspect a database of shipments, but then the test is slow, needs a database, and fails for reasons that have nothing to do with the selection logic. And the cases that matter most are about what must *not* happen: a backordered item must never be scheduled, and a shipment must never be scheduled twice, because each scheduled shipment sends a picker walking the floor.

You need a stand-in for the scheduler and the notifier that can say: "I expected exactly this call, and I got something else."

## Context and forces

- **Some objects are all interaction.** Coordinators, controllers, and services that follow [Tell, Don't Ask](../tell-dont-ask/) produce effects in neighbors, not values.
- **Wrong calls are expensive.** Duplicate payments, double shipments, and emails to the wrong person are failures of interaction, not of computation.
- **"Must not be called" is a real requirement.** Asserting the absence of a call needs a double that notices calls.
- **Interaction tests couple to design.** The more calls a test specifies, the more a harmless refactoring of those calls breaks it.
- **Early failure helps diagnosis.** A mock that fails at the unexpected call shows the stack trace of the offending code; an assertion at the end only reports that the totals were wrong.
- **Readers need to see intent.** A wall of expectation configuration can bury what the test is about.

## Solution

Define the collaborator as an interface the system under test (SUT) depends on, and in the test pass a mock that implements it. Use the mock in three steps that line up with the phases of a [Four-Phase Test](../four-phase-test/):

1. **Set expectations** during setup: the calls the SUT should make, with their arguments, and optionally their order and count. Any return values the SUT needs are configured here too.
2. **Exercise** the SUT. Each incoming call is checked against the expectations immediately. An unexpected call fails at once.
3. **Verify** after exercising: the mock confirms that every expected call happened. Missing calls fail here.

The participants are:

- **System under test**: the object whose outgoing calls are being specified.
- **Collaborator interface**: the role the SUT talks to, such as `ShipmentScheduler`.
- **Mock object**: implements the interface, holds the expectations, checks calls as they arrive, and verifies at the end.
- **Test**: sets expectations, exercises the SUT, and calls verify (or lets the library do so automatically).

What separates a mock from its relatives is where the checking happens. A [Test Spy](../test-spy/) records calls and leaves the checking to assertions the test writes afterward. A [Test Stub](../test-stub/) only supplies answers and checks nothing. A [Fake Object](../fake-object/) is a working implementation whose state you inspect. A mock carries the expected behavior inside itself.

The original paper on mock objects, "Endo-Testing" by Tim Mackinnon, Steve Freeman, and Philip Craig, presented them as a way to test from the inside; later, Freeman, Mackinnon, Nat Pryce, and Joe Walnes argued in "Mock Roles, not Objects" that their real value is design: writing expectations first makes you discover the roles an object needs from its neighbors before those neighbors exist.

## Structure

```mermaid
sequenceDiagram
    participant Test
    participant Mock as Mock scheduler
    participant SUT as Fulfillment service
    Test->>Mock: expect schedule(order-7, warehouse-east)
    Test->>SUT: release(order-7)
    SUT->>Mock: schedule(order-7, warehouse-east)
    Mock-->>Mock: check against expectation (fail now if unexpected)
    Test->>Mock: verify()
    Mock-->>Test: pass, or fail listing missing calls
```

The test talks to the mock twice, once before and once after the exercise. In between, the mock is in control: it is the one deciding whether each call is acceptable. That is why mocks give good failure locations, and also why they couple tests to the exact conversation between objects.

## Example

The fulfillment service depends on three roles: a query for stock levels, a scheduler that accepts commands, and a notifier.

```typescript
// fulfillment.ts
export interface OrderLine { sku: string; quantity: number }
export interface Order { id: string; customerId: string; lines: readonly OrderLine[] }
export interface ShipmentRequest { orderId: string; warehouseId: string; lines: readonly OrderLine[] }

export interface StockLevels {
  onHand(warehouseId: string, sku: string): Promise<number>;
}
export interface ShipmentScheduler {
  schedule(request: ShipmentRequest): Promise<void>;
}
export interface BackorderNotifier {
  notifyBackorder(customerId: string, orderId: string): Promise<void>;
}

export class FulfillmentService {
  constructor(
    private readonly warehousesByPreference: readonly string[],
    private readonly stock: StockLevels,
    private readonly scheduler: ShipmentScheduler,
    private readonly notifier: BackorderNotifier,
  ) {}

  async release(order: Order): Promise<void> {
    for (const warehouseId of this.warehousesByPreference) {
      if (await this.canShipAll(warehouseId, order)) {
        await this.scheduler.schedule({ orderId: order.id, warehouseId, lines: order.lines });
        return;
      }
    }
    await this.notifier.notifyBackorder(order.customerId, order.id);
  }

  private async canShipAll(warehouseId: string, order: Order): Promise<boolean> {
    for (const line of order.lines) {
      if ((await this.stock.onHand(warehouseId, line.sku)) < line.quantity) return false;
    }
    return true;
  }
}
```

Here is a small, hand-written mock. It fails fast on unexpected calls, checks arguments in order, and reports missing calls on `verify`. A strict mock like this is often called a "strict" or "ordered" mock.

```typescript
// expectation-mock.ts
import assert from "node:assert/strict";

export class ExpectationMock<Args extends unknown[]> {
  private readonly expected: Args[] = [];
  private received = 0;

  constructor(private readonly name: string) {}

  expect(...args: Args): this {
    this.expected.push(args);
    return this;
  }

  // Called by the double's methods; throws immediately on a surprise.
  call(...args: Args): void {
    const next = this.expected[this.received];
    if (!next) assert.fail(`Unexpected call: ${this.name}(${JSON.stringify(args)})`);
    assert.deepEqual(args, next, `Wrong arguments in call #${this.received + 1} to ${this.name}`);
    this.received++;
  }

  verify(): void {
    const missing = this.expected.slice(this.received);
    assert.equal(missing.length, 0, `${this.name} never received: ${JSON.stringify(missing)}`);
  }
}
```

The tests use a mock for the two roles whose calls are the outcome, and a plain stub for stock levels, whose answers are inputs:

```typescript
// fulfillment.test.ts
import { test } from "node:test";
import {
  FulfillmentService, type BackorderNotifier, type Order, type ShipmentRequest,
  type ShipmentScheduler, type StockLevels,
} from "./fulfillment.js";
import { ExpectationMock } from "./expectation-mock.js";

const stockStub = (levels: Record<string, Record<string, number>>): StockLevels => ({
  onHand: async (warehouseId, sku) => levels[warehouseId]?.[sku] ?? 0,
});

function setup(levels: Record<string, Record<string, number>>) {
  const schedule = new ExpectationMock<[ShipmentRequest]>("schedule");
  const notify = new ExpectationMock<[string, string]>("notifyBackorder");
  const scheduler: ShipmentScheduler = { schedule: async (r) => schedule.call(r) };
  const notifier: BackorderNotifier = { notifyBackorder: async (c, o) => notify.call(c, o) };
  const service = new FulfillmentService(["east", "west"], stockStub(levels), scheduler, notifier);
  return { service, schedule, notify };
}

const order: Order = {
  id: "ord-7",
  customerId: "cus-3",
  lines: [{ sku: "KETTLE-01", quantity: 2 }, { sku: "TEAPOT-02", quantity: 1 }],
};

test("schedules from the first warehouse that can ship the whole order", async () => {
  const { service, schedule, notify } = setup({
    east: { "KETTLE-01": 5, "TEAPOT-02": 0 },
    west: { "KETTLE-01": 2, "TEAPOT-02": 4 },
  });
  schedule.expect({ orderId: "ord-7", warehouseId: "west", lines: order.lines });

  await service.release(order);

  schedule.verify();
  notify.verify(); // no expectations, so any call would already have failed
});

test("a backordered order is never scheduled and the customer is told", async () => {
  const { service, schedule, notify } = setup({ east: { "KETTLE-01": 1 }, west: {} });
  notify.expect("cus-3", "ord-7");

  await service.release(order);

  notify.verify();
  schedule.verify();
});
```

The second test shows what mocks are best at. The requirement "never schedule a backorder" is enforced by a scheduler mock with no expectations: if `release` ever calls `schedule`, the mock throws inside `release`, with a stack trace pointing at the call.

For comparison, here is the first test written with a spy, using the `mock.fn` helper from Node's test runner. Despite its name, it records calls and leaves the checking to you afterward:

```typescript
import { mock, test } from "node:test";
import assert from "node:assert/strict";

test("spy version: schedules from the west warehouse", async () => {
  const schedule = mock.fn(async (_request: ShipmentRequest) => {});
  const notifyBackorder = mock.fn(async (_customerId: string, _orderId: string) => {});
  const service = new FulfillmentService(
    ["east", "west"],
    stockStub({ east: { "KETTLE-01": 5 }, west: { "KETTLE-01": 2, "TEAPOT-02": 4 } }),
    { schedule },
    { notifyBackorder },
  );

  await service.release(order);

  assert.deepEqual(schedule.mock.calls.map((c) => c.arguments), [
    [{ orderId: "ord-7", warehouseId: "west", lines: order.lines }],
  ]);
  assert.equal(notifyBackorder.mock.callCount(), 0);
});
```

Both are legitimate. The spy version reads in the familiar arrange-act-assert order; the mock version states the expected conversation up front and fails at the exact point of a wrong call.

## When to use

- The behavior under test is a command sent to a collaborator: charge a card, schedule a shipment, publish an event, send an email.
- A requirement says something must *not* happen, and a stray call would be costly.
- You are designing outside-in with [Test-Driven Development](../test-driven-development/) and want to discover the interfaces an object needs from neighbors that do not exist yet.
- The collaborator's effects cannot be observed cheaply in any other way, and a fake would be more work than it is worth.
- Exact call order or count is part of the contract, as with a payment that must be authorized before it is captured.

## When to not use

- For queries. If a collaborator only returns data, use a [Test Stub](../test-stub/) and assert on the SUT's result; expecting a query to be called couples the test to an implementation detail.
- When a [Fake Object](../fake-object/) gives a clearer state-based test, for example an in-memory repository you can query after the act.
- For types you do not own, such as an HTTP client or a database driver. Mocking their methods encodes your guess about how they behave; wrap them in your own interface and mock that, or test them for real.
- For value objects and pure functions. Use the real thing.
- When a test needs many expectations across many mocks. That is a design smell in the SUT (too many collaborators) or a test that specifies the implementation, and it will become a [Fragile Test](../fragile-test/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Tests objects that have no observable state of their own | Couples tests to the conversation between objects, so refactoring breaks them |
| Unexpected calls fail immediately at the offending line | Expectation setup before the act can make tests harder to read |
| Expresses "must not be called" directly | Easy to over-specify arguments, order, and counts that do not matter |
| Drives the discovery of narrow role interfaces during outside-in design | Mocks can encode wrong assumptions about collaborators, so tests pass while integration fails |
| No infrastructure needed, so tests are fast and deterministic | Heavy mocking is often a sign of a design with too many collaborators |

The central tension is between precision and resilience. A mock that specifies every argument and the order of every call catches every change in behavior, including the changes you meant to make. Fowler's "Mocks Aren't Stubs" frames this as the difference between classical (state-based) and mockist (interaction-based) testing. A practical stance that serves most teams: mock only the outgoing commands that are the point of the test, at the boundaries of your own code, and use stubs, fakes, and real objects for everything else.

## Implementation notes

- **Mock roles, not objects.** Mock interfaces that describe a role the SUT needs (`ShipmentScheduler`), not concrete classes with many unrelated methods.
- **Only mock types you own.** Put an adapter around third-party APIs and mock the adapter; test the adapter itself against the real API.
- **Specify as little as possible.** Match only the arguments that matter (many libraries offer matchers such as "any string" or "object containing"). Do not assert order unless order is the requirement.
- **Do not verify stubbed queries.** If a method returns data, configure its answer and stop there; asserting that it was called is redundant with asserting the result.
- **Remember to verify.** Hand-written mocks need an explicit `verify()` call; many libraries verify automatically at the end of each test, or offer a hook to do it. A forgotten verify silently ignores missing calls.
- **Use lenient and strict modes deliberately.** A strict mock fails on any unexpected call; a lenient one ignores them. Strict is right when stray calls are dangerous; lenient is kinder to refactoring.
- **Back mocks with contract tests.** Because a mock encodes an assumption about its collaborator, check that assumption separately, with integration tests or [Consumer-Driven Contracts](../consumer-driven-contracts/).

## Known uses

- The mock object approach was introduced in the paper "Endo-Testing: Unit Testing with Mock Objects" by Tim Mackinnon, Steve Freeman, and Philip Craig at the XP2000 conference.
- jMock, created by members of that group, and EasyMock were early Java mocking libraries built around expectations and verification.
- Mockito made a "verify after" style popular in Java; Moq and NSubstitute do the same in .NET.
- Python's `unittest.mock`, Jest's and Vitest's `fn`, and Sinon.JS's `mock` and `spy` provide mocks and spies in their ecosystems.
- *Growing Object-Oriented Software, Guided by Tests* by Steve Freeman and Nat Pryce is a book-length worked example of mock-driven, outside-in design.

## Related patterns

- [Test Double](../test-double/): the umbrella category; a mock is the kind that verifies its own calls.
- [Test Spy](../test-spy/): records calls for later assertions; the most common alternative to a mock for checking outputs.
- [Test Stub](../test-stub/): supplies inputs instead of checking outputs; often used alongside a mock in the same test.
- [Fake Object](../fake-object/): a working lightweight implementation, preferred when state-based checks are possible.
- [Dependency Injection](../dependency-injection/): how the mock reaches the SUT.
- [Tell, Don't Ask](../tell-dont-ask/): the design style that produces objects whose behavior is best tested with mocks.
- [Fragile Test](../fragile-test/): the anti-pattern that over-specified mocks cause.
- [Test-Driven Development](../test-driven-development/): the practice in which mocks were invented and the mockist style developed.

## References and further reading

- Tim Mackinnon, Steve Freeman, and Philip Craig, "Endo-Testing: Unit Testing with Mock Objects", XP2000 conference, 2000.
- Steve Freeman, Tim Mackinnon, Nat Pryce, and Joe Walnes, "Mock Roles, not Objects", OOPSLA 2004 companion. <https://www.jmock.org/oopsla2004.pdf>
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. See "Mock Object". <http://xunitpatterns.com/Mock%20Object.html>
- Martin Fowler, "Mocks Aren't Stubs", martinfowler.com. <https://martinfowler.com/articles/mocksArentStubs.html>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020. Discusses when mocks help and when they make tests brittle. <https://www.manning.com/books/unit-testing>
- Node.js documentation, "Test runner: Mocking". <https://nodejs.org/api/test.html>
- Wikipedia, "Mock object". <https://en.wikipedia.org/wiki/Mock_object>
