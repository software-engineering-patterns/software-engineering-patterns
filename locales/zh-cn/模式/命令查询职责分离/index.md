---
title: 命令查询职责分离
slug: 命令查询职责分离
category: architecture
kind: pattern
summary: 用一个模型来改变状态，再用一个单独的、专门构建的模型来读取它，使每一侧都可以针对它自己的工作进行设计、存储和扩展。
aliases:
  - CQRS
tags:
  - data
  - domain-driven-design
  - scalability
  - read-models
related:
  - 命令查询分离
  - 事件溯源
  - 物化视图
  - 领域事件
  - 事务发件箱
  - 聚合
  - 限界上下文
  - 事件驱动架构
---
# 命令查询职责分离

## 概要

命令查询职责分离（CQRS）把一个应用程序的模型一分为二：一个校验并应用命令的*写模型*，以及一个或多个按照屏幕和报表实际运行的查询来塑造的*读模型*。两侧保持同步，常常是通过事件异步地进行。你得到了更简单、更快速的读取，以及一个不受报表关注点影响的写模型，代价是重复的数据和[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency)。

## 别名

CQRS。

## 意图

不再强迫一个数据模型去完成两项截然不同的工作。让执行业务规则的那一侧围绕一致性和不变式来设计，并让回答问题的那一侧围绕答案的形态来设计。

## 问题

一个批发订货系统有一个规范化的关系模式：`orders`、`order_lines`、`customers`、`products`、`shipments`。领域层中的 `Order` 类守护着规则：你不能发运一个已经被取消的订单，也不能在订单发运之后再增加明细行。

麻烦从读取一侧开始。客户门户的“我的订单”页面需要订单号、客户的显示名称、商品数量、总额、发货状态和追踪链接，每次 50 个订单，并且要排序和筛选。用领域模型来构建这些信息，意味着要加载带有全部明细行的完整的 `Order` 聚合，然后再连接客户和发货信息。这个查询需要七次连接，对象关系映射器发出了几十次额外的查询，而页面很慢。与此同时，销售仪表盘想要按地区和日期汇总的总额，而仓库想要一份按货位分组的拣货单。

团队试图用一个模型来满足所有这些需求。他们为门户给 `orders` 增加了反规范化的列，而写入代码现在必须记得去更新它们。他们给 `Order` 增加了只有仪表盘才会用到的延迟加载属性。读取的频率是写入的 50 倍，但两者共享一个数据库，所以一份繁重的报表会拖慢下单。每一次对屏幕的修改都有破坏一条业务规则的风险，而每一次对业务规则的修改都有破坏一个屏幕的风险。

## 背景与制约因素

- **读取和写入有着不同的形态。** 写入触及一个聚合，并且必须执行不变式。读取跨越许多实体，并且想要扁平的、预先计算好的数据行。
- **读取和写入有着不同的数量。** 许多系统的读取远远多于写入，并希望独立地扩展两者。
- **一个同时服务于两者的模型会变得臃肿。** 它会积累起只对其中一侧有意义的字段和方法。
- **一致性是有代价的。** 让一个单独的读模型保持同步会引入延迟，用户和代码都必须容忍这一点。
- **复杂性是有代价的。** 两个模型、一个同步机制以及它们的失败模式，都需要更多的构建、运维和解释工作。
- **一个系统的大部分是简单的。** 没有真正业务规则的 CRUD 屏幕不会从这种拆分中获得任何好处。

## 解决方案

把应用程序划分为一个命令侧和一个查询侧，每一侧都有它自己的模型。

- 一个**命令**表达了一个改变状态的意图：`PlaceOrder`、`ShipOrder`。命令经过校验，被应用到写模型上，并且除了成功或失败之外几乎什么也不返回。
- 一个**查询**提出一个问题，并且从不改变状态：`ListOrdersForCustomer`。查询从一个读模型中读取，完全不触及写模型的领域对象。

参与者有：

- **命令处理器**从写存储中加载一个[聚合](../聚合/)，调用它上面的行为，并保存它。
- **写模型**：为一致的更新而优化的领域对象和存储，常常是规范化的。
- **同步机制**：通常是被可靠地发布的[领域事件](../领域事件/)（例如借助一个[事务发件箱](../事务发件箱/)），有时是数据库触发器或变更数据捕获，而在最简单的形式中，是在同一个事务中进行的同步更新。
- **投影**（也被称为投影器或反规范化器）消费变更，并更新读模型。
- **读模型**：反规范化的数据表、文档或搜索索引，每一个都按照一个屏幕或一个 API 响应的形态来塑造。每一个都是一种[物化视图](../物化视图/)。
- **查询处理器**从读模型中读取，并直接返回数据传输对象。

