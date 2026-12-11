---
title: Smart Constructor
slug: smart-constructor
category: functional
kind: pattern
summary: Hide a type's raw constructor and expose a function that checks the input and returns a valid value or an explicit failure, so invalid instances can never be created.
aliases:
  - Validating Constructor
  - Checked Factory
tags:
  - type-safety
  - validation
  - domain-modeling
  - invariants
related:
  - branded-type
  - parse-dont-validate
  - value-object
  - result-type
  - option-type
  - make-illegal-states-unrepresentable
  - replace-constructor-with-factory-function
  - input-validation
---

# Smart Constructor

## Summary

A smart constructor is the only public way to create a value of some type. It checks the input against the type's rules and returns either a valid value or an explicit failure, typically a [Result Type](../result-type/) or an [Option Type](../option-type/). Because the raw constructor is hidden, every value of the type in your program is known to satisfy its rules, and code that receives one never has to check again.

## Also known as

Validating Constructor, Checked Factory. In object-oriented code the same idea appears as a static factory method with a private constructor.

## Intent

Enforce a type's [invariants](https://en.wikipedia.org/wiki/Class_invariant) at the single point of creation, so that the existence of a value is proof that it is valid, and make the possibility of failure visible in the constructor's return type.

## Problem

A clinic's booking system represents appointment slots as plain objects:

```typescript
interface TimeSlot { start: Date; end: Date }
```

The rules are simple: a slot must start before it ends, start and end on a 15-minute boundary, last no longer than four hours, and fall within opening hours. The rules are checked in the booking form's handler. Then the mobile API is added and someone copies half of the checks. Then a bulk import job creates slots from a spreadsheet and checks nothing. Then the rescheduling feature builds new slots by adding minutes to old ones, and nobody re-checks the 15-minute alignment.

Six months on, the calendar renderer crashes on a slot whose end precedes its start, the billing job charges for a 26-hour appointment, and every function that touches a `TimeSlot` has grown its own defensive `if (slot.end <= slot.start)` because nobody trusts the data. The checks are not missing; they are scattered, duplicated, and inconsistent. Each new path that creates a slot is a new chance to skip them.

The root cause is that `TimeSlot` can be constructed by anyone, from anything. The type says "two dates", while the domain says "a valid appointment window". The gap between those two statements is where the bugs live.

## Context and forces

- **Invariants belong to the type, not the caller.** The rules for a valid slot do not change depending on whether it came from a form, an API, or an import.
- **Construction happens in many places.** Every new entry point is an opportunity to forget a check.
- **Failure is normal.** User input is often invalid. Throwing exceptions for expected cases hides the failure from the type system and makes callers guess.
- **Downstream code wants certainty.** Billing, rendering, and notification code should be able to assume validity, not re-verify it.
- **Some rules need context.** "Within opening hours" depends on the clinic's configuration, so not every check fits in a plain constructor.
- **Language limits.** TypeScript is structural, so hiding a constructor takes deliberate technique: a class with a `private` constructor, a module that does not export a factory, or a [Branded Type](../branded-type/).

## Solution

Make the raw constructor inaccessible, and export a function that takes unvalidated input, checks every rule, and returns a type that makes failure explicit. The smart constructor is the type's single gate. If a value exists, it passed through the gate.

The participants are:

- **Protected type**: the type whose invariants must hold, such as `TimeSlot`. Its raw constructor is private, or its type is branded so that object literals cannot satisfy it.
- **Smart constructor**: a function such as `TimeSlot.create(start, end)` that checks the rules and returns `Result<TimeSlot, SlotError>` (or `TimeSlot | undefined` when the reason does not matter).
- **Error type**: a description of why construction failed, ideally a discriminated union, so callers can react to specific failures.
- **Derived operations**: functions that produce new values from valid ones (`slot.extendBy(minutes)`). They either preserve the invariant by construction or route back through the smart constructor.

The idea comes from the Haskell community, where a module exports a type without its data constructor and exports a checking function in its place. The HaskellWiki entry describes exactly this: keep the constructor private, export a function that enforces the rule at run time. The pattern travels well to any language with some form of [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).

## Structure

```mermaid
flowchart LR
    Form[booking form] --> SC["TimeSlot.create(start, end)"]
    Api[mobile API] --> SC
    Import[bulk import] --> SC
    SC -->|ok| Slot[TimeSlot: always valid]
    SC -->|error| Err["SlotError: reversed, misaligned, too long"]
    Slot --> Billing[billing]
    Slot --> Calendar[calendar]
    Slot --> Ext["slot.extendBy(m)"] --> SC
```

Every entry point funnels through one function. Successes become `TimeSlot` values that downstream consumers accept without rechecking. Failures come back as data, so each entry point decides how to report them: a form shows a field message, the API returns a 422, the import job writes a row to an error report. Operations that derive new slots go back through the same gate.

## Example

