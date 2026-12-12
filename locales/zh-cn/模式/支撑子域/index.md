---
title: 支撑子域
slug: 支撑子域
category: domain-driven-design
kind: pattern
summary: 业务中特定于你的运营方式、为核心所依赖，但并不让你与众不同的一部分，所以你尽可能简单地自己构建它。
aliases: []
tags:
  - strategic-design
  - domain-modeling
  - build-versus-buy
  - team-organization
related:
  - 核心域
  - 通用子域
  - 限界上下文
  - 上下文映射
  - 客户-供应商
  - 事务脚本
  - 按子域分解
  - 防腐层
---
# 支撑子域

## 概要

支撑子域是业务中因为你独特的运营方式而存在的一部分，所以没有供应商出售它，但客户并不是因为它而选择你。[核心域](../核心域/)依赖于它，这就是为什么它必须能够工作，然而它并不值得你付出最深入的建模努力。这个模式说，要识别出它，给它一个清晰的边界，并用满足需求的最简单的设计来构建它，常常是一个[事务脚本](../事务脚本/)或 CRUD 应用程序，并相应地为它配置人员和进行治理。

## 意图

给予一项必要的、特定于业务的能力恰好它所需要的投资：足以让它可靠并很好地服务于核心，不多也不少，使建模人才和注意力保持集中在核心域上。

## 问题

考虑一家数字货运经纪公司。托运人发布货物；经纪公司寻找卡车承运人来运输它们。这家公司在它的定价和匹配引擎上竞争，这个引擎预测一条线路下周的成本，并把每一批货物提供给最有可能以一个良好的利润率接受它的承运人。那个引擎是核心域，它得到了最强的工程师。

然而，在任何一个承运人可以被提供一批货物之前，它必须先入驻。经纪公司检查承运人的经营许可是否有效，它的保险凭证是否覆盖了货物的价值，它是否签署了经纪人-承运人协议，以及它是否因为一次盗窃事件而在一份内部禁用名单上。这些规则反映了这家经纪公司自己的风险偏好和合同。市场上没有任何产品按照他们需要的方式来做这件事，而他们评估过的通用合规工具只覆盖了其中的一半。

随之而来的是两种失败模式。在第一种中，入驻被当作一个事后的想法：几个脚本和一个由运营人员维护的电子表格。匹配引擎把货物提供给了保险上个月就已失效的承运人，而公司只能自己承担一次索赔。在第二种中，一个热情的团队给了入驻全套待遇：丰富的[聚合](../聚合/)、领域事件、事件溯源，以及一个六个月的路线图。入驻变得很漂亮，而定价引擎落后于一个竞争对手。两个团队都没有问过入驻是哪一种子域。

## 背景与制约因素

- **核心需要它。** 如果支撑能力失败，核心就会产生错误的或不合法的结果。
- **没有人出售它。** 它编码了你自己的流程、合同或规则，所以购买不是一个选项，或者可用的产品不太合适。
- **它并不与众不同。** 客户不会注意到这里有一个更优雅的设计。他们只会在它出问题时才注意到。
- **逻辑通常并不复杂。** 大多数支撑子域是数据录入、验证、工作流和报告，而不是错综复杂的不变量。
- **简单的代码往往会腐化。** “保持简单”可能会滑向“没有人拥有它”，而电子表格的情形就是这样发生的。
- **分类可能会转变。** 一个结果证明是优势来源的支撑领域，可能需要被提升为核心，并进行随之而来的重新设计。

## 解决方案

对每一个子域进行分类，当一个子域特定于业务但并不与众不同时，就把它当作支撑子域来对待：

