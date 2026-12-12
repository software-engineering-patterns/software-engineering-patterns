---
title: 物化路径
slug: 物化路径
category: data
kind: pattern
summary: 把每一个树节点的完整祖先链存储为一个字符串列，使子树和祖先查询变成简单的前缀匹配。
aliases:
  - 路径枚举
  - 血统列
  - Path Enumeration
  - Lineage Column
tags:
  - hierarchical-data
  - sql
  - trees
  - schema-design
related:
  - 邻接表
  - 闭包表
  - 嵌套集模型
  - 反规范化
  - 索引表
  - 物化视图
---
# 物化路径

## 概要

物化路径在一棵树的每一行上存储从根向下到那一行的键序列，例如 `/1/4/9/`。找到一个节点的每一个后代变成了在那一列上的一次前缀匹配，而找到每一个祖先只是拆分字符串的问题。它是把一棵树放进一张关系型表中的四种经典方式之一，也是最常在简单性与查询能力之间找到最佳平衡点的那一种。

## 别名

路径枚举（Path Enumeration，Bill Karwin 在 *SQL Antipatterns* 中使用的名字）、血统列（lineage column）、路径列（path column）。PostgreSQL 的 `ltree` 扩展是同一个思想的一个内置实现。

## 意图

通过把每一个节点在树中的位置直接记录在节点之上，让常见的层级查询（整棵子树、所有祖先、深度、面包屑导航）可以用一个带索引的查询来回答，而无需递归。

## 问题

你负责一家网上商店的商品目录。类目是嵌套的：电子产品包含音频，音频包含耳机，耳机包含无线和有线。市场部门随时都会添加新的层级，所以深度并不固定。

第一个模式是显而易见的那个：一张带有 `parent_id` 列的 `categories` 表，即[邻接表](../邻接表/)。它易于插入，也易于理解。然后商品列表页需要“音频中的所有商品，包括任意深度的每一个子类目”。每一个商品页面顶部的面包屑导航需要“电子产品 > 音频 > 耳机 > 无线”。搜索分面需要“每一个顶级类目之下有多少商品”。

只有 `parent_id`，其中每一项要么需要在应用程序代码中进行一次循环（每层一个查询，即经典的“N+1 查询”形态），要么需要一个递归公用表表达式。递归 CTE 是可行的，但它们很难建立良好的索引、难以阅读、在不同的数据库之间表现不同，并且会在每一次页面浏览时针对可能每周只变化两次的数据运行。列出音频商品的页面现在的代价是一个扁平列表的十倍，而且这个代价会随着树的深度而增长。

你想要的是一种方式，能像询问“类目为 4 的所有东西”一样廉价地询问“音频之下的所有东西”。

## 背景与制约因素

- **读取的数量远远超过写入。** 类目树、组织架构图、文件夹结构和嵌套评论在每一次请求时都会被读取，而很少被重组。
- **深度是无界的。** 你不能每一层增加一列。
- **子树查询占主导地位。** “X 之下的一切”和“到 X 的路径”是最常被问到的两个问题。
- **参照完整性很重要。** 一个普通的 `parent_id` 外键让数据库可以保证每一个父节点都存在。反规范化的编码放弃了其中的一部分。
- **移动会发生。** 总会有人把耳机从音频移到配件之下，而整棵子树都必须跟随过去。
- **索引就是预算。** 无论你选择什么编码，它都必须把热点查询变成索引范围扫描，否则它什么也换不来。

## 解决方案

给每一行增加一个 `path` 列。它的值是从根到这一行自身的键列表，用一个分隔符连接起来，并且按照约定用分隔符包裹起来，使每一条路径都以一个分隔符开始和结束：电子产品是 `/1/`，音频是 `/1/4/`，耳机是 `/1/4/9/`。

各种操作都源自这种编码：

- **插入一个子节点**：读取父节点的路径，并附加新节点的键。
- **X 的后代**：每一个其路径以 X 的路径开头的行。有了末尾的分隔符，`/1/4/` 就不会意外地匹配 `/1/40/`。
- **X 的祖先**：把 X 的路径拆分为它的键，并按主键获取它们，或者请求每一个其路径是 X 的路径的前缀的行。
- **深度**：计算分隔符的数量。
- **移动一棵子树**：一条 `UPDATE`，在每一个以旧前缀开头的行上把它替换为新前缀。
- **深度优先排序**：按路径排序，前提是键作为字符串能够正确排序（把它们填充到一个固定的宽度）。

