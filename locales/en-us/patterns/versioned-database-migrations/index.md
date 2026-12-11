---
title: Versioned Database Migrations
slug: versioned-database-migrations
category: data
kind: pattern
summary: Evolve a database schema through an ordered, immutable series of numbered change scripts, with a table in the database recording which ones have been applied.
aliases:
  - Schema Migrations
  - Migration-Based Schema Management
  - Change Scripts
tags:
  - schema-evolution
  - continuous-delivery
  - devops
  - version-control
related:
  - expand-and-contract
  - deployment-pipeline
  - infrastructure-as-code
  - continuous-delivery
  - rolling-deployment
  - build-once-deploy-many
  - database-per-service
---

# Versioned Database Migrations

## Summary

Versioned database migrations treat every schema change as a small script with a unique, ordered version number, kept in version control next to the application code. A migration runner compares the scripts on disk with a history table inside the database and applies, in order, exactly the ones that are missing. The result is that every environment, from a laptop to production, reaches the same schema by replaying the same steps.

## Also known as

Schema migrations, migration-based (as opposed to state-based) schema management, change scripts, numbered migrations. Tool names have become generic terms: "Rails migrations", "Flyway migrations", "Liquibase changesets".

## Intent

Make the database schema as reproducible, reviewable, and deployable as the application code, by recording each change as an immutable, ordered, automatically applied step.

## Problem

Your team runs an order management service backed by PostgreSQL, in four environments: each developer's laptop, a shared test database, staging, and production. Schema changes happen by hand. A developer adds an index in staging with a SQL client, mentions it in the pull request, and someone is supposed to run the same statement in production during the release.

Within a few months:

- Production has an index that staging lacks, so a query that is fast in production times out in staging and nobody can reproduce a performance report.
- A column was renamed in staging but not production; the release fails at 6 p.m. with "column does not exist".
- A new developer's local database is built from a `schema.sql` dump that is three months old, and half the tests fail.
- Nobody can say what the schema looked like when last quarter's release went out, so a bug report against that version cannot be investigated.

