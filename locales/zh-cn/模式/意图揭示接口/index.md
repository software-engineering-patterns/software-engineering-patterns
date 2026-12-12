---
title: 意图揭示接口
slug: 意图揭示接口
category: domain-driven-design
kind: pattern
summary: 按照类、操作和参数在领域中具有的效果和目的为它们命名，而不是按照它们的工作方式，使调用者无需阅读实现就能正确地使用它们。
aliases:
  - 意图揭示接口
  - Intention-Revealing Interfaces
  - Intention-Revealing Selector
tags:
  - supple-design
  - naming
  - api-design
  - domain-modeling
related:
  - 通用语言
  - 神秘命名
  - 改变函数声明
  - 命令查询分离
  - 告诉而非询问
  - 契约式设计
  - 最小惊讶原则
  - 信息隐藏
---
# 意图揭示接口

## 概要

意图揭示接口用领域的词汇描述一个操作实现了什么，以及一个调用者为什么会想要它，同时隐藏它是如何完成的。一位阅读 `subscription.pauseUntil(date)` 的开发者知道将会发生什么；一位阅读 `subscription.update({ status: 2, resumeAt: date, flag: true })` 的开发者则不得不打开这个方法。Eric Evans 在 *Domain-Driven Design* 中把它作为“柔性设计”的第一个模式，因为一个只能通过阅读其源代码来使用的模型并没有尽到它的职责。

## 别名

Intention-Revealing Interfaces（Evans 使用复数形式）。Kent Beck 在 *Smalltalk Best Practice Patterns* 中在单个方法的层面上把同样的思想描述为意图揭示选择器（Intention Revealing Selector）。

## 意图

让客户端开发者仅凭一个领域对象的接口就能理解并正确地使用它，使模型的含义在每一个调用点都是可见的，并且实现可以改变而不会破坏任何人的理解。

## 问题

一个订阅计费服务有一个 `Subscription` 类。三年来，它长出了一个单一的修改方法：

```typescript
subscription.update({
  status: "paused",
  effectiveDate: resumeDate,
  prorate: false,
  keepEntitlements: true,
  skipInvoice: true,
});
```

客户支持想要在一位客户旅行期间把他们的订阅暂停两个月。开发者应该传入哪些标志？`effectiveDate` 指的是暂停开始的时间还是结束的时间？带有 `prorate: true` 的 `status: "paused"` 会发放一笔抵扣吗？`skipInvoice` 是必需的吗，还是它也会抑制取消通知邮件？唯一找到答案的办法是阅读 `update` 的 200 行代码，然后再阅读它调用的发票调度器，因为真正的行为取决于两者。

每一个调用者都要走这一趟。有些人靠猜。一个集成传入了带有 `prorate: true` 的 `status: "canceled"`，本意是退款，结果却创建了一笔抵扣，被应用到了一个已经没有下一张发票的订阅的下一张发票上。代码审查没有发现它，因为这个调用看起来很合理。这个接口暴露的是机制（状态字段和标志），而不是客户和支持人员实际拥有的意图：暂停、恢复、在周期结束时取消、立即取消并退款、更换套餐。

没有意图揭示的名称，[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))就不再有回报。实现在理论上是隐藏的，但每一位开发者仍然必须理解它才能使用这个对象，所以它的全部复杂性泄漏到了每个人的脑子里。

## 背景与制约因素

- **开发者阅读接口的次数远远多于阅读实现。** 一个类的大多数用法发生在调用点，由并非编写它的人使用。
- **名称是最廉价的文档。** 一个好的名称随代码一起传播；注释和维基会逐渐偏离。
- **通用的方法让人感觉很灵活。** 一个带有选项的 `update` 看起来涵盖了每一种情况，而这恰恰是它一种情况也没有揭示的原因。
- **领域专家有精确的词汇。** “暂停”、“在周期结束时取消”和“降级”对计费团队来说意味着不同的东西。代码要么承载这些含义，要么让它们变得模糊。
- **实现细节会变化。** 一次暂停是一个状态标志、一条单独的日程记录还是一个事件，应当可以自由地改变。
- **命名很难。** 找到正确的词需要与领域专家进行对话，而一个具体但错误的名称可能比一个含糊的名称更具误导性。

## 解决方案

