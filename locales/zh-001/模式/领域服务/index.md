---
title: 领域服务
slug: 领域服务
category: domain-driven-design
kind: pattern
summary: 把一个并不自然地属于任何实体或值对象的重要领域操作，放进一个用通用语言命名的无状态服务之中。
aliases:
  - 服务（DDD）
  - Service (DDD)
tags:
  - domain-modeling
  - tactical-design
  - business-logic
related:
  - 应用服务
  - 聚合
  - 实体
  - 值对象
  - 贫血领域模型
  - 服务层
  - 规约模式
  - 纯虚构
---
# 领域服务

## 概要

领域服务是领域模型中的一个无状态操作，它表达了一个不属于任何单个[实体](../实体/)或[值对象](../值对象/)的业务概念。它以一个来自[通用语言](../通用语言/)的动词或活动命名，接受并返回领域对象，并包含真正的业务逻辑。它不同于[应用服务](../应用服务/)，后者编排一个用例，并且不持有任何业务规则。

## 别名

服务（Service），这是 Evans 原来的用词。因为“服务”这个词被严重地重载了，所以大多数团队都说“领域服务”，以把它与应用服务、基础设施服务、Web 服务和微服务区分开来。

## 意图

为跨越好几个对象、或者并不自然地适合其中任何一个对象的重要领域行为，在模型中提供一个显式的归属，既不会用不应有的职责扭曲实体，也不会让逻辑泄漏到应用程序代码之中。

## 问题

一家网上零售商从四个区域仓库发货。当一个订单被下达时，系统必须决定由哪个或哪些仓库来履行它。规则来自运营团队：优先选择一个能够发出所有商品的单一仓库，因为拆分发货的代价更高；在这些仓库之中，选择到客户所在区域运费最低的那一个；如果没有任何一个仓库能发出所有商品，就拆分订单，首先从最便宜的仓库尽可能多地发货；永远不要分配为安全库存而预留的库存。

这段逻辑应该放在哪里？团队尝试了三个地方，每一个都感觉不对。

他们首先把 `allocate()` 放在 `Order` 上。但这样一来，`Order` 就需要访问每一个仓库的库存以及运费表，这把库存和物流的概念拖进了订单模型，并使得不加载半个仓库网络就无法加载一个订单。

然后他们把它放在 `Warehouse` 上。但分配并不是关于一个仓库的；它比较的是所有仓库。一个 `Warehouse.allocate(order, otherWarehouses)` 方法等于承认这个方法不属于那里。

最后他们把它放在了 `PlaceOrderController` 中，与 HTTP 解析、事务和发送电子邮件放在一起。这是可行的，直到批量重新分配作业和客服工具各自都需要同样的规则，并复制了它们。六个月之后，这三份副本在安全库存上产生了分歧。

分配规则是一个真实的领域概念，是运营团队一直在谈论的东西。它们只是不属于任何一个事物。

## 背景与制约因素

- **有些领域操作是活动，而不是事物。** “分配”、“转账”、“定价”、“路由”和“匹配”描述的是涉及好几个对象的过程。
- **把行为强加到一个实体上会扭曲它。** 一个向不相关的对象伸手的实体会失去内聚性，并增加依赖。
- **领域层之外的逻辑会泄漏和重复。** 控制器或应用服务中的规则会在不同的入口点之间被复制，并逐渐分道扬镳。
- **服务很容易被过度使用。** 每一个方法都可以被移到一个服务之中，这会直接导致一个[贫血领域模型](../贫血领域模型/)，其中的实体只是数据袋。
- **领域逻辑应当可以在没有基础设施的情况下进行测试。** 埋藏在同时进行 I/O 的代码中的规则测试起来既慢又笨拙。
- **语言应当是可见的。** 如果专家为这个操作起了一个名字，模型也应当有一个名字。

## 解决方案

当领域中的一个重要过程或转换不是一个实体或值对象的自然职责时，就把一个操作作为一个被声明为服务的独立接口添加到模型之中。Evans 描述了一个好的领域服务的三个特征：

1. 这个操作与一个并不是一个实体或值对象自然组成部分的领域概念相关。
2. 接口是用领域模型的其他元素来定义的。
3. 这个操作是无状态的：任何客户端都可以使用任何实例，而服务在两次调用之间不保留任何状态（当然，它可以改变传给它的领域对象的状态，或者产生新的领域对象）。

用领域的语言，按照活动为服务及其操作命名：`FulfillmentAllocator.allocate`、`FundsTransfer.transfer`、`PricingPolicy.priceFor`。让它的参数和结果是领域对象，而不是数据库行或 HTTP 请求。

