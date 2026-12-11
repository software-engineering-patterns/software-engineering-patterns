---
title: Feature Envy
slug: feature-envy
category: code-smells
kind: code-smell
summary: A function spends more time with another module's data than with its own, so it probably lives in the wrong place.
aliases: []
tags:
  - refactoring
  - coupling
  - encapsulation
  - object-oriented-design
related:
  - move-function
  - data-class
  - anemic-domain-model
  - tell-dont-ask
  - information-expert
  - insider-trading
  - message-chains
  - law-of-demeter
---

# Feature Envy

## Summary

Feature Envy is the smell of a function that is more interested in another module than in the one it lives in. It reads five fields from some other object, calls three of its getters, computes a result from them, and barely touches its own class. The function wants to live with the data it uses. The usual cure is simple: move it there, or extract the envious part and move that.

## Symptoms

- A method calls getters on one other object far more often than it uses `this`. Lines like `item.onHand - item.reserved` and `item.supplier.leadTimeDays` dominate the body.
- The method could be static, or a free function, without changing a line, because it never reads its own fields.
- The same calculation over another object's data appears in several callers, each slightly different, because the owning object never offered it.
- The other class is little more than fields with getters and setters, while the logic about those fields is spread through services and controllers. That class is a [Data Class](../data-class/), and Feature Envy is its natural companion.
- When the other class changes a field, you have to update methods in classes that should not care.
- Tests for the method build an elaborate instance of the other class and almost nothing of the class under test.

Tools can measure this. Research tools such as JDeodorant compute, for each method, how many members of each class it accesses and suggest a Move Method when a foreign class wins. You can apply the same count by eye.

## Why it hurts

The point of a module is to keep data and the behavior that depends on it together, behind a boundary, so that a change in one place does not ripple elsewhere. Feature Envy breaks that boundary.

- **It spreads knowledge of internals.** The envious method knows how another object is structured: which fields exist, how they combine, what they mean. Each such method is another place to update when that structure changes, which leads straight to [Shotgun Surgery](../shotgun-surgery/).
- **It duplicates logic.** When the owner does not offer "available quantity" as an operation, every client computes it, and the copies drift. One subtracts reserved stock, another forgets.
- **It weakens [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).** To support envious clients, the owner has to expose getters for everything, so it cannot enforce invariants or change representation freely.
- **It hides the domain.** "Does this item need reordering?" is a question about the item. When the answer lives in a `ReorderService`, someone reading `StockItem` cannot see what an item can do.
- **It hurts testing.** The rule can only be tested through the service that holds it, often with extra collaborators wired up, instead of by constructing a stock item and asking.

