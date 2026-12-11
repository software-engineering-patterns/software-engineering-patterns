---
title: Service per Team
slug: service-per-team
category: microservices
kind: pattern
summary: Give each team sole ownership of one service, or a small set of services, that implements a business capability, so the team can change and deploy it without coordinating with others.
aliases:
  - Team-Owned Service
  - You Build It, You Run It
tags:
  - microservices
  - organization
  - team-topology
  - ownership
related:
  - conways-law
  - inverse-conway-maneuver
  - two-pizza-team
  - decompose-by-business-capability
  - decompose-by-subdomain
  - consumer-driven-contracts
  - microservice-architecture
  - modular-monolith
---

# Service per Team

## Summary

Service per Team says each service is owned by exactly one team, and each team owns a service (or a small cluster of services) aligned with a business capability or subdomain. The team designs, builds, deploys, and operates its service, and other teams interact with it only through its API. The point is autonomy: a team can deliver a change from idea to production without waiting on anyone else.

## Also known as

Team-owned service. "You build it, you run it", the phrase Werner Vogels used in a 2006 interview about Amazon's practices, captures the operational half of the idea.

## Intent

Make service boundaries and team boundaries the same, so that the team responsible for a part of the business controls all the code and data for it, and coordination between teams happens through stable APIs instead of shared code and joint releases.

## Problem

A payments company has 80 engineers working on twelve services. Ownership is vague. The checkout service has commits from nine teams in the last quarter. The fraud team changed a shared validation library, and three services broke in production. When the ledger service pages at 3 a.m., the on-call engineer from the platform team has never read its code. Every release needs a coordination meeting because nobody is sure whose change is in which service.

Splitting the monolith into services was supposed to let teams move independently. Instead, teams still have to synchronize, because the services do not belong to anyone in particular. A microservice that five teams edit is a monolith with network calls.

## Context and forces

