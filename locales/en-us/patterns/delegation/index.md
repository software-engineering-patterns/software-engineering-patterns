---
title: Delegation
slug: delegation
category: object-oriented-design
kind: pattern
summary: Have an object hand part of its work to another object it holds, instead of inheriting that work from a superclass, so reuse comes from composition you control.
aliases:
  - Forwarding
  - Delegation pattern
tags:
  - composition
  - code-reuse
  - inheritance
  - prototypes
related:
  - composition-over-inheritance
  - decorator
  - proxy
  - strategy
  - replace-superclass-with-delegate
  - replace-subclass-with-delegate
  - middle-man
  - mixin
---

# Delegation

## Summary

Delegation means an object answers some requests by passing them to another object, its delegate, rather than handling them itself or inheriting the handling from a superclass. The delegating object chooses exactly what to expose, can swap the delegate at run time, and keeps its own invariants. Delegation is the mechanism underneath many familiar patterns, including [Strategy](../strategy/), [Decorator](../decorator/), and [Proxy](../proxy/), and it is the practical form of [Composition over Inheritance](../composition-over-inheritance/).

## Also known as

Forwarding, and the delegation pattern. Strictly speaking these are different things, and the difference matters:

- **Delegation in Henry Lieberman's sense** (1986) is a language mechanism: when an object passes a message to its delegate, `this` (or `self`) still refers to the original receiver. JavaScript's prototype chain and the Self language work this way.
- **[Forwarding](https://en.wikipedia.org/wiki/Forwarding_(object-oriented_programming))** is what most class-based code does: the wrapper calls a method on the helper, and inside that method `this` is the helper.
- **Delegate in the Cocoa sense** is an object a framework consults to customize behavior, such as a table view asking its delegate how tall a row should be.

Most everyday "delegation" in TypeScript is forwarding, sometimes with the delegator passing itself along so the delegate can call back. This page covers all three and says which one each example uses. The [Wikipedia article on delegation](https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming)) covers the language-level sense in more depth.

## Intent

Reuse behavior by composing objects at run time instead of by inheriting from classes at compile time, so the reusing object controls its own interface and can change the object it relies on. The *Design Patterns* book describes delegation as a way of making composition as powerful for reuse as inheritance.

## Problem

Consider the stock-keeping part of a warehouse system. Stock levels are a mapping from SKU to quantity, and someone noticed that JavaScript already has a `Map`. So the first version looks like this:

```typescript
class StockLevels extends Map<string, number> {
  reserve(sku: string, quantity: number): void {
    const available = this.get(sku) ?? 0;
    if (quantity > available) throw new Error(`Insufficient stock for ${sku}`);
    this.set(sku, available - quantity);
  }
}
```

It worked for a sprint. Then problems surfaced. A developer called `stock.set("KETTLE-01", -4)` during a data fix, because `set` is public and accepts any number. Another called `stock.clear()` in a test helper that accidentally ran against a shared instance. The audit team asked for every stock change to be recorded, so someone overrode `set` to append to an audit log, and then discovered that the constructor of `Map` calls `set` for each initial entry, producing audit records for data that was merely loaded from the database. Finally, the team wanted to move stock levels into Redis, and found that every caller depended on the full `Map` interface, including `forEach`, `entries`, and `size`.

Inheritance made `StockLevels` promise everything a `Map` promises, tied its behavior to `Map`'s internal self-calls, and fixed its storage at compile time. None of that was intended. The class wanted a place to keep numbers, not to be a map.

## Context and forces

- **You want reuse, not an "is-a" relationship.** `StockLevels` uses a map; it is not one.
- **The public interface should be yours.** Exposing every inherited method gives callers ways to break invariants.
- **Superclass internals are not a stable contract.** Overriding a method that the superclass calls on itself couples you to its implementation, the "fragile base class" problem.
- **The collaborator may need to change.** In-memory today, a remote store tomorrow, a fake in tests.
- **Forwarding has a cost.** Every exposed operation needs a method that passes the call along, and too much of it produces classes that do nothing else.
- **Sometimes the helper needs the caller.** A delegate that makes decisions may need to ask the delegating object questions, which introduces a back-reference.

