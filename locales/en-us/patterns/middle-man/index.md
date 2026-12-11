---
title: Middle Man
slug: middle-man
category: code-smells
kind: code-smell
summary: A class whose methods mostly forward calls to another object, adding a layer to read and maintain without adding behavior.
aliases: []
tags:
  - refactoring
  - delegation
  - encapsulation
  - indirection
related:
  - remove-middle-man
  - hide-delegate
  - message-chains
  - lazy-element
  - facade
  - proxy
  - delegation
  - inline-function
---

# Middle Man

## Summary

[Encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) often involves delegation: an object hides its collaborators and handles requests on their behalf. Middle Man is what happens when that goes too far, and a class's interface consists mostly of methods that pass the call straight to another object. Martin Fowler and Kent Beck describe the smell in *Refactoring*: if half a class's methods delegate, it is time to talk to the object that really knows what is going on. The usual fix is [Remove Middle Man](../remove-middle-man/), letting clients call the delegate directly, and moving any real behavior to where it belongs.

## Symptoms

- Most public methods of a class are one-liners of the form `return this.delegate.sameName(...args)`, with identical or nearly identical signatures.
- Adding a feature to the delegate always requires adding a matching forwarding method to the wrapper, in the same pull request.
- The wrapper has no state of its own except the reference to its delegate.
- Tests for the wrapper mock the delegate and assert that each call was forwarded, which tests the plumbing rather than any behavior.
- Code review discussions about "which layer should this go in" happen regularly, and the answer is usually "the one below".
- Names such as `Manager`, `Handler`, or `Service` on a class that manages, handles, or serves nothing itself.

## Why it hurts

**Every feature costs twice.** Each new capability of the real object needs a matching method on the middle man, plus its test, plus its documentation. The forwarding layer becomes a toll booth on every change and a frequent source of [Shotgun Surgery](../shotgun-surgery/).

**It hides where behavior lives.** A reader who wants to know what `inventory.reserve()` does opens the wrapper, finds a forward, and opens the next file. John Ousterhout calls these "pass-through methods" in *A Philosophy of Software Design*: they make classes shallower, because they add interface without adding functionality.

**It drifts out of sync.** Forwarding methods rarely stay perfectly aligned with the delegate. One gets a default argument the other lacks, or swallows an error the delegate reports, and the two interfaces diverge in ways nobody intended.

**It invites misplaced logic.** Because the layer exists, people put things in it: a little validation here, a conversion there. Soon the "real" rules are split across two classes, and neither is complete.

## Causes

- **Over-correcting for Message Chains.** Applying [Hide Delegate](../hide-delegate/) to every chain adds a forwarding method each time. One at a time each is reasonable; together they make the server class a middle man. Fowler presents Hide Delegate and Remove Middle Man as inverses for exactly this reason: the right amount of hiding changes as a system evolves.
- **Layered-architecture templates.** A rule that every controller must call a service, and every service must call a repository, creates service classes with no work to do when an operation is pure data access.
- **Behavior moved out, shell left behind.** The class once had logic; refactoring moved it to the delegate, and the forwarding methods stayed for compatibility.
- **Imagined future needs.** "We might want to add caching or validation here later." When later never comes, this overlaps with [Speculative Generality](../speculative-generality/).
- **Delegation used to emulate inheritance.** A class wraps another to reuse its interface and forwards nearly everything, without the wrapper ever adding or changing behavior.

## Example

A warehouse system has a `StockLedger` that records stock levels and reservations. An `InventoryService` sits in front of it, because the architecture template says controllers call services.

```typescript
interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
}

interface StockLedger {
  level(sku: string, warehouseId: string): Promise<StockLevel | undefined>;
  reserve(sku: string, warehouseId: string, quantity: number, orderId: string): Promise<void>;
  release(orderId: string): Promise<void>;
  receive(sku: string, warehouseId: string, quantity: number): Promise<void>;
}

class InventoryService {
  constructor(private readonly ledger: StockLedger) {}

  getLevel(sku: string, warehouseId: string): Promise<StockLevel | undefined> {
    return this.ledger.level(sku, warehouseId);
  }

  reserve(sku: string, warehouseId: string, quantity: number, orderId: string): Promise<void> {
    return this.ledger.reserve(sku, warehouseId, quantity, orderId);
  }

  release(orderId: string): Promise<void> {
    return this.ledger.release(orderId);
  }

  receive(sku: string, warehouseId: string, quantity: number): Promise<void> {
    return this.ledger.receive(sku, warehouseId, quantity);
  }

  // The only method with behavior of its own.
  async available(sku: string, warehouseId: string): Promise<number> {
    const level = await this.ledger.level(sku, warehouseId);
    return level ? level.onHand - level.reserved : 0;
  }
}
```

Four of five methods forward without change. When the ledger gains a `transfer` operation next sprint, someone will add `InventoryService.transfer` too, with a test that checks the forward happened.

