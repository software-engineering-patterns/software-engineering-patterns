---
title: Event Storming
slug: event-storming
category: domain-driven-design
kind: pattern
summary: A collaborative workshop in which developers and domain experts map a business process as a timeline of domain events on sticky notes, to discover the domain, its problems, and its boundaries quickly.
aliases:
  - EventStorming
  - Event Storm
tags:
  - collaborative-modeling
  - workshop
  - domain-discovery
  - strategic-design
related:
  - domain-event
  - bounded-context
  - ubiquitous-language
  - aggregate
  - core-domain
  - context-map
  - event-sourcing
  - user-story
---

# Event Storming

## Summary

Event Storming is a workshop format created by Alberto Brandolini in which the people who know a business and the people who build its software model a process together on a very long wall. They start by writing domain events (things that happened, in the past tense, such as "Order Placed") on orange sticky notes, arrange them on a timeline, and then layer on commands, actors, policies, external systems, and open questions. In a few hours it surfaces the shared understanding, the disagreements, and the natural boundaries that would take weeks of interviews to find.

## Also known as

EventStorming (Brandolini's own spelling, as one word). Practitioners also say "an event storm" for a single session.

## Intent

Build a shared, explicit understanding of a business domain fast, by putting everyone with relevant knowledge in one room and letting them model the domain's behavior as events in time, so that gaps, conflicts, and boundaries become visible before anyone writes code.

## Problem

An online retailer wants to rebuild its returns process. Today returns run through an aging back-office application, a set of warehouse spreadsheets, and a lot of email. Engineering has received a 40-page requirements document written by a business analyst after interviewing each department separately.

The document is careful and still wrong in ways nobody can see. Customer service believes a refund is issued as soon as the courier scans the parcel. Finance believes refunds wait until the warehouse inspects the item. The warehouse knows that damaged items go to a liquidation partner whose credit notes finance never reconciles. Each department described its own slice accurately. Nobody described the handoffs, because no single person owns them, and the analyst never had all of them in one room.

If engineering builds from this document, it will discover the contradictions one production incident at a time. If it schedules more interviews, it will collect more accurate slices and still miss the joins. What the team needs is a way to make the whole process visible at once, to the people who each hold a piece of it, cheaply enough to do it this week.

## Context and forces

- **Knowledge is distributed.** No one person understands the end-to-end process; it lives in many heads and departments.
- **Specifications hide disagreement.** Documents written from separate interviews smooth over the places where people's mental models conflict.
- **Experts' time is scarce.** You might get a day of the right people, not a month.
- **Technical notation excludes people.** UML and data models invite developers and silence everyone else.
- **Behavior matters more than structure early on.** What happens, in what order, and why, reveals more about a domain than its nouns do.
- **Workshops can derail.** Without facilitation, the loudest voice or the most senior person shapes the model.

## Solution

Invite the right mix of people (domain experts, developers, product, operations, sometimes customers), give them an unlimited modeling surface such as a long roll of paper or a large digital whiteboard, plenty of sticky notes in a few colors, and markers. Then model in rounds, each adding a layer:

1. **Chaotic exploration.** Everyone writes [domain events](../domain-event/) relevant to the process, one per sticky note, phrased in the past tense: "Return Requested", "Parcel Received", "Item Inspected", "Refund Issued". No discussion yet, no ordering, quantity over quality.
2. **Enforce the timeline.** Arrange the events left to right in time. Duplicates and disagreements jump out: two names for the same event, or two departments putting the same event in different places.
3. **Mark hot spots.** Anything confusing, contested, or painful gets a hot spot note (often bright pink or red). "Who decides an item is damaged?" "Refunds take 14 days and customers hate it."
4. **Add people and systems.** Note the actors who trigger events and the external systems involved, such as the courier or the payment provider.
5. **Find pivotal events and boundaries.** Some events mark a clear change of phase ("Item Inspected") and divide the timeline into areas with different language and owners. These are candidates for [Bounded Contexts](../bounded-context/).
6. **Go deeper where it matters.** For a process-level or design-level session, add commands (blue), the policies that react to events ("whenever an item passes inspection, issue a refund", lilac), read models that inform decisions (green), and the [Aggregates](../aggregate/) or rules that accept or reject commands (large pale yellow).

Brandolini describes three main flavors that apply this same grammar at different depths:

- **Big Picture**: a whole business line, many departments, focused on discovery, hot spots, and boundaries.
- **Process Modeling**: one process in detail, with commands, policies, and read models.
- **Software Design**: designing the actual model, adding aggregates and their rules, close to code.

The participants are:

- **Facilitator**: prepares the space, explains the notation as it is needed, and keeps the group moving.
- **Domain experts**: provide the knowledge and the vocabulary.
- **Developers and designers**: ask questions, challenge assumptions, and later turn the model into software.
- **The wall**: the shared, visible model that everyone edits.

The color conventions above are common but not a standard; Brandolini's own notation has evolved over the years. Pick a legend, put it on the wall, and stay consistent within the session.

## Structure

```mermaid
flowchart LR
    A([Customer]) --> C1[Request Return]
    C1 --> E1{{Return Requested}}
    E1 --> P1[/Policy: whenever a return is requested, issue a label/]
    P1 --> C2[Issue Return Label]
    C2 --> X1[(Courier system)]
    X1 --> E2{{Return Label Issued}}
    E2 --> E3{{Parcel Received}}
    E3 --> C3[Record Inspection]
    C3 --> E4{{Item Inspected}}
    E4 --> P2[/Policy: if resellable, refund in full/]
    P2 --> C4[Issue Refund]
    C4 --> E5{{Refund Issued}}
    H>Hot spot: who decides damage?] -.- E4
```

Read the diagram left to right, as you would read the wall. Actors issue commands. Commands, if accepted, produce events (the hexagons here stand in for orange stickies). Policies react to events by issuing further commands, sometimes through external systems. The hot spot is attached to the event where the group disagreed. Gaps in this chain, such as an event with no cause or a command with no outcome, are exactly what the session is meant to expose.

## Example

Event Storming itself happens with people and paper, not code. Its value for developers is how directly a design-level session translates into software. Suppose the returns session produced this flow, and the group agreed that a "return case" enforces the rules. Here is a TypeScript model that follows the wall closely.

```typescript
// Domain events: the orange stickies, named exactly as on the wall.
export type ReturnEvent =
  | { type: "ReturnRequested"; returnId: string; orderId: string; sku: string; reason: string; at: Date }
  | { type: "ReturnLabelIssued"; returnId: string; trackingNumber: string; at: Date }
  | { type: "ParcelReceived"; returnId: string; warehouseId: string; at: Date }
  | { type: "ItemInspected"; returnId: string; condition: "resellable" | "damaged"; at: Date }
  | { type: "RefundIssued"; returnId: string; amountCents: number; at: Date };

// Commands: the blue stickies.
export type ReturnCommand =
  | { type: "RequestReturn"; returnId: string; orderId: string; sku: string; reason: string; deliveredAt: Date }
  | { type: "RecordInspection"; returnId: string; condition: "resellable" | "damaged" }
  | { type: "IssueRefund"; returnId: string; amountCents: number };

export class ReturnRejected extends Error {}

const RETURN_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

// The aggregate: the large yellow sticky that accepts or rejects commands.
export class ReturnCase {
  private status: "none" | "requested" | "received" | "inspected" | "refunded" = "none";
  private condition: "resellable" | "damaged" | null = null;

  static fromHistory(events: readonly ReturnEvent[]): ReturnCase {
    const rc = new ReturnCase();
    for (const e of events) rc.apply(e);
    return rc;
  }

  handle(command: ReturnCommand, now: Date): ReturnEvent[] {
    switch (command.type) {
      case "RequestReturn": {
        if (this.status !== "none") throw new ReturnRejected("Return already exists");
        const ageDays = (now.getTime() - command.deliveredAt.getTime()) / DAY_MS;
        if (ageDays > RETURN_WINDOW_DAYS) throw new ReturnRejected("Outside the return window");
        const { returnId, orderId, sku, reason } = command;
        return [{ type: "ReturnRequested", returnId, orderId, sku, reason, at: now }];
      }
      case "RecordInspection": {
        if (this.status !== "received") throw new ReturnRejected("Parcel has not arrived");
        return [{ type: "ItemInspected", returnId: command.returnId, condition: command.condition, at: now }];
      }
      case "IssueRefund": {
        if (this.status !== "inspected") throw new ReturnRejected("Item not inspected yet");
        if (this.condition !== "resellable") throw new ReturnRejected("Damaged items follow the liquidation path");
        return [{ type: "RefundIssued", returnId: command.returnId, amountCents: command.amountCents, at: now }];
      }
    }
  }

  apply(event: ReturnEvent): void {
    switch (event.type) {
      case "ReturnRequested":
        this.status = "requested";
        break;
      case "ReturnLabelIssued":
        break; // no state change needed for the rules above
      case "ParcelReceived":
        this.status = "received";
        break;
      case "ItemInspected":
        this.status = "inspected";
        this.condition = event.condition;
        break;
      case "RefundIssued":
        this.status = "refunded";
        break;
    }
  }
}
```

Policies, the lilac stickies, become small reactions to events. The hot spot about damaged items stays visible in the code as an explicit branch instead of an accident.

```typescript
interface OrderLines {
  paidPriceCents(orderId: string, sku: string): Promise<number>;
}

interface CommandBus {
  send(command: ReturnCommand): Promise<void>;
}

interface LiquidationQueue {
  enqueue(returnId: string): Promise<void>;
}

// Policy: "Whenever an item is inspected as resellable, refund the price paid."
export function refundOnResellableInspection(
  orders: OrderLines,
  commands: CommandBus,
  liquidation: LiquidationQueue,
  lookup: (returnId: string) => Promise<{ orderId: string; sku: string }>,
) {
  return async (event: ReturnEvent): Promise<void> => {
    if (event.type !== "ItemInspected") return;
    if (event.condition === "damaged") {
      await liquidation.enqueue(event.returnId); // resolved hot spot: damaged goes to liquidation
      return;
    }
    const { orderId, sku } = await lookup(event.returnId);
    const amountCents = await orders.paidPriceCents(orderId, sku);
    await commands.send({ type: "IssueRefund", returnId: event.returnId, amountCents });
  };
}

// Usage: replay the history of one return and handle a new command.
const history: ReturnEvent[] = [
  { type: "ReturnRequested", returnId: "R-301", orderId: "O-9912", sku: "JKT-M-NAVY", reason: "too small", at: new Date("2026-12-02") },
  { type: "ReturnLabelIssued", returnId: "R-301", trackingNumber: "1Z999AA10123456784", at: new Date("2026-12-02") },
  { type: "ParcelReceived", returnId: "R-301", warehouseId: "WH-DAL", at: new Date("2026-12-08") },
];
const returnCase = ReturnCase.fromHistory(history);
const newEvents = returnCase.handle({ type: "RecordInspection", returnId: "R-301", condition: "resellable" }, new Date());
console.log(newEvents.map((e) => e.type)); // ["ItemInspected"]
```

Two things are worth noticing. First, the names in the code are the names the warehouse and finance staff agreed on in the room, which is the [Ubiquitous Language](../ubiquitous-language/) at work. Second, nothing here requires [Event Sourcing](../event-sourcing/). The `fromHistory` method happens to rebuild state from events, but you could store `ReturnCase` as a row and publish the events through an outbox. Event Storming is a discovery technique; it does not dictate persistence.

## When to use

- Starting a new product or a major rewrite in a domain the team does not yet understand.
- A process crosses several departments and nobody owns it end to end.
- You suspect the requirements hide disagreements between groups.
- You need to find [Bounded Context](../bounded-context/) boundaries, or decide which part is the [Core Domain](../core-domain/), before splitting a monolith.
- Onboarding new developers into a complex domain quickly.
- Designing an event-driven system, where events are the integration surface anyway.
- Exploring a recurring operational problem where everyone sees only their own symptom.

## When to not use

- The domain is simple, well understood, and mostly CRUD. A short conversation and a few [User Stories](../user-story/) are enough.
- You cannot get domain experts in the room. A workshop of developers guessing at the business produces confident fiction.
- The goal is a detailed specification of a single screen or API. Event Storming finds processes and boundaries; it does not replace UI design or interface contracts.
- The organization punishes visible disagreement. Hot spots will stay hidden, and the wall will reflect the official story, not the real one.
- You need precise, data-heavy rules (for example tax tables). Capture the events here, then use example-based techniques or decision tables for the rule details.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Surfaces cross-team knowledge and conflicts in hours instead of weeks | Requires the right people at the same time, which is expensive to arrange |
| Low-tech notation lets nonengineers participate fully | Quality depends heavily on facilitation skill |
| Produces a model that maps directly to events, commands, and aggregates | The wall is a snapshot; it goes stale unless captured and revisited |
| Reveals natural boundaries for bounded contexts and teams | Can create a false sense of completeness about areas nobody in the room knew |
| Builds shared language and trust between business and engineering | Remote sessions lose some energy and need more structure |

The central tension is between breadth and depth. A Big Picture session covers a whole business line and finds the important problems, but stays too coarse to design from. A design-level session is precise enough to drive code, but only for one process, and you can easily spend it on a part of the business that does not matter. The usual resolution is to run them in that order: go broad first to find hot spots and the core, then go deep only where the broad session showed it is worth it.

## Implementation notes

- **Prepare the room.** Remove chairs from the center, clear a long wall, and buy more sticky notes than you think you need. For remote sessions, set up a digital whiteboard with a fixed legend and practice the tool beforehand.
- **Invite the people with questions and the people with answers.** Domain experts and the developers who will build the system are both essential; managers who only want a status report are not.
- **Use past-tense verbs for events.** "Payment Captured", not "Capture Payment" or "Payment". The grammar forces people to talk about facts.
- **Let disagreement show.** Duplicate or conflicting events are signals, not mistakes. Mark them as hot spots and discuss them later.
- **Photograph and digitize.** Capture the wall at the end, and turn the key outcomes (events, boundaries, hot spots) into documents the team actually uses, such as a [Context Map](../context-map/).
- **Do not let developers take over.** Commands, aggregates, and read models are for later rounds. In a Big Picture session they distract from discovery.
- **Repeat.** A second session a few weeks later, after some building, usually finds what the first one missed.

## Related patterns

- [Domain Event](../domain-event/): the building block of the workshop, and often of the resulting code.
- [Bounded Context](../bounded-context/): the workshop's pivotal events and language shifts suggest where context boundaries lie.
- [Ubiquitous Language](../ubiquitous-language/): the vocabulary the group agrees on at the wall.
- [Aggregate](../aggregate/): the consistency boundary identified in design-level sessions.
- [Core Domain](../core-domain/): Big Picture sessions help reveal which part of the business deserves the most investment.
- [Context Map](../context-map/): a natural follow-up artifact that records relationships between the contexts found.
- [Event Sourcing](../event-sourcing/): a persistence pattern that stores events; it pairs well with Event Storming but is independent of it.
- [User Story](../user-story/): describes individual pieces of value for planning; Event Storming describes the whole flow they fit into.

## References and further reading

- Alberto Brandolini, *Introducing EventStorming*, Leanpub, published incrementally since 2015. <https://leanpub.com/introducing_eventstorming>
- Alberto Brandolini, "Introducing Event Storming", Ziobrando's Lair (blog), November 2013. The first public description of the technique. <https://ziobrando.blogspot.com/2013/11/introducing-event-storming.html>
- EventStorming official site. <https://www.eventstorming.com/>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016, chapter 7, "Acceleration and Management Tools". <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021, chapter 12, "EventStorming". <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- DDD Crew, "EventStorming Glossary and Cheat Sheet", GitHub. <https://github.com/ddd-crew/eventstorming-glossary-cheat-sheet>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Wikipedia, "Event storming". <https://en.wikipedia.org/wiki/Event_storming>
