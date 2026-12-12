---
title: 合并条件表达式
slug: 合并条件表达式
category: refactorings
kind: refactoring
summary: 当一连串独立的检查都导致同样的结果时，把它们合并成一个单一的条件，并给它一个名称。
aliases:
  - 合并条件表达式
  - Consolidate Conditional Expression
tags:
  - refactoring
  - conditionals
  - readability
  - boolean-logic
related:
  - 分解条件表达式
  - 以卫语句取代嵌套条件表达式
  - 提炼函数
  - 将查询函数和修改函数分离
  - 重复代码
  - 条件复杂度
  - 箭头型代码
---
# 合并条件表达式

## 概要

合并条件表达式取出好几个分开编写、却产生同样结果的条件检查，用 `||` 或 `&&` 把它们合并成一个条件，然后通常会把那个条件提炼成一个命名良好的函数。四个各自返回零的 `if` 语句，变成了一个单一的 `if (isIneligibleForRefund(booking)) return 0;`。于是代码陈述的是一条规则（“不符合条件的预订什么也得不到”），而不是四个看起来毫不相关的检查。它属于 Martin Fowler 的 *Refactoring* 中关于简化条件逻辑的那一章。

## 动机

代码常常是一次增加一项检查地成长起来的。一个退款函数从“不可退款的票价不予退款”开始。一个月之后，有人加上了“出发之后不予退款”。然后是“已经退款的不予退款”，然后是“被标记为欺诈审查的预订不予退款”。每一项检查都是由不同的人为了不同的工单而编写的，所以每一项都待在它自己的 `if` 之中，带着它自己的 `return 0`。结果是正确的，但它在两个方面误导了读者。

首先，它隐藏了这些检查是同一条规则这一事实。读者看到的是四个独立的决策，而必须自己注意到它们做的是完全相同的事情。其次，它让这些检查看起来是相互独立的，就好像顺序可能很重要，或者就好像每一项检查以后都可能会发展出它自己的特殊处理。把它们合并起来就清楚地表明了：这些都是导致同一个结果的理由，而结果才是重点。

合并还为[提炼函数](../提炼函数/)做好了铺垫，而大部分的价值正来自于此。一旦这些检查成为了一个单一的表达式，你就可以给那个表达式一个解释它们为什么属于一起的名称，例如 `isIneligibleForRefund`。这个名称把一份条件清单变成了一份政策声明，而这恰恰就是[分解条件表达式](../分解条件表达式/)为单个条件所做的事情。

这项重构有两种形态，它们分别对应于两个布尔运算符：

- **一连串结果相同的检查**用 `||`（逻辑或）合并。只要其中任何一个为真，结果就随之而来。
- **嵌套的检查**用 `&&`（逻辑与）合并。外层代码块中除了内层 `if` 之外什么都没有的 `if (a) { if (b) { ... } }`，与 `if (a && b) { ... }` 是一样的。

