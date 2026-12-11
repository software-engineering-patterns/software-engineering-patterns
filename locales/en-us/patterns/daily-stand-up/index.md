---
title: Daily Stand-Up
slug: daily-stand-up
category: organizational
kind: pattern
summary: A short meeting at the same time every day where the team inspects progress toward its goal, spots blockers, and replans the next day of work together.
aliases:
  - Daily Scrum
  - Daily huddle
  - Stand-up meeting
tags:
  - agile
  - scrum
  - extreme-programming
  - team-practices
  - coordination
related:
  - retrospective
  - timeboxing
  - work-in-progress-limit
  - user-story
  - pair-programming
  - cross-functional-team
  - mushroom-management
---

# Daily Stand-Up

## Summary

The daily stand-up is a meeting of at most 15 minutes, held at the same time every working day, where the people doing the work look at their progress toward the current goal and agree on what to do next. Its purpose is coordination among peers, not reporting to a manager. Problems are named in the stand-up and solved right after it by the few people who need to be involved.

## Also known as

Daily Scrum (the Scrum Guide's name); daily huddle; [stand-up meeting](https://en.wikipedia.org/wiki/Stand-up_meeting). The name comes from the custom of standing, which keeps the meeting short because nobody wants to stand for long.

## Intent

Keep a team aligned on a shared goal day by day, surface blockers within a day of their appearing, and let the team replan its own work frequently, while costing as little time as possible.

## Problem

A team of six is building a new returns flow for an online store. Each developer has picked a ticket and is working on it with headphones on. On Monday, Aisha discovers that the refund API she depends on returns amounts in a different currency unit than expected. She assumes the platform team will fix it and works around it. On Wednesday, Ben finishes the label-printing screen and starts something new, not knowing that Chen has been stuck for two days waiting for the label format, a question Ben could have answered in a minute. On Thursday the manager asks for a status update, everyone writes a paragraph in chat, and nobody reads anyone else's.

By Friday, three people are blocked in ways another teammate could have unblocked, two people have built incompatible versions of the same helper, and the sprint goal is in danger. Nobody did anything wrong. The team simply had no regular moment to look at the work together.

## Context and forces

- **Problems are cheapest the day they appear.** A blocker found on day one costs an hour; found on day four, it costs the iteration.
- **Teams self-organize only if they share a picture.** To decide who should pick up what, everyone needs to see the whole board.
- **Meetings are expensive.** Six people for 30 minutes is three person-hours a day, almost two days a week.
- **Interruptions break focus.** A meeting in the middle of a morning splits it into two short, less useful blocks.
- **Status reporting crowds out collaboration.** When people speak to a manager, they justify their time instead of asking for help.
- **Remote and distributed teams lose ambient awareness.** Without a shared room, nobody overhears that a colleague is stuck.

## Solution

Hold a short, timeboxed meeting every working day at the same time and place (or video call), for the people who are doing the work toward a shared goal. Keep it to 15 minutes even if the team is large. Focus it on the work and the goal, not on individuals' activity.

The classic format, from early Scrum, has each person answer three questions: what did I do yesterday that helped us toward the goal, what will I do today, and what is in my way. The 2020 Scrum Guide dropped the mandatory questions and simply states the purpose: inspect progress toward the Sprint Goal and adapt the plan. Many experienced teams prefer to **walk the board**: go through the work items from the right-hand column (closest to done) to the left, asking what each item needs to move forward. Walking the board keeps attention on finishing work rather than on what each person was busy with, and it exposes items nobody has touched.

The participants are:

- **The developers**: everyone doing the work toward the goal, including testers and designers in a [Cross-Functional Team](../cross-functional-team/). They own the meeting.
- **Facilitator**: often a Scrum Master or team lead at first, later rotated. Keeps it to the timebox and moves long discussions to after the meeting.
- **The board**: physical or digital, showing every in-flight item and its state. It is the agenda.
- **Observers**: product owners, managers, and stakeholders may listen, but the meeting is not for them.

The single most useful rule is: **name it now, solve it after**. When a topic needs more than a sentence or two, someone says "let's take that after", and only the people involved stay behind. The stand-up is the routing table; the follow-up conversations are where the work gets done.

Contrast this with a [Retrospective](../retrospective/), which happens every iteration and looks at how the team works. The stand-up looks only at the work itself, and only one day ahead.

## Structure

```mermaid
sequenceDiagram
    participant T as Team
    participant B as Board
    participant F as Facilitator
    F->>T: Start on time (15 min timebox)
    loop Each column, right to left
        T->>B: What does this item need to move?
        B-->>T: Blocked, aging, or unowned items stand out
        T->>F: "Take it after" for longer topics
    end
    F->>T: Recap the goal, blockers, and follow-ups
    Note over T: Stand-up ends
    T->>T: Small follow-up huddles with only the people involved
```

The facilitator starts on time regardless of who is missing. The team walks the board from the items closest to done, because finishing work is worth more than starting it. Blocked items, items that have sat in one column too long, and items with no owner stand out and get a named next step. Anything needing discussion is parked for a follow-up huddle. The meeting ends with a short recap of the goal and who is helping whom.

## Example

The meeting itself needs no code, but many teams generate a "board walk" view from their tracker to prepare it. This TypeScript script reads work items, orders them the way a board walk would, and highlights what deserves attention: blocked items, items that have aged past the team's usual cycle time, and columns over their [Work-in-Progress Limit](../work-in-progress-limit/).

```typescript
type Column = "Ready" | "In progress" | "In review" | "Testing" | "Done";

interface WorkItem {
  key: string;
  title: string;
  column: Column;
  assignees: string[];
  enteredColumnAt: Date;
  blockedReason?: string;
}

interface BoardPolicy {
  columnOrder: Column[]; // left to right
  wipLimits: Partial<Record<Column, number>>;
  agingThresholdDays: Partial<Record<Column, number>>;
}

interface WalkLine {
  key: string;
  column: Column;
  flags: string[];
  prompt: string;
}

const DAY_MS = 86_400_000;

export function prepareBoardWalk(items: WorkItem[], policy: BoardPolicy, now = new Date()): {
  lines: WalkLine[];
  columnWarnings: string[];
} {
  const active = items.filter((i) => i.column !== "Done");
  const rightToLeft = [...policy.columnOrder].reverse();

  const columnWarnings = rightToLeft.flatMap((column) => {
    const limit = policy.wipLimits[column];
    const count = active.filter((i) => i.column === column).length;
    return limit !== undefined && count > limit
      ? [`${column} has ${count} items (limit ${limit}): who can help finish one before starting more?`]
      : [];
  });

  const lines = rightToLeft.flatMap((column) =>
    active
      .filter((i) => i.column === column)
      .sort((a, b) => a.enteredColumnAt.getTime() - b.enteredColumnAt.getTime())
      .map((item): WalkLine => {
        const flags: string[] = [];
        const ageDays = Math.floor((now.getTime() - item.enteredColumnAt.getTime()) / DAY_MS);
        const threshold = policy.agingThresholdDays[column];
        if (item.blockedReason) flags.push(`BLOCKED: ${item.blockedReason}`);
        if (threshold !== undefined && ageDays > threshold) flags.push(`AGING: ${ageDays}d in ${column}`);
        if (item.assignees.length === 0 && column !== "Ready") flags.push("NO OWNER");
        const prompt = item.blockedReason
          ? "Who can unblock this today?"
          : flags.length > 0
            ? "What is the next step, and does anyone need to pair on it?"
            : "Anything needed to move this right?";
        return { key: item.key, column, flags, prompt };
      }),
  );

  return { lines, columnWarnings };
}
```

The team lead, or a bot in the team chat, runs it a few minutes before the stand-up:

```typescript
const now = new Date("2026-03-12T09:20:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * DAY_MS);

const policy: BoardPolicy = {
  columnOrder: ["Ready", "In progress", "In review", "Testing", "Done"],
  wipLimits: { "In progress": 3, "In review": 2 },
  agingThresholdDays: { "In progress": 3, "In review": 1, Testing: 2 },
};

const items: WorkItem[] = [
  { key: "RET-41", title: "Print return label", column: "Testing", assignees: ["Ben"], enteredColumnAt: daysAgo(1) },
  { key: "RET-38", title: "Refund to original payment", column: "In review", assignees: ["Aisha"], enteredColumnAt: daysAgo(2) },
  { key: "RET-44", title: "Return reason picker", column: "In progress", assignees: ["Chen"], enteredColumnAt: daysAgo(4),
    blockedReason: "waiting on label format" },
  { key: "RET-45", title: "Email confirmation", column: "In progress", assignees: [], enteredColumnAt: daysAgo(1) },
  { key: "RET-46", title: "Restocking rules", column: "In progress", assignees: ["Dana"], enteredColumnAt: daysAgo(0) },
  { key: "RET-47", title: "Admin returns list", column: "In progress", assignees: ["Eli"], enteredColumnAt: daysAgo(0) },
];

const walk = prepareBoardWalk(items, policy, now);
walk.columnWarnings.forEach((w) => console.log(`! ${w}`));
for (const line of walk.lines) {
  console.log(`${line.column.padEnd(12)} ${line.key}  ${line.flags.join(", ") || "-"}  -> ${line.prompt}`);
}
// ! In progress has 4 items (limit 3): who can help finish one before starting more?
// Testing      RET-41  -  -> Anything needed to move this right?
// In review    RET-38  AGING: 2d in In review  -> What is the next step, and does anyone need to pair on it?
// In progress  RET-44  BLOCKED: waiting on label format, AGING: 4d in In progress  -> Who can unblock this today?
// In progress  RET-45  NO OWNER  -> What is the next step, and does anyone need to pair on it?
// In progress  RET-46  -  -> Anything needed to move this right?
// In progress  RET-47  -  -> Anything needed to move this right?
```

In the meeting, the output does the work that the three questions were meant to do, and better. Ben sees that Chen is blocked on the label format he just finished and they agree to talk right after. Someone picks up the review that has waited two days, before anyone starts something new. The unowned email item is either claimed or moved back to Ready. The whole walk takes under ten minutes, and nobody had to recite yesterday's activity.

## When to use

- A team of roughly three to ten people shares a goal for the next days or weeks and depends on each other's work.
- Work items are small enough that a day's progress is visible.
- The team is expected to self-organize: decide among themselves who does what next.
- The team is distributed and lacks the ambient awareness of a shared room.
- The team is new or the work is volatile, so plans change daily.

## When to not use

- The "team" is a group of people working on unrelated things. A daily meeting will only produce status recitals; a weekly sync or an asynchronous update is enough.
- Management wants a daily status report. Use a dashboard; turning the stand-up into reporting destroys its purpose and teaches people to say "no blockers".
- The team already collaborates continuously, for example in [Pair Programming](../pair-programming/) rotations or full-time mob programming, and shares one board in one room. A stand-up may add little; try a shorter one or drop it and see whether anything is missed.
- Time zones make a shared slot impossible without someone joining at night. Use an asynchronous written check-in, and meet synchronously less often.
- The meeting routinely runs 30 minutes or more and nobody will enforce the timebox. Fix that first, or the cost outweighs the benefit.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Blockers surface within a day | Interrupts focused work every day, often at a bad time |
| Keeps everyone aligned on the shared goal | Degrades easily into status reporting to a manager |
| Lets the team replan its own work frequently | Daily cadence can be too frequent for slow-moving work |
| Builds team habits of asking for and offering help | Long discussions creep in and blow the timebox |
| Low cost when kept to 15 minutes | Awkward across time zones; someone is always inconvenienced |

The central tension is between alignment and focus. A daily touchpoint is the cheapest way to keep a team synchronized, and every minute of it is a minute of everyone's attention. The meeting earns its keep only if it stays short, stays on the work, and triggers real collaboration afterward. If people leave the stand-up having learned nothing they needed, change the format (walk the board, cut the round-robin) before deciding the practice does not work.

## Implementation notes

- **Same time, same place, start on time.** Predictability lets people plan focus time around it. Late arrivals catch up after.
- **Choose the time deliberately.** Just before lunch or just after a natural break interrupts less than the middle of the morning.
- **Talk to the team, not to the lead.** A facilitator who stands off to the side, or a rotating facilitator, helps break the habit of reporting upward.
- **Walk the board.** Right to left, item by item, with a [Work-in-Progress Limit](../work-in-progress-limit/) that makes "help finish before starting" the default.
- **Park everything long.** Keep a visible list of follow-ups and run them immediately afterward with only the people involved.
- **Watch for "no blockers" every day.** It usually means people do not feel safe raising problems, or the meeting is too public. Raise it at the next [Retrospective](../retrospective/).
- **Keep it within a [Timeboxing](../timeboxing/) discipline.** If 15 minutes is not enough, the team may be too large or the items too big; consider splitting either.
- **Asynchronous variants** work for distributed teams when written updates are short, tied to board items, and actually read. They lose the quick back-and-forth, so pair them with a live call a few times a week.

## Known uses

- The Scrum Guide defines the Daily Scrum as a 15-minute event for the Developers of the Scrum Team.
- Extreme Programming teams adopted the daily stand-up early on, and it remains a standard part of most XP and Scrum teams' day.
- Kanban teams commonly hold a daily stand-up centered on the board and its flow rather than on individuals.
- Jason Yip's widely cited article on martinfowler.com catalogs patterns and anti-patterns of stand-ups gathered from many teams.

## Related patterns

- [Retrospective](../retrospective/): inspects how the team works every iteration; the stand-up inspects the work every day.
- [Timeboxing](../timeboxing/): the 15-minute limit is what keeps the stand-up cheap.
- [Work-in-Progress Limit](../work-in-progress-limit/): makes the board walk ask "who can help finish this" rather than "what will you start".
- [User Story](../user-story/): small stories make daily progress visible enough to discuss.
- [Pair Programming](../pair-programming/): the stand-up is a natural moment to decide or rotate pairs.
- [Cross-Functional Team](../cross-functional-team/): the team shape that can resolve most blockers without leaving the room.
- [Mushroom Management](../mushroom-management/): the information-starved anti-pattern that a healthy stand-up counteracts.

## References and further reading

- Ken Schwaber and Jeff Sutherland, *The Scrum Guide*, 2020. See "Daily Scrum". <https://scrumguides.org/scrum-guide.html>
- Jason Yip, "It's Not Just Standing Up: Patterns for Daily Standup Meetings", martinfowler.com, 2016. <https://martinfowler.com/articles/itsNotJustStandingUp.html>
- Kent Beck and Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2nd edition, Addison-Wesley, 2004.
- Ken Schwaber and Mike Beedle, *Agile Software Development with Scrum*, Prentice Hall, 2001.
- David J. Anderson, *Kanban: Successful Evolutionary Change for Your Technology Business*, Blue Hole Press, 2010.
- Wikipedia, "Stand-up meeting". <https://en.wikipedia.org/wiki/Stand-up_meeting>
- Wikipedia, "Scrum (software development)". <https://en.wikipedia.org/wiki/Scrum_(software_development)>
