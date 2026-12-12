---
title: 水印
slug: 水印
category: data
kind: pattern
summary: 跟踪一个流中的事件时间已经推进了多远，使运算符知道一个时间窗口何时已经完整到足以发出结果，以及哪些数据算作迟到。
aliases:
  - 事件时间水印
  - 低水印
  - Event-time watermark
  - Low watermark
tags:
  - stream-processing
  - event-time
  - late-data
  - data-engineering
related:
  - 窗口化
  - 流处理
  - kappa-架构
  - lambda-架构
  - 变更数据捕获
  - 背压
---
# 水印

## 概要

水印是一个与数据一起流经流处理管道的时间戳，它断言“不再预期会有事件时间早于这个时间的事件”。运算符用它来决定一个事件时间窗口何时可以被关闭并发出它的结果，并把任何落后于它到达的东西归类为迟到。水印是一个关于完整性的判断，而不是一个保证，所以一个好的设计会把它与一个针对它判断错误的那些掉队者的显式策略配对使用。

## 别名

事件时间水印（event-time watermark）、低水印（low watermark）。它与增量批量加载中使用的“高水位标记”（迄今为止复制的最大的键或时间戳）无关，尽管这两个思想是相通的：两者都把进度概括为一个单一的值。

## 意图

为管道中的每一个运算符提供一个共享的、单调递增的事件时间进度估计，使基于时间的计算可以在一个可预测的时刻产生结果，而不是永远等待下去，并使迟到的数据被有意识地检测和处理，而不是悄无声息地混入或者丢失。

## 问题

一家公用事业公司把来自两百万个智能电表的读数流式传输到 Kafka 之中。每一个读数都携带着电表获取它的时间。计费团队想要每个电表每个 15 分钟间隔的用电量，而电网运营人员想要在每一个间隔结束之后的一分钟之内得到每个变电站的相同总量。

管道在电表时间戳之上使用 15 分钟的滚动窗口（参见[窗口化](../窗口化/)）。问题在于何时发出 12:00 到 12:15 的总量。不是按服务器时钟在 12:15 发出：电表会分批上传，蜂窝链路会中断，一个 Kafka 分区落后于其他分区，而一个在 12:14:58 获取的读数可能会在 12:16 到达，或者，来自一个信号很差的地下室中的电表，在 13:40 到达。发出得太早，总量就是错误的。等待“所有”的数据，你就会永远等待下去，因为在一个无界的流之上，你无法知道最后一个 12:14 的读数已经到达了。

更糟糕的是，在一次缺陷修复之后重放上个月的数据期间，服务器时钟完全没有告诉你任何关于事件时间的信息：一整天的读数会在几分钟之内流过去。你需要一个来自数据本身的“时间”概念。

## 背景与制约因素

- **事件时间与处理时间会产生分歧。** 它们之间的差距（偏斜）因数据源、因分区以及在一天之中而变化。
- **一般来说，完整性是不可知的。** 有些输入，例如一个带有有序时间戳的日志文件，允许一个完美的估计。大多数真实的数据源则不然。
- **新鲜度有价值。** 电网运营人员更喜欢现在得到一个 99.5% 的答案，而不是明天得到一个 100% 的答案。
- **正确性也有价值。** 计费最终必须包含每一个读数。
- **分区的推进是不均匀的。** 如果处理得很天真，一个缓慢的或空闲的分区可能会拖住下游的一切。
- **状态必须被释放。** 每一个为了等待掉队者而保持打开的窗口都会耗费内存。
- **重放必须表现得像实时运行一样。** 与挂钟时间绑定的逻辑在一次重放期间会表现得不同。

## 解决方案

