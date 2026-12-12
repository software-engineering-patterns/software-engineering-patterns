---
title: 应用服务
slug: 应用服务
category: domain-driven-design
kind: pattern
summary: 位于领域模型边缘的一个薄薄的服务，它一次运行一个用例：加载聚合，告诉它们做什么，并提交结果，同时把业务规则挡在它自身之外。
aliases:
  - 用例处理器
  - 命令处理器
  - 交互器
  - Use Case Handler
  - Command Handler
  - Interactor
tags:
  - domain-driven-design
  - application-layer
  - use-cases
  - transactions
related:
  - 领域服务
  - 服务层
  - 聚合
  - 仓储
  - 工作单元
  - 领域事件
  - 六边形架构
  - 数据传输对象
---
# 应用服务

## 概要

应用服务是一个限界上下文的一个用例的入口点。它接收来自外部世界的一个请求，加载涉及的聚合，请求它们完成工作，在一个事务之内持久化结果，并返回调用者可以使用的东西。它进行协调；它不做决定。业务规则保留在领域模型之中，所以应用服务读起来就像一个关于这个用例的简短脚本。

## 别名

用例处理器（use case handler）、命令处理器（command handler，当每一个用例都是一个带有它自己的处理器的命令对象时），以及 Robert C. Martin 的整洁架构词汇中的交互器（interactor）。

## 意图

为每一个用例提供一个单一的、显式的归属，由它处理围绕领域模型的技术性杂务（事务、安全、持久化、事件发布、输入和输出的转换），使领域对象可以不受它们的干扰，并使每一个适配器（HTTP、消息消费者、命令行工具、测试）都通过同一道门驱动系统。

## 问题

设想一家网上商店，它的订单逻辑是在 HTTP 控制器之中成长起来的。`POST /orders` 处理器解析 JSON，检查用户是否拥有该账户，查找价格，验证数量，计算总额，写入三张表，并向仓库发布一条消息。一年之后，业务增加了一个从 CSV 文件创建订单的批量导入，以及一个代表客户下单的客服工具。每一个新的入口点都复制了控制器中略有不同的一部分。一份副本忘记了货币检查。另一份在数据库提交之前就发布了仓库消息，所以一个被回滚的订单仍然被拣货和打包了。

相反的失败也同样常见。一个读过关于丰富领域模型的文章的团队把一切都推进了 `Order` 类之中，包括数据库事务、权限检查和消息代理客户端。现在不使用数据库就无法对订单进行单元测试，而领域模型依赖于它本不应该知道的基础设施。

所缺少的是一个介于两者之间的层：一个把“下一个订单”作为一个用例来了解其步骤、拥有事务和管道工作，并把每一个实际的业务决策都委托给模型的地方。

## 背景与制约因素

