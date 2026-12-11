---
title: 高内聚
slug: 高内聚
category: grasp
kind: pattern
summary: 在分配职责时，让每个类只做一组专注的、密切相关的事情，并保持易于理解、易于维护、易于复用。
aliases: []
tags:
  - grasp
  - cohesion
  - modularity
  - responsibility-assignment
related:
  - 低耦合
  - 信息专家
  - 纯虚构
  - 单一职责原则
  - 上帝对象
  - 过大的类
  - 发散式变化
  - 提炼类
---
# 高内聚

## 概要

高内聚是 GRASP（General Responsibility Assignment Software Patterns，通用职责分配软件模式）中让每个类保持专注的原则。[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))衡量的是一个元素的各项职责在多大程度上属于同一个整体。当你分配一项新的职责时，优先选择让每个类都只把一种工作做好的那个方案，这样类就能保持足够小，易于理解，只因为一个原因而变化，并且可以在不拖带无关包袱的情况下被复用。

## 意图

让每个设计元素的各项职责保持紧密相关，并让它的工作量保持在可控的范围内，从而使复杂性处于控制之下。与[低耦合](../低耦合/)一样，Larman 把它作为一条评估性原则：你用它来评判各种不同的分配方案，并决定显而易见的选择何时会让一个类不堪重负。

## 问题

一家订阅制软件公司按月向客户收费。三年下来，一个类变成了一切与客户账户有关的东西的去处：

```typescript
class AccountManager {
  async register(email: string, password: string) { /* hash password, insert row, send welcome email */ }
  async changePlan(accountId: string, planId: string) { /* prorate, update row, call payment provider */ }
  async renderInvoicePdf(invoiceId: string) { /* 200 lines of layout code */ }
  async exportCsvForFinance(month: string) { /* query, format, upload to storage */ }
  async resetPassword(token: string, newPassword: string) { /* verify token, hash, update */ }
  isEligibleForTrial(email: string) { /* domain blocklist, previous trials */ }
  // ...41 more methods
}
```

它有 47 个方法、19 个构造函数依赖和 3,400 行代码。计费团队、身份认证团队和财务工具团队在每一个迭代中都会编辑它，合并冲突已是家常便饭。对 PDF 版式的一次修改，需要评审一个同时还在对密码进行哈希的文件。即使只是为了测试试用资格，它的单元测试也需要模拟全部 19 个协作者。没有人能用一句话说清楚这个类是做什么的，而这正是低内聚最可靠的迹象。这是一个[上帝对象](../上帝对象/)，它是一次增加一个看似合理的方法，慢慢长成的。

## 背景与制约因素

- **显而易见的归宿往往已经很忙了。** [信息专家](../信息专家/)指向持有数据的那个类，而核心的领域类持有大量的数据。
- **相关的工作应当放在一起。** 拆分得太细，会把一个概念分散到许多类中，并增加耦合。
- **不相关的工作会因为不同的原因而变化。** 计费规则、身份认证和文档渲染按照各自的时间表演进，常常由不同的团队驱动。
- **理解是有预算的。** 一个你能读懂并记在脑子里的类，比一个你不得不在其中搜索的类，更容易被安全地修改。
- **复用需要专注。** 如果按比例计费的逻辑与密码哈希和 PDF 版式焊死在一起，你就无法在一个报价工具中复用它。

## 解决方案

在分配一项职责时，选择能保持高内聚的方案：每个类都应当只有一小组关于同一件事、并且被一起使用的职责。当一个类开始做好几种工作时，沿着这些工作之间的差异线把它拆开。

有用的问题：

- **你能否不用“和”字，用一句话描述这个类？** “为套餐变更计算按比例计费”是内聚的。“管理账户”则隐藏了十几项工作。
- **这些方法使用的是同样的字段吗？** 如果一半的方法使用密码字段，另一半使用发票字段，那么里面就藏着两个类。
- **是谁在要求修改？** 如果好几群人出于不同的原因要求修改同一个类，那么这个类就混杂了多个关注点。Robert C. Martin 的[单一职责原则](../单一职责原则/)把这一点表述为“只有一个变化的原因”。
- **这些工作属于不同的种类吗？** 领域规则、持久化、展示和集成是不同种类的工作，通常属于不同的类，这常常意味着要引入一个[纯虚构](../纯虚构/)。

经典的结构化设计尺度（Stevens、Myers 和 Constantine，后来是 Yourdon 和 Constantine）把内聚从最差到最好排列为：偶然内聚（不相关的东西偶然被放在一起）、逻辑内聚（因为属于同一类别而被放在一起，例如“所有的导出”）、时间内聚（在同一时间运行，例如启动任务）、过程内聚、通信内聚（作用于同样的数据）、顺序内聚（一个的输出成为下一个的输入），以及功能内聚（一切都为一项明确定义的任务做出贡献）。以功能内聚或通信内聚为目标。

## 结构

