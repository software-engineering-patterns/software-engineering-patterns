---
title: 消息通道
slug: 消息通道
category: enterprise-integration
kind: pattern
summary: 通过消息系统中的一条具名逻辑管道，把一个发送应用程序连接到接收应用程序，使发送者寻址的是一个通道而不是一个接收者。
aliases:
  - 通道
  - 队列
  - 主题
  - Channel
  - Queue
  - Topic
tags:
  - messaging
  - eip
  - channels
  - asynchronous
related:
  - 消息传递
  - 消息
  - 点对点通道
  - 发布-订阅通道
  - 数据类型通道
  - 死信通道
  - 无效消息通道
  - 消息端点
---
# 消息通道

## 概要

消息通道是消息系统内部的一个具名的逻辑地址。发送者把一条消息写入一个通道；接收者从一个通道读取消息；任何一方都不需要知道另一端是谁。一个系统中的通道集合，连同它们的名称、语义以及每个通道所承载的数据种类，才是使用它们的应用程序之间真正的接口。

## 别名

通道（Channel）。各个产品使用它们自己的名称：用于一对一投递的*队列*（queue），以及用于一对多投递的*主题*（topic，或者交换器、或者主体）。Kafka 把它的通道称为主题，并为了扩展而进行分区。

## 意图

给发送者和接收者一个共享的、稳定的地址，消息通过它流动，使应用程序在*哪里*交换数据上达成一致，而无需了解彼此的身份、位置或数量。

## 问题

一家网上商店采用了[消息传递](../消息传递/)，并从小处起步：一个名为 `orders` 的队列。订单服务把每一条与订单相关的消息都放进去：新订单、取消、地址变更和退款，每一条都带有一个 `type` 字段。仓库服务从 `orders` 消费，处理新订单和取消。

然后计费团队也需要退款和新订单，于是他们也从 `orders` 消费。不到一个小时，两个团队都报告了消息丢失。它们并没有丢失：一个队列把每一条消息恰好投递给一个消费者，所以仓库服务和计费服务在争夺同样的消息，每一方都只看到大约一半。计费为一半的订单开具了发票；仓库发出了一半的货物。

团队的修复方式是让计费服务重新发布它收到的东西，这造成了一个循环。有人建议消费者应当“偷看一下，再把不想要的放回去”。与此同时，仓库代码中有一个针对 `type` 的不断增长的 `switch`，而每一种新的消息类型，即使是只给计费用的，也必须先部署到仓库，以免它因为一个未知的类型而崩溃。

根本的错误在于把“通道”当作一个实现细节。存在哪些通道，每一个通道是投递给一个接收者还是所有接收者，以及每一个通道承载什么，这些都是设计决策，而在这里没有人做出这些决策。

## 背景与制约因素

- **发送者不应当知道接收者。** 增加一个新的接收者，绝不应当需要修改发送者。
- **投递语义各不相同。** 有些消息是需要由众多工作者之一完成一次的工作；另一些则是每一个感兴趣的一方都应当看到的新闻。
- **接收者需要知道它们得到的是什么。** 一个承载许多不相关类型的通道，迫使每一个接收者都要理解所有这些类型。
- **通道不是免费的。** 每一个通道都是需要创建、保护、监控并最终退役的配置。数千个临时拼凑的通道，与一个过载的通道一样难以管理。
- **通道是长期存在的契约。** 重命名一个通道意味着要协调每一个发送者和接收者。
- **无效的和无法投递的消息需要有个去处**，否则它们会造成阻塞，或者消失不见。

## 解决方案

通过经过显式设计的通道来连接应用程序。每一个通道都有一个名称、一种投递语义，以及一份关于它所承载的消息的契约。发送者按名称写入一个通道；消息系统把消息保存在那里；接收者按名称从通道读取。通道在身份上（发送者不知道谁在读取）、在数量上（一个接收者还是一百个）以及在时间上（接收者可以稍后再读取）把双方解耦。

通道有两种基本类型：

- **[点对点通道](../点对点通道/)**：每一条消息恰好被一个接收者消费，即使有好几个接收者在监听。把它用于命令和工作项。一个点对点通道上的好几个接收者充当[竞争消费者](../竞争消费者/)。
- **[发布-订阅通道](../发布-订阅通道/)**：每一条消息被投递给每一个订阅者。把它用于好几个应用程序都关心的事件。

良好的通道设计遵循几条取自 *Enterprise Integration Patterns* 目录的规则：

