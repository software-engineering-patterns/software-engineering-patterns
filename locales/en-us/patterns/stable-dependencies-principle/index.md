---
title: Stable Dependencies Principle
slug: stable-dependencies-principle
category: principles
kind: principle
summary: Make every dependency between components point toward the more stable component, so that code designed to change often is never something hard-to-change code relies on.
aliases:
  - SDP
  - Depend in the Direction of Stability
tags:
  - architecture
  - modularity
  - component-design
  - coupling
  - metrics
related:
  - acyclic-dependencies-principle
  - stable-abstractions-principle
  - dependency-inversion-principle
  - common-closure-principle
  - architecture-fitness-function
  - hexagonal-architecture
  - clean-architecture
  - separated-interface
---

# Stable Dependencies Principle

## Summary

The Stable Dependencies Principle (SDP) says that dependencies between components should point in the direction of stability. A component that many others rely on is hard to change, because every change ripples out to its dependents. If such a component depends on something volatile, the volatility leaks in and the stable component becomes hard to change *and* forced to change. Robert C. Martin gives a simple metric, instability, to check the rule: each component should depend only on components more stable than itself.

## Statement

Martin states it in four words:

> Depend in the direction of stability.

With his instability metric `I`, the rule becomes testable: the `I` of a component should be larger than the `I` of the components it depends on. In other words, instability should decrease as you follow dependency arrows.

## Origin

Martin introduced the principle in the 1990s in his *C++ Report* columns on package design, including "Stability" (1997), and collected it in *Agile Software Development: Principles, Patterns, and Practices* (2002). In *Clean Architecture* (2017) it is the second of the three component coupling principles, between the [Acyclic Dependencies Principle](../acyclic-dependencies-principle/) and the [Stable Abstractions Principle](../stable-abstractions-principle/). The metrics that support it, afferent coupling, efferent coupling, and instability, are summarized in Wikipedia's article on [software package metrics](https://en.wikipedia.org/wiki/Software_package_metrics).

## Explanation

"Stable" here does not mean "rarely changes" or "has few bugs". Martin defines stability as resistance to change: how much work it takes to change a component. The main source of that work is dependents. A component that twenty others depend on is hard to change, because each change has to be checked against twenty consumers. It is *responsible* to them. A component that depends on nothing else is *independent*: nothing outside it forces it to change. The most stable components are both responsible and independent. The most unstable are depended on by nobody and depend on many things.

Martin measures this with two counts:

- **Fan-in**, or afferent couplings (`Ca`): incoming dependencies, the number of classes outside the component that depend on classes inside it.
- **Fan-out**, or efferent couplings (`Ce`): outgoing dependencies, the number of classes inside the component that depend on classes outside it.

Instability is `I = Fan-out / (Fan-in + Fan-out)`. It ranges from 0, maximally stable, to 1, maximally unstable. A user-interface component that nobody imports has `I = 1`; it is free to change. A shared kernel of core types that everyone imports and that imports nothing has `I = 0`.

Now the principle follows. Some components *should* be volatile: the parts of the system where you expect frequent change, such as UI, experiments, integrations with fast-moving vendors. Those components must be easy to change, which means few things may depend on them. If a stable component depends on a volatile one, two bad things happen. The volatile component becomes hard to change, because now something important relies on it. And the stable component inherits the volatility, because whenever the volatile thing changes, the stable thing may have to change too, and so do all of *its* dependents.

SDP is easy to confuse with its siblings. The [Acyclic Dependencies Principle](../acyclic-dependencies-principle/) forbids cycles but says nothing about direction within an acyclic graph. The [Stable Abstractions Principle](../stable-abstractions-principle/) says stable components should also be abstract, so that being hard to change does not stop them from being extended. The [Dependency Inversion Principle](../dependency-inversion-principle/) (DIP) is the tool you use to fix SDP violations: it lets you reverse an arrow by introducing an interface in the stable component.

## Example

An online store has these components: `web-app`, `checkout`, `catalog`, `pricing`, `experiments` (A/B tests and feature flags), `analytics`, and `shared-kernel`. `pricing` is used by both checkout and catalog. Someone added a dependency from `pricing` to `experiments` so that discounts could be tested.

The checker below computes instability from a component-level graph and reports every edge that points from a more stable component to a less stable one. For simplicity it counts component-to-component edges rather than classes, which is a common approximation.

