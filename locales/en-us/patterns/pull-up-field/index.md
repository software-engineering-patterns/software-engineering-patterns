---
title: Pull Up Field
slug: pull-up-field
category: refactorings
kind: refactoring
summary: Move a field that two or more subclasses each declare for the same purpose into their shared superclass, and declare it there once.
aliases: []
tags:
  - refactoring
  - inheritance
  - duplication
  - object-oriented
related:
  - push-down-field
  - pull-up-method
  - pull-up-constructor-body
  - extract-superclass
  - duplicated-code
  - rename-field
  - data-clumps
---

# Pull Up Field

## Summary

Pull Up Field takes a [field](https://en.wikipedia.org/wiki/Field_(computer_science)) that several subclasses declare separately, often under different names, and moves it to the superclass so it is declared once. It removes duplicated data declarations, and it is usually the first step that makes [Pull Up Method](../pull-up-method/) possible, because a method cannot move into a superclass that lacks the data it reads.

## Motivation

Subclasses are often developed independently, or a superclass is introduced late with [Extract Superclass](../extract-superclass/), long after its children exist. Either way, you end up with sibling classes that hold the same piece of information under their own declarations: `durationMinutes` in one, `lengthMins` in another, `duration` in a third. Each subclass then grows its own code to validate, format, and compute with that value.

Fowler describes the analysis as looking at how the fields are used. If they are used in similar ways, they are probably the same concept, and you can pull them up. Doing so has two benefits:

- **It removes duplicated declarations.** Duplicated data is less dangerous than duplicated logic, but it still lets the subclasses disagree, for example one storing minutes and another seconds, or one making the field optional and another not.
- **It enables moving behavior.** Once the field lives in the superclass, methods in the subclasses that use it become candidates for [Pull Up Method](../pull-up-method/). This is the larger payoff. Pull Up Field is rarely done for its own sake.

The interesting work is in the first part: deciding that two differently named fields are the same thing. Names lie, and types alone are not enough. Two `number` fields called `limit` may be a credit limit in one class and a rate limit in another. Read the code that uses them. Check units, ranges, defaults, nullability, and who sets them. If the uses agree, use [Rename Field](../rename-field/) to give them the same name, and then the pull up is mechanical.

In TypeScript there is an extra wrinkle. Fields can be declared in several ways: as a class field with or without an initializer, as a constructor parameter property (`constructor(readonly id: string)`), or with `declare` to say "this exists but emit nothing". Under the modern `useDefineForClassFields` semantics, which is the default when you target ES2022 or later, a field declaration in a subclass is not just a type annotation. It defines a fresh property on the instance after the superclass constructor runs. That means a leftover subclass declaration can silently reset the pulled-up value to `undefined`. The mechanics below account for this.

## Mechanics

1. **Inspect every use of the candidate fields** to make sure they are used in the same way: same meaning, same units, same lifecycle. If they are not, stop; this is not one field.
2. **If the fields have different names, use [Rename Field](../rename-field/)** so they share the name you want on the superclass. Run the tests.
3. **If the fields have different types or optionality, reconcile them.** Pick the type that is correct for all subclasses. Tighten the looser one only if its callers already respect the tighter contract.
4. **Create the field in the superclass.** Make it `protected` if subclasses use it directly but outside code should not, or `public readonly` if it is part of the public shape. A `private` field in the superclass is invisible to subclasses, so that is rarely right here.
5. **Decide where the field is initialized.** If each subclass sets it in its constructor, the simplest correct move is to accept it as a superclass constructor parameter and pass it through `super(...)`. That leads naturally into [Pull Up Constructor Body](../pull-up-constructor-body/).
6. **Delete the subclass fields.** Delete the declaration entirely; do not leave a bare `fieldName: Type;` behind. TypeScript reports error 2612 ("Property will overwrite the base property") when `useDefineForClassFields` is on and a subclass redeclares a base field without an initializer, which catches most leftovers.
7. **Run the tests.**

## Example

A clinic scheduling system has in-person and video appointments. Both subclasses track the appointment's length and the clinician, but they were written by different people.

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
  ) {}
}

class InPersonAppointment extends Appointment {
  readonly durationMinutes: number;
  readonly clinicianId: string;
  readonly roomCode: string;

  constructor(id: string, patientId: string, startsAt: Date, durationMinutes: number, clinicianId: string, roomCode: string) {
    super(id, patientId, startsAt);
    this.durationMinutes = durationMinutes;
    this.clinicianId = clinicianId;
    this.roomCode = roomCode;
  }

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}

class VideoAppointment extends Appointment {
  readonly lengthMins: number;
  readonly providerId: string;
  readonly meetingUrl: string;

  constructor(id: string, patientId: string, startsAt: Date, lengthMins: number, providerId: string, meetingUrl: string) {
    super(id, patientId, startsAt);
    this.lengthMins = lengthMins;
    this.providerId = providerId;
    this.meetingUrl = meetingUrl;
  }

  finishTime(): Date {
    return new Date(this.startsAt.getTime() + this.lengthMins * 60_000);
  }
}
```

Reading the uses, `durationMinutes` and `lengthMins` are both minutes, both required, and both set once at booking. `clinicianId` and `providerId` both hold an ID from the same staff table; the scheduling team confirms that "provider" was just a different word for the same role. `roomCode` and `meetingUrl` are genuinely different and stay where they are.

**Step 1: rename.** Use your editor's rename refactoring to change `lengthMins` to `durationMinutes` and `providerId` to `clinicianId` in `VideoAppointment`, updating every caller. Run the tests.

**Step 2: add the fields to the superclass and initialize them through `super`.**

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
    readonly durationMinutes: number,
    readonly clinicianId: string,
  ) {}
}
```

