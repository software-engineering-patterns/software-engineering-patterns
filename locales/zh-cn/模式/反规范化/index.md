---
title: 反规范化
slug: 反规范化
category: data
kind: pattern
summary: 有意地存储数据的冗余副本或预先计算好的聚合，使重要的读取避免昂贵的连接和计算。
aliases:
  - 反规范化模式
  - Denormalized schema
tags:
  - data-modeling
  - performance
  - databases
  - read-optimization
related:
  - 物化视图
  - 索引表
  - 单表设计
  - 星型模式
  - 命令查询职责分离
  - 变更数据捕获
  - 直读缓存
  - 繁忙数据库
---
# 反规范化

## 概要

反规范化有意地给一个模式增加冗余：把一列复制到另一张表中，存储一个预先计算好的总额，或者把相关的记录嵌入一个文档之中。重要的读取变得更廉价，因为它们不再在查询时进行连接或聚合。作为交换，每一次写入都必须让这些副本保持同步，而一个缺陷或者部分失败可能会让它们互相矛盾。

## 别名

反规范化模式（denormalized schema）。在文档数据库和宽列数据库中，同样的思想通常被称为嵌入或查询优先的建模，而在分析领域，它被内置于诸如星型模式之类的维度模型之中。

## 意图

通过用额外的存储和更复杂的写入换取更少的连接、更少的往返以及更廉价的聚合，围绕着需要快速的读取来塑造被存储的数据，同时为每一个冗余的值保留一个被清楚地标识出来的唯一事实来源。

## 问题

