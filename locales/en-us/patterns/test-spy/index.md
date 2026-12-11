---
title: Test Spy
slug: test-spy
category: testing
kind: pattern
summary: Stand in for a dependency, record every call the code under test makes to it, and let the test inspect those calls afterward.
aliases:
  - Spy
  - Recording double
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - behavior-verification
related:
  - test-double
  - mock-object
  - test-stub
  - fake-object
  - dummy-object
  - arrange-act-assert
  - custom-assertion
  - observer
---

# Test Spy

## Summary

A test spy replaces a dependency of the code under test and quietly records how it was called: which methods, with which arguments, how many times, in what order. After the code runs, the test reads that record and asserts on it with ordinary assertions. Spies are the most direct way to check side effects that leave no trace in a return value, such as an email sent, an event published, or a metric emitted.

## Also known as

Spy, recording double. Gerard Meszaros named it in *xUnit Test Patterns* as one of the five kinds of [test double](https://en.wikipedia.org/wiki/Test_double). Mocking libraries blur the vocabulary: Jest's `jest.fn()` and Vitest's `vi.fn()` create spies, Sinon calls them spies explicitly, and Mockito's `verify` style is spy-like even though the objects are called mocks.

## Intent

Capture the indirect outputs of the system under test (SUT), meaning the calls it makes to other components, so the test can verify them after the fact, in the assertion phase, with the same tools it uses for everything else.

## Problem

A refund service does three things when a refund is approved: it asks the payment gateway to return the money, it tells the customer by email, and it writes an audit record. The method returns only the refund's ID.

The first test checks the return value and passes. A month later, a refactoring moves the email call inside a branch that only runs for partial refunds, and full refunds stop notifying customers. Every test is still green, because no test can see the email. The requirement "notify the customer" was never tested at all: Meszaros calls this an untested requirement.

You could assert on a real email inbox, but that is slow and brittle. You could use a [Mock Object](../mock-object/) set up with expectations before the act step, but then the test reads backward: the assertions come first, and when the mock fails it fails deep inside the SUT with a message about an "unexpected call" rather than a clear diff. And some details are not knowable in advance. The email contains the refund ID, which the SUT generates, so an up-front expectation cannot list the exact arguments.

## Context and forces

- **Side effects matter.** Many requirements are about what a unit causes elsewhere, not what it returns.
- **Tests read best as arrange, act, assert.** Verification belongs after the action, next to the other assertions.
- **Some arguments are unpredictable.** Generated IDs, timestamps, and computed totals are easier to check after the fact, by extracting them and comparing them to the SUT's other outputs.
- **Over-verification makes tests fragile.** Every recorded call you assert on is a claim about implementation. Assert on too many and refactoring breaks tests.
- **Failures should be readable.** A test failure that shows "expected one email to `ana@example.com`, got zero" is worth far more than a stack trace from inside the SUT.
- **The SUT may swallow exceptions.** If the SUT catches errors from its dependencies, a mock that throws on an unexpected call may never surface the failure.

## Solution

Build a double that implements the dependency's interface, records each call in a list the test can read, and returns something harmless (or, combined with a [Test Stub](../test-stub/), something configured). Install it in the SUT, run the action, then query the recording and assert on it.

The participants are:

- **System under test**: the code whose outgoing calls you want to verify.
- **Depended-on component (DOC)**: the interface the SUT calls, for example `CustomerNotifier`.
- **Test spy**: an implementation of the DOC that records calls. Meszaros calls the accessors that expose the recording a retrieval interface.
- **Test method**: arranges the spy, exercises the SUT, and asserts on the recorded calls.

The difference from a mock object is when and where verification happens. A mock is told in advance what to expect and checks during or at the end of the run, often throwing from inside the SUT. A spy expects nothing; it is a passive observation point, and the test does all the judging afterward.

## Structure

```mermaid
sequenceDiagram
    participant T as Test
    participant S as RefundService (SUT)
    participant N as NotifierSpy
    T->>N: create spy
    T->>S: construct with spy
    T->>S: approveRefund(request)
    S->>N: refundIssued(email, refundId, amount)
    N-->>N: record call
    S-->>T: refundId
    T->>N: read recorded calls
    T->>T: assert on calls and return value
```

The test owns the spy and hands it to the SUT. During the act step, the SUT calls the spy as if it were the real notifier, and the spy writes each call into its log. In the assert step the test reads the log and compares it with what it expects, often cross-checking values the SUT returned (here, the refund ID).

## Example

The SUT and its dependencies:

```typescript
export interface PaymentGateway {
  refund(paymentId: string, amountCents: number): Promise<{ refundId: string }>;
}

export interface CustomerNotifier {
  refundIssued(email: string, details: { refundId: string; amountCents: number; currency: string }): Promise<void>;
}

export interface AuditLog {
  record(event: { type: string; actor: string; subjectId: string; at: Date }): void;
}

export interface RefundRequest {
  paymentId: string;
  customerEmail: string;
  amountCents: number;
  currency: string;
  approvedBy: string;
}

export class RefundService {
  constructor(
    private readonly gateway: PaymentGateway,
    private readonly notifier: CustomerNotifier,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async approveRefund(request: RefundRequest): Promise<string> {
    const { refundId } = await this.gateway.refund(request.paymentId, request.amountCents);
    await this.notifier.refundIssued(request.customerEmail, {
      refundId,
      amountCents: request.amountCents,
      currency: request.currency,
    });
    this.audit.record({ type: "refund.approved", actor: request.approvedBy, subjectId: refundId, at: this.now() });
    return refundId;
  }
}
```

A hand-written spy is a small class. It is often the clearest option because its retrieval interface can speak the domain's language.

```typescript
export class NotifierSpy implements CustomerNotifier {
  readonly refundNotices: Array<{ email: string; refundId: string; amountCents: number; currency: string }> = [];

  async refundIssued(email: string, details: { refundId: string; amountCents: number; currency: string }): Promise<void> {
    this.refundNotices.push({ email, ...details });
  }
}
```

For one-off functions, a generic, typed spy function avoids boilerplate. This is roughly what `jest.fn()` and `vi.fn()` do, minus their many extras.

```typescript
export interface SpyFn<A extends unknown[], R> {
  (...args: A): R;
  readonly calls: ReadonlyArray<A>;
}

export function createSpy<A extends unknown[], R>(impl: (...args: A) => R): SpyFn<A, R> {
  const calls: A[] = [];
  const spy = (...args: A): R => {
    calls.push(args);
    return impl(...args);
  };
  return Object.assign(spy, { calls });
}
```

The tests. The gateway is a stub (it supplies an indirect input, the refund ID); the notifier and audit log are spies (they capture indirect outputs).

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const request: RefundRequest = {
  paymentId: "pay_9001",
  customerEmail: "ana@example.com",
  amountCents: 4_500,
  currency: "EUR",
  approvedBy: "agent_17",
};

function setUp() {
  const gateway: PaymentGateway = { refund: async () => ({ refundId: `re_${Math.random().toString(36).slice(2)}` }) };
  const notifier = new NotifierSpy();
  const record = createSpy((_event: Parameters<AuditLog["record"]>[0]) => {});
  const service = new RefundService(gateway, notifier, { record }, () => new Date("2026-05-01T09:30:00Z"));
  return { service, notifier, record };
}

test("approving a refund tells the customer exactly once, with the refund ID", async () => {
  const { service, notifier } = setUp();

  const refundId = await service.approveRefund(request);

  assert.deepEqual(notifier.refundNotices, [
    { email: "ana@example.com", refundId, amountCents: 4_500, currency: "EUR" },
  ]);
});

test("approving a refund writes an audit record naming the approver", async () => {
  const { service, record } = setUp();

  const refundId = await service.approveRefund(request);

  assert.equal(record.calls.length, 1);
  const [event] = record.calls[0];
  assert.equal(event.type, "refund.approved");
  assert.equal(event.actor, "agent_17");
  assert.equal(event.subjectId, refundId);
});
```

Notice how the first test handles the unpredictable refund ID: it takes the value the SUT returned and uses it in the expected notice. A mock configured before the act step could not do that without argument matchers.

## When to use

- A requirement is about a side effect: a message sent, an event published, a log or metric written, a cache invalidated.
- You want assertions to appear after the act step, in the order a reader expects.
- Arguments contain values you only know after the SUT runs, such as generated IDs or timestamps.
- The SUT catches exceptions from its dependencies, so a mock that throws on unexpected calls would be silenced.
- The call happens on another thread, in a callback, or inside a framework, where failing fast from inside the double would not reach the test runner.
- You need to check "not called" as clearly as "called": an empty recording is easy to assert on.

## When to not use

- The outcome is visible in the SUT's return value or state. Assert on that instead; it couples the test far less to implementation.
- The dependency is a query that feeds data into the SUT. Use a [Test Stub](../test-stub/); asserting that a read happened is almost always over-specification.
- The SUT holds a stateful conversation with the dependency. A [Fake Object](../fake-object/) lets you assert on resulting state rather than on calls.
- The protocol itself is the requirement and the order of many calls matters strictly. A [Mock Object](../mock-object/) with ordered expectations, or a dedicated protocol test, may say it more directly.
- The dependency is not used on the path under test. Pass a [Dummy Object](../dummy-object/).
- You are tempted to spy on private methods of the SUT itself. That tests implementation, not behavior; restructure instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Makes invisible side effects testable | Every asserted call couples the test to how the SUT is built |
| Keeps verification in the assert phase, so tests read top to bottom | Easy to over-verify: asserting on every call turns tests brittle |
| Handles unpredictable arguments by checking after the fact | Failures surface late, after the SUT has run, rather than at the faulty call |
| Works when the SUT swallows exceptions or runs code asynchronously | Generic spies record loosely typed calls unless you invest in typing |
| Hand-written spies give a readable, domain-specific retrieval interface | Spying on partial real objects mixes real and recorded behavior confusingly |

The central tension is visibility versus coupling. A spy lets you see everything the SUT says to its neighbors, and the temptation is to check all of it. Check only the outgoing calls that are part of the unit's contract with the outside world, the ones a product owner would recognize as requirements ("the customer is notified"), and leave incidental calls unasserted. Freeman and Pryce's guideline in *Growing Object-Oriented Software, Guided by Tests*, "allow queries; expect commands", applies equally well to spies: let reads happen freely and verify only the calls that change the world.

## Implementation notes

- **Prefer domain-shaped retrieval.** `notifier.refundNotices` reads better than `notifier.calls[0][1].details`. Wrap generic spies in a [Custom Assertion](../custom-assertion/) when the same checks repeat.
- **Assert on the whole call list when it is small.** `deepEqual` against a one-element array catches both "called twice" and "wrong arguments".
- **Combine with stubbing deliberately.** A spy can also return configured values, which makes it a recording stub. That is fine, but keep the two roles clear in the test's wording.
- **Self Shunt.** Meszaros and others describe a variation where the test class itself implements the dependency interface and passes `this` to the SUT. In TypeScript, an object literal inside the test usually serves the same purpose more cleanly.
- **Spying on real objects.** `jest.spyOn` and `vi.spyOn` wrap a real method and record calls while still calling through. Use this sparingly; restore the original afterward (`mockRestore`) or the spy leaks into later tests.
- **Reset between tests.** A spy created at module level accumulates calls across tests. Create spies inside each test or reset them in a `beforeEach` hook, in line with a [Fresh Fixture](../fresh-fixture/).

## Known uses

- Jest's `jest.fn()` and `jest.spyOn()` record calls in `mock.calls` and `mock.results` for later assertions.
- Vitest's `vi.fn()` and `vi.spyOn()` offer the same model.
- Sinon.JS provides standalone spies for JavaScript, with call-inspection methods such as `calledWith`.
- Mockito for Java supports spy-style verification with `verify` after the act step, and `ArgumentCaptor` to extract arguments.
- Python's `unittest.mock.Mock` records `call_args_list` for assertions after the fact.

## Related patterns

- [Test Double](../test-double/): the umbrella term; a spy is the double that records outgoing calls.
- [Mock Object](../mock-object/): also verifies outgoing calls, but against expectations set up before the act step.
- [Test Stub](../test-stub/): controls indirect inputs; spies observe indirect outputs, and one double often does both.
- [Fake Object](../fake-object/): a working implementation; tests assert on its state rather than on recorded calls.
- [Dummy Object](../dummy-object/): never called at all; if a dummy starts receiving calls, you probably need a spy or stub.
- [Arrange-Act-Assert](../arrange-act-assert/): the test shape that spies support naturally.
- [Custom Assertion](../custom-assertion/): packages repeated checks over a spy's recording.
- [Observer](../observer/): a spy is often just a test observer subscribed to the SUT's events.

## References and further reading

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, "Test Spy", xunitpatterns.com. <http://xunitpatterns.com/Test%20Spy.html>
- Martin Fowler, "Mocks Aren't Stubs", martinfowler.com, 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, "TestDouble", martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, chapter 13, "Test Doubles". <https://abseil.io/resources/swe-book/html/ch13.html>
- Jest documentation, "Mock Functions". <https://jestjs.io/docs/mock-function-api>
- Vitest documentation, "Vi". <https://vitest.dev/api/vi.html>
- Wikipedia, "Test double". <https://en.wikipedia.org/wiki/Test_double>
