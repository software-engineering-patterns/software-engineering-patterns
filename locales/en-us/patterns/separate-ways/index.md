---
title: Separate Ways
slug: separate-ways
category: domain-driven-design
kind: pattern
summary: When the benefit of integrating two bounded contexts is small and the cost is large, decide not to integrate them at all and let each solve its own problems independently.
aliases: []
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - decoupling
related:
  - context-map
  - bounded-context
  - conformist
  - shared-kernel
  - anti-corruption-layer
  - dont-repeat-yourself
  - partnership
  - customer-supplier
---

# Separate Ways

## Summary

Separate Ways is the decision to have no integration at all between two [Bounded Contexts](../bounded-context/). Each context meets its needs on its own, even if that means some duplicated data or functionality, because connecting them would cost more than it returns. It is the cheapest relationship on the [Context Map](../context-map/) to maintain, and the one teams most often overlook.

## Intent

Free two teams from the cost of coordinating and translating when their contexts have little real need for each other, so each can develop a simple, specialized solution within its own scope.

## Problem

A hotel group builds a new guest app for mobile check-in. The product manager lists everything the app could show, and one item is "loyalty points balance". Loyalty lives in a 15-year-old system run by a separate department. It has no API, only a nightly batch export to the data warehouse and a web screen for front-desk staff.

The app team estimates the integration. They would need the loyalty team to build an API (not on their roadmap), or they would need to read the warehouse export (a day stale and owned by yet another team), plus an [Anti-Corruption Layer](../anti-corruption-layer/) to translate the loyalty system's member records, plus identity matching between app accounts and loyalty numbers. Realistically, three months and two teams' goodwill.

Then someone asks what guests would do with their points balance in a check-in app. The answer: almost nothing. Guests check points rarely, and the loyalty website already shows them. The integration would cost a quarter of the team's year for a feature few people would notice.

Every architect has seen the opposite reflex: because two systems touch related concepts, someone decides they must be connected. The connection becomes a dependency, the dependency becomes a coordination burden, and the burden slows both teams for years.

## Context and forces

