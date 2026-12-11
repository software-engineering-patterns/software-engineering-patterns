---
title: Screenplay Pattern
slug: screenplay-pattern
category: testing
kind: pattern
summary: Model automated acceptance tests as actors who use abilities to perform tasks and ask questions, so tests describe user goals and scale beyond page objects.
aliases:
  - Screenplay
  - Journey Pattern
tags:
  - acceptance-testing
  - test-automation
  - bdd
  - ui-testing
related:
  - page-object
  - behavior-driven-development
  - given-when-then
  - command
  - single-responsibility-principle
  - open-closed-principle
  - composition-over-inheritance
  - custom-assertion
---

# Screenplay Pattern

## Summary

The Screenplay Pattern structures automated [acceptance tests](https://en.wikipedia.org/wiki/Acceptance_testing) around the people who use the system. An **actor** has **abilities** (browse the web, call an API), performs **tasks** made of smaller **interactions**, and asks **questions** about the state of the system. Each of these is a small, single-purpose object, so tests read like a description of what users are trying to achieve, and new behavior is added by writing new small classes rather than growing existing ones.

## Also known as

Screenplay. Early versions were called the Journey Pattern, as in the 2016 article "Page Objects Refactored: SOLID Steps to the Screenplay/Journey Pattern". The underlying model was first presented as "Roles, Goals, Tasks, Actions".

## Intent

Keep large suites of acceptance tests readable and maintainable by modeling who is doing what and why, separating user goals (tasks) from the mechanics of interacting with a particular interface (interactions and abilities).

## Problem

A retail company has 400 browser tests for its storefront and back office, organized with the [Page Object](../page-object/) pattern. Over three years, a few things have happened.

`CheckoutPage` has grown to 90 methods. Some are single actions (`clickPlaceOrder`), some are whole workflows (`checkoutAsGuestWithExpressShippingAndGiftWrap`), and some are workarounds for one test. Every team adds to it, merge conflicts are routine, and nobody is sure which methods are still used. The class has no single reason to change: it changes when the markup changes, when a workflow changes, and when someone needs a new combination.

Tests that involve two people are awkward. "A store manager creates a coupon, then a customer applies it" requires the test to juggle two browser contexts and an admin API client, and the page objects have no idea who is acting. Setting up the coupon through the back-office UI takes 20 seconds; calling the admin API would take 50 milliseconds, but page objects only know how to drive pages, so the API calls end up as ad hoc helpers scattered across test files.

The tests themselves read as sequences of page operations. Reviewers can see that someone clicked "Apply", but not what goal the scenario expresses or which user is involved. The page object hierarchy describes the structure of the user interface; what the test needs to describe is the behavior of the people using it.

## Context and forces

- **Suites grow.** Hundreds of scenarios across many teams need an organization that scales without central god classes.
- **Users have goals, interfaces have widgets.** Goals ("buy a mug with a coupon") are stable; the way they are achieved on screen changes.
- **Scenarios involve several people and channels.** Customers, managers, and support agents interact through the web, mobile apps, and APIs in one scenario.
- **Setup should use the fastest channel.** The same task may be performed through the UI when it is under test and through an API when it is only setup.
- **Readability matters to non-developers.** [Behavior-Driven Development](../behavior-driven-development/) (BDD) relies on tests that business people can follow.
- **More abstraction costs more.** Screenplay introduces more, smaller classes, and a team must learn its vocabulary.

## Solution

Model the test as a screenplay, with these participants:

- **Actor**: a person or external system playing a role in the scenario, such as "Morgan the store manager" or "Pat the customer". Actors are the only thing tests address directly.
- **Ability**: what lets an actor interact with the system, wrapping a client library: `BrowseTheWeb` holds a browser page, `CallAnApi` holds an HTTP client and credentials. Abilities give the actor capabilities without the actor knowing implementation details.
- **Interaction**: a low-level action through an ability, such as navigating to a URL, clicking a button, entering text, or sending a POST request.
- **Task**: a business-level activity composed of interactions and other tasks, such as "add two mugs to the cart" or "apply coupon SPRING10". Tasks are named after goals and know nothing about who performs them.
- **Question**: retrieves information about the state of the system as seen by an actor, such as the cart total or an order's status. Tests make assertions on the answers.

The actor performs activities with `attemptsTo(...)` and retrieves information by answering questions. Tasks and interactions are small [Command](../command/) objects: each does one thing, has a readable description, and can be composed into larger tasks. Because each class has one job, the design follows the [Single-Responsibility Principle](../single-responsibility-principle/), and because new behavior arrives as new task or question classes, it follows the [Open-Closed Principle](../open-closed-principle/). Actors gain behavior through abilities and composition, an application of [Composition over Inheritance](../composition-over-inheritance/).

How this differs from the [Page Object](../page-object/) pattern: page objects organize test code by the structure of the user interface, while Screenplay organizes it by the actors and their goals. The two are not exclusive. Many Screenplay codebases keep small page-object-like modules (or "targets") that hold locators, and interactions use them. What changes is where workflows live: in tasks, not on pages.

## Structure

```mermaid
classDiagram
    class Actor {
        +name
        +whoCan(abilities)
        +attemptsTo(activities)
        +answer(question)
    }
    class Ability
    class BrowseTheWeb
    class CallAnApi
    class Performable {
        <<interface>>
        +performAs(actor)
    }
    class Task
    class Interaction
    class Question {
        <<interface>>
        +answeredBy(actor)
    }
    Ability <|-- BrowseTheWeb
    Ability <|-- CallAnApi
    Performable <|.. Task
    Performable <|.. Interaction
    Actor o-- Ability : has
    Actor ..> Performable : attemptsTo
    Actor ..> Question : answers
    Task o-- Performable : composed of
    Interaction ..> Ability : uses
    Question ..> Ability : uses
```

A test creates actors and gives them abilities. It then asks each actor to attempt tasks. Tasks expand into interactions, and only interactions and questions reach into abilities to touch the browser or the API. Finally, the test asks the actor questions and asserts on the answers. Each arrow is a narrow dependency, which is why the pieces stay small.

## Example

This is a deliberately small Screenplay core in TypeScript, enough to show the moving parts. In practice you would likely use a library such as Serenity/JS, which provides the same concepts with reporting, many built-in interactions, and integrations.

```typescript
// screenplay/core.ts
export interface Performable {
  performAs(actor: Actor): Promise<void>;
  toString(): string;
}

export interface Question<T> {
  answeredBy(actor: Actor): Promise<T>;
  toString(): string;
}

type AbilityClass<A> = abstract new (...args: never[]) => A;

export class Actor {
  private readonly abilities = new Map<Function, object>();

  constructor(readonly name: string, private readonly log: (line: string) => void = () => {}) {}

  whoCan(...abilities: object[]): this {
    for (const ability of abilities) this.abilities.set(ability.constructor, ability);
    return this;
  }

  abilityTo<A>(type: AbilityClass<A>): A {
    const ability = this.abilities.get(type);
    if (!ability) throw new Error(`${this.name} lacks the ability ${type.name}`);
    return ability as A;
  }

  async attemptsTo(...activities: Performable[]): Promise<void> {
    for (const activity of activities) {
      this.log(`${this.name} ${activity}`);
      await activity.performAs(this);
    }
  }

  answer<T>(question: Question<T>): Promise<T> {
    return question.answeredBy(this);
  }
}

export const task = (description: string, ...steps: Performable[]): Performable => ({
  performAs: (actor) => actor.attemptsTo(...steps),
  toString: () => description,
});
```

Abilities wrap the client libraries. Interactions are the only performables that use them.

```typescript
// screenplay/abilities.ts
import type { Locator, Page } from "@playwright/test";
import type { Actor, Performable } from "./core";

export class BrowseTheWeb {
  private constructor(readonly page: Page) {}
  static using(page: Page) { return new BrowseTheWeb(page); }
}

export class CallAnApi {
  private constructor(private readonly baseUrl: string, private readonly token: string) {}
  static at(baseUrl: string, token: string) { return new CallAnApi(baseUrl, token); }

  async send<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const response = await fetch(new URL(path, this.baseUrl), {
      method,
      headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path} failed with ${response.status}`);
    return (await response.json()) as T;
  }
}

