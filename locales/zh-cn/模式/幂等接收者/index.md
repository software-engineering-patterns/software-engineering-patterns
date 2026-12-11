---
title: 幂等接收者
slug: 幂等接收者
category: enterprise-integration
kind: pattern
summary: 设计一个消息接收者，使把同一条消息处理两次与只处理一次具有相同的效果。
aliases:
  - 幂等消费者
  - 去重消费者
  - Idempotent Consumer
  - Deduplicating consumer
tags:
  - messaging
  - idempotence
  - reliability
  - integration
related:
  - 幂等键
  - 可靠投递
  - 死信通道
  - 竞争消费者
  - 事务性客户端
  - 关联标识符
  - 重试
  - 消息存储
---
# 幂等接收者

## 概要

幂等接收者是一个可以安全地不止一次接收同一条消息的消息消费者。它要么识别并丢弃重复的消息，要么处理那些其含义使重复变得无害的消息。因为几乎每一个实际的消息系统都是“至少一次”投递的，所以这是接收者在让可靠的消息传递变得正确的这笔交易中所承担的那一半。

## 别名

幂等消费者（Idempotent Consumer，Chris Richardson 在 microservices.io 上使用的名称，也是 Apache Camel 使用的名称）。有些团队把这种机制称为去重消费者或者“收件箱”。

## 意图

让处理一条消息的效果与那条消息到达了多少次无关，使消息系统和发送者在不确定一条消息是否送达时可以自由地重新投递。

## 问题

设想一个计费服务，它从一个队列中消费 `PaymentCaptured` 消息，并为客户的账户余额入账。消费者读取一条消息，在它的数据库中更新余额，然后向代理确认这条消息。有一天，消费者进程在数据库提交与确认之间被一次部署杀死了。代理从未听到确认，所以在可见性超时之后，它把这条消息交给了另一个消费者实例。账户被入账了两次。

这里没有任何东西是代理的缺陷。代理无法知道一个沉默了的消费者是否已经完成了工作，所以它做了唯一安全的事情，再投递一次。发送者面临着同样的不确定性：一个在等待发布确认时超时的生产者通常会重新发送，而如果第一次发布实际上已经成功了，队列中现在就有了两份副本。网络中的重试、从一个[死信通道](../死信通道/)进行的重新驱动，以及一次中断之后的重放，也都会产生重复。

