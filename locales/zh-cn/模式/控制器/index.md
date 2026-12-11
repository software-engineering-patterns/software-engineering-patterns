---
title: 控制器
slug: 控制器
category: grasp
kind: pattern
summary: 把每一个系统操作从用户界面路由到一个代表系统或某个用例的非界面对象，再由它协调完成工作的领域对象。
aliases:
  - 用例控制器
  - 外观控制器
  - 用例处理器
  - Use Case Controller
  - Facade Controller
  - Use Case Handler
tags:
  - grasp
  - responsibility-assignment
  - layering
  - use-cases
related:
  - 模型-视图-控制器
  - 前端控制器
  - 应用控制器
  - 服务层
  - 外观模式
  - 高内聚
  - 纯虚构
  - 信息专家
---
# 控制器

## 概要

GRASP（General Responsibility Assignment Software Patterns，通用职责分配软件模式）中的控制器回答一个问题：在用户界面层之外，由哪个对象首先接收并协调一个系统操作，例如“下单”或“退货”？Larman 的答案是一个代表整个系统（外观控制器）或者代表一个用例（用例控制器）的对象。它接收请求，把真正的工作委托给领域对象，并让业务逻辑远离页面、路由和消息监听器。

## 别名

用例控制器（Use Case Controller）、外观控制器（Facade Controller）、用例处理器（Use Case Handler）。在现代代码中，同样的角色被称为应用服务、命令处理器或交互器（interactor）。这个名字与[模型-视图-控制器](../模型-视图-控制器/)中的控制器相冲突，而那是另一回事；参见下文的区分。

## 意图

为系统操作提供一个专门的、非界面的接收者，从而把用户界面（或者任何其他交付机制）与应用逻辑分离开来。这个接收者负责协调领域，使同一个操作可以由一个网页、一个移动应用、一个命令行工具、一个队列消费者或一个测试来驱动。

## 问题

一家体育用品零售商处理顾客退货。第一个实现住在一个网页路由中：

```typescript
app.post("/returns/:orderId", async (req, res) => {
  const order = await db.orders.find(req.params.orderId);
  if (!order) return res.status(404).send();
  const daysSince = (Date.now() - order.deliveredAt.getTime()) / 86_400_000;
  if (daysSince > 30) return res.status(422).json({ error: "Return window closed" });
  // ... compute refund, restock items, call the payment provider, send an email
});
```

然后，门店的销售点终端也需要处理退货。它的开发者复制了这段逻辑，只是 30 天的期限是从购买日期而不是送达日期开始计算的。然后，客服部门要求一个从电子表格批量处理退货的工具，于是出现了第三份副本。现在，一次规则变更（“电子产品的期限是 14 天”）意味着要在三个毫无相似之处的代码库中各修改一次，而且不启动一个 HTTP 服务器或终端模拟器，就无法测试它们中的任何一个。

更深层的问题在于，“处理一次退货”这个系统操作没有归宿。它被涂抹在恰好需要它的那个用户界面上。

## 背景与制约因素

- **系统操作才是一个应用程序真正的接口。** 用例及其步骤（开始退货、添加商品、完成退货）是稳定的；触发它们的页面则经常变化。
- **好几种交付机制会触发同样的操作。** 网页、移动端、自助终端、批处理作业和消息消费者，都需要完全一致的行为。
- **用户界面代码很难测试，而且寿命很短。** 埋在事件处理器或路由中的逻辑验证起来代价高昂，并且每一次重新设计都会被重写。
- **总得有人来协调。** 一次退货会涉及订单、库存、支付和通知。领域对象不应当了解彼此的基础设施，所以需要一个协调者。
- **协调者会吸引逻辑。** 能看到每一个请求的那个对象，是加上“就再加一条规则”的最容易的地方，它可能会膨胀成一个[上帝对象](../上帝对象/)。

## 解决方案

把接收一个系统操作的职责，分配给应用层中代表下列某一种事物的对象：

