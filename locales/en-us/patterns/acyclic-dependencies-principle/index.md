---
title: Acyclic Dependencies Principle
slug: acyclic-dependencies-principle
category: principles
kind: principle
summary: Allow no cycles in the dependency graph between components, so that each component can be built, tested, and released without dragging in everything that depends on it.
aliases:
  - ADP
  - No Cyclic Dependencies
tags:
  - architecture
  - modularity
  - component-design
  - coupling
related:
  - circular-dependency
  - stable-dependencies-principle
  - stable-abstractions-principle
  - dependency-inversion-principle
  - common-closure-principle
  - layered-architecture
  - modular-monolith
  - architecture-fitness-function
---

# Acyclic Dependencies Principle

## Summary

The Acyclic Dependencies Principle (ADP) says that the graph of dependencies between your components (packages, modules, libraries, services) must contain no cycles. If billing depends on orders and orders depends on billing, they are no longer two components; they are one component split across two folders, and neither can change, build, test, or ship alone. Keeping the graph a directed acyclic graph gives every component a clear set of things it depends on and a clear set of things it can ignore.

## Statement

Robert C. Martin states the principle as:

> Allow no cycles in the component dependency graph.

Earlier formulations used "package" instead of "component". Either way, the unit is a group of code that is built, versioned, or owned together, not an individual class. The principle applies wherever you have such units: npm workspaces in a monorepo, modules in a [Modular Monolith](../modular-monolith/), Java JARs, .NET assemblies, or services that call one another.

## Origin

