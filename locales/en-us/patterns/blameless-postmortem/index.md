---
title: Blameless Postmortem
slug: blameless-postmortem
category: devops
kind: pattern
summary: After an incident, write up what happened and why it made sense at the time, focusing on systems and conditions rather than on who to blame, and turn the lessons into tracked actions.
aliases:
  - Blameless Post-Incident Review
  - Post-Incident Review
  - Learning Review
tags:
  - incident-management
  - site-reliability-engineering
  - culture
  - learning
related:
  - incident-command
  - game-day
  - runbook
  - error-budget
  - service-level-objective
  - retrospective
  - hero-developer
---

# Blameless Postmortem

## Summary

A blameless postmortem is a written review of an incident that explains what happened, what people knew and did at each moment, and which conditions in the system let the failure happen. It assumes everyone acted reasonably given what they could see, so people can tell the full story without fear of punishment. The output is a shared account of the incident plus a short list of owned, tracked actions that make the next incident less likely or less harmful.

## Also known as

Blameless Post-Incident Review, Post-Incident Review (PIR), Learning Review, Incident Retrospective. Some organizations avoid the word "postmortem" because nobody died; the practice is the same.

## Intent

Learn as much as possible from each failure by making it safe for the people closest to it to share exactly what they saw, thought, and did, then convert that understanding into changes to the system rather than reprimands for individuals.

## Problem

At 14:05 on a Tuesday, an engineer runs a database migration that adds an index to the `orders` table. The migration tool runs it without the "concurrently" option, the table locks for eleven minutes, and checkout fails for every customer. Revenue is lost, social media notices, and an executive asks "who did this?"

The obvious answer is the engineer who ran the migration. You could write "human error" in the report, tell them to be more careful, and move on. But notice what that leaves untouched: the migration tool that defaults to a locking index build, the code review that did not catch it, the staging database with a hundred rows where the lock took milliseconds, the missing alert on lock wait time, and the deploy pipeline that ran schema changes during peak traffic. The next engineer, equally careful, will hit the same trap.

Worse, everyone watching learns a lesson you did not intend: when something breaks, keep quiet. The next time someone notices they deployed something odd, they will hesitate to say so in the incident channel, and the outage will last longer. Over time, the organization gets less information about its failures exactly when it needs more. This is the core problem the pattern addresses: blame feels like accountability, yet it destroys the information flow that real accountability depends on.

## Context and forces

