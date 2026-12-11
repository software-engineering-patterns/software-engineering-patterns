---
title: Two-Pizza Team
slug: two-pizza-team
category: organizational
kind: pattern
summary: Keep each team small enough that two pizzas can feed it, and give it full ownership of a well-defined piece of the product so it can move without asking permission.
aliases:
  - Two-Pizza Rule
  - Small Autonomous Team
tags:
  - team-size
  - team-organization
  - autonomy
  - ownership
related:
  - stream-aligned-team
  - cross-functional-team
  - feature-team
  - conways-law
  - inverse-conway-maneuver
  - service-per-team
  - microservice-architecture
  - adding-people-to-a-late-project
---

# Two-Pizza Team

## Summary

A two-pizza team is small enough to be fed by two pizzas, which in practice means somewhere between five and ten people. The size is the memorable part, but the pattern only works when the small team also owns something end to end: a service, a business capability, or a slice of the product, with the authority to change, release, and operate it. Small size keeps communication cheap; ownership keeps the team from needing permission.

## Also known as

Two-Pizza Rule, Small Autonomous Team. Amazon later described an evolution of the idea under the name "single-threaded leader" teams, where the emphasis moved from head count to having one leader and one team focused entirely on one thing.

## Intent

Limit team size so that coordination stays inside the team and stays cheap, and pair that limit with clear ownership boundaries so that most work can be finished by one team without waiting on others.

## Problem

Picture an online retailer whose checkout, catalog, and order history all live in one codebase maintained by a single "web team" of 28 engineers. Every Monday there is a two-hour planning meeting that most people sit through silently. A change to the promotion engine needs sign-off from three senior engineers who are each booked for days. Two developers spend a week building overlapping versions of the same discount calculation because neither knew the other had started. Releases happen every three weeks because nobody can say with confidence that the 28 people's changes do not break each other.