- **整个系统、一个根对象、一个设备或一个主要子系统**（外观控制器）。例如：`StoreSystem`、`PosTerminal`。适用于操作很少的情况。
- **该操作所发生的用例场景**（用例或会话控制器），通常命名为 `<UseCase>Handler` 或 `<UseCase>Session`。适用于操作很多的情况，因为它能让每一个控制器保持内聚。

控制器的工作很狭窄：

- **接收**以普通数据形式表示的系统事件，不带任何 HTTP、界面部件或框架的类型。
- **加载**所涉及的领域对象，通常通过仓储。
- **委托**决策和计算给那些领域对象，遵循[信息专家](../信息专家/)。
- **协调**副作用，例如保存、发布事件和调用网关，并在用例有多个步骤时追踪它的状态。
- **返回**一个用户界面可以渲染的结果。

参与者包括用户界面（任何适配器）、控制器、领域对象，以及仓储和网关之类的基础设施端口。控制器是一个[纯虚构](../纯虚构/)：它并不为某个业务概念建模，它的存在是为了让用户界面保持轻薄、让领域保持干净。

## 结构

```mermaid
sequenceDiagram
    participant UI as Web route / POS terminal / CLI
    participant C as ProcessReturnHandler
    participant O as Order
    participant I as Inventory
    participant P as PaymentGateway
    UI->>C: completeReturn(orderId, items)
    C->>O: createReturn(items, today)
    O-->>C: ReturnAuthorization
    C->>I: restock(items)
    C->>P: refund(paymentId, amount)
    C-->>UI: ReturnReceipt
```

每一种交付机制都把它的输入翻译成对控制器的一次调用。控制器请求 `Order`（关于退货资格和退款金额的专家）授权这次退货，然后协调库存和支付。用户界面从不直接与领域对象或网关交谈。

## 示例

领域对象拥有规则。期限、按品类的例外情况以及退款金额，都是订单所了解的东西。

```typescript
type Category = "apparel" | "footwear" | "electronics";

interface OrderLine { sku: string; category: Category; quantity: number; unitPriceCents: number }
interface ReturnItem { sku: string; quantity: number }
interface ReturnAuthorization { orderId: string; items: ReturnItem[]; refundCents: number }

class Order {
  constructor(
    readonly id: string,
    readonly paymentId: string,
    private readonly deliveredAt: Date,
    private readonly lines: readonly OrderLine[],
  ) {}

  createReturn(items: ReturnItem[], today: Date): ReturnAuthorization {
    let refundCents = 0;
    for (const item of items) {
      const line = this.lines.find((l) => l.sku === item.sku);
      if (!line || item.quantity > line.quantity) throw new Error(`cannot return ${item.quantity} x ${item.sku}`);
      const windowDays = line.category === "electronics" ? 14 : 30;
      const daysSince = (today.getTime() - this.deliveredAt.getTime()) / 86_400_000;
      if (daysSince > windowDays) throw new Error(`return window closed for ${item.sku}`);
      refundCents += line.unitPriceCents * item.quantity;
    }
    return { orderId: this.id, items, refundCents };
  }
}
```

控制器是一个用例处理器。它的输入和输出都是普通数据，它的协作者都是接口：

```typescript
interface OrderRepository { find(id: string): Promise<Order | undefined> }
interface Inventory { restock(items: ReturnItem[]): Promise<void> }
interface PaymentGateway { refund(paymentId: string, amountCents: number, idempotencyKey: string): Promise<string> }
interface Clock { now(): Date }

interface CompleteReturn { orderId: string; items: ReturnItem[]; requestId: string }
interface ReturnReceipt { orderId: string; refundCents: number; refundReference: string }

class ProcessReturnHandler {
  constructor(
    private readonly orders: OrderRepository,
    private readonly inventory: Inventory,
    private readonly payments: PaymentGateway,
    private readonly clock: Clock,
  ) {}

  async completeReturn(cmd: CompleteReturn): Promise<ReturnReceipt> {
    const order = await this.orders.find(cmd.orderId);
    if (!order) throw new NotFoundError(`order ${cmd.orderId}`);

    const auth = order.createReturn(cmd.items, this.clock.now());
    await this.inventory.restock(auth.items);
    const refundReference = await this.payments.refund(order.paymentId, auth.refundCents, cmd.requestId);

    return { orderId: auth.orderId, refundCents: auth.refundCents, refundReference };
  }
}

class NotFoundError extends Error {}
```

