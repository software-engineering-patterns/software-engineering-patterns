---
title: Ice Cream Cone
slug: ice-cream-cone
category: anti-patterns
kind: anti-pattern
summary: A test suite shaped upside down, with most checks done through slow, end-to-end and manual tests and very few fast unit tests underneath.
aliases:
  - Inverted Test Pyramid
  - Testing Ice-Cream Cone
tags:
  - testing
  - test-automation
  - continuous-integration
  - feedback-loops
related:
  - test-pyramid
  - flaky-test
  - fragile-test
  - page-object
  - consumer-driven-contracts
  - hermetic-test
  - test-double
  - continuous-integration
---

# Ice Cream Cone

## Summary

The ice cream cone is a test portfolio that is the [Test Pyramid](../test-pyramid/) turned upside down. A thin layer of unit tests sits at the bottom, a wider band of integration tests sits above it, a fat layer of automated browser tests sits above that, and a big scoop of manual testing sits on top. Every check runs through the slowest, most expensive, most brittle path available, so feedback takes hours, failures are hard to diagnose, and the team stops trusting the suite.

## Also known as

Inverted Test Pyramid, the Testing Ice-Cream Cone. Alister Scott named and drew it on his WatirMelon blog in 2012, adding the manual-testing "scoop" on top of an inverted pyramid. Martin Fowler's "Test Pyramid" bliki entry and Ham Vocke's "The Practical Test Pyramid" both use the term. Related shapes you may hear about are the "hourglass" (many unit and end-to-end tests, almost no integration tests) and the "cupcake", where separate teams each write their own layer of overlapping tests.

## Symptoms

