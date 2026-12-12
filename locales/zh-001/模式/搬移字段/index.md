---
title: 搬移字段
slug: 搬移字段
category: refactorings
kind: refactoring
summary: 把一个字段从它所在的记录或类，移到更自然地拥有这份数据的那个记录或类之中，并更新每一个读取方和写入方，让它们使用新的家。
aliases:
  - 搬移字段
  - Move Field
tags:
  - refactoring
  - data-structures
  - cohesion
  - modularity
related:
  - 搬移函数
  - 封装变量
  - 封装记录
  - 提炼类
  - 引入断言
  - 数据泥团
  - 霰弹式修改
  - 扩展与收缩
---
# 搬移字段

## 概要

搬移字段把一份数据从一条记录、一个类或一个对象迁移到另一个之中，并把每一次读取和写入都重定向到新的位置。它是[搬移函数](../搬移函数/)在数据方面的对应手法。通常的理由是，这个字段描述的是一个与当前持有它的概念不同的概念，所以把它留在那里会迫使人们传递额外的参数、进行重复的更新，或者产生不一致的副本。Fowler 把它视为目录中比较微妙的手法之一，因为数据比行为有着更多的联系：每一个读取方、每一个写入方，还常常有一个数据库列。

## 动机

Fred Brooks 在 *The Mythical Man-Month* 中写道，展示你的表（数据结构），流程图（代码）就会一目了然。Fowler 在阐述搬移字段的动机时提出了类似的观点：一个程序的力量很大程度上来自于它的[数据结构](https://en.wikipedia.org/wiki/Data_structure)。当数据被塑造得很好时，使用它的代码就很简单。当它被塑造得很糟糕时，代码就必须在各处进行弥补：携带额外的值，在对象之间复制它们，并保持这些副本同步。

你很少能第一次就把数据结构做对。你在构建的过程中学习领域，而一个看起来属于客户的字段，结果却属于客户的合同，或者一个看起来是针对每件商品的值，结果却是针对每个订单的。搬移字段就是你一旦看清这一点之后修复它的方式。

一个字段放错了地方的信号：

- **你总是把它与另一个对象一起传递。** 每当你把一个 `Account` 交给一个函数时，你也会把 `account.currency` 交给它，或者反过来。那是一种[数据泥团](../数据泥团/)异味，而这个字段很可能属于与它一同出现的那个东西。
- **对一条记录的修改迫使你修改另一条记录。** 更新一个商品的税务类别，意味着要更新每一个复制了它的明细行。那是数据层面上的[霰弹式修改](../霰弹式修改/)。
- **副本会逐渐偏离。** 同一个事实被存储在两个地方，而一份缺陷报告显示它们不一致。一个单一的家就是解药，也就是[单一事实来源](https://en.wikipedia.org/wiki/Single_source_of_truth)在数据结构上的形式。
- **一个函数被移走了，而它的数据应当跟随。** 在一次[搬移函数](../搬移函数/)之后，函数可能会伸手回到它的旧家去获取一个字段。把那个字段也移过去，就完成了这项工作。
- **一簇字段想要拥有它自己的类。** 当好几个字段一起移动时，你实际上是在进行[提炼类](../提炼类/)，它对每一个成员使用搬移字段。

一个特殊而重要的情况，是把一个字段从许多实例移到一个共享的对象之上。如果每一个 `Subscription` 都存储着它自己的试用期长度，而这个长度实际上是 `Plan` 的一个属性，那么把它移到套餐之上，会把程序从“每一个订阅都有一个值”变成“一个套餐上的所有订阅共享一个值”。只有当一个套餐上的每一个订阅都已经有着同样的值时，这才是一次重构。在移除每个实例上的副本之前，你要先证明这一点，通常是借助一个断言。

## 做法

1. **确保字段已经被封装。** 所有的读取和写入都应当经过访问器。对于一条普通的记录，应用[封装记录](../封装记录/)；对于一个单独暴露的字段或变量，应用[封装变量](../封装变量/)。运行测试。正是这一步让其余的步骤变得安全，因为在那之后只有两个地方（getter 和 setter）会直接接触这个字段。
2. **在目标中创建字段及其访问器。** 运行编译器。
3. **确保源可以到达目标。** 通常一个现有的字段或函数会给你目标对象。如果没有，就添加一个引用，或者断定这次移动需要一种不同的形态。
4. **如果目标是共享的，就检查值是否一致。** 在 setter 或构造函数中添加一个断言（参见[引入断言](../引入断言/)），断言源的值等于目标的值。运行测试，而对于重要的数据，让它在生产环境中运行一段时间，以记录日志而不是抛出异常的方式。
5. **修改源的访问器，让它们使用目标字段。** getter 从目标读取；setter 写入目标（或者，对于一个共享的值，将其移除）。运行测试。
6. **移除源字段。** 运行测试。然后考虑调用方是否应该直接与目标交谈，如果是，就更新它们，并移除源的访问器。

对于持久化的数据，要增加一个模式（schema）步骤。一个列无法在一次部署中不停机地移动，所以要使用[扩展与收缩](../扩展与收缩/)：添加新列，同时写入两者，回填数据，切换读取，停止写入旧列，最后删除它。每一个阶段都是它自己的一次部署，而第 1 步中的访问器封装，正是让每一个阶段在应用程序这一侧保持很小的东西。

## 示例

一家软件即服务公司以好几种套餐出售订阅。当代码最初被编写时，每一个订阅都在创建时复制了套餐的试用期长度。

```typescript
export class Plan {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly monthlyPriceCents: number,
  ) {}
}

export class Subscription {
  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    public trialDays: number,
  ) {}

  get trialEndsAt(): Date {
    return new Date(this.startedAt.getTime() + this.trialDays * 86_400_000);
  }

  isInTrial(now: Date): boolean {
    return now < this.trialEndsAt;
  }
}

// Somewhere in the signup flow
const TRIAL_DAYS_BY_PLAN: Record<string, number> = { starter: 14, team: 30, enterprise: 30 };

export function startSubscription(customerId: string, plan: Plan, now: Date): Subscription {
  return new Subscription(crypto.randomUUID(), customerId, plan, now, TRIAL_DAYS_BY_PLAN[plan.id] ?? 14);
}
```

试用期长度实际上是套餐的一个属性：市场部门按套餐设置它，而注册流程中的查找表是套餐数据的第二个非正式的家。当市场部门想要在团队套餐上提供 21 天的试用期时，必须有人知道那张表。

**第 1 步：封装。** `trialDays` 是一个公共的可变字段。把它设为私有，放在访问器之后，并检查谁在使用 setter。在这个代码库中，只有一个客服工具会写入它，以便授予延期。这是一个重要的发现：有些订阅合理地与它们的套餐有所不同。一个共享的套餐字段本身无法为此建模。

```typescript
export class Subscription {
  #trialDays: number;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    trialDays: number,
  ) {
    this.#trialDays = trialDays;
  }

  get trialDays(): number {
    return this.#trialDays;
  }

  set trialDays(days: number) {
    this.#trialDays = days;
  }

  // trialEndsAt and isInTrial unchanged
}
```

延期是一个与套餐的试用期长度不同的事实。所以由此得出的设计是：套餐拥有基础试用期长度，而订阅拥有一个可选的延期。你会移动基础值，并把延期作为一个独立的字段引入，这让这次修改保持为一次保持行为不变的修改。

**第 2 步：在目标上创建字段。**

```typescript
export class Plan {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly monthlyPriceCents: number,
    readonly trialDays: number,
  ) {}
}
```

编译器会列出每一个构造 `Plan` 的地方。用注册表中的值把它们填上。

**第 3 步：检查值是否一致。** 在切换读取之前，在 `Subscription` 构造函数中添加一个临时断言，并针对测试套件和一份生产数据导出运行它。

```typescript
if (trialDays !== plan.trialDays) {
  logger.warn("trial length differs from plan", { subscriptionId: id, trialDays, planTrialDays: plan.trialDays });
}
```

这标记出了两类行：带有客服延期的订阅（预料之中的）以及少数几个在入门套餐的试用期从 30 天改为 14 天之前创建的遗留订阅。这些遗留的行正是为什么这是一个判断问题、而不是一个机械步骤的原因。团队决定在数据迁移期间把它们的差异记录为一次延期，使它们的行为不会改变。

**第 4 步：把访问器切换到目标。**

```typescript
export class Subscription {
  #trialExtensionDays = 0;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    trialExtensionDays = 0,
  ) {
    this.#trialExtensionDays = trialExtensionDays;
  }

  get trialDays(): number {
    return this.plan.trialDays + this.#trialExtensionDays;
  }

  extendTrial(days: number): void {
    if (days <= 0) throw new RangeError("Extension must be positive");
    this.#trialExtensionDays += days;
  }

  get trialEndsAt(): Date {
    return new Date(this.startedAt.getTime() + this.trialDays * 86_400_000);
  }

  isInTrial(now: Date): boolean {
    return now < this.trialEndsAt;
  }
}
```

**第 5 步：移除旧字段和查找表。** 注册流程变得简单了：

```typescript
const team = new Plan("team", "Team", 4_900, 30);

const subscription = new Subscription(crypto.randomUUID(), "cus_8812", team, new Date("2026-06-01T00:00:00Z"));
subscription.extendTrial(7); // support grants a week
console.log(subscription.trialEndsAt.toISOString()); // 2026-07-08T00:00:00.000Z
```

在数据库中，这是一次扩展与收缩迁移：添加 `plans.trial_days` 和 `subscriptions.trial_extension_days`，根据旧的 `subscriptions.trial_days` 回填两者，把应用程序切换到新的访问器，并在一个版本之后删除旧的列。

注意那个通用的 setter 消失了。移动字段暴露出，“设置试用期长度”从来都不是一个真正的操作；“延长试用期”才是。这是一个常见的副作用：当数据找到它合适的家时，对它的操作会得到更清晰的名称。

## 何时使用

- **当一个字段总是与另一个对象的数据一起被使用时。** 把它移到与它一同出现的数据旁边。
- **当修改一个值迫使你更新别处的副本时。** 在拥有者那里只存储一次，让其他地方通过一个引用来读取它。
- **当一次[搬移函数](../搬移函数/)留下了一个伸手回去获取数据的函数时。** 把数据也移过去，使函数的新家能够自给自足。
- **当你在拆分一个类时。** [提炼类](../提炼类/)是一系列搬移字段和搬移函数的步骤。
- **当在多个实例之间重复的值实际上是一个共享的属性时。** 在证明了每一个实例都一致之后，把它们移到共享的对象之上。

## 何时不使用

- **当副本是有意为之的时。** 一个订单明细行存储着购买时的价格，正是为了让以后的商品目录修改不会改写历史。那是一张快照，而不是一个放错了地方的字段。把它移到商品之上将会是一个缺陷。
- **当这个字段是一种传输格式或一个公共 API 的一部分时。** 外部的使用者依赖于它的位置。把旧的字段保留为一个计算出来的、已弃用的视图，或者为 API 设置版本。
- **当实例之间不一致、而你还没有决定那意味着什么时。** 把一个每个实例各自的值移到一个共享的对象之上，会改变每一个与之不同的实例的行为。先解决这些差异。
- **当源没有一条通往目标的可靠路径时。** 如果到达新家需要一次数据库查找或者一长串对象（参见[过长的消息链](../过长的消息链/)），那么这次移动在耦合上的代价可能会超过它所节省的。
- **当你无法先封装这个字段时。** 一个被几十个模块直接读取、或者从你无法控制的序列化数据中读取的字段，在访问被汇集到访问器之前，移动它是不安全的。

## 相关模式

- [搬移函数](../搬移函数/)：针对行为的伙伴手法；字段和使用它们的函数常常成对地移动。
- [封装变量](../封装变量/)：把所有的访问都汇集到访问器的必要的第一步。
- [封装记录](../封装记录/)：针对普通记录和对象字面量的同样的第一步。
- [提炼类](../提炼类/)：一次把好几个字段和函数移进一个新类之中。
- [引入断言](../引入断言/)：在把一个字段移到一个共享的对象之上之前，证明值是一致的。
- [数据泥团](../数据泥团/)：总是一起出现的字段，暗示着其中一个放错了地方。
- [霰弹式修改](../霰弹式修改/)：必须在许多地方修改的重复数据是一个成因。
- [扩展与收缩](../扩展与收缩/)：在不停机的情况下移动一个被持久化的字段的部署技术。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。搬移字段出现在关于移动特性的那一章，包括把一个字段移到一个共享的对象之上的情况。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Move Field”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/moveField.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Move Field 条目。
- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，周年纪念版，Addison-Wesley，1995 年。数据结构比代码更能揭示一个设计这一观察的来源。
- Scott W. Ambler 和 Pramod J. Sadalage，*Refactoring Databases: Evolutionary Database Design*，Addison-Wesley，2006 年。“Move Column”以及安全地修改模式的过渡期技术。
- Danilo Sato，“ParallelChange”，martinfowler.com，2014 年。分步修改一个接口的扩展、迁移、收缩序列。<https://martinfowler.com/bliki/ParallelChange.html>
- Craig Larman，*Applying UML and Patterns*，第 3 版，Prentice Hall，2004 年。用于决定哪个对象拥有哪些数据的信息专家原则。
- Alexander Shvets，“Move Field”，Refactoring.Guru。<https://refactoring.guru/move-field>
- Wikipedia，“Database normalization”。关于每个事实只存储一次的关系型视角。<https://en.wikipedia.org/wiki/Database_normalization>
