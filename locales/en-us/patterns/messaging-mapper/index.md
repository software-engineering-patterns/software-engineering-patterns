---
title: Messaging Mapper
slug: messaging-mapper
category: enterprise-integration
kind: pattern
summary: Move data between domain objects and messages in a separate mapper, so that neither the domain model nor the messaging infrastructure knows about the other.
aliases: []
tags:
  - messaging
  - endpoints
  - serialization
  - mapping
related:
  - data-mapper
  - messaging-gateway
  - message-translator
  - data-transfer-object
  - document-message
  - event-message
  - mapper
  - canonical-data-model
---

# Messaging Mapper

## Summary

A Messaging Mapper converts domain objects into messages and messages back into domain objects. It lives between the two worlds, so domain classes carry no serialization code or broker types, and messaging code carries no business rules. It does for messaging what a [Data Mapper](../data-mapper/) does for databases: it handles the [impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) between a rich, connected object model and a flat, self-contained wire format.

## Intent

Keep the domain model and the messaging infrastructure independent of each other, while still moving data between objects and messages, including object references, collections, and computed values.

## Problem

An e-commerce order service models orders as proper domain objects. An `Order` has an `OrderId` value object, a reference to a `Customer` aggregate, a list of `OrderLine` objects each pointing to a `Product`, a `Money` total computed from the lines, and methods such as `confirm()` and `cancel()` that enforce business rules. When an order is placed, the service must publish an `OrderPlaced` event to other services.