```mermaid
classDiagram
    class AccountRegistration {
        +register(email, password) Promise~Account~
    }
    class TrialEligibility {
        +isEligible(email) Promise~boolean~
    }
    class PlanChange {
        +change(accountId, planId, today) Promise~Proration~
    }
    class ProrationCalculator {
        +prorate(current, next, period, today) Proration
    }
    class InvoicePdfRenderer {
        +render(invoice) Promise~Uint8Array~
    }
    class FinanceExport {
        +exportMonth(month) Promise~string~
    }
    AccountRegistration --> TrialEligibility
    PlanChange --> ProrationCalculator
```

现在，每个类只对一个关注点和一群利益相关者负责。`ProrationCalculator` 是纯粹的算术运算，可以被报价工具复用。`InvoicePdfRenderer` 了解版式，对密码则一无所知。箭头很少，这表明沿着真实的接缝进行拆分并没有造成一张新的依赖网。

## 示例

按比例计费规则原本埋在 `changePlan` 之中，现在变成了一个小小的、功能内聚的类：

```typescript
interface Plan { id: string; monthlyPriceCents: number }
interface BillingPeriod { start: Date; end: Date }
interface Proration { creditCents: number; chargeCents: number; netCents: number }

const DAY_MS = 86_400_000;

class ProrationCalculator {
  prorate(current: Plan, next: Plan, period: BillingPeriod, today: Date): Proration {
    const totalDays = Math.round((period.end.getTime() - period.start.getTime()) / DAY_MS);
    const remainingDays = Math.max(0, Math.round((period.end.getTime() - today.getTime()) / DAY_MS));
    const fraction = remainingDays / totalDays;
    const creditCents = Math.round(current.monthlyPriceCents * fraction);
    const chargeCents = Math.round(next.monthlyPriceCents * fraction);
    return { creditCents, chargeCents, netCents: chargeCents - creditCents };
  }
}
```

套餐变更用例负责协调各个步骤，但把每一种工作都委托出去。它的依赖全都与变更套餐有关：

```typescript
interface Account { id: string; planId: string; period: BillingPeriod; paymentCustomerId: string }
interface Accounts { get(id: string): Promise<Account>; updatePlan(id: string, planId: string): Promise<void> }
interface Plans { get(id: string): Promise<Plan> }
interface Payments { charge(customerId: string, amountCents: number, description: string): Promise<void> }

class PlanChange {
  constructor(
    private readonly accounts: Accounts,
    private readonly plans: Plans,
    private readonly payments: Payments,
    private readonly proration = new ProrationCalculator(),
  ) {}

  async change(accountId: string, newPlanId: string, today: Date): Promise<Proration> {
    const account = await this.accounts.get(accountId);
    if (account.planId === newPlanId) throw new Error("already on this plan");
    const [current, next] = await Promise.all([this.plans.get(account.planId), this.plans.get(newPlanId)]);

    const result = this.proration.prorate(current, next, account.period, today);
    if (result.netCents > 0) {
      await this.payments.charge(account.paymentCustomerId, result.netCents, `Upgrade to ${next.id}`);
    }
    await this.accounts.updatePlan(accountId, newPlanId);
    return result;
  }
}
```

用法以及对这条规则的测试，完全不需要模拟对象，因为计算器没有任何依赖：

```typescript
const calc = new ProrationCalculator();
const result = calc.prorate(
  { id: "starter", monthlyPriceCents: 2_000 },
  { id: "team", monthlyPriceCents: 5_000 },
  { start: new Date("2026-06-01"), end: new Date("2026-07-01") },
  new Date("2026-06-16"),
);
// 15 of 30 days remain: credit 1000, charge 2500, net 1500
console.log(result); // { creditCents: 1000, chargeCents: 2500, netCents: 1500 }
```

旧的 `AccountManager` 的其他职责也以同样的方式迁移：密码重置和注册迁到一个身份认证模块，PDF 渲染迁到一个文档模块，财务导出迁到一个报表作业。每一个新类都只有三四个依赖，而不是十九个。计费团队现在编辑计费类；身份认证团队编辑身份认证类；他们的改动不再相互冲突。

## 何时使用

- 总是可以用，作为决定一项新职责放在哪里时的检查。问一问它是否与候选类已经在做的事情相符。
- 一个类已经变得很大，而且还在不断变大：这就是[过大的类](../过大的类/)坏味道。
- 不同种类的改动总是落在同一个类中：这就是[发散式变化](../发散式变化/)坏味道。
- 一个类需要许多互不相关的依赖，或者它的测试需要许多模拟对象才能检验任何一个方法。
- 好几个团队出于不相关的原因编辑同一个文件，并在合并时发生冲突。
- 你想复用一段目前与基础设施纠缠在一起的逻辑（一个计算、一项校验）。

## 何时不使用

