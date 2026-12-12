---
title: 窗口化
slug: 窗口化
category: data
kind: pattern
summary: 把一个无界的事件流切分为有限的、基于时间的组，使你可以持续地进行聚合、连接并发出结果。
aliases:
  - 流窗口化
  - 窗口聚合
  - Stream windowing
  - Windowed aggregation
tags:
  - stream-processing
  - event-time
  - aggregation
  - data-engineering
related:
  - 流处理
  - 水印
  - kappa-架构
  - lambda-架构
  - 物化视图
  - 变更数据捕获
  - 背压
---
# 窗口化

## 概要

窗口化把一个无界流的事件分组为有限的块，通常是按时间，使那些需要一个开始和一个结束的操作（求和、计数、平均值、连接、前 N 名）有某个有限的东西可以处理。三种主力形态是滚动窗口、跳跃（滑动）窗口和会话窗口。每一个窗口收集事件，在状态中持有部分聚合，并在系统判定窗口已经完整时发出一个结果。

## 别名

流窗口化（stream windowing）、窗口聚合（windowed aggregation）。有些产品把这个页面所称的跳跃窗口称为“滑动窗口”，而把“滑动”保留给随着每一个事件而移动的窗口。

## 意图

通过在时间（或数量）上限定它，让在一个无尽的流之上的聚合变得定义明确，并按照事件发生的时间而不是它到达的时间把每一个事件分配到窗口，使结果是正确的、可重现的，即使数据迟到或者乱序出现。

## 问题

假设你运营着一个银行卡支付平台，而反欺诈团队要求一条简单的规则：标记任何在十分钟之内进行了超过五次购买的卡。另一个团队想要在一个实时仪表板上看到每个商户每分钟的收入。第三个团队想知道购物者在购买之前浏览了多长时间。

在一个批处理作业中，这些都很容易：加载昨天的数据，按卡和十分钟的桶分组，然后计数。在一个流之上，并没有“昨天的数据”。事件永远不会停止到达，所以“按卡统计购买次数”没有答案，只有一个到目前为止的答案。如果你永远保持一个累计总数，这个数字就会无界地增长，并且永远不会告诉你任何关于最近十分钟的信息。如果你使用处理机器的挂钟（“统计在最近十分钟之内到达的东西”），答案会随着网络延迟、消费者滞后以及你是否在一次缺陷修复之后重放上周的数据而变化。一部在隧道中离线时缓冲了三次购买的手机会迟到二十分钟才把它们投递过来，而一个基于处理时间的窗口会把它们放入错误的桶中，或者完全错过这个欺诈模式。

你需要一种方式来说明“这些事件属于一起”，它是精确的、有界的，并且基于事情实际发生的时间。

## 背景与制约因素