// A target names a UI element and knows how to find it on a page.
export interface Target { description: string; locate(page: Page): Locator }
export const target = (description: string, locate: (page: Page) => Locator): Target => ({ description, locate });

export const Navigate = {
  to: (path: string): Performable => ({
    performAs: async (actor: Actor) => { await actor.abilityTo(BrowseTheWeb).page.goto(path); },
    toString: () => `navigates to ${path}`,
  }),
};

export const Click = {
  on: (t: Target): Performable => ({
    performAs: async (actor) => { await t.locate(actor.abilityTo(BrowseTheWeb).page).click(); },
    toString: () => `clicks on ${t.description}`,
  }),
};

export const Enter = {
  theValue: (value: string) => ({
    into: (t: Target): Performable => ({
      performAs: async (actor) => { await t.locate(actor.abilityTo(BrowseTheWeb).page).fill(value); },
      toString: () => `enters "${value}" into ${t.description}`,
    }),
  }),
};
```

Tasks and questions speak the language of the store. Note that `CreateCoupon` uses the API because, in this suite, coupon creation is setup rather than the behavior under test.

```typescript
// store/tasks.ts
import { BrowseTheWeb, CallAnApi, Click, Enter, Navigate, target } from "../screenplay/abilities";
import { task, type Performable, type Question } from "../screenplay/core";

