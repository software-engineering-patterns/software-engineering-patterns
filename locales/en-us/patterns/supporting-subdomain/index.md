---
title: Supporting Subdomain
slug: supporting-subdomain
category: domain-driven-design
kind: pattern
summary: A part of the business that is specific to how you operate and that the core depends on, but that does not differentiate you, so you build it yourself as simply as you can.
aliases: []
tags:
  - strategic-design
  - domain-modeling
  - build-versus-buy
  - team-organization
related:
  - core-domain
  - generic-subdomain
  - bounded-context
  - context-map
  - customer-supplier
  - transaction-script
  - decompose-by-subdomain
  - anti-corruption-layer
---

# Supporting Subdomain

## Summary

A supporting subdomain is a part of the business that exists because of the particular way you operate, so no vendor sells it, but it is not what customers choose you for. The [Core Domain](../core-domain/) depends on it, which is why it has to work, yet it does not deserve your deepest modeling effort. The pattern says to recognize it, give it a clear boundary, and build it with the simplest design that meets the need, often a [Transaction Script](../transaction-script/) or CRUD application, staffed and governed accordingly.

## Intent

Give a necessary, business-specific capability exactly the investment it needs: enough to be reliable and to serve the core well, and no more, so that modeling talent and attention stay concentrated on the core domain.

## Problem

Consider a digital freight brokerage. Shippers post loads; the broker finds trucking carriers to move them. The company competes on its pricing and matching engine, which predicts what a lane will cost next week and offers each load to the carrier most likely to accept it at a good margin. That engine is the core domain, and it gets the strongest engineers.

Before any carrier can be offered a load, though, it has to be onboarded. The broker checks that the carrier's operating authority is active, that its insurance certificate covers the cargo value, that it has signed the broker-carrier agreement, and that it is not on an internal do-not-use list after a theft incident. These rules reflect this broker's own risk appetite and contracts. No product on the market does it the way they need, and the generic compliance tools they evaluated covered only half of it.

Two failure modes follow. In the first, onboarding is treated as an afterthought: a few scripts and a spreadsheet maintained by operations. The matching engine offers loads to carriers whose insurance lapsed last month, and the company eats a claim. In the second, an enthusiastic team gives onboarding the full treatment: rich [Aggregates](../aggregate/), domain events, event sourcing, and a six-month roadmap. Onboarding becomes beautiful and the pricing engine falls behind a competitor. Neither team asked what kind of subdomain onboarding is.

## Context and forces

- **The core needs it.** If the supporting capability fails, the core produces wrong or illegal results.
- **Nobody sells it.** It encodes your own processes, contracts, or rules, so buying is not an option, or available products fit poorly.
- **It does not differentiate.** Customers would not notice a more elegant design here. They notice only when it breaks.
- **Logic is usually modest.** Most supporting subdomains are data entry, validation, workflows, and reports, not intricate invariants.
- **Simple code tends to rot.** "Keep it simple" can slide into "nobody owns it", and that is how the spreadsheet scenario happens.
- **Classification can shift.** A supporting area that turns out to be a source of advantage may need promotion to core, with the redesign that implies.

## Solution

Classify each subdomain, and when one is business-specific but not differentiating, treat it as supporting:

1. **Build it in-house, simply.** Prefer the least elaborate architecture that keeps it correct: CRUD screens, a [Transaction Script](../transaction-script/), an [Active Record](../active-record/), a low-code tool, or a small service. Reserve rich [Domain Model](../domain-model/) techniques for the core.
2. **Give it a boundary.** Put it in its own [Bounded Context](../bounded-context/) so its data and vocabulary do not tangle with the core. A schema of its own is often enough.
3. **Expose what the core needs, in the core's terms.** The core rarely needs the whole supporting model. It needs an answer: "is this carrier eligible for this load?" Publish that answer as a narrow interface.
4. **Agree on the relationship.** In the [Context Map](../context-map/), the core is usually a downstream customer of the supporting context, in a [Customer-Supplier](../customer-supplier/) arrangement where the core's needs drive the supporting team's priorities.
5. **Staff it sensibly.** Junior developers, a platform group, or an outsourced team can own a supporting subdomain well, as long as someone is clearly accountable.

The participants are:

- **Core domain**: the consumer whose correctness depends on the supporting capability.
- **Supporting subdomain**: the business-specific capability, implemented with a simple design.
- **Published interface**: a small, stable query or command surface that the core calls.
- **Owner**: a named team responsible for keeping the supporting context reliable.

The key distinction from a [Generic Subdomain](../generic-subdomain/) is where the solution comes from. Generic means "everyone has this problem the same way", so you buy or adopt. Supporting means "this is specific to us but not why we win", so you build, cheaply.

## Structure

