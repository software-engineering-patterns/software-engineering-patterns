---
title: Kappa 架构
slug: kappa-架构
category: data
kind: pattern
summary: 把一个不可变的、可重放的日志视为记录系统，并让每一个计算，无论是实时的还是历史的，都经过一条流处理路径。
aliases:
  - 以日志为中心的架构
  - Log-centric architecture
tags:
  - streaming
  - event-log
  - data-pipelines
  - reprocessing
related:
  - lambda-架构
  - 流处理
  - 事件溯源
  - 变更数据捕获
  - 物化视图
  - 窗口化
  - 水印
  - 命令查询职责分离
---
# Kappa 架构

## 概要

Kappa 架构把所有传入的数据保存在一个持久的、只追加的日志之中，并用一个单一的流处理作业根据那个日志派生出每一个输出。当逻辑变化时，你不需要运行一个单独的批处理系统：你从日志的开头启动同一个作业的一个新版本，让它赶上来，然后把读者切换到它的输出。一个代码库，一种处理模型，而历史只是一个你从一个更早的偏移量开始读取的流。

## 别名

以日志为中心的架构（log-centric architecture）。Jay Kreps 在 2014 年创造了“Kappa”这个名字，有意地与 [Lambda 架构](../lambda-架构/)形成对比，而人们常常把这个思想简单地描述为“从日志中重新处理”。

## 意图

从一条处理路径中同时获得低延迟的结果以及正确的、可重新计算的历史，使你只维护你的业务逻辑的一个实现，而不是两个逐渐偏离的实现。

## 问题

假设你运营着一个在线交易市场，并需要一个卖家仪表板，显示每个卖家每小时的收入，并在几秒钟之内更新。你还需要这些数字是正确的：退款会迟到，货币换算中的一个缺陷被修复了，而财务希望用纠正后的规则重新计算上个季度。

经典的答案，Lambda 架构，并排运行两个系统。一个批处理层（比如说，在数据湖之上的每晚的 Spark 作业）根据原始数据重新计算一切，并被视为事实。一个速度层（一个流式作业）产生近似的、最近的数字，直到批处理赶上来。一个服务层把两者合并起来。

一年之后，团队在两个框架中有了“每个卖家每小时的收入”的两个实现，带着两套测试。流式版本以一种方式处理退款，而批处理版本以另一种方式处理。每一次变更都要发布两次，而当批处理视图取代速度视图时，仪表板偶尔会跳变。调试一个差异意味着要阅读两个代码库，并问哪一个是错的。批处理层的存在，主要是因为没有人相信流式作业是可以重新处理的。

Kappa 提出的问题很简单：如果你的流处理器能够读取完整的历史并产生正确的结果，为什么还要保留批处理层呢？

## 背景与制约因素

- **一份逻辑，一个地方。** 在批处理和流式代码之间重复的业务逻辑会产生偏离，而偏离会表现为互相矛盾的数字。
- **低延迟很重要。** 用户期望的是几秒钟，而不是明天早上。
- **逻辑会变化。** 缺陷会被修复，定义会改变，所以你必须能够用新的代码重新计算历史。
- **存储是廉价的；重放时的计算并不是免费的。** 在一个日志中保留数月或数年的原始事件是负担得起的，但重放它们需要时间和容量。
- **顺序和迟到的数据是真实存在的。** 事件会乱序到达，而一个正确的流式作业必须用事件时间、窗口和水印来处理这一点。
- **运维的简单性与专门的工具。** 一个技术栈更容易运行，但有些工作负载（大型的临时连接、模型训练）在批处理引擎中更自然。

## 解决方案

让一个不可变的、分区的、可重放的日志成为事实来源，并把每一个派生的数据集视为由一个流处理器计算出来的、那个日志的一个[物化视图](../物化视图/)。

参与者有：