1. **在内部简单地构建它。** 优先选择能让它保持正确的最不复杂的架构：CRUD 界面、一个[事务脚本](../事务脚本/)、一个[活动记录](../活动记录/)、一个低代码工具，或者一个小服务。把丰富的[领域模型](../领域模型/)技术留给核心。
2. **给它一个边界。** 把它放在它自己的[限界上下文](../限界上下文/)之中，使它的数据和词汇不会与核心纠缠在一起。一个它自己的模式常常就足够了。
3. **用核心的术语暴露核心需要的东西。** 核心很少需要整个支撑模型。它需要一个答案：“这个承运人有资格承运这批货物吗？”把那个答案作为一个窄接口发布出来。
4. **就关系达成一致。** 在[上下文映射](../上下文映射/)中，核心通常是支撑上下文的一个下游客户，处于一种[客户-供应商](../客户-供应商/)安排之中，由核心的需求驱动支撑团队的优先级。
5. **合理地配置人员。** 初级开发者、一个平台小组或者一个外包团队都可以很好地拥有一个支撑子域，只要有人明确地对它负责。

参与者有：

- **核心域**：其正确性依赖于支撑能力的消费者。
- **支撑子域**：特定于业务的能力，用一个简单的设计来实现。
- **发布的接口**：一个核心调用的、小而稳定的查询或命令表面。
- **负责者**：一个负责让支撑上下文保持可靠的指定团队。

与[通用子域](../通用子域/)的关键区别在于解决方案从哪里来。通用意味着“每个人都以同样的方式遇到这个问题”，所以你购买或采用。支撑意味着“这是我们特有的，但不是我们取胜的原因”，所以你低成本地构建。

## 结构

```mermaid
flowchart LR
    subgraph Core["Core: pricing and matching"]
        ME[Load matcher]
    end
    subgraph Supporting["Supporting: carrier onboarding"]
        API[[Eligibility interface]]
        TS[Onboarding scripts]
        DB[(Carrier records)]
        UI[Ops admin screens]
    end
    subgraph Generic["Generic"]
        FMCSA[Authority lookup service]
    end
    ME -->|isEligible carrier, load| API
    API --> TS
    TS --> DB
    UI --> TS
    TS --> FMCSA
```

货物匹配器通过资格接口提出一个单一的问题。在它背后，入驻上下文很朴素：读写承运人记录、偶尔调用一个外部许可查询的管理界面和脚本。核心从来看不到保险凭证或协议版本，只看到一个带有原因的是或否。

## 示例

入驻上下文暴露了一个问题。它的类型是围绕核心需要做出的决策来设计的，而不是围绕入驻如何存储数据。

```typescript
// Published interface of the supporting context.
export type IneligibilityReason =
  | "authority-inactive"
  | "insurance-expired"
  | "insurance-below-cargo-value"
  | "agreement-unsigned"
  | "blocked";

export type Eligibility =
  | { eligible: true }
  | { eligible: false; reasons: IneligibilityReason[] };

export interface CarrierEligibility {
  check(carrierId: string, load: { cargoValueCents: number; pickupDate: Date }): Promise<Eligibility>;
}
```

在内部，实现被有意地保持简单。它是一个基于几张表的事务脚本。没有聚合或领域事件，因为规则只是一份简短的清单，而数据是通过管理界面变化的。

```typescript
interface CarrierRow {
  id: string;
  authorityStatus: "active" | "inactive" | "revoked";
  insuranceExpiresOn: Date | null;
  cargoCoverageCents: number;
  agreementSignedVersion: number | null;
  blockedReason: string | null;
}

interface Database {
  queryOne<T>(sql: string, params: unknown[]): Promise<T | undefined>;
}

const CURRENT_AGREEMENT_VERSION = 4;

export class SqlCarrierEligibility implements CarrierEligibility {
  constructor(private readonly db: Database) {}

  async check(
    carrierId: string,
    load: { cargoValueCents: number; pickupDate: Date },
  ): Promise<Eligibility> {
    const carrier = await this.db.queryOne<CarrierRow>(
      `SELECT id, authority_status AS "authorityStatus",
              insurance_expires_on AS "insuranceExpiresOn",
              cargo_coverage_cents AS "cargoCoverageCents",
              agreement_signed_version AS "agreementSignedVersion",
              blocked_reason AS "blockedReason"
         FROM carriers WHERE id = $1`,
      [carrierId],
    );
    if (!carrier) throw new Error(`Unknown carrier ${carrierId}`);

    const reasons: IneligibilityReason[] = [];
    if (carrier.authorityStatus !== "active") reasons.push("authority-inactive");
    if (!carrier.insuranceExpiresOn || carrier.insuranceExpiresOn < load.pickupDate) {
      reasons.push("insurance-expired");
    } else if (carrier.cargoCoverageCents < load.cargoValueCents) {
      reasons.push("insurance-below-cargo-value");
    }
    if ((carrier.agreementSignedVersion ?? 0) < CURRENT_AGREEMENT_VERSION) {
      reasons.push("agreement-unsigned");
    }
    if (carrier.blockedReason !== null) reasons.push("blocked");

    return reasons.length === 0 ? { eligible: true } : { eligible: false, reasons };
  }
}
```