- **Integration is always expensive.** It requires agreements, translation, testing across teams, monitoring, and coordinated releases. Those costs continue for the life of the connection.
- **Not every relationship carries value.** Two contexts can share a concept (guests, products, employees) without needing to share data about it.
- **[Duplication](https://en.wikipedia.org/wiki/Duplicate_code) is sometimes cheaper than coupling.** Rebuilding a small capability locally can cost far less than depending on someone else's.
- **Teams want autonomy.** Each dependency gives another team a veto over your schedule.
- **Users can bridge gaps.** A link to another application, or a human process, can meet a rare need with no system integration.
- **Requirements change.** A context that does not need integration today might need it next year, and reversing Separate Ways later means building the integration from scratch.

## Solution

Declare that a bounded context has no connection to the others, and let developers find simple, specialized solutions within that small scope. Record the decision on the context map, with the reasoning, so that it reads as a choice and not an omission.

Separate Ways does not mean the two contexts share nothing at all in the real world. It means:

- **No runtime dependency.** Neither context calls the other or consumes its events.
- **No shared code or schema.** No [Shared Kernel](../shared-kernel/), no shared database tables.
- **Local solutions for local needs.** If each context needs a little of the same capability, each builds its own simple version.
- **Optional human or UI-level bridging.** A hyperlink, a manual procedure, or a periodic report may connect the two for users without creating a software dependency.

The participants are simply the two (or more) bounded contexts, their teams, and the context map entry that records their deliberate independence.

This differs from the other relationships in a clear way. [Conformist](../conformist/) and [Anti-Corruption Layer](../anti-corruption-layer/) both assume you integrate and decide how. [Partnership](../partnership/), [Customer-Supplier](../customer-supplier/), and Shared Kernel describe how teams coordinate an integration. Separate Ways decides that there is nothing to coordinate.

## Structure

```mermaid
flowchart LR
    subgraph App["Guest app context"]
        CheckIn["Mobile check-in"]
        Perks["Simple local perks<br/>(app-only offers)"]
    end
    subgraph Loyalty["Loyalty context"]
        Members["Member accounts"]
        Points["Points ledger"]
    end
    CheckIn -. "deep link only, no data exchange" .-> Web["Loyalty website"]
    Web --- Members
```

There is no arrow between the guest app's model and the loyalty model. The guest app offers its own simple, app-only perks instead of real loyalty points, and links out to the loyalty website when a guest wants to see points. The dotted link is a navigation path for a person, not a data flow between systems.

## Example

The guest app keeps its own tiny perks catalog instead of integrating with the loyalty platform. It also builds a deep link so guests can jump to the loyalty website, where they sign in separately. Nothing in this code calls the loyalty system or depends on its model.

```typescript
// The guest app's own small model. It does not mirror loyalty tiers or points.
export interface Stay {
  confirmationCode: string;
  propertyCode: string;
  arrival: string;   // ISO date, for example "2026-12-20"
  nights: number;
  roomType: "standard" | "deluxe" | "suite";
  bookedViaApp: boolean;
}

export interface AppPerk {
  code: string;
  title: string;
  description: string;
}

type PerkRule = { perk: AppPerk; applies: (stay: Stay) => boolean };

// A local, deliberately simple rule set owned by the app team.
const PERK_RULES: PerkRule[] = [
  {
    perk: { code: "LATE-CHECKOUT", title: "Late checkout", description: "Check out as late as 1 p.m. at no charge." },
    applies: (stay) => stay.bookedViaApp,
  },
  {
    perk: { code: "WELCOME-DRINK", title: "Welcome drink", description: "One drink at the lobby bar on arrival day." },
    applies: (stay) => stay.nights >= 3,
  },
  {
    perk: { code: "SUITE-BREAKFAST", title: "Breakfast included", description: "Daily breakfast for two." },
    applies: (stay) => stay.roomType === "suite",
  },
];

export function perksFor(stay: Stay): AppPerk[] {
  return PERK_RULES.filter((rule) => rule.applies(stay)).map((rule) => rule.perk);
}

// A link for people, not an integration between systems.
export function loyaltyWebsiteLink(stay: Stay): URL {
  const url = new URL("https://loyalty.example-hotels.com/account");
  url.searchParams.set("utm_source", "guest-app");
  url.searchParams.set("property", stay.propertyCode);
  return url;
}
```

The check-in screen composes these without ever knowing that the loyalty system exists.

```typescript
interface CheckInScreen {
  greeting: string;
  perks: AppPerk[];
  pointsLink: { label: string; href: string };
}

export function buildCheckInScreen(guestFirstName: string, stay: Stay): CheckInScreen {
  return {
    greeting: `Welcome, ${guestFirstName}. Your room is almost ready.`,
    perks: perksFor(stay),
    pointsLink: { label: "View your loyalty points", href: loyaltyWebsiteLink(stay).toString() },
  };
}

const screen = buildCheckInScreen("Dana", {
  confirmationCode: "HX7Q2M",
  propertyCode: "SEA-DT",
  arrival: "2026-12-20",
  nights: 3,
  roomType: "deluxe",
  bookedViaApp: true,
});
console.log(screen.perks.map((p) => p.code)); // ["LATE-CHECKOUT", "WELCOME-DRINK"]
```

The trade is visible. The app's perks are not loyalty benefits, and a gold-tier member will not see tier benefits in the app. The team accepted that, because the alternative was a quarter of integration work for a feature with little value. If gold-tier members later complain loudly, the context map entry tells the next team exactly what was decided and why, and the integration can be planned properly.

## When to use

- The value of connecting two contexts is low compared with the cost of building and maintaining the connection.
- The other system has no usable interface, and creating one would require another team's roadmap.
- The overlap between the contexts is small enough that each can solve it locally with simple code or data.
- Users can bridge the gap themselves with a link, a manual step, or a report, and they rarely need to.
- Organizational distance is large: different departments, companies, or regulatory regimes make coordination slow.
- You are deciding where not to spend effort, so that your [Core Domain](../core-domain/) gets more of it.

## When to not use

- Users need consistent, up-to-date information across both contexts, and inconsistency would cause real harm (double bookings, wrong prices, compliance violations).
- The duplicated capability is large or complex, so building it twice is more expensive than integrating once.
- The duplicated data must stay in sync. Two independently maintained copies of the same fact drift apart quickly.
- The two contexts are central to the same business process. Separating them pushes integration work onto people, who will do it with spreadsheets and copy-paste.
- You are using "Separate Ways" to avoid a hard conversation with another team. If integration is valuable, negotiate a [Customer-Supplier](../customer-supplier/) or [Partnership](../partnership/) relationship instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No integration code, contracts, or cross-team coordination | Duplicated functionality or data in each context |
| Each team moves at its own pace with full autonomy | Users may see inconsistent information or need to switch applications |
| Simple, specialized local solutions | Reversing the decision later means building integration from scratch |
| Removes runtime coupling and cascading failures between contexts | Opportunities that need combined data are harder to seize |
| Frees effort for more valuable work | Can be mistaken for neglect unless the decision is recorded |

The central tension is between the costs of coupling and the costs of duplication. The [Don't Repeat Yourself](../dont-repeat-yourself/) instinct pushes toward one shared implementation. But DRY is about knowledge within a design, and across bounded contexts the same word often means different knowledge. When two contexts would share only a little, duplication is cheap and local, while coupling is expensive and spreads. Choose Separate Ways when the integration's value is clearly small, and write down the conditions under which you would revisit.

## Implementation notes

- **Record the decision.** Put the relationship on the context map with a short rationale and a revisit trigger, such as "integrate if more than 5% of support tickets mention points".
- **Keep local solutions small.** If your local version of the other context's capability starts growing, that is a sign the decision should be revisited, not that you should build a second loyalty system.
- **Name things differently.** Calling the app's feature "perks" instead of "loyalty benefits" keeps users and developers from expecting it to match the other system.
- **Prefer UI-level bridges.** Links and embedded navigation help users without creating data dependencies.
- **Watch for hidden integration.** A nightly script that copies a table "just this once" is an integration. Either own it as one or remove it.
- **Revisit periodically.** Context maps change as the business changes; review Separate Ways relationships when strategy shifts.

## Known uses

- Evans describes the pattern in *Domain-Driven Design* with the observation that integration is always expensive and sometimes the benefit is small, and the 2015 *Domain-Driven Design Reference* keeps it among the context-mapping patterns.
- Microsoft's domain analysis guide lists Separate Ways among the context relationships to consider when modeling microservices.
- Many organizations run internal tools (expense reporting, help desks, room booking) that keep their own employee or customer lists rather than integrating with every other system, linking out where needed.

## Related patterns

- [Context Map](../context-map/): where Separate Ways is recorded so that the absence of integration reads as a decision.
- [Bounded Context](../bounded-context/): the units being kept apart.
- [Conformist](../conformist/): the opposite extreme, integrating by adopting the other model completely.
- [Anti-Corruption Layer](../anti-corruption-layer/): integration with full translation; the expensive alternative that Separate Ways avoids.
- [Shared Kernel](../shared-kernel/): the tightest coupling between contexts; Separate Ways is the loosest.
- [Partnership](../partnership/): close coordination between two teams; appropriate when integration value is high, which is the opposite case.
- [Customer-Supplier](../customer-supplier/): the relationship to negotiate when integration really is worth it.
- [Don't Repeat Yourself](../dont-repeat-yourself/): the principle Separate Ways seems to violate, and why it does not apply across context boundaries.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 14, "Maintaining Model Integrity". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 3, "Context Maps". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, chapter 4, "Integrating Bounded Contexts". <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, "Using domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, "Context Mapping" reference and cheat sheet. <https://github.com/ddd-crew/context-mapping>
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, 20th anniversary edition, Addison-Wesley, 2019 (on DRY as a rule about knowledge, not code).
- Wikipedia, "Domain-driven design". <https://en.wikipedia.org/wiki/Domain-driven_design>
