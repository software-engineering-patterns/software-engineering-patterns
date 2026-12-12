---
title: 威胁建模
slug: 威胁建模
category: security
kind: pattern
summary: 在你构建或修改一个系统之前，描绘出数据如何在其中流动，系统性地询问什么可能出错，并决定你将对每一个威胁做些什么。
aliases:
  - 架构风险分析
  - STRIDE 分析
  - Architectural Risk Analysis
  - STRIDE Analysis
tags:
  - secure-design
  - risk-analysis
  - stride
  - architecture
related:
  - 纵深防御
  - 最小权限原则
  - 零信任架构
  - 完全仲裁
  - 输入验证
  - 审计跟踪
  - 默认安全
  - 架构决策记录
---
# 威胁建模

## 概要

威胁建模是一场关于安全的、结构化的设计时对话。你画出系统是如何工作的，包括它的组件、数据流和信任边界，然后用一份诸如 STRIDE 之类的检查清单走查那张图，找出一个攻击者可能做什么，并为每一个威胁记录一个决定：缓解、消除、转移或接受。产出是一份简短的、持续更新的文档，它把模糊的担忧变成一份按优先级排列的、具体的设计变更待办列表。

## 别名

架构风险分析（architectural risk analysis）、安全设计评审（security design review）。使用某一种特定方法的团队常常用那种方法来命名这项活动：“一次 STRIDE 会议”、“做 PASTA”，或者针对以隐私为重点的评审的“LINDDUN”。

## 意图

在安全缺陷仍然便于修复的时候，在白板前而不是在生产环境中找到它们，方法是明确地推理你在保护什么、谁可能攻击它、信任在哪里易手，以及哪些防御应对哪些威胁。

## 问题

你的团队正在为一个电子商务平台添加自助退款功能。客户在 Web 应用中点击“申请退款”；一个退款服务检查订单，调用支付提供商，并把一条记录写入账本数据库。客服人员也可以从一个内部控制台发放退款。这个功能将在三个迭代内交付。

团队中没有人是粗心的。API 验证输入，数据库使用参数化查询，每一个端点都需要登录。然而没有人问过对这个功能真正重要的问题。一位客户能否通过修改 URL 中的一个 ID 为别人的订单申请退款？同一笔退款能否被并行提交两次并被支付两次？如果一位客服人员向一位朋友发放了一笔欺诈性退款，有没有人能够证明是谁干的？支付提供商的 webhook 是否验证了它的签名，还是说服务会接受来自互联网上任何人的一条伪造的“退款成功”消息？内部控制台是否信任它所在的网络？

这些问题中的每一个都是一个设计缺陷，而不是一个编码缺陷。代码评审和扫描器不擅长发现设计缺陷，因为代码忠实地实现了一个从未考虑过这种攻击的设计。渗透测试能发现其中的一些，但只能在系统构建完成之后，那时的修复可能意味着要重做数据模型。如果没有一个针对设计本身询问“什么可能出错？”的有意识的步骤，安全就取决于谁恰好在恰当的时刻想到了恰当的问题。

## 背景与制约因素

- **设计缺陷越晚修复代价越高。** 移动一个授权检查或添加一个幂等键，在一张图上是一个小的改动，在生产环境中则是一次迁移。
- **安全专业知识是稀缺的。** 大多数团队无法让一位安全专家参与每一次设计讨论，所以这种方法必须对普通的工程师也有效。
- **攻击者以系统的方式思考。** 他们跨越组件和信任边界把小的弱点串联起来，而一次审查一个文件是发现不了这些的。
- **头脑风暴是不均衡的。** 无结构的“像黑客一样思考”的会议会发现人们已经知道的威胁，而遗漏整个类别。
- **时间是有限的。** 一种每个功能需要几周的方法会被跳过。它必须能够缩小到为一个小的改动只用一个小时。
- **并非每一个威胁都值得修复。** 你需要一种对威胁进行排序并诚实地记录已接受风险的方法，使模型驱动决策，而不是产生一份没完没了的列表。

