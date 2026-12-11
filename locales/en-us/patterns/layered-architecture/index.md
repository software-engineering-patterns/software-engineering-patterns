---
title: Layered Architecture
slug: layered-architecture
category: architecture
kind: pattern
summary: Organize a system into horizontal layers, each offering services to the layer above and depending only on the layer below.
aliases:
  - Layers
  - N-layer architecture
  - Multilayered architecture
tags:
  - architecture-style
  - modularity
  - separation-of-concerns
  - monolith
related:
  - separation-of-concerns
  - hexagonal-architecture
  - clean-architecture
  - onion-architecture
  - service-layer
  - dependency-inversion-principle
  - client-server-architecture
  - modular-monolith
---

# Layered Architecture

## Summary

A layered architecture splits a system into horizontal slices, each at a different level of abstraction: for example presentation, application, domain, and data access. Each layer offers services to the layer above it and uses only the layer directly below it. The result is a system you can understand one layer at a time, where a change to how you store data or render pages stays inside one layer.

## Also known as

Layers (the name used in *Pattern-Oriented Software Architecture*), n-layer architecture, multilayered architecture. When the layers run on separate machines, people usually call it n-tier or [multitier architecture](https://en.wikipedia.org/wiki/Multitier_architecture).

## Intent

Structure a system that mixes low-level and high-level concerns so that each concern lives at one level of abstraction, dependencies point in one direction, and each layer can be understood, tested, and replaced without touching the layers that do not depend on it.

## Problem

Picture an order management application that started as a handful of HTTP handlers. Each handler parses the request, checks the customer's credit limit, computes tax, writes SQL, and formats a JSON response, all in one function. It worked for the first ten endpoints. Now there are eighty.

The tax rule changed last quarter, and someone had to find and edit it in eleven handlers; they missed two. The team wants to add a nightly batch job that places reorders, but the ordering logic is welded to HTTP request objects, so the batch job cannot reuse it. A database migration from one SQL dialect to another touches every file in the repository. Unit tests need a running database and a fake HTTP server, so nobody writes them.

The core problem is that concerns at very different levels of abstraction (wire formats, business rules, storage details) are tangled together. Every change touches everything, and nothing can be reused in a new context.

## Context and forces

- **Different parts change for different reasons.** User interface fashions change monthly, business rules change quarterly, and storage technology changes rarely but painfully.
- **People specialize.** Front-end developers, domain experts, and database specialists want to work without stepping on each other.
- **Reuse requires isolation.** Business logic you want to call from a web handler, a batch job, and a message consumer cannot depend on any one of them.
- **Indirection costs something.** Every boundary adds a call, a mapping, and a type, and too many boundaries make simple features slow to build.
- **Strictness versus convenience.** Skipping a layer is tempting when the middle layer only passes data through, but every skip erodes the structure.
- **Performance.** Data that crosses several layers may be copied and transformed several times.

## Solution

Divide the system into layers ordered from the most abstract and user-facing to the most concrete and infrastructural. Each layer has a well-defined interface and a single direction of dependency: downward. A layer may call the layer below it, and it knows nothing about the layers above. This is [separation of concerns](https://en.wikipedia.org/wiki/Separation_of_concerns) applied at the scale of the whole system.

A common split for business applications starts from the three principal layers Martin Fowler describes (presentation, domain, and data source) and adds an application layer between presentation and domain:

- **Presentation layer**: accepts input and renders output. HTTP controllers, command-line parsers, UI views. It translates the outside world's format into calls on the layer below.
- **Application (service) layer**: coordinates use cases. It opens transactions, loads domain objects, invokes domain behavior, and saves results. It holds no business rules of its own.
- **Domain (business) layer**: holds the business rules and the model: orders, credit limits, tax policies.
- **Data access (persistence) layer**: talks to databases, files, and external systems, and hides their details behind repositories or gateways.

Two variants matter in practice:

- **Strict (closed) layering**: a layer may only call the layer immediately below. This maximizes isolation.
- **Relaxed (open) layering**: a layer may call any layer below. This reduces pass-through code but couples the upper layers to more of the system. Richards and Ford suggest marking specific layers as "open" on purpose, for example a shared utilities layer, rather than letting every layer go open by accident.

The idea predates business software. Edsger Dijkstra structured the THE multiprogramming system as a hierarchy of layers in 1968, and network protocol stacks such as the [OSI model](https://en.wikipedia.org/wiki/OSI_model) are the most famous layered designs of all.

## Structure

```mermaid
flowchart TD
    Client([HTTP client / batch job]) --> P
    P[Presentation layer<br/>controllers, views] --> A
    A[Application layer<br/>use cases, transactions] --> D
    D[Domain layer<br/>entities, business rules] --> DA
    DA[Data access layer<br/>repositories, gateways] --> DB[(Database)]
```

A request enters at the top. The presentation layer validates and translates it into a use-case call. The application layer orchestrates the use case: it loads domain objects through the data access layer, asks them to apply business rules, and persists the result. Responses flow back up the same path. No arrow points upward: a lower layer never imports from a higher one, and if it needs to notify one, it does so through a callback or event interface that it owns.

## Example

This order system uses four layers. Each one lives in its own module, and each imports only from the layer below. Notice that the domain layer is pure TypeScript with no I/O, which makes it trivial to test.

```typescript
// ---- domain layer (no I/O, no framework) ----
export class CreditLimitExceededError extends Error {
  constructor(public readonly customerId: string) {
    super(`Customer ${customerId} has exceeded their credit limit`);
    this.name = "CreditLimitExceededError";
  }
}

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  constructor(
    public readonly id: string,
    public readonly customerId: string,
    public readonly lines: readonly OrderLine[],
  ) {
    if (lines.length === 0) throw new Error("An order needs at least one line");
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  totalWithTaxCents(taxRate: number): number {
    return Math.round(this.subtotalCents * (1 + taxRate));
  }
}

export interface Customer { id: string; creditLimitCents: number; openBalanceCents: number; region: string }

export function assertWithinCredit(customer: Customer, orderTotalCents: number): void {
  if (customer.openBalanceCents + orderTotalCents > customer.creditLimitCents) {
    throw new CreditLimitExceededError(customer.id);
  }
}

// ---- data access layer ----
export interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export class CustomerRepository {
  constructor(private readonly db: Db) {}
  async findById(id: string): Promise<Customer | undefined> {
    const rows = await this.db.query<Customer>(
      "SELECT id, credit_limit_cents AS \"creditLimitCents\", open_balance_cents AS \"openBalanceCents\", region FROM customers WHERE id = $1",
      [id],
    );
    return rows[0];
  }
  async addToBalance(id: string, cents: number): Promise<void> {
    await this.db.query("UPDATE customers SET open_balance_cents = open_balance_cents + $1 WHERE id = $2", [cents, id]);
  }
}

export class OrderRepository {
  constructor(private readonly db: Db) {}
  async save(order: Order, totalCents: number): Promise<void> {
    await this.db.query("INSERT INTO orders (id, customer_id, total_cents) VALUES ($1, $2, $3)", [order.id, order.customerId, totalCents]);
    for (const line of order.lines) {
      await this.db.query(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
  }
}

// ---- application layer ----
const TAX_RATES: Record<string, number> = { "US-CA": 0.0725, "US-OR": 0, "US-NY": 0.04 };

export interface PlaceOrderCommand { customerId: string; lines: OrderLine[] }
export interface PlaceOrderResult { orderId: string; totalCents: number }

export class OrderService {
  constructor(private readonly db: Db) {}

  async placeOrder(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    return this.db.transaction(async (tx) => {
      const customers = new CustomerRepository(tx);
      const orders = new OrderRepository(tx);

      const customer = await customers.findById(command.customerId);
      if (!customer) throw new Error(`Unknown customer ${command.customerId}`);

      const order = new Order(crypto.randomUUID(), customer.id, command.lines);
      const total = order.totalWithTaxCents(TAX_RATES[customer.region] ?? 0);
      assertWithinCredit(customer, total);

      await orders.save(order, total);
      await customers.addToBalance(customer.id, total);
      return { orderId: order.id, totalCents: total };
    });
  }
}

// ---- presentation layer ----
interface HttpRequest { body: unknown }
interface HttpResponse { status: number; body: unknown }

export class OrderController {
  constructor(private readonly orders: OrderService) {}

  async post(request: HttpRequest): Promise<HttpResponse> {
    const command = parsePlaceOrder(request.body);
    if (!command) return { status: 400, body: { error: "Invalid order payload" } };
    try {
      const result = await this.orders.placeOrder(command);
      return { status: 201, body: result };
    } catch (error) {
      if (error instanceof CreditLimitExceededError) return { status: 422, body: { error: error.message } };
      throw error;
    }
  }
}

function parsePlaceOrder(body: unknown): PlaceOrderCommand | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const { customerId, lines } = body as Record<string, unknown>;
  if (typeof customerId !== "string" || !Array.isArray(lines)) return undefined;
  return { customerId, lines: lines as OrderLine[] };
}
```

Wiring happens once at startup, and the same application layer serves both the HTTP controller and a batch job:

```typescript
declare const db: Db; // a pooled PostgreSQL client adapted to the Db interface

const orderService = new OrderService(db);
const controller = new OrderController(orderService);

// HTTP entry point
const response = await controller.post({
  body: { customerId: "c-1042", lines: [{ sku: "WIDGET-9", quantity: 3, unitPriceCents: 1_250 }] },
});
console.log(response.status, response.body);

// Nightly reorder job: a second presentation-layer client, same use case
async function runNightlyReorders(reorders: PlaceOrderCommand[]): Promise<void> {
  for (const command of reorders) {
    const { orderId } = await orderService.placeOrder(command);
    console.log(`reorder placed: ${orderId}`);
  }
}
```

The batch job reuses the business rules without any HTTP types, and the tax and credit rules live in exactly one place. To test the credit check you call `assertWithinCredit` directly; to test the use case you pass a fake `Db`.

## When to use

- You are building a typical business application with a user interface, business rules, and a database, and you want a structure every new team member already recognizes.
- The same business logic must be reachable from several entry points: web, API, batch, message consumers.
- Teams are organized by technical specialty and you want clean hand-offs between them.
- You are starting a project and do not yet know where the domain boundaries are; layers give you order without forcing early decomposition.
- You are building infrastructure with natural levels of abstraction, such as protocol stacks, operating systems, or drivers.

## When to not use

- The application is a thin CRUD (create, read, update, delete) wrapper over a database. Four layers of pass-through code add ceremony and no value.
- Most changes are feature-shaped and cut through every layer. If each ticket touches the controller, service, domain, and repository, consider [Vertical Slice Architecture](../vertical-slice-architecture/) or a [Modular Monolith](../modular-monolith/) organized by business capability.
- The domain must stay independent of the database. Classic layering makes the domain depend on data access; [Hexagonal Architecture](../hexagonal-architecture/) or [Clean Architecture](../clean-architecture/) invert that dependency.
- Throughput or latency budgets are tight and data would be copied through several representations on every request.
- The system is a stream of transformations on data rather than a stack of abstractions; [Pipes and Filters](../pipes-and-filters/) fits that shape better.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Easy to understand; most developers already know the shape | Feature changes often ripple through every layer |
| Concerns at different abstraction levels are isolated | Pass-through layers ("sinkhole" calls) add boilerplate with no logic |
| Lower layers can be reused by several upper layers | Classic form makes business rules depend on persistence |
| Each layer can be tested on its own with fakes below it | Extra mapping and calls can cost performance |
| Lower layers can be replaced behind a stable interface | Encourages organizing code by technical role instead of business capability |
| Supports specialized teams per layer | Strictness erodes quickly without automated dependency checks |

The central tension is between technical partitioning and domain partitioning. Layers group code by what kind of work it does (rendering, coordinating, storing), which makes technical changes cheap and local. Most business changes, however, are about one capability (returns, discounts, shipping) and cut across all the layers. If your change history shows that technical swaps are rare and feature work dominates, keep the layers but nest them inside business modules, or move to a domain-partitioned style. Richards and Ford call the failure mode the "architecture sinkhole" anti-pattern: when most requests pass through layers that do nothing, the layers are paying rent without earning it.

## Implementation notes

- **Enforce the direction automatically.** Use a dependency rule in your linter or build (for example ESLint import restrictions or a tool such as dependency-cruiser) so that a domain module importing a controller fails the build. Without enforcement, layers decay within months.
- **Keep the domain free of I/O.** Even in classic layering, keep SQL and HTTP out of the domain layer. Pass data in, get decisions out.
- **Invert the one dependency that hurts.** If you want the domain to own its repository interfaces, apply the [Dependency Inversion Principle](../dependency-inversion-principle/): the domain declares the interface and data access implements it. At that point you have moved toward an [Onion Architecture](../onion-architecture/).
- **Watch the application layer.** A [Service Layer](../service-layer/) should coordinate, not decide. When business rules creep into services, the domain layer becomes anemic.
- **Use data transfer objects at the top boundary only.** Mapping at every layer boundary doubles the code. Map where the representation actually changes, typically at the presentation edge.
- **Layers are not tiers.** A logical layer is a code boundary; a tier is a deployment boundary. You can run all four layers in one process, or split presentation onto a separate server in a [Client-Server Architecture](../client-server-architecture/). Treat the two decisions separately.
- **Test at each seam.** Unit-test the domain without fakes, test the application layer with an in-memory data layer, and keep a few end-to-end tests through all layers.

## Known uses

- The OSI reference model and the TCP/IP stack are layered: each protocol layer uses the services of the one below it.
- Dijkstra's THE multiprogramming system (1968) organized an operating system as a strict hierarchy of layers.
- Many enterprise frameworks guide applications into controller, service, and repository layers, for example Spring applications built with `@Controller`, `@Service`, and `@Repository` stereotypes.
- Microsoft's guidance for ASP.NET Core applications describes traditional n-layer architecture before introducing Clean Architecture as an alternative.

## Related patterns

- [Separation of Concerns](../separation-of-concerns/): the principle that layering applies at system scale.
- [Hexagonal Architecture](../hexagonal-architecture/): replaces the vertical stack with a core surrounded by ports and adapters, so the domain depends on nothing.
- [Onion Architecture](../onion-architecture/) and [Clean Architecture](../clean-architecture/): concentric layers with dependencies pointing inward, a direct answer to classic layering's domain-on-database dependency.
- [Service Layer](../service-layer/): the application layer of this pattern, described in detail.
- [Dependency Inversion Principle](../dependency-inversion-principle/): the tool for reversing a single layer dependency without abandoning the structure.
- [Client-Server Architecture](../client-server-architecture/): often the physical deployment of the top layer on a different machine from the rest.
- [Modular Monolith](../modular-monolith/): partitions by business capability first, often with layers inside each module.
- [Pipes and Filters](../pipes-and-filters/): another POSA1 structural pattern, organized around data flow instead of abstraction levels.

## References and further reading

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. The "Layers" pattern. <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Mark Richards and Neal Ford, *Fundamentals of Software Architecture: An Engineering Approach*, O'Reilly Media, 2020. Chapter on the layered architecture style, including open and closed layers and the sinkhole anti-pattern.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 1, "Layering". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "PresentationDomainDataLayering", martinfowler.com, 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Edsger W. Dijkstra, "The structure of the 'THE'-multiprogramming system", *Communications of the ACM* 11(5), 1968. <https://doi.org/10.1145/363095.363143>
- David Garlan and Mary Shaw, "An Introduction to Software Architecture", Carnegie Mellon University technical report CMU-CS-94-166, 1994. Discusses layered systems as an architectural style. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Microsoft, "N-tier architecture style", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier>
- Microsoft, "Common web application architectures", .NET architecture guides. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Wikipedia, "Multitier architecture". <https://en.wikipedia.org/wiki/Multitier_architecture>
