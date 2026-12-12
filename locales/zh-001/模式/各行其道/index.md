---
title: 各行其道
slug: 各行其道
category: domain-driven-design
kind: pattern
summary: 当集成两个限界上下文的收益很小而代价很大时，决定完全不集成它们，并让每一个上下文独立地解决它自己的问题。
aliases: []
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - decoupling
related:
  - 上下文映射
  - 限界上下文
  - 遵奉者
  - 共享内核
  - 防腐层
  - 不要重复自己
  - 合作关系
  - 客户-供应商
---
# 各行其道

## 概要

各行其道是在两个[限界上下文](../限界上下文/)之间完全不进行集成的决定。每一个上下文独立地满足它的需求，即使这意味着一些重复的数据或功能，因为把它们连接起来的代价会超过它的回报。它是[上下文映射](../上下文映射/)上维护代价最低的关系，也是团队最常忽视的关系。

## 意图

当两个团队的上下文对彼此几乎没有真正的需求时，让它们摆脱协调和翻译的代价，使每一个团队都可以在它自己的范围之内开发一个简单的、专门的解决方案。

## 问题

一个酒店集团构建了一个用于移动端入住的新客人应用。产品经理列出了这个应用可以显示的一切，其中一项是“会员积分余额”。会员积分存在于一个由一个单独的部门运行的、已有 15 年历史的系统之中。它没有 API，只有一个每晚向数据仓库进行的批量导出，以及一个供前台员工使用的网页界面。

应用团队估算了这次集成。他们需要会员团队构建一个 API（不在他们的路线图上），或者需要读取数据仓库的导出（数据滞后一天，并且由另一个团队拥有），再加上一个[防腐层](../防腐层/)来翻译会员系统的会员记录，再加上应用账户与会员号码之间的身份匹配。现实地说，需要三个月以及两个团队的善意。

然后有人问，客人在一个入住应用中会用他们的积分余额做什么。答案是：几乎什么也不做。客人很少查看积分，而会员网站已经显示了它们。这次集成将花费团队一年中四分之一的时间，换来一个很少有人会注意到的功能。

每一位架构师都见过相反的条件反射：因为两个系统触及相关的概念，有人就决定它们必须被连接起来。连接变成了一个依赖，依赖变成了一个协调负担，而这个负担会在之后的许多年里拖慢两个团队。

## 背景与制约因素

