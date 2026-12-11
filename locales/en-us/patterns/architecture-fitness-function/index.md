---
title: Architecture Fitness Function
slug: architecture-fitness-function
category: organizational
kind: pattern
summary: An automated, objective check that tells you whether the system still has an architectural characteristic you care about.
aliases:
  - Fitness Function
  - Architectural Fitness Function
  - Architecture Test
tags:
  - architecture
  - evolutionary-architecture
  - automation
  - continuous-delivery
related:
  - architecture-decision-record
  - deployment-pipeline
  - continuous-integration
  - chaos-engineering
  - consumer-driven-contracts
  - test-pyramid
  - modular-monolith
  - big-ball-of-mud
---

# Architecture Fitness Function

## Summary

An architecture fitness function is an automated check that measures how well a system meets an architectural goal: a dependency rule, a latency budget, a coupling limit, a security property. It runs repeatedly, usually in the build pipeline, and fails loudly when the system drifts. The idea comes from Neal Ford, Rebecca Parsons, and Patrick Kua's *Building Evolutionary Architectures*, which borrows the term [fitness function](https://en.wikipedia.org/wiki/Fitness_function) from evolutionary computing.

## Also known as

Fitness Function, Architectural Fitness Function, Architecture Test. "Fitness function-driven development" describes writing them first, in the spirit of test-driven development.

## Intent

Turn architectural intentions that normally live in diagrams and people's heads into executable, objective checks, so that the architecture can evolve quickly without silently eroding the characteristics that matter.

## Problem

A team builds a [Modular Monolith](../modular-monolith/) for an insurance company. Their architecture is clear on day one: the `policies`, `claims`, and `billing` modules talk only through each module's public API, domain code never imports infrastructure, and the quote endpoint answers within 300 milliseconds at the 95th percentile. It is all written down in a set of decision records.

Eighteen months and forty developers later, none of it is true. A developer under deadline pressure imported a `claims` repository directly from `billing` "just this once." Another put a database query inside a domain entity. A library upgrade added 150 milliseconds to quote calculations, and nobody noticed because the functional tests still passed. Each violation was small and looked reasonable in its pull request. Code review missed them because reviewers check what changed, not what the change does to the whole.

The architecture eroded the way architectures usually do: one plausible shortcut at a time, with nothing to say "this crosses a line we agreed on." By the time anyone looks, the system is well on its way to a [Big Ball of Mud](../big-ball-of-mud/), and restoring the boundaries is a project in itself.

## Context and forces

- **Architecture decays without feedback.** Unit and functional tests verify behavior; they say nothing about structure, performance, or other [non-functional requirements](https://en.wikipedia.org/wiki/Non-functional_requirement).
- **Humans are bad at global checks.** Reviewers see diffs, not dependency graphs or performance trends.
- **Change is constant.** You want teams to change the system freely, which means the guardrails must be automatic.
- **Not everything is measurable.** Some qualities, such as "easy to understand", resist objective checks.
- **Checks have costs.** Slow or flaky checks get disabled; overly strict checks block legitimate change.
- **Characteristics compete.** Optimizing for one (say, performance) can degrade another (say, modularity), so you need to see several at once.

## Solution

Identify the architectural characteristics that matter most for this system, and for each one write an automated function that measures it and returns a pass, a fail, or a score. Run these functions continuously: on every commit when they are fast, nightly or per release when they are slow, and in production when they need real traffic.

Ford, Parsons, and Kua classify fitness functions along several dimensions. The most useful are:

- **Atomic or holistic.** An atomic function checks one characteristic in isolation (no cycles between packages). A holistic one checks several interacting characteristics together (latency under load while a security scan runs).
- **Triggered or continual.** Triggered functions run on an event, such as a commit or a deployment. Continual functions monitor constantly, as production alerts do.
- **Static or dynamic.** A static function has a fixed threshold (bundle under 250 KB). A dynamic one shifts with context (latency limits that depend on load).
- **Automated or manual.** Automation is the goal, but a manual check with a clear owner and checklist still counts.

The participants are:

- **Architectural characteristic**: the quality you want to protect, such as modularity, performance, or security.
- **Fitness function**: the code that measures it and states the threshold.
- **Execution context**: the pipeline stage, scheduled job, or production monitor that runs it.
- **Decision record**: the reasoning for the threshold, so people know why the function exists and when it is safe to change.

The key move is the last one: a fitness function is the executable form of an architectural decision. An [Architecture Decision Record](../architecture-decision-record/) explains why billing must not reach into claims; a fitness function makes sure it does not.

## Structure

```mermaid
flowchart LR
    ADR[Decision records] -->|define goals and thresholds| FF[Fitness functions]
    Code[Commit] --> P[Deployment pipeline]
    P --> U[Unit and functional tests]
    P --> FFS[Atomic fitness functions: dependencies, size, cycles]
    P --> FFL[Holistic fitness functions: load and security tests]
    FF --> FFS
    FF --> FFL
    Prod[Production] --> FFC[Continual fitness functions: SLO monitors]
    FFS & FFL & FFC -->|fail or trend| Team[Team decides: fix or revise decision]
```

Decisions supply the goals. Fast atomic functions run beside unit tests on every commit; slower holistic ones run later in the [Deployment Pipeline](../deployment-pipeline/); continual ones watch production. Every failure goes to the team, who either fix the code or deliberately revise the decision and its threshold.

## Example

These fitness functions for the insurance monolith run with Node's built-in test runner. The first enforces module boundaries and the domain-infrastructure rule by scanning imports. The second keeps a performance budget using the results file a load test writes. Both are fast enough to run on every commit.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const SRC = "src";
const MODULES = ["policies", "claims", "billing"] as const;
type ModuleName = (typeof MODULES)[number];

interface ImportEdge {
  file: string;
  target: string;
}

async function* sourceFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(full);
    else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith(".test.ts")) yield full;
  }
}