每一个用户界面都变成了一个轻薄的适配器。下面是一个基于标准 Fetch API 的 `Request` 和 `Response` 类型编写的网页处理器，以及一个供客服人员使用的命令行入口：

```typescript
// Web adapter
async function handleReturnRequest(req: Request, handler: ProcessReturnHandler): Promise<Response> {
  const body = (await req.json()) as { orderId: string; items: ReturnItem[] };
  try {
    const receipt = await handler.completeReturn({ ...body, requestId: req.headers.get("idempotency-key") ?? crypto.randomUUID() });
    return Response.json(receipt, { status: 201 });
  } catch (err) {
    if (err instanceof NotFoundError) return new Response(null, { status: 404 });
    return Response.json({ error: (err as Error).message }, { status: 422 });
  }
}

// CLI adapter for bulk returns, e.g. from a CSV export
async function processReturnsFromRows(rows: { orderId: string; sku: string; qty: number }[], handler: ProcessReturnHandler) {
  for (const row of rows) {
    const receipt = await handler.completeReturn({
      orderId: row.orderId,
      items: [{ sku: row.sku, quantity: row.qty }],
      requestId: `bulk-${row.orderId}-${row.sku}`,
    });
    console.log(`${receipt.orderId}: refunded ${(receipt.refundCents / 100).toFixed(2)}`);
  }
}
```

电子产品 14 天的规则现在恰好只住在一个地方，即 `Order.createReturn`。控制器可以用仓储、库存、支付和时钟的内存伪对象进行测试，而无需任何网页服务器。

一个真实的系统会让重新入库和退款这两个步骤一起可靠地完成（例如借助发件箱或 Saga），但这是一个与在哪里接收操作不同的关注点。

## 何时使用

- 同一个系统操作由不止一种交付机制触发，或者将来会如此。
- 业务逻辑正在悄悄地爬进路由处理器、按钮点击处理器或消息监听器中。
- 一个用例跨越好几个步骤或会话（开始、添加商品、完成），需要一个地方来保存这种对话状态。
- 你希望在没有用户界面、网页框架或消息代理的情况下测试用例。
- 你在划定一个应用层的边界，就像在[服务层](../服务层/)或[六边形架构](../六边形架构/)中那样。

## 何时不使用

- 应用程序只是数据库之上一层薄薄的增删改查，几乎没有规则。一个进行校验并保存的路由就足够了；额外的控制器只会增加繁文缛节。
- 你会为一个大型系统创建一个单一的外观控制器。面对几十个操作，它会变得臃肿而缺乏条理。改为按用例拆分。
- 控制器只会把每一次调用原封不动地转发给一个领域对象。如果没有什么需要协调的，就让适配器直接调用领域或者一个已有的服务。
- 你很想把业务规则放进控制器，因为所有的对象都已经在它手边了。那会导致[贫血领域模型](../贫血领域模型/)；把规则推给专家。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 用户界面变成了轻薄的、可替换的适配器 | 每个用例都多了一层、多了一个需要命名和维护的类 |
| 每一个系统操作都有一个显而易见的入口 | 控制器可能会膨胀成持有全部逻辑的上帝对象 |
| 用例无需用户界面或框架就可以测试 | “控制器”这个名字会让熟悉 MVC 或网页框架的读者感到困惑 |
| 是放置事务、授权和对话状态的自然位置 | 当操作很简单时，增加了间接层 |
| 支持多种交付渠道，并且行为保持一致 | 粒度过细的控制器会把一个工作流程分散到许多小类中 |

核心矛盾在于一条干净的边界，与一个贫血而臃肿的中间层之间。控制器必须离用例足够近，才能协调它，但又必须离规则足够远，才不会变成规则的栖身之所。一个好的控制器读起来就像一份简短的菜谱：加载，询问领域，保存，通知。如果它包含关于业务策略的条件判断，那些判断应当属于领域对象。