这个名字来自 Greg Young，他把 Bertrand Meyer 的[命令查询分离](../命令查询分离/)原则从单个方法推广到了一个系统的架构。命令查询分离说的是，一个单一的方法要么改变状态，要么返回一个值，而不是两者兼而有之。CQRS 说的是，改变状态的*模型*与回答问题的*模型*应当是分开的。CQRS 也常常与[事件溯源](../事件溯源/)搭配使用，在那里写模型被存储为一个事件序列，但两者是相互独立的：下面的示例以一种普通的方式存储当前状态，并且只使用事件来更新读取一侧。

Martin Fowler 在 2011 年的描述附带了一个在这里同样适用的警告：对于大多数系统来说，CQRS 增加了有风险的复杂性。把它应用于读取和写入需求确实出现了分歧的特定[限界上下文](../限界上下文/)，永远不要把它作为整个系统的默认选择。

## 结构

```mermaid
flowchart LR
    UI[Client] -->|command| CH[Command handler]
    CH --> WM[Write model / aggregate]
    WM --> WS[(Write store + outbox)]
    WS -->|domain events| PR[Projection]
    PR --> RS[(Read store)]
    UI -->|query| QH[Query handler]
    QH --> RS
```

一个命令经过一个处理器进入写模型，由写模型执行规则，并把新的状态连同描述这次变更的事件一起保存下来。一个投影消费这些事件，并更新一个或多个读存储。查询直接发往一个读存储，从不加载任何领域对象。保存与投影之间的间隙，就是最终一致性所在之处：在一个命令之后几毫秒发出的一个查询，可能还看不到它的效果。

## 示例

写入一侧是一个小小的 `Order` 聚合和一个命令处理器。保存聚合的同时，也会在一个事务中把事件记录到一个发件箱中，所以任何变更都不可能在没有它的事件的情况下被保存。

```typescript
type OrderStatus = "placed" | "shipped" | "canceled";

interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; itemCount: number; totalCents: number; at: string }
  | { type: "OrderShipped"; orderId: string; trackingNumber: string; at: string };

class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly lines: readonly OrderLine[],
    private status: OrderStatus,
  ) {}

  static place(id: string, customerId: string, lines: OrderLine[], at: Date): [Order, OrderEvent] {
    if (lines.length === 0) throw new Error("An order needs at least one line");
    if (lines.some((l) => l.quantity <= 0)) throw new Error("Quantities must be positive");
    const order = new Order(id, customerId, lines, "placed");
    return [order, {
      type: "OrderPlaced", orderId: id, customerId,
      itemCount: lines.reduce((n, l) => n + l.quantity, 0),
      totalCents: lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0),
      at: at.toISOString(),
    }];
  }

  ship(trackingNumber: string, at: Date): OrderEvent {
    if (this.status !== "placed") throw new Error(`Cannot ship an order that is ${this.status}`);
    this.status = "shipped";
    return { type: "OrderShipped", orderId: this.id, trackingNumber, at: at.toISOString() };
  }
}

interface OrderWriteStore {
  load(orderId: string): Promise<Order | undefined>;
  saveWithEvents(order: Order, events: OrderEvent[]): Promise<void>; // one transaction: state + outbox
}

class OrderCommandHandler {
  constructor(private readonly store: OrderWriteStore, private readonly now: () => Date = () => new Date()) {}

  async placeOrder(cmd: { orderId: string; customerId: string; lines: OrderLine[] }): Promise<void> {
    if (await this.store.load(cmd.orderId)) return; // retried command: already placed
    const [order, event] = Order.place(cmd.orderId, cmd.customerId, cmd.lines, this.now());
    await this.store.saveWithEvents(order, [event]);
  }

  async shipOrder(cmd: { orderId: string; trackingNumber: string }): Promise<void> {
    const order = await this.store.load(cmd.orderId);
    if (!order) throw new Error(`Unknown order ${cmd.orderId}`);
    const event = order.ship(cmd.trackingNumber, this.now());
    await this.store.saveWithEvents(order, [event]);
  }
}
```

