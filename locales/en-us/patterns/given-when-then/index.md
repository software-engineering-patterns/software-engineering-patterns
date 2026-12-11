---
title: Given-When-Then
slug: given-when-then
category: testing
kind: pattern
summary: Describe each behavior as a scenario of a starting context, an event, and expected outcomes, written in the language of the business so the same sentences serve as requirement, conversation, and test.
aliases:
  - GWT
  - Gherkin scenario
tags:
  - bdd
  - acceptance-testing
  - specification-by-example
  - test-structure
related:
  - behavior-driven-development
  - arrange-act-assert
  - four-phase-test
  - test-driven-development
  - screenplay-pattern
  - page-object
  - parameterized-test
---

# Given-When-Then

## Summary

Given-When-Then (GWT) is a template for writing a single example of system behavior: **Given** some context, **When** an event happens, **Then** some outcome should follow. It came out of [Behavior-Driven Development](../behavior-driven-development/) as a way to phrase acceptance criteria that business people can read and developers can automate. The three clauses map onto the three parts of a test, so one scenario can be a requirement, a conversation starter, and an executable check at the same time.

## Also known as

GWT. Teams using Cucumber and similar tools often just say "a scenario" or "a Gherkin scenario", after the [Gherkin](https://cucumber.io/docs/gherkin/reference/) language that formalizes the keywords.

## Intent

Capture each rule of the system as a concrete example, phrased in domain vocabulary, with a fixed structure that separates preconditions from the triggering action and from the observable result, so that the example can be discussed before code exists and verified automatically afterward.

## Problem

A subscription business asks for "prorated upgrades". The ticket says: "When a customer upgrades mid-cycle, charge them the prorated difference." A developer implements it. Then the arguments start. Product expected the proration to be by day; the developer did it by the second. Finance assumed downgrades would issue a credit; the code issues nothing. Support wants to know what happens when a customer upgrades on the last day of the period. The ticket answered none of these questions, because it described the rule in the abstract and nobody wrote down a single example.

Meanwhile the unit tests do exist, and they pass. They are called `test_change_plan_2` and `handles upgrade`, they construct subscriptions with magic numbers, and nobody outside engineering can read them. So when the product manager asks "do we charge correctly if someone upgrades on the 11th?", the only honest answer is "let me check".

The gap is between the people who know what the rule should be and the artifacts that prove what it is. Abstract requirements are ambiguous, and technical tests are unreadable to the people who could resolve the ambiguity.

## Context and forces

- **Examples beat abstractions.** "Upgrade on April 11 from $10 to $40 costs $20" settles questions that a paragraph of prose leaves open.
- **Several audiences must read the same thing.** Product owners, testers, and developers need a shared, unambiguous description.
- **Requirements drift from code.** A document written before development is stale after the first change; an executable example fails when it goes stale.
- **Test code has its own structure.** Developers already separate setup, action, and checks; the business wording should map onto that, not fight it.
- **Natural language is loose.** Free-form prose invites vague steps ("Then it works") that cannot be automated or that hide several behaviors in one.
- **Tooling has a cost.** A natural-language layer over tests adds glue code that must be maintained.

## Solution

Write each behavior as a scenario with three clauses:

- **Given** describes the context: the state of the world before the behavior. It is written in the past or present tense ("a customer on the basic plan", "today is April 11"). It does not describe user actions that are part of the behavior under discussion.
- **When** describes the single event or action that triggers the behavior ("the customer upgrades to the pro plan").
- **Then** describes the observable outcomes the business cares about ("they are invoiced $20", "their plan is pro"). Outcomes should be things a user or another system could see, not internal fields.

Additional preconditions or outcomes chain with **And** (or **But**). Each scenario covers one behavior with one When. A title above the scenario names the rule it illustrates.

The participants are:

- **Scenario**: the Given-When-Then text, written collaboratively, often in a "three amigos" conversation among product, testing, and development.
- **Step definitions** (or plain test code): the glue that turns each clause into calls against the system.
- **World** (or test context): the per-scenario state that Given steps build up, the When step acts on, and Then steps inspect.
- **System under test**: the domain code, reached through a service API, a UI driver such as a [Page Object](../page-object/), or a [Screenplay](../screenplay-pattern/) actor.

You can use the pattern with or without a dedicated tool. In plain test code, Given-When-Then is simply [Arrange-Act-Assert](../arrange-act-assert/) with business names. With a tool such as Cucumber, SpecFlow (now Reqnroll), or Behave, the scenario lives in a plain-text feature file and the tool matches each line to a step definition.

## Structure

```mermaid
flowchart LR
    S["Scenario text: Given / When / Then"] --> G["Given steps build the World"]
    G --> W["When step triggers one behavior"]
    W --> T["Then steps check observable outcomes"]
    T --> R["Pass or fail, reported per scenario"]
```

A scenario is read top to bottom. The Given steps leave the world in a known state, the When step performs exactly one action against the system, and the Then steps assert on what changed. The report is per scenario, so a failure names the rule that broke ("Upgrading part way through a period is prorated") rather than a function.

## Example

A billing service changes a customer's plan and charges the prorated price difference for upgrades. It takes a clock and an invoice sink so the tests can control both.

```typescript
export type PlanId = "basic" | "pro";

export const monthlyPriceCents: Record<PlanId, number> = { basic: 1_000, pro: 4_000 };

export interface Subscription {
  customerId: string;
  plan: PlanId;
  periodStart: Date;
  periodEnd: Date;
}

export interface Invoice {
  customerId: string;
  amountCents: number;
  description: string;
}

export class BillingService {
  constructor(
    private readonly now: () => Date,
    private readonly issueInvoice: (invoice: Invoice) => void,
  ) {}

  changePlan(subscription: Subscription, to: PlanId): Subscription {
    const difference = monthlyPriceCents[to] - monthlyPriceCents[subscription.plan];
    if (difference > 0) {
      const periodMs = subscription.periodEnd.getTime() - subscription.periodStart.getTime();
      const remainingMs = Math.max(0, subscription.periodEnd.getTime() - this.now().getTime());
      const amountCents = Math.round((difference * remainingMs) / periodMs);
      if (amountCents > 0) {
        this.issueInvoice({
          customerId: subscription.customerId,
          amountCents,
          description: `Prorated upgrade from ${subscription.plan} to ${to}`,
        });
      }
    }
    return { ...subscription, plan: to };
  }
}
```

The first form needs no tool at all. The test names and local helpers carry the Given-When-Then language, and the body reads like the scenario:

```typescript
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BillingService, type Invoice, type PlanId, type Subscription } from "./billing.js";

function givenCustomerOnPlanForApril(plan: PlanId): Subscription {
  return {
    customerId: "cus_42",
    plan,
    periodStart: new Date("2026-04-01T00:00:00Z"),
    periodEnd: new Date("2026-05-01T00:00:00Z"),
  };
}

function billingOn(isoDate: string) {
  const invoices: Invoice[] = [];
  const service = new BillingService(() => new Date(isoDate), (i) => invoices.push(i));
  return { service, invoices };
}

describe("Mid-cycle plan changes", () => {
  it("prorates an upgrade made part way through the period", () => {
    // Given a basic customer for April, and today is April 11
    const subscription = givenCustomerOnPlanForApril("basic");
    const { service, invoices } = billingOn("2026-04-11T00:00:00Z");

    // When they upgrade to pro
    const updated = service.changePlan(subscription, "pro");

    // Then they pay 20 of 30 days of the $30 difference, and are on pro
    assert.deepEqual(invoices.map((i) => i.amountCents), [2_000]);
    assert.equal(updated.plan, "pro");
  });

  it("issues no invoice for a downgrade", () => {
    // Given a pro customer for April, and today is April 11
    const subscription = givenCustomerOnPlanForApril("pro");
    const { service, invoices } = billingOn("2026-04-11T00:00:00Z");

    // When they downgrade to basic
    service.changePlan(subscription, "basic");

    // Then nothing is invoiced
    assert.equal(invoices.length, 0);
  });
});
```

The second form puts the scenarios in a feature file that a product owner can read and edit. This is Gherkin:

```gherkin
Feature: Mid-cycle plan changes

  Scenario: Upgrading part way through a period is prorated
    Given a customer on the "basic" plan for April 2026
    And today is "2026-04-11"
    When the customer changes to the "pro" plan
    Then they are invoiced 2000 cents
    And their plan is "pro"

  Scenario: Downgrading is never invoiced
    Given a customer on the "pro" plan for April 2026
    And today is "2026-04-11"
    When the customer changes to the "basic" plan
    Then no invoice is issued
```

Step definitions bind each line to code. With Cucumber for JavaScript, a custom World class holds the per-scenario state:

```typescript
import assert from "node:assert/strict";
import { Given, When, Then, World, setWorldConstructor } from "@cucumber/cucumber";
import { BillingService, monthlyPriceCents, type Invoice, type PlanId, type Subscription } from "../../src/billing.js";

class BillingWorld extends World {
  subscription?: Subscription;
  today = new Date();
  invoices: Invoice[] = [];
}
setWorldConstructor(BillingWorld);

function toPlan(name: string): PlanId {
  if (!(name in monthlyPriceCents)) throw new Error(`Unknown plan in scenario: ${name}`);
  return name as PlanId;
}

Given("a customer on the {string} plan for April 2026", function (this: BillingWorld, plan: string) {
  this.subscription = {
    customerId: "cus_42",
    plan: toPlan(plan),
    periodStart: new Date("2026-04-01T00:00:00Z"),
    periodEnd: new Date("2026-05-01T00:00:00Z"),
  };
});

Given("today is {string}", function (this: BillingWorld, isoDate: string) {
  this.today = new Date(`${isoDate}T00:00:00Z`);
});

When("the customer changes to the {string} plan", function (this: BillingWorld, plan: string) {
  if (!this.subscription) throw new Error("No subscription in context; missing a Given step?");
  const service = new BillingService(() => this.today, (i) => this.invoices.push(i));
  this.subscription = service.changePlan(this.subscription, toPlan(plan));
});

Then("they are invoiced {int} cents", function (this: BillingWorld, cents: number) {
  assert.deepEqual(this.invoices.map((i) => i.amountCents), [cents]);
});

Then("their plan is {string}", function (this: BillingWorld, plan: string) {
  assert.equal(this.subscription?.plan, plan);
});

Then("no invoice is issued", function (this: BillingWorld) {
  assert.equal(this.invoices.length, 0);
});
```

The step definitions use `function` rather than arrow functions on purpose: Cucumber binds `this` to the World, and an arrow function would not see it. Steps are reusable across scenarios, so a new rule ("upgrading on the last day costs nothing") is often a new scenario with no new code.

## When to use

- Acceptance criteria for user stories, where product, testing, and development need to agree on concrete examples before work starts.
- Business rules with many edge cases (pricing, billing, eligibility, scheduling) that benefit from a catalog of named examples.
- Living documentation: when you want the specification and the regression suite to be the same artifact.
- Teams practicing [Behavior-Driven Development](../behavior-driven-development/) or specification by example.
- Plain unit tests, as comments or test names, when you want domain wording without any tool.

## When to not use

- Low-level unit tests of technical code (parsers, caches, data structures) that no business reader will ever see. [Arrange-Act-Assert](../arrange-act-assert/) is shorter and loses nothing.
- When no one outside the development team will read or write the feature files. A Gherkin layer then costs glue code and buys nothing.
- Long user journeys with many actions. Several When steps in one scenario usually means several behaviors; split them, or test the journey another way.
- Scenarios that need large data tables or computed inputs. A [Parameterized Test](../parameterized-test/) in code, or a Scenario Outline with a short Examples table, is clearer than dozens of near-identical scenarios.
- As a substitute for the conversation. Writing Gherkin alone at a desk after the code is done produces test scripts in English, not shared understanding.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Concrete examples remove ambiguity from requirements | Glue code (step definitions) must be written and maintained |
| Readable by non-developers, so they can review and correct rules | Natural language invites vague or UI-level steps that are brittle |
| Scenarios double as regression tests and living documentation | Feature files and step definitions can drift into a second, slower test suite |
| Failures are reported per business rule | Regular-expression or expression matching makes refactoring steps harder than refactoring code |
| The same structure works in code without any tool | Teams often adopt the tool and skip the collaboration that gives it value |

The central tension is between shared language and engineering cost. Gherkin makes behavior visible to people who do not read code, and that visibility is worth a lot when business rules are subtle and disputed. It costs a translation layer that developers must maintain. If the scenarios are written with the business and read by the business, pay the cost. If they are written by developers for developers, keep the Given-When-Then vocabulary in test names and comments and skip the tool.

## Implementation notes

- **Write declaratively, not imperatively.** "Given a customer on the basic plan" survives a UI redesign; "Given I click Plans, And I click Basic, And I click Save" does not. Keep UI mechanics inside step definitions or a [Page Object](../page-object/).
- **One When per scenario.** If you need two, you probably have two behaviors. A Given may describe earlier actions as already done ("Given the customer has upgraded once this month").
- **Then steps check observable outcomes.** Assert on invoices, messages, and visible state, not on private fields or database columns the business has never heard of.
- **Keep scenarios independent.** Each scenario builds its own world through its Given steps. Shared state between scenarios causes order-dependent failures; see [Fresh Fixture](../fresh-fixture/).
- **Use Background sparingly.** Gherkin's `Background` runs common Given steps before every scenario in a file. A long one hides context that readers need.
- **Scenario Outlines for small tables.** `Scenario Outline` with an `Examples` table runs one scenario per row; use it for a handful of illustrative rows, not exhaustive data.
- **Keep step definitions thin.** They should translate wording into calls on the domain, test helpers, or a [Screenplay](../screenplay-pattern/) layer, not contain logic of their own.
- **Run them fast.** Bind most scenarios to the service layer rather than the browser, so they run in seconds and stay in the main build.

## Known uses

- Dan North described Given-When-Then, developed with Chris Matts, in "Introducing BDD", first published in *Better Software* magazine in 2006.
- Cucumber (Ruby, Java, JavaScript, and other languages) defines the Gherkin language with the `Given`, `When`, `Then`, `And`, and `But` keywords, translated into dozens of spoken languages.
- Behave for Python, Reqnroll (the successor to SpecFlow) for .NET, and Behat for PHP all execute Gherkin scenarios.
- RSpec and Jest-style `describe`/`it` blocks are often written with Given-When-Then wording in context and example names, without a Gherkin layer.

## Related patterns

- [Behavior-Driven Development](../behavior-driven-development/): the practice that introduced Given-When-Then as its scenario format.
- [Arrange-Act-Assert](../arrange-act-assert/): the developer-facing equivalent; Given maps to arrange, When to act, Then to assert.
- [Four-Phase Test](../four-phase-test/): the xUnit formulation that adds teardown, which step frameworks provide through hooks.
- [Test-Driven Development](../test-driven-development/): GWT scenarios often drive the outer loop, with unit tests in the inner loop.
- [Screenplay Pattern](../screenplay-pattern/): a way to structure the code behind steps around actors, tasks, and questions.
- [Page Object](../page-object/): keeps UI details out of scenarios when steps drive a browser.
- [Parameterized Test](../parameterized-test/): the code-level counterpart to a Scenario Outline.

## References and further reading

- Dan North, "Introducing BDD", *Better Software*, March 2006. <https://dannorth.net/introducing-bdd/>
- Martin Fowler, "GivenWhenThen", martinfowler.com, 2013. <https://martinfowler.com/bliki/GivenWhenThen.html>
- Cucumber, "Gherkin Reference". <https://cucumber.io/docs/gherkin/reference/>
- Gojko Adzic, *Specification by Example: How Successful Teams Deliver the Right Software*, Manning, 2011.
- Matt Wynne and Aslak Hellesøy, *The Cucumber Book: Behaviour-Driven Development for Testers and Developers*, Pragmatic Bookshelf, 2012.
- John Ferguson Smart, *BDD in Action: Behavior-Driven Development for the Whole Software Lifecycle*, Manning, 2014.
- Wikipedia, "Behavior-driven development". <https://en.wikipedia.org/wiki/Behavior-driven_development>
- Wikipedia, "Given-When-Then". <https://en.wikipedia.org/wiki/Given-When-Then>
