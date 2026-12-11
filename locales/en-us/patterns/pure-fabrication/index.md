---
title: Pure Fabrication
slug: pure-fabrication
category: grasp
kind: pattern
summary: Invent a class that represents no domain concept so you can give it a responsibility that would hurt cohesion or coupling anywhere else.
aliases:
  - Fabricated Class
tags:
  - grasp
  - responsibility-assignment
  - object-oriented-design
  - cohesion
related:
  - information-expert
  - high-cohesion
  - low-coupling
  - indirection
  - repository
  - domain-service
  - anemic-domain-model
  - protected-variations
---

# Pure Fabrication

## Summary

Pure Fabrication says that when no class from the problem domain can take a responsibility without becoming bloated or tangled, you should make up a class that can. The new class is "fabricated" because it does not correspond to anything a domain expert would name, and "pure" because it exists only to keep the design clean. Repositories, gateways, calculators, and schedulers are the everyday results.

## Also known as

Fabricated Class. Craig Larman, who cataloged the pattern as one of the nine [GRASP](https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)) (General Responsibility Assignment Software Patterns) principles, uses only the name Pure Fabrication; "fabricated class" is common shorthand in teaching material.

## Intent

Assign a cohesive set of responsibilities to an artificial, convenience class when giving them to a domain class would violate [High Cohesion](../high-cohesion/) or [Low Coupling](../low-coupling/), so the domain classes stay focused and the technical work stays reusable.

## Problem

Start from [Information Expert](../information-expert/), the first GRASP rule: give a responsibility to the class that has the information needed to fulfill it. An `Order` knows its lines, its customer, and its status, so by that rule an `Order` should know how to save itself. It has all the data.

Follow the rule literally and an online store's `Order` class soon has a `save()` method that builds SQL, a `load(id)` static method that parses rows, a dependency on a database driver, and knowledge of the `order_lines` table schema. Then someone adds `Customer.save()`, `Product.save()`, and `Shipment.save()`, each with its own copy of connection handling, retries, and transaction logic. A change to the database client touches every domain class. A unit test of the discount rules on `Order` now needs a database, or a mock of one, because the class cannot be constructed without its driver. The domain model has become a persistence layer with some business rules hidden inside.

Persistence is the classic case, but it is not the only one. Where does the logic go that allocates the next invoice number with no gaps? That needs a sequence shared across all invoices, which no single `Invoice` owns. Where does the code go that turns an order into a PDF? Where does the algorithm go that groups order lines into parcels by warehouse and weight? Each answer from the domain model is defensible on Information Expert grounds and harmful on every other.

## Context and forces

- **Information Expert pulls responsibilities toward data.** That instinct is usually right, and it produces objects that do things instead of anemic data bags.
- **Some responsibilities are technical, not conceptual.** Saving, sending, rendering, and caching are about the machine, not the business. Mixing them into domain classes lowers cohesion.
- **Technical work tends to be general.** Code that maps objects to rows or retries an HTTP call can serve many domain classes. Duplicating it in each one raises coupling to infrastructure.
- **Some responsibilities span many objects.** Number allocation, scheduling, and batch pricing need a view no single domain object has.
- **Tests and change want small, focused classes.** A class with one reason to change is easier to test and safer to edit, which is the [Single Responsibility Principle](../single-responsibility-principle/) in another vocabulary.
- **Every invented class moves the design away from the domain.** Too many fabrications and the code reads like a list of managers and helpers instead of a model of the business.

## Solution

When Information Expert would put a responsibility in a domain class and doing so would harm cohesion, coupling, or reuse, create a new class whose only reason to exist is that responsibility. Name it for what it does (`OrderRepository`, `InvoiceNumberAllocator`, `ParcelPlanner`), give it a narrow interface, and let domain classes depend on it or be handled by it.

Larman frames this as a choice between two kinds of decomposition. Representational decomposition mirrors the domain: there is an `Order` because the business talks about orders. Behavioral decomposition groups code by what it does: there is a `ParcelPlanner` because planning parcels is a coherent job. Most objects in a good design come from the first kind. Pure Fabrication is the license to use the second kind when the first one fails.

The participants are:

- **Domain classes**: the objects that model the business, such as `Order` and `Customer`. They keep business rules and lose the technical or cross-cutting work.
- **Fabrication**: the invented class, such as `OrderRepository`. It holds one cohesive responsibility and usually has no counterpart in the domain vocabulary.
- **Clients**: the use case or [Controller](../controller-grasp/) that coordinates domain classes and fabrications to fulfill a request.

A fabrication is frequently also an [Indirection](../indirection/): placing a repository between the domain and the database decouples them. The two patterns answer different questions, though. Pure Fabrication asks "who should do this work?" and answers "a class we invent". Indirection asks "how do I keep these two things apart?" and answers "put something between them". Many fabrications serve both purposes, and many intermediaries are fabrications, but neither guarantees the other.

## Structure

```mermaid
classDiagram
    class ConfirmOrder {
        +execute(orderId) Promise~string~
    }
    class Order {
        +addLine(product, qty)
        +totalCents() number
        +confirm(invoiceNumber)
    }
    class OrderRepository {
        <<interface>>
        +findById(id) Promise~Order~
        +save(order) Promise~void~
    }
    class SqlOrderRepository {
        +findById(id) Promise~Order~
        +save(order) Promise~void~
    }
    class InvoiceNumberAllocator {
        +next(year) Promise~string~
    }
    ConfirmOrder --> Order : confirms
    ConfirmOrder --> OrderRepository : loads and saves through
    ConfirmOrder --> InvoiceNumberAllocator : asks for a number
    OrderRepository <|.. SqlOrderRepository
    SqlOrderRepository ..> Order : maps to rows
```

`ConfirmOrder` is the use case. It asks `Order` to apply business rules, which `Order` is the expert on. It hands persistence to `OrderRepository` and number allocation to `InvoiceNumberAllocator`, two classes nobody in the sales department would recognize. `Order` has no arrow to either of them: it does not know it is stored, and it does not know how numbers are chosen.

## Example

The domain class keeps its rules and nothing else:

```typescript
type OrderStatus = "draft" | "confirmed" | "canceled";

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

class Order {
  #lines: OrderLine[] = [];
  #status: OrderStatus = "draft";
  #invoiceNumber: string | null = null;

  constructor(readonly id: string, readonly customerId: string) {}

  addLine(line: OrderLine): void {
    if (this.#status !== "draft") throw new Error("Only draft orders can change");
    if (line.quantity <= 0) throw new Error("Quantity must be positive");
    this.#lines.push(line);
  }

  totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  confirm(invoiceNumber: string): void {
    if (this.#lines.length === 0) throw new Error("Cannot confirm an empty order");
    this.#status = "confirmed";
    this.#invoiceNumber = invoiceNumber;
  }

  snapshot() {
    return { id: this.id, customerId: this.customerId, status: this.#status,
             invoiceNumber: this.#invoiceNumber, lines: [...this.#lines] };
  }

  static restore(s: ReturnType<Order["snapshot"]>): Order {
    const order = new Order(s.id, s.customerId);
    order.#lines = [...s.lines];
    order.#status = s.status;
    order.#invoiceNumber = s.invoiceNumber;
    return order;
  }
}
```

The fabrications carry the work that would have bloated `Order`. The repository is defined as an interface first, so domain code depends on the idea of storage and not on SQL. A tiny `Db` type stands in for whatever database client you use:

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

interface OrderRepository {
  findById(id: string): Promise<Order | null>;
  save(order: Order): Promise<void>;
}

