---
title: 事务发件箱
slug: 事务发件箱
category: distributed-systems
kind: pattern
summary: 在与业务变更相同的数据库事务中，把外发消息写入一张发件箱表，然后从那张表把它们发布到代理，使状态和消息永远不会不一致。
aliases:
  - 发件箱
  - 发件箱模式
  - Outbox
  - Outbox pattern
tags:
  - distributed-systems
  - microservices
  - messaging
  - consistency
  - reliability
related:
  - 事务收件箱
  - 轮询发布者
  - 事务日志追踪
  - 变更数据捕获
  - saga-模式
  - 领域事件
  - 可靠投递
  - 幂等接收者
---
# 事务发件箱

## 概要

一个既改变它的数据库、又发布一条消息的服务，会面临双写问题：一次写入可能成功，而另一次失败。事务发件箱通过在与业务变更相同的本地[数据库事务](https://en.wikipedia.org/wiki/Database_transaction)之内把消息插入一张发件箱表来消除这个问题。一个单独的中继进程读取发件箱，并把每一条消息发布到[消息代理](https://en.wikipedia.org/wiki/Message_broker)，不断重试，直到代理接受它为止。

## 别名

发件箱（Outbox）、发件箱模式（Outbox pattern）。较老的消息传递文献在“存储转发”（store and forward）以及[可靠投递](../可靠投递/)的生产者一侧之下描述了同样的思想。

## 意图

保证一条消息当且仅当产生它的数据库事务提交时才会被发布，而无需一个横跨数据库和代理的分布式事务。

## 问题

一个订单服务保存了一个新的订单，并发布一个 `OrderPlaced` 事件，使库存、计费和电子邮件服务可以作出反应。自然的初稿看起来是这样的：开始一个事务，插入订单，提交，然后调用 `broker.publish(...)`。

现在逐一走过故障情况。如果进程在提交之后、发布之前崩溃了、被重新部署了，或者失去了它的网络连接，订单就存在了，而下游没有人会听说它。库存永远不会被预留，客户也永远不会收到一封确认。把顺序颠倒过来（先发布，再提交），你就会得到相反的缺陷：提交因为一次约束违反或一次死锁而失败了，而下游服务根据一个并不存在的订单采取了行动。把发布包装在打开的事务之内也无济于事：代理在数据库决定是否提交之前就已经接受了这条消息。

教科书式的解决办法是使用[两阶段提交](../两阶段提交/)，在数据库和代理之间进行一个分布式事务。在实践中，大多数现代代理（Apache Kafka、Amazon SQS、大多数云上的发布/订阅服务）都不参与 XA 事务，而那些参与的代理要在延迟和运维脆弱性上为之付出代价。你需要在两个不会相互协调的系统之间实现原子性。

## 背景与制约因素

- **数据库和代理是两个独立的系统。** 没有共享的事务，而一次崩溃可能落在任意两次写入之间。
- **丢失消息是不可接受的。** 下游服务、[Saga 模式](../saga-模式/)和读模型依赖于每一次状态变更都被通告出来。
- **幽灵消息同样糟糕。** 一条描述一个被回滚的变更的消息会损坏下游的状态。
- **请求路径应当保持快速。** 用户不应当等待一次代理往返，而一次代理中断也不应当让服务停止接受订单。
- **顺序常常很重要。** 消费者通常期望关于一个实体的事件按照它们发生的顺序到来。
- **恰好一次投递是不可能提供的。** 任何实用的方案都至少投递一次，所以消费者必须能够应对重复。

## 解决方案

把数据库当作状态和发布意图两者的唯一事实来源。在改变业务数据的同一个本地事务中，向一张 `outbox` 表插入一行描述消息的数据：一个 ID、目标主题、一个分区或聚合键、负载以及一个创建时间戳。要么两行都提交，要么都不提交。

然后，一个消息中继把行从发件箱移动到代理。它发布每一行，等待代理的确认，然后才把这一行标记为已发布（或者删除它）。如果中继在发布之后、标记之前崩溃了，这一行会在重启时被再次发布。这个重复就是永远不丢失一条消息的代价。

有两种常见的方式来构建中继：

- **[轮询发布者](../轮询发布者/)：** 中继定期地查询发件箱中未发布的行。简单、可移植，并且适用于任何数据库，代价是轮询负载和一些延迟。
- **[事务日志追踪](../事务日志追踪/)：** 中继通过[变更数据捕获](../变更数据捕获/)读取数据库的提交日志（PostgreSQL 的预写日志、MySQL 的 binlog），并把被插入的发件箱行变成消息。延迟更低，没有轮询查询，但需要更多的基础设施。

参与者有：

- **业务服务**：执行状态变更，并在同一个事务中写入发件箱行。
- **发件箱表**：为等待发布的消息提供持久的、有序的存储。
- **消息中继**：读取发件箱，发布到代理，并记录进度。
- **消息代理**：把消息投递给订阅者。
- **消费者**：幂等地处理消息，因为投递是至少一次的。[事务收件箱](../事务收件箱/)是消费者一侧的对应物。

## 结构

```mermaid
flowchart LR
    C[Client] -->|place order| S[Order service]
    subgraph DB[Order database, one local transaction]
        T[(orders)]
        O[(outbox)]
    end
    S -->|insert order| T
    S -->|insert OrderPlaced| O
    R[Message relay] -->|poll or tail log| O
    R -->|publish, await ack| B[[Message broker]]
    R -->|mark published| O
    B --> I[Inventory service]
    B --> E[Email service]
```

订单服务从不与代理对话。它一起提交订单和发件箱行，所以任何时刻的一次崩溃都会让两者要么都存在、要么都不存在。中继按照它自己的节奏运行：它读取已提交的发件箱行，发布它们，并记录哪些已经完成。订阅者至少一次地收到每一个事件，通常是按每个聚合的顺序。

## 示例

这个示例使用了一个与常见 PostgreSQL 驱动的形态相匹配的最小 SQL 客户端接口。订单服务在一个事务中写入订单及其事件。

```typescript
interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}
interface Database {
  transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T>;
}

interface OutboxMessage {
  id: string;
  topic: string;
  aggregateId: string; // used as the partition key to keep per-order ordering
  type: string;
  payload: unknown;
}

async function appendToOutbox(tx: SqlClient, message: OutboxMessage): Promise<void> {
  await tx.query(
    `INSERT INTO outbox (id, topic, aggregate_id, type, payload, created_at)
     VALUES ($1, $2, $3, $4, $5, now())`,
    [message.id, message.topic, message.aggregateId, message.type, JSON.stringify(message.payload)],
  );
}

interface PlaceOrderCommand {
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function placeOrder(db: Database, command: PlaceOrderCommand): Promise<string> {
  const orderId = crypto.randomUUID();
  const totalCents = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO orders (id, customer_id, status, total_cents) VALUES ($1, $2, 'placed', $3)`,
      [orderId, command.customerId, totalCents],
    );
    for (const line of command.lines) {
      await tx.query(
        `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)`,
        [orderId, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    await appendToOutbox(tx, {
      id: crypto.randomUUID(),
      topic: "orders",
      aggregateId: orderId,
      type: "OrderPlaced",
      payload: { orderId, customerId: command.customerId, lines: command.lines, totalCents },
    });
  });

  return orderId; // no broker call on the request path
}
```

中继是一个轮询发布者。`FOR UPDATE SKIP LOCKED` 让好几个中继实例可以分担工作，而不会并发地把同一行发布两次，而批次按照创建顺序被发布。

```typescript
interface MessagePublisher {
  // Resolves only after the broker has durably accepted the message.
  publish(topic: string, key: string, message: { id: string; type: string; body: string }): Promise<void>;
}

