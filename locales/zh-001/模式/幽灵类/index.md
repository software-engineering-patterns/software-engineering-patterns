---
title: 幽灵类
slug: 幽灵类
category: anti-patterns
kind: anti-pattern
summary: 一个没有真正的状态或职责的短命类，它的出现只是为了启动其他对象中的行为，然后就消失了，增加了间接层却没有增加意义。
aliases:
  - 捣蛋鬼
  - 类的泛滥
  - Proliferation of Classes
tags:
  - object-oriented-design
  - indirection
  - unnecessary-abstraction
  - refactoring
related:
  - 中间人
  - 冗赘的元素
  - 内联类
  - 移除中间人
  - 上帝对象
  - 贫血领域模型
  - 命令模式
  - 夸夸其谈通用性
---
# 幽灵类

## 概要

捣蛋鬼是这样一种类：它的对象突然冒出来，戳一戳其他几个对象让它们行动起来，然后就消失了。它们不持有有意义的状态，不拥有任何业务规则，它们的存在只是为了让“某个东西”去调用那些真正的方法。每一个捣蛋鬼都会给你阅读的每一条调用链增加一个文件、一个名字和一次跳转，而真正重要的行为却存在于别处。就像它的名字所来自的那种鬼魂一样，你主要是通过它留下的杂乱来察觉到它的。

## 别名

Brown 等人在 *AntiPatterns*（1998 年）中描述了捣蛋鬼，并把“类的泛滥”（Proliferation of Classes）列为替代名称之一，这个名称刻画了它对一个代码库所产生的影响。他们的列表中还包括一个更古老的绰号“gypsy wagon”，它如今被普遍认为是一种侮辱性的称呼，大多数团队都会避免使用它。在交谈中，你会听到“直通类”（pass-through classes）、“启动类”（starter classes）或者“启动对象”（kick-off objects）。

## 症状

- **由关于启动某些事情的动词构成的名字。** `OrderProcessingStarter`、`InvoiceGenerationInitiator`、`ShipmentLauncher`、`StartReconciliationProcess`。类名描述的是一个时刻，而不是一个概念。
- **被创建，使用一次，然后被丢弃。** 实例在一行中被构造，在下一行中被调用，然后就被丢掉了。没有人持有对它的引用。
- **没有真正的状态。** 字段只是构造函数的参数，存储起来只是为了让一个方法能把它们传递下去。
- **只有一个有意义的方法**，通常是 `start`、`execute`、`run` 或 `process`，它依次调用其他对象的方法。
- **多余的导航。** 这个对象的存在是为了经由 B 从 A 到达 C，而 A 本来可以直接调用 C。
- **短暂的关联。** 类图显示，有一个类有指向所有东西的箭头，却除了创建它的那一个调用方之外，没有任何指向它的箭头。
- **很少自己发生变化。** 对一个捣蛋鬼的每一次修改，都是由对它所调用的那些类的修改所驱动的。

## 成因

- **以对象形式呈现的过程式设计。** Brown 等人把捣蛋鬼追溯到那些以过程来思考、并把每一个过程步骤都变成一个类的开发者。“开始履约”这一步骤变成了 `FulfillmentStarter`。
- **误解了“一个类，一项工作”。** [单一职责原则](../单一职责原则/)被解读为“每一个动作一个类”，结果为每一个动词而不是每一项内聚的职责产生了一个类。
- **预期中却从未到来的架构。** 有人预计启动这一步骤会不断增长（排队、重试、审计），于是提前为它构建了一个类。它从未增长。这是以一种特定形态出现的[夸夸其谈通用性](../夸夸其谈通用性/)。
- **模仿真正的模式。** [命令模式](../命令模式/)、控制器和协调者都是正当的。只复制它们的形态而不复制它们的目的，会产生一些看起来像某个模式、却完全不做模式所做之事的类。
- **关于代码可以放在哪里的规则。** 诸如“控制器不得直接调用领域服务”之类的团队约定，可能会迫使在两者之间插入一个毫无意义的类。
- **重构的残留物。** 行为被移出了一个类，但过去持有它的那个类作为一个空壳留了下来。

## 后果

- **同样的行为要读的东西更多了。** 跟踪一个请求意味着要打开一些额外的文件，而它们唯一的内容就是一次转发调用。
- **职责变得模糊。** 当行为被拆分在一个真正的类和一个“启动”它的幽灵之间时，就不清楚哪一个拥有规则了，于是逻辑会泄漏到两者之中。
- **浪费的分配和设置。** 通常可以忽略不计，但在热点路径上，创建带有它们自己的依赖装配的短命对象会累积起来，Brown 等人把资源浪费列为一项成本。
- **更单薄的领域模型。** 本属于领域对象的行为最终落在了编排它们的幽灵之中，把模型推向一个[贫血领域模型](../贫血领域模型/)。
- **误导性的设计文档。** 图表看起来丰富而面向对象，而真正的设计却是一连串的过程调用。