- **Team autonomy.** Teams go fastest when they can change, test, and deploy without permission from other teams.
- **Cognitive load.** A team can only understand and operate a limited amount of software well.
- **[Conway's Law](../conways-law/).** System structure tends to mirror the communication structure of the organization, whether you plan for it or not.
- **Accountability.** Someone must answer for each service's reliability, security, and evolution.
- **Uneven work.** Business demand is not spread evenly; some capabilities need three teams' worth of work this quarter and almost none next quarter.
- **Collaboration across boundaries.** Features that span services still need teams to agree on APIs and timing.

## Solution

Assign each service one owning team, and shape services so that each team's ownership is about one business area. A team typically owns one service; it may own a few closely related ones, but a service never has two owners.

Ownership means the team:

- decides the service's internal design, language, and data store;
- holds commit and deploy rights to its repository and pipeline;
- runs the service in production and is on call for it;
- publishes and versions the service's API, and keeps it backward compatible for consumers.

Other teams that need a change ask for it, or contribute through a pull request the owners review, the way you would contribute to an open-source project.

The participants are:

- **Team**: a long-lived, cross-functional group, small enough to communicate easily. The [Two-Pizza Team](../two-pizza-team/) heuristic sets the size.
- **Service**: the deployable unit the team owns, drawn by [Decompose by Business Capability](../decompose-by-business-capability/) or [Decompose by Subdomain](../decompose-by-subdomain/).
- **API contract**: the only supported way other teams use the service; often protected by [Consumer-Driven Contracts](../consumer-driven-contracts/).
- **Ownership record**: a service catalog entry stating who owns what, used for access control, alert routing, and questions.

How this differs from its neighbors: [Conway's Law](../conways-law/) is the observation that organizations produce systems shaped like themselves. The [Inverse Conway Maneuver](../inverse-conway-maneuver/) is the strategy of reshaping teams to get the architecture you want. Two-Pizza Team is about team size. Service per Team is the concrete ownership rule that connects a team to the code it controls.

## Structure

```mermaid
flowchart LR
    subgraph T1[Checkout team]
        S1[Checkout service]
    end
    subgraph T2[Ledger team]
        S2[Ledger service]
    end
    subgraph T3[Fraud team]
        S3[Fraud scoring service]
        S3b[Fraud rules admin]
    end
    S1 -- API --> S2
    S1 -- API --> S3
    S3b -- events --> S3
```

Each team box contains only services it owns, and each service sits in exactly one box. Arrows cross team boundaries only through published APIs or events. The fraud team owns two closely related services; that is fine, as long as nobody else owns part of them.

## Example

Ownership has to be machine-readable to stay true. This catalog check runs in continuous integration over every service's metadata file. It enforces single ownership, limits how much a team owns, and derives alert routing and required reviewers from the same record.

```typescript
export interface ServiceRecord {
  name: string;
  owner: string;            // exactly one team
  capability: string;
  tier: 1 | 2 | 3;          // 1 = customer-facing, paged 24x7
  repository: string;
}

export interface Team {
  name: string;
  members: readonly string[];
  onCallSchedule: string;
  maxServices: number;      // agreed cognitive-load budget
}

export class OwnershipCatalog {
  private readonly teams: Map<string, Team>;

  constructor(teams: readonly Team[], private readonly services: readonly ServiceRecord[]) {
    this.teams = new Map(teams.map((t) => [t.name, t]));
  }

  validate(): string[] {
    const problems: string[] = [];
    const seen = new Map<string, string>();

    for (const service of this.services) {
      const previous = seen.get(service.name);
      if (previous) problems.push(`${service.name} is claimed by both ${previous} and ${service.owner}`);
      seen.set(service.name, service.owner);

      const team = this.teams.get(service.owner);
      if (!team) problems.push(`${service.name} is owned by unknown team "${service.owner}"`);
      else if (team.members.length > 10) problems.push(`${team.name} has ${team.members.length} members; split the team`);
    }

    for (const team of this.teams.values()) {
      const owned = this.services.filter((s) => s.owner === team.name);
      if (owned.length > team.maxServices) {
        problems.push(`${team.name} owns ${owned.length} services, budget is ${team.maxServices}`);
      }
      const capabilities = new Set(owned.map((s) => s.capability));
      if (capabilities.size > 1) {
        problems.push(`${team.name} spans capabilities: ${[...capabilities].join(", ")}`);
      }
    }
    return problems;
  }

  ownerOf(serviceName: string): Team {
    const record = this.services.find((s) => s.name === serviceName);
    const team = record && this.teams.get(record.owner);
    if (!team) throw new Error(`no owner for ${serviceName}`);
    return team;
  }

  alertRoute(serviceName: string): { schedule: string; urgent: boolean } {
    const record = this.services.find((s) => s.name === serviceName);
    return { schedule: this.ownerOf(serviceName).onCallSchedule, urgent: record?.tier === 1 };
  }
}

// Usage in CI and in the alerting pipeline.
const catalog = new OwnershipCatalog(
  [
    { name: "checkout", members: ["ana", "bo", "chen", "dev", "eli"], onCallSchedule: "checkout-primary", maxServices: 2 },
    { name: "ledger", members: ["fay", "gus", "hana", "ivo"], onCallSchedule: "ledger-primary", maxServices: 2 },
    { name: "fraud", members: ["jo", "kai", "lena", "mo", "nia"], onCallSchedule: "fraud-primary", maxServices: 3 },
  ],
  [
    { name: "checkout-service", owner: "checkout", capability: "checkout", tier: 1, repository: "git@example.com:pay/checkout.git" },
    { name: "ledger-service", owner: "ledger", capability: "accounting", tier: 1, repository: "git@example.com:pay/ledger.git" },
    { name: "fraud-scoring", owner: "fraud", capability: "fraud", tier: 1, repository: "git@example.com:pay/fraud-scoring.git" },
    { name: "fraud-rules-admin", owner: "fraud", capability: "fraud", tier: 3, repository: "git@example.com:pay/fraud-rules.git" },
  ],
);

const problems = catalog.validate();
if (problems.length > 0) throw new Error(`Ownership check failed:\n${problems.join("\n")}`);

console.log(catalog.alertRoute("ledger-service")); // { schedule: "ledger-primary", urgent: true }
```

The catalog is boring on purpose. Once it exists, the same data drives repository permissions (only the owning team can merge), a CODEOWNERS file, alert routing, and the answer to "who do I ask about the ledger API?". The capability check catches a common drift: a team quietly picking up an unrelated service because it had spare capacity, which slowly dilutes its focus.

## When to use

- You have several teams, roughly five or more, working on one product and slowing each other down.
- Service boundaries are already capability- or subdomain-aligned, or you are about to draw them.
- You want teams to own production operations, not hand services to a separate operations group.
- Frequent, independent deployment is a goal, and joint release trains are the bottleneck.
- Accountability for incidents and security fixes is unclear today.

## When to not use

- You have one or two teams. A [Modular Monolith](../modular-monolith/) with module ownership gives most of the autonomy with far less infrastructure.
- Work is dominated by cross-cutting initiatives that touch every service each quarter. Fixed ownership will create queues; revisit the boundaries first.
- Teams are too small or too junior to run production services, and there is no platform team to make that easy.
- The organization reassigns people between teams every few months. Ownership needs long-lived teams to mean anything.
- You are tempted to create one service per engineer to "give everyone ownership". That multiplies services far beyond what teams can operate.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Teams change and deploy independently | Features spanning several services need cross-team planning |
| Clear accountability for reliability, security, and roadmap | Busy teams become bottlenecks for everyone who depends on them |
| Deep expertise builds up in each team | Knowledge silos: few people outside the team understand the service |
| Fewer merge conflicts and coordination meetings | Duplicated effort across teams (similar tooling, libraries, practices) |
| Team and service boundaries reinforce each other through Conway's Law | Reorganizations become expensive because they move service ownership too |

The central tension is between autonomy and flow of work. Fixed ownership lets each team go fast inside its boundary, but business demand does not respect boundaries. When one capability needs more work than its team can do, other teams either wait or are tempted to edit a service they do not own. Handle it deliberately: an inner-source contribution model, where outsiders submit changes the owners review, keeps single ownership without making the owners a hard bottleneck. If a boundary causes this friction constantly, the decomposition is wrong, and the fix is to move the boundary, not abandon ownership.

## Implementation notes

- **Write ownership down.** Use a service catalog (Backstage is a common open-source choice) and keep it in version control.
- **Enforce it with tooling.** Repository permissions, CODEOWNERS files, and deployment pipelines should all read from the same ownership data.
- **Budget cognitive load.** Agree how many services a team can own well. Team Topologies by Skelton and Pais makes cognitive load the primary sizing constraint.
- **Invest in a platform.** Teams can only run their own services if deployment, observability, and on-call tooling are self-service. A platform team makes Service per Team affordable.
- **Protect APIs with contracts.** Consumer-driven contract tests let owners change internals freely while catching breaking API changes before release.
- **Plan for orphans.** When a team is disbanded, reassign its services explicitly. An ownerless service in production is an incident waiting to happen.

## Known uses

- Amazon's two-pizza teams own services end to end; Werner Vogels described the "you build it, you run it" practice in a 2006 ACM Queue interview with Jim Gray.
- Spotify's widely discussed squad model gave each squad long-term ownership of parts of the product, and Spotify created Backstage, its developer portal, partly to record and expose that ownership.
- Chris Richardson's microservices.io catalog lists Service per Team as a pattern alongside the decomposition patterns that produce the services to own.

## Related patterns

- [Conway's Law](../conways-law/): the force this pattern works with rather than against.
- [Inverse Conway Maneuver](../inverse-conway-maneuver/): reshaping teams to produce a desired architecture; Service per Team is often the outcome.
- [Two-Pizza Team](../two-pizza-team/): sets the size of the team that owns each service.
- [Decompose by Business Capability](../decompose-by-business-capability/) and [Decompose by Subdomain](../decompose-by-subdomain/): produce the service boundaries that teams own.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): keep cross-team APIs stable without coordination meetings.
- [Microservice Architecture](../microservice-architecture/): the architectural style this ownership model supports.
- [Modular Monolith](../modular-monolith/): applies the same team-to-module ownership inside one deployable.

## References and further reading

- Chris Richardson, "Pattern: Service per team", microservices.io. <https://microservices.io/patterns/decomposition/service-per-team.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 1. <https://www.manning.com/books/microservices-patterns>
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Melvin E. Conway, "How Do Committees Invent?", *Datamation*, April 1968.
- Martin Fowler, "Conway's Law", martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- Martin Fowler, "Two Pizza Team", martinfowler.com. <https://martinfowler.com/bliki/TwoPizzaTeam.html>
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Jim Gray, "A Conversation with Werner Vogels", *ACM Queue*, volume 4, issue 4, 2006.
- Thoughtworks Technology Radar, "Inverse Conway Maneuver". <https://www.thoughtworks.com/radar/techniques/inverse-conway-maneuver>
- Wikipedia, "Conway's law". <https://en.wikipedia.org/wiki/Conway%27s_law>
