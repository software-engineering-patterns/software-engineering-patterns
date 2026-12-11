---
title: Common Closure Principle
slug: common-closure-principle
category: principles
kind: principle
summary: Put code that changes for the same reasons and at the same times into the same component, and keep code that changes for different reasons apart.
aliases:
  - CCP
tags:
  - package-design
  - component-design
  - cohesion
  - maintainability
related:
  - single-responsibility-principle
  - reuse-release-equivalence-principle
  - common-reuse-principle
  - open-closed-principle
  - shotgun-surgery
  - divergent-change
  - modular-monolith
  - stable-abstractions-principle
---

# Common Closure Principle

## Summary

The Common Closure Principle (CCP) says that code which changes together should live together. When a single business change forces you to edit, rebuild, and release five components, those components are split along the wrong lines. CCP asks you to group classes and modules by the reasons they change, so that most changes land in one component and leave the rest of the system alone.

## Statement

In *Clean Architecture*, Robert C. Martin puts it this way: "Gather into components those classes that change for the same reasons and at the same times. Separate into different components those classes that change at different times and for different reasons."

His earlier formulation, in *Agile Software Development: Principles, Patterns, and Practices*, is phrased in terms of packages and closure: the classes in a package should be closed together against the same kinds of changes, so that a change affecting the package affects all of its classes and no other packages.

The word "closure" comes from the [Open-Closed Principle](../open-closed-principle/). No component can be closed against every possible change, so you choose the kinds of change you expect and make sure each kind touches as few components as possible, ideally one.

## Origin

CCP is one of three principles of component [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) that Martin introduced in his 1996 *C++ Report* column "Granularity", alongside the [Reuse-Release Equivalence Principle](../reuse-release-equivalence-principle/) and the [Common Reuse Principle](../common-reuse-principle/). All three were collected in his 2002 book and restated for components in *Clean Architecture* (2017).

Martin describes CCP as the [Single Responsibility Principle](../single-responsibility-principle/) restated for components. SRP says a class should have one reason to change; CCP says a component should have one reason to change, or at least that the things which change for one reason should not be scattered across many components. The underlying idea is older still: David Parnas's 1972 paper on decomposing systems into modules argued that module boundaries should hide design decisions likely to change, which is the same instinct applied to [information hiding](https://en.wikipedia.org/wiki/Information_hiding).

## Explanation

Why does it matter where a change lands? Because components are the units you build, test, release, and deploy. A change confined to one component means one review, one pipeline, one release, and one set of consumers to think about. A change spread over five means five of each, plus the coordination to release them in the right order.

For most applications, maintainability matters more than reusability. Martin makes this point directly: if code must change, you would rather all the changes happen in one component than be distributed across many. That makes CCP the principle teams feel most in daily work.

A typical CCP violation is the layer-first structure. Many codebases start with components named for technical roles:

- `@shop/api` with all HTTP controllers,
- `@shop/services` with all business logic,
- `@shop/repositories` with all database access,
- `@shop/models` with all data types.

Now the business asks for gift wrapping at checkout. You add a field to the order model, a column in the repository, a rule in the order service, and a parameter in the controller. Four components change, four packages are rebuilt, and four sets of tests run, for one feature. The code smell for this at the class level is [Shotgun Surgery](../shotgun-surgery/); CCP is the same diagnosis at the component level.

The opposite failure also exists. A component that changes for many unrelated reasons (tax rules, email templates, and warehouse integration all in one "core" package) causes [Divergent Change](../divergent-change/): every team touches it, every release bundles unrelated work, and merge conflicts become routine.

CCP's cure for both is to organize components around the axes of change you actually observe. In business software those axes are usually business capabilities (orders, shipping, pricing, invoicing) and the volatile external details (a specific payment provider, a specific carrier's API). Grouping by capability is often called "package by feature", as opposed to "package by layer".

CCP pulls toward larger components: when in doubt, put things that might change together in the same place. That is why it is in tension with the Common Reuse Principle, which pulls toward smaller ones. Early in a project, when the code is mostly being changed rather than reused, CCP usually wins.

## Example

The shop's team wants evidence before reorganizing, so they mine version control. If two components are changed together in most commits, they probably belong together. The script below reads `git log`, maps each file to its workspace package, and reports pairs of packages that change together more often than a threshold.

