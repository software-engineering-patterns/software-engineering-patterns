---
title: 告诉而非询问
slug: 告诉而非询问
category: principles
kind: principle
summary: 告诉一个对象你希望做什么，而不是把它的数据取出来、替它做决定，再把结果塞回去。
aliases:
  - TDA
tags:
  - object-oriented-design
  - encapsulation
  - responsibility-assignment
  - coupling
related:
  - 迪米特法则
  - 信息专家
  - 依恋情结
  - 贫血领域模型
  - 命令查询分离
  - 信息隐藏
  - 搬移函数
  - 好莱坞原则
---
# 告诉而非询问

## 概要

告诉而非询问（Tell, Don't Ask）是一条关于行为应当住在哪里的指导原则。与其向一个对象询问它的状态，利用这个状态做出决定，然后告诉这个对象它的新状态应当是什么，不如告诉这个对象你想要什么，让它来决定如何去做。决策移到了它所依赖的数据旁边，于是支配一个对象状态的规则只在对象内部写一次，而不是在每一个调用者中重复。

## 表述

让这个说法流行起来的 Andy Hunt 和 Dave Thomas 大致是这样表述的：你应当告诉对象去做什么，而不是询问它们的状态，替它们做出决定，然后再告诉它们去做什么。他们把其背后的对比归功于 Alec Sharp 的 *Smalltalk by Example*（1997 年）：过程式代码获取信息，然后做出决定；而面向对象的代码告诉对象去做事情。

一个实用的重新表述是：当一个调用者读取一个对象的字段，只是为了决定如何改变这同一个对象时，这个决定就应当属于这个对象的内部。

## 起源

Hunt 和 Thomas 在他们发表于 *IEEE Software* 的“Pragmatic Programmer”专栏中，在一篇题为“The Art of Enbugging”（2003 年）的文章里写到了这条原则，把它作为降低耦合、阻止缺陷扩散的几个习惯之一。他们把它与[迪米特法则](../迪米特法则/)紧密地联系在一起：两者都关乎一段代码应当对另一段代码的内部了解多少。

这个思想比它的名字更古老。它是[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))以及 Craig Larman 的[信息专家](../信息专家/)指导原则（把一项职责分配给拥有履行它所需信息的类）在实践中的结果。Steve Freeman 和 Nat Pryce 后来在 *Growing Object-Oriented Software, Guided by Tests*（2009 年）中把它作为一个核心的启发式方法，在那里，告诉其协作者去做什么的对象更容易用模拟对象进行测试，因为你可以检查它们发送的消息。

Martin Fowler 2013 年的 bliki 条目增加了一条有用的告诫。他说他自己不怎么使用这个说法，因为它会把人们推向删除每一个查询方法，他把这称为成为一个“getter 根除者”（getter eradicator）。他所看重的是背后的目标：把数据和使用数据的行为放在一起。

## 解释

看看一次“询问”式交互的形态。一个调用者从一个对象中读取两三个值，用一个 `if` 把它们组合起来，计算出一个新值，再用一个 setter 把它写回去。这种形态有三处错误。

第一，规则放错了地方。“预留数量不能超过可用库存”这条规则，是一个关于库存的事实。当它住在结账控制器中时，它也需要住在管理工具、导入作业和退货流程中。这些副本会逐渐偏离，终有一天导入作业会忘记检查。