## 实现要点

- **控制器与 MVC 控制器。** GRASP 控制器位于应用层，对视图一无所知。MVC 控制器（或者网页框架的控制器类）是用户界面层的一部分：它处理输入，选择一个视图，并应当委托给一个 GRASP 风格的控制器或服务。许多代码库把两者混为一谈，路由就是这样被业务规则塞满的。
- **控制器与[前端控制器](../前端控制器/)和[页面控制器](../页面控制器/)。** 后两者是用于分发 HTTP 请求的网页展示模式。一个前端控制器可能会把 `POST /returns` 路由到一个适配器，再由这个适配器调用 GRASP 控制器。
- **控制器与[应用控制器](../应用控制器/)。** Fowler 的应用控制器决定页面流程和导航。GRASP 控制器对页面什么也不决定。
- **控制器与[外观模式](../外观模式/)。** 外观控制器是领域之上的一个外观。用例控制器这一种类则更接近命令处理器。
- **随着系统的增长，优先使用用例控制器。** 每个用例一个处理器，能让每一个类保持内聚，参见[高内聚](../高内聚/)，并且能很好地映射到命令对象上。
- **把传输类型挡在外面。** 控制器的签名中不要出现 `Request`、`Response`、界面部件事件或框架装饰器。接受和返回普通数据。
- **把横切关注点放在周围，而不是里面。** 授权检查、事务和日志记录可以作为装饰器或中间件包裹在控制器外面。

## 已知应用

- 领域驱动设计中的应用服务，以及 Robert C. Martin 的整洁架构中的“交互器”，扮演的正是这个角色。
- .NET 中的 MediatR 等命令处理器库，把每一种请求类型分发给一个专门的处理器类，即一个用例控制器。
- Jacobson 的面向对象软件工程方法把控制对象与边界对象和实体对象一起使用，它是 GRASP 控制器的直接前身。
- Larman 的销售点案例研究使用一个 `Register` 外观控制器来接收 `enterItem` 和 `endSale` 等操作。

## 相关模式

- [模型-视图-控制器](../模型-视图-控制器/)：一种用户界面模式，其控制器负责处理输入；它应当委托给一个 GRASP 控制器，而不是取代它。
- [前端控制器](../前端控制器/)：一个分发请求的单一网页入口，位于 GRASP 控制器之上的展示层。
- [页面控制器](../页面控制器/)：每个页面或动作一个网页处理器，同样位于展示层。
- [应用控制器](../应用控制器/)：管理页面导航和流程，这是一项与用例协调不同的职责。
- [服务层](../服务层/)：一个由操作构成的应用边界，这些操作除了名字之外，常常就是 GRASP 控制器。
- [外观模式](../外观模式/)：外观控制器背后的结构型模式。
- [纯虚构](../纯虚构/)：控制器是一个虚构出来的类，其发明是为了保持高内聚和低耦合。
- [信息专家](../信息专家/)：告诉控制器应当委托给谁的原则。

## 参考文献与延伸阅读

- Craig Larman，*Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*，第 3 版，Prentice Hall，2004 年。GRASP 控制器的出处，包括外观和用例两种变体，以及关于臃肿控制器的警告。
- Ivar Jacobson、Magnus Christerson、Patrik Jonsson 和 Gunnar Overgaard，*Object-Oriented Software Engineering: A Use Case Driven Approach*，Addison-Wesley，1992 年。边界对象、控制对象和实体对象。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。服务层、前端控制器、页面控制器和应用控制器。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Service Layer”，载于 Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Alistair Cockburn，“Hexagonal Architecture”，2005 年。<https://alistair.cockburn.us/hexagonal-architecture/>
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。应用服务与领域服务。
- Wikipedia，“Entity-control-boundary”。<https://en.wikipedia.org/wiki/Entity-control-boundary>
- Wikipedia，“GRASP (object-oriented design)”。<https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