- **无界的输入。** 一个[流](https://en.wikipedia.org/wiki/Stream_processing)没有结束，所以任何聚合都必须被限定在它的一个有限的部分之内。
- **事件时间不同于处理时间。** 事件携带着它们发生的时间；它们会更晚到达，有时会晚得多，并且不是按顺序到达的。
- **延迟很重要。** 仪表板和反欺诈规则希望在几秒钟之内得到结果，而不是在一次每晚的批处理之后。
- **正确性也很重要。** 财务希望每分钟的收入与分类账相符，包括迟到的事件。
- **状态会耗费内存。** 每一个打开的窗口都为每一个键持有部分聚合，而长的或重叠的窗口会让那种状态成倍增加。
- **重放必须与实时运行一致。** 当你在一次缺陷修复之后重新处理历史时，你希望得到与实时运行时会得到的相同的答案。
- **业务问题有着不同的形态。** 固定的报告间隔、平滑的滚动指标，以及被空闲时间分隔开的活动突发，各自需要一种不同的窗口形态。

## 解决方案

用一个**窗口分配器**拆分流，为每一个窗口持有状态，并在一个**触发器**说它准备好了时触发每一个窗口。把分配基于**事件时间**，即事件之内的时间戳，使同样的输入总是落入同样的窗口，无论它何时被处理。

常见的窗口形态有：

- **滚动窗口。** 固定大小，没有重叠，没有缺口：12:00 到 12:01，12:01 到 12:02。每一个事件恰好属于一个窗口。把它们用于诸如每分钟收入之类的报告间隔。
- **跳跃窗口。** 固定大小，以一个更小的步长前进：十分钟长，每分钟开始一个。每一个事件属于大小除以步长个窗口（这里是十个）。把它们用于诸如“最近十分钟之内的购买，每分钟更新一次”之类的滚动指标。Apache Beam 和 Apache Flink 把它们称为滑动窗口。
- **会话窗口。** 可变大小，每个键一个，由一段不活跃的间隔来关闭：当一个用户三十分钟没有做任何事情时，一个会话就结束了。当一个新的事件连接起两个会话时，它们会合并。
- **带有自定义触发器的全局窗口。** 每个键一个覆盖所有时间的窗口，根据一个计数或一个定时器触发。作为一个逃生舱很有用，很少是第一选择。
- **计数窗口。** “每 100 个事件”而不是一个时间跨度。简单，但结果取决于到达顺序，并且更难以推理。

参与者有：

- **窗口分配器**：把一个事件的时间戳映射到零个或多个窗口。
- **窗口状态**：每个键和窗口一个部分聚合（在可能的情况下，是一个累计和，而不是一个事件列表）。
- **聚合函数**：一个带有 `init`、`add` 以及针对会话的 `merge` 的增量折叠。
- **触发器**：决定何时发出结果。通常是“[水印](../水印/)已经越过了窗口的结束”，有时带有提前的推测性结果或者迟到的更新。
- **迟到策略**：如何处理一个其窗口已经被触发了的事件：丢弃它、把它发送到一个旁路输出，或者更新结果。

窗口化回答的是每一个结果在事件时间中的*哪里*被计算。水印回答的是在处理时间中*何时*发出它是安全的。你两者都需要，这就是为什么它们是单独的目录条目。

## 结构

```mermaid
flowchart LR
    Source["Event source<br/>(Kafka topic, Kinesis stream)"] --> Assign["Window assigner<br/>tumbling / hopping / session"]
    Assign --> State["Per-key, per-window state<br/>(partial aggregates)"]
    WM["Watermark<br/>(event-time progress)"] --> Trigger["Trigger"]
    State --> Trigger
    Trigger -->|"window complete"| Sink["Results sink<br/>(table, topic, dashboard)"]
    Trigger -->|"late event"| Late["Side output or update"]
```

事件按某个有意义的东西（卡、商户、用户）设置键后进入。分配器读取事件的时间戳，并把事件放入一个窗口（滚动）、好几个窗口（跳跃），或者一个可能会与现有会话合并的新会话。只有部分聚合被存储下来。触发器观察事件时间的推进，而当水印越过一个窗口的结束时，它发出结果并释放状态。在它们的窗口已经被触发之后才到达的事件会去往一个迟到策略，而不是悄无声息地丢失。

## 示例

下面的 TypeScript 实现了基于事件时间的窗口分配器、一个增量的窗口聚合器以及一个会话窗口器。这是诸如 Flink、Beam 和 Kafka Streams 之类的框架所提供的逻辑；把它写出来可以准确地展示那些框架在状态中保存了什么。

```typescript
/** A half-open event-time interval [start, end), in epoch milliseconds. */
export interface TimeWindow {
  readonly start: number;
  readonly end: number;
}

export interface WindowAssigner {
  assign(timestamp: number): TimeWindow[];
}

const floorTo = (ts: number, step: number, offset = 0): number =>
  ts - ((((ts - offset) % step) + step) % step);

export class TumblingWindows implements WindowAssigner {
  constructor(private readonly sizeMs: number, private readonly offsetMs = 0) {}

  assign(timestamp: number): TimeWindow[] {
    const start = floorTo(timestamp, this.sizeMs, this.offsetMs);
    return [{ start, end: start + this.sizeMs }];
  }
}

export class HoppingWindows implements WindowAssigner {
  constructor(private readonly sizeMs: number, private readonly advanceMs: number) {
    if (sizeMs % advanceMs !== 0) throw new Error("size must be a multiple of advance");
  }

  assign(timestamp: number): TimeWindow[] {
    const windows: TimeWindow[] = [];
    for (let start = floorTo(timestamp, this.advanceMs); start > timestamp - this.sizeMs; start -= this.advanceMs) {
      windows.push({ start, end: start + this.sizeMs });
    }
    return windows;
  }
}

export interface Aggregation<E, A> {
  init(): A;
  add(acc: A, event: E): A;
  merge(a: A, b: A): A;
}

export interface WindowResult<A> {
  key: string;
  window: TimeWindow;
  value: A;
}

interface Pane<A> {
  window: TimeWindow;
  acc: A;
}

export class WindowedAggregator<E, A> {
  private readonly panes = new Map<string, Pane<A>>(); // "key|start|end" -> pane
  private watermark = Number.NEGATIVE_INFINITY;
  lateEvents = 0;

  constructor(
    private readonly assigner: WindowAssigner,
    private readonly keyOf: (event: E) => string,
    private readonly timeOf: (event: E) => number,
    private readonly aggregation: Aggregation<E, A>,
    private readonly emit: (result: WindowResult<A>) => void,
  ) {}

  add(event: E): void {
    const key = this.keyOf(event);
    for (const window of this.assigner.assign(this.timeOf(event))) {
      if (window.end <= this.watermark) {
        this.lateEvents++; // window already fired; a real system might route this to a side output
        continue;
      }
      const id = `${key}|${window.start}|${window.end}`;
      const pane = this.panes.get(id) ?? { window, acc: this.aggregation.init() };
      pane.acc = this.aggregation.add(pane.acc, event);
      this.panes.set(id, pane);
    }
  }

  /** Called when the watermark advances: fire and discard every window that is now complete. */
  advanceWatermark(watermark: number): void {
    if (watermark <= this.watermark) return;
    this.watermark = watermark;
    const ready = [...this.panes.entries()]
      .filter(([, pane]) => pane.window.end <= watermark)
      .sort(([, a], [, b]) => a.window.end - b.window.end);
    for (const [id, pane] of ready) {
      this.panes.delete(id);
      this.emit({ key: id.split("|")[0], window: pane.window, value: pane.acc });
    }
  }
}

export class SessionWindower<E, A> {
  private readonly sessions = new Map<string, Pane<A>[]>();
  private watermark = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly gapMs: number,
    private readonly keyOf: (event: E) => string,
    private readonly timeOf: (event: E) => number,
    private readonly aggregation: Aggregation<E, A>,
    private readonly emit: (result: WindowResult<A>) => void,
  ) {}

  add(event: E): void {
    const key = this.keyOf(event);
    const ts = this.timeOf(event);
    if (ts + this.gapMs <= this.watermark) return; // too late to open or extend a session

    let merged: Pane<A> = {
      window: { start: ts, end: ts + this.gapMs },
      acc: this.aggregation.add(this.aggregation.init(), event),
    };
    const keep: Pane<A>[] = [];
    for (const s of this.sessions.get(key) ?? []) {
      const overlaps = s.window.start < merged.window.end && merged.window.start < s.window.end;
      if (!overlaps) {
        keep.push(s);
        continue;
      }
      merged = {
        window: {
          start: Math.min(s.window.start, merged.window.start),
          end: Math.max(s.window.end, merged.window.end),
        },
        acc: this.aggregation.merge(s.acc, merged.acc),
      };
    }
    keep.push(merged);
    this.sessions.set(key, keep);
  }

  advanceWatermark(watermark: number): void {
    this.watermark = Math.max(this.watermark, watermark);
    for (const [key, list] of this.sessions) {
      const open = list.filter((s) => s.window.end > this.watermark);
      for (const s of list) if (s.window.end <= this.watermark) this.emit({ key, window: s.window, value: s.acc });
      if (open.length) this.sessions.set(key, open);
      else this.sessions.delete(key);
    }
  }
}
```

下面把反欺诈规则和一个浏览会话指标连接起来。在生产环境中，水印来自数据源（参见[水印](../水印/)）；在这里它被手工推进，以让示例保持自包含。

```typescript
interface CardPayment {
  cardId: string;
  merchantId: string;
  amountCents: number;
  occurredAt: number; // event time from the terminal, not arrival time
}

interface PageView {
  userId: string;
  path: string;
  occurredAt: number;
}

const MINUTE = 60_000;

const countPayments: Aggregation<CardPayment, number> = {
  init: () => 0,
  add: (n) => n + 1,
  merge: (a, b) => a + b,
};

const fraudCheck = new WindowedAggregator<CardPayment, number>(
  new HoppingWindows(10 * MINUTE, MINUTE),
  (p) => p.cardId,
  (p) => p.occurredAt,
  countPayments,
  ({ key, window, value }) => {
    if (value > 5) console.warn(`card ${key}: ${value} payments in [${new Date(window.start).toISOString()}, +10m)`);
  },
);

const sessions = new SessionWindower<PageView, { views: number; paths: Set<string> }>(
  30 * MINUTE,
  (v) => v.userId,
  (v) => v.occurredAt,
  {
    init: () => ({ views: 0, paths: new Set<string>() }),
    add: (acc, v) => ({ views: acc.views + 1, paths: new Set([...acc.paths, v.path]) }),
    merge: (a, b) => ({ views: a.views + b.views, paths: new Set([...a.paths, ...b.paths]) }),
  },
  ({ key, window, value }) =>
    console.log(`user ${key}: ${value.views} views over ${(window.end - window.start) / MINUTE} min`),
);

const t0 = Date.UTC(2026, 5, 1, 12, 0);
for (let i = 0; i < 7; i++) {
  fraudCheck.add({ cardId: "card-42", merchantId: "m-9", amountCents: 1_999, occurredAt: t0 + i * 45_000 });
}
sessions.add({ userId: "u-7", path: "/shoes", occurredAt: t0 });
sessions.add({ userId: "u-7", path: "/cart", occurredAt: t0 + 20 * MINUTE });

fraudCheck.advanceWatermark(t0 + 11 * MINUTE); // fires the windows that ended by 12:11
sessions.advanceWatermark(t0 + 51 * MINUTE);   // session ended at 12:50, so it fires
```

有三个细节很重要。时间戳来自支付终端，所以在下周重放同样的事件会产生同样的窗口。每个窗口的状态是一个数字，而不是一个支付列表，这让内存与键的数量乘以打开的窗口数量成正比，而不是与事件量成正比。而会话窗口器会合并重叠的会话，这就是为什么它的聚合需要一个 `merge` 函数。

## 何时使用

- 你在一个无界的流之上进行聚合或连接，而业务问题有着一个自然的时间范围：每分钟、每小时、最近十分钟、每次访问。
- 事件可能会迟到或者乱序到达，而你希望结果基于事情发生的时间。
- 你需要用于仪表板、告警、反欺诈规则或物联网（IoT）遥测的近实时指标。
- 你希望对历史数据的重新处理产生与实时管道相同的结果，就像在一个[Kappa 架构](../kappa-架构/)中那样。
- 你正在连接两个流（点击与展示、订单与发货），并需要限定你等待一个匹配的时间。

## 何时不使用

- 问题是关于全部历史的，例如一位客户的终身消费。改为保持一个累计的聚合或者一个[物化视图](../物化视图/)。
- 数据是有界的，并以你可以在事后处理的批次到达。在一张表之上的一个普通的 `GROUP BY` 更简单。
- 你需要的是一个实体的当前值（一个账户余额、一个库存数量），而不是一个限定时间范围的汇总。那是一张表或一个状态存储，而不是一个窗口。
- 业务真正的意思是按到达进行排序，例如在服务器收到请求时对它们进行限流。在那里，处理时间的逻辑更简单，并且是正确的。
- 在一个很长的大小之上带有一个微小步长的跳跃窗口（一个每秒前进一次的 24 小时窗口）会为每一个事件创建数万个窗口。使用一种不同的结构，例如在读取时求和的预聚合的桶。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把一个无尽的流变成有限的、可以回答的问题 | 为每个键和窗口增加了必须被创建检查点并恢复的状态 |
| 基于事件时间的窗口在多次重放之间给出可重现的结果 | 需要一个水印策略和一个迟到策略，两者都很难调优 |
| 增量聚合让内存保持很小 | 有些聚合（精确的去重计数、中位数）无法归约为一个小的累加器 |
| 窗口形态直接对应于业务问题 | 跳跃窗口会把工作量乘以大小除以步长 |
| 会话窗口在没有固定边界的情况下捕获用户行为 | 会话合并会让状态变得复杂，并让结果更难解释 |

核心矛盾在于延迟、完整性和代价之间，这正是 Dataflow 模型论文置于其中心的那个三方权衡。短的窗口和提前触发会给出新鲜的数字，但它们之后可能会被修正。为掉队者等待更长的时间会给出完整的数字，但它们会迟到。让窗口打开得更久，或者保留许多重叠的窗口，会耗费内存。根据所提出的问题挑选窗口形态，然后决定你愿意迟到多久，并在触发器和迟到策略中让那个选择变得显式，而不是寄希望于数据按顺序到达。

## 实现要点

- **优先使用增量聚合。** 存储一个累加器，而不是事件。当聚合无法是增量的时候（一个百分位数、一个去重计数），考虑一个诸如 HyperLogLog 或 t-digest 之类的概要数据结构。
- **有意地对齐窗口。** 对齐到纪元的滚动窗口会把每一个键的窗口放在同样的边界上，这会在每一个边界处产生输出的突发。大多数框架接受一个用于时区的偏移量（一个对齐到本地午夜的每日窗口）。
- **把窗口视为半开区间。** `[start, end)` 避免了对一个恰好落在边界上的事件进行重复计数。
- **预先决定如何处理迟到的数据。** 选项有丢弃、计数后丢弃、旁路输出，或者允许一段会重新触发一个更新后结果的延迟。如果你选择最后一种，下游消费者就必须处理更新，通常是按照键和窗口进行 upsert。
- **留意状态的增长。** 数百万用户的会话，或者很长的跳跃窗口，可能会耗尽内存。使用一个会溢出到磁盘的状态后端（Flink 为此使用 RocksDB），并监控状态的大小。
- **用一个可控的时钟进行测试。** 像示例那样，输入带有明确时间戳的事件，并手动推进水印。在每一个测试中都包含乱序事件和迟到事件。
- **只在有意为之时才使用处理时间窗口。** 对于诸如“每秒消费的消息数”之类的运维指标，它们是没问题的，因为在那里，到达时间正是你所指的意思。

## 已知应用

- Apache Flink 在键控流上提供滚动窗口、滑动窗口、会话窗口和全局窗口，并带有触发器、驱逐器以及允许的延迟。
- Apache Beam，以及运行它的 Google Cloud Dataflow，基于 Dataflow 模型提供固定窗口、滑动窗口和会话窗口。
- Kafka Streams 支持滚动窗口、跳跃窗口、滑动窗口和会话窗口，并为迟到的记录提供一个宽限期。
- Azure Stream Analytics 把滚动窗口、跳跃窗口、滑动窗口、会话窗口和快照窗口作为 SQL 函数提供。
- Spark Structured Streaming 借助水印，在事件时间列上按 `window()` 和 `session_window()` 进行分组。

## 相关模式

- [流处理](../流处理/)：更宽泛的模式；窗口化是流处理器让聚合变得有限的方式。
- [水印](../水印/)：决定一个事件时间窗口何时完整到足以触发；窗口化则决定一个事件属于哪一个窗口。
- [Kappa 架构](../kappa-架构/)：依赖于事件时间窗口，使重放日志能够重现过去的结果。
- [Lambda 架构](../lambda-架构/)：把一个带窗口的速度层与一个稍后对其进行修正的批处理层配对。
- [物化视图](../物化视图/)：窗口结果的一个常见接收端，也是当你需要全时段聚合时的替代方案。
- [变更数据捕获](../变更数据捕获/)：被窗口化的事件流的一个常见来源。
- [背压](../背压/)：当输入的速度超过一个缓慢的带窗口聚合时，防止它被压垮。

## 参考文献与延伸阅读

- Tyler Akidau、Slava Chernyak 和 Reuven Lax，*Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*，O'Reilly Media，2018 年。第 2 章和第 4 章深入地介绍了窗口化。
- Tyler Akidau 等，“The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing”，*Proceedings of the VLDB Endowment* 8(12)，2015 年。<https://doi.org/10.14778/2824032.2824076>
- Tyler Akidau，“The world beyond batch: Streaming 101”，O'Reilly Radar，2015 年。<https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/>
- Tyler Akidau，“The world beyond batch: Streaming 102”，O'Reilly Radar，2016 年。<https://www.oreilly.com/radar/the-world-beyond-batch-streaming-102/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 11 章“Stream Processing”。<https://dataintensive.net/>
- Apache Flink 文档，“Windows”。<https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/>
- Apache Beam 文档，“Beam Programming Guide”，关于窗口化的一节。<https://beam.apache.org/documentation/programming-guide/>
- Apache Kafka 文档，“Streams DSL”，关于窗口化的一节。<https://kafka.apache.org/documentation/streams/developer-guide/dsl-api.html>
- Microsoft，“Introduction to Stream Analytics windowing functions”，Azure 文档。<https://learn.microsoft.com/en-us/azure/stream-analytics/stream-analytics-window-functions>
