---
title: 数据映射器
slug: 数据映射器
category: enterprise-application
kind: pattern
summary: 一层映射器对象，它在领域对象与数据库之间移动数据，同时让双方对彼此一无所知。
aliases: []
tags:
  - persistence
  - object-relational-mapping
  - databases
  - orm
  - layering
related:
  - 活动记录
  - 仓储
  - 工作单元
  - 标识映射
  - 领域模型
  - 元数据映射
  - 映射器
  - 表数据入口
---
# 数据映射器

## 概要

数据映射器是一个单独的对象，它唯一的工作就是在内存中的领域对象与数据库表之间传输数据。领域对象包含业务逻辑，并且对 SQL 一无所知；数据库模式对这些对象一无所知；映射器在两者之间进行转换。它比把持久化放在对象本身上需要更多的代码，而作为回报，它让领域模型和模式各自采取适合它们自己的形态。

## 意图

把内存中的对象模型与数据库模式分离开来，使两者都可以独立地演进，并使领域逻辑可以在对持久化一无所知的情况下被编写和测试。

## 问题

你的订单领域已经超出了它的数据表。一个订单有明细行；每一个明细行有一个 SKU（库存单位）、一个数量和一个单价；价格是带有币种的货币值，永远不是裸露的数字；订单总额由它的明细行派生而来；而下一个订单会执行一些需要通盘考虑所有明细行的规则。在代码中，你想要一个持有一个 `OrderLine` 对象列表、并使用一个 `Money` [值对象](../值对象/)的 `Order` 对象。

与此同时，数据库有一张 `orders` 表和一张 `order_lines` 表，价格被存储为两个列（`unit_price_cents` 和 `currency`），还有一个用来保持明细行顺序的位置列。其他的报表作业读取同样的数据表，所以你无法为了适应你的类而重塑它们。

使用[活动记录](../活动记录/)时，每一个类都必须映射一张表，所以 `Money` 无法作为一个真正的对象存在，`Order` 无法简单地拥有它的明细行，而每一个针对“一个订单至少需要一个明细行”这条规则的测试都需要一个数据库。形态不再匹配了。这种对象图与数据行集合之间的不匹配，就是[对象关系阻抗失配](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch)，而你需要一个不在领域对象内部的地方来解决它。

## 背景与制约因素

- **丰富的领域逻辑值得拥有普通的对象。** 关于订单的规则应当可以用普通的类、集合和值对象来表达，并且可以在几毫秒之内进行测试。
- **模式有它自己的约束。** 规范化、遗留的列、报表需求以及同一个数据库的其他使用者，都塑造着数据表。
- **转换是实实在在的工作。** 把值对象拆分为列、组装子集合以及转换类型，必须在某个地方进行。
- **更多的层次意味着更多的代码。** 每个聚合一个映射器，比对象上的方法需要编写和维护的东西更多。
- **持久化关注点并不会消失。** 变更追踪、身份、延迟加载和事务仍然必须被处理，只是现在是在对象之外。
- **依赖应当指向内部。** 业务代码不应当导入数据库代码；持久化层可以依赖于领域，而不是反过来。

## 解决方案

为每一个领域类或[聚合](../聚合/)引入一个映射器。映射器：

- **加载**：运行查询，读取数据行，并构建出完整成形的领域对象，包括子集合和值对象。
- **保存**：读取一个领域对象的状态，并把它写成跨越其所涉及的任意多张表的插入、更新和删除。
- **查找**：提供诸如 `findById` 或 `findPlacedBetween` 之类的查询方法，它们返回领域对象，而不是数据行。

参与者有：

- **领域对象**：带有状态和行为、没有任何对映射器或数据库的引用的普通类。它们需要一种从已存储的状态中重建自己、而又不必再次运行创建规则的方式，例如一个 `reconstitute` 工厂。
- **数据映射器**：转换者。它同时依赖于领域类和数据库，而两者都不依赖于它。
- **数据库**：数据表、连接、事务。
- **辅助模式**，大多数真实的映射器都会加上它们：一个[标识映射](../标识映射/)，使每一行在每个会话中只被加载一次；一个[工作单元](../工作单元/)，用来追踪发生了什么变化，并在一个事务中写入它；用于关联的[延迟加载](../延迟加载/)；以及把每一个对象与它的数据行联系起来的[标识字段](../标识字段/)。

