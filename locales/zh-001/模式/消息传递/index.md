---
title: 消息传递
slug: 消息传递
category: enterprise-integration
kind: pattern
summary: 通过由一个消息系统管理的通道发送小的、自包含的消息来集成应用程序，使发送者和接收者永远不必同时可用。
aliases:
  - 面向消息的中间件
  - 异步消息传递
  - Message-Oriented Middleware
  - Asynchronous Messaging
tags:
  - integration-styles
  - asynchronous
  - eip
  - distributed-systems
related:
  - 消息通道
  - 消息
  - 消息端点
  - 消息代理
  - 远程过程调用
  - 文件传输
  - 共享数据库
  - 事件驱动架构
---
# 消息传递

## 概要

消息传递通过让应用程序经由一个消息系统所提供的具名通道交换被称为消息的小数据包，来把它们连接起来。发送者把一条消息交给消息系统，然后继续工作；系统存储它，并在接收者准备好时把它投递给接收者。它把文件传输的解耦与远程调用的速度结合在一起，而它正是 *Enterprise Integration Patterns* 目录中其余部分赖以构建的那种集成风格。

## 别名

[面向消息的中间件](https://en.wikipedia.org/wiki/Message-oriented_middleware)（MOM）、异步消息传递，或者简单地称为“队列”。根据产品的不同，这种基础设施常常被称为消息代理、消息队列或事件流平台。

## 意图

让应用程序使用约定好的格式，频繁地、即时地、可靠地并且异步地相互传递数据和请求，而不要求两个应用程序同时运行，也不要求它们知道对方在哪里。

## 问题

一家网上商店在它的订单服务中确认订单，而仓库系统把已确认的订单转换为拣货单。第一个版本让结账流程直接调用仓库的 API。这一直能用，直到仓库系统在一次限时抢购期间因为凌晨 2 点的数据库升级而停机：每一次试图通知仓库的结账都失败了，而客户因为一个他们从未听说过的系统的停机而看到了错误。修复方案增加了重试，这让结账在停机期间变得更慢，而当仓库停机一个小时时也无济于事。

团队考虑过回到夜间文件，这正是旧的仓库集成的工作方式。但当日发货需要订单在几分钟之内而不是明天到达仓库现场。

他们需要的是一个地方，让订单服务可以把“为订单 8812 发货”放进去，它会安全地保存这条消息，直到仓库准备就绪，在仓库恢复后投递它，并且在一切正常时在几毫秒之内完成这一切。他们还需要仓库能够在促销期间放慢速度，而订单服务无需知道或关心这一点。

## 背景与制约因素

- **可用性上的独立。** 当另一方停机、变慢或正在部署时，每一个应用程序都应当继续工作。
- **及时性。** 业务需要数据在几秒钟之内流动，这就排除了批处理文件。
- **可靠性。** 已经交出去的数据绝不能丢失，即使跨越崩溃和重启。
- **不同的速度。** 生产者可能会突发；消费者可能以稳定的速率处理。必须有某样东西来吸收这种差异。
- **位置上的独立。** 发送者不应当需要知道接收者的主机名、实例数量或部署拓扑。
- **异步更难以思考。** 没有即时的答案，可能会有重复，可能会乱序，而失败会在之后、在别处浮现出来。
- **新的基础设施。** 一个消息系统是又一个需要运维、保护和监控的东西。

## 解决方案

使用一个消息系统，把数据作为通过[消息通道](../消息通道/)发送的[消息](../消息/)在应用程序之间移动。一个发送应用程序把它的数据打包成一条消息，一个带有消息头和消息体的自包含单元，然后把它写入一个通道。消息系统持久地存储这条消息，并把它投递给接收应用程序，一直重试，直到接收者确认它。任何一个应用程序都不调用另一个应用程序；每一个都只与消息系统交谈。

Hohpe 和 Woolf 描述了每一条消息都要经历的五个步骤：发送者*创建*消息，把它*发送*到一个通道，消息系统把它*投递*到接收者的机器，接收者从通道*接收*它，最后*处理*它。在“发送”和“接收”之间，消息属于消息系统，而这正是让双方可以在各自的时间线上运行的原因。这常常被概括为“发送即忘”加上“存储转发”。

参与者有：

- **消息系统**：存储、路由和投递消息的中间件（[RabbitMQ](https://en.wikipedia.org/wiki/RabbitMQ)、[Apache Kafka](https://en.wikipedia.org/wiki/Apache_Kafka)、Amazon SQS、Azure Service Bus、IBM MQ，以及更多）。
- **消息通道**：一条把发送者连接到接收者的具名逻辑管道。
- **消息**：被传递的数据，加上描述它的消息头。
- **发送者（生产者）**：通过一个[消息端点](../消息端点/)创建并发送消息的应用程序。
- **接收者（消费者）**：同样通过一个端点接收并处理消息的应用程序。

消息传递是一种集成*风格*，与[文件传输](../文件传输/)、[共享数据库](../共享数据库/)和[远程过程调用](../远程过程调用/)并列。它不同于[消息代理](../消息代理/)，后者是一个消息解决方案内部的一种特定的路由拓扑；也不同于[消息总线](../消息总线/)，后者是一种通过共享的通道和一个公共数据模型连接许多应用程序的架构。它还不同于[事件驱动架构](../事件驱动架构/)：消息传递是传输手段，而事件是你可以通过它发送的好几种消息之一，与命令和文档并列。

## 结构

```mermaid
flowchart LR
    subgraph Sender application
        O[Order service] --> SE[Sending endpoint]
    end
    SE -- send --> CH[["Channel: warehouse.ship-order"]]
    subgraph Messaging system
        CH
    end
    CH -- deliver --> RE[Receiving endpoint]
    subgraph Receiver application
        RE --> W[Warehouse service]
    end
    RE -. acknowledge .-> CH
```

订单服务把消息交给它的端点，端点把它写入通道，并在消息系统存储了它之后立即返回。消息在通道中等待，直到仓库的端点接收它。只有当仓库处理完它之后，端点才会进行确认，这会把它从通道中移除。如果仓库先崩溃了，消息会被再次投递。正是这种重新投递，使得接收者必须能容忍重复。

## 示例

应用代码应当依赖于一个小的消息接口，而不是一个代理的客户端库。下面的接口抓住了要点：发送到一个具名通道，通过正常返回来确认消费，以及在处理器抛出异常时重新投递。内存中的实现让语义变得具体，并且兼作一个测试伪造实现；在生产环境中，一个适配器会在 RabbitMQ、Amazon SQS 或其他代理之上实现同一个接口。

```typescript
export interface Envelope<T> {
  messageId: string;
  type: string;
  sentAt: string;
  deliveryAttempt: number;
  body: T;
}

export type Handler<T> = (message: Envelope<T>) => Promise<void>;

export interface Messaging {
  send<T>(channel: string, type: string, body: T): Promise<string>;
  consume<T>(channel: string, handler: Handler<T>, options?: { maxAttempts?: number }): () => void;
}

export class InMemoryMessaging implements Messaging {
  private readonly queues = new Map<string, Envelope<unknown>[]>();
  private readonly consumers = new Map<string, { handler: Handler<unknown>; maxAttempts: number }>();
  private readonly draining = new Set<string>();
  readonly deadLetters: Envelope<unknown>[] = [];

  async send<T>(channel: string, type: string, body: T): Promise<string> {
    const message: Envelope<T> = {
      messageId: crypto.randomUUID(),
      type,
      sentAt: new Date().toISOString(),
      deliveryAttempt: 0,
      body: structuredClone(body), // the receiver gets a copy, never the sender's object
    };
    this.queueFor(channel).push(message);
    queueMicrotask(() => void this.drain(channel));
    return message.messageId;
  }

  consume<T>(channel: string, handler: Handler<T>, options: { maxAttempts?: number } = {}): () => void {
    this.consumers.set(channel, { handler: handler as Handler<unknown>, maxAttempts: options.maxAttempts ?? 5 });
    queueMicrotask(() => void this.drain(channel));
    return () => void this.consumers.delete(channel);
  }

  private queueFor(channel: string): Envelope<unknown>[] {
    let queue = this.queues.get(channel);
    if (!queue) this.queues.set(channel, (queue = []));
    return queue;
  }

  private async drain(channel: string): Promise<void> {
    if (this.draining.has(channel)) return;
    this.draining.add(channel);
    try {
      const queue = this.queueFor(channel);
      for (let consumer = this.consumers.get(channel); consumer; consumer = this.consumers.get(channel)) {
        const next = queue.shift();
        if (!next) break;
        const delivery = { ...next, deliveryAttempt: next.deliveryAttempt + 1 };
        try {
          await consumer.handler(delivery); // returning normally acknowledges the message
        } catch (error) {
          console.warn(`delivery ${delivery.deliveryAttempt} of ${delivery.messageId} failed`, error);
          if (delivery.deliveryAttempt >= consumer.maxAttempts) this.deadLetters.push(delivery);
          else queue.push(delivery);
        }
      }
    } finally {
      this.draining.delete(channel);
    }
  }
}
```

订单服务发送一个命令，然后立即返回给客户。它不知道仓库是否在运行，它有多少个实例，或者它们住在哪里。

```typescript
interface ShipOrder {
  orderId: string;
  lines: { sku: string; quantity: number }[];
  shipTo: { name: string; line1: string; postalCode: string; country: string };
  serviceLevel: "standard" | "same-day";
}

export class OrderService {
  constructor(private readonly messaging: Messaging) {}

  async confirm(order: ShipOrder): Promise<void> {
    // In production, write the order and this message in one transaction (Transactional Outbox).
    await this.messaging.send<ShipOrder>("warehouse.ship-order", "ShipOrder.v1", order);
  }
}

export function startWarehouse(messaging: Messaging, createPickList: (order: ShipOrder) => Promise<void>) {
  const alreadyPicked = new Set<string>(); // durable storage in production
  return messaging.consume<ShipOrder>("warehouse.ship-order", async (message) => {
    if (alreadyPicked.has(message.body.orderId)) return; // duplicates are normal; ignore them
    await createPickList(message.body);
    alreadyPicked.add(message.body.orderId);
  });
}

// The warehouse is offline when orders arrive. Nothing fails; the messages wait.
const messaging = new InMemoryMessaging();
const orders = new OrderService(messaging);
await orders.confirm({
  orderId: "8812",
  lines: [{ sku: "KETTLE-1", quantity: 2 }],
  shipTo: { name: "R. Alvarez", line1: "12 Elm St", postalCode: "02139", country: "US" },
  serviceLevel: "same-day",
});

// Later, the warehouse comes back and catches up.
startWarehouse(messaging, async (order) => console.info(`pick list created for ${order.orderId}`));
```

重要的测试是最后几行：当接收者停机时，发送者成功了，而当接收者恢复时，它会处理积压的消息。结账中没有重试，没有错误页面，订单服务中也没有关于仓库部署的知识。代价体现在消费者身上，它必须忽略重复的消息，也体现在死信列表上，必须有人监控它。

## 何时使用

- 当集成伙伴停机、变慢或正在部署时，应用程序应当继续工作。
- 发送者不需要一个即时的答案，或者可以稍后通过一条回复消息得到它。
- 数据必须在几秒钟之内移动，比文件日程所允许的更频繁，并且要可靠到丢失它是不可接受的程度。
- 负载以突发的方式到来，而接收者应当按照它自己的节奏处理，这就是[基于队列的负载均衡](../基于队列的负载均衡/)背后的思想。
- 一项变化必须到达好几个应用程序，而发送者不应当需要知道它们是谁。
- 你需要增加、移除或扩展接收者，而无需修改发送者。

## 何时不使用

- 调用者在能够继续之前确实需要一个答案，而且交互很短。一次同步的[远程过程调用](../远程过程调用/)更简单。
- 你在按照日程移动大批量的抽取数据。[文件传输](../文件传输/)更廉价，也更容易审计。
- 好几个应用程序必须在任何时候都看到一个单一的、强一致的值。消息传递给你的是[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency)。
- 整个系统是一个进程中的一个小应用程序。一次函数调用或一个进程内事件就足够了；一个代理只会徒劳地增加运维成本。
- 团队没有能力运维一个消息系统或为它付费，也没有能力构建异步流程所需要的幂等性、监控和死信处理。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 发送者和接收者不必同时可用 | 更难推理：没有即时的答案，流程跨越时间 |
| 一旦系统接受了消息，它们就能在崩溃中幸存 | 重复和乱序是正常的；接收者必须应对 |
| 吸收突发，并让接收者可以独立地扩展 | 又一块需要运行、保护和监控的基础设施 |
| 发送者不知道接收者的位置或数量 | 端到端的追踪和调试需要额外的工具 |
| 支持一对一和一对多的通信 | 应用程序之间的最终一致性 |
| 小消息在几毫秒之内移动数据 | 除非有人看着，否则失败的消息会悄无声息地堆积起来 |

核心矛盾在于解耦与即时性之间。消息传递去除了双方必须同时在线的要求，也去除了对彼此位置的了解，而作为交换，发送者放弃了立即知道发生了什么。目录中的其他大多数模式都是为了管理这一交换而存在的：[请求-应答](../请求-应答/)和[关联标识符](../关联标识符/)把答案带回来，[可靠投递](../可靠投递/)和[死信通道](../死信通道/)处理那些没有到达的消息，而[幂等接收者](../幂等接收者/)处理那些到达了两次的消息。

## 实现要点

- **假设至少一次投递。** 大多数代理在一次崩溃或一次错过的确认之后会重新投递。让每一个处理器都是[幂等的](https://en.wikipedia.org/wiki/Idempotence)，以一个业务标识符或消息标识符为键。
- **在处理之后确认，而不是之前。** 在接收时就确认，会在处理器崩溃时丢失消息。
- **与你的数据库一起可靠地发送。** 先写入一个数据库再写入一个代理，可能会让一个完成了而另一个没有。使用一个[事务发件箱](../事务发件箱/)，使消息与状态变化存储在同一个事务中。
- **限制重试次数。** 重试几次，然后把消息移到一个死信通道并发出告警。一条被无休止地重试的毒消息会阻塞它后面的一切。
- **把代理隐藏在一个端口之后。** 把代理客户端代码保留在适配器中，就像上面的 `Messaging` 接口那样，使应用代码保持可测试和可移植。
- **为消息格式标注版本。** 在每一条消息中放入一个类型和版本，并在发布过程中接受旧的版本。
- **跨越各跳进行追踪。** 在消息头中传播关联标识符和追踪标识符，使你可以跟踪一个订单穿过每一个服务。
- **测量积压。** 队列深度和最老消息的存在时长，是一个消息集成最有用的健康信号。

## 已知应用

- 几十年来，银行和支付系统一直依靠 IBM MQ（前身为 MQSeries）在大型机和分布式应用程序之间移动交易。
- Java 消息服务 API 和高级消息队列协议（AMQP）分别为 Java 以及线路层面的互操作性标准化了消息传递。
- 云服务商提供托管的消息传递，例如 Amazon SQS 和 SNS、Azure Service Bus 以及 Google Cloud Pub/Sub。
- Apache Kafka 被广泛用作服务与数据流水线之间进行消息传递的一个持久的、可重放的日志。
- 诸如 Spring Cloud Stream、MassTransit 和 NServiceBus 之类的微服务框架在这些代理之上提供了应用层面的抽象。

## 相关模式

- [消息通道](../消息通道/)：消息在其中穿行的逻辑管道。
- [消息](../消息/)：消息传递所传递的数据单元。
- [消息端点](../消息端点/)：把一个应用程序连接到消息系统的代码。
- [消息代理](../消息代理/)：一个在许多应用程序之间路由消息的枢纽，组织一个消息解决方案的一种方式。
- [远程过程调用](../远程过程调用/)：同步的替代方案，在需要一个即时答案时更简单。
- [文件传输](../文件传输/)：批处理的替代方案，有着相似的解耦，但延迟高得多。
- [共享数据库](../共享数据库/)：共享一份数据而不是移动它的替代方案。
- [事件驱动架构](../事件驱动架构/)：一种通常运行在消息传递之上的架构风格。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Messaging”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/Messaging.html>
- Chris Richardson，“Pattern: Messaging”，microservices.io。<https://microservices.io/patterns/communication-style/messaging.html>
- Gregor Hohpe，“Your Coffee Shop Doesn't Use Two-Phase Commit”，*IEEE Software*，2005 年。<https://www.enterpriseintegrationpatterns.com/docs/IEEE_Software_Design_2PC.pdf>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。在关于流处理的章节中讲述了消息代理和基于日志的消息传递。<https://dataintensive.net/>
- Microsoft，“Asynchronous messaging options”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Martin Fowler，“What do you mean by 'Event-Driven'?”，martinfowler.com，2017 年。<https://martinfowler.com/articles/201701-event-driven.html>
- RabbitMQ 文档，“AMQP 0-9-1 Model Explained”。<https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia，“Message-oriented middleware”。<https://en.wikipedia.org/wiki/Message-oriented_middleware>
