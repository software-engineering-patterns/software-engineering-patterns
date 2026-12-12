---
title: 错误预算
slug: 错误预算
category: devops
kind: pattern
summary: 把你的服务等级目标所允许的不可靠性当作一份预算，团队可以把它花在变化和风险上，并事先商定当它用完时会发生什么。
aliases:
  - 错误预算策略
  - Error Budget Policy
tags:
  - site-reliability-engineering
  - reliability
  - release-management
  - alerting
related:
  - 服务等级目标
  - 黄金信号
  - 金丝雀发布
  - 部署流水线
  - 功能开关
  - 无责事后复盘
  - 事件指挥
  - 持续部署
---
# 错误预算

## 概要

错误预算是一个[服务等级目标](../服务等级目标/)所允许的不可靠性的数量：在一个 99.9% 的可用性目标之下，窗口内 0.1% 的请求可以失败。团队不再把每一次失败都看作一次挫败，而是把那 0.1% 当作一份可以花在发布、实验和计划内维护上的预算。一份书面的错误预算策略说明了当预算几乎或完全用完时会有什么变化，通常是放慢或冻结有风险的发布，直到可靠性恢复为止。

## 别名

错误预算策略（Error Budget Policy），指的是关于在预算被消耗时应当做什么的那份协议。

## 意图

把交付功能与保持服务可靠之间的冲突变成一条共享的、定量的规则，使团队在服务健康时快速前进，而在用户受到伤害时自动地、无需谈判地转向可靠性工作。

## 问题

一个订阅制视频服务有一个希望每天都进行交付的产品团队，以及一个背着呼叫器的平台团队。在经历了一个出现三次中断的糟糕月份之后，平台团队要求进行一次发布冻结。产品团队表示反对：中断是由基础设施而不是功能造成的，而这个季度的目标依赖于交付。一位副总裁作出了决定，而两个团队都觉得这个决定是武断的。下个月，同样的争论再次上演，只是角色反了过来：服务已经完美地稳定了好几个星期，但一位紧张的发布经理仍然坚持对每一个变化进行两天的浸泡测试。

这种分歧实际上并不是关于事实的。两个团队都希望用户满意。他们所缺少的是对“多少不可靠性是可以接受的，我们已经用了多少？”这个问题的一个共享答案。没有它，每一个发布决定都会变成一场由那一周感受最强烈的人所驱动的谈判，而可靠性要么受到过度的保护（拖慢每一个人），要么保护不足（直到下一次大的中断）。

## 背景与制约因素

- **变化是中断的主要来源。** 很大一部分生产事故都紧随一次部署或配置变化之后，所以发布的节奏与可靠性是相互关联的。
- **一定的不可靠性是可以接受的。** 用户很少会注意到 99.99% 和 99.999% 之间的差别，而多出来的那个九的成本是巨大的。SRE 书中“Embracing Risk”一章正是出于这个原因引入了错误预算。
- **激励是相互背离的。** 开发者因为功能而受到奖励，运维人员则因为稳定而受到奖励。一个共享的指标能让它们重新对齐。
- **决定必须在危机之前作出。** 在一次中断期间商定的策略会受到恐惧和资历的影响。
- **并不是所有的失败都是自己造成的。** 依赖的中断、云提供商的事故以及流量激增也会花费预算。
- **警报需要一种紧迫感。** 一次一分钟的短暂故障和一次缓慢而持续的泄漏都很重要，但它们所处的时间尺度不同。

## 解决方案

根据 SLO 计算出错误预算，跟踪在 SLO 窗口内它被消耗了多少，并为各个阈值附上一份书面的策略。

计算很简单。如果目标是 `SLO`（例如 0.999），那么预算就是窗口内有效事件的 `1 - SLO`。在 30 天里有 5000 万个结账请求的情况下，一个 99.9% 的目标允许 50,000 个失败的请求。对于一个基于时间的可用性 SLO，30 天里的 99.9% 允许大约 43 分钟的完全不可用。

参与者有：