Management's response is to hire. Six new engineers join. Velocity goes down. This is [Brooks's law](https://en.wikipedia.org/wiki/Brooks%27s_law) at work: every new person adds communication paths, ramp-up cost, and coordination overhead. With 28 people there are 378 possible pairwise conversations; with 34 there are 561. Nobody has those conversations, so knowledge fragments and people make decisions on stale assumptions.

The problem is not that the engineers are slow. It is that the unit of work (the team) is too large to coordinate informally and too entangled to coordinate formally.

## Context and forces

- **Communication cost grows faster than head count.** The number of pairwise channels is n(n-1)/2, so doubling the team roughly quadruples the paths.
- **Individual effort drops in large groups.** The [Ringelmann effect](https://en.wikipedia.org/wiki/Ringelmann_effect) and [social loafing](https://en.wikipedia.org/wiki/Social_loafing) describe how people contribute less when their contribution is harder to see.
- **Small teams cannot do everything.** A team of six cannot own a whole e-commerce platform. Something has to be split, and splitting creates boundaries.
- **Boundaries create dependencies.** Every split introduces interfaces between teams, and badly placed boundaries turn into queues of cross-team requests.
- **Autonomy needs ownership.** A small team that must ask a database group, a release group, and an architecture board before shipping is small but not fast.
- **Teams need enough redundancy.** Too small, and one vacation or resignation stalls the team.

## Solution

Cap team size at the point where everybody can stay informed through conversation: two pizzas is the folk measure, and five to nine people is the common practical range. Then carve the system so that each team owns a coherent part of it, with a published interface to the rest of the organization.

The participants are:

- **The team**: five to nine people with the skills to build, test, release, and run what they own. That usually makes it a [Cross-Functional Team](../cross-functional-team/).
- **The owned scope**: a service, a set of services, or a business capability such as "pricing" or "returns". Ownership includes on-call, backlog, and roadmap.
- **The interface**: an API, event stream, or documented contract through which other teams consume the scope. Teams talk through interfaces far more often than through meetings.
- **The single owner of priorities**: one leader or product owner who sets the team's priorities, so the team does not serve several masters.
- **A fitness metric**: a measure of the team's own outcome (conversion rate for checkout, refund latency for returns) that the team can move without others.

The structural move is to split along business capabilities, not along technical layers. A small "database team" or "front-end team" is still dependent on every other team for every feature. [Conway's Law](../conways-law/) predicts that your architecture will mirror these team boundaries, so the [Inverse Conway Maneuver](../inverse-conway-maneuver/) suggests drawing the team boundaries where you want the architecture boundaries to be.

## Structure

```mermaid
flowchart LR
    subgraph Checkout["Checkout team (6)"]
        C[checkout-service]
    end
    subgraph Pricing["Pricing team (7)"]
        P[pricing-service]
        PR[promotions-service]
    end
    subgraph Catalog["Catalog team (5)"]
        CA[catalog-service]
    end
    C -- "GET /prices" --> P
    C -- "GET /products" --> CA
    PR -- "price-changed events" --> CA
```

Each box is a team with a head count inside the limit, and each owns its services completely. Arrows are interfaces, not meetings: the checkout team consumes pricing through an API and can ship on its own schedule as long as it honors the contract. When the arrows between two teams become heavy (many calls, frequent joint changes), that is a sign the boundary is in the wrong place.

## Example

Organizational patterns are not implemented in code, but they can be checked in code. Many companies keep a service catalog (Backstage and similar tools) that records which team owns which component. The TypeScript below is a catalog lint that runs in continuous integration. It flags teams over the size limit, services with no owner or several owners, and teams that have become hubs of cross-team dependencies, which usually means a boundary is misplaced.

```typescript
interface Team {
  id: string;
  members: readonly string[];
  productOwner: string;
}

interface Service {
  name: string;
  owners: readonly string[];   // team ids
  dependsOn: readonly string[]; // service names
}

interface Finding {
  severity: "error" | "warning";
  subject: string;
  message: string;
}

interface CatalogPolicy {
  maxTeamSize: number;           // the two-pizza limit
  minTeamSize: number;           // below this, one absence stalls the team
  maxCrossTeamDependencies: number;
}

const pairwiseChannels = (size: number): number => (size * (size - 1)) / 2;

export function lintCatalog(
  teams: readonly Team[],
  services: readonly Service[],
  policy: CatalogPolicy,
): Finding[] {
  const findings: Finding[] = [];
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const ownerOf = new Map<string, string>();

  for (const team of teams) {
    const size = team.members.length;
    if (size > policy.maxTeamSize) {
      findings.push({
        severity: "error",
        subject: team.id,
        message: `${size} members (${pairwiseChannels(size)} channels); split along a business capability`,
      });
    } else if (size < policy.minTeamSize) {
      findings.push({ severity: "warning", subject: team.id, message: `only ${size} members; fragile to absence` });
    }
  }

  for (const service of services) {
    const known = service.owners.filter((id) => teamById.has(id));
    if (known.length === 0) {
      findings.push({ severity: "error", subject: service.name, message: "no owning team" });
    } else if (known.length > 1) {
      findings.push({
        severity: "error",
        subject: service.name,
        message: `shared by ${known.join(", ")}; shared ownership means nobody owns it`,
      });
    } else {
      ownerOf.set(service.name, known[0]!);
    }
  }

  const crossTeamEdges = new Map<string, Set<string>>();
  for (const service of services) {
    const from = ownerOf.get(service.name);
    if (!from) continue;
    for (const dep of service.dependsOn) {
      const to = ownerOf.get(dep);
      if (to && to !== from) {
        const set = crossTeamEdges.get(from) ?? new Set<string>();
        set.add(to);
        crossTeamEdges.set(from, set);
      }
    }
  }
  for (const [teamId, others] of crossTeamEdges) {
    if (others.size > policy.maxCrossTeamDependencies) {
      findings.push({
        severity: "warning",
        subject: teamId,
        message: `depends on ${others.size} other teams (${[...others].join(", ")}); review boundaries`,
      });
    }
  }
  return findings;
}
```

Here it is in use, as a step in the pipeline that owns the catalog repository:

```typescript
const teams: Team[] = [
  { id: "checkout", productOwner: "amara", members: ["amara", "li", "jo", "sam", "ravi", "eve"] },
  { id: "pricing", productOwner: "nico", members: ["nico", "ana", "tom", "kai", "mia", "ben", "zoe", "lee", "ida", "max", "ola"] },
  { id: "catalog", productOwner: "uma", members: ["uma", "raj", "ivy"] },
];

const services: Service[] = [
  { name: "checkout-service", owners: ["checkout"], dependsOn: ["pricing-service", "catalog-service", "tax-service"] },
  { name: "pricing-service", owners: ["pricing"], dependsOn: [] },
  { name: "promotions-service", owners: ["pricing", "catalog"], dependsOn: ["catalog-service"] },
  { name: "catalog-service", owners: ["catalog"], dependsOn: [] },
  { name: "tax-service", owners: [], dependsOn: [] },
];

const findings = lintCatalog(teams, services, { maxTeamSize: 9, minTeamSize: 4, maxCrossTeamDependencies: 3 });
for (const f of findings) console.log(`[${f.severity}] ${f.subject}: ${f.message}`);
// [error] pricing: 11 members (55 channels); split along a business capability
// [warning] catalog: only 3 members; fragile to absence
// [error] promotions-service: shared by pricing, catalog; shared ownership means nobody owns it
// [error] tax-service: no owning team
if (findings.some((f) => f.severity === "error")) throw new Error("catalog policy violated");
```

The output is a conversation starter, not a verdict. An 11-person pricing team might split into "base pricing" and "promotions", which also resolves the shared ownership of `promotions-service`. The point of putting the rule in code is that the organization notices drift the week it happens instead of a year later.

## When to use

- A team has grown past about ten people and meetings, planning, and code review have become visibly slower.
- You are moving toward independently deployable services, and you need each service to have exactly one accountable owner.
- The product can be split into business capabilities that change for different reasons (search, checkout, returns, notifications).
- You want teams to own outcomes (a metric) rather than output (a list of tickets).
- You are scaling an engineering organization and want growth to add teams rather than enlarge existing ones.

## When to not use

- The whole product is small enough for one team. Splitting a ten-person company into two teams of five adds a boundary and buys nothing.
- The work cannot be partitioned yet, for example in an early prototype where the domain model changes weekly. Keep one team until stable seams appear.
- You plan to shrink teams without giving them ownership, release authority, or operational access. Small dependent teams are worse than one large team, because every feature now needs a cross-team negotiation.
- The work requires deep, rare expertise that cannot be spread across several small teams. Consider a [Complicated-Subsystem Team](../complicated-subsystem-team/) instead of forcing that expertise into every team.
- You are using team size as a headcount control or a way to cut costs. The pattern is about flow, and applying it as a budget rule produces understaffed teams with full scope.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Few communication channels; decisions happen in conversation | More teams means more interfaces to design, version, and maintain |
| Clear ownership and accountability for each component | Work that spans capabilities requires cross-team coordination |
| Teams can release on their own schedule | Duplication across teams (similar tooling, similar code) is likely |
| Growth adds teams instead of slowing existing ones | Small teams are sensitive to absences and turnover |
| A team's metric makes its impact visible | Bad boundaries lock in bad architecture, per Conway's Law |

The central tension is between local speed and global coherence. Small, autonomous teams move fast inside their boundary, and the price is paid at the boundaries: integration work, API contracts, and a steady temptation to duplicate. The pattern pays off when the boundaries match the way the business actually changes, so that most work stays inside one team. When most features cross three teams, the organization has optimized each team and slowed the whole, and the fix is to redraw boundaries, not to add coordination meetings.

## Implementation notes

- **Size is a ceiling, not a target.** Five to seven is a comfortable range. Below four, the team cannot absorb absences; above nine, sub-groups start forming on their own.
- **Own the run, not only the build.** A team that throws code over a wall to operations is not autonomous. Give each team its own deployment pipeline, dashboards, and on-call rotation.
- **One backlog, one priority owner.** If two product managers can each add top-priority work, the team is effectively two half-teams.
- **Split by capability, not by layer.** A small front-end team and a small back-end team are two teams that must coordinate on every feature. Prefer [Feature Team](../feature-team/) or [Stream-Aligned Team](../stream-aligned-team/) boundaries.
- **Watch dependency maps.** Track which teams block which others. A team that appears in every dependency chain is either a platform (make it a [Platform Team](../platform-team/) with self-service interfaces) or a sign of a misplaced boundary.
- **Keep teams stable.** Moving people between teams every quarter destroys the shared context that makes small teams effective. Move work to teams, not teams to work.
- **Expect duplication and manage it lightly.** Some overlap is the price of autonomy; shared libraries and a [Golden Path](../golden-path/) reduce it without reintroducing central approval.

## Known uses

- Amazon popularized the rule. Its AWS whitepaper "Introduction to DevOps on AWS" quotes Jeff Bezos: "We try to create teams that are no larger than can be fed by two pizzas." Brad Stone's history of the company and the Working Backwards book by two former Amazon executives describe how the rule developed and how it later evolved toward single-threaded leaders.
- The Scrum Guide recommends that Scrum Teams typically have 10 or fewer people.
- Team Topologies recommends teams of roughly five to nine people, grounded in research on group size such as [Dunbar's number](https://en.wikipedia.org/wiki/Dunbar%27s_number).
- Spotify's squad model, described by Henrik Kniberg and Anders Ivarsson in 2012, used small, autonomous squads with end-to-end responsibility.

## Related patterns

- [Cross-Functional Team](../cross-functional-team/): the skill mix that lets a small team finish work without handoffs.
- [Feature Team](../feature-team/): a way to draw the boundary so a small team can deliver whole customer features.
- [Stream-Aligned Team](../stream-aligned-team/): the Team Topologies name for a small team aligned to a flow of business change.
- [Conway's Law](../conways-law/): explains why team boundaries become system boundaries.
- [Inverse Conway Maneuver](../inverse-conway-maneuver/): deliberately shaping teams to get the architecture you want.
- [Service per Team](../service-per-team/): the microservice-side version of one owner per component.
- [Microservice Architecture](../microservice-architecture/): the architecture style that often accompanies small autonomous teams.
- [Adding People to a Late Project](../adding-people-to-a-late-project/): the anti-pattern that growing a team instead of adding teams invites.

## References and further reading

- Martin Fowler, "Two Pizza Team", martinfowler.com, 2023. <https://martinfowler.com/bliki/TwoPizzaTeam.html>
- Amazon Web Services, "Introduction to DevOps on AWS", AWS whitepaper, section "Communication and collaboration". <https://docs.aws.amazon.com/whitepapers/latest/introduction-devops-aws/communication-collaboration.html>
- Colin Bryar and Bill Carr, *Working Backwards: Insights, Stories, and Secrets from Inside Amazon*, St. Martin's Press, 2021.
- Brad Stone, *The Everything Store: Jeff Bezos and the Age of Amazon*, Little, Brown and Company, 2013.
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, anniversary edition, Addison-Wesley, 1995. <https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- J. Richard Hackman, *Leading Teams: Setting the Stage for Great Performances*, Harvard Business School Press, 2002.
- Ken Schwaber and Jeff Sutherland, *The Scrum Guide*, 2020. <https://scrumguides.org/scrum-guide.html>
- Henrik Kniberg and Anders Ivarsson, "Scaling Agile @ Spotify with Tribes, Squads, Chapters and Guilds", 2012.
