---
title: 三次法则
slug: 三次法则
category: principles
kind: principle
summary: 容忍相似代码的第二份副本，在第三份出现时再进行重构以消除重复，因为三个例子比两个例子能更好地揭示出正确的抽象。
aliases:
  - 事不过三
  - 三则重构
  - Three Strikes and You Refactor
tags:
  - refactoring
  - duplication
  - abstraction
  - evolutionary-design
related:
  - 不要重复自己
  - 重复代码
  - 你不会需要它
  - 夸夸其谈通用性
  - 提炼函数
  - 函数参数化
  - 复制粘贴编程
  - 保持简单
---
# 三次法则

## 概要

三次法则是一条关于消除重复的时机的启发式规则。第一次写某样东西时，就直接写。第二次写类似的东西时，注意到重复，但容忍它。第三次时，进行重构：把共享的部分提取到一个地方。等待第三个例子，代价是在一小段时间里有一点重复，而作为回报，你得到的是一个由真实的变化塑造的抽象，而不是由一次猜测塑造的抽象。

## 表述

最为人熟知的表述出现在 Martin Fowler 的 *Refactoring*（1999 年）中，Fowler 把它归功于 Don Roberts：

> 第一次做某件事时，你就直接去做。第二次做类似的事情时，你会对重复皱一下眉头，但还是会重复去做。第三次做类似的事情时，你就进行重构。

这条规则常被简称为“事不过三，三则重构”（three strikes and you refactor）。它并没有说两份副本是好的。它说的是，两份副本通常不足以作为设计好一个共享抽象的证据，而短暂地容忍它们的代价，要低于提取出错误东西的代价。

## 起源

Don Roberts 在伊利诺伊大学与 Ralph Johnson 一起从事重构工具的工作，其中包括 Smalltalk 重构浏览器，他也是 *Refactoring* 的贡献者之一。Fowler 在该书关于何时进行重构的章节中记录了 Roberts 的这条指导原则，从此它就以这种形式被不断重复。Wikipedia 上的[三次法则](https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming))条目概述了同样的历史。

一条相关的规则出现在关于复用的文献中。Robert L. Glass 在 *Facts and Fallacies of Software Engineering*（2002 年）中描述了两条关于复用的“三次法则”：构建一个可复用的组件，难度大约是构建一个一次性组件的三倍；而一个组件应当在三个不同的应用程序中经过试用，才足够通用，可以进入一个复用库。这两条规则从不同的方向分享了同一个洞见。通用性是从例子中学到的，而你需要好几个例子才能学到它。

这个思想通过 Sandi Metz 2016 年的文章“The Wrong Abstraction”重新受到了瞩目，这篇文章认为“重复要比错误的抽象便宜得多”，并描述了过早的抽象如何不断积累参数和条件判断，直到它们比被它们取代的那些副本更难修改。

## 解释

重复是有代价的。当一条业务规则住在三个地方时，对这条规则的一次修改就必须进行三次，而总会有人漏掉一处。这就是为什么[重复代码](../重复代码/)是 Fowler 坏味道目录原版中的第一个坏味道，也是为什么[不要重复自己](../不要重复自己/)（DRY）是这个领域中被引用得最多的原则之一。

但抽象也是有代价的，只是方式不同。一个抽象是一次关于什么会变化、什么会保持不变的押注。只有一个例子时，你对变化毫无信息。有两个例子时，你可以看到一处差异，却无法分辨它是重要的变化轴线还是一个偶然。如果你从两个例子中提取出一个共享的函数，你就会把你的猜测编码进它的参数和名字之中。当第三种情形到来、并以一种你没有预见到的方式与之不同时，你就面临一个选择：用另一个参数或标志去扭曲这个抽象，或者撤销它。大多数人会扭曲它，因为撤销感觉像是在倒退。几轮之后，这个抽象就变成了一团选项，服务于一些彼此之间没有多少共同之处的调用者。

三个例子改变了胜算。有了三个例子，你通常就能看出哪些部分是真正共同的，哪些部分是变化的，并且你可以按照这个抽象实际所做的事情为它命名。这条规则用一小段时间内被容忍的重复，换来了得到正确设计的大得多的机会。

三次法则很容易与 DRY 相混淆，但它们回答的是不同的问题。按照 Andy Hunt 和 Dave Thomas 的定义，DRY 关乎*知识*：每一项知识都应当有一个单一的、权威的表示。它告诉你目标*是什么*。三次法则告诉你*何时*对文本上的相似性采取行动。两段代码可能看起来很像，却编码了不同的知识（一个巧合），在这种情况下，DRY 根本不要求你合并它们。这条规则还与[你不会需要它](../你不会需要它/)很接近：两者都说，在你有证据之前不要构建通用性。YAGNI 适用于特性；三次法则适用于抽象。

