---
title: Monorepo
slug: monorepo
category: devops
kind: pattern
summary: Keep many projects, libraries, and services in one version-controlled repository with shared tooling, so changes across them land atomically.
aliases:
  - Monolithic repository
  - Single repository
tags:
  - version-control
  - build-systems
  - code-organization
  - developer-productivity
related:
  - trunk-based-development
  - continuous-integration
  - semantic-versioning
  - acyclic-dependencies-principle
  - build-once-deploy-many
  - deployment-pipeline
  - conways-law
  - microservice-architecture
---

# Monorepo

## Summary

A monorepo stores many distinct projects (applications, services, and shared libraries) in a single [version control](https://en.wikipedia.org/wiki/Version_control) repository, with one history, one set of tooling, and dependencies between projects expressed as source references instead of published versions. A change that touches a library and all of its callers can be reviewed, tested, and committed as one atomic unit. To stay fast at scale, a monorepo needs a build system that understands the project graph and only builds and tests what a change affects.

## Also known as

Monolithic repository, single repository, or "one repo". The opposite arrangement, one repository per project, is usually called polyrepo or multi-repo.

## Intent

Make cross-project changes cheap and safe by putting all related code in one place where it is visible, versioned together, and verified together, while keeping builds and ownership scoped to the projects each change actually touches.

## Problem

A retail company runs a checkout API, a storefront, a nightly reporting job, and a dozen shared libraries, each in its own repository. The `money` library, which formats and rounds currency amounts, has a bug: it rounds half-cent tax amounts inconsistently with the payments library.

Fixing it takes a week. You change `money` and publish 3.2.0. Then you open pull requests in five consuming repositories to bump the dependency. Two of them are still on 2.x because of an unrelated breaking change last year, so they need a migration first. The reporting job's CI was never set up to run integration tests against new library versions, so nobody notices it breaks until the monthly finance report is wrong. Meanwhile the storefront has pinned 3.1.4 through a transitive dependency, so production now runs two different rounding rules at once.

Every boundary between repositories turned a simple change into a coordination problem: versions to publish, ranges to bump, CI pipelines to trigger, and teams to chase. Large refactorings, like renaming a widely used function, become practically impossible, so the codebase accumulates workarounds.

## Context and forces

- **Atomic changes versus independent histories.** You want to change a library and its callers together, but each team also wants its own pace.
- **Visibility versus isolation.** Seeing all code encourages reuse and makes impact analysis easy; it also makes it easy to depend on things you should not.
- **Build cost grows with size.** Naively building and testing everything on every commit becomes untenable at a few hundred projects.
- **Ownership must stay clear.** One repository must still say which team reviews which directory.
- **Tooling assumptions.** Many version control hosts, IDEs, and CI systems assume one project per repository and slow down on very large repositories.
- **Diamond dependencies.** With separate repositories, two libraries can require incompatible versions of a third; with one repository, there is one version of everything.

## Solution

Put the projects in one repository and replace published-version dependencies with source dependencies on the current head. Then add the infrastructure that makes this workable:

- **One version policy.** Each internal library exists at exactly one version: the one in the commit you are looking at. Third-party dependencies are also pinned once for the whole repository where possible.
- **An explicit project graph.** Each project declares the projects it depends on. The build tool reads this graph, which must be a [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph).
- **Affected-only builds.** For each change, compute the projects whose files changed plus everything that depends on them, transitively, and build and test only those. Cache build outputs by content hash so unchanged projects are never rebuilt.
- **Boundary enforcement.** Rules such as "applications may not import other applications" or "domain libraries may not import data-access libraries" are checked in CI, so visibility does not become a free-for-all.
- **Directory ownership.** A code owners file maps paths to teams, and reviews are routed accordingly.
- **Trunk-based workflow.** Short-lived branches merging to one main line, because a long-lived branch in a monorepo diverges from everything at once.

The participants are the **repository** (one history), the **projects** (apps and libraries in their own directories), the **project graph**, the **build system** (which computes affected projects and caches outputs), **ownership rules**, and **CI**, which runs the affected set on every change.

A monorepo is a decision about where source code lives. It is not a decision about how software is deployed. You can keep a hundred independently deployed microservices in one monorepo, and you can build a single deployable monolith from many repositories.

## Structure

```mermaid
flowchart TB
    subgraph repo[One repository, one history]
        subgraph apps[apps/]
            A1[checkout-api]
            A2[storefront]
            A3[reporting-job]
        end
        subgraph libs[libs/]
            L1[orders-domain]
            L2[payments-client]
            L3[money]
        end
    end
    A1 --> L1
    A1 --> L2
    A2 --> L1
    A3 --> L3
    L1 --> L3
    L2 --> L3
    CH[Changed files] --> BS[Build system:<br/>map files to projects,<br/>walk reverse edges]
    BS --> AF[Affected set: build, test, cache]
```

Applications depend on libraries through the project graph, not through a package registry. When a commit changes files under `libs/payments-client`, the build system maps those files to their owning project, walks the graph backward to find every dependent (here, `checkout-api`), and runs only those builds and tests, reusing cached results for everything else. A change to `money` affects every project, which is exactly the signal you want before merging it.

## Example

CI needs to answer three questions on every pull request: which projects does this change affect, in what order should they be built, and does the change break any boundary rule? The tools named under Known uses do this for you; the following TypeScript shows the core logic so the behavior is clear.

```typescript
interface WorkspaceProject {
  readonly name: string;
  readonly root: string; // directory relative to the repository root
  readonly dependsOn: readonly string[];
  readonly tags: readonly string[]; // for example "type:app", "scope:payments"
}

interface BoundaryRule {
  readonly sourceTag: string;
  readonly allowedTargetTags: readonly string[];
}

interface AffectedResult {
  readonly projects: readonly string[];
  readonly runEverything: boolean;
}

export class ProjectGraph {
  private readonly byName = new Map<string, WorkspaceProject>();
  private readonly dependents = new Map<string, Set<string>>();

  constructor(projects: readonly WorkspaceProject[]) {
    for (const project of projects) this.byName.set(project.name, project);
    for (const project of projects) {
      for (const dep of project.dependsOn) {
        if (!this.byName.has(dep)) throw new Error(`${project.name} depends on unknown project ${dep}`);
        const set = this.dependents.get(dep) ?? new Set<string>();
        set.add(project.name);
        this.dependents.set(dep, set);
      }
    }
  }

  ownerOf(filePath: string): WorkspaceProject | undefined {
    let best: WorkspaceProject | undefined;
    for (const project of this.byName.values()) {
      const inside = filePath.startsWith(`${project.root}/`);
      if (inside && (!best || project.root.length > best.root.length)) best = project;
    }
    return best;
  }

  affectedBy(changedFiles: readonly string[]): AffectedResult {
    const queue: string[] = [];
    for (const file of changedFiles) {
      const owner = this.ownerOf(file);
      // A file outside every project (root config, lockfile) can affect anything.
      if (!owner) return { projects: this.topologicalOrder(), runEverything: true };
      queue.push(owner.name);
    }

    const affected = new Set<string>();
    while (queue.length > 0) {
      const name = queue.pop();
      if (name === undefined || affected.has(name)) continue;
      affected.add(name);
      for (const dependent of this.dependents.get(name) ?? []) queue.push(dependent);
    }
    return { projects: this.topologicalOrder().filter((n) => affected.has(n)), runEverything: false };
  }

  topologicalOrder(): string[] {
    const order: string[] = [];
    const state = new Map<string, "visiting" | "done">();
    const visit = (name: string, path: readonly string[]): void => {
      const current = state.get(name);
      if (current === "done") return;
      if (current === "visiting") throw new Error(`Dependency cycle: ${[...path, name].join(" -> ")}`);
      state.set(name, "visiting");
      for (const dep of this.byName.get(name)?.dependsOn ?? []) visit(dep, [...path, name]);
      state.set(name, "done");
      order.push(name); // dependencies first
    };
    for (const name of this.byName.keys()) visit(name, []);
    return order;
  }

  boundaryViolations(rules: readonly BoundaryRule[]): string[] {
    const violations: string[] = [];
    for (const project of this.byName.values()) {
      for (const rule of rules.filter((r) => project.tags.includes(r.sourceTag))) {
        for (const depName of project.dependsOn) {
          const dep = this.byName.get(depName);
          const allowed = dep?.tags.some((tag) => rule.allowedTargetTags.includes(tag)) ?? false;
          if (!allowed) violations.push(`${project.name} (${rule.sourceTag}) may not depend on ${depName}`);
        }
      }
    }
    return violations;
  }
}
```

And here it is in a CI script for the retail repository:

```typescript
const graph = new ProjectGraph([
  { name: "money", root: "libs/money", dependsOn: [], tags: ["type:util"] },
  { name: "orders-domain", root: "libs/orders-domain", dependsOn: ["money"], tags: ["type:domain"] },
  { name: "payments-client", root: "libs/payments-client", dependsOn: ["money"], tags: ["type:data-access"] },
  { name: "checkout-api", root: "apps/checkout-api", dependsOn: ["orders-domain", "payments-client"], tags: ["type:app"] },
  { name: "storefront", root: "apps/storefront", dependsOn: ["orders-domain"], tags: ["type:app"] },
  { name: "reporting-job", root: "apps/reporting-job", dependsOn: ["money"], tags: ["type:app"] },
]);

const violations = graph.boundaryViolations([
  { sourceTag: "type:app", allowedTargetTags: ["type:domain", "type:data-access", "type:util"] },
  { sourceTag: "type:domain", allowedTargetTags: ["type:domain", "type:util"] },
  { sourceTag: "type:util", allowedTargetTags: ["type:util"] },
]);
if (violations.length > 0) throw new Error(`Boundary violations:\n${violations.join("\n")}`);

const changed = ["libs/payments-client/src/refunds.ts", "libs/payments-client/src/refunds.test.ts"];
const { projects } = graph.affectedBy(changed);
console.log(projects); // ["payments-client", "checkout-api"]

for (const project of projects) {
  await runTask(project, "build");
  await runTask(project, "test");
}

declare function runTask(project: string, task: "build" | "test"): Promise<void>;
```

A refund change rebuilds two projects out of six. A change to `money` would rebuild all six, and a change to the root lockfile sets `runEverything`, because a shared dependency upgrade can affect anything. Real tools add remote caching on top, so even affected projects skip work whose inputs hash to a result someone already computed.

## When to use

- Several teams own code that changes together often: shared domain libraries, client SDKs and the services they call, design systems and the apps that use them.
- You want large-scale refactorings and dependency upgrades to happen in one reviewed change instead of a campaign across many repositories.
- You suffer from version skew between internal libraries, or diamond dependency conflicts between them.
- You are willing to invest in build tooling (affected detection, caching, boundary checks) and keep investing as the repository grows.
- Your organization favors shared standards for linting, testing, and CI over per-team variation.

## When to not use

- When projects share nothing and are owned by unrelated groups. One repository adds tooling cost with no atomic changes to gain.
- When access control requires that some teams or contractors must not read certain code. Most hosts grant read access per repository, and path-level restrictions are limited.
- When you publish open source components with their own community and release cadence; external contributors expect a focused repository.
- When you cannot fund build infrastructure. A monorepo that rebuilds everything on every commit is slower than separate repositories.
- When teams deliberately need different toolchains or language versions that cannot coexist under one build system.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Atomic commits across libraries and their callers | Requires a graph-aware build system to stay fast |
| One version of each internal library; no version skew | Every team is affected by repository-wide tooling and dependency upgrades |
| Easy discovery, code search, and impact analysis | Visibility invites unwanted coupling unless boundaries are enforced |
| Large refactorings are feasible and reviewable | Fine-grained read access control is hard |
| Shared CI, linting, and conventions out of the box | Git operations, clones, and IDE indexing slow down at very large scale |
| Removes internal publishing and range bumping | Independent release cadence needs extra tooling (per-project tags and changelogs) |

The central tension is between coupling and coordination. Separate repositories make coupling explicit and expensive, which protects boundaries and makes coordination slow. A monorepo makes coordination cheap, which also makes accidental coupling cheap. Monorepos work when the organization pairs the shared repository with strong guardrails: enforced dependency rules that respect the [Acyclic Dependencies Principle](../acyclic-dependencies-principle/), clear code ownership, and a build system that keeps feedback fast. Without those, you get a big repository that behaves like one tangled program.

## Implementation notes

- **Start with workspaces.** npm, Yarn, and pnpm workspaces link local packages together. TypeScript project references let the compiler build packages incrementally in dependency order.
- **Add a graph-aware tool when builds slow down.** Nx and Turborepo add affected detection and caching to JavaScript workspaces; Bazel, Buck2, and Pants provide hermetic, language-agnostic builds for very large repositories.
- **Treat root files carefully.** Lockfiles, shared compiler configuration, and CI definitions affect every project. Expect changes to them to trigger full builds, and review them accordingly.
- **Keep the graph acyclic.** Fail CI on cycles, as the example does. A cycle makes affected detection meaningless and build order undefined.
- **Release independently when needed.** Projects deployed separately can still be built once and promoted through environments; see [Build Once, Deploy Many](../build-once-deploy-many/). Packages published externally can still use [Semantic Versioning](../semantic-versioning/) through tools such as Changesets.
- **Make ownership explicit.** A CODEOWNERS file routes reviews and makes it obvious who to ask.
- **Watch repository size.** Sparse checkouts, partial clones, and file system monitors keep Git usable as history grows.
- **Use it with trunk-based development.** Long-lived feature branches are especially costly when everything shares one history; [Trunk-Based Development](../trunk-based-development/) and [Continuous Integration](../continuous-integration/) are natural companions.

## Known uses

- Google keeps the vast majority of its source code in a single repository, Piper, described by Potvin and Levenberg in 2016, with the Blaze build system (open sourced as Bazel).
- Meta builds a large monorepo with Buck2 and its Sapling source control system.
- Microsoft moved the Windows codebase to a single Git repository and built the Virtual File System for Git (later Scalar) to make it practical.
- Open source projects such as Babel, Jest, and the Angular framework keep many published packages in one repository.
- Nx, Turborepo, Lerna, Rush, Bazel, and Pants are tools built specifically to manage monorepos.

## Related patterns

- [Trunk-Based Development](../trunk-based-development/): the branching model that keeps one shared history healthy.
- [Continuous Integration](../continuous-integration/): verifies every change against everything it affects, which a monorepo makes possible to compute.
- [Semantic Versioning](../semantic-versioning/): the polyrepo alternative for communicating compatibility between separately released libraries.
- [Acyclic Dependencies Principle](../acyclic-dependencies-principle/): the rule the project graph must obey.
- [Build Once, Deploy Many](../build-once-deploy-many/): how independently deployable projects in one repository still get their own artifacts.
- [Deployment Pipeline](../deployment-pipeline/): runs per project, triggered by the affected set.
- [Conway's Law](../conways-law/): repository structure tends to mirror communication structure, in both directions.
- [Microservice Architecture](../microservice-architecture/): orthogonal to the monorepo decision; services can live in one repository or many.

## References and further reading

- Rachel Potvin and Josh Levenberg, "Why Google Stores Billions of Lines of Code in a Single Repository", *Communications of the ACM* 59(7), 2016. <https://doi.org/10.1145/2854146>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, especially chapter 16, "Version Control and Branch Management", and chapter 18, "Build Systems and Build Philosophy". <https://abseil.io/resources/swe-book>
- Ciera Jaspan et al., "Advantages and Disadvantages of a Monolithic Repository: A Case Study at Google", ICSE Software Engineering in Practice, 2018.
- Dan Luu, "Advantages of monorepos", 2015. <https://danluu.com/monorepo/>
- Paul Hammant, "Monorepos", Trunk Based Development. <https://trunkbaseddevelopment.com/monorepos/>
- Bazel documentation. <https://bazel.build/>
- Nx documentation. <https://nx.dev/>
- npm Docs, "workspaces". <https://docs.npmjs.com/cli/v10/using-npm/workspaces>
- TypeScript Handbook, "Project References". <https://www.typescriptlang.org/docs/handbook/project-references.html>
- Wikipedia, "Monorepo". <https://en.wikipedia.org/wiki/Monorepo>
