---
title: Error Budget
slug: error-budget
category: devops
kind: pattern
summary: Treat the unreliability your service level objective allows as a budget that teams may spend on change and risk, and agree in advance what happens when it runs out.
aliases:
  - Error Budget Policy
tags:
  - site-reliability-engineering
  - reliability
  - release-management
  - alerting
related:
  - service-level-objective
  - golden-signals
  - canary-release
  - deployment-pipeline
  - feature-toggle
  - blameless-postmortem
  - incident-command
  - continuous-deployment
---

# Error Budget

## Summary

An error budget is the amount of unreliability a [Service Level Objective](../service-level-objective/) permits: with a 99.9% availability objective, 0.1% of requests in the window may fail. Instead of treating every failure as a defeat, the team treats that 0.1% as a budget to spend on releases, experiments, and planned maintenance. A written error budget policy says what changes when the budget is nearly or fully spent, typically slowing or freezing risky releases until reliability recovers.

## Also known as

Error Budget Policy, when referring to the agreement about what to do as the budget is consumed.

## Intent

Turn the conflict between shipping features and keeping a service reliable into a shared, quantitative rule, so that teams move fast while the service is healthy and shift to reliability work, automatically and without negotiation, when users are being hurt.

## Problem

A subscription video service has a product team that wants to ship every day and a platform team that carries the pager. After a rough month with three outages, the platform team asks for a release freeze. Product pushes back: the outages were caused by infrastructure, not by features, and the quarter's goals depend on shipping. A vice president makes a call, and both teams feel the decision was arbitrary. Next month the argument repeats with the roles reversed: the service has been perfectly stable for weeks, yet a nervous release manager still insists on a two-day soak for every change.

The disagreement is not really about facts. Both teams want users to be happy. What they lack is a shared answer to "how much unreliability is acceptable, and how much have we used?" Without it, every release decision is a negotiation driven by whoever feels most strongly that week, and reliability is either over-protected (slowing everyone) or under-protected (until the next big outage).

## Context and forces

- **Change is the main source of outages.** A large share of production incidents follow a deployment or configuration change, so release pace and reliability are linked.
- **Some unreliability is acceptable.** Users rarely notice the difference between 99.99% and 99.999%, and the cost of the extra nine is large. The SRE book's chapter "Embracing Risk" introduces the error budget for exactly this reason.
- **Incentives diverge.** Developers are rewarded for features, operators for stability. A shared metric realigns them.
- **Decisions must be made before the crisis.** Policies agreed in the middle of an outage are shaped by fear and seniority.
- **Not all failures are self-inflicted.** Dependency outages, cloud provider incidents, and traffic spikes also spend the budget.
- **Alerting needs a sense of urgency.** A one-minute blip and a slow, steady leak both matter, but on different timescales.

## Solution

Compute the error budget from the SLO, track how much of it has been consumed over the SLO window, and attach a written policy to the thresholds.

The arithmetic is simple. If the objective is `SLO` (for example 0.999), the budget is `1 - SLO` of valid events in the window. With 50 million checkout requests in 30 days, a 99.9% objective allows 50,000 failed requests. For a time-based availability SLO, 99.9% over 30 days allows about 43 minutes of total unavailability.

The participants are:

- **SLO**: the objective and window the budget derives from.
- **Budget tracker**: computes consumed and remaining budget continuously from the SLI.
- **Burn-rate alerts**: the burn rate is how fast the budget is being spent relative to the rate that would exactly exhaust it at the end of the window. A burn rate of 1 uses the whole budget in exactly one window; a burn rate of 14.4 exhausts a 30-day budget in about two days. The *Site Reliability Workbook* recommends paging on high burn rates measured over both a long and a short window, and opening tickets for slow burns.
- **Error budget policy**: a document signed by the product owner, the development team, and the SRE or operations team. It states what happens at given thresholds: for example, when the budget is exhausted, only critical fixes and security patches ship until it recovers, and a postmortem is required for any single incident that consumed more than a fifth of it.
- **Release gate**: automation in the [Deployment Pipeline](../deployment-pipeline/) that reads the remaining budget and enforces the policy.
- **Escalation path**: who decides when the teams disagree about applying the policy.

