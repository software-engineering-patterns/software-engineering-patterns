---
title: Vendor Lock-In
slug: vendor-lock-in
category: anti-patterns
kind: anti-pattern
summary: A system depends so directly on one vendor's proprietary product that the vendor's roadmap, pricing, and defects become your architecture, and leaving costs more than staying.
aliases:
  - Product-Dependent Architecture
  - Proprietary lock-in
  - Platform lock-in
tags:
  - architecture
  - dependencies
  - portability
  - risk-management
related:
  - adapter
  - anti-corruption-layer
  - hexagonal-architecture
  - dependency-inversion-principle
  - stovepipe-system
  - golden-hammer
  - boat-anchor
  - strangler-fig-application
---

# Vendor Lock-In

## Summary

[Vendor lock-in](https://en.wikipedia.org/wiki/Vendor_lock-in) happens when your system is built so directly on one supplier's product that the cost of switching is prohibitive. The vendor's data formats, identifiers, error codes, and quirks are spread through your domain code; your data can only be exported in a form nobody else reads; and your team's skills are tied to one product. From then on, the vendor's pricing changes, release schedule, and deprecations set your priorities.

Using a vendor product is not the anti-pattern. Every system depends on someone's database, cloud, payment processor, or runtime. The anti-pattern is depending on it *without isolation and without a conscious decision*, so the coupling is unbounded and the exit cost is unknown until the day you need to leave.

## Also known as

Brown, Malveau, McCormick, and Mowbray catalog it in *AntiPatterns* (1998) as Vendor Lock-In and list Product-Dependent Architecture among its alternative names. Economists describe the same effect as [switching barriers](https://en.wikipedia.org/wiki/Switching_barriers). In cloud discussions you will hear "platform lock-in" or "proprietary lock-in". Gregor Hohpe's article "Don't get locked up into avoiding lock-in" points out that lock-in has several dimensions beyond the vendor: product, version, architecture, skills, and legal lock-in among them.

## Symptoms

- **Vendor types in your domain model.** Your `Order` stores a vendor's charge object, status enum, or identifier format, and business logic branches on vendor-specific values.
- **SDK calls scattered everywhere.** A search for the vendor's package name finds hundreds of imports across unrelated modules, not one module that wraps them.
- **Vendor-specific features with no fallback.** Core flows depend on a proprietary query extension, a vendor-only message header, or a managed service that has no equivalent elsewhere, and nobody wrote down that this was a choice.
- **Roadmap anxiety.** Teams delay features waiting for the vendor to ship something, or scramble when the vendor deprecates an API version.
- **Upgrades are projects.** Moving to the vendor's next major version touches the whole codebase. Brown et al. describe this as a key symptom: the product's upgrade cycle drives your maintenance effort.
- **Data you cannot get out.** Exports are partial, proprietary, or rate-limited, so even estimating a migration is hard. [Data portability](https://en.wikipedia.org/wiki/Data_portability) was never tested.
- **Pricing changes cause emergencies.** A license or usage-price change triggers executive meetings because there is no credible alternative.
- **Tests need the real vendor.** You cannot run the test suite without network access to the vendor's sandbox, because there is no seam to substitute a fake.

## Causes

- **Speed early on.** The vendor's SDK is the fastest way to ship, and wrapping it feels like premature abstraction. Often it is the right call at first; the problem is never revisiting it.
- **Sales-driven architecture.** A product is chosen for its marketing promises, and its proprietary features are adopted because they were demonstrated, not because they were needed.
- **Trusting the product to be the architecture.** Brown et al. emphasize this cause: the team lets a commercial product define the system's structure instead of designing an architecture that uses the product.
- **No ownership of the boundary.** Nobody is responsible for deciding which vendor features are acceptable to use directly and which must go through an abstraction.
- **Proprietary extensions are convenient.** Vendors compete by adding features beyond the [open standard](https://en.wikipedia.org/wiki/Open_standard). Each one is small, useful, and another strand of coupling.
- **Skills concentration.** The team becomes expert in one platform, hires for it, and naturally reaches for it first, which is how lock-in joins hands with the [Golden Hammer](../golden-hammer/).

## Consequences

- **Loss of negotiating power.** When switching is impossible, the vendor sets the price. This is the economic point of lock-in for the vendor.
- **Your release schedule follows theirs.** Deprecations, forced upgrades, and end-of-life dates become unplanned work.
- **Defects you cannot fix.** A bug in the vendor product blocks you, and the only remedy is a support ticket.
- **Business risk concentration.** If the vendor is acquired, changes strategy, suffers an outage, or goes out of business, your system has a [single point of failure](https://en.wikipedia.org/wiki/Single_point_of_failure) outside your control.
- **Harder testing.** Without a seam, tests are slow, flaky, and dependent on the vendor's sandbox.
- **Architecture distortion.** Features are designed around what the product can do rather than what users need, and abandoned products linger as a [Boat Anchor](../boat-anchor/) because removing them is too expensive.

## Example

A subscription business integrated a payment processor's SDK directly. The SDK below is a stand-in for any real processor's client library.

```typescript
// A vendor SDK, as it appears to application code.
import { PayCoClient, PayCoCharge, PayCoError } from "@payco/sdk";

const payco = new PayCoClient({ apiKey: process.env.PAYCO_KEY ?? "" });

export interface Subscription {
  id: string;
  customerId: string;
  paycoCustomerId: string;        // vendor identifier in the domain
  lastCharge?: PayCoCharge;       // vendor object persisted as-is
  status: "active" | "past_due" | "canceled";
}

export async function renew(sub: Subscription, amountCents: number): Promise<Subscription> {
  try {
    const charge = await payco.charges.create({
      customer: sub.paycoCustomerId,
      amount: amountCents,
      currency: "usd",
      capture_method: "automatic",
      metadata: { subscription_id: sub.id },
    });
    // Business rules depend on vendor status strings.
    const status = charge.status === "succeeded" ? "active" : "past_due";
    return { ...sub, lastCharge: charge, status };
  } catch (err) {
    if (err instanceof PayCoError && err.code === "card_declined") {
      return { ...sub, status: "past_due" };
    }
    throw err;
  }
}

// Elsewhere: a revenue report reads vendor fields directly.
export function revenueFor(subs: Subscription[]): number {
  return subs.reduce((sum, s) => sum + (s.lastCharge?.amount_captured ?? 0), 0);
}
```

Multiply this by forty files. Now consider what happens when the business wants a second processor for European customers, or the vendor changes `status` values in a new API version, or finance wants to compare fees across providers. Every one of those files changes. Your database holds serialized `PayCoCharge` objects whose shape you do not control. Your tests need the vendor sandbox. Leaving is not a decision anyone can make quickly, which is exactly the problem.

## Refactored solution

Brown et al. prescribe an isolation layer: a boundary in your code that hides the product behind interfaces you define, so the rest of the system depends on your abstractions and only one module depends on the vendor. Today you would call this a port and an [Adapter](../adapter/) in a [Hexagonal Architecture](../hexagonal-architecture/), or an [Anti-Corruption Layer](../anti-corruption-layer/) when the vendor's model is rich enough to leak concepts. It is the [Dependency Inversion Principle](../dependency-inversion-principle/) applied to a supplier.

```typescript
// The port: your vocabulary, not the vendor's.
export type ChargeOutcome =
  | { kind: "paid"; providerRef: string; amountCents: number; feeCents: number }
  | { kind: "declined"; reason: "insufficient_funds" | "expired_card" | "other" }
  | { kind: "retryable_error"; message: string };

export interface PaymentGateway {
  readonly provider: string;
  charge(req: { accountRef: string; amountCents: number; currency: "USD" | "EUR"; idempotencyKey: string }): Promise<ChargeOutcome>;
}

// Domain code speaks only the port.
export interface Subscription {
  id: string;
  customerId: string;
  paymentAccount: { provider: string; ref: string };
  status: "active" | "past_due" | "canceled";
}

export interface Payment { subscriptionId: string; provider: string; providerRef: string; amountCents: number; feeCents: number }

export class RenewalService {
  constructor(
    private readonly gateways: ReadonlyMap<string, PaymentGateway>,
    private readonly recordPayment: (p: Payment) => Promise<void>,
  ) {}

  async renew(sub: Subscription, amountCents: number, period: string): Promise<Subscription> {
    const gateway = this.gateways.get(sub.paymentAccount.provider);
    if (!gateway) throw new Error(`No gateway for ${sub.paymentAccount.provider}`);

    const outcome = await gateway.charge({
      accountRef: sub.paymentAccount.ref,
      amountCents,
      currency: "USD",
      idempotencyKey: `${sub.id}:${period}`,
    });

    switch (outcome.kind) {
      case "paid":
        await this.recordPayment({ subscriptionId: sub.id, provider: gateway.provider, providerRef: outcome.providerRef, amountCents: outcome.amountCents, feeCents: outcome.feeCents });
        return { ...sub, status: "active" };
      case "declined":
        return { ...sub, status: "past_due" };
      case "retryable_error":
        throw new Error(`Payment provider unavailable: ${outcome.message}`);
    }
  }
}

// payco-gateway.ts: the only file that imports the vendor SDK.
import { PayCoClient, PayCoError } from "@payco/sdk";

export class PayCoGateway implements PaymentGateway {
  readonly provider = "payco";
  constructor(private readonly client: PayCoClient) {}

  async charge(req: Parameters<PaymentGateway["charge"]>[0]): Promise<ChargeOutcome> {
    try {
      const c = await this.client.charges.create(
        { customer: req.accountRef, amount: req.amountCents, currency: req.currency.toLowerCase(), capture_method: "automatic" },
        { idempotencyKey: req.idempotencyKey },
      );
      return c.status === "succeeded"
        ? { kind: "paid", providerRef: c.id, amountCents: c.amount_captured, feeCents: c.fee ?? 0 }
        : { kind: "retryable_error", message: `Unexpected status ${c.status}` };
    } catch (err) {
      if (err instanceof PayCoError) {
        if (err.code === "card_declined") return { kind: "declined", reason: "other" };
        if (err.code === "expired_card") return { kind: "declined", reason: "expired_card" };
        if (err.code === "insufficient_funds") return { kind: "declined", reason: "insufficient_funds" };
        if (err.retryable) return { kind: "retryable_error", message: err.message };
      }
      throw err;
    }
  }
}

// A fake for tests and local development, written against the same port.
export class FakeGateway implements PaymentGateway {
  readonly provider = "fake";
  constructor(private readonly declineAccounts = new Set<string>()) {}
  async charge(req: Parameters<PaymentGateway["charge"]>[0]): Promise<ChargeOutcome> {
    return this.declineAccounts.has(req.accountRef)
      ? { kind: "declined", reason: "insufficient_funds" }
      : { kind: "paid", providerRef: `fake_${req.idempotencyKey}`, amountCents: req.amountCents, feeCents: 0 };
  }
}

// Usage
const service = new RenewalService(
  new Map<string, PaymentGateway>([["fake", new FakeGateway(new Set(["acct_broke"]))]]),
  async (p) => console.log("recorded", p),
);
await service.renew({ id: "sub_1", customerId: "cus_1", paymentAccount: { provider: "fake", ref: "acct_ok" }, status: "active" }, 2_900, "2026-12");
```

The vendor now appears in one file. The domain stores your own payment record with a provider name and reference, not the vendor's object. A second provider is a second adapter. A shared contract test suite, run against `FakeGateway` and against each real adapter in its sandbox, keeps them honest.

Isolation layers are one tool among several. Others matter as much:

- **Prefer open standards and portable formats** where they exist: SQL over a proprietary query language, [OpenTelemetry](https://en.wikipedia.org/wiki/OpenTelemetry) for instrumentation, container images that follow the Open Container Initiative specification.
- **Own your data.** Keep a copy of business-critical data in a format you control, and test that the export actually works.
- **Write down the decision.** Record in an [Architecture Decision Record](../architecture-decision-record/) which proprietary features you chose to use directly, why, and what leaving would cost.
- **Price the exit.** Hohpe's argument is that avoiding lock-in is itself expensive. Treat portability as an option you buy: pay for it where switching is plausible and the cost of being stuck is high, and accept lock-in deliberately where the managed service is worth more than the flexibility.

Do not overcorrect. A "cloud-agnostic" abstraction that reduces every provider to the lowest common denominator, built and maintained by your team, can cost more than any migration you would ever do, and it is an [Inner-Platform Effect](../inner-platform-effect/) waiting to happen.

## When to use

Accepting deep coupling to a vendor can be a sound, deliberate choice:

- **The vendor's capability is your competitive advantage.** A managed database or machine learning service that saves you a team of specialists is worth the coupling, as long as you decided that knowingly.
- **Early-stage products.** When the question is whether anyone wants the product, speed beats portability. Plan to revisit once the product survives.
- **Switching is implausible anyway.** If regulation, contracts, or the business model tie you to a provider for years, abstraction only adds cost.
- **The abstraction would be fake.** If no second provider has equivalent semantics, an interface that pretends otherwise gives false comfort. Couple honestly and document it.

## When to not use

- **Core domain logic.** Business rules should never depend on a vendor's types or status codes; isolate them even when you stay with one vendor.
- **Commodity capabilities with many providers.** Payments, email delivery, object storage, and SMS (Short Message Service) have competitive markets. A thin port keeps your leverage.
- **Data that must outlive the vendor.** Customer records, financial history, and audit trails need an exit path you have tested.
- **When a vendor's pricing or viability is uncertain.** Concentrating risk on a supplier you cannot replace is a business decision, not a technical shortcut.
- **When tests depend on the vendor's network.** That alone justifies a seam.

## Related patterns

- [Adapter](../adapter/): the structural pattern used to wrap the vendor behind your interface.
- [Anti-Corruption Layer](../anti-corruption-layer/): a richer isolation layer when the vendor's model would leak concepts into yours.
- [Hexagonal Architecture](../hexagonal-architecture/): ports and adapters as an overall style, which makes every external dependency replaceable.
- [Dependency Inversion Principle](../dependency-inversion-principle/): the principle behind depending on your abstraction instead of the vendor's implementation.
- [Stovepipe System](../stovepipe-system/): ad hoc integrations against proprietary interfaces are a common route into lock-in.
- [Golden Hammer](../golden-hammer/): a team that knows one product well applies it everywhere, deepening the lock-in.
- [Boat Anchor](../boat-anchor/): a purchased product that no longer earns its keep but is too entangled to remove.
- [Strangler Fig Application](../strangler-fig-application/): the incremental way to migrate off a product once you have an isolation layer.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. "Skip" McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. The original Vendor Lock-In entry and its isolation layer solution.
- Gregor Hohpe, "Don't get locked up into avoiding lock-in", martinfowler.com, 2019. <https://martinfowler.com/articles/oss-lockin.html>
- Gregor Hohpe, *The Software Architect Elevator*, O'Reilly Media, 2020. Discusses options thinking and the cost of avoiding lock-in.
- Alistair Cockburn, "Hexagonal Architecture". <https://alistair.cockburn.us/hexagonal-architecture/>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The Anti-Corruption Layer pattern.
- Microsoft, "Anti-corruption Layer pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Neal Ford, Rebecca Parsons, and Patrick Kua, *Building Evolutionary Architectures*, O'Reilly Media, 2017. Architecture that can change, including fitness functions for dependency rules.
- Carl Shapiro and Hal R. Varian, *Information Rules: A Strategic Guide to the Network Economy*, Harvard Business School Press, 1999. The economics of switching costs and lock-in.
- Wikipedia, "Vendor lock-in". <https://en.wikipedia.org/wiki/Vendor_lock-in>
