---
title: Database per Service
slug: database-per-service
category: microservices
kind: pattern
summary: Give each microservice its own private data store that only it may read and write, and share data only through the service's API or its events.
aliases:
  - Private Database per Service
  - Schema per Service
tags:
  - microservices
  - data-management
  - persistence
  - distributed-systems
related:
  - shared-database
  - saga
  - api-composition
  - command-query-responsibility-segregation
  - transactional-outbox
  - event-sourcing
  - polyglot-persistence
  - microservice-architecture
---

# Database per Service

## Summary

Each microservice owns its persistent data outright. No other service connects to that data store; anyone who needs the data asks the owning service through its API or listens to the events it publishes. The database becomes an implementation detail of the service, which is what lets teams change, scale, and deploy services independently.

## Also known as

Private Database per Service. "Schema per Service" and "Private Tables per Service" are lighter variants in which services share a database server but each owns a separate schema or set of tables.

## Intent

Keep services loosely coupled at the data level, so that a change to one service's storage never forces a coordinated change, deployment, or outage in another service.

## Problem

Picture an online store split into an Order service, a Customer service, and an Inventory service. During the migration away from the monolith, all three still talk to the same relational database. The Order service reads the `customers` table directly to check a credit limit, and the Inventory service joins `orders` to `stock_items` in a nightly report.

Then the Customer team needs to split `customers.address` into structured columns for a new tax provider. The change looks local, but a quick search finds eleven queries across three codebases that read that column. The migration now needs three teams, a shared release window, and a rollback plan for all of them. Meanwhile, a heavy inventory report locks rows that the checkout path needs, and checkout latency spikes every night at 2 a.m.

The services are separately deployed, but they are not independent. The shared database is a hidden, untyped, unversioned API that every team depends on and nobody owns. This is the [Shared Database](../shared-database/) situation, and it quietly undoes most of the benefits that a [Microservice Architecture](../microservice-architecture/) promises.

## Context and forces

- **Independent deployability.** A team should be able to change its schema and ship without asking anyone.
- **Business transactions span services.** Placing an order touches orders, customer credit, and stock. Something still has to keep them consistent.
- **Queries span services.** "Show me this customer's recent orders with product names" needs data owned by several services.
- **Different data, different stores.** Orders fit a relational model, a product catalog fits a document store, and a recommendation graph fits a graph database.
- **Isolation of load and failure.** One service's heavy query or runaway migration should not slow or break the others.
- **Operational cost.** More databases mean more backups, monitoring, credentials, and upgrades.
- **Distributed transactions are unattractive.** [Two-phase commit](../two-phase-commit/) across services is slow, couples availability, and is often unsupported by modern stores and message brokers.

## Solution

Make each service's data private. Only the owning service's code holds credentials for its store. Every other service reaches that data through a published interface: a synchronous API, or asynchronous [domain events](../domain-event/) that consumers use to build their own local copies.

"Private" is about access, not hardware. You can implement it at three levels of isolation:

- **Private tables per service**: services share a database and schema, and each owns specific tables. Cheapest, weakest; enforcement is by convention and database permissions.
- **Schema per service**: each service has its own schema on a shared server, with a database user that can only see that schema.
- **Database server per service**: each service has its own database instance, possibly of a different kind. Strongest isolation, highest operational cost.

Once data is private, the patterns that used to be a single SQL statement become explicit designs:

- Cross-service updates use a [Saga](../saga/): a sequence of local transactions coordinated by events or an orchestrator, with compensating actions for failure.
- Cross-service queries use [API Composition](../api-composition/) (call several services and join in memory) or [CQRS](../command-query-responsibility-segregation/) (maintain a read model fed by events).
- Reliable event publication uses a [Transactional Outbox](../transactional-outbox/), so that the local database write and the event cannot diverge.

The participants are:

- **Owning service**: the only code that reads or writes its store.
- **Private data store**: tables, schema, or a whole database, hidden behind the service.
- **Service API**: the contract other services use for commands and queries.
- **Domain events**: notifications of state changes that other services may subscribe to.
- **Local replicas or read models** in consuming services: data they copied from events for their own use.

## Structure