- **The build takes longer than a coffee break.** The [continuous integration](https://en.wikipedia.org/wiki/Continuous_integration) pipeline runs for 40 minutes or more, and most of that time is spent driving a browser.
- **Most tests start with "open the login page".** The bulk of the suite drives the user interface through tools such as Selenium, Cypress, or Playwright, including tests whose real subject is a tax rule or a date calculation.
- **A manual regression phase before each release.** A spreadsheet of test cases is clicked through by hand, and the release date depends on how fast people can click.
- **Red builds that nobody believes.** Failures are often timing issues, test data clashes, or a dependency that was down, so the first reaction to red is "rerun it". This is the [Flaky Test](../flaky-test/) problem at scale.
- **A one-line change breaks dozens of tests.** Renaming a button label or moving a field to another step of a wizard fails every test that walks through that screen. That is [Fragile Test](../fragile-test/) behavior.
- **Failures do not say what broke.** A red test reports "element #confirm not visible after 30 s". You must replay the session, read server logs, and guess.
- **Unit tests are sparse or trivial.** The few that exist test getters, or the code is so entangled with frameworks and databases that writing a unit test feels impossible.
- **A dedicated "automation team".** Developers write features; a separate group writes the browser tests later, against a moving target.

## Causes

- **Testing grew from manual QA.** Teams that start with manual testers naturally automate what testers already do: click through the UI. Record-and-playback tools make this easy at first, and Fowler notes that this approach "quickly runs into trouble, becoming an ice-cream cone".
- **Hard-to-test code.** When business rules live inside controllers, stored procedures, or UI components, the only seam you can reach is the outside of the running system. The test shape mirrors the architecture.
- **Organizational split.** If developers are not responsible for automated tests, the people writing tests can only reach the system through its public interfaces. The test suite follows [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law).
- **Misplaced confidence.** End-to-end tests feel like they prove more because they exercise "the real thing". Each test does cover more code, but it covers it shallowly and with poor diagnostics.
- **Metrics that reward the wrong thing.** Counting automated test cases, or tracking "percentage of manual cases automated", pushes teams to translate manual scripts one to one into browser scripts.
- **No time for refactoring.** Pulling logic out of the UI to make it unit-testable is real work. Adding one more browser test is cheaper today, so the cone gets taller.

## Consequences

- **Slow feedback.** Developers push and wait. Long waits encourage batching changes, which makes each failure harder to attribute and each merge riskier.
- **High cost per test.** Browser tests need running services, seeded databases, test accounts, and a grid of browsers. The marginal cost of the next test is high, so edge cases go untested.
- **Poor coverage of combinations.** A pricing rule with 6 inputs might need 40 cases. Nobody writes 40 checkout journeys, so most combinations are never checked.
- **Eroding trust.** Once a meaningful share of failures is noise, people ignore red builds, merge anyway, and real regressions slip through. Google's testing blog has reported that most pass-to-fail transitions it observes in continuous integration involve a flaky test, which shows how quickly noise can swamp signal in large suites.
- **Release bottlenecks.** The manual scoop on top becomes a gate that turns continuous delivery back into a scheduled event.
- **Refactoring becomes risky.** Paradoxically, a huge suite can make change harder. Because tests are coupled to screens and flows, improving the code means rewriting many tests, so people stop improving the code.

## Example

An online store applies a loyalty discount: gold members get 10% off, and any order over $100 after discounts gets free shipping. The team tests it the only way they know, through the browser. This uses Playwright's test runner, which is typical for this kind of suite.

```typescript
import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("/account");
}

async function checkout(page: Page, sku: string, quantity: number): Promise<void> {
  await page.goto(`/products/${sku}`);
  await page.getByLabel("Quantity").fill(String(quantity));
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.goto("/cart");
  await page.getByRole("button", { name: "Checkout" }).click();
}

test("gold member gets 10% off", async ({ page }) => {
  await loginAs(page, "gold.member@example.test");
  await checkout(page, "MUG-01", 2); // 2 x $15.00
  await expect(page.getByTestId("order-total")).toHaveText("$27.00");
});

test("gold member over $100 gets free shipping", async ({ page }) => {
  await loginAs(page, "gold.member@example.test");
  await checkout(page, "KETTLE-04", 3); // 3 x $40.00
  await expect(page.getByTestId("shipping")).toHaveText("Free");
});

test("standard member at exactly $100 pays shipping", async ({ page }) => {
  await loginAs(page, "standard.member@example.test");
  await checkout(page, "KETTLE-04", 2); // $80: no seeded product combination totals exactly $100
  await expect(page.getByTestId("shipping")).not.toHaveText("Free");
});

// ...and 60 more journeys like these, one per pricing rule and edge case.
```

Each test takes 8 to 15 seconds, needs a seeded database with specific users and products, and shares those users with other tests that run in parallel. The third test shows the real cost: building the exact boundary case through the UI is awkward, so it ends up testing the wrong thing. When the "Checkout" button becomes "Continue to payment", all 63 tests fail at once. When the cart service is slow on a shared staging environment, a random handful time out. None of these failures says anything about the discount rule.

## Refactored solution

Move each check to the lowest level that can catch the bug, and keep a small number of high-level tests for what only they can prove: that the parts are wired together. In practice that means pulling the rule out of the UI, then testing it directly.

```typescript
// pricing.ts: the rule, with no framework, I/O, or UI.
export type Tier = "standard" | "gold";
export interface Line { sku: string; quantity: number; unitPriceCents: number }
export interface Quote { subtotalCents: number; discountCents: number; shippingCents: number; totalCents: number }

const FREE_SHIPPING_THRESHOLD_CENTS = 10_000;
const FLAT_SHIPPING_CENTS = 799;

export function quote(lines: readonly Line[], tier: Tier): Quote {
  const subtotalCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents = tier === "gold" ? Math.round(subtotalCents * 0.1) : 0;
  const afterDiscount = subtotalCents - discountCents;
  const shippingCents = afterDiscount > FREE_SHIPPING_THRESHOLD_CENTS ? 0 : FLAT_SHIPPING_CENTS;
  return { subtotalCents, discountCents, shippingCents, totalCents: afterDiscount + shippingCents };
}
```

```typescript
// pricing.test.ts: dozens of cases in milliseconds, using Node's built-in runner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { quote, type Line, type Tier } from "./pricing.js";

const mug = (quantity: number): Line => ({ sku: "MUG-01", quantity, unitPriceCents: 1_500 });

const cases: Array<{ name: string; lines: Line[]; tier: Tier; total: number; shipping: number }> = [
  { name: "gold gets 10% off", lines: [mug(2)], tier: "gold", total: 2_700 + 799, shipping: 799 },
  { name: "exactly $100 still pays shipping", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 10_000 }], tier: "standard", total: 10_799, shipping: 799 },
  { name: "one cent over is free", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 10_001 }], tier: "standard", total: 10_001, shipping: 0 },
  { name: "discount can drop below threshold", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 11_000 }], tier: "gold", total: 9_900 + 799, shipping: 799 },
];

for (const c of cases) {
  test(c.name, () => {
    const q = quote(c.lines, c.tier);
    assert.equal(q.totalCents, c.total);
    assert.equal(q.shippingCents, c.shipping);
  });
}
```

```typescript
// checkout.e2e.ts: one journey proves the wiring, not the arithmetic.
import { test, expect } from "@playwright/test";

test("a customer can place an order", async ({ page }) => {
  await page.goto("/products/MUG-01");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "Cart" }).click();
  await page.getByRole("button", { name: /checkout/i }).click();
  await expect(page.getByRole("heading", { name: "Order confirmed" })).toBeVisible();
});
```

The boundary cases that were awkward in the browser are now one line each, and the "discount drops below the threshold" case, which nobody had thought to click through, falls out naturally. Between these two levels, add a few integration tests: one that the checkout endpoint calls `quote` with the customer's tier from the database, and [Consumer-Driven Contracts](../consumer-driven-contracts/) between the storefront and the pricing service if they deploy separately. Use [Test Doubles](../test-double/) at service boundaries so those tests stay [Hermetic Tests](../hermetic-test/).

A practical migration plan:

1. **Measure the shape.** Count tests and total run time by level. You cannot steer what you do not see.
2. **Stop the bleeding.** Agree that new business rules get unit tests, and new browser tests need a reason that a lower level cannot cover.
3. **Push tests down one at a time.** For each slow or flaky browser test, ask "what bug would this catch?" Write that check at the lowest level that can catch it, then delete or merge the browser test.
4. **Make code testable as you go.** Extract rules out of controllers and components (a [Humble Object](../humble-object/) for the UI layer helps). The architecture and the test shape improve together.
5. **Keep the top thin and robust.** Use [Page Objects](../page-object/) for the remaining UI tests, and run them against a stable environment.
6. **Automate the manual scoop.** Keep exploratory testing by humans, which finds things scripts never will, but retire the scripted manual regression pass.

The goal is a portfolio, not a perfect triangle. Fowler's 2021 article on test shapes points out that people disagree about what "unit" means, and shapes such as the "testing trophy" put more weight on integration tests. Those are reasonable debates. The ice cream cone is the shape nobody defends: most of the weight in the slowest, least diagnostic layer.

## When to use

A top-heavy suite is never the goal, but leaning on high-level tests is a reasonable, temporary choice in a few situations:

- **Legacy code with no seams.** When you inherit a system that cannot be unit-tested without major surgery, broad end-to-end or [Characterization Tests](../characterization-test/) are the safety net that makes that surgery possible. Plan to shrink them as you add lower-level tests.
- **Short-lived prototypes and demos.** A handful of journey tests on code that will be thrown away in a month is cheaper than designing for testability.
- **Thin glue systems.** A service that mostly forwards requests between third-party systems has little logic to unit test. Most of its risk lives in the integration, so the shape skews upward legitimately (though contract tests still beat full browser tests).
- **Acceptance of a vendor product.** When you configure a commercial product rather than write code, outside-in tests may be the only tests you can write.

## When to not use

- **When the code contains real business rules.** Pricing, scheduling, eligibility, and validation logic belong in fast unit tests with many cases.
- **When the team practices continuous integration or delivery.** Pipelines that take an hour defeat the purpose of integrating many times a day.
- **When flaky failures are routinely rerun.** That habit means the suite has already lost its value as a signal; adding more top-level tests makes it worse.
- **When a UI change breaks many unrelated tests.** That is the shape telling you most tests are coupled to the wrong layer.
- **When releases wait on a manual regression pass.** That scoop is the most expensive layer of all, and it scales with every feature you add.

## Related patterns

- [Test Pyramid](../test-pyramid/): the healthy shape the ice cream cone inverts; many fast unit tests, fewer service tests, very few UI tests.
- [Flaky Test](../flaky-test/): the nondeterministic failures that top-heavy suites produce in bulk.
- [Fragile Test](../fragile-test/): the deterministic breakage from unrelated changes, typical of tests coupled to screens and flows.
- [Page Object](../page-object/): keeps the browser tests you do keep from breaking on every markup change.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): replaces many cross-service end-to-end tests with fast, targeted contract checks.
- [Hermetic Test](../hermetic-test/): tests that bring their own dependencies, which removes much of the environmental noise.
- [Test Double](../test-double/): the stand-ins that let you test a unit without the whole system running.
- [Continuous Integration](../continuous-integration/): the practice that suffers most from a slow, unreliable suite.

## References and further reading

- Alister Scott, "Introducing the software testing ice-cream cone (anti-pattern)", WatirMelon blog, 2012. The post that named and drew the anti-pattern.
- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009. Introduces the test automation pyramid.
- Martin Fowler, "Test Pyramid", martinfowler.com, 2012. <https://martinfowler.com/bliki/TestPyramid.html>
- Ham Vocke, "The Practical Test Pyramid", martinfowler.com, 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler, "On the Diverse And Fantastical Shapes of Testing", martinfowler.com, 2021. <https://martinfowler.com/articles/2021-test-shapes.html>
- Mike Wacker, "Just Say No to More End-to-End Tests", Google Testing Blog, 2015. <https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html>
- John Micco, "Flaky Tests at Google and How We Mitigate Them", Google Testing Blog, 2016. <https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020. The testing chapters discuss test sizes and suite shape. <https://abseil.io/resources/swe-book>
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Shows how to grow a system with a balance of end-to-end and unit tests.
- Wikipedia, "Test automation". <https://en.wikipedia.org/wiki/Test_automation>
