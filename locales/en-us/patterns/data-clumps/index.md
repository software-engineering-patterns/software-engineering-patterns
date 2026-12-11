---
title: Data Clumps
slug: data-clumps
category: code-smells
kind: code-smell
summary: The same few data items keep traveling together through fields and parameter lists without ever being made into an object of their own.
aliases: []
tags:
  - refactoring
  - parameters
  - domain-modeling
  - abstraction
related:
  - long-parameter-list
  - primitive-obsession
  - introduce-parameter-object
  - extract-class
  - preserve-whole-object
  - value-object
  - data-class
  - feature-envy
---

# Data Clumps

## Summary

Data Clumps are groups of values that keep appearing together: the same three or four fields in several classes, the same handful of parameters in many function signatures. A start time, an end time, and a time zone. A street, a city, a postal code, and a country. An amount and a currency. They clearly belong together, yet the code never says so, so every function has to accept, validate, and pass along all of them separately. The cure is to give the clump a name and a type, and then let behavior gather around it.

## Symptoms

- The same group of parameters appears, in the same or nearly the same order, in many function signatures: `(startsAt, endsAt, timeZone)` in the calendar, the booking service, the conflict checker, and the reminder scheduler.
- Several classes declare the same set of fields with matching prefixes: `billingStreet`, `billingCity`, `billingPostalCode` next to `shippingStreet`, `shippingCity`, `shippingPostalCode`.
- Database tables, API payloads, and form models repeat the same column groups.
- Validation for the group (end after start, postal code valid for country) is repeated wherever the group is received, or missing in some of those places.
- Callers sometimes pass the values in the wrong order and the compiler cannot help, because they all share a type.
- Small helper functions take the clump and compute something from it (duration, formatted address), scattered across modules.

Fowler and Beck offer a crisp test: delete one of the values. If the others no longer make sense on their own, they form a clump and want to be an object. A start time without its end time is half an idea; a postal code without its country is ambiguous.

## Why it hurts

A data clump is a missing concept. The domain has a "time slot" or an "address", but the code only has loose values, so everything that idea should own ends up somewhere else.

- **Signatures get long and fragile.** Every function that touches the concept takes three or four parameters instead of one. That alone causes the [Long Parameter List](../long-parameter-list/) smell, and adding a fifth member (a time zone added after the fact, say) means editing every signature in the chain.
- **Rules are duplicated or forgotten.** "End must be after start" should be checked once, when a slot is created. With loose values, every receiver either checks again or trusts that someone upstream did. Both are bad: the first duplicates code, the second lets invalid data in through the one path that forgot.
- **Argument mix-ups compile.** Two `Date` parameters, or two `string` parameters, can be swapped without any type error. Swapping start and end produces negative durations and inverted overlap checks that only show up in edge cases.
- **Behavior has no home.** Duration, overlap, containment, and formatting are natural operations on a time slot. Without a type to put them on, they become free functions in utility modules, often written twice.
- **It hides the domain language.** People on the team say "slot". The code says `startsAt, endsAt, timeZone`. The mismatch makes the code harder to read and to discuss.

## Causes

- **Incremental growth.** A function starts with `startsAt` and `endsAt`. Later someone adds `timeZone` to fix a bug. Each step was small, and nobody stopped to notice that the trio had become a concept.
- **Mirroring storage or transport shapes.** Database rows and JSON payloads are flat, so the code that reads them stays flat, and the flatness propagates inward.
- **Copy and paste of signatures.** A new function is written by copying a neighbor, inheriting its parameter list.
- **Reluctance to create small types.** Some teams see a two-field class as ceremony. In TypeScript, an inline object type feels cheap but rarely gets a name or behavior, so it does not fix the problem.
- **[Primitive Obsession](../primitive-obsession/).** A habit of using built-in types for domain concepts tends to leave multi-value concepts as clumps of primitives.

## Example

A meeting-room booking system passes start time, end time, and time zone through every layer.

