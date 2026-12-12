---
title: 依赖映射
slug: 依赖映射
category: enterprise-application
kind: pattern
summary: 让所有者的映射器加载和保存一个没有自己身份的子类，使子对象永远不需要映射器、标识字段或单独的变更追踪。
aliases:
  - 从属集合
  - 元素集合
  - Owned Collection
  - Element Collection
tags:
  - object-relational-mapping
  - persistence
  - aggregates
  - relational-databases
related:
  - 外键映射
  - 嵌入值
  - 聚合
  - 数据映射器
  - 工作单元
  - 标识字段
  - 值对象
  - 乐观离线锁
---
# 依赖映射

## 概要

依赖映射让一个类负责持久化另一个类。从属对象（一个订单明细行、一个路线站点、一个发票条目）恰好属于一个所有者，并且自身没有任何意义，所以它没有映射器，没有自己的[标识字段](../标识字段/)，在标识映射中也没有条目。所有者的映射器随所有者一起加载从属对象，并在保存时通常会整体地删除并重写它们。

## 别名

从属集合（owned collection）或元素集合（element collection）。Java Persistence API 把一个可嵌入的从属对象的集合称为 `@ElementCollection`，而 Entity Framework Core 在用 `OwnsMany` 映射它们时称之为从属实体类型（owned entity types）。

## 意图

通过让所有者负责从属对象在数据库中的整个生命周期，简化那些只会通过单个所有者被访问到的对象的持久化。

## 问题

一个采购系统有采购订单，而每一个订单都有明细行：一个 SKU、一个数量和一个单价。一个明细行离开它的订单就毫无意义。没有人会直接查找“第 3 行”，没有其他对象持有对它的引用，而当订单被删除时，它的明细行也随之而去。

如果你像映射任何其他实体那样映射明细行，你就要为它们并不需要的机制付出代价。每一个明细行都得到一个代理键、一个映射器、标识映射中的一个位置，并且每一次插入、更新和删除都要向[工作单元](../工作单元/)登记。编辑一个数量的代码必须记得把这个明细行标记为脏。移除一个明细行的代码必须把它标记为待删除。当一位采购员重新排列了明细行、删除了两行并添加了一行时，映射器必须在各行之间算出一个精确的更新和删除序列。这些步骤中的每一步都是滋生缺陷的地方，而它们没有一个服务于真正的需求，因为任何人对明细行所做的唯一事情，就是随订单一起加载和保存它们。

## 背景与制约因素

- **子对象终其一生只有一个所有者。** 它从不被共享，从不被转移到另一个所有者，也从不被其他地方引用。
- **子对象通过所有者被读取和写入。** 没有任何查询、屏幕或服务会单独加载它。
- **精确的变更追踪代价高昂。** 单独地追踪每一个子对象的脏状态，会让映射器代码和工作单元条目成倍增加。
- **整体重写要付出写入的代价。** 在每一次保存时删除并重新插入每一个明细行，所做的 I/O 比严格需要的更多。
- **一致性规则跨越所有者和子对象。** 一个订单的总额、明细行数量限制或信用检查会同时涉及所有的明细行，所以它们应当一起变化。
- **其他代码会忍不住伸手进来。** 如果所有者之外的某样东西持有对一个从属对象的引用，整体保存可能会悄无声息地让这个引用失效。

## 解决方案

让所有者的映射器承担从属对象的全部职责。

- **加载。** 当所有者被加载时，映射器在同一个操作中加载它的从属对象，要么使用一次连接查询，要么使用一次以所有者 ID 为键的第二次查询，并把它们作为普通的对象构建在所有者内部。
- **保存。** 当所有者被插入时，映射器插入它的从属对象。当所有者被更新时，映射器删除所有者的所有从属数据行，并插入当前的那些。当所有者被删除时，从属对象也会被删除，通常是通过一个级联外键。
- **变更追踪。** 从属对象不向工作单元登记。对一个从属对象的任何修改都要经过所有者上的一个方法，这个方法会把所有者标记为脏。所有者才是持久化的单位。
- **身份。** 从属数据行在数据库中需要一个键，但它可以是派生出来的：所有者的键加上一个位置或明细行号。不需要任何内存中的身份，这使得从属对象成为不可变[值对象](../值对象/)的良好候选。

