---
title: Layer Supertype
slug: layer-supertype
category: enterprise-application
kind: pattern
summary: Give every class in a layer one common base type that holds the behavior they all share, such as identity, versioning, or event collection.
aliases:
  - Layer Base Class
tags:
  - poeaa
  - inheritance
  - domain-model
  - reuse
related:
  - domain-model
  - data-mapper
  - identity-field
  - active-record
  - extract-superclass
  - template-method
  - composition-over-inheritance
  - layered-architecture
---

# Layer Supertype

## Summary

A Layer Supertype is an abstract class that every class in one layer extends, so that behavior the whole layer needs is written once. Domain objects might all inherit identity and equality from an `Entity` base; data mappers might all inherit the load and save workflow from an `AbstractMapper`. The pattern is small and almost obvious, which is exactly why it is worth naming: it marks a deliberate, bounded use of inheritance rather than an accidental one.

## Also known as

Layer Base Class. Martin Fowler also uses the word "seedwork" for the small set of base classes and interfaces a team copies from project to project, and a Layer Supertype is usually the heart of it.

## Intent

Remove duplication that is shared by every type in a layer by moving it into one supertype, and give the rest of the system a single type it can rely on when it handles "any domain object" or "any mapper".

## Problem

Picture the domain layer of an ordering system built with a [Domain Model](../domain-model/) and [Data Mappers](../data-mapper/). There are a dozen entity classes: `Order`, `Customer`, `Product`, `Shipment`, `Invoice`, and so on. Each one needs the same few things:

- An identifier, assigned at creation and never changed afterward (an [Identity Field](../identity-field/)).
- Equality based on that identifier, so that two objects loaded from the same row compare as equal.
- A version number for optimistic locking, bumped by the persistence code after each successful write.
- A list of domain events raised during a business operation, drained after the transaction commits.

The first two entities implement these by hand. The third copies from the first. By the tenth, there are three slightly different `equals` methods (one compares `constructor.name`, one forgets to compare types at all), two entities that never clear their event lists, and a version field named `version` in some classes and `rowVersion` in others.

The mapper layer has the same disease. Every mapper builds an `INSERT` or an `UPDATE`, checks the version, bumps it, and publishes events. Each one does it in a slightly different order, and one of them publishes events before the write succeeds.

Nothing here is hard. It is simply repeated, and repeated code drifts. You also have no type that means "an entity", so generic infrastructure (a unit of work, an audit log, a cache) has to accept `unknown` and hope.

## Context and forces

- **Every type in the layer genuinely shares some behavior.** Identity, versioning, auditing timestamps, and event collection are the usual suspects.
- **Duplication drifts.** Ten copies of an equality method become ten subtly different equality methods.
- **Infrastructure wants a common type.** A [Unit of Work](../unit-of-work/) or a generic mapper is far simpler when it can say `T extends Entity`.
- **Inheritance is a strong coupling.** Every subclass depends on every detail of its parent, and a change to the base touches the whole layer.
- **Single inheritance is scarce.** In TypeScript, Java, and C#, a class can extend only one parent, so spending that slot on a layer base rules out other hierarchies.
- **Base classes attract clutter.** Once a shared parent exists, it is tempting to put anything that two subclasses need into it.

## Solution

Create one abstract class per layer and make every class in that layer extend it. Put into it only what is true of every member of the layer, and keep it small. Fowler's own description in *Patterns of Enterprise Application Architecture* (PoEAA) is short: when all the objects in a layer have methods you do not want duplicated, move that behavior into a common supertype.

The participants are:

- **Layer Supertype**: the abstract base class, such as `Entity` for the domain layer or `Mapper` for the data source layer. It holds shared state and behavior and often defines abstract or protected hooks for subclasses.
- **Layer members**: the concrete classes of the layer, such as `Order` or `OrderMapper`. They inherit the shared behavior and add their own.
- **Clients and infrastructure**: code that handles members through the supertype, for example a mapper base that accepts any `Entity`.

A layer can have more than one supertype when it has more than one kind of object. A domain layer frequently has an `Entity` base and a separate base for [Value Objects](../value-object/), because the two kinds have opposite equality rules. What the pattern discourages is one universal base class across layers: a `BaseObject` that domain objects, controllers, and mappers all extend has nothing meaningful in common to hold.

