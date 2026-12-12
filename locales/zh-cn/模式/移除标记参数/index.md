---
title: 移除标记参数
slug: 移除标记参数
category: refactorings
kind: refactoring
summary: 用为每一种选择单独准备的、名称明确的函数，取代调用方为了挑选一个函数要运行哪一段逻辑而传入的布尔值或枚举实参。
aliases:
  - 移除标记参数
  - 以明确函数取代参数
  - Replace Parameter with Explicit Methods
tags:
  - refactoring
  - api-design
  - functions
  - readability
related:
  - 标记参数
  - 函数参数化
  - 分解条件表达式
  - 改变函数声明
  - 将查询函数和修改函数分离
  - 功能开关
  - 组合爆炸
---
# 移除标记参数

## 概要

移除标记参数取出一个其调用方会传入一个字面值（通常是 `true` 或 `false`）来告诉它运行两种（或更多种）行为中的哪一种的函数，并用每种行为一个的、名称明确的函数取代它。`cancelSubscription(sub, true)` 变成了 `cancelImmediately(sub)`，而 `cancelSubscription(sub, false)` 变成了 `cancelAtPeriodEnd(sub)`。调用点开始说出它们的意思。Martin Fowler 把它收录在 *Refactoring* 第 2 版的“Refactoring APIs”一章；在第 1 版中，它是 Replace Parameter with Explicit Methods（以明确函数取代参数）。

## 动机

