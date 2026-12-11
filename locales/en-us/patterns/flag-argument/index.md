---
title: Flag Argument
slug: flag-argument
category: code-smells
kind: code-smell
summary: A boolean (or similar) parameter whose only job is to tell a function which of two behaviors to perform, so the function does two things and its call sites read as riddles.
aliases:
  - Boolean Parameter
  - Boolean Trap
  - Control Coupling
tags:
  - readability
  - api-design
  - refactoring
  - code-quality
related:
  - remove-flag-argument
  - long-parameter-list
  - combinatorial-explosion
  - conditional-complexity
  - single-responsibility-principle
  - feature-toggle
  - introduce-parameter-object
  - replace-conditional-with-polymorphism
---

# Flag Argument

## Summary

A flag argument is a parameter, usually a `boolean`, that a caller passes to choose which behavior a function performs: `sendInvoice(order, true)`, `render(report, false, true)`. Martin Fowler describes it in his 2011 "FlagArgument" bliki entry, and Robert C. Martin's *Clean Code* treats it as a sign that a function does more than one thing. The call site does not say what `true` means, and the function body is split by an `if` into two functions sharing one name. The usual cure is to give each behavior its own, clearly named function.

## Symptoms

- Call sites with bare `true`, `false`, or `null` literals that you cannot read without opening the function: `createUser(data, true, false)`.
- Parameters named `isX`, `skipY`, `forceZ`, `dryRun`, `silent`, or `mode` that are checked once near the top of the function and then split it into two paths.
- Comments at call sites such as `/* sendEmail */ true`, a workaround for an unreadable signature.
- Callers almost always pass a literal, never a variable. The choice is known when the code is written, not at run time.
- Several flags on one function, so the body tests combinations of them and some combinations are meaningless or forbidden (`preview: true, sendEmail: true`).
- An enum or string parameter (`"full" | "summary"`) used the same way: same smell, slightly better call sites.

## Why it hurts

**Call sites become unreadable.** `bookAppointment(patient, slot, true)` hides the most important fact about the call. Reviewers have to jump to the definition to learn that `true` means "this is an emergency, skip the deposit and page the on-call doctor". Swap two booleans by mistake and the compiler is happy, because both are booleans. This is sometimes called the "boolean trap".

**The function does two things.** A flag is an announcement that the function has two jobs. Each job has its own preconditions, side effects, and tests, but they share a name, a signature, and a body. Changes to one path risk the other, and the [Single Responsibility Principle](../single-responsibility-principle/) is broken at the smallest scale.

**The API hides what is possible.** A reader browsing a module's exports sees `bookAppointment` and nothing that mentions emergencies. Explicit functions (`bookRoutineAppointment`, `bookEmergencyAppointment`) document the operations the module supports.

**Flags multiply.** Once one flag exists, the next variation is easiest to add as a second flag. Three booleans give eight combinations, most of which nobody has tested. This is how a flag argument grows into [Combinatorial Explosion](../combinatorial-explosion/) and [Conditional Complexity](../conditional-complexity/).

**Testing gets harder.** Every flag doubles the paths through the function, and each test has to set flags that are irrelevant to what it checks.

**It couples the caller to the callee's internals.** Structured design calls a parameter that steers what another module does [control coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)). The caller has to know that the function has two internal paths and which value selects which. When the function's author later splits, renames, or reorders the paths, every caller is affected, even though none of them cares about the implementation. An explicitly named operation, by contrast, only promises an outcome.

## Causes

- **Reuse by parameter.** A second behavior is 80 percent like the first, so adding a flag to the existing function looks cheaper than writing a new one.
- **Fear of changing call sites.** A new optional parameter with a default keeps existing callers compiling.
- **Thinking in implementation, not in operations.** The developer sees "the same code with one `if`" rather than "two different things the business does".
- **Passing a decision down a call chain.** A top-level handler knows the mode and threads it through four layers as a boolean, instead of choosing the right operation once.
- **Generated or framework-imposed signatures.** Some callback and handler shapes force a boolean through, and the habit spreads to code that has a choice.
- **Language habits.** In languages without named arguments, positional booleans are the default way to express options.

## Example

A clinic scheduling service books appointments. Emergencies skip the deposit, go to the front of the queue, and page the on-call doctor. Somebody added a flag.

```typescript
interface Patient { id: string; name: string; cardOnFile: string | null }
interface Slot { id: string; doctorId: string; startsAt: Date }
interface Appointment { id: string; patientId: string; slotId: string; priority: "routine" | "urgent" }

declare const payments: { holdDeposit(cardToken: string, amountCents: number): Promise<string> };
declare const pager: { page(doctorId: string, message: string): Promise<void> };
declare const appointments: { insert(a: Omit<Appointment, "id">): Promise<Appointment> };

declare const patient: Patient;
declare const slot: Slot;

const DEPOSIT_CENTS = 2500;

export async function bookAppointment(
  patient: Patient,
  slot: Slot,
  emergency: boolean,
  notify = true,
): Promise<Appointment> {
  if (!emergency) {
    if (!patient.cardOnFile) throw new Error("A card on file is required for routine bookings");
    await payments.holdDeposit(patient.cardOnFile, DEPOSIT_CENTS);
  }
  const appointment = await appointments.insert({
    patientId: patient.id,
    slotId: slot.id,
    priority: emergency ? "urgent" : "routine",
  });
  if (emergency && notify) {
    await pager.page(slot.doctorId, `Emergency booking for ${patient.name}`);
  }
  return appointment;
}

// Call sites elsewhere in the codebase
await bookAppointment(patient, slot, false);
await bookAppointment(patient, slot, true);
await bookAppointment(patient, slot, true, false); // what does this one do?
await bookAppointment(patient, slot, false, false); // notify is ignored here
```

