---
title: 以查询取代参数
slug: 以查询取代参数
category: refactorings
kind: refactoring
summary: 当一个函数可以自己算出一个参数的值时，移除这个参数，让函数计算或查找这个值。
aliases:
  - 以查询取代参数
  - 以函数取代参数
  - Replace Parameter with Method
tags:
  - refactoring
  - parameters
  - functions
related:
  - 以参数取代查询
  - 过长参数列表
  - 保持对象完整
  - 以查询取代临时变量
  - 改变函数声明
  - 移除标记参数
  - 提炼函数
---
# 以查询取代参数

## 概要

以查询取代参数移除一个其值可以由函数自己确定的参数（从另一个参数，或者从它已经能够访问到的状态中确定），并用对一个查询（一个在没有副作用的情况下计算出这个值的函数）的调用取代它。调用方不再需要算出并传入被调用方自己就能找到的东西。在 Martin Fowler 的 *Refactoring* 第 1 版中，它被称为 Replace Parameter with Method（以函数取代参数）。它恰好的逆操作是[以参数取代查询](../以参数取代查询/)，而知道何时走哪一个方向，就是这门技艺的大部分内容。

## 动机

一个参数列表是关于一个函数需要从它的调用方那里得到什么的一份声明。每一个参数都是你交给每一个调用方的一份小工作：找到这个值，正确地计算它，把它传到正确的位置上。当函数自己就可以完成那份工作时，这个参数就是重复。调用方和被调用方都“知道”如何推导出这个值，而它们可能会逐渐偏离。

典型的迹象：

- **调用方从另一个实参推导出这个实参。** `price(order, tierFor(order))`：函数接收了订单，所以它可以自己调用 `tierFor`。
- **调用方传入的是方法所在对象的一个字段。** 在一个类的内部写着 `this.feeFor(this.plan)`，而 `feeFor` 本可以直接读取 `this.plan`。
- **每一个调用方都以同样的方式计算这个实参。** 如果所有五个调用点在调用 `rateFor(date, isWeekend(date))` 之前都写着 `isWeekend(date)`，那么第二个实参就是一个分散在各个调用方之中的[重复代码](../重复代码/)片段。
- **调用方可能会传入不一致的值。** 如果 `nights` 和 `checkIn`/`checkOut` 都是参数，一个调用方可能会为一次两晚的入住传入 `nights = 3`。移除可以推导出来的参数，会让这个缺陷变得不可能发生。

结果是一个更短的签名（更少的[过长参数列表](../过长参数列表/)）、一个定义了这个值如何被计算的单一地方，以及更容易编写、更难出错的调用方。Fowler 直截了当地表述了这条原则：如果一次调用传入了一个函数自己同样可以轻易确定的值，那就是一种形式的重复，你应当消除它。

责任从调用方转移到了被调用方。当这个值是关于函数已经拥有的某样东西的一个事实时，这通常是正确的。当这个值是一个应当由调用方做出的决定时，或者当计算它会迫使函数去获取它不应该依赖的东西时，这就是错误的。