- **SLO**：预算所依据的目标和窗口。
- **预算跟踪器**：根据 SLI 持续地计算已消耗的和剩余的预算。
- **消耗速率警报**：消耗速率是预算被花费的速度，相对于恰好会在窗口结束时把它耗尽的那个速率而言。消耗速率为 1 会恰好在一个窗口之内用完全部预算；消耗速率为 14.4 会在大约两天之内耗尽一份 30 天的预算。*Site Reliability Workbook* 建议针对同时在一个长窗口和一个短窗口上度量的高消耗速率进行呼叫，并为缓慢的消耗开立工单。
- **错误预算策略**：一份由产品负责人、开发团队以及 SRE 或运维团队签署的文档。它说明在给定的阈值下会发生什么：例如，当预算耗尽时，在它恢复之前只能交付关键修复和安全补丁，而对于任何一次消耗了超过五分之一预算的单一事故，都需要进行一次事后复盘。
- **发布关卡**：[部署流水线](../部署流水线/)中读取剩余预算并执行策略的自动化。
- **升级路径**：当团队对于如何应用策略存在分歧时，由谁来作出决定。

预算并不是一个要花完的目标。一个总是在窗口结束时还剩下大部分预算的团队，可以负担得起更快的发布、更有风险的实验，或者重新考虑它的 SLO 是否太宽松了。

## 结构

```mermaid
flowchart TB
    SLI["SLI: good / valid events"] --> Tracker[Budget tracker]
    SLO["SLO 99.9% over 30 days"] --> Tracker
    Tracker --> Burn{Burn rate}
    Burn -->|">= 14.4 over 1 h and 5 min"| Page[Page on-call]
    Burn -->|">= 6 over 6 h and 30 min"| Page
    Burn -->|">= 1 over 3 days and 6 h"| Ticket[Open a ticket]
    Tracker --> Remaining{Budget remaining}
    Remaining -->|"> 0"| Ship[Normal releases]
    Remaining -->|"<= 0"| Freeze[Policy: critical fixes only]
    Freeze --> Work[Reliability work prioritized]
```

跟踪器把 SLI 与 SLO 结合起来，计算出两样东西。在成对的长窗口和短窗口上的消耗速率驱动着警报：快速的消耗会呼叫某个人，缓慢的消耗会开立一个工单。剩余的预算驱动着策略：只要还有预算，发布就会正常进行；当它被花完时，发布关卡只允许被豁免的变化，而团队的优先级会转向可靠性，直到滚动窗口恢复为止。

## 示例

下面的 TypeScript 为一个结账服务实现了这个模式的两个部分：采用 *Site Reliability Workbook* 中的阈值的多窗口、多消耗速率警报，以及一个应用团队的错误预算策略的发布关卡。

```typescript
interface WindowCounts { valid: number; bad: number }

interface CountsSource {
  // Counts of valid and bad events for the last N minutes.
  counts(service: string, minutes: number): Promise<WindowCounts>;
}

interface BurnRule {
  severity: "page" | "ticket";
  longMinutes: number;
  shortMinutes: number;
  burnRate: number;
}

// Thresholds for a 30-day window: 2% of budget in 1 hour, 5% in 6 hours, 10% in 3 days.
const burnRules: readonly BurnRule[] = [
  { severity: "page", longMinutes: 60, shortMinutes: 5, burnRate: 14.4 },
  { severity: "page", longMinutes: 360, shortMinutes: 30, burnRate: 6 },
  { severity: "ticket", longMinutes: 4_320, shortMinutes: 360, burnRate: 1 },
];

export class ErrorBudget {
  private readonly allowedErrorRate: number;

  constructor(
    private readonly service: string,
    objective: number,
    private readonly windowMinutes: number,
    private readonly source: CountsSource,
  ) {
    if (objective <= 0 || objective >= 1) throw new Error("objective must be between 0 and 1");
    this.allowedErrorRate = 1 - objective;
  }

  async burnRate(minutes: number): Promise<number> {
    const { valid, bad } = await this.source.counts(this.service, minutes);
    if (valid === 0) return 0;
    return bad / valid / this.allowedErrorRate;
  }

  // Fraction of the window's budget still unused; negative when overspent.
  async remaining(): Promise<number> {
    const { valid, bad } = await this.source.counts(this.service, this.windowMinutes);
    const allowed = valid * this.allowedErrorRate;
    return allowed === 0 ? 1 : 1 - bad / allowed;
  }

  // Both windows must exceed the threshold: the long one proves the burn is
  // significant, the short one proves it is still happening.
  async firingAlerts(): Promise<BurnRule[]> {
    const firing: BurnRule[] = [];
    for (const rule of burnRules) {
      const [long, short] = await Promise.all([this.burnRate(rule.longMinutes), this.burnRate(rule.shortMinutes)]);
      if (long >= rule.burnRate && short >= rule.burnRate) firing.push(rule);
    }
    return firing;
  }
}
```

发布关卡作为流水线中在生产部署之前的一个步骤运行。它编码了各个团队所签署的策略，包括其中的豁免，所以无论是在一个星期二的下午 3 点，还是在一次上线之前的那个星期五的下午 6 点，决定都是一样的。

