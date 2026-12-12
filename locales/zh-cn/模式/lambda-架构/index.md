---
title: Lambda 架构
slug: lambda-架构
category: data
kind: pattern
summary: 把一个不可变的主数据集处理两次，一次由一个缓慢而准确的批处理层处理，一次由一个快速而近似的速度层处理，并在查询时合并它们的视图。
aliases:
  - Lambda
tags:
  - big-data
  - stream-processing
  - batch-processing
  - analytics
related:
  - kappa-架构
  - 流处理
  - mapreduce
  - 事件溯源
  - 物化视图
  - 数据湖
  - 数据湖仓
  - 命令查询职责分离
---
# Lambda 架构

## 概要

Lambda 架构由 Nathan Marz 描述，它用两条并行的路径在大数据之上计算结果。一个批处理层根据一个由曾经收到的所有数据组成的不可变日志，定期地重新计算完整的、准确的视图。一个速度层只处理最近的数据，以增量的、低延迟的方式，覆盖批处理层尚未到达的那几个小时。一个服务层通过把批处理视图与实时视图合并起来回答查询。

## 别名

Lambda。这个名字与 AWS Lambda 或者编程语言中的 lambda 表达式无关，尽管这个模式确实依赖于一个函数式的思想：每一个视图都是一个关于全部数据的纯函数。

## 意图

在非常大的、持续增长的数据集之上提供低延迟的答案，同时让系统能够应对人为和软件的错误，方法是让权威的结果成为根据不可变的原始数据进行的一次纯粹的重新计算，并把快速的、增量的、容易出错的处理限制在一个小的、可丢弃的窗口之内。

## 问题

一个广告平台必须向每一个广告主展示他们的广告活动在过去 90 天里按小时统计获得了多少次展示和点击。流量大约是每秒一百万个事件。广告主期望今天的数字在几秒钟之内更新，并且他们是按照同样的数字被计费的，所以总数必须是正确的。

第一个设计使用了一个增量的流处理器，它为每一个事件更新一个数据库中的计数器。它很快，并且恰好以增量系统出错的那些方式出了错。一次带有缺陷的部署在两个小时之内重复计算了点击；被损坏的计数器无法被修复，因为原始事件没有被保留下来。一次网络分区导致了被应用了两次的重试。每一次模式变更都需要对数十亿个可变的计数器进行一次小心的原地迁移。

一个纯粹的批处理设计，每隔几个小时用 [MapReduce](../mapreduce/) 根据原始日志重新计算一切，会是正确的、可修复的，但会落后几个小时，而产品无法接受这一点。

## 背景与制约因素

