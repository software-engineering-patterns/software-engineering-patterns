---
title: Continuous Integration
slug: continuous-integration
category: devops
kind: pattern
summary: Every developer merges small changes into a shared mainline at least daily, and an automated build and test run verifies each merge within minutes.
aliases:
  - CI
tags:
  - devops
  - version-control
  - automated-testing
  - extreme-programming
related:
  - trunk-based-development
  - deployment-pipeline
  - continuous-delivery
  - long-lived-feature-branch
  - feature-toggle
  - test-pyramid
  - hermetic-test
  - branch-by-abstraction
---

# Continuous Integration

## Summary

Continuous Integration (CI) is the practice of merging every developer's work into one shared mainline frequently, at least once a day, and verifying each merge with an automated build and a fast, self-testing suite. When the build breaks, fixing it is the team's top priority. The payoff is that integration stops being a painful event and becomes a non-event that happens many times a day.

## Also known as

CI. Many people also use "CI" to mean the server or service that runs builds (a "CI tool"). That is a tool that supports the practice; running one while everyone works on week-long branches is not continuous integration.

## Intent

Keep everyone's work integrated with everyone else's so that conflicts, broken builds, and regressions are found within minutes of being introduced, while they are small, cheap, and still fresh in the author's mind.

## Problem

Picture a team of eight building an order management system. Each developer takes a feature, creates a branch, and works on it for two or three weeks. The pricing engineer renames `Order.total` to `Order.grandTotal`. The inventory engineer adds a new reservation step that reads `Order.total`. Both branches build and pass their tests in isolation.

At the end of the sprint, everyone merges. The merge conflicts take a day to untangle. Then the build fails in ways nobody predicted, because two changes that each made sense now contradict each other. Tests that passed on every branch fail on the combination. Nobody knows whose change caused which failure, so the whole team spends the "integration week" debugging together, and the release slips. Next sprint, people branch for even longer to avoid the pain, which makes the next merge worse.

This is the integration problem that [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) set out to solve. The cost of integrating grows much faster than the size of the change: two small diffs rarely collide, two large ones almost always do, and the time to find the cause grows with every line that changed since the last known good state.

## Context and forces

- **Merge pain grows with divergence.** The longer two lines of work stay apart, the more they drift and the harder they are to reconcile.
- **Feedback loses value with time.** A failure reported five minutes after a commit points at a handful of lines. The same failure reported two weeks later points at hundreds.
- **Developers want isolation.** Working alone on a branch feels safe and lets you commit half-finished work without bothering anyone.
- **A shared mainline needs discipline.** If anyone can push anything, a broken mainline blocks everyone.
- **Tests cost time.** A thorough suite gives confidence, but a 90-minute build makes frequent integration impractical.
- **Unfinished features still have to merge.** Daily integration means code for incomplete features lands in the mainline before it is ready for users.

## Solution

Integrate early and often, and let automation tell you immediately whether the integration worked. Fowler's article lists the core practices, which reduce to a short list:

