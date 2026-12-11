---
title: Vertical Slice Architecture
slug: vertical-slice-architecture
category: architecture
kind: pattern
summary: Organize an application around individual features or requests, each a slice that owns everything from the endpoint down to data access, instead of around horizontal technical layers.
aliases:
  - Feature slices
  - Feature folders
tags:
  - code-organization
  - cohesion
  - coupling
  - cqrs
related:
  - layered-architecture
  - clean-architecture
  - command-query-responsibility-segregation
  - transaction-script
  - mediator
  - modular-monolith
  - domain-model
  - high-cohesion
---

# Vertical Slice Architecture

## Summary

Vertical slice architecture structures an application by feature rather than by technical layer. Each request the system handles, such as "place order" or "get order summary", is a slice that contains its own input model, validation, logic, data access, and response, usually in one folder or even one file. Slices share as little as possible with each other, so adding or changing a feature means touching one slice instead of editing every layer.

## Also known as

Feature slices, feature folders. Jimmy Bogard named and described the approach in his 2018 article "Vertical Slice Architecture", building on years of using it with his MediatR library. It is related to, but narrower than, "package by feature".

## Intent

Maximize [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) within a feature and minimize coupling between features, so that each change is local and each slice can use the simplest implementation that fits its own needs.

## Problem

Consider a typical layered order system: controllers, services, repositories, and entities, each in its own folder or project. You are asked to add "let customers apply a gift card at checkout". You add an endpoint to `OrdersController`, a method to `OrderService`, a method to `IOrderRepository` and its implementation, a property to the `Order` entity, and a field to `OrderDto`. Five files in five folders, most of which are already hundreds of lines long because every feature in the order area has been adding to them for years.

The layers made each kind of code easy to find, but they spread each feature across the whole codebase. Shared services grow into grab bags of loosely related methods. A change to `OrderService` to support gift cards risks breaking refunds, because both use the same method with a new flag. Reads that only need three columns go through the same repository and rich domain object as complex writes, so you load an aggregate and map it twice just to show a list. And the [Layered Architecture](../layered-architecture/) rule that every request must pass through every layer adds ceremony to the simplest operations.

## Context and forces

- **Changes are usually feature-shaped.** Product requests arrive as "add this capability", not "change the data access layer".
- **Features differ in complexity.** A lookup screen and a pricing engine do not deserve the same structure.
- **Shared abstractions attract coupling.** A generic repository or service used by every feature makes every feature depend on every other feature's needs.
- **Duplication is a risk too.** Without shared code, the same validation or calculation can drift between slices.
- **Teams need conventions.** Total freedom inside each slice can make the codebase inconsistent.
- **Cross-cutting concerns still exist.** Logging, authorization, transactions, and validation apply to every request.

## Solution

Treat each request as a unit of design. For every command (a change) and every query (a read), create a slice that owns the full path from the edge of the system to the data store and back. Group the slice's files together, named after the feature. Inside a slice, use whatever approach suits it: a few lines of SQL for a simple query, a rich [Domain Model](../domain-model/) for a rule-heavy command, a call to an external service for something else.

The participants are:

- **Request**: the input type for one operation, such as `PlaceOrder` or `GetOrderSummary`.
- **Handler**: the code that fulfills the request. It can be a single function. It may talk directly to the database, call domain objects, or both.
- **Response**: the output type, shaped for the caller rather than for the database.
- **Validator** (optional): input rules for that request, kept beside it.
- **Pipeline** (optional): cross-cutting behaviors (logging, validation, authorization, transactions) applied around every handler, often via a [Mediator](../mediator/) or middleware.
- **Shared domain code**: domain objects and services extracted when several slices genuinely need the same business rules. It grows from refactoring, not from up-front layering.

The approach fits [Command Query Responsibility Segregation](../command-query-responsibility-segregation/) naturally, because commands and queries are already separate slices with separate models. Bogard's guidance is to start each slice simple, in the style of a [Transaction Script](../transaction-script/), and refactor toward a domain model when code smells such as duplicated business logic appear.

## Structure

```mermaid
flowchart LR
    subgraph PlaceOrder[Place order slice]
      PO1[Endpoint] --> PO2[Validator] --> PO3[Handler] --> PO4[Domain model + repository]
    end
    subgraph GetSummary[Get order summary slice]
      GS1[Endpoint] --> GS2[Handler] --> GS3[Direct SQL query]
    end
    subgraph CancelOrder[Cancel order slice]
      CO1[Endpoint] --> CO2[Handler] --> CO3[Domain model + repository]
    end
    PO4 --> DB[(Database)]
    GS3 --> DB
    CO3 --> DB
```

