---
title: 引入参数对象
slug: 引入参数对象
category: refactorings
kind: refactoring
summary: 用一个单一的对象取代一组总是一起出现的参数，然后把属于这一组的行为交给这个对象。
aliases:
  - 引入参数对象
  - Introduce Parameter Object
tags:
  - refactoring
  - functions
  - parameters
  - value-objects
related:
  - 保持对象完整
  - 数据泥团
  - 过长参数列表
  - 改变函数声明
  - 以对象取代基本类型
  - 值对象
  - 函数组合成类
  - 提炼类
---
# 引入参数对象

## 概要

引入参数对象取出一组不断地一起出现的[参数](https://en.wikipedia.org/wiki/Parameter_(computer_programming))，例如一个开始日期和一个结束日期，或者一个金额和一种货币，并用一个对象取代它们。直接的收获是一个更短、更难被误用的签名。更大的收获在之后到来：一旦这一组有了一个名称和一个类型，你就为那些散落在每一个接收这些值的函数之中的逻辑找到了一个家，而这个家常常会成长为一个真正的领域概念。

## 动机

有些值只有在一起时才有意义。一次预订并没有一个孤立的“开始”；它有一段从一个日期持续到另一个日期的入住期。一个价格不只是一个数字；它是一个以某种货币表示的数字。当代码把这些值作为独立的实参来传递时，有三个问题会悄然出现。

第一，签名会变得冗长而重复。每一个处理入住期的函数都接收 `from: Date, to: Date`，而每一个调用方都必须记住它们的顺序。两个相邻的同类型参数是在邀请人把它们调换，而类型检查器帮不了你，因为两者都是 `Date`。

第二，关于这一组的规则要么被重复，要么缺失。结束日期是包含在内的吗？开始日期能在结束日期之后吗？每一个函数都自行回答这些问题，而通常的方式是根本不回答。

第三，这个概念一直是不可见的。没有人能在代码库中搜索“stay”（入住期），因为它并不作为一个事物而存在。它只存在于把两个日期放在一起的习惯之中。

Fowler 把这一簇值称为[数据泥团](../数据泥团/)：同样的三四项数据一起出现在字段和参数列表之中。他的检验方法是删除其中一个值，然后问其他的值单独存在时是否仍然有意义。如果没有，它们就想要成为一个对象。[过长参数列表](../过长参数列表/)是另一个常见的触发因素。把一半的参数归入一个对象，常常是在不改变函数所做之事的前提下缩短一个列表的最便宜的方式。

这项重构会带来两次回报。第一次回报是机械性的：更少的实参，具名的字段，不再有顺序错误。第二次是设计上的：一旦 `DateRange` 存在了，诸如“这个范围包含那个日期吗？”和“这是多少个晚上？”之类的函数就会移到它的上面，而调用方会再一次变得更简单。Fowler 指出，这第二步才是真正的价值所在。一个只是把字段捆在一起的参数对象是一个开始；一个汇集了围绕这些字段的行为的参数对象，会改变代码的组织方式。

## 做法

下面是 *Refactoring* 第 2 版中的步骤，并针对 TypeScript 做了调整。每一步之后都运行测试。

1. **如果还没有一个合适的结构，就创建一个。** 优先使用一个类，或者至少是一个只读接口，使你以后有地方放置行为。让它成为不可变的：一个[值对象](../值对象/)按内容进行比较，并且可以在调用方之间安全地共享。
2. **运行测试。** 还没有任何东西使用这个新类型，所以这只是检查它能否编译。
3. **使用[改变函数声明](../改变函数声明/)给函数添加一个新类型的参数。** 暂时保留旧的参数。如果这个函数有许多调用方，就使用迁移的形式：创建一个带有新签名的新函数，并让旧函数委托给它。
4. **运行测试。**
5. **更新每一个调用方，让它传递新结构的一个实例。** 一次处理一个调用方，每一次之后都运行测试。
6. **用新对象中相应的元素取代函数体内部对一个原始参数的每一次使用。** 然后移除这个原始参数。每一次移除之后都进行测试。
7. **寻找可以移动的行为。** 函数中、或者它的调用方中任何只作用于这组值的逻辑，都是通过[搬移函数](../搬移函数/)移到新类之上的候选。正是这一步把一袋字段变成了一个概念。

在 TypeScript 中，第 3 步比在许多语言中都更容易：你可以添加一个可选参数，迁移调用方，然后再让它成为必需的。借助一个支持“Convert parameters to destructured object”重构的编辑器（Visual Studio Code 为 TypeScript 提供了这项功能），第 3 到第 6 步可以部分地自动完成，不过这个工具产生的是一个匿名的对象类型，而不是一个具名的类。你仍然需要给它命名。

## 示例

一个小型酒店系统回答关于预订的三个问题：哪些预订落在一个时间段之内，一个房间是否空闲，以及一个时间段赚取了多少收入。每一个函数都把时间段作为两个独立的日期来接收。

```typescript
interface Booking {
  id: string;
  roomId: string;
  checkIn: Date;
  checkOut: Date;
  nightlyRateCents: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function bookingsBetween(bookings: readonly Booking[], from: Date, to: Date): Booking[] {
  return bookings.filter((b) => b.checkIn < to && b.checkOut > from);
}

export function isRoomFree(bookings: readonly Booking[], roomId: string, from: Date, to: Date): boolean {
  return !bookings.some((b) => b.roomId === roomId && b.checkIn < to && b.checkOut > from);
}

export function revenueBetween(bookings: readonly Booking[], from: Date, to: Date): number {
  let total = 0;
  for (const b of bookingsBetween(bookings, from, to)) {
    const start = Math.max(b.checkIn.getTime(), from.getTime());
    const end = Math.min(b.checkOut.getTime(), to.getTime());
    total += Math.round((end - start) / DAY_MS) * b.nightlyRateCents;
  }
  return total;
}

// Somewhere in a controller: the arguments are in the wrong order, and it compiles.
const free = isRoomFree(allBookings, "R-204", requestedCheckOut, requestedCheckIn);
```

重叠测试 `checkIn < to && checkOut > from` 出现了两次，裁剪逻辑只存在于 `revenueBetween` 之中，而且没有任何东西能阻止一个调用方把结束日期放在开始日期之前传入。

**第 1 步：创建结构。** 让它成为一个小的不可变类，并强制执行那条每一个调用方都依赖着、却从未说出来的规则。

```typescript
export class DateRange {
  constructor(
    readonly start: Date,
    readonly end: Date,
  ) {
    if (end.getTime() <= start.getTime()) {
      throw new RangeError(`DateRange end (${end.toISOString()}) must be after start (${start.toISOString()})`);
    }
  }
}
```

**第 3 到第 6 步：修改签名。** 添加一个 `DateRange` 参数，迁移调用方，然后移除 `from` 和 `to`。调用方很少时，你可以对每一个函数一步完成。

```typescript
export function bookingsBetween(bookings: readonly Booking[], period: DateRange): Booking[] {
  return bookings.filter((b) => b.checkIn < period.end && b.checkOut > period.start);
}
```

**第 7 步：把行为移到新类之上。** 重叠测试和裁剪计算只作用于范围。它们属于 `DateRange`，而一次预订自身的入住期也是一个范围。

```typescript
export class DateRange {
  constructor(
    readonly start: Date,
    readonly end: Date,
  ) {
    if (end.getTime() <= start.getTime()) {
      throw new RangeError(`DateRange end (${end.toISOString()}) must be after start (${start.toISOString()})`);
    }
  }

  overlaps(other: DateRange): boolean {
    return this.start < other.end && this.end > other.start;
  }

  intersection(other: DateRange): DateRange | undefined {
    if (!this.overlaps(other)) return undefined;
    const start = new Date(Math.max(this.start.getTime(), other.start.getTime()));
    const end = new Date(Math.min(this.end.getTime(), other.end.getTime()));
    return new DateRange(start, end);
  }

  get nights(): number {
    return Math.round((this.end.getTime() - this.start.getTime()) / DAY_MS);
  }
}

interface Booking {
  id: string;
  roomId: string;
  stay: DateRange;
  nightlyRateCents: number;
}

export function bookingsBetween(bookings: readonly Booking[], period: DateRange): Booking[] {
  return bookings.filter((b) => b.stay.overlaps(period));
}

export function isRoomFree(bookings: readonly Booking[], roomId: string, period: DateRange): boolean {
  return !bookings.some((b) => b.roomId === roomId && b.stay.overlaps(period));
}

export function revenueBetween(bookings: readonly Booking[], period: DateRange): number {
  return bookings.reduce((total, b) => {
    const billed = b.stay.intersection(period);
    return billed ? total + billed.nights * b.nightlyRateCents : total;
  }, 0);
}
```

现在使用方式读起来用的是领域术语，而调换实参的缺陷在边界上就变成了一个 `RangeError`，而不是一个悄无声息的错误答案：

```typescript
const requested = new DateRange(new Date("2026-07-03"), new Date("2026-07-06"));

if (isRoomFree(allBookings, "R-204", requested)) {
  console.log(`Room R-204 is free for ${requested.nights} nights`);
}

const julyRevenue = revenueBetween(
  allBookings,
  new DateRange(new Date("2026-07-01"), new Date("2026-08-01")),
);
```

把 `Booking` 改为持有一个 `stay: DateRange` 而不是两个日期，是一个独立的步骤（在字段层面上应用[以对象取代基本类型](../以对象取代基本类型/)）。你不必同时进行它，但一旦参数对象存在了，你的数据结构中的同一团数据通常就是你接下来会注意到的东西。

注意现在有什么变得可能了。`DateRange` 可以被单独地进行单元测试，覆盖诸如首尾相接的预订（退房与下一次入住在同一天）之类的边界情况，而这些情况以前分散在三个函数之中。一条未来的规则，例如“范围采用酒店的本地时区”，有了一个可以栖身的地方。

## 何时使用

- **当同样的两到四个参数在好几个函数中一起出现时。** 范围（`start`、`end`）、坐标（`latitude`、`longitude`）、金额（`amount`、`currency`）以及分页（`offset`、`limit`）都是经典的例子。
- **当调用方可能调换相邻的同类型参数时。** 一个具名的对象消除了作为缺陷来源的顺序问题，而一个构造函数可以验证这些值之间的关系。
- **当关于这一组的同一条规则被写在好几个地方时。** 在多个函数之间重复的重叠检查、距离计算或货币换算，都想要一个家。
- **当你在缩短一个[过长参数列表](../过长参数列表/)**、而其中一些参数构成了一个自然的组时。把这些参数归为一组；把无关的参数保留为普通的实参。
- **作为通向一个更丰富的模型的第一步。** 一个参数对象常常就是一个缺失的领域概念（一个 `Stay`、一个 `Money`、一个 `Coordinate`）第一次获得名称的方式。

## 何时不使用

- **当调用方已经有一个包含这些值的对象时。** 如果你只是为了传递而从一个 `order` 中取出 `order.customerId` 和 `order.region`，就使用[保持对象完整](../保持对象完整/)，传递这个订单，而不是发明一个新的类型。
- **当这些参数互不相关时。** 把 `userId`、`retryCount` 和 `locale` 包装进一个 `ProcessArgs` 对象，只是隐藏了一个长长的列表，却没有让它变得连贯。如果你无法给这个对象一个领域名称，它很可能就不是一个概念。考虑改为拆分这个函数。
- **当这种分组只是为了一个调用点的方便时。** 一个带有三个参数、而这些参数从未在别处一起出现的单一函数，并不需要一个新的类型。
- **当你真正想要的是用于配置的具名实参时。** 一个带有默认值的内联选项对象（`{ timeoutMs, retries }`）是 TypeScript 中用于可选设置的一种合理惯用法。那是一种调用约定，而不是这项重构：它并不试图捕捉一个领域概念，也不会吸引行为。
- **在一条分配开销确实可以测量出影响的热点路径上。** 在现代 JavaScript 引擎中，每次调用创建一个小对象几乎总是很廉价的，但在一个处理数百万个点的紧密数值循环中，在把坐标包装进对象之前要先进行测量。
- **跨越一个你无法修改的稳定公共 API 时。** 使用改变函数声明的迁移形式，把旧的签名保留为一个已弃用的包装器，或者不去动这个 API，只在内部引入这个对象。

## 相关模式

- [保持对象完整](../保持对象完整/)：兄弟重构，用于这一组已经作为一个对象存在的情况；传递那个对象，而不是构建一个新的对象。
- [数据泥团](../数据泥团/)：这项重构最直接治疗的代码异味。
- [过长参数列表](../过长参数列表/)：一个参数对象可以缩短的常见症状。
- [改变函数声明](../改变函数声明/)：用来把参数换成新对象的机械步骤。
- [以对象取代基本类型](../以对象取代基本类型/)：同一种思想，应用于单个值或一个字段，而不是一组参数。
- [值对象](../值对象/)：一个好的参数对象通常会变成的设计：不可变，按内容进行比较，携带着它自己的规则。
- [函数组合成类](../函数组合成类/)：当共享一个参数对象的函数构成一个家族时，把它们移到一个围绕它构建的类之上。
- [提炼类](../提炼类/)：字段层面的对应手法，用于同一团数据存在于一个类之中、而不是参数列表之中的情况。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 6 章介绍了引入参数对象，包括做法以及一个温度范围的示例。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Introduce Parameter Object”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的条目，附有 Java 示例。
- Martin Fowler，“DataClump”，martinfowler.com。最常引出这项重构的异味。<https://martinfowler.com/bliki/DataClump.html>
- Martin Fowler，“ValueObject”，martinfowler.com。一个参数对象往往会成长为的东西。<https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。关于值对象以及让隐含的概念变得明确的讨论。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 51 条“Design method signatures carefully”，建议使用辅助类来缩短长长的参数列表。
- Wikipedia，“Data clump”。<https://en.wikipedia.org/wiki/Data_clump>
