---
title: Service Stub
slug: service-stub
category: enterprise-application
kind: pattern
summary: Replace a troublesome external service with a simple in-process stand-in behind the same interface, so development and tests run fast, cheap, and predictable.
aliases:
  - Mock Service
  - Fake Service
tags:
  - testing
  - integration
  - external-services
  - test-doubles
related:
  - gateway
  - separated-interface
  - plugin
  - test-double
  - fake-object
  - mock-object
  - service-virtualization
  - consumer-driven-contracts
---

# Service Stub

## Summary

A Service Stub is a small, local implementation of an external service that your application can use instead of the real thing during development and testing. The application talks to the service through a [Gateway](../gateway/) defined as an interface, and a configuration switch decides whether that interface is backed by the real remote client or by the stub. The stub answers quickly, deterministically, and for free, so you stop waiting on (and paying for) a system you do not control.

## Also known as

Mock Service, Fake Service. In the vocabulary of Gerard Meszaros's *xUnit Test Patterns*, a Service Stub is usually either a [test stub](https://en.wikipedia.org/wiki/Test_stub) (canned answers) or a Fake Object (a working but simplified implementation), depending on how much logic it carries.

## Intent

Remove the dependency on a slow, unreliable, costly, or not-yet-built external service from everyday development and automated tests, while keeping the application code identical to what runs in production.

## Problem

Your order system calculates sales tax by calling a third-party tax provider. The provider is accurate and handles thousands of jurisdictions, which is exactly why you bought it. It is also a pain to work with day to day:

- Each call takes 300 to 800 milliseconds, and the sandbox environment is slower still.
- The sandbox goes down for maintenance every few weeks, usually during a sprint review.
- Every call in production is billed, and the sandbox has a monthly quota that your continuous integration pipeline burns through by the second week.
- The answers depend on rate tables the provider updates without telling you, so a test that asserted `8.875%` last month now fails.
- New developers need credentials, a VPN profile, and an allowlisted IP address before they can run the checkout flow on their laptop.

So the team starts working around it. Some tests are marked "skip in CI". Some developers comment out the tax call locally. A few tests hit the sandbox and fail randomly, which teaches everyone to ignore red builds. The checkout code, the part you actually own and need to test thoroughly, gets the least coverage because it sits on top of the part you cannot control.

What you want is to keep the real integration for production and for a small set of deliberate integration tests, and use something boring and local everywhere else.

## Context and forces

- **External services are outside your control.** Their latency, availability, quotas, and data change on someone else's schedule.
- **Fast feedback matters.** Unit and component tests need to run in seconds, which rules out network calls to a third party.
- **Determinism matters.** A test that depends on a vendor's live rate table cannot assert an exact value for long.
- **Fidelity matters too.** The more the stub simplifies, the more it can drift from what the real service does, and bugs hide in that gap.
- **The application code should not know.** Sprinkling `if (isTest)` checks through business logic is worse than the original problem.
- **Sometimes the real service does not exist yet.** Two teams build in parallel, and one needs something to call before the other ships.

## Solution

Put the external service behind a [Gateway](../gateway/) whose type is an interface, defined in the package that uses it (a [Separated Interface](../separated-interface/)). Write two implementations: the real client that talks to the provider, and a Service Stub that answers locally. Choose between them in one place, at startup, using configuration or a [Plugin](../plugin/) mechanism, so that no business code ever branches on which one it got.

Keep the stub as simple as the tests allow. Martin Fowler's advice in *Patterns of Enterprise Application Architecture* (PoEAA) is that a stub should usually be only a few lines: a flat tax rate everywhere is often good enough. When tests need particular behavior (a tax-exempt customer, a specific jurisdiction, a provider error), add the smallest hook that lets a test set that up, such as a method to register an exemption or to make the next call fail.

Participants:

- **Service interface**: the gateway contract the application depends on, expressed in your domain's terms rather than the vendor's.
- **Real gateway**: the production implementation that calls the external service and translates its responses.
- **Service Stub**: an in-process implementation that returns predictable results, with optional hooks for tests.
- **Composition root**: the single place that decides which implementation to wire in.
- **Clients**: application services that use the interface and never know which implementation they have.

## Structure

