---
title: Context Map
slug: context-map
category: domain-driven-design
kind: pattern
summary: Document every bounded context and the actual relationships between them, including who depends on whom and how models are translated.
aliases:
  - Context Mapping
tags:
  - domain-modeling
  - strategic-design
  - integration
  - team-organization
related:
  - bounded-context
  - ubiquitous-language
  - anti-corruption-layer
  - shared-kernel
  - customer-supplier
  - conformist
  - open-host-service
  - published-language
---

# Context Map

## Summary

A context map is a description of all the [Bounded Contexts](../bounded-context/) involved in a system and the relationships between them: which context is upstream, which is downstream, where models are shared, where they are translated, and how the teams cooperate. It records the territory as it is, not as anyone wishes it were. It is usually a diagram plus a few sentences per relationship, and increasingly a machine-readable file that tests can check.

## Also known as

Context Mapping, which names the activity of drawing and maintaining the map.

## Intent

Make the boundaries between models, and the political and technical relationships across those boundaries, explicit, so that teams can see where translation happens, who can change what, and which risks come from depending on other teams.

## Problem

A logistics company has a dozen teams. Each has done good modeling work inside its own area. Then a project to offer same-day delivery touches Orders, Routing, Fleet, Billing, and a third-party mapping provider, and nobody can answer simple questions. Does Routing use the Orders team's `Address` class directly, or its own? If Orders renames a field, who breaks? Is the Fleet API something Routing can ask to change, or must it take what it gets? Is the mapping provider's data model leaking into Routing's code?

The answers exist, scattered across people's heads. Some are wrong. The Routing team believes it has an agreement with Fleet to get a new field next quarter; the Fleet team has never heard of it. Billing silently imports a library from Orders, so it is coupled far more tightly than anyone thinks. Each team's model is consistent internally, but the system as a whole is an unmapped landscape, and integration projects keep stumbling over the same hidden dependencies.

The problem is not the boundaries themselves. It is that their nature is invisible, so planning, estimation, and risk assessment all rest on guesses.

## Context and forces

- **Contexts are not independent.** Real systems need data and behavior from each other, so every boundary has a relationship across it.
- **Relationships are partly technical and partly organizational.** Whether you can ask another team for a change depends on priorities, budgets, and power, not just APIs.
- **Upstream decisions ripple downstream.** A context that others depend on shapes them, whether or not either side acknowledges it.
- **Honest maps are uncomfortable.** Admitting "we are conformist to the ERP system" or "this part is a big ball of mud" can feel like an admission of failure.
- **Maps go stale.** Boundaries and relationships change with reorganizations, new vendors, and refactoring.
- **People need a shared vocabulary for relationships.** Without names for the kinds of relationship, every discussion starts from zero.

## Solution

Evans's prescription, paraphrased: identify each model in play and give each bounded context a name, as part of the [Ubiquitous Language](../ubiquitous-language/). Then describe the points of contact between them, outlining explicit translation for any communication and highlighting any sharing. Map the existing terrain; take up transformations later.

Each relationship has a direction. The **upstream** context influences the downstream one: its changes can break or force changes downstream. The **downstream** context depends on it. Evans's catalog of relationship patterns, extended in his 2015 *Domain-Driven Design Reference*, gives you names for the common shapes:

- **[Partnership](../partnership/)**: two teams succeed or fail together, so they coordinate planning and integration closely.
- **[Shared Kernel](../shared-kernel/)**: two contexts share a small, explicitly agreed part of the model, changed only with both teams' consent.
- **[Customer-Supplier](../customer-supplier/)**: the downstream team's needs are taken into account in the upstream team's planning, with negotiated priorities and acceptance tests.
- **[Conformist](../conformist/)**: the downstream team adopts the upstream model as is, because it has no leverage to influence it and translation is not worth the cost.
- **[Anti-Corruption Layer](../anti-corruption-layer/)**: the downstream team builds a translating layer to keep the upstream model out of its own.
- **[Open Host Service](../open-host-service/)**: the upstream context offers a well-defined protocol to all consumers instead of bespoke integrations.
- **[Published Language](../published-language/)**: a documented shared exchange format (often used with Open Host Service), such as an industry schema.
- **[Separate Ways](../separate-ways/)**: the contexts are not integrated at all, because the benefit does not justify the cost.
- **[Big Ball of Mud](../big-ball-of-mud/)**: a part of the system with mixed, inconsistent models; draw a boundary around it and do not let it spread.

The participants are the contexts, the owning teams, the relationships (each with direction and pattern), and the integration mechanisms (APIs, events, shared libraries, translators). The map itself is the artifact, kept where the teams will see it.

## Structure

```mermaid
flowchart LR
    Orders["Orders (core)"]
    Routing["Routing (core)"]
    Fleet["Fleet"]
    Billing["Billing"]
    Maps["Mapping provider (external)"]
    ERP["Legacy ERP"]

    Orders -- "U / D: Open Host Service + Published Language" --> Routing
    Fleet -- "U / D: Customer-Supplier" --> Routing
    Maps -- "U / D: Anti-Corruption Layer in Routing" --> Routing
    Orders -- "U / D: Shared Kernel (Money, Address)" --- Billing
    ERP -- "U / D: Conformist" --> Billing
```

