---
title: Expand and Contract
slug: expand-and-contract
category: data
kind: pattern
summary: Make a breaking schema or interface change in three backward-compatible steps (add the new shape, migrate everything to it, then remove the old shape) so no deploy ever breaks a running version.
aliases:
  - Parallel Change
  - Expand/Migrate/Contract
tags:
  - schema-evolution
  - zero-downtime
  - continuous-delivery
  - refactoring
related:
  - versioned-database-migrations
  - branch-by-abstraction
  - feature-toggle
  - blue-green-deployment
  - rolling-deployment
  - tolerant-reader
  - parallel-run
  - strangler-fig-application
---

# Expand and Contract

## Summary

Expand and Contract splits a breaking change into a sequence of [backward-compatible](https://en.wikipedia.org/wiki/Backward_compatibility) ones. First you expand: add the new column, field, or method next to the old one. Then you migrate: move writers, data, and readers over, one at a time. Finally you contract: delete the old shape once nothing uses it. At every point in between, both the old and the new version of the application can run against the same database, which is what makes zero-downtime deploys possible.

## Also known as

Parallel Change, the name Danilo Sato used for it on martinfowler.com. Expand/Migrate/Contract spells out the middle phase. In *Refactoring Databases*, Scott Ambler and Pramod Sadalage describe the same idea as a "transition period" during which the old and new schema coexist.

## Intent

Change a shared interface (a database schema, an API, a message format, a function signature) without coordinating a simultaneous upgrade of every consumer, by keeping the old and new forms available side by side until the last consumer has moved.

## Problem

Your payments service stores amounts in a `payments.amount` column of type `numeric(10,2)`, in dollars. Rounding bugs keep appearing in reports, and the team decides to store integer cents in a new column, `amount_cents bigint`, and drop the old one.

The naive change is one migration: add `amount_cents`, copy the data, drop `amount`, and deploy the code that uses `amount_cents`. In a world with one server and a maintenance window, that works. In your world it does not:

- You run twelve instances behind a load balancer and deploy with a [Rolling Deployment](../rolling-deployment/). For several minutes, old instances and new instances serve traffic together. If the migration runs first, the old instances crash on the missing `amount` column. If the code ships first, the new instances crash on the missing `amount_cents`.
- The reconciliation job owned by the finance team reads `amount` directly. It deploys on its own schedule.
- If the new code has a bug, you want to roll back. After `DROP COLUMN`, rollback means restoring a backup.
- The table has 80 million rows. Copying them in one statement locks it long enough to cause an outage.

The change is small. The problem is that schema and code cannot be deployed at the same instant, and every consumer of the schema is a separate deploy.

## Context and forces

- **Deploys are not atomic.** Rolling, canary, and blue-green deploys all have a window where two versions run at once.
- **Shared data outlives code.** Any version of the code may meet any version of the schema that is one step away.
- **Rollback must stay cheap.** A destructive step removes your escape hatch.
- **Consumers are independent.** Other services, reports, and batch jobs read the same table and move at their own pace.
- **Large data cannot move at once.** Backfills must be batched to avoid long locks and replication lag.
- **Temporary complexity has a cost.** Dual writes and compatibility code are debt that must be paid off, or the "transition" becomes permanent.

## Solution

Break the change into phases. Each phase is a separate deploy, and each is compatible with the phase before and after it.

1. **Expand.** Add the new shape without removing anything. Add `amount_cents` as a nullable column. Old code ignores it.
2. **Dual write.** Deploy code that writes both `amount` and `amount_cents` on every insert and update, and still reads `amount`.
3. **Backfill.** Copy historical data into the new shape in small batches until every row has `amount_cents`. Then, if appropriate, add the `NOT NULL` constraint.
4. **Switch reads.** Deploy code that reads `amount_cents`. Keep writing both, so that rolling back to step 2 is safe. Move other consumers, such as the reconciliation job, in this phase too.
5. **Stop writing the old shape.** Deploy code that writes only `amount_cents`. Make `amount` nullable first if it was not.
6. **Contract.** Once no deployed code and no external consumer touches `amount`, drop it.

The participants are:

- **Old shape and new shape**: the two coexisting forms of the interface.
- **Migration scripts**: usually applied by [Versioned Database Migrations](../versioned-database-migrations/), one per schema phase.
- **Compatibility layer**: the application code that writes both and reads one, often switched by a [Feature Toggle](../feature-toggle/).
- **Backfill job**: moves historical data in batches.
- **Consumers**: everything else that reads or writes the interface and must be moved before the contract phase.

Versioned migrations are the mechanism that applies each schema step in order; Expand and Contract is the plan that decides which steps to apply and when. You will almost always use both.

## Structure

```mermaid
sequenceDiagram
    participant DB as Database
    participant App as Application
    participant Job as Backfill job
    Note over DB: Expand
    DB->>DB: ADD COLUMN amount_cents (nullable)
    Note over App: Dual write, read old
    App->>DB: write amount and amount_cents
    Job->>DB: fill amount_cents in batches
    Note over App: Read new, still dual write
    App->>DB: read amount_cents
    Note over App: Write new only
    App->>DB: write amount_cents
    Note over DB: Contract
    DB->>DB: DROP COLUMN amount
```

Every arrow on this diagram is a separate deploy or job run. Between any two of them, the version that came before and the version that comes after both work against the current schema, so a rolling deploy or a rollback never meets a column it does not expect.

## Example

The repository below is controlled by a phase setting that the team advances one deploy at a time. In a real system the phase lives in configuration or a feature flag service so it can be changed, and reverted, without a code change.

```typescript
import pg from "pg";

export type AmountMigrationPhase =
  | "dual-write-read-old"
  | "dual-write-read-new"
  | "write-new-read-new";

export interface Payment {
  id: string;
  orderId: string;
  amountCents: number;
  currency: string;
}

type PaymentRow = {
  id: string;
  order_id: string;
  amount: string | null;        // numeric arrives as a string from pg
  amount_cents: string | null;  // bigint arrives as a string from pg
  currency: string;
};

const dollarsToCents = (dollars: string): number => {
  const [whole, fraction = ""] = dollars.split(".");
  const sign = whole.startsWith("-") ? -1 : 1;
  return sign * (Math.abs(Number(whole)) * 100 + Number(fraction.padEnd(2, "0").slice(0, 2)));
};
const centsToDollars = (cents: number): string => (cents / 100).toFixed(2);

export class PaymentRepository {
  constructor(private readonly pool: pg.Pool, private readonly phase: () => AmountMigrationPhase) {}

  async insert(p: Payment): Promise<void> {
    if (this.phase() === "write-new-read-new") {
      await this.pool.query(
        "INSERT INTO payments (id, order_id, amount_cents, currency) VALUES ($1, $2, $3, $4)",
        [p.id, p.orderId, p.amountCents, p.currency],
      );
      return;
    }
    await this.pool.query(
      "INSERT INTO payments (id, order_id, amount, amount_cents, currency) VALUES ($1, $2, $3, $4, $5)",
      [p.id, p.orderId, centsToDollars(p.amountCents), p.amountCents, p.currency],
    );
  }

  async findById(id: string): Promise<Payment | undefined> {
    const { rows } = await this.pool.query<PaymentRow>("SELECT * FROM payments WHERE id = $1", [id]);
    const row = rows[0];
    if (!row) return undefined;
    return { id: row.id, orderId: row.order_id, amountCents: this.readAmount(row), currency: row.currency };
  }

  private readAmount(row: PaymentRow): number {
    if (this.phase() === "dual-write-read-old") {
      if (row.amount === null) throw new Error(`Payment ${row.id} has no legacy amount`);
      return dollarsToCents(row.amount);
    }
    if (row.amount_cents === null) throw new Error(`Payment ${row.id} not backfilled`);
    return Number(row.amount_cents);
  }
}

// Backfill in small batches using keyset pagination, so no long locks.
export async function backfillAmountCents(pool: pg.Pool, batchSize = 5_000): Promise<number> {
  let lastId = "";
  let total = 0;
  for (;;) {
    const { rows, rowCount } = await pool.query<{ id: string }>(
      `UPDATE payments p
          SET amount_cents = round(p.amount * 100)::bigint
         FROM (SELECT id FROM payments
                WHERE id > $1 AND amount_cents IS NULL AND amount IS NOT NULL
                ORDER BY id LIMIT $2) batch
        WHERE p.id = batch.id
        RETURNING p.id`,
      [lastId, batchSize],
    );
    if (!rowCount) return total;
    total += rowCount;
    lastId = rows.reduce((max, r) => (r.id > max ? r.id : max), lastId);
    await new Promise((resolve) => setTimeout(resolve, 50)); // let replicas keep up
  }
}
```

The schema steps are ordinary migration files applied in order, shown here as the SQL they contain:

```typescript
export const amountCentsMigrations = [
  { version: 41, name: "expand_add_amount_cents",
    sql: "ALTER TABLE payments ADD COLUMN amount_cents bigint" },
  { version: 42, name: "enforce_amount_cents",
    sql: "ALTER TABLE payments ALTER COLUMN amount_cents SET NOT NULL" },
  { version: 43, name: "relax_legacy_amount",
    sql: "ALTER TABLE payments ALTER COLUMN amount DROP NOT NULL" },
  { version: 44, name: "contract_drop_amount",
    sql: "ALTER TABLE payments DROP COLUMN amount" },
] as const;

// Usage across deploys:
// Deploy A: migration 41, code with phase "dual-write-read-old".
// Job:      await backfillAmountCents(pool); then migration 42.
// Deploy B: phase "dual-write-read-new"; move the reconciliation job to amount_cents.
// Deploy C: migration 43, phase "write-new-read-new".
// Deploy D: after a full release cycle with no reads of amount, migration 44.
```

Notice the order of migrations 42 and 43 relative to the phases. `NOT NULL` on the new column is only safe after every writer fills it and the backfill is done. Dropping `NOT NULL` on the old column must happen before any code stops writing it. Getting those two orderings right is most of the craft. In PostgreSQL, adding `NOT NULL` to a large table scans it; adding a `CHECK (amount_cents IS NOT NULL) NOT VALID` constraint and validating it separately avoids a long exclusive lock.

## When to use

- Any breaking change to a schema that more than one running version of code can touch: renames, type changes, splitting or merging columns or tables, moving data to a new table.
- You deploy with rolling, canary, or [Blue-Green Deployment](../blue-green-deployment/) and want zero downtime.
- Other teams or services consume the same table, API, or event, and you cannot upgrade them in lockstep.
- Rollback must remain possible for at least one release after the change.
- Inside a codebase, for changing a widely used function or interface signature without one giant commit.

## When to not use

- The change is purely additive: a new nullable column or a new optional field is already backward compatible and needs no contract phase.
- You own the only consumer and can afford a short maintenance window; a single migration is simpler and finishes the same day.
- The data is disposable (a cache table, a staging schema) and can be rebuilt.
- Very early prototypes, where the schema changes daily and no production data exists yet.
- You need to replace a whole component rather than one interface; reach for [Strangler Fig Application](../strangler-fig-application/) or [Branch by Abstraction](../branch-by-abstraction/), which apply the same spirit at a larger scale.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No downtime and no lockstep deploys | One change becomes four to six deploys spread over days or weeks |
| Every step can be rolled back | Dual writes and compatibility code add temporary complexity |
| Consumers migrate at their own pace | The contract phase is easy to forget, leaving dead columns forever |
| Large backfills run in the background, in batches | Old and new data can drift if any writer skips the dual write |
| Works for schemas, APIs, events, and code signatures alike | Requires discipline and tracking across teams |

The central tension is between safety and speed. Expand and Contract converts one risky step into several safe ones, which costs calendar time and attention. The failure mode is not a broken deploy; it is the migration that stalls after the expand phase and leaves both shapes in place for years. Treat the contract step as part of the work, give it a ticket and an owner when you start, and verify with query logs or column-level auditing that nothing still reads the old shape before you drop it.

## Implementation notes

- **Database triggers can do the dual write.** A trigger that copies `amount` into `amount_cents` keeps old code paths consistent without a code change. It hides behavior in the database, so document it and remove it in the contract phase.
- **Verify before switching reads.** Run a comparison query (rows where the two columns disagree) and alert on any result. For risky transformations, read both and compare in production, in the style of [Parallel Run](../parallel-run/).
- **Renames are the classic case.** Renaming a column or table is always an expand and contract change. Some teams add a view with the old name as part of the expand phase.
- **APIs work the same way.** Add the new field, have clients move to it while servers return both, then remove the old field. A [Tolerant Reader](../tolerant-reader/) makes the expand phase invisible to clients.
- **Keep each migration small and online.** Use your database's online index creation and constraint validation options; one blocking `ALTER` undoes the benefit.
- **Track phases in one place.** A short checklist in the pull request or ticket (expand, dual write, backfill, switch reads, stop old writes, contract) keeps the sequence visible across weeks.

## Known uses

- Danilo Sato's "ParallelChange" article on martinfowler.com describes the pattern for code and interfaces.
- *Refactoring Databases* catalogs dozens of database refactorings (Rename Column, Split Table, Replace Type Code) with an explicit transition period in which the old and new schema coexist.
- Online schema migration tools such as GitHub's gh-ost and Percona's pt-online-schema-change automate a related shadow-table form of the expand, copy, and cut-over sequence for MySQL.
- PostgreSQL tools such as pgroll are built around running expand and contract migrations with old and new schema versions served side by side.

## Related patterns

- [Versioned Database Migrations](../versioned-database-migrations/): the mechanism that applies each phase's schema change in order; Expand and Contract decides the phases.
- [Branch by Abstraction](../branch-by-abstraction/): the same incremental idea applied to replacing an implementation behind an interface.
- [Feature Toggle](../feature-toggle/): switches read and write phases at run time and lets you revert without a deploy.
- [Rolling Deployment](../rolling-deployment/): the deploy style that makes mixed-version compatibility mandatory.
- [Blue-Green Deployment](../blue-green-deployment/): needs the same compatibility, because both environments share the database.
- [Tolerant Reader](../tolerant-reader/): lets API and message consumers survive the expand phase untouched.
- [Parallel Run](../parallel-run/): runs old and new paths together and compares results to build confidence before switching.
- [Strangler Fig Application](../strangler-fig-application/): incremental replacement at the scale of a whole system.

## References and further reading

- Danilo Sato, "ParallelChange", martinfowler.com, 2014. <https://martinfowler.com/bliki/ParallelChange.html>
- Scott W. Ambler and Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006.
- Pramod Sadalage and Martin Fowler, "Evolutionary Database Design", martinfowler.com. <https://martinfowler.com/articles/evodb.html>
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, chapter 12, "Managing Data".
- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Martin Fowler, "BranchByAbstraction", martinfowler.com. <https://martinfowler.com/bliki/BranchByAbstraction.html>
- PostgreSQL documentation, "ALTER TABLE". <https://www.postgresql.org/docs/current/sql-altertable.html>
- Wikipedia, "Schema migration". <https://en.wikipedia.org/wiki/Schema_migration>
