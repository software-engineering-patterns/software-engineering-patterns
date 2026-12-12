---
title: 扩展与收缩
slug: 扩展与收缩
category: data
kind: pattern
summary: 用三个向后兼容的步骤做出一次破坏性的模式或接口变更（添加新的形态，把一切迁移到它上面，然后移除旧的形态），使任何一次部署都不会破坏一个正在运行的版本。
aliases:
  - 并行变更
  - 扩展/迁移/收缩
  - Parallel Change
  - Expand/Migrate/Contract
tags:
  - schema-evolution
  - zero-downtime
  - continuous-delivery
  - refactoring
related:
  - 版本化数据库迁移
  - 抽象分支
  - 功能开关
  - 蓝绿部署
  - 滚动部署
  - 容错读取者
  - 并行运行
  - 绞杀者无花果应用
---
# 扩展与收缩

## 概要

扩展与收缩把一次破坏性的变更拆分为一系列[向后兼容](https://en.wikipedia.org/wiki/Backward_compatibility)的变更。首先你进行扩展：在旧的列、字段或方法旁边添加新的。然后你进行迁移：一次一个地把写入者、数据和读取者迁移过去。最后你进行收缩：一旦没有任何东西使用旧的形态，就删除它。在这之间的每一个时间点上，应用程序的旧版本和新版本都可以针对同一个数据库运行，而这正是让零停机部署成为可能的原因。

## 别名

并行变更（Parallel Change），这是 Danilo Sato 在 martinfowler.com 上为它使用的名字。扩展/迁移/收缩（Expand/Migrate/Contract）把中间的阶段也明确地说了出来。在 *Refactoring Databases* 中，Scott Ambler 和 Pramod Sadalage 把同样的思想描述为一个“过渡期”，在此期间旧的模式和新的模式共存。

## 意图

通过让旧的形式和新的形式并排可用，直到最后一个消费者也已迁移过去，在不协调每一个消费者同时升级的情况下修改一个共享的接口（一个数据库模式、一个 API、一种消息格式、一个函数签名）。

## 问题

你的支付服务把金额以美元为单位存储在一个类型为 `numeric(10,2)` 的 `payments.amount` 列中。报表中不断出现舍入缺陷，于是团队决定在一个新的列 `amount_cents bigint` 中存储整数美分，并删除旧的列。

天真的变更是一次迁移：添加 `amount_cents`、复制数据、删除 `amount`，然后部署使用 `amount_cents` 的代码。在一个只有一台服务器和一个维护窗口的世界里，这是可行的。在你的世界里则不然：

- 你在一个负载均衡器后面运行十二个实例，并用[滚动部署](../滚动部署/)进行部署。在几分钟之内，旧的实例和新的实例一起服务流量。如果迁移先运行，旧的实例会因为缺失 `amount` 列而崩溃。如果代码先发布，新的实例会因为缺失 `amount_cents` 而崩溃。
- 由财务团队拥有的对账作业直接读取 `amount`。它按照自己的时间表进行部署。
- 如果新的代码有一个缺陷，你希望回滚。在 `DROP COLUMN` 之后，回滚意味着恢复一个备份。
- 这张表有 8,000 万行。用一条语句复制它们会锁住它足够长的时间，从而造成一次故障。

变更很小。问题在于模式和代码无法在同一瞬间部署，而模式的每一个消费者都是一次单独的部署。

## 背景与制约因素

- **部署不是原子的。** 滚动、金丝雀和蓝绿部署都有一个两个版本同时运行的窗口。
- **共享的数据比代码活得更久。** 代码的任何一个版本都可能遇到与之相差一步的任何一个模式版本。
- **回滚必须保持廉价。** 一个破坏性的步骤会移除你的逃生舱。
- **消费者是独立的。** 其他服务、报表和批处理作业读取同一张表，并按照它们自己的节奏推进。
- **大量的数据无法一次性迁移。** 回填必须分批进行，以避免长时间的锁和复制滞后。
- **临时的复杂性也有代价。** 双写和兼容代码是必须偿还的债务，否则“过渡”就会变成永久的。

## 解决方案

把变更拆分为多个阶段。每一个阶段都是一次单独的部署，并且每一个都与它之前和之后的阶段兼容。

1. **扩展。** 在不移除任何东西的情况下添加新的形态。把 `amount_cents` 添加为一个可空的列。旧的代码会忽略它。
2. **双写。** 部署在每一次插入和更新时同时写入 `amount` 和 `amount_cents`、并仍然读取 `amount` 的代码。
3. **回填。** 以小批次的方式把历史数据复制到新的形态之中，直到每一行都有 `amount_cents`。然后，如果合适的话，添加 `NOT NULL` 约束。
4. **切换读取。** 部署读取 `amount_cents` 的代码。继续同时写入两者，使回滚到第 2 步是安全的。在这个阶段也迁移其他消费者，例如对账作业。
5. **停止写入旧的形态。** 部署只写入 `amount_cents` 的代码。如果 `amount` 还不是可空的，首先让它变成可空的。
6. **收缩。** 一旦没有已部署的代码和外部消费者触及 `amount`，就删除它。

参与者有：

- **旧的形态和新的形态**：接口的两种共存的形式。
- **迁移脚本**：通常由[版本化数据库迁移](../版本化数据库迁移/)应用，每个模式阶段一个。
- **兼容层**：同时写入两者并读取其中一个的应用程序代码，常常由一个[功能开关](../功能开关/)进行切换。
- **回填作业**：分批迁移历史数据。
- **消费者**：读取或写入该接口的其他一切，必须在收缩阶段之前被迁移。

版本化迁移是按顺序应用每一个模式步骤的机制；扩展与收缩是决定应用哪些步骤以及何时应用的计划。你几乎总是会同时使用两者。

## 结构

```mermaid
sequenceDiagram
    participant DB as Database
    participant App as Application
    participant Job as Backfill job
    Note over DB: Expand
    DB->>DB: ADD COLUMN amount_cents (nullable)
    Note over App: Dual write, read old
    App->>DB: write amount and amount_cents
    Job->>DB: fill amount_cents in batches
    Note over App: Read new, still dual write
    App->>DB: read amount_cents
    Note over App: Write new only
    App->>DB: write amount_cents
    Note over DB: Contract
    DB->>DB: DROP COLUMN amount
```

这张图上的每一个箭头都是一次单独的部署或作业运行。在其中任意两个之间，之前的那个版本和之后的那个版本都能针对当前的模式工作，所以一次滚动部署或一次回滚永远不会遇到一个它不期望的列。

## 示例

下面的仓储由一个阶段设置控制，团队一次部署推进它一步。在一个真实的系统中，阶段存在于配置或一个功能开关服务之中，使它可以在不修改代码的情况下被更改和恢复。

```typescript
import pg from "pg";

export type AmountMigrationPhase =
  | "dual-write-read-old"
  | "dual-write-read-new"
  | "write-new-read-new";

export interface Payment {
  id: string;
  orderId: string;
  amountCents: number;
  currency: string;
}

type PaymentRow = {
  id: string;
  order_id: string;
  amount: string | null;        // numeric arrives as a string from pg
  amount_cents: string | null;  // bigint arrives as a string from pg
  currency: string;
};

const dollarsToCents = (dollars: string): number => {
  const [whole, fraction = ""] = dollars.split(".");
  const sign = whole.startsWith("-") ? -1 : 1;
  return sign * (Math.abs(Number(whole)) * 100 + Number(fraction.padEnd(2, "0").slice(0, 2)));
};
const centsToDollars = (cents: number): string => (cents / 100).toFixed(2);

export class PaymentRepository {
  constructor(private readonly pool: pg.Pool, private readonly phase: () => AmountMigrationPhase) {}

  async insert(p: Payment): Promise<void> {
    if (this.phase() === "write-new-read-new") {
      await this.pool.query(
        "INSERT INTO payments (id, order_id, amount_cents, currency) VALUES ($1, $2, $3, $4)",
        [p.id, p.orderId, p.amountCents, p.currency],
      );
      return;
    }
    await this.pool.query(
      "INSERT INTO payments (id, order_id, amount, amount_cents, currency) VALUES ($1, $2, $3, $4, $5)",
      [p.id, p.orderId, centsToDollars(p.amountCents), p.amountCents, p.currency],
    );
  }

  async findById(id: string): Promise<Payment | undefined> {
    const { rows } = await this.pool.query<PaymentRow>("SELECT * FROM payments WHERE id = $1", [id]);
    const row = rows[0];
    if (!row) return undefined;
    return { id: row.id, orderId: row.order_id, amountCents: this.readAmount(row), currency: row.currency };
  }

  private readAmount(row: PaymentRow): number {
    if (this.phase() === "dual-write-read-old") {
      if (row.amount === null) throw new Error(`Payment ${row.id} has no legacy amount`);
      return dollarsToCents(row.amount);
    }
    if (row.amount_cents === null) throw new Error(`Payment ${row.id} not backfilled`);
    return Number(row.amount_cents);
  }
}

// Backfill in small batches using keyset pagination, so no long locks.
export async function backfillAmountCents(pool: pg.Pool, batchSize = 5_000): Promise<number> {
  let lastId = "";
  let total = 0;
  for (;;) {
    const { rows, rowCount } = await pool.query<{ id: string }>(
      `UPDATE payments p
          SET amount_cents = round(p.amount * 100)::bigint
         FROM (SELECT id FROM payments
                WHERE id > $1 AND amount_cents IS NULL AND amount IS NOT NULL
                ORDER BY id LIMIT $2) batch
        WHERE p.id = batch.id
        RETURNING p.id`,
      [lastId, batchSize],
    );
    if (!rowCount) return total;
    total += rowCount;
    lastId = rows.reduce((max, r) => (r.id > max ? r.id : max), lastId);
    await new Promise((resolve) => setTimeout(resolve, 50)); // let replicas keep up
  }
}
```

模式步骤是按顺序应用的普通迁移文件，这里展示为它们所包含的 SQL：

```typescript
export const amountCentsMigrations = [
  { version: 41, name: "expand_add_amount_cents",
    sql: "ALTER TABLE payments ADD COLUMN amount_cents bigint" },
  { version: 42, name: "enforce_amount_cents",
    sql: "ALTER TABLE payments ALTER COLUMN amount_cents SET NOT NULL" },
  { version: 43, name: "relax_legacy_amount",
    sql: "ALTER TABLE payments ALTER COLUMN amount DROP NOT NULL" },
  { version: 44, name: "contract_drop_amount",
    sql: "ALTER TABLE payments DROP COLUMN amount" },
] as const;

// Usage across deploys:
// Deploy A: migration 41, code with phase "dual-write-read-old".
// Job:      await backfillAmountCents(pool); then migration 42.
// Deploy B: phase "dual-write-read-new"; move the reconciliation job to amount_cents.
// Deploy C: migration 43, phase "write-new-read-new".
// Deploy D: after a full release cycle with no reads of amount, migration 44.
```

注意迁移 42 和 43 相对于各个阶段的顺序。只有在每一个写入者都会填充新列并且回填已经完成之后，在新列上添加 `NOT NULL` 才是安全的。在旧列上去掉 `NOT NULL` 必须发生在任何代码停止写入它之前。把这两个顺序弄对是这门手艺的主要部分。在 PostgreSQL 中，给一张大表添加 `NOT NULL` 会扫描它；添加一个 `CHECK (amount_cents IS NOT NULL) NOT VALID` 约束并单独验证它，可以避免一个长时间的排他锁。

## 何时使用

- 对一个可以被多于一个正在运行的代码版本触及的模式所做的任何破坏性变更：重命名、类型变更、拆分或合并列或表、把数据迁移到一张新表。
- 你使用滚动、金丝雀或[蓝绿部署](../蓝绿部署/)进行部署，并希望零停机。
- 其他团队或服务消费同一张表、API 或事件，而你无法让它们同步升级。
- 在变更之后，回滚必须至少在一个发布周期内保持可能。
- 在一个代码库之内，用于在不进行一次巨大提交的情况下修改一个被广泛使用的函数或接口签名。

## 何时不使用

- 变更纯粹是添加性的：一个新的可空列或一个新的可选字段本来就是向后兼容的，不需要收缩阶段。
- 你拥有唯一的消费者，并且可以承受一个短暂的维护窗口；一次单一的迁移更简单，并且当天就能完成。
- 数据是可以丢弃的（一张缓存表、一个暂存模式），并且可以被重建。
- 非常早期的原型，在那里模式每天都在变化，而且还没有生产数据存在。
- 你需要替换的是整个组件，而不是一个接口；使用[绞杀者无花果应用](../绞杀者无花果应用/)或[抽象分支](../抽象分支/)，它们在更大的规模上应用同样的精神。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有停机，也不需要同步部署 | 一次变更会变成分布在几天或几周内的四到六次部署 |
| 每一个步骤都可以被回滚 | 双写和兼容代码增加了临时的复杂性 |
| 消费者按照它们自己的节奏迁移 | 收缩阶段很容易被遗忘，留下永远存在的无用列 |
| 大型的回填在后台分批运行 | 如果任何一个写入者跳过了双写，旧数据和新数据就可能出现偏差 |
| 对于模式、API、事件和代码签名同样适用 | 需要跨团队的纪律和跟踪 |

核心矛盾在于安全性与速度之间。扩展与收缩把一个有风险的步骤转换为好几个安全的步骤，这会耗费日历时间和注意力。失败的模式不是一次失败的部署；而是在扩展阶段之后停滞下来、让两种形态都保留好几年的迁移。把收缩步骤视为工作的一部分，在你开始时就给它一个工单和一个负责人，并在删除旧的形态之前，用查询日志或列级审计来验证已经没有任何东西还在读取它。

## 实现要点

- **数据库触发器可以完成双写。** 一个把 `amount` 复制到 `amount_cents` 中的触发器可以让旧的代码路径在不修改代码的情况下保持一致。它把行为隐藏在了数据库之中，所以要为它编写文档，并在收缩阶段移除它。
- **在切换读取之前进行验证。** 运行一个比较查询（两列不一致的行），并对任何结果发出告警。对于有风险的转换，在生产环境中同时读取两者并进行比较，采用[并行运行](../并行运行/)的风格。
- **重命名是经典的情况。** 重命名一列或一张表总是一次扩展与收缩变更。有些团队会在扩展阶段添加一个带有旧名称的视图。
- **API 也以同样的方式工作。** 添加新的字段，在服务器同时返回两者的同时让客户端迁移到它上面，然后移除旧的字段。一个[容错读取者](../容错读取者/)让扩展阶段对客户端不可见。
- **让每一次迁移都保持小而在线。** 使用你的数据库的在线索引创建和约束验证选项；一个阻塞的 `ALTER` 就会抵消这些好处。
- **在一个地方跟踪阶段。** 拉取请求或工单中的一个简短的检查清单（扩展、双写、回填、切换读取、停止旧的写入、收缩）可以让这个序列在几周之内都保持可见。

## 已知应用

- Danilo Sato 在 martinfowler.com 上的“ParallelChange”一文描述了针对代码和接口的这个模式。
- *Refactoring Databases* 编目了几十种数据库重构（Rename Column、Split Table、Replace Type Code），带有一个旧的模式和新的模式共存的显式过渡期。
- 诸如 GitHub 的 gh-ost 和 Percona 的 pt-online-schema-change 之类的在线模式迁移工具为 MySQL 自动化了扩展、复制和切换序列的一种相关的影子表形式。
- 诸如 pgroll 之类的 PostgreSQL 工具是围绕着运行扩展与收缩迁移而构建的，同时并排提供旧的和新的模式版本。

## 相关模式

- [版本化数据库迁移](../版本化数据库迁移/)：按顺序应用每一个阶段的模式变更的机制；扩展与收缩决定了这些阶段。
- [抽象分支](../抽象分支/)：同样的增量思想，应用于替换一个接口背后的实现。
- [功能开关](../功能开关/)：在运行时切换读取和写入的阶段，并让你可以在不部署的情况下恢复。
- [滚动部署](../滚动部署/)：让混合版本兼容性成为必需的部署方式。
- [蓝绿部署](../蓝绿部署/)：需要同样的兼容性，因为两个环境共享数据库。
- [容错读取者](../容错读取者/)：让 API 和消息的消费者原封不动地度过扩展阶段。
- [并行运行](../并行运行/)：一起运行旧的和新的路径并比较结果，以便在切换之前建立信心。
- [绞杀者无花果应用](../绞杀者无花果应用/)：在整个系统的规模上进行的增量替换。

## 参考文献与延伸阅读

- Danilo Sato，“ParallelChange”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/ParallelChange.html>
- Scott W. Ambler 和 Pramod J. Sadalage，*Refactoring Databases: Evolutionary Database Design*，Addison-Wesley，2006 年。
- Pramod Sadalage 和 Martin Fowler，“Evolutionary Database Design”，martinfowler.com。<https://martinfowler.com/articles/evodb.html>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年，第 12 章“Managing Data”。
- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。<https://martinfowler.com/articles/feature-toggles.html>
- Martin Fowler，“BranchByAbstraction”，martinfowler.com。<https://martinfowler.com/bliki/BranchByAbstraction.html>
- PostgreSQL 文档，“ALTER TABLE”。<https://www.postgresql.org/docs/current/sql-altertable.html>
- Wikipedia，“Schema migration”。<https://en.wikipedia.org/wiki/Schema_migration>
