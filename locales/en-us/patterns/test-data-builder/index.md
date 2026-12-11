---
title: Test Data Builder
slug: test-data-builder
category: testing
kind: pattern
summary: Build the objects a test needs through a small builder that supplies safe defaults, so each test states only the values that matter to it.
aliases:
  - Builder for tests
  - Test Builder
tags:
  - test-data
  - unit-testing
  - readability
  - maintainability
related:
  - object-mother
  - builder
  - fluent-interface
  - immutable-object
  - four-phase-test
  - fresh-fixture
  - custom-assertion
  - parameterized-test
---

# Test Data Builder

## Summary

A Test Data Builder is a small class (or function) that knows how to make a valid instance of a domain object, starting from sensible defaults. A test asks the builder for an object and overrides only the fields that matter to the behavior under test, so the test reads as a statement of what is special about this case. When the domain object's constructor changes, you fix one builder instead of hundreds of tests.

## Also known as

Builder for tests, Test Builder. Nat Pryce introduced the name in a 2007 article that presented it as an alternative to the [Object Mother](../object-mother/), and the pattern became widely known through Steve Freeman and Nat Pryce's book *Growing Object-Oriented Software, Guided by Tests*.

## Intent

Make test setup short, intention-revealing, and resistant to change, by separating "how do I build a valid object of this type" (written once, in the builder) from "what is different about the object this test needs" (written in each test).

## Problem

Imagine the order service of an online store. An `Order` holds a customer, a shipping address, a list of order lines with prices in cents, a currency, a status, and a creation timestamp. The constructor validates all of it: the currency must match every line, quantities must be positive, and the address must have a postal code. That is good production code. It is also a tax on every test.

A test for "orders over $100 ship free" has to build a complete, valid order. So it writes out a customer with an email, an address with a street, a city, and a postal code, two order lines with SKUs and quantities, a currency, a status, and a date. Thirty lines of setup surround one interesting fact: the subtotal is above $100. A reader has to scan all thirty lines to find it, and cannot tell which of the other values are deliberate and which are filler.

Now multiply that by the two hundred tests that touch orders. When the team adds a required `channel` field ("web", "mobile", "store"), every one of those tests stops compiling. Most of them do not care about the channel at all. This is the brittleness Nat Pryce described: setup code duplicated across tests couples every test to the shape of the constructor.