Layer Supertype is a narrow, intentional use of [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)). It is often combined with [Template Method](../template-method/): the supertype implements the fixed workflow and calls abstract steps that each subclass fills in, as the mapper in the example below does.

## Structure

```mermaid
classDiagram
    class Entity~TId~ {
        <<abstract>>
        +id: TId
        +version: number
        +equals(other) boolean
        #record(event)
        +pullEvents() DomainEvent[]
    }
    class Order
    class Customer
    class Mapper~T~ {
        <<abstract>>
        +findById(id) Promise~T~
        +save(entity) Promise~void~
        #toRow(entity)*
        #fromRow(row)*
    }
    class OrderMapper
    class CustomerMapper
    Entity <|-- Order
    Entity <|-- Customer
    Mapper <|-- OrderMapper
    Mapper <|-- CustomerMapper
    Mapper ..> Entity : works with any
```

Two layers, two supertypes. In the domain layer, `Entity` supplies identity, equality, versioning, and event collection to every entity. In the data source layer, `Mapper` supplies the load and save workflow, including the optimistic version check and event publication, and asks each concrete mapper only how to convert between its entity and a database row. Because `Mapper` is written against `Entity`, it can read `id` and `version` from any entity without knowing its concrete class.

## Example

First the domain supertype. It is deliberately thin: identity, equality, a version, and pending events.

```typescript
export interface DomainEvent {
  readonly type: string;
  readonly entityId: string;
  readonly occurredAt: Date;
}

export abstract class Entity<TId extends string = string> {
  private pendingEvents: DomainEvent[] = [];
  private currentVersion: number;

  protected constructor(readonly id: TId, version = 0) {
    this.currentVersion = version;
  }

  get version(): number {
    return this.currentVersion;
  }

  get isNew(): boolean {
    return this.currentVersion === 0;
  }

  equals(other: Entity<TId> | null | undefined): boolean {
    if (!other) return false;
    if (other === this) return true;
    return other.constructor === this.constructor && other.id === this.id;
  }

  protected record(type: string, occurredAt = new Date()): void {
    this.pendingEvents.push({ type, entityId: this.id, occurredAt });
  }

  pullEvents(): DomainEvent[] {
    const events = this.pendingEvents;
    this.pendingEvents = [];
    return events;
  }

  // Called by the persistence layer after a successful write.
  markPersisted(version: number): void {
    this.currentVersion = version;
  }
}
```

A concrete entity now contains only business behavior:

```typescript
export type OrderStatus = "draft" | "placed" | "canceled";
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order extends Entity {
  private lineItems: OrderLine[] = [];
  private orderStatus: OrderStatus = "draft";

  constructor(id: string, readonly customerId: string, version = 0) {
    super(id, version);
  }

  static restore(id: string, customerId: string, status: OrderStatus, lines: OrderLine[], version: number): Order {
    const order = new Order(id, customerId, version);
    order.orderStatus = status;
    order.lineItems = lines;
    return order;
  }

  get status(): OrderStatus { return this.orderStatus; }
  get lines(): readonly OrderLine[] { return this.lineItems; }
  get totalCents(): number {
    return this.lineItems.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  addLine(line: OrderLine): void {
    if (this.orderStatus !== "draft") throw new Error(`Order ${this.id} is already ${this.orderStatus}`);
    this.lineItems.push(line);
  }

  place(): void {
    if (this.lineItems.length === 0) throw new Error("Cannot place an empty order");
    this.orderStatus = "placed";
    this.record("OrderPlaced");
  }
}
```

The data source layer gets its own supertype. It owns the workflow (insert or versioned update, then mark persisted, then publish events) and leaves only the row conversion to subclasses, which is a Template Method.