```typescript
// tools/co-change.ts
import { execFileSync } from "node:child_process";

interface CoChange {
  pair: [string, string];
  together: number;
  ratio: number; // together / commits touching either package
}

export function packageOf(file: string): string | undefined {
  const match = /^packages\/([^/]+)\//.exec(file);
  return match?.[1];
}

export function readCommits(since: string): string[][] {
  const log = execFileSync("git", ["log", `--since=${since}`, "--name-only", "--pretty=format:--commit--"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return log
    .split("--commit--")
    .map((chunk) => chunk.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((files) => files.length > 0);
}

export function coChanges(commits: readonly string[][], minRatio = 0.5, minTogether = 5): CoChange[] {
  const touched = new Map<string, number>();
  const pairs = new Map<string, number>();

  for (const files of commits) {
    const pkgs = [...new Set(files.map(packageOf).filter((p): p is string => p !== undefined))].sort();
    for (const p of pkgs) touched.set(p, (touched.get(p) ?? 0) + 1);
    for (let i = 0; i < pkgs.length; i++) {
      for (let j = i + 1; j < pkgs.length; j++) {
        const key = `${pkgs[i]}|${pkgs[j]}`;
        pairs.set(key, (pairs.get(key) ?? 0) + 1);
      }
    }
  }

  const results: CoChange[] = [];
  for (const [key, together] of pairs) {
    const [a, b] = key.split("|") as [string, string];
    const either = (touched.get(a) ?? 0) + (touched.get(b) ?? 0) - together;
    const ratio = together / either;
    if (together >= minTogether && ratio >= minRatio) results.push({ pair: [a, b], together, ratio });
  }
  return results.sort((x, y) => y.ratio - x.ratio);
}

for (const { pair, together, ratio } of coChanges(readCommits("6 months ago"))) {
  console.log(`${pair.join(" + ")}: changed together in ${together} commits (${Math.round(ratio * 100)}%)`);
}
// api + services: changed together in 212 commits (81%)
// repositories + services: changed together in 187 commits (74%)
// models + repositories: changed together in 160 commits (69%)
```

The output confirms the suspicion: the layers move as one. The team restructures by capability. The shipping component now holds everything that changes when shipping rules change, from the request handler to the table query.

```typescript
// packages/shipping/src/index.ts
export interface ShippingQuote { carrier: string; service: string; costMinor: number; estimatedDays: number }

export interface Parcel { weightGrams: number; destinationCountry: string; giftWrapped: boolean }

export interface RateTable {
  ratesFor(destinationCountry: string): Promise<{ carrier: string; service: string; baseMinor: number; perKgMinor: number; days: number }[]>;
}

const GIFT_WRAP_SURCHARGE_MINOR = 350;

export async function quoteShipping(parcel: Parcel, rates: RateTable): Promise<ShippingQuote[]> {
  if (parcel.weightGrams <= 0) throw new RangeError("Parcel weight must be positive");
  const kg = Math.ceil(parcel.weightGrams / 1000);
  const options = await rates.ratesFor(parcel.destinationCountry);
  return options
    .map((r) => ({
      carrier: r.carrier,
      service: r.service,
      costMinor: r.baseMinor + r.perKgMinor * kg + (parcel.giftWrapped ? GIFT_WRAP_SURCHARGE_MINOR : 0),
      estimatedDays: r.days,
    }))
    .sort((a, b) => a.costMinor - b.costMinor);
}

// packages/shipping/src/http.ts
import type { RateTable } from "./index.js";
import { quoteShipping } from "./index.js";

export function shippingQuoteHandler(rates: RateTable) {
  return async (request: Request): Promise<Response> => {
    const body = (await request.json()) as { weightGrams: number; country: string; giftWrapped?: boolean };
    const quotes = await quoteShipping(
      { weightGrams: body.weightGrams, destinationCountry: body.country, giftWrapped: body.giftWrapped ?? false },
      rates,
    );
    return Response.json({ quotes });
  };
}
```

Adding gift wrapping to shipping is now one change in one component. The `RateTable` interface keeps the database driver out: a separate `@shop/shipping-postgres` package implements it, because database technology changes for different reasons and at different times than shipping rules. That split is CCP too, and it lines up with the [Stable Abstractions Principle](../stable-abstractions-principle/): the capability package is stable and holds the abstraction, the adapter is volatile and concrete.

## When to use

- A single feature routinely requires edits in several components, each with its own build or release.
- You are choosing a top-level structure for a new service, library family, or [Modular Monolith](../modular-monolith/).
- Different teams own different business capabilities and keep colliding in shared packages.
- Release coordination (publishing A before B before C) has become a regular chore.
- Version history shows certain packages almost always change together.

