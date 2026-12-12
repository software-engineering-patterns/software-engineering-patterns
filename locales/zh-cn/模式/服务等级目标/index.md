---
title: 服务等级目标
slug: 服务等级目标
category: devops
kind: pattern
summary: 从用户的角度为一个服务必须有多可靠设定一个显式的、可度量的目标，并用这个目标来决定何时应当优先进行可靠性工作。
aliases:
  - SLO
tags:
  - site-reliability-engineering
  - observability
  - reliability
  - alerting
related:
  - 错误预算
  - 黄金信号
  - 合成监控
  - 应用指标
  - 运行手册
  - 无责事后复盘
  - 事件指挥
  - 金丝雀发布
---
# 服务等级目标

## 概要

服务等级目标（SLO）是为一个服务的行为中用户所关心的、可度量的某个方面设定的一个目标值，例如“在滚动的 28 天里，99.9% 的结账请求成功”或者“99% 的搜索请求在 300 毫秒之内返回”。度量是服务等级指标（SLI）；目标则是你们向自己承诺要保持在其之上的那条线。SLO 用一个产品和工程团队事先商定的数字，取代了诸如“高可用性”之类模糊的目标以及围绕每一条警报的争论。

## 别名

SLO。密切相关的术语有服务等级指标（SLI），也就是那个指标，以及[服务等级协议](https://en.wikipedia.org/wiki/Service-level_agreement)（SLA），也就是一份在未达成时会产生后果的合同。

## 意图

用用户体验来定义可靠性，持续地度量它，并给组织一个共享的、定量的“足够可靠”的阈值，使关于警报、发布速度和工程优先级的决定都来自数据而不是意见。

## 问题

一个支付平台有两百条警报。有些在 CPU 超过 80% 时触发，有些在出现任何 `5xx` 响应时触发，有些则针对队列深度。值班工程师一个晚上要被呼叫好几次，大部分都是一些会自行恢复的事情。与此同时，产品团队抱怨说“API 感觉不太稳定”，但没有人能说出它是在变好还是在变坏。当平台团队要求用一个季度来偿还可靠性债务时，领导层问服务现在有多可靠，以及它需要有多可靠。除了“它永远不应该宕机”之外，没有人能给出答案。

“永远不宕机”不是一个目标，而是一个愿望。[可用性](https://en.wikipedia.org/wiki/Availability)每多一个九，其代价都比上一个九高得多：冗余的地区、更慢更谨慎的发布、更多的值班负担。过了某个点之后，用户就分辨不出其中的差别了，因为他们自己的网络、设备和其他依赖失败得比你的服务更频繁。没有一个显式的目标，团队要么在没有人注意到的可靠性上花费过多，要么投入不足，直到一次大的中断迫使问题浮出水面，而警报度量的是机器的症状，而不是用户的痛苦。

## 背景与制约因素

- **用户评判的是服务，而不是它的组成部分。** 一个用户并不关心某个副本的 CPU 很高；他们关心的是他们的支付是否完成了，以及有多快。
- **完美的可靠性是错误的目标。** 每多一个九都会花费更多，并拖慢功能的交付。SRE 书中“Embracing Risk”一章论证了 100% 几乎从来都不是正确的可靠性目标。
- **可靠性与速度相互竞争。** 每一次变化都有可能破坏某些东西。一个团队需要一种方式来决定此时此刻可以接受多少风险。
- **指标很廉价；有意义的指标则不然。** 收集数千个时间序列很容易，而挑选出少数几个反映用户满意度的则很难。
- **不同的用户需要不同的东西。** 交互式的结账需要低延迟；夜间的结算批处理需要完整性和新鲜度。
- **目标必须经过商定。** 一个只有工程师相信的 SLO，会在它第一次与一个上线日期发生冲突时被忽略。

## 解决方案

为每一个服务挑选少数几个跟踪用户体验的 SLI，为每一个 SLI 设定一个在某个时间窗口内的目标，持续地度量它们，并根据结果采取行动。

推荐的 SLI 形式是好事件与有效事件的比率，以百分比表示，*Site Reliability Workbook* 自始至终都在使用这种形式：

- **可用性**：成功的请求除以有效的请求。
- **延迟**：快于一个阈值的请求除以有效的请求。在[百分位数](https://en.wikipedia.org/wiki/Percentile)上使用阈值，而不是平均值，因为平均值会隐藏缓慢的尾部。
- **新鲜度**：返回在最近 N 分钟之内更新过的数据的读取除以所有的读取。
- **正确性**或**完整性**：对于流水线，被正确处理的记录除以被处理的记录。

参与者有：

- **SLI 规格**：用平实的语言说明什么算作一个好事件、什么算作一个有效事件。例如，“一个结账 API 请求如果在 500 毫秒之内返回一个非 `5xx` 的状态，就是好的；健康检查和来自内部负载测试的请求是无效的。”
- **SLI 实现**：在哪里进行度量：负载均衡器日志、应用指标、客户端遥测，或者[合成监控](../合成监控/)探测。在离用户越近的地方进行度量就越准确，通常也越困难。
- **目标和窗口**：目标值（99.9%）以及它所适用的时间段，通常是滚动的 28 天或 30 天。
- **利益相关方和策略**：产品负责人、服务团队，以及常常还有值班团队，就目标以及未达成目标时会发生什么达成一致。这份协议就是[错误预算](../错误预算/)策略。
- **报告和警报**：仪表盘显示在窗口内的达成情况；当服务过快地消耗它被允许的不可靠性时，警报就会触发。

SLO 位于 SLI 与任何 SLA 之间。SLA 是一份带有退款或罚款的外部合同，它应当比内部的 SLO 更宽松，使你在欠客户钱之前就能注意到问题并作出反应。

## 结构

```mermaid
flowchart LR
    Users[User requests] --> LB[Load balancer and services]
    LB --> Events[(Request events: status, latency)]
    Events --> SLI["SLI: good events / valid events"]
    SLO["SLO: 99.9% over 28 days"] --> Eval{Attainment vs objective}
    SLI --> Eval
    Eval --> Dash[Dashboards and reports]
    Eval --> Alerts[Burn-rate alerts]
    Eval --> Policy[Error budget policy]
    Policy --> Decisions[Release pace and priorities]
```

请求事件从服务路径流入一个指标系统。SLI 被计算为一个窗口内的比率，并与目标进行比较。这个比较结果提供给三个使用者：给人看的仪表盘和报告、给值班人员的警报，以及错误预算策略，后者把这个数字转化为关于发布和优先级的决定。

## 示例

把 SLO 定义为代码，能让它们保持可审查、有版本，并在仪表盘和警报之间保持一致。下面的 TypeScript 为一个支付 API 声明了 SLO，根据每分钟的计数器计算 SLI，并报告达成情况和剩余的预算。在生产环境中，计数器会来自你的指标后端；这里为了让逻辑保持可见，它们是一个内存中的数组。

```typescript
type SliKind = "availability" | "latency";

interface SloDefinition {
  id: string;
  service: string;
  description: string;
  kind: SliKind;
  objective: number;        // for example 0.999
  windowDays: number;       // rolling window
  latencyThresholdMs?: number;
}

// One row per minute, as exported by the metrics pipeline.
interface MinuteCounters {
  minute: Date;
  validRequests: number;    // excludes health checks and synthetic load tests
  serverErrors: number;     // 5xx responses and timeouts
  fasterThan: Record<number, number>; // threshold in ms -> requests under it
}

interface SloReport {
  sloId: string;
  sli: number;
  objective: number;
  met: boolean;
  goodEvents: number;
  validEvents: number;
  budgetRemaining: number;  // fraction of allowed bad events still unused, may go negative
}

const paymentSlos: readonly SloDefinition[] = [
  {
    id: "payments-create-availability",
    service: "payments-api",
    description: "POST /payments returns a non-5xx response",
    kind: "availability",
    objective: 0.999,
    windowDays: 28,
  },
  {
    id: "payments-create-latency",
    service: "payments-api",
    description: "POST /payments completes within 500 ms",
    kind: "latency",
    objective: 0.99,
    windowDays: 28,
    latencyThresholdMs: 500,
  },
];

function goodEvents(slo: SloDefinition, row: MinuteCounters): number {
  if (slo.kind === "availability") return row.validRequests - row.serverErrors;
  const threshold = slo.latencyThresholdMs;
  if (threshold === undefined) throw new Error(`${slo.id}: latency SLO needs a threshold`);
  return row.fasterThan[threshold] ?? 0;
}

export function evaluate(slo: SloDefinition, rows: readonly MinuteCounters[], now: Date): SloReport {
  const windowStart = now.getTime() - slo.windowDays * 24 * 60 * 60 * 1000;
  let good = 0;
  let valid = 0;
  for (const row of rows) {
    if (row.minute.getTime() < windowStart || row.minute > now) continue;
    good += goodEvents(slo, row);
    valid += row.validRequests;
  }
  // No traffic means no evidence of unreliability.
  const sli = valid === 0 ? 1 : good / valid;
  const allowedBad = (1 - slo.objective) * valid;
  const actualBad = valid - good;
  return {
    sloId: slo.id,
    sli,
    objective: slo.objective,
    met: sli >= slo.objective,
    goodEvents: good,
    validEvents: valid,
    budgetRemaining: allowedBad === 0 ? 1 : 1 - actualBad / allowedBad,
  };
}
```

一个每周运行的作业对每一个 SLO 进行求值，并把一份简短的报告发布到团队的频道中。同样的定义也驱动着警报规则，所以报告和呼叫器对于“可靠”意味着什么从来不会有分歧。

```typescript
declare function loadMinuteCounters(service: string, days: number): Promise<MinuteCounters[]>;
declare function postToChannel(channel: string, text: string): Promise<void>;

const pct = (x: number, digits = 3) => `${(x * 100).toFixed(digits)}%`;

async function weeklySloReport(): Promise<void> {
  const now = new Date();
  const rows = await loadMinuteCounters("payments-api", 28);
  const lines = paymentSlos.map((slo) => {
    const r = evaluate(slo, rows, now);
    const status = r.met ? "OK" : "MISSED";
    return `${status} ${slo.description}: ${pct(r.sli)} vs ${pct(r.objective, 1)}, budget left ${pct(r.budgetRemaining, 0)}`;
  });
  await postToChannel("#payments-reliability", ["Payments SLOs, last 28 days", ...lines].join("\n"));
}

await weeklySloReport();
// OK POST /payments returns a non-5xx response: 99.962% vs 99.9%, budget left 62%
// MISSED POST /payments completes within 500 ms: 98.870% vs 99.0%, budget left -13%
```

输出讲述了一个清晰的故事：服务的可用性足够了，但太慢了，而延迟预算已经耗尽。根据团队的错误预算策略，下一个冲刺的首要任务是延迟方面的工作，而这是在任何人知道哪一个 SLO 会未能达成之前就已经商定好的。

## 何时使用

- 一个服务有用户（人或其他服务），而你可以定义和度量他们的体验。
- 团队争论应当优先进行可靠性工作还是功能工作，并且需要一种商定的方式来作出决定。
- 值班人员被针对原因（CPU、内存、队列深度）的警报压得喘不过气来，而你希望改为针对用户可见的症状发出警报。
- 你提供或依赖于一个 SLA，并且需要一个比合同更严格的内部预警目标。
- 你正在采用渐进式交付，并且需要一道发布关卡，例如“如果一次[金丝雀发布](../金丝雀发布/)损害了 SLI，就不要继续”。

## 何时不使用

- 对于一个只有少数几个用户、尚未有任何可靠性期望的原型或内部工具。非正式地观察它，并在它变得重要时再定义 SLO。
- 当没有人会根据结果采取行动时。一个没有策略、也没有一个尊重它的团队的 SLO，只是一个仪表盘，而不是一个目标。
- 当你还无法度量任何接近用户体验的东西时。先修复监测，从[黄金信号](../黄金信号/)开始；一个针对 CPU 使用率的 SLO 只是换了一个新名字的、基于原因的警报。
- 作为与客户之间的合同。那是一个 SLA，带有法律和财务条款；让 SLO 保持为内部的、更严格的目标。
- 针对你所拥有的每一个指标。每一个用户旅程有超过少数几个 SLO，会分散注意力，并让策略无法执行。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 给产品和工程团队一个关于“足够可靠”的共享定义 | 挑选好的 SLI 和目标需要实实在在的努力和迭代 |
| 让警报专注于用户可见的症状，减少了噪声 | 一个选择不当的 SLI 可能在用户受苦的时候仍然是绿色的 |
| 让可靠性的趋势随着时间变得可见和可比较 | 需要在靠近用户的地方进行可信的度量 |
| 用数据来证明可靠性投入的合理性 | 目标可能会变得政治化，被设定为好看，而不是反映用户的情况 |
| 让团队在服务健康时可以更快地前进 | 滚动窗口反应缓慢；一次大的中断会在好几个星期里影响这个数字 |

核心矛盾在于精确与意义之间。最容易度量的 SLI，例如服务端的成功率，离用户最远，而最有意义的 SLI，例如客户端的旅程成功率，则最难可靠地度量。目标本身也有同样的矛盾：设得太高，你会在对用户毫无益处的情况下冻结开发；设得太低，用户会在数字变红之前就离开。从一个你今天就能度量的 SLI 以及一个接近当前表现的目标开始，然后随着你了解到用户实际上会注意到什么，逐步收紧两者。

## 实现要点

- **从当前的表现开始。** 度量几个星期，然后把目标设定得略低于你所达到的水平，除非用户现在明显不满意。*Site Reliability Workbook* 建议进行迭代，而不是为第一个数字绞尽脑汁。
- **先用平实的语言编写规格。** “一个好事件是……”能解决仪表盘无法解决的争论。
- **对于运维，优先使用滚动窗口；对于报告，优先使用日历窗口。** 一个滚动的 28 天窗口总是包含每一个工作日各四次，这避免了每周季节性造成的假象。
- **排除不是用户流量的东西。** 健康检查、负载测试和合成检查会扭曲比率。显式地决定客户端错误（`4xx`）是被排除在外，还是算作好事件。
- **注意低流量的情况。** 在一天只有一百个请求的情况下，一次失败就是 1% 的下降。使用更长的窗口、聚合相关的服务，或者添加合成流量。
- **针对消耗速率发出警报，而不是针对 SLI 的下降。** 当预算被消耗得足够快、很快就会耗尽时进行呼叫。[错误预算](../错误预算/)页面介绍了其中的计算。
- **定期审查 SLO。** 每个季度以及在重大事故之后重新审视目标。一次未达成的 SLO 是[无责事后复盘](../无责事后复盘/)的一个自然的输入。
- **把它们保存为代码。** 有好几个工具让你可以用 YAML 或代码声明 SLO，并从同一个来源生成记录规则、仪表盘和警报。

## 已知应用

- Google 的 SRE 组织使用 SLO 和错误预算来管理发布与可靠性之间的平衡，正如 SRE 系列书籍中所描述的那样。
- Google Cloud Monitoring、Datadog、Dynatrace、New Relic 和 Grafana 都把 SLO 定义和消耗速率警报作为产品功能来提供。
- Microsoft 的 Azure Well-Architected Framework 建议围绕用户流程定义可靠性目标和健康模型。
- 诸如 Sloth 和 Pyrra 之类的开源项目从 SLO 规格生成 Prometheus 的记录规则和警报规则，而 OpenSLO 项目定义了一种与厂商无关的 SLO 规格格式。

## 相关模式

- [错误预算](../错误预算/)：一个 SLO 所隐含的被允许的不可靠性，再加上花费它的策略；SLO 和预算是同一份协议的两个方面。
- [黄金信号](../黄金信号/)：SLI 的良好起点，尤其是错误和延迟。
- [合成监控](../合成监控/)：低流量服务和外部路径的 SLI 数据的一个来源。
- [应用指标](../应用指标/)：计算 SLI 所依据的监测。
- [金丝雀发布](../金丝雀发布/)：把金丝雀的 SLI 与基线进行比较，以决定是否继续。
- [运行手册](../运行手册/)：每一条基于 SLO 的警报都应当链接到一份解释如何响应的运行手册。
- [事件指挥](../事件指挥/)：一个快速消耗的 SLO 常常是宣布一次事件的触发条件。
- [无责事后复盘](../无责事后复盘/)：一次重大的 SLO 未达成是一个常见的事后复盘触发条件。

## 参考文献与延伸阅读

- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering: How Google Runs Production Systems*，O'Reilly，2016 年，第 4 章，“Service Level Objectives”。<https://sre.google/sre-book/service-level-objectives/>
- 同一本书，第 3 章，“Embracing Risk”。<https://sre.google/sre-book/embracing-risk/>
- Betsy Beyer、Niall Richard Murphy、David K. Rensin、Kent Kawahara 和 Stephen Thorne（编），*The Site Reliability Workbook: Practical Ways to Implement SRE*，O'Reilly，2018 年，第 2 章，“Implementing SLOs”。<https://sre.google/workbook/implementing-slos/>
- 同一本工作手册，第 5 章，“Alerting on SLOs”。<https://sre.google/workbook/alerting-on-slos/>
- Alex Hidalgo，*Implementing Service Level Objectives: A Practical Guide to SLIs, SLOs, and Error Budgets*，O'Reilly，2020 年。
- Google Cloud 博客，“SRE fundamentals: SLAs vs SLOs vs SLIs”。<https://cloud.google.com/blog/products/devops-sre/sre-fundamentals-slis-slas-and-slos>
- Microsoft，“Architecture strategies for defining reliability targets”，Azure Well-Architected Framework。<https://learn.microsoft.com/en-us/azure/well-architected/reliability/metrics>
- Wikipedia，“Service-level objective”。<https://en.wikipedia.org/wiki/Service-level_objective>
