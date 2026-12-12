---
title: 事务性客户端
slug: 事务性客户端
category: enterprise-integration
kind: pattern
summary: 让一个客户端与消息系统之间的会话成为事务性的，使一组发送和接收，有时还包括数据库工作，要么全部生效，要么全都不生效。
aliases:
  - 事务性会话
  - 事务性消息传递
  - Transacted Session
  - Transactional Messaging
tags:
  - messaging
  - endpoints
  - transactions
  - consistency
related:
  - 事务发件箱
  - 事务收件箱
  - 幂等接收者
  - 可靠投递
  - 两阶段提交
  - 竞争消费者
  - 事件驱动消费者
  - saga-模式
---
# 事务性客户端

## 概要

事务性客户端把消息操作分组到一个事务中。它在事务内部发送的消息，在它提交之前对接收者是不可见的；而它接收的消息，在它提交之前不会从通道中移除。如果有任何东西失败了，它就进行回滚：发送的消息被丢弃，而接收的消息回到通道中以便重新投递。把同样的思想扩展到一个数据库，就可以把消息处理与状态变化绑定在一起，使它们一起成功或一起失败。

## 别名

事务性会话（Transacted session，Java 消息服务所使用的术语）、事务性消息传递（Transactional messaging）。Kafka 的版本通常被称为“事务”，或者对于消费-转换-生产循环称为“恰好一次语义”。

## 意图

让一个消息客户端控制一个事务的范围，使接收一条消息、完成它所请求的工作以及发送所产生的消息，表现为一个原子的单元。

## 问题

一个库存服务消费 `OrderPlaced` 消息。对于每一条消息，它预留库存，并发布 `StockReserved` 或 `StockUnavailable`。一个天真的消费者会按顺序做四件事：接收消息（代理会把它算作已投递），更新预留表，发布结果，然后进行确认。

现在考虑当进程在每一步崩溃时会发生什么：

- 在接收之后、更新数据库之前：如果消息在接收时就被自动确认了，订单就丢失了。没有预留，没有回复，而订单会永远停留在“等待库存”的状态。
- 在更新数据库之后、发布之前：库存被预留了，但没有人被告知。订单服务最终会超时并取消订单，而库存一直被锁住。
- 在发布之后、确认之前：代理重新投递 `OrderPlaced`，服务第二次预留库存，并发布第二个 `StockReserved`。

每一种失败都很罕见，但在许多实例上每小时处理数千个订单时，“罕见”就意味着“每周都会发生”。根本原因在于，接收、更新、发送和确认是针对两个不同系统的四个独立的操作，没有一个共享的全有或全无的概念。

## 背景与制约因素

