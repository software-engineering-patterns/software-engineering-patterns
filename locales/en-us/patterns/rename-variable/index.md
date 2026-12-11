---
title: Rename Variable
slug: rename-variable
category: refactorings
kind: refactoring
summary: Give a variable a name that says what it holds and why, and update every reference, so readers understand the code without decoding it.
aliases: []
tags:
  - refactoring
  - naming
  - readability
  - variables
related:
  - change-function-declaration
  - rename-field
  - encapsulate-variable
  - mysterious-name
  - extract-variable
  - split-variable
  - ubiquitous-language
---

# Rename Variable

## Summary

Rename Variable changes a variable's name to one that better describes what it holds, and updates every reference to match. It is the most frequent refactoring in many codebases and one of the safest, because for a local variable the whole change is visible on one screen. For variables with a wider scope, such as module-level state or exported constants, it needs a little more care, and the safe path usually goes through [Encapsulate Variable](../encapsulate-variable/) first. The renaming of functions and of record fields have their own entries: [Change Function Declaration](../change-function-declaration/) and [Rename Field](../rename-field/).

## Motivation

Names are the main way code explains itself. A reader who meets `d`, `tmp`, `list2`, or `data` has to infer the meaning from how the variable is used, and has to redo that work every time. A reader who meets `remainingSeats` or `gracePeriodEnd` does not. Fowler counts [Mysterious Name](../mysterious-name/) as the first smell in the second edition of *Refactoring*, and Phil Karlton's well-known quip that naming things is one of the two hard problems in computer science is quoted so often because everyone recognizes it.

You rarely get a name right the first time. While you are writing code you name things by what you know at that moment, which is usually the mechanics (`result`, `items`, `value`). Later you understand the domain better, or the variable's role shifts, and the old name starts to lie. Renaming is how the code catches up with your understanding. Arlo Belshee describes naming as a process for exactly this reason: start with an honest placeholder, then improve it as you learn.

What makes a good variable name depends on scope and use:

