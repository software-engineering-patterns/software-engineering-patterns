---
title: 信息专家
slug: 信息专家
category: grasp
kind: pattern
summary: 把一项职责交给已经持有履行这项职责所需信息的那个类。
aliases:
  - 专家
  - Expert
tags:
  - grasp
  - responsibility-assignment
  - encapsulation
  - object-oriented-design
related:
  - 创建者
  - 低耦合
  - 高内聚
  - 告诉而非询问
  - 依恋情结
  - 贫血领域模型
  - 纯虚构
  - 迪米特法则
---
# 信息专家

## 概要

信息专家是 GRASP（General Responsibility Assignment Software Patterns，通用职责分配软件模式）原则中最基本的一条：当你需要决定哪个类应当做某件事时，把这项工作交给拥有做这件事所需信息的那个类。行为移到数据所在的地方，于是对象计算它们自己的总额，检查它们自己的规则，回答关于它们自己的问题，而不是被外部代码拆得七零八落。

## 别名

专家（Expert）。为 GRASP 命名并将其编目的 Craig Larman 两个名字都用。他把这个思想与 Peter Coad 所说的“自己动手”（Do It Myself）策略联系起来：软件对象去做那些在现实世界中会施加于它所代表的无生命事物的事情。一张纸质收据无法自己把金额加起来，但一个 `Receipt` 对象可以。

## 意图

把每一项职责分配给拥有履行它所需的最多信息的那个类，使知识和依赖于它的行为待在一起。其结果应当是一些更容易理解、让自己的数据保持[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))、并且在一条规则变化时只需在一个地方修改的对象。

## 问题

你在为一家网店构建订单服务。一个订单有若干明细行，每一行引用一个商品和一个数量，有些行还带有促销折扣。产品、市场和财务部门都需要订单总额：结账页面显示它，发票打印它，欺诈检查把它与一个阈值进行比较。

第一个版本把算术运算放在了一个服务里，因为请求是从那里进来的：

```typescript
class CheckoutService {
  totalCents(order: OrderRecord): number {
    let total = 0;
    for (const line of order.lines) {
      const unit = line.product.priceCents;
      const discounted = line.discountPercent ? unit * (1 - line.discountPercent / 100) : unit;
      total += Math.round(discounted) * line.quantity;
    }
    return total;
  }
}
```

一个月后，发票生成器有了自己的一份那个循环的副本，欺诈检查则有了第三份，而且忘了折扣。当财务部门要求按行而不是按单价进行舍入时，有人修复了三份副本中的两份。`OrderRecord` 是一包公开字段，所以每一个调用者都在 `order.lines[i].product.priceCents` 里翻找，把自己与三个类的形态耦合在一起。订单的任何部分都无法保护它自己的规则。这正是信息专家所要处理的情形：一项职责被分配给了恰好需要它的那一方，而不是分配给了知道得足够多、能够完成它的那一方。

## 背景与制约因素

- **每一项职责都必须有人承担。** 设计中的每一个“知道这个”或“做这个”，最终都会落在某个类上。选得不好，逻辑就会四处散落；选得好，该去哪里找就一目了然。
- **数据和针对它的规则会一起变化。** 一条关于折扣的规则会在折扣数据变化时变化。把它们分开，意味着每一次改动都要触及两个地方。
- **调用者想要的是答案，而不是原始数据。** 发票想要一个总额。让它根据字段自己计算，会把它与订单的内部结构耦合在一起。
- **信息常常分散在好几个对象中。** 订单知道它的明细行，每一行知道自己的数量和价格，而商品知道自己的标价。没有一个类掌握所有的信息。
- **有些职责会引入数据所有者不应承担的关注点。** 把订单保存到数据库中会使用订单的数据，但把 SQL 放进 `Order`，就把持久化与业务规则混在了一起。

## 解决方案

