---
title: N+1 查询问题
slug: n-1-查询问题
category: anti-patterns
kind: anti-pattern
summary: 代码用一次查询加载一个列表，然后为每一个条目再运行一次查询来加载相关的数据，于是一个本应只需一两次数据库往返的页面要付出数百次往返的代价。
aliases:
  - N+1 查询问题
  - N+1 选择
  - SELECT N+1
  - N+1 问题
  - N+1 Selects
  - N+1 Problem
tags:
  - performance
  - databases
  - orm
  - data-access
related:
  - 频繁-i-o
  - 多余获取
  - 延迟加载
  - 繁忙数据库
  - 数据映射器
  - 活动记录
  - 标识映射
  - 批量请求
---
# N+1 查询问题

## 概要

N+1 查询问题发生在这样的情况下：你用一次查询获取一个由 N 条父记录组成的列表，然后遍历它们，为每一条记录发出一次单独的查询来加载相关的数据。一次查询变成了 N+1 次，而每一次查询都要付出一次完整的网络[往返](https://en.wikipedia.org/wiki/Round-trip_delay)，再加上数据库上的解析和规划。它是使用[对象关系映射](https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping)（ORM）库的应用程序中最常见的性能缺陷，因为延迟加载让额外的查询在代码中变得不可见。

## 别名

N+1 选择（N+1 selects）、SELECT N+1，或者干脆就是“N+1”。有些人把它写成“1+N”，这更好地反映了顺序：一次查询获取列表，然后 N 次查询获取详细信息。它是[频繁 I/O](../频繁-i-o/)特定于数据库的、最常见的形式。

## 症状

- **随页面大小而增长的查询次数。** 一个显示 20 个订单的页面运行 21 次查询；有 200 个订单时，它运行 201 次。响应时间随着所显示的行数线性增长。
- **日志中重复的、几乎完全相同的语句。** `SELECT * FROM customers WHERE id = $1` 在每个请求中带着不同的参数出现数百次。
- **在开发环境中很快，在生产环境中很慢。** 只有十行数据、延迟低于一毫秒的本地数据库隐藏了这个成本。生产数据和位于另一个可用区的数据库暴露了它。
- **每一次单独的查询都很快。** 慢查询日志中什么都没有，因为每一次查询只需要一毫秒。时间花在了次数上，而不是在任何一条语句上。
- **形状像一把梳子的应用性能监控（APM）追踪。** 一个追踪视图显示一个跨度后面跟着一长排细小的、完全相同的数据库跨度。
- **触发查询的模板或序列化器。** 数据访问发生在渲染一个视图或序列化 JSON 的过程中，因为像 `order.customer.name` 这样的属性访问是延迟加载的。

## 成因

- **默认的延迟加载。** 许多 ORM 实现了[延迟加载](../延迟加载/)：相关的对象在第一次被访问时加载。这让简单的代码保持简单，却把查询隐藏在了一个属性的 getter 之中。看起来像是在内存上循环的代码，其实是在网络上循环。
- **一次一个对象的思维方式。** 关系型数据库在集合上工作得最好。一次处理一个对象的代码，作为[对象关系阻抗失配](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch)的一个症状，把一个集合操作变成了一个循环。
- **隐藏了数据访问的分层代码。** 一个仓储方法 `findCustomer(id)` 单独来看是完全合理的。在往上三层的一个循环内部被调用时，它就变成了 N 次查询，而在调用点上没有人能看到它。
- **GraphQL 和嵌套的序列化器。** 每个字段一个解析器的做法，自然而然地会为每一个订单解析一次 `order.customer`，除非有什么东西把这些调用进行了批处理。
- **很小的测试数据。** 夹具中只有五行数据时，这个问题只花费五毫秒，没有人会注意到。
- **随着时间推移而添加的功能。** 一个列表页面最初只显示订单号。后来有人添加了顾客姓名，然后是商品数量，然后是发货状态；每一项添加都是一次新的属性访问，以及每行一次新的查询。

## 后果

- **与 N 成正比的延迟。** 如果网络往返需要 1 毫秒、查询时间需要 0.5 毫秒，那么在进行任何真正的工作之前，200 行就要花费大约 300 毫秒的纯开销。
- **数据库负载。** 每一次查询都要消耗一个连接，以及解析、规划和加锁的工作。每个请求数百次的微小查询，可能会让一个能够轻松处理几次较大查询的数据库达到饱和，并可能耗尽一个[连接池](../连接池/)。
- **不可预测的性能。** 响应时间取决于一位用户碰巧拥有多少行数据。有 2,000 个订单的那位顾客会超时，而其他所有人都没问题。
- **隐藏的成本增长。** 随着功能给页面添加了更多的关联，N+1 变成了 2N+1 或 3N+1。
- **误导性的诊断。** 因为没有任何一次单独的查询是慢的，团队会添加毫无帮助的索引或缓存，或者归咎于数据库服务器。

## 示例

一个订单历史端点返回最近的订单，以及顾客姓名和商品行的数量。代码使用了一个基于 PostgreSQL 客户端的小型数据访问层。

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

interface OrderRow { id: string; customer_id: string; placed_at: Date; total_cents: number }
interface CustomerRow { id: string; name: string }

export interface OrderSummary {
  id: string;
  placedAt: Date;
  totalCents: number;
  customerName: string;
  itemCount: number;
}

export class OrderHistory {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    // 1 query
    const orders = await this.db.query<OrderRow>(
      "SELECT id, customer_id, placed_at, total_cents FROM orders ORDER BY placed_at DESC LIMIT $1",
      [limit],
    );

    const result: OrderSummary[] = [];
    for (const order of orders) {
      // +N queries
      const [customer] = await this.db.query<CustomerRow>(
        "SELECT id, name FROM customers WHERE id = $1",
        [order.customer_id],
      );
      // +N more queries
      const [{ count }] = await this.db.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM order_items WHERE order_id = $1",
        [order.id],
      );
      result.push({
        id: order.id,
        placedAt: order.placed_at,
        totalCents: order.total_cents,
        customerName: customer?.name ?? "(deleted customer)",
        itemCount: count,
      });
    }
    return result;
  }
}

