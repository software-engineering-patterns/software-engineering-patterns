---
title: Materialized Path
slug: materialized-path
category: data
kind: pattern
summary: Store each tree node's full chain of ancestors as a string column, so subtree and ancestor queries become simple prefix matches.
aliases:
  - Path Enumeration
  - Lineage Column
tags:
  - hierarchical-data
  - sql
  - trees
  - schema-design
related:
  - adjacency-list
  - closure-table
  - nested-set-model
  - denormalization
  - index-table
  - materialized-view
---

# Materialized Path

## Summary

A materialized path stores, on every row of a tree, the sequence of keys from the root down to that row, for example `/1/4/9/`. Finding every descendant of a node becomes a prefix match on that column, and finding every ancestor is a matter of splitting the string. It is one of the four classic ways to put a tree in a relational table, and the one that most often hits the sweet spot between simplicity and query power.

## Also known as

Path Enumeration (the name Bill Karwin uses in *SQL Antipatterns*), lineage column, path column. PostgreSQL's `ltree` extension is a built-in implementation of the same idea.

## Intent

Make the common hierarchical queries (whole subtree, all ancestors, depth, breadcrumb) answerable with one indexed query, without recursion, by recording each node's position in the tree directly on the node.

## Problem

You run the product catalog for an online store. Categories nest: Electronics contains Audio, which contains Headphones, which contains Wireless and Wired. Marketing adds new levels whenever they like, so the depth is not fixed.

The first schema is the obvious one: a `categories` table with a `parent_id` column, the [Adjacency List](../adjacency-list/). It is easy to insert into and easy to understand. Then the product listing page needs "all products in Audio, including every subcategory at any depth". The breadcrumb at the top of each product page needs "Electronics > Audio > Headphones > Wireless". The search facets need "how many products under each top-level category".

With only `parent_id`, each of these needs either a loop in application code (one query per level, the classic "N+1 queries" shape) or a recursive common table expression. Recursive CTEs work, but they are hard to index well, hard to read, behave differently across databases, and run on every page view for data that changes perhaps twice a week. The page that lists Audio products now costs ten times what a flat listing costs, and the cost grows with the depth of the tree.

What you want is a way to ask "everything under Audio" as cheaply as you ask "everything with category 4".

## Context and forces

- **Reads vastly outnumber writes.** Category trees, org charts, folder structures, and threaded comments are read on every request and restructured rarely.
- **Depth is unbounded.** You cannot add one column per level.
- **Subtree queries dominate.** "Everything under X" and "the path to X" are the two questions asked most often.
- **Referential integrity matters.** A plain `parent_id` foreign key lets the database guarantee that every parent exists. Denormalized encodings give some of that up.
- **Moves happen.** Someone will eventually move Headphones from Audio to Accessories, and the whole subtree must follow.
- **Indexes are the budget.** Whatever encoding you choose must turn the hot queries into index range scans, or it buys nothing.

## Solution

Add a `path` column to each row. Its value is the list of keys from the root to the row itself, joined with a delimiter and, by convention, wrapped in delimiters so that every path starts and ends with one: Electronics is `/1/`, Audio is `/1/4/`, Headphones is `/1/4/9/`.

The operations follow from that encoding:

- **Insert a child**: read the parent's path and append the new node's key.
- **Descendants of X**: every row whose path starts with X's path. With the trailing delimiter, `/1/4/` cannot accidentally match `/1/40/`.
- **Ancestors of X**: split X's path into its keys and fetch them by primary key, or ask for every row whose path is a prefix of X's path.
- **Depth**: count the delimiters.
- **Move a subtree**: one `UPDATE` that replaces the old prefix with the new one on every row that starts with it.
- **Depth-first ordering**: sort by path, provided keys sort correctly as strings (pad them to a fixed width).

The participants are:

- **Node table**: the rows of the tree, each with its own key, a path, and usually a `parent_id` kept alongside for integrity and convenience.
- **Path column**: the [denormalized](../denormalization/) lineage, indexed so that prefix searches become range scans.
- **Tree service**: the only code allowed to write paths, so that inserts and moves keep every path consistent.

## Structure

```mermaid
flowchart TD
    E["Electronics<br/>path /1/"] --> A["Audio<br/>path /1/4/"]
    E --> C["Cameras<br/>path /1/5/"]
    A --> H["Headphones<br/>path /1/4/9/"]
    A --> S["Speakers<br/>path /1/4/12/"]
    H --> W["Wireless<br/>path /1/4/9/20/"]
    H --> D["Wired<br/>path /1/4/9/21/"]
```

Each node carries its whole lineage. The subtree of Audio is exactly the set of rows whose path begins with `/1/4/`: Audio itself, Headphones, Speakers, Wireless, and Wired. The breadcrumb for Wired is its path read left to right: 1, 4, 9, 21. No query needs to visit intermediate nodes to answer either question.

## Example

