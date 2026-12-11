---
title: Branch by Abstraction
slug: branch-by-abstraction
category: microservices
kind: pattern
summary: Replace a large component in small, always-releasable steps by putting an abstraction in front of it, building the new implementation behind that abstraction, switching callers over, and then deleting the old one.
aliases:
  - BbA
tags:
  - refactoring
  - migration
  - trunk-based-development
  - continuous-delivery
  - microservices
related:
  - strangler-fig-application
  - feature-toggle
  - parallel-run
  - trunk-based-development
  - long-lived-feature-branch
  - expand-and-contract
  - dependency-injection
  - seam
---

# Branch by Abstraction

## Summary

Branch by Abstraction lets you swap out a large piece of a system while everyone keeps committing to the main line and the software stays releasable. You introduce an abstraction layer in front of the component you want to replace, point every caller at the abstraction, write the new implementation behind it, flip callers over (often with a toggle), and finally delete the old implementation. The "branch" lives in the code, not in version control.

## Also known as

BbA. Paul Hammant introduced the name in a 2007 blog post, crediting Stacy Curl with coining it and noting that the practice itself was older. Jez Humble and Martin Fowler wrote about it later, and Sam Newman describes it as one of the main ways to extract a service from a monolith.

## Intent

Make a long-running replacement of a deeply embedded component possible without a long-lived version-control branch, so that the work integrates continuously, ships continuously, and can be paused or reversed at any step.

## Problem

Your order management system computes sales tax with a 4,000-line module that was written when the company sold in one country. It is called from checkout, from invoicing, from the refund workflow, and from a nightly reconciliation job. The business now sells in twelve countries, and the team has decided to move tax calculation into a dedicated tax service owned by a separate team.