async function importsIn(dir: string): Promise<ImportEdge[]> {
  const edges: ImportEdge[] = [];
  const importPattern = /^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm;
  for await (const file of sourceFiles(dir)) {
    const text = await readFile(file, "utf8");
    for (const match of text.matchAll(importPattern)) {
      const spec = match[1]!;
      const target = spec.startsWith(".") ? path.normalize(path.join(path.dirname(file), spec)) : spec;
      edges.push({ file, target });
    }
  }
  return edges;
}

function moduleOf(p: string): ModuleName | undefined {
  const [root, name] = path.normalize(p).split(path.sep);
  return root === SRC ? MODULES.find((m) => m === name) : undefined;
}

test("modules depend on each other only through their public api", async () => {
  const violations = (await importsIn(SRC)).filter(({ file, target }) => {
    const from = moduleOf(file);
    const to = moduleOf(target);
    if (!from || !to || from === to) return false;
    return path.normalize(target) !== path.join(SRC, to, "api");
  });
  assert.deepEqual(
    violations.map((v) => `${v.file} -> ${v.target}`),
    [],
    "Cross-module imports must go through src/<module>/api (see ADR 4)",
  );
});

test("domain code never imports infrastructure", async () => {
  const violations: string[] = [];
  for (const m of MODULES) {
    for (const { file, target } of await importsIn(path.join(SRC, m, "domain"))) {
      if (target.includes(`${path.sep}infrastructure`) || ["pg", "node:http"].includes(target)) {
        violations.push(`${file} -> ${target}`);
      }
    }
  }
  assert.deepEqual(violations, [], "Domain must stay free of infrastructure (see ADR 2)");
});

interface LoadTestSummary {
  endpoint: string;
  requests: number;
  p95Ms: number;
  errorRate: number;
}

