---
title: 每服务一个数据库
slug: 每服务一个数据库
category: microservices
kind: pattern
summary: 给每一个微服务它自己私有的数据存储，只有它可以读写，并且只通过服务的 API 或它的事件来共享数据。
aliases:
  - 每服务私有数据库
  - 每服务一个模式
  - Private Database per Service
  - Schema per Service
tags:
  - microservices
  - data-management
  - persistence
  - distributed-systems
related:
  - 共享数据库
  - saga-模式
  - api-组合
  - 命令查询职责分离
  - 事务发件箱
  - 事件溯源
  - 多语言持久化
  - 微服务架构
---
# 每服务一个数据库

## 概要

每一个微服务完全拥有它的持久化数据。没有其他服务会连接到那个数据存储；任何需要这些数据的人都要通过拥有它的服务的 API 来请求，或者监听它所发布的事件。数据库变成了服务的一个实现细节，而这正是让团队可以独立地变更、扩展和部署服务的原因。

## 别名

每服务私有数据库（Private Database per Service）。“每服务一个模式”（Schema per Service）和“每服务私有表”（Private Tables per Service）是更轻量的变体，在其中服务共享一台数据库服务器，但每一个都拥有一个单独的模式或一组表。

## 意图

在数据层面让服务保持松耦合，使对一个服务的存储的变更永远不会迫使另一个服务进行协调的变更、部署或中断。

## 问题

设想一家在线商店被拆分为一个订单服务、一个客户服务和一个库存服务。在从单体迁移出来的过程中，这三个服务仍然都与同一个关系数据库通信。订单服务直接读取 `customers` 表来检查信用额度，而库存服务在一个夜间报表中把 `orders` 与 `stock_items` 进行连接。

然后，客户团队需要为一个新的税务提供商把 `customers.address` 拆分为结构化的列。这个变更看起来是局部的，但一次快速的搜索在三个代码库中找到了十一个读取那一列的查询。现在，这次迁移需要三个团队、一个共享的发布窗口，以及一个针对所有这些的回滚计划。与此同时，一个繁重的库存报表锁住了结账路径所需要的行，而结账的延迟在每天夜里凌晨 2 点都会飙升。

这些服务是分别部署的，但它们并不独立。共享的数据库是一个隐藏的、无类型的、无版本的 API，每一个团队都依赖于它，而没有人拥有它。这就是[共享数据库](../共享数据库/)的情形，它悄无声息地抵消了一个[微服务架构](../微服务架构/)所承诺的大部分好处。

## 背景与制约因素

- **独立的可部署性。** 一个团队应当能够在不询问任何人的情况下改变它的模式并发布。
- **业务事务跨越服务。** 下一个订单会触及订单、客户信用和库存。总得有某个东西来让它们保持一致。
- **查询跨越服务。** “给我看看这位客户最近的订单以及商品名称”需要由好几个服务所拥有的数据。
- **不同的数据，不同的存储。** 订单适合关系模型，商品目录适合文档存储，而推荐图适合图数据库。
- **负载与失败的隔离。** 一个服务的繁重查询或失控的迁移不应当拖慢或破坏其他服务。
- **运维成本。** 更多的数据库意味着更多的备份、监控、凭据和升级。
- **分布式事务没有吸引力。** 跨服务的[两阶段提交](../两阶段提交/)很慢，会耦合可用性，并且常常不被现代的存储和消息代理所支持。

## 解决方案

让每一个服务的数据都是私有的。只有拥有它的服务的代码才持有它的存储的凭据。其他每一个服务都通过一个已发布的接口访问那些数据：一个同步的 API，或者异步的[领域事件](../领域事件/)，消费者用它们来构建自己的本地副本。

“私有”关乎的是访问，而不是硬件。你可以在三个隔离级别上实现它：

