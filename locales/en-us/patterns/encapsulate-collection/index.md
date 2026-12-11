---
title: Encapsulate Collection
slug: encapsulate-collection
category: refactorings
kind: refactoring
summary: Stop a class from handing out its mutable collection; return a read-only view or copy and provide methods for adding and removing elements.
aliases: []
tags:
  - refactoring
  - encapsulation
  - collections
  - mutable-data
related:
  - encapsulate-record
  - encapsulate-variable
  - mutable-data
  - remove-setting-method
  - immutable-object
  - iterator
  - data-class
  - hide-delegate
---

# Encapsulate Collection

## Summary

Encapsulate Collection closes a gap that ordinary getters leave open. When a class returns its internal array, map, or set, any caller can push, delete, or sort it, and the owning class never finds out. The refactoring gives the class explicit methods such as `addLine` and `removeLine`, and makes the getter return something callers cannot change: a copy or a read-only view. The owner regains control over every change to its collection, so it can enforce rules and keep related data consistent. Martin Fowler describes it in both editions of *Refactoring*; in the second edition it sits in the chapter on [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).

## Motivation

Teams that carefully wrap every field in a getter often stop at collections, and the getter gives a false sense of safety. Consider:

```typescript
class Order {
  #lines: LineItem[] = [];
  get lines(): LineItem[] {
    return this.#lines;
  }
}

order.lines.push({ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 });
```

The field is private, and there is no setter, yet any caller can change the order's contents. The getter returned a reference to the same array the order uses internally, so modifying it modifies the order. This is [aliasing](https://en.wikipedia.org/wiki/Aliasing_(computing)), and it defeats the purpose of encapsulation in three ways:

- **The owner cannot enforce rules.** "No more than 50 lines", "no duplicate SKUs", and "no changes after the order is submitted" are all bypassed by a direct `push`.
- **Dependent state goes stale.** If the order caches a total, an event log, or an index by SKU, a change made through the alias updates none of them.
- **Changes are hard to trace.** When an order ends up with a wrong line, any code that ever touched `order.lines` is a suspect.

The cure has two halves. First, give the owner the operations clients legitimately need: add, remove, and perhaps replace. Then make the getter return something that cannot be used to change the internal collection. Fowler discusses both options for the getter. Returning a copy is simple and safe at runtime. Returning a read-only proxy avoids the copy but depends on what the language provides. His advice is to pick one approach and use it consistently across a codebase, so readers always know what a collection getter returns.

Fowler also warns against a heavier style that some teams adopt: hiding the collection entirely and adding a method on the owner for every operation a client might want (`lineCount`, `lineAt`, `hasLineFor`, and so on). The language's collection types already offer a rich, well-known interface. A read-only view keeps that interface while removing the ability to change the contents.

This refactoring is the collection-shaped companion to [Encapsulate Record](../encapsulate-record/), which handles plain records, and [Encapsulate Variable](../encapsulate-variable/), which handles access to a variable. It is different from the [Iterator](../iterator/) pattern, which is about traversing a collection without exposing its structure; an iterator can be one of the views an encapsulated collection hands out, but Encapsulate Collection is about who may change the contents.

## Mechanics

1. **Apply [Encapsulate Variable](../encapsulate-variable/)** if the collection is not already behind a getter.
2. **Add methods to add and remove elements.** If there is a setter for the whole collection, either remove it with [Remove Setting Method](../remove-setting-method/) or make it copy the incoming collection instead of storing the caller's reference.
3. **Run static checks.** In TypeScript, this means the compiler.
4. **Find every caller that modifies the collection** (`push`, `splice`, `sort`, `set`, `delete`, or direct index assignment) and change it to use the new methods. Run the tests after each change.
5. **Change the getter to return a protected view or a copy.** In TypeScript, declare the return type as `readonly T[]`, `ReadonlyMap<K, V>`, or `ReadonlySet<T>` so the compiler rejects mutation, and return a copy if you also want runtime protection.
6. **Run the tests.**

Step 5 is where any remaining hidden mutation shows up. A type change to `readonly LineItem[]` turns every leftover `push` into a compile error, which is a quick and complete way to find the stragglers step 4 missed.

A note on what TypeScript's readonly types do and do not do. `readonly LineItem[]` and `ReadonlyMap` are compile-time only: they remove mutating methods from the type, but a caller can still cast them away, and plain JavaScript callers never see them. [`Object.freeze`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze) gives runtime protection for arrays but not for `Map` or `Set`, and it is shallow. A copy is the only option that protects the internal collection completely, at the cost of an allocation per call.

## Example

An order management system lets customers build an order over several requests before submitting it. Several modules work on the order's lines.

```typescript
export interface LineItem {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export class Order {
  #lines: LineItem[] = [];
  #submitted = false;

  constructor(readonly id: string) {}

  get lines(): LineItem[] {
    return this.#lines;
  }
  set lines(lines: LineItem[]) {
    this.#lines = lines;
  }

  get submitted(): boolean {
    return this.#submitted;
  }

  submit(): void {
    if (this.#lines.length === 0) throw new Error(`Order ${this.id} has no lines`);
    this.#submitted = true;
  }
}

// cart-api.ts
order.lines.push({ sku, quantity, unitPriceCents: catalog.priceOf(sku) });

// promotions.ts: adds a free gift, even after submission
order.lines.push({ sku: "GIFT-TOTE", quantity: 1, unitPriceCents: 0 });

// cart-api.ts
order.lines = order.lines.filter((l) => l.sku !== skuToRemove);

// fulfillment.ts: sorts in place, reordering the customer's order as a side effect
const pickList = order.lines.sort((a, b) => a.sku.localeCompare(b.sku));
```