```typescript
type ChangeKind = "feature" | "refactor" | "bug-fix" | "security" | "reliability";

interface ReleaseRequest { service: string; version: string; kind: ChangeKind; linkedIncident?: string }
interface GateDecision { allowed: boolean; reason: string }

const exemptWhenExhausted: ReadonlySet<ChangeKind> = new Set(["security", "reliability"]);

async function releaseGate(budget: ErrorBudget, request: ReleaseRequest): Promise<GateDecision> {
  const [remaining, alerts] = await Promise.all([budget.remaining(), budget.firingAlerts()]);
  const paging = alerts.some((a) => a.severity === "page");

  if (paging && !exemptWhenExhausted.has(request.kind)) {
    return { allowed: false, reason: "Budget is burning fast right now; only security and reliability fixes may ship." };
  }
  if (remaining <= 0 && !exemptWhenExhausted.has(request.kind)) {
    const fixesIncident = request.kind === "bug-fix" && request.linkedIncident !== undefined;
    if (!fixesIncident) {
      return { allowed: false, reason: `Error budget exhausted (${Math.round(remaining * 100)}%); see the error budget policy.` };
    }
  }
  return { allowed: true, reason: `Budget remaining: ${Math.round(remaining * 100)}%` };
}

declare const metrics: CountsSource;

const checkoutBudget = new ErrorBudget("checkout", 0.999, 30 * 24 * 60, metrics);
const decision = await releaseGate(checkoutBudget, { service: "checkout", version: "2024.11.3", kind: "feature" });
if (!decision.allowed) {
  console.error(decision.reason);
  process.exitCode = 1; // fail the pipeline step
}
```

工单规则使用的是三天之内为 1 的消耗速率：按照这个速度，预算恰好会在窗口结束时用完，这值得在工作时间内引起关注，但不值得在夜里进行呼叫。

## 何时使用

- 你有一个利益相关方都同意的、有意义的 SLO，而你希望它驱动决策，而不仅仅是驱动仪表盘。
- 开发和运维团队在发布节奏、冻结或优先级方面反复产生分歧。
- 值班警报充满噪声，而你希望只在用户可见的可靠性真正面临风险时才进行呼叫。
- 你频繁地部署，并且希望在变化开始伤害用户时有一个自动的、基于策略的刹车。
- 你需要用证据来证明可靠性投入或者减少流程的合理性。

## 何时不使用

- 在你拥有一个可信的 SLI 之前。一份根据一个不能反映用户情况的指标计算出来的预算，会充满信心地强制执行错误的行为。
- 当领导层不会遵守策略时。如果第一次预算耗尽就因为一次上线而被推翻，那么这个策略就只是一场表演；先解决协议的问题。
- 对于流量少到一个失败的请求就会让预算爆掉的服务。在执行一道关卡之前，使用更长的窗口、聚合服务，或者依赖[合成监控](../合成监控/)。
- 对于安全关键的系统，在那里一份失败的“预算”是不可接受的，例如医疗设备或飞行控制。它们需要不同的保障方法。
- 作为团队之间的一件武器。如果预算被用来分配责任而不是作出决定，它就会破坏它所依赖的[无责事后复盘](../无责事后复盘/)文化。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 用一条事先商定的规则取代了由意见驱动的发布争论 | 只和它所依据的 SLI 和 SLO 一样好 |
| 围绕对用户的影响让开发和运维的激励保持一致 | 当预算被外部原因花掉时，冻结可能会让重要的功能停滞不前 |
| 用发布的自由来奖励可靠性 | 需要高管的支持，才能在与一个截止日期的第一次冲突中幸存下来 |
| 消耗速率警报针对真实的用户影响进行呼叫，并减少了噪声 | 消耗速率的计算和多窗口警报比阈值警报更难理解 |
| 用一种共同的货币让事故的代价变得可见 | 团队可能会操纵 SLI 来保护他们的预算 |

核心矛盾在于规则与判断之间。错误预算的价值来自于它自动的、事先商定的性质：没有人需要赢得一场争论才能放慢脚步。然而，现实的情况包括由一个云提供商造成的中断、一次与一份合同绑定的上线，或者一份被一次不寻常的流量激增所耗尽的预算。一份好的策略会通过事先列出它的例外（例如，第三方的中断是否计算在内，以及谁可以批准一次性的例外），并记录每一次例外，来处理这些情况，使频繁的推翻变得可见，并触发对 SLO 或策略的审查。

