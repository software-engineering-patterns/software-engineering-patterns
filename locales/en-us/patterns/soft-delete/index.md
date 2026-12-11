---
title: Soft Delete
slug: soft-delete
category: data
kind: pattern
summary: Mark a record as deleted with a flag or timestamp instead of removing it, so it disappears from normal use but can still be restored, audited, or purged later.
aliases:
  - Logical Delete
  - Logical Deletion
  - Tombstoning
tags:
  - persistence
  - databases
  - data-retention
  - auditing
related:
  - temporal-table
  - audit-trail
  - repository
  - event-sourcing
  - change-data-capture
  - bitemporal-data
  - materialized-view
---

# Soft Delete

## Summary

Soft delete replaces `DELETE` with an update that marks the row as deleted, usually by setting a `deleted_at` timestamp. Every normal query then filters out marked rows, so to users the record is gone, while the data stays available for undo, support investigations, and referential consistency. A separate, deliberate process removes the data for real when retention rules say it must go.

## Also known as

Logical Delete, Logical Deletion, Tombstoning. "Tombstone" is also the name for the related marker that distributed stores such as Cassandra write so that deletes propagate between replicas; see [tombstones](https://en.wikipedia.org/wiki/Tombstone_(data_store)). That marker exists for replication, not for undo.

## Intent

Let users and systems "delete" records without immediately and irreversibly destroying data, while keeping deleted records out of everyday reads.

## Problem

A project management tool lets customers delete projects. A project has tasks, comments, attachments, and time entries, and invoices reference those time entries. One Monday a customer's administrator deletes the wrong project, the one holding six months of work, and files an urgent ticket. With a hard `DELETE ... CASCADE`, the rows are gone. The only path back is restoring last night's database backup into a scratch environment, extracting one tenant's rows, and replaying them into production, while hoping nothing references identifiers that have since been reused. It takes an engineer most of a day, and the comments posted between the backup and the deletion are lost anyway.

Other pressures pile on. Finance needs invoices to keep pointing at the time entries they billed, even after a project is closed. Support wants to answer "who deleted this, and when?" Analytics wants to count projects that were created and then abandoned. A hard delete answers none of these questions, because the evidence is the thing that was deleted.

## Context and forces

- **Mistakes happen.** Users delete the wrong thing, and an "undo" or a trash bin is a feature people expect.
- **Other records refer to this one.** [Referential integrity](https://en.wikipedia.org/wiki/Referential_integrity) and business history (invoices, audit logs, shipped orders) depend on the referenced row continuing to exist.
- **Deleted must look deleted.** Every list, search, count, uniqueness rule, and API response has to agree that the record is gone, or users see ghosts.
- **Privacy law sometimes requires real erasure.** Regulations such as the EU General Data Protection Regulation (GDPR) give people a [right to erasure](https://en.wikipedia.org/wiki/Right_to_be_forgotten). Keeping "deleted" personal data forever can be a compliance failure.
- **Tables and indexes grow.** Rows that are never removed slow down queries and cost storage.
- **Developers forget filters.** Every hand-written query is a chance to leak deleted rows.

## Solution

Add a nullable `deleted_at` timestamp (and often `deleted_by`) to the table. Deleting a record sets those columns; restoring clears them. All application reads go through a layer that adds `deleted_at IS NULL` automatically, so forgetting the filter is hard. Uniqueness constraints are rewritten as partial indexes that only cover live rows. A scheduled purge job hard-deletes, or anonymizes, rows that have been soft-deleted for longer than the retention period.

The participants are:

- **Soft-deletable entity**: a table with the deletion marker columns.
- **Data access layer**: a [Repository](../repository/), ORM scope, global query filter, or database view that hides deleted rows by default and offers explicit methods to include them.
- **Delete and restore operations**: updates that set or clear the marker, cascading to children where the domain requires it.
- **Purge process**: removes or anonymizes expired rows, so that "deleted" eventually means deleted.

A timestamp is better than a Boolean flag. It records when the deletion happened, which the purge job needs, and it costs nothing extra.

Soft delete answers one narrow question: "is this record currently deleted?" It does not record what the record looked like before its last edit. If you need full history of every change, use a [Temporal Table](../temporal-table/) or an [Audit Trail](../audit-trail/); if you need to know what was true at a past date as well as what you knew then, see [Bitemporal Data](../bitemporal-data/). Soft delete is often combined with those, but it is not a substitute for them.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Active: create
    Active --> Active: update
    Active --> SoftDeleted: delete (set deleted_at)
    SoftDeleted --> Active: restore (clear deleted_at)
    SoftDeleted --> Purged: retention period elapsed
    Purged --> [*]
```

A record starts Active. A user delete moves it to SoftDeleted, where it is invisible to normal reads but still present. Within the retention window it can be restored. Once the window passes, the purge process removes it (or strips its personal data), and only then is it gone for good.

## Example

The schema uses a partial unique index so that a deleted project does not block a new project with the same name. This is PostgreSQL syntax; most databases offer an equivalent filtered index.

```sql
ALTER TABLE projects
  ADD COLUMN deleted_at timestamptz,
  ADD COLUMN deleted_by uuid;

CREATE UNIQUE INDEX projects_tenant_name_live
  ON projects (tenant_id, lower(name))
  WHERE deleted_at IS NULL;
```

The repository makes the filter the default and the unfiltered read an explicit, separately named method.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface Project {
  id: string;
  tenantId: string;
  name: string;
  deletedAt: Date | null;
  deletedBy: string | null;
}

const COLUMNS = `id, tenant_id AS "tenantId", name, deleted_at AS "deletedAt", deleted_by AS "deletedBy"`;

export class ProjectRepository {
  constructor(private readonly db: Db) {}

  async findById(tenantId: string, id: string): Promise<Project | undefined> {
    const rows = await this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NULL`,
      [tenantId, id],
    );
    return rows[0];
  }

  async list(tenantId: string): Promise<Project[]> {
    return this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND deleted_at IS NULL ORDER BY name`,
      [tenantId],
    );
  }

  /** For the trash view and support tools only. */
  async listDeleted(tenantId: string): Promise<Project[]> {
    return this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND deleted_at IS NOT NULL ORDER BY deleted_at DESC`,
      [tenantId],
    );
  }

  async softDelete(tenantId: string, id: string, actorId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const now = new Date();
      const updated = await tx.query<{ id: string }>(
        `UPDATE projects SET deleted_at = $3, deleted_by = $4
         WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NULL RETURNING id`,
        [tenantId, id, now, actorId],
      );
      if (updated.length === 0) throw new Error(`Project ${id} not found`);
      // Children share the parent's timestamp so a restore brings back exactly this cascade.
      await tx.query(
        `UPDATE tasks SET deleted_at = $2, deleted_by = $3 WHERE project_id = $1 AND deleted_at IS NULL`,
        [id, now, actorId],
      );
    });
  }

  async restore(tenantId: string, id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const rows = await tx.query<{ deletedAt: Date }>(
        `UPDATE projects p SET deleted_at = NULL, deleted_by = NULL
         FROM (SELECT deleted_at FROM projects WHERE tenant_id = $1 AND id = $2) old
         WHERE p.tenant_id = $1 AND p.id = $2 AND p.deleted_at IS NOT NULL
         RETURNING old.deleted_at AS "deletedAt"`,
        [tenantId, id],
      );
      const deletedAt = rows[0]?.deletedAt;
      if (!deletedAt) throw new Error(`Project ${id} is not in the trash`);
      await tx.query(
        `UPDATE tasks SET deleted_at = NULL, deleted_by = NULL WHERE project_id = $1 AND deleted_at = $2`,
        [id, deletedAt],
      );
    });
  }
}
```

The restore only revives tasks that were deleted by the same cascade, identified by the shared timestamp. A task the user had deleted on its own a week earlier stays in the trash.

The purge job makes the retention policy real. Here it runs nightly, in batches, so that it never holds long locks.

```typescript
const RETENTION_DAYS = 30;