A small `Result` type keeps failure explicit:

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
```

The protected type has a private constructor, so `new TimeSlot(...)` does not compile outside the class, and its fields are read-only:

```typescript
type SlotError =
  | { kind: "invalid-date"; field: "start" | "end" }
  | { kind: "reversed" }
  | { kind: "misaligned"; minutes: number }
  | { kind: "too-long"; maxMinutes: number };

const SLOT_GRANULARITY_MIN = 15;
const MAX_SLOT_MIN = 240;
const MINUTE_MS = 60_000;

export class TimeSlot {
  private constructor(readonly start: Date, readonly end: Date) {}

  static create(start: Date, end: Date): Result<TimeSlot, SlotError> {
    if (Number.isNaN(start.getTime())) return err({ kind: "invalid-date", field: "start" });
    if (Number.isNaN(end.getTime())) return err({ kind: "invalid-date", field: "end" });
    if (end <= start) return err({ kind: "reversed" });

    for (const d of [start, end]) {
      const minutes = d.getUTCMinutes();
      if (minutes % SLOT_GRANULARITY_MIN !== 0 || d.getUTCSeconds() !== 0 || d.getUTCMilliseconds() !== 0) {
        return err({ kind: "misaligned", minutes });
      }
    }
    if (end.getTime() - start.getTime() > MAX_SLOT_MIN * MINUTE_MS) {
      return err({ kind: "too-long", maxMinutes: MAX_SLOT_MIN });
    }
    // Defensive copies: callers cannot mutate our dates later.
    return ok(new TimeSlot(new Date(start), new Date(end)));
  }

  get durationMinutes(): number {
    return (this.end.getTime() - this.start.getTime()) / MINUTE_MS;
  }

  // Derived values go back through the gate.
  extendBy(minutes: number): Result<TimeSlot, SlotError> {
    return TimeSlot.create(this.start, new Date(this.end.getTime() + minutes * MINUTE_MS));
  }

  overlaps(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }
}
```

Rules that need outside context get their own smart constructor layered on top. Opening hours vary per clinic, so a second function takes the configuration and returns a narrower type:

```typescript
interface OpeningHours { opensAtHourUtc: number; closesAtHourUtc: number }

declare const bookable: unique symbol;
export type BookableSlot = TimeSlot & { readonly [bookable]: true };

type BookingError = SlotError | { kind: "outside-hours" };

export function toBookableSlot(slot: TimeSlot, hours: OpeningHours): Result<BookableSlot, BookingError> {
  const startHour = slot.start.getUTCHours();
  const endHour = slot.end.getUTCHours() + slot.end.getUTCMinutes() / 60;
  const sameDay = slot.start.toISOString().slice(0, 10) === slot.end.toISOString().slice(0, 10);
  if (!sameDay || startHour < hours.opensAtHourUtc || endHour > hours.closesAtHourUtc) {
    return err({ kind: "outside-hours" });
  }
  return ok(slot as BookableSlot);
}
```

Now the entry points parse once and the core logic trusts its inputs. Notice that `bookAppointment` contains no checks at all:

```typescript
declare function saveAppointment(patientId: string, slot: BookableSlot): Promise<string>;

async function bookAppointment(patientId: string, slot: BookableSlot): Promise<string> {
  // No validation here: the type guarantees it already happened.
  return saveAppointment(patientId, slot);
}

const messages: Record<BookingError["kind"], string> = {
  "invalid-date": "Please enter a valid date and time.",
  reversed: "The appointment must end after it starts.",
  misaligned: "Appointments start and end on the quarter hour.",
  "too-long": "Appointments can be at most four hours.",
  "outside-hours": "That time is outside opening hours.",
};

export async function handleBookingForm(form: { patientId: string; start: string; end: string }) {
  const hours: OpeningHours = { opensAtHourUtc: 8, closesAtHourUtc: 18 };
  const slot = TimeSlot.create(new Date(form.start), new Date(form.end));
  if (!slot.ok) return { status: 422, message: messages[slot.error.kind] };

  const bookableSlot = toBookableSlot(slot.value, hours);
  if (!bookableSlot.ok) return { status: 422, message: messages[bookableSlot.error.kind] };

  const id = await bookAppointment(form.patientId, bookableSlot.value);
  return { status: 201, message: `Booked ${id}` };
}