## 解决方案

Adam Shostack 把威胁建模概括为四个问题，[威胁建模宣言](https://www.threatmodelingmanifesto.org/)也采用了这四个问题：

1. **我们在做什么？** 构建一个系统模型，通常是一张[数据流图](https://en.wikipedia.org/wiki/Data-flow_diagram)，显示外部实体（用户、第三方）、进程（服务）、数据存储、数据流以及[信任边界](https://en.wikipedia.org/wiki/Trust_boundary)，即数据或控制在拥有不同特权的各方之间传递的那些界线。
2. **什么可能出错？** 用一种结构化的技术走查这张图。最常见的是 [STRIDE](https://en.wikipedia.org/wiki/STRIDE_model)，它是由 Loren Kohnfelder 和 Praerit Garg 在 Microsoft 创建的。每一个字母指明一个威胁类别以及它所违反的安全属性：
   - **假冒**（Spoofing）违反身份验证。
   - **篡改**（Tampering）违反完整性。
   - **抵赖**（Repudiation）违反[不可否认性](https://en.wikipedia.org/wiki/Non-repudiation)：某人否认了一个操作，而你无法证明事实并非如此。
   - **信息泄露**（Information disclosure）违反机密性。
   - **拒绝服务**（Denial of service）违反可用性。
   - **权限提升**（Elevation of privilege）违反授权。
   其他技术包括[攻击树](https://en.wikipedia.org/wiki/Attack_tree)、滥用用例、杀伤链，以及针对隐私威胁的 LINDDUN。
3. **我们要对此做些什么？** 为每一个威胁选择一个应对方式：用一项控制措施缓解它，通过移除功能或数据消除它，把它转移给更合适的一方（一个支付提供商、一家保险公司），或者接受它并写下原因。
4. **我们做得好吗？** 检查每一个威胁都有一个决定，缓解措施变成了工单和测试，并且模型在下一次变更之后仍然与系统相符。

参与者有：

- **系统模型**：图及其元素清单，与代码保持紧密。
- **威胁目录**：为搜索提供结构的技术（STRIDE、攻击树）。
- **威胁登记册**：每一个威胁，连同它所影响的元素、评级、应对方式、负责人和状态。
- **参与者**：构建这个功能的工程师、一位主持人，以及最好还有一位有安全经验的人。构建者是最重要的；他们知道问题藏在哪里。

一种有用的细化是**按元素的 STRIDE**。并非每一个类别都适用于每一个元素：外部实体主要面临假冒和抵赖；数据流面临篡改、信息泄露和拒绝服务；数据存储面临篡改、信息泄露、拒绝服务，以及在它们保存日志时的抵赖；进程则面临全部六种。跨越一个信任边界之处正是威胁集中的地方，所以从那里开始。

## 结构

```mermaid
flowchart LR
    Customer([Customer browser])
    Agent([Support agent])
    Provider([Payment provider])
    subgraph Internet boundary
      Web[Web API]
    end
    subgraph Internal network
      Console[Support console]
      Refunds[Refund service]
      Ledger[(Ledger DB)]
      Audit[(Audit trail)]
    end
    Customer -- "refund request" --> Web
    Agent -- "manual refund" --> Console
    Web --> Refunds
    Console --> Refunds
    Refunds -- "charge reversal" --> Provider
    Provider -- "webhook" --> Refunds
    Refunds --> Ledger
    Refunds --> Audit
```

这张图就是问题一的模型。每一个跨越一个边界框的箭头都是一个询问所有相关 STRIDE 问题的地方。“客户到 Web API”引出了假冒（被盗的会话）和权限提升（为另一位客户的订单退款）。“支付提供商 webhook”引出了假冒（伪造的回调）和篡改。“客服控制台”引出了抵赖，这正是审计跟踪存储之所以出现在图上的原因。模型不需要漂亮；它需要足够准确，使团队一致认为它描述了这个系统。

## 示例

威胁模型通常存在于文档或工具中，但把一个轻量级的模型作为代码保存在服务旁边有两个优点：它与设计变更在同一个拉取请求中被评审，并且当一个威胁没有决定时，一项构建检查可以失败。这个 TypeScript 草图从模型中生成按元素的 STRIDE 候选项，并强制要求每一个候选项都经过了分类处理。

```typescript
type Stride =
  | "spoofing"
  | "tampering"
  | "repudiation"
  | "information-disclosure"
  | "denial-of-service"
  | "elevation-of-privilege";

type ElementKind = "external-entity" | "process" | "data-store" | "data-flow";

interface ModelElement {
  id: string;
  kind: ElementKind;
  description: string;
  crossesTrustBoundary?: boolean; // data flows: triage these first
  holdsLogs?: boolean;            // data stores that hold audit or log data
}

type Response =
  | { kind: "mitigate"; control: string; ticket: string }
  | { kind: "eliminate"; change: string }
  | { kind: "transfer"; to: string }
  | { kind: "accept"; rationale: string; approvedBy: string; reviewBy: string };

interface ThreatDecision {
  elementId: string;
  category: Stride;
  scenario: string;
  severity: "low" | "medium" | "high" | "critical";
  response: Response;
}

const applicable: Record<ElementKind, Stride[]> = {
  "external-entity": ["spoofing", "repudiation"],
  process: [
    "spoofing", "tampering", "repudiation",
    "information-disclosure", "denial-of-service", "elevation-of-privilege",
  ],
  "data-store": ["tampering", "information-disclosure", "denial-of-service"],
  "data-flow": ["tampering", "information-disclosure", "denial-of-service"],
};

export function candidateThreats(elements: ModelElement[]): Array<{ elementId: string; category: Stride }> {
  return elements.flatMap((element) => {
    const categories = [...applicable[element.kind]];
    if (element.kind === "data-store" && element.holdsLogs) categories.push("repudiation");
    return categories.map((category) => ({ elementId: element.id, category }));
  });
}

export function untriaged(elements: ModelElement[], decisions: ThreatDecision[]): string[] {
  const decided = new Set(decisions.map((d) => `${d.elementId}:${d.category}`));
  return candidateThreats(elements)
    .map((t) => `${t.elementId}:${t.category}`)
    .filter((key) => !decided.has(key));
}

export function expiredAcceptances(decisions: ThreatDecision[], today: Date): ThreatDecision[] {
  return decisions.filter(
    (d) => d.response.kind === "accept" && new Date(d.response.reviewBy) < today,
  );
}
```

退款功能的模型以及它的几个决定如下所示。服务测试套件中的一个测试把模型变成了一道关卡。

```typescript
const refundModel: ModelElement[] = [
  { id: "customer", kind: "external-entity", description: "Customer in a browser" },
  { id: "support-agent", kind: "external-entity", description: "Employee using the support console" },
  { id: "refund-service", kind: "process", description: "Validates and executes refunds" },
  { id: "ledger-db", kind: "data-store", description: "Orders, payments, refunds" },
  { id: "audit-store", kind: "data-store", description: "Append-only audit trail", holdsLogs: true },
  { id: "provider-webhook", kind: "data-flow", description: "Provider to refund service", crossesTrustBoundary: true },
];

const refundDecisions: ThreatDecision[] = [
  {
    elementId: "refund-service",
    category: "elevation-of-privilege",
    scenario: "Customer changes orderId in POST /refunds to refund another customer's order",
    severity: "critical",
    response: { kind: "mitigate", control: "Check order.customerId === session.customerId in the service, not the UI", ticket: "PAY-412" },
  },
  {
    elementId: "provider-webhook",
    category: "tampering",
    scenario: "Attacker posts a forged 'refund.succeeded' webhook",
    severity: "high",
    response: { kind: "mitigate", control: "Verify HMAC signature and timestamp; reject replays older than 5 minutes", ticket: "PAY-415" },
  },
  {
    elementId: "support-agent",
    category: "repudiation",
    scenario: "Agent issues a refund to an accomplice and denies it",
    severity: "high",
    response: { kind: "mitigate", control: "Write actor, reason, and amount to the audit trail; second approval above $500", ticket: "PAY-418" },
  },
  {
    elementId: "refund-service",
    category: "denial-of-service",
    scenario: "Bot floods refund requests to exhaust provider rate limits",
    severity: "medium",
    response: { kind: "accept", rationale: "Per-account rate limit at the gateway already caps this", approvedBy: "security-lead", reviewBy: "2027-06-30" },
  },
  // ...one decision per remaining candidate
];

// threat-model.test.ts
const missing = untriaged(refundModel, refundDecisions);
if (missing.length > 0) {
  throw new Error(`Threat model has untriaged threats: ${missing.join(", ")}`);
}
const stale = expiredAcceptances(refundDecisions, new Date());
if (stale.length > 0) {
  throw new Error(`Accepted risks need review: ${stale.map((d) => d.scenario).join("; ")}`);
}
```

代码不会替你找到威胁；那是人们在会议中做的事情。它所做的是让模型保持诚实。向模型中添加一个新的数据存储而不对它的威胁进行分类处理会破坏构建，而一个被接受的风险会悄悄地过期，而不是永远存在下去。

## 何时使用

- 你正在设计一个处理金钱、个人数据、凭据或特权操作的新系统、服务或功能。
- 一次变更添加或移动了一个信任边界：一个新的外部集成、一个公共端点、一个 webhook、一个新的租户模型，或者迁移到一个不同的网络。
- 你正在引入一种新的身份验证或授权机制。
- 合规或客户要求提供安全设计的证据（例如，许多安全开发框架期望有文档记录的威胁分析）。
- 在一次事件之后，找到与被利用的那个缺陷同类的缺陷。
- 在一次重大重构开始时，那时设计无论如何都是可以改变的。

## 何时不使用

- 作为安全团队在最后盖章的一次性关卡。一个在设计冻结之后才产生的模型只是记录风险，而不是降低风险。
- 对于一个现有信任边界之内、不涉及敏感数据的琐碎变更，例如一次文案修改或者一次行为完全相同的内部重构。只有当图发生变化时才更新现有的模型。
- 作为安全编码、依赖扫描或测试的替代品。威胁建模发现设计缺陷；它对一个库中的缓冲区溢出几乎无话可说。
- 当没有一个了解这个系统的人参加时。一个由外人根据文档构建的模型会遗漏真实的数据流。
- 为了产出一份包含每一种可以想象的攻击的全面目录。以对这个系统重要的、经过排序并带有决定的威胁为目标。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 尽早发现设计缺陷，那时修复代价低廉 | 占用工程时间，有些团队觉得这没有成效 |
| 给非专家一种可重复的方法（STRIDE、四个问题） | 质量在很大程度上取决于主持人和参与者 |
| 产生明确的、可评审的决定，包括被接受的风险 | 随着系统的变化，模型会过时 |
| 在整个团队中建立共同的安全理解 | 可能沦为没有后续行动的勾选框式文书工作 |
| 按照对这个系统的实际风险为安全工作排定优先级 | 评级是主观的；团队会为严重程度争论不休 |

核心矛盾在于全面性与可持续性之间。一个包含每一个元素和每一个类别的严格模型能捕获更多，但代价太高，以至于团队只做一次，之后再也不更新。一个为每一次有意义的变更所做的快速模型，每次会议捕获得更少，但能保持最新并成为一种习惯。偏向习惯。Shostack 自己的建议是，任何威胁建模都胜过没有，而为每一次重大的设计变更在白板前开一个小时的会议，一年下来会比一次变得过时的详尽演练发现更多真正的问题。

## 实现要点

- **从图开始，并为它争论。** 对系统看起来是什么样子的分歧本身就是一项发现。明确地标出信任边界。
- **为会议设定时间盒。** 每个功能六十到九十分钟效果很好。首先跨越边界逐个元素地进行。
- **记录决定，而不仅仅是威胁。** 一个没有应对方式、负责人和工单的威胁只是噪声。把缓解措施链接到工单，并在可能的情况下链接到测试。
- **让接受变得明确并且是暂时的。** 被接受的风险需要一位具名的批准人和一个复审日期，就像示例中那样。
- **在合适的时候使用 STRIDE 之外的东西。** 攻击树适合高价值的目标（“窃取资金”）；LINDDUN 适合隐私问题；滥用用例适合诸如退款和优惠券之类的业务逻辑。
- **与代码一起对模型进行版本管理。** 仓库中的一个模型会与设计在同一个拉取请求中被更新。诸如 OWASP Threat Dragon 和 Microsoft Threat Modeling Tool 之类的工具可以把模型存储为文件。
- **在变更之后重新检查。** 在设计评审中，以及在针对架构变更的[代码评审](../代码评审/)中，把“这次变更改变了图吗？”作为一个问题。
- **通过游戏化来教学。** 由 Shostack 创建的 Microsoft 的 Elevation of Privilege 卡牌游戏，是让一个团队起步的好方法。

## 已知应用

- Microsoft 把威胁建模作为它的安全开发生命周期（SDL）中的一项必需活动，并发布了免费的、围绕 STRIDE 构建的 Microsoft Threat Modeling Tool。
- OWASP 维护着 Threat Dragon，一个开源的威胁建模工具，以及 Threat Modeling Cheat Sheet。
- 威胁建模宣言（2020 年）由一群实践者撰写，其中包括 Adam Shostack，用以记录这一实践的共同价值观和原则。
- 来自鲁汶大学的 LINDDUN 把一种类似 STRIDE 的方法应用于隐私威胁。

## 相关模式

- [纵深防御](../纵深防御/)：威胁建模显示出在哪里只有单一的一项控制措施横亘在一个攻击者和一项资产之间，而那正是你添加层次的地方。
- [最小权限原则](../最小权限原则/)：许多权限提升威胁可以通过缩小每一个组件可以做的事情来缓解。
- [零信任架构](../零信任架构/)：当模型显示内部网络被当作一个它无法维护的信任边界时的应对方式。
- [完全仲裁](../完全仲裁/)：针对在每一条请求路径上发现的权限提升威胁的常用缓解措施。
- [输入验证](../输入验证/)：针对跨越一个边界的数据流上的篡改威胁的第一道缓解措施。
- [审计跟踪](../审计跟踪/)：针对抵赖威胁的标准缓解措施；威胁建模告诉你哪些操作需要它。
- [默认安全](../默认安全/)：把在配置中发现的许多威胁变得不成问题。
- [架构决策记录](../架构决策记录/)：被接受的风险以及重大缓解措施背后的理由的自然归宿。

## 参考文献与延伸阅读

- Adam Shostack，*Threat Modeling: Designing for Security*，Wiley，2014 年。关于这一实践的标准书籍，包括按元素的 STRIDE 和四个问题的框架。<https://shostack.org/books/threat-modeling-book>
- Adam Shostack，*Threats: What Every Engineer Should Learn from Star Wars*，Wiley，2023 年。
- Izar Tarandach 和 Matthew J. Coles，*Threat Modeling: A Practical Guide for Development Teams*，O'Reilly，2020 年。
- Frank Swiderski 和 Window Snyder，*Threat Modeling*，Microsoft Press，2004 年。
- Tony UcedaVélez 和 Marco M. Morana，*Risk Centric Threat Modeling: Process for Attack Simulation and Threat Analysis*，Wiley，2015 年。描述了 PASTA 方法。
- Bruce Schneier，“Attack Trees”，*Dr. Dobb's Journal*，1999 年 12 月。
- Threat Modeling Manifesto，2020 年。<https://www.threatmodelingmanifesto.org/>
- OWASP，“Threat Modeling Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html>
- Microsoft，“Microsoft Threat Modeling Tool”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool>
- Wikipedia，“STRIDE model”。<https://en.wikipedia.org/wiki/STRIDE_model>