const Product = {
  quantity: target("the quantity field", (p) => p.getByLabel("Quantity")),
  addToCart: target("the Add to cart button", (p) => p.getByRole("button", { name: "Add to cart" })),
};
const Cart = {
  couponField: target("the coupon field", (p) => p.getByLabel("Coupon code")),
  applyCoupon: target("the Apply coupon button", (p) => p.getByRole("button", { name: "Apply coupon" })),
  total: target("the cart total", (p) => p.getByTestId("cart-total")),
};

export const AddToCart = {
  item: (sku: string, quantity = 1): Performable =>
    task(`adds ${quantity} x ${sku} to the cart`,
      Navigate.to(`/products/${sku}`),
      Enter.theValue(String(quantity)).into(Product.quantity),
      Click.on(Product.addToCart)),
};

export const ApplyCoupon = {
  withCode: (code: string): Performable =>
    task(`applies coupon ${code}`,
      Navigate.to("/cart"),
      Enter.theValue(code).into(Cart.couponField),
      Click.on(Cart.applyCoupon)),
};

export const CreateCoupon = {
  called: (code: string, percentOff: number): Performable => ({
    performAs: async (actor) => {
      await actor.abilityTo(CallAnApi).send("POST", "/api/admin/coupons", { code, percentOff });
    },
    toString: () => `creates coupon ${code} for ${percentOff}% off`,
  }),
};

export const TheCartTotal: Question<string> = {
  answeredBy: async (actor) =>
    (await Cart.total.locate(actor.abilityTo(BrowseTheWeb).page).innerText()).trim(),
  toString: () => "the cart total",
};
```

The test casts two actors, gives each the abilities their role needs, and reads like the scenario a product owner would describe. Playwright's `expect.poll` retries the question until the page settles.

```typescript
// e2e/coupons.spec.ts
import { expect, test } from "@playwright/test";
import { Actor } from "../screenplay/core";
import { BrowseTheWeb, CallAnApi } from "../screenplay/abilities";
import { AddToCart, ApplyCoupon, CreateCoupon, TheCartTotal } from "../store/tasks";
import { ADMIN_TOKEN, BASE_URL } from "./config";