第二，对象无法保护它自己的[不变式](https://en.wikipedia.org/wiki/Class_invariant)。如果任何人都可以把 `available` 设置为任何数字，那么“可用数量永远不为负”就只是一个希望，而不是一项保证。一个暴露 `reserve(quantity)` 方法而不是 setter 的对象，可以在每一条路径上强制执行这条规则，因为只有一条路径。

第三，调用者与表示耦合在一起。如果库存后来被拆分为“现有数量”和“已分配数量”，那么每一个读取 `available` 并对它进行算术运算的调用者都必须修改。一个只说 `reserve(3)` 的调用者则毫不在意。

一次“告诉”式交互把这一切倒转过来。调用者用领域的词汇表达意图（“为这个订单预留三件”、“应用这张优惠券”、“把这张发票标记为已付款”），而对象决定这是否被允许以及哪些东西会改变。调用者可能仍然需要一个答案，例如预留是否成功，这没有问题：对象返回的是一个结果，而不是它的内部。

告诉而非询问并不是对查询的禁令。显示一张发票的总额、渲染一份报表，或者通过网络发送数据，都会合理地读取状态。这条指导原则针对的是一种特定的模式：读取一个对象的状态，以便做出一个会改变这同一个对象的决定。这种模式就是名为[依恋情结](../依恋情结/)的代码坏味道，而通常的治疗办法是[搬移函数](../搬移函数/)。

## 示例

一家网店在顾客结账时预留库存。在“询问”版本中，由结账服务来进行思考。

```typescript
// Ask: the caller pulls state out, decides, and pushes state back in.
class StockItem {
  constructor(
    public sku: string,
    public onHand: number,
    public reserved: number,
    public discontinued: boolean,
  ) {}
}

class CheckoutService {
  reserveLine(item: StockItem, quantity: number): void {
    if (item.discontinued) {
      throw new Error(`SKU ${item.sku} is discontinued`);
    }
    const available = item.onHand - item.reserved;
    if (quantity > available) {
      throw new Error(`Only ${available} of ${item.sku} left`);
    }
    item.reserved = item.reserved + quantity;
  }
}
```

关于停产商品和可用性的规则现在住在 `CheckoutService` 中。后台的“人工预留”页面有它自己的一份副本，而上个季度有人写了一个直接设置 `reserved` 的批量导入程序。没有任何东西能阻止 `reserved` 超过 `onHand`。

在“告诉”版本中，库存条目拥有自己的规则，并以值的形式报告结果。

```typescript
type ReservationOutcome =
  | { kind: "reserved"; reservationId: string; remaining: number }
  | { kind: "insufficient"; available: number }
  | { kind: "discontinued" };

class StockItem {
  #onHand: number;
  #reservations = new Map<string, number>();

  constructor(
    readonly sku: string,
    onHand: number,
    private discontinued = false,
  ) {
    if (!Number.isInteger(onHand) || onHand < 0) {
      throw new RangeError(`onHand must be a non-negative integer, got ${onHand}`);
    }
    this.#onHand = onHand;
  }

  reserve(orderId: string, quantity: number): ReservationOutcome {
    if (this.discontinued) return { kind: "discontinued" };
    const available = this.#available();
    if (quantity > available) return { kind: "insufficient", available };

    const existing = this.#reservations.get(orderId) ?? 0;
    this.#reservations.set(orderId, existing + quantity);
    return { kind: "reserved", reservationId: `${this.sku}:${orderId}`, remaining: this.#available() };
  }

  release(orderId: string): void {
    this.#reservations.delete(orderId);
  }

  discontinue(): void {
    this.discontinued = true;
  }

  #available(): number {
    let reserved = 0;
    for (const qty of this.#reservations.values()) reserved += qty;
    return this.#onHand - reserved;
  }
}

class CheckoutService {
  reserveLine(item: StockItem, orderId: string, quantity: number): string {
    const outcome = item.reserve(orderId, quantity);
    switch (outcome.kind) {
      case "reserved":
        return outcome.reservationId;
      case "insufficient":
        throw new Error(`Only ${outcome.available} of ${item.sku} left`);
      case "discontinued":
        throw new Error(`${item.sku} is no longer sold`);
    }
  }
}

// Usage
const mug = new StockItem("MUG-BLUE-350", 5);
const checkout = new CheckoutService();
checkout.reserveLine(mug, "order-1042", 3); // "MUG-BLUE-350:order-1042"
mug.reserve("order-1043", 4); // { kind: "insufficient", available: 2 }
```

结账服务仍然在做决定，但这是一个属于结账的决定：如何把每一种结果报告给顾客。库存是否可用，现在恰好只在一个地方回答。表示也改变了（按订单进行的预留，而不是一个单一的计数器），而结账代码没有察觉，因为它从来就不知道。

## 何时使用

- 一个调用者读取一个对象的字段，然后根据它读到的东西写回同一个对象。
- 同一条业务规则（资格、限额、状态转换）出现在好几个服务或控制器中。
- 一个对象有一个无论谁改变它都必须成立的不变式，例如“余额永远不会低于透支额度”。
- 你在用实体和聚合为一个丰富的领域建模，在那里行为应当与数据待在一起。
- 一个类的测试需要大量设置另一个对象的字段，这表明这个类在替那个对象思考。

## 何时不使用

- 在系统边界上，在那里对象有意是纯数据：[数据传输对象](../数据传输对象/)、API 负载、数据库行和事件消息。
- 在读取路径中，例如视图、报表和导出，在那里全部的意义就是显示或传输状态。
- 当决策组合了来自好几个对象的数据、并且不属于其中任何一个时。把它放进一个[领域服务](../领域服务/)中，由它向每一个对象询问它需要的东西。
- 在建立于不可变值和纯函数之上的函数式设计中，在那里“先询问，再计算出一个新值”正是预期的风格，并且没有需要保护的隐藏状态。
- 当遵循它会把不相关的职责推进一个对象时，例如教一个 `Invoice` 如何把自己渲染成 PDF。

## 应用该原则

1. **寻找“获取、决定、设置”的序列。** 一个读取两个字段、进行分支、然后在同一个对象上调用一个 setter 的代码块，就是典型的目标。
2. **为意图命名。** 问一问调用者用领域的术语来说想要达成什么：`reserve`、`approve`、`cancel`、`applyDiscount`。这个名字就成为方法名。
3. **移动逻辑。** 使用[搬移函数](../搬移函数/)把决策搬进对象，然后移除或限制它曾经使用的 setter。
4. **返回结果，而不是内部。** 如果调用者需要知道发生了什么，就返回一个结果类型或一个领域事件。让字段保持私有。
5. **保留确实用于读取的查询。** 一个被收据模板使用的 `total()` 方法没有问题。只移除那些为了让别人替这个对象做决定而存在的查询。

## 误用与局限

最常见的误读是“永远不要写 getter”。这会导致对象知道如何渲染自己、序列化自己、给自己发邮件，这违反了[关注点分离](../关注点分离/)，并造成[上帝对象](../上帝对象/)。Fowler 关于 getter 根除者的警告，针对的正是这一点。

第二种误读是把这条原则应用于跨进程的边界。告诉一个远程服务去做某件事常常是对的，但你无法把每一个查询都隐藏在一条跨越网络的命令之后；有时客户端就是需要数据。

第三个局限是“告诉”可能会掩盖控制流。如果 `order.submit()` 悄悄地预留库存、对银行卡扣款并发送电子邮件，那么调用者就失去了看到这些步骤或为它们排序的能力。告诉应当委托的是关于对象自身状态的决定，而不是埋葬一整个工作流程。

最后，这条原则与[命令查询分离](../命令查询分离/)相处融洽，但它们朝着略有不同的方向拉扯。一个严格遵守 CQS 的、改变状态的方法什么也不返回，而一个“告诉”方法常常希望返回一个结果。返回一个描述命令做了什么的结果，是大多数团队都能接受的一种合理折中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 业务规则住在一个地方，紧挨着它们的数据 | 如果每一个相关的决策都被推进对象，对象可能会变得很大 |
| 对象可以在每一条路径上强制执行它们的不变式 | 照字面理解，它会产生带有展示和持久化逻辑的对象 |
| 调用者不受表示变化的影响 | 有些决策跨越多个对象，不适合放在任何一个对象中 |
| 调用点读起来是领域意图，而不是字段运算 | 可能会把工作流程藏在看似无害的方法名之后 |
| 交互很容易用模拟对象进行验证 | 模拟每一次“告诉”的测试可能会变得脆弱 |

核心矛盾在于内聚与集中之间。把决策移向数据提高了内聚，并保护了不变式，但每一次移动都会给目标对象增加职责。用“这是谁的规则？”这个问题作为决胜标准。如果这条规则关乎对象自身的状态，就告诉这个对象。如果它关乎几个对象如何协作，或者关乎状态如何展示给用户，就把它留在外面，并进行询问。

## 相关模式

- [迪米特法则](../迪米特法则/)：限制了一个调用者伸进一个对象图的深度；告诉而非询问限制的是它如何处理它所找到的东西。
- [信息专家](../信息专家/)：把一项职责分配给拥有信息的那个类的 GRASP 指导原则，它是以设计规则的形式表述的同一个思想。
- [依恋情结](../依恋情结/)：一个方法对另一个对象的数据更感兴趣的坏味道，告诉而非询问可以治愈它。
- [贫血领域模型](../贫血领域模型/)：当每一个决策都住在对象之外时所产生的反模式。
- [命令查询分离](../命令查询分离/)：把改变状态的方法与报告状态的方法分开；两者是兼容的，只是在返回值上存在一点矛盾。
- [信息隐藏](../信息隐藏/)：隐藏设计决策的更宽泛的原则，告诉而非询问在方法层面上强制执行它。
- [搬移函数](../搬移函数/)：把一个决策迁移到拥有数据的那个对象上的重构手法。
- [好莱坞原则](../好莱坞原则/)：另一种倒置，关乎谁控制调用的流程，而不是决策住在哪里。

## 参考文献与延伸阅读

- Andy Hunt 和 Dave Thomas，“The Art of Enbugging”，*IEEE Software*，2003 年。
- Martin Fowler，“TellDontAsk”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler，“GetterEradicator”，martinfowler.com。<https://martinfowler.com/bliki/GetterEradicator.html>
- Alec Sharp，*Smalltalk by Example: The Developer's Guide*，McGraw-Hill，1997 年。
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。
- Craig Larman，*Applying UML and Patterns*，第 3 版，Prentice Hall，2004 年。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。
- Martin Fowler，“AnemicDomainModel”，martinfowler.com，2003 年。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia，“Law of Demeter”。<https://en.wikipedia.org/wiki/Law_of_Demeter>
