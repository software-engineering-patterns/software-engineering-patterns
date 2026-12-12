---
title: 事务日志追踪
slug: 事务日志追踪
category: microservices
kind: pattern
summary: 通过读取数据库的事务日志来发布写入发件箱表的消息，使每一个已提交的变更都按提交顺序被中转到消息代理，而无需轮询。
aliases:
  - 基于日志的消息中继
  - 通过变更数据捕获实现发件箱
  - Log-Based Message Relay
  - Outbox via Change Data Capture
tags:
  - messaging
  - microservices
  - change-data-capture
  - consistency
related:
  - 事务发件箱
  - 轮询发布者
  - 变更数据捕获
  - 幂等接收者
  - 预写日志
  - 事件溯源
  - saga-模式
  - 消息代理
---
# 事务日志追踪

## 概要

事务日志追踪是实现一个[事务发件箱](../事务发件箱/)的消息中继的一种方式。一个中继进程读取数据库的事务日志（PostgreSQL 的预写日志、MySQL 的二进制日志、一个 MongoDB oplog），挑出插入到发件箱表中的行，并把它们发布到一个消息代理上。因为日志只按提交顺序记录已提交的变更，所以中继发布的恰好就是应用程序所提交的东西，延迟很低，并且不需要对表进行轮询查询。

## 别名

