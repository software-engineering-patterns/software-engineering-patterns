---
title: 条件复杂度
slug: 条件复杂度
category: code-smells
kind: code-smell
summary: 已经变得如此庞大、嵌套或纠缠的分支逻辑，以至于不通过手工追踪，没有人能说出对于一个给定的输入会运行哪一条路径。
aliases:
  - 条件复杂性
  - 复杂的条件
  - 条件蔓延
  - Complex Conditional
  - Conditional Sprawl
tags:
  - refactoring
  - complexity
  - readability
  - maintainability
  - polymorphism
related:
  - 以策略取代条件逻辑
  - 以多态取代条件表达式
  - 分解条件表达式
  - 以卫语句取代嵌套条件表达式
  - 引入空对象
  - 重复的-switch
  - 箭头型代码
  - 组合爆炸
---
# 条件复杂度

## 概要

条件复杂性是分支逻辑已经长得超出了它的容器时所散发的异味。一个一开始只有一个 `if` 的函数，现在带着十几个，嵌套三层深，每一个都守护着某人在截止日期压力下添加的一个特殊情况。Joshua Kerievsky 在 *Refactoring to Patterns* 中为这种异味命名，并为它配上了一些重构手法，把变化从条件判断中移出来，移进对象之中：策略、状态、装饰器和空对象。修复的办法很少是“更少的功能”；而是给每一种变化一个属于它自己的地方，使关于适用哪一种变化的决定只被清楚地作出一次。

## 症状

