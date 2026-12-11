---
title: Nested Set Model
slug: nested-set-model
category: data
kind: pattern
summary: Number a tree's nodes in a depth-first walk so each node holds a left and right value that bracket all of its descendants, making subtree reads a single range query.
aliases:
  - Nested sets
  - Modified preorder tree traversal
  - MPTT
  - Celko trees
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - adjacency-list
  - closure-table
  - materialized-path
  - composite
  - materialized-view
  - denormalization
---

# Nested Set Model

## Summary

The nested set model stores a tree by walking it depth-first and giving each node two numbers: `lft`, assigned when the walk enters the node, and `rgt`, assigned when it leaves. A node's descendants are exactly the nodes whose numbers fall between its own, so "everything under X" is one range query, already in display order. Joe Celko popularized the model for SQL. It reads beautifully and writes badly: inserting or moving a node renumbers, on average, half the table.

## Also known as

Nested sets, modified preorder tree traversal (MPTT), Celko trees. The numbering is a [preorder tree traversal](https://en.wikipedia.org/wiki/Tree_traversal) that records both entry and exit.

## Intent

Encode the structure of a [tree](https://en.wikipedia.org/wiki/Tree_(data_structure)) as nested numeric intervals, so that subtree membership, ancestor chains, descendant counts, and ordered traversal can all be answered with simple comparisons that a B-tree index serves well, without recursion.

## Problem

You run an online store with a product taxonomy of about 8,000 categories: Home, then Kitchen, then Cookware, then Frying Pans, then Cast Iron, and so on, up to eight levels deep. Every page shows a navigation menu, every category page lists products from the category and all of its subcategories, and every product page shows a breadcrumb. These requests run millions of times a day.

The taxonomy, on the other hand, is edited by a merchandising team a few times a week, often in a back-office tool that publishes changes in a batch.

With an [Adjacency List](../adjacency-list/), "all products in Kitchen and below" needs a recursive query on every page view. Caching helps but invalidation is fiddly, and the product search service, which queries the database directly, has no good way to express recursion. You want subtree membership to be as cheap as a `BETWEEN`, and you are willing to pay more when the taxonomy changes.

## Context and forces

- **Reads vastly outnumber writes,** and reads usually want whole subtrees or full paths.
- **Ordered output matters.** Menus and sitemaps need the tree in display order, depth first.
- **Recursion is unavailable or expensive** in some code paths (reporting tools, search filters, older databases).
- **Writes are rare and can be batched,** or happen in a back-office tool where a short lock is acceptable.
- **Integrity matters,** but interval numbers cannot be protected by foreign keys, only by careful code and checks.
- **Concurrency.** Every structural write touches many rows, so concurrent edits must be serialized.

## Solution

Walk the tree depth-first, visiting children in display order, with a counter starting at 1. When you enter a node, assign the counter to `lft` and increment it. When you leave it, after all of its descendants, assign the counter to `rgt` and increment it. Every node's interval `[lft, rgt]` then contains the intervals of all of its descendants and no others.

That single invariant answers most questions:

- **Subtree of X:** `WHERE lft BETWEEN X.lft AND X.rgt`, ordered by `lft` for display order.
- **Ancestors of X (breadcrumb):** `WHERE lft < X.lft AND rgt > X.rgt`, ordered by `lft`.
- **Number of descendants:** `(rgt - lft - 1) / 2`, with no query at all.
- **Is X a leaf?** `rgt = lft + 1`.
- **Is A an ancestor of B?** `A.lft < B.lft AND B.rgt < A.rgt`.

Writes are the cost. Inserting a node as the last child of P makes room by adding 2 to every `lft` and `rgt` to the right of the insertion point, then uses the gap. Deleting a subtree closes the gap. Moving a subtree is a delete and an insert of an interval, done with arithmetic on many rows. Many implementations add a `depth` column and a `parent_id` too, so that "direct children" is easy and the tree can be rebuilt from parent references if the numbers are ever corrupted.

## Structure

```mermaid
flowchart TB
    H["Home<br/>1, 12"] --> K["Kitchen<br/>2, 9"]
    H --> G["Garden<br/>10, 11"]
    K --> C["Cookware<br/>3, 6"]
    K --> T["Tableware<br/>7, 8"]
    C --> F["Frying Pans<br/>4, 5"]
```

The walk enters Home (1), Kitchen (2), Cookware (3), Frying Pans (4), leaves Frying Pans (5), leaves Cookware (6), enters and leaves Tableware (7, 8), leaves Kitchen (9), enters and leaves Garden (10, 11), and leaves Home (12). Kitchen's interval, 2 to 9, contains Cookware, Frying Pans, and Tableware and nothing else. Frying Pans' ancestors are the nodes whose interval surrounds 4 to 5: Home, Kitchen, and Cookware. Kitchen has (9 - 2 - 1) / 2 = 3 descendants.

## Example

The table, in PostgreSQL:

```sql
CREATE TABLE category (
  id        bigserial PRIMARY KEY,
  parent_id bigint REFERENCES category(id),
  name      text NOT NULL,
  slug      text NOT NULL UNIQUE,
  lft       integer NOT NULL,
  rgt       integer NOT NULL,
  depth     integer NOT NULL,
  CHECK (lft < rgt)
);
CREATE INDEX category_lft_rgt_idx ON category (lft, rgt);
```

The TypeScript below covers the hot read paths, an insert, a subtree delete, and a full rebuild from parent references, which back-office publishing uses after bulk edits.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  lft: number;
  rgt: number;
  depth: number;
}

const COLUMNS = `id, parent_id AS "parentId", name, slug, lft, rgt, depth`;

export class Taxonomy {
  constructor(private readonly db: Db) {}

  private async bySlug(db: Db, slug: string): Promise<Category> {
    const [row] = await db.query<Category>(`SELECT ${COLUMNS} FROM category WHERE slug = $1`, [slug]);
    if (!row) throw new Error(`Unknown category ${slug}`);
    return row;
  }

  /** The category and everything under it, in menu order. */
  async subtree(slug: string): Promise<Category[]> {
    return this.db.query<Category>(
      `SELECT ${COLUMNS.split(", ").map((c) => "c." + c).join(", ")}
         FROM category c JOIN category root ON c.lft BETWEEN root.lft AND root.rgt
        WHERE root.slug = $1
        ORDER BY c.lft`,
      [slug],
    );
  }

  async breadcrumb(slug: string): Promise<Category[]> {
    return this.db.query<Category>(
      `SELECT ${COLUMNS.split(", ").map((c) => "a." + c).join(", ")}
         FROM category a JOIN category node ON a.lft <= node.lft AND a.rgt >= node.rgt
        WHERE node.slug = $1
        ORDER BY a.lft`,
      [slug],
    );
  }

  /** Products in the category or any subcategory: one range join, no recursion. */
  async productIds(slug: string): Promise<number[]> {
    const rows = await this.db.query<{ id: number }>(
      `SELECT p.id
         FROM product p
         JOIN category c ON c.id = p.category_id
         JOIN category root ON c.lft BETWEEN root.lft AND root.rgt
        WHERE root.slug = $1`,
      [slug],
    );
    return rows.map((r) => r.id);
  }

  /** Add a category as the last child of a parent. Shifts every node to the right. */
  async addChild(parentSlug: string, name: string, slug: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const parent = await this.bySlug(tx, parentSlug);
      await tx.query("UPDATE category SET rgt = rgt + 2 WHERE rgt >= $1", [parent.rgt]);
      await tx.query("UPDATE category SET lft = lft + 2 WHERE lft > $1", [parent.rgt]);
      await tx.query(
        "INSERT INTO category (parent_id, name, slug, lft, rgt, depth) VALUES ($1, $2, $3, $4, $5, $6)",
        [parent.id, name, slug, parent.rgt, parent.rgt + 1, parent.depth + 1],
      );
    });
  }

  async removeSubtree(slug: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const node = await this.bySlug(tx, slug);
      const width = node.rgt - node.lft + 1;
      await tx.query("DELETE FROM category WHERE lft BETWEEN $1 AND $2", [node.lft, node.rgt]);
      await tx.query("UPDATE category SET rgt = rgt - $1 WHERE rgt > $2", [width, node.rgt]);
      await tx.query("UPDATE category SET lft = lft - $1 WHERE lft > $2", [width, node.rgt]);
    });
  }

  /** Renumber the whole tree from parent references, for example after a batch of edits. */
  async rebuild(): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const rows = await tx.query<{ id: number; parentId: number | null; name: string }>(
        `SELECT id, parent_id AS "parentId", name FROM category`,
      );
      for (const n of numberTree(rows)) {
        await tx.query("UPDATE category SET lft = $1, rgt = $2, depth = $3 WHERE id = $4", [
          n.lft,
          n.rgt,
          n.depth,
          n.id,
        ]);
      }
    });
  }
}

