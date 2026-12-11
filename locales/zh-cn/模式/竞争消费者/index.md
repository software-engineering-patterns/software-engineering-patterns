---
title: 竞争消费者
slug: 竞争消费者
category: enterprise-integration
kind: pattern
summary: 在同一个点对点通道上运行好几个消费者，使它们分担工作，而每一条消息只由其中一个消费者处理。
aliases:
  - 工作者池
  - 工作队列
  - 消费者组
  - Worker Pool
  - Work Queue
  - Consumer Group
tags:
  - messaging
  - scalability
  - queues
  - integration
  - eip
related:
  - 点对点通道
  - 轮询消费者
  - 事件驱动消费者
  - 消息分发器
  - 基于队列的负载均衡
  - 幂等接收者
  - 顺序车队
  - 优先级队列
---
# 竞争消费者

## 概要

竞争消费者是连接到一个[点对点通道](../点对点通道/)上的好几个独立的接收者。通道把每一条消息恰好交给其中一个接收者，所以增加消费者就会增加吞吐量，而失去一个消费者只会让系统变慢。这是水平扩展消息处理、并在单个工作者失败时让处理继续进行的标准方式。

## 别名

工作者池（Worker Pool）、工作队列（Work Queue）。在 Apache Kafka 中，对应的概念是消费者组；在 NATS 中，它是队列组。

## 意图

由多个消费者并发地处理来自一个通道的消息，使吞吐量随着消费者的数量而扩展，并且任何一个消费者的失败都不会使处理停止。

## 问题

一个会计平台在月末生成 PDF 发票。在最后一个工作日，客户在几个小时之内触发了大约 400,000 次发票渲染。每一次渲染都要加载账户的明细行、对文档进行排版，并把 PDF 上传到对象存储，耗时一到五秒。

一台机器上的一个工作进程每小时大约处理 1,500 张发票。按照这个速度，月末结算将需要十多天。把这个单一的工作者改为多线程会有所帮助，直到机器的 CPU 和内存耗尽，然后问题又回来了，还多了一个风险：如果那一台机器宕机了，开票就会完全停止。

团队需要在高峰期投入更多的机器来完成工作，在平静的几周里投入更少的机器，而生产者不需要知道也不关心有多少个工作者，并且没有任何一张发票会被渲染两次或被跳过。

## 背景与制约因素

- **负载是变化的。** 高峰可能是基线的 50 倍，而整个月都为高峰容量付费是一种浪费。
- **生产者不应当知道消费者。** 计费服务应当发送“渲染发票 2024-11-00042”，而不需要选择由哪一个工作者来完成它。
- **每一项作业都必须只完成一次。** 两个工作者渲染并通过电子邮件发送同一张发票是一个可见的缺陷。
- **工作者会失败。** 机器会重启，部署会滚动，容器会被驱逐；处理中的工作绝不能丢失。
- **有些工作必须保持顺序。** 对同一个账户的更新可能需要按顺序应用，而并行性会威胁到这一点。
- **下游系统是有限制的。** 五十个工作者可能会压垮一个在五个工作者时还游刃有余的数据库。

## 解决方案

在单个点对点通道上创建多个消费者，并让消息系统决定由哪一个消费者接收每一条消息。Hohpe 和 Woolf 把它总结为：“在单个通道上创建多个竞争消费者，使这些消费者可以并发地处理多条消息。”

通道负责协调。一个取走一条消息的消费者在一个锁或租约之下持有它（根据代理的不同，被称为可见性超时、窥视锁定或未确认投递）。如果消费者进行了确认，消息就被移除。如果消费者崩溃了或者租约到期了，消息就会变为可供另一个消费者使用。消费者之间从不相互交谈；它们只通过通道进行竞争。

有两点说明可以让这个思想保持准确。第一，它只适用于点对点语义：把好几个消费者连接到一个[发布-订阅通道](../发布-订阅通道/)上，每一个消费者都会得到它自己的副本，这会成倍地增加工作，而不是分担工作。第二，保证是至少一次，而不是恰好一次：一个消费者可能完成了工作，却在确认之前崩溃了，而另一个消费者会再做一遍。

