---
title: Data Transfer Object
slug: data-transfer-object
category: enterprise-application
kind: pattern
summary: Carry data between processes in one plain, serializable object so a remote caller gets everything it needs in a single call.
aliases:
  - DTO
  - Transfer Object
tags:
  - poeaa
  - distribution
  - serialization
  - api-design
related:
  - remote-facade
  - service-layer
  - value-object
  - mapper
  - data-mapper
  - anti-corruption-layer
  - domain-model
  - api-gateway
---

# Data Transfer Object

## Summary

A Data Transfer Object (DTO) is a simple object that holds the data for one remote call, with no behavior beyond getting it in and out of the wire format. Instead of asking a remote service for a customer's name, then their address, then their last five orders in three round trips, you ask once and get back one object that holds all of it. A separate piece of code, usually called an assembler, copies data between your domain objects and the DTO, so neither side has to know the other's shape.

## Also known as

DTO. *Core J2EE Patterns* calls it Transfer Object; its first edition used the name Value Object, which caused years of confusion with the unrelated [Value Object](../value-object/) pattern, and the second edition renamed it.

## Intent

Reduce the number of calls across a process boundary by bundling the data for one interaction into a single serializable object, and keep the shape of that data independent of the internal model on either side.

## Problem

Picture an order management service with a rich [Domain Model](../domain-model/): an `Order` holds `OrderLine` objects, each line points at a `Product`, the order references a `Customer`, and the customer has a `ShippingAddress`. Inside the process, navigating that graph is cheap. You call `order.customer.address.city` and the answer comes back in nanoseconds.