- **每个通道一种数据类型**，即[数据类型通道](../数据类型通道/)模式，使接收者能从消息到达的地方知道它们会得到什么。
- **为失败设立单独的通道**：一个[无效消息通道](../无效消息通道/)，用于接收者无法理解的消息；以及一个[死信通道](../死信通道/)，用于消息系统无法投递的消息。
- **以数据而不是消费者来命名通道**：`sales.order-placed` 能经受住第三个订阅者的到来；`warehouse-feed` 则不能。

参与者有：

- **通道**：一个带有投递语义和预期消息类型的具名逻辑地址。
- **发送者**：通过一个发送端点把消息写入一个通道。
- **接收者**：通过一个接收端点从一个通道读取消息。
- **消息系统**：创建通道，在其中存储消息，并强制执行它们的语义。

通道是一个*逻辑*概念。在 RabbitMQ 中，一个点对点通道通常是一个持久队列，而一个发布-订阅通道是一个扇出或主题交换器，每个订阅者一个队列；在 Kafka 中两者都是主题，区别在于接收者是否共享一个消费者组。应用代码应当表达逻辑通道，并让一个适配器把它映射到具体的产品。

## 结构

```mermaid
flowchart LR
    O[Order service] -- ShipOrder --> P2P[["warehouse.ship-order (point-to-point)"]]
    P2P --> W1[Warehouse worker 1]
    P2P -. or .-> W2[Warehouse worker 2]
    O -- OrderPlaced --> PS[["sales.order-placed (publish-subscribe)"]]
    PS --> B[Billing]
    PS --> L[Loyalty]
    PS --> A[Analytics]
    P2P -. rejected .-> DL[["dead-letter"]]
```

订单服务现在发送到两个语义不同的通道。一个 `ShipOrder` 命令进入一个点对点通道，在那里恰好有一个仓库工作者会取走它。一个 `OrderPlaced` 事件进入一个发布-订阅通道，而计费、积分和分析各自收到它们自己的副本。无法被处理的消息会进入一个死信通道，而不是循环往复或者消失不见。增加第四个订阅者意味着创建一个新的订阅，而订单服务不需要任何修改。

## 示例

应用程序在代码中一次性地描述它的通道，包括它们的名称、语义和消息解析器。一个适配器使用 `amqplib` 客户端把这些逻辑定义映射到 RabbitMQ 上；另一个适配器可以把同样的定义映射到 Kafka 或一个云服务上。

```typescript
// channels.ts: the catalog of channels, shared by senders and receivers
export type ChannelKind = "point-to-point" | "publish-subscribe";

export interface ChannelDefinition<T> {
  name: string;
  kind: ChannelKind;
  parse: (raw: unknown) => T; // throws when the message does not match the channel's type
}

export const defineChannel = <T>(name: string, kind: ChannelKind, parse: (raw: unknown) => T): ChannelDefinition<T> =>
  ({ name, kind, parse });

export interface ShipOrder { orderId: string; lines: { sku: string; quantity: number }[] }
export interface OrderPlaced { orderId: string; customerId: string; totalCents: number; placedAt: string }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export const Channels = {
  shipOrder: defineChannel<ShipOrder>("warehouse.ship-order", "point-to-point", (raw) => {
    if (!isRecord(raw) || typeof raw.orderId !== "string" || !Array.isArray(raw.lines)) {
      throw new TypeError("not a ShipOrder");
    }
    return raw as unknown as ShipOrder;
  }),
  orderPlaced: defineChannel<OrderPlaced>("sales.order-placed", "publish-subscribe", (raw) => {
    if (!isRecord(raw) || typeof raw.orderId !== "string" || typeof raw.totalCents !== "number") {
      throw new TypeError("not an OrderPlaced");
    }
    return raw as unknown as OrderPlaced;
  }),
} as const;
```

RabbitMQ 适配器把每一个逻辑通道转换为正确的代理对象，并在所有地方应用同样的确认和死信规则：

