---
title: Behavior-Driven Development
slug: behavior-driven-development
category: testing
kind: pattern
summary: Agree on software behavior through concrete examples written in the language of the business, then automate those examples as executable specifications.
aliases:
  - BDD
  - Executable Specifications
tags:
  - collaboration
  - acceptance-testing
  - specification-by-example
  - agile
related:
  - test-driven-development
  - given-when-then
  - ubiquitous-language
  - screenplay-pattern
  - page-object
  - test-pyramid
  - fake-object
---

# Behavior-Driven Development

## Summary

Behavior-driven development (BDD) is a way for business people, testers, and developers to agree on what a feature should do by discussing concrete examples, recording them in a structured plain-language format, and automating them so they run against the real code. The examples become [acceptance tests](https://en.wikipedia.org/wiki/Acceptance_testing) and living documentation at the same time. BDD began as a rephrasing of test-driven development and grew into a collaboration practice.

## Also known as

BDD. Closely related to specification by example and acceptance test-driven development (ATDD); the three overlap heavily, with BDD placing most weight on shared language and conversation.

## Intent

Close the gap between what the business means and what developers build, by making concrete examples the shared specification and keeping that specification executable so it cannot drift from the code.

## Problem

A hotel booking company decides that "guests can cancel for free up to 48 hours before arrival". The product owner writes that sentence in a ticket. The developer implements it with a check of `checkIn - now >= 48 hours`. The tester tests a cancellation a week ahead and one an hour ahead. The feature ships.

Then the questions arrive. Is "arrival" the check-in time printed on the booking (3 p.m.) or midnight on the arrival date? What does a guest who cancels 30 hours ahead get back: nothing, or everything except the first night, as the call center has been promising? What about a guest in Tokyo booking a hotel in Lisbon; whose clock counts? Each person had a different, reasonable answer in their head, and none of them were written down where the others could see them. The code now contains one interpretation, the help center article another, and the support team a third.

A [user story](https://en.wikipedia.org/wiki/User_story) with a one-line rule is a placeholder for a conversation. When the conversation never happens, or happens without concrete examples, misunderstandings surface as defects after release, which is the most expensive place to find them.

## Context and forces

- **Natural-language rules are ambiguous.** "Up to 48 hours before arrival" sounds precise until you ask about time zones and boundaries.
- **Examples expose disagreement fast.** People who agree on an abstract rule often disagree on a specific case.
- **Business experts do not read code.** A specification only they can read is useless to developers, and the reverse is equally true.
- **Documentation rots.** Wiki pages describing behavior go stale the day after release unless something checks them.
- **Automated end-to-end tests are expensive.** Every example automated through the UI adds run time and brittleness.
- **Ceremony is tempting.** Teams can adopt the tools and file format while skipping the conversations, which keeps all the cost and loses the benefit.

## Solution

Work in three practices, which Cucumber's documentation names discovery, formulation, and automation:

1. **Discovery.** Before building a story, a small group (often a product person, a developer, and a tester, nicknamed "the three amigos") explores it through concrete examples. Each rule gets examples that illustrate it, and every disagreement or unknown gets recorded as a question. Example mapping, with colored cards for stories, rules, examples, and questions, is a popular lightweight format.
2. **Formulation.** The team writes the key examples in a structured, domain-language format, most commonly Gherkin's [Given-When-Then](../given-when-then/): the context, the event, the expected outcome. The words come from the business domain, ideally the team's [Ubiquitous Language](../ubiquitous-language/).
3. **Automation.** Developers connect each step to code with *step definitions*, so the scenarios run as tests. They are typically written before the production code, so they fail first and guide development, exactly as in [Test-Driven Development](../test-driven-development/), but at the level of business behavior.

The participants are:

- **Feature files**: the specifications, readable by everyone, under version control next to the code.
- **Step definitions**: thin glue that maps each step's text to calls into the application.
- **Test context (the "world")**: per-scenario state shared between steps, rebuilt fresh for every scenario.
- **Application driver**: how step definitions reach the system, ideally through a domain or service layer rather than the UI.
- **Runner and report**: executes scenarios and publishes results as living documentation.

Dan North coined the term while teaching TDD, after noticing that the word "test" kept steering people toward the wrong questions. Talking about "behavior" and naming tests as sentences ("should refund the full amount when...") helped developers focus on what the code should do.

## Structure

```mermaid
flowchart LR
    Story[User story] --> Discovery[Discovery: three amigos and examples]
    Discovery --> Questions[Open questions to the business]
    Questions --> Discovery
    Discovery --> Formulation[Formulation: Gherkin scenarios]
    Formulation --> Steps[Step definitions]
    Steps --> App[Application via domain or API layer]
    App --> Report[Results as living documentation]
    Report --> Discovery
```

The work flows left to right for each story, but loops back constantly. Discovery generates questions that go to the business and return as more examples. Formulated scenarios are automated through step definitions that call the application, and the results report which behaviors work. When behavior changes later, the conversation restarts from the scenarios, which are by then the most accurate description of the system that exists.

## Example

The discovery session for cancellations produced three rules, each with examples, and one answered question: deadlines are measured from the check-in time on the booking, in absolute time. Here is the formulation:

```gherkin
Feature: Refunds for canceled bookings
  Guests who cancel get a refund that depends on how close to check-in they cancel.

  Rule: Cancellations 48 hours or more before check-in are refunded in full

    Example: Ana cancels three days ahead
      Given Ana has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ana cancels at "2026-07-07T09:00:00Z"
      Then Ana is refunded 420.00 USD

    Example: Exactly 48 hours ahead still counts as free cancellation
      Given Ana has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ana cancels at "2026-07-08T15:00:00Z"
      Then Ana is refunded 420.00 USD

  Rule: Later cancellations forfeit the first night

    Example: Ben cancels the evening before
      Given Ben has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ben cancels at "2026-07-09T18:00:00Z"
      Then Ben is refunded 280.00 USD

  Rule: Nothing is refunded once check-in time has passed

    Example: Cara cancels after check-in time
      Given Cara has booked 2 nights at 200.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Cara cancels at "2026-07-10T16:00:00Z"
      Then Cara is refunded 0.00 USD
```

Every example names a person, a concrete price, and an exact time, and the boundary case that caused the argument is written down. The second example alone would have prevented the original ambiguity.

The domain code is ordinary TypeScript. Refund rules live in one pure function:

```typescript
// src/cancellation.ts
const HOUR_MS = 3_600_000;
export const FREE_CANCELLATION_HOURS = 48;

export interface Booking {
  id: string;
  guest: string;
  checkIn: Date;
  nights: number;
  nightlyRateCents: number;
  status: "confirmed" | "canceled";
}

export interface PaymentGateway {
  refund(bookingId: string, amountCents: number): Promise<void>;
}

export interface BookingRepository {
  findByGuest(guest: string): Promise<Booking | undefined>;
  save(booking: Booking): Promise<void>;
}

export function refundCents(booking: Booking, canceledAt: Date): number {
  const hoursBeforeCheckIn = (booking.checkIn.getTime() - canceledAt.getTime()) / HOUR_MS;
  if (hoursBeforeCheckIn >= FREE_CANCELLATION_HOURS) return booking.nights * booking.nightlyRateCents;
  if (hoursBeforeCheckIn > 0) return (booking.nights - 1) * booking.nightlyRateCents;
  return 0;
}

export class CancellationService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly payments: PaymentGateway,
  ) {}

  async cancel(guest: string, canceledAt: Date): Promise<number> {
    const booking = await this.bookings.findByGuest(guest);
    if (!booking || booking.status === "canceled") throw new Error(`No active booking for ${guest}`);
    const refund = refundCents(booking, canceledAt);
    if (refund > 0) await this.payments.refund(booking.id, refund);
    await this.bookings.save({ ...booking, status: "canceled" });
    return refund;
  }
}
```

The automation uses Cucumber.js. A custom world builds a fresh service for each scenario, wired to in-memory collaborators (each a [Fake Object](../fake-object/)), so the scenarios run in milliseconds without a database or a payment provider:

```typescript
// features/support/world.ts
import { setWorldConstructor, World, type IWorldOptions } from "@cucumber/cucumber";
import {
  CancellationService,
  type Booking,
  type BookingRepository,
  type PaymentGateway,
} from "../../src/cancellation.js";

class InMemoryBookings implements BookingRepository {
  private readonly byGuest = new Map<string, Booking>();
  async findByGuest(guest: string) { return this.byGuest.get(guest); }
  async save(booking: Booking) { this.byGuest.set(booking.guest, booking); }
}

class RecordingPayments implements PaymentGateway {
  readonly refunds: { bookingId: string; amountCents: number }[] = [];
  async refund(bookingId: string, amountCents: number) { this.refunds.push({ bookingId, amountCents }); }
}

export class BookingWorld extends World {
  readonly bookings = new InMemoryBookings();
  readonly payments = new RecordingPayments();
  readonly cancellations = new CancellationService(this.bookings, this.payments);
  readonly refundedCents = new Map<string, number>();

  constructor(options: IWorldOptions) {
    super(options);
  }
}

setWorldConstructor(BookingWorld);
```

```typescript
// features/step_definitions/cancellation.steps.ts
import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import type { BookingWorld } from "../support/world.js";

const toCents = (amount: number) => Math.round(amount * 100);

Given(
  "{word} has booked {int} nights at {float} USD per night, checking in at {string}",
  async function (this: BookingWorld, guest: string, nights: number, rate: number, checkIn: string) {
    await this.bookings.save({
      id: `bk-${guest.toLowerCase()}`,
      guest,
      checkIn: new Date(checkIn),
      nights,
      nightlyRateCents: toCents(rate),
      status: "confirmed",
    });
  },
);

When("{word} cancels at {string}", async function (this: BookingWorld, guest: string, at: string) {
  this.refundedCents.set(guest, await this.cancellations.cancel(guest, new Date(at)));
});

Then("{word} is refunded {float} USD", function (this: BookingWorld, guest: string, amount: number) {
  assert.equal(this.refundedCents.get(guest), toCents(amount));
});
```

Three step definitions serve all four examples, and new examples usually need no new code at all. The scenarios bypass the UI deliberately. A separate, much smaller set of browser tests checks that the cancel button calls this service, keeping the suite in line with the [Test Pyramid](../test-pyramid/).

## When to use

- Features with business rules that people could reasonably interpret differently: pricing, eligibility, refunds, compliance, workflows.
- Teams where product, testing, and development are different people who need a shared, checkable definition of "done".
- Domains with regulatory or contractual rules, where executable examples double as evidence and documentation.
- When defects repeatedly turn out to be misunderstandings rather than coding mistakes.
- Long-lived systems whose behavior must stay documented as people come and go.

## When to not use

- When no business stakeholder will take part in discovery. Gherkin written by developers alone, for developers alone, is a slower way of writing unit tests.
- For technical behavior with no business meaning, such as retry policies, caching, or parsing edge cases; plain unit or [Property-Based Testing](../property-based-testing/) fits better.
- For exhaustive input combinations. A dozen illustrative examples clarify a rule; two hundred rows in a table obscure it.
- When every scenario must run through the browser. That turns living documentation into a slow, flaky [Ice Cream Cone](../ice-cream-cone/).
- On tiny teams where the product owner and the developer are the same person and the rules are simple.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Exposes misunderstandings before code is written | Requires regular time from business people |
| Specifications stay accurate because they are executed | Step-definition glue is extra code to maintain |
| Readable by non-programmers; doubles as documentation | Badly written scenarios (UI clicks, technical detail) are brittle and unreadable |
| Encourages domain language in code and conversation | Tooling can become the goal, replacing the conversations it was meant to support |
| Gives a clear, shared definition of done | Scenarios run through the UI are slow and flaky |

The central tension is between conversation and automation. The value of BDD comes mostly from discovery, from people arguing over a concrete example before anyone writes code. The cost comes mostly from automation: step definitions, test environments, and suite maintenance. Teams that automate without talking pay the cost and miss the value. Teams that talk without automating get the clarity once and watch the examples drift from the code. Keep scenarios few, declarative, and business-focused, and automate them below the UI.

## Implementation notes

- **Write declaratively.** "When Ana cancels at ..." describes intent; "When I click the Cancel button" describes a UI that will change. Push mechanics into step definitions or a [Screenplay Pattern](../screenplay-pattern/) or [Page Object](../page-object/) layer.
- **One behavior per scenario.** A scenario with five When steps is a script, not a specification.
- **Reset state per scenario.** Cucumber creates a new world for every scenario; keep it that way and avoid shared fixtures.
- **Use rules and examples, not walls of tables.** Gherkin's `Rule` keyword groups examples under the business rule they illustrate.
- **Keep the glue thin.** Step definitions translate words to calls. Logic in step definitions is untested test code.
- **Distinguish the parts.** [Given-When-Then](../given-when-then/) is a format for one example; BDD is the whole practice of discovery, formulation, and automation. You can write Given-When-Then unit tests without doing BDD, and you can do BDD discovery with no Gherkin at all.

## Known uses

- Dan North built JBehave, the first BDD framework, for Java.
- Cucumber, originally written in Ruby by Aslak Hellesøy, popularized Gherkin and now has official implementations for several languages, including JavaScript and Java.
- behave (Python), Reqnroll and its predecessor SpecFlow (.NET), and Serenity BDD (Java) implement the same model.
- RSpec and Jasmine borrowed BDD's vocabulary (`describe`, `it`, `should`), which survives in most JavaScript test runners.

## Related patterns

- [Test-Driven Development](../test-driven-development/): BDD's parent; TDD drives code design, BDD drives agreement on behavior.
- [Given-When-Then](../given-when-then/): the scenario format most BDD teams use.
- [Ubiquitous Language](../ubiquitous-language/): the shared domain vocabulary that scenarios should be written in.
- [Screenplay Pattern](../screenplay-pattern/): structures the automation layer around actors and tasks.
- [Page Object](../page-object/): hides UI mechanics when scenarios must drive a user interface.
- [Test Pyramid](../test-pyramid/): keeps most automated scenarios below the UI.
- [Fake Object](../fake-object/): lightweight working implementations that let scenarios run fast.

## References and further reading

- Dan North, "Introducing BDD", first published in *Better Software* magazine, March 2006. <https://dannorth.net/blog/introducing-bdd/>
- Gojko Adzic, *Specification by Example: How Successful Teams Deliver the Right Software*, Manning, 2011. <https://www.manning.com/books/specification-by-example>
- Matt Wynne and Aslak Hellesøy, with Steve Tooke, *The Cucumber Book: Behaviour-Driven Development for Testers and Developers*, 2nd edition, Pragmatic Bookshelf, 2017. <https://pragprog.com/titles/hwcuc2/the-cucumber-book-second-edition/>
- John Ferguson Smart and Jan Molak, *BDD in Action*, 2nd edition, Manning, 2023. <https://www.manning.com/books/bdd-in-action-second-edition>
- Martin Fowler, "GivenWhenThen", martinfowler.com, 2013. <https://martinfowler.com/bliki/GivenWhenThen.html>
- Martin Fowler, "SpecificationByExample", martinfowler.com. <https://martinfowler.com/bliki/SpecificationByExample.html>
- Cucumber, "Behaviour-Driven Development". <https://cucumber.io/docs/bdd/>
- Cucumber, "Gherkin Reference". <https://cucumber.io/docs/gherkin/reference/>
- Wikipedia, "Behavior-driven development". <https://en.wikipedia.org/wiki/Behavior-driven_development>
