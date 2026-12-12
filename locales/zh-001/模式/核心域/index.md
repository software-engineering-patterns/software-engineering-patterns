---
title: 核心域
slug: 核心域
category: domain-driven-design
kind: pattern
summary: 识别出给予业务竞争优势的那部分领域，并把你最好的人员、最深入的建模和最仔细的设计集中在那里。
aliases:
  - 核心子域
  - Core Subdomain
tags:
  - domain-driven-design
  - strategic-design
  - distillation
  - prioritization
related:
  - 通用子域
  - 支撑子域
  - 限界上下文
  - 通用语言
  - 领域模型
  - 上下文映射
  - 按子域分解
  - 非我发明
---
# 核心域

## 概要

核心域是你的业务领域中让业务与众不同的那一部分：客户之所以选择你、而竞争对手无法轻易复制的那种能力。领域驱动设计要求你找到它、为它命名，并在它上面投入不成比例的精力，同时把其他的一切都视为支撑性的或通用的，并以合理的最低代价来解决它们。Evans 把它作为“提炼”的中心来介绍，提炼即在一个大型模型中把本质的东西与偶然的东西分离开来的工作。

## 别名

核心子域（core subdomain），这个术语用于 Vernon 和 Khononov 的书中，以及许多当前的 DDD 著作中，用于把问题空间（子域）与解决方案空间（限界上下文）区分开来。

## 意图

把稀缺的设计人才和精力集中在系统中卓越能创造最大业务价值的那部分上，并避免把那些精力花在任何称职的现成解决方案都能提供的能力上。

## 问题

一家货运经纪初创公司把需要运输货物的托运人与有空闲运力的独立卡车司机联系起来。它的创始人相信它的优势在于定价：根据线路历史、季节性以及类似货物被承运的速度，给托运人一个既能赢得这批货物、又能在支付承运人之后仍留有利润的报价。

十八个月过去了，这个由十二人组成的工程团队已经构建了很多东西。他们编写了自己的、带有密码规则和多因素登录的用户身份验证。他们构建了一个带有 PDF 生成和催款邮件的开票引擎。他们构建了一个用于提单的文档扫描器、一个供调度员使用的聊天系统，以及一个带有保险凭证检查的承运人入驻工作流。每一个都构建得很好。

与此同时，定价只是一个被移植到一个函数中的电子表格公式，带有一张硬编码的加价表。最资深的工程师们在聊天系统上工作，因为它在技术上很有趣。当一个竞争对手推出了更聪明的定价时，这家初创公司失去了它过去常常赢得的线路，而它没有一个足够丰富的模型来快速做出反应。

任何一个单独的决策都没有出错。团队只是从来没有问过，业务的生死存亡取决于系统的哪一部分，所以精力流向了任何紧急的或有趣的东西。

## 背景与制约因素

- **精力是有限的。** 每一个系统的组成部分都比任何团队能够做到卓越的部分要多。关于在哪里投资的选择总会发生，无论是否有人有意地做出这些选择。
- **并非所有的部分都是平等的。** 有些能力让业务与众不同；大多数能力是必要的，但很普通。
- **有趣并不等同于有价值。** 开发者倾向于被技术上有挑战性的问题所吸引，而这些问题常常是通用的基础设施。
- **通用的问题有现成的解决方案。** 身份验证、开票、电子邮件投递和文档存储都是已经被解决了的问题，有着成熟的产品和服务。
- **核心常常是最难建模的。** 它是领域知识深厚、隐性并且不断变化的地方，这让它很难也很慢才能做对。
- **战略会变化。** 今天的核心明天可能会变成商品化的东西，而新的核心领域会出现。

## 解决方案

提炼模型。与业务方一起弄清楚领域的哪一部分是核心，并让那一部分易于与大量的支撑性模型和代码区分开来。让核心保持小巧，并把你最有能力的人放在它上面。在那里投入精力，找到一个深刻的模型，以及一个足够灵活、能跟上业务的设计。其他地方的每一项投资都应当以它如何服务于核心来证明其合理性。

在实践中，这意味着把子域分为三类：