interface OutboxRow {
  id: string;
  topic: string;
  aggregate_id: string;
  type: string;
  payload: string;
}

export class OutboxRelay {
  private stopped = false;

  constructor(
    private readonly db: Database,
    private readonly publisher: MessagePublisher,
    private readonly batchSize = 100,
    private readonly idleDelayMs = 500,
  ) {}

  async runForever(): Promise<void> {
    while (!this.stopped) {
      const published = await this.publishBatch().catch((error: unknown) => {
        console.error("outbox relay batch failed", error);
        return 0;
      });
      if (published === 0) await new Promise((r) => setTimeout(r, this.idleDelayMs));
    }
  }

  stop(): void {
    this.stopped = true;
  }

  async publishBatch(): Promise<number> {
    return this.db.transaction(async (tx) => {
      const { rows } = await tx.query<OutboxRow>(
        `SELECT id, topic, aggregate_id, type, payload::text AS payload
           FROM outbox
          WHERE published_at IS NULL
          ORDER BY created_at, id
          LIMIT $1
          FOR UPDATE SKIP LOCKED`,
        [this.batchSize],
      );
      for (const row of rows) {
        // If this throws, the transaction rolls back and the rows stay unpublished.
        await this.publisher.publish(row.topic, row.aggregate_id, {
          id: row.id,
          type: row.type,
          body: row.payload,
        });
      }
      if (rows.length > 0) {
        await tx.query(`UPDATE outbox SET published_at = now() WHERE id = ANY($1)`, [rows.map((r) => r.id)]);
      }
      return rows.length;
    });
  }
}

