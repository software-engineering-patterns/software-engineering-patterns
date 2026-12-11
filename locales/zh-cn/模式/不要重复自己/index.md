---
title: 不要重复自己
slug: 不要重复自己
category: principles
kind: principle
summary: 为系统中的每一项知识提供一个权威的归宿，并从它派生出其余的一切，使这项知识的改变只需在一个地方进行。
aliases:
  - DRY
  - 单一事实来源
  - 一次且仅一次
  - Single source of truth
  - Once and only once
tags:
  - duplication
  - maintainability
  - knowledge
  - refactoring
related:
  - 重复代码
  - 复制粘贴编程
  - 三次法则
  - 单一职责原则
  - 霰弹式修改
  - 提炼函数
  - 函数参数化
  - 你不会需要它
---
# 不要重复自己

## 概要

不要重复自己（DRY，Don't Repeat Yourself）说的是，系统中的每一项知识，例如一条业务规则、一个限额、一种数据格式或一个映射关系，都应当恰好只被写在一个地方。所有需要这项知识的东西都应当引用它，或者由它生成。当规则改变时，你只需改变一样东西，没有任何东西会因为被遗漏而过时。DRY 关乎知识，而不是恰好看起来相似的代码行。

## 表述

Andy Hunt 和 Dave Thomas 在 *The Pragmatic Programmer*（1999 年）中定义了这条原则：

> 每一项知识在系统中都必须有一个单一的、无歧义的、权威的表示。

它的反面有时被戏称为 WET：“什么都写两遍”（write everything twice），或者“我们喜欢打字”（we enjoy typing）。

## 起源

Hunt 和 Thomas 在 *The Pragmatic Programmer* 的“The Evils of Duplication”一节中提出了 DRY。他们把它应用到远远超出源代码的范围：数据库模式、构建脚本、文档、测试计划和配置。他们还把重复悄悄潜入的方式分为四种：强加的、无意的、急躁的，以及开发者之间的。