- **集成总是昂贵的。** 它需要约定、翻译、跨团队的测试、监控以及协调一致的发布。这些代价会在连接的整个生命周期中持续存在。
- **并非每一个关系都带有价值。** 两个上下文可以共享一个概念（客人、商品、员工），而无需共享关于它的数据。
- **[重复](https://en.wikipedia.org/wiki/Duplicate_code)有时比耦合更廉价。** 在本地重建一个小的能力，其代价可能远远低于依赖别人的能力。
- **团队想要自主权。** 每一个依赖都给了另一个团队对你的时间表的否决权。
- **用户可以弥合缺口。** 一个指向另一个应用程序的链接，或者一个人工流程，可以在没有系统集成的情况下满足一个罕见的需求。
- **需求会变化。** 一个今天不需要集成的上下文明年可能会需要，而以后再逆转各行其道意味着要从头构建集成。

## 解决方案

宣布一个限界上下文与其他上下文没有任何连接，并让开发者在那个小的范围之内找到简单的、专门的解决方案。在上下文映射上记录这个决定以及其理由，使它读起来是一个选择，而不是一个疏漏。

各行其道并不意味着两个上下文在现实世界中完全不共享任何东西。它意味着：

- **没有运行时依赖。** 任何一个上下文都不调用另一个上下文，也不消费它的事件。
- **没有共享的代码或模式。** 没有[共享内核](../共享内核/)，没有共享的数据库表。
- **用本地的解决方案满足本地的需求。** 如果每一个上下文都需要一点同样的能力，就由每一个上下文构建它自己的简单版本。
- **可选的人工或 UI 层面的桥接。** 一个超链接、一个人工流程或者一份定期的报告，可以为用户把两者连接起来，而不会创建一个软件依赖。

参与者只是两个（或更多的）限界上下文、它们的团队，以及记录它们有意独立的上下文映射条目。

这与其他关系有着明显的不同。[遵奉者](../遵奉者/)和[防腐层](../防腐层/)都假定你会进行集成，并决定如何集成。[合作关系](../合作关系/)、[客户-供应商](../客户-供应商/)和共享内核描述的是团队如何协调一次集成。各行其道则决定没有任何需要协调的东西。

## 结构

```mermaid
flowchart LR
    subgraph App["Guest app context"]
        CheckIn["Mobile check-in"]
        Perks["Simple local perks<br/>(app-only offers)"]
    end
    subgraph Loyalty["Loyalty context"]
        Members["Member accounts"]
        Points["Points ledger"]
    end
    CheckIn -. "deep link only, no data exchange" .-> Web["Loyalty website"]
    Web --- Members
```

在客人应用的模型与会员模型之间没有箭头。客人应用提供它自己的、只限于应用的简单优惠，而不是真正的会员积分，并在一位客人想要查看积分时链接到会员网站。虚线链接是一条供人使用的导航路径，而不是系统之间的一个数据流。

## 示例

客人应用保留它自己的一个小小的优惠目录，而不是与会员平台集成。它还构建了一个深层链接，使客人可以跳转到会员网站，在那里他们需要单独登录。这段代码中没有任何东西调用会员系统或者依赖于它的模型。

```typescript
// The guest app's own small model. It does not mirror loyalty tiers or points.
export interface Stay {
  confirmationCode: string;
  propertyCode: string;
  arrival: string;   // ISO date, for example "2026-12-20"
  nights: number;
  roomType: "standard" | "deluxe" | "suite";
  bookedViaApp: boolean;
}

export interface AppPerk {
  code: string;
  title: string;
  description: string;
}

type PerkRule = { perk: AppPerk; applies: (stay: Stay) => boolean };

// A local, deliberately simple rule set owned by the app team.
const PERK_RULES: PerkRule[] = [
  {
    perk: { code: "LATE-CHECKOUT", title: "Late checkout", description: "Check out as late as 1 p.m. at no charge." },
    applies: (stay) => stay.bookedViaApp,
  },
  {
    perk: { code: "WELCOME-DRINK", title: "Welcome drink", description: "One drink at the lobby bar on arrival day." },
    applies: (stay) => stay.nights >= 3,
  },
  {
    perk: { code: "SUITE-BREAKFAST", title: "Breakfast included", description: "Daily breakfast for two." },
    applies: (stay) => stay.roomType === "suite",
  },
];

export function perksFor(stay: Stay): AppPerk[] {
  return PERK_RULES.filter((rule) => rule.applies(stay)).map((rule) => rule.perk);
}

// A link for people, not an integration between systems.
export function loyaltyWebsiteLink(stay: Stay): URL {
  const url = new URL("https://loyalty.example-hotels.com/account");
  url.searchParams.set("utm_source", "guest-app");
  url.searchParams.set("property", stay.propertyCode);
  return url;
}
```

入住界面组合了这些东西，而从来不知道会员系统的存在。

```typescript
interface CheckInScreen {
  greeting: string;
  perks: AppPerk[];
  pointsLink: { label: string; href: string };
}

export function buildCheckInScreen(guestFirstName: string, stay: Stay): CheckInScreen {
  return {
    greeting: `Welcome, ${guestFirstName}. Your room is almost ready.`,
    perks: perksFor(stay),
    pointsLink: { label: "View your loyalty points", href: loyaltyWebsiteLink(stay).toString() },
  };
}

const screen = buildCheckInScreen("Dana", {
  confirmationCode: "HX7Q2M",
  propertyCode: "SEA-DT",
  arrival: "2026-12-20",
  nights: 3,
  roomType: "deluxe",
  bookedViaApp: true,
});
console.log(screen.perks.map((p) => p.code)); // ["LATE-CHECKOUT", "WELCOME-DRINK"]
```

这种权衡是可见的。应用的优惠不是会员权益，而一位金卡会员不会在应用中看到等级权益。团队接受了这一点，因为另一种选择是为一个价值很低的功能付出一个季度的集成工作。如果以后金卡会员大声抱怨，上下文映射条目会准确地告诉下一个团队当时决定了什么以及为什么，而集成可以被恰当地规划。

## 何时使用

- 连接两个上下文的价值与构建和维护这个连接的代价相比很低。
- 另一个系统没有可用的接口，而创建一个接口需要另一个团队的路线图。
- 上下文之间的重叠足够小，以至于每一个上下文都可以用简单的代码或数据在本地解决它。
- 用户可以用一个链接、一个人工步骤或一份报告自己弥合缺口，而且他们很少需要这样做。
- 组织上的距离很大：不同的部门、公司或监管制度让协调变得很慢。
- 你正在决定不在哪里投入精力，使你的[核心域](../核心域/)得到更多的精力。

## 何时不使用

- 用户需要在两个上下文之间获得一致的、最新的信息，而不一致会造成真正的伤害（重复预订、错误的价格、合规违规）。
- 重复的能力很大或者很复杂，所以构建两次比集成一次更昂贵。
- 重复的数据必须保持同步。同一个事实的两份独立维护的副本会很快产生分歧。
- 两个上下文是同一个业务流程的核心。把它们分开会把集成工作推给人，而他们会用电子表格和复制粘贴来完成它。
- 你在用“各行其道”来回避与另一个团队的一次艰难对话。如果集成是有价值的，就改为协商一种[客户-供应商](../客户-供应商/)或[合作关系](../合作关系/)关系。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有集成代码、契约或跨团队的协调 | 每一个上下文中都有重复的功能或数据 |
| 每一个团队都拥有完全的自主权，按照自己的节奏推进 | 用户可能会看到不一致的信息，或者需要切换应用程序 |
| 简单的、专门的本地解决方案 | 以后逆转这个决定意味着要从头构建集成 |
| 消除了上下文之间的运行时耦合和级联故障 | 需要组合数据的机会更难把握 |
| 为更有价值的工作腾出了精力 | 除非这个决定被记录下来，否则它可能会被误认为是疏忽 |

核心矛盾在于耦合的代价与重复的代价之间。[不要重复自己](../不要重复自己/)的本能会推动人们走向一个共享的实现。但 DRY 关注的是一个设计之内的知识，而在限界上下文之间，同一个词常常意味着不同的知识。当两个上下文只会共享一点点东西时，重复是廉价的、局部的，而耦合是昂贵的、会蔓延的。当集成的价值明显很小时，选择各行其道，并写下你会在什么条件下重新审视它。

## 实现要点

- **记录这个决定。** 把这个关系放在上下文映射上，附上一段简短的理由和一个重新审视的触发条件，例如“如果超过 5% 的支持工单提到了积分，就进行集成”。
- **让本地的解决方案保持小巧。** 如果你对另一个上下文的能力的本地版本开始增长，那是一个应当重新审视这个决定的信号，而不是一个你应当构建第二个会员系统的信号。
- **用不同的名字为事物命名。** 把应用的功能称为“优惠”而不是“会员权益”，可以让用户和开发者不会期望它与另一个系统相符。
- **优先使用 UI 层面的桥接。** 链接和嵌入式导航可以帮助用户，而不会创建数据依赖。
- **当心隐藏的集成。** 一个“就这一次”复制一张表的每晚脚本就是一次集成。要么把它当作一次集成来负责，要么移除它。
- **定期重新审视。** 上下文映射会随着业务的变化而变化；在战略发生转变时，审查各行其道的关系。

## 已知应用

- Evans 在 *Domain-Driven Design* 中描述了这个模式，并指出集成总是昂贵的，而有时收益很小；2015 年的 *Domain-Driven Design Reference* 把它保留在上下文映射模式之中。
- Microsoft 的领域分析指南把各行其道列为在对微服务进行建模时需要考虑的上下文关系之一。
- 许多组织运行着内部工具（费用报销、服务台、会议室预订），它们保留自己的员工或客户列表，而不是与其他每一个系统集成，并在需要的地方链接出去。

## 相关模式

- [上下文映射](../上下文映射/)：各行其道被记录的地方，使集成的缺席读起来是一个决定。
- [限界上下文](../限界上下文/)：被保持分离的单位。
- [遵奉者](../遵奉者/)：相反的极端，通过完全采纳另一个模型来进行集成。
- [防腐层](../防腐层/)：带有完整翻译的集成；各行其道所避免的那种昂贵的替代方案。
- [共享内核](../共享内核/)：上下文之间最紧密的耦合；各行其道是最松散的。
- [合作关系](../合作关系/)：两个团队之间的紧密协调；适用于集成价值很高的情况，这是相反的情形。
- [客户-供应商](../客户-供应商/)：当集成确实值得时需要协商的关系。
- [不要重复自己](../不要重复自己/)：各行其道看起来违反了的原则，以及为什么它在上下文边界之间并不适用。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 14 章“Maintaining Model Integrity”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 3 章“Context Maps”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly Media，2021 年，第 4 章“Integrating Bounded Contexts”。<https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft，“Using domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew，“Context Mapping”参考资料和速查表。<https://github.com/ddd-crew/context-mapping>
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，20 周年纪念版，Addison-Wesley，2019 年（关于 DRY 是一条关于知识而不是代码的规则）。
- Wikipedia，“Domain-driven design”。<https://en.wikipedia.org/wiki/Domain-driven_design>
