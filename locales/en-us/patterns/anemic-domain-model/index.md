---
title: Anemic Domain Model
slug: anemic-domain-model
category: anti-patterns
kind: anti-pattern
summary: Domain objects hold data but no behavior, while separate service classes carry all the business rules, so you pay for a domain model and get procedural code.
aliases:
  - Anemic Model
tags:
  - domain-driven-design
  - object-oriented-design
  - encapsulation
  - business-logic
related:
  - domain-model
  - transaction-script
  - service-layer
  - tell-dont-ask
  - information-expert
  - data-class
  - feature-envy
  - god-object
---

# Anemic Domain Model

## Summary

An anemic domain model looks like a domain model from a distance: there are classes named `Order`, `Customer`, and `Invoice`, wired together with associations and mapped to a database. Up close, the classes are bags of getters and setters, and every business rule lives in "service" classes that read fields, compute, and write results back. Martin Fowler named it in 2003 and summed up the problem: it incurs all of the costs of a domain model without yielding any of the benefits.

## Also known as

Anemic Model. Some teams describe the same structure as "the service layer pattern" or "POJOs plus services", referring to [plain old Java objects](https://en.wikipedia.org/wiki/Plain_old_Java_object). Those names describe the shape without the judgment. The anemic domain model is a problem only when you meant to build a [Domain Model](../domain-model/); a deliberate [Transaction Script](../transaction-script/) with simple records is a legitimate design.

## Symptoms

- **Entities with only accessors.** Every field has a public getter and setter, and there are no methods that express business actions such as `submit()`, `cancel()`, or `applyDiscount()`.
- **Services named after entities.** `OrderService`, `OrderManager`, `OrderHelper`, and `OrderValidator` together contain everything an `Order` can do, often several thousand lines between them.
- **Rules duplicated across services.** The check "a shipped order cannot be modified" appears in `OrderService`, `RefundService`, and an admin controller, each written slightly differently.
- **Invalid states are easy to create.** Any code can call `order.setStatus("SHIPPED")` on an order with no lines and no payment. Nothing in the object prevents it.
- **[Feature Envy](../feature-envy/) everywhere.** Service methods call `order.getX()`, `order.getY()`, `order.getZ()`, compute something, and call `order.setW()`. The logic is about the order but lives outside it.
- **Tests construct objects field by field**, then call a service, then assert on fields. Business rules cannot be tested without the service and its dependencies.
- **Every class is a [Data Class](../data-class/).** One data class is a smell; a whole model of them is this anti-pattern.

## Causes

- **Framework defaults.** Many persistence and serialization frameworks historically required a no-argument constructor and public setters for every field. Teams took those requirements as a design rule and kept all logic elsewhere.
- **Layering misunderstood.** "Keep business logic out of the persistence layer" gets read as "keep business logic out of entities". Fowler and Eric Evans both point out that a thin [Service Layer](../service-layer/) on top of a behaviorally rich domain is the recommended shape; the service layer coordinates, the domain decides.
- **Procedural habits.** Developers used to stored procedures or scripts think of data and behavior as separate by nature, and write procedural code in object syntax.
- **Data-first design.** The model was generated from the database schema, so classes mirror tables, and behavior has nowhere obvious to go.
- **Fear of "fat" entities.** Teams that once suffered a [God Object](../god-object/) swing to the opposite extreme and forbid logic in entities entirely.
- **Sharing entities across boundaries.** When the same classes serve as API payloads, ORM (object-relational mapping) mappings, and domain objects, adding behavior to them feels wrong, so nobody does.

## Consequences

- **Invariants are not protected.** [Encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) is the main tool an object gives you for keeping data consistent. With public setters on everything, every caller must remember every rule, and eventually one will not.
- **Logic is duplicated and drifts.** The same rule implemented in three services becomes three subtly different rules.
- **Change is scattered.** A new rule about orders requires finding every service that touches orders, which is the [Shotgun Surgery](../shotgun-surgery/) smell.
- **The services grow into god objects.** Behavior has to live somewhere. Without a home on the entity, it collects in a few large services that know everything.
- **You pay for the mapping and get nothing back.** As Fowler notes, the main cost of a domain model is the awkward mapping between objects and a relational database. That cost is worth paying only if you use object-oriented techniques to organize complex logic. An anemic model pays it and then writes [Transaction Scripts](../transaction-script/) anyway.
- **The language of the business disappears from the code.** Evans's [ubiquitous language](https://en.wikipedia.org/wiki/Domain-driven_design) lives in method names like `order.submit()`. With setters only, the code talks about fields, not about what the business does.

## Example

An ordering system for a restaurant supplier. `Order` is a record with setters; `OrderService` holds the rules.

```typescript
type OrderStatus = "draft" | "submitted" | "shipped" | "canceled";

class OrderLine {
  sku = "";
  quantity = 0;
  unitPriceCents = 0;
}

class Order {
  id = "";
  customerId = "";
  status: OrderStatus = "draft";
  lines: OrderLine[] = [];
  discountPercent = 0;
  totalCents = 0;
  submittedAt?: Date;
}

interface OrderRepository {
  get(id: string): Promise<Order>;
  save(order: Order): Promise<void>;
}

class OrderService {
  constructor(private readonly orders: OrderRepository) {}

  async addLine(orderId: string, sku: string, quantity: number, unitPriceCents: number): Promise<void> {
    const order = await this.orders.get(orderId);
    if (order.status !== "draft") throw new Error("Only draft orders can change");
    const existing = order.lines.find((l) => l.sku === sku);
    if (existing) {
      existing.quantity += quantity;
    } else {
      const line = new OrderLine();
      line.sku = sku;
      line.quantity = quantity;
      line.unitPriceCents = unitPriceCents;
      order.lines.push(line);
    }
    order.totalCents = this.computeTotal(order);
    await this.orders.save(order);
  }

  async applyDiscount(orderId: string, percent: number): Promise<void> {
    const order = await this.orders.get(orderId);
    // Forgot the draft check here; nothing stops a discount on a shipped order.
    order.discountPercent = percent;
    order.totalCents = this.computeTotal(order);
    await this.orders.save(order);
  }

  async submit(orderId: string): Promise<void> {
    const order = await this.orders.get(orderId);
    if (order.lines.length === 0) throw new Error("Empty order");
    order.status = "submitted";
    order.submittedAt = new Date();
    await this.orders.save(order);
  }

  private computeTotal(order: Order): number {
    const gross = order.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(gross * (1 - order.discountPercent / 100));
  }
}

// Meanwhile, in an admin controller written by another team:
async function forceShip(orders: OrderRepository, id: string): Promise<void> {
  const order = await orders.get(id);
  order.status = "shipped"; // even if it was never submitted
  await orders.save(order);
}
```

Every rule about orders is outside `Order`. `applyDiscount` forgot the draft check that `addLine` has. `forceShip` moves a draft straight to shipped. `totalCents` is a stored field that any code can set to any number, and it is correct only if every writer remembers to call `computeTotal`. Testing "discounts cannot exceed 30%" means building a fake repository and calling a service, though the rule involves no I/O (input/output) at all. None of this is a bug in a single line; it is a design that makes these bugs normal.

## Refactored solution

Move behavior next to the data it uses, following [Information Expert](../information-expert/) and [Tell, Don't Ask](../tell-dont-ask/). Replace setters with intention-revealing methods that enforce invariants. Keep the application service, but make it thin: load, tell the domain object what to do, save.

```typescript
type OrderStatus = "draft" | "submitted" | "shipped" | "canceled";

class OrderLine {
  constructor(
    readonly sku: string,
    readonly quantity: number,
    readonly unitPriceCents: number,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("Quantity must be a positive integer");
  }
  get subtotalCents(): number { return this.quantity * this.unitPriceCents; }
  withAdded(quantity: number): OrderLine { return new OrderLine(this.sku, this.quantity + quantity, this.unitPriceCents); }
}

class Order {
  private status: OrderStatus = "draft";
  private lines = new Map<string, OrderLine>();
  private discountPercent = 0;
  private submittedAt?: Date;

  constructor(readonly id: string, readonly customerId: string) {}

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    this.assertDraft();
    const existing = this.lines.get(sku);
    this.lines.set(sku, existing ? existing.withAdded(quantity) : new OrderLine(sku, quantity, unitPriceCents));
  }

  applyDiscount(percent: number): void {
    this.assertDraft();
    if (percent < 0 || percent > 30) throw new RangeError("Discount must be between 0 and 30 percent");
    this.discountPercent = percent;
  }

  submit(now: Date): void {
    this.assertDraft();
    if (this.lines.size === 0) throw new Error("Cannot submit an empty order");
    this.status = "submitted";
    this.submittedAt = now;
  }

  ship(): void {
    if (this.status !== "submitted") throw new Error(`Cannot ship an order that is ${this.status}`);
    this.status = "shipped";
  }

  // Derived, never stored, so it cannot drift.
  get totalCents(): number {
    const gross = [...this.lines.values()].reduce((s, l) => s + l.subtotalCents, 0);
    return Math.round(gross * (1 - this.discountPercent / 100));
  }
  get currentStatus(): OrderStatus { return this.status; }

  private assertDraft(): void {
    if (this.status !== "draft") throw new Error(`Order ${this.id} is ${this.status} and cannot change`);
  }
}

// The application service only coordinates.
class OrderApplicationService {
  constructor(private readonly orders: { get(id: string): Promise<Order>; save(o: Order): Promise<void> }) {}

  async applyDiscount(orderId: string, percent: number): Promise<void> {
    const order = await this.orders.get(orderId);
    order.applyDiscount(percent);
    await this.orders.save(order);
  }
}

// Business rules are now testable with no fakes at all.
const order = new Order("ord-1001", "cust-42");
order.addLine("FLOUR-25KG", 4, 3_250);
order.applyDiscount(10);
order.submit(new Date("2026-12-01T09:00:00Z"));
console.log(order.totalCents); // 11700
try { order.applyDiscount(15); } catch (e) { console.log((e as Error).message); } // "...is submitted and cannot change"
```

The status rules live in one place, so `forceShip` can no longer exist as written: the only way to ship is `order.ship()`, which checks the state. The total is derived, so it cannot go stale. The discount ceiling is enforced by the object every caller must go through. Persistence still happens outside the domain, through a [Repository](../repository/) and a [Data Mapper](../data-mapper/), so you keep the layering that motivated the anemic design in the first place.

A safe migration path for an existing codebase:

1. **Pick one aggregate** with the most duplicated rules, usually the central entity like `Order`.
2. **Find every setter call** on it and group them by the business action they implement.
3. **Use [Move Function](../move-function/)** to bring each action's logic onto the entity as a named method. Leave the service method delegating to it.
4. **Use [Remove Setting Method](../remove-setting-method/)** and [Encapsulate Collection](../encapsulate-collection/) to close the back doors once callers go through the new methods.
5. **Replace stored derived fields** such as `totalCents` with computed getters, using [Replace Derived Variable with Query](../replace-derived-variable-with-query/).
6. **Repeat** for the next aggregate. Do not try to convert the whole model in one release.

Watch for the opposite failure. Putting persistence, email, and HTTP calls inside `Order` does not fix anemia; it creates a [God Object](../god-object/). Domain objects should own domain rules (validations, calculations, state transitions), not infrastructure.

## When to use

A model of plain records with logic in services is a reasonable, deliberate choice in these situations:

- **The logic really is simple.** Create, read, update, and delete applications with little behavior beyond validation are well served by [Transaction Script](../transaction-script/) or [Active Record](../active-record/). Calling that anemic misses the point; there is no rich domain to model.
- **The data crosses a boundary.** [Data Transfer Objects](../data-transfer-object/), API payloads, events, and read models in [Command Query Responsibility Segregation](../command-query-responsibility-segregation/) are supposed to be plain data. Behavior on them would be misplaced.
- **You are working in a functional style.** Immutable records plus pure functions in a module that owns them is a coherent design. The test is whether the rules are in one cohesive place that controls how the data changes, not whether they are methods on a class.
- **A short-lived prototype** where you are still discovering what the domain is.

## When to not use

- **When business rules are complex and change often.** That is exactly when a [Domain Model](../domain-model/) pays off and when anemia costs the most.
- **When the same rule is enforced in several services.** Duplication is the clearest signal that the rule belongs on the object.
- **When invalid states keep appearing in production data.** Public setters are letting callers bypass rules that the object should enforce.
- **When you already pay for an ORM-mapped object model.** If you carry the mapping cost, take the benefit of putting behavior on the objects.
- **When you practice domain-driven design.** Aggregates exist to protect invariants; an aggregate with public setters protects nothing.

## Related patterns

- [Domain Model](../domain-model/): the pattern that an anemic model fails to be; objects that combine data and behavior.
- [Transaction Script](../transaction-script/): the honest alternative. If procedural logic suits the problem, use it on purpose and skip the domain model's mapping cost.
- [Service Layer](../service-layer/): legitimate when thin and coordinating; anemia sets in when it holds the business rules.
- [Tell, Don't Ask](../tell-dont-ask/): the principle that anemic code breaks by asking objects for data and deciding on their behalf.
- [Information Expert](../information-expert/): the GRASP (General Responsibility Assignment Software Patterns) heuristic that says the behavior belongs with the data.
- [Data Class](../data-class/): the code smell for a single class with only fields and accessors; an anemic model is a whole model of them.
- [Feature Envy](../feature-envy/): the smell of service methods more interested in an entity's data than their own.
- [God Object](../god-object/): where the behavior removed from anemic entities tends to accumulate, and the opposite extreme to avoid when refactoring.

## References and further reading

- Martin Fowler, "Anemic Domain Model", martinfowler.com, November 25, 2003. The article that named the anti-pattern. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Defines Domain Model, Transaction Script, and Service Layer. <https://martinfowler.com/eaaCatalog/domainModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The layered architecture with a thin application layer over a rich domain layer.
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Practical guidance on aggregates that protect their invariants.
- Martin Fowler, "TellDontAsk", martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Data Class, Feature Envy, Move Function, and Remove Setting Method. <https://refactoring.com/>
- Craig Larman, *Applying UML and Patterns*, 3rd edition, Prentice Hall, 2004. The GRASP patterns, including Information Expert.
- Wikipedia, "Anemic domain model". <https://en.wikipedia.org/wiki/Anemic_domain_model>