```typescript
import amqp, { type ConfirmChannel, type ConsumeMessage } from "amqplib";
import type { ChannelDefinition } from "./channels.js";

const DEAD_LETTER = "dead-letter";

export class RabbitChannels {
  private constructor(private readonly broker: ConfirmChannel) {}

  static async connect(url: string): Promise<RabbitChannels> {
    const connection = await amqp.connect(url);
    const broker = await connection.createConfirmChannel();
    await broker.prefetch(20);
    await broker.assertExchange(DEAD_LETTER, "fanout", { durable: true });
    await broker.assertQueue(DEAD_LETTER, { durable: true });
    await broker.bindQueue(DEAD_LETTER, DEAD_LETTER, "");
    return new RabbitChannels(broker);
  }

  async send<T>(channel: ChannelDefinition<T>, body: T, correlationId?: string): Promise<void> {
    await this.declare(channel);
    const content = Buffer.from(JSON.stringify(body));
    const options = { persistent: true, contentType: "application/json", messageId: crypto.randomUUID(), correlationId };
    if (channel.kind === "point-to-point") this.broker.sendToQueue(channel.name, content, options);
    else this.broker.publish(channel.name, "", content, options);
    await this.broker.waitForConfirms(); // resolve only once the broker has stored the message
  }

  async receive<T>(
    channel: ChannelDefinition<T>,
    subscriber: string,
    handler: (body: T, raw: ConsumeMessage) => Promise<void>,
  ): Promise<void> {
    await this.declare(channel);
    let queue = channel.name;
    if (channel.kind === "publish-subscribe") {
      // Each subscriber gets its own durable queue bound to the exchange, so each sees every message.
      queue = `${channel.name}.${subscriber}`;
      await this.broker.assertQueue(queue, { durable: true, deadLetterExchange: DEAD_LETTER });
      await this.broker.bindQueue(queue, channel.name, "");
    }

    await this.broker.consume(queue, async (message) => {
      if (!message) return; // the broker canceled this consumer
      let body: T;
      try {
        body = channel.parse(JSON.parse(message.content.toString("utf8")));
      } catch {
        this.broker.nack(message, false, false); // wrong type for this channel: dead-letter, never requeue
        return;
      }
      try {
        await handler(body, message);
        this.broker.ack(message);
      } catch {
        this.broker.nack(message, false, !message.fields.redelivered); // retry once, then dead-letter
      }
    });
  }

  private async declare<T>(channel: ChannelDefinition<T>): Promise<void> {
    if (channel.kind === "point-to-point") {
      await this.broker.assertQueue(channel.name, { durable: true, deadLetterExchange: DEAD_LETTER });
    } else {
      await this.broker.assertExchange(channel.name, "fanout", { durable: true });
    }
  }
}
```

发送者和接收者现在以通道的术语进行交谈，而语义源自定义：

```typescript
import { Channels } from "./channels.js";

const channels = await RabbitChannels.connect(process.env.AMQP_URL ?? "amqp://localhost");

// Order service: one command for the warehouse, one event for whoever cares.
await channels.send(Channels.shipOrder, { orderId: "8812", lines: [{ sku: "KETTLE-1", quantity: 2 }] });
await channels.send(Channels.orderPlaced, {
  orderId: "8812", customerId: "c-1042", totalCents: 8_998, placedAt: new Date().toISOString(),
});

// Billing and loyalty each receive every OrderPlaced; warehouse workers share ShipOrder.
await channels.receive(Channels.orderPlaced, "billing", async (order) => console.info(`invoice ${order.orderId}`));
await channels.receive(Channels.orderPlaced, "loyalty", async (order) => console.info(`points for ${order.customerId}`));
await channels.receive(Channels.shipOrder, "warehouse", async (cmd) => console.info(`pick ${cmd.orderId}`));
```

注意，每一个处理器中 `body` 的类型来自通道定义：这是一个在发送方由编译器强制执行、在接收方由解析器强制执行的数据类型通道。还要注意，计费和积分不再相互竞争，因为发布-订阅通道给了每一个订阅者它自己的队列。

## 何时使用

- 任何时候，只要应用程序通过[消息传递](../消息传递/)进行通信：每一条消息都在某个通道上穿行，所以问题只在于你是否有意识地设计这些通道。
- 你需要在不修改发送者的情况下增加接收者，例如订单事件的新消费者。
- 工作必须被分配到一组可互换的工作者之间（点对点）。
- 好几个应用程序必须对同一个事实做出反应（发布-订阅）。
- 你想按类型、优先级或租户来分离流量，使一个流无法使另一个流陷入饥饿或者损坏它。

## 何时不使用

