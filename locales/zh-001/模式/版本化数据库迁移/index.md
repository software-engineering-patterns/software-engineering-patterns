---
title: 版本化数据库迁移
slug: 版本化数据库迁移
category: data
kind: pattern
summary: 通过一个有序的、不可变的、编了号的变更脚本序列来演进一个数据库模式，并在数据库中用一张表记录哪些脚本已经被应用。
aliases:
  - 模式迁移
  - 基于迁移的模式管理
  - 变更脚本
  - Schema Migrations
  - Migration-Based Schema Management
  - Change Scripts
tags:
  - schema-evolution
  - continuous-delivery
  - devops
  - version-control
related:
  - 扩展与收缩
  - 部署流水线
  - 基础设施即代码
  - 持续交付
  - 滚动部署
  - 一次构建-多次部署
  - 每服务一个数据库
---
# 版本化数据库迁移

## 概要

版本化数据库迁移把每一次模式变更都视为一个带有唯一的、有序的版本号的小脚本，与应用程序代码一起保存在版本控制之中。一个迁移运行器把磁盘上的脚本与数据库之内的一张历史表进行比较，并按顺序恰好应用那些缺失的脚本。结果是，从笔记本电脑到生产环境的每一个环境，都会通过重放同样的步骤达到同样的模式。

## 别名

模式迁移（schema migrations）、基于迁移的（与基于状态的相对）模式管理、变更脚本（change scripts）、编号迁移（numbered migrations）。工具的名称已经变成了通用术语：“Rails 迁移”、“Flyway 迁移”、“Liquibase 变更集”。

## 意图

通过把每一次变更都记录为一个不可变的、有序的、自动应用的步骤，让数据库模式像应用程序代码一样可重现、可审查、可部署。

## 问题

你的团队运行着一个由 PostgreSQL 支持的订单管理服务，有四个环境：每一位开发者的笔记本电脑、一个共享的测试数据库、预发布环境和生产环境。模式变更是手工进行的。一位开发者用一个 SQL 客户端在预发布环境中添加了一个索引，在拉取请求中提到了它，然后应该有人在发布期间在生产环境中运行同样的语句。

几个月之内：

- 生产环境有一个预发布环境所没有的索引，所以一个在生产环境中很快的查询在预发布环境中超时了，而没有人能够重现一份性能报告。
- 一列在预发布环境中被重命名了，但在生产环境中没有；发布在下午 6 点失败，报错“列不存在”。
- 一位新开发者的本地数据库是根据一份三个月前的 `schema.sql` 转储构建的，一半的测试都失败了。
- 没有人能说出上个季度的发布上线时模式是什么样子的，所以针对那个版本的一份缺陷报告无法被调查。