- 一个单一的函数容纳着一长串 `if`/`else if` 或者一个有着许多 case 的 `switch`，而其中好几个 case 包含着它们自己的嵌套条件。
- 布尔表达式用 `&&`、`||` 和 `!` 组合了三个或更多的条件，而你需要一支笔才能弄清楚它们什么时候为真。
- 同一个标志或类型字段在一个函数中的好几个地方被测试，因为针对那个变体的行为散落在各个步骤之间。
- 新的需求以“在这里再加一个分支”的形式到来，而每一次修改都会触及同一个函数。
- 这个函数的测试数量众多、重复，而你仍然不确定是否覆盖了每一条路径。
- 静态分析报告这个函数有着很高的[圈复杂度](https://en.wikipedia.org/wiki/Cyclomatic_complexity)（穿过代码的独立路径的数量）或者很高的认知复杂度。
- 代码评审意见问道“当客户是会员*并且*包裹是危险品时会发生什么？”，而作者必须运行代码才能回答。

条件复杂性与好几个邻居有所重叠，而说出正确的那一个名称，就指向了正确的修复办法。[重复的 switch](../重复的-switch/)关乎的是*同一个* switch 出现在许多函数之中；条件复杂性关乎的是一个分支本身过于密集的地方。[箭头型代码](../箭头型代码/)描述的是深度嵌套的视觉形状；它是条件复杂性的一种常见症状，而条件复杂性也可以表现为很长的扁平链条或纠缠的布尔表达式。[组合爆炸](../组合爆炸/)是类层面的版本，在那里变化成倍地增加为许多近乎重复的方法或类，而不是分支。一个[标记参数](../标记参数/)常常是一个新分支进入一个函数的门户。而[过长函数](../过长函数/)常常与这种异味结伴而行，因为条件判断是最容易不断追加的东西。

## 危害

**它难以阅读。** 每一个分支都会让读者必须记在心里的可能路径的数量翻倍。嵌套会让它们成倍增加。一个有着十个独立决策的函数，原则上有一千多条路径，而读者无从知道作者实际上考虑过哪些组合。

**它难以安全地修改。** 当针对一个变体的行为分散在好几个分支之中时，修改那个变体就意味着要找到每一个提到它的分支。遗漏了一个，你就发布了一条只应用了一半的规则。添加一个变体意味着要阅读整个函数，看看它应该在哪里被处理，这违反了[开闭原则](../开闭原则/)：你无法在不修改已经能工作的代码的情况下扩展行为。

**它难以测试。** 路径覆盖会随着独立决策的数量呈指数增长。团队的反应是测试常见的路径，然后祈祷，而缺陷就住在那些没有人写下来的组合之中。

**它隐藏了领域。** 一串针对 `customer.tier`、`order.region` 和 `item.category` 的条件，通常编码着真实的业务概念：定价策略、配送规则、账户状态。被埋在分支之中，这些概念没有名称，没有文档，也没有一个单一的家。业务词汇消失在了语法之中。

**它会招来更多的同类。** 向一个满是特殊情况的函数添加一个特殊情况，最便宜的方式就是再加一个 `if`。每一次添加都会降低下一次的门槛，这就是为什么这种异味会稳定地增长，而不是一下子全部出现。

## 成因

- **增量式的功能开发。** 每一个需求都很小又很紧急，而一个新的分支是满足它的最小修改。没有哪一次单独的提交看起来是错的。
- **用类型代码代替类型。** 一个诸如 `kind: "standard" | "express" | "freight"` 之类的字符串或枚举字段，招来代码根据它进行切换，而每当一种新的类型到来时，每一个 switch 都会增长。参见[基本类型偏执](../基本类型偏执/)。
- **缺失的状态建模。** 一个在生命周期中流转（草稿、已提交、已批准、已发货）、却把它的状态存储为一个字段的对象，最终到处都是“如果状态是 X 并且 Y，那么”的检查。[状态模式](../状态模式/)模式或者一个[有限状态机](../有限状态机/)会让转换变得明确。
- **空值检查。** 必须在每一步都防范一个缺失的协作者的代码，会长出 `if (x != null)` 守卫，而一个[空对象模式](../空对象模式/)会消除它们。
- **可选的装饰。** 只是有时包装核心行为的特性（日志、折扣、礼品包装），被表达为围绕核心逻辑的 `if (enabled)` 代码块，而不是[装饰器模式](../装饰器模式/)层。
- **害怕间接层。** 开发者有时会回避多态，因为“它更难理解”，结果却得到了更难理解的东西。

## 示例

下面是一家网上商店的一个运费报价函数。它一开始只有两家承运商和一个统一的费率。两年之后，它看起来是这样的。

```typescript
type ShippingMethod = "standard" | "express" | "freight";
type Region = "domestic" | "eu" | "international";

interface Parcel {
  weightKg: number;
  hazardous: boolean;
  oversize: boolean;
}

interface QuoteRequest {
  method: ShippingMethod;
  region: Region;
  parcel: Parcel;
  memberTier: "none" | "silver" | "gold";
  promoCode?: string;
}

function quoteShippingCents(req: QuoteRequest): number {
  let cost = 0;
  if (req.method === "standard") {
    if (req.parcel.hazardous) {
      throw new Error("Standard shipping cannot carry hazardous goods");
    }
    if (req.region === "domestic") {
      cost = req.parcel.weightKg <= 2 ? 499 : 499 + Math.ceil(req.parcel.weightKg - 2) * 150;
    } else if (req.region === "eu") {
      cost = 1299 + Math.ceil(req.parcel.weightKg) * 200;
    } else {
      cost = 2499 + Math.ceil(req.parcel.weightKg) * 350;
    }
    if (req.memberTier === "gold" || (req.memberTier === "silver" && req.region === "domestic")) {
      cost = 0;
    }
  } else if (req.method === "express") {
    if (req.parcel.hazardous && req.region !== "domestic") {
      throw new Error("Express hazardous shipping is domestic only");
    }
    cost = req.region === "domestic" ? 1499 : req.region === "eu" ? 2999 : 5999;
    cost += Math.ceil(req.parcel.weightKg) * (req.region === "international" ? 500 : 250);
    if (req.parcel.hazardous) cost += 2000;
    if (req.memberTier === "gold") cost = Math.round(cost * 0.5);
  } else {
    if (req.parcel.weightKg < 30) {
      throw new Error("Freight requires at least 30 kg");
    }
    cost = 9999 + Math.ceil(req.parcel.weightKg) * 80;
    if (req.parcel.hazardous) cost += 5000;
  }
  if (req.parcel.oversize && req.method !== "freight") {
    cost += 1500;
  }
  if (req.promoCode === "FREESHIP" && req.method === "standard" && req.region === "domestic") {
    cost = 0;
  }
  return cost;
}
```

这里的每一行都是一条合理的业务规则。合在一起，它们构成了一个函数，在其中金卡会员的折扣、危险品附加费和超大件费用各自在两三个地方被决定，而最后那几个 `if` 代码块的顺序以没有人写下来的方式影响着结果。（`FREESHIP` 会取消超大件费用吗？在这里会，但那是顺序上的一个意外。）添加第四种方式，比如说当日快递，意味着要把它全部读一遍。

重构后的版本给每一种配送方式它自己的[策略模式](../策略模式/)，并把横切的调整表达为一个由小的、具名的规则组成的有序列表。

```typescript
class ShippingNotAvailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShippingNotAvailableError";
  }
}

interface ShippingRate {
  readonly method: ShippingMethod;
  /** Throws ShippingNotAvailableError when the method cannot carry this parcel. */
  baseCents(region: Region, parcel: Parcel): number;
}

const perKg = (weightKg: number, cents: number): number => Math.ceil(weightKg) * cents;

const standardRate: ShippingRate = {
  method: "standard",
  baseCents(region, parcel) {
    if (parcel.hazardous) {
      throw new ShippingNotAvailableError("Standard shipping cannot carry hazardous goods");
    }
    switch (region) {
      case "domestic":
        return 499 + perKg(Math.max(0, parcel.weightKg - 2), 150);
      case "eu":
        return 1299 + perKg(parcel.weightKg, 200);
      case "international":
        return 2499 + perKg(parcel.weightKg, 350);
    }
  },
};

const expressRate: ShippingRate = {
  method: "express",
  baseCents(region, parcel) {
    if (parcel.hazardous && region !== "domestic") {
      throw new ShippingNotAvailableError("Express hazardous shipping is domestic only");
    }
    const base = { domestic: 1499, eu: 2999, international: 5999 }[region];
    const perKgCents = region === "international" ? 500 : 250;
    return base + perKg(parcel.weightKg, perKgCents) + (parcel.hazardous ? 2000 : 0);
  },
};

const freightRate: ShippingRate = {
  method: "freight",
  baseCents(_region, parcel) {
    if (parcel.weightKg < 30) {
      throw new ShippingNotAvailableError("Freight requires at least 30 kg");
    }
    return 9999 + perKg(parcel.weightKg, 80) + (parcel.hazardous ? 5000 : 0);
  },
};

const rates: Record<ShippingMethod, ShippingRate> = {
  standard: standardRate,
  express: expressRate,
  freight: freightRate,
};

/** An adjustment sees the request and the running total, and returns the new total. */
interface Adjustment {
  readonly name: string;
  apply(req: QuoteRequest, cents: number): number;
}

const adjustments: readonly Adjustment[] = [
  {
    name: "member benefit",
    apply: (req, cents) => {
      if (req.method === "standard" && req.memberTier === "gold") return 0;
      if (req.method === "standard" && req.memberTier === "silver" && req.region === "domestic") return 0;
      if (req.method === "express" && req.memberTier === "gold") return Math.round(cents * 0.5);
      return cents;
    },
  },
  {
    name: "oversize surcharge",
    apply: (req, cents) => (req.parcel.oversize && req.method !== "freight" ? cents + 1500 : cents),
  },
  {
    name: "FREESHIP promotion",
    apply: (req, cents) =>
      req.promoCode === "FREESHIP" && req.method === "standard" && req.region === "domestic" ? 0 : cents,
  },
];

export function quoteShippingCents(req: QuoteRequest): number {
  const base = rates[req.method].baseCents(req.region, req.parcel);
  return adjustments.reduce((cents, adjustment) => adjustment.apply(req, cents), base);
}
```

而调用方的形态没有改变：

```typescript
const quote = quoteShippingCents({
  method: "express",
  region: "domestic",
  parcel: { weightKg: 3.2, hazardous: false, oversize: true },
  memberTier: "gold",
});
console.log(`Express quote: ${(quote / 100).toFixed(2)}`); // (1499 + 1000) * 0.5 + 1500 = 2750 cents
```

除了移动代码之外，还有几件事情发生了变化。每一种方式的定价现在住在一个你可以单独阅读、并用少数几个用例来测试的对象之中。`standardRate` 内部针对 `region` 的 `switch` 在一个联合类型上是穷尽的，所以如果有人添加了一个新的地区，TypeScript 的严格模式会标记出一个缺失的返回值。之前隐含的顺序问题现在变得明确了：调整按列表的顺序运行，列表有名称，而一位评审者可以看到会员福利在超大件费用之前，而促销排在最后，与旧函数的行为完全一致。因为这是一次重构，它保留了那种行为；如果业务部门决定金卡会员也不应该支付超大件费用，那么现在这只是一行的重新排序，而不是一个考古项目。一种诸如当日快递之类的新方式是一个新的 `ShippingRate` 加上 `rates` 中的一个条目；`Record<ShippingMethod, ShippingRate>` 类型会拒绝编译，直到你添加了它。

注意什么*没有*发生：仍然有条件判断。目标从来都不是零个 `if` 语句。而是给每一个决定一个家和一个名称，并让每一个剩下的条件判断短到一眼就能读懂。

## 有效的重构手法

从能够澄清代码的最便宜的重构手法开始，只有当变化是真实的、反复出现的时，才求助于模式。

- [分解条件表达式](../分解条件表达式/)：把条件和每一个分支提取为命名良好的函数。对于一个密集的布尔表达式，它单独使用常常就足够了，也是在任何更大的手法之前很好的第一步。
- [合并条件表达式](../合并条件表达式/)：把导致同样结果的好几个检查合并成一个具名的条件。
- [以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)：先处理不寻常的情况并提前返回，展平[箭头型代码](../箭头型代码/)，使主路径能够直接向下阅读。
- [以策略取代条件逻辑](../以策略取代条件逻辑/)：当分支是在一个算法的多个变体之中进行选择时，Kerievsky 的主要疗法，就像配送的示例那样。
- [以多态取代条件表达式](../以多态取代条件表达式/)：Fowler 的版本，在那里变化属于一个你已经拥有的对象的类型。当这个类型目前是一个字符串或枚举时，把它与[以子类取代类型码](../以子类取代类型码/)搭配使用。
- [引入空对象](../引入空对象/)：通过给“这里什么也没有”的情况一个带有什么也不做的行为的对象，来消除重复的空值检查。
- 用[状态模式](../状态模式/)模式或者一个明确的[有限状态机](../有限状态机/)为由生命周期驱动的分支建模。Kerievsky 把这称为“Replace State-Altering Conditionals with State”。
- 用[装饰器模式](../装饰器模式/)包装可选的附加行为，Kerievsky 把这描述为“Move Embellishment to Decorator”。
- 当业务用户拥有这些规则、并且它们经常变化时，考虑使用一个用于可组合谓词的[规约模式](../规约模式/)，或者一个[规则引擎](../规则引擎/)，或者一张作为数据保存的[决策表](https://en.wikipedia.org/wiki/Decision_table)。

## 何时使用

在以下情况下，容忍这种异味是一个合理的选择：

- 条件判断很长，但是扁平的，并且把一个输入映射到一个输出，例如一个从错误代码到消息的 `switch`。一张查找表或一个普通的 `switch` 比一个类层次结构更清晰。
- 分支住在一个单一的、经过良好测试的、很少变化的函数之中。把稳定的代码重构为模式收获甚微，还有造成回归的风险。
- 这段代码位于一个系统边界上（解析一个请求、分派一个命令行命令、映射一个数据库行），在那里一个集中的 switch 是作出这个决定的诚实之处。一个挑选策略的工厂本身就是一个条件判断，而这没有问题。
- 你正在做原型，而变化还不为人知。等到第三或第四个变体向你展示出真正的变化轴，再引入抽象；过早的策略会变成[夸夸其谈通用性](../夸夸其谈通用性/)。
- 对性能至关重要的内层循环，在那里动态分派所带来的经过测量的开销是有影响的。这比人们所以为的更少见，所以先进行测量。

## 何时不使用

在以下情况下，这种异味必须被修复，而不是被容忍：

- 同一个函数在大多数发布中都会变化，而每一次修改都会添加一个分支。这是这种变化值得拥有它自己的家的最清晰的迹象。
- 缺陷不断地出现在条件的组合之中，或者评审者不运行代码就无法回答“当 X 和 Y 同时成立时会发生什么？”。
- 同一个类型代码或状态字段在函数之内的好几个地方被测试，或者在多个函数之间被测试（到那时你也有了[重复的 switch](../重复的-switch/)）。
- 条件判断编码了一个对象的生命周期，而非法的转换是可能发生的。明确地为状态建模，最好让[非法状态无法表示](../让非法状态无法表示/)。
- 测试需要大量的、重复的设置才能到达单个分支，所以覆盖率很低，而且越来越低。
- 不同的团队或业务负责人对不同的分支负责，所以这个函数已经变成了一个合并冲突的热点。

## 相关模式

- [重复的 switch](../重复的-switch/)：在多个函数之间被重复的同一个条件判断；条件复杂性是一个地方的一个密集的条件判断。
- [箭头型代码](../箭头型代码/)：条件复杂性常常呈现的深度嵌套的形状；卫语句修复的是这个形状。
- [组合爆炸](../组合爆炸/)：变化成倍地增加为许多方法或类，而不是许多分支。
- [过长函数](../过长函数/)：常常同时出现，因为分支是最容易追加的东西。
- [标记参数](../标记参数/)：一个迫使被调用方内部产生一个分支的布尔参数，常常是复杂性开始的方式。
- [策略模式](../策略模式/)：最常从一个选择算法的复杂条件判断中提取出来的模式。
- [状态模式](../状态模式/)：当分支依赖于一个对象的生命周期时，应当提取出来的模式。
- [开闭原则](../开闭原则/)：复杂的条件判断通常所违反的原则。

## 参考文献与延伸阅读

- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。为条件复杂性异味命名，并收录了 Replace Conditional Logic with Strategy、Move Embellishment to Decorator、Replace State-Altering Conditionals with State 以及 Introduce Null Object。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。关于简化条件逻辑的那一章涵盖了 Decompose Conditional、卫语句以及 Replace Conditional with Polymorphism。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Conditional with Polymorphism”，Refactoring 目录。<https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Martin Fowler，“FlagArgument”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/FlagArgument.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。Strategy、State 和 Decorator 模式。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。关于以条件判断为主的异味及其解药的练习。
- Thomas J. McCabe，“A Complexity Measure”，载于 *IEEE Transactions on Software Engineering*，SE-2(4)，1976 年。圈复杂度的起源。<https://doi.org/10.1109/TSE.1976.233837>
- G. Ann Campbell，“Cognitive Complexity: A new way of measuring understandability”，SonarSource 白皮书，2018 年。一种对嵌套的惩罚比圈复杂度更重的指标。
- TypeScript Handbook，“Narrowing”，包括使用 `never` 进行穷尽性检查。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