- 拆分会把总是一起变化的东西分开，迫使每一次改动都要触及好几个微小的类：这是用[霰弹式修改](../霰弹式修改/)换取低内聚的消除。
- 这个类已经很小、很易读了；把一个两行的方法提取到它自己的类中，只会增加导航成本，而没有任何收益。
- 你在一个单一概念内部按技术层次进行拆分（一个“getter 类”和一个“setter 类”），这会降低内聚，而不是提高它。
- 代码是一个针对简单用例的、条理清楚的[事务脚本](../事务脚本/)；一个只做一件事的过程是内聚的，即使它触及好几张表。
- 性能攸关的代码，在那里数据局部性比概念上的分离更重要，并且性能分析也证明了这一点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 类很容易命名、理解和评审 | 需要浏览更多的类和文件 |
| 出于一个原因的改动只触及一个地方 | 拆分得太过头会把一个概念分散开来，并增加耦合 |
| 专注的类很容易测试和复用 | 找到正确的接缝需要对领域的理解和反复迭代 |
| 团队在共享代码中冲突更少 | 一个用例可能需要一个协调者，把各个专注的类缝合在一起 |
| 支持低耦合：专注的类需要更少的协作者 | 过度的碎片化会产生难以端到端跟踪的“馄饨代码” |

核心矛盾在于它与低耦合以及信息专家之间。信息专家把行为推向持有数据的类；当那个行为是另一种工作时，内聚就会把它推回去。拆分一个类会提高内聚，但如果拆分贯穿了一个概念的内部，而不是落在概念之间，就可能会增加耦合。目标是内部紧密、彼此之间松散的模块：沿着变化原因不同的地方进行拆分，把一起变化的东西放在一起。

## 实现要点

- **把名字当作一项测试。** 如果你能找到的最好的名字是 `Manager`、`Helper`、`Utils` 或 `Processor`，这个类很可能缺少一个单一的目的。
- **观察字段的使用情况。** 触及互不相交的字段集合的方法，是一次等待发生的拆分。Chidamber 和 Kemerer 提出的 LCOM（Lack of Cohesion in Methods，方法内聚缺乏度）度量把这项检查自动化了，尽管它只是一个粗略的信号，而不是一个目标。
- **用重构手法进行拆分。** [提炼类](../提炼类/)和[搬移函数](../搬移函数/)是机械性的步骤；在测试的保护下进行，一次处理一项职责。
- **内聚适用于每一个尺度。** 函数、类、模块、包和服务都能从中受益。[共同闭包原则](../共同闭包原则/)是包层面的版本：把一起变化的类放在一起。
- **先分离不同种类的工作。** 在大多数代码库中，获得内聚的最快途径是把持久化、格式化和集成代码从领域类中抽出来。
- **对协调者接受中等程度的内聚。** 一个控制器或应用服务协调一个用例的好几个步骤；即使它触及好几个协作者，它也是围绕这个用例保持内聚的。

## 已知应用

- 分层架构把展示、应用、领域和数据访问分离开来，使每一层都有内聚的职责。
- Unix 工具集（`grep`、`sort`、`uniq`、`cut`）是一个众所周知的例子，每个小程序都只做一件事。
- 领域驱动设计的限界上下文在整个模型和团队的层面上应用内聚。

## 相关模式

- [低耦合](../低耦合/)：搭档原则；两者一起描述了良好的模块化结构。
- [信息专家](../信息专家/)：高内聚最常检查和推翻的原则。
- [纯虚构](../纯虚构/)：当信息专家会降低内聚时的常用补救办法，即发明一个专注的类。
- [单一职责原则](../单一职责原则/)：Robert C. Martin 以变化的原因对内聚的重新表述。
- [上帝对象](../上帝对象/)：一个内聚度极低的类的反模式。
- [过大的类](../过大的类/)：最常标志着低内聚的代码坏味道。
- [发散式变化](../发散式变化/)：一个类因为许多不同的原因而变化的坏味道。
- [提炼类](../提炼类/)：通过拆分一个类来提高内聚的重构手法。

## 参考文献与延伸阅读

- Craig Larman，*Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*，第 3 版，Prentice Hall，2004 年。作为 GRASP 评估性原则的高内聚。
- W. P. Stevens、G. J. Myers 和 L. L. Constantine，“Structured Design”，*IBM Systems Journal*，第 13 卷第 2 期，1974 年。与耦合一起引入了内聚。
- Edward Yourdon 和 Larry L. Constantine，*Structured Design: Fundamentals of a Discipline of Computer Program and Systems Design*，Prentice Hall，1979 年。详细讨论了内聚的各个级别。
- Shyam R. Chidamber 和 Chris F. Kemerer，“A Metrics Suite for Object Oriented Design”，*IEEE Transactions on Software Engineering*，第 20 卷第 6 期，1994 年。定义了 LCOM。
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。单一职责原则以及包内聚原则。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。过大的类、发散式变化以及提炼类。<https://martinfowler.com/books/refactoring.html>
- Wikipedia，“Cohesion (computer science)”。<https://en.wikipedia.org/wiki/Cohesion_(computer_science)>
- Wikipedia，“GRASP (object-oriented design)”。<https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