- **Complex systems fail in complex ways.** Most significant incidents have several contributing factors that lined up, as in the [Swiss cheese model](https://en.wikipedia.org/wiki/Swiss_cheese_model). A single "root cause" is usually a simplification.
- **[Hindsight bias](https://en.wikipedia.org/wiki/Hindsight_bias) is powerful.** After the fact, the right action looks obvious. At the time, with partial information and alerts firing, it was not.
- **People hide what is punished.** If admitting a mistake costs you your bonus, you will admit fewer mistakes.
- **Accountability still matters.** Customers, regulators, and leaders want to know that someone owns the fix. Blamelessness cannot mean nobody is responsible for anything.
- **Writing takes time.** A thorough review competes with feature work, and teams under pressure skip it.
- **Action items rot.** A review that produces twenty vague action items, none of them tracked, changes nothing and teaches people that reviews are theater.

## Solution

Treat every significant incident as a chance to learn about the system, and run a structured, written review under explicit blameless ground rules. The idea comes from safety-critical fields such as aviation and healthcare, where a [just culture](https://en.wikipedia.org/wiki/Just_culture) separates honest mistakes, which are treated as signals about the system, from reckless or malicious behavior, which is rare and handled separately. John Allspaw's 2012 Etsy post brought the idea into web operations, and Google's *Site Reliability Engineering* book made it standard practice.

The core moves are:

1. **Trigger on clear criteria.** Decide in advance what requires a review: user-visible downtime above a threshold, data loss, a page to the on-call engineer that needed intervention, a large [Error Budget](../error-budget/) burn, or any incident someone asks to review.
2. **Build the timeline first.** Reconstruct events from chat logs, alerts, deploy history, and dashboards before anyone offers opinions. Record what each person knew at each moment.
3. **Ask "how" and "what", not "who" and "why didn't you".** "What made running the migration at 14:05 look safe?" yields information. "Why didn't you check?" yields defensiveness.
4. **Identify contributing factors, plural.** Look at tooling, defaults, monitoring, documentation, staffing, and incentives. Replace "human error" with the conditions that made the error easy and its effect large.
5. **Agree on a small number of owned actions.** Each action has one owner, a priority, and a due date, and lives in the same tracker as product work.
6. **Review and publish.** A senior reviewer checks depth and quality, then the document is shared widely. Reading other teams' postmortems is one of the cheapest ways to learn.

The participants are:

- **Author**: usually someone involved in the incident, often the incident commander from [Incident Command](../incident-command/), who drafts the document.
- **Facilitator**: runs the review meeting, enforces blameless language, and keeps the discussion on systems.
- **Responders and stakeholders**: contribute their view of the timeline and review the draft.
- **Action owners**: take responsibility for each follow-up item.
- **Reviewer or approver**: confirms the analysis is sound and the actions address the contributing factors.

## Structure

```mermaid
flowchart LR
    A[Incident resolved] --> B{Meets review criteria?}
    B -- no --> Z[Note in incident log]
    B -- yes --> C[Draft timeline from logs, chat, alerts]
    C --> D[Review meeting with blameless ground rules]
    D --> E[Contributing factors]
    E --> F[Owned, prioritized actions]
    F --> G[Approval and publication]
    G --> H[Actions tracked to completion]
    H --> I[Trends across postmortems]
```

An incident ends and the team checks it against the review criteria. If it qualifies, the author drafts a timeline from objective sources before the meeting, so the discussion starts from facts. The meeting fills in what people knew and why their actions made sense, then extracts contributing factors and a short list of actions. After approval, the document is published, the actions are tracked like any other work, and periodically someone reads across many postmortems to spot recurring themes.

## Example

The useful software here is small: a structured postmortem record, a check that rejects blame-shaped language and untracked actions before publication, and a report on overdue actions. This TypeScript models that tooling for a team that stores postmortems as data alongside its incident tracker.

```typescript
type Severity = "SEV1" | "SEV2" | "SEV3";

interface TimelineEntry {
  at: Date;
  actor: string; // a role, such as "on-call engineer", not a name
  event: string;
  knownAtTheTime?: string;
}

interface ActionItem {
  id: string;
  description: string;
  owner: string;
  kind: "prevent" | "detect" | "mitigate" | "process";
  priority: "P0" | "P1" | "P2";
  dueDate: Date;
  trackerUrl: string;
  done: boolean;
}

interface Postmortem {
  incidentId: string;
  title: string;
  severity: Severity;
  startedAt: Date;
  resolvedAt: Date;
  customerImpact: string;
  timeline: TimelineEntry[];
  contributingFactors: string[];
  whatWentWell: string[];
  actions: ActionItem[];
}

const BLAME_PHRASES: RegExp[] = [
  /human error/i,
  /should have known/i,
  /careless(ly|ness)?/i,
  /failed to/i,
  /why didn'?t (he|she|they|you)/i,
];

export interface ReviewFinding {
  field: string;
  message: string;
}

export function reviewDraft(pm: Postmortem, now = new Date()): ReviewFinding[] {
  const findings: ReviewFinding[] = [];
  const prose: [string, string][] = [
    ["customerImpact", pm.customerImpact],
    ...pm.contributingFactors.map((f, i): [string, string] => [`contributingFactors[${i}]`, f]),
    ...pm.timeline.map((t, i): [string, string] => [`timeline[${i}]`, t.event]),
  ];

  for (const [field, text] of prose) {
    for (const phrase of BLAME_PHRASES) {
      if (phrase.test(text)) {
        findings.push({ field, message: `Rephrase "${text.match(phrase)?.[0]}" as a condition in the system.` });
      }
    }
  }

  if (pm.timeline.length < 3) {
    findings.push({ field: "timeline", message: "Timeline is too thin to support the analysis." });
  }
  if (pm.contributingFactors.length < 2) {
    findings.push({ field: "contributingFactors", message: "Look for more than one contributing factor." });
  }
  if (pm.actions.length === 0) {
    findings.push({ field: "actions", message: "A postmortem with no actions needs an explicit justification." });
  }
  if (pm.actions.length > 8) {
    findings.push({ field: "actions", message: "Too many actions; keep the ones you will actually do." });
  }
  for (const a of pm.actions) {
    if (!a.owner.trim()) findings.push({ field: `actions.${a.id}`, message: "Every action needs one owner." });
    if (!a.trackerUrl.startsWith("https://")) {
      findings.push({ field: `actions.${a.id}`, message: "Link the action to the work tracker." });
    }
    if (a.dueDate <= now) findings.push({ field: `actions.${a.id}`, message: "Due date is already in the past." });
  }
  return findings;
}

export function overdueActions(all: Postmortem[], now = new Date()): Array<ActionItem & { incidentId: string }> {
  return all
    .flatMap((pm) => pm.actions.map((a) => ({ ...a, incidentId: pm.incidentId })))
    .filter((a) => !a.done && a.dueDate < now)
    .sort((a, b) => a.priority.localeCompare(b.priority) || a.dueDate.getTime() - b.dueDate.getTime());
}

// Usage
const draft: Postmortem = {
  incidentId: "INC-2291",
  title: "Checkout unavailable for 11 minutes during index migration",
  severity: "SEV1",
  startedAt: new Date("2026-03-10T14:05:00Z"),
  resolvedAt: new Date("2026-03-10T14:16:00Z"),
  customerImpact: "All checkout attempts failed with HTTP 503 for 11 minutes.",
  timeline: [
    { at: new Date("2026-03-10T14:05:00Z"), actor: "deploy pipeline", event: "Migration 0142 started on orders table." },
    {
      at: new Date("2026-03-10T14:07:00Z"),
      actor: "on-call engineer",
      event: "Paged for checkout error rate above 5%.",
      knownAtTheTime: "Dashboards showed database CPU normal; lock waits were not graphed.",
    },
    { at: new Date("2026-03-10T14:16:00Z"), actor: "database", event: "Index build finished and the lock released." },
  ],
  contributingFactors: [
    "Migration tool builds indexes with a table lock unless told otherwise.",
    "Staging data is too small for lock duration to show up.",
    "No alert or dashboard for lock wait time.",
    "Schema migrations run automatically during peak hours.",
  ],
  whatWentWell: ["Page fired within two minutes.", "Status page updated within five minutes."],
  actions: [
    {
      id: "A1",
      description: "Make non-locking index builds the default in the migration linter.",
      owner: "platform-team",
      kind: "prevent",
      priority: "P0",
      dueDate: new Date("2026-03-24T00:00:00Z"),
      trackerUrl: "https://tracker.example.com/PLAT-881",
      done: false,
    },
    {
      id: "A2",
      description: "Graph and alert on lock wait time for the orders database.",
      owner: "data-platform",
      kind: "detect",
      priority: "P1",
      dueDate: new Date("2026-03-31T00:00:00Z"),
      trackerUrl: "https://tracker.example.com/DATA-412",
      done: false,
    },
  ],
};

const findings = reviewDraft(draft, new Date("2026-03-11T09:00:00Z"));
console.log(findings.length === 0 ? "Ready for review" : findings);
```

Notice what the code encodes. The timeline uses roles, not names, and has a field for what was known at the time, which pushes authors to describe the situation from inside it. The linter nudges authors away from "human error" and "failed to" toward conditions. The action checks enforce one owner and a tracker link, because untracked actions are the most common way postmortems fail to change anything. A tool cannot make a culture blameless, but it can make the blameless format the easy path.

## When to use

- After any incident with user-visible impact, data loss, or a security exposure.
- After a near miss that would have been serious, such as a bad config caught by luck seconds before rollout.
- When an incident consumed a large share of the error budget for a [Service Level Objective](../service-level-objective/).
- When the same kind of incident has happened more than once and you want to understand the pattern.
- After a [Game Day](../game-day/) that revealed surprising behavior, using the same format to capture lessons.

## When to not use

- For trivial, well-understood alerts that a [Runbook](../runbook/) already handles; log them and look at trends instead of writing a document per alert.
- When there is evidence of deliberate sabotage or malicious behavior; that is a security or HR investigation with different rules, and calling it blameless would be dishonest.
- As a performance review substitute. If managers read postmortems to grade people, the format is already broken.
- When leadership will not honor the blameless promise. A fake blameless process is worse than none, because it teaches people that candor is a trap.

## Trade-offs

| Pros | Cons |
| --- | --- |
| People share what really happened, so the analysis is more accurate. | Takes real time from responders and reviewers after each incident. |
| Fixes target systems and defaults, which protects everyone, not just the person involved. | Can drift into blaming "the system" vaguely, with no concrete action. |
| Builds a searchable library of failure knowledge across teams. | Requires sustained leadership support; one public reprimand undoes years of trust. |
| Reduces fear, which shortens future incidents because people speak up sooner. | Action items compete with roadmap work and often go stale without tracking. |
| Shared documents spread lessons beyond the team that had the incident. | Writing well about complex incidents is a skill many engineers lack at first. |

The central tension is between accountability and candor. Organizations need to show that someone owns the outcome, and the instinctive way to do that is to name a culprit. The blameless approach moves accountability from "who caused it" to "who owns making it better", and from individuals to the system. That only works if leaders visibly protect people who report their own mistakes. The document format is the easy part; the trust behind it is what you are really building.

## Implementation notes

- **Write it soon.** Draft within a few days, while chat history and memories are fresh. Schedule the review meeting when the incident closes.
- **Use a template.** A consistent shape (summary, impact, timeline, contributing factors, what went well, what was lucky, actions) makes postmortems faster to write and easier to compare.
- **Include "where we got lucky".** Luck that limited the damage is a hidden contributing factor; it will not be there next time.
- **Be careful with the [five whys](https://en.wikipedia.org/wiki/Five_whys).** Asking "why" repeatedly can help, but a single chain tends to end at a person. Branch into several chains, and prefer "how" questions.
- **Distinguish [root cause analysis](https://en.wikipedia.org/wiki/Root_cause_analysis) from learning.** Many practitioners now avoid the phrase "root cause" because it implies one cause. "Contributing factors" is more honest.
- **Track actions like product work.** Put them in the main tracker with priorities. Review overdue postmortem actions in a regular operations meeting.
- **Read across postmortems.** Quarterly, look for themes such as config changes, certificate expiry, or missing alerts. That is where the biggest investments come from.
- **Celebrate good postmortems.** Some teams feature a "postmortem of the month". Rewarding candor is how the culture spreads.

## Known uses

- Etsy published John Allspaw's "Blameless PostMortems and a Just Culture" in 2012 and built its operations culture around it.
- Google's SRE practice requires postmortems for incidents meeting defined criteria and describes the process in chapter 15 of *Site Reliability Engineering*.
- PagerDuty publishes its internal postmortem process and templates as an open guide.
- Atlassian's Incident Management Handbook describes blameless postmortems as a required step after major incidents.
- Many companies publish public, blameless incident reports for major outages, a practice that also builds customer trust.

## Related patterns

- [Incident Command](../incident-command/): coordinates the response during the incident; the postmortem learns from it afterward.
- [Game Day](../game-day/): rehearses failures on purpose; its findings are written up the same blameless way.
- [Runbook](../runbook/): a common output of a postmortem is a new or improved runbook.
- [Error Budget](../error-budget/): budget burn is a common trigger for a review and a way to prioritize its actions.
- [Service Level Objective](../service-level-objective/): defines what "user-visible impact" means for review criteria.
- [Retrospective](../retrospective/): the team-process cousin; a retrospective reviews how a team worked over an iteration, a postmortem reviews one incident in depth.
- [Hero Developer](../hero-developer/): the anti-pattern that blame cultures encourage, where one person quietly patches everything and the system never improves.

## References and further reading

- John Allspaw, "Blameless PostMortems and a Just Culture", Etsy Code as Craft, 2012. <https://www.etsy.com/codeascraft/blameless-postmortems>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 15, "Postmortem Culture: Learning from Failure". <https://sre.google/sre-book/postmortem-culture/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, and Stephen Thorne (editors), *The Site Reliability Workbook*, O'Reilly, 2018, chapter 10, "Postmortem Culture: Learning from Failure". <https://sre.google/workbook/postmortem-culture/>
- Sidney Dekker, *The Field Guide to Understanding 'Human Error'*, 3rd edition, CRC Press, 2014. <https://www.routledge.com/The-Field-Guide-to-Understanding-Human-Error/Dekker/p/book/9781472439055>
- PagerDuty, "Postmortem Best Practices" (PagerDuty Postmortem Documentation). <https://docs.pagerduty.com/ops-guides/postmortem-best-practices>
- Atlassian, "Blameless postmortems", Incident Management guides. <https://www.atlassian.com/incident-management/postmortem/blameless>
- Jesse Robbins, Kripa Krishnan, John Allspaw, and Tom Limoncelli, "Resilience Engineering: Learning to Embrace Failure", ACM Queue, volume 10, issue 9, 2012. <https://queue.acm.org/detail.cfm?id=2371297>
- Wikipedia, "Just culture". <https://en.wikipedia.org/wiki/Just_culture>
- Wikipedia, "Postmortem documentation". <https://en.wikipedia.org/wiki/Postmortem_documentation>
