---
title: 函数参数化
slug: 函数参数化
category: refactorings
kind: refactoring
summary: 把几个用不同的字面值做着同样事情的函数，合并成一个以那些值作为参数的函数。
aliases:
  - 函数参数化
  - 令函数携带参数
  - Parameterize Method
tags:
  - refactoring
  - duplication
  - functions
  - api-design
related:
  - 重复代码
  - 移除标记参数
  - 改变函数声明
  - 引入参数对象
  - 以查询取代参数
  - 不要重复自己
  - 三次法则
  - 以字面常量取代魔法值
---
# 函数参数化

## 概要

函数参数化找出两个或更多除了某些字面值之外逻辑都相同的函数，例如 `tenPercentRaise` 和 `fivePercentRaise`，并用一个把不同的值作为[参数](https://en.wikipedia.org/wiki/Parameter_(computer_programming))接收的函数取代它们。重复消失了，而新的函数通常还能处理那些还没有人为之编写副本的情况。Martin Fowler 在 *Refactoring* 第 2 版的“Refactoring APIs”一章中介绍了它；在第 1 版中，它是 Parameterize Method（令函数携带参数）。

## 动机

复制、粘贴、然后改一个数字，是添加一个功能最快的方式，而它会留下痕迹。你会得到 `freeTierUsage`、`standardTierUsage` 和 `volumeTierUsage`，每一个都有十五行长，只在两个常量上有所不同。每一个都很容易阅读，但它们合在一起就是[重复代码](../重复代码/)。对其中一个的缺陷修复（比如，边界上的一个差一错误）必须在所有三个中重复进行，而通常并没有。

参数化把变化的字面值变成了输入：

- **逻辑只存在一次。** 修复一次边界缺陷，测试一次。
- **变化变得可见。** 调用方写的是 `usageInBand(calls, 10_000, 100_000)`，所以重要的数字位于调用点上，而不是被埋在三个函数体之中。
- **新的情况是免费的。** 当产品部门添加一个“企业”层级时，不需要新的函数。
- **函数变得更通用、更有用。** Fowler 指出，正是这种通用性让你可以在别处应用这个函数。

关键的区别在于参数携带的是什么。函数参数化针对的是数据：数字、字符串、日期、阈值。如果你忍不住想要添加的“参数”是一个在不同的逻辑块之间进行选择的布尔值或枚举值，那它就是一个标记，而它会让函数变得更糟。那种情况是[移除标记参数](../移除标记参数/)的工作，它朝着相反的方向，把一个函数拆开。检验的方法是看函数体是否会根据这个新参数进行分支。如果函数体把它当作同一项计算中的一个值来使用，就进行参数化。如果函数体写着 `if (mode === ...)`，就不要。

## 做法

Fowler 的步骤，每一步之后都进行测试。

1. **挑选其中一个相似的函数。** 选择形态最通用的那一个，或者干脆就是第一个。
2. **使用[改变函数声明](../改变函数声明/)，为变化的字面值添加参数。** 给每一个参数一个说出它的含义（`bottom`、`top`、`ratePerCall`）、而不是它从哪里来的名称。
3. **更新那个函数的每一个调用方**，传入它过去内建的字面值。
4. **测试。**
5. **修改函数体，使用新的参数**而不是字面值。每改一个之后都进行测试。
6. **对于其他每一个相似的函数，用对参数化函数的一次调用取代它的函数体（或者它的调用方）**，并传入它的字面值。每改一个之后都进行测试。如果有一种情况不太契合，就调整参数化函数，使它能处理两者，然后继续。
7. **一旦旧函数只是薄薄的包装器，就用[内联函数](../内联函数/)内联它们**，除非它们的名称仍然承载着有用的领域含义。

第 6 步常常会揭示出那些“相似”的函数对边界的处理是不同的：一个使用 `<`，另一个使用 `<=`。决定哪一种行为是正确的，这既是一个代码上的决定，也同样是一个产品上的决定，并且要有意识地做出这个决定。

## 示例

**之前。** 一个按用量计费的 API 产品分三个层级计费：每月的前 10,000 次调用免费，第 10,001 到第 100,000 次调用每次 0.2 美分，超出部分每次 0.1 美分。计费代码为每一个层级准备了一个函数。

```typescript
interface MonthlyUsage {
  accountId: string;
  apiCalls: number;
}

function freeTierCalls(usage: MonthlyUsage): number {
  return Math.min(usage.apiCalls, 10_000);
}

function standardTierCalls(usage: MonthlyUsage): number {
  return usage.apiCalls > 10_000 ? Math.min(usage.apiCalls, 100_000) - 10_000 : 0;
}

function volumeTierCalls(usage: MonthlyUsage): number {
  return usage.apiCalls > 100_000 ? usage.apiCalls - 100_000 : 0;
}

export function usageChargeMillicents(usage: MonthlyUsage): number {
  return standardTierCalls(usage) * 200 + volumeTierCalls(usage) * 100;
}
```

这三个函数以三种略有不同的方式计算同一样东西，即“有多少次调用落在一个下限和一个上限之间”。免费层级没有显式的下限，而大批量层级根本没有上限。

**第 1 到第 5 步。** 从 `standardTierCalls` 开始，它既有下限也有上限，所以它是最通用的。添加参数并取代字面值。

```typescript
function callsInBand(usage: MonthlyUsage, bottom: number, top: number): number {
  return usage.apiCalls > bottom ? Math.min(usage.apiCalls, top) - bottom : 0;
}
```

**第 6 步。** 取代另外两个。免费层级是从 0 到 10,000 的区间。大批量层级是从 100,000 到无穷大的区间，而 `Math.min(x, Infinity)` 就是 `x`，所以同一个函数也适用。注意免费层级：当 `bottom = 0` 时，一个零次调用的账户无论哪种方式都会得到 `0`，所以行为是一致的。

```typescript
const freeCalls = callsInBand(usage, 0, 10_000);
const volumeCalls = callsInBand(usage, 100_000, Number.POSITIVE_INFINITY);
```

**之后。** 有了一个区间函数之后，各个层级就不再是代码，而变成了数据。这让下一步变得自然而然：把价目表描述为一张表。

```typescript
interface PriceBand {
  name: string;
  bottom: number;
  top: number;
  millicentsPerCall: number;
}

const API_PRICE_BANDS: readonly PriceBand[] = [
  { name: "free", bottom: 0, top: 10_000, millicentsPerCall: 0 },
  { name: "standard", bottom: 10_000, top: 100_000, millicentsPerCall: 200 },
  { name: "volume", bottom: 100_000, top: Number.POSITIVE_INFINITY, millicentsPerCall: 100 },
];

function callsInBand(calls: number, band: PriceBand): number {
  return calls > band.bottom ? Math.min(calls, band.top) - band.bottom : 0;
}

export function usageChargeMillicents(
  usage: MonthlyUsage,
  bands: readonly PriceBand[] = API_PRICE_BANDS,
): number {
  return bands.reduce((sum, band) => sum + callsInBand(usage.apiCalls, band) * band.millicentsPerCall, 0);
}

console.log(usageChargeMillicents({ accountId: "acct_9", apiCalls: 8_000 })); // 0
console.log(usageChargeMillicents({ accountId: "acct_9", apiCalls: 150_000 })); // 23000000
```

在最后这一步中还发生了另外两个手法。三个区间参数变成了一条 `PriceBand` 记录，这就是[引入参数对象](../引入参数对象/)，因为它们总是一起出现。而 `callsInBand` 现在接收的是调用次数，而不是整条用量记录，因为它从来都不需要其他任何东西。当销售部门为一位大客户谈下一份定制的价目表时，你传入一个不同的数组；没有新的代码需要编写。

### 一个更小的例子

教科书式的形式甚至更简单。两个函数：

```typescript
function applyStandardLateFee(invoiceCents: number): number {
  return Math.round(invoiceCents * 1.015);
}
function applyEnterpriseLateFee(invoiceCents: number): number {
  return Math.round(invoiceCents * 1.01);
}
```

变成一个：

```typescript
function applyLateFee(invoiceCents: number, monthlyRate: number): number {
  return Math.round(invoiceCents * (1 + monthlyRate));
}

applyLateFee(12_000, 0.015); // 12180
```

如果 `0.015` 现在出现在许多调用点上，就用[以字面常量取代魔法值](../以字面常量取代魔法值/)给它一个名称，或者把费率移到合同之上，让调用方去询问它。

## 何时使用

- **当两个或更多函数有着相同的逻辑、只在字面值上有所不同时。** 这是核心情况，而副本越多，理由就越充分。
- **当你即将编写第三份副本时。** [三次法则](../三次法则/)是一个很好的触发条件：容忍两个相似的函数，在第三个之前进行参数化。
- **当变化的值是会不断变化的业务数据时。** 价格区间、阈值、重试次数限制和百分比，都属于参数或配置，而不属于函数名。
- **当一个缺陷修复不得不被应用到好几个几乎完全相同的函数上时。** 那就证明了这些副本是同样的逻辑。
- **当你想要把变化移进数据之中时。** 参数化通常是把一族函数变成一张表之前的那一步，就像示例中那样。

## 何时不使用

- **当参数会选择行为、而不是提供一个值时。** 一个函数体会根据它进行分支的 `boolean` 或模式字符串，是一个[标记参数](../标记参数/)。保留独立的函数，或者使用[移除标记参数](../移除标记参数/)。
- **当相似性只是一种巧合时。** 两个只是碰巧在今天共享同一个公式、却代表着不同业务规则的函数（一项滞纳金和一项销售税），将来会出现分歧。合并它们，会把那些应当独立变化的规则耦合在一起。这是对[不要重复自己](../不要重复自己/)的主要误读，这条原则关乎的是知识，而不是文本。
- **当具名的版本在调用点上更清晰时。** `startOfQuarter(date)` 读起来可能比 `startOfPeriod(date, 3)` 更好。你可以把实现参数化，并把具名的函数保留为薄薄的、命名良好的包装器。
- **当参数列表变得很长时。** 如果统一这些函数需要五个新的参数，那么这些函数的不同之处就不只是字面值了。你正在构建一个可配置的怪物。参见[过长参数列表](../过长参数列表/)。
- **当每一个调用方都会计算出同样的实参时。** 如果这个参数可以从函数已经拥有的某样东西推导出来，就改为使用[以查询取代参数](../以查询取代参数/)，并让签名保持精简。

## 逆向重构

Fowler 的第 2 版没有列出一个严格意义上的逆操作。最接近的手法是[移除标记参数](../移除标记参数/)，它把一个函数拆分成好几个明确的函数。在第 1 版中，它的前身 Replace Parameter with Explicit Methods（以明确函数取代参数）扮演了 Parameterize Method 的那个对应角色。当一个参数最终被证明是在选择不同的逻辑、而不是为同样的逻辑提供输入时，或者当调用方只会传入两三个值得拥有名称的固定值时，使用它。

## 相关模式

- [重复代码](../重复代码/)：这项重构所消除的异味。
- [移除标记参数](../移除标记参数/)：相反的方向，针对那些挑选行为而不是提供数据的参数。
- [改变函数声明](../改变函数声明/)：用于添加新参数的机械步骤。
- [引入参数对象](../引入参数对象/)：当新的参数总是一起出现时，自然而然的后续步骤。
- [以查询取代参数](../以查询取代参数/)：移除一个函数可以自己计算出来的参数。
- [以字面常量取代魔法值](../以字面常量取代魔法值/)：为调用方现在传入的字面值命名。
- [不要重复自己](../不要重复自己/)：这条原则，以及它关于合并巧合性重复的警告。
- [三次法则](../三次法则/)：一条关于何时进行参数化的启发式规则。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 11 章“Refactoring APIs”介绍了函数参数化，包括一个分层计费的示例。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Parameterize Function”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/parameterizeFunction.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版，Addison-Wesley，1999 年。Parameterize Method 和 Replace Parameter with Explicit Methods 条目。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。展示了消除相似方法之间的重复如何通向诸如模板方法之类的模式。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，Addison-Wesley，1999 年。把“不要重复你自己”作为一条关于知识的原则的最初表述。
- Sandi Metz，“The Wrong Abstraction”，sandimetz.com，2016 年。一则被广泛引用的、关于合并只是看起来相似的代码的警告。<https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Wikipedia，“Duplicate code”。<https://en.wikipedia.org/wiki/Duplicate_code>