- **Keep one mainline in [version control](https://en.wikipedia.org/wiki/Version_control)** with everything needed to build the product: source, tests, build scripts, schema migrations, and configuration.
- **Automate the build** so a single command compiles, lints, and tests the system from a clean checkout ([build automation](https://en.wikipedia.org/wiki/Build_automation)).
- **Make the build self-testing.** A green build should mean the software works, which requires a meaningful automated suite.
- **Everyone pushes to the mainline at least daily.** Work comes in small increments, each one leaving the mainline releasable.
- **Every push triggers a build** on a clean, production-like integration machine, not only on the author's laptop.
- **Fix broken builds immediately.** A red mainline is a stop-the-line event; revert first, debug second.
- **Keep the build fast.** Aim for a commit build of about ten minutes or less, and move slower tests into later stages.
- **Make status visible** so everyone knows whether the mainline is healthy and who is fixing it.

The participants are:

- **Developer workstation**: where you run the same build locally before pushing.
- **Mainline**: the single shared branch that represents the current truth.
- **Integration build**: the automated job that checks out the mainline after each push and runs the commit build.
- **Test suite**: mostly fast unit tests, shaped like a [Test Pyramid](../test-pyramid/), with [Hermetic Tests](../hermetic-test/) so results do not depend on the network or on shared state.
- **Team agreement**: the social contract that a broken build is everyone's problem and nobody piles on more commits while it is red.

Unfinished features merge behind a [Feature Toggle](../feature-toggle/) or are built incrementally with [Branch by Abstraction](../branch-by-abstraction/), so merging daily never forces you to ship half a feature to users.

## Structure

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant Main as Mainline
    participant CI as Integration build
    participant Team
    Dev->>Dev: pull latest mainline, run local build
    Dev->>Main: push small change
    Main->>CI: trigger build
    CI->>CI: compile, lint, unit tests (under 10 min)
    alt build green
        CI->>Team: mainline healthy
    else build red
        CI->>Team: alert: mainline broken
        Dev->>Main: revert or fix immediately
    end
```

The loop is short and repeated many times a day. You pull, build locally, and push a small change. The integration build verifies the combination on a clean machine. A green result means your work is integrated and everyone else will build on top of it. A red result stops the line: the author reverts or fixes within minutes, and nobody pushes unrelated work on top of a broken build. The [Deployment Pipeline](../deployment-pipeline/) extends this loop with slower stages that run after the commit build passes.

## Example

The integration build is usually configured in a CI service, but the logic that matters lives in your repository so that developers can run exactly the same thing locally. This TypeScript script is the commit build for an order management service. It runs each step in order, stops at the first failure, and enforces a time budget so that a slowly growing build gets noticed instead of quietly tolerated.

```typescript
// scripts/commit-build.ts
import { spawn } from "node:child_process";

interface BuildStep {
  name: string;
  command: string;
  args: string[];
}

interface StepResult {
  name: string;
  ok: boolean;
  durationMs: number;
}

const steps: BuildStep[] = [
  { name: "install", command: "npm", args: ["ci", "--no-audit"] },
  { name: "typecheck", command: "npx", args: ["tsc", "--noEmit"] },
  { name: "lint", command: "npx", args: ["eslint", "src", "--max-warnings=0"] },
  { name: "unit tests", command: "npx", args: ["vitest", "run", "--reporter=dot"] },
  { name: "migrations check", command: "node", args: ["scripts/check-migrations.js"] },
];

const BUDGET_MS = 10 * 60_000; // a commit build slower than this discourages frequent integration

function runStep(step: BuildStep): Promise<StepResult> {
  const started = performance.now();
  return new Promise((resolve) => {
    const child = spawn(step.command, step.args, { stdio: "inherit", env: { ...process.env, CI: "true" } });
    child.on("close", (code) =>
      resolve({ name: step.name, ok: code === 0, durationMs: performance.now() - started }),
    );
    child.on("error", () =>
      resolve({ name: step.name, ok: false, durationMs: performance.now() - started }),
    );
  });
}

async function main(): Promise<number> {
  const results: StepResult[] = [];
  for (const step of steps) {
    console.log(`\n=== ${step.name} ===`);
    const result = await runStep(step);
    results.push(result);
    if (!result.ok) break; // fail fast: the first red step is the useful one
  }

  const total = results.reduce((sum, r) => sum + r.durationMs, 0);
  console.table(results.map((r) => ({ step: r.name, ok: r.ok, seconds: (r.durationMs / 1000).toFixed(1) })));

  if (results.some((r) => !r.ok)) {
    console.error("Commit build FAILED. Fix or revert before pushing anything else.");
    return 1;
  }
  if (total > BUDGET_MS) {
    console.warn(`Commit build passed but took ${Math.round(total / 1000)} s, over the ${BUDGET_MS / 1000} s budget.`);
    return process.env.ENFORCE_BUILD_BUDGET === "true" ? 1 : 0;
  }
  console.log("Commit build green.");
  return 0;
}

process.exitCode = await main();
```

The second script captures the developer side of the habit: bring in the latest mainline, prove the combination builds, and only then push. Wire it to an npm script such as `npm run integrate`.

```typescript
// scripts/integrate.ts
import { execFileSync } from "node:child_process";

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

const status = git("status", "--porcelain");
if (status !== "") {
  console.error("Commit or stash your changes before integrating.");
  process.exit(1);
}

git("fetch", "origin", "main");
const behind = Number(git("rev-list", "--count", "HEAD..origin/main"));
if (behind > 0) {
  console.log(`Rebasing onto ${behind} new mainline commit(s)...`);
  git("rebase", "origin/main");
}

// Run the exact same build the integration server runs.
execFileSync("npx", ["tsx", "scripts/commit-build.ts"], { stdio: "inherit" });

git("push", "origin", "HEAD:main");
console.log("Integrated. Watch the mainline build until it goes green.");
```

Teams that review every change through pull requests get the same effect by keeping pull requests tiny, merging them within hours, and running this build on the merged result (some hosting services do this with a merge queue). The point is the frequency and the verification, not the exact Git commands.

## When to use

- More than one person changes the same codebase, and you want to stop paying for big, late merges.
- You want to release often, or at least be able to. CI is the foundation for [Continuous Delivery](../continuous-delivery/).
- You can build and test the system automatically from a clean checkout, or you are willing to invest in getting there.
- Regressions are currently found late, by manual testers or by users, and nobody can say which change caused them.
- You are adopting [Trunk-Based Development](../trunk-based-development/) and need the safety net that makes a shared trunk workable.

## When to not use

- You have no automated tests worth trusting. A build that only compiles gives false confidence; start by writing a small, fast, meaningful suite, then integrate continuously.
- Open source projects where contributions come from untrusted strangers. Short-lived pull requests with CI checks are the right model there, but daily integration by every contributor is not realistic.
- Throwaway prototypes or spikes by a single developer, where there is nobody else to integrate with and the code will not survive the week.
- As a label for "we run a build server." If branches live for weeks, adding a CI tool does not give you continuous integration; fix the [Long-Lived Feature Branch](../long-lived-feature-branch/) habit first.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Merge conflicts stay small and are resolved by the person who caused them | Requires investment in a fast, reliable automated build and test suite |
| Regressions are found within minutes and traced to a small change | Demands team discipline: stop the line on red, never push on top of a broken build |
| The mainline is almost always in a working state | Incomplete features land in the mainline and must be hidden with toggles or abstractions |
| Shared code evolves together, so refactoring across the codebase is safe | Flaky tests erode trust quickly and must be fixed or quarantined |
| Enables frequent, low-risk releases | Build infrastructure costs money and attention as the codebase grows |

The central tension is between isolation and integration. Isolation feels productive because nobody else's changes interrupt you, but it only postpones the cost of combining work, and the postponed cost grows. Continuous integration chooses to pay small integration costs many times a day in exchange for never paying a huge one. That choice only works if integrating is cheap, which is why build speed and test reliability are not side concerns: they decide whether the practice survives.

## Implementation notes

- **Treat build time as a budget.** Watch commit build duration on a dashboard. When it creeps past ten minutes, parallelize, cache dependencies, split slow tests into a later stage, or delete redundant tests.
- **Quarantine flaky tests fast.** A test that fails randomly teaches people to ignore red builds. Move it out of the gating suite, file a ticket, and fix it.
- **Revert before you debug.** Reverting a broken commit takes seconds and unblocks the team. Debugging can happen on the author's machine.
- **Build on the merged result.** Testing a branch in isolation is not integration. Build the commit as it will exist on the mainline, which is what merge queues and "pre-merge on main" builds do.
- **Version everything the build needs**, including database migrations (see [Versioned Database Migrations](../versioned-database-migrations/)) and infrastructure definitions.
- **Keep the build hermetic.** Pin dependency versions, avoid calls to shared test environments in the commit stage, and make the build reproducible on any clean machine.
- **Measure integration frequency.** Count how often each developer merges to the mainline. If the answer is "weekly," you have a CI server, not continuous integration.

## Known uses

- Extreme Programming made continuous integration one of its core practices in the late 1990s, and ThoughtWorks' CruiseControl was an early dedicated CI server.
- Google runs presubmit and post-submit testing against a single shared repository, as described in *Software Engineering at Google*.
- Hosted services such as GitHub Actions, GitLab CI/CD, CircleCI, and Azure Pipelines, and self-hosted servers such as Jenkins, run integration builds for millions of projects.
- GitHub and GitLab offer merge queues that test each change against the latest mainline before it lands, which keeps the mainline green under heavy merge traffic.

## Related patterns

- [Trunk-Based Development](../trunk-based-development/): the branching model that makes daily integration natural; CI is the verification loop that makes it safe.
- [Deployment Pipeline](../deployment-pipeline/): extends the commit build with later, slower stages toward production.
- [Continuous Delivery](../continuous-delivery/): builds on CI so that every green mainline build is a release candidate.
- [Long-Lived Feature Branch](../long-lived-feature-branch/): the anti-pattern CI replaces.
- [Feature Toggle](../feature-toggle/): lets unfinished work merge daily without reaching users.
- [Branch by Abstraction](../branch-by-abstraction/): lets large changes land in small, always-working steps.
- [Test Pyramid](../test-pyramid/): the test shape that keeps the commit build fast.
- [Hermetic Test](../hermetic-test/): keeps integration builds deterministic.

## References and further reading

- Martin Fowler, "Continuous Integration", martinfowler.com, 2006, substantially revised 2024. <https://martinfowler.com/articles/continuousIntegration.html>
- Martin Fowler and Matthew Foemmel, "Continuous Integration" (original 2000 version), martinfowler.com. <https://martinfowler.com/articles/originalContinuousIntegration.html>
- Kent Beck and Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2nd edition, Addison-Wesley, 2004.
- Paul M. Duvall, Steve Matyas, and Andrew Glover, *Continuous Integration: Improving Software Quality and Reducing Risk*, Addison-Wesley, 2007.
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, chapter 3, "Continuous Integration". <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, chapter 23, "Continuous Integration". <https://abseil.io/resources/swe-book/html/ch23.html>
- Nicole Forsgren, Jez Humble, and Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- DORA, "Capabilities: Continuous integration". <https://dora.dev/capabilities/continuous-integration/>
- Microsoft, "What is Continuous Integration?", Microsoft Learn. <https://learn.microsoft.com/en-us/devops/develop/what-is-continuous-integration>
- Wikipedia, "Continuous integration". <https://en.wikipedia.org/wiki/Continuous_integration>
