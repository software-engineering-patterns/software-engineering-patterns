---
title: Mutable Data
slug: mutable-data
category: code-smells
kind: code-smell
summary: Data that is changed in place after creation, by code far from where it is read, so that one part of a program silently breaks another.
aliases:
  - Shared Mutable State
tags:
  - state
  - immutability
  - refactoring
  - side-effects
related:
  - global-data
  - immutable-object
  - value-object
  - pure-function
  - encapsulate-variable
  - separate-query-from-modifier
  - replace-derived-variable-with-query
  - copy-on-write
---

# Mutable Data

## Summary

Mutable Data is state that gets updated in place: an object whose fields are reassigned, an array that is pushed to or sorted, a variable that is reassigned many times with different meanings. Mutation is not wrong in itself, but every in-place change is a [side effect](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) that other code might not expect. Fowler and Beck added this smell in the second edition of *Refactoring*, influenced by the functional programming view that data should not change at all, and their advice is to restrict the scope of any mutation as tightly as you can.

## Symptoms

- Functions that take an object and modify it, then also return it, so callers cannot tell whether they got a copy.
- Calls to in-place methods (`sort`, `reverse`, `splice`, `push`) on arrays that came from somewhere else.
- Stored values that could be computed from other values (a `total` field next to the lines it sums), kept up to date by hand.
- One variable reassigned for several purposes over the course of a function.
- Setters on objects that should not change after creation, such as an order's ID or a payment's amount.
- Bugs that disappear when you add a defensive copy, or that appear only when the same object is used by two features.
- "Spooky action at a distance": a value changes and the debugger shows the write happening in a module you did not suspect.

## Why it hurts