/** Depth-first numbering; children are visited in name order. */
export function numberTree(
  rows: { id: number; parentId: number | null; name: string }[],
): { id: number; lft: number; rgt: number; depth: number }[] {
  const children = new Map<number | null, typeof rows>();
  for (const r of rows) children.set(r.parentId, [...(children.get(r.parentId) ?? []), r]);
  for (const list of children.values()) list.sort((a, b) => a.name.localeCompare(b.name));

  const out: { id: number; lft: number; rgt: number; depth: number }[] = [];
  let counter = 1;
  const visit = (id: number, depth: number): void => {
    const entry = { id, lft: counter++, rgt: 0, depth };
    out.push(entry);
    for (const child of children.get(id) ?? []) visit(child.id, depth + 1);
    entry.rgt = counter++;
  };
  for (const root of children.get(null) ?? []) visit(root.id, 0);
  if (out.length !== rows.length) throw new Error("Tree has orphans or a cycle");
  return out;
}
```

The storefront uses the reads; the back office uses the writes:

```typescript
declare const db: Db;
const taxonomy = new Taxonomy(db);

// Storefront: one range query each, no recursion.
const menu = await taxonomy.subtree("kitchen");
const crumbs = (await taxonomy.breadcrumb("cast-iron-pans")).map((c) => c.name).join(" > ");
const products = await taxonomy.productIds("cookware");
const leafCount = menu.filter((c) => c.rgt === c.lft + 1).length;
console.log(crumbs, products.length, `${leafCount} leaf categories under Kitchen`);

