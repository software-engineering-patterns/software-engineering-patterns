---
title: 多态
slug: 多态
category: grasp
kind: pattern
summary: 当行为因类型而异时，让每一种类型各自实现一个共享的操作，而不是用条件判断来测试类型。
aliases: []
tags:
  - grasp
  - polymorphism
  - responsibility-assignment
  - conditionals
related:
  - 策略模式
  - 状态模式
  - 受保护变化
  - 以多态取代条件表达式
  - 重复的-switch
  - 开闭原则
  - 代数数据类型
  - 里氏替换原则
---
# 多态

## 概要

多态作为一条 GRASP（General Responsibility Assignment Software Patterns，通用职责分配软件模式）原则，告诉你当行为因类型而异时，它应当住在哪里：住在类型自身之上，位于它们都实现的同一个操作背后。与其让代码去问“这是哪一种东西？”然后进行分支，不如让每一种东西为自己作答。于是，增加一种新的东西，意味着增加一个新的类型，而不是四处搜寻每一个知道旧清单的 `switch`。

## 意图

通过使用具有相同签名的操作，把变化的行为分配给行为因之而变化的那些类型，从而处理因类型而异的各种备选方案，并创建可插拔的组件。于是，调用者依赖于共享的操作，而从不依赖于类型的清单。

Larman 从语言特性那里借来了这个名字，这可能会引起混淆。本条目讨论的是一个设计决策（把因类型而异的行为放在哪里），而编程语言意义上的[多态](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))，则是让这个决策得以运作的机制。

## 问题

一家网店销售三种商品：从仓库发货的实物商品、数字下载内容，以及通过电子邮件发送的礼品卡。履约代码起初只处理实物商品，每增加一种新商品，都会加上一次类型检查：

```typescript
function fulfill(line: OrderLine) {
  if (line.kind === "physical") warehouse.reserve(line.sku, line.quantity);
  else if (line.kind === "digital") licenses.issue(line.sku, line.customerId);
  else if (line.kind === "giftCard") giftCards.issue(line.amountCents, line.recipientEmail!);
}

function isReturnable(line: OrderLine, deliveredDaysAgo: number) {
  if (line.kind === "physical") return deliveredDaysAgo <= 30;
  if (line.kind === "digital") return false;
  if (line.kind === "giftCard") return false;
}

function shippingWeightGrams(line: OrderLine) {
  return line.kind === "physical" ? line.weightGrams! * line.quantity : 0;
}
```

同样的类型测试出现在履约、退货、运费、税费和确认邮件中：这就是[重复的 switch](../重复的-switch/) 坏味道。`OrderLine` 有一些只对某一种商品才有意义的可选字段（`weightGrams`、`recipientEmail`），并用对编译器撒谎的非空断言加以防护。当业务方增加订阅商品时，有人更新了五个 switch 中的四个。第五个在 `isReturnable` 中悄无声息地返回了 `undefined`，它是假值，直到有顾客投诉才有人注意到。

## 背景与制约因素

- **行为确实因种类而异。** 寄送、退货和履约一张礼品卡，并不是某个参数的不同取值；它们是不同的流程。
- **新的种类不断到来。** 订阅、套装和租赁都已在路线图上。
- **条件判断会把知识分散开来。** 每一个 `if (kind === ...)` 都是种类清单的一份副本，而副本会逐渐偏离。
- **特定于种类的数据随之而来。** 每一个种类都有其他种类所没有的字段。把它们全都放在同一个形态上，会招致无效的组合。
- **新的操作也会到来。** 如果操作比类型变化得更频繁，那么把操作放在类型上，就意味着每增加一个新操作都要编辑每一个类型。

## 解决方案

在一个接口或抽象类中把操作定义一次，并让每一个类型实现它。需要这个行为的代码，在它手头的任何对象上调用这个操作。Larman 的规则是：当相关的备选方案或行为因类型（类）而异时，使用多态操作，把这个行为的职责分配给行为因之而变化的那些类型。他还告诫人们，不要测试一个对象的类型，并根据类型使用条件逻辑来执行不同的备选方案。

参与者包括：

