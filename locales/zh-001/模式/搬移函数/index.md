---
title: 搬移函数
slug: 搬移函数
category: refactorings
kind: refactoring
summary: 把一个函数从它所在的模块或类，移到它使用得最多的数据和协作者所在的那个模块或类之中，使相关的代码待在一起。
aliases:
  - 搬移函数
  - 搬移方法
  - Move Method
tags:
  - refactoring
  - modularity
  - cohesion
  - coupling
related:
  - 搬移字段
  - 依恋情结
  - 提炼函数
  - 内联函数
  - 改变函数声明
  - 信息专家
  - 霰弹式修改
  - 函数上移
---
# 搬移函数

## 概要

搬移函数把一个函数从它当前的家（一个类、一个模块或一个外层函数）迁移到一个更好的家：通常是它读取得最多的数据所在、它所谈论的概念所在的地方。调用方被重定向到新的位置，常常要经过旧位置上一个短暂存在的委托函数。在 Martin Fowler 的 *Refactoring* 第 1 版中，它被称为 Move Method（搬移方法）；第 2 版拓宽了这个名称，因为同样的手法也适用于模块中的顶层函数和嵌套函数，而不只是方法。

## 别名

搬移方法（Move Method）。

## 动机

良好的模块化设计的核心在于，一起变化的东西要住在一起。Fowler 用上下文来表述这一点：一个函数位于一个上下文（一个类、一个模块、一个作用域）之中，而关于那个上下文最重要的事情，是它让这个函数可以毫不费力地看到哪些其他元素。当一个函数不断地伸手到另一个上下文中去获取它的数据时，它就住错了家。移动它会提高两个地方的[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))，并降低它们之间的[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))。

典型的信号：

- **[依恋情结](../依恋情结/)。** 一个类中的一个函数主要读取的是另一个类的字段。通常的疗法是把这个函数（或者在[提炼函数](../提炼函数/)之后，把它的依恋部分）移到它所依恋的数据那里。
- **同一个函数在某个新的地方被需要。** 一项计算住在一个服务类之中，而现在第二个功能需要它，却不需要那个服务。复制它会造成[重复代码](../重复代码/)；把它移到共享的概念之中，就能让两者都可以使用它。
- **[霰弹式修改](../霰弹式修改/)。** 一次业务修改迫使你在许多地方进行编辑。把相关的函数移到一起，会让下一次同类的修改变成一次单一的编辑。
- **一个嵌套的辅助函数长得比它的父函数还大了。** 一个定义在另一个函数内部的函数，现在有了它自己的价值。把它移到模块的顶层，让你可以测试并复用它。
- **你对领域的理解改进了。** 最初的放置位置只是一个猜测。一旦你知道了哪些概念真正拥有哪些规则，你就会移动函数以与之匹配。这就是 Craig Larman 的 GRASP 中的[信息专家](../信息专家/)原则：把一项职责分配给拥有履行它所需信息的那个元素。

搬移函数常常是两步走的手法中的后一半。你把一段代码提炼为它自己的函数，注意到它只谈论某个别的对象，然后把它移到那里。它也经常与[搬移字段](../搬移字段/)搭配使用：移动数据和使用这些数据的函数通常是一起进行的，而先移动哪一个的问题，取决于哪一次移动会让下一次移动更容易。

决定一个函数属于哪里，常常比移动它更难。Fowler 建议看一看这个函数调用了什么、什么调用了它，以及它使用了哪些数据。如果答案仍然不明确，那么这可能并不太重要，你可以把它留在原处，直到以后的某次修改让正确的家变得显而易见。因为良好的工具让移动变得廉价，所以一个早期的错误选择的代价很低，前提是你愿意再次移动东西。

## 做法

1. **检查这个函数在它当前的上下文中使用了什么。** 列出它所依赖的每一个字段、兄弟函数和导入。如果其中一些辅助函数也应该移动，就考虑先移动它们，从那些自身依赖最少的开始。当好几个函数属于同一处时，你也可以把它们作为一组来移动。
2. **检查多态。** 如果这个函数是一个重写了超类方法、或者在子类中被重写的方法，那么每一个变体都必须移动，或者这次移动必须保持分派方式不变。这是一次简单的移动并不简单的情况。
3. **把这个函数复制到目标上下文之中。** 调整它以适应新的环境：对源上下文字段的引用变成参数，或者对源对象本身的引用变成一个参数。对目标数据的引用变成普通的 `this` 访问。如果新家暗示了一个更好的名称，就重命名它。
4. **进行静态分析。** 在 TypeScript 中，在开启 `strict` 的情况下运行编译器。被移动的函数仍然伸手到它的旧家中去获取的任何东西，都会显示为一个类型错误。
5. **弄清楚源如何到达目标。** 通常源已经持有一个引用（一个字段、一个参数、一个实参的一个属性）。如果没有，你可能需要传入一个引用，或者创建一个。
6. **把源函数变成一个委托函数。** 它的函数体变成对新位置的一次单一调用。运行测试。
7. **考虑对源函数使用[内联函数](../内联函数/)。** 如果委托函数没有增加任何东西，就内联它，使调用方直接调用目标。当源是一个你无法一步修改的已发布接口的一部分时，保留这个委托，把它标记为已弃用，以后再移除它。