读取一侧对 `Order` 一无所知。一个投影把事件变成扁平的数据行，其形态与“我的订单”页面完全一致，而查询处理器无需任何连接或领域逻辑就返回它们。

```typescript
interface OrderSummaryRow {
  orderId: string;
  customerId: string;
  customerName: string;
  itemCount: number;
  totalCents: number;
  status: "placed" | "shipped";
  trackingNumber?: string;
  placedAt: string;
}

interface OrderSummaryStore {
  get(orderId: string): Promise<OrderSummaryRow | undefined>;
  upsert(row: OrderSummaryRow): Promise<void>;
  listByCustomer(customerId: string, limit: number): Promise<OrderSummaryRow[]>;
}

class OrderSummaryProjection {
  constructor(
    private readonly rows: OrderSummaryStore,
    private readonly customerNames: (customerId: string) => Promise<string>,
  ) {}

  // Called by the outbox relay or message consumer, possibly more than once per event.
  async handle(event: OrderEvent): Promise<void> {
    switch (event.type) {
      case "OrderPlaced":
        await this.rows.upsert({
          orderId: event.orderId,
          customerId: event.customerId,
          customerName: await this.customerNames(event.customerId),
          itemCount: event.itemCount,
          totalCents: event.totalCents,
          status: "placed",
          placedAt: event.at,
        });
        break;
      case "OrderShipped": {
        const row = await this.rows.get(event.orderId);
        if (!row) throw new Error(`OrderShipped before OrderPlaced for ${event.orderId}; retry later`);
        await this.rows.upsert({ ...row, status: "shipped", trackingNumber: event.trackingNumber });
        break;
      }
    }
  }
}

class OrderQueries {
  constructor(private readonly rows: OrderSummaryStore) {}

  listForCustomer(customerId: string, limit = 50): Promise<OrderSummaryRow[]> {
    return this.rows.listByCustomer(customerId, Math.min(limit, 200));
  }
}

// Wiring, with stores provided by your infrastructure.
declare const writeStore: OrderWriteStore;
declare const summaryStore: OrderSummaryStore;
declare function lookupCustomerName(customerId: string): Promise<string>;

const commands = new OrderCommandHandler(writeStore);
const projection = new OrderSummaryProjection(summaryStore, lookupCustomerName);
const queries = new OrderQueries(summaryStore);

await commands.placeOrder({
  orderId: "ord-1042",
  customerId: "cust-77",
  lines: [{ sku: "BOLT-M8", quantity: 500, unitPriceCents: 12 }],
});
// The outbox relay delivers OrderPlaced to projection.handle(...) shortly afterward.
const page = await queries.listForCustomer("cust-77");
```