它与邻居们的区别值得说清楚。一个[表数据入口](../表数据入口/)或[行数据入口](../行数据入口/)也会隐藏 SQL，但它交回的是表形态的记录，而调用者仍然要从中构建领域对象。一个数据映射器交回的是领域对象。一个[仓储](../仓储/)位于更高的一层：它以领域的术语（“所有逾期的订单”）呈现一个类似集合的接口，并且通常在下面用一个或多个数据映射器来实现。数据映射器是一般性的[映射器](../映射器/)模式的一种特化，后者连接任何两个必须对彼此保持无知的子系统。

## 结构

```mermaid
classDiagram
    class Order {
        +id: string
        +customerId: string
        +lines: OrderLine[]
        +total: Money
        +addLine(sku, price, qty)
        +place(now)
        +reconstitute(state)$ Order
    }
    class OrderLine {
        +sku: string
        +unitPrice: Money
        +quantity: number
    }
    class OrderMapper {
        +findById(id) Order
        +save(order)
        -toDomain(orderRow, lineRows) Order
    }
    class Database {
        +query(sql, params)
        +transaction(work)
    }
    Order *-- OrderLine
    OrderMapper ..> Order : builds and reads
    OrderMapper --> Database : SQL
```

应用程序向映射器请求一个订单。映射器查询 `orders` 和 `order_lines`，然后调用 `Order.reconstitute` 来重建对象图。应用程序在这个订单上调用领域方法，而这些方法从不触及数据库。完成之后，它把订单交还给映射器的 `save`，由它在一个事务中写入订单行及其明细行。箭头从映射器指向领域和数据库，永远不会从领域指向外部。

## 示例

领域模块不从持久化中导入任何东西。

```typescript
// domain/order.ts
export class Money {
  constructor(readonly cents: number, readonly currency: string) {
    if (!Number.isInteger(cents)) throw new Error("Money must be whole cents");
  }
  static zero(currency: string): Money {
    return new Money(0, currency);
  }
  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }
  times(quantity: number): Money {
    return new Money(this.cents * quantity, this.currency);
  }
}

export class OrderLine {
  constructor(readonly sku: string, readonly unitPrice: Money, readonly quantity: number) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be positive");
  }
  get total(): Money {
    return this.unitPrice.times(this.quantity);
  }
}

export type OrderStatus = "draft" | "placed";

export interface OrderState {
  id: string;
  customerId: string;
  currency: string;
  status: OrderStatus;
  placedAt: Date | null;
  lines: OrderLine[];
}

export class Order {
  private constructor(private state: OrderState) {}

  static create(customerId: string, currency: string): Order {
    return new Order({ id: crypto.randomUUID(), customerId, currency, status: "draft", placedAt: null, lines: [] });
  }

  // For mappers only: rebuild from storage without re-running creation rules.
  static reconstitute(state: OrderState): Order {
    return new Order({ ...state, lines: [...state.lines] });
  }

  get id(): string { return this.state.id; }
  get customerId(): string { return this.state.customerId; }
  get currency(): string { return this.state.currency; }
  get status(): OrderStatus { return this.state.status; }
  get placedAt(): Date | null { return this.state.placedAt; }
  get lines(): readonly OrderLine[] { return this.state.lines; }

  get total(): Money {
    return this.state.lines.reduce((sum, line) => sum.add(line.total), Money.zero(this.currency));
  }

  addLine(sku: string, unitPrice: Money, quantity: number): void {
    if (this.status !== "draft") throw new Error("Order is no longer editable");
    if (unitPrice.currency !== this.currency) throw new Error("Currency mismatch");
    this.state.lines.push(new OrderLine(sku, unitPrice, quantity));
  }

  place(now: Date): void {
    if (this.status !== "draft") throw new Error("Order already placed");
    if (this.state.lines.length === 0) throw new Error("Order has no lines");
    this.state.status = "placed";
    this.state.placedAt = now;
  }
}
```

映射器住在持久化层中，并且知道两边的情况。