大多数支持 TypeScript 的编辑器都可以把一个顶层函数移到另一个文件之中，并自动修复导入语句。在类之间移动一个方法在很大程度上仍然是手工完成的，所以要让步骤保持很小，并在每一步之后运行测试。

## 示例

一家网上商店在它的订单服务中计算预计送达日期。这个函数之所以写在那里，是因为第一个调用方就住在那里。

```typescript
type CarrierCode = "UPS" | "DHL" | "LOCAL";

interface Carrier {
  code: CarrierCode;
  transitDays: number;
  cutoffHourUtc: number;
  deliversOnSaturday: boolean;
}

interface Order {
  id: string;
  paidAt: Date;
  carrier: Carrier;
}

export class OrderService {
  constructor(private readonly holidays: ReadonlySet<string>) {}

  estimateDelivery(order: Order): Date {
    const carrier = order.carrier;
    const date = new Date(order.paidAt);
    if (date.getUTCHours() >= carrier.cutoffHourUtc) {
      date.setUTCDate(date.getUTCDate() + 1);
    }
    let remaining = carrier.transitDays;
    while (remaining > 0) {
      date.setUTCDate(date.getUTCDate() + 1);
      const weekday = date.getUTCDay();
      if (weekday === 0 || this.holidays.has(date.toISOString().slice(0, 10))) continue;
      if (weekday === 6 && !carrier.deliversOnSaturday) continue;
      remaining--;
    }
    return date;
  }

  confirmationMessage(order: Order): string {
    return `Order ${order.id} should arrive by ${this.estimateDelivery(order).toDateString()}`;
  }
}
```

阅读 `estimateDelivery` 并数一数引用：`carrier` 出现了五次，`order` 只是用来获取 `paidAt` 和承运商，而 `this` 只用于节假日日历。这个函数是关于承运商的，而不是关于订单的。这在现在很重要，因为产品团队想要在结账页面上，在任何订单存在之前，为客户可以选择的每一家承运商显示预计送达时间。结账代码将不得不构建一个伪造的 `Order` 来调用这个方法，这强烈地暗示着这个方法放错了地方。

**第 1 步：检查依赖。** 这个函数从它当前的上下文中使用了三样东西：订单的 `paidAt`、订单的 `carrier` 以及服务的 `holidays`。在新家中，承运商自己的字段变成 `this`，付款时间变成一个参数，而节假日日历也变成一个参数（承运商不应该拥有一个全店范围的日历）。

**第 2 步：复制到目标之中。** `Carrier` 目前是一个普通的接口。把它变成一个类（或者在一个偏爱普通数据的代码库中，变成一个由承运商函数组成的模块），把逻辑复制进去，并重命名输入，使它说出它真正是什么。

```typescript
export class Carrier {
  constructor(
    readonly code: CarrierCode,
    readonly transitDays: number,
    readonly cutoffHourUtc: number,
    readonly deliversOnSaturday: boolean,
  ) {}

  estimateDelivery(readyAt: Date, holidays: ReadonlySet<string>): Date {
    const date = new Date(readyAt);
    if (date.getUTCHours() >= this.cutoffHourUtc) {
      date.setUTCDate(date.getUTCDate() + 1);
    }
    let remaining = this.transitDays;
    while (remaining > 0) {
      date.setUTCDate(date.getUTCDate() + 1);
      if (this.isDeliveryDay(date, holidays)) remaining--;
    }
    return date;
  }

  private isDeliveryDay(date: Date, holidays: ReadonlySet<string>): boolean {
    const weekday = date.getUTCDay();
    if (weekday === 0 || holidays.has(date.toISOString().slice(0, 10))) return false;
    return weekday !== 6 || this.deliversOnSaturday;
  }
}
```

类型检查器现在会在每一个把一个对象字面量用作 `Carrier` 的地方报错，而这恰恰就是构造承运商的那些地方的列表。把它们修改为调用构造函数。

**第 3 步：委托。** 旧的方法变成了一行代码。运行测试；其他什么都没有改变。

```typescript
export class OrderService {
  constructor(private readonly holidays: ReadonlySet<string>) {}

  estimateDelivery(order: Order): Date {
    return order.carrier.estimateDelivery(order.paidAt, this.holidays);
  }

  confirmationMessage(order: Order): string {
    return `Order ${order.id} should arrive by ${this.estimateDelivery(order).toDateString()}`;
  }
}
```

**第 4 步：决定是否内联委托。** 如果 `OrderService.estimateDelivery` 有好几个以订单的方式思考的调用方，那么把它作为一个便利方法保留下来是合理的。如果它只有一个调用方，就内联它。无论哪种方式，新的结账功能都直接使用承运商：

