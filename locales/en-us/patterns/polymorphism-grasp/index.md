---
title: Polymorphism
slug: polymorphism-grasp
category: grasp
kind: pattern
summary: When behavior varies by type, give each type its own implementation of a shared operation instead of testing the type with conditionals.
aliases: []
tags:
  - grasp
  - polymorphism
  - responsibility-assignment
  - conditionals
related:
  - strategy
  - state
  - protected-variations
  - replace-conditional-with-polymorphism
  - repeated-switches
  - open-closed-principle
  - algebraic-data-type
  - liskov-substitution-principle
---

# Polymorphism

## Summary

Polymorphism, as a GRASP (General Responsibility Assignment Software Patterns) principle, tells you where behavior should live when it differs by type: on the types themselves, behind one operation they all implement. Instead of code that asks "what kind of thing is this?" and branches, each kind of thing answers for itself. Adding a new kind then means adding a new type, not hunting down every `switch` that knows the old list.

## Intent

Handle alternatives that vary by type, and create pluggable components, by assigning the varying behavior to the types for which it varies, using operations with the same signature. Callers then depend on the shared operation and never on the list of types.

Larman borrowed the name from the language feature, which can be confusing. This entry is about a design decision (where to put behavior that varies by type), while [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) in the programming-language sense is the mechanism that makes the decision work.

## Problem

An online store sells three kinds of products: physical goods shipped from a warehouse, digital downloads, and gift cards delivered by email. The fulfillment code started with physical goods only, and every new kind was added with a type check:

```typescript
function fulfill(line: OrderLine) {
  if (line.kind === "physical") warehouse.reserve(line.sku, line.quantity);
  else if (line.kind === "digital") licenses.issue(line.sku, line.customerId);
  else if (line.kind === "giftCard") giftCards.issue(line.amountCents, line.recipientEmail!);
}

function isReturnable(line: OrderLine, deliveredDaysAgo: number) {
  if (line.kind === "physical") return deliveredDaysAgo <= 30;
  if (line.kind === "digital") return false;
  if (line.kind === "giftCard") return false;
}

function shippingWeightGrams(line: OrderLine) {
  return line.kind === "physical" ? line.weightGrams! * line.quantity : 0;
}
```

The same type test appears in fulfillment, returns, shipping, tax, and the confirmation email: the [Repeated Switches](../repeated-switches/) smell. `OrderLine` has optional fields that make sense for only one kind (`weightGrams`, `recipientEmail`), guarded by non-null assertions that lie to the compiler. When the business adds subscriptions, someone updates four of the five switches. The fifth silently returns `undefined` from `isReturnable`, which is falsy, and nobody notices until a customer complains.

## Context and forces

- **Behavior genuinely differs by kind.** Shipping, returning, and fulfilling a gift card are not variations of a parameter; they are different procedures.
- **New kinds keep arriving.** Subscriptions, bundles, and rentals are on the roadmap.
- **Conditionals scatter knowledge.** Each `if (kind === ...)` is a copy of the list of kinds, and copies drift.
- **Kind-specific data rides along.** Each kind has fields the others do not. Putting them all on one shape invites invalid combinations.
- **New operations also arrive.** If operations change more often than types, putting operations on types means editing every type for each new operation.

## Solution

Define the operation once, in an interface or abstract class, and have each type implement it. Code that needs the behavior calls the operation on whatever object it has. Larman's rule is: when related alternatives or behaviors vary by type (class), assign responsibility for the behavior, using polymorphic operations, to the types for which the behavior varies. He also cautions against testing for the type of an object and using conditional logic to perform varying alternatives based on type.

The participants are:

- **The shared type** (here `OrderLine`), declaring operations such as `fulfill`, `isReturnable`, and `shippingWeightGrams`.
- **The variant types** (here `PhysicalLine`, `DigitalLine`, `GiftCardLine`), each carrying only its own data and implementing every operation.
- **The clients** (here the fulfillment, returns, and shipping code), which iterate over lines and call operations without inspecting their kind.

Polymorphism is closely related to [Information Expert](../information-expert/): each variant is the expert on how it is fulfilled. It is also the most common mechanism behind [Protected Variations](../protected-variations/), because the interface is a stable point that shields clients from the variation.

## Structure

```mermaid
classDiagram
    class OrderLine {
        <<interface>>
        +sku: string
        +priceCents() number
        +shippingWeightGrams() number
        +isReturnable(deliveredDaysAgo) boolean
        +fulfill(services) Promise~string~
    }
    class PhysicalLine
    class DigitalLine
    class GiftCardLine
    OrderLine <|.. PhysicalLine
    OrderLine <|.. DigitalLine
    OrderLine <|.. GiftCardLine
    class Order {
        -lines: OrderLine[]
        +fulfill(services) Promise~string[]~
        +shippingWeightGrams() number
    }
    Order o--> OrderLine
```

