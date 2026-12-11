---
title: Value Object
slug: value-object
category: enterprise-application
kind: pattern
summary: A small, usually immutable object whose equality is based on the values it holds rather than on identity, such as a date range, an email address, or an amount of money.
aliases:
  - Value Type
tags:
  - poeaa
  - domain-driven-design
  - immutability
  - modeling
related:
  - money
  - entity
  - immutable-object
  - embedded-value
  - primitive-obsession
  - replace-primitive-with-object
  - change-reference-to-value
  - smart-constructor
---

# Value Object

## Summary

A Value Object models a descriptive concept, such as a date range, an email address, a quantity, or an amount of money, as an object whose identity is nothing more than its values. Two value objects with the same values are interchangeable, so equality compares values, not references. Because they are interchangeable, value objects should be immutable: you replace one, you never edit it. They are the small, sharp building blocks that keep a domain model honest.

## Also known as

Value Type. Ward Cunningham's earlier "Whole Value" pattern describes the same instinct: represent a quantity from the domain as one object that carries its own meaning, rather than as a bare number or string.

## Intent

Represent a domain concept that is defined by its attributes as a self-validating, immutable object with value-based equality, so that it can be shared, copied, compared, and passed around freely without aliasing bugs, and so that the rules about that concept live in one place.

## Problem

Picture the booking service of a small hotel chain. A booking has a guest email and a check-in and check-out date. In the first version they are plain fields:

```typescript
interface Booking {
  roomId: string;
  guestEmail: string;
  checkIn: Date;
  checkOut: Date;
}
```

Over a year, the following bugs land in the tracker:

- **Aliasing.** A staff tool copies a booking to create a similar one for a second room: `{ ...original, roomId: "204" }`. The spread copies the reference to the same `Date` objects. When the clerk extends the second stay with `copy.checkOut.setDate(copy.checkOut.getDate() + 1)`, the first booking's checkout moves too. Fowler calls this the [aliasing bug](https://martinfowler.com/bliki/AliasingBug.html), and it only exists because a mutable object is being treated as a value.
- **Scattered rules.** "Check-out must be after check-in" is enforced in the web form, the API handler, and the import job, each slightly differently. The import job accepts zero-night stays.
- **Wrong equality.** Duplicate detection does `a.checkIn === b.checkIn`, which compares references and is always false for two separately parsed dates.
- **Inconsistent normalization.** `Pat@Example.COM` and `Pat@example.com` produce two guest profiles because nobody agreed on where to normalize the email.
- **Duplicated computations.** The number of nights is computed in four places, one of which gets daylight saving time wrong because it divides local-time milliseconds by 24 hours.

Each bug is small. Together they are the [Primitive Obsession](../primitive-obsession/) smell: a domain concept with rules is represented by a general-purpose type that knows none of them.

## Context and forces

- **Some concepts have no identity.** A guest has identity (the same guest can change their email). A date range does not: two ranges covering the same nights are the same range.
- **References are cheap to share and dangerous to mutate.** Sharing an object is efficient until someone changes it in place.
- **Validation wants a single home.** If every caller validates, every caller validates differently.
- **Languages default to reference equality.** In JavaScript, `===`, `Map` keys, and `Set` membership all compare references for objects.
- **Small types have a cost.** Every new type needs construction, serialization, persistence mapping, and a name people agree on.
- **Persistence prefers flat columns.** Databases store a date range as two columns, not as an object.

## Solution

Wrap the concept in a small class that:

1. **Validates on construction.** A private constructor and a static factory (a [Smart Constructor](../smart-constructor/)) ensure no invalid instance can exist. Once you hold a `DateRange`, it is a valid range.
2. **Is immutable.** All fields are read-only, and "changing" operations return a new instance. This removes aliasing bugs entirely: sharing an immutable value is always safe. (See [Immutable Object](../immutable-object/).)
3. **Compares by value.** An `equals` method compares the attributes. When the language lets you, override equality and hashing too; in TypeScript you provide `equals` and, when you need hashed collections, a canonical string `key`.
4. **Owns its behavior.** Methods such as `nights`, `overlaps`, and `extendBy` live on the value, not in utility functions scattered around the codebase.

