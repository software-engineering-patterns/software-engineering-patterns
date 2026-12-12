---
title: 特征存储
slug: 特征存储
category: ai-and-ml
kind: pattern
summary: 一次性地定义机器学习特征，在一个地方计算它们，并把同样的值提供给训练（作为时间点正确的历史）和生产环境（作为低延迟的查找）。
aliases:
  - 特征平台
  - Feature Platform
tags:
  - machine-learning
  - mlops
  - data-engineering
  - feature-engineering
related:
  - 转换
  - 机器学习流水线
  - 嵌入
  - 模型版本控制
  - 无状态服务函数
  - 批量服务
  - lambda-架构
  - 物化视图
---
# 特征存储

## 概要

特征存储是一个共享的系统，它拥有机器学习特征的定义，计算这些特征，并通过两个接口提供它们：一个离线存储，返回用于构建训练集的历史值；以及一个在线存储，在几毫秒之内返回用于实时预测的最新值。因为两者读取的是同样的定义，模型在训练和生产环境中看到的是同样的特征，而各个团队可以复用特征，而不是重新构建它们。

## 别名

特征平台（Feature Platform）。有些组织只用“特征存储”指称存储层，而用“特征平台”指称整个系统，包括计算和注册表。

## 意图

把特征工程与模型开发解耦，保证一个模型在训练时所用的特征与它在服务时收到的特征之间的一致性，并让特征可以在不同的团队和模型之间被发现和复用。

## 问题

