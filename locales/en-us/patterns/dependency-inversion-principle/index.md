---
title: Dependency Inversion Principle
slug: dependency-inversion-principle
category: principles
kind: principle
summary: Make high-level policy own the abstractions it needs, and make low-level details such as databases and APIs depend on those abstractions, instead of the other way around.
aliases:
  - DIP
tags:
  - solid
  - architecture
  - coupling
  - abstraction
related:
  - dependency-injection
  - inversion-of-control
  - hexagonal-architecture
  - clean-architecture
  - separated-interface
  - interface-segregation-principle
  - stable-abstractions-principle
  - hollywood-principle
---

# Dependency Inversion Principle

## Summary

The Dependency Inversion Principle (DIP) says that the important parts of your system, the business rules, should not depend on the replaceable parts, such as the database, the message broker, or a vendor SDK. Both should depend on an abstraction, and that abstraction belongs to the business side. The source-code dependency then points from the details toward the policy, opposite to the direction in which control flows at runtime. That reversal is the "inversion".

## Statement

Robert C. Martin's two-part statement is:

> A. High-level modules should not depend on low-level modules. Both should depend on abstractions.
>
> B. Abstractions should not depend on details. Details should depend on abstractions.

It is the "D" in SOLID. Part A is about the direction of dependencies between modules. Part B is about what an abstraction may mention: an interface for storing orders should talk about orders, not about SQL rows or HTTP status codes.

## Origin

Martin introduced the principle in a 1996 *C++ Report* article, "The Dependency Inversion Principle", and developed it in *Agile Software Development* (2002). He contrasted it with the traditional layered style of structured design, in which a top-level policy module calls mid-level modules, which call low-level utility modules, and each layer imports the one below. In that style, a change in a low-level module can force changes all the way up, and the high-level policy cannot be reused without dragging its utilities along.

Martin observed that well-designed object-oriented programs invert this: the policy declares an interface, and the utility implements it. He later made this the backbone of *Clean Architecture* (2017) as the "Dependency Rule": source code dependencies point only inward, toward higher-level policy. Alistair Cockburn's [Hexagonal Architecture](../hexagonal-architecture/) (ports and adapters) and Jeffrey Palermo's [Onion Architecture](../onion-architecture/) are architectural expressions of the same idea.

## Explanation

Every function call has two directions: the direction of control (who calls whom at runtime) and the direction of source-code dependency (who imports whom). In naive code they point the same way. `OrderService` calls `PostgresOrderTable`, so `order-service.ts` imports `postgres-order-table.ts`. The business rule now knows about Postgres.

DIP keeps the runtime call the same and flips the import. The order module declares an `OrderRepository` interface in its own terms. The Postgres module imports that interface and implements it. At runtime, `OrderService` still calls into Postgres code. At compile time, the Postgres code depends on the order module, and the order module depends on nothing infrastructural.

Why go to this trouble?

- **Stability.** Business policy changes for business reasons. Infrastructure changes for technical reasons: a library upgrade, a database migration, a new cloud provider. DIP stops technical churn from rippling into policy.
- **Testability.** Policy that depends on an abstraction can be tested with an in-memory implementation, in milliseconds, with no network.
- **Deferral.** You can write and test the business rules before deciding which database or queue to use.
- **Reuse and replacement.** The same policy can run with different details: a real payment provider in production, a sandbox in staging.

The word "abstraction" is easy to misread. An interface generated from a concrete class, with the same method names and the same vendor-specific types, does not invert anything. Part B matters: the abstraction must be shaped by the needs of the high-level module and expressed in its vocabulary. Ownership matters too. If the interface lives in the infrastructure package, the policy still imports infrastructure. The interface should live with the policy, a pattern Martin Fowler calls [Separated Interface](../separated-interface/).

DIP is easily confused with three nearby ideas:

- **[Dependency Injection](../dependency-injection/)** is a technique: an object receives its collaborators from outside instead of constructing them. It is the usual way to supply implementations of inverted abstractions, though you can inject concrete classes and invert nothing.
- **[Inversion of Control](../inversion-of-control/)** is the broader idea that a framework calls your code rather than your code calling a library, often summarized as the [Hollywood Principle](../hollywood-principle/): "don't call us, we'll call you".
- **DIP** is a rule about the direction of source-code dependencies and about who owns abstractions.

## Example

An order fulfillment workflow decides how to ship paid orders. The first version imports infrastructure directly.

```typescript
// fulfillment/fulfill-order.ts (before)
import { Pool } from "pg";
import { ShipFastClient } from "shipfast-sdk";
import nodemailer from "nodemailer";

export class FulfillOrder {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  private readonly carrier = new ShipFastClient({ apiKey: process.env.SHIPFAST_KEY! });
  private readonly mail = nodemailer.createTransport({ host: "smtp.internal" });

  async run(orderId: string): Promise<void> {
    const { rows } = await this.pool.query("SELECT * FROM orders WHERE id = $1", [orderId]);
    const order = rows[0];
    if (order.status !== "paid") return;
    const weight = order.items.reduce((g: number, i: any) => g + i.weight_grams * i.qty, 0);
    const label = await this.carrier.createLabel({ to: order.shipping_address, grams: weight, service: weight > 20_000 ? "FREIGHT" : "PARCEL" });
    await this.pool.query("UPDATE orders SET status = 'shipped', tracking = $2 WHERE id = $1", [orderId, label.trackingNumber]);
    await this.mail.sendMail({ to: order.email, subject: "Your order shipped", text: label.trackingUrl });
  }
}
```

The business rule here is small and valuable: only paid orders ship, heavy orders go by freight, the customer gets a tracking link. It is buried in SQL column names, a vendor SDK's types, and SMTP. You cannot test it without a database, a carrier sandbox, and a mail server. Switching carriers means editing the fulfillment policy.

After inversion, the fulfillment module states what it needs, in its own language.

```typescript
// fulfillment/ports.ts: owned by the high-level module
export interface OrderItem { sku: string; weightGrams: number; quantity: number }
export interface Address { name: string; line1: string; city: string; postalCode: string; country: string }
export interface FulfillableOrder {
  id: string;
  status: "pending" | "paid" | "shipped" | "canceled";
  customerEmail: string;
  shipTo: Address;
  items: OrderItem[];
}

export interface Orders {
  find(orderId: string): Promise<FulfillableOrder | undefined>;
  markShipped(orderId: string, trackingNumber: string): Promise<void>;
}

export type ServiceLevel = "parcel" | "freight";
export interface Shipment { trackingNumber: string; trackingUrl: string }

export interface Carrier {
  ship(to: Address, totalGrams: number, level: ServiceLevel): Promise<Shipment>;
}

export interface CustomerNotifier {
  orderShipped(email: string, orderId: string, shipment: Shipment): Promise<void>;
}
```

```typescript
// fulfillment/fulfill-order.ts: pure policy, no infrastructure imports
const FREIGHT_THRESHOLD_GRAMS = 20_000;

export class FulfillOrder {
  constructor(
    private readonly orders: Orders,
    private readonly carrier: Carrier,
    private readonly notifier: CustomerNotifier,
  ) {}

  async run(orderId: string): Promise<"shipped" | "skipped"> {
    const order = await this.orders.find(orderId);
    if (!order || order.status !== "paid") return "skipped";

    const grams = order.items.reduce((sum, i) => sum + i.weightGrams * i.quantity, 0);
    const level: ServiceLevel = grams > FREIGHT_THRESHOLD_GRAMS ? "freight" : "parcel";

    const shipment = await this.carrier.ship(order.shipTo, grams, level);
    await this.orders.markShipped(order.id, shipment.trackingNumber);
    await this.notifier.orderShipped(order.customerEmail, order.id, shipment);
    return "shipped";
  }
}
```