Martin introduced the principle in the mid-1990s in his column for *C++ Report*, as one of a set of package design principles, and collected them in *Agile Software Development: Principles, Patterns, and Practices* (2002). He revisited them in *Clean Architecture* (2017), where ADP heads the three "component coupling" principles alongside the [Stable Dependencies Principle](../stable-dependencies-principle/) and the [Stable Abstractions Principle](../stable-abstractions-principle/). The companion "component cohesion" principles are the Reuse/Release Equivalence Principle, the [Common Closure Principle](../common-closure-principle/), and the Common Reuse Principle. Wikipedia groups them as the [package principles](https://en.wikipedia.org/wiki/Package_principles).

Martin motivates ADP with what he calls the "morning after syndrome": you go home with your code working, come back the next morning, and find it broken because someone changed something you depend on. On a large team, everyone steps on everyone else. One historical fix was the "weekly build", where developers work in isolation for four days and integrate on the fifth; integration then grows until it eats the week. Martin's preferred fix is to partition the system into releasable components that teams can work on independently, which only works if the dependencies between those components form a directed acyclic graph.

## Explanation

In a [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph), you can always find an order in which to process the nodes so that each one comes after everything it depends on. That ordering, a topological sort, is what lets you build and release components bottom-up. Consider what it buys you.

- **Independent release.** To release a new version of `pricing`, you need to check it against the components it depends on. You do not need to rebuild anything upstream of it.
- **Focused testing.** To test `orders`, you build `orders` and its dependencies. You do not need the whole system.
- **Clear impact.** When you change `catalog`, the components affected are exactly those that transitively depend on it, and you can list them.
- **Sensible build order.** Tools can compile and publish components in dependency order without special cases.

A cycle destroys all four. If `orders` depends on `billing`, and `billing` depends on `customers`, and `customers` depends on `orders`, then those three are a single strongly connected unit. Changing any of them can break the others. Testing one requires building all three. Releasing one requires releasing all three together. And the cycle also pulls in everything each of them depends on, so the blast radius is larger than it looks.

Cycles also fight comprehension. In an acyclic graph, you can understand a component by understanding it and what is below it. In a cycle, there is no "below"; to understand anything you must understand everything in the loop.

It is useful to separate ADP from its neighbors. [Circular Dependency](../circular-dependency/) is the anti-pattern ADP forbids, and the catalog describes it at the level of classes and modules too. The [Stable Dependencies Principle](../stable-dependencies-principle/) assumes an acyclic graph and goes further, saying which *direction* each edge should point. The [Dependency Inversion Principle](../dependency-inversion-principle/) is a technique, the most common tool for breaking a cycle without merging components.

## Example

An order management system has an `orders` component and a `billing` component. When an order is placed, `orders` asks `billing` for an invoice. To build the invoice, `billing` reached back into `orders` to load the order lines. That created a cycle.

```typescript
// packages/orders/src/place-order.ts
import { createInvoice } from "@shop/billing";
import { OrderRepository } from "./order-repository.js";

export async function placeOrder(repo: OrderRepository, orderId: string): Promise<void> {
  await repo.markPlaced(orderId);
  await createInvoice(orderId);
}

// packages/billing/src/create-invoice.ts
import { defaultOrderRepository } from "@shop/orders"; // the edge that closes the cycle

export async function createInvoice(orderId: string): Promise<string> {
  const order = await defaultOrderRepository.findById(orderId);
  const totalCents = order.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return saveInvoice(order.customerId, totalCents);
}
declare function saveInvoice(customerId: string, totalCents: number): Promise<string>;
```

There are two standard fixes. The first is to apply dependency inversion: `billing` declares exactly the data it needs, and `orders` supplies it. The edge from `billing` to `orders` disappears.

```typescript
// packages/billing/src/create-invoice.ts
export interface InvoiceRequest {
  orderId: string;
  customerId: string;
  lines: readonly { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function createInvoice(request: InvoiceRequest): Promise<string> {
  const totalCents = request.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return saveInvoice(request.customerId, totalCents);
}
declare function saveInvoice(customerId: string, totalCents: number): Promise<string>;

// packages/orders/src/place-order.ts
import { createInvoice, type InvoiceRequest } from "@shop/billing";
import type { OrderRepository } from "./order-repository.js";

export async function placeOrder(repo: OrderRepository, orderId: string): Promise<string> {
  const order = await repo.markPlaced(orderId);
  const request: InvoiceRequest = { orderId: order.id, customerId: order.customerId, lines: order.lines };
  return createInvoice(request);
}
```

The second fix is to extract a new component that both depend on. If `orders` and `billing` were sharing, say, a tax calculation, moving it into a new `tax` component that both import turns the cycle into a "V". Martin notes that this second fix makes the component structure shift as the system grows, which is normal: the component graph is shaped by buildability and maintainability, not drawn once at the start.

Fixing one cycle is not enough; you want to know about the next one before it merges. Here is a small checker based on Tarjan's [strongly connected components](https://en.wikipedia.org/wiki/Strongly_connected_component) algorithm. Every strongly connected component with more than one member, or a member that depends on itself, is a cycle.

```typescript
export type DependencyGraph = Readonly<Record<string, readonly string[]>>;

export function findCycles(graph: DependencyGraph): string[][] {
  let nextIndex = 0;
  const index = new Map<string, number>();
  const lowLink = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const cycles: string[][] = [];

  const visit = (node: string): void => {
    index.set(node, nextIndex);
    lowLink.set(node, nextIndex);
    nextIndex++;
    stack.push(node);
    onStack.add(node);

    for (const dep of graph[node] ?? []) {
      if (!index.has(dep)) {
        visit(dep);
        lowLink.set(node, Math.min(lowLink.get(node)!, lowLink.get(dep)!));
      } else if (onStack.has(dep)) {
        lowLink.set(node, Math.min(lowLink.get(node)!, index.get(dep)!));
      }
    }

    if (lowLink.get(node) === index.get(node)) {
      const members: string[] = [];
      let member: string;
      do {
        member = stack.pop()!;
        onStack.delete(member);
        members.push(member);
      } while (member !== node);
      if (members.length > 1 || (graph[node] ?? []).includes(node)) cycles.push(members.reverse());
    }
  };

  for (const node of Object.keys(graph)) if (!index.has(node)) visit(node);
  return cycles;
}
```

In CI, generate the graph from your workspace manifests or import statements, then fail the build if any cycle appears. This is an [Architecture Fitness Function](../architecture-fitness-function/): an automated test of a structural property.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { findCycles } from "./find-cycles.js";
import { loadWorkspaceGraph } from "./workspace-graph.js"; // reads each package.json's dependencies

test("component dependency graph is acyclic", async () => {
  const graph = await loadWorkspaceGraph("packages");
  const cycles = findCycles(graph);
  assert.deepEqual(cycles, [], `Dependency cycles found:\n${cycles.map((c) => c.join(" -> ")).join("\n")}`);
});
```

For this graph, `findCycles({ orders: ["billing"], billing: ["customers"], customers: ["orders"], catalog: [] })` returns a single cycle containing `orders`, `billing`, and `customers`. Existing tools do the same job at the file level: `madge --circular`, the `import/no-cycle` ESLint rule, dependency-cruiser's `no-circular` rule, and Nx's module boundary rules for monorepos.

## When to use

- Your system is split into components that different people or teams change, build, or release.
- You run a monorepo or a modular monolith and want packages to stay independently testable.
- Build times are growing because every change seems to rebuild everything.
- You plan to extract a component into a library or service later; cycles make extraction impossible without first breaking them.
- You want a cheap, automatable architecture rule with a clear pass or fail.

## When to not use

- Inside a single small component, between closely collaborating classes. Mutual references there (a parent and its children, a doubly linked list) are often natural. The principle is about component boundaries.
- In a prototype or spike where the component boundaries are not yet known. Enforcing acyclicity between folders you will reshuffle next week is wasted ceremony.
- When two components are genuinely one concept. If every change touches both, merge them instead of contorting the design to keep them apart.
- As a reason to introduce an interface for every edge. Break real cycles; do not invert dependencies speculatively.

## Applying the principle

Measure first. Generate the component dependency graph and list the strongly connected components. In a legacy system you may find one giant knot; that tells you where to start.

Break cycles with the cheapest fix that preserves meaning. Common moves, roughly in order of preference:

1. Move the offending code to the component where it belongs, often revealing that a function was in the wrong place.
2. Pass data instead of reaching back for it, as in the example.
3. Invert the dependency: the lower component declares an interface, the upper one implements it. This is the [Dependency Inversion Principle](../dependency-inversion-principle/) and the essence of a [Separated Interface](../separated-interface/).
4. Extract a new component containing what both sides share.
5. Replace a direct call with an event, so the upstream component publishes and the downstream one subscribes. This removes the compile-time edge, but beware hiding a logical cycle behind a message bus.

Ratchet. Once the count of cycles is known, fail the build if it increases, then drive it toward zero. A [Layered Architecture](../layered-architecture/) or explicit allowed-dependency list can prevent new cycles by construction.

Watch runtime and type-only edges. In TypeScript, an `import type` disappears at runtime but still couples compilation. Decide whether your rule covers it (usually yes, for component boundaries).

## Misapplication and limits

Acyclic is necessary, not sufficient. A graph with no cycles can still have every component depending on a volatile one, or a "utilities" component that everything imports and nobody owns. The Stable Dependencies and Stable Abstractions principles address those problems.

Breaking a cycle mechanically can hide it rather than remove it. Replacing an import with a string-keyed service lookup, a global event bus, or a reflection call removes the arrow from the import graph while keeping the runtime coupling. The tools go quiet, and the system is just as tangled. Ask whether the two components still need to change together; if they do, the cycle is still there.

The principle also applies to services, but with more cost. A cycle between two deployable services means neither can be deployed safely without the other, a symptom of a [Distributed Monolith](../distributed-monolith/). There, breaking cycles usually requires redrawing service boundaries rather than adding an interface.

Finally, zero cycles at the file level is a stricter goal than ADP demands. It is often worthwhile, because file-level cycles cause module initialization bugs in JavaScript, but it is a separate decision.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Components can be built, tested, and released independently | Breaking existing cycles takes design effort |
| Change impact is predictable and bounded | Extra interfaces or data types appear at boundaries |
| Enables a clean build order and incremental builds | Mechanical fixes can hide coupling instead of removing it |
| Easy to check automatically in CI | Rigid rules can push teams into awkward splits of one concept |
| Makes later extraction into libraries or services feasible | Does not by itself ensure dependencies point the right way |

The central tension is between local convenience and global independence. Reaching across to another component for one function is the easiest thing in the moment, and each such reach seems harmless. The cycle it creates is paid for by everyone, in builds, tests, releases, and understanding. ADP asks you to pay a small design cost at the moment of the dependency, passing data, inverting an interface, or moving code, in exchange for components that stay separable.

## Related patterns

- [Circular Dependency](../circular-dependency/): the anti-pattern this principle forbids.
- [Stable Dependencies Principle](../stable-dependencies-principle/): given an acyclic graph, makes edges point toward stability.
- [Stable Abstractions Principle](../stable-abstractions-principle/): stable components should be abstract, which makes inverting dependencies practical.
- [Dependency Inversion Principle](../dependency-inversion-principle/): the main technique for breaking a cycle without merging components.
- [Common Closure Principle](../common-closure-principle/): groups code that changes together, which often removes the reason for a cycle.
- [Layered Architecture](../layered-architecture/): enforces acyclicity by allowing dependencies only downward.
- [Modular Monolith](../modular-monolith/): a setting where acyclic module boundaries keep the monolith maintainable.
- [Architecture Fitness Function](../architecture-fitness-function/): the automated check that keeps the graph acyclic over time.

## References and further reading

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. <https://www.pearson.com/en-us/subject-catalog/p/clean-architecture-a-craftsman-s-guide-to-software-structure-and-design/P200000009528>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002.
- Robert C. Martin, "Granularity", *C++ Report*, 1996.
- John Lakos, *Large-Scale C++ Software Design*, Addison-Wesley, 1996. An early, detailed treatment of levelization and the cost of cyclic physical dependencies.
- Neal Ford, Rebecca Parsons, and Patrick Kua, *Building Evolutionary Architectures*, O'Reilly Media, 2017. Introduces architecture fitness functions, including cycle checks.
- Wikipedia, "Acyclic dependencies principle". <https://en.wikipedia.org/wiki/Acyclic_dependencies_principle>
- dependency-cruiser documentation and rule set, including `no-circular`. <https://github.com/sverweij/dependency-cruiser>
- eslint-plugin-import, rule `import/no-cycle`. <https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/no-cycle.md>
