---
title: 延迟加载
slug: 延迟加载
category: enterprise-application
kind: pattern
summary: 在加载一个对象时不带上它的某些相关数据，只有当代码真正请求这些数据时才从数据库中获取它们。
aliases:
  - 延迟加载
  - 推迟加载
  - Lazy Loading
  - Deferred Loading
tags:
  - persistence
  - performance
  - object-relational-mapping
  - orm
related:
  - 延迟初始化
  - 代理模式
  - 数据映射器
  - 标识映射
  - 活动记录
  - 外键映射
  - 惰性求值
  - 仓储
---
# 延迟加载

## 概要

延迟加载是一个并不包含你所需要的全部数据、却知道如何获取它们的对象。当你加载一个订单时，它的客户和明细行还没有被读取；订单持有一个占位符，它会在你第一次使用它们时从数据库中获取它们。当大多数调用者只需要对象图的一部分时，这让加载保持小巧，代价是当一个调用者最终需要全部数据时，可能会产生许多次小查询。

## 别名

延迟加载（Lazy Loading）、推迟加载（Deferred Loading）。对象关系映射（ORM）的文档用这三个术语指代同一个思想。

## 意图

避免在需要之前从数据库中读取数据，使加载一个对象不会把它的整个相关对象图都拖进来。

## 问题

一个 `Order` 引用一个 `Customer`、一个 `OrderLine` 对象列表、一个发货 `Address` 以及一条付款记录。一个 `Customer` 引用她所有的订单，而每一个订单又会反过来引用客户、明细行、商品和供应商。在数据库中，这些只是外键。在内存中，它们是对象引用，而如果你预先加载每一个被引用的对象，请求一个订单就可能拉进数据库中的一大块数据。

在大多数时候，你并不需要它们。“修改发货地址”的屏幕需要订单及其地址。欺诈检查需要订单及其客户。装箱单需要明细行。为每一个用例都加载一切，浪费了内存、数据库时间和网络带宽。为每一种组合（“带客户的订单”、“带明细行的订单”、“带客户和明细行的订单”）编写一个单独的查找方法，会把加载决策分散到整个代码库中，而且仍然会猜错。

你希望一个订单可以被廉价地加载，而它的相关数据只在代码触及它们的时候、并且只有在那时才到达。

## 背景与制约因素

- **对象图是相互连接的；有用的子图是很小的。** 预先跟踪每一个引用，加载的东西远远多于任何单个用例所需要的。
- **调用者事先并不知道它们会触及什么。** 通用的代码（序列化器、模板、领域方法）可能会、也可能不会跟踪一个引用。
- **每一次推迟的加载都是一次往返。** 一次小查询很便宜；在一个循环中的几百次就不便宜了。这就是“N+1 查询问题”：一次查询获取一个列表，再加上每一项一次查询。
- **透明性与可预测性相互竞争。** 对调用者不可见的加载很方便，却让性能变得难以推理。
- **会话是会结束的。** 一次推迟的加载需要一个活动的连接或会话；在会话关闭之后访问它会失败。
- **在 JavaScript 和 TypeScript 中，I/O 是异步的。** 一次普通的属性访问无法为了一次查询而阻塞，所以延迟性必须在某个地方以一个 `Promise` 的形式浮现出来。

## 解决方案

不在字段中放一个完全加载好的相关对象，而是放一个替身。替身知道如何加载真实的数据（通常是一个映射器和一个外键），并在第一次被访问时这样做，然后保留结果。Martin Fowler 描述了构建替身的四种方式：

- **延迟初始化**：字段一开始是空的，而 getter 检查它是否为空，然后进行加载。很简单，但它把持久化代码放进了领域对象。这是把[延迟初始化](../延迟初始化/)这一一般性技术应用于数据库访问。
- **虚代理**：一个与真实对象有着同样接口的对象，它在任何方法被调用时加载真实的对象。这是一个[代理模式](../代理模式/)。它让领域保持干净，但代理并不是真实的对象，这会让身份检查和类型测试变得混乱。
- **值持有者**：一个小小的包装器，它的 `get` 方法会加载并返回值。领域对象知道它持有的是某个延迟的东西，这是显式的，而不是透明的。
- **幽灵**：真实的对象，只带着它的 ID 被创建，它在其任何一个字段第一次被读取时加载它自己其余的字段。身份得以保留；每一个访问器都需要一个守卫。

