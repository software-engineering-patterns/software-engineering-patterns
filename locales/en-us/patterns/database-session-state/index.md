---
title: Database Session State
slug: database-session-state
category: enterprise-application
kind: pattern
summary: Store a user's session state as ordinary records in the application database, marked as pending until the business transaction commits.
aliases: []
tags:
  - poeaa
  - session-state
  - persistence
  - scalability
related:
  - server-session-state
  - client-session-state
  - unit-of-work
  - optimistic-offline-lock
  - pessimistic-offline-lock
  - data-mapper
  - repository
  - shared-nothing-architecture
---

# Database Session State

## Summary

Database Session State keeps the data of an in-progress conversation in the application's own database, as ordinary rows in ordinary tables, and keeps only a session or draft identifier on the client. The server reads what it needs from the database on each request and writes changes back before responding, so it holds nothing in memory between requests. Because the session lives alongside committed data, you must keep pending data from being mistaken for real business records, and clean up the drafts users abandon.

## Intent

Make the web and application tiers stateless and the in-progress work durable and queryable, by storing session data in the same database as the business data it will eventually become.

## Problem

A wholesale supplier lets its business customers build purchase orders on a web portal. A buyer starts an order on Monday, adds forty lines from the catalog, leaves for a meeting, continues on Tuesday from a different laptop, and asks a colleague to review it before submitting on Wednesday. Meanwhile the supplier's sales team wants to see large orders that are still being built, so they can call the customer about volume discounts.

[Client Session State](../client-session-state/) cannot hold forty lines, does not follow the buyer to another laptop, and is invisible to the sales team. [Server Session State](../server-session-state/) can hold the lines, but it lives in a cache with a 30-minute idle timeout and stores the draft as an opaque blob. The colleague cannot open it, the sales team cannot query it, and a cache eviction on Monday night loses the buyer's work.

The draft order looks a lot like a real order. It has lines, products, quantities, and a customer. The natural home for it is the order tables. The trouble is that a draft is not an order: it must not be picked, invoiced, counted in revenue reports, or allowed to reserve stock forever.

## Context and forces

- **Stateless servers are easy to scale.** If every request reads its state from the database, any instance can serve any request.
- **Some sessions are long and valuable.** Losing hours of work to a cache eviction or a deployment is unacceptable.
- **Other people need to see in-progress work.** Colleagues, approvers, support staff, and analytics may all query drafts.
- **Pending data must be isolated.** Committed business records have rules, reports, and downstream consumers that drafts must not trigger.
- **The database is already the bottleneck.** Reading and writing session data on every request adds load to the most expensive tier.
- **Abandoned sessions accumulate.** Without cleanup, draft rows grow without bound and slow queries on the real tables.

## Solution

Treat session data as data. On each request, the server takes the session identifier from the client (often a draft ID in the URL or a cookie), loads the relevant records from the database, applies the change, and writes the records back. No object survives in memory between requests.

The hard part is the boundary between pending and committed data. Fowler describes two main approaches:

- **A pending marker on the real tables.** Add a status or `is_pending` column, and a session identifier, to the tables the draft uses. Committing the [database transaction](https://en.wikipedia.org/wiki/Database_transaction) that finishes the business transaction flips the marker. Every query that should see only committed data must filter on it, which is easy to forget; views or row-level policies help.
- **Separate pending tables.** Keep drafts in `draft_orders` and `draft_order_lines`, with the same or a looser schema, and copy them into the real tables on commit. Committed-data queries are safe by default, at the cost of duplicate schema and a copy step.

The participants are:

- **Session or draft identifier**: the key the client sends back; it may be a database primary key.
- **Session records**: rows holding the in-progress state, linked to the identifier.
- **Mapper or repository**: loads and saves the records on each request, often a [Data Mapper](../data-mapper/) or [Repository](../repository/).
- **Commit step**: validates the draft and turns it into committed business data in one database transaction.
- **Reaper**: a scheduled job that deletes or archives drafts that have expired.

## Structure

```mermaid
flowchart LR
    B[Browser] -- "draftId" --> W1[Web server A]
    B -- "draftId" --> W2[Web server B]
    W1 -- "load / save draft rows" --> DB[(Database)]
    W2 -- "load / save draft rows" --> DB
    DB --- D["purchase_orders (status = draft)"]
    DB --- C["purchase_orders (status = submitted)"]
    R[Reaper job] -- "delete expired drafts" --> DB
    Rep[Reports and fulfillment] -- "status = submitted only" --> DB
```

Every request goes through the database, so any web server can serve it. Draft and submitted orders share tables but are separated by status, and every consumer of committed data filters on it. The reaper removes drafts nobody has touched for a set period.

## Example

This example uses the pending-marker approach: drafts live in `purchase_orders` with `status = 'draft'`. A small `Db` interface stands in for a PostgreSQL client.

```typescript
export interface Db {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface DraftLine { sku: string; quantity: number; unitPriceCents: number }
export interface DraftOrder {
  id: string;
  customerId: string;
  version: number;
  lines: DraftLine[];
  updatedAt: Date;
}

export class ConcurrentEditError extends Error {}

export class DraftOrderStore {
  constructor(private readonly db: Db, private readonly draftLifetimeDays = 14) {}

  async start(customerId: string, createdBy: string): Promise<string> {
    const [row] = await this.db.query<{ id: string }>(
      `INSERT INTO purchase_orders (customer_id, created_by, status, version, updated_at)
       VALUES ($1, $2, 'draft', 1, now()) RETURNING id`,
      [customerId, createdBy],
    );
    return row.id;
  }

  async load(draftId: string, customerId: string): Promise<DraftOrder | undefined> {
    const [order] = await this.db.query<{ id: string; customer_id: string; version: number; updated_at: Date }>(
      `SELECT id, customer_id, version, updated_at FROM purchase_orders
       WHERE id = $1 AND customer_id = $2 AND status = 'draft'`,
      [draftId, customerId],
    );
    if (!order) return undefined;
    const lines = await this.db.query<{ sku: string; quantity: number; unit_price_cents: number }>(
      `SELECT sku, quantity, unit_price_cents FROM purchase_order_lines WHERE order_id = $1 ORDER BY sku`,
      [draftId],
    );
    return {
      id: order.id,
      customerId: order.customer_id,
      version: order.version,
      updatedAt: order.updated_at,
      lines: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unitPriceCents: l.unit_price_cents })),
    };
  }

  async setLine(draft: DraftOrder, line: DraftLine): Promise<number> {
    return this.db.transaction(async (tx) => {
      const bumped = await tx.query<{ version: number }>(
        `UPDATE purchase_orders SET version = version + 1, updated_at = now()
         WHERE id = $1 AND status = 'draft' AND version = $2 RETURNING version`,
        [draft.id, draft.version],
      );
      if (bumped.length === 0) throw new ConcurrentEditError(`Draft ${draft.id} changed or was submitted`);
      if (line.quantity === 0) {
        await tx.query(`DELETE FROM purchase_order_lines WHERE order_id = $1 AND sku = $2`, [draft.id, line.sku]);
      } else {
        await tx.query(
          `INSERT INTO purchase_order_lines (order_id, sku, quantity, unit_price_cents)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (order_id, sku) DO UPDATE SET quantity = EXCLUDED.quantity,
             unit_price_cents = EXCLUDED.unit_price_cents`,
          [draft.id, line.sku, line.quantity, line.unitPriceCents],
        );
      }
      return bumped[0].version;
    });
  }

  async submit(draft: DraftOrder): Promise<void> {
    if (draft.lines.length === 0) throw new Error("Cannot submit an empty order");
    await this.db.transaction(async (tx) => {
      const updated = await tx.query<{ id: string }>(
        `UPDATE purchase_orders SET status = 'submitted', submitted_at = now(), version = version + 1
         WHERE id = $1 AND status = 'draft' AND version = $2 RETURNING id`,
        [draft.id, draft.version],
      );
      if (updated.length === 0) throw new ConcurrentEditError(`Draft ${draft.id} changed or was submitted`);
      await tx.query(`INSERT INTO outbox (topic, payload) VALUES ('order-submitted', $1)`, [
        JSON.stringify({ orderId: draft.id }),
      ]);
    });
  }

  async reapExpired(): Promise<number> {
    const removed = await this.db.query<{ id: string }>(
      `DELETE FROM purchase_orders
       WHERE status = 'draft' AND updated_at < now() - make_interval(days => $1)
       RETURNING id`,
      [this.draftLifetimeDays],
    );
    return removed.length; // lines go too, via ON DELETE CASCADE
  }
}
```

A request handler loads the draft, applies one change, and returns. Nothing is kept in memory, so the next request can go anywhere, and the colleague reviewing the order sees exactly what the buyer saved.

```typescript
declare const drafts: DraftOrderStore;
declare function currentCustomerId(request: Request): Promise<string>;
declare function priceFor(customerId: string, sku: string): Promise<number>;

export async function handleSetLine(request: Request, draftId: string): Promise<Response> {
  const customerId = await currentCustomerId(request);
  const draft = await drafts.load(draftId, customerId);
  if (!draft) return new Response("Draft not found", { status: 404 });

  const { sku, quantity, expectedVersion } = (await request.json()) as {
    sku: string; quantity: number; expectedVersion: number;
  };
  if (expectedVersion !== draft.version) return new Response("Draft changed; reload", { status: 409 });

  try {
    const version = await drafts.setLine(draft, { sku, quantity, unitPriceCents: await priceFor(customerId, sku) });
    return Response.json({ draftId, version });
  } catch (error) {
    if (error instanceof ConcurrentEditError) return new Response(error.message, { status: 409 });
    throw error;
  }
}

// Run hourly from a scheduler
export async function reapDrafts(): Promise<void> {
  const count = await drafts.reapExpired();
  console.info(`Removed ${count} expired draft orders`);
}
```

Three details carry the design. The `version` column is an [Optimistic Offline Lock](../optimistic-offline-lock/), so the buyer and the reviewer cannot silently overwrite each other. Submission is a single database transaction that flips the status and writes an outbox message, so downstream systems hear only about committed orders. And the reaper keeps abandoned drafts from piling up in the real tables.

## When to use

- In-progress work is long-lived and valuable enough that losing it would anger users.
- Several people, devices, or back-office processes need to see or continue the same in-progress work.
- You want stateless application servers and have no shared cache, or do not want to depend on one.
- The session data closely resembles the committed business data it will become.
- You need to report on in-progress activity, such as abandoned carts or orders being built.

## When to not use

- The session is short, small, and private; [Client Session State](../client-session-state/) or [Server Session State](../server-session-state/) costs far less.
- Every request would hit the database heavily just to rebuild session context, and the database is already your bottleneck.
- Most sessions are anonymous and abandoned within minutes, so the database fills with junk faster than a reaper can clear it.
- Your committed-data queries are numerous and spread across teams, and you cannot reliably make all of them filter out pending rows. Use separate pending tables instead, or another pattern.
- The session state is purely presentational, such as the selected tab or sort order.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Application servers hold no state and scale freely | Every request pays database reads and writes |
| Drafts survive restarts, deployments, and long absences | Pending data must be isolated from committed data everywhere |
| In-progress work is visible to colleagues, support, and reports | Abandoned sessions need a reaper and add table bloat |
| Reuses existing schema, mappers, and backups | Concurrency between editors needs explicit locking |
| Durable and transactional, like any other business data | Schema changes must account for drafts in older shapes |

The central tension is between durability and cost. Putting session state in the database makes it as safe and visible as your business data, which is exactly what long, shared, valuable work needs. It also makes the database pay for every keystroke of every visitor, and it blurs the line between "someone is thinking about this" and "this happened". The pattern pays off when sessions are few, long, and valuable; it becomes a burden when they are many, short, and disposable.

## Implementation notes

- **Make pending isolation hard to forget.** Put committed-only queries behind views or row-level security policies, or use separate pending tables. A forgotten `WHERE status = 'submitted'` will eventually invoice a draft.
- **Relax constraints for drafts carefully.** Drafts are often incomplete. Allow nulls where a draft needs them and enforce completeness in the commit step and with check constraints keyed on status.
- **Scope access.** Load drafts by both identifier and owner, as `load` does with `customerId`, so a guessed ID cannot open someone else's draft.
- **Use optimistic locking.** A version column catches concurrent edits from two tabs or two people. Use a [Pessimistic Offline Lock](../pessimistic-offline-lock/) only when conflicts are frequent and expensive.
- **Index for the reaper.** An index on `(status, updated_at)` keeps cleanup cheap.
- **Do not reserve scarce resources indefinitely.** If a draft holds stock or a time slot, give that hold its own short expiry.
- **Mix patterns where it helps.** It is common to keep tiny presentation state on the client or in server memory, and only the valuable draft in the database.

## Known uses

- Email clients and web mail services that store message drafts server-side so they appear on every device.
- Content management systems such as WordPress, which store unpublished posts and revisions as rows in the same table as published posts, distinguished by a status column.
- Business-to-business ordering and procurement portals with saved carts and requisitions awaiting approval.
- Django's database session back end stores session data in a table, although as a serialized blob; it sits between this pattern and [Server Session State](../server-session-state/).

## Related patterns

- [Server Session State](../server-session-state/): keeps the session as an opaque object on the server; choose it when nobody else needs to query the data.
- [Client Session State](../client-session-state/): keeps the session on the client; the cheapest option for small, private state.
- [Optimistic Offline Lock](../optimistic-offline-lock/): detects conflicting edits to the same draft across requests.
- [Pessimistic Offline Lock](../pessimistic-offline-lock/): prevents conflicts by letting one editor claim the draft.
- [Unit of Work](../unit-of-work/): the commit step often runs inside one, turning a draft into committed records atomically.
- [Data Mapper](../data-mapper/): loads and saves session records like any other domain object.
- [Repository](../repository/): a natural home for queries that must distinguish pending from committed data.
- [Shared-Nothing Architecture](../shared-nothing-architecture/): the stateless application tier this pattern enables, with the database as the shared component.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 6, "Session State", and chapter 17, "Session State Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Database Session State", catalog of *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/databaseSessionState.html>
- Martin Fowler, "Server Session State", catalog of *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/serverSessionState.html>
- Martin Fowler, "Client Session State", catalog of *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/clientSessionState.html>
- OWASP, "Session Management Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Django documentation, "How to use sessions". <https://docs.djangoproject.com/en/stable/topics/http/sessions/>
- Wikipedia, "Session (computer science)". <https://en.wikipedia.org/wiki/Session_(computer_science)>