```typescript
// persistence/order-mapper.ts
import { Money, Order, OrderLine, type OrderStatus } from "../domain/order";

export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Database) => Promise<T>): Promise<T>;
}

interface OrderRow {
  id: string;
  customer_id: string;
  currency: string;
  status: OrderStatus;
  placed_at: Date | null;
}

interface OrderLineRow {
  sku: string;
  unit_price_cents: number;
  currency: string;
  quantity: number;
}

export class OrderMapper {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Order | null> {
    const [orderRow] = await this.db.query<OrderRow>(
      "SELECT id, customer_id, currency, status, placed_at FROM orders WHERE id = $1",
      [id],
    );
    if (!orderRow) return null;
    const lineRows = await this.db.query<OrderLineRow>(
      "SELECT sku, unit_price_cents, currency, quantity FROM order_lines WHERE order_id = $1 ORDER BY position",
      [id],
    );
    return this.toDomain(orderRow, lineRows);
  }

  async save(order: Order): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO orders (id, customer_id, currency, status, placed_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, placed_at = EXCLUDED.placed_at`,
        [order.id, order.customerId, order.currency, order.status, order.placedAt],
      );
      // Lines are owned by the order, so replace them wholesale.
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [order.id]);
      for (const [position, line] of order.lines.entries()) {
        await tx.query(
          "INSERT INTO order_lines (order_id, position, sku, unit_price_cents, currency, quantity) " +
            "VALUES ($1, $2, $3, $4, $5, $6)",
          [order.id, position, line.sku, line.unitPrice.cents, line.unitPrice.currency, line.quantity],
        );
      }
    });
  }

  private toDomain(row: OrderRow, lineRows: OrderLineRow[]): Order {
    return Order.reconstitute({
      id: row.id,
      customerId: row.customer_id,
      currency: row.currency,
      status: row.status,
      placedAt: row.placed_at,
      lines: lineRows.map(
        (l) => new OrderLine(l.sku, new Money(l.unit_price_cents, l.currency), l.quantity),
      ),
    });
  }
}
```

一个应用服务把它们联系在一起，而对领域的一个单元测试根本不需要数据库：

```typescript
async function placeOrder(mapper: OrderMapper, orderId: string): Promise<void> {
  const order = await mapper.findById(orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);
  order.place(new Date());
  await mapper.save(order);
}

