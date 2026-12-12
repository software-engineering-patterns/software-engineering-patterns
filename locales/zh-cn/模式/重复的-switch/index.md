---
title: 重复的 switch
slug: 重复的-switch
category: code-smells
kind: code-smell
summary: 针对同一个类型代码的同一个 switch 或 if-else 链出现在好几个地方，所以添加一种情况意味着要找到并编辑每一份副本。
aliases:
  - 重复的 switch
  - switch 语句
  - Switch Statements
tags:
  - refactoring
  - conditionals
  - polymorphism
  - object-oriented-design
related:
  - 以多态取代条件表达式
  - 霰弹式修改
  - 条件复杂度
  - 策略模式
  - 状态模式
  - 访问者模式
  - 开闭原则
  - 代数数据类型
---
# 重复的 switch

## 概要

重复的 switch 是同一个条件判断一次又一次出现时所散发的异味：定价中一个针对 `plan.tier` 的 `switch`，席位限制中又一个，功能检查中又一个，计费邮件中再一个。每一个都编码了一个等级的部分含义，所以添加一个新的等级意味着要找到每一个 switch 并添加一种情况，而遗漏了一个就会产生一个缺陷。单独一个 switch 是没有问题的。异味在于重复。通常的解药是用[多态](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))，或者用一张按情况划分行为的表，来取代重复的条件判断，使每一种情况都只在一个地方被定义。

这种异味在 Fowler 的 *Refactoring* 第 1 版（1999 年）中被称为 Switch Statements，那时对 switch 语句普遍抱有怀疑。第 2 版（2018 年）把它重命名为 Repeated Switches，并缩小了它的范围：一个单独的、位置得当的 switch 不是一种异味；在代码中被重复的同样的切换逻辑才是。

## 症状

- 搜索一个类型代码（`"enterprise"`、`PlanTier.Team`、`case 3:`），在许多文件中返回了结果，每一个都位于一个 `switch` 或一个 `if`/`else if` 链之中。
- 这些链列出了同一组情况，顺序相同或不同，有时还带有一个 `default`，悄无声息地处理那些没有人考虑过的情况。
- 添加一个变体需要一份检查清单（“把它添加到价格的 switch、限制的 switch、功能开关、标签、导出之中”），而这份清单有时是错的。
- 一份缺陷报告读起来像是“新的套餐在除了 X 之外的所有地方都能用”，其中 X 就是某人遗漏的那个 switch。
- 一个 `default` 分支在运行时抛出“unknown tier”，而你正是这样在生产环境中发现了一个被遗漏的情况。
- 这些情况同时在好几个相关的方面有所不同：一个价格、一个限制、一个标签、一项策略。那一组差异就是一个还没有被命名的类型。

## 危害

重复的 switch 是[霰弹式修改](../霰弹式修改/)的一种特定的、非常常见的形式。关于一个变体意味着什么的知识，散布在每一个提到它的 switch 之中。

- **添加一种情况代价高昂且有风险。** 每一个 switch 都是一个需要编辑的地方，而一个针对 `string` 的普通 `switch` 中没有任何东西会告诉你遗漏了一个。[开闭原则](../开闭原则/)以最实际的方式被违反了：扩展系统意味着要修改许多现有的函数。
- **默认分支隐藏了错误。** 一个返回合理值的 `default:` 分支，会把一个被遗漏的情况变成错误的行为，而不是一个错误。一个新的“business”套餐悄无声息地得到了免费套餐的席位限制。
- **逻辑被重复。** 这些 switch 常常共享同样的结构，而应用于其中一个的修复并没有被应用于其他的。
- **概念是不可见的。** “企业版套餐包含什么？”在代码中没有一个单一的答案。你必须阅读每一个 switch，并在脑子里把它拼凑起来。
- **测试是分散的。** 每一个 switch 都需要它自己针对每一种情况的测试，而没有一个自然的地方可以把一个变体作为一个整体来测试。

## 成因

- **用类型代码代替类型。** 一个字符串或枚举字段驱动着行为，而每一个需要那种行为的模块都根据这个字段进行切换。这通常始于[基本类型偏执](../基本类型偏执/)。
- **过程式的分解。** 围绕操作组织起来的代码（一个定价模块、一个限制模块、一个邮件模块），会自然地为每一个操作长出一个 switch。
- **增量式的功能。** 第一个 switch 是正确的选择。第二个是从第一个复制过来的。到了第五个，这种模式已经变成了架构。
- **害怕类层次结构。** 被深层继承伤害过的开发者完全回避多态，即使在它非常合适的地方。
- **团队之间的边界。** 每一个团队都针对一个共享的类型代码添加它自己的条件判断，而不是请求拥有它的团队给这个类型添加行为。

