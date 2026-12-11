---
title: Encapsulate Variable
slug: encapsulate-variable
category: refactorings
kind: refactoring
summary: Route every read and write of widely used data through a pair of functions, so that access can be controlled, observed, and changed in one place.
aliases:
  - Encapsulate Field
  - Self-Encapsulate Field
tags:
  - refactoring
  - encapsulation
  - mutable-state
  - data
related:
  - encapsulate-record
  - encapsulate-collection
  - global-data
  - mutable-data
  - rename-variable
  - remove-setting-method
  - information-hiding
  - singleton
---

# Encapsulate Variable

## Summary

Encapsulate Variable takes data that code reads and writes directly, such as a module-level variable, a shared configuration object, or a public field, and puts a getter and a setter function in front of it. Every access then goes through those functions. Nothing about the behavior changes on day one, but you have turned a scattered, invisible dependency into a single choke point where you can validate, log, copy, or restructure the data. In the first edition of Martin Fowler's *Refactoring* the closest entries were Encapsulate Field and Self Encapsulate Field.

## Motivation

Functions are easy to refactor. If you want to rename or move one, you can leave the old one behind as a forwarder while callers migrate. Data is harder. A variable has no body to forward from: every piece of code that reads or writes it must change at the same moment you move or rename it. For a local variable in a short function that is trivial. For data with a wide scope, it is the difference between a five-minute change and a week of coordination.

That is why Fowler treats wide-scope mutable data as one of the main obstacles to refactoring, and lists [Global Data](../global-data/) and [Mutable Data](../mutable-data/) among the code smells. The cure he reaches for first is to [encapsulate](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) the data behind functions, converting a hard problem (reorganizing data) into an easy one (reorganizing functions).

Once all access flows through a getter and a setter, several things become possible:

- **You can see who changes the data.** Put a breakpoint or a log line in the setter, and every write in the system shows up. With direct access, finding the code that overwrote a value means searching the whole codebase.
- **You can validate writes.** A setter can reject a negative slot length or a time zone the system does not support, at the moment of the write rather than later, far from the cause.
- **You can control mutation.** The getter can return a copy or a read-only view so callers cannot change shared state behind your back.
- **You can change the representation.** Once nobody touches the variable directly, you can rename it, move it into a class, split it into two fields, or load it from a database, and only the two accessor functions change.

This is [information hiding](../information-hiding/), the idea David Parnas set out in 1972: put each decision that is likely to change behind an interface so the rest of the system does not depend on it. Encapsulate Variable applies it to the humblest decision of all, "where does this value live?"

Encapsulation is also the first step for data that has structure. Once a record is behind accessors, [Encapsulate Record](../encapsulate-record/) can turn it into a class, and [Encapsulate Collection](../encapsulate-collection/) can stop callers from mutating a shared list.

## Mechanics

1. **Create encapsulating functions to read and update the variable.** In TypeScript, a module that exports a `get` function and a `set` function is the usual shape for module-level data. For a class field, use a private field with methods or with `get` and `set` accessors.
2. **Run static checks.** The new functions compile and do nothing yet.
3. **Replace each direct reference to the variable with a call to the appropriate function.** Test after each replacement, or after each file. Reads become getter calls; assignments become setter calls.
4. **Restrict the visibility of the variable.** Stop exporting it, or mark the field `private` (or use a `#` private field). Any reference you missed now fails to compile, which is the point of this step. If a language or a dynamic access path does not let you restrict it, rename the variable to something obviously internal and check what breaks.
5. **Test.**
6. **If the value is a record or collection, decide how to protect its contents.** Encapsulating the variable stops reassignment, but a caller who gets the object can still change its fields. Either return a copy, return a read-only view, or go further with [Encapsulate Record](../encapsulate-record/) or [Encapsulate Collection](../encapsulate-collection/).

## Example

A clinic appointment system keeps its scheduling policy in a shared, mutable object. An admin endpoint changes it at run time, and several modules read it.

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  slotMinutes: number;
  bufferMinutes: number;
  timeZone: string;
}