相比之下，核心域有一个更丰富的模型。它把资格作为众多输入之一来消费，并把注意力保持在它所擅长的事情上。

```typescript
interface Load {
  id: string;
  laneId: string;
  cargoValueCents: number;
  pickupDate: Date;
}

interface CarrierCandidate {
  carrierId: string;
  acceptanceProbability: number; // from the pricing model
  expectedMarginCents: number;
}

interface CandidateRanker {
  rank(load: Load): Promise<CarrierCandidate[]>;
}

export class LoadOfferPlanner {
  constructor(
    private readonly ranker: CandidateRanker,
    private readonly eligibility: CarrierEligibility,
  ) {}

  async planOffers(load: Load, maxOffers: number): Promise<CarrierCandidate[]> {
    const ranked = await this.ranker.rank(load);
    const offers: CarrierCandidate[] = [];

    for (const candidate of ranked) {
      if (offers.length === maxOffers) break;
      const result = await this.eligibility.check(candidate.carrierId, load);
      if (result.eligible) offers.push(candidate);
    }
    return offers;
  }
}

// Usage
declare const ranker: CandidateRanker;
declare const db: Database;
const planner = new LoadOfferPlanner(ranker, new SqlCarrierEligibility(db));
const offers = await planner.planOffers(
  { id: "LD-88213", laneId: "CHI-ATL", cargoValueCents: 18_500_000, pickupDate: new Date("2026-12-14") },
  3,
);
console.log(offers.map((o) => o.carrierId));
```

不对称正是关键所在。入驻代码大约是 50 行朴素的逻辑，一位新员工在入职第二天就可以修改它。匹配引擎是公司投资于模型、实验和仔细设计的地方。两者都经过测试，两者都有负责者，而它们之间的边界是一个单一的接口。

## 何时使用

- 这项能力是核心所需要的，但客户不会因为它而选择你。
- 它反映了你自己的流程、合同或政策，所以没有任何现成的产品能在不进行大量定制的情况下适用。
- 业务逻辑并不复杂：验证、工作流步骤、数据采集、报告。
- 你需要决定在系统的一个部分上投入多少工程力量，并希望得到一个有原则的答案。
- 你正在用[按子域分解](../按子域分解/)拆分一个单体，并需要按战略价值对上下文进行排序。
- 你想给一个经验较少的团队或外部团队一个边界清晰、风险较低的领域来负责。

## 何时不使用

- 一个成熟的产品或开源工具已经很好地解决了它。那么它就是通用的：购买或采用，而不是构建。
- 这个领域正是你实际竞争的地方，即使它看起来很平凡。如果一个更好的入驻流程是承运人更喜欢你的经纪公司的原因，那么入驻就是核心。
- 逻辑确实很复杂，有着相互作用的不变量，以及来自领域专家的频繁的规则变化。一个简单的设计会崩溃；更用心地对待它，并问一问它是否真的是支撑子域。
- 整个系统足够小，以至于战略分类只是一种仪式。一个只有一个代码库的三人团队可能不需要它。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把建模的精力集中在核心上 | 如果复杂性在不知不觉中增长，简单的设计可能会变得难以修改 |
| 与一个通用产品不同，它完全契合业务 | 你自己构建和维护它，没有供应商分担代价 |
| 技能要求较低、成本较低的人员配置和外包变得可行 | 低地位可能导致忽视和悄无声息的衰败 |
| 当它内部一团糟时，清晰的边界限制了损害 | 以后提升为核心可能需要一次重写 |
| 用 CRUD、脚本或低代码工具可以快速交付 | 与核心之间的集成契约仍然必须得到维护 |