清楚地定位三种服务会有所帮助：

- **领域服务**：跨越对象的业务规则。存在于领域层之中。示例：分配规则。
- **[应用服务](../应用服务/)**：协调一个用例：通过仓储加载聚合，调用领域对象和领域服务，提交事务，发布事件。不包含任何业务规则。示例：`PlaceOrder`。[服务层](../服务层/)是 Fowler 为这样一层服务起的名字。
- **基础设施服务**：诸如发送电子邮件或调用一个支付网关之类的技术能力。领域可以为它定义一个接口，但实现存在于领域之外。

参与者有领域服务（无状态的，常常是一个普通的函数，或者一个注入了只读策略的类）、它所接受和返回的领域对象，以及调用它的应用服务。

## 结构

```mermaid
flowchart LR
    API[HTTP controller] --> App[PlaceOrder application service]
    App -- "load" --> Repo[(Repositories)]
    App -- "allocate(order, stock, rates)" --> DS[FulfillmentAllocator domain service]
    DS -- "Allocation value" --> App
    App -- "order.assignFulfillment(allocation)" --> Order[Order aggregate]
    App -- "save, publish events" --> Repo
```

应用服务负责管道工作：它加载订单、一份库存水平的快照以及运费表，然后向领域服务请求一次分配。领域服务应用业务规则，并返回一个 `Allocation` 值对象。应用服务把那个值交给 `Order` 聚合，后者验证并记录它，然后进行保存。只有领域服务知道分配规则；只有聚合守护订单自身的不变量。

## 示例

```typescript
// Domain values
export type WarehouseId = "east" | "central" | "west" | "south";
export type Region = "NE" | "SE" | "MW" | "SW" | "NW";

export interface OrderLineRequest {
  sku: string;
  quantity: number;
}

export interface StockLevel {
  warehouse: WarehouseId;
  sku: string;
  onHand: number;
  safetyStock: number;
}

export interface ShippingRates {
  costCents(from: WarehouseId, to: Region): number;
}

export interface Shipment {
  warehouse: WarehouseId;
  lines: OrderLineRequest[];
}

export class Allocation {
  constructor(readonly shipments: readonly Shipment[]) {
    if (shipments.length === 0) throw new Error("An allocation needs at least one shipment");
  }
  get isSplit(): boolean {
    return this.shipments.length > 1;
  }
}

export class InsufficientStockError extends Error {
  constructor(readonly shortages: OrderLineRequest[]) {
    super(`Cannot allocate: short on ${shortages.map((s) => `${s.quantity} x ${s.sku}`).join(", ")}`);
    this.name = "InsufficientStockError";
  }
}

// Domain service: stateless, named in the language of the operations team.
export class FulfillmentAllocator {
  constructor(private readonly rates: ShippingRates) {}

  allocate(lines: readonly OrderLineRequest[], destination: Region, stock: readonly StockLevel[]): Allocation {
    const available = this.availability(stock);
    const byCost = [...available.keys()].sort(
      (a, b) => this.rates.costCents(a, destination) - this.rates.costCents(b, destination),
    );

    // Rule 1: prefer the cheapest single warehouse that can ship everything.
    const single = byCost.find((w) => lines.every((l) => (available.get(w)?.get(l.sku) ?? 0) >= l.quantity));
    if (single) return new Allocation([{ warehouse: single, lines: lines.map((l) => ({ ...l })) }]);

    // Rule 2: otherwise split, filling from the cheapest warehouse first.
    const remaining = new Map(lines.map((l) => [l.sku, l.quantity]));
    const shipments: Shipment[] = [];
    for (const warehouse of byCost) {
      const shipmentLines: OrderLineRequest[] = [];
      for (const [sku, needed] of remaining) {
        const take = Math.min(needed, available.get(warehouse)?.get(sku) ?? 0);
        if (take > 0) {
          shipmentLines.push({ sku, quantity: take });
          remaining.set(sku, needed - take);
        }
      }
      if (shipmentLines.length > 0) shipments.push({ warehouse, lines: shipmentLines });
    }

    const shortages = [...remaining].filter(([, qty]) => qty > 0).map(([sku, quantity]) => ({ sku, quantity }));
    if (shortages.length > 0) throw new InsufficientStockError(shortages);
    return new Allocation(shipments);
  }

  // Rule 3: safety stock is never allocatable.
  private availability(stock: readonly StockLevel[]): Map<WarehouseId, Map<string, number>> {
    const result = new Map<WarehouseId, Map<string, number>>();
    for (const level of stock) {
      const free = Math.max(0, level.onHand - level.safetyStock);
      const skus = result.get(level.warehouse) ?? new Map<string, number>();
      skus.set(level.sku, free);
      result.set(level.warehouse, skus);
    }
    return result;
  }
}
```

