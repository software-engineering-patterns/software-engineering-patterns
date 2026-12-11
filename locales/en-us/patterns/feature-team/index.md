---
title: Feature Team
slug: feature-team
category: organizational
kind: pattern
summary: A long-lived, cross-functional team that picks up whole customer features and changes every component the feature touches, instead of owning one component and waiting on others.
aliases:
  - Cross-Component Team
tags:
  - team-organization
  - large-scale-agile
  - less
  - flow
related:
  - cross-functional-team
  - two-pizza-team
  - stream-aligned-team
  - complicated-subsystem-team
  - collective-code-ownership
  - conways-law
  - platform-team
  - vertical-slice-architecture
---

# Feature Team

## Summary

A feature team is a stable, cross-functional team that takes a customer-centric feature from the backlog and delivers it end to end, changing whatever components, layers, and repositories the feature needs. Its opposite is the component team, which owns one module and contributes a piece of each feature. Feature teams trade deep single-component ownership for far fewer handoffs and a shorter path from idea to customer.

## Also known as

Cross-Component Team. Craig Larman and Bas Vodde, who wrote the most thorough treatment of the idea, describe feature teams as long-lived, cross-functional, and cross-component.

## Intent

Organize teams around the work customers value (features) instead of around the architecture (components), so that a single team can finish a valuable item without queuing behind other teams.

## Problem

A travel booking company has five component teams: Web UI, Mobile UI, Booking API, Pricing Engine, and Payments. Product asks for "pay in three installments". The work is split into five tasks, one per team. Each team has its own backlog and its own priorities. Pricing finishes its part in sprint one. Payments is busy with a regulatory change and picks the task up in sprint three. The Web UI team builds against a mocked payments response that turns out to be wrong. Mobile does its part in sprint four. Integration surfaces two misunderstandings that nobody owns. The feature ships after three months, though the sum of actual work was about three weeks.

Nobody was slow. Each team optimized its own component and its own backlog. The feature spent most of its life waiting in queues between teams, and the only people who saw the whole feature were the product manager and a project manager whose full-time job became tracking dependencies. This is the component team trap: the organization's structure mirrors the architecture, as [Conway's Law](../conways-law/) predicts, and so every customer-visible change must cross that structure.

## Context and forces

- **Customer features cut across components.** Almost every valuable change touches several layers: UI, API, domain logic, storage.
- **Handoffs are expensive.** Each handoff adds waiting time, loses context, and creates integration risk.
- **Specialists are real.** Some components (a pricing engine, a payment integration) need deep knowledge that takes months to acquire.
- **Code quality needs care.** When anybody can change any component, the design can erode unless there are shared standards and stewardship.
- **Priorities fragment.** With component teams, the feature's priority is the minimum of five backlogs; nobody can make it go faster alone.
- **Learning takes time.** Teams that touch many components must learn them, and the first few features are slower.

## Solution

Form stable teams of five to nine people with the mix of skills (front end, back end, testing, operations, design) needed to deliver most features. Give each team a customer-centric area to focus on, and let it change any component the feature needs. Support the arrangement with practices that keep shared code healthy: [Collective Code Ownership](../collective-code-ownership/), continuous integration, shared coding standards, and component guardians who coach rather than gatekeep.

The participants are:

- **Feature team**: a [Cross-Functional Team](../cross-functional-team/) that pulls whole features from the backlog.
- **Requirement area** (optional at scale): a customer-centric grouping of features, such as "trip planning" or "post-booking changes", that a few feature teams focus on so they can build domain knowledge.
- **Single product backlog**: features are prioritized in one place, not split into per-component tasks.
- **Component guardians or communities of practice**: experienced developers who review risky changes to a component, teach others, and keep its design coherent, without owning a separate backlog.
- **Shared engineering infrastructure**: build, test, and deployment that work across the whole codebase, often supplied by a [Platform Team](../platform-team/).

The distinction from a [Stream-Aligned Team](../stream-aligned-team/) is mostly one of emphasis. Stream-aligned teams, from Team Topologies, are aligned to a stream of business change and usually own a bounded set of services. Feature teams, from Large-Scale Scrum (LeSS), are defined by their freedom to work across all components in a shared codebase. Many organizations end up with something in between.

## Structure

```mermaid
flowchart TB
    B[Single product backlog] --> T1[Feature team Red]
    B --> T2[Feature team Blue]
    T1 --> UI[Web and mobile UI]
    T1 --> API[Booking API]
    T1 --> PR[Pricing engine]
    T2 --> UI
    T2 --> API
    T2 --> PAY[Payments]
    G[Component guardians] -. review and coach .-> PR
    G -. review and coach .-> PAY
```