核心矛盾在于节省与正确之间。你希望在一项不直接为你赚钱的能力上花得尽可能少，然而如果这项能力是错误的，核心就不可能是正确的。这个模式通过把“简单”与“粗心”区分开来解决这个矛盾：让设计保持简单，但给这个上下文一个明确的负责者、测试，以及一个窄而稳定的接口。留意表明分类已经改变的信号，例如规则成倍增加、领域专家要求频繁的修改，或者业务方开始把这项能力当作一个卖点来谈论。

## 实现要点

- **从核心的一侧设计接口。** 问一问核心要做出什么决策，并恰好暴露那个东西。一个窄接口也让你以后可以在不破坏核心的情况下重建内部。
- **不要借用核心的模型。** 在核心与一个支撑上下文之间共享实体类，会把它们的变化速度耦合在一起。如果你必须共享，就让它成为一个小而显式的[共享内核](../共享内核/)。
- **让所有权保持明确。** “每个人都拥有入驻”意味着没有人拥有它。把这个上下文放进一个团队的路线图之中。
- **低代码在这里是正当的。** 内部管理工具、工作流产品或者带有一个 API 的电子表格都可以是正确的实现，只要与核心之间的接口是稳定的并经过测试。
- **跟踪复杂性。** 如果事务脚本冒出了重复的规则和特殊情况，就朝着一个领域模型进行重构，或者重新分类。
- **在规划中使用分类。** 核心域图把每一个子域放在业务差异化和模型复杂度两条坐标轴上，让关于投资的讨论变得具体。

## 已知应用

- Vaughn Vernon 的 *Implementing Domain-Driven Design* 围绕用核心、支撑和通用的词汇分类的限界上下文，构建了它贯穿全书的示例，一家虚构的 SaaS 公司。
- Vlad Khononov 的 *Learning Domain-Driven Design* 使用三种子域类型，其中支撑子域的特征是业务差异化程度低、逻辑简单，作为选择诸如事务脚本还是领域模型之类的实现模式的基础。
- Microsoft 的 Azure 架构中心在它的无人机配送参考场景中应用了这种分类：运输和无人机管理是核心，而开票是一个支撑子域，需要定制开发，但并不是一个竞争优势。

## 相关模式

- [核心域](../核心域/)：一个支撑子域为之服务而存在的、与众不同的部分。
- [通用子域](../通用子域/)：同样不与众不同，但为每一个业务所共有，所以你购买它而不是构建它。
- [限界上下文](../限界上下文/)：让一个支撑子域可以保持简单而不渗入核心的边界。
- [上下文映射](../上下文映射/)：记录支撑上下文如何与核心相关联。
- [客户-供应商](../客户-供应商/)：通常的团队关系，核心是客户。
- [事务脚本](../事务脚本/)：一种用于支撑逻辑的常见而恰当的实现风格。
- [防腐层](../防腐层/)：当支撑上下文是一个核心仍然必须查询的遗留系统时很有用。
- [按子域分解](../按子域分解/)：使用这种分类来塑造服务。

## 参考文献与延伸阅读

- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 2 章“Domains, Subdomains, and Bounded Contexts”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon，*Domain-Driven Design Distilled*，Addison-Wesley，2016 年。<https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第四部分“Strategic Design”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly，2021 年，第 1 章和第 10 章。<https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft，“Using domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew，“Core Domain Charts”，GitHub。<https://github.com/ddd-crew/core-domain-charts>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，关于把事务脚本和领域模型作为组织领域逻辑的两种可选方式。
- Wikipedia，“Domain-driven design”。<https://en.wikipedia.org/wiki/Domain-driven_design>