The budget is not a target to spend. A team that consistently finishes the window with most of its budget unused can afford to release faster, run riskier experiments, or reconsider whether its SLO is too loose.

## Structure

```mermaid
flowchart TB
    SLI["SLI: good / valid events"] --> Tracker[Budget tracker]
    SLO["SLO 99.9% over 30 days"] --> Tracker
    Tracker --> Burn{Burn rate}
    Burn -->|">= 14.4 over 1 h and 5 min"| Page[Page on-call]
    Burn -->|">= 6 over 6 h and 30 min"| Page
    Burn -->|">= 1 over 3 days and 6 h"| Ticket[Open a ticket]
    Tracker --> Remaining{Budget remaining}
    Remaining -->|"> 0"| Ship[Normal releases]
    Remaining -->|"<= 0"| Freeze[Policy: critical fixes only]
    Freeze --> Work[Reliability work prioritized]
```

The tracker combines the SLI with the SLO to compute two things. The burn rate, over paired long and short windows, drives alerting: fast burns page someone, slow burns open a ticket. The remaining budget drives the policy: while budget remains, releases flow normally; when it is spent, the release gate allows only exempted changes and the team's priorities shift to reliability until the rolling window recovers.

## Example

The TypeScript below implements the two halves of the pattern for a checkout service: multiwindow, multi-burn-rate alerting with the thresholds from the *Site Reliability Workbook*, and a release gate that applies the team's error budget policy.

```typescript
interface WindowCounts { valid: number; bad: number }

interface CountsSource {
  // Counts of valid and bad events for the last N minutes.
  counts(service: string, minutes: number): Promise<WindowCounts>;
}

interface BurnRule {
  severity: "page" | "ticket";
  longMinutes: number;
  shortMinutes: number;
  burnRate: number;
}

// Thresholds for a 30-day window: 2% of budget in 1 hour, 5% in 6 hours, 10% in 3 days.
const burnRules: readonly BurnRule[] = [
  { severity: "page", longMinutes: 60, shortMinutes: 5, burnRate: 14.4 },
  { severity: "page", longMinutes: 360, shortMinutes: 30, burnRate: 6 },
  { severity: "ticket", longMinutes: 4_320, shortMinutes: 360, burnRate: 1 },
];

export class ErrorBudget {
  private readonly allowedErrorRate: number;

  constructor(
    private readonly service: string,
    objective: number,
    private readonly windowMinutes: number,
    private readonly source: CountsSource,
  ) {
    if (objective <= 0 || objective >= 1) throw new Error("objective must be between 0 and 1");
    this.allowedErrorRate = 1 - objective;
  }

  async burnRate(minutes: number): Promise<number> {
    const { valid, bad } = await this.source.counts(this.service, minutes);
    if (valid === 0) return 0;
    return bad / valid / this.allowedErrorRate;
  }

  // Fraction of the window's budget still unused; negative when overspent.
  async remaining(): Promise<number> {
    const { valid, bad } = await this.source.counts(this.service, this.windowMinutes);
    const allowed = valid * this.allowedErrorRate;
    return allowed === 0 ? 1 : 1 - bad / allowed;
  }

  // Both windows must exceed the threshold: the long one proves the burn is
  // significant, the short one proves it is still happening.
  async firingAlerts(): Promise<BurnRule[]> {
    const firing: BurnRule[] = [];
    for (const rule of burnRules) {
      const [long, short] = await Promise.all([this.burnRate(rule.longMinutes), this.burnRate(rule.shortMinutes)]);
      if (long >= rule.burnRate && short >= rule.burnRate) firing.push(rule);
    }
    return firing;
  }
}
```

