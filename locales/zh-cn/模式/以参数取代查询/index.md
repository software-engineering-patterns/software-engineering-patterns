---
title: 以参数取代查询
slug: 以参数取代查询
category: refactorings
kind: refactoring
summary: 当一个函数伸手去从一个全局变量、时钟或者另一个它不应该依赖的对象中读取一个值时，把那个值变成一个参数，让调用方提供它。
aliases:
  - 以参数取代查询
  - Replace Query with Parameter
tags:
  - refactoring
  - parameters
  - testability
  - purity
related:
  - 以查询取代参数
  - 纯函数
  - 全局数据
  - 依赖注入
  - 函数式核心-命令式外壳
  - 改变函数声明
  - 提炼函数
  - 可变数据
---
# 以参数取代查询

## 概要

以参数取代查询取出一个函数自己去查找的值（来自一个全局变量、一个单例、系统时钟，或者一个它不该了解的对象），并把它变成一个参数。现在由调用方提供这个值，而函数只根据它的输入计算出结果。它是[以查询取代参数](../以查询取代参数/)的逆操作，也是把一个带有隐藏依赖的函数变成一个易于测试和复用的[纯函数](../纯函数/)最直接的方式之一。

## 动机

一个函数对其参数之外的东西的每一次引用都是一个依赖。有些依赖是没有问题的：定价模块中的一个函数可以合理地调用另一个定价函数。另一些则是问题：

- **全局状态或模块级别的状态。** 一个读取 `config.taxRate` 或 `currentUser` 的函数，只能在那个全局变量已经被正确设置好的环境中工作。那就是[全局数据](../全局数据/)，它把每一个测试都变成了一场准备工作的演练。
- **时钟和其他环境来源。** 一个调用 `new Date()` 或 `Date.now()` 的函数，明天会返回一个不同的结果。依赖于它的测试会在午夜、在闰日，或者在一台处于不同时区的持续集成机器上失败。
- **可变的共享对象。** 如果函数读取的是一个被其他代码修改的对象的字段，那么它的结果就取决于别处事件发生的顺序。那正是[可变数据](../可变数据/)异味在起作用。
- **指向错误方向的依赖。** 一个从 HTTP 请求对象或者一个 UI 组件的状态中读取数据的领域函数，会把业务规则耦合到基础设施之上。更底层、更稳定的代码不应该了解更高层、更易变的代码。

