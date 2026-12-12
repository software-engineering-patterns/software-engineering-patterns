---
title: 变更数据捕获
slug: 变更数据捕获
category: data
kind: pattern
summary: 把一个数据库中每一次已提交的插入、更新和删除，变成一个其他系统可以消费的、有序的变更事件流。
aliases:
  - CDC
  - 基于日志的变更捕获
  - Log-based change capture
tags:
  - data-integration
  - streaming
  - databases
  - event-driven
related:
  - 事务日志追踪
  - 事务发件箱
  - 轮询发布者
  - 事件溯源
  - 预写日志
  - 抽取-转换-加载
  - 事件携带状态转移
  - 幂等接收者
---
# 变更数据捕获

## 概要

变更数据捕获（CDC）观察一个数据库，并按提交顺序为你所关心的行的每一次已提交的变更发出一个事件。最健壮的形式读取数据库自己的事务日志，所以它能看到来自任何应用程序的每一次写入，而无需修改进行写入的代码。诸如搜索索引、缓存、数据仓库和其他服务之类的下游系统订阅这个流，并让它们自己保持最新。

## 别名

CDC、基于日志的变更捕获（log-based change capture）。也存在基于触发器和基于查询的变体，而特定于数据库的名字包括逻辑解码（PostgreSQL）、binlog 复制（MySQL）、变更流（MongoDB）以及变更源（Azure Cosmos DB）。

## 意图

让已经在一个记录系统中发生的变更，作为一个可靠的、有序的事件流变得可用，使派生的数据可以被持续地保持最新，而无需双重写入、批量导出，或者对每一个写入者进行修改。

## 问题

一个交易市场把它的商品刊登保存在 PostgreSQL 中。另外三个系统需要知道刊登何时发生变化：搜索集群、位于刊登 API 之前的一个 Redis 缓存，以及定价团队所使用的数据仓库。

第一种方法是双重写入：在每一次 `UPDATE listings` 之后，刊登服务还会调用搜索引擎并删除缓存键。它是可行的，直到它不可行为止。当搜索引擎超时时，数据库提交已经发生了，所以搜索现在显示的是旧的价格。一个卖家工具服务和一个每晚的重新定价作业也直接写入 `listings`，而它们都不知道搜索或缓存。客户在搜索中看到了几个小时之前就已经下架的商品。

