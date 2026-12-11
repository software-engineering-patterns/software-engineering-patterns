---
title: Protected Variations
slug: protected-variations
category: grasp
kind: pattern
summary: Find the places where change or instability is likely and wrap them in a stable interface so the rest of the system is not disturbed when they vary.
aliases:
  - Protected Variation
tags:
  - grasp
  - responsibility-assignment
  - information-hiding
  - change-management
related:
  - indirection
  - polymorphism-grasp
  - open-closed-principle
  - information-hiding
  - low-coupling
  - adapter
  - tolerant-reader
  - you-arent-gonna-need-it
---

# Protected Variations

## Summary

Protected Variations tells you to identify the points in a design where you expect variation or instability, and to assign responsibilities so that a stable interface surrounds each of them. Code on the outside depends only on that interface, so when the thing inside changes, the damage stays inside. It is the principle behind most of the other GRASP patterns and many of the classic design patterns.

## Also known as

Protected Variation (singular), the form Larman used in his 2001 IEEE Software column. The idea is a restatement of [information hiding](https://en.wikipedia.org/wiki/Information_hiding) and is very close to the [Open-Closed Principle](../open-closed-principle/).

## Intent

Design objects, subsystems, and systems so that variations or instability in some elements do not have an undesirable impact on other elements. Larman's short form is: identify points of predicted variation or instability, and assign responsibilities to create a stable interface around them.

## Problem

A subscription box company charges customers monthly. It started with one payment provider, and the provider's client library is used directly in the billing job, the checkout page, the refund tool in the support console, and the webhook handler that marks invoices paid. The provider's types (`ChargeObject`, `PaymentIntentStatus`) are stored in your database columns and appear in your analytics events.

The company now expands into two European countries where a different provider has better local payment methods and lower fees. The finance team also wants a fallback provider for when the primary one has an outage. Every one of the four modules has to learn about the second provider. Every status comparison (`if (charge.status === "succeeded")`) has to understand a second set of status names. Worse, the original provider adds a field to its webhook payload and renames an enum value in a new API version, and the webhook handler, which parsed the payload strictly, starts rejecting valid events in production.

Two different kinds of variation hit the same code: a known, business-driven one (which provider handles which customer) and an external, unpredictable one (a provider's payload evolving). Neither was isolated, so both spread.

## Context and forces

- **Some change is predictable.** The business already talks about adding providers and countries. Those are variation points you can see today.
- **Some instability is external.** Third-party APIs, regulations, hardware, and partner file formats change on someone else's schedule.
- **Change spreads along dependencies.** Every module that knows about a volatile detail is a module you must edit, test, and deploy when it changes.
- **Protection is not free.** Interfaces, adapters, and configuration add code and make the system harder to read top to bottom.
- **Speculation is expensive too.** Wrapping every class "in case it changes" produces layers that never pay off, which is what [You Aren't Gonna Need It](../you-arent-gonna-need-it/) warns against.
- **Stable interfaces must be well chosen.** An interface that mirrors one provider's quirks protects nothing; the second provider will break it.

## Solution

Find the variation points and wrap each one in a stable interface owned by the code that depends on it. Then make sure everything outside talks only to that interface. Larman distinguishes two kinds of points:

- **Variation points**: variation that exists in the current system or its requirements, such as multiple payment providers or tax rules per country.
- **Evolution points**: speculative points of variation that may arise in the future but are not in today's requirements.

Protect variation points routinely. Protect evolution points only when the cost of adding protection later would be high and the likelihood of change is real. That judgment is the heart of the pattern.

Protected Variations is a goal, and many mechanisms reach it. Larman lists several, and they map onto familiar tools:

- **Interfaces with [polymorphism](../polymorphism-grasp/)**: callers depend on an abstraction, and each variant implements it. Often combined with [Indirection](../indirection/) through an [Adapter](../adapter/).
- **Data-driven design**: behavior that varies is read from configuration, tables, or rules rather than written in code, so you change data instead of deploying code.
- **Service lookup**: clients find implementations through a registry, naming service, or [dependency injection](../dependency-injection/) container rather than constructing them.
- **Interpreter-driven and reflective designs**: rules engines and metadata-driven mapping let behavior change without code changes.
- **Uniform access and substitutability**: the [Liskov Substitution Principle](../liskov-substitution-principle/) ensures any implementation behind the interface can stand in for any other.
- **Structure-hiding**: the [Law of Demeter](../law-of-demeter/) keeps clients from navigating through object graphs whose shape may change.
- **Standard protocols and tolerant reading**: a stable wire format, and a [Tolerant Reader](../tolerant-reader/) that ignores fields it does not need, protect you from changes in external data.

The difference from Indirection is purpose versus mechanism. Indirection says "put something in between"; Protected Variations says "stop this particular change from spreading", and an intermediary is only one way to do it. The difference from the [Open-Closed Principle](../open-closed-principle/) is mostly scope: Bertrand Meyer's principle is about modules being closed to modification and open to extension, and Larman argues that it is essentially Protected Variations applied to modules. The difference from [Information Hiding](../information-hiding/) is mostly vocabulary: David Parnas's 1972 paper asked designers to hide "design decisions likely to change" behind module interfaces, which is the same instruction.

## Structure

```mermaid
classDiagram
    class BillingJob
    class RefundTool
    class PaymentRouter {
        +gatewayFor(customer) PaymentGateway
    }
    class PaymentGateway {
        <<interface>>
        +charge(request) Promise~ChargeResult~
        +refund(chargeRef, amount) Promise~ChargeResult~
    }
    class ProviderAGateway
    class ProviderBGateway
    class RoutingRules {
        country to provider table
    }
    BillingJob --> PaymentRouter
    RefundTool --> PaymentRouter
    PaymentRouter --> RoutingRules : reads
    PaymentRouter --> PaymentGateway : returns
    PaymentGateway <|.. ProviderAGateway
    PaymentGateway <|.. ProviderBGateway
```

The variation point is "which payment provider, with what API". The stable interface is `PaymentGateway`, expressed in the company's own terms (`ChargeResult` with statuses `succeeded`, `declined`, `pending`). Provider adapters translate to and from each provider's API. `PaymentRouter` picks a gateway from data (`RoutingRules`), so adding a country is a configuration change. The billing job and refund tool depend only on the router and the interface.

## Example

The stable interface uses the company's vocabulary, never a provider's:

```typescript
type Currency = "USD" | "EUR" | "GBP";
type ChargeStatus = "succeeded" | "declined" | "pending";

interface ChargeRequest {
  idempotencyKey: string;
  customerRef: string;
  amountMinor: number; // cents, pence
  currency: Currency;
}

interface ChargeResult {
  status: ChargeStatus;
  providerRef: string;
  declineReason?: string;
}

interface PaymentGateway {
  readonly provider: string;
  charge(req: ChargeRequest): Promise<ChargeResult>;
  refund(providerRef: string, amountMinor: number, currency: Currency): Promise<ChargeResult>;
}
```

Each adapter is the only code that knows its provider. This is where the translation of statuses and errors lives, and where a provider's API version change is absorbed:

```typescript
class ProviderAGateway implements PaymentGateway {
  readonly provider = "provider-a";
  constructor(private readonly baseUrl: string, private readonly secret: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const body = await this.post("/v3/charges", {
      amount: req.amountMinor, currency: req.currency.toLowerCase(), customer: req.customerRef,
    }, req.idempotencyKey);
    return { status: this.mapStatus(body.status), providerRef: String(body.id), declineReason: body.failure_code ?? undefined };
  }

  async refund(providerRef: string, amountMinor: number): Promise<ChargeResult> {
    const body = await this.post("/v3/refunds", { charge: providerRef, amount: amountMinor }, `refund-${providerRef}-${amountMinor}`);
    return { status: this.mapStatus(body.status), providerRef: String(body.id) };
  }

  // Unknown statuses map to "pending" so a new provider value cannot crash callers.
  private mapStatus(raw: unknown): ChargeStatus {
    switch (raw) {
      case "succeeded": return "succeeded";
      case "failed": case "canceled": return "declined";
      default: return "pending";
    }
  }

  private async post(path: string, payload: object, idempotencyKey: string): Promise<Record<string, any>> {
    const res = await fetch(new URL(path, this.baseUrl), {
      method: "POST",
      headers: { authorization: `Bearer ${this.secret}`, "content-type": "application/json", "idempotency-key": idempotencyKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status >= 500) throw new Error(`provider-a unavailable: ${res.status}`);
    return (await res.json()) as Record<string, any>;
  }
}

class ProviderBGateway implements PaymentGateway {
  readonly provider = "provider-b";
  constructor(private readonly client: { authorize(p: object): Promise<{ pspReference: string; resultCode: string; refusalReason?: string }>;
                                         refund(p: object): Promise<{ pspReference: string; status: string }> }) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const r = await this.client.authorize({
      reference: req.idempotencyKey, shopperReference: req.customerRef,
      amount: { value: req.amountMinor, currency: req.currency },
    });
    const status: ChargeStatus = r.resultCode === "Authorised" ? "succeeded" : r.resultCode === "Refused" ? "declined" : "pending";
    return { status, providerRef: r.pspReference, declineReason: r.refusalReason };
  }

  async refund(providerRef: string, amountMinor: number, currency: Currency): Promise<ChargeResult> {
    const r = await this.client.refund({ originalReference: providerRef, amount: { value: amountMinor, currency } });
    return { status: r.status === "received" ? "pending" : "declined", providerRef: r.pspReference };
  }
}
```

Which provider serves which customer is a variation the business already plans, so it lives in data:

```typescript
interface Customer { id: string; country: string; paymentRef: string }

type RoutingRules = { byCountry: Record<string, string>; defaultProvider: string };

class PaymentRouter {
  readonly #gateways: ReadonlyMap<string, PaymentGateway>;

  constructor(gateways: readonly PaymentGateway[], private readonly rules: RoutingRules) {
    this.#gateways = new Map(gateways.map((g) => [g.provider, g]));
  }

  gatewayFor(customer: Customer): PaymentGateway {
    const name = this.rules.byCountry[customer.country] ?? this.rules.defaultProvider;
    const gateway = this.#gateways.get(name);
    if (!gateway) throw new Error(`No gateway registered for provider "${name}"`);
    return gateway;
  }
}
```

The billing job is now immune to both kinds of change. It never mentions a provider:

```typescript
async function chargeMonthly(router: PaymentRouter, customer: Customer, amountMinor: number, period: string) {
  const gateway = router.gatewayFor(customer);
  const result = await gateway.charge({
    idempotencyKey: `sub-${customer.id}-${period}`,
    customerRef: customer.paymentRef,
    amountMinor,
    currency: customer.country === "GB" ? "GBP" : customer.country === "US" ? "USD" : "EUR",
  });
  if (result.status === "declined") console.warn(`Charge declined for ${customer.id}: ${result.declineReason}`);
  return result;
}

const rules: RoutingRules = { byCountry: { DE: "provider-b", NL: "provider-b" }, defaultProvider: "provider-a" };
```

With `rules` loaded from configuration and the two gateways registered, adding France to the second provider is a one-line change to `rules`, and an API version change at either provider is an edit to one adapter. The `mapStatus` default and the selective field reads are tolerant reading in miniature: a new field or status from a provider cannot break the billing job.

## When to use

- You can name the variation today: multiple vendors, multiple countries, multiple file formats, multiple pricing rules, multiple hardware devices.
- A dependency is outside your control and known to change: a third-party API, a partner's data feed, a regulation, an operating system service.
- A component is unstable inside your own system, such as a module being rewritten or a team's service whose contract is still settling.
- Changing a detail later would be expensive: published APIs, persisted data formats, contracts with other teams, mobile clients you cannot force to upgrade.
- You need a seam to test code that depends on something slow, costly, or nondeterministic.

## When to not use

- The "variation" is imagined. Wrapping a dependency that has never changed and that nobody plans to replace is [Speculative Generality](../speculative-generality/). Wait for evidence, as [You Aren't Gonna Need It](../you-arent-gonna-need-it/) suggests.
- Adding protection later would be cheap. If the dependency is used in one module you own, you can introduce an interface the day a second variant arrives.
- The interface you would write is just a copy of one implementation's API. That protects nothing; design the interface from the needs of its callers or skip it.
- The variation is the core of the domain and should be visible. Hiding a business rule's variants behind configuration can make the rules impossible to review or test as code.
- Performance or simplicity matters more than flexibility in a small, short-lived program.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Changes at a variation point stay local; fewer modules to edit and redeploy | Extra interfaces, adapters, and configuration to write and maintain |
| New variants (providers, countries, formats) can be added with little or no change to clients | Wrong guesses about what will vary produce abstractions that do not fit the real change |
| External instability (API versions, payload changes) is absorbed in one place | Lowest-common-denominator interfaces can hide useful features of individual implementations |
| Clear seams for testing and substitution | Data-driven variation moves logic into configuration that is harder to test and review |
| Encourages designing interfaces from the caller's point of view | Readers must follow interfaces and wiring to find the code that runs |

The central tension is between foresight and speculation. Protection is cheap and valuable at variation points you can name, and expensive and often wasted at evolution points you are only guessing about. Larman's advice is a cost-benefit judgment, not a reflex: protect what you know will vary, and for the rest, keep the code clean enough that adding protection later is a refactoring, not a rewrite. Novice designers tend to protect nothing; experienced designers sometimes protect everything. The skill is choosing.

## Implementation notes

- **Write the interface from the caller's side.** List what billing needs (charge, refund, a status it understands), then make providers fit. Interfaces derived from one provider's SDK leak that provider into everything.
- **Map external enums into your own.** A provider adding a status value should never crash your code. Default unknown values to a safe state, log them, and alert.
- **Read external data tolerantly.** Pick out the fields you need, ignore the rest, and avoid strict schema validation on payloads you do not control. This is [Tolerant Reader](../tolerant-reader/), and it is Protected Variations at the data level.
- **Keep provider identifiers out of shared storage.** Store your own status values and a provider reference, not the provider's raw objects, or a migration will have to rewrite history.
- **Prefer data for variation the business owns.** Routing tables, feature toggles, and rate tables let operations change behavior without a deployment. Validate that data at load time.
- **Test each implementation against the same contract.** A shared test suite run against every gateway catches adapters that satisfy the type checker but not the behavior.
- **Revisit evolution points.** Protection added for a change that never came is a candidate for [Inline Class](../inline-class/) or removal.

## Known uses

- Operating system device driver models protect applications from hardware variation behind stable system calls.
- [Java Database Connectivity](https://en.wikipedia.org/wiki/Java_Database_Connectivity) (JDBC) and [Open Database Connectivity](https://en.wikipedia.org/wiki/Open_Database_Connectivity) (ODBC) protect applications from differences between database products.
- Java's Service Provider Interface mechanism (`java.util.ServiceLoader`) discovers implementations at run time, a service lookup form of protection.
- HTTP and other standard protocols protect clients and servers from each other's implementations; Larman points to such standards as protection mechanisms.
- Hexagonal architecture's ports and adapters, described by Alistair Cockburn, apply the pattern at the scale of a whole application.

## Related patterns

- [Indirection](../indirection/): the most common mechanism for Protected Variations; an intermediary absorbs the change.
- [Polymorphism](../polymorphism-grasp/): the GRASP pattern that lets variants sit behind one interface.
- [Open-Closed Principle](../open-closed-principle/): nearly the same idea stated for modules; Larman treats it as a special case of Protected Variations.
- [Information Hiding](../information-hiding/): Parnas's original formulation of hiding likely-to-change decisions behind interfaces.
- [Low Coupling](../low-coupling/): the structural property that keeps change from spreading.
- [Adapter](../adapter/): the usual way to fit an external API to your stable interface.
- [Tolerant Reader](../tolerant-reader/): protection against variation in external data formats.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): the counterweight that keeps you from protecting evolution points that never evolve.

## References and further reading

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3rd edition, Prentice Hall, 2004. The chapter "GRASP: More Objects with Responsibilities" presents Protected Variations and its mechanisms.
- Craig Larman, "Protected Variation: The Importance of Being Closed", *IEEE Software*, vol. 18, no. 3, 2001.
- Alistair Cockburn, "Prioritizing Forces in Software Design", in John Vlissides, James Coplien, and Norman Kerth (editors), *Pattern Languages of Program Design 2*, Addison-Wesley, 1996. The earlier publication of Protected Variation as a named pattern, which Larman credits.
- David L. Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM*, vol. 15, no. 12, 1972. <https://doi.org/10.1145/361598.361623>
- Bertrand Meyer, *Object-Oriented Software Construction*, Prentice Hall, 1988. The origin of the Open-Closed Principle.
- Alistair Cockburn, "Hexagonal Architecture". <https://alistair.cockburn.us/hexagonal-architecture/>
- Martin Fowler, "TolerantReader", 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia, "GRASP (object-oriented design)". <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