调用点上的一个[布尔](https://en.wikipedia.org/wiki/Boolean_data_type)实参几乎什么都没有告诉读者。看一看这个：

```typescript
await cancelSubscription(sub, true);
```

true 什么？立即生效？附带退款？通知客户？你必须打开这个函数才能找出答案，而下一位评审者也必须如此。Fowler 的 bliki 条目“FlagArgument”提出了同样的抱怨：标记的含义对选择它的代码来说是隐藏的。

读者的问题是看得见的那一半。另一半是结构上的。一个标记参数意味着这个函数包含着由一个 `if` 连接起来的两种不同的行为。每一个调用方都恰好只想要其中的一种，而且总是同一种，因为它传入的是一个字面值。这个函数真正的 API 是两个假装成一个的函数。[标记参数](../标记参数/)异味页面更深入地介绍了症状；这个页面讲的是修复方法。

明确的函数在好几个方面都有帮助：

- **调用点自己就是文档。** `cancelAtPeriodEnd(sub)` 不需要任何解释。
- **每一个函数只有一份工作，**而它的参数可以恰好是那份工作所需要的。立即取消需要一项退款计算；在周期结束时取消需要一个计划日期。只用一个函数的话，两组参数都会泄漏到两条路径之中。
- **工具会更好用。** 对 `cancelImmediately` 使用“查找所有引用”，会列出每一个立即取消的地方。对 `cancelSubscription` 使用“查找所有引用”，会列出所有东西，而你必须阅读每一个标记。
- **标记会糟糕地成倍增加。** 两个布尔值产生四条路径，三个产生八条，其中大部分都没有人测试过。参见[组合爆炸](../组合爆炸/)。

Fowler 对标记参数的定义很狭窄：调用方传入一个*字面值*来选择运行哪一段代码。如果这个值来自数据（管理表单中的一个复选框、一个请求中的一个字段），那么这个参数携带的是信息，而不是在设计时选择一条代码路径，于是权衡就改变了。这种区别驱动着下面的做法。

## 做法

1. **为标记的每一个值创建一个明确的函数。** 如果原函数在顶部有一个清晰的分派条件，就应用[分解条件表达式](../分解条件表达式/)，把每一个分支变成它自己的函数。如果标记贯穿在函数体之中，就先创建一些用每一个字面值调用原函数的包装函数；你可以以后再解开函数体。
2. **对于每一个传入字面值的调用方，用匹配的明确函数取代这次调用。** 每改一个之后都进行测试。
3. **处理那些传入计算出来的值的调用方。** 要么让它们用自己的条件判断来选择明确的函数，要么只为那些调用方把原函数保留为一个薄薄的分派器。
4. **当不再有调用方传入这个标记时，移除原函数，**或者如果它仍然持有共享的逻辑，就让它成为私有的。
5. **清理明确的函数。** 使用[改变函数声明](../改变函数声明/)，移除每一个函数不再需要的参数。

## 示例

**之前。** 一个计费服务要么立即取消订阅（附带一笔按比例计算的退款），要么在当前计费周期结束时取消。

```typescript
interface Subscription {
  id: string;
  customerId: string;
  priceCents: number;
  periodStart: Date;
  periodEnd: Date;
  status: "active" | "canceling" | "canceled";
  cancelAt?: Date;
}

interface BillingGateway {
  refund(customerId: string, amountCents: number, reason: string): Promise<void>;
}

interface SubscriptionStore {
  save(sub: Subscription): Promise<void>;
}

const DAY_MS = 86_400_000;

export async function cancelSubscription(
  sub: Subscription,
  immediate: boolean,
  deps: { gateway: BillingGateway; store: SubscriptionStore; now: Date },
): Promise<Subscription> {
  if (immediate) {
    const totalDays = (sub.periodEnd.getTime() - sub.periodStart.getTime()) / DAY_MS;
    const unusedDays = Math.max(0, (sub.periodEnd.getTime() - deps.now.getTime()) / DAY_MS);
    const refundCents = Math.floor((sub.priceCents * unusedDays) / totalDays);
    if (refundCents > 0) {
      await deps.gateway.refund(sub.customerId, refundCents, `Prorated refund for ${sub.id}`);
    }
    const canceled: Subscription = { ...sub, status: "canceled", cancelAt: deps.now };
    await deps.store.save(canceled);
    return canceled;
  } else {
    const canceling: Subscription = { ...sub, status: "canceling", cancelAt: sub.periodEnd };
    await deps.store.save(canceling);
    return canceling;
  }
}
```

调用方看起来是这样的：

```typescript
// Customer clicked "Cancel" in account settings
await cancelSubscription(sub, false, deps);

// Fraud team blocks an account
await cancelSubscription(sub, true, deps);
```

周期结束时取消的那条路径从来不会触及 `gateway` 或 `now`，但它却不得不接收它们。

**第 1 步：把条件判断分解成两个明确的函数。** 每一个都只接收它所使用的东西。

```typescript
export async function cancelImmediately(
  sub: Subscription,
  deps: { gateway: BillingGateway; store: SubscriptionStore; now: Date },
): Promise<Subscription> {
  const refundCents = proratedRefundCents(sub, deps.now);
  if (refundCents > 0) {
    await deps.gateway.refund(sub.customerId, refundCents, `Prorated refund for ${sub.id}`);
  }
  const canceled: Subscription = { ...sub, status: "canceled", cancelAt: deps.now };
  await deps.store.save(canceled);
  return canceled;
}

export async function cancelAtPeriodEnd(
  sub: Subscription,
  store: SubscriptionStore,
): Promise<Subscription> {
  const canceling: Subscription = { ...sub, status: "canceling", cancelAt: sub.periodEnd };
  await store.save(canceling);
  return canceling;
}

function proratedRefundCents(sub: Subscription, now: Date): number {
  const totalDays = (sub.periodEnd.getTime() - sub.periodStart.getTime()) / DAY_MS;
  const unusedDays = Math.max(0, (sub.periodEnd.getTime() - now.getTime()) / DAY_MS);
  return Math.floor((sub.priceCents * unusedDays) / totalDays);
}
```

**第 2 步：取代传入字面值的调用方。** 应用程序一次性地装配好它的依赖：

```typescript
declare const gateway: BillingGateway;
declare const store: SubscriptionStore;
declare const subscriptions: { get(id: string): Promise<Subscription> };

// Customer clicked "Cancel" in account settings
await cancelAtPeriodEnd(sub, store);

// Fraud team blocks an account
await cancelImmediately(sub, { gateway, store, now: new Date() });
```

**第 3 步：一个传入计算出来的值的调用方。** 支持控制台有一个复选框，“立即取消并退款”。在那里，标记确实是来自一个人的数据。让边界明确地做出选择：

```typescript
async function handleSupportCancel(request: { subscriptionId: string; immediate: boolean }): Promise<Subscription> {
  const sub = await subscriptions.get(request.subscriptionId);
  return request.immediate
    ? cancelImmediately(sub, { gateway, store, now: new Date() })
    : cancelAtPeriodEnd(sub, store);
}
```

条件判断并没有消失，而它也不应该消失：这个决定是真实存在的。它移到了唯一一个有理由做出它的地方，就在用户输入的旁边，而不是隐藏在每一个调用方都要为之付出代价的计费逻辑之中。

**第 4 步。** 没有调用方剩下之后，删除 `cancelSubscription`。按比例计算的数学运算现在是一个你只用日期就可以测试的[纯函数](../纯函数/)。

### 那么选项对象呢？

一种常见的折中修复，是用一个具名属性取代位置上的布尔值：`cancelSubscription(sub, { immediate: true })`。这解决了调用点上的可读性问题，而对于一个真正由数据驱动的选择，或者对于许多调整同一种行为的独立选项（`{ includeArchived: true, limit: 50 }`），它是一个好的设计。当选项是在两种不同的算法之间进行选择时，它并不能修复结构上的问题。这个函数仍然包含着两者，仍然需要两组依赖，并且仍然让“查找所有引用”毫无用处。把具名选项用于配置；把独立的函数用于独立的行为。

## 何时使用

- **当调用方传入一个字面的 `true`、`false` 或枚举值时。** 那个字面值是一个设计时的选择，而一个函数名能更好地表达它。
- **当函数体根据标记分成独立的分支时。** 一个函数中的两种行为，正是这项重构所要解开的结构。
- **当各个分支需要不同的依赖或参数时。** 拆分让每一个函数恰好请求它所使用的东西。
- **当有好几个标记时。** 每多一个布尔值，路径就会加倍。为实际被使用的那些组合准备明确的函数，会把接口面缩小到调用方所需要的范围。
- **当你正在设计一个新的公共 API 时。** 在一个已发布的接口中避免一个标记，比以后再移除它要廉价得多。

## 何时不使用

- **当在大多数调用点上这个值都来自数据时。** 如果几乎每一个调用方传入的都是一个来自用户输入或配置的变量，那么某个地方就必须存在一个分派器。保留这个参数，最好是作为一个具名选项或一个有描述性的枚举，而不是一个光秃秃的布尔值。
- **当标记调整的是一个值、而不是选择一条路径时。** `formatPrice(cents, { showCurrency: true })` 改变的是同一种算法的一个细节。那是配置；相关的重构是[函数参数化](../函数参数化/)，方向相反。
- **当所有的组合确实都被使用了时。** 三个在全部八种组合中都被使用的独立选项，会需要八个函数。在那里，一个函数中的具名选项会更清晰。
- **当它是一个运行时的[功能开关](../功能开关/)时。** 一个从配置中读取、用于在旧代码和新代码之间切换的开关，本来就是临时的、由数据驱动的。在发布结束时移除开关和旧的路径，而不是拆分成永久性的函数。
- **当这个函数是一个你无法修改的已发布 API 时。** 在它旁边添加明确的函数，把带标记的版本标记为已弃用，并随着时间的推移迁移调用方。

## 逆向重构

Fowler 的第 2 版中没有命名的逆操作。相反的方向，即把好几个函数合并成一个带有一个参数的函数，是[函数参数化](../函数参数化/)，而当这些函数共享同一种算法、只在数据上有所不同时，它才是正确的手法。在第 1 版中，Parameterize Method 和 Replace Parameter with Explicit Methods 作为一对对应的手法并列在一起。如果你发现自己想要把明确的函数合并回一个布尔值之后，先检查一下函数体是否真的相同；如果它们会分支，就让它们保持分开。

## 相关模式

- [标记参数](../标记参数/)：这项重构所消除的代码异味。
- [函数参数化](../函数参数化/)：相反的手法，针对那些携带数据而不是选择行为的参数。
- [分解条件表达式](../分解条件表达式/)：当函数在顶部根据标记进行分派时的第一个机械步骤。
- [改变函数声明](../改变函数声明/)：之后精简每一个明确函数的参数。
- [将查询函数和修改函数分离](../将查询函数和修改函数分离/)：另一项把一个函数拆分成两个目的更清晰的函数的 API 重构。
- [功能开关](../功能开关/)：一个有着不同目的和生命周期的运行时标记，不是这项重构的候选对象。
- [组合爆炸](../组合爆炸/)：一个函数中的多个标记会成长为的样子。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 11 章“Refactoring APIs”介绍了移除标记参数。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Remove Flag Argument”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/removeFlagArgument.html>
- Martin Fowler，“FlagArgument”，martinfowler.com，2011 年。这项重构背后的短文，包括字面值标记与由数据驱动的标记之间的区别。<https://martinfowler.com/bliki/FlagArgument.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版，Addison-Wesley，1999 年。Replace Parameter with Explicit Methods 条目。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。第 3 章“Functions”反对使用标记参数，因为它们宣告了一个函数做的不止一件事情。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 7 章“High-Quality Routines”，关于例程参数和内聚性。
- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。关于属于不同关注点的运行时标记的情况。<https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia，“Boolean data type”。<https://en.wikipedia.org/wiki/Boolean_data_type>
