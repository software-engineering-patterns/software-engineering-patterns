---
title: Fake Object
slug: fake-object
category: testing
kind: pattern
summary: Replace a heavy dependency in tests with a small, working implementation of the same interface, such as an in-memory repository, that behaves consistently without the cost or side effects of the real thing.
aliases:
  - Fake
  - In-memory fake
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - test-isolation
related:
  - test-double
  - test-stub
  - mock-object
  - test-spy
  - dummy-object
  - repository
  - hermetic-test
  - service-virtualization
---

# Fake Object

## Summary

A fake object is a real, working implementation of a dependency's interface that takes a shortcut the production version cannot take: it keeps data in a map instead of a database, sends "email" into an array, or reads time from a variable instead of the system clock. The code under test talks to it exactly as it would talk to the real thing, and the fake answers consistently, so a value written in one call comes back in the next. You get fast, deterministic tests that still exercise realistic sequences of behavior.

## Also known as

Fake, in-memory fake. Gerard Meszaros catalogs it as one of the five kinds of [test double](https://en.wikipedia.org/wiki/Test_double), alongside the [Dummy Object](../dummy-object/), [Test Stub](../test-stub/), [Test Spy](../test-spy/), and [Mock Object](../mock-object/). Specific fakes are often named after what they replace: fake database, in-memory database, fake web service, fake clock.

## Intent

Let tests exercise the system under test (SUT) against a dependency that behaves like the real one, without the slowness, cost, nondeterminism, or side effects of the real implementation.

## Problem

Consider an order service. Placing an order reserves stock, saves the order, and later lets a customer cancel it, which releases the reservation. Every one of those steps goes through an `OrderRepository` backed by PostgreSQL and an `InventoryGateway` that calls a warehouse API.

You can test this against the real database, but each test then needs a running server, schema migrations, and cleanup, and the suite takes minutes. You can replace the repository with a stub that returns canned values, but the cancellation test has a problem: it needs to find the order that the "place order" step just saved, with the status that step set. A stub configured with `findById.mockResolvedValue(someOrder)` returns whatever you told it to, regardless of what the SUT wrote. The test now encodes the test author's guess about the SUT's writes rather than the SUT's actual writes, and a bug where the service forgets to save the status change sails through.

Mocking frameworks make this worse as the scenario grows. A test of "place, then partially ship, then cancel the remainder" ends up with a dozen `when(...).thenReturn(...)` lines that mirror the implementation step by step. Refactor the service to call `save` once instead of twice and the test fails even though the behavior is identical. That is the [Fragile Test](../fragile-test/) smell, and it comes from asking a scripted double to play a stateful role.

## Context and forces

- **Real dependencies are slow or unavailable.** Databases, message brokers, payment gateways, and third-party APIs add seconds per test, need credentials, or cost money per call.
- **Real dependencies are nondeterministic.** Clocks advance, IDs are random, networks drop packets.
- **The SUT holds a conversation with the dependency.** It writes, reads back, updates, and queries. Values it passes in earlier must come back later.
- **Scripted doubles couple tests to call sequences.** Every stubbed return value is a statement about how the SUT is implemented.
- **A fake is code, and code can be wrong.** If the fake behaves differently from the real thing, tests pass and production fails.
- **Somebody has to maintain it.** A fake grows with the interface it implements.

## Solution

Write a lightweight implementation of the dependency's interface that provides the same observable behavior for the operations your code uses, while dropping the qualities tests do not need: durability, scalability, security, network transport. Install it in the SUT through the same seam the real implementation uses, usually constructor [Dependency Injection](../dependency-injection/).

Unlike a stub or mock, a fake is not configured per test with expected calls or return values. Tests put it into a starting state (often through a test-only "back door" method such as `seed`), run the SUT, and then inspect either the SUT's results or the fake's resulting state.

The participants are:

- **System under test**: the code being tested, for example `OrderService`.
- **Depended-on component (DOC)**: the interface the SUT needs, for example `OrderRepository`.
- **Real implementation**: the production class, for example `PostgresOrderRepository`.
- **Fake object**: the lightweight implementation of the same interface, for example `InMemoryOrderRepository`.
- **Contract tests**: one shared test suite run against both the real implementation and the fake, which keeps the fake honest.

## Structure

```mermaid
classDiagram
    class OrderService {
        +placeOrder(cmd)
        +cancelOrder(id)
    }
    class OrderRepository {
        <<interface>>
        +save(order)
        +findById(id)
    }
    class PostgresOrderRepository {
        +save(order)
        +findById(id)
    }
    class InMemoryOrderRepository {
        -orders: Map
        +save(order)
        +findById(id)
        +seed(orders)
    }
    OrderService --> OrderRepository
    OrderRepository <|.. PostgresOrderRepository
    OrderRepository <|.. InMemoryOrderRepository
```

`OrderService` depends only on the `OrderRepository` interface. Production wiring passes `PostgresOrderRepository`; tests pass `InMemoryOrderRepository`. The fake's `seed` method is not part of the interface, so production code cannot call it; it exists only to let tests arrange state quickly. A shared contract suite exercises both implementations so that their observable behavior stays the same.

## Example

The domain types and the interface the service depends on:

```typescript
export type OrderStatus = "placed" | "canceled";

export interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly lines: ReadonlyArray<{ sku: string; quantity: number }>;
  readonly status: OrderStatus;
  readonly placedAt: Date;
}

export interface OrderRepository {
  save(order: Order): Promise<void>;
  findById(id: string): Promise<Order | undefined>;
  findOpenByCustomer(customerId: string): Promise<Order[]>;
}

export interface Clock {
  now(): Date;
}
```

The fake repository. It copies objects on the way in and out so that tests cannot pass by accident through shared references, a classic way for fakes to be more forgiving than a database.

```typescript
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();

  async save(order: Order): Promise<void> {
    this.orders.set(order.id, structuredClone(order));
  }

  async findById(id: string): Promise<Order | undefined> {
    const found = this.orders.get(id);
    return found ? structuredClone(found) : undefined;
  }

  async findOpenByCustomer(customerId: string): Promise<Order[]> {
    return [...this.orders.values()]
      .filter((o) => o.customerId === customerId && o.status === "placed")
      .sort((a, b) => a.placedAt.getTime() - b.placedAt.getTime())
      .map((o) => structuredClone(o));
  }

  // Test-only back door: arrange state without going through the SUT.
  seed(...orders: Order[]): void {
    for (const order of orders) this.orders.set(order.id, structuredClone(order));
  }
}

export class FakeClock implements Clock {
  constructor(private current: Date) {}
  now(): Date {
    return new Date(this.current);
  }
  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
```

The service under test enforces a business rule: an order can be canceled only within 30 minutes of being placed.

```typescript
export class CancellationWindowClosedError extends Error {
  constructor(orderId: string) {
    super(`Order ${orderId} can no longer be canceled`);
    this.name = "CancellationWindowClosedError";
  }
}

const CANCELLATION_WINDOW_MS = 30 * 60 * 1000;

export class OrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly clock: Clock,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  async placeOrder(customerId: string, lines: Order["lines"]): Promise<Order> {
    const order: Order = { id: this.newId(), customerId, lines, status: "placed", placedAt: this.clock.now() };
    await this.orders.save(order);
    return order;
  }

  async cancelOrder(orderId: string): Promise<void> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Unknown order ${orderId}`);
    if (this.clock.now().getTime() - order.placedAt.getTime() > CANCELLATION_WINDOW_MS) {
      throw new CancellationWindowClosedError(orderId);
    }
    await this.orders.save({ ...order, status: "canceled" });
  }
}
```

The tests use Node's built-in test runner. Note that nothing here scripts `findById`: the service writes an order, and the fake returns exactly what was written.

```typescript
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

