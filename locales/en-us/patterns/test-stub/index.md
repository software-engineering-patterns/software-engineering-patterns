---
title: Test Stub
slug: test-stub
category: testing
kind: pattern
summary: Replace a collaborator with an object that returns canned answers, so a test can put the code under test into any situation, including errors, without touching the real dependency.
aliases:
  - Stub
  - Responder
  - Saboteur
tags:
  - unit-testing
  - test-doubles
  - isolation
  - state-verification
related:
  - test-double
  - mock-object
  - test-spy
  - fake-object
  - dummy-object
  - service-virtualization
  - dependency-injection
  - command-query-separation
---

# Test Stub

## Summary

A test stub is a [Test Double](../test-double/) that answers the calls made by the system under test (SUT) with values chosen by the test. It controls the SUT's *indirect inputs*: the data and errors the SUT receives from its collaborators rather than from its own parameters. Stubs check nothing themselves; the test asserts on what the SUT does with the answers. They are the simplest double and, in most suites, the most common.

## Also known as

Stub. Meszaros names two flavors: a **responder** returns valid values (a successful price, a found customer), and a **saboteur** returns errors or throws, to drive the SUT down its failure paths. Do not confuse a test stub with a [method stub](https://en.wikipedia.org/wiki/Method_stub), the placeholder implementation you write in production code while the real one is unfinished.

## Intent

Make the SUT's behavior under a given set of collaborator responses testable and repeatable, by replacing those collaborators with objects whose responses the test fully controls.

## Problem

A checkout page shows the cheapest shipping option that arrives within the promised delivery window. Behind it, a shipping service asks three carriers for quotes over their HTTP APIs and picks the best one. The rules are simple to state and full of edge cases: a carrier that is down must be skipped, quotes slower than the window must be ignored, ties need a deterministic winner, and if no carrier can deliver in time, checkout must show a clear error instead of a price of zero.

Testing these rules against the real carriers is hopeless. Their sandbox APIs return whatever prices they like, change without notice, and are never conveniently down when you need to test the "carrier is down" branch. You cannot make two carriers return the same price to test a tie. And each test takes seconds of network time.

The logic you want to test lives entirely in the shipping service. What it needs from the carriers is just input: a price and a transit time, or an error. You want to dictate that input.

## Context and forces

- **The SUT's behavior depends on what collaborators return.** Branches on found or not found, cheap or expensive, success or failure are driven by indirect inputs.
- **Real collaborators are hard to steer.** Getting a remote service to return a specific error, empty result, or edge-case value on demand is often impossible.
- **Failure paths matter most and are tested least.** Timeouts, outages, and malformed data are where production incidents come from.
- **Tests should assert on outcomes, not on how they were reached.** Checking which queries the SUT made couples the test to implementation details.
- **Stubs only know what you tell them.** A stub that returns a shape the real collaborator never produces makes a test that proves nothing.

## Solution

Have the SUT depend on an interface for the collaborator and pass, in the test, an object that implements that interface by returning prepared values. The test then:

1. **Configures the stub** with the responses the scenario needs, either hard-coded in a small stub class or set through a configurable stub.
2. **Exercises the SUT**, which calls the stub and receives the canned responses as if they came from the real collaborator.
3. **Verifies the SUT's result or state.** The stub plays no part in verification.

The participants are:

- **System under test**: the code whose logic depends on the collaborator's answers.
- **Collaborator interface**: the role the SUT queries, such as `CarrierRates`.
- **Test stub**: implements the interface and returns the test's chosen values or errors. A responder returns values; a saboteur fails.
- **Test**: configures the stub, exercises the SUT, and asserts on the outcome.

The distinction from neighboring doubles is about direction. A stub feeds data *into* the SUT. A [Test Spy](../test-spy/) and a [Mock Object](../mock-object/) watch calls coming *out* of the SUT. A [Fake Object](../fake-object/) also feeds data in, but through a working implementation with real state (an in-memory store you write to and read from), where a stub just returns what it was told. Stubs pair naturally with [Command-Query Separation](../command-query-separation/): stub the queries, and verify the commands with a spy or mock.

## Structure

```mermaid
sequenceDiagram
    participant Test
    participant SUT as Shipping service
    participant A as Stub carrier A (responder)
    participant B as Stub carrier B (saboteur)
    Test->>A: configure: 899 cents, 2 days
    Test->>B: configure: throw "carrier down"
    Test->>SUT: choose(parcel)
    SUT->>A: quote(parcel)
    A-->>SUT: 899 cents, 2 days
    SUT->>B: quote(parcel)
    B-->>SUT: error
    SUT-->>Test: carrier A at 899 cents
    Test->>Test: assert on the returned choice
```

Arrows into the stubs during the exercise are calls the SUT makes; the test never inspects them. The only assertion is on what the SUT returned, which is the point of a stub-based test: the stub controls the inputs, and the SUT's own output tells you whether its logic is right.

## Example

The shipping service queries every carrier in parallel, ignores failures and slow quotes, and picks the cheapest. It breaks ties by transit time and then by carrier name, so the result is deterministic.

```typescript
// cheapest-shipping.ts
export interface Parcel { weightGrams: number; destinationPostcode: string }
export interface CarrierQuote { carrier: string; amountCents: number; transitDays: number }

export interface CarrierRates {
  readonly carrier: string;
  quote(parcel: Parcel): Promise<CarrierQuote>;
}

export class NoCarrierAvailableError extends Error {
  constructor(readonly maxDays: number, readonly failures: readonly string[]) {
    super(`No carrier can deliver within ${maxDays} days`);
    this.name = "NoCarrierAvailableError";
  }
}

export class CheapestShipping {
  constructor(private readonly carriers: readonly CarrierRates[], private readonly maxDays: number) {}

  async choose(parcel: Parcel): Promise<CarrierQuote> {
    const results = await Promise.allSettled(this.carriers.map((c) => c.quote(parcel)));
    const failures: string[] = [];
    const eligible: CarrierQuote[] = [];
    results.forEach((result, i) => {
      if (result.status === "rejected") failures.push(this.carriers[i]!.carrier);
      else if (result.value.transitDays <= this.maxDays) eligible.push(result.value);
    });
    if (eligible.length === 0) throw new NoCarrierAvailableError(this.maxDays, failures);
    return eligible.toSorted(
      (a, b) => a.amountCents - b.amountCents || a.transitDays - b.transitDays || a.carrier.localeCompare(b.carrier),
    )[0]!;
  }
}
```

The stubs are tiny functions. One makes a responder, one a saboteur, and one a configurable stub whose answer depends on the input:

```typescript
// carrier-stubs.ts
import type { CarrierQuote, CarrierRates, Parcel } from "./cheapest-shipping.js";

export const responder = (carrier: string, amountCents: number, transitDays = 2): CarrierRates => ({
  carrier,
  quote: async () => ({ carrier, amountCents, transitDays }),
});

export const saboteur = (carrier: string, error: Error = new Error(`${carrier} unavailable`)): CarrierRates => ({
  carrier,
  quote: async () => {
    throw error;
  },
});

// Configurable stub: price by weight band, like a real rate card.
export const rateCard = (carrier: string, bands: Array<[maxGrams: number, cents: number]>, transitDays = 3): CarrierRates => ({
  carrier,
  quote: async (parcel: Parcel): Promise<CarrierQuote> => {
    const band = bands.find(([maxGrams]) => parcel.weightGrams <= maxGrams);
    if (!band) throw new Error(`${carrier} does not take parcels over ${bands.at(-1)?.[0]} g`);
    return { carrier, amountCents: band[1], transitDays };
  },
});
```

Each test reads as a small table of carrier behavior followed by one expectation about the choice:

```typescript
// cheapest-shipping.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { CheapestShipping, NoCarrierAvailableError, type Parcel } from "./cheapest-shipping.js";
import { rateCard, responder, saboteur } from "./carrier-stubs.js";

const parcel: Parcel = { weightGrams: 1_200, destinationPostcode: "97201" };

test("picks the cheapest carrier", async () => {
  const shipping = new CheapestShipping([responder("parcelco", 1_099), responder("swiftship", 899)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "swiftship");
});

test("skips a carrier that is down", async () => {
  const shipping = new CheapestShipping([saboteur("swiftship"), responder("parcelco", 1_099)], 5);

  const choice = await shipping.choose(parcel);

  assert.deepEqual(choice, { carrier: "parcelco", amountCents: 1_099, transitDays: 2 });
});

test("ignores quotes slower than the delivery window", async () => {
  const shipping = new CheapestShipping([responder("slowpost", 499, 7), responder("parcelco", 1_099, 3)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "parcelco");
});

test("breaks a price tie by speed", async () => {
  const shipping = new CheapestShipping([responder("parcelco", 899, 4), responder("swiftship", 899, 1)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "swiftship");
});

test("uses the carrier's weight band", async () => {
  const shipping = new CheapestShipping([rateCard("parcelco", [[1_000, 699], [5_000, 1_299]])], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.amountCents, 1_299);
});

test("reports which carriers failed when none can deliver", async () => {
  const shipping = new CheapestShipping([saboteur("swiftship"), responder("slowpost", 499, 9)], 5);

  await assert.rejects(shipping.choose(parcel), (error: unknown) => {
    assert.ok(error instanceof NoCarrierAvailableError);
    assert.deepEqual(error.failures, ["swiftship"]);
    return true;
  });
});
```

Notice what these tests do not do: none of them asks whether `quote` was called, or how many times. If the shipping service later caches quotes or calls carriers in a different order, every test still passes, because each one checks only the outcome. That is the main reason to prefer stubs over mocks for collaborators that answer questions.

## When to use

- The SUT's logic branches on what a collaborator returns, and you need to exercise each branch.
- You need failure inputs (errors, timeouts, empty results, malformed data) that the real collaborator cannot produce on demand. Saboteurs are the cheapest way to test error handling.
- The collaborator is nondeterministic, such as a clock, a random number source, or a live price feed, and the test needs a fixed value.
- The collaborator is slow, remote, or not yet built, and only its answers matter to the logic under test.
- The collaborator is a query, in the [Command-Query Separation](../command-query-separation/) sense, so there is no side effect to verify.

## When to not use

- The outcome you care about is a call the SUT makes, such as sending a message or charging a card. A stub cannot observe it; use a [Test Spy](../test-spy/) or a [Mock Object](../mock-object/).
- The collaborator has meaningful state across calls, such as a repository the SUT writes to and later reads from. Stubbing each call becomes tedious and brittle; a [Fake Object](../fake-object/) models it better.
- The real collaborator is fast and deterministic, like a value object or a pure calculation. Use it.
- The test's purpose is to check the integration itself: the HTTP request format, the SQL, the response parsing. A stub replaces exactly the code you need to test. Use the real dependency or a network-level stub server ([Service Virtualization](../service-virtualization/)).
- The SUT never calls the collaborator in this test. Pass a [Dummy Object](../dummy-object/), which states that intent more clearly.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Puts the SUT into any situation, including rare failures, on demand | Canned answers can diverge from what the real collaborator returns |
| Tests are fast and deterministic | Tests pass even when the integration with the real collaborator is broken |
| Assertions are on outcomes, so tests survive refactoring | Stubs with complex logic become a second implementation to maintain |
| Simplest kind of double to write and read | Stubbing deep call chains signals, and can hide, a design with too much coupling |
| Works hand-written or with any double library | Many stubbed calls per test make it hard to see which input matters |

The central tension is between control and realism. A stub gives you total control over what the SUT sees, which is what makes edge cases testable, and it is total fiction, which is why it cannot catch a misunderstanding of the real collaborator. Keep the fiction honest by building stub responses from the same types the real adapter returns, keeping stubs dumb (no logic beyond selecting an answer), and covering the real adapter with a smaller set of integration or contract tests.

## Implementation notes

- **Keep stubs dumb.** A stub should select an answer, not compute one. When a stub grows real logic, you have a [Fake Object](../fake-object/); make it one on purpose and test it.
- **Do not assert on stubs.** Verifying that a stubbed query was called duplicates the outcome assertion and couples the test to the implementation. If you feel the need, the call is probably a command, and you want a spy.
- **Name responders and saboteurs.** Helper functions like `responder` and `saboteur` make each test's scenario readable in one line.
- **Stub at your own boundary.** Stub your `CarrierRates` interface, not the HTTP client inside the adapter. Stubbing a third-party library's methods encodes guesses about how it behaves.
- **Use realistic values.** Real-looking prices, IDs, and dates make failures easier to understand and avoid accidental matches with defaults such as `0` or empty strings.
- **Stub time and randomness at the source.** Inject a clock and an ID generator, and pass fixed ones in tests, instead of patching globals.
- **Library stubs are fine.** Jest and Vitest `fn().mockResolvedValue(...)`, Sinon's `stub().resolves(...)`, Mockito's `when(...).thenReturn(...)`, and Moq's `Setup(...).Returns(...)` all create stubs. Prefer hand-written ones when they are as short, because they are fully type-checked and need no framework knowledge to read.

## Known uses

- Gerard Meszaros's *xUnit Test Patterns* defines Test Stub along with its responder and saboteur variants, and the configurable and hard-coded forms.
- Sinon.JS provides `sinon.stub()` with `returns`, `resolves`, `throws`, and `rejects` for both responder and saboteur stubs.
- Mockito's `when(...).thenReturn(...)` and `thenThrow(...)` are the standard way to stub in Java.
- WireMock and similar tools stub whole HTTP services at the network level, the same idea applied at the process boundary.
- Microsoft's .NET unit testing best practices distinguish stubs from mocks and recommend naming test doubles by their role.

## Related patterns

- [Test Double](../test-double/): the umbrella category; a stub is the double that supplies inputs.
- [Mock Object](../mock-object/): verifies outgoing calls; use it where a stub cannot observe the outcome.
- [Test Spy](../test-spy/): records outgoing calls for later assertions; often paired with stubs for queries.
- [Fake Object](../fake-object/): a working lightweight implementation, better than stubs when the collaborator has state.
- [Dummy Object](../dummy-object/): fills a parameter that is never used, where even a stub would be too much.
- [Service Virtualization](../service-virtualization/): stubbing at the network level, for whole remote services.
- [Dependency Injection](../dependency-injection/): how the stub gets into the SUT.
- [Command-Query Separation](../command-query-separation/): stub queries, verify commands.

## References and further reading

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. See "Test Stub". <http://xunitpatterns.com/Test%20Stub.html>
- Martin Fowler, "Mocks Aren't Stubs", martinfowler.com. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, "TestDouble", martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020. Distinguishes stubs (incoming interactions) from mocks (outgoing interactions). <https://www.manning.com/books/unit-testing>
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Microsoft, "Best practices for writing unit tests", .NET documentation. <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- Roy Osherove, *The Art of Unit Testing*, 2nd edition, Manning, 2013.
- Wikipedia, "Test double". <https://en.wikipedia.org/wiki/Test_double>