- **每服务私有表**：服务共享一个数据库和模式，每一个服务拥有特定的表。最廉价，也最弱；依靠约定和数据库权限来强制执行。
- **每服务一个模式**：每一个服务在一台共享的服务器上有它自己的模式，并有一个只能看到那个模式的数据库用户。
- **每服务一台数据库服务器**：每一个服务都有它自己的数据库实例，可能是不同种类的。最强的隔离，最高的运维成本。

一旦数据是私有的，过去只是一条 SQL 语句的东西就变成了显式的设计：

- 跨服务的更新使用一个[Saga 模式](../saga-模式/)：一系列由事件或一个编排器协调的本地事务，并带有针对失败的补偿动作。
- 跨服务的查询使用[API 组合](../api-组合/)（调用好几个服务并在内存中进行连接）或者[命令查询职责分离](../命令查询职责分离/)（维护一个由事件供给的读模型）。
- 可靠的事件发布使用一个[事务发件箱](../事务发件箱/)，使本地数据库写入与事件不会出现分歧。

参与者有：

- **拥有者服务**：唯一读取或写入它的存储的代码。
- **私有数据存储**：表、模式或一整个数据库，隐藏在服务后面。
- **服务 API**：其他服务用于命令和查询的契约。
- **领域事件**：其他服务可以订阅的状态变化通知。
- 消费方服务中的**本地副本或读模型**：它们为自己的使用而从事件中复制的数据。

## 结构

```mermaid
flowchart LR
    subgraph Orders["Order service"]
        OS[Order API] --> ODB[(Orders DB<br/>PostgreSQL)]
    end
    subgraph Customers["Customer service"]
        CS[Customer API] --> CDB[(Customers DB<br/>PostgreSQL)]
    end
    subgraph Catalog["Catalog service"]
        PS[Catalog API] --> PDB[(Products DB<br/>document store)]
    end
    OS -- "reserve credit (API call)" --> CS
    OS -- "OrderPlaced event" --> BUS{{Message broker}}
    BUS --> CS
    PS -- "ProductRenamed event" --> BUS
    BUS --> OS
```

每一个服务只有一条实线连接到它自己的存储。服务之间的箭头是 API 调用或事件，永远不是数据库连接。订单服务保存着一份小的商品名称的本地副本，由 `ProductRenamed` 事件刷新，所以它可以渲染订单行，而无需在每一次读取时都调用目录服务。

## 示例

订单服务拥有它的数据库，并保存着一份它根据客户服务的事件构建的、只读的客户信用状态本地投影。它从不查询客户表。对它自己的表和发件箱的写入发生在一个本地事务中。

```typescript
// Minimal database abstraction for the Order service's own store.
interface Tx {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}
interface OrderDatabase {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface CustomerCreditChanged {
  type: "CustomerCreditChanged";
  customerId: string;
  availableCreditCents: number;
  version: number;
}

interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class InsufficientCreditError extends Error {
  constructor(customerId: string) {
    super(`Customer ${customerId} has insufficient credit`);
    this.name = "InsufficientCreditError";
  }
}

export class OrderService {
  constructor(private readonly db: OrderDatabase) {}

  // Event handler: keep a local projection of data owned by the Customer service.
  async onCustomerCreditChanged(event: CustomerCreditChanged): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO customer_credit_view (customer_id, available_credit_cents, version)
         VALUES ($1, $2, $3)
         ON CONFLICT (customer_id) DO UPDATE
           SET available_credit_cents = EXCLUDED.available_credit_cents,
               version = EXCLUDED.version
         WHERE customer_credit_view.version < EXCLUDED.version`,
        [event.customerId, event.availableCreditCents, event.version],
      );
    });
  }

  async placeOrder(customerId: string, lines: OrderLine[]): Promise<string> {
    const totalCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const orderId = crypto.randomUUID();

    return this.db.transaction(async (tx) => {
      const [credit] = await tx.query<{ available_credit_cents: number }>(
        "SELECT available_credit_cents FROM customer_credit_view WHERE customer_id = $1",
        [customerId],
      );
      // A fast pre-check against possibly stale data; the saga makes the real decision.
      if (credit && credit.available_credit_cents < totalCents) {
        throw new InsufficientCreditError(customerId);
      }

      await tx.query(
        "INSERT INTO orders (id, customer_id, status, total_cents) VALUES ($1, $2, 'PENDING', $3)",
        [orderId, customerId, totalCents],
      );
      for (const line of lines) {
        await tx.query(
          "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [orderId, line.sku, line.quantity, line.unitPriceCents],
        );
      }
      // Same transaction: the event is published later by an outbox relay.
      await tx.query(
        "INSERT INTO outbox (id, topic, payload) VALUES ($1, 'orders', $2)",
        [crypto.randomUUID(), JSON.stringify({ type: "OrderPlaced", orderId, customerId, totalCents })],
      );
      return orderId;
    });
  }

  // Saga step: the Customer service replies after reserving (or refusing) credit.
  async onCreditReservation(orderId: string, approved: boolean): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("UPDATE orders SET status = $2 WHERE id = $1 AND status = 'PENDING'", [
        orderId,
        approved ? "APPROVED" : "REJECTED",
      ]);
    });
  }
}