用领域的[通用语言](../通用语言/)，按照每一个公共元素（类型、方法、参数、结果）所具有的效果和所服务的目的为它命名。描述“做什么”，永远不要描述“怎么做”。Evans 的指导归结为几个实用的习惯：

- **说明效果，而不是手段。** 用 `cancelAtPeriodEnd()` 而不是 `setStatus(4)`；用 `isOverdue()` 而不是 `checkDateFlag()`。
- **让每一个操作只表达一个意图。** 把一个由标志驱动的方法拆分为每种含义一个操作。一个改变方法所做之事的布尔参数通常意味着两个方法。
- **先写调用，再写代码。** Evans 建议先从客户端的视角为一个新行为编写一个测试，使接口由它将被使用的方式来塑造。
- **完全封装机制。** 如果调用者需要知道算法才能安全地使用一个操作，那么无论命名得多好，这个接口都失败了。
- **也用类型来揭示意图。** 一个类型为 `ResumeDate` 的参数或者一个类型为 `CancellationQuote` 的结果，比 `Date` 和 `number` 说明得更多。

参与者有：

- **领域对象或服务**：其接口正在被设计的元素。
- **客户端开发者**：应当能从调用点理解效果的读者。
- **通用语言**：名称所来自的共享词汇。
- **测试**：从客户端的视角编写、把含义固定下来的可执行示例。

意图揭示接口与其他柔性设计模式一起使用时效果最好。[命令查询分离](../命令查询分离/)，Evans 把它发展为无副作用函数，让哪些调用会改变状态变得一目了然。断言秉承[契约式设计](../契约式设计/)的精神，说明了名称所承诺的后置条件。

## 结构

```mermaid
classDiagram
    class Subscription {
        +pauseUntil(resumeOn, today) void
        +resume() void
        +cancelAtPeriodEnd() void
        +quoteCancellation(policy, today) CancellationQuote
        +cancelNow(policy, today) CancellationQuote
        +changePlan(plan, timing) void
        +isActiveOn(day) boolean
        -state
        -pendingPlan
    }
    class SupportConsole {
        +handlePauseRequest()
    }
    SupportConsole --> Subscription : calls by intention
```

每一个公共操作都对应于一位客户或支持人员想要的一件事。状态表示是私有的。支持控制台从来不需要知道暂停是被实现为一个状态值、一条日程记录还是一张被抑制的发票，因为 `pauseUntil` 承诺了结果。

## 示例

下面是重构之后的订阅。每一个方法命名一个意图，并强制执行它自己的规则。

```typescript
type PlanId = "basic-monthly" | "pro-monthly" | "pro-annual";

type RefundPolicy = "prorated-refund" | "no-refund";
type PlanChangeTiming = "immediately" | "at-next-renewal";

export interface CancellationQuote {
  refundCents: number;
  endsOn: Date;
}

export class SubscriptionRuleViolation extends Error {}

type State =
  | { kind: "active" }
  | { kind: "paused"; resumeOn: Date }
  | { kind: "ending"; endsOn: Date }
  | { kind: "canceled"; endedOn: Date };

const MAX_PAUSE_DAYS = 90;
const DAY_MS = 86_400_000;

export class Subscription {
  private state: State = { kind: "active" };
  private pendingPlan: PlanId | null = null;

  constructor(
    readonly id: string,
    private plan: PlanId,
    private periodStart: Date,
    private periodEnd: Date,
    private readonly paidCents: number,
  ) {}

  pauseUntil(resumeOn: Date, today: Date): void {
    if (this.state.kind !== "active") {
      throw new SubscriptionRuleViolation(`Cannot pause a subscription that is ${this.state.kind}`);
    }
    const days = Math.ceil((resumeOn.getTime() - today.getTime()) / DAY_MS);
    if (days < 1 || days > MAX_PAUSE_DAYS) {
      throw new SubscriptionRuleViolation(`A pause must last 1 to ${MAX_PAUSE_DAYS} days`);
    }
    this.state = { kind: "paused", resumeOn };
  }

  resume(): void {
    if (this.state.kind !== "paused") {
      throw new SubscriptionRuleViolation("Only a paused subscription can be resumed");
    }
    this.state = { kind: "active" };
  }

  cancelAtPeriodEnd(): void {
    if (this.state.kind === "canceled") return; // already done; idempotent by design
    this.state = { kind: "ending", endsOn: this.periodEnd };
  }

  quoteCancellation(policy: RefundPolicy, today: Date): CancellationQuote {
    if (policy === "no-refund") return { refundCents: 0, endsOn: today };
    const total = this.periodEnd.getTime() - this.periodStart.getTime();
    const unused = Math.max(0, this.periodEnd.getTime() - today.getTime());
    return { refundCents: Math.floor((this.paidCents * unused) / total), endsOn: today };
  }

  cancelNow(policy: RefundPolicy, today: Date): CancellationQuote {
    const quote = this.quoteCancellation(policy, today);
    this.state = { kind: "canceled", endedOn: today };
    return quote;
  }

  get currentPlan(): PlanId {
    return this.plan;
  }

  get scheduledPlanChange(): PlanId | null {
    return this.pendingPlan;
  }

  changePlan(plan: PlanId, timing: PlanChangeTiming): void {
    if (this.state.kind === "canceled") {
      throw new SubscriptionRuleViolation("A canceled subscription cannot change plan");
    }
    if (timing === "immediately") {
      this.plan = plan;
      this.pendingPlan = null;
    } else {
      this.pendingPlan = plan;
    }
  }

  isActiveOn(day: Date): boolean {
    switch (this.state.kind) {
      case "active":
        return day < this.periodEnd;
      case "paused":
        return day >= this.state.resumeOn && day < this.periodEnd;
      case "ending":
        return day < this.state.endsOn;
      case "canceled":
        return day < this.state.endedOn;
    }
  }
}
```

