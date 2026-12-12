---
title: 通用子域
slug: 通用子域
category: domain-driven-design
kind: pattern
summary: 识别出你的业务中处于你这种位置的每一家公司都需要、但没有人在其上竞争的那些部分，并购买、采用或者以最低限度构建它们，而不是用心地为它们建模。
aliases:
  - 通用领域
  - Generic Domain
tags:
  - strategic-design
  - distillation
  - build-versus-buy
  - domain-modeling
related:
  - 核心域
  - 支撑子域
  - 限界上下文
  - 防腐层
  - 上下文映射
  - 遵奉者
  - 按子域分解
  - 适配器模式
---
# 通用子域

## 概要

通用子域是业务问题中真实而必要、但对你来说并不特殊的那一部分：身份验证、开票、电子邮件投递、时区、税费计算、会计分类账。每一家严肃的公司都需要它，而一个好的解决方案已经存在。这个模式说，要显式地识别出这些领域，把它们排除在你的核心模型之外，并以尽可能低的代价获得它们，通常是通过购买或采用一个现有的解决方案，使你最好的人员可以把他们的时间花在[核心域](../核心域/)上。

## 别名

通用领域（generic domain）。Eric Evans 在 *Domain-Driven Design* 中以复数形式写作“Generic Subdomains”，作为一个提炼模式的名称。后来的作者有时把它缩写为“通用领域”，或者干脆称之为“商品化”能力。

## 意图

把系统中内聚的、必要的、但并不与众不同的部分与核心分离开来，使它们不再占用设计上的注意力，并可以由现成的产品、开源库、已发布的模型或者一个薄的内部实现来满足。

## 问题

设想一家为家庭护理护士安排日程的初创公司。它的竞争优势是一个匹配引擎，根据技能、护理的连续性、路途时间和劳动规则把护士与病人配对。那是它赢或输的地方。

十八个月过去了，代码库讲述了一个不同的故事。团队编写了它自己的登录和密码重置流程，带有一个自己开发的多因素方案。它有一个带有重试逻辑的定制短信网关封装、一个手工编写的格式化 PDF 的发票生成器，以及一个每当有客户抱怨时就会有人去更新的内部销售税计算器。其中每一个都是以“这只是几个小时的工作”开始的。现在每一个都有缺陷、值班告警和一个待办列表。最有经验的工程师把她一周的一半时间花在发票生成器上，因为是她写的，而且没有其他人理解它的舍入规则。

与此同时，匹配引擎，也就是这家公司存在的理由，由一位初级开发者在其他任务的间隙中维护着。在任何一天里，都没有人做出过一个糟糕的决定。团队只是从来没有在让业务与众不同的东西与每一个业务都必须做的东西之间划一条线。

## 背景与制约因素