- **消息客户端通常会单独提交每一个操作。** 一次发送立即可见；一次接收在被确认时就是最终的。
- **业务操作跨越好几个步骤。** 接收一个请求、改变状态以及进行回复构成一个逻辑单元。
- **崩溃会发生在步骤之间。** 进程会被杀死，容器会被重新调度，网络会被分区。
- **数据库和代理是独立的资源管理器。** 让它们一起提交需要一个分布式事务协议，或者一种避免需要它的设计。
- **分布式事务代价高昂。** [两阶段提交](https://en.wikipedia.org/wiki/Two-phase_commit_protocol)会增加延迟，需要每一个参与者都支持协调者，并且在协调者失败时会阻塞。许多现代的代理根本不支持它。
- **重新投递是通常的恢复机制。** 如果工作被回滚了，消息就会回来，所以处理必须能容忍再次看到同一条消息。

## 解决方案

让客户端与消息系统之间的会话成为事务性的，并把事务边界放在整个工作单元的周围。从最简单到要求最高，基本的形式有：

1. **只发送的事务**：一个生产者发送好几条消息并一起提交它们，使接收者要么看到全部，要么一条也看不到。对于发布一批消息或一组相关的事件很有用。
2. **接收-处理-发送的事务**：一个消费者接收一条消息，发送所产生的消息，然后提交。在提交时，输入被消费，而输出原子地变为可见。在回滚时，输出消失，而输入被重新投递。这是经典的代理本地形式，得到了 JMS 事务性会话、Azure Service Bus 事务以及 Kafka 事务的支持。
3. **消息传递加数据库**：接收、数据库更新以及发送全部一起提交。对于一个都支持 X/Open XA 协议的代理和数据库，一个事务管理器可以用两阶段提交来协调它们。在今天更常见的做法是，通过把消息状态和业务状态都放在数据库中来避免分布式事务：传出的消息在同一个本地事务中进入一张发件箱表（[事务发件箱](../事务发件箱/)），而已处理的传入消息 ID 进入一张收件箱表（[事务收件箱](../事务收件箱/)）。

参与者有：

- **事务性客户端**：开始、提交和回滚的生产者或消费者。
- **事务性会话或生产者**：缓冲发送并把确认推迟到提交时的消息 API 对象。
- **消息系统**：让未提交的发送对接收者不可见，并让未提交的接收保持锁定或未确认的状态。
- **其他资源**（可选）：一个数据库，通过一个事务管理器被纳入同一个事务，或者通过一个发件箱保持一致。

要清楚这个模式不能给你什么。一个事务界定的是一个客户端的操作范围；它不能让一个跨越多个服务的业务流程变成原子的。为此你需要一个 [Saga 模式](../saga-模式/)。而且由于回滚会导致重新投递，每当副作用逃出了事务，例如发送了一封电子邮件或者调用了一个外部 API，事务性客户端仍然需要一个[幂等接收者](../幂等接收者/)。

## 结构

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Transactional consumer
    participant DB as Database
    B->>C: deliver OrderPlaced (locked, not yet consumed)
    C->>DB: BEGIN
    C->>DB: check inbox for message ID
    C->>DB: reserve stock
    C->>DB: insert StockReserved into outbox
    C->>DB: insert message ID into inbox
    C->>DB: COMMIT
    C->>B: acknowledge OrderPlaced
    Note over C,B: crash before ack: broker redelivers, inbox check skips it
    participant R as Outbox relay
    R->>DB: read unpublished outbox rows
    R->>B: publish StockReserved
    R->>DB: mark rows published
```

这张图展示了今天大多数团队所使用的以数据库为中心的形式。本地数据库事务是真正的原子单元：预留、传出的消息以及已处理传入消息的记录一起提交。代理的确认在提交之后进行；如果它丢失了，重新投递会碰上收件箱检查，并变成一次空操作。一个单独的中继发布发件箱中的行，为传出的消息提供至少一次投递。代理本地的形式看起来更简单：消费者打开一个代理事务，接收、发送，然后提交，由代理在一步之内让输出变为可见并让输入被消费。

## 示例

第一个 TypeScript 示例展示了代理本地的形式，一个以诸如 Kafka 之类的事务性代理客户端为模型的消费-转换-生产循环。接口都很小，使事务边界保持清晰可见。

```typescript
export interface IncomingMessage {
  id: string;
  topic: string;
  partition: number;
  offset: string;
  body: string;
}

export interface BrokerTransaction {
  send(topic: string, key: string, body: string): Promise<void>;
  markConsumed(message: IncomingMessage): Promise<void>; // commit input position with the transaction
  commit(): Promise<void>;
  abort(): Promise<void>;
}

export interface TransactionalProducer {
  beginTransaction(): Promise<BrokerTransaction>;
}

interface OrderPlaced { orderId: string; lines: { sku: string; quantity: number }[] }

// Pure decision logic: what to emit for a given order, given current stock.
function decide(order: OrderPlaced, available: Map<string, number>) {
  const short = order.lines.filter((l) => (available.get(l.sku) ?? 0) < l.quantity);
  return short.length === 0
    ? { topic: "inventory.stock-reserved", body: { orderId: order.orderId } }
    : { topic: "inventory.stock-unavailable", body: { orderId: order.orderId, skus: short.map((l) => l.sku) } };
}

export async function handleInTransaction(
  producer: TransactionalProducer,
  message: IncomingMessage,
  stockLevels: () => Promise<Map<string, number>>,
): Promise<void> {
  const order = JSON.parse(message.body) as OrderPlaced;
  const tx = await producer.beginTransaction();
  try {
    const outcome = decide(order, await stockLevels());
    await tx.send(outcome.topic, order.orderId, JSON.stringify(outcome.body));
    await tx.markConsumed(message); // input is consumed only if the outputs commit
    await tx.commit();
  } catch (error) {
    await tx.abort(); // outputs discarded; the input will be read again
    throw error;
  }
}
```

这在代理之内是原子的，但库存水平存在于一个代理事务看不到的数据库中。当工作会改变数据库状态时，下面以数据库为中心的形式更安全。它使用一张收件箱表进行去重，使用一张发件箱表存放传出的消息，全部都在一个本地事务之中。

```typescript
export interface Sql {
  query<T = unknown>(text: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}
export interface Database {
  transaction<T>(work: (sql: Sql) => Promise<T>): Promise<T>; // BEGIN ... COMMIT, ROLLBACK on throw
}

export interface Delivery {
  messageId: string;
  body: string;
  ack(): Promise<void>;
  nack(requeue: boolean): Promise<void>;
}

export async function reserveStock(db: Database, delivery: Delivery): Promise<void> {
  const order = JSON.parse(delivery.body) as OrderPlaced;
  try {
    await db.transaction(async (sql) => {
      const inbox = await sql.query(
        "INSERT INTO inbox (message_id, received_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
        [delivery.messageId],
      );
      if (inbox.rowCount === 0) return; // already processed; commit nothing new

      let reserved = true;
      for (const line of order.lines) {
        const updated = await sql.query(
          "UPDATE stock SET available = available - $2 WHERE sku = $1 AND available >= $2",
          [line.sku, line.quantity],
        );
        if (updated.rowCount === 0) { reserved = false; break; }
      }
      if (!reserved) throw new StockShortError(order.orderId);

      await sql.query(
        "INSERT INTO outbox (topic, message_key, body) VALUES ($1, $2, $3)",
        ["inventory.stock-reserved", order.orderId, JSON.stringify({ orderId: order.orderId })],
      );
    });
  } catch (error) {
    if (error instanceof StockShortError) {
      await recordUnavailable(db, delivery.messageId, order.orderId); // separate transaction, no partial reservation
    } else {
      await delivery.nack(true); // transient failure: roll back and let the broker redeliver
      return;
    }
  }
  await delivery.ack(); // after commit; a lost ack only causes a deduplicated redelivery
}

class StockShortError extends Error {
  constructor(readonly orderId: string) { super(`Insufficient stock for order ${orderId}`); }
}

async function recordUnavailable(db: Database, messageId: string, orderId: string): Promise<void> {
  await db.transaction(async (sql) => {
    const inbox = await sql.query(
      "INSERT INTO inbox (message_id, received_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
      [messageId],
    );
    if (inbox.rowCount === 0) return;
    await sql.query(
      "INSERT INTO outbox (topic, message_key, body) VALUES ($1, $2, $3)",
      ["inventory.stock-unavailable", orderId, JSON.stringify({ orderId })],
    );
  });
}
```

再把问题中的崩溃情况走一遍。在提交之前的一次崩溃会回滚预留、发件箱行和收件箱行，而代理会重新投递。在提交之后、确认之前的一次崩溃会导致一次重新投递，而收件箱插入会把它变成一次空操作。传出的事件不可能丢失，因为它是与预留处于同一个事务中的一行。当库存不足时，第一个事务会完全回滚，所以对某些行的部分预留永远不会残留下来，而第二个事务会记录下否定的结果。

## 何时使用

- 一个消费者必须把每一条传入的消息变成传出的消息，而丢失或重复这一步会导致可见的业务错误。
- 一个生产者必须发布好几条只有放在一起才有意义的消息。
- 消息处理会改变数据库状态，而状态变化和传出的消息必须保持一致。
- 你需要通过重新投递从崩溃中恢复，而无需人工清理。
- 你的代理原生地支持事务，或者你控制着一个可以存放发件箱和收件箱的数据库。

## 何时不使用

- 消息是独立的、幂等的通知，偶尔的重复或丢失是可以接受的。普通的确认更廉价。
- 你需要跨越好几个服务的原子性。一个客户端中的事务无法跨越它们；使用一个带有补偿步骤的 [Saga 模式](../saga-模式/)。
- 吞吐量和延迟比原子性更重要，而一个配合至少一次投递的[幂等接收者](../幂等接收者/)已经能给出正确的结果。
- 你需要在一个代理和一个数据库之间使用 XA 两阶段提交，而它们对此支持得并不好。使用一个发件箱，而不是强行使用一个分布式事务。
- 工作会调用那些无法参与事务的外部系统，例如支付提供商或电子邮件。回滚无法撤销那些调用；转而把它们设计成幂等的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在事务的范围之内消除了部分完成的结果 | 比非事务性的消息传递吞吐量更低、延迟更高 |
| 崩溃恢复被简化为重新投递 | 长事务会持有锁，并推迟向其他消费者的重新投递 |
| 清晰的、可评审的工作单元边界 | 代理本地的事务不覆盖数据库写入 |
| 天然地与发件箱和收件箱配合，实现数据库一致性 | XA 两阶段提交复杂、缓慢，并且常常不可用 |
| 得到 JMS、Kafka、Azure Service Bus 等的原生支持 | 当外部副作用逃出了事务时，会给人一种虚假的安全感 |

核心矛盾在于原子性与范围之间。你让事务的范围越大（代理加上数据库再加上更多），保证就越强，代价也就越高，直到你到达带着全部运维负担的两阶段提交。业界已经大体上选定了一条中间道路：让原子单元局限于一个数据库或一个代理，用一个发件箱和收件箱把消息移入那个单元，并接受单元之间的至少一次投递，由幂等的消费者让重复变得无害。

## 实现要点

- **让事务保持简短。** 接收、处理、发送、提交。不要在调用缓慢的外部服务时一直打开着一个事务；那会延长锁定时间，并推迟向其他每一个消费者的重新投递。
- **在提交之后进行确认**，绝不要在之前。自动确认模式会让这个模式失效。
- **预料到重新投递。** 即使有事务，在提交与确认之间的一次崩溃，或者一次代理故障转移，也可能把一条消息投递两次。用一个收件箱或一个[幂等接收者](../幂等接收者/)进行去重。
- **限制毒消息。** 一条总是失败的消息会被永远地回滚和重新投递。配置一个最大投递次数以及一个[死信通道](../死信通道/)。
- **了解你的代理的语义。** 对于使用 `read_committed` 隔离级别的读取者，Kafka 事务让输出和消费者偏移量变成原子的，但不覆盖外部数据库。RabbitMQ 的 AMQP 0-9-1 事务是重量级的，它的文档建议在大多数可靠发布的场景中使用发布者确认。
- **在使用[竞争消费者](../竞争消费者/)时留意顺序。** 回滚和重新投递可能会重新排列消息；如果顺序很重要，就按键进行分区。
- **测试崩溃点。** 在一个集成测试中，在每一步之后注入故障，并断言最终状态是正确的，并且没有任何消息丢失或被应用两次。

## 已知应用

- Java 消息服务（JMS）支持事务性会话，其中的发送和接收一起提交或回滚，而 Spring 的 `JmsTransactionManager` 把它们与声明式事务集成在一起。
- Apache Kafka 自 0.11 版本起支持事务，让一个生产者可以原子地写入好几个分区并提交消费者偏移量，Kafka Streams 利用这一点实现恰好一次处理。
- Azure Service Bus 支持对单个消息实体上的操作进行分组的事务，包括通过一个“send via”实体进行的接收并发送。
- RabbitMQ 为发布和确认实现了 AMQP 0-9-1 的事务类（`tx.select`、`tx.commit`、`tx.rollback`）。
- Apache Camel 和 Spring Integration 提供了把消息处理包裹在一个事务之中的事务性路由和流程。

## 相关模式

- [事务发件箱](../事务发件箱/)：在与状态变化相同的本地事务中把传出的消息写入数据库；这是在不使用两阶段提交的情况下把一个事务性客户端扩展到一个数据库的通常方式。
- [事务收件箱](../事务收件箱/)：在同一个事务中记录传入的消息 ID，让重新投递变得安全。
- [幂等接收者](../幂等接收者/)：让重复处理变得无害；每当效果逃出了事务，它都是必需的。
- [可靠投递](../可靠投递/)：持久化消息，使它们可以在代理重启之后存活；事务决定它们何时算作已发送或已消费。
- [两阶段提交](../两阶段提交/)：让一个代理和一个数据库原子地提交的协议，代价不菲。
- [竞争消费者](../竞争消费者/)：许多事务性客户端读取一个队列；回滚会把消息归还，供另一个消费者取走。
- [事件驱动消费者](../事件驱动消费者/)：大多数事务性客户端所使用的消费者风格，事务包裹在每一次处理器调用的周围。
- [Saga 模式](../saga-模式/)：跨越服务协调一个业务事务，那是单个客户端事务所无法触及的地方。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 10 章“Messaging Endpoints”介绍了 Transactional Client。
- Gregor Hohpe 和 Bobby Woolf，“Transactional Client”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/TransactionalClient.html>
- Chris Richardson，“Pattern: Transactional outbox”，microservices.io。<https://microservices.io/patterns/data/transactional-outbox.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。第 3 章讲述了事务性消息传递。
- Apurva Mehta 和 Jason Gustafson，“Transactions in Apache Kafka”，Confluent 博客，2017 年。<https://www.confluent.io/blog/transactions-apache-kafka/>
- Microsoft，“Transactions in Azure Service Bus”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-transactions>
- RabbitMQ 文档，“Consumer Acknowledgements and Publisher Confirms”。<https://www.rabbitmq.com/docs/confirms>
- Spring Integration 参考文档，“Transaction Support”。<https://docs.spring.io/spring-integration/reference/transactions.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 9 章讨论了分布式事务、XA 以及恰好一次的消息处理。
- Wikipedia，“Two-phase commit protocol”。<https://en.wikipedia.org/wiki/Two-phase_commit_protocol>