- **一个用例，许多入口点。** 同一个操作会由一个 Web API、一个队列消费者、一个定时作业以及测试来触发。在每一种情况下，行为都必须完全相同。
- **规则属于模型。** 领域驱动设计（参见[领域驱动设计](https://en.wikipedia.org/wiki/Domain-driven_design)）把业务不变量放在实体和聚合之中，在那里它们用通用语言来表达，并被隔离地测试。
- **必须有人拥有事务。** 一个[数据库事务](https://en.wikipedia.org/wiki/Database_transaction)必须在某个地方开始和结束，而做这件事的不应当是聚合。
- **安全和审计是横切的。** 检查这个调用者是否被允许执行这个操作是一个应用层面的关注点，通常不是一条领域规则。
- **基础设施必须保持可替换。** 仓储、时钟和消息发布者都是端口；必须有某个东西接收它们的实现，并把它们与模型连接起来。
- **薄是好的，空则是可疑的。** 一个长出了业务逻辑的协调者会变成一个[事务脚本](../事务脚本/)，而一个没有行为的模型会变成一个[贫血领域模型](../贫血领域模型/)。

## 解决方案

创建一个位于适配器和领域模型之间的应用层。为每一个用例提供一个方法（或者一个处理器类）。每一个方法都遵循一种可识别的节奏：

1. 接受一个普通的输入，通常是一个带有基本类型字段的命令或[数据传输对象](../数据传输对象/)。
2. 检查调用者是否被允许做这件事。
3. 从[仓储](../仓储/)中获取它所需要的聚合，并通过端口获取领域所需要的任何外部数据。
4. 调用聚合上的意图揭示方法（或者当一个操作跨越好几个对象时，调用一个[领域服务](../领域服务/)）。
5. 保存聚合，并记录它们引发的[领域事件](../领域事件/)，所有这些都在一个事务之内。
6. 返回一个小的结果，例如一个标识符或一个读模型，永远不要返回活的聚合。

参与者有：

- **应用服务**：协调者。除了它被注入的协作者之外是无状态的。
- **命令或请求对象**：输入，其形态是为用例而不是为数据库设计的。
- **聚合和领域服务**：做出每一个业务决策的地方。
- **端口**：仓储、事务控制、时钟和发件箱的接口，在基础设施层中实现。
- **适配器**：把它们的世界转换为命令并调用服务的控制器、消费者和测试。

判断一行代码是否属于应用服务的测试很简单：一位领域专家会把它认作一条业务规则吗？如果是，就把它推到模型之中。如果它是关于加载、保存、授权或转换的，它就留下来。

Vaughn Vernon 还建议，每一个应用服务方法在每一个事务中只修改一个[聚合](../聚合/)，并对之后应当发生在其他聚合上的任何事情使用领域事件。这让事务保持短小，而争用保持很低。

## 结构

```mermaid
flowchart LR
    HTTP[HTTP controller] --> AS
    Queue[Queue consumer] --> AS
    Test[Test] --> AS
    AS[Application service] -->|load and save| Repo[(Repository port)]
    AS -->|begin and commit| Tx[Transaction port]
    AS -->|tell| Agg[Aggregate]
    AS -->|append events| Outbox[Outbox port]
    Agg -->|raises| Events[Domain events]
```

每一个适配器都把它的输入转换为一个命令，并调用同一个应用服务方法。服务打开一个事务，通过一个仓储加载聚合，告诉聚合做什么，保存它，并在同一个事务中把聚合引发的事件追加到一个发件箱中。箭头指向内部：领域模型对服务一无所知，而服务只通过接口了解基础设施。

## 示例

一个订购上下文暴露了两个用例：下一个订单和取消一个订单。首先是一个删节版的领域模型。注意业务规则（至少一个订单行、正整数数量、一种货币）存在于这里。

```typescript
// ---- Domain layer (abridged): business rules live here ----
export type Money = { amountCents: number; currency: "USD" | "EUR" };

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export interface OrderLine { sku: string; quantity: number; unitPrice: Money }

export type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; totalCents: number; occurredAt: Date }
  | { type: "OrderCanceled"; orderId: string; reason: string; occurredAt: Date };

export class Order {
  private events: OrderEvent[] = [];

  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    private status: "placed" | "canceled",
  ) {}

  static place(id: string, customerId: string, lines: OrderLine[], now: Date): Order {
    if (lines.length === 0) throw new DomainError("An order needs at least one line");
    if (lines.some((l) => !Number.isInteger(l.quantity) || l.quantity <= 0)) {
      throw new DomainError("Quantities must be positive whole numbers");
    }
    if (new Set(lines.map((l) => l.unitPrice.currency)).size > 1) {
      throw new DomainError("All lines must use one currency");
    }
    const order = new Order(id, customerId, lines, "placed");
    order.events.push({
      type: "OrderPlaced", orderId: id, customerId,
      totalCents: order.total().amountCents, occurredAt: now,
    });
    return order;
  }

  cancel(reason: string, now: Date): void {
    if (this.status === "canceled") return; // canceling twice is harmless
    this.status = "canceled";
    this.events.push({ type: "OrderCanceled", orderId: this.id, reason, occurredAt: now });
  }

  total(): Money {
    const amountCents = this.lines.reduce((sum, l) => sum + l.unitPrice.amountCents * l.quantity, 0);
    return { amountCents, currency: this.lines[0]!.unitPrice.currency };
  }

  pullEvents(): OrderEvent[] {
    const raised = this.events;
    this.events = [];
    return raised;
  }
}

// Ports, implemented in the infrastructure layer
export interface OrderRepository {
  nextId(): string;
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
export interface PriceList { unitPrice(sku: string): Promise<Money | undefined> }
export interface Outbox { append(events: readonly OrderEvent[]): Promise<void> }
export interface TransactionRunner { inTransaction<T>(work: () => Promise<T>): Promise<T> }
export interface Clock { now(): Date }
```

现在是应用服务。每一个方法都是一个简短的脚本：授权、收集、告知、保存、发布。其中没有任何一行代码计算总额或者决定一个订单是否有效。

```typescript
// ---- Application layer: one method per use case ----
export interface PlaceOrderCommand { customerId: string; lines: { sku: string; quantity: number }[] }
export interface CancelOrderCommand { orderId: string; reason: string }
export interface Caller { userId: string; roles: readonly string[] }

export class ForbiddenError extends Error {}
export class NotFoundError extends Error {}
export class UnknownProductError extends Error {}

export class OrderingService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly prices: PriceList,
    private readonly outbox: Outbox,
    private readonly tx: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  async placeOrder(command: PlaceOrderCommand, caller: Caller): Promise<{ orderId: string; totalCents: number }> {
    if (caller.userId !== command.customerId) {
      throw new ForbiddenError("Customers can only place orders for themselves");
    }

    const lines: OrderLine[] = [];
    for (const { sku, quantity } of command.lines) {
      const unitPrice = await this.prices.unitPrice(sku);
      if (!unitPrice) throw new UnknownProductError(sku);
      lines.push({ sku, quantity, unitPrice });
    }

    return this.tx.inTransaction(async () => {
      const order = Order.place(this.orders.nextId(), command.customerId, lines, this.clock.now());
      await this.orders.save(order);
      await this.outbox.append(order.pullEvents());
      return { orderId: order.id, totalCents: order.total().amountCents };
    });
  }

  async cancelOrder(command: CancelOrderCommand, caller: Caller): Promise<void> {
    await this.tx.inTransaction(async () => {
      const order = await this.orders.findById(command.orderId);
      if (!order) throw new NotFoundError(command.orderId);
      const allowed = order.customerId === caller.userId || caller.roles.includes("support");
      if (!allowed) throw new ForbiddenError("Not allowed to cancel this order");

      order.cancel(command.reason, this.clock.now());
      await this.orders.save(order);
      await this.outbox.append(order.pullEvents());
    });
  }
}
```

最后，两个驱动同一个用例的适配器：一个把错误映射为状态码的 HTTP 处理器，以及一个连接了内存中的伪实现的测试。

```typescript
// ---- Adapter: HTTP (framework-neutral) ----
type HttpResponse = { status: number; body: unknown };

export async function postOrder(body: unknown, caller: Caller, service: OrderingService): Promise<HttpResponse> {
  const command = parsePlaceOrderCommand(body); // shape checks only, no business rules
  try {
    return { status: 201, body: await service.placeOrder(command, caller) };
  } catch (error) {
    if (error instanceof DomainError || error instanceof UnknownProductError) {
      return { status: 422, body: { error: error.message } };
    }
    if (error instanceof ForbiddenError) return { status: 403, body: { error: error.message } };
    throw error;
  }
}
declare function parsePlaceOrderCommand(body: unknown): PlaceOrderCommand;

// ---- Adapter: a test with in-memory fakes ----
class InMemoryOrders implements OrderRepository {
  readonly rows = new Map<string, Order>();
  private sequence = 0;
  nextId(): string { return `ord-${++this.sequence}`; }
  async findById(id: string) { return this.rows.get(id); }
  async save(order: Order) { this.rows.set(order.id, order); }
}

const published: OrderEvent[] = [];
const service = new OrderingService(
  new InMemoryOrders(),
  { unitPrice: async (sku) => (sku === "MUG-01" ? { amountCents: 1200, currency: "USD" } : undefined) },
  { append: async (events) => { published.push(...events); } },
  { inTransaction: (work) => work() },
  { now: () => new Date("2026-03-01T10:00:00Z") },
);

const result = await service.placeOrder(
  { customerId: "c-42", lines: [{ sku: "MUG-01", quantity: 2 }] },
  { userId: "c-42", roles: [] },
);
console.log(result, published.map((e) => e.type)); // { orderId: 'ord-1', totalCents: 2400 } [ 'OrderPlaced' ]
```

这个测试在几毫秒之内就执行了完整的用例，包括授权和事件发布。另一组单元测试直接覆盖 `Order`，而少数几个集成测试检查真实的仓储和事务运行器。

## 何时使用

- 你的限界上下文有一个真正的领域模型（带有行为的聚合），而你需要一个干净的地方来协调它。
- 同一个操作由不止一个适配器触发：一个 API、一个消息消费者、一个批处理作业、一个管理工具。
- 你希望事务、授权和事件发布在一个你可以从头读到尾的层中得到一致的处理。
- 你正在使用[六边形架构](../六边形架构/)或者一种类似的端口与适配器风格；应用服务是入站端口的自然实现。
- 你想要用伪造的基础设施对整个用例进行快速的测试。

## 何时不使用

- 对于针对一张表的简单的创建、读取、更新和删除界面，在那里没有有意义的领域逻辑。一个位于数据访问层之上的薄控制器是诚实的，也更廉价。
- 当逻辑大多是过程式的，而你有意地选择了一个[事务脚本](../事务脚本/)时。把脚本包装在“应用服务”之中只是增加了名字，而没有增加结构。
- 对于纯粹的查询。读取端的请求可以绕过领域模型，直接去往一个查询服务或读模型，尤其是在[命令查询职责分离](../命令查询职责分离/)之下。
- 作为那些无法整齐地放在一个实体上的业务规则的归属。那些规则属于一个[领域服务](../领域服务/)，而不是协调者。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每个用例一个显式的地方，易于查找和阅读 | 又多了一层和一组需要维护的类型 |
| 领域模型不受事务、安全和基础设施的干扰 | 很容易让业务逻辑渗透进来，产生一个贫血模型 |
| 每一个适配器都得到完全相同的行为 | 在命令、聚合和结果之间的映射可能会让人觉得重复 |
| 整个用例可以用内存中的伪实现进行测试 | 按方法选择的事务边界可能太粗或太细 |
| 是授权、审计和指标的天然位置 | 大型的上下文最终可能会有庞大的服务类 |

核心矛盾在于协调与决策之间。应用服务需要足够的知识来安排一个用例的顺序，而这些知识会诱使你添加“仅仅一个”实际上是业务规则的条件判断。每一个这样的捷径都很小，但它们加在一起会掏空领域模型，直到服务变成带有额外繁文缛节的事务脚本。抵制它的方式是询问一位领域专家是否会认出这条规则，并让服务方法保持足够短，使一个新增的 `if` 在审查中能够引人注目。

## 实现要点

- **应用服务与领域服务。** 一个[领域服务](../领域服务/)用通用语言表达一个业务操作（例如，“在账户之间转账”），并且是模型的一部分。一个应用服务表达一个用例，除了步骤之外没有它自己的业务词汇。如果你可以在不提及仓储或事务的情况下向一位领域专家解释这个方法，它很可能就是一个领域服务。
- **应用服务与服务层。** Martin Fowler 在 *Patterns of Enterprise Application Architecture* 中的[服务层](../服务层/)是一个更宽泛的思想：一个定义了应用程序的边界及其操作集合的层。Fowler 描述了一个范围，从位于一个丰富模型之上的一个薄的“领域外观”，到一种包含逻辑的“操作脚本”风格。DDD 的应用服务是那个范围中薄的那一端。
- **返回小的结果。** 返回标识符、状态值或者专门构建的读模型。返回聚合会诱使调用者在事务之外修改它。
- **把事务保留在一个地方。** 要么应用服务直接控制事务，要么它把这件事委托给一个[工作单元](../工作单元/)或一个装饰器。不要让仓储自行提交。
- **可靠地发布事件。** 在与聚合相同的事务中把事件写入一个发件箱（参见[事务发件箱](../事务发件箱/)），可以避免为一个已经被回滚的变更发送了一条消息的经典缺陷。
- **把命令作为对象。** 许多团队把每一个用例建模为一个命令类型加上一个处理器类。这让用装饰器或一个[中介者模式](../中介者模式/)添加横切行为（日志、重试、验证）变得很容易，代价是更多的文件。
- **验证的划分。** 在适配器或命令对象中检查输入的形态（类型、必填字段、字符串长度）。在模型中检查业务上的有效性。除了为加载数据所需要的之外，应用服务不应当做这两者中的任何一个。
- **幂等性。** 由消息触发的用例可能会运行两次。在命令中接受一个幂等键或一个客户端生成的标识符，并让服务检测重复。

## 已知应用

- Vaughn Vernon 为 *Implementing Domain-Driven Design* 编写的示例代码（IDDD_Samples 仓库）为每一个限界上下文组织了一个位于领域模型之前的、由应用服务组成的 `application` 包。
- Microsoft 的 eShopOnContainers 参考应用程序把订购微服务的应用层实现为通过 MediatR 分发的命令处理器，如 .NET 微服务架构指南中所述。
- *Architecture Patterns with Python*（Percival 和 Gregory）围绕着一个由用例函数组成的服务层构建它的示例系统，这些函数之后变成了消息处理器。

## 相关模式

- [领域服务](../领域服务/)：持有跨越实体的业务操作；应用服务调用它。
- [服务层](../服务层/)：Fowler 的更一般的模式，应用服务是它的一种薄的、带有 DDD 风格的形式。
- [聚合](../聚合/)：一个应用服务加载、修改和保存的单位，理想情况下每个事务一个。
- [仓储](../仓储/)：应用服务如何获取和存储聚合。
- [工作单元](../工作单元/)：实现服务所控制的事务的一种常见方式。
- [领域事件](../领域事件/)：由聚合引发，并在变更被保存之后由应用服务发布。
- [六边形架构](../六边形架构/)：应用服务实现了六边形的入站端口。
- [数据传输对象](../数据传输对象/)：跨越应用边界的命令和结果的形态。

## 参考文献与延伸阅读

- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 14 章“Application”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。在关于分层架构的讨论中引入了应用层。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Service Layer”。<https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Harry Percival 和 Bob Gregory，*Architecture Patterns with Python*，O'Reilly，2020 年，第 4 章“Our First Use Case: Flask API and Service Layer”。<https://www.cosmicpython.com/book/chapter_04_service_layer.html>
- Microsoft，“Designing the microservice application layer and Web API”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-application-layer-web-api-design>
- Martin Fowler，“AnemicDomainModel”，martinfowler.com，2003 年。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Vaughn Vernon，IDDD_Samples，GitHub。<https://github.com/VaughnVernon/IDDD_Samples>
