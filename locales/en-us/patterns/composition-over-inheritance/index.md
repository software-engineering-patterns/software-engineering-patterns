---
title: Composition over Inheritance
slug: composition-over-inheritance
category: principles
kind: principle
summary: Prefer building behavior by combining small objects that hold references to each other over extending classes, and reserve inheritance for genuine, stable "is-a" relationships.
aliases:
  - Composite Reuse Principle
  - Favor composition over inheritance
tags:
  - object-oriented-design
  - reuse
  - coupling
  - delegation
related:
  - strategy
  - decorator
  - replace-subclass-with-delegate
  - replace-superclass-with-delegate
  - liskov-substitution-principle
  - refused-bequest
  - yo-yo-problem
  - template-method
---

# Composition over Inheritance

## Summary

Composition over inheritance says that when you want to reuse or vary behavior, you should usually give an object a reference to another object that provides the behavior, rather than making it a subclass. Inheritance couples a subclass to its parent's implementation, fixes the relationship at compile time, and forces every variation into a single hierarchy. Composition keeps the parts independent, lets you swap them at runtime, and lets you combine variations freely. Inheritance remains the right tool for true subtype relationships that are designed for extension.

## Statement

The canonical phrasing is from *Design Patterns: Elements of Reusable Object-Oriented Software* (1994) by Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, the "Gang of Four":

> Favor object composition over class inheritance.

Joshua Bloch made the same point the title of an item in *Effective Java*: "Favor composition over inheritance" (item 16 in the second edition, item 18 in the third). Both use "favor", not "always". The principle is a default, and the burden of proof falls on inheritance.

## Origin

The debate is as old as object-oriented programming. Simula and Smalltalk made [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) the headline feature, and early object-oriented design often treated deep class hierarchies as the main vehicle for reuse. By the late 1980s, practitioners had seen the costs: hierarchies that were hard to change, subclasses that broke when their parents changed, and classes that inherited methods they did not want.

The Gang of Four distinguished two kinds of reuse. "White-box reuse" through inheritance lets the subclass see and depend on its parent's internals. "Black-box reuse" through composition lets objects use each other only through their interfaces. They observed that inheritance is defined statically at compile time and that, because it exposes a subclass to its parent's implementation details, it is often said to break encapsulation. Many of their patterns, including [Strategy](../strategy/), [Decorator](../decorator/), Bridge, and State, are applications of composition to problems that would otherwise produce a subclass for every combination.

Leonid Mikhajlov and Emil Sekerinski formalized the hazard in their 1998 ECOOP paper "A Study of the Fragile Base Class Problem", showing how seemingly safe changes to a base class can break subclasses that the base class author has never seen. Bloch's *Effective Java* gave the most quoted practical example: a subclass of `HashSet` that counts insertions by overriding both `add` and `addAll`, and double-counts because the parent's `addAll` happens to call `add`. His fix is a wrapper class that forwards to a set it holds, the same structure as the Decorator pattern.

Newer languages have taken the lesson to heart. Go has no class inheritance at all and offers struct embedding, a form of composition with automatic forwarding. Rust uses traits for shared behavior and has no implementation inheritance between structs.

## Explanation

