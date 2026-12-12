---
title: 以查询取代临时变量
slug: 以查询取代临时变量
category: refactorings
kind: refactoring
summary: 把一个保存着一次计算结果的局部变量，变成一个计算它的函数（通常是一个方法或 getter），使其他代码可以使用这项计算，而过长的函数也变得更容易拆分。
aliases:
  - 以查询取代临时变量
  - Replace Temp with Query
tags:
  - refactoring
  - functions
  - local-variables
  - decomposition
related:
  - 提炼函数
  - 提炼变量
  - 内联变量
  - 以查询取代派生变量
  - 拆分变量
  - 过长函数
  - 命令查询分离
  - 以命令取代函数
---
# 以查询取代临时变量

## 概要

以查询取代临时变量取出一个捕获了一个表达式结果的临时局部变量，把那个表达式移进一个函数之中，并用对这个函数的调用取代对这个变量的每一次使用。这个函数是一个查询：它返回一个值，并且没有副作用。这项重构的存在主要是为了让其他重构成为可能，尤其是[提炼函数](../提炼函数/)，因为局部变量正是让一个过长的函数难以拆开的东西。它在一个类内部效果最好，在那里查询可以读取对象的字段，而不必接收参数。

## 动机

临时变量感觉上是无害的，而许多临时变量也确实如此。一个方法顶部的 `const basePrice = this.quantity * this.itemPrice` 为一个想法命名，并避免了重复算术运算。问题在你试图拆分这个方法时才会显现出来。

当你提炼一段代码时，它读取的每一个局部变量都会变成一个参数，而它写入的每一个局部变量都会变成一个返回值。一个带有六个临时变量的四十行方法，可能会把每一次提炼都变成一个带有五个参数的函数，而这常常比你开始时的情况更糟。Fowler 在 *Refactoring* 中的观察是，临时变量是过长的方法抗拒分解的主要原因，而把它们变成查询就消除了这种抗拒。一旦 `basePrice` 成为对象上的一个方法，任何被提炼出来的代码片段都可以自己调用 `this.basePrice`；不需要传递任何东西。

第二个好处是复用。一个临时变量只在声明它的那个函数内部可见。如果这个类的三个方法都需要同样的计算，那么每一个都会以内联的方式重新计算它，而且常常带着细小的差异。一个查询方法是一个单一的定义，类中的每一个方法都可以使用它，而如果规则改变了，只有一个地方需要修改。