一家网上商店把订单保存在一个经过良好[规范化](https://en.wikipedia.org/wiki/Database_normalization)的关系型模式中：`customers`、`orders`、`order_lines`、`products`、`shipments`。每一个事实都恰好存在于一个地方。这对正确性来说很好，并且在上线时也没有问题。

两年之后，“我的订单”页面成为了仅次于首页的访问最多的页面。它显示每一个订单，带有客户的显示名称、商品的数量、订单总额以及最新的发货状态。产生一页 20 个订单需要连接五张表，对商品行的金额求和，并用一个窗口函数为每一个订单挑选最近的一次发货。在高峰期，那个查询每秒运行数千次，在第 99 百分位上耗时 80 毫秒。管理仪表板为“本周超过 500 美元的订单”进行同样的聚合，扫描数百万个商品行。

索引会有所帮助，然后就不再有帮助了：代价在于聚合和连接，而不是在于找到行。页面之前的一个缓存对重复访问有所帮助，而对一个订单变化之后的第一次查看毫无作用，而那恰好是客户查看的时候。这个模式是为一次性写入事实而优化的；而工作负载的主体是一遍又一遍地读取同样的事实组合。

## 背景与制约因素

- **读取和写入有着非常不同的形态。** 每个订单只有少数几次写入，却有数百次读取。
- **在规模之上，连接和聚合会耗费真正的时间**，而且代价会随着数据量而增长。
- **正确性取决于副本是否一致。** 如果 `orders.total_cents` 与它的商品行之和不一致，客户就会看到错误的总额。
- **有些冗余实际上是历史。** 一个订单商品行上的价格，不应当在商品价格之后发生变化时随之改变；那个副本是一个快照，而不是一个缓存。
- **有些存储根本无法进行连接。** 许多键值数据库、文档数据库和宽列数据库让反规范化成为默认做法，而不是一种优化。
- **每一个副本都需要一个所有者。** 没有一个清楚的事实来源和一条更新路径，冗余的数据就会漂移。

## 解决方案

识别出重要的读取，并以那些读取所需要的形态存储它们所需要的数据，即使那会重复保存在别处的数据。然后让写入路径负责保持这些副本的正确，在可能的情况下放在同一个事务之内。

反规范化的常见形式：

- **复制的属性。** 在 `orders` 上存储 `customer_display_name`，使订单列表不用连接 `customers`。
- **预先计算的聚合。** 在 `orders` 上存储 `item_count` 和 `total_cents`，随着商品行的变化而维护。
- **最新状态列。** 在 `orders` 上存储 `latest_shipment_status`，而不是在读取时找出最新的发货。
- **嵌入。** 在一个文档存储中，把订单商品行放入订单文档之中。
- **预先连接的表。** 为了分析把维度扁平化到事实表中，就像一个[星型模式](../星型模式/)以一种有纪律的方式所做的那样。

参与者有：

- **事实来源**：拥有每一个事实的规范化的表或列。
- **冗余副本**：反规范化的列、聚合或嵌入的记录。
- **维护路径**：在来源变化时更新副本的代码、触发器或管道。
- **协调器**：一个检测并修复漂移的周期性检查。

要准确地知道你在做什么，因为好几个目录条目都与之相邻。一个[物化视图](../物化视图/)是保存在一个单独结构之中的反规范化数据，由数据库或一个管道替你维护，并且它可以在任何时候根据来源重建。一个[索引表](../索引表/)复制数据以支持一个不同的查找键。[单表设计](../单表设计/)是一种极端的、特定于 NoSQL 的反规范化策略。在这个条目中，反规范化是把冗余放入你的主模式并由你自己维护它的一般技术。

## 结构

```mermaid
flowchart LR
    W[Write: add order line] --> TX{{Single transaction}}
    TX --> L[(order_lines: source of truth)]
    TX --> O[(orders: item_count, total_cents copies)]
    R[Read: My orders page] --> O
    REC[Nightly reconciler] -. compares .-> L
    REC -. repairs .-> O
```

写入路径一起更新事实来源和冗余列。热门的读取只触及 `orders` 表。一个协调器独立地根据来源重新计算聚合，并修复任何已经漂移的行，这把无声的损坏变成了一个指标。

## 示例

这个仓储在 `orders` 上维护三种冗余：来自商品行的聚合、最新的发货状态以及客户的显示名称。每一次变更都与来源行一起，在一个事务之内发生。

```typescript
interface Tx {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  execute(sql: string, params: unknown[]): Promise<number>; // returns affected row count
}

interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

export interface OrderSummary {
  orderId: string;
  placedAt: string;
  customerDisplayName: string;
  itemCount: number;
  totalCents: number;
  latestShipmentStatus: "pending" | "shipped" | "delivered" | "returned";
}

export class OrderRepository {
  constructor(private readonly db: Database) {}

  // Hot read: one table, one index, no joins or aggregates.
  listForCustomer(customerId: string, limit = 20): Promise<OrderSummary[]> {
    return this.db.query<OrderSummary>(
      `SELECT id AS "orderId", placed_at AS "placedAt",
              customer_display_name AS "customerDisplayName",
              item_count AS "itemCount", total_cents AS "totalCents",
              latest_shipment_status AS "latestShipmentStatus"
         FROM orders WHERE customer_id = $1
        ORDER BY placed_at DESC LIMIT $2`,
      [customerId, limit],
    );
  }

  addLine(orderId: string, sku: string, quantity: number, unitPriceCents: number): Promise<void> {
    return this.db.transaction(async (tx) => {
      // unit_price_cents is a snapshot of the price at purchase time, not a cache of products.price.
      await tx.execute(
        `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)`,
        [orderId, sku, quantity, unitPriceCents],
      );
      const updated = await tx.execute(
        `UPDATE orders
            SET item_count = item_count + $2,
                total_cents = total_cents + $3
          WHERE id = $1 AND status = 'open'`,
        [orderId, quantity, quantity * unitPriceCents],
      );
      if (updated !== 1) throw new Error(`Order ${orderId} is not open`);
    });
  }

  recordShipmentEvent(orderId: string, status: OrderSummary["latestShipmentStatus"], at: Date): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        `INSERT INTO shipment_events (order_id, status, occurred_at) VALUES ($1, $2, $3)`,
        [orderId, status, at],
      );
      // Only move forward in time, so late-arriving events cannot regress the copy.
      await tx.execute(
        `UPDATE orders SET latest_shipment_status = $2, latest_shipment_at = $3
          WHERE id = $1 AND (latest_shipment_at IS NULL OR latest_shipment_at < $3)`,
        [orderId, status, at],
      );
    });
  }

  renameCustomer(customerId: string, displayName: string): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx.execute(`UPDATE customers SET display_name = $2 WHERE id = $1`, [customerId, displayName]);
      await tx.execute(`UPDATE orders SET customer_display_name = $2 WHERE customer_id = $1`, [customerId, displayName]);
    });
  }
}
```