因为 JavaScript 和 TypeScript 使用[短路求值](https://en.wikipedia.org/wiki/Short-circuit_evaluation)，所以合并后的表达式会按照与原来的语句相同的顺序对条件求值，并在第一个决定了结果的条件处停下来。这为那些守护着后续条件的条件保留了行为，例如在一次属性访问之前的一次空值检查。

典型的信号：

- 好几个连续的 `if` 语句，返回、抛出或者赋值同一个值。
- 外层代码块中除了内层 `if` 之外什么都不包含的嵌套 `if` 语句。
- 一组检查上方的一条注释，例如“我们无法退款的理由”，把它们描述为一件事情。
- 以同一个提前返回被重复三四次的形式出现的[重复代码](../重复代码/)。

## 做法

1. **确保没有任何一个条件带有副作用。** 一个会记录日志、递增一个计数器或者修改状态的条件，在被合并之后含义就会改变，因为短路可能会跳过它。如果有这样的条件，就先应用[将查询函数和修改函数分离](../将查询函数和修改函数分离/)，使每一个条件都是一个纯粹的查询。
2. **取出其中两个条件语句，并用一个逻辑运算符合并它们的条件。** 依次排列的检查用 `||` 合并；嵌套的检查用 `&&` 合并。保持原来的顺序。
3. **运行测试。**
4. **对剩下的条件重复上述步骤**，直到只剩下一个单一的条件判断。
5. **考虑对得到的条件应用[提炼函数](../提炼函数/)，**并以这些条件合在一起的含义为它命名。
6. **运行测试并提交。**

一些实用的提示。混合了 `&&` 和 `||` 的表达式应当加上括号，即使运算符优先级会让括号变得不必要；读者不应该必须记住优先级表。如果一个合并后的条件读起来像是一个双重否定，[德摩根定律](https://en.wikipedia.org/wiki/De_Morgan%27s_laws)让你可以把它翻转过来：`!(a || b)` 就是 `!a && !b`。而如果条件数量众多，一个由具名谓词组成、配合 `.some()` 或 `.every()` 使用的数组，可能会比一个非常长的表达式更清晰。

## 示例

一家航空公司的预订服务计算一位乘客取消时应当退款多少。随着时间的推移，关于何时退款为零的好几条规则累积了起来。

```typescript
type FareClass = "basic" | "standard" | "flexible";

interface Booking {
  reference: string;
  fareClass: FareClass;
  departure: Date;
  paidCents: number;
  refundedCents: number;
  fraudHold: boolean;
}

export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (booking.fareClass === "basic") return 0;
  if (canceledAt >= booking.departure) return 0;
  if (booking.refundedCents >= booking.paidCents) return 0;
  if (booking.fraudHold) return 0;

  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  const rate = booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
  return Math.round((booking.paidCents - booking.refundedCents) * rate);
}
```

**第 1 步：检查副作用。** 所有四个条件都是读取字段并比较值。它们都没有修改任何东西，所以合并它们是安全的。

**第 2 到第 4 步：合并条件。** 这些检查是依次排列的，并且共享同一个结果，所以它们按照同样的顺序用 `||` 连接起来。

```typescript
export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (
    booking.fareClass === "basic" ||
    canceledAt >= booking.departure ||
    booking.refundedCents >= booking.paidCents ||
    booking.fraudHold
  ) {
    return 0;
  }

  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  const rate = booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
  return Math.round((booking.paidCents - booking.refundedCents) * rate);
}
```

**第 5 步：提炼条件并为它命名。** 合并后的条件就是这家航空公司对一个不符合条件的预订的定义。这值得拥有一个名称，而且它很可能在别处也会被需要：“取消预订”页面可以使用同一个谓词，提前告诉乘客不会有退款。

```typescript
export function isIneligibleForRefund(booking: Booking, canceledAt: Date): boolean {
  return (
    booking.fareClass === "basic" ||
    canceledAt >= booking.departure ||
    booking.refundedCents >= booking.paidCents ||
    booking.fraudHold
  );
}

function refundRate(booking: Booking, canceledAt: Date): number {
  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  return booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
}

export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (isIneligibleForRefund(booking, canceledAt)) return 0;
  return Math.round((booking.paidCents - booking.refundedCents) * refundRate(booking, canceledAt));
}

// Usage
const booking: Booking = {
  reference: "QX7P2L",
  fareClass: "standard",
  departure: new Date("2026-09-20T08:15:00Z"),
  paidCents: 42_000,
  refundedCents: 0,
  fraudHold: false,
};

console.log(refundAmount(booking, new Date("2026-09-10T12:00:00Z"))); // 42000 (more than 72 hours out)
console.log(refundAmount(booking, new Date("2026-09-19T12:00:00Z"))); // 21000 (inside 72 hours)
console.log(refundAmount({ ...booking, fareClass: "basic" }, new Date("2026-09-10T12:00:00Z"))); // 0
```

退款计算现在读起来是两个步骤：排除不符合条件的预订，然后应用费率。提炼 `refundRate` 是你顺手对第二个条件应用的[分解条件表达式](../分解条件表达式/)。

### 嵌套的形态

当一个 `if` 只是为了容纳另一个 `if` 而存在时，就会出现 `&&` 的形式。这里是一个发放贵宾室通行证的会员计划：

```typescript
interface Member {
  tier: "silver" | "gold" | "platinum";
  suspended: boolean;
}

function grantsLoungePass(member: Member, isInternational: boolean): boolean {
  if (member.tier !== "silver") {
    if (!member.suspended) {
      if (isInternational) {
        return true;
      }
    }
  }
  return false;
}
```

三层嵌套，没有 `else` 分支，外层代码块中除了内层 `if` 之外什么都没有。那是一个被写成了三个的条件：

```typescript
function grantsLoungePass(member: Member, isInternational: boolean): boolean {
  return member.tier !== "silver" && !member.suspended && isInternational;
}
```

如果任何一个外层代码块包含了其他语句，或者一个 `else`，那么合并就不再是等价的了。那种情况改为适用[以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)。

## 何时使用

- **当好几项检查导致完全相同的结果时**，并且它们合在一起表达了一条规则，例如一个请求被拒绝、或者一笔金额为零的所有理由。
- **当嵌套的 `if` 语句在外层代码块中没有其他代码时**，并且没有 `else` 分支。
- **当一个合并后的、具名的条件在别处也会有用时，**例如在用户尝试某项操作之前禁用一个按钮或者显示一条消息。
- **当你即将再添加一项同类的检查时。** 先进行合并，意味着新的检查会进入一条具名的规则，而不是成为第五个零散的 `if`。
- **在[以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)**产生了好几个结果相同的卫语句之后。

## 何时不使用

- **当这些检查确实是一些只是碰巧在今天共享同一个结果的独立理由时。** 如果“基础票价不予退款”和“处于欺诈冻结状态下不予退款”很可能会出现分歧（一个可能很快会返回部分抵用金，另一个则返回一个错误），那么合并它们就会把那些将来不得不再次拆开的规则耦合在一起。Fowler 也提到了这一点：这项重构声明这些检查是一件事情，所以只有当它们确实如此时才使用它。
- **当每一项检查都需要一条不同的消息或错误时。** 如果调用方需要知道退款为什么是零，那么各自返回或抛出某种特定东西的独立检查才是正确的结构。向用户报告每一项失败的验证就是经典的例子。
- **当一个条件带有你无法分离的副作用时，**例如一项同时还会记录一个审计事件的检查。短路会为后面的条件跳过这个副作用。
- **当合并后的表达式变得比独立的检查更难阅读时。** 跨越混杂的关注点、用 `||` 连接起来的十个条件并不是一种改进。先把它们分组成两三个具名的谓词，然后再合并那些谓词。
- **当一个嵌套条件判断的外层代码块还做了其他工作时。** 用 `&&` 把它合并进内层条件之中会改变行为。

## 逆向重构

Fowler 没有命名逆操作。在实践中，当各个理由开始需要不同的结果时，你就会把一个合并后的条件拆回成独立的检查，而那是普通的功能开发工作，而不是一项目录中的重构。

## 相关模式

- [分解条件表达式](../分解条件表达式/)：为单个复杂的条件及其分支命名；常常在合并之后紧接着应用。
- [以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)：在外层代码块做了实际工作的地方展平嵌套；它的卫语句常常是合并的候选对象。
- [提炼函数](../提炼函数/)：把合并后的条件变成一条具名规则的那一步。
- [将查询函数和修改函数分离](../将查询函数和修改函数分离/)：从条件中移除副作用，使它们可以被安全地合并。
- [重复代码](../重复代码/)：重复出现的完全相同的提前返回是一种小型的重复。
- [条件复杂度](../条件复杂度/)：纠缠的决策逻辑这种更宽泛的异味。
- [箭头型代码](../箭头型代码/)：这项重构的 `&&` 形式能够展平的深度嵌套形态。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 10 章“Simplifying Conditional Logic”。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Consolidate Conditional Expression”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/consolidateConditionalExpression.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的条目，与现已退役的 Consolidate Duplicate Conditional Fragments 并列。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 19 章“General Control Issues”，关于简化布尔表达式。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。关于把条件判断封装在描述性的名称之后。
- Wikipedia，“Short-circuit evaluation”。<https://en.wikipedia.org/wiki/Short-circuit_evaluation>
- Wikipedia，“De Morgan's laws”。<https://en.wikipedia.org/wiki/De_Morgan%27s_laws>
- MDN Web Docs，“Logical OR (||)”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_OR>
