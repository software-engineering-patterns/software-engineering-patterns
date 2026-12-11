---
title: Closure Table
slug: closure-table
category: data
kind: pattern
summary: Store a tree as a separate table holding every ancestor and descendant pair, so subtree and ancestor queries become simple joins without recursion.
aliases:
  - Transitive closure table
  - Ancestor table
  - Bridge table (for hierarchies)
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - adjacency-list
  - nested-set-model
  - materialized-path
  - association-table-mapping
  - denormalization
  - index-table
---

# Closure Table

## Summary

A closure table stores a hierarchy as a set of paths: one row for every pair of nodes where one is an ancestor of the other, including a row linking each node to itself, usually with the distance between them. Asking for a whole subtree or the full path to the root becomes a single indexed join with no recursion. Bill Karwin popularized the name and recommends it in *SQL Antipatterns* as the most versatile relational tree model, at the cost of extra storage and multi-row writes.

## Also known as

Transitive closure table, ancestor table, path table. In dimensional modeling a similar structure is called a hierarchy bridge table. The name comes from the [transitive closure](https://en.wikipedia.org/wiki/Transitive_closure) of the parent relation: every pair reachable by following parent links.

## Intent

Precompute the reachability of a tree into a table so that ancestor, descendant, and depth queries are plain joins that any relational database can index, while keeping referential integrity through ordinary foreign keys.

## Problem

You run a discussion forum. Threads can nest replies to any depth. The thread page shows a comment and all of its replies, in order. The moderation tool needs "delete this comment and everything under it". The notifications service needs every ancestor of a new reply, so it can tell each author upstream that someone replied in their subthread. The analytics team wants reply counts per comment, at all depths, for ranking.

With an [Adjacency List](../adjacency-list/) (a `parent_id` per comment), each of these is a recursive query. That works, but the thread page is the hottest page on the site and threads can reach thousands of comments; running a recursive query for every page view, plus another for every notification, puts real load on the database. A [Nested Set Model](../nested-set-model/) would make reads fast, but comments are inserted constantly, and every nested set insert renumbers a large part of the table.

You need reads as cheap as a join and inserts that stay cheap as the forum grows.

## Context and forces

- **Reads dominate,** but writes are frequent too: new comments arrive all the time.
- **Queries go both ways:** down (subtree) and up (ancestors), often filtered by depth.
- **Recursion is costly at scale** or unavailable in some query paths (an ORM that cannot express it, a reporting tool).
- **Integrity should be enforceable** with foreign keys, which interval-based models cannot provide.
- **Storage is cheap,** but not free: the number of path rows grows with depth.
- **Moves are rare** in most domains (comments almost never move), but some domains (categories, folders) need them.

## Solution

Keep the nodes in their own table and add a second table, the closure table, with three columns:

- `ancestor`: a node id.
- `descendant`: a node id that is below `ancestor` in the tree, or equal to it.
- `depth`: how many levels separate them (0 for the self row, 1 for a direct child).

Both id columns are foreign keys to the node table, and `(ancestor, descendant)` is the primary key. Then:

- **Subtree of X:** join nodes to paths `WHERE ancestor = X`.
- **Ancestors of X:** `WHERE descendant = X`, ordered by depth descending for a breadcrumb.
- **Children of X:** `WHERE ancestor = X AND depth = 1`.
- **Insert a leaf under P:** copy every path that ends at P, pointing it at the new node with depth plus one, and add the self row.
- **Delete a subtree:** delete every path whose descendant is in the subtree, then the nodes.
- **Move a subtree:** delete the paths that connect the subtree to its old ancestors, then insert the cross product of the new parent's ancestors with the subtree's nodes.

Many implementations also keep a `parent_id` column on the node table. The adjacency list is then the source of truth for the structure, and the closure table is a derived index that can be rebuilt from it at any time.

## Structure

```mermaid
flowchart LR
    subgraph Tree["Comment tree"]
        C1((1)) --> C2((2))
        C2 --> C3((3))
        C1 --> C4((4))
    end
    subgraph Paths["comment_path (ancestor, descendant, depth)"]
        direction TB
        P1["1,1,0 . 1,2,1 . 1,3,2 . 1,4,1"]
        P2["2,2,0 . 2,3,1"]
        P3["3,3,0"]
        P4["4,4,0"]
    end
    Tree -.->|"every reachable pair"| Paths
```

For a tree of four comments, the closure table holds nine rows: four self rows and one row for every ancestor and descendant pair. The subtree of comment 2 is the rows with ancestor 2 (comments 2 and 3). The ancestors of comment 3 are the rows with descendant 3 (comments 1, 2, and 3). Neither query needs to know how deep the tree is.

## Example

The tables, in PostgreSQL:

```sql
CREATE TABLE comment (
  id         bigserial PRIMARY KEY,
  thread_id  bigint NOT NULL,
  parent_id  bigint REFERENCES comment(id),
  author_id  bigint NOT NULL,
  body       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE comment_path (
  ancestor   bigint NOT NULL REFERENCES comment(id) ON DELETE CASCADE,
  descendant bigint NOT NULL REFERENCES comment(id) ON DELETE CASCADE,
  depth      integer NOT NULL CHECK (depth >= 0),
  PRIMARY KEY (ancestor, descendant)
);
CREATE INDEX comment_path_descendant_idx ON comment_path (descendant, ancestor);
```

The repository keeps the two tables consistent inside transactions:

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface CommentRow {
  id: number;
  parentId: number | null;
  authorId: number;
  body: string;
  depth: number;
}

export class InvalidMoveError extends Error {}

export class CommentTree {
  constructor(private readonly db: Db) {}

  async reply(threadId: number, parentId: number | null, authorId: number, body: string): Promise<number> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx.query<{ id: number }>(
        "INSERT INTO comment (thread_id, parent_id, author_id, body) VALUES ($1, $2, $3, $4) RETURNING id",
        [threadId, parentId, authorId, body],
      );
      await tx.query(
        `INSERT INTO comment_path (ancestor, descendant, depth)
         SELECT ancestor, $1, depth + 1 FROM comment_path WHERE descendant = $2
         UNION ALL
         SELECT $1, $1, 0`,
        [row.id, parentId],
      );
      return row.id;
    });
  }

  /** The comment and every reply beneath it, with depth relative to the comment. */
  async subtree(commentId: number): Promise<CommentRow[]> {
    return this.db.query<CommentRow>(
      `SELECT c.id, c.parent_id AS "parentId", c.author_id AS "authorId", c.body, p.depth
         FROM comment_path p JOIN comment c ON c.id = p.descendant
        WHERE p.ancestor = $1
        ORDER BY p.depth, c.created_at`,
      [commentId],
    );
  }

  /** Authors of every comment above this one, nearest first, for reply notifications. */
  async upstreamAuthors(commentId: number): Promise<number[]> {
    const rows = await this.db.query<{ authorId: number }>(
      `SELECT c.author_id AS "authorId"
         FROM comment_path p JOIN comment c ON c.id = p.ancestor
        WHERE p.descendant = $1 AND p.depth > 0
        ORDER BY p.depth`,
      [commentId],
    );
    return [...new Set(rows.map((r) => r.authorId))];
  }

  async replyCounts(threadId: number): Promise<Map<number, number>> {
    const rows = await this.db.query<{ id: number; replies: number }>(
      `SELECT p.ancestor AS id, count(*)::int - 1 AS replies
         FROM comment_path p JOIN comment c ON c.id = p.ancestor
        WHERE c.thread_id = $1
        GROUP BY p.ancestor`,
      [threadId],
    );
    return new Map(rows.map((r) => [r.id, r.replies]));
  }

  async deleteSubtree(commentId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `DELETE FROM comment WHERE id IN (
           SELECT descendant FROM comment_path WHERE ancestor = $1
         )`,
        [commentId],
      ); // path rows go with them through ON DELETE CASCADE
    });
  }

  /** Re-parent a comment and its replies, for example when a moderator fixes a misplaced reply. */
  async move(commentId: number, newParentId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE comment_path IN SHARE ROW EXCLUSIVE MODE");
      const inside = await tx.query(
        "SELECT 1 FROM comment_path WHERE ancestor = $1 AND descendant = $2",
        [commentId, newParentId],
      );
      if (inside.length > 0) throw new InvalidMoveError("Cannot move a comment beneath its own reply");

      // Disconnect the subtree from its old ancestors (keep paths inside the subtree).
      await tx.query(
        `DELETE FROM comment_path
          WHERE descendant IN (SELECT descendant FROM comment_path WHERE ancestor = $1)
            AND ancestor IN (SELECT ancestor FROM comment_path WHERE descendant = $1 AND ancestor <> $1)`,
        [commentId],
      );
      // Connect every new ancestor to every node in the subtree.
      await tx.query(
        `INSERT INTO comment_path (ancestor, descendant, depth)
         SELECT up.ancestor, down.descendant, up.depth + down.depth + 1
           FROM comment_path up CROSS JOIN comment_path down
          WHERE up.descendant = $2 AND down.ancestor = $1`,
        [commentId, newParentId],
      );
      await tx.query("UPDATE comment SET parent_id = $1 WHERE id = $2", [newParentId, commentId]);
    });
  }
}
```

A request handler for posting a reply uses the closure table twice: once to insert, and once to find who to notify.

```typescript
declare const db: Db;
declare function notify(userIds: number[], message: string): Promise<void>;