参与者有：

- **所有者**：带有延迟字段的对象，例如 `Order`。
- **占位符**：代替相关数据的代理、值持有者或幽灵。
- **加载器**：获取数据的映射器或查询，在所有者被加载时被捕获下来。
- **会话或连接**：在加载发生时必须仍然可用。

延迟加载在范围上与它的邻居们有所不同。[延迟初始化](../延迟初始化/)是对一个昂贵值的任何推迟创建；延迟加载则是这一思想针对对象关系映射的特化，在那里昂贵的东西是一次数据库读取，而困难的部分在于身份、会话和往返。[惰性求值](../惰性求值/)是一种语言层面的表达式求值策略。[代理模式](../代理模式/)是四种实现之一背后的结构模式。

## 结构

```mermaid
sequenceDiagram
    participant C as Caller
    participant O as Order
    participant H as Value holder
    participant L as Customer loader
    participant D as Database
    C->>O: findRecent()
    Note over O,H: Order built with customer = holder(customerId)
    C->>H: order.customer.load()
    alt not loaded yet
        H->>L: load(customerId)
        L->>D: SELECT ... WHERE id = ANY(ids)
        D-->>L: rows
        L-->>H: Customer
    end
    H-->>C: Customer (cached for later calls)
```

映射器在构建每一个订单时，为它的客户放一个值持有者，而不是客户本身。第一次调用 `load` 会向加载器请求客户；加载器收集同一个时钟周期中被请求的所有 ID，并在一次查询中获取它们。之后的调用会返回缓存的客户，而不会触及数据库。

## 示例

TypeScript 无法把一次数据库调用隐藏在一个同步的属性之后，所以诚实的形式是一个返回 promise 的值持有者。它缓存进行中的 promise，使并发的调用者共享同一次加载，并且会忘掉一次失败的加载，使它可以被重试。

```typescript
export class Lazy<T> {
  private pending: Promise<T> | undefined;
  private value: { readonly current: T } | undefined;

  constructor(private readonly loader: () => Promise<T>) {}

  static of<T>(value: T): Lazy<T> {
    const lazy = new Lazy(() => Promise.resolve(value));
    lazy.value = { current: value };
    return lazy;
  }

  get isLoaded(): boolean {
    return this.value !== undefined;
  }

  load(): Promise<T> {
    if (this.value) return Promise.resolve(this.value.current);
    this.pending ??= this.loader().then(
      (current) => {
        this.value = { current };
        return current;
      },
      (error: unknown) => {
        this.pending = undefined; // allow a retry
        throw error;
      },
    );
    return this.pending;
  }
}
```

一个朴素的加载器为每一个订单运行一次查询。一个批量加载器会收集在事件循环的同一轮中被请求的每一个键，并一起获取它们，这把 N+1 次查询变成了 2 次。

```typescript
export class BatchLoader<K, V> {
  private queue = new Map<K, Array<{ resolve: (v: V | undefined) => void; reject: (e: unknown) => void }>>();

  constructor(private readonly fetchMany: (keys: K[]) => Promise<Map<K, V>>) {}

  load(key: K): Promise<V | undefined> {
    return new Promise((resolve, reject) => {
      if (this.queue.size === 0) queueMicrotask(() => void this.flush());
      const waiters = this.queue.get(key) ?? [];
      waiters.push({ resolve, reject });
      this.queue.set(key, waiters);
    });
  }

  private async flush(): Promise<void> {
    const batch = this.queue;
    this.queue = new Map();
    try {
      const found = await this.fetchMany([...batch.keys()]);
      for (const [key, waiters] of batch) waiters.forEach((w) => w.resolve(found.get(key)));
    } catch (error) {
      for (const waiters of batch.values()) waiters.forEach((w) => w.reject(error));
    }
  }
}
```

