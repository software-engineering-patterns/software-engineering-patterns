---
title: 活动记录
slug: 活动记录
category: enterprise-application
kind: pattern
summary: 一个包裹着一条数据库数据行的领域对象，它持有关于这些数据的业务逻辑，并且知道如何加载、保存和删除自己。
aliases: []
tags:
  - persistence
  - object-relational-mapping
  - databases
  - orm
related:
  - 数据映射器
  - 行数据入口
  - 领域模型
  - 事务脚本
  - 标识字段
  - 仓储
  - 表数据入口
  - 层超类型
---
# 活动记录

## 概要

活动记录是一个对应于一张数据库表中一条数据行的对象。它的字段映射列，它携带着作用于这些数据的业务规则，并且它有诸如 `save`、`delete` 之类的方法以及静态的查找方法，直接读写这条数据行。它是把行为和持久化放在同一个地方的最简单的方式，而这恰恰就是它如此流行的原因，也恰恰是它的局限所在。

## 意图

给一张表的每一条数据行一个对象，它既像一个领域对象那样行事，又能持久化自己，使简单的、表形态的业务逻辑不需要一个单独的映射层。

## 问题

你在构建一家小型网上商店的订单管理部分。有一张 `orders` 表，带有一个 ID、一个客户 ID、一个状态、一个以分为单位的总额以及一个下单时间戳。业务规则并不多：一个订单只有在它还是草稿时才能被下达，它必须有一个正的总额，并且一个已下达的订单可以在一个时间窗口之内被取消。

如果你把这些规则写成独立的过程（参见[事务脚本](../事务脚本/)），每一个过程都会把一行数据加载到一个松散的记录中，检查一些字段，然后编写一条 `UPDATE`。几个月之后，你会有十几个脚本，每一个都以略有不同的方式重新实现了“这个订单还是草稿吗？”，而关于 `orders` 表的 SQL 则分散在所有这些脚本之中。

如果你走另一条路，构建一个带有单独的[数据映射器](../数据映射器/)的完整[领域模型](../领域模型/)，你就要为每一张表编写两个类，外加来回复制字段的映射代码，而这些对象的形态本来就与数据表完全相同。对于一个数据行与对象一一对应的模式来说，这是大量的仪式。

你希望关于一个订单的规则有一个显而易见的归宿，关于 `orders` 表的 SQL 也有一个显而易见的归宿，而对于一个如此简单的模型，你希望它们是同一个归宿。

## 背景与制约因素

- **领域逻辑简单，并且是表形态的。** 每一个类都与一张表紧密对应，而大多数规则一次只涉及一行。
- **开发速度很重要。** 创建、读取、更新、删除（CRUD）屏幕构成了应用程序的大部分，而你希望它们构建起来很快、读起来很容易。
- **可发现性很重要。** 一位新人应当能在一个文件中找到关于订单的一切：字段、规则和查询。
- **与模式耦合是一种代价。** 把领域对象与表结构绑在一起，会让模式的变化波及业务代码，并让业务代码在没有数据库的情况下很难测试。
- **复杂的领域会让这个模式不堪重负。** 继承、集合、值对象以及跨越许多对象的规则，都无法整齐地映射到“每一行一个对象”上。
- **[对象关系阻抗失配](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch)是真实存在的**，但当对象模型被有意地保持与关系模型接近时，它就很小。

## 解决方案

为每一张表创建一个类。每一个实例代表一行。这个类有：

- **字段**，它们与表的列一一对应，通常带有轻度的类型转换（时间戳转换为 `Date`，整数转换为枚举）。
- **查找方法**，通常是诸如 `find(id)` 或 `findOpenForCustomer(customerId)` 之类的静态方法，它们运行 SQL 并返回实例。
- **持久化方法**，位于实例上：`save`（根据对象是否已经有一个 ID 来决定插入还是更新）和 `delete`。
- **领域逻辑**：诸如 `place()` 或 `cancel()` 之类的方法，它们执行业务规则并修改字段。

参与者有：

- **活动记录类**：一张表的数据、行为和持久化的结合体。
- **数据库连接**：记录所使用的一个共享连接或连接池，常常保存在一个[注册表](../注册表/)中，或者在启动时设置一次。
- **层超类型（可选）**：一个[层超类型](../层超类型/)，它一次性地实现 `save`、`delete` 和 `find` 的通用部分，使每一个具体的记录只需声明它的表和列。每一个活动记录框架本质上都是一个能力非常强的层超类型。