参与者有：

- **节点表**：树的行，每一行都有它自己的键、一条路径，并且通常还一并保留一个 `parent_id`，用于完整性和便利性。
- **路径列**：[反规范化](../反规范化/)血统，建立了索引，使前缀搜索变成范围扫描。
- **树服务**：唯一被允许写入路径的代码，使插入和移动让每一条路径都保持一致。

## 结构

```mermaid
flowchart TD
    E["Electronics<br/>path /1/"] --> A["Audio<br/>path /1/4/"]
    E --> C["Cameras<br/>path /1/5/"]
    A --> H["Headphones<br/>path /1/4/9/"]
    A --> S["Speakers<br/>path /1/4/12/"]
    H --> W["Wireless<br/>path /1/4/9/20/"]
    H --> D["Wired<br/>path /1/4/9/21/"]
```

每一个节点都携带着它的整个血统。音频的子树恰好是那些其路径以 `/1/4/` 开头的行的集合：音频本身、耳机、音箱、无线和有线。有线的面包屑导航就是从左到右读取的它的路径：1、4、9、21。没有任何查询需要访问中间节点来回答这两个问题。

## 示例

下面的服务使用 `pg` 驱动在 PostgreSQL 中保存一棵类目树。表保留 `parent_id` 用于完整性，保留 `path` 用于查询。`text_pattern_ops` 运算符类让 `LIKE 'prefix%'` 无论排序规则如何都能使用 B 树索引。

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

在一个商品列表端点中使用它看起来像这样：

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

三个细节支撑着这个设计。末尾的斜杠让前缀保持无歧义。在被读取的行上使用 `FOR UPDATE` 会串行化对同一棵子树的并发移动。而 `move` 中的防护拒绝让一个节点成为它自己的祖先，这是仅靠路径列无法防止的。

## 何时使用

- 被读取的频率远远高于被重组的频率的层级结构：商品类目、文件夹树、组织架构图、地理区域、嵌套评论。
- 热点查询是“X 之下的一切”和“到 X 的路径”，而你希望它们是单一的索引扫描。
- 树的深度是无界的，但实际上不大（几十层，而不是几千层）。
- 你在一个诸如 MongoDB 之类的文档存储上，在那里递归连接很笨拙或者不存在，而一个字符串前缀查询很廉价。
- 你想要一个人类可读的血统，用于调试、日志或 URL slug。

## 何时不使用

- 树不断地被重组。每一次移动都会重写被移动的子树中的每一行；[闭包表](../闭包表/)或者普通的[邻接表](../邻接表/)能更好地处理频繁的变动。
- 你需要每一个祖先链接上严格的参照完整性。数据库无法检查 `/1/4/9/` 指向的是真实存在的行；闭包表可以。
- 图不是一棵树。一个有两个父节点的节点（一个属于两个类目的商品、一个有两位经理的人）需要一张单独的关联表，而不是两条路径。
- 你的查询大多是“X 的直接子节点”。一个带索引的 `parent_id` 同样能很好地回答它，而无需额外的机制。
- 数据库已经提供了良好的递归查询，而树很小。一个针对几百行的递归 CTE 已经足够快，并能让模式保持规范化。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 子树和祖先查询是单一的、可以建立索引的查询 | 路径是反规范化的；数据库无法强制保证它们的正确性 |
| 易于理解，也易于用肉眼检查 | 移动一棵子树会重写其中的每一行 |
| 深度、面包屑导航和深度优先顺序几乎是免费得到的 | 路径长度随着深度增长；有些数据库限制了带索引的字符串的长度 |
| 在 SQL 和文档存储中同样可行 | 按字符串排序的顺序需要用零填充的键才能与数值顺序相符 |
| 插入只触及新的那一行 | 并发的移动需要加锁，以避免前缀被破坏 |

核心矛盾在于读取速度与写入完整性之间。路径列是对“这个节点在哪里？”的一个缓存的答案，而像每一个缓存一样，如果除了树服务之外的任何东西写入了它，它就可能会变得陈旧。接受这一点的方式是：让每一次写入都经过同一条代码路径，保留 `parent_id` 作为规范化的事实来源，并增加一个定期的一致性检查，它根据 `parent_id` 重新计算路径并报告偏差。