test("quote endpoint stays within its latency budget", async () => {
  const summary = JSON.parse(await readFile("reports/load-test-quote.json", "utf8")) as LoadTestSummary;
  assert.ok(summary.requests >= 5_000, "Too few requests for a meaningful percentile");
  assert.ok(summary.p95Ms <= 300, `p95 was ${summary.p95Ms} ms; budget is 300 ms (see ADR 9)`);
  assert.ok(summary.errorRate < 0.001, `error rate ${summary.errorRate} exceeds 0.1%`);
});
```

Notice that every failure message cites the decision record behind the rule. When a function fails, the developer learns what was violated and where to read why, which is exactly the information needed to decide between fixing the code and proposing a change to the decision. In a real project you would likely replace the hand-rolled import scanner with a dedicated tool such as dependency-cruiser for TypeScript or ArchUnit for Java, which understand path aliases, re-exports, and type-only imports.

## When to use

- The system is expected to evolve for years, with many contributors, and you want its key qualities to survive that evolution.
- You have architectural rules (layering, module boundaries, no cycles) that keep being broken in small ways.
- Specific quality attributes have explicit targets: latency budgets, bundle sizes, availability [service-level objectives](https://en.wikipedia.org/wiki/Service-level_objective), dependency freshness, license compliance.
- You are migrating architectures, for example with a strangler approach, and want to track progress toward the target objectively.
- You already have a [Deployment Pipeline](../deployment-pipeline/) where new automated checks can run.

## When to not use

- The characteristic cannot be measured meaningfully, and any proxy you can automate would mislead (for example, counting lines of code as a measure of maintainability).
- The system is a short-lived prototype or [Spike](../spike/) whose architecture is expected to be thrown away.
- The team has not agreed on the architectural goal. Encoding a contested rule as a failing build turns a design discussion into a fight over the pipeline. Decide first, through an ADR or RFC, then automate.
- The check would be so slow or flaky that it blocks delivery without adding confidence. Move it to a scheduled run or redesign it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Architectural erosion is caught at the commit that causes it | Writing good fitness functions takes effort and expertise |
| Rules are objective and visible, not tribal knowledge | Badly chosen metrics invite gaming or encode the wrong goal |
| Teams can change code freely inside the guardrails | Strict thresholds can block legitimate, deliberate change |
| Trends show how characteristics evolve over time | Slow holistic checks lengthen the feedback loop |
| Makes trade-offs between characteristics explicit | Maintenance burden: checks must evolve with the architecture |

The central tension is between protection and agility. Fitness functions exist so you can evolve the system quickly, yet each one is a constraint on evolution. The way through is to treat thresholds as decisions, not laws: every fitness function should trace to a recorded reason, and changing a threshold should be easy, visible, and deliberate, through the same review that changes any other decision.

## Implementation notes

- **Start with the characteristics that hurt.** Pick two or three that have actually eroded or that the business depends on. A dozen fitness functions on day one is a recipe for noise.
- **Use existing tools.** Dependency rules: dependency-cruiser, ArchUnit, or the module boundaries your build tool supports. Performance: load-testing tools that export summaries. Security: dependency and container scanners. [Consumer-Driven Contracts](../consumer-driven-contracts/) are fitness functions for service compatibility.
- **Place each check by speed.** Fast structural checks run on every commit beside the [Test Pyramid](../test-pyramid/)'s unit tests. Load and security tests run in later pipeline stages. Production monitors and [Chaos Engineering](../chaos-engineering/) experiments act as continual, holistic fitness functions.
- **Ratchet instead of big-bang.** For a legacy codebase, record today's violations as a baseline and fail only on new ones. Shrink the baseline over time.
- **Explain failures.** A failure message should name the rule, the offending code, and where the reasoning lives.
- **Review fitness functions like production code.** They are part of the architecture. Changes to thresholds deserve the same scrutiny as changes to the code they guard.

## Known uses

- Ford, Parsons, Kua, and later Pramod Sadalage document many fitness functions from Thoughtworks client work in *Building Evolutionary Architectures*.
- ArchUnit is widely used in Java codebases to write architecture rules as unit tests.
- dependency-cruiser validates and visualizes dependency rules for JavaScript and TypeScript projects.
- Thoughtworks has published guidance on fitness function-driven development, applying the idea test-first.
- Netflix's Chaos Monkey and its successors, which continuously test resilience in production, are often cited as holistic, continual fitness functions.

## Related patterns

- [Architecture Decision Record](../architecture-decision-record/): records why a rule exists; the fitness function enforces it.
- [Deployment Pipeline](../deployment-pipeline/): where most triggered fitness functions run.
- [Continuous Integration](../continuous-integration/): gives fast fitness functions their commit-by-commit cadence.
- [Chaos Engineering](../chaos-engineering/): a holistic, continual fitness function for resilience.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): fitness functions for compatibility between services.
- [Test Pyramid](../test-pyramid/): helps decide where in the test suite each fitness function belongs.
- [Modular Monolith](../modular-monolith/): depends on enforced module boundaries, a classic fitness function target.
- [Big Ball of Mud](../big-ball-of-mud/): the end state fitness functions are meant to prevent.

## References and further reading

- Neal Ford, Rebecca Parsons, and Patrick Kua, *Building Evolutionary Architectures: Support Constant Change*, O'Reilly, 2017. Introduced the term for software architecture.
- Neal Ford, Rebecca Parsons, Patrick Kua, and Pramod Sadalage, *Building Evolutionary Architectures: Automated Software Governance*, 2nd edition, O'Reilly, 2022. Companion site: <https://evolutionaryarchitecture.com/>
- Mark Richards and Neal Ford, *Fundamentals of Software Architecture*, O'Reilly, 2020. Covers architecture characteristics and their governance.
- Paula Paul and Rosemary Wang, "Fitness function-driven development", Thoughtworks, 2019. <https://www.thoughtworks.com/insights/articles/fitness-function-driven-development>
- ArchUnit documentation. <https://www.archunit.org/>
- dependency-cruiser. <https://github.com/sverweij/dependency-cruiser>
- Martin Fowler, "Is High Quality Software Worth the Cost?", martinfowler.com, 2019. On why internal quality erodes and why it matters. <https://martinfowler.com/articles/is-quality-worth-cost.html>
- Wikipedia, "Fitness function". <https://en.wikipedia.org/wiki/Fitness_function>
