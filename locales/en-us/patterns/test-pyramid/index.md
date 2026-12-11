---
title: Test Pyramid
slug: test-pyramid
category: testing
kind: pattern
summary: Balance an automated test suite with many fast, focused unit tests, fewer integration tests, and only a handful of slow end-to-end tests.
aliases:
  - Test Automation Pyramid
  - Testing Pyramid
tags:
  - test-strategy
  - automation
  - continuous-integration
  - feedback
related:
  - ice-cream-cone
  - hermetic-test
  - test-double
  - consumer-driven-contracts
  - smoke-test
  - flaky-test
  - deployment-pipeline
  - test-driven-development
---

# Test Pyramid

## Summary

The test pyramid is a heuristic for the shape of an automated test suite. Write lots of small, fast tests that check units of logic in isolation, a smaller number of tests that check how your code integrates with real databases, queues, and other services, and very few end-to-end tests that drive the whole system through its user interface. The shape follows from cost: the higher a test sits, the slower, more brittle, and more expensive to diagnose it becomes.

## Also known as

Test automation pyramid, the name Mike Cohn used when he introduced it. Testing pyramid.

## Intent

Get fast, reliable feedback on most changes, while still proving that the assembled system works, by pushing each check down to the lowest level that can catch the bug.

## Problem

An online store's checkout team has 600 automated tests, and 540 of them are browser tests that log in, add products to a cart, and click through the checkout. They were written that way because they "test what the user sees", and for a while they caught real bugs. Now the suite takes 70 minutes on eight parallel machines. Every week a few tests fail because a page loaded slowly or a test account was left in a strange state by another run. Developers rerun failed builds until they pass. When a test fails for a real reason, it says "expected text 'Order confirmed' not found", and someone spends an hour finding out that a tax rounding rule changed.

The team wants to change the discount engine, but nobody dares, because the only safety net takes over an hour to answer and is not trusted when it does. Adding more browser tests makes every one of these problems worse.

This shape, wide at the top and narrow at the bottom, is the [Ice Cream Cone](../ice-cream-cone/) anti-pattern. The test pyramid is its correction.

## Context and forces