The last two call sites show the trouble. The fourth passes a `notify` value that the function ignores for routine bookings, so the combination is meaningless. The third quietly books an emergency without paging anyone; it turns out to be a data import script, and nobody reading the call can tell. The refactored version gives each operation its own name and keeps the shared step private:

```typescript
async function insertAppointment(
  patient: Patient,
  slot: Slot,
  priority: Appointment["priority"],
): Promise<Appointment> {
  return appointments.insert({ patientId: patient.id, slotId: slot.id, priority });
}

export async function bookRoutineAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  if (!patient.cardOnFile) throw new Error("A card on file is required for routine bookings");
  await payments.holdDeposit(patient.cardOnFile, DEPOSIT_CENTS);
  return insertAppointment(patient, slot, "routine");
}

export async function bookEmergencyAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  const appointment = await insertAppointment(patient, slot, "urgent");
  await pager.page(slot.doctorId, `Emergency booking for ${patient.name}`);
  return appointment;
}

/** For migrations only: records historical emergency visits without paging anyone. */
export async function importEmergencyAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  return insertAppointment(patient, slot, "urgent");
}

// Call sites now say what they do
await bookRoutineAppointment(patient, slot);
await bookEmergencyAppointment(patient, slot);
await importEmergencyAppointment(patient, slot);
```

The meaningless combination is gone because there is no function for it. Each function now has a short, honest test suite: routine bookings need a card and hold a deposit, emergency bookings page the doctor, and neither suite has to mention the other's concerns. The import path, previously disguised as `true, false`, is now a named operation with a comment saying who it is for, and a reviewer can ask whether it should exist at all.

Sometimes the boolean really is data, not a choice of operation. A web form posts `isEmergency` from a checkbox, and the handler has to branch on it somewhere. That is fine: branch once at the edge and call the explicit function.

```typescript
export async function handleBookingRequest(body: { patientId: string; slotId: string; isEmergency: boolean }) {
  const [patient, slot] = await Promise.all([loadPatient(body.patientId), loadSlot(body.slotId)]);
  return body.isEmergency
    ? bookEmergencyAppointment(patient, slot)
    : bookRoutineAppointment(patient, slot);
}

declare function loadPatient(id: string): Promise<Patient>;
declare function loadSlot(id: string): Promise<Slot>;
```

Fowler makes this distinction in his bliki entry: the smell is a flag the caller sets as a literal to pick behavior. A boolean that flows in from data, and is decided at run time, can reasonably be passed as a value, though branching early, as above, still reads better.

## Refactorings that help

- [Remove Flag Argument](../remove-flag-argument/): the direct cure. Create an explicit function for each value of the flag, move each call site to the matching function, then delete the flag.
- [Extract Function](../extract-function/): pull the shared steps into a private helper so the explicit functions stay small.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): when the flag selects a family of behaviors that recurs across many functions, the flag is really a type, and objects that know their own behavior remove the branching everywhere.
- [Introduce Parameter Object](../introduce-parameter-object/): when several genuinely independent options remain (formatting, pagination, locale), an options object with named fields at least makes call sites readable: `exportReport(report, { includeCharts: true })`.
- [Parameterize Function](../parameterize-function/) is the inverse direction: it merges functions that differ only by a value. Use it when the difference is data (a percentage, a limit), not behavior.

## When to use

A boolean or mode parameter is a reasonable choice when:

- **The value genuinely flows from data** at run time (a user's checkbox, a stored preference) and the function's behavior varies only in a small detail, such as `setVisible(visible)` or `toggleItem(id, checked)`.
- **It is a setter for a boolean property.** `setEnabled(enabled: boolean)` is clearer than `enable()` plus `disable()` when callers always have a value in hand.
- **It is one named field in an options object** for a low-level utility, such as `fs.mkdir(path, { recursive: true })`. Named fields remove the readability problem, though not the two-behaviors problem.
- **The public API is frozen** and you cannot add functions without a major version. Keep the flag, add explicit wrappers, and deprecate the flag later.

## When to not use

Remove the flag when:

- Callers pass it as a literal `true` or `false`. The decision is made at the call site, so give it a name there.
- The two paths have different preconditions, side effects, or permissions, as with routine and emergency bookings.
- There are two or more flags on one function, or some combinations are invalid.
- A flag is threaded through several layers just to reach the one place that checks it.
- Tests for one path have to set the flag to an irrelevant value to exercise the other.

## Related patterns

- [Remove Flag Argument](../remove-flag-argument/): the refactoring that cures this smell.
- [Long Parameter List](../long-parameter-list/): flags are a common reason parameter lists grow, and they are the hardest parameters to read.
- [Combinatorial Explosion](../combinatorial-explosion/): what several flags on one function become, with a path for every combination.
- [Conditional Complexity](../conditional-complexity/): the branching inside a function with flags.
- [Single Responsibility Principle](../single-responsibility-principle/): a flag argument is a function admitting it has two responsibilities.
- [Feature Toggle](../feature-toggle/): a different thing with a similar name. A toggle is a run-time configuration switch for releasing features; a flag argument is a parameter in a function signature. A toggle read deep inside a function and passed around as a boolean can, however, produce flag arguments.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): when the flag is really a type code.

## References and further reading

- Martin Fowler, "FlagArgument", martinfowler.com, 2011. <https://martinfowler.com/bliki/FlagArgument.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Chapter 3, "Functions", discusses flag arguments.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Describes Remove Flag Argument. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Covers routine design and parameter use.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Recommends two-element enum types over boolean parameters.
- Wikipedia, "Named parameter". <https://en.wikipedia.org/wiki/Named_parameter>
- Wikipedia, "Coupling (computer programming)", which describes control coupling. <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