你无法通过让投递在端到端上做到“恰好一次”来解决这个问题。这是[两将军问题](https://en.wikipedia.org/wiki/Two_Generals%27_Problem)的一个版本：在一条不可靠的链路上，发送者和接收者永远无法确定双方都同意一条消息已经被处理了。你能做的是在副作用发生的地方让重复变得无害。

## 背景与制约因素

- **至少一次是常态。** 大多数代理（Amazon SQS 标准队列、RabbitMQ、Kafka 消费者组、窥视锁定模式下的 Azure Service Bus）都会重新投递未确认的消息。丢失一条消息通常比看到它两次更糟糕，所以系统被调校为倾向于重复。
- **确认和副作用是分开的步骤。** 无论你选择什么顺序，在它们之间的一次崩溃都会让其中一侧过时。
- **有些操作天然就是幂等的。** “把收货地址设置为 X”可以安全地运行两次；“给余额加上 50 美元”则不行。
- **记忆需要消耗存储。** 永远追踪每一个已处理的消息 ID 代价高昂；忘记得太早则会让迟到的重复溜过去。
- **并发让检查变得复杂。** 在[竞争消费者](../竞争消费者/)中，两个实例可能在同一时刻收到同一条消息，所以“先检查再行动”需要一个原子的守卫。
- **接收者常常不只是写入它自己的数据库。** 对外部系统的调用、电子邮件以及传出的消息都是一个本地事务无法回滚的副作用。

## 解决方案

给每一条消息一个稳定的身份，并让接收者对一个给定身份的处理在效果上最多只发生一次。有两种大的途径可以做到这一点，而 Hohpe 和 Woolf 把两者都列了出来。

1. **显式去重。** 接收者保存一份它已经处理过的消息标识符的记录。在消息到达时，它检查这份记录；如果 ID 已经存在，它就确认这条消息，然后什么也不做。如果不存在，它就处理这条消息，并在与业务变化相同的原子工作单元中记录这个 ID。
2. **幂等的消息语义。** 把消息设计成重复是无害的：发送绝对值（“余额现在是 150”）或者带有守卫条件的状态转换（“如果发票 77 处于未结状态，就把它标记为已付款”），而不是增量（“加上 50”）。版本号和条件更新也属于这一类。

在实践中，你会把两者混合使用。在领域允许的地方，语义上的幂等性更廉价，也更健壮；显式去重则覆盖其余的情况。

参与者有：

- **发送者**：分配一个唯一的、稳定的消息 ID，理想情况下是从业务事件派生出来的（例如支付 ID），使一次重新发送携带的是同一个 ID。
- **通道**：至少一次地投递，并且可能会重新排序或重复。
- **幂等接收者**：用重复检查包裹业务处理器。
- **已处理消息存储**：一张表、一个键值存储，或者一份已处理 ID 的日志，其保留期限比最长的、合理的重新投递时间窗口更长。
- **业务处理器**：执行副作用的代码，并不知道重复的存在。

关键的设计规则是原子性。记录“我处理了消息 M”和应用 M 的效果必须一起提交。如果它们分开提交，在它们之间的一次崩溃就会重新造成原来的问题。

## 结构

```mermaid
sequenceDiagram
    participant B as Broker
    participant R as Idempotent receiver
    participant S as Processed-message store
    participant H as Business handler
    B->>R: deliver message (id = m-42)
    R->>S: begin transaction; insert m-42
    alt id not seen before
        R->>H: handle(message)
        H-->>R: done
        R->>S: commit
        R->>B: acknowledge
    else id already present (unique violation)
        R->>S: rollback
        R->>B: acknowledge (duplicate, no effect)
    end
```

接收者打开一个数据库事务，尝试把消息 ID 插入一张带有唯一约束的表中，并在同一个事务中运行业务逻辑。一条重复的消息会使插入失败，所以接收者回滚，并在没有副作用的情况下进行确认。同一条消息的两份并发副本会在唯一约束上竞争，而只有一份能够胜出。确认放在最后，在提交之后，所以在它之前的一次崩溃会导致一次重新投递，而存储会拒绝它。

## 示例

下面的计费服务消费 `PaymentCaptured` 消息。它把已处理的 ID 存储在一张以 `(consumer, message_id)` 为主键的 `processed_messages` 表中，就在为余额入账的同一个事务之内。数据库客户端是一个薄接口，使示例不依赖于一个特定的驱动程序。

```typescript
interface Tx {
  query<T = unknown>(sql: string, params: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface InboundMessage<T> {
  id: string;          // stable ID set by the sender
  type: string;
  body: T;
  ack(): Promise<void>;
  nack(): Promise<void>;
}

interface PaymentCaptured {
  paymentId: string;
  accountId: string;
  amountCents: number;
  currency: string;
}

type Handler<T> = (tx: Tx, message: InboundMessage<T>) => Promise<void>;

export class IdempotentReceiver<T> {
  constructor(
    private readonly db: Database,
    private readonly consumerName: string,
    private readonly handler: Handler<T>,
    private readonly log: (event: string, data: Record<string, unknown>) => void = () => {},
  ) {}

  async receive(message: InboundMessage<T>): Promise<void> {
    try {
      const processed = await this.db.transaction(async (tx) => {
        const insert = await tx.query(
          `INSERT INTO processed_messages (consumer, message_id, processed_at)
           VALUES ($1, $2, now())
           ON CONFLICT (consumer, message_id) DO NOTHING`,
          [this.consumerName, message.id],
        );
        if (insert.rowCount === 0) return false; // already handled
        await this.handler(tx, message);
        return true;
      });
      if (!processed) this.log("duplicate-discarded", { id: message.id, type: message.type });
      await message.ack();
    } catch (error) {
      // Transaction rolled back, so neither the effect nor the ID was stored.
      this.log("processing-failed", { id: message.id, error: String(error) });
      await message.nack();
    }
  }
}

const creditAccount: Handler<PaymentCaptured> = async (tx, { body }) => {
  const result = await tx.query(
    `UPDATE accounts SET balance_cents = balance_cents + $1
     WHERE id = $2 AND currency = $3`,
    [body.amountCents, body.accountId, body.currency],
  );
  if (result.rowCount !== 1) throw new Error(`Unknown account ${body.accountId}`);
  await tx.query(
    `INSERT INTO ledger_entries (account_id, payment_id, amount_cents) VALUES ($1, $2, $3)`,
    [body.accountId, body.paymentId, body.amountCents],
  );
};

declare const db: Database;
declare function subscribe<T>(queue: string, onMessage: (m: InboundMessage<T>) => Promise<void>): void;

const receiver = new IdempotentReceiver<PaymentCaptured>(db, "billing.credit-account", creditAccount, (event, data) =>
  console.info(JSON.stringify({ event, ...data })),
);

subscribe<PaymentCaptured>("payments.captured", (message) => receiver.receive(message));
```

有几个选择是有意为之的。`ON CONFLICT DO NOTHING` 让检查和占用成为单个原子语句，所以在同一条消息上竞争的两个消费者实例不可能都继续执行。消费者名称是键的一部分，因为两个都消费 `PaymentCaptured` 的不同服务必须各自处理它一次。确认只在提交之后才进行。账本插入还给了你第二道防线：在 `ledger_entries.payment_id` 上的一个唯一索引会拒绝一次重复的入账，即使消息 ID 由于某种原因不同，这就是基于业务键的语义幂等性。

一个定期作业会从 `processed_messages` 中删除比保留窗口更老的行，例如当代理的最长保留期为 7 天时，保留 14 天。

## 何时使用

- 你的代理或传输保证至少一次投递，而这几乎总是如此。
- 处理一条消息会产生一个绝不能重复的副作用：资金转移、库存被预留、一封电子邮件被发送、一个订单被创建。
- 你从一个死信队列中重新驱动消息，或者在一次事故之后重放一个流。
- 发送者在超时时重试发布，所以重复可能在代理看到一次确认之前就进入通道。
- 你运行着[竞争消费者](../竞争消费者/)，而一个缓慢的消费者可能会失去它的租约，同时另一个实例取走了同一条消息。

## 何时不使用

- 处理器天然就已经是幂等的，例如它覆盖一个缓存条目，或者带着一个版本检查按键 upsert 一个投影。一张去重表只会增加成本而没有任何好处。
- 重复的效果是无害而廉价的，例如重新计算一个指标或者刷新一个搜索索引条目。
- 代理提供了覆盖你整个故障窗口的去重功能，而你只关心重复的发布（例如，Amazon SQS FIFO 队列在它们五分钟的去重间隔之内）。不过，要对消费者一侧的重新投递保持清醒，代理一侧的去重通常并不覆盖它。
- 你在设计一个由客户端控制重试的同步 HTTP API。在那里，[幂等键](../幂等键/)模式更合适，它为一个由客户端提供的键存储响应，并在重试时返回它。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对于接收者自己的状态，让至少一次投递表现得像恰好一次处理 | 需要一个稳定的、由发送者分配的消息 ID，而并不是每一个生产者都提供它 |
| 让代理、发送者和运维人员可以自由地重试和重新驱动 | 每条消息增加一次写入，以及一张必须修剪的表 |
| 在由一个唯一约束支持时，可以处理并发的重复 | 只覆盖与去重记录处于同一个事务中的副作用 |
| 让业务处理器不知道投递的语义 | 一个太短的保留窗口会让迟到的重复溜过去 |

核心矛盾在于保证的范围与它的成本之间。与业务变化处于同一个数据库事务中的一条去重记录是廉价而严密的，但只针对那个数据库。一旦处理器调用一个支付提供商、发送一封电子邮件或者发布另一条消息，事务就再也无法覆盖那个效果了。这时你需要把幂等性向外推：把消息 ID 作为一个幂等键传给外部 API，通过一个[事务发件箱](../事务发件箱/)发布传出的消息，使它们与去重记录一起提交，或者对于诸如通知之类低风险的效果，接受一个有文档记录的“可能会发生两次”。

## 实现要点

- **仔细地选择 ID。** 一个由代理分配的投递 ID 在每一次发布时都会改变，所以它无法捕获重复的发布。优先使用一个由生产者设置的 ID，理想情况下是从业务事件派生出来的，并把它携带在一个消息头中。关于把回复与请求联系起来的 ID 这个相关的思想，参见[关联标识符](../关联标识符/)。
- **在提交之后进行确认。** 先确认会把重复变成丢失。
- **处理毒消息。** 如果处理器确定性地失败，消息就会永远地回来。限制投递次数，并把失败的消息路由到一个[死信通道](../死信通道/)。
- **考虑顺序。** 去重不会重新排序。如果一次较旧的更新可能在一次较新的更新之后到达，就使用版本号，使接收者忽略陈旧的状态，或者在上游放置一个[重排序器](../重排序器/)。
- **对于长时间的工作，把“进行中”与“已完成”分开。** 当效果无法共享一个事务时，有些实现会存储一个带有过期时间的状态（`in-progress`、`completed`），使中途的一次崩溃让之后的一次投递可以重试，而不是被当作已经完成。
- **不要只依赖于一个缓存。** 一个内存中的集合或者一个[布隆过滤器](https://en.wikipedia.org/wiki/Bloom_filter)可以廉价地拒绝明显的重复，但淘汰和重启会丢失记忆。把它们当作持久检查之前的一项优化。
- **测试崩溃窗口。** 在提交之后、确认之前杀死消费者，并同时把同一条消息投递给两个实例。两个测试都应当恰好留下一条账本条目。

## 已知应用

- Apache Camel 的 Idempotent Consumer EIP，带有由内存、文件、JDBC、Redis 等支持的可插拔仓储。
- Spring Integration 的 `IdempotentReceiverInterceptor`，它使用一个元数据存储来丢弃或标记重复。
- Powertools for AWS Lambda 提供了一个幂等性工具，它把处理器的结果记录在 DynamoDB 中，以事件的哈希值为键。
- NServiceBus Outbox 在业务数据库事务中存储传入的消息 ID 和传出的消息，以对处理进行去重。
- Azure Service Bus 的重复检测和 Amazon SQS FIFO 的去重在代理处移除一个时间窗口之内的重复发送；它们是对接收者一侧幂等性的补充，而不是替代。

## 相关模式

- [幂等键](../幂等键/)：请求-响应中的对应物，一个由客户端提供的键让一个 API 可以在重试时返回原来的结果。
- [可靠投递](../可靠投递/)：重复之所以存在的原因；可靠的投递和幂等的接收成对地工作。
- [死信通道](../死信通道/)：只有当接收者是幂等的时，从它进行重新驱动才是安全的。
- [竞争消费者](../竞争消费者/)：并发的消费者让原子的重复检查成为必需。
- [事务性客户端](../事务性客户端/)：在代理支持的地方，让接收者把去重记录、效果和确认作为一个单元提交。
- [事务发件箱](../事务发件箱/)：把同一个事务扩展到覆盖接收者发送的消息。
- [重试](../重试/)：发送一侧的重试之所以安全，只是因为接收者容忍它们。
- [消息存储](../消息存储/)：一个相关的存储，保存的是为分析而保留的消息，而不是为去重而保留的 ID。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 10 章“Messaging Endpoints”介绍了 Idempotent Receiver。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Idempotent Receiver”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/IdempotentReceiver.html>
- Chris Richardson，“Pattern: Idempotent Consumer”，microservices.io。<https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。<https://www.manning.com/books/microservices-patterns>
- Apache Camel 文档，“Idempotent Consumer”。<https://camel.apache.org/components/latest/eips/idempotentConsumer-eip.html>
- Spring Integration 参考文档，“Idempotent Receiver Enterprise Integration Pattern”。<https://docs.spring.io/spring-integration/reference/handler-advice/idempotent-receiver.html>
- Microsoft，“Duplicate detection”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Amazon Web Services，“Exactly-once processing in Amazon SQS”，Amazon SQS 开发人员指南。<https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-exactly-once-processing.html>
- Powertools for AWS Lambda (TypeScript)，“Idempotency”。<https://docs.powertools.aws.dev/lambda/typescript/latest/features/idempotency/>
- Particular Software，“Outbox”，NServiceBus 文档。<https://docs.particular.net/nservicebus/outbox/>
