---
title: 轮询发布者
slug: 轮询发布者
category: microservices
kind: pattern
summary: 通过定期查询发件箱表中未发布的行、把它们发送到消息代理并把它们标记为已发布，来发布写入发件箱表的消息。
aliases:
  - 发件箱轮询器
  - 轮询消息中继
  - Outbox Poller
  - Polling Message Relay
tags:
  - messaging
  - microservices
  - consistency
  - databases
related:
  - 事务发件箱
  - 事务日志追踪
  - 幂等接收者
  - 变更数据捕获
  - 轮询消费者
  - 竞争消费者
  - 可靠投递
  - saga-模式
---
# 轮询发布者

## 概要

轮询发布者是一个[事务发件箱](../事务发件箱/)最简单的消息中继。一个后台进程反复地[轮询](https://en.wikipedia.org/wiki/Polling_(computer_science))发件箱表，查找尚未发布的消息，把它们发送到消息代理，然后把它们标记为已发布或者删除它们。它只需要普通的 SQL，所以它适用于任何关系数据库，代价是查询负载以及最长一个轮询间隔的延迟。

## 别名

发件箱轮询器（outbox poller）、轮询消息中继（polling message relay）。

## 意图

只使用普通的数据库查询，可靠地把一个服务提交到它的发件箱表中的消息移到消息代理上，使每一条已提交的消息最终都至少被发布一次。

## 问题

一家小型订阅企业在 MySQL 上运行着一个计费服务。当一张发票被开出时，服务必须发布 `InvoiceIssued`，使电子邮件服务可以发送它，而会计服务可以对它入账。团队已经通过惨痛的教训认识到，在数据库提交之后立即发布会在进程于两者之间死亡时丢失事件，所以他们采用了[事务发件箱](../事务发件箱/)：发票和一个发件箱行一起提交。

现在他们需要一个中继。他们考察过[事务日志追踪](../事务日志追踪/)，但他们的托管 MySQL 套餐限制了对二进制日志的访问，团队中没有人运行过一个 CDC（变更数据捕获）连接器，而他们每分钟大约只开出 40 张发票。一个需要专用集群、复制权限和新的监控的中继，对于这个问题来说是过多的机制。他们需要的是某个在他们已经部署的服务之内运行、使用他们已经拥有的数据库连接、并且任何一位工程师都能在五分钟之内读懂的东西。

## 背景与制约因素

- **可靠性。** 任何已提交的消息都不能丢失，即使中继在一个批次的中途崩溃。
- **简单性。** 中继应当易于用现有的技能和基础设施来构建、测试和运维。
- **可移植性。** 它应当适用于任何 SQL 数据库，包括隐藏了其日志的托管服务。
- **延迟。** 消息应当相当快地到达，尽管不一定要在几毫秒之内。
- **数据库负载。** 每一次轮询都是一次针对主数据库的查询。
- **并发。** 好几个服务实例可能会同时运行中继；它们绝不能相互践踏。
- **顺序。** 消费者可能需要同一个实体的消息是有序的。

## 解决方案

运行一个循环，通常在服务进程之内，或者作为它旁边的一个小工作者，每隔一个间隔做以下这些事情：

1. 开始一个事务。
2. 选择一批未发布的发件箱行，从最旧的开始，并锁定它们，使其他中继实例会跳过它们（在 PostgreSQL 和 MySQL 8 上使用 `FOR UPDATE SKIP LOCKED`）。
3. 把每一行发布到代理，并等待确认。
4. 把这些行标记为已发布（或者删除它们）。
5. 提交。

如果中继在发布之后、提交之前崩溃了，这些行仍然是未发布的，并会在下一轮中被再次发送。因此，投递是至少一次的，而消费者必须是幂等的。

参与者有：

- **服务**：在同一个本地事务中插入业务行和发件箱行。
- **发件箱表**：待处理消息的队列，带有一个让“最旧的未发布行”可以被廉价地找到的索引。
- **轮询发布者**：读取、发布并标记行的循环。
- **消息代理**：接收消息。
- **消费者**：按照[幂等接收者](../幂等接收者/)，按消息 ID 进行去重。

不要把它与[轮询消费者](../轮询消费者/)相混淆，后者是一个接收者在准备好时从一个通道中拉取消息的消息传递模式。轮询发布者位于发送一侧，轮询的是一张数据库表，而不是一个消息通道。与读取数据库自己的日志的[事务日志追踪](../事务日志追踪/)相比，轮询发布者以延迟、吞吐量和严格的提交顺序换取简单性和可移植性。

## 结构

```mermaid
sequenceDiagram
    participant S as Billing service
    participant DB as Database
    participant P as Polling publisher
    participant B as Broker
    S->>DB: BEGIN; INSERT invoice; INSERT outbox row; COMMIT
    loop every interval
        P->>DB: BEGIN; SELECT unpublished rows FOR UPDATE SKIP LOCKED
        DB-->>P: batch of rows
        P->>B: publish each message
        B-->>P: ack
        P->>DB: UPDATE outbox SET published_at = now(); COMMIT
    end
```

服务只写入它的数据库。发布者醒来，在行锁之下认领一批行，发布它们，并在持有这些锁的同一个事务中标记它们。一个并发运行的第二个发布者实例会跳过被锁定的行，转而认领下一批，所以实例以[竞争消费者](../竞争消费者/)的方式分担工作。

## 示例

这个发布者使用了 node-postgres 和 KafkaJS。它在有积压时快速轮询，在表为空时进行退避，并且可以安全地在服务的每一个实例中运行。

```typescript
import type { Pool } from "pg";
import type { Producer } from "kafkajs";

/*
CREATE TABLE outbox (
  id             uuid PRIMARY KEY,
  aggregate_type text        NOT NULL,
  aggregate_id   text        NOT NULL,
  event_type     text        NOT NULL,
  payload        jsonb       NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  published_at   timestamptz
);
CREATE INDEX outbox_unpublished ON outbox (created_at) WHERE published_at IS NULL;
*/

interface OutboxRow {
  id: string;
  aggregate_type: string;
  aggregate_id: string;
  event_type: string;
  payload: unknown;
}

export interface PollingPublisherOptions {
  batchSize: number;
  idleDelayMs: number;   // wait when nothing was found
  busyDelayMs: number;   // wait between full batches
}

export class PollingPublisher {
  private stopped = false;

  constructor(
    private readonly pool: Pool,
    private readonly producer: Producer,
    private readonly options: PollingPublisherOptions,
  ) {}

  async run(): Promise<void> {
    while (!this.stopped) {
      let published = 0;
      try {
        published = await this.publishBatch();
      } catch (error) {
        console.error("outbox publish failed; will retry", error);
      }
      const delay = published === this.options.batchSize ? this.options.busyDelayMs : this.options.idleDelayMs;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  stop(): void {
    this.stopped = true;
  }

  async publishBatch(): Promise<number> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query<OutboxRow>(
        `SELECT id, aggregate_type, aggregate_id, event_type, payload
           FROM outbox
          WHERE published_at IS NULL
          ORDER BY created_at
          LIMIT $1
          FOR UPDATE SKIP LOCKED`,
        [this.options.batchSize],
      );
      if (rows.length === 0) {
        await client.query("COMMIT");
        return 0;
      }

      // Group by topic so each send is one request per topic.
      await this.producer.sendBatch({
        topicMessages: groupByTopic(rows).map(([topic, batch]) => ({
          topic,
          messages: batch.map((row) => ({
            key: row.aggregate_id,
            value: JSON.stringify(row.payload),
            headers: { messageId: row.id, eventType: row.event_type },
          })),
        })),
      });

      await client.query("UPDATE outbox SET published_at = now() WHERE id = ANY($1::uuid[])", [
        rows.map((row) => row.id),
      ]);
      await client.query("COMMIT");
      return rows.length;
    } catch (error) {
      await client.query("ROLLBACK"); // rows stay unpublished and are retried
      throw error;
    } finally {
      client.release();
    }
  }
}

function groupByTopic(rows: readonly OutboxRow[]): [string, OutboxRow[]][] {
  const groups = new Map<string, OutboxRow[]>();
  for (const row of rows) {
    const topic = `${row.aggregate_type}-events`;
    groups.set(topic, [...(groups.get(topic) ?? []), row]);
  }
  return [...groups.entries()];
}

// Usage: started alongside the HTTP server in every billing-service instance.
await kafkaProducer.connect();
const publisher = new PollingPublisher(pool, kafkaProducer, {
  batchSize: 100,
  idleDelayMs: 500,
  busyDelayMs: 0,
});
void publisher.run();
process.on("SIGTERM", () => publisher.stop());
```

`pool` 和 `kafkaProducer` 是服务现有的数据库连接池和一个 KafkaJS 生产者。部分索引让“未发布”查询即使在表中有数百万已发布的行时也保持廉价。一个单独的清理作业会删除发布已超过几天的行，这让表保持很小，并留下一条用于调试的简短审计线索。

## 何时使用

- 你使用一个[事务发件箱](../事务发件箱/)，而消息量是低到中等的，比如每秒最多几百条消息。
- 几百毫秒到几秒钟的延迟是可以接受的。
- 你无法或者不想访问数据库的事务日志（托管数据库、有限的权限、没有 CDC 经验）。
- 你希望中继存在于服务自己的代码库中，并用它普通的集成测试进行测试。
- 你刚开始使用发件箱，并且想要最简单的正确中继，同时保留之后转向日志追踪的选项。

## 何时不使用

- 吞吐量高到轮询查询会明显地与业务工作负载相互竞争。
- 消费者需要严格的全局提交顺序。并发的事务可能会以不同于 `created_at` 的顺序提交，而多个发布者实例会交错地处理批次。
- 延迟要求在几毫秒的级别。更快地轮询主要只是在消耗数据库的容量。
- 你已经在运维 CDC 基础设施；那么[事务日志追踪](../事务日志追踪/)几乎是免费的，并且在延迟和顺序上严格地更好。
- 根本没有发件箱，而你只是想把表变更流式传输到另一个系统。那是[变更数据捕获](../变更数据捕获/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 适用于任何 SQL 数据库和普通的权限 | 给主数据库增加了持续的查询负载 |
| 易于构建、阅读、测试和调试 | 最长一个轮询间隔的延迟 |
| 在现有的服务之内运行；没有新的基础设施 | 顺序是近似的，尤其是在有好几个发布者实例时 |
| 带有 `SKIP LOCKED` 的行锁让所有实例分担工作 | 发件箱表需要清理才能保持小而快 |
| 失败处理就是普通的事务和重试 | 投递是至少一次的，所以消费者必须进行去重 |

核心矛盾在于简单性与效率之间。轮询发布者一遍又一遍地询问数据库“有新东西吗？”，当答案通常是否定的时候，这是一种浪费；而当答案是“很多”时，它又太慢了。作为交换，它不需要权限，不需要连接器，也不需要新的运维技能。对于大多数发布适量消息的服务来说，这个交换是极好的。度量查询成本和端到端延迟，并在数字告诉你需要时才转向日志追踪，而不是在那之前。

## 实现要点

- **在一个事务中先发布，再标记。** 先标记后发布会在崩溃时丢失消息。在提交之前一直持有行锁，可以防止并发的发布者在正常情况下重复发送。
- **为查询建立索引。** 一个针对未发布行的部分索引（或者一张单独的待处理表）能让轮询在表增长时保持廉价。
- **在空闲时退避。** 自适应的延迟在安静的时段降低负载，而不会损害突发期间的吞吐量。
- **在需要时保持每个实体的顺序。** 使用聚合 ID 作为代理的分区键。如果在有好几个实例时严格的按聚合顺序很重要，就运行一个单一的发布者（用一个租约或咨询锁选举出来），或者按聚合来认领行。
- **预期会有重复。** 每一条消息都携带一个唯一的 ID；消费者记录已处理的 ID，就像在[幂等接收者](../幂等接收者/)中那样。
- **留意积压。** 对未发布行的数量以及最旧的未发布行的年龄发出告警。不断增长的积压是代理中断或发布者卡住的第一个迹象。
- **处理毒消息。** 如果有一行总是发布失败（太大、无效的主题），记录错误并把它移到一旁，而不是永远阻塞这个批次。
- **不要在长时间的等待期间持有事务。** 使用一个代理超时，使一个缓慢的代理不会无限期地保持锁和连接处于打开状态。

## 已知应用

- Chris Richardson 的 Eventuate Tram 框架为它的 CDC 服务支持一种轮询模式，作为日志追踪的替代方案。
- NServiceBus 的发件箱功能在同一个事务中把外发的消息存储在业务数据库中，并在之后分发它们，这是一个内置于框架中的、密切相关的设计。
- 许多团队使用 PostgreSQL 或 MySQL 的 `SKIP LOCKED` 查询，直接在他们的服务中实现轮询发布者，这就是为什么两个数据库的文档都把 `SKIP LOCKED` 描述为适合类似队列的表。

## 相关模式

- [事务发件箱](../事务发件箱/)：这个中继所补全的模式。
- [事务日志追踪](../事务日志追踪/)：读取数据库日志的替代中继；更好的延迟和顺序，更多的机制。
- [幂等接收者](../幂等接收者/)：在消费一侧是必需的，因为投递是至少一次的。
- [变更数据捕获](../变更数据捕获/)：流式传输数据库变更的一般性技术，日志追踪把它应用于发件箱。
- [轮询消费者](../轮询消费者/)：一个不同的模式，在接收一侧轮询一个消息通道。
- [竞争消费者](../竞争消费者/)：描述了好几个发布者实例如何使用行锁来分担发件箱。
- [可靠投递](../可靠投递/)：发件箱和中继一起提供的属性。
- [Saga 模式](../saga-模式/)：saga 的步骤依赖于它们的事件和命令的可靠发布。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 3 章，关于事务性消息传递的一节。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Polling publisher”，microservices.io。<https://microservices.io/patterns/data/polling-publisher.html>
- Chris Richardson，“Pattern: Transactional outbox”，microservices.io。<https://microservices.io/patterns/data/transactional-outbox.html>
- PostgreSQL 文档，“SELECT”，关于锁定子句和 `SKIP LOCKED` 的一节。<https://www.postgresql.org/docs/current/sql-select.html>
- Microsoft，“Implement the Transactional Outbox pattern by using Azure Cosmos DB”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/transactional-outbox-cosmos>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年，“Guaranteed Delivery”和“Polling Consumer”。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 11 章“Stream Processing”。
- Wikipedia，“Polling (computer science)”。<https://en.wikipedia.org/wiki/Polling_(computer_science)>