Arrows point from upstream to downstream. Each label names the relationship pattern and, where useful, where the translation lives. The map shows at a glance that Routing has three upstream dependencies and protects itself from the external provider with an anti-corruption layer, and that Billing is conformist to the ERP, which is a known risk worth discussing. It is a living sketch, not a formal specification; Brandolini's advice is to draw what is true today, warts included.

## Example

A diagram on a wiki rots. Many teams now keep the map as data in the repository, render diagrams from it, and add an architecture test that fails when the code grows a dependency the map does not declare. The example shows that approach in TypeScript.

```typescript
// architecture/context-map.ts
export type ContextName = "orders" | "routing" | "fleet" | "billing" | "mapsProvider" | "erp";

export type Relationship =
  | { kind: "partnership"; between: [ContextName, ContextName] }
  | { kind: "sharedKernel"; between: [ContextName, ContextName]; sharedModule: string }
  | { kind: "customerSupplier"; upstream: ContextName; downstream: ContextName }
  | { kind: "conformist"; upstream: ContextName; downstream: ContextName }
  | { kind: "anticorruptionLayer"; upstream: ContextName; downstream: ContextName; translatorModule: string }
  | { kind: "openHostService"; upstream: ContextName; downstream: ContextName; publishedLanguage?: string }
  | { kind: "separateWays"; between: [ContextName, ContextName] };

export interface BoundedContextInfo {
  owner: string;
  subdomain: "core" | "supporting" | "generic";
  external?: boolean;
}

export const contexts: Record<ContextName, BoundedContextInfo> = {
  orders: { owner: "team-checkout", subdomain: "core" },
  routing: { owner: "team-dispatch", subdomain: "core" },
  fleet: { owner: "team-fleet", subdomain: "supporting" },
  billing: { owner: "team-finance", subdomain: "supporting" },
  mapsProvider: { owner: "vendor", subdomain: "generic", external: true },
  erp: { owner: "it-operations", subdomain: "generic", external: true },
};

export const relationships: Relationship[] = [
  { kind: "openHostService", upstream: "orders", downstream: "routing", publishedLanguage: "orders-events-v2" },
  { kind: "customerSupplier", upstream: "fleet", downstream: "routing" },
  { kind: "anticorruptionLayer", upstream: "mapsProvider", downstream: "routing", translatorModule: "routing/acl/maps" },
  { kind: "sharedKernel", between: ["orders", "billing"], sharedModule: "shared-kernel/money-address" },
  { kind: "conformist", upstream: "erp", downstream: "billing" },
];
```

A small function answers "may context A depend on context B?" from the map, and an architecture test runs it against the real import graph. The import graph would come from a tool such as a dependency analyzer; here it is passed in directly.

```typescript
// architecture/check-dependencies.ts
import { relationships, type ContextName, type Relationship } from "./context-map";

export interface ImportEdge {
  fromContext: ContextName;
  toContext: ContextName;
  fromFile: string;
}

function permits(rel: Relationship, edge: ImportEdge): boolean {
  switch (rel.kind) {
    case "partnership":
    case "sharedKernel":
      return rel.between.includes(edge.fromContext) && rel.between.includes(edge.toContext);
    case "anticorruptionLayer":
      // Only the translator module may touch the upstream model.
      return rel.downstream === edge.fromContext && rel.upstream === edge.toContext
        && edge.fromFile.startsWith(rel.translatorModule);
    case "customerSupplier":
    case "conformist":
    case "openHostService":
      return rel.downstream === edge.fromContext && rel.upstream === edge.toContext;
    case "separateWays":
      return false;
  }
}

export function undeclaredDependencies(edges: ImportEdge[]): ImportEdge[] {
  return edges.filter(
    (edge) => edge.fromContext !== edge.toContext && !relationships.some((rel) => permits(rel, edge)),
  );
}

export function toMermaid(): string {
  const lines = ["flowchart LR"];
  for (const rel of relationships) {
    if ("upstream" in rel) lines.push(`  ${rel.upstream} -- "${rel.kind}" --> ${rel.downstream}`);
    else lines.push(`  ${rel.between[0]} -- "${rel.kind}" --- ${rel.between[1]}`);
  }
  return lines.join("\n");
}
```

The test turns the map into a guardrail. When someone in Routing imports the mapping provider's SDK types outside the anti-corruption layer, or Billing starts calling Fleet, the build fails with a message that says which relationship is missing.