Now a mobile app needs an order screen. If the server exposes those objects over a [remote procedure call](https://en.wikipedia.org/wiki/Remote_procedure_call) interface one getter at a time, the app makes a call for the order, one for the customer, one for the address, and one per line for product names. On a phone with 200 ms of latency, a ten-line order takes several seconds to render. This is the chatty interface problem, and it is a direct consequence of one of the [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing): latency is not zero.

The opposite shortcut is just as bad. If the server serializes the `Order` entity directly, the response leaks internal fields (cost price, fraud score, the supplier's internal SKU), drags in object graphs the client never asked for, may fail on cyclic references, and couples every client to the current database schema. Rename a column and the mobile app breaks.

## Context and forces

- **Round trips are expensive.** A remote call costs milliseconds; a local call costs nanoseconds. Interfaces that are fine in process become unusable over a network.
- **Domain objects are fine-grained on purpose.** Good object design favors small objects with focused behavior, which is exactly the wrong shape for a network call.
- **Serialization needs plain data.** Behavior, lazy-loaded associations, database handles, and cycles do not travel well.
- **Clients and servers evolve at different speeds.** A published contract must stay stable while the internal model keeps changing.
- **Exposure is a security concern.** Anything you serialize, someone can read. Fields must be included deliberately, not by accident.
- **Mapping costs effort.** Every DTO needs code to fill it and code to read it, and that code must be kept in step with both sides.

## Solution

Define a class or type whose only job is to carry the data for one interaction across the boundary. It holds fields, possibly nested DTOs or arrays of them, and nothing else: no business rules, no references to live domain objects, no database access. It is designed around what the caller needs for a use case, so it is usually coarser than any single domain object and often flattens several of them.

The participants are:

- **Data Transfer Object**: a plain, serializable structure. It is often immutable once built.
- **Assembler**: code that builds a DTO from domain objects and, for incoming data, applies a DTO to the domain. Fowler describes the assembler as a [Mapper](../mapper/), keeping the domain model and the DTO ignorant of each other.
- **[Remote Facade](../remote-facade/)**: the coarse-grained remote interface that accepts and returns DTOs, then delegates to the domain or a [Service Layer](../service-layer/).
- **Serializer**: the code (JSON, Protocol Buffers, XML) that turns the DTO into bytes and back.

The key move is separation. The domain model is free to be fine-grained and behavior-rich; the DTO is free to be flat and stable; the assembler absorbs the difference.

## Structure

```mermaid
flowchart LR
    Client -- "1 call: getOrder(id)" --> Facade[Remote Facade]
    Facade --> Assembler
    Assembler -- reads --> Order
    Order --> Customer
    Order --> OrderLine
    OrderLine --> Product
    Assembler -- builds --> DTO[OrderDetailsDto]
    Facade -- "serialized DTO" --> Client
```

The client makes one call. The remote facade loads the order, asks the assembler to build an `OrderDetailsDto`, and returns it. The assembler is the only code that sees both the domain objects and the DTO. Everything to the right of the facade can be restructured freely as long as the assembler still produces the same DTO.

## Example

An order service exposes order details to a storefront and accepts address changes. The domain objects stay internal; the DTOs are the published contract.

```typescript
// Domain model (internal; never serialized directly)
class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly costPriceCents: number, // confidential
  ) {}
}

class OrderLine {
  constructor(readonly product: Product, readonly quantity: number, readonly unitPriceCents: number) {}
  get totalCents(): number {
    return this.quantity * this.unitPriceCents;
  }
}

class Address {
  constructor(readonly street: string, readonly city: string, readonly postalCode: string, readonly country: string) {}
}

class Customer {
  constructor(readonly id: string, readonly name: string, public address: Address, readonly riskScore: number) {}
}

class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly lines: OrderLine[],
    readonly placedAt: Date,
    private status: "placed" | "shipped" | "canceled" = "placed",
  ) {}
  get statusLabel() { return this.status; }
  get totalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.totalCents, 0);
  }
  changeShippingAddress(address: Address): void {
    if (this.status !== "placed") throw new Error(`Order ${this.id} is already ${this.status}`);
    this.customer.address = address;
  }
}

// Data Transfer Objects (the published contract)
export interface OrderLineDto {
  readonly sku: string;
  readonly productName: string;
  readonly quantity: number;
  readonly lineTotalCents: number;
}

export interface OrderDetailsDto {
  readonly orderId: string;
  readonly customerName: string;
  readonly shipTo: string;
  readonly status: string;
  readonly placedAt: string; // ISO 8601, not a Date, so it survives JSON
  readonly totalCents: number;
  readonly lines: readonly OrderLineDto[];
}

export interface ChangeAddressDto {
  readonly street: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
}

// Assembler: the only code that knows both shapes
export const orderAssembler = {
  toDetails(order: Order): OrderDetailsDto {
    const a = order.customer.address;
    return {
      orderId: order.id,
      customerName: order.customer.name,
      shipTo: `${a.street}, ${a.postalCode} ${a.city}, ${a.country}`,
      status: order.statusLabel,
      placedAt: order.placedAt.toISOString(),
      totalCents: order.totalCents,
      lines: order.lines.map((line) => ({
        sku: line.product.sku,
        productName: line.product.name,
        quantity: line.quantity,
        lineTotalCents: line.totalCents,
      })),
    };
  },

  parseChangeAddress(input: unknown): ChangeAddressDto {
    if (typeof input !== "object" || input === null) throw new TypeError("Expected an object");
    const record = input as Record<string, unknown>;
    const field = (name: keyof ChangeAddressDto): string => {
      const value = record[name];
      if (typeof value !== "string" || value.trim() === "") throw new TypeError(`${name} is required`);
      return value.trim();
    };
    return { street: field("street"), city: field("city"), postalCode: field("postalCode"), country: field("country") };
  },

  toAddress(dto: ChangeAddressDto): Address {
    return new Address(dto.street, dto.city, dto.postalCode, dto.country.toUpperCase());
  },
};

// Remote facade: coarse-grained, speaks only DTOs
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}

export class OrderFacade {
  constructor(private readonly orders: OrderRepository) {}

  async getOrderDetails(orderId: string): Promise<OrderDetailsDto> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    return orderAssembler.toDetails(order);
  }

  async changeShippingAddress(orderId: string, body: unknown): Promise<OrderDetailsDto> {
    const dto = orderAssembler.parseChangeAddress(body);
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    order.changeShippingAddress(orderAssembler.toAddress(dto));
    await this.orders.save(order);
    return orderAssembler.toDetails(order);
  }
}
```

Using it from an HTTP handler is a thin wrapper. One request returns everything the order screen needs, and a write returns the updated view so the client does not need a second call:

```typescript
const facade = new OrderFacade(orderRepository);

async function handleGetOrder(orderId: string): Promise<Response> {
  const dto = await facade.getOrderDetails(orderId);
  return Response.json(dto);
}

async function handleChangeAddress(orderId: string, request: Request): Promise<Response> {
  try {
    const dto = await facade.changeShippingAddress(orderId, await request.json());
    return Response.json(dto);
  } catch (error) {
    if (error instanceof TypeError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }
}

declare const orderRepository: OrderRepository;
```

Note what is missing from the response: the product's cost price and the customer's risk score never reach the assembler's output, so they cannot leak. The date is converted to a string explicitly, so the contract does not depend on how a serializer happens to treat `Date`. And incoming data is parsed into a DTO at the edge, before any domain object sees it.

## When to use

- A client calls your code across a process or network boundary and would otherwise need many fine-grained calls.
- You publish an API whose contract must stay stable while the internal model changes.
- The internal model contains fields that must never leave the process (secrets, internal identifiers, costs, scores).
- Domain objects hold lazy associations, cycles, or behavior that cannot or should not be serialized.
- Different clients need different views of the same data (a list row, a detail screen, an export), each shaped for its purpose.
- You need an explicit place to validate and normalize data arriving from outside before it touches the domain.

## When to not use

- Between layers inside a single process, where calls are cheap. Fowler's "LocalDTO" note argues that mapping to DTOs locally adds cost with little benefit; pass the domain objects or a read model instead.
- When the "DTO" would be a field-for-field copy of a database row that you also expose as the domain model. You have two copies of one shape and a mapping layer that does nothing.
- In a small internal tool where the client and server are deployed together and owned by one team, and a shared type is simpler.
- As a place to put business logic. Once a DTO grows methods that enforce rules, it has become a second, weaker domain model.
- When a query-shaped interface (for example GraphQL) already lets each client select exactly the fields it needs, and the resolvers act as the assembler.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Turns many round trips into one, cutting latency dramatically | Adds a parallel set of types that must be maintained |
| Decouples the published contract from the internal model | Assembler code is repetitive and easy to get subtly wrong |
| Controls exactly which fields leave the process | Coarse DTOs may carry data some callers never use |
| Gives one place to validate and normalize incoming data | Versioning a widely used DTO is slow and needs care |
| Serializes cleanly: no behavior, cycles, or lazy loading | Tempts teams into an anemic, DTO-shaped domain model |

The central tension is coupling against duplication. Exposing domain objects directly avoids writing and maintaining a second set of types, but it welds your clients to your internals. DTOs cut that coupling and buy you a stable contract, at the price of mapping code that grows with every field. The right answer depends on who owns the client: if another team, another company, or a mobile app that users update on their own schedule consumes your data, pay for the DTO. If the client ships in the same deployment as the server, the duplication may not earn its keep.

## Implementation notes

- **Design DTOs per use case, not per entity.** `OrderSummaryDto` for a list and `OrderDetailsDto` for a detail screen beats one giant `OrderDto` with optional everything.
- **Keep them plain.** Fields, nested DTOs, arrays, and primitives. Represent dates, money, and enumerations explicitly (ISO strings, integer cents with a currency code, string literals).
- **Validate on the way in.** Treat an incoming DTO as untrusted input. A schema library or a hand-written parser like `parseChangeAddress` belongs at the boundary.
- **Prefer explicit mapping to reflection.** Generated or reflection-based mappers save typing but hide which fields cross the boundary. If you use one, test that confidential fields are absent.
- **Version deliberately.** Add fields freely, never repurpose one, and treat removals as breaking changes. Tolerant readers on the client side make additive changes safe.
- **Test the assembler.** A round-trip test (domain to DTO and back where applicable) and a snapshot of the serialized form catch accidental contract changes.
- **Watch the boundary with Value Object.** A [Value Object](../value-object/) has identity by value and real behavior (`Money.add`). A DTO has neither; it is a bag of data for transport.

## Known uses

- Sun's *Core J2EE Patterns* catalog promoted Transfer Object to avoid fine-grained remote calls on Enterprise JavaBeans entity beans.
- Microsoft's ASP.NET Web API tutorials include a "Create Data Transfer Objects (DTOs)" step that maps Entity Framework entities to DTOs to avoid over-posting and circular references.
- Protocol Buffers message types in gRPC services are DTOs generated from a schema.
- Java mapping libraries such as MapStruct, and AutoMapper for .NET, exist mainly to generate DTO assemblers.

## Related patterns

- [Remote Facade](../remote-facade/): the coarse-grained interface that sends and receives DTOs; the two patterns are almost always used together.
- [Service Layer](../service-layer/): often the layer whose operations the remote facade exposes and whose results become DTOs.
- [Mapper](../mapper/): the general pattern behind the assembler that copies data between domain objects and DTOs.
- [Data Mapper](../data-mapper/): maps domain objects to database rows; the assembler does the same job for the wire format.
- [Value Object](../value-object/): a small immutable domain concept compared by value; often confused with DTO because of the old J2EE naming.
- [Anti-Corruption Layer](../anti-corruption-layer/): translates another system's DTOs into your model so their shape does not spread into your code.
- [Domain Model](../domain-model/): the fine-grained model a DTO shields from remote callers.
- [API Gateway](../api-gateway/): may aggregate several services' DTOs into one response for a client.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 15, "Distribution Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Data Transfer Object", catalog of *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Martin Fowler, "LocalDTO", martinfowler.com. <https://martinfowler.com/bliki/LocalDTO.html>
- Deepak Alur, John Crupi, and Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2nd edition, Prentice Hall, 2003. <https://www.informit.com/store/core-j2ee-patterns-best-practices-and-design-strategies-9780131422469>
- Oracle, "Core J2EE Patterns: Transfer Object". <https://www.oracle.com/java/technologies/transfer-object.html>
- Microsoft, "Create Data Transfer Objects (DTOs)", ASP.NET Web API documentation. <https://learn.microsoft.com/en-us/aspnet/web-api/overview/data/using-web-api-with-entity-framework/part-5>
- Microsoft, "Web API design best practices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Wikipedia, "Data transfer object". <https://en.wikipedia.org/wiki/Data_transfer_object>
