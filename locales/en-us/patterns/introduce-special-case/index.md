---
title: Introduce Special Case
slug: introduce-special-case
category: refactorings
kind: refactoring
summary: Replace repeated checks for a particular value, such as a missing or unknown customer, with a special-case object that answers the same questions with the agreed default behavior.
aliases:
  - Introduce Null Object
tags:
  - refactoring
  - conditionals
  - null-handling
  - polymorphism
related:
  - special-case
  - null-object
  - introduce-null-object
  - replace-conditional-with-polymorphism
  - duplicated-code
  - combine-functions-into-class
  - repeated-switches
  - liskov-substitution-principle
---

# Introduce Special Case

## Summary

Introduce Special Case finds code that checks again and again for one particular value (usually `null`, `undefined`, or a sentinel such as `"unknown"`) and then does the same fallback thing each time. It replaces that value with a special-case object that has the same interface as the real thing and returns the fallback behavior itself. Callers stop checking and just call methods. Martin Fowler gives it this name in the second edition of *Refactoring*; in the first edition it was the narrower Introduce Null Object.

## Motivation

Picture a store that lets people check out as guests. Orders from guests have no customer record, so `order.customer` is `null`. Every piece of code that touches a customer now starts the same way: the receipt prints "Guest" if there is no customer, the loyalty module returns zero points, the discount module skips the member discount, the email module skips marketing. Each of those checks is small and obvious. Together they are [Duplicated Code](../duplicated-code/) with a policy hidden inside it. If the business decides guests should get a welcome discount, you have to find every `if (customer === null)` and decide which ones care.