```mermaid
classDiagram
    class TaxService {
        <<interface>>
        +quote(request) Promise~TaxQuote~
    }
    class HttpTaxService {
        -baseUrl
        -apiKey
        +quote(request) Promise~TaxQuote~
    }
    class StubTaxService {
        -flatRate
        -exemptCustomers
        +quote(request) Promise~TaxQuote~
        +exempt(customerId)
        +failNextCall(error)
    }
    class CheckoutService {
        +priceOrder(order)
    }
    class Container {
        +createTaxService(config) TaxService
    }
    TaxService <|.. HttpTaxService
    TaxService <|.. StubTaxService
    CheckoutService --> TaxService
    Container ..> HttpTaxService : production
    Container ..> StubTaxService : dev and test
```

`CheckoutService` depends only on `TaxService`. The container reads configuration once and hands back either the HTTP client or the stub. The stub's extra methods (`exempt`, `failNextCall`) exist only on the concrete class, so tests that hold a `StubTaxService` can use them while production code cannot even see them.

## Example

A tax gateway for an order system. The interface lives next to the checkout code; the HTTP client and the stub both implement it.

```typescript
// tax-service.ts: the gateway contract, in domain terms
export interface TaxLine {
  sku: string;
  amountCents: number;
  taxCode: string; // e.g. "GENERAL", "FOOD", "DIGITAL"
}

export interface TaxRequest {
  customerId: string;
  shipTo: { country: string; region: string; postalCode: string };
  lines: TaxLine[];
}

export interface TaxQuote {
  totalTaxCents: number;
  lines: { sku: string; taxCents: number; rate: number }[];
}

export class TaxServiceUnavailable extends Error {}

export interface TaxService {
  quote(request: TaxRequest): Promise<TaxQuote>;
}
```

The real gateway translates to and from the vendor's API:

```typescript
// http-tax-service.ts
import { TaxQuote, TaxRequest, TaxService, TaxServiceUnavailable } from "./tax-service.js";

interface VendorResponse {
  total_tax: string;
  lines: { item_code: string; tax: string; rate: string }[];
}

export class HttpTaxService implements TaxService {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly timeoutMs = 2_000,
  ) {}

  async quote(request: TaxRequest): Promise<TaxQuote> {
    const res = await fetch(`${this.baseUrl}/v2/transactions/quote`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_code: request.customerId,
        ship_to: request.shipTo,
        lines: request.lines.map((l) => ({
          item_code: l.sku,
          amount: (l.amountCents / 100).toFixed(2),
          tax_code: l.taxCode,
        })),
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    }).catch((err: unknown) => {
      throw new TaxServiceUnavailable(`tax provider unreachable: ${String(err)}`);
    });

    if (!res.ok) throw new TaxServiceUnavailable(`tax provider returned ${res.status}`);
    const body = (await res.json()) as VendorResponse;
    return {
      totalTaxCents: Math.round(Number(body.total_tax) * 100),
      lines: body.lines.map((l) => ({
        sku: l.item_code,
        taxCents: Math.round(Number(l.tax) * 100),
        rate: Number(l.rate),
      })),
    };
  }
}
```

The stub is deliberately small: a flat rate, plus two hooks tests actually need.

```typescript
// stub-tax-service.ts
import { TaxQuote, TaxRequest, TaxService } from "./tax-service.js";

export class StubTaxService implements TaxService {
  private readonly exemptCustomers = new Set<string>();
  private pendingFailure: Error | undefined;

  constructor(private readonly flatRate = 0.1) {}

  exempt(customerId: string): void {
    this.exemptCustomers.add(customerId);
  }

  failNextCall(error: Error): void {
    this.pendingFailure = error;
  }

  async quote(request: TaxRequest): Promise<TaxQuote> {
    if (this.pendingFailure) {
      const error = this.pendingFailure;
      this.pendingFailure = undefined;
      throw error;
    }
    const rate = this.exemptCustomers.has(request.customerId) ? 0 : this.flatRate;
    const lines = request.lines.map((l) => ({
      sku: l.sku,
      taxCents: Math.round(l.amountCents * rate),
      rate,
    }));
    return { totalTaxCents: lines.reduce((sum, l) => sum + l.taxCents, 0), lines };
  }
}
```

One composition root picks the implementation. Nothing else in the codebase checks the environment.