// Usage: 100 orders means 201 sequential round trips.
// const summaries = await new OrderHistory(db).recent(100);
```

使用 ORM 时，同样的问题会更短，也更难被看出来。`orders.map(o => ({ name: o.customer.name, items: o.items.length }))` 看起来像是纯粹的计算，但如果那些关联是延迟加载的，那么每一次对 `o.customer` 和 `o.items` 的访问都会触发一次查询。

把循环体包装在 `Promise.all` 之中并不能修复它。查询会并发地运行，所以延迟会下降，但数据库仍然要解析并执行 2N+1 条语句，而来自一个请求的 200 个并发查询，可能会让其他所有人都得不到连接池中的连接。

## 重构后的方案

一次性地向数据库请求整个集合。有三种标准的形式，而哪一种合适取决于数据。

**在一次查询中进行连接和聚合**，当你需要来自相关表的一组固定的、少量的列时：

```typescript
export class OrderHistoryJoined {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    const rows = await this.db.query<{
      id: string; placed_at: Date; total_cents: number; customer_name: string | null; item_count: number;
    }>(
      `SELECT o.id, o.placed_at, o.total_cents, c.name AS customer_name,
              (SELECT count(*)::int FROM order_items i WHERE i.order_id = o.id) AS item_count
         FROM orders o
         LEFT JOIN customers c ON c.id = o.customer_id
        ORDER BY o.placed_at DESC
        LIMIT $1`,
      [limit],
    );
    return rows.map((r) => ({
      id: r.id,
      placedAt: r.placed_at,
      totalCents: r.total_cents,
      customerName: r.customer_name ?? "(deleted customer)",
      itemCount: r.item_count,
    }));
  }
}
```

**按键批量加载**（“1 + 1”的方法），当相关的数据很宽、会被复用，或者来自一个不同的存储时。加载父记录，收集不同的外键，然后用一次 `IN` 或 `= ANY` 查询获取所有相关的行：

```typescript
export class OrderHistoryBatched {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    const orders = await this.db.query<OrderRow>(
      "SELECT id, customer_id, placed_at, total_cents FROM orders ORDER BY placed_at DESC LIMIT $1",
      [limit],
    );
    if (orders.length === 0) return [];

