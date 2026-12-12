---
title: 聚合器
slug: 聚合器
category: enterprise-integration
kind: pattern
summary: 收集相关的消息，判断集合何时完整，并把它们组合成单条消息。
aliases:
  - 消息聚合器
  - 聚集
  - Message Aggregator
  - Gather
tags:
  - messaging
  - integration
  - stateful
  - correlation
related:
  - 拆分器
  - 关联标识符
  - 分散-聚集
  - 组合消息处理器
  - 重排序器
  - 流程管理器
  - 窗口化
  - 幂等接收者
---
# 聚合器

## 概要

聚合器是一个有状态的过滤器，它接收一个消息流，按照一个关联标识符对相关的消息进行分组，并在一个分组完整时，发布一条由这个分组构建而成的组合消息。每一个聚合器都必须回答的三个问题是：哪些消息属于同一组，一个分组何时完成，以及如何组合它。大部分困难都存在于第二个问题之中。

## 别名

消息聚合器（Message Aggregator）。在分散-聚集的设置中，聚合步骤常常被直接称为“聚集”（gather）或“合并”（join）。

不要把它与领域驱动设计中的[聚合](../聚合/)相混淆，后者是围绕领域对象的一条一致性边界；也不要把它与[网关聚合](../网关聚合/)相混淆，后者在单个请求内部组合同步的 API 调用。

## 意图

把好几条各自独立但相互关联的消息重新变回一条消息，让下游的消费者可以把它作为一个整体来处理，而这些消费者不需要知道这项工作曾经被拆分过。

## 问题

你的订单系统把每一个订单拆分成订单行，使仓库可以并行地预留库存（参见[拆分器](../拆分器/)）。每一个仓库工作者都会发布一个结果：已预留、缺货待补或失败。然而，客户应当收到一封说“三件商品今天发货，一件缺货待补”的电子邮件，而不是四封以随机顺序到达的单独邮件。计费应当只对实际发货的东西扣款一次。

所以必须有某样东西去监听结果流，这个流混杂了来自数千个订单的订单行，并判断出这四个结果属于订单 81723，而且应当有四个。然后它必须等待，因为结果在不同的时间到达。并且它必须应对那些棘手的情况：一个仓库停机了，它的结果永远不会到来；一个结果被投递了两次；一个结果在你已经放弃并发出了电子邮件十分钟之后才到达。

这些都不是罕见的情况。在任何消息独立传递的系统中，它们都是常态。

## 背景与制约因素

- **相关的消息交错地、乱序地到达。** 聚合器看到的是一个混杂的流，必须按照关联对它进行分拣。
- **完整性是一个业务决策。** “所有四行都已回复”是一条规则；“两秒之内最好的三个报价”是另一条；“到下午 6 点为止我们所拥有的任何东西”是第三条。
- **有些消息永远不会到达。** 永远等待下去会泄漏内存，并让客户得不到答复，所以你需要一个超时，以及一项针对部分结果的策略。
- **消息可能会重复。** 至少一次投递意味着同一个部分可能会出现两次，而它绝不能被计数两次。
- **状态必须在重启之后依然存在。** 一个只在内存中持有分组的聚合器会在部署时丢失它们。
- **迟到者需要一个归宿。** 一个在它的分组已经被释放之后才到达的部分，绝不能开启一个全新的、永远不会完成的分组。

## 解决方案

在相关消息到达的通道上放置一个聚合器。它维护一个以关联标识符为键的开放分组存储。对于每一条传入的消息，它：

1. **进行关联**：读取[关联标识符](../关联标识符/)，并找到或创建分组。如果这个分组已经关闭了，它就把这条消息作为一个迟到者来处理（通常是记录并丢弃它，或者把它路由到别处）。
2. **进行去重**：忽略一个其消息 ID 已经被存储过的部分。
3. **存储**这个部分到分组中，并持久化分组。
4. **检查完整性**，使用所选的策略。
5. **释放**完整的分组：用聚合算法组合各个部分，发布结果，移除分组，并把关联 ID 记录为已关闭。

一个单独的计时器检查开放的分组，并释放（或判定失败）那些已经等待了太久的分组。

Hohpe 和 Woolf 列出了几种完整性策略，而你会遇到所有这些策略：