- **事件日志**：一个持久的、有序的、只追加的日志（例如 Apache Kafka 或 Apache Pulsar），带有足够长的保留期，可以重建你所关心的一切，要么通过无限期地保留事件，要么通过对带键的数据使用日志压缩。
- **生产者**：向日志追加事实的服务，常常是通过[变更数据捕获](../变更数据捕获/)或[事务发件箱](../事务发件箱/)。
- **流处理作业**：业务逻辑的一个带版本的实现，从日志中读取并写入结果。它在事件时间中工作，并且是确定性的，所以重放同样的输入会产生同样的输出。
- **服务存储**：一个为读者持有作业输出表的数据库、搜索索引或缓存。
- **版本切换**：告诉读者哪一张输出表是当前的那个机制（一个配置值、一个数据库视图、一个别名）。

重新处理是这样进行的。要改变逻辑，你在版本 1 旁边部署作业版本 2。版本 2 从偏移量零（或者从你需要的最旧的偏移量）开始，并写入一张新的输出表。当它赶上了日志的头部时，你把读者指向新的表，然后停止版本 1 并删除它的输出。没有任何东西在原地被修改，所以回滚意味着把读者指回去。

## 结构

```mermaid
flowchart LR
    P1[Order service] --> L[(Immutable event log)]
    P2[Refund service] --> L
    L --> J1[Job v1: live]
    L --> J2[Job v2: replaying from offset 0]
    J1 --> T1[(revenue_v1)]
    J2 --> T2[(revenue_v2)]
    T1 --> A{Current alias}
    T2 -.after catch-up.-> A
    A --> D[Seller dashboard]
```

生产者向日志追加事实，并且永远不会更新它们。作业 v1 服务于当前的流量。当逻辑变化时，作业 v2 把同一个日志重放到一张新的表中。一旦 v2 赶上来，别名就会切换，而读者永远不会看到一张只构建了一半的表。虚线的边是整个设计中唯一的协调步骤。

## 示例

下面的应用程序一侧的 TypeScript 是一个确定性的、带版本的流式作业。它消费订单和退款事件，在事件时间中按卖家和小时聚合收入，并向一张带版本的输出表写入幂等的 upsert。同样的代码服务于实时流量和完整的重放；只有起始偏移量和输出表有所不同。

```typescript
type MarketplaceEvent =
  | { type: "OrderPaid"; eventId: string; sellerId: string; amountCents: number; currency: string; occurredAt: string }
  | { type: "OrderRefunded"; eventId: string; sellerId: string; amountCents: number; currency: string; occurredAt: string };

interface LogRecord {
  partition: number;
  offset: bigint;
  value: MarketplaceEvent;
}

interface EventLog {
  read(topic: string, fromOffset: "earliest" | "committed", groupId: string): AsyncIterable<LogRecord>;
  commit(groupId: string, partition: number, offset: bigint): Promise<void>;
}

interface RevenueStore {
  upsertHourly(table: string, sellerId: string, hourStart: string, deltaCents: number, eventId: string): Promise<void>;
  setCurrentTable(alias: string, table: string): Promise<void>;
  lagBehindHead(groupId: string): Promise<number>;
}

interface FxRates {
  toUsdCents(amountCents: number, currency: string, at: Date): number;
}

const JOB_VERSION = 2; // bump when the logic changes; v2 fixed refund currency conversion

function hourBucket(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

// Pure and deterministic: same event in, same delta out, live or during replay.
export function revenueDelta(event: MarketplaceEvent, fx: FxRates): { sellerId: string; hour: string; cents: number } {
  const at = new Date(event.occurredAt); // event time, never wall-clock time
  const usd = fx.toUsdCents(event.amountCents, event.currency, at);
  const sign = event.type === "OrderRefunded" ? -1 : 1;
  return { sellerId: event.sellerId, hour: hourBucket(event.occurredAt), cents: sign * usd };
}

export async function runRevenueJob(log: EventLog, store: RevenueStore, fx: FxRates, replay: boolean): Promise<void> {
  const groupId = `seller-revenue-v${JOB_VERSION}`;
  const table = `seller_revenue_hourly_v${JOB_VERSION}`;
  let processed = 0;

  for await (const record of log.read("marketplace-events", replay ? "earliest" : "committed", groupId)) {
    const delta = revenueDelta(record.value, fx);
    // The store deduplicates on eventId, so a redelivered event is a no-op.
    await store.upsertHourly(table, delta.sellerId, delta.hour, delta.cents, record.value.eventId);

    if (++processed % 1_000 === 0) {
      await log.commit(groupId, record.partition, record.offset + 1n);
      if (replay && (await store.lagBehindHead(groupId)) < 100) {
        await store.setCurrentTable("seller_revenue_hourly", table); // cut readers over once caught up
        replay = false;
      }
    }
  }
}
```