把值移进一个参数之中修复了所有这些问题。函数变成了[引用透明](https://en.wikipedia.org/wiki/Referential_transparency)的：同样的输入，同样的输出。正是这个性质让一个函数易于测试、可以安全地缓存，并且易于推理。Fowler 的第 2 版清楚地描述了这种权衡：代价是调用方现在必须知道如何提供这个值，而好处是函数不再需要知道。你在把责任沿着调用栈向上移动，移向那些已经在与外部世界打交道的代码。

最后这一点，就是为什么这项重构与[函数式核心，命令式外壳](../函数式核心-命令式外壳/)如此自然地契合。外壳读取时钟、加载配置并收集输入。核心把它们作为参数接收，并做出决定。每一次应用以参数取代查询，都会把又一个依赖从核心移到外壳。

它也是[依赖注入](../依赖注入/)在函数层面上的亲戚。依赖注入通常意味着把协作者（一个仓储、一个时钟、一个日志记录器）传入一个对象的构造函数。以参数取代查询在单个函数的边界上对单个值做同样的事情。当这个值是一项服务而不是数据时，通过构造函数注入常常是更好的形式；当它是一个普通的值时，一个参数会更简单。

## 做法

1. **对查询代码使用[提炼变量](../提炼变量/)**，把查找与函数体的其余部分分开。你想要在顶部有一行类似 `const now = new Date();` 的代码，而函数体的其余部分只读取 `now`。
2. **对不包含查找的函数体应用[提炼函数](../提炼函数/)。** 给新函数一个临时的名称。它把提炼出来的值作为一个参数接收，再加上原函数所接收的任何东西。
3. **内联你在第 1 步中提炼出来的变量**，使原函数现在只是“查找这个值，然后用它调用新函数”。
4. **在每一个调用点上对原函数使用[内联函数](../内联函数/)。** 调用方现在自己执行查找，并调用新函数。每处理一个调用方之后都运行测试。
5. **用[改变函数声明](../改变函数声明/)把新函数重命名**为原来的名称。

这些步骤在每一个阶段都能让代码保持可运行。如果你控制着所有的调用方，而函数又很小，你可以一步完成：添加参数，更新调用方，删除查找。严格模式的 TypeScript 会标记出每一个缺少新实参的调用点。

一个有用的折中办法是默认参数：`function isTrialExpired(account: Account, now: Date = new Date())`。现有的调用方继续工作，而测试传入一个明确的日期。把它当作一个迁移步骤，而不是领域代码的最终状态，因为一个默认值仍然是一个生产环境的调用方在看不见它的情况下所依赖的隐藏查询。

## 示例

一个软件即服务产品给新账户 14 天的试用期。计费模块判断一个试用期是否已经过期，以及还剩下多少天。

```typescript
// billing/trial.ts
import { settings } from "../config/settings";

export interface Account {
  id: string;
  plan: "trial" | "starter" | "business";
  createdAt: Date;
  trialExtensionDays: number;
}

const MS_PER_DAY = 86_400_000;

export function trialDaysRemaining(account: Account): number {
  if (account.plan !== "trial") return 0;
  const length = settings.trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((Date.now() - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}

export function isTrialExpired(account: Account): boolean {
  return account.plan === "trial" && trialDaysRemaining(account) === 0;
}
```

这里有两个隐藏的输入：`Date.now()` 和 `settings.trialLengthDays`，后者是一个在启动时从环境变量中加载的可变的模块级别对象。针对它的测试看起来是这样的：

```typescript
// A flaky test: depends on the real clock and on global settings.
settings.trialLengthDays = 14;
const account: Account = {
  id: "acct-77",
  plan: "trial",
  createdAt: new Date(Date.now() - 10 * 86_400_000),
  trialExtensionDays: 0,
};
expect(trialDaysRemaining(account)).toBe(4);
```

这个测试修改了一个全局变量（并且必须记得重置它），而且它构造了一个相对于当前时间的日期，这在夏令时切换改变了算术结果之前都是可行的。更糟的是，市场团队想要一个预览页面，针对一个假设的试用期长度显示“你的试用期将在……结束”。当长度是从一个全局变量中读取时，这是不可能的。

**第 1 步：把查找提炼为变量。**

```typescript
export function trialDaysRemaining(account: Account): number {
  const now = Date.now();
  const trialLengthDays = settings.trialLengthDays;
  if (account.plan !== "trial") return 0;
  const length = trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((now - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}
```

**第 2 到第 5 步：提炼函数体，把查找移到调用方，并重命名。** 用一个 `Date` 而不是一个原始数字来表示时间，使参数可以自我说明。

```typescript
// billing/trial.ts: no imports from config, no clock
export interface TrialPolicy {
  trialLengthDays: number;
}

export function trialDaysRemaining(account: Account, policy: TrialPolicy, asOf: Date): number {
  if (account.plan !== "trial") return 0;
  const length = policy.trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((asOf.getTime() - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}

export function isTrialExpired(account: Account, policy: TrialPolicy, asOf: Date): boolean {
  return account.plan === "trial" && trialDaysRemaining(account, policy, asOf) === 0;
}
```

查找现在位于那些已经在与外部世界打交道的代码之中：请求处理器和夜间作业。

```typescript
// http/accountBanner.ts
import { settings } from "../config/settings";
import { trialDaysRemaining, type Account } from "../billing/trial";

export function bannerFor(account: Account): string | null {
  const days = trialDaysRemaining(account, settings, new Date());
  return days > 0 ? `${days} days left in your trial` : null;
}

// http/trialPreview.ts: the feature that was impossible before
export function previewTrialEnd(account: Account, lengthDays: number): number {
  return trialDaysRemaining(account, { trialLengthDays: lengthDays }, new Date());
}
```

而测试变成了一张简单的输入输出表，没有任何准备或清理工作：

```typescript
const policy: TrialPolicy = { trialLengthDays: 14 };
const account: Account = {
  id: "acct-77",
  plan: "trial",
  createdAt: new Date("2026-03-01T00:00:00Z"),
  trialExtensionDays: 0,
};

expect(trialDaysRemaining(account, policy, new Date("2026-03-11T00:00:00Z"))).toBe(4);
expect(isTrialExpired(account, policy, new Date("2026-03-15T00:00:00Z"))).toBe(true);
```

`settings` 恰好在结构上与 `TrialPolicy` 兼容，所以调用方可以直接传入它。那是[保持对象完整](../保持对象完整/)与结构类型的协同作用：计费模块只声明它所需要的东西，而它完全不再导入配置模块了。

代价也是可见的。每一个调用方现在要多传入两个实参。如果二十个调用方都写着 `settings, new Date()`，就考虑在外壳层中准备一个小小的包装函数，或者一个通过其构造函数一次性接收策略和时钟的类。目标是从核心逻辑中移除隐藏的依赖，而不是让每一个调用点都变得冗长。

## 何时使用

- **当一个函数读取时钟、一个随机源或其他环境输入时。** 把时间或随机值传进去，函数就变得确定了。
- **当一个函数读取全局配置或模块级别的配置时。** 把这个值变成一个参数，会从测试中移除准备和清理工作，并允许每一次调用都有所不同，例如预览和“假如”计算。
- **当一个函数依赖于一个它不应该了解的模块时。** 如果业务逻辑从一个请求、一个会话或一个 UI 存储中读取数据，就把这个值传进去，并切断这个依赖。
- **当你想要缓存或记忆化结果时。** 记忆化只对引用透明的函数才是正确的。让隐藏的输入变得明确是它的前提条件。
- **当你正在朝着一个函数式核心迈进时。** 你提升出来的每一个隐藏查找，都是又一段你可以在没有模拟对象的情况下测试的逻辑。

## 何时不使用

- **当它会把一项乏味的查找推给许多调用方、却没有真正的收益时。** 如果这个值是稳定的、可以从函数自己的输入中推导出来，并且没有可测试性方面的问题，那么一个参数只会增加噪声。那是[以查询取代参数](../以查询取代参数/)适用的情况。
- **当调用方可能会传入不一致的值时。** 如果这个值必须总是与另一个输入相匹配（一个入住日期所在的季节、一笔金额的货币），一个参数就会招来不匹配。改为推导它。
- **当依赖是一个协作者、而不是一个值时。** 把一个仓储或一个 HTTP 客户端传入每一次函数调用是很笨拙的。使用构造函数注入；参见[依赖注入](../依赖注入/)。
- **当函数已经位于外壳之中时。** 一个请求处理器或一个计划任务正是查找所属的地方。让它把 `now` 作为一个参数来接收，只会把查找移到一个对它没有更好用处的调用方那里。
- **当参数列表已经很长时。** 添加第六个实参，是用一种异味换来另一种异味。先用[引入参数对象](../引入参数对象/)把相关的输入分组，或者传入一个上下文对象。

## 逆向重构

[以查询取代参数](../以查询取代参数/)是恰好的逆操作：移除一个函数自己就能确定的参数。一般来说，两个方向都谈不上哪个更好。以参数取代查询偏向于纯粹性和解耦，代价是调用方更加忙碌；它的逆操作偏向于简单的调用方和单一的推导，代价是被调用方中的一个依赖。一条很好的经验法则是：推导那些关于函数自己的输入的事实，而把来自外部世界的值作为参数来接收。

## 相关模式

- [以查询取代参数](../以查询取代参数/)：逆操作；让函数计算一个值，而不是要求得到它。
- [纯函数](../纯函数/)：这项重构一次一个隐藏输入地恢复的性质。
- [全局数据](../全局数据/)：这项重构从函数体中移除的代码异味。
- [可变数据](../可变数据/)：对可变共享状态的隐藏读取是一个常见的目标。
- [依赖注入](../依赖注入/)：对象层面上的同一种思想，针对的是协作者而不是值。
- [函数式核心，命令式外壳](../函数式核心-命令式外壳/)：当查找移到边缘时所产生的架构。
- [提炼函数](../提炼函数/)和[改变函数声明](../改变函数声明/)：这些做法的构建模块。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 11 章“Refactoring APIs”把以参数取代查询作为以查询取代参数的逆操作引入。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Query with Parameter”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceQueryWithParameter.html>
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。诸如 Parameterize Method 和 Parameterize Constructor 之类、为了让代码处于测试之下而打破隐藏依赖的技术。
- Gary Bernhardt，“Boundaries”，SCNA 2012 演讲，以及 Destroy All Software 上相关的“Functional Core, Imperative Shell”视频，关于把副作用推到边缘。
- Mark Seemann 和 Steven van Deursen，*Dependency Injection Principles, Practices, and Patterns*，Manning，2019 年。把方法注入作为一种模式进行了介绍，并解释了为什么环境上下文（例如一个全局时钟）是一种反模式。
- Wikipedia，“Referential transparency”。<https://en.wikipedia.org/wiki/Referential_transparency>
- Wikipedia，“Pure function”。<https://en.wikipedia.org/wiki/Pure_function>