- **等待全部**：当预期数量的部分已经到达时完成。预期的计数通常来自拆分器的序列元数据。
- **超时**：在一段固定的时间之后，以已经到达的东西完成。
- **首个最佳**：一旦第一个可以接受的响应到达就完成。
- **带覆盖的超时**：等待直到超时，但如果出现了一个足够好的答案，就提前释放。
- **外部事件**：当一条单独的消息这样说时完成，例如一个日终信号。

聚合算法同样多种多样：挑选最好的部分（最低的报价），把各个部分浓缩成一个摘要（总金额、平均值），或者把它们全部收集到一个列表中以供以后评估。

参与者有输入通道、带有其分组存储的聚合器、完整性策略、聚合函数、一个计时器以及输出通道。

## 结构

```mermaid
flowchart LR
    IN[(line-results)] --> A{{Aggregator}}
    A <--> ST[(Group store)]
    T[Timeout sweeper] --> A
    A -->|complete group| OUT[(order-confirmations)]
    A -->|timed-out group| OUT
    A -. late or duplicate .-> LOG[Discard and log]
```

许多订单的结果交错地到达一个通道。聚合器把每一个结果归档到一个持久存储中的一个分组里。当一个分组满足它的完整性规则时，聚合器组合它并发布一份确认。一个清扫器定期释放那些等待了太久的分组，并把它们标记为不完整。针对已经关闭的分组的消息，以及完全相同的重复消息，会被记录并丢弃。

## 示例

下面的聚合器对部分类型和输出类型是泛型的。它支持一个完整性谓词、一个带有部分释放的超时、按消息 ID 的去重，以及用于处理迟到者的已关闭分组追踪。存储是一个接口；为了清晰起见展示了一个内存版本，但在生产环境中你会用一个数据库或者代理自身的状态来支撑它。

```typescript
export interface Part<T> {
  messageId: string;
  correlationId: string;
  sequence?: { position: number; size?: number; last: boolean };
  body: T;
}

export interface Group<T> {
  correlationId: string;
  parts: Map<string, Part<T>>;
  openedAt: number;
  expectedSize?: number;
}

export interface GroupStore<T> {
  load(correlationId: string): Promise<Group<T> | undefined>;
  save(group: Group<T>): Promise<void>;
  close(correlationId: string): Promise<void>; // removes the group and remembers it as closed
  isClosed(correlationId: string): Promise<boolean>;
  openedBefore(timestamp: number): Promise<Group<T>[]>;
}

export type IsComplete<T> = (group: Group<T>) => boolean;
export type Combine<T, R> = (correlationId: string, parts: T[], complete: boolean, expectedSize?: number) => R;

export const waitForAll = <T>(): IsComplete<T> => (group) =>
  group.expectedSize !== undefined && group.parts.size >= group.expectedSize;

export type AcceptOutcome = "pending" | "released" | "duplicate" | "late";

export class Aggregator<T, R> {
  private readonly now: () => number;

  constructor(
    private readonly options: {
      store: GroupStore<T>;
      isComplete: IsComplete<T>;
      combine: Combine<T, R>;
      emit: (result: R, correlationId: string) => Promise<void>;
      timeoutMs: number;
      now?: () => number;
    },
  ) {
    this.now = options.now ?? Date.now;
  }

  async accept(part: Part<T>): Promise<AcceptOutcome> {
    const { store } = this.options;
    if (await store.isClosed(part.correlationId)) return "late";

    const group = (await store.load(part.correlationId)) ?? {
      correlationId: part.correlationId,
      parts: new Map<string, Part<T>>(),
      openedAt: this.now(),
    };
    if (group.parts.has(part.messageId)) return "duplicate";

    group.parts.set(part.messageId, part);
    if (part.sequence?.size !== undefined) group.expectedSize = part.sequence.size;
    else if (part.sequence?.last) group.expectedSize = part.sequence.position;

    if (this.options.isComplete(group)) {
      await this.release(group, true);
      return "released";
    }
    await store.save(group);
    return "pending";
  }

  /** Call periodically; releases groups that waited longer than the timeout. */
  async sweep(): Promise<number> {
    const stale = await this.options.store.openedBefore(this.now() - this.options.timeoutMs);
    for (const group of stale) await this.release(group, false);
    return stale.length;
  }

  private async release(group: Group<T>, complete: boolean): Promise<void> {
    const ordered = [...group.parts.values()].sort(
      (a, b) => (a.sequence?.position ?? 0) - (b.sequence?.position ?? 0),
    );
    const result = this.options.combine(group.correlationId, ordered.map((p) => p.body), complete, group.expectedSize);
    await this.options.emit(result, group.correlationId);
    await this.options.store.close(group.correlationId);
  }
}

export class InMemoryGroupStore<T> implements GroupStore<T> {
  private readonly open = new Map<string, Group<T>>();
  private readonly closed = new Set<string>();

  async load(id: string) { return this.open.get(id); }
  async save(group: Group<T>) { this.open.set(group.correlationId, group); }
  async close(id: string) { this.open.delete(id); this.closed.add(id); }
  async isClosed(id: string) { return this.closed.has(id); }
  async openedBefore(ts: number) { return [...this.open.values()].filter((g) => g.openedAt < ts); }
}
```