- **共享类型**（这里是 `OrderLine`），声明 `fulfill`、`isReturnable` 和 `shippingWeightGrams` 等操作。
- **变体类型**（这里是 `PhysicalLine`、`DigitalLine`、`GiftCardLine`），每一个只携带它自己的数据，并实现每一个操作。
- **客户端**（这里是履约、退货和运费代码），它们遍历明细行并调用操作，而不检查它们的种类。

多态与[信息专家](../信息专家/)密切相关：每一个变体都是关于自己如何被履约的专家。它也是[受保护变化](../受保护变化/)背后最常见的机制，因为接口是一个稳定点，保护客户端不受变化的影响。

## 结构

```mermaid
classDiagram
    class OrderLine {
        <<interface>>
        +sku: string
        +priceCents() number
        +shippingWeightGrams() number
        +isReturnable(deliveredDaysAgo) boolean
        +fulfill(services) Promise~string~
    }
    class PhysicalLine
    class DigitalLine
    class GiftCardLine
    OrderLine <|.. PhysicalLine
    OrderLine <|.. DigitalLine
    OrderLine <|.. GiftCardLine
    class Order {
        -lines: OrderLine[]
        +fulfill(services) Promise~string[]~
        +shippingWeightGrams() number
    }
    Order o--> OrderLine
```

`Order` 持有一个 `OrderLine` 值的列表，并请求每一个做好它自己的那一部分。它从不提及任何具体的明细行类型。增加 `SubscriptionLine` 意味着编写一个实现该接口的类；`Order` 和其他每一个客户端都保持原样。

## 示例

```typescript
interface FulfillmentServices {
  reserveStock(sku: string, quantity: number): Promise<string>;
  issueLicense(sku: string, customerId: string): Promise<string>;
  issueGiftCard(amountCents: number, recipientEmail: string): Promise<string>;
}

interface OrderLine {
  readonly sku: string;
  priceCents(): number;
  shippingWeightGrams(): number;
  isReturnable(deliveredDaysAgo: number): boolean;
  fulfill(services: FulfillmentServices): Promise<string>;
}

class PhysicalLine implements OrderLine {
  constructor(
    readonly sku: string,
    private readonly quantity: number,
    private readonly unitPriceCents: number,
    private readonly unitWeightGrams: number,
  ) {}

  priceCents() { return this.unitPriceCents * this.quantity; }
  shippingWeightGrams() { return this.unitWeightGrams * this.quantity; }
  isReturnable(deliveredDaysAgo: number) { return deliveredDaysAgo <= 30; }
  fulfill(s: FulfillmentServices) { return s.reserveStock(this.sku, this.quantity); }
}

class DigitalLine implements OrderLine {
  constructor(readonly sku: string, private readonly customerId: string, private readonly price: number) {}

  priceCents() { return this.price; }
  shippingWeightGrams() { return 0; }
  isReturnable() { return false; } // license keys cannot be taken back
  fulfill(s: FulfillmentServices) { return s.issueLicense(this.sku, this.customerId); }
}

class GiftCardLine implements OrderLine {
  readonly sku = "GIFT-CARD";
  constructor(private readonly amountCents: number, private readonly recipientEmail: string) {
    if (amountCents < 1_000 || amountCents > 50_000) throw new Error("gift cards are 10 to 500 dollars");
  }

  priceCents() { return this.amountCents; }
  shippingWeightGrams() { return 0; }
  isReturnable() { return false; }
  fulfill(s: FulfillmentServices) { return s.issueGiftCard(this.amountCents, this.recipientEmail); }
}
```

客户端代码中不再有任何类型测试：

