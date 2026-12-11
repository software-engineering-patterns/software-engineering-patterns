---
title: Adjacency List
slug: adjacency-list
category: data
kind: pattern
summary: Store a tree in a relational table by giving each row a foreign key to its parent, and use recursive queries to walk it.
aliases:
  - Parent reference
  - Parent-child table
  - Self-referencing table
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - closure-table
  - nested-set-model
  - materialized-path
  - composite
  - materialized-view
  - denormalization
---

# Adjacency List

## Summary

An adjacency list stores a hierarchy in one table where each row holds a reference to its parent row. It is the simplest and most normalized way to put a tree in a relational database: inserts and moves touch one row, and the database can enforce the parent link with a foreign key. Reading a whole subtree or the path to the root needs a recursive query, which every mainstream SQL database now supports.

## Also known as

Parent reference, parent-child table, self-referencing table. Bill Karwin's *SQL Antipatterns* calls the careless version "Naive Trees": an adjacency list queried with a fixed number of self-joins. The name is borrowed from graph theory, where an [adjacency list](https://en.wikipedia.org/wiki/Adjacency_list) is an in-memory structure listing each vertex's neighbors; the database pattern lists each node's single parent instead.

## Intent

Represent a [tree](https://en.wikipedia.org/wiki/Tree_(data_structure)) with one row per node and one parent reference per row, so that the structure is easy to change and impossible to corrupt with stale derived data, and rely on recursive queries to answer questions about ancestors and descendants.

## Problem

You are building an HR system. Every employee has a manager, except the chief executive. People managers want to see their whole reporting line, not only direct reports. Payroll needs the total salary cost under each vice president. The employee profile page shows a breadcrumb from the employee up to the chief executive. Reorganizations happen every quarter: whole teams move under a new director.

You could add a `manager_id` column and call it done. Then someone writes the "all reports" query as three self-joins because the org chart is three levels deep today, and it silently misses people the day a fourth level appears. Someone else reads the whole table into memory to walk it in application code, which works for 200 employees and fails at 200,000. Meanwhile a reorganization script sets a director's manager to one of her own reports, creating a cycle, and the recursive report builder loops forever.

You need a tree representation that is simple to change, and a reliable way to query arbitrary depth.

## Context and forces

- **Writes should be cheap and safe.** Reorganizations, new hires, and departures must not require rewriting large parts of the table.
- **Reads need arbitrary depth.** Subtrees and paths to the root can be any depth, and the depth changes over time.
- **Integrity matters.** Every parent should exist, there should be one root (or a known set of roots), and there must be no cycles.
- **Normalization.** Storing derived data (paths, ancestor lists, interval numbers) speeds reads but can drift out of sync.
- **Database capabilities vary.** Recursive common table expressions are standard SQL (SQL:1999) and available in PostgreSQL, SQL Server, Oracle, SQLite, and MySQL 8, but older systems and some ORMs make them awkward.
- **Tree size and shape.** A deep, large tree makes recursive queries cost more than a shallow, small one.

## Solution

Give the table a nullable self-referencing foreign key, `parent_id`, that points at the node's parent. Root nodes have a null parent. Index `parent_id` so that "children of X" is an index lookup.

Answer questions as follows:

- **Children of a node:** `WHERE parent_id = $1`.
- **Parent of a node:** read the row.
- **Whole subtree:** a [recursive common table expression](https://en.wikipedia.org/wiki/Hierarchical_and_recursive_queries_in_SQL) that starts at the node and repeatedly joins children onto the result.
- **Path to the root:** the same recursion in the other direction, following `parent_id` upward.
- **Move a subtree:** update one row's `parent_id`, after checking that the new parent is not inside the subtree being moved.
- **Delete:** decide whether children are deleted with the node (`ON DELETE CASCADE`), reattached to the grandparent, or block the delete (`ON DELETE RESTRICT`).

The participants are the **node table** with its parent reference, the **foreign key and constraints** that keep it consistent, and the **recursive queries** (or, in a few databases, proprietary syntax such as Oracle's `CONNECT BY`) that traverse it.

## Structure

```mermaid
flowchart TB
    subgraph Table["employee table"]
        direction LR
        R1["id 1, Dana (CEO), parent null"]
        R2["id 2, Lee (VP Eng), parent 1"]
        R3["id 3, Sam (VP Sales), parent 1"]
        R4["id 4, Ari (Director), parent 2"]
        R5["id 5, Kim (Engineer), parent 4"]
    end
    T1((Dana)) --> T2((Lee))
    T1 --> T3((Sam))
    T2 --> T4((Ari))
    T4 --> T5((Kim))
```

Each row stores only its parent. The tree on the right is implied by those references. To list Lee's organization, a recursive query starts at Lee (id 2), finds rows whose parent is 2 (Ari), then rows whose parent is 4 (Kim), and stops when a step finds nothing. To build Kim's breadcrumb, the query starts at Kim and follows parent references up to Dana.

## Example

The table, in PostgreSQL:

```sql
CREATE TABLE employee (
  id         bigserial PRIMARY KEY,
  name       text NOT NULL,
  title      text NOT NULL,
  salary     integer NOT NULL,
  manager_id bigint REFERENCES employee(id) ON DELETE RESTRICT,
  CHECK (manager_id IS NULL OR manager_id <> id)
);
CREATE INDEX employee_manager_idx ON employee (manager_id);
```

A small TypeScript repository wraps the recursive queries, guards moves against cycles, and assembles the flat result into a nested structure for the UI.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface EmployeeRow {
  id: number;
  name: string;
  title: string;
  salary: number;
  managerId: number | null;
  depth: number;
}

export interface OrgNode extends EmployeeRow {
  reports: OrgNode[];
}

export class CycleError extends Error {}

export class OrgChart {
  constructor(private readonly db: Db) {}

  async hire(name: string, title: string, salary: number, managerId: number | null): Promise<number> {
    const [row] = await this.db.query<{ id: number }>(
      "INSERT INTO employee (name, title, salary, manager_id) VALUES ($1, $2, $3, $4) RETURNING id",
      [name, title, salary, managerId],
    );
    return row.id;
  }

  /** The employee and everyone below them, at any depth. */
  async organization(rootId: number): Promise<EmployeeRow[]> {
    return this.db.query<EmployeeRow>(
      `WITH RECURSIVE org AS (
         SELECT id, name, title, salary, manager_id, 0 AS depth
           FROM employee WHERE id = $1
         UNION ALL
         SELECT e.id, e.name, e.title, e.salary, e.manager_id, org.depth + 1
           FROM employee e JOIN org ON e.manager_id = org.id
       )
       SELECT id, name, title, salary, manager_id AS "managerId", depth
         FROM org ORDER BY depth, name`,
      [rootId],
    );
  }

  /** Breadcrumb from the top of the company down to this employee. */
  async reportingLine(employeeId: number): Promise<EmployeeRow[]> {
    const rows = await this.db.query<EmployeeRow>(
      `WITH RECURSIVE line AS (
         SELECT id, name, title, salary, manager_id, 0 AS depth
           FROM employee WHERE id = $1
         UNION ALL
         SELECT m.id, m.name, m.title, m.salary, m.manager_id, line.depth + 1
           FROM employee m JOIN line ON m.id = line.manager_id
       )
       SELECT id, name, title, salary, manager_id AS "managerId", depth FROM line`,
      [employeeId],
    );
    return rows.reverse();
  }

  async salaryCost(rootId: number): Promise<number> {
    const org = await this.organization(rootId);
    return org.reduce((sum, e) => sum + e.salary, 0);
  }

  /** Move an employee, and implicitly their whole organization, under a new manager. */
  async reassign(employeeId: number, newManagerId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Serialize structural changes so two concurrent moves cannot create a cycle together.
      await tx.query("LOCK TABLE employee IN SHARE ROW EXCLUSIVE MODE");
      const [hit] = await tx.query<{ found: boolean }>(
        `WITH RECURSIVE up AS (
           SELECT id, manager_id FROM employee WHERE id = $1
           UNION ALL
           SELECT e.id, e.manager_id FROM employee e JOIN up ON e.id = up.manager_id
         )
         SELECT EXISTS (SELECT 1 FROM up WHERE id = $2) AS found`,
        [newManagerId, employeeId],
      );
      if (hit.found) throw new CycleError(`Employee ${newManagerId} reports to ${employeeId}`);
      await tx.query("UPDATE employee SET manager_id = $1 WHERE id = $2", [newManagerId, employeeId]);
    });
  }
}

export function toTree(rows: EmployeeRow[]): OrgNode | undefined {
  const nodes = new Map<number, OrgNode>(rows.map((r) => [r.id, { ...r, reports: [] }]));
  let root: OrgNode | undefined;
  for (const node of nodes.values()) {
    const parent = node.managerId === null ? undefined : nodes.get(node.managerId);
    if (parent && node.depth > 0) parent.reports.push(node);
    else root = node;
  }
  return root;
}
```

Using it in a reorganization:

```typescript
declare const db: Db;
const chart = new OrgChart(db);

const vpEngineering = 2;
const platformDirector = 4;
const dataDirector = 7;

const before = await chart.salaryCost(vpEngineering);
await chart.reassign(dataDirector, vpEngineering); // the data team now reports to engineering
const after = await chart.salaryCost(vpEngineering);
console.log(`Engineering cost changed by ${after - before}`);

const tree = toTree(await chart.organization(vpEngineering));
const crumbs = (await chart.reportingLine(platformDirector)).map((e) => e.name).join(" / ");
console.log(tree?.reports.length, crumbs);

await chart.reassign(vpEngineering, platformDirector).catch((e) => {
  if (e instanceof CycleError) console.warn("Rejected: would create a reporting cycle");
  else throw e;
});
```

The move of the data team rewrote one row. With a [Nested Set Model](../nested-set-model/) it would have renumbered a large part of the table; with a [Closure Table](../closure-table/) it would have deleted and inserted a row for every pair of affected ancestors and descendants. That is the strength of the adjacency list, and the recursive queries are what it costs.

## When to use

- The hierarchy changes often: org charts, folder trees, comment threads, project task breakdowns.
- You want the simplest correct representation, enforced by an ordinary foreign key, with no derived data to keep in sync.
- Your database supports recursive common table expressions, and trees are of moderate size or queries are usually scoped to a subtree.
- Most queries are about direct children or parents, such as lazily expanding a tree view one level at a time.
- You are starting out and do not yet know your read patterns. An adjacency list is easy to migrate to other models later, because they can all be derived from it.

## When to not use

- Read-heavy workloads that ask for large subtrees constantly on huge trees, where recursive queries become a bottleneck. Consider a [Closure Table](../closure-table/), [Materialized Path](../materialized-path/), or [Nested Set Model](../nested-set-model/).
- Your database or ORM cannot run recursive queries and you would end up issuing one query per level from application code.
- A node can have several parents, such as a bill of materials where one part appears in many assemblies. That is a [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph), and it needs a separate edge table (an [Association Table Mapping](../association-table-mapping/)) rather than a single parent column.
- You need to query ancestry inside a search index or a key-value store that cannot recurse. Denormalize the path into the document instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Simplest schema: one column and one foreign key | Subtree and ancestor queries need recursion |
| Moves and inserts change a single row | Deep or large subtrees make recursive queries expensive |
| Referential integrity enforced by the database | Cycles are not prevented by a foreign key; the application must check |
| No derived data that can drift out of sync | Aggregates over subtrees (counts, sums) recompute on every request |
| Every other tree model can be derived from it | Naive implementations with fixed self-joins break silently at new depths |

The central tension is between write simplicity and read cost. The adjacency list stores the minimum information, so every change is cheap and nothing can get out of sync, but every question about more than one level has to rediscover the structure at query time. With recursive queries, that cost is usually acceptable: a recursive query over a few thousand rows with an index on the parent column runs in milliseconds. When it stops being acceptable, keep the adjacency list as the source of truth and add a derived structure (a closure table maintained by triggers, a cached path, or a [Materialized View](../materialized-view/)) for the hot reads, rather than replacing it.

## Implementation notes

- **Index the parent column.** Without it, each recursion step scans the table.
- **Prevent cycles explicitly.** A `CHECK` stops a row being its own parent, but longer cycles need the ancestor check shown in the example, done in a transaction with locking (or serializable isolation) so concurrent moves cannot combine into a loop.
- **Guard recursive queries.** PostgreSQL 14 and later support a `CYCLE` clause on recursive queries; elsewhere, track the visited path in an array or add a depth limit so corrupted data cannot cause an infinite loop.
- **Order siblings deliberately.** If display order matters, add a `position` column; the parent reference alone has no order.
- **Decide on deletion semantics.** Cascading deletes can remove a whole department by accident. `RESTRICT` plus an explicit "reassign reports" step is usually safer for business data.
- **One root or many.** A unique expression index such as `CREATE UNIQUE INDEX one_root ON employee ((manager_id IS NULL)) WHERE manager_id IS NULL` enforces a single root, if that is a rule of the domain.
- **Test with deep and wide trees,** with a moved subtree, and with an attempted cycle.

## Known uses

- PostgreSQL, SQL Server, Oracle, SQLite, and MySQL 8 all support recursive common table expressions, and their documentation uses parent-reference tables as the standard example.
- Oracle Database has supported hierarchical queries over parent-reference tables with `CONNECT BY` for decades.
- django-treebeard offers an adjacency list implementation alongside materialized path and nested sets, so the trade-offs can be compared in one library.
- File systems model directories with parent references, and the Unix `..` entry is literally a pointer to the parent.

## Related patterns

- [Closure Table](../closure-table/): stores every ancestor and descendant pair, trading storage and write cost for fast reads; often maintained alongside an adjacency list.
- [Nested Set Model](../nested-set-model/): encodes the tree as nested intervals for fast subtree reads and slow writes, the opposite balance.
- [Materialized Path](../materialized-path/): stores each node's full path as a string, giving fast prefix queries with moderate write cost.
- [Composite](../composite/): the object-oriented counterpart; an adjacency list is a common way to persist a composite structure.
- [Materialized View](../materialized-view/): can cache expensive recursive aggregates such as subtree totals.
- [Denormalization](../denormalization/): the general move behind every faster-to-read alternative to the adjacency list.

## References and further reading

- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, 2nd edition, Morgan Kaufmann, 2012. <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, chapter "Naive Trees". <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- PostgreSQL documentation, "WITH Queries (Common Table Expressions)". <https://www.postgresql.org/docs/current/queries-with.html>
- Microsoft, "Hierarchical data (SQL Server)", SQL Server documentation. <https://learn.microsoft.com/en-us/sql/relational-databases/hierarchical-data-sql-server>
- Wikipedia, "Hierarchical and recursive queries in SQL". <https://en.wikipedia.org/wiki/Hierarchical_and_recursive_queries_in_SQL>
- Vadim Tropashko, *SQL Design Patterns: Expert Guide to SQL Programming*, Rampant TechPress, 2006.
- django-treebeard documentation. <https://django-treebeard.readthedocs.io/>
