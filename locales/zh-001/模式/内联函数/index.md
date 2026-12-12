---
title: 内联函数
slug: 内联函数
category: refactorings
kind: refactoring
summary: 当函数体和名称一样清晰、或者间接层已经不再物有所值时，用函数体取代对一个函数的调用，然后删除这个函数。
aliases:
  - 内联函数
  - 内联方法
  - Inline Method
tags:
  - refactoring
  - readability
  - functions
  - indirection
related:
  - 提炼函数
  - 内联变量
  - 冗赘的元素
  - 中间人
  - 移除中间人
  - 内联类
  - 改变函数声明
  - 夸夸其谈通用性
---
# 内联函数

## 概要

内联函数用一个函数的函数体取代对这个函数的每一次调用，然后删除这个函数。当一个函数的名称没有告诉读者任何它的函数体还没有说出的东西时，当一条函数链只是委托给下一个函数时，或者作为一个临时步骤，在再次提炼之前重新组合拆分得很糟糕的代码时，你会使用它。它是[提炼函数](../提炼函数/)的逆操作，而在 Martin Fowler 的 *Refactoring* 第 1 版中，它被称为 Inline Method（内联方法）。

## 动机

小而命名良好的函数通常是送给读者的一份礼物。每一个名称都解释了意图，而你只有在关心细节时才会打开函数体。但间接层是有代价的。每一个函数都是又一个需要学习的名称，“转到定义”中又一次跳转，以及又一个让读者怀疑是否有什么微妙之事在发生的地方。当一个函数的函数体已经和它的名称一样清晰时，这个函数的代价就超过了它的回报，你应当把它合并到它的调用方之中。

Fowler 在 *Refactoring* 第 2 版中给出了进行内联的三个主要理由：

- **函数体和名称一样清晰。** 一个名为 `isPaid(order)`、函数体为 `order.status === "paid"` 的函数，增加了一次跳转，却没有增加含义。如果这个表达式本身读起来就很好，就让它自立。
- **间接层已经堆积起来了。** 经过好几轮修改而演化出来的代码，常常最终会有一些函数调用函数、再调用函数，每一层都把它的实参直接传递下去。读者必须走完这条链，才能找到那一行真正做事情的代码。这是函数层面上的[冗赘的元素](../冗赘的元素/)异味，而在类的层面上，它变成了[中间人](../中间人/)。
- **你想要重新组合。** 有时一组函数是沿着错误的线条拆分的。最快的修复是把它们全部内联成一个大函数，看一看整体，然后沿着更好的边界再次[提炼](../提炼函数/)。Kent Beck 在 *Tidy First?* 中把这个手法的前一半称为“One Pile”（堆成一堆）：当这些片段令人困惑时，在再次拆分它们之前先把它们放回到一起。

内联也是其他重构之后一种常见的清理。如果你使用了带有一个迁移包装器的[改变函数声明](../改变函数声明/)，旧的函数就变成了一个薄薄的转发器，而内联函数就是在调用方迁移过去之后移除它的方式。如果一个抽象是为了一个从未到来的未来而添加的，那么内联它就是对[夸夸其谈通用性](../夸夸其谈通用性/)的一个直接回应。

