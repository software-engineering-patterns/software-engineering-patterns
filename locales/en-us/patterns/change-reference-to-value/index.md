---
title: Change Reference to Value
slug: change-reference-to-value
category: refactorings
kind: refactoring
summary: Turn a small, mutable object that is shared by reference into an immutable value that is compared by its contents and replaced, never updated in place.
aliases: []
tags:
  - refactoring
  - value-object
  - immutability
  - data
related:
  - change-value-to-reference
  - value-object
  - immutable-object
  - remove-setting-method
  - replace-primitive-with-object
  - mutable-data
  - shared-mutable-state
  - entity
---

# Change Reference to Value

## Summary

Change Reference to Value takes an object that is nested inside another object and updated in place, and turns it into a [value object](https://en.wikipedia.org/wiki/Value_object): immutable, compared by its contents, and replaced as a whole whenever it needs to change. Instead of calling `order.address.setStreet(...)`, you give the order a new address. Aliasing bugs, where changing the object through one reference silently changes it for every other holder, become impossible. It appears in Martin Fowler's *Refactoring* in the chapter on organizing data, and its inverse is [Change Value to Reference](../change-value-to-reference/).

## Motivation

When one object holds another, the inner object can be treated in one of two ways. It can be a reference: a thing with its own identity that you update, and whose updates everybody holding it sees. Or it can be a value: a piece of data, like a number or a date, which you never update but replace. Both are legitimate, and the choice is about meaning. The question this refactoring answers is: when the inner object is really data, why is it behaving like a shared, mutable thing?

The trouble with mutable inner objects is [aliasing](https://en.wikipedia.org/wiki/Aliasing_(computing)). Two variables point at the same object, one of them changes it, and the other is surprised. Fowler calls this the aliasing bug. The classic shape in business code: an order copies the customer's shipping address when it is placed, but "copies" really means "stores a reference to". Months later the customer moves and updates their address, and every historical order, invoice, and packing slip now claims it was shipped to the new place. Nothing crashed. The records are just wrong.

Values solve this by making change explicit. If an address cannot be modified, then whoever holds one knows it will stay as it is, and the only way to "change" the customer's address is to give the customer a different address object. The order keeps the old one. You can also pass values around freely, put them in sets, use them as cache keys, and share them across threads or workers without locks, because nothing can mutate them.

Typical signals:

- A small object with setters (an address, a money amount, a date range, a phone number, a coordinate) that is held by several other objects.
- Defensive copying scattered around: `{ ...address }` or `structuredClone(range)` before storing or returning it, because someone got burned once.
- Equality checks written field by field at call sites, because `===` compares identity and that is not what anybody meant.
- Bugs where changing data in one place unexpectedly changes it in another.
- [Primitive Obsession](../primitive-obsession/) that has just been fixed with [Replace Primitive with Object](../replace-primitive-with-object/), where the new class came out mutable by default.

## Mechanics

1. **Check that the candidate class is immutable or can become immutable.** It must not have identity that matters to the domain. If two instances with the same fields should be treated as different things (two customers both named Ana Silva), it is an [Entity](../entity/), not a value, and this refactoring is wrong for it.
2. **For each setter, apply [Remove Setting Method](../remove-setting-method/).** Callers that used the setter now construct a new instance with the changed field and assign it to the holder. A convenience method such as `withStreet(street)` that returns a modified copy keeps those call sites short.
3. **Make the fields `readonly`.** In TypeScript, the compiler then refuses any remaining assignment. For extra safety, `Object.freeze` the instance in the constructor so JavaScript callers cannot mutate it either.
4. **Provide value-based equality.** TypeScript and JavaScript have no operator overloading, so `===` will still compare references. Add an `equals(other)` method that compares fields, and a stable `key` or `toString` if instances need to be used as `Map` keys or set members.
5. **Run the tests.** Search for places that relied on shared mutation: code that changed the inner object and expected the outer object to see the change without reassignment. Those places now need to assign the new value to the holder.
6. **Remove defensive copies** that are no longer needed, and commit.

Validation belongs in the constructor. A value that can only be created valid, and can never change afterward, stays valid for its whole life, which is a strong [class invariant](https://en.wikipedia.org/wiki/Class_invariant) for very little code.

## Example

An online store keeps a customer's default shipping address, and each order records where it was shipped. The address class has public setters.

```typescript
export class Address {
  constructor(
    public street: string,
    public city: string,
    public postalCode: string,
    public country: string,
  ) {}

  setStreet(street: string): void {
    this.street = street;
  }

  setPostalCode(postalCode: string): void {
    this.postalCode = postalCode;
  }
}

export class Customer {
  constructor(readonly id: string, public defaultAddress: Address) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly shipTo: Address,
  ) {}
}

export function placeOrder(customer: Customer, orderId: string): Order {
  return new Order(orderId, customer.id, customer.defaultAddress);
}

// Usage
const customer = new Customer("C-17", new Address("12 Elm St", "Springfield", "62701", "US"));
const firstOrder = placeOrder(customer, "ORD-1001");

// The customer moves.
customer.defaultAddress.setStreet("400 Oak Ave");
customer.defaultAddress.setPostalCode("62704");

console.log(firstOrder.shipTo.street); // "400 Oak Ave": the past order changed
```

The `readonly` on `Order.shipTo` is misleading. It stops anyone from pointing the order at a different address, but it does nothing to stop the address itself from changing. The order and the customer share one mutable object.

**Steps 1 to 3: remove the setters and freeze the fields.** An address has no identity of its own in this domain: two addresses with the same street, city, postal code, and country are the same address. So it can be a value. Replace the setters with "wither" methods that return a new instance.

```typescript
export class Address {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly postalCode: string,
    readonly country: string,
  ) {
    if (!/^[A-Z]{2}$/.test(country)) {
      throw new RangeError(`Country must be an ISO 3166 alpha-2 code, got "${country}"`);
    }
    Object.freeze(this);
  }

  withStreet(street: string): Address {
    return new Address(street, this.city, this.postalCode, this.country);
  }

  withPostalCode(postalCode: string): Address {
    return new Address(this.street, this.city, postalCode, this.country);
  }

  // Step 4: equality by content.
  equals(other: Address): boolean {
    return (
      this.street === other.street &&
      this.city === other.city &&
      this.postalCode === other.postalCode &&
      this.country === other.country
    );
  }

  get key(): string {
    return [this.country, this.postalCode, this.city, this.street].join("|");
  }
}
```

**Step 5: fix the callers that relied on mutation.** The compiler now rejects `customer.defaultAddress.setStreet(...)`. The customer's address must be replaced, which is what a move really is.

```typescript
export class Customer {
  constructor(readonly id: string, private address: Address) {}

  get defaultAddress(): Address {
    return this.address;
  }

  moveTo(newAddress: Address): void {
    this.address = newAddress;
  }
}

// Usage
const customer = new Customer("C-17", new Address("12 Elm St", "Springfield", "62701", "US"));
const firstOrder = placeOrder(customer, "ORD-1001");

customer.moveTo(customer.defaultAddress.withStreet("400 Oak Ave").withPostalCode("62704"));

console.log(firstOrder.shipTo.street); // "12 Elm St": history is preserved
console.log(customer.defaultAddress.street); // "400 Oak Ave"

// Equality by content, usable for deduplication.
const sameAsBefore = new Address("12 Elm St", "Springfield", "62701", "US");
console.log(sameAsBefore.equals(firstOrder.shipTo)); // true
console.log(sameAsBefore === firstOrder.shipTo); // false: different instances

const uniqueDestinations = new Map<string, Address>();
for (const address of [firstOrder.shipTo, sameAsBefore, customer.defaultAddress]) {
  uniqueDestinations.set(address.key, address);
}
console.log(uniqueDestinations.size); // 2
```

Notice that `Customer` is still mutable, and should be. A customer is an entity: it has an identity (`C-17`) that persists while its attributes change. The refactoring applied to the address, not to everything. That is the usual outcome in [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design): entities with identity and lifecycle, holding values that are swapped out as a whole.

Notice also what you did not have to write: a defensive copy in `placeOrder`. Because an `Address` cannot change, sharing it between the customer and the order is completely safe. Immutability makes sharing cheap rather than dangerous.

## When to use

- **When a small object is shared and changes to it are surprising.** If anyone has ever had to ask "who changed this address?", make it a value.
- **When the object represents a measurement, quantity, or description** rather than a thing: money, dates and date ranges, addresses, coordinates, units, colors, version numbers.
- **When you compare instances by content.** Field-by-field comparisons at call sites are a sign the class wants an `equals` method and value semantics.
- **When you need to use instances as keys or set members,** or cache results by them. Mutable keys corrupt maps when they change.
- **When the object is passed between asynchronous tasks, workers, or modules** and you want to rule out concurrent modification without locks. See [Shared Mutable State](../shared-mutable-state/).
- **When you want to record history.** Orders, invoices, and audit records should capture values as they were, not live links to data that keeps changing.

## When to not use

- **When the object has identity that matters.** If an update should be seen by everybody who holds the object, because it is the same real-world thing, keep it a reference. A customer, an account, or a product in a catalog is an entity. Use [Change Value to Reference](../change-value-to-reference/) to move in that direction.
- **When the object is large and changes often in small ways.** Replacing a big object for every tiny edit creates allocation churn and can be slow. Persistent data structures with structural sharing help, but sometimes a carefully encapsulated mutable object is simpler.
- **When an object-relational mapper or framework requires mutable, identity-tracked objects.** Some persistence libraries map every class as an entity with setters. Check whether yours supports embedded or value types (see [Embedded Value](../embedded-value/)) before fighting it.
- **When performance-critical code reuses a buffer on purpose,** such as a game loop updating a vector in place to avoid garbage collection pauses. That is a deliberate trade-off. Keep it local and documented.

## Inverse refactoring

[Change Value to Reference](../change-value-to-reference/) is the inverse. Use it when you discover that copies of what you treated as a value really represent one shared thing, and updating one copy should update them all.

## Related patterns

- [Change Value to Reference](../change-value-to-reference/): the inverse, for when shared identity is what you need.
- [Value Object](../value-object/): the design pattern this refactoring produces.
- [Immutable Object](../immutable-object/): the broader technique of objects whose state cannot change after construction.
- [Remove Setting Method](../remove-setting-method/): the main mechanical step, applied to each setter.
- [Replace Primitive with Object](../replace-primitive-with-object/): often creates the class that you then turn into a value.
- [Mutable Data](../mutable-data/): the code smell that value semantics reduce.
- [Shared Mutable State](../shared-mutable-state/): the anti-pattern behind aliasing bugs at system scale.
- [Entity](../entity/): the counterpart concept; objects defined by identity rather than by attributes.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 9, "Organizing Data", covers Change Reference to Value and its inverse. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Change Reference to Value", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/changeReferenceToValue.html>
- Martin Fowler, "ValueObject", martinfowler.com bliki. <https://martinfowler.com/bliki/ValueObject.html>
- Martin Fowler, "AliasingBug", martinfowler.com bliki. <https://martinfowler.com/bliki/AliasingBug.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The Value Object pattern. <https://martinfowler.com/eaaCatalog/valueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Chapter 5 distinguishes Entities from Value Objects. <https://www.domainlanguage.com/ddd/>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 17, "Minimize mutability".
- Wikipedia, "Value object". <https://en.wikipedia.org/wiki/Value_object>
- Wikipedia, "Immutable object". <https://en.wikipedia.org/wiki/Immutable_object>