The details depend on the policy's abstractions. An [Adapter](../adapter/) translates between the port and the vendor.

```typescript
// infrastructure/shipfast-carrier.ts: imports fulfillment, never the reverse
interface ShipFastApi {
  createLabel(req: { to: Address; grams: number; service: "PARCEL" | "FREIGHT" }): Promise<{
    trackingNumber: string;
    trackingUrl: string;
  }>;
}

export class ShipFastCarrier implements Carrier {
  constructor(private readonly api: ShipFastApi) {}

  async ship(to: Address, totalGrams: number, level: ServiceLevel): Promise<Shipment> {
    const label = await this.api.createLabel({
      to,
      grams: totalGrams,
      service: level === "freight" ? "FREIGHT" : "PARCEL",
    });
    return { trackingNumber: label.trackingNumber, trackingUrl: label.trackingUrl };
  }
}
```

The composition root, usually `main.ts`, is the one place that knows every concrete type. Tests use in-memory implementations of the same ports.

```typescript
// test/fulfill-order.test.ts
class InMemoryOrders implements Orders {
  readonly trackingNumbers = new Map<string, string>();
  constructor(private readonly byId = new Map<string, FulfillableOrder>()) {}
  async find(id: string) { return this.byId.get(id); }
  async markShipped(id: string, trackingNumber: string) {
    const o = this.byId.get(id);
    if (o) this.byId.set(id, { ...o, status: "shipped" });
    this.trackingNumbers.set(id, trackingNumber);
  }
}

const shipped: ServiceLevel[] = [];
const fakeCarrier: Carrier = {
  ship: async (_to, _grams, level) => {
    shipped.push(level);
    return { trackingNumber: "TRK1", trackingUrl: "https://track.example/TRK1" };
  },
};
const silentNotifier: CustomerNotifier = { orderShipped: async () => {} };

const orders = new InMemoryOrders(new Map([["o-1", {
  id: "o-1", status: "paid", customerEmail: "ana@example.com",
  shipTo: { name: "Ana", line1: "1 Main St", city: "Springfield", postalCode: "12345", country: "US" },
  items: [{ sku: "SOFA-3", weightGrams: 45_000, quantity: 1 }],
}]]));

const outcome = await new FulfillOrder(orders, fakeCarrier, silentNotifier).run("o-1");
console.assert(outcome === "shipped" && shipped[0] === "freight", "heavy orders go by freight");
```

Note what the port does not contain: no `PARCEL` string constants from the vendor, no SQL rows, no SMTP options. Switching to another carrier means writing another adapter. `FulfillOrder` and its tests stay as they are.

## When to use

- Business rules depend on infrastructure that changes for its own reasons: databases, queues, payment or shipping providers, email services, cloud SDKs.
- You want to test domain policy quickly and deterministically, without external systems.
- A vendor or technology choice is uncertain or likely to change, and you want the decision to be cheap to reverse.
- Several teams work on policy and infrastructure separately and need a stable contract between them.
- You are building a library or framework and want users to plug in their own implementations.

## When to not use

- Simple CRUD (create, read, update, delete) applications where there is little policy to protect, and the "business logic" is the database schema.
- Dependencies that are stable and universal, such as the language's standard library, `Date`, or `Math`. Wrapping them adds noise without protection.
- Short-lived scripts, prototypes, and spikes where speed of writing matters more than replaceability.
- When the only implementation will ever be the current one and testing against it is cheap, for example an embedded database used in tests.
- When the abstraction would just mirror one vendor's API. That moves the coupling without reducing it.

## Applying the principle

