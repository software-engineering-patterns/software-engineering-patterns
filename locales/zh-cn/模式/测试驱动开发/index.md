---
title: 测试驱动开发
slug: 测试驱动开发
category: testing
kind: pattern
summary: 在编写让测试通过的代码之前，先编写一个小的失败测试，然后整理设计，以短小的循环反复进行。
aliases:
  - TDD
  - 测试先行开发
  - 红-绿-重构
  - Test-First Development
  - Red-Green-Refactor
tags:
  - test-first
  - design
  - refactoring
  - extreme-programming
related:
  - 行为驱动开发
  - 测试金字塔
  - 准备-执行-断言
  - 测试替身
  - 变异测试
  - 特征测试
  - 保持简单
  - 持续集成
---
# 测试驱动开发

## 概要

测试驱动开发（TDD）是一种编写代码的方式：你为下一小段行为编写一个小的自动化测试，看着它失败，编写刚好足以让它通过的代码，然后在所有测试保持绿色的情况下改进设计。你每隔几分钟就重复一次这个循环。测试是一种副产品；主要的产品是一个由其使用方式所塑造的设计，以及持续修改它的信心。

## 别名

TDD。测试先行开发（test-first development）或测试先行编程（test-first programming），这是来自[极限编程](https://en.wikipedia.org/wiki/Extreme_programming)的更早的名称。红-绿-重构（red-green-refactor），得名于这个循环的节奏。

## 意图

从外部驱动代码的设计，一次一个具体的示例，使每一项行为在它存在之前就由一个测试来规定，并使代码在任何时刻都可以被安全地[重构](https://en.wikipedia.org/wiki/Code_refactoring)。

## 问题

一家设备租赁公司的一位开发者被要求实现滞纳金：30 分钟的宽限期，然后每开始一个小时收取 5 美元，每天最多 40 美元。这位开发者一口气写完了整个函数，大约四十行，带有针对天和小时的嵌套条件，然后在之后写了几个测试。测试在第一次运行时就通过了，这感觉很好，却证明不了什么：在代码之后编写的测试往往确认的是代码做了什么，而不是它应当做什么。两周之后，一位恰好晚了 24 小时归还一台高压清洗机的客户被收取了 40 美元，外加为一个零分钟的“已开始的小时”收取的 5 美元。修复它让人提心吊胆，因为这个函数很难阅读，而没有人确定测试演练了它的哪些分支。

更深层的问题在于设计和反馈。在测试之前编写的代码常常有隐藏的依赖（它读取系统时钟、它与数据库交谈），这让它根本就很难测试。而一个在两次运行之间编写了四十行代码的开发者，会一次性得到关于四十行代码的反馈，这让每一个错误的定位都代价高昂。

## 背景与制约因素

- **反馈的代价随距离而增长。** 一个在你犯下它几秒钟之后就被发现的错误，代价是几秒钟；一个在下周才被发现的错误，代价是一个下午。
- **事后编写的测试是有偏差的。** 它们往往编码了代码碰巧在做的事情，包括它的缺陷。
- **可测试性与良好的设计相互重叠。** 易于从一个测试中调用的代码，通常有明确的输入、很少的隐藏依赖和一个清晰的目的。
- **重构需要一张安全网。** 没有快速的测试，人们就会停止改进代码，因为每一次修改都是一场赌博。
- **小步骤感觉很慢。** 对于任何按照每小时行数来衡量的人来说，先编写测试、再编写让它通过的最简单的代码，看起来都像是额外开销。
- **并非一切都值得预先规定。** 探索性的尝试、UI 布局和一次性的脚本变化得太快，测试无法产生回报。

## 解决方案

以一个包含三个步骤的紧凑循环来工作，Kent Beck 在 *Test-Driven Development: By Example* 中描述了这个循环：

1. **红。** 为你想要的下一项行为编写一个小的测试。运行它，看着它失败。一个你从未见过它失败的测试，可能什么也没有测试。
2. **绿。** 编写让测试通过的最简单的代码。硬编码答案是允许的；下一个测试会迫使你进行泛化。
3. **重构。** 在所有测试都为绿色的情况下，改进生产代码和测试代码两者的设计：消除重复、给事物起好名字、提取函数。在每一次修改之后运行测试。

Beck 后来的总结“Canon TDD”在循环之前增加了一个步骤：保持一份你预计要覆盖的场景的**测试清单**，从中挑选一个，并在学习的过程中更新这份清单。参与者有：

- **测试清单**：一份不断更新的示例待办清单，其顺序使每一个示例都会迫使你迈出一个小的、显而易见的步骤。
- **测试**：一个可执行的示例，通常采用[准备-执行-断言](../准备-执行-断言/)的形式，小到只会因为一个原因而失败。
- **生产代码**：只为响应一个失败的测试而增长。
- **测试运行器**：在几秒钟之内运行整个测试套件，使你可以在每一次修改之后运行它。

有两种技术能让绿色步骤变得容易。*伪造*：返回一个让测试通过的常量。*三角测量*：添加第二个这个常量无法满足的示例，这会迫使你写出真正的逻辑。当实现显而易见时，就直接写出它。

## 结构

```mermaid
stateDiagram-v2
    [*] --> PickTest: choose next item from test list
    PickTest --> Red: write a failing test
    Red --> Green: write the simplest code to pass
    Green --> Refactor: all tests pass
    Refactor --> Refactor: improve design, tests stay green
    Refactor --> PickTest: list not empty
    Refactor --> [*]: list empty
```

每绕循环一圈只需要几分钟。你距离绿色永远不会超过一个小步骤，所以当某些东西意外地坏掉时，原因就在你最后写的那几行代码之中。重构是持续地、以微小的动作进行的，而不是在一个令人畏惧的“清理冲刺”中进行。

## 示例

这是用 TDD 构建的滞纳金函数。开始时的测试清单：

- 按时归还：没有费用。
- 在 30 分钟宽限期内归还：没有费用。
- 迟了 31 分钟：开始了一个小时，5 美元。
- 迟了 2 小时 10 分钟：开始了三个小时，15 美元。
- 迟了 9 小时：当天封顶为 40 美元。
- 迟了 30 小时：一整天加六个小时，70 美元。
- 恰好迟了 24 小时：40 美元，没有额外的小时。

**循环 1，红。** 第一个测试是有意设计得很简单的；它确定了函数的名称和签名。

```typescript
// test/late-fee.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { lateFeeCents } from "../src/late-fee.js";

const due = new Date("2026-03-02T17:00:00Z");
const minutesAfterDue = (minutes: number) => new Date(due.getTime() + minutes * 60_000);

test("no fee when returned on time", () => {
  assert.equal(lateFeeCents(due, due), 0);
});
```

**循环 1，绿。** `export function lateFeeCents(dueAt: Date, returnedAt: Date): number { return 0; }` 通过了，而宽限期测试无需修改就通过了，这没有问题：它记录了一条规则。

**循环 2 和 3。** 31 分钟的测试失败了。在一项宽限检查之后用 `return 500` 来伪造，让它通过了。2 小时 10 分钟的测试进行了三角测量，并迫使你写出真正的算术：

```typescript
// src/late-fee.ts, after cycle 3
export function lateFeeCents(dueAt: Date, returnedAt: Date): number {
  const lateMs = returnedAt.getTime() - dueAt.getTime();
  if (lateMs <= 30 * 60_000) return 0;
  return Math.ceil(lateMs / 3_600_000) * 500;
}
```

**重构。** 那些魔数是租赁柜台想要按门店进行调整的业务规则，所以重构步骤给它们命名，并把它们变成一个带有默认值的策略参数。所有测试都保持绿色。

**循环 4 到 6。** 9 小时的测试失败了（代码收取了 45 美元），于是添加了一个上限。30 小时的测试失败了（上限被应用于整个时间段），这迫使你把时间段拆分为若干整天和一个不完整的一天。恰好 24 小时的测试在这个设计下立即通过了，这确认了问题陈述中的那个缺陷不可能发生。这是最终的代码：

```typescript
// src/late-fee.ts
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export interface LateFeePolicy {
  graceMinutes: number;
  hourlyFeeCents: number;
  dailyCapCents: number;
}

export const STANDARD_POLICY: LateFeePolicy = {
  graceMinutes: 30,
  hourlyFeeCents: 500,
  dailyCapCents: 4_000,
};

export function lateFeeCents(
  dueAt: Date,
  returnedAt: Date,
  policy: LateFeePolicy = STANDARD_POLICY,
): number {
  const lateMs = returnedAt.getTime() - dueAt.getTime();
  if (lateMs <= policy.graceMinutes * MINUTE_MS) return 0;

  const fullDays = Math.floor(lateMs / DAY_MS);
  const startedHours = Math.ceil((lateMs % DAY_MS) / HOUR_MS);
  const partialDayFee = Math.min(startedHours * policy.hourlyFeeCents, policy.dailyCapCents);
  return fullDays * policy.dailyCapCents + partialDayFee;
}
```

以及驱动了它的测试，每一个都是在它自己的循环中添加的：

```typescript
test("no fee within the grace period", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(30)), 0);
});

test("charges one started hour just after the grace period", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(31)), 500);
});

test("charges every started hour", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(130)), 1_500);
});

test("caps the fee for a single day", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(9 * 60)), 4_000);
});

test("charges full days at the cap plus started hours", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(30 * 60)), 7_000);
});

test("exactly one day late is one capped day", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(24 * 60)), 4_000);
});

test("stores can configure their own policy", () => {
  const generous = { graceMinutes: 120, hourlyFeeCents: 300, dailyCapCents: 2_000 };
  assert.equal(lateFeeCents(due, minutesAfterDue(119), generous), 0);
  assert.equal(lateFeeCents(due, minutesAfterDue(121), generous), 900);
});
```

注意测试所施加的设计压力。因为第一个测试必须直接调用这个函数，所以函数把 `returnedAt` 作为一个参数接收，而不是读取时钟，这让每一个测试都保持确定。因为重构步骤是在代码还很小的时候进行的，所以策略在任何人提出要求之前就变成了数据，而最终的函数比那个未经测试的四十行原始版本更短。

## 何时使用

- 带有清晰规则和边界情况的业务逻辑：定价、排期、资格、计算、状态机。
- 修复一个缺陷：先编写一个重现它的失败测试，然后修复它，这样缺陷就不会悄悄地回来。
- 设计一个新模块的接口，当你希望由调用者的需求来塑造它时。
- 你预计会经常修改的代码，在那里一张快速的安全网能多次收回它的成本。
- 结对编程或群体编程，在那里测试清单和红-绿节奏能让一个小组保持一致。

## 何时不使用

- 目的在于了解某件事情是否可行的探索性尝试。扔掉这个尝试，再用测试来驱动真正的版本。
- 视觉布局和样式，在那里“正确答案”是用眼睛来判断的。视觉快照工具或人工审查更合适。
- 在一个框架或外部系统之上、本身没有任何逻辑的薄胶水代码；一个集成测试是更诚实的检查。
- 你今天就需要修改的、未经测试的遗留代码：从几次[特征测试](../特征测试/)运行开始，捕获当前的行为，然后再用测试来驱动新的部分。
- 作为一种仪式。如果测试与每一个私有方法一一对应，并在每一次重构时都会破裂，那么你测试的是实现，而不是在驱动行为。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一次小的修改都能得到快速、精确的反馈 | 一开始感觉更慢；回报来得更晚 |
| 作为副产品产生一个彻底的回归测试套件 | 与实现细节耦合的测试会成为重构的拖累 |
| 鼓励小的、解耦的、显式参数化的设计 | 过度使用模拟对象可能会产生一个只为测试而存在的设计 |
| 让重构变得常规而安全 | 需要纪律和练习才能让步骤保持很小 |
| 测试用可运行的示例记录了行为 | 它本身并不能确保你为用户构建了正确的东西 |

核心矛盾在于短期的速度与长期的可修改性之间。TDD 在每一个步骤上都花费一点时间，使以后的修改变得廉价；如果代码永远不会改变，这项投资就被浪费了。第二个矛盾存在于这项实践的内部：测试应当足够牢固地确定行为以捕获回归，却又要足够宽松以免抗拒重构。Kent Beck、Martin Fowler 和 David Heinemeier Hansson 在 2014 年进行的“Is TDD Dead?”对话，很好地展示了这种平衡会在哪里出错，尤其是通过大量的模拟。

## 实现要点

- **让测试套件保持快速。** 如果单元测试要花费超过几秒钟，循环就会瓦解。让 I/O 远离它们；参见[测试金字塔](../测试金字塔/)。
- **通过公共接口来测试行为。** 调用私有辅助方法的测试会抗拒重构。
- **有意识地选择一个流派。** “经典派”或底特律风格在可行的地方使用真实的协作者，并检查状态。“模拟派”或伦敦风格，在 Freeman 和 Pryce 的 *Growing Object-Oriented Software, Guided by Tests* 中有所描述，它由外向内地工作，并为每一个协作者使用一个[测试替身](../测试替身/)来发现接口。两者都行得通；不加思考地把它们混在一起则不行。
- **也要重构测试代码。** 重复的设置变成构建器和辅助工具；不清晰的断言变成有名字的断言。
- **在绿色时提交。** 在每一个循环之后进行小的提交，让撤销一个错误的转向变得很容易。
- **偶尔检查你的测试。** [变异测试](../变异测试/)会显示测试是否像你所认为的那样约束了代码。TDD 代码通常得分很高，因为每一行的存在都是为了通过一个测试。
- **与 BDD 区分开来。** [行为驱动开发](../行为驱动开发/)是从 TDD 中发展出来的；它把词汇从“测试”转向“行为”，并增加了就示例与业务干系人进行的协作。TDD 是一种程序员的设计技术；BDD 是一个团队就要构建什么达成一致的方式。

## 已知应用

- Kent Beck 在 20 世纪 90 年代后期通过极限编程普及了这项实践，并在 2002 年写出了权威的著作。
- xUnit 框架家族（SUnit、JUnit、NUnit 及其后代，包括 Node 内置的 `node:test`）是与 TDD 一同成长起来的。
- Steve Freeman 和 Nat Pryce 描述了一种由外向内、由模拟驱动的变体，它建立在伦敦多年的实践之上。
- 许多团队主要把 TDD 用于修复缺陷：即使新功能不是由测试驱动的，每一个缺陷在修复之前也都会得到一个失败的测试。

## 相关模式

- [行为驱动开发](../行为驱动开发/)：TDD 的一个分支，聚焦于行为以及与业务方共享的语言。
- [测试金字塔](../测试金字塔/)：TDD 自然地用快速的单元测试填满它宽阔的底座。
- [准备-执行-断言](../准备-执行-断言/)：在红色步骤中编写的每一个测试的通常形态。
- [测试替身](../测试替身/)：隔离被测单元，是模拟派风格的核心。
- [变异测试](../变异测试/)：衡量所产生的测试对代码的约束程度。
- [特征测试](../特征测试/)：当代码已经存在却没有测试时的起点。
- [保持简单](../保持简单/)：绿色步骤中的“可能行得通的最简单的东西”直接应用了它。
- [持续集成](../持续集成/)：依赖于 TDD 所产生的快速、可信的测试套件。

## 参考文献与延伸阅读

- Kent Beck，*Test-Driven Development: By Example*，Addison-Wesley，2002 年。<https://www.informit.com/store/test-driven-development-by-example-9780321146533>
- Kent Beck，“Canon TDD”，Software Design: Tidy First?，2023 年。<https://newsletter.kentbeck.com/p/canon-tdd>
- Kent Beck 与 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。<https://growing-object-oriented-software.com/>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“TestDrivenDevelopment”，martinfowler.com，2023 年。<https://martinfowler.com/bliki/TestDrivenDevelopment.html>
- Martin Fowler、Kent Beck 和 David Heinemeier Hansson，“Is TDD Dead?”，martinfowler.com，2014 年。<https://martinfowler.com/articles/is-tdd-dead/>
- Martin Fowler，“Mocks Aren't Stubs”，martinfowler.com。<https://martinfowler.com/articles/mocksArentStubs.html>
- Wikipedia，“Test-driven development”。<https://en.wikipedia.org/wiki/Test-driven_development>