const comments = new CommentTree(db);

export async function postReply(threadId: number, parentId: number, authorId: number, body: string) {
  const id = await comments.reply(threadId, parentId, authorId, body);
  const upstream = (await comments.upstreamAuthors(id)).filter((a) => a !== authorId);
  await notify(upstream, `New reply in a discussion you joined (comment ${id})`);
  return { id, notified: upstream.length };
}

const thread = await comments.subtree(1001);
const counts = await comments.replyCounts(42);
console.log(thread.length, counts.get(1001));
```

Every read is a join on an indexed column. The insert copies as many path rows as the new comment has ancestors, so a reply at depth 6 writes 7 rows: small, predictable, and independent of how big the thread is.

## When to use

- Read-heavy hierarchies where you query whole subtrees and ancestor chains often: comment threads, product categories, organizational units, permission inheritance.
- You need both directions (up and down) and depth filters, efficiently.
- You want referential integrity on the hierarchy through real foreign keys.
- Recursive queries are too slow, or not available in the code path that needs them.
- Inserts are frequent and moves are rare, or moves touch small subtrees.

## When to not use

- Small trees, or workloads where recursive queries over an [Adjacency List](../adjacency-list/) are already fast enough. The extra table is then pure complexity.
- Very deep trees with frequent moves of large subtrees. A move rewrites rows proportional to subtree size times ancestor count.
- You need fast ordered traversal of the whole tree (a full nested menu in display order). A [Nested Set Model](../nested-set-model/) or [Materialized Path](../materialized-path/) sorts more naturally.
- Storage is tight and trees are deep: a single chain of *d* nodes needs about *d* squared divided by two path rows.
- The structure is a general graph with cycles. A closure table assumes a tree or, at most, a [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Subtree and ancestor queries are single non-recursive joins | Extra table, typically several times the size of the node table |
| Insert cost depends only on the new node's depth | Moves rewrite many path rows |
| Foreign keys keep paths consistent with nodes | Two tables must stay in sync; bugs create silent inconsistencies |
| Depth filters ("grandchildren only") are trivial | Sibling ordering needs an extra column, as with other models |
| Extends naturally to nodes with multiple parents (DAGs) | Each write needs a transaction spanning both tables |

The central tension is between read simplicity and the cost of maintaining derived data. The closure table is a precomputed answer to "who is above or below whom", and like every precomputation it must be kept correct as the tree changes. It wins clearly when reads are frequent and moves are rare. The best protection against drift is to keep a `parent_id` as the source of truth, maintain the closure table in the same transaction (in application code or a trigger), and have a job that can rebuild it from the parent references and compare.

## Implementation notes

- **Always include the self row** (depth 0). It makes subtree queries include the root without special cases and makes the insert and move statements work.
- **Index both directions:** the primary key on `(ancestor, descendant)` serves subtree queries; a second index on `(descendant, ancestor)` serves ancestor queries.
- **Store depth.** It costs one integer and enables children-only queries, breadcrumbs in order, and indentation.
- **Serialize structural changes** with a lock or serializable transactions. Two concurrent moves can otherwise create a cycle or duplicate paths.
- **Rebuild from scratch when in doubt.** A recursive query over `parent_id` can regenerate the whole closure table; run it in tests and in a periodic consistency check.
- **Triggers or application code.** Triggers keep every writer honest; application code is easier to test and to read. Pick one and do not mix them.
- **Directed acyclic graphs need path counts.** When a node can have several parents, the same pair can be reachable by several paths; store a path count so deleting one edge does not remove pairs still reachable another way.

## Known uses

- The `closure_tree` gem for Ruby on Rails maintains a closure table (it calls it a hierarchy table) alongside a parent reference.
- Kimball-style data warehouses use hierarchy bridge tables, the same structure, to roll up facts over ragged organizational hierarchies.
- Bill Karwin's *SQL Antipatterns* uses a comment thread with a closure table as its recommended solution for trees.
- Doctrine Extensions for PHP provides a closure table strategy for tree entities.

## Related patterns

- [Adjacency List](../adjacency-list/): the minimal model and the usual source of truth; the closure table is often derived from it.
- [Nested Set Model](../nested-set-model/): also gives non-recursive subtree reads, but with no foreign keys and costly inserts.
- [Materialized Path](../materialized-path/): stores the ancestor chain in one string column instead of many rows.
- [Association Table Mapping](../association-table-mapping/): the closure table is structurally a many-to-many link table between a node table and itself.
- [Index Table](../index-table/): like an index table, it is a secondary structure that exists to make specific queries fast.
- [Denormalization](../denormalization/): the closure table is a disciplined, constraint-checked form of denormalization.

## References and further reading

- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, chapter "Naive Trees", which presents the closure table as a solution. <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, 2nd edition, Morgan Kaufmann, 2012. <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Ralph Kimball and Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3rd edition, Wiley, 2013, on hierarchy bridge tables.
- Vadim Tropashko, *SQL Design Patterns: Expert Guide to SQL Programming*, Rampant TechPress, 2006.
- Wikipedia, "Transitive closure". <https://en.wikipedia.org/wiki/Transitive_closure>
- PostgreSQL documentation, "WITH Queries (Common Table Expressions)", for rebuilding a closure table from parent references. <https://www.postgresql.org/docs/current/queries-with.html>
- closure_tree, Ruby gem source and documentation. <https://github.com/ClosureTree/closure_tree>
