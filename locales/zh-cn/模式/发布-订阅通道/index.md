---
title: 发布-订阅通道
slug: 发布-订阅通道
category: enterprise-integration
kind: pattern
summary: 一个把每一条消息的一份副本投递给每一个订阅者的通道，使一次通告可以到达任意数量的独立接收者。
aliases:
  - 发布/订阅
  - 主题
  - 发布者-订阅者
  - Pub/Sub
  - Topic
  - Publisher-Subscriber
tags:
  - messaging
  - events
  - fan-out
  - integration
  - eip
related:
  - 点对点通道
  - 观察者模式
  - 持久订阅者
  - 事件消息
  - 接收者列表
  - 消息总线
  - 事件驱动架构
  - 竞争消费者
---
# 发布-订阅通道

## 概要

发布-订阅通道接收发送者发布的每一条消息，并把一份单独的副本投递给每一个已订阅的接收者。发布者不知道订阅者是谁，也不知道有多少个，而订阅者可以被增加或移除，而无需触及发布者。它是事件的天然通道：“一个订单已被下达”是系统中许多部分都可能想要听到的新闻。

## 别名

发布/订阅（pub/sub）、主题（Jakarta Messaging、Azure Service Bus、Kafka、Amazon SNS）、发布者-订阅者（Azure 架构中心对这个更广泛的模式的称呼）、扇出交换器（RabbitMQ）。

## 意图

把一个事件广播给所有感兴趣的接收者，给每一个订阅者投递它自己的副本，同时让发送者对谁接收了它一无所知。

## 问题

当一位客户下了一个订单时，订单服务必须告诉业务中的其他好几个部分。电子邮件服务发送一封确认邮件。积分服务奖励积分。分析流水线记录这笔销售。欺诈服务给订单打分。下个季度，推荐团队也想从购买中学习。

第一个实现让订单服务依次调用它们中的每一个：一次对电子邮件的 HTTP 调用，一次对积分的，一次对分析的，一次对欺诈的。每一个新的消费者都意味着订单服务的一次修改和发布，而订单服务是公司中最关键、部署得最谨慎的服务。当分析端点很慢时，结账就很慢。当积分服务停机时，订单服务必须决定是让订单失败、重试还是跳过，而对于每一个依赖，它都以不同的方式做出了错误的决定。

一个单一的共享队列也无济于事：对于一个[点对点通道](../点对点通道/)，每一条订单消息恰好去往一个接收者，所以电子邮件和积分会争夺消息，而不是各自得到所有的消息。

订单服务应当只说一次“这个订单已被下达”，而每一个感兴趣的参与方都应当独立地、按照它自己的节奏听到它。

## 背景与制约因素

- **发送者不应当知道它的听众。** 新的消费者会随着时间出现；当它们出现时，发布者不应当改变。
- **每一个消费者都需要每一条消息。** 与工作分配不同，一个事件对于每一个感兴趣的参与方都是完整地重要的。
- **消费者独立地失败。** 一个缓慢的或损坏的订阅者绝不能拖慢发布者或其他订阅者。
- **消费者可能离线。** 一个重启的订阅者不应当错过它停机期间所发布的事件，至少对于那些重要的事件来说是这样。
- **广播会耗费资源。** 每一个订阅者都意味着又一份需要存储、传输和处理的副本。
- **松耦合是一把双刃剑。** 发布到一个没有人读取的主题很容易，而在你修改一个事件之前看清谁依赖于它却很难。

## 解决方案

把消息发布到一个发布-订阅通道。这个通道有一个输入，以及每个订阅者一个输出。当一条消息到达时，通道把一份副本投递到每一个输出，而每一份副本都被独立地消费。一旦一个订阅者消费了它的副本，那份副本只对那个订阅者而言就消失了。

参与者有：

