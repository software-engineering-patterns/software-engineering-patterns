---
title: 嵌套集模型
slug: 嵌套集模型
category: data
kind: pattern
summary: 在一次深度优先遍历中对一棵树的节点进行编号，使每一个节点持有一个左值和一个右值，把它的所有后代括在其中，从而让子树读取成为一次单一的范围查询。
aliases:
  - 嵌套集
  - 改进的先序树遍历
  - MPTT
  - Celko 树
  - Nested sets
  - Modified preorder tree traversal
  - Celko trees
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - 邻接表
  - 闭包表
  - 物化路径
  - 组合模式
  - 物化视图
  - 反规范化
---
# 嵌套集模型

## 概要

嵌套集模型通过对一棵树进行深度优先遍历并给每一个节点两个数字来存储它：`lft`，在遍历进入节点时分配；以及 `rgt`，在遍历离开节点时分配。一个节点的后代恰好是那些其数字落在它自己的两个数字之间的节点，所以“X 之下的一切”是一次范围查询，并且已经按显示顺序排列好了。Joe Celko 在 SQL 中推广了这个模型。它的读取很漂亮，写入却很糟糕：插入或移动一个节点平均会对一半的表重新编号。

## 别名

嵌套集（nested sets）、改进的先序树遍历（modified preorder tree traversal，MPTT）、Celko 树（Celko trees）。这种编号是一次同时记录进入和离开的[先序树遍历](https://en.wikipedia.org/wiki/Tree_traversal)。

## 意图

把一棵[树](https://en.wikipedia.org/wiki/Tree_(data_structure))的结构编码为嵌套的数值区间，使子树成员关系、祖先链、后代计数以及有序遍历都可以用 B 树索引能够很好地服务的简单比较来回答，而无需递归。

## 问题

你运营着一家网上商店，它有一个大约 8,000 个类目的商品分类体系：家居，然后是厨房，然后是炊具，然后是煎锅，然后是铸铁锅，依此类推，最多八层深。每一个页面都显示一个导航菜单，每一个类目页面都列出来自这个类目及其所有子类目的商品，而每一个商品页面都显示一条面包屑导航。这些请求每天运行数百万次。

另一方面，分类体系由一个商品运营团队每周编辑几次，常常是在一个以批次方式发布变更的后台工具中进行。

使用[邻接表](../邻接表/)，“厨房及其之下的所有商品”在每一次页面浏览时都需要一个递归查询。缓存有所帮助，但失效处理很繁琐，而直接查询数据库的商品搜索服务没有好的方式来表达递归。你希望子树成员关系像一个 `BETWEEN` 一样廉价，并且愿意在分类体系变化时付出更多。

## 背景与制约因素

- **读取的数量远远超过写入，** 而读取通常想要整棵子树或完整的路径。
- **有序的输出很重要。** 菜单和站点地图需要按深度优先的显示顺序排列的树。
- **递归不可用或者代价高昂，** 在某些代码路径中（报表工具、搜索过滤器、较老的数据库）。
- **写入很少见并且可以分批进行，** 或者发生在一个可以接受短暂锁定的后台工具中。
- **完整性很重要，** 但区间数字无法用外键来保护，只能靠仔细的代码和检查。
- **并发。** 每一次结构性写入都会触及许多行，所以并发的编辑必须被串行化。

## 解决方案

以深度优先的方式遍历树，按显示顺序访问子节点，并使用一个从 1 开始的计数器。当你进入一个节点时，把计数器分配给 `lft` 并将其递增。当你在它的所有后代之后离开它时，把计数器分配给 `rgt` 并将其递增。这样每一个节点的区间 `[lft, rgt]` 都包含了它的所有后代的区间，并且不包含其他任何区间。

这一个不变量回答了大多数问题：

- **X 的子树：** `WHERE lft BETWEEN X.lft AND X.rgt`，按 `lft` 排序以得到显示顺序。
- **X 的祖先（面包屑导航）：** `WHERE lft < X.lft AND rgt > X.rgt`，按 `lft` 排序。
- **后代的数量：** `(rgt - lft - 1) / 2`，完全不需要查询。
- **X 是一个叶子吗？** `rgt = lft + 1`。
- **A 是 B 的一个祖先吗？** `A.lft < B.lft AND B.rgt < A.rgt`。

写入是代价所在。把一个节点作为 P 的最后一个子节点插入，需要通过给插入点右边的每一个 `lft` 和 `rgt` 加 2 来腾出空间，然后使用这个空隙。删除一棵子树会关闭空隙。移动一棵子树是对一个区间的一次删除和一次插入，通过对许多行进行算术运算来完成。许多实现还会增加一个 `depth` 列和一个 `parent_id`，使“直接子节点”变得容易，并且在数字一旦损坏时可以根据父引用重建树。

## 结构

```mermaid
flowchart TB
    H["Home<br/>1, 12"] --> K["Kitchen<br/>2, 9"]
    H --> G["Garden<br/>10, 11"]
    K --> C["Cookware<br/>3, 6"]
    K --> T["Tableware<br/>7, 8"]
    C --> F["Frying Pans<br/>4, 5"]
```

遍历进入家居（1）、厨房（2）、炊具（3）、煎锅（4），离开煎锅（5），离开炊具（6），进入并离开餐具（7、8），离开厨房（9），进入并离开花园（10、11），然后离开家居（12）。厨房的区间，2 到 9，包含了炊具、煎锅和餐具，没有其他东西。煎锅的祖先是那些其区间包围了 4 到 5 的节点：家居、厨房和炊具。厨房有 (9 - 2 - 1) / 2 = 3 个后代。

## 示例

这张表，在 PostgreSQL 中：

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

下面的 TypeScript 涵盖了热点读取路径、一次插入、一次子树删除，以及一次根据父引用进行的完整重建，后台发布在批量编辑之后会使用它。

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

店面使用读取；后台使用写入：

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

看一看 `addChild`：为了添加一个类目，它会更新每一个其数字位于插入点右边的节点，对于一个靠近树的开头的节点来说，这几乎就是整张表。对于一个每周编辑几次的分类体系来说这没有问题。对于一个每秒都会收到一条回复的评论帖子来说，这将是毁灭性的，这就是为什么评论系统改为使用[闭包表](../闭包表/)或邻接表。

## 何时使用

- 树被读取的频率远远高于它变化的频率：商品分类体系、导航菜单、地理层级、文档大纲、已发布的分类方案。
- 你需要非常廉价地得到按深度优先显示顺序排列的整棵子树，或者后代计数。
- 递归查询不可用、很慢，或者在读取数据的工具中难以表达。
- 结构性变更可以被串行化或者分批进行，例如从一个后台工具中发布。
- 你需要快速的“A 是 B 的一个祖先吗”检查，例如在一个以读为主的层级结构中用于继承的权限。

## 何时不使用

- 树经常或者并发地变化：评论帖子、聊天回复、实时的文件夹树。每一次插入都会锁定并重写表的很大一部分。
- 你需要结构本身的参照完整性。区间无法用外键来保护，而一次错误的更新就会悄无声息地破坏整棵树。
- 你经常需要直接子节点，却没有存储 `parent_id` 或 `depth`：仅凭区间找出直接的子节点是很笨拙的。
- 一个节点可以有好几个父节点。嵌套的区间只能描述树。
- 一个带有递归查询的[邻接表](../邻接表/)已经足够快了。现代的数据库已经让它成为大多数应用程序更简单的默认选择。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 子树、祖先和计数查询不需要递归 | 插入、删除和移动平均会更新一半的行 |
| 通过按 `lft` 排序，结果以深度优先的顺序输出 | 结构性写入需要一个表级锁或者串行执行 |
| 后代计数和叶子测试不需要查询 | 没有外键保护区间；损坏是无声的 |
| 可以在任何 SQL 数据库上工作，包括老的数据库 | 没有额外的列，直接子节点查询会很笨拙 |
| 用于权限检查的快速祖先测试 | 新手很难阅读、调试和手工修改 |

核心矛盾在于读取代价与写入代价之间，并被推到了极致。嵌套集模型通过把整棵树的形状编码为数字，让几乎每一次读取都成为一次范围比较，而同样的编码意味着对形状的任何变更都会在整棵树上移动数字。对于实际上是已发布文档的层级结构，它是一个极好的选择；而对于用户实时编辑的任何东西，它都不合适。在选择它之前，检查一下[物化路径](../物化路径/)或[闭包表](../闭包表/)是否能以廉价得多的写入给你足够快的读取；它们常常可以。

## 实现要点

- **同时保留 `parent_id`。** 它让直接子节点查询变得很简单，并让你可以在出了问题时重建编号（就像 `rebuild` 所做的那样）。
- **为结构性变更加锁。** 每一个都会移动数字的并发插入会破坏树。一个表锁、一个咨询锁或者一个单一的写入进程都可以。
- **定期验证。** 检查 `lft < rgt`、从 1 到节点数量两倍的每一个数字都恰好出现一次，以及每一个节点的区间都位于它的父节点的区间之内。在测试中运行它，并作为一个定时作业运行它。
- **留出空隙或者使用有理数来减少重新编号。** 有间隔的编号（10、20、30），或者如 Vadim Tropashko 所描述的那样使用分数的嵌套区间，可以让许多插入变得廉价，代价是更复杂的算术运算。
- **当编辑来自一个后台工具时，优先进行批量重建，而不是增量编辑。** 一次性对 8,000 行重新编号，比几十次地移动数字更廉价，也更安全。
- **兄弟节点的顺序就是遍历的顺序。** 决定由什么来确定它（名称、显式的位置），并在插入和重建中一致地使用它。
- **一张表中的多棵树** 需要在每一个查询和索引中都有一个 `tree_id` 列，就像 django-mptt 所做的那样。

## 已知应用

- django-mptt 为 Django 模型实现了改进的先序树遍历，被广泛用于类目树和菜单。
- django-treebeard 在邻接表和物化路径之外提供了一个嵌套集实现，这让它对于比较这三者很有用。
- awesome_nested_set 为 Ruby on Rails 模型提供了嵌套集。
- 用于 PHP 的 Doctrine Extensions 为树实体支持一种嵌套集策略。
- Joe Celko 的书把嵌套集作为 SQL 中层级结构的核心技术来介绍，而许多内容管理系统都为页面树采用了它们。

## 相关模式

- [邻接表](../邻接表/)：相反的平衡，写入廉价而读取需要递归；通常与嵌套集一起保留，作为事实来源。
- [闭包表](../闭包表/)：像嵌套集一样的非递归读取，带有廉价的插入和外键，代价是一张额外的表。
- [物化路径](../物化路径/)：把祖先链存储为一个字符串；子树查询变成前缀匹配，而插入只触及一行。
- [组合模式](../组合模式/)：这些树通常会被加载到其中的对象模型。
- [物化视图](../物化视图/)：当写入很少见时，预先计算代价高昂的层级读取的另一种方式。
- [反规范化](../反规范化/)：嵌套集是把树的形状反规范化为数字的一种极端形式。

## 参考文献与延伸阅读

- Joe Celko，*Joe Celko's Trees and Hierarchies in SQL for Smarties*，第 2 版，Morgan Kaufmann，2012 年。<https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Joe Celko，*Joe Celko's SQL for Smarties: Advanced SQL Programming*，第 5 版，Morgan Kaufmann，2014 年，关于层级结构的各章。
- Bill Karwin，*SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*，Pragmatic Bookshelf，2022 年，“Naive Trees”一章，其中把嵌套集与替代方案进行了比较。<https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Vadim Tropashko，“Nested Intervals Tree Encoding in SQL”，*ACM SIGMOD Record* 34(2)，2005 年。<https://doi.org/10.1145/1083784.1083793>
- Wikipedia，“Nested set model”。<https://en.wikipedia.org/wiki/Nested_set_model>
- Mike Hillyer，“Managing Hierarchical Data in MySQL”，一篇被广泛引用的、比较邻接表和嵌套集的教程。
- django-mptt 文档。<https://django-mptt.readthedocs.io/>
- awesome_nested_set，Ruby gem 源代码和文档。<https://github.com/collectiveidea/awesome_nested_set>
