---
title: Work-in-Progress Limit
slug: work-in-progress-limit
category: organizational
kind: pattern
summary: Cap how many work items may be in each stage of a workflow at once, so the team finishes work before starting more and flow becomes faster and more predictable.
aliases:
  - WIP Limit
  - Kanban Limit
  - Column Limit
tags:
  - kanban
  - lean
  - flow
  - process
related:
  - timeboxing
  - definition-of-done
  - backpressure
  - bulkhead
  - rate-limiting
  - sustainable-pace
  - continuous-delivery
  - hero-developer
---

# Work-in-Progress Limit

## Summary

A work-in-progress (WIP) limit is an explicit cap on the number of items allowed in a stage of a workflow, or in the whole workflow, at one time. When a stage is full, nobody pulls new work into it; people help finish or unblock what is already there. WIP limits are the defining practice of the [Kanban method](https://en.wikipedia.org/wiki/Kanban_(development)) for knowledge work, and they turn a push system, where work is assigned whenever it arrives, into a pull system, where work is started only when there is capacity to finish it.

## Also known as

WIP limit, Kanban limit, column limit, column constraint (in some board tools).

## Intent

Shorten lead time, expose bottlenecks, and improve predictability by limiting the amount of concurrent work, so that the team spends its effort finishing items rather than juggling them.

## Problem

A team of six developers supports a warehouse management system. The board shows 31 cards "In progress", 14 "In review", and 9 "Ready for QA". Every developer has four or five things open. Asked when a specific fix will ship, nobody can say; the honest answer is "somewhere between three days and six weeks".

The symptoms are familiar. Code reviews wait days because everyone is busy starting new work. Pull requests go stale and conflict with each other. Context switching eats hours: a developer returns to a branch after a week and spends the morning remembering what it was for. The one tester is buried, so finished code piles up untested in front of her, while developers keep producing more. Urgent items jump the queue, which pushes everything else further back. Each individual is fully utilized, and yet the team delivers slowly.

The root cause is not effort or skill. It is that the system admits more work than it can complete, and nothing in the process says "stop starting".

## Context and forces

- **More concurrent work means longer waits.** [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) says that, in a stable system, average work in progress equals average throughput multiplied by average lead time. With throughput roughly fixed, more WIP means every item takes longer.
- **Utilization feels productive.** Keeping everyone busy looks efficient, but queues grow sharply as utilization approaches 100%, as [queueing theory](https://en.wikipedia.org/wiki/Queueing_theory) predicts.
- **Switching costs are real.** [Human multitasking](https://en.wikipedia.org/wiki/Human_multitasking) degrades performance; switching between tasks costs time to rebuild context.
- **Bottlenecks hide in plenty.** When every stage is overloaded, you cannot see which one constrains the whole system.
- **Idle time is uncomfortable.** A full stage means some people cannot start new work, and they must find other ways to help.
- **Urgency is unevenly distributed.** Some work truly must expedite, and a rigid limit can block it.

## Solution

Make the workflow visible as a board with one column per stage, then put a number on each column: the maximum number of cards it may hold. Work moves by being *pulled* into a stage when that stage has room, never pushed in because the previous stage finished. When a stage is at its limit, the people upstream stop starting new work and instead help downstream: reviewing, testing, pairing on a blocked item, or fixing the cause of the blockage. Finished work is defined by a shared [Definition of Done](../definition-of-done/), so a card cannot slip out of a stage half-finished to make room.

David J. Anderson's *Kanban* describes how teams at Microsoft and Corbis introduced limits on existing processes and saw lead times fall and delivery become predictable. The method's slogan is "stop starting, start finishing".

The participants are:

- **The workflow stages**: the columns on the board, reflecting how work actually flows today, not an ideal process.
- **The limits**: per stage, per person, or for the whole system. A common starting point is a little above the current number of people working in that stage, then adjust downward.
- **Pull signals**: an empty slot below the limit is the signal that new work may enter.
- **Classes of service**: policies for different kinds of work, such as an expedite lane with a limit of one, that let urgent items through without abolishing the limits.
- **Flow metrics**: lead time, throughput, and WIP over time, often shown in a [cumulative flow diagram](https://en.wikipedia.org/wiki/Cumulative_flow_diagram).

### How it differs from its neighbors

A WIP limit caps *how many* items are in flight; [Timeboxing](../timeboxing/) caps *how long* an activity runs. Scrum limits WIP indirectly by fixing what enters a Sprint; Kanban limits it directly, per stage, without iterations. In software systems, the same idea appears as [Bulkhead](../bulkhead/) (a concurrency cap per dependency), [Backpressure](../backpressure/) (a downstream stage signaling that it is full so upstream slows down), and [Rate Limiting](../rate-limiting/) (a cap on arrivals per unit of time rather than on concurrent items). A WIP limit is the human-process analog of backpressure.

## Structure

```mermaid
flowchart LR
    BL[Backlog, no limit] -->|pull when room| DEV["Develop (limit 4)"]
    DEV -->|pull when room| REV["Review (limit 2)"]
    REV -->|pull when room| QA["Test (limit 2)"]
    QA --> DONE[Done]
    EXP["Expedite lane (limit 1)"] --> DEV
    QA -. full: stop starting, help test .-> DEV
```

Cards enter Develop only when it holds fewer than four items. When Test is full, developers who finish an item cannot push it onward; the review and develop columns fill, and the board makes the bottleneck obvious. The right response is to swarm on testing or to fix whatever makes testing slow, which is exactly the conversation the limit exists to provoke. The expedite lane lets one urgent item bypass ordering without suspending the limits for everyone.

## Example

The following TypeScript models a team board that enforces limits and reports flow metrics. Board tools implement the same rules; writing them down as code makes the policies explicit and testable.

```typescript
type Stage = "backlog" | "develop" | "review" | "test" | "done";
type ServiceClass = "standard" | "expedite";

interface Card {
  id: string;
  title: string;
  serviceClass: ServiceClass;
  stage: Stage;
  startedAt?: Date;
  finishedAt?: Date;
  blockedReason?: string;
}

type PullResult =
  | { ok: true; card: Card }
  | { ok: false; reason: string; suggestion: string };

const FLOW: Stage[] = ["backlog", "develop", "review", "test", "done"];

export class KanbanBoard {
  private readonly cards = new Map<string, Card>();

  constructor(
    private readonly limits: Partial<Record<Stage, number>>,
    private readonly expediteLimit = 1,
    private readonly now: () => Date = () => new Date(),
  ) {}

  add(card: Omit<Card, "stage">): void {
    this.cards.set(card.id, { ...card, stage: "backlog" });
  }

  countIn(stage: Stage): number {
    return [...this.cards.values()].filter((c) => c.stage === stage).length;
  }

  pull(cardId: string): PullResult {
    const card = this.cards.get(cardId);
    if (!card) return { ok: false, reason: `unknown card ${cardId}`, suggestion: "check the id" };
    const next = FLOW[FLOW.indexOf(card.stage) + 1];
    if (!next) return { ok: false, reason: "card is already done", suggestion: "pick another card" };
    if (card.blockedReason) {
      return { ok: false, reason: `blocked: ${card.blockedReason}`, suggestion: "swarm on the blocker" };
    }

    if (card.serviceClass === "expedite") {
      const expediting = [...this.cards.values()].filter(
        (c) => c.serviceClass === "expedite" && c.stage !== "backlog" && c.stage !== "done",
      ).length;
      if (card.stage === "backlog" && expediting >= this.expediteLimit) {
        return { ok: false, reason: "expedite lane is full", suggestion: "finish the current expedite item first" };
      }
    } else {
      const limit = this.limits[next];
      if (limit !== undefined && this.countIn(next) >= limit) {
        return {
          ok: false,
          reason: `${next} is at its limit of ${limit}`,
          suggestion: `stop starting; help clear ${next}`,
        };
      }
    }

    card.stage = next;
    if (next === "develop") card.startedAt ??= this.now();
    if (next === "done") card.finishedAt = this.now();
    return { ok: true, card };
  }

  // Little's law: average lead time = average WIP / average throughput.
  flowMetrics(windowDays: number): { wip: number; throughputPerDay: number; forecastLeadTimeDays: number } {
    const since = this.now().getTime() - windowDays * 86_400_000;
    const finished = [...this.cards.values()].filter((c) => c.finishedAt && c.finishedAt.getTime() >= since);
    const wip = [...this.cards.values()].filter((c) => c.stage !== "backlog" && c.stage !== "done").length;
    const throughputPerDay = finished.length / windowDays;
    return {
      wip,
      throughputPerDay,
      forecastLeadTimeDays: throughputPerDay > 0 ? wip / throughputPerDay : Number.POSITIVE_INFINITY,
    };
  }
}
```

In use, the board refuses to let a developer start a new ticket while review is full, and says why.

```typescript
const board = new KanbanBoard({ develop: 4, review: 2, test: 2 });

board.add({ id: "WMS-210", title: "Pick list ignores bin priority", serviceClass: "standard" });
board.add({ id: "WMS-214", title: "Cycle count export times out", serviceClass: "standard" });
board.add({ id: "WMS-219", title: "Barcode scanner double-submits", serviceClass: "standard" });
board.add({ id: "WMS-231", title: "Dock door assignment crashes", serviceClass: "expedite" });

for (const id of ["WMS-210", "WMS-214", "WMS-219"]) board.pull(id); // into develop
board.pull("WMS-210"); // develop -> review
board.pull("WMS-214"); // develop -> review, review is now full

const attempt = board.pull("WMS-219");
if (!attempt.ok) console.log(`${attempt.reason}; ${attempt.suggestion}`);
// review is at its limit of 2; stop starting; help clear review

console.log(board.pull("WMS-231").ok); // true: the expedite lane bypasses ordering, limit 1
console.log(board.flowMetrics(14));
```

The developer holding WMS-219 now reviews one of the two waiting pull requests. Over a few weeks, the team sees that review is the constraint, adopts [Pair Programming](../pair-programming/) for complex changes to shrink review time, and lowers the develop limit from four to three. The forecast lead time from `flowMetrics` falls with WIP, as Little's law predicts.

## When to use

- Work arrives continuously, as in maintenance, support, platform, or operations teams, where iterations fit awkwardly.
- Lead times are long and unpredictable, and people have many items open at once.
- Work piles up in front of one stage (review, test, deployment approval), and you want the bottleneck to become visible.
- You want to improve an existing process gradually, without reorganizing roles first. Anderson's method starts with what you do now.
- Teams already using iterations still see too much started and too little finished within each iteration.

## When to not use

- A single person works alone on one thing at a time. The limit is already one; formalizing it adds nothing.
- The workflow has no repeatable stages, for example a one-off research effort. A [Timeboxing](../timeboxing/) approach fits better.
- Management will treat idle capacity as waste and punish people for not starting new work. The limits will be quietly ignored; fix that culture first.
- The constraint is entirely outside the team, such as a monthly release window. Limits will show the queue but cannot shorten it alone; address the external constraint, for example with [Continuous Delivery](../continuous-delivery/).
- As a substitute for saying no. A WIP limit controls flow inside the system; it does not decide what should enter the backlog.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Shorter, more predictable lead times | People sometimes have nothing "of their own" to start, which feels unproductive |
| Bottlenecks become visible instead of hidden in queues | Limits set too low cause starvation and frequent idling |
| Less context switching and fewer stale branches | Limits set too high change nothing and give false comfort |
| Encourages collaboration and swarming on blocked work | Requires discipline; limits erode quietly under pressure |
| Makes forecasting possible from throughput data | Expedite policies can be abused until everything is urgent |

The central tension is between resource efficiency and flow efficiency. Traditional management optimizes for keeping each person busy, which maximizes local utilization and lengthens queues. WIP limits optimize for each work item moving quickly from start to finish, which sometimes leaves a person without new work to start. Teams resolve this by redefining "busy": when your column is full, the most productive thing you can do is help finish something downstream, improve a tool, or remove the cause of a recurring blockage. Accepting some slack in people is the price of speed in the system.

## Implementation notes

- **Map the real workflow first.** Columns should reflect how work actually moves today, including waiting states like "ready for review".
- **Start loose, then tighten.** Begin near current WIP and lower limits step by step as the team adapts; aggressive first limits cause revolt.
- **Count blocked items against the limit.** Otherwise blocking becomes a way to make room, and nothing pushes anyone to unblock.
- **Limit queues too.** "Ready for test" counts. Unlimited buffer columns quietly undo the whole practice.
- **Watch for heroics.** A single person carrying several items to "help" is a sign of a [Hero Developer](../hero-developer/) pattern and defeats the limit.
- **Measure.** Track lead time, throughput, and a cumulative flow diagram. Limits are a hypothesis; data tells you whether they help.
- **Pair with a pace you can sustain.** Lower WIP reduces the frantic multitasking that undermines [Sustainable Pace](../sustainable-pace/).

## Known uses

- The Toyota Production System used physical kanban cards to limit inventory between manufacturing stations; the software practice adapts that idea.
- Anderson's *Kanban* reports its application at Microsoft's XIT sustained engineering group and at Corbis.
- Common board tools, including Jira and Azure Boards, support per-column WIP limits.

## Related patterns

- [Timeboxing](../timeboxing/): limits duration rather than quantity; many teams use both.
- [Definition of Done](../definition-of-done/): defines when an item can leave the system and free a slot.
- [Backpressure](../backpressure/): the runtime counterpart, where a full consumer slows its producers.
- [Bulkhead](../bulkhead/): caps concurrent calls to a dependency, a WIP limit for software resources.
- [Rate Limiting](../rate-limiting/): limits arrivals per time window, not items in progress.
- [Continuous Delivery](../continuous-delivery/): removes deployment queues that WIP limits often expose.
- [Sustainable Pace](../sustainable-pace/): supported by less multitasking and steadier flow.
- [Hero Developer](../hero-developer/): an anti-pattern that undermines limits through individual overload.

## References and further reading

- David J. Anderson, *Kanban: Successful Evolutionary Change for Your Technology Business*, Blue Hole Press, 2010.
- Donald G. Reinertsen, *The Principles of Product Development Flow: Second Generation Lean Product Development*, Celeritas Publishing, 2009.
- John D. C. Little, "A Proof for the Queuing Formula: L = λW", *Operations Research*, 9(3), 1961. <https://doi.org/10.1287/opre.9.3.383>
- Eliyahu M. Goldratt and Jeff Cox, *The Goal: A Process of Ongoing Improvement*, North River Press, 1984.
- Dominica DeGrandis, *Making Work Visible: Exposing Time Theft to Optimize Work and Flow*, IT Revolution, 2017.
- Mary Poppendieck and Tom Poppendieck, *Lean Software Development: An Agile Toolkit*, Addison-Wesley, 2003.
- Agile Alliance, "Kanban", Agile Glossary. <https://agilealliance.org/glossary/kanban/>
- Wikipedia, "Kanban (development)". <https://en.wikipedia.org/wiki/Kanban_(development)>
- Wikipedia, "Little's law". <https://en.wikipedia.org/wiki/Little%27s_law>