`Order` holds a list of `OrderLine` values and asks each one to do its part. It never names a concrete line type. Adding `SubscriptionLine` means writing one class that implements the interface; `Order` and every other client stay as they are.

## Example

```typescript
interface FulfillmentServices {
  reserveStock(sku: string, quantity: number): Promise<string>;
  issueLicense(sku: string, customerId: string): Promise<string>;
  issueGiftCard(amountCents: number, recipientEmail: string): Promise<string>;
}

interface OrderLine {
  readonly sku: string;
  priceCents(): number;
  shippingWeightGrams(): number;
  isReturnable(deliveredDaysAgo: number): boolean;
  fulfill(services: FulfillmentServices): Promise<string>;
}

class PhysicalLine implements OrderLine {
  constructor(
    readonly sku: string,
    private readonly quantity: number,
    private readonly unitPriceCents: number,
    private readonly unitWeightGrams: number,
  ) {}

  priceCents() { return this.unitPriceCents * this.quantity; }
  shippingWeightGrams() { return this.unitWeightGrams * this.quantity; }
  isReturnable(deliveredDaysAgo: number) { return deliveredDaysAgo <= 30; }
  fulfill(s: FulfillmentServices) { return s.reserveStock(this.sku, this.quantity); }
}

class DigitalLine implements OrderLine {
  constructor(readonly sku: string, private readonly customerId: string, private readonly price: number) {}

  priceCents() { return this.price; }
  shippingWeightGrams() { return 0; }
  isReturnable() { return false; } // license keys cannot be taken back
  fulfill(s: FulfillmentServices) { return s.issueLicense(this.sku, this.customerId); }
}

class GiftCardLine implements OrderLine {
  readonly sku = "GIFT-CARD";
  constructor(private readonly amountCents: number, private readonly recipientEmail: string) {
    if (amountCents < 1_000 || amountCents > 50_000) throw new Error("gift cards are 10 to 500 dollars");
  }

  priceCents() { return this.amountCents; }
  shippingWeightGrams() { return 0; }
  isReturnable() { return false; }
  fulfill(s: FulfillmentServices) { return s.issueGiftCard(this.amountCents, this.recipientEmail); }
}
```

The client code has no type tests left:

```typescript
class Order {
  constructor(readonly id: string, private readonly lines: readonly OrderLine[]) {}

  totalCents() { return this.lines.reduce((sum, l) => sum + l.priceCents(), 0); }
  shippingWeightGrams() { return this.lines.reduce((sum, l) => sum + l.shippingWeightGrams(), 0); }
  needsShipping() { return this.shippingWeightGrams() > 0; }
  returnableLines(deliveredDaysAgo: number) { return this.lines.filter((l) => l.isReturnable(deliveredDaysAgo)); }
  fulfill(services: FulfillmentServices) { return Promise.all(this.lines.map((l) => l.fulfill(services))); }
}

const order = new Order("ord_2207", [
  new PhysicalLine("TENT-2P", 1, 18_900, 2_400),
  new DigitalLine("TRAIL-MAPS-PRO", "cus_88", 1_299),
  new GiftCardLine(5_000, "sam@example.com"),
]);

console.log(order.totalCents());          // 25199
console.log(order.needsShipping());       // true
console.log(order.returnableLines(12).map((l) => l.sku)); // ["TENT-2P"]
```

The compiler now protects you. Add `SubscriptionLine implements OrderLine` and forget `isReturnable`, and the build fails. Compare that with the original `if` chain, where a missing branch compiled and returned `undefined`.

### The functional alternative

