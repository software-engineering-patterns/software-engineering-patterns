---
title: Transaction Script
slug: transaction-script
category: enterprise-application
kind: pattern
summary: Organize business logic as one procedure per user request, where each procedure reads data, applies the rules, and writes the results inside a single transaction.
aliases:
  - Script
  - Procedural business logic
tags:
  - poeaa
  - domain-logic
  - procedural
  - persistence
related:
  - domain-model
  - table-module
  - service-layer
  - table-data-gateway
  - row-data-gateway
  - anemic-domain-model
  - duplicated-code
  - unit-of-work
---

# Transaction Script

## Summary

A transaction script is a single procedure that handles one request from start to finish: it validates input, reads what it needs from the database, applies the business rules, and writes the result, usually inside one [database transaction](https://en.wikipedia.org/wiki/Database_transaction). The application is a collection of such scripts, one per action the user can take. It is the simplest way to organize domain logic, and for a surprising number of systems it is also the right one.

## Also known as

Script, or simply procedural business logic. Martin Fowler named it in *Patterns of Enterprise Application Architecture* (PoEAA) as the first of three ways to organize domain logic, alongside [Domain Model](../domain-model/) and [Table Module](../table-module/).

## Intent

Keep each business operation in one readable place, written as a straight sequence of steps, so that anyone can follow what happens when a user clicks "Place order" without chasing behavior across a web of collaborating objects.

## Problem

You are building the back office for a small online store. The business needs a handful of operations: place an order, cancel an order, issue a refund, adjust stock after a delivery, and run a nightly report. Each operation is a few validation checks, a few queries, a calculation or two, and a few inserts or updates.

You could design a rich object model with `Order`, `OrderLine`, `Product`, `StockLevel`, and `Customer` classes, map them to tables with an object-relational mapper, and spread the rules across methods on those classes. But the rules are thin. Placing an order means "check stock, apply the discount code if valid, insert the order and its lines, decrement stock". There is little shared behavior to put on objects, and the mapping layer would cost more to build and learn than the logic it supports.

What you need is a way to write each operation so it is obviously correct, runs atomically, and can be read top to bottom by the next developer.

## Context and forces

- **The logic is mostly sequencing.** Each operation is a recipe of steps, with few rules that interact with each other.
- **Atomicity matters.** Stock and orders must change together or not at all, so each operation maps naturally onto one transaction.
- **Readability beats abstraction early on.** A procedure you can read in one screen is easier to review and debug than behavior split across ten classes.
- **Duplication creeps in.** Several operations need the same rule (is this discount code valid?), and the cheapest path is to copy it.
- **Complexity tends to grow.** Today's simple rule set becomes next year's tangle of special cases, and procedures do not scale gracefully with that growth.
- **Team familiarity.** Procedural code against SQL is something nearly every developer can work with on day one.

## Solution

Write one procedure (a function, or a method on a stateless class) for each business transaction. The procedure takes the request's input, opens a transaction, performs every step in order, and commits. Shared steps become ordinary helper functions. Data access is either written inline as SQL or delegated to a thin gateway such as a [Table Data Gateway](../table-data-gateway/) or a [Row Data Gateway](../row-data-gateway/).

The participants are:

- **Transaction script**: the procedure for one operation, such as `placeOrder` or `cancelOrder`. Scripts can live as separate functions, or be grouped by subject area into a class with several methods.
- **Helpers**: small functions for rules that more than one script needs, such as computing a discount.
- **Data access**: SQL or a gateway that returns plain records. The script does not own the data; it reads rows, decides, and writes rows.
- **Caller**: a controller, message handler, or command-line tool that turns external input into a script call.

Fowler describes two ways to package scripts: one class per script (closer to the [Command](../command/) pattern, convenient when scripts need to be queued or logged) or several scripts as methods of one class grouped by subject. Both are fine. What matters is that the unit of organization is the operation, not the concept.

## Structure

```mermaid
flowchart LR
    C[Controller or handler] --> S1[placeOrder script]
    C --> S2[cancelOrder script]
    C --> S3[recordDelivery script]
    S1 --> H[discount helper]
    S2 --> H
    S1 --> G[(Gateways or SQL)]
    S2 --> G
    S3 --> G
    G --> DB[(Database)]
```

Each controller action calls exactly one script. The script owns the transaction boundary and calls helpers for shared rules and gateways (or raw SQL) for data. Nothing persists between calls: the database is the only state. When you read the `placeOrder` box, you are reading the whole story of placing an order.

## Example

The scripts below use a minimal database client interface so the example stays framework-free. In practice this would be `pg`, `mysql2`, Knex, or Kysely.

```typescript
// Minimal database client, as provided by any SQL driver wrapper.
interface Tx {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export class BusinessRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BusinessRuleError";
  }
}

export interface PlaceOrderInput {
  customerId: string;
  lines: { sku: string; quantity: number }[];
  discountCode?: string;
}

interface ProductRow { sku: string; price_cents: number; stock: number }
interface DiscountRow { code: string; percent_off: number; expires_at: Date; min_subtotal_cents: number }

// Shared helper: used by placeOrder and by the quote endpoint.
async function discountFor(tx: Tx, code: string | undefined, subtotalCents: number): Promise<number> {
  if (!code) return 0;
  const [discount] = await tx.query<DiscountRow>(
    "SELECT code, percent_off, expires_at, min_subtotal_cents FROM discount_codes WHERE code = $1",
    [code],
  );
  if (!discount || discount.expires_at < new Date()) throw new BusinessRuleError("Discount code is not valid");
  if (subtotalCents < discount.min_subtotal_cents) throw new BusinessRuleError("Order is below the discount minimum");
  return Math.round((subtotalCents * discount.percent_off) / 100);
}

export async function placeOrder(db: Database, input: PlaceOrderInput): Promise<{ orderId: string; totalCents: number }> {
  if (input.lines.length === 0) throw new BusinessRuleError("An order needs at least one line");

  return db.transaction(async (tx) => {
    // 1. Load and lock the products so concurrent orders cannot oversell.
    const skus = input.lines.map((l) => l.sku);
    const products = await tx.query<ProductRow>(
      "SELECT sku, price_cents, stock FROM products WHERE sku = ANY($1) FOR UPDATE",
      [skus],
    );
    const bySku = new Map(products.map((p) => [p.sku, p]));

    // 2. Check stock and price each line.
    let subtotalCents = 0;
    for (const line of input.lines) {
      const product = bySku.get(line.sku);
      if (!product) throw new BusinessRuleError(`Unknown product ${line.sku}`);
      if (line.quantity <= 0) throw new BusinessRuleError(`Invalid quantity for ${line.sku}`);
      if (product.stock < line.quantity) throw new BusinessRuleError(`Only ${product.stock} of ${line.sku} left`);
      subtotalCents += product.price_cents * line.quantity;
    }

    // 3. Apply discount and compute the total.
    const discountCents = await discountFor(tx, input.discountCode, subtotalCents);
    const totalCents = subtotalCents - discountCents;

    // 4. Write the order, its lines, and the stock changes.
    const orderId = crypto.randomUUID();
    await tx.execute(
      "INSERT INTO orders (id, customer_id, subtotal_cents, discount_cents, total_cents, status) VALUES ($1, $2, $3, $4, $5, 'placed')",
      [orderId, input.customerId, subtotalCents, discountCents, totalCents],
    );
    for (const line of input.lines) {
      const product = bySku.get(line.sku)!;
      await tx.execute(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [orderId, line.sku, line.quantity, product.price_cents],
      );
      await tx.execute("UPDATE products SET stock = stock - $1 WHERE sku = $2", [line.quantity, line.sku]);
    }

    return { orderId, totalCents };
  });
}

export async function cancelOrder(db: Database, orderId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [order] = await tx.query<{ status: string }>("SELECT status FROM orders WHERE id = $1 FOR UPDATE", [orderId]);
    if (!order) throw new BusinessRuleError("Order not found");
    if (order.status !== "placed") throw new BusinessRuleError(`Cannot cancel an order that is ${order.status}`);

    const lines = await tx.query<{ sku: string; quantity: number }>(
      "SELECT sku, quantity FROM order_lines WHERE order_id = $1",
      [orderId],
    );
    for (const line of lines) {
      await tx.execute("UPDATE products SET stock = stock + $1 WHERE sku = $2", [line.quantity, line.sku]);
    }
    await tx.execute("UPDATE orders SET status = 'canceled', canceled_at = now() WHERE id = $1", [orderId]);
  });
}
```

And the caller, a thin HTTP handler that maps errors to status codes:

```typescript
declare const db: Database;

export async function handlePlaceOrder(request: Request): Promise<Response> {
  const input = (await request.json()) as PlaceOrderInput;
  try {
    const result = await placeOrder(db, input);
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof BusinessRuleError) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
}
```

Read `placeOrder` once and you know everything that happens when an order is placed, in order. The `FOR UPDATE` lock, the transaction, and the stock update are all visible. That visibility is the pattern's main selling point. Notice also where it will hurt: when a second kind of discount arrives (buy two, get one free), `discountFor` grows a branch, and when the quote endpoint and the checkout disagree about rounding, you will find out the hard way that the same rule was copied into two scripts.

## When to use

- The business rules are simple: validation, lookups, arithmetic, and a few conditional branches.
- Each operation is mostly independent, with little behavior shared between them.
- You are building a small application, an internal tool, a prototype, or a batch job where speed of delivery matters more than long-term flexibility.
- The team is comfortable with SQL and procedural code, and an object-relational mapping layer would add more friction than value.
- Performance-sensitive operations need precise control over the SQL that runs.
- You are adding a few operations to a system whose data lives mostly in reporting or integration tables, with little behavior of its own.

## When to not use

- The domain has many interacting rules (pricing tiers, eligibility, state transitions, policies) that several operations must apply consistently. A [Domain Model](../domain-model/) handles that growth far better.
- You notice the same conditional logic appearing in many scripts. That is the [Duplicated Code](../duplicated-code/) smell signaling that behavior wants a home on an object.
- Scripts are growing into hundred-line procedures with nested branches: the [Long Function](../long-function/) smell at architectural scale.
- Your platform offers strong tooling around record sets (for example .NET `DataSet`) and you want to lean on it; [Table Module](../table-module/) fits that environment better.
- You are already using a rich domain model and are tempted to add "just one" script that bypasses it. That splits the rules into two places.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Very easy to read: one operation, one procedure, top to bottom | Shared rules tend to be duplicated across scripts |
| Transaction boundary is explicit and obvious | Scales poorly as rules multiply and interact |
| Works with plain SQL and minimal infrastructure | Little reuse beyond helper functions |
| Fast to write and to onboard new developers | Tends toward long, branching procedures over time |
| Precise control over queries and performance | Hard to test rules without a database, since logic and data access are interleaved |
| Easy to refactor toward a domain model later, script by script | Business concepts never get a single home in code |

The central tension is between immediate simplicity and long-term growth. Transaction Script is the cheapest pattern to start with and the most expensive to stretch. Fowler's own advice is that the cost of a domain model is worth paying only once the logic is complex enough, and that the crossover point is hard to see in advance. Start with scripts when the rules are genuinely simple, watch for duplication and conditional sprawl, and refactor toward a [Domain Model](../domain-model/) when a concept keeps showing up in several scripts with the same rules attached.

## Implementation notes

- **Keep the transaction inside the script.** The script should open and commit its own transaction, or receive one from a [Service Layer](../service-layer/) that does. Avoid helpers that open their own transactions.
- **Extract rules, not steps.** When duplication appears, pull the shared rule into a pure function that takes data and returns a decision. Pure functions are easy to unit test without a database.
- **Lock deliberately.** Read-then-write scripts such as stock checks need a row lock (`SELECT ... FOR UPDATE`) or an optimistic version check; see [Optimistic Offline Lock](../optimistic-offline-lock/) for the latter.
- **Separate SQL when it gets noisy.** A [Table Data Gateway](../table-data-gateway/) keeps SQL strings out of the script while leaving the script procedural.
- **Test at the script level.** Integration tests that call `placeOrder` against a real, disposable database (for example in a container) give the best confidence for this pattern.
- **Watch for the anemic trap.** If you build entity classes with only getters and setters and keep all logic in scripts, you have Transaction Script with extra ceremony. That is the [Anemic Domain Model](../anemic-domain-model/) anti-pattern when it is mistaken for a domain model.

## Known uses

- Classic server-side web applications written in PHP, Perl CGI, or Active Server Pages, where each page handled one request with inline SQL.
- [Stored procedures](https://en.wikipedia.org/wiki/Stored_procedure) in many enterprise databases are transaction scripts that happen to run inside the database engine.
- Serverless functions and small HTTP handlers often follow this pattern by default: one function, one operation, one transaction.
- Fowler's PoEAA uses a revenue recognition example to show Transaction Script side by side with Domain Model and Table Module.

## Related patterns

- [Domain Model](../domain-model/): the object-oriented alternative, better for complex logic, more expensive to set up.
- [Table Module](../table-module/): the middle ground, one class per table operating on record sets.
- [Service Layer](../service-layer/): often implemented as a set of transaction scripts, or as a thin layer that coordinates a domain model.
- [Table Data Gateway](../table-data-gateway/): a natural data access companion that keeps SQL out of scripts.
- [Row Data Gateway](../row-data-gateway/): an alternative data access style returning one object per row.
- [Command](../command/): one class per script turns each operation into a command object.
- [Anemic Domain Model](../anemic-domain-model/): what you get when transaction scripts sit on top of data-only entity classes while claiming to be a domain model.
- [Unit of Work](../unit-of-work/): usually unnecessary here, because each script writes its changes directly.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 9, "Domain Logic Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Transaction Script", PoEAA catalog. <https://martinfowler.com/eaaCatalog/transactionScript.html>
- Martin Fowler, "AnemicDomainModel", martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Dino Esposito and Andrea Saltarello, *Microsoft .NET: Architecting Applications for the Enterprise*, 2nd edition, Microsoft Press, 2014. Compares Transaction Script, Table Module, and Domain Model in a .NET setting.
- Microsoft, "Design a DDD-oriented microservice", .NET Microservices: Architecture for Containerized .NET Applications. Discusses when simpler, data-driven approaches are preferable to a domain model. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The counterpoint: when and why to move beyond procedural logic. <https://www.domainlanguage.com/ddd/>
- Wikipedia, "Stored procedure". <https://en.wikipedia.org/wiki/Stored_procedure>
