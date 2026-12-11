---
title: Dummy Object
slug: dummy-object
category: testing
kind: pattern
summary: Pass a placeholder object that the code under test never uses, only to satisfy a parameter list or constructor, so the test stays short and says plainly what does not matter.
aliases:
  - Dummy
  - Dummy parameter
  - Dummy value
  - Placeholder
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - test-readability
related:
  - test-double
  - test-stub
  - fake-object
  - test-spy
  - null-object
  - object-mother
  - test-data-builder
  - interface-segregation-principle
---

# Dummy Object

## Summary

A dummy object is an argument you pass only because a signature demands it. The code under test stores it or ignores it, but never calls it on the path the test exercises. Using a dummy keeps irrelevant setup out of the test and tells the reader, at a glance, "this parameter plays no part in what is being checked". A good dummy fails loudly if anything does touch it.

## Also known as

Dummy, dummy parameter, dummy value, placeholder. Gerard Meszaros lists these names in *xUnit Test Patterns*, where Dummy Object is the simplest of the five kinds of [test double](https://en.wikipedia.org/wiki/Test_double). He groups it with value patterns because it is chosen for its irrelevance rather than for any behavior.

## Intent

Satisfy a required parameter, field, or constructor argument with the cheapest possible stand-in when the value is irrelevant to the behavior under test, and make that irrelevance explicit.

## Problem

You want to test that an invoice adds up its line items correctly. The `Invoice` constructor takes a `Customer`, because the invoice will eventually print a billing address and look up a payment term. Building a real customer means building an `Address`, a `PaymentTerms` object, and a `CreditProfile`, which in turn wants a credit bureau client. None of it affects the arithmetic you came to test.

So the test grows ten lines of setup that have nothing to do with its point. Worse, those lines say the wrong thing: a reader sees a customer in Lisbon with net-30 terms and a credit limit of 5,000 euros and reasonably assumes those details matter to the subtotal. When someone later adds a required field to `Customer`, this test breaks too, even though it never cared about customers. Meszaros calls the general problem an obscure test: the test's essential details are buried under incidental ones.

The same thing happens with services. A `ParcelPlanner` takes a logger, a metrics client, and an alerting client in its constructor, and you are testing a pure method that splits items into parcels. Constructing real collaborators, or carefully configured mocks, for objects the method never touches is wasted effort and misleading noise.

## Context and forces

- **Signatures are fixed by production needs.** Constructors and methods require arguments that a particular code path may not use.
- **Tests are documentation.** Every value in a test suggests that it matters. Irrelevant detail misleads readers.
- **Setup cost should match relevance.** Building elaborate objects for unused parameters slows writing and maintenance.
- **Silent misuse is dangerous.** If a "dummy" is secretly used, the test may pass for the wrong reason.
- **Type systems resist placeholders.** In TypeScript, `null` or `{}` usually needs a cast, and a cast that lies can hide a real dependency.

## Solution

Pass an object that conforms to the required type, carries no meaningful state, and does nothing. Name it so the reader knows it is a placeholder (`dummyCustomer`, `unusedLogger`). Ideally, make it throw a descriptive error if any member is accessed, so that the day the SUT starts depending on it, the test fails immediately and points at the cause.

The participants are:

- **System under test (SUT)**: the code whose signature requires the argument.
- **Required collaborator type**: the interface or class the parameter is declared as.
- **Dummy object**: a stand-in of that type that is never meaningfully used.
- **Test**: passes the dummy and asserts only on behavior that does not involve it.

A dummy differs from the other doubles by what is expected of it. A [Test Stub](../test-stub/) must return useful values, a [Test Spy](../test-spy/) must record calls, and a [Fake Object](../fake-object/) must work. A dummy must merely exist.

## Structure

```mermaid
flowchart LR
    T[Test] -->|creates| D["dummy Customer"]
    T -->|"new Invoice(dummy, taxPolicy)"| S[Invoice SUT]
    T -->|"addLine, subtotalCents"| S
    S -.->|"holds reference, never calls"| D
    D -.->|"throws if touched"| X[Descriptive error]
```

The test creates a dummy and hands it to the SUT alongside the collaborators that matter. The SUT keeps a reference to the dummy but, on the path the test exercises, never reads from or calls it. If a future change does touch it, the dummy throws an error naming itself and the member that was accessed.

## Example

The production code: an invoice that needs a customer for rendering, and a tax policy for totals.

```typescript
export interface Customer {
  readonly id: string;
  readonly billingAddress: { line1: string; city: string; country: string };
  paymentTermsDays(): number;
}

export interface TaxPolicy {
  rateFor(sku: string): number; // for example 0.23 for 23 percent
}

export class Invoice {
  private readonly lines: Array<{ sku: string; unitPriceCents: number; quantity: number }> = [];

  constructor(private readonly customer: Customer, private readonly taxPolicy: TaxPolicy) {}

  addLine(sku: string, unitPriceCents: number, quantity: number): void {
    if (quantity <= 0) throw new RangeError("quantity must be positive");
    this.lines.push({ sku, unitPriceCents, quantity });
  }

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  }

  taxCents(): number {
    return this.lines.reduce(
      (sum, l) => sum + Math.round(l.unitPriceCents * l.quantity * this.taxPolicy.rateFor(l.sku)),
      0,
    );
  }

  dueDate(issuedOn: Date): Date {
    const due = new Date(issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays());
    return due;
  }
}
```

A reusable dummy factory. It uses a `Proxy` so that any property access throws, with an exception for the few symbol and `then` lookups that runtimes and assertion libraries perform when inspecting or awaiting a value.

```typescript
export function dummy<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      if (typeof property === "symbol" || property === "then") return undefined;
      throw new Error(`Dummy ${name} was used: tried to access "${property}". Pass a real object, stub, or fake instead.`);
    },
  });
}
```

The tests. The arithmetic tests pass a dummy customer, and the due-date test, which does need the customer, uses a minimal stub instead.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const flatTax: TaxPolicy = { rateFor: () => 0.2 };

test("subtotal sums unit price times quantity across lines", () => {
  const invoice = new Invoice(dummy<Customer>("customer"), flatTax);
  invoice.addLine("MUG-01", 1_250, 2);
  invoice.addLine("TEA-02", 899, 1);

  assert.equal(invoice.subtotalCents(), 3_399);
});

test("tax is computed per line and rounded to the cent", () => {
  const invoice = new Invoice(dummy<Customer>("customer"), flatTax);
  invoice.addLine("MUG-01", 1_249, 1);

  assert.equal(invoice.taxCents(), 250);
});

test("due date follows the customer's payment terms", () => {
  const net30: Customer = { ...dummy<Customer>("customer"), paymentTermsDays: () => 30 };
  const invoice = new Invoice(net30, dummy<TaxPolicy>("taxPolicy"));

  assert.deepEqual(invoice.dueDate(new Date("2026-04-01T00:00:00Z")), new Date("2026-05-01T00:00:00Z"));
});
```

There is a trap in the last test worth spelling out: spreading a proxy copies only its own enumerable properties, and this proxy has none, so `net30` is an ordinary object with one method. If `dueDate` later reads `customer.billingAddress`, it gets `undefined` rather than an error. That is acceptable for a stub, but it shows why a dummy should be passed as is and never partially "filled in". When a test needs some behavior, write a proper [Test Stub](../test-stub/).

Here is the same idea applied to service constructors, where dummies are most common:

```typescript
interface Logger { info(message: string, fields?: Record<string, unknown>): void }
interface Alerting { page(summary: string): Promise<void> }

export class ParcelPlanner {
  constructor(
    private readonly maxParcelGrams: number,
    private readonly logger: Logger,
    private readonly alerting: Alerting,
  ) {}

  split(items: ReadonlyArray<{ sku: string; grams: number }>): Array<Array<{ sku: string; grams: number }>> {
    const parcels: Array<Array<{ sku: string; grams: number }>> = [];
    let current: Array<{ sku: string; grams: number }> = [];
    let weight = 0;
    for (const item of [...items].sort((a, b) => b.grams - a.grams)) {
      if (item.grams > this.maxParcelGrams) throw new RangeError(`${item.sku} exceeds parcel limit`);
      if (weight + item.grams > this.maxParcelGrams) {
        parcels.push(current);
        current = [];
        weight = 0;
      }
      current.push(item);
      weight += item.grams;
    }
    if (current.length > 0) parcels.push(current);
    return parcels;
  }
}

test("items are packed heaviest first into parcels under the limit", () => {
  const planner = new ParcelPlanner(5_000, dummy<Logger>("logger"), dummy<Alerting>("alerting"));

  const parcels = planner.split([
    { sku: "KETTLE", grams: 1_800 },
    { sku: "CAST-IRON-PAN", grams: 3_900 },
    { sku: "MUG-01", grams: 400 },
  ]);

  assert.deepEqual(parcels.map((p) => p.map((i) => i.sku)), [["CAST-IRON-PAN"], ["KETTLE", "MUG-01"]]);
});
```

## When to use

- A constructor or method requires a collaborator that the path under test never touches.
- Building a real instance of the argument is expensive, involves unrelated dependencies, or invites irrelevant detail.
- You want the test to communicate that a parameter is irrelevant, not merely leave the reader to guess.
- You want an early warning if a supposedly irrelevant dependency becomes relevant.
- You are setting up a fixture object (for example an order) whose required fields include objects the test does not care about.

## When to not use

- The SUT reads data from the argument. Use a [Test Stub](../test-stub/) or a real value object built with a [Test Data Builder](../test-data-builder/).
- The test needs to verify a call to the argument. Use a [Test Spy](../test-spy/) or [Mock Object](../mock-object/).
- The argument is a simple value type, such as a string or a small record. A literal value like `"irrelevant-sku"` is clearer than a proxy.
- The production code itself needs a harmless do-nothing collaborator, such as a logger that discards output. That is a [Null Object](../null-object/), a production design choice with safe behavior, not a test placeholder that throws.
- You find yourself passing three or four dummies to every test of a class. That points to a constructor that does too much; consider splitting the class or applying the [Interface Segregation Principle](../interface-segregation-principle/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes irrelevant setup from tests | Requires casts or proxies in statically typed languages |
| States explicitly which inputs do not matter | A non-throwing dummy (such as `{} as Customer`) can hide real use |
| Costs almost nothing to create | Frequent dummies can mask a design problem in the SUT |
| A throwing dummy detects new, unexpected dependencies | Throwing proxies can trip debuggers and pretty-printers that inspect objects |
| Insulates tests from changes to irrelevant types | Tests may silently cover less than intended if the SUT's path changes |

The central tension is brevity versus safety. The shortest dummy is `null` or `{} as Customer`: one token, zero ceremony, and no protection if the SUT starts using it, at which point the test fails with an obscure `TypeError` or, worse, passes by reading `undefined`. A throwing dummy costs a helper function once and then turns every misuse into a clear, named error. In TypeScript, write that helper once per codebase and use it everywhere.

## Implementation notes

- **Prefer throwing to silent.** `null as unknown as Customer` compiles, but a misuse surfaces far from the cause. The proxy above names the dummy and the member.
- **Let runtime probes through.** Test runners, `util.inspect`, and `await` check for symbols and a `then` property. Returning `undefined` for those avoids spurious failures.
- **Name dummies for intent.** `dummy<Customer>("customer")` or a variable called `anyCustomer` tells readers more than `customer`.
- **Optional parameters beat dummies.** If production code genuinely works without a collaborator, consider making it optional instead of forcing every caller (and test) to supply one.
- **Dummy values, too.** For primitive parameters, Meszaros suggests obviously meaningless literals. Values like `"unused-order-id"` or `-1` signal irrelevance as clearly as a dummy object does.
- **Mocking libraries.** A strict mock with no expectations behaves like a throwing dummy: any call fails the test. A lenient mock behaves like a silent dummy and inherits its risks.

## Known uses

- Meszaros's canonical example passes a `DummyCustomer` to an `Invoice` constructor when testing line items, the same scenario as the example above.
- Mockito's `mock(Customer.class)` is frequently used as a dummy in Java tests: a placeholder that returns default values when called.
- Jest and Vitest users commonly pass `{} as Logger` or `jest.fn()` placeholders for collaborators a test does not exercise.
- Python's `unittest.mock` documentation offers `sentinel` objects, unique placeholders that tests pass through code and compare by identity, a close cousin of the dummy value.

## Related patterns

- [Test Double](../test-double/): the umbrella term; the dummy is the double with no behavior at all.
- [Test Stub](../test-stub/): use when the SUT actually reads from the collaborator.
- [Test Spy](../test-spy/): use when the test must check calls to the collaborator.
- [Fake Object](../fake-object/): use when the SUT needs the collaborator to work.
- [Null Object](../null-object/): a production object with safe, do-nothing behavior; a dummy is a test placeholder that should never be used.
- [Object Mother](../object-mother/): supplies realistic, named test objects when the values do matter.
- [Test Data Builder](../test-data-builder/): builds objects with sensible defaults, often a better choice than a dummy for value objects.
- [Interface Segregation Principle](../interface-segregation-principle/): many dummies per test often signal an interface that is too broad.

## References and further reading

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, "Dummy Object", xunitpatterns.com. <http://xunitpatterns.com/Dummy%20Object.html>
- Martin Fowler, "Mocks Aren't Stubs", martinfowler.com, 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, "TestDouble", martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Google Testing Blog, "Testing on the Toilet: Know Your Test Doubles", 2013. <https://testing.googleblog.com/2013/07/testing-on-toilet-know-your-test-doubles.html>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, chapter 13, "Test Doubles". <https://abseil.io/resources/swe-book/html/ch13.html>
- Microsoft, "Unit testing best practices for .NET", Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- MDN Web Docs, "Proxy". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