The participants are simply:

- **Value object**: the immutable type with value equality and domain behavior.
- **Owner**: usually an [Entity](../entity/) or another value object that holds values as attributes and replaces them rather than mutating them.

Value objects are central to [Domain-Driven Design](https://en.wikipedia.org/wiki/Domain-driven_design), where Eric Evans contrasts them with entities: an entity is defined by a thread of identity that persists through change, a value object by its attributes alone. In *Patterns of Enterprise Application Architecture* (PoEAA), Fowler presents Value Object as a base pattern and notes that the deciding question is whether equality is based on identity or on values. [Money](../money/) is the best-known value object of all and gets its own entry.

## Structure

```mermaid
classDiagram
    class Booking {
        +id: string
        +roomId: string
        +guest: EmailAddress
        +stay: DateRange
        +extend(nights)
    }
    class DateRange {
        <<value object>>
        +checkIn: string
        +checkOut: string
        +nights: number
        +overlaps(other) boolean
        +extendBy(nights) DateRange
        +equals(other) boolean
    }
    class EmailAddress {
        <<value object>>
        +value: string
        +domain: string
        +equals(other) boolean
    }
    Booking *-- DateRange
    Booking *-- EmailAddress
```

`Booking` is an entity: it has an id and its state changes over time. Its attributes `stay` and `guest` are values. When a stay is extended, the booking replaces its `DateRange` with a new one returned by `extendBy`; the old range is never modified, so any other code holding it is unaffected.

## Example

A shared error type and two value objects. Dates are stored as day numbers since the Unix epoch in UTC, which sidesteps time zones and daylight saving time for whole-day concepts like hotel nights.

```typescript
export class InvalidValueError extends Error {
  constructor(kind: string, raw: string) {
    super(`Invalid ${kind}: "${raw}"`);
    this.name = "InvalidValueError";
  }
}

const DAY_MS = 86_400_000;

function toEpochDay(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new InvalidValueError("date", iso);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) throw new InvalidValueError("date", iso);
  return ms / DAY_MS;
}

const toIso = (epochDay: number): string => new Date(epochDay * DAY_MS).toISOString().slice(0, 10);

export class DateRange {
  private constructor(private readonly start: number, private readonly end: number) {
    Object.freeze(this);
  }

  static of(checkIn: string, checkOut: string): DateRange {
    const start = toEpochDay(checkIn);
    const end = toEpochDay(checkOut);
    if (end <= start) throw new InvalidValueError("date range", `${checkIn}..${checkOut}`);
    return new DateRange(start, end);
  }

  get checkIn(): string { return toIso(this.start); }
  get checkOut(): string { return toIso(this.end); }
  get nights(): number { return this.end - this.start; }

  overlaps(other: DateRange): boolean {
    return this.start < other.end && other.start < this.end;
  }

  includesNightOf(date: string): boolean {
    const day = toEpochDay(date);
    return day >= this.start && day < this.end;
  }

  extendBy(nights: number): DateRange {
    if (!Number.isInteger(nights) || this.end + nights <= this.start) {
      throw new InvalidValueError("extension", String(nights));
    }
    return new DateRange(this.start, this.end + nights);
  }

  equals(other: DateRange): boolean {
    return this.start === other.start && this.end === other.end;
  }

  get key(): string { return `${this.checkIn}/${this.checkOut}`; }
  toString(): string { return this.key; }
  toJSON(): { checkIn: string; checkOut: string } { return { checkIn: this.checkIn, checkOut: this.checkOut }; }
}

export class EmailAddress {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static parse(raw: string): EmailAddress {
    const trimmed = raw.trim();
    const at = trimmed.lastIndexOf("@");
    if (at < 1 || at === trimmed.length - 1 || /\s/.test(trimmed)) throw new InvalidValueError("email", raw);
    // The domain part is case-insensitive; the local part is kept as entered.
    return new EmailAddress(`${trimmed.slice(0, at)}@${trimmed.slice(at + 1).toLowerCase()}`);
  }

  get domain(): string { return this.value.slice(this.value.lastIndexOf("@") + 1); }
  equals(other: EmailAddress): boolean { return this.value === other.value; }
  toString(): string { return this.value; }
  toJSON(): string { return this.value; }
}
```

The entity holds values and replaces them. It never reaches inside one to change it:

```typescript
export class Booking {
  constructor(
    readonly id: string,
    readonly roomId: string,
    private guestEmail: EmailAddress,
    private dates: DateRange,
  ) {}

  get guest(): EmailAddress { return this.guestEmail; }
  get stay(): DateRange { return this.dates; }

  extend(nights: number): void {
    this.dates = this.dates.extendBy(nights); // replace, never mutate
  }

  changeGuestEmail(email: EmailAddress): void {
    this.guestEmail = email;
  }

  conflictsWith(other: Booking): boolean {
    return this.roomId === other.roomId && this.id !== other.id && this.stay.overlaps(other.stay);
  }
}

// Usage
const stay = DateRange.of("2026-07-10", "2026-07-13");
const first = new Booking("b-1", "203", EmailAddress.parse(" Pat@Example.COM "), stay);
const second = new Booking("b-2", "204", EmailAddress.parse("pat@example.com"), stay); // sharing is safe

second.extend(1);
console.log(first.stay.toString(), second.stay.toString()); // 2026-07-10/2026-07-13 2026-07-10/2026-07-14
console.log(first.guest.equals(second.guest));              // false: local part case is preserved
console.log(stay.equals(DateRange.of("2026-07-10", "2026-07-13"))); // true
console.log(stay === DateRange.of("2026-07-10", "2026-07-13"));      // false: never use === for values

// JavaScript collections compare object references, so key by the canonical string.
const nightsByRange = new Map<string, number>();
nightsByRange.set(stay.key, stay.nights);
console.log(nightsByRange.get(DateRange.of("2026-07-10", "2026-07-13").key)); // 3

DateRange.of("2026-02-30", "2026-03-02"); // throws InvalidValueError: Invalid date: "2026-02-30"
```

Notice what disappeared. The "check-out after check-in" rule, the night count, the overlap check, and email normalization each exist exactly once. The aliasing bug from the problem cannot happen, because `extend` swaps in a new range and the shared one is frozen. And any function that receives a `DateRange` can skip validation, because an invalid one cannot be constructed.

## When to use

- A concept is defined entirely by its attributes: amounts, quantities, measurements, ranges, coordinates, addresses, identifiers such as SKUs or ISBNs, email addresses, colors.
- A primitive (`string`, `number`, `Date`) carries rules that are currently checked in several places.
- Several fields always travel together (a start and an end, an amount and a currency, a latitude and a longitude); this is the [Data Clumps](../data-clumps/) smell.
- You are sharing an object among several owners and need to rule out aliasing bugs.
- You want function signatures to say what they mean: `reserve(room: RoomNumber, stay: DateRange)` instead of `reserve(room: string, from: Date, to: Date)`.

## When to not use

- The thing has an identity that persists while its attributes change, such as a customer, an order, or a bank account. Model it as an [Entity](../entity/).
- The data is a transient carrier crossing a boundary with no behavior, such as a request payload. A [Data Transfer Object](../data-transfer-object/) is enough; convert it into value objects at the edge.
- The extra type adds nothing: a plain `number` for a loop counter or a `boolean` flag is fine.
- You only need the compiler to stop mixing up two strings, with no behavior or validation. A [Branded Type](../branded-type/) is lighter.
- In a tight numeric loop where allocating millions of small objects is measurably too slow. Keep primitives inside the hot loop and wrap the results.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Validation and domain rules live in one place | More types to name, construct, serialize, and map to storage |
| Immutable values are safe to share, cache, and use across threads | Every "change" allocates a new object |
| Value equality matches how the domain talks about the concept | JavaScript gives no native value equality; you must use `equals` and keys consistently |
| Signatures become self-documenting and type-checked | Persistence and serialization need explicit mapping code |
| Removes aliasing bugs by construction | Teams new to the idea may wrap everything, including concepts with identity |

The central tension is between expressiveness and ceremony. A primitive is effortless to create and costs nothing until its rules start leaking everywhere; a value object costs a class, a factory, and some mapping, and then pays back every time a caller can trust it without checking. Create value objects for concepts that carry rules or travel in groups, and let truly rule-free data stay primitive. Immutability is the part not to compromise on: a mutable "value object" is the worst of both worlds, with the cost of a class and the aliasing bugs of a shared reference.

## Implementation notes

- **Freeze, and make fields read-only.** `readonly` is enforced only by the compiler; `Object.freeze(this)` also stops run-time mutation. Freezing is shallow, so a value object should hold only primitives or other immutable values.
- **Never expose mutable internals.** Returning a stored `Date` or array lets callers mutate it. Store primitives (as the example does with day numbers) or return copies.
- **Provide a canonical key for collections.** `Map` and `Set` compare objects by reference. A `key` string, or an interning cache that returns the same instance for equal values, makes values usable as keys.
- **Serialize deliberately.** `toJSON` controls the wire format; a matching static parse function restores the value. Do not let a generic serializer reconstruct instances by bypassing the factory and its validation.
- **Persist as columns, not tables.** Map a value into its owner's table with [Embedded Value](../embedded-value/), or into a single column with [Serialized LOB](../serialized-lob/) when it is complex. Values rarely deserve their own table and never deserve their own identity column in the domain.
- **Arrive by refactoring.** [Replace Primitive with Object](../replace-primitive-with-object/) introduces a value object for a primitive; [Change Reference to Value](../change-reference-to-value/) turns a shared mutable object into an immutable value.
- **Test as pure functions.** Value objects have no dependencies, so their tests are fast and exhaustive: construction rules, equality, and every operation.
- **Use language support when it exists.** Java records, C# record types, and Kotlin data classes provide value equality out of the box; TypeScript does not, so keep the `equals` method close to the fields it compares.

## Known uses

- The Java platform's `java.time` types (`LocalDate`, `Duration`, `Instant`) are immutable values with value equality, a direct reaction to the mutable `java.util.Date`.
- `java.math.BigDecimal` and Python's `decimal.Decimal` are immutable numeric values.
- C# `record` types and Java `record` classes are language features designed for value-like types with structural equality.
- Microsoft's .NET microservices architecture guidance shows a `ValueObject` base class with an `Address` example in its domain-driven design chapters.
- Strings in Java, C#, Python, and JavaScript are immutable values, which is why they can be shared and used as keys without defensive copies.

## Related patterns

- [Money](../money/): a value object for amounts and currencies, with arithmetic, rounding, and allocation rules.
- [Entity](../entity/): the counterpart with identity and a lifecycle; entities hold value objects as attributes.
- [Immutable Object](../immutable-object/): the general technique; value objects add value equality and domain behavior on top.
- [Embedded Value](../embedded-value/): how to store a value object's fields inside its owner's table.
- [Primitive Obsession](../primitive-obsession/): the smell that value objects cure.
- [Replace Primitive with Object](../replace-primitive-with-object/): the refactoring that introduces a value object.
- [Change Reference to Value](../change-reference-to-value/): the refactoring that converts a shared mutable object into a value.
- [Smart Constructor](../smart-constructor/): the construction technique that guarantees every instance is valid.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The catalog entries "Value Object" and "Money". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Value Object", catalog summary on martinfowler.com. <https://martinfowler.com/eaaCatalog/valueObject.html>
- Martin Fowler, "ValueObject", martinfowler.com bliki, 2016. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Chapter 5 contrasts entities and value objects.
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. A full chapter on designing value objects.
- Dan Bergh Johnsson, Daniel Deogun, and Daniel Sawano, *Secure by Design*, Manning, 2019. Introduces "domain primitives", value objects used as a security measure. <https://www.manning.com/books/secure-by-design>
- Ward Cunningham, "The CHECKS Pattern Language of Information Integrity", in James O. Coplien and Douglas C. Schmidt (editors), *Pattern Languages of Program Design*, Addison-Wesley, 1995. Includes the "Whole Value" pattern.
- Microsoft, "Implement value objects", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/implement-value-objects>
- Wikipedia, "Value object". <https://en.wikipedia.org/wiki/Value_object>
