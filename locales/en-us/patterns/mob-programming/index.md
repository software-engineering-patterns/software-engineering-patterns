---
title: Mob Programming
slug: mob-programming
category: organizational
kind: pattern
summary: The whole team works on the same thing, at the same time, at one computer, with one person typing and the rest navigating, rotating the typist every few minutes.
aliases:
  - Software Teaming
  - Ensemble Programming
  - Mobbing
tags:
  - collaboration
  - knowledge-sharing
  - flow
  - extreme-programming
related:
  - pair-programming
  - code-review
  - collective-code-ownership
  - cross-functional-team
  - work-in-progress-limit
  - timeboxing
  - retrospective
  - hero-developer
---

# Mob Programming

## Summary

In mob programming, the whole team (often three to six people, sometimes including testers, designers, and product people) works on one task together. One person, the driver, types; everyone else navigates, deciding together what the code should do. The driver rotates on a short timer, often every few minutes. It sounds wasteful, and teams that practice it report the opposite: little waiting, fast decisions, and knowledge shared by everyone.

## Also known as

Software Teaming (the name Woody Zuill now prefers), Ensemble Programming (used by Emily Bache and others who wanted a less aggressive-sounding word), Mobbing. "Posse programming" was an earlier, similar idea.

## Intent

Put all the team's knowledge and skill on the single most important piece of work at once, so that questions are answered immediately, decisions do not wait for meetings or reviews, and every team member learns the code being written.

## Problem

A team of five maintains an insurance quoting system. Each developer takes a different ticket. A typical day looks like this: Ana is blocked waiting for Jun to answer a question about the rating tables. Jun is deep in his own ticket and answers two hours later. Kofi opens a pull request that sits for a day before anyone reviews it, then needs changes from a design discussion that should have happened before he started. Lea finds that her ticket conflicts with Ana's change, and the two spend an afternoon untangling a merge. The product owner asks for a status update and gets five separate partial answers.

Everyone is busy, but work in progress is five items wide, each item waits on other people, and the team's real throughput is low. Knowledge is siloed: only Jun understands rating tables, only Kofi understands the PDF generation. The team's daily stand-up is mostly about who is blocked by whom.

## Context and forces

- **Waiting dominates lead time.** Much of a ticket's life is spent waiting for answers, reviews, merges, or decisions, not being worked on.
- **High work in progress hides problems.** Five parallel items each look busy while none finishes.
- **Knowledge is unevenly spread.** Each specialist becomes a bottleneck for their area.
- **Utilization looks bad.** Five people at one keyboard appears to produce one fifth of the output.
- **Not everyone thrives in groups.** Constant collaboration can exhaust introverted people, and dominant voices can take over.
- **Some work is parallel by nature.** Independent, well-understood tasks do not benefit from five minds.

## Solution

Gather the team around one shared screen (a large monitor and projector in a room, or a screen share remotely) and work on one item until it is done. Use these roles and rules:

- **Driver**: the person at the keyboard. In the common strong-style form, the driver does not decide what to write; they translate the navigators' intent into code. This keeps every idea flowing through the group.
- **Navigators**: everyone else. They discuss and decide what to do next, at the highest level of abstraction the driver can act on ("extract this into a function" rather than dictating every keystroke).
- **Designated navigator** (optional): one person who speaks for the group at a given moment, useful in larger mobs.
- **Timer and rotation**: the driver changes every few minutes (commonly four to fifteen). Each person drives in turn, so everyone stays engaged.
- **Breaks and retrospectives**: frequent short breaks, and a short [Retrospective](../retrospective/) at the end of each day or session.

The team pulls one item at a time from the backlog. This is an extreme [Work-in-Progress Limit](../work-in-progress-limit/): a WIP of one per team. Questions are answered instantly because the person who knows is in the room. Reviews happen continuously, so there is no pull request queue. Because everyone drives, nobody can hide behind someone else's expertise, and the team builds [Collective Code Ownership](../collective-code-ownership/) by doing.

Mob programming is [Pair Programming](../pair-programming/) extended to the whole team. Pairing spreads knowledge between two people at a time and needs pair rotation to reach the whole team; mobbing reaches everyone at once. Both are synchronous alternatives to asynchronous [Code Review](../code-review/).

## Structure

```mermaid
flowchart LR
    subgraph Mob["One shared screen, one task"]
        D[Driver at keyboard]
        N1[Navigator] --> D
        N2[Navigator] --> D
        N3[Navigator] --> D
    end
    T((Timer)) -- "every few minutes" --> R[Rotate: driver joins navigators, next navigator drives]
    R --> D
    Mob --> B[Break and short retrospective]
```

Navigators send intent to the driver, who turns it into code. A timer forces rotation, so the driver joins the navigators and the next person sits down. After a few rotations the group takes a break, and at the end of the session it reflects on how the collaboration went. Remote mobs follow the same loop, with a version control handoff (commit the work in progress, the next driver pulls it) replacing the physical keyboard swap.

## Example

The core tool of a mob is the rotation timer. The TypeScript below is a small timer and session tracker that a team might run in a terminal or a shared web page. It rotates drivers in a fixed order, schedules breaks after a number of rotations, skips people who step out, and records who drove so the team can check in its retrospective that driving time was spread fairly.

