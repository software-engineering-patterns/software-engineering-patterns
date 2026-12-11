---
title: 可靠投递
slug: 可靠投递
category: enterprise-integration
kind: pattern
summary: 在每一跳上持久化每一条消息，直到下一跳安全地存储了它为止，使沿途任何地方的一次崩溃或重启都无法丢失它。
aliases:
  - 可靠消息传递
  - 持久化消息传递
  - 持久消息传递
  - 存储转发
  - Reliable messaging
  - Persistent messaging
  - Durable messaging
  - Store and forward
tags:
  - messaging
  - reliability
  - durability
  - integration
related:
  - 事务发件箱
  - 事务性客户端
  - 幂等接收者
  - 持久订阅者
  - 死信通道
  - 消息存储
  - 消息传递
  - 重试
---
# 可靠投递

## 概要

可靠投递让消息系统在确认收到每一条消息之前先把它写入持久存储，并把它一直保留在那里，直到下一跳确认它也已经存储或处理了这条消息。如果发送者、代理或接收者崩溃了，消息仍然在某处的磁盘上，而投递会在重启之后继续进行。代价是延迟、磁盘，以及几乎可以肯定会有一些消息被投递不止一次。

## 别名

可靠消息传递、持久化消息传递、持久消息传递。其底层技术是[存储转发](https://en.wikipedia.org/wiki/Store_and_forward)。JMS 称之为 `PERSISTENT` 投递模式。

## 意图

确保一旦一个发送者把一条消息交给了消息系统，这条消息就能在进程崩溃、代理重启和网络分区中幸存下来，并最终被投递给它的接收者。

## 问题

一家网上商店的订单服务把 `OrderPlaced` 发布到一个队列。履约服务消费它并预留库存；计费服务消费它的一份副本并进行扣款。默认情况下，许多代理把排队中的消息保存在内存中，因为内存很快。

在一个繁忙的星期五，代理主机为了打一个紧急的内核补丁而被重启。一千二百条 `OrderPlaced` 消息正待在内存中。它们消失了。客户收到了订单确认邮件，但他们的订单永远不会发货，他们的卡也永远不会被扣款。直到客户打来电话之前，没有人注意到。

同样的丢失也可能发生在其他跳上。订单服务可能在提交订单之后、代理接受消息之前崩溃。履约服务可能从队列中取下一条消息，立即确认它，然后在预留库存之前崩溃。每一跳都是一条消息只存在于一处易失性内存中的地方，而每一处都是丢失它的一个机会。

## 背景与制约因素

- **消息传递是异步的。** 发送者在接收者采取行动之前就继续前进了，所以除非有某样东西追踪它，否则发送者无法注意到一次丢失并在稍后重新发送。
- **进程和机器会失败。** 在规模化的场景中，崩溃、重启、部署和断电都是家常便饭，而不是例外。
- **持久性耗费时间。** 写入磁盘并等待一次 fsync，或者等待副本确认，会给每一条消息增加几毫秒。
- **持久性耗费空间。** 如果一个接收者停机数小时，给它的消息就会在磁盘上积累，而你必须为积压规划容量。
- **在一般情况下，跨越网络的恰好一次投递是无法实现的。** 正如[两将军问题](https://en.wikipedia.org/wiki/Two_Generals%27_Problem)所表明的，一个没有收到回音的发送者无法知道消息是否已经到达。因此，避免丢失就意味着要接受重复。
- **有些消息丢了也无妨。** 一个一秒钟之后就会被下一个替换的股票行情更新，不值得付出这样的代价。

## 解决方案

让每一跳都在确认一条消息之前持久地存储它，并只在下一跳依次确认之后才删除它。保管链永远不会中断：在每一个时刻，至少有一个持久存储持有这条消息。

参与者有：

- **发送者**：创建消息的应用程序。在消息系统确认消息已被存储之前，它绝不能认为消息已经发送。
- **发送方存储**：在发送者的机器上，或者在今天更常见的情况下，是发送者自己数据库中的一个数据表（[事务发件箱](../事务发件箱/)），使业务变化和消息被原子性地记录下来。
- **带有持久通道的代理**：在向发送者确认之前，把每一条消息写入一个持久的日志或队列，并常常进行复制。持久队列、持久消息和发布者确认（或生产者确认）一起提供了这一点。
- **接收者**：只在它完成了对一条消息的处理之后，或者在把它记录到它自己的持久存储中之后，才确认这条消息。在此之前，代理会保留它，并在一次崩溃之后重新投递它。
- **重复处理**：因为一次丢失的确认会导致一次重新投递，所以接收者必须是一个[幂等接收者](../幂等接收者/)。

这个模式所保证的是“至少一次”，而不是“恰好一次”。在某些产品中看起来是恰好一次的投递，其实是至少一次投递再加上基于一个消息标识符的去重，这是同一个思想被移入了基础设施之中。

可靠投递关乎消息在失败中幸存。[持久订阅者](../持久订阅者/)是一个不同的关注点：它确保一个发布-订阅的订阅者不会错过在它断开连接期间发布的消息。在主题上你通常两者都需要：持久订阅上的持久化消息。

## 结构

```mermaid
sequenceDiagram
    participant S as Order service
    participant DB as Orders DB (outbox)
    participant R as Relay
    participant B as Broker (durable queue)
    participant F as Fulfillment
    S->>DB: commit order + outbox row (one transaction)
    R->>DB: read unsent rows
    R->>B: publish persistent message
    B->>B: write to disk and replicas
    B-->>R: publisher confirm
    R->>DB: mark row sent
    B->>F: deliver
    F->>F: reserve stock (idempotent)
    F-->>B: ack
    B->>B: delete message
```

订单及其传出的消息被一起提交。一个中继把未发送的数据行作为持久化消息发布出去，并只在代理确认消息已被安全存储之后才把它们标记为已发送。代理把消息投递给履约服务，并只在履约服务确认之后才删除它。在任何一步发生的一次崩溃都会把消息留在一个持久存储中，并从那里重新发送它。在“代理已确认”与“数据行已标记为已发送”之间发生的一次崩溃，会导致中继再次发布这条消息，这就是为什么履约服务必须能容忍重复。

## 示例

这个中继清空一个发件箱数据表，并在代理确认的情况下进行发布。它处理了发送方的三种失败情况：代理拒绝了消息，确认始终没有到来，或者中继在一个批次的中途崩溃。

```typescript
interface OutboxRow {
  id: string;            // also used as the message id for deduplication
  destination: string;
  payload: string;
  createdAt: Date;
  attempts: number;
}

interface OutboxStore {
  claimUnsent(limit: number, leaseMs: number): Promise<OutboxRow[]>;
  markSent(id: string): Promise<void>;
  recordFailure(id: string, error: string): Promise<void>;
}

interface ConfirmingPublisher {
  // Resolves only after the broker has durably stored the message (publisher confirm / acks=all).
  publishPersistent(
    destination: string,
    body: string,
    options: { messageId: string; timeoutMs: number },
  ): Promise<void>;
}

export class OutboxRelay {
  constructor(
    private readonly outbox: OutboxStore,
    private readonly publisher: ConfirmingPublisher,
    private readonly options = { batchSize: 100, leaseMs: 30_000, confirmTimeoutMs: 5_000, idleMs: 250 },
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const rows = await this.outbox.claimUnsent(this.options.batchSize, this.options.leaseMs);
      if (rows.length === 0) {
        await new Promise((resolve) => setTimeout(resolve, this.options.idleMs));
        continue;
      }
      const results = await Promise.allSettled(rows.map((row) => this.publishOne(row)));
      results.forEach((result, i) => {
        if (result.status === "rejected") console.warn(`outbox ${rows[i].id} not sent: ${String(result.reason)}`);
      });
    }
  }

  private async publishOne(row: OutboxRow): Promise<void> {
    try {
      await this.publisher.publishPersistent(row.destination, row.payload, {
        messageId: row.id,
        timeoutMs: this.options.confirmTimeoutMs,
      });
    } catch (error) {
      // Unconfirmed: it may or may not be stored. Leave the row unsent and try again later.
      await this.outbox.recordFailure(row.id, String(error));
      throw error;
    }
    // Crash here, and the next claim republishes: receivers dedupe on messageId.
    await this.outbox.markSent(row.id);
  }
}
```

应用程序在一个数据库事务中写入订单和发件箱数据行，所以当且仅当订单存在时，消息才存在。

```typescript
interface Tx {
  query(sql: string, params: unknown[]): Promise<{ rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface PlaceOrder {
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function placeOrder(db: Database, command: PlaceOrder): Promise<string> {
  const orderId = crypto.randomUUID();
  const totalCents = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  await db.transaction(async (tx) => {
    await tx.query(
      "insert into orders (id, customer_id, total_cents, status) values ($1, $2, $3, 'placed')",
      [orderId, command.customerId, totalCents],
    );
    await tx.query(
      "insert into outbox (id, destination, payload, created_at, attempts) values ($1, $2, $3, now(), 0)",
      [crypto.randomUUID(), "orders.placed", JSON.stringify({ orderId, ...command, totalCents })],
    );
  });
  return orderId;
}
```

在接收方，履约服务只在它的工作提交之后才进行确认，并在与库存预留相同的事务中记录已处理的消息标识符，使一次重新投递变成一个空操作。

```typescript
interface Delivered { messageId: string; body: string }
interface Ackable {
  ack(message: Delivered): Promise<void>;
  nack(message: Delivered): Promise<void>;
}

export async function onOrderPlaced(db: Database, channel: Ackable, message: Delivered): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const inserted = await tx.query(
        "insert into processed_messages (message_id) values ($1) on conflict do nothing",
        [message.messageId],
      );
      if (inserted.rowCount === 0) return; // duplicate delivery: already handled
      const order = JSON.parse(message.body) as { orderId: string; lines: { sku: string; quantity: number }[] };
      for (const line of order.lines) {
        await tx.query(
          "insert into reservations (order_id, sku, quantity) values ($1, $2, $3) on conflict (order_id, sku) do nothing",
          [order.orderId, line.sku, line.quantity],
        );
      }
    });
    await channel.ack(message); // only now may the broker forget the message
  } catch (error) {
    await channel.nack(message);
    throw error;
  }
}
```

在基础设施一方，队列必须被声明为持久的，消息必须作为持久化消息发布，而代理应当复制它们。在 RabbitMQ 中，这意味着持久的仲裁队列、持久化投递模式以及发布者确认。在 Apache Kafka 中，这意味着至少为三的复制因子、生产者上的 `acks=all`，以及一个合理的 `min.insync.replicas`。

## 何时使用

- 丢失一条消息意味着丢失金钱、一个订单、一份法律记录或者一位客户的信任。
- 发送者和接收者运行在会例行重启的基础设施上：容器、自动扩缩的主机、滚动部署。
- 接收者可能长时间离线，并且必须在它们回来时赶上进度。
- 你用消息在服务之间协调一个业务流程，就像在一个[Saga 模式](../saga-模式/)中那样，在那里一个丢失的步骤会让流程卡在半途。
- 你需要一份审计轨迹，表明每一个业务事件都到达了它的消费者。

## 何时不使用

- 对于遥测、指标或在线状态更新，在那里下一条消息会取代上一条，而偶尔的丢失是无害的。
- 当端到端的延迟比完整性更重要时，例如实时游戏状态或实时视频信令。
- 当接收者无法被做成幂等的，而重复会比丢失更糟糕时。先解决幂等性；这个模式迟早会保证出现重复。
- 当一个能立即向用户返回错误的同步请求更简单并且可以接受时。一次用户可以重试的失败的表单提交，可能胜过一条精心设计的投递流水线。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消息能在崩溃、重启和故障转移中幸存 | 每一条消息都要付出磁盘写入、复制以及更高的延迟 |
| 接收者可以离线而不丢失数据 | 积压会消耗存储，必须为最长的停机时间确定容量 |
| 让异步工作流程变得值得信赖 | 投递变成了至少一次，所以每一个接收者都需要重复处理 |
| 把发送者的可用性与接收者的可用性解耦 | 更多的活动部件：需要运维的发件箱中继、确认、持久存储 |
| 与死信配合，可以为每一条消息负责到底 | 毒消息也会被保留，需要一项死信策略 |

核心矛盾在于完整性与代价之间。你增加的每一项保证（每条消息一次 fsync、同步复制、发件箱数据表、确认）都换来了对另一种失败模式的抵抗力，同时向你收取延迟和运维上的费用。按通道来做决定。代表金钱或承诺的业务事件值得拥有完整的链条。运维上的闲聊则不然。一旦你选择了可靠投递，就要诚实地接受它的后果：为重复而设计每一个接收者，而不是通过越来越多的协调去追逐恰好一次的投递。

## 实现要点

- **检查每一跳。** 如果消息以非持久化的方式发布，或者消费者使用自动确认，一个持久队列也帮不上忙。可靠性只和最薄弱的那一跳一样强。
- **使用确认。** 如果没有发布者确认或生产者确认，代理在刚刚接受一条消息之后发生的一次崩溃仍然可能丢失它。
- **在可能的地方避免分布式事务。** 在你的数据库与代理之间进行[两阶段提交](https://en.wikipedia.org/wiki/Two-phase_commit_protocol)在纸面上可行，但它很慢，在现代代理中支持得很差，并且很脆弱。一个发件箱通过一个本地事务实现了原子性。关于经典的事务性替代方案，参见[事务性客户端](../事务性客户端/)。
- **基于一个稳定的标识符去重。** 在消息被创建时生成一次消息标识符，并在重试和中继中保持它不变。
- **规划积压容量。** 按照你打算挺过的最长的接收者停机时间来确定磁盘和保留期的大小，并在它被填满之前很早就发出告警。
- **限制重试。** 把可靠投递与一个[死信通道](../死信通道/)配对，使一条永远无法被处理的消息不会被永远重新投递下去。
- **用混沌进行测试。** 在一次负载测试期间，在随机的时间点杀死代理、中继和消费者，然后进行对账：每一个订单都必须恰好有一个预留。

## 已知应用

- JMS（现在的 Jakarta Messaging）定义了 `PERSISTENT` 和 `NON_PERSISTENT` 投递模式，并以持久化为默认值。
- RabbitMQ 提供了持久队列、持久化消息、用 Raft 复制的仲裁队列以及发布者确认；它的可靠性指南描述了如何把它们结合起来。
- Apache Kafka 把每一条记录存储在一个复制的、持久的日志中；生产者设置 `acks=all`，以等待所有同步副本都拥有它。
- Azure Service Bus 持久地存储消息，并提供 peek-lock 接收，在这种方式下只有当接收者完成一条消息时它才会被移除，此外还提供基于消息标识符的重复检测。
- Amazon SQS 在多台服务器上冗余地存储消息，并会重新投递一条可见性超时到期却未被删除的消息。

## 相关模式

- [事务发件箱](../事务发件箱/)：让发送者这一跳变得持久、并与其业务数据保持原子性的常用方式。
- [事务性客户端](../事务性客户端/)：经典的替代方案，在那里发送和接收加入一个事务。
- [幂等接收者](../幂等接收者/)：必需的搭档，因为可靠投递意味着至少一次投递。
- [持久订阅者](../持久订阅者/)：在订阅者离线时保持一个订阅存活；与消息持久化相互补充。
- [死信通道](../死信通道/)：当受保证的消息根本无法被投递时去往的地方。
- [消息存储](../消息存储/)：为审计和重放保留一份超出队列自身保留期的持久副本。
- [消息传递](../消息传递/)：这个模式让其变得可靠的集成风格。
- [重试](../重试/)：重新发送未被确认的消息的发送方机制。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Guaranteed Delivery”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/GuaranteedMessaging.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 11 章“Stream Processing”。<https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/>
- Chris Richardson，“Pattern: Transactional outbox”，microservices.io。<https://microservices.io/patterns/data/transactional-outbox.html>
- RabbitMQ 文档，“Reliability Guide”。<https://www.rabbitmq.com/docs/reliability>
- RabbitMQ 文档，“Consumer Acknowledgements and Publisher Confirms”。<https://www.rabbitmq.com/docs/confirms>
- Apache Kafka 文档，“Message Delivery Semantics”。<https://kafka.apache.org/documentation/#semantics>
- Microsoft，“Duplicate detection”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Oracle，`javax.jms.DeliveryMode`，Java EE 7 API 文档。<https://docs.oracle.com/javaee/7/api/javax/jms/DeliveryMode.html>
- Wikipedia，“Reliable messaging”。<https://en.wikipedia.org/wiki/Reliable_messaging>