```typescript
interface Booking {
  roomId: string;
  organizerEmail: string;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
}

function durationMinutes(startsAt: Date, endsAt: Date): number {
  return (endsAt.getTime() - startsAt.getTime()) / 60_000;
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function formatSlot(startsAt: Date, endsAt: Date, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, dateStyle: "medium", timeStyle: "short" });
  return `${fmt.format(startsAt)} to ${fmt.format(endsAt)}`;
}

class BookingService {
  constructor(private readonly bookings: Booking[] = []) {}

  book(roomId: string, organizerEmail: string, startsAt: Date, endsAt: Date, timeZone: string): Booking {
    if (endsAt <= startsAt) throw new Error("Booking must end after it starts");
    if (durationMinutes(startsAt, endsAt) > 240) throw new Error("Bookings are limited to 4 hours");
    const clash = this.bookings.find(
      (b) => b.roomId === roomId && overlaps(b.startsAt, b.endsAt, startsAt, endsAt),
    );
    if (clash) throw new Error(`Room is taken ${formatSlot(clash.startsAt, clash.endsAt, clash.timeZone)}`);
    const booking = { roomId, organizerEmail, startsAt, endsAt, timeZone };
    this.bookings.push(booking);
    return booking;
  }
}

// A call site where the order of arguments is easy to get wrong.
const service = new BookingService();
service.book("room-4b", "dana@example.com", new Date("2026-03-02T15:00:00Z"), new Date("2026-03-02T16:00:00Z"), "America/Chicago");
```

Apply the deletion test to `startsAt`, `endsAt`, and `timeZone`: none of them means much without the others. The "end after start" check lives only in `book`, so a reschedule path added next quarter has to remember to repeat it. And `overlaps` takes four dates in a row, a signature that practically invites a swapped argument.

The refactoring starts with [Introduce Parameter Object](../introduce-parameter-object/) (or [Extract Class](../extract-class/) for the fields on `Booking`), creating a `TimeSlot`. Then comes the step that pays for the whole exercise: move the behavior that uses the clump onto the new type.

```typescript
export class TimeSlot {
  private constructor(
    readonly startsAt: Date,
    readonly endsAt: Date,
    readonly timeZone: string,
  ) {}

  static of(startsAt: Date, endsAt: Date, timeZone: string): TimeSlot {
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) throw new Error("Invalid date");
    if (endsAt <= startsAt) throw new Error("A time slot must end after it starts");
    // Throws a RangeError for an unknown IANA time zone name.
    new Intl.DateTimeFormat("en-US", { timeZone });
    return new TimeSlot(new Date(startsAt), new Date(endsAt), timeZone);
  }

  get durationMinutes(): number {
    return (this.endsAt.getTime() - this.startsAt.getTime()) / 60_000;
  }

  overlaps(other: TimeSlot): boolean {
    return this.startsAt < other.endsAt && other.startsAt < this.endsAt;
  }

  format(): string {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: this.timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    });
    return `${fmt.format(this.startsAt)} to ${fmt.format(this.endsAt)}`;
  }
}

interface Booking {
  roomId: string;
  organizerEmail: string;
  slot: TimeSlot;
}

class BookingService {
  static readonly MAX_MINUTES = 240;

  constructor(private readonly bookings: Booking[] = []) {}

  book(roomId: string, organizerEmail: string, slot: TimeSlot): Booking {
    if (slot.durationMinutes > BookingService.MAX_MINUTES) throw new Error("Bookings are limited to 4 hours");
    const clash = this.bookings.find((b) => b.roomId === roomId && b.slot.overlaps(slot));
    if (clash) throw new Error(`Room is taken ${clash.slot.format()}`);
    const booking = { roomId, organizerEmail, slot };
    this.bookings.push(booking);
    return booking;
  }

  reschedule(booking: Booking, slot: TimeSlot): void {
    // Validity of the slot is already guaranteed by TimeSlot.of.
    booking.slot = slot;
  }
}

// Usage
const service = new BookingService();
const standUp = TimeSlot.of(new Date("2026-03-02T15:00:00Z"), new Date("2026-03-02T15:30:00Z"), "America/Chicago");
const booking = service.book("room-4b", "dana@example.com", standUp);
console.log(booking.slot.format(), booking.slot.durationMinutes); // "Mar 2, 2026, 9:00 AM to Mar 2, 2026, 9:30 AM" 30
```