- **核心域**：与众不同的、复杂的、不断变化的。用你最强的人员和一个丰富的[领域模型](../领域模型/)在内部构建它。
- **[支撑子域](../支撑子域/)**：特定于你的业务，但不是优势的来源。简单地构建它们，或者外包它们；一个[事务脚本](../事务脚本/)或者一个 CRUD 应用程序常常就足够了。
- **[通用子域](../通用子域/)**：每一个业务都有的问题。购买、订阅或者采用开源方案。

参与者有：

- **核心域**以及实现它的限界上下文（一个或多个）。
- **领域专家**，他们拥有核心模型必须捕获的深厚的、常常是隐性的知识。
- **最强的开发者**，被有意地分配到那里，并留在那里足够长的时间以积累深度。
- **一份领域愿景声明**：用 Evans 的术语来说，是一份描述核心域及其价值的简短文档，使每个人都对它是什么达成一致。
- **支撑子域和通用子域**，被有意地保持得更简单，并通过清晰的边界与核心连接起来。

Evans 的提炼技术有助于让核心变得可见：一份描述它的领域愿景声明，一个在文档中标记它的突出核心，从中分解出来的内聚机制和通用子域，以及当核心概念与支撑性概念纠缠在一起时的一个隔离的核心。

## 结构

```mermaid
flowchart TB
    subgraph Core["Core domain: lane pricing"]
        Pricing["Rich domain model<br/>LaneQuote, MarketSignal, MarginPolicy"]
    end
    subgraph Supporting["Supporting subdomains"]
        Onboarding["Carrier onboarding<br/>(simple CRUD)"]
        Tracking["Load tracking"]
    end
    subgraph Generic["Generic subdomains"]
        Auth["Identity provider<br/>(bought)"]
        Billing["Invoicing service<br/>(bought)"]
        Email["Email delivery<br/>(bought)"]
    end
    Pricing --> Tracking
    Onboarding --> Pricing
    Pricing --> Billing
    Onboarding --> Auth
    Tracking --> Email
```

核心位于中心，被精心地在内部构建。支撑子域被简单地构建，因为它们必须适合业务，但并不让业务与众不同。通用子域被购买，并通过薄的适配器或一个[防腐层](../防腐层/)进行集成。在一个[上下文映射](../上下文映射/)上，你可以用颜色或标签展示同样的分类，这让关于人员配置和投资的讨论变得具体。

## 示例

这家经纪公司把定价重建为一个丰富的模型，带有领域专家所使用的显式概念：线路、市场信号、一个为报价设定下限的目标利润率，以及对每一个价格的解释，使经纪人可以信任它。通用的关注点（通过电子邮件发送报价）保留在一个薄的端口之后。