```typescript
interface MobSettings {
  rotationMinutes: number;     // driver turn length
  rotationsBeforeBreak: number;
  breakMinutes: number;
}

type MobEvent =
  | { kind: "drive"; driver: string; nextDriver: string; endsAt: Date }
  | { kind: "break"; endsAt: Date }
  | { kind: "idle"; reason: string };

export class MobSession {
  private order: string[];
  private away = new Set<string>();
  private lastDriver: string | null = null;
  private rotationsSinceBreak = 0;
  private readonly driveMinutes = new Map<string, number>();

  constructor(
    members: readonly string[],
    private readonly settings: MobSettings,
    private readonly now: () => Date = () => new Date(),
  ) {
    if (members.length < 3) throw new Error("A mob needs at least three people; with two, pair instead.");
    this.order = [...members];
  }

  join(name: string): void {
    this.away.delete(name);
    if (!this.order.includes(name)) this.order.push(name);
  }

  stepOut(name: string): void {
    this.away.add(name);
  }

  private presentCount(): number {
    return this.order.filter((n) => !this.away.has(n)).length;
  }

  /** The first present member after `name` in seating order, wrapping around. */
  private presentAfter(name: string | null): string {
    const start = name === null ? 0 : this.order.indexOf(name) + 1;
    for (let i = 0; i < this.order.length; i++) {
      const candidate = this.order[(start + i) % this.order.length]!;
      if (!this.away.has(candidate)) return candidate;
    }
    throw new Error("nobody present");
  }

  /** Call when the timer fires. Returns what the mob should do next. */
  next(): MobEvent {
    if (this.presentCount() < 2) return { kind: "idle", reason: "not enough people present" };

    if (this.rotationsSinceBreak >= this.settings.rotationsBeforeBreak) {
      this.rotationsSinceBreak = 0;
      return { kind: "break", endsAt: this.minutesFromNow(this.settings.breakMinutes) };
    }

    const driver = this.presentAfter(this.lastDriver);
    const nextDriver = this.presentAfter(driver);
    this.lastDriver = driver;
    this.rotationsSinceBreak++;
    this.driveMinutes.set(driver, (this.driveMinutes.get(driver) ?? 0) + this.settings.rotationMinutes);
    return { kind: "drive", driver, nextDriver, endsAt: this.minutesFromNow(this.settings.rotationMinutes) };
  }

  /** Summary for the retrospective. */
  drivingSummary(): Record<string, number> {
    return Object.fromEntries(this.order.map((n) => [n, this.driveMinutes.get(n) ?? 0]));
  }

  private minutesFromNow(minutes: number): Date {
    return new Date(this.now().getTime() + minutes * 60_000);
  }
}
```

A morning session for the quoting team. The clock is injected so the run below is deterministic, the same technique you would use to test the timer:

```typescript
let clock = new Date("2026-03-02T09:00:00Z");
const session = new MobSession(
  ["Ana", "Jun", "Kofi", "Lea", "Sam"],
  { rotationMinutes: 7, rotationsBeforeBreak: 6, breakMinutes: 10 },
  () => clock,
);

const announce = (e: MobEvent): void => {
  if (e.kind === "drive") console.log(`${e.driver} drives until ${e.endsAt.toISOString().slice(11, 16)}; ${e.nextDriver} is next`);
  else if (e.kind === "break") console.log(`Break until ${e.endsAt.toISOString().slice(11, 16)}`);
  else console.log(`Paused: ${e.reason}`);
};

for (let turn = 0; turn < 8; turn++) {
  if (turn === 3) session.stepOut("Lea"); // customer call
  if (turn === 5) session.join("Lea");
  const event = session.next();
  announce(event);
  clock = event.kind === "idle" ? clock : event.endsAt;
}
console.log(session.drivingSummary());
// Ana drives until 09:07; Jun is next
// Jun drives until 09:14; Kofi is next
// Kofi drives until 09:21; Lea is next
// Sam drives until 09:28; Ana is next
// Ana drives until 09:35; Jun is next
// Jun drives until 09:42; Kofi is next
// Break until 09:52
// Kofi drives until 09:59; Lea is next
// { Ana: 14, Jun: 14, Kofi: 14, Lea: 0, Sam: 7 }
```

Lea stepped out for a customer call just before her turn, so the rotation skipped her and moved on to Sam, keeping its place in seating order. When she came back she rejoined the navigators and is next to drive after the break. After six rotations the session announced a break. The driving summary feeds the retrospective: here it shows why Lea has not driven yet, and over a week it shows whether someone is consistently driving far less than the others (late arrival, meetings, or quietly avoiding the keyboard). Tools such as mob.sh add the remote handoff on top of this: `mob next` commits and pushes the work in progress to a shared branch so the next driver can pull it.

## When to use