应用程序代码有历史、审查和自动化部署。而代码完全依赖的模式却一样都没有。这正是[模式迁移](https://en.wikipedia.org/wiki/Schema_migration)工具被构建出来要解决的问题。

## 背景与制约因素

- **模式和代码必须匹配。** 每一个应用程序版本都期望一个特定的模式版本。
- **数据必须存活下来。** 与代码不同，你无法从头重新部署一个数据库；变更必须就地转换现有的数据。
- **环境会产生偏差。** 任何一个手工步骤最终都会在某个地方被跳过、被重复，或者以不同的方式完成。
- **变更需要审查。** 一次模式变更可能会锁住一张表或丢失数据；它应当受到与代码相同的审视。
- **多位开发者会并发地修改模式。** 他们的变更必须以一种确定的顺序合并和应用。
- **部署是自动化的。** 一个[部署流水线](../部署流水线/)应当能够在没有人工参与的情况下把任何数据库带到所需的版本。

## 解决方案

在应用程序仓库中保留一个迁移脚本目录。每一个脚本都有一个版本（一个序列号或时间戳）、一段简短的描述，以及变更本身：DDL、数据修复，或者两者兼有。在每一个数据库之内，保留一张历史表，它记录哪些版本已经被应用、何时被应用，以及带有什么校验和。

一个在部署时被调用的迁移运行器会执行以下操作：

1. 获取一个锁，使同一时间只有一个运行器在数据库上工作。
2. 如果历史表不存在，就创建它。
3. 读取已应用的版本，并验证它们在磁盘上的脚本没有被修改（校验和匹配）。一个被编辑过的、已经应用了的迁移是一个错误。
4. 按版本顺序应用每一个待处理的迁移，理想情况下每一个都在它自己的事务中，并在同一个事务中把它记录在历史表中。
5. 释放锁并报告新的版本。

有三条规则让这一切得以工作：迁移一旦在任何共享的地方被应用，就是**不可变的**（用一个新的迁移来修复错误）；它们是**有序的**（顺序由版本决定，而不是文件时间戳或合并顺序）；它们是**自动的**（没有任何环境是手工修改的）。

参与者有：

- **迁移脚本**：带版本的、不可变的变更步骤。
- **历史表**：数据库自己对其版本的记录。
- **迁移运行器**：应用待处理的脚本并验证历史。
- **部署流水线**：在发布需要新模式的代码之前（或者作为其一部分）运行运行器。

这个模式关注的是机制：变更如何被一致地应用。它并不决定如何安排一次破坏性变更的顺序，使旧的和新的代码可以共存。那是[扩展与收缩](../扩展与收缩/)，它为它的每一个步骤使用版本化迁移。

## 结构

```mermaid
flowchart LR
    Repo["Repository<br/>V001__create_orders.sql<br/>V002__add_status.sql<br/>V003__index_customer.sql"] --> Runner["Migration runner"]
    Runner -->|"1. lock and read history"| History[("schema_migrations<br/>V001, V002")]
    Runner -->|"2. apply V003 in a transaction"| DB[("Application schema")]
    Runner -->|"3. record V003 and checksum"| History
    Pipeline["Deployment pipeline"] --> Runner
    Pipeline --> App["Deploy application version"]
```

流水线用来自正在部署的构建的脚本调用运行器。运行器读取历史表，发现 V003 缺失，应用它，并记录它。针对一个全新的数据库运行，同样的运行器会应用全部三个；立即再次运行，它什么也不做。这个特性，即同样的命令无论在哪里运行都产生同样的结果，正是让各个环境趋于一致的原因。

## 示例

真实的项目通常使用一个成熟的工具，但核心部分足够小，可以完整地展示出来。这个运行器读取命名类似于 `V003__index_orders_by_customer.sql` 的 `.sql` 文件，用一个 PostgreSQL 咨询锁防止并发运行，并且如果一个已应用的迁移被编辑过，就拒绝继续进行。

```typescript
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

interface Migration {
  version: number;
  description: string;
  sql: string;
  checksum: string;
}

const FILE_PATTERN = /^V(\d+)__([a-z0-9_]+)\.sql$/;
const LOCK_KEY = 72_340_001; // any constant shared by all runners of this app

export async function loadMigrations(dir: string): Promise<Migration[]> {
  const files = (await readdir(dir)).filter((f) => FILE_PATTERN.test(f));
  const migrations = await Promise.all(files.map(async (file) => {
    const [, version, description] = FILE_PATTERN.exec(file)!;
    const sql = await readFile(path.join(dir, file), "utf8");
    return {
      version: Number(version),
      description: description.replaceAll("_", " "),
      sql,
      checksum: createHash("sha256").update(sql).digest("hex"),
    };
  }));
  migrations.sort((a, b) => a.version - b.version);
  for (let i = 1; i < migrations.length; i++) {
    if (migrations[i].version === migrations[i - 1].version) {
      throw new Error(`Duplicate migration version ${migrations[i].version}`);
    }
  }
  return migrations;
}

export async function migrate(pool: pg.Pool, migrations: Migration[]): Promise<number[]> {
  const client = await pool.connect();
  const applied: number[] = [];
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version     integer PRIMARY KEY,
      description text NOT NULL,
      checksum    text NOT NULL,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )`);

    const { rows } = await client.query<{ version: number; checksum: string }>(
      "SELECT version, checksum FROM schema_migrations ORDER BY version",
    );
    const history = new Map(rows.map((r) => [r.version, r.checksum]));
    const onDisk = new Map(migrations.map((m) => [m.version, m]));

    for (const [version, checksum] of history) {
      const m = onDisk.get(version);
      if (!m) throw new Error(`Applied migration V${version} is missing from disk`);
      if (m.checksum !== checksum) throw new Error(`Migration V${version} was edited after it was applied`);
    }

    const latestApplied = Math.max(0, ...history.keys());
    for (const m of migrations) {
      if (history.has(m.version)) continue;
      if (m.version < latestApplied) {
        throw new Error(`V${m.version} is older than applied V${latestApplied}; renumber it`);
      }
      await client.query("BEGIN");
      try {
        await client.query(m.sql);
        await client.query(
          "INSERT INTO schema_migrations (version, description, checksum) VALUES ($1, $2, $3)",
          [m.version, m.description, m.checksum],
        );
        await client.query("COMMIT");
        applied.push(m.version);
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(`Migration V${m.version} (${m.description}) failed`, { cause: error });
      }
    }
    return applied;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => undefined);
    client.release();
  }
}
```

部署步骤在新的应用程序版本开始接收流量之前运行它：

```typescript
// scripts/migrate.ts, run by the deployment pipeline
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const migrations = await loadMigrations(new URL("../migrations", import.meta.url).pathname);
  const applied = await migrate(pool, migrations);
  console.log(applied.length ? `Applied: ${applied.map((v) => `V${v}`).join(", ")}` : "Schema is up to date");
} finally {
  await pool.end();
}
```

一个迁移文件本身就是审查者在拉取请求中阅读的普通 SQL。`V003__index_orders_by_customer.sql` 只包含一条语句，`CREATE INDEX orders_customer_id_created_at_idx ON orders (customer_id, created_at DESC);`，没有别的东西：没有条件判断，没有环境检查，没有会掩盖偏差的“if not exists”防护。

运行器中的三个决策比其余的更重要。校验和检查把“有人编辑了历史”从一种无声的分歧变成了一次响亮的失败。乱序检查会捕获两个都选择了 V003 的分支，或者一个在更晚的版本发布之后才合并的分支（有些工具允许把乱序应用作为一个选项；这是一个有意的选择，而不是一个默认值）。而在与变更相同的事务中记录版本，意味着在诸如 PostgreSQL 之类带有事务性 DDL 的数据库上，一次崩溃无法让一个迁移处于只记录了一半的状态。在 MySQL 上，大多数 DDL 会隐式提交，所以让每一个迁移只有一条语句，使一次失败易于诊断。

## 何时使用

- 任何带有一个关系型模式、存活时间比一个原型更长并在多于一个环境中运行的应用程序。
- 实践[持续交付](../持续交付/)的团队，在那里流水线必须在没有人工步骤的情况下部署模式变更。
- 好几位开发者并行地修改模式，并需要他们的变更以确定的方式合并和排序。
- 你需要一条关于每一次模式变更何时到达每一个环境的审计跟踪。
- 参考数据（国家代码、订单状态）必须在每一个环境中都完全相同。

## 何时不使用

- 一次性的或纯粹派生的数据库（缓存、搜索索引、根据一个来源重建的报表副本）；重建它们，而不是迁移它们。
- 应用程序已经能够容忍旧的文档形态的无模式存储；数据迁移可能仍然有用，但一份完整的模式历史增加不了多少价值。考虑使用[容错读取者](../容错读取者/)在读取时进行延迟的升级。
- 当你的团队强烈偏好声明式的、基于状态的管理时：你描述期望的模式，而一个工具计算差异。这种方法很适合某些团队，尽管转换数据的变更仍然需要手写的步骤。
- 作为一种让破坏性变更本身变得安全的方式。一个删除一列的迁移仍然会破坏正在运行的版本；为此你需要[扩展与收缩](../扩展与收缩/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个环境都通过同样的步骤趋于同样的模式 | 完整的历史会变得很长；全新的安装要重放数百个脚本 |
| 模式变更与代码一起被审查、版本化和发布 | 不可变性意味着错误要用新的迁移来修复，而不是编辑 |
| 部署不需要手工的数据库步骤 | 分支之间的版本冲突需要一个约定来解决 |
| 历史表为每一个环境提供一条审计跟踪 | 降级迁移常常未经测试，并且不可靠 |
| 数据转换与它们所需要的 DDL 放在一起 | 长时间运行的迁移可能会阻塞部署或锁住表 |

核心矛盾在于一份忠实的历史与一个便利的当下之间。迁移记录了你是如何走到这里的，这正是让它们可以在任何地方可靠地应用的原因，但没有人能从 400 个脚本中读出一个模式。把它们与一个用于阅读和审查的、生成的模式快照配对使用，并在每一个环境都越过了某个给定的版本之后，定期“压缩”旧的历史或为其设置“基线”（大多数工具都支持这一点）。

## 实现要点

- **优先使用向前修复，而不是降级迁移。** 许多工具让你为每一个迁移编写一个“down”脚本。它们很少被运行，常常是错误的，并且无法恢复被删除的数据。一个新的纠正性迁移，再加上备份，通常是更安全的路径。
- **对版本使用时间戳或一个中央计数器。** 时间戳版本（`20261211153000`）可以避免分支之间的冲突；顺序编号更易读，但需要一条在合并时解决冲突的规则。
- **把缓慢的数据迁移分离出来。** 一次针对数百万行的回填不属于一个会阻塞部署的迁移。把它作为一个分批的作业运行，然后增加一个添加约束的后续迁移。
- **注意加锁。** 在 PostgreSQL 中使用 `CREATE INDEX CONCURRENTLY`（它无法在一个事务之内运行，所以你的运行器需要一个按迁移的退出选项），或者在 MySQL 上使用在线 DDL 选项。
- **在流水线中测试迁移。** 在预发布环境中把每一个迁移应用到一份生产规模的数据集的副本上，也应用到一个空的数据库上，使升级和全新安装两条路径都能工作。
- **决定由谁来运行迁移。** 在应用程序启动时运行它们很方便，但会在多个实例之间产生竞争（咨询锁有所帮助），并把启动时间与模式工作耦合在一起。一个专门的流水线步骤，或者一个在上线之前运行的一次性作业，更可预测。
- **每个模式一个负责者。** 使用[每服务一个数据库](../每服务一个数据库/)时，每一个服务拥有它自己的迁移。带有来自好几个代码库的迁移的共享数据库是冲突的一个常见来源。

## 已知应用

- Ruby on Rails 的 Active Record Migrations 带有带时间戳的文件和一张 `schema_migrations` 表，在 Web 开发中推广了这种方法。
- Flyway 应用命名类似于 `V1__description.sql` 的版本化 SQL 迁移，并验证已应用迁移的校验和。
- Liquibase 在一张 `DATABASECHANGELOG` 表中跟踪已应用的变更集。
- Django 和 Entity Framework Core 根据模型的变更生成迁移，并按顺序应用它们。
- 诸如 Knex、node-pg-migrate 和 Prisma Migrate 之类的 Node.js 工具遵循同样的模型。

## 相关模式

- [扩展与收缩](../扩展与收缩/)：安排破坏性变更的顺序，使旧的和新的代码可以共存；每一个阶段都是一个版本化迁移。
- [部署流水线](../部署流水线/)：迁移自动运行的地方，在需要它们的代码之前或与之一起运行。
- [基础设施即代码](../基础设施即代码/)：同样的思想，即带版本的、经过审查的变更，应用于服务器和网络。
- [持续交付](../持续交付/)：让手工的数据库变更变得站不住脚的实践。
- [滚动部署](../滚动部署/)：迫使每一个迁移都与之前的代码版本兼容。
- [一次构建-多次部署](../一次构建-多次部署/)：迁移被包含在流经每一个环境的同一个制品之中。
- [每服务一个数据库](../每服务一个数据库/)：让每一个服务唯一地拥有它的迁移历史。

## 参考文献与延伸阅读

- Scott W. Ambler 和 Pramod J. Sadalage，*Refactoring Databases: Evolutionary Database Design*，Addison-Wesley，2006 年。
- Pramod Sadalage 和 Martin Fowler，“Evolutionary Database Design”，martinfowler.com。<https://martinfowler.com/articles/evodb.html>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年，第 12 章“Managing Data”。
- Ruby on Rails 指南，“Active Record Migrations”。<https://guides.rubyonrails.org/active_record_migrations.html>
- Django 文档，“Migrations”。<https://docs.djangoproject.com/en/stable/topics/migrations/>
- Microsoft，“Migrations Overview”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/>
- Redgate，Flyway 文档，“Versioned migrations”。
- PostgreSQL 文档，“Advisory Locks”。<https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS>
- Wikipedia，“Schema migration”。<https://en.wikipedia.org/wiki/Schema_migration>