现在阅读调用点。它们在没有一个标志的情况下说出了业务想要什么。

```typescript
const today = new Date("2026-12-11");
const subscription = new Subscription(
  "sub_1042",
  "pro-monthly",
  new Date("2026-12-01"),
  new Date("2027-01-01"),
  2_900,
);

// Support: "pause my plan while I travel"
subscription.pauseUntil(new Date("2027-02-01"), today);

// Customer portal: show the refund before they confirm
const quote = subscription.quoteCancellation("prorated-refund", today);
console.log(`You would get ${(quote.refundCents / 100).toFixed(2)} back`);

// Sales: "upgrade them, but bill the new price from next renewal"
subscription.changePlan("pro-annual", "at-next-renewal");
```

有几个细节让这个模式超越了方法名称。`RefundPolicy` 和 `PlanChangeTiming` 是字符串字面量类型，所以读者看到的是 `"at-next-renewal"` 而不是 `true`。`quoteCancellation` 是一个没有副作用的查询，所以门户可以在 `cancelNow` 提交之前自由地调用它。而内部的 `State` 联合类型是私有的：如果计费以后把暂停移到一张单独的日程表中，没有任何调用者需要改变。

## 何时使用

- 你正在设计一个其他开发者将会调用的领域对象、服务或模块的公共表面。
- 调用者经常阅读一个实现来学习如何使用它，或者询问作者该传入哪些标志。
- 一个方法接受在不同的业务操作之间切换的布尔值、枚举或选项包。
- 领域专家使用代码没有反映出来的精确词汇，所以对话需要翻译。
- 你正在审查代码，而调用点讲述的并不是一个领域专家能认出来的故事。
- 一个缺陷来自一个看起来很合理、但含义与调用者的意图不同的调用。

## 何时不使用

- 对于一个模块内部深处的私有辅助函数，清晰性仍然很重要，但重命名的代价很低，而一套完整的领域词汇有些小题大做。
- 当领域词汇仍未确定时。挑选临时的名称，但不要花好几天去打磨一个其概念下个迭代就会改变的 API；等语言稳定下来再重新审视。
- 对于其目的确实是机械性的通用基础设施 API（`putObject`、`readBytes`）。机制就是它们的意图。
- 当拆分一个灵活的操作会产生几十个没有领域含义、几乎完全相同的方法时。有些选项包（例如搜索过滤条件）是诚实的参数，而不是隐藏的意图。
- 作为修正一个错误模型的替代品。如果对象实际上无法正确地表示一次暂停，那么把 `update` 重命名为 `pauseUntil` 也无济于事。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 调用点读起来就像领域陈述，易于审查 | 找到好的名称需要时间以及与专家的对话 |
| 调用者不需要理解实现 | 更多、更窄的方法扩大了公共表面 |
| 实现可以在稳定的意图之后自由地改变 | 重命名公共操作会波及调用者和其他团队 |
| 误用变得更难，因为每一个操作都强制执行它自己的规则 | 一个具体但错误的名称可能比一个含糊的名称更具误导性 |
| 接口同时充当了模型的活文档 | 需要纪律才能在领域演进时保持名称同步 |