参与者：

- **所有者**（`PurchaseOrder`），一个带有标识字段的实体。
- **从属对象**（`OrderLine`），只能通过所有者访问到。
- **所有者映射器**，它读取和写入两张数据表。

这个模式是领域驱动设计中[聚合](../聚合/)在持久化这一边的体现：所有者是聚合根，而从属对象是外部世界不得引用的内部构件。

## 结构

```mermaid
classDiagram
  class PurchaseOrder {
    +id: number
    +supplierId: number
    +version: number
    +lines: OrderLine[]
    +addLine()
    +changeQuantity()
    +removeLine()
  }
  class OrderLine {
    +sku: string
    +quantity: number
    +unitPriceCents: number
  }
  class PurchaseOrderMapper {
    +find(id)
    +insert(order)
    +update(order)
  }
  PurchaseOrder *-- "0..*" OrderLine : owns
  PurchaseOrderMapper ..> PurchaseOrder : loads and saves
  PurchaseOrderMapper ..> OrderLine : loads and saves
```

组合关系的菱形是重要的部分：一个明细行只存在于它的订单内部。没有 `OrderLineMapper`。在数据库中，`purchase_order_lines` 有一个指向 `purchase_orders` 的带有 `ON DELETE CASCADE` 的外键，以及一个 `(order_id, line_no)` 主键，其中 `line_no` 是映射器在保存时分配的位置。

## 示例

明细行是不可变的值。每一次修改都要经过订单，而订单追踪它自己的脏标志。映射器在更新表头的同一个事务中重写明细行，并使用一个版本列来检测并发的编辑。

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class OrderLine {
  constructor(
    readonly sku: string,
    readonly quantity: number,
    readonly unitPriceCents: number,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("quantity must be a positive integer");
  }

  get totalCents(): number {
    return this.quantity * this.unitPriceCents;
  }
}

class PurchaseOrder {
  private dirty = false;

  constructor(
    readonly id: number,
    readonly supplierId: number,
    readonly version: number,
    private lines: OrderLine[],
  ) {}

  get items(): readonly OrderLine[] {
    return this.lines;
  }

  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.totalCents, 0);
  }

  get isDirty(): boolean {
    return this.dirty;
  }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    if (this.lines.length >= 200) throw new Error("an order holds at most 200 lines");
    this.lines = [...this.lines, new OrderLine(sku, quantity, unitPriceCents)];
    this.dirty = true;
  }

  changeQuantity(sku: string, quantity: number): void {
    this.lines = this.lines.map((l) => (l.sku === sku ? new OrderLine(l.sku, quantity, l.unitPriceCents) : l));
    this.dirty = true;
  }

  removeLine(sku: string): void {
    this.lines = this.lines.filter((l) => l.sku !== sku);
    this.dirty = true;
  }
}

type OrderRow = { id: number; supplier_id: number; version: number };
type LineRow = { sku: string; quantity: number; unit_price_cents: number };

class PurchaseOrderMapper {
  constructor(private readonly db: Sql) {}

  async find(id: number): Promise<PurchaseOrder | undefined> {
    const [row] = await this.db.query<OrderRow>(
      "SELECT id, supplier_id, version FROM purchase_orders WHERE id = $1",
      [id],
    );
    if (!row) return undefined;
    const lines = await this.db.query<LineRow>(
      "SELECT sku, quantity, unit_price_cents FROM purchase_order_lines WHERE order_id = $1 ORDER BY line_no",
      [id],
    );
    return new PurchaseOrder(
      row.id,
      row.supplier_id,
      row.version,
      lines.map((l) => new OrderLine(l.sku, l.quantity, l.unit_price_cents)),
    );
  }

