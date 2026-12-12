---
title: 奖牌架构
slug: 奖牌架构
category: data
kind: pattern
summary: 把数据湖或湖仓的数据组织成铜层（原始）、银层（经过清洗和一致化）和金层（可供业务使用）三层，每一层只根据它之前的那一层构建。
aliases:
  - 多跳架构
  - 铜、银、金层
  - Multi-hop architecture
  - Bronze
  - silver
  - gold layers
tags:
  - data-engineering
  - lakehouse
  - data-quality
  - pipelines
related:
  - 数据湖仓
  - 数据湖
  - 管道与过滤器
  - 星型模式
  - 抽取-加载-转换
  - 数据保险库
  - 变更数据捕获
  - 隔离区
---
# 奖牌架构

## 概要

奖牌架构把分析数据组织成质量递增的三层。铜层持有完全按照到达时的样子保存的原始数据，银层持有经过验证、去重并一致化为干净实体的数据，而金层持有为诸如仪表板或机器学习特征之类的特定用途而构建的业务层面的表。每一层都根据它之前的那一层计算出来，所以你总是可以把一个数字追溯到它的原始来源，并在逻辑变化时重建一层。

## 别名

多跳架构（multi-hop architecture）；铜、银、金层（bronze, silver, and gold layers）。较早的数据湖设计以其他名字使用同样的思想：原始区、标准化或清洗区，以及整理区；或者落地区、暂存区和展示区。

## 意图

根据质量和用途，给一个[数据湖](../数据湖/)或[数据湖仓](../数据湖仓/)中的每一个数据集一个清晰的位置，分离捕获、清洗和提供数据这几个关注点，并让从源记录到被报告的数字的路径变得显式并且可重现。

## 问题

一家在线生鲜公司有一个没有经过规划而成长起来的湖仓。订单事件落入一张名为 `orders` 的表中。一个作业把它们清洗为 `orders_clean`，另一个团队用不同的去重规则写出了 `orders_v2`，而财务仪表板读取的是 `orders_final_fixed`，它把原始事件与一份手工维护的商品列表连接在一起。当一个支付提供商重新发送了一天的 webhook 时，仪表板中的收入跳升了 4%，而没有人能说出是哪一张表引入了重复。

每一个团队都以它自己的方式清洗同样的原始数据，所以“昨天的净收入”有三个答案。当清洗逻辑中的一个缺陷被修复时，没有清晰的方式来重新计算下游的一切，因为没有人知道什么依赖于什么。而且因为有些作业在原地覆盖了原始表，去年春天的原始载荷已经消失了。

## 背景与制约因素

- **可追溯性。** 审计人员和分析人员需要把一个被报告的数字解释到源记录。
- **重新处理。** 清洗和业务逻辑会变化；你必须能够重新计算，而无需从可能已经不再拥有这些数据的数据源中重新抽取。
- **共享的清洗与局部的需求。** 去重、类型修正和键的一致化应当只发生一次，而业务聚合因每一个消费者而异。
- **新鲜度与代价。** 每一个额外的层都会增加延迟、存储和计算。
- **所有权。** 平台团队倾向于拥有摄取；领域或分析团队拥有业务定义。
- **简单性。** 一个人人都理解的命名约定，胜过一个只有它的作者才会遵守的精巧方案。

## 解决方案

把表划分为三层，并强制执行一个单向的流动：从铜到银再到金。

- **铜（原始）。** 源数据的只追加副本，带有摄取元数据（加载时间、源文件或偏移量、批次标识符）。模式就是数据源的模式，可能被存储为一个原始的字符串或半结构化的列。在这里没有任何东西被丢弃或修正，所以铜层是你可重放的历史。
- **银（经过清洗和一致化）。** 被解析为正确的类型、经过验证、去重，并连接到一致化的键上的数据，使每一张表代表一个干净的业务实体或事件：客户、订单、支付。无效的记录会进入一张隔离表，而不是消失。银层是大部分可重用逻辑所在的地方，也是[变更数据捕获](../变更数据捕获/)流被合并到当前状态表中的地方。
- **金（可供业务使用）。** 为消费而塑造的表：聚合、用于 BI 的[星型模式](../星型模式/)、用于机器学习的特征表，以及供其他团队使用的数据产品。金层把诸如“净收入”之类的业务定义编码在一个地方。