## 示例

一家网店发送交易邮件。订单确认邮件最先出现。

```typescript
// emails/order-confirmation.ts
export function orderConfirmationLines(items: readonly { name: string; totalCents: number }[]): string[] {
  return items.map((item) => `${item.name}: $${(item.totalCents / 100).toFixed(2)}`);
}
```

几周之后，发货邮件需要同样的一行。开发者皱了一下眉头，然后复制了它。这是正确的决定。一个共享的 `formatUsd(cents)` 写起来很容易，而它会是一个错误的抽象。

```typescript
// emails/shipment-notice.ts
export function shipmentLines(parcels: readonly { trackingNumber: string; declaredValueCents: number }[]): string[] {
  return parcels.map((p) => `Parcel ${p.trackingNumber}: $${(p.declaredValueCents / 100).toFixed(2)}`);
}
```

然后，这家商店在加拿大上线，并增加了退款邮件。第三份副本会需要负数金额、一种美元以外的货币，以及一个用于格式化的区域设置。现在，真正的变化轴线显现出来了：货币、区域设置和符号。它们在前两种情形中都没有出现。这就是进行重构的时刻。

```typescript
// money/format-money.ts
export type CurrencyCode = "USD" | "CAD" | "EUR";

export interface Money {
  amountMinor: number; // cents or equivalent minor unit; negative for refunds
  currency: CurrencyCode;
}

const formatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(money: Money, locale = "en-US"): string {
  const key = `${locale}|${money.currency}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: "currency", currency: money.currency });
    formatters.set(key, formatter);
  }
  return formatter.format(money.amountMinor / 100);
}
```

现在，三个调用者都委托给了那个知道金额如何显示的地方。

```typescript
import { formatMoney, type Money } from "../money/format-money.js";

export const orderConfirmationLines = (items: readonly { name: string; total: Money }[], locale: string) =>
  items.map((item) => `${item.name}: ${formatMoney(item.total, locale)}`);

export const shipmentLines = (parcels: readonly { trackingNumber: string; declaredValue: Money }[], locale: string) =>
  parcels.map((p) => `Parcel ${p.trackingNumber}: ${formatMoney(p.declaredValue, locale)}`);

export const refundLines = (refunds: readonly { reason: string; amount: Money }[], locale: string) =>
  refunds.map((r) => `Refund (${r.reason}): ${formatMoney(r.amount, locale)}`);