// @ts-expect-error: the constructor is private
const forged = new TimeSlot(new Date(), new Date(0));
```

The `Record<BookingError["kind"], string>` table is a small bonus of modeling errors as a union: add a new failure kind and the compiler points at every place that must describe it.

## When to use

- A type has rules beyond its shape: ranges, formats, ordering between fields, non-emptiness, or consistency between parts.
- Values of the type are created from untrusted input in more than one place.
- You find the same validation repeated in several functions, or defensive checks deep inside business logic.
- Failure to construct is an expected outcome (user input, imports) and callers must handle it deliberately.
- You want a [Value Object](../value-object/) whose validity is guaranteed rather than hoped for.

## When to not use

- The type has no invariants beyond what the type system already states. A `{ name: string; quantity: number }` that accepts any values needs no gate.
- Invalid input is a programming error, not a user error, and should crash loudly. A plain constructor that throws (or an assertion) is simpler.
- The language can state the rule in the type directly. Prefer a union of literals or a non-empty tuple type over a runtime check when the type system can express it; see [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/).
- The rule depends on mutable external state that can change after construction (stock levels, account balances). A constructed value cannot stay valid against data that moves; check those rules at the moment of use.
- The type is a plain data transfer object at a system boundary whose only job is to carry raw input to a parser.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Invariants are enforced in one place, for every creation path | Every creation site must handle a failure result |
| Downstream code can trust its inputs and drop defensive checks | Private constructors complicate deserialization, ORMs, and test fixtures |
| Failure is explicit in the return type, not a surprise exception | Composite validation (collecting all errors) needs extra machinery |
| Error types document the rules and drive user-facing messages | Rules that need external context do not fit a context-free constructor |
| Derived values stay valid when operations route through the gate | Easy to bypass with a cast or reflection if the team is careless |

The central tension is between strictness at the edges and convenience everywhere else. A smart constructor moves the cost of validation to the moment of creation, where it is paid once and paid by everyone. In return, the rest of the code becomes simpler and more trustworthy. The cost shows up in places that create values in bulk or from trusted sources (database rows, test data), and the usual answer is to keep those paths going through the same gate anyway, so the guarantee has no exceptions.

## Implementation notes

- **Return a result, do not throw, for expected failures.** Reserve exceptions for genuine bugs. A `Result` with a discriminated error union lets callers handle each failure without `try`/`catch`.
- **Accumulate errors when users need them all.** A form with five invalid fields should show five messages. Validate fields independently and combine the results, a job for an [Applicative Functor](../applicative-functor/) style of composition.
- **Copy mutable inputs.** The example copies the `Date` objects; otherwise a caller could mutate them after the check and break the invariant.
- **Normalize while you check.** Trim strings, lowercase emails, round to the right precision. The constructed value should be canonical so equality comparisons work.
- **Hydrating from storage.** Rows loaded from your own database were valid when written, but rules change. Either route them through the smart constructor and handle failures (usually by logging and quarantining), or provide a clearly named `unsafeFromTrusted` used only by the repository.
- **Test the constructor exhaustively.** It is the one place the rules live, so property-based tests and boundary cases pay off here more than anywhere else.
- **Choose the hiding technique for your language.** In TypeScript: a class with a `private constructor`, a branded type whose only cast lives in the constructor module, or a module that exports the type but not the object literal shape. In Haskell: export the type without its data constructor.

## Known uses

- Haskell's `Data.List.NonEmpty.nonEmpty` takes an ordinary list and returns `Maybe (NonEmpty a)`, the textbook smart constructor.
- Rust's `NonZero::new` (for example `NonZeroU32::new`) returns `Option`, and `None` for zero.
- The web platform's `URL.parse()` returns `null` for malformed input, while `new URL()` throws; both refuse to create an invalid URL object.
- Java's `java.time.LocalDate.of(year, month, day)` rejects impossible dates such as February 30 with a `DateTimeException`.
- Schema libraries such as Zod (`safeParse`) and Effect Schema produce validated, often branded, values from unknown input, acting as smart constructors generated from a schema.

## Related patterns

- [Branded Type](../branded-type/): gives the validated value a distinct type in structurally typed languages; the brand makes the type, the smart constructor guards it.
- [Parse, Don't Validate](../parse-dont-validate/): the principle that a check should produce a more precise type; smart constructors are its main tool.
- [Value Object](../value-object/): a smart constructor is the natural way to create a value object that is always valid.
- [Result Type](../result-type/) and [Option Type](../option-type/): the return types that make failure explicit.
- [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): prefer encoding a rule in the type itself; use a smart constructor for rules the type system cannot express.
- [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/): the refactoring that creates the function a smart constructor needs.
- [Input Validation](../input-validation/): the security practice at system boundaries; a smart constructor carries its result into the domain as a type.

## References and further reading

- HaskellWiki, "Smart constructors". <https://wiki.haskell.org/Smart_constructors>
- Alexis King, "Parse, don't validate", 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Covers constrained types and their constructors in F#. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky, "Effective ML Revisited", Jane Street Tech Blog, 2011. Source of the phrase "make illegal states unrepresentable". <https://blog.janestreet.com/effective-ml-revisited/>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018, Item 1, "Consider static factory methods instead of constructors".
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. See the chapter on factories and invariants. <https://www.domainlanguage.com/ddd/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Replace Constructor with Factory Function". <https://martinfowler.com/books/refactoring.html>
- Haskell `base` documentation, "Data.List.NonEmpty". <https://hackage.haskell.org/package/base/docs/Data-List-NonEmpty.html>
- Rust standard library documentation, "NonZero". <https://doc.rust-lang.org/std/num/struct.NonZero.html>