- **发布者**：把每一条消息发送到通道一次，然后就完成了。它不等待订阅者。
- **发布-订阅通道**（主题）：接受消息，并把它们[扇出](https://en.wikipedia.org/wiki/Fan-out_(software))到每一个当前的订阅。
- **订阅**：通道的每个订阅者一个的输出。在大多数代理中，一个订阅是一个类似队列的缓冲区，它保存那个订阅者的副本。
- **订阅者**：接收者。每一个订阅者登记兴趣，并处理它所得到的每一条消息的副本。

在实践中有两项细化很重要。第一，一个只在订阅者连接时才存在的订阅，会丢失它离开期间发送的消息；让它持续存在就是[持久订阅者](../持久订阅者/)模式。第二，一个需要更高吞吐量的订阅者可以运行好几个共享同一个订阅的实例，这让它们在那个订阅者内部成为[竞争消费者](../竞争消费者/)，同时每一个订阅者仍然得到每一条消息。以这种方式把两种通道类型结合起来，在服务之间用主题进行扇出，在一个服务内部以类似队列的方式共享，正是大多数生产系统的构建方式。

这个模式是面向对象的[观察者模式](../观察者模式/)在消息传递、分布式领域中的亲戚。观察者通知进程内的监听者，通常是同步的，并且主体持有对它们的引用。一个发布-订阅通道在发布者和订阅者之间放置了一个代理，所以它们既不共享进程，也不共享时间或引用。维基百科关于[发布-订阅模式](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern)的文章涵盖了更广泛的家族，包括基于主题的订阅和基于内容的订阅。

## 结构

```mermaid
flowchart LR
    O[Order service] -->|OrderPlaced| T((orders.events<br/>topic))
    T --> S1[(subscription: email)]
    T --> S2[(subscription: loyalty)]
    T --> S3[(subscription: analytics)]
    T --> S4[(subscription: fraud)]
    S1 --> E[Email service]
    S2 --> L1[Loyalty instance 1]
    S2 --> L2[Loyalty instance 2]
    S3 --> A[Analytics pipeline]
    S4 --> F[Fraud service]
```

订单服务把每一个 `OrderPlaced` 发布一次。主题把它复制到四个订阅中。每一个服务都按照它自己的节奏从它自己的订阅中读取，所以分析中的积压不会拖延电子邮件。积分服务在一个订阅上运行两个实例；它们争夺积分服务的副本，而作为一个整体，它们仍然恰好看到每一个订单一次。增加一个推荐服务意味着创建第五个订阅；订单服务不需要改变。

## 示例

应用代码依赖于一个小的主题抽象。每一个订阅者都为它的订阅命名，这正是让它在支持持久订阅的代理上变得持久的原因。

```typescript
interface EventEnvelope<T> {
  id: string;
  type: string;
  occurredAt: string;
  data: T;
}

interface Topic<T> {
  publish(event: EventEnvelope<T>): Promise<void>;
  subscribe(subscription: string, handler: (event: EventEnvelope<T>) => Promise<void>): Promise<() => Promise<void>>;
}

interface OrderPlaced {
  orderId: string;
  customerId: string;
  email: string;
  totalCents: number;
  currency: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}
```

发布者宣告这个事实，然后返回。它不知道电子邮件、积分或分析的存在：

```typescript
class OrderService {
  constructor(private readonly orderEvents: Topic<OrderPlaced>) {}

  async placeOrder(order: OrderPlaced): Promise<void> {
    // ...persist the order first (see the outbox note below)...
    await this.orderEvents.publish({
      id: crypto.randomUUID(),
      type: "OrderPlaced",
      occurredAt: new Date().toISOString(),
      data: order,
    });
  }
}
```

每一个订阅者登记它自己的订阅，并做它自己的工作：

```typescript
declare const orderEvents: Topic<OrderPlaced>;
declare const mailer: { sendOrderConfirmation(to: string, orderId: string): Promise<void> };
declare const loyalty: { award(customerId: string, points: number, reference: string): Promise<void> };
declare const warehouse: { record(row: Record<string, unknown>): Promise<void> };

await orderEvents.subscribe("email", async ({ data }) => {
  await mailer.sendOrderConfirmation(data.email, data.orderId);
});

await orderEvents.subscribe("loyalty", async ({ id, data }) => {
  // One point per whole dollar; the event ID makes the award idempotent.
  await loyalty.award(data.customerId, Math.floor(data.totalCents / 100), id);
});

await orderEvents.subscribe("analytics", async ({ occurredAt, data }) => {
  await warehouse.record({ orderId: data.orderId, totalCents: data.totalCents, currency: data.currency, occurredAt });
});
```

对于测试和本地开发，一个内存中的主题让语义变得具体：每个订阅一个缓冲区，每个订阅者一份副本，并且失败被隔离在引起它们的那个订阅者之内。

```typescript
class InMemoryTopic<T> implements Topic<T> {
  private readonly subscriptions = new Map<string, (event: EventEnvelope<T>) => Promise<void>>();

  async subscribe(name: string, handler: (event: EventEnvelope<T>) => Promise<void>) {
    if (this.subscriptions.has(name)) throw new Error("subscription already exists: " + name);
    this.subscriptions.set(name, handler);
    return async () => {
      this.subscriptions.delete(name);
    };
  }

  async publish(event: EventEnvelope<T>): Promise<void> {
    const deliveries = [...this.subscriptions].map(async ([name, handler]) => {
      try {
        await handler(structuredClone(event)); // each subscriber gets its own copy
      } catch (error) {
        console.error("subscriber failed", { subscription: name, eventId: event.id, error });
      }
    });
    await Promise.all(deliveries);
  }
}
```

一个真实的代理会比这个草图走得更远：它持久地存储每一个订阅的副本，重试失败的投递，并把订阅者无法处理的消息送入死信。但形状是相同的，而 `InMemoryTopic` 足以测试订单服务是否发布了正确的事件，以及每一个订阅者是否正确地做出了反应。

## 何时使用

- 发生了某件系统中好几个独立部分都关心的事情，例如订单已下达、用户已注册或价格已变化。
- 感兴趣的接收者的集合会随着时间变化，而发送者不应当随之改变。
- 接收者必须彼此隔离，不受对方的速度和失败的影响。
- 你想把同一个流同时提供给运营服务以及分析或审计，而无需单独的集成。
- 你在构建一个[事件驱动架构](../事件驱动架构/)，其中服务对[事件消息](../事件消息/)做出反应。

## 何时不使用

- 消息是一个必须执行一次的命令。使用一个[点对点通道](../点对点通道/)；把“对这笔付款进行扣款”广播给每一个监听者会导致重复的工作。
- 发送者必须为每一条消息选择确切的接收者集合。那是一个[接收者列表](../接收者列表/)。
- 发布者需要来自接收者的一个结果才能继续。发布/订阅是发后即忘的；使用一次同步调用或[请求-应答](../请求-应答/)。
- 只有一个消费者，并且永远只会有一个。一个队列在运维和推理上更简单。
- 在一个单一的进程内部，一个[观察者模式](../观察者模式/)或一个内存中的事件发射器无需代理就能完成同样的工作。
- 事件携带着大多数订阅者不应当看到的敏感数据。广播再加上“请忽略你不需要的东西”，是一个很薄弱的数据保护方案；发布更精简的事件，或者显式地进行路由。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 发布者与订阅者的数量和身份相解耦 | 在你修改一个事件之前很难知道谁依赖于它 |
| 增加新的消费者而无需修改发布者 | 每一个订阅者都会增加存储、网络和处理成本 |
| 订阅者独立地失败和扩展 | 没有端到端的确认表明有任何人对事件采取了行动 |
| 一个事件同样可以满足运营、分析和审计的用途 | 消费者看到的是最终一致的状态，这让面向用户的流程变得复杂 |
| 鼓励把业务建模为已经发生的事实 | 跨越许多订阅者的事件链可能难以追踪和调试 |

核心矛盾在于解耦与可见性之间。发布/订阅给了发布者忽视它的听众的自由，而这正是让增加消费者变得如此容易的原因。同样的自由意味着没有人拥有一个关于谁对什么做出反应的统一视图，而对一个热门事件的一次模式修改，可能会破坏那些发布者从未听说过的消费者。保持解耦，同时把可见性买回来：在基础设施代码中登记订阅，在一份目录中记录事件（AsyncAPI 是用于此目的的一种格式），为事件模式标注版本，并用关联 ID 端到端地追踪消息。

## 实现要点

- **按订阅者而不是实例来命名订阅。** 一个稳定的订阅名称让一个订阅者可以重启并从它离开的地方继续，并让好几个实例可以分担工作。
- **预期会有重复和乱序。** 大多数代理至少投递一次，并且不在分区之间保持顺序。让订阅者保持幂等，使用事件 ID 作为键（参见[幂等接收者](../幂等接收者/)）。
- **可靠地发布。** 先写入订单再发布，如果进程在两步之间死亡，就可能会丢失事件。使用一个[事务发件箱](../事务发件箱/)。
- **决定事件携带多少数据。** 薄的通知迫使订阅者回调以获取细节；胖的事件让它们可以独立行动。Martin Fowler 对事件通知与[事件携带状态转移](../事件携带状态转移/)的区分，是做出这一选择的一个很好的框架。
- **在可能的时候在代理处进行过滤。** 订阅过滤器（Amazon SNS 过滤策略、Azure Service Bus 规则、RabbitMQ 主题绑定）让订阅者不必自己丢弃消息。
- **有意识地在队列与日志之间做出选择。** 经典的主题在消费之后删除每一个订阅者的副本。诸如 Apache Kafka 之类的基于日志的系统会在一个保留期内保留消息，并让每一个消费者组追踪它自己的位置，这使得重放以及后来加入的订阅者成为可能。
- **留意订阅的积压。** 一个持久主题上的一个被遗弃的订阅会无限制地增长。对积压的时长发出告警，并在消费者退役时删除订阅。

## 已知应用

- Amazon SNS 主题，常常扇出到 Amazon SQS 队列，使每一个订阅者都得到一份持久的、被独立消费的副本。
- Azure Service Bus 的主题和订阅，带有按订阅的过滤规则。
- Google Cloud Pub/Sub 的主题和订阅。
- 由多个消费者组读取的 Apache Kafka 主题，每一个组都接收每一条记录。
- 绑定到每个订阅者一个队列的 RabbitMQ 扇出交换器和主题交换器。
- 带有持久订阅的 Jakarta Messaging `Topic` 目的地。

## 相关模式

- [点对点通道](../点对点通道/)：另一种基本的通道类型；每一条消息去往一个接收者，而不是所有接收者。
- [观察者模式](../观察者模式/)：发布-订阅的进程内、面向对象的祖先。
- [持久订阅者](../持久订阅者/)：在一个订阅者断开连接期间保留它的消息。
- [事件消息](../事件消息/)：发布/订阅通道通常承载的那种消息。
- [接收者列表](../接收者列表/)：由发送者或一个路由器显式地选择接收者，而不是由接收者进行订阅。
- [消息总线](../消息总线/)：一种由共享通道（通常是发布/订阅）构成的、让应用程序可以接入的架构。
- [事件驱动架构](../事件驱动架构/)：构建在发布事件和对事件做出反应之上的架构风格。
- [竞争消费者](../竞争消费者/)：通过在实例之间共享一个订阅者的订阅来扩展它。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 4 章“Messaging Channels”。
- Gregor Hohpe 和 Bobby Woolf，“Publish-Subscribe Channel”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/PublishSubscribeChannel.html>
- Microsoft，“Publisher-Subscriber pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Patrick Th. Eugster、Pascal A. Felber、Rachid Guerraoui 和 Anne-Marie Kermarrec，“The Many Faces of Publish/Subscribe”，*ACM Computing Surveys* 35(2)，2003 年。
- Martin Fowler，“What do you mean by 'Event-Driven'?”，martinfowler.com，2017 年。<https://martinfowler.com/articles/201701-event-driven.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 11 章“Stream Processing”比较了消息代理与日志。
- Amazon Web Services，“What is Amazon SNS?”。<https://docs.aws.amazon.com/sns/latest/dg/welcome.html>
- Google Cloud，“What is Pub/Sub?”。<https://cloud.google.com/pubsub/docs/overview>
- AsyncAPI 文档。<https://www.asyncapi.com/docs>
- Wikipedia，“Publish-subscribe pattern”。<https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
