---
title: 基于队列的负载均衡
slug: 基于队列的负载均衡
category: resilience
kind: pattern
summary: 在工作的生产者与执行工作的服务之间放置一个持久的队列，使突发在队列中堆积，而服务以一个它能够承受的稳定速率把它们排空。
aliases:
  - 负载平滑
  - 队列缓冲
  - Load Leveling
  - Queue Buffering
tags:
  - messaging
  - scalability
  - availability
  - cloud
related:
  - 竞争消费者
  - 节流
  - 背压
  - 减载
  - 优先级队列
  - 异步请求-应答
  - 死信通道
  - 幂等接收者
---
# 基于队列的负载均衡

## 概要

基于队列的负载均衡在创建工作的代码与执行工作的服务之间放置一个持久的队列。生产者以任务到达的速度把它们放入队列；服务以它能够处理的速率把它们取出。流量尖峰变成了一个暂时更长的队列，而不是一个过载的、正在失败的服务。

## 别名

负载平滑（Load leveling）、队列缓冲（queue buffering）。在 Microsoft Azure 架构中心的目录中，这个模式被命名为“Queue-Based Load Leveling”。

## 意图

把工作到达的速率与它被处理的速率解耦开来，使一个按平均负载配置的服务能够在峰值负载下存活下来，而不会失败或丢弃请求。

## 问题

一家在线商店在每一次客户下单时，都会在一个遗留的企业资源计划（ERP）系统中预留库存。ERP 的 API 每秒大约能处理 40 次预留，超过这个数字它的响应时间就会攀升，并开始返回错误。在正常的一天里，商店每秒发送 10 次。在一次限时抢购期间，它在二十分钟内每秒发送 400 次。

当结账服务同步地调用 ERP 时，限时抢购就会变得很糟糕。ERP 变慢了，结账请求在等待它，结账自己的连接池被填满，客户看到超时，而他们中的许多人会再次点击“下单”，增加了负载。ERP 彻底倒下了，而那些确实到达了它的订单现在处于一个未知的状态。购买一个大到足以应对每秒 400 次的 ERP，所花的钱远远超过每个月那二十分钟所能证明的合理性，而且 ERP 供应商可能根本就不提供这种规格。

订单本身并不需要在下单的同一秒钟就被预留。它们需要的是被可靠地接受，并且很快被预留。“接受”与“执行”之间的那个缺口，正是这个模式所利用的东西。

## 背景与制约因素

- **需求是突发的，容量则不是。** 下游服务常常有硬性的限制：许可的吞吐量、连接上限、第三方配额、一个单线程的遗留系统。
- **为峰值过度配置是昂贵的。** 按照最糟糕的五分钟配置的容量在这个月剩下的时间里都会闲置，而有些系统根本无法扩展。
- **同步的耦合会扩散过载。** 当调用者在等待时，被调用者的缓慢就变成了调用者的缓慢，然后是调用者的调用者的缓慢。
- **有些工作可以被推迟。** 许多任务（预留、电子邮件、报表、缩略图）在几秒或几分钟之后完成也是可以接受的，只要它们不会丢失。
- **队列会掩盖问题。** 一个永远增长的队列就是一次慢动作的中断；平均而言，到达速率仍然必须低于服务速率。
- **异步改变了接口。** 调用者不再在它的响应中得到结果，并且需要另一种方式来获知结果。

## 解决方案