```typescript
// architecture/context-map.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { undeclaredDependencies, type ImportEdge } from "./check-dependencies";

test("code dependencies match the context map", () => {
  const edges: ImportEdge[] = [
    { fromContext: "routing", toContext: "orders", fromFile: "routing/inbound/order-events.ts" },
    { fromContext: "routing", toContext: "mapsProvider", fromFile: "routing/acl/maps/geocoder.ts" },
    { fromContext: "routing", toContext: "mapsProvider", fromFile: "routing/domain/route-planner.ts" },
    { fromContext: "billing", toContext: "fleet", fromFile: "billing/fuel-surcharge.ts" },
  ];

  const violations = undeclaredDependencies(edges).map((e) => `${e.fromFile} -> ${e.toContext}`);

  assert.deepEqual(violations, [
    "routing/domain/route-planner.ts -> mapsProvider", // provider model leaking past the ACL
    "billing/fuel-surcharge.ts -> fleet",              // relationship nobody declared
  ]);
});
```

The test is deliberately shown with failures, so you can see what it catches. Each violation is a conversation starter rather than a bug: either the code is wrong, or the map is out of date and the teams need to agree on a new relationship. That is the real value of a context map. It turns implicit dependencies into explicit decisions.

## When to use

- More than one bounded context exists, especially when they are owned by different teams.
- You are planning an integration project, a migration, or a decomposition, and need to know where the risks and translation costs are.
- New team members, architects, or managers keep asking "who depends on whom?"
- You integrate with external or legacy systems and need to decide whether to conform, translate, or stay separate.
- Teams have hidden or contested agreements about who changes what for whom.

## When to not use

- A single-team system with one bounded context; there is nothing to map.
- As a target architecture drawing that ignores the current state. Start with an honest map of today, then draw a separate future map if you need one.
- As a heavyweight enterprise artifact maintained by a separate architecture group. A map that the owning teams do not edit goes stale quickly.
- As a substitute for talking. The map records agreements; it does not create them.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Makes coupling and translation points visible | Takes effort to build honestly and keep current |
| Gives teams shared names for relationship types | Organizational realities can be awkward to write down |
| Surfaces risks such as conformist dependencies on volatile upstreams | Diagrams oversimplify relationships that vary by feature |
| Guides decisions on ACLs, shared kernels, and team structure | A stale map misleads more than no map |
| Can be checked automatically when kept as code | Machine-checked maps need tooling that understands your module layout |

The central tension is between accuracy and cost. A context map is only useful when it tells the truth, including uncomfortable truths about power and legacy, and the truth keeps changing. Keep the map small, close to the code, owned by the teams on it, and reviewed whenever a relationship changes. A rough, current map beats a precise, obsolete one.

## Implementation notes

- **Map what is, not what should be.** Evans is explicit about this: describe the existing terrain first, and plan transformations afterward.
- **Record direction for every relationship.** "U" and "D" labels (upstream and downstream) are the most useful single annotation.
- **Note translation points.** Show where an [Anti-Corruption Layer](../anti-corruption-layer/) lives and where a [Published Language](../published-language/) is used.
- **Annotate team relationships too.** Customer-Supplier and Conformist describe team dynamics as much as code. If a key upstream is unresponsive, the map should say so.
- **Combine with subdomain classification.** Marking contexts as core, supporting, or generic (see [Core Domain](../core-domain/)) shows where conformist relationships are acceptable and where they are dangerous.
- **Use workshops.** Context mapping sessions with representatives from each team, often after [Event Storming](../event-storming/), surface relationships quickly.
- **Tooling exists.** Context Mapper provides a domain-specific language for context maps and generates diagrams; the DDD Crew publishes a free context mapping cheat sheet.

## Known uses

- Evans's *Domain-Driven Design* introduced context maps along with the relationship patterns; the 2015 *Domain-Driven Design Reference* added Partnership and Big Ball of Mud to the catalog.
- Alberto Brandolini's InfoQ article popularized context mapping as a practical, workshop-friendly activity.
- Context Mapper, an open-source modeling framework, provides a DSL (domain-specific language) for context maps and generates diagrams from it.
- The DDD Crew's context-mapping repository on GitHub provides a widely used reference card of the relationship patterns.

## Related patterns

- [Bounded Context](../bounded-context/): the nodes of the map.
- [Ubiquitous Language](../ubiquitous-language/): context names and relationship names become part of the shared vocabulary.
- [Anti-Corruption Layer](../anti-corruption-layer/): a downstream relationship that translates a foreign model.
- [Shared Kernel](../shared-kernel/): a relationship where two contexts co-own a small part of the model.
- [Customer-Supplier](../customer-supplier/): an upstream team that plans for downstream needs.
- [Conformist](../conformist/): a downstream team that adopts the upstream model unchanged.
- [Open Host Service](../open-host-service/) and [Published Language](../published-language/): an upstream that offers one protocol and format to all consumers.
- [Separate Ways](../separate-ways/) and [Partnership](../partnership/): the two extremes of no integration and full coordination.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 14, "Maintaining Model Integrity". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Alberto Brandolini, "Strategic Domain Driven Design with Context Mapping", InfoQ, 2009. <https://www.infoq.com/articles/ddd-contextmapping/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 3, "Context Maps". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021.
- DDD Crew, "Context Mapping", GitHub. <https://github.com/ddd-crew/context-mapping>
- Context Mapper documentation, "Context Map". <https://contextmapper.org/docs/context-map/>
- Microsoft, "Use domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
