---
title: Inverse Conway Maneuver
slug: inverse-conway-maneuver
category: organizational
kind: pattern
summary: Design your team structure to match the software architecture you want, so that Conway's Law pulls the system toward that architecture instead of away from it.
aliases:
  - Reverse Conway Maneuver
  - Inverse Conway
tags:
  - organization
  - architecture
  - team-topology
  - socio-technical
related:
  - conways-law
  - stream-aligned-team
  - service-per-team
  - bounded-context
  - decompose-by-subdomain
  - microservice-architecture
  - architecture-fitness-function
  - distributed-monolith
---

# Inverse Conway Maneuver

## Summary

The Inverse Conway Maneuver turns [Conway's Law](../conways-law/) from an observation into a tool. Instead of letting your current teams dictate the architecture, you decide which architecture you want, then shape teams, ownership, and communication paths to match it. The organization becomes the first draft of the design.

## Also known as

Reverse Conway Maneuver, or simply "inverse Conway". The Thoughtworks Technology Radar placed it in the Trial ring in January 2015, and *Team Topologies* by Matthew Skelton and Manuel Pais made it a central idea of team design.

## Intent

Get a target architecture by first building the team structure that would naturally produce it, and then keep team boundaries and system boundaries aligned as both evolve.

## Problem

A logistics company runs a single shipping platform. Its engineering department is organized by technical layer: a frontend team, an API team, a data team, and an operations team. Leadership wants to split the platform into services for quoting, booking, tracking, and billing, so that each part of the business can move at its own pace.

The architects publish a beautiful target diagram with four services, each owning its data. Then nothing much happens. The API team splits its code into four folders, but it still releases them together because it is one team with one backlog. The data team keeps one shared schema, because it is one team and that is how it can manage the work. The frontend team keeps a single app that calls all four "services" through a shared client. Every feature still needs every team. After eighteen months, there are four deployables that must ship together and share a database: a [Distributed Monolith](../distributed-monolith/).

The architecture failed because the organization was still shaped like the old one. Conway's Law was working against the plan every day, in every planning meeting and every handoff, and no diagram could outvote it.

## Context and forces

- **Communication shapes design.** Teams build interfaces where they have to coordinate and merge code where they do not.
- **Architecture plans are weak, team structures are strong.** People follow their backlog, their manager, and their on-call rotation, not a diagram on a wiki.
- **Reorganizing is costly.** It disrupts relationships, careers, and delivery. Doing it twice because the first attempt was wrong is worse.
- **Existing code resists new teams.** New teams inherit a codebase whose seams were drawn by the old teams, so for a while ownership will be messy.
- **Cognitive load is finite.** A team can own only so much domain and technology before quality drops. The target boundaries have to fit what a team can hold in its head.
- **The business keeps moving.** You must keep delivering features while the structure changes.

## Solution

Work backward from the architecture you want to the teams that would produce it.

1. **Choose the target boundaries.** Base them on business capabilities or subdomains (see [Decompose by Subdomain](../decompose-by-subdomain/) and [Bounded Context](../bounded-context/)), sized so that one team can own each one.
2. **Design teams around those boundaries.** Form long-lived, cross-functional teams, usually [Stream-Aligned Teams](../stream-aligned-team/), each owning one boundary end to end: user interface, logic, data, and operation.
3. **Assign explicit ownership.** Every module, service, pipeline, and database gets exactly one owning team. Shared ownership of a component quietly recreates the old communication paths.
4. **Shape the communication paths.** Decide which teams should talk often (they collaborate on an emerging interface) and which should interact only through a stable API. Make the second kind the default.
5. **Move the code toward the teams.** Refactor gradually, often with a [Strangler Fig Application](../strangler-fig-application/), so that each team's code becomes separately buildable and deployable.
6. **Guard the boundaries.** Use [Architecture Fitness Functions](../architecture-fitness-function/) that fail the build when code crosses a team boundary other than through its published interface.

The participants are:

- **Target architecture**: the boundaries you want, expressed as domains or services.
- **Teams**: long-lived groups that each own one or more boundaries.
- **Ownership map**: the authoritative record of which team owns what.
- **Interaction modes**: how teams are expected to work with each other (collaboration, consuming a service, facilitation, in *Team Topologies* terms).
- **Guardrails**: automated checks that keep the code aligned with the ownership map.

## Structure

```mermaid
flowchart TB
    T[Target architecture: quoting, booking, tracking, billing] --> O[Design teams around target boundaries]
    O --> Q[Quoting team]
    O --> B[Booking team]
    O --> K[Tracking team]
    O --> L[Billing team]
    Q --> QS[Quoting service and data]
    B --> BS[Booking service and data]
    K --> KS[Tracking service and data]
    L --> LS[Billing service and data]
    QS -- published API --> BS
    BS -- events --> KS
    BS -- events --> LS
    G[Fitness functions] -. enforce .-> QS
    G -. enforce .-> BS
    G -. enforce .-> KS
    G -. enforce .-> LS
```

The sequence runs top to bottom. The target architecture comes first, the teams are designed from it, and each team then builds and owns one part. Interfaces between services correspond to the planned interaction paths between teams. Fitness functions keep the code honest when deadlines tempt someone to take a shortcut across a boundary.

## Example

The maneuver is mostly organizational, but the guardrails are code. This TypeScript check runs in continuous integration over a monorepo. It reads the ownership map that encodes the target team structure and fails when one team's code imports another team's internals instead of its public entry point. Infrastructure such as separate deployment pipelines and database permissions enforces the same rules at runtime.

```typescript
type Team = "quoting" | "booking" | "tracking" | "billing" | "platform";

interface Boundary {
  team: Team;
  root: string;      // directory the team owns
  publicApi: string; // the only file other teams may import
}

interface ImportEdge {
  file: string;      // importing file
  specifier: string; // resolved path of the imported module
}

interface Violation {
  file: string;
  imported: string;
  fromTeam: Team;
  toTeam: Team;
  reason: string;
}

// The target organization, expressed as code. Changing a team boundary is a reviewed change here.
const boundaries: readonly Boundary[] = [
  { team: "quoting", root: "domains/quoting/", publicApi: "domains/quoting/index.ts" },
  { team: "booking", root: "domains/booking/", publicApi: "domains/booking/index.ts" },
  { team: "tracking", root: "domains/tracking/", publicApi: "domains/tracking/index.ts" },
  { team: "billing", root: "domains/billing/", publicApi: "domains/billing/index.ts" },
  { team: "platform", root: "platform/", publicApi: "platform/index.ts" },
];

// Allowed team-to-team dependencies. Anything else needs a conversation, not just a pull request.
const allowed: ReadonlyMap<Team, ReadonlySet<Team>> = new Map([
  ["quoting", new Set<Team>(["platform"])],
  ["booking", new Set<Team>(["quoting", "platform"])],
  ["tracking", new Set<Team>(["platform"])], // learns about bookings through events only
  ["billing", new Set<Team>(["platform"])],
  ["platform", new Set<Team>()],
]);

function boundaryOf(path: string): Boundary | undefined {
  return boundaries.find((b) => path.startsWith(b.root));
}

export function checkTeamBoundaries(edges: readonly ImportEdge[]): Violation[] {
  const violations: Violation[] = [];

  for (const { file, specifier } of edges) {
    const from = boundaryOf(file);
    const to = boundaryOf(specifier);
    if (!from || !to || from.team === to.team) continue;

    if (!allowed.get(from.team)?.has(to.team)) {
      violations.push({
        file, imported: specifier, fromTeam: from.team, toTeam: to.team,
        reason: `${from.team} may not depend on ${to.team}; agree an interaction mode first`,
      });
    } else if (specifier !== to.publicApi) {
      violations.push({
        file, imported: specifier, fromTeam: from.team, toTeam: to.team,
        reason: `import ${to.publicApi} instead of ${to.team} internals`,
      });
    }
  }
  return violations;
}
```

A CI step feeds it the resolved import graph (from the TypeScript compiler API or a tool such as dependency-cruiser) and fails on any violation:

```typescript
const edges: ImportEdge[] = [
  { file: "domains/booking/createBooking.ts", specifier: "domains/quoting/index.ts" },
  { file: "domains/booking/createBooking.ts", specifier: "domains/quoting/pricing/surcharges.ts" },
  { file: "domains/tracking/eta.ts", specifier: "domains/booking/repository.ts" },
  { file: "domains/billing/invoice.ts", specifier: "platform/index.ts" },
];

const violations = checkTeamBoundaries(edges);
for (const v of violations) {
  console.error(`${v.file} -> ${v.imported}: ${v.reason}`);
}
if (violations.length > 0) {
  throw new Error(`${violations.length} team boundary violation(s)`);
}
// booking reaches into quoting internals; tracking reads booking's repository directly.
```

The interesting part is the `allowed` map. It encodes the planned communication structure. When the tracking team wants to read booking data directly, the check fails, and the fix is a decision between teams (publish an event, add an API) rather than a quiet shortcut. The guardrail turns Conway's Law into a reviewable, versioned artifact.

## When to use

- You have a target architecture that the current team structure cannot produce, for example layer-based teams and a goal of capability-based services.
- You are starting a large new product and can design teams before the code exists, which is the cheapest moment.
- A migration to microservices or a [Modular Monolith](../modular-monolith/) keeps stalling because every change needs several teams.
- Teams constantly wait on each other, and analysis shows the waits follow team boundaries rather than domain boundaries.
- You are growing past the point where everyone can coordinate informally, roughly beyond two or three teams.

## When to not use

- You do not yet understand the domain well enough to pick stable boundaries. Reorganizing around guesses bakes the guesses in; start with a [Modular Monolith](../modular-monolith/) and learn.
- The organization is a single team. There is no inter-team communication structure to change.
- The real constraint is elsewhere, such as slow manual testing or a release approval board. New teams will not fix that.
- You cannot actually change team structures, reporting lines, or ownership. Announcing the maneuver without the authority to do it produces a reorganization on paper only.
- As an annual ritual. Frequent reorganizations destroy the trust and domain knowledge that make long-lived teams effective.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Uses Conway's Law as a force for the architecture instead of against it | Requires real organizational authority, not just architectural influence |
| Reduces coordination for most changes once teams own whole capabilities | Disrupts people, relationships, and delivery during the transition |
| Makes ownership explicit, which improves operations and accountability | Wrong boundaries are expensive to undo, because they are now people as well as code |
| Gives architects and managers a shared vocabulary | Some specialist skills get spread thin across many teams |
| Pairs well with automated boundary checks | Existing shared components and databases stay messy for a long time |

The central tension is between commitment and learning. The maneuver works because team boundaries are sticky, and that same stickiness makes mistakes costly. Pick boundaries you are confident about, around stable business capabilities, and leave uncertain areas inside one team until you understand them. Treat the ownership map as a living document that changes through a deliberate, reviewed process, not through a surprise reorganization.

## Implementation notes

- **Start with ownership, not with org charts.** Teams can be re-pointed at new boundaries before reporting lines change. Clear ownership of code and services is the part that changes the communication structure.
- **Budget team cognitive load.** *Team Topologies* recommends sizing a team's responsibilities to what it can understand and operate. If a boundary is too big for one team, split the domain or move undifferentiated work to a [Platform Team](../platform-team/).
- **Handle hard specialist areas separately.** A domain that needs deep expertise (pricing optimization, video encoding) may suit a [Complicated-Subsystem Team](../complicated-subsystem-team/) rather than being forced into a stream-aligned team.
- **Plan the transition.** Moving code to new owners takes months. Use an explicit migration board that lists each component, its current owner, and its target owner.
- **Help teams with new skills.** A team that suddenly owns its database and on-call needs coaching. An [Enabling Team](../enabling-team/) can bridge that gap for a while.
- **Measure the effect.** Track how many changes touch more than one team, lead time for changes, and deployment frequency, before and after. If cross-team changes do not drop, the boundaries are wrong.
- **Expect the informal network to lag.** People keep asking their old teammates for help. That is fine for a while, but watch for old paths turning into hidden dependencies.

## Known uses

- The Thoughtworks Technology Radar recommended the Inverse Conway Maneuver as a technique to trial in January 2015.
- James Lewis and Martin Fowler's 2014 "Microservices" article describes organizing teams around business capabilities so that the resulting services follow those capabilities.
- Amazon's practice of small, service-owning teams, often summarized as "you build it, you run it", is a widely cited example of designing teams to produce service boundaries.
- *Team Topologies* (2019) builds its team types and interaction modes around applying the maneuver deliberately.

## Related patterns

- [Conway's Law](../conways-law/): the observation this maneuver exploits.
- [Stream-Aligned Team](../stream-aligned-team/): the team type most often created by the maneuver.
- [Service per Team](../service-per-team/): the ownership rule that results when the maneuver targets microservices.
- [Bounded Context](../bounded-context/): a good candidate for a team boundary.
- [Decompose by Subdomain](../decompose-by-subdomain/): a method for choosing the target boundaries.
- [Microservice Architecture](../microservice-architecture/): a frequent target architecture.
- [Architecture Fitness Function](../architecture-fitness-function/): automated checks that keep code aligned with team boundaries.
- [Distributed Monolith](../distributed-monolith/): what you get when you split the code but not the teams.

## References and further reading

- Thoughtworks, "Inverse Conway Maneuver", Technology Radar, January 2015. <https://www.thoughtworks.com/radar/techniques/inverse-conway-maneuver>
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Melvin E. Conway, "How Do Committees Invent?", *Datamation*, April 1968. <https://www.melconway.com/Home/Committees_Paper.html>
- Martin Fowler, "Conway's Law", martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, "Team Topologies", martinfowler.com, 2023. <https://martinfowler.com/bliki/TeamTopologies.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021.
- Neal Ford, Rebecca Parsons, and Patrick Kua, *Building Evolutionary Architectures*, O'Reilly, 2017.
- Wikipedia, "Conway's law". <https://en.wikipedia.org/wiki/Conway%27s_law>
