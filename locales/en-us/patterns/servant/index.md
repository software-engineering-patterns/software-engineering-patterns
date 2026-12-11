---
title: Servant
slug: servant
category: object-oriented-design
kind: pattern
summary: Put an operation shared by several unrelated classes into one helper object that receives the objects it serves as parameters, instead of copying the operation into each class.
aliases:
  - Helper object
tags:
  - behavioral
  - reuse
  - interfaces
related:
  - strategy
  - visitor
  - delegation
  - domain-service
  - mixin
  - command
  - god-object
---

# Servant

## Summary

A Servant is an object that provides one coherent piece of behavior to a whole group of classes. The served classes implement a small interface that exposes just what the servant needs, and the servant's methods take a served object as a parameter and act on it. The behavior is written once, the served classes stay focused on their own job, and new classes join the group by implementing the interface.

## Also known as

Helper object. Be careful with the name in distributed systems: in CORBA (Common Object Request Broker Architecture) and its successors, a "servant" is the programming-language object that implements a remote object's interface, which is an unrelated idea.

## Intent

Define common functionality for a group of classes in one place, without placing it in each class and without forcing those classes into a shared inheritance hierarchy.

## Problem

A field-service company's scheduling module has three kinds of things on a calendar: customer appointments, delivery slots for parts, and maintenance windows for internal systems. They come from different teams and have little in common beyond having a start and an end. Each class has its own fields (customer name, address, affected system) and its own rules.

All three need the same handful of operations: shift by some minutes, move to a new start while keeping the duration, and snap into business hours when a planner drops them on a weekend or after closing time. The first team wrote `postpone` on `Appointment`. The second team copied it into `DeliverySlot` and fixed a daylight-saving bug along the way. The third team copied the original, without the fix, into `MaintenanceWindow`. Now business hours change from 9:00 to 8:00, and someone has to find and edit three slightly different copies.

The obvious alternative, a shared `CalendarItem` base class, does not fit either. `DeliverySlot` already extends a logistics base class, `MaintenanceWindow` comes from a library, and forcing everything into one hierarchy to share four methods would couple three teams' models together.

## Context and forces

- **Shared behavior, unrelated classes.** The operation is identical across classes that have no natural common superclass.
- **Single inheritance.** TypeScript, Java, and C# allow one base class, and it is often already taken.
- **Behavior has its own dependencies.** Snapping to business hours needs a calendar and time zone rules that the served classes should not have to know about.
- **The served classes should stay small.** Adding the same four methods to every class makes each one bigger and harder to read, and duplicates tests.
- **The contract must be narrow.** The shared logic needs only a start and an end. Exposing more invites the logic to grow into places it does not belong.
- **Discoverability matters.** If the behavior lives outside the class, readers must know where to look for it.

## Solution

Identify the minimal data and operations the shared behavior needs and express them as an interface (here `Schedulable`, with `getWindow` and `setWindow`). Each served class implements that interface. Write a servant class whose methods take a `Schedulable` parameter and implement the behavior entirely in terms of the interface.

There are two ways to use it:

1. **The client calls the servant directly**, passing the served object: `scheduler.snapToBusinessHours(slot)`. The served object is passive.
2. **The served object asks the servant**, passing itself: `appointment.postpone(30, scheduler)` internally calls `scheduler.shiftBy(this, 30)`. Clients keep a familiar method on the domain object, and the logic still lives in one place.

Participants:

- **Servant** (`SchedulingServant`): implements the shared behavior; holds any configuration it needs, such as business hours.
- **Serviced interface** (`Schedulable`): declares what the servant needs from the objects it serves.
- **Serviced classes** (`Appointment`, `DeliverySlot`, `MaintenanceWindow`): implement the interface and otherwise go about their business.
- **Client**: decides when the behavior runs, either through the servant or through a served object.

How is this different from [Strategy](../strategy/)? A strategy is one of several interchangeable algorithms that a single context delegates to. A servant is usually one implementation serving many different classes; the variation is in who is served, not in how the work is done. A servant can also be swapped, but that is not its point.

## Structure

```mermaid
classDiagram
    class Schedulable {
        <<interface>>
        +id string
        +getWindow() TimeWindow
        +setWindow(window) void
    }
    class SchedulingServant {
        -hours: BusinessHours
        +shiftBy(item, minutes) void
        +moveTo(item, start) void
        +snapToBusinessHours(item) void
        +overlaps(a, b) boolean
    }
    class Appointment
    class DeliverySlot
    class MaintenanceWindow
    class Planner
    Schedulable <|.. Appointment
    Schedulable <|.. DeliverySlot
    Schedulable <|.. MaintenanceWindow
    SchedulingServant ..> Schedulable : operates on
    Planner --> SchedulingServant : calls
    Appointment ..> SchedulingServant : may delegate to
```

