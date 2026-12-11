---
title: Information Hiding
slug: information-hiding
category: principles
kind: principle
summary: Hide each design decision that is likely to change inside a module, behind an interface that reveals as little as possible, so the decision can change without rippling through the system.
aliases:
  - Encapsulation
  - Parnas's principle
tags:
  - modularity
  - encapsulation
  - interfaces
  - coupling
related:
  - separation-of-concerns
  - law-of-demeter
  - module
  - leaky-abstraction
  - protected-variations
  - private-class-data
  - encapsulate-collection
  - encapsulate-variable
---

# Information Hiding

## Summary

Information hiding is the practice of putting each design decision that is difficult or likely to change inside one module, and exposing only an interface that does not reveal the decision. Callers depend on what a module does, not on how it does it, so the "how" can change without breaking them. David Parnas introduced the idea in the early 1970s, and it remains the most useful single criterion for deciding where module boundaries belong.

## Statement

In plain terms, following Parnas:

> Decompose a system so that each module hides a design decision from the rest of the system, choosing the decisions that are most likely to change. The module's interface should reveal as little as possible about its inner workings.

The hidden "information" is not secret data in a security sense. It is knowledge: a data format, an algorithm, a storage layout, a choice of vendor, an ordering assumption, a hardware detail. If two modules both know the same such fact, a change to that fact must be made in both. Information hiding means arranging the code so that only one module knows.

## Origin

David L. Parnas set out the principle in his 1972 paper "On the Criteria To Be Used in Decomposing Systems into Modules", published in *Communications of the ACM*. He compared two ways of modularizing a small program that produces a KWIC (key word in context) index. The conventional decomposition followed the steps of processing: input, circular shift, alphabetize, output. Each module was simple, but every module knew the shared data formats, so changing how lines were stored in memory affected almost all of them. The alternative decomposition gave each module responsibility for one design decision (how lines are stored, how shifts are represented, how sorting happens) and hid that decision behind an interface of functions. The same changes then stayed inside single modules.

Parnas's conclusion was that a flowchart of processing steps is a poor guide to module boundaries. Instead, you should begin with a list of difficult or changeable design decisions and design each module to hide one of them.

The paper changed the field's thinking, though not immediately. Fred Brooks, in the original 1975 edition of *The Mythical Man-Month*, argued that every programmer on a project should see all of its materials. In the 1995 anniversary edition, he reversed himself and wrote, "Parnas was right, and I was wrong." Parnas, Paul Clements, and David Weiss later showed the approach at scale in their 1985 paper "The Modular Structure of Complex Systems", describing a module guide for the flight software of the U.S. Navy's A-7E aircraft.