The guiding heuristic is the GRASP principle [Information Expert](../information-expert/): assign a responsibility to the class that has the information needed to fulfill it. A friendlier phrasing is [Tell, Don't Ask](../tell-dont-ask/): instead of asking an object for its data and deciding for it, tell it what you need and let it decide.

## Causes

- **Procedural habits in an object-oriented codebase.** Data lives in plain records, logic lives in services, and every service reaches into the records. This is the [Anemic Domain Model](../anemic-domain-model/) at scale.
- **Code written from the caller's point of view.** When you implement a feature in a controller or service, the quickest path is to read whatever fields you need right there. Nobody stops to ask whose behavior it is.
- **Ownership boundaries.** The developer could not or would not edit the other class, perhaps because it belongs to another team or is generated code, so they wrote the logic on their side.
- **Partially moved code.** A refactoring moved data to a new class but left the methods that use it behind.
- **Frameworks that encourage passive models.** Some persistence and serialization tools work best with plain data objects, nudging logic into services by default.

## Example

A warehouse system decides when to reorder stock. The decision is made in a service, but nearly everything it reads belongs to the stock item and its supplier.

```typescript
interface Supplier {
  name: string;
  leadTimeDays: number;
  minimumOrderQuantity: number;
}

class StockItem {
  constructor(
    public sku: string,
    public onHand: number,
    public reserved: number,
    public averageDailyDemand: number,
    public safetyStockDays: number,
    public supplier: Supplier,
  ) {}
}

class ReorderService {
  constructor(private readonly purchasing: PurchaseOrderGateway) {}

  async reviewStock(items: StockItem[]): Promise<void> {
    for (const item of items) {
      // Every line below is about the item, not about the service.
      const available = item.onHand - item.reserved;
      const coverDays = item.supplier.leadTimeDays + item.safetyStockDays;
      const reorderPoint = Math.ceil(item.averageDailyDemand * coverDays);
      if (available <= reorderPoint) {
        const shortfall = reorderPoint * 2 - available;
        const quantity = Math.max(shortfall, item.supplier.minimumOrderQuantity);
        await this.purchasing.submit({ sku: item.sku, supplier: item.supplier.name, quantity });
      }
    }
  }
}

interface PurchaseOrderGateway {
  submit(order: { sku: string; supplier: string; quantity: number }): Promise<void>;
}
```

Count the references: the loop body reads eight members of `item` and its supplier, and touches the service's own state exactly once, to call `this.purchasing`. That one line is the service's real job: deciding to place an order and sending it. The rest is item arithmetic that also shows up, in slightly different forms, on the stock dashboard and in the low-stock alert job.

The refactoring uses [Extract Function](../extract-function/) to isolate the envious calculations, then [Move Function](../move-function/) to put them on `StockItem`. The service keeps the part that is truly its own.

```typescript
class StockItem {
  constructor(
    readonly sku: string,
    private onHand: number,
    private reserved: number,
    private readonly averageDailyDemand: number,
    private readonly safetyStockDays: number,
    readonly supplier: Supplier,
  ) {}

  get available(): number {
    return this.onHand - this.reserved;
  }

  get reorderPoint(): number {
    const coverDays = this.supplier.leadTimeDays + this.safetyStockDays;
    return Math.ceil(this.averageDailyDemand * coverDays);
  }

  needsReorder(): boolean {
    return this.available <= this.reorderPoint;
  }

  suggestedOrderQuantity(): number {
    const shortfall = this.reorderPoint * 2 - this.available;
    return Math.max(shortfall, this.supplier.minimumOrderQuantity);
  }

  reserve(quantity: number): void {
    if (quantity > this.available) throw new Error(`Only ${this.available} of ${this.sku} available`);
    this.reserved += quantity;
  }
}

class ReorderService {
  constructor(private readonly purchasing: PurchaseOrderGateway) {}

  async reviewStock(items: StockItem[]): Promise<number> {
    const due = items.filter((item) => item.needsReorder());
    for (const item of due) {
      await this.purchasing.submit({
        sku: item.sku,
        supplier: item.supplier.name,
        quantity: item.suggestedOrderQuantity(),
      });
    }
    return due.length;
  }
}

// Usage
const acme: Supplier = { name: "Acme Fasteners", leadTimeDays: 5, minimumOrderQuantity: 500 };
const bolts = new StockItem("BOLT-M8-40", 320, 60, 40, 2, acme);
console.log(bolts.available, bolts.reorderPoint, bolts.needsReorder()); // 260 280 true

declare const gateway: PurchaseOrderGateway;
const ordered = await new ReorderService(gateway).reviewStock([bolts]);
console.log(`Placed ${ordered} purchase order(s)`);
```

Several things improved at once. The stock dashboard and alert job can call `item.available` and `item.needsReorder()` instead of recomputing them. `onHand` and `reserved` are now private, so `reserve` can enforce that you never reserve more than is available, an invariant that was impossible to guarantee while any service could assign fields. And the reorder rule can be unit tested with a single `StockItem`, no gateway required.

Notice what did not move. `suggestedOrderQuantity` uses the supplier's minimum order quantity, so you might ask whether it envies `Supplier`. It reads more from the item than from the supplier, so the item is the better home. Fowler's rule of thumb for split decisions: put the function with the module that holds most of the data it uses, and if that is unclear, extract smaller functions until each one has an obvious home.

## Refactorings that help

- [Move Function](../move-function/): the primary cure. Move the envious function to the class whose data it uses.
- [Extract Function](../extract-function/): when only part of a function is envious, extract that part first, then move it. This is the most common case in practice.
- [Move Field](../move-field/): sometimes the data is in the wrong place rather than the function. If a field is used mostly by another class's methods, move the field instead.
- [Hide Delegate](../hide-delegate/): when the envy reaches through a chain (`item.supplier.leadTimeDays`), let the nearer object offer the answer so callers stop navigating its structure.
- [Encapsulate Record](../encapsulate-record/): turn a bare data record into a class first, so that it has somewhere to put the behavior you move.

## When to use

These are the situations where tolerating the smell is a reasonable choice.

- You are deliberately separating behavior from data so that the behavior can vary independently. [Strategy](../strategy/) and [Visitor](../visitor/) both put logic outside the objects it operates on, on purpose. Fowler names these as legitimate exceptions: the point is to keep together the things that change together, and sometimes the algorithm changes more often than the data.
- The data object is a [Data Transfer Object](../data-transfer-object/) or an API payload that crosses a boundary. Such objects should stay free of behavior; mapping and validation code that reads them is expected to "envy" them.
- The data belongs to a module you cannot change, such as a third-party library or generated code. An extension function or a small adapter on your side is the practical answer.
- The code follows a functional style on purpose, with immutable records and pure functions grouped by module. Here a function that reads a record's fields is normal; the question becomes whether it lives in the module next to that record's type.
- Reporting or presentation code that reads many fields to format them. Formatting is the presenter's concern, and pushing it into the domain object would create [Divergent Change](../divergent-change/).

## When to not use

These are the situations where you should fix the smell rather than live with it.

- The same calculation over another object's data appears in two or more places, with variations.
- The other object has invariants (stock cannot go negative, an order total must match its lines) that clients can violate because they manipulate its fields directly.
- Changing a field on the other class forces edits in unrelated services.
- The envious logic is a core domain rule. Domain rules belong in the domain model, where readers look for them.
- You are already editing both classes for a feature, so moving the function costs little and the tests will catch mistakes.

## Related patterns

- [Data Class](../data-class/): the passive class whose data everyone envies. The two smells usually appear together and are fixed together.
- [Anemic Domain Model](../anemic-domain-model/): the architecture-level anti-pattern where Feature Envy is the norm across a whole domain layer.
- [Tell, Don't Ask](../tell-dont-ask/) and [Information Expert](../information-expert/): the design guidance that prevents the smell.
- [Insider Trading](../insider-trading/): two modules exchanging too much private knowledge in both directions. Feature Envy is one-way interest; Insider Trading is mutual.
- [Message Chains](../message-chains/) and the [Law of Demeter](../law-of-demeter/): navigating deep object graphs is often a symptom of envy for an object several hops away.
- [Move Function](../move-function/): the refactoring that resolves most cases.

## References and further reading

- Martin Fowler, with contributions by Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code". <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, with Kent Beck, John Brant, William Opdyke, and Don Roberts, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999.
- Martin Fowler, "Move Function", refactoring catalog. <https://refactoring.com/catalog/moveFunction.html>
- Martin Fowler, "TellDontAsk", martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Craig Larman, *Applying UML and Patterns*, 3rd edition, Prentice Hall, 2004. Introduces the GRASP patterns, including Information Expert.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Strategy and Visitor, the deliberate exceptions.
- Nikolaos Tsantalis and Alexander Chatzigeorgiou, "Identification of Move Method Refactoring Opportunities", *IEEE Transactions on Software Engineering*, 35(3), 2009. <https://doi.org/10.1109/TSE.2009.1> The research behind JDeodorant's Feature Envy detection.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