```typescript
// container.ts
import { HttpTaxService } from "./http-tax-service.js";
import { StubTaxService } from "./stub-tax-service.js";
import { TaxService } from "./tax-service.js";

export interface AppConfig {
  taxProvider: "http" | "stub";
  taxBaseUrl?: string;
  taxApiKey?: string;
}

export function createTaxService(config: AppConfig): TaxService {
  if (config.taxProvider === "stub") return new StubTaxService(0.1);
  if (!config.taxBaseUrl || !config.taxApiKey) {
    throw new Error("taxBaseUrl and taxApiKey are required when taxProvider is 'http'");
  }
  return new HttpTaxService(config.taxBaseUrl, config.taxApiKey);
}
```

The checkout code depends on the interface, and the tests drive it through the stub:

```typescript
// checkout-service.ts
import { TaxService, TaxServiceUnavailable } from "./tax-service.js";

export interface CartLine { sku: string; unitPriceCents: number; quantity: number; taxCode: string }

export class CheckoutService {
  constructor(private readonly tax: TaxService) {}

  async priceOrder(customerId: string, postalCode: string, cart: CartLine[]) {
    const subtotalCents = cart.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);
    try {
      const quote = await this.tax.quote({
        customerId,
        shipTo: { country: "US", region: "NY", postalCode },
        lines: cart.map((l) => ({ sku: l.sku, amountCents: l.unitPriceCents * l.quantity, taxCode: l.taxCode })),
      });
      return { subtotalCents, taxCents: quote.totalTaxCents, totalCents: subtotalCents + quote.totalTaxCents, taxEstimated: false };
    } catch (err) {
      if (!(err instanceof TaxServiceUnavailable)) throw err;
      // Let the customer continue; tax is finalized at capture time.
      return { subtotalCents, taxCents: 0, totalCents: subtotalCents, taxEstimated: true };
    }
  }
}

// checkout-service.test.ts (node:test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { StubTaxService } from "./stub-tax-service.js";
import { CartLine, CheckoutService } from "./checkout-service.js";
import { TaxServiceUnavailable } from "./tax-service.js";

const cart: CartLine[] = [{ sku: "MUG-01", unitPriceCents: 1_250, quantity: 2, taxCode: "GENERAL" }];

test("adds tax at the stub's flat rate", async () => {
  const checkout = new CheckoutService(new StubTaxService(0.1));
  const priced = await checkout.priceOrder("cust-1", "10001", cart);
  assert.equal(priced.taxCents, 250);
  assert.equal(priced.totalCents, 2_750);
});

test("exempt customers pay no tax", async () => {
  const tax = new StubTaxService(0.1);
  tax.exempt("charity-7");
  const priced = await new CheckoutService(tax).priceOrder("charity-7", "10001", cart);
  assert.equal(priced.taxCents, 0);
});

test("falls back to an estimate when the provider is down", async () => {
  const tax = new StubTaxService();
  tax.failNextCall(new TaxServiceUnavailable("simulated outage"));
  const priced = await new CheckoutService(tax).priceOrder("cust-1", "10001", cart);
  assert.equal(priced.taxEstimated, true);
});
```

Notice that the outage test would be nearly impossible against the vendor's sandbox. With a stub it is three lines.

## When to use

- The external service is slow, rate-limited, billed per call, or flaky in its test environment.
- You need deterministic answers so that tests can assert exact values.
- You want to exercise failure paths (timeouts, error responses, partial data) that the real service rarely produces on demand.
- The real service is still being built by another team, and you have agreed on the interface.
- New developers should be able to run the application locally with no credentials or network access.
- You are demoing or load testing your own system and do not want to load or pay for the provider.

## When to not use

- The thing you most need to verify is the integration itself: request formats, authentication, error codes. Use contract tests or a small suite against the real sandbox for that.
- The service is fast, free, local, and reliable (for example a database you run in a container). A real instance gives you more confidence for little cost.
- Faithfully reproducing the service's behavior would take nearly as much code as the service itself. Then you are maintaining a second product, and the stub will drift.
- You need to check how your code was called (exact arguments, call counts). That is a [Mock Object](../mock-object/) or test spy, a different tool with different goals.
- Several applications, written in different languages, all need the same stand-in. Network-level [Service Virtualization](../service-virtualization/) serves them all from one place.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Tests run in milliseconds with no network or credentials. | The stub can drift from the real service and hide integration bugs. |
| Answers are deterministic and easy to assert on. | Simplified behavior (one flat rate) may let domain bugs through. |
| Failure modes can be triggered on demand. | Every new test need tempts you to add logic to the stub. |
| Teams can work in parallel against an agreed interface. | Requires a gateway interface and a composition root, which some codebases lack. |
| No per-call cost, quotas, or sandbox outages. | Gives false confidence if nothing ever exercises the real client. |

