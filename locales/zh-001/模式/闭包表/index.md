---
title: 闭包表
slug: 闭包表
category: data
kind: pattern
summary: 把一棵树存储为一张单独的表，其中持有每一对祖先和后代，使子树和祖先查询变成无需递归的简单连接。
aliases:
  - 传递闭包表
  - 祖先表
  - 桥接表（用于层级结构）
  - Transitive closure table
  - Ancestor table
  - Bridge table (for hierarchies)
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - 邻接表
  - 嵌套集模型
  - 物化路径
  - 关联表映射
  - 反规范化
  - 索引表
---
# 闭包表

## 概要

闭包表把一个层级结构存储为一组路径：对于每一对其中一个是另一个的祖先的节点都有一行，包括把每一个节点与它自身联系起来的一行，通常还带有它们之间的距离。请求一整棵子树或者到根的完整路径，会变成一次没有递归的、单一的带索引的连接。Bill Karwin 推广了这个名字，并在 *SQL Antipatterns* 中把它推荐为最通用的关系型树模型，代价是额外的存储和多行的写入。

## 别名

传递闭包表（transitive closure table）、祖先表（ancestor table）、路径表（path table）。在维度建模中，一个类似的结构被称为层级桥接表（hierarchy bridge table）。这个名字来自父关系的[传递闭包](https://en.wikipedia.org/wiki/Transitive_closure)：沿着父链接可以到达的每一对节点。

## 意图

把一棵树的可达性预先计算到一张表中，使祖先、后代和深度查询成为任何关系型数据库都可以建立索引的普通连接，同时通过普通的外键保持参照完整性。

## 问题

你运营着一个讨论论坛。帖子可以把回复嵌套到任意深度。帖子页面按顺序显示一条评论以及它的所有回复。审核工具需要“删除这条评论以及它之下的一切”。通知服务需要一条新回复的每一个祖先，使它可以告诉上游的每一位作者，有人在他们的子帖中进行了回复。分析团队想要每条评论在所有深度上的回复数量，用于排名。

使用[邻接表](../邻接表/)（每条评论一个 `parent_id`），其中每一项都是一个递归查询。这是可行的，但帖子页面是网站上最热门的页面，而帖子可能会达到数千条评论；为每一次页面浏览运行一个递归查询，再为每一条通知运行另一个，给数据库带来了实实在在的负载。[嵌套集模型](../嵌套集模型/)会让读取很快，但评论会不断地被插入，而每一次嵌套集插入都会对表的一大部分重新编号。

你需要像一次连接一样廉价的读取，以及随着论坛的增长仍然保持廉价的插入。

## 背景与制约因素

- **读取占主导地位，** 但写入也很频繁：新的评论一直在到来。
- **查询是双向的：** 向下（子树）和向上（祖先），常常按深度过滤。
- **在大规模下递归代价很高，** 或者在某些查询路径中不可用（一个无法表达它的 ORM、一个报表工具）。
- **完整性应当可以用外键来强制执行，** 而基于区间的模型无法提供这一点。
- **存储很便宜，** 但并非免费：路径行的数量会随着深度而增长。
- **在大多数领域中，移动很少见**（评论几乎从不移动），但有些领域（类目、文件夹）需要它们。

## 解决方案

把节点保存在它们自己的表中，并增加第二张表，即闭包表，它有三列：

- `ancestor`：一个节点 id。
- `descendant`：一个在树中位于 `ancestor` 之下或者与它相等的节点 id。
- `depth`：有多少层把它们分隔开（自身行为 0，直接子节点为 1）。

两个 id 列都是指向节点表的外键，而 `(ancestor, descendant)` 是主键。然后：

- **X 的子树：** 把节点与路径连接，`WHERE ancestor = X`。
- **X 的祖先：** `WHERE descendant = X`，对于面包屑导航按深度降序排列。
- **X 的子节点：** `WHERE ancestor = X AND depth = 1`。
- **在 P 之下插入一个叶子：** 复制每一条以 P 结尾的路径，让它指向新的节点并把深度加一，并添加自身行。
- **删除一棵子树：** 删除每一条其后代在子树之中的路径，然后删除节点。
- **移动一棵子树：** 删除把子树与它的旧祖先连接起来的路径，然后插入新父节点的祖先与子树的节点的笛卡尔积。

许多实现还在节点表上保留一个 `parent_id` 列。这样邻接表就是结构的事实来源，而闭包表是一个可以随时从它重建的派生索引。

## 结构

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

对于一棵有四条评论的树，闭包表持有九行：四个自身行，以及每一对祖先和后代各一行。评论 2 的子树是祖先为 2 的那些行（评论 2 和 3）。评论 3 的祖先是后代为 3 的那些行（评论 1、2 和 3）。这两个查询都不需要知道树有多深。

## 示例

这些表，在 PostgreSQL 中：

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

仓储在事务之内保持两张表的一致：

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

一个用于发表回复的请求处理器两次使用了闭包表：一次用于插入，一次用于找到要通知的人。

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

每一次读取都是在一个带索引的列上的连接。插入复制的路径行数与新评论的祖先数一样多，所以一条深度为 6 的回复会写入 7 行：数量很少、可以预测，并且与帖子有多大无关。

## 何时使用

- 读密集的层级结构，你经常在其中查询整棵子树和祖先链：评论帖子、商品类目、组织单元、权限继承。
- 你需要高效地支持两个方向（向上和向下）以及深度过滤。
- 你希望通过真正的外键在层级结构上实现参照完整性。
- 递归查询太慢，或者在需要它们的代码路径中不可用。
- 插入很频繁而移动很少见，或者移动只涉及小的子树。

## 何时不使用

- 小的树，或者在[邻接表](../邻接表/)之上的递归查询已经足够快的工作负载。那么额外的表就纯粹是复杂性。
- 非常深的树，并且经常移动大型子树。一次移动重写的行数与子树大小乘以祖先数量成正比。
- 你需要对整棵树进行快速的有序遍历（一个按显示顺序排列的完整嵌套菜单）。[嵌套集模型](../嵌套集模型/)或[物化路径](../物化路径/)排序起来更自然。
- 存储很紧张，而树很深：一条由 *d* 个节点组成的单链需要大约 *d* 的平方除以二个路径行。
- 结构是一个带有环的一般图。闭包表假定的是一棵树，或者最多是一个[有向无环图](https://en.wikipedia.org/wiki/Directed_acyclic_graph)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 子树和祖先查询是单一的、非递归的连接 | 额外的表，通常是节点表大小的好几倍 |
| 插入的代价只取决于新节点的深度 | 移动会重写许多路径行 |
| 外键让路径与节点保持一致 | 两张表必须保持同步；缺陷会造成无声的不一致 |
| 深度过滤（“只要孙节点”）很简单 | 兄弟节点的排序需要一个额外的列，与其他模型一样 |
| 可以自然地扩展到有多个父节点的节点（DAG） | 每一次写入都需要一个跨越两张表的事务 |

核心矛盾在于读取的简单性与维护派生数据的代价之间。闭包表是对“谁在谁之上或之下”的一个预先计算好的答案，而像每一次预先计算一样，它必须随着树的变化而保持正确。当读取频繁而移动很少见时，它显然会胜出。防止偏差的最好保护是保留一个 `parent_id` 作为事实来源，在同一个事务中（在应用程序代码或一个触发器中）维护闭包表，并有一个可以根据父引用重建它并进行比较的作业。

## 实现要点

- **总是包含自身行**（深度为 0）。它让子树查询无需特殊情况就能包含根，并让插入和移动语句能够工作。
- **为两个方向建立索引：** `(ancestor, descendant)` 上的主键服务于子树查询；`(descendant, ancestor)` 上的第二个索引服务于祖先查询。
- **存储深度。** 它只耗费一个整数，却能支持只查子节点的查询、按顺序排列的面包屑导航以及缩进。
- **串行化结构性变更，** 使用一个锁或者可串行化的事务。否则两次并发的移动可能会造成一个环或者重复的路径。
- **有疑问时从头重建。** 一个针对 `parent_id` 的递归查询可以重新生成整张闭包表；在测试中以及在一个定期的一致性检查中运行它。
- **触发器还是应用程序代码。** 触发器让每一个写入者都守规矩；应用程序代码更容易测试和阅读。选择其中一个，不要混用。
- **有向无环图需要路径计数。** 当一个节点可以有好几个父节点时，同一对节点可能通过好几条路径可达；存储一个路径计数，使删除一条边不会移除仍然可以通过另一种方式到达的节点对。

## 已知应用

- 用于 Ruby on Rails 的 `closure_tree` gem 在一个父引用之外维护着一张闭包表（它称之为层级表）。
- Kimball 风格的数据仓库使用层级桥接表，即同样的结构，在参差不齐的组织层级之上汇总事实。
- Bill Karwin 的 *SQL Antipatterns* 把一个带有闭包表的评论帖子用作它为树推荐的解决方案。
- 用于 PHP 的 Doctrine Extensions 为树实体提供了一种闭包表策略。

## 相关模式

- [邻接表](../邻接表/)：最小的模型，也是通常的事实来源；闭包表常常是从它派生出来的。
- [嵌套集模型](../嵌套集模型/)：也提供非递归的子树读取，但没有外键，并且插入代价高昂。
- [物化路径](../物化路径/)：把祖先链存储在一个字符串列中，而不是许多行中。
- [关联表映射](../关联表映射/)：在结构上，闭包表是一张节点表与它自身之间的多对多链接表。
- [索引表](../索引表/)：像一张索引表一样，它是一个为了让特定的查询变快而存在的辅助结构。
- [反规范化](../反规范化/)：闭包表是一种有纪律的、经过约束检查的反规范化形式。

## 参考文献与延伸阅读

- Bill Karwin，*SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*，Pragmatic Bookshelf，2022 年，“Naive Trees”一章，其中把闭包表作为一种解决方案来介绍。<https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Joe Celko，*Joe Celko's Trees and Hierarchies in SQL for Smarties*，第 2 版，Morgan Kaufmann，2012 年。<https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Ralph Kimball 和 Margy Ross，*The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*，第 3 版，Wiley，2013 年，关于层级桥接表。
- Vadim Tropashko，*SQL Design Patterns: Expert Guide to SQL Programming*，Rampant TechPress，2006 年。
- Wikipedia，“Transitive closure”。<https://en.wikipedia.org/wiki/Transitive_closure>
- PostgreSQL 文档，“WITH Queries (Common Table Expressions)”，关于根据父引用重建一张闭包表。<https://www.postgresql.org/docs/current/queries-with.html>
- closure_tree，Ruby gem 源代码和文档。<https://github.com/ClosureTree/closure_tree>