When two parts of a program hold references to the same object, a change made through one reference is visible through the other. This is [aliasing](https://en.wikipedia.org/wiki/Aliasing_(computing)), and Fowler's "AliasingBug" article describes how surprising it is when one piece of code updates a value that another piece considered its own.

- **Local reasoning fails.** To know what a value is at line 40, you need to know every piece of code that could have changed it since it was created, including code in other modules that holds a reference.
- **Bugs depend on order.** Calling two functions in a different order, or calling one twice, produces different results. Idempotent operations quietly stop being idempotent.
- **Derived data goes stale.** If `totalCents` is stored and updated by hand, one forgotten update makes it wrong. Every new code path that changes the lines must remember the total.
- **Concurrency gets hard.** Shared mutable state needs locks or other coordination between threads. Immutable data can be shared freely.
- **Caching and change detection break.** Memoization and user interface frameworks such as React compare references to detect change. Mutating an object in place keeps the reference the same, so the change goes unnoticed.

Mutation becomes worse as its scope grows. A local counter in a ten-line loop is harmless. A field on a widely shared object, mutated by several features, is a minefield. The worst case is [Global Data](../global-data/) that is also mutable.

## Causes

- **Imperative habits and defaults.** In JavaScript, TypeScript, Java, and many other languages, objects and arrays are mutable by default, and the shortest code often mutates.
- **Performance assumptions.** Copying feels wasteful. For most business data the cost is small, and structural sharing makes it smaller.
- **Stored derived values.** Storing a computed value is a simple way to avoid recomputing it, until the inputs change and the stored value does not.
- **Objects passed by reference without contracts.** Nothing in a plain TypeScript signature says whether a function will modify its argument.
- **Builder-style evolution.** An object starts life being configured step by step and keeps its setters long after creation.

## Example

An online store keeps the shopping cart in a session. One function applies a promotion code. Another, added later for the product page, shows how much a promotion would save.

```typescript
interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
}

interface Cart {
  id: string;
  lines: CartLine[];
  appliedPromoCodes: string[];
  totalCents: number;
}

export function applyPromotion(cart: Cart, promo: Promotion): Cart {
  for (const line of cart.lines) {
    if (promo.skus.includes(line.sku)) {
      line.discountCents += Math.round(line.unitPriceCents * line.quantity * promo.rate);
    }
  }
  cart.appliedPromoCodes.push(promo.code);
  cart.totalCents = cart.lines.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity - line.discountCents,
    0,
  );
  return cart;
}

// Added later, for the "you could save" banner.
export function previewSavingsCents(cart: Cart, promo: Promotion): number {
  const before = cart.totalCents;
  const after = applyPromotion(cart, promo).totalCents;
  return before - after;
}

// Added later still, for the "cheapest items" sidebar.
const cheapestFirst = sessionCart.lines.sort((a, b) => a.unitPriceCents - b.unitPriceCents);
```

The preview looks correct and returns the right number. It also applies the promotion to the customer's real cart, which is in the session. Every page view adds another discount, because `applyPromotion` does not check for repeats, and `appliedPromoCodes` grows with duplicates. Meanwhile the sidebar's `sort` reorders the lines of the real cart, so the checkout page shows items in a different order than the customer added them. None of these functions is long or obviously wrong. The problem is that each one changes data it does not own.

Here is the refactored version. Types are `readonly`, functions return new values instead of changing their inputs, and the total is computed on demand instead of stored.

```typescript
interface CartLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
  readonly discountCents: number;
}

interface Cart {
  readonly id: string;
  readonly lines: readonly CartLine[];
  readonly appliedPromoCodes: readonly string[];
}

export function cartTotalCents(cart: Cart): number {
  return cart.lines.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity - line.discountCents,
    0,
  );
}

export function withPromotion(cart: Cart, promo: Promotion): Cart {
  if (cart.appliedPromoCodes.includes(promo.code)) return cart;

  const lines = cart.lines.map((line) =>
    promo.skus.includes(line.sku)
      ? { ...line, discountCents: line.discountCents + Math.round(line.unitPriceCents * line.quantity * promo.rate) }
      : line,
  );
  return { ...cart, lines, appliedPromoCodes: [...cart.appliedPromoCodes, promo.code] };
}

export function previewSavingsCents(cart: Cart, promo: Promotion): number {
  return cartTotalCents(cart) - cartTotalCents(withPromotion(cart, promo));
}

// Applying a promotion is now an explicit, visible update of the session.
session.cart = withPromotion(session.cart, promo);

// toSorted (ES2023) returns a new array and leaves the cart alone.
const cheapestFirst = session.cart.lines.toSorted((a, b) => a.unitPriceCents - b.unitPriceCents);
```

Several refactorings went into this. [Replace Derived Variable with Query](../replace-derived-variable-with-query/) removed the stored total, so it cannot go stale. The preview no longer has side effects, which is the goal of [Separate Query from Modifier](../separate-query-from-modifier/). The cart and its lines now behave like [Value Objects](../value-object/): to "change" one, you build a new one. Unchanged lines are reused rather than copied, so the cost of an update is proportional to what changed. The one remaining mutation, assigning the new cart to the session, happens in one obvious place.

Note what `readonly` does and does not give you. It is a compile-time check: it stops your own TypeScript code from writing to the fields, and `readonly CartLine[]` removes `push` and `sort` from the type. It does not freeze the object at runtime, and JavaScript callers or `as` casts can still mutate it. If you need a runtime guarantee, use `Object.freeze` (which is shallow) in development builds, or a library such as Immer that produces frozen results.

## Refactorings that help

Fowler lists a toolbox of refactorings for this smell, each limiting where and how data can change:

- [Encapsulate Variable](../encapsulate-variable/): route all updates through a few functions, so you can see and control them.
- [Split Variable](../split-variable/): when one variable is reassigned for different purposes, give each purpose its own variable, ideally a `const`.
- [Slide Statements](../slide-statements/) and [Extract Function](../extract-function/): pull code that does not update data away from code that does, so the pure parts can be reasoned about on their own.
- [Separate Query from Modifier](../separate-query-from-modifier/): make sure callers do not need to trigger a side effect just to get a value.
- [Remove Setting Method](../remove-setting-method/): remove setters for fields that should not change after construction.
- [Replace Derived Variable with Query](../replace-derived-variable-with-query/): compute derived values instead of storing and updating them.
- [Combine Functions into Class](../combine-functions-into-class/) and [Combine Functions into Transform](../combine-functions-into-transform/): limit the code that can update a piece of data to one class or one transformation.
- [Change Reference to Value](../change-reference-to-value/): replace a shared, updatable object with an immutable value that is replaced as a whole.

## When to use

Mutation is a reasonable choice when:

- Its scope is tiny: a local accumulator or counter inside one function, invisible to anyone else.
- The object is owned by exactly one component and never escapes, for example a builder used during construction or the internal buffer of a parser.
- Profiling shows that copying is a real cost, as in large numeric arrays, game loops, or streaming parsers. Keep the mutation encapsulated behind an interface that looks immutable from outside.
- The data is an entity with identity and a lifecycle, such as an [Entity](../entity/) in a domain model, whose state changes are the point. Even then, change it only through methods that protect its invariants.
- The framework or API you use is built on mutation, such as the DOM, and fighting it would add more risk than it removes.

## When to not use

Remove or contain the mutation when:

- The data is shared between features, components, threads, or requests.
- A function modifies an argument that the caller did not expect to change.
- The data is global, cached, or held in a session (see [Global Data](../global-data/)).
- You store a value that could be derived from other fields.
- Change detection depends on references, as in React state, memoized selectors, or caches keyed by object identity.
- Bugs have already appeared that depend on call order or on calling something twice.

## Related patterns

- [Global Data](../global-data/): the scope problem. Global and mutable together is the riskiest combination.
- [Immutable Object](../immutable-object/): the design pattern for objects that cannot change after construction.
- [Value Object](../value-object/): small domain values compared by content and replaced rather than modified.
- [Pure Function](../pure-function/): functions that do not mutate anything are the natural partner of immutable data.
- [Copy-on-Write](../copy-on-write/): an implementation technique that shares data until someone changes it, making immutability cheap.
- [Functional Core, Imperative Shell](../functional-core-imperative-shell/): keeps mutation and other effects at the edges of a system.
- [Command-Query Separation](../command-query-separation/): the principle behind Separate Query from Modifier.
- [Lens](../lens/): a functional tool for updating nested immutable structures without hand-written spreads.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (written with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "AliasingBug", martinfowler.com. <https://martinfowler.com/bliki/AliasingBug.html>
- Martin Fowler, "ValueObject", martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Includes the item "Minimize mutability".
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998.
- TypeScript Handbook, "Object Types" (readonly properties). <https://www.typescriptlang.org/docs/handbook/2/objects.html>
- MDN Web Docs, "Object.freeze()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- MDN Web Docs, "Array.prototype.toSorted()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted>
- Immer documentation. <https://immerjs.github.io/immer/>
- Wikipedia, "Immutable object". <https://en.wikipedia.org/wiki/Immutable_object>