`Order` 聚合并不知道分配是如何工作的，但它确实守护着它自己关于接受一次分配的规则：它必须仍在等待履行，并且分配必须恰好覆盖所订购的东西。

```typescript
export class Order {
  private allocation: Allocation | null = null;

  constructor(
    readonly id: string,
    readonly destination: Region,
    readonly lines: readonly OrderLineRequest[],
  ) {}

  assignFulfillment(allocation: Allocation): void {
    if (this.allocation) throw new Error(`Order ${this.id} is already allocated`);
    const allocated = new Map<string, number>();
    for (const shipment of allocation.shipments) {
      for (const line of shipment.lines) allocated.set(line.sku, (allocated.get(line.sku) ?? 0) + line.quantity);
    }
    const matches = this.lines.length === allocated.size
      && this.lines.every((l) => allocated.get(l.sku) === l.quantity);
    if (!matches) throw new Error(`Allocation does not match order ${this.id}`);
    this.allocation = allocation;
  }
}
```

应用服务在设计上是很薄的。其中的一切都是协调；其中没有任何东西是业务规则。

```typescript
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
interface StockQuery {
  levelsFor(skus: string[]): Promise<StockLevel[]>;
}

export class AllocateOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly stock: StockQuery,
    private readonly allocator: FulfillmentAllocator,
  ) {}

  async execute(orderId: string): Promise<Allocation> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Unknown order ${orderId}`);
    const levels = await this.stock.levelsFor(order.lines.map((l) => l.sku));
    const allocation = this.allocator.allocate(order.lines, order.destination, levels);
    order.assignFulfillment(allocation);
    await this.orders.save(order);
    return allocation;
  }
}
```

因为领域服务除了注入的运费表之外是纯粹的，所以它的测试不需要数据库、不需要仓储的模拟，也不需要时钟：

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const rates: ShippingRates = {
  costCents: (from, to) => ({ east: { NE: 500 }, central: { NE: 900 } } as Record<string, Record<string, number>>)[from]?.[to] ?? 1_500,
};
const allocator = new FulfillmentAllocator(rates);

test("prefers one warehouse that can ship everything, even if not the cheapest", () => {
  const allocation = allocator.allocate(
    [{ sku: "LAMP-01", quantity: 2 }, { sku: "SHADE-07", quantity: 1 }],
    "NE",
    [
      { warehouse: "east", sku: "LAMP-01", onHand: 5, safetyStock: 1 },
      { warehouse: "east", sku: "SHADE-07", onHand: 1, safetyStock: 1 }, // only safety stock left
      { warehouse: "central", sku: "LAMP-01", onHand: 8, safetyStock: 2 },
      { warehouse: "central", sku: "SHADE-07", onHand: 4, safetyStock: 1 },
    ],
  );
  assert.equal(allocation.isSplit, false);
  assert.equal(allocation.shipments[0]?.warehouse, "central");
});
```

注意结果：东部更便宜，但它的最后一个灯罩是安全库存，所以分配器选择了中部以避免拆分。那条规则现在恰好存在于一个地方，而批处理作业和客服工具调用的是同一个 `FulfillmentAllocator`。

## 何时使用

- 一个业务操作涉及好几个实体或聚合，并且并不自然地属于其中任何一个（分配、匹配、账户之间的转账、路由、对一个购物篮进行定价）。
- 领域专家把这个操作作为一项独立的活动来命名。
- 把行为放在一个实体上会迫使那个实体依赖于其自然职责之外的对象。
- 同样的规则在好几个入口点（API、批处理作业、管理工具）都需要，并且正在应用程序代码中逐渐分道扬镳。
- 一次计算需要只读的参考数据，例如费率表或策略，而它们不应当是任何实体状态的一部分。

## 何时不使用