基于日志的消息中继（log-based message relay）、通过[变更数据捕获](https://en.wikipedia.org/wiki/Change_data_capture)（CDC）实现发件箱。Debezium 把它的实现称为“发件箱事件路由器”（outbox event router）。

## 意图

可靠地发布一个服务提交到它的发件箱表中的消息，有序并且低延迟，而不给数据库增加查询负载，也不要求应用程序在插入发件箱行之外做任何事情。

## 问题

一个订单服务把一个新的订单写入 PostgreSQL，并且必须用 Kafka 上的一个 `OrderCreated` 事件告知系统的其余部分。先写入数据库再发布到 Kafka 是一次双重写入：如果进程在两者之间崩溃，订单存在而没有人听说它；如果它先发布，消费者可能会听说一个已经被回滚的订单。[事务发件箱](../事务发件箱/)通过在与订单相同的本地事务中把事件插入一张 `outbox` 表来修复这个问题。现在，总得有某个东西把行从那张表移到 Kafka 上。

最简单的中继是一个每隔几百毫秒查询一次发件箱表的[轮询发布者](../轮询发布者/)。在每秒 3,000 个订单时，那个中继就变成了一个问题。频繁的轮询查询与订单工作负载相互竞争，延迟受限于轮询间隔，而仅靠查询在并发事务之间以严格的提交顺序进行发布出奇地困难：一个 ID 较小的行可能会在一个 ID 较大的行之后才提交，所以“在我看到的最后一个 ID 之后的所有东西”会悄无声息地跳过消息。

数据库已经为了它自己的持久性和复制而维护着一份关于每一个已提交变更的完美的、有序的记录。你想要读取的正是它。

## 背景与制约因素

- **原子性。** 业务变更和消息必须一起提交或一起失败，这一点发件箱已经提供了。
- **顺序。** 消费者常常需要一个聚合的事件按照它们被提交的顺序到达。
- **延迟。** 下游服务希望在几毫秒之内收到事件，而不是在下一次轮询之后。
- **数据库负载。** 对一张热的发件箱表进行的轮询查询和索引维护会耗费真实的容量。
- **运维复杂性。** 日志读取器是特定于数据库的，需要复制权限，并且必须仔细地跟踪它们的位置。
- **重复。** 任何在发布与记录进度之间崩溃的中继都会重新发布一些消息。

## 解决方案

运行一个中继，它作为一个复制客户端连接到数据库，或者使用数据库的变更流 API，并从事务日志中读取已提交的变更。中继过滤出对发件箱表的插入，把每一个插入转换为一条代理消息，发布它，然后记录它已经读到了哪里（日志位置），使它可以在重启之后恢复。

参与者有：

- **服务**：在一个本地事务中插入业务行和发件箱行。对于这些消息，它从不与代理通信。
- **发件箱表**：持有消息：一个 ID、聚合类型和 ID、事件类型、负载以及头。
- **事务日志**：数据库自己的、持久的、有序的已提交变更日志；参见[预写日志](../预写日志/)。
- **日志追踪器（消息中继）**：读取日志，过滤出发件箱插入，发布它们，并为它的位置设置检查点。运行在 Kafka Connect 上的 Debezium 是一个广泛使用的例子。
- **消息代理**：接收消息，通常按聚合 ID 进行分区以保持每个聚合的顺序。
- **消费者**：处理消息，用一个[幂等接收者](../幂等接收者/)进行去重，因为投递是至少一次的。

它与相邻模式的关系：[变更数据捕获](../变更数据捕获/)是从日志中流式传输数据库变更的一般性技术。事务日志追踪是应用于一张表（发件箱）的 CDC，这张表中的行是被刻意设计的消息，而不是原始的表变更。[轮询发布者](../轮询发布者/)是中转同一个发件箱的另一种方式，以延迟和负载换取简单性。

## 结构

```mermaid
sequenceDiagram
    participant S as Order service
    participant DB as PostgreSQL
    participant L as Log tailer
    participant B as Kafka
    participant C as Consumer
    S->>DB: BEGIN; INSERT order; INSERT outbox; COMMIT
    DB-->>L: committed change from WAL (outbox insert)
    L->>B: publish OrderCreated (key = orderId)
    B-->>L: ack
    L->>DB: confirm log position (LSN)
    B->>C: deliver OrderCreated
    C->>C: deduplicate by message ID, then handle
```

服务提交一次，提交到它自己的数据库中。数据库把这次提交写入它的日志，就像它一直所做的那样。追踪器接收已提交的发件箱插入，发布它，等待代理的确认，然后才确认日志位置。如果追踪器在确认之前崩溃了，它会从最后确认的位置重新读取，所以不会丢失任何东西，而有些消息可能会被发布两次。

## 示例

服务一侧是普通的：一个事务写入订单及其发件箱行。下面的中继消费一个已解码的逻辑复制流。`ChangeStream` 接口代表你所使用的解码器（例如一个 `pgoutput` 客户端库，或者如果你完全不想编写追踪器，就使用 Debezium）；发布使用了 KafkaJS 生产者 API。

```typescript
import type { Pool } from "pg";
import type { Producer } from "kafkajs";
import { randomUUID } from "node:crypto";

// Service side: business row and message in one local transaction.
export async function createOrder(pool: Pool, customerId: string, totalCents: number): Promise<string> {
  const orderId = randomUUID();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO orders (id, customer_id, total_cents, status) VALUES ($1, $2, $3, 'created')",
      [orderId, customerId, totalCents],
    );
    await client.query(
      `INSERT INTO outbox (id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, 'order', $2, 'OrderCreated', $3)`,
      [randomUUID(), orderId, JSON.stringify({ orderId, customerId, totalCents })],
    );
    await client.query("COMMIT");
    return orderId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Relay side: tail the log, publish outbox inserts, then confirm the position.
export interface RowInsert {
  lsn: bigint;                       // log sequence number of the commit
  table: string;
  row: Record<string, string | null>;
}

export interface ChangeStream {
  start(fromLsn: bigint | null): AsyncIterable<RowInsert[]>; // one batch per transaction
  confirm(lsn: bigint): Promise<void>; // lets the database recycle older WAL
}

export class OutboxLogTailer {
  constructor(
    private readonly changes: ChangeStream,
    private readonly producer: Producer,
    private readonly topicFor: (aggregateType: string) => string,
  ) {}

  async run(resumeFrom: bigint | null): Promise<void> {
    for await (const transaction of this.changes.start(resumeFrom)) {
      const outboxRows = transaction.filter((change) => change.table === "outbox");
      if (outboxRows.length > 0) {
        await this.producer.send({
          topic: this.topicFor(outboxRows[0].row.aggregate_type ?? "unknown"),
          messages: outboxRows.map(({ row }) => ({
            key: row.aggregate_id,            // same key, same partition, same order
            value: row.payload,
            headers: { messageId: row.id ?? "", eventType: row.event_type ?? "" },
          })),
        });
      }
      // Confirm only after the broker has acknowledged.
      const last = transaction.at(-1);
      if (last) await this.changes.confirm(last.lsn);
    }
  }
}

// Usage
const tailer = new OutboxLogTailer(walStream, kafkaProducer, (type) => `${type}-events`);
await kafkaProducer.connect();
await tailer.run(await checkpoints.lastConfirmedLsn("order-outbox"));
```

`walStream`、`kafkaProducer` 和 `checkpoints` 是在启动时创建的。为了简洁，示例假定每个事务只有一种聚合类型；一个生产环境的中继会按主题对行进行分组。在数据库一侧，你会为发件箱表创建一个发布，并为追踪器创建一个逻辑复制槽，并且不让这个槽落后太多，因为 PostgreSQL 会保留 WAL，直到这个槽确认了它。许多团队会在插入之后不久就删除发件箱行，或者对这张表进行分区并删除旧的分区，因为日志已经捕获了它们。

## 何时使用

- 你使用一个[事务发件箱](../事务发件箱/)，并且需要轮询无法廉价地提供的低延迟或高吞吐量。
- 消费者需要按提交顺序接收消息，至少是按聚合。
- 发件箱表热到轮询查询会与业务工作负载相互竞争。
- 你的数据库暴露了一个受支持的日志或变更流：PostgreSQL 逻辑解码、MySQL 二进制日志、MongoDB 变更流、DynamoDB Streams。
- 你已经出于其他目的运行着 CDC 基础设施，例如运行在 Kafka Connect 上的 Debezium。

## 何时不使用

- 消息量不大，而几百毫秒的延迟也没有问题。一个[轮询发布者](../轮询发布者/)在构建、测试和运维上都要简单得多。
- 你无法获得复制权限或日志访问权限，这在某些托管数据库层级以及受到严格锁定的环境中很常见。
- 数据库没有稳定的、有文档记录的变更日志接口。解析一种无文档的日志格式会把你绑定到在不同版本之间会变化的内部细节上。
- 你的团队没有运维复制槽、连接器或日志保留的经验。一个卡住的槽可能会填满一个数据库的磁盘。
- 你希望把原始的表变更流式传输到其他系统，而不是中转刻意设计的消息。那是一般性的[变更数据捕获](../变更数据捕获/)，有着围绕模式耦合的不同设计关注点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 数据库上没有轮询负载 | 特定于数据库，并且常常需要提升的复制权限 |
| 低延迟：事务一提交，消息就开始流动 | 一个停滞的追踪器会让数据库保留日志段，这可能会耗尽磁盘 |
| 按提交顺序发布，包括跨越并发事务的情况 | 更多的基础设施：连接器、偏移量存储、监控 |
| 应用程序只插入行；服务中没有发布代码 | 比一个简单的轮询循环更难在本地进行测试 |
| 能扩展到高吞吐量 | 投递是至少一次的，所以消费者必须进行去重 |

核心矛盾在于运维的简单性与效率之间。轮询很容易推理，并且在任何能运行 SQL 的地方都能运行，但它耗费查询，增加延迟，并且在并发下会微妙地弄错顺序。日志追踪通过复用数据库自己的日志把顺序和延迟做对了，代价是依赖于必须被仔细监控的、底层的、特定于数据库的机制。如果你已经运行着 CDC 工具，这个代价大部分已经付过了。如果没有，就从轮询开始，并在你能够度量出这种需要时再切换。

## 实现要点

- **在发布之后设置检查点。** 只在代理确认之后才确认日志位置。相反的顺序会在崩溃时丢失消息。
- **预期会有重复。** 在每一条消息中包含一个唯一的消息 ID，并让消费者保持幂等；参见[幂等接收者](../幂等接收者/)。
- **按聚合设置键。** 使用聚合 ID 作为分区键，使一个订单的事件保持有序。
- **监控延迟。** 对当前日志位置与追踪器已确认位置之间的距离，以及复制槽保留的大小发出告警。
- **为槽的丢失和故障转移做好规划。** 并不是在每一种部署中，复制槽都能在一次数据库故障转移中存续下来。了解你的追踪器如何恢复，并预期在它恢复时会有一阵重复的消息。
- **让发件箱模式保持稳定。** 追踪器依赖于它。对负载进行版本化，而不是对表的形状进行版本化。
- **优先使用一个现有的追踪器。** Debezium 的发件箱事件路由器处理路由、键和头；编写你自己的日志解码器很少是值得的。

## 已知应用

- Debezium，一个开源的 CDC 平台，为 PostgreSQL、MySQL、MongoDB、SQL Server 等提供连接器，外加一个为这个模式设计的发件箱事件路由器转换。
- Chris Richardson 的 Eventuate Tram 框架包含一个 CDC 服务，它追踪 MySQL 二进制日志或 PostgreSQL WAL 来中转发件箱消息，也可以进行轮询。
- Amazon DynamoDB Streams 和 MongoDB 变更流把同样的能力作为一个受支持的 API 暴露出来，这让日志追踪成为这些数据库上天然的中继方式。
- Microsoft 记录了一个针对 Azure Cosmos DB 的事务发件箱实现，它使用 Cosmos DB 变更源来中转发件箱文档。

## 相关模式

- [事务发件箱](../事务发件箱/)：这个中继所服务的模式。
- [轮询发布者](../轮询发布者/)：定期查询发件箱表的替代中继。
- [变更数据捕获](../变更数据捕获/)：一般性的技术；日志追踪是专注于一个由刻意设计的消息组成的发件箱的 CDC。
- [预写日志](../预写日志/)：追踪器所读取的数据库机制。
- [幂等接收者](../幂等接收者/)：处理至少一次中转所产生的重复。
- [事件溯源](../事件溯源/)：当事件存储就是数据库时，追踪它的日志就能发布事件。
- [Saga 模式](../saga-模式/)：saga 的参与者依赖于可靠的事件和命令发布。
- [消息代理](../消息代理/)：被中转的消息的目的地。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 3 章，关于事务性消息传递的一节。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Transaction log tailing”，microservices.io。<https://microservices.io/patterns/data/transaction-log-tailing.html>
- Chris Richardson，“Pattern: Transactional outbox”，microservices.io。<https://microservices.io/patterns/data/transactional-outbox.html>
- Debezium 文档，“Outbox Event Router”。<https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- PostgreSQL 文档，“Logical Decoding”。<https://www.postgresql.org/docs/current/logicaldecoding.html>
- MongoDB 文档，“Change Streams”。<https://www.mongodb.com/docs/manual/changeStreams/>
- Amazon Web Services，“Change data capture for DynamoDB Streams”，Amazon DynamoDB 开发人员指南。<https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html>
- Microsoft，“Implement the Transactional Outbox pattern by using Azure Cosmos DB”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/transactional-outbox-cosmos>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 11 章“Stream Processing”。
- Wikipedia，“Change data capture”。<https://en.wikipedia.org/wiki/Change_data_capture>
