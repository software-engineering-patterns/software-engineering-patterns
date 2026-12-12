---
title: 提炼变量
slug: 提炼变量
category: refactorings
kind: refactoring
summary: 通过把一个复杂的表达式（或者它的一个有意义的部分）赋给一个局部变量，并用这个变量代替它，来给它一个名称。
aliases:
  - 提炼变量
  - 引入解释性变量
  - 解释性变量
  - Introduce Explaining Variable
  - Explaining Variable
tags:
  - refactoring
  - readability
  - expressions
  - naming
related:
  - 内联变量
  - 提炼函数
  - 以查询取代临时变量
  - 分解条件表达式
  - 以字面常量取代魔法值
  - 拆分变量
  - 注释
  - 神秘命名
---
# 提炼变量

## 概要

提炼变量取出一个难以阅读的表达式，或者它的一部分，把它赋给一个局部变量，而这个变量的名称说出了这个表达式的含义。然后用这个变量取代原来的表达式。它是现有最小的命名重构：它不增加新的函数，不改变任何接口，完全停留在一个作用域之内。Martin Fowler 的 *Refactoring* 第 1 版把它称为 Introduce Explaining Variable（引入解释性变量），而 Kent Beck 的 *Tidy First?* 把同样的手法称为“Explaining Variables”（解释性变量）。

## 动机

表达式会增长。一个一开始是 `order.total > 0` 的条件，加上了一个货币检查、一个客户标志和一次日期比较，很快它就占满了两行，带着嵌套的括号。代码仍然能工作，但每一位读者都必须由内而外地解析它，并把各个片段记在脑子里。一个局部变量让你可以给每一个片段命名，使读者先看到含义，再看到算术。

好处是很实际的：

- **名称取代注释。** 一次时间戳减法上方的一条诸如 `// at least two hours' notice` 之类的注释，是一个等待诞生的变量名。与注释不同，一个名称不会悄无声息地过时，因为它就位于它所描述的代码之上。参见[注释](../注释/)。
- **调试变得更容易。** 一个具名的中间值，是你可以在调试器中检查、记录日志或者设置断点的东西。一个埋在一次调用内部的子表达式则不是。
- **一条规则的结构变得可见。** 一旦一个条件的各个部分有了名称，最后一行读起来就像一位产品经理会陈述的规则：“有足够的提前通知，并且有容量，并且在客户允许的时间之内”。
- **它为进一步的重构做好了准备。** 一个具名的值以后很容易通过[以查询取代临时变量](../以查询取代临时变量/)或[提炼函数](../提炼函数/)提升为一个函数，而你选择的名称就变成了函数的名称。

Fowler 在 *Refactoring* 第 2 版中的指导增加了一个有用的问题：这个含义有多宽？如果这个名称只在这个函数之内有意义，那么一个局部变量就是正确的作用域。如果同一个概念在别处也很重要（类、模块、领域），就改为提炼一个函数，使其他代码也能使用这个名称。当你想要的清晰是局部的时，提炼变量就是正确的工具。

同样的道理也适用于字面量。条件中一个裸露的 `7_200_000` 是不可读的；`minimumNoticeMs` 则不然。当这个值是领域中的一个常量、而不是一个计算出来的中间值时，相关的手法是[以字面常量取代魔法值](../以字面常量取代魔法值/)，它通常会把它提升为一个模块级别的常量。

## 做法