Martin Fowler 在 *Patterns of Enterprise Application Architecture* 中的定义，是它与邻居们的关键区别：一个活动记录就是一个加上了领域逻辑的[行数据入口](../行数据入口/)。一个行数据入口也包裹一行数据并知道如何保存它，但它是有意地保持愚笨的：它不持有任何业务规则。一旦你把 `place()` 和 `cancel()` 放到入口上，它就变成了一个活动记录。

## 结构

```mermaid
classDiagram
    class Order {
        +id: number | null
        +customerId: number
        +status: OrderStatus
        +totalCents: number
        +placedAt: Date | null
        +find(id)$ Order
        +findOpenForCustomer(customerId)$ Order[]
        +place(now)
        +cancel(now)
        +save()
        +delete()
    }
    class Database {
        +query(sql, params) Row[]
    }
    class orders_table {
        id
        customer_id
        status
        total_cents
        placed_at
    }
    Order --> Database : uses
    Database --> orders_table : reads and writes
```

应用代码调用一个静态的查找方法，它运行一条 `SELECT`，从每一行构建一个 `Order`，并返回它。然后应用程序调用诸如 `place()` 之类的领域方法，它们在内存中校验并修改字段。最后，它调用 `save()`，为这一行发出一条 `INSERT` 或 `UPDATE`。这个类既是领域概念，又是这张表的代言人。

## 示例

这个示例使用了一个具有常见 Node.js 驱动程序形态的最小化数据库接口，使持久化代码是可见的。一个框架会为你生成其中的大部分。

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

let database: Database | undefined;

export function configureDatabase(db: Database): void {
  database = db;
}

function db(): Database {
  if (!database) throw new Error("Database not configured");
  return database;
}

type OrderStatus = "draft" | "placed" | "canceled";

interface OrderRow {
  id: number;
  customer_id: number;
  status: OrderStatus;
  total_cents: number;
  placed_at: Date | null;
}

const CANCELLATION_WINDOW_MS = 30 * 60 * 1000;

export class Order {
  id: number | null = null;
  status: OrderStatus = "draft";
  totalCents = 0;
  placedAt: Date | null = null;

  constructor(public readonly customerId: number) {}

  // Finders

  static async find(id: number): Promise<Order | null> {
    const rows = await db().query<OrderRow>(
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders WHERE id = $1",
      [id],
    );
    return rows[0] ? Order.fromRow(rows[0]) : null;
  }

  static async findOpenForCustomer(customerId: number): Promise<Order[]> {
    const rows = await db().query<OrderRow>(
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders " +
        "WHERE customer_id = $1 AND status <> 'canceled' ORDER BY id",
      [customerId],
    );
    return rows.map((row) => Order.fromRow(row));
  }

  private static fromRow(row: OrderRow): Order {
    const order = new Order(row.customer_id);
    order.id = row.id;
    order.status = row.status;
    order.totalCents = row.total_cents;
    order.placedAt = row.placed_at;
    return order;
  }

  // Domain logic

  addItem(unitPriceCents: number, quantity: number): void {
    if (this.status !== "draft") throw new Error("Only draft orders can change");
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    this.totalCents += unitPriceCents * quantity;
  }

  place(now: Date = new Date()): void {
    if (this.status !== "draft") throw new Error(`Order ${this.id} is already ${this.status}`);
    if (this.totalCents <= 0) throw new Error("Cannot place an empty order");
    this.status = "placed";
    this.placedAt = now;
  }

  cancel(now: Date = new Date()): void {
    if (this.status !== "placed" || !this.placedAt) throw new Error("Only placed orders can be canceled");
    if (now.getTime() - this.placedAt.getTime() > CANCELLATION_WINDOW_MS) {
      throw new Error("Cancellation window has closed");
    }
    this.status = "canceled";
  }

  // Persistence