The servant depends only on the interface. The three served classes depend on nothing new except, in the second usage style, the servant itself. The planner (the client) uses the servant to operate on any mix of calendar items. Adding a fourth kind of item means implementing two methods, not copying a family of algorithms.

## Example

```typescript
interface TimeWindow { readonly start: Date; readonly end: Date }

interface Schedulable {
  readonly id: string;
  getWindow(): TimeWindow;
  setWindow(window: TimeWindow): void;
}

class Appointment implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly customerName: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }

  // Usage style 2: the served object delegates to the servant.
  postpone(minutes: number, servant: SchedulingServant): void {
    servant.shiftBy(this, minutes);
  }
}

class DeliverySlot implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly address: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }
}

class MaintenanceWindow implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly system: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }
}
```

The servant holds the business rules and the configuration they need. It never asks what concrete class it has been given:

```typescript
interface BusinessHours {
  openHour: number;  // UTC hour, inclusive
  closeHour: number; // UTC hour, exclusive
  closedWeekdays: readonly number[]; // 0 = Sunday
}

const MINUTE = 60_000;

class SchedulingServant {
  constructor(private readonly hours: BusinessHours) {}

  shiftBy(item: Schedulable, minutes: number): void {
    const { start, end } = item.getWindow();
    item.setWindow({
      start: new Date(start.getTime() + minutes * MINUTE),
      end: new Date(end.getTime() + minutes * MINUTE),
    });
  }

  moveTo(item: Schedulable, newStart: Date): void {
    const { start, end } = item.getWindow();
    const duration = end.getTime() - start.getTime();
    item.setWindow({ start: newStart, end: new Date(newStart.getTime() + duration) });
  }

  snapToBusinessHours(item: Schedulable): void {
    const { start, end } = item.getWindow();
    const duration = end.getTime() - start.getTime();
    const openMs = (this.hours.closeHour - this.hours.openHour) * 60 * MINUTE;
    if (duration > openMs) throw new RangeError(`${item.id} is longer than a business day`);

    let candidate = this.nextOpenInstant(start);
    if (candidate.getTime() + duration > this.closingOf(candidate).getTime()) {
      const nextDay = new Date(Date.UTC(candidate.getUTCFullYear(), candidate.getUTCMonth(), candidate.getUTCDate() + 1));
      candidate = this.nextOpenInstant(nextDay);
    }
    this.moveTo(item, candidate);
  }

  overlaps(a: Schedulable, b: Schedulable): boolean {
    const x = a.getWindow();
    const y = b.getWindow();
    return x.start < y.end && y.start < x.end;
  }

  private closingOf(day: Date): Date {
    return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), this.hours.closeHour));
  }

  private nextOpenInstant(from: Date): Date {
    let cursor = new Date(from);
    for (let i = 0; i < 14; i++) {
      if (!this.hours.closedWeekdays.includes(cursor.getUTCDay())) {
        const opening = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate(), this.hours.openHour));
        if (cursor < opening) return opening;
        if (cursor < this.closingOf(cursor)) return cursor;
      }
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate() + 1));
    }
    throw new Error("no business hours in the next two weeks");
  }
}
```

The planner uses one servant across all three kinds of item:

```typescript
const scheduler = new SchedulingServant({ openHour: 8, closeHour: 17, closedWeekdays: [0, 6] });
const at = (iso: string) => new Date(iso);

const visit = new Appointment("apt-311", "R. Okafor", { start: at("2026-12-11T09:00Z"), end: at("2026-12-11T10:00Z") });
const parts = new DeliverySlot("dlv-88", "14 Mill Lane", { start: at("2026-12-12T10:00Z"), end: at("2026-12-12T12:00Z") });
const patch = new MaintenanceWindow("mnt-7", "billing-db", { start: at("2026-12-11T16:00Z"), end: at("2026-12-11T18:00Z") });

// Usage style 1: the client calls the servant.
for (const item of [visit, parts, patch]) scheduler.snapToBusinessHours(item);

// Usage style 2: the served object delegates.
visit.postpone(30, scheduler);

console.log(parts.getWindow().start.toISOString()); // 2026-12-14T08:00:00.000Z (Saturday moved to Monday)
console.log(patch.getWindow().start.toISOString()); // 2026-12-14T08:00:00.000Z (did not fit before Friday's close)
console.log(scheduler.overlaps(parts, patch));       // true: the planner should resolve the clash
```

When the business hours change, one constructor argument changes. When the daylight-saving or holiday rules change, one class changes and one test suite covers every kind of item.

## When to use

- Several classes with no useful common ancestor need the same operation, and you are copying it between them.
- The shared operation needs only a small, stable slice of each class (a position, a time window, a price, an address).
- The operation has dependencies or configuration (calendars, tax tables, a clock) that the served classes should not carry.
- You want to keep domain classes small and focused, with cross-cutting arithmetic in one tested place.
- Inheritance is unavailable or undesirable because the classes already extend something else or belong to different teams.