A common first fix is a [Test Utility Method](http://xunitpatterns.com/Test%20Utility%20Method.html) such as `createOrder()`, or an Object Mother with named factory methods: `TestOrders.freeShippingOrder()`, `TestOrders.canceledByCustomerOrder()`. These help, but each new combination of interesting values needs a new method, and the methods hide which values make the object special. Six months later the Object Mother has forty near-duplicate methods and nobody dares to change one.

## Context and forces

- **Domain objects should be valid on construction.** You do not want to loosen production constructors just to make tests easier.
- **Tests should say only what matters.** Irrelevant detail in setup hides the cause of the expected outcome; Gerard Meszaros calls this an Obscure Test.
- **Setup must be cheap to change.** A constructor change should not ripple through every test file.
- **Each test wants a slightly different object.** Fixed, named examples do not scale with the number of combinations.
- **Tests must stay independent.** Shared, mutable test objects let one test's changes leak into another.
- **Defaults can lie.** If a default value quietly matters to a test, the test passes for a reason nobody wrote down.

## Solution

For each domain type that tests build often, write a builder with three properties.

1. **Every field has a safe default.** A fresh builder, with nothing overridden, produces a valid, unremarkable object: a real-looking customer, one order line, a normal currency.
2. **Each field can be overridden with an intention-revealing method.** `withShippingCountry("CA")`, `withLines(...)`, `placedAt(date)`. These methods form a small [Fluent Interface](../fluent-interface/) that reads like a description of the object.
3. **`build()` calls the real constructor or factory.** The builder never bypasses validation, so tests cannot create objects that production code could never create.

The participants are:

- **Product**: the domain object under construction, such as `Order`.
- **Test Data Builder**: holds the current value of each field, starting from defaults, and exposes `with...` methods and `build()`.
- **Nested builders**: builders for the parts (customer, address, order line), which the parent builder uses for its own defaults and which tests can pass in.
- **Entry functions**: short functions such as `anOrder()` and `aCustomer()` that create a builder and make test code read naturally.

Builders compose. An order builder's default customer comes from `aCustomer().build()`, and a test that cares about the customer passes `aCustomer().withLoyaltyTier("gold")`. The test still says nothing about addresses, SKUs, or timestamps.

Make the builder immutable, or at least make each `with...` method return a fresh copy. Then a test can derive variants from a common base (`const base = anOrder().inCurrency("EUR")`) without one variant leaking into another, which matters when you combine builders with a [Parameterized Test](../parameterized-test/).

How this differs from its neighbors:

- The Gang of Four [Builder](../builder/) separates the construction of a complex object from its representation, often to build objects step by step in production code. A Test Data Builder borrows the shape, but its purpose is defaults: it exists so that tests can omit things.
- An [Object Mother](../object-mother/) hands out named, ready-made examples. A Test Data Builder hands out a starting point plus the means to vary it. The two combine well: an Object Mother method can be a one-line wrapper around a builder with a few overrides.

## Structure

```mermaid
classDiagram
    class Test
    class OrderBuilder {
        -customer: CustomerBuilder
        -lines: OrderLineBuilder[]
        -currency: Currency
        +withCustomer(b) OrderBuilder
        +withLines(...b) OrderBuilder
        +inCurrency(c) OrderBuilder
        +build() Order
    }
    class CustomerBuilder {
        +withEmail(e) CustomerBuilder
        +build() Customer
    }
    class OrderLineBuilder {
        +withSku(s) OrderLineBuilder
        +withUnitPrice(c) OrderLineBuilder
        +build() OrderLine
    }
    class Order
    Test --> OrderBuilder : anOrder().with...()
    OrderBuilder --> CustomerBuilder : default and override
    OrderBuilder --> OrderLineBuilder : default and override
    OrderBuilder ..> Order : build() via real constructor
```

The test starts from `anOrder()`, overrides what it cares about, and calls `build()`. The order builder holds nested builders rather than finished parts, so it can build them late, after any override (such as a currency) has been applied. Only `build()` touches the real constructor, which keeps all validation in force.

## Example

The domain code below is ordinary production TypeScript: an `Order` with a validating factory and a shipping rule.

```typescript
// domain/order.ts
export type Currency = "USD" | "EUR" | "CAD";

export interface Address {
  readonly street: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
}

export interface Customer {
  readonly id: string;
  readonly email: string;
  readonly loyaltyTier: "standard" | "gold";
}

export interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
  readonly currency: Currency;
}

export class Order {
  private constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly shippingAddress: Address,
    readonly lines: readonly OrderLine[],
    readonly currency: Currency,
    readonly placedAt: Date,
  ) {}

  static create(props: {
    id: string;
    customer: Customer;
    shippingAddress: Address;
    lines: readonly OrderLine[];
    currency: Currency;
    placedAt: Date;
  }): Order {
    if (props.lines.length === 0) throw new Error("An order needs at least one line");
    for (const line of props.lines) {
      if (line.quantity <= 0) throw new Error(`Invalid quantity for ${line.sku}`);
      if (line.currency !== props.currency) throw new Error(`Currency mismatch on ${line.sku}`);
    }
    if (!props.shippingAddress.postalCode) throw new Error("Postal code is required");
    return new Order(props.id, props.customer, props.shippingAddress, props.lines,
      props.currency, props.placedAt);
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}

export function shippingCostCents(order: Order): number {
  if (order.shippingAddress.country !== "US") return 2_500;
  if (order.customer.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 10_000 ? 0 : 799;
}
```

The builders live with the tests. Each `with...` method returns a new builder, so a builder value can be shared and extended safely.

```typescript
// test/builders.ts
import { Order, type Address, type Currency, type Customer, type OrderLine } from "../domain/order";

let nextId = 1;
const uniqueId = (prefix: string) => `${prefix}-${nextId++}`;

export class CustomerBuilder {
  private constructor(private readonly props: Customer) {}
  static default(): CustomerBuilder {
    return new CustomerBuilder({ id: uniqueId("cust"), email: "pat@example.com", loyaltyTier: "standard" });
  }
  withEmail(email: string) { return new CustomerBuilder({ ...this.props, email }); }
  withLoyaltyTier(loyaltyTier: Customer["loyaltyTier"]) {
    return new CustomerBuilder({ ...this.props, loyaltyTier });
  }
  build(): Customer { return { ...this.props }; }
}

export class OrderLineBuilder {
  private constructor(private readonly props: Omit<OrderLine, "currency">) {}
  static default(): OrderLineBuilder {
    return new OrderLineBuilder({ sku: "SKU-MUG-01", quantity: 1, unitPriceCents: 1_500 });
  }
  withSku(sku: string) { return new OrderLineBuilder({ ...this.props, sku }); }
  withQuantity(quantity: number) { return new OrderLineBuilder({ ...this.props, quantity }); }
  withUnitPrice(unitPriceCents: number) { return new OrderLineBuilder({ ...this.props, unitPriceCents }); }
  // The order decides the currency, so lines always match unless a test says otherwise.
  build(currency: Currency): OrderLine { return { ...this.props, currency }; }
}

interface OrderDraft {
  id: string;
  customer: CustomerBuilder;
  shippingAddress: Address;
  lines: readonly OrderLineBuilder[];
  currency: Currency;
  placedAt: Date;
}

export class OrderBuilder {
  private constructor(private readonly draft: OrderDraft) {}

  static default(): OrderBuilder {
    return new OrderBuilder({
      id: uniqueId("ord"),
      customer: CustomerBuilder.default(),
      shippingAddress: { street: "1 Main St", city: "Springfield", postalCode: "12345", country: "US" },
      lines: [OrderLineBuilder.default()],
      currency: "USD",
      placedAt: new Date("2026-03-01T10:00:00Z"),
    });
  }

  private with(changes: Partial<OrderDraft>) { return new OrderBuilder({ ...this.draft, ...changes }); }

  withCustomer(customer: CustomerBuilder) { return this.with({ customer }); }
  withLines(...lines: OrderLineBuilder[]) { return this.with({ lines }); }
  inCurrency(currency: Currency) { return this.with({ currency }); }
  placedAt(placedAt: Date) { return this.with({ placedAt }); }
  shippingTo(country: string) {
    return this.with({ shippingAddress: { ...this.draft.shippingAddress, country } });
  }
  withSubtotal(cents: number) { return this.withLines(aLine().withUnitPrice(cents)); }

  build(): Order {
    const d = this.draft;
    return Order.create({
      id: d.id,
      customer: d.customer.build(),
      shippingAddress: d.shippingAddress,
      lines: d.lines.map((l) => l.build(d.currency)),
      currency: d.currency,
      placedAt: d.placedAt,
    });
  }
}

export const anOrder = () => OrderBuilder.default();
export const aCustomer = () => CustomerBuilder.default();
export const aLine = () => OrderLineBuilder.default();
```

Each test now states only the fact that drives its outcome.

```typescript
// test/shipping.test.ts
import { describe, expect, it } from "vitest";
import { shippingCostCents } from "../domain/order";
import { aCustomer, aLine, anOrder } from "./builders";

describe("shipping cost", () => {
  it("is free for domestic orders of $100 or more", () => {
    const order = anOrder().withSubtotal(10_000).build();
    expect(shippingCostCents(order)).toBe(0);
  });

  it("charges standard shipping just under the threshold", () => {
    const order = anOrder().withSubtotal(9_999).build();
    expect(shippingCostCents(order)).toBe(799);
  });

  it("is free for gold customers regardless of subtotal", () => {
    const order = anOrder()
      .withCustomer(aCustomer().withLoyaltyTier("gold"))
      .withSubtotal(500)
      .build();
    expect(shippingCostCents(order)).toBe(0);
  });

  it("charges a flat international rate even for large orders", () => {
    const order = anOrder().shippingTo("CA").withSubtotal(50_000).build();
    expect(shippingCostCents(order)).toBe(2_500);
  });

  it("rejects lines with a non-positive quantity", () => {
    const draft = anOrder().withLines(aLine().withSku("SKU-PEN-02").withQuantity(0));
    expect(() => draft.build()).toThrow("Invalid quantity for SKU-PEN-02");
  });
});
```

When the team later adds a required `channel` field to `Order.create`, the change lands in one place: `OrderBuilder.default()` gains `channel: "web"`, plus a `viaChannel()` method for the few tests that care. The five tests above do not change.

## When to use

- Domain objects have several required fields, nested value objects, or validation that makes them tedious to create.
- Many tests build variations of the same type, each caring about a different field.
- Constructors or required fields change often, and you are tired of fixing dozens of tests per change.
- Your Object Mother has grown into a long list of near-duplicate factory methods.
- You want tests that double as documentation: the setup line should read as the reason for the expected result.

## When to not use

- The type is a simple value with two or three fields; a constructor call or object literal is already clear.
- Only one or two tests ever build the object. A builder for them is speculative infrastructure.
- The test is about the constructor's validation itself; call the constructor directly so the arguments are visible.
- Your language offers named and default parameters that already give you the same effect, and the object has no nesting. (TypeScript object literals with spread over a `defaults` object can be enough for flat data.)
- You need large, realistic datasets for load or integration testing; a data generator or fixture file fits better than hand-written builders.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Tests show only the values that matter to them | One more class per important domain type to write and maintain |
| Constructor changes are fixed in one builder | Defaults can hide values a test silently depends on |
| Composes: nested builders cover object graphs | Builders can drift into a parallel, test-only domain model |
| Keeps production validation in force through `build()` | Fluent chains invite overuse, with long chains that obscure intent again |
| Immutable builders make shared bases and variants safe | Unique-ID and clock defaults need care to keep tests deterministic |

The central tension is between brevity and explicitness. Defaults make tests short, and short tests are easier to read, but every default is a value the test did not state. If a test passes only because the default currency is USD, that dependency is invisible. The rule that resolves it: a test must explicitly set every value its assertion depends on, even when it equals the default. `anOrder().shippingTo("US").withSubtotal(10_000)` is a few characters longer and states the whole reason for the result. Keep defaults deliberately boring, so they never trigger special cases by accident.

## Implementation notes

- **Prefer immutable builders.** A builder whose `with...` methods mutate `this` is easier to write, but sharing it between tests (or between cases of a parameterized test) causes order-dependent failures.
- **Name methods after the domain.** `shippingTo("CA")` and `withSubtotal(...)` say more than `setAddressCountry`. Higher-level methods that set several fields at once are fine if their name explains the intent.
- **Let `build()` go through the real factory.** If tests need invalid objects to test rejection, build the invalid input data, not an invalid domain object.
- **Keep defaults valid and unremarkable.** A default that triggers a special case (a gold customer, a foreign address) will make unrelated tests pass for the wrong reason.
- **Make generated values deterministic.** Use counters rather than random values for IDs, and fixed dates rather than `new Date()`, so failures reproduce.
- **Generate them if you have many.** For large models, libraries and code generators can produce builders from types, but hand-written builders give you better domain vocabulary. Start by hand for the five types you build most.
- **Pair with Custom Assertion.** Builders shorten the "arrange" step; a [Custom Assertion](../custom-assertion/) shortens the "assert" step. Together they leave the [Four-Phase Test](../four-phase-test/) with only the interesting lines.
- **Fresh objects per test.** Builders naturally support a [Fresh Fixture](../fresh-fixture/), since every `build()` returns a new object graph.

## Known uses

- *Growing Object-Oriented Software, Guided by Tests* uses Test Data Builders throughout its worked example and gives the pattern its own chapter on test data.
- Java libraries such as Lombok (`@Builder` with `toBuilder`) and Immutables generate builder classes that teams use as the basis for test builders.
- In the .NET ecosystem, AutoFixture automates the "valid defaults" part by generating anonymous values for any type, and supports customizations per test.
- In JavaScript and TypeScript, factory libraries such as Fishery and factory.ts provide the default-plus-override style for test data.

## Related patterns

- [Object Mother](../object-mother/): named, prebuilt test objects; builders replace or power it when variations multiply.
- [Builder](../builder/): the creational pattern whose shape the Test Data Builder borrows for a different purpose.
- [Fluent Interface](../fluent-interface/): the chained, readable API style most test builders use.
- [Immutable Object](../immutable-object/): immutable builders and products keep shared test data from leaking between tests.
- [Four-Phase Test](../four-phase-test/): builders shrink the setup phase to its essentials.
- [Fresh Fixture](../fresh-fixture/): builders make a new, independent fixture for each test cheap.
- [Custom Assertion](../custom-assertion/): the matching technique for the verification phase.
- [Parameterized Test](../parameterized-test/): table rows often hold builder overrides rather than full objects.

## References and further reading

- Nat Pryce, "Test Data Builders: an alternative to the Object Mother pattern", *Mistaeks I Hav Made* (blog), 2007. <http://natpryce.com/articles/000714.html>
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. See Creation Method and Obscure Test. <http://xunitpatterns.com/Creation%20Method.html>
- Martin Fowler, "ObjectMother", martinfowler.com, 2006. <https://martinfowler.com/bliki/ObjectMother.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original Builder pattern.
- Vladimir Khorikov, *Unit Testing: Principles, Practices, and Patterns*, Manning, 2020. <https://www.manning.com/books/unit-testing>
- Wikipedia, "Builder pattern". <https://en.wikipedia.org/wiki/Builder_pattern>
- Wikipedia, "Test fixture". <https://en.wikipedia.org/wiki/Test_fixture>
