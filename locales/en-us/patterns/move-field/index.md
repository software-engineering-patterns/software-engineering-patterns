---
title: Move Field
slug: move-field
category: refactorings
kind: refactoring
summary: Move a field from the record or class where it lives to the one that more naturally owns the data, updating every reader and writer to use the new home.
aliases: []
tags:
  - refactoring
  - data-structures
  - cohesion
  - modularity
related:
  - move-function
  - encapsulate-variable
  - encapsulate-record
  - extract-class
  - introduce-assertion
  - data-clumps
  - shotgun-surgery
  - expand-and-contract
---

# Move Field

## Summary

Move Field relocates a piece of data from one record, class, or object to another, and redirects every read and write to the new location. It is the data counterpart of [Move Function](../move-function/). The usual reason is that the field describes a different concept than the one that currently holds it, so keeping it there forces extra parameters, duplicated updates, or inconsistent copies. Fowler treats it as one of the more delicate moves in the catalog, because data has more connections than behavior: every reader, every writer, and often a database column.

## Motivation

Fred Brooks wrote in *The Mythical Man-Month* that showing your tables (data structures) makes the flowcharts (code) obvious. Fowler makes a similar point when he motivates Move Field: much of a program's strength comes from its [data structures](https://en.wikipedia.org/wiki/Data_structure). When the data is shaped well, the code that uses it is simple. When it is shaped badly, code has to compensate everywhere: carrying extra values around, copying them between objects, and keeping those copies in sync.

You rarely get the data structures right on the first try. You learn the domain as you build, and a field that looked like it belonged to a customer turns out to belong to the customer's contract, or a value that looked per-item turns out to be per-order. Move Field is how you fix that once you see it.

Signals that a field is in the wrong place:

