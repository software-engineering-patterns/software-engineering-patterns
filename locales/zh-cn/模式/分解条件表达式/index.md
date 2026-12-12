---
title: 分解条件表达式
slug: 分解条件表达式
category: refactorings
kind: refactoring
summary: 把一个复杂的 if 语句的条件和每一个分支提炼为以其意图命名的函数，使条件判断读起来就像一条业务规则的陈述。
aliases:
  - 分解条件表达式
  - Decompose Conditional
tags:
  - refactoring
  - conditionals
  - readability
  - functions
related:
  - 提炼函数
  - 合并条件表达式
  - 以卫语句取代嵌套条件表达式
  - 以多态取代条件表达式
  - 提炼变量
  - 条件复杂度
  - 过长函数
  - 注释
---
# 分解条件表达式

## 概要

分解条件表达式取出一个其条件和分支都难以阅读的 `if` 语句，并对每一部分应用[提炼函数](../提炼函数/)：条件变成一个诸如 `isPeakPeriod(start)` 之类的函数，而每一个分支变成一个诸如 `peakCharge(session)` 之类的函数。剩下的条件判断很短，说出的是规则是什么，而不是它是如何计算的。Martin Fowler 把它放在 *Refactoring* 关于简化条件逻辑那一章的第一位，而它常常是处理任何纠缠的[条件判断](https://en.wikipedia.org/wiki/Conditional_(computer_programming))的第一步。

## 动机

条件逻辑是一个程序中最常见的复杂性来源之一。一个计算价格、决定是否发送通知或者路由一个请求的函数，通常会把它的大部分代码行花在检查以及每一项检查所触发的工作上。代码准确地告诉你在每一种情况下会发生什么，但它很少告诉你为什么。

比较一下这两行：

```typescript
if (start.getUTCDay() !== 0 && start.getUTCDay() !== 6 && start.getUTCHours() >= 16 && start.getUTCHours() < 21) {
```

```typescript
if (isPeakPeriod(start)) {
```

第一行是正确的，而你能在几秒钟之内弄清楚它的含义。第二行立刻就告诉了你，而当电力公司改变高峰时段的定义时，有一个名称显而易见的地方可以修改它。这就是这项重构的全部论点：一个很长的条件把意图（“这是高峰时段吗？”）与实现（哪些天和哪些小时）混在了一起，而为它命名就把两者分开了。

同样的道理也适用于分支。当一个 `if` 的每一条腿都是好几行算术运算时，读者必须理解两条腿才能看出决策的形态。把每一条腿提炼为一个以其目的命名的函数，例如 `peakCharge` 和 `offPeakCharge`，会留下一个一眼就能读懂的骨架。

典型的信号：

- 一个跨越好几行、或者用 `&&` 和 `||` 组合了两三个以上子句的条件。
- 一个 `if` 上方一条解释条件含义的注释（“工作日的下午是高峰时段”）。这条注释就是这个函数应该拥有的名称（参见[注释](../注释/)）。
- 长到你无法在一屏之内同时看到 `else` 和 `if` 的分支。
- 在好几个地方重复出现的同一个条件，有时还带着可能是缺陷的细微差异。
- 一个大部分长度都由条件判断构成的[过长函数](../过长函数/)。

在 Fowler 的目录中，分解条件表达式位于好几种针对条件逻辑的重构之中，而知道你要用的是哪一种是有帮助的。分解条件表达式让决策的结构保持完全不变，只是添加名称：一个条件，两个分支，同样的形态。[合并条件表达式](../合并条件表达式/)通过把好几个导致同样结果的独立检查合并成一个来改变结构。[以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)通过把特殊情况作为提前返回拉到顶部来改变结构。[以多态取代条件表达式](../以多态取代条件表达式/)通过把每一个分支移进一个类之中来彻底移除条件判断。它们常常是依次进行的：用卫语句展平，合并应该放在一起的东西，然后分解剩下的部分，使每一个剩下的条件都有一个名称。分解条件表达式是四者之中最保守的一个，这就是为什么先做它通常是安全的，也是为什么它很少需要修改测试。

检验一次分解是否成功的一个有用的方法，是把剩下的条件判断大声读给一个了解业务、却不了解代码的人听。“如果会话是在高峰时段开始的，就按高峰费率收费；否则就按非高峰费率收费”，听起来应该像是他们会说的话。如果你仍然需要翻译，那么名称还不对。

## 做法

1. **对条件应用[提炼函数](../提炼函数/)。** 用领域的语言把函数命名为一个问题或谓词：`isPeakPeriod`、`isEligibleForFreeShipping`、`requiresManualReview`。一个返回布尔值的函数是一个[谓词](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic))，而它的名称跟在“if”后面应当读起来很自然。
2. **运行测试。**
3. **对条件判断的每一个分支应用提炼函数。** 以每一个分支所产生或所做的东西为它命名，而不是以它的位置来命名（“thenBranch”不是一个名称）。
4. **运行测试。**
5. **整理结果。** 当分支很短时，`if` 语句常常会变成一个[三元](https://en.wikipedia.org/wiki/Ternary_conditional_operator)表达式或者一个单一的 return。只有当它读起来更好时才这样做。
6. **提交。**

如果条件很长、但只在局部被使用一次，那么对于第 1 步，[提炼变量](../提炼变量/)是提炼函数的一个更轻量的替代方案：`const isPeak = ...;` 为条件命名，而无需创建一个新的函数。当条件会被复用、值得拥有它自己的测试，或者属于另一个对象时，优先使用一个函数。

## 示例

一个电动汽车充电网络按千瓦时为每一次充电会话计费。在高峰时段（工作日 UTC 时间 16:00 到 21:00）适用一个更高的费率，并且没有占位费；非高峰会话使用一个较低的费率，外加电池充满之后仍然插着充电枪的按分钟收取的费用。

```typescript
interface Tariff {
  peakRatePerKwh: number; // in cents
  offPeakRatePerKwh: number;
  idleFeePerMinute: number;
  idleGraceMinutes: number;
}

interface ChargingSession {
  stationId: string;
  start: Date;
  energyKwh: number;
  idleMinutes: number;
}

export function sessionCharge(session: ChargingSession, tariff: Tariff): number {
  let charge: number;
  const day = session.start.getUTCDay();
  const hour = session.start.getUTCHours();
  if (day !== 0 && day !== 6 && hour >= 16 && hour < 21) {
    charge = Math.round(session.energyKwh * tariff.peakRatePerKwh);
  } else {
    const billableIdle = Math.max(0, session.idleMinutes - tariff.idleGraceMinutes);
    charge =
      Math.round(session.energyKwh * tariff.offPeakRatePerKwh) +
      billableIdle * tariff.idleFeePerMinute;
  }
  return charge;
}
```

这并不是一个糟糕透顶的函数。但条件是一个谜题（第 0 天和第 6 天是什么？），而“高峰与非高峰”这条业务规则被埋在了算术运算之中。

**第 1 步：提炼条件。** 谓词从领域中得到了一个名称。把小时数移进具名的常量之中，是一个自然而然得到的小小的额外收获。

```typescript
const PEAK_START_HOUR_UTC = 16;
const PEAK_END_HOUR_UTC = 21;

function isWeekend(date: Date): boolean {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

function isPeakPeriod(start: Date): boolean {
  const hour = start.getUTCHours();
  return !isWeekend(start) && hour >= PEAK_START_HOUR_UTC && hour < PEAK_END_HOUR_UTC;
}
```

**第 3 步：提炼每一个分支。** 每一条腿都变成一个计算一种费用的函数。

```typescript
function peakCharge(session: ChargingSession, tariff: Tariff): number {
  return Math.round(session.energyKwh * tariff.peakRatePerKwh);
}

function offPeakCharge(session: ChargingSession, tariff: Tariff): number {
  const billableIdle = Math.max(0, session.idleMinutes - tariff.idleGraceMinutes);
  return Math.round(session.energyKwh * tariff.offPeakRatePerKwh) + billableIdle * tariff.idleFeePerMinute;
}
```

**第 5 步：整理。** 当两个分支都被缩减为一次调用之后，可变的 `charge` 变量就没有理由存在了，而一个三元表达式用一行代码陈述了规则。

```typescript
export function sessionCharge(session: ChargingSession, tariff: Tariff): number {
  return isPeakPeriod(session.start) ? peakCharge(session, tariff) : offPeakCharge(session, tariff);
}

// Usage
const tariff: Tariff = { peakRatePerKwh: 45, offPeakRatePerKwh: 28, idleFeePerMinute: 40, idleGraceMinutes: 10 };

const commuterEvening: ChargingSession = {
  stationId: "SEA-0042",
  start: new Date("2026-05-13T17:30:00Z"), // Wednesday
  energyKwh: 32.5,
  idleMinutes: 25,
};
const saturdayMorning: ChargingSession = { ...commuterEvening, start: new Date("2026-05-16T09:00:00Z") };

console.log(sessionCharge(commuterEvening, tariff)); // 1463 (peak, no idle fee)
console.log(sessionCharge(saturdayMorning, tariff)); // 1510 (910 energy + 15 idle minutes x 40)
```

顶层函数现在读起来就是业务规则。每一个部分也都可以被独立地测试：你可以为 `isPeakPeriod` 编写一张日期表，而无需构造费率，也可以测试占位费的算术运算，而无需关心今天是星期几。当电力公司在高峰与非高峰之间增加一个“平段”时，条件结构已经足够清晰，你会发现正确的下一步，它可能是第三个分支，也可能是对费率时段的一次查找。

## 何时使用

- **当一个条件需要费力才能读懂时。** 如果你必须在脑子里模拟它才能理解它，就给它一个名称。
- **当一条注释解释了一个条件或一个分支时。** 把这条注释变成一个函数名，然后删除这条注释。
- **当分支长到足以隐藏决策的形态时。** 把它们提炼出来，会把条件判断变成一份可读的提纲。
- **当同一个条件出现在好几个地方时。** 一个具名的谓词消除了重复，也消除了这些副本逐渐偏离的风险。
- **当你想要把决策与工作分开测试时。** 谓词和分支函数都可以各自得到有针对性的单元测试。
- **作为一次更大修改的准备，**例如[以多态取代条件表达式](../以多态取代条件表达式/)，一旦每一个分支都已经是一个函数，它就会更容易。

## 何时不使用

- **当条件已经很清晰时。** `if (cart.items.length === 0)` 不需要变成 `if (isCartEmpty(cart))`，除非这项检查会被重复或者有着微妙之处。提炼在间接层上有一笔小小的代价；把它花在能换来理解的地方。
- **当真正的问题是好几个都导致同样结果的条件时。** 先用[合并条件表达式](../合并条件表达式/)合并它们，然后如果合并后的条件仍然难以阅读，再分解它。
- **当真正的问题是嵌套时。** 为了处理特殊情况而存在的深度嵌套的 `if` 语句，作为提前返回会读起来更好。先使用[以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)。
- **当针对一个类型码的同一个 switch 出现在代码库的各处时。** 为每一个条件和分支命名在局部会有帮助，但持久的修复是[以多态取代条件表达式](../以多态取代条件表达式/)。参见[重复的 switch](../重复的-switch/)。
- **当你找不到诚实的名称时。** `checkCondition1` 和 `handleCaseA` 隐藏了代码，却没有解释它。如果你对规则的理解还不足以为它命名，就在重构之前去问一个理解它的人。

## 相关模式

- [提炼函数](../提炼函数/)：底层的重构；分解条件表达式就是把提炼函数应用于一个条件判断的各个部分。
- [提炼变量](../提炼变量/)：一种为只使用一次的条件命名的更轻量的方式。
- [合并条件表达式](../合并条件表达式/)：把好几个结果相同的检查合并成一个条件，然后你常常会分解它。
- [以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)：展平嵌套，使主路径凸显出来；与分解相辅相成。
- [以多态取代条件表达式](../以多态取代条件表达式/)：当分支因类型而异、并在代码中反复出现时的下一步。
- [条件复杂度](../条件复杂度/)：这项重构最直接处理的代码异味。
- [过长函数](../过长函数/)：很长的条件判断是过长函数的一个常见成因。
- [注释](../注释/)：一条解释一个条件的注释，是一个伪装起来的函数名。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 10 章“Simplifying Conditional Logic”以分解条件表达式开篇。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Decompose Conditional”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/decomposeConditional.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。对这项重构的最初描述。
- Kent Beck，*Smalltalk Best Practice Patterns*，Prentice Hall，1997 年。组合方法（Composed Method）和揭示意图的选择器（Intention Revealing Selector）模式，它们是为条件和分支命名的动机。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。针对条件逻辑的更大的重构，包括 Replace Conditional Logic with Strategy。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 19 章“General Control Issues”涵盖了布尔表达式以及驯服复杂的条件。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。关于把条件判断封装在命名良好的函数之中的建议。
- Wikipedia，“Cyclomatic complexity”。一种对条件判断所增加的决策路径的度量。<https://en.wikipedia.org/wiki/Cyclomatic_complexity>
