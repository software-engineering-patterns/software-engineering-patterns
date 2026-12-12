---
title: 事件驱动消费者
slug: 事件驱动消费者
category: enterprise-integration
kind: pattern
summary: 一个在消息到达时由消息系统立即通过回调调用的接收者，使应用程序从不需要主动索取。
aliases:
  - 异步接收者
  - 推送消费者
  - 消息监听器
  - Asynchronous Receiver
  - Push Consumer
  - Message Listener
tags:
  - messaging
  - integration
  - eip
  - asynchronous
related:
  - 轮询消费者
  - 消息端点
  - 竞争消费者
  - 消息分发器
  - 服务激活器
  - 观察者模式
  - 背压
  - 幂等接收者
---
# 事件驱动消费者

## 概要

事件驱动消费者向消息系统注册一个回调，然后什么也不做，直到一条消息到达。消息客户端在每一条消息被投递时用它调用处理器，所以应用程序无需运行它自己的接收循环就能立即做出反应。它是[轮询消费者](../轮询消费者/)基于推送的对应物，也是大多数消息监听器 API 的默认风格。

## 别名

异步接收者（Asynchronous Receiver）、推送消费者（Push Consumer）。Jakarta Messaging（原 JMS）把回调称为 `MessageListener`；Spring 把承载它的组件称为消息监听器容器。

## 意图

通过让消息系统借助一个回调把每一条消息交给应用程序代码，而不是让应用程序反复地索取消息，从而在消息一变为可用时就处理它们。

## 问题

一个支付平台在每一次银行卡扣款成功时发布一条“付款已捕获”消息。订单服务必须在几秒钟之内把订单标记为已付款并把它放行给仓库，因为客户在盯着订单页面，而仓库几乎是实时地拣货。

第一个实现是一个以一秒超时调用 `receive()` 的循环。它能工作，但每一个实例整天都有一个线程阻塞在那个调用中，大部分时间面对的是一个空队列。当团队为退款增加第二个队列、为拒付增加第三个队列时，每个实例就有了三个循环、三套超时和关闭逻辑，而且每当一条消息恰好在一次轮询放弃之后到达时，仍然会有最多一秒的额外延迟。真正重要的代码“把订单标记为已付款”被埋在了与订单毫无关系的管道代码之中。

团队想要的是说一句“当一条付款已捕获消息到达时，调用这个函数”，然后让消息客户端去操心连接、线程和等待。

## 背景与制约因素

- **延迟。** 消息应当在它们到达的那一刻就被处理，而不应当有一个轮询间隔挡在中间。
- **空闲成本。** 大部分时间都无事可做；一个消费者不应当为了等待而耗费一个线程或一次网络请求。
- **关注点分离。** 业务处理器不应当包含接收循环、超时和重新连接的逻辑。
- **流量控制。** 一个基于推送的系统可能投递得比处理器处理得更快，所以必须有某种东西来限制处理中的数量。
- **并发。** 回调可能在应用程序并未创建的线程（或事件循环轮次）上到达，这会影响顺序和共享状态。
- **错误处理。** 当消息系统调用你时，它也需要得知你是否成功，以便对失败进行重试或者把它们送进死信。

## 解决方案

把一个处理器交给消息客户端，让它来调用你。应用程序带着一个回调订阅一个通道，然后返回。客户端库（或者通过客户端的代理）通过调用回调来投递每一条消息。当处理器完成时，它确认消息；当它失败时，它拒绝消息，使代理可以重新投递它，或者把它路由到一个[死信通道](../死信通道/)。

