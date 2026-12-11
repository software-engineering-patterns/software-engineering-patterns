---
title: Replace Derived Variable with Query
slug: replace-derived-variable-with-query
category: refactorings
kind: refactoring
summary: Remove a stored variable whose value can always be calculated from other data, and calculate it on demand instead, so it can never drift out of sync.
aliases: []
tags:
  - refactoring
  - mutable-data
  - data
  - consistency
related:
  - replace-temp-with-query
  - mutable-data
  - introduce-assertion
  - remove-dead-code
  - combine-functions-into-transform
  - memoization
  - split-variable
  - encapsulate-variable
---

# Replace Derived Variable with Query

## Summary

Replace Derived Variable with Query removes a field or variable that holds a value you could compute from other data, and replaces every read of it with a function that does the computation. A running total that every mutator must remember to update becomes a getter that sums the items. The data now has one [single source of truth](https://en.wikipedia.org/wiki/Single_source_of_truth), and a whole class of "forgot to update the total" bugs disappears. Martin Fowler added it to the second edition of *Refactoring* (2018), in the chapter on organizing data.

## Motivation

Mutable data is one of the biggest sources of bugs in ordinary business code. Every assignment is a place where the program's state can become inconsistent, and the more places a value is assigned, the harder it is to reason about. A derived variable is mutable data with a twist: its correct value is already fully determined by other data, so every assignment to it is redundant work that can only go wrong.

Picture a shopping cart class with an `items` array and a `totalCents` field. The constructor sets the total to zero, `addItem` adds to it, `removeItem` subtracts from it, and `changeQuantity` adjusts it by the difference. That is three places that must be kept in step with the items, plus every future method someone adds. When a colleague writes `clear()` six months from now and resets the items but not the total, nothing fails to compile. A customer simply sees an empty cart that costs $42.

Fowler's reasoning in *Refactoring* is that a calculation makes the meaning of the data explicit and removes the risk that the stored value fails to match the source. A getter named `totalCents` whose body says "sum of quantity times unit price" tells the reader exactly what the total is. A field with that name tells the reader only that someone, somewhere, is supposed to keep it right.

Typical signals:

- A field that is updated "on the side" by several methods whenever another field changes.
- Comments such as "remember to update the count when you change this list".
- Bugs that turn up as a summary disagreeing with the details: a badge saying "3 unread" over an inbox with two unread messages.
- Tests that set up an object and then also have to set its derived field, or that break when they forget to.
- The [Mutable Data](../mutable-data/) smell in general, where you are trying to shrink the scope and number of assignments.

There is one important exception, which Fowler also points out. If the source data is immutable, a derived value calculated once at construction cannot drift, because nothing it depends on can change. In that case keeping the derived value in a field is harmless and sometimes useful. The refactoring is about derived values whose sources keep moving.

## Mechanics

The trick in the mechanics is to prove the calculation is right before you trust it, using an assertion that compares the stored value with the computed one while both still exist.

1. **Identify every point where the variable is updated.** Use your editor's "find all references", and filter for writes. If the variable is a public field written from outside the class, apply [Encapsulate Variable](../encapsulate-variable/) first so every write goes through one place. If one variable is used for more than one purpose, use [Split Variable](../split-variable/) to separate them.
2. **Create a function that calculates the value from its sources.** Name it after what the value means, not how it is computed.
3. **Use [Introduce Assertion](../introduce-assertion/) to check that the variable and the calculation agree** wherever the variable is read. In TypeScript this can be a small `assert` helper or Node's `node:assert` module.
4. **Run the tests.** If an assertion fires, you have found either a mistake in your calculation or an existing bug where the stored value already drifts. Either way, stop and understand it before going further. Finding a latent bug at this step is common, and it is exactly the kind of bug this refactoring eliminates.
5. **Replace every reader of the variable with a call to the new function.** If you made the calculation a getter with the same name, many readers change automatically.
6. **Run the tests.**
7. **Apply [Remove Dead Code](../remove-dead-code/) to the declaration and to every update of the variable.** Run the tests again. Commit.

If the assertion in step 3 ever fires in production code you shipped temporarily, that is valuable information too, but it is better to keep this whole sequence inside one short-lived branch and rely on tests.

## Example

A warehouse system tracks stock for each product across several bins. The `StockLevel` class keeps an `onHand` field that the movement methods update as they go.

```typescript
interface BinQuantity {
  binId: string;
  quantity: number;
}

export class StockLevel {
  private bins = new Map<string, number>();
  private onHand = 0; // must equal the sum of all bins

  constructor(readonly sku: string, initial: readonly BinQuantity[] = []) {
    for (const { binId, quantity } of initial) {
      this.bins.set(binId, quantity);
      this.onHand += quantity;
    }
  }

  receive(binId: string, quantity: number): void {
    this.bins.set(binId, (this.bins.get(binId) ?? 0) + quantity);
    this.onHand += quantity;
  }

  pick(binId: string, quantity: number): void {
    const current = this.bins.get(binId) ?? 0;
    if (quantity > current) throw new Error(`Bin ${binId} holds only ${current}`);
    this.bins.set(binId, current - quantity);
    this.onHand -= quantity;
  }

  transfer(fromBin: string, toBin: string, quantity: number): void {
    this.pick(fromBin, quantity);
    this.receive(toBin, quantity);
  }

  // Added later for cycle counts. Forgot to touch onHand.
  correctCount(binId: string, countedQuantity: number): void {
    this.bins.set(binId, countedQuantity);
  }

  get totalOnHand(): number {
    return this.onHand;
  }

  canFulfill(quantity: number): boolean {
    return this.onHand >= quantity;
  }
}
```

The bug is visible once you look for it: `correctCount` changes a bin but leaves `onHand` alone. After a cycle count finds 3 units where the system thought there were 10, `canFulfill(8)` still says yes, and an order gets promised stock that does not exist.

**Steps 1 to 3: find the updates, write the calculation, and assert.** The updates are the constructor, `receive`, and `pick` (`transfer` goes through those two). The calculation is a sum over the bins. Before changing any reader, add an assertion at each read.

```typescript
import assert from "node:assert/strict";

export class StockLevel {
  // ...fields and mutators unchanged...

  private calculatedOnHand(): number {
    let sum = 0;
    for (const quantity of this.bins.values()) sum += quantity;
    return sum;
  }

  get totalOnHand(): number {
    assert.equal(this.onHand, this.calculatedOnHand());
    return this.onHand;
  }

  canFulfill(quantity: number): boolean {
    assert.equal(this.onHand, this.calculatedOnHand());
    return this.onHand >= quantity;
  }
}
```

**Step 4: run the tests.** If the test suite has a case for `correctCount` followed by a stock check, the assertion fires and exposes the drift. If it does not, this is a good moment to write that test. It documents the bug you are about to fix as a side effect of the refactoring. Strictly speaking, fixing it changes behavior; say so in the commit message so nobody is surprised.

**Steps 5 to 7: switch the readers, then delete the field.** Once every reader uses the calculation, the field and its updates are dead code.

```typescript
interface BinQuantity {
  binId: string;
  quantity: number;
}

export class StockLevel {
  private readonly bins = new Map<string, number>();

  constructor(readonly sku: string, initial: readonly BinQuantity[] = []) {
    for (const { binId, quantity } of initial) this.bins.set(binId, quantity);
  }

  receive(binId: string, quantity: number): void {
    this.bins.set(binId, (this.bins.get(binId) ?? 0) + quantity);
  }

  pick(binId: string, quantity: number): void {
    const current = this.bins.get(binId) ?? 0;
    if (quantity > current) throw new Error(`Bin ${binId} holds only ${current}`);
    this.bins.set(binId, current - quantity);
  }

  transfer(fromBin: string, toBin: string, quantity: number): void {
    this.pick(fromBin, quantity);
    this.receive(toBin, quantity);
  }

  correctCount(binId: string, countedQuantity: number): void {
    this.bins.set(binId, countedQuantity);
  }

  get totalOnHand(): number {
    let sum = 0;
    for (const quantity of this.bins.values()) sum += quantity;
    return sum;
  }

  canFulfill(quantity: number): boolean {
    return this.totalOnHand >= quantity;
  }
}

// Usage
const level = new StockLevel("WIDGET-42", [
  { binId: "A-01", quantity: 6 },
  { binId: "B-07", quantity: 4 },
]);
level.transfer("A-01", "B-07", 2);
level.correctCount("B-07", 3); // cycle count found less than expected
console.log(level.totalOnHand); // 7
console.log(level.canFulfill(8)); // false
```

Each mutator now does one thing. Adding a new movement type, such as `scrap` or `returnToVendor`, cannot break the total, because there is no total to break. The class is also smaller, and the meaning of "on hand" is written down in one getter.

### A variant: derived from immutable inputs

Sometimes the source is a value that never changes after construction, for example an invoice snapshot loaded from storage. Then a derived field set once in the constructor is safe:

```typescript
export class InvoiceSnapshot {
  readonly totalCents: number;

  constructor(readonly lines: readonly { amountCents: number }[]) {
    this.totalCents = lines.reduce((sum, line) => sum + line.amountCents, 0);
  }
}
```

With `readonly` arrays and fields, TypeScript itself guards the invariant. You can leave this alone, or produce such derived values in bulk with [Combine Functions into Transform](../combine-functions-into-transform/), which builds an enriched read-only record from source data.

## When to use

- **When a field is maintained in parallel with the data it summarizes.** Totals, counts, flags such as `isEmpty` or `hasErrors`, "last updated" values that mirror the newest entry in a list.
- **When you have seen, or can imagine, a bug where the summary disagrees with the details.** That bug will recur with every new mutator until the stored copy is gone.
- **When several methods contain the same "and also update X" line.** That duplication is the cost of keeping a derived value, paid on every write.
- **When you are reducing the scope of mutable state** before a bigger change, such as making a class immutable or moving it across a module boundary.
- **When the calculation is cheap relative to how often it is read.** Summing a few dozen items on every read is negligible in almost every application.

## When to not use

- **When the calculation is genuinely expensive and read on a hot path,** and a profiler confirms it. Summing a million ledger entries on every page view is a real cost. Then keep a stored value, but make the cache explicit: compute it in one place, invalidate it in one place, and consider [Memoization](../memoization/) keyed on an immutable source, or a version counter that the cache checks.
- **When the source data is immutable.** A value computed once from data that cannot change cannot drift. The refactoring buys nothing.
- **When the "derived" value is really a record of history.** An account balance that results from applying transactions might look derived, but if old transactions get archived, pruned, or corrected under a policy, the stored balance becomes a fact in its own right. Do not replace it with a query over data you no longer keep.
- **When the source lives in another process or service.** Recomputing an order count by calling a remote API on every read trades a consistency bug for latency and availability problems. A deliberate cached or denormalized copy, with a clear update mechanism, is the better design there.
- **When the variable is stored in a database for querying.** A denormalized column used for sorting or indexing is a persistence design choice, not a class-level variable. Treat it with database tools such as computed columns, triggers, or [materialized views](../materialized-view/), not with this refactoring.

## Inverse refactoring

Fowler does not name an inverse. The reverse move, storing a calculated value to avoid recomputing it, is caching. When you need it, treat it as a performance optimization with an explicit invalidation story rather than as a refactoring, and keep the calculation around so you can assert against the cache in tests.

## Related patterns

- [Replace Temp with Query](../replace-temp-with-query/): the same idea at the scope of a single function, turning a local variable into a call.
- [Mutable Data](../mutable-data/): the code smell this refactoring reduces by removing redundant assignments.
- [Introduce Assertion](../introduce-assertion/): the safety step that proves the calculation matches the stored value before you delete it.
- [Remove Dead Code](../remove-dead-code/): the final step, deleting the field and its updates.
- [Encapsulate Variable](../encapsulate-variable/): a preparatory step when the derived value is written from outside its class.
- [Split Variable](../split-variable/): untangle a variable used for two purposes before deciding whether either is derived.
- [Combine Functions into Transform](../combine-functions-into-transform/): a home for derived values computed once from read-only data.
- [Memoization](../memoization/): the disciplined alternative when the calculation is too expensive to repeat.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 9, "Organizing Data", includes Replace Derived Variable with Query with its mechanics and examples. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Derived Variable with Query", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceDerivedVariableWithQuery.html>
- Martin Fowler, "Changes for the 2nd Edition of Refactoring", martinfowler.com. Lists the refactorings new to the second edition. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. The Uniform Access Principle, which lets a stored field become a computed query without changing callers.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Getting a class under test before changing its state handling.
- Wikipedia, "Single source of truth". <https://en.wikipedia.org/wiki/Single_source_of_truth>
- Wikipedia, "Database normalization". The same principle of not storing redundant data, applied to schemas. <https://en.wikipedia.org/wiki/Database_normalization>