declare const db: Database;
declare const kafkaPublisher: MessagePublisher;

const relay = new OutboxRelay(db, kafkaPublisher);
void relay.runForever();
await placeOrder(db, { customerId: "cus-311", lines: [{ sku: "KB-TKL-RED", quantity: 1, unitPriceCents: 12_900 }] });
```

注意当代理接受了一个批次的前三条消息、然后在第四条上失败时会发生什么：整个批次会回滚，所以前三条会在下一轮中被再次发布。因此每一个消费者都必须根据消息的 `id` 进行去重，而中继会原封不动地转发这个 `id`。

## 何时使用

- 一个服务必须改变它自己的数据库，并把那个变更通知给其他服务，而丢失或捏造一个通知会造成真正的危害。
- 你的代理无法与你的数据库一起参与一个分布式事务，而这是通常的情况。
- 你运行着 [Saga 模式](../saga-模式/)或事件驱动的工作流，其中每一个步骤都提交本地状态，然后发出下一个命令或事件。
- 你希望服务在代理宕机时继续接受写入，并在它恢复时发布积压的消息。
- 你发布由聚合引发的[领域事件](../领域事件/)，并希望它们与聚合原子地被存储。

## 何时不使用

- 消息是尽力而为的，例如一个缓存预热提示或一次指标探测，而偶尔的丢失是可以接受的。直接发布。
- 服务使用[事件溯源](../事件溯源/)，其中事件存储已经就是状态的记录，并且可以被订阅者读取；一个发件箱会重复它。
- 数据存储没有横跨业务数据和发件箱的事务（某些键值存储）。转而寻找一个原生的变更流，或者重新组织写入。
- 消费者需要在同一个请求之内同步地得到消息。中间隔着一个队列，无论有没有发件箱，都无法给你这一点。
- 代理和数据库是同一个系统，并且已经一起提交了，例如同一个数据库中一张被直接消费的队列表。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 只需一个本地事务，状态变更和消息就是原子的 | 投递变成了至少一次，所以每一个消费者都必须是幂等的 |
| 请求路径不依赖于代理的可用性 | 在提交与发布之间增加了延迟（轮询间隔或日志滞后） |
| 适用于任何代理，包括那些没有 XA 支持的代理 | 发件箱表需要索引、清理和监控 |
| 当中继按顺序发布时，保持每个聚合的顺序 | 一个单一的有序中继会限制吞吐量；扩展它则有重新排序的风险 |
| 消息可以从数据库中被检查和重放 | 日志追踪增加了需要运维的变更数据捕获基础设施 |

核心矛盾在于可靠性与简洁性之间。一次直接的发布只是一行代码，并且几乎在所有时候都是正确的；发件箱增加了一张表、一个中继进程，以及每一个消费者处理重复的义务，以覆盖两次写入之间的那个缺口中罕见的崩溃。对于任何与财务、库存相关或者为一个 Saga 提供数据的东西来说，那种罕见的崩溃在规模化时一定会发生，所以额外的机制物有所值。按每一种消息类型进行决定，并诚实地面对一条丢失的消息会造成多大的代价。

## 实现要点

- **清理发件箱。** 按计划删除或归档已发布的行。一个不断增长的发件箱会减慢中继的查询，并让备份膨胀。
- **为中继查询建立索引。** 一个针对未发布行的部分索引（`WHERE published_at IS NULL`）可以让轮询保持廉价。
- **按键而不是全局地保持顺序。** 以聚合 ID 作为分区键进行发布。如果你对中继进行分片，就按聚合 ID 分片，使一个订单的事件保留在一个中继上。
- **留意毒消息。** 一条被代理永久拒绝的消息（太大、无效的主题）会永远阻塞这个批次。对尝试次数进行计数，并把持续的失败移到一张[死信通道](../死信通道/)表中，并发出告警。
- **不要让事务保持打开太久。** 像示例中那样在一个数据库事务之内进行发布，会在代理调用期间一直持有行锁。小的批次可以让这一点保持廉价。另一种选择是用一个租约列认领行，在事务之外进行发布，然后再标记它们。
- **把事件与表分离开来。** 存储一个经过深思熟虑的、带版本的消息负载，而不是一行数据的转储。发件箱是你的公共契约的一部分。
- **监控滞后。** 对最老的未发布行的存在时长发出告警；这是中继最好的单一健康信号。
- **与相邻的模式区分开来。** [轮询发布者](../轮询发布者/)和[事务日志追踪](../事务日志追踪/)是实现中继的方式，而不是发件箱的替代方案。直接在业务表上进行的[变更数据捕获](../变更数据捕获/)无需发件箱就能发布行变更，但这会让消费者与你的模式耦合。[事务收件箱](../事务收件箱/)解决的是消费一侧的镜像问题。

## 已知应用

- Debezium 提供了一个 Outbox Event Router，它把从数据库日志中捕获到的对一张发件箱表的插入变成 Kafka 消息。
- NServiceBus 有一个内建的 Outbox 功能，它把外发消息与处理器的数据库事务一起存储，并且还会对传入的消息进行去重。
- MassTransit 为 Entity Framework Core 和 MongoDB 提供了事务发件箱支持。
- 由 Chris Richardson 开发的 Eventuate Tram 用轮询和日志追踪两种中继实现了发件箱。
- Microsoft 的 Azure 架构中心记录了一个在 Azure Cosmos DB 上使用事务批处理和变更源实现发件箱的方案。

## 相关模式

- [事务收件箱](../事务收件箱/)：消费者一侧的对应物，它对收到的消息进行去重和记录。
- [轮询发布者](../轮询发布者/)：实现中继的一种方式，通过查询发件箱。
- [事务日志追踪](../事务日志追踪/)：另一种方式，通过读取数据库的提交日志。
- [变更数据捕获](../变更数据捕获/)：日志追踪的底层技术。
- [Saga 模式](../saga-模式/)：依赖于发件箱，使每一个步骤的状态变更和下一条消息一起提交。
- [领域事件](../领域事件/)：最常被写入发件箱的那种消息。
- [可靠投递](../可靠投递/)：代理一侧的持久性，发件箱把它向回延伸到了生产者之中。
- [幂等接收者](../幂等接收者/)：消费者所需要的东西，因为发件箱至少投递一次。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 3 章“Interprocess communication in a microservice architecture”。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Transactional outbox”，microservices.io。<https://microservices.io/patterns/data/transactional-outbox.html>
- Chris Richardson，“Pattern: Polling publisher”，microservices.io。<https://microservices.io/patterns/data/polling-publisher.html>
- Chris Richardson，“Pattern: Transaction log tailing”，microservices.io。<https://microservices.io/patterns/data/transaction-log-tailing.html>
- Gunnar Morling，“Reliable Microservices Data Exchange With the Outbox Pattern”，Debezium 博客，2019 年。<https://debezium.io/blog/2019/02/19/reliable-microservices-data-exchange-with-the-outbox-pattern/>
- Debezium 文档，“Outbox Event Router”。<https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- Microsoft，“Transactional Outbox pattern with Azure Cosmos DB”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos>
- Particular Software，NServiceBus 文档，“Outbox”。<https://docs.particular.net/nservicebus/outbox/>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年，“Guaranteed Delivery”和“Transactional Client”。<https://www.enterpriseintegrationpatterns.com/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 11 章“Stream Processing”。
