---
title: Immutable Object
slug: immutable-object
category: object-oriented-design
kind: pattern
summary: Build objects whose state is fixed at construction and expose operations that return new objects instead of changing the old one, so any reference can be shared safely.
aliases:
  - Immutable
  - Unchangeable object
tags:
  - immutability
  - concurrency
  - value-semantics
  - functional
related:
  - value-object
  - private-class-data
  - copy-on-write
  - builder
  - pure-function
  - mutable-data
  - shared-mutable-state
  - change-reference-to-value
---

# Immutable Object

## Summary

An [immutable object](https://en.wikipedia.org/wiki/Immutable_object) cannot change after it is constructed. Its constructor validates and sets everything, it has no setters, and every operation that looks like a modification returns a new object while the original stays as it was. Because nothing can change underneath you, an immutable object can be shared between functions, threads, caches, and asynchronous callbacks without copies, locks, or defensive code.

## Also known as

Immutable, unchangeable object. In functional programming, immutable values are the default and the idea rarely needs a name.

## Intent

Make an object's state fixed for its whole lifetime so that reasoning about it, sharing it, and caching it are all trivially safe, and so that every valid object stays valid forever.

## Problem

An online store's checkout page holds an `Order` object. When the customer clicks "Pay", the page passes the order to a payment service, which reads the total, calls the payment provider, and, after the provider replies, writes a receipt using the order's lines.

The `Order` is mutable. While the payment call is in flight, the customer, impatient, changes a quantity in another tab synced to the same page state. The page updates the same `Order` instance in place. The provider authorized $43.19, but the receipt, built from the mutated lines after the await, lists items worth $56.24. Support gets a ticket, finance gets a reconciliation mismatch, and nobody can reproduce it because it depends on timing.

The same family of bugs appears in many forms:

- A function caches a computed price keyed on an object, and someone changes the object after it is cached.
- A configuration object is passed to two services; one "adjusts" it for its own use and silently changes the other's behavior.
- A `Date` stored in an appointment is passed to a helper that calls `setHours` on it, and the appointment moves.
- A method that validates its input at entry is defeated because the caller mutates the input after validation.

Each fix, in a mutable world, is a defensive copy somewhere. Missing one copy reintroduces the bug.

## Context and forces

- **Sharing is everywhere.** References flow into caches, event payloads, logs, async callbacks, and other threads. Each holder assumes the value it holds stays put.
- **Asynchronous code interleaves.** Even single-threaded JavaScript runs other code at every `await`, so "nobody else is touching this" is rarely true for long.
- **Invariants should hold forever.** An order whose total is negative or whose currency is mixed should be impossible, not just unlikely.
- **Change still has to be expressed.** Users edit carts and prices change, so you need a cheap way to describe "this, but different".
- **Allocation is not free.** Creating a new object per change costs memory and time, which matters in hot loops and huge collections.
- **Language support varies.** TypeScript's `readonly` is compile-time only and shallow; `Object.freeze` works at run time, yet it is shallow too.

## Solution

Design the class so that its state is set once and never again:

1. Make every field read-only, and make fields that hold collections or objects hold immutable ones too.
2. Validate everything in the constructor (or a static factory), so an instance that exists is valid.
3. Provide no setters. For each change a caller might need, provide a method that returns a new instance with that change applied, often named `withX`, `plus`, or `adding`.
4. Copy mutable inputs on the way in, and never hand out references to anything mutable on the way out.
5. Optionally freeze the instance at run time and prevent subclassing that could add mutable state.

Old instances remain valid and unchanged. Code that needs the new state uses the new reference; code holding the old reference keeps a consistent snapshot. New instances can share unchanged parts with old ones (structural sharing), which keeps the cost of "copying" low.

Participants:

- **Immutable class**: holds the state and exposes queries plus derivation methods.
- **Factory or constructor**: the single gate where state is validated and set.
- **Derivation methods**: return new instances that reuse unchanged parts of the old one.
- **Clients**: hold references and replace them when they want a newer version.

An immutable object is not automatically a [Value Object](../value-object/). A value object is defined by equality on its contents and has no identity; it should be immutable. An immutable object can still carry an identity, like the order ID below, and represent one version of a changing entity.

## Structure

```mermaid
classDiagram
    class Order {
        +id: string
        +lines: readonly OrderLine[]
        +discountPercent: number
        +create(id, currency)$ Order
        +withLine(sku, quantity, unitPrice) Order
        +withoutSku(sku) Order
        +withDiscount(percent) Order
        +subtotal Money
        +total Money
    }
    class OrderLine {
        +sku: string
        +quantity: number
        +unitPrice: Money
    }
    class Money {
        +cents: number
        +currency: Currency
        +plus(other) Money
        +times(factor) Money
    }
    Order "1" o-- "*" OrderLine : shares unchanged lines
    OrderLine --> Money
    Order ..> Order : with... returns new instance
```

Every arrow points at an immutable type. Derivation methods on `Order` return a new `Order` that shares the untouched `OrderLine` objects with its predecessor. Two versions of an order can coexist, and neither can affect the other.

## Example

```typescript
type Currency = "USD" | "EUR" | "GBP";

class Money {
  private constructor(readonly cents: number, readonly currency: Currency) {
    Object.freeze(this);
  }

  static of(cents: number, currency: Currency): Money {
    if (!Number.isSafeInteger(cents)) throw new RangeError(`cents must be an integer, got ${cents}`);
    return new Money(cents, currency);
  }

  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error(`cannot add ${other.currency} to ${this.currency}`);
    return new Money(this.cents + other.cents, this.currency);
  }

  times(factor: number): Money {
    return new Money(Math.round(this.cents * factor), this.currency);
  }

  equals(other: Money): boolean {
    return this.cents === other.cents && this.currency === other.currency;
  }

  toString(): string {
    return `${(this.cents / 100).toFixed(2)} ${this.currency}`;
  }
}

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPrice: Money;
}

class Order {
  private constructor(
    readonly id: string,
    readonly currency: Currency,
    readonly lines: readonly OrderLine[],
    readonly discountPercent: number,
  ) {
    Object.freeze(this);
  }

  static create(id: string, currency: Currency): Order {
    return new Order(id, currency, Object.freeze([]), 0);
  }

  withLine(sku: string, quantity: number, unitPrice: Money): Order {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("quantity must be a positive integer");
    if (unitPrice.currency !== this.currency) throw new Error("line currency must match order currency");
    const existing = this.lines.find((l) => l.sku === sku);
    const line: OrderLine = Object.freeze({ sku, quantity: (existing?.quantity ?? 0) + quantity, unitPrice });
    const lines = existing
      ? this.lines.map((l) => (l === existing ? line : l)) // untouched lines are shared, not copied
      : [...this.lines, line];
    return new Order(this.id, this.currency, Object.freeze(lines), this.discountPercent);
  }

  withoutSku(sku: string): Order {
    const lines = Object.freeze(this.lines.filter((l) => l.sku !== sku));
    return new Order(this.id, this.currency, lines, this.discountPercent);
  }

  withDiscount(percent: number): Order {
    if (percent < 0 || percent > 100) throw new RangeError("discount must be between 0 and 100");
    return new Order(this.id, this.currency, this.lines, percent);
  }

  get subtotal(): Money {
    return this.lines.reduce(
      (sum, l) => sum.plus(l.unitPrice.times(l.quantity)),
      Money.of(0, this.currency),
    );
  }

  get total(): Money {
    return this.subtotal.times(1 - this.discountPercent / 100);
  }
}
```

The checkout flow from the problem now works no matter what the customer does while payment is pending:

```typescript
interface PaymentService {
  authorize(orderId: string, amount: Money): Promise<{ authorizationId: string }>;
}

async function checkout(order: Order, payments: PaymentService) {
  const { authorizationId } = await payments.authorize(order.id, order.total);
  // After the await, "order" is exactly what was authorized.
  return {
    authorizationId,
    receipt: order.lines.map((l) => `${l.quantity} x ${l.sku} @ ${l.unitPrice}`),
    charged: order.total.toString(),
  };
}

const usd = (cents: number) => Money.of(cents, "USD");

const submitted = Order.create("ord_5521", "USD")
  .withLine("MUG-12OZ", 2, usd(1_450))
  .withLine("BEANS-1LB", 1, usd(1_899))
  .withDiscount(10);

const fakePayments: PaymentService = {
  authorize: async () => ({ authorizationId: "auth_9f2c" }),
};

const pending = checkout(submitted, fakePayments);
const edited = submitted.withLine("MUG-12OZ", 1, usd(1_450)); // the customer keeps editing

const result = await pending;
console.log(result.charged);           // "43.19 USD"
console.log(edited.total.toString());  // "56.24 USD", a different version, untouched by checkout
console.log(submitted.lines === edited.lines); // false
console.log(submitted.lines[1] === edited.lines[1]); // true: the beans line is shared
```

The page state holds whichever `Order` is current and replaces it on every edit. Frameworks such as React and Redux rely on exactly this: a changed reference means changed data, so a cheap `===` check replaces a deep comparison.

## When to use

- Values that are shared widely: money, dates and times, identifiers, configuration, request and event payloads.
- Data that crosses asynchronous boundaries, threads, or workers, where interleaved mutation would be a race.
- Keys in maps and sets, and inputs to caches and [memoization](https://en.wikipedia.org/wiki/Memoization), which break if keys change.
- Domain types with invariants you want guaranteed for the object's whole life.
- State management where you need history, undo, snapshots, or cheap change detection by reference.
- Public API types, where you cannot trust callers not to modify what you hand them.

## When to not use

- Large, frequently updated structures in hot paths (a particle simulation, a pixel buffer, a matrix solver), where allocating per change dominates run time and the data never leaves one owner.
- Objects whose whole purpose is to change in place under one owner, such as a builder, a buffer, or an accumulator. Make them mutable and keep them private; see [Builder](../builder/).
- Resources with identity and lifecycle (connections, sockets, open files). Their state changes by nature.
- When the language or team tooling makes immutable updates so verbose that people work around them. Consider a library like Immer or persistent collections first, and do not fight the platform blindly.
- Deep object graphs with cycles, where rebuilding a path for every change becomes complex. A well-encapsulated mutable aggregate may be simpler.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Safe to share across threads, callbacks, and caches with no locking or copying | Each change allocates a new object; naive implementations copy too much |
| Invariants are checked once and hold forever | Updating deeply nested data is verbose without helpers |
| Easier reasoning: a value read once stays true | `readonly` and `Object.freeze` are shallow; deep immutability takes discipline |
| Cheap change detection by reference (`===`) | Code that holds an old reference may act on stale data |
| Enables history, undo, and snapshots for free | Some APIs and ORMs expect mutable objects with setters |

The central tension is between safety and cost of change. Immutability turns a whole class of timing and aliasing bugs into impossibilities, and in exchange every modification creates something new. With structural sharing, small objects, and modern garbage collectors, that cost is usually negligible; Bloch's advice is to make classes immutable unless there is a very good reason to make them mutable, and to limit mutability as much as possible when there is. Measure before you trade safety away for performance.

## Implementation notes

- **Shallow is the trap.** `readonly` in TypeScript and `Object.freeze` in JavaScript protect only the top level. Make nested objects immutable too, or copy them, and type arrays as `readonly T[]` so that `push` is a compile error.
- **Copy mutable inputs.** If you accept a `Date` or array, copy it before storing. Prefer immutable inputs, such as epoch milliseconds or `Temporal` values where available.
- **Use structural sharing.** Copy only the path that changes, and reuse the rest. Persistent data structures, as described by Okasaki, take this to its logical conclusion.
- **Prevent hostile subclasses.** In Java, declare the class `final`. In TypeScript, a private constructor plus a static factory has a similar effect.
- **Mutable builders pair well with immutable products.** When constructing an object needs many steps, use a [Builder](../builder/) and freeze the result.
- **Cache derived values safely.** Because state never changes, a lazily computed hash or total can be stored without invalidation logic.
- **Testing.** Assert that derivation methods leave the original unchanged. A simple `Object.isFrozen` check catches regressions where someone forgets to freeze.

## Known uses

- Strings in Java, C#, JavaScript, and Python are immutable, as are Java's boxed numeric types and `BigDecimal`.
- The `java.time` API (`LocalDate`, `Instant`, `Duration`) replaced the mutable `java.util.Date` with immutable types, and Java records (JEP 395) give shallowly immutable data carriers.
- Clojure's and Scala's standard collections are persistent and immutable by default.
- Redux requires reducers to return new state objects rather than mutate existing ones, and Immer lets you write mutating-style code that produces new immutable state.
- Git's object store is content-addressed and immutable: commits, trees, and blobs never change once written.

## Related patterns

- [Value Object](../value-object/): immutable and compared by contents; Immutable Object is the broader property that value objects rely on.
- [Private Class Data](../private-class-data/): freezes only some attributes of an otherwise mutable class.
- [Copy-on-Write](../copy-on-write/): an implementation technique that makes copying cheap until a write happens, often used behind immutable-looking APIs.
- [Builder](../builder/): a mutable helper for assembling an immutable object step by step.
- [Pure Function](../pure-function/): functions that neither mutate their inputs nor depend on mutable state pair naturally with immutable objects.
- [Mutable Data](../mutable-data/) and [Shared Mutable State](../shared-mutable-state/): the smell and the anti-pattern this pattern removes.
- [Change Reference to Value](../change-reference-to-value/): the refactoring that turns a shared mutable reference into an immutable value.

## References and further reading

- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 17, "Minimize mutability".
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. Chapter 3 covers immutability and safe publication.
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998.
- Martin Fowler, "Value Object", 2016. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. See Value Objects.
- OpenJDK, "JEP 395: Records". <https://openjdk.org/jeps/395>
- MDN Web Docs, "Object.freeze()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- Immer documentation. <https://immerjs.github.io/immer/>
- Wikipedia, "Immutable object". <https://en.wikipedia.org/wiki/Immutable_object>