```mermaid
flowchart LR
    subgraph Orders["Order service"]
        OS[Order API] --> ODB[(Orders DB<br/>PostgreSQL)]
    end
    subgraph Customers["Customer service"]
        CS[Customer API] --> CDB[(Customers DB<br/>PostgreSQL)]
    end
    subgraph Catalog["Catalog service"]
        PS[Catalog API] --> PDB[(Products DB<br/>document store)]
    end
    OS -- "reserve credit (API call)" --> CS
    OS -- "OrderPlaced event" --> BUS{{Message broker}}
    BUS --> CS
    PS -- "ProductRenamed event" --> BUS
    BUS --> OS
```

Each service has a solid line only to its own store. Arrows between services are API calls or events, never database connections. The Order service keeps a small local copy of product names, refreshed from `ProductRenamed` events, so it can render order lines without calling the Catalog service on every read.

## Example

The Order service owns its database and keeps a local, read-only projection of customer credit status that it builds from the Customer service's events. It never queries the customer tables. Writes to its own tables and the outbox happen in one local transaction.

```typescript
// Minimal database abstraction for the Order service's own store.
interface Tx {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}
interface OrderDatabase {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface CustomerCreditChanged {
  type: "CustomerCreditChanged";
  customerId: string;
  availableCreditCents: number;
  version: number;
}

interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class InsufficientCreditError extends Error {
  constructor(customerId: string) {
    super(`Customer ${customerId} has insufficient credit`);
    this.name = "InsufficientCreditError";
  }
}

export class OrderService {
  constructor(private readonly db: OrderDatabase) {}

  // Event handler: keep a local projection of data owned by the Customer service.
  async onCustomerCreditChanged(event: CustomerCreditChanged): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO customer_credit_view (customer_id, available_credit_cents, version)
         VALUES ($1, $2, $3)
         ON CONFLICT (customer_id) DO UPDATE
           SET available_credit_cents = EXCLUDED.available_credit_cents,
               version = EXCLUDED.version
         WHERE customer_credit_view.version < EXCLUDED.version`,
        [event.customerId, event.availableCreditCents, event.version],
      );
    });
  }

  async placeOrder(customerId: string, lines: OrderLine[]): Promise<string> {
    const totalCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const orderId = crypto.randomUUID();

    return this.db.transaction(async (tx) => {
      const [credit] = await tx.query<{ available_credit_cents: number }>(
        "SELECT available_credit_cents FROM customer_credit_view WHERE customer_id = $1",
        [customerId],
      );
      // A fast pre-check against possibly stale data; the saga makes the real decision.
      if (credit && credit.available_credit_cents < totalCents) {
        throw new InsufficientCreditError(customerId);
      }

      await tx.query(
        "INSERT INTO orders (id, customer_id, status, total_cents) VALUES ($1, $2, 'PENDING', $3)",
        [orderId, customerId, totalCents],
      );
      for (const line of lines) {
        await tx.query(
          "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [orderId, line.sku, line.quantity, line.unitPriceCents],
        );
      }
      // Same transaction: the event is published later by an outbox relay.
      await tx.query(
        "INSERT INTO outbox (id, topic, payload) VALUES ($1, 'orders', $2)",
        [crypto.randomUUID(), JSON.stringify({ type: "OrderPlaced", orderId, customerId, totalCents })],
      );
      return orderId;
    });
  }

  // Saga step: the Customer service replies after reserving (or refusing) credit.
  async onCreditReservation(orderId: string, approved: boolean): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("UPDATE orders SET status = $2 WHERE id = $1 AND status = 'PENDING'", [
        orderId,
        approved ? "APPROVED" : "REJECTED",
      ]);
    });
  }
}

