---
title: Refused Bequest
slug: refused-bequest
category: code-smells
kind: code-smell
summary: A subclass inherits methods or data it does not want, ignoring them, overriding them to do nothing, or throwing, which signals a hierarchy that does not fit.
aliases: []
tags:
  - inheritance
  - polymorphism
  - refactoring
  - code-quality
related:
  - liskov-substitution-principle
  - composition-over-inheritance
  - push-down-method
  - push-down-field
  - replace-superclass-with-delegate
  - replace-subclass-with-delegate
  - interface-segregation-principle
  - yo-yo-problem
---

# Refused Bequest

## Summary

[Inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) is a bequest: a subclass receives every method and field of its parent. Refused Bequest is what you smell when a subclass does not want part of what it received. It leaves inherited fields unused, overrides inherited methods with empty bodies, or throws "not supported" from them. Fowler and Beck note in *Refactoring* that the mild form, a subclass that ignores some inherited implementation, is common and often harmless. The strong form is when a subclass refuses the parent's *interface*: callers holding a reference to the parent type can no longer trust that a method will work. That breaks the [Liskov substitution principle](https://en.wikipedia.org/wiki/Liskov_substitution_principle) and must be fixed.

## Symptoms

- Overrides that throw: `throw new Error("Not supported")`, `throw new UnsupportedOperationError()`.
- Overrides with empty bodies, or ones that return a dummy value (`return 0`, `return []`) just to satisfy the parent.
- Inherited fields that are never read or written in the subclass, or are set to placeholders in its constructor.
- Callers that check the concrete type before calling a method: `if (!(method instanceof GiftCard)) method.refund(...)`.
- A subclass that uses only one or two helper methods from a large parent, as if it inherited for code reuse rather than because it is a kind of the parent.
- Documentation on the parent with exceptions: "all payment methods can be refunded, except gift cards".
- Tests for the parent's contract that have to be skipped for one subclass.

## Why it hurts

A class hierarchy makes a promise: anything you can do with the parent, you can do with any child. Code that accepts the parent type relies on that promise without looking at which subclass it was given. When a subclass refuses part of the bequest, the promise becomes false, and the failure shows up at run time in code that did nothing wrong, often far from the subclass.

The usual reaction is defensive: callers add `instanceof` checks, and you now have [Repeated Switches](../repeated-switches/) on type, which polymorphism was supposed to remove. Every new subclass forces a review of every such check.

Even the mild form has costs. Unused inherited fields confuse readers ("does a digital product have a weight?"), bloat objects, and invite misuse. Parents that are shaped by the union of every subclass's needs grow until they are hard to change, and each change to the parent risks breaking subclasses that were only borrowing code. Readers bounce up and down the hierarchy to work out which behavior applies, the [Yo-yo Problem](../yo-yo-problem/).

## Causes

- **Inheritance for code reuse.** A class extends another to get a few useful methods, without being a true subtype. The classic example from the Java standard library is `java.util.Stack` extending `Vector`, which hands a stack every list operation, including insertion in the middle.
- **A generalization that was premature.** The parent was designed around the first two subclasses; the third does not fit, but extending was the fastest way to ship.
- **Real-world taxonomy over behavior.** "A gift card is a payment method" is true in conversation. Whether it supports every operation of your `PaymentMethod` class is a different question.
- **Fat base classes.** A parent with many responsibilities guarantees that some subclasses will not want all of them.

## Example

A checkout system models payment methods with a base class. Cards came first, so the base class supports everything a card supports.