    const customerIds = [...new Set(orders.map((o) => o.customer_id))];
    const orderIds = orders.map((o) => o.id);

    const [customers, counts] = await Promise.all([
      this.db.query<CustomerRow>("SELECT id, name FROM customers WHERE id = ANY($1)", [customerIds]),
      this.db.query<{ order_id: string; count: number }>(
        "SELECT order_id, count(*)::int AS count FROM order_items WHERE order_id = ANY($1) GROUP BY order_id",
        [orderIds],
      ),
    ]);

    const nameById = new Map(customers.map((c) => [c.id, c.name]));
    const countByOrder = new Map(counts.map((c) => [c.order_id, c.count]));

    return orders.map((o) => ({
      id: o.id,
      placedAt: o.placed_at,
      totalCents: o.total_cents,
      customerName: nameById.get(o.customer_id) ?? "(deleted customer)",
      itemCount: countByOrder.get(o.id) ?? 0,
    }));
  }
}
```

无论 N 是多少，都只需要三次查询。注意 `?? 0`：没有商品的订单不会出现在一个 `GROUP BY` 的结果之中，这是一个很容易被漏掉的细节。

**在调用点上自动进行批处理**，当循环分散在你无法重新组织的代码之中时，例如 GraphQL 解析器。一个小型的加载器收集在同一个时间片内被请求的键，并发出一次查询，这是由 Facebook 的 DataLoader 库推广开来的方法：

```typescript
export class BatchLoader<K, V> {
  private pending = new Map<K, Array<(v: V | undefined) => void>>();
  private scheduled = false;

  constructor(private readonly loadMany: (keys: K[]) => Promise<Map<K, V>>) {}

  load(key: K): Promise<V | undefined> {
    return new Promise((resolve) => {
      const waiters = this.pending.get(key) ?? [];
      waiters.push(resolve);
      this.pending.set(key, waiters);
      if (!this.scheduled) {
        this.scheduled = true;
        queueMicrotask(() => void this.flush());
      }
    });
  }

  private async flush(): Promise<void> {
    const batch = this.pending;
    this.pending = new Map();
    this.scheduled = false;
    const values = await this.loadMany([...batch.keys()]);
    for (const [key, waiters] of batch) waiters.forEach((resolve) => resolve(values.get(key)));
  }
}

