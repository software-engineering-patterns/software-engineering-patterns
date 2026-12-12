---
title: 霰弹式修改
slug: 霰弹式修改
category: code-smells
kind: code-smell
summary: 一次逻辑上的修改迫使你在许多模块中进行许多零散的小编辑，于是一次遗漏的编辑就变成了一个缺陷。
aliases:
  - 霰弹式修改
  - 散弹枪手术
  - Shotgun Surgery
tags:
  - refactoring
  - coupling
  - cohesion
  - maintainability
related:
  - 发散式变化
  - 重复的-switch
  - 重复代码
  - 共同闭包原则
  - 高内聚
  - 搬移函数
  - 函数组合成类
  - 内联类
---
# 霰弹式修改

## 概要

霰弹式修改是当一个很小的需求变化迫使你在许多不同的模块中进行许多小编辑时所察觉到的异味。一个决策背后的知识被喷洒到了整个代码库中，所以修改这个决策意味着要找出每一个碎片。它是[发散式变化](../发散式变化/)的镜像：在那里，一个模块因为许多原因而变化；在这里，一个原因让许多模块发生变化。解药是把散落的知识聚集到一个地方。

## 症状

- 一张听起来像是一行修改的工单（“添加一个当日送达的配送选项”、“提高免运费的门槛”），产生了一个触及五个目录中八个文件的拉取请求。
- 你为某些修改保留着一份记在脑子里或写下来的检查清单：“当你添加一种支付方式时，记得更新枚举、验证器、收据模板、退款处理程序以及管理后台的筛选器。”
- 缺陷之所以出现，是因为有一个地方被遗忘了。新的选项在结账时能用，但在装箱单上显示了一个空白的标签，或者电子邮件里仍然写着旧的门槛。
- 同一个字面量、规则或情况列表出现在好几个模块之中，每一个在形式上都略有不同：一个地方是一个数字，另一个地方是一个字符串，第三个地方是一个条件判断。
- 在代码中搜索一个业务术语，返回了分布在各个层次中的几十个结果，而其中没有一个明显是它的所有者。
- 版本控制分析显示出很强的变化耦合：某些文件几乎总是一起变化，尽管它们相距甚远，代码中也没有任何东西表明它们是相关的。

## 危害

霰弹式修改是一个伪装起来的[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))问题。所涉及的模块之间可能根本没有任何编译时的依赖，但它们通过共享的知识耦合在了一起：每一个模块都编码了同一个决策的一部分。这种隐藏的耦合比一个明确的依赖更糟，因为没有任何工具会告诉你它的存在。

- **遗漏的编辑变成缺陷。** 当一次修改需要在 N 个地方进行编辑、而又没有任何东西强制保持一致时，有人遗漏其中一处的概率会随着 N 以及代码的年龄而增长。由此产生的缺陷通常是不一致：购物车和发票意见不合。
- **修改缓慢而可怕。** 每一次修改都从一个考古阶段开始：找出每一个碎片。有经验的开发者把这份知识装在脑子里，这让他们成为瓶颈，也让新人上手变得缓慢。
- **评审无法发现遗漏。** 评审者看到的是你触及的八个文件，而不是你忘记的第九个。
- **规则逐渐分离。** 一条规则的各个副本独立地演化。过一段时间之后，没有人知道哪个版本是正确的，而修复一份副本会悄无声息地让它与其余副本产生分歧。
- **所有权变得模糊。** 没有一个单一的模块对这个概念负责，所以没有一个单一的测试套件能够完整地覆盖它。