协调器根据事实来源重新计算聚合并修复漂移。每晚运行它，并在它发现任何东西时发出告警，因为漂移意味着一条写入路径坏了。

```typescript
export async function reconcileOrderTotals(db: Database, since: Date): Promise<number> {
  const drifted = await db.query<{ id: string }>(
    `SELECT o.id
       FROM orders o
       LEFT JOIN (SELECT order_id, SUM(quantity) AS qty, SUM(quantity * unit_price_cents) AS total
                    FROM order_lines GROUP BY order_id) l ON l.order_id = o.id
      WHERE o.placed_at >= $1
        AND (o.item_count <> COALESCE(l.qty, 0) OR o.total_cents <> COALESCE(l.total, 0))`,
    [since],
  );
  for (const { id } of drifted) {
    await db.transaction((tx) =>
      tx.execute(
        `UPDATE orders o
            SET item_count = COALESCE((SELECT SUM(quantity) FROM order_lines WHERE order_id = o.id), 0),
                total_cents = COALESCE((SELECT SUM(quantity * unit_price_cents) FROM order_lines WHERE order_id = o.id), 0)
          WHERE o.id = $1`,
        [id],
      ),
    );
  }
  return drifted.length; // export as a metric; anything above zero deserves a look
}
```

注意这三种不同的类型。`unit_price_cents` 并不真的是反规范化：它记录了一个历史事实，并且永远不应当被更新。`total_cents` 是一个必须总是等于商品行之和的派生聚合。`customer_display_name` 是一个复制的属性，而 `renameCustomer` 展示了它的代价：一次改名会重写这个客户曾经下过的每一个订单。对于一个有 3,000 个订单的客户，这是可以接受的；对于一个由数百万行共享的值，就不可接受了，你应当保留连接，或者把这个副本转移到一条异步路径上。

## 何时使用

- 少数几条读取路径主导了工作负载，而性能分析表明连接或聚合是代价所在。
- 被复制的数据相对于它被读取的频率很少变化，例如显示名称、类目标签或者已关闭订单上的总额。
- 你的数据库无法在你需要的数据之间进行连接（键值、文档或宽列存储），所以你从一开始就围绕着访问模式进行建模。
- 你正在构建分析或报表的表，在那里读取速度和查询的简单性比写入效率更重要。
- 你可以把来源和它的副本放在一个事务之中，或者你可以容忍一个短暂的滞后，并有一条可靠的传播路径。

## 何时不使用

- 你还没有测量出一个读取问题。带有良好索引的规范化模式可以走得非常远；从那里开始。
- 被复制的值经常变化，并且被复制到许多行之中，所以每一次变化都会扇出为一次昂贵的更新。
- 正确性的要求很严格，而你无法以原子的方式更新来源和副本，也无法可靠地协调它们。
- 一个[物化视图](../物化视图/)或一个[直读缓存](../直读缓存/)可以在不改变主模式的情况下给出同样的读取速度。
- 许多团队或服务写入同样的表。每一个写入者都必须知道每一个副本，而这很少能在与现实的接触中存活下来。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 热门的读取避免了连接和聚合，常常能快一个数量级 | 每一条写入路径都必须更新副本，而很容易遗漏一条 |
| 查询变得更简单，并且更容易建立索引 | 副本可能会漂移，产生自相矛盾的数据 |
| 适用于不支持连接的存储 | 额外的存储以及更宽的行 |
| 聚合在读取时就可以获得，无需扫描 | 对被广泛复制的值的更新会扇出到许多行 |
| 快照列捕获了规范化模型会丢失的历史 | 模式变更会触及更多的地方，并且模型对新来者来说更难理解 |