The obvious plan is to create a `tax-service-migration` branch, rip out the old module, wire in calls to the new service, and merge when it all works. That plan takes three months. During those months, other developers keep changing checkout and invoicing on the main line. Every week the migration branch drifts further from reality, merges get harder, and nobody can release the partial work because it is all or nothing. When the branch finally merges, it lands as one enormous change that is hard to review and harder to roll back. This is the [Long-Lived Feature Branch](../long-lived-feature-branch/) anti-pattern, and it is exactly what [trunk-based development](https://en.wikipedia.org/wiki/Trunk-based_development) is trying to avoid.

You need a way to do a three-month change as a series of one-day changes, each of which can be merged, tested, and deployed on its own.

## Context and forces

- **The component is widely used.** Callers are spread across the codebase, so you cannot swap it in one small commit.
- **The replacement takes weeks or months.** Whatever you do has to survive many releases in a half-finished state.
- **The main line must stay releasable.** Continuous integration and continuous delivery depend on it.
- **Other teams keep changing the same code.** Isolating the work on a [branch](https://en.wikipedia.org/wiki/Branching_(version_control)) trades today's convenience for tomorrow's merge pain.
- **You want a way back.** If the new implementation misbehaves in production, switching back should take minutes, not a revert of three months of work.
- **Abstractions cost something.** An extra interface and an extra indirection are clutter if they outlive their purpose.

## Solution

Create the branch inside the code instead of inside version control. The technique runs in a sequence of small, individually safe steps:

1. **Introduce the abstraction.** Define an interface that captures what callers need from the component. Wrap the existing implementation so it satisfies the interface.
2. **Move callers onto the abstraction.** Change callers one at a time to depend on the interface instead of the concrete module. Each change is a small refactoring that preserves behavior, so it can merge and ship immediately.
3. **Build the new implementation.** Write the replacement behind the same interface. It is deployed but dormant, or exercised only by tests.
4. **Switch over.** Route calls to the new implementation, usually through a [Feature Toggle](../feature-toggle/) so you can switch per tenant, per region, or per percentage of traffic, and switch back instantly.
5. **Remove the old implementation.** Once the new one has carried all traffic long enough to earn trust, delete the legacy code and the toggle.
6. **Optionally remove the abstraction.** If the interface no longer earns its keep, inline it. Often it stays, because it has become a useful [seam](../seam/) for tests.

The participants are:

- **Callers**: the code that used to depend on the legacy component directly.
- **Abstraction**: the interface that both implementations satisfy. It describes what callers need, not how the legacy module happens to do it.
- **Legacy implementation**: the existing component, wrapped to satisfy the abstraction.
- **New implementation**: the replacement, often a client for a new service when the goal is extracting a microservice.
- **Switch**: the mechanism that chooses an implementation at run time, typically a toggle-aware wrapper or [Dependency Injection](../dependency-injection/) configuration.

Distinguish this from the [Strangler Fig Application](../strangler-fig-application/). A strangler intercepts calls at the perimeter of a system (an HTTP proxy, a message router) and diverts them to new code. Branch by Abstraction works inside the codebase, so it fits when the thing you want to replace is called from within the monolith rather than from outside it. Both are often used together. It also differs from [Expand and Contract](../expand-and-contract/), which changes one interface or schema in place by temporarily supporting both shapes; Branch by Abstraction swaps the implementation behind a stable interface.

## Structure

```mermaid
flowchart LR
    C1[Checkout] --> A
    C2[Invoicing] --> A
    C3[Refunds] --> A
    A[TaxCalculator abstraction] --> S{Toggle-aware switch}
    S -->|flag off| L[Legacy in-process tax module]
    S -->|flag on| N[Tax service client]
    N --> TS[(Tax service)]
```

Every caller talks to the `TaxCalculator` abstraction. Behind it, a switch decides which implementation handles each call. At the start of the migration the switch always picks the legacy module; at the end it always picks the new client, and the legacy box is deleted. In between, both exist in production at the same time, which is the whole point: the main line holds both "branches", and the toggle chooses between them.

## Example

The order system's callers used to import a legacy module directly. The first commit introduces the abstraction and an adapter around the legacy code.

```typescript
// tax/tax-calculator.ts
export type TaxCategory = "standard" | "reduced" | "exempt";

export interface TaxableLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
  category: TaxCategory;
}

export interface TaxRequest {
  orderId: string;
  tenantId: string;
  destination: { country: string; region: string; postalCode: string };
  lines: TaxableLine[];
}

export interface TaxQuote {
  totalTaxCents: number;
  lines: Array<{ sku: string; taxCents: number }>;
  calculatedBy: "legacy" | "tax-service";
}

export interface TaxCalculator {
  quote(request: TaxRequest): Promise<TaxQuote>;
}
```

```typescript
// tax/legacy-tax-calculator.ts
import * as legacyTax from "../legacy/tax-engine.js";
import type { TaxCalculator, TaxQuote, TaxRequest } from "./tax-calculator.js";

export class LegacyTaxCalculator implements TaxCalculator {
  async quote(request: TaxRequest): Promise<TaxQuote> {
    // The legacy engine is synchronous and takes its own record shape.
    const result = legacyTax.computeOrderTax({
      id: request.orderId,
      stateCode: request.destination.region,
      zip: request.destination.postalCode,
      items: request.lines.map((l) => ({
        code: l.sku,
        qty: l.quantity,
        price: l.unitPriceCents / 100,
        exempt: l.category === "exempt",
        reduced: l.category === "reduced",
      })),
    });
    return {
      totalTaxCents: Math.round(result.total * 100),
      lines: result.items.map((i) => ({ sku: i.code, taxCents: Math.round(i.tax * 100) })),
      calculatedBy: "legacy",
    };
  }
}
```

Callers are then moved over one by one, each in its own small commit. Checkout, for instance, now receives a `TaxCalculator` instead of importing the legacy engine:

```typescript
// checkout/checkout-service.ts
import type { TaxCalculator, TaxRequest } from "../tax/tax-calculator.js";

export class CheckoutService {
  constructor(private readonly tax: TaxCalculator) {}

  async totals(request: TaxRequest): Promise<{ subtotalCents: number; taxCents: number }> {
    const subtotalCents = request.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    const quote = await this.tax.quote(request);
    return { subtotalCents, taxCents: quote.totalTaxCents };
  }
}
```

Weeks later, the tax service exists. The new implementation is a client for it, and a switch decides per tenant which implementation to use:

```typescript
// tax/tax-service-calculator.ts
import type { TaxCalculator, TaxQuote, TaxRequest } from "./tax-calculator.js";

export class TaxServiceCalculator implements TaxCalculator {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 1_500) {}

  async quote(request: TaxRequest): Promise<TaxQuote> {
    const response = await fetch(`${this.baseUrl}/v1/quotes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`tax service returned ${response.status}`);
    const body = (await response.json()) as { total_tax_cents: number; lines: Array<{ sku: string; tax_cents: number }> };
    return {
      totalTaxCents: body.total_tax_cents,
      lines: body.lines.map((l) => ({ sku: l.sku, taxCents: l.tax_cents })),
      calculatedBy: "tax-service",
    };
  }
}

