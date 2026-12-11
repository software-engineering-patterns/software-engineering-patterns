---
title: Runbook
slug: runbook
category: devops
kind: pattern
summary: Write down, ahead of time, the concrete steps to diagnose and handle a specific operational situation, link them from the alert that signals it, and automate the steps as they stabilize.
aliases:
  - Playbook
  - Standard Operating Procedure
tags:
  - site-reliability-engineering
  - incident-response
  - on-call
  - automation
related:
  - incident-command
  - blameless-postmortem
  - game-day
  - docs-as-code
  - service-level-objective
  - golden-signals
  - synthetic-monitoring
  - infrastructure-as-code
---

# Runbook

## Summary

A runbook is a written procedure for one operational situation: what an alert means, how to confirm the problem, what to check, which actions are safe, and when to escalate. It is written in calm conditions by people who understand the system, so that whoever is on call at 3 a.m. can act quickly and safely without rediscovering everything. Good runbooks are linked directly from alerts, kept next to the code, tested in practice, and gradually turned into automation.

## Also known as

Playbook (the term the Google SRE books use for alert-specific guidance), and [Standard Operating Procedure](https://en.wikipedia.org/wiki/Standard_operating_procedure) in more formal operations settings. Some organizations distinguish the two: a runbook for routine, repeatable tasks, a playbook for responding to a class of incidents. This entry covers both, since the pattern is the same.

## Intent

Reduce the time and risk of handling known operational situations by capturing expert knowledge as explicit, actionable, verified steps, available exactly where and when the responder needs them.

## Problem

A food delivery platform pages its on-call engineer at 2:40 a.m.: `PaymentEventsConsumerLag high`. The engineer joined the team three weeks ago. The alert has no description. They open the consumer's dashboard and see the lag climbing, but do not know whether this is urgent, whether it affects customers, or what the usual causes are. They search chat history and find a thread from eight months ago where someone restarted "the consumer" and things improved. They restart it. Lag drops for five minutes, then climbs again. At 3:30 they wake a senior engineer, who knows immediately: a poison message is stuck at the head of one partition, and the fix is to move it to the dead-letter topic with an admin command, then add a retry rule. The senior engineer has done this four times before. The knowledge lived in one person's head.

Every repeat of this incident costs an hour of degraded service, two people's sleep, and a risky improvised action. Worse, the restart that seemed to help was harmful: it triggered a rebalance that briefly stalled the healthy partitions too.

## Context and forces

- **Stress degrades judgment.** People woken at night, under pressure, with customers affected, make mistakes they would never make in daylight. Checklists help, as Atul Gawande documents in *The Checklist Manifesto*.
- **Expertise is unevenly distributed.** On-call rotations include new team members and people from other teams who know a service only from its dashboards.
- **Time matters.** The SRE book's introduction reports that recording best practices in a playbook ahead of time produced roughly a threefold improvement in mean time to repair compared with improvising.
- **Systems change.** A runbook written for last year's architecture can be actively dangerous today.
- **Writing is cheap; maintenance is not.** A hundred runbooks nobody reviews will rot faster than the systems they describe.
- **Repetition signals automation.** A procedure followed by hand every week is [toil](https://sre.google/sre-book/eliminating-toil/), and the runbook describing it is a specification for the program that should replace it.
- **Not every situation can be scripted.** Novel failures need diagnosis and judgment, not a recipe.

## Solution

For each alert and each recurring operational task, write a short, specific procedure and put it where the responder will look first: in the alert itself.

A useful runbook contains:

- **Title and trigger**: which alert or situation it covers, and a link back to that alert.
- **Impact**: what users experience when this fires, and how urgent it is. This lets the responder decide quickly whether to declare an incident and bring in [Incident Command](../incident-command/).
- **Diagnosis**: concrete checks with exact commands, queries, or dashboard links, and what each result means. Order them from most likely and cheapest to least likely and most expensive.
- **Mitigation**: actions that reduce user impact quickly and safely, such as rollback, failover, scaling out, or disabling a feature, each with its risks and how to verify that it worked.
- **Escalation**: when to stop following the runbook and whom to call, including dependency owners.
- **Background**: a few lines on how the component works and links to architecture docs, for responders who need to reason beyond the steps.
- **Metadata**: owner, last review date, and last time it was used.

The participants are:

- **Alert**: carries a link to its runbook, for example in an annotation such as `runbook_url`.
- **Runbook**: the document, versioned with the service, ideally reviewed like code ([Docs as Code](../docs-as-code/)).
- **Responder**: the on-call engineer who follows it and records what they did.
- **Automation**: scripts or tools that implement steps, starting with read-only diagnostics and progressing to safe remediations.
- **Feedback loop**: postmortems, game days, and every on-call shift update the runbook when reality differs from the page.

Runbooks evolve along a spectrum: a written page, then a page with copy-and-paste commands, then a tool that runs the diagnostics and offers remediations for approval, and finally fully automated remediation where the alert no longer needs a human at all.

## Structure

```mermaid
flowchart LR
    Alert[Alert fires] -->|runbook_url| RB[Runbook]
    RB --> Diag[Diagnostic steps]
    Diag --> Decide{Known cause?}
    Decide -->|yes| Mit[Mitigation steps]
    Decide -->|no| Esc[Escalate or declare incident]
    Mit --> Verify{Impact gone?}
    Verify -->|yes| Record[Record actions in timeline]
    Verify -->|no| Esc
    Record --> Review[Postmortem and runbook update]
    Esc --> Review
    Review -->|edits and automation| RB
```

The alert links straight to its runbook. The responder runs the diagnostics, which either identify a known cause with a documented mitigation or show that the situation is new, in which case the runbook's job is to hand off quickly to escalation. Every use ends with a record of what happened, and the review that follows feeds corrections and new automation back into the runbook.

## Example

Runbooks usually start as Markdown, and that is fine. Once steps stabilize, encoding them as code gives you typed, testable, auditable procedures. The TypeScript below models a runbook as a sequence of steps, where diagnostic steps run automatically and read-only, and mutating steps require the responder's explicit confirmation. Every step is written to the incident timeline.

```typescript
type StepKind = "diagnostic" | "mitigation";

interface StepContext {
  incidentId: string;
  responder: string;
  findings: Map<string, unknown>;
  confirm(question: string): Promise<boolean>;
  log(message: string): Promise<void>;
}

interface RunbookStep {
  id: string;
  kind: StepKind;
  description: string;
  applies?(ctx: StepContext): boolean; // skip steps that do not match the findings
  // Returns "continue", "stop" (resolved), or "escalate".
  run(ctx: StepContext): Promise<"continue" | "stop" | "escalate">;
}

interface Runbook {
  id: string;
  alert: string;
  owner: string;
  lastReviewed: string;
  impact: string;
  escalateTo: string;
  steps: readonly RunbookStep[];
}

export async function execute(runbook: Runbook, ctx: StepContext): Promise<"resolved" | "escalated" | "completed"> {
  await ctx.log(`Started runbook ${runbook.id} (reviewed ${runbook.lastReviewed}). Impact: ${runbook.impact}`);
  for (const step of runbook.steps) {
    if (step.applies && !step.applies(ctx)) continue;
    if (step.kind === "mitigation") {
      const ok = await ctx.confirm(`${step.description}. Run this now?`);
      if (!ok) {
        await ctx.log(`Skipped ${step.id} at responder's request`);
        continue;
      }
    }
    await ctx.log(`Running ${step.id}: ${step.description}`);
    const outcome = await step.run(ctx);
    if (outcome === "stop") {
      await ctx.log(`Resolved by ${step.id}`);
      return "resolved";
    }
    if (outcome === "escalate") {
      await ctx.log(`Escalating to ${runbook.escalateTo} after ${step.id}`);
      return "escalated";
    }
  }
  return "completed";
}
```

Here is the runbook for the consumer lag alert from the problem, with the senior engineer's knowledge written down. The diagnostics distinguish a poison message (one partition stuck) from under-capacity (all partitions lagging), and only then propose the matching action.

```typescript
interface PartitionLag { partition: number; lag: number; committedOffsetAgeSeconds: number }