Worse, every new caller has to remember the check. Forget it once and you get `TypeError: Cannot read properties of null`, the error that Tony Hoare called his "billion-dollar mistake" when he looked back on inventing the [null reference](https://en.wikipedia.org/wiki/Null_pointer).

A special-case object turns the repeated policy into data. You create a `GuestCustomer` that answers `displayName` with "Guest", `loyaltyPoints` with 0, and `acceptsMarketing` with `false`. The order always has a customer; sometimes that customer is the guest. Code that does not care about the difference stops checking. Code that does care asks `customer.isGuest` explicitly, which reads as a domain question instead of a null check.

Fowler describes the result as the [Special Case](../special-case/) pattern from *Patterns of Enterprise Application Architecture*, and the [Null Object](../null-object/) pattern (written up by Bobby Woolf) is the best-known example: a special case for "nothing" whose methods do nothing. Introduce Special Case is the refactoring that gets you there from existing code. The pattern pages explain the design; this page explains the steps.

## Mechanics

Fowler's mechanics work for classes, object literals, and transformed records. The subject is the type whose special value you are replacing (here, `Customer`).

1. **Add a special-case check property to the subject**, returning `false`. For example, `get isGuest() { return false; }`.
2. **Create a special-case class or object** with only that property, returning `true`.
3. **Apply [Extract Function](../extract-function/) to the comparison code.** Replace every `customer === null` (or `customer.id === "guest"`) with a call to one function, such as `isGuest(customer)`. Now the knowledge of what "special" looks like sits in one place.
4. **Introduce the special-case object into the code.** Wherever the special value is created or returned (a repository lookup, a parser, a default parameter), return the special-case object instead.
5. **Change the body of the comparison function** to use the property: `return customer.isGuest;`.
6. **Test.**
7. **Move the common fallback behavior onto the special case.** For each client whose special-case branch does the same thing as the others, give the special-case object a method or property that returns that answer, and delete the branch. [Combine Functions into Class](../combine-functions-into-class/) or [Combine Functions into Transform](../combine-functions-into-transform/) help when the fallback logic is spread out.
8. **Inline the comparison function** with [Inline Function](../inline-function/) wherever callers still need to distinguish the special case, so they read `customer.isGuest` directly.

Clients whose fallback differs from the common one keep an explicit check. That is fine: the special case covers the common answer, and the exceptions remain visible.

## Example

**Before.** An order service in a store that supports guest checkout. Four modules check for a missing customer.

```typescript
interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  loyaltyPoints: number;
  marketingOptIn: boolean;
}

interface Order {
  id: string;
  totalCents: number;
  customer: CustomerRecord | null;
}

export function receiptGreeting(order: Order): string {
  const name = order.customer === null ? "Guest" : order.customer.name;
  return `Thanks for your order, ${name}!`;
}

export function pointsEarned(order: Order): number {
  if (order.customer === null) return 0;
  return Math.floor(order.totalCents / 100);
}

export function memberDiscountCents(order: Order): number {
  if (order.customer === null) return 0;
  return order.customer.loyaltyPoints >= 1_000 ? Math.round(order.totalCents * 0.05) : 0;
}

export function marketingRecipients(orders: Order[]): string[] {
  return orders
    .filter((o) => o.customer !== null && o.customer.marketingOptIn)
    .map((o) => o.customer!.email);
}
```

The non-null assertion `o.customer!` in the last function is a hint that the null check and the use have drifted apart.

**After.** A small `Customer` class and a `GuestCustomer` special case share one interface.

```typescript
class Customer {
  constructor(private readonly record: CustomerRecord) {}

  get isGuest(): boolean {
    return false;
  }
  get name(): string {
    return this.record.name;
  }
  get email(): string | undefined {
    return this.record.email;
  }
  get loyaltyPoints(): number {
    return this.record.loyaltyPoints;
  }
  get acceptsMarketing(): boolean {
    return this.record.marketingOptIn;
  }
  pointsFor(totalCents: number): number {
    return Math.floor(totalCents / 100);
  }
}

class GuestCustomer extends Customer {
  constructor() {
    super({ id: "guest", name: "Guest", email: "", loyaltyPoints: 0, marketingOptIn: false });
  }
  override get isGuest(): boolean {
    return true;
  }
  override get email(): undefined {
    return undefined;
  }
  override pointsFor(): number {
    return 0;
  }
}

const GUEST: Customer = new GuestCustomer();
Object.freeze(GUEST);

interface Order {
  id: string;
  totalCents: number;
  customer: Customer;
}

export function toOrder(row: { id: string; totalCents: number; customer: CustomerRecord | null }): Order {
  return {
    id: row.id,
    totalCents: row.totalCents,
    customer: row.customer === null ? GUEST : new Customer(row.customer),
  };
}
```

`toOrder` is the single place that still knows guests used to be `null`. The clients lose their branches:

```typescript
export function receiptGreeting(order: Order): string {
  return `Thanks for your order, ${order.customer.name}!`;
}

export function pointsEarned(order: Order): number {
  return order.customer.pointsFor(order.totalCents);
}

export function memberDiscountCents(order: Order): number {
  return order.customer.loyaltyPoints >= 1_000 ? Math.round(order.totalCents * 0.05) : 0;
}

export function marketingRecipients(orders: Order[]): string[] {
  return orders
    .filter((o) => o.customer.acceptsMarketing)
    .flatMap((o) => (o.customer.email ? [o.customer.email] : []));
}

const order = toOrder({ id: "ORD-77", totalCents: 4_250, customer: null });
console.log(receiptGreeting(order)); // Thanks for your order, Guest!
console.log(pointsEarned(order)); // 0
```

`memberDiscountCents` needed no special handling at all: a guest has zero loyalty points, so the general rule already gives the right answer. That happens often once the special case carries sensible values, and it is the strongest sign the refactoring was worth it.

### Variations

- **Object literal.** If the special case never changes and needs no methods with logic, a frozen literal that satisfies an interface is enough: `const GUEST: CustomerView = Object.freeze({ isGuest: true, name: "Guest", ... })`. Freezing matters: a shared special case that one caller mutates corrupts every other caller.
- **Transform.** When the data is a plain record from an API or database, enrich it in a transform step at the boundary (Fowler's "Combine Functions into Transform" variant) so downstream code always sees a complete record.
- **Beyond null.** The special value can be any agreed case: an "unknown" customer, an "unassigned" warehouse, a "no-op" logger, an "unlimited" quota. The refactoring is the same.

## When to use

- **When many callers check for the same special value and then do the same thing.** That repeated fallback is a policy, and it belongs in one object.
- **When forgetting the check causes crashes.** Replacing `null` with an object makes the missing case impossible to dereference by accident.
- **When the fallback values are genuinely sensible.** A guest really has zero points and no marketing consent, so the default answers are correct, not just convenient.
- **When you load data at a clear boundary.** A repository, parser, or mapper is a natural single place to substitute the special case.
- **When the special case is a real domain concept.** "Guest", "unassigned", or "walk-in" deserve a name in the code.

## When to not use

- **When callers all react differently.** If each client does something different for a missing value, the special case has no common behavior to hold, and you only move the checks.
- **When absence must be noticed.** A missing payment method should stop checkout, not silently act like an empty one. Hiding a real error behind plausible defaults is the classic failure of Null Object. Fail loudly instead, see [Fail Fast](../fail-fast/).
- **When the type system already handles it well.** In strict TypeScript, `Customer | undefined` with optional chaining (`customer?.name ?? "Guest"`) is clear and compiler-checked. If there are two or three such checks, that is often enough.
- **When the special case would violate the subject's contract.** If `GuestCustomer.email` must return a string but a guest has none, returning `""` lies to callers. Make the type honest, as the example does with `string | undefined`, or keep the explicit check. See the [Liskov Substitution Principle](../liskov-substitution-principle/).
- **When the data is serialized.** A special-case object written back to a database or API as if it were a real customer can create phantom records. Convert back to `null` at the outgoing boundary.

## Inverse refactoring

Fowler does not name an inverse. To undo the change, inline the special-case behavior back into each client as explicit checks and return `null` from the boundary again. Do this when the special case has accumulated so many overrides that it no longer resembles the subject, or when absence needs to be visible to the type checker.

## Related patterns

- [Special Case](../special-case/): the design pattern this refactoring produces, from Fowler's *Patterns of Enterprise Application Architecture*.
- [Null Object](../null-object/): the most common special case, an object that does nothing, documented by Bobby Woolf.
- [Introduce Null Object](../introduce-null-object/): the narrower first-edition name, also used by Joshua Kerievsky in *Refactoring to Patterns*. It deals only with `null`; Introduce Special Case generalizes it to any agreed value.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the general move; Introduce Special Case applies it to one value.
- [Duplicated Code](../duplicated-code/): the repeated null checks are a form of it.
- [Combine Functions into Class](../combine-functions-into-class/): helps gather the fallback behavior onto the special case.
- [Liskov Substitution Principle](../liskov-substitution-principle/): the special case must honor the subject's contract.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 10, "Simplifying Conditional Logic", presents Introduce Special Case with class, literal, and transform variants. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Introduce Special Case", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/introduceSpecialCase.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The Special Case pattern. <https://martinfowler.com/eaaCatalog/specialCase.html>
- Bobby Woolf, "Null Object", in Robert C. Martin, Dirk Riehle, and Frank Buschmann (editors), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. The Introduce Null Object refactoring.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition, Addison-Wesley, 1999. The original Introduce Null Object entry.
- Tony Hoare, "Null References: The Billion Dollar Mistake", talk at QCon London, 2009.
- Wikipedia, "Null object pattern". <https://en.wikipedia.org/wiki/Null_object_pattern>