TypeScript also supports a different style: a discriminated union (a [tagged union](https://en.wikipedia.org/wiki/Tagged_union)) with exhaustive `switch` statements. It is not GRASP Polymorphism, but it solves the same problem from the other side, and you should know when to prefer it:

```typescript
type Line =
  | { kind: "physical"; sku: string; quantity: number; unitPriceCents: number; unitWeightGrams: number }
  | { kind: "digital"; sku: string; customerId: string; priceCents: number }
  | { kind: "giftCard"; amountCents: number; recipientEmail: string };

function weightGrams(line: Line): number {
  switch (line.kind) {
    case "physical": return line.unitWeightGrams * line.quantity;
    case "digital":
    case "giftCard": return 0;
    default: { const unreachable: never = line; return unreachable; }
  }
}
```

With the `never` check, adding a variant makes every incomplete `switch` fail to compile, so the drift problem goes away. The two styles trade along the [expression problem](https://en.wikipedia.org/wiki/Expression_problem): classes make new types cheap and new operations expensive; unions make new operations cheap and new types expensive.

## When to use

- The same type test (`kind`, `type`, `instanceof`) appears in several functions: the classic signal.
- New variants are added more often than new operations.
- Each variant has its own data that makes no sense for the others.
- You want a plug-in point where other teams or third parties add variants without editing your code.
- You are wrapping several external systems (tax engines, payment providers, carriers) behind one interface, as Larman does with adapters for different tax calculators.

## When to not use

- New operations are added more often than new variants, and the variants are a closed set you own. A discriminated union with exhaustive switches, an [Algebraic Data Type](../algebraic-data-type/), or a [Visitor](../visitor/) is often simpler.
- There are two variants and one place that distinguishes them. A single conditional is clearer than an interface hierarchy.
- The variation is in an algorithm chosen at run time rather than in the kind of object. That is [Strategy](../strategy/).
- The variation depends on an object's changing internal state rather than its type. That is [State](../state/).
- The "types" are only data with no behavior differences, such as categories used for reporting. Use a field, not a class hierarchy.
- Subclasses would need to refuse inherited operations (throwing "not supported"). That breaks the [Liskov Substitution Principle](../liskov-substitution-principle/) and signals that the shared interface is wrong.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes repeated type tests; each variant's behavior lives in one class | Adding a new operation means editing every variant |
| New variants are added without changing clients | Logic for one operation is spread across several files |
| Variant-specific data lives only on its variant | Deep inheritance hierarchies become rigid; prefer interfaces and composition |
| The compiler enforces that every variant implements every operation | Behavior can be harder to find: "go to definition" lands on the interface |
| Natural fit for plug-ins and adapters to external systems | Variants can absorb dependencies (services, clients) they should not know about |

The central tension is the expression problem. Polymorphism organizes code by variant: everything about gift cards is in `GiftCardLine`. Conditionals and unions organize code by operation: everything about weight is in `weightGrams`. Neither is universally better. Choose polymorphism when the set of kinds is open or growing and each kind is rich; choose unions when the set is closed and operations keep being added.

## Implementation notes

- **Prefer interfaces to base classes.** An interface constrains behavior without sharing implementation, so variants stay independent. Use an abstract class only for real shared code.
- **Pass services in, do not store them.** In the example, `fulfill` receives `FulfillmentServices` rather than each line holding a warehouse client. That keeps domain objects free of infrastructure and easy to construct.
- **Create variants in one place.** Somewhere, raw data (a database row, a JSON payload) must turn into the right class. Keep that mapping in one factory so it is the only remaining type test.
- **Avoid "not applicable" methods.** If half the variants return `0` or `false` for an operation, ask whether it belongs on the shared interface or on a narrower one, per the [Interface Segregation Principle](../interface-segregation-principle/).
- **Do not overgeneralize.** Larman warns against "future-proofing" with polymorphism for variation that is speculative. Introduce it when the variation is real or clearly likely.
- **Arrive by refactoring.** [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/) is the safe, stepwise route from a type switch to this design.

## Known uses

- Collection libraries: Java's `List` interface with `ArrayList` and `LinkedList`, where clients call `get` and `add` without knowing the representation.
- The Document Object Model's `Node` hierarchy, where elements, text nodes, and comments share operations such as `cloneNode`.
- Database drivers behind standard interfaces such as Java Database Connectivity (JDBC), where each vendor implements the same `Connection` and `Statement` operations.
- Larman's point-of-sale case study, which hides several third-party tax calculators behind one adapter interface.

## Related patterns

- [Strategy](../strategy/): uses polymorphism to swap an algorithm chosen by the client; GRASP Polymorphism is about behavior that varies with the kind of object itself.
- [State](../state/): uses polymorphism for behavior that varies as an object's state changes.
- [Protected Variations](../protected-variations/): the broader goal; a polymorphic interface is the most common way to protect clients from variation.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the refactoring that introduces this pattern.
- [Repeated Switches](../repeated-switches/): the code smell that calls for it.
- [Open-Closed Principle](../open-closed-principle/): polymorphism keeps clients closed to modification while open to new variants.
- [Algebraic Data Type](../algebraic-data-type/): the functional counterpart, organized by operation instead of by variant.
- [Liskov Substitution Principle](../liskov-substitution-principle/): the rule every variant must follow for polymorphism to be safe.

## References and further reading

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3rd edition, Prentice Hall, 2004. The GRASP Polymorphism principle, with the tax calculator adapter example.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. "Replace Conditional with Polymorphism" and the Repeated Switches smell. <https://martinfowler.com/books/refactoring.html>
- Luca Cardelli and Peter Wegner, "On Understanding Types, Data Abstraction, and Polymorphism", *ACM Computing Surveys*, vol. 17, no. 4, 1985. A classic taxonomy of the kinds of polymorphism. <https://doi.org/10.1145/6041.6042>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Strategy, State, and Visitor build on polymorphism.
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. Dynamic binding and the Open-Closed Principle.
- Barbara Liskov and Jeannette Wing, "A Behavioral Notion of Subtyping", *ACM Transactions on Programming Languages and Systems*, 1994.
- TypeScript Handbook, "Narrowing", which covers discriminated unions and exhaustiveness checking with `never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, "Polymorphism (computer science)". <https://en.wikipedia.org/wiki/Polymorphism_(computer_science)>
- Wikipedia, "GRASP (object-oriented design)". <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