捣蛋鬼位于几种相关的异味之间，而当你选择修复方法时，这些区别很重要。[中间人](../中间人/)是一个主要进行委托的长寿类；捣蛋鬼则是短命而短暂的。[冗赘的元素](../冗赘的元素/)是任何不再发挥应有作用的元素；捣蛋鬼是一种特定的、可以辨认的冗余元素。[命令模式](../命令模式/)对象同样是短命的，但它是一个真正的抽象：它把一个请求捕获为数据，使它能够被排队、记录、重试或撤销。如果你的短命对象不做这些事情中的任何一件，它很可能就是一个捣蛋鬼。而捣蛋鬼在某种意义上是[上帝对象](../上帝对象/)的反面：不是一个类做所有的事情，而是许多类什么都不做。

## 示例

一个仓库服务处理“订单已支付”通知。一个出于好意的团队给每一个步骤都分配了它自己的类。

```typescript
type OrderStatus = "paid" | "allocated" | "backordered" | "invoiced";

interface OrderLine { sku: string; quantity: number }
interface Order { id: string; customerEmail: string; lines: OrderLine[]; status: OrderStatus }

interface Warehouse { allocate(orderId: string, lines: OrderLine[]): Promise<boolean> }
interface Billing { createInvoice(orderId: string): Promise<string> }
interface Notifier { email(to: string, subject: string): Promise<void> }
interface OrderRepository { get(id: string): Promise<Order>; save(order: Order): Promise<void> }

export class OrderFulfillmentStarter {
  constructor(private readonly order: Order, private readonly warehouse: Warehouse) {}

  async start(): Promise<boolean> {
    return this.warehouse.allocate(this.order.id, this.order.lines);
  }
}

export class OrderStatusUpdater {
  constructor(private readonly order: Order, private readonly repo: OrderRepository) {}

  async update(status: OrderStatus): Promise<void> {
    this.order.status = status;
    await this.repo.save(this.order);
  }
}

export class InvoiceGenerationInitiator {
  constructor(private readonly orderId: string, private readonly billing: Billing, private readonly notifier: Notifier, private readonly email: string) {}

  async initiate(): Promise<void> {
    const invoiceId = await this.billing.createInvoice(this.orderId);
    await this.notifier.email(this.email, `Invoice ${invoiceId} for order ${this.orderId}`);
  }
}

// Handler: three ghosts appear and vanish per message.
export async function onOrderPaid(orderId: string, deps: {
  repo: OrderRepository; warehouse: Warehouse; billing: Billing; notifier: Notifier;
}): Promise<void> {
  const order = await deps.repo.get(orderId);
  const allocated = await new OrderFulfillmentStarter(order, deps.warehouse).start();
  await new OrderStatusUpdater(order, deps.repo).update(allocated ? "allocated" : "backordered");
  if (allocated) {
    await new InvoiceGenerationInitiator(order.id, deps.billing, deps.notifier, order.customerEmail).initiate();
    await new OrderStatusUpdater(order, deps.repo).update("invoiced");
  }
}
```

三个类，没有一个有理由独立存在。`OrderFulfillmentStarter` 转发了一次调用。`OrderStatusUpdater` 从订单外部设置一个字段，所以没有任何东西能阻止一个调用方在没有进行分配的情况下直接从“已支付”跳到“已开票”。`InvoiceGenerationInitiator` 接受四个构造函数参数，只是为了进行两次调用。阅读这个处理程序时，你仍然必须打开每一个类以确认它没有做更多的事情，而最重要的那条规则（哪些状态转换是合法的）却没有被写在任何地方。

## 重构后的方案

对每一个捣蛋鬼应用[内联类](../内联类/)或[移除中间人](../移除中间人/)，把它的行为放到它所属的地方。关于订单自身状态的逻辑被移到订单上。协作者之间的协调被移到一个有着清晰名称的应用服务之中。什么都没有丢失，因为这些幽灵从来就没有持有过任何东西。

```typescript
export class PaidOrder {
  private constructor(private readonly data: Order) {}

  static from(order: Order): PaidOrder {
    if (order.status !== "paid") throw new Error(`Order ${order.id} is ${order.status}, expected paid`);
    return new PaidOrder({ ...order, lines: [...order.lines] });
  }

  get id(): string { return this.data.id; }
  get lines(): readonly OrderLine[] { return this.data.lines; }
  get customerEmail(): string { return this.data.customerEmail; }

  // The order owns its transitions; outsiders cannot set arbitrary statuses.
  allocated(): Order { return { ...this.data, status: "allocated" }; }
  backordered(): Order { return { ...this.data, status: "backordered" }; }
}

export class FulfillmentService {
  constructor(
    private readonly repo: OrderRepository,
    private readonly warehouse: Warehouse,
    private readonly billing: Billing,
    private readonly notifier: Notifier,
  ) {}

  async fulfill(orderId: string): Promise<OrderStatus> {
    const order = PaidOrder.from(await this.repo.get(orderId));

    if (!(await this.warehouse.allocate(order.id, [...order.lines]))) {
      await this.repo.save(order.backordered());
      return "backordered";
    }

    const invoiceId = await this.billing.createInvoice(order.id);
    await this.repo.save({ ...order.allocated(), status: "invoiced" });
    await this.notifier.email(order.customerEmail, `Invoice ${invoiceId} for order ${order.id}`);
    return "invoiced";
  }
}

// Usage: one long-lived service, created once at startup and reused for every message.
declare const repo: OrderRepository, warehouse: Warehouse, billing: Billing, notifier: Notifier;
const fulfillment = new FulfillmentService(repo, warehouse, billing, notifier);
export const onOrderPaidRefactored = (orderId: string) => fulfillment.fulfill(orderId);
```

