---
title: Remove Middle Man
slug: remove-middle-man
category: refactorings
kind: refactoring
summary: When a class spends most of its interface forwarding calls to another object, give clients the delegate and let them call it directly, deleting the forwarding methods.
aliases: []
tags:
  - refactoring
  - encapsulation
  - delegation
  - simplification
related:
  - hide-delegate
  - middle-man
  - message-chains
  - law-of-demeter
  - inline-class
  - inline-function
  - proxy
  - delegation
---

# Remove Middle Man

## Summary

Remove Middle Man deletes delegating methods from a class and exposes the object they delegate to, so clients call it directly. It is the inverse of [Hide Delegate](../hide-delegate/). You reach for it when hiding the delegate has gone too far: the server class has turned into a long list of one-line forwarding methods, every new feature on the delegate requires another forwarding method on the server, and the server adds no meaning of its own. That situation is the [Middle Man](../middle-man/) code smell.

## Motivation

Hide Delegate is a good refactoring with a cost that grows quietly. Each delegating method is cheap to write. But every time the delegate gains a feature that clients want, someone has to add a matching method to the server. After a year, the server's interface is half a copy of the delegate's interface, and the server's own responsibilities are hard to find among the pass-throughs.

That is when the encapsulation stops paying for itself. The point of hiding a delegate was to protect clients from changes in structure. But if clients need nearly everything the delegate offers, they already depend on its full interface, only through a proxy that must be kept in sync by hand. The forwarding layer has become a [Lazy Element](../lazy-element/) on the server's side: code that exists to exist.

Fowler is relaxed about the back-and-forth. In *Refactoring* he notes that it is hard to know in advance how much hiding is the right amount, and that you do not have to: Hide Delegate and Remove Middle Man let you adjust as the system changes. The [Law of Demeter](../law-of-demeter/) is a useful guide, and Fowler has said he would prefer it were called the "occasionally useful suggestion of Demeter", because applying it mechanically produces exactly the bloated middle men this refactoring removes.

Signs that a class has become a middle man:

- **Most of its public methods are one-line forwards** to the same field.
- **Adding a feature to the delegate routinely means adding a method to the server** too, with no other change.
- **The forwarding method names carry a prefix** that names the delegate (`supplierEmail`, `supplierPhone`, `supplierLeadTimeDays`). The prefix is the delegate, trying to get out.
- **Reviewers cannot answer "what does this class do?"** without listing what the other class does.

Removing the middle man does not mean removing all delegation. A typical outcome is mixed: clients get direct access to the delegate for its ordinary features, while the server keeps a small number of delegating methods where it adds a rule, a default, or a translation. The goal is that every remaining forwarding method is there for a reason you can state.

## Mechanics

1. **Create a getter for the delegate** on the server, if one does not already exist.
2. **For each client use of a delegating method, replace it with a call through the getter** (`item.supplierEmail` becomes `item.supplier.email`). Test after each change, or after a batch in one module.
3. **Remove the delegating method once no client uses it.** In TypeScript, deleting the method and compiling lists every remaining caller. Editors with "inline" support for methods can do steps 2 and 3 together: this is [Inline Function](../inline-function/) applied to each forwarding method.
4. **Keep the delegating methods that add behavior.** Anything that does more than forward, such as choosing between two sources or applying a default, stays on the server, and may deserve a better name now that it stands out.

## Example

A warehouse management system tracks stocked items. Each item has a supplier. Years of Hide Delegate, applied conscientiously, produced this:

```typescript
export class Supplier {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly phone: string,
    readonly leadTimeDays: number,
    readonly minimumOrderUnits: number,
    readonly currency: string,
    readonly paymentTermsDays: number,
  ) {}
}

export class InventoryItem {
  constructor(
    readonly sku: string,
    readonly description: string,
    public onHand: number,
    readonly reorderPoint: number,
    private readonly supplier: Supplier,
    private readonly leadTimeOverrideDays?: number,
  ) {}

  get supplierId(): string { return this.supplier.id; }
  get supplierName(): string { return this.supplier.name; }
  get supplierEmail(): string { return this.supplier.email; }
  get supplierPhone(): string { return this.supplier.phone; }
  get supplierMinimumOrderUnits(): number { return this.supplier.minimumOrderUnits; }
  get supplierCurrency(): string { return this.supplier.currency; }
  get supplierPaymentTermsDays(): number { return this.supplier.paymentTermsDays; }

  get leadTimeDays(): number {
    return this.leadTimeOverrideDays ?? this.supplier.leadTimeDays;
  }

  needsReorder(): boolean {
    return this.onHand <= this.reorderPoint;
  }
}
```

The purchasing module builds purchase orders, so it needs nearly everything about the supplier:

```typescript
// purchasing.ts
export interface PurchaseOrderDraft {
  supplierId: string;
  sendTo: string;
  currency: string;
  paymentTermsDays: number;
  lines: { sku: string; units: number }[];
  expectedBy: Date;
}

export function draftPurchaseOrder(item: InventoryItem, today: Date): PurchaseOrderDraft {
  const units = Math.max(item.reorderPoint * 2 - item.onHand, item.supplierMinimumOrderUnits);
  const expectedBy = new Date(today);
  expectedBy.setDate(expectedBy.getDate() + item.leadTimeDays);
  return {
    supplierId: item.supplierId,
    sendTo: item.supplierEmail,
    currency: item.supplierCurrency,
    paymentTermsDays: item.supplierPaymentTermsDays,
    lines: [{ sku: item.sku, units }],
    expectedBy,
  };
}
```

Last sprint a developer added a `preferredOrderingChannel` field to `Supplier` and had to add `supplierPreferredOrderingChannel` to `InventoryItem` as well, with no other change to the class. That was the moment to notice that `InventoryItem` is a middle man for supplier data.

**Step 1: expose the delegate.** Here that only requires dropping `private` from the constructor parameter. `Supplier` is immutable, so handing it out is safe.

**Steps 2 and 3: move clients to the delegate and delete the forwards.**

**Step 4: keep the one that earns its place.** `leadTimeDays` is not a pure forward: it applies a per-item override. Clients should not have to know about that rule, so it stays on `InventoryItem`, now clearly visible as the one supplier-related method with a reason to be there.

```typescript
export class InventoryItem {
  constructor(
    readonly sku: string,
    readonly description: string,
    public onHand: number,
    readonly reorderPoint: number,
    readonly supplier: Supplier,
    private readonly leadTimeOverrideDays?: number,
  ) {}

  get leadTimeDays(): number {
    return this.leadTimeOverrideDays ?? this.supplier.leadTimeDays;
  }

  needsReorder(): boolean {
    return this.onHand <= this.reorderPoint;
  }
}

// purchasing.ts
export function draftPurchaseOrder(item: InventoryItem, today: Date): PurchaseOrderDraft {
  const { supplier } = item;
  const units = Math.max(item.reorderPoint * 2 - item.onHand, supplier.minimumOrderUnits);
  const expectedBy = new Date(today);
  expectedBy.setDate(expectedBy.getDate() + item.leadTimeDays);
  return {
    supplierId: supplier.id,
    sendTo: supplier.email,
    currency: supplier.currency,
    paymentTermsDays: supplier.paymentTermsDays,
    lines: [{ sku: item.sku, units }],
    expectedBy,
  };
}

// usage
const acmePaper = new Supplier("SUP-17", "Acme Paper Co.", "orders@acmepaper.example",
  "+1-555-0142", 10, 500, "USD", 30);
const item = new InventoryItem("PAP-A4-80", "A4 copy paper, 80 gsm", 120, 400, acmePaper, 7);

if (item.needsReorder()) {
  const po = draftPurchaseOrder(item, new Date(2026, 11, 1));
  console.log(po.sendTo, po.lines[0].units, po.expectedBy.toDateString());
  // orders@acmepaper.example 680 Tue Dec 08 2026
}
```