Read the diagram as columns rather than rows. In a layered design, you would see horizontal bands (presentation, business, data) that every request crosses. Here each request is a vertical column with its own path to the database. The place-order and cancel-order slices both use the same domain model because they share business rules; the summary slice skips it and reads exactly the columns it needs.

## Example

Here is an order feature area organized as slices. The directory layout carries much of the design:

```text
src/features/orders/
  place-order.ts
  get-order-summary.ts
  cancel-order.ts
  order.ts          // shared domain rules, extracted once two slices needed them
src/infrastructure/
  db.ts
  http.ts
```

The command slice validates input, uses the domain object for its rules, and writes in a transaction. Everything it needs sits in one file.

```typescript
// src/features/orders/place-order.ts
import type { Db } from "../../infrastructure/db.js";
import { DomainError, Order } from "./order.js";

export interface PlaceOrderRequest {
  customerId: string;
  lines: { sku: string; quantity: number }[];
}

export interface PlaceOrderResponse {
  orderId: string;
  totalCents: number;
}

export async function placeOrder(db: Db, input: unknown): Promise<PlaceOrderResponse> {
  const request = validate(input);

  return db.transaction(async (tx) => {
    const skus = request.lines.map((l) => l.sku);
    const prices = await tx.query<{ sku: string; price_cents: number }>(
      "select sku, price_cents from products where sku = any($1) and active",
      [skus],
    );
    const order = Order.place(request.customerId, request.lines, new Map(prices.map((p) => [p.sku, p.price_cents] as const)));

    await tx.execute(
      "insert into orders (id, customer_id, status, total_cents) values ($1, $2, $3, $4)",
      [order.id, order.customerId, order.status, order.totalCents],
    );
    for (const line of order.lines) {
      await tx.execute(
        "insert into order_lines (order_id, sku, quantity, unit_price_cents) values ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    return { orderId: order.id, totalCents: order.totalCents };
  });
}

// Validation lives with the slice that needs it.
function validate(input: unknown): PlaceOrderRequest {
  const body = input as Partial<PlaceOrderRequest> | null;
  if (typeof body?.customerId !== "string" || body.customerId.length === 0) throw new DomainError("customerId is required");
  if (!Array.isArray(body.lines) || body.lines.length === 0) throw new DomainError("at least one line is required");
  for (const line of body.lines) {
    if (typeof line?.sku !== "string" || !Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new DomainError("each line needs a sku and a positive integer quantity");
    }
  }
  return { customerId: body.customerId, lines: body.lines.map((l) => ({ sku: l.sku, quantity: l.quantity })) };
}
```

The query slice is deliberately different. It has no domain object, no repository, and returns exactly what the screen shows.

```typescript
// src/features/orders/get-order-summary.ts
import type { Db } from "../../infrastructure/db.js";

export interface OrderSummary {
  orderId: string;
  status: string;
  totalCents: number;
  itemCount: number;
  placedAt: string;
}

export async function getOrderSummary(db: Db, orderId: string, customerId: string): Promise<OrderSummary | null> {
  const rows = await db.query<OrderSummary>(
    `select o.id as "orderId", o.status, o.total_cents as "totalCents",
            coalesce(sum(l.quantity), 0)::int as "itemCount", o.created_at as "placedAt"
       from orders o left join order_lines l on l.order_id = o.id
      where o.id = $1 and o.customer_id = $2
      group by o.id`,
    [orderId, customerId],
  );
  return rows[0] ?? null;
}
```

The shared domain object holds only rules that more than one slice needs, and the HTTP wiring is a thin list of routes, each pointing at one slice.

```typescript
// src/features/orders/order.ts
import { randomUUID } from "node:crypto";

export class DomainError extends Error {}

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    readonly status: "placed" | "canceled",
  ) {}

  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  static place(customerId: string, lines: { sku: string; quantity: number }[], prices: Map<string, number>): Order {
    const priced = lines.map((l) => {
      const unitPriceCents = prices.get(l.sku);
      if (unitPriceCents === undefined) throw new DomainError("Unknown or inactive SKU " + l.sku);
      return { ...l, unitPriceCents };
    });
    return new Order(randomUUID(), customerId, priced, "placed");
  }
}

// src/infrastructure/http.ts (excerpt)
import { placeOrder } from "../features/orders/place-order.js";
import { getOrderSummary } from "../features/orders/get-order-summary.js";
import type { Db } from "./db.js";

export function routes(db: Db) {
  return {
    "POST /orders": (body: unknown) => placeOrder(db, body),
    "GET /orders/:id": (params: { id: string }, user: { customerId: string }) =>
      getOrderSummary(db, params.id, user.customerId),
  } as const;
}
```