// In a test: pure domain, no mapper, no SQL.
const order = Order.create("cust-17", "USD");
order.addLine("SKU-RED-MUG", new Money(1_250, "USD"), 2);
order.place(new Date("2026-03-01T10:00:00Z"));
console.assert(order.total.cents === 2_500);
```

删除并重新插入明细行让映射器保持简短。一个生产环境的映射器通常会比较明细行的差异，或者依赖于一个确切知道哪些明细行发生了变化的[工作单元](../工作单元/)。

## 何时使用

- 领域模型足够丰富，以至于它的形态应当不同于模式：值对象、带有子集合的聚合、继承，或者计算出来的状态。
- 你希望快速地、并且无需数据库地对业务规则进行单元测试。
- 模式是共享的、遗留的，或者是为其他使用者调优过的，而你的对象不能被它所挟持。
- 你遵循一种分层的或六边形的架构，在其中领域不能依赖于基础设施。
- 你使用一个已经实现了这个模式的对象关系映射（ORM）库，所以那个额外层次的代价大部分已经有人替你付了。

## 何时不使用

- 对象与数据表一一对应，并且逻辑很单薄。[活动记录](../活动记录/)能用一小部分的代码给你同样的结果。
- 根本没有领域模型，只有报表或数据管道。直接使用 SQL，或者使用一个[表数据入口](../表数据入口/)。
- 团队很小，截止日期很近，并且没有人会维护一个手写的映射层。一个半途而废的数据映射器比一个干净的活动记录更糟糕。
- 对性能要求很高的读取需要手工调优的 SQL，并精确地返回一个屏幕所显示的内容。完全跳过领域的读模型（参见[命令查询职责分离](../命令查询职责分离/)）更合适。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 领域对象是普通的、专注的，并且无需数据库就可以测试 | 一个额外的代码层，常常是每个聚合一个映射器 |
| 对象模型和模式可以独立地演进 | 映射代码是重复性的，并且是细微缺陷的一个来源 |
| 领域不依赖于基础设施 | 封装受到了挑战：映射器需要读取并重建私有状态 |
| 可以映射别扭的或遗留的模式 | 真实的实现需要标识映射、工作单元和延迟加载 |
| 持久化技术可以在映射器之后被更换 | 更难推断什么时候会运行哪条 SQL，尤其是在使用 ORM 时 |

核心矛盾在于独立与成本之间。数据映射器为你换来了一个对数据库毫无亏欠的领域模型，而这种独立恰恰在领域复杂并且长期存在时才会带来回报。对于简单的应用程序，同样的独立就是开销：你为两种本来就相同的形态之间的转换付出了代价。第二个更隐蔽的矛盾是封装。映射器必须读取每一个字段，并在不运行构造函数中的业务规则的情况下重建对象，所以你需要一扇有意为之的后门，例如 `reconstitute`、一个备忘录或反射。选择其中一种，把它记录下来，并让它远离应用代码。

## 实现要点

- **映射聚合，而不是数据表。** 为每一个聚合根编写一个映射器，并让它处理子表。单独映射 `order_lines` 会招致部分保存。
- **给领域一条重建的路径。** 一个接收已存储状态的静态工厂，或者一个[备忘录模式](../备忘录模式/)，可以避免在加载的数据上运行创建规则（例如“新订单以草稿状态开始”）。
- **尽早加入一个标识映射。** 没有它的话，加载同一个订单两次会得到两个对象，以及后来相互冲突的写入。
- **对于大型模型，偏爱生成的映射。** 手写的映射器对于少数几个类来说很清晰；超出这个范围，就通过一个 ORM 或代码生成器使用[元数据映射](../元数据映射/)。
- **明确加载方式。** 为每一个查询决定关联是预先加载还是通过[延迟加载](../延迟加载/)来加载，并针对 N+1 查询测试列表屏幕。
- **针对一个真实的数据库测试映射器。** 往返测试（保存、加载、比较）能捕获类型检查无法发现的列混淆。

## 已知应用

- Java 中的 Hibernate 和 Jakarta Persistence API（JPA）通过一个实体管理器来映射普通的实体类，这个实体管理器同时充当映射器、标识映射和工作单元。
- .NET 中的 Entity Framework Core 通过一个 `DbContext` 来映射普通的类。
- Python 中 SQLAlchemy 的 ORM 把普通的类映射到数据表，并让它们不包含任何持久化方法。
- 面向 PHP 的 Doctrine ORM 是一个明确的数据映射器，与 Laravel 的活动记录风格的 Eloquent 形成对比。
- 面向 TypeScript 的 TypeORM 和 MikroORM 通过仓储和一个实体管理器支持数据映射器风格。

## 相关模式

- [活动记录](../活动记录/)：主要的替代方案，把持久化放在领域对象上；当形态相匹配时更简单。
- [仓储](../仓储/)：一个面向领域的、类似集合的接口，通常建立在数据映射器之上。
- [工作单元](../工作单元/)：追踪发生了变化的对象，使映射器可以在一个事务中写入它们。
- [标识映射](../标识映射/)：确保每一行在每个会话中恰好成为一个对象。
- [延迟加载](../延迟加载/)：让映射器可以把关联的加载推迟到它们被使用的时候。
- [元数据映射](../元数据映射/)：把映射描述为数据，使通用的映射器可以取代手写的映射器。
- [领域模型](../领域模型/)：让一个数据映射器显得合理的那种对象模型。
- [映射器](../映射器/)：数据映射器作为其特定于持久化的情形的一般性模式。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 10 章定义了数据映射器；第 11 章和第 12 章讲解了支持它的行为模式和结构模式。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Data Mapper”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler，“OrmHate”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/OrmHate.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。作为一个映射器所服务的边界的聚合和仓储。<https://www.domainlanguage.com/ddd/>
- Harry Percival 和 Bob Gregory，*Architecture Patterns with Python*，O'Reilly Media，2020 年。第 2 章倒置了 ORM 的依赖，使领域保持对持久化的无知。<https://www.cosmicpython.com/book/chapter_02_repository.html>
- SQLAlchemy 文档，“ORM Mapped Class Overview”。<https://docs.sqlalchemy.org/en/20/orm/mapping_styles.html>
- Microsoft，“Design the infrastructure persistence layer”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- TypeORM 文档，“Active Record vs Data Mapper”。<https://typeorm.io/docs/guides/active-record-data-mapper/>
- Wikipedia，“Data mapper pattern”。<https://en.wikipedia.org/wiki/Data_mapper_pattern>
