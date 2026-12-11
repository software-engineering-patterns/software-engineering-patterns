---
title: Shared Database
slug: shared-database
category: enterprise-integration
kind: pattern
summary: Integrate applications by having them read and write the same database, so every application sees one consistent copy of the data.
aliases:
  - Integration Database
tags:
  - integration-styles
  - databases
  - eip
  - microservices
related:
  - database-per-service
  - file-transfer
  - remote-procedure-invocation
  - messaging
  - transactional-outbox
  - canonical-data-model
  - shared-kernel
  - event-carried-state-transfer
---

# Shared Database

## Summary

Shared Database integrates applications by pointing them at the same database. There is nothing to synchronize because there is only one copy: when the order application writes a row, the warehouse application can read it in the next millisecond, and both can change related data inside one transaction. The price is that the [database schema](https://en.wikipedia.org/wiki/Database_schema) becomes a public interface that every application depends on, which makes it hard to change and hard to own.

## Also known as

Integration Database, the name Martin Fowler uses for a database designed to serve several applications, in contrast to an Application Database that serves one.

## Intent

Give several applications immediate, consistent access to the same data by storing it once, in one place, under one set of transactional guarantees.

## Problem

A mid-sized retailer runs three applications: an order system, a warehouse system, and a billing system. They were written by different teams but all live on the same relational database server. The order system needs to know stock levels before it accepts an order. The warehouse system needs to see new orders to pick them. Billing needs to see shipped orders to invoice them.

The teams tried exporting nightly files, and customers ordered items that had sold out hours earlier. They considered building APIs between the systems, but that meant three new services, network failure handling, and a way to keep stock and orders consistent when a call fails halfway. Meanwhile the data was sitting right there, in tables on the same server.

So the order system reads `stock_levels` directly and decrements it in the same transaction that inserts the order. No order can ever be accepted against stock that is not there, because the database's [ACID](https://en.wikipedia.org/wiki/ACID) guarantees make the two writes one. For a while, this is wonderful.

Then the warehouse team splits `stock_levels.on_hand` into `on_hand` and `reserved` to support click-and-collect. The order system, which nobody on the warehouse team knew was writing that column, starts overselling. The billing team adds an index that makes the warehouse's nightly cycle count lock the table for twenty minutes. Every schema change now needs a meeting with three teams, and nobody is sure which application wrote the bad row in `orders`.

## Context and forces

- **Consistency is valuable.** Data that must never disagree (stock and orders, balances and payments) is far easier to protect inside one transaction than across a network.
- **Freshness is free.** A shared table has no synchronization lag, no stale copies, and no reconciliation jobs.
- **The schema becomes an API.** Every column any application reads is part of a contract that nobody wrote down and nobody can version.
- **Ownership blurs.** When several applications write the same table, no single team owns its invariants, and business rules end up duplicated (or contradicted) in each application.
- **Coupling at run time.** Applications compete for locks, connections, and I/O on one server. One team's heavy query is everyone's outage.
- **Deployment coupling.** A schema migration must be compatible with every application's current and next version, so releases get coordinated.
- **Different needs, one model.** Each application wants its own shape of the data; a single schema is a compromise none of them would choose.

## Solution

Store the data that several applications need in one database, with one schema, and let each application access it directly with ordinary queries and transactions. The database's transaction manager becomes the integration mechanism: it serializes conflicting writes, enforces constraints, and makes every committed change visible to every application at once.

Used carelessly, this is a [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) trap. Used deliberately, it works best with a few disciplines that turn the shared schema into something closer to a designed interface:

- **Owned tables.** Each table has one owning application that writes it. Other applications only read, or write through a routine the owner provides.
- **Integration schema.** Other applications do not query owned tables directly. They use [database views](https://en.wikipedia.org/wiki/Database_view) and stored routines in a separate schema, which the owning team treats as a published, versioned contract.
- **Constraints in the database.** Invariants that every application must respect (non-negative stock, valid status transitions, foreign keys) live as database constraints, not in application code that a fourth application might skip.

The participants are:

- **Shared database**: one logical database holding the integrated data.
- **Owning application**: the application responsible for a table's contents and invariants.
- **Client applications**: applications that read the data, or change it through the owner's contract.
- **Contract objects**: views, functions, and permissions that define what each client may see and do.

## Structure

```mermaid
flowchart LR
    subgraph DB[Shared database]
        S[(sales schema)]
        I[(inventory schema)]
        API[integration schema: views and functions]
    end
    O[Order application] -- owns --> S
    W[Warehouse application] -- owns --> I
    O -- reserve_stock() --> API
    W -- orders_to_pick view --> API
    B[Billing application] -- shipped_orders view --> API
    API --> S
    API --> I
```

Each application writes only its own schema. Cross-application access goes through the integration schema, which the owning teams maintain as a contract: they can rename internal columns freely as long as the views and functions keep their published shape. All of it still runs in one database, so a single transaction can still span an order insert and a stock reservation.

## Example

The warehouse team owns the `inventory` schema. Instead of letting the order system update `inventory.stock_levels` directly, it publishes a function in the `integration` schema and grants the order system permission to call it, and nothing else.

```sql
-- Owned by the warehouse team. Internal columns may change; this contract may not.
CREATE FUNCTION integration.reserve_stock(p_sku text, p_quantity int)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE inventory.stock_levels
     SET reserved = reserved + p_quantity
   WHERE sku = p_sku AND on_hand - reserved >= p_quantity
  RETURNING true;
$$;

-- Owned by the sales team, read by the warehouse.
CREATE VIEW integration.orders_to_pick AS
  SELECT o.id AS order_id, l.sku, l.quantity, o.placed_at
    FROM sales.orders o JOIN sales.order_lines l ON l.order_id = o.id
   WHERE o.status = 'placed';

GRANT EXECUTE ON FUNCTION integration.reserve_stock(text, int) TO order_app;
GRANT SELECT ON integration.orders_to_pick TO warehouse_app;
```

The order application places an order and reserves stock in one transaction. If any line cannot be reserved, the whole order rolls back and no stock is held.

```typescript
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.ORDERS_DATABASE_URL, max: 10 });

export interface NewOrder {
  customerId: string;
  lines: { sku: string; quantity: number }[];
}

export class OutOfStockError extends Error {
  constructor(public readonly sku: string) {
    super(`insufficient stock for ${sku}`);
    this.name = "OutOfStockError";
  }
}

export async function placeOrder(order: NewOrder): Promise<string> {
  // Reserve in a stable order so two concurrent orders cannot deadlock on the same SKUs.
  const lines = [...order.lines].sort((a, b) => a.sku.localeCompare(b.sku));
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const line of lines) {
      const result = await client.query<{ reserved: boolean | null }>(
        "SELECT integration.reserve_stock($1, $2) AS reserved",
        [line.sku, line.quantity],
      );
      if (result.rows[0]?.reserved !== true) throw new OutOfStockError(line.sku);
    }

    const inserted = await client.query<{ id: string }>(
      "INSERT INTO sales.orders (customer_id, status, placed_at) VALUES ($1, 'placed', now()) RETURNING id",
      [order.customerId],
    );
    const orderId = inserted.rows[0]?.id;
    if (!orderId) throw new Error("order insert returned no id");

    for (const line of lines) {
      await client.query(
        "INSERT INTO sales.order_lines (order_id, sku, quantity) VALUES ($1, $2, $3)",
        [orderId, line.sku, line.quantity],
      );
    }

    await client.query("COMMIT");
    return orderId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

The warehouse application reads its work queue through the view and never touches `sales.orders` directly:

```typescript
interface PickTask {
  order_id: string;
  sku: string;
  quantity: number;
  placed_at: Date;
}

export async function nextPickTasks(warehousePool: pg.Pool, limit = 100): Promise<PickTask[]> {
  const { rows } = await warehousePool.query<PickTask>(
    "SELECT order_id, sku, quantity, placed_at FROM integration.orders_to_pick ORDER BY placed_at LIMIT $1",
    [limit],
  );
  return rows;
}

try {
  const orderId = await placeOrder({ customerId: "c-1042", lines: [{ sku: "KETTLE-1", quantity: 2 }] });
  console.info(`order ${orderId} placed`);
} catch (error) {
  if (error instanceof OutOfStockError) console.warn(`rejected: ${error.sku} is out of stock`);
  else throw error;
}
```

The value of the pattern is visible in `placeOrder`: an order and its stock reservations commit together or not at all, with no compensation logic, no retries, and no window where they disagree. The discipline is visible in the SQL: the warehouse team can now split, rename, or reindex `stock_levels` without breaking the order system, as long as `reserve_stock` keeps its signature and meaning.

## When to use

- A small number of applications, owned by the same organization and ideally the same few teams, need strongly consistent access to the same data.
- Cross-application invariants matter more than independent deployability: stock and orders, ledgers and payments, seat inventory and bookings.
- You are integrating packaged or legacy applications that already share a database and cannot be changed.
- Read-only consumers such as reporting tools need current operational data and can use dedicated views or a read replica.
- You are part-way through splitting a monolith and need a temporary bridge while ownership moves service by service.

## When to not use

- Teams need to deploy and evolve their applications independently. Use [Database per Service](../database-per-service/) and integrate through APIs or [Messaging](../messaging/).
- The applications belong to different organizations or trust boundaries. Sharing a database grants far more access than any interface should.
- One application's workload would starve the others (heavy analytics on an operational database). Feed a separate store instead.
- The applications have genuinely different models of the same concept, and forcing one schema on them produces a lowest-common-denominator design.
- Scale demands that different data live on different technologies or in different regions.
- Nobody can name an owner for each shared table. Without ownership the pattern degrades into the [Shared Mutable State](../shared-mutable-state/) problem at database scale.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One copy of the data; no synchronization lag | The schema becomes a hidden, unversioned API |
| ACID transactions across what would otherwise be separate systems | Schema changes require coordination across every client |
| Familiar technology; no new middleware | Applications contend for locks, connections, and I/O |
| Database constraints enforce shared invariants for everyone | Business logic tends to be duplicated in each application |
| Easy ad hoc querying and reporting across domains | Hard to tell which application wrote what, and why |
| Fast to build for a handful of co-located applications | A single point of failure and a single scaling limit |

The central tension is consistency versus autonomy. A shared database gives you the strongest consistency available for free, and takes away each team's freedom to change its own data. Fowler's distinction between an Integration Database and an Application Database captures it: the first optimizes for agreement, the second for change. Most organizations that start with a shared database eventually move toward per-application databases integrated by messages, accepting [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) to get back independent releases. The disciplines above (owned tables, an integration schema, constraints in the database) slow that decay and make the eventual split cheaper.

## Implementation notes

- **Write down ownership.** Keep a table-to-owner map, and enforce it with database roles: each application connects with its own credentials and has only the grants it needs.
- **Use expand and contract migrations.** Add the new column or view first, migrate every client, then remove the old one. Never rename in place.
- **Watch transaction scope.** Cross-application transactions are the pattern's superpower and its biggest contention risk. Keep them short, and acquire rows in a consistent order to avoid deadlocks.
- **Prefer views and routines to raw tables.** They let the owner refactor internals behind a stable shape, and they document the contract in the database itself.
- **Separate reporting load.** Point heavy readers at a read replica or a warehouse fed by [change data capture](https://en.wikipedia.org/wiki/Change_data_capture).
- **Plan the exit.** If services will eventually split, publish changes as events (for example with a [Transactional Outbox](../transactional-outbox/)) so consumers can start building their own copies before the shared tables go away.
- **Avoid triggers as integration glue.** A [database trigger](https://en.wikipedia.org/wiki/Database_trigger) that one team adds to notify another hides behavior inside a shared resource where nobody expects it.

## Known uses

- Enterprise resource planning suites, where finance, purchasing, inventory, and sales modules operate on one shared database so that a goods receipt updates stock and accounts payable together.
- Many organizations' early microservice migrations, where new services keep reading the monolith's database during a transition period; Sam Newman's *Monolith to Microservices* discusses this as a pattern with explicit caveats.
- Business intelligence and reporting tools that query operational databases directly, often through reporting views.

## Related patterns

- [Database per Service](../database-per-service/): the opposite choice, where each service owns its data privately; Chris Richardson catalogs both.
- [File Transfer](../file-transfer/): integration through exported copies, trading freshness for decoupling.
- [Remote Procedure Invocation](../remote-procedure-invocation/): hides data behind an owner's API instead of exposing tables.
- [Messaging](../messaging/): propagates changes asynchronously so each application can keep its own store.
- [Transactional Outbox](../transactional-outbox/): publishes changes reliably from a database, a common step away from sharing tables.
- [Event-Carried State Transfer](../event-carried-state-transfer/): lets consumers keep local copies instead of reading the owner's tables.
- [Canonical Data Model](../canonical-data-model/): the message-world equivalent of one shared schema, with similar benefits and governance costs.
- [Shared Kernel](../shared-kernel/): the domain-driven design pattern for deliberately sharing a small part of a model between teams.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Shared Database", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SharedDataBaseIntegration.html>
- Chris Richardson, "Pattern: Shared database", microservices.io. <https://microservices.io/patterns/data/shared-database.html>
- Chris Richardson, "Pattern: Database per service", microservices.io. <https://microservices.io/patterns/data/database-per-service.html>
- Martin Fowler, "IntegrationDatabase", martinfowler.com. <https://martinfowler.com/bliki/IntegrationDatabase.html>
- Martin Fowler, "ApplicationDatabase", martinfowler.com. <https://martinfowler.com/bliki/ApplicationDatabase.html>
- Sam Newman, *Monolith to Microservices*, O'Reilly, 2019. <https://samnewman.io/books/monolith-to-microservices/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- PostgreSQL documentation, "CREATE VIEW". <https://www.postgresql.org/docs/current/sql-createview.html>