```typescript
const holidays = new Set(["2026-12-25", "2027-01-01"]);
const carriers = [
  new Carrier("UPS", 2, 17, false),
  new Carrier("DHL", 3, 15, true),
  new Carrier("LOCAL", 1, 12, true),
];

const now = new Date();
const quotes = carriers.map((carrier) => ({
  carrier: carrier.code,
  arrivesBy: carrier.estimateDelivery(now, holidays).toISOString().slice(0, 10),
}));
console.table(quotes);
```

关于截止时间和星期六的规则，现在与定义它的数据住在一起了。当出现一家提供周日服务的新承运商时，修改会落在 `Carrier` 之中，而订单确认和结账页面都会获得它。在移动过程中拆分出 `isDeliveryDay`，是一次新的上下文使之变得自然的小小的[提炼函数](../提炼函数/)。

## 何时使用

- **当一个函数使用另一个对象的数据多于使用它自己的数据时。** 那就是依恋情结，而移动这个函数就是直接的修复。
- **当第二个调用方需要一个函数、却不需要它所在的上下文时。** 把这个函数移到一个共享的、更基础的地方，可以同时避免重复和别扭的依赖。
- **当一种修改不断地触及好几个模块时。** 把相关的函数聚集起来，使那种修改落在一个地方。
- **当一个嵌套函数已经变得本身就有用时。** 把它移到模块级别，使它可以被测试和复用。
- **当你在为一次更大的重组做准备时。** 把函数移进一个新类之中，常常就是让[提炼类](../提炼类/)或[函数组合成类](../函数组合成类/)成为可能的那一步。

## 何时不使用

- **当这个函数对它当前的上下文和目标的使用大致相当时。** 你只会把依恋转移到另一个方向。把明显关于目标的那一部分提炼出来，只移动那一部分。
- **当移动会造成一个依赖循环时。** 如果目标模块无法在源模块不导入目标模块的情况下导入源模块的类型，那么这次移动就是一个信号，表明边界本身需要重新思考。
- **当这个函数是一个已发布 API 的一部分时。** 外部的调用方无法跟随这次移动。保留一个已弃用的委托一个发布周期，或者把这个函数留在原处。
- **当移动会破坏多态时。** 一个在子类中被重写的方法，如果不移动每一个重写版本并保持分派正常工作，就无法被移到一个无关的类之中。考虑改为在目标层次结构中使用[函数上移](../函数上移/)或[以多态取代条件表达式](../以多态取代条件表达式/)。
- **当这个函数是两个概念之间的一次有意的转换时。** 一个把订单转换为发票的映射器，按照设计会同等地使用两者。它不属于任何一方；把它留在它自己的模块之中。
- **当目标是一个你无法控制的数据对象时。** 生成的 API 类型和第三方类无法容纳新的方法。改为把这个函数放在类型旁边的一个模块之中。

## 逆向重构

搬移函数没有一个具名的逆操作；你通过把函数移回去来撤销它。当边界本身就是错误的时，它的近亲会处理这些情况：[内联函数](../内联函数/)移除一个不再物尽其用的委托，而当太多的函数已经被移出一个类时，[内联类](../内联类/)会把它合并回另一个类之中。

## 相关模式

- [搬移字段](../搬移字段/)：针对数据的伙伴手法；函数和它们所使用的字段通常会一起迁移。
- [依恋情结](../依恋情结/)：这项重构最常治愈的代码异味。
- [提炼函数](../提炼函数/)：先把依恋的那一段代码抽取出来，然后只移动那一段。
- [内联函数](../内联函数/)：移除移动之后留下的委托函数。
- [改变函数声明](../改变函数声明/)：调整名称和参数，使其适合函数的新家。
- [信息专家](../信息专家/)：告诉你一个函数最终应当落在哪里的设计原则。
- [霰弹式修改](../霰弹式修改/)：散落的相关函数通过反复的移动被聚集起来。
- [函数上移](../函数上移/)：沿着一个继承层次结构进行的移动，而不是在无关的类或模块之间进行的移动。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。搬移函数开启了关于移动特性的那一章，附有关于上下文以及如何为一个函数挑选家的讨论。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Move Function”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/moveFunction.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Move Method 条目。
- Martin Fowler，“Changes for the 2nd Edition of Refactoring”，martinfowler.com。列出了 Move Method 如何变成了 Move Function。<https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Craig Larman，*Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*，第 3 版，Prentice Hall，2004 年。GRASP 的信息专家、高内聚和低耦合原则。
- David L. Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，载于 *Communications of the ACM*，15(12)，1972 年。按照代码所隐藏的设计决策来对代码进行分组的经典论证。<https://doi.org/10.1145/361598.361623>
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年。把深模块和信息隐藏作为代码归属的指南。
- Alexander Shvets，“Move Method”，Refactoring.Guru。<https://refactoring.guru/move-method>
- Visual Studio Code 文档，“Refactoring”，包括 TypeScript 语言服务所提供的移动重构。<https://code.visualstudio.com/docs/editing/refactoring>