console.log(formatMoney({ amountMinor: 1250, currency: "USD" }));   // "$12.50"
console.log(refundLines([{ reason: "damaged", amount: { amountMinor: -1999, currency: "CAD" } }], "en-CA"));
```

把这与从两个例子中提取会产生的结果比较一下：`formatUsd(cents: number)`。当加拿大的需求到来时，可能的下一步会是 `formatUsd(cents, currency?)`，一个现在已经在撒谎的名字，然后是一个 `locale` 标志，也许还有一个 `showSign` 布尔值。第三个例子让这个抽象能够按照真实的概念 `Money` 来命名和塑造，而这本身也是一个模式（参见[货币模式](../货币/)）。

## 何时使用

- 你注意到相似的代码第二次出现，并忍不住想要立即提取它。
- 重复的代码小而局部，所以暂时与两份副本共存的代价很低。
- 你还不知道相似代码中的哪些部分会独立地变化。
- 代码位于一个处于活跃变化中的区域，需求仍在不断到来。
- 你想要一个全团队范围的、容易记住的默认做法，它既能遏制复制粘贴的蔓延，又能遏制过早的框架。

## 何时不使用

- 重复的代码编码的是一条必须同步变化的业务规则，例如一个税率或一条校验规则。在第二次时就提取它，甚至在第一次时就提取，因为知识已经很清楚了。
- 副本很大。一个 300 行函数的两份副本已经代价高昂、风险很大；一旦你理解了它们，就立即提取。
- 相似性是巧合。两段看起来相似、却代表不同概念的代码，即使有五份副本也应当保持分开。
- 你在发布一个库或公共 API，在那里抽象本身就是产品，你必须有意地设计它，而且常常要基于三个以上的用例。
- 一个缺陷修复必须同时应用于两份副本。这足以证明这些副本是同一个概念。

## 应用该原则

在第二份副本处留下一些线索。一条像“与 `orderConfirmationLines` 类似”这样的简短注释，可以帮助编写第三份副本的人看出这个模式。有些团队更喜欢用一个工单或一个标签；要点是让第三次出现变得容易被注意到。

在第三份副本出现时，在编写任何东西之前，先把三份并排进行比较。标出哪些是完全相同的，哪些是不同的，以及为什么不同。差异变成参数或多态的变体；相同的部分变成主体。

优先采用小的、机械化的重构。对共同的部分使用[提炼函数](../提炼函数/)，然后对差异使用[函数参数化](../函数参数化/)，再一次一个地迁移调用者。在每一步之间让测试保持通过。

按照概念，而不是按照代码为抽象命名。`formatMoney` 描述了它的含义；`formatLine2` 描述的是它来自哪里。如果你找不到一个好名字，你可能还没有找到一个真正的概念，这就是继续等待的理由。

愿意进行内联。如果一个较早的抽象已经长出了各种标志和特殊情况，就把它内联回它的调用者中，然后从那些副本重新开始。Metz 推荐的正是这种做法，而它常常比就地解开错误的抽象更快。

## 误用与局限

数字三是一条启发式规则，而不是一条定律。把它当作一个硬性阈值会导致荒谬的结果：一位开发者拒绝提取一个显然共享的不变式，因为“只有两份”；或者一个团队保留了第四份和第五份副本，因为没有人愿意成为那个进行重构的人。判断应当在两个方向上都凌驾于计数之上。

这条规则也可能成为[复制粘贴式编程](../复制粘贴编程/)的借口。“我们会在第三次时重构”只有在确实有人去做时才行得通。在实践中，第三份副本常常是由另一个从未见过前两份的人写的。代码搜索、审查和线索让这条规则变得可以执行。

它并没有说要选择哪一个抽象。三个例子比两个更好，但它们仍然可能会误导人。这条规则提高了你的胜算；它并不能取代设计上的思考。

最后，这条规则关乎的是你所控制的代码库内部的重复。跨越服务或团队边界的重复有时是有意为之的，为了避免耦合，而那里正确的计数可能是“永不”。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 抽象基于真实的变化，而不是猜测 | 暂时的重复可能会导致改动被遗漏 |
| 避免了满是标志的“错误抽象” | 依赖于有人注意到第三次出现 |
| 对整个团队来说是一个简单、好记的默认做法 | 一个固定的计数忽略了重复代码的大小和风险 |
| 让早期的代码保持易于阅读和修改 | 可能被用来为复制粘贴的习惯辩护 |
| 与 YAGNI 和增量式设计自然地搭配 | 对于该选择哪一个抽象没有提供任何指导 |

核心矛盾在于重复的代价与错误抽象的代价之间。重复的代价随着每一份副本以及对规则的每一次修改而增长。错误的抽象在前期代价很小，在之后代价却很大，因为它们会蔓延到各个调用者之中，并抗拒被移除。三次法则设定了一个默认的交叉点，适合大多数小的、局部的情形。当重复的代码很大或承载着关键的知识时，把这个点提前；当相似性可能只是巧合时，把它推后。

## 相关模式

- [不要重复自己](../不要重复自己/)：让知识只有一个表示的目标；三次法则决定何时为之采取行动。
- [重复代码](../重复代码/)：这条规则告诉你如何把握应对时机的那种代码坏味道。
- [你不会需要它](../你不会需要它/)：应用于特性的同样的证据优先的态度。
- [夸夸其谈的通用性](../夸夸其谈通用性/)：在证据到来之前进行抽象所产生的坏味道。
- [提炼函数](../提炼函数/)：第三份副本出现之后通常的第一步。
- [函数参数化](../函数参数化/)：把观察到的差异折叠进参数之中。
- [复制粘贴式编程](../复制粘贴编程/)：如果没有人进行重构，这条规则就会变成的反模式。
- [保持简单](../保持简单/)：一点重复常常比一个过早的抽象更简单。

## 参考文献与延伸阅读

- Martin Fowler，与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著，*Refactoring: Improving the Design of Existing Code*，Addison-Wesley，1999 年。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。<https://martinfowler.com/books/refactoring.html>
- Robert L. Glass，*Facts and Fallacies of Software Engineering*，Addison-Wesley，2002 年。
- Sandi Metz，“The Wrong Abstraction”，sandimetz.com，2016 年。<https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: From Journeyman to Master*，Addison-Wesley，1999 年。DRY 的最初表述。
- Martin Fowler，“Beck Design Rules”，martinfowler.com，2015 年。关于“没有重复”与“揭示意图”之间的排序。<https://martinfowler.com/bliki/BeckDesignRules.html>
- Wikipedia，“Rule of three (computer programming)”。<https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)>
- Wikipedia，“Duplicate code”。<https://en.wikipedia.org/wiki/Duplicate_code>
