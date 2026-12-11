---
title: 层超类型
slug: 层超类型
category: enterprise-application
kind: pattern
summary: 给一个层中的每一个类一个共同的基类型，它持有它们全都共享的行为，例如身份、版本管理或事件收集。
aliases:
  - 层基类
  - Layer Base Class
tags:
  - poeaa
  - inheritance
  - domain-model
  - reuse
related:
  - 领域模型
  - 数据映射器
  - 标识字段
  - 活动记录
  - 提炼超类
  - 模板方法模式
  - 组合优于继承
  - 分层架构
---
# 层超类型

## 概要

层超类型是一个抽象类，一个层中的每一个类都继承它，使整个层都需要的行为只需编写一次。领域对象可能全都从一个 `Entity` 基类继承身份和相等性；数据映射器可能全都从一个 `AbstractMapper` 继承加载和保存的工作流程。这个模式很小，几乎是显而易见的，而这恰恰是它值得被命名的原因：它标志着对继承的一种有意的、有边界的使用，而不是一种偶然的使用。

## 别名

层基类（Layer Base Class）。Martin Fowler 还用“种子工程”（seedwork）这个词来指代一个团队在项目之间复制的那一小组基类和接口，而一个层超类型通常就是它的核心。

## 意图

通过把一个层中每一个类型都共享的重复代码移入一个超类型来消除它，并给系统的其余部分一个单一的类型，使它在处理“任何领域对象”或“任何映射器”时可以依赖于它。

## 问题

设想一个用[领域模型](../领域模型/)和[数据映射器](../数据映射器/)构建的订购系统的领域层。有十几个实体类：`Order`、`Customer`、`Product`、`Shipment`、`Invoice`，等等。每一个类都需要同样的几样东西：

- 一个标识符，在创建时分配，此后永不改变（一个[标识字段](../标识字段/)）。
- 基于这个标识符的相等性，使从同一行数据加载的两个对象比较起来是相等的。
- 一个用于乐观锁的版本号，在每一次成功的写入之后由持久化代码提升。
- 一个在一次业务操作期间产生的领域事件的列表，在事务提交之后被清空。

前两个实体手工实现了这些东西。第三个从第一个那里复制。到了第十个，已经有了三个略有不同的 `equals` 方法（一个比较 `constructor.name`，一个完全忘记了比较类型），两个从不清空它们的事件列表的实体，以及一个在某些类中名为 `version`、在另一些类中名为 `rowVersion` 的版本字段。

映射器层也患了同样的病。每一个映射器都构建一条 `INSERT` 或一条 `UPDATE`，检查版本，提升它，并发布事件。每一个映射器做这些事的顺序都略有不同，而其中一个在写入成功之前就发布了事件。

这里没有什么是困难的。它只是被重复了，而重复的代码会发生偏离。你也没有一个意味着“一个实体”的类型，所以通用的基础设施（一个工作单元、一个审计日志、一个缓存）必须接受 `unknown` 并心存侥幸。

## 背景与制约因素

- **层中的每一个类型确实共享某些行为。** 身份、版本管理、审计时间戳和事件收集是常见的嫌疑对象。
- **重复会产生偏离。** 一个相等性方法的十份副本会变成十个微妙地不同的相等性方法。
- **基础设施想要一个共同的类型。** 当一个[工作单元](../工作单元/)或一个通用映射器可以写 `T extends Entity` 时，它们会简单得多。
- **继承是一种强耦合。** 每一个子类都依赖于它的父类的每一个细节，而对基类的一次修改会触及整个层。
- **单继承是稀缺的。** 在 TypeScript、Java 和 C# 中，一个类只能继承一个父类，所以把这个名额花在一个层基类上，就排除了其他的层次结构。
- **基类会吸引杂物。** 一旦存在一个共享的父类，就会有一种诱惑，把两个子类都需要的任何东西都放进去。

## 解决方案

为每一个层创建一个抽象类，并让该层中的每一个类都继承它。只把对该层的每一个成员都成立的东西放进去，并让它保持小巧。Fowler 自己在 *Patterns of Enterprise Application Architecture*（PoEAA）中的描述很简短：当一个层中的所有对象都有你不希望重复的方法时，就把这些行为移入一个共同的超类型。

参与者有：

- **层超类型**：抽象基类，例如领域层的 `Entity` 或数据源层的 `Mapper`。它持有共享的状态和行为，并常常为子类定义抽象的或受保护的钩子。
- **层成员**：该层的具体类，例如 `Order` 或 `OrderMapper`。它们继承共享的行为，并添加它们自己的行为。
- **客户端和基础设施**：通过超类型来处理成员的代码，例如一个接受任何 `Entity` 的映射器基类。