The release gate runs as a step in the pipeline before production deployment. It encodes the policy the teams signed, including the exemptions, so the decision is the same at 3 p.m. on a Tuesday and at 6 p.m. on the Friday before a launch.

```typescript
type ChangeKind = "feature" | "refactor" | "bug-fix" | "security" | "reliability";

interface ReleaseRequest { service: string; version: string; kind: ChangeKind; linkedIncident?: string }
interface GateDecision { allowed: boolean; reason: string }

const exemptWhenExhausted: ReadonlySet<ChangeKind> = new Set(["security", "reliability"]);

async function releaseGate(budget: ErrorBudget, request: ReleaseRequest): Promise<GateDecision> {
  const [remaining, alerts] = await Promise.all([budget.remaining(), budget.firingAlerts()]);
  const paging = alerts.some((a) => a.severity === "page");

  if (paging && !exemptWhenExhausted.has(request.kind)) {
    return { allowed: false, reason: "Budget is burning fast right now; only security and reliability fixes may ship." };
  }
  if (remaining <= 0 && !exemptWhenExhausted.has(request.kind)) {
    const fixesIncident = request.kind === "bug-fix" && request.linkedIncident !== undefined;
    if (!fixesIncident) {
      return { allowed: false, reason: `Error budget exhausted (${Math.round(remaining * 100)}%); see the error budget policy.` };
    }
  }
  return { allowed: true, reason: `Budget remaining: ${Math.round(remaining * 100)}%` };
}

declare const metrics: CountsSource;

const checkoutBudget = new ErrorBudget("checkout", 0.999, 30 * 24 * 60, metrics);
const decision = await releaseGate(checkoutBudget, { service: "checkout", version: "2024.11.3", kind: "feature" });
if (!decision.allowed) {
  console.error(decision.reason);
  process.exitCode = 1; // fail the pipeline step
}
```

The ticket rule uses a burn rate of 1 over three days: at that pace the budget runs out exactly at the end of the window, which deserves attention during working hours but not a page at night.

## When to use

- You have a meaningful SLO that stakeholders agree on, and you want it to drive decisions instead of just dashboards.
- Development and operations disagree repeatedly about release pace, freezes, or priorities.
- On-call alerts are noisy, and you want to page only when user-visible reliability is genuinely at risk.
- You deploy frequently and want an automatic, policy-based brake when changes start hurting users.
- You need to justify reliability investment, or reduced process, with evidence.

## When to not use

- Before you have a credible SLI. A budget computed from a metric that does not reflect users enforces the wrong behavior with great confidence.
- When leadership will not honor the policy. If the first exhausted budget is overridden for a launch, the policy is theater; fix the agreement first.
- For services with so little traffic that a single failed request blows the budget. Use longer windows, aggregate services, or rely on [Synthetic Monitoring](../synthetic-monitoring/) before enforcing a gate.
- For safety-critical systems where a "budget" of failures is not acceptable, such as medical devices or flight control. Those need different assurance methods.
- As a weapon between teams. If the budget is used to assign blame rather than to make decisions, it breaks the [Blameless Postmortem](../blameless-postmortem/) culture it depends on.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Replaces opinion-driven release debates with a pre-agreed rule | Only as good as the SLI and SLO it derives from |
| Aligns incentives of development and operations around user impact | Freezes can stall important features when budget is spent by outside causes |
| Rewards reliability with release freedom | Requires executive backing to survive the first conflict with a deadline |
| Burn-rate alerts page for real user impact and reduce noise | Burn-rate math and multiwindow alerts are harder to understand than threshold alerts |
| Makes the cost of incidents visible in a common currency | Teams may game the SLI to protect their budget |

The central tension is between rule and judgment. The value of an error budget comes from its automatic, pre-agreed nature: nobody needs to win an argument to slow down. Yet real situations include outages caused by a cloud provider, a launch tied to a contract, or a budget blown by a single unusual traffic spike. A good policy handles this by naming its exceptions in advance (for example, whether third-party outages count, and who may grant a one-time exception) and by keeping a record of every exception, so that frequent overrides become visible and trigger a review of the SLO or the policy.

