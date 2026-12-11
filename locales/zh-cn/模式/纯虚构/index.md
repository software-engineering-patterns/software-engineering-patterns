---
title: 纯虚构
slug: 纯虚构
category: grasp
kind: pattern
summary: 发明一个不代表任何领域概念的类，以便把一项放在别处会损害内聚或耦合的职责交给它。
aliases:
  - 虚构类
  - Fabricated Class
tags:
  - grasp
  - responsibility-assignment
  - object-oriented-design
  - cohesion
related:
  - 信息专家
  - 高内聚
  - 低耦合
  - 间接
  - 仓储
  - 领域服务
  - 贫血领域模型
  - 受保护变化
---
# 纯虚构

## 概要

纯虚构说的是，当问题领域中没有任何一个类能够承担某项职责而不变得臃肿或纠缠不清时，你就应当编造一个能够承担它的类。这个新类之所以是“虚构的”，是因为它不对应于任何领域专家会叫得出名字的东西；之所以是“纯的”，是因为它的存在只是为了让设计保持干净。仓储、网关、计算器和调度器，都是日常可见的成果。

## 别名

虚构类（Fabricated Class）。Craig Larman 把这个模式编目为九条 [GRASP](https://en.wikipedia.org/wiki/GRASP_(object-oriented_design))（General Responsibility Assignment Software Patterns，通用职责分配软件模式）原则之一，他只使用“纯虚构”这个名字；“虚构类”是教学材料中常见的简称。

## 意图

当把一组内聚的职责交给一个领域类会违反[高内聚](../高内聚/)或[低耦合](../低耦合/)时，就把它们分配给一个人为的、为方便而设的类，使领域类保持专注，并使技术性的工作保持可复用。

## 问题

从 GRASP 的第一条规则[信息专家](../信息专家/)出发：把一项职责交给拥有履行它所需信息的那个类。一个 `Order` 知道它的明细行、它的客户和它的状态，所以按照这条规则，一个 `Order` 应当知道如何保存它自己。它拥有全部的数据。

如果照字面遵循这条规则，一家网店的 `Order` 类很快就会有一个构建 SQL 的 `save()` 方法、一个解析数据行的 `load(id)` 静态方法、一个对数据库驱动的依赖，以及关于 `order_lines` 表模式的知识。然后有人加上了 `Customer.save()`、`Product.save()` 和 `Shipment.save()`，每一个都有自己的一份连接处理、重试和事务逻辑。对数据库客户端的一次修改会触及每一个领域类。对 `Order` 上折扣规则的一次单元测试，现在需要一个数据库，或者一个数据库的模拟对象，因为没有驱动这个类就无法被构造。领域模型变成了一个持久化层，里面藏着一些业务规则。

持久化是经典的案例，但不是唯一的案例。分配下一个连续无间断的发票号码的逻辑应当放在哪里？那需要一个由所有发票共享的序列，而没有任何一张 `Invoice` 拥有它。把订单转换为 PDF 的代码应当放在哪里？按仓库和重量把订单明细行分组为包裹的算法应当放在哪里？来自领域模型的每一个答案，在信息专家的立场上都说得通，而在其他所有方面都有害。

## 背景与制约因素

- **信息专家把职责拉向数据。** 这种直觉通常是对的，它产生的是会做事情的对象，而不是贫血的数据袋。
- **有些职责是技术性的，而不是概念性的。** 保存、发送、渲染和缓存关乎机器，而不是业务。把它们混进领域类会降低内聚。
- **技术性的工作往往是通用的。** 把对象映射到数据行或重试一次 HTTP 调用的代码，可以服务于许多领域类。在每一个领域类中各复制一份，会增加与基础设施的耦合。
- **有些职责跨越许多对象。** 编号分配、调度和批量定价，需要一个任何单个领域对象都不具备的视角。
- **测试和变更需要小而专注的类。** 只有一个变化原因的类更容易测试，修改起来也更安全，这就是用另一套词汇表达的[单一职责原则](../单一职责原则/)。
- **每一个发明出来的类，都会让设计离领域更远一步。** 虚构的东西太多，代码读起来就像一份管理器和辅助类的清单，而不是一个业务模型。

## 解决方案

当信息专家会把一项职责放进一个领域类、而这样做会损害内聚、耦合或复用时，就创建一个新类，它存在的唯一理由就是这项职责。根据它所做的事情为它命名（`OrderRepository`、`InvoiceNumberAllocator`、`ParcelPlanner`），给它一个狭窄的接口，并让领域类依赖于它，或者由它来处理领域类。

Larman 把这表述为在两种分解方式之间进行选择。表示性分解映照着领域：之所以有一个 `Order`，是因为业务在谈论订单。行为性分解则按照代码所做的事情来分组：之所以有一个 `ParcelPlanner`，是因为规划包裹是一项条理清楚的工作。一个好的设计中，大多数对象都来自第一种分解。纯虚构是在第一种分解失效时使用第二种分解的许可。

参与者包括：

- **领域类（Domain classes）**：为业务建模的对象，例如 `Order` 和 `Customer`。它们保留业务规则，卸下技术性的或横切的工作。
- **虚构类（Fabrication）**：发明出来的类，例如 `OrderRepository`。它持有一项内聚的职责，通常在领域词汇中没有对应物。
- **客户端（Clients）**：协调领域类和虚构类来完成一个请求的用例或[控制器](../控制器/)。

一个虚构类常常也是一个[间接](../间接/)：在领域和数据库之间放置一个仓储，就把它们解耦了。不过，这两个模式回答的是不同的问题。纯虚构问的是“谁应当做这项工作？”，答案是“一个我们发明出来的类”。间接问的是“我如何让这两样东西保持分离？”，答案是“在它们之间放点什么”。许多虚构类同时服务于这两个目的，许多中间者也是虚构类，但两者都不能保证另一者。

## 结构

```mermaid
classDiagram
    class ConfirmOrder {
        +execute(orderId) Promise~string~
    }
    class Order {
        +addLine(product, qty)
        +totalCents() number
        +confirm(invoiceNumber)
    }
    class OrderRepository {
        <<interface>>
        +findById(id) Promise~Order~
        +save(order) Promise~void~
    }
    class SqlOrderRepository {
        +findById(id) Promise~Order~
        +save(order) Promise~void~
    }
    class InvoiceNumberAllocator {
        +next(year) Promise~string~
    }
    ConfirmOrder --> Order : confirms
    ConfirmOrder --> OrderRepository : loads and saves through
    ConfirmOrder --> InvoiceNumberAllocator : asks for a number
    OrderRepository <|.. SqlOrderRepository
    SqlOrderRepository ..> Order : maps to rows
```

`ConfirmOrder` 是用例。它请求 `Order` 应用业务规则，`Order` 是这方面的专家。它把持久化交给 `OrderRepository`，把编号分配交给 `InvoiceNumberAllocator`，这两个类是销售部门里没有人会认识的。`Order` 没有指向它们中任何一个的箭头：它不知道自己被存储了，也不知道编号是如何选定的。

## 示例

领域类保留它的规则，别的什么都不要：

```typescript
type OrderStatus = "draft" | "confirmed" | "canceled";

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

class Order {
  #lines: OrderLine[] = [];
  #status: OrderStatus = "draft";
  #invoiceNumber: string | null = null;

  constructor(readonly id: string, readonly customerId: string) {}

  addLine(line: OrderLine): void {
    if (this.#status !== "draft") throw new Error("Only draft orders can change");
    if (line.quantity <= 0) throw new Error("Quantity must be positive");
    this.#lines.push(line);
  }

  totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  confirm(invoiceNumber: string): void {
    if (this.#lines.length === 0) throw new Error("Cannot confirm an empty order");
    this.#status = "confirmed";
    this.#invoiceNumber = invoiceNumber;
  }

  snapshot() {
    return { id: this.id, customerId: this.customerId, status: this.#status,
             invoiceNumber: this.#invoiceNumber, lines: [...this.#lines] };
  }

  static restore(s: ReturnType<Order["snapshot"]>): Order {
    const order = new Order(s.id, s.customerId);
    order.#lines = [...s.lines];
    order.#status = s.status;
    order.#invoiceNumber = s.invoiceNumber;
    return order;
  }
}
```

虚构类承担了那些本会让 `Order` 变得臃肿的工作。仓储首先被定义为一个接口，所以领域代码依赖的是存储这个概念，而不是 SQL。一个微小的 `Db` 类型代表你所使用的任何数据库客户端：

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

interface OrderRepository {
  findById(id: string): Promise<Order | null>;
  save(order: Order): Promise<void>;
}

class SqlOrderRepository implements OrderRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Order | null> {
    const [row] = await this.db.query<{ id: string; customer_id: string; status: OrderStatus; invoice_number: string | null }>(
      "SELECT id, customer_id, status, invoice_number FROM orders WHERE id = $1", [id]);
    if (!row) return null;
    const lines = await this.db.query<{ sku: string; quantity: number; unit_price_cents: number }>(
      "SELECT sku, quantity, unit_price_cents FROM order_lines WHERE order_id = $1", [id]);
    return Order.restore({
      id: row.id, customerId: row.customer_id, status: row.status, invoiceNumber: row.invoice_number,
      lines: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unitPriceCents: l.unit_price_cents })),
    });
  }

  async save(order: Order): Promise<void> {
    const s = order.snapshot();
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO orders (id, customer_id, status, invoice_number) VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO UPDATE SET status = $3, invoice_number = $4`,
        [s.id, s.customerId, s.status, s.invoiceNumber]);
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [s.id]);
      for (const l of s.lines) {
        await tx.query("INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [s.id, l.sku, l.quantity, l.unitPriceCents]);
      }
    });
  }
}

class InvoiceNumberAllocator {
  constructor(private readonly db: Db) {}

  // Gap-free per-year sequence; the row lock serializes concurrent callers.
  async next(year: number): Promise<string> {
    const [row] = await this.db.query<{ value: number }>(
      `INSERT INTO invoice_sequences (year, value) VALUES ($1, 1)
       ON CONFLICT (year) DO UPDATE SET value = invoice_sequences.value + 1
       RETURNING value`, [year]);
    return `INV-${year}-${String(row.value).padStart(6, "0")}`;
  }
}
```

用例负责协调它们。注意，每一个类都只有一项你能用一句话说清楚的工作：

```typescript
interface InvoiceNumberSource { next(year: number): Promise<string> }

class ConfirmOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly invoiceNumbers: InvoiceNumberSource,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async execute(orderId: string): Promise<string> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    const number = await this.invoiceNumbers.next(this.clock().getUTCFullYear());
    order.confirm(number);
    await this.orders.save(order);
    return number;
  }
}
```

回报在测试中显现出来。`Order` 上的业务规则完全不需要数据库，而用例则针对一个内存中的虚构类运行：

```typescript
class InMemoryOrderRepository implements OrderRepository {
  readonly #rows = new Map<string, ReturnType<Order["snapshot"]>>();
  async findById(id: string) { const s = this.#rows.get(id); return s ? Order.restore(s) : null; }
  async save(order: Order) { this.#rows.set(order.id, order.snapshot()); }
}

const repo = new InMemoryOrderRepository();
const draft = new Order("ord-42", "cust-7");
draft.addLine({ sku: "KETTLE-01", quantity: 2, unitPriceCents: 4_999 });
await repo.save(draft);

const fakeNumbers: InvoiceNumberSource = { next: async (year) => `INV-${year}-000001` };
const invoice = await new ConfirmOrder(repo, fakeNumbers, () => new Date("2026-03-01")).execute("ord-42");
console.log(invoice); // "INV-2026-000001"
```

## 何时使用

- 一项职责是技术性的（持久化、消息传递、渲染、序列化、缓存），把它放进一个领域类会把基础设施拖进模型。
- 同样的技术性工作，否则就会在好几个领域类中重复；一个虚构类可以服务于它们全体。
- 一项职责需要分散在许多对象中的信息，例如分配序列号、排班或者优化配送路线。
- 一个领域类在测试中变得很难构造，因为它有一些只服务于它众多工作之一的依赖。
- 一个算法足够庞大、足够条理清楚，值得拥有自己的名字和测试，却不属于任何单个实体（税务引擎、包裹装箱器、欺诈评分器）。

## 何时不使用

- 一个领域类已经持有数据，并且这个行为符合它的目的。先应用[信息专家](../信息专家/)；为了把一个订单的明细行加起来而发明一个 `OrderTotalCalculator`，只会剥夺 `Order` 的天然行为。
- 虚构类只会是一个没有自己逻辑的薄薄的转发层。那是[中间人](../中间人/)，你付出了间接层的代价，却没有任何收获。
- 你出于习惯为每一个操作都虚构出“服务”类。其结果是一个[贫血领域模型](../贫血领域模型/)：没有行为的数据类，以及做着全部工作的过程式服务。
- 虚构出来的类会收集互不相关的工作（“OrderManager”、“OrderHelper”）。一个没有单一职责的虚构类，就是一个[上帝对象](../上帝对象/)的开端。
- 程序是一个小脚本，或者一个[事务脚本](../事务脚本/)式的设计，没有需要保护的领域模型。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 领域类保持内聚，并且不受基础设施的牵绊 | 增加了领域专家不认识的类 |
| 技术性代码只写一次，并在许多领域类之间复用 | 过度使用会抽空领域对象的行为，产生一个贫血模型 |
| 虚构类可以位于接口之后，这让测试和替换变得容易 | 读者必须在更多的地方查找，才能跟踪一个用例 |
| 跨对象的算法获得了一个单一的、具名的归宿 | 名为“Manager”或“Helper”的虚构类会吸引互不相关的职责 |
| 与把领域和基础设施分离开来的分层设计和六边形设计相吻合 | 在专家和虚构之间做选择是一个判断问题，团队会为之争论 |

核心矛盾在于信息专家与高内聚之间。信息专家说“把行为与数据放在一起”，这让设计保持面向对象。内聚说“让每个类只关乎一件事”，这有时意味着要把行为从它所触及的数据身边拉走。纯虚构为技术性的和横切的职责解决了这个冲突，而且只为这些职责解决。一个有用的检验：如果一位领域专家会把这个行为描述为对象自己所做的事情（“订单被确认”、“贷款产生利息”），就把它留在领域对象上。如果他们会把它描述为对许多对象所做的事情，或者由系统所做的事情（“订单被存储”、“发票被编号”），就进行虚构。

## 实现要点

- **按照虚构类的工作为它命名。** `OrderRepository`、`ParcelPlanner` 和 `InvoiceNumberAllocator` 说明了它们做什么。`OrderService` 和 `OrderManager` 什么也没说，还会招致杂乱。
- **尽可能让领域不知道虚构类的存在。** 上面的 `Order` 从不导入仓储。直接调用虚构类的领域对象（`order.save()` 委托给一个仓储），会以一种新的形式把耦合带回来。
- **给触及基础设施的虚构类加上接口。** 这把虚构类变成一个[受保护变化](../受保护变化/)点，并让内存中的替代品变得轻而易举。Fowler 把接口位于一个包中、实现位于另一个包中的安排称为[分离接口](../分离接口/)。
- **区分领域服务与技术性的虚构类。** 在领域驱动设计中，[领域服务](../领域服务/)是一个属于业务词汇、却不属于任何实体的操作（“在账户之间转账”）。在 GRASP 的意义上，它是一个虚构类，但它说的是领域的语言。仓储说的是存储的语言。把它们放在不同的模块中。
- **留意比例。** 如果你的大部分行为都住在虚构类中，而你的实体只有 getter 和 setter，就把行为推回给专家。
- **在虚构类自己的边界上测试它。** 在一个容器中针对真实的数据库运行仓储测试，而对它之上的一切则针对一个内存版本运行。

## 已知应用

- Larman 自己在 *Applying UML and Patterns* 中的例子，包括一个用于保存销售记录的 `PersistentStorage` 类，以及他的大富翁（Monopoly）案例研究中掷骰子的 `Cup`。
- 由 Hibernate、Entity Framework Core 和 TypeORM 等对象关系映射器实现的[仓储](../仓储/)和[数据映射器](../数据映射器/)模式，是让实体远离 SQL 的虚构类。
- Spring 和 ASP.NET Core 应用程序通常会把控制器、应用服务和仓储分开，每一个都是在业务领域中没有对应物的虚构角色。
- Java 的 `java.util.concurrent.ScheduledExecutorService` 以及类似的作业调度器，是用于“稍后运行这个”的虚构类，而这是一项没有任何业务对象拥有的职责。
- 模板引擎和序列化器，例如 Jackson 的 `ObjectMapper`，把渲染和序列化从被渲染的对象中拿了出来。

## 相关模式

- [信息专家](../信息专家/)：当遵循它会损害内聚或耦合时，被纯虚构推翻的默认规则。
- [高内聚](../高内聚/)：进行虚构的主要原因；虚构类让它自己和领域类都保持专注。
- [低耦合](../低耦合/)：虚构类把基础设施依赖隔离在一个地方，而不是把它们散布在整个模型中。
- [间接](../间接/)：一个虚构类常常是解耦两个部分的中间者；间接关注的是放置，纯虚构关注的是发明。
- [受保护变化](../受保护变化/)：把一个虚构类放在接口之后，可以保护领域不受基础设施变化的影响。
- [仓储](../仓储/)：业务应用中最常见的具体虚构类。
- [领域服务](../领域服务/)：属于领域语言而不是技术层的虚构类。
- [贫血领域模型](../贫血领域模型/)：过于急切地进行虚构时的失败模式。

## 参考文献与延伸阅读

- Craig Larman，*Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*，第 3 版，Prentice Hall，2004 年。“GRASP: More Objects with Responsibilities”一章把纯虚构与间接和受保护变化一起介绍。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。仓储、数据映射器、网关和分离接口都是虚构类。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Repository”，载于 Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/repository.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。其中关于服务和仓储的讨论，描述了为操作和存储而不是为事物建模的对象。
- Martin Fowler，“AnemicDomainModel”，2003 年。关于把所有行为都移进服务类的警告。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Rebecca Wirfs-Brock 和 Alan McKean，*Object Design: Roles, Responsibilities, and Collaborations*，Addison-Wesley，2002 年。职责驱动设计，GRASP 所依托的传统。
- Wikipedia，“GRASP (object-oriented design)”。<https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
