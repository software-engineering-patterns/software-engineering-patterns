---
title: 复制粘贴编程
slug: 复制粘贴编程
category: anti-patterns
kind: anti-pattern
summary: 代码是通过复制而不是共享来复用的，所以每一个副本都必须被单独找到并修复，而这些副本会悄悄地彼此偏离。
aliases:
  - 复制粘贴编程
  - 剪切粘贴编程
  - 剪贴板编程
  - 软件克隆
  - Cut-and-Paste Programming
  - Clipboard Coding
  - Software Cloning
tags:
  - duplication
  - maintainability
  - code-quality
  - refactoring
  - reuse
related:
  - 重复代码
  - 不要重复自己
  - 三次法则
  - 提炼函数
  - 函数参数化
  - 霰弹式修改
  - 货物崇拜编程
  - 函数上移
---
# 复制粘贴编程

## 概要

复制粘贴编程是通过复制来进行复用：一位开发者需要某个已经存在于某处的行为，于是复制那个代码块，然后编辑这个副本使之适用。这是发布第二个功能最快的方式，也是维护第十个功能最慢的方式。每一个副本都成为同一份知识的一个独立分叉，所以在一个地方修复的缺陷在其他地方存活了下来，而微小的编辑会让副本不断偏离，直到没有人能分辨出哪些差异是有意为之的。

## 别名

