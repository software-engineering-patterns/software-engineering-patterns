---
title: 神秘命名
slug: 神秘命名
category: code-smells
kind: code-smell
summary: 一个其名称无法告诉你它做什么或持有什么的函数、变量、字段、类型或模块，于是每一位读者都必须从代码中逆向推导出它的含义。
aliases:
  - 神秘命名
  - 不达意的命名
  - 糟糕的命名
  - Uncommunicative Name
  - Poor Naming
tags:
  - readability
  - naming
  - refactoring
  - maintainability
related:
  - 变量改名
  - 字段改名
  - 改变函数声明
  - 通用语言
  - 意图揭示接口
  - 魔法数字
  - 注释
  - 标记参数
---
# 神秘命名

## 概要

神秘命名是一个隐藏了自身含义的标识符：`calc`、`data2`、`tmp`、`handle`、`mgr`、`f`。你可以阅读使用它的代码，却仍然不知道它代表什么，于是你打开它的定义，再打开定义的调用方，每一次都要在脑子里重建它的含义。Martin Fowler 在 *Refactoring* 第 2 版中把它放在[代码异味](https://en.wikipedia.org/wiki/Code_smell)列表的第一位，因为清晰的名称是你能为可读性做的最便宜、最有效的事情。William Wake 的 *Refactoring Workbook* 把同样的异味称为“不达意的命名”（Uncommunicative Name）。

## 症状

- 在很小的作用域之外使用单个字母或缩写：`d`、`r`、`qty2`、`custAcctMgr`。
- 适用于任何东西的通用词语：`data`、`info`、`item`、`value`、`result`、`process`、`handle`、`manager`、`util`、`helper`。
- 带编号的兄弟：`calculate` 和 `calculate2`，`order` 和 `orderNew`，`tmp` 和 `tmp1`。
- 描述机制而不是目的的名称：`loopThroughList`、`stringMap`、`doHttpCall`。
- 说谎的名称。在用户不存在时会创建一个用户的 `getUser`，同时还会保存的 `isValid`，以及在代码库中其他所有的“total”都含税的情况下不含税的 `total`。
- 声明旁边翻译名称的注释：`let t = 0; // total in cents`。
- 在调用点上看不出含义的布尔参数：`calc(lines, true, 0.0825)`。
- 评审者在代码评审中反复问“这是什么？”，或者新的团队成员对同一个标识符问同样的问题。

## 危害

代码被阅读的次数远多于被编写的次数。每当有人读到一个神秘命名，他们就要付出一笔小小的税：把这个标识符保存在工作记忆之中，去弄清楚它的含义，回来，然后努力不忘记它。Felienne Hermans 的 *The Programmer's Brain* 描述了为什么这很昂贵：工作记忆很小，而每一个未经解释的符号都占用了一个本可以容纳实际问题的槽位。

这笔税会以四种方式累积。

- **误读变成缺陷。** 如果 `amount` 在一个模块中以美元为单位，在另一个模块中以分为单位，那么最终会有人把它们加在一起。一个像 `amountCents` 这样的名称，会让这个错误在它发生的那一行上就显现出来。
- **搜索不再有效。** 如果税率在一个文件中叫 `r`，在另一个文件中叫 `pct`，你就无法用 grep 找出代码处理销售税的每一个地方。
- **设计问题被隐藏起来。** 一个你无法命名的函数，通常做了不止一件事，或者做了一件你还没有完全理解的事情。一个像 `processOrder` 这样含糊的名称，会让一个函数在没有人注意到的情况下不断膨胀，直到它现在要进行验证、定价、预留库存并发送电子邮件。一个精确的名称会让这种漂移变得显而易见。
- **知识停留在人的脑子里。** 作者知道 `f` 是什么意思。当作者离开时，这份知识也随之离开，而下一个人必须从行为中重新发现它，常常是通过在调试器中运行代码。

Fowler 在 *Refactoring* 中的观点是，重命名不是表面功夫。当你努力寻找一个好名称而不得时，这种挣扎本身就是信息：它告诉你设计是混乱的。

## 成因

- **命名很难，而初稿是在压力之下写成的。** Phil Karlton 那句著名的俏皮话把命名列为计算机科学中的两件难事之一，而 Fowler 的 bliki 条目“TwoHardThings”收集了它的各种变体。第一个名称常常是一个占位符，并且从未被重新审视过。
- **理解是在代码之后才到来的。** 你在确切地知道一个函数会变成什么样之前就给它命名了。一旦它能工作，名称就不再匹配了。
- **害怕重命名。** 在没有测试或良好工具的代码库中，重命名让人感觉有风险，所以人们对糟糕的名称置之不理。公共 API 中被导出的名称让人感觉风险更大。
- **来自其他环境的习惯。** 当标识符有长度限制，或者屏幕只有 80 列宽时，短名称是有道理的。它们被延续到了那些限制早已不复存在的语言和编辑器之中。
- **缺失的领域词汇。** 如果团队对于业务概念没有共享的词语，开发者就会发明他们自己的词语，而每个人的发明各不相同。这正是[通用语言](../通用语言/)所要解决的问题。
- **从较低的层次复制名称。** 一个名为 `STS_CD` 的数据库列变成了一个名为 `stsCd` 的字段，并在代码中向上扩散。

## 示例

这个函数住在一家网上商店的结账服务之中。它能工作，有测试，而没有人想碰它。

```typescript
interface Itm {
  s: string;
  q: number;
  p: number;
  t: number;
}

export function calc(d: Itm[], f: boolean, r: number): number {
  let tmp = 0;
  for (const x of d) {
    let v = x.q * x.p;
    if (x.t === 2) v = v * 0.9;
    tmp += v;
  }
  if (f) tmp = tmp + tmp * r;
  return Math.round(tmp);
}

// Somewhere in the checkout handler:
const res = calc(cart.lines, !customer.taxExempt, region.rate);
```

要理解 `calc`，你必须回答一连串的问题。`t === 2` 是什么？（一个定价等级；2 表示“会员”。）`p` 是以美元还是以分为单位？（分。）`0.9` 是什么？（会员享受的 10% 折扣。）`f` 是做什么的？（它决定是否加上销售税。）`r` 是什么？（配送区域的销售税率。）除了在编写它的那些人的脑子里之外，这些都没有被写在任何地方。

下面是同样的逻辑，经过了一系列的重命名、一次[提炼函数](../提炼函数/)，以及用具名的值取代魔法数字之后的样子。行为完全相同。

```typescript
type Cents = number;
type PricingTier = "standard" | "member";

interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: Cents;
  pricingTier: PricingTier;
}

const MEMBER_DISCOUNT_RATE = 0.1;

function lineSubtotalCents(line: CartLine): Cents {
  const gross = line.quantity * line.unitPriceCents;
  return line.pricingTier === "member" ? gross * (1 - MEMBER_DISCOUNT_RATE) : gross;
}

export function cartTotalCents(lines: readonly CartLine[], salesTaxRate: number): Cents {
  const subtotal = lines.reduce((sum, line) => sum + lineSubtotalCents(line), 0);
  return Math.round(subtotal * (1 + salesTaxRate));
}

// The checkout handler now reads like a sentence.
const salesTaxRate = customer.taxExempt ? 0 : region.salesTaxRate;
const totalCents = cartTotalCents(cart.lines, salesTaxRate);
```

除了字母之外，还有三件事情发生了变化。布尔参数 `f` 消失了：零税率本来就意味着“不征税”，所以由调用方在作出这个决定的地方表达免税（参见[标记参数](../标记参数/)）。数字形式的等级代码变成了一个字符串字面量的联合类型，所以 `2` 不会再与其他某个等级相混淆。而单位出现在了名称之中（`Cents`、`unitPriceCents`），这让一个美元加上分的缺陷一眼就能看出不对。

如果 `calc` 是从一个共享的包中导出的，并且其他团队会调用它，你就无法在一次提交中重命名它。使用[改变函数声明](../改变函数声明/)的迁移形式：添加新的函数，让旧的函数委托给它，把旧的函数标记为已弃用，并在调用方都迁移过去之后移除它。

```typescript
/** @deprecated Use cartTotalCents. Remove after the mobile app release that stops calling it. */
export function calc(d: CartLine[], f: boolean, r: number): Cents {
  return cartTotalCents(d, f ? r : 0);
}
```

## 有效的重构手法

- [变量改名](../变量改名/)：针对局部变量和参数的日常修复。在一门有类型的语言中配合 IDE 的重命名命令，它几乎没有风险。
- [改变函数声明](../改变函数声明/)：重命名函数和方法，并在名称的修改揭示出输入也是错误的时候，重塑它们的参数。对已发布的 API 使用它的迁移步骤。
- [字段改名](../字段改名/)：重命名记录和类中的字段。当字段被持久化或序列化时，它比重命名一个局部变量更难，因为旧的名称会继续存在于数据库和 JSON 载荷之中。
- [提炼函数](../提炼函数/)：当一段代码需要一条注释来解释它时，就把它提取出来，让函数名承担解释的职责。
- [提炼变量](../提炼变量/)：给一个诸如 `x.q * x.p` 之类的子表达式一个名称。
- [以字面常量取代魔法值](../以字面常量取代魔法值/)：把 `0.9` 和 `2` 变成具名的常量（参见[魔法数字](../魔法数字/)）。
- [以对象取代基本类型](../以对象取代基本类型/)：当一个名称一直需要一个单位后缀时，一个小型的类型可以代为承载这个含义。

一种实用的方法是“把命名作为一个过程”，这是 Arlo Belshee 在关于这个主题的一系列文章中使用的说法：你不需要一步就得到完美的名称。从一个无意义的名称转向一个诚实的名称（“`doesTaxAndDiscountAndRounding`”），然后拆分这个函数，直到每一部分都有一个既诚实又简短的名称。

## 何时使用

在以下情况下，容忍一个简短或简洁的名称是合理的：

- 非常小的作用域，在那里定义和每一次使用都能放在一个屏幕之内：一个三行循环中的 `i`，一个比较器中的 `a` 和 `b`，表示坐标的 `x` 和 `y`。
- 领域或语言中有着很强的约定，在那里简短的名称就是清晰的名称：`id`、`url`、`db`、表示一个请求上下文的 `ctx`、表示一个泛型类型参数的 `T`、一个 `catch` 块中的 `err`。
- 照搬一个已发表公式的数学或科学代码，在那里 `mu`、`sigma` 和 `n` 与读者正在对照检查的论文相吻合。在一条注释中引用这个公式。
- 用完即弃的探针和探索性的笔记本，它们将被删除，前提是它们真的被删除了。
- 生成的代码，在那里你修复的是生成器，而不是它的输出。

## 何时不使用

在以下情况下，进行重命名，并且不要推迟：

- 这个标识符被导出了，出现在一个公共 API 之中，或者跨越了一个模块边界。它的读者没有周围的上下文。
- 名称中包含的单位或含义是错误的或缺失的，而这个值是金额、时间或者一个可能被混淆的数量（分与美元、秒与毫秒、UTC 与本地时间）。
- 名称在行为上说谎，例如一个会写入的“get”，或者一个有副作用的“is”。
- 你必须阅读实现才能理解调用点，或者你正打算写一条注释来解释这个名称的含义。
- 两个名称指的是同一个概念（`customer`、`client`、`account`），或者一个名称指的是两个概念。让它们与团队的领域词汇保持一致。
- 你已经在修改这段代码了。顺手重命名是成本最低的时刻，而这正是[童子军规则](../童子军规则/)的精神。

## 相关模式

- [魔法数字](../魔法数字/)：神秘命名的近亲，其中一个字面量值根本就没有名称。
- [注释](../注释/)：解释一个标识符含义的注释，常常是这种异味的除臭剂；一个更好的名称会消除这种需要。
- [标记参数](../标记参数/)：布尔参数在每一个调用点上都是神秘的，即使参数本身的名称起得很好。
- [基本类型偏执](../基本类型偏执/)：诸如 `amountCents` 之类的名称是向前迈出的一步；一个 `Money` 类型常常是下一步。
- [通用语言](../通用语言/)：为一个团队提供一套用于命名的共享词汇的领域驱动设计实践。
- [意图揭示接口](../意图揭示接口/)：名称应当描述效果和目的、而不是机制的设计原则。
- [过长函数](../过长函数/)：一个难以命名的函数常常做得太多了。
- [变量改名](../变量改名/)和[改变函数声明](../改变函数声明/)：消除这种异味的主要重构手法。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“CodeSmell”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/CodeSmell.html>
- Martin Fowler，“TwoHardThings”，martinfowler.com。<https://martinfowler.com/bliki/TwoHardThings.html>
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 2 章“Meaningful Names”。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。
- Felienne Hermans，*The Programmer's Brain*，Manning，2021 年。<https://www.manning.com/books/the-programmers-brain>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。
- Wikipedia，“Naming convention (programming)”。<https://en.wikipedia.org/wiki/Naming_convention_(programming)>