[Composition](https://en.wikipedia.org/wiki/Composition_over_inheritance) means an object achieves its behavior by holding references to other objects and calling them, often called [delegation](https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming)) or forwarding. Inheritance means a class takes on the fields and methods of its parent and may override some of them.

Inheritance creates four kinds of coupling that composition avoids:

- **Implementation coupling.** A subclass that overrides one method may silently depend on which other methods the parent calls internally. That self-use is rarely documented and can change in any release. This is the [fragile base class problem](https://en.wikipedia.org/wiki/Fragile_base_class).
- **Static binding.** A class's parent is fixed when the code is written. You cannot decide at runtime that this particular order should use a different pricing behavior.
- **Single axis of variation.** A hierarchy varies along one dimension at a time. If you need to vary two independent things, such as export format and compression, inheritance gives you a class per combination, which is the start of [Parallel Inheritance Hierarchies](../parallel-inheritance-hierarchies/).
- **Interface inheritance you did not ask for.** A subclass inherits every public method, including ones that make no sense for it. Fowler's *Refactoring* calls this [Refused Bequest](../refused-bequest/).

Composition trades these for more explicit wiring. You write forwarding methods, define interfaces, and pass collaborators in through constructors. The payoff is that each part depends only on the others' interfaces, parts can be replaced at runtime, and independent variations combine without new classes.

The principle does not condemn inheritance. Subtyping, where a subclass can stand in for its parent everywhere (the [Liskov Substitution Principle](../liskov-substitution-principle/)), is a sound use. So is inheriting from a class that was explicitly designed and documented for extension, such as a framework base class with well-defined hooks, the classic [Template Method](../template-method/) arrangement. Bloch's companion advice is to design and document for inheritance, or else prohibit it.

## Example

A store's shopping cart needs a loyalty variant that awards one point per dollar. The obvious approach extends the cart:

```typescript
interface LineItem {
  readonly sku: string;
  readonly unitPriceCents: number;
  readonly qty: number;
}

class Cart {
  protected readonly items: LineItem[] = [];

  addItem(item: LineItem): void {
    this.items.push(item);
  }

  addItems(items: Iterable<LineItem>): void {
    for (const item of items) this.addItem(item); // self-use: an undocumented detail
  }

  totalCents(): number {
    return this.items.reduce((sum, i) => sum + i.unitPriceCents * i.qty, 0);
  }
}

class LoyaltyCart extends Cart {
  pointsEarned = 0;

  override addItem(item: LineItem): void {
    super.addItem(item);
    this.pointsEarned += Math.floor((item.unitPriceCents * item.qty) / 100);
  }

  override addItems(items: Iterable<LineItem>): void {
    const list = [...items];
    super.addItems(list);
    for (const item of list) this.pointsEarned += Math.floor((item.unitPriceCents * item.qty) / 100);
  }
}

const cart = new LoyaltyCart();
cart.addItems([{ sku: "TEA-01", unitPriceCents: 25_00, qty: 2 }]);
console.log(cart.pointsEarned); // 100, not 50: points counted twice
```

Points are double-counted because `Cart.addItems` calls `this.addItem`, which dispatches to the override. A developer who notices may delete the `addItems` override, which fixes the bug only as long as `Cart` keeps calling `addItem` internally. When the cart team later "optimizes" `addItems` to `this.items.push(...items)`, loyalty points silently stop being awarded for bulk adds. Nobody touched `LoyaltyCart`, and its behavior changed. The subclass also has write access to `items` and inherits every future public method of `Cart`, wanted or not.

Here is the composed version:

```typescript
interface LineItem {
  readonly sku: string;
  readonly unitPriceCents: number;
  readonly qty: number;
}

interface ShoppingCart {
  addItem(item: LineItem): void;
  addItems(items: Iterable<LineItem>): void;
  totalCents(): number;
}

class BasicCart implements ShoppingCart {
  readonly #items: LineItem[] = [];

  addItem(item: LineItem): void {
    this.#items.push(item);
  }

  addItems(items: Iterable<LineItem>): void {
    this.#items.push(...items); // free to change: nobody can depend on self-use
  }

  totalCents(): number {
    return this.#items.reduce((sum, i) => sum + i.unitPriceCents * i.qty, 0);
  }
}

interface PointsPolicy {
  pointsFor(item: LineItem): number;
}

const onePointPerDollar: PointsPolicy = {
  pointsFor: (item) => Math.floor((item.unitPriceCents * item.qty) / 100),
};

const doublePointsOnTea: PointsPolicy = {
  pointsFor: (item) => onePointPerDollar.pointsFor(item) * (item.sku.startsWith("TEA-") ? 2 : 1),
};

class LoyaltyCart implements ShoppingCart {
  #points = 0;

  constructor(
    private readonly inner: ShoppingCart,
    private policy: PointsPolicy,
  ) {}

  addItem(item: LineItem): void {
    this.inner.addItem(item);
    this.#points += this.policy.pointsFor(item);
  }

  addItems(items: Iterable<LineItem>): void {
    const list = [...items];
    this.inner.addItems(list);
    for (const item of list) this.#points += this.policy.pointsFor(item);
  }

  totalCents(): number {
    return this.inner.totalCents();
  }

  usePolicy(policy: PointsPolicy): void {
    this.policy = policy; // swap behavior at runtime, for a promotion
  }

  get pointsEarned(): number {
    return this.#points;
  }
}

// Usage
const cart = new LoyaltyCart(new BasicCart(), onePointPerDollar);
cart.addItems([{ sku: "TEA-01", unitPriceCents: 25_00, qty: 2 }]);
cart.usePolicy(doublePointsOnTea);
cart.addItem({ sku: "TEA-02", unitPriceCents: 10_00, qty: 1 });
console.log(cart.totalCents(), cart.pointsEarned); // 6000 70
```

`LoyaltyCart` depends only on the `ShoppingCart` interface. When it calls `inner.addItems`, whatever the inner cart does internally cannot reach back into `LoyaltyCart`, so the double-count cannot happen and the base cart is free to change its implementation. The points rule is a [Strategy](../strategy/) that can change mid-session for a promotion. And because `LoyaltyCart` is itself a `ShoppingCart`, it stacks with other wrappers, such as a `TaxedCart` or an `AuditedCart`, in any order, which is the [Decorator](../decorator/) pattern. With inheritance, every combination would have needed its own subclass.

The cost is visible too: `totalCents` is a forwarding method, and every method added to `ShoppingCart` needs one in each wrapper.

## When to use

- When you want to reuse behavior from a class you do not own or that was not designed for extension.
- When behavior must vary at runtime, per object, or by configuration.
- When two or more independent dimensions vary, such as format and transport, or pricing and tax.
- When a subclass would override methods whose internal call patterns you do not control.
- When a would-be subclass needs only part of the parent's interface.
- When testing would be easier with collaborators you can substitute through constructor parameters.

## When to not use

- When there is a genuine, stable "is-a" relationship and subclasses honor the Liskov Substitution Principle.
- When a framework or base class is explicitly designed and documented for extension through hooks, as with Template Method.
- When the type hierarchy is closed and small, such as a sealed set of AST node types, and every variant shares most behavior.
- When forwarding would require dozens of boilerplate methods for no gain in flexibility.
- In languages or frameworks where inheritance is the idiomatic integration point, such as some UI toolkits and ORMs, and fighting the convention costs more than it saves.

## Applying the principle

- **Ask "is-a" or "has-a"?** If the honest answer is "uses" or "has", compose. If it is "is a kind of", check substitutability before inheriting.
- **Extract the varying part.** Find the behavior that differs between would-be subclasses, give it an interface, and inject it.
- **Program to interfaces.** Callers should depend on `ShoppingCart`, not `BasicCart`, so wrappers fit in seamlessly.
- **Inject collaborators.** Pass parts through constructors, which makes composition explicit and testing easy. See [Dependency Injection](../dependency-injection/).
- **Refactor existing hierarchies gradually.** Fowler's [Replace Subclass with Delegate](../replace-subclass-with-delegate/) and [Replace Superclass with Delegate](../replace-superclass-with-delegate/) give safe, step-by-step mechanics.
- **Seal what you do not design for extension.** Mark classes `final` where the language allows it, or document that they are not meant to be subclassed. In TypeScript, prefer exporting interfaces and factory functions over base classes.

## Misapplication and limits

Composition can be overdone. A system where every behavior is a tiny injected object, wired by a container, can be harder to follow than a two-level hierarchy. Readers jump through interfaces to find which implementation runs, and the wiring itself becomes a configuration problem. Use composition where variation is real, not everywhere.

Forwarding is boilerplate, and boilerplate drifts. When the wrapped interface grows, wrappers must grow too, and a forgotten method silently loses behavior. Languages with delegation support (Kotlin's `by` keyword, Go's embedding) reduce this; in TypeScript, keep interfaces small, as the Interface Segregation Principle recommends.

Composition also breaks object identity in ways that can surprise. A wrapped object passing `this` to a callback passes itself, not its wrapper, so callbacks bypass the wrapper's behavior. This "self problem" is one reason inheritance still has a place.

Finally, the principle is sometimes read as "inheritance is bad". It is not. Mixins, abstract base classes for shared infrastructure, and well-designed extension points are legitimate. The [Yo-yo Problem](../yo-yo-problem/) and fragile base classes come from deep, undesigned hierarchies, not from inheritance as such.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Parts depend only on interfaces, not on each other's internals | Requires forwarding code, which is boilerplate |
| Behavior can be swapped at runtime and per object | More objects and wiring to understand |
| Independent variations combine without a class explosion | Identity and `this` behave differently than with inheritance |
| Base implementations can change without breaking clients | Harder to share protected state or default behavior |
| Easier to test with substituted collaborators | Can be overused into a maze of tiny indirections |

The central tension is between convenience and coupling. Inheritance gives you reuse with almost no code, at the price of tying the subclass to the parent's implementation forever. Composition makes the relationship explicit and narrow, at the price of writing it out. For relationships that will change, or that cross ownership boundaries, pay the price of composition. For stable, designed-for-extension hierarchies inside one module, inheritance is fine.

## Related patterns

- [Strategy](../strategy/): composes a varying algorithm into an object instead of subclassing.
- [Decorator](../decorator/): adds behavior by wrapping an object with the same interface, the structure of the composed cart.
- [Replace Subclass with Delegate](../replace-subclass-with-delegate/): the refactoring that turns a subclass into a composed delegate.
- [Replace Superclass with Delegate](../replace-superclass-with-delegate/): the refactoring for a subclass that inherited for convenience rather than substitutability.
- [Liskov Substitution Principle](../liskov-substitution-principle/): the test for when inheritance is sound.
- [Refused Bequest](../refused-bequest/): the smell of a subclass that does not want what it inherits.
- [Yo-yo Problem](../yo-yo-problem/): the readability cost of deep hierarchies.
- [Template Method](../template-method/): the inheritance-based alternative, appropriate when a base class is designed for extension.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. <https://www.informit.com/store/design-patterns-elements-of-reusable-object-oriented-9780201633610>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018, item 18, "Favor composition over inheritance", and item 19, "Design and document for inheritance or else prohibit it". <https://www.informit.com/store/effective-java-9780134685991>
- Leonid Mikhajlov and Emil Sekerinski, "A Study of the Fragile Base Class Problem", *ECOOP '98*, Lecture Notes in Computer Science, Springer, 1998. <https://doi.org/10.1007/BFb0054099>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Covers Replace Subclass with Delegate, Replace Superclass with Delegate, and Refused Bequest. <https://martinfowler.com/books/refactoring.html>
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly, 2020.
- The Go Authors, "Effective Go: Embedding". <https://go.dev/doc/effective_go#embedding>
- Wikipedia, "Fragile base class". <https://en.wikipedia.org/wiki/Fragile_base_class>
- Wikipedia, "Composition over inheritance". <https://en.wikipedia.org/wiki/Composition_over_inheritance>