class SqlOrderRepository implements OrderRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Order | null> {
    const [row] = await this.db.query<{ id: string; customer_id: string; status: OrderStatus; invoice_number: string | null }>(
      "SELECT id, customer_id, status, invoice_number FROM orders WHERE id = $1", [id]);
    if (!row) return null;
    const lines = await this.db.query<{ sku: string; quantity: number; unit_price_cents: number }>(
      "SELECT sku, quantity, unit_price_cents FROM order_lines WHERE order_id = $1", [id]);
    return Order.restore({
      id: row.id, customerId: row.customer_id, status: row.status, invoiceNumber: row.invoice_number,
      lines: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unitPriceCents: l.unit_price_cents })),
    });
  }

  async save(order: Order): Promise<void> {
    const s = order.snapshot();
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO orders (id, customer_id, status, invoice_number) VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO UPDATE SET status = $3, invoice_number = $4`,
        [s.id, s.customerId, s.status, s.invoiceNumber]);
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [s.id]);
      for (const l of s.lines) {
        await tx.query("INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [s.id, l.sku, l.quantity, l.unitPriceCents]);
      }
    });
  }
}

class InvoiceNumberAllocator {
  constructor(private readonly db: Db) {}

  // Gap-free per-year sequence; the row lock serializes concurrent callers.
  async next(year: number): Promise<string> {
    const [row] = await this.db.query<{ value: number }>(
      `INSERT INTO invoice_sequences (year, value) VALUES ($1, 1)
       ON CONFLICT (year) DO UPDATE SET value = invoice_sequences.value + 1
       RETURNING value`, [year]);
    return `INV-${year}-${String(row.value).padStart(6, "0")}`;
  }
}
```

The use case coordinates them. Notice that every class has one job you can state in a sentence:

```typescript
interface InvoiceNumberSource { next(year: number): Promise<string> }

class ConfirmOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly invoiceNumbers: InvoiceNumberSource,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async execute(orderId: string): Promise<string> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    const number = await this.invoiceNumbers.next(this.clock().getUTCFullYear());
    order.confirm(number);
    await this.orders.save(order);
    return number;
  }
}
```

The payoff shows up in tests. Business rules on `Order` need no database at all, and the use case runs against an in-memory fabrication:

```typescript
class InMemoryOrderRepository implements OrderRepository {
  readonly #rows = new Map<string, ReturnType<Order["snapshot"]>>();
  async findById(id: string) { const s = this.#rows.get(id); return s ? Order.restore(s) : null; }
  async save(order: Order) { this.#rows.set(order.id, order.snapshot()); }
}

const repo = new InMemoryOrderRepository();
const draft = new Order("ord-42", "cust-7");
draft.addLine({ sku: "KETTLE-01", quantity: 2, unitPriceCents: 4_999 });
await repo.save(draft);

const fakeNumbers: InvoiceNumberSource = { next: async (year) => `INV-${year}-000001` };
const invoice = await new ConfirmOrder(repo, fakeNumbers, () => new Date("2026-03-01")).execute("ord-42");
console.log(invoice); // "INV-2026-000001"
```

## When to use

- A responsibility is technical (persistence, messaging, rendering, serialization, caching) and putting it in a domain class would drag infrastructure into the model.
- The same technical work would otherwise be repeated in several domain classes; one fabrication can serve them all.
- A responsibility needs information spread across many objects, such as allocating sequence numbers, scheduling shifts, or optimizing a delivery route.
- A domain class has become hard to construct in tests because of dependencies that serve only one of its many jobs.
- An algorithm is large and coherent enough to deserve its own name and tests, yet belongs to no single entity (a tax engine, a parcel packer, a fraud scorer).

## When to not use

- A domain class already holds the data and the behavior fits its purpose. Apply [Information Expert](../information-expert/) first; inventing an `OrderTotalCalculator` to sum an order's lines just strips `Order` of its natural behavior.
- The fabrication would be a thin pass-through with no logic of its own. That is a [Middle Man](../middle-man/), and you pay the indirection without any gain.
- You are fabricating "service" classes for every operation out of habit. The result is an [Anemic Domain Model](../anemic-domain-model/): data classes with no behavior and procedural services doing all the work.
- The fabricated class would collect unrelated jobs ("OrderManager", "OrderHelper"). A fabrication without a single responsibility is the start of a [God Object](../god-object/).
- The program is a small script or a [Transaction Script](../transaction-script/) design where there is no domain model to protect.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Domain classes stay cohesive and free of infrastructure | Adds classes that a domain expert does not recognize |
| Technical code is written once and reused across many domain classes | Overuse drains behavior from domain objects and yields an anemic model |
| Fabrications can sit behind interfaces, which makes testing and substitution easy | Readers must look in more places to follow one use case |
| Cross-object algorithms get a single, named home | Fabrications named "Manager" or "Helper" attract unrelated responsibilities |
| Aligns with layered and hexagonal designs that separate domain from infrastructure | The choice between expert and fabrication is a judgment call that teams debate |

The central tension is between Information Expert and High Cohesion. Expert says "put the behavior with the data", and that keeps a design object-oriented. Cohesion says "keep each class about one thing", and that sometimes means pulling behavior away from the data it touches. Pure Fabrication resolves the conflict for technical and cross-cutting responsibilities, and only for those. A useful test: if a domain expert would describe the behavior as something the object itself does ("an order is confirmed", "a loan accrues interest"), keep it on the domain object. If they would describe it as something done to many objects or by the system ("orders are stored", "invoices are numbered"), fabricate.

## Implementation notes

- **Name fabrications by their job.** `OrderRepository`, `ParcelPlanner`, and `InvoiceNumberAllocator` say what they do. `OrderService` and `OrderManager` say nothing and invite clutter.
- **Keep the domain unaware of the fabrication where you can.** `Order` above never imports the repository. Domain objects that call fabrications directly (`order.save()` delegating to a repository) bring the coupling back in a new form.
- **Put an interface on fabrications that touch infrastructure.** This turns the fabrication into a [Protected Variations](../protected-variations/) point and makes in-memory substitutes trivial. Fowler calls the interface-in-one-package, implementation-in-another arrangement [Separated Interface](../separated-interface/).
- **Distinguish domain services from technical fabrications.** In domain-driven design, a [Domain Service](../domain-service/) is an operation that is part of the business vocabulary but belongs to no entity ("transfer funds between accounts"). It is a fabrication in the GRASP sense, but it speaks the domain language. A repository speaks the language of storage. Keep them in separate modules.
- **Watch the ratio.** If most of your behavior lives in fabrications and your entities are getters and setters, push behavior back toward the experts.
- **Test the fabrication at its own boundary.** Run repository tests against a real database in a container, and run everything above it against an in-memory version.

## Known uses

- Larman's own examples in *Applying UML and Patterns* include a `PersistentStorage` class for saving sales and the `Cup` that rolls dice in his Monopoly case study.
- The [Repository](../repository/) and [Data Mapper](../data-mapper/) patterns, as implemented by object-relational mappers such as Hibernate, Entity Framework Core, and TypeORM, are fabrications that keep entities free of SQL.
- Spring and ASP.NET Core applications commonly separate controllers, application services, and repositories, each a fabricated role with no counterpart in the business domain.
- Java's `java.util.concurrent.ScheduledExecutorService` and similar job schedulers are fabrications for "run this later", a responsibility no business object owns.
- Template engines and serializers such as Jackson's `ObjectMapper` take rendering and serialization out of the objects being rendered.

## Related patterns

- [Information Expert](../information-expert/): the default rule that Pure Fabrication overrides when following it would hurt cohesion or coupling.
- [High Cohesion](../high-cohesion/): the main reason to fabricate; a fabrication keeps both itself and the domain class focused.
- [Low Coupling](../low-coupling/): fabrications isolate infrastructure dependencies in one place instead of spreading them across the model.
- [Indirection](../indirection/): a fabricated class is often the intermediary that decouples two parts; Indirection is about the placement, Pure Fabrication about the invention.
- [Protected Variations](../protected-variations/): putting a fabrication behind an interface shields the domain from changes in infrastructure.
- [Repository](../repository/): the most common concrete fabrication in business applications.
- [Domain Service](../domain-service/): a fabrication that is part of the domain language rather than the technical layer.
- [Anemic Domain Model](../anemic-domain-model/): the failure mode of fabricating too eagerly.

## References and further reading

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3rd edition, Prentice Hall, 2004. The chapter "GRASP: More Objects with Responsibilities" introduces Pure Fabrication alongside Indirection and Protected Variations.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Repository, Data Mapper, Gateway, and Separated Interface are all fabrications. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Repository", in the Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/repository.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Its discussions of Services and Repositories describe objects that model operations and storage rather than things.
- Martin Fowler, "AnemicDomainModel", 2003. The warning about moving all behavior into service classes. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Rebecca Wirfs-Brock and Alan McKean, *Object Design: Roles, Responsibilities, and Collaborations*, Addison-Wesley, 2002. Responsibility-driven design, the tradition GRASP builds on.
- Wikipedia, "GRASP (object-oriented design)". <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