export async function purgeExpiredProjects(db: Db, batchSize = 500): Promise<number> {
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  let total = 0;
  for (;;) {
    const purged = await db.query<{ id: string }>(
      `DELETE FROM projects WHERE id IN (
         SELECT id FROM projects WHERE deleted_at < $1 ORDER BY deleted_at LIMIT $2
       ) RETURNING id`,
      [cutoff, batchSize],
    );
    total += purged.length;
    if (purged.length < batchSize) return total;
  }
}
```

The hard `DELETE` here relies on `ON DELETE CASCADE` for tasks and comments. Invoices should not cascade: if a time entry is still billed, the foreign key from `invoice_lines` should block the purge, or the purge should anonymize the project instead of deleting it.

## When to use

- Users need an undo, a trash bin, or a grace period before data disappears.
- Other records, especially financial or legal ones, must keep pointing at the deleted record.
- Support and operations staff regularly need to answer "what happened to this record?"
- Deletion is relatively rare compared with reads, so the extra filter costs little.
- You can enforce the filter centrally through an ORM global filter, a repository, or a view.

## When to not use

- The data is personal and must be erased on request. Soft delete alone keeps it; you need a purge or anonymization step with a defined deadline.
- You need a full history of changes, not just deletion. A [Temporal Table](../temporal-table/) or [Event Sourcing](../event-sourcing/) captures every version; soft delete captures one bit.
- High-churn tables, such as sessions, queue items, or carts, where deleted rows would vastly outnumber live ones.
- Many hand-written queries and reporting tools read the table directly and cannot be made to filter consistently.
- Downstream consumers of [Change Data Capture](../change-data-capture/) would treat the deletion as an ordinary update and keep showing the record. Fix them first, or emit an explicit deletion event.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Accidental deletes are cheap to reverse | Every query must filter, and one forgotten filter leaks deleted data |
| Foreign keys and historical documents stay valid | Unique constraints need partial indexes or composite keys |
| Who and when of a deletion is recorded | Tables and indexes keep growing until a purge runs |
| Simple to add to an existing schema | "Deleted" data can still violate privacy obligations |
| Supports trash bins and grace periods as product features | Cascading delete and restore become application logic |

The central tension is between recoverability and the meaning of "deleted". The more you keep, the safer mistakes are, and the more every query, constraint, and regulation has to understand a third state between present and gone. Keep the pattern honest with three habits: hide deleted rows by default in one central place, give soft-deleted rows a finite lifetime enforced by a purge job, and do not use soft delete as a poor man's history table when what you actually need is versioning.

## Implementation notes

- **Centralize the filter.** Entity Framework Core global query filters, Laravel's `SoftDeletes` trait, Hibernate's `@SoftDelete`, and database views over the base table all keep the filter in one place. Prefer them to hand-written `WHERE` clauses.
- **Use row-level security for defense in depth.** In PostgreSQL, a policy that hides deleted rows from the application role catches queries that bypass the ORM.
- **Index for the live set.** Partial indexes with `WHERE deleted_at IS NULL` stay small and fast as deleted rows accumulate.
- **Decide cascade rules explicitly.** Write down which children are deleted with the parent, which are restored with it, and which block deletion.
- **Consider an archive table instead.** Moving deleted rows into a separate `projects_deleted` table keeps the live table clean and makes accidental reads impossible, at the cost of a more complex restore.
- **Tell downstream systems.** Search indexes, caches, and analytics pipelines need an explicit "deleted" signal, or they will keep serving the record.
- **Test the leak.** An integration test that soft-deletes a record and then exercises every list and search endpoint is cheap insurance.

## Known uses

- Laravel's Eloquent ORM provides a `SoftDeletes` trait that sets `deleted_at` and filters queries automatically.
- Entity Framework Core documents soft delete as a primary use of global query filters.
- Hibernate ORM 6.4 added a `@SoftDelete` annotation.
- Ruby on Rails applications commonly use the `discard` or `paranoia` gems.
- Many software-as-a-service products, including email clients and file storage services, expose soft delete to users as a trash folder that empties after a fixed number of days.

## Related patterns

- [Temporal Table](../temporal-table/): keeps every past version of every row, which covers deletion as one case of change.
- [Audit Trail](../audit-trail/): records who did what and when, including deletions, without keeping deleted rows queryable.
- [Bitemporal Data](../bitemporal-data/): distinguishes when a fact was true from when it was recorded, a much richer model than a deletion marker.
- [Repository](../repository/): the natural place to apply the default filter.
- [Event Sourcing](../event-sourcing/): models deletion as just another event, so nothing is ever removed from the log.
- [Change Data Capture](../change-data-capture/): must be taught that an update of `deleted_at` is a logical delete.
- [Materialized View](../materialized-view/): a view over live rows only is one way to enforce the filter for readers.

## References and further reading

- Brandur Leach, "Soft Deletion Probably Isn't Worth It", brandur.org, 2022. A critical take with concrete alternatives. <https://brandur.org/soft-deletion>
- Microsoft, "Global Query Filters", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/querying/filters>
- Laravel documentation, "Eloquent: Getting Started", section "Soft Deleting". <https://laravel.com/docs/eloquent#soft-deleting>
- Hibernate ORM 6.4 User Guide, "Soft Delete". <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- discard gem for Ruby on Rails, README. <https://github.com/jhawthorn/discard>
- Wikipedia, "Tombstone (data store)". <https://en.wikipedia.org/wiki/Tombstone_(data_store)>
- Wikipedia, "Right to be forgotten". <https://en.wikipedia.org/wiki/Right_to_be_forgotten>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Background on Repository and data mapping layers where the filter usually lives.
