---
title: 点对点通道
slug: 点对点通道
category: enterprise-integration
kind: pattern
summary: 一个把每一条消息恰好投递给一个接收者的通道，即使有好几个接收者在监听。
aliases:
  - 队列
  - 消息队列
  - Queue
  - Message Queue
tags:
  - messaging
  - queues
  - integration
  - eip
related:
  - 消息通道
  - 发布-订阅通道
  - 竞争消费者
  - 命令消息
  - 基于队列的负载均衡
  - 幂等接收者
  - 死信通道
  - 轮询消费者
---
# 点对点通道

## 概要

点对点通道保证它所承载的每一条消息都恰好被一个接收者消费。许多接收者可以在这个通道上监听，但当其中一个取走一条消息时，其他接收者都得不到它。这是一个工作队列的语义，而它正是适用于那些必须执行一次、而不是每个监听者各执行一次的命令和作业的通道。

## 别名

队列、消息队列。在 Jakarta Messaging（前身为 JMS）中，它是与 `Topic` 相对的 `Queue`；在 Azure Service Bus 和 Amazon SQS 中，它就简单地叫作队列。

## 意图

确保任何一条给定的消息都恰好被一个接收者消费，使这条消息所描述的工作只被执行一次。

## 问题

一家网上商店把支付扣款请求发送给一个支付服务。当一个订单发货时，履约服务发布“为订单 7781 扣款 84.20 美元”。为了应对黑色星期五的流量，支付团队运行了六个扣款工作者实例。

第一个设计使用了代理的广播功能，因为那是团队已经为订单事件准备好的东西。每一个实例都收到了每一个扣款请求。每一个实例都检查数据库，看到这笔付款尚未扣款，于是调用支付服务商。在任何人注意到之前，好几位客户已经被扣款两次，而“修复”（在每一次扣款周围加一把分布式锁）把吞吐量削减到了一个实例的水平。

一个扣款请求中的工作必须只执行一次。你增加工作者是为了更快，而不是为了把同样的工作做更多次。通道本身应当选择由谁来做这项工作，并且应当对每一条消息恰好做一次这样的选择。

## 背景与制约因素

- **有些消息描述的是工作，而不是新闻。** 一个诸如“对这笔付款进行扣款”或“生成这张发票”之类的命令应当只运行一次。一个诸如“订单已发货”之类的事件则可能有许多方感兴趣。
- **吞吐量需要水平扩展。** 你想要通过增加接收者来每秒处理更多的消息，而无需协调代码。
- **接收者会失败。** 一个接收者可能在取走一条消息之后、完成它之前崩溃。这条消息绝不能丢失。
- **恰好一次的处理是困难的。** 代理通常可以承诺至少一次投递，这意味着一条消息偶尔会到达两次。
- **顺序与并行性相互竞争。** 好几个并行工作的接收者完成消息的顺序会与它们被发送的顺序不同。
- **发送者不应当选择一个特定的工作者。** 寻址一个特定的实例会把发送者与接收者的部署耦合在一起。

## 解决方案

在一个点对点通道上发送消息。通道保存消息，直到一个接收者取走它们，并且只把每一条消息交给一个接收者。如果附加了好几个接收者，它们就成为[竞争消费者](../竞争消费者/)：通道在它们之间分配消息，而每一条消息只被消费一次。

为了在接收者失败时幸存下来，代理把点对点投递与确认结合在一起。一个接收者取走一条消息，这会在一段时间内对其他接收者隐藏它（一份租约、一把锁或一个可见性超时）。如果接收者在租约到期之前进行了确认，消息就会被移除。如果它崩溃了，或者租约到期了，这条消息就会再次变得可供另一个接收者使用。在达到配置的失败尝试次数之后，代理会把这条消息移到一个[死信通道](../死信通道/)。

参与者有：