Brown、Malveau、McCormick 和 Mowbray 在 *AntiPatterns*（1998 年）中把它描述为剪切粘贴编程（Cut-and-Paste Programming）。研究人员把其结果称为[代码克隆](https://en.wikipedia.org/wiki/Duplicate_code)或“软件克隆”，而把这种做法称为“克隆”。剪贴板编程（clipboard coding）是一个常见的非正式名称。

## 症状

- **同一个缺陷被报告了好几次。** 一个舍入错误在结账中被修复了，然后又从移动应用中被报告，然后又从发票中被报告。每一份报告都落在不同的代码中。
- **只有微小差异的几乎相同的代码块。** 两个函数逐行相符，只是有一个常量、一个字段名或一个额外的条件不同。没有人记得这个差异是否是故意的。
- **需要进行搜索的修复。** 一次修改从用 grep 搜索一个字符串或一条注释开始，以找到它所在的每一个地方。这是由重复所导致的[霰弹式修改](../霰弹式修改/)异味。
- **被复制的注释和拼写错误。** 同一个拼错的变量名或过时的 TODO 出现在好几个文件中，这是剪贴板留下的指纹。
- **代码行数增长而功能持平。** 代码库的增长速度快于功能清单的增长速度。
- **克隆检测器亮起红灯。** 诸如 PMD 的 Copy/Paste Detector（CPD）或 jscpd 之类的工具报告了大片的重复区域，常常跨越由不同团队拥有的模块。
- **不同渠道之间的行为分歧。** 对于同一个购物车，网上商店和移动应用计算出了不同的运费，因为每一个都有它自己的一份规则副本。

## 成因

- **它确实很快。** 复制能工作的代码只需要几秒钟，并且几乎没有直接的风险。成本会在之后到来，而且通常落在别人身上。
- **害怕触碰共享的代码。** 如果原始代码没有经过测试、被其他团队使用或者属于别人，那么复制它就能避免一次评审、一次协调会议以及破坏另一个功能的风险。
- **以产出来衡量生产力。** 那些奖励编写的代码行数或关闭的工单数量的指标，让重复看起来很有生产力。
- **缺失的抽象。** 当团队还没有为这个概念命名时（一项“运费策略”、一项“重试策略”），就没有一个显而易见的地方来放置共享的代码，于是每一个功能都长出了它自己的一份。
- **组织的边界。** 位于不同代码仓库中的两个团队无法轻易地共享一个函数，于是各自编写自己的版本。随着时间的推移，康威定律以克隆的形式显现出来。
- **示例和模板。** 起步项目、文档代码片段和生成的代码本来就是被设计用来复制的。麻烦始于这些副本随后被手工编辑和维护。

## 后果

- **缺陷修复是不完整的。** 修复只到达了开发者所知道的那些副本。关于克隆的研究，例如 Juergens 及其同事的研究“Do Code Clones Matter?”，发现对克隆进行不一致的修改是缺陷的一个真实来源。
- **知识发生偏离。** 每一个副本都编码了同一条业务规则，所以这条规则现在有了好几个版本。[不要重复自己](../不要重复自己/)原则之所以存在，恰恰是为了给每一份知识一个权威的归宿。
- **修改成本成倍增加。** 一条新的税费规则、一个新的字段或一个新的错误代码必须被应用 N 次、测试 N 次、评审 N 次。
- **阅读成本成倍增加。** 读者必须用眼睛比较相似的代码块，才能找出实际上有什么不同。
- **安全暴露。** 一段有漏洞的代码片段（不安全的 SQL 拼接、薄弱的输入检查）会扩散到它被粘贴的每一个地方，而对一个副本的补丁会让其余的副本仍然暴露在外。
- **膨胀掩盖了设计。** 当同样的步骤到处出现时，系统真正的结构就被埋没在了重复之下。

## 示例

一家网上商店有三个地方计算一个订单的运费：Web 结账、移动应用所使用的公共 API，以及每晚运行的开票作业。这三处最初都是同一个被粘贴的代码块。

```typescript
interface CartLine { sku: string; quantity: number; unitPriceCents: number; weightGrams: number }
interface Address { country: string; region: string }

// web/checkout.ts
export function checkoutShippingCents(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= 5_000) return 0; // free shipping over $50
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const base = to.country === "US" ? 599 : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.ceil(grams / 1_000) * perKg;
}

// api/quotes.ts (copied, then "fixed" for Alaska and Hawaii)
export function quoteShipping(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= 5_000) return 0;
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const remote = to.country === "US" && (to.region === "AK" || to.region === "HI");
  const base = to.country === "US" ? (remote ? 1_299 : 599) : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.ceil(grams / 1_000) * perKg;
}

// jobs/invoices.ts (copied from an older version, then edited)
export function invoiceShipping(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal > 5_000) return 0; // note: > not >=
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const base = to.country === "US" ? 599 : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.floor(grams / 1_000) * perKg; // floor, not ceil
}
```

现在有了三种运费策略。一位在夏威夷的顾客在应用中看到一个价格，在 Web 结账时看到另一个价格。一个恰好 50.00 美元的订单在网站上免运费，开票时却被收取了费用。开票作业把重量向下取整。这些都不是任何人决定的：每一处差异都是某个副本在何时被创建、被谁编辑的偶然结果。当营销部门把免运费门槛提高到 75 美元时，必须有人知道所有这三个文件，而代码中没有任何东西告诉他们。

## 重构后的方案

给这份知识一个归宿，并让每一个调用方都使用它。Fowler 的[提炼函数](../提炼函数/)把共享的逻辑抽取出来；[函数参数化](../函数参数化/)把偶然的差异变成显式的输入；当重复存在于兄弟类之中时，[函数上移](../函数上移/)把它们移到共同的父类中。在合并之前，针对每一处差异决定它是有意为之的（把它作为数据保留下来）还是一个缺陷（删除它）。

```typescript
// shipping/policy.ts: the one place shipping rules live.
export interface ShippingRates {
  freeShippingThresholdCents: number;
  zones: Array<{ matches: (to: Address) => boolean; baseCents: number; perKgCents: number }>;
}

export const defaultRates: ShippingRates = {
  freeShippingThresholdCents: 7_500,
  zones: [
    { matches: (a) => a.country === "US" && ["AK", "HI"].includes(a.region), baseCents: 1_299, perKgCents: 120 },
    { matches: (a) => a.country === "US", baseCents: 599, perKgCents: 120 },
    { matches: () => true, baseCents: 1_499, perKgCents: 450 },
  ],
};

export function shippingCents(lines: CartLine[], to: Address, rates: ShippingRates = defaultRates): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= rates.freeShippingThresholdCents) return 0;

  const zone = rates.zones.find((z) => z.matches(to));
  if (!zone) throw new Error(`No shipping zone for ${to.country}-${to.region}`);

  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  return zone.baseCents + Math.ceil(grams / 1_000) * zone.perKgCents;
}

// Callers: web checkout, API quotes, and invoices all delegate.
const cart: CartLine[] = [{ sku: "KETTLE-2L", quantity: 1, unitPriceCents: 4_200, weightGrams: 1_350 }];
console.log(shippingCents(cart, { country: "US", region: "HI" })); // 1_299 + 2 * 120 = 1_539
console.log(shippingCents(cart, { country: "US", region: "OR" })); // 599 + 2 * 120 = 839
```

现在，一次门槛修改只需一处编辑，夏威夷规则在每一个渠道中都适用，而一组测试就能把策略固定下来。那个真实存在的偏远地区差异变成了数据；而 `>` 与 `>=` 的差异以及向下取整与向上取整的差异，作为缺陷，都消失了。

针对一个真实代码库的实用步骤序列：

1. **找出克隆。** 运行一个克隆检测器，然后通过阅读进行确认。按照克隆所编码的知识对它们进行分组，而不仅仅是按照文本上的相似性。
2. **固定当前的行为**：为每一个副本编写测试，包括那些奇怪的情况，使你能在合并改变了某个结果时注意到。
3. **对每一处差异进行分类**，判断它是有意为之的还是偶然的，当你无法分辨时就去问领域负责人。
4. **一次一个调用方地进行抽取和迁移**，把旧函数作为一个单薄的委托保留下来，直到所有的调用方都迁移完毕。
5. **添加一道防护。** 在持续集成中进行克隆检测，并设置一个合理的阈值，防止新的副本堆积起来。

在另一个方向上也要小心。Sandi Metz 的文章“The Wrong Abstraction”认为，重复远比一个不合适的抽象便宜：如果合并迫使你为每一个调用方添加标志和特殊情况，那么这些副本就并不真的是同一份知识。[三次法则](../三次法则/)是一个很有用的默认做法：容忍第二个副本，在第三个副本出现时进行合并。

## 何时使用

有意的重复有时候是更好的选择：

- **只是看起来相似的两份代码。** 如果这些逻辑服务于不同的业务规则，只是碰巧在今天是一致的，而将来会因为不同的原因而改变，那么把它们分开可以避免把不相关的关注点耦合在一起。
- **跨越服务或团队的边界。** 在独立部署的服务之间共享一个库会造成发布上的耦合。少量重复的代码，例如一个映射函数，常常比一个共享的依赖更便宜。
- **测试。** 测试代码更看重可读性而不是复用。准备步骤中的一些重复能让每一个测试都可以被独立地理解，尽管当准备工作变得很长时，一个[测试数据生成器](../测试数据生成器/)会有所帮助。
- **在第三次出现之前。** 遵循三次法则，在你了解到实际上有什么在变化的过程中保留第二个副本是合理的，只要你计划之后重新审视它。
- **将会被扔掉的原型和探针。**

## 何时不使用

- **当这些副本编码的是同一条业务规则时。** 价格、税费、权限和验证必须有一个单一的事实来源，否则各个渠道就会意见不一。
- **当代码是安全敏感的时。** 身份验证检查、输入清理和密码学代码必须同时在所有地方打上补丁，而重复让这变得不太可能。
- **当你已经在同步地编辑副本时。** 如果对一个副本的每一次修改之后都跟着对其他副本的同样修改，那么重复现在就在让你付出代价。
- **当副本已经开始偏离时。** 没有解释的差异是潜在的缺陷；趁着还有人记得最初的意图时进行合并。
- **当你在复制你不理解的代码时。** 那既是重复，也是[货物崇拜编程](../货物崇拜编程/)，而副本会把它的谜团一起带过去。

## 相关模式

- [重复代码](../重复代码/)：复制粘贴编程所产生的代码异味；异味描述的是代码，而反模式描述的是造成它的习惯。
- [不要重复自己](../不要重复自己/)：被违反的原则，它关乎的是单一的知识来源，而不是完全相同的字符。
- [三次法则](../三次法则/)：防止过早合并的一道防护，决定重复何时才值得一个抽象。
- [提炼函数](../提炼函数/)和[函数参数化](../函数参数化/)：合并副本的主要重构手法。
- [函数上移](../函数上移/)：合并存在于兄弟子类之中的重复。
- [霰弹式修改](../霰弹式修改/)：分散的副本在修改时表现出的症状。
- [货物崇拜编程](../货物崇拜编程/)：不加理解地复制；常常与复制粘贴相伴而行。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. "Skip" McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。把剪切粘贴编程列为开发反模式之一。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。Duplicated Code 是目录中的第一个异味，并附有解决它的重构手法。<https://refactoring.com/>
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: From Journeyman to Master*，Addison-Wesley，1999 年；20 周年纪念版，2019 年。DRY 原则的出处。
- Sandi Metz，“The Wrong Abstraction”，2016 年。<https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Chanchal K. Roy、James R. Cordy 和 Rainer Koschke，“Comparison and Evaluation of Code Clone Detection Techniques and Tools: A Qualitative Approach”，载于 *Science of Computer Programming* 74(7)，2009 年。
- Elmar Juergens、Florian Deissenboeck、Benjamin Hummel 和 Stefan Wagner，“Do Code Clones Matter?”，载于 *Proceedings of the 31st International Conference on Software Engineering (ICSE)*，IEEE，2009 年。
- Cory J. Kapser 和 Michael W. Godfrey，“'Cloning Considered Harmful' Considered Harmful: Patterns of Cloning in Software”，载于 *Empirical Software Engineering* 13(6)，2008 年。认为某些克隆是一种合理的工程选择。
- Wikipedia，“Copy-and-paste programming”。<https://en.wikipedia.org/wiki/Copy-and-paste_programming>
- Wikipedia，“Duplicate code”。<https://en.wikipedia.org/wiki/Duplicate_code>