- **注意力是最稀缺的资源。** 深入的[领域建模](https://en.wikipedia.org/wiki/Domain-driven_design)代价高昂。你只能在少数几个地方负担得起它，而不是在所有地方。
- **商品化的问题仍然很难。** 身份验证、税费和日历都充满了边缘情况。“通用”意味着“不与众不同”，而不是“容易”。
- **好的解决方案已经存在。** 供应商和开源项目已经吸收了多年的边缘情况，而你会一次事故一次事故地重新发现它们。
- **外部的解决方案带有它们自己的模型。** 一个计费产品对一个“客户”和一个“订阅”有它自己的理解。采用它意味着要么接受那个模型，要么翻译它。
- **对供应商的依赖是一种代价。** 价格变化、服务中断和弃用现在也成了你的问题。
- **分类会随着时间的推移而变化。** 一个今天是通用的能力明天可能会变成战略性的，反之亦然。

## 解决方案

识别出你的业务的子域，并对每一个进行分类。一个通用子域是一个足够复杂、值得关注，对业务的运作是必要的，并且在本质上与其他公司所需要的东西完全相同的子域。一旦你为它命了名，就以不同于核心的方式对待它：

1. **选择获得它的最廉价的足够好的方式。** Evans 讨论了四种选择：一个现成的解决方案、一个已发布的设计或模型（一个标准，例如 ISO 4217 货币代码，或者一个会计模式）、一个外包的实现，以及一个内部的实现。只有当其他选择确实行不通时才在内部构建。
2. **把它放在它自己的[限界上下文](../限界上下文/)之中。** 让它的概念远离你的核心模型。核心应当谈论“通知病人的监护人”，而不是短信分段的长度。
3. **有意地进行集成。** 在你的[上下文映射](../上下文映射/)中决定关系。面对一个大的供应商，你通常处于下游。要么作为一个[遵奉者](../遵奉者/)采纳它的模型，要么用一个[防腐层](../防腐层/)保护你的核心。
4. **相应地配置人员。** 不要把你最强的领域建模者分配给它。称职的、务实的工程就足够了。

参与者有：

- **核心域**：消费通用能力的、与众不同的能力。
- **通用子域**：商品化的能力，常常由一个产品或库来实现。
- **端口**：一个由核心拥有的、用核心的语言表述的接口。
- **适配器或防腐层**：把端口映射到外部解决方案的模型上的代码。

## 结构

```mermaid
flowchart LR
    subgraph Core["Core domain: nurse matching"]
        M[Matching service]
        P[[PatientNotifier port]]
    end
    subgraph Generic["Generic subdomains"]
        A[Identity provider]
        S[Messaging vendor]
        T[Tax service]
    end
    M --> P
    P -. implemented by .-> AD[Notifier adapter]
    AD --> S
    M -->|token check| A
    M -->|invoice tax lines| T
```

匹配服务拥有一个说着核心语言的小端口。一个适配器通过调用消息服务供应商并把结果翻译回来实现这个端口。身份提供者和税费服务通过同样薄的边界来访问。核心中没有任何东西导入供应商的类型，所以可以在不触及匹配逻辑的情况下替换一个供应商。

## 示例

这家护士排班公司决定病人通知是通用的。它购买了一个消息服务，而不是维护它自己的网关。核心用它自己的术语定义了它需要什么。

```typescript
// Core domain: the port, in the language of care coordination.
export type NotificationOutcome =
  | { kind: "delivered"; reference: string }
  | { kind: "rejected"; reason: "invalid-recipient" | "opted-out" }
  | { kind: "deferred"; retryAfterMs: number };

export interface VisitReminder {
  visitId: string;
  recipientPhone: string; // E.164, for example +14155550123
  patientFirstName: string;
  nurseName: string;
  startsAt: Date;
  timeZone: string;       // IANA zone, for example America/Chicago
}

export interface PatientNotifier {
  remindOfVisit(reminder: VisitReminder): Promise<NotificationOutcome>;
}
```

适配器是唯一知道供应商的地方。供应商的类型和状态码都留在这里。

```typescript
// Generic subdomain boundary: translation to a vendor's model.
interface VendorSendResponse {
  sid: string;
  status: "queued" | "failed";
  errorCode?: number;
}

interface VendorMessagingClient {
  send(params: { to: string; from: string; body: string }): Promise<VendorSendResponse>;
}

class VendorRateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("vendor rate limit");
  }
}

// Vendor-specific codes we care about; everything else is a hard failure.
const INVALID_NUMBER = 21211;
const RECIPIENT_UNSUBSCRIBED = 21610;

export class VendorPatientNotifier implements PatientNotifier {
  constructor(
    private readonly client: VendorMessagingClient,
    private readonly senderNumber: string,
  ) {}

  async remindOfVisit(reminder: VisitReminder): Promise<NotificationOutcome> {
    const when = new Intl.DateTimeFormat("en-US", {
      timeZone: reminder.timeZone,
      weekday: "long",
      hour: "numeric",
      minute: "2-digit",
    }).format(reminder.startsAt);

    const body =
      `Hi ${reminder.patientFirstName}, ${reminder.nurseName} will visit you ${when}. ` +
      "Reply C to confirm.";

    try {
      const response = await this.client.send({
        to: reminder.recipientPhone,
        from: this.senderNumber,
        body,
      });
      if (response.status === "queued") return { kind: "delivered", reference: response.sid };
      if (response.errorCode === INVALID_NUMBER) return { kind: "rejected", reason: "invalid-recipient" };
      if (response.errorCode === RECIPIENT_UNSUBSCRIBED) return { kind: "rejected", reason: "opted-out" };
      throw new Error(`Messaging vendor failed with code ${response.errorCode ?? "unknown"}`);
    } catch (error) {
      if (error instanceof VendorRateLimitError) {
        return { kind: "deferred", retryAfterMs: error.retryAfterSeconds * 1_000 };
      }
      throw error;
    }
  }
}
```

核心使用端口，并专注于它自己的决策，例如当一位监护人已经选择退出时该怎么办。

```typescript
interface ScheduledVisit {
  id: string;
  patient: { firstName: string; contactPhone: string; timeZone: string };
  nurse: { displayName: string };
  startsAt: Date;
}

interface CareTeamAlerts {
  flagUnreachablePatient(visitId: string, reason: string): Promise<void>;
}

export class VisitReminderService {
  constructor(
    private readonly notifier: PatientNotifier,
    private readonly alerts: CareTeamAlerts,
  ) {}

  async sendReminder(visit: ScheduledVisit): Promise<void> {
    const outcome = await this.notifier.remindOfVisit({
      visitId: visit.id,
      recipientPhone: visit.patient.contactPhone,
      patientFirstName: visit.patient.firstName,
      nurseName: visit.nurse.displayName,
      startsAt: visit.startsAt,
      timeZone: visit.patient.timeZone,
    });

    switch (outcome.kind) {
      case "delivered":
        return;
      case "rejected":
        // A care decision, not a messaging one: a human calls the patient.
        await this.alerts.flagUnreachablePatient(visit.id, outcome.reason);
        return;
      case "deferred":
        throw new Error(`Reminder for ${visit.id} deferred by ${outcome.retryAfterMs} ms`);
    }
  }
}
```

注意那些没有被构建的东西：没有用于短信的消息队列，没有运营商路由，没有投递回执数据库。那些都是供应商的问题。这家公司编写了大约 60 行翻译代码，而有趣的规则（把无法联系上的病人升级给一个人来处理）存在于它所属的核心之中。

## 何时使用

- 这项能力是必要的，但客户永远不会因为它而选择你：登录、密码重置、薪资、开票、电子邮件、PDF 渲染、地址验证。
- 一个成熟的产品、库或已发布的标准已经足够好地解决了它，足以满足你的规模。
- 你的团队正在把资深的设计时间花在一项与你的竞争优势毫无关系的能力上。
- 你正在分解一个系统，并需要决定在哪里投资；对子域进行分类是[按子域分解](../按子域分解/)的第一步。
- 法规或标准（税费规则、会计、密码学）让一个自己开发的解决方案充满风险。

## 何时不使用

- 这项“通用的”能力实际上正是你竞争的方式。对于一家支付公司来说，支付处理就是核心。对于一家税务软件公司来说，税费计算就是核心。
- 不存在足够好的解决方案，或者每一个可用的方案都把你的核心模型扭曲得如此严重，以至于翻译的代价比构建还高。那么它很可能是一个[支撑子域](../支撑子域/)，你就简单地构建它。
- 这项能力微不足道（格式化一个日期、一个五行的验证）。为它引入一个供应商或一个单独的上下文增加的开销会多于它消除的开销。
- 你正在做原型，以了解业务究竟是否可行。走最快的路径，等你知道核心是什么之后再进行分类。
- 数据驻留、安全或合同规则禁止使用一个外部提供商，而你无法用自托管的开源方案满足它们。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 为核心域腾出你最好的人员 | 你采纳了别人的模型及其怪癖 |
| 继承了来自一个供应商或社区的多年的边缘情况和修复 | 供应商锁定、价格变化和弃用成了你的风险 |
| 通常比构建交付得更快 | 集成和翻译代码仍然需要编写和测试 |
| 清晰的边界让商品化的概念远离核心模型 | 定制受到限制，而定制的压力可能会悄悄蔓延 |
| 常常比一个自己开发的版本更安全、更合规 | 提供商的一次服务中断现在就是你的一次服务中断 |

核心矛盾在于控制与专注之间。构建让你完全控制一项并不让你与众不同的能力，代价是本可以花在让你与众不同的东西上的注意力。购买让你获得专注，代价是控制。这个模式以专注为优先来解决这个矛盾，而逃生舱口就是边界：因为核心用它自己的语言与一个端口交谈，你可以更换提供商，甚至把这项能力收回内部，而无需重写核心。让那个边界保持诚实，锁定风险就仍然是可控的。

## 实现要点

- **与业务方一起分类，而不是独自分类。** 问一问“客户会因为这一点而选择我们而不是一个竞争对手吗？”产品和业务人员比工程师更能回答这个问题。核心域图把业务差异化与模型复杂度对照绘制，是一个有用的研讨会工具。
- **通用并不等同于不重要。** 一次身份提供者的服务中断会让你的整个业务停摆。以你对待任何关键依赖的同样的用心来选择通用解决方案，并在合适的地方用[超时](../超时/)和[重试](../重试/)包裹远程调用。
- **抵制定制的蔓延。** 一个现成解决方案的价值会随着你添加的每一个分支和插件而下降。如果你不断地进行定制，你可能看到的是一个伪装起来的支撑子域，甚至是核心子域。
- **在边缘进行翻译。** 把供应商的标识符、错误码和枚举保留在适配器之内。对于一个小的表面，一个[适配器模式](../适配器模式/)就足够了；当供应商的模型很大或令人困惑时，一个完整的防腐层才会有回报。
- **测试端口，而不是供应商。** 针对供应商的沙箱为适配器编写契约测试，并在核心测试中使用端口的一个假实现。
- **重新审视分类。** 在战略变化时审查它。一个通用子域可能会变成核心（一个把它的物流变成一个产品的零售商），而一个以前的核心一旦被市场商品化，也可能会变成通用的。

## 已知应用

- 身份：诸如 Keycloak、Auth0、Okta 和 Microsoft Entra ID 之类的产品，让团队可以把身份验证和单点登录视为通用的。
- 支付：Stripe、Adyen 和类似的支付处理商，让大多数商户可以把银行卡处理视为通用的。
- 消息：事务性电子邮件和短信服务（例如 Amazon SES、SendGrid、Twilio）涵盖了投递、退信处理和运营商规则。
- 会计和 ERP：许多公司采用打包的[商用现成](https://en.wikipedia.org/wiki/Commercial_off-the-shelf)会计系统，而不是自己为分类账建模。
- 时区和日历：IANA 时区数据库是一个已发布的模型，几乎每一个系统都采用它，而不是重新发明它。

## 相关模式

- [核心域](../核心域/)：通用子域为了保护它而与之分离的、与众不同的部分。
- [支撑子域](../支撑子域/)：特定于你的业务，但并不与众不同；你会简单地构建它，因为没有人出售它。
- [限界上下文](../限界上下文/)：防止一个通用子域的模型渗入核心的边界。
- [防腐层](../防腐层/)：保护核心免受一个供应商的模型影响的翻译层。
- [遵奉者](../遵奉者/)：当供应商的模型照原样就可以接受时更廉价的替代方案。
- [上下文映射](../上下文映射/)：你记录核心与每一个通用子域之间关系的地方。
- [按子域分解](../按子域分解/)：使用子域分类来塑造服务。
- [适配器模式](../适配器模式/)：在一个供应商 API 之上实现一个核心端口的对象层面的机制。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 15 章“Distillation”。这个模式的出处。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 2 章“Domains, Subdomains, and Bounded Contexts”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon，*Domain-Driven Design Distilled*，Addison-Wesley，2016 年。<https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly，2021 年，第 1 章“Analyzing Business Domains”。<https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft，“Using domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew，“Core Domain Charts”，GitHub。<https://github.com/ddd-crew/core-domain-charts>
- Martin Fowler，“DomainDrivenDesign”，martinfowler.com，2020 年。<https://martinfowler.com/bliki/DomainDrivenDesign.html>
- Wikipedia，“Domain-driven design”。<https://en.wikipedia.org/wiki/Domain-driven_design>