```typescript
export type DependencyGraph = Readonly<Record<string, readonly string[]>>;

export interface ComponentMetrics {
  fanIn: number;
  fanOut: number;
  instability: number; // fanOut / (fanIn + fanOut); 0 = stable, 1 = unstable
}

export interface SdpViolation {
  from: string;
  to: string;
  fromInstability: number;
  toInstability: number;
}

export function computeMetrics(graph: DependencyGraph): Map<string, ComponentMetrics> {
  const names = new Set(Object.keys(graph));
  for (const deps of Object.values(graph)) for (const dep of deps) names.add(dep);

  const fanIn = new Map<string, number>();
  for (const deps of Object.values(graph)) {
    for (const dep of new Set(deps)) fanIn.set(dep, (fanIn.get(dep) ?? 0) + 1);
  }

  const metrics = new Map<string, ComponentMetrics>();
  for (const name of names) {
    const inCount = fanIn.get(name) ?? 0;
    const outCount = new Set(graph[name] ?? []).size;
    const total = inCount + outCount;
    metrics.set(name, { fanIn: inCount, fanOut: outCount, instability: total === 0 ? 0 : outCount / total });
  }
  return metrics;
}

export function findSdpViolations(graph: DependencyGraph, tolerance = 0): SdpViolation[] {
  const metrics = computeMetrics(graph);
  const violations: SdpViolation[] = [];
  for (const [from, deps] of Object.entries(graph)) {
    const fromI = metrics.get(from)!.instability;
    for (const to of deps) {
      const toI = metrics.get(to)!.instability;
      if (toI > fromI + tolerance) violations.push({ from, to, fromInstability: fromI, toInstability: toI });
    }
  }
  return violations;
}
```

Run it on the current graph:

```typescript
const current: DependencyGraph = {
  "web-app": ["checkout", "catalog"],
  checkout: ["pricing", "shared-kernel"],
  catalog: ["pricing", "shared-kernel"],
  pricing: ["shared-kernel", "experiments"],
  experiments: ["analytics", "shared-kernel"],
  analytics: ["shared-kernel"],
  "shared-kernel": [],
};

console.table([...computeMetrics(current)].map(([name, m]) => ({ name, ...m, instability: m.instability.toFixed(2) })));
console.log(findSdpViolations(current));
// [{ from: "pricing", to: "experiments", fromInstability: 0.5, toInstability: 0.666... }]
```

`pricing` has two dependents and two dependencies, so `I = 0.50`. `experiments` has one dependent and two dependencies, so `I = 0.67`. The arrow points uphill. In practice, this shows up as the experiments team being unable to change its flag API without breaking pricing, and the pricing team having to redeploy whenever a flag library is upgraded.

The fix is dependency inversion. `pricing` declares the small interface it needs; `experiments` implements it; the composition root in `web-app` wires them together.

```typescript
// packages/pricing/src/discount-policy.ts
export interface DiscountPolicySource {
  percentOffFor(customerId: string, sku: string): number; // 0..100
}

export function priceCents(listCents: number, customerId: string, sku: string, policy: DiscountPolicySource): number {
  const percent = Math.min(100, Math.max(0, policy.percentOffFor(customerId, sku)));
  return Math.round(listCents * (100 - percent) / 100);
}

// packages/experiments/src/experiment-discounts.ts
import type { DiscountPolicySource } from "@shop/pricing";

export class ExperimentDiscounts implements DiscountPolicySource {
  constructor(private readonly variantOf: (experiment: string, customerId: string) => "control" | "treatment") {}
  percentOffFor(customerId: string, _sku: string): number {
    return this.variantOf("spring-discount-2026", customerId) === "treatment" ? 10 : 0;
  }
}
```

The new graph, with `web-app` now also depending on `experiments` to wire it in:

```typescript
const fixed: DependencyGraph = {
  "web-app": ["checkout", "catalog", "experiments"],
  checkout: ["pricing", "shared-kernel"],
  catalog: ["pricing", "shared-kernel"],
  pricing: ["shared-kernel"],
  experiments: ["pricing", "analytics", "shared-kernel"],
  analytics: ["shared-kernel"],
  "shared-kernel": [],
};

console.log(findSdpViolations(fixed)); // []
```

`pricing` now has three dependents and one dependency (`I = 0.25`), and `experiments` has one dependent and three dependencies (`I = 0.75`). Every arrow points toward lower instability. The experiments team can change its internals freely as long as it keeps implementing a four-line interface that the pricing team owns.

## When to use

- You are organizing a codebase into components (packages, modules, libraries) that different teams own and change at different rates.
- A widely used component keeps getting forced into releases by changes elsewhere.
- You are deciding where to put an interface between two components and want a principled answer.
- You want an automated architecture check that goes beyond "no cycles".
- You are reviewing a new dependency from a core component to something peripheral, such as a vendor SDK, an experiment framework, or a UI library.

## When to not use

- In a small codebase with one team and a handful of modules, where the metric is noise and a conversation is cheaper.
- On third-party libraries you do not control; their stability is a property of their maintainers, not of your import graph. Wrap volatile ones behind your own interface instead.
- As an exact numeric rule at the class level. The metric is designed for components; applying it to every class pair produces meaningless violations.
- For components that are deliberately unstable leaves, such as tests, scripts, and application entry points. They are expected to depend on everything.
- When a component is stable for reasons the metric cannot see (a published standard, a frozen protocol), and depending on it from something less stable is obviously fine. Use judgment over arithmetic.