Features flow from one backlog to a team. The team changes whatever components the feature needs, so arrows fan out from teams to components instead of from components to tasks. Guardians are shown with dotted lines because they advise and review; they are not a separate queue the work must pass through.

## Example

You can make the cost of component teams visible with data you already have. The TypeScript below takes recent backlog items (with the components each one touched, derived from commit history) and computes, for a given team layout, how many teams each feature had to pass through. Comparing the current component-team layout with a proposed feature-team layout gives a concrete number for the handoffs you would remove.

```typescript
type Component = "web-ui" | "mobile-ui" | "booking-api" | "pricing-engine" | "payments";

interface BacklogItem {
  id: string;
  title: string;
  components: readonly Component[];
  requirementArea: string;
}

interface TeamLayout {
  name: string;
  // Returns the teams needed to deliver the item.
  teamsFor(item: BacklogItem): ReadonlySet<string>;
}

interface HandoffReport {
  layout: string;
  averageTeamsPerItem: number;
  itemsNeedingThreeOrMoreTeams: string[];
  handoffs: number; // sum over items of (teams - 1)
}

function analyze(items: readonly BacklogItem[], layout: TeamLayout): HandoffReport {
  let totalTeams = 0;
  let handoffs = 0;
  const heavy: string[] = [];
  for (const item of items) {
    const teams = layout.teamsFor(item);
    totalTeams += teams.size;
    handoffs += Math.max(0, teams.size - 1);
    if (teams.size >= 3) heavy.push(item.id);
  }
  return {
    layout: layout.name,
    averageTeamsPerItem: Number((totalTeams / items.length).toFixed(2)),
    itemsNeedingThreeOrMoreTeams: heavy,
    handoffs,
  };
}

const componentOwners: Record<Component, string> = {
  "web-ui": "web-team",
  "mobile-ui": "mobile-team",
  "booking-api": "booking-team",
  "pricing-engine": "pricing-team",
  payments: "payments-team",
};

const componentTeams: TeamLayout = {
  name: "component teams",
  teamsFor: (item) => new Set(item.components.map((c) => componentOwners[c])),
};

const featureTeamsByArea: Record<string, string> = {
  "trip-planning": "team-red",
  "checkout": "team-blue",
  "post-booking": "team-green",
};

const featureTeams: TeamLayout = {
  name: "feature teams",
  teamsFor: (item) => {
    const team = featureTeamsByArea[item.requirementArea];
    if (!team) throw new Error(`No team for requirement area ${item.requirementArea}`);
    return new Set([team]);
  },
};
```

Run it against last quarter's items:

```typescript
const lastQuarter: BacklogItem[] = [
  { id: "TRV-101", title: "Pay in three installments", requirementArea: "checkout",
    components: ["web-ui", "mobile-ui", "booking-api", "pricing-engine", "payments"] },
  { id: "TRV-117", title: "Show fare rules before booking", requirementArea: "trip-planning",
    components: ["web-ui", "mobile-ui", "pricing-engine"] },
  { id: "TRV-122", title: "Change seat after booking", requirementArea: "post-booking",
    components: ["web-ui", "booking-api"] },
  { id: "TRV-130", title: "Fix rounding in tax line", requirementArea: "checkout",
    components: ["pricing-engine"] },
];

for (const layout of [componentTeams, featureTeams]) {
  console.log(analyze(lastQuarter, layout));
}
// { layout: "component teams", averageTeamsPerItem: 2.75, itemsNeedingThreeOrMoreTeams: ["TRV-101", "TRV-117"], handoffs: 7 }
// { layout: "feature teams", averageTeamsPerItem: 1, itemsNeedingThreeOrMoreTeams: [], handoffs: 0 }
```

The second line is idealized; in reality a feature team still asks a guardian to review a risky pricing change, and some items will span requirement areas. Even so, going from seven handoffs to roughly zero for the same work is the argument in one table. The component list per item comes cheaply from your version control history, so you can run this analysis before reorganizing anyone.

## When to use

- Most valuable backlog items touch three or more components, and lead time is dominated by waiting between teams.
- Several teams work on one product with a shared codebase or a monorepo, and you want a single product backlog.
- Project or program managers spend their days tracking cross-team dependencies for ordinary features.
- Integration problems are discovered late because no single team sees a feature working end to end.
- You are adopting a large-scale agile framework such as Large-Scale Scrum (LeSS), which assumes feature teams.

## When to not use

