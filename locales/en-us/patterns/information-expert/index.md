---
title: Information Expert
slug: information-expert
category: grasp
kind: pattern
summary: Give a responsibility to the class that already holds the information needed to carry it out.
aliases:
  - Expert
tags:
  - grasp
  - responsibility-assignment
  - encapsulation
  - object-oriented-design
related:
  - creator
  - low-coupling
  - high-cohesion
  - tell-dont-ask
  - feature-envy
  - anemic-domain-model
  - pure-fabrication
  - law-of-demeter
---

# Information Expert

## Summary

Information Expert is the most basic of the GRASP (General Responsibility Assignment Software Patterns) principles: when you need to decide which class should do something, give the job to the class that has the information to do it. Behavior moves to where the data lives, so objects compute their own totals, check their own rules, and answer questions about themselves instead of being picked apart by outside code.

## Also known as

Expert. Craig Larman, who named and cataloged GRASP, uses both names. He relates the idea to what Peter Coad called the "Do It Myself" strategy: a software object does the things that, in the real world, would be done to the inanimate thing it represents. A paper receipt cannot add itself up, but a `Receipt` object can.

## Intent

Assign each responsibility to the class with the most information required to fulfill it, so that knowledge and the behavior that depends on it stay together. The result should be objects that are easier to understand, keep their data [encapsulated](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)), and change in one place when a rule changes.

## Problem

You are building the order service for an online store. An order has lines, each line refers to a product and a quantity, and some lines carry a promotional discount. Product, marketing, and finance all need the order total: checkout shows it, the invoice prints it, and the fraud check compares it against a threshold.

The first version puts the arithmetic in a service, because that is where the request arrived:

```typescript
class CheckoutService {
  totalCents(order: OrderRecord): number {
    let total = 0;
    for (const line of order.lines) {
      const unit = line.product.priceCents;
      const discounted = line.discountPercent ? unit * (1 - line.discountPercent / 100) : unit;
      total += Math.round(discounted) * line.quantity;
    }
    return total;
  }
}
```

A month later the invoice generator has its own copy of that loop, and the fraud check has a third that forgot about discounts. When finance asks for rounding per line instead of per unit, someone fixes two of the three copies. `OrderRecord` is a bag of public fields, so every caller digs through `order.lines[i].product.priceCents`, coupling itself to the shape of three classes. Nothing about the order protects its own rules. This is the situation Information Expert addresses: a responsibility was assigned to whoever happened to need it rather than to whoever knew enough to do it.

## Context and forces

- **Someone has to own every responsibility.** Every "know this" or "do this" in a design ends up on some class. Choosing badly scatters logic; choosing well makes it obvious where to look.
- **Data and the rules over it change together.** A rule about discounts changes when the discount data changes. Keeping them apart means every change touches two places.
- **Callers want answers, not raw data.** The invoice wants a total. Making it compute one from fields couples it to the internal structure of the order.
- **Information is often spread across several objects.** The order knows its lines, each line knows its quantity and price, and the product knows its list price. No single class holds everything.
- **Some responsibilities pull in concerns the data owner should not carry.** Saving an order to a database uses the order's data, but putting SQL into `Order` mixes persistence with business rules.

## Solution

