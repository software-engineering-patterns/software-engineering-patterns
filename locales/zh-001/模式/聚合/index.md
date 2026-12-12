---
title: 聚合
slug: 聚合
category: domain-driven-design
kind: pattern
summary: 把实体和值对象组合成一个簇，它有一个守护其不变量的根，并作为一个单一的单元被加载、修改和保存。
aliases:
  - 聚合根
  - 一致性边界
  - Aggregate Root
  - Consistency Boundary
tags:
  - domain-modeling
  - tactical-design
  - consistency
  - transactions
related:
  - 实体
  - 值对象
  - 仓储
  - 领域事件
  - 工厂
  - 乐观并发控制
  - saga-模式
  - 事务发件箱
---
# 聚合

## 概要

聚合是一簇被作为一个单元来进行数据修改的[实体](../实体/)和[值对象](../值对象/)。其中一个实体是聚合根：外部代码只能持有对根的引用，而每一次修改都要经过它，所以根可以强制执行那些必须在整个簇中始终成立的规则。每一个事务修改一个聚合，而聚合之间通过标识相互引用。

## 别名

聚合根（Aggregate Root，严格来说，根是入口实体，而聚合是整个簇）。一致性边界（Consistency Boundary），它描述了聚合的目的。不要把它与组合相关消息的[聚合器](../聚合器/)消息模式混淆，也不要与诸如 SQL 中的 `SUM` 之类的聚合函数混淆。

## 意图