## Applying the principle

Decide which components you *want* to be volatile. Martin points out that the metric only measures dependency structure, while volatility is about expected change. UI, integrations, experiments, and policy that changes with the business are usually intended to be volatile. Core domain rules, shared types, and abstract interfaces are usually intended to be stable.

Compute the metric and look for uphill arrows. A component-level graph is easy to extract from workspace manifests or import statements, as in the example. Treat the result as a conversation starter, not a verdict.

Fix violations by moving the interface, not the code. The usual move is to declare an interface in the stable component and implement it in the volatile one, as in [Hexagonal Architecture](../hexagonal-architecture/) ports and adapters. If the stable component needs only data, pass the data instead. If both components share something, extract it into a new, more stable component that both depend on.

Make stable components abstract. A component with `I` near 0 is hard to change, so it should contain things you rarely need to change: interfaces, types, and core rules. That is the [Stable Abstractions Principle](../stable-abstractions-principle/), and it is why SDP and DIP work together.

Automate the check. Add the violation finder to CI as an [Architecture Fitness Function](../architecture-fitness-function/), with a small tolerance to avoid flapping on near-equal values, and ratchet the count of violations down over time.

## Misapplication and limits

The metric is a proxy. It counts dependencies, not actual change frequency, business importance, or quality. A component can have low instability by the formula and still change every day because its requirements do. Combine the metric with version control history: a component with low `I` and high churn is the real hot spot.

Stability is not a virtue in itself. A system in which every component is maximally stable cannot change at all. Martin makes the point that you want a mix: stable components at the core and unstable ones at the edges, with arrows running from the edges inward. This is the same shape as [Clean Architecture](../clean-architecture/) and its dependency rule.

Inversion can be overdone. Introducing an interface for every edge, "just in case", adds indirection everywhere and makes the code harder to read. Invert where there is an actual violation or a clear reason to expect volatility.

Counting matters. Martin's original definition counts classes crossing the boundary, while many tools count component edges or files. Different counts give different numbers. Pick one, apply it consistently, and compare components to each other rather than to absolute thresholds.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Keeps volatile code easy to change and core code insulated from it | Requires deciding which components should be volatile |
| Gives a measurable, automatable rule for dependency direction | The instability metric is a proxy and can mislead |
| Reduces forced releases of widely used components | Fixing violations adds interfaces and wiring code |
| Encourages a clear core-to-edge architecture | Over-applied, leads to indirection everywhere |
| Combines naturally with DIP and the Stable Abstractions Principle | Little value in small systems or single-team codebases |

The central tension is between flexibility and dependability. Everyone wants to depend on things that will not change under them, and everyone wants their own code to be free to change. SDP reconciles the two by arranging components so that the things that must stay put are depended on, and the things that must move freely are depended on by nobody. The price is a little more abstraction at the boundaries where those two kinds of code meet.

## Related patterns

- [Acyclic Dependencies Principle](../acyclic-dependencies-principle/): the prerequisite; with no cycles, SDP decides which way each edge should point.
- [Stable Abstractions Principle](../stable-abstractions-principle/): stable components should be abstract, so they can be extended without being changed.
- [Dependency Inversion Principle](../dependency-inversion-principle/): the standard technique for reversing an uphill dependency.
- [Common Closure Principle](../common-closure-principle/): grouping code that changes together reduces the number of edges that cross volatility boundaries.
- [Separated Interface](../separated-interface/): the pattern of declaring an interface in one component and implementing it in another, as in the example.
- [Hexagonal Architecture](../hexagonal-architecture/): places stable domain code at the center and volatile adapters at the edges.
- [Clean Architecture](../clean-architecture/): its dependency rule is SDP applied to concentric layers.
- [Architecture Fitness Function](../architecture-fitness-function/): runs the instability check automatically in CI.

## References and further reading

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. <https://www.pearson.com/en-us/subject-catalog/p/clean-architecture-a-craftsman-s-guide-to-software-structure-and-design/P200000009528>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002.
- Robert C. Martin, "Stability", *C++ Report*, 1997.
- Robert C. Martin, "OO Design Quality Metrics: An Analysis of Dependencies", 1994. The paper that introduced the instability and abstractness metrics.
- Wikipedia, "Stable dependencies principle". <https://en.wikipedia.org/wiki/Stable_dependencies_principle>
- Wikipedia, "Software package metrics". <https://en.wikipedia.org/wiki/Software_package_metrics>
- Neal Ford, Rebecca Parsons, and Patrick Kua, *Building Evolutionary Architectures*, O'Reilly Media, 2017.
- Adam Tornhill, *Your Code as a Crime Scene*, Pragmatic Bookshelf, 2015. Combines version-control history with structure to find hot spots, a useful complement to the instability metric.
