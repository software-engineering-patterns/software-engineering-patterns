---
title: Replace Subclass with Delegate
slug: replace-subclass-with-delegate
category: refactorings
kind: refactoring
summary: Move the behavior of a subclass into a separate delegate object that the former superclass holds, so the variation can change at runtime and can combine with other variations.
aliases: []
tags:
  - refactoring
  - inheritance
  - composition
  - delegation
related:
  - replace-superclass-with-delegate
  - composition-over-inheritance
  - delegation
  - replace-type-code-with-subclasses
  - replace-constructor-with-factory-function
  - move-function
  - strategy
  - state
---

# Replace Subclass with Delegate

## Summary

Replace Subclass with Delegate takes the behavior that a subclass adds or overrides and moves it into a separate object, the delegate, which the superclass holds in a field. Instances that used to be created as the subclass are now created as the superclass with a delegate attached. The variation stops being a fixed fact about an object's class and becomes a part you can swap, add, or combine. Martin Fowler added it in the second edition of *Refactoring* (2018); it is the subclass-side counterpart of [Replace Superclass with Delegate](../replace-superclass-with-delegate/).

## Motivation

Subclassing is the most direct way to say "these objects behave like those, except for this". It is quick to write and easy to read. It also has three limits that show up as a system grows:

- **You only get one axis.** A class can only vary by one thing through inheritance. If orders vary by delivery speed and also by whether they are a gift, subclasses give you `ExpressOrder`, `GiftOrder`, and then `ExpressGiftOrder`. Each new axis multiplies the classes.
- **An object cannot change its class.** If a customer upgrades a standard order to express after it was placed, the order object cannot become an `ExpressOrder`. You would have to build a new object and redirect everything that referred to the old one.
- **The coupling is tight.** A subclass sees its parent's protected internals and is affected by every change to them. This is the [fragile base class problem](https://en.wikipedia.org/wiki/Fragile_base_class).

[Delegation](../delegation/) addresses all three. The host object holds a reference to a delegate and forwards the varying behavior to it. Delegates can be replaced at runtime, a host can hold several delegates for several axes, and the interface between host and delegate is explicit. This is the practical form of the Gang of Four advice "favor object composition over class inheritance", discussed in [Composition over Inheritance](../composition-over-inheritance/).

Fowler's stance is balanced, and worth repeating: he does not say inheritance is wrong. He often starts with a subclass because it is simple, and uses this refactoring when one of the limits above starts to hurt. Knowing that the move exists and is mechanical is what makes starting with inheritance safe.

**How this differs from Replace Superclass with Delegate.** Here the *subclass* is the part you remove: the parent stays and gains a delegate that carries the variant behavior. In [Replace Superclass with Delegate](../replace-superclass-with-delegate/) the *superclass* is the part you remove: the child stops inheriting and instead holds an instance of the former parent. Use this one when the inheritance is a good "is a kind of" relationship but too rigid; use the other when the inheritance was never a true "is a" relationship in the first place.

## Mechanics

These steps follow Fowler's second edition. Test after each step that changes behavior.

1. **Wrap construction.** If there are many callers of the subclass constructor, apply [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/), so deciding which kind to build happens in one place.
2. **Create an empty delegate class.** Its constructor takes the subclass-specific data and, usually, a back-reference to the host (the former superclass).
3. **Add a field to the superclass** to hold the delegate. It is optional at first: absent means "standard behavior".
4. **Make subclass creation initialize the delegate.** In the factory (or the subclass constructor), create the delegate and store it in the new field.
5. **Choose a subclass method and [Move Function](../move-function/) to the delegate.** Leave the subclass method in place, forwarding to the delegate, so nothing breaks yet.
6. **Move or reference the data the method needs.** Subclass-only data moves into the delegate. Data that belongs to the host is reached through the back-reference.
7. **Move the forwarding.** If callers outside the class use the method, put the dispatch into the superclass method, guarded by a check for the delegate: if there is a delegate, ask it; otherwise run the standard behavior. Remove the subclass version.
8. **Test, and repeat steps 5 to 7** until the subclass holds nothing.
9. **Replace subclass construction** with superclass construction plus a delegate, then delete the subclass.

