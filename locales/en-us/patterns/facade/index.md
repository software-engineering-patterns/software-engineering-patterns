---
title: Facade
slug: facade
category: object-oriented-design
kind: pattern
summary: Provide one simple, task-oriented interface in front of a complicated subsystem so most clients never need to learn the subsystem's many classes.
aliases: []
tags:
  - gof
  - structural
  - encapsulation
  - layering
related:
  - adapter
  - mediator
  - remote-facade
  - gateway
  - api-gateway
  - service-layer
  - wrapper-facade
  - law-of-demeter
---

# Facade

## Summary

A facade is an object that offers a few high-level operations ("place this order", "convert this video", "send this invoice") and carries them out by coordinating several lower-level classes. Clients call the facade instead of learning which objects to create, in what order to call them, and how to clean up when something fails. The subsystem stays fully available for the few clients that need its details; the facade just makes the common path short.

## Intent

Provide a unified interface to a set of interfaces in a subsystem. A facade defines a higher-level interface that makes the subsystem easier to use. It reduces the number of objects clients must know about, and so reduces coupling between clients and the subsystem's internals, without hiding the subsystem from clients that need it.

## Problem

Placing an order in your store involves five modules, each owned by a different team: inventory (reserve stock), pricing (compute tax and discounts), payments (authorize a card), fulfillment (create a shipment), and notifications (send the confirmation email). Each module has a reasonable API of its own. The trouble is in the callers.

The web checkout controller calls all five in the right order, with the right compensations: if the payment authorization fails, release the stock reservation; if creating the shipment fails, void the authorization and release the stock. Then the mobile API needed checkout and copied the controller. Then customer support built a "place order on behalf of customer" screen and copied it again. Then the subscription renewal job copied it a fourth time, but forgot to release reservations when payment fails, so stock leaks out of the sellable pool every night.

Four callers now know the internal choreography of five subsystems. When payments changed its authorization API, four places broke. Nobody can say with confidence what the canonical order-placement sequence is, because there are four of them.

## Context and forces

- **Subsystems are rich for good reasons.** Inventory, payments, and fulfillment each need fine-grained operations for their own use cases.
- **Most clients want the common task.** The web, mobile, support, and renewal callers all want "place an order", not the five steps behind it.
- **Choreography is knowledge.** The order of calls and the compensations on failure are business rules and belong in one place.
- **Coupling spreads.** Every client that calls subsystem classes directly is another place that breaks when those classes change.
- **Some clients need the details.** The warehouse tool really does need inventory's fine-grained reservation API, so hiding the subsystem completely would be wrong.
- **One more layer is one more thing to maintain.** A facade that merely renames methods adds indirection with no benefit.

## Solution

Create a facade class whose methods correspond to tasks clients actually perform. The facade knows which subsystem objects are responsible for each part of the task and calls them in the right order, handling the glue (data mapping, compensation, sequencing). Subsystem classes do not know the facade exists. Clients that want the simple path depend on the facade; clients that need more can still use the subsystem directly.

The participants are:

- **Facade**: the simplified entry point, for example `OrderPlacement` with `placeOrder`. It delegates to subsystem objects and owns the sequencing between them.
- **Subsystem classes**: `InventoryService`, `PricingService`, `PaymentService`, `FulfillmentService`, `NotificationService`. They do the real work and have no reference to the facade.
- **Clients**: the web controller, the mobile API, the support tool, and the renewal job, each now calling one method.

A facade is a tool for [information hiding](../information-hiding/) at the level of a subsystem, and it helps clients follow the [Law of Demeter](../law-of-demeter/): talk to one collaborator instead of reaching through it to five.

## Structure

```mermaid
classDiagram
    class WebCheckout
    class RenewalJob
    class OrderPlacement {
        +placeOrder(request) Promise~PlacedOrder~
    }
    class InventoryService {
        +reserve(lines) Promise~Reservation~
        +release(reservationId) Promise~void~
    }
    class PricingService {
        +price(lines, address) Promise~PriceBreakdown~
    }
    class PaymentService {
        +authorize(token, cents) Promise~Authorization~
        +void(authorizationId) Promise~void~
    }
    class FulfillmentService {
        +createShipment(order) Promise~Shipment~
    }
    class NotificationService {
        +orderConfirmed(order) Promise~void~
    }
    WebCheckout --> OrderPlacement
    RenewalJob --> OrderPlacement
    OrderPlacement --> InventoryService
    OrderPlacement --> PricingService
    OrderPlacement --> PaymentService
    OrderPlacement --> FulfillmentService
    OrderPlacement --> NotificationService
```

All arrows point inward from clients to the facade and outward from the facade to the subsystem. No arrow points back at the facade from a subsystem class, which is what separates a facade from a [Mediator](../mediator/), whose colleagues know and call the mediator.

## Example

The subsystem interfaces stay as they are. The facade coordinates them, including the compensations that the copied controllers kept getting wrong.