- **发送者**：把消息发布到通道。它不知道存在多少个接收者，也不知道哪一个会处理这条消息。
- **点对点通道**：一个持久地存储消息、并把每一条消息投递给一个接收者的[消息队列](https://en.wikipedia.org/wiki/Message_queue)。
- **接收者**：附加到通道上的一个或多个消费者，通常是同一个服务的相同实例。
- **死信通道**：消息在多次尝试之后仍无法被处理时去往的地方。

注意通道所没有承诺的东西。从通道的角度来看的恰好一个消费者，并不等同于恰好一次的处理：如果一个接收者完成了工作，却在确认之前崩溃了，这条消息就会被重新投递，而工作会再次发生。让接收者成为一个[幂等接收者](../幂等接收者/)，使一个重复的消息变得无害。

## 结构

```mermaid
flowchart LR
    F[Fulfillment service] -->|CapturePayment| Q[(payments.capture<br/>point-to-point)]
    Q -->|message 1| W1[Capture worker A]
    Q -->|message 2| W2[Capture worker B]
    Q -->|message 3| W3[Capture worker C]
    Q -.->|after max attempts| DLQ[(payments.capture.dlq)]
```

履约服务把每一个扣款请求发送一次。队列把消息 1 交给工作者 A，消息 2 交给工作者 B，消息 3 交给工作者 C。没有任何消息会同时去往两个工作者。如果工作者 B 在持有消息 2 时崩溃了，租约会到期，而队列会把消息 2 交给另一个工作者。一条反复失败的消息会被移到死信队列，而不是阻塞其他的消息。

## 示例

下面的接收者是针对一个小的队列接口编写的，这个接口模仿了大多数代理所提供的接收、确认和租约延长操作。它以有限数量的并发消息处理扣款命令，并记录已处理的命令 ID，使重新投递变得无害。

```typescript
interface QueueMessage<T> {
  messageId: string;
  deliveryCount: number;
  body: T;
}

interface PointToPointQueue<T> {
  send(body: T, options?: { messageId?: string }): Promise<void>;
  receive(options: { maxMessages: number; waitSeconds: number; leaseSeconds: number }): Promise<QueueMessage<T>[]>;
  complete(message: QueueMessage<T>): Promise<void>;  // remove from the queue
  abandon(message: QueueMessage<T>): Promise<void>;   // make visible again now
}

interface CapturePayment {
  commandId: string;
  orderId: string;
  paymentIntentId: string;
  amountCents: number;
  currency: string;
}
```

发送者发布一个命令，然后继续前进。它把消息 ID 设置为命令 ID，这让带有重复检测功能的代理可以丢弃意外的重复发送：

```typescript
async function requestCapture(queue: PointToPointQueue<CapturePayment>, order: { id: string; paymentIntentId: string; totalCents: number }) {
  const command: CapturePayment = {
    commandId: "capture-" + order.id,
    orderId: order.id,
    paymentIntentId: order.paymentIntentId,
    amountCents: order.totalCents,
    currency: "USD",
  };
  await queue.send(command, { messageId: command.commandId });
}
```

每一个工作者实例都运行同样的循环。运行这个进程的六个副本，就给了你六个竞争消费者，而无需任何其他的协调：

```typescript
interface ProcessedCommands {
  has(commandId: string): Promise<boolean>;
  record(commandId: string): Promise<void>;
}

interface PaymentProvider {
  capture(paymentIntentId: string, amountCents: number, idempotencyKey: string): Promise<void>;
}

export async function runCaptureWorker(
  queue: PointToPointQueue<CapturePayment>,
  processed: ProcessedCommands,
  provider: PaymentProvider,
  signal: AbortSignal,
): Promise<void> {
  while (!signal.aborted) {
    const batch = await queue.receive({ maxMessages: 10, waitSeconds: 20, leaseSeconds: 60 });

    await Promise.all(
      batch.map(async (message) => {
        const { commandId, paymentIntentId, amountCents } = message.body;
        try {
          if (await processed.has(commandId)) {
            await queue.complete(message); // duplicate delivery: already done
            return;
          }
          // The idempotency key makes a repeated capture a no-op at the provider.
          await provider.capture(paymentIntentId, amountCents, commandId);
          await processed.record(commandId);
          await queue.complete(message);
        } catch (error) {
          console.error("capture failed", { commandId, attempt: message.deliveryCount, error });
          await queue.abandon(message); // broker dead-letters after max attempts
        }
      }),
    );
  }
}

declare const captureQueue: PointToPointQueue<CapturePayment>;
declare const processedCommands: ProcessedCommands;
declare const paymentProvider: PaymentProvider;

const shutdown = new AbortController();
process.once("SIGTERM", () => shutdown.abort());
await runCaptureWorker(captureQueue, processedCommands, paymentProvider, shutdown.signal);
```

这里可以看到防止重复扣款的两层保护。工作者的已处理命令表让它可以跳过它已经处理过的重新投递，而不必再次调用服务商。传递给支付服务商的[幂等](https://en.wikipedia.org/wiki/Idempotence)键覆盖了那张表无法覆盖的狭窄窗口：一个扣款成功却在记录之前崩溃了的工作者，或者在一份租约到期之后相互竞争的同一条消息的两次投递。只在扣款成功之后才进行记录是很重要的；先记录的话，在两步之间发生的一次崩溃会把一次从未发生的扣款标记为已完成。通道保证同一时间只有一个消费者；接收者把它转化为只有一次效果。

## 何时使用

- 消息是一个必须执行一次的命令或作业：对一笔付款进行扣款、发送一封电子邮件、调整一张图片的大小、生成一份报表。
- 你想通过增加相同的接收者来扩展处理能力，而无需编写协调代码。
- 你需要吸收突发：队列缓冲工作，而接收者按照它们自己的节奏进行处理（参见[基于队列的负载均衡](../基于队列的负载均衡/)）。
- 发送者和接收者应当在时间上解耦，使接收者可以停机维护，而发送者不会失败。
- 恰好有一个服务负责处理某一种请求，而你想在拓扑中表达出这种归属。

## 何时不使用

- 好几个独立的参与方需要同一条消息，例如电子邮件、分析和积分都要对“订单已下达”做出反应。使用一个[发布-订阅通道](../发布-订阅通道/)。
- 严格的全局顺序比吞吐量更重要。相互竞争的接收者会打乱工作的顺序；使用单个接收者，或者以一个实体为键进行分区或基于会话的排序。
- 调用者需要一个即时的答案才能继续。一次同步调用，或者带有超时的[请求-应答](../请求-应答/)，比发后即忘更合适。
- 你打算在一个队列上有许多不同种类的接收者，每一种只取走一部分消息。这是一个迹象，表明你需要单独的通道，也许是每种消息类型一个[数据类型通道](../数据类型通道/)。
- 消息以后必须由新的消费者重放。一个队列在消息被消费之后就会删除它们；一个只追加的日志则会保留它们。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一条消息由一个接收者消费，与命令的语义相吻合 | 恰好一次的处理仍然需要幂等的接收者 |
| 通过增加接收者来横向扩展；通道会平衡负载 | 并行的接收者会乱序处理消息 |
| 持久的缓冲区在时间上解耦发送者和接收者 | 队列深度可能会隐藏一个不断增长的积压，直到延迟变得不可接受 |
| 失败的接收者不会丢失消息；租约和重新投递会恢复它们 | 毒消息可能会循环往复，直到它们到达死信队列 |
| 清晰的归属：一个队列，一个负责的服务 | 增加第二个感兴趣的参与方意味着要修改拓扑 |

核心矛盾在于“一次”与“可靠”之间。通道可以确保同一时间只有一个接收者持有一条消息，而确认可以确保当一个接收者死亡时消息不会丢失。这两种机制合在一起产生的是至少一次处理，而不是恰好一次：在完成工作与确认它之间的间隙总是可能产生一个重复。接受这一点，并把接收者设计为能容忍重复，而不是去追逐一个声称在每一种失败模式下都能做到别样的代理特性。

## 实现要点

- **把租约设置得比工作更长。** 如果处理所需的时间可能超过可见性超时或锁的持续时间，就定期延长租约，否则第二个接收者会开始处理同一条消息。
- **限制投递尝试次数。** 配置一个最大投递次数和一个死信通道，并对死信队列的深度发出告警。
- **限制每个接收者的并发。** 过大的预取或批量大小会让其他接收者陷入饥饿，并让崩溃的代价更高。
- **使用消息 ID 进行重复检测。** 在代理支持的地方，一个确定性的消息 ID 让它可以丢弃来自发送者的意外重复发送。
- **在需要顺序时进行分区。** 按一个键（例如订单 ID）把消息分组到会话或分区中，使一个实体的消息被按顺序处理，而不同的实体并行运行。
- **监控队列的时长，而不仅仅是深度。** 最老消息的存在时长告诉你在时间上落后了多少，而这正是用户所感受到的。
- **每个队列保持一种消息类型。** 这让接收者更简单，也让死信更容易理解。

## 已知应用

- Amazon SQS 的标准队列和 FIFO 队列，带有可见性超时以及通往死信队列的重新驱动策略。
- Azure Service Bus 队列，带有 peek-lock 接收、用于有序处理的会话以及重复检测。
- 附加了好几个消费者的 RabbitMQ 队列，代理把每一条消息投递给一个消费者，并要求确认。
- Java 应用服务器中的 Jakarta Messaging `Queue` 目的地。
- 诸如 Sidekiq、Celery 和 BullMQ 之类的后台作业系统，是在其上带有一个面向作业的 API 的点对点通道。

## 相关模式

- [消息通道](../消息通道/)：一般性的概念；点对点是它的两种基本投递语义之一。
- [发布-订阅通道](../发布-订阅通道/)：另一种基本语义，向每一个订阅者投递一份副本。
- [竞争消费者](../竞争消费者/)：一个点对点通道上的好几个接收者，分担负载。
- [命令消息](../命令消息/)：通常在一个点对点通道上穿行的那种消息。
- [基于队列的负载均衡](../基于队列的负载均衡/)：用一个队列作为缓冲区来平滑工作的突发。
- [幂等接收者](../幂等接收者/)：让重新投递的消息变得无害。
- [死信通道](../死信通道/)：当没有接收者能处理消息时消息去往的地方。
- [轮询消费者](../轮询消费者/)：大多数队列客户端所使用的接收循环。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 4 章“Messaging Channels”。
- Gregor Hohpe 和 Bobby Woolf，“Point-to-Point Channel”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/PointToPointChannel.html>
- Microsoft，“Competing Consumers pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft，“Queue-Based Load Leveling pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft，“Service Bus queues, topics, and subscriptions”，Azure 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Amazon Web Services，“Amazon SQS visibility timeout”。<https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- RabbitMQ 文档，“AMQP 0-9-1 Model Explained”。<https://www.rabbitmq.com/tutorials/amqp-concepts>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 11 章比较了消息队列与基于日志的代理。
- Wikipedia，“Message queue”。<https://en.wikipedia.org/wiki/Message_queue>