```typescript
export interface Db {
  query<R>(sql: string, params: readonly unknown[]): Promise<R[]>;
  execute(sql: string, params: readonly unknown[]): Promise<number>; // rows affected
}
export interface EventPublisher { publish(events: readonly DomainEvent[]): Promise<void> }

export class ConcurrencyError extends Error {
  constructor(table: string, id: string) {
    super(`${table} ${id} was changed by someone else`);
    this.name = "ConcurrencyError";
  }
}

type PersistedRow = { id: string; version: number };

export abstract class Mapper<T extends Entity, Row extends Record<string, unknown>> {
  protected constructor(
    protected readonly db: Db,
    private readonly events: EventPublisher,
    private readonly table: string, // a constant from code, never user input
  ) {}

  protected abstract toRow(entity: T): Row;
  protected abstract fromRow(row: Row & PersistedRow): T;

  async findById(id: string): Promise<T | undefined> {
    const [row] = await this.db.query<Row & PersistedRow>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    return row ? this.fromRow(row) : undefined;
  }

  async save(entity: T): Promise<void> {
    const row = this.toRow(entity);
    const columns = Object.keys(row);
    const values = Object.values(row);
    const next = entity.version + 1;

    if (entity.isNew) {
      const slots = columns.map((_, i) => `$${i + 3}`).join(", ");
      await this.db.execute(
        `INSERT INTO ${this.table} (id, version, ${columns.join(", ")}) VALUES ($1, $2, ${slots})`,
        [entity.id, next, ...values],
      );
    } else {
      const sets = columns.map((c, i) => `${c} = $${i + 4}`).join(", ");
      const affected = await this.db.execute(
        `UPDATE ${this.table} SET version = $1, ${sets} WHERE id = $2 AND version = $3`,
        [next, entity.id, entity.version, ...values],
      );
      if (affected === 0) throw new ConcurrencyError(this.table, entity.id);
    }

    entity.markPersisted(next);
    await this.events.publish(entity.pullEvents());
  }
}
```

Each concrete mapper is now a few lines of translation:

```typescript
type OrderRow = { customer_id: string; status: string; lines: string };

export class OrderMapper extends Mapper<Order, OrderRow> {
  constructor(db: Db, events: EventPublisher) {
    super(db, events, "orders");
  }

  protected toRow(order: Order): OrderRow {
    return { customer_id: order.customerId, status: order.status, lines: JSON.stringify(order.lines) };
  }

  protected fromRow(row: OrderRow & PersistedRow): Order {
    const lines = JSON.parse(row.lines) as OrderLine[];
    return Order.restore(row.id, row.customer_id, row.status as OrderStatus, lines, row.version);
  }
}

// Usage
declare const db: Db;
declare const publisher: EventPublisher;

const orders = new OrderMapper(db, publisher);
const order = new Order(crypto.randomUUID(), "cust-42");
order.addLine({ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 });
order.place();

await orders.save(order); // INSERT with version 1, then publishes OrderPlaced
const reloaded = await orders.findById(order.id);
console.log(reloaded?.equals(order), reloaded?.version); // true 1
```

Adding a `Customer` now means writing the customer's business rules and a ten-line mapper. Identity, equality, optimistic locking, and event publication come for free and behave the same way everywhere.

## When to use

- Every class in a layer needs the same handful of behaviors, and you have already seen copies of that behavior drift apart.
- Infrastructure code (mappers, a unit of work, an audit trail, a cache) needs a common type to work against, such as "any entity".
- The shared behavior is stable and truly universal within the layer: identity, version, timestamps, event collection.
- You want a fixed workflow for every member of the layer with a few varying steps, which a supertype with template methods expresses well.
- A framework already expects a base class (an ORM model base, a controller base) and you want one place of your own between the framework and your classes.

## When to not use

