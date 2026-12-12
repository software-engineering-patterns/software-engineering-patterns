---
title: 顺序车队
slug: 顺序车队
category: cloud
kind: pattern
summary: 严格按顺序处理相关的消息，每个组一次处理一条，同时不同的组被并行地处理。
aliases:
  - 消息会话
  - 有序消息组
  - Message Sessions
  - Ordered Message Groups
tags:
  - messaging
  - ordering
  - concurrency
  - scalability
related:
  - 竞争消费者
  - 重排序器
  - 消息序列
  - 单一更新队列
  - 幂等接收者
  - 优先级队列
  - 分片
  - 死信通道
---
# 顺序车队

## 概要

顺序车队按一个键（例如一个订单 ID）对相关的消息进行分组，并保证每一个组中的消息一次处理一条，按照它们被发送的顺序。不同的组是相互独立的，所以许多消费者可以并行地工作，而永远不会同时处理同一个组的两条消息。你在重要的地方得到了顺序，而在其他所有地方得到了扩展能力。

## 别名

消息会话（Message sessions，Azure Service Bus）、消息组（message groups，Amazon SQS FIFO 和 Apache ActiveMQ），以及排序键（ordering keys，Google Cloud Pub/Sub）。“顺序车队”这个名字来自 Microsoft BizTalk Server，在那里一个车队是一组必须被路由到同一个编排实例的相关消息。

## 意图

在每一个逻辑消息组之内保持[先进先出（FIFO）](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics))的顺序，同时让系统在各个组之间保持可水平扩展。

## 问题

一个订单管理系统从店面接收一个事件流：一个订单被创建、一行被添加、一行的数量被更改、一个折扣被应用，以及订单被提交。每一个事件都会修改订单的状态，而每一个都只有在它之前的事件之后才有意义。在“添加第 3 行”之前应用“更改第 3 行的数量”会失败；在“应用折扣”之前应用“提交”会向客户收取错误的金额。

数千个订单的事件交错地到达一个队列。只有一个消费者时，顺序显然是正确的，但一个消费者每秒处理大约 200 个事件，而黑色星期五会带来 3,000 个。使用[竞争消费者](../竞争消费者/)时，吞吐量可以扩展，但两个工作者可能会拉取同一个订单的连续事件并同时处理它们，或者第二个会先完成。团队尝试过给每一个事件添加一个版本号，并让消费者拒绝那些过早到达的事件，结果只是把顺序缺陷变成了一场重试风暴。

跨越每一个订单的全局顺序是不必要的。订单 1001 并不关心订单 1002。系统所需要的是按订单的顺序，以及硬件所允许的、跨越订单的尽可能多的并行性。

## 背景与制约因素

