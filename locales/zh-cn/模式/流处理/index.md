---
title: 流处理
slug: 流处理
category: data
kind: pattern
summary: 在事件到达时对无界的事件流持续地计算结果，在事件之间保持状态，而不是等待以批次的方式处理被存储的数据。
aliases:
  - 事件流处理
  - 流式处理
  - 数据流处理
  - Event stream processing
  - Streaming
  - Dataflow processing
tags:
  - streaming
  - real-time
  - event-driven
  - stateful-processing
related:
  - kappa-架构
  - lambda-架构
  - 窗口化
  - 水印
  - mapreduce
  - 事件驱动消费者
  - 变更数据捕获
  - 背压
---
# 流处理

## 概要

流处理把数据视为一个无界的事件序列，并在其上持续地进行计算：在每一个事件发生之后片刻就对它进行过滤、富化、连接和聚合。一个流处理器在事件之间保持状态（计数、会话、查找表），在工作者之间按键对那个状态进行分区，并为它创建检查点，使故障不会丢失结果或者重复计数。它把“昨天发生了什么”的问题变成了“现在正在发生什么”的答案。

## 别名

事件流处理（event stream processing）、流式处理（streaming）、数据流处理（dataflow processing）。[复杂事件处理](https://en.wikipedia.org/wiki/Complex_event_processing)是一个相关的专门领域，专注于在事件之间检测模式。

## 意图

通过增量地处理每一个事件并维护持久的、分区的状态，而不是在被存储的数据之上反复地重新计算，根据永不停止到达的数据产生正确的、低延迟的结果。

## 问题

一家支付公司希望阻止测卡欺诈：一个窃取了一份卡号列表的攻击者用一笔小额购买逐个尝试，看看哪些卡可以使用。事后来看，信号很明显：在几分钟之内，针对一张卡或者来自一台设备的几十次授权尝试，其中大部分被拒绝了。

当前的设置每小时把授权记录复制到数据仓库中一次，然后一个[批处理作业](https://en.wikipedia.org/wiki/Batch_processing)标记出可疑的卡。等到它运行时，攻击者已经完成了攻击并转移了。每分钟运行一次批处理作业也没有多大帮助：它要重新扫描一张不断增长的表，代价高昂，并且仍然会遗漏横跨两次运行的攻击。

对“实时”的第一次尝试是一个消费者，它从一个队列中读取授权事件，并在一个哈希映射中保留每张卡的计数器。它在测试中是可行的。在生产环境中，一次部署重启了进程，而每一个计数器都被重置为零。来自一个移动应用的事件在一次网络中断之后迟到了几分钟，并被计入了错误的五分钟桶之中。一个实例跟不上高峰期的流量，而把工作拆分到三个实例上又破坏了计数，因为同一张卡的事件去往了不同的实例。

团队需要的是持续的计算，带有能在重启之后存活下来的状态，能按键扩展，并尊重事件实际发生的时间。

## 背景与制约因素

- **延迟有着业务价值。** 欺诈、库存、定价和监控的决策会随着每一分钟的流逝而失去价值。
- **数据是无界的。** 没有一个可以据以计算最终答案的“输入结束”。
- **状态是必要的。** 聚合、连接和模式检测需要对过去事件的记忆。
- **故障会在流的中途发生。** 重启不能丢失状态，也不能重复计数事件。
- **事件会迟到并乱序到达。** 移动客户端、重试和分区都会让事件重新排序。
- **吞吐量会增长。** 处理器必须在不破坏每个键的正确性的情况下横向扩展。
- **结果可能需要被纠正。** 一个提前发出的计数可能会在迟到的事件到达时改变。

## 解决方案

把处理建模为一个由运算符组成的图，它们消费一个或多个输入流并产生输出流，并在一个管理状态、分区、时间和恢复的框架之上持续地运行那个图。

参与者有：

- **持久的输入流**：一个有序的、分区的、可重放的日志（Apache Kafka、Amazon Kinesis、Apache Pulsar），常常由应用程序直接提供数据，或者由[变更数据捕获](../变更数据捕获/)提供数据。
- **运算符**：无状态的运算符（map、filter、富化）和有状态的运算符（聚合、连接、去重、检测模式）。
- **按键分区**：事件按键（卡号、订单 ID）进行路由，使一个键的所有事件都到达同一个运算符实例及其状态。
- **状态存储**：每个键的本地的、快速的状态（在内存中，或者在一个诸如 RocksDB 之类的嵌入式存储中），通过定期的检查点或一个变更日志进行备份。
- **时间处理**：运算符在*事件时间*，即一个事件发生的时间中工作，而不是在*处理时间*中。[窗口化](../窗口化/)把事件分组到有限的桶之中，而[水印](../水印/)估计一个窗口何时已经完整到足以发出结果。
- **检查点**：处理器定期地、以原子的方式把它的输入偏移量与它的状态一起记录下来，所以在故障时它会恢复两者，并从保存的偏移量开始重放。与幂等的或事务性的接收端结合使用，这会产生实际上恰好一次的结果。
- **接收端**：接收结果的数据库、缓存、主题或告警系统。

正如 Tyler Akidau 及其同事在 Dataflow 模型中所说，关键的思想在于把你计算*什么*，与在事件时间中的*哪里*、在处理时间中*何时*发出结果，以及后来的细化*如何*与早先的结果相关联分离开来。

## 结构

```mermaid
flowchart LR
    A[Card authorizations] --> T[(Partitioned log)]
    T -->|partition by card| P1[Operator instance 1]
    T -->|partition by card| P2[Operator instance 2]
    P1 <--> S1[(Local state: counts per card and window)]
    P2 <--> S2[(Local state)]
    S1 -.checkpoint offsets and state.-> CK[(Checkpoint storage)]
    S2 -.-> CK
    P1 --> O[(Alerts topic)]
    P2 --> O
    O --> B[Blocking service]
```

日志按卡号对授权进行分区，所以每一个运算符实例都能看到它的卡的每一个事件。每一个实例为每一张卡和每一个窗口更新本地状态，并在越过一个阈值时发出一个告警。每一个实例定期地把它的输入偏移量和它的状态作为一个一致的快照写入检查点存储。在一次崩溃之后，一个替代实例加载最后的快照，并从记录的偏移量处恢复读取。

## 示例

下面的 TypeScript 是一个用于测卡检测的、按键的、基于事件时间的流运算符。它使用五分钟的滚动窗口，一个容忍两分钟迟到的水印，以及把状态和偏移量一起保存的检查点。生产系统会在 Apache Flink、Kafka Streams 或者一个托管服务上运行这个逻辑；结构是相同的。

```typescript
interface Authorization {
  authId: string;
  cardFingerprint: string;
  merchantId: string;
  amountCents: number;
  approved: boolean;
  occurredAt: number; // epoch ms, event time from the card network
}

interface CardTestingAlert { cardFingerprint: string; windowStart: number; attempts: number; declineRate: number }

interface WindowState { attempts: number; declines: number; alerted: boolean }

interface Checkpoint {
  offsets: Record<number, string>;                   // partition -> next offset to read
  windows: [string, WindowState][];
  watermark: number;
}

const WINDOW_MS = 5 * 60_000;
const ALLOWED_LATENESS_MS = 2 * 60_000;
const MIN_ATTEMPTS = 8;
const MIN_DECLINE_RATE = 0.6;

export class CardTestingDetector {
  private windows = new Map<string, WindowState>();
  private maxEventTime = 0;
  private watermark = 0;
  private offsets: Record<number, string> = {};

  constructor(private readonly emit: (alert: CardTestingAlert) => Promise<void>,
              private readonly onLate: (a: Authorization) => void) {}

  static restore(cp: Checkpoint, emit: (a: CardTestingAlert) => Promise<void>, onLate: (a: Authorization) => void): CardTestingDetector {
    const d = new CardTestingDetector(emit, onLate);
    d.windows = new Map(cp.windows);
    d.watermark = cp.watermark;
    d.maxEventTime = cp.watermark + ALLOWED_LATENESS_MS;
    d.offsets = { ...cp.offsets };
    return d;
  }

  async process(event: Authorization, partition: number, nextOffset: string): Promise<void> {
    this.offsets[partition] = nextOffset;
    const windowStart = event.occurredAt - (event.occurredAt % WINDOW_MS);

    if (windowStart + WINDOW_MS <= this.watermark) {
      this.onLate(event); // window already closed: send to a side output for audit
      return;
    }

    const key = `${event.cardFingerprint}|${windowStart}`;
    const state = this.windows.get(key) ?? { attempts: 0, declines: 0, alerted: false };
    state.attempts += 1;
    if (!event.approved) state.declines += 1;
    this.windows.set(key, state);

    // Emit early, as soon as the pattern is clear; do not wait for the window to close.
    const declineRate = state.declines / state.attempts;
    if (!state.alerted && state.attempts >= MIN_ATTEMPTS && declineRate >= MIN_DECLINE_RATE) {
      state.alerted = true;
      await this.emit({ cardFingerprint: event.cardFingerprint, windowStart, attempts: state.attempts, declineRate });
    }

    this.advanceWatermark(event.occurredAt);
  }

  private advanceWatermark(eventTime: number): void {
    this.maxEventTime = Math.max(this.maxEventTime, eventTime);
    this.watermark = this.maxEventTime - ALLOWED_LATENESS_MS;
    for (const [key] of this.windows) {
      const windowStart = Number(key.slice(key.lastIndexOf("|") + 1));
      if (windowStart + WINDOW_MS <= this.watermark) this.windows.delete(key); // state cleanup
    }
  }

  checkpoint(): Checkpoint {
    return { offsets: { ...this.offsets }, windows: [...this.windows], watermark: this.watermark };
  }
}

// Usage: one detector per assigned set of partitions, checkpointing every 10 seconds.
interface Consumer {
  assign(offsets: Record<number, string>): Promise<void>;
  records(): AsyncIterable<{ partition: number; nextOffset: string; value: Authorization }>;
}
interface CheckpointStore { load(job: string): Promise<Checkpoint | undefined>; save(job: string, cp: Checkpoint): Promise<void> }
declare const consumer: Consumer;
declare const checkpoints: CheckpointStore;
declare function publishAlert(alert: CardTestingAlert): Promise<void>; // idempotent on (card, windowStart)

const saved = await checkpoints.load("card-testing");
const detector = saved
  ? CardTestingDetector.restore(saved, publishAlert, (e) => console.warn(`late event ${e.authId}`))
  : new CardTestingDetector(publishAlert, (e) => console.warn(`late event ${e.authId}`));
await consumer.assign(saved?.offsets ?? {});

let lastCheckpoint = Date.now();
for await (const record of consumer.records()) {
  await detector.process(record.value, record.partition, record.nextOffset);
  if (Date.now() - lastCheckpoint > 10_000) {
    await checkpoints.save("card-testing", detector.checkpoint()); // offsets and state together
    lastCheckpoint = Date.now();
  }
}
```

三个选择让这段代码是正确的，而不仅仅是快速的。窗口按事件时间设置键，所以一个迟到的移动端事件会落入它实际发生时的那个五分钟桶。偏移量和状态在一个检查点中被保存，所以在一次崩溃之后，检测器恰好会重放它被恢复的状态尚未看到的那些事件。而且因为重放可能会重新触发一个在崩溃之前已经发出的告警，所以 `publishAlert` 针对卡和窗口是幂等的（参见[幂等接收者](../幂等接收者/)）。这里的水印是一个简单的“最大事件时间减去允许的迟到”启发式方法；真正的框架会为每一个分区计算它，并取最小值。

## 何时使用

- 结果会迅速失去价值：欺诈检测、告警、动态定价、库存预留、个性化。
- 数据持续地到达，而你想要增量的计算，而不是反复的完整重新计算。
- 你需要让派生的视图（搜索索引、缓存、读模型）与一个变更流保持同步。
- 你正在时间窗口之内连接或关联来自好几个数据源的事件。
- 你正在构建一个[Kappa 架构](../kappa-架构/)，其中流式处理是唯一的处理路径。

## 何时不使用

- 每小时或每天的新鲜度就足够了；一个批处理的[抽取-加载-转换](../抽取-加载-转换/)作业在构建、测试和运行上都更简单。
- 每一个事件只需要一个独立的反应，在事件之间没有状态；一个普通的[事件驱动消费者](../事件驱动消费者/)就足够了。
- 分析是在历史数据之上的探索性的或临时的分析；一个数据仓库查询或者一个 [MapReduce](../mapreduce/) 风格的批处理作业更合适。
- 你的团队还无法运维一个持久的日志、一个有状态的处理器以及检查点存储；运维的代价是真实存在的。
- 跨越所有事件的精确的全局顺序是一个硬性要求；流提供的是每个分区内的顺序，而不是全序。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 结果以秒计，而不是以小时计 | 有状态的、分布式的、始终在线的系统很难运维 |
| 增量的工作比反复的重新计算更廉价 | 事件时间、迟到的数据和窗口增加了概念上的复杂性 |
| 按键横向扩展 | 热门的键会造成倾斜，而仅靠分区无法解决这个问题 |
| 带有检查点的状态能在故障中存活下来，结果实际上是恰好一次的 | 实际上的恰好一次要求端到端的幂等或事务性的接收端 |
| 当处理器能够重放历史时，可以与批处理统一起来 | 测试和调试持续运行的系统比批处理作业更难 |

核心矛盾在于延迟与完整性之间。提前发出结果，你就能快速行动，但所依据的数据可能是不完整的；等待水印，你就会更完整，但更慢，而且有些数据仍然会迟到。好的流设计会针对每一个输出让这种权衡变得显式：为告警提供提前的、推测性的结果；为计费提供最终的、被纠正的结果；并为任何比你愿意等待的时间更晚的东西提供一个旁路输出。

## 实现要点

- **小心地挑选键。** 按你需要其状态的实体进行分区。在管道的中途重新分区是可能的，但会付出一次网络洗牌的代价。
- **限定你的状态。** 每一个有状态的运算符都需要一条清理规则（窗口过期、生存时间），否则内存会永远增长。
- **以原子的方式为状态和偏移量创建检查点。** 只保存其中一个而不保存另一个会导致丢失或重复计数。
- **让接收端是幂等的或事务性的。** 故障之后的重放会重新发出最近的输出。
- **处理[背压](../背压/)。** 当接收端变慢时，处理器必须放慢它的读取，而不是无限制地进行缓冲。
- **显式地路由迟到的数据。** 把落后于水印的事件发送到一个旁路输出，使你可以测量迟到程度并调整允许的延迟。
- **用受控的时间进行测试。** 用选定的时间戳送入事件，并显式地推进水印，而不是依赖于挂钟时间。

## 已知应用

- Apache Flink，一个带有事件时间窗口、水印以及用于恰好一次状态的分布式快照的有状态流处理器。
- Kafka Streams，一个在普通的应用程序之内运行流处理的 Java 库，带有由变更日志主题支持的状态。
- Google Cloud Dataflow 和 Apache Beam，它们实现了 Akidau 及其同事所描述的 Dataflow 模型。
- Apache Spark Structured Streaming，它在 Spark 引擎上运行流式查询。
- Azure Stream Analytics 和 Amazon Managed Service for Apache Flink，用于流式作业的托管服务。

## 相关模式

- [Kappa 架构](../kappa-架构/)：一种让流处理成为唯一处理路径的架构，通过重放日志来重新处理历史。
- [Lambda 架构](../lambda-架构/)：把一个流式的速度层与一个批处理层配对使用。
- [窗口化](../窗口化/)：一个流处理器如何把无界的事件分组到有限的桶中进行聚合。
- [水印](../水印/)：一个流处理器如何决定一个窗口已经完整到足以发出结果。
- [MapReduce](../mapreduce/)：批处理的对应物；流处理持续地应用类似的按键运算符。
- [事件驱动消费者](../事件驱动消费者/)：一次一个地对消息做出反应，没有状态、时间和检查点的机制。
- [变更数据捕获](../变更数据捕获/)：把数据库变更变成处理器可以消费的流。
- [背压](../背压/)：防止一个快速的数据源压垮一个缓慢的运算符或接收端。

## 参考文献与延伸阅读

- Tyler Akidau、Slava Chernyak 和 Reuven Lax，*Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*，O'Reilly Media，2018 年。<https://www.oreilly.com/library/view/streaming-systems/9781491983867/>
- Tyler Akidau 等，“The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing”，*Proceedings of the VLDB Endowment* 8(12)，2015 年。<https://www.vldb.org/pvldb/vol8/p1792-Akidau.pdf>
- Tyler Akidau，“The world beyond batch: Streaming 101”，O'Reilly Radar，2015 年。<https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 11 章“Stream Processing”。<https://dataintensive.net/>
- Jay Kreps，*I Heart Logs: Event Data, Stream Processing, and Data Integration*，O'Reilly Media，2014 年。<https://www.oreilly.com/library/view/i-heart-logs/9781491909379/>
- Apache Flink 文档。<https://nightlies.apache.org/flink/flink-docs-stable/>
- Apache Kafka 文档，“Kafka Streams”。<https://kafka.apache.org/documentation/streams/>
- Wikipedia，“Stream processing”。<https://en.wikipedia.org/wiki/Stream_processing>