The service below keeps a category tree in PostgreSQL using the `pg` driver. The table keeps `parent_id` for integrity and `path` for queries. The `text_pattern_ops` operator class makes `LIKE 'prefix%'` use the B-tree index regardless of collation.

```typescript
import pg from "pg";

// CREATE TABLE categories (
//   id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
//   parent_id bigint REFERENCES categories(id),
//   name      text NOT NULL,
//   path      text NOT NULL UNIQUE
// );
// CREATE INDEX categories_path_prefix ON categories (path text_pattern_ops);

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  path: string;
}

type Row = { id: string; parent_id: string | null; name: string; path: string };

const toCategory = (r: Row): Category => ({
  id: Number(r.id),
  parentId: r.parent_id === null ? null : Number(r.parent_id),
  name: r.name,
  path: r.path,
});

export class CategoryTree {
  constructor(private readonly pool: pg.Pool) {}

  async create(name: string, parentId: number | null): Promise<Category> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const parentPath = parentId === null ? "/" : await this.pathOf(client, parentId, true);
      // Insert first to obtain the generated id, then set the final path.
      const inserted = await client.query<{ id: string }>(
        "INSERT INTO categories (parent_id, name, path) VALUES ($1, $2, $3) RETURNING id",
        [parentId, name, `pending:${crypto.randomUUID()}`],
      );
      const id = inserted.rows[0].id;
      const result = await client.query<Row>(
        "UPDATE categories SET path = $1 WHERE id = $2 RETURNING *",
        [`${parentPath}${id}/`, id],
      );
      await client.query("COMMIT");
      return toCategory(result.rows[0]);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async subtree(id: number): Promise<Category[]> {
    const path = await this.pathOf(this.pool, id, false);
    // A constant prefix pattern lets the planner use the text_pattern_ops index.
    const { rows } = await this.pool.query<Row>(
      "SELECT * FROM categories WHERE path LIKE $1 ORDER BY path",
      [`${path}%`],
    );
    return rows.map(toCategory);
  }

  async breadcrumb(id: number): Promise<Category[]> {
    const path = await this.pathOf(this.pool, id, false);
    const ancestorIds = path.split("/").filter(Boolean).map(Number);
    const { rows } = await this.pool.query<Row>(
      "SELECT * FROM categories WHERE id = ANY($1::bigint[])",
      [ancestorIds],
    );
    const byId = new Map(rows.map((r) => [Number(r.id), toCategory(r)]));
    return ancestorIds.map((a) => byId.get(a)).filter((c): c is Category => c !== undefined);
  }

  async move(id: number, newParentId: number): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const oldPath = await this.pathOf(client, id, true);
      const parentPath = await this.pathOf(client, newParentId, true);
      if (parentPath.startsWith(oldPath)) {
        throw new Error(`Cannot move category ${id} under its own descendant ${newParentId}`);
      }
      const newPath = `${parentPath}${id}/`;
      await client.query(
        `UPDATE categories
            SET path = $2 || substring(path FROM length($1) + 1),
                parent_id = CASE WHEN id = $3 THEN $4 ELSE parent_id END
          WHERE path LIKE $1 || '%'`,
        [oldPath, newPath, id, newParentId],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async pathOf(db: pg.Pool | pg.PoolClient, id: number, lock: boolean): Promise<string> {
    const sql = `SELECT path FROM categories WHERE id = $1${lock ? " FOR UPDATE" : ""}`;
    const { rows } = await db.query<{ path: string }>(sql, [id]);
    if (rows.length === 0) throw new Error(`Category ${id} not found`);
    return rows[0].path;
  }
}
```

Using it from a product listing endpoint looks like this:

```typescript
const tree = new CategoryTree(new pg.Pool({ connectionString: process.env.DATABASE_URL }));

const electronics = await tree.create("Electronics", null);
const audio = await tree.create("Audio", electronics.id);
const headphones = await tree.create("Headphones", audio.id);
await tree.create("Wireless", headphones.id);

// "All products in Audio, at any depth" is now one indexed query.
const audioIds = (await tree.subtree(audio.id)).map((c) => c.id);
console.log("Category ids under Audio:", audioIds);

const crumbs = await tree.breadcrumb(headphones.id);
console.log(crumbs.map((c) => c.name).join(" > ")); // Electronics > Audio > Headphones

const accessories = await tree.create("Accessories", null);
await tree.move(headphones.id, accessories.id); // Headphones and Wireless follow
```

Three details carry the design. The trailing slash keeps prefixes unambiguous. `FOR UPDATE` on the rows being read serializes concurrent moves of the same subtree. And the guard in `move` refuses to make a node its own ancestor, which the path column alone cannot prevent.

## When to use

- Hierarchies that are read far more often than they are restructured: product categories, folder trees, org charts, geographic regions, threaded comments.
- The hot queries are "everything under X" and "the path to X", and you want them as single index scans.
- The tree depth is unbounded but modest in practice (tens of levels, not thousands).
- You are on a document store such as MongoDB, where recursive joins are awkward or absent and a string prefix query is cheap.
- You want a human-readable lineage for debugging, logging, or URL slugs.