这里所涉及的设计原则是把一起变化的东西放在一起，Robert C. Martin 在包的层面上把它表述为[共同闭包原则](../共同闭包原则/)，而 David Parnas 在 1972 年把它表述为[信息隐藏](https://en.wikipedia.org/wiki/Information_hiding)：每一个模块都应当隐藏一个很可能会改变的设计决策。

## 成因

- **复制粘贴。** 让配送页面知道免运费的最快方式，就是从购物车中复制这条规则。这样做几次之后，这条规则就住在了四个地方。参见[重复代码](../重复代码/)。
- **到处都根据同一个类型代码进行切换。** 每一个需要针对每种情况表现出不同行为的模块，都有它自己的 `switch` 或 `if` 链。添加一种情况意味着要访问每一个这样的地方。这种特定的形式有它自己的名称：[重复的 switch](../重复的-switch/)。
- **过于死板地理解分层架构。** 一个横跨用户界面、应用服务、领域和数据库的功能，可能需要触及每一层。其中一部分是固有的，但当每一层都重新推导同一条规则时，你得到的是散落的知识，而不是分层。
- **过于急切的拆分。** 把一个内聚的概念拆分成许多微小的类或服务，常常是为了治愈发散式变化，或者为了遵循一条关于大小的经验法则，这可能会让一个单一的概念分散在太多的家之中。
- **[横切关注点](https://en.wikipedia.org/wiki/Cross-cutting_concern)。** 日志、授权、审计和缓存天然就会触及许多模块。如果每一个模块都手工实现它们，那么对策略的任何修改都会变成霰弹式修改。

## 示例

一家网上商店支持“标准”和“加急”配送。业务部门要求增加第三个选项“当日送达”，它只在某些城市提供，有它自己的费用，并在仓库中有它自己的标签颜色。下面是关于配送方式的现有知识所在的地方。

```typescript
// cart/pricing.ts
export function shippingFeeCents(method: string, subtotalCents: number): number {
  if (method === "express") return 1_500;
  return subtotalCents >= 5_000 ? 0 : 499; // standard, free over $50
}

// checkout/validation.ts
export function validateShipping(method: string, postalCode: string): string | null {
  if (method !== "standard" && method !== "express") return "Unknown shipping method";
  if (method === "express" && postalCode.startsWith("99")) return "Express is not available in Alaska";
  return null;
}

// warehouse/labels.ts
export function labelColor(method: string): "red" | "white" {
  return method === "express" ? "red" : "white";
}

// notifications/emails.ts
export function deliveryPromise(method: string): string {
  return method === "express"
    ? "Arrives in 1 to 2 business days."
    : "Arrives in 3 to 5 business days. Orders over $50 ship free.";
}

// admin/reports.ts
export const SHIPPING_METHODS_FOR_FILTER = ["standard", "express"];
```

要添加当日送达配送，你必须在五个领域中编辑五个文件，每一个都以不同的方式编码了同样的事实：一项费用、可用性规则、一种标签颜色、一个送达承诺，以及在配送方式列表中的成员资格。遗漏了标签文件，当日送达的包裹就会贴着白色标签发出，而仓库会把它们当作标准配送来处理。还要注意，“50 美元”在一个地方表示为 `5_000`，在另一个地方表示为英文文本，所以一次门槛的修改本身就是一次小小的霰弹式修改。

这次重构使用[搬移函数](../搬移函数/)和[函数组合成类](../函数组合成类/)，把系统所知道的关于一种配送方式的一切都聚集到一个模块之中。现在，每一个使用方都去询问这个模块，而不是自己作出决定。

```typescript
// shipping/methods.ts: the single owner of shipping knowledge.
export const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;

interface ShippingMethodPolicy {
  label: string;
  labelColor: "red" | "white" | "green";
  feeCents(subtotalCents: number): number;
  isAvailable(postalCode: string): boolean;
  deliveryPromise: string;
}

const SAME_DAY_POSTAL_PREFIXES = ["100", "941", "606"];
const formatDollars = (cents: number) => `$${(cents / 100).toFixed(0)}`;

export const SHIPPING_METHODS = {
  standard: {
    label: "Standard",
    labelColor: "white",
    feeCents: (subtotal) => (subtotal >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : 499),
    isAvailable: () => true,
    deliveryPromise: `Arrives in 3 to 5 business days. Orders over ${formatDollars(FREE_SHIPPING_THRESHOLD_CENTS)} ship free.`,
  },
  express: {
    label: "Express",
    labelColor: "red",
    feeCents: () => 1_500,
    isAvailable: (postalCode) => !postalCode.startsWith("99"),
    deliveryPromise: "Arrives in 1 to 2 business days.",
  },
  sameDay: {
    label: "Same-day",
    labelColor: "green",
    feeCents: () => 2_500,
    isAvailable: (postalCode) => SAME_DAY_POSTAL_PREFIXES.some((p) => postalCode.startsWith(p)),
    deliveryPromise: "Arrives today if ordered before 11 a.m.",
  },
} satisfies Record<string, ShippingMethodPolicy>;

export type ShippingMethod = keyof typeof SHIPPING_METHODS;

export function isShippingMethod(value: string): value is ShippingMethod {
  return Object.hasOwn(SHIPPING_METHODS, value);
}

export function shippingPolicy(method: ShippingMethod): ShippingMethodPolicy {
  return SHIPPING_METHODS[method];
}
```

使用方缩减为一行的委托，而其中没有一个再提到某种特定的配送方式。

```typescript
import { isShippingMethod, shippingPolicy, SHIPPING_METHODS, type ShippingMethod } from "../shipping/methods";

// cart/pricing.ts
export const shippingFeeCents = (method: ShippingMethod, subtotalCents: number) =>
  shippingPolicy(method).feeCents(subtotalCents);

// checkout/validation.ts
export function validateShipping(method: string, postalCode: string): string | null {
  if (!isShippingMethod(method)) return "Unknown shipping method";
  const policy = shippingPolicy(method);
  return policy.isAvailable(postalCode) ? null : `${policy.label} is not available for ${postalCode}`;
}

// warehouse/labels.ts
export const labelColor = (method: ShippingMethod) => shippingPolicy(method).labelColor;

// notifications/emails.ts
export const deliveryPromise = (method: ShippingMethod) => shippingPolicy(method).deliveryPromise;

// admin/reports.ts
export const SHIPPING_METHODS_FOR_FILTER = Object.keys(SHIPPING_METHODS) as ShippingMethod[];

// Usage at checkout
const method = "sameDay";
const error = validateShipping(method, "10001");
if (error === null) {
  console.log(shippingFeeCents(method, 3_200), labelColor(method), deliveryPromise(method));
}
```

现在，添加第四种配送方式只需要在一个文件中进行一次编辑。`satisfies` 子句让编译器拒绝一个忘记了标签颜色或送达承诺的新条目，这把旧的检查清单变成了一个类型错误。门槛也有了一个家，所以费用和电子邮件文本不会再意见不合。

## 有效的重构手法

- [搬移函数](../搬移函数/)和[搬移字段](../搬移字段/)：把每一个散落的碎片移到应当拥有这个概念的模块之中。你常常会先创建这个空的模块，然后一次一个地把碎片移进去。
- [函数组合成类](../函数组合成类/)：当这些碎片操作的是同样的数据时，围绕这份数据把它们聚集起来。一张策略对象的查找表，就像示例中那样，是一个轻量级的版本。
- [内联函数](../内联函数/)和[内联类](../内联类/)：当这个概念被拆分成了太多微小的片段时，先把它们合并回来，再沿着更好的线条进行拆分。Fowler 明确地推荐这条路线，接受一个暂时过大的类，作为通向一个更好的类的一步。
- [以多态取代条件表达式](../以多态取代条件表达式/)：当散落的碎片是根据同一个类型代码进行的切换时。
- [拆分阶段](../拆分阶段/)：偶尔，正确的做法是早早地把一个事实计算一次，然后传递结果，而不是让之后的每一个阶段都重新推导它。

## 何时使用

以下是容忍这种异味是一个合理选择的情况。

- 这次修改出于正当的理由触及了好几个层次。给一个表单添加一个新字段，通常意味着要编辑用户界面、API 契约、领域模型和一次数据库迁移。每一次编辑都表达了一个不同的关注点；那是分层，而不是散落的知识。让这些编辑保持小而机械。
- 这种修改很少发生，也许一年一次，而需要编辑的地方很少，用一次搜索就能轻易找到。一个新的抽象的成本可能超过偶尔多出来的那次编辑。
- 这些模块属于由不同团队拥有的、独立部署的服务。把一条规则集中在一个共享库中，会把它们的发布周期耦合在一起；一点点重复，再由[消费者驱动契约](../消费者驱动契约/)或共享的测试加以保护，可能是更划算的交易。
- 一个横切关注点已经由一种框架机制来处理，例如中间件或装饰器，而剩下的每个模块的编辑只是一行的选择性加入。

## 何时不使用

以下是你应当修复这种异味、而不是与之共存的情况。

- 一次被遗忘的编辑已经导致了一个生产缺陷，或者评审者不断地发现遗漏。
- 你的团队维护着一份超过两三个步骤的“如何添加一个 X”的检查清单。
- 散落的知识是一条业务规则（价格、限额、资格、合规），在那里不一致会造成金钱损失或带来法律风险。
- 同一组文件在一次又一次的提交中一起出现，而变化的频率很高。
- 新的团队成员在没有那位知道所有片段在哪里的人的帮助下，无法完成这种修改。

## 相关模式

- [发散式变化](../发散式变化/)：相反的异味。一个模块有许多变化的原因，对比一个原因触及许多模块。理想的情况是变化的原因与模块之间一一对应。
- [重复的 switch](../重复的-switch/)：霰弹式修改的一个特定的、非常常见的原因，其中散落的碎片是根据同一个类型代码进行的条件判断。
- [重复代码](../重复代码/)：被复制的逻辑就是散落的知识；消除重复常常也会消除霰弹式修改。
- [共同闭包原则](../共同闭包原则/)：把因为同样的原因而变化的类归入一个组件之中。
- [高内聚](../高内聚/)：把一个概念聚集到一个模块之中，会提高内聚性，降低隐藏的耦合。
- [搬移函数](../搬移函数/)、[函数组合成类](../函数组合成类/)和[内联类](../内联类/)：整合散落知识的主要重构手法。

## 参考文献与延伸阅读

- Martin Fowler，Kent Beck 参与撰写，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著，*Refactoring: Improving the Design of Existing Code*，Addison-Wesley，1999 年。
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- Wikipedia，“Shotgun surgery”。<https://en.wikipedia.org/wiki/Shotgun_surgery>
- David L. Parnas，“On the Criteria to Be Used in Decomposing Systems into Modules”，载于 *Communications of the ACM*，15(12)，1972 年。<https://doi.org/10.1145/361598.361623>
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。涵盖了共同封闭原则。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。<https://www.informit.com/store/refactoring-workbook-9780321109293>
- Adam Tornhill，*Your Code as a Crime Scene*，Pragmatic Bookshelf，2015 年。描述了时间（变化）耦合分析，这是一种从版本控制历史中检测这种异味的实用方法。
- Mika Mäntylä、Jari Vanhanen 和 Casper Lassenius，“A Taxonomy and an Initial Empirical Study of Bad Smells in Code”，ICSM，IEEE，2003 年。<https://doi.org/10.1109/ICSM.2003.1235447>
