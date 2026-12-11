---
title: 仓储
slug: 仓储
category: enterprise-application
kind: pattern
summary: 给领域一个类似集合的接口，用于查找和存储聚合，并把映射和查询代码隐藏在它的背后。
aliases: []
tags:
  - persistence
  - domain-driven-design
  - object-relational-mapping
  - testing
related:
  - 数据映射器
  - 查询对象
  - 工作单元
  - 聚合
  - 规约模式
  - 表数据入口
  - 服务层
  - 标识映射
---
# 仓储

## 概要

仓储位于领域模型与数据映射层之间，并把已存储的对象呈现得就像是一个内存中的集合。领域代码和应用代码以领域的语言（“等待发货的订单”）请求它添加、查找和移除完整的领域对象，而它在一个由领域所拥有的接口之后处理查询、映射和存储。在[领域驱动设计](https://en.wikipedia.org/wiki/Domain-driven_design)中，每一个聚合根有一个仓储。

## 意图

通过给领域模型一个形如领域对象集合的接口，把它与持久化技术解耦，使业务代码表达它需要什么，而从不表达它是如何被获取或保存的。

## 问题

考虑一个订单履约服务。`ShipOrder` 用例加载一个订单，检查它是否已经支付，用一个物流单号把它标记为已发货，然后保存它。第二个用例取消过期的未支付订单。第三个用例展示一位客户的订单历史。

在第一个版本中，每一个用例都直接与数据库交谈。`ShipOrder` 运行 `SELECT * FROM orders WHERE id = $1`，然后为 `order_lines` 运行第二次查询，然后逐个字段地构建一个 `Order` 对象，最后运行两条 `UPDATE` 语句。取消作业用一个不同的 `WHERE` 子句进行同样的加载，并复制了逐字段的构建过程，却忘了明细行。历史屏幕则用第三种方式来做。

现在出现了三个问题。`ShipOrder` 中的业务规则被埋没在 SQL 和数据行处理之中，所以审查者无法一眼看清它们。测试“你不能发货一个未支付的订单”这条规则需要一个数据库，这让测试变得缓慢而繁琐。而当团队增加了一张订单需要用到的折扣表才能保持完整时，有三个地方需要修复，而其中一个将会被遗漏。这些用例真正想要的是“给我订单 42”、“给我从周一起未支付的订单”以及“保存这个订单”，用它们自己的词汇来表达，而“如何做”的细节则放在一个地方。

## 背景与制约因素

- **领域代码应当表达业务意图。** 持久化的细节会遮蔽那些重要的规则。
- **正确地加载一个聚合是微妙的。** 一个没有明细行、或者带着过时明细行的订单，是一个损坏的对象。这种逻辑属于一个地方。
- **业务规则的测试不应当需要数据库。** 一个伪造的存储让规则测试可以在几毫秒内运行完毕。
- **查询逻辑往往会重复。** 除非有一个归宿，否则相似的 `WHERE` 子句会出现在许多用例中。
- **抽象可能会隐藏代价。** 一个类似集合的接口会招致在循环中进行的调用，而每一次调用都会访问数据库。
- **持久化技术会变化。** 在一个系统的生命周期中，ORM、数据库和缓存策略的变化比它的业务规则更为频繁。

## 解决方案

在领域层中定义一个看起来像某一类领域对象的集合的接口：添加一个对象，按身份获取一个对象，查找匹配某些条件的对象，以及移除一个对象。方法以领域的术语说话，并返回完整成形的领域对象，从不返回数据行。在基础设施层中使用你所拥有的任何持久化机制来实现这个接口：一个[数据映射器](../数据映射器/)、一个 ORM、一个文档存储或者一个远程 API。

遵循领域驱动设计，只为每一个聚合根（一簇一起变化的对象的入口，例如一个订单及其明细行）创建一个仓储。代码通过根来访问内部的对象，从不通过一个单独的仓储，这让每一个[聚合](../聚合/)保持一致。

有两种风格，而 Vaughn Vernon 给它们起了很好的名字：

- **面向集合的**：仓储模仿一个集合。你只需 `add` 新对象一次；对已经取回的对象的修改会被追踪并自动写入，通常是由一个[工作单元](../工作单元/)来完成。
- **面向持久化的**：你在修改一个对象之后显式地 `save` 它。在没有一个会追踪变化的 ORM 的情况下，这实现起来更简单，而这也是下面的示例所做的。

参与者有：

- **仓储接口**：由领域拥有，以领域的语言来表述，每个聚合根一个。
- **仓储实现**：位于基础设施中，使用映射器、查询对象或一个 ORM 来实现接口。
- **聚合根**：仓储所存储和返回的领域对象，总是完整的。
- **条件**：具名的查找方法、一个[查询对象](../查询对象/)或一个[规约模式](../规约模式/)，它描述要返回哪些对象。
- **客户端**：通常是一个[服务层](../服务层/)中的应用服务，它使用一个或多个仓储来协调一个用例。

## 结构

```mermaid
classDiagram
    direction LR
    class ShipOrderService {
        +ship(orderId, trackingNumber)
    }
    class OrderRepository {
        <<interface>>
        +nextId() OrderId
        +findById(id) Order
        +findUnpaidSince(cutoff) Order[]
        +save(order)
    }
    class PostgresOrderRepository {
        -db: Sql
    }
    class InMemoryOrderRepository {
        -orders: Map
    }
    class Order {
        +ship(trackingNumber)
        +cancel(reason)
    }
    ShipOrderService --> OrderRepository
    OrderRepository <|.. PostgresOrderRepository
    OrderRepository <|.. InMemoryOrderRepository
    OrderRepository ..> Order : stores and returns
```

应用服务只依赖于 `OrderRepository` 接口，而这个接口在领域中与 `Order` 住在一起。在生产环境中，一个 `PostgresOrderRepository` 加载和保存订单及其明细行。在测试中，一个 `InMemoryOrderRepository` 把订单存储在一个 `Map` 中。服务和 `Order` 都无法分辨它所拥有的是哪一个，而这正是要点所在。这是在持久化边界上的[依赖倒置原则](../依赖倒置原则/)。

## 示例

领域层持有聚合和仓储接口：

```typescript
// domain/order.ts
export type OrderStatus = "pending_payment" | "paid" | "shipped" | "cancelled";

export interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class Order {
  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    private _status: OrderStatus,
    readonly placedAt: Date,
    private _trackingNumber: string | null = null,
    readonly version = 0,
  ) {}

  get status(): OrderStatus { return this._status; }
  get trackingNumber(): string | null { return this._trackingNumber; }
  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  markPaid(): void {
    if (this._status !== "pending_payment") throw new Error(`Order ${this.id} is ${this._status}`);
    this._status = "paid";
  }

  ship(trackingNumber: string): void {
    if (this._status !== "paid") throw new Error(`Order ${this.id} cannot ship while ${this._status}`);
    this._status = "shipped";
    this._trackingNumber = trackingNumber;
  }

  cancel(): void {
    if (this._status === "shipped") throw new Error(`Order ${this.id} has already shipped`);
    this._status = "cancelled";
  }
}

export class ConcurrentModificationError extends Error {}

// domain/order-repository.ts
export interface OrderRepository {
  nextId(): string;
  findById(id: string): Promise<Order | undefined>;
  findByCustomer(customerId: string): Promise<Order[]>;
  findUnpaidSince(cutoff: Date): Promise<Order[]>;
  save(order: Order): Promise<void>;
}
```

应用服务是纯粹的业务协调。它无法分辨订单是住在 PostgreSQL 中还是一个 `Map` 中：

```typescript
// application/fulfillment.ts
export class FulfillmentService {
  constructor(private readonly orders: OrderRepository) {}

  async ship(orderId: string, trackingNumber: string): Promise<void> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    order.ship(trackingNumber);
    await this.orders.save(order);
  }

  async cancelStaleOrders(now: Date): Promise<number> {
    const cutoff = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const stale = await this.orders.findUnpaidSince(cutoff);
    for (const order of stale) {
      order.cancel();
      await this.orders.save(order);
    }
    return stale.length;
  }
}
```

生产环境的实现加载整个聚合（订单加上明细行），并在一个带有乐观版本检查的事务中保存它，使两次并发的更新无法悄无声息地相互覆盖：

```typescript
// infrastructure/postgres-order-repository.ts
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface OrderRow {
  id: string;
  customer_id: string;
  status: OrderStatus;
  placed_at: Date;
  tracking_number: string | null;
  version: number;
}
interface LineRow {
  order_id: string;
  sku: string;
  quantity: number;
  unit_price_cents: number;
}

export class PostgresOrderRepository implements OrderRepository {
  constructor(private readonly db: Sql) {}

  nextId(): string {
    return crypto.randomUUID();
  }

  async findById(id: string): Promise<Order | undefined> {
    const [order] = await this.loadWhere("id = $1", [id]);
    return order;
  }

  findByCustomer(customerId: string): Promise<Order[]> {
    return this.loadWhere("customer_id = $1 ORDER BY placed_at DESC", [customerId]);
  }

  findUnpaidSince(cutoff: Date): Promise<Order[]> {
    return this.loadWhere("status = 'pending_payment' AND placed_at < $1", [cutoff]);
  }

  async save(order: Order): Promise<void> {
    await this.db.transaction(async (tx) => {
      const updated = await tx.query<{ id: string }>(
        `INSERT INTO orders (id, customer_id, status, placed_at, tracking_number, version)
         VALUES ($1, $2, $3, $4, $5, $6 + 1)
         ON CONFLICT (id) DO UPDATE
           SET status = EXCLUDED.status, tracking_number = EXCLUDED.tracking_number,
               version = orders.version + 1
           WHERE orders.version = $6
         RETURNING id`,
        [order.id, order.customerId, order.status, order.placedAt, order.trackingNumber, order.version],
      );
      if (updated.length === 0) {
        throw new ConcurrentModificationError(`Order ${order.id} was changed by someone else`);
      }
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [order.id]);
      for (const line of order.lines) {
        await tx.query(
          "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [order.id, line.sku, line.quantity, line.unitPriceCents],
        );
      }
    });
  }

  // Two queries per call, regardless of how many orders match: no N+1.
  private async loadWhere(condition: string, params: unknown[]): Promise<Order[]> {
    const orderRows = await this.db.query<OrderRow>(`SELECT * FROM orders WHERE ${condition}`, params);
    if (orderRows.length === 0) return [];
    const lineRows = await this.db.query<LineRow>(
      "SELECT * FROM order_lines WHERE order_id = ANY($1)",
      [orderRows.map((r) => r.id)],
    );
    const linesByOrder = Map.groupBy(lineRows, (l) => l.order_id);
    return orderRows.map(
      (r) =>
        new Order(
          r.id,
          r.customer_id,
          (linesByOrder.get(r.id) ?? []).map((l) => ({
            sku: l.sku,
            quantity: l.quantity,
            unitPriceCents: l.unit_price_cents,
          })),
          r.status,
          r.placed_at,
          r.tracking_number,
          r.version,
        ),
    );
  }
}
```

`condition` 字符串是仓储内部的私有常量，从不是调用者的输入。`Order` 对象保留着它被加载时的版本；仓储在每一次保存时提升已存储的版本，所以下一次保存一份过时的副本会失败。一个想要保存两次的调用者要先重新加载。

为了测试，一个内存中的实现遵循同样的接口。它返回副本，使测试的行为就像真实的数据库一样，在那里修改一个已加载的对象在 `save` 之前不会产生任何效果：

```typescript
// test/in-memory-order-repository.ts
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();
  private seq = 0;

  nextId(): string { return `order-${++this.seq}`; }
  async findById(id: string) { const o = this.orders.get(id); return o && clone(o); }
  async findByCustomer(customerId: string) {
    return [...this.orders.values()].filter((o) => o.customerId === customerId).map(clone);
  }
  async findUnpaidSince(cutoff: Date) {
    return [...this.orders.values()]
      .filter((o) => o.status === "pending_payment" && o.placedAt < cutoff)
      .map(clone);
  }
  async save(order: Order) { this.orders.set(order.id, clone(order)); }
}

const clone = (o: Order) =>
  new Order(o.id, o.customerId, o.lines.map((l) => ({ ...l })), o.status, o.placedAt, o.trackingNumber, o.version);

// A fast rule test, no database:
const repo = new InMemoryOrderRepository();
const order = new Order(repo.nextId(), "cust-7", [{ sku: "MUG-BLUE-12", quantity: 2, unitPriceCents: 1_800 }],
  "pending_payment", new Date("2026-03-01"));
await repo.save(order);

const fulfillment = new FulfillmentService(repo);
await fulfillment.ship(order.id, "1Z999").catch((e: Error) => console.log(e.message));
// "Order order-1 cannot ship while pending_payment"
console.log(await fulfillment.cancelStaleOrders(new Date("2026-03-10"))); // 1
```

内存中的版本不检查版本；保留一小套集成测试，针对 `PostgresOrderRepository` 和一个真实的数据库运行同样的场景。

## 何时使用

- 你有一个丰富的[领域模型](../领域模型/)，其中聚合的加载和保存规则应当住在一个地方。
- 业务逻辑应当可以通过同一个接口的内存中实现、在无需数据库的情况下进行测试。
- 一个聚合的查询逻辑在各个用例之间重复，并且需要一个单一的、具名的归宿。
- 你希望由领域拥有持久化接口，使基础设施可以在不触及业务代码的情况下发生变化（ORM 升级、新的数据库、增加的缓存）。
- 好几种存储机制服务于同样的对象，例如一个带有缓存的主数据库或一个远程服务，而调用者不应当关心是哪一个在作答。

## 何时不使用

- 应用程序大多是针对数据表的 CRUD（创建、读取、更新、删除），几乎没有领域逻辑。一个[表数据入口](../表数据入口/)或[活动记录](../活动记录/)更简单，而一个仓储只是增加了一个没有任何东西需要隐藏的层。
- 你的 ORM 的会话或上下文本身就已经是一个仓储和工作单元了，而把它包装在一个带有 `getAll` 和 `update` 的单薄的通用 `Repository<T>` 中，只会隐藏有用的特性。只有在你能获得一个领域形态的接口时才包装它。
- 以读取为主的屏幕需要跨越许多张表的灵活投影、连接和聚合。通过一个专用的读模型或普通的 SQL 来查询它们，秉承[命令查询职责分离](../命令查询职责分离/)的精神，而不是加载完整的聚合。
- 你需要批量操作（“为 200 万件商品重新定价”）。通过一个集合接口逐个地加载聚合是错误的工具；编写一条基于集合的语句。
- 没有聚合边界。为每一张数据表（包括子实体）都设置仓储，会破坏它们本应保护的一致性。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 领域代码表达意图；持久化细节住在一个地方 | 又多了一个需要编写和维护的层和接口 |
| 业务规则可以用一个内存中的实现进行测试 | 内存中的伪造实现可能会与数据库的行为（事务、版本、顺序）产生分歧 |
| 聚合的加载和保存规则是集中的、一致的 | 一个类似集合的接口会隐藏代价，并招致 N+1 查询 |
| 持久化技术可以在一个稳定的接口之后发生变化 | 对于只需要几个字段的只读屏幕来说，加载完整的聚合是一种浪费 |
| 查询逻辑获得了以领域语言命名的、可复用的方法 | 除非你引入查询对象或规约，否则查找方法会成倍增加 |
| 由领域拥有接口，强制保证了一个干净的依赖方向 | 基于 ORM 的通用仓储常常增加了繁文缛节，却收获甚微 |

核心矛盾在于一个干净的领域模型与对数据库的充分利用之间。一个仓储让业务代码可以假装聚合住在内存中，这让规则易于阅读和测试。然而数据库并没有消失，而假装它已经消失可能会产生缓慢的代码，尤其是在读取方面。把仓储用于一个丰富领域的写入一侧，在那里加载一个完整的、一致的聚合正是你所需要的，并让以读取为主的屏幕用为屏幕量身定制的查询绕过它们。

## 实现要点

- **每个聚合根一个仓储。** 订单明细行通过订单来访问，而不是通过一个 `OrderLineRepository`。
- **以领域语言为查找方法命名。** `findUnpaidSince(cutoff)` 胜过 `findByStatusAndPlacedAtLessThan`。当查找方法成倍增加时，在单个 `matching` 方法中接受一个[查询对象](../查询对象/)或[规约模式](../规约模式/)。
- **返回完整的聚合。** 在固定次数的查询中预先加载子对象，就像 `loadWhere` 所做的那样，或者在充分考虑其代价的情况下有意识地使用[延迟加载](../延迟加载/)。
- **在面向集合与面向持久化之间作出决定。** 有了一个会追踪变化的 ORM，面向集合的仓储加上一个[工作单元](../工作单元/)会显得很自然。没有它的话，一个显式的 `save` 更简单，也更诚实。
- **处理并发。** 使用一个乐观版本检查（就像上面那样）或者另一种加锁策略，使两位编辑同一个聚合的用户不会丢失对方的修改。
- **当一个用例跨越多个聚合时，把事务保留在应用服务中。** 仓储保存一个聚合；服务决定事务边界。在可以的情况下，优先选择每个事务只修改一个聚合。
- **如果对象在一个请求中被反复加载，就使用一个[标识映射](../标识映射/)**，使同一行数据产生同一个对象。
- **避免泄漏 ORM。** 从一个仓储返回 `IQueryable` 或一个 ORM 查询构建器，会把持久化重新交回到领域的手中。
- **针对每一个实现运行契约测试。** 同一套以仓储为参数的测试，能捕获内存中的伪造实现与真实存储之间的分歧。

## 已知应用

- Spring Data 从诸如 `CrudRepository` 之类的接口生成仓储实现，并支持派生查询方法、按例查询和规约。
- 微软的 .NET 微服务架构指南（eShopOnContainers）在 Entity Framework Core 之上为每个聚合使用一个仓储，并与一个工作单元相结合。
- 面向 PHP 的 Doctrine ORM 把实体仓储作为查找实体的标准方式。
- TypeORM 为每一个实体暴露一个 `Repository`，而许多 Node.js 应用程序把它包装在特定于领域的仓储中。

## 相关模式

- [数据映射器](../数据映射器/)：一个仓储通常委托给的那一层；映射器移动数据，仓储向领域呈现一个集合。
- [查询对象](../查询对象/)：一种把条件传递给仓储的方式，而不是为每一个问题增加一个查找方法。
- [规约模式](../规约模式/)：作为对象的业务规则，一个仓储可以把它们作为选择条件来接受。
- [工作单元](../工作单元/)：追踪对从仓储中取回的对象所做的修改，并把它们一起提交。
- [聚合](../聚合/)：决定哪些对象获得一个仓储的一致性边界。
- [表数据入口](../表数据入口/)：一个返回数据行的、表形态的数据访问对象；一个仓储返回领域对象，并且说的是领域语言。
- [服务层](../服务层/)：仓储的常见客户端，协调用例和事务。
- [标识映射](../标识映射/)：确保每一条记录在每个会话中被加载为一个对象，常常在仓储内部使用。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。最初的目录条目，与 Edward Hieatt 和 Rob Mee 合作。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Repository”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/repository.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。第 6 章把仓储与聚合和工厂一起引入。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。第 12 章对比了面向集合的仓储与面向持久化的仓储。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Jimmy Nilsson，*Applying Domain-Driven Design and Patterns: With Examples in C# and .NET*，Addison-Wesley，2006 年。
- Microsoft，“Designing the infrastructure persistence layer”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- Spring Data Commons 参考文档，仓储的“Core concepts”。<https://docs.spring.io/spring-data/commons/reference/repositories/core-concepts.html>
- Martin Fowler，“DDD_Aggregate”，martinfowler.com bliki。<https://martinfowler.com/bliki/DDD_Aggregate.html>