```typescript
export abstract class PaymentMethod {
  constructor(readonly customerId: string) {}

  abstract authorize(amountCents: number): Promise<string>; // returns an authorization ID
  abstract capture(authorizationId: string): Promise<void>;
  abstract refund(authorizationId: string, amountCents: number): Promise<void>;
  abstract saveForFutureUse(): Promise<void>;
}

export class CardPayment extends PaymentMethod {
  constructor(customerId: string, private readonly token: string) { super(customerId); }

  async authorize(amountCents: number) { return gateway.authorize(this.token, amountCents); }
  async capture(id: string) { await gateway.capture(id); }
  async refund(id: string, amountCents: number) { await gateway.refund(id, amountCents); }
  async saveForFutureUse() { await vault.store(this.customerId, this.token); }
}

export class GiftCardPayment extends PaymentMethod {
  constructor(customerId: string, private readonly code: string) { super(customerId); }

  async authorize(amountCents: number) { return giftCards.hold(this.code, amountCents); }
  async capture(id: string) { await giftCards.redeem(id); }
  async refund(): Promise<void> {
    throw new Error("Gift card payments cannot be refunded; issue store credit instead");
  }
  async saveForFutureUse(): Promise<void> {
    // Gift cards are single-use; silently do nothing.
  }
}

// A caller written against the base class.
export async function cancelOrder(payment: PaymentMethod, authorizationId: string, amountCents: number) {
  await payment.refund(authorizationId, amountCents); // throws for gift cards
}

declare const gateway: {
  authorize(token: string, cents: number): Promise<string>;
  capture(id: string): Promise<void>;
  refund(id: string, cents: number): Promise<void>;
};
declare const vault: { store(customerId: string, token: string): Promise<void> };
declare const giftCards: { hold(code: string, cents: number): Promise<string>; redeem(id: string): Promise<void> };
```

`GiftCardPayment` refuses two parts of its bequest: one loudly (`refund` throws) and one quietly (`saveForFutureUse` does nothing, so a "remember this payment method" checkbox appears to work and does not). `cancelOrder` compiles, passes review, and fails in production on the first canceled gift-card order.

The fix is to make the types tell the truth. The base contract keeps only what every payment method supports. Optional capabilities become separate interfaces that a class implements only if it really has them, in the spirit of the [Interface Segregation Principle](../interface-segregation-principle/). Callers that need a capability ask for it in their parameter types, or check for it once and take an explicit alternative path.

```typescript
export interface PaymentMethod {
  readonly customerId: string;
  authorize(amountCents: number): Promise<string>;
  capture(authorizationId: string): Promise<void>;
}

export interface Refundable {
  refund(authorizationId: string, amountCents: number): Promise<void>;
}

export interface Storable {
  saveForFutureUse(): Promise<void>;
}

export class CardPayment implements PaymentMethod, Refundable, Storable {
  constructor(readonly customerId: string, private readonly token: string) {}
  async authorize(amountCents: number) { return gateway.authorize(this.token, amountCents); }
  async capture(id: string) { await gateway.capture(id); }
  async refund(id: string, amountCents: number) { await gateway.refund(id, amountCents); }
  async saveForFutureUse() { await vault.store(this.customerId, this.token); }
}

export class GiftCardPayment implements PaymentMethod {
  constructor(readonly customerId: string, private readonly code: string) {}
  async authorize(amountCents: number) { return giftCards.hold(this.code, amountCents); }
  async capture(id: string) { await giftCards.redeem(id); }
}

const isRefundable = (p: PaymentMethod): p is PaymentMethod & Refundable =>
  typeof (p as Partial<Refundable>).refund === "function";

export async function cancelOrder(payment: PaymentMethod, authorizationId: string, amountCents: number) {
  if (isRefundable(payment)) {
    await payment.refund(authorizationId, amountCents);
  } else {
    await storeCredit.issue(payment.customerId, amountCents); // the business rule, made explicit
  }
}

declare const gateway: {
  authorize(token: string, cents: number): Promise<string>;
  capture(id: string): Promise<void>;
  refund(id: string, cents: number): Promise<void>;
};
declare const vault: { store(customerId: string, token: string): Promise<void> };
declare const giftCards: { hold(code: string, cents: number): Promise<string>; redeem(id: string): Promise<void> };
declare const storeCredit: { issue(customerId: string, cents: number): Promise<void> };
```