let repo: InMemoryOrderRepository;
let clock: FakeClock;
let service: OrderService;

beforeEach(() => {
  repo = new InMemoryOrderRepository();
  clock = new FakeClock(new Date("2026-03-02T10:00:00Z"));
  service = new OrderService(repo, clock);
});

test("a customer can cancel an order within the window", async () => {
  const order = await service.placeOrder("cus_42", [{ sku: "MUG-01", quantity: 2 }]);
  clock.advance(10 * 60 * 1000);

  await service.cancelOrder(order.id);

  assert.equal((await repo.findById(order.id))?.status, "canceled");
  assert.deepEqual(await repo.findOpenByCustomer("cus_42"), []);
});

test("cancellation is refused after 30 minutes", async () => {
  const order = await service.placeOrder("cus_42", [{ sku: "MUG-01", quantity: 1 }]);
  clock.advance(31 * 60 * 1000);

  await assert.rejects(service.cancelOrder(order.id), CancellationWindowClosedError);
  assert.equal((await repo.findById(order.id))?.status, "placed");
});
```

Finally, the contract suite that keeps the fake honest. The same function runs against the fake in every build and against the PostgreSQL repository in a slower integration stage.

```typescript
export function orderRepositoryContract(name: string, makeRepo: () => Promise<OrderRepository>): void {
  test(`${name}: findOpenByCustomer excludes canceled orders and sorts by placement`, async () => {
    const repo = await makeRepo();
    const base = { customerId: "cus_7", lines: [{ sku: "TEA-02", quantity: 1 }] };
    await repo.save({ ...base, id: "o2", status: "placed", placedAt: new Date("2026-01-02T00:00:00Z") });
    await repo.save({ ...base, id: "o1", status: "placed", placedAt: new Date("2026-01-01T00:00:00Z") });
    await repo.save({ ...base, id: "o3", status: "canceled", placedAt: new Date("2026-01-03T00:00:00Z") });

    const open = await repo.findOpenByCustomer("cus_7");
    assert.deepEqual(open.map((o) => o.id), ["o1", "o2"]);
  });
}