## 实现要点

- **把策略写下来，并让各方签字。** *Site Reliability Workbook* 包含了一份示例错误预算策略，涵盖了目标、非目标、阈值、中断处理和升级。改编它，而不是在压力之下自己发明一份。
- **决定什么会花费预算。** 大多数团队会计算所有用户可见的失败，无论原因是什么，因为用户并不关心是谁的错。有些团队会排除已经宣布的依赖中断；只要写下来，任何一种选择都是可以的。
- **使用多窗口、多消耗速率的警报。** 一个单一的阈值要么对于快速的中断呼叫得太晚，要么对于缓慢的泄漏呼叫得太频繁。把一个长窗口与一个短窗口搭配起来，也能让警报在问题被修复之后迅速地重置。
- **让冻结具体化。** “冻结所有的变化”可能会阻止你恰恰需要的那些修复。豁免安全补丁、可靠性工作和回滚。
- **把预算输入到渐进式交付中。** 一次消耗预算的速度明显快于基线的[金丝雀发布](../金丝雀发布/)或[功能开关](../功能开关/)推出过程，应当自动地停止。
- **在回顾中审查消耗情况。** 查看哪些事故和哪些类型的变化消耗了最多的预算，并在那里进行投入。
- **注意未使用的预算。** 每一个窗口结束时都几乎剩下全部的预算，表明 SLO 太宽松了，或者团队过于谨慎，本可以更快地发布。
- **显式地处理计划内的维护。** 要么有意地把它安排为花费预算，要么在 SLI 的定义中把它排除在外，但不要让它处于模糊不清的状态。

## 已知应用

- Google SRE 引入了错误预算来平衡上线速度与可靠性，正如 *Site Reliability Engineering* 一书和工作手册中所描述的那样。
- Google Cloud Monitoring、Datadog、Grafana 以及其他可观测性产品会显示错误预算的消耗情况，并支持针对 SLO 的消耗速率警报。
- 诸如 Sloth 和 Pyrra 之类的开源 SLO 工具会根据 SLO 定义生成多窗口、多消耗速率的 Prometheus 警报规则。
- 许多采用 SRE 实践的组织都发布了以工作手册中的示例为蓝本的内部错误预算策略。

## 相关模式

- [服务等级目标](../服务等级目标/)：定义目标；错误预算是被允许的不足部分，以及花费它的策略。
- [黄金信号](../黄金信号/)：错误和延迟是通常被跟踪其预算的信号。
- [部署流水线](../部署流水线/)：把策略作为一道发布关卡来执行的天然位置。
- [持续部署](../持续部署/)：错误预算让团队可以在拥有一个自动刹车的同时持续地部署。
- [金丝雀发布](../金丝雀发布/)：限制一次糟糕的发布在被停止之前能消耗多少预算。
- [功能开关](../功能开关/)：让你可以在不重新部署的情况下关闭一个正在消耗预算的功能。
- [事件指挥](../事件指挥/)：一次快速的消耗常常会触发一次正式的事件响应。
- [无责事后复盘](../无责事后复盘/)：策略通常要求对消耗了很大一部分预算的事故进行一次事后复盘。

## 参考文献与延伸阅读

- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering: How Google Runs Production Systems*，O'Reilly，2016 年，第 3 章，“Embracing Risk”。<https://sre.google/sre-book/embracing-risk/>
- 同一本书，第 4 章，“Service Level Objectives”。<https://sre.google/sre-book/service-level-objectives/>
- Betsy Beyer、Niall Richard Murphy、David K. Rensin、Kent Kawahara 和 Stephen Thorne（编），*The Site Reliability Workbook: Practical Ways to Implement SRE*，O'Reilly，2018 年，第 5 章，“Alerting on SLOs”。<https://sre.google/workbook/alerting-on-slos/>
- 同一本工作手册，附录“Example Error Budget Policy”。<https://sre.google/workbook/error-budget-policy/>
- 同一本工作手册，第 2 章，“Implementing SLOs”。<https://sre.google/workbook/implementing-slos/>
- Alex Hidalgo，*Implementing Service Level Objectives: A Practical Guide to SLIs, SLOs, and Error Budgets*，O'Reilly，2020 年。
- Google Cloud 博客，“SRE fundamentals: SLAs vs SLOs vs SLIs”。<https://cloud.google.com/blog/products/devops-sre/sre-fundamentals-slis-slas-and-slos>
- Wikipedia，“Site reliability engineering”。<https://en.wikipedia.org/wiki/Site_reliability_engineering>