- The team has high work in progress, many blocked tickets, and long waits for answers and reviews.
- Knowledge is siloed, and you want everyone able to work in every part of the system.
- The work is complex, high-risk, or new to everyone, such as a hard production incident, a new architecture, or an unfamiliar technology.
- Onboarding several people at once, or bringing testers, designers, or domain experts closer to the code.
- The team needs to agree on conventions, design, or a new technique, and doing it together is faster than writing it down and debating it.
- Asynchronous code review is the bottleneck in your delivery flow.

## When to not use

- The work splits into independent, well-understood tasks that need no discussion, such as a batch of routine upgrades.
- The team is too large to fit around one screen; beyond about six to eight people, engagement falls. Split into two mobs or pairs.
- Members cannot share working hours, because time zones or schedules do not overlap enough.
- The team has low [psychological safety](https://en.wikipedia.org/wiki/Psychological_safety), and a public screen will make people defensive. Build trust in pairs first.
- Management intends to use the mob as a way to monitor people. The practice depends on the team choosing it and tuning it.
- A single specialist task needs deep solo concentration, such as reading a long specification. Have one person research, then bring the result back to the mob.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Near-zero waiting for answers, reviews, and decisions | Looks wasteful by utilization metrics; hard to justify to some managers |
| WIP limit of one: work finishes instead of piling up | Tiring; needs breaks and a sustainable rhythm |
| Knowledge spreads to the whole team at once | Dominant voices can take over without facilitation |
| No pull request queue; code is reviewed as it is written | Requires shared working hours and good tooling for remote teams |
| Onboarding and cross-skilling happen as a side effect | Parallelizable, routine work is slower than splitting it |

The central tension is between resource efficiency and flow efficiency. Five people on one task is the least resource-efficient arrangement you can draw on a whiteboard. But in many teams, the real constraint is not typing speed: it is waiting for knowledge, decisions, and reviews, and integrating work that diverged. Mobbing removes those waits almost entirely, so the item moves at full speed from start to finish. Teams that try it often find their throughput holds steady or rises, while defects and rework fall. Treat it as an experiment: mob for two weeks, measure lead time and escaped defects, and decide with data.

## Implementation notes

- **Rotate on a timer, strictly.** Short turns keep everyone engaged. Skip the timer and the most confident person will drive all morning.
- **Use strong style.** The driver writes what the navigators decide. Experts navigate and explain; novices drive and learn.
- **Talk at the highest useful level.** Say "add a test for an expired policy" to an experienced driver; give more detail to someone new.
- **Take breaks.** A ten-minute break every hour or so is common. Mobbing all day, every day, without breaks leads to fatigue.
- **Retrospect daily.** A five-minute end-of-day reflection is enough to fix most friction early.
- **Make remote handoffs fast.** Commit work in progress to a shared branch at every rotation (mob.sh automates this) and squash before merging to trunk.
- **Allow people to step out.** Mobs work best when anyone can leave to take a call or recharge without asking permission; the rotation adapts.
- **Mob selectively if needed.** Some teams mob on new, risky, or unclear work and split into pairs for routine work. That is a valid outcome of experimentation.

## Known uses

- Woody Zuill's team at Hunter Industries began working this way in the early 2010s and described it in an experience report at the Agile 2014 conference.
- Remote mob programming was documented by Simon Harrer, Jochen Christ, and Martin Huber, who also built the open source mob.sh tool for fast handoffs through Git.
- Maaret Pyhäjärvi and Llewellyn Falco wrote the *Mob Programming Guidebook*, widely used for running first sessions.
- Emily Bache's Samman technical coaching method uses ensemble sessions as its main teaching format.

## Related patterns

- [Pair Programming](../pair-programming/): the two-person version; mobbing extends it to the whole team.
- [Code Review](../code-review/): the asynchronous alternative that mobbing largely replaces.
- [Collective Code Ownership](../collective-code-ownership/): mobbing builds the shared knowledge that makes collective ownership real.
- [Cross-Functional Team](../cross-functional-team/): mobs often include testers, designers, and product people, which exercises the team's full skill set together.
- [Work-in-Progress Limit](../work-in-progress-limit/): a mob is a team-wide WIP limit of one.
- [Timeboxing](../timeboxing/): the rotation timer and break schedule are timeboxes.
- [Retrospective](../retrospective/): short, frequent reflection keeps a mob healthy.
- [Hero Developer](../hero-developer/): the anti-pattern a mob dissolves by sharing every area of the code.

## References and further reading

- Woody Zuill and Kevin Meadows, *Mob Programming: A Whole Team Approach*, Leanpub, 2016. <https://leanpub.com/mobprogramming>
- Woody Zuill, "Mob Programming: A Whole Team Approach", Agile 2014 Conference Experience Reports, Agile Alliance, 2014.
- Simon Harrer, Jochen Christ, and Martin Huber, *Remote Mob Programming*, Leanpub. <https://www.remotemobprogramming.org/>
- Maaret Pyhäjärvi and Llewellyn Falco, *Mob Programming Guidebook*, Leanpub.
- Emily Bache, *Technical Agile Coaching with the Samman Method*, Leanpub, 2021.
- mob.sh, a tool for fast Git handoffs in remote mob programming. <https://mob.sh/>
- Wikipedia, "Mob programming". <https://en.wikipedia.org/wiki/Mob_programming>