## 示例

一个软件即服务产品销售三个订阅等级。等级是一个字符串，而有四个模块根据它进行切换。

```typescript
type Tier = "free" | "team" | "enterprise";

interface Subscription { tier: Tier; seats: number }

// billing/pricing.ts
export function monthlyPriceCents(sub: Subscription): number {
  switch (sub.tier) {
    case "free": return 0;
    case "team": return 1_200 * sub.seats;
    case "enterprise": return Math.max(50_000, 2_500 * sub.seats);
    default: return 0;
  }
}

// accounts/limits.ts
export function seatLimit(tier: Tier): number {
  if (tier === "team") return 50;
  if (tier === "enterprise") return Number.POSITIVE_INFINITY;
  return 3;
}

// auth/sso.ts
export function canUseSingleSignOn(tier: Tier): boolean {
  return tier === "enterprise";
}

// web/labels.ts
export function tierLabel(tier: Tier): string {
  switch (tier) {
    case "free": return "Free";
    case "team": return "Team";
    case "enterprise": return "Enterprise";
    default: return "Unknown";
  }
}
```

业务部门添加了一个“business”等级：每个席位 20 美元，最多 250 个席位，带有单点登录。扩展 `Tier` 联合类型不会让任何东西编译失败，因为每一个函数都有一个 `default`、一次隐式的贯穿，或者一个只会返回 `false` 的相等性检查。一位新的 business 客户会支付 0 美元，得到 3 个席位，没有单点登录，并在页头中看到“Unknown”。一次修改带来了四个缺陷。

在 TypeScript 中有两种好的解药。面向对象的那一种应用[以多态取代条件表达式](../以多态取代条件表达式/)：每一个等级都变成一个能回答所有关于自身的问题的对象，而一次单一的查找会创建它。

```typescript
interface TierPolicy {
  readonly label: string;
  readonly seatLimit: number;
  readonly singleSignOn: boolean;
  monthlyPriceCents(seats: number): number;
}

const TIERS = {
  free: { label: "Free", seatLimit: 3, singleSignOn: false, monthlyPriceCents: () => 0 },
  team: { label: "Team", seatLimit: 50, singleSignOn: false, monthlyPriceCents: (seats) => 1_200 * seats },
  business: { label: "Business", seatLimit: 250, singleSignOn: true, monthlyPriceCents: (seats) => 2_000 * seats },
  enterprise: {
    label: "Enterprise",
    seatLimit: Number.POSITIVE_INFINITY,
    singleSignOn: true,
    monthlyPriceCents: (seats) => Math.max(50_000, 2_500 * seats),
  },
} satisfies Record<string, TierPolicy>;

export type Tier = keyof typeof TIERS;

export class Subscription {
  constructor(readonly tier: Tier, readonly seats: number) {
    if (seats > this.policy.seatLimit) throw new Error(`${this.policy.label} allows at most ${this.policy.seatLimit} seats`);
  }

  private get policy(): TierPolicy {
    return TIERS[this.tier]; // the one place that dispatches on the tier
  }

  get monthlyPriceCents(): number { return this.policy.monthlyPriceCents(this.seats); }
  get label(): string { return this.policy.label; }
  get canUseSingleSignOn(): boolean { return this.policy.singleSignOn; }
}

// Usage
const acme = new Subscription("business", 40);
console.log(acme.label, acme.monthlyPriceCents, acme.canUseSingleSignOn); // Business 80000 true
```

现在，一个等级只在一个地方被定义，而 `satisfies Record<string, TierPolicy>` 意味着一个忘记了它的席位限制或价格的新等级会成为一个编译错误。使用方询问订阅，而不是进行切换。当每个等级的行为变得更丰富时（不同的按比例计费规则、不同的试用处理），这些普通对象可以变成实现了 `TierPolicy` 的类，这就是教科书式的[策略模式](../策略模式/)安排。

函数式的解药保留了 switch，但让它们变得安全。当你移除 `default` 并把剩下的值赋给 `never` 时，TypeScript 会在一个[标签联合](https://en.wikipedia.org/wiki/Tagged_union)上检查穷尽性：

```typescript
function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${String(value)}`);
}

