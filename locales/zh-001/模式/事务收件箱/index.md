---
title: 事务收件箱
slug: 事务收件箱
category: distributed-systems
kind: pattern
summary: 在与一条传入消息所引起的状态变更相同的数据库事务中，把这条消息的 ID 记录到一张收件箱表中，使被重新投递的消息能够被检测出来，并且只被处理一次。
aliases:
  - 收件箱
  - 收件箱模式
  - 幂等消费者
  - Inbox
  - Inbox pattern
  - Idempotent Consumer
tags:
  - distributed-systems
  - microservices
  - messaging
  - idempotency
  - reliability
related:
  - 事务发件箱
  - 幂等接收者
  - 幂等键
  - saga-模式
  - 死信通道
  - 竞争消费者
  - 可靠投递
---
# 事务收件箱

## 概要

消息代理至少投递一次，所以一个消费者有时会收到同一条消息两次。事务收件箱把每一条已处理消息的 ID 存储在一张收件箱表中，并在与这条消息所触发的业务变更相同的本地数据库事务中插入这个 ID。一条被重新投递的消息会发现它的 ID 已经存在，于是被确认而不会再次被应用，这在至少一次投递之上为你带来了实际上恰好一次的处理。

## 别名

收件箱（Inbox）、收件箱模式（Inbox pattern）。Chris Richardson 的目录把通用的目标称为幂等消费者（Idempotent Consumer）；收件箱表是实现它最常见的方式。有些框架，例如 NServiceBus，把收件箱捆绑到一个名为“Outbox”的功能中，它覆盖了两个方向。

## 意图

通过把“这条消息已被处理”的记录与处理本身绑定到同一次原子提交上，让一个消息消费者恰好一次地应用每一条消息的效果，即使代理会重新投递消息。

## 问题

一个发货服务订阅 `PaymentAuthorized` 事件，并为每一个事件创建一次发货，并减少一位快递员的每日容量。代理保证至少一次投递。这个保证是诚实的：如果消费者在提交它的数据库事务之后、确认消息之前崩溃了，或者确认在网络上丢失了，或者一个消费者组进行了再平衡，代理就会再次发送这条消息。

大多数时候，一个重复是无害的。有时则不然。同一个订单的第二次发货意味着两个包裹和一位困惑的客户。对快递员容量的第二次减少意味着快递员看起来满了，而实际上并没有。在上游，一个使用[事务发件箱](../事务发件箱/)的生产者被设计成在一次崩溃之后重新发布，所以重复是系统中一个正常的、预期之中的部分，而不是一个罕见的代理缺陷。

显而易见的解决办法是“检查我们是否已经做过这件事”，但那个检查放在哪里呢？一个内存中的已见 ID 集合会在重启时消失，并且不会在实例之间共享。在 Redis 中进行一次检查，然后再进行一次数据库写入，会留下一个缺口：在两者之间崩溃，消息就会被标记为已处理但它的效果丢失了，或者反过来。处理的记录必须与效果原子地一起提交。