```mermaid
flowchart LR
    subgraph Core["Core: pricing and matching"]
        ME[Load matcher]
    end
    subgraph Supporting["Supporting: carrier onboarding"]
        API[[Eligibility interface]]
        TS[Onboarding scripts]
        DB[(Carrier records)]
        UI[Ops admin screens]
    end
    subgraph Generic["Generic"]
        FMCSA[Authority lookup service]
    end
    ME -->|isEligible carrier, load| API
    API --> TS
    TS --> DB
    UI --> TS
    TS --> FMCSA
```

The load matcher asks a single question through the eligibility interface. Behind it, the onboarding context is plain: admin screens and scripts that read and write carrier records and occasionally call an external authority lookup. The core never sees insurance certificates or agreement versions, only a yes or no with reasons.

## Example

The onboarding context exposes one question. Its type is designed around what the core needs to decide, not around how onboarding stores data.

```typescript
// Published interface of the supporting context.
export type IneligibilityReason =
  | "authority-inactive"
  | "insurance-expired"
  | "insurance-below-cargo-value"
  | "agreement-unsigned"
  | "blocked";

export type Eligibility =
  | { eligible: true }
  | { eligible: false; reasons: IneligibilityReason[] };

export interface CarrierEligibility {
  check(carrierId: string, load: { cargoValueCents: number; pickupDate: Date }): Promise<Eligibility>;
}
```

Inside, the implementation is deliberately simple. It is a transaction script over a few tables. There are no aggregates or domain events because the rules are a short checklist and the data changes through admin screens.

```typescript
interface CarrierRow {
  id: string;
  authorityStatus: "active" | "inactive" | "revoked";
  insuranceExpiresOn: Date | null;
  cargoCoverageCents: number;
  agreementSignedVersion: number | null;
  blockedReason: string | null;
}

interface Database {
  queryOne<T>(sql: string, params: unknown[]): Promise<T | undefined>;
}

const CURRENT_AGREEMENT_VERSION = 4;

export class SqlCarrierEligibility implements CarrierEligibility {
  constructor(private readonly db: Database) {}

  async check(
    carrierId: string,
    load: { cargoValueCents: number; pickupDate: Date },
  ): Promise<Eligibility> {
    const carrier = await this.db.queryOne<CarrierRow>(
      `SELECT id, authority_status AS "authorityStatus",
              insurance_expires_on AS "insuranceExpiresOn",
              cargo_coverage_cents AS "cargoCoverageCents",
              agreement_signed_version AS "agreementSignedVersion",
              blocked_reason AS "blockedReason"
         FROM carriers WHERE id = $1`,
      [carrierId],
    );
    if (!carrier) throw new Error(`Unknown carrier ${carrierId}`);

    const reasons: IneligibilityReason[] = [];
    if (carrier.authorityStatus !== "active") reasons.push("authority-inactive");
    if (!carrier.insuranceExpiresOn || carrier.insuranceExpiresOn < load.pickupDate) {
      reasons.push("insurance-expired");
    } else if (carrier.cargoCoverageCents < load.cargoValueCents) {
      reasons.push("insurance-below-cargo-value");
    }
    if ((carrier.agreementSignedVersion ?? 0) < CURRENT_AGREEMENT_VERSION) {
      reasons.push("agreement-unsigned");
    }
    if (carrier.blockedReason !== null) reasons.push("blocked");

    return reasons.length === 0 ? { eligible: true } : { eligible: false, reasons };
  }
}
```

The core domain, by contrast, has a richer model. It consumes eligibility as one input among many and keeps its attention on what it is good at.

```typescript
interface Load {
  id: string;
  laneId: string;
  cargoValueCents: number;
  pickupDate: Date;
}

interface CarrierCandidate {
  carrierId: string;
  acceptanceProbability: number; // from the pricing model
  expectedMarginCents: number;
}

interface CandidateRanker {
  rank(load: Load): Promise<CarrierCandidate[]>;
}

export class LoadOfferPlanner {
  constructor(
    private readonly ranker: CandidateRanker,
    private readonly eligibility: CarrierEligibility,
  ) {}

  async planOffers(load: Load, maxOffers: number): Promise<CarrierCandidate[]> {
    const ranked = await this.ranker.rank(load);
    const offers: CarrierCandidate[] = [];

    for (const candidate of ranked) {
      if (offers.length === maxOffers) break;
      const result = await this.eligibility.check(candidate.carrierId, load);
      if (result.eligible) offers.push(candidate);
    }
    return offers;
  }
}

// Usage
declare const ranker: CandidateRanker;
declare const db: Database;
const planner = new LoadOfferPlanner(ranker, new SqlCarrierEligibility(db));
const offers = await planner.planOffers(
  { id: "LD-88213", laneId: "CHI-ATL", cargoValueCents: 18_500_000, pickupDate: new Date("2026-12-14") },
  3,
);
console.log(offers.map((o) => o.carrierId));
```

