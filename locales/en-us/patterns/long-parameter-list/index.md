---
title: Long Parameter List
slug: long-parameter-list
category: code-smells
kind: code-smell
summary: A function that takes so many parameters that call sites are hard to read, easy to get wrong, and painful to change.
aliases:
  - Too Many Parameters
tags:
  - readability
  - refactoring
  - api-design
  - maintainability
related:
  - introduce-parameter-object
  - preserve-whole-object
  - replace-parameter-with-query
  - remove-flag-argument
  - data-clumps
  - flag-argument
  - primitive-obsession
  - combine-functions-into-class
---

# Long Parameter List

## Summary

A Long Parameter List is a function signature with so many parameters that you cannot read a call and know what each argument means. Callers have to count positions, values of the same type are easy to swap, and every new option forces a change to every call site. In *Refactoring*, Fowler and Beck note that early programming advice told people to pass everything as parameters to avoid [global variables](https://en.wikipedia.org/wiki/Global_variable), which was right, but long lists turned out to be confusing in their own way. The cure is usually to find the concepts hiding among the parameters and give them names.

## Symptoms

- Call sites with five or more positional arguments, especially runs of the same type: `schedule("p_19", "dr_4", start, end, "America/Chicago", "loc_2", false, true, 30, "")`.
- Boolean and `null` literals in argument lists, whose meaning you can only learn from the signature.
- The same group of parameters (`start`, `end`, `timeZone`) appearing together in several signatures. That group is a [Data Clump](../data-clumps/).
- Parameters passed through several layers untouched, only to be used by a function deep in the call stack ("tramp data").
- Parameters that the function could compute itself from another argument it already receives.
- Adding a new option means editing a dozen call sites, most of which pass the default.
- Linters complain, for example ESLint's `max-params` rule.

## Why it hurts

- **Swapped arguments compile.** `bookAppointment(patientId, providerId, ...)` and `bookAppointment(providerId, patientId, ...)` are both type-correct when both IDs are strings. The bug shows up in production, booking a patient as a doctor.
- **Call sites are unreadable.** `true, false, 30, null` tells the reader nothing. They have to open the signature and count.
- **Change ripples outward.** Adding, removing, or reordering a parameter touches every caller. In a published API, this is a breaking change.
- **Hidden concepts.** Parameters that always travel together represent a concept (a time slot, a money amount, an address) that has no name and no home. Validation and behavior for that concept end up scattered.
- **Signals a function doing too much.** A function that needs ten inputs often makes several decisions that belong elsewhere. Flags in particular mean the function does different things depending on who calls it.
- **Testing combinatorics.** Every independent parameter multiplies the cases you have to think about, and most combinations are never tested.

The [arity](https://en.wikipedia.org/wiki/Arity) at which a list becomes "long" is a judgment call. Robert C. Martin's *Clean Code* argues for zero to two parameters as the ideal and treats more than three as needing special justification; many teams set a lint threshold of four or five. The count matters less than whether a reader can understand a call without looking anything up.

## Causes

- **Avoiding global data.** Passing everything explicitly is a healthy reaction to [Global Data](../global-data/), taken too far.
- **Incremental growth.** Each new requirement adds one optional parameter. No single change looks bad.
- **Extracted functions.** When you apply [Extract Function](../extract-function/) to a [Long Function](../long-function/), every local the extracted code reads becomes a parameter.
- **Decoupling taken literally.** A function is given individual fields instead of an object, to avoid depending on the object's type, even when every caller has the object at hand.
- **Primitive types everywhere.** Without small types such as `TimeSlot` or `Money`, each concept has to be spread across several primitive parameters (see [Primitive Obsession](../primitive-obsession/)).
- **Behavior switches.** Flags added to reuse one function for several slightly different purposes.

## Example

A clinic scheduling service has a function for booking appointments. It started with four parameters. It now has eleven.

```typescript
export async function bookAppointment(
  patientId: string,
  providerId: string,
  startsAt: Date,
  endsAt: Date,
  timeZone: string,
  locationId: string | null,
  isTelehealth: boolean,
  sendReminder: boolean,
  reminderMinutesBefore: number,
  notes: string,
  patientEmail: string,
): Promise<Appointment> {
  // ...
}

// A call site in the front-desk API handler.
await bookAppointment(
  body.patientId, body.providerId, new Date(body.start), new Date(body.end),
  clinic.timeZone, null, true, true, 30, "", patient.email,
);
```

Several separate problems hide in that signature:

- `startsAt`, `endsAt`, and `timeZone` always travel together, and every function that receives them re-checks that the start is before the end. They are one concept: a time slot.
- `locationId` and `isTelehealth` encode one choice with an illegal combination: an in-person visit with no location, or a telehealth visit with one.
- `sendReminder` and `reminderMinutesBefore` are another pair where one value is meaningless without the other.
- `patientEmail` can be looked up from `patientId`; passing it lets the two disagree.

Here is the result of applying [Introduce Parameter Object](../introduce-parameter-object/) for the slot, a discriminated union for the visit mode (see [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/)), an optional reminder setting in place of the flag pair, and [Replace Parameter with Query](../replace-parameter-with-query/) for the email.

```typescript
export class TimeSlot {
  private constructor(
    readonly startsAt: Date,
    readonly endsAt: Date,
    readonly timeZone: string,
  ) {}

  static of(startsAt: Date, endsAt: Date, timeZone: string): TimeSlot {
    if (endsAt <= startsAt) throw new RangeError("Slot must end after it starts");
    return new TimeSlot(startsAt, endsAt, timeZone);
  }

  get durationMinutes(): number {
    return (this.endsAt.getTime() - this.startsAt.getTime()) / 60_000;
  }
}

export type VisitMode =
  | { kind: "in-person"; locationId: string }
  | { kind: "telehealth" };

export interface BookingRequest {
  patientId: string;
  providerId: string;
  slot: TimeSlot;
  mode: VisitMode;
  reminder?: { minutesBefore: number };
  notes?: string;
}

export async function bookAppointment(request: BookingRequest, deps: BookingDeps): Promise<Appointment> {
  const patient = await deps.patients.get(request.patientId);
  const appointment = await deps.appointments.create({ ...request, notes: request.notes ?? "" });
  if (request.reminder) {
    await deps.reminders.schedule(patient.email, request.slot.startsAt, request.reminder.minutesBefore);
  }
  return appointment;
}

// The call site now says what it means.
await bookAppointment(
  {
    patientId: body.patientId,
    providerId: body.providerId,
    slot: TimeSlot.of(new Date(body.start), new Date(body.end), clinic.timeZone),
    mode: { kind: "telehealth" },
    reminder: { minutesBefore: 30 },
  },
  deps,
);
```

The named fields make swapped IDs far less likely, and the impossible combinations are gone. `TimeSlot` is now a [Value Object](../value-object/) with a home for its validation and for behavior such as `durationMinutes`, and other functions that took the same three values can take a `TimeSlot` too. For even stronger protection against swapped IDs, use a [Branded Type](../branded-type/) so that `PatientId` and `ProviderId` are different types.

The `deps` argument deserves a word. Dependencies such as repositories are a different kind of input from request data. Keeping them in one object, or in a class constructor via [Dependency Injection](../dependency-injection/), keeps them out of the business parameters. [Combine Functions into Class](../combine-functions-into-class/) does this when several functions share the same dependencies.

## Refactorings that help

- [Introduce Parameter Object](../introduce-parameter-object/): replace a group of parameters that travel together with one object. Often the start of a new domain type.
- [Preserve Whole Object](../preserve-whole-object/): when you pull several values out of one object only to pass them, pass the object instead.
- [Replace Parameter with Query](../replace-parameter-with-query/): drop a parameter that the function can derive from another parameter or look up itself. Its inverse, [Replace Query with Parameter](../replace-query-with-parameter/), is right when the lookup would add an unwanted dependency.
- [Remove Flag Argument](../remove-flag-argument/): replace a boolean that selects behavior with separate, explicitly named functions.
- [Combine Functions into Class](../combine-functions-into-class/): when several functions share the same parameters, make those parameters fields of a class.
- [Replace Primitive with Object](../replace-primitive-with-object/): turn related primitives into one meaningful type.

In TypeScript and JavaScript, a single options object with named properties is the idiomatic replacement for long positional lists. Destructure it in the signature (`function f({ slot, mode }: BookingRequest)`) if you prefer local names.

## When to use

Tolerating a longer list is reasonable when:

- The parameters are genuinely independent and there is no natural grouping. Forcing them into an object named `Params` only adds a type that means nothing.
- You deliberately want a function not to depend on a larger object, to keep two modules decoupled. Passing three fields is better than coupling a utility module to your domain model.
- The function mirrors a well-known mathematical or external signature, such as `clamp(value, min, max)` or a constructor matching a protocol message.
- It is a private helper used in one place, and the call site is right next to the definition.
- The language or framework imposes the signature, such as a callback with a fixed shape.

## When to not use

Shrink the list when:

- Two or more adjacent parameters have the same type and could be swapped silently.
- Call sites contain bare `true`, `false`, `null`, or numeric literals.
- The same group of parameters appears in several functions.
- The function is part of a public or widely used API, where every future change to the list is a breaking change.
- Some parameters are only valid in combination with others, or some combinations are illegal.
- You are about to add yet another parameter.

## Related patterns

- [Data Clumps](../data-clumps/): the recurring groups of values that usually show up as parts of long parameter lists.
- [Flag Argument](../flag-argument/): a boolean parameter that selects behavior; a common member of long lists.
- [Primitive Obsession](../primitive-obsession/): the reason concepts are spread across several primitive parameters.
- [Global Data](../global-data/): the opposite extreme; long parameter lists often result from avoiding it.
- [Long Function](../long-function/): extracting functions from a long function can create long parameter lists if done mechanically.
- [Value Object](../value-object/): what a good parameter object usually becomes.
- [Builder](../builder/): an option for constructing objects with many optional parts, when an options object is not enough.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (written with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Introduce Parameter Object", refactoring catalog. <https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler, "ValueObject", martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, chapter 3, "Functions".
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- ESLint, "max-params" rule. <https://eslint.org/docs/latest/rules/max-params>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