有几个细节承载着这个模式。`revenueDelta` 使用 `occurredAt`，而不是 `Date.now()`，所以几个月之后的一次重放会把每一个事件放入同一个小时桶。汇率是按照事件时间查找的，这就是为什么在 v2 中修复换算缺陷会产生被纠正的历史。写入是[幂等的](https://en.wikipedia.org/wiki/Idempotence)，以 `eventId` 为键（参见[幂等接收者](../幂等接收者/)），所以在重放期间的至少一次投递不会造成重复计数。而切换是通过一个别名进行的，永远不是通过重写 v1 的表。

在基础设施方面，主题 `marketplace-events` 需要覆盖你完整的重新计算范围的保留期、足够多的分区以进行并行的重放，以及每一个作业版本一个消费者组，使 v1 和 v2 保持独立的偏移量。

## 何时使用

- 你的派生数据可以被表达为一个关于一个有序事件历史的函数，而同样的逻辑同时服务于“现在”和“重新计算一切”。
- 你已经在运行，或者愿意运行，一个带有长保留期的持久日志作为核心基础设施。
- 你有一个 Lambda 架构，它的批处理层和速度层不断地产生分歧，而你想要一个实现。
- 延迟要求是秒级到分钟级，而正确性要求包括在逻辑变化之后重新计算历史。
- 你的输出是可以并排重建并进行替换的视图，例如仪表板、搜索索引、特征表或读模型。

## 何时不使用

- 你的大部分工作负载是在大型历史数据集之上的临时分析（复杂的连接、探索性的 SQL）。一个数据仓库或[数据湖仓](../数据湖仓/)更合适。
- 重放完整的历史需要好几天，而你负担不起为两个作业版本准备的并行容量；考虑快照加上部分重放，或者保留一条批处理路径。
- 事实来源是一个没有人会把它变成一个事件流的可变关系型数据库，而每日的新鲜度就足够了。一个定时的[抽取-转换-加载](../抽取-转换-加载/)作业更简单。
- 你的逻辑依赖于在重放时无法被重现的外部状态（例如，调用一个实时的定价 API），所以一次重放不会产生同样的答案。
- 法规要求从历史中删除个人数据，而你没有在一个不可变的日志中通过加密粉碎或压缩来履行这一点的计划。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 业务逻辑只有一个实现，而不是两个 | 需要长的日志保留期以及足够快地进行重放的吞吐量 |
| 来自同样的代码的低延迟输出和正确的历史 | 重放会与实时流量争夺资源，除非你准备了额外的容量 |
| 逻辑变更变成了“部署 v2、重放、切换别名”，回滚很容易 | 流式作业必须是确定性的并且能感知事件时间，这需要纪律 |
| 派生的存储是可丢弃的，所以你可以廉价地添加新的视图 | 一些具有批处理形态的工作负载作为流来处理很笨拙 |
| 清晰的血缘：每一个输出都是一个关于日志的函数 | 从一个不可变的日志中删除数据很难 |

核心矛盾在于代码的简单性与重新处理的代价之间。Kappa 去掉了第二个代码库，但它把负担转移到了日志和流处理器上：日志必须持有足够的历史，而处理器必须足够快地重放它，使一次逻辑变更是一个例行的下午，而不是一个长达一周的项目。尽早测量你的重放吞吐量。如果一次完整的重放很快，Kappa 通常是一个明显的胜利；如果它慢得令人痛苦，就在删除批处理层之前，先在快照、压缩和并行性上进行投入。

## 实现要点

- **在各处使用事件时间。** 按处理时间进行分桶会让重放产生不同的结果。把事件时间与[窗口化](../窗口化/)和[水印](../水印/)配对使用，以处理迟到的数据。
- **一起为作业、消费者组和输出表设置版本。** 一个共享的名字会让并排重放变得不可能。
- **让外部查找保持可重现。** 如果富化数据随着时间而变化（汇率、商品目录），就把它也放入日志之中，或者按照事件时间查找它。
- **显式地规划保留。** 要么在分层存储中永远保留原始事件，要么对以实体为键的主题使用日志压缩，并接受你只能重建最新的状态，而不是每一个中间值。
- **对重放进行限流。** 一次重放以全速读取，可能会让实时消费者得不到代理的带宽。使用配额，或者为历史读取使用一个单独的集群。
- **用录制的流进行测试。** 把一个固定的事件序列送入纯粹的转换，并断言输出。然后在你允许的迟到范围之内打乱同一个序列并重放它，以证明对顺序不敏感。
- **处理个人数据。** 用针对每个主体的密钥加密个人字段，使你可以通过删除密钥来“遗忘”一个人，这种技术常常被称为加密粉碎。

## 已知应用

- LinkedIn，Jay Kreps 和他的同事在那里围绕着把日志作为一种统一抽象的思想构建了 Apache Kafka 和 Apache Samza。
- Apache Kafka Streams 和 ksqlDB，它们把表视为变更日志主题的物化，可以通过重放这些主题来重建。
- Apache Flink，它的文档把它定位为用一个 API 处理无界流和有界流，而这正是 Kappa 所依赖的处理模型。
- Uber 在它的工程博客上描述了针对流式管道的 Kappa 风格的回填，在历史数据之上重用流式作业，而不是维护单独的批处理代码。

## 相关模式

- [Lambda 架构](../lambda-架构/)：Kappa 用一条单一的流式路径所取代的双路径设计。
- [流处理](../流处理/)：Kappa 所构建于其上的处理模型；Kappa 是一个关于让它成为唯一路径的架构决策。
- [事件溯源](../事件溯源/)：同样的“日志是事实，状态是派生出来的”思想，应用于一个服务之内，而不是跨越一个分析平台。
- [变更数据捕获](../变更数据捕获/)：把现有的数据库变成 Kappa 所需要的事件日志的通常方式。
- [物化视图](../物化视图/)：每一个 Kappa 输出都是一个物化视图，通过重放日志来重建。
- [命令查询职责分离](../命令查询职责分离/)：CQRS 中的读模型常常以 Kappa 的风格来维护。
- [窗口化](../窗口化/)和[水印](../水印/)：让事件时间聚合在实时处理和重放期间都保持正确的工具。

## 参考文献与延伸阅读

- Jay Kreps，“Questioning the Lambda Architecture”，O'Reilly Radar，2014 年。为 Kappa 命名的那篇文章。<https://www.oreilly.com/radar/questioning-the-lambda-architecture/>
- Jay Kreps，“The Log: What every software engineer should know about real-time data's unifying abstraction”，LinkedIn 工程博客，2013 年。
- Jay Kreps，*I Heart Logs: Event Data, Stream Processing, and Data Integration*，O'Reilly Media，2014 年。<https://www.oreilly.com/library/view/i-heart-logs/9781491909379/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 11 章“Stream Processing”。<https://dataintensive.net/>
- Tyler Akidau、Slava Chernyak 和 Reuven Lax，*Streaming Systems*，O'Reilly Media，2018 年。<https://www.oreilly.com/library/view/streaming-systems/9781491983867/>
- Nathan Marz 和 James Warren，*Big Data: Principles and best practices of scalable realtime data systems*，Manning，2015 年。Lambda 架构的来源，对于对比很有用。<https://www.manning.com/books/big-data>
- Microsoft，“Big data architectures”，Azure 架构中心，其中描述了 Lambda 和 Kappa 两者。<https://learn.microsoft.com/en-us/azure/architecture/databases/guide/big-data-architectures>
- Apache Kafka 文档，“Kafka Streams”。<https://kafka.apache.org/documentation/streams/>
- Wikipedia，“Lambda architecture”，其中也介绍了 Kappa 这一替代方案。<https://en.wikipedia.org/wiki/Lambda_architecture>