## Solution

Hold the helper in a field and forward to it only the requests that make sense for your class. When the delegate needs context, pass the delegating object (or the data it needs) as an argument.

The participants are:

- **Delegator**: the object clients talk to. It owns the public interface and the invariants.
- **Delegate**: the object that does part of the work. It is typed by an interface so it can be replaced.
- **Client**: code that uses the delegator and never sees the delegate.

GoF's own example is a `Window` that delegates area computation to a `Rectangle` instead of inheriting from it. The same move appears whenever a class gains a collaborator through its constructor, which is plain [Dependency Injection](../dependency-injection/). The patterns built on delegation differ by intent: Strategy delegates an algorithm so it can vary, Decorator delegates to the same interface while adding behavior, Proxy delegates while controlling access, and [State](../state/) delegates to an object that changes as the delegator's state changes.

## Structure

```mermaid
classDiagram
    class StockLevels {
        -store: StockStore
        -policy: ReorderPolicy
        +available(sku) number
        +reserve(sku, qty)
        +receive(sku, qty)
    }
    class StockStore {
        <<interface>>
        +get(sku) number
        +set(sku, qty)
    }
    class ReorderPolicy {
        <<interface>>
        +check(sku, levels) ReorderRequest or null
    }
    class InMemoryStockStore
    class MinMaxReorderPolicy
    StockLevels o--> StockStore : forwards storage
    StockLevels o--> ReorderPolicy : delegates decision
    StockStore <|.. InMemoryStockStore
    ReorderPolicy <|.. MinMaxReorderPolicy
    ReorderPolicy ..> StockLevels : calls back
```

`StockLevels` exposes three domain operations and keeps its invariants. Storage requests are forwarded to a `StockStore`, which can be in memory, in Redis, or a test fake. Reorder decisions are delegated to a `ReorderPolicy`, and `StockLevels` passes itself to the policy so the policy can read current levels. That back-reference is the class-based approximation of Lieberman's delegation: the delegate works in the context of the original receiver.

## Example

The storage delegate has a deliberately narrow interface. `StockLevels` exposes only what makes sense for stock.

```typescript
interface StockStore {
  get(sku: string): number;
  set(sku: string, quantity: number): void;
}

class InMemoryStockStore implements StockStore {
  readonly #levels = new Map<string, number>();
  constructor(initial: Iterable<[string, number]> = []) {
    for (const [sku, qty] of initial) this.#levels.set(sku, qty);
  }
  get(sku: string) { return this.#levels.get(sku) ?? 0; }
  set(sku: string, quantity: number) { this.#levels.set(sku, quantity); }
}

interface ReorderRequest { sku: string; quantity: number }

interface ReorderPolicy {
  check(sku: string, levels: Pick<StockLevels, "available">): ReorderRequest | null;
}

class MinMaxReorderPolicy implements ReorderPolicy {
  constructor(private readonly rules: Record<string, { min: number; max: number }>) {}

  check(sku: string, levels: Pick<StockLevels, "available">): ReorderRequest | null {
    const rule = this.rules[sku];
    if (!rule) return null;
    const onHand = levels.available(sku);
    return onHand < rule.min ? { sku, quantity: rule.max - onHand } : null;
  }
}
```

The delegator owns the rules and the audit trail, and forwards everything else:

```typescript
interface StockChange { sku: string; delta: number; reason: "reserve" | "receive"; at: Date }

class StockLevels {
  readonly #audit: StockChange[] = [];

  constructor(
    private readonly store: StockStore,
    private readonly policy: ReorderPolicy,
    private readonly onReorder: (request: ReorderRequest) => void,
  ) {}

  available(sku: string): number {
    return this.store.get(sku); // plain forwarding
  }

  reserve(sku: string, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    const onHand = this.store.get(sku);
    if (quantity > onHand) throw new Error(`Insufficient stock for ${sku}: ${onHand} on hand`);
    this.#apply(sku, -quantity, "reserve");
    const request = this.policy.check(sku, this); // delegate gets the delegator
    if (request) this.onReorder(request);
  }

  receive(sku: string, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    this.#apply(sku, quantity, "receive");
  }

  history(): readonly StockChange[] {
    return this.#audit;
  }

  #apply(sku: string, delta: number, reason: StockChange["reason"]): void {
    this.store.set(sku, this.store.get(sku) + delta);
    this.#audit.push({ sku, delta, reason, at: new Date() });
  }
}

const stock = new StockLevels(
  new InMemoryStockStore([["KETTLE-01", 12], ["MUG-02", 40]]),
  new MinMaxReorderPolicy({ "KETTLE-01": { min: 5, max: 20 } }),
  (r) => console.log(`Reorder ${r.quantity} x ${r.sku}`),
);

stock.reserve("KETTLE-01", 8); // logs "Reorder 16 x KETTLE-01"
console.log(stock.available("KETTLE-01"), stock.history().length); // 4 1
// stock.set(...) and stock.clear() no longer exist, and loading data creates no audit records.
```

Notice that the policy receives `Pick<StockLevels, "available">`, not the whole class. Passing the delegator is useful, but narrowing what the delegate can see keeps the back-reference from becoming a two-way dependency on everything.

For comparison, here is delegation in Lieberman's sense, which JavaScript gives you through prototypes. The method is found on the prototype, but `this` is the object that received the call:

```typescript
interface Warehouse { code: string; cutoffHour: number; label(): string }

const defaults: Warehouse = {
  code: "DEFAULT",
  cutoffHour: 15,
  label() { return `${this.code} (orders before ${this.cutoffHour}:00 ship today)`; },
};

const berlin: Warehouse = Object.create(defaults);
berlin.code = "BER-1";

console.log(berlin.label()); // "BER-1 (orders before 15:00 ship today)"
```

`berlin` has no `label` or `cutoffHour` of its own; it delegates both to `defaults`, and `label` sees `berlin.code` because `this` is still `berlin`. This is how JavaScript classes work underneath, and it is why delegation and inheritance are close relatives in that language.

## When to use

- You want to reuse a class's behavior without exposing its whole interface or inheriting its invariants (and its ability to break yours).
- The collaborator should be replaceable at run time or in tests: storage, transport, pricing rules, policies.
- A subclass overrides superclass methods that the superclass calls internally, and you keep tripping over the order of self-calls.
- An object needs behavior from several sources, which single inheritance cannot provide.
- A framework lets you customize behavior by supplying an object it calls back (a Cocoa-style delegate, an event handler object, a hook interface).
- You are refactoring away from inheritance using [Replace Superclass with Delegate](../replace-superclass-with-delegate/) or [Replace Subclass with Delegate](../replace-subclass-with-delegate/).

## When to not use

- The relationship really is "is-a", the subclass honors the [Liskov Substitution Principle](../liskov-substitution-principle/), and you want the full interface. Inheritance is shorter and clearer there.
- You would forward nearly every method unchanged. That class is a [Middle Man](../middle-man/); remove it and let clients use the delegate, or reconsider inheritance.
- The extra indirection would sit in a hot loop and profiling shows it matters. That is rare, but real in numeric code.
- You only need to add a few methods to a type you control. Add them, instead of building a wrapper.
- The delegate needs much of the delegator's private state to do its work. That is [Feature Envy](../feature-envy/) in disguise, and the logic probably belongs in the delegator.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The delegator controls its public interface and invariants | Each exposed operation needs a forwarding method |
| Delegates can be swapped at run time and faked in tests | Behavior is split across objects, so reading one class tells less of the story |
| No dependency on a superclass's internal self-calls | Identity can confuse: the delegator and the delegate are different objects |
| Reuse from several collaborators at once | Back-references from delegate to delegator can create tight two-way coupling |
| Clear seams for patterns such as Strategy, Decorator, and Proxy | Long delegation chains are hard to debug and can hide [Message Chains](../message-chains/) |