[Remove Middle Man](../remove-middle-man/) lets clients use the ledger directly. The one piece of real behavior, the availability rule, moves next to the data it computes from, here as a function over `StockLevel` (it could equally become a ledger method with [Move Function](../move-function/)):

```typescript
export function availableUnits(level: StockLevel | undefined): number {
  return level ? Math.max(0, level.onHand - level.reserved) : 0;
}

export class OutOfStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Only ${available} of ${sku} available, ${requested} requested`);
    this.name = "OutOfStockError";
  }
}

interface OrderLine {
  sku: string;
  quantity: number;
}

interface Order {
  id: string;
  warehouseId: string;
  lines: OrderLine[];
}

export async function reserveStockForOrder(ledger: StockLedger, order: Order): Promise<void> {
  for (const line of order.lines) {
    const available = availableUnits(await ledger.level(line.sku, order.warehouseId));
    if (available < line.quantity) {
      throw new OutOfStockError(line.sku, line.quantity, available);
    }
  }
  for (const line of order.lines) {
    await ledger.reserve(line.sku, order.warehouseId, line.quantity, order.id);
  }
}
```

The checkout code now depends on one interface instead of two, adding `transfer` to the ledger needs no wrapper change, and `reserveStockForOrder` is a function with real logic worth testing. (A production version would make the check and the reservation atomic inside the ledger; the split here keeps the example short.)

If, later, you need cross-cutting behavior around every ledger call, such as metrics or retries, add a wrapper *then*, and it will not be a middle man: it will be a [Decorator](../decorator/) or [Proxy](../proxy/) that does something on every call.

## Refactorings that help

- [Remove Middle Man](../remove-middle-man/): expose the delegate (or pass it to clients directly) and replace forwarding calls with direct calls. This is the inverse of [Hide Delegate](../hide-delegate/).
- [Inline Function](../inline-function/): when only a few methods are pure forwards, inline those into their callers and keep the rest of the class.
- [Move Function](../move-function/): relocate the few methods with real behavior to the delegate or to the data they use before removing the wrapper.
- [Replace Superclass with Delegate](../replace-superclass-with-delegate/) and [Replace Subclass with Delegate](../replace-subclass-with-delegate/): Fowler suggests these when the middle man also carries some behavior, so you can fold it into the real object cleanly.
- [Inline Class](../inline-class/): when the middle man and its delegate are both small, merge them into one class.

## When to use

A forwarding layer is a reasonable, deliberate choice when it adds something, even if many of its methods look like plain forwards:

- It is a [Facade](../facade/) that gives a simpler interface over several collaborators, so clients do not have to coordinate them.
- It is an [Anti-Corruption Layer](../anti-corruption-layer/) or [Adapter](../adapter/) that translates between your model and an external one; the translation is the behavior.
- It is a [Proxy](../proxy/) or [Decorator](../decorator/) that adds access control, caching, logging, retries, or lazy loading on every call.
- It is a module boundary that hides the delegate on purpose, so that a different team or package can change it without breaking you. Here, forwarding is the price of [information hiding](../information-hiding/).
- It hides a delegate you are actively replacing, as with [Branch by Abstraction](../branch-by-abstraction/) during a migration.

## When to not use

Remove the middle man rather than tolerating it when:

- Half or more of its methods forward unchanged, and the class adds no translation, policy, or coordination.
- Every change to the delegate requires a matching change to the wrapper.
- Its existence is justified only by a layering rule or by "we might add something here later".
- Its tests only verify that calls are forwarded.
- Logic has started to leak into it, splitting one responsibility across two classes.

## Related patterns

- [Remove Middle Man](../remove-middle-man/): the refactoring that removes the smell.
- [Hide Delegate](../hide-delegate/) and [Message Chains](../message-chains/): the opposite pressure. Too little hiding gives message chains; too much gives a middle man. Move between them as the design changes.
- [Lazy Element](../lazy-element/): a middle man is a specific kind of lazy element whose only job is forwarding.
- [Delegation](../delegation/): the mechanism behind both good wrappers and this smell; the difference is whether the delegating object adds anything.
- [Facade](../facade/), [Proxy](../proxy/), [Decorator](../decorator/), [Adapter](../adapter/): wrapper patterns that look like middle men but each add a clear responsibility.
- [Inline Function](../inline-function/): the small-scale fix when only some forwards are pointless.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Remove Middle Man", Refactoring catalog. <https://refactoring.com/catalog/removeMiddleMan.html>
- Martin Fowler, "Hide Delegate", Refactoring catalog. <https://refactoring.com/catalog/hideDelegate.html>
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018, chapter 7, "Different Layer, Different Abstraction", on pass-through methods.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Defines Facade, Proxy, Decorator, and Adapter, the legitimate forwarding structures.
- Mika Mäntylä, Jari Vanhanen, and Casper Lassenius, "A Taxonomy and an Initial Empirical Study of Bad Smells in Code", Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003. Groups Middle Man with Message Chains among the "couplers".
- Wikipedia, "Delegation pattern". <https://en.wikipedia.org/wiki/Delegation_pattern>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
