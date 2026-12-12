---
title: 供应商锁定
slug: 供应商锁定
category: anti-patterns
kind: anti-pattern
summary: 一个系统如此直接地依赖于某一家供应商的专有产品，以至于供应商的路线图、定价和缺陷都变成了你的架构，而离开的成本高于留下。
aliases:
  - 供应商锁定
  - 依赖产品的架构
  - 专有锁定
  - 平台锁定
  - Product-Dependent Architecture
  - Proprietary lock-in
  - Platform lock-in
tags:
  - architecture
  - dependencies
  - portability
  - risk-management
related:
  - 适配器模式
  - 防腐层
  - 六边形架构
  - 依赖倒置原则
  - 烟囱系统
  - 金锤子
  - 船锚
  - 绞杀者无花果应用
---
# 供应商锁定

## 概要

当你的系统如此直接地构建在一家供应商的产品之上、以至于切换的成本高得令人望而却步时，就发生了[供应商锁定](https://en.wikipedia.org/wiki/Vendor_lock-in)。供应商的数据格式、标识符、错误代码和怪癖散布在你的领域代码之中；你的数据只能以一种别人都读不了的形式导出；而你团队的技能被绑定在一个产品上。从那以后，供应商的定价变化、发布时间表和弃用计划就决定了你的优先级。

使用一个供应商的产品并不是反模式。每一个系统都依赖于某家的数据库、云、支付处理商或运行时。反模式在于*在没有隔离、也没有作出有意识的决定的情况下*依赖于它，于是耦合是无边界的，而退出成本在你需要离开的那一天之前都是未知的。

## 别名

Brown、Malveau、McCormick 和 Mowbray 在 *AntiPatterns*（1998 年）中以供应商锁定（Vendor Lock-In）之名对它进行了编目，并把“依赖产品的架构”（Product-Dependent Architecture）列为它的替代名称之一。经济学家把同样的效应描述为[转换壁垒](https://en.wikipedia.org/wiki/Switching_barriers)。在关于云的讨论中，你会听到“平台锁定”（platform lock-in）或“专有锁定”（proprietary lock-in）。Gregor Hohpe 的文章“Don't get locked up into avoiding lock-in”指出，锁定除了供应商之外还有好几个维度：其中包括产品锁定、版本锁定、架构锁定、技能锁定和法律锁定。

## 症状

- **你的领域模型中有供应商的类型。** 你的 `Order` 存储着一个供应商的扣款对象、状态枚举或标识符格式，而业务逻辑根据供应商特有的值进行分支。
- **SDK 调用散布在各处。** 搜索供应商的包名，会在不相关的模块之中找到数百处导入，而不是一个包装它们的模块。
- **没有后备方案的供应商特有功能。** 核心流程依赖于一个专有的查询扩展、一个供应商独有的消息头，或者一个在别处没有对等物的托管服务，而没有人写下这是一个选择。
- **对路线图的焦虑。** 团队推迟功能，等待供应商发布某样东西，或者在供应商弃用一个 API 版本时手忙脚乱。
- **升级就是项目。** 迁移到供应商的下一个主版本会触及整个代码库。Brown 等人把这描述为一个关键症状：产品的升级周期驱动着你的维护工作。
- **你无法取出的数据。** 导出是不完整的、专有的或受速率限制的，所以即使是估算一次迁移也很困难。[数据可携带性](https://en.wikipedia.org/wiki/Data_portability)从未被测试过。
- **定价变化引发紧急状况。** 一次许可证或使用价格的变化会引发高管会议，因为没有可信的替代方案。
- **测试需要真实的供应商。** 如果没有对供应商沙箱的网络访问，你就无法运行测试套件，因为没有一个可以替换为假实现的接缝。

## 成因

- **早期的速度。** 供应商的 SDK 是最快的发布途径，而包装它感觉像是过早的抽象。一开始这常常是正确的选择；问题在于从不重新审视它。
- **由销售驱动的架构。** 一个产品是因为它的营销承诺而被选中的，它的专有功能被采用是因为它们被演示过，而不是因为它们被需要。
- **相信产品就是架构。** Brown 等人强调了这个成因：团队让一个商业产品来定义系统的结构，而不是设计一个使用这个产品的架构。
- **没有人拥有边界。** 没有人负责决定哪些供应商功能可以直接使用，而哪些必须通过一个抽象。
- **专有扩展很方便。** 供应商通过在[开放标准](https://en.wikipedia.org/wiki/Open_standard)之外添加功能来竞争。每一个功能都很小、很有用，又是另一缕耦合。
- **技能的集中。** 团队成为一个平台的专家，按照它进行招聘，并且自然而然地首先去用它，锁定就是这样与[金锤子](../金锤子/)携起手来的。

## 后果

- **丧失议价能力。** 当切换不可能时，供应商就会决定价格。这正是锁定对于供应商而言的经济意义。
- **你的发布时间表跟随着他们的时间表。** 弃用、强制升级和生命周期终止日期都会成为计划外的工作。
- **你无法修复的缺陷。** 供应商产品中的一个缺陷阻碍了你，而唯一的补救措施是一个支持工单。
- **业务风险的集中。** 如果供应商被收购、改变战略、遭遇故障或者倒闭，你的系统就有了一个不在你控制之下的[单点故障](https://en.wikipedia.org/wiki/Single_point_of_failure)。
- **更难测试。** 没有接缝，测试就会缓慢、不稳定，并依赖于供应商的沙箱。
- **架构的扭曲。** 功能是围绕着产品能做什么而不是用户需要什么来设计的，而被放弃的产品会作为一个[船锚](../船锚/)残留下来，因为移除它们的代价太高了。

## 示例

一个订阅业务直接集成了一个支付处理商的 SDK。下面的 SDK 是任何一个真实处理商的客户端库的替身。

```typescript
// A vendor SDK, as it appears to application code.
import { PayCoClient, PayCoCharge, PayCoError } from "@payco/sdk";

const payco = new PayCoClient({ apiKey: process.env.PAYCO_KEY ?? "" });

export interface Subscription {
  id: string;
  customerId: string;
  paycoCustomerId: string;        // vendor identifier in the domain
  lastCharge?: PayCoCharge;       // vendor object persisted as-is
  status: "active" | "past_due" | "canceled";
}

export async function renew(sub: Subscription, amountCents: number): Promise<Subscription> {
  try {
    const charge = await payco.charges.create({
      customer: sub.paycoCustomerId,
      amount: amountCents,
      currency: "usd",
      capture_method: "automatic",
      metadata: { subscription_id: sub.id },
    });
    // Business rules depend on vendor status strings.
    const status = charge.status === "succeeded" ? "active" : "past_due";
    return { ...sub, lastCharge: charge, status };
  } catch (err) {
    if (err instanceof PayCoError && err.code === "card_declined") {
      return { ...sub, status: "past_due" };
    }
    throw err;
  }
}

// Elsewhere: a revenue report reads vendor fields directly.
export function revenueFor(subs: Subscription[]): number {
  return subs.reduce((sum, s) => sum + (s.lastCharge?.amount_captured ?? 0), 0);
}
```

把这乘以四十个文件。现在考虑一下，当业务部门想要为欧洲顾客引入第二家处理商，或者供应商在一个新的 API 版本中改变了 `status` 的值，或者财务部门想要比较各家提供商的费用时，会发生什么。每一个这样的文件都要修改。你的数据库中保存着序列化的 `PayCoCharge` 对象，而你无法控制它们的形态。你的测试需要供应商的沙箱。离开不是一个任何人能够迅速作出的决定，而这恰恰就是问题所在。

## 重构后的方案

Brown 等人开出的处方是一个隔离层：你的代码中的一个边界，它把产品隐藏在你所定义的接口之后，使系统的其余部分依赖于你的抽象，而只有一个模块依赖于供应商。如今，你会把它称为[六边形架构](../六边形架构/)中的一个端口和一个[适配器模式](../适配器模式/)，或者当供应商的模型丰富到足以泄漏概念时，称为一个[防腐层](../防腐层/)。这是应用于一家供应商的[依赖倒置原则](../依赖倒置原则/)。

```typescript
// The port: your vocabulary, not the vendor's.
export type ChargeOutcome =
  | { kind: "paid"; providerRef: string; amountCents: number; feeCents: number }
  | { kind: "declined"; reason: "insufficient_funds" | "expired_card" | "other" }
  | { kind: "retryable_error"; message: string };

export interface PaymentGateway {
  readonly provider: string;
  charge(req: { accountRef: string; amountCents: number; currency: "USD" | "EUR"; idempotencyKey: string }): Promise<ChargeOutcome>;
}

// Domain code speaks only the port.
export interface Subscription {
  id: string;
  customerId: string;
  paymentAccount: { provider: string; ref: string };
  status: "active" | "past_due" | "canceled";
}

export interface Payment { subscriptionId: string; provider: string; providerRef: string; amountCents: number; feeCents: number }

export class RenewalService {
  constructor(
    private readonly gateways: ReadonlyMap<string, PaymentGateway>,
    private readonly recordPayment: (p: Payment) => Promise<void>,
  ) {}

  async renew(sub: Subscription, amountCents: number, period: string): Promise<Subscription> {
    const gateway = this.gateways.get(sub.paymentAccount.provider);
    if (!gateway) throw new Error(`No gateway for ${sub.paymentAccount.provider}`);

    const outcome = await gateway.charge({
      accountRef: sub.paymentAccount.ref,
      amountCents,
      currency: "USD",
      idempotencyKey: `${sub.id}:${period}`,
    });

    switch (outcome.kind) {
      case "paid":
        await this.recordPayment({ subscriptionId: sub.id, provider: gateway.provider, providerRef: outcome.providerRef, amountCents: outcome.amountCents, feeCents: outcome.feeCents });
        return { ...sub, status: "active" };
      case "declined":
        return { ...sub, status: "past_due" };
      case "retryable_error":
        throw new Error(`Payment provider unavailable: ${outcome.message}`);
    }
  }
}

// payco-gateway.ts: the only file that imports the vendor SDK.
import { PayCoClient, PayCoError } from "@payco/sdk";

export class PayCoGateway implements PaymentGateway {
  readonly provider = "payco";
  constructor(private readonly client: PayCoClient) {}

  async charge(req: Parameters<PaymentGateway["charge"]>[0]): Promise<ChargeOutcome> {
    try {
      const c = await this.client.charges.create(
        { customer: req.accountRef, amount: req.amountCents, currency: req.currency.toLowerCase(), capture_method: "automatic" },
        { idempotencyKey: req.idempotencyKey },
      );
      return c.status === "succeeded"
        ? { kind: "paid", providerRef: c.id, amountCents: c.amount_captured, feeCents: c.fee ?? 0 }
        : { kind: "retryable_error", message: `Unexpected status ${c.status}` };
    } catch (err) {
      if (err instanceof PayCoError) {
        if (err.code === "card_declined") return { kind: "declined", reason: "other" };
        if (err.code === "expired_card") return { kind: "declined", reason: "expired_card" };
        if (err.code === "insufficient_funds") return { kind: "declined", reason: "insufficient_funds" };
        if (err.retryable) return { kind: "retryable_error", message: err.message };
      }
      throw err;
    }
  }
}

// A fake for tests and local development, written against the same port.
export class FakeGateway implements PaymentGateway {
  readonly provider = "fake";
  constructor(private readonly declineAccounts = new Set<string>()) {}
  async charge(req: Parameters<PaymentGateway["charge"]>[0]): Promise<ChargeOutcome> {
    return this.declineAccounts.has(req.accountRef)
      ? { kind: "declined", reason: "insufficient_funds" }
      : { kind: "paid", providerRef: `fake_${req.idempotencyKey}`, amountCents: req.amountCents, feeCents: 0 };
  }
}

// Usage
const service = new RenewalService(
  new Map<string, PaymentGateway>([["fake", new FakeGateway(new Set(["acct_broke"]))]]),
  async (p) => console.log("recorded", p),
);
await service.renew({ id: "sub_1", customerId: "cus_1", paymentAccount: { provider: "fake", ref: "acct_ok" }, status: "active" }, 2_900, "2026-12");
```

供应商现在只出现在一个文件中。领域存储的是你自己的支付记录，带有一个提供商名称和引用，而不是供应商的对象。第二家提供商就是第二个适配器。一个共享的契约测试套件，针对 `FakeGateway` 以及在各自沙箱中的每一个真实适配器运行，让它们保持诚实。

隔离层是几种工具之一。其他的工具同样重要：

- **在存在开放标准和可移植格式的地方优先使用它们**：用 SQL 而不是一种专有的查询语言，用 [OpenTelemetry](https://en.wikipedia.org/wiki/OpenTelemetry) 进行埋点，使用遵循开放容器倡议（Open Container Initiative）规范的容器镜像。
- **拥有你的数据。** 以一种你能控制的格式保留一份对业务至关重要的数据的副本，并测试导出确实能够工作。
- **写下这个决定。** 在一份[架构决策记录](../架构决策记录/)中记录你选择直接使用哪些专有功能、为什么，以及离开将会付出什么代价。
- **为退出定价。** Hohpe 的论点是，避免锁定本身就是昂贵的。把可移植性当作一项你购买的期权：在切换是有可能的、而被困住的代价很高的地方为它付费，而在托管服务的价值高于灵活性的地方有意识地接受锁定。

不要矫枉过正。一个把每一家提供商都降低到最小公分母、由你的团队构建和维护的“云无关”抽象，其成本可能高于你曾经进行过的任何一次迁移，而且它是一个随时可能发生的[内部平台效应](../内部平台效应/)。

## 何时使用

接受与一家供应商的深度耦合，可以是一个合理的、有意为之的选择：

- **供应商的能力就是你的竞争优势。** 一个为你省下一整个专家团队的托管数据库或机器学习服务，是值得这份耦合的，只要你是在知情的情况下作出这个决定的。
- **早期阶段的产品。** 当问题在于是否有人想要这个产品时，速度胜过可移植性。计划在产品存活下来之后重新审视。
- **无论如何切换都不太可能。** 如果监管、合同或商业模式会把你与一家提供商绑定好几年，抽象只会增加成本。
- **抽象会是虚假的。** 如果没有第二家提供商具有对等的语义，那么一个假装并非如此的接口只会带来虚假的安慰。诚实地耦合，并把它记录下来。

## 何时不使用

- **核心领域逻辑。** 业务规则永远不应当依赖于一家供应商的类型或状态代码；即使你一直使用同一家供应商，也要隔离它们。
- **有许多提供商的商品化能力。** 支付、电子邮件投递、对象存储和 SMS（短消息服务）都有竞争激烈的市场。一个单薄的端口能保持你的议价能力。
- **必须比供应商存续得更久的数据。** 顾客记录、财务历史和审计跟踪需要一条你测试过的退出路径。
- **当一家供应商的定价或生存能力不确定时。** 把风险集中在一家你无法替换的供应商身上，是一个业务决定，而不是一条技术捷径。
- **当测试依赖于供应商的网络时。** 仅凭这一点就足以证明需要一个接缝。

## 相关模式

- [适配器模式](../适配器模式/)：用于把供应商包装在你的接口之后的结构型模式。
- [防腐层](../防腐层/)：当供应商的模型会把概念泄漏到你的模型中时，一个更丰富的隔离层。
- [六边形架构](../六边形架构/)：作为一种整体风格的端口和适配器，它让每一个外部依赖都可以替换。
- [依赖倒置原则](../依赖倒置原则/)：依赖于你的抽象而不是供应商的实现背后的原则。
- [烟囱系统](../烟囱系统/)：针对专有接口的临时集成，是陷入锁定的一条常见途径。
- [金锤子](../金锤子/)：一个对某个产品很熟悉的团队把它应用于所有地方，加深了锁定。
- [船锚](../船锚/)：一个购买来的产品，不再发挥应有的作用，却因为纠缠得太深而无法移除。
- [绞杀者无花果应用](../绞杀者无花果应用/)：一旦你有了一个隔离层，从一个产品迁移出去的增量方式。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. "Skip" McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。供应商锁定的原始条目及其隔离层解决方案。
- Gregor Hohpe，“Don't get locked up into avoiding lock-in”，martinfowler.com，2019 年。<https://martinfowler.com/articles/oss-lockin.html>
- Gregor Hohpe，*The Software Architect Elevator*，O'Reilly Media，2020 年。讨论了期权思维以及避免锁定的成本。
- Alistair Cockburn，“Hexagonal Architecture”。<https://alistair.cockburn.us/hexagonal-architecture/>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。防腐层模式。
- Microsoft，“Anti-corruption Layer pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Neal Ford、Rebecca Parsons 和 Patrick Kua，*Building Evolutionary Architectures*，O'Reilly Media，2017 年。能够变化的架构，包括针对依赖规则的适应度函数。
- Carl Shapiro 和 Hal R. Varian，*Information Rules: A Strategic Guide to the Network Economy*，Harvard Business School Press，1999 年。转换成本和锁定的经济学。
- Wikipedia，“Vendor lock-in”。<https://en.wikipedia.org/wiki/Vendor_lock-in>