If the guard checks in step 7 multiply, a common follow-up is to give every host a delegate, including a "standard" one, and turn the delegates into a small hierarchy of their own. That removes the `if (this.delegate)` checks with [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/). Fowler shows this variation as well. Note what you have built at that point: inheritance is back, but on a small, focused delegate type instead of the main domain class.

## Example

An online shop models express orders as a subclass.

```typescript
interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class Order {
  constructor(
    readonly id: string,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  shippingCents(): number {
    return this.subtotalCents() >= 5_000 ? 0 : 599;
  }

  estimatedDelivery(): Date {
    return new Date(this.placedAt.getTime() + 5 * DAY_MS);
  }
}

export class ExpressOrder extends Order {
  constructor(id: string, lines: readonly OrderLine[], placedAt: Date, readonly cutoffHourUtc = 14) {
    super(id, lines, placedAt);
  }

  override shippingCents(): number {
    return super.shippingCents() + 1_500;
  }

  override estimatedDelivery(): Date {
    const days = this.placedAt.getUTCHours() < this.cutoffHourUtc ? 1 : 2;
    return new Date(this.placedAt.getTime() + days * DAY_MS);
  }
}

const order = new ExpressOrder("ORD-77", [{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 }], new Date("2026-04-02T09:30:00Z"));
```

Product now wants two things. Customers should be able to upgrade to express from the order page after checkout. And gift wrapping should be available on any order, express or not. The first is impossible with a subclass; the second would need `ExpressGiftOrder`.

**Steps 1 to 4: a factory, a delegate class, and a field.**

```typescript
export class ExpressDelivery {
  constructor(
    private readonly host: Order,
    readonly cutoffHourUtc = 14,
  ) {}
}

export function createOrder(id: string, lines: readonly OrderLine[], placedAt: Date, express = false): Order {
  const order = new Order(id, lines, placedAt);
  if (express) order.upgradeToExpress();
  return order;
}
```

**Steps 5 to 9: move behavior into the delegate.** `shippingCents` in the subclass called `super`; in the delegate it receives the standard amount as a parameter instead, which keeps the delegate from reaching back into the host for something the host can just pass. `estimatedDelivery` needs the order's `placedAt`, which stays on the host and is read through the back-reference.

```typescript
export class ExpressDelivery {
  static readonly SURCHARGE_CENTS = 1_500;

  constructor(
    private readonly host: Order,
    readonly cutoffHourUtc = 14,
  ) {}

  extendShipping(standardCents: number): number {
    return standardCents + ExpressDelivery.SURCHARGE_CENTS;
  }

  estimatedDelivery(): Date {
    const placed = this.host.placedAt;
    const days = placed.getUTCHours() < this.cutoffHourUtc ? 1 : 2;
    return new Date(placed.getTime() + days * DAY_MS);
  }
}

export class Order {
  #express: ExpressDelivery | undefined;
  giftMessage: string | undefined;

  constructor(
    readonly id: string,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  get isExpress(): boolean {
    return this.#express !== undefined;
  }

  upgradeToExpress(cutoffHourUtc = 14): void {
    this.#express = new ExpressDelivery(this, cutoffHourUtc);
  }

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  shippingCents(): number {
    const standard = this.subtotalCents() >= 5_000 ? 0 : 599;
    const shipping = this.#express ? this.#express.extendShipping(standard) : standard;
    return shipping + (this.giftMessage ? 350 : 0);
  }

  estimatedDelivery(): Date {
    return this.#express?.estimatedDelivery() ?? new Date(this.placedAt.getTime() + 5 * DAY_MS);
  }
}
```

`ExpressOrder` is gone. Usage now covers both new requirements without any new classes:

```typescript
const order = createOrder("ORD-77", [{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 }], new Date("2026-04-02T09:30:00Z"));
console.log(order.shippingCents(), order.estimatedDelivery().toISOString()); // 599, five days out

order.upgradeToExpress(); // customer clicks "Upgrade" after checkout
order.giftMessage = "Happy birthday, Sam!";
console.log(order.isExpress, order.shippingCents(), order.estimatedDelivery().toISOString()); // true, 2449, next day
```