[Information hiding](https://en.wikipedia.org/wiki/Information_hiding) underlies abstract data types, the module systems of languages from Modula-2 and Ada onward, and object-oriented [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)). The terms are often used interchangeably; a useful distinction is that information hiding is the design principle, and encapsulation (bundling data with the operations on it and restricting access) is a language mechanism for achieving it.

## Explanation

Every module boundary is a bet about change. An interface says, in effect, "this part is stable; everything behind it may change." Information hiding asks you to place that bet deliberately, by identifying which decisions are uncertain and putting each one behind a boundary.

Good candidates for hiding include:

- **Data representations.** Whether stock is a single number, a list of lots, or rows in a database.
- **Algorithms and policies.** How prices are rounded, which warehouse fulfills an order, how retries back off.
- **External dependencies.** Which payment provider, which message broker, which file format.
- **Platform details.** Operating system calls, hardware quirks, network protocols.
- **Ordering and timing assumptions.** That initialization must precede use, or that writes are batched.

Hiding works only if the interface itself does not leak the decision. A method named `getStockMap(): Map<string, number>` hides nothing; it publishes the representation with a getter in front of it. John Ousterhout's *A Philosophy of Software Design* calls the alternative a "deep module": a simple interface over substantial functionality, where the interface is much smaller than the implementation it hides. He names the opposite failure "information leakage": the same knowledge appearing in several modules, so that they must change together.

There is a limit to what any interface can hide. Hyrum Wright's observation, known as Hyrum's Law, states: "With a sufficient number of users of an API, it does not matter what you promise in the contract: all observable behaviors of your system will be depended on by somebody." Iteration order, timing, error message text: callers will find and rely on them. Information hiding reduces this exposure; it cannot eliminate it. That is why the interface should reveal as little as possible, and why tests and documentation should state which behaviors are promised.

## Example

A warehouse system tracks available stock. A first version exposes its data directly:

```typescript
// Leaky: the representation is the interface.
export class Inventory {
  public readonly onHand = new Map<string, number>(); // sku -> units
}

// Callers everywhere know that stock is "a number per SKU".
function reserveForOrder(inventory: Inventory, sku: string, qty: number): boolean {
  const available = inventory.onHand.get(sku) ?? 0;
  if (available < qty) return false;
  inventory.onHand.set(sku, available - qty);
  return true;
}

function lowStockReport(inventory: Inventory): string[] {
  return [...inventory.onHand].filter(([, units]) => units < 5).map(([sku]) => sku);
}
```

Then the business asks for two changes: reservations must expire if an order is not paid within 30 minutes, and stock must be tracked per warehouse. With the representation public, both changes touch every caller, including the report, the checkout, and any script that ever set a value in the map. Worse, nothing stops a caller from writing a negative number.

Here is a version that hides the representation and the reservation policy:

```typescript
export interface Reservation {
  readonly id: string;
  readonly sku: string;
  readonly qty: number;
}

export class Inventory {
  // Private (runtime-enforced) state: callers cannot see or depend on it.
  #lots = new Map<string, Map<string, number>>(); // sku -> warehouse -> units
  #holds = new Map<string, Reservation & { expiresAt: number }>();
  #nextId = 1;

  constructor(
    private readonly holdMs = 30 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  receive(sku: string, warehouse: string, qty: number): void {
    if (!Number.isInteger(qty) || qty <= 0) throw new RangeError("qty must be a positive integer");
    const byWarehouse = this.#lots.get(sku) ?? new Map<string, number>();
    byWarehouse.set(warehouse, (byWarehouse.get(warehouse) ?? 0) + qty);
    this.#lots.set(sku, byWarehouse);
  }

  available(sku: string): number {
    this.#expireHolds();
    const total = [...(this.#lots.get(sku)?.values() ?? [])].reduce((a, b) => a + b, 0);
    const held = [...this.#holds.values()].filter((h) => h.sku === sku).reduce((a, h) => a + h.qty, 0);
    return total - held;
  }

  reserve(sku: string, qty: number): Reservation | undefined {
    if (this.available(sku) < qty) return undefined;
    const reservation = { id: `res_${this.#nextId++}`, sku, qty };
    this.#holds.set(reservation.id, { ...reservation, expiresAt: this.now() + this.holdMs });
    return reservation;
  }

  release(reservationId: string): void {
    this.#holds.delete(reservationId);
  }

  lowStock(threshold: number): readonly string[] {
    return [...this.#lots.keys()].filter((sku) => this.available(sku) < threshold);
  }

  #expireHolds(): void {
    const now = this.now();
    for (const [id, hold] of this.#holds) if (hold.expiresAt <= now) this.#holds.delete(id);
  }
}

// Usage
const inventory = new Inventory();
inventory.receive("KETTLE-01", "reno", 3);
inventory.receive("KETTLE-01", "columbus", 4);

const hold = inventory.reserve("KETTLE-01", 5);
console.log(hold?.id, inventory.available("KETTLE-01")); // res_1 2
console.log(inventory.lowStock(5));                       // [ 'KETTLE-01' ]
```

Callers now know four facts: you can receive stock, ask what is available, reserve, and release. They do not know about warehouses, expiry, or how holds are stored. If the next change moves stock into a database, or allocates reservations to specific warehouses, the interface stays the same.

Two TypeScript details matter. The `#` fields are JavaScript private elements, enforced at runtime, whereas the `private` keyword is checked only by the compiler and disappears in the emitted code. And `lowStock` returns a fresh array typed as `readonly`, so callers cannot reach into internal collections; returning an internal collection directly is a common leak that the [Encapsulate Collection](../encapsulate-collection/) refactoring addresses.

## When to use

- When a design decision is uncertain, contested, or likely to change: data formats, vendors, algorithms, policies.
- When several parts of the system would otherwise need the same knowledge to work correctly.
- When an invariant must hold (stock never negative, balances always reconciled) and you need one place to enforce it.
- At boundaries between teams, packages, and services, where changes need to be independent.
- When wrapping third-party libraries or platform APIs, so the rest of your code does not depend on their quirks.
- When a module's internals are complex and callers only need a small part of what it knows.

## When to not use

- For plain data records whose fields are the point, such as configuration objects, events, and data transfer objects.
- When the "hidden" decision is actually stable and universally known, and wrapping it only adds indirection.
- When hiding would block callers from things they genuinely need, such as performance-critical access patterns, forcing them to work around the interface.
- Inside a small module, where every helper hiding something from its neighbor is overkill.
- As a substitute for security. Hiding implementation details in code is not access control.

## Applying the principle

- **List the changeable decisions first.** Before drawing modules, write down what is uncertain. Give each item a home.
- **Design interfaces from the caller's side.** Name operations by what callers want to achieve (`reserve`, `available`), not by internal mechanics (`decrementCount`, `getHoldsMap`).
- **Keep interfaces small and deep.** Prefer a few powerful operations over many thin getters and setters.
- **Return copies or read-only views.** Never hand out mutable internal collections. Fowler's [Encapsulate Variable](../encapsulate-variable/) and Encapsulate Collection refactorings show how to retrofit this.
- **Use the language's tools.** Module exports, `#private` fields, and unexported types make the boundary enforceable, not just conventional.
- **Hide vendors behind your own interfaces.** An adapter you own isolates a third-party API's shape from the rest of the code.
- **Document what is promised.** State which behaviors callers may rely on, so that undocumented ones can change.

## Misapplication and limits

A common misapplication is mechanical encapsulation: making every field private and then adding a public getter and setter for each. The representation is still the interface, only with more typing. Information hiding is about decisions, not about access modifiers.

Over-hiding is the opposite failure. An interface that hides too much forces callers into awkward workarounds, such as fetching everything to compute something the module could have exposed directly. Abstractions also leak: the [Leaky Abstraction](../leaky-abstraction/) anti-pattern describes cases where performance, failure modes, or timing expose the internals anyway. A remote repository may hide SQL, but it cannot hide that a call takes 50 milliseconds and might fail.

Hyrum's Law sets a hard limit for widely used interfaces: callers will depend on observable behavior you never promised. Mitigate it by keeping interfaces small, by documenting guarantees, and sometimes by deliberately randomizing unspecified behavior (some languages randomize hash map iteration order for this reason).

Finally, information hiding makes debugging harder when the hidden details are exactly what you need to see. Provide diagnostic hooks, structured logging, or inspection tools that do not become part of the normal interface.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Changes to hidden decisions stay local to one module | Requires up-front judgment about what is likely to change |
| Invariants are enforced in one place | Interfaces can hide things callers legitimately need |
| Modules can be built, tested, and replaced independently | Adds indirection and sometimes a performance cost |
| Reduces what each developer must know to work on a part | Hidden internals can make debugging harder |
| Enables parallel work by teams with stable contracts | Cannot prevent callers from depending on observable behavior |

The central tension is between protection and access. Every fact you hide is one you can change freely, and one your callers cannot use directly. Hide the decisions most likely to change, expose operations shaped by what callers need, and revisit the boundary when callers keep working around it.

## Related patterns

- [Separation of Concerns](../separation-of-concerns/): the broader principle; information hiding gives the criterion for where to separate.
- [Law of Demeter](../law-of-demeter/): applies information hiding to the structure of object graphs.
- [Module](../module/): the structural unit that hides a decision behind an interface.
- [Protected Variations](../protected-variations/): the GRASP principle that restates information hiding as protecting elements from variation in others.
- [Leaky Abstraction](../leaky-abstraction/): what happens when the hidden details escape.
- [Private Class Data](../private-class-data/): a pattern for restricting access to an object's state.
- [Encapsulate Collection](../encapsulate-collection/): the refactoring that stops handing out internal collections.
- [Encapsulate Variable](../encapsulate-variable/): the refactoring that puts widely used data behind functions.

## References and further reading

- David L. Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM* 15(12), 1972, pages 1053–1058. <https://doi.org/10.1145/361598.361623>
- David L. Parnas, Paul C. Clements, and David M. Weiss, "The Modular Structure of Complex Systems", *IEEE Transactions on Software Engineering* SE-11(3), 1985, pages 259–266. <https://doi.org/10.1109/TSE.1985.232209>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Anniversary Edition, Addison-Wesley, 1995.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. <https://web.stanford.edu/~ouster/cgi-bin/book.php>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Covers Encapsulate Variable, Encapsulate Collection, and Encapsulate Record. <https://martinfowler.com/books/refactoring.html>
- Hyrum Wright, "Hyrum's Law". <https://www.hyrumslaw.com/>
- MDN Web Docs, "Private elements". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
- Wikipedia, "Information hiding". <https://en.wikipedia.org/wiki/Information_hiding>