围绕必须一起保持一致的对象组定义清晰的边界，使[不变量](https://en.wikipedia.org/wiki/Class_invariant)在一个地方被强制执行，事务保持很小，而并发的用户不会破坏彼此的修改。

## 问题

一家公司的采购系统让好几位员工编辑同一张采购订单。每一张订单都有订单行（一个零件、一个数量、一个价格）和一个已批准的支出限额。规则很简单：订单行的总额绝不能超过已批准的限额。

代码把 `PurchaseOrder` 和 `OrderLine` 建模为单独的对象，各自独立地加载和保存，而限额检查在添加订单行的控制器中运行。Alice 打开订单 PO-881，限额为 5,000 美元，当前总额为 4,200 美元，并添加了一条 500 美元的订单行。与此同时，Bob 打开了同一张订单，修改了一条现有订单行上的数量，增加了 600 美元。每一次检查都针对各自看到的内容通过了。两次保存都成功了，因为它们写入的是不同的行。订单现在的总额为 5,300 美元，而没有任何一个人单独违反了规则。

在同一个代码库中还有第二个相反的失败。为了“安全”，另一个团队让 `Supplier` 持有一个曾经向它下过的每一张采购订单的列表，所有这些都被一起加载。现在保存任何一张订单都会锁住供应商的那一行，而在月末期间，采购员们会因为在他们根本无意修改的供应商记录上互相等待而超时。

所以系统的边界既太小（一个跨越订单和订单行的不变量没有受到保护），又太大（不相关的订单在一个供应商上发生争用）。它所缺少的是一个关于哪些对象必须一起变化、哪些不需要的有意的决策。

## 背景与制约因素

- **有些规则跨越好几个对象。** “订单行的总额在限额之内”涉及订单及其所有的订单行。
- **并发是真实存在的。** 好几个用户和进程会同时修改数据；针对陈旧读取的检查会说谎。
- **大型事务会带来伤害。** 一起锁定许多对象或为它们设置版本会在负载下导致争用、死锁和保存失败。
- **对象图会诱人到处游走。** 如果每一个对象都可以导航到其他每一个对象，任何一次修改都可能触及任何东西，而没有任何东西有一个明确的负责者。
- **并非每一条规则都必须立即成立。** 许多跨对象的规则可以在几秒钟之内而不是在同一个事务之内得到满足，而业务通常对此没有意见。
- **分布式让风险更高。** 在一个有好几个数据库或服务的系统中，没有一个跨越一切的廉价事务；参见 [Pat Helland 的论证](https://www.cidrdb.org/cidr2007/papers/cidr07p15.pdf)：可扩展的系统必须在这样的边界之内工作。

## 解决方案

把实体和值对象聚集为聚合，并围绕每一个聚合定义边界。为每一个聚合选择一个实体作为根，并只允许外部对象持有对根的引用。在边界之内，在每一次操作结束时应用所有的不变量。通过每个聚合根一个的[仓储](../仓储/)，持久化和检索整个聚合。

Vaughn Vernon 的“Effective Aggregate Design”把这一点变成了四条实用的规则：

1. **在一致性边界中对真正的不变量进行建模。** 边界是围绕着在每一个事务结束时必须一致的东西来划定的，而不是围绕着在概念上是某个东西“一部分”的东西。
2. **设计小的聚合。** 大多数聚合都是一个根实体加上少数几个值对象。大的簇会发生争用，并且加载得很慢。
3. **通过标识引用其他聚合。** 一个 `PurchaseOrder` 持有一个 `SupplierId`，而不是一个 `Supplier` 对象。这让边界保持显式，并让聚合可以存在于不同的存储之中。
4. **在边界之外使用最终一致性。** 一个事务修改一个聚合。当一次修改必须导致其他地方的修改时，发布一个[领域事件](../领域事件/)，并在一个单独的事务中更新另一个聚合。

参与者有：

- **聚合根**：一个带有全局标识的实体，是修改的唯一入口点，也是不变量的守护者。
- **内部实体**：具有在聚合之内的局部标识（PO-881 的第 3 行），并且永远不会被交出去供修改。
- **值对象**：诸如金额和数量之类的不可变部分。
- **仓储**：以原子的方式加载和保存整个聚合，通常带有一个用于[乐观并发控制](../乐观并发控制/)的版本号。
- **领域事件**：宣布其他聚合或上下文会对其做出反应的修改。

## 结构

```mermaid
classDiagram
    direction LR
    class PurchaseOrder {
        <<aggregate root>>
        +PurchaseOrderId id
        +SupplierId supplierId
        -Money approvedLimit
        -int version
        +addLine(partNumber, quantity, unitPrice)
        +changeQuantity(lineNo, quantity)
        +submit()
        -assertWithinLimit()
    }
    class OrderLine {
        <<entity>>
        +int lineNo
        +string partNumber
        +int quantity
        +Money unitPrice
    }
    class Money {
        <<value object>>
    }
    class Supplier {
        <<separate aggregate root>>
        +SupplierId id
    }
    PurchaseOrder "1" *-- "many" OrderLine
    OrderLine --> Money
    PurchaseOrder ..> Supplier : references by id only
```

`PurchaseOrder` 拥有它的订单行；外部的任何东西都只能通过根来触及一个 `OrderLine`。每一个可能影响总额的操作都要经过根，而根会在返回之前检查限额。供应商是一个通过 ID 引用的单独的聚合，所以修改一张订单永远不会加载或锁住供应商。`version` 字段让仓储可以检测到对同一张订单的并发保存。

## 示例

```typescript
export class Money {
  private constructor(readonly cents: number, readonly currency: string) {}
  static of(cents: number, currency = "USD"): Money {
    if (!Number.isInteger(cents)) throw new Error("Money must be whole cents");
    return new Money(cents, currency);
  }
  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }
  times(quantity: number): Money {
    return new Money(this.cents * quantity, this.currency);
  }
  greaterThan(other: Money): boolean {
    return this.cents > other.cents;
  }
}

class OrderLine {
  constructor(
    readonly lineNo: number,
    readonly partNumber: string,
    private _quantity: number,
    readonly unitPrice: Money,
  ) {}
  get quantity(): number { return this._quantity; }
  get subtotal(): Money { return this.unitPrice.times(this._quantity); }
  // Only the root calls this; the class is not exported.
  setQuantity(quantity: number): void { this._quantity = quantity; }
}

export class LimitExceededError extends Error {
  constructor(orderId: string, total: Money, limit: Money) {
    super(`Purchase order ${orderId} would total ${total.cents} cents, over its limit of ${limit.cents}`);
    this.name = "LimitExceededError";
  }
}

export type PurchaseOrderEvent =
  | { type: "PurchaseOrderSubmitted"; orderId: string; supplierId: string; totalCents: number };

type Status = "draft" | "submitted";

export interface PurchaseOrderView {
  id: string;
  supplierId: string;
  status: Status;
  totalCents: number;
  lines: ReadonlyArray<{ lineNo: number; partNumber: string; quantity: number; unitPriceCents: number }>;
}

export class PurchaseOrder {
  private readonly lines: OrderLine[] = [];
  private status: Status = "draft";
  private readonly events: PurchaseOrderEvent[] = [];

  constructor(
    readonly id: string,
    readonly supplierId: string, // a reference by identity, not a Supplier object
    private readonly approvedLimit: Money,
    public version = 0,
  ) {}

  addLine(partNumber: string, quantity: number, unitPrice: Money): void {
    this.ensureDraft();
    if (quantity <= 0) throw new Error("Quantity must be positive");
    const lineNo = this.lines.length + 1;
    this.lines.push(new OrderLine(lineNo, partNumber, quantity, unitPrice));
    this.assertWithinLimit(() => this.lines.pop());
  }

  changeQuantity(lineNo: number, quantity: number): void {
    this.ensureDraft();
    const line = this.lines.find((l) => l.lineNo === lineNo);
    if (!line) throw new Error(`No line ${lineNo} on ${this.id}`);
    if (quantity <= 0) throw new Error("Quantity must be positive");
    const previous = line.quantity;
    line.setQuantity(quantity);
    this.assertWithinLimit(() => line.setQuantity(previous));
  }

  submit(): void {
    this.ensureDraft();
    if (this.lines.length === 0) throw new Error("Cannot submit an empty purchase order");
    this.status = "submitted";
    this.events.push({ type: "PurchaseOrderSubmitted", orderId: this.id, supplierId: this.supplierId, totalCents: this.total.cents });
  }

  get total(): Money {
    return this.lines.reduce((sum, line) => sum.add(line.subtotal), Money.of(0, this.approvedLimit.currency));
  }

  // Outsiders get a read-only view, never the internal OrderLine objects.
  view(): PurchaseOrderView {
    return {
      id: this.id, supplierId: this.supplierId, status: this.status, totalCents: this.total.cents,
      lines: this.lines.map((l) => ({ lineNo: l.lineNo, partNumber: l.partNumber, quantity: l.quantity, unitPriceCents: l.unitPrice.cents })),
    };
  }

  pullEvents(): PurchaseOrderEvent[] {
    return this.events.splice(0, this.events.length);
  }

  private assertWithinLimit(undo: () => void): void {
    const total = this.total;
    if (total.greaterThan(this.approvedLimit)) {
      undo(); // leave the aggregate exactly as it was
      throw new LimitExceededError(this.id, total, this.approvedLimit);
    }
  }

  private ensureDraft(): void {
    if (this.status !== "draft") throw new Error(`Purchase order ${this.id} is ${this.status}`);
  }
}
```

仓储带着一个版本检查保存整个聚合。这正是把 Alice 和 Bob 之间的竞争变成一次干净的冲突、而不是一次无声的规则违反的东西。

```typescript
export class ConcurrencyConflictError extends Error {}

export interface PurchaseOrderRepository {
  findById(id: string): Promise<PurchaseOrder | undefined>;
  // Saves root, lines, and pending events atomically if the stored version still equals order.version.
  save(order: PurchaseOrder): Promise<void>;
}

export class AddLineHandler {
  constructor(private readonly orders: PurchaseOrderRepository) {}

  async handle(cmd: { orderId: string; partNumber: string; quantity: number; unitPriceCents: number }): Promise<void> {
    const order = await this.orders.findById(cmd.orderId);
    if (!order) throw new Error(`Unknown purchase order ${cmd.orderId}`);
    order.addLine(cmd.partNumber, cmd.quantity, Money.of(cmd.unitPriceCents));
    await this.orders.save(order); // one aggregate per transaction
  }
}

// What happens to Alice and Bob now:
// 1. Both load PO-881 at version 7 (total $4,200, limit $5,000).
// 2. Alice adds a $500 line; the root checks $4,700 <= $5,000 and her save moves it to version 8.
// 3. Bob raises a quantity by $600; his in-memory check passes against version 7,
//    but save() finds version 8 in storage and throws ConcurrencyConflictError.
// 4. Bob's client reloads (total $4,700) and retries: the root now rejects $5,300 with LimitExceededError.
```

对提交做出反应发生在聚合之外。一个监听 `PurchaseOrderSubmitted` 的处理器在它自己的事务中更新供应商的未结承诺金额。如果供应商的更新失败了，它会被重试；采购订单不会等待它，也永远不会锁住供应商。

```typescript
interface SupplierRepository {
  findById(id: string): Promise<{ recordCommitment(cents: number, orderId: string): void } | undefined>;
  save(supplier: unknown): Promise<void>;
}

export async function onPurchaseOrderSubmitted(
  event: Extract<PurchaseOrderEvent, { type: "PurchaseOrderSubmitted" }>,
  suppliers: SupplierRepository,
): Promise<void> {
  const supplier = await suppliers.findById(event.supplierId);
  if (!supplier) return;
  supplier.recordCommitment(event.totalCents, event.orderId); // idempotent per orderId
  await suppliers.save(supplier);
}
```

在生产环境中，你会使用一个[事务发件箱](../事务发件箱/)，在与订单相同的事务中存储事件，使一个事件永远不会因为进程在保存和发布之间崩溃而丢失。

## 何时使用

- 你有一个[领域模型](../领域模型/)，其中带有跨越好几个对象、并且在每一次修改之后都必须成立的不变量。
- 好几个用户或进程并发地修改同样的业务对象。
- 你需要关于一个事务可以触及什么的清晰规则，尤其是在系统增长或者变成分布式的时候。
- 你希望每一个仓储、事件流或服务都拥有定义明确的数据单元。聚合是[事件溯源](../事件溯源/)流的天然单位。
- 对象图已经变得如此相互连接，以至于任何一次修改似乎都会加载并锁住半个数据库。

## 何时不使用

- 对于没有跨对象不变量的简单 CRUD 界面；一个[事务脚本](../事务脚本/)或[活动记录](../活动记录/)的繁文缛节更少。
- 对于读模型、报表和搜索。直接查询它们，或者用[命令查询职责分离](../命令查询职责分离/)构建投影；为了显示列表而加载聚合既慢又毫无意义。
- 当一条规则确实必须同时在许多实例之间成立时（例如，“用户名是全局唯一的”），而你试图把它强行塞进一个巨大的聚合之中。使用一个数据库约束、一个预留聚合，或者一个带有专门检查的[领域服务](../领域服务/)。
- 当业务无法容忍相关修改之间的任何延迟，而这些修改又无法共享一个边界时。重新审视模型，或者有意识地接受一个更大的边界，而不是假装小的聚合是免费的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 不变量恰好在一个地方被强制执行 | 选择边界很难，而错误的撤销代价很高 |
| 小的、可预测的事务，争用很少 | 跨聚合的规则变成了最终一致的 |
| 为持久化、缓存、事件和分片提供了清晰的单位 | 需要管理更多的事件、处理器和失败模式 |
| 并发的编辑会响亮地失败，而不是破坏数据 | 有些查询需要投影而不是导航 |
| 边界可以很好地映射到服务和数据库上 | 习惯了丰富的对象图的开发者会觉得 ID 引用很别扭 |

核心矛盾在于一致性与并发之间。一个更大的聚合可以以原子的方式强制执行更多的规则，但它被加载得更频繁、被锁定得更频繁，发生冲突也更频繁。一个更小的聚合可以扩展并保持快速，但会把规则推到最终一致性之中，带有事件和补偿。Vernon 的建议是从小处开始，只有当一个真正的不变量要求时才扩大一条边界，并询问领域专家一条跨聚合的规则真正需要多快得到满足。答案常常是“在几分钟之内就可以”。

## 实现要点

- **首先找到不变量。** 问一问“在每一次单独的修改之后，什么必须为真？”这些规则，并且只有这些规则，定义了边界。
- **让内部保持私有。** 不要导出内部实体类，也不要返回可变的集合。返回副本或只读视图。
- **每个聚合根一个仓储。** 没有 `OrderLineRepository`。
- **为根设置版本。** 在每一次保存聚合的任何部分时递增一个版本并检查它，使对订单行的修改也能正确地产生冲突。
- **在失败时让聚合保持有效。** 在修改之前进行验证，或者像示例那样进行撤销，使一个抛出的错误永远不会在内存中留下只应用了一半的状态。
- **用事件在聚合之间进行协调。** 对于简单的反应使用处理器，对于带有补偿的多步骤工作流使用一个[Saga 模式](../saga-模式/)或[流程管理器](../流程管理器/)。
- **注意大小。** 带有数千个子对象的聚合（一篇帖子上的所有评论、一个账户上的所有交易）通常预示着缺少了一个聚合。把子对象建模为通过 ID 引用父对象的独立聚合。
- **不要把它与[工作单元](../工作单元/)混淆。** 一个工作单元跟踪一个业务事务之内的修改；聚合定义的是那个事务应当被允许修改什么。

## 已知应用

- Evans 的 *Domain-Driven Design* 使用一张带有已批准限额和订单项的采购订单来阐述聚合不变量，并使用货运示例来阐述边界。
- Vernon 的“Effective Aggregate Design”系列文章以及 *Implementing Domain-Driven Design* 使用一个 Scrum 产品待办列表来展示为什么大的聚合会在并发之下失败。
- 诸如 EventStoreDB（现为 KurrentDB）之类的事件溯源数据库按聚合实例组织流，而诸如 Axon Framework（Java）之类的框架围绕着聚合构建它们的命令模型。
- Microsoft 的 eShopOnContainers 参考应用程序在它的订购微服务中把 `Order` 建模为一个带有订单项的聚合根。

## 相关模式

- [实体](../实体/)：根以及任何带有标识的内部对象。
- [值对象](../值对象/)：让聚合保持小而安全的不可变部分。
- [仓储](../仓储/)：加载和保存整个聚合，每个根一个仓储。
- [工厂](../工厂/)：以一个有效的初始状态创建复杂的聚合。
- [领域事件](../领域事件/)：聚合如何宣布其他对象会对其做出反应的修改。
- [乐观并发控制](../乐观并发控制/)：检测对同一个聚合的并发保存。
- [Saga 模式](../saga-模式/)：在好几个聚合或服务之间协调长时间运行的工作。
- [事务发件箱](../事务发件箱/)：与状态变更一起可靠地发布一个聚合的事件。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 6 章“The Life Cycle of a Domain Object”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon，“Effective Aggregate Design”，第 I 至 III 部分，2011 年。<https://www.dddcommunity.org/library/vernon_2011/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 10 章“Aggregates”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler，“DDD_Aggregate”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/DDD_Aggregate.html>
- Pat Helland，“Life beyond Distributed Transactions: an Apostate's Opinion”，Conference on Innovative Data Systems Research（CIDR），2007 年。<https://www.cidrdb.org/cidr2007/papers/cidr07p15.pdf>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Microsoft，“Design a microservice domain model”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft，“Using tactical DDD to design microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly，2021 年。