  async save(): Promise<void> {
    if (this.id === null) {
      const [row] = await db().query<{ id: number }>(
        "INSERT INTO orders (customer_id, status, total_cents, placed_at) " +
          "VALUES ($1, $2, $3, $4) RETURNING id",
        [this.customerId, this.status, this.totalCents, this.placedAt],
      );
      this.id = row.id;
    } else {
      await db().query(
        "UPDATE orders SET status = $2, total_cents = $3, placed_at = $4 WHERE id = $1",
        [this.id, this.status, this.totalCents, this.placedAt],
      );
    }
  }

  async delete(): Promise<void> {
    if (this.id === null) return;
    await db().query("DELETE FROM orders WHERE id = $1", [this.id]);
    this.id = null;
  }
}
```

使用它读起来就像普通的对象代码，这正是它全部的吸引力所在：

```typescript
async function checkout(customerId: number, cart: { priceCents: number; quantity: number }[]) {
  const order = new Order(customerId);
  for (const item of cart) order.addItem(item.priceCents, item.quantity);
  order.place();
  await order.save(); // INSERT, assigns order.id
  return order.id;
}

async function cancelOrder(orderId: number): Promise<void> {
  const order = await Order.find(orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);
  order.cancel();
  await order.save(); // UPDATE
}
```

注意 `Order` 类所知道的东西：它的业务规则、它的表名、它的列名、它的 SQL 方言，以及连接住在哪里。对于一个类来说，这是很多的职责。对于像这样的一个模型，为了把一切都放在一个地方，这是一个公平的代价。还要注意，`id` 兼作“这一行是新的吗？”的标志，这是[标识字段](../标识字段/)的一个小小的应用。

## 何时使用

- 领域逻辑很简单：校验、派生值以及大多只涉及一行的状态变化。
- 你的类与数据表紧密对应，很少有值对象，很少有继承，也很少有复杂的关联。
- 你在构建以 CRUD 为主的应用程序、管理工具、内部系统或原型，在那里开发速度占据主导地位。
- 你的团队使用一个围绕这个模式构建的框架（Ruby on Rails、Laravel、Django），而应用程序顺应框架的纹理。
- 你希望新的开发者能在一个文件中找到一张表的字段、规则和查询。

## 何时不使用

- 领域模型很丰富：跨越好几张表的聚合、很深的继承、多态的行为，或者协调许多对象的规则。使用一个带有[数据映射器](../数据映射器/)的[领域模型](../领域模型/)。
- 你希望在没有数据库的情况下对业务规则进行单元测试。活动记录可以在内存中测试，但这个类仍然拖着它的持久化，而框架常常让你很难在没有连接的情况下构造一个。
- 对象模型和模式需要独立地演进，例如当一个遗留模式很别扭、或者与其他系统共享时。
- 根本没有任何业务逻辑，只是数据的进进出出。一个普通的[行数据入口](../行数据入口/)或[表数据入口](../表数据入口/)更简单，也更诚实。
- 持久化必须保持可以替换，或者同样的对象必须被存储在好几个后端中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对于简单的模型代码很少；框架会生成其中的大部分 | 把领域对象与表结构紧密地耦合在一起 |
| 每一张表的字段、规则和查询都在一个地方 | 业务逻辑很难与数据库隔离开来进行测试 |
| 易于学习和阅读；对象代码看起来就像数据 | 在继承、集合和复杂关联面前会崩溃 |
| 对于 CRUD 屏幕和原型能快速得到反馈 | 助长了懒惰的、按行的查询，从而导致“N+1 查询”问题 |
| 在许多语言中都有成熟的框架支持 | 随着规则在 SQL 和回调旁边不断积累，类会变得庞大 |

核心矛盾在于现在的简单与以后的灵活之间。活动记录之所以胜出，是因为它拒绝把领域与数据库分离开来：当两者形态相同时，这种拒绝省去了一整层代码。当领域变得比模式更丰富时，同样的拒绝就变成了问题，因为现在每一条规则都住在一个同时也是一张表的类中，而两种形态会相互拉扯。有意识地为那些会保持与其数据表接近的模型选择活动记录，并留意那些表明你已经超出了它的迹象：臃肿的模型类，纯业务规则的测试却需要一个数据库，以及为了让对象契合而使用的 SQL 技巧。

## 实现要点

- **把查找方法放在类上，把逻辑放在实例上。** 静态方法用于查询，实例方法用于规则和持久化。抵制把不相关的查询放在恰好就在附近的某个模型上的诱惑。
- **使用一个层超类型。** 一次性地实现通用的 `save`、`delete` 和 `find`，由一个表名和一个列清单来驱动（这是[元数据映射](../元数据映射/)的一种轻量形式）。
- **警惕 N+1 查询。** 如果关联是延迟加载的，一个遍历 100 个订单并读取 `order.customer` 的循环可能会触发 100 次额外的查询（参见[延迟加载](../延迟加载/)）。框架提供了预先加载，例如 Rails 中的 `includes`；在列表视图中使用它。
- **对回调要小心。** 诸如“保存之前”和“提交之后”之类的钩子很方便，但隐藏在其中的副作用（发送电子邮件、调用其他服务）是意外的一个常见来源。对于任何超出数据行本身的事情，优先选择在一个[服务层](../服务层/)中进行显式调用。
- **一行数据对应多个对象。** 调用两次 `Order.find(42)` 会得到两个独立的对象；同时更新两者会导致丢失更新。当这很重要时，一个[标识映射](../标识映射/)或[乐观离线锁](../乐观离线锁/)可以解决这个问题。
- **迁移出去。** 当一个模型超出了这个模式所能承载的范围时，首先把业务规则提取到普通的类中，把活动记录作为一个持久化对象保留在一个[仓储](../仓储/)之后，并逐步迁移到一个数据映射器。

## 已知应用

- Ruby on Rails 的 Active Record 库以这个模式命名，是最著名的实现，并塑造了一代网页框架处理持久化的方式。
- Laravel 面向 PHP 的 Eloquent ORM 遵循这个模式：模型继承一个基类，并暴露 `save`、`delete` 以及静态的查询方法。
- Django 的 ORM 给模型实例提供了 `save()` 和 `delete()`，并把查询放在一个管理器上，这是一种活动记录风格。
- 面向 TypeScript 的 TypeORM 同时支持两种风格；继承 `BaseEntity` 的实体会获得活动记录方法，而另一种风格则以数据映射器的方式使用仓储。
- Yii、CakePHP 和 Sequelize 也提供活动记录风格的模型。

## 相关模式

- [行数据入口](../行数据入口/)：同样的每行一个对象的形态，但没有领域逻辑；加上业务规则，它就变成了一个活动记录。
- [数据映射器](../数据映射器/)：主要的替代方案，它把领域对象与持久化完全分离，代价是更多的代码。
- [领域模型](../领域模型/)：活动记录是持久化一个简单领域模型的一种方式；丰富的模型通常需要一个数据映射器。
- [事务脚本](../事务脚本/)：当逻辑单薄到不值得使用对象时的过程式替代方案。
- [表数据入口](../表数据入口/)：每一张表一个对象，而不是每一行一个，并且没有领域逻辑。
- [标识字段](../标识字段/)：每一条记录如何记住它来自哪一行。
- [层超类型](../层超类型/)：大多数活动记录实现所依赖的基类。
- [仓储](../仓储/)：在朝着一个更丰富的模型迁移时，把活动记录的查询隐藏在一个类似集合的接口之后的一种方式。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 10 章定义了活动记录，并把它与行数据入口和数据映射器进行了对比。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Active Record”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/activeRecord.html>
- Martin Fowler，“OrmHate”，martinfowler.com，2012 年。关于对象关系映射器能做什么、不能做什么的一个持平之论。<https://martinfowler.com/bliki/OrmHate.html>
- Ruby on Rails Guides，“Active Record Basics”。<https://guides.rubyonrails.org/active_record_basics.html>
- Ruby on Rails Guides，“Active Record Query Interface”，包括用于避免 N+1 查询的预先加载。<https://guides.rubyonrails.org/active_record_querying.html>
- Laravel 文档，“Eloquent: Getting Started”。<https://laravel.com/docs/eloquent>
- TypeORM 文档，“Active Record vs Data Mapper”。<https://typeorm.io/docs/guides/active-record-data-mapper/>
- Harry Percival 和 Bob Gregory，*Architecture Patterns with Python*，O'Reilly Media，2020 年。第 2 章解释了为什么作者要让他们的领域模型独立于 ORM。<https://www.cosmicpython.com/book/chapter_02_repository.html>
- Wikipedia，“Active record pattern”。<https://en.wikipedia.org/wiki/Active_record_pattern>