```typescript
// ----- Core domain: lane pricing. Rich, explicit, tested in depth. -----
export type Equipment = "dry_van" | "reefer" | "flatbed";

export class Lane {
  constructor(readonly originZip3: string, readonly destinationZip3: string, readonly equipment: Equipment) {
    if (!/^\d{3}$/.test(originZip3) || !/^\d{3}$/.test(destinationZip3)) throw new Error("Lanes use 3-digit ZIP prefixes");
  }
  get key(): string {
    return `${this.originZip3}>${this.destinationZip3}:${this.equipment}`;
  }
}

export interface MarketSignal {
  medianCarrierRatePerMile: number; // what carriers accepted on this lane recently
  loadToTruckRatio: number;         // above 1 means more loads than trucks
  hoursToCoverP50: number;          // how long similar loads took to find a carrier
}

export interface MarginPolicy {
  targetMargin: number; // 0.15 means 15% over expected carrier cost
  floorMargin: number;  // never quote below this
}

export interface QuoteLine { label: string; amountCents: number }

export class LaneQuote {
  private constructor(
    readonly lane: Lane,
    readonly miles: number,
    readonly expectedCarrierCostCents: number,
    readonly shipperPriceCents: number,
    readonly explanation: readonly QuoteLine[],
  ) {}

  get marginCents(): number {
    return this.shipperPriceCents - this.expectedCarrierCostCents;
  }

  static price(lane: Lane, miles: number, signal: MarketSignal, policy: MarginPolicy, pickupInHours: number): LaneQuote {
    const base = Math.round(signal.medianCarrierRatePerMile * miles * 100);

    // Tight markets and urgent pickups raise what we will have to pay a carrier.
    const tightness = Math.min(Math.max(signal.loadToTruckRatio - 1, 0) * 0.08, 0.25);
    const urgency = pickupInHours < signal.hoursToCoverP50 ? 0.06 : 0;
    const expectedCarrierCost = Math.round(base * (1 + tightness + urgency));

    const margin = Math.max(policy.targetMargin - tightness / 2, policy.floorMargin);
    const shipperPrice = Math.round(expectedCarrierCost * (1 + margin));

    return new LaneQuote(lane, miles, expectedCarrierCost, shipperPrice, [
      { label: `Market rate, ${miles} mi`, amountCents: base },
      { label: "Capacity tightness", amountCents: Math.round(base * tightness) },
      { label: "Short-notice pickup", amountCents: Math.round(base * urgency) },
      { label: `Brokerage margin (${(margin * 100).toFixed(1)}%)`, amountCents: shipperPrice - expectedCarrierCost },
    ]);
  }
}

// ----- Generic subdomain: notifications. Bought, wrapped thinly. -----
export interface QuoteMailer {
  send(to: string, subject: string, lines: readonly QuoteLine[], totalCents: number): Promise<void>;
}

// ----- Application service: coordinates core and generic parts. -----
export class QuoteShipperService {
  constructor(
    private readonly signals: { forLane(lane: Lane): Promise<MarketSignal> },
    private readonly policy: MarginPolicy,
    private readonly mailer: QuoteMailer,
  ) {}

  async quote(shipperEmail: string, lane: Lane, miles: number, pickupInHours: number): Promise<LaneQuote> {
    const signal = await this.signals.forLane(lane);
    const quote = LaneQuote.price(lane, miles, signal, this.policy, pickupInHours);
    await this.mailer.send(shipperEmail, `Your quote for ${lane.key}`, quote.explanation, quote.shipperPriceCents);
    return quote;
  }
}
```

用法，其中通用的邮件服务被替换为桩，就像供应商适配器那样：

```typescript
const service = new QuoteShipperService(
  { forLane: async () => ({ medianCarrierRatePerMile: 2.35, loadToTruckRatio: 2.5, hoursToCoverP50: 18 }) },
  { targetMargin: 0.15, floorMargin: 0.08 },
  { send: async (to, subject) => console.log(`mail to ${to}: ${subject}`) },
);

const quote = await service.quote("ops@shipper.example", new Lane("606", "752", "reefer"), 925, 12);
console.log(quote.shipperPriceCents, quote.marginCents);
```

看一看精巧之处在哪里。定价模型有命名的概念、不变量和解释，因为那是业务竞争的地方，也是经纪人和定价分析师会不断要求修改的地方。邮件发送器是一个只有一个方法的接口，由一个供应商的 SDK 实现。身份验证和开票根本没有出现，因为这家初创公司用购买的服务取代了它自己开发的版本，并把那些工程师调到了定价上。

## 何时使用

- 你正在为一个有着好几种不同能力、而工程能力有限的业务构建一个系统。
- 你需要决定构建什么、购买什么以及外包什么。
- 你正在把人员分配到团队之中，并希望把最强的建模者放在最重要的地方。
- 你的系统的设计精力被平均地分散开来，或者集中在技术上有趣但并不与众不同的部分。
- 你正在把一个系统分解为服务或模块，并希望边界反映业务价值（参见[按子域分解](../按子域分解/)）。
- 你正在为一个产品编写一份愿景或战略文档，并需要说明是什么让它值得构建。

## 何时不使用

- 整个产品只是位于通用能力之上的一个薄层，没有任何部分让业务与众不同。购买或组装；没有什么需要提炼的。
- 你正在构建一个小的、短生命周期的工具，在那里分类的代价会超过它所节省的。
- 你会用这个标签来轻视其他的一切。支撑子域和通用子域仍然需要很好地工作；“不是核心”意味着“更简单”，而不是“粗心”。
- 业务还没有决定它的战略。工程师无法独自发现核心域；它来自与领导层和领域专家的对话。
- 你想要宣布每一个子域都是核心。如果一切都是核心，那么就没有什么是核心，而这个模式不会给你任何指导。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把最好的人员和设计集中在创造最大价值的东西上 | 需要在业务战略上达成一致，这在政治上可能很难 |
| 为购买或外包通用能力提供了理由，节省时间和金钱 | 标签可能会让在支撑性或通用领域工作的团队士气低落 |
| 为人员配置、排序以及构建还是购买的决策提供了清晰的理由 | 核心会随着时间的推移而转移；如果不重新审视，分类就会过时 |
| 让核心保持小而专注，这让深入的建模变得可行 | 购买的通用解决方案会带来供应商的约束和集成工作 |
| 为工程师与业务方之间讨论投资创造了一套共享的词汇 | 错误地识别核心会浪费这个模式试图集中的那些精力 |

