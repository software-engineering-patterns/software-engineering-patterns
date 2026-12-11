---
title: Factory
slug: factory
category: domain-driven-design
kind: pattern
summary: An object or method whose only job is to create a complex domain object or a whole aggregate in a valid state, so that clients ask for what they need without knowing how it is assembled.
aliases:
  - Domain Factory
  - Aggregate Factory
tags:
  - domain-driven-design
  - object-creation
  - invariants
  - aggregates
related:
  - aggregate
  - repository
  - factory-method
  - abstract-factory
  - builder
  - smart-constructor
  - value-object
  - replace-constructor-with-factory-function
---

# Factory

## Summary

In domain-driven design, a Factory encapsulates the creation of a complex object or an entire aggregate. The client states its intent ("create a shipment for this order") and receives a complete object that already satisfies every invariant. The assembly steps, the choice of parts, and the rules that make the result valid stay inside the factory instead of leaking into application code.

## Also known as

Domain Factory, Aggregate Factory. Eric Evans uses the plain name "Factory" and notes that it can take the form of a standalone object, a factory method on an aggregate root, or a factory method on a related object.

## Intent

Separate the responsibility of creating a complex domain object from the responsibility of being that object, so that construction is atomic, the result is always valid, and clients depend on what is created rather than on how.

## Problem

A warehouse system creates a `Shipment` for each order. A shipment is an [Aggregate](../aggregate/): it owns parcels, each parcel has a weight limit set by the carrier, every parcel gets a tracking number, and the destination must be a region the carrier serves. The first version builds shipments in the application service:

1. Create an empty shipment.
2. Loop over order lines, start a new parcel whenever the weight would exceed the limit.
3. Ask the carrier gateway for tracking numbers.
4. Check the destination.
5. Save.

The same steps then appear in the returns flow and in a back-office tool for splitting shipments. One copy forgets the weight limit. Another saves the shipment before it has tracking numbers, so for a moment the database holds a shipment that violates the business rules, and a reporting job picks it up. The `Shipment` class exposes setters for parcels and tracking numbers, because the outside code needed them, so nothing stops further misuse.

The aggregate's constructor cannot fix this on its own. Splitting lines into parcels needs carrier rules, and tracking numbers come from a gateway, so a constructor that did all of that would drag infrastructure and policy into the entity.

## Context and forces