## 实现要点

- **有意地在四种层级模型之间做出选择。** [邻接表](../邻接表/)最简单，对于写入最好。[嵌套集模型](../嵌套集模型/)提供非常快速的子树读取，但会让每一次插入都对树的一大部分重新编号。[闭包表](../闭包表/)把每一对祖先和后代存储在一张单独的表中，以最坏情况下平方级的存储为代价提供完整性和灵活性。物化路径位于它们之间：插入廉价，读取廉价，移动的代价适中。
- **当你有原生类型时就使用它。** PostgreSQL 的 `ltree` 存储诸如 `Electronics.Audio.Headphones` 之类的标签，支持 GiST 索引，并有祖先（`@>`）和后代（`<@`）运算符。SQL Server 的 `hierarchyid` 类型是一种紧凑的二进制物化路径，带有诸如 `IsDescendantOf` 之类的内置方法。
- **使用稳定的键，而不是名称。** 一条由显示名称构建的路径会在有人第一次重命名一个类目时出错。代理键永远不会改变。
- **为排序进行填充。** 如果你需要 `ORDER BY path` 产生兄弟节点的顺序，就存储固定宽度的片段（`/0001/0004/`），或者每一层一个排序键。
- **转义通配符。** 如果片段可能包含 `%` 或 `_`，在构建一个 `LIKE` 模式之前转义它们。数值键可以完全避免这个问题。
- **注意排序规则。** 有些排序规则会忽略标点符号，或者不按字节进行比较，这会破坏前缀范围扫描；使用一个二进制或 C 排序规则，或者一个诸如 `text_pattern_ops` 之类的运算符类。
- **最严格地测试移动路径。** 随机地创建和移动节点，然后根据 `parent_id` 重新计算每一条路径并进行比较的基于属性的测试，几乎可以捕获每一个缺陷。

## 已知应用

- PostgreSQL 的 `ltree` 扩展实现了带有专门的运算符和索引支持的、带标签的物化路径。
- SQL Server 的 `hierarchyid` 数据类型以一种紧凑的二进制形式编码一个节点从根开始的位置。
- MongoDB 的数据建模文档把物化路径描述为它的树模式之一。
- Django Treebeard 在嵌套集和邻接表实现之外还提供了一种物化路径树（`MP_Node`）。
- 文件系统在 API 层面上展现了同样的思想：一个文件的绝对路径就是它的物化血统。

## 相关模式

- [邻接表](../邻接表/)：规范化的基线；把它的 `parent_id` 保留在路径旁边，作为事实来源。
- [闭包表](../闭包表/)：把每一个祖先关系存储为它自己的一行，以存储为代价换取完整性和廉价的移动。
- [嵌套集模型](../嵌套集模型/)：把树编码为左数字和右数字；对于某些读取更快，对于插入则糟糕得多。
- [反规范化](../反规范化/)：这个模式应用于层级结构的一般技术。
- [索引表](../索引表/)：在主数据旁边增加一个针对查询形态的辅助结构的另一种方式。
- [物化视图](../物化视图/)：在视图层面而不是按行预先计算查询结果。

## 参考文献与延伸阅读

- Joe Celko，*Joe Celko's Trees and Hierarchies in SQL for Smarties*，第 2 版，Morgan Kaufmann，2012 年。关于 SQL 中树编码的标准综述，包括路径枚举。
- Bill Karwin，*SQL Antipatterns: Avoiding the Pitfalls of Database Programming*，Pragmatic Bookshelf，2010 年，“Naive Trees”一章。比较了邻接表、路径枚举、嵌套集和闭包表。
- PostgreSQL 文档，“ltree: hierarchical tree-like data type”。<https://www.postgresql.org/docs/current/ltree.html>
- Microsoft，“Hierarchical data (SQL Server)”，SQL Server 文档。<https://learn.microsoft.com/en-us/sql/relational-databases/hierarchical-data-sql-server>
- MongoDB 文档，“Model Tree Structures with Materialized Paths”。<https://www.mongodb.com/docs/manual/tutorial/model-tree-structures-with-materialized-paths/>
- Wikipedia，“Tree (abstract data type)”。<https://en.wikipedia.org/wiki/Tree_(abstract_data_type)>