- 当行为属于一个实体或值对象时。如果一个方法只读取和修改一个对象的数据，就把它放在那里，并让那个对象保持丰富。首先求助于服务会产生一个[贫血领域模型](../贫血领域模型/)。
- 对于用例编排、事务、安全和 I/O。那是一个[应用服务](../应用服务/)，即使它被称为 `OrderService`。
- 对于技术能力（发送电子邮件、调用一个支付提供商）。那些是位于接口之后的基础设施服务。
- 作为一个从外部修改一个聚合的内部、从而绕过它的不变量的地方。一个领域服务调用聚合的方法；它不会越过它们。
- 当操作是一条关于某个东西是否符合条件的可复用规则时；一个[规约模式](../规约模式/)可能会更精确地表达它。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 为跨对象的业务规则提供了一个单一的、命名的归属 | 很容易被过度使用，把行为从实体中抽干 |
| 让实体保持内聚，并且没有不相关的依赖 | “服务”这个名称混淆了领域、应用和基础设施的角色 |
| 无状态并且纯粹，所以测试起来快速而简单 | 分散在服务和实体之间的逻辑可能更难找到 |
| 可以在多个用例和入口点之间复用 | 成长为“管理器”的服务会变成过程式代码 |
| 让一项领域活动在语言中变得可见 | 需要纪律来把 I/O 和编排挡在外面 |

核心矛盾在于一个丰富的模型与一个便利的模型之间。当概念确实是一项跨越对象的活动时，领域服务是一个丰富的模型的合理组成部分。它们也是通向过程式代码最常见的逃生舱，因为任何方法都可以被移到其中。一个有用的测试是：如果你可以把这个操作向一位领域专家解释为“X 做了 Y”，它就属于 X；如果解释是“我们考虑到这些 X 和 Z 来进行 Y”，它很可能就是一个领域服务。

## 实现要点

- **让它保持无状态。** 只注入诸如策略和费率表之类的只读协作者。不要在字段中缓存每个请求的数据。
- **在可能的地方优先使用纯函数。** 让应用服务加载数据并传入，使领域服务不进行 I/O。如果服务必须进行查询（例如，为了检查唯一性），就依赖于一个在领域中定义的接口。
- **返回值，然后让聚合应用它们。** 返回一个由 `Order` 接受的 `Allocation`，可以让每一个聚合负责它自己的不变量。
- **尊重聚合的边界。** 一个在一个事务中修改两个聚合的领域服务会破坏[聚合](../聚合/)的规则。如果两者都必须改变，优先使用事件和最终一致性，除非专家坚持要求原子性，并且两个聚合共享一个存储。
- **按照活动为它命名。** `FulfillmentAllocator`、`TransferFunds`、`PremiumCalculator`；而不是 `OrderManager` 或 `OrderHelper`。
- **函数就很好。** 在 TypeScript 中，一个导出一个 `allocate` 函数的模块就是一个完全合格的领域服务；一个类主要在需要注入策略时才有用。
- **与 GRASP 的关系。** 一个领域服务常常是领域层中的一个[纯虚构](../纯虚构/)，其合理性在于专家确实在谈论这项活动。

## 已知应用

- Evans 的 *Domain-Driven Design* 使用账户之间的资金转账以及一个货物路由服务作为领域服务的示例。
- Vernon 的 *Implementing Domain-Driven Design* 用一章的篇幅专门讨论服务，并展示了用于身份验证和计算的领域服务，把它们与应用服务分离开来。
- Microsoft 的 .NET 微服务指南在它的分层 DDD 微服务设计中区分了领域服务和应用服务。

## 相关模式

- [应用服务](../应用服务/)：编排用例并调用领域服务；不持有任何业务规则。
- [服务层](../服务层/)：Fowler 的应用边界层，它对应的是应用服务而不是领域服务。
- [聚合](../聚合/)：领域服务通过聚合的公共方法与它们一起工作，并尊重它们的边界。
- [实体](../实体/)和[值对象](../值对象/)：行为的默认归属；只有当两者都不合适时才使用一个服务。
- [贫血领域模型](../贫血领域模型/)：把所有的行为都移到服务之中所导致的反模式。
- [规约模式](../规约模式/)：封装一条可复用的业务规则或选择标准的一种替代方案。
- [纯虚构](../纯虚构/)：发明一个并非领域概念的类的 GRASP 原则；领域服务是它的领域语言版本。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 5 章“A Model Expressed in Software”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 7 章“Services”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler，“AnemicDomainModel”，martinfowler.com，2003 年。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年（Service Layer）。
- Microsoft，“Design a microservice domain model”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft，“Using tactical DDD to design microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Scott Millett 和 Nick Tune，*Patterns, Principles, and Practices of Domain-Driven Design*，Wrox，2015 年。<https://www.wiley.com/en-us/Patterns%2C+Principles%2C+and+Practices+of+Domain+Driven+Design-p-9781118714706>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly，2021 年。