在靠近数据源的地方生成一个水印，并在[数据流](https://en.wikipedia.org/wiki/Dataflow_programming)图中传播它。一个值为 *W* 的水印是一个承诺，完美的或启发式的，即运算符不会再看到时间戳早于 *W* 的事件。运算符触发那些结束时间在 *W* 或之前的事件时间窗口，并把任何之后到达的、时间戳低于 *W* 的东西视为迟到。

有两种水印：

- **完美水印**在数据源给了你完整的知识时是可能的，例如一个单一的有序日志，或者一个每一个分区都按时间戳排序的分区数据源。没有任何东西会迟到。
- **启发式水印**是估计。最常见的是*有界乱序*：水印以一个固定的延迟（例如 30 秒）跟在迄今为止看到的最大事件时间之后。更聪明的数据源会使用关于它们的输入的知识，例如一个目录中最老的未处理文件，或者一个队列中的积压。启发式水印可能太快（事件落后于它们到达，因而迟到），也可能太慢（结果被延迟）。

参与者有：

- **水印生成器**：在数据源处，按分区根据观察到的时间戳和数据源元数据计算水印。
- **水印合并器**：在流汇合的任何地方（多个分区、一次连接、一次合并），合并后的水印是输入的*最小值*，因为最慢的输入限定了可以承诺的东西。
- **空闲检测器**：把一个有一段时间没有产生任何东西的分区标记为空闲，使它不再拖住最小值。
- **事件时间运算符和触发器**：当水印越过窗口和定时器时触发它们。
- **迟到策略**：一个允许迟到的时间范围，在此期间迟到的事件会更新已经触发的结果，以及一个针对任何更晚的东西的旁路输出。

水印绝不能向后移动。一个收到比它已经看到的值更低的值的运算符会忽略它。

## 结构

```mermaid
flowchart LR
    P0["Partition 0<br/>wm = max(ts) - delay"] --> C["Combiner<br/>min over active partitions"]
    P1["Partition 1<br/>wm = max(ts) - delay"] --> C
    P2["Partition 2 (idle)<br/>excluded"] -.-> C
    C -->|"watermark W"| Op["Window operator"]
    Op -->|"window ended by W: on-time result"| Out["Results"]
    Op -->|"late, within allowed lateness: updated result"| Out
    Op -->|"later than allowed lateness"| Side["Late side output"]
```

每一个分区读取器根据它看到的时间戳推导出它自己的水印。合并器在仍然活跃的分区之上取最小值，所以一个缓慢的分区会延迟结果（这是正确的），而一个空的分区不会让它们永远停滞。窗口运算符在水印越过每一个窗口的结束时为它发出一次结果，把窗口的状态再保留一小会儿以吸收迟到的事件并发出纠正，然后丢弃它，并把任何更晚的东西路由到一个旁路输出，用于审计或批量修复。

## 示例

下面的 TypeScript 实现了带有空闲检测的、按分区的有界乱序水印，以及一个带有允许迟到的 15 分钟窗口运算符。框架会提供这两者；重点在于展示它们所遵循的规则。

```typescript
export class BoundedOutOfOrderness {
  private maxTimestamp = Number.NEGATIVE_INFINITY;

  constructor(private readonly maxDelayMs: number) {}

  observe(eventTime: number): void {
    this.maxTimestamp = Math.max(this.maxTimestamp, eventTime);
  }

  /** Events at or below this time are not expected any more. */
  current(): number {
    return this.maxTimestamp - this.maxDelayMs - 1;
  }
}

interface PartitionState {
  generator: BoundedOutOfOrderness;
  lastActivity: number; // processing time
}

export class PartitionedWatermark {
  private readonly partitions = new Map<number, PartitionState>();
  private emitted = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly maxDelayMs: number,
    private readonly idleTimeoutMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  observe(partition: number, eventTime: number): void {
    let state = this.partitions.get(partition);
    if (!state) {
      state = { generator: new BoundedOutOfOrderness(this.maxDelayMs), lastActivity: 0 };
      this.partitions.set(partition, state);
    }
    state.generator.observe(eventTime);
    state.lastActivity = this.now();
  }

  /** Minimum over active partitions; never moves backward. */
  current(): number {
    const active = [...this.partitions.values()].filter(
      (p) => this.now() - p.lastActivity < this.idleTimeoutMs,
    );
    if (active.length > 0) {
      const candidate = Math.min(...active.map((p) => p.generator.current()));
      this.emitted = Math.max(this.emitted, candidate);
    }
    return this.emitted; // all idle: hold the watermark where it is
  }
}

export type WindowOutput =
  | { kind: "on-time" | "late-update"; meterId: string; windowStart: number; kwh: number }
  | { kind: "dropped"; meterId: string; eventTime: number; kwh: number };

export class MeterIntervalTotals {
  private readonly totals = new Map<string, { meterId: string; windowStart: number; kwh: number; fired: boolean }>();
  private watermark = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly windowMs: number,
    private readonly allowedLatenessMs: number,
    private readonly output: (result: WindowOutput) => void,
  ) {}

  add(meterId: string, eventTime: number, kwh: number): void {
    const windowStart = eventTime - (eventTime % this.windowMs);
    const windowEnd = windowStart + this.windowMs;
    if (windowEnd + this.allowedLatenessMs <= this.watermark) {
      this.output({ kind: "dropped", meterId, eventTime, kwh }); // state is gone; send to repair job
      return;
    }
    const id = `${meterId}|${windowStart}`;
    const entry = this.totals.get(id) ?? { meterId, windowStart, kwh: 0, fired: false };
    entry.kwh += kwh;
    this.totals.set(id, entry);
    if (entry.fired) this.output({ kind: "late-update", meterId, windowStart, kwh: entry.kwh });
  }

  onWatermark(watermark: number): void {
    if (watermark <= this.watermark) return;
    this.watermark = watermark;
    for (const [id, entry] of this.totals) {
      const windowEnd = entry.windowStart + this.windowMs;
      if (!entry.fired && windowEnd <= watermark) {
        entry.fired = true;
        this.output({ kind: "on-time", meterId: entry.meterId, windowStart: entry.windowStart, kwh: entry.kwh });
      }
      if (windowEnd + this.allowedLatenessMs <= watermark) this.totals.delete(id); // free state
    }
  }
}
```

把它连接到一个分区的数据源看起来像这样。接收端按电表和窗口进行 upsert，所以一个 `late-update` 只是简单地覆盖了之前的总量。

```typescript
interface MeterReading {
  meterId: string;
  takenAt: number; // event time, set by the meter
  kwh: number;
}

const MINUTE = 60_000;
const watermarks = new PartitionedWatermark(2 * MINUTE, 5 * MINUTE);
const totals = new MeterIntervalTotals(15 * MINUTE, 60 * MINUTE, (result) => {
  if (result.kind === "dropped") void sendToRepairQueue(result);
  else void upsertIntervalTotal(result.meterId, result.windowStart, result.kwh, result.kind);
});

export function onRecord(partition: number, reading: MeterReading): void {
  watermarks.observe(partition, reading.takenAt);
  totals.add(reading.meterId, reading.takenAt, reading.kwh);
}

// Called after each poll batch and on a periodic timer, so idle partitions are noticed.
export function onTick(): void {
  totals.onWatermark(watermarks.current());
}

declare function upsertIntervalTotal(meterId: string, windowStart: number, kwh: number, kind: string): Promise<void>;
declare function sendToRepairQueue(result: WindowOutput): Promise<void>;
```

两分钟的界限为电网仪表板产生了快速的、通常是完整的结果。一小时的允许迟到让计费能够吸收来自连接不稳定的电表的读数。任何比那更晚的东西都会去往一个修复队列，在那里一个批处理作业会根据原始存档重新计算受影响的间隔。这三个数字中的每一个都是一个用代码表达的业务决策。

## 何时使用

- 你在一个其事件可能乱序到达的流之上计算事件时间窗口、定时器或连接。
- 结果必须在一个可预测的时刻发出，而不是“在作业结束时”，因为作业永远不会结束。
- 你通过同一个管道重放历史数据，并需要它表现得像实时运行时一样。
- 你的数据源有好几个以不同速度推进的分区或输入。
- 你需要知道并测量有多少数据迟到了。

## 何时不使用

- 你只需要处理时间的行为，例如吞吐量计数器，或者关于一个消费者落后了多远的告警。使用挂钟。
- 数据是有界的，并作为一个批次被处理。输入的结束就是一个完美的水印，你不需要更多的东西。
- 要求精确性，而迟到是无界的，例如一个迟到的纠正可能在几周之后才到达的金融结算。使用一次批量对账（或者一个 [Lambda 架构](../lambda-架构/) 批处理层）作为事实来源，并把流式结果视为临时的。
- 每一个键都需要它自己的进度概念，例如时钟严重错误的设备。一个单一的水印无法表达那一点；按键的定时器或处理时间触发器可能会更好。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让事件时间窗口在一个定义明确的时刻触发 | 启发式水印是猜测，有时会是错误的 |
| 实时运行和重放期间结果相同 | 一个缓慢的分区会延迟整个管道的输出 |
| 通过给窗口一个之后可以释放它们的时间点来限定状态 | 对空闲分区的处理可能会把只是安静了一段时间的数据宣告为迟到 |
| 让迟到变得可测量并且显式 | 允许迟到意味着下游的消费者必须接受更新 |
| 把“在时间中的哪里”与“何时发出”干净地分离开来 | 调整延迟和迟到需要了解数据偏斜的分布 |

核心矛盾在于延迟与完整性之间。一个紧跟数据的水印会发出新鲜的结果，并宣告更多的数据迟到；一个远远落后的水印很少出错，但会让每个人都等待。Dataflow 模型的答案，也是正确的默认做法，是不再把这当作一个单一的旋钮：把水印用于主要的准时结果，如果你需要更早得到推测性的数字，就增加提前触发器，并为了正确性增加允许迟到以及更新（或者一条批量修复路径）。测量你的数据源实际的延迟分布，并根据数据而不是直觉挑选界限。

## 实现要点

- **在数据源之内按分区生成水印。** 一个在分区被合并之后才生成的水印会看到交错的时间戳，并变得要么过于激进，要么毫无意义。
- **在汇合处总是取最小值。** 连接、合并和重新分区（洗牌）会组合输入；它们的输出水印是它们的输入的最小值。
- **显式地处理空闲。** 没有它，一个没有收到流量的 Kafka 分区会让每一个窗口停滞。有了它，一个在一段安静期之后恢复的分区可能会投递管道已经认为是迟到的数据。相应地确定空闲超时的大小。
- **防范生产者中的时钟偏斜。** 一台时钟被设置为明年的设备会把最大时间戳，进而把水印，推到很远的未来，使其他的一切都变成迟到。在摄取时钳制或拒绝不合理的时间戳。
- **监控水印。** 绘制水印滞后（处理时间减去水印）以及迟到和被丢弃的事件数量。一个卡住的水印就是流处理中的死锁，除非你监视它，否则它是无声无息的。
- **让接收端是幂等的。** 迟到的更新和重放意味着同一个窗口可能被写入不止一次；按键和窗口进行 upsert。
- **用合成的乱序进行测试。** 在测试中打乱时间戳、延迟一个分区并暂停另一个分区，然后对准时、迟到和被丢弃的数量进行断言。

## 已知应用

- Google MillWheel 在 Google 的生产环境中引入了低水印，而 Google Cloud Dataflow 和 Apache Beam 延续了这个概念。
- Apache Flink 通过 `WatermarkStrategy` 生成水印，包括有界乱序和空闲检测，并支持针对迟到数据的允许迟到和旁路输出。
- Spark Structured Streaming 使用 `withWatermark` 为事件时间聚合和连接限定状态。
- Azure Stream Analytics 应用乱序和迟到容忍策略，它们起着水印的作用。
- Kafka Streams 按任务跟踪流时间，并应用一个窗口宽限期，这是一种密切相关的机制。

## 相关模式

- [窗口化](../窗口化/)：定义一个事件属于哪个事件时间窗口；水印决定那个窗口何时完成。
- [流处理](../流处理/)：水印让其对于乱序数据而言变得正确的更宽泛的模式。
- [Kappa 架构](../kappa-架构/)：依赖于事件时间进度，使重放日志可以重现过去的结果。
- [Lambda 架构](../lambda-架构/)：一种接受不完美的流式结果、并用批量重新计算来纠正它们的替代方案。
- [变更数据捕获](../变更数据捕获/)：一种其有序的日志位置可以支持近乎完美的水印的数据源。
- [背压](../背压/)：当运算符落后时放慢生产者，这也会放慢水印的推进。

## 参考文献与延伸阅读

- Tyler Akidau、Slava Chernyak 和 Reuven Lax，*Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*，O'Reilly Media，2018 年。第 3 章专门讨论水印。
- Tyler Akidau 等，“The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing”，*Proceedings of the VLDB Endowment* 8(12)，2015 年。<https://doi.org/10.14778/2824032.2824076>
- Tyler Akidau 等，“Watermarks in Stream Processing Systems: Semantics and Comparative Analysis of Apache Flink and Google Cloud Dataflow”，*Proceedings of the VLDB Endowment* 14(12)，2021 年。<https://doi.org/10.14778/3476311.3476389>
- Tyler Akidau 等，“MillWheel: Fault-Tolerant Stream Processing at Internet Scale”，*Proceedings of the VLDB Endowment* 6(11)，2013 年。
- Tyler Akidau，“The world beyond batch: Streaming 102”，O'Reilly Radar，2016 年。<https://www.oreilly.com/radar/the-world-beyond-batch-streaming-102/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 11 章“Stream Processing”。<https://dataintensive.net/>
- Apache Flink 文档，“Timely Stream Processing”。<https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/>
- Apache Beam 文档，“Beam Programming Guide”，关于水印和迟到数据的一节。<https://beam.apache.org/documentation/programming-guide/>
- Microsoft，“Understand time handling in Azure Stream Analytics”，Azure 文档。<https://learn.microsoft.com/en-us/azure/stream-analytics/stream-analytics-time-handling>