- A component requires rare expertise and changes rarely, such as a codec, a cryptography module, or a pricing solver. Keep a small specialist [Complicated-Subsystem Team](../complicated-subsystem-team/) for it.
- Components are separate products with their own customers, release cycles, and contracts (an internal developer platform, a public API). Treat them as products owned by a [Platform Team](../platform-team/).
- Your build, test, and deployment tooling cannot handle many teams changing the same code. Fix continuous integration first, or feature teams will spend their time in merge conflicts.
- Regulation or contract requires a named owner who approves every change to a component, and that approval cannot be delegated to a guardian model.
- The organization is a single team. Feature teams solve a coordination problem between several teams.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Far fewer handoffs and shorter lead time per feature | Each team must learn many components; slower at first |
| One team sees and tests the whole feature | Component design can erode without guardians and standards |
| Single product backlog makes priorities clear | Deep specialist knowledge spreads thin |
| Teams can be shifted between requirement areas without reorganizing code | Requires strong continuous integration and shared tooling |
| Reduces project management overhead for dependency tracking | Concurrent changes to the same component by several teams cause conflicts |

The central tension is between flow and depth. Component teams know their component intimately and keep it tidy, but every feature waits in their queue. Feature teams deliver features quickly, but nobody lives in a single component all day, so its design depends on shared practices instead of a single owner's care. Larman and Vodde's answer is to keep the depth through communities of practice and guardians, and to accept a learning period in exchange for flow. If you cannot invest in that learning and those practices, a hybrid (feature teams plus a few specialist teams) is a reasonable place to stop.

## Implementation notes

- **Start with the backlog, not the org chart.** Rewrite backlog items as customer-centric features before reorganizing. Component tasks in the backlog pull teams back into component thinking.
- **Use requirement areas at scale.** With more than eight or so teams, group features into customer-centric areas so each team can build domain knowledge instead of touching everything.
- **Make guardians teachers.** A guardian reviews risky changes and pairs with teams on unfamiliar code. If the guardian becomes a mandatory approval queue, you have rebuilt a component team.
- **Invest in continuous integration.** Many teams changing shared code is only safe when everyone integrates to trunk frequently and the build is fast. See [Continuous Integration](../continuous-integration/) and [Trunk-Based Development](../trunk-based-development/).
- **Spread knowledge deliberately.** [Pair Programming](../pair-programming/) and [Mob Programming](../mob-programming/) across component boundaries shorten the learning curve.
- **Keep teams stable.** Feature teams are long-lived. Forming a new team per feature is a project team, which loses the learning each time.
- **Measure lead time.** Track time from "started" to "in production" per feature before and after. That number, not the number of components each team touches, tells you whether the change worked.

## Known uses

- Large-Scale Scrum (LeSS) treats feature teams as a core structural rule and documents its guidance on less.works.
- Larman and Vodde drew their guidance from coaching large product groups, including telecom product development, and their books include case material from those adoptions.
- Spotify's squads, as described in 2012, were small teams with end-to-end responsibility for a feature area, close in spirit to feature teams.
- Mike Cohn's *Succeeding with Agile* discusses the choice between feature and component teams and recommends favoring feature teams.

## Related patterns

- [Cross-Functional Team](../cross-functional-team/): the skill mix that a feature team requires.
- [Two-Pizza Team](../two-pizza-team/): the size constraint feature teams usually respect.
- [Stream-Aligned Team](../stream-aligned-team/): the Team Topologies counterpart, aligned to a flow of change and usually owning a bounded set of services.
- [Complicated-Subsystem Team](../complicated-subsystem-team/): the deliberate exception for components that need rare expertise.
- [Collective Code Ownership](../collective-code-ownership/): the code practice that makes cross-component work safe.
- [Conway's Law](../conways-law/): explains why component teams produce component-shaped delivery.
- [Platform Team](../platform-team/): provides shared infrastructure so feature teams can stay focused on features.
- [Vertical Slice Architecture](../vertical-slice-architecture/): an architecture that matches how feature teams work, by organizing code around features.

## References and further reading

- Craig Larman and Bas Vodde, *Scaling Lean & Agile Development: Thinking and Organizational Tools for Large-Scale Scrum*, Addison-Wesley, 2008. The chapter on feature teams is the canonical treatment.
- Craig Larman and Bas Vodde, *Practices for Scaling Lean & Agile Development: Large, Multisite, and Offshore Product Development with Large-Scale Scrum*, Addison-Wesley, 2010.
- LeSS Company, "Feature Teams", less.works. <https://less.works/less/structure/feature-teams>
- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009.
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Henrik Kniberg and Anders Ivarsson, "Scaling Agile @ Spotify with Tribes, Squads, Chapters and Guilds", 2012.
- Melvin E. Conway, "How Do Committees Invent?", *Datamation*, 1968. <https://en.wikipedia.org/wiki/Conway%27s_law>
- Wikipedia, "Large-Scale Scrum". <https://en.wikipedia.org/wiki/Large-Scale_Scrum>