The order has a `submitted` flag, but nothing stops a promotion from adding a line after submission. Two lines for the same SKU are possible. And the fulfillment module reorders the customer's lines just by sorting the array it was handed, a classic aliasing bug that only shows up when someone notices the order confirmation email lists items in a strange order.

**Step 2: add methods for adding and removing elements.** Put the rules in them.

```typescript
const MAX_LINES = 50;

export class Order {
  #lines: LineItem[] = [];
  #submitted = false;

  constructor(readonly id: string) {}

  addLine(line: LineItem): void {
    this.#assertEditable();
    if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new RangeError(`Invalid quantity for ${line.sku}`);

    const existing = this.#lines.findIndex((l) => l.sku === line.sku);
    if (existing >= 0) {
      const merged = { ...line, quantity: this.#lines[existing].quantity + line.quantity };
      this.#lines = this.#lines.with(existing, merged);
      return;
    }
    if (this.#lines.length >= MAX_LINES) throw new Error(`Order ${this.id} already has ${MAX_LINES} lines`);
    this.#lines = [...this.#lines, line];
  }

  removeLine(sku: string): void {
    this.#assertEditable();
    const remaining = this.#lines.filter((l) => l.sku !== sku);
    if (remaining.length === this.#lines.length) throw new Error(`Order ${this.id} has no line for ${sku}`);
    this.#lines = remaining;
  }

  #assertEditable(): void {
    if (this.#submitted) throw new Error(`Order ${this.id} has been submitted and can no longer change`);
  }

  // ...getter, submitted, and submit() as before; the setter is gone
}
```

The setter was removed rather than fixed: its only caller wanted to remove one line, and `removeLine` says that directly.

**Steps 4 to 6: move callers to the methods, then protect the getter.**

```typescript
  get lines(): readonly LineItem[] {
    return [...this.#lines];
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
```

Callers now go through the owner, and the fulfillment module sorts its own copy:

```typescript
// cart-api.ts
order.addLine({ sku, quantity, unitPriceCents: catalog.priceOf(sku) });
order.removeLine(skuToRemove);

// promotions.ts: now fails loudly if the order was already submitted
if (!order.submitted && order.totalCents >= 10_000) {
  order.addLine({ sku: "GIFT-TOTE", quantity: 1, unitPriceCents: 0 });
}

// fulfillment.ts
const pickList = order.lines.toSorted((a, b) => a.sku.localeCompare(b.sku));
```

The getter returns a fresh array typed as `readonly LineItem[]`, so mistakes like `order.lines.push(...)` fail at compile time, and casting the type away only changes a throwaway copy. The `LineItem` elements are themselves readonly, which matters: protecting the array is not enough if callers can change `quantity` on an element inside it. If your elements are mutable objects, encapsulate them too, or make them [Immutable Objects](../immutable-object/).

`Array.prototype.with` and `toSorted` are ES2023 additions that return new arrays instead of changing the original. They make the copy-on-write style inside the class concise, and they give clients an obvious non-mutating way to sort.

## When to use

- **When a class returns a mutable collection from a getter.** This is almost always worth fixing, even if no caller misuses it yet.
- **When the owner has rules about its elements.** Limits, uniqueness, ordering, or "no changes after a state transition" need every change to go through the owner.
- **When the owner keeps derived state about the collection.** Cached totals, indexes, or counters stay correct only if the owner sees every change.
- **When you find aliasing bugs.** A collection that changes "by itself" is usually being modified through a reference someone else holds.
- **When a setter stores the caller's collection directly.** The caller and the owner then share one array, and either can change it under the other.

## When to not use

- **When the collection is immutable already.** If the class builds the collection once from a frozen source and never changes it, a `readonly` type may be all you need.
- **When the object is a plain data carrier.** A [Data Transfer Object](../data-transfer-object/) or API response with an array field has no rules to enforce; add-and-remove methods would be ceremony.
- **When copying is measurably too expensive.** A getter that copies a 100,000-element array on every call, inside a loop, can hurt. Return a `readonly` view without copying, expose an iterator, or offer targeted queries for the hot path. Measure first; most collections are small.
- **When the collection's only operations are reads.** If nobody ever modifies the collection after construction, the readonly return type alone gives you the protection without new methods.
- **When you are tempted to wrap every collection operation.** Adding `lineCount`, `firstLine`, and `lineAt` to the owner duplicates the array interface. Return a read-only view and let callers use the normal methods.

## Related patterns

- [Encapsulate Record](../encapsulate-record/): the companion refactoring for records; apply it to the owner first, then encapsulate its collections.
- [Encapsulate Variable](../encapsulate-variable/): the first step when the collection is not yet behind a getter.
- [Mutable Data](../mutable-data/): the smell that exposed collections create.
- [Remove Setting Method](../remove-setting-method/): removes the whole-collection setter that lets callers swap in a shared reference.
- [Immutable Object](../immutable-object/): makes the elements, or the whole collection, safe to hand out without copies.
- [Iterator](../iterator/): a way to give traversal access without exposing the collection's structure or contents for change.
- [Data Class](../data-class/): classes that expose their collections through plain getters and setters are a common form of this smell.
- [Hide Delegate](../hide-delegate/): a related move when clients reach through the owner into the collection's elements to do work the owner should do.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 7 covers Encapsulate Collection, including the choice between copies and read-only proxies. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Encapsulate Collection", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/encapsulateCollection.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry, with Java examples.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 50, "Make defensive copies when needed".
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Aggregates, whose roots control all changes to the objects inside them.
- TypeScript Handbook, "Object Types", including `ReadonlyArray` and readonly properties. <https://www.typescriptlang.org/docs/handbook/2/objects.html>
- MDN Web Docs, "Object.freeze()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- MDN Web Docs, "Array.prototype.toSorted()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted>
