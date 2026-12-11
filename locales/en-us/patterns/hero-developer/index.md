---
title: Hero Developer
slug: hero-developer
category: anti-patterns
kind: anti-pattern
summary: A team depends on one person who knows everything and rescues every crisis, so knowledge, decisions, and delivery all bottleneck on them.
aliases:
  - Hero culture
  - Lone wolf
  - Single point of knowledge
tags:
  - team-dynamics
  - knowledge-sharing
  - bus-factor
  - operations
related:
  - collective-code-ownership
  - pair-programming
  - mob-programming
  - runbook
  - blameless-postmortem
  - adding-people-to-a-late-project
  - death-march
  - mushroom-management
---

# Hero Developer

## Summary

A hero developer is the one person a team cannot function without: the only one who understands the billing engine, who gets paged for every serious incident, and who quietly rewrites things at 2 a.m. so the release goes out. The team praises them and leans on them, and that dependence becomes a structural weakness. Work queues behind the hero, knowledge stays in one head, and the team's [bus factor](https://en.wikipedia.org/wiki/Bus_factor) drops to one. The fix is to spread knowledge and ownership deliberately, and to stop rewarding rescues over prevention.

## Also known as

Hero culture, lone wolf, single point of knowledge, or "the Brent problem", after Brent, the overloaded engineer in *[The Phoenix Project](https://en.wikipedia.org/wiki/The_Phoenix_Project)* by Gene Kim, Kevin Behr, and George Spafford, whose involvement every change and outage seems to require. The related measure is called the "bus factor" or "truck factor": the number of people who would have to disappear before a project stalls.

## Symptoms

- **One name on every critical path.** Tickets wait for "when Sam has time". Incident timelines show the same person joining every major outage.
- **Concentrated version-control history.** For important modules, one author wrote almost all of the code and reviews almost every change.
- **Tribal knowledge.** Deployment steps, production quirks, and the meaning of magic constants are not written down; you "just ask Sam".
- **Vacations are scheduled around releases.** Or the hero answers messages from vacation, because something always breaks.
- **Late-night rescues are celebrated.** Status reports and all-hands meetings thank the hero for saving the launch, and nobody asks why the launch needed saving.
- **Others stop learning.** Junior developers avoid the hero's areas, and the hero finds it faster to fix things than to explain them.

## Causes

- **Rewarding firefighting.** Organizations notice dramatic saves and rarely notice the quiet work that prevents fires. People respond to what gets recognized.
- **Speed over resilience.** Under deadline pressure, routing every hard problem to the fastest person is locally optimal and globally fragile.
- **Strong code ownership.** When each module "belongs" to one person, nobody else reviews it deeply or changes it confidently.
- **The hero's own incentives.** Being indispensable feels like job security and earns status. Some heroes hold on to knowledge without meaning to; a few do it on purpose.
- **Missing documentation and automation.** If deploying requires twelve manual steps that only one person knows, that person is the deployment system.
- **Understaffing and interruption.** A hero who is always interrupted never has time to teach, which keeps them interrupted.

## Consequences

- **A bottleneck on throughput.** Work that needs the hero waits in a queue. In *The Phoenix Project*, the work routed through Brent is a central reason the IT organization cannot deliver.
- **Fragility.** Illness, a resignation, or a vacation can halt delivery or prolong outages.
- **Burnout.** Constant interruptions, pages, and rescues exhaust the hero, and the departure that follows is the risk everyone feared.
- **Hidden design debt.** Systems built and maintained by one person reflect one person's mental model, often undocumented and inconsistent with the rest of the codebase.
- **Stunted team growth.** Others never gain the experience of handling hard problems, so the dependence deepens over time.
- **Skewed estimates.** Plans assume the hero's speed; when the work goes to someone else, it takes much longer.

## Example

Here is a deployment script from a payments team. It runs, but only because one engineer knows when and how to use its escape hatches.

```typescript
import { execSync } from "node:child_process";

// Ask Sam before running. Do NOT run on Fridays.
export function deploy(env: string, skipMigrations = false, force = false): void {
  if (env === "prod" && !force) {
    // Sam checks the ledger reconciliation dashboard by hand first.
    throw new Error("Check with Sam");
  }
  if (!skipMigrations) {
    execSync(`./migrate.sh ${env}`, { stdio: "inherit" });
  }
  // The 90-second sleep works around a cache warm-up race only Sam has debugged.
  execSync("sleep 90");
  execSync(`kubectl rollout restart deployment/payments -n ${env}`, { stdio: "inherit" });
  // If settlement-worker lags, Sam bumps BATCH_SIZE in the console and restarts it.
}
```

Every comment marks a piece of knowledge that lives in Sam's head: what "check the dashboard" means, when `skipMigrations` is safe, why the sleep exists, and what to do when the worker lags. When Sam was out sick during a settlement incident, the on-call engineer spent four hours reading chat history to reconstruct those steps.

## Refactored solution

You do not fix this by removing the hero. You fix it by turning the hero's knowledge into shared, checked, repeatable practice, and by changing what the organization rewards. In *The Phoenix Project*, the turnaround starts when Brent is shielded from interruptions and his knowledge is captured so others can do the work.

1. **Measure concentration.** Look at authorship and review data, on-call history, and who is tagged in incident channels.
2. **Encode knowledge in code.** Replace "ask Sam" checks with automated preconditions that explain themselves.
3. **Write a [Runbook](../runbook/)** for the remaining human steps, and have someone other than the hero follow it.
4. **Pair and mob on hero-owned areas.** [Pair Programming](../pair-programming/) and [Mob Programming](../mob-programming/) transfer tacit knowledge that documentation cannot.
5. **Rotate on-call and reviews.** The hero becomes a reviewer and coach, not the first responder.
6. **Adopt [Collective Code Ownership](../collective-code-ownership/).** Anyone on the team may change any module, with review.
7. **Reward prevention.** Recognize the person who automated the fragile step, not only the person who fixed it at midnight. A [Blameless Postmortem](../blameless-postmortem/) helps shift the story from "who saved us" to "why did we need saving".

The deployment script, after a few weeks of pairing with Sam:

```typescript
interface PreflightCheck { name: string; run(env: string): Promise<{ ok: boolean; detail: string }> }
interface Deployer { migrate(env: string): Promise<void>; waitForCacheWarm(env: string): Promise<void>; rollout(env: string): Promise<void> }

const runbook = "https://wiki.example.com/runbooks/payments-deploy";

export async function deploy(env: "staging" | "prod", checks: PreflightCheck[], deployer: Deployer): Promise<void> {
  for (const check of checks) {
    const result = await check.run(env);
    if (!result.ok) {
      throw new Error(`Preflight "${check.name}" failed: ${result.detail}. See ${runbook}#${check.name}`);
    }
  }
  await deployer.migrate(env);           // migrations are backward compatible, so always safe to run
  await deployer.waitForCacheWarm(env);  // polls the readiness endpoint instead of sleeping 90 seconds
  await deployer.rollout(env);
}