当一个层有不止一种对象时，它可以有不止一个超类型。一个领域层常常有一个 `Entity` 基类以及一个单独的用于[值对象](../值对象/)的基类，因为这两种对象有着相反的相等性规则。这个模式所不鼓励的，是一个跨越各层的通用基类：一个由领域对象、控制器和映射器全都继承的 `BaseObject`，没有任何有意义的共同之处可以持有。

层超类型是对[继承](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))的一种狭窄的、有意的使用。它常常与[模板方法模式](../模板方法模式/)结合使用：超类型实现固定的工作流程，并调用每一个子类填充的抽象步骤，就像下面示例中的映射器所做的那样。

## 结构

```mermaid
classDiagram
    class Entity~TId~ {
        <<abstract>>
        +id: TId
        +version: number
        +equals(other) boolean
        #record(event)
        +pullEvents() DomainEvent[]
    }
    class Order
    class Customer
    class Mapper~T~ {
        <<abstract>>
        +findById(id) Promise~T~
        +save(entity) Promise~void~
        #toRow(entity)*
        #fromRow(row)*
    }
    class OrderMapper
    class CustomerMapper
    Entity <|-- Order
    Entity <|-- Customer
    Mapper <|-- OrderMapper
    Mapper <|-- CustomerMapper
    Mapper ..> Entity : works with any
```

两个层，两个超类型。在领域层中，`Entity` 为每一个实体提供身份、相等性、版本管理和事件收集。在数据源层中，`Mapper` 提供加载和保存的工作流程，包括乐观的版本检查和事件发布，而只询问每一个具体映射器如何在它的实体与一个数据库数据行之间进行转换。因为 `Mapper` 是针对 `Entity` 编写的，它可以从任何实体读取 `id` 和 `version`，而无需知道它的具体类。

## 示例

首先是领域超类型。它被有意地做得很薄：身份、相等性、一个版本以及待处理的事件。

```typescript
export interface DomainEvent {
  readonly type: string;
  readonly entityId: string;
  readonly occurredAt: Date;
}

export abstract class Entity<TId extends string = string> {
  private pendingEvents: DomainEvent[] = [];
  private currentVersion: number;

  protected constructor(readonly id: TId, version = 0) {
    this.currentVersion = version;
  }

  get version(): number {
    return this.currentVersion;
  }

  get isNew(): boolean {
    return this.currentVersion === 0;
  }

  equals(other: Entity<TId> | null | undefined): boolean {
    if (!other) return false;
    if (other === this) return true;
    return other.constructor === this.constructor && other.id === this.id;
  }

  protected record(type: string, occurredAt = new Date()): void {
    this.pendingEvents.push({ type, entityId: this.id, occurredAt });
  }

  pullEvents(): DomainEvent[] {
    const events = this.pendingEvents;
    this.pendingEvents = [];
    return events;
  }

  // Called by the persistence layer after a successful write.
  markPersisted(version: number): void {
    this.currentVersion = version;
  }
}
```

一个具体的实体现在只包含业务行为：

```typescript
export type OrderStatus = "draft" | "placed" | "canceled";
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order extends Entity {
  private lineItems: OrderLine[] = [];
  private orderStatus: OrderStatus = "draft";

  constructor(id: string, readonly customerId: string, version = 0) {
    super(id, version);
  }

  static restore(id: string, customerId: string, status: OrderStatus, lines: OrderLine[], version: number): Order {
    const order = new Order(id, customerId, version);
    order.orderStatus = status;
    order.lineItems = lines;
    return order;
  }

  get status(): OrderStatus { return this.orderStatus; }
  get lines(): readonly OrderLine[] { return this.lineItems; }
  get totalCents(): number {
    return this.lineItems.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  addLine(line: OrderLine): void {
    if (this.orderStatus !== "draft") throw new Error(`Order ${this.id} is already ${this.orderStatus}`);
    this.lineItems.push(line);
  }

  place(): void {
    if (this.lineItems.length === 0) throw new Error("Cannot place an empty order");
    this.orderStatus = "placed";
    this.record("OrderPlaced");
  }
}
```

数据源层获得了它自己的超类型。它拥有工作流程（插入或带版本的更新，然后标记为已持久化，然后发布事件），而只把数据行转换留给子类，这就是一个模板方法。