在任务生产者与服务之间引入一个[消息队列](https://en.wikipedia.org/wiki/Message_queue)。生产者发送一条描述每一个任务的消息，并立即返回。一个消费者以一个受控的速率读取消息，这个速率通常受到一个与服务可持续容量相匹配的固定并发数或每秒请求预算的限制，并调用服务。队列吸收了到达速率与处理速率之间的差异。

参与者有：

- **生产者**：接受工作，校验它，把一条消息写入队列，并向它自己的调用者确认收到（常常带有 HTTP `202 Accepted` 和一个状态位置）。
- **队列**：持久的存储，保存消息直到一个消费者确认它们。它提供至少一次的投递、一个可见性超时（使一个崩溃的消费者的消息会被重新投递），以及一个用于持续失败的消息的死信目的地。
- **消费者**：拉取消息，调用服务，并确认成功。它的并发数就是平滑负载的旋钮。
- **服务**：被保护的受限资源。
- **状态存储**（可选）：记录任务的结果，使生产者的调用者可以轮询结果，就像在[异步请求-应答](../异步请求-应答/)中那样。

它与它的相邻模式有何不同很重要，因为它们常常被组合使用：

- [竞争消费者](../竞争消费者/)添加消费者以*更快地*排空一个队列。负载平滑则限制消费，使队列排空得*不快于服务所能承受的速度*。同一个队列可以两者兼顾，配合一个以服务的限制为上限的自动扩缩容器。
- [节流](../节流/)和[限流](../限流/)在前门拒绝或延迟多余的请求。负载平滑则接受它们并推迟工作。
- [背压](../背压/)让生产者放慢速度。负载平滑则有意地不这样做，直到达到队列的限制为止。
- [减载](../减载/)在过载之下丢弃工作。负载平滑则存储它，并且只在积压本身变得太大时才进行卸载。

## 结构

```mermaid
flowchart LR
    C1[Checkout instance 1] -->|enqueue| Q[(Reservation queue)]
    C2[Checkout instance 2] -->|enqueue| Q
    C3[Checkout instance 3] -->|enqueue| Q
    Q -->|"at most 4 in flight"| W[Reservation consumer]
    W -->|"~40 req/s"| E[ERP system]
    Q -.->|after 5 failed receives| D[(Dead-letter queue)]
    W -->|outcome| S[(Status store)]
```

结账实例为每一个订单放入一条消息，无论客户以什么速率产生它们。消费者让固定数量的预留保持在进行中，这限制了 ERP 上的负载。在限时抢购期间，队列会增长；之后，消费者会逐步处理完它。反复失败的消息会被移到一个[死信通道](../死信通道/)中以供检查，而不是堵住队伍。

## 示例

应用程序代码依赖于一个小的队列接口。托管的队列服务（Amazon SQS、Azure Queue Storage、Azure Service Bus、Google Cloud Pub/Sub）和代理（RabbitMQ）都提供了它所需要的操作：发送、带着一个可见性超时接收、确认，以及延迟的重新投递。重新投递的限制和死信队列是在队列本身上配置的。

```typescript
export interface QueueMessage<T> {
  id: string;
  body: T;
  sentAt: number;       // epoch ms, set by the queue
  receiveCount: number; // 1 on first delivery
}

export interface WorkQueue<T> {
  send(body: T): Promise<void>;
  receive(waitMs: number): Promise<QueueMessage<T> | undefined>;
  ack(message: QueueMessage<T>): Promise<void>;
  retryLater(message: QueueMessage<T>, delayMs: number): Promise<void>;
  approximateDepth(): Promise<number>;
}

export interface ReserveStock {
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

type ReservationStatus = "pending" | "reserved" | "rejected" | "expired";

export interface StatusStore {
  set(orderId: string, status: ReservationStatus): Promise<void>;
}
```

生产者一侧进行校验，记录一个待处理的状态，并放入队列。它只在积压深到无法在一段合理的时间内被排空时才拒绝新的工作，这是在队列边缘的一种有意的、显式的[减载](../减载/)形式。

```typescript
type SubmitResult =
  | { accepted: true; statusUrl: string }
  | { accepted: false; retryAfterSeconds: number };

export class ReservationIntake {
  constructor(
    private readonly queue: WorkQueue<ReserveStock>,
    private readonly statuses: StatusStore,
    private readonly maxBacklog: number,
  ) {}

  async submit(command: ReserveStock): Promise<SubmitResult> {
    if (command.lines.length === 0) throw new Error("order has no lines");
    if ((await this.queue.approximateDepth()) >= this.maxBacklog) {
      return { accepted: false, retryAfterSeconds: 30 };
    }
    await this.statuses.set(command.orderId, "pending");
    await this.queue.send(command);
    return { accepted: true, statusUrl: `/orders/${command.orderId}/reservation` };
  }
}
```

消费者运行固定数量的循环。决定 ERP 受到多大冲击的是这个数字，而不是到达速率。比业务截止时间更老的消息会被作为过期处理，而不是被处理，使一个巨大的积压不会在几个小时之后造成陈旧的预留。

```typescript
export class TransientError extends Error {}

export interface LevelingConsumerOptions {
  concurrency: number; // the leveling knob: matches what the service sustains
  maxAgeMs: number;    // work older than this is no longer useful
  pollWaitMs: number;
}

export class LevelingConsumer<T> {
  constructor(
    private readonly queue: WorkQueue<T>,
    private readonly handle: (body: T) => Promise<void>,
    private readonly onExpired: (body: T) => Promise<void>,
    private readonly options: LevelingConsumerOptions,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const loops = Array.from({ length: this.options.concurrency }, () => this.loop(signal));
    await Promise.all(loops);
  }

  private async loop(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const message = await this.queue.receive(this.options.pollWaitMs);
      if (!message) continue;

      if (Date.now() - message.sentAt > this.options.maxAgeMs) {
        await this.onExpired(message.body);
        await this.queue.ack(message);
        continue;
      }

      try {
        await this.handle(message.body);
        await this.queue.ack(message);
      } catch (error) {
        if (error instanceof TransientError) {
          const delayMs = Math.min(1_000 * 2 ** message.receiveCount, 60_000);
          await this.queue.retryLater(message, delayMs);
        }
        // Other errors: do not ack. The visibility timeout redelivers the message,
        // and the queue moves it to the dead-letter queue after maxReceiveCount.
        console.error(`reservation ${message.id} failed (attempt ${message.receiveCount})`, error);
      }
    }
  }
}
```

把它们连接起来：结账调用接收端，而一个单独的部署以一个让 ERP 保持在大约它的可持续速率的并发数运行消费者。因为消息可能会被投递不止一次，所以 ERP 调用使用订单 ID 作为一个幂等键。

```typescript
interface ErpClient {
  reserve(orderId: string, lines: ReserveStock["lines"], idempotencyKey: string): Promise<"ok" | "insufficient-stock">;
}
declare const reservationQueue: WorkQueue<ReserveStock>;
declare const statusStore: StatusStore;
declare const erp: ErpClient;

// In the checkout service:
const intake = new ReservationIntake(reservationQueue, statusStore, 600_000);

export async function placeOrder(orderId: string, lines: ReserveStock["lines"]) {
  return intake.submit({ orderId, lines });
}

// In the reservation worker deployment:
const consumer = new LevelingConsumer<ReserveStock>(
  reservationQueue,
  async ({ orderId, lines }) => {
    const result = await erp.reserve(orderId, lines, orderId);
    await statusStore.set(orderId, result === "ok" ? "reserved" : "rejected");
  },
  async ({ orderId }) => statusStore.set(orderId, "expired"),
  { concurrency: 4, maxAgeMs: 6 * 60 * 60 * 1_000, pollWaitMs: 20_000 },
);

const shutdown = new AbortController();
process.once("SIGTERM", () => shutdown.abort());
await consumer.run(shutdown.signal);
```

每一次 ERP 调用大约需要 100 毫秒，四个循环保持每秒大约 40 个请求的流量。限时抢购的 480,000 个订单在二十分钟内到达，并在三个多小时内被排空，而 ERP 在整个过程中都处于一个稳定的、健康的负载之下。积压的峰值大约是 430,000 条消息，低于 600,000 的接收限制，并且没有任何订单接近六个小时的过期时间。如果这样的延迟对业务来说是不可接受的，这个模式就告诉了你一件很有价值的事情：你需要更多的 ERP 容量，而不是一个更巧妙的集成。

## 何时使用

- 一个下游服务有着一个硬性的或昂贵的容量限制，而传入的负载是突发的。
- 工作可以被异步地完成：调用者需要知道的是它被接受了，而不是它完成了。
- 丢失一个任务是不可接受的，所以丢弃多余的负载不是一个选项。
- 你希望按照平均负载配置一个服务，并用存储廉价地吸收峰值。
- 生产者和服务独立地演进、部署或失败，而你希望在一方宕机一段时间时另一方继续工作。

## 何时不使用

- 调用者需要同步地、快速地得到结果，例如一个价格报价或一个授权决定。一个队列会增加延迟和复杂性而没有帮助。
- 到达速率平均而言（而不仅仅是在峰值时）超过了服务速率。队列会无限制地增长；你需要更多的容量、[节流](../节流/)或[减载](../减载/)。
- 工作的价值会很快消失（实时的位置更新、实时竞价）。排空一个陈旧任务的积压是白费力气；转而丢弃或合并。
- 需要在所有任务之间保持严格的全局顺序，因而消费者必须是单线程的。负载平滑仍然有效，但要坦然承认吞吐量被限制为一。
- 系统很小，而负载很平稳。一次带有一个[超时](../超时/)和[重试](../重试/)的直接调用更简单。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 保护受限的服务免受突发的影响，并让它们的负载保持稳定 | 增加了延迟：任务在峰值期间排队等待 |
| 按照平均负载而不是峰值负载配置容量 | 把接口变成异步的；调用者需要状态轮询或通知 |
| 在服务缓慢或宕机时，生产者保持响应和可用 | 需要幂等的处理，因为投递是至少一次的 |
| 持久的队列意味着被接受的工作不会丢失 | 又一个需要运维、监控和付费的组件 |
| 把生产者和消费者的部署与失败解耦开来 | 一个不断增长的积压可能会掩盖一次中断，直到结果晚了好几个小时 |

核心矛盾在于吸收负载与掩盖过载之间。一个队列让一个服务从外部看起来很健康，即使它正在无可救药地落后。[利特尔法则](https://en.wikipedia.org/wiki/Little%27s_law)给出了诚实的视角：平均等待时间等于积压除以吞吐量。监控最老的消息的时长，而不仅仅是队列深度，并事先决定工作可以变得多老，然后才让它过期或停止接受更多的工作。一个队列是用于峰值的缓冲区，而不是容量的替代品。

## 实现要点

- **对消息的时长发出告警。** 深度告诉你有多少工作在等待；最老的消息的时长告诉你已经晚了多少。根据时长进行呼叫告警。
- **为至少一次的投递而设计。** 在崩溃和可见性超时之后，消费者会看到重复。使用一个[幂等接收者](../幂等接收者/)或者在下游调用上使用幂等键。
- **配置一个死信队列。** 没有它，一条毒消息会被永远重试，并浪费你精心限制的容量中的一份。在几次尝试之后把它路由到一个[死信通道](../死信通道/)。
- **为积压设定边界，并让陈旧的工作过期。** Amazon 的 Builders' Library 中关于队列积压的文章描述了一个需要好几个小时才能排空的积压是如何把一次短暂的中断变成一次漫长的中断的。为每一条消息设定一个存活时间，并在接收端设定一个最大积压，可以让恢复保持有界。
- **选择一种平滑机制。** 固定的并发数会自动适应服务的延迟。一个令牌桶速率限制能给出一个精确的请求速率。许多团队两者都使用：并发数作为主要的限制，而一个速率上限作为保护。
- **在限制之内自动扩缩容消费者。** 根据队列深度扩缩容消费者是好的，只要最大值与下游的限制相匹配。否则你只是多绕了几步重新构建了原来的过载。
- **当并非所有的工作都是平等的时使用优先级。** 如果某些任务必须插队，就使用一个[优先级队列](../优先级队列/)，或者为每一类任务使用单独的队列。
- **可见性超时要比处理时间更长。** 如果它太短，一个缓慢但健康的消费者的消息会在仍在处理中时被重新投递给另一个消费者。

## 已知应用

- 位于 AWS Lambda 函数或工作者集群前面的 Amazon SQS，以事件源的最大并发设置充当平滑负载的旋钮。
- 位于 Azure Functions 或工作者角色前面的 Azure Queue Storage 和 Azure Service Bus 队列，正如 Azure 架构中心的模式中所描述的那样。
- 带有一个消费者预取限制的 RabbitMQ 工作队列，这个限制规定了每一个消费者持有多少条未确认的消息。
- 诸如 Sidekiq、Celery 和 BullMQ 之类的后台作业系统，它们持久化作业，并通过固定大小的工作者池运行它们。
- 一般而言的支付和订单管道，在其中订单的接受与调用较慢的合作伙伴系统的履约步骤是解耦的。

## 相关模式

- [竞争消费者](../竞争消费者/)：在一个队列上使用多个消费者以增加吞吐量；通过限制消费者的数量把它与负载平滑搭配使用。
- [节流](../节流/)：控制一个消费者或租户可以使用多少；负载平滑推迟工作而不是拒绝它。
- [背压](../背压/)：把放慢速度向上游推送；当工作无法被无限期地推迟时的替代方案。
- [减载](../减载/)：当积压本身增长得太大时要做的事情。
- [优先级队列](../优先级队列/)：让紧急的任务绕过一个长长的积压。
- [异步请求-应答](../异步请求-应答/)：调用者如何获知被排队的工作的结果。
- [死信通道](../死信通道/)：当处理持续失败时消息的去处。
- [幂等接收者](../幂等接收者/)：让至少一次的投递变得安全。

## 参考文献与延伸阅读

- Microsoft，“Queue-Based Load Leveling pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft，“Competing Consumers pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft，“Priority Queue pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/priority-queue>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.enterpriseintegrationpatterns.com/>
- David Yanacek，“Avoiding insurmountable queue backlogs”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 21 章“Handling Overload”。<https://sre.google/sre-book/handling-overload/>
- Amazon Web Services，“Using Lambda with Amazon SQS”，AWS Lambda 开发人员指南。<https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 11 章“Stream Processing”。<https://dataintensive.net/>