首先清楚地陈述这项职责（“计算订单总额”、“决定这个预订是否可以取消”）。然后问一问履行它需要哪些信息，并寻找持有这些信息的类。优先选择你已有的[领域模型](https://en.wikipedia.org/wiki/Domain_model)中的类，因为它们映照着人们谈论问题的方式，让设计易于浏览。

当信息分散在好几个对象中时，这项职责就会在它们之间拆分，由它们作为相互协作的部分专家来承担。每一个都做它所知道的那一部分，并把其余部分委托出去：

- **整体**（这里是 `Order`）通过询问它的各个部分来回答整体的问题。
- **部分**（这里是 `OrderLine`）回答问题中与它们相关的那一部分。
- **更深层的部分**（这里是 `Product`）提供只有它们才掌握的事实，例如标价。

这个模式是一种启发式方法，而不是一条定律。Larman 把它作为第一个应当尝试的原则，而其他 GRASP 原则则对它起着制衡作用。如果遵循信息专家会让一个类的内聚性降低，或者把它与基础设施绑在一起，那么[高内聚](../高内聚/)和[低耦合](../低耦合/)胜出，你应当引入一个[纯虚构](../纯虚构/)来代替。

## 结构

```mermaid
classDiagram
    class Order {
        -lines: OrderLine[]
        +subtotalCents() number
        +totalCents() number
        +canBeCanceled(now) boolean
    }
    class OrderLine {
        -product: Product
        -quantity: number
        -discountPercent: number
        +lineTotalCents() number
    }
    class Product {
        -sku: string
        -priceCents: number
        +unitPriceCents() number
    }
    Order "1" *-- "1..*" OrderLine : contains
    OrderLine --> "1" Product : refers to
```

向一个 `Order` 询问它的总额，会引发一条委托链。订单把各行的总额加起来，因为它是唯一知道所有明细行的对象。每一行计算自己的总额，因为它知道数量和折扣。每一个商品返回自己的单价，因为它持有价格。没有任何外部的类需要知道折扣的存在，或者舍入是如何进行的。

## 示例

这个示例重建了订单总额，并增加了第二项职责，即一条取消规则，以表明信息专家既适用于算术运算，也适用于决策。

```typescript
type OrderStatus = "placed" | "paid" | "shipped" | "delivered" | "canceled";

class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    private readonly priceCents: number,
  ) {}

  unitPriceCents(): number {
    return this.priceCents;
  }
}

class OrderLine {
  constructor(
    readonly product: Product,
    readonly quantity: number,
    private readonly discountPercent = 0,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("quantity must be a positive integer");
    if (discountPercent < 0 || discountPercent > 100) throw new Error("discount must be between 0 and 100");
  }

  // Expert: the line knows quantity, discount, and which product it refers to.
  lineTotalCents(): number {
    const unit = this.product.unitPriceCents();
    const discountedUnit = Math.round(unit * (1 - this.discountPercent / 100));
    return discountedUnit * this.quantity;
  }
}

class Order {
  private status: OrderStatus = "placed";
  private readonly lines: OrderLine[] = [];

  constructor(readonly id: string, private readonly placedAt: Date) {}

  addLine(line: OrderLine): void {
    if (this.status !== "placed") throw new Error(`cannot change order in status ${this.status}`);
    this.lines.push(line);
  }

  markPaid(): void {
    this.status = "paid";
  }

  // Expert: only the order knows all of its lines.
  subtotalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.lineTotalCents(), 0);
  }

  totalCents(shippingCents: number): number {
    return this.subtotalCents() + shippingCents;
  }

  // Expert for a decision: the order knows its status and when it was placed.
  canBeCanceled(now: Date): boolean {
    const hoursSincePlaced = (now.getTime() - this.placedAt.getTime()) / 3_600_000;
    return (this.status === "placed" || this.status === "paid") && hoursSincePlaced < 24;
  }

  cancel(now: Date): void {
    if (!this.canBeCanceled(now)) throw new Error(`order ${this.id} can no longer be canceled`);
    this.status = "canceled";
  }
}
```

调用者现在请求的是答案，而不是自己去拼凑答案：

```typescript
const kettle = new Product("KETTLE-01", "Electric kettle", 4_999);
const mugs = new Product("MUG-SET-4", "Mug set (4)", 2_400);

const order = new Order("ord_1042", new Date("2026-03-02T09:15:00Z"));
order.addLine(new OrderLine(kettle, 1));
order.addLine(new OrderLine(mugs, 2, 25)); // 25% promotional discount
order.markPaid();

console.log(order.subtotalCents()); // 4999 + 2 * 1800 = 8599
console.log(order.totalCents(599)); // 9198

const now = new Date("2026-03-02T20:00:00Z");
if (order.canBeCanceled(now)) order.cancel(now);
```

结账页面、发票和欺诈检查都调用 `order.subtotalCents()`。当财务部门修改舍入规则时，你编辑 `OrderLine.lineTotalCents`，每一个使用者都会随之更新。这条规则的单元测试构造一个 `OrderLine` 并对一个数字进行断言，看不到任何服务、数据库或模拟对象。

注意信息专家没有告诉你去做的事情。持久化订单会使用它的全部数据，所以天真的解读会把 `save()` 放在 `Order` 上。那会把数据库代码拖进领域类中，所以持久化交给了一个[仓储](../仓储/)，一个唯一工作就是存储的纯虚构：

```typescript
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
```

## 何时使用

- 你在决定一个新方法应当放在哪里，而有一个类显然拥有它所读取的数据。
- 同一个计算或检查出现在好几个服务中，每一个都伸手去拿另一个对象的字段：这是[依恋情结](../依恋情结/)的迹象。
- 一个领域对象只有 getter 和 setter，而服务持有所有的逻辑，这就是信息专家所要对抗的[贫血领域模型](../贫血领域模型/)。
- 调用者沿着像 `order.lines[0].product.priceCents` 这样的长链行走，违反了[迪米特法则](../迪米特法则/)。
- 你希望规则无需基础设施就能进行单元测试，方法是把它们放在持有数据的普通对象上。
- 你在用 CRC 卡片或交互图勾画一个设计，需要为“谁来做这件事？”给出一个最初的、站得住脚的答案。

## 何时不使用

- 这项职责需要基础设施：持久化、网络调用、日志记录或用户界面渲染。把它放进一个纯虚构，例如仓储、网关或展示器中，让领域类保持干净。
- 遵循信息专家会把互不相关的工作堆到一个类上，直到它变成一个[上帝对象](../上帝对象/)。持有最多数据的类，并不自动就是对这些数据的每一种用途的正确归宿。
- 这些数据是一个跨越边界的普通传输记录（一个 API 负载、一条消息、一行数据库记录）。它们是有意不带行为的；先把它们映射为领域对象。
- 这个行为组合了来自几个互不相关的聚合的信息，并不属于其中任何一个，例如一份跨账户的报表。一个专门的服务或查询对象更清晰。
- 规则因策略而异，而不是因对象自身的数据而异，例如因租户而不同的定价。信息专家仍然适用，但专家是一个单独的策略对象，常常是一个[策略模式](../策略模式/)对象。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 行为位于它所使用的数据旁边，所以每一条规则都有一个显而易见的归宿 | 盲目地遵循它，可能会让一个核心领域类变得臃肿 |
| 保持了封装；调用者依赖的是问题，而不是字段 | 如果不小心，可能会把基础设施的关注点拉进领域类 |
| 更少的重复计算，更少的不一致的规则副本 | 有些职责跨越好几个对象，无论如何都需要一个负责协调的归宿 |
| 类很容易用普通的值单独进行测试 | 初次接触代码的开发者可能会期望逻辑在服务中，因而找错地方 |
| 天然地支持[告诉而非询问](../告诉而非询问/)和迪米特法则 | 部分专家会形成委托链，在调试器中可能更难追踪 |

核心矛盾在于让数据和行为待在一起，与让每个类保持专注之间。信息专家把行为拉向数据；当那个行为与类的核心目的属于不同的种类（存储、展示、集成）时，高内聚就会把它推回去。大多数好的设计都对领域规则和计算使用信息专家，然后让内聚和耦合来决定所有技术性的东西该放在哪里。

## 实现要点

- **在选择一个类之前，先把职责表述为一个问题或一条命令。** “谁知道小计？”有一个清楚的答案；“谁处理订单？”则没有。
- **先看领域模型。** Larman 建议在分配职责时从领域模型中的类着手，因为它们缩小了人们思考业务的方式与代码组织方式之间的差距。
- **让部分专家相互协作。** 答案来自三个各自完成一小部分的对象，这很正常。抵制把所有算术运算都提升到顶层对象中、好让它们“集中在一个地方”的冲动。
- **隐藏专家所使用的数据。** 如果 `priceCents` 保持公开，就会有人再次在别处计算总额。让字段成为私有或只读的，并暴露能揭示意图的方法。
- **在评审中留意依恋情结。** 一个主要在读取另一个对象字段的方法，是用[搬移函数](../搬移函数/)把它移到它所依恋的那个对象上的候选。
- **把值对象用作小专家。** `Money` 或 `DateRange` 类型是舍入、货币检查和重叠测试的天然专家，并让这些逻辑不出现在每一个实体中。

## 已知应用

- 领域驱动设计风格的充血领域模型，其中实体和值对象强制执行它们自己的不变式，并计算派生的值。
- Java 和 .NET 的标准库：`String.length()`、`List.contains()` 和 `DateTime.AddDays()` 都把行为放在拥有数据的类型上。
- Larman 自己在 *Applying UML and Patterns* 中的案例研究，一个销售点系统和一个棋盘游戏，使用信息专家把总额分配给销售及其明细项。

## 相关模式

- [创建者](../创建者/)：另一条 GRASP 原则；当应当创建一个对象的类拥有初始化数据时，创建者与信息专家的结论是一致的。
- [低耦合](../低耦合/)：信息专家通常会降低耦合，因为调用者不再伸手进入内部；当它不能降低耦合时，低耦合优先于信息专家。
- [高内聚](../高内聚/)：防止信息专家让一个类承担互不相关的工作的制衡力量。
- [纯虚构](../纯虚构/)：当信息专家出于技术原因不是正确的归宿时，职责的去处。
- [告诉而非询问](../告诉而非询问/)：从调用者一方表述的同一个思想：让对象去做这项工作，而不是去获取它的数据。
- [依恋情结](../依恋情结/)：标志着违反信息专家的代码坏味道。
- [贫血领域模型](../贫血领域模型/)：在整个代码库中忽视信息专家所导致的反模式。
- [迪米特法则](../迪米特法则/)：一条结构性规则，信息专家往往会顺带满足它。

## 参考文献与延伸阅读

- Craig Larman，*Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*，第 3 版，Prentice Hall，2004 年。GRASP 的出处，也是对信息专家的权威描述。
- Rebecca Wirfs-Brock 和 Alan McKean，*Object Design: Roles, Responsibilities, and Collaborations*，Addison-Wesley，2003 年。GRASP 所依托的职责驱动设计传统。
- Rebecca Wirfs-Brock、Brian Wilkerson 和 Lauren Wiener，*Designing Object-Oriented Software*，Prentice Hall，1990 年。
- Kent Beck 和 Ward Cunningham，“A Laboratory for Teaching Object-Oriented Thinking”，OOPSLA 1989。介绍了 CRC 卡片，一种分配职责的经典工具。<https://doi.org/10.1145/74877.74879>
- Martin Fowler，“AnemicDomainModel”，2003 年。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler，“TellDontAsk”，2013 年。<https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Move Function”以及“Feature Envy”坏味道。<https://martinfowler.com/books/refactoring.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。
- Wikipedia，“GRASP (object-oriented design)”。<https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