```typescript
export interface Db {
  query<R>(sql: string, params: readonly unknown[]): Promise<R[]>;
  execute(sql: string, params: readonly unknown[]): Promise<number>; // rows affected
}
export interface EventPublisher { publish(events: readonly DomainEvent[]): Promise<void> }

export class ConcurrencyError extends Error {
  constructor(table: string, id: string) {
    super(`${table} ${id} was changed by someone else`);
    this.name = "ConcurrencyError";
  }
}

type PersistedRow = { id: string; version: number };

export abstract class Mapper<T extends Entity, Row extends Record<string, unknown>> {
  protected constructor(
    protected readonly db: Db,
    private readonly events: EventPublisher,
    private readonly table: string, // a constant from code, never user input
  ) {}

  protected abstract toRow(entity: T): Row;
  protected abstract fromRow(row: Row & PersistedRow): T;

  async findById(id: string): Promise<T | undefined> {
    const [row] = await this.db.query<Row & PersistedRow>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    return row ? this.fromRow(row) : undefined;
  }

  async save(entity: T): Promise<void> {
    const row = this.toRow(entity);
    const columns = Object.keys(row);
    const values = Object.values(row);
    const next = entity.version + 1;

    if (entity.isNew) {
      const slots = columns.map((_, i) => `$${i + 3}`).join(", ");
      await this.db.execute(
        `INSERT INTO ${this.table} (id, version, ${columns.join(", ")}) VALUES ($1, $2, ${slots})`,
        [entity.id, next, ...values],
      );
    } else {
      const sets = columns.map((c, i) => `${c} = $${i + 4}`).join(", ");
      const affected = await this.db.execute(
        `UPDATE ${this.table} SET version = $1, ${sets} WHERE id = $2 AND version = $3`,
        [next, entity.id, entity.version, ...values],
      );
      if (affected === 0) throw new ConcurrencyError(this.table, entity.id);
    }

    entity.markPersisted(next);
    await this.events.publish(entity.pullEvents());
  }
}
```

每一个具体的映射器现在只是几行翻译代码：

```typescript
type OrderRow = { customer_id: string; status: string; lines: string };

export class OrderMapper extends Mapper<Order, OrderRow> {
  constructor(db: Db, events: EventPublisher) {
    super(db, events, "orders");
  }

  protected toRow(order: Order): OrderRow {
    return { customer_id: order.customerId, status: order.status, lines: JSON.stringify(order.lines) };
  }

  protected fromRow(row: OrderRow & PersistedRow): Order {
    const lines = JSON.parse(row.lines) as OrderLine[];
    return Order.restore(row.id, row.customer_id, row.status as OrderStatus, lines, row.version);
  }
}

// Usage
declare const db: Db;
declare const publisher: EventPublisher;

const orders = new OrderMapper(db, publisher);
const order = new Order(crypto.randomUUID(), "cust-42");
order.addLine({ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 });
order.place();

await orders.save(order); // INSERT with version 1, then publishes OrderPlaced
const reloaded = await orders.findById(order.id);
console.log(reloaded?.equals(order), reloaded?.version); // true 1
```

现在增加一个 `Customer` 意味着编写客户的业务规则以及一个十行的映射器。身份、相等性、乐观锁和事件发布都是免费获得的，并且在所有地方都以同样的方式运作。

## 何时使用

- 一个层中的每一个类都需要同样的少数几种行为，而你已经看到了这些行为的副本相互偏离。
- 基础设施代码（映射器、一个工作单元、一个审计轨迹、一个缓存）需要一个共同的类型来针对它工作，例如“任何实体”。
- 共享的行为是稳定的，并且在层内是真正普遍的：身份、版本、时间戳、事件收集。
- 你希望为层的每一个成员设置一个固定的工作流程，其中有少数几个变化的步骤，而一个带有模板方法的超类型能很好地表达这一点。
- 一个框架已经期望有一个基类（一个 ORM 模型基类、一个控制器基类），而你希望在框架与你的类之间有一个属于你自己的地方。

## 何时不使用

