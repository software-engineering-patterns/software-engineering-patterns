---
title: Trunk-Based Development
slug: trunk-based-development
category: devops
kind: pattern
summary: All developers integrate small changes into one shared branch, the trunk, at least daily, and avoid long-lived branches, so the codebase never diverges far from a releasable state.
aliases:
  - TBD
  - Mainline Development
tags:
  - devops
  - version-control
  - branching
  - collaboration
related:
  - continuous-integration
  - long-lived-feature-branch
  - feature-toggle
  - branch-by-abstraction
  - continuous-delivery
  - monorepo
  - deployment-pipeline
  - continuous-deployment
---

# Trunk-Based Development

## Summary

Trunk-Based Development is a source control branching model in which every developer commits to a single shared branch (the trunk, often called `main`) at least once a day, either directly or through very short-lived branches that live for hours, not weeks. Unfinished work is hidden in the code, not in branches. Releases come from the trunk, or from release branches cut from it that receive only cherry-picked fixes.

## Also known as

TBD, Mainline Development. Some teams call the trunk "main," "master," or "mainline"; the name does not matter, only that there is exactly one branch everybody integrates into.

## Intent

Eliminate the merge pain, hidden conflicts, and delayed feedback that come from parallel long-lived branches, by keeping everyone's work on one line of history that is continuously built, tested, and releasable.

## Problem

A payments team uses a popular branching workflow: each feature gets its own branch, a `develop` branch collects finished features, and `release` branches stabilize them before merging to `main`. A developer starts a branch to add a new payout schedule. Review comments, a holiday, and a scope change later, the branch is four weeks old and 180 commits behind `develop`.

Meanwhile, another developer has refactored the ledger module the payout code depends on. The merge produces 23 conflicts. Some are textual and easy. Others are semantic: the code merges cleanly, compiles, and silently uses an outdated rounding rule. Nobody spots that until a reconciliation report is off by a few cents per transaction a week after release.

The team reacts the way teams usually do: they schedule a "merge freeze" before releases, they avoid refactoring because it causes conflicts on everyone else's branches, and they add more process around merging. Each of those reactions makes branches live longer, which makes the next merge worse. Fowler's branching patterns article calls this integration fear, and the [Long-Lived Feature Branch](../long-lived-feature-branch/) entry describes it as an anti-pattern.

## Context and forces

