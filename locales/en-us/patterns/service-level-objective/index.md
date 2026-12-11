---
title: Service Level Objective
slug: service-level-objective
category: devops
kind: pattern
summary: Set an explicit, measurable target for how reliable a service must be from its users' point of view, and use that target to decide when reliability work comes first.
aliases:
  - SLO
tags:
  - site-reliability-engineering
  - observability
  - reliability
  - alerting
related:
  - error-budget
  - golden-signals
  - synthetic-monitoring
  - application-metrics
  - runbook
  - blameless-postmortem
  - incident-command
  - canary-release
---

# Service Level Objective

## Summary

A service level objective (SLO) is a target value for a measured aspect of a service's behavior that users care about, such as "99.9% of checkout requests succeed over a rolling 28 days" or "99% of search requests return in under 300 milliseconds". The measurement is the service level indicator (SLI); the objective is the line you promise yourselves to stay above. SLOs replace vague goals like "high availability" and arguments about every alert with a number that product and engineering agreed on in advance.

## Also known as

SLO. Closely related terms are the service level indicator (SLI), which is the metric, and the [service-level agreement](https://en.wikipedia.org/wiki/Service-level_agreement) (SLA), which is a contract with consequences when it is missed.

## Intent

Define reliability in terms of user experience, measure it continuously, and give the organization a shared, quantitative threshold for "reliable enough", so that decisions about alerting, release speed, and engineering priorities follow from data instead of opinion.

## Problem

A payments platform has two hundred alerts. Some fire on CPU above 80%, some on any `5xx` response, some on queue depth. The on-call engineer is paged several times a night, mostly for things that resolve themselves. Meanwhile, the product team complains that "the API feels flaky", but nobody can say whether it is getting better or worse. When the platform team asks for a quarter to pay down reliability debt, leadership asks how reliable the service is now and how reliable it needs to be. Nobody has an answer beyond "it should never go down".

"Never go down" is not a goal, it is a wish. Each extra nine of [availability](https://en.wikipedia.org/wiki/Availability) costs much more than the previous one: redundant regions, slower and more careful releases, more on-call load. Past some point, users cannot tell the difference, because their own networks, devices, and other dependencies fail more often than your service does. Without an explicit target, teams either overspend on reliability nobody notices or underspend until a big outage forces the issue, and the alerts measure machine symptoms rather than user pain.

## Context and forces

- **Users judge the service, not its parts.** A user does not care that one replica's CPU is high; they care whether their payment went through, and how fast.
- **Perfect reliability is the wrong target.** Each additional nine costs more and slows feature delivery. The SRE book's chapter "Embracing Risk" makes the case that 100% is almost never the right reliability target.
- **Reliability and velocity compete.** Every change risks breaking something. A team needs a way to decide how much risk is acceptable right now.
- **Metrics are cheap; meaningful metrics are not.** It is easy to collect thousands of time series and hard to pick the few that reflect user happiness.
- **Different users need different things.** Interactive checkout needs low latency; nightly settlement batches need completeness and freshness.
- **Targets must be agreed upon.** An SLO that only engineers believe in will be ignored the first time it conflicts with a launch date.

## Solution

For each service, pick a small number of SLIs that track what users experience, set an objective for each over a time window, measure them continuously, and act on the result.

The recommended form of an SLI is a ratio of good events to valid events, expressed as a percentage, which the *Site Reliability Workbook* uses throughout:

- **Availability**: successful requests divided by valid requests.
- **Latency**: requests faster than a threshold divided by valid requests. Use thresholds on [percentiles](https://en.wikipedia.org/wiki/Percentile), not averages, because averages hide the slow tail.
- **Freshness**: data reads that return data updated within the last N minutes, divided by all reads.
- **Correctness** or **completeness**: records processed correctly divided by records processed, for pipelines.

The participants are:

- **SLI specification**: what counts as a good event and a valid event, in plain language. For example, "a checkout API request is good if it returns a non-`5xx` status in under 500 ms; health checks and requests from internal load tests are not valid."
- **SLI implementation**: where it is measured: load balancer logs, application metrics, client-side telemetry, or [Synthetic Monitoring](../synthetic-monitoring/) probes. Measuring closer to the user is more accurate and usually harder.
- **Objective and window**: the target (99.9%) and the period it applies to, typically a rolling 28 or 30 days.
- **Stakeholders and policy**: the product owner, the service team, and often the on-call team agree on the target and on what happens when it is missed. That agreement is the [Error Budget](../error-budget/) policy.
- **Reporting and alerting**: dashboards show attainment over the window; alerts fire when the service is consuming its allowed unreliability too quickly.

An SLO sits between the SLI and any SLA. The SLA is an external contract with refunds or penalties, and it should be looser than the internal SLO, so that you notice and react before you owe customers money.

## Structure

```mermaid
flowchart LR
    Users[User requests] --> LB[Load balancer and services]
    LB --> Events[(Request events: status, latency)]
    Events --> SLI["SLI: good events / valid events"]
    SLO["SLO: 99.9% over 28 days"] --> Eval{Attainment vs objective}
    SLI --> Eval
    Eval --> Dash[Dashboards and reports]
    Eval --> Alerts[Burn-rate alerts]
    Eval --> Policy[Error budget policy]
    Policy --> Decisions[Release pace and priorities]
```

Request events flow from the serving path into a metrics system. The SLI is computed as a ratio over the window and compared with the objective. The comparison feeds three consumers: dashboards and reports for humans, alerts for on-call, and the error budget policy, which turns the number into decisions about releases and priorities.

## Example

Defining SLOs as code keeps them reviewable, versioned, and consistent between dashboards and alerts. The TypeScript below declares SLOs for a payments API, computes SLIs from per-minute counters, and reports attainment and remaining budget. In production, the counters would come from your metrics backend; here they are an in-memory array to keep the logic visible.

```typescript
type SliKind = "availability" | "latency";

interface SloDefinition {
  id: string;
  service: string;
  description: string;
  kind: SliKind;
  objective: number;        // for example 0.999
  windowDays: number;       // rolling window
  latencyThresholdMs?: number;
}

// One row per minute, as exported by the metrics pipeline.
interface MinuteCounters {
  minute: Date;
  validRequests: number;    // excludes health checks and synthetic load tests
  serverErrors: number;     // 5xx responses and timeouts
  fasterThan: Record<number, number>; // threshold in ms -> requests under it
}

interface SloReport {
  sloId: string;
  sli: number;
  objective: number;
  met: boolean;
  goodEvents: number;
  validEvents: number;
  budgetRemaining: number;  // fraction of allowed bad events still unused, may go negative
}

const paymentSlos: readonly SloDefinition[] = [
  {
    id: "payments-create-availability",
    service: "payments-api",
    description: "POST /payments returns a non-5xx response",
    kind: "availability",
    objective: 0.999,
    windowDays: 28,
  },
  {
    id: "payments-create-latency",
    service: "payments-api",
    description: "POST /payments completes within 500 ms",
    kind: "latency",
    objective: 0.99,
    windowDays: 28,
    latencyThresholdMs: 500,
  },
];

function goodEvents(slo: SloDefinition, row: MinuteCounters): number {
  if (slo.kind === "availability") return row.validRequests - row.serverErrors;
  const threshold = slo.latencyThresholdMs;
  if (threshold === undefined) throw new Error(`${slo.id}: latency SLO needs a threshold`);
  return row.fasterThan[threshold] ?? 0;
}

export function evaluate(slo: SloDefinition, rows: readonly MinuteCounters[], now: Date): SloReport {
  const windowStart = now.getTime() - slo.windowDays * 24 * 60 * 60 * 1000;
  let good = 0;
  let valid = 0;
  for (const row of rows) {
    if (row.minute.getTime() < windowStart || row.minute > now) continue;
    good += goodEvents(slo, row);
    valid += row.validRequests;
  }
  // No traffic means no evidence of unreliability.
  const sli = valid === 0 ? 1 : good / valid;
  const allowedBad = (1 - slo.objective) * valid;
  const actualBad = valid - good;
  return {
    sloId: slo.id,
    sli,
    objective: slo.objective,
    met: sli >= slo.objective,
    goodEvents: good,
    validEvents: valid,
    budgetRemaining: allowedBad === 0 ? 1 : 1 - actualBad / allowedBad,
  };
}
```

A weekly job evaluates every SLO and posts a short report to the team channel. The same definitions drive the alert rules, so the report and the pager never disagree about what "reliable" means.

```typescript
declare function loadMinuteCounters(service: string, days: number): Promise<MinuteCounters[]>;
declare function postToChannel(channel: string, text: string): Promise<void>;

const pct = (x: number, digits = 3) => `${(x * 100).toFixed(digits)}%`;

async function weeklySloReport(): Promise<void> {
  const now = new Date();
  const rows = await loadMinuteCounters("payments-api", 28);
  const lines = paymentSlos.map((slo) => {
    const r = evaluate(slo, rows, now);
    const status = r.met ? "OK" : "MISSED";
    return `${status} ${slo.description}: ${pct(r.sli)} vs ${pct(r.objective, 1)}, budget left ${pct(r.budgetRemaining, 0)}`;
  });
  await postToChannel("#payments-reliability", ["Payments SLOs, last 28 days", ...lines].join("\n"));
}

await weeklySloReport();
// OK POST /payments returns a non-5xx response: 99.962% vs 99.9%, budget left 62%
// MISSED POST /payments completes within 500 ms: 98.870% vs 99.0%, budget left -13%
```

The output tells a clear story: the service is available enough, but too slow, and the latency budget is exhausted. Under the team's error budget policy, the next sprint's top priority is latency work, and that was agreed before anyone knew which SLO would be missed.

## When to use

- A service has users (people or other services) whose experience you can define and measure.
- Teams argue about whether reliability work or feature work should come first, and need an agreed way to decide.
- On-call is overloaded by alerts on causes (CPU, memory, queue depth) and you want to alert on user-visible symptoms instead.
- You offer or depend on an SLA and need an internal early-warning target that is stricter than the contract.
- You are adopting progressive delivery and need a release gate such as "do not continue a [Canary Release](../canary-release/) if it hurts the SLI".

## When to not use

- For a prototype or internal tool with a handful of users and no reliability expectations yet. Watch it informally and define SLOs when it matters.
- When nobody will act on the result. An SLO without a policy and a team that respects it is a dashboard, not an objective.
- When you cannot yet measure anything close to user experience. Fix instrumentation first, starting with the [Golden Signals](../golden-signals/); an SLO on CPU usage is a cause-based alert with a new name.
- As a contract with customers. That is an SLA, with legal and financial terms; keep the SLO as the internal, stricter target.
- For every metric you have. More than a few SLOs per user journey dilutes attention and makes the policy impossible to apply.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Gives product and engineering one shared definition of "reliable enough" | Choosing good SLIs and targets takes real effort and iteration |
| Focuses alerting on user-visible symptoms, reducing noise | A poorly chosen SLI can be green while users suffer |
| Makes reliability trends visible and comparable over time | Requires trustworthy measurement close to the user |
| Justifies reliability investment with data | Targets can become political, set to look good rather than to reflect users |
| Lets teams move faster when the service is healthy | Rolling windows react slowly; a big outage affects the number for weeks |

The central tension is between precision and meaning. The easiest SLIs to measure, such as server-side success rates, are furthest from the user, and the most meaningful ones, such as client-side journey success, are the hardest to measure reliably. The target itself has the same tension: set it too high and you freeze development for no user benefit; set it too low and users leave before the number turns red. Start with an SLI you can measure today and a target close to current performance, then tighten both as you learn what users actually notice.

## Implementation notes

- **Start from current performance.** Measure for a few weeks, then set the objective slightly below what you achieve, unless users are clearly unhappy now. The *Site Reliability Workbook* recommends iterating rather than agonizing over the first number.
- **Write the specification in plain language first.** "A good event is..." settles arguments that dashboards cannot.
- **Prefer rolling windows for operations, calendar windows for reporting.** A rolling 28-day window always contains four of each weekday, which avoids weekly seasonality artifacts.
- **Exclude what is not user traffic.** Health checks, load tests, and synthetic checks distort the ratio. Decide explicitly whether client errors (`4xx`) are excluded or count as good.
- **Mind low traffic.** With a hundred requests a day, a single failure is a 1% drop. Use longer windows, aggregate related services, or add synthetic traffic.
- **Alert on burn rate, not on the SLI dipping.** Page when the budget is being consumed fast enough to exhaust it soon. The [Error Budget](../error-budget/) page covers the arithmetic.
- **Review SLOs regularly.** Revisit targets quarterly and after major incidents. A missed SLO is a natural input to a [Blameless Postmortem](../blameless-postmortem/).
- **Keep them as code.** Several tools let you declare SLOs in YAML or code and generate recording rules, dashboards, and alerts from the same source.

## Known uses

- Google's SRE organization uses SLOs and error budgets to govern the balance between launches and reliability, as described in the SRE books.
- Google Cloud Monitoring, Datadog, Dynatrace, New Relic, and Grafana offer SLO definitions and burn-rate alerting as product features.
- Microsoft's Azure Well-Architected Framework recommends defining reliability targets and health models around user flows.
- Open-source projects such as Sloth and Pyrra generate Prometheus recording and alerting rules from SLO specifications, and the OpenSLO project defines a vendor-neutral SLO specification format.

## Related patterns

- [Error Budget](../error-budget/): the allowed unreliability that an SLO implies, plus the policy for spending it; SLO and budget are two sides of one agreement.
- [Golden Signals](../golden-signals/): good starting points for SLIs, especially errors and latency.
- [Synthetic Monitoring](../synthetic-monitoring/): a source of SLI data for low-traffic services and external paths.
- [Application Metrics](../application-metrics/): the instrumentation that SLIs are computed from.
- [Canary Release](../canary-release/): compare the canary's SLI with the baseline to decide whether to proceed.
- [Runbook](../runbook/): every SLO-based alert should link to one that explains how to respond.
- [Incident Command](../incident-command/): a fast-burning SLO is often the trigger for declaring an incident.
- [Blameless Postmortem](../blameless-postmortem/): a significant SLO miss is a common postmortem trigger.

## References and further reading

- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016, chapter 4, "Service Level Objectives". <https://sre.google/sre-book/service-level-objectives/>
- The same book, chapter 3, "Embracing Risk". <https://sre.google/sre-book/embracing-risk/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, and Stephen Thorne (editors), *The Site Reliability Workbook: Practical Ways to Implement SRE*, O'Reilly, 2018, chapter 2, "Implementing SLOs". <https://sre.google/workbook/implementing-slos/>
- The same workbook, chapter 5, "Alerting on SLOs". <https://sre.google/workbook/alerting-on-slos/>
- Alex Hidalgo, *Implementing Service Level Objectives: A Practical Guide to SLIs, SLOs, and Error Budgets*, O'Reilly, 2020.
- Google Cloud blog, "SRE fundamentals: SLAs vs SLOs vs SLIs". <https://cloud.google.com/blog/products/devops-sre/sre-fundamentals-slis-slas-and-slos>
- Microsoft, "Architecture strategies for defining reliability targets", Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/metrics>
- Wikipedia, "Service-level objective". <https://en.wikipedia.org/wiki/Service-level_objective>
