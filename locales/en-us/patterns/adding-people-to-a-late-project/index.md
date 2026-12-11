---
title: Adding People to a Late Project
slug: adding-people-to-a-late-project
category: anti-patterns
kind: anti-pattern
summary: Responding to a slipping software schedule by adding developers, which usually makes the project later because of ramp-up, re-partitioning, and communication costs.
aliases:
  - Brooks's law
  - Throwing people at the problem
tags:
  - project-management
  - estimation
  - team-dynamics
  - staffing
related:
  - death-march
  - hero-developer
  - two-pizza-team
  - conways-law
  - timeboxing
  - stream-aligned-team
  - pair-programming
  - second-system-effect
---

# Adding People to a Late Project

## Summary

When a software project falls behind, the reflex is to add developers. Fred Brooks observed that this usually backfires and stated it as [Brooks's law](https://en.wikipedia.org/wiki/Brooks%27s_law): "Adding manpower to a late software project makes it later." New people need training from the people who are already behind, the work must be re-divided, and every extra person adds communication paths. The fix is to change scope, dates, or the plan, and to add people only early, for work that genuinely splits.

## Also known as

Brooks's law, from Chapter 2 of *[The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month)*. Informally: "throwing people at the problem", "nine women can't make a baby in one month" (a popular paraphrase of Brooks's point that some tasks cannot be partitioned), or the "mythical man-month" itself, meaning the false assumption that people and months are interchangeable.

## Symptoms

- **Headcount is the only lever discussed.** The status meeting moves straight from "we are six weeks behind" to "how many contractors can we get?"
- **Velocity drops right after the new people arrive.** The original team spends its days answering questions, reviewing unfamiliar code, and explaining design decisions.
- **Work is split along arbitrary lines.** To keep newcomers busy, tasks are carved out that are tightly coupled to in-flight work, so merges and integration get harder.
- **Meetings multiply.** More people means more stand-ups, more syncs between sub-teams, and more status reporting.
- **The plan still assumes linear scaling.** The revised estimate divides remaining effort by the new headcount.

## Causes

- **The man-month fallacy.** Brooks's central point: people and months are interchangeable only for work that can be partitioned with no communication between workers. Software is mostly not like that.
- **Visible action under pressure.** Hiring or reassigning people is a decision a manager can make today and report upward. Cutting scope requires harder conversations with stakeholders.
- **Underestimated ramp-up.** Even experienced developers need weeks to learn a domain, codebase, toolchain, and team conventions before they produce more than they consume.
- **Ignoring communication overhead.** With *n* people, the number of possible pairwise channels is n(n-1)/2. Going from 5 to 10 people takes you from 10 channels to 45.
- **Optimistic original estimates.** Projects become late because the estimate was wrong. The same estimating habits then produce an equally optimistic recovery plan, a case of the [planning fallacy](https://en.wikipedia.org/wiki/Planning_fallacy).

## Consequences

- **The project gets later.** Productivity falls during ramp-up, and if the deadline is near, the newcomers never repay their onboarding cost.
- **Quality falls.** Unfamiliar developers working on coupled code introduce defects, and the experienced developers are too busy mentoring to review carefully.
- **The original team burns out.** Teaching, reviewing, and delivering at once pushes the core team toward a [Death March](../death-march/).
- **Hero dependence grows.** The few people who understand the system become bottlenecks for every question, the pattern described in [Hero Developer](../hero-developer/).
- **Bloated structure persists.** Teams sized for a crisis rarely shrink afterward, and by [Conway's Law](../conways-law/) the system's design starts mirroring the hastily formed sub-teams.

## Example

A delivery manager has twelve weeks left on a warehouse management release and six weeks of slippage. The spreadsheet answer is to double the team from four to eight. A simple model makes the hidden costs visible. It is not a precise forecast, but its shape matches Brooks's argument and later simulation studies.

```typescript
interface TeamPlan {
  veterans: number;          // people already productive on the project
  newcomers: number;         // people added at week 0
  remainingWork: number;     // in veteran-weeks of effort
  rampUpWeeks: number;       // weeks until a newcomer is fully productive
  mentoringCost: number;     // fraction of a veteran's week each newcomer consumes while ramping
  overheadPerChannel: number // fraction of a person-week lost per communication channel
}

export function weeksToFinish(plan: TeamPlan, maxWeeks = 104): number {
  let remaining = plan.remainingWork;
  const people = plan.veterans + plan.newcomers;
  const channels = (people * (people - 1)) / 2;

  for (let week = 1; week <= maxWeeks; week++) {
    const ramp = Math.min(1, week / plan.rampUpWeeks);
    const newcomerOutput = plan.newcomers * ramp;
    const mentoring = plan.newcomers * (1 - ramp) * plan.mentoringCost;
    const overhead = channels * plan.overheadPerChannel;
    const output = Math.max(0, plan.veterans - mentoring + newcomerOutput - overhead);
    remaining -= output;
    if (remaining <= 0) return week;
  }
  return Number.POSITIVE_INFINITY;
}

const base = { veterans: 4, remainingWork: 64, rampUpWeeks: 12, mentoringCost: 0.75, overheadPerChannel: 0.05 };
console.log("Stay at 4:", weeksToFinish({ ...base, newcomers: 0 }));  // 18
console.log("Grow to 8:", weeksToFinish({ ...base, newcomers: 4 }));  // 16, not the 9 the spreadsheet promised
console.log("Grow to 12:", weeksToFinish({ ...base, newcomers: 8 })); // 16: overhead eats the extra people
```

The spreadsheet promised that doubling the team would halve the remaining time and bring the release in under the twelve-week deadline. With plausible values for ramp-up on a complex domain, mentoring, and coordination, doubling saves two weeks and still misses the date by four, and tripling the team saves nothing more. Tweak the numbers and the gain can turn negative, which is exactly Brooks's claim for a project that is already late: the newcomers are still a net cost when the deadline arrives. The model also leaves out effects that make things worse in practice, such as the time to repartition work and the extra defects from unfamiliar code.

## Refactored solution

Treat lateness as information about the estimate and the scope, and use the levers that act immediately.

1. **Re-estimate honestly.** If the first milestones slipped, assume the rest of the estimate is optimistic in the same way; Brooks walks through exactly this case in his rescheduling analysis. Do not plan to "make up" the slip.
2. **Cut or defer scope.** Rank the remaining features by value and ship the ones that fit. A smaller release on time is usually worth more than a complete one later.
3. **Move the date.** If scope cannot shrink, say so early and move the date once, with margin, rather than slipping repeatedly.
4. **Remove obstacles for the existing team.** Cancel non-essential meetings, protect focus time, and take operational interrupts off the critical path.
5. **Add people only where work splits cleanly.** A self-contained piece with a clear interface (a data migration script, a reporting export, test automation) can absorb an experienced person with little coupling. Pairing newcomers with veterans, through [Pair Programming](../pair-programming/), speeds ramp-up when you do add someone.

The scope lever is easy to make concrete:

```typescript
interface Feature { id: string; title: string; effortWeeks: number; value: number; mustHave: boolean }

export function planRelease(features: Feature[], capacityWeeks: number) {
  const ranked = [...features].sort((a, b) =>
    Number(b.mustHave) - Number(a.mustHave) || b.value / b.effortWeeks - a.value / a.effortWeeks);

  const included: Feature[] = [];
  const deferred: Feature[] = [];
  let used = 0;
  for (const feature of ranked) {
    if (used + feature.effortWeeks <= capacityWeeks) { included.push(feature); used += feature.effortWeeks; }
    else deferred.push(feature);
  }
  const missingMustHaves = deferred.filter((f) => f.mustHave).map((f) => f.id);
  return { included, deferred, usedWeeks: used, missingMustHaves };
}

// Usage: 4 people x 12 weeks, minus 20% for meetings and support.
const capacity = 4 * 12 * 0.8;
const release = planRelease([
  { id: "WMS-1", title: "Pick-list generation", effortWeeks: 14, value: 10, mustHave: true },
  { id: "WMS-2", title: "Barcode scanning", effortWeeks: 12, value: 9, mustHave: true },
  { id: "WMS-3", title: "Cycle counting", effortWeeks: 10, value: 6, mustHave: false },
  { id: "WMS-4", title: "Custom label designer", effortWeeks: 16, value: 3, mustHave: false },
  { id: "WMS-5", title: "Returns workflow", effortWeeks: 9, value: 7, mustHave: false },
], capacity);

console.log(release.included.map((f) => f.id), release.deferred.map((f) => f.id), release.missingMustHaves);
```

The output gives the conversation with stakeholders a concrete shape: these features ship on the date, these move to the next release, and no must-have is at risk. If `missingMustHaves` is not empty, the honest answer is a new date, and that conversation is better had in week one than in week eleven.

Brooks's law has limits worth knowing. Steve McConnell has pointed out that adding people early in a project, or to work that partitions well, can help; the law bites hardest late in a project and on tightly coupled work. Organizations that grow well do it by adding whole, small teams with clear ownership, as with [Two-Pizza Teams](../two-pizza-team/) and [Stream-Aligned Teams](../stream-aligned-team/), rather than by inflating one team.

## When to use

Adding people to a late project can be a reasonable, deliberate choice when:

- **The added work is genuinely independent**, such as a separate data migration or a new client that only consumes a stable API, and the new people are experienced in that kind of work.
- **The newcomers already know the codebase**, for example engineers returning from another team who built parts of it, so ramp-up is short.
- **The deadline is far enough away** that the ramp-up cost will be repaid with margin.
- **The bottleneck is a narrow, well-defined skill** (accessibility audits, performance profiling, a specific database) that a specialist can apply without joining the whole team's workflow.

## When to not use

- **When the deadline is weeks away.** Ramp-up will not finish in time.
- **When the remaining work is tightly coupled**, such as integration, a core domain model, or a cross-cutting refactor.
- **When the team is already overloaded** with support and meetings; newcomers add to that load first.
- **When the real problem is an unrealistic scope or estimate.** Fix that instead.
- **When the only experts are already the bottleneck.** More people means more questions for the same few people.

## Related patterns

- [Death March](../death-march/): a project pushed on despite impossible constraints; adding people is a common, failed attempt to rescue one.
- [Hero Developer](../hero-developer/): late projects with new people make the experts even more central and overloaded.
- [Two-Pizza Team](../two-pizza-team/): small teams limit communication paths, the cost Brooks's law describes.
- [Stream-Aligned Team](../stream-aligned-team/): scaling by adding teams with clear ownership instead of growing one team.
- [Conway's Law](../conways-law/): hastily formed sub-teams shape the architecture they work on.
- [Timeboxing](../timeboxing/): fixing time and varying scope is the main alternative lever.
- [Pair Programming](../pair-programming/): speeds up onboarding when you do add someone.
- [Second-System Effect](../second-system-effect/): another of Brooks's warnings, often the reason the project was late in the first place.

## References and further reading

- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Addison-Wesley, 1975; Anniversary Edition, 1995. Chapter 2, "The Mythical Man-Month", states Brooks's law; the anniversary edition revisits it. <https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- Wikipedia, "Brooks's law". <https://en.wikipedia.org/wiki/Brooks%27s_law>
- Steve McConnell, *Rapid Development: Taming Wild Software Schedules*, Microsoft Press, 1996. Lists adding people to a late project among its classic mistakes.
- Steve McConnell, "Brooks' Law Repealed?", *IEEE Software*, 1999. Discusses when adding people can and cannot help.
- Tarek Abdel-Hamid and Stuart Madnick, *Software Project Dynamics: An Integrated Approach*, Prentice Hall, 1991. System dynamics models of staffing and schedule, including Brooks's law.
- Tom DeMarco and Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987. On team formation and why teams are not interchangeable parts.
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. On team size, cognitive load, and scaling through team structure. <https://teamtopologies.com/book>
- Wikipedia, "Planning fallacy". <https://en.wikipedia.org/wiki/Planning_fallacy>
