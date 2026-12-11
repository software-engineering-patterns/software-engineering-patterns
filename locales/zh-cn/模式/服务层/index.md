---
title: 服务层
slug: 服务层
category: enterprise-application
kind: pattern
summary: 把应用程序的边界定义为一组协调领域逻辑、事务和副作用的操作，使每一个客户端都得到同样的行为。
aliases:
  - 应用层
  - 应用服务层
  - Application layer
  - Application service layer
tags:
  - poeaa
  - layering
  - transactions
  - application-boundary
related:
  - 应用服务
  - 领域服务
  - 领域模型
  - 事务脚本
  - 外观模式
  - 远程外观
  - 分层架构
  - 工作单元
---
# 服务层

## 概要

服务层是一组应用操作，例如 `placeOrder` 或 `refundPayment`，它位于外部世界（网页控制器、消息消费者、命令行工具）与领域逻辑之间。每一个操作都拥有事务，调用领域逻辑，并触发诸如电子邮件和事件之类的副作用。每一个客户端都调用同样的操作，所以网页应用、移动 API 和每晚的作业都以同样的方式运作。

## 别名

应用层，或应用服务层。在[领域驱动设计](https://en.wikipedia.org/wiki/Domain-driven_design)中，这一层的每一个操作都是一个[应用服务](../应用服务/)。

## 意图

用一层服务来定义一个应用程序的边界，这层服务确立了一组可用的操作，并协调应用程序在每一个操作中的响应。这与 PoEAA 目录自己的措辞很接近；其实际的意义在于，让协调代码既远离用户界面，也远离领域模型。

## 问题

一个在线交易市场起步于一个网页商店。“下订单”的逻辑在 HTTP 控制器内部生长起来：解析请求，开启一个事务，加载购物车，调用领域模型来创建一个订单，预留库存，提交，发送一封确认邮件，为仓库发布一个事件。

然后来了一个移动 API。有人复制了控制器并对它进行了改编，却忘记了发布仓库事件。然后来了一个面向企业客户的批量导入作业，它直接调用领域模型，完全跳过了库存预留。然后是一个管理屏幕。现在有四个入口点以略有不同的方式做着大致相同的事情，而每一个缺陷修复都必须应用四次。

领域模型没有问题。缺少的是一个统一的地方来说明“对这个应用程序而言，下订单意味着什么”：要加载哪些对象，要开启哪个事务，要触发哪些副作用，以及以什么顺序。

## 背景与制约因素

- **许多客户端，同一种行为。** 网页、移动、批处理、消息传递和管理客户端，都必须以同样的方式应用同一个操作。
- **事务需要一个所有者。** 必须有人来决定一个事务在哪里开始、在哪里结束。控制器是错误的地方，而领域对象不应当知道事务的存在。
- **副作用跨越多个系统。** 一个操作常常要触及数据库、一个消息代理、电子邮件和一个支付服务商。协调它们是应用逻辑，而不是领域逻辑。
- **安全和校验会重复。** 授权检查和输入校验属于边界，并且只做一次。
- **轻薄是好的，空洞是浪费。** 一个只转发调用的层次会增加间接，却没有带来价值。
- **领域逻辑应当留在领域中。** 开始做出业务决定的协调代码会导致一个[贫血领域模型](../贫血领域模型/)。

## 解决方案

把应用程序的用例分组到服务类或模块中，每一个用例一个公开操作。每一个操作：

1. 接收普通的输入（一个命令或[数据传输对象](../数据传输对象/)），而不是 HTTP 请求或 UI 类型。
2. 检查授权并校验输入的形态。
3. 开启一个事务，常常是通过一个[工作单元](../工作单元/)。
4. 加载领域对象，调用它们的行为，并保存它们；或者，对于更简单的应用程序，直接运行一个[事务脚本](../事务脚本/)。
5. 提交，然后触发诸如通知和集成事件之类的副作用。
6. 返回一个普通的结果。

Fowler 描述了两种风格。在**领域外观**风格中，服务层是一个丰富的[领域模型](../领域模型/)之上的一个轻薄的[外观模式](../外观模式/)，几乎所有的业务逻辑都住在模型中。在**操作脚本**风格中，服务本身包含应用逻辑，作为事务脚本，只把共享的领域规则委托出去。他还区分了*领域逻辑*（关于业务本身的规则）与*应用逻辑*（协调、通知、工作流），而服务层正是应用逻辑所属的地方。

参与者有：

- **客户端**：控制器、消息处理器、调度器和测试。它们把自己的协议转换为服务调用。
- **服务操作**：每一个用例一个，拥有事务和协调。
- **领域逻辑**：一个领域模型、若干表模块或者共享的规则函数。
- **基础设施端口**：被注入到服务中的仓储、网关、通知器和事件发布器。

## 结构

```mermaid
flowchart TB
    W[Web controller] --> S
    M[Mobile API] --> S
    B[Batch import job] --> S
    Q[Message consumer] --> S
    subgraph S[Service layer]
      PO[placeOrder]
      CO[cancelOrder]
    end
    PO --> D[Domain model]
    CO --> D
    PO --> R[(Repositories)]
    PO --> N[Notifier and event publisher]
    R --> DB[(Database)]
```

现在，所有四个客户端都调用 `placeOrder`。服务决定事务边界，通过仓储加载和保存聚合，并在提交之后调用通知器。它下方的领域模型对谁调用了它、或者结果将如何被显示一无所知。

## 示例

```typescript
// Domain (simplified): the rules live here.
export class DomainError extends Error {}

export class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: ReadonlyArray<{ sku: string; quantity: number; unitPriceCents: number }>,
    private status: "placed" | "canceled",
  ) {}
  static place(customerId: string, lines: Order["lines"]): Order {
    if (lines.length === 0) throw new DomainError("Order needs at least one line");
    return new Order(crypto.randomUUID(), customerId, lines, "placed");
  }
  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  cancel(): void {
    if (this.status !== "placed") throw new DomainError(`Order is already ${this.status}`);
    this.status = "canceled";
  }
}

// Ports the service depends on.
export interface Catalog { pricesFor(skus: string[]): Promise<Map<string, number>> }
export interface Inventory { reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<void> }
export interface OrderRepository { get(id: string): Promise<Order>; save(order: Order): Promise<void> }
export interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }
export interface Notifier { orderConfirmation(order: Order): Promise<void> }
export interface EventPublisher { publish(type: string, payload: object): Promise<void> }

// Input and output are plain data, not HTTP types.
export interface PlaceOrderCommand {
  actorId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
}
export interface PlaceOrderResult { orderId: string; totalCents: number }

export class ForbiddenError extends Error {}

export class OrderService {
  constructor(
    private readonly deps: {
      uow: UnitOfWork;
      orders: OrderRepository;
      catalog: Catalog;
      inventory: Inventory;
      notifier: Notifier;
      events: EventPublisher;
      canActFor: (actorId: string, customerId: string) => Promise<boolean>;
    },
  ) {}

  async placeOrder(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    if (!(await this.deps.canActFor(command.actorId, command.customerId))) {
      throw new ForbiddenError("Not allowed to order for this customer");
    }

    const order = await this.deps.uow.run(async () => {
      const prices = await this.deps.catalog.pricesFor(command.lines.map((l) => l.sku));
      const priced = command.lines.map((l) => {
        const unitPriceCents = prices.get(l.sku);
        if (unitPriceCents === undefined) throw new DomainError(`Unknown product ${l.sku}`);
        return { ...l, unitPriceCents };
      });
      const placed = Order.place(command.customerId, priced); // domain rule
      await this.deps.inventory.reserve(placed.id, command.lines);
      await this.deps.orders.save(placed);
      return placed;
    });

    // Side effects after commit; failures here must not undo the order.
    await this.deps.events.publish("order.placed", { orderId: order.id, totalCents: order.totalCents });
    await this.deps.notifier.orderConfirmation(order).catch((e) => console.error("email failed", e));

    return { orderId: order.id, totalCents: order.totalCents };
  }

  async cancelOrder(actorId: string, orderId: string): Promise<void> {
    await this.deps.uow.run(async () => {
      const order = await this.deps.orders.get(orderId);
      if (!(await this.deps.canActFor(actorId, order.customerId))) throw new ForbiddenError("Not your order");
      order.cancel();
      await this.deps.orders.save(order);
    });
    await this.deps.events.publish("order.canceled", { orderId });
  }
}
```

两个使用同一个操作的客户端：

```typescript
declare const orderService: OrderService;
declare function currentUserId(request: Request): string;

// HTTP controller: translate protocol, call service, translate result.
export async function postOrder(request: Request): Promise<Response> {
  const body = (await request.json()) as Omit<PlaceOrderCommand, "actorId">;
  try {
    const result = await orderService.placeOrder({ ...body, actorId: currentUserId(request) });
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ForbiddenError) return new Response(null, { status: 403 });
    if (error instanceof DomainError) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
}

// Bulk import job: same operation, same rules, no copy-paste.
export async function importOrders(rows: { customerId: string; sku: string; quantity: number }[]): Promise<void> {
  for (const row of rows) {
    await orderService.placeOrder({
      actorId: "system:bulk-import",
      customerId: row.customerId,
      lines: [{ sku: row.sku, quantity: row.quantity }],
    });
  }
}
```

控制器了解 HTTP，却对事务一无所知。导入作业了解 CSV 数据行，却对库存预留一无所知。`Order.place` 和 `Order.cancel` 持有业务规则。`OrderService` 持有配方：授权，开启一个工作单元，调用领域，保存，然后通知。在提交之后发布事件很简单，但如果进程恰好在两者之间崩溃，就可能丢失一个事件；[事务发件箱](../事务发件箱/)模式弥补了这个缺口。

## 何时使用

- 应用程序有不止一种客户端（网页、移动、API、批处理、消息传递）执行同样的操作。
- 操作需要跨越好几个领域对象或仓储的事务。
- 操作会触发跨越多个系统的副作用：电子邮件、事件、支付调用、审计日志。
- 你想要一份关于应用程序能做什么的清晰列表，这对授权、文档和测试很有用。
- 你使用一个[领域模型](../领域模型/)，并需要在它之外的某个地方协调持久化和基础设施。
- 你计划远程地暴露操作，并想要一个本地接口，以便在它前面放一个[远程外观](../远程外观/)。

## 何时不使用

- 一个只有一种客户端、逻辑简单的小型应用程序，在那里控制器直接调用事务脚本就足够清晰了。
- 当每一个服务方法都只会把一次调用转发给一个领域方法，而没有事务、授权或副作用时。那一层纯粹是开销。
- 作为一个因为方便而放置业务规则的地方。属于业务的规则就属于领域；把它们往上移会产生一个[贫血领域模型](../贫血领域模型/)。
- 默认作为一个网络边界。服务层是一个进程内的 API；让每一次调用都变成远程调用会增加延迟和失败模式。要有意识地增加远程化。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个用例对所有客户端只有一个实现 | 给每一个请求都增加了一个层次及其间接 |
| 事务和副作用有清晰的所有者 | 有变成业务逻辑垃圾场的风险 |
| 授权和输入校验有一个集中的地方 | 如果不按用例或领域拆分，可能会成长为庞大的“上帝服务” |
| 领域模型不受基础设施关注点的影响 | 在简单的应用程序中，轻薄的服务可能会让人感觉像样板代码 |
| 很容易用伪造的仓储和通知器来测试用例 | 判断什么是应用逻辑、什么是领域逻辑需要眼光 |
| 远程外观、API 和消息传递的天然接缝 | 粗粒度的事务边界可能会掩盖争用问题 |

核心矛盾在于轻薄的协调与悄悄蔓延的逻辑之间。一个好的服务层读起来就像一份简短的配方：检查、加载、调用、保存、通知。一旦它开始计算折扣，或者决定一个订单是否可以被取消，业务规则就在从领域中泄漏出来，而下一个绕过服务的客户端就会把它们弄错。Fowler 的建议是让这一层尽可能地轻薄，并记住，如果你只有一种客户端，也没有事务上的复杂性，你可能根本就不需要它。

## 实现要点

- **每一个用例一个操作。** 以用户想要的东西来为操作命名（`placeOrder`、`requestRefund`），而不是以针对数据表的 CRUD 动词来命名。
- **普通的输入和输出。** 接收命令或 DTO，并返回普通的结果。永远不要让 HTTP、UI 或 ORM 类型跨越边界。
- **拥有事务。** 在服务中开启并提交事务，通常是通过一个[工作单元](../工作单元/)。让事务保持简短，并在可能时避免在事务内部进行网络调用。
- **在提交之后产生副作用。** 在事务成功之后发送电子邮件和发布事件，或者在事务内部把它们记录到一个发件箱中。
- **按领域拆分。** 按子域对操作进行分组（`OrderService`、`BillingService`），或者每一个用例使用一个类，以避免出现一个单一的、臃肿的服务。
- **与领域服务区分开来。** 一个[领域服务](../领域服务/)持有不适合放在单个实体上的业务逻辑，并住在领域层中。一个服务层操作负责协调；它不应当成为业务规则的归宿。
- **在这一层进行测试。** 使用内存中的伪造实现进行的服务层测试，能为每一个用例提供快速的、以行为为中心的覆盖。

## 已知应用

- Spring 应用程序按惯例使用带有 `@Transactional` 方法的 `@Service` 类作为服务层。
- Microsoft 的 .NET 微服务架构指南描述了一个由命令和处理器构成、协调着一个 DDD 领域模型的应用层。
- 整洁架构的“用例交互器”以及六边形架构的应用核心，都是同一思想的变体。
- Fowler 的 PoEAA 使用了一个协调领域并发送通知的收入确认服务，用来说明领域外观风格。

## 相关模式

- [应用服务](../应用服务/)：这一层中的一个操作在 DDD 中的名字。
- [领域服务](../领域服务/)：属于领域、但不属于某一个实体的业务逻辑；由服务层调用。
- [领域模型](../领域模型/)：服务层通常所协调的东西。
- [事务脚本](../事务脚本/)：一种替代方案或一个构建块；服务操作本身可以就是脚本。
- [外观模式](../外观模式/)：一般性的模式；服务层是领域之上的一个外观。
- [远程外观](../远程外观/)：一个常被放在服务层之前的粗粒度远程接口。
- [分层架构](../分层架构/)：服务层是其中的一层。
- [工作单元](../工作单元/)：服务所拥有的事务通常所依靠的机制。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 9 章（服务层，由 Randy Stafford 撰写）。<https://martinfowler.com/books/eaa.html>
- Randy Stafford，“Service Layer”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。应用层与服务。<https://www.domainlanguage.com/ddd/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 14 章，“Application”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft，“Design a DDD-oriented microservice”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Alistair Cockburn，“Hexagonal Architecture”，2005 年。<https://alistair.cockburn.us/hexagonal-architecture/>
- Martin Fowler，“AnemicDomainModel”，martinfowler.com，2003 年。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia，“Service layer pattern”。<https://en.wikipedia.org/wiki/Service_layer_pattern>