现在，订单守护着它自己的状态转换，这是迈向一个真正的[领域模型](../领域模型/)的一步。服务在一个地方读起来就是一个连贯的工作流。它的依赖只装配一次，而不是为每一条消息重新构建。请注意，这次重构移除的不只是类：它还修复了那条缺失的规则。履约现在拒绝为一个尚未支付的订单运行，这是分散的幽灵们无法表达的，因为它们之中没有一个拥有订单。

在真实代码上行之有效的步骤：

1. **找出候选者。** 寻找那些实例在同一条语句或下一条语句中被创建和使用、字段只是构造函数参数、并且名字以“Starter”、“Initiator”、“Launcher”或“Process”开头或结尾的类。
2. **问一问每一个类消失后会失去什么。** 如果答案是“除了一个名字之外什么都没有”，就把它内联。如果答案是“排队、记录或撤销这个请求的机会”，你可能有了一个[命令模式](../命令模式/)，应当让这个角色变得显式。
3. **把领域行为移到领域对象上。** 状态变化、验证和派生值属于与它们的状态相关的那个对象。[告诉而非询问](../告诉而非询问/)是一个很有用的指导。
4. **把协调集中在一个地方。** 一个应用服务或[服务层](../服务层/)方法应当从上到下读起来就是工作流。
5. **不要矫枉过正。** 内联每一个小类可能会给你留下一个[上帝对象](../上帝对象/)。保留那些代表真正概念的类，即使它们很小。

## 何时使用

短命的辅助对象有时候是正确的工具，这就是为什么值得把它们与幽灵区分开来：

- **真正的命令。** 当一个请求必须被序列化、排队、重试、审计或撤销时，一个捕获它的短命对象就是[命令模式](../命令模式/)模式，而不是一个捣蛋鬼。
- **构建器和参数对象。** 一个组装复杂值或把参数分组的临时对象是有目的的，即使它存活的时间很短。
- **框架的要求。** 有些框架要求每一个处理程序、作业或路由都有一个类。让这些类保持单薄，并委托给真正的服务。
- **你确实需要的层次之间的边界。** 一个在传输层与领域之间进行转换的微小适配器可能是值得的，如果它能让领域不受传输细节的影响。

## 何时不使用

- **当这个类只转发调用时。** 如果删除它并直接调用目标什么都不会改变，那就删除它。
- **当它从外部设置另一个对象的状态时。** 那种逻辑属于那个对象本身。
- **当每一个新功能都会添加另一个“Starter”类时。** 代码库在增长的是类，而不是概念。
- **当跟踪一个请求需要打开许多琐碎的文件时。** 可读性是捣蛋鬼的主要成本，而且它会不断累积。
- **当它是为了一种没有人使用过的灵活性而构建的时候。** 投机性的间接层应当被移除；当真正的需求出现时，你可以添加一个真正的抽象。

## 相关模式

- [中间人](../中间人/)：一个主要进行委托的长寿类；捣蛋鬼是它的短命表亲。
- [冗赘的元素](../冗赘的元素/)：一个不能物尽其用的元素的一般性异味。
- [内联类](../内联类/)和[移除中间人](../移除中间人/)：移除捣蛋鬼的重构手法。
- [命令模式](../命令模式/)：一个捕获请求的正当的短命对象；也是捣蛋鬼主要模仿的东西。
- [贫血领域模型](../贫血领域模型/)：当幽灵类从领域对象那里拿走行为时的结果。
- [上帝对象](../上帝对象/)：相反的失衡，也是过于激进地进行内联的危险。
- [夸夸其谈通用性](../夸夸其谈通用性/)：为一个从未到来的未来而添加的间接层，一个常见的成因。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。把捣蛋鬼作为一种软件开发反模式的原始描述。<https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。Middle Man、Lazy Element、Inline Class 和 Remove Middle Man。<https://refactoring.com/>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。作为对比的命令模式。
- Arthur J. Riel，*Object-Oriented Design Heuristics*，Addison-Wesley，1996 年。关于把类建模为抽象、而不是函数或过程步骤的启发式规则。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。把行为放在领域对象上，并让应用服务保持单薄。
- Martin Fowler，“Anemic Domain Model”，martinfowler.com，2003 年。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia，“Poltergeist (computer programming)”。<https://en.wikipedia.org/wiki/Poltergeist_(computer_programming)>