Start by stating the responsibility clearly ("compute the order total", "decide whether this reservation can be canceled"). Then ask what information is needed to fulfill it, and look for the class that holds that information. Prefer classes from the [domain model](https://en.wikipedia.org/wiki/Domain_model) you already have, because they mirror how people talk about the problem and make the design easy to navigate.

When the information is spread across several objects, the responsibility is split among them as partial experts that collaborate. Each one does the part it knows about and delegates the rest:

- **The whole** (here `Order`) answers the overall question by asking its parts.
- **The parts** (here `OrderLine`) answer the part of the question that concerns them.
- **Deeper parts** (here `Product`) supply the facts that only they hold, such as list price.

The pattern is a heuristic, not a law. Larman presents it as the first principle to try, and the other GRASP principles act as checks on it. If following Expert would make a class less cohesive or tie it to infrastructure, [High Cohesion](../high-cohesion/) and [Low Coupling](../low-coupling/) win, and you introduce a [Pure Fabrication](../pure-fabrication/) instead.

## Structure

```mermaid
classDiagram
    class Order {
        -lines: OrderLine[]
        +subtotalCents() number
        +totalCents() number
        +canBeCanceled(now) boolean
    }
    class OrderLine {
        -product: Product
        -quantity: number
        -discountPercent: number
        +lineTotalCents() number
    }
    class Product {
        -sku: string
        -priceCents: number
        +unitPriceCents() number
    }
    Order "1" *-- "1..*" OrderLine : contains
    OrderLine --> "1" Product : refers to
```

Asking an `Order` for its total starts a chain of delegation. The order sums the line totals because it is the only object that knows all the lines. Each line computes its own total because it knows the quantity and discount. Each product returns its unit price because it holds the price. No outside class needs to know that discounts exist or how rounding works.

## Example

The example rebuilds the order total and adds a second responsibility, a cancellation rule, to show that Expert applies to decisions as well as arithmetic.

```typescript
type OrderStatus = "placed" | "paid" | "shipped" | "delivered" | "canceled";

class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    private readonly priceCents: number,
  ) {}

  unitPriceCents(): number {
    return this.priceCents;
  }
}

class OrderLine {
  constructor(
    readonly product: Product,
    readonly quantity: number,
    private readonly discountPercent = 0,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("quantity must be a positive integer");
    if (discountPercent < 0 || discountPercent > 100) throw new Error("discount must be between 0 and 100");
  }

  // Expert: the line knows quantity, discount, and which product it refers to.
  lineTotalCents(): number {
    const unit = this.product.unitPriceCents();
    const discountedUnit = Math.round(unit * (1 - this.discountPercent / 100));
    return discountedUnit * this.quantity;
  }
}

class Order {
  private status: OrderStatus = "placed";
  private readonly lines: OrderLine[] = [];

  constructor(readonly id: string, private readonly placedAt: Date) {}

  addLine(line: OrderLine): void {
    if (this.status !== "placed") throw new Error(`cannot change order in status ${this.status}`);
    this.lines.push(line);
  }

  markPaid(): void {
    this.status = "paid";
  }

  // Expert: only the order knows all of its lines.
  subtotalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.lineTotalCents(), 0);
  }

  totalCents(shippingCents: number): number {
    return this.subtotalCents() + shippingCents;
  }

  // Expert for a decision: the order knows its status and when it was placed.
  canBeCanceled(now: Date): boolean {
    const hoursSincePlaced = (now.getTime() - this.placedAt.getTime()) / 3_600_000;
    return (this.status === "placed" || this.status === "paid") && hoursSincePlaced < 24;
  }

  cancel(now: Date): void {
    if (!this.canBeCanceled(now)) throw new Error(`order ${this.id} can no longer be canceled`);
    this.status = "canceled";
  }
}
```

Callers now ask for answers instead of assembling them:

```typescript
const kettle = new Product("KETTLE-01", "Electric kettle", 4_999);
const mugs = new Product("MUG-SET-4", "Mug set (4)", 2_400);

const order = new Order("ord_1042", new Date("2026-03-02T09:15:00Z"));
order.addLine(new OrderLine(kettle, 1));
order.addLine(new OrderLine(mugs, 2, 25)); // 25% promotional discount
order.markPaid();

console.log(order.subtotalCents()); // 4999 + 2 * 1800 = 8599
console.log(order.totalCents(599)); // 9198

const now = new Date("2026-03-02T20:00:00Z");
if (order.canBeCanceled(now)) order.cancel(now);
```

The checkout page, the invoice, and the fraud check all call `order.subtotalCents()`. When finance changes the rounding rule, you edit `OrderLine.lineTotalCents` and every consumer picks it up. Unit tests for the rule construct an `OrderLine` and assert on a number, with no service, database, or mock in sight.

Notice what Expert does not tell you to do. Persisting the order uses all of its data, so a naive reading would put `save()` on `Order`. That would drag database code into the domain class, so persistence goes to a [Repository](../repository/), a Pure Fabrication whose only job is storage:

```typescript
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
```

## When to use

- You are deciding where a new method belongs and one class clearly owns the data it reads.
- The same calculation or check appears in several services, each reaching into another object's fields: a sign of [Feature Envy](../feature-envy/).
- A domain object has only getters and setters while services hold all the logic, which is the [Anemic Domain Model](../anemic-domain-model/) that Expert counteracts.
- Callers walk long chains such as `order.lines[0].product.priceCents`, violating the [Law of Demeter](../law-of-demeter/).
- You want rules to be unit-testable without infrastructure, by putting them on plain objects that hold the data.
- You are sketching a design with CRC cards or an interaction diagram and need a first, defensible answer to "who does this?"

## When to not use

- The responsibility needs infrastructure: persistence, network calls, logging, or user interface rendering. Put it in a Pure Fabrication such as a repository, gateway, or presenter, and keep the domain class clean.
- Following Expert would pile unrelated work onto one class until it becomes a [God Object](../god-object/). The class holding the most data is not automatically the right home for every use of that data.
- The data is a plain transfer record crossing a boundary (an API payload, a message, a database row). Those are deliberately behavior-free; map them to domain objects first.
- The behavior combines information from several unrelated aggregates and belongs to none of them, such as a cross-account report. A dedicated service or query object is clearer.
- The rule varies by policy rather than by the object's own data, for example pricing that differs per tenant. Expert still applies, but the expert is a separate policy object, often a [Strategy](../strategy/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Behavior sits next to the data it uses, so each rule has one obvious home | Following it blindly can bloat a central domain class |
| Preserves encapsulation; callers depend on questions, not on fields | Can pull infrastructure concerns into domain classes if you are not careful |
| Fewer duplicated calculations and inconsistent copies of rules | Some responsibilities span several objects and need a coordinating home anyway |
| Classes are easy to test in isolation with plain values | Developers new to the code may expect logic in services and look in the wrong place |
| Supports [Tell, Don't Ask](../tell-dont-ask/) and the Law of Demeter naturally | Partial experts create delegation chains that can be harder to trace in a debugger |

The central tension is between keeping data and behavior together and keeping each class focused. Expert pulls behavior toward data; High Cohesion pushes back when that behavior is of a different kind (storage, presentation, integration) than the class's core purpose. Most good designs use Expert for domain rules and calculations, then let cohesion and coupling decide where everything technical goes.

## Implementation notes

- **Phrase the responsibility as a question or command before choosing a class.** "Who knows the subtotal?" has a clear answer; "who handles orders?" does not.
- **Look at the domain model first.** Larman recommends starting with classes from the domain model when assigning responsibilities, because they lower the gap between how people think about the business and how the code is organized.
- **Let partial experts collaborate.** It is normal for the answer to come from three objects each doing a small part. Resist the urge to hoist all the arithmetic into the top-level object so it is "in one place."
- **Hide the data the expert uses.** If `priceCents` stays public, someone will compute totals elsewhere again. Make fields private or readonly and expose intention-revealing methods.
- **Watch for envy in reviews.** A method that mostly reads another object's fields is a candidate for [Move Function](../move-function/) to the object it envies.
- **Use value objects for small experts.** A `Money` or `DateRange` type is the natural expert for rounding, currency checks, and overlap tests, and keeps that logic out of every entity.

## Known uses

- Rich domain models in the style of Domain-Driven Design, where entities and value objects enforce their own invariants and compute derived values.
- The Java and .NET standard libraries: `String.length()`, `List.contains()`, and `DateTime.AddDays()` all put behavior on the type that owns the data.
- Larman's own case studies in *Applying UML and Patterns*, a point-of-sale system and a board game, use Expert to assign totals to the sale and its line items.

## Related patterns

- [Creator](../creator/): another GRASP principle; when the class that should create an object has the initializing data, Creator and Expert agree.
- [Low Coupling](../low-coupling/): Expert usually lowers coupling because callers stop reaching into internals, and Low Coupling overrides Expert when it would not.
- [High Cohesion](../high-cohesion/): the counterweight that stops Expert from overloading a class with unrelated work.
- [Pure Fabrication](../pure-fabrication/): where responsibilities go when the information expert is the wrong home for technical reasons.
- [Tell, Don't Ask](../tell-dont-ask/): the same idea stated from the caller's side: ask the object to do the work instead of fetching its data.
- [Feature Envy](../feature-envy/): the code smell that signals a violation of Information Expert.
- [Anemic Domain Model](../anemic-domain-model/): the anti-pattern that results from ignoring Expert across a whole codebase.
- [Law of Demeter](../law-of-demeter/): a structural rule that Expert tends to satisfy as a side effect.

## References and further reading

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3rd edition, Prentice Hall, 2004. The source of GRASP and the canonical description of Information Expert.
- Rebecca Wirfs-Brock and Alan McKean, *Object Design: Roles, Responsibilities, and Collaborations*, Addison-Wesley, 2003. The responsibility-driven design tradition that GRASP builds on.
- Rebecca Wirfs-Brock, Brian Wilkerson, and Lauren Wiener, *Designing Object-Oriented Software*, Prentice Hall, 1990.
- Kent Beck and Ward Cunningham, "A Laboratory for Teaching Object-Oriented Thinking", OOPSLA 1989. Introduces CRC cards, a classic tool for assigning responsibilities. <https://doi.org/10.1145/74877.74879>
- Martin Fowler, "AnemicDomainModel", 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, "TellDontAsk", 2013. <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Move Function" and the "Feature Envy" smell. <https://martinfowler.com/books/refactoring.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Wikipedia, "GRASP (object-oriented design)". <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
