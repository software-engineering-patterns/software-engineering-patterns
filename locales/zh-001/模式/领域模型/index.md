---
title: 领域模型
slug: 领域模型
category: enterprise-application
kind: pattern
summary: 把业务表示为一张由对象构成的网，这些对象同时持有数据以及支配这些数据的规则，使复杂的逻辑与它所属的概念住在一起。
aliases:
  - 丰富领域模型
  - 充血领域模型
  - Rich domain model
tags:
  - poeaa
  - domain-logic
  - object-oriented
  - domain-driven-design
related:
  - 事务脚本
  - 表模块
  - 服务层
  - 数据映射器
  - 活动记录
  - 贫血领域模型
  - 聚合
  - 值对象
---
# 领域模型

## 概要

领域模型是关于业务的一个对象模型，其中的每一个对象都同时携带着它的数据以及适用于这些数据的行为。你拥有的不是获取数据行并作出决定的过程，而是知道如何升级、按比例分摊以及结算自己的 `Subscription`、`Plan` 和 `Invoice` 对象。当业务规则数量众多、相互作用并且不断变化时，它就是你应当选用的模式，也是[领域驱动设计](https://en.wikipedia.org/wiki/Domain-driven_design)赖以建立的基础。

## 别名

丰富领域模型（Rich domain model），用以与[贫血领域模型](../贫血领域模型/)反模式形成对比，后者的对象只持有数据而没有行为。

## 意图

把每一条业务规则都放在拥有它所需数据的那个对象上，使规则只被定义一次，通过普通的方法调用和多态进行组合，并且可以在内存中、无需数据库地进行测试。

## 问题

你负责一个软件即服务产品的计费。一个客户的订阅可以采用月度或年度套餐，可以在周期中途升级或降级，可以被暂停，还可以带有一张优惠券。升级按天按比例分摊。降级在下一次续订时生效。被暂停的订阅不能升级。年度套餐可以免费获得两个月。优惠券适用于某些套餐而不适用于另一些，并且有些优惠券在三个计费周期之后失效。

你从过程开始：`upgradeSubscription`、`renewSubscription`、`applyCoupon`。每一个都加载数据行，检查状态，计算金额，并写入数据行。现在，按比例分摊的规则出现在三个过程中，每一处的写法都略有不同。“被暂停的订阅不能更改套餐”这条规则在 `upgradeSubscription` 中被执行，却在管理工具中被遗忘了。一份缺陷报告说，一位年度客户被收取了一笔按月计算的分摊费用，而修复它意味着要找出每一个计算日费率的地方。

这些规则单独来看并不难。它们之所以难，是因为它们相互作用，而过程式的代码没有给它们一个统一的归宿。

## 背景与制约因素

- **规则相互作用。** 按比例分摊取决于套餐、计费周期、优惠券以及订阅的状态。修改其中一个会影响其他几个。
- **规则经常变化。** 定价团队每个季度都会增加一种套餐类型或一项促销。
- **一致性很重要。** 每一条修改订阅的路径都必须应用同样的规则，包括管理工具和批量续订作业。
- **可测试性。** 你希望在几毫秒之内、无需数据库地测试“在一个 30 天周期的第 10 天升级”。
- **持久化是一个单独的关注点。** 一个为存储和报表而优化的关系模式，很少与让行为易于表达的形态相一致。这个差距就是[对象关系阻抗失配](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch)。
- **入门成本。** 一个领域模型需要映射基础设施、设计技能，以及对业务的共同理解。对于简单的数据录入来说，它大材小用了。

## 解决方案

把业务概念建模为类。给每一个类它所拥有的数据，以及修改或解释这些数据的操作。让对象相互协作：一个 `Subscription` 向它的 `Plan` 询问价格，并请一个 `Money` 值对自己进行按比例分摊。在对象内部执行不变式，使任何路径都无法到达一个无效的状态。让持久化远离模型：通过一个[数据映射器](../数据映射器/)或[仓储](../仓储/)来加载和保存对象，或者，对于与数据表紧密对应的模型，使用[活动记录](../活动记录/)。

参与者有：

- **实体**：带有身份和生命周期的对象，例如 `Subscription` 和 `Customer`。参见[实体](../实体/)。
- **值对象**：按内容进行比较的不可变值，例如 `Money` 或 `BillingPeriod`。参见[值对象](../值对象/)和[货币](../货币/)。
- **策略**：可以互换的规则，例如每种套餐不同的分摊策略，常常用[策略模式](../策略模式/)来实现。
- **持久化边界**：加载和存储对象的映射器或仓储，使模型不需要知道 SQL。
- **协调层**：一个[服务层](../服务层/)或应用服务，它加载对象，调用它们的方法，并提交事务。

模型是业务专家的词汇直接出现在代码中的地方。当定价团队说“一个被暂停的订阅不能更改套餐”时，`Subscription` 上就有一个 `changePlan` 方法，它会在被暂停时拒绝执行。

## 结构

```mermaid
classDiagram
    class Subscription {
      +id
      +status
      +changePlan(plan, on) Money
      +pause()
      +renew(on) Invoice
    }
    class Plan {
      +code
      +interval
      +price: Money
      +rank
    }
    class Money {
      +amountCents
      +currency
      +add(Money) Money
      +multiply(ratio) Money
    }
    class BillingPeriod {
      +start
      +end
      +fractionRemaining(on) number
    }
    class Invoice
    Subscription --> Plan : current
    Subscription --> BillingPeriod : period
    Plan --> Money
    Subscription ..> Invoice : creates
```

`Subscription` 是拥有关于其自身生命周期的规则的实体。它把价格问题委托给 `Plan`，把时间计算委托给 `BillingPeriod`，把货币计算委托给 `Money`。每一个类都小而专注，而有趣的行为从它们的协作中涌现出来。图中没有任何一个类知道数据库的存在。

## 示例

```typescript
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export class Money {
  private constructor(readonly amountCents: number, readonly currency: string) {}
  static of(amountCents: number, currency: string): Money {
    if (!Number.isInteger(amountCents)) throw new DomainError("Money must be whole cents");
    return new Money(amountCents, currency);
  }
  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.of(this.amountCents - other.amountCents, this.currency);
  }
  multiply(ratio: number): Money {
    return Money.of(Math.round(this.amountCents * ratio), this.currency);
  }
  isPositive(): boolean {
    return this.amountCents > 0;
  }
  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new DomainError("Currency mismatch");
  }
}

const DAY_MS = 86_400_000;

export class BillingPeriod {
  constructor(readonly start: Date, readonly end: Date) {
    if (end <= start) throw new DomainError("Billing period must end after it starts");
  }
  fractionRemaining(on: Date): number {
    const total = (this.end.getTime() - this.start.getTime()) / DAY_MS;
    const left = Math.max(0, (this.end.getTime() - on.getTime()) / DAY_MS);
    return Math.ceil(left) / Math.round(total);
  }
  next(interval: "month" | "year"): BillingPeriod {
    const end = new Date(this.end);
    if (interval === "month") end.setUTCMonth(end.getUTCMonth() + 1);
    else end.setUTCFullYear(end.getUTCFullYear() + 1);
    return new BillingPeriod(this.end, end);
  }
}

export class Plan {
  constructor(
    readonly code: string,
    readonly interval: "month" | "year",
    readonly price: Money,
    readonly rank: number, // higher rank = more expensive tier
  ) {}
  isUpgradeFrom(other: Plan): boolean {
    return this.rank > other.rank;
  }
}

export interface InvoiceLine { description: string; amount: Money }

export class Subscription {
  private pendingPlan: Plan | null = null;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private plan: Plan,
    private period: BillingPeriod,
    private status: "active" | "paused" | "canceled",
  ) {}

  get currentPlan(): Plan { return this.plan; }
  get scheduledPlan(): Plan | null { return this.pendingPlan; }

  /** Upgrades apply now and return the prorated charge; downgrades wait for renewal. */
  changePlan(newPlan: Plan, on: Date): InvoiceLine | null {
    if (this.status !== "active") throw new DomainError(`Cannot change plan while ${this.status}`);
    if (newPlan.code === this.plan.code) throw new DomainError("Already on this plan");
    if (newPlan.interval !== this.plan.interval) throw new DomainError("Switch billing interval at renewal");

    if (!newPlan.isUpgradeFrom(this.plan)) {
      this.pendingPlan = newPlan;
      return null;
    }
    const remaining = this.period.fractionRemaining(on);
    const charge = newPlan.price.subtract(this.plan.price).multiply(remaining);
    this.plan = newPlan;
    this.pendingPlan = null;
    return charge.isPositive()
      ? { description: `Upgrade to ${newPlan.code}, prorated`, amount: charge }
      : null;
  }

  pause(): void {
    if (this.status !== "active") throw new DomainError(`Cannot pause while ${this.status}`);
    this.status = "paused";
  }

  renew(on: Date): InvoiceLine {
    if (this.status !== "active") throw new DomainError(`Cannot renew while ${this.status}`);
    if (on < this.period.end) throw new DomainError("Period has not ended yet");
    if (this.pendingPlan) {
      this.plan = this.pendingPlan;
      this.pendingPlan = null;
    }
    this.period = this.period.next(this.plan.interval);
    return { description: `${this.plan.code} renewal`, amount: this.plan.price };
  }
}
```

模型的使用方式，首先是在一个[服务层](../服务层/)操作中，然后是在一个普通的单元测试中：

```typescript
interface SubscriptionRepository {
  get(id: string): Promise<Subscription>;
  save(subscription: Subscription): Promise<void>;
}
interface PlanCatalog { byCode(code: string): Promise<Plan> }
interface Billing { charge(customerId: string, line: InvoiceLine): Promise<void> }

export async function changePlan(
  deps: { subscriptions: SubscriptionRepository; plans: PlanCatalog; billing: Billing },
  subscriptionId: string,
  planCode: string,
): Promise<void> {
  const subscription = await deps.subscriptions.get(subscriptionId);
  const plan = await deps.plans.byCode(planCode);
  const charge = subscription.changePlan(plan, new Date()); // all the rules live here
  await deps.subscriptions.save(subscription);
  if (charge) await deps.billing.charge(subscription.customerId, charge);
}

// In-memory test, no database involved.
const usd = (cents: number) => Money.of(cents, "USD");
const basic = new Plan("basic", "month", usd(1_000), 1);
const pro = new Plan("pro", "month", usd(4_000), 2);
const sub = new Subscription(
  "sub_1", "cus_1", basic,
  new BillingPeriod(new Date("2026-03-01T00:00:00Z"), new Date("2026-03-31T00:00:00Z")),
  "active",
);
const line = sub.changePlan(pro, new Date("2026-03-16T00:00:00Z"));
console.assert(line?.amount.amountCents === 1_500, "half a cycle of a $30 difference");
```

每一条修改套餐的路径，无论是客户门户、管理工具还是一个支持脚本，都要经过 `Subscription.changePlan`。被暂停的订阅不能更改套餐这条规则只存在于一个地方，而针对按比例分摊的测试在几微秒之内就能运行完。服务函数很短，因为思考是由模型来完成的。

## 何时使用

- 业务规则复杂、数量众多并且相互作用：定价、资格认定、排程、核保、理赔、计费。
- 同样的规则必须从许多入口点被一致地执行。
- 规则经常变化，而你希望每一次修改都落在一个地方。
- 你想要针对业务行为的快速的、无需数据库的单元测试。
- 团队可以在建模上进行投入，并且能够接触到理解业务的人。
- 系统预期会存在并成长许多年。

## 何时不使用

- 应用程序主要是基于数据的表单：创建、读取、更新、删除，加上轻度的校验。一个[事务脚本](../事务脚本/)或[表模块](../表模块/)更便宜，也更清晰。
- 工作以报表、基于集合的批量更新或分析为主，在那里 SQL 是天然的语言，而逐个加载对象很慢。
- 团队缺乏面向对象设计的经验，也没有时间去培养它；一个设计得很糟糕的领域模型比好的过程式代码更差。
- 你的“领域模型”会是带有 getter 和 setter 的类，而逻辑仍然留在服务中。那是一个[贫血领域模型](../贫血领域模型/)：为映射付出了代价，却得不到任何好处。
- 一个短命的原型或集成胶水代码，在那里规则永远不会被重新审视。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一条规则都住在一个地方，紧挨着它所使用的数据 | 在设计、映射和基础设施上有更高的前期成本 |
| 能优雅地应对不断增长的、相互作用的复杂性 | 需要面向对象设计的技能和领域知识 |
| 业务行为可以在内存中进行测试 | 对象关系映射增加了复杂性和性能陷阱（N+1 查询、延迟加载带来的意外） |
| 多态和值对象消除了条件逻辑的蔓延 | 基于集合的操作和报表很难融入 |
| 代码讲的是业务的词汇 | 对于简单的领域很容易过度设计 |
| 不变式无法被健忘的调用者绕过 | 如果没有划定边界，对象图可能会变得庞大，加载很慢 |

核心矛盾在于复杂性与成本之间。Fowler 把三种领域逻辑模式呈现为一条曲线上的几个点：对于简单的逻辑，事务脚本最便宜，但随着复杂性的增长，它所需的工作量会急剧攀升，而领域模型的起步成本更高，增长却要缓慢得多。困难的部分在于知道你处在曲线上的哪个位置。如果你看到规则在各个过程中重复，针对同一个类型码进行分支的条件语句出现在许多地方，或者因为规则应用得不一致而产生缺陷，那么这个领域就已经超出了过程所能承载的范围。

## 实现要点

- **让持久化远离模型。** 使用一个[数据映射器](../数据映射器/)（大多数对象关系映射器，例如 Hibernate、Entity Framework Core 或 TypeORM 的数据映射器模式），使模型可以在没有数据库的情况下被测试。当模型与数据表紧密对应时，[活动记录](../活动记录/)也是可以接受的。
- **划定边界。** 把必须一起变化的对象分组到一个带有单一根的[聚合](../聚合/)中，并把聚合作为一个单位来加载或保存。这让对象图保持小巧，让事务保持简短。
- **慷慨地使用值对象。** `Money`、`BillingPeriod` 和 `EmailAddress` 消除了整整几类缺陷，并让方法读起来像业务语言。
- **避免暴露 setter。** 公开的 setter 会招致调用者绕过规则。转而暴露揭示意图的方法，例如 `pause()` 和 `changePlan()`。
- **让服务层保持轻薄。** 应用服务应当负责加载、调用和保存。如果它们包含了关于业务规则的 `if` 语句，这些规则很可能属于模型。
- **关注查询性能。** 小心地使用[延迟加载](../延迟加载/)，并为屏幕和报表直接编写只读查询，绕过模型。这种拆分正是[命令查询职责分离](../命令查询职责分离/)的起点。

## 已知应用

- Fowler 的 PoEAA 描述了这个模式，并用一个收入确认的例子把它与事务脚本和表模块进行了对比。
- Eric Evans 的 *Domain-Driven Design* 以一个丰富的领域模型为基础，构建了一整套设计方法，并使用了一个航运和货物路由的例子。
- Microsoft 的 eShopOnContainers 参考应用程序用一个 DDD 风格的领域模型实现了它的订单微服务，这在 .NET 微服务架构指南中有所记录。
- 把行为放在其活动记录模型上的 Ruby on Rails 应用程序，是这个模式的一种轻量形式。

## 相关模式

- [事务脚本](../事务脚本/)：过程式的替代方案；对于简单的逻辑更简单，却更难成长。
- [表模块](../表模块/)：基于记录集的每张表一个类；介于两者之间的折中方案。
- [贫血领域模型](../贫血领域模型/)：领域类被剥夺了行为的反模式。
- [服务层](../服务层/)：围绕模型定义操作和事务边界的协调层。
- [数据映射器](../数据映射器/)：让模型独立于数据库。
- [活动记录](../活动记录/)：针对与模式相对应的模型的更简单的持久化方式。
- [仓储](../仓储/)：一个用于加载和保存聚合的、类似集合的接口。
- [聚合](../聚合/)、[实体](../实体/)、[值对象](../值对象/)：领域驱动设计用来组织一个领域模型的构建块。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 2 章和第 9 章。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Domain Model”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/domainModel.html>
- Martin Fowler，“AnemicDomainModel”，martinfowler.com，2003 年。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。<https://www.domainlanguage.com/ddd/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft，“Design a microservice domain model”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。对同样目标的一种函数式诠释。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Wikipedia，“Domain model”。<https://en.wikipedia.org/wiki/Domain_model>
