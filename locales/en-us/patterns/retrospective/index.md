---
title: Retrospective
slug: retrospective
category: organizational
kind: pattern
summary: At a regular cadence, the team stops to look at how it has been working, agrees on a small number of concrete improvements, and follows up on them.
aliases:
  - Retro
  - Sprint retrospective
  - Heartbeat retrospective
tags:
  - agile
  - continuous-improvement
  - team-practices
  - scrum
related:
  - blameless-postmortem
  - daily-stand-up
  - sustainable-pace
  - timeboxing
  - definition-of-done
  - developer-experience-survey
  - work-in-progress-limit
---

# Retrospective

## Summary

A retrospective is a regular, timeboxed meeting in which a team examines its own recent way of working, finds what helped and what hurt, and commits to one or two specific experiments to try next. It turns "we should really fix that someday" into an owned action with a check-in date. Run every iteration or every few weeks, it is the engine of a team's continuous improvement.

## Also known as

Retro; sprint retrospective (in Scrum); heartbeat retrospective (Derby and Larsen's term for the short, frequent kind, as opposed to an end-of-project retrospective).

## Intent

Give the team a protected, recurring time to inspect its process, relationships, and tools, and to adapt them in small, testable steps, so that the way the team works improves as steadily as the product does.

## Problem

A payments team has shipped every two weeks for a year. The same complaints come up in hallway chats: the staging environment is always broken on Monday, code reviews sit for two days, the on-call rotation is unfair, and nobody knows who owns the flaky reconciliation test. Everyone agrees these are problems. Nobody has time to fix them, because fixing them is nobody's job and every sprint is full of features.

Occasionally a crisis forces a change. After a bad outage, management calls a meeting, assigns blame by implication, and announces a new approval step. The approval step slows everyone down, the original causes are untouched, and people learn to stay quiet in the next meeting. Improvement happens only through pain, and the changes it produces are often the wrong ones.

What is missing is a routine, low-stakes way for the people doing the work to notice friction, talk about it safely, and change one thing at a time.

## Context and forces

- **Teams cannot see their own process while running it.** Day to day, attention goes to the work, not to how the work is done.
- **Small irritations compound.** A two-day review delay or a broken environment costs a little every day and a lot every quarter.
- **People need safety to speak.** Honest discussion about mistakes and friction happens only when people do not fear blame. This is [psychological safety](https://en.wikipedia.org/wiki/Psychological_safety).
- **Meetings cost time.** An hour with eight people is a full working day, so the meeting must produce something.
- **Change needs ownership.** Insights without owners and dates evaporate by the next sprint.
- **Ritual decays.** The same format every two weeks becomes boring, and bored teams stop raising real issues.

## Solution

Hold a retrospective at a fixed cadence, usually at the end of each iteration, with a fixed timebox (often 45 to 90 minutes for a two-week iteration). Follow a structure that moves from data to decisions. Esther Derby and Diana Larsen describe five stages:

1. **Set the stage.** State the goal and timebox, and check in so everyone speaks early. Many teams read Norm Kerth's Prime Directive, which asks everyone to assume that people did the best job they could given what they knew, their skills, the resources available, and the situation at hand.
2. **Gather data.** Build a shared picture of what happened: a timeline, metrics, or simple prompts such as "went well / puzzled us / went poorly". Facts first, interpretations later.
3. **Generate insights.** Look for patterns and causes. Techniques such as [Five Whys](https://en.wikipedia.org/wiki/Five_whys) or a fishbone diagram help move from symptoms to causes.
4. **Decide what to do.** Pick one to three experiments, each with an owner, a concrete first step, and a way to tell whether it worked.
5. **Close the retrospective.** Summarize the decisions, and ask briefly how the retrospective itself could improve.

The participants are:

- **The team**: everyone who does the work. Managers attend by invitation, because their presence can change what people are willing to say.
- **Facilitator**: keeps time, picks activities, and makes sure quieter voices are heard. Rotating the role, or borrowing a facilitator from another team, keeps the facilitator from steering the outcome.
- **Action items**: the output. They go on the team's board or backlog next to feature work, so they compete for time openly.
- **Previous actions**: reviewed at the start of each retrospective. An action that never moves is data too.

A retrospective is not a [Blameless Postmortem](../blameless-postmortem/). A postmortem investigates one incident in depth, usually soon after it, and may involve many teams. A retrospective looks at a period of ordinary work for one team, on a schedule, whether or not anything went wrong. The two share a blameless spirit and feed each other: a postmortem's lessons often show up as retrospective topics.

## Structure

```mermaid
flowchart LR
    Work[Iteration of work] --> Stage[1. Set the stage]
    Stage --> Data[2. Gather data]
    Data --> Insight[3. Generate insights]
    Insight --> Decide[4. Decide what to do]
    Decide --> Close[5. Close]
    Close --> Actions[(Action items with owners)]
    Actions --> Work
    Actions -->|reviewed first| Stage
```

Each iteration of work ends in the five stages. The output is a short list of owned actions, which flows back into the next iteration as real work. The next retrospective starts by reviewing those actions, so the loop closes: the team learns whether its experiments worked, not only whether it had good ideas.

## Example

A retrospective is a conversation, but teams often keep a small tool to stop actions from silently disappearing. This TypeScript module tracks retrospective actions across iterations, flags stale ones, and builds the opening "review last time's actions" section of the next agenda, with a timeboxed plan for the five stages.

```typescript
type ActionStatus = "open" | "done" | "dropped";

export interface RetroAction {
  id: string;
  createdInSprint: number;
  description: string;
  owner: string;
  successSignal: string; // how we will know it worked
  status: ActionStatus;
  outcome?: string;
}

export interface AgendaItem {
  stage: "Set the stage" | "Gather data" | "Generate insights" | "Decide what to do" | "Close";
  minutes: number;
  activity: string;
}

const STAGE_WEIGHTS: ReadonlyArray<[AgendaItem["stage"], number]> = [
  ["Set the stage", 0.1],
  ["Gather data", 0.3],
  ["Generate insights", 0.3],
  ["Decide what to do", 0.2],
  ["Close", 0.1],
];

export class RetroLog {
  private readonly actions = new Map<string, RetroAction>();

  add(action: Omit<RetroAction, "status">): void {
    if (!action.owner.trim()) throw new Error(`Action ${action.id} needs an owner`);
    if (!action.successSignal.trim()) throw new Error(`Action ${action.id} needs a success signal`);
    this.actions.set(action.id, { ...action, status: "open" });
  }

  resolve(id: string, status: Exclude<ActionStatus, "open">, outcome: string): void {
    const action = this.actions.get(id);
    if (!action) throw new Error(`Unknown action ${id}`);
    this.actions.set(id, { ...action, status, outcome });
  }

  open(): RetroAction[] {
    return [...this.actions.values()].filter((a) => a.status === "open");
  }

  stale(currentSprint: number, maxAgeSprints = 2): RetroAction[] {
    return this.open().filter((a) => currentSprint - a.createdInSprint >= maxAgeSprints);
  }

  agenda(currentSprint: number, totalMinutes: number, gatherActivity: string): AgendaItem[] {
    const activities: Record<AgendaItem["stage"], string> = {
      "Set the stage": "Read the Prime Directive; one-word check-in",
      "Gather data": gatherActivity,
      "Generate insights": "Dot-vote the top themes; Five Whys on the top one",
      "Decide what to do": "Pick at most 2 experiments, each with an owner and a success signal",
      Close: "Summarize decisions; quick return-on-time-invested vote",
    };
    const plan = STAGE_WEIGHTS.map(([stage, weight]) => ({
      stage,
      minutes: Math.round(totalMinutes * weight),
      activity: activities[stage],
    }));

    const open = this.open();
    if (open.length > 0) {
      const stale = new Set(this.stale(currentSprint).map((a) => a.id));
      const review = open
        .map((a) => `${a.id} (${a.owner})${stale.has(a.id) ? " STALE: finish, re-plan, or drop" : ""}`)
        .join("; ");
      plan[0] = { ...plan[0], activity: `${plan[0].activity}. Review open actions: ${review}` };
    }
    return plan;
  }
}
```

Here is how a team uses it over three sprints:

```typescript
const log = new RetroLog();

// Sprint 14 retrospective
log.add({
  id: "R14-1",
  createdInSprint: 14,
  description: "Reset the staging database automatically every Sunday night",
  owner: "Priya",
  successSignal: "No 'staging is broken' messages on Monday mornings for two weeks",
});
log.add({
  id: "R14-2",
  createdInSprint: 14,
  description: "Agree that reviews are picked up within 4 working hours",
  owner: "Marco",
  successSignal: "Median time to first review under 4 hours on the team dashboard",
});

// Sprint 15 retrospective: one experiment worked
log.resolve("R14-1", "done", "Zero Monday breakages in sprint 15");

// Sprint 16 retrospective agenda, 60 minutes
for (const item of log.agenda(16, 60, "Timeline of sprint 16 with incident and deploy markers")) {
  console.log(`${item.minutes.toString().padStart(2)} min  ${item.stage}: ${item.activity}`);
}
//  6 min  Set the stage: Read the Prime Directive; one-word check-in. Review open actions: R14-2 (Marco) STALE: finish, re-plan, or drop
// 18 min  Gather data: Timeline of sprint 16 with incident and deploy markers
// 18 min  Generate insights: Dot-vote the top themes; Five Whys on the top one
// 12 min  Decide what to do: Pick at most 2 experiments, each with an owner and a success signal
//  6 min  Close: Summarize decisions; quick return-on-time-invested vote
```

Two design choices carry the lesson. Every action requires an owner and a success signal, because "improve reviews" is a wish and "median time to first review under 4 hours" is an experiment. And stale actions are surfaced at the very start, so the team must explicitly finish, re-plan, or drop them rather than letting the list grow into a graveyard.

## When to use

- The team works in iterations or on a continuous flow and can spare an hour every two to four weeks.
- The same frustrations keep coming up informally and never get fixed.
- The team is new, has changed membership, or has adopted a new practice and needs to tune it.
- After a release, a milestone, or a rough patch, as a longer, deeper session covering a whole project.
- You want improvement ideas to come from the people doing the work rather than be imposed from outside.

## When to not use

- Right after a serious production incident, as a substitute for a proper investigation. Run a [Blameless Postmortem](../blameless-postmortem/) first; the retrospective can pick up its themes.
- When there is no psychological safety and the meeting would be used to assign blame. Fix the safety problem (often by changing who attends and who facilitates) before holding retrospectives, or they will teach people to be quiet.
- When the team has no authority to change anything it discusses. Retrospectives that only produce complaints breed cynicism; widen the team's authority or escalate systematically.
- When the cadence is so frequent that nothing has changed since the last one. Stretch the interval rather than hold an empty ritual.
- As a performance review for individuals. Feedback to a person belongs in a private conversation.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Makes improvement routine instead of crisis-driven | Costs the whole team an hour or more every cycle |
| Surfaces problems early, while they are cheap to fix | Repetitive formats become rote and stop surfacing real issues |
| Builds shared ownership of the team's process | Actions often exceed the team's authority, leading to frustration |
| Small experiments are safe to try and easy to reverse | Dominant voices can steer the outcome without good facilitation |
| Creates a record of what the team tried and learned | Without follow-up, actions pile up and the meeting loses credibility |

The central tension is between talking and changing. A retrospective is easy to hold and hard to make matter. The value is entirely in the few actions that the team actually completes, so a short retrospective with one finished experiment beats a long one with ten forgotten ideas. Keep the action list tiny, put actions on the same board as feature work, and start every retrospective by checking what happened to the last ones.

## Implementation notes

- **Vary the activities.** Rotate formats (timelines, sailboat, starfish, mad/sad/glad, metrics review) so the meeting does not go stale. Derby and Larsen's book and the Retromat website are rich sources.
- **Bring data.** Cycle time, deploy frequency, incident counts, and [Developer Experience Survey](../developer-experience-survey/) results anchor the conversation in facts rather than memory.
- **Limit work in progress for improvements too.** Two actions at most per retrospective is a sensible [Work-in-Progress Limit](../work-in-progress-limit/).
- **Timebox strictly.** A [Timeboxing](../timeboxing/) discipline keeps the meeting short enough that people want to come back.
- **Escalate systematically.** Keep a separate list of issues outside the team's control and give it to someone who can act on it, with dates.
- **Remote teams** can use a shared online board, but should still keep cameras optional and anonymous input available for sensitive topics.
- **Watch the trend.** If the same theme appears three retrospectives in a row, the experiments are too small, or the cause is outside the team. Either way, say so.
- **Check workload.** Retrospectives are a natural place to notice that the team has drifted away from a [Sustainable Pace](../sustainable-pace/).

## Known uses

- The Scrum Guide defines the Sprint Retrospective as one of Scrum's events, held at the end of each sprint.
- The Agile Manifesto's twelfth principle asks teams to reflect at regular intervals on how to become more effective and to adjust accordingly.
- The United States Army's [after-action review](https://en.wikipedia.org/wiki/After-action_review) is an older, closely related practice that influenced software retrospectives.
- Norm Kerth's project retrospectives, described in his 2001 book, were multi-day sessions at the end of large projects; agile teams shortened them into the frequent heartbeat form.

## Related patterns

- [Blameless Postmortem](../blameless-postmortem/): an incident-specific investigation; the retrospective is the scheduled, general-purpose counterpart.
- [Daily Stand-Up](../daily-stand-up/): the daily inspection of the work; the retrospective inspects how the team works.
- [Sustainable Pace](../sustainable-pace/): retrospectives are where overload is most often named and addressed.
- [Timeboxing](../timeboxing/): keeps the retrospective and its stages bounded.
- [Definition of Done](../definition-of-done/): often refined as a retrospective action when quality problems recur.
- [Work-in-Progress Limit](../work-in-progress-limit/): applies to improvement actions as much as to features.
- [Developer Experience Survey](../developer-experience-survey/): supplies data for the gather-data stage.

## References and further reading

- Norman L. Kerth, *Project Retrospectives: A Handbook for Team Reviews*, Dorset House, 2001. The source of the Prime Directive.
- Esther Derby and Diana Larsen, *Agile Retrospectives: Making Good Teams Great*, Pragmatic Bookshelf, 2006. <https://pragprog.com/titles/dlret/agile-retrospectives/>
- Esther Derby, Diana Larsen, and David Horowitz, *Agile Retrospectives, Second Edition: A Practical Guide for Catalyzing Team Learning and Improvement*, Pragmatic Bookshelf, 2024. <https://pragprog.com/titles/dlret2/agile-retrospectives-second-edition/>
- Ken Schwaber and Jeff Sutherland, *The Scrum Guide*, 2020. See "Sprint Retrospective". <https://scrumguides.org/scrum-guide.html>
- Kent Beck et al., "Principles behind the Agile Manifesto", 2001. <https://agilemanifesto.org/principles.html>
- Retrospective Wiki, "The Prime Directive". <https://retrospectivewiki.org/index.php?title=The_Prime_Directive>
- Amy C. Edmondson, *The Fearless Organization*, Wiley, 2018. On psychological safety in teams.
- Wikipedia, "Retrospective". <https://en.wikipedia.org/wiki/Retrospective>
