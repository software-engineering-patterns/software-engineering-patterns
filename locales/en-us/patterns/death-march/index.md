---
title: Death March
slug: death-march
category: anti-patterns
kind: anti-pattern
summary: A project everyone can see is doomed keeps marching toward an impossible deadline, held together by overtime instead of a plan.
aliases:
  - Mission Impossible Project
  - Crunch
tags:
  - project-management
  - estimation
  - sustainable-pace
  - team-health
  - scheduling
related:
  - sustainable-pace
  - adding-people-to-a-late-project
  - hero-developer
  - timeboxing
  - minimum-viable-product
  - work-in-progress-limit
  - big-bang-rewrite
  - mushroom-management
---

# Death March

## Summary

A death march is a project whose schedule, budget, staffing, or scope is so far out of line with reality that the people working on it know it will fail, yet it continues anyway. Instead of renegotiating the plan, the organization asks for more hours: evenings, weekends, canceled vacations. The project either ships late and broken or collapses, and it usually takes a good part of the team with it.

## Also known as

Edward Yourdon named and popularized the term in *Death March* (1997), which remains the standard treatment. The games industry calls the same dynamic "crunch" or [crunch time](https://en.wikipedia.org/wiki/Crunch_(video_games)). You will also hear "mission impossible project", "a march to the sea", or simply "the project that ate last year".

## Symptoms

Death marches rarely announce themselves. These signs, in combination, are the warning:

- **The deadline came before the plan.** A date was fixed by a sales promise, a trade show, a regulator, or an executive, and the estimate was then worked backward to fit it. Nobody can point to a forecast that produced the date.
- **The numbers are wildly off.** Yourdon's working definition is a project whose parameters exceed normal by 50 percent or more: half the time a sensible estimate needs, half the staff, half the budget, or double the features or performance targets.
- **Overtime is the plan, not the exception.** Sixty-hour weeks appear in the staffing spreadsheet. "We'll make it up on weekends" is said in planning meetings without irony.
- **Scope is frozen while the date is frozen.** Every one of the [project management triangle](https://en.wikipedia.org/wiki/Project_management_triangle) constraints is fixed, so the only remaining variable is the team's health and the product's quality.
- **Status reports are green until they are red.** Milestones are reported as "on track" for months, then the project jumps straight to "critical". This often grows out of [Mushroom Management](../mushroom-management/), where the people doing the work and the people making commitments do not talk.
- **Testing and design are cut first.** Code review becomes a rubber stamp, automated tests are "for after launch", and the defect backlog grows faster than the feature list shrinks.
- **People quietly leave.** Resignations, sick days, and transfer requests rise. The ones who stay are often the [Hero Developers](../hero-developer/) the project now depends on.

## Causes

- **Politics over arithmetic.** The commitment was made to win a contract, satisfy a board, or outbid a competitor. Yourdon lists politics as the most common root cause: the project's real goal is not always the stated one.
- **Naive optimism.** Teams and managers underestimate systematically. The [planning fallacy](https://en.wikipedia.org/wiki/Planning_fallacy) is well documented, and new technology, new domains, and new teams all widen the gap.
- **Belief that pressure produces output.** Managers who have seen a short push rescue a release generalize it to six months. DeMarco and Lister argue in *Peopleware* that people under time pressure do not think faster; they cut corners.
- **Sunk cost.** After a year of investment, stopping feels like admitting failure, so the organization keeps paying. This is the [sunk cost](https://en.wikipedia.org/wiki/Sunk_cost) trap at project scale.
- **No mechanism for bad news.** If reporting a slip is punished, slips are hidden until they cannot be. The project accumulates schedule debt in secret.
- **Big-bang scope.** A [Big Bang Rewrite](../big-bang-rewrite/) or a "replace everything by Q4" program has no intermediate releases, so there is no early feedback that the plan is wrong.
- **Treating staff as interchangeable.** Leaders who assume that hiring more people late will recover time run straight into [Brooks's law](https://en.wikipedia.org/wiki/Brooks%27s_law), described in [Adding People to a Late Project](../adding-people-to-a-late-project/).

## Consequences

- **Quality collapses.** Tired people make more mistakes, and the safeguards that catch mistakes (tests, review, design) were the first things cut. The defect count after launch often costs more than the time saved.
- **Productivity falls, not rises.** Sustained overtime stops adding output within weeks and then subtracts it through rework, errors, and fatigue. The extra hours show up on timesheets, not in the product.
- **Knowledge walks out the door.** The engineers who understand the system best are usually the ones who burn out or leave first, which turns a late project into an unmaintainable one.
- **Trust erodes in both directions.** The team learns that estimates are ignored; management learns that the team's estimates are "always wrong". Future planning gets worse because nobody believes the numbers.
- **The organization repeats it.** If a death march ships, however badly, leadership often concludes that the method worked. Yourdon notes that some organizations run death marches as their normal mode of operation.
- **Human cost.** Health problems, strained families, and burnout are real outcomes, not side effects. The 2004 "EA Spouse" open letter about crunch at a large game studio drew public attention to exactly this.

## Example

The decision that starts a death march is usually a spreadsheet. Here is the logic behind one, written as the TypeScript a planning tool might use. It starts from a fixed launch date and asks how many hours people must work to hit it.

```typescript
interface Epic { name: string; estimatedDays: number }
interface Team { engineers: number; workdaysUntil(date: Date): number }

// "Plan" that fits the work to the date by inflating hours.
export function planToDeadline(epics: Epic[], team: Team, launch: Date) {
  const totalDays = epics.reduce((sum, e) => sum + e.estimatedDays, 0);
  const capacityAtEightHours = team.engineers * team.workdaysUntil(launch);
  const requiredHoursPerDay = (totalDays / capacityAtEightHours) * 8;

  return {
    launch,
    scope: epics.map((e) => e.name), // all of it, non-negotiable
    requiredHoursPerDay: Math.round(requiredHoursPerDay * 10) / 10,
    status: "on track" as const, // by definition
  };
}

const plan = planToDeadline(
  [
    { name: "Checkout rewrite", estimatedDays: 220 },
    { name: "New payment provider", estimatedDays: 140 },
    { name: "Loyalty program", estimatedDays: 160 },
    { name: "Mobile parity", estimatedDays: 180 },
  ],
  { engineers: 6, workdaysUntil: () => 90 },
  new Date("2027-03-15"),
);
console.log(plan.requiredHoursPerDay); // 10.4, so the plan says "work 10.4 hours a day"
```

Every number in this function is a single point. The estimates are treated as certain, the deadline is fixed, the scope is fixed, and the only output that can move is `requiredHoursPerDay`. The function cannot return "this will not fit", so it never does. The real plan has also already assumed that people stay productive at 10 hours a day for four and a half months, with no illness, no attrition, and no rework, none of which is true.

## Refactored solution

The way out of a death march is to put the variables back. Time, scope, people, and quality cannot all be fixed, and hours worked are not a free fourth lever. A healthy plan forecasts from evidence, holds a [Sustainable Pace](../sustainable-pace/), and makes scope the thing that flexes.

Concretely:

1. **Forecast from history, not from hope.** Use the team's measured throughput (items finished per week) and simulate the range of outcomes instead of a single date.
2. **Make scope the variable.** Rank the work by value and ask which slice fits by the date at a confidence the business accepts. Ship a [Minimum Viable Product](../minimum-viable-product/) first.
3. **Use timeboxes.** [Timeboxing](../timeboxing/) fixes time and lets scope give, which is the opposite of the death-march equation.
4. **Limit work in progress.** A [Work in Progress Limit](../work-in-progress-limit/) finishes fewer things sooner, so the business has something shippable if the date arrives early.
5. **Report probability, not status colors.** "We have a 30 percent chance of all four epics by March 15, and an 85 percent chance of the first two" is a conversation; "green" is not.

```typescript
interface BacklogItem { name: string; priority: number; sizeInItems: number }

interface Forecast {
  item: string;
  cumulativeItems: number;
  probabilityByDeadline: number;
}

// Monte Carlo forecast from the last N weeks of measured throughput.
export function forecastScope(
  backlog: BacklogItem[],
  weeklyThroughputHistory: number[],
  weeksUntilDeadline: number,
  trials = 10_000,
  random: () => number = Math.random,
): Forecast[] {
  if (weeklyThroughputHistory.length === 0) throw new Error("Need throughput history");

  const outcomes: number[] = [];
  for (let t = 0; t < trials; t++) {
    let done = 0;
    for (let w = 0; w < weeksUntilDeadline; w++) {
      const sample = weeklyThroughputHistory[Math.floor(random() * weeklyThroughputHistory.length)];
      done += sample ?? 0;
    }
    outcomes.push(done);
  }

  const ranked = [...backlog].sort((a, b) => a.priority - b.priority);
  let cumulative = 0;
  return ranked.map((item) => {
    cumulative += item.sizeInItems;
    const hits = outcomes.filter((o) => o >= cumulative).length;
    return { item: item.name, cumulativeItems: cumulative, probabilityByDeadline: hits / trials };
  });
}

// Usage: ask what fits, at a stated confidence, at a sustainable pace.
const forecast = forecastScope(
  [
    { name: "New payment provider", priority: 1, sizeInItems: 28 },
    { name: "Checkout rewrite", priority: 2, sizeInItems: 44 },
    { name: "Loyalty program", priority: 3, sizeInItems: 32 },
    { name: "Mobile parity", priority: 4, sizeInItems: 36 },
  ],
  [5, 7, 4, 6, 8, 5, 6, 3, 7, 6], // finished items per week, last ten weeks
  18,
);

const committed = forecast.filter((f) => f.probabilityByDeadline >= 0.85).map((f) => f.item);
console.table(forecast);
console.log("Commit to:", committed); // likely only the first one or two epics
```

This code can say no. It turns "can we hit March 15?" into "what can we confidently deliver by March 15?", and the answer is a ranked list with probabilities that a product owner can trade against. It assumes normal working hours, because the throughput history was measured at normal working hours. If the answer is still unacceptable, the conversation moves to the levers that actually work: cutting scope, moving the date, or reducing the work (buying instead of building, dropping a platform), not to hours.

If you are already inside a death march, Yourdon's practical advice still holds: negotiate scope early and repeatedly, triage features ruthlessly into must, should, and could, protect the team from unnecessary process, and decide personally whether the project is worth your health. Sometimes the most professional thing you can do is to make the probability visible and let the people who own the risk decide.

## When to use

There is no good reason to plan a death march, but a short, bounded push is occasionally a reasonable, deliberate choice:

- **A hard external deadline with real consequences.** A regulatory compliance date, a security patch for an actively exploited vulnerability, or a contractual go-live where missing it costs far more than a few tired weeks. Even then, keep it to days or a couple of weeks.
- **A genuine emergency.** A production outage or data-loss incident justifies all-hands effort. Treat it as an incident, with rotation and rest, not as a schedule.
- **A volunteer push with a clear end.** A small team that chooses, with full information and real consent, to sprint for a launch window, and that gets time off afterward.
- **A project explicitly framed as a long shot.** Yourdon describes "kamikaze" projects that teams join knowing the odds are poor, for the experience or the cause. If everyone knows and agrees, it is a gamble, not a deception.

## When to not use

- **When the deadline is arbitrary.** If the date came from a slide, a quarter boundary, or a wish, negotiate it; do not staff to it.
- **When the push would last more than a few weeks.** Output from sustained overtime drops below normal output, so long crunches are slower as well as crueler.
- **When quality matters after launch.** Systems built in a death march carry their defects and shortcuts for years. If you must maintain it, you will pay for the crunch with interest.
- **When the team has no say.** Overtime that is assumed rather than agreed is how organizations lose their best people.
- **When adding people is the proposed fix.** Late staffing usually makes things later; see [Adding People to a Late Project](../adding-people-to-a-late-project/).
- **When the organization does this every year.** A recurring death march is a planning and culture problem, and the fix belongs in how commitments are made, not in how hard people work.

## Related patterns

- [Sustainable Pace](../sustainable-pace/): the practice a death march abandons, and the baseline any honest forecast assumes.
- [Adding People to a Late Project](../adding-people-to-a-late-project/): the most common wrong remedy once a death march is visibly late.
- [Hero Developer](../hero-developer/): death marches create and depend on heroes, then burn them out.
- [Mushroom Management](../mushroom-management/): the information gap that lets a doomed plan stay "green" for months.
- [Big Bang Rewrite](../big-bang-rewrite/): a frequent source of death marches, since there is no shippable result until everything is done.
- [Timeboxing](../timeboxing/): fixes time and flexes scope, which is the structural opposite of a death march.
- [Minimum Viable Product](../minimum-viable-product/): gives the business something real to ship when the full scope will not fit.
- [Work in Progress Limit](../work-in-progress-limit/): finishes work in value order so partial delivery is possible.

## References and further reading

- Edward Yourdon, *Death March: The Complete Software Developer's Guide to Surviving "Mission Impossible" Projects*, Prentice Hall, 1997. Second edition published as *Death March*, Prentice Hall, 2003. The defining book on the subject.
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Addison-Wesley, 1975; anniversary edition 1995. Source of Brooks's law and the classic analysis of why late projects get later.
- Tom DeMarco and Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987; third edition, Addison-Wesley, 2013. On overtime, pressure, and why people under time pressure do not work better.
- Tom DeMarco, *Slack: Getting Past Burnout, Busywork, and the Myth of Total Efficiency*, Broadway Books, 2001. Argues that organizations need reserve capacity to adapt.
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999; second edition with Cynthia Andres, 2004. Introduces the 40-hour week practice, the idea most teams now call sustainable pace.
- Steve McConnell, *Software Estimation: Demystifying the Black Art*, Microsoft Press, 2006. How to separate estimates, targets, and commitments.
- Daniel S. Vacanti, *Actionable Agile Metrics for Predictability*, ActionableAgile Press, 2015. Throughput-based forecasting and Monte Carlo simulation for delivery dates.
- Wikipedia, "Death march (project management)". <https://en.wikipedia.org/wiki/Death_march_(project_management)>
- Wikipedia, "Crunch (video games)". <https://en.wikipedia.org/wiki/Crunch_(video_games)>
