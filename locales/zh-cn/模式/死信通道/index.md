---
title: 死信通道
slug: 死信通道
category: enterprise-integration
kind: pattern
summary: 当消息系统无法投递一条消息时，它把这条消息移到一个专门的通道，而不是丢失它或者永远重试它。
aliases:
  - 死信队列
  - DLQ
  - 死信主题
  - 死信交换器
  - Dead letter queue
  - Dead letter topic
  - Dead letter exchange
tags:
  - messaging
  - error-handling
  - fault-tolerance
  - integration
related:
  - 无效消息通道
  - 可靠投递
  - 消息过期
  - 重试
  - 幂等接收者
  - 竞争消费者
  - 消息存储
  - 通道清除器
---
# 死信通道

## 概要

死信通道是消息系统存放它已经放弃投递的消息的地方：已经过期的消息、超过了最大投递尝试次数的消息，以及无法被路由到任何地方的消息。这条消息不会被丢弃或者被永远重新投递，而是落到一个运维人员和工具可以监控、检查并从中重放的通道中。这个名称借用自邮政服务中处理无法投递信件的[死信](https://en.wikipedia.org/wiki/Dead_mail)办公室。

## 别名

死信队列（DLQ）、死信主题、死信交换器（RabbitMQ）。有些团队把重放这一步称为“重新驱动”（redrive），这是 Amazon SQS 所使用的术语。

## 意图

限定消息系统在一条它无法投递的消息上所花费的功夫，并把这条消息连同它失败的原因保存在某个可见的地方，使一条坏消息无法永远循环下去，并且没有任何东西会悄无声息地丢失。

## 问题

一个支付服务从一个队列消费 `PaymentCaptured` 事件，并把它们写入一个分类账。一个事件引用了一个一小时前被删除的商户账户，所以分类账的插入违反了一个外键约束。消费者抛出异常，代理重新投递，消费者再次抛出异常。只要你允许，代理就会一直这样做下去。

随之而来的是三件坏事。消费者在一条永远不会成功的消息上消耗 CPU 和日志量。如果队列是有序的，它后面的每一笔付款都要等待。而当有好几个消费者在竞争时，这条毒消息会在它们之间来回弹跳，有时会让进程崩溃，而这些进程随后会丢掉它们正在持有的健康消息。

其他无法投递的消息看起来各不相同，却会造成同样的痛苦。一个价格更新因为消费者停机维护而在队列中放过了它的过期时间；现在投递它会应用一个陈旧的价格。一条消息被发布到一个交换器，而它的绑定在一次部署中被移除了，所以代理没有任何队列可以放置它。一个队列在一次流量高峰期间达到了它的长度上限。

在每一种情况下，消息系统都面对着一条它无法有效地投递的消息。它需要一条关于何时停止尝试的规则，以及一个在它停止时放置这条消息的地方。

## 背景与制约因素

- **重试对暂时性故障有帮助，而对永久性故障有害。** 一次死锁在第二次尝试时就会解除。一个缺失的外键则不会。
- **代理无法分辨两者。** 从代理的角度来看，一个崩溃了的消费者和一个拒绝了一条消息的消费者看起来是一样的：没有确认。
- **[可靠投递](../可靠投递/)承诺不丢失消息。** 丢弃一条无法投递的消息会违背这一承诺。
- **吞吐量和顺序很重要。** 一条在队列头部被重试的消息会阻塞它后面的一切。
- **最终必须有人做出决定。** 一条死消息需要一个人或一项自动化的策略来修复并重放它，或者有意识地丢弃它。
- **数量可能很大。** 一个下游依赖的一次停机可能会在几分钟之内把数千条消息送入死信，所以这个通道、它的告警以及它的重放工具都必须能应对大批量的情况。

## 解决方案

为消息系统配置一项投递策略和一个死信通道。策略规定一条消息何时算死亡：投递次数超过一个上限、存在时长超过它的生存时间、没有匹配的路由，或者被显式拒绝且不重新入队。当策略被触发时，系统会把这条消息连同描述原因的元数据一起移到死信通道，并把它从原始通道中移除。

参与者有：

- **源通道**：消息原先所在的队列或订阅。
- **消息系统**：清点尝试次数、检查过期并执行移动的代理，或者代表它行事的一个消费者库。
- **投递策略**：最大投递尝试次数、生存时间，以及哪些拒绝被视为最终的。
- **死信通道**：死消息的目的地。通常是每个源队列一个，有时是整个系统共享一个。
- **死信元数据**：原因、源通道、投递次数、首次和最后一次失败的时间，以及消费者所报告的最后一个错误。
- **运维工具**：对死信队列深度的告警，一个用于检查消息的查看器，以及一个在原因被修复之后把它们移回源队列的重新驱动工具。

弄清楚什么属于哪里是有帮助的。死信通道是消息系统针对它无法投递的消息的机制。[无效消息通道](../无效消息通道/)是接收应用程序针对它收到了却判定为格式错误的消息的机制。许多代理提供一个同时服务于两者的死信队列，这没有问题，只要元数据记录了是哪一种失败把每一条消息放到了那里。在你的运维手册中把它们一视同仁，会导致重放那些永远不可能成功的消息。

## 结构

```mermaid
sequenceDiagram
    participant P as Producer
    participant Q as payments.captured
    participant C as Consumer
    participant D as payments.captured.dlq
    participant O as Operator tool
    P->>Q: PaymentCaptured
    loop up to maxDeliveries
        Q->>C: deliver (attempt n)
        C-->>Q: failure, no ack
    end
    Q->>D: move with reason and delivery count
    D->>O: depth alert
    O->>D: inspect, then fix the cause
    O->>Q: redrive selected messages
    Q->>C: deliver again
    C-->>Q: ack
```

生产者照常发布。代理投递消息，消费者失败，代理清点这次尝试。在达到配置的尝试次数之后，代理把消息连同诊断属性一起移到死信队列。一个对死信队列深度的告警会把一个人拉进来，他找到并修复原因（这里是恢复商户记录），然后把消息重新驱动到源队列，在那里它们现在会成功。

## 示例

大多数代理会为你执行移动操作，所以应用端的工作集中在三个地方：对失败进行分类，使永久性的失败迅速死亡；记录有用的诊断信息；以及构建安全的重新驱动工具。下面的消费者运行在一个配置了最大投递次数的代理上，并对它知道是永久性的失败绕过这个次数限制。

```typescript
interface Delivery<T> {
  messageId: string;
  body: T;
  deliveryCount: number;
  enqueuedAt: Date;
}

interface QueueReceiver<T> {
  receive(maxMessages: number): Promise<Delivery<T>[]>;
  complete(delivery: Delivery<T>): Promise<void>;
  abandon(delivery: Delivery<T>): Promise<void>; // makes it visible again; counts an attempt
  deadLetter(delivery: Delivery<T>, reason: string, description: string): Promise<void>;
}

interface PaymentCaptured {
  paymentId: string;
  merchantId: string;
  amountCents: number;
  currency: string;
  capturedAt: string;
}

export class PermanentFailure extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "PermanentFailure";
  }
}

const MAX_DELIVERIES = 5; // mirrors the queue's configured limit

export async function runLedgerConsumer(
  receiver: QueueReceiver<PaymentCaptured>,
  recordInLedger: (event: PaymentCaptured) => Promise<void>,
  log: (entry: Record<string, unknown>) => void,
  signal: AbortSignal,
): Promise<void> {
  while (!signal.aborted) {
    const batch = await receiver.receive(10);
    for (const delivery of batch) {
      try {
        await recordInLedger(delivery.body);
        await receiver.complete(delivery);
      } catch (error) {
        if (error instanceof PermanentFailure) {
          // No point waiting for the broker to count to MAX_DELIVERIES.
          await receiver.deadLetter(delivery, error.code, error.message);
          log({ level: "warn", event: "dead-lettered", messageId: delivery.messageId, code: error.code });
        } else {
          log({
            level: delivery.deliveryCount >= MAX_DELIVERIES ? "error" : "info",
            event: "delivery-failed",
            messageId: delivery.messageId,
            attempt: delivery.deliveryCount,
            error: String(error),
          });
          await receiver.abandon(delivery); // the broker dead-letters after the limit
        }
      }
    }
  }
}
```

重新驱动工具是大多数真正的破坏发生的地方，因为人们会在一次事故期间匆忙地运行它。这个版本以小批量把消息移回，保留它们的标识符，使一个[幂等接收者](../幂等接收者/)可以丢弃重复的消息，跳过那些原因表明它们永远不可能成功的消息，并在达到一个上限时停止，使一次失误不会淹没源队列。

```typescript
interface DeadLetter<T> {
  messageId: string;
  body: T;
  reason: string;           // for example "MaxDeliveryCountExceeded" or "merchant-not-found"
  sourceQueue: string;
  deadLetteredAt: Date;
}

interface DeadLetterQueue<T> {
  peekBatch(max: number): Promise<DeadLetter<T>[]>;
  remove(letter: DeadLetter<T>): Promise<void>;
}

interface QueueSender<T> {
  send(queue: string, body: T, options: { messageId: string; headers: Record<string, string> }): Promise<void>;
}

export interface RedriveOptions {
  maxMessages: number;
  batchSize: number;
  pauseBetweenBatchesMs: number;
  include: (letter: DeadLetter<unknown>) => boolean;
}

export async function redrive<T>(
  dlq: DeadLetterQueue<T>,
  sender: QueueSender<T>,
  options: RedriveOptions,
): Promise<{ moved: number; skipped: number }> {
  let moved = 0;
  let skipped = 0;
  while (moved < options.maxMessages) {
    const batch = await dlq.peekBatch(Math.min(options.batchSize, options.maxMessages - moved));
    const eligible = batch.filter((letter) => options.include(letter));
    skipped += batch.length - eligible.length;
    if (eligible.length === 0) break;
    for (const letter of eligible) {
      await sender.send(letter.sourceQueue, letter.body, {
        messageId: letter.messageId, // same id, so duplicates are detectable downstream
        headers: { "x-redriven-at": new Date().toISOString(), "x-dead-letter-reason": letter.reason },
      });
      await dlq.remove(letter); // only after the send succeeded
      moved++;
    }
    await new Promise((resolve) => setTimeout(resolve, options.pauseBetweenBatchesMs));
  }
  return { moved, skipped };
}

// During an incident review: replay only messages that died from the outage.
declare const paymentsDlq: DeadLetterQueue<PaymentCaptured>;
declare const paymentsSender: QueueSender<PaymentCaptured>;

const result = await redrive(paymentsDlq, paymentsSender, {
  maxMessages: 5_000,
  batchSize: 50,
  pauseBetweenBatchesMs: 500,
  include: (letter) => letter.reason === "MaxDeliveryCountExceeded",
});
console.log(`redriven ${result.moved}, left for review ${result.skipped}`);
```

在基础设施一方，队列本身承载着策略。在 Amazon SQS 中，那是源队列上一个带有 `maxReceiveCount` 的重新驱动策略。在 RabbitMQ 中，那是队列上的一个 `dead-letter-exchange` 参数或策略，再加上仲裁队列上的一个投递上限。在 Azure Service Bus 中，每一个队列和订阅都有一个内置的死信子队列以及一个 `MaxDeliveryCount` 设置。

## 何时使用

- 你使用了[可靠投递](../可靠投递/)，无法承受丢失消息，却又必须停止重试那些永远不会成功的消息。
- 消费者在失败时会重试，所以否则一条毒消息就可能永远循环下去。
- 消息通过[消息过期](../消息过期/)携带一个生存时间，而你想知道哪些消息过期了，而不是悄无声息地丢失它们。
- 路由是在运行时配置的（绑定、订阅、过滤器），所以一条消息可能最终没有任何目的地。
- 你运行着[竞争消费者](../竞争消费者/)，在那里一条毒消息可能会反复让工作者崩溃。

## 何时不使用

- 作为针对暂时性故障的唯一错误处理。如果一个下游 API 停机十分钟，而你的投递上限是三次快速尝试，你就会把健康的消息送入死信。先使用一个带退避的[重试](../重试/)策略。
- 对于丢失是可以接受的尽力而为的数据，例如频繁刷新的传感器读数。丢弃消息更简单。
- 当没有负责人的时候。一个没有人对它发出告警或清空它的死信队列，只是一个有着误导性名称的缓慢内存泄漏。
- 作为用于正常业务结果（例如“支付被拒绝”）的工作队列。一次被拒绝的支付是一个有效的结果，值得拥有它自己的事件，而不是一封死信。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 毒消息不再阻塞消费者或让它们崩溃 | 从流中移除一条消息会破坏按键的顺序 |
| 无法投递的消息被保留下来，而不是丢失 | 需要监控、负责人和运维手册 |
| 投递上限限制了浪费的工作 | 过低的上限会在短暂的停机期间把消息送入死信 |
| 元数据解释了每一条消息死亡的原因 | 重新驱动可能会产生重复，下游必须是幂等的 |
| 大多数代理都原生地支持它 | 死信会变陈旧；重放一条旧消息可能会应用陈旧的数据 |

核心矛盾在于给一条消息足够多的机会与保护其他一切不受它影响之间。一个较高的投递上限能容忍更长的停机，却会让毒消息消耗更多的资源并拖延更多的流量。一个较低的上限保护了吞吐量，却会在一个依赖出现小问题时把好消息送入死信。通常的解决办法是结合三件事：在尝试之间进行退避，使一个适度的上限能覆盖一段有意义的时间；对已知是永久性的失败显式地提前送入死信；以及足够好的重新驱动工具，使把一条健康的消息送入死信只是一个小小的不便，而不是一场危机。

## 实现要点

- **对深度和时长发出告警。** 一个非空的死信队列值得关注；一个不断增长的死信队列值得呼叫值班人员。也要追踪最老消息的存在时长。
- **保留原因。** 把最后一条异常消息和堆栈摘要与死信一起存储。单单一个“MaxDeliveryCountExceeded”无法告诉你任何关于原因的信息。
- **留意保留期。** 死信队列通常有它们自己的消息保留期。对于 SQS 标准队列，一条被送入死信的消息的保留时钟从它最初入队的时间开始计算，所以要把死信队列的保留期设置得比源队列的更长。
- **考虑对顺序的影响。** 如果消费者依赖于按键的顺序（例如按账户），把一条消息送入死信可能会让同一个键的后续消息被乱序应用。要么暂停那个键，要么让处理器能够容忍这种情况。
- **留意发布-订阅中的毒消息。** 对于主题和订阅，为每一个订阅配置一个死信目的地；一个订阅者的失败不应当影响其他订阅者。
- **有意识地清除。** 永远不可能成功的消息应当被归档到一个[消息存储](../消息存储/)，或者用一个[通道清除器](../通道清除器/)有意识地丢弃，并记录这一决定。
- **测试上限。** 编写一个集成测试，发布一条处理器总是会拒绝的消息，并断言它在配置的尝试次数之后带着预期的元数据到达了死信队列。

## 已知应用

- Amazon SQS 通过一个带有 `maxReceiveCount` 的重新驱动策略来支持死信队列，并提供一个把消息移回源队列的重新驱动功能。
- RabbitMQ 会把那些被拒绝且不重新入队、已过期、超过了队列长度上限或者超过了仲裁队列投递上限的消息送入死信，并把它们路由到一个配置好的死信交换器。
- Azure Service Bus 给每一个队列和主题订阅一个死信子队列，并把超过 `MaxDeliveryCount` 或已过期（在启用时）的消息送入死信。
- Google Cloud Pub/Sub 支持在订阅上设置带有最大投递尝试次数的死信主题。
- Amazon SNS 为无法投递到一个已订阅端点的消息支持死信队列。
- Apache Camel 实现了一个死信通道错误处理器，它在把一条消息移到一个死信端点之前会应用重新投递策略。

## 相关模式

- [无效消息通道](../无效消息通道/)：应用层面的对应物，用于那些顺利到达却无法被理解的消息。
- [可靠投递](../可靠投递/)：不丢失消息的承诺，死信通道在投递无法进行时信守了这一承诺。
- [消息过期](../消息过期/)：一条消息变成死消息的主要原因之一。
- [重试](../重试/)：在死信通道接手之前处理暂时性故障。
- [幂等接收者](../幂等接收者/)：当一条消息在失败之前已被部分处理时，让重新驱动变得安全。
- [竞争消费者](../竞争消费者/)：在没有投递上限的情况下，毒消息在这里造成的破坏最大。
- [消息存储](../消息存储/)：必须保留的死消息的长期归档。
- [通道清除器](../通道清除器/)：有意识地清空一个通道，包括在审查之后清空一个死信队列。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Dead Letter Channel”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/DeadLetterChannel.html>
- Amazon Web Services，“Using dead-letter queues in Amazon SQS”，Amazon SQS 开发者指南。<https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html>
- RabbitMQ 文档，“Dead Letter Exchanges”。<https://www.rabbitmq.com/docs/dlx>
- Microsoft，“Overview of Service Bus dead-letter queues”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues>
- Google Cloud，“Dead-letter topics”，Pub/Sub 文档。<https://cloud.google.com/pubsub/docs/dead-letter-topics>
- Apache Camel 文档，“Dead Letter Channel”。<https://camel.apache.org/components/latest/eips/dead-letter-channel.html>
- Robin Moffatt，“Kafka Connect Deep Dive: Error Handling and Dead Letter Queues”，Confluent 博客。<https://www.confluent.io/blog/kafka-connect-deep-dive-error-handling-dead-letter-queues/>
- Wikipedia，“Dead letter queue”。<https://en.wikipedia.org/wiki/Dead_letter_queue>
