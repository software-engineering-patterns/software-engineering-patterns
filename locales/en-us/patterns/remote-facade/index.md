---
title: Remote Facade
slug: remote-facade
category: enterprise-application
kind: pattern
summary: Put a coarse-grained interface in front of fine-grained objects so that remote clients can do useful work in a few calls instead of many.
aliases:
  - Coarse-Grained Interface
  - Session Facade
tags:
  - distributed-systems
  - api-design
  - performance
  - poeaa
related:
  - data-transfer-object
  - facade
  - service-layer
  - api-gateway
  - backends-for-frontends
  - gateway-aggregation
  - domain-model
  - layered-architecture
---

# Remote Facade

## Summary

A Remote Facade is a thin, coarse-grained interface that sits on top of a fine-grained object model and is designed for calls across a process or network boundary. Each method does a meaningful chunk of work in one round trip, using [Data Transfer Objects](../data-transfer-object/) to move bundles of data in and out. The facade holds no domain logic: it translates between bulk remote calls and the small, well-factored objects behind it.

## Also known as

Coarse-Grained Interface. Session Facade, from the Core J2EE Patterns catalog, is the Enterprise JavaBeans form of the same idea.

## Intent

Improve efficiency over a network by replacing many fine-grained remote calls with few coarse-grained ones, while keeping the fine-grained object model intact for code that runs in the same process.

## Problem

A warehouse team builds a good [Domain Model](../domain-model/): an `Order` has `OrderLine`s, each line references a `Product` and a `StockLocation`, and the order has a `ShippingAddress` value with its own validation. Locally, this is pleasant code: small objects, clear responsibilities, many small methods.

Then a handheld scanner app and a partner portal need to work with orders over the network, and someone exposes the domain objects directly through a remote-object framework. The portal's order screen now calls `getOrder`, then `getLines`, then for each of 40 lines calls `getProduct`, `getName`, `getLocation`, and `getQuantity`. That is over 160 round trips to draw one screen. On the office network it takes two seconds; from a partner's site across the country it takes twenty. Updating an address is four calls (street, city, postal code, country), and if the third one fails, the order is left with half a new address.