这里是它把仓库的结果聚合成一份订单确认。如果一个仓库在 15 分钟之内都没有回复，客户仍然会收到一份确认，并被标记为部分的，以便客服进行跟进。

```typescript
interface LineResult {
  lineNumber: number;
  sku: string;
  status: "reserved" | "backordered" | "failed";
  warehouse?: string;
}

interface OrderConfirmation {
  orderId: string;
  complete: boolean;
  shipping: LineResult[];
  backordered: LineResult[];
  failed: LineResult[];
  missingLines: number;
}

declare function publish(channel: string, payload: unknown): Promise<void>;

const confirmations = new Aggregator<LineResult, OrderConfirmation>({
  store: new InMemoryGroupStore<LineResult>(),
  isComplete: waitForAll(),
  timeoutMs: 15 * 60_000,
  combine: (orderId, results, complete, expectedSize) => ({
    orderId,
    complete,
    shipping: results.filter((r) => r.status === "reserved"),
    backordered: results.filter((r) => r.status === "backordered"),
    failed: results.filter((r) => r.status === "failed"),
    missingLines: expectedSize === undefined ? 0 : Math.max(0, expectedSize - results.length),
  }),
  emit: (confirmation) => publish("order-confirmations", confirmation),
});

export async function onLineResult(message: Part<LineResult>): Promise<void> {
  const outcome = await confirmations.accept(message);
  if (outcome === "late") console.warn("late line result discarded", message.messageId);
}

setInterval(() => {
  confirmations.sweep().catch((error: unknown) => console.error("aggregator sweep failed", error));
}, 30_000);
```

有三个细节比它们看起来更重要。聚合器从各个部分本身得知预期的大小，所以它不需要一个通往拆分器的旁路通道。它记录已关闭的关联 ID，所以一个掉队者无法开启一个永远不会完成的僵尸分组。并且它在组合之前按位置对各个部分排序，所以即使到达的顺序不是确定性的，输出也是确定性的。

## 何时使用

- 你之前拆分了一条消息，而之后需要一个组合起来的结果。
- 你把一个请求发送给了好几个响应者，并需要合并回复或从中进行选择，就像在[分散-聚集](../分散-聚集/)中那样。
- 下游系统想要批次：例如，把单独的支付事件组合成每个商户每天一个结算文件。
- 你需要在异步的响应者之间实现“首个可以接受的答案”或“截止期限之前的最佳答案”的语义。
- 相关的消息携带着一个关联标识符，或者某样可以充当关联标识符的东西。

## 何时不使用

- 你只需要消息按正确的顺序排列，而不需要组合。使用一个[重排序器](../重排序器/)。
- 你在把连续的、无界的事件流组合成时间桶（例如，每分钟的点击次数）。流处理窗口，就像在[窗口化](../窗口化/)中那样，能更稳健地处理事件时间、水位线和迟到的数据。
- 响应在单个同步请求之内返回。普通的并发调用，就像在[API 组合](../api-组合/)或[网关聚合](../网关聚合/)中那样，比持久化的聚合状态更简单。
- 在组合之后，你必须决定进一步的步骤、进行补偿或者产生分支。那是一个[流程管理器](../流程管理器/)或 [Saga 模式](../saga-模式/)，而一个聚合器只是它们的一个狭窄的特例。
- 没有人能告诉你一个分组何时完整。一个没有完整性规则的聚合器只会不断累积状态直到超时，这是一个伪装起来的批处理作业。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在并行或分布式的工作之后恢复出一个单一的、连贯的结果 | 有状态：需要一个持久存储、清理和容量规划 |
| 下游的消费者永远看不到拆分 | 完整性规则和超时很难做对 |
| 支持灵活的策略：全部、首个、最佳、按截止期限 | 对同一个分组的并发需要加锁或分区 |
| 去重和迟到者处理存在于一个地方 | 引入了延迟：结果要等待最慢的那个部分 |
| 组合逻辑是一个纯函数，很容易测试 | 部分结果把困难的决策推给了业务 |