- **Scope sets the length.** A loop index used on two lines can be `i`. A lambda parameter in `orders.map((o) => o.id)` can be `o`. A variable read fifty lines later, or exported from a module, needs a full descriptive name. The wider the scope, the more the name has to carry.
- **Say what it means, not what it is.** `orderList` repeats the type; `unshippedOrders` says which orders. TypeScript already records types, so encoding them in names (the habit known as [Hungarian notation](https://en.wikipedia.org/wiki/Hungarian_notation)) mostly adds noise.
- **Include units.** `timeout` invites bugs that `timeoutMs` prevents. Money in minor units deserves `amountCents`, not `amount`.
- **Make booleans read as facts.** `isOverdue`, `hasCapacity`, and `canRetry` read naturally in an `if`. `flag`, `status`, or a negative like `notDisabled` do not.
- **Use the domain's words.** If the operations team says "shift" and the code says "block", every conversation needs a translation. Align the code with the [Ubiquitous Language](../ubiquitous-language/).

Renaming also exposes problems. If you cannot find one honest name for a variable, it may be doing two jobs: assigned as a running total, then reused as a formatted string. That is [Split Variable](../split-variable/), and it should come first.

## Mechanics

1. **If the variable is used widely, consider [Encapsulate Variable](../encapsulate-variable/) first.** Once all access goes through a getter and a setter, renaming the underlying variable touches only those two functions. The accessors can be renamed later with [Change Function Declaration](../change-function-declaration/) and its migration mechanics.
2. **Find all references and change each one.** For a local or module-private variable, use your editor's semantic rename (Rename Symbol, F2 in Visual Studio Code), which follows scopes, ignores identical names in unrelated scopes, and updates imports. Avoid plain text search and replace: it renames comments, strings, and unrelated identifiers, and misses aliased imports.
3. **If the variable is published,** meaning other packages or repositories import it, you cannot change every reference at once. Export the new name, keep the old name as a deprecated alias, and remove the alias after callers have migrated.
4. **If the variable is a constant,** an easy alternative to step 3 is to copy it to a new constant with the new name, point the old one at the new one, and migrate references gradually.
5. **Test.**

Watch for two traps. First, **shadowing**: renaming `limit` to `pageSize` inside a function that already sees an outer `pageSize` silently changes which variable some references resolve to. Semantic rename tools usually warn about this, while manual edits do not. Second, **names that escape into data**. If a variable's name is used as an object key through shorthand properties (`{ userId }`), a log field, or a serialized payload, renaming it changes the output. TypeScript's rename tool handles shorthand by expanding it to `{ userId: accountId }`, which preserves behavior, but a manual rename may not.

## Example

Here is a function from a shift-scheduling service for a hospital. It finds the nurses who can still pick up an open shift this week.

```typescript
interface Nurse {
  id: string;
  name: string;
  certifications: string[];
  scheduledHoursThisWeek: number;
}

interface OpenShift {
  id: string;
  unit: string;
  requiredCertification: string;
  start: Date;
  durationHours: number;
}

const MAX = 48;

export function eligible(list: Nurse[], s: OpenShift): Nurse[] {
  const res: Nurse[] = [];
  for (const n of list) {
    const h = n.scheduledHoursThisWeek + s.durationHours;
    const ok = n.certifications.includes(s.requiredCertification);
    if (ok && h <= MAX) {
      res.push(n);
    }
  }
  return res;
}
```

Reading this, you have to work out that `MAX` is a weekly hour limit, that `h` is projected hours if the nurse takes the shift, and that `ok` means "holds the right certification". None of it is hard, but all of it is avoidable work.

**Step 1: rename the locals.** These are all scoped to the function, so semantic rename is safe and instant. Do them one at a time and let the tests run between.

- `h` becomes `projectedWeeklyHours`: it says what the number is and over what period.
- `ok` becomes `isCertified`: it is a boolean, so it reads as a fact.
- `res` becomes `eligibleNurses`.
- `n` becomes `nurse`. The loop body is short, but `n` is easy to misread as a count.
- `list` becomes `nurses` and `s` becomes `shift`. Parameters are part of the function's interface, but renaming them does not affect callers in TypeScript, since arguments are positional.

**Step 2: rename the module constant.** `MAX` is private to this module, so semantic rename updates every reference. The new name includes the unit and the period.

**Step 3: rename the function.** `eligible` is exported, so this is [Change Function Declaration](../change-function-declaration/) rather than Rename Variable. All callers are in this repository, so the simple mechanics apply.

**After:**

```typescript
const MAX_WEEKLY_HOURS = 48;

export function nursesEligibleForShift(nurses: Nurse[], shift: OpenShift): Nurse[] {
  const eligibleNurses: Nurse[] = [];
  for (const nurse of nurses) {
    const projectedWeeklyHours = nurse.scheduledHoursThisWeek + shift.durationHours;
    const isCertified = nurse.certifications.includes(shift.requiredCertification);
    if (isCertified && projectedWeeklyHours <= MAX_WEEKLY_HOURS) {
      eligibleNurses.push(nurse);
    }
  }
  return eligibleNurses;
}
```

The logic is unchanged and the condition now reads as the rule a charge nurse would state. With clear names in place, a further cleanup is easy to see: the loop is a filter, and [Replace Loop with Pipeline](../replace-loop-with-pipeline/) would shorten it. Renaming often makes the next refactoring obvious.

```typescript
const shift: OpenShift = {
  id: "SH-3307",
  unit: "ICU",
  requiredCertification: "CCRN",
  start: new Date("2026-02-12T19:00:00Z"),
  durationHours: 12,
};

const candidates = nursesEligibleForShift(
  [
    { id: "N-1", name: "Amara Okafor", certifications: ["BLS", "CCRN"], scheduledHoursThisWeek: 36 },
    { id: "N-2", name: "Luis Ortega", certifications: ["BLS"], scheduledHoursThisWeek: 24 },
    { id: "N-3", name: "Mei Tanaka", certifications: ["CCRN"], scheduledHoursThisWeek: 40 },
  ],
  shift,
);
console.log(candidates.map((nurse) => nurse.name)); // ["Amara Okafor"]
```

**Renaming a published constant.** Suppose `MAX` had been exported from a shared package that several services import. A direct rename would break them. Instead, add the new name and keep the old one as a deprecated alias for a release or two:

```typescript
export const MAX_WEEKLY_HOURS = 48;

/** @deprecated Use MAX_WEEKLY_HOURS. Will be removed in scheduling-rules 3.0. */
export const MAX = MAX_WEEKLY_HOURS;
```

Editors strike through uses of `MAX`, consumers migrate at their own pace, and you delete the alias in the next major version. For mutable shared state rather than a constant, encapsulate first, as described in the mechanics.

## When to use

- **When a name does not say what the variable holds.** Single letters outside tiny scopes, `data`, `info`, `tmp`, `result`, and `value` are the usual offenders.
- **When a name has become wrong.** The variable used to hold all orders and now holds only unshipped ones; the name must follow.
- **When a number has no unit.** Add `Ms`, `Seconds`, `Cents`, `Bytes`, or whatever applies, before someone mixes them up.
- **When a boolean does not read as a fact.** Rename `flag` or `check` to `isExpired` or `hasPendingRefund`.
- **When code and business use different words for the same thing.** Rename toward the domain vocabulary so conversations and code align.
- **When you just figured out what a variable means.** Capture that understanding in the name before you forget it, as a small commit of its own.

## When to not use

- **When the scope is tiny and convention covers it.** `i` in a three-line loop, `x` and `y` for coordinates, and `err` in a `catch` are clear to every reader. Longer names there add noise.
- **When the new name is only different, not better.** Renames cost review attention and make history harder to follow. Rename when the new name carries more information or removes a lie.
- **When the variable is published and you have no migration path.** Exported names are part of an interface. Use a deprecated alias, or for mutable state, encapsulate first.
- **When the name is used reflectively or appears in data.** Variables whose names become object keys, query parameters, template bindings, or serialized fields need their consumers updated too. That is closer to [Rename Field](../rename-field/), with a data migration.
- **When the variable has several jobs.** No single name will be honest. Use [Split Variable](../split-variable/) first, then name each part.
- **When you are tempted to rename in the middle of a behavior change.** Make the rename its own commit so reviewers can check it quickly and the behavior change stays readable.

## Related patterns

- [Change Function Declaration](../change-function-declaration/): the same refactoring for function names and parameters.
- [Rename Field](../rename-field/): renaming a field of a record or class, where the name may also be part of stored or transmitted data.
- [Encapsulate Variable](../encapsulate-variable/): makes renaming a widely used variable safe by routing all access through two functions.
- [Mysterious Name](../mysterious-name/): the code smell that Rename Variable fixes most often.
- [Extract Variable](../extract-variable/): introduces a new, well-named variable for an expression instead of renaming an existing one.
- [Split Variable](../split-variable/): separates a variable with several roles so each can get an honest name.
- [Ubiquitous Language](../ubiquitous-language/): the shared domain vocabulary that good names should use.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 6 presents Rename Variable; chapter 3 opens the catalog of smells with Mysterious Name. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Rename Variable", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/renameVariable.html>
- Martin Fowler, "TwoHardThings", martinfowler.com. Collects the Phil Karlton quote about naming and its variants. <https://martinfowler.com/bliki/TwoHardThings.html>
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 11, "The Power of Variable Names", on name length, scope, boolean names, and units.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Chapter 2, "Meaningful Names".
- Felienne Hermans, *The Programmer's Brain*, Manning, 2021. Includes a chapter on how names affect comprehension and how to choose better ones.
- Arlo Belshee, blog series on naming as a process, published on his personal blog from 2016. Describes improving names in small steps, from nonsense to honest to domain-specific.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The source of the Ubiquitous Language idea.
- Visual Studio Code documentation, "Refactoring", including Rename Symbol. <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, "Naming convention (programming)". <https://en.wikipedia.org/wiki/Naming_convention_(programming)>