  async update(order: PurchaseOrder): Promise<void> {
    if (!order.isDirty) return;
    await this.db.transaction(async (tx) => {
      const bumped = await tx.query<{ id: number }>(
        "UPDATE purchase_orders SET version = version + 1, total_cents = $3 WHERE id = $1 AND version = $2 RETURNING id",
        [order.id, order.version, order.totalCents],
      );
      if (bumped.length === 0) throw new Error(`Purchase order ${order.id} was changed by someone else`);

      // Dependents have no identity to track, so replace them wholesale.
      await tx.query("DELETE FROM purchase_order_lines WHERE order_id = $1", [order.id]);
      await this.insertLines(tx, order);
    });
  }

  private async insertLines(tx: Sql, order: PurchaseOrder): Promise<void> {
    const lines = order.items;
    if (lines.length === 0) return;
    await tx.query(
      `INSERT INTO purchase_order_lines (order_id, line_no, sku, quantity, unit_price_cents)
       SELECT $1, n, sku, qty, price
         FROM unnest($2::int[], $3::text[], $4::int[], $5::int[]) AS t(n, sku, qty, price)`,
      [
        order.id,
        lines.map((_, i) => i + 1),
        lines.map((l) => l.sku),
        lines.map((l) => l.quantity),
        lines.map((l) => l.unitPriceCents),
      ],
    );
  }
}

