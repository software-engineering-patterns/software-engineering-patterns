---
title: Encapsulate Record
slug: encapsulate-record
category: refactorings
kind: refactoring
summary: Replace a plain mutable record that many parts of the code read and write directly with a class that controls access to its data.
aliases:
  - Replace Record with Data Class
tags:
  - refactoring
  - encapsulation
  - mutable-data
  - classes
related:
  - encapsulate-variable
  - encapsulate-collection
  - mutable-data
  - global-data
  - data-class
  - remove-setting-method
  - information-hiding
  - data-transfer-object
---

# Encapsulate Record

## Summary

Encapsulate Record replaces a plain record, an object literal or a hash map with named fields, with a class that owns the data and exposes it through accessors and intention-revealing methods. Code that used to write `account.seats = 12` now calls `account.addSeats(2)`, and the class decides what is allowed. The refactoring turns a shapeless bag of data into a place where rules can live and changes can be watched. In the first edition of Martin Fowler's *Refactoring* it was called Replace Record with Data Class; the second edition moved it into the chapter on [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).

## Motivation

[Records](https://en.wikipedia.org/wiki/Record_(computer_science)) are the most natural way to hold related data in almost every language. In TypeScript they are everywhere: parsed JSON, database rows, configuration objects, Redux-style state. For data that is created once and read, plain records are fine. The trouble starts when a record is mutable and widely shared.

A plain record forces two things on its users that an object does not:

- **It exposes how data is stored.** If a subscription record holds `plan` and `seats`, every client knows that, and every client that needs the monthly price computes it from those fields. Change the storage (say, keep per-seat price instead of a plan name) and every client breaks. An object can offer `monthlyPriceCents` without saying whether it is stored or calculated. Bertrand Meyer called this the [Uniform Access Principle](https://martinfowler.com/bliki/UniformAccessPrinciple.html).
- **It allows any change from anywhere.** When ten modules can each write `seats` directly, nobody can enforce "seats may not drop below the number of active users", and when the value is wrong, nobody can tell which module wrote it. That is the [Mutable Data](../mutable-data/) smell, and when the record lives in a module-level variable, the [Global Data](../global-data/) smell too.

Fowler's preference, in the second edition, is objects for mutable data and records only for data that is immutable or local. An object can hide what is stored, can validate updates, and gives you a single place to set a breakpoint or add logging when you need to find out who changed a value.

Encapsulate Record is closely related to [Encapsulate Variable](../encapsulate-variable/), which only wraps access to a variable behind functions. Encapsulate Record goes further and puts the data itself inside an object. It also differs from [Encapsulate Collection](../encapsulate-collection/), which handles the special problem of collection fields, where returning the collection lets callers change it behind the owner's back. You often apply all three together: encapsulate the variable, then the record it holds, then any collections inside it.

Encapsulating a record does not mean every record in your system should be a class. Data that crosses a boundary, such as a [Data Transfer Object](../data-transfer-object/), an API response, or a message on a queue, is better as a plain, serializable shape. The refactoring is for records that the application keeps around and changes.

## Mechanics

1. **Apply [Encapsulate Variable](../encapsulate-variable/) to the variable that holds the record.** Give the functions that read and update it names that are easy to search for (`getRawSubscription`), because you will remove them at the end.
2. **Replace the content of the variable with a simple class that wraps the record.** Give the class a temporary accessor that returns the raw data, and have the encapsulating functions use it, so every existing client still works.
3. **Run the tests.**
4. **Provide new functions that return the object rather than the raw record.**
5. **Move each client from the raw record to the object**, one at a time. Where a client reads or writes a field, add an accessor or an intention-revealing method to the class. Run the tests after each client.
6. **Remove the raw-data accessor and the searchable raw functions** once no client uses them.
7. **Run the tests.**
8. **Recurse if the fields are themselves structures.** Apply Encapsulate Record to nested records and [Encapsulate Collection](../encapsulate-collection/) to arrays and maps.

For a large nested structure, such as a deeply nested JSON document used all over the codebase, Fowler suggests focusing on updates first. Wrap the whole document in a class, give it methods for each kind of update, and route every write through them. For reads, you can return a deep copy or a read-only view until clients have been moved to proper accessors. Updates are where the risk is.

## Example

A software-as-a-service (SaaS) billing service keeps the current customer's subscription in a module-level variable loaded from the database. Several modules read and change it directly.

```typescript
export interface SubscriptionData {
  customerId: string;
  plan: "starter" | "team" | "enterprise";
  seats: number;
  billingEmail: string;
}

declare function loadSubscription(): Promise<SubscriptionData>;

export let subscription: SubscriptionData = await loadSubscription();

// seats-controller.ts
subscription.seats += requestedSeats;

// downgrade-job.ts
if (activeUsers < subscription.seats) subscription.seats = activeUsers;

// invoice.ts
const PRICE_PER_SEAT = { starter: 800, team: 1_500, enterprise: 4_000 } as const;
const monthlyCents = subscription.seats * PRICE_PER_SEAT[subscription.plan];

// settings-form.ts
subscription.billingEmail = form.email; // no validation
```

Anybody can set `seats` to zero or a negative number, the price calculation exists only in `invoice.ts`, and the downgrade job's rule about active users is not enforced anywhere else.

**Step 1: encapsulate the variable.** Searchable names mark the code you will remove later.

```typescript
let subscription: SubscriptionData = await loadSubscription();

export function getRawSubscription(): SubscriptionData {
  return subscription;
}
```

**Step 2: wrap the record in a class**, with a temporary raw accessor so every client still works.

```typescript
export class Subscription {
  #data: SubscriptionData;

  constructor(data: SubscriptionData) {
    this.#data = { ...data };
  }

  get rawData(): SubscriptionData {
    return this.#data; // temporary: removed in step 6
  }
}

let subscription = new Subscription(await loadSubscription());

export function getRawSubscription(): SubscriptionData {
  return subscription.rawData;
}

export function getSubscription(): Subscription {
  return subscription;
}
```

**Steps 4 to 7: move clients to the object, then remove the raw access.** Each client gets an accessor or method that says what it wants. The class collects the rules that were scattered among the clients.

```typescript
const PRICE_PER_SEAT_CENTS = { starter: 800, team: 1_500, enterprise: 4_000 } as const;
type Plan = keyof typeof PRICE_PER_SEAT_CENTS;

export class Subscription {
  #data: SubscriptionData;

  constructor(data: SubscriptionData) {
    if (!Number.isInteger(data.seats) || data.seats < 1) throw new RangeError("A subscription needs at least one seat");
    this.#data = { ...data };
  }

  get customerId(): string {
    return this.#data.customerId;
  }
  get plan(): Plan {
    return this.#data.plan;
  }
  get seats(): number {
    return this.#data.seats;
  }
  get billingEmail(): string {
    return this.#data.billingEmail;
  }
  set billingEmail(email: string) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error(`Invalid billing email: ${email}`);
    this.#data.billingEmail = email;
  }

  get monthlyPriceCents(): number {
    return this.#data.seats * PRICE_PER_SEAT_CENTS[this.#data.plan];
  }

  addSeats(count: number): void {
    if (!Number.isInteger(count) || count < 1) throw new RangeError(`Cannot add ${count} seats`);
    this.#data.seats += count;
  }

  shrinkToActiveUsers(activeUsers: number): void {
    this.#data.seats = Math.max(activeUsers, 1);
  }

  changePlan(plan: Plan): void {
    this.#data.plan = plan;
  }

  toJSON(): SubscriptionData {
    return { ...this.#data };
  }
}
```

The clients now say what they mean:

```typescript
const sub = getSubscription();

sub.addSeats(requestedSeats); // seats-controller.ts
if (activeUsers < sub.seats) sub.shrinkToActiveUsers(activeUsers); // downgrade-job.ts
const monthlyCents = sub.monthlyPriceCents; // invoice.ts
sub.billingEmail = form.email; // settings-form.ts, now validated

await saveSubscription(sub.toJSON());
```

A few choices in this example are worth pointing out. The constructor copies the incoming record, so the loader cannot keep a reference and mutate it behind the class's back. `monthlyPriceCents` is a computed getter: clients cannot tell whether it is stored, so you could later cache it or store a negotiated price without touching them. `billingEmail` keeps a setter because a plain assignment with validation is all that field needs; `seats` does not, because every change to seats has a business meaning and deserves a named method. And `toJSON` returns a copy, so persistence code gets plain data without gaining write access to the object's internals.

## When to use

- **When a mutable record is shared across several modules.** The more places can write it, the more you gain from a single owner.
- **When you need to enforce rules on updates.** Minimum values, valid formats, or "this field can only change together with that one" need a gatekeeper.
- **When clients compute derived values from the raw fields.** Moving the derivation onto the object hides whether it is stored or calculated.
- **When you are hunting a bug about who changed a value.** Routing writes through methods gives you one place to log, assert, or set a breakpoint.
- **Before changing how the data is stored.** Encapsulate first, and the storage change touches only the class.

## When to not use

- **When the record is immutable.** A frozen or readonly record that nobody updates has nothing to protect. Readonly types and a few functions are enough.
- **When the record is a boundary shape.** API request and response bodies, database rows on their way into a mapper, and messages on a queue should stay plain and serializable. Encapsulate the domain object they map to, not the wire format.
- **When the record is local to one function or module.** If one small module creates, changes, and discards it, a class adds ceremony without adding control.
- **When you would only add a getter and a setter for every field.** That changes the syntax without changing who can do what. You have created a [Data Class](../data-class/). Either go on to add meaningful methods and remove setters with [Remove Setting Method](../remove-setting-method/), or reconsider.
- **When the framework owns the data.** State managed by a reactive store or an object-relational mapper often has its own rules for updates. Wrapping it in a class can fight the framework's change tracking.

## Related patterns

- [Encapsulate Variable](../encapsulate-variable/): the first step; it controls access to the variable before the record itself is wrapped.
- [Encapsulate Collection](../encapsulate-collection/): the follow-up for collection fields inside the record, which need their own protection.
- [Mutable Data](../mutable-data/): the smell this refactoring addresses most directly.
- [Global Data](../global-data/): a widely shared record in a module-level variable is global data; encapsulating it is the first step to taming it.
- [Data Class](../data-class/): the smell you get if you stop after adding accessors; move behavior in to finish the job.
- [Remove Setting Method](../remove-setting-method/): removes setters that the new class does not need to expose.
- [Information Hiding](../information-hiding/): the principle behind hiding whether a value is stored or computed.
- [Data Transfer Object](../data-transfer-object/): the case where a plain record is the right design, at system boundaries.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 7, "Encapsulation", opens with Encapsulate Record, including the treatment of nested records. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Encapsulate Record", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/encapsulateRecord.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Replace Record with Data Class entry.
- Martin Fowler, "UniformAccessPrinciple", martinfowler.com. Why clients should not need to know whether a value is stored or computed. <https://martinfowler.com/bliki/UniformAccessPrinciple.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. The source of the Uniform Access Principle.
- David L. Parnas, "On the Criteria to Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 15(12), 1972. The foundational paper on information hiding. <https://doi.org/10.1145/361598.361623>
- TypeScript Handbook, "Classes", covering accessors and ECMAScript private fields. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs, "Private elements". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