第二种方法是一次每晚的 [ETL](https://en.wikipedia.org/wiki/Extract,_transform,_load) 导出：`SELECT * FROM listings WHERE updated_at > :last_run`。它完全遗漏了删除（被删除的行没有 `updated_at`），它遗漏了那些代码忘记触碰 `updated_at` 的更新，而数据仓库落后了一天。改为每分钟运行一次，就会用扫描猛烈冲击数据库。

这些变更中的每一个都已经被可靠地、按顺序地记录在数据库的[预写日志](https://en.wikipedia.org/wiki/Write-ahead_logging)之中。数据库把它用于崩溃恢复和复制。问题在于如何获取它。

## 背景与制约因素

- **好几个系统从一个来源派生数据。** 搜索、缓存、分析和其他服务各自都需要它们自己的视图。
- **双重写入不是原子的。** 从应用程序代码中先写入一个数据库、然后写入另一个系统，每当第二次写入失败时就会让它们不一致。
- **并不是每一个写入者都在你的控制之下。** 批处理作业、管理脚本和其他服务直接写入表。
- **删除以及每一次中间的更新都很重要**，对某些消费者来说是这样，例如审计和数据仓库的历史。
- **新鲜度很重要。** 是分钟或秒级，而不是一次每晚的批处理。
- **源数据库不能因此受苦。** 轮询查询会增加负载；读取日志要廉价得多。
- **表模式是内部细节。** 把它们暴露给许多消费者，会把那些消费者与来源的数据模型耦合在一起。

## 解决方案

把一个 CDC 连接器附加到源数据库上。连接器通过数据库的复制接口读取事务日志，把每一次已提交的变更解码为一个结构化的事件，并把事件发布到一个持久的、有序的日志之中，例如 Apache Kafka，按主键进行分区，使对一行的所有变更都保持有序。消费者按照它们自己的节奏读取，跟踪它们自己的位置，并以幂等的方式应用变更。

一个变更事件通常包含：

- **操作**：创建、更新、删除或快照读取。
- 行的**之前和之后的映像**（之前的映像取决于数据库的配置）。
- **来源位置**：日志序列号或 binlog 位置，它提供了顺序，并支持恢复。
- **元数据**：表、事务 ID 和提交时间戳。

参与者有：

- **源数据库**：记录系统，被配置为保留并为复制暴露它的日志。
- **CDC 连接器**：读取日志，对现有的行进行一次初始的一致性快照，并发出变更事件，在重启之间记住它的位置。
- **变更日志**：持久的、分区的事件流。
- **消费者**：以幂等的方式应用变更的索引器、缓存失效器、数据仓库加载器以及其他服务。

有三种捕获变更的方式，而它们并不同样好。**基于日志的 CDC** 读取事务日志：完整、有序、开销低，并且能看到删除。**基于触发器的 CDC** 通过数据库触发器把变更写入一张影子表：完整，但它给每一个事务增加了写入开销。**基于查询的 CDC** 轮询带有更新的时间戳的行：简单，但它会遗漏删除和中间的更新。这个页面主要是关于基于日志的 CDC。

要清楚 CDC 与它的邻居之间的关系。[事务日志追踪](../事务日志追踪/)是使用同样的机制来发布一个服务写入一张发件箱表的消息的微服务模式；它是应用于一个[事务发件箱](../事务发件箱/)的 CDC。区别很重要：业务表上的 CDC 把表模式暴露为一个公开的契约，而发件箱上的 CDC 发布的是服务有意设计的事件。[轮询发布者](../轮询发布者/)是基于查询的替代方案。[事件溯源](../事件溯源/)让事件成为事实来源；CDC 根据仍然是事实来源的状态派生出事件。

## 结构

```mermaid
flowchart LR
    W1[Listing service] -->|SQL writes| DB[(PostgreSQL)]
    W2[Repricing job] -->|SQL writes| DB
    DB -->|write-ahead log via logical replication| C[CDC connector]
    C -->|change events keyed by row| K[[Change log topic]]
    K --> S[Search indexer]
    K --> R[Cache invalidator]
    K --> WH[Warehouse loader]
```

写入者没有做任何特别的事情；它们向数据库提交。连接器从日志中读取已提交的变更，包括重新定价作业的写入，并按提交顺序发布它们。每一个消费者都保留它自己的偏移量，所以一个缓慢的数据仓库加载器不会延迟搜索，而一个新的消费者可以从一个新的快照开始。

## 示例

下面的事件遵循 Debezium 所使用的信封形态，Debezium 是一个被广泛使用的开源 CDC 平台：`before`、`after`、`op`，以及一个带有日志位置的 `source` 块。消费者让一个搜索索引和一个缓存与 `listings` 表保持同步。

```typescript
type Op = "c" | "u" | "d" | "r"; // create, update, delete, snapshot read

interface ListingRow {
  id: string;
  seller_id: string;
  title: string;
  price_cents: number;
  status: "active" | "paused" | "removed";
}

interface ChangeEvent<Row> {
  before: Row | null;
  after: Row | null;
  op: Op;
  ts_ms: number;
  source: { table: string; lsn: number; txId: number; snapshot?: string };
}

// The consumer abstraction: at-least-once delivery, ordered per key.
interface ChangeRecord<Row> {
  key: string;
  value: ChangeEvent<Row> | null; // null value is a tombstone that follows a delete
  commit(): Promise<void>;
}

interface SearchIndex {
  // Applies the document only if sourceLsn is newer than the stored one.
  upsertIfNewer(doc: { id: string; title: string; priceCents: number; sellerId: string; sourceLsn: number }): Promise<void>;
  deleteIfNewer(id: string, sourceLsn: number): Promise<void>;
}

interface Cache {
  delete(key: string): Promise<void>;
}

export class ListingChangeConsumer {
  constructor(
    private readonly search: SearchIndex,
    private readonly cache: Cache,
  ) {}

  async handle(record: ChangeRecord<ListingRow>): Promise<void> {
    const event = record.value;
    if (event !== null) await this.apply(event);
    await record.commit(); // only after the change is applied, so a crash means redelivery, not loss
  }

  private async apply(event: ChangeEvent<ListingRow>): Promise<void> {
    const lsn = event.source.lsn;
    const row = event.after ?? event.before;
    if (!row) return; // nothing usable, for example a delete without a before image configured

    await this.cache.delete(`listing:${row.id}`);

    const after = event.op === "d" ? null : event.after;
    if (!after || after.status !== "active") {
      await this.search.deleteIfNewer(row.id, lsn);
      return;
    }
    await this.search.upsertIfNewer({
      id: after.id,
      title: after.title,
      priceCents: after.price_cents,
      sellerId: after.seller_id,
      sourceLsn: lsn,
    });
  }
}

// Wiring with a generic consumer loop:
export async function runListingIndexer(
  records: AsyncIterable<ChangeRecord<ListingRow>>,
  consumer: ListingChangeConsumer,
): Promise<void> {
  for await (const record of records) {
    await consumer.handle(record);
  }
}
```

这里有几个细节承载着正确性。消费者只在应用了一次变更之后才提交它的位置，所以它得到的是至少一次的投递。因为会发生重新投递，所以两个索引操作都以日志序列号为条件，这让它们可以安全地重复，并且在一次快照重放了索引已经拥有的行时也是安全的（一个[幂等接收者](../幂等接收者/)）。一个被重新定价作业暂停的刊登会从搜索中消失，即使重新定价作业对搜索一无所知。而缓存被失效而不是被更新，这让这个消费者保持简单，并把重新填充留给读取路径。在生产环境中，检查你的连接器如何编码大的日志位置；有些是 64 位的值，你应当把它们作为 `bigint` 或字符串进行比较。

## 何时使用

- 好几个下游系统（搜索、缓存、数据仓库、其他服务）必须与一个数据库保持同步，而双重写入已被证明是不可靠的。
- 你不控制的写入者修改了源表，所以应用程序层面的钩子无法看到每一次变更。
- 你需要删除以及中间的更新，而不只是最新的状态，例如为了审计或数据仓库的历史。
- 你希望以对源数据库最小的负载实现近实时的传播。
- 你正在系统之间迁移数据，例如在一次绞杀者风格的迁移期间，并需要新的存储持续地跟踪旧的存储。

## 何时不使用

- 下游的消费者需要有意义的业务事件（“OrderShipped”），而不是行的差异。改为通过一个[事务发件箱](../事务发件箱/)发布领域事件，或者只对发件箱表应用 CDC。
- 你会把内部的表作为一个隐式的契约暴露给其他团队。每一次列的改名对他们来说都会变成一次破坏性的变更。
- 你的数据库或托管环境不允许你访问事务日志，而触发器会增加不可接受的写入开销。
- 一次每日的批处理确实就足够好了。[抽取-转换-加载](../抽取-转换-加载/)作业比一个流式管道更容易运维。
- 只有一个消费者，在同一个服务之中，它可以在同一个事务之中被更新。那就那样做。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 捕获来自每一个写入者的每一次已提交的变更，无需修改应用程序 | 增加了需要运维的连接器、一个日志平台以及消费者 |
| 变更在几秒钟之内按提交顺序到达 | 暴露了物理的表结构；模式变更会波及消费者 |
| 与轮询相比，对来源的负载很低 | 日志保留和复制槽必须被管理，否则源数据库的磁盘可能会被填满 |
| 消除了双重写入及其不一致 | 事件描述的是行，而不是意图；消费者必须推断含义 |
| 消费者是解耦的，并且可以根据一个快照进行重放或重建 | 至少一次的投递要求幂等的、能感知顺序的消费者 |

核心矛盾在于完整性与耦合之间。基于日志的 CDC 能看到一切，而这正是它对于保持派生数据的正确如此有用的原因。它也发布了你的内部模式，而这正是它作为团队之间的一个集成契约存在风险的原因。对于你自己拥有并由你自己派生的数据（你自己的搜索索引、你自己的缓存、你自己的数据仓库表），可以自由地使用原始表 CDC，而在你与其他团队之间，放置一个有意设计的事件契约，通常是一个发件箱。

## 实现要点

- **规划初始快照。** 连接器在流式传输之前读取现有的行；对于大型的表，那需要数小时，并且必须与日志保留进行协调，使其间没有任何变更丢失。
- **关注复制槽和日志保留。** 在 PostgreSQL 中，一个不活跃的逻辑复制槽会阻止服务器丢弃旧的日志段，而磁盘使用量会不断增长，直到这个槽被消费或被删除。
- **有意地配置之前的映像。** 有些数据库在更新和删除的之前映像中只包含主键，除非另行配置。
- **按主键为事件设置键**，使对一行的每一次变更都按顺序落入同一个分区。
- **处理模式演进。** 在消费者一侧使用一个模式注册中心或一个[容错读取者](../容错读取者/)，并像任何其他 API 变更一样公布列的变更。
- **让消费者是幂等的并且能感知顺序**，使用日志位置或行版本，就像示例中那样。
- **在靠近来源的地方进行过滤和转换。** 在连接器配置中，而不是在每一个消费者中，丢弃消费者不应当看到的列，例如个人数据。
- **监控端到端的滞后**，从提交时间到消费者应用的时间，而不只是连接器的健康状况。

## 已知应用

- Debezium 为 PostgreSQL、MySQL、SQL Server、MongoDB、Oracle 等提供基于日志的 CDC 连接器，通常运行在 Kafka Connect 之上。
- PostgreSQL 通过逻辑解码和复制槽暴露已提交的变更，CDC 工具在此基础上构建。
- Microsoft SQL Server 有内置的变更数据捕获，它把来自事务日志的变更记录到变更表之中。
- Amazon DynamoDB Streams、MongoDB 变更流以及 Azure Cosmos DB 变更源，作为数据库特性提供了 CDC 风格的变更流。
- LinkedIn 构建并开源了 Databus，这是一个把数据库变更传播到诸如搜索索引和缓存之类的下游消费者的 CDC 系统。

## 相关模式

- [事务日志追踪](../事务日志追踪/)：应用于一张发件箱表以可靠地发布消息的 CDC。
- [事务发件箱](../事务发件箱/)：在与状态变更相同的事务中记录预期的事件；CDC 是转发它们的一种常见方式。
- [轮询发布者](../轮询发布者/)：基于查询的替代方案，更简单，也更不完整。
- [事件溯源](../事件溯源/)：把事件存储为事实来源，而不是根据状态派生出它们。
- [预写日志](../预写日志/)：基于日志的 CDC 所读取的那种数据库机制。
- [抽取-转换-加载](../抽取-转换-加载/)：数据的批量迁移，CDC 常常为了新鲜度而取代它。
- [事件携带状态转移](../事件携带状态转移/)：CDC 事件常常携带完整的行状态，这让消费者可以保留本地副本。
- [幂等接收者](../幂等接收者/)：在消费者一侧是必需的，因为投递是至少一次的。

## 参考文献与延伸阅读

- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 11 章介绍了变更数据捕获及其与事件溯源的关系。<https://dataintensive.net/>
- Martin Kleppmann，“Turning the database inside-out with Apache Samza”，Confluent 博客，2015 年。<https://www.confluent.io/blog/turning-the-database-inside-out-with-apache-samza/>
- Jay Kreps，“The Log: What every software engineer should know about real-time data's unifying abstraction”，LinkedIn 工程博客，2013 年。
- Chris Richardson，“Pattern: Transaction log tailing”，microservices.io。<https://microservices.io/patterns/data/transaction-log-tailing.html>
- Debezium 文档。<https://debezium.io/documentation/reference/stable/index.html>
- PostgreSQL 文档，“Logical Decoding”。<https://www.postgresql.org/docs/current/logicaldecoding.html>
- Microsoft，“What is change data capture (CDC)?”，SQL Server 文档。<https://learn.microsoft.com/en-us/sql/relational-databases/track-changes/about-change-data-capture-sql-server>
- Amazon Web Services，“Change data capture for DynamoDB Streams”，Amazon DynamoDB 开发者指南。<https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html>
- MongoDB 文档，“Change Streams”。<https://www.mongodb.com/docs/manual/changeStreams/>
- Wikipedia，“Change data capture”。<https://en.wikipedia.org/wiki/Change_data_capture>