- **Feedback speed shapes behavior.** Developers run a 20-second suite before every commit. They do not run a 70-minute suite at all.
- **Breadth of a test trades against precision.** An [end-to-end test](https://en.wikipedia.org/wiki/End-to-end_testing) exercises everything and so, when it fails, points at nothing in particular. A unit test exercises little and points precisely.
- **Confidence needs real integration.** Units that are perfect in isolation can still disagree about a column name, a date format, or a message schema.
- **Every external dependency adds nondeterminism.** Networks, clocks, shared databases, and browsers all introduce timing and state that make tests flaky.
- **Maintenance cost scales with coupling.** Tests that depend on page layout break when the layout changes, even if behavior did not.
- **Some risks only show up at the top.** Configuration, deployment wiring, and cross-service journeys need at least a few tests of the real assembly.

## Solution

Sort tests into layers by scope, and keep the count in each layer inversely proportional to its cost. The exact layer names matter less than the principle, which Ham Vocke summarizes as writing tests with different granularity and having fewer of them the more high-level they are.

The participants are:

- **Unit tests** (the base): test a function, class, or small cluster of classes, in memory, with no I/O. Collaborators that are slow or nondeterministic are replaced with a [Test Double](../test-double/). Thousands of them run in seconds.
- **Integration tests** (the middle): test your code against one real external thing at a time, such as the database through your repository, your HTTP client against a stubbed or contract-verified API, or your message consumer against a real broker in a container. Hundreds of them run in minutes.
- **End-to-end tests** (the tip): drive the deployed system through its real entry point, usually a browser or a public API, across several services. A few dozen at most, covering the journeys that make money or would make headlines if they broke.
- **The pipeline**: runs the layers in order of speed so that the cheap ones fail first. See [Deployment Pipeline](../deployment-pipeline/).

Two rules make the shape hold over time. First, push tests down: if a bug can be caught by a unit test, write the unit test, even when you found the bug through the UI. Second, do not duplicate: an end-to-end test should check that the pieces are wired together, not re-verify every business rule that the unit tests already cover.

## Structure

```mermaid
flowchart TB
    E2E["End-to-end: few, slow, broad<br/>browser or public API, full stack"]
    INT["Integration: some, medium<br/>real database, broker, or contract"]
    UNIT["Unit: many, fast, focused<br/>in memory, no I/O"]
    E2E --- INT
    INT --- UNIT
```

Read the diagram from the bottom. Each layer up adds real components and therefore confidence about wiring, and each layer up costs more per test in run time, flakiness, and diagnosis effort. A change that breaks a business rule should turn a unit test red within seconds. A change that breaks a SQL query should turn an integration test red within minutes. The end-to-end tests should rarely be the first to notice anything.

## Example

Consider a coupon feature in the checkout service. Each layer of the pyramid tests a different question about it.

At the base, the pricing rules are pure functions, so their tests need nothing but inputs and outputs. These cover every rule and every edge case.

```typescript
// src/pricing.ts
export interface LineItem {
  sku: string;
  unitPriceCents: number;
  quantity: number;
}

export interface Coupon {
  code: string;
  percentOff: number; // 1..100
  minimumSubtotalCents: number;
}

export function subtotalCents(items: readonly LineItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
}

export function totalCents(items: readonly LineItem[], coupon?: Coupon): number {
  const subtotal = subtotalCents(items);
  if (!coupon || subtotal < coupon.minimumSubtotalCents) return subtotal;
  return subtotal - Math.round((subtotal * coupon.percentOff) / 100);
}
```

```typescript
// test/unit/pricing.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { totalCents, type Coupon, type LineItem } from "../../src/pricing.js";

const beans: LineItem = { sku: "ESP-500", unitPriceCents: 1_800, quantity: 1 };
const welcome: Coupon = { code: "WELCOME10", percentOff: 10, minimumSubtotalCents: 1_500 };

test("applies the coupon percentage to the subtotal", () => {
  assert.equal(totalCents([beans], welcome), 1_620);
});

test("ignores the coupon below its minimum subtotal", () => {
  assert.equal(totalCents([{ ...beans, unitPriceCents: 1_400 }], welcome), 1_400);
});

test("rounds the discount to the nearest cent", () => {
  assert.equal(totalCents([{ ...beans, unitPriceCents: 1_999 }], welcome), 1_799);
});
```

In the middle, the integration test asks a question the unit tests cannot answer: does the repository's SQL actually work against PostgreSQL? It starts a disposable database in a container with Testcontainers, so it does not depend on a shared environment.

```typescript
// test/integration/coupon-repository.test.ts
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { PgCouponRepository } from "../../src/coupon-repository.js";

let container: StartedPostgreSqlContainer;
let pool: pg.Pool;

before(async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine").start();
  pool = new pg.Pool({ connectionString: container.getConnectionUri() });
  await pool.query(`
    CREATE TABLE coupons (
      code text PRIMARY KEY,
      percent_off integer NOT NULL CHECK (percent_off BETWEEN 1 AND 100),
      minimum_subtotal_cents integer NOT NULL,
      expires_at timestamptz NOT NULL
    )`);
});

after(async () => {
  await pool.end();
  await container.stop();
});

test("finds an active coupon case-insensitively and skips expired ones", async () => {
  await pool.query(
    `INSERT INTO coupons VALUES
       ('WELCOME10', 10, 1500, '2099-01-01T00:00:00Z'),
       ('SPRING25', 25, 5000, '2020-01-01T00:00:00Z')`,
  );
  const repository = new PgCouponRepository(pool);
  const now = new Date("2026-06-01T12:00:00Z");

  assert.deepEqual(await repository.findActive("welcome10", now), {
    code: "WELCOME10",
    percentOff: 10,
    minimumSubtotalCents: 1_500,
  });
  assert.equal(await repository.findActive("SPRING25", now), undefined);
});
```

At the tip, one end-to-end test with Playwright proves that the pieces are connected: the coupon field reaches the API, the API reaches the database, and the total shown to the customer reflects the discount. It does not retest rounding or minimums; the unit tests own those.

```typescript
// e2e/checkout-with-coupon.spec.ts
import { expect, test } from "@playwright/test";

test("a customer can apply a coupon and place an order", async ({ page }) => {
  await page.goto("/products/espresso-beans-500g");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "Cart" }).click();

  await page.getByLabel("Coupon code").fill("WELCOME10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("order-total")).toHaveText("$16.20");

  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Thank you for your order" })).toBeVisible();
});
```

For this one feature the counts might be fifteen unit tests, three integration tests, and the single end-to-end test above. In the pipeline, the unit layer runs on every commit in seconds, the integration layer runs next in a few minutes, and the end-to-end layer runs against a deployed test environment before release, followed by a [Smoke Test](../smoke-test/) in production.

## When to use

- Any codebase with an automated suite that runs in continuous integration (CI) and is expected to grow.
- When builds are slow or flaky and most tests drive the UI: use the pyramid as the target shape for a gradual rebalancing.
- When planning the test strategy for a new service, to agree on what each layer is responsible for.
- When reviewing a pull request that adds a browser test, to ask whether the check belongs lower down.
- In teams practicing [Test-Driven Development](../test-driven-development/), which naturally produces a wide base.

## When to not use

- As a quota. "70% unit, 20% integration, 10% end-to-end" is a rule of thumb, and enforcing it numerically produces meaningless tests to hit the ratio.
- For thin services that mostly move data between a database and an HTTP API with little logic. Their risk lives in integration, and a suite weighted toward integration tests (sometimes drawn as a honeycomb or a trophy) fits better.
- When "unit" is read as "one class, everything else mocked". Heavily mocked unit tests can pass while the real system is broken; the pyramid assumes your unit tests test behavior.
- For exploratory, usability, and performance testing, which the pyramid says nothing about.
- On legacy systems with no seams, where the first safety net has to be broad tests; start with a few high-level [Characterization Test](../characterization-test/) runs and push down as you refactor.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fast feedback: most failures surface in seconds | Wiring bugs can slip through if the middle layer is thin |
| Failures point at the cause | Heavy use of test doubles can couple tests to implementation |
| Fewer flaky tests, because most tests have no I/O | Requires code designed for testability (seams, injected dependencies) |
| Cheaper to run and to maintain | The metaphor invites arguing about layer names instead of risks |
| Encourages modular, decoupled design | Less direct evidence that user journeys work end to end |

The central tension is between fidelity and feedback. Tests that resemble production give you more confidence per test and less information per failure, at a higher price. Tests that isolate a unit give you speed and precision, but each one proves less about the whole. The pyramid's answer is to buy most of your confidence cheaply at the bottom, then spend a small budget at the top on what only the top can prove. Kent Beck and others have pointed out that the right shape depends on the system; the durable part of the idea is "push each test as low as it can go", whatever silhouette that produces.

## Implementation notes

- **Define layers by what they touch, not by tool.** Google's small, medium, and large test sizes (one process, one machine, anything) are a useful, unambiguous alternative to arguing what "unit" means.
- **Make the middle layer [hermetic](../hermetic-test/).** Containers for databases and brokers, fakes for third parties, no shared environments. This keeps integration tests from becoming flaky end-to-end tests in disguise.
- **Use contract tests between services.** [Consumer-Driven Contracts](../consumer-driven-contracts/) replace many cross-service end-to-end tests with fast checks on each side.
- **Push bugs down.** When an end-to-end test or a production incident reveals a bug, write the lowest-level test that would have caught it before fixing it.
- **Quarantine and fix flaky tests promptly.** A [Flaky Test](../flaky-test/) at the top erodes trust in the whole suite.
- **Watch the timings.** Track suite duration per layer in CI; a creeping unit layer usually means I/O has sneaked in.

## Known uses

- Mike Cohn introduced the pyramid (user interface, service, unit) in *Succeeding with Agile* and on his blog.
- *Software Engineering at Google* gives, as a very rough guideline, a mix of about 80% narrow-scoped unit tests, 15% medium-scoped integration tests, and 5% end-to-end tests, and the Google Testing Blog has argued against over-reliance on end-to-end tests.
- Martin Fowler's site hosts Ham Vocke's "The Practical Test Pyramid", a widely used guide with worked examples.
- Alternative shapes in active use include Kent C. Dodds's "testing trophy" for front-end code and the "honeycomb" described by Spotify engineers for microservices.

## Related patterns

- [Ice Cream Cone](../ice-cream-cone/): the inverted pyramid the pattern corrects.
- [Hermetic Test](../hermetic-test/): keeps tests at every layer deterministic, especially integration tests.
- [Test Double](../test-double/): makes the fast base layer possible by replacing slow collaborators.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): a middle-layer technique that replaces many cross-service end-to-end tests.
- [Smoke Test](../smoke-test/): a few broad checks after deployment, sitting above the pyramid's tip.
- [Flaky Test](../flaky-test/): the anti-pattern that thrives in a top-heavy suite.
- [Deployment Pipeline](../deployment-pipeline/): runs the layers in order of cost.
- [Test-Driven Development](../test-driven-development/): a practice that builds a wide base as a side effect.

## References and further reading

- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009. <https://www.informit.com/store/succeeding-with-agile-software-development-using-scrum-9780321579362>
- Mike Cohn, "The Forgotten Layer of the Test Automation Pyramid", Mountain Goat Software. <https://www.mountaingoatsoftware.com/agile/the-forgotten-layer-of-the-test-automation-pyramid>
- Ham Vocke, "The Practical Test Pyramid", martinfowler.com, 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler, "TestPyramid", martinfowler.com, 2012. <https://martinfowler.com/bliki/TestPyramid.html>
- Mike Wacker, "Just Say No to More End-to-End Tests", Google Testing Blog, 2015. <https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html>
- Simon Stewart, "Test Sizes", Google Testing Blog, 2010. <https://testing.googleblog.com/2010/12/test-sizes.html>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, chapter 11, "Testing Overview". <https://abseil.io/resources/swe-book/html/ch11.html>
- Kent Beck, "On the Diverse And Fantastical Shapes of Testing", martinfowler.com, 2021. <https://martinfowler.com/articles/2021-test-shapes.html>
- Kent C. Dodds, "The Testing Trophy and Testing Classifications". <https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications>