核心矛盾在于通用性与含义之间。一个通用的接口（一个带有选项的 `update`）很小，并且看起来预见了每一种需求，但它把理解的负担推给了每一个调用者。一个有含义的接口（每个意图一个方法）对它的设计者要求更多，并且有更多的入口点，但每一个都是显而易见的。在领域代码中，优先选择含义：领域是以意图的方式变化的（“我们现在允许最长 90 天的暂停”），所以一个以同样方式组织的接口会在同样的地方变化。把通用的、以机制为形态的接口留给基础设施，在那里机制就是目的。

## 实现要点

- **先写客户端。** 在编写方法体之前，先勾勒出调用点或一个测试。如果调用点需要一个注释来解释它，那么这个名称就还没有完成。
- **趁着还可以的时候自由地重构名称。** 在一个代码库之内，借助现代工具，[改变函数声明](../改变函数声明/)的代价很低。跨越服务边界时，为 API 设定版本，并在一段时间内把旧名称保留为一个已弃用的别名。
- **留意标志参数。** 一个选择行为的布尔值是一个拆分方法的强烈信号。当变体确实是参数时，字面量联合类型是一个很好的退路。
- **把查询与命令分开。** 用问题或名词为查询命名（`isActiveOn`、`quoteCancellation`），用动词为命令命名（`cancelNow`）。这样读者就知道什么可以安全地调用两次。
- **为结果命名，而不仅仅是方法。** 诸如 `CancellationQuote` 之类的返回类型比元组或裸数字更能揭示意图。
- **不要过头到写成散文。** `cancelSubscriptionImmediatelyAndRefundUnusedDays` 是一个被拼写成算法的意图。简短的、在领域上准确的词才是赢家。
- **与相邻的模式区分开来。** [通用语言](../通用语言/)是共享的词汇；这个模式是在接口处使用它的纪律。[神秘命名](../神秘命名/)是这个模式所防止的代码坏味道。[告诉而非询问](../告诉而非询问/)塑造了存在“哪些”操作；这个模式塑造了它们“如何被命名”。一个[流式接口](../流式接口/)是一种链式调用的风格，它可能揭示意图，也可能不揭示。

## 已知应用

- Kent Beck 的 Smalltalk 模式，也就是 Evans 汲取这个思想的来源，塑造了整个 Smalltalk 类库以及后来的面向对象实践中的命名约定。
- Java 的 `java.time` API（JSR 310）偏爱诸如 `plusDays`、`withDayOfMonth` 和 `isBefore` 之类的意图揭示操作，而不是旧的 `Calendar` 类那种可变的、设置字段的风格。
- 支付提供商的 API 通常为捕获、退款和取消一笔支付暴露不同的操作，而不是一个带有状态字段的单一更新端点。

## 相关模式

- [通用语言](../通用语言/)：提供意图揭示接口所使用的词汇。
- [神秘命名](../神秘命名/)：隐藏意图的名称这种代码坏味道。
- [改变函数声明](../改变函数声明/)：朝着一个操作的意图重命名并重塑它的重构。
- [命令查询分离](../命令查询分离/)：让哪些操作会改变状态变得可见，是一个相伴的柔性设计原则。
- [告诉而非询问](../告诉而非询问/)：把行为移入对象，使得有一个意图可以命名。
- [契约式设计](../契约式设计/)：说明一个意图揭示的名称所承诺的前置条件和后置条件。
- [最小惊讶原则](../最小惊讶原则/)：一个接口的行为应当如其名称所暗示的那样这一更广泛的原则。
- [信息隐藏](../信息隐藏/)：隐藏机制，使得只有意图是可见的。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 10 章“Supple Design”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Kent Beck，*Smalltalk Best Practice Patterns*，Prentice Hall，1997 年。
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”，以及 Change Function Declaration 的目录条目。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 2 章“Meaningful Names”。
- Martin Fowler，“FunctionLength”，martinfowler.com，2016 年，关于把意图与实现分离开来。<https://martinfowler.com/bliki/FunctionLength.html>
- Wikipedia，“Self-documenting code”。<https://en.wikipedia.org/wiki/Self-documenting_code>