这些层是一个在数据集层面上的[管道与过滤器](../管道与过滤器/)管道。每一跳都是一个作业，批处理或流式处理，它只从前一层读取，并以幂等的方式写入下一层。

## 结构

```mermaid
flowchart LR
    S1[Order service CDC] --> B1
    S2[Payment webhooks] --> B2
    S3[Product catalog export] --> B3
    subgraph Bronze
        B1[(bronze.order_events)]
        B2[(bronze.payment_events)]
        B3[(bronze.catalog_files)]
    end
    subgraph Silver
        O[(silver.orders)]
        P[(silver.payments)]
        C[(silver.products)]
        Q[(silver.quarantine)]
    end
    subgraph Gold
        G1[(gold.daily_revenue)]
        G2[(gold.fact_order_line)]
        G3[(gold.customer_features)]
    end
    B1 --> O
    B2 --> P
    B3 --> C
    B1 -.invalid.-> Q
    B2 -.invalid.-> Q
    O --> G1
    P --> G1
    O --> G2
    C --> G2
    O --> G3
```

数据源一对一地落入铜层；在这一跳没有任何业务逻辑。通往银层的一跳应用针对每一个实体的清洗，并把被拒绝的记录发送到隔离区。通往金层的一跳把银层的实体连接并聚合成为消费者而塑造的表。箭头永远不会倒退，也永远不会跳过银层：一张直接根据铜层构建的金表，是分层正在衰退的第一个迹象。

## 示例

下面的 TypeScript 为支付 webhook 运行这三跳。一个 `Table` 接口代表湖仓表（在生产环境中，是由 Spark 或一个 SQL 引擎写入的 Delta 或 Iceberg 表）。铜层写入器原封不动地存储载荷，银层作业进行解析、验证、去重和隔离，而金层作业按货币聚合每日收入。

```typescript
interface Table<Row> {
  append(rows: readonly Row[]): Promise<void>;
  /** Replaces rows whose key matches; inserts the rest. */
  merge(rows: readonly Row[], key: (r: Row) => string): Promise<void>;
  /** Replaces one partition atomically. */
  overwritePartition(partition: string, rows: readonly Row[]): Promise<void>;
  read(filter?: (r: Row) => boolean): Promise<Row[]>;
}

interface BronzePayment {
  payload: string;     // raw JSON as received
  source: string;
  ingestedAt: string;
  batchId: string;
}

interface SilverPayment {
  paymentId: string;
  orderId: string;
  amountMinor: number; // integer cents to avoid float drift
  currency: string;
  status: "captured" | "refunded";
  occurredOn: string;  // YYYY-MM-DD
  sourceBatchId: string;
}

interface QuarantineRow {
  layer: "silver";
  table: string;
  reason: string;
  payload: string;
  batchId: string;
}

interface GoldDailyRevenue {
  day: string;
  currency: string;
  netRevenueMinor: number;
  payments: number;
}

async function landBronze(bronze: Table<BronzePayment>, payloads: string[], batchId: string) {
  const ingestedAt = new Date().toISOString();
  await bronze.append(payloads.map((payload) => ({ payload, source: "psp-webhook", ingestedAt, batchId })));
}

function toSilver(row: BronzePayment): SilverPayment | string {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(row.payload) as Record<string, unknown>;
  } catch {
    return "unparseable JSON";
  }
  const { id, order_id, amount, currency, type, created_at } = data;
  if (typeof id !== "string" || typeof order_id !== "string") return "missing identifiers";
  if (typeof amount !== "number" || !Number.isInteger(amount)) return "amount must be integer minor units";
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return "invalid currency";
  if (type !== "payment.captured" && type !== "payment.refunded") return `unsupported type ${String(type)}`;
  if (typeof created_at !== "string" || Number.isNaN(Date.parse(created_at))) return "invalid timestamp";
  return {
    paymentId: id,
    orderId: order_id,
    amountMinor: amount,
    currency,
    status: type === "payment.captured" ? "captured" : "refunded",
    occurredOn: created_at.slice(0, 10),
    sourceBatchId: row.batchId,
  };
}

async function refineSilver(
  bronze: Table<BronzePayment>,
  silver: Table<SilverPayment>,
  quarantine: Table<QuarantineRow>,
  batchId: string,
) {
  const raw = await bronze.read((r) => r.batchId === batchId);
  const clean = new Map<string, SilverPayment>(); // dedupes webhook redeliveries
  const rejects: QuarantineRow[] = [];
  for (const row of raw) {
    const result = toSilver(row);
    if (typeof result === "string") {
      rejects.push({ layer: "silver", table: "payments", reason: result, payload: row.payload, batchId });
    } else {
      clean.set(`${result.paymentId}:${result.status}`, result);
    }
  }
  await silver.merge([...clean.values()], (p) => `${p.paymentId}:${p.status}`);
  await quarantine.append(rejects);
  return { accepted: clean.size, rejected: rejects.length };
}

async function buildGold(silver: Table<SilverPayment>, gold: Table<GoldDailyRevenue>, day: string) {
  const payments = await silver.read((p) => p.occurredOn === day);
  const byCurrency = new Map<string, GoldDailyRevenue>();
  for (const p of payments) {
    const agg = byCurrency.get(p.currency) ?? { day, currency: p.currency, netRevenueMinor: 0, payments: 0 };
    agg.netRevenueMinor += p.status === "captured" ? p.amountMinor : -p.amountMinor;
    agg.payments += 1;
    byCurrency.set(p.currency, agg);
  }
  // Recomputing the whole day keeps the hop idempotent.
  await gold.overwritePartition(day, [...byCurrency.values()]);
}

// Usage: one micro-batch through all three layers.
async function runPaymentsPipeline(
  tables: {
    bronze: Table<BronzePayment>;
    silver: Table<SilverPayment>;
    quarantine: Table<QuarantineRow>;
    gold: Table<GoldDailyRevenue>;
  },
  webhookPayloads: string[],
) {
  const batchId = crypto.randomUUID();
  await landBronze(tables.bronze, webhookPayloads, batchId);
  const stats = await refineSilver(tables.bronze, tables.silver, tables.quarantine, batchId);
  const affectedDays = new Set(
    (await tables.silver.read((p) => p.sourceBatchId === batchId)).map((p) => p.occurredOn),
  );
  for (const day of affectedDays) await buildGold(tables.silver, tables.gold, day);
  console.log(`batch ${batchId}: ${stats.accepted} accepted, ${stats.rejected} quarantined`);
}
```