```typescript
interface OrderLine { sku: string; quantity: number }
interface Address { line1: string; city: string; postalCode: string; country: string }
interface Reservation { id: string; expiresAt: Date }
interface PriceBreakdown { subtotalCents: number; discountCents: number; taxCents: number; totalCents: number }
interface Authorization { id: string; amountCents: number }
interface Shipment { id: string; carrier: string; estimatedDelivery: string }

interface InventoryService {
  reserve(lines: readonly OrderLine[]): Promise<Reservation>;
  commit(reservationId: string, orderId: string): Promise<void>;
  release(reservationId: string): Promise<void>;
}
interface PricingService { price(lines: readonly OrderLine[], shipTo: Address, couponCode?: string): Promise<PriceBreakdown> }
interface PaymentService {
  authorize(paymentToken: string, amountCents: number, orderId: string): Promise<Authorization>;
  void(authorizationId: string): Promise<void>;
}
interface FulfillmentService { createShipment(orderId: string, lines: readonly OrderLine[], shipTo: Address): Promise<Shipment> }
interface NotificationService { orderConfirmed(email: string, orderId: string, total: PriceBreakdown, shipment: Shipment): Promise<void> }
interface Logger { error(msg: string, data: object): void }

export interface PlaceOrderRequest {
  customerEmail: string;
  lines: readonly OrderLine[];
  shipTo: Address;
  paymentToken: string;
  couponCode?: string;
}

export type PlaceOrderResult =
  | { ok: true; orderId: string; totalCents: number; estimatedDelivery: string }
  | { ok: false; reason: "out-of-stock" | "payment-declined" | "fulfillment-unavailable" };

export class OrderPlacement {
  constructor(
    private readonly inventory: InventoryService,
    private readonly pricing: PricingService,
    private readonly payments: PaymentService,
    private readonly fulfillment: FulfillmentService,
    private readonly notifications: NotificationService,
    private readonly log: Logger,
    private readonly newOrderId: () => string = () => `ord_${crypto.randomUUID()}`,
  ) {}

  async placeOrder(req: PlaceOrderRequest): Promise<PlaceOrderResult> {
    const orderId = this.newOrderId();

    let reservation: Reservation;
    try {
      reservation = await this.inventory.reserve(req.lines);
    } catch {
      return { ok: false, reason: "out-of-stock" };
    }

    let auth: Authorization | undefined;
    try {
      const price = await this.pricing.price(req.lines, req.shipTo, req.couponCode);
      try {
        auth = await this.payments.authorize(req.paymentToken, price.totalCents, orderId);
      } catch {
        await this.inventory.release(reservation.id);
        return { ok: false, reason: "payment-declined" };
      }

      let shipment: Shipment;
      try {
        shipment = await this.fulfillment.createShipment(orderId, req.lines, req.shipTo);
      } catch {
        await Promise.allSettled([this.payments.void(auth.id), this.inventory.release(reservation.id)]);
        return { ok: false, reason: "fulfillment-unavailable" };
      }

      await this.inventory.commit(reservation.id, orderId);
      // A failed email must not fail the order.
      this.notifications
        .orderConfirmed(req.customerEmail, orderId, price, shipment)
        .catch((err) => this.log.error("confirmation email failed", { orderId, err: String(err) }));

      return { ok: true, orderId, totalCents: price.totalCents, estimatedDelivery: shipment.estimatedDelivery };
    } catch (err) {
      // Unexpected failure: undo whatever was done so far, then surface the error.
      await Promise.allSettled([
        auth ? this.payments.void(auth.id) : Promise.resolve(),
        this.inventory.release(reservation.id),
      ]);
      throw err;
    }
  }
}
```

Every client shrinks to one call. Here is the web controller; the renewal job and the support tool look the same:

```typescript
declare const orderPlacement: OrderPlacement; // built once by the composition root

async function handleCheckout(body: PlaceOrderRequest): Promise<{ status: number; json: unknown }> {
  const result = await orderPlacement.placeOrder(body);
  if (result.ok) return { status: 201, json: result };
  const status = result.reason === "out-of-stock" ? 409 : result.reason === "payment-declined" ? 402 : 503;
  return { status, json: { error: result.reason } };
}
```

The warehouse tool, which needs to reserve and release stock by hand, keeps using `InventoryService` directly. The facade did not take that away. Tests for the choreography use five in-memory fakes and assert, for example, that a declined payment releases the reservation and never creates a shipment; tests for each subsystem stay where they were.

## When to use

- Several clients repeat the same multi-step sequence against a subsystem, and the sequence includes ordering rules or compensations.
- You want to layer a system: each layer talks to the next through a small set of entry points rather than through every class.
- A library or SDK (software development kit) is powerful but verbose, and most of your code needs one or two common workflows from it.
- You are wrapping legacy code so that new code depends on a clean, task-oriented surface while the legacy internals are replaced behind it.
- You want to reduce compile-time or build-time dependencies, so that a change in a subsystem's internals rebuilds or breaks only the facade.

