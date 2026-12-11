---
title: Combine Functions into Class
slug: combine-functions-into-class
category: refactorings
kind: refactoring
summary: When several functions operate on the same body of data, gather the data and those functions into one class so the shared logic has a single home.
aliases: []
tags:
  - refactoring
  - classes
  - cohesion
  - encapsulation
related:
  - combine-functions-into-transform
  - encapsulate-record
  - move-function
  - extract-class
  - introduce-parameter-object
  - feature-envy
  - anemic-domain-model
  - duplicated-code
---

# Combine Functions into Class

## Summary

Combine Functions into Class finds a group of functions that all work on the same data, usually because they all take the same record as their first argument, and moves them, together with that data, into a class. Callers then ask the object for what they need instead of passing the raw data around to free functions. The class gives the shared logic one home, removes repeated arguments, and makes the cluster visible as a concept. It was added to the catalog in the second edition of Martin Fowler's *Refactoring*.

## Motivation

Classes are the basic way object-oriented languages bundle data with the operations on it. When you see a set of functions that keep reaching into the same record, you are looking at a class that has not been written yet. Typical signs:

- Several functions take the same object, or the same handful of values, as their first parameter.
- The same derived value is computed in more than one module: "base charge", "overtime hours", "available stock". Sometimes with the same formula, sometimes with subtly different ones.
- Someone has already extracted a helper for one of those calculations, but it lives in a utility file that half the callers do not know about.

Fowler's motivation is partly about removing duplication and partly about communication. Putting the functions on a class gives them a shared reference to the data, so you can drop the repeated argument from every call. It also gives other developers one obvious place to look for, and add, logic about that data. That is [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) in its most practical form.

There is a second, quieter benefit. Once the data lives inside an object, the object controls how it is read and changed. That opens the door to the refactorings in Fowler's encapsulation chapter, and it means a derived value can never go stale: it is computed from the current state every time you ask.

### Class or transform?

The catalog offers an alternative for the same smell: [Combine Functions into Transform](../combine-functions-into-transform/). A transform takes the raw record and returns a new record with all the derived values added as fields. The two refactorings solve the same duplication problem, and Fowler's rule for choosing between them is about mutation:

- If the source data is **updated** anywhere in the code, use a class. A transform copies derived values at one moment; if someone later changes the source, the copies are wrong. A class recomputes from current state.
- If the data is **read-only** after it arrives, and you mostly pass it into templates, serializers, or other pipelines that expect plain data, a transform fits well and keeps the data as a plain value.

The choice also follows the style of the codebase. A team that leans on immutable records and functional pipelines will find transforms more natural; a team with a rich domain model will prefer classes.

## Mechanics

1. **Encapsulate the shared data.** Apply [Encapsulate Record](../encapsulate-record/) to the record the functions have in common, so the new class wraps it. If the data is not grouped yet (the functions take loose values), use [Introduce Parameter Object](../introduce-parameter-object/) first.
2. **Move each function that uses the record into the class** with [Move Function](../move-function/). The parameter that used to carry the record disappears, because the function now reads it from `this`. Other parameters stay.
3. **Look for logic outside these functions that manipulates the data.** Callers that compute something from the record inline are candidates: [Extract Function](../extract-function/) on that logic, then move it into the class too.
4. **Run the tests after every move.** Each move is small and independent, so a failing test points straight at the last change.

Leave the old free functions as thin delegates while you migrate callers if there are many of them, then delete the delegates with [Inline Function](../inline-function/).

## Example

A staffing company imports shift records from a time-tracking service. Three different parts of the system use them: the payroll export, the manager dashboard, and the tax withholding module. Each one computes pay on its own.

