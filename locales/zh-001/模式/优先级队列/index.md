---
title: 优先级队列
slug: 优先级队列
category: cloud
kind: pattern
summary: 通过给请求一个优先级，并让消费者先处理更高优先级的工作，使紧急的消息在例行的消息之前被处理。
aliases:
  - 带优先级的队列
  - 优先级通道
  - Prioritized Queue
  - Priority Lanes
tags:
  - messaging
  - scheduling
  - quality-of-service
  - scalability
related:
  - 基于队列的负载均衡
  - 竞争消费者
  - 节流
  - 减载
  - 基于内容的路由器
  - 自动扩缩容
  - 顺序车队
---
# 优先级队列

## 概要

优先级队列让重要的工作可以插队。每一个请求都携带一个优先级，而消费者在处理较低优先级的请求之前先处理较高优先级的请求，要么从一个由代理保持排序的单一队列中获取，要么从每个优先级一个的单独队列中获取。结果是，一阵例行工作的突发无法延迟那些最重要的请求。

## 别名

带优先级的队列（Prioritized queue）。在多队列的设计中，单独的队列常常被称为优先级通道（priority lanes）或层级（tiers）。

## 意图

给不同类别的异步工作以不同的服务水平，使高优先级的请求即使在系统正忙于较低优先级的工作时也能被快速处理。

## 问题

一家物流公司运行着一个生成运输标签的后台服务。请求从三个来源到达一个队列：结账流程，在那里一位客户正在等待一个确认；仓库，它为已经在传送带上的包裹重新打印损坏的标签；以及一个为 200,000 个预定的订阅订单预先生成标签的夜间批处理。

每天夜里凌晨 1 点，批处理作业会把 200,000 条消息投放到队列中。工作者以大约每分钟 500 条的速度处理它们，所以清空积压需要超过六个小时。凌晨 2 点，一位仓库工人扫描到一张被撕破的标签，并请求重新打印。那个请求排在大约 170,000 条批处理消息后面，而包裹错过了卡车。一位在凌晨 3 点结账的客户要等待好几个小时才能得到一个通常只需要几秒钟的确认。

一个普通的队列是[先进先出（FIFO）](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics))的：它把每一条消息都视为同样紧急的。添加工作者有所帮助，但你需要足以立即清空最糟糕的突发的容量，而那些容量在一天中的大部分时间里都会闲置。你真正想要的是让重新打印和结账跳到批处理的前面。

## 背景与制约因素

- **并非所有的工作都同样紧急。** 有些请求有一个人在等待、有一份有截止期限的合同，或者涉及金钱；另一些则可以等上好几个小时。
- **容量是有限的，并且是昂贵的。** 为每一类工作都按照最糟糕情况下的突发以全速配置容量是一种浪费。
- **突发是不均匀的。** 低优先级的工作常常以大批量的形式到达，这会淹没一个共享的 FIFO 队列。
- **饥饿是一个真实存在的风险。** 如果高优先级的工作永不停止，低优先级的工作可能永远都不会运行。
- **代理各不相同。** 有些消息代理原生地按优先级排序；许多云队列则不然，只提供 FIFO 或者尽力而为的顺序。
- **优先级必须是可信的。** 如果任何生产者都可以把所有东西都标记为紧急的，优先级就不再有任何意义了。

## 解决方案

给每一条消息附加一个优先级，并让消费者偏向于较高的优先级。有两种常见的实现。

