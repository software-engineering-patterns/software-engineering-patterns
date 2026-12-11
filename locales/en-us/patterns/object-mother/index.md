---
title: Object Mother
slug: object-mother
category: testing
kind: pattern
summary: Collect the creation of ready-made, named test objects (such as "a loyal customer" or "an overdue invoice") in one factory that every test can call.
aliases:
  - Test object factory
  - Fixture factory
tags:
  - test-fixtures
  - test-data
  - unit-testing
  - test-readability
related:
  - test-data-builder
  - fresh-fixture
  - shared-fixture
  - dummy-object
  - factory-method
  - builder
  - four-phase-test
  - fragile-test
---

# Object Mother

## Summary

An object mother is a test helper, usually a class or module of factory functions, that hands out fully formed example objects with memorable names: `CustomerMother.loyalCustomer()`, `InvoiceMother.overdueInvoice()`. Tests ask the mother for the kind of object they need instead of building it field by field. Setup shrinks, examples become a shared vocabulary for the team, and changes to how objects are constructed happen in one place instead of hundreds.

## Also known as

Test object factory, fixture factory. In Gerard Meszaros's vocabulary, an object mother is a collection of creation methods used for delegated setup. Martin Fowler notes that the name was coined on a Thoughtworks project around the turn of the century.

## Intent

Centralize the construction of realistic test objects behind intention-revealing factory methods, so tests stay short, use consistent examples, and are insulated from changes to constructors and required fields.

## Problem

An ordering platform has an `OrderApprovalService` that decides whether to approve, hold, or reject an order based on the customer's history: how long they have been a customer, their lifetime spend, any overdue invoices, and their credit limit. A `Customer` has fifteen fields, several of them nested objects such as `Address` and `BillingProfile`.

The first test builds a customer in twenty lines. The second test copies those twenty lines and changes two of them. By the fortieth test, across six files, there are forty slightly different customers, and nobody can tell at a glance which fields matter to which test. Then the product team makes `taxId` required for business customers, and forty tests stop compiling. Fixing them takes an afternoon, and in two places someone fills in the new field with a value that accidentally changes what the test was checking.

The duplication hurts in three ways. Tests are long, so their point is hidden. Construction knowledge is scattered, so every model change ripples through the suite. And the examples are inconsistent, so "a normal customer" means something different in every file.

## Context and forces

- **Domain objects are rich.** Realistic objects have many required fields and nested parts.
- **Most tests care about one or two attributes.** The rest just need to be valid.
- **Construction changes over time.** New required fields, renamed properties, and validation rules arrive regularly.
- **Teams benefit from shared examples.** A familiar cast of characters ("Nadia, who signed up yesterday") makes tests and conversations faster.
- **Shared examples create coupling.** When many tests depend on the exact data in a canned object, changing that data is risky.
- **Variation multiplies.** Every slightly different object a test needs tempts you to add another factory method.

## Solution

Create a module or class, one per major domain type, whose methods return new, valid, fully populated objects representing well-known scenarios. Give each method a name that says what is special about the object, not how it is built. Tests call the mother, then adjust the returned object if they need a small tweak.

The participants are:

- **Object mother**: the factory, for example `CustomerMother`, with methods such as `newCustomer()`, `loyalCustomer()`, `customerWithOverdueInvoice()`.
- **Canned objects (personas)**: the named examples the mother produces. Fowler compares them to personas in user-centered design: the team learns who they are.
- **Test**: requests objects from the mother and states only what matters for its own case.
- **Domain classes**: the production types whose construction the mother hides.

