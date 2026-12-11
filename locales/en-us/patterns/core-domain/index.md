---
title: Core Domain
slug: core-domain
category: domain-driven-design
kind: pattern
summary: Identify the part of the domain that gives the business its competitive edge, and concentrate your best people, deepest modeling, and most careful design there.
aliases:
  - Core Subdomain
tags:
  - domain-driven-design
  - strategic-design
  - distillation
  - prioritization
related:
  - generic-subdomain
  - supporting-subdomain
  - bounded-context
  - ubiquitous-language
  - domain-model
  - context-map
  - decompose-by-subdomain
  - not-invented-here
---

# Core Domain

## Summary

The Core Domain is the part of your business domain that makes the business distinctive: the capability customers choose you for and competitors cannot easily copy. Domain-driven design asks you to find it, name it, and spend disproportionate effort on it, while treating everything else as supporting or generic and solving it as cheaply as is sensible. Evans introduces it as the center of "distillation", the work of separating the essential from the incidental in a large model.

## Also known as

Core Subdomain, the term used in Vernon's and Khononov's books and in much current DDD writing when the problem space (subdomain) is distinguished from the solution space (bounded context).

## Intent

Focus scarce design talent and effort on the part of the system where excellence creates the most business value, and avoid spending that effort on capabilities that any competent off-the-shelf solution could provide.

## Problem

A freight brokerage startup connects shippers who need loads moved with independent truckers who have empty capacity. Its founders believe its edge is pricing: quoting a shipper a price that wins the load while still leaving a margin after paying a carrier, based on lane history, seasonality, and how quickly similar loads have been covered.

Eighteen months in, the engineering team of twelve has built a lot. They wrote their own user authentication with password rules and multi-factor login. They built an invoicing engine with PDF generation and dunning emails. They built a document scanner for bills of lading, a chat system for dispatchers, and a carrier-onboarding workflow with insurance-certificate checks. Each was well built.

Pricing, meanwhile, is a spreadsheet formula ported into one function with a hard-coded markup table. The most senior engineers worked on the chat system because it was technically interesting. When a competitor launches smarter pricing, the startup loses lanes it used to win, and it has no model rich enough to respond quickly.

Nothing went wrong in any single decision. The team simply never asked which part of the system the business would live or die by, so effort flowed to whatever was urgent or fun.

## Context and forces

- **Effort is finite.** Every system has more parts than any team can make excellent. Choices about where to invest happen whether or not anyone makes them deliberately.
- **Not all parts are equal.** Some capabilities differentiate the business; most are necessary but ordinary.
- **Interesting is not the same as valuable.** Developers gravitate toward technically challenging problems, which are often generic infrastructure.
- **Generic problems have existing solutions.** Authentication, invoicing, email delivery, and document storage are solved problems with mature products and services.
- **The core is often the hardest to model.** It is where domain knowledge is deep, tacit, and changing, which makes it difficult and slow to get right.
- **Strategy changes.** What is core today can become commodity tomorrow, and new core areas emerge.

## Solution

Distill the model. Work out, with the business, which part of the domain is the core, and make that part easy to tell apart from the large mass of supporting model and code. Keep the core small and put your most capable people on it. Spend the effort there to find a deep model and a design flexible enough to keep up with the business. Every investment elsewhere should be justified by how it serves the core.

In practice, this means classifying subdomains into three kinds:

- **Core domain**: differentiating, complex, and changing. Build it in-house with your strongest people and a rich [Domain Model](../domain-model/).
- **[Supporting subdomains](../supporting-subdomain/)**: specific to your business but not a source of advantage. Build them simply, or outsource them; a [Transaction Script](../transaction-script/) or a CRUD application is often enough.
- **[Generic subdomains](../generic-subdomain/)**: problems every business has. Buy, subscribe, or adopt open source.

The participants are:

- **The core domain** and the bounded context (or contexts) that implement it.
- **Domain experts** who hold the deep, often tacit, knowledge the core model must capture.
- **The strongest developers**, assigned there on purpose and kept there long enough to build depth.
- **A domain vision statement**: a short document, in Evans's terms, that describes the core domain and its value so that everyone agrees on what it is.
- **Supporting and generic subdomains**, kept deliberately simpler and connected to the core through clear boundaries.

Evans's distillation techniques help make the core visible: a domain vision statement to describe it, a highlighted core to mark it in documentation, cohesive mechanisms and generic subdomains factored out of it, and a segregated core when the core concepts are tangled with supporting ones.

## Structure

```mermaid
flowchart TB
    subgraph Core["Core domain: lane pricing"]
        Pricing["Rich domain model<br/>LaneQuote, MarketSignal, MarginPolicy"]
    end
    subgraph Supporting["Supporting subdomains"]
        Onboarding["Carrier onboarding<br/>(simple CRUD)"]
        Tracking["Load tracking"]
    end
    subgraph Generic["Generic subdomains"]
        Auth["Identity provider<br/>(bought)"]
        Billing["Invoicing service<br/>(bought)"]
        Email["Email delivery<br/>(bought)"]
    end
    Pricing --> Tracking
    Onboarding --> Pricing
    Pricing --> Billing
    Onboarding --> Auth
    Tracking --> Email
```