export function tierLabel(tier: "free" | "team" | "business" | "enterprise"): string {
  switch (tier) {
    case "free": return "Free";
    case "team": return "Team";
    case "business": return "Business";
    case "enterprise": return "Enterprise";
    default: return assertNever(tier); // compile error here if a case is missing
  }
}
```

这把每一个被遗忘的情况都变成了一个编译错误，消除了大部分的风险。它并没有消除分散：你仍然要访问每一个 switch。通过询问哪一个轴变化得更频繁，在两种解药之间作出选择。这种权衡被称为[表达式问题](https://en.wikipedia.org/wiki/Expression_problem)。如果你添加新变体的频率高于添加新操作的频率，就按变体来聚集行为（多态、策略表）。如果你添加新操作的频率高于添加新变体的频率，就像编译器中的抽象语法树那样，就把操作放在一起，并使用穷尽的 switch 或[访问者模式](../访问者模式/)模式。

## 有效的重构手法

- [以多态取代条件表达式](../以多态取代条件表达式/)：主要的解药。为每一种情况创建一个类型，并把每一个分支移到相应的类型之中。
- [以子类取代类型码](../以子类取代类型码/)：当类型代码住在一个现有的类上时，这是一个准备步骤。
- [以策略取代条件逻辑](../以策略取代条件逻辑/)：Joshua Kerievsky 的变体，它把变化的逻辑移进策略对象而不是子类之中，当宿主类已经有了一个超类，或者变体可以在运行时改变时很有用。
- [以对象取代基本类型](../以对象取代基本类型/)：先把字符串或枚举代码变成一个对象，这给了行为一个去处。
- [引入特例](../引入特例/)：当重复的分支之一是对一个特殊值的检查时（例如一个缺失的客户），给这个值它自己的对象。
- [函数组合成类](../函数组合成类/)：如果你更喜欢一张策略表而不是一个类层次结构，就把按情况划分的函数聚集到一个地方。

## 何时使用

以下是容忍这种异味是一个合理选择的情况。

- 这个 switch 只出现一次。一个工厂中把一个代码映射到一个对象的单独 switch，是进入一个多态世界的标准方式；Robert C. Martin 的 *Clean Code* 也作出了同样的让步。
- 情况的集合是封闭而稳定的，操作经常变化，而 switch 是穷尽的，并有编译时的检查。这是表达式问题中函数式的那一面，它是一种有意的设计，而不是一种异味。
- 这个 switch 位于一个边界上，把外部的代码（HTTP 状态码、消息类型、数据库枚举）翻译成你自己的类型。边界处的映射代码进行切换是意料之中的。
- 只有两种情况，并且它们不太可能增长。用一个类层次结构取代针对一个布尔标志的单个 `if`，是过度设计。

## 何时不使用

以下是你应当修复这种异味、而不是与之共存的情况。

- 同一个类型代码在三个或更多的地方被用来切换，并且每年会添加好几次新的情况。
- 一个被遗漏的情况已经导致了一个生产缺陷，尤其是一个被 `default` 分支掩盖了的缺陷。
- 这些情况在一组相关的方面有所不同（价格、限制、标签、权限），这些方面合在一起描述了一个概念。
- 除了类型代码的所有者之外，其他团队也在针对它添加他们自己的 switch。
- 这些 switch 没有穷尽性检查，也无法轻易地给它们加上。

## 相关模式

- [以多态取代条件表达式](../以多态取代条件表达式/)：解决这种异味的重构手法。
- [霰弹式修改](../霰弹式修改/)：更宽泛的异味；重复的 switch 是它最常见的原因之一。
- [条件复杂度](../条件复杂度/)：Kerievsky 提出的、关于一个已经变得庞大而纠缠的单个条件判断的异味。重复的 switch 关乎的是同一个条件判断被重复；条件复杂性关乎的是一个条件判断过于复杂。两者常常都会通向[策略模式](../策略模式/)。
- [策略模式](../策略模式/)和[状态模式](../状态模式/)：最常被引入来取代这些 switch 的模式，取决于变体是只选择一次，还是会在一个对象的生命周期中变化。
- [访问者模式](../访问者模式/)：当变体稳定而操作不稳定时，把操作放在一起的面向对象方式。
- [代数数据类型](../代数数据类型/)：带有穷尽匹配的封闭联合，是让重复的 switch 变得安全的函数式替代方案。
- [开闭原则](../开闭原则/)：重复的 switch 所违反的原则。

## 参考文献与延伸阅读

- Martin Fowler，Kent Beck 参与撰写，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著，*Refactoring: Improving the Design of Existing Code*，Addison-Wesley，1999 年。“Switch Statements”异味。
- Martin Fowler，“Replace Conditional with Polymorphism”，重构目录。<https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。<https://www.informit.com/store/refactoring-to-patterns-9780321213358>
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。第 3 章讨论了 switch 语句。
- Philip Wadler，“The Expression Problem”，发给 Java Genericity 邮件列表的电子邮件，1998 年。另见 Wikipedia，“Expression problem”。<https://en.wikipedia.org/wiki/Expression_problem>
- TypeScript Handbook，“Narrowing”，包括使用 `never` 进行穷尽性检查。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。<https://www.informit.com/store/refactoring-workbook-9780321109293>