The application code has history, review, and automated deployment. The schema, which the code depends on completely, has none of these. This is the problem [schema migration](https://en.wikipedia.org/wiki/Schema_migration) tools were built for.

## Context and forces

- **Schema and code must match.** Every application version expects a particular schema version.
- **Data must survive.** Unlike code, you cannot redeploy a database from scratch; changes must transform the existing data in place.
- **Environments drift.** Any manual step is eventually skipped, repeated, or done differently somewhere.
- **Changes need review.** A schema change can lock a table or lose data; it deserves the same scrutiny as code.
- **Multiple developers change the schema concurrently.** Their changes must merge and apply in a deterministic order.
- **Deploys are automated.** A [Deployment Pipeline](../deployment-pipeline/) should be able to bring any database to the required version without a human.

## Solution

Keep a directory of migration scripts in the application repository. Each script has a version (a sequence number or timestamp), a short description, and the change itself: DDL, data fixes, or both. Inside each database, keep a history table that records which versions have been applied, when, and with what checksum.

A migration runner, invoked at deploy time, does the following:

1. Acquire a lock so that only one runner works on the database at a time.
2. Create the history table if it does not exist.
3. Read the applied versions and verify that their scripts on disk are unchanged (checksums match). An edited, already-applied migration is an error.
4. Apply each pending migration in version order, ideally each in its own transaction, recording it in the history table in the same transaction.
5. Release the lock and report the new version.

Three rules make this work: migrations are **immutable** once applied anywhere shared (fix mistakes with a new migration), **ordered** (the version defines the order, not the file timestamp or the merge order), and **automatic** (no environment is changed by hand).

The participants are:

- **Migration scripts**: versioned, immutable change steps.
- **History table**: the database's own record of its version.
- **Migration runner**: applies pending scripts and validates history.
- **Deployment pipeline**: runs the runner before (or as part of) releasing the code that needs the new schema.

This pattern is about mechanism: how changes get applied consistently. It does not decide how to sequence a breaking change so that old and new code can coexist. That is [Expand and Contract](../expand-and-contract/), which uses versioned migrations for each of its steps.

## Structure

```mermaid
flowchart LR
    Repo["Repository<br/>V001__create_orders.sql<br/>V002__add_status.sql<br/>V003__index_customer.sql"] --> Runner["Migration runner"]
    Runner -->|"1. lock and read history"| History[("schema_migrations<br/>V001, V002")]
    Runner -->|"2. apply V003 in a transaction"| DB[("Application schema")]
    Runner -->|"3. record V003 and checksum"| History
    Pipeline["Deployment pipeline"] --> Runner
    Pipeline --> App["Deploy application version"]
```

The pipeline calls the runner with the scripts from the build being deployed. The runner reads the history table, finds that V003 is missing, applies it, and records it. Run against a fresh database, the same runner applies all three; run again immediately, it does nothing. That property, the same command producing the same result wherever it runs, is what makes environments converge.

## Example

Real projects usually use an established tool, but the core is small enough to show in full. This runner reads `.sql` files named like `V003__index_orders_by_customer.sql`, guards against concurrent runs with a PostgreSQL advisory lock, and refuses to proceed if an applied migration has been edited.

```typescript
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

interface Migration {
  version: number;
  description: string;
  sql: string;
  checksum: string;
}

const FILE_PATTERN = /^V(\d+)__([a-z0-9_]+)\.sql$/;
const LOCK_KEY = 72_340_001; // any constant shared by all runners of this app

export async function loadMigrations(dir: string): Promise<Migration[]> {
  const files = (await readdir(dir)).filter((f) => FILE_PATTERN.test(f));
  const migrations = await Promise.all(files.map(async (file) => {
    const [, version, description] = FILE_PATTERN.exec(file)!;
    const sql = await readFile(path.join(dir, file), "utf8");
    return {
      version: Number(version),
      description: description.replaceAll("_", " "),
      sql,
      checksum: createHash("sha256").update(sql).digest("hex"),
    };
  }));
  migrations.sort((a, b) => a.version - b.version);
  for (let i = 1; i < migrations.length; i++) {
    if (migrations[i].version === migrations[i - 1].version) {
      throw new Error(`Duplicate migration version ${migrations[i].version}`);
    }
  }
  return migrations;
}

export async function migrate(pool: pg.Pool, migrations: Migration[]): Promise<number[]> {
  const client = await pool.connect();
  const applied: number[] = [];
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version     integer PRIMARY KEY,
      description text NOT NULL,
      checksum    text NOT NULL,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )`);

    const { rows } = await client.query<{ version: number; checksum: string }>(
      "SELECT version, checksum FROM schema_migrations ORDER BY version",
    );
    const history = new Map(rows.map((r) => [r.version, r.checksum]));
    const onDisk = new Map(migrations.map((m) => [m.version, m]));

    for (const [version, checksum] of history) {
      const m = onDisk.get(version);
      if (!m) throw new Error(`Applied migration V${version} is missing from disk`);
      if (m.checksum !== checksum) throw new Error(`Migration V${version} was edited after it was applied`);
    }

    const latestApplied = Math.max(0, ...history.keys());
    for (const m of migrations) {
      if (history.has(m.version)) continue;
      if (m.version < latestApplied) {
        throw new Error(`V${m.version} is older than applied V${latestApplied}; renumber it`);
      }
      await client.query("BEGIN");
      try {
        await client.query(m.sql);
        await client.query(
          "INSERT INTO schema_migrations (version, description, checksum) VALUES ($1, $2, $3)",
          [m.version, m.description, m.checksum],
        );
        await client.query("COMMIT");
        applied.push(m.version);
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(`Migration V${m.version} (${m.description}) failed`, { cause: error });
      }
    }
    return applied;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => undefined);
    client.release();
  }
}
```

The deploy step runs it before the new application version starts taking traffic:

```typescript
// scripts/migrate.ts, run by the deployment pipeline
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const migrations = await loadMigrations(new URL("../migrations", import.meta.url).pathname);
  const applied = await migrate(pool, migrations);
  console.log(applied.length ? `Applied: ${applied.map((v) => `V${v}`).join(", ")}` : "Schema is up to date");
} finally {
  await pool.end();
}
```

A migration file itself is plain SQL that a reviewer reads in the pull request. `V003__index_orders_by_customer.sql` contains a single statement, `CREATE INDEX orders_customer_id_created_at_idx ON orders (customer_id, created_at DESC);`, and nothing else: no conditionals, no environment checks, no "if not exists" guards that would hide drift.

Three decisions in the runner matter more than the rest. The checksum check turns "someone edited history" from a silent divergence into a loud failure. The out-of-order check catches two branches that both picked V003 or a branch merged after a later version shipped (some tools allow out-of-order application as an option; it is a deliberate choice, not a default). And recording the version in the same transaction as the change means a crash cannot leave a migration half-recorded on databases with transactional DDL such as PostgreSQL. On MySQL, where most DDL commits implicitly, keep each migration to a single statement so a failure is easy to diagnose.

## When to use

- Any application with a relational schema that lives longer than a prototype and runs in more than one environment.
- Teams practicing [Continuous Delivery](../continuous-delivery/), where the pipeline must deploy schema changes without human steps.
- Several developers change the schema in parallel and need their changes merged and ordered deterministically.
- You need an audit trail of when each schema change reached each environment.
- Reference data (country codes, order statuses) must be identical in every environment.

## When to not use

- Throwaway or purely derived databases (caches, search indexes, reporting replicas rebuilt from a source); rebuild them instead of migrating.
- Schemaless stores where the application already tolerates old document shapes; data migrations may still be useful, but a full schema history adds little. Consider lazy, on-read upgrades with a [Tolerant Reader](../tolerant-reader/).
- When your team strongly prefers declarative, state-based management: you describe the desired schema and a tool computes the diff. That approach suits some teams well, though data-transforming changes still need hand-written steps.
- As a way to make breaking changes safe on their own. A migration that drops a column still breaks the running version; you need [Expand and Contract](../expand-and-contract/) for that.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Every environment converges on the same schema by the same steps | The full history grows long; fresh setups replay hundreds of scripts |
| Schema changes are reviewed, versioned, and released with code | Immutability means mistakes are fixed by new migrations, not edits |
| Deploys need no manual database steps | Version collisions between branches need a convention to resolve |
| History table gives an audit trail per environment | Down migrations are often untested and unreliable |
| Data transformations live beside the DDL they need | Long-running migrations can block deploys or lock tables |

The central tension is between a faithful history and a convenient present. Migrations record how you got here, which is what makes them reliable to apply anywhere, but nobody can read a schema from 400 scripts. Pair them with a generated schema snapshot for reading and reviewing, and periodically "squash" or "baseline" old history (most tools support this) once every environment is past a given version.

## Implementation notes

- **Prefer roll-forward to down migrations.** Many tools let you write a "down" script per migration. They are rarely run and often wrong, and they cannot restore dropped data. A new corrective migration, plus backups, is usually the safer path.
- **Use timestamps or a central counter for versions.** Timestamp versions (`20261211153000`) avoid collisions between branches; sequential numbers are more readable but need a rule for resolving conflicts at merge time.
- **Separate slow data migrations.** A backfill over millions of rows does not belong in a deploy-blocking migration. Run it as a batched job, then add a follow-up migration that adds constraints.
- **Mind locking.** Use `CREATE INDEX CONCURRENTLY` in PostgreSQL (which cannot run inside a transaction, so your runner needs a per-migration opt-out) or online DDL options on MySQL.
- **Test migrations in the pipeline.** Apply every migration to a copy of a production-sized dataset in staging, and also to an empty database, so both upgrade and fresh-install paths work.
- **Decide who runs migrations.** Running them on application startup is convenient but races across instances (the advisory lock helps) and couples boot time to schema work. A dedicated pipeline step or a one-off job before rollout is more predictable.
- **One owner per schema.** With [Database per Service](../database-per-service/), each service owns its migrations. Shared databases with migrations from several codebases are a common source of conflicts.

## Known uses

- Ruby on Rails Active Record Migrations, with timestamped files and a `schema_migrations` table, popularized the approach in web development.
- Flyway applies versioned SQL migrations named like `V1__description.sql` and validates checksums of applied migrations.
- Liquibase tracks applied changesets in a `DATABASECHANGELOG` table.
- Django and Entity Framework Core generate migrations from model changes and apply them in order.
- Node.js tools such as Knex, node-pg-migrate, and Prisma Migrate follow the same model.

## Related patterns

- [Expand and Contract](../expand-and-contract/): sequences breaking changes so old and new code can coexist; each phase is a versioned migration.
- [Deployment Pipeline](../deployment-pipeline/): the place where migrations run automatically, before or alongside the code that needs them.
- [Infrastructure as Code](../infrastructure-as-code/): the same idea, versioned and reviewed changes, applied to servers and networks.
- [Continuous Delivery](../continuous-delivery/): the practice that makes manual database changes untenable.
- [Rolling Deployment](../rolling-deployment/): forces every migration to be compatible with the previous code version.
- [Build Once, Deploy Many](../build-once-deploy-many/): migrations ship inside the same artifact that moves through every environment.
- [Database per Service](../database-per-service/): gives each service sole ownership of its migration history.

## References and further reading

- Scott W. Ambler and Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006.
- Pramod Sadalage and Martin Fowler, "Evolutionary Database Design", martinfowler.com. <https://martinfowler.com/articles/evodb.html>
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, chapter 12, "Managing Data".
- Ruby on Rails Guides, "Active Record Migrations". <https://guides.rubyonrails.org/active_record_migrations.html>
- Django documentation, "Migrations". <https://docs.djangoproject.com/en/stable/topics/migrations/>
- Microsoft, "Migrations Overview", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/>
- Redgate, Flyway documentation, "Versioned migrations".
- PostgreSQL documentation, "Advisory Locks". <https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS>
- Wikipedia, "Schema migration". <https://en.wikipedia.org/wiki/Schema_migration>