有一个重要的约束。你用来取代参数的查询应当是[引用透明](https://en.wikipedia.org/wiki/Referential_transparency)的：给定同样的输入，它返回同样的结果，并且调用它没有[副作用](https://en.wikipedia.org/wiki/Side_effect_(computer_science))。用对 `new Date()`、一个全局配置对象或一个可变的单例的调用来取代一个参数，会把函数从“根据它的输入计算出一个结果”变成“根据它的输入以及这个世界此刻的样子计算出一个结果”。这会让它更难测试，也更难推理。那就是该停下来的时刻，而且常常也是应用逆操作的时刻。

## 做法

1. **如果需要，就对参数的计算使用[提炼函数](../提炼函数/)。** 你想要一个具名的查询，它根据被调用方所拥有的东西计算出这个值，例如 `seasonFor(checkIn)` 或 `this.basePrice`。如果计算已经是一个函数或一个字段，就跳过这一步。
2. **在函数体中，用对查询的调用取代对这个参数的引用。** 这一步之后运行测试。此时参数仍然被声明着、仍然被传入，但函数体忽略了它。
3. **用[改变函数声明](../改变函数声明/)移除这个参数。** 更新每一个调用方，让它们不再传入它。再次运行测试。

在 `strict` 模式的 TypeScript 中，第 3 步是安全而机械的：每一个带有多余实参的调用点都会成为一个编译错误，所以你不可能漏掉任何一个。在普通的 JavaScript 中，一个多余的实参会被悄无声息地忽略，所以你可以从容地移除调用方的实参，但你也得不到任何帮助来找到它们。

如果并非所有的调用方都以同样的方式计算这个实参，那么第 2 步就会改变其中一些调用方的行为。在开始之前检查每一个调用点。一个有意传入不同值的调用方，是一个迹象，表明这个参数是一个真正的输入，而不是一个推导出来的值。

## 示例

一个小型连锁酒店的预订系统为一次预订定价。每晚的房价取决于季节，而季节由入住日期决定。

```typescript
type Season = "low" | "shoulder" | "high";

const NIGHTLY_RATE_CENTS: Record<Season, number> = {
  low: 9_500,
  shoulder: 12_000,
  high: 16_500,
};

export function seasonFor(date: Date): Season {
  const month = date.getUTCMonth(); // 0-based
  if (month >= 5 && month <= 7) return "high";
  if (month === 3 || month === 4 || month === 8) return "shoulder";
  return "low";
}

export class Reservation {
  constructor(
    readonly guestId: string,
    readonly checkIn: Date,
    readonly checkOut: Date,
    readonly roomCount: number,
  ) {}

  get nights(): number {
    const ms = this.checkOut.getTime() - this.checkIn.getTime();
    return Math.round(ms / 86_400_000);
  }

  totalCents(): number {
    return this.priceFor(this.nights, seasonFor(this.checkIn));
  }

  priceFor(nights: number, season: Season): number {
    const base = NIGHTLY_RATE_CENTS[season] * nights * this.roomCount;
    const longStayDiscount = nights >= 7 ? 0.1 : 0;
    return Math.round(base * (1 - longStayDiscount));
  }
}
```

`priceFor` 接收两个参数，而两者都是预订本身已经知道的东西。调用方就是预订本身，它把自己的数据传回给自己。另一个调用方悄悄地出现在了别处，在取消流程之中，它传入的是从一个陈旧的缓存中读取的季节：

```typescript
// cancellation fee preview, elsewhere in the codebase
const fee = reservation.priceFor(reservation.nights, cachedSeason) * 0.2;
```

那第二次调用可能会与第一次不一致。如果 `cachedSeason` 是错误的，取消费用就会按照一个与预订时不同的房价来计算。这就是可推导参数所造成的不一致风险。

**第 1 步：查询已经存在。** `this.nights` 已经是一个 getter，而 `seasonFor` 已经是一个函数。为季节添加一个 getter，使这个类读起来很自然。

```typescript
get season(): Season {
  return seasonFor(this.checkIn);
}
```

**第 2 步：在函数体内使用查询。** 参数仍然被声明着，但被忽略了。

```typescript
priceFor(_nights: number, _season: Season): number {
  const base = NIGHTLY_RATE_CENTS[this.season] * this.nights * this.roomCount;
  const longStayDiscount = this.nights >= 7 ? 0.1 : 0;
  return Math.round(base * (1 - longStayDiscount));
}
```

运行测试。如果取消测试现在失败了，你就找到了一个一直在传入不同值的调用方。判断那是一个缺陷（在这里它是），还是一个有意的输入（那就停下来，保留这个参数）。

**第 3 步：移除参数**，并重命名这个方法，因为它不再是“为”任何东西定价了。

```typescript
export class Reservation {
  constructor(
    readonly guestId: string,
    readonly checkIn: Date,
    readonly checkOut: Date,
    readonly roomCount: number,
  ) {}

  get nights(): number {
    const ms = this.checkOut.getTime() - this.checkIn.getTime();
    return Math.round(ms / 86_400_000);
  }

  get season(): Season {
    return seasonFor(this.checkIn);
  }

  totalCents(): number {
    const base = NIGHTLY_RATE_CENTS[this.season] * this.nights * this.roomCount;
    const longStayDiscount = this.nights >= 7 ? 0.1 : 0;
    return Math.round(base * (1 - longStayDiscount));
  }
}

const reservation = new Reservation(
  "guest-381",
  new Date("2026-07-02T15:00:00Z"),
  new Date("2026-07-09T11:00:00Z"),
  1,
);
const fee = Math.round(reservation.totalCents() * 0.2);
console.log(reservation.season, reservation.nights, fee);
```

取消流程和预订流程现在共享同一个价格定义。陈旧的缓存从这项计算中消失了，也没有人能够传入一个与入住日期相矛盾的季节。两个查询都是纯粹的：它们只依赖于预订的不可变字段，所以移除参数并没有让这个方法变得更难测试。

把这与一种诱人但错误的变体比较一下：用对一个由管理页面维护的全局变量 `currentPricingSeason` 的查找来取代 `season`。那也会移除这个参数，但它会让价格依赖于可变的[全局数据](../全局数据/)。参数比那个查询更好。

## 何时使用

- **当被调用方可以从它的其他参数中推导出这个值时。** 如果实参总是 `f(otherArgument)`，就让函数自己调用 `f`。
- **当这个值是方法所属对象的状态时。** 一个把 `this.something` 作为实参接收的方法，是在要求它的调用方去做它的工作。
- **当调用方可能传入不一致的值时。** 移除一个可推导的参数，会消除一整类实参与其余输入相矛盾的缺陷。
- **当每一个调用方都以同样的方式计算这个实参时。** 那种重复的计算就是重复；把它集中到被调用方之中。
- **在[保持对象完整](../保持对象完整/)之后。** 一旦一个函数接收了一个对象，那些从这个对象推导出来的参数，常常可以被对它的查询所取代。

## 何时不使用

- **当查询会增加一个不想要的依赖时。** 如果计算这个值意味着函数必须导入一个它不应该知道的仓储、服务或模块，就保留这个参数。参数正是你让一个函数保持解耦的方式。
- **当查询不是引用透明的时。** 在函数内部读取时钟、一个随机数生成器、一项全局设置或一个可变的单例，会让它变得不确定。把这些保留为参数，或者如果它们已经悄悄混进来了，就应用[以参数取代查询](../以参数取代查询/)。
- **当调用方合理地传入不同的值时。** 一个以不同季节为一次预订定价的“假如”预览，或者一个想要强制指定一个值的测试，是在把这个参数当作一个真正的输入来使用。它不是推导出来的；它是被选择的。
- **当计算代价高昂、而调用方已经有了结果时。** 如果调用方把这个值计算了一次，并把它传入一个一千次调用的循环之中，那么在每一次调用中重新计算它可能会有影响。先进行度量；在查询内部进行记忆化，常常是比保留参数更好的修复方法。
- **当参数选择的是行为时。** 一个切换模式的布尔值或枚举值是一个不同的问题；参见[移除标记参数](../移除标记参数/)。

## 逆向重构

[以参数取代查询](../以参数取代查询/)是恰好的逆操作。两者表达的是一种关于由谁负责提供一个值的权衡。以查询取代参数简化了调用方，并消除了重复。以参数取代查询从被调用方中移除了不想要的依赖，并让它变得纯粹。随着设计的演进，同一个函数可能先朝一个方向移动，然后再朝另一个方向移动：一个查询配置对象的函数，以后可能会把那个值作为一个参数来接收，以便能够被测试；而一个最终被证明总是可以推导出来的参数则可能被移除。根据你更愿意接受哪一种依赖来做出选择。

## 相关模式

- [以参数取代查询](../以参数取代查询/)：逆操作；把一个值推回给调用方，使函数变得纯粹或解耦。
- [以查询取代临时变量](../以查询取代临时变量/)：低一个层次的同一种思想，用一个查询函数取代一个局部变量。
- [保持对象完整](../保持对象完整/)：传入来源对象，然后在函数内部从它推导出值。
- [过长参数列表](../过长参数列表/)：这项重构有助于减轻的代码异味。
- [改变函数声明](../改变函数声明/)：移除参数并更新调用方的做法。
- [提炼函数](../提炼函数/)：当推导过程内联在各个调用点上时，用于创建查询。
- [移除标记参数](../移除标记参数/)：当参数控制的是行为、而不是携带可推导的数据时的正确工具。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 11 章“Refactoring APIs”介绍了以查询取代参数及其逆操作。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Parameter with Query”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceParameterWithQuery.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的条目，名为 Replace Parameter with Method。
- Alexander Shvets，“Replace Parameter with Method Call”，Refactoring.Guru。<https://refactoring.guru/replace-parameter-with-method-call>
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 7 章，关于高质量的例程及其参数。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 3 章“Functions”，关于让实参数量保持在低水平。
- Wikipedia，“Referential transparency”。<https://en.wikipedia.org/wiki/Referential_transparency>