- **Aggregates must be valid from birth.** An [invariant](https://en.wikipedia.org/wiki/Class_invariant) that holds "after you call these five methods in order" is not an invariant. Creation should be one atomic step that either produces a valid object or fails.
- **Creation logic can be bigger than the object's behavior.** Choosing parts, applying policies, and generating identities is a responsibility of its own.
- **Clients should not know the internals.** If application code assembles parcels, it is coupled to the aggregate's internal structure, which the aggregate is supposed to hide.
- **Constructors are limited.** In TypeScript a constructor cannot be async, cannot have a descriptive name, and always returns an instance of its own class.
- **Reconstitution is different from creation.** Loading a stored shipment must not re-run creation rules or generate new tracking numbers.
- **More types, more indirection.** A factory per class adds files and names that may buy nothing for simple objects.

## Solution

Move creation into a dedicated element whose name and signature speak the ubiquitous language. Evans gives three shapes:

- **Standalone factory**: a separate object (often in the domain layer, sometimes with ports to infrastructure) that builds an aggregate. Use it when creation needs collaborators or policy the aggregate should not know about.
- **Factory method on an aggregate root**: for example, `Order.place(...)` as a static method, or an instance method like `customer.openSupportTicket(...)` that creates a new aggregate using data from an existing one.
- **Factory method on another object**: when one aggregate is the natural producer of another, such as a `Calendar` scheduling a `CalendarEntry`.

Whatever the shape, follow these rules:

- Creation is atomic. The factory either returns a valid aggregate or throws. It never returns something half-built.
- The aggregate's own constructor becomes private or internal, so the factory is the only way in for new instances.
- The factory enforces the invariants that span the whole aggregate. Each part (such as a [Value Object](../value-object/)) still validates itself.
- The factory's interface describes the client's intent and takes domain types, not database rows.
- Reconstituting an existing aggregate from storage is a separate path, usually used only by the [Repository](../repository/), and it skips creation-time rules like identity generation.

The participants are the **client** (usually an application service), the **factory**, the **product** (the aggregate and its parts), and any **policies or ports** the factory needs, such as an identity generator or a carrier rate table.

## Structure

```mermaid
classDiagram
    class ShipmentFactory {
        +createFor(order, destination) Promise~Shipment~
    }
    class Shipment {
        -constructor()
        +static create(...)
        +static reconstitute(snapshot)
        +markDispatched()
    }
    class Parcel
    class CarrierPolicy {
        +maxParcelWeightGrams
        +serves(region)
    }
    class TrackingNumbers {
        <<interface>>
        +next(count)
    }
    ApplicationService --> ShipmentFactory : asks to create
    ShipmentFactory --> CarrierPolicy : applies
    ShipmentFactory --> TrackingNumbers : reserves
    ShipmentFactory --> Shipment : creates
    Shipment "1" *-- "1..*" Parcel
    ShipmentRepository --> Shipment : reconstitutes
```

The application service hands the factory an order and a destination. The factory applies the carrier policy, splits items into parcels, reserves tracking numbers, and passes the finished parts to a creation function on `Shipment` that checks the aggregate-wide invariants. The repository uses a different entry point, `reconstitute`, to rebuild stored shipments without re-running creation logic.

## Example

```typescript
// ---- Value objects and parts ----
export class Weight {
  private constructor(readonly grams: number) {}
  static ofGrams(grams: number): Weight {
    if (!Number.isInteger(grams) || grams <= 0) throw new Error(`Invalid weight: ${grams}`);
    return new Weight(grams);
  }
}

export interface ShippableItem { sku: string; quantity: number; unitWeight: Weight }
export interface Parcel { trackingNumber: string; items: ShippableItem[]; totalGrams: number }
export interface Address { line1: string; city: string; postalCode: string; region: string }

// ---- The aggregate: private constructor, two explicit entry points ----
export class Shipment {
  private constructor(
    readonly id: string,
    readonly orderId: string,
    readonly destination: Address,
    private readonly parcels: readonly Parcel[],
    private status: "pending" | "dispatched",
  ) {}

  /** Creation: checks aggregate-wide invariants. Used by factories. */
  static create(id: string, orderId: string, destination: Address, parcels: Parcel[]): Shipment {
    if (parcels.length === 0) throw new Error("A shipment needs at least one parcel");
    const tracking = new Set(parcels.map((p) => p.trackingNumber));
    if (tracking.size !== parcels.length) throw new Error("Tracking numbers must be unique");
    return new Shipment(id, orderId, destination, parcels, "pending");
  }

  /** Reconstitution: trusts stored data. Used only by the repository. */
  static reconstitute(snapshot: ShipmentSnapshot): Shipment {
    return new Shipment(snapshot.id, snapshot.orderId, snapshot.destination, snapshot.parcels, snapshot.status);
  }

  get parcelCount(): number { return this.parcels.length; }
  get trackingNumbers(): string[] { return this.parcels.map((p) => p.trackingNumber); }

  markDispatched(): void {
    if (this.status === "dispatched") throw new Error(`Shipment ${this.id} already dispatched`);
    this.status = "dispatched";
  }
}

export interface ShipmentSnapshot {
  id: string; orderId: string; destination: Address; parcels: Parcel[]; status: "pending" | "dispatched";
}
```

The standalone factory holds the creation policy: which carrier rules apply, how items are split into parcels, and where identities come from.

```typescript
export interface CarrierPolicy {
  maxParcelGrams: number;
  servesRegion(region: string): boolean;
}
export interface TrackingNumberSource { reserve(count: number): Promise<string[]> }
export interface IdGenerator { next(): string }

export class UnserviceableDestinationError extends Error {}

export class ShipmentFactory {
  constructor(
    private readonly carrier: CarrierPolicy,
    private readonly tracking: TrackingNumberSource,
    private readonly ids: IdGenerator,
  ) {}

  async createFor(orderId: string, items: ShippableItem[], destination: Address): Promise<Shipment> {
    if (!this.carrier.servesRegion(destination.region)) {
      throw new UnserviceableDestinationError(`Carrier does not serve ${destination.region}`);
    }

    const groups = this.packIntoParcels(items);
    const numbers = await this.tracking.reserve(groups.length);
    const parcels = groups.map((group, i) => ({
      trackingNumber: numbers[i]!,
      items: group,
      totalGrams: group.reduce((sum, it) => sum + it.unitWeight.grams * it.quantity, 0),
    }));

    return Shipment.create(this.ids.next(), orderId, destination, parcels);
  }

  // First-fit packing, one unit at a time, so no parcel exceeds the carrier limit.
  private packIntoParcels(items: ShippableItem[]): ShippableItem[][] {
    const limit = this.carrier.maxParcelGrams;
    const parcels: { items: Map<string, ShippableItem>; grams: number }[] = [];

    for (const item of items) {
      if (item.unitWeight.grams > limit) throw new Error(`${item.sku} exceeds the parcel weight limit`);
      for (let unit = 0; unit < item.quantity; unit++) {
        let target = parcels.find((p) => p.grams + item.unitWeight.grams <= limit);
        if (!target) {
          target = { items: new Map(), grams: 0 };
          parcels.push(target);
        }
        const existing = target.items.get(item.sku);
        target.items.set(item.sku, { ...item, quantity: (existing?.quantity ?? 0) + 1 });
        target.grams += item.unitWeight.grams;
      }
    }
    return parcels.map((p) => [...p.items.values()]);
  }
}
```

The application service now states its intent in one line and never touches parcels or tracking numbers:

```typescript
declare const shipments: { save(shipment: Shipment): Promise<void> };

const factory = new ShipmentFactory(
  { maxParcelGrams: 20_000, servesRegion: (region) => ["US-CA", "US-OR", "US-WA"].includes(region) },
  { reserve: async (count) => Array.from({ length: count }, (_, i) => `1Z999AA1${String(i).padStart(8, "0")}`) },
  { next: () => crypto.randomUUID() },
);

const shipment = await factory.createFor(
  "order-7781",
  [
    { sku: "DESK-OAK", quantity: 1, unitWeight: Weight.ofGrams(18_000) },
    { sku: "LAMP-01", quantity: 2, unitWeight: Weight.ofGrams(1_500) },
  ],
  { line1: "100 Main St", city: "Portland", postalCode: "97201", region: "US-OR" },
);

await shipments.save(shipment);
console.log(shipment.parcelCount, shipment.trackingNumbers); // 2 parcels: the desk with one lamp, then the second lamp
```

A test for the packing rule needs only the factory and two trivial fakes. A test for `Shipment.markDispatched` uses `Shipment.reconstitute` with a snapshot and never touches the factory.

## When to use

- Creating an aggregate involves several parts, policies, or generated identities, and getting any of them wrong leaves it invalid.
- The same creation logic is needed by several use cases or adapters.
- Creation needs collaborators (identity sources, rate tables, reference data) that the aggregate itself should not depend on.
- One aggregate is naturally created from another, as when a customer opens a ticket or a calendar schedules an entry. Use a factory method on the existing aggregate.
- Construction must be asynchronous or must choose among several concrete types, which a TypeScript constructor cannot do.

## When to not use

- For simple objects whose constructor (or a static `create` function) can validate all invariants with the arguments alone. A [Smart Constructor](../smart-constructor/) is enough.
- When the only motivation is to avoid `new` for style reasons. A factory that forwards its arguments to a constructor is noise.
- For loading existing objects from storage. That is reconstitution, the [Repository](../repository/)'s job, and it must not re-run creation policy.
- When the complexity is in configuring many optional parts step by step, especially in tests. A [Builder](../builder/) or a test data builder fits better.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Aggregates are valid from the moment they exist | Adds a type and an indirection for every complex aggregate |
| Creation policy has one home, named in domain language | Creation rules can drift away from the aggregate they protect |
| Clients are decoupled from the aggregate's internal structure | Needs a private constructor or module conventions to prevent bypassing |
| Creation can be async and can use infrastructure ports | Tempting to grow into a general-purpose service locator |
| Creation and reconstitution are clearly separated | Two entry points to keep consistent as the aggregate evolves |

The central tension is where an invariant lives. Rules about the finished aggregate (unique tracking numbers, at least one parcel) belong to the aggregate, so they hold no matter who creates it. Rules about how to choose the parts (carrier limits, packing strategy) belong to the factory, because they are policy rather than identity. When you put aggregate invariants only in the factory, any other creation path can bypass them; when you put policy in the aggregate, it accumulates dependencies it should not have. The example splits them accordingly: `Shipment.create` guards the aggregate, `ShipmentFactory` applies policy.

## Implementation notes

- **DDD Factory versus Gang of Four factories.** [Factory Method](../factory-method/) and [Abstract Factory](../abstract-factory/) are about letting subclasses or families decide which concrete class to instantiate, for flexibility and polymorphism. The DDD Factory is about the integrity of complex creation. A DDD factory may use those patterns internally, but its point is valid aggregates, not swappable products.
- **Factory versus Builder.** A [Builder](../builder/) assembles an object step by step under client control, then produces it. A DDD factory takes the client's intent in one call and decides the steps itself.
- **Factory versus Smart Constructor.** A [Smart Constructor](../smart-constructor/) validates a single value from its inputs. A factory coordinates many parts and may consult policies or ports.
- **Hiding the constructor.** TypeScript's `private constructor` works when the creation function is a static method on the class. For standalone factories, have the factory call a static `create` method that checks invariants, as the example does, or keep the constructor internal to a module and export only the factory.
- **Identity.** Decide whether the factory assigns identity (as here) or whether the client passes one in. Client-generated identities help idempotency for retried commands.
- **Failure.** Throw a specific domain error or return a result type. Never return `null` or a partially filled object.
- **Refactoring toward a factory.** [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/) is the small, mechanical first step; extracting a standalone factory usually follows when creation gathers collaborators.

## Known uses

- Vaughn Vernon's *Implementing Domain-Driven Design* shows factory methods on aggregate roots in its sample contexts, such as a `Calendar` that schedules `CalendarEntry` instances and a `Forum` that starts a `Discussion`; the IDDD_Samples repository contains the code.
- Object-relational mappers support the split between creation and reconstitution: Entity Framework Core can bind to private constructors, and the Jakarta Persistence specification (implemented by Hibernate) accepts a protected no-argument constructor, so the public creation path can stay a factory.

## Related patterns

- [Aggregate](../aggregate/): the usual product of a DDD factory; the factory ensures it starts life consistent.
- [Repository](../repository/): handles the other half of the life cycle, storing and reconstituting existing aggregates.
- [Factory Method](../factory-method/): the Gang of Four pattern for deferring the choice of concrete class to subclasses.
- [Abstract Factory](../abstract-factory/): the Gang of Four pattern for creating families of related objects.
- [Builder](../builder/): step-by-step construction under client control.
- [Smart Constructor](../smart-constructor/): validation at construction for single values, often used for the parts a factory assembles.
- [Value Object](../value-object/): the self-validating parts of most aggregates.
- [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/): the refactoring that introduces a named creation function.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 6, "The Life Cycle of a Domain Object". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 11, "Factories". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The source of Factory Method, Abstract Factory, and Builder.
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Shows constrained construction of domain types in a functional style. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, "Replace Constructor with Factory Function".
- Wikipedia, "Factory (object-oriented programming)". <https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
- Vaughn Vernon, IDDD_Samples, GitHub. <https://github.com/VaughnVernon/IDDD_Samples>
