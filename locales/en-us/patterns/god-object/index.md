---
title: God Object
slug: god-object
category: anti-patterns
kind: anti-pattern
summary: One class knows too much and does too much, so every change in the system has to pass through it.
aliases:
  - The Blob
  - God Class
  - Winnebago
tags:
  - object-oriented-design
  - cohesion
  - coupling
  - maintainability
  - refactoring
related:
  - large-class
  - extract-class
  - single-responsibility-principle
  - high-cohesion
  - low-coupling
  - divergent-change
  - big-ball-of-mud
  - anemic-domain-model
---

# God Object

## Summary

A god object is a single class that has gathered most of a system's data and behavior, while the classes around it shrink into passive data holders or thin helpers. It knows every table, talks to every service, and holds every business rule, so almost any feature request ends with "and then we change OrderManager". The result is a class that nobody fully understands, that every team edits at once, and that is very hard to test or change safely.

## Also known as

The Blob, the name used by Brown, Malveau, McCormick, and Mowbray in *AntiPatterns* (1998). God Class is the common name in metrics literature, where Lanza and Marinescu define detection rules for it. Brown et al. also mention "Winnebago" as an alternative name. In everyday speech you will hear "the manager class", "the util class that ate the codebase", or simply the class name everybody dreads opening.

## Symptoms

You can usually spot a god object without any tooling, but the signs are worth naming so a team can agree on them:

- **Size far out of line with its neighbors.** A class with thousands of lines and dozens of public methods next to classes with a handful. This overlaps with the [Large Class](../large-class/) code smell, which is often the first visible symptom.
- **A vague, all-encompassing name.** `Manager`, `Controller`, `System`, `Engine`, `Processor`, `Service`, or the application's own name. If you cannot state its responsibility in one sentence without "and", it has several.
- **Low [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)).** Groups of fields are used by groups of methods that never touch the other groups. The pricing methods use the tax table; the shipping methods use the carrier client; nothing uses both.
- **High fan-in and fan-out.** Many classes depend on it, and it depends on many classes: the database, the mailer, the payment gateway, the logger, the feature flags. In metric terms, its [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) to the rest of the system is extreme.
- **Data classes orbiting it.** The other "objects" are bags of getters and setters. The god object reaches into them, computes things, and writes results back, a pattern Riel calls a behavioral form of the god class problem.
- **Merge conflicts concentrated in one file.** Version-control history shows the same file in nearly every pull request, from every team. This is the [Divergent Change](../divergent-change/) smell at full scale.
- **Tests that need the world.** Creating one instance requires a database connection, an SMTP (Simple Mail Transfer Protocol) client, a clock, and a configuration object, so the class is mostly tested end to end or not at all.

## Causes

Nobody sets out to write a god object. It grows, one reasonable decision at a time:

- **Procedural thinking in object clothing.** Brown et al. trace the Blob to developers used to procedural design who put the "main program" in one class and the data in others. Riel's heuristics name the same failure: a design with one controller class and many data classes is procedural design wearing an object-oriented costume.
- **The path of least resistance.** The class that already has the database handle, the logged-in user, and the config is the easiest place to add the next method. Each addition is small and locally sensible.
- **No time budgeted for design.** Under deadline pressure, adding a method to the existing class takes ten minutes; finding or creating the right home takes an hour and a discussion. The shortcut accumulates as [technical debt](https://en.wikipedia.org/wiki/Technical_debt).
- **Unclear domain boundaries.** When the team has not named the concepts in the domain (pricing, fulfillment, customer notification), there is nowhere else for the code to go.
- **Fear of the class itself.** Once a class is large and poorly tested, people avoid restructuring it and only add to it, which makes it larger and scarier.
- **Framework conventions misread.** "Fat model, skinny controller" or a single application service per feature can turn into a single model or service that owns everything.

## Consequences

- **Every change is risky.** Because the class holds shared mutable state used by unrelated features, a fix to refunds can break invoicing. The blast radius of any edit is the whole class.
- **Comprehension cost is high.** To change one behavior you must read and understand code for many unrelated behaviors, because they share fields and private helpers.
- **Testing is slow and shallow.** Unit tests require elaborate setup or are skipped entirely. Coverage looks fine while edge cases go unexercised.
- **Reuse is impossible.** You cannot take the tax calculation to another service without bringing the email client and the ORM (object-relational mapping) session along.
- **Team contention.** Several teams editing the same file creates merge conflicts and serializes work. By [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law), the god object often mirrors an organization where nobody owns the core domain clearly.
- **Performance and resource problems.** Brown et al. note that Blob classes often load far more data than a given operation needs, because the class's constructor or initializer prepares everything for everybody.
- **It attracts more of itself.** The bigger it gets, the more it becomes the natural place for the next feature, so the problem compounds.

## Example

Here is an order-processing class from an online store. It started as "the thing that places orders" and now does pricing, tax, inventory, payment, shipping, email, and reporting.

```typescript
interface LineItem { sku: string; quantity: number; unitPriceCents: number }
interface Order {
  id: string;
  customerId: string;
  items: LineItem[];
  shippingAddress: { country: string; region: string; postalCode: string };
  status: "pending" | "paid" | "shipped" | "canceled";
  totalCents?: number;
}

export class OrderManager {
  private taxRates = new Map<string, number>([["US-CA", 0.0725], ["US-NY", 0.04]]);
  private stock = new Map<string, number>();
  private dailyRevenueCents = 0;

  constructor(
    private readonly db: Database,
    private readonly paymentGateway: PaymentGateway,
    private readonly mailer: Mailer,
    private readonly carrier: CarrierApi,
  ) {}

  async placeOrder(order: Order, cardToken: string): Promise<Order> {
    // Inventory
    for (const item of order.items) {
      const available = this.stock.get(item.sku) ?? (await this.db.stockFor(item.sku));
      if (available < item.quantity) throw new Error(`Out of stock: ${item.sku}`);
    }

    // Pricing and promotions
    let subtotal = order.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
    const customer = await this.db.customer(order.customerId);
    if (customer.loyaltyTier === "gold") subtotal = Math.round(subtotal * 0.9);
    if (subtotal > 10_000) subtotal -= 500;

    // Tax
    const regionKey = `${order.shippingAddress.country}-${order.shippingAddress.region}`;
    const tax = Math.round(subtotal * (this.taxRates.get(regionKey) ?? 0));

    // Shipping
    const quote = await this.carrier.quote(order.shippingAddress, order.items.length);
    const total = subtotal + tax + quote.cents;

    // Payment
    const charge = await this.paymentGateway.charge(cardToken, total, order.id);
    if (!charge.ok) throw new Error(`Payment declined: ${charge.reason}`);

    // Persistence and inventory update
    for (const item of order.items) {
      const left = (this.stock.get(item.sku) ?? 0) - item.quantity;
      this.stock.set(item.sku, left);
      await this.db.setStock(item.sku, left);
    }
    const saved = { ...order, status: "paid" as const, totalCents: total };
    await this.db.saveOrder(saved);

    // Notification and reporting
    await this.mailer.send(customer.email, "Order confirmed", `Total: ${total / 100}`);
    this.dailyRevenueCents += total;
    return saved;
  }

  async cancelOrder(orderId: string): Promise<void> { /* refunds, restock, email, revenue... */ }
  async shipOrder(orderId: string): Promise<void> { /* carrier label, email, status... */ }
  dailyRevenueReport(): string { return `Revenue today: ${this.dailyRevenueCents / 100}`; }
  updateTaxRate(region: string, rate: number): void { this.taxRates.set(region, rate); }
  // ...plus 40 more methods for returns, gift cards, invoices, CSV exports
}

declare interface Database {
  stockFor(sku: string): Promise<number>;
  setStock(sku: string, qty: number): Promise<void>;
  customer(id: string): Promise<{ email: string; loyaltyTier: "standard" | "gold" }>;
  saveOrder(order: Order): Promise<void>;
}
declare interface PaymentGateway { charge(token: string, cents: number, ref: string): Promise<{ ok: boolean; reason?: string }> }
declare interface Mailer { send(to: string, subject: string, body: string): Promise<void> }
declare interface CarrierApi { quote(addr: Order["shippingAddress"], parcels: number): Promise<{ cents: number }> }
```

Look at what a change costs here. The finance team wants a new tax rule for digital goods: they must edit the same method that the warehouse team edits for stock reservations and the marketing team edits for promotions. Testing the gold-tier discount requires a fake carrier, a fake payment gateway, and a fake mailer, none of which the discount has anything to do with. And `dailyRevenueCents` lives in memory on whichever instance served the request, a bug nobody notices because reporting is buried inside checkout.

## Refactored solution

The cure is to find the separate responsibilities hiding inside the class and give each one a home, applying the [Single Responsibility Principle](../single-responsibility-principle/) and [Extract Class](../extract-class/) repeatedly. Each extracted class should have [High Cohesion](../high-cohesion/) internally and [Low Coupling](../low-coupling/) to the others. Behavior moves next to the data it uses, following [Information Expert](../information-expert/).

```typescript
// Pricing: pure, no I/O, trivially testable.
export class PricingPolicy {
  subtotalFor(items: LineItem[], tier: "standard" | "gold"): number {
    let subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
    if (tier === "gold") subtotal = Math.round(subtotal * 0.9);
    if (subtotal > 10_000) subtotal -= 500;
    return subtotal;
  }
}

export class TaxCalculator {
  constructor(private readonly rates: ReadonlyMap<string, number>) {}
  taxFor(subtotalCents: number, address: Order["shippingAddress"]): number {
    const rate = this.rates.get(`${address.country}-${address.region}`) ?? 0;
    return Math.round(subtotalCents * rate);
  }
}

export class Inventory {
  constructor(private readonly db: Pick<Database, "stockFor" | "setStock">) {}
  async ensureAvailable(items: LineItem[]): Promise<void> {
    for (const item of items) {
      if ((await this.db.stockFor(item.sku)) < item.quantity) {
        throw new Error(`Out of stock: ${item.sku}`);
      }
    }
  }
  async reserve(items: LineItem[]): Promise<void> {
    for (const item of items) {
      await this.db.setStock(item.sku, (await this.db.stockFor(item.sku)) - item.quantity);
    }
  }
}

export type OrderEvent = { type: "order-paid"; order: Order; email: string };

// Checkout only coordinates. It owns no business rules of its own.
export class CheckoutService {
  constructor(
    private readonly inventory: Inventory,
    private readonly pricing: PricingPolicy,
    private readonly tax: TaxCalculator,
    private readonly carrier: CarrierApi,
    private readonly payments: PaymentGateway,
    private readonly orders: Pick<Database, "customer" | "saveOrder">,
    private readonly publish: (event: OrderEvent) => Promise<void>,
  ) {}

  async placeOrder(order: Order, cardToken: string): Promise<Order> {
    await this.inventory.ensureAvailable(order.items);
    const customer = await this.orders.customer(order.customerId);
    const subtotal = this.pricing.subtotalFor(order.items, customer.loyaltyTier);
    const tax = this.tax.taxFor(subtotal, order.shippingAddress);
    const shipping = await this.carrier.quote(order.shippingAddress, order.items.length);
    const total = subtotal + tax + shipping.cents;

    const charge = await this.payments.charge(cardToken, total, order.id);
    if (!charge.ok) throw new Error(`Payment declined: ${charge.reason}`);

    await this.inventory.reserve(order.items);
    const paid: Order = { ...order, status: "paid", totalCents: total };
    await this.orders.saveOrder(paid);
    await this.publish({ type: "order-paid", order: paid, email: customer.email });
    return paid;
  }
}

// Usage: confirmation email and revenue reporting subscribe to events instead
// of living inside checkout.
const pricing = new PricingPolicy();
console.assert(pricing.subtotalFor([{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_500 }], "gold") === 2_700);
```

Now each policy has one reason to change and one owner. The pricing rules are tested with plain values in microseconds. Notification and revenue reporting react to an `order-paid` event (see [Observer](../observer/)), so a new subscriber never touches checkout. `CheckoutService` is still the busiest class, but it coordinates rather than decides, which is the job a [Service Layer](../service-layer/) is meant to do.

In a real codebase you rarely do this in one commit. A safe sequence, following Feathers and Fowler:

1. **Pin current behavior** with characterization tests around the god object's public methods, even coarse ones.
2. **Map the clusters.** List each field and the methods that use it. Groups of methods that share fields among themselves but not with others are your candidate classes.
3. **Extract the purest cluster first**, usually calculations such as pricing or tax, using [Extract Function](../extract-function/), [Move Function](../move-function/), and [Move Field](../move-field/).
4. **Leave a delegating method** on the god object so callers keep working, then migrate callers and delete the delegate.
5. **Repeat** for I/O-heavy clusters, injecting narrow interfaces (`Pick<Database, ...>`) rather than the whole dependency.
6. **Stop when it is good enough.** The goal is classes a person can hold in their head, not the maximum number of classes.

Be careful not to swing to the opposite failure. Extracting every method into its own class, or leaving all data in records while logic lives in "service" classes, produces an [Anemic Domain Model](../anemic-domain-model/) or a swarm of [Poltergeist](../poltergeist/) classes. The aim is objects that own both their data and the behavior on it.

## When to use

A god object is never a goal, but a few situations make a broad, central class a reasonable, deliberate choice:


- **Small scripts and prototypes.** A 300-line command-line tool with one class is fine. The anti-pattern is about growth and shared change, not about a single class existing.
- **A genuine facade.** A [Facade](../facade/) presents a broad interface over a subsystem, but it delegates instead of implementing. Many methods are acceptable if each is a one-line forward.
- **Composition roots and configuration.** The place where the application wires its dependencies together legitimately knows about everything. It should only construct objects, not run business logic.
- **Generated code.** Protocol stubs or ORM clients generated from a schema can be huge without the maintenance cost, because nobody edits them by hand.
- **Legacy code you are about to retire.** If a module is being replaced through a [Strangler Fig Application](../strangler-fig-application/), refactoring its god class may be wasted effort. Contain it, test its edges, and move on.

## When to not use

- **When more than one team or person changes the class regularly.** Merge conflicts and coordination costs grow with every contributor, and the class becomes a bottleneck for delivery.
- **When the class mixes domain rules with infrastructure.** Pricing logic next to SQL and HTTP calls cannot be tested or changed in isolation.
- **When the code is expected to live and grow.** Every new feature makes the class harder to split later, so start separating responsibilities while the cost is low.
- **When unit tests need elaborate setup.** If testing one behavior means constructing the whole world, the class owns too much.
- **When a change in one feature keeps breaking another.** That is [Divergent Change](../divergent-change/) inside a single class, and the clearest signal to split it.

## Related patterns

- [Large Class](../large-class/): the code smell that usually signals a god object; a god object is a large class that has also centralized control.
- [Extract Class](../extract-class/): the primary refactoring for breaking one apart.
- [Single Responsibility Principle](../single-responsibility-principle/): the principle a god object violates most directly.
- [High Cohesion](../high-cohesion/) and [Low Coupling](../low-coupling/): the GRASP (General Responsibility Assignment Software Patterns) goals that the refactored design aims for.
- [Divergent Change](../divergent-change/): the smell you feel when unrelated changes all land in the same class.
- [Big Ball of Mud](../big-ball-of-mud/): the system-level relative; a god object is often the dense center of the mud.
- [Anemic Domain Model](../anemic-domain-model/): the data-class side of the same imbalance, and the trap to avoid when refactoring.
- [Feature Envy](../feature-envy/): methods in the god object that use another class's data more than its own, and should move there.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. "Skip" McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. The chapter on "The Blob" is the canonical description of this anti-pattern.
- Arthur J. Riel, *Object-Oriented Design Heuristics*, Addison-Wesley, 1996. Heuristics on distributing system intelligence evenly and avoiding god classes.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Covers the Large Class and Divergent Change smells and the Extract Class refactoring. <https://refactoring.com/>
- Michele Lanza and Radu Marinescu, *Object-Oriented Metrics in Practice*, Springer, 2006. Defines a metrics-based detection strategy for God Class.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Techniques for getting oversized classes under test before you split them.
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. The original book-length treatment of the Single Responsibility Principle.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. How naming domain concepts gives behavior a place to live.
- Wikipedia, "God object". <https://en.wikipedia.org/wiki/God_object>
- Wikipedia, "Anti-pattern". <https://en.wikipedia.org/wiki/Anti-pattern>