// Usage
declare const ordersDb: OrderDatabase;
const orders = new OrderService(ordersDb);
const id = await orders.placeOrder("cust-42", [
  { sku: "KB-101", quantity: 1, unitPriceCents: 8900 },
  { sku: "MS-220", quantity: 2, unitPriceCents: 2500 },
]);
console.log(`Order ${id} is pending credit approval`);
```

有三个细节很重要。订单服务只触及它自己的表，包括 `customer_credit_view`，即使数据来源于别处，这张表也归它所有。版本检查让事件处理器在面对重新投递和重新排序时是安全的。而订单以 `PENDING` 状态开始：权威的信用决策属于客户服务，所以订单服务会等待 saga 的回复，而不是假装有一个全局的事务。

## 何时使用

- 你正在构建或迁移到微服务，并且希望团队独立地部署。
- 服务有着明显不同的存储需求（关系型、文档、搜索索引、时间序列），而你希望采用[多语言持久化](../多语言持久化/)。
- 一个服务的负载特征（繁重的分析、突发的写入）威胁到了共享一个数据库的其他服务的延迟。
- 合规要求对某些数据进行严格的隔离，例如支付卡或健康记录，并带有严格的访问控制和审计。
- 服务边界遵循足够稳定的[限界上下文](../限界上下文/)，使跨服务的事务是例外，而不是常态。

## 何时不使用

- 你有一个[模块化单体](../模块化单体/)，或者一个由一个团队运行的小系统；在一个数据库之内有着清晰的表所有权的独立模块，能以低得多的成本获得大部分的好处。
- 你的核心工作流需要在本来会是好几个服务的东西之间实现强的、即时的一致性，例如复式记账的分录过账。先重新划定边界。
- 边界仍在变动之中。过早地拆分数据会把一个猜测固定下来；之后在服务之间移动数据代价很高。
- 你缺乏运行、备份和监控许多数据存储的运维能力，而且没有任何托管的产品能够覆盖你的需要。
- 你的大多数界面都是把一切连接起来的临时报表；考虑一个由事件供给的单独的分析存储，而不是强迫这些连接都通过 API 进行。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 团队无需协调就可以改变模式并部署 | 业务事务需要 saga 和补偿 |
| 每一个服务挑选合适的存储技术 | 跨服务的查询需要组合或读模型 |
| 一个存储中的负载和失败被控制在局部 | 数据是重复的，并且是[最终一致](https://en.wikipedia.org/wiki/Eventual_consistency)的 |
| 敏感数据有着清晰的所有权和访问控制 | 有更多需要运维、保护、备份和升级的数据库 |
| 服务可以独立地扩展存储 | 跨越整个业务的报表需要一条单独的流水线 |

核心矛盾在于自主性与一致性之间。一个共享的数据库免费地给了你 [ACID](https://en.wikipedia.org/wiki/ACID) 事务和任意的连接，其代价是把每一个团队都耦合到了每一个模式上。每服务一个数据库把独立性还给了团队，作为交换，你必须显式地为最终一致性进行设计：决定每一个服务复制哪些数据，它可以陈旧到什么程度，以及当一个多步骤的业务操作在中途失败时会发生什么。如果这项设计工作对于你的领域来说让人不知所措，那么边界很可能划错了。

## 实现要点

- **从技术上强制执行私有性。** 给每一个服务它自己的数据库凭据，并且不授予对其他服务的模式的任何权限。仅靠约定会在截止日期的压力下逐渐瓦解。
- **如果你正在从一个单体迁移，就从每服务一个模式开始。** 它在不增加服务器数量的情况下强制执行了所有权，而你之后可以把一个模式移到它自己的实例上。
- **可靠地发布事件。** 分两步先写入数据库再写入一个代理，会在崩溃时丢失事件。使用一个事务发件箱，配合一个[轮询发布者](../轮询发布者/)或[事务日志追踪](../事务日志追踪/)。
- **让消费者保持幂等。** 事件会到达不止一次，有时还会乱序。版本号或者一个[幂等接收者](../幂等接收者/)能让本地副本保持正确。
- **只复制你需要的东西。** 一个本地投影应当只持有服务所使用的少数几个字段，而不是另一个服务的表的完整镜像。
- **单独地规划报表。** 从服务事件或变更数据捕获供给一个数据仓库或数据湖，而不是授予分析师对服务数据库的直接访问权限。
- **测试。** 针对容器中的它自己的真实数据库测试每一个服务，并使用[消费者驱动契约](../消费者驱动契约/)来测试取代了共享表的 API 和事件模式。

## 已知应用

Amazon 在 2000 年代初期向面向服务的架构的转变，被广泛地描述为要求团队只通过服务接口进行通信，而团队之间没有直接的数据库访问。Chris Richardson 在 *Microservices Patterns* 中的 FTGO 示例应用程序使用了每服务一个私有数据库，并配合 saga 和 CQRS。Microsoft 的 eShopOnContainers 参考应用程序给它的目录、订购、身份和购物篮服务各自独立的数据存储，包括 SQL Server 和 Redis。

## 相关模式

- [共享数据库](../共享数据库/)：这个模式所取代的替代方案；更简单，强一致，紧密耦合。
- [Saga 模式](../saga-模式/)：协调跨越好几个私有数据库的业务事务。
- [API 组合](../api-组合/)：通过调用每一个拥有者并在内存中进行连接来回答跨服务的查询。
- [命令查询职责分离](../命令查询职责分离/)：根据其他服务的事件构建为查询而优化的视图。
- [事务发件箱](../事务发件箱/)：与本地数据库变更原子地一起发布事件。
- [事件溯源](../事件溯源/)：一种替代的持久化模型，它的事件流同时充当了集成的数据源。
- [多语言持久化](../多语言持久化/)：选择不同存储技术的自由，这个模式让它成为可能。
- [API 网关](../api-网关/)：常常承载面向客户端的查询的 API 组合。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns: With Examples in Java*，Manning，2018 年，第 4 章至第 7 章。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Database per service”，microservices.io。<https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson，“Pattern: Shared database”，microservices.io。<https://microservices.io/patterns/data/shared-database.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年。<https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Sam Newman，*Monolith to Microservices*，O'Reilly，2019 年，第 4 章讲述了对数据库的分解。
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年，关于去中心化数据管理的一节。<https://martinfowler.com/articles/microservices.html>
- Martin Fowler，“IntegrationDatabase”，martinfowler.com。<https://martinfowler.com/bliki/IntegrationDatabase.html>
- Microsoft，“Data considerations for microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/design/data-considerations>
- Pat Helland，“Data on the Outside versus Data on the Inside”，CIDR 2005。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 11 章和第 12 章。<https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/>