- 一个接收者需要根据内容从一个繁忙的通道中挑选一部分消息。考虑用一个[基于内容的路由器](../基于内容的路由器/)或一个[消息过滤器](../消息过滤器/)进行路由，而不是手工地增加几乎相同的通道。
- 你想要为每一个接收实例或每一个请求创建一个通道。对于回复，使用一个[返回地址](../返回地址/)和关联，而不是数千个短命的通道，除非代理就是为此而设计的。
- 两个组件位于同一个进程和同一次部署中。一个进程内队列或一次直接调用比一个代理通道更简单。
- 这个通道会“为了灵活性”而承载许多不相关的类型。那会重现那个过载的 `orders` 队列；按类型拆分。
- 交互需要一个即时的同步答案，而双方总是可用的。[远程过程调用](../远程过程调用/)可能更合适。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 发送者和接收者在身份、数量和时间上相互解耦 | 通道是难以重命名的长期契约 |
| 投递语义（一个还是全部）是显式的 | 太多的通道会成为运维和治理上的负担 |
| 有类型的通道让接收者更简单、更安全 | 太少的通道会把路由和类型检查推给每一个接收者 |
| 可以增加新的接收者而无需触及发送者 | 如果不加抽象，产品之间的差异（队列、交换器、主题、分区）会泄露出来 |
| 失败有一个明确的目的地 | 除非你维护一份目录，否则通道拓扑在代码中是不可见的 |

核心矛盾在于通道少与通道多之间。少数几个通用的通道很容易建立，却让每一个接收者都要进行分拣和过滤。许多专门的通道让接收者变得简单，却把通道管理变成了一项真正的工作。Hohpe 和 Woolf 观察到，通道通常是在设计时固定下来的，而不是动态创建的，而这是正确的默认做法：把通道集合当作一个 API，把它保存在一份像上面的 `Channels` 对象那样的目录中，并像审查一次 API 变更那样审查对它的变更。

## 实现要点

- **维护一份通道目录。** 列出每一个通道及其所有者、语义、消息类型和消费者。在可能的地方从中生成代理配置。
- **使用一种命名约定。** 诸如 `<owning-domain>.<message-name>`（`sales.order-placed`、`warehouse.ship-order`）之类的形式，告诉读者谁拥有这个通道以及什么在其中流动。
- **幂等地进行声明。** 在 RabbitMQ 中，断言一个已经以相同设置存在的队列或交换器是安全的；不匹配的设置会失败，这能及早捕获配置的偏离。
- **把无效的与无法投递的分开。** 一条格式错误的消息属于一个无效消息通道；一条格式正确却不断失败的消息属于一个死信通道。许多团队把它们合并；如果你也这样做，就在一个消息头中保留原因。
- **留意顺序。** 一个带有竞争消费者的点对点通道不会保持处理顺序。如果顺序很重要，就按键进行分区，或者每个键使用单个消费者。
- **按通道进行保护。** 只在每一个应用程序所使用的通道上授予它发送或接收的权限。
- **按通道进行监控。** 每个通道的深度、最老消息的存在时长以及消费者数量，是核心的健康指标。

## 已知应用

- RabbitMQ 在 AMQP 0-9-1 模型下把通道实现为队列和交换器（direct、fanout、topic 和 headers）。
- Java 消息服务 API 为点对点通道和发布-订阅通道定义了 `Queue` 和 `Topic` 目的地。
- Apache Kafka 的主题充当发布-订阅通道，而消费者组让一个主题在每一个组内表现得像一个点对点通道。
- Amazon SQS 队列和 SNS 主题，以及带有订阅的 Azure Service Bus 队列和主题，直接对应于这两种通道类型。

## 相关模式

- [消息传递](../消息传递/)：通道使之成为可能的集成风格。
- [消息](../消息/)：在一个通道中穿行的东西。
- [点对点通道](../点对点通道/)：一个把每一条消息投递给一个接收者的通道。
- [发布-订阅通道](../发布-订阅通道/)：一个把每一条消息投递给每一个订阅者的通道。
- [数据类型通道](../数据类型通道/)：每个通道一种消息类型，使接收者知道会得到什么。
- [死信通道](../死信通道/)：消息系统存放它无法投递的消息的地方。
- [无效消息通道](../无效消息通道/)：接收者存放它们无法理解的消息的地方。
- [消息端点](../消息端点/)：连接到一个通道的应用代码。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Message Channel”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageChannel.html>
- Gregor Hohpe 和 Bobby Woolf，“Introduction to Messaging Channels”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingChannelsIntro.html>
- RabbitMQ 文档，“AMQP 0-9-1 Model Explained”。<https://www.rabbitmq.com/tutorials/amqp-concepts>
- RabbitMQ 文档，“Queues”。<https://www.rabbitmq.com/docs/queues>
- amqplib 文档，“Channel API reference”。<https://amqp-node.github.io/amqplib/channel_api.html>
- Apache Kafka 文档。<https://kafka.apache.org/documentation/>
- Microsoft，“Publisher-Subscriber pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Wikipedia，“Message queue”。<https://en.wikipedia.org/wiki/Message_queue>
