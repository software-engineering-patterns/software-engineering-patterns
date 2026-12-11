---
title: Page Object
slug: page-object
category: testing
kind: pattern
summary: Wrap a page or significant UI component in an object with an application-specific API, so tests describe what a user does and sees instead of how to find elements.
aliases:
  - Page Object Model
  - POM
  - Window Driver
tags:
  - ui-testing
  - end-to-end-testing
  - test-automation
  - encapsulation
related:
  - screenplay-pattern
  - facade
  - fragile-test
  - flaky-test
  - test-pyramid
  - custom-assertion
  - test-data-builder
  - composite
---

# Page Object

## Summary

A Page Object is a class that represents a page, or a significant piece of a page, in a user interface under test. It exposes what a user can do and see there (`applyCoupon("SPRING10")`, `total`, `proceedToCheckout()`) and hides the selectors, waits, and widget mechanics needed to do it. Tests talk to page objects instead of the [Document Object Model](https://en.wikipedia.org/wiki/Document_Object_Model), so a markup change is fixed in one class rather than in every test that touches the page.

## Also known as

Page Object Model (POM). Martin Fowler notes that the idea is older than its web-focused name; he had earlier described it for desktop applications as a Window Driver. In the web testing world the name spread through the Selenium project, whose documentation has recommended the pattern for many years.

## Intent

Give UI tests a stable, intention-revealing API over the user interface, so that tests express user behavior and survive changes to the interface's structure.

## Problem

A team maintains end-to-end tests for an online store's checkout. The first tests were recorded or written directly against the browser automation API:

```typescript
await page.click("#cart > div.summary > form > input.coupon");
await page.fill("#cart > div.summary > form > input.coupon", "SPRING10");
await page.click("#cart > div.summary > form > button:nth-child(3)");
await expect(page.locator("div.summary span.total-amount")).toHaveText("$45.00");
```

Sixty tests look like this. Then design ships a new cart layout: the summary moves into a sidebar component and the coupon field gets a new wrapper. Forty tests fail, none because of a real defect. Fixing them means hunting the same selectors across forty files, and each person who fixes them picks slightly different replacements.

Readability suffers too. A product manager reviewing a failing test cannot tell what it was trying to do. Neither, after a few months, can its author. Waits and retries for the coupon request are copy-pasted inconsistently, so some tests are flaky on slow CI machines and others are not. Each test re-encodes knowledge about the page that should exist in exactly one place.

This is the [Fragile Test](../fragile-test/) problem in its UI form: tests that break when the interface changes, even though the behavior did not.

## Context and forces

- **UI structure changes more often than behavior.** Layouts, CSS classes, and component libraries change for design reasons; "apply a coupon" stays the same for years.
- **UI tests are expensive.** They are slow and hard to debug, so each one must earn its keep and be cheap to maintain. The [Test Pyramid](../test-pyramid/) keeps them few for this reason.
- **Asynchrony is everywhere.** Elements appear late, buttons are disabled while requests run, and sloppy waiting makes tests a [Flaky Test](../flaky-test/) factory.
- **Tests should read like user intent.** Someone who knows the product should be able to follow a test without knowing CSS.
- **Encapsulation can go too far.** A page object that asserts outcomes or hides important steps makes tests opaque.
- **Pages are not the right unit in modern apps.** Single-page applications are compositions of components; one class per URL often becomes a [God Object](../god-object/).

## Solution

For each page, or each significant component on a page, write a class that:

1. **Receives the automation driver** (a Playwright `Page`, a WebDriver instance) and a root element when it represents a component.
2. **Owns the locators.** Every selector for that part of the UI lives here, ideally based on user-facing attributes such as roles and labels, or on dedicated test IDs.
3. **Exposes user-level operations** such as `applyCoupon(code)`, named after what a user does, not after the widgets used.
4. **Exposes observable state** in user terms: a total, a list of line items, an error message.
5. **Returns the next page object** when an action navigates, so the test reads as a journey: `await cart.proceedToCheckout()` returns a `CheckoutPage`.

Fowler's rule of thumb is that a page object should let a test do anything and see anything a human can, through an interface that hides the widgetry. The Selenium documentation adds a widely adopted guideline: page objects should not make assertions themselves; they provide the information and leave verification to the test. That keeps each test's expectations visible in the test.

The participants are:

- **Test**: describes a scenario using page objects and makes assertions.
- **Page objects**: one per page or major component, exposing operations and state.
- **Component objects**: page objects for reusable fragments (header, product card, address form), combined into larger page objects in a [Composite](../composite/)-like structure.
- **Driver**: the browser automation library, used only inside page objects.

A Page Object is a [Facade](../facade/) over the UI, specialized for tests. It differs from the [Screenplay Pattern](../screenplay-pattern/), which models the actor and their tasks rather than the pages. Screenplay grew out of the observation that large page objects violate the single-responsibility principle; many teams use page-object-like classes as the lowest layer underneath Screenplay interactions.

## Structure

```mermaid
classDiagram
    class CheckoutTest
    class CartPage {
        +open() CartPage
        +line(sku) CartLine
        +applyCoupon(code)
        +total Locator
        +proceedToCheckout() CheckoutPage
    }
    class CartLine {
        +setQuantity(n)
        +remove()
        +subtotal Locator
    }
    class CheckoutPage {
        +address AddressForm
        +placeOrder() ConfirmationPage
    }
    class AddressForm {
        +fill(address)
    }
    class ConfirmationPage {
        +orderNumber Locator
    }
    class Driver
    CheckoutTest --> CartPage
    CartPage *-- CartLine
    CartPage ..> CheckoutPage : navigates to
    CheckoutPage *-- AddressForm
    CheckoutPage ..> ConfirmationPage : navigates to
    CartPage --> Driver
    CheckoutPage --> Driver
```

The test only knows page objects. Page objects contain component objects for repeated fragments and return new page objects when actions navigate. Only page and component objects touch the driver. When the cart's markup changes, `CartPage` and `CartLine` change and the tests do not.

## Example

This example uses Playwright Test, since the pattern exists to wrap a browser automation library. Read-only state is exposed as Playwright `Locator` objects so that tests can use Playwright's auto-retrying assertions, which avoids hand-written waits.

```typescript
// e2e/pages/cart-page.ts
import type { Locator, Page } from "@playwright/test";
import { CheckoutPage } from "./checkout-page";

export class CartLine {
  constructor(private readonly root: Locator) {}

  get subtotal(): Locator {
    return this.root.getByTestId("line-subtotal");
  }

  async setQuantity(quantity: number): Promise<void> {
    await this.root.getByLabel("Quantity").fill(String(quantity));
    await this.root.getByLabel("Quantity").press("Enter");
  }

  async remove(): Promise<void> {
    await this.root.getByRole("button", { name: "Remove" }).click();
  }
}

export class CartPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<this> {
    await this.page.goto("/cart");
    return this;
  }

  line(sku: string): CartLine {
    return new CartLine(this.page.getByTestId(`cart-line-${sku}`));
  }

  get total(): Locator {
    return this.page.getByTestId("cart-total");
  }

  get couponError(): Locator {
    return this.page.getByRole("alert").filter({ hasText: /coupon/i });
  }

  async applyCoupon(code: string): Promise<void> {
    await this.page.getByLabel("Coupon code").fill(code);
    const applied = this.page.waitForResponse((r) => r.url().includes("/api/cart/coupon"));
    await this.page.getByRole("button", { name: "Apply coupon" }).click();
    await applied; // the page is stable once the cart has been recalculated
  }

  async proceedToCheckout(): Promise<CheckoutPage> {
    await this.page.getByRole("link", { name: "Checkout" }).click();
    await this.page.waitForURL("**/checkout");
    return new CheckoutPage(this.page);
  }
}
```

```typescript
// e2e/pages/checkout-page.ts
import type { Locator, Page } from "@playwright/test";

export interface ShippingAddress {
  fullName: string;
  street: string;
  city: string;
  postalCode: string;
}

class AddressForm {
  constructor(private readonly root: Locator) {}

  async fill(address: ShippingAddress): Promise<void> {
    await this.root.getByLabel("Full name").fill(address.fullName);
    await this.root.getByLabel("Street").fill(address.street);
    await this.root.getByLabel("City").fill(address.city);
    await this.root.getByLabel("Postal code").fill(address.postalCode);
  }
}

export class ConfirmationPage {
  constructor(private readonly page: Page) {}
  get orderNumber(): Locator {
    return this.page.getByTestId("order-number");
  }
}

export class CheckoutPage {
  readonly address: AddressForm;

  constructor(private readonly page: Page) {
    this.address = new AddressForm(page.getByRole("group", { name: "Shipping address" }));
  }

  async placeOrder(): Promise<ConfirmationPage> {
    await this.page.getByRole("button", { name: "Place order" }).click();
    await this.page.waitForURL("**/orders/*/confirmation");
    return new ConfirmationPage(this.page);
  }
}
```

The tests now read as user journeys, and every assertion is in the test. Seeding the cart through an API call keeps the browser for the part that is actually under test.

```typescript
// e2e/checkout.spec.ts
import { expect, test } from "@playwright/test";
import { CartPage } from "./pages/cart-page";

test.beforeEach(async ({ request }) => {
  // Arrange through the API; only the behavior under test goes through the UI.
  await request.post("/api/test/cart", { data: { items: [{ sku: "MUG-01", quantity: 2 }] } });
});

test("a valid coupon reduces the total", async ({ page }) => {
  const cart = await new CartPage(page).open();

  await cart.applyCoupon("SPRING10");

  await expect(cart.total).toHaveText("$27.00");
});

test("an expired coupon shows an error and keeps the total", async ({ page }) => {
  const cart = await new CartPage(page).open();

  await cart.applyCoupon("WINTER2020");

  await expect(cart.couponError).toContainText("expired");
  await expect(cart.total).toHaveText("$30.00");
});

test("a customer can place an order", async ({ page }) => {
  const cart = await new CartPage(page).open();
  await cart.line("MUG-01").setQuantity(3);
  await expect(cart.line("MUG-01").subtotal).toHaveText("$45.00");

  const checkout = await cart.proceedToCheckout();
  await checkout.address.fill({
    fullName: "Pat Doe", street: "1 Main St", city: "Springfield", postalCode: "12345",
  });
  const confirmation = await checkout.placeOrder();

  await expect(confirmation.orderNumber).toHaveText(/^ORD-\d{6}$/);
});
```

When the cart moves into a sidebar, only `CartPage` changes. When the coupon endpoint changes its URL, one `waitForResponse` changes. The tests stay as they are.

## When to use

- You write UI tests (browser, mobile, or desktop) that interact with the same screens from several tests.
- The UI changes regularly for design reasons and tests keep breaking without real defects.
- Tests contain repeated selectors and waits that people copy between files.
- You want test code readable by people who know the product rather than the markup.
- You are building a shared set of UI helpers that several teams' tests will use.

## When to not use

- You have only a handful of UI smoke tests that rarely change; direct, readable locator calls are fine.
- The behavior can be tested below the UI. Push the test down the [Test Pyramid](../test-pyramid/) instead of investing in UI abstractions.
- Your suite has grown into long, multi-role workflows across many pages, and page objects have bloated into god classes; consider the [Screenplay Pattern](../screenplay-pattern/).
- Component-level tests (for example with Testing Library) already query by role and label inside a single component; a page object over one component adds little.
- You would use the page object to hide assertions and setup to the point where tests no longer show what they check.

## Trade-offs

| Pros | Cons |
| --- | --- |
| UI changes are fixed in one class | Another layer of code to design, review, and maintain |
| Tests read as user intent | Page objects grow into god classes on complex pages |
| Waiting and synchronization logic is centralized | Navigation-returning methods can be awkward with conditional flows |
| Encourages reuse across tests and teams | Encourages doing everything through the UI, even setup |
| Easy to adopt incrementally | Inheritance-heavy page hierarchies become rigid |

The central tension is between a broad, convenient API and a focused, maintainable one. Teams tend to add every helper someone needs to the page object for that page, and after a year `CheckoutPage` has 80 methods, some of them performing whole workflows. Resist this by modeling components rather than pages, keeping methods at the level of single user actions, and moving multi-step workflows into the test or into a higher layer (a task, in Screenplay terms). A page object should be small enough that you can read it in one sitting.

## Implementation notes

- **Prefer user-facing locators.** Roles, labels, and visible text survive markup changes better than CSS paths and also check accessibility a little. Use test IDs where no stable user-facing handle exists.
- **Keep assertions in tests.** Expose state, not verdicts. A method like `isCouponApplied()` is acceptable as a query, but `verifyCouponApplied()` that throws hides the expectation.
- **Return locators or values deliberately.** Returning a `Locator` lets tests use auto-waiting assertions; returning an already-read string snapshots the page at a moment that may be too early.
- **Model components.** Fowler points out that page objects should usually represent significant elements on a page rather than the whole page. A `ProductCard` or `AddressForm` component object is reused across pages.
- **Compose, do not inherit.** A shared `BasePage` with a few helpers is fine; deep inheritance trees of pages are not.
- **Set up state outside the UI.** Seed data through APIs or the database. Use the UI only for the behavior under test; it makes tests faster and less flaky.
- **Put waiting in the page object.** If an action triggers a request, the action should wait for it to settle, so every test gets correct synchronization for free.
- **Pair with data builders.** A [Test Data Builder](../test-data-builder/) can build the API payloads used for seeding, and a [Custom Assertion](../custom-assertion/) can wrap repeated UI checks.

## Known uses

- The Selenium documentation describes Page Object Models as an encouraged practice, and Selenium's Java bindings long shipped a `PageFactory` helper for initializing page objects.
- Playwright's documentation includes a page object models guide built on its `Page` and `Locator` types.
- WebdriverIO's documentation and boilerplate projects use page objects as the default structure.
- Mobile testing with Appium commonly follows the same pattern under the name "screen objects".
- Serenity BDD supports page objects and also offers the Screenplay Pattern as an alternative for larger suites.

## Related patterns

- [Screenplay Pattern](../screenplay-pattern/): models actors, tasks, and questions instead of pages; an evolution for large suites.
- [Facade](../facade/): the structural pattern a page object applies to a user interface.
- [Composite](../composite/): component objects nest inside page objects the way UI components nest.
- [Fragile Test](../fragile-test/): the anti-pattern page objects mainly address.
- [Flaky Test](../flaky-test/): centralizing waits in page objects removes a common source of flakiness.
- [Test Pyramid](../test-pyramid/): keeps the number of UI tests, and therefore page objects, small.
- [Custom Assertion](../custom-assertion/): the place for reusable UI checks, rather than inside page objects.
- [Test Data Builder](../test-data-builder/): builds the data used to seed state before the UI steps.

## References and further reading

- Martin Fowler, "PageObject", martinfowler.com, 2013. <https://martinfowler.com/bliki/PageObject.html>
- Selenium documentation, "Page object models". <https://www.selenium.dev/documentation/test_practices/encouraged/page_object_models/>
- Playwright documentation, "Page object models". <https://playwright.dev/docs/pom>
- Andy Palmer, Antony Marcano, Jan Molak, and John Ferguson Smart, "Beyond Page Objects: Next Generation Test Automation with Serenity and the Screenplay Pattern", InfoQ, 2016. <https://www.infoq.com/articles/Beyond-Page-Objects-Test-Automation-Serenity-Screenplay/>
- Ham Vocke, "The Practical Test Pyramid", martinfowler.com, 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Testing Library documentation, "About Queries", on querying by role and label. <https://testing-library.com/docs/queries/about/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Fragile Test and the causes of interface sensitivity. <http://xunitpatterns.com/>
- Wikipedia, "Selenium (software)". <https://en.wikipedia.org/wiki/Selenium_(software)>