The asymmetry is the point. The onboarding code is about 50 lines of plain logic that a new hire can change on day two. The matching engine is where the company invests in models, experiments, and careful design. Both are tested, both have owners, and the boundary between them is a single interface.

## When to use

- The capability is required by the core but customers would not choose you because of it.
- It reflects your own processes, contracts, or policies, so no off-the-shelf product fits without heavy customization.
- The business logic is modest: validation, workflow steps, data capture, reporting.
- You need to decide how much engineering to invest in a part of the system and want a principled answer.
- You are splitting a monolith with [Decompose by Subdomain](../decompose-by-subdomain/) and need to rank contexts by strategic value.
- You want to give a less experienced or external team a well-bounded, lower-risk area to own.

## When to not use

- A mature product or open-source tool already solves it well. Then it is generic: buy or adopt instead of building.
- The area is where you actually compete, even if it looks mundane. If a better onboarding flow were the reason carriers prefer your brokerage, onboarding would be core.
- The logic is genuinely complex, with interacting invariants and frequent rule changes from domain experts. A simple design will collapse; treat it with more care, and ask whether it is really supporting.
- The whole system is small enough that strategic classification is ceremony. A three-person team with one codebase may not need it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Concentrates modeling effort on the core | Simple designs can become hard to change if complexity grows unnoticed |
| Fits the business exactly, unlike a generic product | You build and maintain it yourself, with no vendor sharing the cost |
| Lower-skill, lower-cost staffing and outsourcing become viable | Low status can lead to neglect and quiet decay |
| Clear boundary limits the damage when it is messy inside | Promotion to core later may require a rewrite |
| Fast to deliver with CRUD, scripts, or low-code tools | Integration contracts with the core must still be maintained |

The central tension is between economy and correctness. You want to spend as little as possible on a capability that does not make you money directly, yet the core cannot be correct if this capability is wrong. The pattern resolves it by separating "simple" from "careless": keep the design simple, but give the context a clear owner, tests, and a narrow, stable interface. Watch for the signals that classification has changed, such as rules multiplying, domain experts asking for frequent changes, or the business starting to talk about the capability as a selling point.

## Implementation notes

- **Design the interface from the core's side.** Ask what decision the core makes and expose exactly that. A narrow interface also lets you rebuild the inside later without breaking the core.
- **Do not borrow the core's model.** Sharing entity classes between the core and a supporting context couples their change rates. If you must share, make it a small, explicit [Shared Kernel](../shared-kernel/).
- **Keep ownership explicit.** "Everyone owns onboarding" means no one does. Put the context on a team's roadmap.
- **Low-code is legitimate here.** Internal admin tools, workflow products, or spreadsheets with an API can be the right implementation, as long as the interface to the core is stable and tested.
- **Track complexity.** If the transaction scripts sprout duplicated rules and special cases, refactor toward a domain model, or reclassify.
- **Use classification in planning.** Core domain charts, which place each subdomain on axes of business differentiation and model complexity, make the conversation about investment concrete.

## Known uses

- Vaughn Vernon's *Implementing Domain-Driven Design* builds its running sample, a fictional SaaS company, around bounded contexts classified with the core, supporting, and generic vocabulary.
- Vlad Khononov's *Learning Domain-Driven Design* uses the three subdomain types, with supporting subdomains characterized by low business differentiation and simple logic, as the basis for choosing implementation patterns such as transaction script versus domain model.
- Microsoft's Azure Architecture Center applies the classification in its drone-delivery reference scenario: shipping and drone management are core, and invoicing is a supporting subdomain that needs custom development but is not a competitive advantage.

## Related patterns

- [Core Domain](../core-domain/): the differentiating part a supporting subdomain exists to serve.
- [Generic Subdomain](../generic-subdomain/): also non-differentiating, but common to every business, so you buy it rather than build it.
- [Bounded Context](../bounded-context/): the boundary that lets a supporting subdomain stay simple without leaking into the core.
- [Context Map](../context-map/): records how the supporting context relates to the core.
- [Customer-Supplier](../customer-supplier/): the usual team relationship, with the core as customer.
- [Transaction Script](../transaction-script/): a common, appropriate implementation style for supporting logic.
- [Anti-Corruption Layer](../anti-corruption-layer/): useful when the supporting context is a legacy system the core must still consult.
- [Decompose by Subdomain](../decompose-by-subdomain/): uses this classification to shape services.

## References and further reading

- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 2, "Domains, Subdomains, and Bounded Contexts". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, part IV, "Strategic Design". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021, chapters 1 and 10. <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, "Using domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, "Core Domain Charts", GitHub. <https://github.com/ddd-crew/core-domain-charts>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, for Transaction Script and Domain Model as alternative ways to organize domain logic.
- Wikipedia, "Domain-driven design". <https://en.wikipedia.org/wiki/Domain-driven_design>