**带有优先级排序的单一队列。** 代理让消息按优先级保持有序，所以一个消费者总是会收到最紧急的可用消息。在内部，这是经典的[优先队列](https://en.wikipedia.org/wiki/Priority_queue)数据结构，通常是一个堆。它对生产者和消费者来说都很简单，但它需要代理的支持，而大多数代理在并发之下只能近似地实现严格的排序。

**多个队列，每个优先级一个。** 生产者把每一条消息路由到对应其优先级的队列。然后消费者要么：

- 作为**每个队列一个的单独池**运行，其规模使高优先级的池相对于它的预期负载拥有更多的容量；要么
- 作为**一个共享池**运行，它先检查高优先级的队列，只在较高优先级的队列为空时才转向较低优先级的队列，或者按照一个加权的比例读取各个队列。

单独的池提供了强隔离，并且很容易独立地扩展。一个共享池能更高效地使用容量，但需要一个公平的选择策略来避免让较低的层级陷入饥饿。

参与者有：

- **生产者**：创建请求，并基于业务规则而不是调用者的偏好来分配它的优先级。
- **路由器**：把消息放进正确的队列，或者设置代理用来排序的优先级属性。它常常是一个[基于内容的路由器](../基于内容的路由器/)。
- **队列**：一个排序的队列，或者每个优先级一个队列。
- **消费者**：按照一个选择策略获取工作：严格优先级、加权，或者带有老化机制的严格优先级。
- **策略所有者**：决定每一个优先级意味着什么的人或配置，常常表达为每一个层级的一个目标延迟。

为了避免[饥饿](https://en.wikipedia.org/wiki/Starvation_(computer_science))，大多数生产环境的设计会使用两种保护措施之一：[老化](https://en.wikipedia.org/wiki/Aging_(scheduling))，在其中等待中的工作会逐渐获得优先级；或者加权选择，在其中每一个层级都保证能获得消费者注意力的一份。

## 结构

```mermaid
flowchart LR
    Checkout[Checkout] --> Router
    Warehouse[Warehouse reprints] --> Router
    Batch[Nightly batch] --> Router
    Router{Assign priority} -->|high| QH[[High queue]]
    Router -->|normal| QN[[Normal queue]]
    Router -->|low| QL[[Low queue]]
    QH --> Pool[Shared worker pool]
    QN --> Pool
    QL --> Pool
    QH --> Dedicated[Dedicated high-priority workers]
```

生产者从不直接选择一个队列；它们描述请求，而由路由器根据业务规则分配一个优先级。共享的工作者池按照它的选择策略轮询各个队列，所以它会先排空高优先级队列，同时仍然给低优先级队列一份有保证的份额。高优先级队列上的一个小的专用池，即使在共享池正忙于一个长时间运行的低优先级作业时，也能为紧急的工作保持一个延迟下限。每一个队列的深度和最老消息的时长是[自动扩缩容](../自动扩缩容/)的独立信号。

## 示例

这个 TypeScript 工作者使用带有一个严格覆盖规则的加权选择从三个队列中读取：如果高优先级队列的等待时间已经超过了它的目标，工作者接下来就会服务它，而不管权重如何。队列客户端是一个轻量的接口，所以同样的逻辑适用于任何提供接收、完成和放弃操作的代理。

```typescript
type Priority = "high" | "normal" | "low";

interface QueueMessage<T> {
  id: string;
  body: T;
  enqueuedAt: number; // epoch ms
}

interface QueueClient<T> {
  receive(): Promise<QueueMessage<T> | undefined>; // undefined when empty
  peekOldestEnqueuedAt(): Promise<number | undefined>;
  complete(message: QueueMessage<T>): Promise<void>;
  abandon(message: QueueMessage<T>): Promise<void>; // makes it visible again for retry
}

interface TierConfig<T> {
  priority: Priority;
  queue: QueueClient<T>;
  weight: number;      // share of attention when every tier has work
  maxWaitMs: number;   // latency target; exceeding it forces this tier next
}

export class PriorityWorker<T> {
  private credits = new Map<Priority, number>();

  constructor(
    private readonly tiers: TierConfig<T>[], // ordered from highest to lowest priority
    private readonly handle: (body: T, priority: Priority) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {
    for (const t of tiers) this.credits.set(t.priority, 0);
  }

  async runOnce(): Promise<boolean> {
    const order = await this.selectionOrder();
    for (const tier of order) {
      const message = await tier.queue.receive();
      if (!message) {
        this.credits.set(tier.priority, 0); // an empty tier forfeits its share this round
        continue;
      }
      this.credits.set(tier.priority, (this.credits.get(tier.priority) ?? 0) - 1);
      try {
        await this.handle(message.body, tier.priority);
        await tier.queue.complete(message);
      } catch (error) {
        await tier.queue.abandon(message);
        console.error(`failed ${tier.priority} message ${message.id}`, error);
      }
      return true;
    }
    return false; // nothing to do anywhere
  }

  private async selectionOrder(): Promise<TierConfig<T>[]> {
    // 1. Any tier past its latency target goes first, highest priority first.
    const now = this.now();
    const overdue: TierConfig<T>[] = [];
    for (const tier of this.tiers) {
      const oldest = await tier.queue.peekOldestEnqueuedAt();
      if (oldest !== undefined && now - oldest > tier.maxWaitMs) overdue.push(tier);
    }

    // 2. Otherwise, weighted round robin: refill credits when all are spent.
    if ([...this.credits.values()].every((c) => c <= 0)) {
      for (const t of this.tiers) this.credits.set(t.priority, t.weight);
    }
    const byCredit = [...this.tiers].sort(
      (a, b) => (this.credits.get(b.priority) ?? 0) - (this.credits.get(a.priority) ?? 0),
    );
    return [...overdue, ...byCredit.filter((t) => !overdue.includes(t))];
  }
}
```

生产者不自己挑选层级。一个小的路由函数把业务规则编码在一个地方：

```typescript
interface LabelRequest {
  orderId: string;
  source: "checkout" | "warehouse-reprint" | "subscription-batch";
  carrier: string;
}

function priorityFor(request: LabelRequest): Priority {
  switch (request.source) {
    case "warehouse-reprint": return "high";   // parcel is physically waiting
    case "checkout": return "normal";          // customer is waiting, seconds matter
    case "subscription-batch": return "low";   // due tomorrow
  }
}

declare const queues: Record<Priority, QueueClient<LabelRequest> & { send(body: LabelRequest): Promise<void> }>;
declare function generateLabel(request: LabelRequest): Promise<void>;

export async function requestLabel(request: LabelRequest): Promise<void> {
  await queues[priorityFor(request)].send(request);
}

const worker = new PriorityWorker<LabelRequest>(
  [
    { priority: "high", queue: queues.high, weight: 6, maxWaitMs: 30_000 },
    { priority: "normal", queue: queues.normal, weight: 3, maxWaitMs: 60_000 },
    { priority: "low", queue: queues.low, weight: 1, maxWaitMs: 8 * 60 * 60_000 },
  ],
  (request) => generateLabel(request),
);

export async function runWorker(signal: AbortSignal): Promise<void> {
  while (!signal.aborted) {
    const didWork = await worker.runOnce();
    if (!didWork) await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
```

在权重为 6、3 和 1 的情况下，一个看到所有三个队列都很繁忙的工作者会把大约 60%、30% 和 10% 的时间分别花在每一个队列上，所以批处理在夜间仍然会有进展。每层级的 `maxWaitMs` 增加了一个硬性的保证：如果重新打印开始积压超过 30 秒，无论权重怎么说，它们都会先被处理。注意，低优先级层级八个小时的目标仍然保证它永远不会被无限期地饿死。

## 何时使用

- 不同的请求确实有着不同的紧急程度，而你可以把它表述为一条业务规则（客户在等待、合同截止期限、付费层级、运营紧急情况）。
- 大量低紧急程度的突发工作与对延迟敏感的工作共享基础设施。
- 你提供有着不同响应时间承诺的服务层级，并希望由一个平台来服务所有的层级。
- 配置足够的容量以在峰值期间以最高速度服务每一个请求，代价过于昂贵。

## 何时不使用

- 所有的工作都有着同样的紧急程度。一个带有[竞争消费者](../竞争消费者/)的普通 FIFO 队列更简单，也更公平。
- 同一个实体的消息必须按顺序处理。优先级在设计上就会对消息重新排序；使用[顺序车队](../顺序车队/)，并把相关的消息保持在一个优先级中。
- 真正的问题是总需求超过了总容量。优先级只决定谁来等待；你仍然需要[自动扩缩容](../自动扩缩容/)、[节流](../节流/)或[减载](../减载/)。
- 优先级由不受信任的调用者在没有限制的情况下选择。每个人都会把他们的请求标记为紧急的。
- 工作是同步的，而调用者正在连接上等待。在那里，请求准入和[限流](../限流/)是比一个队列更好的工具。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 紧急的工作在突发期间能达到它的延迟目标 | 没有老化或权重，低优先级的工作可能会陷入饥饿 |
| 可以按照紧急负载而不是总的峰值负载来确定容量 | 更多的队列、更多的消费者以及更多需要运行的配置 |
| 在共享的基础设施上支持分层的服务水平 | 打破了全局顺序；相关的消息可能会被乱序处理 |
| 让业务优先级变得显式且可以审计 | 代理原生的优先级在并发之下常常只是近似的 |
| 单独的队列提供了独立的指标和扩展信号 | 除非对生产者进行治理，否则优先级膨胀会侵蚀这个方案 |

核心矛盾在于对紧急工作的响应性与对其他所有工作的公平性之间。严格优先级给最高层级最好的延迟，但在一次持续的激增期间可能会永远饿死最低层级。加权或老化策略保护了最低层级，但会让一些低优先级的工作在紧急的工作等待时运行。通过为每一个层级（包括最低的层级）陈述一个延迟目标，选择能在预期负载下满足所有目标的权重，并监控每一个队列中最老消息的时长而不仅仅是队列深度，来解决这个矛盾。

## 实现要点

- **让层级的数量保持很少。** 两三个层级很容易推理。十个层级会给人一种虚假的精确感，并让容量规划变得困难。
- **在受信任的一侧分配优先级。** 在一个由你控制的路由器中，根据请求的来源、客户层级或截止时间推导出优先级，并校验任何由调用者提供的优先级。
- **留意长时间运行的低优先级作业。** 一个刚刚开始了一个 20 分钟的低优先级作业的共享工作者无法抢占它。让作业保持很短，拆分大的作业，或者为高优先级层级保留专用的工作者。
- **了解你的代理。** 当队列在声明时带有一个最大优先级时，RabbitMQ 支持每队列的优先级。JMS 定义了 0 到 9 的消息优先级，代理会尽力而为地遵守它们。Amazon SQS 和 Azure Service Bus 队列没有消息优先级，所以多队列方法（或者每个优先级一个带过滤订阅的 Service Bus 主题）是通常的答案。
- **重试保持它们的优先级。** 一条失败的高优先级消息如果回到低优先级队列中，就会错过它的目标。进入死信的消息也需要一条能感知优先级的路径（参见[死信通道](../死信通道/)）。
- **独立地扩展各个层级。** 使用每队列的深度和消息时长作为自动扩缩容的输入；高优先级层级通常需要更早地扩展。
- **用一次合成的突发进行测试。** 用一大批数据加载低优先级队列，涓流式地发送高优先级消息，并断言高优先级的延迟保持在目标之内，同时批处理仍然能够完成。

## 已知应用

- RabbitMQ 优先级队列，通过 `x-max-priority` 队列参数启用。
- Java 消息服务（JMS）API，它的消息携带一个 0 到 9 的优先级，诸如 Apache ActiveMQ 之类的代理用它来进行排序。
- Sidekiq，Ruby 作业处理器，它支持严格有序的和加权的队列列表。
- 操作系统进程调度器，它们使用优先级类别和老化机制已经有几十年了；这个云模式把同样的思想应用于消息处理。

## 相关模式

- [基于队列的负载均衡](../基于队列的负载均衡/)：用一个缓冲区平滑突发；优先级队列则添加了一个关于哪些被缓冲的工作先被处理的主张。
- [竞争消费者](../竞争消费者/)：扩展对一个队列的消费；每一个优先级层级通常由竞争消费者来服务。
- [节流](../节流/)：限制一个租户或调用者可以提交多少工作；优先级决定的是已被接受的工作的顺序。
- [减载](../减载/)：在过载时丢弃工作，通常从最低的优先级开始。
- [基于内容的路由器](../基于内容的路由器/)：把每一条消息路由到对应其优先级的队列。
- [自动扩缩容](../自动扩缩容/)：当一个层级落后于它的延迟目标时添加消费者。
- [顺序车队](../顺序车队/)：在一个组之内保持顺序；它与优先级的重新排序相冲突，除非一个组保持在一个层级之中。

## 参考文献与延伸阅读

- Microsoft，“Priority Queue pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/priority-queue>
- Microsoft，“Queue-Based Load Leveling pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.enterpriseintegrationpatterns.com/>
- Thomas H. Cormen、Charles E. Leiserson、Ronald L. Rivest 和 Clifford Stein，*Introduction to Algorithms*，第 4 版，MIT Press，2022 年。第 6 章介绍了堆和优先队列。
- David Yanacek，“Avoiding insurmountable queue backlogs”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- RabbitMQ 文档，“Priority Support in Queues”。<https://www.rabbitmq.com/docs/priority>
- Wikipedia，“Priority queue”。<https://en.wikipedia.org/wiki/Priority_queue>
- Wikipedia，“Aging (scheduling)”。<https://en.wikipedia.org/wiki/Aging_(scheduling)>
