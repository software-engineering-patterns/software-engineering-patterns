---
title: 软删除
slug: 软删除
category: data
kind: pattern
summary: 用一个标志或时间戳把一条记录标记为已删除，而不是移除它，使它从正常的使用中消失，但仍然可以在之后被恢复、审计或清除。
aliases:
  - 逻辑删除
  - 墓碑标记
  - Logical Delete
  - Logical Deletion
  - Tombstoning
tags:
  - persistence
  - databases
  - data-retention
  - auditing
related:
  - 时态表
  - 审计跟踪
  - 仓储
  - 事件溯源
  - 变更数据捕获
  - 双时态数据
  - 物化视图
---
# 软删除

## 概要

软删除用一次把行标记为已删除的更新取代 `DELETE`，通常是通过设置一个 `deleted_at` 时间戳。然后每一个正常的查询都会过滤掉被标记的行，所以对用户来说记录已经消失了，而数据仍然可以用于撤销、支持调查以及参照一致性。一个单独的、有意的过程会在保留规则要求数据必须被清除时真正地移除它。

## 别名

逻辑删除（logical delete、logical deletion）、墓碑标记（tombstoning）。“墓碑”也是诸如 Cassandra 之类的分布式存储为了让删除在副本之间传播而写入的相关标记的名字；参见[墓碑](https://en.wikipedia.org/wiki/Tombstone_(data_store))。那个标记是为了复制而存在的，而不是为了撤销。

## 意图

让用户和系统可以“删除”记录，而不立即并且不可逆转地销毁数据，同时让被删除的记录不出现在日常的读取之中。

## 问题

一个项目管理工具让客户可以删除项目。一个项目有任务、评论、附件和工时记录，而发票引用了那些工时记录。某个周一，一个客户的管理员删除了错误的项目，那个持有六个月工作成果的项目，并提交了一张紧急工单。使用一次硬性的 `DELETE ... CASCADE`，这些行就消失了。唯一的回退路径是把昨晚的数据库备份恢复到一个临时环境之中，提取出一个租户的行，并把它们重放到生产环境之中，同时祈祷没有任何东西引用了在此期间已被重用的标识符。这花费了一名工程师大半天的时间，而在备份和删除之间发布的评论无论如何都丢失了。

其他的压力接踵而至。财务需要发票继续指向它们所计费的工时记录，即使在一个项目被关闭之后。支持人员想要回答“谁删除了这个，在什么时候？”分析人员想要统计那些被创建、然后被放弃的项目。一次硬删除无法回答这些问题中的任何一个，因为证据正是被删除的那个东西。

## 背景与制约因素

- **错误会发生。** 用户会删除错误的东西，而一个“撤销”或者一个回收站是人们所期望的功能。
- **其他记录会引用这一条记录。** [参照完整性](https://en.wikipedia.org/wiki/Referential_integrity)和业务历史（发票、审计日志、已发货的订单）依赖于被引用的行继续存在。
- **已删除的必须看起来是已删除的。** 每一个列表、搜索、计数、唯一性规则和 API 响应都必须一致认为记录已经消失了，否则用户会看到幽灵。
- **隐私法律有时要求真正的擦除。** 诸如欧盟《通用数据保护条例》（GDPR）之类的法规赋予人们一项[被遗忘权](https://en.wikipedia.org/wiki/Right_to_be_forgotten)。永远保留“已删除”的个人数据可能是一次合规失败。
- **表和索引会增长。** 永远不会被移除的行会拖慢查询并耗费存储。
- **开发者会忘记过滤条件。** 每一个手工编写的查询都是一次泄漏已删除行的机会。

## 解决方案

给表添加一个可为空的 `deleted_at` 时间戳（常常还有 `deleted_by`）。删除一条记录会设置这些列；恢复会清除它们。所有的应用程序读取都经过一个自动添加 `deleted_at IS NULL` 的层，所以很难忘记过滤条件。唯一性约束被重写为只覆盖存活行的部分索引。一个定时的清除作业会硬删除或者匿名化那些被软删除的时间超过保留期的行。

参与者有：

- **可软删除的实体**：一张带有删除标记列的表。
- **数据访问层**：一个[仓储](../仓储/)、ORM 作用域、全局查询过滤器或者数据库视图，它默认隐藏已删除的行，并提供显式的方法来包含它们。
- **删除和恢复操作**：设置或清除标记的更新，在领域需要的地方级联到子级。
- **清除过程**：移除或匿名化过期的行，使“已删除”最终意味着已删除。

一个时间戳比一个布尔标志更好。它记录了删除发生的时间，而清除作业需要这一点，并且它不会带来任何额外的代价。

软删除只回答一个狭窄的问题：“这条记录当前是否已被删除？”它不会记录这条记录在它最后一次编辑之前的样子。如果你需要每一次变更的完整历史，就使用一个[时态表](../时态表/)或者一个[审计跟踪](../审计跟踪/)；如果你需要知道在过去的某个日期什么是真实的，以及你当时知道什么，参见[双时态数据](../双时态数据/)。软删除常常与这些模式结合使用，但它不是它们的替代品。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Active: create
    Active --> Active: update
    Active --> SoftDeleted: delete (set deleted_at)
    SoftDeleted --> Active: restore (clear deleted_at)
    SoftDeleted --> Purged: retention period elapsed
    Purged --> [*]
```

一条记录从 Active 开始。一次用户删除把它转移到 SoftDeleted，在那里它对正常的读取是不可见的，但仍然存在。在保留窗口之内，它可以被恢复。一旦窗口过去，清除过程就会移除它（或者剥离它的个人数据），只有到那时它才永远消失。

## 示例

模式使用了一个部分唯一索引，使一个已删除的项目不会阻止一个同名的新项目。这是 PostgreSQL 的语法；大多数数据库都提供了一个等价的过滤索引。

```sql
ALTER TABLE projects
  ADD COLUMN deleted_at timestamptz,
  ADD COLUMN deleted_by uuid;

CREATE UNIQUE INDEX projects_tenant_name_live
  ON projects (tenant_id, lower(name))
  WHERE deleted_at IS NULL;
```

仓储让过滤成为默认行为，而让不经过滤的读取成为一个显式的、单独命名的方法。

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

恢复只会复活那些被同一次级联删除的任务，通过共享的时间戳来识别。一个用户在一周之前单独删除的任务会留在回收站之中。

清除作业让保留策略成为现实。在这里它每晚运行，按批次进行，使它永远不会持有长时间的锁。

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

这里的硬 `DELETE` 依赖于针对任务和评论的 `ON DELETE CASCADE`。发票不应当级联：如果一个工时记录仍然被计费，那么来自 `invoice_lines` 的外键就应当阻止清除，或者清除应当匿名化项目而不是删除它。

## 何时使用

- 用户需要一个撤销、一个回收站，或者一个在数据消失之前的宽限期。
- 其他记录，尤其是财务或法律方面的记录，必须继续指向被删除的记录。
- 支持和运维人员经常需要回答“这条记录发生了什么？”
- 与读取相比，删除相对少见，所以额外的过滤条件代价很小。
- 你可以通过一个 ORM 全局过滤器、一个仓储或一个视图来集中地强制执行过滤条件。

## 何时不使用

- 数据是个人数据，并且必须应要求被擦除。仅仅软删除会保留它；你需要一个带有明确期限的清除或匿名化步骤。
- 你需要变更的完整历史，而不只是删除。一个[时态表](../时态表/)或者[事件溯源](../事件溯源/)会捕获每一个版本；软删除只捕获一个比特。
- 高频变动的表，例如会话、队列条目或购物车，在那里被删除的行的数量会远远超过存活的行。
- 许多手工编写的查询和报表工具直接读取这张表，并且无法让它们一致地进行过滤。
- [变更数据捕获](../变更数据捕获/)的下游消费者会把删除当作一次普通的更新，并继续显示这条记录。先修复它们，或者发出一个显式的删除事件。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 意外的删除可以被廉价地撤销 | 每一个查询都必须进行过滤，而一个被遗忘的过滤条件就会泄漏已删除的数据 |
| 外键和历史文档保持有效 | 唯一约束需要部分索引或者复合键 |
| 一次删除的执行者和时间被记录了下来 | 在一次清除运行之前，表和索引会不断增长 |
| 很容易添加到一个现有的模式之中 | “已删除”的数据仍然可能违反隐私义务 |
| 把回收站和宽限期作为产品功能来支持 | 级联删除和恢复变成了应用程序逻辑 |

核心矛盾在于可恢复性与“已删除”的含义之间。你保留得越多，错误就越安全，而每一个查询、约束和法规就越需要理解一个介于存在与消失之间的第三种状态。用三个习惯让这个模式保持诚实：在一个集中的地方默认隐藏已删除的行，给被软删除的行一个由清除作业强制执行的有限生命期，并且当你真正需要的是版本控制时，不要把软删除用作一个穷人的历史表。

## 实现要点

- **集中过滤条件。** Entity Framework Core 的全局查询过滤器、Laravel 的 `SoftDeletes` trait、Hibernate 的 `@SoftDelete` 以及基表之上的数据库视图，都把过滤条件保持在一个地方。优先使用它们，而不是手工编写的 `WHERE` 子句。
- **使用行级安全实现纵深防御。** 在 PostgreSQL 中，一个对应用程序角色隐藏已删除行的策略，可以捕获那些绕过 ORM 的查询。
- **为存活集合建立索引。** 带有 `WHERE deleted_at IS NULL` 的部分索引在已删除的行不断累积时仍然保持小巧和快速。
- **显式地决定级联规则。** 写下哪些子级与父级一起被删除，哪些与它一起被恢复，以及哪些会阻止删除。
- **考虑改用一张归档表。** 把被删除的行转移到一张单独的 `projects_deleted` 表中，可以让存活的表保持干净，并让意外的读取变得不可能，代价是更复杂的恢复。
- **告知下游系统。** 搜索索引、缓存和分析管道需要一个显式的“已删除”信号，否则它们会继续提供这条记录。
- **测试泄漏。** 一个软删除一条记录、然后访问每一个列表和搜索端点的集成测试，是一份廉价的保险。

## 已知应用

- Laravel 的 Eloquent ORM 提供了一个 `SoftDeletes` trait，它设置 `deleted_at` 并自动过滤查询。
- Entity Framework Core 把软删除记录为全局查询过滤器的一个主要用途。
- Hibernate ORM 6.4 添加了一个 `@SoftDelete` 注解。
- Ruby on Rails 应用程序通常使用 `discard` 或 `paranoia` gem。
- 许多软件即服务产品，包括电子邮件客户端和文件存储服务，把软删除作为一个在固定天数之后清空的回收站文件夹暴露给用户。

## 相关模式

- [时态表](../时态表/)：保留每一行的每一个过去的版本，这把删除作为变更的一种情况涵盖在内。
- [审计跟踪](../审计跟踪/)：记录谁在什么时候做了什么，包括删除，而不让已删除的行保持可查询。
- [双时态数据](../双时态数据/)：区分一个事实何时为真与它何时被记录，这是一个比删除标记丰富得多的模型。
- [仓储](../仓储/)：应用默认过滤条件的自然位置。
- [事件溯源](../事件溯源/)：把删除建模为又一个事件，所以永远不会从日志中移除任何东西。
- [变更数据捕获](../变更数据捕获/)：必须被告知对 `deleted_at` 的一次更新是一次逻辑删除。
- [物化视图](../物化视图/)：一个只针对存活行的视图是为读者强制执行过滤条件的一种方式。

## 参考文献与延伸阅读

- Brandur Leach，“Soft Deletion Probably Isn't Worth It”，brandur.org，2022 年。一篇带有具体替代方案的批判性文章。<https://brandur.org/soft-deletion>
- Microsoft，“Global Query Filters”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/querying/filters>
- Laravel 文档，“Eloquent: Getting Started”，“Soft Deleting”一节。<https://laravel.com/docs/eloquent#soft-deleting>
- Hibernate ORM 6.4 用户指南，“Soft Delete”。<https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Ruby on Rails 的 discard gem，README。<https://github.com/jhawthorn/discard>
- Wikipedia，“Tombstone (data store)”。<https://en.wikipedia.org/wiki/Tombstone_(data_store)>
- Wikipedia，“Right to be forgotten”。<https://en.wikipedia.org/wiki/Right_to_be_forgotten>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。关于通常存放过滤条件的仓储和数据映射层的背景知识。
