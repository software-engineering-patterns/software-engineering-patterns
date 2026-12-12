---
title: 时态表
slug: 时态表
category: data
kind: pattern
summary: 让数据库保留每一行的每一个过去的版本以及它作为当前版本的时间段，使你可以查询这张表在任何时刻的样子。
aliases:
  - 系统版本表
  - 历史表
  - 事务时间表
  - System-Versioned Table
  - History Table
  - Transaction-Time Table
tags:
  - databases
  - auditing
  - history
  - sql
related:
  - 双时态数据
  - 软删除
  - 审计跟踪
  - 缓慢变化维
  - 事件溯源
  - 变更数据捕获
  - 版本化值
---
# 时态表

## 概要

一张时态表把每一行与一个时间段配对，这个时间段说明了那个行版本何时是数据库中的当前版本。当一行被更新或删除时，旧的版本并不会丢失；它会带着已关闭的时间段转移到历史之中。然后你就可以用普通的 SQL 询问这张表在任何过去的时刻包含什么，或者一行在一个时间区间内是如何变化的。SQL:2011 标准把它称为系统版本表，而好几个主流数据库原生地支持它。

## 别名

系统版本表（system-versioned table）、历史表（history table）、事务时间表（transaction-time table）。在研究文献中，这个时间段被称为[事务时间](https://en.wikipedia.org/wiki/Transaction_time)：一个事实被存储在数据库中的那段时间。

## 意图

保留对一张表的每一次变更的完整的、防篡改的历史，由数据库自己维护，并让那份历史可以用与当前数据相同的语言和工具进行查询。

## 问题

一家网上商店把商品价格保存在一张 `product_prices` 表中，每个商品一行。商品运营人员每周更新价格好几次。一位客户对一笔扣款提出了异议：这位客户说结账页面显示的是 49 美元，但被扣了 59 美元。订单商品行存储了被扣的金额，所以你可以看到 59 美元，但没有任何东西记录目录上说了什么，以及它是何时说的。价格是否在这位客户把商品加入购物车与付款之间被修改了？当前的行只知道今天的价格。

团队添加了一个 `updated_at` 列。那会告诉你价格最近被修改了，但不会告诉你是从什么改过来的。接着有人添加了一个写入一张手工构建的 `price_audit` 表的 `AFTER UPDATE` 触发器。它是可行的，直到一次迁移给主表添加了一列而没有人更新触发器，或者一次批量导入为了速度而禁用了触发器，而审计悄无声息地出现了缺口。六个月之后，财务要求“黑色星期五上午 10:00 时生效的每一个价格”，而针对审计表的查询是一团没有人信任的自连接。

根本问题在于，一张普通的表是当下的一个快照。每一次更新都会摧毁信息，而历史必须由每个团队编写的代码来重建，每个团队都写得略有不同，也都略有错误。

## 背景与制约因素

- **更新会覆盖。** 一次普通的 `UPDATE` 会丢弃之前的值；任何历史都必须在同一时刻以原子的方式被捕获。
- **历史必须值得信任。** 对于审计和争议，可能会忘记或跳过写入历史的应用程序代码是一个薄弱的基础。
- **查询必须保持简单。** “截至某时”的问题应当是一个子句，而不是一个在区间列之上手工编写的连接。
- **存储会增长。** 被频繁更新的行会产生许多版本；你需要一个保留方案。
- **模式会演进。** 添加或修改列必须保持历史的一致。
- **并不是所有的时间都是相同的。** 一次变更被记录的时刻常常与它在业务中生效的时刻不同。一张时态表只捕获前者。

## 解决方案

添加两个标记每一个行版本的时间段的开始和结束的时间戳列，并让数据库维护它们。当前的版本有一个开放的结束（一个遥远未来的最大值）。在 `UPDATE` 时，数据库在事务时间关闭旧版本的时间段，并插入一个时间段从那时开始的新版本。在 `DELETE` 时，它关闭时间段，并且不插入任何东西。旧的版本存在于一张历史表中，取决于具体的产品，它要么是一张由数据库管理的单独的表，要么是同一张表。

查询获得了一个 `FOR SYSTEM_TIME` 子句：

- `AS OF t` 返回在时刻 `t` 时的行。
- `FROM t1 TO t2` 和 `BETWEEN t1 AND t2` 返回在这个区间内的某个时刻曾是当前版本的每一个版本。
- `CONTAINED IN (t1, t2)`（在 SQL Server 中）返回在这个区间之内既打开又关闭的版本。
- 没有这个子句时，查询只能看到当前的行，所以现有的代码可以继续工作。

参与者有：

- **当前表**：现在在数据库中为真的行，带有开放式的时间段。
- **历史表**：已关闭的行版本，从应用程序的角度来看是只追加的。
- **时间段列**：开始和结束时间戳，由数据库生成，并且应用程序不可写入。
- **时态查询子句**：按时间选择版本的 SQL 语法。

因为数据库根据它自己的事务时钟设置时间段，所以应用程序代码无法回溯日期或伪造历史。那是这个模式的力量，也是它的局限。一张时态表记录的是数据库何时得知了某件事，而不是它在现实世界中何时为真。当这两者不同、而你两者都需要时，你需要的是[双时态数据](../双时态数据/)。在数据仓库中，这个模式在分析领域的表亲是类型 2 的[缓慢变化维](../缓慢变化维/)，它保留带有由加载过程选择的生效日期的维度行版本。

## 结构

```mermaid
flowchart LR
    App[Application] -->|INSERT / UPDATE / DELETE| Cur[(product_prices<br/>current rows)]
    Cur -->|old version moved on update or delete| Hist[(product_prices_history<br/>closed versions)]
    Q[Temporal query<br/>FOR SYSTEM_TIME AS OF t] --> Cur
    Q --> Hist
```

应用程序完全像以前一样写入当前表。数据库引擎在同一个事务之内，把被取代的版本连同其已关闭的时间段转移到历史之中。一次时态查询读取两张表，选择其时间段包含所请求时刻的每一个行版本，并返回一个结果，就好像这张表在那一刻被冻结了一样。

## 示例

下面是使用 SQL Server 语法的价格表。MariaDB 和 IBM Db2 使用非常相似的 SQL:2011 语法。

```sql
CREATE TABLE dbo.ProductPrice (
  ProductId   int         NOT NULL PRIMARY KEY,
  PriceCents  int         NOT NULL,
  Currency    char(3)     NOT NULL,
  ChangedBy   nvarchar(100) NOT NULL,
  SysStart    datetime2   GENERATED ALWAYS AS ROW START NOT NULL,
  SysEnd      datetime2   GENERATED ALWAYS AS ROW END   NOT NULL,
  PERIOD FOR SYSTEM_TIME (SysStart, SysEnd)
)
WITH (SYSTEM_VERSIONING = ON (HISTORY_TABLE = dbo.ProductPriceHistory));
```

修改价格的应用程序代码根本没有提及历史。调查争议的代码使用时态查询。

```typescript
interface Db {
  query<T>(sql: string, params: Record<string, unknown>): Promise<T[]>;
}

interface PriceVersion {
  productId: number;
  priceCents: number;
  currency: string;
  changedBy: string;
  sysStart: Date;
  sysEnd: Date;
}

const SELECT_PRICE = `
  SELECT ProductId AS productId, PriceCents AS priceCents, Currency AS currency,
         ChangedBy AS changedBy, SysStart AS sysStart, SysEnd AS sysEnd
  FROM dbo.ProductPrice`;

export class PriceCatalog {
  constructor(private readonly db: Db) {}

  async setPrice(productId: number, priceCents: number, currency: string, changedBy: string): Promise<void> {
    if (!Number.isInteger(priceCents) || priceCents < 0) throw new Error("Invalid price");
    await this.db.query(
      `UPDATE dbo.ProductPrice SET PriceCents = @priceCents, Currency = @currency, ChangedBy = @changedBy
       WHERE ProductId = @productId`,
      { productId, priceCents, currency, changedBy },
    );
  }

  /** The price the catalog held at an exact instant (database time, UTC). */
  async priceAsOf(productId: number, at: Date): Promise<PriceVersion | undefined> {
    const rows = await this.db.query<PriceVersion>(
      `${SELECT_PRICE} FOR SYSTEM_TIME AS OF @at WHERE ProductId = @productId`,
      { productId, at },
    );
    return rows[0];
  }

  /** Every version that was current at some point in [from, to). */
  async priceChangesBetween(productId: number, from: Date, to: Date): Promise<PriceVersion[]> {
    return this.db.query<PriceVersion>(
      `${SELECT_PRICE} FOR SYSTEM_TIME FROM @from TO @to
       WHERE ProductId = @productId ORDER BY SysStart`,
      { productId, from, to },
    );
  }
}
```

一个支持工具现在可以直接回答这个争议了。

```typescript
interface DisputeFinding {
  priceAtCartAdd?: number;
  priceAtPayment?: number;
  changes: { priceCents: number; from: Date; by: string }[];
}

export async function investigatePriceDispute(
  catalog: PriceCatalog,
  productId: number,
  addedToCartAt: Date,
  paidAt: Date,
): Promise<DisputeFinding> {
  const [atAdd, atPay, changes] = await Promise.all([
    catalog.priceAsOf(productId, addedToCartAt),
    catalog.priceAsOf(productId, paidAt),
    catalog.priceChangesBetween(productId, addedToCartAt, paidAt),
  ]);
  return {
    priceAtCartAdd: atAdd?.priceCents,
    priceAtPayment: atPay?.priceCents,
    changes: changes.map((v) => ({ priceCents: v.priceCents, from: v.sysStart, by: v.changedBy })),
  };
}
```

如果调查结果显示在加入购物车时是 49 美元、在付款时是 59 美元，而其间有一位商品运营人员进行了一次修改，那么争议就得到了解释，而商店可以决定是否按照购物车中的价格兑现。注意时间戳是以协调世界时（UTC）表示的数据库时间：SQL Server 以 UTC 记录时间段列，所以在查询之前要转换面向用户的本地时间。

## 何时使用

- 你需要为审计、争议或调试回答“这一行在时刻 t 时说的是什么？”
- 法规或内部控制要求对诸如价格、限额、权限或费率之类的主数据的变更有一份不可变的记录。
- 你希望通过读取之前的版本从错误的更新中恢复，而无需恢复一份备份。
- 你的数据库原生地支持系统版本控制，所以历史是在引擎之中被维护的，而不是由你编写的触发器维护的。
- 变更在它们被记录时生效，所以事务时间是唯一重要的时间。

## 何时不使用

- 业务变更常常在一个与它们被记录时不同的时间生效，例如一次今天录入、却在上个月生效的薪资变更。你还需要有效时间；参见[双时态数据](../双时态数据/)。
- 你只需要隐藏已删除的行，也许还要恢复它们。[软删除](../软删除/)更简单。
- 你需要知道一次变更为什么发生，并且是作为一个业务事件，而不只是行在变更之前和之后的映像。考虑[事件溯源](../事件溯源/)，或者一个带有意图的[审计跟踪](../审计跟踪/)。
- 这张表的写入极其繁重（计数器、会话状态），所以历史会使当前的数据相形见绌，却几乎没有分析价值。
- 历史必须实时地流向其他系统。[变更数据捕获](../变更数据捕获/)会发布变更；一张时态表只会存储它们。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 历史是完整的，并且由引擎以原子的方式维护 | 只记录事务时间，而不记录事实在业务中何时为真 |
| “截至某时”的查询只是一个标准子句 | 存储随着更新频率而增长；需要一个保留策略 |
| 应用程序无法伪造时间段或回溯其日期 | 对版本表的模式变更有特定于产品的限制 |
| 现有的查询可以不加修改地继续工作 | 支持情况各不相同：在 SQL Server、MariaDB 和 Db2 中是原生的，在核心的 PostgreSQL 中则没有 |
| 简化了从错误的更新中恢复 | 行记录的是被改变的值，而不是意图或业务原因 |

核心矛盾在于自动的、值得信任的历史与富有表达力的历史之间。因为数据库拥有时钟，所以没有人能够重写记录，而这正是审计人员所想要的。但同样的规则意味着，当你在周三录入一个价格时，你无法说“这个价格实际上从周一起就有效了”。如果你的领域只关心系统何时得知了某件事，那么一张时态表几乎就是免费的历史。如果它关心的是事情在现实世界中何时为真，那么一张时态表只是答案的一半。

## 实现要点

- **存储是谁修改了它。** 时间段说明的是何时，而不是谁。添加一个 `ChangedBy` 或类似的、由应用程序总是设置的列，使历史版本携带着执行者。
- **规划保留。** SQL Server 支持一个历史保留期，而 MariaDB 支持按时间对历史进行分区。在这张表变得很大之前，决定历史要保留多久。
- **为历史表建立索引。** 时态查询按时间段列和键进行过滤；一个在 `(SysEnd, SysStart)` 上或者在键加时间段上的聚簇索引是典型的做法。
- **注意事务时间。** 在许多引擎中，时间段的开始是事务的开始时间，所以在一个长事务之内的好几次更新可能会共享一个时间戳，而一些中间版本可能不会作为单独的历史行出现。
- **模式变更。** 有些引擎要求关闭系统版本控制，修改两张表，然后再重新开启它。在你的[版本化数据库迁移](../版本化数据库迁移/)中为此编写脚本并测试它。
- **没有原生支持时。** 在 PostgreSQL 中，一张基于触发器的历史表或者一个诸如 `temporal_tables` 之类的扩展会提供类似的效果，尽管应用程序代码或特权用户可以绕过它。
- **廉价的时间点恢复。** 对于一次错误的批量更新，一个在错误之前的 `AS OF` 查询会给你需要放回去的行。

## 已知应用

- Microsoft SQL Server（2016 及之后的版本）和 Azure SQL Database 支持系统版本的时态表。
- MariaDB（10.3 及之后的版本）支持系统版本表，包括历史分区。
- IBM Db2（第 10 版及之后的版本）支持系统时间段时态表，以及应用时间段表和双时态表。
- Snowflake 的 Time Travel 让你可以在一个保留窗口之内查询一张表在一个过去的时间点 `AT` 或 `BEFORE` 时的样子，这是一个相关的、存储层面的机制。

## 相关模式

- [双时态数据](../双时态数据/)：增加了有效时间，使你可以把某件事何时为真与它何时被记录分离开来。
- [软删除](../软删除/)：只记录一行是否已被删除，而不记录它是如何变化的。
- [审计跟踪](../审计跟踪/)：记录动作和执行者，常常是在业务层面；一张时态表记录的是行的映像。
- [缓慢变化维](../缓慢变化维/)：类型 2 的维度在数据仓库中保留带有生效日期的行版本。
- [事件溯源](../事件溯源/)：把变更存储为领域事件并派生出状态，而不是存储状态并派生出变更。
- [变更数据捕获](../变更数据捕获/)：把行的变更流式传输到其他系统，而不是把它们保留在原地。
- [版本化值](../版本化值/)：在一个分布式存储中单个键的规模上的同一个思想。

## 参考文献与延伸阅读

- Richard T. Snodgrass，*Developing Time-Oriented Database Applications in SQL*，Morgan Kaufmann，2000 年。作者已经把这本书作为一份免费的 PDF 提供。<https://www2.cs.arizona.edu/~rts/tdbbook.pdf>
- Krishna Kulkarni 和 Jan-Eike Michels，“Temporal features in SQL:2011”，*ACM SIGMOD Record*，第 41 卷第 3 期，2012 年。<https://doi.org/10.1145/2380776.2380786>
- Microsoft，“Temporal tables”，SQL Server 文档。<https://learn.microsoft.com/en-us/sql/relational-databases/tables/temporal-tables>
- Microsoft，“Temporal table usage scenarios”，SQL Server 文档。<https://learn.microsoft.com/en-us/sql/relational-databases/tables/temporal-table-usage-scenarios>
- MariaDB 文档，“System-Versioned Tables”。<https://mariadb.com/kb/en/system-versioned-tables/>
- Tom Johnston 和 Randall Weis，*Managing Time in Relational Databases: How to Design, Update and Query Temporal Data*，Morgan Kaufmann，2010 年。
- Martin Fowler，“Temporal Patterns”，martinfowler.com。<https://martinfowler.com/eaaDev/timeNarrative.html>
- Wikipedia，“Temporal database”。<https://en.wikipedia.org/wiki/Temporal_database>
- Wikipedia，“SQL:2011”。<https://en.wikipedia.org/wiki/SQL:2011>