The central tension is between control and convenience. Inheritance gives you every method for free, including the ones you did not want, and couples you to how the parent calls itself. Delegation gives you only what you write, which is safer and more flexible but means more code and more objects. Choose delegation when the interface you want to offer differs from the interface of the thing you are reusing; choose inheritance when they are genuinely the same and the parent was designed to be extended.

## Implementation notes

- **Type the delegate by interface.** Depend on `StockStore`, not `InMemoryStockStore`, so you can substitute it.
- **Narrow back-references.** When a delegate needs the delegator, pass a narrow type (`Pick` or a small interface) rather than the whole class.
- **Generate forwarding only when it pays.** TypeScript has no built-in delegation syntax. Kotlin's `by` keyword and similar features generate forwarders; in TypeScript, write them by hand and expose fewer methods rather than reaching for a `Proxy` object that forwards everything dynamically.
- **Watch `this` when passing methods.** `store.get` passed as a callback loses its receiver. Use arrow functions or `bind`.
- **Mind object identity.** If callers compare objects or use them as map keys, decide whether they should see the delegator or the delegate, and be consistent.
- **Do not forward to everything.** If a class's methods are all one-line forwards, consider [Remove Middle Man](../remove-middle-man/).
- **Test the delegator with a fake delegate.** `InMemoryStockStore` already is one; a stub `ReorderPolicy` that always returns `null` isolates the reservation logic.

## Known uses

- JavaScript's prototype chain implements delegation in Lieberman's sense: property lookups that miss on an object continue on its prototype, with `this` bound to the original object.
- The Self language, which inspired JavaScript's object model, was built on prototypes and delegation.
- Kotlin supports class delegation with the `by` keyword, generating forwarding methods to a delegate that implements the same interface.
- Apple's UIKit and AppKit use delegate objects throughout, for example `UITableViewDelegate`, which a table view consults for layout and selection decisions.
- Java's `java.util.Collections.unmodifiableList` and similar wrappers forward reads to a backing collection and reject writes.

## Related patterns

- [Composition over Inheritance](../composition-over-inheritance/): the principle; delegation is its everyday mechanism.
- [Strategy](../strategy/): delegates an algorithm to an interchangeable object.
- [Decorator](../decorator/): delegates to an object with the same interface while adding behavior around it.
- [Proxy](../proxy/): delegates to a real subject while controlling access to it.
- [Mixin](../mixin/): an alternative way to reuse behavior that keeps it inside the object's own class chain.
- [Replace Superclass with Delegate](../replace-superclass-with-delegate/): the refactoring from the `extends Map` version to the delegating version.
- [Replace Subclass with Delegate](../replace-subclass-with-delegate/): turns variations expressed as subclasses into delegates.
- [Middle Man](../middle-man/): the smell of delegation overdone.

## References and further reading

- Henry Lieberman, "Using Prototypical Objects to Implement Shared Behavior in Object-Oriented Systems", in *Proceedings of OOPSLA '86*, ACM, 1986. The paper that defined delegation as a language mechanism.
- David Ungar and Randall B. Smith, "Self: The Power of Simplicity", in *Proceedings of OOPSLA '87*, ACM, 1987. A prototype-based language built on delegation.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Chapter 1 discusses delegation and composition versus inheritance.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 18, "Favor composition over inheritance", with the forwarding wrapper example and the distinction from true delegation.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. "Replace Superclass with Delegate", "Replace Subclass with Delegate", "Hide Delegate", and "Remove Middle Man". <https://martinfowler.com/books/refactoring.html>
- MDN Web Docs, "Inheritance and the prototype chain". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain>
- Kotlin documentation, "Delegation". <https://kotlinlang.org/docs/delegation.html>
- Apple Developer Documentation, "UITableViewDelegate". <https://developer.apple.com/documentation/uikit/uitableviewdelegate>
- Wikipedia, "Delegation pattern". <https://en.wikipedia.org/wiki/Delegation_pattern>