test("a coupon created by a manager discounts a customer's cart", async ({ page }) => {
  const morgan = new Actor("Morgan the store manager", console.log)
    .whoCan(CallAnApi.at(BASE_URL, ADMIN_TOKEN));
  const pat = new Actor("Pat the customer", console.log)
    .whoCan(BrowseTheWeb.using(page));

  await morgan.attemptsTo(CreateCoupon.called("SPRING10", 10));

  await pat.attemptsTo(
    AddToCart.item("MUG-01", 2),
    ApplyCoupon.withCode("SPRING10"),
  );

  await expect.poll(() => pat.answer(TheCartTotal)).toBe("$27.00");
});
```

The log reads as a narrative: "Morgan the store manager creates coupon SPRING10 for 10% off", "Pat the customer adds 2 x MUG-01 to the cart", "Pat the customer applies coupon SPRING10". Serenity-style frameworks turn exactly this information into living documentation reports.

If the coupon field moves, one target changes. If the business wants to test coupon creation through the back-office UI, you write a second `CreateCoupon` implementation that uses `BrowseTheWeb`, and `morgan` gets that ability. No existing class grows.

## When to use

- Large acceptance-test suites, maintained by several teams, where page objects have become bloated and hard to own.
- Scenarios with several actors (customer and support agent, buyer and seller) or several channels (web, mobile, API) in the same test.
- BDD practices, where scenarios written in [Given-When-Then](../given-when-then/) form should map cleanly to code named after user goals.
- Suites that need fast setup through APIs and realistic verification through the UI, chosen per scenario.
- Living documentation: you want test reports that describe what users did, step by step.

## When to not use

- Small suites with a few dozen UI tests and a single user role; well-factored page objects are simpler.
- Unit and component tests. Screenplay adds structure that only pays off in end-to-end and acceptance tests.
- Teams new to test automation who have not yet felt the pain of page object sprawl; learning a new vocabulary at the same time as the basics is a lot.
- Throwaway or exploratory automation scripts where long-term maintenance is not a concern.
- When the team will not maintain the discipline of small, single-purpose tasks; Screenplay with god tasks is page objects with extra steps.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Tests read as user goals, with a natural narrative log | More classes and concepts than page objects |
| Small, single-purpose classes that rarely conflict | Steeper learning curve; the vocabulary must be taught |
| Multiple actors and channels are first-class | Navigating many small files can feel indirect |
| New behavior means new classes, not bigger ones | Easy to overengineer for small suites |
| Tasks can switch channel (UI or API) without changing tests | Frameworks differ in API details, so knowledge transfers imperfectly |

The central tension is structure versus ceremony. Screenplay buys scalability by splitting test code into many tiny, composable pieces, and that only pays off when the suite is big enough for page objects to hurt. Adopt it when you can point at concrete pain (bloated page objects, multi-actor scenarios, duplicated workflows), and introduce it incrementally: new scenarios in Screenplay style, with existing page objects wrapped as targets or interactions, rather than a big-bang rewrite.

## Implementation notes

- **Name tasks after goals.** "Apply coupon SPRING10" rather than "fill coupon field and click button". Interactions describe mechanics; tasks describe intent.
- **Keep tasks free of assertions.** Questions return answers; tests decide what to expect. Some frameworks provide an `Ensure` interaction for assertions inside the flow, which is fine as long as tasks themselves stay assertion-free.
- **Give actors only the abilities they need.** A customer actor without `CallAnApi` cannot accidentally bypass the UI the scenario is supposed to test.
- **Make descriptions accurate.** The `toString` of each activity becomes the report; wrong descriptions are worse than none.
- **Handle waiting in interactions and questions.** Retry questions (as with `expect.poll`) or build waiting into interactions so tasks stay synchronous in spirit.
- **Reuse page knowledge as targets.** Locators can live in small, page-object-like modules. That is a [Page Object](../page-object/) reduced to its useful core.
- **Use questions with custom matchers.** A [Custom Assertion](../custom-assertion/) over a question's answer keeps verification as readable as the tasks.
- **Prefer an established framework.** Serenity BDD (Java) and Serenity/JS (TypeScript) add reporting, parallelism, and many ready-made interactions; a hand-rolled core is fine for learning or for very small needs.

## Known uses

- Serenity BDD added native Screenplay support for Java in 2015, which made the pattern widely known.
- Serenity/JS implements the pattern for JavaScript and TypeScript, with integrations for Playwright, WebdriverIO, Cucumber, and other runners.
- Boa Constrictor, started by Andrew Knight, is a .NET implementation of the Screenplay Pattern.
- ScreenPy, started by Perry Goy, is a Python implementation of the pattern.

## Related patterns

- [Page Object](../page-object/): organizes by UI structure; Screenplay organizes by actors and goals and often reuses page objects as targets.
- [Behavior-Driven Development](../behavior-driven-development/): the practice whose scenarios Screenplay tests most often implement.
- [Given-When-Then](../given-when-then/): the scenario format that maps to setup tasks, the action under test, and questions.
- [Command](../command/): tasks and interactions are commands with a readable description.
- [Single-Responsibility Principle](../single-responsibility-principle/): the principle that motivated splitting page objects into tasks, interactions, and questions.
- [Open-Closed Principle](../open-closed-principle/): new behavior arrives as new classes rather than edits to existing ones.
- [Composition over Inheritance](../composition-over-inheritance/): actors gain capabilities through abilities rather than base classes.
- [Custom Assertion](../custom-assertion/): readable checks on the answers to questions.

## References and further reading

- Andy Palmer, Antony Marcano, Jan Molak, and John Ferguson Smart, "Beyond Page Objects: Next Generation Test Automation with Serenity and the Screenplay Pattern", InfoQ, 2016. <https://www.infoq.com/articles/Beyond-Page-Objects-Test-Automation-Serenity-Screenplay/>
- Antony Marcano, Andy Palmer, John Ferguson Smart, and Jan Molak, "Page Objects Refactored: SOLID Steps to the Screenplay/Journey Pattern", DZone, 2016.
- Serenity/JS handbook, "Screenplay Pattern", including a history of the pattern. <https://serenity-js.org/handbook/design/screenplay-pattern/>
- Serenity BDD documentation, "Screenplay Fundamentals". <https://serenity-bdd.github.io/docs/screenplay/screenplay_fundamentals>
- John Ferguson Smart, *BDD in Action: Behavior-Driven Development for the Whole Software Lifecycle*, 2nd edition, Manning, 2023. <https://www.manning.com/books/bdd-in-action-second-edition>
- Martin Fowler, "PageObject", martinfowler.com, 2013. <https://martinfowler.com/bliki/PageObject.html>
- Wikipedia, "Behavior-driven development". <https://en.wikipedia.org/wiki/Behavior-driven_development>