```typescript
// Shape of the data as it comes from the time-tracking API.
export interface ShiftRecord {
  employeeId: string;
  date: string; // ISO date, e.g. "2026-11-26"
  hoursWorked: number;
  hourlyRateCents: number;
  publicHoliday: boolean;
}

// payroll-export.ts
export function grossPayCents(shift: ShiftRecord): number {
  const regular = Math.min(shift.hoursWorked, 8);
  const overtime = Math.max(shift.hoursWorked - 8, 0);
  const multiplier = shift.publicHoliday ? 2 : 1;
  return Math.round((regular + overtime * 1.5) * shift.hourlyRateCents * multiplier);
}

// manager-dashboard.ts
export function overtimeHours(shift: ShiftRecord): number {
  return shift.hoursWorked > 8 ? shift.hoursWorked - 8 : 0;
}

// tax-withholding.ts
export function taxablePayCents(shift: ShiftRecord): number {
  // Holiday premium above base pay is untaxed under the company's (fictional) agreement.
  const regular = Math.min(shift.hoursWorked, 8);
  const overtime = Math.max(shift.hoursWorked - 8, 0);
  return Math.round((regular + overtime * 1.5) * shift.hourlyRateCents);
}
```

The 8-hour threshold and the 1.5 overtime multiplier appear in three files. When the company negotiates a 7.5-hour day, someone will update two of them.

**Step 1: encapsulate the record.** Create a class that holds the record. Keep the original data private and expose read accessors for the fields callers use.

```typescript
export class Shift {
  readonly #record: ShiftRecord;

  constructor(record: ShiftRecord) {
    this.#record = { ...record };
  }

  get employeeId(): string {
    return this.#record.employeeId;
  }
  get date(): string {
    return this.#record.date;
  }
  get hoursWorked(): number {
    return this.#record.hoursWorked;
  }
  get hourlyRateCents(): number {
    return this.#record.hourlyRateCents;
  }
  get publicHoliday(): boolean {
    return this.#record.publicHoliday;
  }
}
```

**Step 2: move the functions in.** Start with the simplest, `overtimeHours`, then extract the shared "regular plus overtime" calculation as it reveals itself, and move the two pay functions on top of it.

```typescript
const STANDARD_DAY_HOURS = 8;
const OVERTIME_MULTIPLIER = 1.5;
const HOLIDAY_MULTIPLIER = 2;

export class Shift {
  #record: ShiftRecord; // no longer readonly: correctHours replaces it

  constructor(record: ShiftRecord) {
    if (record.hoursWorked < 0 || record.hoursWorked > 24) {
      throw new RangeError(`Invalid hoursWorked ${record.hoursWorked} for ${record.employeeId}`);
    }
    this.#record = { ...record };
  }

  get employeeId(): string {
    return this.#record.employeeId;
  }
  get date(): string {
    return this.#record.date;
  }
  get hoursWorked(): number {
    return this.#record.hoursWorked;
  }

  get regularHours(): number {
    return Math.min(this.hoursWorked, STANDARD_DAY_HOURS);
  }

  get overtimeHours(): number {
    return Math.max(this.hoursWorked - STANDARD_DAY_HOURS, 0);
  }

  get basePayCents(): number {
    const weightedHours = this.regularHours + this.overtimeHours * OVERTIME_MULTIPLIER;
    return Math.round(weightedHours * this.#record.hourlyRateCents);
  }

  get grossPayCents(): number {
    return this.#record.publicHoliday ? this.basePayCents * HOLIDAY_MULTIPLIER : this.basePayCents;
  }

  get taxablePayCents(): number {
    return this.basePayCents;
  }

  correctHours(hoursWorked: number, reason: string): void {
    if (reason.trim() === "") throw new Error("A correction needs a reason");
    this.#record = { ...this.#record, hoursWorked };
  }
}
```

Notice that `#record` lost its `readonly` modifier when `correctHours` arrived. That change records a design decision: this data now changes after it arrives, which is exactly the case where Fowler recommends a class over a transform. A manager's correction updates the hours, and every derived value (`overtimeHours`, `grossPayCents`, `taxablePayCents`) reflects it immediately, because none of them is stored.

**Step 3: update the callers.** Each module wraps records at the boundary and asks the object.

```typescript
declare const timeTracking: { fetchShifts(month: string): Promise<ShiftRecord[]> };

const shifts = (await timeTracking.fetchShifts("2026-11")).map((r) => new Shift(r));

// payroll-export.ts
const payrollRows = shifts.map((s) => ({
  employeeId: s.employeeId,
  date: s.date,
  grossPay: (s.grossPayCents / 100).toFixed(2),
}));

// manager-dashboard.ts
const overtimeByEmployee = Map.groupBy(shifts, (s) => s.employeeId);
for (const [employeeId, employeeShifts] of overtimeByEmployee) {
  const total = employeeShifts.reduce((sum, s) => sum + s.overtimeHours, 0);
  if (total > 10) console.warn(`${employeeId} worked ${total} overtime hours this month`);
}

// tax-withholding.ts
const taxableTotal = shifts.reduce((sum, s) => sum + s.taxablePayCents, 0);
```