- **顺序通常只在一个组之内才重要。** 一个账户、一台设备、一个订单或一份文档有着它自己的历史；不相关的实体则没有。
- **吞吐量需要并行性。** 一个单一的消费者跟不上峰值负载。
- **并行的消费者会打破顺序。** 没有协调，竞争消费者会对同一个实体的消息重新排序。
- **每个组的吞吐量是有上限的。** 顺序处理意味着一个组最快只能一次处理一条消息。
- **一条坏消息会阻塞它的组。** 如果一条消息持续失败，那个组中排在它后面的所有东西都要等待；这就是[队头阻塞](https://en.wikipedia.org/wiki/Head-of-line_blocking)。
- **组的大小是不均匀的。** 少数几个非常繁忙的组可能会占据一个消费者，而其他消费者则闲置着。

## 解决方案

给每一条消息一个标识它的组的类别键，并确保在任何时刻，最多只有一个消费者持有处理每一个组的权利。在一个组之内，消费者严格按到达顺序处理消息，并且在当前消息完成之前不会获取下一条消息。在各个组之间，消费者并行地工作。

有两种常见的方式来强制执行这一点：

- **由代理管理的组（会话）。** 代理自己跟踪组。一个消费者请求“下一个可用的组”，得到一个对它的独占的、有时限的锁，并按顺序读取那个组的消息。当这个组空闲或者消费者释放了它时，另一个消费者可以获取它。Azure Service Bus 会话、Amazon SQS FIFO 消息组以及 Google Cloud Pub/Sub 排序键都是以这种方式工作的。
- **基于分区的分配。** 生产者把键哈希到固定数量的分区之一，每一个分区是一个有序的日志，而每一个分区在同一时刻被分配给恰好一个消费者。Apache Kafka 和 Azure Event Hubs 是以这种方式工作的。顺序按分区成立，因此也按键成立，但哈希到同一个分区的不相关的键也会相互等待。

参与者有：

- **生产者**：在每一条消息上设置类别键，例如订单 ID。
- **代理或分区日志**：在每一个组之内保持顺序，并在同一时刻向一个消费者授予独占的访问权。
- **消费者**：获取一个组，逐一处理它的消息，结算每一条消息（完成或失败），并续期或释放锁。
- **毒消息处理**：决定一条持续失败的消息会发生什么，因为它会阻塞它所在组的其余部分。

## 结构

```mermaid
flowchart LR
    P[Storefront] -->|key = orderId| Q[[Queue with groups]]
    Q -->|group 1001: lock| C1[Consumer 1]
    Q -->|group 1002: lock| C2[Consumer 2]
    Q -->|group 1003: lock| C2
    Q -->|group 1004: lock| C3[Consumer 3]
    C1 -->|in order| S[(Order state)]
    C2 -->|in order| S
    C3 -->|in order| S
```

许多订单的消息在一个队列中交错排列。代理在同一时刻把每一个组交给一个单一的消费者。消费者 2 持有两个组，并按顺序处理每一个组，可能在它们之间交替进行，而消费者 1 和 3 并行地处理其他的组。如果消费者 1 崩溃了，它对组 1001 的锁会过期，而另一个消费者会从第一条未结算的消息处恢复那个组。

## 示例

这个 TypeScript 工作者通过一个会话风格的代理接口处理订单事件，类似于 Service Bus 和其他代理所暴露的接口。每一个工作者并发地处理好几个会话，但每个会话在同一时刻永远不会超过一条消息。

```typescript
type OrderEvent =
  | { type: "OrderCreated"; orderId: string; customerId: string }
  | { type: "LineAdded"; orderId: string; lineId: string; sku: string; quantity: number; unitPriceCents: number }
  | { type: "QuantityChanged"; orderId: string; lineId: string; quantity: number }
  | { type: "DiscountApplied"; orderId: string; percent: number }
  | { type: "OrderSubmitted"; orderId: string };

interface SessionMessage<T> { messageId: string; sequenceNumber: bigint; deliveryCount: number; body: T }

interface SessionReceiver<T> {
  readonly sessionId: string;
  receive(maxWaitMs: number): Promise<SessionMessage<T> | undefined>; // next message in this session, in order
  complete(message: SessionMessage<T>): Promise<void>;
  abandon(message: SessionMessage<T>): Promise<void>;       // stays at the head of the session
  deadLetter(message: SessionMessage<T>, reason: string): Promise<void>;
  close(): Promise<void>;                                   // releases the session lock
}

interface SessionBroker<T> {
  acceptNextSession(maxWaitMs: number): Promise<SessionReceiver<T> | undefined>;
  send(sessionId: string, body: T): Promise<void>;
}

export class ConvoyWorker {
  constructor(
    private readonly broker: SessionBroker<OrderEvent>,
    private readonly handle: (event: OrderEvent) => Promise<void>,
    private readonly maxConcurrentSessions = 8,
    private readonly maxDeliveries = 5,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const loops = Array.from({ length: this.maxConcurrentSessions }, () => this.sessionLoop(signal));
    await Promise.all(loops);
  }

  private async sessionLoop(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const session = await this.broker.acceptNextSession(5_000);
      if (!session) continue; // no idle sessions with messages right now
      try {
        await this.drain(session, signal);
      } finally {
        await session.close();
      }
    }
  }

  private async drain(session: SessionReceiver<OrderEvent>, signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const message = await session.receive(1_000);
      if (!message) return; // session idle: release it so others can be served

      try {
        await this.handle(message.body); // strictly one at a time within this session
        await session.complete(message);
      } catch (error) {
        if (message.deliveryCount >= this.maxDeliveries) {
          // Park the poison message so the rest of this order can move on.
          await session.deadLetter(message, String(error));
          continue;
        }
        await session.abandon(message);
        return; // back off: release the session and let the lock time pass
      }
    }
  }
}
```

生产者只需要设置键。处理器可以假定一个订单的事件是按顺序到达的，这让它保持简单：

```typescript
interface OrderState { customerId: string; lines: Map<string, { quantity: number; unitPriceCents: number }>; discountPercent: number; submitted: boolean }

declare const orders: { load(id: string): Promise<OrderState | undefined>; save(id: string, s: OrderState): Promise<void> };
declare const broker: SessionBroker<OrderEvent>;
declare function chargeCustomer(customerId: string, cents: number, idempotencyKey: string): Promise<void>;

export async function publish(event: OrderEvent): Promise<void> {
  await broker.send(event.orderId, event); // the order ID is the convoy key
}

async function applyOrderEvent(event: OrderEvent): Promise<void> {
  if (event.type === "OrderCreated") {
    await orders.save(event.orderId, { customerId: event.customerId, lines: new Map(), discountPercent: 0, submitted: false });
    return;
  }
  const order = await orders.load(event.orderId);
  if (!order) throw new Error(`Order ${event.orderId} not found`); // cannot happen if order is preserved

  switch (event.type) {
    case "LineAdded":
      order.lines.set(event.lineId, { quantity: event.quantity, unitPriceCents: event.unitPriceCents });
      break;
    case "QuantityChanged": {
      const line = order.lines.get(event.lineId);
      if (!line) throw new Error(`Line ${event.lineId} missing on order ${event.orderId}`);
      line.quantity = event.quantity;
      break;
    }
    case "DiscountApplied":
      order.discountPercent = event.percent;
      break;
    case "OrderSubmitted": {
      if (order.submitted) return; // redelivery after a crash: already done
      const subtotal = [...order.lines.values()].reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
      const total = Math.round(subtotal * (1 - order.discountPercent / 100));
      await chargeCustomer(order.customerId, total, `submit:${event.orderId}`);
      order.submitted = true;
      break;
    }
  }
  await orders.save(event.orderId, order);
}

const worker = new ConvoyWorker(broker, applyOrderEvent, 16);
const controller = new AbortController();
void worker.run(controller.signal);
```

注意处理器中不包含的东西：没有版本检查，没有“事件到达过早”的重试，也没有对订单记录的加锁。车队给了它对每一个订单的独占的、有序的访问权。它仍然必须是幂等的，因为在处理一条消息与完成它之间的一次崩溃会导致重新投递，这就是为什么扣款携带了一个幂等键，而提交步骤会检查 `submitted` 标志。

## 何时使用

- 消息描述的是对一个实体的变更，而乱序地应用它们会损坏那个实体的状态。
- 顺序在每一个实体或组之内很重要，但在组之间并不重要。
- 你需要超过一个单一消费者所能提供的吞吐量，并且在任何时候都有许多活跃的组。
- 你的代理支持会话、消息组、排序键或者带键的分区。
- 你希望通过让消息层授予独占的访问权，来避免对每一个实体使用分布式锁。

## 何时不使用

- 消息是相互独立的，可以以任何顺序被处理。普通的[竞争消费者](../竞争消费者/)能以更少的机制提供更高的吞吐量。
- 你需要所有消息之间的全序。那需要一个单一的顺序消费者，例如一个[单一更新队列](../单一更新队列/)，并接受它的吞吐量限制。
- 消息从生产者本身那里就是乱序到达的。代理只能保持它所收到的顺序；先使用一个[重排序器](../重排序器/)来恢复顺序。
- 少数几个键承载了大部分的流量。一个单一的热组被限制为一次一条的吞吐量，而无论多少消费者都无济于事。
- 紧急的消息必须超过例行的消息。那是一个[优先级队列](../优先级队列/)的工作，它在设计上就会重新排序。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需应用层面的锁就能获得正确的每组顺序 | 每个组的吞吐量被限制为一次一条消息 |
| 通过添加消费者在各个组之间扩展 | 一条失败的消息会阻塞它所在组中之后的每一条消息 |
| 处理器变得更简单：没有过早到达或版本冲突的逻辑 | 热键会造成拖后腿的组，并主导延迟 |
| 代理的锁和锁超时会处理消费者的崩溃 | 需要并非每一个队列都具备的代理功能 |
| 为容量规划提供了一个清晰的并行单元 | 选择键是一个之后很难改变的设计决策 |

核心矛盾在于顺序与吞吐量之间。键越细，你得到的并行性就越多，但顺序保证就越弱：按订单 ID 作为键，会让一个订单之内的事件有序，但不会让来自同一位客户的两个订单之间有序。键越粗，顺序就越强，而在一个单一的锁后面排队的流量就越多。挑选你的业务逻辑所依赖的内部顺序的那个最小的组，度量最繁忙的键，并让每条消息的处理时间保持很短，因为在一个车队中，那个时间直接决定了每一个组的速度上限。

## 实现要点

- **根据不变量选择键。** 问一问哪些消息在被重新排序时会损坏状态。那个集合定义了组；任何更大的东西都会浪费并行性。
- **显式地处理毒消息。** 决定一条反复失败的消息是被送入死信，使它的组可以继续前进（就像示例中那样），还是因为之后的消息依赖于它而把整个组搁置起来。对于财务账本，搁置这个组通常更安全。参见[死信通道](../死信通道/)。
- **让处理器保持幂等。** 会话保证的是顺序和独占性，而不是恰好一次的投递。一个锁可能会在一个缓慢的处理器仍在运行时过期，而下一个消费者会再次看到同一条消息。参见[幂等接收者](../幂等接收者/)。
- **为最慢的消息续期锁或确定锁的时长。** 如果处理可能会超过会话锁的持续时间，就续期锁，否则代理会在中途把这个组交给别人。
- **释放空闲的组。** 一个持有一个没有消息的会话的消费者会让其他组得不到那个消费者的槽位。示例会在一次接收超时之后立即返回。
- **在重新平衡期间要当心基于分区的车队。** 当分区在消费者之间移动时，进行中的工作可能会被处理两次。只在处理之后才提交偏移量。
- **在失败之下测试顺序。** 在处理与完成之间注入崩溃，并断言每一个实体的最终状态与它的事件的一次顺序重放相匹配。

## 已知应用

- Azure Service Bus 消息会话，Azure 架构中心把它作为这个模式的参考实现。
- Amazon SQS FIFO 队列，在其中共享一个消息组 ID 的消息会按顺序投递，并且一次处理一个组。
- Google Cloud Pub/Sub 排序键，它会按照消息被发布的顺序投递有着同一个键的消息。
- Apache Kafka，在其中有着同一个键的记录会去往同一个分区，而每一个分区由一个消费者组中的一个成员消费。
- Microsoft BizTalk Server 顺序车队，它把相关的消息关联到一个单一的编排实例，并按顺序处理它们。

## 相关模式

- [竞争消费者](../竞争消费者/)：扩展消费但放弃了顺序；顺序车队在它之上恢复了按组的顺序。
- [重排序器](../重排序器/)：对乱序到达的消息重新排序；一个车队保持的是已经存在的顺序。
- [消息序列](../消息序列/)：为一条大的逻辑消息的各个部分编号；一个车队对关于一个实体的一系列单独的消息进行排序。
- [单一更新队列](../单一更新队列/)：一个线程按顺序应用所有的更新；一个车队是同一个思想按组的应用。
- [幂等接收者](../幂等接收者/)：让重新投递变得无害，而有序的处理仍然需要这一点。
- [优先级队列](../优先级队列/)：按紧急程度重新排序，这与一个组之内的车队顺序相冲突。
- [分片](../分片/)：以与一个车队对消息进行分区同样的方式按键对数据进行分区，而两者常常共享同一个键。
- [死信通道](../死信通道/)：毒消息的去处，使它们的组可以继续前进。

## 参考文献与延伸阅读

- Microsoft，“Sequential Convoy pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Microsoft，“Message sessions”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- Microsoft，“Sequential Convoys”，BizTalk Server 文档。<https://learn.microsoft.com/en-us/biztalk/core/sequential-convoys>
- Amazon Web Services，“Using the message group ID with Amazon SQS FIFO Queues”，Amazon SQS 开发人员指南。<https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/using-messagegroupid-property.html>
- Google Cloud，“Order messages”，Pub/Sub 文档。<https://cloud.google.com/pubsub/docs/ordering>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。参见“Competing Consumers”和“Resequencer”。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/Resequencer.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 11 章讨论了分区日志中的顺序。<https://dataintensive.net/>
- Apache Kafka 文档。<https://kafka.apache.org/documentation/>