There is still one type check in `cancelOrder`, but it is a different kind of check. It asks about a declared capability, the compiler knows what each branch may call, and the "gift cards get store credit" rule now lives in code instead of in an error message. The checkout UI can likewise offer "save this payment method" only for a `Storable`.

The second common form is inheritance for reuse. Suppose an append-only audit log was written as `class AuditLog extends Array<AuditEntry>` to get iteration and `filter` for free. It also inherits `splice`, `pop`, and index assignment, which make "append-only" a wish. [Replace Superclass with Delegate](../replace-superclass-with-delegate/) fixes it: hold a private array, expose `append` and a read-only iterator, and forward only the operations the log should have.

## Refactorings that help

- [Push Down Method](../push-down-method/) and [Push Down Field](../push-down-field/): the traditional fix for the mild form. Move what only some subclasses use into those subclasses, or into a new sibling, so the parent holds only what is common.
- [Replace Superclass with Delegate](../replace-superclass-with-delegate/): when the subclass inherited for reuse and does not support the parent's interface, hold the former parent as a field and forward only what you need.
- [Replace Subclass with Delegate](../replace-subclass-with-delegate/): when the varying behavior is better modeled as a pluggable part than as a subclass.
- [Extract Superclass](../extract-superclass/): introduce a smaller common parent (or interface) that every subclass can honor fully.
- [Collapse Hierarchy](../collapse-hierarchy/): when a subclass refuses so much that it barely differs from, or barely belongs with, its parent.

## When to use

Tolerating a refused bequest is reasonable when:

- The subclass only ignores some inherited *implementation* (a helper it never calls, a protected field it does not need) and fully honors the parent's public interface. Fowler and Beck say this mild form is often not worth fixing.
- The parent comes from a framework you cannot change, and the framework requires you to extend it while leaving most hooks as no-ops (lifecycle methods on UI components, for example).
- The refused method is documented as optional in the parent's contract, and every caller already handles the "not supported" result by design (Java's collection interfaces take this approach with optional operations).
- The hierarchy is internal, small, and about to be replaced.

## When to not use

Fix the hierarchy when:

- An override throws or silently does nothing for an operation that callers of the parent type expect to work.
- Callers have started checking concrete subclass types before calling inherited methods.
- A subclass inherited mainly to reuse code and exposes parent operations that would corrupt its own invariants.
- Contract tests written for the parent have to be skipped or special-cased for a subclass.

## Related patterns

- [Liskov Substitution Principle](../liskov-substitution-principle/): the principle that the strong form of this smell violates.
- [Composition over Inheritance](../composition-over-inheritance/): the design guideline behind most of the fixes.
- [Interface Segregation Principle](../interface-segregation-principle/): small, capability-specific interfaces mean nobody has to refuse anything.
- [Alternative Classes with Different Interfaces](../alternative-classes-with-different-interfaces/): the opposite problem, where classes that should share an interface do not.
- [Yo-yo Problem](../yo-yo-problem/): the reading difficulty of deep hierarchies, often made worse by partial overrides.
- [Parallel Inheritance Hierarchies](../parallel-inheritance-hierarchies/): another sign that inheritance is carrying a design it does not fit.
- [Template Method](../template-method/): a legitimate pattern where subclasses may leave optional hook methods empty by design.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (written with Kent Beck), and chapter 12, "Dealing with Inheritance". <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, online catalog of refactorings, "Replace Superclass with Delegate". <https://refactoring.com/catalog/replaceSuperclassWithDelegate.html>
- Barbara Liskov and Jeannette Wing, "A Behavioral Notion of Subtyping", *ACM Transactions on Programming Languages and Systems*, 16(6), 1994. <https://doi.org/10.1145/197320.197383>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The source of "favor object composition over class inheritance".
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018, "Favor composition over inheritance".
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Liskov and interface segregation principles.
- Oracle, Java SE API documentation, "Class Stack". <https://docs.oracle.com/javase/8/docs/api/java/util/Stack.html>
- Wikipedia, "Liskov substitution principle". <https://en.wikipedia.org/wiki/Liskov_substitution_principle>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
