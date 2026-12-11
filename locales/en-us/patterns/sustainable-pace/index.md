---
title: Sustainable Pace
slug: sustainable-pace
category: organizational
kind: pattern
summary: Plan and work at a pace the team could keep up indefinitely, treating regular overtime as a sign of a planning problem rather than a solution to it.
aliases:
  - 40-hour week
  - Energized work
  - Constant pace
tags:
  - agile
  - extreme-programming
  - planning
  - team-health
related:
  - death-march
  - hero-developer
  - work-in-progress-limit
  - timeboxing
  - retrospective
  - adding-people-to-a-late-project
  - developer-experience-survey
  - error-budget
---

# Sustainable Pace

## Summary

Sustainable pace means the team commits only to the work it can finish in normal working hours, week after week, and treats long hours as an exception to be investigated, not a lever to pull. Tired people write more bugs, make worse decisions, and eventually leave, so the fastest long-run pace is a steady one. The practice comes from Extreme Programming, where it began as the "40-hour week".

## Also known as

40-hour week (the original name in the first edition of *Extreme Programming Explained*); energized work (the second edition's name); constant pace (from the Agile Manifesto's principles).

## Intent

Maximize a team's delivery over months and years, not over the next deadline, by keeping workload within the limits that let people think clearly, learn, rest, and stay.

## Problem

A fintech team is three weeks from a launch date announced to the press. The backlog is twice what fits. The director asks for "a final push": evenings and one weekend day until launch. The first week, output visibly rises. The second week, the defect rate climbs; a migration script is run against the wrong database at 11 p.m. and costs a day to undo. The third week, people are irritable, code reviews become rubber stamps, and two engineers are sick. The team ships on time, with a long list of known bugs and a codebase full of shortcuts.

After launch, the "temporary" crunch does not end, because the bugs and shortcuts now need fixing while the next feature is already promised. Within six months, the two most experienced engineers have left. Their replacements need months to become productive. The team's throughput a year later is lower than before the push, and nobody connects the two.

The trap is that overtime produces a visible short-term gain and an invisible long-term loss. Managers see more hours and more commits this week. They do not see the defects, the rework, the lost knowledge, and the attrition that arrive later, attributed to other causes.

## Context and forces