The mother is a [Factory Method](https://en.wikipedia.org/wiki/Factory_method_pattern) collection, not a cache. Each call returns a fresh object, so tests using the mother still get a [Fresh Fixture](../fresh-fixture/) rather than accidentally sharing one.

## Structure

```mermaid
classDiagram
    class CustomerMother {
        +newCustomer() Customer
        +loyalCustomer() Customer
        +customerWithOverdueInvoice() Customer
        +businessCustomer() Customer
    }
    class OrderMother {
        +smallOrderFor(customer) Order
        +largeOrderFor(customer) Order
    }
    class Customer
    class Order
    class OrderApprovalServiceTest
    OrderApprovalServiceTest ..> CustomerMother : asks for personas
    OrderApprovalServiceTest ..> OrderMother
    CustomerMother ..> Customer : creates
    OrderMother ..> Order : creates
```

Tests depend on the mothers, and the mothers depend on the domain constructors. When a constructor changes, only the mothers need updating. Mothers can call each other, so `OrderMother.largeOrderFor` accepts a customer from `CustomerMother` rather than inventing its own.

## Example

The domain types and the service under test:

```typescript
export interface Address {
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  kind: "consumer" | "business";
  taxId?: string;
  shippingAddress: Address;
  joinedOn: Date;
  lifetimeSpendCents: number;
  overdueInvoiceCount: number;
  creditLimitCents: number;
}

export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
}

export type Decision = { outcome: "approve" } | { outcome: "hold" | "reject"; reason: string };

export class OrderApprovalService {
  constructor(private readonly today: () => Date) {}

  decide(customer: Customer, order: Order): Decision {
    if (customer.overdueInvoiceCount > 0) return { outcome: "reject", reason: "overdue invoices" };
    if (order.totalCents > customer.creditLimitCents) return { outcome: "hold", reason: "over credit limit" };

    const tenureDays = (this.today().getTime() - customer.joinedOn.getTime()) / 86_400_000;
    const isNew = tenureDays < 30;
    if (isNew && order.totalCents > 50_000) return { outcome: "hold", reason: "large first-month order" };

    return { outcome: "approve" };
  }
}
```

The mothers. Every method returns a new object, built on one valid baseline, and every name says what makes that persona interesting. A shared clock keeps dates stable.

```typescript
export const TEST_TODAY = new Date("2026-09-15T12:00:00Z");
const daysAgo = (n: number) => new Date(TEST_TODAY.getTime() - n * 86_400_000);

let sequence = 0;
const nextId = (prefix: string) => `${prefix}_${++sequence}`;

export const CustomerMother = {
  /** Nadia: an ordinary consumer in good standing who joined about a year ago. */
  regularCustomer(): Customer {
    return {
      id: nextId("cus"),
      name: "Nadia Haddad",
      email: "nadia@example.com",
      kind: "consumer",
      shippingAddress: { line1: "12 Harbour Street", city: "Halifax", postalCode: "B3H 1A1", country: "CA" },
      joinedOn: daysAgo(380),
      lifetimeSpendCents: 120_000,
      overdueInvoiceCount: 0,
      creditLimitCents: 200_000,
    };
  },

  /** Signed up three days ago, no purchase history. */
  newCustomer(): Customer {
    return { ...this.regularCustomer(), name: "Leo Brandt", email: "leo@example.com", joinedOn: daysAgo(3), lifetimeSpendCents: 0 };
  },

  /** Long-standing, high spending, generous limit. */
  loyalCustomer(): Customer {
    return { ...this.regularCustomer(), joinedOn: daysAgo(2_000), lifetimeSpendCents: 4_500_000, creditLimitCents: 1_000_000 };
  },

  customerWithOverdueInvoice(): Customer {
    return { ...this.regularCustomer(), overdueInvoiceCount: 1 };
  },

  businessCustomer(): Customer {
    return { ...this.regularCustomer(), name: "Northwind Traders", kind: "business", taxId: "CA123456789RT0001" };
  },
};

export const OrderMother = {
  smallOrderFor(customer: Customer): Order {
    return { id: nextId("ord"), customerId: customer.id, totalCents: 4_999 };
  },
  largeOrderFor(customer: Customer): Order {
    return { id: nextId("ord"), customerId: customer.id, totalCents: 75_000 };
  },
};
```

The tests read almost like the business rules they check. Where a test needs a variation the mother does not offer, it tweaks one field and says so.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const service = new OrderApprovalService(() => TEST_TODAY);

test("a regular customer's small order is approved", () => {
  const nadia = CustomerMother.regularCustomer();
  assert.deepEqual(service.decide(nadia, OrderMother.smallOrderFor(nadia)), { outcome: "approve" });
});

test("a brand-new customer's large order is held for review", () => {
  const leo = CustomerMother.newCustomer();
  assert.deepEqual(service.decide(leo, OrderMother.largeOrderFor(leo)), { outcome: "hold", reason: "large first-month order" });
});

test("a loyal customer's large order is approved", () => {
  const loyal = CustomerMother.loyalCustomer();
  assert.equal(service.decide(loyal, OrderMother.largeOrderFor(loyal)).outcome, "approve");
});

test("any overdue invoice means rejection, even for small orders", () => {
  const customer = CustomerMother.customerWithOverdueInvoice();
  assert.equal(service.decide(customer, OrderMother.smallOrderFor(customer)).outcome, "reject");
});

test("orders above the credit limit are held", () => {
  const customer = { ...CustomerMother.regularCustomer(), creditLimitCents: 10_000 }; // tweak: tight limit
  const order = { ...OrderMother.smallOrderFor(customer), totalCents: 12_000 };
  assert.deepEqual(service.decide(customer, order), { outcome: "hold", reason: "over credit limit" });
});
```

When the business makes `taxId` required for business customers, only `businessCustomer()` changes. When `Customer` gains a required `preferredLanguage` field, only `regularCustomer()` changes, and every other persona inherits the update.

Notice, though, the last test. Its tweaks are spread syntax over a canned object. That works, but if many tests need many variations, the mother either grows dozens of near-duplicate methods (`regularCustomerWithLowLimit`, `regularCustomerInGermany`, `newBusinessCustomerWithLowLimit`) or tests pile up ad hoc tweaks. That is the point where a [Test Data Builder](../test-data-builder/) serves better: `aCustomer().joinedDaysAgo(3).withCreditLimit(10_000).build()`. Many teams combine the two, with mother methods that return preconfigured builders.

## When to use

- Many tests across several files need similar, valid domain objects.
- Constructing a valid object takes more than a few lines, or requires nested objects.
- The domain has natural, recurring scenarios that the team talks about: new customer, loyal customer, overdue account, business account.
- Constructors or required fields change often, and you want those changes absorbed in one place.
- You want tests to read as business rules, with setup that states which kind of object is involved rather than how it is built.

## When to not use

- Each test needs a different combination of attributes. A [Test Data Builder](../test-data-builder/) handles combinatorial variation without method explosion.
- The object is simple, such as a small value object. A literal in the test is clearer than a trip to a helper.
- The parameter is irrelevant to the test. Pass a [Dummy Object](../dummy-object/) rather than a fully populated persona whose details invite misreading.
- The test's assertions depend on details hidden inside the mother (a specific credit limit, a specific join date). Either state those details in the test or use a builder, or the test becomes an obscure test with a "mystery" precondition.
- The mother would hand out the same instance to every caller. That turns it into a mutable [Shared Fixture](../shared-fixture/); make it return fresh objects instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Short, readable test setup | Tests couple to the exact data inside canned objects |
| One place to absorb constructor and validation changes | Mothers tend to accumulate many near-duplicate methods |
| Consistent, memorable examples shared by the team | Important values hide inside the mother, out of the reader's sight |
| Produces valid objects by default, reducing invalid-fixture bugs | Tweaking canned objects ad hoc reintroduces scattered setup |
| Easy to adopt incrementally in an existing suite | Changing a popular persona can break many unrelated tests |

The central tension is convenience versus explicitness. A mother makes setup effortless by hiding details, and that is exactly the problem when the hidden details are the ones a test relies on. Keep the mother's personas stable and boring, put any value an assertion depends on in the test itself, and reach for a builder when variation grows. Fowler's advice to tweak an existing canned object rather than add a new one keeps the cast small and familiar, and the familiarity is a large part of the pattern's value.

## Implementation notes

- **Return new objects every time.** A mother that caches instances shares mutable state between tests.
- **Name personas by what makes them special.** `customerWithOverdueInvoice` beats `customer3`. Persona names (Nadia, Leo) help in conversation, but the method name should still state the scenario.
- **Build variants from one baseline.** Derive each persona from `regularCustomer()` so that a new required field is added once.
- **Make values in assertions explicit.** If a test checks that tax is 20 percent of the total, set the total in the test even if the mother would have provided one.
- **Pin time and identity.** Use a fixed "today" and deterministic IDs so persona ages and identifiers do not drift between runs.
- **One mother per aggregate.** `CustomerMother`, `OrderMother`, `InvoiceMother`. Let them call each other to build consistent graphs.
- **Graduate to builders.** When a mother needs parameters for many fields, convert those methods into builder presets: `CustomerMother.loyal()` returns a builder you can adjust before `build()`.

## Known uses

- Peter Schuh and Stephanie Punke described the pattern in a paper at XP Universe 2001, drawing on project experience.
- Ruby's factory_bot (formerly factory_girl) uses named factories and traits that play the role of object mothers, combined with builder-style overrides.
- Python's factory_boy and JavaScript libraries such as Fishery provide declarative factories that blend object mother and builder ideas.
- Rails YAML fixtures give records memorable names (`users(:david)`) in the same persona spirit, though as a shared, database-backed fixture rather than fresh objects.

## Related patterns

- [Test Data Builder](../test-data-builder/): the main alternative, handling variation with fluent overrides; often combined with mothers.
- [Fresh Fixture](../fresh-fixture/): a mother is a delegated-setup tool for building fresh fixtures.
- [Shared Fixture](../shared-fixture/): what a mother becomes if it caches instances; avoid that.
- [Dummy Object](../dummy-object/): the right choice when a parameter is irrelevant, instead of a full persona.
- [Factory Method](../factory-method/): the creational idea a mother applies to test data.
- [Builder](../builder/): the creational pattern behind test data builders.
- [Four-Phase Test](../four-phase-test/): mothers shorten the setup phase.
- [Fragile Test](../fragile-test/): the risk when many tests depend on the exact contents of canned objects.

## References and further reading

- Peter Schuh and Stephanie Punke, "ObjectMother: Easing Test Object Creation in XP", XP Universe, 2001.
- Martin Fowler, "ObjectMother", martinfowler.com, 2006. <https://martinfowler.com/bliki/ObjectMother.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Covers creation methods and delegated setup. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, "Creation Method", xunitpatterns.com. <http://xunitpatterns.com/Creation%20Method.html>
- Nat Pryce, "Test Data Builders: an alternative to the Object Mother pattern", natpryce.com, 2007.
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009, chapter 22, "Constructing Complex Test Data". <http://www.growing-object-oriented-software.com/>
- Martin Fowler, "TestDouble", martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Microsoft, "Unit testing best practices for .NET", Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