参与者有：

- **生产者**：向通道发送消息，并不知道存在多少个消费者。
- **通道**：一个把每一条消息分配给一个消费者，并在失败时重新投递的队列（或者一个分区的日志）。
- **消费者**：相同的、无状态的工作者，每一个都是一个[轮询消费者](../轮询消费者/)或一个[事件驱动消费者](../事件驱动消费者/)。
- **扩缩器**（可选）：根据队列深度或消息的存在时间调整消费者的数量。

## 结构

```mermaid
flowchart LR
    P1[Billing service] --> Q[(invoice-render queue)]
    P2[Admin re-send tool] --> Q
    Q -->|message 1| W1[Worker A]
    Q -->|message 2| W2[Worker B]
    Q -->|message 3| W3[Worker C]
    S[Autoscaler] -. reads queue depth .-> Q
    S -. adds or removes .-> W3
```

生产者写入一个队列。每一条消息都会去往最先索取或者有空闲容量的那个工作者。自动扩缩器监视积压，并改变工作者的数量。当工作者来来去去时，生产者没有任何变化。

## 示例

下面的工作者负责渲染发票。它是针对一个小的队列接口编写的，所以同样的代码可以通过一个薄适配器运行在 Amazon SQS、Azure Service Bus 或 RabbitMQ 上。想运行多少个副本就运行多少个；队列会让它们相互竞争，这是一种不需要负载均衡器的[负载均衡](https://en.wikipedia.org/wiki/Load_balancing_(computing))形式。

```typescript
interface LeasedMessage<T> {
  id: string;
  body: T;
  deliveryCount: number;
  complete(): Promise<void>; // delete from the queue
  abandon(): Promise<void>; // make visible to other consumers again
  deadLetter(reason: string): Promise<void>;
}

interface WorkQueue<T> {
  receive(max: number, waitSeconds: number): Promise<LeasedMessage<T>[]>;
}

interface RenderInvoice {
  invoiceId: string;
  accountId: string;
  period: string; // for example "2024-11"
}

interface ProcessedStore {
  has(key: string): Promise<boolean>;
  mark(key: string, ttlSeconds: number): Promise<void>;
}

const MAX_DELIVERIES = 5;

export class InvoiceRenderWorker {
  private running = true;

  constructor(
    private readonly workerId: string,
    private readonly queue: WorkQueue<RenderInvoice>,
    private readonly processed: ProcessedStore,
    private readonly render: (job: RenderInvoice) => Promise<void>,
    private readonly concurrency = 4,
  ) {}

  async run(): Promise<void> {
    while (this.running) {
      const batch = await this.queue.receive(this.concurrency, 20);
      await Promise.all(batch.map((m) => this.process(m)));
    }
  }

  stop(): void {
    this.running = false;
  }

  private async process(message: LeasedMessage<RenderInvoice>): Promise<void> {
    if (message.deliveryCount > MAX_DELIVERIES) {
      await message.deadLetter("too many failed attempts");
      return;
    }

    // Another worker may already have finished this invoice before crashing.
    const key = `invoice-render:${message.body.invoiceId}`;
    if (await this.processed.has(key)) {
      await message.complete();
      return;
    }

    try {
      await this.render(message.body); // overwrites the same PDF path, so a rare re-render is harmless
      await this.processed.mark(key, 7 * 24 * 3600);
      await message.complete();
      console.log(`${this.workerId} rendered ${message.body.invoiceId}`);
    } catch (error) {
      await message.abandon();
      console.error(`${this.workerId} failed ${message.body.invoiceId}`, error);
    }
  }
}

// How many workers should run? Aim to clear the backlog within a target time.
export function desiredWorkers(params: {
  backlog: number;
  perWorkerPerMinute: number;
  targetMinutes: number;
  min: number;
  max: number;
}): number {
  const needed = Math.ceil(params.backlog / (params.perWorkerPerMinute * params.targetMinutes));
  return Math.min(params.max, Math.max(params.min, needed));
}

// Usage: each container starts one worker.
declare const queue: WorkQueue<RenderInvoice>;
declare const processed: ProcessedStore;
declare function renderAndUpload(job: RenderInvoice): Promise<void>;

const worker = new InvoiceRenderWorker(
  process.env.HOSTNAME ?? "worker-local",
  queue,
  processed,
  renderAndUpload,
);
process.once("SIGTERM", () => worker.stop());
await worker.run();

// 400,000 invoices, 100 per worker per minute, finish within 2 hours, at most 60 workers.
console.log(desiredWorkers({ backlog: 400_000, perWorkerPerMinute: 100, targetMinutes: 120, min: 2, max: 60 }));
// 34
```

这个工作者完全不包含协调代码。它从不询问存在哪些其他的工作者，也不需要这样做。队列的租约保证同一时刻只有一个工作者持有一条消息，而已处理键的存储会把大部分重复的投递变成空操作。键只在渲染成功之后才会被写入，所以渲染中途的一次崩溃会导致一次重试，而不是一张被悄无声息地跳过的发票；剩下的时间窗口（在上传与标记之间的一次崩溃）的代价是一次无害的重新渲染，因为上传会覆盖同一个对象。`desiredWorkers` 函数就是一个诸如 KEDA（Kubernetes 事件驱动自动扩缩）之类的自动扩缩器或者一条云自动扩缩规则所应用的逻辑：根据积压进行扩缩，并为最大值设置上限以保护下游系统。

## 何时使用

- 一个消费者跟不上到达的速率，而每一条消息的工作都独立于其他消息。
- 负载是突发性的，而你想在不改动生产者的情况下增加和移除容量。
- 你需要可用性：如果一个工作者宕机了，其他工作者应当继续工作，并接手它未完成的消息。
- 消息是应当只发生一次的命令或作业（渲染、调整大小、发送、导入），而不是每一个监听者都需要的通知。
- 你想与[基于队列的负载均衡](../基于队列的负载均衡/)结合使用，让队列吸收一次尖峰，而由一个有界的消费者池把它排空。

## 何时不使用

- 消息必须以严格的全局顺序进行处理。并行的消费者会重新排列工作；使用单个消费者，或者按键进行分区并参见[顺序车队](../顺序车队/)。
- 每一个消费者都需要每一条消息，就像缓存失效或审计数据源那样。那是一个[发布-订阅通道](../发布-订阅通道/)。
- 瓶颈是一个共享的下游资源（一个数据库、一个有速率限制的 API）。更多的消费者只会增加争用；修复瓶颈或者进行[节流](../节流/)。
- 针对不同消息类型的工作需要在一个拥有共享资源（例如单个连接或一个缓存）的进程之内进行协调。一个消费者内部的[消息分发器](../消息分发器/)可能更合适。
- 处理器无法被做成幂等的，而重复是不可接受的。至少一次投递最终会产生一次重复。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通过增加消费者，吞吐量可以水平扩展 | 跨消费者的消息顺序会丢失 |
| 一个消费者的失败不会使处理停止 | 可能出现重复处理；处理器必须是幂等的 |
| 生产者不知道消费者的数量 | 下游系统可能会被许多消费者压垮 |
| 天然适合根据队列深度进行自动扩缩 | 如果没有死信处理，毒消息可能会反复地让工作者崩溃 |
| 消费者中没有协调代码 | 更难推理哪一个消费者做了什么；追踪和关联 ID 变得必不可少 |

核心矛盾在于并行性与顺序之间。你增加的每一个消费者都会提高吞吐量和韧性，同时也会增加两条相关的消息被同时处理或者被乱序处理的机会。大多数系统通过在独立的键之间保持并行、在一个键之内串行化来解决这个问题：Kafka 按消息键进行分区，Azure Service Bus 提供会话，Amazon SQS FIFO 队列提供消息组。你用一点峰值并行性换来了按键的顺序，而这通常正是重要的那种顺序。

## 实现要点

- **让消费者成为幂等的。** 使用[幂等接收者](../幂等接收者/)模式：一个已处理消息的存储、一个天然的幂等键，或者一次 upsert，使重新投递变得无害。
- **调整租约。** 可见性或锁定超时必须超过处理时间，否则一个缓慢的工作者的消息会在它仍然忙碌时被交给第二个工作者。对于长作业，要续期锁。
- **限制预取。** 如果每一个消费者都预取 1,000 条消息，一个消费者就可能把队列囤积起来，而其他消费者却闲着。让预取接近消费者的并发度。
- **把毒消息送进死信。** 跟踪投递次数，并把反复失败的消息移到一个[死信通道](../死信通道/)，使一条坏消息不能在每一个工作者之间轮转。
- **了解你的代理的模型。** 在 Kafka 中，每一个分区被分配给一个组中的一个消费者，所以一个有 12 个分区的主题在那个组中最多支持 12 个活跃的消费者；多余的消费者会闲置。经典的队列（RabbitMQ、SQS、Service Bus）没有这样的上限。
- **根据正确的信号进行扩缩。** 对于均匀的作业，队列深度很有效；当作业大小不一时，最老的消息的存在时间效果更好。设置一个下游系统可以承受的最大值。
- **用单独的队列确定优先级。** 竞争消费者大致按照到达的顺序处理消息。对于紧急的工作，使用一个带有专用消费者的[优先级队列](../优先级队列/)设置。
- **用混沌进行测试。** 在测试中在处理消息的中途杀死工作者，并验证每一条消息都至少被处理了一次，并且重复没有任何可见的影响。

## 已知应用

- Amazon SQS、Azure Service Bus 队列和 RabbitMQ 队列都把每一条消息投递给许多消费者中的一个；RabbitMQ 的“Work Queues”教程讲授的正是这种设置。
- Apache Kafka 消费者组在组成员之间划分一个主题的分区。
- NATS 队列组把每一条消息分发给组中的一个成员。
- 诸如 Celery（Python）和 Sidekiq（Ruby）之类的后台作业系统运行着从一个代理或 Redis 中争夺作业的工作者池。
- KEDA 针对许多代理，根据队列长度扩缩消费者的 Kubernetes 部署。

## 相关模式

- [点对点通道](../点对点通道/)：让竞争成为可能的通道语义。
- [轮询消费者](../轮询消费者/)和[事件驱动消费者](../事件驱动消费者/)：每一个竞争消费者接收消息的两种方式。
- [消息分发器](../消息分发器/)：在一个消费者内部把消息分发给执行者，而不是让单独的消费者在通道上竞争。
- [基于队列的负载均衡](../基于队列的负载均衡/)：队列吸收尖峰；竞争消费者把它排空。
- [幂等接收者](../幂等接收者/)：让重复投递变得安全的伙伴模式。
- [顺序车队](../顺序车队/)：在竞争消费者之间恢复按组的顺序。
- [优先级队列](../优先级队列/)：给紧急的消息配备它们自己的消费者。
- [选择性消费者](../选择性消费者/)：同时还对它们接受哪些消息进行过滤的竞争消费者。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 10 章“Messaging Endpoints”。
- Gregor Hohpe 和 Bobby Woolf，“Competing Consumers”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/CompetingConsumers.html>
- Microsoft，“Competing Consumers pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft，“Queue-Based Load Leveling pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- RabbitMQ，“Work Queues”教程（JavaScript）。<https://www.rabbitmq.com/tutorials/tutorial-two-javascript>
- Apache Kafka 文档，“Introduction: Main Concepts and Terminology”。<https://kafka.apache.org/documentation/#intro_concepts_and_terms>
- NATS 文档，“Queue Groups”。<https://docs.nats.io/nats-concepts/core-nats/queue>
- Amazon Web Services，“Amazon SQS visibility timeout”，Amazon SQS 开发人员指南。<https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 11 章讲述了消费者之间的负载均衡与扇出。
- Wikipedia，“Producer-consumer problem”。<https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
