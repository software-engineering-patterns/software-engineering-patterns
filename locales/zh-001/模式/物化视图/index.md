---
title: 物化视图
slug: 物化视图
category: cloud
kind: pattern
summary: 以一个查询所需要的形态，预先计算并存储它所需要的数据，使读取保持快速，即使源数据是分散的，或者以一种难以查询的格式存储。
aliases:
  - 读取模型
  - 投影
  - Read Model
  - Projection
tags:
  - data
  - performance
  - cqrs
  - eventual-consistency
related:
  - 命令查询职责分离
  - 事件溯源
  - 索引表
  - 旁路缓存
  - 反规范化
  - 变更数据捕获
  - 事件携带状态转移
---
# 物化视图

## 概要

物化视图是一份为某一类特定的查询而被提前重塑过的数据副本。你不是在读取时进行连接、过滤和聚合，而是在源数据变化时把这些工作做一次，并存储结果。读取变成了廉价的查找；代价转移到了写入路径以及让视图保持最新的工作上。

## 别名

读取模型（Read model）和投影（projection），尤其是在用[命令查询职责分离](../命令查询职责分离/)或[事件溯源](../事件溯源/)构建的系统中。数据库产品用“物化视图”来指同一个思想的一个内建的、由引擎管理的版本；“索引视图”（indexed view）是 SQL Server 的术语。

## 意图

从已经持有答案的存储中提供一个特定的、频繁的或昂贵的查询，使你写入的数据模型可以保持为写入而优化，而查询不必为那个选择付出代价。

## 问题

设想一家在线商店，它的订单存在于一个文档数据库中。每一个订单文档持有客户 ID、订单行项目、价格和状态。这个模型对于下单和更新一个订单来说很棒：一个文档，一次写入，没有连接。

现在账户页面需要向每一位客户显示一个摘要：他们下了多少个订单，他们今年花了多少钱，他们最近的订单是什么，以及有多少订单仍在运输中。在当前的模型下，每一次页面浏览都会加载那位客户的每一个订单，并把东西加起来。对于一位有三个订单的客户，这没有问题。对于一个有 40,000 个订单的企业账户，它需要几秒钟，读取几兆字节，并且在每一次页面加载时都会运行。支持仪表板在所有客户之间都有同样的问题，而财务团队想要每个产品每天的收入，这意味着要扫描曾经下过的每一个订单。

你可以改变订单的模式来适应那些查询，但那样写入路径就会变得更糟，而下一个查询无论如何都会想要一种不同的形态。你可以添加一个缓存，但一个缓存是在事后存储慢查询的结果；第一次读取仍然很慢，而你仍然需要知道什么时候该扔掉缓存的值。核心问题在于，数据是以适合写入者的形态存储的，而读取者想要一种不同的形态。

## 背景与制约因素

- **写入模型和读取模型想要不同的形态。** 规范化的或面向聚合的存储让更新变得安全而简单；查询想要的是预先连接、预先过滤和预先聚合的数据。
- **有些查询运行的频率远远高于数据变化的频率。** 当答案很少变化时，在每一次读取时都付出全部的代价是一种浪费。
- **源数据可能分散在各个存储或服务之中。** 一个需要来自订单、客户和配送的数据的查询，无法廉价地跨越三个数据库进行连接，或者根本无法连接。
- **有些存储无法运行这个查询。** 键值存储、Blob 存储以及许多 NoSQL 数据库提供的查询能力有限。
- **新鲜度很重要，但很少要精确到毫秒。** 许多读取屏幕都能容忍一个落后于源一秒或一分钟的视图。
- **每一份数据副本都是一项负担。** 每一个派生的副本都必须保持正确，在出现缺陷后被重建，并像原件一样受到保护。

## 解决方案

从源数据构建一个单独的、为查询而塑造的数据集，并在源发生变化时让它保持最新。视图永远不是记录系统：它总是可以被扔掉，并从源重建。写入去往源；需要预先计算好的形态的读取去往视图。

有两种保持视图最新的大致方式：

- **增量更新。** 对源的每一次变更（一个领域事件、一条[变更数据捕获](../变更数据捕获/)记录、一条消息）在它发生时被应用到视图上。这能让滞后保持在低水平，并让工作量与变更成正比。
- **完全或定期刷新。** 一个作业按照一个时间表或按需重新计算整个视图。这更简单，并且能自我纠正，但视图的陈旧程度等于自上一次刷新以来的时间，而刷新的代价会随着数据增长。