`InventoryItem` lost seven methods and now reads as what it is: stock levels, reorder rules, and the one supplier-derived value that depends on the item. New supplier fields reach purchasing without touching inventory code. The cost is that `purchasing.ts` now knows that items have suppliers, which it always effectively knew; the chain `item.supplier.email` reflects a real relationship in the domain.

## When to use

- **When most of a class's interface is forwarding to one delegate.** The class is a [Middle Man](../middle-man/), and clients would be simpler talking to the delegate.
- **When every change to the delegate forces a matching change to the server.** That synchronization work is the cost of hiding without the benefit.
- **When clients need the delegate's full interface anyway.** If a module uses seven of eight delegate features through forwards, it depends on the delegate; make that dependency honest.
- **When forwarding obscures the server's own responsibilities.** Removing pass-throughs lets readers see what the class actually does.
- **After the reason for hiding has gone.** Perhaps the delegate was once likely to be replaced or restructured, and that has since settled. The protective layer is no longer needed.

## When to not use

- **When the forwarding is the point.** A [Proxy](../proxy/), [Decorator](../decorator/), or [Adapter](../adapter/) delegates by design: to control access, add behavior, or translate an interface. Each forward does something, even if it is only a hook for logging or lazy loading. That is not a middle man.
- **When the forwarding methods add a rule.** A method that picks a default, applies an override, or merges two sources is real behavior. Keep it on the server, as with `leadTimeDays` above.
- **When the delegate is volatile.** If the structure behind the server is about to change, exposing it invites [Message Chains](../message-chains/) and [Shotgun Surgery](../shotgun-surgery/) later. Hide Delegate exists for that case.
- **At a module or service boundary.** If the server is the public API of a package and the delegate is internal, exposing the delegate leaks implementation details to consumers you cannot update. A [Facade](../facade/) over a subsystem should keep its forwards.
- **When only a few methods forward.** Two or three delegating methods on a class with plenty of its own behavior are not a smell. Leave them.

## Inverse refactoring

[Hide Delegate](../hide-delegate/) is the exact inverse. It adds a forwarding method so clients stop navigating through the server to the delegate. Expect to move in both directions over the life of a codebase, adjusting the amount of hiding as you learn which structures are stable and which are not. If, after removing the middle man, the server has almost nothing left of its own, consider [Inline Class](../inline-class/) to fold it into its delegate or its clients entirely.

## Related patterns

- [Hide Delegate](../hide-delegate/): the inverse, which adds the forwarding this refactoring removes.
- [Middle Man](../middle-man/): the code smell this refactoring cures.
- [Message Chains](../message-chains/): the opposite smell; removing too much hiding brings it back.
- [Law of Demeter](../law-of-demeter/): the principle behind hiding delegates, best applied with judgment rather than mechanically.
- [Inline Function](../inline-function/): the mechanical step applied to each forwarding method.
- [Inline Class](../inline-class/): the next step when a class is nothing but a middle man.
- [Proxy](../proxy/): a pattern that forwards deliberately and should not be mistaken for a middle man.
- [Delegation](../delegation/): the mechanism at work in both this refactoring and its inverse.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 7, "Encapsulation", presents Remove Middle Man immediately after Hide Delegate. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Remove Middle Man", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/removeMiddleMan.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry, in the "Moving Features Between Objects" chapter, and the Middle Man smell in chapter 3.
- Karl J. Lieberherr and Ian M. Holland, "Assuring Good Style for Object-Oriented Programs", *IEEE Software*, volume 6, issue 5, 1989. The Law of Demeter, whose overzealous application produces middle men.
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. Discusses the trade-off between Demeter-style decoupling and the overhead of many small wrapper methods.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Proxy, Decorator, and Adapter, the patterns where forwarding is intentional.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. The discussion of pass-through methods as a sign of shallow, poorly divided classes.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Exercises on Middle Man and Message Chains.
- Wikipedia, "Delegation pattern". <https://en.wikipedia.org/wiki/Delegation_pattern>