The obvious shortcut is to [serialize](https://en.wikipedia.org/wiki/Serialization) with `JSON.stringify(order)`. It fails in several ways at once:

- It serializes whatever fields the class happens to have, including private state, lazy-loaded caches, and the entire `Customer` object with its address history and payment methods. Other services now depend on internal fields, and personal data leaks into every subscriber.
- Object references do not survive. The `Product` on each line is either embedded in full, duplicated across lines, or crashes on a circular reference back to the order.
- `Money` and `Date` values serialize in whatever form their `toJSON` methods produce, which may not be what consumers expect.
- Coming back the other way, `JSON.parse` produces a plain object with no methods and no invariants checked. Code that treats it as an `Order` is lying to the type system.

The second shortcut is to add `toMessage()` and `fromMessage()` methods to `Order`. Now the domain class knows about message headers, schema versions, and the broker's property types. Every change to the wire format touches the domain model, and the domain model cannot be compiled or tested without the messaging library.

## Context and forces

- **Domain objects are graphs; messages are documents.** Objects reference each other and share identity. A message must be self-contained, or carry identifiers that the receiver can resolve.
- **Messages are a public contract.** Their shape must stay stable even as the internal model evolves.
- **The domain model should be clean.** Business classes should not depend on serialization libraries, broker APIs, or wire format versioning.
- **Messaging code should be dumb.** Gateways and endpoints should move messages, not know about business invariants.
- **Some data should not leave.** Internal state, personal data, and derived caches must be excluded deliberately, not by accident.
- **Reconstruction must respect invariants.** Turning a message back into a domain object should go through the same validation as creating one.

## Solution

Create a mapper class (or a set of functions) that owns the conversion in both directions. It reads the domain object through its public interface and builds a message with exactly the fields the contract defines. On the receiving side, it reads the message, validates it, resolves references, and constructs domain objects through their normal factories or constructors.

The participants are:

- **Domain objects**: unaware of messaging. They expose the data the mapper needs through normal accessors.
- **Message contract**: the type of the message body and its headers, owned by the integration boundary rather than by the domain.
- **Messaging Mapper**: knows both the domain objects and the message contract. It decides what to include, how to represent references (embed or identify), how to format values (money, dates, enums), and how to version the result.
- **Messaging infrastructure**: a [Messaging Gateway](../messaging-gateway/) or endpoint that sends and receives the mapper's output without inspecting it.

The key decision for each reference in the object graph is whether to **embed** the referenced data or **reference** it by identifier. Embed what receivers need to act without calling back, and what represents a snapshot at the moment of the event (the price paid, the shipping address used). Reference what receivers can look up, what is large, or what is sensitive (the customer's full profile).

Separate this pattern from two near neighbors. A [Message Translator](../message-translator/) converts one message format into another, message to message, usually in the integration layer between applications. A Messaging Mapper converts between objects and messages, inside one application. And a [Data Transfer Object](../data-transfer-object/) is a passive data structure for crossing a boundary; the message body type in a Messaging Mapper is often a DTO, and the mapper is the code that fills and reads it. Fowler's generic [Mapper](../mapper/) pattern describes the same separating role between any two independent subsystems.

## Structure

```mermaid
flowchart LR
    subgraph Domain
        O[Order] --> L[OrderLine]
        O --> C[Customer]
        L --> P[Product]
    end
    subgraph Mapper
        M[OrderMessageMapper]
    end
    subgraph Messaging
        G[Messaging Gateway] --> CH[(orders.placed channel)]
    end
    O -. read via public API .-> M
    M -- OrderPlacedMessage --> G
    CH -- OrderPlacedMessage --> M2[OrderMessageMapper in receiver]
    M2 -- builds via factories --> D2[Receiver's domain objects]
```

On the sending side, the mapper walks the parts of the object graph that the contract needs and produces a flat message: the order ID and total, a snapshot of each line, and only the customer's ID. The gateway sends it. On the receiving side, a mapper (possibly a different class, in a different service, for a different domain model) reads the message and constructs the receiver's own objects.

## Example

The domain classes below are plain TypeScript with invariants. They import nothing from messaging.

```typescript
// domain/order.ts
export class Money {
  private constructor(readonly amountMinor: number, readonly currency: string) {}
  static of(amountMinor: number, currency: string): Money {
    if (!Number.isInteger(amountMinor)) throw new Error("Money must be in whole minor units");
    return new Money(amountMinor, currency);
  }
  times(n: number): Money { return Money.of(this.amountMinor * n, this.currency); }
  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return Money.of(this.amountMinor + other.amountMinor, this.currency);
  }
}

export interface Product { readonly sku: string; readonly name: string; readonly weightGrams: number }
export interface Customer { readonly id: string; readonly email: string; readonly loyaltyTier: "none" | "silver" | "gold" }

export class OrderLine {
  constructor(readonly product: Product, readonly quantity: number, readonly unitPrice: Money) {
    if (quantity <= 0) throw new Error("Quantity must be positive");
  }
  get subtotal(): Money { return this.unitPrice.times(this.quantity); }
}

export class Order {
  private constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  static place(id: string, customer: Customer, lines: OrderLine[], placedAt = new Date()): Order {
    if (lines.length === 0) throw new Error("An order needs at least one line");
    return new Order(id, customer, lines, placedAt);
  }

  get total(): Money {
    return this.lines.map((l) => l.subtotal).reduce((a, b) => a.plus(b));
  }
}
```

The message contract is a separate, versioned type. The mapper owns the conversion in both directions, embedding line snapshots and referencing the customer by ID.

```typescript
// integration/order-placed.mapper.ts
import { Money, Order, OrderLine, type Customer, type Product } from "../domain/order";

export interface OrderPlacedMessageV1 {
  headers: { "message-type": "OrderPlaced"; "schema-version": "1"; "message-id": string };
  body: {
    orderId: string;
    customerId: string;
    placedAt: string;
    currency: string;
    totalMinor: number;
    lines: { sku: string; name: string; quantity: number; unitPriceMinor: number }[];
  };
}

export interface ReferenceResolver {
  customerById(id: string): Promise<Customer>;
  productBySku(sku: string): Promise<Product>;
}

export class OrderPlacedMapper {
  constructor(private readonly newMessageId: () => string) {}

  toMessage(order: Order): OrderPlacedMessageV1 {
    const total = order.total;
    return {
      headers: { "message-type": "OrderPlaced", "schema-version": "1", "message-id": this.newMessageId() },
      body: {
        orderId: order.id,
        customerId: order.customer.id, // reference, not the whole customer
        placedAt: order.placedAt.toISOString(),
        currency: total.currency,
        totalMinor: total.amountMinor,
        lines: order.lines.map((line) => ({
          sku: line.product.sku,
          name: line.product.name,  // snapshot for display, in case the name changes later
          quantity: line.quantity,
          unitPriceMinor: line.unitPrice.amountMinor,
        })),
      },
    };
  }

  async fromMessage(message: OrderPlacedMessageV1, resolve: ReferenceResolver): Promise<Order> {
    if (message.headers["schema-version"] !== "1") {
      throw new Error(`Unsupported OrderPlaced schema ${message.headers["schema-version"]}`);
    }
    const { body } = message;
    const customer = await resolve.customerById(body.customerId);
    const lines = await Promise.all(
      body.lines.map(async (l) =>
        new OrderLine(await resolve.productBySku(l.sku), l.quantity, Money.of(l.unitPriceMinor, body.currency)),
      ),
    );
    const order = Order.place(body.orderId, customer, lines, new Date(body.placedAt));
    if (order.total.amountMinor !== body.totalMinor) {
      throw new Error(`Total mismatch for order ${body.orderId}`);
    }
    return order;
  }
}
```

The sending code composes the mapper with a gateway, and neither knows the other's internals:

```typescript
import { randomUUID } from "node:crypto";
import type { Order } from "../domain/order";
import { OrderPlacedMapper, type OrderPlacedMessageV1 } from "./order-placed.mapper";

interface OrderEventsGateway { publish(message: OrderPlacedMessageV1): Promise<void> }

export async function placeOrder(
  order: Order,
  mapper: OrderPlacedMapper,
  events: OrderEventsGateway,
): Promise<void> {
  // ...persist the order first...
  await events.publish(mapper.toMessage(order));
}

const mapper = new OrderPlacedMapper(randomUUID);
```

Look at what the mapper decided. The customer's email and loyalty tier stay inside the order service. Product names are copied as a snapshot because a receipt should show what the customer saw, even if the catalog changes tomorrow. The total is sent for convenience and checked on the way back in, which catches mapping bugs early. Reconstruction goes through `Order.place` and the `OrderLine` constructor, so a malformed message cannot produce an order that violates the domain's invariants.

## When to use

- You have a meaningful domain model (objects with behavior and invariants) and need to exchange its data through messaging.
- The message contract must stay stable while the domain model evolves, or vice versa.
- Domain objects form graphs with references, collections, or computed values that do not map one to one onto a message.
- You need to control precisely what data leaves the service, for privacy, size, or contract reasons.
- Several message types are built from the same domain objects, and you want that knowledge in one testable place.

## When to not use

- The application has no real domain model, and its data already is a plain record that matches the message. A single type and a validator are enough.
- You are converting message to message between applications. That is a [Message Translator](../message-translator/), usually outside the application.
- Generated code from a schema (Protocol Buffers, Avro, OpenAPI) already provides the message types, and your domain is thin enough to use them directly without harm.
- A one-off script or prototype where the coupling cost will never be paid.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Domain model stays free of messaging and serialization concerns | Another class per message type to write and keep in sync |
| Explicit control over what leaves the service | Mapping code is repetitive and easy to get subtly wrong |
| Contract and model can evolve independently | Resolving references on receipt can require extra lookups |
| Reconstruction goes through domain factories and invariants | Two representations of the same concept can confuse newcomers |
| Mapping logic is easy to unit test in isolation | Mapping by reflection reduces boilerplate but reintroduces hidden coupling |

The central tension is between decoupling and duplication. A mapper means writing out, field by field, a conversion that a generic serializer would do in one call. That duplication is the price of a domain model that can change without breaking subscribers, and of a contract that exposes only what it should. Pay it where the domain is rich and the contract is shared; skip it where the data is a simple record that belongs on the wire anyway.

## Implementation notes

- **Decide embed or reference per field**, and write the decision down in the contract documentation. Snapshot values that describe the moment of the event; reference entities that receivers can look up.
- **Version the contract, not the domain.** Put a schema version in a header, let the mapper produce the current version, and let it read old versions during migrations.
- **Avoid reflection-based mapping across the boundary.** Generic mappers that copy fields by name quietly turn every private field rename into a breaking change.
- **Round-trip tests catch most bugs.** Map an object to a message and back, then compare. Add fixture messages from production (with personal data removed) to catch drift.
- **Keep mappers stateless.** Pass resolvers and ID generators in, so mapping is deterministic and easy to test.
- **Pair with a gateway.** A [Messaging Gateway](../messaging-gateway/) handles where and how messages travel; the mapper handles what they contain.
- **Choose the right message style.** An [Event Message](../event-message/) usually carries a minimal snapshot; a [Document Message](../document-message/) carries a fuller representation. The mapper should reflect that intent.

## Known uses

- Spring's message converters, such as `MessageConverter` implementations used by Spring JMS and Spring Integration, implement the mapping role between Java objects and broker messages.
- Apache Camel's type converters and data formats map between Java objects and message bodies such as JSON or XML.
- The Java Message Service (JMS) `ObjectMessage` illustrates the opposite approach, serializing whole Java objects, and is widely discouraged because it couples receivers to the sender's classes.
- Teams practicing domain-driven design commonly write explicit mappers from aggregates to integration events, often in the infrastructure layer of a hexagonal architecture.

## Related patterns

- [Data Mapper](../data-mapper/): the database equivalent; maps between objects and tables while keeping both independent.
- [Mapper](../mapper/): Fowler's general pattern for a mediating object between two independent subsystems.
- [Messaging Gateway](../messaging-gateway/): sends and receives the messages; usually delegates conversion to a mapper.
- [Message Translator](../message-translator/): converts message to message, between applications, rather than object to message.
- [Data Transfer Object](../data-transfer-object/): the passive structure that often serves as the message body type.
- [Document Message](../document-message/): a message that carries data; its content is typically produced by a mapper.
- [Event Message](../event-message/): a message that announces something happened; mappers decide how much state it carries.
- [Canonical Data Model](../canonical-data-model/): when the message contract is canonical, the mapper translates domain objects into it directly.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 10, "Messaging Endpoints", introduces Messaging Mapper.
- Gregor Hohpe and Bobby Woolf, "Messaging Mapper", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingMapper.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Data Mapper". <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Mapper". <https://martinfowler.com/eaaCatalog/mapper.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Data Transfer Object". <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Apache Camel documentation, "Messaging Mapper". <https://camel.apache.org/components/latest/eips/messaging-mapper.html>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Chapter 13 covers integrating bounded contexts with messaging.
- Wikipedia, "Object–relational impedance mismatch". <https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch>
- Wikipedia, "Serialization". <https://en.wikipedia.org/wiki/Serialization>