注意这种拆分为你换来了什么。`Order` 类没有显示用的字段，没有延迟加载，也没有报表方法。读取的数据行携带了一个反规范化的客户名称，所以门户永远不需要进行连接。你可以增加第二个投影，为一个搜索索引或一张每日销售表提供数据，而完全不必触及写入一侧。也要注意它的代价：投影必须是[幂等的](https://en.wikipedia.org/wiki/Idempotence)，因为消息可能会被投递两次，它必须能够应对乱序到达的事件，而 `page` 可能还没有包含 `ord-1042`。

## 何时使用

- 读取和写入的工作负载在形态、数量或扩展需求上差异巨大，而一个模型对两者都服务得不好。
- 一个在写入一侧有真正业务规则的协作型领域，你希望聚合不受显示和报表关注点的影响。
- 好几个消费者需要同一份数据的不同视图：一个门户列表、一个搜索索引、一张分析表。
- 你已经在发布领域事件，或者在使用事件溯源，所以投影是很自然的下一步。
- 用户可以容忍在做出一次修改与在各处看到它之间有一个短暂的延迟，或者 UI 可以隐藏这个延迟。

## 何时不使用

- 读取形态与写入形态相一致的简单 CRUD 屏幕。一个带有几个精心挑选的查询的单一模型要便宜得多。
- 默认用于整个系统。把 CQRS 应用于需要它的限界上下文，其余的保持不变。
- 用户或下游流程要求每一次读取都反映最新的写入，而你无法围绕这个延迟进行设计。
- 一个对消息传递、幂等性和最终一致性还很陌生、又面临截止日期的团队。失败模式很微妙，而调试很困难。
- 当同一个数据库中的一个只读副本或一个[物化视图](../物化视图/)本身就能解决性能问题时。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个模型都更简单，并专注于一项工作 | 两个模型外加同步代码，需要构建和维护 |
| 读模型按屏幕塑造，所以查询既快速又琐碎 | 最终一致性会表现为“我保存了，却看不到它” |
| 读取和写入可以独立扩展，甚至可以使用不同的存储 | 投影必须处理重复、重新排序和重建 |
| 可以在不触及业务逻辑的情况下增加新的视图 | 更多的基础设施：队列、中继、对投影延迟的监控 |
| 写模型不受报表和显示关注点的影响 | 很容易被过度应用，把简单的特性变成分布式系统 |

核心矛盾在于模型的清晰性与系统的简单性之间。这种拆分让每一半都变得极其容易推理，但整体变成了一个小型的分布式系统，有延迟、投递保证和重建流程。当读取和写入的需求确实出现分歧时，这个交换是值得的；当它们没有分歧时，这是一笔糟糕的交换。一个有用的中间步骤是，首先在一个数据库之上保持分离的命令和查询代码路径；你获得了大部分的代码清晰性，并且如果负载需要，以后可以再迁移到分离的存储上。

## 实现要点

- **从一个数据库开始。** 在同一个数据库中、在同一个事务里更新的分离的代码路径和读取表，可以给你没有最终一致性的 CQRS。只有在需要时才迁移到异步的投影。
- **可靠地发布事件。** 先写入状态、再分两步发布到一个代理，会在崩溃时丢失事件。使用一个[事务发件箱](../事务发件箱/)或变更数据捕获。
- **让投影是幂等的、可以重建的。** 为每一个投影追踪最后处理过的事件位置，并保留一种把历史重放到一个全新读模型中的方式。
- **在 UI 中处理“读取自己的写入”。** 从命令中返回新的标识符和版本，然后要么显示一个乐观的结果，要么轮询读模型直到它达到那个版本。
- **让命令保持小巧并揭示意图。** `ShipOrder` 比一个带有状态字段的 `UpdateOrder` 更好，因为它告诉了写模型要执行哪一条规则。
- **把投影延迟作为一等指标进行监控。** 过时的读模型是一种不会有任何错误日志报告的停机。

## 已知应用

- Greg Young 和 Udi Dahan 在 2009 年和 2010 年前后让这个模式在 .NET 社区中流行开来。
- 面向 Java 的 Axon Framework 提供了围绕 CQRS 构建的命令总线、事件处理器和查询处理器。
- Microsoft 的 eShopOnContainers 参考应用程序在它的订单微服务中使用了一种简化的 CQRS 方法，这在 Microsoft 的 .NET 微服务架构指南中有所记录。
- EventStoreDB（现为 KurrentDB）在事件溯源的系统中常常与 CQRS 投影搭配使用。

## 相关模式

- [命令查询分离](../命令查询分离/)：CQRS 推广到整个模型的那条方法层面的原则。
- [事件溯源](../事件溯源/)：一个常见的搭档，把写模型存储为事件；与 CQRS 相互独立。
- [物化视图](../物化视图/)：CQRS 中的读模型就是从写入一侧维护的物化视图。
- [领域事件](../领域事件/)：把变更从写模型带往投影的常用消息。
- [事务发件箱](../事务发件箱/)：伴随状态变更可靠地发布这些事件。
- [聚合](../聚合/)：命令处理器所加载和保存的一致性边界。
- [限界上下文](../限界上下文/)：决定 CQRS 是否值得采用的范围。
- [事件驱动架构](../事件驱动架构/)：异步投影所属的更广泛的风格。

## 参考文献与延伸阅读

- Greg Young，“CQRS Documents”，2010 年。<https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler，“CQRS”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/CQRS.html>
- Udi Dahan，“Clarified CQRS”，2009 年。<https://udidahan.com/2009/12/09/clarified-cqrs/>
- Microsoft，“CQRS pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs>
- Chris Richardson，“Pattern: Command Query Responsibility Segregation (CQRS)”，microservices.io。<https://microservices.io/patterns/data/cqrs.html>
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。命令查询分离的出处。
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。第 4 章把 CQRS 作为一种架构选项进行了讲解。
- Wikipedia，“Command Query Responsibility Segregation”。<https://en.wikipedia.org/wiki/Command_Query_Responsibility_Segregation>
