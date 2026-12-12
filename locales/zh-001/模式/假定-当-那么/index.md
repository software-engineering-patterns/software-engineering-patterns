---
title: 假定-当-那么
slug: 假定-当-那么
category: testing
kind: pattern
summary: 把每一个行为描述为一个由起始上下文、一个事件和预期结果组成的场景，用业务的语言来书写，使同样的句子同时充当需求、对话和测试。
aliases:
  - GWT
  - Gherkin 场景
  - Gherkin scenario
tags:
  - bdd
  - acceptance-testing
  - specification-by-example
  - test-structure
related:
  - 行为驱动开发
  - 准备-执行-断言
  - 四阶段测试
  - 测试驱动开发
  - 剧本模式
  - 页面对象
  - 参数化测试
---
# 假定-当-那么

## 概要

假定-当-那么（GWT）是一个用于书写单个系统行为示例的模板：**假定**某个上下文，**当**一个事件发生时，**那么**应当产生某个结果。它源自[行为驱动开发](../行为驱动开发/)，作为一种表述验收标准的方式，使业务人员可以阅读，而开发者可以把它自动化。这三个子句对应于一个测试的三个部分，所以一个场景可以同时是一项需求、一个对话的起点以及一项可执行的检查。

## 别名

GWT。使用 Cucumber 和类似工具的团队常常只说“一个场景”或“一个 Gherkin 场景”，这个名称来自把这些关键字形式化的 [Gherkin](https://cucumber.io/docs/gherkin/reference/) 语言。

## 意图

把系统的每一条规则捕获为一个具体的示例，用领域词汇来表述，并采用一个固定的结构，把前置条件与触发动作以及可观察的结果分开，使这个示例可以在代码存在之前被讨论，并在之后被自动验证。

## 问题

一家订阅业务要求“按比例计费的升级”。工单上写着：“当一位客户在周期中途升级时，向这位客户收取按比例计算的差额。”一位开发者实现了它。然后争论就开始了。产品部门期望按天按比例计算；开发者按秒计算。财务部门以为降级会发放一笔抵扣；代码什么也没发放。客服想知道当一位客户在周期的最后一天升级时会发生什么。工单没有回答这些问题中的任何一个，因为它是在抽象层面描述规则的，而没有人写下过一个示例。

与此同时，单元测试确实存在，而且它们都通过了。它们被称为 `test_change_plan_2` 和 `handles upgrade`，它们用魔法数字构造订阅，而工程部门之外没有人能读懂它们。所以当产品经理问“如果有人在 11 号升级，我们的收费正确吗？”时，唯一诚实的回答是“让我查一下”。

缺口位于知道规则应当是什么的人与证明规则实际是什么的产物之间。抽象的需求是有歧义的，而技术性的测试对于那些能够消除歧义的人来说是无法阅读的。

## 背景与制约因素

- **示例胜过抽象。** “4 月 11 日从 10 美元升级到 40 美元的费用是 20 美元”解决了一段散文所留下的悬而未决的问题。
- **好几类受众必须阅读同一样东西。** 产品负责人、测试人员和开发者需要一份共享的、无歧义的描述。
- **需求会偏离代码。** 一份在开发之前写成的文档在第一次变更之后就过时了；一个可执行的示例在过时时会失败。
- **测试代码有它自己的结构。** 开发者已经在分离设置、行动和检查；业务措辞应当对应于这种结构，而不是与之对抗。
- **自然语言是松散的。** 自由形式的散文会招致模糊的步骤（“那么它能工作”），这些步骤无法被自动化，或者把好几个行为隐藏在一个步骤中。
- **工具是有代价的。** 测试之上的一个自然语言层增加了必须维护的胶水代码。

## 解决方案

把每一个行为写成一个包含三个子句的场景：

- **假定**（Given）描述上下文：行为发生之前世界的状态。它用过去时或现在时书写（“一位使用基础套餐的客户”、“今天是 4 月 11 日”）。它不描述属于正在讨论的行为一部分的用户动作。
- **当**（When）描述触发这个行为的单个事件或动作（“客户升级到专业套餐”）。
- **那么**（Then）描述业务所关心的可观察结果（“向他们开具 20 美元的发票”、“他们的套餐是专业套餐”）。结果应当是一个用户或另一个系统能够看到的东西，而不是内部字段。

额外的前置条件或结果用**并且**（And）或**但是**（But）串联起来。每一个场景用一个“当”涵盖一个行为。场景上方的一个标题指明它所说明的规则。

参与者有：

- **场景**：假定-当-那么文本，以协作的方式编写，常常是在产品、测试和开发三方之间的一次“三剑客”对话中完成。
- **步骤定义**（或普通的测试代码）：把每一个子句变成对系统的调用的胶水。
- **世界**（或测试上下文）：每个场景的状态，由“假定”步骤构建，由“当”步骤作用，并由“那么”步骤检查。
- **被测系统**：领域代码，通过一个服务 API、一个诸如[页面对象](../页面对象/)之类的 UI 驱动程序，或者一个[剧本模式](../剧本模式/)角色来到达。

你可以在使用或不使用专门工具的情况下使用这个模式。在普通的测试代码中，假定-当-那么就是使用业务名称的[准备-执行-断言](../准备-执行-断言/)。使用诸如 Cucumber、SpecFlow（现为 Reqnroll）或 Behave 之类的工具时，场景存在于一个纯文本的特性文件中，而工具把每一行与一个步骤定义相匹配。

## 结构

```mermaid
flowchart LR
    S["Scenario text: Given / When / Then"] --> G["Given steps build the World"]
    G --> W["When step triggers one behavior"]
    W --> T["Then steps check observable outcomes"]
    T --> R["Pass or fail, reported per scenario"]
```

一个场景从上到下阅读。“假定”步骤让世界处于一个已知的状态，“当”步骤恰好对系统执行一个动作，而“那么”步骤对发生了变化的东西进行断言。报告是按场景给出的，所以一次失败指明的是被打破的规则（“在周期中途升级会按比例计费”），而不是一个函数。

## 示例

一个计费服务更改一位客户的套餐，并为升级收取按比例计算的价格差额。它接受一个时钟和一个发票接收器，使测试可以控制两者。

```typescript
export type PlanId = "basic" | "pro";

export const monthlyPriceCents: Record<PlanId, number> = { basic: 1_000, pro: 4_000 };

export interface Subscription {
  customerId: string;
  plan: PlanId;
  periodStart: Date;
  periodEnd: Date;
}

export interface Invoice {
  customerId: string;
  amountCents: number;
  description: string;
}

export class BillingService {
  constructor(
    private readonly now: () => Date,
    private readonly issueInvoice: (invoice: Invoice) => void,
  ) {}

  changePlan(subscription: Subscription, to: PlanId): Subscription {
    const difference = monthlyPriceCents[to] - monthlyPriceCents[subscription.plan];
    if (difference > 0) {
      const periodMs = subscription.periodEnd.getTime() - subscription.periodStart.getTime();
      const remainingMs = Math.max(0, subscription.periodEnd.getTime() - this.now().getTime());
      const amountCents = Math.round((difference * remainingMs) / periodMs);
      if (amountCents > 0) {
        this.issueInvoice({
          customerId: subscription.customerId,
          amountCents,
          description: `Prorated upgrade from ${subscription.plan} to ${to}`,
        });
      }
    }
    return { ...subscription, plan: to };
  }
}
```

第一种形式完全不需要工具。测试名称和局部辅助函数承载着假定-当-那么的语言，而主体读起来就像场景一样：

```typescript
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BillingService, type Invoice, type PlanId, type Subscription } from "./billing.js";

function givenCustomerOnPlanForApril(plan: PlanId): Subscription {
  return {
    customerId: "cus_42",
    plan,
    periodStart: new Date("2026-04-01T00:00:00Z"),
    periodEnd: new Date("2026-05-01T00:00:00Z"),
  };
}

function billingOn(isoDate: string) {
  const invoices: Invoice[] = [];
  const service = new BillingService(() => new Date(isoDate), (i) => invoices.push(i));
  return { service, invoices };
}

describe("Mid-cycle plan changes", () => {
  it("prorates an upgrade made part way through the period", () => {
    // Given a basic customer for April, and today is April 11
    const subscription = givenCustomerOnPlanForApril("basic");
    const { service, invoices } = billingOn("2026-04-11T00:00:00Z");

    // When they upgrade to pro
    const updated = service.changePlan(subscription, "pro");

    // Then they pay 20 of 30 days of the $30 difference, and are on pro
    assert.deepEqual(invoices.map((i) => i.amountCents), [2_000]);
    assert.equal(updated.plan, "pro");
  });

  it("issues no invoice for a downgrade", () => {
    // Given a pro customer for April, and today is April 11
    const subscription = givenCustomerOnPlanForApril("pro");
    const { service, invoices } = billingOn("2026-04-11T00:00:00Z");

    // When they downgrade to basic
    service.changePlan(subscription, "basic");

    // Then nothing is invoiced
    assert.equal(invoices.length, 0);
  });
});
```

第二种形式把场景放在一个产品负责人可以阅读和编辑的特性文件中。这是 Gherkin：

```gherkin
Feature: Mid-cycle plan changes

  Scenario: Upgrading part way through a period is prorated
    Given a customer on the "basic" plan for April 2026
    And today is "2026-04-11"
    When the customer changes to the "pro" plan
    Then they are invoiced 2000 cents
    And their plan is "pro"

  Scenario: Downgrading is never invoiced
    Given a customer on the "pro" plan for April 2026
    And today is "2026-04-11"
    When the customer changes to the "basic" plan
    Then no invoice is issued
```

步骤定义把每一行绑定到代码上。使用 JavaScript 版的 Cucumber 时，一个自定义的 World 类保存每个场景的状态：

```typescript
import assert from "node:assert/strict";
import { Given, When, Then, World, setWorldConstructor } from "@cucumber/cucumber";
import { BillingService, monthlyPriceCents, type Invoice, type PlanId, type Subscription } from "../../src/billing.js";

class BillingWorld extends World {
  subscription?: Subscription;
  today = new Date();
  invoices: Invoice[] = [];
}
setWorldConstructor(BillingWorld);

function toPlan(name: string): PlanId {
  if (!(name in monthlyPriceCents)) throw new Error(`Unknown plan in scenario: ${name}`);
  return name as PlanId;
}

Given("a customer on the {string} plan for April 2026", function (this: BillingWorld, plan: string) {
  this.subscription = {
    customerId: "cus_42",
    plan: toPlan(plan),
    periodStart: new Date("2026-04-01T00:00:00Z"),
    periodEnd: new Date("2026-05-01T00:00:00Z"),
  };
});

Given("today is {string}", function (this: BillingWorld, isoDate: string) {
  this.today = new Date(`${isoDate}T00:00:00Z`);
});

When("the customer changes to the {string} plan", function (this: BillingWorld, plan: string) {
  if (!this.subscription) throw new Error("No subscription in context; missing a Given step?");
  const service = new BillingService(() => this.today, (i) => this.invoices.push(i));
  this.subscription = service.changePlan(this.subscription, toPlan(plan));
});

Then("they are invoiced {int} cents", function (this: BillingWorld, cents: number) {
  assert.deepEqual(this.invoices.map((i) => i.amountCents), [cents]);
});

Then("their plan is {string}", function (this: BillingWorld, plan: string) {
  assert.equal(this.subscription?.plan, plan);
});

Then("no invoice is issued", function (this: BillingWorld) {
  assert.equal(this.invoices.length, 0);
});
```

步骤定义有意地使用 `function` 而不是箭头函数：Cucumber 把 `this` 绑定到 World，而一个箭头函数是看不到它的。步骤可以在场景之间复用，所以一条新的规则（“在最后一天升级不收任何费用”）常常只是一个新的场景，不需要新的代码。

## 何时使用

- 用户故事的验收标准，在那里产品、测试和开发需要在工作开始之前就具体的示例达成一致。
- 有着许多边界情况的业务规则（定价、计费、资格、排期），它们能从一份带有名称的示例目录中受益。
- 活文档：当你希望规约和回归测试套件是同一个产物时。
- 实践[行为驱动开发](../行为驱动开发/)或实例化需求的团队。
- 普通的单元测试，作为注释或测试名称，当你想要领域措辞而不需要任何工具时。

## 何时不使用

- 对技术性代码（解析器、缓存、数据结构）的低层次单元测试，没有任何业务读者会看到它们。[准备-执行-断言](../准备-执行-断言/)更简短，并且不会损失任何东西。
- 当开发团队之外没有人会阅读或编写特性文件时。这时一个 Gherkin 层要付出胶水代码的代价，却什么也换不来。
- 包含许多动作的长用户旅程。一个场景中有好几个“当”步骤通常意味着有好几个行为；拆分它们，或者用另一种方式测试这个旅程。
- 需要大型数据表或计算得出的输入的场景。代码中的一个[参数化测试](../参数化测试/)，或者一个带有简短 Examples 表的 Scenario Outline，比几十个几乎相同的场景更清晰。
- 作为对话的替代品。在代码完成之后独自坐在桌前编写 Gherkin，产出的是英语写成的测试脚本，而不是共同的理解。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 具体的示例消除了需求中的歧义 | 胶水代码（步骤定义）必须被编写和维护 |
| 非开发者也能阅读，所以他们可以审查和纠正规则 | 自然语言会招致模糊的或 UI 层面的、脆弱的步骤 |
| 场景同时充当回归测试和活文档 | 特性文件和步骤定义可能会演变为第二套更慢的测试套件 |
| 失败按业务规则报告 | 正则表达式或表达式匹配让重构步骤比重构代码更难 |
| 同样的结构在代码中无需任何工具就能工作 | 团队常常采用了工具，却跳过了赋予它价值的协作 |

核心矛盾在于共享语言与工程代价之间。Gherkin 让行为对于不阅读代码的人变得可见，而当业务规则微妙且有争议时，这种可见性价值很高。它的代价是一个开发者必须维护的翻译层。如果场景是与业务方一起编写并由业务方阅读的，就付出这个代价。如果它们是由开发者为开发者编写的，就把假定-当-那么的词汇保留在测试名称和注释中，并跳过工具。

## 实现要点

- **以声明式而不是命令式的方式书写。** “假定一位使用基础套餐的客户”能在一次 UI 重新设计之后存活下来；“假定我点击套餐，并且我点击基础，并且我点击保存”则不能。把 UI 机制保留在步骤定义或一个[页面对象](../页面对象/)之内。
- **每个场景一个“当”。** 如果你需要两个，你可能有两个行为。一个“假定”可以把更早的动作描述为已经完成（“假定这位客户本月已经升级过一次”）。
- **“那么”步骤检查可观察的结果。** 对发票、消息和可见的状态进行断言，而不是对私有字段或业务方从未听说过的数据库列进行断言。
- **让场景保持独立。** 每一个场景通过它的“假定”步骤构建它自己的世界。场景之间的共享状态会导致依赖于顺序的失败；参见[新鲜夹具](../新鲜夹具/)。
- **谨慎地使用 Background。** Gherkin 的 `Background` 会在一个文件中的每一个场景之前运行共同的“假定”步骤。一个长的 Background 会隐藏读者需要的上下文。
- **为小的表格使用 Scenario Outline。** 带有一个 `Examples` 表的 `Scenario Outline` 为每一行运行一个场景；把它用于少量说明性的行，而不是穷尽的数据。
- **让步骤定义保持精简。** 它们应当把措辞翻译为对领域、测试辅助函数或一个[剧本模式](../剧本模式/)层的调用，而不是包含它们自己的逻辑。
- **让它们运行得很快。** 把大多数场景绑定到服务层而不是浏览器上，使它们在几秒钟之内运行完毕，并保留在主构建中。

## 已知应用

- Dan North 在“Introducing BDD”中描述了与 Chris Matts 一起发展出来的假定-当-那么，这篇文章于 2006 年首次发表在 *Better Software* 杂志上。
- Cucumber（Ruby、Java、JavaScript 以及其他语言）定义了带有 `Given`、`When`、`Then`、`And` 和 `But` 关键字的 Gherkin 语言，这些关键字被翻译成了几十种自然语言。
- Python 的 Behave、.NET 的 Reqnroll（SpecFlow 的继任者）以及 PHP 的 Behat 都可以执行 Gherkin 场景。
- RSpec 和 Jest 风格的 `describe`/`it` 块常常在上下文和示例名称中使用假定-当-那么的措辞，而不需要一个 Gherkin 层。

## 相关模式

- [行为驱动开发](../行为驱动开发/)：把假定-当-那么作为它的场景格式引入的实践。
- [准备-执行-断言](../准备-执行-断言/)：面向开发者的等价物；“假定”对应准备，“当”对应执行，“那么”对应断言。
- [四阶段测试](../四阶段测试/)：增加了拆卸阶段的 xUnit 表述，步骤框架通过钩子来提供它。
- [测试驱动开发](../测试驱动开发/)：GWT 场景常常驱动外层循环，而单元测试位于内层循环。
- [剧本模式](../剧本模式/)：一种围绕角色、任务和问题来组织步骤背后代码的方式。
- [页面对象](../页面对象/)：当步骤驱动一个浏览器时，让 UI 细节远离场景。
- [参数化测试](../参数化测试/)：Scenario Outline 在代码层面的对应物。

## 参考文献与延伸阅读

- Dan North，“Introducing BDD”，*Better Software*，2006 年 3 月。<https://dannorth.net/introducing-bdd/>
- Martin Fowler，“GivenWhenThen”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/GivenWhenThen.html>
- Cucumber，“Gherkin Reference”。<https://cucumber.io/docs/gherkin/reference/>
- Gojko Adzic，*Specification by Example: How Successful Teams Deliver the Right Software*，Manning，2011 年。
- Matt Wynne 和 Aslak Hellesøy，*The Cucumber Book: Behaviour-Driven Development for Testers and Developers*，Pragmatic Bookshelf，2012 年。
- John Ferguson Smart，*BDD in Action: Behavior-Driven Development for the Whole Software Lifecycle*，Manning，2014 年。
- Wikipedia，“Behavior-driven development”。<https://en.wikipedia.org/wiki/Behavior-driven_development>
- Wikipedia，“Given-When-Then”。<https://en.wikipedia.org/wiki/Given-When-Then>