// tax/switching-tax-calculator.ts
export interface FeatureFlags {
  isEnabled(flag: string, context: { tenantId: string }): boolean;
}

export class SwitchingTaxCalculator implements TaxCalculator {
  constructor(
    private readonly legacy: TaxCalculator,
    private readonly replacement: TaxCalculator,
    private readonly flags: FeatureFlags,
  ) {}

  quote(request: TaxRequest): Promise<TaxQuote> {
    const useNew = this.flags.isEnabled("tax-service-cutover", { tenantId: request.tenantId });
    return (useNew ? this.replacement : this.legacy).quote(request);
  }
}
```

The composition root is the only place that knows both implementations exist:

```typescript
// main.ts
const flags: FeatureFlags = createFlagClient(process.env.FLAGS_URL ?? "http://flags.internal");
const taxCalculator: TaxCalculator = new SwitchingTaxCalculator(
  new LegacyTaxCalculator(),
  new TaxServiceCalculator(process.env.TAX_SERVICE_URL ?? "http://tax.internal"),
  flags,
);

const checkout = new CheckoutService(taxCalculator);
const invoicing = new InvoicingService(taxCalculator);
const refunds = new RefundService(taxCalculator);

declare function createFlagClient(url: string): FeatureFlags;
```

Rollout proceeds tenant by tenant. When every tenant has run on the tax service for a few billing cycles, one final commit deletes `LegacyTaxCalculator`, `SwitchingTaxCalculator`, the flag, and the `legacy/tax-engine` directory, and wires `TaxServiceCalculator` straight into the composition root. (The `process` references assume a Node.js runtime with its type definitions installed.)

## When to use

- You are replacing a component that many callers use, and the work will take longer than a day or two.
- Your team practices trunk-based development or continuous delivery and wants to keep doing so during the migration.
- You are extracting functionality from a monolith into a microservice, and the functionality is invoked from inside the monolith rather than through an external entry point.
- You are swapping a library or framework (an object-relational mapper, a logging library, a payment SDK) that is used throughout the code.
- You want the option to switch back quickly if the new implementation misbehaves in production.

## When to not use

- The change is small enough to finish and merge in one short-lived branch. The abstraction would be ceremony.
- The component is reached only from outside the system, through HTTP or messages. A [Strangler Fig Application](../strangler-fig-application/) that redirects traffic at the edge is simpler.
- No sensible common interface exists because the new design changes what callers must do, not only how it is done. Redesign the callers first, or plan an [Expand and Contract](../expand-and-contract/) change of the interface itself.
- The old and new implementations cannot safely coexist, for example because both would write the same data in incompatible formats and you have no plan to synchronize them.
- The team lacks the discipline to finish. A half-done Branch by Abstraction leaves two implementations and a toggle in the code indefinitely, which is worse than either alone.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Every step merges to the main line and is releasable | Adds an interface, a switch, and a second implementation for the duration |
| No long-lived branch, so no merge pain | Both implementations must be maintained and tested during the migration |
| Switching back is a toggle flip, not a revert | The abstraction can leak legacy assumptions if it is extracted carelessly |
| The work can be paused and resumed without loss | Dead code and stale toggles accumulate if nobody finishes the cleanup |
| Gives a natural place to compare implementations with a [Parallel Run](../parallel-run/) | Data owned by the component may need its own migration strategy |

The central tension is between safety during the migration and simplicity afterward. The abstraction and the switch are scaffolding: they make every intermediate state shippable and reversible, and they are clutter the moment the migration ends. The pattern pays off only when you treat the final deletion as part of the work, schedule it, and track the toggle's age so that "temporary" does not quietly become permanent.

## Implementation notes

- **Design the abstraction from the callers' side.** Write the interface around what callers need. If you extract it mechanically from the legacy module's public functions, you bake the old design into the new one, and the replacement ends up emulating quirks.
- **Keep commits behavior-preserving until the switch.** Steps 1 to 3 should change no observable behavior. That makes them easy to review and safe to deploy any day.
- **Prefer fine-grained switching.** A per-tenant or per-request toggle lets you expose a small slice of traffic first. Hodgson's article on feature toggles calls these release toggles and argues for keeping them short-lived.
- **Verify before switching.** Run both implementations and compare results with a [Parallel Run](../parallel-run/) (Newman calls this combination "verify branch by abstraction"). Mismatches found in shadow mode cost nothing.
- **Plan for data.** If the legacy component owns tables, decide whether the new service reads them during the transition, copies them with [Change Data Capture](../change-data-capture/), or takes over writes at the switch. The code abstraction does not solve the data problem by itself.
- **Watch for the abstraction becoming permanent by accident.** Track the toggle in a register with an owner and an expiry date.
- **Stop the old style from growing.** Humble quotes a colleague's rule: never add new usages of the legacy implementation, even when it is quicker. A build check that fails when the count of legacy call sites goes up keeps the migration moving in one direction.
- **Test both implementations against the same suite.** A shared contract test for the interface catches differences early.

## Known uses

- Paul Hammant's original post uses a move from Hibernate to iBatis across thousands of classes as its illustration of a change that would otherwise justify a long-lived branch.
- Jez Humble's 2011 article describes the team behind the Go continuous delivery server moving from iBatis to Hibernate one repository class at a time, and from Velocity templates to JRuby on Rails one page at a time, while committing to mainline several times a day.
- Sam Newman's *Monolith to Microservices* presents it as a primary technique for extracting services whose functionality is called from deep inside a monolith.
- The trunkbaseddevelopment.com site lists it as a core practice for teams that commit to a single main line.

## Related patterns

- [Strangler Fig Application](../strangler-fig-application/): replaces a system by intercepting calls at its edge; Branch by Abstraction does the same job for calls inside the codebase.
- [Feature Toggle](../feature-toggle/): the usual switching mechanism between the old and new implementation.
- [Parallel Run](../parallel-run/): runs both implementations behind the abstraction and compares their results before you trust the new one.
- [Trunk-Based Development](../trunk-based-development/): the workflow that makes Branch by Abstraction necessary and that it makes possible.
- [Long-Lived Feature Branch](../long-lived-feature-branch/): the anti-pattern this technique replaces.
- [Expand and Contract](../expand-and-contract/): changes an interface or schema in compatible steps, while Branch by Abstraction swaps the implementation behind a stable interface.
- [Dependency Injection](../dependency-injection/): a clean way to choose the implementation at the composition root.
- [Seam](../seam/): the abstraction you introduce is a seam, and it often stays useful for testing after the migration.

## References and further reading

- Paul Hammant, "Introducing Branch By Abstraction", paulhammant.com, 2007. <https://paulhammant.com/blog/branch_by_abstraction.html>
- Martin Fowler, "BranchByAbstraction", martinfowler.com, 2014. <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Jez Humble, "Make Large Scale Changes Incrementally with Branch By Abstraction", continuousdelivery.com, 2011. <https://continuousdelivery.com/2011/05/make-large-scale-changes-incrementally-with-branch-by-abstraction/>
- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019, chapter 3. <https://samnewman.io/books/monolith-to-microservices/>
- Paul Hammant and contributors, "Branch by Abstraction", trunkbaseddevelopment.com. <https://trunkbaseddevelopment.com/branch-by-abstraction/>
- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Danilo Sato, "ParallelChange", martinfowler.com, 2014. <https://martinfowler.com/bliki/ParallelChange.html>
- Jez Humble and David Farley, *Continuous Delivery*, Addison-Wesley, 2010.
- Wikipedia, "Trunk-based development". <https://en.wikipedia.org/wiki/Trunk-based_development>
