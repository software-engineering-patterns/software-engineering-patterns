---
title: 索引表
slug: 索引表
category: cloud
kind: pattern
summary: 把你自己的二级索引构建为以你所查询的字段为键的额外表，使一个只能按主键查找的数据存储也能高效地回答其他查询。
aliases:
  - 二级索引表
  - 查找表
  - 倒排索引表
  - Secondary Index Table
  - Lookup Table
  - Inverted Index Table
tags:
  - cloud
  - data
  - nosql
  - query-performance
related:
  - 物化视图
  - 分片
  - 反规范化
  - 命令查询职责分离
  - 变更数据捕获
  - 旁路缓存
---
# 索引表

## 概要

索引表是一张由你自己维护的表，它的键是一个你需要按其进行搜索的字段，而它的值指向（或复制）拥有那个字段值的记录。它让一个只能按主键查找东西的存储（例如许多键值存储和宽列存储）在其他查询上拥有一条快速路径。你为它付出的代价是额外的写入、额外的存储，以及让索引与数据保持一致的工作。

## 别名

二级索引表（Secondary index table）、查找表（lookup table）、倒排索引表（inverted index table）。数据库文档常常把内建的等价物称为“全局二级索引”，它是由数据库为你维护的同一个思想。

## 意图

在那些不支持[二级索引](https://en.wikipedia.org/wiki/Database_index#Secondary_index)、或者只在一个分区之内支持它们的数据存储中，通过维护以这些查询所使用的字段为键的单独的表，让对非键字段的查询变得快速。

## 问题

一家在线杂货店在一个按订单 ID 分区的[键值存储](https://en.wikipedia.org/wiki/Key%E2%80%93value_database)中运行它的订单历史。查找订单 `ord_7f3a...` 是一次个位数毫秒的读取，无论有多少十亿个订单。那正是选择这个存储的全部理由。

然后产品部门要求三个新的屏幕。客户想要“我的订单”，这需要一个客户 ID 的所有订单。支持人员想要通过配送司机的跟踪码找到一个订单。运营部门想要某一家门店中所有处于 `picking` 状态的订单，以平衡人手。这些查询中没有一个使用订单 ID。存储唯一的答案是一次跨越每一个分区的全表扫描，它需要几分钟，并且每一次调用都要花钱。从一个面向客户的页面运行它是不可能的。

一个关系型数据库会添加一个索引，然后继续前进。这个存储做不到，或者只能在一个分区之内建立索引，而当一位客户的订单分散在几千个分区上时，这毫无帮助。

## 背景与制约因素

- **主键访问是快速而可扩展的；其他所有东西都是扫描。** 这是你在选择一个分区的键值存储时所接受的交易。
- **读取模式是已知的，并且会重复。** “按客户查询订单”以同样的形态每天运行几百万次。
- **写入会成倍增加。** 你添加的每一个索引都会把一次写入变成好几次。
- **跨表的一致性不是免费的。** 大多数分区存储无法原子地更新两个键，或者只能在一个分区之内做到。
- **存储很便宜；扫描则不然。** 复制一些数据以避免扫描通常是一笔划算的交易，直到这些副本变得不同步为止。
- **查询需求会改变。** 每一种新的查询形态可能都需要一个新的索引，而它必须从现有的数据中进行回填。

## 解决方案

对于你需要按其进行查询的每一个字段，创建一张索引表，它的键是那个字段的值（或者是它与某个让键变得唯一且可排序的东西的组合），而它的条目标识出匹配的记录。然后先查询索引表，并在需要时从主表中获取完整的记录。

一个索引条目有三种常见的形态：

- **只有键（规范化）**：条目只持有主记录的主键。最小，也最容易保持正确，但每一个查询都需要为每一个结果进行第二次查找。
- **完全反规范化**：条目持有记录的一个完整副本。一次查找就能回答查询，但对记录的每一次更新都必须更新每一个副本。这是应用于索引的[反规范化](../反规范化/)。
- **部分反规范化**：条目持有主键，外加最常见的查询所显示的字段（对于“我的订单”：日期、总额、状态）。大多数查询由索引来回答；详情页面则获取完整的记录。

参与者有：

- **主表**：记录系统，以主键为键。
- **索引表**：每一条访问路径一张，以被索引的字段为键，常常带有一个诸如时间戳之类的排序键，使范围查询可以工作。
- **索引维护者**：在主表发生变化时更新索引表的应用程序代码、数据库触发器或者[变更数据捕获](../变更数据捕获/)消费者。
- **查询代码**：读取索引，然后可以选择性地从主表中解析出记录。

索引表是一个比[物化视图](../物化视图/)更狭窄的工具。一个物化视图预先计算一个查询的*结果*，常常会对数据进行聚合或连接。一张索引表只是把一个字段值映射到拥有它的记录上。索引表也是在一个[分片](../分片/)方案中定位数据的一种常见方式，在其中一张查找表把一个键映射到它的分片。

## 结构

```mermaid
flowchart LR
    W[Write path] --> M[(Orders<br/>key: orderId)]
    W --> I1[(OrdersByCustomer<br/>key: customerId + placedAt)]
    W --> I2[(OrdersByTrackingCode<br/>key: trackingCode)]
    Q1[My orders query] --> I1
    Q2[Support lookup] --> I2
    I1 -.orderId.-> M
    I2 -.orderId.-> M
```

写入去往主表以及每一张索引表。“我的订单”查询从 `OrdersByCustomer` 中读取一个已经按时间排好序的范围，并得到足够的摘要数据来渲染列表，而无需触碰主表。支持查找从 `OrdersByTrackingCode` 中读取一个条目，然后按它的键获取完整的订单。

## 示例

下面的存储库在一个通用的键值接口之上，维护着一个部分反规范化的“按客户查询订单”索引，以及一个只有键的“按跟踪码查询订单”索引。它先写入主记录，然后是索引，并在读取时针对主表验证索引命中，使一个陈旧的或孤立的索引条目永远不会显示错误的数据。

```typescript
interface KeyValueStore {
  get<T>(table: string, key: string): Promise<T | undefined>;
  put<T>(table: string, key: string, value: T): Promise<void>;
  delete(table: string, key: string): Promise<void>;
  // Range read over keys that start with prefix, in key order.
  query<T>(table: string, prefix: string, options: { limit: number; descending?: boolean }): Promise<Array<{ key: string; value: T }>>;
}

type OrderStatus = "placed" | "picking" | "out-for-delivery" | "delivered" | "canceled";

interface Order {
  id: string;
  customerId: string;
  storeId: string;
  status: OrderStatus;
  trackingCode: string | null;
  placedAt: string;               // ISO 8601, sorts lexicographically
  lines: Array<{ sku: string; quantity: number; priceCents: number }>;
  totalCents: number;
  version: number;
}

// Partially denormalized: enough to render the "my orders" list.
interface CustomerOrderEntry { orderId: string; placedAt: string; status: OrderStatus; totalCents: number; version: number }

const customerKey = (o: Pick<Order, "customerId" | "placedAt" | "id">) => `${o.customerId}#${o.placedAt}#${o.id}`;

export class OrderRepository {
  constructor(private readonly kv: KeyValueStore) {}

  async save(order: Order): Promise<void> {
    const previous = await this.kv.get<Order>("orders", order.id);

    // 1. Main table first: it is the source of truth.
    await this.kv.put("orders", order.id, order);

    // 2. Then the indexes. A crash between steps leaves a missing or stale entry, never a wrong order.
    await this.kv.put<CustomerOrderEntry>("orders_by_customer", customerKey(order), {
      orderId: order.id,
      placedAt: order.placedAt,
      status: order.status,
      totalCents: order.totalCents,
      version: order.version,
    });

    if (previous?.trackingCode && previous.trackingCode !== order.trackingCode) {
      await this.kv.delete("orders_by_tracking", previous.trackingCode);
    }
    if (order.trackingCode) {
      await this.kv.put("orders_by_tracking", order.trackingCode, { orderId: order.id });
    }
  }

  async recentForCustomer(customerId: string, limit = 20): Promise<CustomerOrderEntry[]> {
    const rows = await this.kv.query<CustomerOrderEntry>("orders_by_customer", `${customerId}#`, { limit, descending: true });
    return rows.map((r) => r.value);
  }

  async findByTrackingCode(trackingCode: string): Promise<Order | undefined> {
    const entry = await this.kv.get<{ orderId: string }>("orders_by_tracking", trackingCode);
    if (!entry) return undefined;
    const order = await this.kv.get<Order>("orders", entry.orderId);
    // Verify: the index may point at an order whose code has since changed.
    if (!order || order.trackingCode !== trackingCode) {
      await this.kv.delete("orders_by_tracking", trackingCode); // repair the orphan
      return undefined;
    }
    return order;
  }
}
```

在两个屏幕中使用它：

```typescript
declare const kv: KeyValueStore;
const repo = new OrderRepository(kv);

// Customer app: "My orders", newest first, no main-table reads at all.
const history = await repo.recentForCustomer("cus_2041");
for (const o of history) console.log(o.placedAt.slice(0, 10), o.status, (o.totalCents / 100).toFixed(2));

// Support desk: driver reads out a tracking code.
const order = await repo.findByTrackingCode("TRK-88K2-Q9");
console.log(order ? `${order.id}: ${order.lines.length} lines, ${order.status}` : "no such tracking code");
```

有两件事值得注意。客户索引的键嵌入了 `placedAt`，所以一次前缀范围读取会返回已经按时间排好序的订单，而这正是你在不在内存中排序的情况下获得“最新的 20 个”的方式。而且因为那个索引中的状态是一个反规范化的副本，所以在第 1 步之后的一次崩溃可能会在订单已经是“picking”时短暂地显示“placed”。`version` 字段让一个后台调和器可以找到并修复这样的条目；对于一个历史列表中的状态标签，几秒钟的陈旧是可以接受的。对于跟踪码查找，错误的数据会把一位支持人员引向错误的订单，所以代码每一次都会针对主表进行验证。

## 何时使用

- 你的数据存储提供快速的主键访问，但没有二级索引，或者只有分区本地的二级索引，而你在其他字段上有频繁的查询。
- 少数几条访问路径主导着你的读取流量，并且是事先已知的。
- 那些路径上的读取量远远高于写入量，所以额外的索引写入是值得的。
- 你需要在一个非键字段上进行范围查询（按日期、按价格区间），并且可以把那个字段编码进一个可排序的索引键中。
- 当分片键不是调用者所拥有的东西时，你需要定位哪个分片持有一条记录。

## 何时不使用

- 你的数据库已经提供了满足你的需求的二级索引。使用它们；数据库会为你保持它们的一致，并且常常是原子的。
- 数据变化非常频繁，尤其是被索引的字段。每一次变化都会在每一个索引中变成一次删除和一次插入，而开销可能会超过读取上的节省。
- 被索引的字段基数非常低，例如在几十亿行中的一个布尔值或者一个有五个值的状态。每一个索引键都会变成一个持有一个巨大列表的热分区；添加第二个组成部分（门店 ID、日期桶）或者使用一种不同的方法。
- 查询是临时的、不可预测的，例如分析师的探索或全文搜索。使用一个由[变更数据捕获](../变更数据捕获/)馈送的分析存储或搜索引擎。
- 你需要记录与它的索引之间严格的、原子的一致性，而你的存储无法提供多键事务。你将会与存储作斗争。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把全表扫描变成单分区读取 | 每一次写入都变成好几次写入 |
| 适用于不支持二级索引的存储 | 没有原子的多键写入，索引与主表可能会出现分歧 |
| 反规范化的条目可以用一次读取回答查询 | 被复制的数据必须在它所在的每一个地方被更新 |
| 可排序的索引键使高效的范围查询成为可能 | 每一种新的查询形态都需要一个新的索引和一次回填 |
| 每一个索引都可以针对它自己的访问模式进行分区 | 低基数的键会造成热分区 |

核心矛盾在于读取速度与写入代价和正确性之间。每一个索引都会让一个查询变得廉价，而让每一次写入变得更昂贵、更脆弱。让索引集保持很小，并由真实的查询驱动，挑选能满足你的延迟目标的反规范化程度最低的形态，并为每一个索引决定读取者是必须针对主表进行验证，还是可以容忍短暂的陈旧。

## 实现要点

- **有意识地安排写入的顺序。** 先写入主记录，然后是索引，使失败产生的是缺失的或陈旧的条目，而不是指向不存在之物的条目。或者通过一个发件箱写入，并让一个消费者异步地更新索引。
- **在可用的地方使用事务。** 有些存储在一定限制之内允许多项事务，例如 DynamoDB 事务或者一个分区之内的 Azure Table 存储实体组事务。当索引和记录可以共享一个分区或者限制允许时，使用它们。
- **让索引更新变得幂等。** 使用确定性的键，使一次被重试的更新会覆盖而不是重复。
- **在后台进行调和。** 一个定期把索引条目与主表进行比较的作业，可以在用户发现之前找到孤立的条目和陈旧的副本。
- **安全地回填新的索引。** 先开始双写，然后扫描现有的数据来填充索引，再把读取者切换过来。
- **避免热键。** 通过添加一个桶后缀并查询所有的桶，来分散低基数的值。
- **考虑托管的替代方案。** DynamoDB 全局二级索引和 Cassandra 的存储附加索引会为你维护索引表，通常带有最终一致性。

## 已知应用

- Amazon DynamoDB 全局二级索引是托管的索引表，由服务异步地维护，并有着它们自己的分区键和排序键。
- Microsoft 的 Azure Table 存储设计指南描述了分区内和跨分区的二级索引模式，以及一个用于在非键属性上进行查询的“索引实体”模式。
- Apache Cassandra 的数据建模指南偏好特定于查询的表，它们是以查询的谓词为键、手工维护的索引表。
- 诸如 Apache Lucene 之类的搜索引擎构建[倒排索引](https://en.wikipedia.org/wiki/Inverted_index)，这是同一个思想被应用于一个文档中的每一个词项。

## 相关模式

- [物化视图](../物化视图/)：预先计算查询结果，包括连接和聚合；一张索引表只是把键映射到记录。
- [分片](../分片/)：把数据分区到各个存储中；一张查找式的索引表可以记录哪个分片持有每一个键。
- [反规范化](../反规范化/)：为了读取速度而复制数据，完全的和部分的反规范化索引条目应用了这一点。
- [命令查询职责分离](../命令查询职责分离/)：把读取模型与写入模型分离开来；索引表是一种简单的读取模型。
- [变更数据捕获](../变更数据捕获/)：一种从主表的变更流中让索引表保持更新的可靠方式。
- [旁路缓存](../旁路缓存/)：加速读取的另一种方式，通过按需缓存结果，而不是在每一次写入时维护一个索引。

## 参考文献与延伸阅读

- Microsoft，“Index Table pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/index-table>
- Alex Homer、John Sharp、Larry Brader、Masashi Narumoto 和 Trent Swanson，*Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*，Microsoft patterns & practices，2014 年。
- Microsoft，“Design patterns for Azure Table storage”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/storage/tables/table-storage-design-patterns>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 6 章讨论了按文档和按词项对二级索引进行分区。<https://dataintensive.net/>
- Amazon Web Services，“Using Global Secondary Indexes in DynamoDB”，Amazon DynamoDB 开发人员指南。<https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html>
- Microsoft，“Materialized View pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Microsoft，“Sharding pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
- Wikipedia，“Database index”。<https://en.wikipedia.org/wiki/Database_index>
