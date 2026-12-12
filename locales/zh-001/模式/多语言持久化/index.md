---
title: 多语言持久化
slug: 多语言持久化
category: data
kind: pattern
summary: 在一个系统之内为不同种类的数据使用不同的数据存储技术，根据每一种数据如何被写入、读取和保持一致来选择它的存储。
aliases:
  - 多存储持久化
  - Multi-store persistence
tags:
  - data-storage
  - nosql
  - architecture
  - microservices
related:
  - 每服务一个数据库
  - 共享数据库
  - 变更数据捕获
  - 事务发件箱
  - 命令查询职责分离
  - 反规范化
  - 金锤子
  - saga-模式
---
# 多语言持久化

## 概要

多语言持久化意味着按每一种数据挑选存储技术，而不是把一切都强行放入一个数据库之中。订单可能存在于一个关系型数据库中，商品文档在一个文档存储中，购物车在一个键值存储中，而搜索在一个搜索引擎中，每一个都是因为它适合那种数据的使用方式而被选中的。代价是真实的：更多需要运维的技术，以及没有任何单一事务能够给你的跨存储一致性。

## 别名

多存储持久化（multi-store persistence）。这个名字呼应了“多语言编程”（polyglot programming），这是 Neal Ford 用来指在一个应用程序中使用好几门语言的术语，而 Martin Fowler 认为 Scott Leberknight 是第一个使用“多语言持久化”这个说法的人。

## 意图

把每一组数据与一个其数据模型、查询能力、一致性保证和扩展行为都适合它的存储相匹配，而不是让每一个工作负载都去迁就一个通用的数据库，同时为跨越存储的数据保留一个清楚的所有者和同步路径。

## 问题

一家网上零售商在一个关系型数据库上运行一切。多年来，这是正确的选择。然后工作负载同时朝着好几个方向增长了。

商品目录有横跨 400 个类目的 200 万个商品，而每一个类目都有它自己的属性：电视的屏幕尺寸、床单的织线数、电动工具的电压。团队用一张实体-属性-值表对此进行建模，而现在每一个商品页面都要用几十行数据组装出一个商品。自由文本搜索运行无法使用索引、也无法按相关性对结果排序的 `LIKE '%term%'` 查询，所以团队临时加上了一个每晚导出到一个搜索引擎的作业，而客户在搜索结果中看到的是昨天的价格。购物车在每一次点击时都会被写入，并在一周之后过期，它们占据了主数据库上 60% 的写入流量，同时却是其中价值最低的数据。推荐（“购买了这件商品的客户也购买了”）需要多跳的遍历，而那会变成没有人想碰的递归 SQL。