// Usage
declare const ordersDb: OrderDatabase;
const orders = new OrderService(ordersDb);
const id = await orders.placeOrder("cust-42", [
  { sku: "KB-101", quantity: 1, unitPriceCents: 8900 },
  { sku: "MS-220", quantity: 2, unitPriceCents: 2500 },
]);
console.log(`Order ${id} is pending credit approval`);
```

Three details matter. The Order service only ever touches its own tables, including `customer_credit_view`, which it owns even though the data originated elsewhere. The version check makes the event handler safe against redelivery and reordering. And the order starts as `PENDING`: the authoritative credit decision belongs to the Customer service, so the Order service waits for the saga's reply instead of pretending to have a global transaction.

## When to use

- You are building or migrating to microservices and want teams to deploy independently.
- Services have clearly different storage needs (relational, document, search index, time series) and you want [Polyglot Persistence](../polyglot-persistence/).
- One service's load profile (heavy analytics, bursty writes) threatens the latency of others sharing a database.
- Compliance requires strict isolation of some data, such as payment card or health records, with tight access control and auditing.
- Service boundaries follow [bounded contexts](../bounded-context/) that are stable enough that cross-service transactions are the exception, not the rule.

## When to not use

- You have a [Modular Monolith](../modular-monolith/) or a small system run by one team; separate modules with clear table ownership inside one database get most of the benefit at far lower cost.
- Your core workflows need strong, immediate consistency across what would be several services, such as double-entry ledger postings. Redraw the boundaries first.
- Boundaries are still in flux. Splitting data early locks in a guess; moving data between services later is expensive.
- You lack the operational capacity to run, back up, and monitor many data stores, and no managed offering covers you.
- Most of your screens are ad hoc reports joining everything; consider a separate analytics store fed by events instead of forcing those joins through APIs.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Teams change schemas and deploy without coordination | Business transactions need sagas and compensations |
| Each service picks the storage technology that fits | Cross-service queries need composition or read models |
| Load and failures in one store stay contained | Data is duplicated and [eventually consistent](https://en.wikipedia.org/wiki/Eventual_consistency) |
| Clear ownership and access control for sensitive data | More databases to operate, secure, back up, and upgrade |
| Services can scale storage independently | Reporting across the whole business needs a separate pipeline |

The central tension is between autonomy and consistency. A shared database gives you [ACID](https://en.wikipedia.org/wiki/ACID) transactions and arbitrary joins for free, at the cost of coupling every team to every schema. Database per service gives teams their independence back, and in exchange you must design for eventual consistency explicitly: decide which data each service copies, how stale it may be, and what happens when a multi-step business operation fails halfway. If that design work feels overwhelming for your domain, the boundaries are probably wrong.

## Implementation notes

- **Enforce privacy technically.** Give each service its own database credentials and grant nothing on other services' schemas. Convention alone erodes under deadline pressure.
- **Start with schema per service** if you are migrating from a monolith. It enforces ownership without multiplying servers, and you can move a schema to its own instance later.
- **Publish events reliably.** Writing to the database and then to a broker in two steps loses events on crashes. Use a transactional outbox with a [Polling Publisher](../polling-publisher/) or [Transaction Log Tailing](../transaction-log-tailing/).
- **Make consumers idempotent.** Events arrive more than once and sometimes out of order. Version numbers or an [Idempotent Receiver](../idempotent-receiver/) keep local copies correct.
- **Copy only what you need.** A local projection should hold the few fields the service uses, not a full mirror of another service's tables.
- **Plan reporting separately.** Feed a data warehouse or lake from service events or change data capture rather than granting analysts direct access to service databases.
- **Testing.** Test each service against its own real database in a container, and use [Consumer-Driven Contracts](../consumer-driven-contracts/) to test the API and event schemas that replaced the shared tables.

## Known uses

Amazon's move to service-oriented architecture in the early 2000s is widely described as requiring that teams communicate only through service interfaces, with no direct database access between teams. Chris Richardson's FTGO example application in *Microservices Patterns* uses a private database per service with sagas and CQRS. Microsoft's eShopOnContainers reference application gives its catalog, ordering, identity, and basket services separate data stores, including SQL Server and Redis.

## Related patterns

- [Shared Database](../shared-database/): the alternative this pattern replaces; simpler, strongly consistent, tightly coupled.
- [Saga](../saga/): coordinates business transactions that span several private databases.
- [API Composition](../api-composition/): answers cross-service queries by calling each owner and joining in memory.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): builds query-optimized views from other services' events.
- [Transactional Outbox](../transactional-outbox/): publishes events atomically with local database changes.
- [Event Sourcing](../event-sourcing/): an alternative persistence model whose event stream doubles as the integration feed.
- [Polyglot Persistence](../polyglot-persistence/): the freedom to choose different storage technologies, which this pattern enables.
- [API Gateway](../api-gateway/): often hosts API composition for client-facing queries.

## References and further reading

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, chapters 4 to 7. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Database per service", microservices.io. <https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson, "Pattern: Shared database", microservices.io. <https://microservices.io/patterns/data/shared-database.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Sam Newman, *Monolith to Microservices*, O'Reilly, 2019, chapter 4 on decomposing the database.
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014, section on decentralized data management. <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, "IntegrationDatabase", martinfowler.com. <https://martinfowler.com/bliki/IntegrationDatabase.html>
- Microsoft, "Data considerations for microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/data-considerations>
- Pat Helland, "Data on the Outside versus Data on the Inside", CIDR 2005.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapters 11 and 12. <https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/>