许多系统两者都使用：用增量更新保证新鲜度，并偶尔进行一次完全重建，以修复漂移并应用视图自身逻辑中的变更。

参与者有：

- **源存储**：命令写入的记录系统。
- **变更馈送**：来自源的变更流，例如领域事件、一个发件箱或者一个数据库的变更日志。
- **投影器**（也称为视图构建器或反规范化器）：消费变更并更新视图。它必须是[幂等的](https://en.wikipedia.org/wiki/Idempotence)，并且能感知顺序，因为馈送会重新投递，有时还会重新排序。
- **视图存储**：持有预先计算好的数据。它可以是同一个数据库中的一张表、一个不同的数据库、一个搜索索引或者一个缓存。
- **查询一侧**：只从视图读取的应用程序代码。

这个思想由来已久，并且得到了充分的研究：关系型数据库提供[物化视图](https://en.wikipedia.org/wiki/Materialized_view)功能已经有几十年了。这个云模式把它推广到源和视图位于不同的存储中、常常由不同的服务拥有、并且由应用程序而不是数据库引擎让视图保持最新的情况。

## 结构

```mermaid
flowchart LR
    Client[Client] -->|commands| Write[Order service]
    Write -->|writes| Source[(Order store)]
    Write -->|publishes| Feed[[Change feed]]
    Feed --> Projector[Projector]
    Projector -->|upserts| View[(Customer summary view)]
    Client -->|queries| Read[Account page API]
    Read -->|reads| View
    Rebuild[Rebuild job] -.->|replays source| Projector
```

命令去往订单服务，后者写入订单存储，并为每一次状态转换发布一个变更。投影器消费这些变更，并更新摘要视图中每位客户的一行。账户页面只读取那一行。当投影器的逻辑改变，或者一个缺陷损坏了视图时，一个重建作业会通过同一个投影器把源数据重放进一个新的视图中，然后由它取代旧的视图。

## 示例

订单服务发布带有一个每订单序列号的事件。投影器让一个客户摘要保持最新，并为每一个订单记录它所应用的最后一个序列号。那条记录让被重新投递的事件变得无害，并让投影器可以忽略陈旧的事件。

```typescript
type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; seq: number; totalCents: number; placedAt: string }
  | { type: "OrderShipped"; orderId: string; customerId: string; seq: number; shippedAt: string }
  | { type: "OrderDelivered"; orderId: string; customerId: string; seq: number; deliveredAt: string }
  | { type: "OrderCanceled"; orderId: string; customerId: string; seq: number; refundCents: number };

interface CustomerOrderSummary {
  customerId: string;
  orderCount: number;
  lifetimeSpendCents: number;
  inTransitCount: number;
  lastOrderId: string | null;
  lastOrderAt: string | null;
  version: number; // optimistic concurrency token for the view row
}

interface OrderProgress {
  lastSeq: number;
  status: "placed" | "shipped" | "delivered" | "canceled";
}

interface SummaryViewStore {
  getSummary(customerId: string): Promise<CustomerOrderSummary | undefined>;
  getProgress(orderId: string): Promise<OrderProgress | undefined>;
  // Writes both records atomically, failing if the summary version changed.
  save(summary: CustomerOrderSummary, orderId: string, progress: OrderProgress): Promise<boolean>;
}

export class CustomerSummaryProjector {
  constructor(private readonly store: SummaryViewStore) {}

  async apply(event: OrderEvent): Promise<void> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const progress = await this.store.getProgress(event.orderId);
      if (progress && event.seq <= progress.lastSeq) return; // duplicate or stale: already applied

      const current = (await this.store.getSummary(event.customerId)) ?? emptySummary(event.customerId);
      const { summary, status } = reduce(current, progress?.status, event);
      const saved = await this.store.save(
        { ...summary, version: current.version + 1 },
        event.orderId,
        { lastSeq: event.seq, status },
      );
      if (saved) return;
      // Another projector instance updated this customer first; reload and retry.
    }
    throw new Error(`Could not apply ${event.type} for order ${event.orderId}`);
  }
}

function emptySummary(customerId: string): CustomerOrderSummary {
  return { customerId, orderCount: 0, lifetimeSpendCents: 0, inTransitCount: 0, lastOrderId: null, lastOrderAt: null, version: 0 };
}

function reduce(
  s: CustomerOrderSummary,
  previous: OrderProgress["status"] | undefined,
  e: OrderEvent,
): { summary: CustomerOrderSummary; status: OrderProgress["status"] } {
  switch (e.type) {
    case "OrderPlaced": {
      const newer = !s.lastOrderAt || e.placedAt > s.lastOrderAt;
      return {
        summary: {
          ...s,
          orderCount: s.orderCount + 1,
          lifetimeSpendCents: s.lifetimeSpendCents + e.totalCents,
          lastOrderId: newer ? e.orderId : s.lastOrderId,
          lastOrderAt: newer ? e.placedAt : s.lastOrderAt,
        },
        status: "placed",
      };
    }
    case "OrderShipped":
      return { summary: { ...s, inTransitCount: s.inTransitCount + 1 }, status: "shipped" };
    case "OrderDelivered":
      return {
        summary: { ...s, inTransitCount: previous === "shipped" ? s.inTransitCount - 1 : s.inTransitCount },
        status: "delivered",
      };
    case "OrderCanceled":
      return {
        summary: {
          ...s,
          lifetimeSpendCents: s.lifetimeSpendCents - e.refundCents,
          inTransitCount: previous === "shipped" ? s.inTransitCount - 1 : s.inTransitCount,
        },
        status: "canceled",
      };
  }
}
```

查询一侧现在变得微不足道，而一次重建会针对一个空的存储重用同一个投影器：

```typescript
export async function getAccountSummary(store: SummaryViewStore, customerId: string) {
  const summary = await store.getSummary(customerId);
  return summary ?? emptySummary(customerId); // a brand-new customer has no row yet
}

// Rebuild into a fresh store, then switch readers over once it has caught up.
export async function rebuildSummaries(
  history: AsyncIterable<OrderEvent>, // replayed from the order store or event log, in per-order sequence
  freshStore: SummaryViewStore,
): Promise<number> {
  const projector = new CustomerSummaryProjector(freshStore);
  let applied = 0;
  for await (const event of history) {
    await projector.apply(event);
    applied++;
  }
  return applied;
}
```

这里有三个细节承担了主要的分量。每订单序列号检查让投影器能够安全地应对至少一次的投递，而这正是几乎每一个消息代理所提供的。摘要行上的版本检查阻止了两个投影器实例相互覆盖对方的工作。而且因为视图是派生出来的，所以 `reduce` 中的一次缺陷修复是通过重建来部署的，而不是通过编写一次性的数据迁移。

## 何时使用

- 一个查询从源进行计算的代价很高（连接、聚合、扫描），并且运行的频率远远高于底层数据变化的频率。
- 源存储根本无法运行这个查询，例如一个键值存储或 Blob 存储，或者数据分散在好几个服务或数据库之中。
- 你使用 [CQRS](../命令查询职责分离/) 或[事件溯源](../事件溯源/)，在那里事件日志对于查询来说是一种糟糕的形态，而读取模型是提供查询的预期方式。
- 不同的消费者需要同样数据的不同形态：一个搜索索引、一张报表表，以及一个每客户摘要。
- 你希望向一个消费者暴露数据的一个子集，而不授予它对完整源的访问权限，例如一个省略了个人数据的报表视图。

## 何时不使用

- 源很简单，而查询在一个普通的索引下已经很快了。先添加索引；一个[索引表](../索引表/)或者一个数据库索引运行起来要便宜得多。
- 读取者在一次写入之后需要立即得到严格当前的数据，例如一个用于授权一次取款的账户余额。一个滞后的视图会在最糟糕的时刻撒谎。
- 数据变化的频率远远高于被读取的频率。你会把大部分的容量花在更新一个没有人看的视图上。
- 一个慢查询的结果只是需要被重用一段时间。[旁路缓存](../旁路缓存/)更简单：它按需计算并过期，没有需要运维的变更馈送。
- 你没有可靠的变更馈送，也没有重建的方法。一个你无法修复的视图会悄无声息地漂移。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 读取变成了恰好是查询所需形态的廉价查找 | 写入要做额外的工作，要么是内联的，要么是在一个你必须运维的投影器中 |
| 写入模型保持为一致性和简单性而优化 | 视图落后于源；读取者看到的是[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency) |
| 适用于无法连接的存储和服务之间 | 更多的存储，更多需要保护和治理的数据副本 |
| 每一个消费者都可以得到它自己量身定制的视图 | 投影器必须处理重复、重新排序和模式变更 |
| 视图是可以丢弃的：修复逻辑然后重建 | 重建大型视图需要时间和容量，并且需要一个切换计划 |

核心矛盾在于读取速度与新鲜度之间，代价是运维上的复杂性。一个物化视图通过提前完成工作来让读取变得快速，而“提前”意味着答案可能是过时的。为每一个屏幕决定多少滞后是可以接受的，度量实际的滞后（一次源变更与它出现在视图中之间的时间），并对它发出告警。当一位用户必须立即看到他们自己的写入时，显式地处理那种情况，例如从命令中返回新的状态，或者为那一个请求读取源，而不是为所有人放弃视图。

## 实现要点

- **让投影器变得幂等并能感知顺序。** 按实体或按分区跟踪最后应用的位置。没有它，一个被重新投递的“OrderPlaced”会让一位客户的花费翻倍。
- **可靠地发布变更。** 如果服务先写入订单，然后在一个单独的步骤中发布一个事件，那么在两者之间的一次崩溃就会永远丢失这个事件。使用一个[事务发件箱](../事务发件箱/)或[变更数据捕获](../变更数据捕获/)，使变更馈送不会错过一次已提交的写入。
- **从第一天起就规划重建。** 在旧的视图旁边构建新的视图，让它追上进度，然后切换读取者并删除旧的视图。这种蓝绿方法也能处理视图中的模式变更。
- **存储查询所需要的，除此之外很少存储别的。** 一个复制了整条源记录的视图，会诱使人们把它当作第二个事实来源。
- **暴露陈旧性。** 存储每一行所反映的源位置或时间戳，使 UI 可以显示“30 秒前更新”，而运维人员可以度量滞后。
- **了解你的引擎的选项。** 在一个单一的关系型数据库中，一个原生的物化视图可能就足够了。PostgreSQL 使用 `REFRESH MATERIALIZED VIEW` 按需刷新它的物化视图，而 `CONCURRENTLY` 选项让读取在刷新期间可以继续进行。原生视图无法跨越数据库或服务，而那正是应用层面的模式接手的地方。
- **把归约器当作一个纯函数来测试。** 给它输入一个事件序列，并对结果摘要进行断言。在测试数据中包含重复的和乱序的事件。

## 已知应用

- PostgreSQL、Oracle Database 以及其他关系型数据库提供原生的物化视图；SQL Server 提供索引视图，由引擎在每一次写入时维护。
- Apache Kafka Streams 和 ksqlDB 从事件流中维护持续更新的表，应用程序把它们当作物化视图来查询。
- 基于诸如 Axon Framework 或 EventStoreDB 之类的框架构建的事件溯源系统，使用投影从事件日志构建读取模型。
- 诸如 Elasticsearch 或 OpenSearch 之类的搜索索引经常由一个主数据库馈送，作为同样数据的为查询而优化的视图。

## 相关模式

- [命令查询职责分离](../命令查询职责分离/)：把写入模型与读取模型分离开来；物化视图是通常的读取模型。
- [事件溯源](../事件溯源/)：把变更存储为事件，这让投影到视图既是必要的，又很容易重建。
- [索引表](../索引表/)：在一个缺少二级索引的存储之上的一个狭窄的二级索引；一个物化视图是一个完整的重塑后的结果，而不仅仅是一条查找路径。
- [旁路缓存](../旁路缓存/)：按需缓存查询结果并让它们过期；一个物化视图是根据变更提前计算出来的。
- [反规范化](../反规范化/)：为了读取速度在一个模式之内复制数据；一个物化视图是作为一个单独的、可重建的工件来维护的反规范化数据。
- [变更数据捕获](../变更数据捕获/)：投影器的一个可靠的变更事件来源。
- [事件携带状态转移](../事件携带状态转移/)：让另一个服务可以从事件中的数据构建它自己的本地视图。

## 参考文献与延伸阅读

- Microsoft，“Materialized View pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 3、11 和 12 章介绍了物化视图、派生数据和流处理。<https://dataintensive.net/>
- Martin Kleppmann，*Making Sense of Stream Processing*，O'Reilly Media，2016 年。包含“Turning the database inside-out”，它把应用程序的缓存和索引框定为一个日志之上的物化视图。
- Ashish Gupta 和 Inderpal Singh Mumick（编），*Materialized Views: Techniques, Implementations, and Applications*，MIT Press，1999 年。
- Martin Fowler，“CQRS”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/CQRS.html>
- Microsoft，“CQRS pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs>
- PostgreSQL 全球开发组，“Materialized Views”，PostgreSQL 文档。<https://www.postgresql.org/docs/current/rules-materializedviews.html>
- Wikipedia，“Materialized view”。<https://en.wikipedia.org/wiki/Materialized_view>