这些都不是关系型数据库在总体上的失败。它们是一个迹象，表明一个存储被要求同时充当一个文档存储、一个搜索引擎、一个缓存和一个[图数据库](https://en.wikipedia.org/wiki/Graph_database)，而它在这四个方面都表现平平，同时真正需要关系型事务的订单和支付还要与它们争夺容量。

## 背景与制约因素

- **数据有着不同的形态。** 表格式的事实、可变的文档、键值数据块、用于排序的文本以及关系图，各自都有为它们设计的存储。
- **访问模式各不相同。** 点查找、全文相关性、按时间的范围扫描以及图遍历，偏好不同的索引和引擎。
- **一致性需求各不相同。** 支付需要原子的事务；购物车和推荐可以容忍[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency)。
- **扩展需求各不相同。** 购物车需要廉价的水平写入扩展；订单需要的是强有力的保证，而不是规模。
- **每一个额外的存储都有运维的代价。** 备份、升级、监控、安全、值班所需的知识以及许可证都会成倍增加。
- **跨存储的一致性很难。** 没有任何事务能够跨越一个关系型数据库和一个搜索引擎。

## 解决方案

按数据的使用方式对数据进行分区，为每一个分区选择一个存储，并让一个存储成为每一个事实的事实来源。需要同样数据的其他存储通过一条可靠的、异步的传播路径接收它，并被视为派生出来的、可重建的副本。

参与者有：

- **记录系统**：拥有每一种数据的存储。一个事实恰好有一个所有者。
- **派生存储**：持有在别处被拥有的数据的投影的存储，例如一个根据目录构建出来的搜索索引。
- **传播路径**：把变更从记录系统转移到派生存储的机制，通常是一个[事务发件箱](../事务发件箱/)或[变更数据捕获](../变更数据捕获/)，向一个日志或队列提供数据。
- **数据访问层**：应用程序中的仓储或端口，它们把每一个存储的 API 隐藏在面向领域的接口之后。

在这家零售商中，它可能看起来是这样的：订单和支付在一个关系型数据库中（记录系统，带有事务）；商品目录在一个文档存储中（商品内容的记录系统）；搜索索引根据目录以及价格派生出来；购物车在一个带有过期功能的键值存储中；而一个图存储根据订单历史派生出来，用于推荐。

让这个模式与它的邻居区分开来。[每服务一个数据库](../每服务一个数据库/)关乎所有权：每一个服务都有一个私有的数据库。它允许多语言持久化，但每一个服务仍然可以使用同一种数据库。多语言持久化关乎按每一个工作负载进行的技术选择，并且它也适用于一个单一的应用程序之内。相反的一极是[共享数据库](../共享数据库/)，其中每一个组件都使用一个模式，而它的反模式表亲是[金锤子](../金锤子/)，仅仅因为熟悉就把一个熟悉的存储用于一切。

## 结构

```mermaid
flowchart LR
    APP[Shop application]
    APP -->|orders, payments| RDB[(Relational DB: system of record)]
    APP -->|product content| DOC[(Document store: system of record)]
    APP -->|carts with expiry| KV[(Key-value store)]
    APP -->|search queries| SE[(Search engine: derived)]
    RDB -->|outbox / CDC| LOG[[Change log]]
    DOC -->|change stream| LOG
    LOG --> IDX[Indexer]
    IDX --> SE
    LOG --> GB[Graph builder]
    GB --> G[(Graph store: derived)]
```

应用程序把每一个事实写入它的记录系统。变更通过一个日志流向维护派生存储的索引器。读取会去往最能回答那个问题的存储。如果一个派生存储丢失或损坏了，你可以通过从记录系统中重放来重建它。

## 示例

应用程序依赖于狭窄的、具有领域形态的端口，每一个存储一个。用例永远看不到驱动程序。

```typescript
// Ports: one per store, shaped by the domain, not by the database.
export interface CartStore {
  get(cartId: string): Promise<Cart | undefined>;
  save(cart: Cart, ttlSeconds: number): Promise<void>;
  delete(cartId: string): Promise<void>;
}

export interface CatalogDocuments {
  getMany(productIds: readonly string[]): Promise<Map<string, ProductDocument>>;
}

export interface ProductSearchIndex {
  search(query: string, filters: Record<string, string>, limit: number): Promise<string[]>; // ranked product IDs
  upsert(doc: SearchDocument): Promise<void>;
  remove(productId: string): Promise<void>;
}

export interface OrderDatabase {
  transaction<T>(work: (tx: OrderTx) => Promise<T>): Promise<T>;
}

export interface OrderTx {
  currentPrices(skus: readonly string[]): Promise<Map<string, number>>;
  insertOrder(order: NewOrder): Promise<string>;
  appendOutbox(event: OutboxEvent): Promise<void>;
}

export interface Cart { cartId: string; customerId: string; lines: { sku: string; quantity: number }[] }
export interface ProductDocument { productId: string; title: string; attributes: Record<string, string>; imageUrls: string[] }
export interface SearchDocument { productId: string; title: string; attributes: Record<string, string>; priceCents: number }
export interface NewOrder { customerId: string; lines: { sku: string; quantity: number; unitPriceCents: number }[] }
export interface OutboxEvent { type: string; aggregateId: string; payload: unknown }
```

下一个订单会从键值存储中读取购物车，然后在关系型数据库中完成需要事务的工作，包括一条发件箱记录，使其他存储可以跟上。

```typescript
export class CheckoutService {
  constructor(
    private readonly carts: CartStore,
    private readonly orders: OrderDatabase,
  ) {}

  async placeOrder(cartId: string): Promise<string> {
    const cart = await this.carts.get(cartId);
    if (!cart || cart.lines.length === 0) throw new Error("Cart is empty or expired");

    const orderId = await this.orders.transaction(async (tx) => {
      const prices = await tx.currentPrices(cart.lines.map((l) => l.sku));
      const lines = cart.lines.map((l) => {
        const unitPriceCents = prices.get(l.sku);
        if (unitPriceCents === undefined) throw new Error(`SKU ${l.sku} is no longer sold`);
        return { ...l, unitPriceCents };
      });
      const id = await tx.insertOrder({ customerId: cart.customerId, lines });
      await tx.appendOutbox({ type: "OrderPlaced", aggregateId: id, payload: { customerId: cart.customerId, lines } });
      return id;
    });

    // The order is committed. Losing the cart delete is harmless: it expires on its own.
    await this.carts.delete(cartId).catch(() => undefined);
    return orderId;
  }
}
```

搜索查询会去往搜索引擎进行排序，然后从文档存储中补全完整的商品内容，文档存储是内容的事实来源。

```typescript
export class ProductSearchService {
  constructor(
    private readonly index: ProductSearchIndex,
    private readonly catalog: CatalogDocuments,
  ) {}

  async search(query: string, filters: Record<string, string>) {
    const ids = await this.index.search(query, filters, 24);
    const docs = await this.catalog.getMany(ids);
    // Keep the search engine's ranking; drop hits whose product was deleted since indexing.
    return ids.flatMap((id) => {
      const doc = docs.get(id);
      return doc ? [doc] : [];
    });
  }
}

// Indexer: consumes catalog and price changes and keeps the derived search index current.
export async function onCatalogChange(
  index: ProductSearchIndex,
  change: { productId: string; deleted: boolean; doc?: ProductDocument; priceCents?: number },
): Promise<void> {
  if (change.deleted || !change.doc || change.priceCents === undefined) {
    await index.remove(change.productId);
    return;
  }
  await index.upsert({
    productId: change.productId,
    title: change.doc.title,
    attributes: change.doc.attributes,
    priceCents: change.priceCents,
  });
}
```

每一个存储都做它擅长的事情。关系型数据库处理必须是原子的事务。键值存储用内置的过期功能吸收购物车的频繁变动。搜索引擎进行排序。文档存储持有灵活的商品内容。发件箱和索引器让搜索索引成为一个派生出来的、可重建的副本，而不是第二个事实来源。

## 何时使用

- 你的数据的不同部分有着明显不同的形态或访问模式，而一个存储对其中一些服务得很糟糕。
- 一个工作负载需要一种你的主数据库所缺少或做得很差的能力：全文相关性、图遍历、时间序列压缩、带有过期功能的非常高的写入吞吐量。
- 你可以为每一个事实命名一个单一的记录系统，并构建通往派生存储的可靠传播。
- 你的团队，或者一个托管服务提供商，能够胜任地运维额外的存储，包括备份和升级。
- 服务已经拥有了它们的数据（例如在[每服务一个数据库](../每服务一个数据库/)之下），所以每一个服务都可以独立地选择它的存储。

## 何时不使用

- 你当前的数据库在合理的调优之下就能处理工作负载。现代的关系型数据库还提供 JSON 列、全文搜索以及可能足够用的扩展。
- 团队很小，没有能力运维、保护和监控好几种数据技术。
- 数据需要在将会变成单独存储的东西之间保持强一致性。拆分它会迫使你在过去一个事务就足够的地方进行 [Saga 模式](../saga-模式/)风格的补偿。
- 你是在根据潮流或简历来选择存储，而没有一个当前存储无法应对的具体访问模式。
- 一个[多模型数据库](https://en.wikipedia.org/wiki/Multi-model_database)或者一个单一的托管平台以一套运维足迹就覆盖了所需的模型。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个工作负载都得到一个适合它的模型和访问模式的存储 | 更多需要学习、运维、保护、备份和付费的技术 |
| 热门的、低价值的数据（购物车、会话）不再与关键的事务争夺资源 | 没有跨存储的原子事务；一致性变成最终的 |
| 存储可以独立地扩展 | 同步管道是新的、容易出故障的组件 |
| 专门的能力（相关性排序、遍历）变得切实可行 | 数据被重复了，所以你必须决定并强制执行哪一个副本胜出 |
| 派生存储可以在不触及来源的情况下被重建或替换 | 调试跨越好几个系统，带有不同的工具和查询语言 |

核心矛盾在于契合度与运维的简单性之间。每一个新的存储都让一个工作负载变得更好，同时让整个系统更难以运维和推理。一次添加一个存储，每一个都针对一个你已经测量过的具体问题，并坚持两条规则：每一个事实都有一个记录系统，并且每一个派生存储都可以根据来源被重建。有了这些规则，多语言持久化就是一种深思熟虑的架构。没有它们，它就变成了一组慢慢地互相矛盾的数据库。

## 实现要点

- **避免双重写入。** 在同一个请求中先写入关系型数据库、然后写入搜索引擎，每当第二次写入失败时就会让它们不一致。改为使用一个发件箱或者[变更数据捕获](../变更数据捕获/)。
- **让派生存储可以被重建。** 保留一个有文档记录、经过测试的回填作业，它根据来源重新建立索引；在映射变更和事故之后，你会需要它。
- **让消费者是幂等的。** 传播会重新投递；带有版本检查的、以 ID 为键的 upsert 可以处理这一点。
- **诚实地暴露陈旧。** 如果搜索结果可能会落后于目录几秒钟，就在显示价格之前从事实来源中补全数据，就像示例对商品内容所做的那样。
- **把存储隐藏在端口之后。** 具有领域形态的接口让用例保持可读，并使在之后替换一个存储成为可能。
- **标准化运维。** 在可以的地方使用托管服务，并让备份、指标和告警在各个存储之间保持一致。
- **注意[供应商锁定](../供应商锁定/)**，尤其是对于那些查询语言和功能在别处没有等价物的专有托管存储。

## 已知应用

- Martin Fowler 2011 年的 bliki 条目勾勒了一家假想的零售商的 Web 应用程序，它把会话、购物车、商品目录、财务数据和推荐分布在不同种类的存储之中，同时提醒读者不要把具体的技术选择当作建议。
- 许多电子商务和媒体系统把一个主要的事务型数据库与用于搜索的 Elasticsearch 或 OpenSearch 配对使用，后者由变更事件提供数据。
- Microsoft 的 Azure 架构中心关于数据模型的指南，描述了按工作负载在关系型、键值、文档、图、时间序列和搜索存储之间进行选择。
- 遵循[每服务一个数据库](../每服务一个数据库/)的微服务架构常常最终成为多语言的，因为每一个服务都挑选适合它的存储。

## 相关模式

- [每服务一个数据库](../每服务一个数据库/)：给每一个服务一个私有的存储；常常是多语言持久化在组织上的前提条件。
- [共享数据库](../共享数据库/)：相反的选择，所有组件使用一个模式。
- [变更数据捕获](../变更数据捕获/)：把变更从一个记录系统流式传输到派生存储。
- [事务发件箱](../事务发件箱/)：与一个本地事务一起可靠地发布变更。
- [命令查询职责分离](../命令查询职责分离/)：单独的读模型，常常托管在与写模型不同的存储之中。
- [反规范化](../反规范化/)：派生存储通常持有为它们的查询而塑造的反规范化副本。
- [Saga 模式](../saga-模式/)：协调现在跨越多个存储、却没有一个共享事务的业务事务。
- [金锤子](../金锤子/)：把一个熟悉的工具，或者一个数据库，用于每一个问题的反模式。

## 参考文献与延伸阅读

- Pramod J. Sadalage 和 Martin Fowler，*NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*，Addison-Wesley，2012 年。<https://martinfowler.com/books/nosql.html>
- Martin Fowler，“PolyglotPersistence”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/PolyglotPersistence.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 12 章讨论了在专门的存储之间派生数据。<https://dataintensive.net/>
- Chris Richardson，“Pattern: Database per service”，microservices.io。<https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。
- Microsoft，“Understand data models”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/data-guide/technology-choices/understand-data-store-models>
- Martin Kleppmann，“Turning the database inside-out with Apache Samza”，Confluent 博客，2015 年。<https://www.confluent.io/blog/turning-the-database-inside-out-with-apache-samza/>
- Wikipedia，“Polyglot persistence”。<https://en.wikipedia.org/wiki/Polyglot_persistence>