The central tension is simplicity against fidelity. A stub earns its keep by being trivial: a flat rate, a fixed response, a switch to fail. Each piece of realism you add makes some test more convincing and the stub more expensive to keep correct. The way out is to stop asking the stub to prove the integration. Let the stub cover your logic, and cover the integration separately with a thin suite against the real service or with [Consumer-Driven Contracts](../consumer-driven-contracts/) that pin down what you rely on.

## Implementation notes

- **Design the interface in your terms.** If `TaxService` mirrors the vendor's JSON, the stub has to mimic the vendor too. A domain-shaped interface keeps both implementations small and lets you change vendors later.
- **Keep the switch in one place.** Configuration plus a factory, or a [Plugin](../plugin/) loaded by name, is enough. Avoid scattered environment checks.
- **Make test hooks explicit and local.** Methods like `exempt` and `failNextCall` belong on the concrete stub class, not on the interface, so production code cannot call them. Create a fresh stub per test to avoid state leaking between tests.
- **Run the same tests against both.** A shared contract test suite, parameterized over `StubTaxService` and `HttpTaxService`, is the cheapest way to notice drift. Run the HTTP half nightly or before releases if the sandbox is slow.
- **Never ship the stub by accident.** Fail fast at startup when production configuration selects the stub, and log which implementation was chosen.
- **Stub, fake, or mock?** If the stand-in returns canned values, it is a stub in Meszaros's sense. If it holds state and behaves like a tiny version of the service (an in-memory payment ledger that remembers captured charges), it is a [Fake Object](../fake-object/). Fowler's Service Stub covers both; the [Test Double](../test-double/) entry explains the full taxonomy.
- **Out-of-process variant.** When you cannot change the client code, or want to stub the HTTP layer itself, run a stub server instead. That shades into [Service Virtualization](../service-virtualization/): the idea is the same, but the seam is the network rather than an interface.

## Known uses

- Fowler's PoEAA example is a sales tax service stubbed with a flat rate, later extended to handle exempt states.
- [WireMock](https://wiremock.org/) and [Mountebank](https://www.mbtest.dev/) serve stubbed HTTP responses for services your application calls, the out-of-process form of the pattern.
- [Mock Service Worker](https://mswjs.io/) intercepts `fetch` in browsers and Node.js so front-end code can run against stubbed APIs during development and tests.
- Payment providers commonly offer test modes with special card numbers that always succeed or always decline, a vendor-hosted variant of the same idea.

## Related patterns

- [Gateway](../gateway/): the interface over the external service that the stub implements.
- [Separated Interface](../separated-interface/): places the gateway contract in the client's package so implementations can vary.
- [Plugin](../plugin/): links the chosen implementation at configuration time rather than compile time.
- [Test Double](../test-double/): the general family; Service Stub is a test double at the boundary of an external service.
- [Fake Object](../fake-object/): a stateful, working stand-in; a richer kind of service stub.
- [Mock Object](../mock-object/): verifies interactions instead of supplying answers.
- [Service Virtualization](../service-virtualization/): the same idea applied at the network level, shared across teams and languages.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): keeps stubs honest by checking the real provider against your expectations.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 18, "Base Patterns", describes Service Stub. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Service Stub", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/serviceStub.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Defines Test Stub, Fake Object, and the other test doubles. <http://xunitpatterns.com/Test%20Stub.html>
- Martin Fowler, "Mocks Aren't Stubs", martinfowler.com, 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, "TestDouble", martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Covers wrapping third-party services behind your own interfaces before substituting them.
- Pact documentation, consumer-driven contract testing. <https://docs.pact.io/>
- Wikipedia, "Test stub". <https://en.wikipedia.org/wiki/Test_stub>