注意，这是一个面向人类读者的源代码层面的重构。它与性能关系不大。编译器和 JavaScript 引擎已经在热点调用点上进行了[内联展开](https://en.wikipedia.org/wiki/Inline_expansion)，所以你很少能通过手工内联来获得速度。为了清晰而内联，而为了速度而内联之前要先进行测量。

## 做法

以小步进行，每一步之后都运行测试。一些编辑器，例如 JetBrains WebStorm，为函数提供了一个自动的“Inline”操作，可以处理简单的情况，但你仍然应当理解它做了什么，以便审查结果。

1. **检查这个函数不是多态的。** 如果它是一个被子类重写的方法，或者是一个调用方通过接口来访问的接口实现，你就无法内联它：调用点并不知道哪一个函数体会运行。只内联那些恰好只有一个实现的函数。
2. **找到所有的调用方。** 使用你的编辑器的“查找所有引用”而不是文本搜索，因为文本搜索会遗漏通过别名进行的调用，还会找到恰好同名的无关函数。如果这个函数是从一个已发布的包中导出的，你并不能控制每一个调用方；参见下面的“何时不使用”列表。
3. **用函数体取代每一次调用。** 在进行的过程中用实参替换形参。如果一个形参被使用了不止一次，而实参是一个有副作用或真实成本的表达式，就先把它赋给一个局部变量，使它恰好只被求值一次。
4. **每一次替换之后都进行测试。** 你不必一口气内联每一次调用。一次内联一个调用，并在它们之间进行提交，可以让每一步都极易评审。
5. **一旦不再有任何调用方，就移除函数定义。** 再次运行测试。

有几件事会让替换变得更难，每一件都值得花点心思：

- **提前返回。** 函数体中间的一个 `return`，一旦被内联，就会从调用方返回。先把函数体重新组织成一个单一的表达式或一次条件赋值，或者断定这个函数不是一个好的候选。
- **递归。** 一个递归函数无法被内联到它自己之中；让它保持为一个函数。
- **`this` 和闭包。** 一个方法体会引用 `this`，而一个嵌套函数可能会捕获局部变量。当你把函数体移进另一个类或模块中的一个调用方时，那些引用需要被重写，而私有成员可能根本无法从那里访问。
- **求值顺序。** 一次函数调用会在运行函数体之前对它所有的实参求值。内联之后，一个实参表达式可能会更晚运行，或者如果它最终位于 `&&` 的右侧，就可能根本不运行。只有当实参有副作用时这才重要，而这正是一个值得检查的理由。

如果函数体复杂到这些问题堆积起来，Fowler 的建议是停下来：一个难以内联的函数，很可能就是一个值得存在的函数。

## 示例

下面是一个仓库系统中的履约服务的一部分。它在好几个拉取请求中不断增长，每一个都添加了一个小的辅助函数，而现在要读懂 `release`，就意味着要打开五个函数才能找到两行逻辑。

```typescript
type OrderStatus = "pending" | "paid" | "shipped" | "canceled";

interface OrderLine {
  sku: string;
  quantity: number;
}

interface Order {
  id: string;
  status: OrderStatus;
  onHold: boolean;
  warehouseId: string;
  lines: OrderLine[];
}

interface InventoryClient {
  reserve(warehouseId: string, sku: string, quantity: number): Promise<void>;
}

export class FulfillmentService {
  constructor(private readonly inventory: InventoryClient) {}

  async release(order: Order): Promise<boolean> {
    if (!this.canRelease(order)) return false;
    await this.reserveStock(order);
    return true;
  }

  private canRelease(order: Order): boolean {
    return this.isReleasable(order);
  }

  private isReleasable(order: Order): boolean {
    return this.isPaid(order) && this.isNotOnHold(order);
  }

  private isPaid(order: Order): boolean {
    return order.status === "paid";
  }

  private isNotOnHold(order: Order): boolean {
    return !order.onHold;
  }

  private async reserveStock(order: Order): Promise<void> {
    await this.doReserve(order.warehouseId, order.lines);
  }

  private async doReserve(warehouseId: string, lines: OrderLine[]): Promise<void> {
    for (const line of lines) {
      await this.inventory.reserve(warehouseId, line.sku, line.quantity);
    }
  }
}
```

这些函数中有一些配得上它们的名称，有一些则不然。`canRelease` 是对 `isReleasable` 的一次纯粹的直通。`isPaid` 和 `isNotOnHold` 包装的是读起来已经像英语一样的表达式。`doReserve` 是一个经典的“do”辅助函数，`reserveStock` 转发给它，却没有增加任何东西。

**第 1 步：内联直通函数。** `canRelease` 只有一个调用方，并且没有被重写（它是私有的，而这个类并不是为子类化而设计的）。用它的函数体取代这次调用，运行测试，然后删除它。

```typescript
async release(order: Order): Promise<boolean> {
  if (!this.isReleasable(order)) return false;
  await this.reserveStock(order);
  return true;
}
```

**第 2 步：内联微不足道的谓词。** 用 `isReleasable` 内部的每一次调用所包装的表达式取代它。两个实参都没有副作用，所以求值顺序并不重要。

```typescript
private isReleasable(order: Order): boolean {
  return order.status === "paid" && !order.onHold;
}
```

注意我们保留了 `isReleasable`。它把两条规则组合成了一个业务概念，“这个订单可以离开仓库”，而这个概念很可能会增长（欺诈检查、地址验证）。这个名称说出了函数体没有说出的东西。

**第 3 步：内联转发器。** `doReserve` 把订单的各个部分作为独立的参数来接收。当你内联它时，用 `order.warehouseId` 和 `order.lines` 替换这些形参。

```typescript
export class FulfillmentService {
  constructor(private readonly inventory: InventoryClient) {}

  async release(order: Order): Promise<boolean> {
    if (!this.isReleasable(order)) return false;
    await this.reserveStock(order);
    return true;
  }

  private isReleasable(order: Order): boolean {
    return order.status === "paid" && !order.onHold;
  }

  private async reserveStock(order: Order): Promise<void> {
    for (const line of order.lines) {
      await this.inventory.reserve(order.warehouseId, line.sku, line.quantity);
    }
  }
}
```

调用方看不出任何区别，而从外部看，一次重构就应该是这种感觉：

```typescript
const inventory: InventoryClient = {
  async reserve(warehouseId, sku, quantity) {
    console.log(`reserve ${quantity} x ${sku} in ${warehouseId}`);
  },
};

const service = new FulfillmentService(inventory);
const released = await service.release({
  id: "ORD-2201",
  status: "paid",
  onHold: false,
  warehouseId: "WH-EAST",
  lines: [
    { sku: "BOLT-M8", quantity: 200 },
    { sku: "NUT-M8", quantity: 200 },
  ],
});
console.log(released); // true
```

这个类从七个成员减少到了四个，而每一个剩下的函数都有一个增加了信息的名称。读者现在无需离开屏幕就能看到完整的放行规则。

**关于重新组合的一点说明。** 假设 `reserveStock` 和一个兄弟函数 `releaseStock` 各自沿着随意的线条被拆分成了三个辅助函数（“验证”、“构建请求”、“发送”）。把这六个函数全部内联到它们的两个父函数之中，常常会揭示出真正的接缝是不同的：也许两者共享一个“按仓库对商品行进行分组”的步骤，它值得成为一个函数。先内联，看一看整体，然后再次提炼。绕道经过一个更大的函数，通常比试图在原地重新排列那些小片段更快。

## 何时使用

- **当函数体和名称说得一样清楚时。** 一个包装着一个读起来很自然的表达式（`order.lines.length === 0`、`!user.disabled`）的单行函数通常可以去掉，除非这个名称捕捉到了一个表达式所没有的领域概念。
- **当函数只是转发给其他函数时。** 一条每一层都把同样的实参传给下一层的链，增加了跳转，却没有增加含义。把它折叠起来，使读者一步就能到达逻辑。
- **当一组函数是沿着错误的边界拆分的时。** 把它们内联回一个地方，然后沿着整体所揭示的接缝再次提炼。
- **当移除一个迁移包装器时。** 在一次[改变函数声明](../改变函数声明/)迁移之后，旧的名称是一个转发器。把它内联到任何剩下的调用方之中，然后删除它。
- **当清理那些为一个没有到来的未来而构建的抽象时。** 一个只有一个实现、也没有第二个实现的前景的策略钩子，是一个候选。参见[夸夸其谈通用性](../夸夸其谈通用性/)。
- **当一个函数命名糟糕、而你又找不到一个好名称时。** 有时诚实的做法是内联它，在上下文中看一看代码，然后决定是否存在一种更好的提炼方式。

## 何时不使用

- **当这个函数是多态的时。** 如果子类重写了这个方法，或者调用方通过一个有着好几个实现的接口来访问它，那么在一个调用点上内联一个函数体，会改变其他实现的行为。
- **当这个函数是一个已发布接口的一部分时。** 你无法内联到你无法控制的调用方之中。改为用一个清晰的替代品弃用它，并且只在你自己的代码库之内进行内联。参见[API 弃用](../api-弃用/)。
- **当这个名称捕捉到了一个领域概念时。** `isEligibleForFreeShipping(order)` 今天可能只包含一次比较，但这个名称就是业务规则。内联它会把这条规则打散到各个调用点之中，而对这条规则的下一次修改就会变成[霰弹式修改](../霰弹式修改/)。
- **当有许多调用方、而函数体又不是微不足道的时。** 把一个五行的函数体内联到二十个地方，会制造出[重复代码](../重复代码/)。只有当函数体短到重复无伤大雅时才进行内联。
- **当函数体有提前返回、递归或者对私有状态的大量使用时。** 这些会让替换容易出错。如果内联需要先重新组织函数体，就问一问这个函数是否在做一项真正的工作。
- **当动机是速度时。** 引擎已经会内联热点调用。只有当性能分析器表明调用本身就是成本所在时，才为了性能而手工内联，而这很少见。

## 逆向重构

[提炼函数](../提炼函数/)是它确切的逆操作：它取出一段代码，给它一个名称，然后用一次调用取代它。两者常常一起使用。内联一组令人困惑的函数以看清整体，然后沿着更好的线条再次提炼。如果你发现自己正在内联一个你上周才提炼出来的函数，那并不是一次失败；那是学习一段代码中真正的接缝在哪里的正常节奏。

## 相关模式

- [提炼函数](../提炼函数/)：逆操作，也是内联之后为了重新组合而自然而然的下一步。
- [内联变量](../内联变量/)：针对一个其名称没有给它的表达式增加任何东西的局部变量的同一种想法。
- [冗赘的元素](../冗赘的元素/)：一个做得太少、不足以证明自身存在的函数或类的代码异味。
- [中间人](../中间人/)：过度转发在类层面上的版本，由[移除中间人](../移除中间人/)来治疗。
- [内联类](../内联类/)：把一个做得太少的类合并到另一个类之中，就像内联函数对函数所做的那样。
- [改变函数声明](../改变函数声明/)：它的迁移步骤会留下由内联函数来移除的转发器。
- [夸夸其谈通用性](../夸夸其谈通用性/)：为想象中的需求而添加的间接层是内联的一个常见目标。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 6 章把内联函数与提炼函数放在一起介绍。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Inline Function”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/inlineFunction.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的“Inline Method”条目。
- Kent Beck，*Tidy First? A Personal Exercise in Empirical Software Design*，O'Reilly Media，2023 年。“One Pile”整理手法：在重新组织之前，先把散落的片段聚集到一起。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。把内联作为好几种以模式为导向的重构中的一个步骤，包括“Inline Singleton”。
- Martin Fowler，“FunctionLength”，martinfowler.com，2016 年。支持小的、揭示意图的函数的论证，它也告诉你什么时候一个函数配不上它的位置。<https://martinfowler.com/bliki/FunctionLength.html>
- Visual Studio Code 文档，“Refactoring”。描述了编辑器的代码操作，包括由 TypeScript 语言服务提供的重构。<https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia，“Inline expansion”。这种编译器优化与本重构相关，但又有所不同。<https://en.wikipedia.org/wiki/Inline_expansion>
- Wikipedia，“Code refactoring”。<https://en.wikipedia.org/wiki/Code_refactoring>
