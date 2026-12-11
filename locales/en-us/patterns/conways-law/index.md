---
title: Conway's Law
slug: conways-law
category: organizational
kind: pattern
summary: The systems an organization designs tend to mirror the communication structure of the teams that design them, so team boundaries become software boundaries whether you plan them or not.
aliases:
  - Mirroring Hypothesis
  - Homomorphic Force
tags:
  - organization
  - architecture
  - team-topology
  - socio-technical
related:
  - inverse-conway-maneuver
  - stream-aligned-team
  - service-per-team
  - bounded-context
  - microservice-architecture
  - distributed-monolith
  - big-ball-of-mud
  - feature-team
---

# Conway's Law

## Summary

Conway's Law observes that the structure of a system mirrors the communication structure of the organization that built it. If three teams build a product, you tend to get three major components, joined where the teams talk to each other. Treat it as a design force: you can work with it, work against it at a cost, or be surprised by it.

## Also known as

The [mirroring hypothesis](https://en.wikipedia.org/wiki/Mirroring_hypothesis) in management research, which tests the same idea empirically. Mel Conway's own paper describes a "homomorphism" between the organization and the system. The deliberate use of the law to shape architecture has its own entry, [Inverse Conway Maneuver](../inverse-conway-maneuver/).

## Intent

Recognize that the way people are grouped and the way they communicate constrain the designs they can produce, and use that knowledge when you choose team boundaries, read an existing architecture, or plan a change to either.

## Problem

Picture an online retailer with a web team, a mobile team, a "backend" team, and a database administration (DBA) group. Product wants a "save for later" feature on the cart. The web team builds the button, the mobile team builds its own button, the backend team adds an endpoint, and the DBA group adds a table and a stored procedure, because in this company all schema changes go through them.

Six months later the architecture diagram looks like the org chart. There is a web client, a mobile client with slightly different business rules, a large shared backend that every feature passes through, and one shared database whose stored procedures hold logic nobody else dares to touch. Every feature needs four teams, four backlogs, and a release train to coordinate them. Nobody chose this design in an architecture review. It grew out of who sat together and who had to file tickets with whom.

Then the company decides to "move to microservices". An architect draws twelve services around business capabilities. The four teams stay as they are. A year later the twelve services exist, but they are deployed together, they share the database, and a change to checkout still touches the web team, the mobile team, the backend team, and the DBAs. The organization has produced a [Distributed Monolith](../distributed-monolith/), because the communication structure never changed.

## Context and forces

- **Communication is expensive across boundaries.** People inside a team talk constantly and cheaply. Between teams they use tickets, meetings, and documents, which are slow.
- **Interfaces follow communication paths.** Where two groups must agree, they negotiate an interface. Where one group owns both sides, the boundary dissolves.
- **Designs are made by the people available.** A design that needs collaboration the organization does not support will degrade toward one it does support.
- **Organizations change for reasons unrelated to software.** Budgets, reporting lines, acquisitions, and office locations move team boundaries, and the software drifts after them.
- **Architecture outlives reorganizations.** Code shaped by last year's teams constrains this year's teams.
- **Coordination grows faster than headcount.** The number of possible communication paths in a group of _n_ people is _n(n-1)/2_, which is the arithmetic behind Fred Brooks's observations in [The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month).

## Solution

You cannot switch Conway's Law off, so make it work for you. Three practical moves follow from it.

1. **Read the architecture through the organization.** When a system has an awkward boundary, look for the team boundary that caused it. When a component is a "God service" everyone touches, look for the team that every feature has to pass through.
2. **Align team boundaries with the boundaries you want.** If you want independently deployable services around business capabilities, you need teams that own those capabilities end to end. This is the [Inverse Conway Maneuver](../inverse-conway-maneuver/), and the [Stream-Aligned Team](../stream-aligned-team/) is the team shape that usually results.
3. **Keep the two in sync over time.** Measure where code dependencies cross team lines, and treat a growing mismatch as a design problem to fix, either in the code or in the teams.

The participants are:

- **The organization**: teams, their membership, and their reporting lines.
- **The communication structure**: who actually talks to whom, frequently and cheaply. This is often different from the org chart.
- **The system design**: components, the interfaces between them, and the dependencies across those interfaces.
- **The homomorphism**: the mapping from communication paths to interfaces that Conway described.

## Structure

```mermaid
flowchart LR
    subgraph Organization
        W[Web team]
        M[Mobile team]
        B[Backend team]
        D[DBA group]
    end
    subgraph System
        WC[Web client]
        MC[Mobile client]
        API[Shared backend API]
        DB[(Shared database)]
    end
    W -- builds --> WC
    M -- builds --> MC
    B -- builds --> API
    D -- builds --> DB
    W -. tickets .-> B
    M -. tickets .-> B
    B -. tickets .-> D
    WC --> API
    MC --> API
    API --> DB
```

The dotted lines are communication paths between teams, mostly tickets and meetings. The solid lines on the right are runtime dependencies. They have the same shape. Every team becomes a layer, and every handoff between teams becomes an interface between layers. If you want the system on the right to look different, the organization on the left has to look different first.

## Example

Conway's Law is about people, but you can observe it in code. A useful practice is to compare who owns each module with which modules depend on each other. Research calls this socio-technical congruence. The script below reads an ownership map (the same data a `CODEOWNERS` file holds) and an import graph, then reports which dependencies cross team lines and how often a change in one team's code forces another team to act.

```typescript
type TeamId = string;
type ModulePath = string;

interface Dependency {
  from: ModulePath;
  to: ModulePath;
}

interface CoChange {
  modules: ModulePath[]; // modules touched together in one commit
}

interface CrossTeamEdge {
  fromTeam: TeamId;
  toTeam: TeamId;
  dependencies: number;
  coChanges: number;
}

export function ownerOf(path: ModulePath, owners: ReadonlyMap<ModulePath, TeamId>): TeamId {
  // Longest matching prefix wins, as in a CODEOWNERS file.
  let best: { prefix: string; team: TeamId } | undefined;
  for (const [prefix, team] of owners) {
    if (path.startsWith(prefix) && (!best || prefix.length > best.prefix.length)) {
      best = { prefix, team };
    }
  }
  return best?.team ?? "unowned";
}

export function crossTeamCoupling(
  dependencies: readonly Dependency[],
  history: readonly CoChange[],
  owners: ReadonlyMap<ModulePath, TeamId>,
): CrossTeamEdge[] {
  const edges = new Map<string, CrossTeamEdge>();
  const edge = (a: TeamId, b: TeamId): CrossTeamEdge => {
    const key = `${a}->${b}`;
    let found = edges.get(key);
    if (!found) {
      found = { fromTeam: a, toTeam: b, dependencies: 0, coChanges: 0 };
      edges.set(key, found);
    }
    return found;
  };

  for (const { from, to } of dependencies) {
    const a = ownerOf(from, owners);
    const b = ownerOf(to, owners);
    if (a !== b) edge(a, b).dependencies++;
  }

  for (const commit of history) {
    const teams = [...new Set(commit.modules.map((m) => ownerOf(m, owners)))].sort();
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) edge(teams[i], teams[j]).coChanges++;
    }
  }

  return [...edges.values()].sort(
    (x, y) => y.coChanges - x.coChanges || y.dependencies - x.dependencies,
  );
}

export function congruence(history: readonly CoChange[], owners: ReadonlyMap<ModulePath, TeamId>): number {
  // Share of commits that stayed inside one team. 1.0 means teams never had to coordinate.
  if (history.length === 0) return 1;
  const singleTeam = history.filter(
    (c) => new Set(c.modules.map((m) => ownerOf(m, owners))).size === 1,
  ).length;
  return singleTeam / history.length;
}
```

Here it is applied to the retailer from the problem statement. In practice the dependencies come from a bundler or a static analysis tool, and the history comes from `git log --name-only`.

```typescript
const owners = new Map<ModulePath, TeamId>([
  ["apps/web/", "web"],
  ["apps/mobile/", "mobile"],
  ["services/backend/", "backend"],
  ["db/procedures/", "dba"],
]);

const dependencies: Dependency[] = [
  { from: "apps/web/cart/SaveForLater.tsx", to: "services/backend/cart/routes.ts" },
  { from: "apps/mobile/cart/SaveForLater.tsx", to: "services/backend/cart/routes.ts" },
  { from: "services/backend/cart/repository.ts", to: "db/procedures/save_cart_item.sql" },
];

const history: CoChange[] = [
  { modules: ["apps/web/cart/SaveForLater.tsx", "services/backend/cart/routes.ts"] },
  { modules: ["services/backend/cart/repository.ts", "db/procedures/save_cart_item.sql"] },
  { modules: ["apps/mobile/cart/SaveForLater.tsx", "services/backend/cart/routes.ts"] },
  { modules: ["apps/web/catalog/ProductPage.tsx"] },
];

for (const e of crossTeamCoupling(dependencies, history, owners)) {
  console.log(`${e.fromTeam} <-> ${e.toTeam}: ${e.coChanges} joint changes, ${e.dependencies} dependencies`);
}
console.log(`congruence: ${(congruence(history, owners) * 100).toFixed(0)}%`); // 25%
```

Only a quarter of the changes stayed inside a single team. That number is the cost of Conway's Law made visible: three out of four changes needed a conversation between teams. Run the same script after reorganizing into a "cart" team that owns the web component, mobile component, endpoint, and table together, and the same history scores close to 100%. The code did not change; the boundaries did.

## When to use

Conway's Law is always in effect. Use it deliberately in these situations:

- You are planning a reorganization and want to predict what it will do to the architecture.
- You are designing a new system and choosing how many teams will build it and how to split the work.
- You are diagnosing why a "simple" feature needs four teams and a release train.
- You are migrating to microservices or a [Modular Monolith](../modular-monolith/) and need the module boundaries to hold.
- You are merging organizations after an acquisition and must decide whose systems survive and how they will integrate.
- You are reviewing an architecture and want to know which boundaries are real and which exist only on the diagram.

## When to not use

- As a reason to reorganize every time the architecture feels awkward. Reorganizations are expensive and disruptive; sometimes a code change or a clearer interface is enough.
- As a determinist excuse ("the org made us do it") for avoiding design work. The law describes a strong pull, not an iron rule.
- For very small organizations, such as a single team of five, where everyone communicates with everyone and the law tells you little.
- As a precise prediction tool. It predicts the shape of a design, not its quality, and many other forces (legacy code, vendors, regulation) shape systems too.
- To justify splitting a cohesive domain across teams just to match an existing org chart.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Explains many architectural problems that technical analysis alone misses | Easy to misuse as a slogan that justifies any reorganization |
| Gives a lever (team design) for changing architecture at scale | Changing teams is slower and more political than changing code |
| Encourages aligning ownership with boundaries, which reduces coordination | Perfect alignment can harden boundaries that should later move |
| Makes coordination costs measurable through ownership and co-change data | Formal org charts often differ from real communication, so naive analysis misleads |
| Connects architecture decisions to staffing and funding decisions | Organizations change for non-technical reasons, so alignment decays |

The central tension is between the organization you have and the architecture you want. Because both shape each other, neither can be designed alone. Treat team boundaries as an architectural decision, and treat architectural boundaries as a claim about how teams will communicate. When they disagree, decide on purpose which one should move.

## Implementation notes

- **Map the real communication structure.** The org chart is a starting point. Ask where people actually go for decisions, which Slack channels are busiest, and which teams block each other. Informal paths shape designs as much as formal ones.
- **Look at co-change data.** Version control history tells you which code changes together. If modules owned by different teams always change together, either the boundary or the ownership is wrong.
- **Beware shared teams in the middle.** A single team that every feature must pass through (a shared backend team, a DBA group, an integration team) turns into a layer and a bottleneck.
- **Distance matters too.** Conway noted that the organization's communication structure includes physical and time-zone distance. Remote and distributed teams communicate in different ways, and interfaces between them tend to be more formal.
- **Do not overcorrect.** Some communication across teams is healthy. The goal is that the frequent, high-bandwidth conversations happen inside a team, and that the conversations between teams are about stable interfaces.
- **Revisit after reorganizations.** A reorganization quietly changes the forces on your architecture. Check which services now have split ownership, or no owner at all.

## Known uses

- Melvin Conway published the idea in 1968 in *Datamation*, after *Harvard Business Review* rejected the paper. Fred Brooks named it "Conway's Law" in *The Mythical Man-Month* (1975).
- Eric S. Raymond's *The New Hacker's Dictionary* gives a well-known illustration: if four groups work on a compiler, you get a four-pass compiler.
- Microsoft Research found that organizational metrics predicted failure-proneness in Windows Vista components better than many code metrics (Nagappan, Murphy, and Basili, 2008).
- Harvard Business School researchers compared commercial and open source products and found that loosely coupled organizations tended to produce more modular software, supporting the mirroring hypothesis (MacCormack, Rusnak, and Baldwin).
- James Lewis and Martin Fowler cite Conway's Law as a core reason microservices are organized around business capabilities, with cross-functional teams owning each service.
- Amazon's two-pizza teams and service ownership model are often described as an application of the law at company scale.

## Related patterns

- [Inverse Conway Maneuver](../inverse-conway-maneuver/): the deliberate use of this law, changing teams first to get the architecture you want.
- [Stream-Aligned Team](../stream-aligned-team/): the team shape that produces systems aligned with business flow.
- [Service per Team](../service-per-team/): applies the law directly by making service ownership and team boundaries the same.
- [Bounded Context](../bounded-context/): a domain boundary that works best when one team owns it.
- [Microservice Architecture](../microservice-architecture/): an architecture that depends on matching team structure to succeed.
- [Distributed Monolith](../distributed-monolith/): a common result of splitting services without splitting teams.
- [Big Ball of Mud](../big-ball-of-mud/): what you get when nobody owns boundaries and everyone changes everything.
- [Feature Team](../feature-team/): a team shape that cuts across components, with different effects on the architecture.

## References and further reading

- Melvin E. Conway, "How Do Committees Invent?", *Datamation*, April 1968. <https://www.melconway.com/Home/Committees_Paper.html>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Addison-Wesley, 1975 (anniversary edition 1995).
- Martin Fowler, "Conway's Law", martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Alan MacCormack, John Rusnak, and Carliss Baldwin, "Exploring the Duality between Product and Organizational Architectures: A Test of the 'Mirroring' Hypothesis", *Research Policy*, 2012.
- Nachiappan Nagappan, Brendan Murphy, and Victor Basili, "The Influence of Organizational Structure on Software Quality: An Empirical Case Study", International Conference on Software Engineering (ICSE), 2008.
- James D. Herbsleb and Rebecca E. Grinter, "Splitting the Organization and Integrating the Code: Conway's Law Revisited", International Conference on Software Engineering (ICSE), 1999.
- Marcelo Cataldo, James D. Herbsleb, and Kathleen M. Carley, "Socio-Technical Congruence: A Framework for Assessing the Impact of Technical and Work Dependencies on Software Development Productivity", Empirical Software Engineering and Measurement (ESEM), 2008.
- Wikipedia, "Conway's law". <https://en.wikipedia.org/wiki/Conway%27s_law>