一家支付公司运行着一个欺诈模型，它在授权之前为每一笔银行卡交易打分。它最强的两个[特征](https://en.wikipedia.org/wiki/Feature_(machine_learning))是“这张卡在过去一小时内的交易次数”和“这位顾客在过去 30 天内的平均消费金额”。

构建这个模型的数据科学家在一个笔记本中用 SQL 针对数据仓库计算了这些特征。为了发布这个模型，一位后端工程师在授权服务中用 TypeScript 重新实现了它们，从交易数据库中读取数据。六个月之后，离线准确率非常出色，而生产环境中的准确率却很平庸。调查发现了三个问题：

- SQL 把被拒绝的交易也计算在内；而服务则没有。这就是训练-服务偏差：同一个特征名称，两种不同的计算。
- 训练查询在计算“过去 30 天内的平均值”时，使用的是查询运行当天的数据仓库，而不是截至每一笔交易时间戳的数据仓库。对于较早的交易，这个特征包含了发生在它们*之后*的购买。模型从它在预测时永远不可能拥有的信息中进行了学习，这是一种[数据泄漏](https://en.wikipedia.org/wiki/Leakage_(machine_learning))。
- 与此同时，拒付团队用第三种定义构建了他们自己的“过去一小时内的交易次数”，而市场团队还有第四种。

每一个问题都是纪律上的失败，但它们之所以反复出现，是因为架构让它们很容易发生。特征是没有所有者的代码，用两种语言、针对两个数据源计算了两次，并且没有共同的时间概念。

## 背景与制约因素

- **训练和服务需要不同的访问模式。** 训练需要批量获取数百万个实体好几个月的历史；服务则需要在几毫秒之内获取一个实体的少数几个当前值。
- **时间上的正确性很重要。** 每一个训练样本都必须看到截至它自己的时间戳时的特征值，否则离线指标就会说谎。
- **特征的构建成本很高，而共享的价值很大。** 一个好的聚合需要付出真正的努力；每个团队都重新构建它会浪费这些努力，并让定义成倍增加。
- **新鲜度各不相同。** 有些特征每小时变化一次（消费速度），有些每天变化一次（账户年龄），有些是实时变化的（过去一分钟内的交易）。
- **平台是有成本的。** 特征存储是一种带有存储、流水线和值班需求的基础设施。小团队可能收不回它的成本。

## 解决方案

让特征定义成为工作的单位。一个特征定义会指明一个实体（银行卡、顾客、商户）、一种计算、一项新鲜度要求以及一个存活时间。平台运行这种计算，并把带有时间戳的结果写入一个离线存储。一个物化作业把每个实体的最新值复制到一个在线存储中。训练作业通过一次时间点连接来请求特征；服务代码则按实体键请求它们。

参与者有：

- **特征注册表**：特征定义、所有者、实体、模式和血缘的目录。团队正是通过它来发现和复用特征的。
- **转换引擎**：根据原始数据计算特征值的批处理作业、流处理器或者按需函数。
- **离线存储**：一个存放带时间戳的特征值的列式存储或数据仓库存储，用于训练和批量评分。
- **在线存储**：一个低延迟的键值存储，保存着每个实体和特征的最新值，用于实时推理。
- **时间点连接**：一种检索操作，对于每一个带有实体键和事件时间戳的训练行，返回时间戳不晚于该事件、并且在存活时间之内的最新特征值。
- **物化**：让在线存储与离线存储或数据流保持同步的过程。

特征存储是[转换](../转换/)模式的一个近亲。转换模式通过把预处理与模型打包在一起来保持预处理的一致性。特征存储则通过在任何模型之外一次性地计算特征、并把它们提供给许多模型，来保持特征的一致性。许多系统两者都使用：共享的聚合来自存储，而模型专用的缩放和编码则在模型自己的转换之中。

## 结构

```mermaid
flowchart LR
    R[(Raw events and tables)] --> T[Transformation engine<br/>batch and streaming]
    REG[Feature registry] -.definitions.-> T
    T --> OFF[(Offline store<br/>timestamped history)]
    T --> ON[(Online store<br/>latest values)]
    OFF -- materialize --> ON
    OFF -- point-in-time join --> TR[Training job]
    TR --> M[Model]
    ON -- lookup by entity key --> S[Serving function]
    M --> S
```

注册表中的特征定义驱动着转换引擎，后者把带时间戳的值写入离线存储，并把当前值写入在线存储（直接来自数据流，或者通过从离线存储进行物化）。训练通过时间点连接读取历史，所以每一个样本看到的都是当时的世界。服务按键读取最新的值。两条路径共享定义，所以同一个名称总是意味着同一种计算。批处理路径与流处理路径之间的划分，与[Lambda 架构](../lambda-架构/)遥相呼应。

## 示例

这个示例展示了用于欺诈模型的一个小型特征存储在应用程序一侧的情况：有类型的特征定义、一次在离线历史之上的时间点连接、一个物化步骤，以及一次在授权期间使用的在线查找。在生产环境中，离线存储会是一张数据仓库表或湖仓表，在线存储会是一个键值数据库，而转换则会是 Spark、SQL 或流处理作业。

```typescript
export type EntityKey = string;

export interface FeatureDefinition {
  name: string;           // e.g. "card.txn_count_1h"
  entity: "card" | "customer" | "merchant";
  ttlMs: number;          // older values are treated as missing
  defaultValue: number;
  owner: string;
  description: string;
}

export interface FeatureRow {
  feature: string;
  entity: EntityKey;
  eventTime: number;      // when the value became true
  value: number;
}

export class FeatureRegistry {
  private readonly defs = new Map<string, FeatureDefinition>();

  register(def: FeatureDefinition): void {
    if (this.defs.has(def.name)) throw new Error(`Feature ${def.name} already registered`);
    this.defs.set(def.name, def);
  }

  get(name: string): FeatureDefinition {
    const def = this.defs.get(name);
    if (!def) throw new Error(`Unknown feature ${name}`);
    return def;
  }
}

export class OfflineStore {
  private readonly history = new Map<string, FeatureRow[]>(); // key: feature|entity, sorted by eventTime

  constructor(private readonly registry: FeatureRegistry) {}

  append(rows: FeatureRow[]): void {
    for (const row of rows) {
      const key = `${row.feature}|${row.entity}`;
      const list = this.history.get(key) ?? [];
      list.push(row);
      list.sort((a, b) => a.eventTime - b.eventTime);
      this.history.set(key, list);
    }
  }

  /** Latest value at or before asOf and within TTL: never a value from the future. */
  valueAsOf(feature: string, entity: EntityKey, asOf: number): number {
    const def = this.registry.get(feature);
    const list = this.history.get(`${feature}|${entity}`) ?? [];
    let lo = 0, hi = list.length - 1, found: FeatureRow | undefined;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].eventTime <= asOf) { found = list[mid]; lo = mid + 1; } else hi = mid - 1;
    }
    return found && asOf - found.eventTime <= def.ttlMs ? found.value : def.defaultValue;
  }

  pointInTimeJoin<T extends { entity: EntityKey; timestamp: number }>(
    labels: T[],
    features: string[],
  ): (T & Record<string, number>)[] {
    return labels.map((row) => {
      const values: Record<string, number> = {};
      for (const f of features) values[f] = this.valueAsOf(f, row.entity, row.timestamp);
      return { ...row, ...values };
    });
  }

  latest(feature: string): FeatureRow[] {
    return [...this.history.entries()]
      .filter(([key]) => key.startsWith(`${feature}|`))
      .map(([, rows]) => rows[rows.length - 1]);
  }
}

export interface OnlineStore {
  put(feature: string, entity: EntityKey, value: number, eventTime: number): Promise<void>;
  getMany(features: string[], entity: EntityKey): Promise<Map<string, { value: number; eventTime: number }>>;
}

export async function materialize(offline: OfflineStore, online: OnlineStore, features: string[]): Promise<void> {
  for (const feature of features) {
    for (const row of offline.latest(feature)) {
      await online.put(feature, row.entity, row.value, row.eventTime);
    }
  }
}
```

然后，训练和服务通过两条不同的路径，使用同样的特征名称。

```typescript
declare const registry: FeatureRegistry;
declare const offline: OfflineStore;
declare const online: OnlineStore;
declare const fraudModel: { score(features: Record<string, number>): number };

const HOUR = 3_600_000;
registry.register({
  name: "card.txn_count_1h", entity: "card", ttlMs: 2 * HOUR, defaultValue: 0,
  owner: "risk-features", description: "Authorized and declined transactions on the card in the last hour",
});
registry.register({
  name: "card.avg_amount_30d", entity: "card", ttlMs: 48 * HOUR, defaultValue: 0,
  owner: "risk-features", description: "Mean authorized amount in USD over the trailing 30 days",
});

const FRAUD_FEATURES = ["card.txn_count_1h", "card.avg_amount_30d"];

// Training: each labeled transaction sees features as of its own timestamp.
interface LabeledTxn { entity: string; timestamp: number; amount: number; isFraud: boolean }
export function buildTrainingSet(labels: LabeledTxn[]) {
  return offline.pointInTimeJoin(labels, FRAUD_FEATURES);
}

// Serving: the authorization path reads the latest values by card id.
export async function scoreAuthorization(cardId: string, amount: number, now = Date.now()): Promise<number> {
  const stored = await online.getMany(FRAUD_FEATURES, cardId);
  const features: Record<string, number> = { amount };
  for (const name of FRAUD_FEATURES) {
    const def = registry.get(name);
    const hit = stored.get(name);
    features[name] = hit && now - hit.eventTime <= def.ttlMs ? hit.value : def.defaultValue;
  }
  return fraudModel.score(features);
}
```

请注意，在两条路径上，TTL 和默认值都来自注册表。如果一个数据流落后了，导致一个值变得过时，服务会回退到训练时为缺失的历史所使用的同一个默认值，而不是悄悄地给模型喂一个旧的数字。

## 何时使用

- 好几个模型或团队需要相互重叠的特征，例如顾客、商户或产品的聚合。
- 模型根据在请求路径上计算成本很高的特征（滚动计数、长窗口平均值、嵌入）进行实时预测。
- 你已经看到过（或者担心会出现）由重复的特征逻辑所导致的训练-服务偏差。
- 训练数据需要时间点上的正确性，因为标签是在事件发生很久之后才到达的（欺诈、客户流失、信用风险）。
- 你需要治理：针对由敏感数据构建的特征的血缘、所有权和访问控制。

## 何时不使用

- 一个只有少数几个根据请求本身计算的特征的单一模型。用[转换](../转换/)把逻辑与模型打包在一起。
- 只进行批量评分，并且训练和评分在同一个数据仓库中运行同样的 SQL。一个经过充分测试的查询加上[批量服务](../批量服务/)就足够了。
- 早期的实验阶段，那时你还不知道哪些特征是重要的。等特征稳定下来之后再进行规范化。
- 一个没有能力再运维一个有状态平台的小团队。一个托管的服务或者带有清晰约定的普通数据表可能会更合适。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每个特征一个定义，在训练和服务中都使用它 | 需要构建或购买并运维一个规模可观的平台 |
| 时间点连接防止了训练数据中的泄漏 | 流式特征增加了复杂性和失败的方式 |
| 为在线推理提供低延迟的特征访问 | 在线存储增加了成本，并在请求路径上增加了又一个依赖 |
| 特征变得可以被发现和复用 | 共享的特征需要所有权和变更管理，否则一个团队的修改会弄坏另一个团队的模型 |
| 对特征新鲜度和漂移的血缘追踪与监控 | 如果从不淘汰任何东西，可能会助长特征的泛滥 |

核心矛盾在于共享的一致性与团队的自主和速度之间。把特征集中起来消除了重复的逻辑和偏差，但每一个共享的特征都会变成一个其他团队所依赖的接口，这会减缓变更。像对待公共 API 那样对待特征：对它们进行版本管理，给它们指定所有者，有计划地弃用它们，并让团队把实验性的特征保持为私有，直到它们值得共享为止。

## 实现要点

- **存储事件时间，而不是处理时间。** 只有当每一个值都带有它成为事实的那个时间时，时间点连接才能起作用。
- **使用 TTL。** 一个比它的 TTL 更旧的值，无论在训练中还是在服务中，都应当被当作缺失来对待。
- **对定义进行版本管理。** 修改一种计算会产生一个新的特征版本；旧的模型在重新训练之前继续读取旧的版本。
- **谨慎地进行回填。** 当你添加一个特征时，为训练窗口计算历史。要注意，回填的值绝不能使用比它所声称的事件时间更晚到达的数据。
- **监控新鲜度和偏差。** 在物化滞后时发出警报，并把在线特征的分布与训练时的分布进行比较，以捕捉漂移。
- **记录所提供的特征。** 记录每一次预测所使用的确切特征，能为下一个模型提供没有偏差的训练数据。
- **让按需特征保持独立。** 依赖于请求本身的值（交易金额）是在请求时计算的；只有预先计算好的聚合才属于存储。
- **嵌入也适用。** 预先计算好的用户和条目[嵌入](../嵌入/)是一种常见的特征类型。

## 已知应用

- Uber 在 2017 年描述的 Michelangelo 平台包含了一个集中式的特征存储，各个团队在其中创建并共享规范的特征，离线数据存放在一个通过 Spark 和 Hive 查询的 HDFS 数据湖中，而预先计算好的在线特征则存储在 Cassandra 中。
- Feast 是一个开源的特征存储，带有离线和在线存储、一个注册表以及时间点连接。
- 主要的云端机器学习平台，包括 Google Vertex AI、Amazon SageMaker 和 Databricks，都提供了托管的特征存储。
- Tecton 提供了一个由 Michelangelo 团队成员创立的商业特征平台。

## 相关模式

- [转换](../转换/)：通过把预处理与模型打包在一起来保持一致性；特征存储则通过在模型之间共享计算好的特征来做到这一点。
- [机器学习流水线](../机器学习流水线/)：编排从离线存储中读取数据的训练作业。
- [嵌入](../嵌入/)：一种常见的被存储的特征。
- [模型版本控制](../模型版本控制/)：模型必须与它们训练时所用的特征版本联系在一起。
- [无状态服务函数](../无状态服务函数/)：从在线存储中读取数据的在线预测路径。
- [批量服务](../批量服务/)：读取离线存储以进行批量评分。
- [Lambda 架构](../lambda-架构/)：许多特征流水线所遵循的“批处理加流处理”形态。
- [物化视图](../物化视图/)：在线存储实际上是最新特征值的一个物化视图。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年，第 6 章“Reproducibility Design Patterns”。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Jeremy Hermann 和 Mike Del Balso，“Meet Michelangelo: Uber's Machine Learning Platform”，Uber Engineering 博客，2017 年。<https://www.uber.com/blog/michelangelo-machine-learning-platform/>
- D. Sculley 等，“Hidden Technical Debt in Machine Learning Systems”，载于 Advances in Neural Information Processing Systems 28 (NeurIPS 2015)。<https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Chip Huyen，*Designing Machine Learning Systems*，O'Reilly Media，2022 年。
- Feast 文档。<https://docs.feast.dev/>
- Feast 文档，“Point-in-time joins”。<https://docs.feast.dev/getting-started/concepts/point-in-time-joins>
- Wikipedia，“Leakage (machine learning)”。<https://en.wikipedia.org/wiki/Leakage_(machine_learning)>