The gift option was added as plain data on `Order` here because it is small. If it grew its own rules (wrapping stock, separate packing slip, delivery restrictions) it could become a second delegate. Each axis gets its own delegate and they compose, instead of multiplying subclasses.

Notice the cost too. `Order` now contains dispatch logic (`this.#express ? ... : ...`) that the subclass version did not need; inheritance did that dispatch for free. And readers must look in two classes to see how an express order behaves, which was also true before, but now the link is a field instead of an `extends`. Those are the trade-offs you accept in exchange for flexibility.

## When to use

- **When an object needs to change its variant during its life.** Upgrades, downgrades, promotions, state changes: a delegate can be swapped; a class cannot.
- **When objects vary along more than one axis.** One delegate per axis avoids a combinatorial explosion of subclasses.
- **When the subclass leans heavily on the parent's internals.** Moving behavior to a delegate forces an explicit interface between the two and reduces fragile base class breakage.
- **When the class needs its one inheritance slot for something else.** For example, a framework base class, or a different, more important axis of variation.
- **When you want to test the variant behavior in isolation.** A delegate can be constructed and tested with a simple host stub.

## When to not use

- **When the variation is fixed at creation and there is only one axis.** A subclass is simpler, and inheritance handles dispatch for you. Do not pay the delegation cost in advance.
- **When the subclass holds very little.** If the subclass differs only by a constant, [Remove Subclass](../remove-subclass/) is a smaller step than building a delegate.
- **When the subclass relationship is not "is a kind of" at all.** If the child only extended the parent to borrow its code, the parent is the problem; use [Replace Superclass with Delegate](../replace-superclass-with-delegate/).
- **When the delegate would need nearly everything from the host.** A delegate that calls back into its host for every field is [Feature Envy](../feature-envy/) in a new form. Rethink the split.
- **When performance-sensitive code relies on monomorphic calls.** Rare in TypeScript application code, but an extra hop per call in a tight loop can matter. Measure first.

## Inverse refactoring

The second edition of *Refactoring* lists no direct inverse. To go back, move the delegate's methods into a new subclass with [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/) mechanics, using the presence of the delegate as the type code. The first edition's Replace Delegation with Inheritance addressed the superclass-side relationship and was dropped in the second edition.

## Related patterns

- [Replace Superclass with Delegate](../replace-superclass-with-delegate/): the mirror move, removing an inappropriate superclass instead of a rigid subclass.
- [Composition over Inheritance](../composition-over-inheritance/): the design principle this refactoring puts into practice.
- [Delegation](../delegation/): the underlying mechanism of forwarding work to a held object.
- [Strategy](../strategy/): the delegate often becomes a Strategy, especially once there is a "standard" delegate too.
- [State](../state/): when the delegate changes as the object moves through a lifecycle, it is the State pattern.
- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): its indirect variant reaches a similar shape starting from a type field.
- [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/): the first step, centralizing creation.
- [Move Function](../move-function/): the move used repeatedly to carry methods into the delegate.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 12, "Dealing with Inheritance", introduces Replace Subclass with Delegate. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Subclass with Delegate", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceSubclassWithDelegate.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The principle "favor object composition over class inheritance", and the State and Strategy patterns.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. The item "Favor composition over inheritance" explains forwarding and the fragility of subclassing.
- Leonid Mikhajlov and Emil Sekerinski, "A Study of the Fragile Base Class Problem", *ECOOP'98: Object-Oriented Programming*, Lecture Notes in Computer Science, vol. 1445, Springer, 1998.
- Henry Lieberman, "Using Prototypical Objects to Implement Shared Behavior in Object-Oriented Systems", *OOPSLA '86 Proceedings*, ACM, 1986. An early account of delegation as an alternative to class inheritance.
- Wikipedia, "Composition over inheritance". <https://en.wikipedia.org/wiki/Composition_over_inheritance>
- Wikipedia, "Delegation (object-oriented programming)". <https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming)>
