---
title: Shared Fixture
slug: shared-fixture
category: testing
kind: pattern
summary: Build an expensive test fixture once and reuse it across many tests, accepting the risk that tests can affect each other in exchange for a faster suite.
aliases:
  - Shared Context
  - Reused Fixture
tags:
  - test-fixtures
  - xunit-patterns
  - test-performance
  - integration-testing
related:
  - fresh-fixture
  - four-phase-test
  - object-mother
  - immutable-object
  - lazy-initialization
  - hermetic-test
  - flaky-test
  - fake-object
---

# Shared Fixture

## Summary

A shared fixture is set up once and then used by several tests, sometimes by a whole suite, instead of being rebuilt for each test. It exists for one reason: some fixtures are too slow to build per test. The price is coupling, because any test that changes the fixture can change the outcome of every test that runs after it. Use it deliberately, keep the shared part immutable whenever you can, and layer fresh, per-test data on top.

## Also known as

Shared Context, Reused Fixture. Gerard Meszaros, who describes the pattern in *xUnit Test Patterns*, also lists less flattering names that hint at its risks: Leftover Fixture and Stale Fixture.

## Intent

Make a test suite run faster by amortizing the cost of an expensive [test fixture](https://en.wikipedia.org/wiki/Test_fixture) across many tests, while containing the interactions between those tests.

## Problem

A pricing team tests a quote engine that applies discounts, tax rules, and currency conversion to carts. Realistic tests need the real product catalog: 40,000 SKUs with categories, tax classes, and bundle definitions, loaded from a snapshot file and indexed for lookup. Loading and indexing takes four seconds. The suite has 600 tests.

With a [Fresh Fixture](../fresh-fixture/), the suite would spend 40 minutes doing nothing but reloading the same catalog. Developers would stop running it locally, and CI would become the only place anyone finds out about regressions.

The obvious fix, loading the catalog once in a top-level hook, works beautifully until the day someone writes a test that marks a product as discontinued to check that it cannot be quoted. That test passes. So does the next run of the suite, but now three other tests that quote that product fail, though only when they run after the discontinuation test, and only on CI where the order differs. The team has traded slow tests for erratic ones.

The challenge is to keep the speed and lose the erratic behavior.

## Context and forces

- **Some setup is genuinely expensive.** Loading large reference data, starting a database or browser, booting an application, compiling or training a model.
- **Slow suites are not run.** Feedback that takes minutes changes developer behavior for the worse.
- **Shared mutable state couples tests.** One test's writes become another test's preconditions.
- **Test order is not guaranteed.** Runners may shuffle, filter, or parallelize tests.
- **Shared fixtures obscure tests.** When the data a test depends on was built elsewhere, the reader cannot see why the expected values are what they are.
- **General fixtures grow.** A fixture designed to serve many tests accumulates data for all of them and becomes fragile to change.

## Solution

Create the fixture once, at a broader scope than a single test (per file, per suite, per worker process, or even before the test run), and give tests access to it. Then manage the risk with discipline:

1. **Share only what is expensive.** The catalog, the database server, the browser process. Keep cheap, test-specific data fresh.
2. **Make the shared part immutable**, or treat it as read-only by convention and enforce that convention. Meszaros calls this an Immutable Shared Fixture, and it removes most of the danger.
3. **Isolate writes.** When tests must write, write to data that only they own: unique IDs, a per-test transaction, a per-test copy.
4. **Make access intention-revealing.** Use finder helpers like `catalog.aStandardRatedProduct()` rather than hard-coded SKUs, so the test says what kind of data it needs.

Meszaros describes several ways to set the fixture up:

- **Prebuilt fixture**: created before the test run, for example a seeded database image.
- **Lazy setup**: the first test that needs the fixture creates it, and later tests reuse it.
- **Suite fixture setup**: a framework hook such as `beforeAll`, `@BeforeAll`, or `setUpClass` builds it once per group.
- **Setup decorator**: a wrapper around a suite that sets up before and tears down after.
- **Chained tests**: each test uses the state left by the previous one. This is the riskiest variant and rarely a good idea.

The participants are the shared fixture itself, the hook or lazy accessor that creates it, the tests that read it, and, in the safer designs, a fresh per-test layer for anything mutable.

## Structure

```mermaid
flowchart TB
    subgraph Suite["Test file or suite"]
        BA["beforeAll: load catalog once"] --> SF[("Shared fixture: frozen catalog")]
        subgraph T1["Test 1"]
            F1["fresh cart and promo"] --> E1["quote(cart)"]
        end
        subgraph T2["Test 2"]
            F2["fresh cart"] --> E2["quote(cart)"]
        end
        SF -.read only.-> E1
        SF -.read only.-> E2
    end
```

The expensive catalog is built once in a suite-level hook and frozen. Each test builds its own small, cheap objects (a cart, a promotion) and passes them to the engine, which reads the shared catalog but cannot change it. A test that needs a modified catalog derives a private copy rather than editing the shared one.

## Example

The engine under test and a catalog that is expensive to load:

```typescript
import { readFile } from "node:fs/promises";

export interface Product {
  readonly sku: string;
  readonly priceCents: number;
  readonly taxClass: "standard" | "reduced" | "zero";
  readonly discontinued: boolean;
}

export class Catalog {
  private constructor(private readonly bySku: ReadonlyMap<string, Product>) {}

  static async load(path: string): Promise<Catalog> {
    const raw = JSON.parse(await readFile(path, "utf8")) as Product[];
    const index = new Map(raw.map((p) => [p.sku, Object.freeze({ ...p })]));
    return new Catalog(index);
  }

  get(sku: string): Product {
    const product = this.bySku.get(sku);
    if (!product) throw new Error(`Unknown SKU ${sku}`);
    return product;
  }

  find(predicate: (p: Product) => boolean): Product {
    for (const product of this.bySku.values()) if (predicate(product)) return product;
    throw new Error("No product matches the requested criteria");
  }

  // Returns a new catalog; the original is untouched.
  with(product: Product): Catalog {
    return new Catalog(new Map([...this.bySku, [product.sku, Object.freeze({ ...product })]]));
  }
}

const TAX_RATES = { standard: 0.2, reduced: 0.05, zero: 0 } as const;

export class QuoteEngine {
  constructor(private readonly catalog: Catalog) {}

  quote(lines: ReadonlyArray<{ sku: string; quantity: number }>, percentOff = 0): { netCents: number; taxCents: number } {
    let netCents = 0;
    let taxCents = 0;
    for (const { sku, quantity } of lines) {
      const product = this.catalog.get(sku);
      if (product.discontinued) throw new Error(`${sku} is discontinued`);
      const lineNet = Math.round(product.priceCents * quantity * (1 - percentOff / 100));
      netCents += lineNet;
      taxCents += Math.round(lineNet * TAX_RATES[product.taxClass]);
    }
    return { netCents, taxCents };
  }
}
```

The tests share one catalog, loaded lazily and only once per worker process. Each test builds its own engine and cart, and uses finder helpers so that it does not depend on specific SKUs that might change in the next snapshot.

```typescript
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";

let catalogPromise: Promise<Catalog> | undefined;
function sharedCatalog(): Promise<Catalog> {
  // Lazy setup: the first caller pays the four seconds; everyone else reuses the result.
  catalogPromise ??= Catalog.load(new URL("./fixtures/catalog-snapshot.json", import.meta.url).pathname);
  return catalogPromise;
}

describe("QuoteEngine", () => {
  let catalog: Catalog;

  before(async () => {
    catalog = await sharedCatalog();
  });

  const anActive = (taxClass: Product["taxClass"]) => (p: Product) => !p.discontinued && p.taxClass === taxClass;

  test("standard-rated items carry 20 percent tax", () => {
    const product = catalog.find(anActive("standard"));
    const { netCents, taxCents } = new QuoteEngine(catalog).quote([{ sku: product.sku, quantity: 2 }]);

    assert.equal(netCents, product.priceCents * 2);
    assert.equal(taxCents, Math.round(netCents * 0.2));
  });

  test("a percentage discount reduces net before tax", () => {
    const product = catalog.find(anActive("reduced"));
    const { netCents, taxCents } = new QuoteEngine(catalog).quote([{ sku: product.sku, quantity: 1 }], 10);

    assert.equal(netCents, Math.round(product.priceCents * 0.9));
    assert.equal(taxCents, Math.round(netCents * 0.05));
  });

  test("discontinued products cannot be quoted", () => {
    // Derive a private catalog instead of mutating the shared one.
    const product = catalog.find(anActive("standard"));
    const privateCatalog = catalog.with({ ...product, discontinued: true });

    assert.throws(() => new QuoteEngine(privateCatalog).quote([{ sku: product.sku, quantity: 1 }]), /discontinued/);
    assert.equal(catalog.get(product.sku).discontinued, false); // the shared fixture is unchanged
  });
});
```

Three choices make this shared fixture safe. The products are frozen with `Object.freeze`, so an accidental `product.discontinued = true` throws a `TypeError` in strict-mode code instead of silently corrupting later tests. The catalog exposes no mutating methods; `with` returns a copy, an application of the [Immutable Object](../immutable-object/) pattern. And the tests find data by meaning ("an active, standard-rated product") rather than by hard-coded SKU, so they explain themselves and survive catalog updates.

The same structure works for infrastructure. A suite can start one database container in a global setup step and share it across all test files, while each test inserts rows under its own generated tenant or customer ID, or runs inside a transaction that is rolled back. The server is shared; the data is fresh.

## When to use

- The fixture is expensive to create and is read far more than it is written: reference data, configuration, large lookup tables, compiled artifacts.
- The expensive part is infrastructure (a database server, a message broker, a browser) and you can isolate each test's data within it.
- Measured setup time dominates the suite, and the slowness is changing how often developers run tests.
- Acceptance or end-to-end suites where booting the system under test once per test is impractical.
- The fixture can be made immutable, or tests can be given private copies cheaply.

## When to not use

- The fixture is cheap. Building a handful of in-memory objects per test costs microseconds; sharing them buys nothing and risks a lot. Use a [Fresh Fixture](../fresh-fixture/).
- Tests need to mutate the fixture and you cannot give them private copies or isolated keys.
- The motive is to avoid writing setup code, not to save time. Use helpers like an [Object Mother](../object-mother/) instead; shared setup code is fine, shared state is the risk.
- Tests run in parallel and the fixture is mutable. Concurrent writers turn occasional failures into constant ones.
- You are considering chained tests, where each depends on the previous test's leftovers. Write one longer scenario test instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Much faster suites when setup is expensive | Tests can interact through shared state, causing erratic failures |
| Realistic, rich data that would be tedious to build per test | Tests become harder to read because their preconditions live elsewhere |
| One place to maintain heavy setup | General-purpose fixtures grow and become fragile to change |
| Works well with infrastructure such as containers and browsers | Order dependence hides bugs and makes single-test runs unreliable |
| Immutable variants are almost as safe as fresh fixtures | Teardown of shared resources is easy to forget or get wrong |

The central tension is speed versus independence. Every test that shares a fixture gives up some of its isolation in exchange for time. The resolution is to share as little as possible, as immutably as possible: share the expensive, stable foundation (a server, a frozen catalog), and keep everything a test changes fresh and private. Treat any mutable shared state as a defect waiting to happen, and run the suite in random order on CI so that hidden dependencies surface early rather than in a bad week.

## Implementation notes

- **Freeze it.** In TypeScript, `readonly` types catch mutations at compile time and `Object.freeze` catches them at run time. Use both for shared fixtures.
- **Randomize order.** Many runners can shuffle tests. Doing so regularly exposes order dependence that a shared fixture introduces.
- **Name the scope honestly.** `beforeAll` in a file shares across that file; global setup shares across the run; a prebuilt database shares across runs. The wider the scope, the stronger the immutability discipline must be.
- **Use finder methods.** Meszaros recommends finder methods with intention-revealing names to reduce the obscurity of tests whose data was built elsewhere.
- **Run single tests regularly.** A test that fails alone but passes in the suite (a lonely test) is relying on setup it does not perform.
- **Isolate writes by key.** When many tests write to a shared database, give each test unique identifiers so that queries scoped to those identifiers see only its rows.
- **Clean up the shared resource once.** Pair every `beforeAll` with an `afterAll`, and make the teardown tolerate a partially failed setup.

## Known uses

- JUnit 5's `@BeforeAll` and `@AfterAll` set up and tear down fixtures once per test class.
- pytest fixtures with `scope="module"` or `scope="session"` are shared across a module or the entire run.
- Jest's `globalSetup` and `globalTeardown` options run once per test run, commonly to start shared databases or servers.
- Ruby on Rails fixtures load YAML data into the test database and rely on per-test transactions to keep writes from leaking.
- Testcontainers documentation describes sharing a container across test classes to avoid repeated startup cost.

## Related patterns

- [Fresh Fixture](../fresh-fixture/): the opposite strategy; prefer it unless setup cost forces sharing.
- [Four-Phase Test](../four-phase-test/): a shared fixture moves part of the setup phase out of the individual test.
- [Object Mother](../object-mother/): shares setup code without sharing state, often a better answer to repetition.
- [Immutable Object](../immutable-object/): the technique that makes a shared fixture safe.
- [Lazy Initialization](../lazy-initialization/): the mechanism behind lazy setup of a shared fixture.
- [Hermetic Test](../hermetic-test/): shared external resources threaten hermeticity unless data is isolated.
- [Flaky Test](../flaky-test/): mutable shared fixtures are a leading cause of flakiness.
- [Fake Object](../fake-object/): a fast fake can make a fresh fixture cheap enough that sharing becomes unnecessary.

## References and further reading

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, "Shared Fixture", xunitpatterns.com. <http://xunitpatterns.com/Shared%20Fixture.html>
- Gerard Meszaros, "Erratic Test", xunitpatterns.com. <http://xunitpatterns.com/Erratic%20Test.html>
- Martin Fowler, "Eradicating Non-Determinism in Tests", martinfowler.com, 2011. <https://martinfowler.com/articles/nonDeterminism.html>
- pytest documentation, "How to use fixtures". <https://docs.pytest.org/en/stable/how-to/fixtures.html>
- Jest documentation, "Setup and Teardown". <https://jestjs.io/docs/setup-teardown>
- JUnit 5 User Guide. <https://junit.org/junit5/docs/current/user-guide/>
- Testcontainers. <https://testcontainers.com/>
- Wikipedia, "Test fixture". <https://en.wikipedia.org/wiki/Test_fixture>
