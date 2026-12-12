---
title: 重复代码
slug: 重复代码
category: code-smells
kind: code-smell
summary: 同样的逻辑或同样的知识出现在不止一个地方，于是每一次修改都必须在所有这些地方被找到并一致地完成。
aliases:
  - 重复代码
  - 代码克隆
  - Duplicate Code
  - Code Clones
tags:
  - maintainability
  - refactoring
  - dry
  - code-quality
related:
  - 复制粘贴编程
  - 不要重复自己
  - 三次法则
  - 提炼函数
  - 函数上移
  - 函数参数化
  - 霰弹式修改
  - 以函数调用取代内联代码
---
# 重复代码

## 概要

[重复代码](https://en.wikipedia.org/wiki/Duplicate_code)是在两个或更多地方写出来的同样的结构或同样的业务规则。每一份副本都必须被单独地阅读和理解，而当规则变化时，每一份副本都必须以同样的方式变化。在 *Refactoring* 中，Martin Fowler 和 Kent Beck 把它放在异味列表的前列：如果你在不止一个地方看到同样的代码结构，那么只要你找到一种方式把它们统一起来，你的程序就会变得更好。微妙的部分在于区分真正的重复（一份知识被写了两遍）与巧合的相似（两份知识今天碰巧看起来很像）。

## 症状

- 两个函数，或者一个函数的两个分支，有着同样的语句序列，只在名称或字面量上有细微的差异。
- 一个必须在好几个地方应用的缺陷修复，以及后来的一份缺陷报告，结果发现是“我们在一个地方修复了它，却没有在另一个地方修复”。
- 两个本应始终一致的数字（一份报价和一张发票，一次预览和一次确认），偶尔却不一致。
- 拥有几乎完全相同的方法的兄弟类。
- 同一条验证规则在前端、API 处理程序和一个批处理作业中都被实现了一遍，每一个都略有不同。
- 搜索一个业务术语（一个阈值、一项费用、一个状态）的结果，在许多文件中返回了同一个常量。
- 一个诸如 jscpd 之类的克隆检测器，或者一个静态分析工具的重复报告，反复标记出同样的代码块。

## 危害

重复会成倍地增加对被重复的逻辑进行每一次修改的成本。那是显而易见的成本，而且它是真实的，但它并不是最糟糕的那一个。

最糟糕的成本是**分歧**。副本会漂移。一份副本得到了一个缺陷修复，另一份得到了一个新的边界情况，第三份则无人问津。一年之后，这些副本以没有人想要的方式各不相同，而没有人能分辨出哪些差异是有意为之的。读者现在必须逐行比较这些副本，才能弄清楚两个运费计算中 `>=` 和 `>` 之间的差异是一条业务规则还是一次意外。

重复还会**隐藏概念**。如果“我们如何计算运费”在三个地方被内联地写出来，那么代码库中就没有一个叫作运费策略的单一事物。没有地方可以为它编写测试，没有地方可以为它编写文档，没有名称可以搜索，也没有明显的负责人。把这些副本合并到一起，常常会揭示出一个领域专家们早已有一个词语来称呼的概念。

最后，重复会**让代码库膨胀**，这会让一切都变慢：阅读、评审、搜索、测试和编译。

## 成因

- **在时间压力下复制粘贴。** 得到一个与第一个功能相似的第二个功能的最快方式，就是复制第一个。这种习惯在[复制粘贴编程](../复制粘贴编程/)反模式中有所描述；而这种异味就是它留下来的代码。
- **并行开发。** 两个人或两个团队在同一时间解决同一个问题，却不知道彼此的存在。
- **害怕触碰共享的代码。** 修改原件可能会破坏它现有的调用方，所以开发者复制了它，并修改了副本。
- **组织边界。** 无法轻易修改彼此代码的团队，会重新实现他们所需要的东西。有时这是正确的选择（见下文）。
- **缺失的抽象。** 语言、框架或代码库缺少那个能让你只表达一次共享逻辑的概念，所以人们每次都把它写出来。
- **分层的重复。** 同一条规则出现在用户界面、服务和数据库之中，因为每一层都想自己进行验证。

## 示例

一家网上商店在两个地方计算运费：一次在结账时向顾客显示一份报价，另一次在计费时在发票上添加一行。计费团队在一年前复制了结账的函数。从那以后，双方各自独立地进行了修改。

```typescript
// checkout/shipping-quote.ts
export function quoteShippingCents(order: Order): number {
  const weightKg = order.lines.reduce((sum, line) => sum + line.weightKg * line.quantity, 0);
  let fee = 499 + Math.max(0, weightKg - 2) * 125;
  if (order.destination.country !== "US") fee += 1500;
  if (order.subtotalCents >= 7500) fee = 0;
  return Math.round(fee);
}

// billing/invoice-lines.ts
export function shippingInvoiceLine(invoice: Invoice): InvoiceLine {
  let kg = 0;
  for (const item of invoice.items) kg += item.weightKg * item.quantity;
  let shipping = 499 + Math.max(0, Math.ceil(kg) - 2) * 125;
  if (invoice.shipTo.country !== "US") shipping += 1500;
  if (invoice.subtotalCents > 7500) shipping = 0;
  return { description: "Shipping", amountCents: Math.round(shipping) };
}
```

仔细看，你会发现两处差异。计费把重量向上取整到下一个整公斤（`Math.ceil`），并且计费只对严格超过 75 美元的订单免除运费，而结账在恰好 75 美元时就免除了运费。一位订单为 75.00 美元的顾客在结账时看到了免运费，然后却在发票上被收取了运费。随之而来的是支持工单。

两个版本都不是显而易见的“正确的那一个”。这很典型：到重复造成一个可见的缺陷时，首要的工作是询问业务部门哪一条规则是正确的。假设答案是“重量向上取整，75 美元或以上免运费”。修复的办法是把这条规则只表达一次，作为一个基于它所需要的事实的纯函数，并让两个调用方都使用它。

```typescript
// shipping/shipping-fee-policy.ts
export interface ShipmentFacts {
  totalWeightKg: number;
  destinationCountry: string;
  orderSubtotalCents: number;
}

const BASE_FEE_CENTS = 499;
const INCLUDED_WEIGHT_KG = 2;
const PER_EXTRA_KG_CENTS = 125;
const INTERNATIONAL_SURCHARGE_CENTS = 1500;
const FREE_SHIPPING_THRESHOLD_CENTS = 7500;

export function shippingFeeCents(facts: ShipmentFacts): number {
  if (facts.orderSubtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) return 0;

  const billableKg = Math.max(0, Math.ceil(facts.totalWeightKg) - INCLUDED_WEIGHT_KG);
  const surcharge = facts.destinationCountry === "US" ? 0 : INTERNATIONAL_SURCHARGE_CENTS;
  return BASE_FEE_CENTS + billableKg * PER_EXTRA_KG_CENTS + surcharge;
}

export function totalWeightKg(lines: ReadonlyArray<{ weightKg: number; quantity: number }>): number {
  return lines.reduce((sum, line) => sum + line.weightKg * line.quantity, 0);
}
```

```typescript
// checkout/shipping-quote.ts
import { shippingFeeCents, totalWeightKg } from "../shipping/shipping-fee-policy";

export function quoteShippingCents(order: Order): number {
  return shippingFeeCents({
    totalWeightKg: totalWeightKg(order.lines),
    destinationCountry: order.destination.country,
    orderSubtotalCents: order.subtotalCents,
  });
}

// billing/invoice-lines.ts
import { shippingFeeCents, totalWeightKg } from "../shipping/shipping-fee-policy";

export function shippingInvoiceLine(invoice: Invoice): InvoiceLine {
  const amountCents = shippingFeeCents({
    totalWeightKg: totalWeightKg(invoice.items),
    destinationCountry: invoice.shipTo.country,
    orderSubtotalCents: invoice.subtotalCents,
  });
  return { description: "Shipping", amountCents };
}
```

现在，这个策略有了一个名称、一个家以及一套测试。注意，这个共享的函数接受的是普通的事实，而不是一个 `Order` 或一个 `Invoice`。这使结账和计费不会与彼此的数据模型耦合在一起；它们只依赖于运费模块。在把每一个调用方切换过来之前，添加一两个[特征测试](../特征测试/)来固定当前的行为，使唯一发生变化的行为是业务部门要求你修改的那一个。

## 有效的重构手法

- [提炼函数](../提炼函数/)：基本的手法。把重复的语句拉进一个函数之中，并在每一个地方调用它。
- [移动语句](../移动语句/)：当副本与其他代码交织在一起时，首先把重复的行移到彼此相邻的位置，使它们能够被干净地提取出来。
- [函数参数化](../函数参数化/)：当两个函数只在一个字面量值上不同时（`applyTenPercentDiscount` 和 `applyFivePercentDiscount`），把它们合并为一个接受这个值作为参数的函数。
- [以函数调用取代内联代码](../以函数调用取代内联代码/)：当一个库或一个现有的函数已经做了内联代码所做的事情时，调用它。
- [函数上移](../函数上移/)和[字段上移](../字段上移/)：当兄弟子类共享代码时，把它移到超类之中。如果没有超类，[提炼超类](../提炼超类/)会创建那个超类。
- [替换算法](../替换算法/)：当两份副本以不同的方式计算出同样的结果时，挑选更清晰的那一个，并替换另一个。
- [函数组合成变换](../函数组合成变换/)：当好几个地方从一条记录中派生出同样的值时，只计算一次。

## 何时使用

容忍一些重复是一个合理的、有时甚至是更好的选择：

- **只出现了两次，而你还不确定它们是否是同一个概念。** [三次法则](../三次法则/)建议等待第三份副本，那时真正的抽象的形态会更清晰。
- **相似性是巧合的。** 两条看起来很像、但属于不同业务概念的规则，会因为不同的原因而变化。一条税费舍入规则和一条会员积分舍入规则今天可能共享三行代码，明天就可能产生分歧。合并它们制造的是耦合，而不是复用。Sandi Metz 的文章“The Wrong Abstraction”论证了重复远比错误的抽象便宜。
- **跨越服务或团队的边界。** 在独立部署的服务之间共享一个库，会把它们的发布周期耦合在一起。复制一小段逻辑可能比协调每一次修改更便宜。
- **测试。** 测试代码更看重可读性而不是复用。一点能让每一个测试都可以单独阅读的重复设置，常常好过一个巧妙的共享辅助函数。
- **生成的代码**，在那里事实来源是生成器，而不是输出。

## 何时不使用

在以下情况下，消除重复：

- 这些副本编码了一条业务规则、一项策略或一个计算，它必须在每一个地方都给出同样的答案，例如价格、费用、税费、权限或资格。
- 一个缺陷已经在一份副本中被修复，却没有在其他副本中被修复，或者两个本应一致的输出已经出现了不一致。
- 重复的代码与安全相关（输入验证、授权检查、转义）。不一致的副本正是绕过漏洞产生的方式。
- 你已经到了第三份副本，或者你正要制造它。
- 你反正要修改这段逻辑。先统一，然后只修改一次。
- 对一个功能的每一次修改都必然需要在别的地方进行同样的编辑，这是从重复中成长起来的[霰弹式修改](../霰弹式修改/)异味。

## 相关模式

- [复制粘贴编程](../复制粘贴编程/)：最常产生这种异味（由此产生的代码）的反模式（一种工作习惯）。
- [不要重复自己](../不要重复自己/)：解药背后的原则。它关乎的是知识有一个权威的表示，而不是文本永远不重复。
- [三次法则](../三次法则/)：一条关于何时提取共享代码的启发式规则。
- [霰弹式修改](../霰弹式修改/)：修改重复的逻辑时的感受。
- [发散式变化](../发散式变化/)：相反的失败，太多不相关的逻辑被合并进一个模块之中。
- [提炼函数](../提炼函数/)、[函数参数化](../函数参数化/)和[函数上移](../函数上移/)：消除重复的主要重构手法。
- [夸夸其谈通用性](../夸夸其谈通用性/)：当你在真正的重复存在之前就过早地进行抽象时，所得到的东西。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: Your Journey to Mastery*，20 周年纪念版，Addison-Wesley，2019 年。DRY 原则的出处。
- Sandi Metz，“The Wrong Abstraction”，2016 年。<https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Don Roberts 的三次法则，如 Martin Fowler 在 *Refactoring* 第 2 章中所描述的那样。
- Michael Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。
- jscpd，一个适用于许多语言的复制粘贴检测器。<https://github.com/kucherenko/jscpd>
- Wikipedia，“Duplicate code”。<https://en.wikipedia.org/wiki/Duplicate_code>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