The threshold and multipliers now appear once. The class can be unit tested with a handful of records, and new questions about a shift, such as "did this shift break the rest-period rule?", have an obvious place to go.

## When to use

- **When three or more functions take the same record as their main argument.** Two can be a coincidence; three is a cluster.
- **When the same derived value is computed in several places.** Moving the calculation onto the class removes the [Duplicated Code](../duplicated-code/) and the risk of divergent formulas.
- **When the source data is changed after it is created.** Derived values on a class are always computed from current state, so they cannot go stale.
- **When client code shows [Feature Envy](../feature-envy/)** toward a record: it keeps reaching into the record's fields to compute something the record could answer itself.
- **When you want one place to enforce invariants.** A constructor and a few modifier methods can reject invalid data that free functions would each have to check.

## When to not use

- **When the data is read-only and consumed as plain data.** If records flow through a pipeline into templates, JSON responses, or other serializers, [Combine Functions into Transform](../combine-functions-into-transform/) keeps them as plain objects and avoids wrapping and unwrapping at every boundary.
- **When the functions only share a type, not a purpose.** Ten unrelated helpers that happen to accept a `User` do not belong on one `User` class. That road leads to a [Large Class](../large-class/) that knows about billing, notifications, and permissions at once.
- **When the data crosses a serialization boundary constantly.** Classes with private fields do not survive `JSON.stringify` and `structuredClone` as instances. If every function call is preceded by a parse and followed by a stringify, a plain record with functions may be simpler.
- **When the logic really belongs to another object.** If an "overtime" calculation depends more on the employee's contract than on the shift, moving it onto `Shift` is the wrong home. Follow the data the logic uses most.
- **When the team's codebase is deliberately functional.** In a codebase built on immutable records and free functions, a single class introduced for one cluster can be more surprising than the duplication. A module that exports the functions next to the type, or a transform, may fit better.

## Related patterns

- [Combine Functions into Transform](../combine-functions-into-transform/): the alternative for the same smell; it adds derived values to a copy of the data instead of wrapping it. Prefer it for read-only data.
- [Encapsulate Record](../encapsulate-record/): the first step of the mechanics, turning the raw record into an object that controls access.
- [Move Function](../move-function/): the step repeated for each function that joins the class.
- [Extract Class](../extract-class/): the opposite direction of travel; it splits responsibilities out of an existing class that has grown too large.
- [Introduce Parameter Object](../introduce-parameter-object/): the preparatory step when the functions share loose values rather than a record.
- [Feature Envy](../feature-envy/): the smell of code that uses another object's data more than its own, which this refactoring cures.
- [Anemic Domain Model](../anemic-domain-model/): the anti-pattern of data classes with all logic elsewhere; combining functions into classes is one way out.
- [Duplicated Code](../duplicated-code/): the smell that often reveals the missing class in the first place.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 6 introduces Combine Functions into Class and contrasts it with Combine Functions into Transform. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Combine Functions into Class", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoClass.html>
- Martin Fowler, "Combine Functions into Transform", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoTransform.html>
- Martin Fowler, "AnemicDomainModel", martinfowler.com, 2003. Why data without behavior tends to scatter logic across services. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, "TellDontAsk", martinfowler.com. The principle behind moving behavior next to the data it uses. <https://martinfowler.com/bliki/TellDontAsk.html>
- Rebecca Wirfs-Brock and Alan McKean, *Object Design: Roles, Responsibilities, and Collaborations*, Addison-Wesley, 2002. How to assign responsibilities to the objects that hold the relevant information.
- Craig Larman, *Applying UML and Patterns*, 3rd edition, Prentice Hall, 2004. The Information Expert principle: give a responsibility to the class with the information needed to fulfill it.
- TypeScript Handbook, "Classes", including private fields and accessors. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