领域以及连接占位符的映射器：

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly riskScore: number) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly totalCents: number,
    readonly placedAt: Date,
    readonly customer: Lazy<Customer>,
  ) {}
}

export class OrderMapper {
  private readonly customers: BatchLoader<string, Customer>;

  constructor(private readonly db: Database) {
    this.customers = new BatchLoader(async (ids) => {
      const rows = await db.query<{ id: string; name: string; risk_score: number }>(
        "SELECT id, name, risk_score FROM customers WHERE id = ANY($1)",
        [ids],
      );
      return new Map(rows.map((r) => [r.id, new Customer(r.id, r.name, r.risk_score)]));
    });
  }

  async findPlacedSince(since: Date): Promise<Order[]> {
    const rows = await this.db.query<{ id: string; total_cents: number; placed_at: Date; customer_id: string }>(
      "SELECT id, total_cents, placed_at, customer_id FROM orders WHERE placed_at >= $1 ORDER BY placed_at",
      [since],
    );
    return rows.map(
      (r) =>
        new Order(r.id, r.total_cents, r.placed_at, new Lazy(async () => {
          const customer = await this.customers.load(r.customer_id);
          if (!customer) throw new Error(`Customer ${r.customer_id} missing for order ${r.id}`);
          return customer;
        })),
    );
  }
}
```

一份只需要高价值订单的客户信息的欺诈报告。小订单永远不会加载它们的客户，而大订单共享一次批量查询：

```typescript
async function flagRiskyOrders(mapper: OrderMapper, since: Date): Promise<string[]> {
  const orders = await mapper.findPlacedSince(since); // 1 query
  const large = orders.filter((o) => o.totalCents >= 100_000);
  const customers = await Promise.all(large.map((o) => o.customer.load())); // 1 batched query
  return large.filter((_, i) => customers[i].riskScore > 70).map((o) => o.id);
}
```

如果这个循环一次一个订单地等待 `o.customer.load()`，每一次调用都会单独刷新，N+1 问题就会回来。只有当请求被一起发出时，批量处理才会有帮助。

## 何时使用

- 相关数据很大或者加载代价很高，而许多用例并不需要它：订单历史、附件、审计轨迹、大型文本列。
- 对象图连接得很深，而预先加载会拉进远远多于任何单个操作所触及的东西。
- 需要哪些关联取决于运行时的决定，例如一条只针对大订单才检查客户的规则。
- 你可以对推迟的加载进行批量处理，或者每一次操作涉及的对象数量很少，按对象查询是可以接受的。

## 何时不使用

- 你知道调用者会需要相关数据，例如一个显示每一个订单的客户名称的列表屏幕。预先用一次连接查询或一次批量查询把它加载进来。
- 在没有批量处理的情况下，在针对许多对象的循环内部。那是教科书式的 N+1 问题。
- 当对象的存活时间超过了它们的会话时，例如在连接关闭之后，它们被序列化到一个 API 响应中。推迟的加载随后会失败，或者更糟，会在不可预测的时间开启新的连接。
- 跨越一个网络边界，在那里每一次加载都是一次远程调用。延迟会成倍增加；在一个请求中获取你所需要的东西（参见[数据传输对象](../数据传输对象/)）。
- 当可预测的、可审查的 SQL 比便利性更重要时，例如在对性能要求很高的读取路径上。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 只加载一个用例实际触及的东西 | 很容易在不知不觉中造成 N+1 查询 |
| 让查找方法保持简单；没有组合式的“带有 X 和 Y”的方法 | 数据库访问隐藏在看似无害的字段访问之后 |
| 对于大型的、相互连接的图，内存使用更低 | 加载可能会很晚才失败，在会话或连接已经不在之后 |
| 让运行时的决定来驱动加载什么 | 代理和幽灵让身份、相等性和类型检查变得复杂 |
| 可以与批量处理相结合以保持高效 | 性能取决于在代码审查中很难看清的访问模式 |

核心矛盾在于加载得太多与查询得太频繁之间。预先加载让性能变得可预测，却在数据未被使用时浪费了工作；延迟加载省去了这些工作，却在数据最终还是被使用了时，把一次连接查询变成了几十次往返。没有一种普遍正确的默认选择。实际的答案是按用例来作出选择：对于很少使用的或者很大的关联，默认采用延迟加载；对于那些你知道会遍历它们的特定查询，采用预先加载（或批量加载）；并且监控每个请求的查询次数，使一次退化在用户感受到之前就能显现出来。

## 实现要点

- **在测试中统计查询次数。** 一个断言“这个端点最多运行 3 次查询”的测试，能尽早地捕获 N+1 的退化。
- **经过标识映射。** 一个被延迟加载的客户必须通过[标识映射](../标识映射/)来解析，否则同一位客户的两个订单会得到两个客户对象。
- **在 TypeScript 中偏爱显式的占位符。** 返回 promise 的值持有者让代价变得可见。用 JavaScript 的 `Proxy` 对象构建的透明代理，无法让一次同步的属性访问等待 I/O。
- **缓存进行中的 promise，而不仅仅是结果。** 否则两个并发的调用者会触发两次加载。
- **有意识地处理已关闭的会话。** 要么在关闭会话之前加载一个响应所需要的东西，要么大声地失败；避免悄无声息地开启新的连接。
- **了解你的 ORM 的默认设置。** 有些 ORM 默认让多对一的关联预先加载、而让集合延迟加载；另一些则要求你主动选择启用延迟加载。在调优之前先读一读默认设置。
- **避免在序列化器内部进行延迟加载。** 把一个实体转换为 JSON 会触及每一个属性，并可能触发一连串的查询。

## 已知应用

- Hibernate 和 JPA 通过生成的代理和延迟集合包装器来支持延迟关联，并且抓取策略可以按关联和按查询进行配置。
- Entity Framework Core 通过代理或一个注入的延迟加载器服务来支持延迟加载；它需要主动启用，并与预先加载和显式加载一起记录在文档中。
- SQLAlchemy 提供了好几种“关系加载技术”，默认是延迟的 select 加载，并提供了诸如 `selectinload` 和 `joinedload` 之类的预先加载选项。
- Ruby on Rails 的 Active Record 延迟地加载关联，并提供了 `includes`、`preload` 和 `eager_load` 来避免 N+1 查询。
- DataLoader 库被广泛地用于 GraphQL 服务器，它以上面示例所展示的方式对推迟的加载进行批量处理和缓存。

## 相关模式

- [延迟初始化](../延迟初始化/)：推迟创建的一般性技术；延迟加载把它应用于持久化。
- [代理模式](../代理模式/)：虚代理是实现延迟加载的四种方式之一。
- [惰性求值](../惰性求值/)：推迟表达式求值的语言层面的表亲。
- [标识映射](../标识映射/)：被延迟加载的对象必须通过它来解析，以保留身份。
- [数据映射器](../数据映射器/)：通常是在构建对象时安装占位符的那个组件。
- [外键映射](../外键映射/)：一个占位符所持有的外键，就是它用来加载相关对象的东西。
- [活动记录](../活动记录/)：建立在它之上的框架通常会延迟地加载关联，而这正是 N+1 查询最常见的地方。
- [仓储](../仓储/)：一个为每个用例提供显式预先加载选项的好地方。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 11 章定义了延迟加载及其四种变体：延迟初始化、虚代理、值持有者和幽灵。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Lazy Load”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。代理模式，包括虚代理。
- Microsoft，“Lazy Loading of Related Data”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/querying/related-data/lazy>
- Microsoft，“Efficient Querying”，Entity Framework Core 文档，关于避免不必要的往返。<https://learn.microsoft.com/en-us/ef/core/performance/efficient-querying>
- SQLAlchemy 文档，“Relationship Loading Techniques”。<https://docs.sqlalchemy.org/en/20/orm/queryguide/relationships.html>
- Ruby on Rails Guides，“Active Record Query Interface”，关于预先加载关联的一节。<https://guides.rubyonrails.org/active_record_querying.html>
- DataLoader，源代码仓库和文档，GitHub。<https://github.com/graphql/dataloader>
- Wikipedia，“Lazy loading”。<https://en.wikipedia.org/wiki/Lazy_loading>
