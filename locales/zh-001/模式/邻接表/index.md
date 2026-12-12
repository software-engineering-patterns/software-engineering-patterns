---
title: 邻接表
slug: 邻接表
category: data
kind: pattern
summary: 通过给每一行一个指向其父行的外键，把一棵树存储在一张关系型表中，并使用递归查询来遍历它。
aliases:
  - 父引用
  - 父子表
  - 自引用表
  - Parent reference
  - Parent-child table
  - Self-referencing table
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - 闭包表
  - 嵌套集模型
  - 物化路径
  - 组合模式
  - 物化视图
  - 反规范化
---
# 邻接表

## 概要

邻接表把一个层级结构存储在一张表中，其中每一行都持有一个对其父行的引用。它是把一棵树放进一个关系型数据库的最简单、最规范化的方式：插入和移动只触及一行，而数据库可以用一个外键来强制执行父链接。读取一整棵子树或者到根的路径需要一个递归查询，而如今每一个主流的 SQL 数据库都支持它。

## 别名

父引用（parent reference）、父子表（parent-child table）、自引用表（self-referencing table）。Bill Karwin 的 *SQL Antipatterns* 把粗心的版本称为“Naive Trees”（幼稚的树）：一个用固定数量的自连接进行查询的邻接表。这个名字借用自图论，在那里一个[邻接表](https://en.wikipedia.org/wiki/Adjacency_list)是一种列出每一个顶点的邻居的内存结构；而这个数据库模式改为列出每一个节点的单一父节点。

## 意图

用每个节点一行、每行一个父引用来表示一棵[树](https://en.wikipedia.org/wiki/Tree_(data_structure))，使结构易于修改，并且不可能被陈旧的派生数据所破坏，并依靠递归查询来回答关于祖先和后代的问题。

## 问题

你正在构建一个人力资源系统。每一位员工都有一位经理，首席执行官除外。人员经理希望看到他们的整条汇报线，而不仅仅是直接下属。薪资部门需要每一位副总裁之下的总薪资成本。员工资料页显示一条从该员工向上到首席执行官的面包屑导航。重组每个季度都会发生：整个团队会被移到一位新的总监之下。

你可以添加一个 `manager_id` 列，然后就此了事。然后有人把“所有下属”查询写成了三次自连接，因为组织架构图如今有三层深，而在第四层出现的那一天，它会悄无声息地漏掉一些人。另一个人把整张表读入内存，在应用程序代码中遍历它，这对 200 名员工是可行的，对 200,000 名员工就会失败。与此同时，一个重组脚本把一位总监的经理设置为这位总监自己的一名下属，造成了一个环，而递归的报表生成器陷入了无限循环。

你需要一种易于修改的树表示，以及一种可靠的、能查询任意深度的方式。

## 背景与制约因素

- **写入应当廉价而安全。** 重组、新员工入职和离职都不应当需要重写表的大部分内容。
- **读取需要任意的深度。** 子树和到根的路径可以是任意深度，而深度会随着时间而变化。
- **完整性很重要。** 每一个父节点都应当存在，应当有一个根（或者一个已知的根集合），并且绝不能有环。
- **规范化。** 存储派生数据（路径、祖先列表、区间编号）可以加速读取，但可能会失去同步。
- **数据库的能力各不相同。** 递归公用表表达式是标准 SQL（SQL:1999），并在 PostgreSQL、SQL Server、Oracle、SQLite 和 MySQL 8 中可用，但较老的系统和一些 ORM 会让它们使用起来很笨拙。
- **树的大小和形状。** 一棵又深又大的树会让递归查询比一棵又浅又小的树代价更高。

## 解决方案

给表一个可空的自引用外键 `parent_id`，它指向节点的父节点。根节点的父节点为空值。为 `parent_id` 建立索引，使“X 的子节点”是一次索引查找。

按如下方式回答问题：

- **一个节点的子节点：** `WHERE parent_id = $1`。
- **一个节点的父节点：** 读取那一行。
- **整棵子树：** 一个[递归公用表表达式](https://en.wikipedia.org/wiki/Hierarchical_and_recursive_queries_in_SQL)，它从节点开始，反复地把子节点连接到结果之上。
- **到根的路径：** 同样的递归，方向相反，向上沿着 `parent_id` 前进。
- **移动一棵子树：** 在检查了新的父节点不在被移动的子树之内之后，更新一行的 `parent_id`。
- **删除：** 决定子节点是与该节点一起被删除（`ON DELETE CASCADE`）、被重新挂接到祖父节点，还是阻止删除（`ON DELETE RESTRICT`）。

参与者有带有其父引用的**节点表**、保持它一致的**外键和约束**，以及遍历它的**递归查询**（或者，在少数几个数据库中，诸如 Oracle 的 `CONNECT BY` 之类的专有语法）。

## 结构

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

每一行只存储它的父节点。右边的树是由那些引用隐含表示的。要列出 Lee 的组织，一个递归查询从 Lee（id 2）开始，找到父节点为 2 的行（Ari），然后是父节点为 4 的行（Kim），并在某一步什么也没找到时停止。要构建 Kim 的面包屑导航，查询从 Kim 开始，沿着父引用向上直到 Dana。

## 示例

这张表，在 PostgreSQL 中：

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

一个小的 TypeScript 仓储封装了递归查询，防止移动造成环，并把扁平的结果组装成供 UI 使用的嵌套结构。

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

在一次重组中使用它：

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

数据团队的移动只重写了一行。如果使用[嵌套集模型](../嵌套集模型/)，它会对表的一大部分重新编号；如果使用[闭包表](../闭包表/)，它会为每一对受影响的祖先和后代删除并插入一行。这就是邻接表的优势，而递归查询是它的代价。

## 何时使用

- 层级结构经常变化：组织架构图、文件夹树、评论线程、项目任务分解。
- 你想要最简单的正确表示，由一个普通的外键来强制执行，没有需要保持同步的派生数据。
- 你的数据库支持递归公用表表达式，而树的大小适中，或者查询通常被限定在一棵子树之内。
- 大多数查询是关于直接的子节点或父节点的，例如一次一层地延迟展开一个树视图。
- 你刚刚起步，还不知道你的读取模式。邻接表以后很容易迁移到其他模型，因为它们都可以从它派生出来。

## 何时不使用

- 在巨大的树上不断地请求大型子树的读密集型工作负载，在那里递归查询会成为一个瓶颈。考虑[闭包表](../闭包表/)、[物化路径](../物化路径/)或[嵌套集模型](../嵌套集模型/)。
- 你的数据库或 ORM 无法运行递归查询，而你最终会从应用程序代码中为每一层发出一个查询。
- 一个节点可以有好几个父节点，例如一份物料清单，其中一个零件出现在许多组件之中。那是一个[有向无环图](https://en.wikipedia.org/wiki/Directed_acyclic_graph)，它需要一张单独的边表（一个[关联表映射](../关联表映射/)），而不是一个单一的父列。
- 你需要在一个无法递归的搜索索引或键值存储之内查询祖先关系。改为把路径反规范化到文档之中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 最简单的模式：一列和一个外键 | 子树和祖先查询需要递归 |
| 移动和插入只修改单独一行 | 深的或大的子树会让递归查询代价高昂 |
| 参照完整性由数据库强制执行 | 外键无法防止环；应用程序必须进行检查 |
| 没有可能失去同步的派生数据 | 子树之上的聚合（计数、求和）在每一次请求时都要重新计算 |
| 其他所有的树模型都可以从它派生出来 | 使用固定自连接的幼稚实现会在新的深度上悄无声息地出错 |

核心矛盾在于写入的简单性与读取的代价之间。邻接表存储的是最少的信息，所以每一次变更都很廉价，也没有任何东西会失去同步，但每一个涉及多于一层的问题都必须在查询时重新发现结构。有了递归查询，这个代价通常是可以接受的：一个在父列上有索引的、针对几千行的递归查询会在几毫秒之内完成。当它不再可以接受时，把邻接表保留为事实来源，并为热点读取增加一个派生结构（一张由触发器维护的闭包表、一个缓存的路径，或者一个[物化视图](../物化视图/)），而不是替换它。

## 实现要点

- **为父列建立索引。** 没有它，每一个递归步骤都会扫描整张表。
- **显式地防止环。** 一个 `CHECK` 可以阻止一行成为它自己的父节点，但更长的环需要示例中所展示的祖先检查，并且要在一个带有锁（或者可串行化隔离）的事务中完成，使并发的移动不会组合成一个循环。
- **保护递归查询。** PostgreSQL 14 及更高版本在递归查询上支持一个 `CYCLE` 子句；在其他地方，在一个数组中跟踪访问过的路径，或者增加一个深度限制，使损坏的数据不会导致无限循环。
- **有意地对兄弟节点排序。** 如果显示顺序很重要，就增加一个 `position` 列；仅凭父引用是没有顺序的。
- **决定删除的语义。** 级联删除可能会意外地移除整个部门。对于业务数据，`RESTRICT` 加上一个显式的“重新分配下属”步骤通常更安全。
- **一个根还是多个根。** 如果单一的根是领域的一条规则，那么一个诸如 `CREATE UNIQUE INDEX one_root ON employee ((manager_id IS NULL)) WHERE manager_id IS NULL` 之类的唯一表达式索引可以强制执行它。
- **用又深又宽的树进行测试，** 包括一棵被移动的子树，以及一次企图造成环的操作。

## 已知应用

- PostgreSQL、SQL Server、Oracle、SQLite 和 MySQL 8 都支持递归公用表表达式，并且它们的文档都使用父引用表作为标准示例。
- Oracle Database 几十年来一直支持用 `CONNECT BY` 对父引用表进行层级查询。
- django-treebeard 在物化路径和嵌套集之外还提供了一个邻接表实现，所以可以在一个库中比较这些权衡。
- 文件系统用父引用来建模目录，而 Unix 的 `..` 条目实际上就是一个指向父目录的指针。

## 相关模式

- [闭包表](../闭包表/)：存储每一对祖先和后代，以存储和写入的代价换取快速的读取；常常与一个邻接表一起维护。
- [嵌套集模型](../嵌套集模型/)：把树编码为嵌套的区间，以获得快速的子树读取和缓慢的写入，这是相反的平衡。
- [物化路径](../物化路径/)：把每一个节点的完整路径存储为一个字符串，以适中的写入代价提供快速的前缀查询。
- [组合模式](../组合模式/)：面向对象的对应物；邻接表是持久化一个组合结构的常见方式。
- [物化视图](../物化视图/)：可以缓存诸如子树总计之类的代价高昂的递归聚合。
- [反规范化](../反规范化/)：邻接表的每一个读取更快的替代方案背后的一般做法。

## 参考文献与延伸阅读

- Joe Celko，*Joe Celko's Trees and Hierarchies in SQL for Smarties*，第 2 版，Morgan Kaufmann，2012 年。<https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Bill Karwin，*SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*，Pragmatic Bookshelf，2022 年，“Naive Trees”一章。<https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- PostgreSQL 文档，“WITH Queries (Common Table Expressions)”。<https://www.postgresql.org/docs/current/queries-with.html>
- Microsoft，“Hierarchical data (SQL Server)”，SQL Server 文档。<https://learn.microsoft.com/en-us/sql/relational-databases/hierarchical-data-sql-server>
- Wikipedia，“Hierarchical and recursive queries in SQL”。<https://en.wikipedia.org/wiki/Hierarchical_and_recursive_queries_in_SQL>
- Vadim Tropashko，*SQL Design Patterns: Expert Guide to SQL Programming*，Rampant TechPress，2006 年。
- django-treebeard 文档。<https://django-treebeard.readthedocs.io/>