Adding gift cards now means adding `apply-gift-card.ts` beside these files and one route. Nothing in `get-order-summary.ts` changes, and nothing outside the orders folder needs to know.

## When to use

- Most work arrives as new or changed features, and you want each change to touch as few files as possible.
- Features vary widely in complexity, and you want simple ones to stay simple.
- You already separate commands from queries, or want to, and a single shared model for both has become awkward.
- A layered codebase has grown "god services" and generic repositories that every feature depends on.
- The team is comfortable recognizing duplication and refactoring shared logic out when it appears.

## When to not use

- The application is mostly a thin create-read-update-delete (CRUD) layer over a database with nearly identical operations; a generic approach may be shorter.
- The team is inexperienced with refactoring and would let duplicated business rules drift between slices.
- The domain is dominated by complex, interlocking invariants that most operations touch; a strong central domain model may be the better organizing principle, with slices only at the application edge.
- You need strict, enforced technical layering for regulatory or organizational reasons, for example separate teams owning the user interface and the data layer.
- The codebase is a reusable library rather than an application handling requests; there are no natural "requests" to slice by.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Changes are local: one feature, one folder | Some duplication across slices until it is refactored out |
| Each slice can use the simplest suitable approach | Inconsistency between slices if conventions are weak |
| No shared services growing into god objects | Shared business rules can be missed and drift |
| Fits CQRS naturally; queries can bypass the domain model | Cross-cutting concerns need a pipeline or middleware to stay consistent |
| Easy to delete a feature: remove its slice | Developers used to layers must learn when to extract shared code |
| New team members can understand one feature end to end | Harder to swap infrastructure wholesale, since slices use it directly |

The central tension is between locality and reuse. Layered and clean architectures push you to define reusable abstractions up front, which keeps code consistent but couples features through those abstractions. Vertical slices push you to keep everything local, which decouples features but risks duplication. The slice approach resolves it by deferring reuse: write each slice plainly, then extract shared domain logic when real duplication appears (the [Rule of Three](../rule-of-three/) is a useful heuristic). That works only if you actually do the refactoring.

## Implementation notes

- **Name slices after behavior.** `place-order`, `cancel-order`, `get-order-summary`, not `order-service`.
- **Keep cross-cutting concerns in a pipeline.** Authorization, validation, logging, and transactions belong in middleware or mediator behaviors so that slices do not each reinvent them.
- **Group by feature area.** A folder per business area (orders, billing, catalog) with slices inside keeps the tree navigable. These areas often become the modules of a [Modular Monolith](../modular-monolith/).
- **Extract domain code deliberately.** When two slices need the same invariant, move it into a domain object or function, as `Order.place` does above.
- **Test at the slice level.** Integration tests that send a request to a handler and check the database give high confidence with little mocking, because the slice is the unit of behavior.
- **Vertical slices are compatible with ports and adapters.** You can still keep infrastructure behind interfaces where it pays off; the difference is that the code is organized by feature first.

## Known uses

- MediatR, Jimmy Bogard's .NET library, is widely used to implement vertical slices with a request, a handler, and pipeline behaviors.
- Bogard's ContosoUniversity sample applications on GitHub show the approach in ASP.NET Core.
- Many teams apply the same organization in Node.js and Java codebases as feature folders, sometimes with a mediator and sometimes with plain functions as in the example above.

## Related patterns

- [Layered Architecture](../layered-architecture/): the horizontal organization that vertical slices react against.
- [Clean Architecture](../clean-architecture/): also centers on use cases, but enforces concentric layers and abstractions around them; vertical slices relax those rules inside each feature.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): commands and queries become separate slices with separate models.
- [Transaction Script](../transaction-script/): the simple starting point for many slices.
- [Domain Model](../domain-model/): where shared business rules move when slices need them.
- [Mediator](../mediator/): a common mechanism for dispatching requests to slice handlers with a shared pipeline.
- [Modular Monolith](../modular-monolith/): groups slices into modules with enforced boundaries.
- [Self-Contained Systems](../self-contained-systems/): the same "own the whole stack for one concern" idea, at the scale of whole applications.

## References and further reading

- Jimmy Bogard, "Vertical Slice Architecture", jimmybogard.com, 2018. <https://www.jimmybogard.com/vertical-slice-architecture/>
- Jimmy Bogard, ContosoUniversity sample with Razor Pages and vertical slices, GitHub. <https://github.com/jbogard/ContosoUniversityDotNetCore-Pages>
- Martin Fowler, "PresentationDomainDataLayering", martinfowler.com, 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, for Transaction Script and Domain Model.
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017.
- Greg Young, "CQRS Documents", 2010. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler, "CQRS", martinfowler.com, 2011. <https://martinfowler.com/bliki/CQRS.html>