The core sits at the center, built in-house with care. Supporting subdomains are built simply, because they must fit the business but do not differentiate it. Generic subdomains are bought and integrated through thin adapters or an [Anti-Corruption Layer](../anti-corruption-layer/). On a [Context Map](../context-map/) you can show the same classification as color or labels, which makes conversations about staffing and investment concrete.

## Example

The brokerage rebuilds pricing as a rich model, with explicit concepts the domain experts use: lanes, market signals, a target margin that floors the quote, and an explanation of every price so brokers can trust it. Generic concerns (sending the quote by email) stay behind a thin port.

```typescript
// ----- Core domain: lane pricing. Rich, explicit, tested in depth. -----
export type Equipment = "dry_van" | "reefer" | "flatbed";

export class Lane {
  constructor(readonly originZip3: string, readonly destinationZip3: string, readonly equipment: Equipment) {
    if (!/^\d{3}$/.test(originZip3) || !/^\d{3}$/.test(destinationZip3)) throw new Error("Lanes use 3-digit ZIP prefixes");
  }
  get key(): string {
    return `${this.originZip3}>${this.destinationZip3}:${this.equipment}`;
  }
}

export interface MarketSignal {
  medianCarrierRatePerMile: number; // what carriers accepted on this lane recently
  loadToTruckRatio: number;         // above 1 means more loads than trucks
  hoursToCoverP50: number;          // how long similar loads took to find a carrier
}

export interface MarginPolicy {
  targetMargin: number; // 0.15 means 15% over expected carrier cost
  floorMargin: number;  // never quote below this
}

export interface QuoteLine { label: string; amountCents: number }

export class LaneQuote {
  private constructor(
    readonly lane: Lane,
    readonly miles: number,
    readonly expectedCarrierCostCents: number,
    readonly shipperPriceCents: number,
    readonly explanation: readonly QuoteLine[],
  ) {}

  get marginCents(): number {
    return this.shipperPriceCents - this.expectedCarrierCostCents;
  }

  static price(lane: Lane, miles: number, signal: MarketSignal, policy: MarginPolicy, pickupInHours: number): LaneQuote {
    const base = Math.round(signal.medianCarrierRatePerMile * miles * 100);

    // Tight markets and urgent pickups raise what we will have to pay a carrier.
    const tightness = Math.min(Math.max(signal.loadToTruckRatio - 1, 0) * 0.08, 0.25);
    const urgency = pickupInHours < signal.hoursToCoverP50 ? 0.06 : 0;
    const expectedCarrierCost = Math.round(base * (1 + tightness + urgency));

    const margin = Math.max(policy.targetMargin - tightness / 2, policy.floorMargin);
    const shipperPrice = Math.round(expectedCarrierCost * (1 + margin));

    return new LaneQuote(lane, miles, expectedCarrierCost, shipperPrice, [
      { label: `Market rate, ${miles} mi`, amountCents: base },
      { label: "Capacity tightness", amountCents: Math.round(base * tightness) },
      { label: "Short-notice pickup", amountCents: Math.round(base * urgency) },
      { label: `Brokerage margin (${(margin * 100).toFixed(1)}%)`, amountCents: shipperPrice - expectedCarrierCost },
    ]);
  }
}

// ----- Generic subdomain: notifications. Bought, wrapped thinly. -----
export interface QuoteMailer {
  send(to: string, subject: string, lines: readonly QuoteLine[], totalCents: number): Promise<void>;
}

// ----- Application service: coordinates core and generic parts. -----
export class QuoteShipperService {
  constructor(
    private readonly signals: { forLane(lane: Lane): Promise<MarketSignal> },
    private readonly policy: MarginPolicy,
    private readonly mailer: QuoteMailer,
  ) {}

  async quote(shipperEmail: string, lane: Lane, miles: number, pickupInHours: number): Promise<LaneQuote> {
    const signal = await this.signals.forLane(lane);
    const quote = LaneQuote.price(lane, miles, signal, this.policy, pickupInHours);
    await this.mailer.send(shipperEmail, `Your quote for ${lane.key}`, quote.explanation, quote.shipperPriceCents);
    return quote;
  }
}
```

Usage, with the generic mail service stubbed as the vendor adapter would be:

```typescript
const service = new QuoteShipperService(
  { forLane: async () => ({ medianCarrierRatePerMile: 2.35, loadToTruckRatio: 2.5, hoursToCoverP50: 18 }) },
  { targetMargin: 0.15, floorMargin: 0.08 },
  { send: async (to, subject) => console.log(`mail to ${to}: ${subject}`) },
);

const quote = await service.quote("ops@shipper.example", new Lane("606", "752", "reefer"), 925, 12);
console.log(quote.shipperPriceCents, quote.marginCents);
```

Look at where the sophistication is. The pricing model has named concepts, invariants, and explanations, because that is where the business competes and where brokers and pricing analysts will keep asking for changes. The mailer is an interface with one method, implemented by a vendor SDK. Authentication and invoicing do not appear at all, because the startup replaced its homegrown versions with bought services and moved those engineers onto pricing.

