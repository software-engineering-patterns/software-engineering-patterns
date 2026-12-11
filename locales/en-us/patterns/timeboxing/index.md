---
title: Timeboxing
slug: timeboxing
category: organizational
kind: pattern
summary: Fix the time allowed for an activity in advance, never extend it, and let the scope of what gets done flex to fit.
aliases:
  - Timebox
  - Time-boxing
  - Fixed Time, Variable Scope
tags:
  - agile
  - scrum
  - planning
  - scope-management
related:
  - spike
  - work-in-progress-limit
  - definition-of-done
  - sustainable-pace
  - retrospective
  - daily-stand-up
  - death-march
  - timeout
---

# Timeboxing

## Summary

Timeboxing allocates a fixed, maximum amount of time to an activity and treats that limit as immovable. When the time runs out, the activity stops, and whatever is finished is what you get; unfinished work goes back to be reprioritized. By fixing time and letting scope vary, teams turn open-ended work into a steady rhythm of decisions and deliveries.

## Also known as

Timebox, time-boxing, fixed time and variable scope. Barry Boehm and Richard Turner call the planning approach "schedule as independent variable" (SAIV). At the personal scale, the [Pomodoro Technique](https://en.wikipedia.org/wiki/Pomodoro_Technique) is a form of timeboxing.

## Intent

Bound the cost of an activity, force early prioritization of what matters most, and create a regular point at which the team inspects results and decides what to do next, rather than letting work expand indefinitely.

## Problem

A team is building a new returns flow for an e-commerce site. The plan lists twelve features. Nobody has fixed a date, only a target: "when it's ready". Three months in, nine features are "mostly done", none has shipped, and each week brings a new edge case. The weekly planning meeting regularly runs two hours because every discussion is allowed to run to completion. A developer has spent eleven days "investigating" a label-printing library.

This is [Parkinson's law](https://en.wikipedia.org/wiki/Parkinson%27s_law) in action: work expands to fill the time available for its completion. Without a fixed end, there is no forcing function to choose between features, no natural point to ship something partial, and no cue to stop and ask whether the current approach is working. Every activity is reasonable on its own; the sum is a project that never converges.

The alternative most organizations reach for, a fixed scope with a fixed date, fails differently. When the date approaches and scope remains, people work overtime, cut quality silently, or both. Adding people late tends to make things worse, as Fred Brooks observed in [The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month).

## Context and forces

- **Estimates are uncertain.** You rarely know in advance exactly how long work will take, so a fixed scope and a fixed date cannot both be honored.
- **Time is the only resource you cannot recover.** Money and scope can be renegotiated; a missed quarter cannot.
- **Feedback needs a cadence.** Stakeholders, users, and the team itself learn best from regular inspection points.
- **Prioritization is uncomfortable.** Without a constraint, teams avoid choosing what not to do.
- **Quality should not be the variable.** If something must give, it should be scope, not testing or code health.
- **People need predictability.** A known rhythm supports [Sustainable Pace](../sustainable-pace/); endless crunches do not.

## Solution

Choose a duration, commit to it before starting, and end the activity when the time is up regardless of how much is done. The [project management triangle](https://en.wikipedia.org/wiki/Project_management_triangle) says that time, cost, and scope trade off against each other. Timeboxing fixes time (and usually cost, because the team is fixed), which leaves scope as the variable. That only works if the work is ordered by value, so that the items that fall off the end are the least important.

The participants are:

- **The timebox**: a fixed interval with a clear start and end, such as a two-week iteration, a one-day [Spike](../spike/), or a fifteen-minute meeting.
- **A prioritized scope**: an ordered list of work, often classified with the [MoSCoW method](https://en.wikipedia.org/wiki/MoSCoW_method) (must have, should have, could have, won't have this time), so that the essentials fit comfortably and lower priorities absorb the uncertainty.
- **A goal**: one sentence stating what the timebox is for, which guides trade-offs within it.
- **A quality bar**: typically the [Definition of Done](../definition-of-done/), which stays fixed while scope flexes.
- **The end-of-box review**: an inspection of what was done, after which unfinished items return to the backlog to be reprioritized, not automatically carried over.

The [Scrum](https://en.wikipedia.org/wiki/Scrum_(project_management)) framework is built on timeboxes. The 2020 Scrum Guide describes Sprints as fixed-length events of one month or less, timeboxes Sprint Planning to a maximum of eight hours for a one-month Sprint, the Sprint Review to four hours, and the Sprint Retrospective to three hours, with shorter limits for shorter Sprints, and makes the Daily Scrum a fifteen-minute event. The Dynamic Systems Development Method (DSDM) pairs timeboxes with MoSCoW priorities. Basecamp's *Shape Up* uses six-week cycles with a fixed "appetite" in place of an estimate.

### How it differs from its neighbors

Timeboxing limits *how long* you work on something. A [Work-in-Progress Limit](../work-in-progress-limit/) limits *how many* things you work on at once. The two combine well, and Kanban teams often use WIP limits without iterations at all. A [Timeout](../timeout/) is the runtime cousin: a program abandons a call after a fixed delay. Timeboxing applies the same idea to human work. A [Death March](../death-march/) is what happens when a deadline is fixed but scope is not allowed to move; a timebox avoids it precisely by letting scope give way.

## Structure

```mermaid
flowchart LR
    B[Ordered backlog] --> P[Plan: fit musts within capacity, add shoulds and coulds]
    P --> W[Work within the box]
    W --> E{Time is up}
    E --> D[Done items: release or demo]
    E --> U[Unfinished items: back to backlog]
    D --> R[Review and retrospective]
    U --> B
    R --> B
```

Planning draws from the ordered backlog and fills the box so that must-haves take a fraction of capacity, leaving room for estimation error. Work proceeds until the end time, not until the plan is complete. At the boundary, finished items ship or are demonstrated, unfinished ones return to the backlog where they compete afresh with everything else, and the [Retrospective](../retrospective/) feeds lessons into the next plan.

## Example

This TypeScript models a delivery team's two-week timebox. Planning fits work against capacity using MoSCoW priorities, with a rule that must-haves may consume at most 60% of capacity. Closing the box never extends it; it partitions the work and returns the rest.

```typescript
type Priority = "must" | "should" | "could";

interface WorkItem {
  id: string;
  title: string;
  priority: Priority;
  estimateDays: number;
  status: "todo" | "in-progress" | "done";
}

interface Timebox {
  goal: string;
  startsOn: Date;
  endsOn: Date;
  capacityDays: number;
  items: WorkItem[];
}

const MUST_SHARE_LIMIT = 0.6;
const rank: Record<Priority, number> = { must: 0, should: 1, could: 2 };

export function planTimebox(
  goal: string,
  startsOn: Date,
  lengthDays: number,
  capacityDays: number,
  backlog: readonly WorkItem[],
): { timebox: Timebox; deferred: WorkItem[] } {
  const ordered = [...backlog].sort((a, b) => rank[a.priority] - rank[b.priority]);
  const mustDays = ordered.filter((i) => i.priority === "must").reduce((s, i) => s + i.estimateDays, 0);
  if (mustDays > capacityDays * MUST_SHARE_LIMIT) {
    throw new Error(
      `Must-haves need ${mustDays} days but only ${capacityDays * MUST_SHARE_LIMIT} fit safely; cut scope, not time.`,
    );
  }

  const items: WorkItem[] = [];
  const deferred: WorkItem[] = [];
  let used = 0;
  for (const item of ordered) {
    if (used + item.estimateDays <= capacityDays) {
      items.push({ ...item, status: "todo" });
      used += item.estimateDays;
    } else {
      deferred.push(item);
    }
  }

  const endsOn = new Date(startsOn);
  endsOn.setDate(endsOn.getDate() + lengthDays);
  return { timebox: { goal, startsOn, endsOn, capacityDays, items }, deferred };
}

export interface TimeboxOutcome {
  goal: string;
  delivered: WorkItem[];
  returnedToBacklog: WorkItem[];
  goalMet: boolean;
}

export function closeTimebox(box: Timebox, now: Date): TimeboxOutcome {
  if (now < box.endsOn) throw new Error("A timebox closes at its end time, not when the plan is finished.");
  const delivered = box.items.filter((i) => i.status === "done");
  // Unfinished work is not carried over automatically; it is reprioritized with everything else.
  const returnedToBacklog = box.items
    .filter((i) => i.status !== "done")
    .map((i) => ({ ...i, status: "todo" as const }));
  const goalMet = box.items.filter((i) => i.priority === "must").every((i) => i.status === "done");
  return { goal: box.goal, delivered, returnedToBacklog, goalMet };
}
```

Here it is used for the returns flow. The team has 16 developer-days of capacity over the two weeks, after allowing for a public holiday and on-call duty.

```typescript
const backlog: WorkItem[] = [
  { id: "RET-1", title: "Start a return from order history", priority: "must", estimateDays: 4, status: "todo" },
  { id: "RET-2", title: "Generate prepaid return label", priority: "must", estimateDays: 5, status: "todo" },
  { id: "RET-3", title: "Email return confirmation", priority: "should", estimateDays: 2, status: "todo" },
  { id: "RET-4", title: "Refund to original payment method", priority: "should", estimateDays: 4, status: "todo" },
  { id: "RET-5", title: "Choose drop-off point on a map", priority: "could", estimateDays: 3, status: "todo" },
];

const { timebox, deferred } = planTimebox(
  "Customers can start a return and print a label without contacting support",
  new Date("2026-11-30"),
  14,
  16,
  backlog,
);
console.log(timebox.items.map((i) => i.id), deferred.map((i) => i.id));
// [ 'RET-1', 'RET-2', 'RET-3', 'RET-4' ] [ 'RET-5' ]

// Two weeks later: the label vendor's sandbox was down for two days, so the refund work did not finish.
for (const item of timebox.items) item.status = item.id === "RET-4" ? "in-progress" : "done";

const outcome = closeTimebox(timebox, new Date("2026-12-14"));
console.log(outcome.goalMet, outcome.returnedToBacklog.map((i) => i.id));
// true [ 'RET-4' ]
```

The goal was met because the must-haves fit with room to spare. The refund work returns to the backlog, where the product owner may rank it first next time, or decide that the drop-off map now matters more. Nobody extended the box by "just two more days", and nobody skipped tests to squeeze the refund in.

## When to use

- The work is open ended (research, design, exploration) and could expand without limit.
- You need a regular cadence for planning, review, and stakeholder feedback, such as iterations or release trains.
- Meetings habitually overrun or drift: set a timebox and an agenda.
- A team struggles to prioritize; a fixed boundary forces the conversation about what matters most.
- Personal focus work, where a short timebox helps you start and stop deliberately.

## When to not use

- The scope is truly fixed and indivisible, for example a regulatory change that is useless unless complete. Timebox the steps if you like, but be honest that the deliverable is scope-driven.
- Work arrives continuously and unpredictably, such as operations or support. A pull system with [Work-in-Progress Limits](../work-in-progress-limit/) usually fits better than iterations.
- The box is so short that the overhead of planning and reviewing dominates the work.
- Leadership will treat every timebox as a promise of full scope. Then the box becomes a [Death March](../death-march/) with a schedule.
- Activities where stopping midway is unsafe, such as an incident response or a database migration in progress. Use checkpoints instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Caps the cost of any activity, including research | Some valuable work is cut off before it is finished |
| Forces prioritization and early delivery of the most important items | Encourages splitting work, which costs effort and can be artificial |
| Creates a predictable rhythm for feedback and planning | End-of-box pressure can tempt teams to cut quality instead of scope |
| Makes slippage visible early, at each boundary | Iteration boundaries add planning and review overhead |
| Supports sustainable pace by replacing open-ended crunch | Fixed boxes can fit poorly with flow-based, interrupt-driven work |

The central tension is between respecting the box and finishing the thing. Extending a timebox once feels harmless, but it destroys the box's value: if the end can move, it no longer forces any decision. On the other hand, cutting scope hard can leave half-built features scattered across iterations. The resolution lies in what you put in the box: order work by value, keep must-haves well below capacity, split items small enough to finish, and hold quality constant through a shared [Definition of Done](../definition-of-done/). Then the box can stay fixed without the work becoming fragmented.

## Implementation notes

- **Decide the length before you start, and keep it constant.** Consistent iteration length makes throughput comparable over time.
- **State a goal.** A goal lets the team make sensible trade-offs within the box when surprises happen.
- **Keep must-haves below capacity.** DSDM guidance commonly keeps must-haves to around 60% of effort; the exact figure matters less than having slack.
- **Do not auto-carry unfinished work.** Return it to the backlog and reprioritize; circumstances changed during the box.
- **Hold quality fixed.** Never let "the box is ending" become a reason to skip tests or review.
- **Use visible clocks for meetings.** A stand-up timebox works only if someone watches the time, as in the [Daily Stand-Up](../daily-stand-up/).
- **Timebox research explicitly.** Every [Spike](../spike/) should have a box agreed before it starts.

## Related patterns

- [Spike](../spike/): a timeboxed experiment; the box is what keeps it from becoming a project.
- [Work-in-Progress Limit](../work-in-progress-limit/): limits concurrency rather than duration; complementary.
- [Definition of Done](../definition-of-done/): the fixed quality bar that keeps scope, not quality, as the variable.
- [Sustainable Pace](../sustainable-pace/): timeboxes support it by replacing open-ended crunch with rhythm.
- [Retrospective](../retrospective/) and [Daily Stand-Up](../daily-stand-up/): timeboxed events in most agile cadences.
- [Death March](../death-march/): the result of fixing time and scope together.
- [Timeout](../timeout/): the same idea applied to a single remote call at run time.

## References and further reading

- Ken Schwaber and Jeff Sutherland, *The Scrum Guide*, 2020. <https://scrumguides.org/scrum-guide.html>
- Barry Boehm and Richard Turner, *Balancing Agility and Discipline: A Guide for the Perplexed*, Addison-Wesley, 2004. Discusses schedule as independent variable.
- Ryan Singer, *Shape Up: Stop Running in Circles and Ship Work that Matters*, Basecamp, 2019. <https://basecamp.com/shapeup>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Anniversary Edition, Addison-Wesley, 1995.
- C. Northcote Parkinson, *Parkinson's Law, and Other Studies in Administration*, Houghton Mifflin, 1957.
- Francesco Cirillo, *The Pomodoro Technique*, Currency, 2018.
- Agile Alliance, "Timebox", Agile Glossary. <https://agilealliance.org/glossary/timebox/>
- Wikipedia, "Timeboxing". <https://en.wikipedia.org/wiki/Timeboxing>