// Usage: a buyer edits a draft order.
export async function reviseDraft(db: Sql, orderId: number): Promise<number> {
  const mapper = new PurchaseOrderMapper(db);
  const order = await mapper.find(orderId);
  if (!order) throw new Error(`No purchase order ${orderId}`);

  order.changeQuantity("BOLT-M8-50", 400);
  order.removeLine("WASHER-M8");
  order.addLine("NUT-M8", 400, 4);

  await mapper.update(order);
  return order.totalCents;
}
```

注意缺少了什么。没有 `OrderLineMapper`，内存中没有明细行 ID，也没有每个明细行的脏标志。订单守护着它自己的不变式（200 行的上限、正的数量），而映射器把整个订单当作一个单位来对待。表头数据行上的版本检查也保护了明细行，因为没有人能在不提升表头版本的情况下重写明细行；这是在所有者层面应用[乐观离线锁](../乐观离线锁/)的一个小小的实例。

## 何时使用

- 子对象在它们的整个生命中恰好只有一个所有者：订单明细行、发票条目、路线站点、食谱配料、地址历史条目。
- 所有者之外没有任何东西持有对一个子对象的引用，也没有任何查询会在没有其所有者的情况下加载子对象。
- 集合的规模是小到中等的，所以在保存时重写它们代价很低。
- 你在对一个领域驱动设计中的聚合进行建模，并希望持久化边界与一致性边界相吻合。
- 子对象天然就是值，而你希望让它们成为不可变的。

## 何时不使用

- 其他对象需要直接引用子对象，例如一批指向特定订单明细行的货物。子对象现在需要它自己的身份；用[外键映射](../外键映射/)来映射它。
- 集合很大（数千行），或者以很高的频率一次修改一个元素。删除再重新插入会产生大量的写入流量和锁争用；改为按行追踪变更。
- 子数据行是其他数据表的外键的目标，或者是把删除再插入视为真正删除的审计触发器的目标。
- 这个“子对象”是一个只有几个字段的单个值，而不是一个集合。[嵌入值](../嵌入值/)把它存储在所有者的数据行中，不需要第二张表。
- 报表和其他服务会大量地单独查询子对象。它们会看到明细行号在每一次保存时都发生变动，这可能会打破它们的假设。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每个聚合一个映射器；子对象没有映射器、标识字段或标识映射条目。 | 所有者的每一次保存都会重写它所有的子对象，即使只有一个发生了变化。 |
| 变更追踪简化为所有者上的单个脏标志。 | 子对象不能从外部被引用，这必须通过约定或设计来强制保证。 |
| 从属对象可以是不可变的值，这消除了一类别名缺陷。 | 行级的历史记录和触发器看到的是删除和插入，而不是更新。 |
| 所有者层面的加锁一致地保护了整个聚合。 | 明细行号或位置在保存时会被重新分配，所以它们不是稳定的标识符。 |
| 加载和保存与领域的一致性边界相吻合。 | 大型集合会让整体处理的方式变慢。 |

核心矛盾在于精确与简单之间。单独地追踪每一个子数据行，能给你最少的写入和稳定的行身份，代价是大量的代码和大量的缺陷。依赖映射有意地放弃了这种精确：所有者是唯一拥有身份的东西，而它的子对象作为一个整块被重写。当子对象数量不多、为其所有者所私有、并且总是被一起处理时，这个赌注就会得到回报，而这恰恰就是一个设计良好的聚合的形态。

## 实现要点

- **让所有修改都经过所有者。** 把集合暴露为只读的（`readonly OrderLine[]`），并给所有者提供用于编辑的方法。如果调用者可以往数组中添加元素，所有者就无从知道它是脏的。
- **在可能的时候让从属对象成为不可变的。** 替换一个明细行而不是修改它，意味着没有任何过时的引用能够背着所有者修改它。
- **如果集合增长了，就比较差异而不是重写。** 你可以保留依赖映射的所有权规则，同时通过与加载时拍下的一个快照进行比较，计算出插入、更新和删除。
- **在从属数据表的外键上使用级联删除**，使删除所有者不会留下孤儿。
- **谨慎地嵌套。** 一个从属对象可以拥有它自己的从属对象（一个带有其送货时间窗口的路线站点）。根映射器处理所有的层级，所以要让深度保持浅显。
- **用一次往返进行测试。** 加载一个所有者，修改它，保存，重新加载，然后进行比较。这比对映射器的 SQL 进行单元测试能更快地捕获顺序缺陷和被遗忘的列。

## 已知应用

- Java Persistence API 的 `@ElementCollection` 把一个基本值或可嵌入值的集合映射到一张由实体所拥有的集合表，而没有单独的实体身份。对于没有键的无序集合，Hibernate 通常会在它们发生变化时重新创建集合的数据行，这就是同样的删除再重新插入的策略。
- Entity Framework Core 中使用 `OwnsMany` 的从属实体类型把从属集合存储在一张单独的表中，通过所有者被加载和保存。
- 诸如 MongoDB 之类的文档数据库把子数组嵌入到父文档内部，这以一种不同的存储布局提供了同样的所有权语义。

## 相关模式

- [聚合](../聚合/)：依赖映射在持久化层中所实现的那个领域驱动设计概念。
- [外键映射](../外键映射/)：针对拥有自己的身份、并且可以在所有者之间移动的子对象的一般性映射。
- [嵌入值](../嵌入值/)：把单个从属值存储在所有者自己的数据行中，而不是一张子数据表中。
- [值对象](../值对象/)：从属对象的天然形态，因为它们不需要身份。
- [标识字段](../标识字段/)：所有者需要它，而它的从属对象不需要。
- [工作单元](../工作单元/)：只追踪所有者；从属对象从不被登记。
- [数据映射器](../数据映射器/)：所有者的数据映射器完成所有的工作。
- [乐观离线锁](../乐观离线锁/)：所有者上的一个版本保护了整个集合。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。这个模式的出处。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Dependent Mapping”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/dependentMapping.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。定义了聚合，即这个模式在领域这一边的对应物。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。关于聚合设计和持久化的实用指导。
- Microsoft，“Owned Entity Types”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/modeling/owned-entities>
- Hibernate ORM 用户指南，“Collections”。<https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Jakarta Persistence 规范。<https://jakarta.ee/specifications/persistence/>
- Wikipedia，“Object composition”。<https://en.wikipedia.org/wiki/Object_composition>