**Step 3: delete the subclass declarations and pass the values up.**

```typescript
class InPersonAppointment extends Appointment {
  constructor(
    id: string,
    patientId: string,
    startsAt: Date,
    durationMinutes: number,
    clinicianId: string,
    readonly roomCode: string,
  ) {
    super(id, patientId, startsAt, durationMinutes, clinicianId);
  }

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}

class VideoAppointment extends Appointment {
  constructor(
    id: string,
    patientId: string,
    startsAt: Date,
    durationMinutes: number,
    clinicianId: string,
    readonly meetingUrl: string,
  ) {
    super(id, patientId, startsAt, durationMinutes, clinicianId);
  }

  finishTime(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}
```

Had you left `readonly durationMinutes: number;` in a subclass after adding it to the superclass, ES2022 class field semantics would define a new own property on the instance after `super()` returns, set to `undefined`, and `endsAt()` would return an invalid date. The TypeScript compiler flags this case, which is a good reason to keep `useDefineForClassFields` and strict mode on.

**Step 4: the payoff.** With the field in the superclass, `endsAt` and `finishTime` are visibly the same method. Rename one to match the other and apply [Pull Up Method](../pull-up-method/):

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
    readonly durationMinutes: number,
    readonly clinicianId: string,
  ) {}

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }

  overlaps(other: Appointment): boolean {
    return this.clinicianId === other.clinicianId &&
      this.startsAt < other.endsAt() &&
      other.startsAt < this.endsAt();
  }
}

// Usage: double-booking check across both kinds of appointment
const booked: Appointment[] = [
  new InPersonAppointment("a1", "p9", new Date("2026-05-04T09:00:00Z"), 30, "dr-lee", "B-12"),
  new VideoAppointment("a2", "p3", new Date("2026-05-04T09:15:00Z"), 20, "dr-lee", "https://video.example.com/r/77"),
];
const [first, second] = booked;
console.log(first.overlaps(second)); // true
```

The `overlaps` method is new. It could not have been written sensibly before, because the superclass had no way to ask either kind of appointment for its clinician or its length. That is the usual pattern: Pull Up Field looks like housekeeping, and its value shows up in the behavior it unlocks.

## When to use

- **When sibling subclasses declare fields with the same meaning.** Same concept, same units, same lifecycle, possibly different names.
- **As preparation for [Pull Up Method](../pull-up-method/).** A method that reads a subclass field cannot move up until the field does.
- **After [Extract Superclass](../extract-superclass/).** The new superclass starts empty; pulling up shared fields is how it gets its state.
- **When subclasses are drifting apart on a shared concept.** If one subclass makes a field optional and another does not, or one uses seconds and another minutes, pulling up forces a single decision.
- **When code outside the hierarchy needs the value polymorphically.** If callers write `if (a instanceof VideoAppointment) a.lengthMins else a.durationMinutes`, the field belongs on the parent.

## When to not use

- **When the fields only share a name or type.** Two `status` strings with different allowed values are different fields. Pulling them up creates a single field with an incoherent meaning. Check the uses, not the declarations.
- **When only some subclasses have the field.** Putting it on the superclass forces every subclass to carry a value that means nothing to it, usually as `null` or a dummy. That is a [Temporary Field](../temporary-field/) or [Refused Bequest](../refused-bequest/) in the making. Introduce an intermediate superclass for the subclasses that share it, or leave the duplication.
- **When the superclass is a shared framework or library class.** You do not own it, and adding state to it affects every other user. Add an intermediate class of your own.
- **When the subclasses need different invariants on the value.** If in-person appointments must be 15 to 120 minutes and video appointments 5 to 60, a single field is still fine, but each subclass must keep its own validation. Do not pull up the validation with the field unless the rules are the same.
- **When several fields always travel together.** If you are about to pull up a start, an end, and a time zone separately, consider whether they are a [Data Clumps](../data-clumps/) smell that deserves its own value object first.

## Inverse refactoring

[Push Down Field](../push-down-field/) moves a field from the superclass into the subclasses that actually use it. Reach for it when a pulled-up field turns out to matter for only some subclasses.

## Related patterns

- [Push Down Field](../push-down-field/): the inverse; move state down when only some subclasses need it.
- [Pull Up Method](../pull-up-method/): the behavior counterpart, and usually the reason you pulled the field up in the first place.
- [Pull Up Constructor Body](../pull-up-constructor-body/): where the field's initialization ends up once the field is in the superclass.
- [Extract Superclass](../extract-superclass/): creates the superclass that fields are pulled into.
- [Rename Field](../rename-field/): the preparatory step that makes two differently named fields one.
- [Duplicated Code](../duplicated-code/): duplicated field declarations are a mild form of it, and they invite duplicated logic.
- [Data Clumps](../data-clumps/): when several fields move together, they may want to be an object of their own.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 12, "Dealing with Inheritance". <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Pull Up Field", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/pullUpField.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Pull Up Field entry.
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992. Early analysis of moving variables between classes in a hierarchy while preserving behavior.
- TypeScript documentation, "useDefineForClassFields" compiler option. <https://www.typescriptlang.org/tsconfig/#useDefineForClassFields>
- TypeScript Handbook, "Classes", covering fields, parameter properties, and member visibility. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs, "Public class fields". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields>
- Wikipedia, "Inheritance (object-oriented programming)". <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