```typescript
class Order {
  constructor(readonly id: string, private readonly lines: readonly OrderLine[]) {}

  totalCents() { return this.lines.reduce((sum, l) => sum + l.priceCents(), 0); }
  shippingWeightGrams() { return this.lines.reduce((sum, l) => sum + l.shippingWeightGrams(), 0); }
  needsShipping() { return this.shippingWeightGrams() > 0; }
  returnableLines(deliveredDaysAgo: number) { return this.lines.filter((l) => l.isReturnable(deliveredDaysAgo)); }
  fulfill(services: FulfillmentServices) { return Promise.all(this.lines.map((l) => l.fulfill(services))); }
}

const order = new Order("ord_2207", [
  new PhysicalLine("TENT-2P", 1, 18_900, 2_400),
  new DigitalLine("TRAIL-MAPS-PRO", "cus_88", 1_299),
  new GiftCardLine(5_000, "sam@example.com"),
]);

console.log(order.totalCents());          // 25199
console.log(order.needsShipping());       // true
console.log(order.returnableLines(12).map((l) => l.sku)); // ["TENT-2P"]
```

现在编译器保护着你。增加 `SubscriptionLine implements OrderLine` 却忘了 `isReturnable`，构建就会失败。与原来的 `if` 链相比，在那里缺失的分支照样能编译，并返回 `undefined`。

### 函数式的替代方案

