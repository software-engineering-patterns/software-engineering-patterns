---
title: Game Day
slug: game-day
category: devops
kind: pattern
summary: Schedule a rehearsed exercise in which a team deliberately causes or simulates a failure, then watches how the system and the people respond, to find weaknesses before a real incident does.
aliases:
  - Disaster Recovery Testing
  - DiRT
  - Failure Drill
tags:
  - resilience
  - incident-management
  - site-reliability-engineering
  - testing
related:
  - chaos-engineering
  - incident-command
  - blameless-postmortem
  - runbook
  - failover
  - service-level-objective
  - synthetic-monitoring
  - circuit-breaker
---

# Game Day

## Summary

A game day is a planned, time-boxed exercise where a team injects a realistic failure into a system (or walks through one on paper) and practices detecting, responding to, and recovering from it. It tests the technology, the monitoring, the runbooks, and the people at the same time. Like a [fire drill](https://en.wikipedia.org/wiki/Fire_drill), its value comes from rehearsing under controlled conditions what would otherwise be learned during a real emergency.

## Also known as

Disaster Recovery Testing (DiRT, Google's name for its company-wide program), failure drill, resilience exercise. A paper-only version is usually called a tabletop exercise.

## Intent

Build justified confidence that a system and its team can handle specific failures, by provoking those failures on purpose at a time you choose, with people ready to observe, intervene, and learn.

## Problem

Your inventory service runs in two availability zones with automatic [Failover](../failover/) for its database. The architecture diagram says so, the design review approved it, and the failover has never actually happened in production. One night a zone loses power. The replica promotes, but the application's connection pool keeps trying the old primary's address for twenty minutes because of a cached DNS entry. The alert that should have fired was routed to a team that was renamed last quarter. The on-call engineer finds the failover runbook, which refers to a dashboard that no longer exists.

Every one of those weaknesses was discoverable. None of them shows up in unit tests, integration tests, or design reviews, because they live in the seams between components, configuration, and people. The only reliable way to know whether recovery works is to make it happen. The question is whether you make it happen at 2 p.m. on a Wednesday with the whole team watching, or wait for it to happen at 2 a.m. on a holiday.

## Context and forces

- **Recovery paths rot.** Code and configuration that only run during failures get the least exercise and drift the fastest.
- **People need practice.** Responders who have never seen a failover will be slow and anxious during a real one.
- **Monitoring is unproven until it fires.** An alert that has never triggered may be misconfigured, misrouted, or silent.
- **Injecting failure is risky.** A game day can cause the very outage it is meant to prevent, so it needs safeguards and a way to stop.
- **Time and attention are scarce.** Running exercises costs engineering hours that could go to features.
- **Production differs from staging.** The most valuable findings come from real environments, which raise the stakes.

## Solution

Treat failure as something to rehearse. A team picks a scenario, writes down what it expects to happen, injects the failure in a controlled way, observes what actually happens, and writes up the differences. Jesse Robbins, who ran such exercises at Amazon with the title "Master of Disaster", brought the term "game day" from his firefighting background; Google's DiRT program scaled the idea to the whole company.

A game day has these participants:

- **Game master (or facilitator)**: designs the scenario, controls the injection, and can call the exercise off. They know what is being broken; the responders may not.
- **Responders**: the on-call engineers and service owners who detect and handle the failure as they would for real, using [Incident Command](../incident-command/) roles if the scenario warrants.
- **Observers**: note what happens, where people hesitate, which dashboards they open, and which documentation fails them.
- **Stakeholders**: support, customer-facing teams, and dependent teams who are told in advance, so they can tell a drill from a real outage.

And these steps:

1. **Choose a scenario** grounded in real risk: losing a zone, a dependency timing out, a certificate expiring, a key engineer being unavailable, a database restore.
2. **State a hypothesis** in terms of user-visible behavior: "If one zone fails, checkout success rate stays above 99% and the database fails over within 60 seconds."
3. **Define the blast radius and abort conditions.** Limit the scope (one region, a percentage of traffic, a non-critical tenant) and agree on hard limits that stop the exercise immediately.
4. **Announce it** and make sure a rollback is ready.
5. **Inject and observe.** Watch detection time, response, recovery, and user impact against the hypothesis.
6. **Restore and debrief.** Return the system to normal, then run a [Blameless Postmortem](../blameless-postmortem/) style review of what surprised you, and file actions.

## Structure

```mermaid
sequenceDiagram
    participant GM as Game master
    participant Sys as Production system
    participant Mon as Monitoring
    participant R as Responders
    GM->>Mon: Confirm steady state
    GM->>Sys: Inject failure (limited blast radius)
    Sys-->>Mon: Metrics change
    Mon-->>R: Alert fires (or not)
    R->>Sys: Diagnose and mitigate using runbooks
    GM->>Mon: Check abort conditions continuously
    alt Abort condition hit
        GM->>Sys: Roll back injection immediately
    end
    GM->>Sys: End injection
    GM->>R: Debrief and record findings
```

The game master owns the experiment and the safety net; the responders own the response. Monitoring sits between them as the thing under test as much as the system is. Throughout, the game master watches abort conditions and can end the exercise at any moment. The debrief closes the loop: each gap between hypothesis and reality becomes an action item.

## Example

A game day is mostly a human event, but the injection and the guardrails belong in code, so they are repeatable and safe. This TypeScript runner takes a scenario with a hypothesis, abort conditions, and an injection with a matching rollback, then records everything that happens for the debrief.

```typescript
interface MetricsClient {
  value(query: string): Promise<number>;
}

interface Injection {
  description: string;
  start(): Promise<void>;
  rollback(): Promise<void>;
}

interface Expectation {
  name: string;
  query: string;
  holds: (value: number) => boolean;
}

interface GameDayScenario {
  name: string;
  hypothesis: string;
  steadyState: Expectation[];
  abortIf: Expectation[];
  injection: Injection;
  durationMs: number;
  sampleEveryMs: number;
}

interface Observation {
  at: Date;
  name: string;
  value: number;
  ok: boolean;
}

export interface GameDayReport {
  scenario: string;
  hypothesis: string;
  outcome: "hypothesis-held" | "hypothesis-failed" | "aborted" | "not-started";
  observations: Observation[];
  notes: string[];
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function runGameDay(s: GameDayScenario, metrics: MetricsClient): Promise<GameDayReport> {
  const report: GameDayReport = {
    scenario: s.name,
    hypothesis: s.hypothesis,
    outcome: "not-started",
    observations: [],
    notes: [],
  };

  const sample = async (checks: Expectation[]): Promise<Observation[]> =>
    Promise.all(
      checks.map(async (c) => {
        const value = await metrics.value(c.query);
        return { at: new Date(), name: c.name, value, ok: c.holds(value) };
      }),
    );

  const baseline = await sample(s.steadyState);
  report.observations.push(...baseline);
  if (baseline.some((o) => !o.ok)) {
    report.notes.push("System was not in steady state; exercise not started.");
    return report;
  }

  report.notes.push(`Injecting: ${s.injection.description}`);
  await s.injection.start();
  let hypothesisHeld = true;

  try {
    const deadline = Date.now() + s.durationMs;
    while (Date.now() < deadline) {
      await sleep(s.sampleEveryMs);
      const guards = await sample(s.abortIf);
      const steady = await sample(s.steadyState);
      report.observations.push(...guards, ...steady);

      const tripped = guards.find((o) => !o.ok);
      if (tripped) {
        report.outcome = "aborted";
        report.notes.push(`Abort condition "${tripped.name}" hit with value ${tripped.value}.`);
        return report;
      }
      if (steady.some((o) => !o.ok)) hypothesisHeld = false;
    }
    report.outcome = hypothesisHeld ? "hypothesis-held" : "hypothesis-failed";
    return report;
  } finally {
    await s.injection.rollback();
    report.notes.push("Injection rolled back.");
  }
}

// Usage: block the primary database in one zone for checkout's canary tenant
declare const metrics: MetricsClient;
declare const networkPolicy: {
  denyEgress(service: string, target: string, zone: string): Promise<void>;
  restoreEgress(service: string, target: string, zone: string): Promise<void>;
};

const zoneDbOutage: GameDayScenario = {
  name: "Orders database primary unreachable from zone us-east-1a",
  hypothesis: "Checkout success stays above 99% and p99 latency below 800 ms while the database fails over.",
  steadyState: [
    { name: "checkout success rate", query: "checkout_success_ratio{tenant='canary'}[1m]", holds: (v) => v >= 0.99 },
    { name: "checkout p99 ms", query: "checkout_latency_p99_ms{tenant='canary'}[1m]", holds: (v) => v < 800 },
  ],
  abortIf: [
    { name: "global checkout success", query: "checkout_success_ratio[1m]", holds: (v) => v >= 0.97 },
    { name: "payment errors per minute", query: "payment_errors_total[1m]", holds: (v) => v < 50 },
  ],
  injection: {
    description: "Deny egress from checkout pods in us-east-1a to orders-db primary.",
    start: () => networkPolicy.denyEgress("checkout", "orders-db-primary", "us-east-1a"),
    rollback: () => networkPolicy.restoreEgress("checkout", "orders-db-primary", "us-east-1a"),
  },
  durationMs: 10 * 60_000,
  sampleEveryMs: 15_000,
};

const report = await runGameDay(zoneDbOutage, metrics);
console.log(report.outcome, report.notes);
```

The runner refuses to start if the system is already unhealthy, checks abort conditions on every sample, and always rolls back in a `finally` block, even if sampling throws. The steady-state checks encode the hypothesis; the abort checks encode the safety limits, and they are deliberately looser and broader than the hypothesis. What the code cannot capture goes in the debrief: whether the alert reached the right person, how long it took them to understand it, and whether the [Runbook](../runbook/) was right.

## When to use

- Before relying on a recovery mechanism you have never exercised, such as zone failover, backup restore, or regional evacuation.
- After major architectural changes, migrations, or new dependencies.
- To train new on-call engineers and incident commanders in a low-stakes setting.
- To validate that alerts, dashboards, and [Synthetic Monitoring](../synthetic-monitoring/) catch the failures you care about.
- Periodically for critical paths, so recovery paths do not quietly rot.
- When you are starting with resilience testing and are not ready for continuous automated experiments.

## When to not use

- When the system has known, unfixed weaknesses in the area you would test. Fix them first; a game day should test your beliefs, not confirm a known gap at your customers' expense.
- When you have no reliable way to stop the injection or roll back.
- When monitoring is too weak to tell whether users are affected; you would be breaking things blind.
- During peak business periods, freezes, or while a real incident is in progress.
- As a substitute for continuous [Chaos Engineering](../chaos-engineering/) on mature systems where automated experiments give broader, more frequent coverage.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Finds weaknesses in recovery paths, monitoring, and documentation before customers do. | Can cause real customer impact if safeguards fail. |
| Trains people, not only systems, under realistic but controlled stress. | Costs a block of focused time from several engineers. |
| Builds justified confidence in failover and disaster recovery claims. | Covers only the scenarios someone thought to design. |
| Surfaces organizational issues such as misrouted alerts or unclear ownership. | Announced exercises can be less realistic because everyone is alert and ready. |
| Results are concrete and easy to prioritize. | Findings are wasted if actions are not tracked like postmortem actions. |

The central tension is realism against safety. The closer the exercise is to a real failure (production, unannounced, broad scope), the more it teaches and the more it risks. Most teams should start in a pre-production environment or with a tabletop walkthrough, move to production with a tiny blast radius and strict abort conditions, and widen scope as confidence grows. A game day that never risks anything usually teaches nothing; one that risks too much becomes the incident.

## Implementation notes

- **Game day versus Chaos Engineering.** [Chaos Engineering](../chaos-engineering/) is the broader discipline of experimenting on a system to build confidence in its behavior, often with continuous, automated experiments. A game day is a scheduled, human-centered event that may use the same tools but focuses on rehearsing response as well as testing the system. Many teams start with game days and grow into continuous chaos experiments.
- **Game day versus postmortem.** A [Blameless Postmortem](../blameless-postmortem/) learns from a failure that happened to you; a game day creates the failure so you can learn on your schedule. Use the same write-up format for both.
- **Start with tabletop exercises.** Talking through "the primary database is gone, what do you do?" costs nothing and often reveals that nobody knows where the backups are.
- **Make abort conditions measurable** and broader than the hypothesis, and give the game master unilateral authority to stop.
- **Rotate roles.** Let junior engineers act as incident commander during game days; that is the safest place to learn.
- **Test the people dimension.** Some exercises remove a key person ("Pat is on a plane") to find knowledge silos.
- **Track findings.** Every surprise becomes an action with an owner, exactly like postmortem actions.

## Known uses

- Amazon ran game days in the mid-2000s under Jesse Robbins; AWS now describes game days in its Well-Architected Framework guidance.
- Google's Disaster Recovery Testing (DiRT) program runs company-wide exercises, described by Kripa Krishnan in ACM Queue.
- Netflix's chaos practice grew from tools such as Chaos Monkey into structured experiments, documented by Casey Rosenthal and Nora Jones.
- Many cloud providers now offer managed fault injection services intended for game days and chaos experiments.

## Related patterns

- [Chaos Engineering](../chaos-engineering/): the continuous, experimental discipline; game days are its scheduled, team-focused form.
- [Incident Command](../incident-command/): the response structure a game day rehearses.
- [Blameless Postmortem](../blameless-postmortem/): the review format used for the debrief.
- [Runbook](../runbook/): validated, and often corrected, during the exercise.
- [Failover](../failover/): a common subject of game days, since it rarely runs otherwise.
- [Service Level Objective](../service-level-objective/): gives the measurable thresholds for hypotheses and abort conditions.
- [Synthetic Monitoring](../synthetic-monitoring/): helps detect user impact during the injection.
- [Circuit Breaker](../circuit-breaker/): a resilience mechanism whose real behavior a game day can verify.

## References and further reading

- Jesse Robbins, Kripa Krishnan, John Allspaw, and Tom Limoncelli, "Resilience Engineering: Learning to Embrace Failure", ACM Queue, volume 10, issue 9, 2012. <https://queue.acm.org/detail.cfm?id=2371297>
- Kripa Krishnan, "Weathering the Unexpected", ACM Queue, volume 10, issue 9, 2012. <https://queue.acm.org/detail.cfm?id=2371516>
- Casey Rosenthal and Nora Jones, *Chaos Engineering: System Resiliency in Practice*, O'Reilly, 2020.
- "Principles of Chaos Engineering". <https://principlesofchaos.org/>
- Amazon Web Services, AWS Well-Architected Framework, Reliability Pillar (game days).
- Microsoft, "Architecture strategies for designing a reliability testing strategy", Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/reliability-test>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 14, "Managing Incidents". <https://sre.google/sre-book/managing-incidents/>
- Wikipedia, "Chaos engineering". <https://en.wikipedia.org/wiki/Chaos_engineering>