1. **Identify the policy.** Find the code that encodes business decisions, and the infrastructure it reaches for.
2. **Write the port from the policy's point of view.** Name it after the need (`Carrier`, `Orders`), use domain types, and include only the operations this policy calls. This is where the [Interface Segregation Principle](../interface-segregation-principle/) helps.
3. **Place the interface with the policy.** The infrastructure package imports it. Check with a dependency rule in your build or linter that domain modules never import infrastructure modules; an [Architecture Fitness Function](../architecture-fitness-function/) can enforce this automatically.
4. **Implement adapters at the edge.** Translate between domain types and vendor types inside the adapter, not in the policy.
5. **Wire in one composition root.** Use constructor injection by hand; reach for a container only when the object graph grows large.
6. **Test both sides.** Unit test the policy with fakes. Run integration tests against each adapter with the real dependency, so the fakes do not drift from reality.

## Misapplication and limits

- **Interfaces for everything.** An `IUserService` with exactly one `UserService` implementation, created only by habit, adds a file and a jump in the editor, and inverts nothing if both live in the same module.
- **Abstractions shaped like the detail.** A `DatabasePort` with `query(sql: string)` leaks the detail through the abstraction and violates part B.
- **Wrong ownership.** Putting the interfaces in a shared "contracts" or infrastructure package can recreate the original dependency, now with an extra hop.
- **Container worship.** Heavy reliance on reflection-based injection containers can hide the dependency graph. DIP is about structure; plain constructors usually suffice.
- **Lowest common denominator.** An abstraction designed to fit every possible vendor can lose features you actually need, such as transactions, streaming, or batch operations. Design for your policy's needs, not for hypothetical substitutes.
- **Leaky abstractions are unavoidable at times.** Latency, partial failure, and consistency semantics of the real dependency still matter. A port cannot make a remote call behave like a local one; see [Leaky Abstraction](../leaky-abstraction/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Business policy is insulated from infrastructure churn | More types, files, and indirection |
| Fast, deterministic tests of domain logic | Fakes can drift from real behavior without integration tests |
| Technology decisions can be deferred or reversed | Navigating from call site to implementation takes extra steps |
| Clear architectural boundaries that can be enforced by tooling | Poorly designed ports leak details or block needed features |
| Enables plugins and alternative implementations | Overkill for thin applications with little policy |

The central tension is between directness and protection. Calling the database directly is the shortest path from intention to working code, and it welds your rules to today's technology. Inverting the dependency costs an interface, an adapter, and some wiring, and buys you rules that can be tested, reasoned about, and kept when the technology changes. Spend that cost where the policy is valuable and the details are volatile.

## Related patterns

- [Dependency Injection](../dependency-injection/): the common mechanism for supplying implementations of inverted abstractions.
- [Inversion of Control](../inversion-of-control/) and [Hollywood Principle](../hollywood-principle/): broader ideas about who controls the flow; DIP is about the direction of source dependencies.
- [Hexagonal Architecture](../hexagonal-architecture/) and [Clean Architecture](../clean-architecture/): architectures built on DIP, with ports owned by the core and adapters at the edge.
- [Separated Interface](../separated-interface/): Fowler's pattern for defining an interface in one package and implementing it in another.
- [Interface Segregation Principle](../interface-segregation-principle/): keeps ports narrow and client-shaped.
- [Stable Abstractions Principle](../stable-abstractions-principle/): DIP at the package level; stable packages should be abstract.
- [Adapter](../adapter/): the usual implementation of a port in terms of a vendor API.
- [Open-Closed Principle](../open-closed-principle/): inverted dependencies are what let new implementations plug in without modifying the policy.

## References and further reading

- Robert C. Martin, "The Dependency Inversion Principle", *C++ Report*, 1996.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, chapter 11, "DIP: The Dependency Inversion Principle". <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", martinfowler.com, 2004. <https://martinfowler.com/articles/injection.html>
- Brett L. Schuchert, "DIP in the Wild", martinfowler.com, 2013. <https://martinfowler.com/articles/dipInTheWild.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Describes Separated Interface.
- Microsoft, "Architectural principles", .NET architecture guides. Covers dependency inversion and explicit dependencies. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009.
- Wikipedia, "Dependency inversion principle". <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