每一跳都只有一项工作。铜层永远不会拒绝任何东西，所以一个格式错误的 webhook 可以被调查和重放。银层用一次以支付和状态为键的合并来对重新投递的 webhook 进行去重，而这正是问题故事中让收入虚高的那个缺陷。金层重新计算整个日期分区，所以在一次银层修复之后重新运行它，会给出被纠正的答案，而不是重复计数。

## 何时使用

- 你运行着一个有好几个数据源和消费者的数据湖或湖仓，并需要一个关于原始数据、清洗后的数据和业务数据放在哪里的共享约定。
- 你需要从被报告的数字追溯到原始源记录的血缘，为了审计或调试。
- 清洗和一致化逻辑被许多消费者共享，并且应当只被编写一次。
- 你预计业务规则会变化，并希望根据被保留的原始历史重建下游的表。
- 团队需要一个清晰的所有权边界，例如一个平台团队拥有铜层和银层，而领域团队拥有金层。

## 何时不使用

- 你只有一个数据源和一个仪表板。三层会让作业和表增加到三倍，而收益甚微；一个单一的转换步骤就足够了。
- 延迟要求是亚秒级的。每一跳都会增加延迟；一个直接提供结果的[流处理](../流处理/)管道更合适。
- 这些层会流于形式。如果银层只是铜层的一个重命名了列的副本，就去掉它，而不是为它付出代价。
- 你的组织已经使用了一种不同的、有效的分层（例如来自[数据保险库](../数据保险库/)的原始保险库、业务保险库和数据集市）。把层重命名为铜、银和金不会增加任何东西。
- 严格的数据最小化规则禁止无限期地保留原始的个人数据，而你没有让铜层过期或进行编辑的计划。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 清晰的、被广泛理解的数据集放置约定 | 每一个副本都有额外的存储和计算 |
| 原始的历史使完整的重放和重建成为可能 | 每一跳都会增加延迟 |
| 清洗逻辑在银层中被共享，并且只被测试一次 | 这些层并没有说明如何在它们之内为数据建模 |
| 从金层的数字到铜层的记录的血缘 | 很容易盲目照搬：层会无目的地增多（“铂金层”、“银层-2”） |
| 质量沿着流动可预测地提高 | 被保留的原始数据增加了隐私和保留方面的义务 |