- **Divergence compounds.** The cost of a [merge](https://en.wikipedia.org/wiki/Merge_(version_control)) grows with the number of changes on both sides and with the time apart.
- **Semantic conflicts are invisible to Git.** Two changes can merge without a textual conflict and still break each other's assumptions.
- **Refactoring needs a shared codebase.** Renaming or restructuring code is cheap on one branch and expensive across ten.
- **Developers want to commit unfinished work.** Small commits are good practice, but half-built features cannot be exposed to users.
- **Code review takes time.** Reviewers need to look at changes, and waiting for review is a common reason branches grow old.
- **Releases need stability.** Sometimes you must ship a fix without shipping everything else that is in progress.

## Solution

Make the trunk the single place where integration happens, and keep it releasable.

- **One shared branch.** Everyone integrates into the trunk. There is no long-lived `develop` or per-team integration branch.
- **Integrate at least daily.** Commit straight to the trunk (common in small teams, often with pair programming) or use short-lived feature branches that last a day or two at most, reviewed and merged quickly.
- **Small changes.** Break work into pieces that can each be merged safely, even if a feature takes weeks overall.
- **Hide unfinished work in code, not in branches.** Use a [Feature Toggle](../feature-toggle/) to keep incomplete features off for users, and [Branch by Abstraction](../branch-by-abstraction/) to replace a large component incrementally behind an interface.
- **Keep the trunk green.** Every commit runs the [Continuous Integration](../continuous-integration/) build, and a broken trunk is fixed or reverted immediately.
- **Release from the trunk.** Either deploy trunk builds directly, or cut a release branch at the last moment and apply only cherry-picked fixes to it. Fixes land on the trunk first, then get cherry-picked to the release branch, never the other way around.

The participants are:

- **Trunk**: the single shared line of development.
- **Short-lived feature branches**: optional, private to one developer or pair, merged within a day or two.
- **Release branches**: optional, cut from the trunk, receive fixes only, deleted after the release is retired.
- **CI build**: verifies every change on the trunk.
- **Toggles and abstractions**: the in-code mechanisms that replace branches for hiding unfinished work.

## Structure

```mermaid
gitGraph
    commit id: "orders: add field"
    branch fix-rounding
    commit id: "fix rounding"
    checkout main
    merge fix-rounding
    commit id: "payouts: schedule (toggle off)"
    commit id: "ledger: extract interface"
    branch release-2026.12
    commit id: "cherry-pick hotfix"
    checkout main
    commit id: "payouts: weekly option"
    commit id: "ledger: new impl behind interface"
```

The trunk (`main`) receives small commits from everyone. A short-lived branch like `fix-rounding` exists for a few hours, gets reviewed, and merges back. The payout feature arrives as several commits over several days, all on the trunk, with its toggle off until it is complete. A release branch is cut when needed and receives only a cherry-picked fix that was committed to the trunk first. At no point do two lines of development drift apart for long.

## Example

Trunk-Based Development is mostly a habit, but a few lines of code help keep it honest. The first piece is a check that runs in CI on every pull request and rejects branches that have lived too long or drifted too far from the trunk. It uses plain Git commands, so it works with any hosting service.

```typescript
// scripts/check-branch-freshness.ts
import { execFileSync } from "node:child_process";

const MAX_AGE_HOURS = 48;
const MAX_BEHIND = 50;
const MAX_CHANGED_LINES = 400;

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

interface BranchReport {
  ageHours: number;
  behind: number;
  changedLines: number;
}

function inspect(trunk: string): BranchReport {
  const mergeBase = git("merge-base", "HEAD", trunk);
  const firstCommitTime = git("log", "--format=%ct", "--reverse", `${mergeBase}..HEAD`).split("\n")[0];
  const ageHours = firstCommitTime ? (Date.now() / 1000 - Number(firstCommitTime)) / 3600 : 0;
  const behind = Number(git("rev-list", "--count", `HEAD..${trunk}`));
  const shortstat = git("diff", "--shortstat", `${mergeBase}...HEAD`);
  const changedLines = [...shortstat.matchAll(/(\d+) (?:insertion|deletion)/g)]
    .reduce((sum, m) => sum + Number(m[1]), 0);
  return { ageHours, behind, changedLines };
}

const trunk = process.env.TRUNK_REF ?? "origin/main";
git("fetch", "origin", "main");
const report = inspect(trunk);
const problems: string[] = [];

if (report.ageHours > MAX_AGE_HOURS) {
  problems.push(`branch is ${report.ageHours.toFixed(0)} h old (limit ${MAX_AGE_HOURS} h): merge what is done, toggle off the rest`);
}
if (report.behind > MAX_BEHIND) {
  problems.push(`branch is ${report.behind} commits behind the trunk: rebase and rerun the build`);
}
if (report.changedLines > MAX_CHANGED_LINES) {
  problems.push(`${report.changedLines} changed lines (limit ${MAX_CHANGED_LINES}): split into smaller changes`);
}

console.log(report);
if (problems.length > 0) {
  console.error(problems.map((p) => `- ${p}`).join("\n"));
  process.exitCode = 1;
}
```

The second piece shows how work that takes weeks still lands on the trunk daily. The payout scheduling feature is built incrementally. The new code path ships in every deployment, but it only runs for merchants when its toggle is on, and the old path remains the default until the feature is complete.

```typescript
// src/payouts/payout-planner.ts
export interface Merchant {
  id: string;
  country: string;
  balanceCents: number;
}

export interface PayoutPlan {
  merchantId: string;
  dates: string[]; // ISO dates
}

export interface Toggles {
  isEnabled(name: "payouts.flexible-schedule", context: { merchantId: string }): boolean;
}

// Old behavior: daily payouts. Kept intact until the new schedule is finished.
function dailyPlan(merchant: Merchant, from: Date, days: number): PayoutPlan {
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(from.getTime() + i * 86_400_000).toISOString().slice(0, 10),
  );
  return { merchantId: merchant.id, dates };
}

// New behavior, landing on the trunk in small commits. Weekly works today; monthly comes next week.
function flexiblePlan(merchant: Merchant, from: Date, days: number, cadence: "daily" | "weekly"): PayoutPlan {
  if (cadence === "daily") return dailyPlan(merchant, from, days);
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(from.getTime() + i * 86_400_000);
    if (day.getUTCDay() === 1) dates.push(day.toISOString().slice(0, 10)); // Mondays
  }
  return { merchantId: merchant.id, dates };
}

export function planPayouts(
  merchant: Merchant,
  preferredCadence: "daily" | "weekly",
  toggles: Toggles,
  from = new Date(),
  days = 28,
): PayoutPlan {
  return toggles.isEnabled("payouts.flexible-schedule", { merchantId: merchant.id })
    ? flexiblePlan(merchant, from, days, preferredCadence)
    : dailyPlan(merchant, from, days);
}
```

Both paths are compiled, type-checked, and tested on every commit. When the ledger team refactors `Merchant`, they update both paths in the same commit, and nobody discovers a conflict a month later.

## When to use

- A team (or several teams) works on the same codebase and wants to stop paying for painful, late merges.
- You practice or want to adopt [Continuous Integration](../continuous-integration/) and [Continuous Delivery](../continuous-delivery/). Daily integration into one branch is what makes them possible.
- Large refactorings are blocked today because they would conflict with everyone's open branches.
- You have, or can build, a reliable automated test suite that runs on every commit.
- Services that are deployed from one version at a time, where there is no reason to maintain parallel lines of development.

## When to not use

- Open source projects that accept contributions from people you do not know and cannot coordinate with daily. Forks and pull requests, reviewed on the maintainers' schedule, fit better, although keeping pull requests small still helps.
- When you must maintain several released versions in parallel for a long time (for example, an on-premises product with customers on versions 4, 5, and 6). You still want a trunk for new work, but long-lived maintenance branches are a real requirement.
- Teams without automated tests. Committing to a shared branch without verification spreads breakage instantly; build the test safety net first.
- Highly regulated contexts where policy requires every change to pass a slow, formal review before it reaches the shared branch. Short-lived branches with that review can still work, but only if the review is fast enough to keep them short.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Merge conflicts stay small and are resolved by the person who caused them | Requires a fast, reliable CI build; a broken trunk blocks everyone |
| Semantic conflicts surface within a day, not at release time | Unfinished work must be hidden with toggles or abstractions, which adds code and discipline |
| Refactoring across the codebase stays cheap | Needs fast code review, or pairing, to keep branches short |
| Enables continuous delivery and frequent releases | Developers used to isolated branches may find it uncomfortable at first |
| One clear source of truth for what the code is now | Toggles left in place too long become their own technical debt |

The central tension is between individual isolation and team integration. Branches feel safe to the person working on them, but the safety is borrowed: someone pays it back with interest at merge time. Trunk-Based Development refuses to borrow. It asks every developer to integrate small changes constantly and to manage unfinished work in the code, which costs a little every day and avoids the large, unpredictable costs of late merges. It is also, according to the DORA research, one of the capabilities that predicts higher software delivery performance.

## Implementation notes

- **Distinguish this from Continuous Integration.** Trunk-Based Development is the branching model; CI is the practice of building and testing every integration. You need both: a trunk without CI is chaos, and CI on long-lived branches is not continuous.
- **Make review fast.** Small pull requests get reviewed in minutes. Agree on a review turnaround target, or pair and mob program so review happens as code is written.
- **Use merge queues on busy repositories.** When many changes merge per hour, a merge queue tests each change against the latest trunk and keeps the trunk green.
- **Clean up toggles.** Every release toggle needs an owner and a removal date, or the codebase fills with dead branches of a different kind.
- **Cut release branches late, if at all.** If you need them, cut them close to release and fix bugs on the trunk first. Never merge a release branch back.
- **Combine with [Monorepo](../monorepo/)** when several services or libraries change together; one trunk for everything makes cross-cutting changes atomic.
- **Track branch age and size.** The freshness check above is one way. Making the numbers visible changes habits more than rules do.

## Known uses

- Google develops almost all of its code on a single trunk in one large repository, as described by Potvin and Levenberg (2016) and in *Software Engineering at Google*.
- Facebook (now Meta) has described its web development on a single trunk with frequent pushes in "Rapid release at massive scale" (2017).
- Paul Hammant's trunkbaseddevelopment.com collects descriptions of the model and its history, including its use at large companies.
- The DORA research program lists trunk-based development as a capability that drives software delivery performance.

## Related patterns

- [Continuous Integration](../continuous-integration/): the verification practice that makes a shared trunk safe.
- [Long-Lived Feature Branch](../long-lived-feature-branch/): the anti-pattern Trunk-Based Development replaces.
- [Feature Toggle](../feature-toggle/): hides incomplete features on the trunk.
- [Branch by Abstraction](../branch-by-abstraction/): lets large replacements happen on the trunk in small steps.
- [Continuous Delivery](../continuous-delivery/): relies on a trunk that is always releasable.
- [Continuous Deployment](../continuous-deployment/): deploys every green trunk commit automatically.
- [Deployment Pipeline](../deployment-pipeline/): takes each trunk commit toward production.
- [Monorepo](../monorepo/): one repository, often paired with one trunk.

## References and further reading

- Paul Hammant and contributors, "Trunk Based Development". <https://trunkbaseddevelopment.com/>
- Paul Hammant and contributors, "Short-Lived Feature Branches", trunkbaseddevelopment.com. <https://trunkbaseddevelopment.com/short-lived-feature-branches/>
- Martin Fowler, "Patterns for Managing Source Code Branches", martinfowler.com, 2020. <https://martinfowler.com/articles/branching-patterns.html>
- Martin Fowler, "FeatureBranch", martinfowler.com. <https://martinfowler.com/bliki/FeatureBranch.html>
- DORA, "Capabilities: Trunk-based development". <https://dora.dev/capabilities/trunk-based-development/>
- Nicole Forsgren, Jez Humble, and Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- Rachel Potvin and Josh Levenberg, "Why Google Stores Billions of Lines of Code in a Single Repository", *Communications of the ACM*, volume 59, number 7, 2016.
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, chapter 14, "Advanced Version Control". <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Wikipedia, "Branching (version control)", which covers trunk-based development. <https://en.wikipedia.org/wiki/Branching_(version_control)>