TypeScript 还支持另一种风格：带有穷尽 `switch` 语句的可辨识联合（一种[标签联合](https://en.wikipedia.org/wiki/Tagged_union)）。它不是 GRASP 中的多态，但它从另一面解决了同样的问题，你应当知道何时优先使用它：

```typescript
type Line =
  | { kind: "physical"; sku: string; quantity: number; unitPriceCents: number; unitWeightGrams: number }
  | { kind: "digital"; sku: string; customerId: string; priceCents: number }
  | { kind: "giftCard"; amountCents: number; recipientEmail: string };

function weightGrams(line: Line): number {
  switch (line.kind) {
    case "physical": return line.unitWeightGrams * line.quantity;
    case "digital":
    case "giftCard": return 0;
    default: { const unreachable: never = line; return unreachable; }
  }
}
```

有了 `never` 检查，增加一个变体会让每一个不完整的 `switch` 都无法编译，于是偏离的问题就消失了。这两种风格沿着[表达式问题](https://en.wikipedia.org/wiki/Expression_problem)进行权衡：类让新类型变得廉价，让新操作变得昂贵；联合让新操作变得廉价，让新类型变得昂贵。

## 何时使用

- 同样的类型测试（`kind`、`type`、`instanceof`）出现在好几个函数中：这是经典的信号。
- 新变体的增加比新操作更频繁。
- 每一个变体都有它自己的、对其他变体毫无意义的数据。
- 你想要一个插入点，让其他团队或第三方无需编辑你的代码就能增加变体。
- 你在把好几个外部系统（税务引擎、支付服务商、承运商）包装在一个接口之后，就像 Larman 为不同的税额计算器使用适配器那样。

## 何时不使用

- 新操作的增加比新变体更频繁，而变体是一个由你拥有的封闭集合。带有穷尽 switch 的可辨识联合、[代数数据类型](../代数数据类型/)或者[访问者模式](../访问者模式/)往往更简单。
- 只有两个变体，只有一个地方区分它们。一个单独的条件判断比一个接口层次结构更清晰。
- 变化在于运行时选择的算法，而不在于对象的种类。那是[策略模式](../策略模式/)。
- 变化取决于对象不断变化的内部状态，而不是它的类型。那是[状态模式](../状态模式/)。
- 这些“类型”只是没有行为差异的数据，例如用于报表的类别。使用一个字段，而不是一个类层次结构。
- 子类将不得不拒绝继承来的操作（抛出“不支持”）。这违反了[里氏替换原则](../里氏替换原则/)，并表明共享的接口是错误的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了重复的类型测试；每个变体的行为都住在一个类中 | 增加一个新操作意味着要编辑每一个变体 |
| 增加新变体无需修改客户端 | 一个操作的逻辑分散在好几个文件中 |
| 特定于变体的数据只住在它的变体上 | 深层的继承层次结构会变得僵化；优先使用接口和组合 |
| 编译器强制每一个变体都实现每一个操作 | 行为可能更难找到：“转到定义”会落在接口上 |
| 天然适合插件和通往外部系统的适配器 | 变体可能会吸纳它们不应了解的依赖（服务、客户端） |

核心矛盾在于表达式问题。多态按变体组织代码：关于礼品卡的一切都在 `GiftCardLine` 中。条件判断和联合按操作组织代码：关于重量的一切都在 `weightGrams` 中。没有哪一种是普遍更好的。当种类的集合是开放的或者在增长、并且每一个种类都很丰富时，选择多态；当集合是封闭的、而操作不断被加入时，选择联合。

## 实现要点

- **优先使用接口，而不是基类。** 接口约束行为而不共享实现，所以变体之间保持独立。只在有真正共享的代码时才使用抽象类。
- **把服务传进来，而不是保存它们。** 在示例中，`fulfill` 接收 `FulfillmentServices`，而不是让每一个明细行都持有一个仓库客户端。这让领域对象不受基础设施的牵绊，并且容易构造。
- **在一个地方创建变体。** 总有某个地方要把原始数据（一行数据库记录、一个 JSON 负载）变成正确的类。把这种映射放在一个工厂中，使它成为唯一剩下的类型测试。
- **避免“不适用”的方法。** 如果一半的变体对某个操作返回 `0` 或 `false`，那就问一问它是应当放在共享接口上，还是放在一个更窄的接口上，这正是[接口隔离原则](../接口隔离原则/)所说的。
- **不要过度泛化。** Larman 告诫人们，不要为臆测出来的变化用多态来“面向未来”。在变化是真实的或者显然可能发生时，再引入它。
- **通过重构达到这一设计。** [以多态取代条件表达式](../以多态取代条件表达式/)是从类型 switch 走向这种设计的安全的、循序渐进的路线。

## 已知应用

- 集合库：Java 的 `List` 接口及其 `ArrayList` 和 `LinkedList`，客户端调用 `get` 和 `add`，而不需要知道其内部表示。
- 文档对象模型的 `Node` 层次结构，其中元素、文本节点和注释共享 `cloneNode` 等操作。
- 位于 Java 数据库连接（JDBC）等标准接口之后的数据库驱动程序，每一家供应商都实现同样的 `Connection` 和 `Statement` 操作。
- Larman 的销售点案例研究，它把好几个第三方税额计算器隐藏在一个适配器接口之后。

## 相关模式

- [策略模式](../策略模式/)：使用多态来替换由客户端选择的算法；GRASP 中的多态关注的则是随对象自身种类而变化的行为。
- [状态模式](../状态模式/)：对随着对象状态的改变而变化的行为使用多态。
- [受保护变化](../受保护变化/)：更宽泛的目标；多态接口是保护客户端不受变化影响的最常见方式。
- [以多态取代条件表达式](../以多态取代条件表达式/)：引入这个模式的重构手法。
- [重复的 switch](../重复的-switch/)：呼唤它的代码坏味道。
- [开闭原则](../开闭原则/)：多态让客户端对修改保持封闭，同时对新变体保持开放。
- [代数数据类型](../代数数据类型/)：函数式的对应物，按操作而不是按变体来组织。
- [里氏替换原则](../里氏替换原则/)：要让多态安全，每一个变体都必须遵守的规则。

## 参考文献与延伸阅读

- Craig Larman，*Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*，第 3 版，Prentice Hall，2004 年。GRASP 多态原则，附有税额计算器适配器的例子。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。“Replace Conditional with Polymorphism”以及“Repeated Switches”坏味道。<https://martinfowler.com/books/refactoring.html>
- Luca Cardelli 和 Peter Wegner，“On Understanding Types, Data Abstraction, and Polymorphism”，*ACM Computing Surveys*，第 17 卷第 4 期，1985 年。关于多态种类的经典分类。<https://doi.org/10.1145/6041.6042>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。策略、状态和访问者都建立在多态之上。
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。动态绑定与开闭原则。
- Barbara Liskov 和 Jeannette Wing，“A Behavioral Notion of Subtyping”，*ACM Transactions on Programming Languages and Systems*，1994 年。
- TypeScript 手册，“Narrowing”，讲解了可辨识联合以及使用 `never` 进行的穷尽性检查。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia，“Polymorphism (computer science)”。<https://en.wikipedia.org/wiki/Polymorphism_(computer_science)>
- Wikipedia，“GRASP (object-oriented design)”。<https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