// What Sam used to check by eye, as code anyone can read and run.
export const ledgerReconciled = (fetchUnmatched: (env: string) => Promise<number>): PreflightCheck => ({
  name: "ledger-reconciled",
  async run(env) {
    const unmatched = await fetchUnmatched(env);
    return { ok: unmatched === 0, detail: `${unmatched} unmatched ledger entries` };
  },
});

export const noOpenSettlementBatch = (openBatches: (env: string) => Promise<string[]>): PreflightCheck => ({
  name: "no-open-settlement-batch",
  async run(env) {
    const open = await openBatches(env);
    return { ok: open.length === 0, detail: open.length ? `open batches: ${open.join(", ")}` : "none" };
  },
});

// Usage in the CI pipeline, run by whoever is on the release rotation.
await deploy("prod", [ledgerReconciled(async () => 0), noOpenSettlementBatch(async () => [])], {
  migrate: async (env) => console.log(`migrating ${env}`),
  waitForCacheWarm: async (env) => console.log(`cache warm in ${env}`),
  rollout: async (env) => console.log(`rolled out ${env}`),
});
```

The checks now say what Sam used to know, failures link to the runbook, and the cache race is handled by polling a readiness signal instead of a magic delay. The settlement-worker tuning became an autoscaling rule plus a runbook entry. Sam still knows the system best, but deployments no longer require Sam, and the next incident can be handled by whoever is on call.

## When to use

Relying on a single expert can be a reasonable, temporary choice when:

- **The team is very small**, such as an early startup with two engineers, where specialization is unavoidable. Even then, write down the critical procedures.
- **A genuine emergency needs the most qualified person now.** Let the expert lead the incident, with a second person shadowing and taking notes.
- **The work is short-lived and isolated**, such as a one-off migration or a prototype that will be thrown away, so the knowledge does not need to outlive the task.
- **You are deliberately bringing in a specialist** (a cryptography or database expert) for a bounded engagement, with knowledge transfer as part of the deliverable.

## When to not use

- **When the system is business-critical and long-lived.** A bus factor of one on payments, authentication, or data pipelines is an operational risk.
- **When the same person keeps getting paged.** That is a staffing and design problem, not a personal strength.
- **When work queues behind one person.** The team's throughput is capped by one calendar.
- **When the hero shows signs of burnout** or has mentioned leaving.
- **When onboarding is slow because "only Sam knows".** Every new hire pays the cost.

## Related patterns

- [Collective Code Ownership](../collective-code-ownership/): the practice that directly counters single-person ownership.
- [Pair Programming](../pair-programming/) and [Mob Programming](../mob-programming/): the most effective ways to transfer tacit knowledge.
- [Runbook](../runbook/): turns operational know-how into steps anyone can follow.
- [Blameless Postmortem](../blameless-postmortem/): shifts attention from heroic recovery to systemic causes.
- [Adding People to a Late Project](../adding-people-to-a-late-project/): newcomers on a late project lean hardest on the hero, deepening the bottleneck.
- [Death March](../death-march/): hero culture often appears inside death-march projects and keeps them going past the point of sense.
- [Mushroom Management](../mushroom-management/): keeping people uninformed by design; hero culture produces a similar information imbalance by accident.

## References and further reading

- Gene Kim, Kevin Behr, and George Spafford, *The Phoenix Project: A Novel About IT, DevOps, and Helping Your Business Win*, IT Revolution Press, 2013. The story of Brent, the indispensable engineer. <https://itrevolution.com/product/the-phoenix-project/>
- Gene Kim, Jez Humble, Patrick Debois, and John Willis, *The DevOps Handbook*, IT Revolution Press, 2016. On spreading knowledge, automating toil, and reducing dependence on individuals.
- Wikipedia, "Bus factor". <https://en.wikipedia.org/wiki/Bus_factor>
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999; 2nd edition with Cynthia Andres, 2004. Introduces collective code ownership and pair programming as team practices.
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly Media, 2016. Chapters on toil and on-call load. <https://sre.google/sre-book/eliminating-toil/>
- Matthew Skelton and Manuel Pais, *Team Topologies*, IT Revolution, 2019. On team cognitive load and designing teams so work does not funnel through individuals. <https://teamtopologies.com/book>
- Tom DeMarco and Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987. On sustainable pace and the cost of overtime cultures.