核心矛盾在于结构与开销之间。三层是一个合理的默认值，因为它们分离了真正不同的关注点：捕获、一致化和消费。当它们被机械地应用时，它们就变成了开销。把这些层视为质量契约（铜层是完整的，银层是正确的，金层是有意义的），而不是强制性的副本，并在一个契约不会增加任何东西的地方跳过或合并跳。

## 实现要点

- **让铜层保持只追加并且完整。** 存储原始的载荷，即使你也解析了其中的一些列。记录源偏移量或文件名，使一个铜层的行可以被追溯到它的来源。
- **让每一跳都是幂等的。** 在银层中使用以自然标识符为键的合并，在金层中使用分区覆盖。然后失败之后的重新运行就变成了例行公事。
- **隔离，而不是丢弃。** 无效的记录会带着原因进入一张[隔离区](../隔离区/)表，并且有人负责审查它。把隔离率作为一个[数据质量](https://en.wikipedia.org/wiki/Data_quality)指标来跟踪。
- **在边界处进行数据质量检查。** 在写入银层和金层时断言预期（非空的键、有效的范围、参照完整性），并在违反时失败或告警。
- **在层之内建模。** 奖牌架构关乎流动，而不是建模。在金层中使用[星型模式](../星型模式/)或宽表，并考虑在银层中使用[数据保险库](../数据保险库/)或规范化的实体。
- **增量地进行处理。** 只读取新的铜层数据（按批次、偏移量或变更源），而不是重新扫描一切，并保留进行一次完整重建的能力。
- **为删除做好规划。** 隐私删除必须到达全部三层。把个人数据保存在少数几个众所周知的列和表中，使它可以被找到。

## 已知应用

- Databricks 把奖牌架构记录为它推荐的湖仓数据设计模式，而它的 Lakeflow Declarative Pipelines（以前的 Delta Live Tables）通常也是以这种方式组织的。
- Microsoft Fabric 为 OneLake 湖仓推荐奖牌模式，并提供了每一层使用单独的湖仓或工作区的指南。
- Microsoft Learn 上的 Azure Databricks 文档描述了同样的层及其预期。

## 相关模式

- [数据湖仓](../数据湖仓/)：奖牌架构最常被应用于其上的平台。
- [数据湖](../数据湖/)：原始区、清洗区和整理区较早的归宿，这个模式对它们进行了重命名和正式化。
- [管道与过滤器](../管道与过滤器/)：流动的一般形态；每一跳都是一个在数据集之上的过滤器。
- [星型模式](../星型模式/)：服务于 BI 的金表的一个典型模型。
- [数据保险库](../数据保险库/)：一种替代性的或互补性的分层，原始保险库常常被放置在银层之中。
- [抽取-加载-转换](../抽取-加载-转换/)：奖牌架构所假定的加载风格：先落地，再在平台之内进行转换。
- [变更数据捕获](../变更数据捕获/)：一种常见的铜层输入，银层把它合并到当前状态表之中。
- [隔离区](../隔离区/)：未通过银层验证的记录的去处。

## 参考文献与延伸阅读

- Databricks，“What is the medallion lakehouse architecture?”，Databricks 文档。<https://docs.databricks.com/aws/en/lakehouse/medallion>
- Databricks，“Medallion Architecture”，术语表。<https://www.databricks.com/glossary/medallion-architecture>
- Microsoft，“What is the medallion lakehouse architecture?”，Azure Databricks 文档。<https://learn.microsoft.com/en-us/azure/databricks/lakehouse/medallion>
- Microsoft，“Implement medallion lakehouse architecture in Microsoft Fabric”，Microsoft Learn。<https://learn.microsoft.com/en-us/fabric/onelake/onelake-medallion-lakehouse-architecture>
- Michael Armbrust、Ali Ghodsi、Reynold Xin 和 Matei Zaharia，“Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics”，CIDR 2021。<https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Joe Reis 和 Matt Housley，*Fundamentals of Data Engineering*，O'Reilly，2022 年。
- Martin Fowler，“DataLake”，martinfowler.com，2015 年。讨论了保留原始数据并根据它构建经过整理的视图。<https://martinfowler.com/bliki/DataLake.html>