核心矛盾在于在构造上保证的[参照完整性](https://en.wikipedia.org/wiki/Referential_integrity)与在设计上保证的读取性能之间。一个规范化的模式让不一致变得不可能，因为每一个事实只被存储一次。一个反规范化的模式通过把事实存储好几次而让某些读取变得廉价，并让不一致成为可能。狭窄地进行反规范化，只针对被测量过的热门路径，让每一个副本的事实来源都显而易见，在你可以的地方在同一个事务中更新副本，并协调你无法做到的地方。

## 实现要点

- **为每一个副本命名事实来源**，写在模式注释或一份设计文档之中。如果两列都可以是“那个”值，你就会得到两个答案。
- **优先使用同一事务内的维护。** 这是让副本保持完全正确的唯一方式。数据库触发器可以做到这一点，代价是对应用程序开发者隐藏了逻辑。
- **对宽扇出使用异步传播。** 对于跨越服务或者大量行的副本，用[变更数据捕获](../变更数据捕获/)或领域事件进行传播，并接受一个短暂的滞后。
- **把快照与缓存区分开来。** 一个已支付的价格或者一个已发往的地址应当被冻结；一个显示名称大概应当跟随来源。写下哪个是哪个。
- **防范乱序的更新**，使用时间戳或版本，就像 `recordShipmentEvent` 所做的那样。
- **协调并告警。** 一个根据来源重新计算副本的定时作业是一份廉价的保险，并能发现测试所遗漏的缺陷。
- **测试写入路径，而不只是读取。** 对于每一个触及来源的操作，断言副本在之后是相符的。

## 已知应用

- 维度数据仓库遵循 Ralph Kimball 的方法，把描述性的属性反规范化到维度表中，使分析查询只需要很少的连接。
- Apache Cassandra 的数据建模指南是查询驱动的：你为每一个查询设计一张表，并在表之间复制数据。
- Azure Cosmos DB 和 MongoDB 的文档建议，当相关的数据被一起读取并且大小有界时，把它们嵌入一个单一的文档之中。
- Amazon DynamoDB 的用户通常用[单表设计](../单表设计/)进行建模，把相关的条目存储在共享的分区键之下。
- 许多关系型应用程序保留计数器缓存，例如一篇帖子上的评论数量；Ruby on Rails 用它的 `counter_cache` 选项直接支持这一点。

## 相关模式

- [物化视图](../物化视图/)：保存在一个单独的、可重建的结构之中、而不是在主模式之中的反规范化数据。
- [索引表](../索引表/)：一种支持按一个次要键查找的特定冗余。
- [单表设计](../单表设计/)：在键值存储和文档存储中被推到其逻辑终点的反规范化。
- [星型模式](../星型模式/)：针对分析的有纪律的反规范化。
- [命令查询职责分离](../命令查询职责分离/)：分离写模型和读模型，使读模型可以被自由地反规范化。
- [变更数据捕获](../变更数据捕获/)：把来源的变更异步地传播到反规范化的副本。
- [直读缓存](../直读缓存/)：一个在不改变模式的情况下加快读取的替代方案。
- [繁忙数据库](../繁忙数据库/)：过多的查询时计算可能导致的反模式。

## 参考文献与延伸阅读

- E. F. Codd，“A Relational Model of Data for Large Shared Data Banks”，*Communications of the ACM* 13(6)，1970 年。规范化的起源。<https://doi.org/10.1145/362384.362685>
- Ralph Kimball 和 Margy Ross，*The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*，第 3 版，Wiley，2013 年。<https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 2 章讨论了规范化、反规范化和文档模型。<https://dataintensive.net/>
- Pramod J. Sadalage 和 Martin Fowler，*NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*，Addison-Wesley，2012 年。<https://martinfowler.com/books/nosql.html>
- Microsoft，“Data modeling in Azure Cosmos DB”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/cosmos-db/modeling-data>
- Apache Cassandra 文档，数据建模的“Introduction”。<https://cassandra.apache.org/doc/latest/cassandra/developing/data-modeling/intro.html>
- Microsoft，“Materialized View pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Wikipedia，“Denormalization”。<https://en.wikipedia.org/wiki/Denormalization>