## When to not use

- The behavior belongs to one class and uses most of its data. Put it on that class; moving it out invites [Feature Envy](../feature-envy/) and an [Anemic Domain Model](../anemic-domain-model/).
- You need several interchangeable algorithms for the same job. That is [Strategy](../strategy/).
- The operation must behave differently for each concrete class. A servant that switches on type has become a poor [Visitor](../visitor/); use Visitor or polymorphism instead.
- The servant would need to see private details of every served class. A wide serviced interface leaks encapsulation; reconsider the boundary.
- The language gives you a lighter tool, such as a plain function over an interface, a [Mixin](../mixin/), or extension methods, and the servant has no state. In TypeScript, a module of functions over `Schedulable` is often enough.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Shared behavior is written and tested once | Behavior lives away from the data, so readers must know the servant exists |
| Works across unrelated class hierarchies | The serviced interface can grow until it exposes too much |
| Served classes stay small and focused | Easy to drift into a procedural "utility" class that knows about everything |
| Servant can carry configuration and dependencies | Served objects that delegate must be handed a servant, adding a parameter or dependency |
| New classes join by implementing a narrow interface | Getters and setters on the interface can weaken invariants of the served classes |

The central tension is between reuse and cohesion. A servant removes duplication without inheritance, but it pulls behavior away from the objects it changes. That is the right trade when the behavior is genuinely generic (time arithmetic, geometry, formatting) and the interface is tiny. It is the wrong trade when the behavior is really part of one class's responsibilities, because then the servant grows into a [God Object](../god-object/) that manipulates passive data holders.

## Implementation notes

- **Design the interface from the servant's needs.** List exactly what the servant reads and writes, and expose no more. Two methods is a good size.
- **Prefer returning new values to setting fields.** If served objects can be immutable, give the servant functions like `shifted(window, minutes)` and let each class decide how to apply the result. That keeps invariants inside the served classes.
- **Keep servants stateless or configuration-only.** A servant that accumulates state per call cannot be shared safely.
- **Inject the servant.** Treat it like any other collaborator and pass it through constructors or [Dependency Injection](../dependency-injection/), especially when served objects delegate to it.
- **Name it for the service.** `SchedulingServant`, `MoveServant`, or simply `Scheduler` is fine; avoid `Helper` or `Utils`, which attract unrelated code.
- **Testing.** Test the servant against a minimal fake that implements the interface. Each served class then needs only a test that its implementation of the interface is correct.

## Known uses

- The Wikipedia article on the pattern uses geometric shapes and a `MoveServant` that moves any `Movable` shape, with both usage styles described above.
- Pecinovský, Pavlíčková, and Pavlíček used the servant as an early, simple pattern in their "design patterns first" approach to teaching programming.
- Java's `java.util.Collections` class provides algorithms such as `sort`, `shuffle`, and `reverse` that operate on any `List`: the stateless, static form of a servant.
- In [Domain-Driven Design](https://en.wikipedia.org/wiki/Domain-driven_design), a [Domain Service](../domain-service/) that operates on several entities through their interfaces is a servant with a domain name.

## Related patterns

- [Strategy](../strategy/): one context, many interchangeable algorithms; Servant is one algorithm serving many classes.
- [Visitor](../visitor/): also keeps operations outside the classes they act on, but dispatches on the concrete class; Servant ignores it.
- [Delegation](../delegation/): the served object handing work to the servant is delegation with the servant as delegate.
- [Domain Service](../domain-service/): the DDD name for stateless domain behavior that does not belong to one entity.
- [Mixin](../mixin/): shares behavior by composing it into each class instead of keeping it in a separate object.
- [Command](../command/): wraps one request as an object; a servant wraps a family of related operations over a type.
- [God Object](../god-object/): what a servant becomes when its interface and responsibilities grow unchecked.

## References and further reading

- Rudolf Pecinovský, Jarmila Pavlíčková, and Luboš Pavlíček, "Let's Modify the Objects-First Approach into Design-Patterns-First", *Proceedings of the 11th Annual Conference on Innovation and Technology in Computer Science Education (ITiCSE)*, ACM, 2006.
- Wolfgang Pree, *Design Patterns for Object-Oriented Software Development*, Addison-Wesley, 1995. Analyzes how frameworks separate shared behavior from the classes it serves through template and hook methods.
- Wikipedia, "Servant (design pattern)". <https://en.wikipedia.org/wiki/Servant_(design_pattern)>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. For the contrast with Strategy and Visitor.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. See the discussion of Services.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Move Function" and "Extract Class" for moving shared behavior. <https://martinfowler.com/books/refactoring.html>
- Michi Henning and Steve Vinoski, *Advanced CORBA Programming with C++*, Addison-Wesley, 1999. For the unrelated CORBA meaning of "servant".
