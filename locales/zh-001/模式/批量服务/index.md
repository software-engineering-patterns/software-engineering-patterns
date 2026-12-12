---
title: 批量服务
slug: 批量服务
category: ai-and-ml
kind: pattern
summary: 使用分布式数据处理基础设施，按计划在一个大型数据集上运行一个模型，并存储预测结果，使应用程序可以查找它们，而不是调用模型。
aliases:
  - 批量预测
  - 离线推理
  - 预先计算的预测
  - Batch prediction
  - Offline inference
  - Precomputed predictions
tags:
  - machine-learning
  - model-serving
  - batch-processing
  - data-pipelines
related:
  - 无状态服务函数
  - 两阶段预测
  - 机器学习流水线
  - 特征存储
  - lambda-架构
  - 物化视图
  - 竞争消费者
  - 持续模型评估
---
# 批量服务

## 概要

批量服务使用你处理大型数据作业时所用的同一套分布式基础设施，异步地一次为许多记录打分。一个按计划运行的作业不是一次回答一个请求，而是读取数百万个输入，并行地在它们之上运行模型，并把预测写入一张表或一个存储中。然后，应用程序通过一次简单的查找读取预先计算好的结果，这既快速又便宜，代价是预测的新鲜程度只取决于上一次运行。

## 别名

批量预测（batch prediction）、离线推理（offline inference）、批量评分（bulk scoring）、预先计算的预测（precomputed predictions）。云平台把它作为“批量转换”、“批量端点”或“批量预测作业”来销售。

## 意图