- **You always pass it along with another object.** Whenever you hand a function an `Account`, you also hand it `account.currency`, or vice versa. That is a [Data Clumps](../data-clumps/) smell, and the field probably belongs with the thing it travels with.
- **A change to one record forces a change to another.** Updating a product's tax category means updating every line item that copied it. That is [Shotgun Surgery](../shotgun-surgery/) at the data level.
- **Copies drift apart.** The same fact is stored in two places, and a bug report shows them disagreeing. A single home is the cure, the data-structure form of a [single source of truth](https://en.wikipedia.org/wiki/Single_source_of_truth).
- **A function moved, and its data should follow.** After a [Move Function](../move-function/), the function may reach back to its old home for a field. Moving that field too finishes the job.
- **A cluster of fields wants its own class.** When several fields move together, you are really doing [Extract Class](../extract-class/), which uses Move Field for each member.

A special and important case is moving a field from many instances to a shared object. If every `Subscription` stores its own trial length, but that length is really a property of the `Plan`, moving it to the plan changes the program from "each subscription has a value" to "all subscriptions on a plan share a value". That is only a refactoring if every subscription on a plan already has the same value. You prove that first, usually with an assertion, before you remove the per-instance copy.

## Mechanics

1. **Make sure the field is encapsulated.** All reads and writes should go through accessors. For a plain record, apply [Encapsulate Record](../encapsulate-record/); for a single exposed field or variable, [Encapsulate Variable](../encapsulate-variable/). Run the tests. This step is what makes the rest safe, because afterward there are only two places (the getter and the setter) that touch the field directly.
2. **Create the field and its accessors in the target.** Run the compiler.
3. **Make sure the source can reach the target.** Usually an existing field or function gives you the target object. If not, add a reference, or decide that the move needs a different shape.
4. **If the target is shared, check the values agree.** Add an assertion (see [Introduce Assertion](../introduce-assertion/)) in the setter or constructor that the source's value equals the target's. Run the tests, and for important data, run it in production for a while, logging rather than throwing.
5. **Change the source's accessors to use the target field.** The getter reads from the target; the setter writes to the target (or, for a shared value, is removed). Run the tests.
6. **Remove the source field.** Run the tests. Then consider whether callers should talk to the target directly, and if so, update them and remove the source accessors.

For persistent data, add a schema step. A column cannot move in one deployment without downtime, so use [Expand and Contract](../expand-and-contract/): add the new column, write to both, backfill, switch reads, stop writing the old column, and finally drop it. Each phase is its own deployment, and the accessor encapsulation from step 1 is what keeps the application side of each phase small.

## Example

A software-as-a-service company sells subscriptions on several plans. When the code was first written, each subscription copied the plan's trial length at creation time.

```typescript
export class Plan {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly monthlyPriceCents: number,
  ) {}
}

export class Subscription {
  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    public trialDays: number,
  ) {}

  get trialEndsAt(): Date {
    return new Date(this.startedAt.getTime() + this.trialDays * 86_400_000);
  }

  isInTrial(now: Date): boolean {
    return now < this.trialEndsAt;
  }
}

// Somewhere in the signup flow
const TRIAL_DAYS_BY_PLAN: Record<string, number> = { starter: 14, team: 30, enterprise: 30 };

export function startSubscription(customerId: string, plan: Plan, now: Date): Subscription {
  return new Subscription(crypto.randomUUID(), customerId, plan, now, TRIAL_DAYS_BY_PLAN[plan.id] ?? 14);
}
```

The trial length is really a property of the plan: marketing sets it per plan, and the lookup table in the signup flow is a second, informal home for plan data. When marketing wants a 21-day trial on the team plan, someone has to know about that table.

**Step 1: encapsulate.** `trialDays` is a public mutable field. Make it private behind accessors and check who uses the setter. In this codebase, only a support tool writes it, to grant extensions. That is an important discovery: some subscriptions legitimately differ from their plan. A shared plan field cannot model that on its own.

```typescript
export class Subscription {
  #trialDays: number;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    trialDays: number,
  ) {
    this.#trialDays = trialDays;
  }

  get trialDays(): number {
    return this.#trialDays;
  }

  set trialDays(days: number) {
    this.#trialDays = days;
  }

  // trialEndsAt and isInTrial unchanged
}
```

The extension is a different fact from the plan's trial length. So the design that falls out is: the plan owns the base trial length, and the subscription owns an optional extension. You will move the base value and introduce the extension as a separate field, which keeps this a behavior-preserving change.

**Step 2: create the field on the target.**

```typescript
export class Plan {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly monthlyPriceCents: number,
    readonly trialDays: number,
  ) {}
}
```

The compiler lists every place a `Plan` is constructed. Fill in the values from the signup table.

**Step 3: check that the values agree.** Before switching reads, add a temporary assertion in the `Subscription` constructor and run it against the test suite and a production data export.

```typescript
if (trialDays !== plan.trialDays) {
  logger.warn("trial length differs from plan", { subscriptionId: id, trialDays, planTrialDays: plan.trialDays });
}
```

This flags two kinds of rows: subscriptions with support extensions (expected) and a handful of legacy subscriptions created before the starter plan's trial changed from 30 days to 14. Those legacy rows are why this is a judgment call and not a mechanical step. The team decides to record their difference as an extension during the data migration, so their behavior does not change.

**Step 4: switch the accessors to the target.**

```typescript
export class Subscription {
  #trialExtensionDays = 0;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    trialExtensionDays = 0,
  ) {
    this.#trialExtensionDays = trialExtensionDays;
  }

  get trialDays(): number {
    return this.plan.trialDays + this.#trialExtensionDays;
  }

  extendTrial(days: number): void {
    if (days <= 0) throw new RangeError("Extension must be positive");
    this.#trialExtensionDays += days;
  }

  get trialEndsAt(): Date {
    return new Date(this.startedAt.getTime() + this.trialDays * 86_400_000);
  }

  isInTrial(now: Date): boolean {
    return now < this.trialEndsAt;
  }
}
```

**Step 5: remove the old field and the lookup table.** The signup flow simplifies:

```typescript
const team = new Plan("team", "Team", 4_900, 30);

const subscription = new Subscription(crypto.randomUUID(), "cus_8812", team, new Date("2026-06-01T00:00:00Z"));
subscription.extendTrial(7); // support grants a week
console.log(subscription.trialEndsAt.toISOString()); // 2026-07-08T00:00:00.000Z
```

In the database, this was an expand-and-contract migration: add `plans.trial_days` and `subscriptions.trial_extension_days`, backfill both from the old `subscriptions.trial_days`, switch the application to the new accessors, and drop the old column a release later.

Notice that the generic setter disappeared. Moving the field exposed that "set the trial length" was never a real operation; "extend the trial" was. That is a common side effect: when data finds its proper home, the operations on it get clearer names.

## When to use

- **When a field is always used together with another object's data.** Move it next to the data it travels with.
- **When changing one value forces updates to copies elsewhere.** Store it once, in the owner, and let others read through a reference.
- **When a [Move Function](../move-function/) left a function reaching back for data.** Move the data too, so the function's new home is self-sufficient.
- **When you are splitting a class.** [Extract Class](../extract-class/) is a sequence of Move Field and Move Function steps.
- **When values duplicated across instances are really a shared property.** Move them to the shared object, after proving that every instance agrees.

## When to not use

- **When the copy is intentional.** An order line stores the price at the time of purchase precisely so that later catalog changes do not rewrite history. That is a snapshot, not a misplaced field. Moving it to the product would be a bug.
- **When the field is part of a wire format or a public API.** External consumers depend on its location. Keep the old field as a computed, deprecated view, or version the API.
- **When instances do not agree and you have not decided what that means.** Moving a per-instance value to a shared object changes behavior for every instance that differs. Resolve the differences first.
- **When the source has no reliable path to the target.** If reaching the new home requires a database lookup or a long chain of objects (see [Message Chains](../message-chains/)), the move may cost more in coupling than it saves.
- **When you cannot encapsulate the field first.** A field read directly from dozens of modules, or from serialized data you do not control, is not safe to move until access is funneled through accessors.

## Related patterns

- [Move Function](../move-function/): the companion move for behavior; fields and the functions that use them often move as a pair.
- [Encapsulate Variable](../encapsulate-variable/): the required first step that funnels all access through accessors.
- [Encapsulate Record](../encapsulate-record/): the same first step for plain records and object literals.
- [Extract Class](../extract-class/): moves several fields and functions into a new class at once.
- [Introduce Assertion](../introduce-assertion/): proves that values agree before you move a field to a shared object.
- [Data Clumps](../data-clumps/): fields that always travel together are a hint that one of them is in the wrong place.
- [Shotgun Surgery](../shotgun-surgery/): duplicated data that must change in many places is one cause.
- [Expand and Contract](../expand-and-contract/): the deployment technique for moving a persisted field without downtime.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Move Field appears in the chapter on moving features, including the case of moving a field to a shared object. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Move Field", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/moveField.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Move Field entry.
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Anniversary edition, Addison-Wesley, 1995. The source of the observation that data structures, more than code, reveal a design.
- Scott W. Ambler and Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006. "Move Column" and the transition-period techniques for changing schemas safely.
- Danilo Sato, "ParallelChange", martinfowler.com, 2014. The expand, migrate, and contract sequence for changing an interface in steps. <https://martinfowler.com/bliki/ParallelChange.html>
- Craig Larman, *Applying UML and Patterns*, 3rd edition, Prentice Hall, 2004. The Information Expert principle for deciding which object owns which data.
- Alexander Shvets, "Move Field", Refactoring.Guru. <https://refactoring.guru/move-field>
- Wikipedia, "Database normalization". The relational view of storing each fact once. <https://en.wikipedia.org/wiki/Database_normalization>