- “共享的”行为只适用于层的部分成员。把它放在一个[混入](../混入/)、一个辅助函数或一个协作者对象中，而不是强加给每一个类。
- 这些类需要把它们唯一的继承名额用于一个真正的领域层次结构，而超类型会把这个层次结构推向别扭的形态。
- 基类会跨越各层（一个同时用于控制器、实体和映射器的 `BaseObject`）。没有任何有意义的东西可以共享，而耦合纯粹是代价。
- 这种行为只是一个普通函数就能提供的两三行代码。一个函数更容易测试，以后也更容易移除。
- 你在第二个或第三个类存在之前就在进行投机性的构建。等待[三次法则](../三次法则/)，然后再[提炼超类](../提炼超类/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 共享的行为恰好住在一个地方 | 每一个子类都与基类的每一个细节耦合在一起 |
| 整个层中一致的身份、相等性和持久化行为 | 修改基类会一下子触及整个层 |
| 通用的基础设施可以针对超类型进行类型化 | 在大多数语言中用掉了唯一的继承名额 |
| 层中的新类更短，并专注于它们自己的规则 | 基类往往会成长为垃圾场 |
| 用于固定一个层范围工作流程的模板方法的天然归宿 | 读者必须在两个地方查看才能理解一个子类 |

核心矛盾在于消除重复与避免继承所带来的耦合之间。一个带有三四项坚如磐石的职责的小型超类型，很快就能收回成本，并且几乎从不改变。一个大型的超类型会成为代码库中被编辑得最多、最令人畏惧的文件，在那里对审计的一次“小”修改会破坏四十个子类。让这个模式保持健康的纪律是一项严格的成员资格测试：一个成员只有在它今天对层中的每一个类都成立、没有例外也没有标志的情况下，才属于超类型。

## 实现要点

- **让它保持单薄。** 一个好的 `Entity` 基类可以在一屏之内显示完整。如果你发现自己在增加一个只有部分子类会设置的布尔字段，这种行为就属于别处。
- **每一种对象一个超类型，而不是每一个项目一个。** 实体和值对象有着相反的相等性语义；给它们各自一个基类。
- **使用受保护的钩子，而不是公共的 setter。** 在示例中，`record` 是受保护的，所以只有实体本身会产生事件，而 `markPersisted` 是持久化层所使用的那一扇唯一的、有文档记录的门。
- **为身份类型使用泛型。** `Entity<TId>` 让一个实体可以使用 UUID 字符串，而另一个实体可以使用一个[品牌类型](../品牌类型/)，而无需类型转换。
- **留意跨子类的相等性。** 在 `equals` 中比较 `constructor` 可以防止一个 `Order` 和一个共享同一个 ID 的 `Invoice` 比较起来相等，但它也会破坏 ORM 生成的代理子类的相等性。决定在你的技术栈中哪一个更重要。
- **对于正交的特性，偏爱组合。** 审计、软删除和多租户过滤器不均匀地横切整个层。把它们作为协作者或[混入](../混入/)，比作为基类中的更多字段要好。这是在这个模式内部应用[组合优于继承](../组合优于继承/)。
- **通过一个小小的测试子类对超类型测试一次。** 然后子类的测试就可以信任它，并专注于业务规则。
- **留意层次结构的深度。** 一个层超类型加上一层具体类很容易跟踪。好几个中间的抽象类会导致[溜溜球问题](../溜溜球问题/)。
- **不要把它与[活动记录](../活动记录/)相混淆。** 一个活动记录基类也是一个层超类型，但它把持久化混入了领域对象；这里的模式对于对数据库一无所知的领域对象同样适用。

## 已知应用

- Ruby on Rails 会生成一个所有应用程序模型都继承的 `ApplicationRecord` 类，以及一个所有控制器都继承的 `ApplicationController`，这在框架基类与应用程序类之间为每一个层提供了一个存放共享行为的地方。
- Django 支持抽象基础模型（`class Meta: abstract = True`），使一个项目可以为每一个模型一次性地定义诸如时间戳之类的共同字段。
- 微软的 .NET 微服务架构指南（eShopOnContainers 参考应用程序）描述了诸如 `Entity` 和 `ValueObject` 之类的“种子工程”基类，一个服务中的每一个领域类都继承它们。
- Spring Data 为 JPA 实体提供了 `AbstractPersistable` 和 `AbstractAuditable` 基类。

## 相关模式

- [领域模型](../领域模型/)：其实体最常共享一个 `Entity` 超类型的那一层。
- [数据映射器](../数据映射器/)：映射器通常共享一个持有加载和保存工作流程的抽象映射器超类型。
- [标识字段](../标识字段/)：一个实体超类型通常所拥有的身份。
- [模板方法模式](../模板方法模式/)：超类型常常固定工作流程，而把步骤留为抽象的；层超类型说明基类位于哪里，模板方法说明它如何调用子类。
- [提炼超类](../提炼超类/)：一旦出现重复，通常就是由这个重构手法引入一个层超类型。
- [活动记录](../活动记录/)：活动记录的框架基类是层超类型的一种为人熟知的、更重的形式。
- [组合优于继承](../组合优于继承/)：防止一个超类型吞下只有部分子类才需要的行为的那一股制衡力量。
- [分层架构](../分层架构/)：定义了那些各自拥有自己的超类型的层。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。最初的目录条目，“Layer Supertype”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Layer Supertype”，martinfowler.com 上的目录摘要。<https://martinfowler.com/eaaCatalog/layerSupertype.html>
- Martin Fowler，“Seedwork”，martinfowler.com bliki。<https://martinfowler.com/bliki/Seedwork.html>
- Microsoft，“Seedwork (reusable base classes and interfaces for your domain model)”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/seedwork-domain-model-base-classes-interfaces>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Extract Superclass”和“Replace Superclass with Delegate”。<https://martinfowler.com/books/refactoring.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。“Template Method”以及关于类继承与对象组合的讨论。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。促使使用单独超类型的实体与值对象之间的区别。
- Ruby on Rails Guides，“Active Record Basics”。<https://guides.rubyonrails.org/active_record_basics.html>