// Usage, one loader per request so results are not shared across users:
// const customers = new BatchLoader<string, CustomerRow>(async (ids) =>
//   new Map((await db.query<CustomerRow>("SELECT id, name FROM customers WHERE id = ANY($1)", [ids]))
//     .map((c) => [c.id, c])));
// await Promise.all(orders.map((o) => customers.load(o.customer_id)));  // one query
```

一个用于生产环境的加载器还需要把错误传播给每一个等待者，以及一个最大批量大小；请使用一个有人维护的库，而不是这个草图。

在 ORM 中，修复通常只需要改一个词，告诉库进行预先加载：Rails Active Record 中的 `includes` 或 `preload`，Entity Framework Core 中的 `Include`，Django 中的 `select_related` 和 `prefetch_related`，Hibernate 中的 `JOIN FETCH` 或实体图，以及 Prisma 中的 `include`。这些会生成一个连接，或者上面所示的批量 `IN` 查询。

**让它保持修复状态。** 添加一个测试，为一个列表端点计算查询次数，比如说带有 50 行数据，并断言它是一个小的常数。诸如 Rails 的 Bullet gem 之类的工具，以及一些 ORM 中的严格加载模式，会在一个延迟加载的关联在循环中被加载时引发一个错误。

## 何时使用

在一些狭窄的情况下，逐条目的查询是一个合理的选择：

- **N 很小并且有界。** 用三次主键查找来加载一位用户个人资料上的三个地址，比一次批量查询更简单，而且几乎没有成本。
- **大多数条目不需要这个关联。** 如果你显示了 100 个订单，但只为用户点击的那一个展开详细信息，那么按需延迟加载详细信息就是正确的权衡。
- **一个缓存吸收了这些查找。** 针对一个进程内的[标识映射](../标识映射/)或一个命中率很高的[旁路缓存](../旁路缓存/)缓存的逐条目读取，可能只需要几微秒。在依赖它之前，要在真实的流量下检查命中率。
- **延迟可以忽略不计，并且代码是一次性的。** 一个针对诸如 SQLite 之类的嵌入式数据库的夜间脚本，在那里一次“查询”就是一次函数调用，不需要付出网络往返的代价。

## 何时不使用

- **任何长度取决于用户数据的列表或报表。** 如果 N 能够增长，成本也会随之增长。
- **有延迟目标的请求路径。** 交互式页面和 API 应当在每个请求中有一个有界的查询次数。
- **当数据库是远程的时。** 每一次网络跳转都会成倍地放大每次查询的成本；位于另一个可用区的云数据库会让情况更糟。
- **在 GraphQL 解析器或序列化器内部。** 嵌套的解析默认就会产生 N+1；从一开始就在那里进行批处理。
- **当修复会是一个返回太多数据的连接时。** 那么就使用批量的 `IN` 形式，而不是一个很宽的连接，使你同时避免 N+1 和[多余获取](../多余获取/)。

## 相关模式

- [频繁 I/O](../频繁-i-o/)：许多小型 I/O 请求这一一般性的反模式；N+1 是它在数据库方面最常见的形式。
- [多余获取](../多余获取/)：相反的错误；为了避免 N+1 而获取整个对象图的过于急切的连接，可能会落入这里。
- [延迟加载](../延迟加载/)：其默认行为通常会导致 N+1 的 ORM 模式。
- [繁忙数据库](../繁忙数据库/)：用越来越大的 SQL 来修复 N+1，对于集合操作来说是没有问题的，但把展示方面的工作推进数据库之中是一个不同的问题。
- [数据映射器](../数据映射器/)和[活动记录](../活动记录/)：预先加载选项所在的 ORM 风格。
- [标识映射](../标识映射/)：避免在一个工作单元之内两次加载同一行，这能缓和、但无法消除 N+1。
- [批量请求](../批量请求/)：按键批量查询在 API 层面上的等价物。

## 参考文献与延伸阅读

- Bill Karwin，*SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*，Pragmatic Bookshelf，2022 年。一份常见 SQL 错误的目录，以及如何围绕集合重新组织查询。<https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Ruby on Rails Guides，“Active Record Query Interface”，关于预先加载关联和 N+1 查询问题的章节。<https://guides.rubyonrails.org/active_record_querying.html>
- Microsoft，Entity Framework Core 文档中的“Load related data”，涵盖了预先加载、显式加载和延迟加载。<https://learn.microsoft.com/en-us/ef/core/querying/related-data/>
- Django 文档，“QuerySet API reference”，`select_related` 和 `prefetch_related`。<https://docs.djangoproject.com/en/stable/ref/models/querysets/#prefetch-related>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。定义了延迟加载，并讨论了加载对象图的成本。<https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Markus Winand，“Nested Loops Join and the N+1 Problem”，*Use The Index, Luke!*。<https://use-the-index-luke.com/sql/join/nested-loops-join-n1-problem>
- GraphQL DataLoader，用于 GraphQL 服务器的参考批处理和缓存库。<https://github.com/graphql/dataloader>
- Vlad Mihalcea，*High-Performance Java Persistence*，2016 年。详细涵盖了 JPA 和 Hibernate 中的获取策略以及 N+1 检测。
- Microsoft，“Chatty I/O antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