export const schedulingPolicy: SchedulingPolicy = {
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
};

// admin-routes.ts
schedulingPolicy.slotMinutes = body.slotMinutes;
schedulingPolicy.timeZone = body.timeZone;

// availability.ts
const step = schedulingPolicy.slotMinutes + schedulingPolicy.bufferMinutes;

// reminder-job.ts: a "temporary" tweak during a holiday week, never reverted
schedulingPolicy.bufferMinutes = 0;
```

TypeScript's module system already stops other files from reassigning an imported binding, so nobody can write `schedulingPolicy = ...` from outside. But anybody can change its fields. A bug report says appointments are booked back to back with no buffer, and finding the culprit means searching every file for `bufferMinutes =`. There is no validation, so a typo in the admin form can set `slotMinutes` to zero and break availability for everyone.

**Step 1: create the accessor functions.** Keep the existing export for now so the code still compiles while you migrate.

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  slotMinutes: number;
  bufferMinutes: number;
  timeZone: string;
}

export const schedulingPolicy: SchedulingPolicy = {
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
};

export function getSchedulingPolicy(): SchedulingPolicy {
  return schedulingPolicy;
}

export function setSchedulingPolicy(next: SchedulingPolicy): void {
  Object.assign(schedulingPolicy, next);
}
```

**Step 2: replace direct references, one file at a time.**

```typescript
// admin-routes.ts
setSchedulingPolicy({ ...getSchedulingPolicy(), slotMinutes: body.slotMinutes, timeZone: body.timeZone });

// availability.ts
const policy = getSchedulingPolicy();
const step = policy.slotMinutes + policy.bufferMinutes;
```

The holiday tweak in `reminder-job.ts` is a write that should never have happened. Converting it to a setter call makes it visible in review, where it can be deleted.

**Step 3: restrict visibility and protect the contents.** Stop exporting the variable. Now any missed reference is a compile error. Then make the getter return a frozen copy, and add validation and an audit hook to the setter.

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  readonly slotMinutes: number;
  readonly bufferMinutes: number;
  readonly timeZone: string;
}

type PolicyListener = (previous: SchedulingPolicy, next: SchedulingPolicy) => void;

let current: SchedulingPolicy = Object.freeze({
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
});

const listeners: PolicyListener[] = [];

export function getSchedulingPolicy(): SchedulingPolicy {
  return current;
}

export function setSchedulingPolicy(next: SchedulingPolicy): void {
  if (!Number.isInteger(next.slotMinutes) || next.slotMinutes < 5 || next.slotMinutes > 240) {
    throw new RangeError(`slotMinutes must be an integer from 5 to 240, got ${next.slotMinutes}`);
  }
  if (!Number.isInteger(next.bufferMinutes) || next.bufferMinutes < 0) {
    throw new RangeError(`bufferMinutes must be a non-negative integer, got ${next.bufferMinutes}`);
  }
  if (!Intl.supportedValuesOf("timeZone").includes(next.timeZone)) {
    throw new RangeError(`Unsupported time zone: ${next.timeZone}`);
  }
  const previous = current;
  current = Object.freeze({ ...next });
  for (const listener of listeners) listener(previous, current);
}

export function onSchedulingPolicyChange(listener: PolicyListener): void {
  listeners.push(listener);
}
```

Because the stored object is frozen and every update replaces it with a new frozen object, the getter can return it directly: callers cannot mutate it, and the `readonly` modifiers make the compiler reject attempts to try. A caller that holds on to an old policy keeps a consistent snapshot rather than seeing fields change halfway through a calculation.

Usage now looks like this:

```typescript
import {
  getSchedulingPolicy,
  onSchedulingPolicyChange,
  setSchedulingPolicy,
} from "./scheduling-policy.js";

onSchedulingPolicyChange((previous, next) => {
  console.info("scheduling policy changed", { previous, next });
});

setSchedulingPolicy({ ...getSchedulingPolicy(), bufferMinutes: 15 });