The domain model did nothing wrong. The problem is the boundary. A method call in the same process costs nanoseconds; a [remote procedure call](https://en.wikipedia.org/wiki/Remote_procedure_call) costs milliseconds and can fail independently. Fine-grained interfaces, which are good design locally, are ruinous remotely. Fowler summarizes the lesson in what he calls the First Law of Distributed Object Design: don't distribute your objects.

## Context and forces

- **Round trips dominate.** Network [latency](https://en.wikipedia.org/wiki/Latency_(engineering)), serialization, and security checks make each remote call thousands of times more expensive than a local one.
- **Fine-grained objects are good design.** Small objects with focused methods are easier to understand, test, and change. You do not want to give that up.
- **Remote calls fail partially.** A sequence of small calls can leave state half-updated; one call is easier to make atomic.
- **Clients want screens, not objects.** A remote client usually needs everything for one task at once.
- **Interfaces across a boundary are contracts.** Exposing internal objects remotely freezes their shape and leaks your design to callers.
- **The [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) are tempting.** Remote-object frameworks that make remote calls look local encourage you to forget latency and failure.

## Solution

Keep the fine-grained domain objects, and do not expose them remotely. Add a facade whose methods are shaped around what remote clients need to accomplish: "get everything for the order screen", "change the shipping address", "pick these lines". Each facade method:

1. Accepts its input as a data transfer object or a few simple values.
2. Locates the relevant domain objects and calls their fine-grained methods.
3. Assembles the result into a data transfer object and returns it.

The facade should contain no business logic. Validation rules, calculations, and invariants stay in the domain or in a [Service Layer](../service-layer/). The facade's only jobs are translation between the bulk remote shape and the fine-grained local shape, plus the concerns that belong at a remote boundary: security checks, transaction demarcation, and serialization.

The participants are:

- **Remote facade**: the coarse-grained, remotely exposed interface.
- **Data transfer objects**: serializable bundles of data that cross the wire.
- **Assemblers**: map between domain objects and DTOs; Fowler places them alongside the DTO.
- **Fine-grained domain objects** or services: where the real work happens.
- **Remote client**: makes a few coarse calls instead of many fine ones.

How does it differ from similar entries? The GoF [Facade](../facade/) simplifies a complex subsystem for any client, local or remote; Remote Facade exists specifically to cut round trips across a distribution boundary. A [Service Layer](../service-layer/) defines the application's operations and coordinates business logic; it can be local, and a remote facade is often layered on top of it. An [API Gateway](../api-gateway/) or [Backends for Frontends](../backends-for-frontends/) is a separate deployable at the edge that fronts many services; a remote facade lives inside one application, in front of its own objects.

## Structure

```mermaid
sequenceDiagram
    participant Client as Partner portal
    participant Facade as OrderRemoteFacade
    participant Order
    participant Line as OrderLine
    participant Product
    Client->>Facade: getOrderSummary("SO-1042")
    Facade->>Order: find
    loop each line (local calls)
        Facade->>Line: quantity, product
        Facade->>Product: name, sku
    end
    Facade-->>Client: OrderSummaryDto (one response)
```

The only call that crosses the network is the first and last arrow. Everything inside the loop is an in-process call, costing almost nothing. The client receives a single DTO containing exactly what its screen needs.

## Example

The domain model stays fine-grained. Here is a trimmed version.

```typescript
class Product {
  constructor(readonly sku: string, readonly name: string, readonly unitPriceCents: number) {}
}

class ShippingAddress {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly postalCode: string,
    readonly country: string,
  ) {
    if (!/^[A-Z]{2}$/.test(country)) throw new DomainError("Country must be an ISO 3166-1 alpha-2 code");
    if (postalCode.trim() === "") throw new DomainError("Postal code is required");
  }
}

class OrderLine {
  constructor(readonly product: Product, private quantity: number, readonly binLocation: string) {}
  get qty() { return this.quantity; }
  get totalCents() { return this.quantity * this.product.unitPriceCents; }
}

class Order {
  private status: "open" | "picking" | "shipped" = "open";
  constructor(readonly id: string, readonly customerId: string, private address: ShippingAddress, readonly lines: OrderLine[]) {}

  get shippingAddress() { return this.address; }
  get currentStatus() { return this.status; }
  get totalCents() { return this.lines.reduce((sum, l) => sum + l.totalCents, 0); }

  changeShippingAddress(address: ShippingAddress): void {
    if (this.status === "shipped") throw new DomainError("Cannot change the address of a shipped order");
    this.address = address;
  }
}

class DomainError extends Error {}

interface OrderRepository {
  find(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
```

The DTOs are plain, serializable shapes designed for the client's tasks, not mirrors of the domain classes. The facade is thin: it finds objects, calls them, and assembles results.

```typescript
export interface AddressDto { street: string; city: string; postalCode: string; country: string }

export interface OrderSummaryDto {
  orderId: string;
  status: "open" | "picking" | "shipped";
  shipTo: AddressDto;
  totalCents: number;
  lines: { sku: string; name: string; quantity: number; binLocation: string; totalCents: number }[];
}

export type FacadeResult<T> = { ok: true; value: T } | { ok: false; error: "not_found" | "forbidden" | "invalid"; message: string };

interface Caller { partnerId: string; customerIds: ReadonlySet<string> }

interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }

export class OrderRemoteFacade {
  constructor(private readonly orders: OrderRepository, private readonly tx: UnitOfWork) {}

  async getOrderSummary(caller: Caller, orderId: string): Promise<FacadeResult<OrderSummaryDto>> {
    const order = await this.orders.find(orderId);
    if (!order) return { ok: false, error: "not_found", message: `No order ${orderId}` };
    if (!caller.customerIds.has(order.customerId)) return { ok: false, error: "forbidden", message: "Not your order" };
    return { ok: true, value: toSummaryDto(order) };
  }

  // One remote call replaces four setter calls and is atomic.
  async changeShippingAddress(caller: Caller, orderId: string, dto: AddressDto): Promise<FacadeResult<OrderSummaryDto>> {
    return this.tx.run(async () => {
      const order = await this.orders.find(orderId);
      if (!order) return { ok: false, error: "not_found", message: `No order ${orderId}` };
      if (!caller.customerIds.has(order.customerId)) return { ok: false, error: "forbidden", message: "Not your order" };
      try {
        order.changeShippingAddress(new ShippingAddress(dto.street, dto.city, dto.postalCode, dto.country));
      } catch (error) {
        if (error instanceof DomainError) return { ok: false, error: "invalid", message: error.message };
        throw error;
      }
      await this.orders.save(order);
      return { ok: true, value: toSummaryDto(order) };
    });
  }
}

// Assembler: domain objects to DTO. Kept separate so the domain never knows about the wire format.
function toSummaryDto(order: Order): OrderSummaryDto {
  const a = order.shippingAddress;
  return {
    orderId: order.id,
    status: order.currentStatus,
    shipTo: { street: a.street, city: a.city, postalCode: a.postalCode, country: a.country },
    totalCents: order.totalCents,
    lines: order.lines.map((l) => ({
      sku: l.product.sku,
      name: l.product.name,
      quantity: l.qty,
      binLocation: l.binLocation,
      totalCents: l.totalCents,
    })),
  };
}
```

Exposing the facade over HTTP is mechanical. Each facade method becomes one endpoint, and the result type maps cleanly onto status codes.

```typescript
declare const facade: OrderRemoteFacade;
declare function authenticate(headers: Headers): Promise<Caller | undefined>;

const statusFor = { not_found: 404, forbidden: 403, invalid: 422 } as const;

export async function handle(request: Request): Promise<Response> {
  const caller = await authenticate(request.headers);
  if (!caller) return new Response(null, { status: 401 });

  const url = new URL(request.url);
  const match = /^\/orders\/([^/]+)(\/shipping-address)?$/.exec(url.pathname);
  if (!match) return new Response(null, { status: 404 });
  const orderId = decodeURIComponent(match[1]);

  const result =
    request.method === "GET" && !match[2]
      ? await facade.getOrderSummary(caller, orderId)
      : request.method === "PUT" && match[2]
        ? await facade.changeShippingAddress(caller, orderId, (await request.json()) as AddressDto)
        : undefined;

  if (!result) return new Response(null, { status: 405 });
  return result.ok
    ? Response.json(result.value)
    : Response.json({ error: result.error, message: result.message }, { status: statusFor[result.error] });
}
```

The partner portal now draws the order screen with one request and changes an address with one request. If the address is invalid, nothing changes. The domain classes have not been touched, and code running inside the warehouse service keeps using them directly. In production you would also validate the incoming JSON against a schema before building the DTO, since the type assertion above is only a compile-time claim.

## When to use

- Clients call your objects across a process or network boundary: another service, a mobile app, a browser, or a partner system.
- You have, or want to keep, a fine-grained domain model that would be chatty if exposed directly.
- A remote client's task needs data or changes that span several objects, and you want each task to be one atomic call.
- You need a stable remote contract that can evolve independently of the internal object design.
- Profiling shows many small remote calls per user action, the [Chatty I/O](https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/) symptom.

## When to not use

- All callers run in the same process. A local fine-grained interface is better design, and a facade adds nothing but translation.
- As a place for business logic. If facade methods start making decisions, extract a [Service Layer](../service-layer/) or move the rules into the domain.
- When the facade grows a method for every screen of every client. If clients diverge sharply, give each its own facade or a [Backends for Frontends](../backends-for-frontends/) layer.
- When callers need to compose data from many separate services. That aggregation belongs in an [API Gateway](../api-gateway/) or [Gateway Aggregation](../gateway-aggregation/), not inside one service.
- When a query language such as GraphQL already lets clients fetch exactly what they need in one round trip and you are comfortable with its operational costs.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Few round trips per user task, so much lower latency over a network | Another layer, plus DTOs and assemblers to write and maintain |
| Fine-grained domain model stays intact for local use | Coarse methods can fetch more data than some callers need |
| Natural boundary for security, transactions, and serialization | Facade methods tend to multiply as client needs diverge |
| Remote contract is decoupled from internal object design | Mapping code is repetitive and easy to get subtly wrong |
| Atomic multi-object updates in one call | Temptation to sneak business logic into the facade |

The central tension is granularity. Coarse calls are efficient over the wire but shaped by particular client needs; fine-grained interfaces are reusable but chatty. Remote Facade resolves the tension by refusing to pick one: it keeps fine-grained objects where calls are cheap and puts coarse methods only at the boundary where calls are expensive. The discipline it demands is keeping that boundary thin. A remote facade that only finds, delegates, and assembles is easy to change when clients change. One that has grown business rules is a second domain model in disguise.

## Implementation notes

- **Design methods around client tasks.** Start from the screens or workflows of remote callers, not from the domain classes.
- **Keep the facade stateless.** Stateless facades scale horizontally and survive restarts; Fowler recommends this, and stateful sessions should be a deliberate choice.
- **Put security and transactions here.** The facade is the natural place to check who the caller is and to open and commit one transaction per call.
- **Return explicit errors.** A typed result, as in the example, maps cleanly to HTTP status codes or RPC error codes and keeps domain exceptions from leaking.
- **Version the contract.** DTOs are a public API. Add fields compatibly and avoid renaming; the domain can change freely behind them.
- **Test at two levels.** Unit-test assemblers against domain objects, and test the facade with an in-memory repository to verify authorization and transactions.

## Known uses

- The Session Facade in Enterprise JavaBeans applications wrapped fine-grained entity beans behind coarse session-bean methods for exactly this reason.
- gRPC services are typically designed with coarse request and response messages, and Google's API design guidance favors resource-oriented methods that return whole resources rather than individual fields.
- Windows Communication Foundation (WCF) service contracts with data contracts were a common .NET form of remote facade with DTOs.
- Many REST APIs that front a rich internal domain model are remote facades in practice: each endpoint finds domain objects, calls them, and serializes a representation.

## Related patterns

- [Data Transfer Object](../data-transfer-object/): the bundles of data the facade sends and receives; the two patterns almost always appear together.
- [Facade](../facade/): the general GoF pattern for a simpler interface to a subsystem, without the focus on distribution.
- [Service Layer](../service-layer/): defines application operations and coordinates logic; a remote facade often sits on top of it.
- [API Gateway](../api-gateway/): a separate edge component that fronts many services rather than one application's objects.
- [Backends for Frontends](../backends-for-frontends/): a per-client-type backend, useful when one facade cannot serve diverging clients.
- [Gateway Aggregation](../gateway-aggregation/): combines calls to several services into one, at the gateway rather than inside a service.
- [Domain Model](../domain-model/): the fine-grained object model the facade protects from chatty remote use.
- [Layered Architecture](../layered-architecture/): the facade marks the boundary between the remote presentation and the application.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 7, "Distribution Strategies", and chapter 15, "Distribution Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Remote Facade", PoEAA catalog. <https://martinfowler.com/eaaCatalog/remoteFacade.html>
- Martin Fowler, "Microservices and the First Law of Distributed Objects", martinfowler.com, 2014. <https://martinfowler.com/articles/distributed-objects-microservices.html>
- Deepak Alur, John Crupi, and Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2nd edition, Prentice Hall, 2003.
- Oracle, "Core J2EE Patterns: Session Facade". <https://www.oracle.com/java/technologies/session-facade.html>
- Jim Waldo, Geoff Wyant, Ann Wollrath, and Sam Kendall, "A Note on Distributed Computing", Sun Microsystems Laboratories, Technical Report SMLI TR-94-29, 1994.
- Microsoft, "Chatty I/O antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Martin Fowler, "Data Transfer Object", PoEAA catalog. <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Wikipedia, "Fallacies of distributed computing". <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
