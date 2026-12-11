---
title: 状态模式
slug: 状态模式
category: object-oriented-design
kind: pattern
summary: 让一个对象把行为委托给一个状态对象，从而在内部状态改变时改变自己的行为，使每个状态的规则集中在一起，而不是散落在各处的条件语句中。
aliases:
  - 状态对象
  - Objects for States
tags:
  - gof
  - behavioral
  - state-machines
  - polymorphism
related:
  - 策略模式
  - 有限状态机
  - 类型状态
  - 让非法状态无法表示
  - 以多态取代条件表达式
  - 重复的-switch
  - 享元模式
---
# 状态模式

## 概要

状态模式把依赖于对象当前模式的行为移到独立的状态对象中，每种模式一个，并让对象委托给当前所处的那个状态。改变模式就意味着替换状态对象，于是这个对象看起来就像在运行时改变了它的类。它是实现一个状态具有真实行为的[有限状态机](https://en.wikipedia.org/wiki/Finite-state_machine)的面向对象方式。

## 别名

状态对象（Objects for States），这是《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书给出的别名。

## 意图

允许一个对象在其内部状态改变时改变它的行为。对象看起来似乎修改了它的类。

## 问题

网店中的一个订单要经历一个生命周期：草稿、待付款、已付款、已发货、已取消。你能对它做什么，取决于它处于哪个阶段。只能向草稿中添加商品。你可以取消一个已付款的订单（并欠下一笔退款），但不能取消一个已发货的订单。只有在预期会有付款时，才能记录付款。

第一个版本保存一个状态字符串，并在每个方法中检查它：

```typescript
cancel(reason: string): void {
  if (this.status === "shipped") throw new Error("Cannot cancel a shipped order");
  if (this.status === "canceled") return;
  if (this.status === "paid") this.refundDueCents = this.paidCents;
  this.status = "canceled";
  this.cancelReason = reason;
}
```

现在把它乘以六个操作。每个方法都有自己的一串针对这五个值的 `if` 语句，而每一串的假设又略有不同。当业务增加一个“部分发货”状态时，你必须找到并更新每一串条件，而编译器无法告诉你漏掉了哪些。要读懂“已付款”的规则，就得读遍每一个方法并在脑中进行过滤。缺陷以不可能的状态转换的形式出现（一个已取消的订单被发货了），因为没有任何一个地方负责回答“从这里出发，什么是合法的？”。这就是围绕时间组织起来的[重复的 switch](../重复的-switch/) 坏味道。

## 背景与制约因素

- **行为取决于模式。** 同一个请求，根据对象当前的状态，意味着不同的事情，或者根本不合法。
- **每个状态的规则都很充实。** 每个状态都有自己的校验、副作用和允许的转换，而不仅仅是一个不同的标签。
- **状态的集合会变化。** 随着业务的演进，会出现新的状态，而每一个新状态都必须在不破坏其他状态的情况下加入。
- **转换必须受到控制。** 非法的转换应当不可能发生，或者至少要大声报错，而合法的转换应当在一个地方发生。
- **读者按状态思考。** 产品负责人这样描述系统：“当订单已付款时，你可以……”，代码应当映照这种思路。
- **太多的小类也是一种伤害。** 对于少数几个微不足道的状态来说，每个状态一个类只是繁文缛节。

## 解决方案

定义一个接口（或抽象类），声明每一个依赖于状态的操作。为每个状态编写一个类，按照该状态的要求实现这些操作。行为随状态变化的那个对象被称为上下文，它持有对当前状态对象的引用，并把每一个依赖于状态的请求转发给它。当某个状态决定上下文应当继续前进时，它会告诉上下文下一个状态是什么。

参与者包括：

- **上下文（Context）**：客户端使用的对象，例如 `Order`。它持有当前状态以及在各状态之间共享的数据，并委托依赖于状态的请求。
- **状态（State）**：依赖于状态的行为的接口，例如 `OrderState`。一个基类可以提供默认的“此处不允许”行为。
- **具体状态（Concrete states）**：`Draft`、`AwaitingPayment`、`Paid`、`Shipped`、`Canceled`。每一个都只实现在该状态下合法的操作，并触发转换。

由谁决定下一个状态是一个设计选择。让每个状态选择自己的后继（如下文所示），可以让规则保持局部化，并让增加状态变得容易，代价是状态之间要相互了解。让上下文拥有一张转换表，可以把状态图集中起来，并让各个状态互不了解，这更接近于表驱动的[有限状态机](../有限状态机/)。

在类图上，状态模式看起来与[策略模式](../策略模式/)一模一样。区别在于意图，以及由谁来驱动变化。策略由客户端挑选，在对象的生命周期中很少改变。状态对象则是一个内部细节，由上下文自己根据它自身的事件来替换，而且常常替换许多次。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> AwaitingPayment : checkout
    Draft --> Canceled : cancel
    AwaitingPayment --> Paid : recordPayment
    AwaitingPayment --> Canceled : cancel
    Paid --> Shipped : ship
    Paid --> Canceled : cancel (refund due)
    Shipped --> [*]
    Canceled --> [*]
```

每个方框都是一个具体状态类，每个箭头都是某个状态通过调用 `order.transitionTo(next)` 来实现的方法。任何没有出现在某个状态出发箭头上的方法，都会落到基类中并抛出异常。`Order` 上下文自始至终都是同一个对象；只有它私有的 `state` 引用在移动。

## 示例

基类默认让每个操作都非法，所以每个状态只列出它所允许的操作。状态不持有自己的数据，所以每种状态只需要一个共享实例就够了。

```typescript
type OrderStatus = "draft" | "awaiting-payment" | "paid" | "shipped" | "canceled";

interface LineItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

class InvalidTransition extends Error {
  constructor(readonly status: OrderStatus, readonly action: string) {
    super(`Cannot ${action} an order that is ${status}`);
    this.name = "InvalidTransition";
  }
}

abstract class OrderState {
  abstract readonly status: OrderStatus;

  addItem(_order: Order, _item: LineItem): void { this.reject("add items to"); }
  checkout(_order: Order): void { this.reject("check out"); }
  recordPayment(_order: Order, _amountCents: number): void { this.reject("pay for"); }
  ship(_order: Order, _trackingNumber: string): void { this.reject("ship"); }
  cancel(_order: Order, _reason: string): void { this.reject("cancel"); }

  protected reject(action: string): never {
    throw new InvalidTransition(this.status, action);
  }
}

class Draft extends OrderState {
  readonly status = "draft";
  addItem(order: Order, item: LineItem): void {
    if (item.quantity <= 0) throw new RangeError("Quantity must be positive");
    order.items.push(item);
  }
  checkout(order: Order): void {
    if (order.items.length === 0) throw new Error("Cannot check out an empty order");
    order.transitionTo(STATES.awaitingPayment);
  }
  cancel(order: Order, reason: string): void {
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class AwaitingPayment extends OrderState {
  readonly status = "awaiting-payment";
  recordPayment(order: Order, amountCents: number): void {
    if (amountCents !== order.totalCents) {
      throw new Error(`Expected ${order.totalCents} cents, received ${amountCents}`);
    }
    order.paidCents = amountCents;
    order.transitionTo(STATES.paid);
  }
  cancel(order: Order, reason: string): void {
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class Paid extends OrderState {
  readonly status = "paid";
  ship(order: Order, trackingNumber: string): void {
    order.trackingNumber = trackingNumber;
    order.transitionTo(STATES.shipped);
  }
  cancel(order: Order, reason: string): void {
    order.refundDueCents = order.paidCents;
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class Shipped extends OrderState {
  readonly status = "shipped";
  // Every operation is rejected; returns are a separate process.
}

class Canceled extends OrderState {
  readonly status = "canceled";
  cancel(): void {
    // Canceling twice is harmless; make it idempotent.
  }
}

const STATES = {
  draft: new Draft(),
  awaitingPayment: new AwaitingPayment(),
  paid: new Paid(),
  shipped: new Shipped(),
  canceled: new Canceled(),
} as const;
```

上下文转发每一个依赖于状态的调用，并记录每一次转换：

```typescript
class Order {
  private state: OrderState = STATES.draft;
  readonly items: LineItem[] = [];
  readonly history: string[] = [];
  paidCents = 0;
  refundDueCents = 0;
  trackingNumber?: string;
  cancelReason?: string;

  constructor(readonly id: string) {}

  get status(): OrderStatus {
    return this.state.status;
  }

  get totalCents(): number {
    return this.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
  }

  addItem(item: LineItem): void { this.state.addItem(this, item); }
  checkout(): void { this.state.checkout(this); }
  recordPayment(amountCents: number): void { this.state.recordPayment(this, amountCents); }
  ship(trackingNumber: string): void { this.state.ship(this, trackingNumber); }
  cancel(reason: string): void { this.state.cancel(this, reason); }

  /** For state objects only. */
  transitionTo(next: OrderState): void {
    this.history.push(`${this.state.status} -> ${next.status}`);
    this.state = next;
  }
}

const order = new Order("ord-1042");
order.addItem({ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 });
order.checkout();
order.recordPayment(4_999);
order.ship("1Z999AA10123456784");

try {
  order.cancel("customer changed their mind");
} catch (error) {
  if (error instanceof InvalidTransition) console.log(error.message);
  // "Cannot cancel an order that is shipped"
}

console.log(order.status);  // "shipped"
console.log(order.history); // ["draft -> awaiting-payment", "awaiting-payment -> paid", "paid -> shipped"]
```

要读到已付款订单的所有规则，你只需打开一个类。要增加一个“部分发货”状态，你只需编写一个新类，并修改通向它的那一两个状态。其他东西都不动。

当状态除了“哪些转换是合法的”之外没有任何行为时，一张数据驱动的表是更轻量的工具，值得知道这条界线在哪里：

```typescript
type OrderEvent = "checkout" | "pay" | "ship" | "cancel";

const transitions: Record<OrderStatus, Partial<Record<OrderEvent, OrderStatus>>> = {
  draft: { checkout: "awaiting-payment", cancel: "canceled" },
  "awaiting-payment": { pay: "paid", cancel: "canceled" },
  paid: { ship: "shipped", cancel: "canceled" },
  shipped: {},
  canceled: {},
};

function next(status: OrderStatus, event: OrderEvent): OrderStatus {
  const target = transitions[status][event];
  if (!target) throw new Error(`${event} is not allowed when ${status}`);
  return target;
}
```

这张表在一屏之内展示了整个状态图。一旦每个状态都需要自己的校验和副作用，比如 `Paid.cancel` 中的退款，状态模式就有了用武之地。

## 何时使用

- 一个对象的行为取决于它的模式，而你在许多方法中都发现了针对同一个状态字段的条件判断。
- 每个状态都有有意义的、各不相同的行为：不同的校验、不同的副作用、不同的合法操作。
- 这个生命周期很可能会增加新的状态，而你希望在增加它们时不必编辑每一个方法。
- 你需要为每个状态清晰地、可评审地回答“从这里出发会发生什么？”，例如在订单、支付、文档审批或连接处理中。
- 协议处理器和解析器，其中下一个输入的含义取决于之前的内容。
- 游戏角色和用户界面工具，它们的控制方式在跳跃、拖动或编辑时表现不同。

## 何时不使用

- 只有两三个状态，而且差异微不足道。一个状态字段加上一个小小的 `switch` 更容易阅读。
- 状态之间的区别仅在于哪些转换是合法的。一张转换表或一个[有限状态机](../有限状态机/)库可以让状态图在一个地方保持可见。
- 选择并保持行为的是调用者，而不是对象本身。那是[策略模式](../策略模式/)。
- 你可以改为在编译时就让非法状态成为不可能。借助[类型状态](../类型状态/)或[让非法状态无法表示](../让非法状态无法表示/)，一个 `ShippedOrder` 根本就没有 `cancel` 方法，这样的错误永远不会通过编译。
- 这个生命周期会被持久化，并由许多服务来处理。应把它建模为显式的状态数据加上事件；把它分散到每个服务的内存对象中，会招致分歧。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一个状态的所有规则都集中在一个类中 | 一个操作的行为分散在许多类中 |
| 增加一个状态很少会触及已有的状态 | 类的数量随着状态的数量增长 |
| 非法操作会以一致的方式大声失败 | 具体状态常常需要访问上下文的内部，这会扩大上下文的接口 |
| 转换是显式的，易于记录或审计 | 当状态自行选择后继时，整个状态图在任何一个地方都看不到 |
| 消除了针对状态字段的大型条件语句 | 持久化和恢复状态对象，需要一个与状态值之间的相互映射 |

核心矛盾在于按状态组织代码与按操作组织代码之间。条件语句把关于 `cancel` 的一切都归拢到一个方法中；状态模式则把关于 `Paid` 的一切都归拢到一个类中。两者都不是免费的。按照变化到来的方向选择组织的轴线：如果业务不断增加状态，就按状态组织；如果业务不断增加每个状态都必须应对的操作，那么条件语句或一张表的伤害可能更小。

## 实现要点

- **共享无状态的状态对象。** 如果状态不持有每个订单各自的数据，那么每种状态的一个实例就可以服务于所有上下文，这就是[享元模式](../享元模式/)的思想。如果某个状态需要自己的数据（重试次数、计时器），就在每次转换时创建一个新实例。
- **让 `transitionTo` 保持狭窄。** TypeScript 没有友元类，所以公开方法很常见。在文档中把它标注为内部方法，或者传给状态一个小小的回调，而不是整个上下文。
- **持久化状态值，而不是对象。** 把 `order.status` 存入数据库，加载时借助一张查找表把它映射回一个状态实例。用 `Record<OrderStatus, OrderState>` 让这个映射成为穷尽的，这样就不会遗忘新增的状态。
- **把进入动作和退出动作放在一个地方。** 如果每次进入 `Paid` 都必须发送收据，就增加由 `transitionTo` 调用的 `onEnter` 和 `onExit` 钩子，而不是在每一个前驱状态中重复这个调用。
- **记录转换。** 一份转换历史，就像上面的 `history` 那样，成本很低，而在处理客服工单时价值无比。
- **警惕状态爆炸。** 如果有两个独立的方面在变化（支付和履约），为每一种组合各写一个状态类，数量会迅速倍增。把它拆成两个状态机，或者使用层次化的状态图。
- **按状态进行测试。** 让上下文处于某个给定的状态，尝试每一个操作，并对结果或拒绝进行断言。一个针对转换图的表驱动测试能以很低的成本捕捉回归问题。
- **通过重构抵达。** [以多态取代条件表达式](../以多态取代条件表达式/)是从状态检查一步步走向状态类的途径。

## 已知应用

- 《设计模式》一书中的引例是一个 TCP 连接，它的 `open`、`close` 和 `acknowledge` 请求在已建立、监听和已关闭状态下表现各不相同。
- 绘图编辑器把当前活动的工具（选择、创建形状、文本）建模为解释鼠标事件的当前状态；那本书为此引用了 HotDraw 和 Unidraw 框架。
- 游戏引擎通常把角色和 AI 的行为建模为状态对象，正如 Robert Nystrom 在 *Game Programming Patterns* 中所描述的那样。
- 面向 JavaScript 的 XState 和面向 Java 的 Spring Statemachine 等状态图库，实现了这个模式的表驱动和层次化的近亲。

## 相关模式

- [策略模式](../策略模式/)：结构相同，但行为由客户端选择，而且很少改变；在状态模式中，对象随着自身状态的变化而改变自己的行为。
- [有限状态机](../有限状态机/)：底层的模型；状态模式是它的一种实现，最适合状态具有丰富行为的情况。
- [类型状态](../类型状态/)：把状态编码进类型中，使非法操作无法通过编译，而不是在运行时失败。
- [让非法状态无法表示](../让非法状态无法表示/)：把每个状态的数据建模为它自己的类型，其背后的设计原则。
- [以多态取代条件表达式](../以多态取代条件表达式/)：把状态条件判断变成状态类的重构手法。
- [重复的 switch](../重复的-switch/)：最常预示着缺少了状态模式的坏味道。
- [享元模式](../享元模式/)：无状态的状态对象在许多上下文之间共享的方式。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。状态模式最初的目录条目。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。用状态模式构建了一台口香糖售卖机。
- Robert Nystrom，*Game Programming Patterns*，Genever Benning，2014 年，“State”。<https://gameprogrammingpatterns.com/state.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Replace Conditional with Polymorphism”。<https://martinfowler.com/books/refactoring.html>
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。比较了用嵌套 switch、转换表和状态模式实现有限状态机的方法。
- David Harel，“Statecharts: A Visual Formalism for Complex Systems”，*Science of Computer Programming*，1987 年。层次化状态机的起源。
- Refactoring.Guru，“State”。<https://refactoring.guru/design-patterns/state>
- Wikipedia，“State pattern”。<https://en.wikipedia.org/wiki/State_pattern>