- **延迟与正确性。** 用户想要新鲜的数字；计费想要精确的数字。
- **对人为错误的容错。** 缺陷会被发布出去。如果事实的唯一副本是被一个缺陷损坏了的可变状态，恢复就是不可能的。
- **规模。** 数据量排除了在每一次查询时重新计算一切的可能。
- **当时的工具。** 当这个模式被描述时（大约在 2011 年），诸如 [Apache Storm](https://en.wikipedia.org/wiki/Apache_Storm) 之类的流处理器提供至少一次的投递，几乎不支持恰好一次的状态或重新处理，而 [Apache Hadoop](https://en.wikipedia.org/wiki/Apache_Hadoop) 的批处理作业是可靠的，但很慢。
- **运维的代价。** 每一条额外的处理路径都必须被构建、部署、监控，并与其他路径保持一致。

## 解决方案

围绕着一个不可变的主数据集，把系统拆分为三层。

- **批处理层。** 存储主数据集：每一个原始事件，只追加，永远不被更新。定期运行[批处理](https://en.wikipedia.org/wiki/Batch_processing)作业，从零开始重新计算批处理视图，作为关于全部数据的纯函数。因为每一次重新计算都从原始数据开始，所以一个缺陷可以通过纠正代码并重新运行来修复。
- **服务层。** 为批处理视图建立索引，并为随机读取提供服务。它由批处理层批量加载，并在一个新的批处理视图准备好时被以原子的方式替换，所以它不需要随机写入。
- **速度层。** 用[流处理](../流处理/)消费同一个事件流，并维护只覆盖比最后一次完成的批处理运行更新的数据的实时视图。它的视图是增量的，并且可能是近似的。当一次批处理运行赶上来时，相应的速度层状态就会被丢弃，所以其中的任何错误都是短暂的。

一次查询会把两者合并起来：结果 = merge(批处理视图, 实时视图)。Marz 和 Warren 的书中的基本等式是 query = function(all data)，而批处理层和速度层是在不同的时间范围之上计算那个函数的两种方式。

## 结构

```mermaid
flowchart LR
    E[Event stream] --> M[(Master dataset: immutable, append-only)]
    E --> SL[Speed layer: incremental stream processing]
    M --> BL[Batch layer: recompute views from all data]
    BL --> SV[(Serving layer: batch views)]
    SL --> RT[(Real-time views)]
    Q[Query] --> SV
    Q --> RT
    SV --> MG{Merge}
    RT --> MG
    MG --> A[Answer]
```

每一个事件都去往两个地方：被追加到主数据集，并被速度层处理。批处理层按计划运行；每一次运行都产生一直完整到一个边界时间戳的视图。速度层覆盖那个边界之后的一切。在查询时，服务层返回直到边界的批处理结果，并加上边界之后的实时结果。当下一次批处理运行完成时，边界向前移动，而速度层丢弃它不再需要的状态。

## 示例

下面的 TypeScript 展示了让 Lambda 得以工作的查询一侧的逻辑，用于按小时统计广告活动的点击：一个带有边界的批处理视图，一个只统计边界之后的事件、并在边界移动时让状态过期的速度层，以及一个合并它们的查询。批处理计算本身会作为一个在主数据集之上的 Spark 或 MapReduce 作业运行；在这里它是一个纯函数，使它的角色是清晰的。

```typescript
interface ClickEvent {
  eventId: string;
  campaignId: string;
  occurredAt: number; // epoch milliseconds
}

type HourKey = `${string}@${number}`; // campaignId@hourStartMs

const HOUR = 3_600_000;
const hourOf = (ms: number): number => Math.floor(ms / HOUR) * HOUR;
const keyOf = (campaignId: string, hourStart: number): HourKey => `${campaignId}@${hourStart}`;

interface BatchView {
  horizon: number; // complete for every event with occurredAt < horizon
  counts: ReadonlyMap<HourKey, number>;
}

/** Batch layer: a pure function of the whole master dataset. Rerun to fix bugs. */
function computeBatchView(masterDataset: Iterable<ClickEvent>, horizon: number): BatchView {
  const seen = new Set<string>();
  const counts = new Map<HourKey, number>();
  for (const e of masterDataset) {
    if (e.occurredAt >= horizon || seen.has(e.eventId)) continue; // exact dedupe
    seen.add(e.eventId);
    const k = keyOf(e.campaignId, hourOf(e.occurredAt));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return { horizon, counts };
}

/** Speed layer: incremental, recent data only, disposable. */
class SpeedLayer {
  private counts = new Map<HourKey, number>();
  private horizon = 0;

  onEvent(e: ClickEvent): void {
    if (e.occurredAt < this.horizon) return; // batch layer already owns this range
    const k = keyOf(e.campaignId, hourOf(e.occurredAt));
    this.counts.set(k, (this.counts.get(k) ?? 0) + 1); // at-least-once: may overcount briefly
  }

  /** Called when a new batch view is published; drops state the batch now covers. */
  advanceHorizon(horizon: number): void {
    this.horizon = horizon;
    for (const k of this.counts.keys()) {
      const hourStart = Number(k.slice(k.lastIndexOf("@") + 1));
      if (hourStart + HOUR <= horizon) this.counts.delete(k);
    }
  }

  countFor(campaignId: string, hourStart: number): number {
    return this.counts.get(keyOf(campaignId, hourStart)) ?? 0;
  }
}

class ServingLayer {
  private view: BatchView = { horizon: 0, counts: new Map() };

  constructor(private readonly speed: SpeedLayer) {}

  publish(view: BatchView): void {
    this.view = view; // atomic swap of the whole batch view
    this.speed.advanceHorizon(view.horizon);
  }

  /** Merge: batch is authoritative before the horizon, speed covers the rest. */
  clicks(campaignId: string, fromHour: number, toHour: number): Map<number, number> {
    const result = new Map<number, number>();
    for (let h = hourOf(fromHour); h <= hourOf(toHour); h += HOUR) {
      const fromBatch = this.view.counts.get(keyOf(campaignId, h)) ?? 0;
      const fromSpeed = h + HOUR > this.view.horizon ? this.speed.countFor(campaignId, h) : 0;
      result.set(h, fromBatch + fromSpeed);
    }
    return result;
  }
}

// Usage
const master: ClickEvent[] = [];
const speed = new SpeedLayer();
const serving = new ServingLayer(speed);

function ingest(e: ClickEvent): void {
  master.push(e);     // in production: append to the data lake
  speed.onEvent(e);   // in production: a stream processor consuming the same topic
}

function nightlyBatch(now: number): void {
  const horizon = hourOf(now); // only whole hours, so each hour has one owner
  serving.publish(computeBatchView(master, horizon));
}

const t0 = Date.UTC(2026, 11, 10, 9);
ingest({ eventId: "e1", campaignId: "winter-sale", occurredAt: t0 + 60_000 });
ingest({ eventId: "e1", campaignId: "winter-sale", occurredAt: t0 + 60_000 }); // duplicate delivery
ingest({ eventId: "e2", campaignId: "winter-sale", occurredAt: t0 + HOUR + 5_000 });

console.log(serving.clicks("winter-sale", t0, t0 + HOUR)); // speed layer: 2 then 1 (overcounted)
nightlyBatch(t0 + HOUR + 10_000);
console.log(serving.clicks("winter-sale", t0, t0 + HOUR)); // batch fixed the first hour: 1 then 1
```

那次重复投递以缩影的方式展示了这个模式的承诺。速度层多计算了第一个小时，因为它负担不起在全部历史之上的精确去重。当批处理运行越过那个小时时，批处理视图的精确计数取代了它，而速度层丢弃了它现在已经多余的状态。错误只存活到下一次批处理为止。

## 何时使用

- 你需要在同一个大型数据集之上既有低延迟的结果，又有精确的、可重现的结果，而你的流式技术栈本身无法提供恰好一次的、可重新处理的状态。
- 根据原始数据进行的批处理重新计算是你防范缺陷的主要手段，而你希望在两次运行之间有新鲜的数字。
- 批处理逻辑已经存在了（例如在一个成熟的 Spark 或 SQL 管道之中），而你正在为最近的几个小时添加一个实时视图。
- 近似的实时数字是可以接受的，只要它们在之后被纠正，例如为今天显示“临时”值的仪表板。

## 何时不使用

- 你的流处理器支持恰好一次的状态、事件时间窗口以及从一个被保留的日志中重放。那么一条单一的流式路径，即 [Kappa 架构](../kappa-架构/)，可以用一个代码库提供同样的正确性。
- 批处理的延迟是可以接受的。如果几个小时之前的结果就可以，就只运行批处理层。
- 团队无法维护同一个业务逻辑的两个实现并让它们保持一致。批处理代码与速度层代码之间的分歧是最常见的 Lambda 故障。
- 你的平台是一个[数据湖仓](../数据湖仓/)，它的表既接受流式写入，又为批处理读取提供服务；一个带有增量处理的管道通常可以覆盖这两种需求。
- 数据量足够适中，以至于一个带有[物化视图](../物化视图/)的单一数据库就可以快速地回答查询。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 不可变的主数据集让错误可以通过重新计算来恢复 | 同样的逻辑在两个框架中被实现了两次，而它们会逐渐偏离 |
| 来自速度层的低延迟结果 | 查询时的合并逻辑增加了复杂性以及微妙的边界缺陷 |
| 速度层的错误是暂时的；批处理会覆盖它们 | 需要部署、监控、扩展和付费的两个系统 |
| 批处理视图很容易提供服务（批量加载，没有随机写入） | 当批处理结果取代实时数字时，后者会发生可见的变化 |
| 可以与缺少恰好一次保证的流式工具一起工作 | 它最初的大部分动机已经被更新的流处理器消除了 |

核心矛盾在于通过重新计算获得的正确性与把工作做两遍的代价之间。Lambda 接受一个双重实现，以同时获得新鲜度和一条通往正确答案的可靠路径。Jay Kreps 2014 年的批评引入了 Kappa 架构，它认为批处理路径之所以存在，只是因为流处理器太弱了，而一个能够重放一个被保留的日志的流处理器可以完成两项工作。从那时起，诸如 [Apache Flink](https://en.wikipedia.org/wiki/Apache_Flink) 和 Spark Structured Streaming 之类的引擎让这个论点变得更加有力。当你已经拥有一个值得信任的批处理管道，并且只需要在其之上有一个薄薄的、可丢弃的速度层时，Lambda 仍然是合理的。

## 实现要点

- **共享业务逻辑。** 把核心的转换只编写一次，并在两层中运行它们，例如使用一个支持用同样的代码进行批处理和流式处理的框架（Apache Beam、Spark），或者根据一个声明式的定义生成两者。
- **精确地定义边界。** 批处理视图必须准确地说明它们包含了哪些事件。把边界对齐到完整的窗口，就像示例对小时所做的那样，使没有任何窗口被分割到两层之间。
- **选择事件时间而不是处理时间。** 迟到的事件必须落入正确的窗口；批处理层会自然地处理它们，而速度层需要一个针对它们的策略。
- **让主数据集是不可变的并且完整的。** 存储原始事件，永远不要存储聚合。一个[数据湖](../数据湖/)的原始区或者一个长期保留的日志是通常的归宿。
- **以原子的方式替换批处理视图。** 发布一个新的版本并把读者切换到它；永远不要在原地更新一个服务视图。
- **持续地进行核对。** 一旦批处理赶上来，就把速度层的结果与批处理结果进行比较，并在出现漂移时发出告警。那衡量了用户会看到他们的数字发生多大的变化。

## 已知应用

- Nathan Marz 在 BackType 和 Twitter 构建分析系统时发展了这些思想，他在那里还创建了 Apache Storm，并在一篇 2011 年的博客文章以及与 James Warren 合著的书 *Big Data* 中描述了它们。
- 许多 Hadoop 时代的分析平台把 Hadoop 或 Spark 批处理作业与 Storm、Samza 或 Spark Streaming 速度层配对使用；Microsoft 的 Azure 架构中心把 Lambda 架构和 Kappa 架构描述为参考性的大数据设计。
- 诸如 Apache Druid 之类的系统，它们把以批处理方式构建的历史段与对最近数据的实时摄取结合在一起，遵循同样的在查询时进行的批处理加实时合并。

## 相关模式

- [Kappa 架构](../kappa-架构/)：移除了批处理层，并通过让日志重新经过流处理器来进行重新处理。
- [流处理](../流处理/)：速度层所使用的技术。
- [MapReduce](../mapreduce/)：批处理层的经典引擎。
- [事件溯源](../事件溯源/)：在应用程序规模上的同一个思想：一个不可变的事件日志作为事实来源，视图根据它派生出来。
- [物化视图](../物化视图/)：批处理视图和实时视图是在主数据集之上的物化视图。
- [数据湖](../数据湖/)：主数据集通常的存储。
- [数据湖仓](../数据湖仓/)：一个让一张表同时服务于流式处理和批处理的平台，减少了对两条路径的需要。
- [命令查询职责分离](../命令查询职责分离/)：同样把写模型（不可变的事实）与预先计算好的读模型分离开来。

## 参考文献与延伸阅读

- Nathan Marz 和 James Warren，*Big Data: Principles and best practices of scalable realtime data systems*，Manning，2015 年。<https://www.manning.com/books/big-data>
- Nathan Marz，“How to beat the CAP theorem”，2011 年。<http://nathanmarz.com/blog/how-to-beat-the-cap-theorem.html>
- Jay Kreps，“Questioning the Lambda Architecture”，O'Reilly Radar，2014 年。<https://www.oreilly.com/radar/questioning-the-lambda-architecture/>
- Microsoft，“Big data architectures”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/databases/guide/big-data-architectures>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 11 章讨论了 Lambda 架构以及统一批处理和流处理。<https://dataintensive.net/>
- Tyler Akidau、Slava Chernyak 和 Reuven Lax，*Streaming Systems*，O'Reilly，2018 年。
- Wikipedia，“Lambda architecture”。<https://en.wikipedia.org/wiki/Lambda_architecture>
