---
title: 轮询消费者
slug: 轮询消费者
category: enterprise-integration
kind: pattern
summary: 一个在自己准备好时向通道索取下一条消息的接收者，使消费者控制消费的节奏。
aliases:
  - 同步接收者
  - 拉取消费者
  - Synchronous Receiver
  - Pull Consumer
tags:
  - messaging
  - queues
  - integration
  - eip
  - flow-control
related:
  - 事件驱动消费者
  - 竞争消费者
  - 消息端点
  - 点对点通道
  - 基于队列的负载均衡
  - 背压
  - 幂等接收者
  - 事务性客户端
---
# 轮询消费者

## 概要

轮询消费者在它确定自己准备好接收一条消息时，才从一个通道中拉取消息。应用程序调用“receive”，阻塞或者等待一小段时间，处理它拿到的东西，然后再次索取。因为是消费者在驱动这个循环，所以它永远不会收到超出它处理能力的工作，并且它可以随时停止、减速或者进行批处理。

## 别名

同步接收者（Synchronous Receiver）、拉取消费者（Pull Consumer）。大多数队列客户端库直接把它称为“receive”或“poll”，而云代理把底层的模式称为“拉取”（pull）。

## 意图

让消费者控制它何时取走下一条消息，使消费的节奏由消费者自身的处理能力决定，而不是由生产者发送的速率决定。

## 问题

一家物流公司生成运单标签。订单服务为每一个打包好的包裹往一个队列中放一条“创建标签”消息。标签的创建会调用一个承运商 API，该 API 每秒只允许有限数量的请求，并且需要最多一秒钟才会应答，而标签打印工作站只有少数几个工作进程。

第一个版本向代理注册了一个回调，代理一收到消息就以最快的速度把它们推送给工作进程。在早上 8 点，当隔夜的订单被打包时，几分钟之内就涌入了数千条消息。代理把它们全部推给了工作进程，后者启动了数百个并发的承运商调用，触发了承运商的速率限制，因持有未确认的消息而耗尽了内存，然后崩溃了。当它重启时，代理重新投递了所有消息，而这个循环又重复了一遍。

工作本身没有问题，而队列也在履行它吸收突发流量的职责。问题在于由谁来决定何时处理下一条消息。工作进程需要说的是“在我空闲时给我一条”，而不是“把你所有的东西都发给我”。

## 背景与制约因素

- **消费者的处理能力是有限的。** 线程、连接、内存以及下游的速率限制，给一个消费者一次能做多少工作设定了上限。
- **生产者是突发性的。** 流量是一波一波到达的；队列之所以存在，恰恰是为了让消费者不必实时地跟上。
- **空闲的轮询会浪费资源。** 每隔几毫秒询问一个空队列会消耗 CPU、网络，而在按量计费的云代理上还会消耗金钱。
- **延迟同样重要。** 轮询得太少，会让消息在消费者空闲之后仍然在队列中等待。
- **消费者可能需要停止。** 当消费者可以直接停止索取时，部署、维护窗口和下游故障都会更容易处理。
- **批处理更廉价。** 许多操作（数据库插入、承运商的批量端点）一次处理 50 项比处理 50 次单项更高效。

## 解决方案

让消费者显式地请求消息。消费者运行一个循环：向通道索取最多 N 条消息，如果没有可用的消息就等待一段有限的时间，处理到达的消息，确认每一条已处理的消息，然后重复。当消费者忙碌时，它只是不去索取，所以消息会安全地留在通道上。