try {
  setSchedulingPolicy({ ...getSchedulingPolicy(), slotMinutes: 0 });
} catch (error) {
  console.error((error as Error).message); // slotMinutes must be an integer from 5 to 240, got 0
}
```

The next time someone asks "who changed the buffer?", the listener answers. And if the policy later moves to a database or becomes per-clinic, only this module changes; the rest of the system already calls `getSchedulingPolicy()`.

**A class-field variation.** For a public field on a class, TypeScript's `get` and `set` accessors let you encapsulate without changing any call site syntax: `clinic.capacity = 12` keeps compiling, but now runs your setter. That is convenient, and it hides the fact that an assignment does work. Prefer explicit methods when the setter validates or has side effects that callers should be aware of.

## When to use

- **When data is read or written from more than one module.** The wider the scope, the more an access point pays off. Module-level variables, shared configuration objects, and public fields are the usual candidates.
- **When you need to find out who changes a value.** A setter is a single place to log, trace, or break.
- **When you want to validate writes.** Reject invalid values at the moment they are set, close to the cause.
- **When you plan to move, rename, or restructure the data.** Encapsulate first, then change the representation behind the functions. See [Rename Variable](../rename-variable/) for wide-scope renames.
- **As the first step toward Encapsulate Record or Encapsulate Collection.** Get control of the reference before you control the contents.
- **When untangling global state for testing.** A setter gives tests a controlled way to install a known value and restore the old one afterward.

## When to not use

- **For local variables in short functions.** If every use is on the same screen, accessors add ceremony without protection.
- **For immutable values.** A `const` number or a deeply frozen object cannot be changed by callers, so most of the motivation is gone. Fowler notes that immutable data needs encapsulation much less, though it can still help if you expect to move or rename it.
- **When a getter and a setter just expose the field under a different name.** Accessors that forward every read and write without any checks or copying are better than nothing during a migration, but on their own they are a thin disguise. The goal is to move behavior next to the data, not to generate boilerplate. See [Remove Setting Method](../remove-setting-method/) when a field should not be writable at all.
- **When the real fix is to stop sharing the data.** Sometimes encapsulating a global just makes a [Singleton](../singleton/). If each caller could receive the value as a parameter, passing it explicitly is often cleaner and easier to test.
- **When access is on a hot path and the getter copies large data.** Returning a defensive copy of a big array on every read can be costly; freeze and share, or use a read-only view, instead.

## Related patterns

- [Encapsulate Record](../encapsulate-record/): replaces a record held in an encapsulated variable with a class that controls its fields.
- [Encapsulate Collection](../encapsulate-collection/): stops callers from mutating a shared collection by exposing add and remove operations instead.
- [Global Data](../global-data/): the code smell this refactoring addresses first.
- [Mutable Data](../mutable-data/): the broader smell of data that changes in ways that are hard to follow.
- [Rename Variable](../rename-variable/): renaming a widely used variable is much safer once it is encapsulated.
- [Remove Setting Method](../remove-setting-method/): removes the setter when a value should be fixed after construction.
- [Information Hiding](../information-hiding/): the design principle behind putting data behind an interface.
- [Singleton](../singleton/): a pattern that encapsulated globals often turn into, for better or worse.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 6 introduces Encapsulate Variable, and chapter 3 discusses the Global Data and Mutable Data smells. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Encapsulate Variable", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/encapsulateVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The "Encapsulate Field" and "Self Encapsulate Field" entries.
- David L. Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 15(12), 1972. The original statement of information hiding. <https://doi.org/10.1145/361598.361623>
- William Wulf and Mary Shaw, "Global Variable Considered Harmful", *ACM SIGPLAN Notices*, 1973. An early argument against unrestricted shared variables.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Discusses state, accessors, and when setters are appropriate.
- MDN Web Docs, "Object.freeze()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- TypeScript documentation, "Classes", covering `readonly`, `private`, `#` private fields, and `get` and `set` accessors. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, "Global variable". <https://en.wikipedia.org/wiki/Global_variable>