declare const kafkaAdmin: {
  consumerLag(group: string): Promise<PartitionLag[]>;
  moveHeadToDeadLetter(group: string, topic: string, partition: number): Promise<{ offset: number }>;
};
declare const deployments: { scale(service: string, replicas: number): Promise<void>; replicas(service: string): Promise<number> };

const GROUP = "payment-events-consumer";
const TOPIC = "payment-events";

export const paymentConsumerLag: Runbook = {
  id: "payment-events-consumer-lag",
  alert: "PaymentEventsConsumerLag",
  owner: "payments-platform",
  lastReviewed: "2024-10-02",
  impact: "Order status updates and receipts are delayed; payments themselves still succeed.",
  escalateTo: "payments-platform secondary on-call",
  steps: [
    {
      id: "classify-lag",
      kind: "diagnostic",
      description: "Check whether lag is on one partition (stuck) or all partitions (capacity)",
      async run(ctx) {
        const lags = await kafkaAdmin.consumerLag(GROUP);
        const stuck = lags.filter((p) => p.lag > 1_000 && p.committedOffsetAgeSeconds > 300);
        ctx.findings.set("stuckPartitions", stuck.map((p) => p.partition));
        ctx.findings.set("allLagging", lags.every((p) => p.lag > 1_000));
        await ctx.log(`Stuck partitions: ${stuck.map((p) => p.partition).join(", ") || "none"}`);
        return "continue";
      },
    },
    {
      id: "skip-poison-message",
      kind: "mitigation",
      description: "Move the head message of each stuck partition to the dead-letter topic (do NOT restart the consumer)",
      applies(ctx) {
        const stuck = ctx.findings.get("stuckPartitions") as number[];
        return stuck.length > 0 && stuck.length <= 2; // the poison-message pattern
      },
      async run(ctx) {
        const stuck = ctx.findings.get("stuckPartitions") as number[];
        for (const partition of stuck) {
          const { offset } = await kafkaAdmin.moveHeadToDeadLetter(GROUP, TOPIC, partition);
          await ctx.log(`Moved partition ${partition} offset ${offset} to dead-letter topic`);
        }
        return "stop";
      },
    },
    {
      id: "scale-out",
      kind: "mitigation",
      description: "All partitions lagging: scale the consumer by 50% (max 12 replicas, one per partition)",
      async run(ctx) {
        if (ctx.findings.get("allLagging") !== true) return "escalate"; // unknown shape of lag
        const current = await deployments.replicas(GROUP);
        const target = Math.min(12, Math.ceil(current * 1.5));
        if (target === current) return "escalate";
        await deployments.scale(GROUP, target);
        await ctx.log(`Scaled from ${current} to ${target} replicas; watch lag for 10 minutes`);
        return "stop";
      },
    },
  ],
};
```

The note "do NOT restart the consumer" encodes the lesson from the incident where a restart made things worse. Because the runbook lives in the service repository, the pull request that changes partition counts or consumer behavior is also where reviewers see the runbook that depends on them. The same steps can be exposed in a chat tool or a command-line interface, so the responder can follow along on a phone.

## When to use

- An alert can fire, and someone who did not build the service may be the one to respond.
- An operational situation recurs: a known failure mode, a certificate rotation, a failover, a data backfill.
- A task is risky or rare enough that people forget the details between occurrences, such as a regional failover or a database restore.
- You want to spread on-call across a larger rotation, including newer engineers, without increasing risk.
- You are on the road to automating a manual procedure and need an agreed specification first.

## When to not use

- As a substitute for fixing the cause. If the same runbook runs every week, the runbook is documenting a bug or toil; automate or eliminate the problem.
- For novel incidents. A runbook cannot anticipate everything; trying to write one for every conceivable failure produces a library nobody can search. Invest in good diagnostics, [Golden Signals](../golden-signals/), and escalation instead.
- When nobody owns or reviews it. An outdated runbook that tells a responder to fail over to a decommissioned region is worse than none.
- As a long narrative. If a responder must read three pages to find the first action, rewrite it.
- For alerts that should not exist. If the runbook's first step is "ignore this unless it lasts an hour", fix the alert instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Shortens time to mitigate for known failure modes | Must be maintained as the system changes, or it becomes dangerous |
| Lets less experienced responders act safely | Can encourage mechanical following of steps when judgment is needed |
| Captures tribal knowledge before people leave | Writing good runbooks takes time from people who are already busy |
| Creates a specification for automation | Large runbook collections become hard to search and trust |
| Makes incident actions consistent and auditable | Responders may stop exploring once the runbook's steps are exhausted |

The central tension is between recipe and understanding. A runbook is most valuable when it is specific enough to follow half-asleep, yet the situations that hurt most are the ones that do not match any recipe. Resolve it by keeping runbooks short and specific for known situations, by always including the "why" alongside the "what" so responders can reason when the steps run out, and by writing a clear escalation point into every runbook so that following it never becomes a reason to delay getting help.

## Implementation notes

- **Link every paging alert to a runbook.** Many teams make a runbook URL a required field for any alert that can page, and treat a missing link as a failing check in alert configuration review.
- **Lead with the first action.** Put impact and the first diagnostic step at the top. Background goes at the bottom.
- **Make commands copy-and-paste ready.** Include exact commands with placeholders clearly marked, and links to prefiltered dashboards and log queries.
- **Mark dangerous steps.** Say which actions are irreversible, which need a second person, and how to roll back.
- **Store runbooks with the code.** Treating them as [Docs as Code](../docs-as-code/) means they are versioned, reviewed, and updated in the same pull request as the change that makes them wrong.
- **Practice them.** A [Game Day](../game-day/) that injects the failure and has someone follow the runbook is the only reliable test that it works.
- **Update after every use.** End each incident review with "what in the runbook was wrong or missing?" The [Blameless Postmortem](../blameless-postmortem/) is the natural place.
- **Automate progressively.** Automate read-only diagnostics first, because they are safe and save the most time. Add confirmed remediations next. Fully automate only actions that are well understood, idempotent, and bounded, and keep a human-readable description of what the automation does.
- **Record a review date.** Flag runbooks not reviewed in six months, and those whose service has changed significantly since.

## Known uses

- Google's SRE teams maintain playbook entries for alerts, as described in the SRE book and in the on-call chapter of the *Site Reliability Workbook*.
- Prometheus Alertmanager deployments commonly attach a `runbook_url` annotation to alerting rules, and the community-maintained kube-prometheus alerts link to published runbooks for each rule.
- AWS Systems Manager Automation runs runbooks (formerly called Automation documents) that perform operational tasks on AWS resources.
- Azure Automation executes PowerShell and Python runbooks for operational tasks and remediation.
- PagerDuty Runbook Automation, based on Rundeck, lets responders run predefined procedures from an incident.

## Related patterns

- [Incident Command](../incident-command/): coordinates people during a major incident; runbooks guide the technical actions within it.
- [Blameless Postmortem](../blameless-postmortem/): finds what went wrong and feeds corrections back into runbooks.
- [Game Day](../game-day/): rehearses failures so runbooks are tested before they are needed.
- [Docs as Code](../docs-as-code/): the way to store, review, and version runbooks alongside the service.
- [Service Level Objective](../service-level-objective/): SLO-based alerts tell the responder how urgent the situation is; the runbook says what to do.
- [Golden Signals](../golden-signals/): the dashboards a runbook's diagnostic steps usually start from.
- [Synthetic Monitoring](../synthetic-monitoring/): failing synthetic checks should link to a runbook just like any other paging alert.
- [Infrastructure as Code](../infrastructure-as-code/): the destination of many runbook steps once they are automated into declarative, reviewed changes.

## References and further reading

- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016. See the introduction on playbooks and mean time to repair, and chapter 11, "Being On-Call". <https://sre.google/sre-book/being-on-call/>
- The same book, chapter 5, "Eliminating Toil". <https://sre.google/sre-book/eliminating-toil/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, and Stephen Thorne (editors), *The Site Reliability Workbook: Practical Ways to Implement SRE*, O'Reilly, 2018, chapter "On-Call". <https://sre.google/workbook/on-call/>
- Atul Gawande, *The Checklist Manifesto: How to Get Things Right*, Metropolitan Books, 2009. <https://www.atulgawande.com/book/the-checklist-manifesto/>
- Thomas A. Limoncelli, Strata R. Chalup, and Christina J. Hogan, *The Practice of Cloud System Administration: Designing and Operating Large Distributed Systems*, Volume 2, Addison-Wesley, 2014.
- Amazon Web Services, "Creating your own runbooks", AWS Systems Manager User Guide. <https://docs.aws.amazon.com/systems-manager/latest/userguide/automation-documents.html>
- Microsoft, "Azure Automation runbook types". <https://learn.microsoft.com/en-us/azure/automation/automation-runbook-types>
- PagerDuty, "PagerDuty Incident Response" documentation. <https://response.pagerduty.com/>
- Wikipedia, "Runbook". <https://en.wikipedia.org/wiki/Runbook>