The constructor is private and `TimeSlot.of` validates, so an invalid slot cannot exist anywhere in the system, and `reschedule` gets the check for free. `overlaps` now takes one argument of a meaningful type. Duration and formatting have a home that people will find. The slot defensively copies its dates because JavaScript `Date` objects are mutable; exposing `readonly` fields of a mutable type would otherwise let a caller change a slot after validation.

A word of warning: if you stop after introducing the parameter object and never move behavior into it, you have traded a data clump for a [Data Class](../data-class/). That is still progress, because signatures are shorter and the concept has a name, but most of the value comes from the second step.

## Refactorings that help

- [Introduce Parameter Object](../introduce-parameter-object/): replace a recurring group of parameters with a single object. Start with the signatures that appear most often.
- [Extract Class](../extract-class/): when the clump is a set of fields inside a class, pull them into their own class and hold a reference to it.
- [Preserve Whole Object](../preserve-whole-object/): once the object exists, pass it whole instead of unpacking it into its parts again at each call.
- [Move Function](../move-function/): move the free functions that operate on the clump (duration, overlap, formatting) onto the new type. This is where the smell is actually cured.
- [Replace Primitive with Object](../replace-primitive-with-object/): often useful in the same pass, for individual members of the clump such as the time zone.

## When to use

These are the situations where tolerating the smell is a reasonable choice.

- The values appear together in only one or two places, and the group has no behavior of its own. A pair of coordinates passed to a single drawing call does not need a class.
- You are at a system boundary that is flat by nature: SQL parameters, CSV columns, or an external API schema that you do not control. Keep the flat shape in the adapter, and convert to a proper type as soon as the data enters your domain.
- The function is performance-critical and runs in a tight loop where allocating objects matters measurably, such as numeric code over large arrays. Profile first; this is rarely the real bottleneck.
- The values only coincidentally appear together. If deleting one leaves the others meaningful, they are not a clump, and bundling them would couple unrelated ideas.

## When to not use

These are the situations where you should fix the smell rather than live with it.

- The same group shows up in three or more signatures or classes.
- Validation for the group is duplicated, or missing on some paths.
- A bug has come from swapping values of the same type.
- You keep writing helper functions that take the whole group as arguments; those helpers want to be methods.
- You are about to add another member to the group, which would mean editing every signature that carries it.

## Related patterns

- [Long Parameter List](../long-parameter-list/): Data Clumps are one of its most common causes. Long Parameter List is about the length of one signature; Data Clumps is about the same group recurring across many signatures and classes.
- [Primitive Obsession](../primitive-obsession/): the single-value cousin. Primitive Obsession uses a primitive where a domain type belongs; Data Clumps uses several values where one domain type belongs. They often occur together.
- [Value Object](../value-object/): the usual destination of a clump: an immutable, validated, equality-by-value type.
- [Data Class](../data-class/): what you get if you bundle the clump but leave its behavior outside.
- [Feature Envy](../feature-envy/): the free helper functions that operate on a clump are envious of a class that does not exist yet.
- [Introduce Parameter Object](../introduce-parameter-object/), [Extract Class](../extract-class/), and [Preserve Whole Object](../preserve-whole-object/): the refactorings that resolve it.

## References and further reading

- Martin Fowler, with contributions by Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code". <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "DataClump", martinfowler.com. <https://martinfowler.com/bliki/DataClump.html>
- Martin Fowler, "Introduce Parameter Object", refactoring catalog. <https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler, "Preserve Whole Object", refactoring catalog. <https://refactoring.com/catalog/preserveWholeObject.html>
- Martin Fowler, "ValueObject", martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The source of the Value Object building block.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia, "Data clump". <https://en.wikipedia.org/wiki/Data_clump>