## When to not use

- The facade would just forward each method one to one. That is a [Middle Man](../middle-man/), and it adds a layer without simplifying anything.
- Clients need most of the subsystem's flexibility. Forcing them through a narrow facade leads to an ever-growing facade that mirrors the subsystem.
- The interface already exists and you need it to match a different expected interface. That is [Adapter](../adapter/).
- The subsystem lives across a network and the goal is fewer round trips. You want a [Remote Facade](../remote-facade/) or an [API Gateway](../api-gateway/), which bring serialization, versioning, and latency concerns that an in-process facade does not.
- The "facade" is turning into the place where all business logic lives. A facade coordinates; domain decisions belong in the subsystem or the domain model, otherwise you are building a [God Object](../god-object/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients depend on one small interface instead of many classes | Another layer to maintain and keep in sync with subsystem changes |
| Choreography and compensations live in one place | Can grow into a god object if every new need is added to it |
| Subsystem internals can change without breaking clients | A narrow facade may hide capabilities some clients need, tempting them to bypass it inconsistently |
| Easy to test the workflow with fakes for each subsystem | Thin facades that only rename methods add indirection and no value |
| Subsystem remains available for advanced clients | Ownership is unclear when the facade spans several teams' subsystems |

The central tension is between simplicity for most callers and power for a few. A facade earns its place when it captures knowledge (sequencing, compensation, defaults) that callers would otherwise duplicate. It loses its value when it either forwards calls one to one or tries to expose everything the subsystem can do. Design it around tasks, keep it thin on logic but thick on coordination, and let advanced clients go around it on purpose.

## Implementation notes

- **Name methods after tasks.** `placeOrder`, `refundOrder`, `renewSubscription`; not `callInventoryThenPayments`.
- **Return domain results, not subsystem types.** The facade above returns `PlaceOrderResult` rather than leaking `Authorization` to clients, so subsystem types can change without rippling outward.
- **Keep the facade stateless.** Inject subsystem dependencies through the constructor and keep per-request data in method parameters, so one instance serves all callers.
- **Several facades are fine.** A large subsystem can have one facade per client group (checkout, back office, reporting) rather than one facade that does everything.
- **Know the neighbors.** [Wrapper Facade](../wrapper-facade/) wraps low-level, non-object-oriented APIs such as C sockets in classes. [Gateway](../gateway/) wraps access to one external system. [Service Layer](../service-layer/) is an application-wide boundary of operations, often made of facades. [Anti-Corruption Layer](../anti-corruption-layer/) translates between domain models, which a facade does not attempt.
- **Distributed choreography is different.** Once the subsystems are separate services with their own databases, the compensations in the example become a saga with persistent state, retries, and timeouts. An in-process facade is not enough.

## Known uses

- SLF4J (Simple Logging Facade for Java) gives applications one logging API in front of Logback, Log4j, and java.util.logging.
- jQuery's `$` function and its methods were a facade over the inconsistent DOM and XMLHttpRequest APIs of early browsers.
- The AWS SDK for Java's `TransferManager` wraps multipart uploads, retries, and parallel parts behind simple upload and download calls.
- Compilers often expose a single "compile" entry point in front of the scanner, parser, and code generator subsystems, which is the Design Patterns book's motivating example.
- Operating system shells and command-line tools such as `git` porcelain commands sit in front of lower-level "plumbing" commands.

## Related patterns

- [Adapter](../adapter/): converts an existing interface into one a client expects; a facade defines a new, simpler interface.
- [Mediator](../mediator/): centralizes communication between colleagues that know the mediator; subsystem classes behind a facade do not know it exists.
- [Remote Facade](../remote-facade/): a coarse-grained facade designed to cut network round trips to a fine-grained object model.
- [Gateway](../gateway/): an object that wraps access to an external system or resource; it often looks like a facade over a foreign API.
- [API Gateway](../api-gateway/): a network-level single entry point for many services, the infrastructure cousin of a facade.
- [Service Layer](../service-layer/): an application boundary of operations, frequently implemented as a set of facades.
- [Wrapper Facade](../wrapper-facade/): wraps procedural, low-level APIs in cohesive classes.
- [Law of Demeter](../law-of-demeter/): a facade lets clients talk to one immediate collaborator instead of navigating a subsystem.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Facade.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Chapter 7 covers Adapter and Facade together, with a home theater facade.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. See "Remote Facade", "Gateway", and "Service Layer". <https://martinfowler.com/books/eaa.html>
- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Describes Wrapper Facade.
- SLF4J project documentation. <https://www.slf4j.org/>
- Refactoring.Guru, "Facade". <https://refactoring.guru/design-patterns/facade>
- Wikipedia, "Facade pattern". <https://en.wikipedia.org/wiki/Facade_pattern>