// Back office: structural edits lock the table and shift numbers.
await taxonomy.addChild("cookware", "Carbon Steel Pans", "carbon-steel-pans");
await taxonomy.removeSubtree("seasonal-clearance");
await taxonomy.rebuild(); // after a bulk import edited parent_id directly
```

Look at `addChild`: to add one category it updates every node whose numbers sit to the right of the insertion point, which for a node near the start of the tree is almost the whole table. That is fine for a taxonomy edited a few times a week. It would be ruinous for a comment thread receiving a reply every second, which is why comment systems use a [Closure Table](../closure-table/) or an adjacency list instead.

## When to use

- The tree is read far more often than it changes: product taxonomies, navigation menus, geographic hierarchies, document outlines, published classification schemes.
- You need whole subtrees in depth-first display order, or descendant counts, very cheaply.
- Recursive queries are unavailable, slow, or hard to express in the tools that read the data.
- Structural changes can be serialized or batched, for example published from a back-office tool.
- You need fast "is A an ancestor of B" checks, for example for inherited permissions in a read-mostly hierarchy.

## When to not use

- The tree changes often or concurrently: comment threads, chat replies, live folder trees. Every insert locks and rewrites large parts of the table.
- You need referential integrity on the structure itself. Intervals cannot be protected by foreign keys, and a single bad update corrupts the whole tree silently.
- You need direct children frequently and do not store `parent_id` or `depth`: finding immediate children from intervals alone is awkward.
- A node can have several parents. Nested intervals describe trees only.
- An [Adjacency List](../adjacency-list/) with recursive queries is already fast enough. Modern databases have made that the simpler default for most applications.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Subtree, ancestor, and count queries need no recursion | Inserts, deletes, and moves update on average half the rows |
| Results come out in depth-first order by sorting on `lft` | Structural writes need a table-level lock or serial execution |
| Descendant count and leaf test need no query | No foreign key protects the intervals; corruption is silent |
| Works on any SQL database, including old ones | Direct-children queries are awkward without extra columns |
| Fast ancestor tests for permission checks | Hard for newcomers to read, debug, and modify by hand |

The central tension is between read cost and write cost, pushed to an extreme. The nested set model makes almost every read a range comparison by encoding the whole tree's shape into numbers, and that same encoding means any change to the shape moves numbers across the tree. It is an excellent fit for hierarchies that are effectively published documents and a poor fit for anything users edit live. Before choosing it, check whether a [Materialized Path](../materialized-path/) or [Closure Table](../closure-table/) gives you fast enough reads with far cheaper writes; they often do.

## Implementation notes

- **Keep `parent_id` as well.** It makes direct-children queries trivial, and it lets you rebuild the numbering (as `rebuild` does) when something goes wrong.
- **Lock for structural changes.** Concurrent inserts that each shift numbers will corrupt the tree. A table lock, an advisory lock, or a single writer process all work.
- **Validate regularly.** Check that `lft < rgt`, that every number from 1 to twice the node count appears exactly once, and that each node's interval lies inside its parent's. Run it in tests and as a scheduled job.
- **Leave gaps or use rational numbers to reduce renumbering.** Spaced numbering (10, 20, 30) or nested intervals with fractions, as described by Vadim Tropashko, make many inserts cheap, at the cost of more complex arithmetic.
- **Batch rebuilds over incremental edits** when edits come from a back-office tool. Renumbering 8,000 rows once is cheaper and safer than shifting numbers dozens of times.
- **Sibling order is the walk order.** Decide what determines it (name, explicit position) and use it consistently in inserts and rebuilds.
- **Several trees in one table** need a `tree_id` column in every query and index, as django-mptt does.

## Known uses

- django-mptt implements modified preorder tree traversal for Django models and is widely used for category trees and menus.
- django-treebeard offers a nested sets implementation next to adjacency list and materialized path, which makes it useful for comparing the three.
- awesome_nested_set provides nested sets for Ruby on Rails models.
- Doctrine Extensions for PHP supports a nested set strategy for tree entities.
- Joe Celko's books present nested sets as the core technique for hierarchies in SQL, and many content management systems adopted them for page trees.

## Related patterns

- [Adjacency List](../adjacency-list/): the opposite balance, with cheap writes and recursive reads; usually kept alongside nested sets as the source of truth.
- [Closure Table](../closure-table/): non-recursive reads like nested sets, with cheap inserts and foreign keys, at the cost of an extra table.
- [Materialized Path](../materialized-path/): stores the ancestor chain as a string; subtree queries become prefix matches, and inserts touch one row.
- [Composite](../composite/): the object model these trees are usually loaded into.
- [Materialized View](../materialized-view/): another way to precompute expensive hierarchy reads when writes are rare.
- [Denormalization](../denormalization/): nested sets are an extreme denormalization of the tree's shape into numbers.

## References and further reading

- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, 2nd edition, Morgan Kaufmann, 2012. <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Joe Celko, *Joe Celko's SQL for Smarties: Advanced SQL Programming*, 5th edition, Morgan Kaufmann, 2014, chapters on hierarchies.
- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, chapter "Naive Trees", which compares nested sets with the alternatives. <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Vadim Tropashko, "Nested Intervals Tree Encoding in SQL", *ACM SIGMOD Record* 34(2), 2005. <https://doi.org/10.1145/1083784.1083793>
- Wikipedia, "Nested set model". <https://en.wikipedia.org/wiki/Nested_set_model>
- Mike Hillyer, "Managing Hierarchical Data in MySQL", a widely cited tutorial comparing adjacency lists and nested sets.
- django-mptt documentation. <https://django-mptt.readthedocs.io/>
- awesome_nested_set, Ruby gem source and documentation. <https://github.com/collectiveidea/awesome_nested_set>