- The "shared" behavior applies to only some members of the layer. Put it in a [Mixin](../mixin/), a helper, or a collaborator object instead of forcing it on everyone.
- The classes need their single inheritance slot for a real domain hierarchy, and the supertype would push that hierarchy into awkward shapes.
- The base class would span layers (a `BaseObject` for controllers, entities, and mappers alike). There is nothing meaningful to share, and the coupling is pure cost.
- The behavior is just a couple of lines that a plain function could provide. A function is easier to test and to remove later.
- You are building speculatively, before a second or third class exists. Wait for the [Rule of Three](../rule-of-three/) and then [Extract Superclass](../extract-superclass/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Shared behavior lives in exactly one place | Every subclass is coupled to every detail of the base class |
| Consistent identity, equality, and persistence behavior across the layer | Changing the base class touches the whole layer at once |
| Generic infrastructure can be typed against the supertype | Uses up the single inheritance slot in most languages |
| New classes in the layer are shorter and focus on their own rules | Base classes tend to grow into dumping grounds |
| A natural home for template methods that fix a layer-wide workflow | Readers must look in two places to understand a subclass |

The central tension is between removing duplication and avoiding the coupling that inheritance brings. A small supertype with three or four rock-solid responsibilities pays for itself quickly and almost never changes. A large one becomes the most edited, most feared file in the codebase, where a "small" change to auditing breaks forty subclasses. The discipline that keeps the pattern healthy is a strict membership test: a member belongs in the supertype only if it is true of every class in the layer, today, without exceptions or flags.

## Implementation notes

- **Keep it thin.** A good `Entity` base fits on one screen. If you find yourself adding a boolean field that only some subclasses set, the behavior belongs elsewhere.
- **One supertype per kind of object, not per project.** Entities and value objects have opposite equality semantics; give each its own base.
- **Use protected hooks rather than public setters.** In the example, `record` is protected so only the entity itself raises events, and `markPersisted` is the single, documented door the persistence layer uses.
- **Use generics for identity types.** `Entity<TId>` lets one entity use UUID strings and another use a [Branded Type](../branded-type/) without casts.
- **Mind equality across subclasses.** Comparing `constructor` in `equals` prevents an `Order` and an `Invoice` that share an id from comparing equal, but it also breaks equality for ORM-generated proxy subclasses. Decide which matters in your stack.
- **Prefer composition for orthogonal features.** Auditing, soft deletion, and multitenancy filters cut across the layer unevenly. They are better as collaborators or [Mixins](../mixin/) than as more fields in the base. This is [Composition over Inheritance](../composition-over-inheritance/) applied inside the pattern.
- **Test the supertype once, through a tiny test subclass.** Then subclass tests can trust it and focus on business rules.
- **Watch the hierarchy depth.** A layer supertype plus one level of concrete classes is easy to follow. Several intermediate abstract classes lead to the [Yo-yo Problem](../yo-yo-problem/).
- **Do not confuse it with [Active Record](../active-record/).** An Active Record base class is a layer supertype too, but one that mixes persistence into domain objects; the pattern here works equally well with domain objects that know nothing about the database.

## Known uses

- Ruby on Rails generates an `ApplicationRecord` class that all application models extend and an `ApplicationController` that all controllers extend, which gives each layer one place for shared behavior between the framework base and the application classes.
- Django supports abstract base models (`class Meta: abstract = True`) so a project can define common fields such as timestamps once for every model.
- Microsoft's .NET microservices architecture guidance (the eShopOnContainers reference application) describes "seedwork" base classes such as `Entity` and `ValueObject` that every domain class in a service extends.
- Spring Data provides `AbstractPersistable` and `AbstractAuditable` base classes for JPA entities.

## Related patterns

- [Domain Model](../domain-model/): the layer whose entities most often share an `Entity` supertype.
- [Data Mapper](../data-mapper/): mappers commonly share an abstract mapper supertype that holds the load and save workflow.
- [Identity Field](../identity-field/): the identity that an entity supertype typically owns.
- [Template Method](../template-method/): the supertype often fixes the workflow and leaves steps abstract; Layer Supertype says where the base class sits, Template Method says how it calls subclasses.
- [Extract Superclass](../extract-superclass/): the refactoring that usually introduces a layer supertype once duplication appears.
- [Active Record](../active-record/): framework base classes for Active Record are a familiar, heavier form of layer supertype.
- [Composition over Inheritance](../composition-over-inheritance/): the counterweight that keeps a supertype from swallowing behavior that only some subclasses need.
- [Layered Architecture](../layered-architecture/): defines the layers that each get their own supertype.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The original catalog entry, "Layer Supertype". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Layer Supertype", catalog summary on martinfowler.com. <https://martinfowler.com/eaaCatalog/layerSupertype.html>
- Martin Fowler, "Seedwork", martinfowler.com bliki. <https://martinfowler.com/bliki/Seedwork.html>
- Microsoft, "Seedwork (reusable base classes and interfaces for your domain model)", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/seedwork-domain-model-base-classes-interfaces>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Extract Superclass" and "Replace Superclass with Delegate". <https://martinfowler.com/books/refactoring.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. "Template Method" and the discussion of class inheritance versus object composition.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The distinction between entities and value objects that motivates separate supertypes.
- Ruby on Rails Guides, "Active Record Basics". <https://guides.rubyonrails.org/active_record_basics.html>