orderRepositoryContract("InMemoryOrderRepository", async () => new InMemoryOrderRepository());
// In the integration suite:
// orderRepositoryContract("PostgresOrderRepository", () => makePostgresRepoWithCleanSchema());
```

## When to use

- The dependency is slow, costly, flaky, or unavailable in the test environment: a database, a payment gateway, a cloud storage bucket, an email provider.
- The SUT has a multi-step conversation with the dependency, where values written earlier must be read back later.
- You find yourself writing long chains of stubbed return values that mirror the implementation.
- Many tests across the codebase use the same dependency, so one well-built fake pays for itself many times over.
- You need deterministic control of time, randomness, or ID generation (fake clocks and fake ID generators are among the most valuable fakes there are).
- You want to run the application locally or in demos without external services.

## When to not use

- The test only needs a canned answer to one query. A [Test Stub](../test-stub/) is cheaper and states its intent more plainly.
- The test's purpose is to check that a specific call was made, such as "an audit event was published". Use a [Test Spy](../test-spy/) or [Mock Object](../mock-object/).
- The dependency is never actually used by the path under test. Pass a [Dummy Object](../dummy-object/).
- The behavior you need to verify lives in the real dependency itself: SQL query semantics, transaction isolation, unique constraints, full-text ranking. Test against the real thing, for example in a container.
- Writing a faithful fake is harder than running the real thing. A lightweight real database in a container is often simpler than reimplementing a query language.
- The interface is enormous and the code uses a tiny slice of it. Narrow the interface first (an adapter you own), then fake that.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fast and deterministic: tests run in milliseconds with no network | The fake can drift from the real behavior, producing false confidence |
| Supports realistic, stateful scenarios without per-test scripting | Costs real engineering effort to build and maintain |
| Tests assert on outcomes, so they survive refactoring of call sequences | Hides behavior the fake does not model (constraints, isolation, latency) |
| One fake serves hundreds of tests and local development | A bug in the fake can mask a bug in the SUT |
| Encourages a clean interface around the dependency | Tempting to add test-only features that leak into the interface |

The central tension is fidelity versus cost. A fake earns its keep by being cheaper than the real dependency, and it stays trustworthy only while it behaves like the real dependency. Resolve it by faking a narrow interface you own rather than a vendor's sprawling one, by running a shared contract test suite against both the fake and the real implementation, and by keeping a small set of integration tests that use the real thing for the behavior the fake deliberately skips.

## Implementation notes

- **Own the interface you fake.** Fake your `OrderRepository`, not the database driver. Faking a driver or ORM pulls you into reimplementing SQL.
- **Copy on the way in and out.** In-memory fakes that hand back the same object reference let a test pass when the SUT mutates an entity and forgets to save it. Real storage would have lost that change.
- **Model the failures that matter.** If the real repository throws on a duplicate key, the fake should too. Consider a switch to make the fake fail on demand so that error paths are testable.
- **Keep back doors out of the interface.** Methods like `seed` and `clear` belong on the fake class only.
- **Ship fakes alongside the real implementation.** When the team that owns a client library also publishes its fake, the fake is far more likely to stay correct. The Google testing book argues for exactly this.
- **Variations.** Meszaros names fake databases, in-memory databases, fake web services, and fake service layers. Recording proxies that capture real responses for replay (Martin Fowler's "self-initializing fake") sit between a fake and [Service Virtualization](../service-virtualization/).
- **Do not confuse "fake" with "any double".** Some libraries call every double a fake. In this catalog, a fake has working behavior; a stub has canned answers.

## Known uses

- Spring Boot projects often run repository tests against an embedded H2 database instead of the production database, a fake at the database level; modern guidance increasingly favors containers for database-specific behavior.
- The Go standard library's `net/http/httptest` package provides an in-process HTTP server that tests use as a fake web service.
- LocalStack emulates many Amazon Web Services APIs locally for development and testing.
- Microsoft's Entity Framework Core documents an in-memory provider for testing and explicitly warns about its differences from a relational database.
- Time-travel fakes such as Sinon's fake timers and the fake timers in Jest and Vitest replace the system clock.

## Related patterns

- [Test Double](../test-double/): the umbrella term; a fake is the kind of double with working behavior.
- [Test Stub](../test-stub/): returns canned indirect inputs configured per test; a fake computes answers from its own state.
- [Mock Object](../mock-object/): verifies expected calls; a fake does not verify anything.
- [Test Spy](../test-spy/): records calls for later assertions; a fake can record state too, but its purpose is to behave, not to observe.
- [Dummy Object](../dummy-object/): fills a parameter that is never used; a fake is used heavily.
- [Repository](../repository/): the most common interface to fake; an in-memory repository is the canonical example.
- [Hermetic Test](../hermetic-test/): fakes are a main tool for removing external dependencies from a test.
- [Service Virtualization](../service-virtualization/): a heavier, out-of-process cousin that simulates whole network services.

## References and further reading

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. The source of the pattern name and the test double taxonomy. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, "Fake Object", xunitpatterns.com. <http://xunitpatterns.com/Fake%20Object.html>
- Martin Fowler, "Mocks Aren't Stubs", martinfowler.com, 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, "TestDouble", martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler, "InMemoryTestDatabase", martinfowler.com. <https://martinfowler.com/bliki/InMemoryTestDatabase.html>
- Martin Fowler, "SelfInitializingFake", martinfowler.com. <https://martinfowler.com/bliki/SelfInitializingFake.html>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, chapter 13, "Test Doubles". <https://abseil.io/resources/swe-book/html/ch13.html>
- Google Testing Blog, "Testing on the Toilet: Know Your Test Doubles", 2013. <https://testing.googleblog.com/2013/07/testing-on-toilet-know-your-test-doubles.html>
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