核心矛盾在于专注与完整之间。一个产品中的每一项能力都必须能够工作，但只有少数几项值得你付出最大的努力。专注于核心意味着在其他地方接受“足够好”，而一些工程师和利益相关方会对此感到不舒服。相反的失败更糟糕：一个被均匀打磨的系统，它最重要的部分并不比一个竞争对手的更好。与业务方一起决定核心，随着市场的变化重新审视这个决定，并让每一个其他子域的构建、购买或[外包](https://en.wikipedia.org/wiki/Outsourcing)决策由此而来。

## 实现要点

- **编写一份领域愿景声明。** 一页纸，描述核心域及其价值主张，并与业务领导者达成一致。它能结束许多争论。
- **在核心中深入地使用[通用语言](../通用语言/)。** 核心是精确的语言回报最大的地方。投资于与领域专家的对话，并让代码的名称与他们的名称保持一致。
- **让核心保持小巧。** 把通用的机制（调度算法、计量单位、费率计算）分解为内聚的模块，使核心只包含与众不同的东西。
- **保护核心免受通用系统的影响。** 通过适配器或一个防腐层集成购买的服务，使供应商的模型不会渗入你最重要的代码之中。不要在核心中成为一个[遵奉者](../遵奉者/)。
- **有意地为它配置人员。** 把有经验的建模者放在核心上，并让他们留在那里。在每一个项目之后把他们轮换出去，会丢弃来之不易的领域知识。
- **当心[非我发明](../非我发明/)。** 在内部构建通用的东西的吸引力很强。问一问这项工作是否加强了核心；如果没有，就购买。
- **定期重新审视。** 诸如 Wardley 地图或 DDD Crew 的核心域图之类的工具，可以帮助你审查一个子域是否仍然与众不同，还是已经变成了商品化的东西。

## 已知应用

- Evans 的 *Domain-Driven Design*（2003 年）在第四部分“Strategic Design”中把核心域作为提炼的焦点来介绍。
- Microsoft 的微服务指南把它的无人机配送参考场景中的子域分为核心（运输、无人机管理）、支撑（开票）和通用（用户账户、呼叫中心）子域。
- Vlad Khononov 的 *Learning Domain-Driven Design* 把它关于战略设计的章节建立在核心、支撑和通用的分类之上，并把每一类与构建、外包或购买的决策联系起来。

## 相关模式

- [通用子域](../通用子域/)：每一个业务都需要的能力；购买或复用它们，使核心得到精力。
- [支撑子域](../支撑子域/)：特定于业务，但并不与众不同；简单地构建。
- [限界上下文](../限界上下文/)：实现核心的解决方案空间边界；理想情况下，核心有它自己的上下文。
- [通用语言](../通用语言/)：在核心中最有价值，也被最仔细地维护。
- [领域模型](../领域模型/)：核心证明其合理性、而更简单的子域常常并不需要的丰富建模风格。
- [上下文映射](../上下文映射/)：展示核心如何与其他上下文相关联，以及如何受到它们的保护。
- [按子域分解](../按子域分解/)：使用子域分类来定义服务边界。
- [非我发明](../非我发明/)：构建本应购买的通用能力、让核心挨饿的反模式。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 15 章“Distillation”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 2 章“Domains, Subdomains, and Bounded Contexts”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon，*Domain-Driven Design Distilled*，Addison-Wesley，2016 年。
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly Media，2021 年，第 1 章“Analyzing Business Domains”。<https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft，“Using domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Chris Richardson，“Pattern: Decompose by subdomain”，microservices.io。<https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- DDD Crew，“Core Domain Charts”。<https://github.com/ddd-crew/core-domain-charts>
- Wikipedia，“Domain-driven design”。<https://en.wikipedia.org/wiki/Domain-driven_design>