这是把[拉取技术](https://en.wikipedia.org/wiki/Pull_technology)应用于消息传递。在 *Enterprise Integration Patterns* 中，Gregor Hohpe 和 Bobby Woolf 把它描述为一个“在想要接收一条消息时显式地发起一次调用”的消费者，与之相对的是一个[事件驱动消费者](../事件驱动消费者/)，后者的代码在一条消息到达时由消息系统调用。

参与者有：

- **通道**：通常是一个[点对点通道](../点对点通道/)（一个队列），尽管主题上的拉取订阅也以同样的方式工作。
- **轮询器**：调用 receive 的循环，决定请求多少条消息以及等待多长时间。
- **处理器**：处理一条消息或一批消息的应用程序逻辑。
- **确认者**：确认处理成功，使代理可以删除消息，或者在失败时释放它以便重新投递。

最有用的一项改进是[长轮询](https://en.wikipedia.org/wiki/Push_technology#Long_polling)：receive 调用在代理一侧等待最多若干秒，直到有一条消息到达，然后立即返回。你获得了接近推送的延迟，而不必猛烈地冲击一个空队列。

## 结构

```mermaid
sequenceDiagram
    participant P as Producer
    participant Q as Queue
    participant C as Polling Consumer
    participant H as Handler
    P->>Q: send(message)
    loop until stopped
        C->>Q: receive(max 10, wait 20s)
        Q-->>C: 0..10 messages
        C->>H: handle(batch)
        H-->>C: results
        C->>Q: acknowledge processed messages
    end
```

生产者在任何时候都可以写入队列。消费者循环索取一批消息，如果队列为空就在代理一侧等待。只有在处理器完成之后，循环才会再次索取，所以处理中的消息数量永远不会超过消费者所请求的数量。没有被确认的消息会在一个超时之后重新变为可见，并被重新投递。

## 示例

这个消费者使用 AWS SDK for JavaScript v3 从 Amazon Simple Queue Service（SQS）读取标签请求。它进行长轮询，以有限的并发度处理消息，删除成功处理的消息，在承运商过载时进行退避，并在关闭时干净地停止。

```typescript
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageBatchCommand,
  type Message,
} from "@aws-sdk/client-sqs";

interface LabelRequest {
  parcelId: string;
  carrier: "ups" | "dhl" | "fedex";
  weightGrams: number;
  destinationPostcode: string;
}

class CarrierBusyError extends Error {}

interface PollingConsumerOptions {
  queueUrl: string;
  batchSize: number; // SQS allows 1 to 10
  waitTimeSeconds: number; // long polling, up to 20
  visibilityTimeoutSeconds: number;
  backoffMs: number;
}

export class LabelRequestConsumer {
  private stopped = false;
  private readonly abort = new AbortController();

  constructor(
    private readonly sqs: SQSClient,
    private readonly options: PollingConsumerOptions,
    private readonly handle: (request: LabelRequest) => Promise<void>,
  ) {}

  async run(): Promise<void> {
    while (!this.stopped) {
      let messages: Message[];
      try {
        const result = await this.sqs.send(
          new ReceiveMessageCommand({
            QueueUrl: this.options.queueUrl,
            MaxNumberOfMessages: this.options.batchSize,
            WaitTimeSeconds: this.options.waitTimeSeconds,
            VisibilityTimeout: this.options.visibilityTimeoutSeconds,
          }),
          { abortSignal: this.abort.signal },
        );
        messages = result.Messages ?? [];
      } catch (error) {
        if (this.stopped) break;
        console.error("receive failed, retrying", error);
        await sleep(this.options.backoffMs);
        continue;
      }

      if (messages.length === 0) continue; // long poll already waited

      const outcomes = await Promise.allSettled(
        messages.map((m) => this.handle(JSON.parse(m.Body ?? "{}") as LabelRequest)),
      );

      const done = messages.filter((_, i) => outcomes[i].status === "fulfilled");
      if (done.length > 0) {
        await this.sqs.send(
          new DeleteMessageBatchCommand({
            QueueUrl: this.options.queueUrl,
            Entries: done.map((m, i) => ({ Id: String(i), ReceiptHandle: m.ReceiptHandle! })),
          }),
        );
      }

      // Failed messages are left alone; they reappear after the visibility timeout.
      const carrierBusy = outcomes.some(
        (o) => o.status === "rejected" && o.reason instanceof CarrierBusyError,
      );
      if (carrierBusy) await sleep(this.options.backoffMs);
    }
  }

  stop(): void {
    this.stopped = true;
    this.abort.abort(); // cut a pending long poll short
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Usage
const consumer = new LabelRequestConsumer(
  new SQSClient({ region: "eu-west-1" }),
  {
    queueUrl: "https://sqs.eu-west-1.amazonaws.com/123456789012/label-requests",
    batchSize: 10,
    waitTimeSeconds: 20,
    visibilityTimeoutSeconds: 60,
    backoffMs: 5_000,
  },
  async (request) => {
    const response = await fetch("https://carrier-gateway.internal/labels", {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": request.parcelId },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 429) throw new CarrierBusyError("carrier rate limit");
    if (!response.ok) throw new Error(`label creation failed: ${response.status}`);
  },
);

process.once("SIGTERM", () => consumer.stop());
await consumer.run();
```

有几个细节承载着这个模式。无论队列积压得多深，批大小都把并发度限制在每个进程十个承运商调用。20 秒的等待意味着一个空闲的消费者每分钟大约发出三次请求，而不是数千次。可见性超时（60 秒）必须宽裕地超过处理一批消息的时间，否则一条处理缓慢的消息会重新出现并被处理两次；幂等键让这种情况变得无害。而当承运商说“慢一点”时，消费者只是在再次索取之前等待一会儿，这就是最简单形式的[背压](../背压/)。

## 何时使用

- 消费者有一个硬性的处理能力上限（一个有速率限制的 API、一个小的数据库连接池、一个单线程的设备），并且绝不能被淹没。
- 你想进行批处理：批量插入、批量 API 调用，或者清空所积累的一切的周期性作业。
- 消费应当按照消费者的日程开始和停止，例如一个清空队列然后退出的夜间对账作业。
- 代理或协议在设计上就是基于拉取的，就像 Apache Kafka、Amazon SQS 或者 Google Cloud Pub/Sub 中的拉取订阅那样。
- 你运行的是无法持有一个长期推送订阅的短生命周期工作进程（cron 作业、无服务器调用、批处理容器）。

## 何时不使用

- 延迟必须非常低而流量是稳定的；一个基于推送的[事件驱动消费者](../事件驱动消费者/)可以避免轮询的往返。
- 你会因为代理缺少长轮询而使用很短的超时进行轮询。紧密的轮询循环会浪费 CPU，而在按请求计价的服务上还会浪费金钱。
- 你已经在使用的框架提供了一个带有预取限制的托管监听器容器。自己编写循环是在重复它已经做得很好的工作。
- 来源根本就不是一个消息通道，例如一张你为了发现变化而轮询的数据库表。考虑使用[变更数据捕获](../变更数据捕获/)，而不是轮询一张表。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消费者控制吞吐量；不可能被压垮 | 在到达与处理之间增加了延迟，最多可达轮询间隔 |
| 天然的批处理和简单的流量控制 | 空轮询会消耗请求、CPU，有时还有金钱 |
| 易于暂停、停止或按日程运行 | 循环、退避和关闭逻辑都由你负责 |
| 适用于短生命周期的进程和无服务器函数 | 一次阻塞的 receive 在等待期间会占用一个线程或连接 |
| 简单的心智模型：一个循环，一个推理并发的地方 | 选择不当的超时会导致重复处理或缓慢的恢复 |

核心矛盾在于响应性与效率之间。轮询得频繁，你的反应就快，但要为许多空请求付出代价；轮询得少，你节省了资源，却让消息一直等待。长轮询消除了这个矛盾的大部分，因为代理会一直保持请求打开，直到有一条消息出现，所以只要代理支持就优先使用它。剩下的是批大小的选择：更大的批次可以提高吞吐量并分摊开销，而更小的批次可以降低延迟以及一个失败批次的影响范围。

## 实现要点

- **始终设置一个等待时间。** 在一个空队列上不带等待的 receive 会立即返回；在一个循环中，那就变成了一个[忙等待](https://en.wikipedia.org/wiki/Busy_waiting)的空转。如果代理没有长轮询，就在空轮询之后带着退避进行休眠。
- **根据工作来确定可见性或锁定超时的大小。** 超时必须超过最慢的、现实中可能出现的批次。对于长作业，在工作期间延长它（SQS 的 `ChangeMessageVisibility`、Azure Service Bus 的锁续期）。
- **在处理之后进行确认，绝不要在之前。** 先确认会把任何一次崩溃都变成一条丢失的消息。之后再确认意味着至少一次投递，所以要把消费者与一个[幂等接收者](../幂等接收者/)配对使用。
- **处理毒消息。** 一条总是失败的消息会永远地重新出现。对投递次数进行计数，并在几次尝试之后把它移到一个[死信通道](../死信通道/)；大多数代理都可以替你做到这一点。
- **优雅地关闭。** 停止轮询，让处理中的消息完成或者释放它们，然后退出。中止一个待定的长轮询，而不是等待最多 20 秒。
- **通过增加轮询器来扩展。** 同一个队列上的好几个轮询消费者会成为[竞争消费者](../竞争消费者/)，而队列会自动地在它们之间平衡工作。
- **用一个伪造的通道测试循环。** 注入客户端，使测试可以返回预先编排好的批次、空轮询和错误，并对确认进行断言。

## 已知应用

- Amazon SQS 只暴露一个拉取 API（`ReceiveMessage`，长轮询最多 20 秒）；即使是 AWS Lambda 的 SQS 集成，也是一个代表你调用它的托管轮询器。
- Apache Kafka 消费者是基于拉取的：应用程序在一个循环中调用 `poll()`，而 Kafka 的设计文档解释了为什么选择拉取而不是推送。
- Google Cloud Pub/Sub 在推送和流式拉取之外还提供拉取订阅。
- Spring Integration 提供了一个由一个可配置的轮询器驱动的 `PollingConsumer` 端点。
- Jakarta Messaging（原 JMS）在消息消费者上提供了同步的 `receive()` 和 `receive(timeout)`。
- Apache Camel 通过它的轮询消费者支持实现了这个模式。

## 相关模式

- [事件驱动消费者](../事件驱动消费者/)：基于推送的替代方案，由消息系统调用你的代码。
- [竞争消费者](../竞争消费者/)：当好几个轮询消费者读取同一个队列时你所得到的东西。
- [消息端点](../消息端点/)：应用程序与一个通道之间连接的一般性思想；一个轮询消费者是其中一种。
- [点对点通道](../点对点通道/)：一个轮询消费者通常读取的队列。
- [基于队列的负载均衡](../基于队列的负载均衡/)：依赖于以自己的节奏拉取的消费者，同时由队列吸收突发流量。
- [背压](../背压/)：一个轮询消费者通过不索取更多来隐式地施加背压。
- [幂等接收者](../幂等接收者/)：让至少一次的轮询所产生的重新投递变得安全。
- [事务性客户端](../事务性客户端/)：把接收、处理和确认包裹在一个事务之中。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 10 章“Messaging Endpoints”。
- Gregor Hohpe 和 Bobby Woolf，“Polling Consumer”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/PollingConsumer.html>
- Amazon Web Services，“Amazon SQS short and long polling”，Amazon SQS 开发人员指南。<https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-short-and-long-polling.html>
- Amazon Web Services，“Amazon SQS visibility timeout”，Amazon SQS 开发人员指南。<https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- Apache Kafka 文档，“Design”。<https://kafka.apache.org/documentation/#design>
- Google Cloud，“Pull subscriptions”，Pub/Sub 文档。<https://cloud.google.com/pubsub/docs/pull>
- Spring Integration 参考文档，“Polling Consumer”。<https://docs.spring.io/spring-integration/reference/polling-consumer.html>
- Apache Camel 文档，“Polling Consumer”。<https://camel.apache.org/components/latest/eips/polling-consumer.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 11 章讨论了消息代理和消费者流量控制。
- Wikipedia，“Polling (computer science)”。<https://en.wikipedia.org/wiki/Polling_(computer_science)>