Hohpe 和 Woolf 把它描述为一个“在消息被投递到通道上时就会自动收到它们”的消费者。他们还指出，消息系统如何获取消息是一个实现细节。这在实践中很重要：许多“事件驱动”的监听器其实是一个由框架拥有的、调用你的回调的轮询循环，而从应用程序的角度来看，那仍然是这个模式。决定性的特征是控制反转，即[回调](https://en.wikipedia.org/wiki/Callback_(computer_programming))，而不是传输协议。

参与者有：

- **通道**：一个在消息被投递之前保存它们的队列或订阅。
- **消息客户端或监听器容器**：维护连接，接收投递，调度回调，并对未确认消息的数量强制执行一个限制（常常被称为预取）。
- **处理器**：应用程序的回调，理想情况下是一个把消息转换为对一个领域服务的调用的薄适配器，这就是[服务激活器](../服务激活器/)模式。
- **确认**：处理器发回给代理的信号，表明消息已被处理、被拒绝或者应当重试。

## 结构

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Messaging client
    participant H as Handler
    participant S as Order service
    H->>C: subscribe(queue, handler, prefetch 20)
    Note over C,H: application code is idle
    B->>C: deliver(message)
    C->>H: handler(message)
    H->>S: markPaid(orderId)
    S-->>H: ok
    H->>C: ack(message)
    C->>B: ack
```

应用程序订阅一次，然后就处于空闲状态。当代理投递一条消息时，客户端调用处理器，后者调用领域逻辑并进行确认。预取限制告诉代理它一次可以向这个消费者推送多少条未确认的消息；当处理中的消息达到这个数量时，代理会等待确认，然后再发送更多。

## 示例

这个订单服务消费者通过 Node.js 的 `amqplib` 库使用 RabbitMQ。处理器是一个围绕一个领域服务的薄适配器，预取限定了处理中的工作，而关闭操作会在排空之前停止新的投递。

```typescript
import amqp from "amqplib";
import type { Channel, ConsumeMessage } from "amqplib";

interface PaymentCaptured {
  paymentId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  capturedAt: string;
}

interface OrderService {
  markPaid(orderId: string, paymentId: string, amountCents: number): Promise<void>;
}

class InvalidMessageError extends Error {}

function parsePaymentCaptured(msg: ConsumeMessage): PaymentCaptured {
  const body = JSON.parse(msg.content.toString("utf8")) as Partial<PaymentCaptured>;
  if (!body.paymentId || !body.orderId || typeof body.amountCents !== "number") {
    throw new InvalidMessageError("payment-captured message is missing fields");
  }
  return body as PaymentCaptured;
}

export class PaymentCapturedConsumer {
  private consumerTag?: string;
  private inFlight = 0;
  private drained?: () => void;

  constructor(
    private readonly channel: Channel,
    private readonly queue: string,
    private readonly orders: OrderService,
  ) {}

  async start(prefetch = 20): Promise<void> {
    await this.channel.assertQueue(this.queue, {
      durable: true,
      deadLetterExchange: "payments.dlx",
    });
    await this.channel.prefetch(prefetch);
    const { consumerTag } = await this.channel.consume(
      this.queue,
      (msg) => {
        if (msg === null) return; // the broker canceled this consumer
        void this.onMessage(msg);
      },
      { noAck: false },
    );
    this.consumerTag = consumerTag;
  }

  private async onMessage(msg: ConsumeMessage): Promise<void> {
    this.inFlight++;
    try {
      const event = parsePaymentCaptured(msg);
      await this.orders.markPaid(event.orderId, event.paymentId, event.amountCents);
      this.channel.ack(msg);
    } catch (error) {
      // Bad data goes straight to the dead-letter exchange; other failures get one more try.
      const retry = !(error instanceof InvalidMessageError) && !msg.fields.redelivered;
      console.error("payment-captured failed", { retry, error });
      this.channel.nack(msg, false, retry);
    } finally {
      this.inFlight--;
      if (this.inFlight === 0) this.drained?.();
    }
  }

  async stop(): Promise<void> {
    if (this.consumerTag) await this.channel.cancel(this.consumerTag);
    if (this.inFlight > 0) await new Promise<void>((resolve) => (this.drained = resolve));
  }
}

// Usage
const connection = await amqp.connect(process.env.AMQP_URL ?? "amqp://localhost");
const channel = await connection.createChannel();

const orders: OrderService = {
  async markPaid(orderId, paymentId, amountCents) {
    // Update the order row only if it is not already paid, so redeliveries are harmless.
    console.log(`order ${orderId} paid by ${paymentId}: ${amountCents}`);
  },
};

const consumer = new PaymentCapturedConsumer(channel, "orders.payment-captured", orders);
await consumer.start();

process.once("SIGTERM", async () => {
  await consumer.stop();
  await channel.close();
  await connection.close();
});
```

注意应用程序中没有包含什么：没有循环，没有接收超时，没有休眠。处理器只在有工作时才运行。`prefetch(20)` 调用是关键的一行。没有它，RabbitMQ 会推送队列中所有的消息，而一次突发流量就可能压垮进程。有了它，每个通道最多有 20 条未确认的消息处于处理中，这给了一个推送消费者与一个轮询消费者免费获得的同样的[背压](../背压/)。关闭操作首先取消订阅，使代理停止投递，然后等待处理中的处理器完成并进行确认。

## 何时使用

- 消息应当以最小的延迟被处理，而从到达到处理之间的时间对用户很重要。
- 流量是不规则的，而你不想把线程或请求花费在等待空队列上。
- 你希望处理器只包含业务逻辑，而把连接管理和线程交给一个客户端库或容器。
- 一个进程从好几个通道中消费；注册好几个回调比运行好几个接收循环更简单。
- 你的运行时本来就是事件驱动的，例如带有它的[事件循环](https://en.wikipedia.org/wiki/Event_loop)的 Node.js，在那里阻塞的接收调用会显得很不自然。

## 何时不使用

- 消费者必须决定何时工作，例如一个夜间批处理、一次定时的对账，或者一个清空队列然后退出的作业。使用一个[轮询消费者](../轮询消费者/)。
- 客户端库没有给你任何限制未确认投递的方法，而处理器又跟不上突发流量。没有预取限制，推送投递就会变成内存耗尽。
- 你需要把许多消息批处理成一个操作。轮询消费者天然地进行批处理；事件驱动的消费者需要一个额外的缓冲层。
- 需要严格的处理顺序，而客户端会并发地派发回调。要么强制一次只投递一条，要么使用一种有序的机制，例如消息会话或分区。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 从到达到处理的延迟最低 | 控制流被反转了；由客户端决定你的代码何时运行 |
| 应用程序代码中没有空闲的线程或空轮询 | 需要显式的流量控制（预取、并发限制）来避免过载 |
| 业务处理器保持小巧，没有管道代码 | 回调线程或并发的处理器让顺序和共享状态变得复杂 |
| 可以用很少的代码消费许多通道 | 回调中的错误很容易被吞掉；未处理的拒绝可能会丢失确认 |
| 适合事件循环运行时和监听器容器 | 比一个你自己拥有的循环更难暂停或批处理 |

核心矛盾在于响应性与控制之间。推送投递速度快，并让应用程序代码保持干净，但它把你的代码的运行时机交给了别人。你通过配置赢回控制：一个预取或并发限制决定有多少工作可以处于处理中，一种确认模式决定一条消息何时算作完成，而一个先取消再排空的关闭操作决定如何停止。把这三者做对，一个事件驱动消费者就是最容易相处的一种；把它们保留为默认值，它就是最容易过载的一种。

## 实现要点

- **设置一个预取或并发限制。** 在 RabbitMQ 中使用 `basic.qos`（预取）；在 Azure Service Bus 中设置 `maxConcurrentCalls`；在 Spring 中设置监听器容器的并发度。无限制的推送是这个模式最常见的失败。
- **使用手动确认。** 在投递时自动确认意味着处理器中途的一次崩溃会丢失消息。在工作被提交之后再进行确认，并把处理器做成一个[幂等接收者](../幂等接收者/)，因为重新投递是会发生的。
- **绝不要让一个处理器悄无声息地失败。** 在 Node.js 中，一个抛出异常的异步回调会产生一个未处理的拒绝，而消息永远不会被确认或拒绝。在处理器内部捕获每一个错误，并显式地做出决定。
- **区分毒消息与暂时性故障。** 格式错误的数据应当立即去往一个死信目的地；一次数据库超时则值得一次重试，最好带有延迟。
- **留意消费者的生命周期。** 代理可能会取消消费者（队列被删除、节点故障转移）。处理取消通知并重新连接，或者让进程退出并被重新启动。
- **让处理器保持精简。** 转换消息，调用一个领域服务，进行确认。这让领域逻辑在没有代理的情况下也可以测试。
- **在没有代理的情况下进行测试。** 用一条伪造的消息和一个伪造的通道直接调用处理器，并对 `ack` 和 `nack` 调用进行断言。

## 已知应用

- Jakarta Messaging 的 `MessageListener` 接口以及 Jakarta EE 的消息驱动 Bean 是这个模式的经典形式。
- 用 `basic.consume` 注册的 RabbitMQ 消费者会收到推送的投递；RabbitMQ 的文档推荐这种方式，而不是用 `basic.get` 进行轮询。
- Spring 的 `@JmsListener`、`@RabbitListener` 和 `@KafkaListener` 注解把接收循环隐藏在一个监听器容器之中，并为每一条消息调用你的方法。Spring Integration 把同样的思想暴露为一个 `EventDrivenConsumer` 端点。
- Azure Service Bus 的 SDK 提供了一个以可配置的并发度调用消息处理器的处理器组件。
- Google Cloud Pub/Sub 支持推送订阅，由服务为每一条消息调用一个 HTTPS 端点。

## 相关模式

- [轮询消费者](../轮询消费者/)：基于拉取的替代方案，由应用程序决定何时接收。
- [消息端点](../消息端点/)：应用程序与通道之间的一般性连接；这是端点的一种风格。
- [服务激活器](../服务激活器/)：把一条消息变成对一个普通服务的调用的处理器。
- [竞争消费者](../竞争消费者/)：一个队列上的好几个事件驱动消费者分担负载。
- [消息分发器](../消息分发器/)：一个把每一条消息交给一个执行者池的消费者，常常位于一个事件驱动的回调之后。
- [观察者模式](../观察者模式/)：回调注册背后的进程内对象模式。
- [背压](../背压/)：预取限制为一个推送消费者所提供的东西。
- [幂等接收者](../幂等接收者/)：让重新投递变得安全。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 10 章“Messaging Endpoints”。
- Gregor Hohpe 和 Bobby Woolf，“Event-Driven Consumer”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventDrivenConsumer.html>
- RabbitMQ 文档，“Consumers”。<https://www.rabbitmq.com/docs/consumers>
- RabbitMQ 文档，“Consumer Prefetch”。<https://www.rabbitmq.com/docs/consumer-prefetch>
- RabbitMQ 文档，“Consumer Acknowledgements and Publisher Confirms”。<https://www.rabbitmq.com/docs/confirms>
- Spring Integration 参考文档，“Message Endpoints”。<https://docs.spring.io/spring-integration/reference/endpoint.html>
- Jakarta EE，“Jakarta Messaging”规范。<https://jakarta.ee/specifications/messaging/>
- Google Cloud，“Subscription overview”，Pub/Sub 文档。<https://cloud.google.com/pubsub/docs/subscription-overview>
- Wikipedia，“Event-driven programming”。<https://en.wikipedia.org/wiki/Event-driven_programming>