- **Deadlines are real.** Some dates (a regulatory change, a trade show, a contract) cannot move, and teams need some way to meet them.
- **Hours are not output.** Knowledge work depends on concentration and judgment, both of which degrade with fatigue well before people notice.
- **Overtime hides planning errors.** If the plan only works with 60-hour weeks, the plan is wrong, and overtime stops anyone from finding out.
- **Effects are delayed.** Defects, [technical debt](https://en.wikipedia.org/wiki/Technical_debt), and departures show up weeks or months after the long hours that caused them.
- **Heroics are rewarded.** Organizations often praise the person who stayed up all night to fix the outage, which teaches everyone that exhaustion is valued.
- **Individuals differ.** Caregivers, people with health conditions, and people in other time zones pay a higher price for an always-on culture.

## Solution

Make normal working hours the planning constraint, and protect it with explicit practices:

- **Plan to measured capacity, not hope.** Use the team's actual recent throughput (velocity, or completed items per week) to decide how much to commit to. Leave slack for interruptions, support, and learning. Planning to 100% of theoretical hours guarantees overtime.
- **Cut scope, not sleep.** When the work does not fit, negotiate scope or date. The product owner reorders the backlog so the most valuable work is done first, and whatever is left at the deadline is the least valuable.
- **Allow one week of overtime, never two.** Beck's rule in the first edition of *Extreme Programming Explained* was that you can work overtime for one week, but a second consecutive week signals a problem that overtime will not solve.
- **Limit work in progress.** A [Work-in-Progress Limit](../work-in-progress-limit/) stops the team from starting more than it can finish, which is the most common route to everyone being permanently busy and nothing being done.
- **Make overload visible.** Track team-level signals (after-hours pages, weekend deploys, carry-over from iteration to iteration) and discuss them in the [Retrospective](../retrospective/).
- **Spread the load.** Rotate on-call fairly, avoid single points of knowledge, and do not let one [Hero Developer](../hero-developer/) absorb every emergency.

The participants are:

- **The team**: commits to what it can finish and raises the alarm when it is being overloaded.
- **Product owner or manager**: owns scope and date trade-offs, and protects the team from commitments made without it.
- **Leadership**: sets the culture. If leaders praise heroics and send messages at midnight, no policy will survive.
- **Signals**: the data that makes the pace visible, aggregated at team level.

Sustainable pace is not the same as working slowly or avoiding deadlines. A team at a sustainable pace is focused and fast during the day; it just does not borrow tomorrow's energy to look busy today.

## Structure

```mermaid
flowchart TD
    Throughput[Measured throughput] --> Plan[Plan iteration to capacity with slack]
    Plan --> Work[Work in normal hours with WIP limits]
    Work --> Signals[Team-level signals: after-hours work, carry-over, pages]
    Signals --> Check{Overload this iteration?}
    Check -->|no| Throughput
    Check -->|yes, first time| Retro[Name it in the retrospective]
    Retro --> Adjust[Cut scope, move date, fix causes]
    Adjust --> Throughput
    Check -->|yes, two in a row| Escalate[Escalate: the plan is wrong]
    Escalate --> Adjust
```

Planning starts from what the team has actually delivered, not from what it wishes it could deliver. During the iteration, the team works normal hours with limits on work in progress. At the end, team-level signals show whether the pace held. One overloaded iteration is noted and its causes discussed; two in a row mean the plan or the commitments are wrong, and the fix is a scope or date change, not more hours.

## Example

Code cannot make a team rest, but it can make the plan honest and the overload visible. The first module turns measured throughput into a capacity-based commitment with explicit slack. The second computes team-level overload signals from events the team already records, such as pages, deploys, and commits, without singling out individuals.

```typescript
export interface IterationHistory {
  iteration: number;
  committedPoints: number;
  completedPoints: number;
}

export interface CapacityPlan {
  forecastPoints: number;
  commitPoints: number;
  slackPoints: number;
  note: string;
}

export function planCapacity(
  history: IterationHistory[],
  availabilityRatio: number, // e.g. 0.8 when one of five people is on vacation
  slackRatio = 0.2,          // reserved for support, interruptions, and learning
): CapacityPlan {
  const recent = history.slice(-4);
  if (recent.length === 0) throw new Error("Need at least one completed iteration to plan");

  const completed = recent.map((h) => h.completedPoints).sort((a, b) => a - b);
  const median = completed.length % 2 === 1
    ? completed[(completed.length - 1) / 2]
    : (completed[completed.length / 2 - 1] + completed[completed.length / 2]) / 2;

  const forecast = median * availabilityRatio;
  const commit = Math.floor(forecast * (1 - slackRatio));
  const overcommitted = recent.filter((h) => h.completedPoints < h.committedPoints * 0.8).length;

  return {
    forecastPoints: Math.round(forecast),
    commitPoints: commit,
    slackPoints: Math.round(forecast) - commit,
    note: overcommitted >= 2
      ? `Carried over more than 20% in ${overcommitted} of the last ${recent.length} iterations: commit less, not longer hours`
      : "Commitment is within recent capacity",
  };
}
```

The second part looks for work happening outside the team's agreed hours. It uses each event's local time in the team's time zone and reports only aggregates:

```typescript
export interface WorkEvent {
  kind: "page" | "deploy" | "commit";
  at: Date;
}

export interface WorkingHours {
  timeZone: string;   // IANA name, e.g. "America/Chicago"
  startHour: number;  // inclusive, local time
  endHour: number;    // exclusive, local time
  workdays: number[]; // 1 = Monday ... 7 = Sunday
}

const WEEKDAY: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

function isOutsideHours(at: Date, hours: WorkingHours): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: hours.timeZone,
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(at);
  const weekday = WEEKDAY[parts.find((p) => p.type === "weekday")?.value ?? ""];
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  return !hours.workdays.includes(weekday) || hour < hours.startHour || hour >= hours.endHour;
}

export function overloadSignals(events: WorkEvent[], hours: WorkingHours) {
  const byKind = new Map<WorkEvent["kind"], { total: number; outside: number }>();
  for (const e of events) {
    const entry = byKind.get(e.kind) ?? { total: 0, outside: 0 };
    entry.total++;
    if (isOutsideHours(e.at, hours)) entry.outside++;
    byKind.set(e.kind, entry);
  }
  return [...byKind].map(([kind, { total, outside }]) => ({
    kind,
    total,
    outsideHoursShare: total === 0 ? 0 : Math.round((outside / total) * 100) / 100,
  }));
}
```

At iteration planning and in the retrospective, the team looks at both:

```typescript
const plan = planCapacity(
  [
    { iteration: 21, committedPoints: 40, completedPoints: 31 },
    { iteration: 22, committedPoints: 38, completedPoints: 29 },
    { iteration: 23, committedPoints: 34, completedPoints: 32 },
    { iteration: 24, committedPoints: 36, completedPoints: 30 },
  ],
  0.8,
);
console.log(plan);
// { forecastPoints: 24, commitPoints: 19, slackPoints: 5,
//   note: "Carried over more than 20% in 2 of the last 4 iterations: commit less, not longer hours" }

const signals = overloadSignals(
  [
    { kind: "page", at: new Date("2026-03-10T07:45:00Z") },  // 02:45 local
    { kind: "page", at: new Date("2026-03-10T15:10:00Z") },  // 10:10 local
    { kind: "deploy", at: new Date("2026-03-14T17:00:00Z") }, // Saturday
    { kind: "deploy", at: new Date("2026-03-12T16:30:00Z") },
  ],
  { timeZone: "America/Chicago", startHour: 9, endHour: 18, workdays: [1, 2, 3, 4, 5] },
);
console.log(signals);
// [ { kind: "page", total: 2, outsideHoursShare: 0.5 },
//   { kind: "deploy", total: 2, outsideHoursShare: 0.5 } ]
```

The plan is uncomfortable on purpose: the team has been committing to 36 to 40 points and finishing about 30, and with one person away the honest commitment is 19. The difference is the overtime the old plan was silently assuming. Half the pages arriving at night is a reliability problem to fix, perhaps by tightening an [Error Budget](../error-budget/) policy, not a fact of life.

Use signals like these carefully. Aggregate at team level, share them with the team first, and never use them to rank individuals. The moment they become a surveillance tool, people will route around them, and you will lose both the data and the trust.

## When to use

- Always, as the default for any team expected to work together for more than a few weeks.
- When a team regularly carries over unfinished work from one iteration to the next.
- When defect rates, incidents, or attrition are rising and nobody can say why.
- When planning is done by people outside the team and handed down as fixed scope and fixed date.
- When on-call or support load is uneven and a few people absorb most of it.

## When to not use

- There is no case for abandoning the principle, but there are narrow cases for a short, deliberate exception: a genuine emergency such as a security breach or a production outage, handled for days, followed by recovery time.
- A truly fixed, external deadline that matters to the business may justify one week of extra effort, chosen by the team with scope already cut to the bone. If it needs more than that, the plan has failed, and overtime will not save it.
- Do not apply it as a ceiling on what motivated individuals may choose to learn or explore in their own time; the goal is protecting the team's working rhythm, not policing private enthusiasm.
- Do not use it as a reason to avoid commitments or ignore urgency. A sustainable pace is a steady, fast pace, not a slow one.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Higher long-run throughput through fewer defects and less rework | Short-term output looks lower than with overtime |
| Lower attrition preserves knowledge and team cohesion | Requires saying no, or "not by that date", to powerful stakeholders |
| Clear thinking leads to better design and operational decisions | Needs honest measurement, which some organizations resist |
| Overload becomes a visible planning signal instead of a hidden cost | Slack can look like idleness to observers who count hours |
| More inclusive of people with caregiving or health constraints | Some crises genuinely require a burst of extra effort |

The central tension is between visible short-term output and invisible long-term capacity. Overtime is attractive because its benefits show up this week and its costs show up next quarter, in other people's budgets. Sustainable pace asks managers to trust delayed evidence: lower defect rates, steadier delivery, and people who stay. Make that evidence visible with simple team-level measures, and treat every request for "just this once" as a question about scope, not hours.

## Implementation notes

- **Commit from data.** Plan from recent completed work, adjusted for availability, minus slack. If the stakeholder's date does not fit, show the numbers and negotiate scope.
- **Count all the work.** Support, on-call, interviewing, and meetings consume capacity. Plans that count only feature work are always overcommitted.
- **Watch for the [Death March](../death-march/).** A project whose plan assumes sustained overtime from the start is a death march, and adding people late usually makes it worse ([Adding People to a Late Project](../adding-people-to-a-late-project/)).
- **Use [Timeboxing](../timeboxing/).** Fixed iterations with variable scope force the scope conversation early.
- **Make heroics a smell.** When someone saves the day at 2 a.m., thank them, then ask in the [Retrospective](../retrospective/) why the system needed saving.
- **Survey the team.** A periodic [Developer Experience Survey](../developer-experience-survey/) catches fatigue and frustration that metrics miss.
- **Protect recovery.** After an unavoidable crunch, give time back explicitly. A team that never recovers drifts into chronic [occupational burnout](https://en.wikipedia.org/wiki/Occupational_burnout).

## Known uses

- Extreme Programming made the 40-hour week one of its twelve original practices and later reframed it as energized work.
- The Agile Manifesto's principles say that agile processes promote sustainable development and that sponsors, developers, and users should be able to maintain a constant pace indefinitely.
- The video game industry's long history of "crunch", documented widely in the press and on [Wikipedia](https://en.wikipedia.org/wiki/Crunch_(video_games)), serves as a cautionary counterexample.
- The DORA research program, summarized in *Accelerate*, reports that practices associated with high delivery performance are also associated with less burnout.

## Related patterns

- [Death March](../death-march/): the anti-pattern of planning a project around sustained overtime.
- [Hero Developer](../hero-developer/): the anti-pattern in which one person's long hours hide systemic problems.
- [Work-in-Progress Limit](../work-in-progress-limit/): limits concurrent work so the team finishes instead of juggling.
- [Timeboxing](../timeboxing/): fixes time and varies scope, the core move of sustainable planning.
- [Retrospective](../retrospective/): where the team regularly checks whether its pace is holding.
- [Adding People to a Late Project](../adding-people-to-a-late-project/): the other tempting non-solution to an overcommitted plan.
- [Error Budget](../error-budget/): limits operational toil and paging load, a common hidden source of overtime.
- [Developer Experience Survey](../developer-experience-survey/): measures fatigue and friction directly.

## References and further reading

- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999. Introduces the 40-hour week practice.
- Kent Beck and Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2nd edition, Addison-Wesley, 2004. Reframes it as energized work.
- Kent Beck et al., "Principles behind the Agile Manifesto", 2001. <https://agilemanifesto.org/principles.html>
- Tom DeMarco and Timothy Lister, *Peopleware: Productive Projects and Teams*, 3rd edition, Addison-Wesley, 2013.
- Tom DeMarco, *Slack: Getting Past Burnout, Busywork, and the Myth of Total Efficiency*, Broadway Books, 2001.
- Edward Yourdon, *Death March*, 2nd edition, Prentice Hall, 2003.
- Nicole Forsgren, Jez Humble, and Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- Wikipedia, "Extreme programming practices". <https://en.wikipedia.org/wiki/Extreme_programming_practices>