## When to not use

- For a small application with one deployable and a handful of folders, where "components" are just directories and a cross-cutting change costs nothing extra.
- When the main consumers are outside your organization and value small, focused dependencies more than you value convenient changes. There, the [Common Reuse Principle](../common-reuse-principle/) should usually win.
- When you cannot yet tell which changes are likely. Guessing axes of change too early produces boundaries you will have to undo; wait for evidence, or use the [Rule of Three](../rule-of-three/) as a rough guide.
- As a reason to merge everything into one component. "It all changes together" can be a symptom of tangled code, not a reason to give up on boundaries.

## Applying the principle

1. **List the kinds of change you expect.** Use the roadmap, the backlog, and version history. "Tax rules change every quarter" and "we may replace the carrier integration" are the kinds of statements you want.
2. **Measure co-change.** Mine version control as in the example. Pairs of components that change together most of the time are candidates for merging; a component whose commits split cleanly into unrelated groups is a candidate for splitting.
3. **Restructure around capabilities, keep technical details at the edges.** Business rules for one capability go together. Volatile technical details (database drivers, vendor SDKs) go into separate adapter components that depend on the capability's interfaces.
4. **Move incrementally.** Move one capability at a time, keeping the old structure working, and let tests confirm nothing changed in behavior.
5. **Watch the other direction.** After merging, check that consumers are not now forced to depend on large components for a small part (a Common Reuse Principle problem). Split by consumer need if they are.
6. **Revisit as the system ages.** The forces shift: young systems favor CCP, mature systems with many consumers lean toward reuse.

## Misapplication and limits

CCP relies on predicting change, and predictions are often wrong. Boundaries drawn around the changes you expected can be orthogonal to the changes you actually get. Treat the structure as a hypothesis to revisit, not a permanent decision.

Merging components because they change together can hide a deeper problem. If orders and invoicing always change together because invoicing reads the order tables directly, the fix may be a better contract between them, not a bigger component.

CCP does not say anything about the direction of dependencies. A well-closed component can still sit in a cycle or depend on something volatile; the [Acyclic Dependencies Principle](../acyclic-dependencies-principle/) and Stable Dependencies Principle cover that.

Finally, the "one reason to change" framing is a heuristic. Real components have several stakeholders. The goal is to minimize the number of components a typical change touches, not to reach a mathematically pure partition.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Most changes touch, build, and release one component | Pulls toward larger components that carry more than any one consumer needs |
| Fewer coordinated releases and fewer cross-team merge conflicts | Depends on predicting change, which is often wrong |
| Aligns code structure with business capabilities and team ownership | Package-by-feature can duplicate small technical helpers across components |
| Makes Shotgun Surgery visible and fixable at the architecture level | Can mask tangled dependencies when used to justify merging |

The central tension is between the maintainer and the consumer. CCP optimizes for the people changing the code: fewer components to touch per change. The Common Reuse Principle optimizes for the people using it: fewer unneeded dependencies. Most systems start nearer the CCP end because they are changed far more than they are reused, and shift toward CRP as other teams come to depend on them.

## Related patterns

- [Single Responsibility Principle](../single-responsibility-principle/): the class-level version of the same idea.
- [Reuse-Release Equivalence Principle](../reuse-release-equivalence-principle/): together with CCP, pulls toward larger, coherent release units.
- [Common Reuse Principle](../common-reuse-principle/): the counterweight that keeps components small enough to reuse.
- [Open-Closed Principle](../open-closed-principle/): the source of the word "closure"; CCP picks which changes each component is closed against.
- [Shotgun Surgery](../shotgun-surgery/): the class-level smell of one change touching many places.
- [Divergent Change](../divergent-change/): the opposite smell, one module changing for many reasons.
- [Modular Monolith](../modular-monolith/): an architecture that usually applies CCP by organizing modules around business capabilities.
- [Stable Abstractions Principle](../stable-abstractions-principle/): explains why volatile adapters should be split from stable capability components.

## References and further reading

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, chapter 13, "Component Cohesion". <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, "Granularity", *C++ Report*, November-December 1996.
- David L. Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 15(12), 1972.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Describes Shotgun Surgery and Divergent Change.
- Adam Tornhill, *Software Design X-Rays*, Pragmatic Bookshelf, 2018. Covers change coupling analysis from version control.
- Wikipedia, "Package principles". <https://en.wikipedia.org/wiki/Package_principles>