有些处理器天然就是[幂等的](https://en.wikipedia.org/wiki/Idempotence)，例如“把订单状态设为已发货”。许多处理器则不是：“给一个计数器加 1”、“插入一次发货”、“发送一封电子邮件”。你需要一种对所有这些都有效的机制。

## 背景与制约因素

- **至少一次是现实的投递保证。** 跨网络的恰好一次投递在一般情况下是无法实现的；在消费者处进行去重是你获得恰好一次效果的方式。
- **效果与簿记必须一致。** “消息已处理”的标记和业务变更必须要么都提交，要么都回滚。
- **许多处理器天然不是幂等的。** 插入、递增以及对外部系统的调用在被重复时会重复它们的效果。
- **消费者会横向扩展。** 好几个实例可能几乎在同一时间收到同一条被重新投递的消息，所以检查在并发之下必须是安全的。
- **存储不是免费的。** 永远记录每一个消息 ID 会无限增长。
- **消息需要稳定的 ID。** 只有当生产者只分配一次 ID、并且每一次重新投递都携带同一个 ID 时，去重才有效。

## 解决方案

在消费者自己的数据库中创建一张 `inbox` 表，以消息 ID 作为键（常常与消费者或处理器的名称结合在一起，使一个服务中的好几个处理器可以独立地处理同一条消息）。当一条消息到达时：

1. 开始一个本地事务。
2. 把消息 ID 插入收件箱。如果插入触发了主键约束，这条消息就已经被处理过了：什么都不提交，确认这条消息，然后停止。
3. 在同一个事务中应用业务变更。
4. 提交，然后向代理确认这条消息。

如果进程在提交之前崩溃了，什么都没有被记录，而重新投递会被正常处理。如果它在提交之后、确认之前崩溃了，重新投递会找到这个 ID 并被跳过。并发的重复会在主键上发生竞争：数据库让一次插入获胜，并让另一次等待，然后失败。

第二种变体，有时被称为先存储再处理的收件箱，把整条消息写入收件箱表，并立即向代理确认；然后由一个单独的工作者按顺序处理收件箱行，并把它们标记为已完成。这把消费与处理解耦开来，平滑了突发流量，并让你可以在本地重新排序或重试，代价是增加了第二个处理循环。

参与者有：

- **消息代理**：至少一次地投递消息。
- **消费者**：接收消息，并在一个事务之内运行处理器。
- **收件箱表**：已处理消息 ID 的持久记录，带有一个唯一性约束。
- **处理器**：业务逻辑，它只需要在一次单一的执行中是正确的。
- **清理作业**：移除比代理的最大重新投递窗口更老的收件箱行。

## 结构

```mermaid
sequenceDiagram
    participant B as Message broker
    participant C as Shipping consumer
    participant D as Shipping database
    B->>C: PaymentAuthorized (id m-42)
    C->>D: BEGIN; INSERT inbox(m-42)
    C->>D: INSERT shipment; UPDATE courier capacity; COMMIT
    C--xB: ack lost (crash or network)
    B->>C: PaymentAuthorized (id m-42) again
    C->>D: BEGIN; INSERT inbox(m-42)
    D-->>C: duplicate key
    C->>D: ROLLBACK
    C->>B: ack
```

第一次投递一起提交了收件箱行和业务变更。确认丢失了，所以代理进行了重新投递。第二次尝试与已存在的收件箱行发生了冲突，所以消费者回滚了它的空事务并进行确认。发货恰好只存在一次。

## 示例

下面的消费者使用了与发件箱示例相同的小型 SQL 客户端接口。它依赖于 PostgreSQL 的 `INSERT ... ON CONFLICT DO NOTHING`，对于一个重复，它会报告零行受影响，而不是抛出异常。

```typescript
interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}
interface Database {
  transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T>;
}

interface IncomingMessage<T> {
  id: string;   // assigned once by the producer, stable across redeliveries
  type: string;
  body: T;
}

type Handler<T> = (tx: SqlClient, message: IncomingMessage<T>) => Promise<void>;
type Outcome = "processed" | "duplicate";

export class InboxConsumer {
  constructor(private readonly db: Database, private readonly consumerName: string) {}

  async handle<T>(message: IncomingMessage<T>, handler: Handler<T>): Promise<Outcome> {
    return this.db.transaction(async (tx) => {
      const inserted = await tx.query(
        `INSERT INTO inbox (consumer, message_id, message_type, received_at)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (consumer, message_id) DO NOTHING`,
        [this.consumerName, message.id, message.type],
      );
      if (inserted.rowCount === 0) return "duplicate";
      await handler(tx, message); // runs once per message ID, inside the same transaction
      return "processed";
    });
  }
}
```

这里是发货处理器。它插入一次发货并减少容量，两者本身都不是幂等的。

```typescript
interface PaymentAuthorized {
  orderId: string;
  customerId: string;
  shippingAddressId: string;
}

class CourierFullError extends Error {}

const createShipment: Handler<PaymentAuthorized> = async (tx, message) => {
  const { orderId, shippingAddressId } = message.body;
  const capacity = await tx.query<{ courier_id: string }>(
    `UPDATE courier_capacity
        SET remaining = remaining - 1
      WHERE ship_date = current_date
        AND courier_id = (
          SELECT courier_id FROM courier_capacity
           WHERE ship_date = current_date AND remaining > 0
           ORDER BY remaining DESC
           LIMIT 1
           FOR UPDATE SKIP LOCKED)
      RETURNING courier_id`,
  );
  const courier = capacity.rows[0];
  if (!courier) throw new CourierFullError(`No courier capacity for order ${orderId}`);

  await tx.query(
    `INSERT INTO shipments (id, order_id, courier_id, address_id, status)
     VALUES ($1, $2, $3, $4, 'scheduled')`,
    [crypto.randomUUID(), orderId, courier.courier_id, shippingAddressId],
  );
};

interface BrokerDelivery {
  message: IncomingMessage<PaymentAuthorized>;
  ack(): Promise<void>;
  nack(options: { requeue: boolean }): Promise<void>;
}

declare const db: Database;
declare function subscribe(topic: string, onDelivery: (d: BrokerDelivery) => Promise<void>): void;

const inbox = new InboxConsumer(db, "shipping.create-shipment");

subscribe("payments", async (delivery) => {
  try {
    const outcome = await inbox.handle(delivery.message, createShipment);
    if (outcome === "duplicate") console.info(`Skipped duplicate ${delivery.message.id}`);
    await delivery.ack(); // ack only after commit
  } catch (error) {
    // Nothing committed, inbox row included, so a redelivery will try again.
    await delivery.nack({ requeue: !(error instanceof CourierFullError) });
  }
});
```

有两个细节很重要。确认严格地发生在提交之后，永远不会在提交之前，所以一次崩溃只会导致一次重新投递，而永远不会导致一条丢失的消息。而当处理器抛出异常时，收件箱的插入会与其他一切一起回滚，所以一次失败的尝试不会把消息标记为已处理。像快递员已满这样的业务失败不会被永远地重新排队；在一个真实的系统中，它会去往一个[死信通道](../死信通道/)，或者在一个 [Saga 模式](../saga-模式/)中触发一个补偿步骤。

## 何时使用

- 你的代理至少一次地投递消息（几乎所有代理都是如此），而应用一条消息两次会造成一个可见的错误：重复的记录、重复计数、重复扣款。
- 处理器的效果存在于一个你所控制的事务性数据库中，所以收件箱行和效果可以一起提交。
- 上游的生产者使用一个[事务发件箱](../事务发件箱/)，或者会在故障之后有意地重新发布的重试。
- 你参与了一个 [Saga 模式](../saga-模式/)，并且必须容忍重复的命令和补偿。
- 你想要一份关于每一个消费者处理了哪些消息的、本地的、可查询的审计记录。

## 何时不使用

- 处理器天然就是幂等的，例如一次把一个字段设置为消息中携带的一个值、并带有一次版本检查的更新插入。一张 ID 表不会增加任何东西。
- 处理器的主要效果是一次无法参与你的数据库事务的外部调用（发送一封电子邮件、对一张卡进行扣款）。转而把一个[幂等键](../幂等键/)传递给外部系统，或者把收件箱与一个安排这次调用的发件箱结合起来。
- 消费者没有事务性存储，例如一个重新发布消息的无状态转换器。依赖于下游的去重或代理的功能。
- 代理自己的去重就足够了，并且它的窗口覆盖了你的重新投递情况，例如在一个由单一生产者供给的队列上的一个短期重复检测窗口。
- 吞吐量极高，而丢失或重复偶尔的一条消息是可以接受的，例如遥测流。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在至少一次投递之上实现恰好一次的效果 | 每条消息多一次插入和一个索引条目 |
| 适用于天然不是幂等的处理器 | 只覆盖同一个数据库事务之内的效果 |
| 通过唯一键，在并发的重复投递之下是安全的 | 需要一个清理策略，而删除得太早会重新打开重复窗口 |
| 给出一份关于每一个消费者处理了什么的可审计记录 | 依赖于生产者分配稳定的消息 ID |
| 先存储再处理的变体把消费与处理解耦开来 | 这种变体增加了第二个需要构建和监控的处理循环 |

核心矛盾在于通用性与覆盖范围之间。收件箱让任何处理器都变得安全，而无需要求你围绕幂等操作重新设计它，但只针对那些共享它的数据库事务的效果。任何位于那个边界之外的东西，一封电子邮件或者一次对支付提供商的调用，在消息到达两次时仍然会运行两次。把收件箱用于本地状态，并把它与幂等键或一个发件箱搭配起来，用于所有外部的东西。

## 实现要点

- **以消费者和消息 ID 作为键。** 一个服务中的两个处理器可能都需要处理同一个事件。一个复合键（`consumer, message_id`）让它们保持独立。
- **使用生产者的 ID，而不是代理的 ID。** 代理的投递标签或偏移量可能会在重新投递或重新发布时改变。在一个消息头中携带的发件箱行 ID 是稳定的。
- **审慎地选择保留期。** 让收件箱行保留的时间至少与最长的合理重新投递延迟一样长，包括从一个保留的日志中进行的重放。几天到几周是常见的；按 `received_at` 分批删除。
- **留意毒消息。** 一个总是抛出异常的处理器每一次都会回滚收件箱行，所以消息会被永远地重新投递。在一张单独的表中对尝试次数进行计数，或者依赖代理的最大投递次数和一个死信目的地。
- **注意隔离级别。** 唯一约束让并发的重复在任何隔离级别下都是安全的；去重本身并不需要可串行化的事务。
- **顺序是一个单独的问题。** 收件箱防止的是重复，而不是重新排序。如果顺序很重要，就按实体键进行分区，或者为每一个实体保存一个版本并拒绝陈旧的消息。
- **与相邻的模式区分开来。** [幂等接收者](../幂等接收者/)是通用的企业集成模式；收件箱是构建它的一种特定的、事务性的方式。一个[幂等键](../幂等键/)由一个客户端在一次同步 API 请求中提供，而收件箱对异步消息进行去重。[事务发件箱](../事务发件箱/)是生产者一侧的镜像，而两者通常会一起部署。

## 已知应用

- NServiceBus 的 Outbox 功能把传入的消息 ID 存储在处理器的数据库中，并跳过它已经处理过的消息，同时也存储外发消息。
- MassTransit 面向 Entity Framework Core 的事务发件箱包含一张用于消费者一侧去重的收件箱状态表。
- 由 Chris Richardson 开发的 Eventuate Tram 在一张表中记录已处理的消息 ID，以实现幂等消费者。
- Azure Service Bus 在一个可配置的时间窗口之内提供代理一侧的重复检测，这是一种互补的机制，它能移除一部分但不是全部的重复。

## 相关模式

- [事务发件箱](../事务发件箱/)：生产者一侧的对应物；两者结合起来提供端到端的实际上恰好一次的处理。
- [幂等接收者](../幂等接收者/)：收件箱所实现的通用模式。
- [幂等键](../幂等键/)：针对同步请求和外部调用的去重。
- [Saga 模式](../saga-模式/)：Saga 的参与者必须容忍重复的命令和补偿。
- [死信通道](../死信通道/)：当处理反复失败时消息所去往的地方。
- [竞争消费者](../竞争消费者/)：横向扩展的消费者，它们可能会并发地收到同一条被重新投递的消息。
- [可靠投递](../可靠投递/)：让收件箱变得必要的、至少一次的代理保证。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 3 章“Interprocess communication in a microservice architecture”。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Idempotent Consumer”，microservices.io。<https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Chris Richardson，“Pattern: Transactional outbox”，microservices.io。<https://microservices.io/patterns/data/transactional-outbox.html>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年，“Idempotent Receiver”。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/IdempotentReceiver.html>
- Particular Software，NServiceBus 文档，“Outbox”。<https://docs.particular.net/nservicebus/outbox/>
- Microsoft，“Duplicate detection”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 11 章“Stream Processing”。
- Pat Helland，“Life beyond Distributed Transactions: an Apostate's Opinion”，Conference on Innovative Data Systems Research（CIDR），2007 年。
