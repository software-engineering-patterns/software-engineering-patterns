---
title: Introduce Parameter Object
slug: introduce-parameter-object
category: refactorings
kind: refactoring
summary: Replace a group of parameters that always travel together with a single object, then give that object the behavior that belongs to the group.
aliases: []
tags:
  - refactoring
  - functions
  - parameters
  - value-objects
related:
  - preserve-whole-object
  - data-clumps
  - long-parameter-list
  - change-function-declaration
  - replace-primitive-with-object
  - value-object
  - combine-functions-into-class
  - extract-class
---

# Introduce Parameter Object

## Summary

Introduce Parameter Object takes a group of [parameters](https://en.wikipedia.org/wiki/Parameter_(computer_programming)) that keep showing up together, such as a start date and an end date, or an amount and a currency, and replaces them with one object. The immediate gain is a shorter, harder-to-misuse signature. The bigger gain comes afterward: once the group has a name and a type, you have a home for the logic that was scattered across every function that took those values, and that home often grows into a real domain concept.

## Motivation

Some values are only meaningful together. A booking does not have a "start" in isolation; it has a stay that runs from one date to another. A price is not just a number; it is a number in a currency. When code passes these values as separate arguments, three problems creep in.

First, the signatures get long and repetitive. Every function that deals with a stay takes `from: Date, to: Date`, and every caller has to remember the order. Two adjacent parameters of the same type are an invitation to swap them, and the type checker cannot help you because both are `Date`.

Second, the rules about the group are duplicated or missing. Is the end date inclusive? Can the start be after the end? Each function answers those questions on its own, usually by not answering them at all.

Third, the concept stays invisible. Nobody can search for "stay" in the codebase because it does not exist as a thing. It lives only in the habit of putting two dates next to each other.

Fowler calls this cluster of values a [Data Clump](../data-clumps/): the same three or four items appearing together in fields and parameter lists. His test is to delete one of the values and ask whether the others still make sense on their own. If not, they want to be an object. A [Long Parameter List](../long-parameter-list/) is the other common trigger. Grouping half of the parameters into one object is often the cheapest way to shorten a list without changing what the function does.

The refactoring pays off twice. The first payoff is mechanical: fewer arguments, named fields, no more ordering mistakes. The second is design: once `DateRange` exists, functions such as "does this range contain that date?" and "how many nights is this?" move onto it, and the callers get simpler again. Fowler points out that this second step is where the real value lies. A parameter object that only bundles fields is a start; one that collects the behavior around those fields changes how the code is organized.

## Mechanics

These are the steps from the second edition of *Refactoring*, adapted to TypeScript. Run the tests after each one.

1. **Create a suitable structure if one does not already exist.** Prefer a class, or at least a readonly interface, so you have a place for behavior later. Make it immutable: a [Value Object](../value-object/) compares by content and can be shared safely between callers.
2. **Run the tests.** Nothing uses the new type yet, so this only checks that it compiles.
3. **Add a parameter of the new type** to the function using [Change Function Declaration](../change-function-declaration/). Keep the old parameters for now. If the function has many callers, use the migration form: create a new function with the new signature and have the old one delegate to it.
4. **Run the tests.**
5. **Update each caller to pass an instance of the new structure.** Do this one caller at a time, running the tests after each.
6. **Replace each use of an original parameter inside the body with the corresponding element of the new object.** Then remove the original parameter. Test after each removal.
7. **Look for behavior to move.** Any logic in the function, or in its callers, that works only on the grouped values is a candidate for [Move Function](../move-function/) onto the new class. This is the step that turns a bag of fields into a concept.

In TypeScript, step 3 is easier than in many languages: you can add an optional parameter, migrate callers, then make it required. With an editor that supports the "Convert parameters to destructured object" refactoring (Visual Studio Code offers this for TypeScript), steps 3 through 6 can be partly automated, although the tool produces an anonymous object type rather than a named class. You still need to name it.

## Example

A small hotel system answers three questions about bookings: which bookings fall in a period, whether a room is free, and how much revenue a period earned. Every function takes the period as two separate dates.

```typescript
interface Booking {
  id: string;
  roomId: string;
  checkIn: Date;
  checkOut: Date;
  nightlyRateCents: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function bookingsBetween(bookings: readonly Booking[], from: Date, to: Date): Booking[] {
  return bookings.filter((b) => b.checkIn < to && b.checkOut > from);
}

export function isRoomFree(bookings: readonly Booking[], roomId: string, from: Date, to: Date): boolean {
  return !bookings.some((b) => b.roomId === roomId && b.checkIn < to && b.checkOut > from);
}

export function revenueBetween(bookings: readonly Booking[], from: Date, to: Date): number {
  let total = 0;
  for (const b of bookingsBetween(bookings, from, to)) {
    const start = Math.max(b.checkIn.getTime(), from.getTime());
    const end = Math.min(b.checkOut.getTime(), to.getTime());
    total += Math.round((end - start) / DAY_MS) * b.nightlyRateCents;
  }
  return total;
}

// Somewhere in a controller: the arguments are in the wrong order, and it compiles.
const free = isRoomFree(allBookings, "R-204", requestedCheckOut, requestedCheckIn);
```

The overlap test `checkIn < to && checkOut > from` appears twice, the clipping logic lives only inside `revenueBetween`, and nothing stops a caller from passing the end before the start.

**Step 1: create the structure.** Make it a small immutable class, and enforce the one rule every caller relied on without stating it.

```typescript
export class DateRange {
  constructor(
    readonly start: Date,
    readonly end: Date,
  ) {
    if (end.getTime() <= start.getTime()) {
      throw new RangeError(`DateRange end (${end.toISOString()}) must be after start (${start.toISOString()})`);
    }
  }
}
```

**Steps 3 to 6: change the signatures.** Add a `DateRange` parameter, migrate callers, then remove `from` and `to`. With few callers, you can do it in one move per function.

```typescript
export function bookingsBetween(bookings: readonly Booking[], period: DateRange): Booking[] {
  return bookings.filter((b) => b.checkIn < period.end && b.checkOut > period.start);
}
```

**Step 7: move behavior onto the new class.** The overlap test and the clipping calculation operate only on ranges. They belong on `DateRange`, and a booking's own stay is a range too.

```typescript
export class DateRange {
  constructor(
    readonly start: Date,
    readonly end: Date,
  ) {
    if (end.getTime() <= start.getTime()) {
      throw new RangeError(`DateRange end (${end.toISOString()}) must be after start (${start.toISOString()})`);
    }
  }

  overlaps(other: DateRange): boolean {
    return this.start < other.end && this.end > other.start;
  }

  intersection(other: DateRange): DateRange | undefined {
    if (!this.overlaps(other)) return undefined;
    const start = new Date(Math.max(this.start.getTime(), other.start.getTime()));
    const end = new Date(Math.min(this.end.getTime(), other.end.getTime()));
    return new DateRange(start, end);
  }

  get nights(): number {
    return Math.round((this.end.getTime() - this.start.getTime()) / DAY_MS);
  }
}

interface Booking {
  id: string;
  roomId: string;
  stay: DateRange;
  nightlyRateCents: number;
}

export function bookingsBetween(bookings: readonly Booking[], period: DateRange): Booking[] {
  return bookings.filter((b) => b.stay.overlaps(period));
}

export function isRoomFree(bookings: readonly Booking[], roomId: string, period: DateRange): boolean {
  return !bookings.some((b) => b.roomId === roomId && b.stay.overlaps(period));
}

export function revenueBetween(bookings: readonly Booking[], period: DateRange): number {
  return bookings.reduce((total, b) => {
    const billed = b.stay.intersection(period);
    return billed ? total + billed.nights * b.nightlyRateCents : total;
  }, 0);
}
```

The usage now reads in domain terms, and the swapped-arguments bug becomes a `RangeError` at the boundary instead of a silently wrong answer:

```typescript
const requested = new DateRange(new Date("2026-07-03"), new Date("2026-07-06"));

if (isRoomFree(allBookings, "R-204", requested)) {
  console.log(`Room R-204 is free for ${requested.nights} nights`);
}

const julyRevenue = revenueBetween(
  allBookings,
  new DateRange(new Date("2026-07-01"), new Date("2026-08-01")),
);
```

Changing `Booking` to hold a `stay: DateRange` instead of two dates was a separate step (an application of [Replace Primitive with Object](../replace-primitive-with-object/) at the field level). You do not have to do it at the same time, but once the parameter object exists, the same clump in your data structures is usually the next thing you notice.

Notice what is now possible. `DateRange` can be unit tested on its own, with edge cases like back-to-back bookings (checkout on the same day as the next check-in) that were previously spread over three functions. A future rule, such as "ranges are in the hotel's local time zone", has one place to live.

## When to use

- **When the same two to four parameters appear together in several functions.** Ranges (`start`, `end`), coordinates (`latitude`, `longitude`), money (`amount`, `currency`), and pagination (`offset`, `limit`) are classic cases.
- **When callers can swap adjacent parameters of the same type.** A named object removes ordering as a source of bugs, and a constructor can validate the relationship between the values.
- **When the same rule about the group is written in several places.** Overlap checks, distance calculations, or currency conversions repeated across functions want one home.
- **When you are shortening a [Long Parameter List](../long-parameter-list/)** and some of the parameters form a natural group. Group those; leave the unrelated ones as plain arguments.
- **As the first step toward a richer model.** A parameter object is often how a missing domain concept (a `Stay`, a `Money`, a `Coordinate`) first gets a name.

## When to not use

- **When the caller already has an object that contains the values.** If you are pulling `order.customerId` and `order.region` out of an `order` just to pass them, use [Preserve Whole Object](../preserve-whole-object/) and pass the order instead of inventing a new type.
- **When the parameters are unrelated.** Wrapping `userId`, `retryCount`, and `locale` in a `ProcessArgs` object hides a long list without making it coherent. If you cannot give the object a domain name, it is probably not a concept. Consider splitting the function instead.
- **When the grouping is only a convenience for one call site.** A single function with three parameters that never appear together elsewhere does not need a new type.
- **When you really want named arguments for configuration.** An inline options object (`{ timeoutMs, retries }`) with defaults is a reasonable TypeScript idiom for optional settings. That is a calling convention, not this refactoring: it does not try to capture a domain concept or attract behavior.
- **On a hot path where allocation measurably matters.** Creating a small object per call is almost always cheap in modern JavaScript engines, but in a tight numeric loop processing millions of points, measure before wrapping coordinates in objects.
- **Across a stable public API you cannot change.** Use the migration form of Change Function Declaration, keep the old signature as a deprecated wrapper, or leave the API alone and introduce the object only internally.

## Related patterns

- [Preserve Whole Object](../preserve-whole-object/): the sibling refactoring for when the group already exists as an object; pass that object rather than building a new one.
- [Data Clumps](../data-clumps/): the code smell this refactoring treats most directly.
- [Long Parameter List](../long-parameter-list/): a frequent symptom that a parameter object shortens.
- [Change Function Declaration](../change-function-declaration/): the mechanical step used to swap the parameters for the new object.
- [Replace Primitive with Object](../replace-primitive-with-object/): the same idea applied to a single value or a field rather than a group of parameters.
- [Value Object](../value-object/): the design that a good parameter object usually becomes: immutable, compared by content, carrying its own rules.
- [Combine Functions into Class](../combine-functions-into-class/): when the functions that share a parameter object form a family, move them onto a class built around it.
- [Extract Class](../extract-class/): the field-level counterpart, used when the same clump lives inside a class rather than in parameter lists.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 6 covers Introduce Parameter Object, with mechanics and an example of a temperature range. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Introduce Parameter Object", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry, with Java examples.
- Martin Fowler, "DataClump", martinfowler.com. The smell that most often leads to this refactoring. <https://martinfowler.com/bliki/DataClump.html>
- Martin Fowler, "ValueObject", martinfowler.com. What a parameter object tends to grow into. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The discussion of value objects and of making implicit concepts explicit.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 51, "Design method signatures carefully", recommends helper classes to shorten long parameter lists.
- Wikipedia, "Data clump". <https://en.wikipedia.org/wiki/Data_clump>