## When to not use

- The tree is restructured constantly. Every move rewrites every row in the moved subtree; a [Closure Table](../closure-table/) or plain [Adjacency List](../adjacency-list/) handles churn better.
- You need strict referential integrity on every ancestor link. The database cannot check that `/1/4/9/` names real rows; a closure table can.
- The graph is not a tree. A node with two parents (a product in two categories, a person with two managers) needs a separate association table, not two paths.
- Your queries are mostly "direct children of X". An indexed `parent_id` answers that just as well with no extra machinery.
- The database already offers good recursive queries and the tree is small. A recursive CTE over a few hundred rows is fast enough and keeps the schema normalized.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Subtree and ancestor queries are single, indexable queries | Paths are denormalized; the database cannot enforce their correctness |
| Easy to understand and to inspect by eye | Moving a subtree rewrites every row in it |
| Depth, breadcrumbs, and depth-first order come almost for free | Path length grows with depth; some databases cap indexed string length |
| Works in SQL and document stores alike | String-sorted ordering needs zero-padded keys to match numeric order |
| Inserts touch only the new row | Concurrent moves need locking to avoid corrupted prefixes |

The central tension is between read speed and write integrity. The path column is a cached answer to "where is this node?", and like every cache it can go stale if anything other than the tree service writes it. Accept that by funneling every write through one code path, keeping `parent_id` as the normalized source of truth, and adding a periodic consistency check that recomputes paths from `parent_id` and reports drift.

## Implementation notes

- **Choose the four hierarchy models deliberately.** [Adjacency List](../adjacency-list/) is simplest and best for writes. [Nested Set Model](../nested-set-model/) gives very fast subtree reads but makes every insert renumber a large part of the tree. [Closure Table](../closure-table/) stores every ancestor-descendant pair in a separate table, which gives integrity and flexibility at the cost of quadratic storage in the worst case. Materialized Path sits between them: cheap inserts, cheap reads, moderately expensive moves.
- **Use the native type when you have one.** PostgreSQL's `ltree` stores labels like `Electronics.Audio.Headphones`, supports GiST indexes, and has ancestor (`@>`) and descendant (`<@`) operators. SQL Server's `hierarchyid` type is a compact binary materialized path with built-in methods such as `IsDescendantOf`.
- **Use stable keys, not names.** A path built from display names breaks the first time someone renames a category. Surrogate keys never change.
- **Pad for ordering.** If you need `ORDER BY path` to produce sibling order, store fixed-width segments (`/0001/0004/`) or a sort key per level.
- **Escape wildcards.** If segments can contain `%` or `_`, escape them before building a `LIKE` pattern. Numeric keys avoid the problem entirely.
- **Watch the collation.** Some collations ignore punctuation or compare non-bytewise, which breaks prefix range scans; use a binary or C collation, or an operator class like `text_pattern_ops`.
- **Test the move path hardest.** Property-based tests that randomly create and move nodes, then recompute every path from `parent_id` and compare, catch nearly every bug.

## Known uses

- PostgreSQL's `ltree` extension implements labeled materialized paths with dedicated operators and index support.
- SQL Server's `hierarchyid` data type encodes a node's position from the root in a compact binary form.
- MongoDB's data modeling documentation describes materialized paths as one of its tree patterns.
- Django Treebeard offers a materialized path tree (`MP_Node`) alongside nested set and adjacency list implementations.
- File systems expose the same idea at the API level: a file's absolute path is its materialized lineage.

## Related patterns

- [Adjacency List](../adjacency-list/): the normalized baseline; keep its `parent_id` next to the path as the source of truth.
- [Closure Table](../closure-table/): stores every ancestor relation as its own row, trading storage for integrity and cheap moves.
- [Nested Set Model](../nested-set-model/): encodes the tree as left and right numbers; faster for some reads, far worse for inserts.
- [Denormalization](../denormalization/): the general technique this pattern applies to hierarchies.
- [Index Table](../index-table/): another way to add a query-shaped secondary structure next to the primary data.
- [Materialized View](../materialized-view/): precomputes query results at the view level rather than per row.

## References and further reading

- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, 2nd edition, Morgan Kaufmann, 2012. The standard survey of tree encodings in SQL, including path enumeration.
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010, chapter "Naive Trees". Compares adjacency list, path enumeration, nested sets, and closure table.
- PostgreSQL documentation, "ltree: hierarchical tree-like data type". <https://www.postgresql.org/docs/current/ltree.html>
- Microsoft, "Hierarchical data (SQL Server)", SQL Server documentation. <https://learn.microsoft.com/en-us/sql/relational-databases/hierarchical-data-sql-server>
- MongoDB documentation, "Model Tree Structures with Materialized Paths". <https://www.mongodb.com/docs/manual/tutorial/model-tree-structures-with-materialized-paths/>
- Wikipedia, "Tree (abstract data type)". <https://en.wikipedia.org/wiki/Tree_(abstract_data_type)>