## When to use

- You are building a system for a business with several distinct capabilities and limited engineering capacity.
- You need to decide what to build, what to buy, and what to outsource.
- You are assigning people to teams and want the strongest modelers where they matter most.
- Your system's design effort is spread evenly, or concentrated on technically interesting but undifferentiated parts.
- You are decomposing a system into services or modules and want boundaries that reflect business value (see [Decompose by Subdomain](../decompose-by-subdomain/)).
- You are writing a vision or strategy document for a product and need to state what makes it worth building.

## When to not use

- The whole product is a thin layer over generic capabilities, with no part that differentiates the business. Buy or assemble; there is nothing to distill.
- You are building a small, short-lived tool where classification would cost more than it saves.
- You would use the label to dismiss everything else. Supporting and generic subdomains still need to work well; "not core" means "simpler", not "careless".
- The business has not decided its strategy. Engineers cannot discover the core domain alone; it comes from conversations with leadership and domain experts.
- You are tempted to declare every subdomain core. If everything is core, nothing is, and the pattern gives you no guidance.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Concentrates the best people and design on what creates the most value | Requires agreement on business strategy, which can be politically hard |
| Justifies buying or outsourcing generic capabilities, saving time and money | Labels can demoralize teams working on supporting or generic areas |
| Gives a clear rationale for staffing, sequencing, and build-or-buy decisions | The core shifts over time; classifications go stale if not revisited |
| Keeps the core small and focused, which makes deep modeling feasible | Bought generic solutions bring vendor constraints and integration work |
| Creates a shared vocabulary for discussing investment between engineers and business | Misidentifying the core wastes the very effort the pattern tries to focus |

The central tension is focus versus completeness. Every capability in a product must work, yet only a few deserve your best effort. Concentrating on the core means accepting "good enough" elsewhere, which some engineers and stakeholders find uncomfortable. The opposite failure is worse: an evenly polished system whose most important part is no better than a competitor's. Decide the core with the business, revisit the decision as the market moves, and let the build, buy, or [outsource](https://en.wikipedia.org/wiki/Outsourcing) decision for each other subdomain follow from it.

## Implementation notes

- **Write a domain vision statement.** One page, describing the core domain and its value proposition, agreed with business leaders. It ends many arguments.
- **Use a [Ubiquitous Language](../ubiquitous-language/) deeply in the core.** The core is where precise language pays most. Invest in conversations with domain experts and keep the code's names aligned with theirs.
- **Keep the core small.** Factor generic mechanisms (scheduling algorithms, units of measure, rate math) out into cohesive modules so the core holds only what is distinctive.
- **Protect the core from generic systems.** Integrate bought services through adapters or an Anti-Corruption Layer so vendor models do not leak into your most important code. Do not become a [Conformist](../conformist/) in the core.
- **Staff it deliberately.** Put experienced modelers on the core and keep them there. Rotating them out after each project throws away hard-won domain knowledge.
- **Beware [Not Invented Here](../not-invented-here/).** The pull to build generic things in-house is strong. Ask whether the work strengthens the core; if not, buy.
- **Revisit regularly.** Tools such as Wardley mapping or the DDD Crew's core domain charts help you review whether a subdomain is still differentiating or has become commodity.

## Known uses

- Evans's *Domain-Driven Design* (2003) introduces the core domain in part IV, "Strategic Design", as the focus of distillation.
- Microsoft's microservices guidance classifies the subdomains of its drone-delivery reference scenario into core (shipping, drone management), supporting (invoicing), and generic (user accounts, call center) subdomains.
- Vlad Khononov's *Learning Domain-Driven Design* builds its strategic design chapters on the core, supporting, and generic classification, linking each to build, outsource, or buy decisions.

## Related patterns

- [Generic Subdomain](../generic-subdomain/): capabilities every business needs; buy or reuse them so the core gets the effort.
- [Supporting Subdomain](../supporting-subdomain/): specific to the business but not differentiating; build simply.
- [Bounded Context](../bounded-context/): the solution-space boundary that implements the core; ideally the core has its own context.
- [Ubiquitous Language](../ubiquitous-language/): most valuable, and most carefully maintained, in the core.
- [Domain Model](../domain-model/): the rich modeling style that the core justifies and that simpler subdomains often do not need.
- [Context Map](../context-map/): shows how the core relates to and is protected from other contexts.
- [Decompose by Subdomain](../decompose-by-subdomain/): uses the subdomain classification to define service boundaries.
- [Not Invented Here](../not-invented-here/): the anti-pattern of building generic capabilities that should have been bought, starving the core.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 15, "Distillation". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 2, "Domains, Subdomains, and Bounded Contexts". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016.
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, chapter 1, "Analyzing Business Domains". <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, "Using domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Chris Richardson, "Pattern: Decompose by subdomain", microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- DDD Crew, "Core Domain Charts". <https://github.com/ddd-crew/core-domain-charts>
- Wikipedia, "Domain-driven design". <https://en.wikipedia.org/wiki/Domain-driven_design>