核心矛盾在于完整性与及时性之间。等待每一个部分会给出最准确的结果和最糟糕的延迟，而如果任何一个部分丢失了，它就根本给不出结果。提前释放会给出快速的答案，但可能是错误的或不完整的。对此没有技术上的答案：去问业务方一个部分结果值多少，以及一位客户可以等待多久，然后把它编码为一个超时，以及一个下游系统必须显式处理的“部分”标志。

## 实现要点

- **防范并发更新。** 如果两个消费者同时处理同一个分组的部分，两者都可能加载、添加并保存，而只有一次写入会胜出。按关联 ID 对输入通道进行分区，使一个消费者拥有每一个分组，或者在分组记录上使用乐观并发控制。
- **持久化状态，并为它设定边界。** 使用一个在重启之后依然存在的存储。在一段合理的时间之后让已关闭 ID 的标记过期，否则它们会无限制地增长。
- **恰好释放一次。** 发出结果和关闭分组是两个步骤。如果你在它们之间崩溃，分组会被再次释放；让输出成为幂等的，例如使用关联 ID 作为输出的消息 ID。
- **当心空分组。** 如果一个拆分器产生了零个部分，聚合器就什么也看不到，并且永远不会触发。在拆分器那里处理这种情况。
- **相对于最慢的健康响应者来选择超时**，而不是相对于平均的响应者，并测量分组超时的频率。一个很高的比率意味着一个出了故障的响应者，而不是一个调优问题。
- **让组合步骤保持纯粹。** 给定按同样顺序排列的同样的部分，它应当产生同样的输出。这让它的单元测试变得轻而易举，也让重放变得安全。
- **用一个可注入的时钟进行测试。** `now` 选项让测试可以推进时间以触发清扫器，而无需休眠。

## 已知应用

- Apache Camel 的 `aggregate` 处理器使用一个可插拔的 `AggregationStrategy`、诸如大小、超时、间隔和谓词之类的完成条件，以及一个用于持久化状态的可插拔 `AggregationRepository`。
- Spring Integration 的聚合器使用一个 `MessageGroupStore`、一个释放策略和一个关联策略，并支持分组超时以及丢弃迟到的消息。
- MuleSoft 的 Scatter-Gather 路由器把它的并行路线的结果聚合成单条消息。
- 诸如 Apache Flink 和 Kafka Streams 之类的流处理器提供了窗口聚合，这是这个模式的一个面向时间的亲戚。

## 相关模式

- [拆分器](../拆分器/)：产生聚合器之后重新组装的那些部分。
- [关联标识符](../关联标识符/)：聚合器如何知道哪些消息属于同一组。
- [分散-聚集](../分散-聚集/)：广播一个请求，并使用一个聚合器来收集回复。
- [组合消息处理器](../组合消息处理器/)：拆分器、路由器和聚合器协同工作。
- [重排序器](../重排序器/)：同样是有状态的和由关联驱动的，但它重新排列消息，而不是组合它们。
- [流程管理器](../流程管理器/)：一个通用的有状态协调者；一个聚合器是一个只负责等待和组合的特化协调者。
- [窗口化](../窗口化/)：流处理中基于时间窗口的聚合。
- [幂等接收者](../幂等接收者/)：聚合器对每一个部分所执行的去重。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。“Aggregator”模式，包括完整性条件和聚合算法。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Aggregator”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/Aggregator.html>
- Apache Camel 文档，“Aggregate”。<https://camel.apache.org/components/latest/eips/aggregate-eip.html>
- Spring Integration 参考文档，“Aggregator”。<https://docs.spring.io/spring-integration/reference/aggregator.html>
- Claus Ibsen 和 Jonathan Anstey，*Camel in Action*，第 2 版，Manning，2018 年。<https://www.manning.com/books/camel-in-action-second-edition>
- Apache Flink 文档，“Windows”。<https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/>
- Microsoft，“Gateway Aggregation pattern”，Azure 架构中心。同步的、请求期间的近亲。<https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 11 章，“Stream Processing”，讲述了有状态流算子的连接、窗口和容错。