当没有任何调用方需要立即得到答案时，通过把推理作为一个[批处理](https://en.wikipedia.org/wiki/Batch_processing)作业来运行，并存储结果以供之后使用，高效而经济地为一大组输入生成预测。

## 问题

一家订阅制企业希望为它的 600 万位顾客中的每一位都得到一个流失分数。挽留团队每天早上使用这些分数来挑选给谁打电话，邮件平台使用它们来选择营销活动的变体，而分析团队根据它们构建每周的仪表盘。这个模型已经作为一个在线端点为支持应用运行着。

第一个方案是遍历顾客表，为每一位顾客调用一次在线端点。以每次调用 20 毫秒、几百个并发请求计算，这需要好几个小时，与来自支持应用的实时流量相竞争，在凌晨 2 点触发自动扩缩到几十个副本，并且在一个副本重启时于中途失败，而没有任何关于哪些顾客已经打过分的记录。与此同时，邮件平台自己也为同样的顾客调用这个端点，所以同一个分数每天被无缘无故地计算两次。

这里没有任何人需要在 100 毫秒之内得到一个分数。他们需要在早上 7 点之前得到全部 600 万个分数，用同一个模型版本一致地计算出来，并且成本尽可能低。

## 背景与制约因素

- **吞吐量比延迟更重要。** 目标是在一个截止时间之前完成数百万次预测，而不是快速回答其中的任何一个。
- **大多数输入变化得很慢。** 顾客特征、产品目录和用户历史每天变化一次，而不是每秒都在变化，所以昨天的预测通常仍然是好的。
- **在线基础设施是错误的工具。** 请求-响应端点是为延迟而优化的，带有每个请求的开销，并且与交互式流量共享。
- **数据平台是为批量工作而构建的。** 分布式引擎能高效地读取、分区和写入巨大的表，并能从工作节点的故障中恢复。
- **使用者之间的一致性。** 几个团队应当在同一天为同一位顾客看到同样的分数。
- **有些预测是为还没有人见过的输入而需要的。** 一个批次只能为它运行时已经存在的东西打分；新顾客或新条目会落入缝隙之中。
- **作业会在中途失败。** 一个长时间的作业必须能够重新启动，而不会重复或损坏结果。

## 解决方案

把推理当作数据流水线中的又一个步骤。按照计划，或者在新数据到达时，一个批处理作业会：

1. 从数据仓库或数据湖中读取要打分的完整输入集（或者只读取发生了变化的那些）。
2. 对它们进行分区，并在每一个分区上并行地运行模型，使用大的批次来充分利用每一个 CPU 或 GPU。
3. 把以输入的标识符为键、并标记了模型版本和运行标识符的预测写入一个存储中。
4. 验证这次运行（行数、分数分布），然后发布它，使使用者原子性地切换到新的结果。

使用者不再调用模型。他们按键查找已存储的预测，这只是一次数据库读取。对于批次中缺失的输入，他们要么使用一个默认值，要么调用一个在线模型作为[回退](../回退/)，要么等待下一次运行。

参与者有：

- **调度器或触发器**：每天、每小时或者在上游数据准备好时启动作业。
- **输入读取器**：大规模地读取特征，常常是从一个[特征存储](../特征存储/)的离线表中读取，以与训练保持一致。
- **评分工作节点**：加载一次模型，并以大的批次并行地为各个分区打分。在工作节点之间分发分区，是[竞争消费者](../竞争消费者/)的一种应用。
- **预测存储**：一张表、一个键值存储或者一个搜索索引，保存着以输入标识符为键的结果。
- **发布器**：验证并原子性地提升一次已完成的运行，使读取者永远不会看到一个写了一半的结果。
- **使用者**：读取已存储预测的应用程序和分析师。

预测存储实际上是“应用于当前数据的模型”的一个[物化视图](../物化视图/)。就像任何物化视图一样，它用新鲜度换取了读取速度。

## 结构

```mermaid
flowchart LR
    Scheduler[Scheduler: daily at 02:00] --> Job[Batch scoring job]
    Warehouse[(Data warehouse: customer features)] --> Job
    Registry[(Model registry)] --> Job
    Job --> W1[Worker: partition 1]
    Job --> W2[Worker: partition 2]
    Job --> W3[Worker: partition N]
    W1 --> Staging[(Predictions, staged by run id)]
    W2 --> Staging
    W3 --> Staging
    Staging --> Validate[Validate and publish run]
    Validate --> Current[(Current predictions)]
    Current --> Retention[Retention dashboard]
    Current --> Email[Email platform]
    Current --> Support[Support app lookup]
```

作业读取输入以及一个固定的模型版本，把工作拆分到各个工作节点上，并在它的运行标识符之下写入一个暂存区。只有在验证之后，发布器才会把“当前”指向新的运行。使用者总是从“当前”读取，所以他们看到的要么是昨天的完整结果，要么是今天的完整结果，永远不会是两者的混合。

## 示例

这个 TypeScript 作业使用键集分页按页为顾客打分，以固定大小的批次和有界的并发度运行推理，以幂等的方式写入结果，记录进度检查点，使一次重新启动能从停下的地方继续，并且只在一次健全性检查之后才发布这次运行。在一个真实的部署中，同样的逻辑常常运行在一个分布式引擎（Spark、Beam 或一个托管的批量端点）之内，每一个工作节点处理一个分区。

```typescript
export interface CustomerFeatures {
  tenureMonths: number;
  monthlySpendUsd: number;
  supportTickets90d: number;
  daysSinceLastLogin: number;
}

export interface CustomerRow {
  customerId: string;
  features: CustomerFeatures;
}

export interface PredictionRow {
  customerId: string;
  churnProbability: number;
  modelVersion: string;
  runId: string;
  scoredAt: string;
}

export interface CustomerSource {
  // Keyset pagination: stable under concurrent inserts, unlike OFFSET.
  readPage(afterCustomerId: string | undefined, limit: number): Promise<CustomerRow[]>;
}

export interface BatchModel {
  readonly version: string;
  predictBatch(features: readonly CustomerFeatures[]): Promise<number[]>;
}

export interface PredictionStore {
  upsertStaged(rows: readonly PredictionRow[]): Promise<void>; // keyed by (runId, customerId)
  loadCheckpoint(runId: string): Promise<string | undefined>;
  saveCheckpoint(runId: string, lastCustomerId: string): Promise<void>;
  stagedStats(runId: string): Promise<{ count: number; meanProbability: number }>;
  publish(runId: string): Promise<void>; // atomically repoint "current" to this run
}

export interface BatchOptions {
  runId: string;
  pageSize: number;
  batchSize: number;
  concurrency: number;
  expectedMinRows: number;
  meanProbabilityRange: [number, number];
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function mapWithConcurrency<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]!);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function runBatchScoring(
  source: CustomerSource,
  model: BatchModel,
  store: PredictionStore,
  options: BatchOptions,
): Promise<{ scored: number; published: boolean }> {
  let cursor = await store.loadCheckpoint(options.runId); // resume after a crash
  let scored = 0;

  for (;;) {
    const page = await source.readPage(cursor, options.pageSize);
    if (page.length === 0) break;

    const scoredAt = new Date().toISOString();
    await mapWithConcurrency(chunk(page, options.batchSize), options.concurrency, async (batch) => {
      const probabilities = await model.predictBatch(batch.map((row) => row.features));
      await store.upsertStaged(
        batch.map((row, i) => ({
          customerId: row.customerId,
          churnProbability: probabilities[i]!,
          modelVersion: model.version,
          runId: options.runId,
          scoredAt,
        })),
      );
    });

    cursor = page.at(-1)!.customerId;
    await store.saveCheckpoint(options.runId, cursor);
    scored += page.length;
  }

  const stats = await store.stagedStats(options.runId);
  const [low, high] = options.meanProbabilityRange;
  if (stats.count < options.expectedMinRows || stats.meanProbability < low || stats.meanProbability > high) {
    console.error(`Run ${options.runId} failed validation`, stats);
    return { scored, published: false }; // keep serving yesterday's predictions
  }
  await store.publish(options.runId);
  return { scored, published: true };
}
```

每晚运行的入口点固定了模型版本，并根据日期推导出运行标识符，所以重新运行同一晚的作业会更新同样的暂存行，而不是创建重复的行。

```typescript
declare const warehouse: CustomerSource;
declare const predictions: PredictionStore;
declare function loadModelFromRegistry(name: string, version: string): Promise<BatchModel>;

const asOf = new Date().toISOString().slice(0, 10);
const model = await loadModelFromRegistry("churn", "2026-11-28");

const result = await runBatchScoring(warehouse, model, predictions, {
  runId: `churn-${asOf}-${model.version}`,
  pageSize: 50_000,
  batchSize: 1_024,
  concurrency: 4,
  expectedMinRows: 5_500_000,
  meanProbabilityRange: [0.02, 0.15],
});
console.log(`Scored ${result.scored} customers; published: ${result.published}`);
```

在读取一侧，使用者进行一次按键查找，并决定如何处理缺失的或过时的结果：

```typescript
interface CurrentPredictions {
  get(customerId: string): Promise<PredictionRow | undefined>;
}

declare const current: CurrentPredictions;

export async function churnScoreFor(customerId: string): Promise<{ score: number; source: "batch" | "default" }> {
  const row = await current.get(customerId);
  const ageHours = row ? (Date.now() - Date.parse(row.scoredAt)) / 3_600_000 : Infinity;
  if (row && ageHours < 48) return { score: row.churnProbability, source: "batch" };
  return { score: 0.05, source: "default" }; // new or unscored customer: use the base rate
}
```

三个属性让这一切变得稳健。写入以运行和顾客为键，所以重试是[幂等](https://en.wikipedia.org/wiki/Idempotence)的。检查点让一个失败的作业可以继续，而不是从头开始。而“先验证后发布”这一步意味着，一个有问题的模型或者一张只有一半数据的输入表永远不会到达使用者那里；他们会继续读取昨天的运行结果。

## 何时使用

- 你需要为一大组已知的输入生成预测（所有顾客、所有产品、所有值得推荐的用户-条目对）。
- 使用者能够容忍几个小时或一天之前的预测。
- 同样的预测被几个使用者使用，或者被需要在数据仓库中使用它们的分析师使用。
- 模型足够昂贵，以至于在专用硬件上以大的批次进行打分，比按请求打分便宜得多。
- 实时请求应当由一次廉价的查找而不是模型推理来服务，以让尾部延迟保持在较低水平。

## 何时不使用

- 输入只在请求时才存在：一个搜索查询、一张刚上传的照片、一笔正在被授权的交易。使用一个[无状态服务函数](../无状态服务函数/)。
- 几分钟之内的新鲜度就很重要。一个昨晚计算出来的欺诈分数，对于一张今天早上才被盗的银行卡毫无用处。
- 输入空间太大，无法枚举，例如每一种可能的用户与查询的组合。改为在批处理中预先计算候选项，然后在线为它们打分。
- 预先计算的预测中只有极小的一部分会被读取。你花钱为数百万条没有人会看的记录打分。
- 你需要能反映用户在一次会话中最新动作的预测，例如“刚刚把这件商品加入购物车的人”。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 利用竞价或空闲容量，以很低的单次预测成本获得非常高的吞吐量 | 在两次运行之间，预测是过时的 |
| 读取是简单的按键查找，延迟可预测并且很低 | 无法为运行时还不存在的输入打分 |
| 为每一个使用者以及分析提供一组一致的结果 | 会计算出一些可能永远不会被读取的预测 |
| 失败是可控的：一次糟糕的运行不会被发布，而昨天的结果仍然保留 | 长时间的作业需要检查点、幂等写入和编排 |
| 减轻了在线基础设施的推理负载 | 结果存储会增长，并需要针对每次运行的保留策略 |

核心矛盾在于新鲜度与成本之间。更频繁地运行作业能让预测保持最新，却会让计算开支成倍增加；运行得更少能节省开支，却会让预测变得过时。许多系统通过把两种模式结合起来解决这个问题，很像[Lambda 架构](../lambda-架构/)把一个批处理层与一个速度层结合起来：每晚对一切进行批量打分，然后在白天用一个在线模型或者一个小型的增量作业刷新那些输入发生了变化的子集。

## 实现要点

- **为每一次运行固定模型版本。** 一次运行必须只使用一个模型版本，并把它与每一行一起记录下来。在运行中途混用版本会让结果无法解释。
- **读取与训练时所用的同样的特征。** 从一个特征存储的离线表中读取，或者使用共享的转换代码，能避免训练-服务偏差。
- **积极地进行批处理。** 在几百或几千个样本的批次上进行推理，比一次一个要高效得多，尤其是在 GPU 上。根据内存来调整批次的大小。
- **让写入是幂等的，让运行是原子性的。** 以运行和输入标识符作为暂存行的键，并通过切换一个指针、一个视图或一个表别名来进行发布。
- **在发布之前进行验证。** 把行数、空值率和分数分布与上一次运行进行比较。平均分数的突然跃升常常是一个上游的数据缺陷，而不是世界发生了变化。
- **在可以的时候只为发生了变化的东西打分。** 对自上次运行以来特征发生了变化的输入进行增量打分，可以大幅削减成本；当模型发生变化时，进行一次完整的重新打分。
- **保留被打分的输入。** 把所用的特征与每一个预测一起存储，正是之后能够为[持续模型评估](../持续模型评估/)与结果进行比较的基础。
- **在流水线中进行编排。** 批量打分属于[机器学习流水线](../机器学习流水线/)，位于训练和特征计算的下游，并带有重试和警报。

## 已知应用

- Amazon SageMaker Batch Transform 在 Amazon S3 中的一个数据集上运行一个模型，而无需一个持久的端点。
- Azure Machine Learning 批量端点在计算集群上并行地对大型数据运行评分作业。
- Google Cloud 为 Vertex AI 模型提供了批量预测作业，而 BigQuery ML 的 `ML.PREDICT` 函数直接用 SQL 为表打分。
- Spark 和 Apache Beam 流水线通常会把模型应用于整张表，并且常常在每一个工作节点上只加载一次模型。
- 推荐系统经常在批处理中为每一位用户预先计算候选推荐，然后在线对它们进行排序或过滤。

## 相关模式

- [无状态服务函数](../无状态服务函数/)：在线的对应物；当输入在请求时才到达，或者新鲜度很重要时使用它。
- [两阶段预测](../两阶段预测/)：当细致的结果可以等待时，可以把批量服务用作它的第二阶段。
- [Lambda 架构](../lambda-架构/)：把批处理结果与一个实时层结合起来，这是弥补批处理过时性的一种常见方式。
- [物化视图](../物化视图/)：预先计算的预测存储背后的通用思想。
- [竞争消费者](../竞争消费者/)：评分工作在许多工作节点之间进行分发的方式。
- [机器学习流水线](../机器学习流水线/)：经过编排的工作流，批量打分是其中的一个步骤。
- [特征存储](../特征存储/)：批量打分和在线打分的一致的特征来源。
- [持续模型评估](../持续模型评估/)：把已存储的预测与之后的结果连接起来，以跟踪准确率。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年，第 5 章“Batch Serving”。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Jeffrey Dean 和 Sanjay Ghemawat，“MapReduce: Simplified Data Processing on Large Clusters”，OSDI 2004。<https://www.usenix.org/legacy/events/osdi04/tech/dean.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 10 章“Batch Processing”。
- Nathan Marz 和 James Warren，*Big Data: Principles and Best Practices of Scalable Realtime Data Systems*，Manning，2015 年。
- Microsoft，“What are batch endpoints?”，Azure Machine Learning 文档。<https://learn.microsoft.com/en-us/azure/machine-learning/concept-endpoints-batch>
- Amazon Web Services，“Batch transform for inference with Amazon SageMaker AI”。<https://docs.aws.amazon.com/sagemaker/latest/dg/batch-transform.html>
- Chip Huyen，*Designing Machine Learning Systems*，O'Reilly Media，2022 年，第 7 章“Model Deployment and Prediction Service”。<https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
- Wikipedia，“Batch processing”。<https://en.wikipedia.org/wiki/Batch_processing>