## Implementation notes

- **Write the policy down and get it signed.** The *Site Reliability Workbook* includes an example error budget policy covering goals, non-goals, thresholds, outage handling, and escalation. Adapt it rather than inventing one under pressure.
- **Decide what spends the budget.** Most teams count all user-visible failures, whatever the cause, because users do not care whose fault it was. Some exclude declared dependency outages; either choice is fine if it is written down.
- **Use multiwindow, multi-burn-rate alerts.** A single threshold either pages too late on fast outages or too often on slow leaks. Pairing a long window with a short one also makes alerts reset quickly once the problem is fixed.
- **Make freezes specific.** "Freeze all changes" can block the very fixes you need. Exempt security patches, reliability work, and rollbacks.
- **Feed the budget into progressive delivery.** A [Canary Release](../canary-release/) or [Feature Toggle](../feature-toggle/) rollout that consumes budget measurably faster than the baseline should stop automatically.
- **Review consumption in retrospectives.** Look at which incidents and which kinds of change consumed the most budget, and invest there.
- **Watch for unused budget.** Ending every window with nearly all the budget left suggests the SLO is too loose, or that the team is being too cautious and could release faster.
- **Handle planned maintenance explicitly.** Either schedule it to spend budget deliberately or exclude it in the SLI definition, but do not leave it ambiguous.

## Known uses

- Google SRE introduced error budgets to balance launch velocity against reliability, as described in the *Site Reliability Engineering* book and workbook.
- Google Cloud Monitoring, Datadog, Grafana, and other observability products show error budget consumption and support burn-rate alerting on SLOs.
- Open-source SLO tools such as Sloth and Pyrra generate multiwindow, multi-burn-rate Prometheus alerting rules from SLO definitions.
- Many organizations that adopt SRE practices publish internal error budget policies modeled on the workbook's example.

## Related patterns

- [Service Level Objective](../service-level-objective/): defines the target; the error budget is the allowed shortfall and the policy for spending it.
- [Golden Signals](../golden-signals/): errors and latency are the usual signals whose budgets are tracked.
- [Deployment Pipeline](../deployment-pipeline/): the natural place to enforce the policy as a release gate.
- [Continuous Deployment](../continuous-deployment/): error budgets let teams keep deploying continuously while having an automatic brake.
- [Canary Release](../canary-release/): limits how much budget a bad release can consume before it is stopped.
- [Feature Toggle](../feature-toggle/): lets you turn off a budget-burning feature without a redeploy.
- [Incident Command](../incident-command/): a fast burn often triggers a formal incident response.
- [Blameless Postmortem](../blameless-postmortem/): policies commonly require one for incidents that consume a large share of the budget.

## References and further reading

- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016, chapter 3, "Embracing Risk". <https://sre.google/sre-book/embracing-risk/>
- The same book, chapter 4, "Service Level Objectives". <https://sre.google/sre-book/service-level-objectives/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, and Stephen Thorne (editors), *The Site Reliability Workbook: Practical Ways to Implement SRE*, O'Reilly, 2018, chapter 5, "Alerting on SLOs". <https://sre.google/workbook/alerting-on-slos/>
- The same workbook, appendix "Example Error Budget Policy". <https://sre.google/workbook/error-budget-policy/>
- The same workbook, chapter 2, "Implementing SLOs". <https://sre.google/workbook/implementing-slos/>
- Alex Hidalgo, *Implementing Service Level Objectives: A Practical Guide to SLIs, SLOs, and Error Budgets*, O'Reilly, 2020.
- Google Cloud blog, "SRE fundamentals: SLAs vs SLOs vs SLIs". <https://cloud.google.com/blog/products/devops-sre/sre-fundamentals-slis-slas-and-slos>
- Wikipedia, "Site reliability engineering". <https://en.wikipedia.org/wiki/Site_reliability_engineering>
