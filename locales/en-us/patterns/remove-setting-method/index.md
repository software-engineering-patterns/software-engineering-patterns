---
title: Remove Setting Method
slug: remove-setting-method
category: refactorings
kind: refactoring
summary: When a field should not change after an object is created, delete its setter and set the field once, in the constructor or a factory, so the code states that it is fixed.
aliases:
  - Remove Setter
tags:
  - refactoring
  - immutability
  - encapsulation
  - objects
related:
  - immutable-object
  - mutable-data
  - encapsulate-variable
  - replace-constructor-with-factory-function
  - change-value-to-reference
  - value-object
  - entity
  - data-class
---

# Remove Setting Method

## Summary

Remove Setting Method deletes a setter (a [mutator method](https://en.wikipedia.org/wiki/Mutator_method)) for a field that should never change after the object is constructed, and moves the assignment into the constructor or a factory. The point is communication as much as safety: an object without a setter for `id` tells every reader that the ID is fixed for the object's lifetime, and the compiler enforces it. In TypeScript the result is usually a `readonly` field. It is one of the API refactorings in Martin Fowler's *Refactoring*.

## Motivation

A setter is a promise that the field may change. When the field never should, that promise is a lie told to every reader and every future maintainer. Someone will eventually call `order.setCustomerId(...)` on an order that has already been invoiced, because the method was there and it looked supported.

Fields that should be fixed after construction are common:

- **Identity.** An [Entity](../entity/)'s ID never changes; if it did, it would be a different entity.
- **Ownership and provenance.** Which customer placed an order, which account a transaction belongs to, when a record was created.
- **Values of a [Value Object](../value-object/).** A `Money` amount or a `DateRange` should not be edited in place; you make a new one.
- **Configuration captured at creation.** A rate limiter's capacity, a report's time zone, a connection's target host.

Removing the setter makes the field's lifecycle visible in the type. Readers no longer need to search the codebase to learn whether `id` can change. Bugs where two references to "the same" order disagree about its customer become impossible. And immutable fields are safe to share, cache, and use as keys in a `Map`, because nobody can change them underneath you. [Mutable Data](../mutable-data/) is one of the most persistent sources of bugs Fowler lists in his catalog of smells; this refactoring removes mutability one field at a time.

Fowler names two situations where setters linger for fields that do not need them. The first is a constructor that calls setters instead of assigning fields directly, a habit some developers adopt so that all access goes through accessors. The second is a creation script: client code calls the constructor with few or no arguments, then calls a series of setters to fill in the object. Both leave a setter public long after construction is done. The cure for both is the same: pass the values to the constructor and assign them once.

A third, newer source is tooling. Code generators, object-relational mappers (ORMs), and serialization libraries sometimes generate getters and setters for every field by default. That creates a [Data Class](../data-class/) where every field is mutable by accident rather than by design.

## Mechanics

1. **If the value is not already passed to the constructor, add a constructor parameter for it** using [Change Function Declaration](../change-function-declaration/). In the constructor body, call the setter for now, so behavior stays exactly the same. Run the tests.
2. **Remove each call of the setter outside the constructor,** replacing it with the new constructor argument. If a caller sets the field on an object that already exists (rather than one it just created), the field is not actually fixed, or the caller is really trying to create a new object. Stop and decide which; see [Change Value to Reference](../change-value-to-reference/) and [Change Reference to Value](../change-reference-to-value/). Run the tests after each caller.
3. **Use [Inline Function](../inline-function/) on the setter** inside the constructor, so the constructor assigns the field directly.
4. **Make the field `readonly`** if your language supports it (TypeScript does, as do C#, Kotlin with `val`, and Java with `final`). Delete the setter. The compiler now rejects any assignment you missed.
5. **Run the tests.**

TypeScript's `readonly` is a compile-time check. It stops your own code from reassigning the field, but it does not stop a caller using `as any` or plain JavaScript. If you need runtime guarantees, for example for objects handed to plugins, use a private field (`#id`) with only a getter, or freeze the object with `Object.freeze`.

When there are many optional fields, the constructor's parameter list can grow uncomfortably long as you remove setters. That is the moment to reach for [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/) with clearly named factories, an options object built with [Introduce Parameter Object](../introduce-parameter-object/), or a [Builder](../builder/) that collects values mutably and then produces an immutable object.

## Example

An order-management service has an `Order` class generated years ago with accessors for everything. The order is created in a checkout handler with a creation script.

```typescript
export class Order {
  private _id = "";
  private _customerId = "";
  private _currency = "USD";
  private _status: "open" | "paid" | "shipped" | "canceled" = "open";
  private _lines: { sku: string; quantity: number; unitPriceCents: number }[] = [];

  get id(): string { return this._id; }
  setId(id: string): void { this._id = id; }

  get customerId(): string { return this._customerId; }
  setCustomerId(customerId: string): void { this._customerId = customerId; }

  get currency(): string { return this._currency; }
  setCurrency(currency: string): void { this._currency = currency; }

  get status() { return this._status; }
  setStatus(status: Order["status"]): void { this._status = status; }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    this._lines.push({ sku, quantity, unitPriceCents });
  }

  get totalCents(): number {
    return this._lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}

// checkout handler
const order = new Order();
order.setId(crypto.randomUUID());
order.setCustomerId(session.customerId);
order.setCurrency(cart.currency);
for (const item of cart.items) order.addLine(item.sku, item.quantity, item.unitPriceCents);
await orders.save(order);
```

A support tool later added a "reassign order" button that calls `order.setCustomerId(newCustomerId)`. That moved paid orders between customers without touching the payment records, and the finance team spent a week reconciling. The setter made the change look supported.

Between the call to `new Order()` and the call to `setId`, the order has an empty ID. Any code that runs in that window (a logger, a validation hook) sees an invalid object.

**Steps 1 and 2: pass the fixed values to the constructor, and remove the external setter calls.** `id`, `customerId`, and `currency` are fixed for the order's lifetime. `status` legitimately changes, but through domain transitions, not arbitrary assignment, so it gets a different treatment.

**Steps 3 and 4: assign directly, mark `readonly`, delete the setters.**

```typescript
type OrderStatus = "open" | "paid" | "shipped" | "canceled";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export class Order {
  #status: OrderStatus = "open";
  readonly #lines: OrderLine[] = [];

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly currency: string,
  ) {
    if (!id) throw new Error("Order id is required");
    if (!customerId) throw new Error("Order customerId is required");
  }

  get status(): OrderStatus {
    return this.#status;
  }

  get lines(): readonly OrderLine[] {
    return this.#lines;
  }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    if (this.#status !== "open") throw new Error(`Cannot add lines to a ${this.#status} order`);
    this.#lines.push({ sku, quantity, unitPriceCents });
  }

  markPaid(): void {
    if (this.#status !== "open") throw new Error(`Cannot pay a ${this.#status} order`);
    this.#status = "paid";
  }

  cancel(): void {
    if (this.#status === "shipped") throw new Error("Cannot cancel a shipped order");
    this.#status = "canceled";
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}
```

The checkout handler now creates a valid order in one expression:

```typescript
const order = new Order(crypto.randomUUID(), session.customerId, cart.currency);
for (const item of cart.items) order.addLine(item.sku, item.quantity, item.unitPriceCents);
await orders.save(order);

order.customerId = "cust-999"; // compile error: Cannot assign to 'customerId' because it is a read-only property.
```

The support tool can no longer reassign an order. If reassigning is a real business need, it becomes an explicit operation with its own rules: cancel the order and create a new one for the other customer, with the payment refunded and recharged. That conversation is the real value of the refactoring. Removing the setter forced the team to decide what "changing the customer" should mean.

Notice that `status` kept its mutability but lost its setter. Replacing a general setter with named transitions such as `markPaid` and `cancel` is a close cousin of this refactoring: the field still changes, but only in ways the object allows. That is [Encapsulate Variable](../encapsulate-variable/) carried through to the domain, and it moves the object toward a [Finite-State Machine](../finite-state-machine/).

The repository is the last place to check. If your persistence layer rebuilds orders by calling `new Order()` and then setters, change it to call the constructor with the stored values, or give it a dedicated static method such as `Order.rehydrate(row)`.

## When to use

- **When a field represents identity or ownership.** IDs, owner IDs, creation timestamps, and tenant IDs should be fixed at construction.
- **When objects are built with a creation script.** A constructor followed by a run of setter calls means the object is invalid until the last setter runs; move those values into the constructor.
- **When an object is used as a key or shared across components.** Mutating a field used in a `Map` key, a cache, or another object's invariant breaks those structures silently.
- **When a setter has been misused.** A bug caused by an unexpected setter call is the clearest evidence the field should be fixed.
- **When you are converting a class into a [Value Object](../value-object/) or an [Immutable Object](../immutable-object/).** Removing setters is the core step.

## When to not use

- **When the field genuinely changes over the object's life.** A shopping cart's contents or an order's status change by design. Replace a raw setter with intention-revealing methods instead of removing mutability altogether.
- **When a framework requires setters and you cannot configure it otherwise.** Some ORMs, form binders, and serialization libraries populate objects through setters or a no-argument constructor. Check whether yours supports constructor or field injection first; if it does not, keep the framework-facing model separate from your domain object.
- **When the object is a short-lived data transfer object.** A [Data Transfer Object](../data-transfer-object/) built incrementally by a parser and immediately discarded gains little from immutability, though `readonly` is still cheap in TypeScript.
- **When constructors would grow unmanageably.** If removing ten setters gives you a ten-argument constructor, use named factory functions, a parameter object, or a [Builder](../builder/) rather than a long positional list.
- **When hot-path performance relies on reusing objects.** Object pools in games or high-throughput parsers reset fields deliberately. Keep that mutability local and documented.

## Inverse refactoring

There is no named inverse in Fowler's catalog. Adding a setter is easy and rarely needs a recipe, which is exactly why setters accumulate. If you need to make a field mutable again, prefer adding a method that names the business operation and enforces its rules over adding a bare setter.

## Related patterns

- [Immutable Object](../immutable-object/): the end state when every field has had its setter removed.
- [Value Object](../value-object/): values are compared by content and never edited in place, so they have no setters.
- [Entity](../entity/): entities change over time, but their identity should not; remove the setter for the ID first.
- [Mutable Data](../mutable-data/): the code smell this refactoring reduces.
- [Encapsulate Variable](../encapsulate-variable/): controls how a field is accessed; Remove Setting Method narrows that access to read-only.
- [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/): gives you named creation functions when the constructor takes many fixed values.
- [Data Class](../data-class/): classes with getters and setters for every field are the most common source of unnecessary setters.
- [Change Reference to Value](../change-reference-to-value/): treating an object as a value means replacing it rather than modifying it.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 11, "Refactoring APIs", covers Remove Setting Method, including the constructor-calls-setters and creation-script cases. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Remove Setting Method", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/removeSettingMethod.html>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 17, "Minimize mutability", gives the rules for immutable classes.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Distinguishes entities, whose identity is fixed, from value objects, which are immutable.
- Alexander Shvets, "Remove Setting Method", Refactoring.Guru. <https://refactoring.guru/remove-setting-method>
- TypeScript Handbook, "Classes", on `readonly` and private fields. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, "Immutable object". <https://en.wikipedia.org/wiki/Immutable_object>