第三个更微妙的好处是数据流的清晰。一个用 `let` 声明、并在好几个地方被赋值的变量，迫使读者在整个函数中追踪它的值。一个查询没有历史：它的含义总是相同的。用查询取代临时变量，会把代码推向[引用透明](https://en.wikipedia.org/wiki/Referential_transparency)的风格，在那里一个表达式可以被它的值所取代，而不改变行为。

这项重构有一些你必须尊重的限制：

- **变量必须只被计算一次，并且从不被重新赋值。** 如果一个临时变量在好几个地方被赋值，那它实际上是共享一个名称的好几个变量；先应用[拆分变量](../拆分变量/)。
- **在你使用它的上下文之内，计算每一次被调用时都必须给出同样的答案。** 一个拍下 `Date.now()`、一个随机数或者一个可变集合在一个循环修改它之前的当前状态的快照的临时变量，不能简单地变成一个查询，因为以后调用它会给出一个不同的结果。
- **查询必须没有副作用。** 这就是[命令查询分离](../命令查询分离/)的实际应用。如果表达式会改变状态，就先用[将查询函数和修改函数分离](../将查询函数和修改函数分离/)把修改分离出来。

常见的反对意见是性能：现在每一次调用查询时，计算都会运行，而不是只运行一次。在几乎所有的业务代码中，这都无关紧要，而 Fowler 明确表示，你应当先为了清晰而重构，以后再进行性能分析。如果性能分析器后来表明某个查询是热点，你可以缓存它，而在一个分解良好的类中这样做，比在一个纠缠的方法中容易得多。

## 做法

1. **检查这个变量在被使用之前就已经确定，并且计算它的代码每一次都返回同样的值。** 查找重新赋值、对在赋值与使用之间会改变的可变状态的读取，以及带有副作用的调用。
2. **如果这个变量还不是只读的，就让它成为只读的**（在 TypeScript 中使用 `const`），然后编译。编译器会告诉你任何隐藏的重新赋值。
3. **测试。**
4. **把赋值语句的右侧提炼为一个函数。** 如果你在一个类之中，就让它成为一个方法或一个 getter，使它可以读取字段。使用[提炼函数](../提炼函数/)，而如果表达式读取了其他的临时变量，要么把它们作为参数传入，要么先用查询取代那些临时变量，从最内层的依赖开始向外进行。
5. **测试。**
6. **使用[内联变量](../内联变量/)移除临时变量**，用对新函数的一次调用取代对这个变量的每一次读取。
7. **测试，然后提交。**

对每一个你想要移除的临时变量重复上述步骤。顺序很重要：从那些只依赖于字段和参数的临时变量开始，然后再处理依赖于它们的临时变量。

## 示例

一个联合办公空间为会员的会议室预订计费。预订上的定价方法已经长出了好几个临时变量。

```typescript
type MembershipTier = "basic" | "pro" | "enterprise";

interface Room {
  name: string;
  hourlyRateCents: number;
  seats: number;
}

export class Booking {
  constructor(
    readonly room: Room,
    readonly start: Date,
    readonly end: Date,
    readonly tier: MembershipTier,
  ) {}

  priceCents(): number {
    const hours = (this.end.getTime() - this.start.getTime()) / 3_600_000;
    const basePrice = Math.round(hours * this.room.hourlyRateCents);
    let discountRate: number;
    if (this.tier === "enterprise") discountRate = 0.25;
    else if (this.tier === "pro") discountRate = 0.1;
    else discountRate = 0;
    const discount = Math.round(basePrice * discountRate);
    const peakSurcharge = this.start.getHours() >= 9 && this.start.getHours() < 17
      ? Math.round(basePrice * 0.15)
      : 0;
    return basePrice - discount + peakSurcharge;
  }
}
```

与此同时，开票模块需要可计费的小时数和折扣，以便在明细行上显示，所以它复制了同样的算术运算。那个重复就是触发因素。

**第 1 步：小时数。** 它只依赖于字段，只被赋值一次，并且已经是 `const` 了。把它提炼为一个 getter，然后内联这个临时变量。

```typescript
  get hours(): number {
    return (this.end.getTime() - this.start.getTime()) / 3_600_000;
  }
```

**第 2 步：basePrice。** 现在它只依赖于 `this.hours` 和一个字段。

```typescript
  get basePriceCents(): number {
    return Math.round(this.hours * this.room.hourlyRateCents);
  }
```

**第 3 步：discountRate。** 这一个是在三个分支中被赋值的一个 `let`，看起来像是不符合条件。其实不然：这些分支是互斥的，所以这个变量恰好只得到一个值。做法的第 2 步，让它成为 `const`，会迫使你把它重写为一个单一的表达式，而这正是你本来就想要的。

```typescript
  get discountRate(): number {
    switch (this.tier) {
      case "enterprise":
        return 0.25;
      case "pro":
        return 0.1;
      case "basic":
        return 0;
    }
  }
```

因为 `tier` 是一个联合类型，TypeScript 的穷尽性检查接受这个没有 default 分支的 `switch`，而如果添加了一个没有费率的新等级，它将无法编译。

**第 4 步：折扣和高峰附加费。**

```typescript
  get discountCents(): number {
    return Math.round(this.basePriceCents * this.discountRate);
  }

  get isPeak(): boolean {
    const hour = this.start.getHours();
    return hour >= 9 && hour < 17;
  }

  get peakSurchargeCents(): number {
    return this.isPeak ? Math.round(this.basePriceCents * 0.15) : 0;
  }
```

`isPeak` 内部的 `hour` 临时变量保留了下来。它局限于一个很小的函数之内，被使用了两次，并且从不妨碍提炼。以查询取代临时变量是一个用于疏通分解的工具，而不是一条所有局部变量都不好的规则。

**之后。** 定价方法只有一行，而开票模块使用的是同样的查询，而不是它自己的副本。

```typescript
  priceCents(): number {
    return this.basePriceCents - this.discountCents + this.peakSurchargeCents;
  }

// invoice.ts
export function invoiceLine(b: Booking): string {
  const money = (cents: number) => (cents / 100).toFixed(2);
  return [
    `${b.room.name}, ${b.hours.toFixed(1)} h`,
    `base ${money(b.basePriceCents)}`,
    b.discountCents > 0 ? `member discount -${money(b.discountCents)}` : "",
    b.peakSurchargeCents > 0 ? `peak +${money(b.peakSurchargeCents)}` : "",
    `total ${money(b.priceCents())}`,
  ].filter(Boolean).join(" | ");
}

const booking = new Booking(
  { name: "Harbor Room", hourlyRateCents: 4_000, seats: 8 },
  new Date(2026, 4, 12, 10, 0),
  new Date(2026, 4, 12, 12, 30),
  "pro",
);
console.log(invoiceLine(booking));
// Harbor Room, 2.5 h | base 100.00 | member discount -10.00 | peak +15.00 | total 105.00
```

`basePriceCents` 现在在每一个发票明细行中都会被计算好几次。那只是寥寥几次乘法。如果它真的变得重要，你可以在构造函数中把这些值计算一次，因为每一个字段都是 `readonly` 的，而预订从不改变；查询让这个修改局限于一个类之内。

## 何时使用

- **当一个临时变量挡在你和一次提炼之间时。** 如果提炼一段代码需要把一个临时变量作为参数传入，那么把这个临时变量变成一个查询，就能让被提炼出来的函数改为调用它。
- **当同样的计算出现在一个类的好几个方法之中时**，每一个都有它自己的局部副本。一个查询就能取代它们全部。
- **当其他类需要这个中间值时。** 一个公共的 getter 可以干净地暴露 `discountCents`，而在以前，调用方必须重复这段逻辑，或者方法必须返回一个元组。
- **当临时变量是对象状态的一个不可变的推导时。** 在构造之后从不改变的字段是查询的理想输入。
- **当你准备移动逻辑时。** 一个查询方法可以通过[搬移函数](../搬移函数/)被移到另一个类之中；而一个方法中间的临时变量则不能。

## 何时不使用

- **当这个变量是一张快照时。** 如果临时变量捕获的是在函数中稍后会改变的状态，例如一次取款之前的余额，或者一个请求开始时的 `Date.now()`，那么这个临时变量是在有意地冻结一个时刻。一个查询会返回新的值，从而改变行为。
- **当计算代价高昂、并且在一个循环中被反复调用时。** 一个会访问数据库、网络或者扫描一个大型集合的查询，不应该在原本由一个临时变量求值一次的地方被调用一千次。保留这个临时变量，或者显式地缓存结果。
- **当计算有副作用时。** 一个保存着 `queue.pop()` 或 `counter.next()` 的结果的临时变量，无法在不再次触发副作用的情况下变成一个查询。
- **当函数已经很小时。** 在一个只有一个临时变量的十行函数中，临时变量是更清晰的选择。[提炼变量](../提炼变量/)的存在正是为了添加有帮助的临时变量。
- **在类之外，当查询需要许多参数时。** 在普通函数中，查询无法读取字段，所以每一个输入都会变成一个参数。如果替代品需要四个实参，收获就很小了；考虑使用[函数组合成类](../函数组合成类/)或[以命令取代函数](../以命令取代函数/)，以得到一个查询可以读取其字段的对象。

## 逆向重构

Fowler 的目录中没有直接的逆操作。朝另一个方向最接近的手法是[提炼变量](../提炼变量/)，它为一个表达式引入一个具名的临时变量，以及[内联函数](../内联函数/)，它把一个查询合并回它的调用方之中。当一个查询最终被证明不值得拥有它自己的名称时，两者合起来可以撤销这项重构。

## 相关模式

- [提炼函数](../提炼函数/)：这项重构通常所疏通的重构，也是它在第 4 步中使用的机制。
- [内联变量](../内联变量/)：最后一步，一旦查询存在了，就移除临时变量。
- [提炼变量](../提炼变量/)：相反的方向，当一个查询显得小题大做时，在局部为一个表达式命名。
- [以查询取代派生变量](../以查询取代派生变量/)：同一种思想，应用于字段而不是局部变量，移除重复了一项计算的可变状态。
- [拆分变量](../拆分变量/)：当一个临时变量因为不止一个目的而被赋值时的前提步骤。
- [过长函数](../过长函数/)：这项重构有助于治愈的代码异味。
- [命令查询分离](../命令查询分离/)：让查询可以被随心所欲地频繁调用而保持安全的原则。
- [以命令取代函数](../以命令取代函数/)：当没有一个可供查询栖身的类时，把一个函数的局部变量变成字段。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 7 章“Encapsulation”介绍了以查询取代临时变量及其做法。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Temp with Query”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceTempWithQuery.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的条目，列在“Composing Methods”一章之中。
- Kent Beck，*Smalltalk Best Practice Patterns*，Prentice Hall，1997 年。组合方法（Composed Method）和解释性临时变量（Explaining Temporary Variable）模式阐明了临时变量何时有帮助、何时会碍事。
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。关于局部变量、字段以及计算值与存储值之间的权衡的讨论。
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。让查询保持没有副作用的命令查询分离原则的来源。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。Compose Method 建立在移除阻碍提炼的临时变量的基础之上。
- Wikipedia，“Referential transparency”。<https://en.wikipedia.org/wiki/Referential_transparency>
- Wikipedia，“Code refactoring”。<https://en.wikipedia.org/wiki/Code_refactoring>
