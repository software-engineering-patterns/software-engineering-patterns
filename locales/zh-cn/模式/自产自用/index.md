---
title: 自产自用
slug: 自产自用
category: organizational
kind: pattern
summary: 构建产品的人自己使用它，用于真实的工作，并且在客户之前使用，使他们最先感受到它的缺陷和摩擦。
aliases:
  - 吃自己的狗粮
  - 喝自己的香槟
  - 自托管
  - Eating your own dog food
  - Drinking your own champagne
  - Self-hosting
tags:
  - feedback
  - product-quality
  - release-management
  - engineering-culture
related:
  - 金丝雀发布
  - 功能开关
  - 暗发布
  - 黄金路径
  - 平台团队
  - 开发者体验调查
  - 最小可行产品
  - 持续交付
---
# 自产自用

## 概要

自产自用意味着构建一个产品的组织自己使用这个产品，用于它自己的真实工作，并且通常是在外部客户得到它之前。构建者成为了第一批、也是要求最高的用户。缺陷、缺失的功能以及日常的烦恼会及早地浮现出来，出现在能够修复它们的人面前，而不是在以后作为支持工单到来。

## 别名

[吃自己的狗粮](https://en.wikipedia.org/wiki/Eating_your_own_dog_food)（eating your own dog food），这是完整的说法。“喝自己的香槟”（drinking your own champagne）和“吃自己的冰淇淋”（icecreaming）被提出来作为更友好的替代说法。“自托管”（self-hosting）是中性的术语，而在编译器领域它有一个特定的含义：一个[自托管编译器](https://en.wikipedia.org/wiki/Self-hosting_(compilers))会编译它自己。IBM 大型机的开发者们使用过“吃我们自己做的饭”（eating our own cooking）这个说法。

## 意图

让产品的构建者为了真实的、持续的工作而真正地坐到用户的位置上，使质量问题和可用性上的摩擦对能够消除它们的团队形成直接的、切身的压力。

## 问题

设想一家构建团队聊天和事故协调产品的公司。工程师们工作很努力，测试套件一片绿色，[持续交付](../持续交付/)流水线每天发布好几次。然而在内部，工程师们通过一个竞争对手的聊天工具进行协调，而值班事故则在另一个产品中处理。团队中没有人把自己的产品用于冒烟测试之外的任何事情。

后果是慢慢显现出来的。一旦一个频道有了一年的历史记录，在长讨论串中进行搜索就会变得很迟缓，但没有任何测试数据有一年的历史记录。在不稳定的移动网络连接上，通知会到达两次或者根本不到达，而在办公室的 Wi-Fi 上用一个测试账户是没有人会注意到这一点的。“发起一个事故”的流程有七个步骤，这在一次设计评审中看起来没什么问题，而在凌晨三点时却让人无法忍受。每一个问题最终都会作为一张支持工单到达团队那里，经过了一位支持人员的过滤，在代码编写完成的几个星期之后，并在待办事项列表中与产品经理可以演示的新功能竞争。

自动化测试验证的是你想到要规定的东西。可用性研究和测试版计划在短时间内观察的是其他人。两者都无法让构建者获得在关键时刻依赖这个产品的切身体验。团队需要一个持续的、真实的、切身的反馈循环。

## 背景与制约因素

- **构建者的心智模型与用户的不同。** 工程师们知道每一个设置在哪里，每一个错误意味着什么；真实的使用会暴露出他们已经视而不见的东西。
- **真实的条件很难模拟。** 真实的数据量、真实的网络、真实的打断以及真实的利害关系，会产生任何测试环境都不会产生的故障。
- **反馈会随着距离而失去力量。** 你自己在一个糟糕的时刻碰到的缺陷会被修复；同样的缺陷出现在一张工单中，就只会被分类处理。
- **员工不是客户。** 他们更懂技术，更宽容，配置不同，有时还拥有客户所没有的访问权限。
- **内部用户要付出一笔生产力税。** 一个不稳定的构建会拖慢整个公司，而被迫使用一个较差的工具会损害士气。
- **先发布给内部人员需要基础设施。** 你需要一种方式把员工引导到更新的构建上，并在带有上下文的情况下收集他们的反馈。

## 解决方案

让这个产品成为你自己在它所针对的工作上的默认工具，并首先把你自己的人引导到新版本上。

参与者有：

- **产品团队**：构建这个产品的人，他们承诺把它用于自己的工作。
- **自用发布环**：一群内部用户（先是产品团队，然后是更广泛的公司），他们在外部客户之前收到构建。许多组织会使用好几个环：先是团队本身，然后是所有员工，然后是面向一部分客户的[金丝雀发布](../金丝雀发布/)，最后是所有人。
- **引导机制**：内部用户如何获得更新的构建，通常是一个以账户或组织为键的[功能开关](../功能开关/)、一个单独的内部部署，或者一个针对已安装软件的预发布更新渠道。
- **反馈渠道**：一种从产品内部报告问题的低摩擦方式，自动标记上版本、环境和用户上下文。
- **晋级关卡**：一个构建在到达客户之前必须在自用发布环中满足的显式标准，例如一段最短的真实使用期，以及没有任何未解决的高严重性内部报告。
- **高管发起人**：让“我们使用自己的产品”成为一项期望、并接受偶尔会出现的内部干扰成本的人。

自产自用关乎的是*谁*在使用这个软件以及*为什么*，而不是它是*如何*部署的。金丝雀发布、暗发布和功能开关是让自产自用变得切实可行的部署技术；这个模式本身是一项承诺，即构建者依赖他们所构建的东西。它也是对询问的补充：一次[开发者体验调查](../开发者体验调查/)告诉你用户报告了什么，而自产自用让你亲身感受到它。

## 结构

```mermaid
flowchart LR
    Build["New build"] --> Ring0["Ring 0: product team"]
    Ring0 --> Gate1{"Promotion gate"}
    Gate1 -- "criteria met" --> Ring1["Ring 1: all employees"]
    Ring1 --> Gate2{"Promotion gate"}
    Gate2 -- "criteria met" --> Canary["Canary: small share of customers"]
    Canary --> All["All customers"]
    Ring0 -. "in-product feedback" .-> Triage["Triage with version and context"]
    Ring1 -. "in-product feedback" .-> Triage
    Triage -. "blocking issues" .-> Gate1
    Triage -. "blocking issues" .-> Gate2
```

一个新的构建首先落到编写它的团队那里，然后是公司的其他人，然后是一小部分客户，最后是所有人。每一位内部用户都可以从产品内部报告问题，而这些报告携带着构建版本，使分类处理可以把它们与一项修改联系起来。晋级关卡会同时读取使用情况和未解决的报告，所以一个没有人真正使用过的构建，或者一个存在已知严重问题的构建，都不会向前推进。

## 示例

下面的 TypeScript 是这个聊天产品的一个基于发布环的自产自用设置在应用程序一侧的部分。它把每一位用户分配到一个发布环，记录真实的内部使用情况，在带有上下文的情况下收集反馈，并决定一个构建是否可以晋级到下一个环。

```typescript
type Ring = "team" | "employees" | "canary" | "general";
const RING_ORDER: readonly Ring[] = ["team", "employees", "canary", "general"];

interface User {
  id: string;
  orgId: string;
  isEmployee: boolean;
  teamIds: readonly string[];
}

type Severity = "blocker" | "major" | "minor";

interface FeedbackReport {
  id: string;
  buildId: string;
  userId: string;
  severity: Severity;
  summary: string;
  context: { route: string; platform: string; networkType?: string };
  resolved: boolean;
  createdAt: Date;
}

interface PromotionCriteria {
  minDistinctUsers: number;
  minDaysInRing: number;
  maxOpenBlockers: number;
  maxOpenMajors: number;
}

const PRODUCT_TEAM_ID = "team-chat";

export function ringFor(user: User): Ring {
  if (user.teamIds.includes(PRODUCT_TEAM_ID)) return "team";
  if (user.isEmployee) return "employees";
  return "general"; // canary membership is assigned separately by the deployment system
}

export class DogfoodProgram {
  private readonly usage = new Map<string, Set<string>>(); // buildId -> userIds
  private readonly reports: FeedbackReport[] = [];
  private readonly ringEnteredAt = new Map<string, { ring: Ring; at: Date }>();

  constructor(
    private readonly criteria: Record<Exclude<Ring, "general">, PromotionCriteria>,
    private readonly now: () => Date = () => new Date(),
  ) {}

  release(buildId: string, ring: Ring): void {
    this.ringEnteredAt.set(buildId, { ring, at: this.now() });
  }

  // Called from the product's session start, so only real use counts.
  recordUse(buildId: string, user: User): void {
    if (!user.isEmployee) return;
    const users = this.usage.get(buildId) ?? new Set<string>();
    users.add(user.id);
    this.usage.set(buildId, users);
  }

  report(input: Omit<FeedbackReport, "resolved" | "createdAt">): FeedbackReport {
    const report = { ...input, resolved: false, createdAt: this.now() };
    this.reports.push(report);
    return report;
  }

  resolve(reportId: string): void {
    const r = this.reports.find((x) => x.id === reportId);
    if (r) r.resolved = true;
  }

  canPromote(buildId: string): { ok: boolean; next?: Ring; reasons: string[] } {
    const entry = this.ringEnteredAt.get(buildId);
    if (!entry) return { ok: false, reasons: ["build has not been released to any ring"] };
    if (entry.ring === "general") return { ok: false, reasons: ["already generally available"] };

    const c = this.criteria[entry.ring];
    const reasons: string[] = [];
    const users = this.usage.get(buildId)?.size ?? 0;
    const days = (this.now().getTime() - entry.at.getTime()) / 86_400_000;
    const open = this.reports.filter((r) => r.buildId === buildId && !r.resolved);
    const blockers = open.filter((r) => r.severity === "blocker").length;
    const majors = open.filter((r) => r.severity === "major").length;

    if (users < c.minDistinctUsers) reasons.push(`only ${users} of ${c.minDistinctUsers} internal users`);
    if (days < c.minDaysInRing) reasons.push(`only ${days.toFixed(1)} of ${c.minDaysInRing} days in ring`);
    if (blockers > c.maxOpenBlockers) reasons.push(`${blockers} open blocker(s)`);
    if (majors > c.maxOpenMajors) reasons.push(`${majors} open major issue(s)`);

    const next = RING_ORDER[RING_ORDER.indexOf(entry.ring) + 1];
    return { ok: reasons.length === 0, next, reasons };
  }
}
```

下面是一位发布经理在构建 `2026.12.1` 在产品团队中使用了几天之后对它进行检查的脚本。

```typescript
let clock = new Date("2026-12-01T09:00:00Z");
const program = new DogfoodProgram(
  {
    team: { minDistinctUsers: 15, minDaysInRing: 2, maxOpenBlockers: 0, maxOpenMajors: 2 },
    employees: { minDistinctUsers: 300, minDaysInRing: 5, maxOpenBlockers: 0, maxOpenMajors: 0 },
    canary: { minDistinctUsers: 0, minDaysInRing: 3, maxOpenBlockers: 0, maxOpenMajors: 0 },
  },
  () => clock,
);

program.release("2026.12.1", "team");

for (let i = 0; i < 18; i++) {
  program.recordUse("2026.12.1", {
    id: `eng-${i}`, orgId: "internal", isEmployee: true, teamIds: [PRODUCT_TEAM_ID],
  });
}

const bug = program.report({
  id: "fb-311",
  buildId: "2026.12.1",
  userId: "eng-4",
  severity: "blocker",
  summary: "Incident channel not created when started from mobile on cellular",
  context: { route: "/incidents/new", platform: "ios", networkType: "cellular" },
});

clock = new Date("2026-12-03T10:00:00Z");
console.log(program.canPromote("2026.12.1"));
// { ok: false, next: "employees", reasons: ["1 open blocker(s)"] }

program.resolve(bug.id);
console.log(program.canPromote("2026.12.1"));
// { ok: true, next: "employees", reasons: [] }
```

这个示例中的阻塞问题，正是自产自用所要发现的那种缺陷：一位值班的工程师，在一部手机上，在一个蜂窝网络上，试图发起一个事故。没有任何预发布测试覆盖到它。关卡还拒绝让一个没有人使用过的构建晋级，这防止了“自产自用”悄悄地变成“我们在内部部署了它，而没有人打开过它”。

## 何时使用

- 你的组织本身就是这个产品的一个合理的用户：聊天、电子邮件、源代码控制、CI、可观测性、文档工具、内部平台、开发者工具。
- 你构建的是一个内部平台或[黄金路径](../黄金路径/)。一个通过自己的平台部署自己的服务的[平台团队](../平台团队/)，会在流对齐团队之前发现那些锋利的边缘。
- 质量问题依赖于测试和预发布环境无法重现的真实条件（长期存在的数据、不稳定的网络、真实的工作负载）。
- 你可以低成本地把内部用户引导到更新的构建上，例如通过功能开关或一个预发布渠道。
- 你希望构建者感受到可用性债务的紧迫性，而不只是在工单中读到它。

## 何时不使用

- 当你的员工不能很好地代表你的客户时：一个面向医院的临床系统，一个面向儿童的应用，或者一个面向你的员工并不共享其市场和语言的产品。改为使用针对真实用户的研究、测试版计划以及一个[最小可行产品](../最小可行产品/)，并把内部使用最多当作一个次要的信号。
- 作为可用性测试的替代品。内部人员已经学会了各种变通做法；他们的容忍度并不是你的客户的容忍度。
- 当把一个不成熟的产品强加给整个公司会危及关键工作时，例如让工资发放或安全监控依赖于一个 alpha 构建。限制发布环的范围，或者保留一个后备方案。
- 当内部配置与客户的配置差别如此之大（特殊权限、内部网络、尚未发布的开关），以至于内部的成功证明不了多少东西时。
- 作为一条禁止在无关工作中使用更好工具的政治性规则。自己使用你所构建的产品是有用的；出于原则拒绝每一个竞争对手的产品则不然。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在真实的条件下发现测试所遗漏的缺陷 | 员工是有偏差的用户：专业、宽容、配置不同 |
| 给构建者提供了修复摩擦的直接的、切身的动力 | 不稳定的构建会给整个组织的生产力征税 |
| 把反馈循环从几个星期缩短到几个小时 | 可能会因为针对内部工作流程进行优化而产生盲点 |
| 在客户那里建立可信度（“我们自己也在用它”） | 被迫采用一个较差的工具会损害士气 |
| 很自然地与分环的、低风险的发布相配合 | 可能会滑向“非我发明”式的思维 |

核心矛盾在于真实性与代表性之间。内部使用是最真实不过的：真实的利害关系、真实的数据、真实的挫败感。它也是来自一个非常不寻常的人群的一份样本。你越是依赖自产自用，就越有可能构建出你自己的工程师想要的产品。把这两种证据分开：把自产自用的发现当作关于缺陷和可靠性的有力证据，而当作关于客户看重什么的较弱证据。把它与客户研究和生产遥测结合起来，并留意那些只有内部人员才会要求的功能。

## 实现要点

- **让内部构建成为默认选项，而不是需要主动加入的选项。** 需要主动加入的自用发布环会吸引那些能够忍受痛苦的热心人；默认的发布环度量的则是每个人的体验。
- **保留一个逃生出口。** 让内部用户在处理关键工作时可以回滚到稳定的构建，并把回滚当作一个信号来计数。
- **从产品内部进行报告。** 一个能捕获版本、路由、平台和最近日志的快捷方式，得到的报告要比内网页面上的一个表单多得多。
- **当心[非我发明](https://en.wikipedia.org/wiki/Not_invented_here)式的偏离。** 自产自用适用于你所构建的东西，而不是适用于你的公司所使用的每一个工具。
- **去掉内部特权。** 尽可能让自用账户以类似客户的权限和设置运行，否则内部的成功会掩盖权限和入门方面的缺陷。
- **与金丝雀发布区分开来。** 一次[金丝雀发布](../金丝雀发布/)让真实的客户暴露在一个小的风险之下，并观察指标；自产自用首先让你自己的人暴露在风险之下，并既依赖指标、也依赖他们的判断。许多团队两者都做，并且按照这个顺序。
- **与暗发布区分开来。** 一次[暗发布](../暗发布/)以对用户不可见的方式运行新的代码路径；自产自用则是可见的、有意的使用。

## 已知应用

- Microsoft：根据通常流传的历史，经理 Paul Maritz 在 1988 年发出的那封题为“Eating our own Dogfood”的电子邮件让这个术语在内部流行了起来，而 Dave Cutler 领导下的 Windows NT 团队在自己的机器上运行 NT 的每日构建，这件事很有名，在 *Showstopper!* 一书中有所讲述。
- Microsoft 在 20 世纪 90 年代中期把内部电子邮件迁移到 Exchange 的过程中，使用了一个代号为“Dogfood”的测试环境。
- Oracle 曾表示，它在自己的大型服务器集群中运行 Oracle Linux。
- Hewlett-Packard、Mozilla、Apple 和 Atari 都是据报道实践过它的组织，后两者是在早期的个人计算机时代。
- Donald Knuth 在他 1989 年关于 TeX 错误的论文中主张，一个系统的设计者也应当是它的实现者和第一个大规模用户，这是这个想法在软件领域的一个早期表述。

## 相关模式

- [金丝雀发布](../金丝雀发布/)：常常紧跟在内部自用发布环之后的、面向客户的发布环。
- [功能开关](../功能开关/)：把员工引导到尚未发布的行为上的常用机制。
- [暗发布](../暗发布/)：对新代码进行的不可见的生产演练，而自产自用是可见的、有意的使用。
- [黄金路径](../黄金路径/)：平台团队应当在他们所提供的路径上构建他们自己的服务。
- [平台团队](../平台团队/)：从成为自己的第一个客户中获益最多的团队类型。
- [开发者体验调查](../开发者体验调查/)：询问用户体验感觉如何；自产自用让构建者直接感受到它。
- [最小可行产品](../最小可行产品/)：当内部人员不具有代表性时，从真实的外部用户那里学习。
- [持续交付](../持续交付/)：频繁而可靠的发布让内部发布环变得切实可行。

## 参考文献与延伸阅读

- Wikipedia，“Eating your own dog food”。<https://en.wikipedia.org/wiki/Eating_your_own_dog_food>
- Warren Harrison，“Eating Your Own Dog Food”，载于 *IEEE Software*，2006 年。一篇关于这种实践以及这个说法起源的社论。
- G. Pascal Zachary，*Showstopper! The Breakneck Race to Create Windows NT and the Next Generation at Microsoft*，Free Press，1994 年。<https://en.wikipedia.org/wiki/Showstopper!>
- Joel Spolsky，“What is the Work of Dogs in this Country?”，Joel on Software，2001 年。<https://www.joelonsoftware.com/2001/05/05/what-is-the-work-of-dogs-in-this-country/>
- Donald E. Knuth，“The Errors of TeX”，载于 *Software: Practice and Experience*，1989 年。
- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。<https://martinfowler.com/articles/feature-toggles.html>
- Danilo Sato，“CanaryRelease”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/CanaryRelease.html>
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
