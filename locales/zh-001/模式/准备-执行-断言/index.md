---
title: 准备-执行-断言
slug: 准备-执行-断言
category: testing
kind: pattern
summary: 把每一个测试都布局为三个可见的块：设置情境、执行被测试的那一件事、检查结果，使任何读者都能一眼看出在测试什么。
aliases:
  - AAA
  - 3A
tags:
  - unit-testing
  - test-structure
  - readability
related:
  - 假定-当-那么
  - 四阶段测试
  - 自定义断言
  - 测试数据生成器
  - 新鲜夹具
  - 参数化测试
  - 测试驱动开发
---
# 准备-执行-断言

## 概要

准备-执行-断言（AAA）把一个测试的主体组织为按固定顺序排列的三个块：准备测试所需要的对象和数据，通过调用被测试的那一个行为来执行，并断言预期的结果确实发生了。这些块在视觉上是分开的，通常用一个空行，有时用注释。它是[单元测试](https://en.wikipedia.org/wiki/Unit_testing)中使用最广泛的布局，因为它让一个测试的目的在几秒钟之内就能被读懂。

## 别名

AAA，或者“3A”，这是 Bill Wake 在 2001 年描述这个模式时所使用的名称。

## 意图

让每一个测试都讲述一个简短的、可预测的故事，使读者无需逐行阅读测试，就能找到被测试的行为、它所依赖的前置条件以及它所检查的期望。

## 问题

设想一个库存服务的测试文件，它已经增长了两年。一个测试接收库存，预留一些，检查可用数量，再次预留，检查错误，释放一个预留，然后再检查一次可用数量。另一个测试在中途，在关于另一个对象的两个断言之后，才创建库存。第三个测试在一个 `assert.equal` 参数之内调用被测试的方法，所以调用和检查是同一行，读者必须弄清楚哪一部分是行为，哪一部分是期望。

当这些测试中的一个在持续集成中失败时，值班人员打开这个文件，在 40 行交织在一起的设置、调用和检查的中间看到一行红色。失败是在第一次预留还是第二次？状态错误是因为被测试的行为，还是因为更早的某一步？没有调试器，谁也说不清。更糟糕的是，没有人能说出这个测试是*为了*什么，所以没有人知道正确的修复应该在代码中还是在测试中。

根本原因并不是被测试的代码不好。而是测试没有一致的形状。每一个测试都是按照它的作者碰巧想到的顺序编写的，而每一个测试都做了好几件事。

## 背景与制约因素

- **测试被阅读的次数远多于被编写的次数。** 它们在代码评审时、在失败时，以及在有人想知道一个类应当如何使用时被阅读。
- **一个测试应当检查一个行为。** 一个演练了三个行为的测试会因为三个原因而失败，而且没有清晰地记录其中任何一个。
- **设置常常很长；行动则很少长。** 那一行有意思的代码很容易在准备工作中迷失。
- **一致性降低了阅读的代价。** 如果一个代码库中的每一个测试都有同样的形状，读者的目光就会直接落到中间的块上。
- **有些行为产生一个值，有些改变状态，有些抛出异常。** 这种结构必须对这三种情况都有效。
- **繁文缛节也是一种代价。** 在一个三行的测试上强制添加注释和辅助层只会增加噪声。

## 解决方案

把每一个测试写成三个块，按照这个顺序，并让它们彼此分开：

- **准备。** 创建[被测系统](https://en.wikipedia.org/wiki/System_under_test)（SUT）、它的协作者以及输入数据。让 SUT 进入场景所需要的状态。这里的任何东西都不应当是你正在测试的东西。
- **执行。** 调用被测试的行为，最好是在单个语句中。把返回值或抛出的错误捕获到一个变量中。
- **断言。** 检查结果：返回的值、SUT 的新状态，或者与一个协作者的交互。只对由执行所导致的东西进行断言。

块之间的一个空行通常就足够了。诸如 `// Arrange` 之类的注释在块很长时或者在一个团队正在养成这个习惯时会有帮助，而当每一个块都只有一行时就成了噪声。

让这个模式起作用的规则很简短。每一个测试恰好有一次执行。断言永远不会出现在执行之前（除了检查准备情况的守卫断言，它们属于准备块的末尾）。而执行块不包含任何设置和检查，使读者可以指着它说“这就是这个测试的内容”。

## 结构

```mermaid
flowchart LR
    A["Arrange: build SUT, collaborators, inputs"] --> B["Act: call one behavior"]
    B --> C["Assert: check result, state, or interactions"]
```

流程严格地从左到右进行一次。如果你发现自己想要一个从断言指回执行的箭头，那你就把两个测试写成了一个，而解药是把它们拆开。准备块可以和场景所需要的一样长，不过一个长的准备块是一个提示，提示你应该提取一个构建器或一个夹具辅助函数。执行块应当短到可以一眼读完。

## 示例

下面的库存服务为一个网上商店跟踪现有库存和预留。它接受一个时钟函数，使测试可以控制时间。

```typescript
type Sku = string;

export class OutOfStockError extends Error {
  constructor(readonly sku: Sku, readonly requested: number, readonly available: number) {
    super(`Cannot reserve ${requested} of ${sku}; only ${available} available`);
    this.name = "OutOfStockError";
  }
}

export interface Reservation {
  id: string;
  sku: Sku;
  quantity: number;
  expiresAt: Date;
}

export class Inventory {
  private readonly onHand = new Map<Sku, number>();
  private readonly reserved = new Map<Sku, number>();
  private nextId = 1;

  constructor(private readonly now: () => Date, private readonly holdMinutes = 15) {}

  receive(sku: Sku, quantity: number): void {
    this.onHand.set(sku, (this.onHand.get(sku) ?? 0) + quantity);
  }

  available(sku: Sku): number {
    return (this.onHand.get(sku) ?? 0) - (this.reserved.get(sku) ?? 0);
  }

  reserve(sku: Sku, quantity: number): Reservation {
    const available = this.available(sku);
    if (quantity > available) throw new OutOfStockError(sku, quantity, available);
    this.reserved.set(sku, (this.reserved.get(sku) ?? 0) + quantity);
    const expiresAt = new Date(this.now().getTime() + this.holdMinutes * 60_000);
    return { id: `res-${this.nextId++}`, sku, quantity, expiresAt };
  }
}
```

下面是问题一节所描述的那种测试。它能工作，但它测试了三个行为，并把设置、行动和检查交织在一起：

```typescript
test("inventory works", () => {
  const inventory = new Inventory(() => new Date("2026-03-01T10:00:00Z"));
  inventory.receive("KETTLE-01", 10);
  assert.equal(inventory.reserve("KETTLE-01", 3).quantity, 3);
  assert.equal(inventory.available("KETTLE-01"), 7);
  assert.throws(() => inventory.reserve("KETTLE-01", 8));
  inventory.receive("KETTLE-01", 5);
  assert.equal(inventory.reserve("KETTLE-01", 8).expiresAt.toISOString(), "2026-03-01T10:15:00.000Z");
});
```

按行为拆分，并以准备-执行-断言的方式布局之后，同样的覆盖范围读起来就像一份规约。这些测试使用 Node 内置的测试运行器和严格断言：

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { Inventory, OutOfStockError } from "./inventory.js";

const tenAm = () => new Date("2026-03-01T10:00:00Z");

test("reserving stock reduces what is available", () => {
  // Arrange
  const inventory = new Inventory(tenAm);
  inventory.receive("KETTLE-01", 10);

  // Act
  inventory.reserve("KETTLE-01", 3);

  // Assert
  assert.equal(inventory.available("KETTLE-01"), 7);
});

test("a reservation expires after the hold period", () => {
  const inventory = new Inventory(tenAm, 15);
  inventory.receive("KETTLE-01", 10);

  const reservation = inventory.reserve("KETTLE-01", 1);

  assert.deepEqual(reservation.expiresAt, new Date("2026-03-01T10:15:00Z"));
});

test("reserving more than is available is rejected and changes nothing", () => {
  const inventory = new Inventory(tenAm);
  inventory.receive("KETTLE-01", 2);

  const act = () => inventory.reserve("KETTLE-01", 5);

  assert.throws(act, OutOfStockError);
  assert.equal(inventory.available("KETTLE-01"), 2);
});
```

注意几个细节。第一个测试使用了注释，因为它是文件中的第一个测试，并确立了惯例；其他测试则依赖于空行。第三个测试把执行捕获为一个函数 `act`，因为 `assert.throws` 需要调用它；执行仍然是单独的、有名字的一行。而第三个测试有两个断言。这没有问题：两者描述的是一次执行的一个结果（“被拒绝并且没有改变任何东西”）。规则是每个测试一个行为，而不是每个测试一个断言。

当准备块增长时，把它移出去，而不是让它淹没执行。一个小的辅助函数让场景保持可见：

```typescript
function inventoryWith(stock: Record<Sku, number>): Inventory {
  const inventory = new Inventory(tenAm);
  for (const [sku, quantity] of Object.entries(stock)) inventory.receive(sku, quantity);
  return inventory;
}

test("reservations for one SKU do not affect another", () => {
  const inventory = inventoryWith({ "KETTLE-01": 4, "TEAPOT-02": 6 });

  inventory.reserve("KETTLE-01", 4);

  assert.equal(inventory.available("TEAPOT-02"), 6);
});
```

## 何时使用

- 几乎每一个单元测试，以及大多数用 [xUnit](https://en.wikipedia.org/wiki/XUnit) 风格框架（Jest、Vitest、Mocha、node:test、JUnit、NUnit、pytest）编写的集成测试。
- 代码评审指南，在那里一个共同的形状给了评审者一个可以检查的具体东西（“执行在哪里？”）。
- 实践[测试驱动开发](../测试驱动开发/)的团队，在那里先编写断言块再反向推进是一种常见的习惯。
- 将会被当作一个 API 应当如何调用的文档来阅读的测试。
- 重构一个遗留测试套件：沿着执行行拆分长的测试是一个安全的、机械的第一步。

## 何时不使用

- 团队之外的利益相关者必须阅读或编写的场景。[假定-当-那么](../假定-当-那么/)在领域语言中使用了同样的三段式思想，更适合那类受众。
- 需要对外部资源，例如临时文件、数据库行或服务器，进行明确清理的测试。使用增加了一个拆卸阶段的[四阶段测试](../四阶段测试/)，或者依赖于夹具钩子。
- 有意按顺序进行的工作流程测试（例如一个端到端的结账流程），在那里重点就是顺序。把它们强行塞进一次执行会隐藏步骤；改为给步骤命名。
- [基于属性的测试](../基于属性的测试/)，在那里“准备”块是一个生成器，而形状是“对于所有输入，这个属性都成立”。
- 快照测试或[批准测试](../批准测试/)，在那里断言块是与一个已批准文件的单次比较，标签几乎没有增加什么。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 读者能立即找到被测试的行为 | 鼓励更多、更小的测试，有些团队会把这当作重复而抵制 |
| 每一个测试检查一个行为，所以失败指向一个原因 | 除非你提取辅助函数，否则共享的设置会在测试之间被复制 |
| 统一的形状让代码评审更快 | 琐碎测试上的标签是噪声 |
| 长的准备块变得可见，这会推动你走向更好的夹具 | 多步骤的工作流程无法在不扭曲的情况下放进一次执行 |
| 适用于任何测试框架，不需要任何工具 | 对于有些测试所需要的清理只字未提 |

核心矛盾在于可读性与重复之间。一个演练了整个工作流程的单一测试总行数很少，却难以阅读；十个准备-执行-断言测试总体上更长，而每一个都很容易阅读。通常可读的选项会胜出，因为测试是在有东西坏掉时被阅读的，而读者正在赶时间。用[测试数据生成器](../测试数据生成器/)、[对象母亲](../对象母亲/)或者小的工厂函数来偿还重复，而不是把测试重新合并在一起。

## 实现要点

- **在可能的情况下，一次执行，一行代码。** 如果执行需要好几个语句，就问问这个 API 是否调用起来很别扭。有时测试是在告诉你一些关于设计的事情。
- **给执行的结果命名。** `const reservation = inventory.reserve(...)` 比直接对调用表达式进行断言读起来更好，并让执行和断言保持分离。
- **守卫断言属于准备。** 一个检查准备情况是否如你所想（例如一个夹具文件是否存在）的检查，应放在准备块的末尾，使它不会被误认为是结果。
- **当好几个断言描述的是一个结果时，它们是没有问题的。** 同时检查抛出的错误和未改变的状态是一个结果。检查两个无关的行为则是两个测试。一个[自定义断言](../自定义断言/)可以把相关的检查打包在一个有意义的名称之下。
- **让准备块保持诚实。** 优先为每一个测试使用一个[新鲜夹具](../新鲜夹具/)；`beforeEach` 中隐藏的共享设置会让准备块通过遗漏来撒谎。
- **用测试名称来说明“为什么”。** 按照行为和期望来命名测试（“拒绝超出可用库存的预留”），使三个块只需要展示“如何”。
- **代码检查工具可以提供帮助。** 有些检查规则会标记出没有断言的测试或者钩子中的断言；它们能捕获对这个模式最常见的破坏。
- **变化的输入属于一张表。** 当好几个测试共享一次执行、只在数据上有所不同时，一个[参数化测试](../参数化测试/)可以保持结构并去掉副本。

## 已知应用

- Bill Wake 在 2001 年于他的 XP123 网站上描述了“3A”布局，它随后在极限编程社区中传播开来。
- Microsoft 的 .NET 单元测试最佳实践明确推荐准备、执行、断言的布局。
- Vladimir Khorikov 的 *Unit Testing Principles, Practices, and Patterns* 通篇把 AAA 作为标准的测试结构，并讨论了它的变体。
- 许多 IDE 测试模板和代码生成器默认会生成 `// Arrange`、`// Act`、`// Assert` 注释。

## 相关模式

- [假定-当-那么](../假定-当-那么/)：同样的三段式形状，为行为驱动的场景用业务语言来表达。
- [四阶段测试](../四阶段测试/)：Meszaros 的表述，在验证之后增加了一个明确的拆卸阶段。
- [自定义断言](../自定义断言/)：让断言块保持简短并揭示意图。
- [测试数据生成器](../测试数据生成器/)：在对象复杂时让准备块保持简短。
- [新鲜夹具](../新鲜夹具/)：给每一个测试它自己的准备，使测试保持独立。
- [参数化测试](../参数化测试/)：在许多输入之间复用一个准备-执行-断言主体。
- [测试驱动开发](../测试驱动开发/)：AAA 测试最常被编写的实践，常常是先写断言。

## 参考文献与延伸阅读

- William C. Wake，“3A: Arrange, Act, Assert”，XP123。<https://xp123.com/3a-arrange-act-assert/>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。参见“Four-Phase Test”。<http://xunitpatterns.com/Four%20Phase%20Test.html>
- Vladimir Khorikov，*Unit Testing Principles, Practices, and Patterns*，Manning，2020 年。<https://www.manning.com/books/unit-testing>
- Microsoft，“Best practices for writing unit tests”，.NET 文档。<https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- Kent Beck，*Test-Driven Development: By Example*，Addison-Wesley，2002 年。
- Roy Osherove，*The Art of Unit Testing*，第 2 版，Manning，2013 年。
- Martin Fowler，“GivenWhenThen”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/GivenWhenThen.html>
- Wikipedia，“Unit testing”。<https://en.wikipedia.org/wiki/Unit_testing>