1. **检查这个表达式没有副作用。** 提炼它会改变它被求值的时机：在声明处求值一次，而不是在每一次使用时内联地求值。对于纯粹的表达式，这是安全的。对于任何写入状态、读取时钟或调用网络的东西，要先想一想。
2. **检查求值是无条件的。** 在 `a && b`、`a ?? b`、`a || b` 或 `cond ? b : c` 中，由于[短路求值](https://en.wikipedia.org/wiki/Short-circuit_evaluation)，右侧可能永远不会运行。如果你把 `b` 提炼为表达式上方的一个变量，它就总是会运行，这可能会抛出异常（例如，读取 `undefined` 的一个属性）或者浪费工作。要么在被提炼的表达式中保留守卫，要么使用可选链，要么改为提炼一个函数。
3. **声明一个不可变的变量，并把这个表达式的一份副本赋给它。** 在 TypeScript 中，使用 `const`。选择一个说明这个值在领域中意味着什么的名称，而不是说明它是如何计算出来的。
4. **用这个变量取代原来的表达式。** 如果同一个表达式在这个作用域中出现了不止一次，就替换每一处出现。
5. **测试。**

许多编辑器会自动完成第 3 步和第 4 步。在 Visual Studio Code 中，选中表达式，然后从重构菜单中选择“Extract to constant in enclosing scope”；TypeScript 语言服务还会提议替换重复的出现之处。立即重命名生成的变量，因为工具无法猜出它的含义。

## 示例

下面是一个配送排期服务中的一项检查。它决定一位客户能否预订一个配送时段。

```typescript
type CustomerTier = "standard" | "premium";

interface Customer {
  id: string;
  tier: CustomerTier;
}

interface DeliverySlot {
  id: string;
  start: Date;
  capacity: number;
  bookedOrderIds: string[];
}

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  return (
    slot.start.getTime() - now.getTime() >= 2 * 60 * 60 * 1000 &&
    slot.capacity - slot.bookedOrderIds.length > 0 &&
    (customer.tier === "premium" ||
      (slot.start.getUTCHours() >= 8 && slot.start.getUTCHours() < 20))
  );
}
```

它是正确的，而理解它需要一分钟。读者必须弄清楚第一行是一个提前通知期，第二行是剩余容量，而第三行是“高级客户可以预订任何时间；其他所有人只能在标准时间内预订”。

**第 1 步：给提前通知期命名。** 表达式 `2 * 60 * 60 * 1000` 是一个魔法数字，而那次减法是一段提前时间。两者都是纯粹的，所以提炼是安全的。这个常量是业务的一项策略，所以它被移到了模块作用域；提前时间只在这个函数中才重要，所以它保持为局部变量。

```typescript
const MINIMUM_NOTICE_MS = 2 * 60 * 60 * 1000;

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  const leadTimeMs = slot.start.getTime() - now.getTime();
  return (
    leadTimeMs >= MINIMUM_NOTICE_MS &&
    slot.capacity - slot.bookedOrderIds.length > 0 &&
    (customer.tier === "premium" ||
      (slot.start.getUTCHours() >= 8 && slot.start.getUTCHours() < 20))
  );
}
```

**第 2 步：给每一个子句命名。** `&&` 的每一个顶层操作数都变成一个布尔值，配上一个读起来像一个事实的名称。这里所有的操作数都是廉价而纯粹的，所以急切地对它们求值是无害的。

**第 3 步：给内部的规则命名。** 小时检查只在客户不是高级客户时才使用。提炼 `withinStandardHours` 也会为高级客户对它求值，而这在这里没有问题，因为它只是两次整数比较。注意 `slot.start.getUTCHours()` 被计算了两次；这次提炼也消除了那个重复。

**之后：**

```typescript
const MINIMUM_NOTICE_MS = 2 * 60 * 60 * 1000;
const STANDARD_HOURS_START_UTC = 8;
const STANDARD_HOURS_END_UTC = 20;

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  const leadTimeMs = slot.start.getTime() - now.getTime();
  const hasEnoughNotice = leadTimeMs >= MINIMUM_NOTICE_MS;

  const remainingCapacity = slot.capacity - slot.bookedOrderIds.length;
  const hasCapacity = remainingCapacity > 0;

  const startHourUtc = slot.start.getUTCHours();
  const withinStandardHours =
    startHourUtc >= STANDARD_HOURS_START_UTC && startHourUtc < STANDARD_HOURS_END_UTC;
  const hourAllowed = customer.tier === "premium" || withinStandardHours;

  return hasEnoughNotice && hasCapacity && hourAllowed;
}
```

而使用方式没有改变：

```typescript
const slot: DeliverySlot = {
  id: "SLOT-0915",
  start: new Date("2026-05-04T21:00:00Z"),
  capacity: 12,
  bookedOrderIds: ["ORD-1", "ORD-2"],
};

const now = new Date("2026-05-04T09:00:00Z");
console.log(canBook({ id: "C-17", tier: "standard" }, slot, now)); // false: outside standard hours
console.log(canBook({ id: "C-42", tier: "premium" }, slot, now)); // true
```

返回语句那一行现在用文字陈述了业务规则。如果有人问“为什么这位客户无法预订？”，你可以记录那三个布尔值，并在几秒钟之内给出答案。

**在哪里停下来。** `remainingCapacity` 是时段的一个属性，而不是这项预订检查的属性。库存报表和管理仪表盘很可能也需要它。那就是 Fowler 所说的“更宽的含义”信号：下一步是用[提炼函数](../提炼函数/)或[以查询取代临时变量](../以查询取代临时变量/)把它变成时段上的一个函数或 getter，使每一个调用方共享同一个定义。

**一个带守卫的子句，错误的做法与正确的做法。** 假设时段有一个可选的 `zone?: { surchargeCents: number }`，而规则读作 `slot.zone !== undefined && slot.zone.surchargeCents === 0`。把 `const noSurcharge = slot.zone.surchargeCents === 0` 提炼到 `&&` 上方会破坏守卫：在 `strict` 模式下，编译器会拒绝它，因为 `slot.zone` 可能是 undefined，而在普通的 JavaScript 中，它会在运行时抛出异常。把守卫保留在被提炼的表达式之中，例如 `const noSurcharge = slot.zone?.surchargeCents === 0`。TypeScript 的严格空值检查会捕捉到大多数这类错误，这是保持 `strict` 开启的又一个理由。

## 何时使用

- **当你必须解析一个表达式才能理解它时。** 如果你发现自己在脑子里给各个部分命名，就把这些名称写下来。
- **当一条注释解释了一个表达式的一部分时。** 把这条注释变成一个变量名，然后删除这条注释。
- **当一个很长的条件组合了好几个相互独立的事实时。** 把每一个事实命名为一个布尔值，然后组合这些名称。函数层面的版本参见[分解条件表达式](../分解条件表达式/)。
- **当同一个子表达式在一个函数中出现了不止一次时。** 一个变量消除了重复，也消除了这些副本逐渐偏离的风险。
- **当你需要调试或记录一个中间值时。** 一个具名的变量给了你一个放置断点的地方。
- **作为提炼一个函数的第一步。** 在局部给这个值命名，可以让你在致力于一个更宽的抽象之前先检验这个名称。

## 何时不使用

- **当表达式已经很清晰时。** `const isEmpty = items.length === 0;` 后面跟着 `if (isEmpty)`，增加了一行，却没有增加含义。优先使用朴素的表达式。
- **当含义在这个函数之外也很重要时。** 如果其他代码需要同一个概念，一个局部变量就会把它隐藏起来。改为使用[提炼函数](../提炼函数/)或[以查询取代临时变量](../以查询取代临时变量/)，使这个名称被共享。
- **当提炼会破坏一个守卫或短路时。** 把 `&&`、`||`、`??` 的右侧或者一个三元表达式的分支移到表达式上方，会让它无条件地运行。如果它可能抛出异常、代价高昂或者有副作用，就提炼一个函数，或者让它保持内联。
- **当表达式有副作用或者依赖于时间时。** 提炼 `Date.now()` 或 `queue.shift()` 会改变它运行的频率和时机。有时那恰恰是你想要的（一个一致的时间戳），但要有意识地作出决定。
- **当你找不到一个比表达式本身更好的名称时。** 一个名为 `tmp`、`result2` 或 `value` 的变量是噪声。参见[神秘命名](../神秘命名/)。
- **当函数很长、而这个变量会在远离它被设置的地方被读取时。** 一个过长函数中的许多局部变量，会让以后提炼更小的函数变得更难。先修复[过长函数](../过长函数/)，或者优先使用查询。

## 逆向重构

[内联变量](../内联变量/)是它的逆操作。它用一个变量所保存的表达式取代这个变量，当名称并没有比表达式说出更多东西、或者这个变量妨碍了另一次重构时，这就是正确的手法。为了理解一段代码而提炼一个变量，然后在一个更好的结构出现之后再把它内联回去，这是很正常的。

## 相关模式

- [内联变量](../内联变量/)：逆操作；移除一个没有增加含义的变量。
- [提炼函数](../提炼函数/)：更大的兄弟，用于当含义比一个函数更宽、或者逻辑值得拥有它自己的测试时。
- [以查询取代临时变量](../以查询取代临时变量/)：把一个被提炼出来的变量变成一个函数，使其他代码可以使用同一个名称。
- [分解条件表达式](../分解条件表达式/)：为一个条件及其分支提炼函数；提炼变量是更轻量的局部版本。
- [以字面常量取代魔法值](../以字面常量取代魔法值/)：给一个常量值而不是一个计算出来的表达式命名。
- [拆分变量](../拆分变量/)：当一个变量先后持有好几种含义时，给每一种含义它自己的变量。
- [注释](../注释/)：一条解释一个表达式的注释，常常是一个伪装起来的解释性变量。
- [神秘命名](../神秘命名/)：一个选得很糟糕的变量名所带来的异味。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 6 章涵盖了提炼变量及其逆操作内联变量。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Extract Variable”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/extractVariable.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的“Introduce Explaining Variable”条目。
- Kent Beck，*Tidy First? A Personal Exercise in Empirical Software Design*，O'Reilly Media，2023 年。“Explaining Variables”和“Explaining Constants”整理手法。
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。讨论了局部变量以及按照它们的角色来给它们命名。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 11 章“The Power of Variable Names”，以及关于用命名良好的变量简化复杂布尔表达式的讨论。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。第 2 章“Meaningful Names”。
- Visual Studio Code 文档，“Refactoring”，包括针对 TypeScript 和 JavaScript 的 Extract to constant。<https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia，“Short-circuit evaluation”，关于提炼逻辑运算符的操作数时的求值顺序风险。<https://en.wikipedia.org/wiki/Short-circuit_evaluation>