这个思想有其前身。由 Edgar F. Codd 在 1970 年代初形式化的[数据库规范化](https://en.wikipedia.org/wiki/Database_normalization)，就是针对存储数据的 DRY：每一个事实只存储一次，这样更新就不会让数据库自相矛盾。在极限编程中，Kent Beck 的规则“一次且仅一次”（Once and Only Once）要求每一个想法在代码中只表达一次，而“没有重复”是他的简单设计四规则之一。

在二十周年纪念版（2019 年）中，Hunt 和 Thomas 指出，许多读者把 DRY 理解为“不要复制粘贴源代码行”，他们强调 DRY 关乎的是知识和意图的重复。两段看起来一模一样、却编码了不同决策的代码片段，并不违反 DRY；而一个散布在代码、数据库约束和文档之中的决策，则违反了 DRY。

## 解释

重复的知识的代价，会在变更时显现出来。一条被复制到四个地方的规则，必须由一个知道有四个地方的人，在四个地方找到并更新它。漏掉一处，系统就会自相矛盾：购物车说运费全免，发票却收取了运费。这类缺陷很难发现，因为每一份副本单独来看都是正确的。与之对应的代码坏味道是[霰弹式修改](../霰弹式修改/)，即一次概念上的改动需要在许多文件中进行编辑。

Hunt 和 Thomas 提出的四种重复，至今仍是一份有用的检查清单：

- **强加的重复。** 环境似乎要求这样做：为了即时反馈在浏览器中写一遍规则，为了安全在服务器上再写一遍；或者在数据库模式和应用程序类型中写下同样的结构。
- **无意的重复。** 没有人注意到：一个存储的 `total` 字段，紧挨着它所由计算而来的明细行；或者一个常量在两个模块中被重新定义。
- **急躁的重复。** 今天复制更快；参见[复制粘贴编程](../复制粘贴编程/)。
- **开发者之间的重复。** 两个团队各自独立地解决同一个问题，各写各的货币格式化或地址校验。

补救办法也同样容易辨认。把知识提取到一个函数、类型或常量中，并在每一个需要它的地方调用它。当知识必须以好几种形式出现时（一个 TypeScript 类型、一个用于 API 的 JSON Schema、一个 SQL 约束、一段帮助文本），选择一种权威的形式，并用代码生成器或在运行时生成其他形式。当重复出现在数据中时，只存储一次事实，并计算出派生的值。

困难的部分在于分辨知识的重复与巧合的相似。两个都检查 `length >= 8` 的函数，一个用于密码，一个用于商品代码，看起来完全相同，却代表着由不同的人做出的不同决策。把它们合并，会造成一种本不存在的耦合：当安全团队把密码的最小长度提高到 12 时，商品代码也随之改变了。这就是 Sandi Metz 在“The Wrong Abstraction”（2016 年）中所描述的陷阱，她在文中论证了重复的代价远低于错误的抽象。[单一职责原则](../单一职责原则/)给出了检验标准：如果两份副本会因为不同的原因而变化，它们就是不同的知识，应当保持分离。

## 示例

一家网店对超过某个门槛的订单提供免运费，并限制每个订单中每件商品的最大数量。一年下来，这些知识已经四处扩散。

```typescript
// cart-banner.ts (storefront)
export function shippingBanner(subtotalCents: number): string {
  const remaining = 50_00 - subtotalCents;
  return remaining > 0 ? `Add $${(remaining / 100).toFixed(2)} for free shipping` : "You get free shipping!";
}

// checkout-handler.ts (API)
export function shippingCents(subtotalCents: number, weightGrams: number): number {
  if (subtotalCents >= 5000) return 0;
  return weightGrams > 2000 ? 1299 : 599;
}

export function validateQuantity(quantity: number): string | null {
  return quantity >= 1 && quantity <= 10 ? null : "Quantity must be between 1 and 10";
}

// add-to-cart-form.ts (storefront)
export const MAX_QTY = 10;

// order-confirmation-email.ts (notifications)
export const footer = "Free shipping on orders over $50. Limit 10 per item.";
```

市场部门在节假日期间把门槛提高到 75 美元。有人更新了处理器和横幅，却漏掉了邮件页脚，于是客服队列里堆满了“你们的邮件承诺了免运费”。数量限制也有同样的问题，更麻烦的是，在搜索时 `5000` 和 `50_00` 看起来甚至都不相像。

修复的办法是为这项策略提供一个权威的归宿，并从它派生出其余的一切。

```typescript
// shipping-policy.ts: the single source of truth for these rules.
export const shippingPolicy = {
  freeShippingThresholdCents: 75_00,
  maxQuantityPerItem: 10,
  rates: [
    { upToGrams: 2_000, priceCents: 5_99 },
    { upToGrams: Number.POSITIVE_INFINITY, priceCents: 12_99 },
  ],
} as const;

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function shippingCents(subtotalCents: number, weightGrams: number): number {
  if (subtotalCents >= shippingPolicy.freeShippingThresholdCents) return 0;
  const rate = shippingPolicy.rates.find((r) => weightGrams <= r.upToGrams);
  return rate?.priceCents ?? shippingPolicy.rates[shippingPolicy.rates.length - 1].priceCents;
}

export function amountUntilFreeShippingCents(subtotalCents: number): number {
  return Math.max(0, shippingPolicy.freeShippingThresholdCents - subtotalCents);
}

export function validateQuantity(quantity: number): string | null {
  const max = shippingPolicy.maxQuantityPerItem;
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= max
    ? null
    : `Quantity must be between 1 and ${max}`;
}

export function policySummary(): string {
  return `Free shipping on orders over ${usd.format(shippingPolicy.freeShippingThresholdCents / 100)}. ` +
    `Limit ${shippingPolicy.maxQuantityPerItem} per item.`;
}
```

现在，每一个使用方都去询问策略，而不是重新陈述它。

```typescript
// cart-banner.ts
export function shippingBanner(subtotalCents: number): string {
  const remaining = amountUntilFreeShippingCents(subtotalCents);
  return remaining > 0
    ? `Add ${usd.format(remaining / 100)} for free shipping`
    : "You get free shipping!";
}

// The browser and the server run the same validateQuantity, from a shared package.
const problem = validateQuantity(12);            // "Quantity must be between 1 and 10"
const footer = policySummary();                  // "Free shipping on orders over $75.00. Limit 10 per item."
const cost = shippingCents(60_00, 2_500);        // 1299
console.log(problem, footer, cost, shippingBanner(60_00));
```

对于数据库，你可以在一个迁移脚本中从同一项策略生成检查约束（`CHECK (quantity BETWEEN 1 AND 10)`），或者有意识地决定由数据库约束充当权威，并在启动时从中读取限额。无论哪种方式，都是一种形式作为来源，其他形式由它派生。

现在来看一个反例。在代码库的其他地方：

```typescript
// Security decided this. It will change when the security policy changes.
export const isAcceptablePassword = (p: string) => p.length >= 10;

// The warehouse decided this. It will change when the barcode format changes.
export const isValidBinCode = (c: string) => c.length >= 10;
```

这些看起来像是重复，其实不是。把它们合并成 `hasMinimumLength10`，会让仓库的条形码规则依赖于安全团队的密码策略。DRY 对它们不予理会。

## 何时使用

- 同一条业务规则、限额或计算出现在不止一个模块、服务或语言中。
- 一次概念上的改动经常需要在好几个文件中进行编辑，而缺陷就来自那些被漏掉的地方。
- 同样的结构以好几种形式被手工描述：应用程序类型、API 模式、数据库 DDL、文档。
- 派生的数据（总额、计数、状态）与它所由派生而来的数据存储在一起，却没有保持它们一致的机制。
- 两个团队各自独立地编写了同样的集成、格式化或校验逻辑。

## 何时不使用

- 相似的代码编码的是不同的决策，它们会因为不同的原因而变化。保留这些副本。
- 你只见过这种模式两次，并且不确定什么会变化。等待第三次出现；参见[三次法则](../三次法则/)。
- 消除重复会让独立部署的服务通过一个共享库耦合在一起，使每一次改动都需要协调发布。跨越服务边界的少量重复往往代价更低。
- 测试：一个直白地写出期望值的测试，比一个用它本应检查的生产逻辑来计算期望值的测试更容易阅读。
- 为了性能而有意保留的反规范化数据，它有一个明确的所有者，以及一种保持同步的机制（事件、物化视图、定时作业）。

## 应用该原则

1. **问一问这项知识是什么。** 在提取任何东西之前，用一句话陈述这条规则：“超过门槛的订单免运费”。如果你做不到，这种重复可能只是巧合。
2. **选择权威的形式。** 一个常量、一个函数、一个类型、一个模式、一个配置条目，或者一张数据库表。挑选最重要的使用方可以直接读取的那一种。
3. **派生其余的一切。** 调用函数、导入类型、生成模式，或者从来源渲染文档。生成的产物应当被标记为自动生成，并且永远不要手工编辑。
4. **使用重构手法。** [提炼函数](../提炼函数/)、[函数参数化](../函数参数化/)、[以符号常量取代魔法字面量](../以字面常量取代魔法值/)和[函数上移](../函数上移/)可以处理大多数代码层面的情况。
5. **留意边界。** 在一个可部署单元之内，尽管共享。跨越服务时，优先共享一份已发布的契约（一个模式或 API），而不是共享实现代码。
6. **当副本开始分化时，重新审视。** 如果一个共享函数为了服务它不同的调用者而长出了标志和条件判断，它很可能是一个错误的抽象。把它内联回各个调用者之中，让每一处各自演进。

## 误用与局限

- **合并巧合。** 最常见的错误，就像密码和库位代码的例子那样。它会产生带有布尔参数和模式标志的抽象，而每一次改动都有破坏一个不相关调用者的风险。
- **过早的抽象。** 在看到两行相似的代码之后就提取一个通用的辅助函数，会把对什么会变化的猜测锁定下来。重复以后消除起来，比错误的抽象更容易。
- **过度共享的库。** 一个被所有东西依赖的全公司范围的“common”包，会把每一次改动都变成一个协调问题。这是 DRY 从未打算鼓励的一种耦合。
- **难以阅读的间接层。** 把一个清晰的、重复的三行代码块，替换为对一个可配置的微型框架的调用，可能会让代码更难理解。清晰也是一个目标。
- **忽视非代码的重复。** DRY 适用于文档、配置和数据。一份重新陈述配置文件中超时设置的运维手册，会像重复的代码一样逐渐过时。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 知识的改变只需在一个地方进行 | 在每一个使用方与共享来源之间造成了耦合 |
| 消除了副本之间的不一致 | 错误的抽象撤销起来代价高昂 |
| 更小的代码库，更清晰的意图 | 间接层可能会让简单的代码更难跟踪 |
| 规则在一个地方变得可以被发现和测试 | 跨服务的共享会迫使协调发布 |
| 生成的产物会自动保持同步 | 代码生成会增加构建步骤和工具 |

核心矛盾在于一致性与独立性之间。消除重复的知识保证了每个人的意见一致，也让每个人都依赖于同一个来源。对于一条在四个地方使用的业务规则来说，这完全正确；而对于两条今天看起来相似的不同规则来说，这完全错误。问一问这些副本是否会因为同样的原因、由同样的人决定而一起变化。如果是，就给这项知识一个归宿。如果不是，这种重复正在保护你。

## 相关模式

- [重复代码](../重复代码/)：常常（但并不总是）标志着违反 DRY 的代码坏味道。
- [复制粘贴编程](../复制粘贴编程/)：产生了大多数意外重复的反模式。
- [三次法则](../三次法则/)：一条关于何时消除重复的启发式规则，可以防止过早的抽象。
- [单一职责原则](../单一职责原则/)：检验两段相似的东西是否是同一项知识的标准；不同的参与者意味着不同的知识。
- [霰弹式修改](../霰弹式修改/)：知识散布在许多地方的症状。
- [提炼函数](../提炼函数/)和[函数参数化](../函数参数化/)：合并重复逻辑的主要重构手法。
- [你不会需要它](../你不会需要它/)：一种制衡力量，防止为可能永远不会再次出现的重复构建通用的抽象。
- [规范数据模型](../规范数据模型/)：应用于集成系统之间消息格式的 DRY。

## 参考文献与延伸阅读

- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: From Journeyman to Master*，Addison-Wesley，1999 年。DRY 的原始表述。
- David Thomas 和 Andrew Hunt，*The Pragmatic Programmer: Your Journey to Mastery*，二十周年纪念版，Addison-Wesley，2019 年。<https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Kent Beck，*Extreme Programming Explained: Embrace Change*，Addison-Wesley，1999 年。
- Martin Fowler，“BeckDesignRules”，martinfowler.com。<https://martinfowler.com/bliki/BeckDesignRules.html>
- Sandi Metz，“The Wrong Abstraction”，2016 年。<https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。讲解了重复代码和霰弹式修改。<https://martinfowler.com/books/refactoring.html>
- E. F. Codd，“A Relational Model of Data for Large Shared Data Banks”，*Communications of the ACM* 13(6)，1970 年。<https://doi.org/10.1145/362384.362685>
- Microsoft，“Architectural principles”，.NET 架构指南。<https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Wikipedia，“Don't repeat yourself”。<https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
- Wikipedia，“Single source of truth”。<https://en.wikipedia.org/wiki/Single_source_of_truth>
