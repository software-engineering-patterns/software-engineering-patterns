---
title: 开发者体验调查
slug: 开发者体验调查
category: organizational
kind: pattern
summary: 定期地、以保密的方式询问工程师，他们的工具、流程和环境如何帮助或阻碍他们的工作，并把答案与系统数据结合起来，用于选择和验证改进。
aliases:
  - DevEx 调查
  - 开发者满意度调查
  - 工程满意度调查
  - DevEx survey
  - Developer satisfaction survey
  - Engineering satisfaction survey
tags:
  - developer-productivity
  - measurement
  - feedback
  - platform-engineering
related:
  - 自产自用
  - 平台团队
  - 黄金路径
  - 回顾会议
  - 可持续节奏
  - 赋能团队
  - 实践社区
  - 服务等级目标
---
# 开发者体验调查

## 概要

开发者体验调查以一个固定的日程和一组稳定的问题询问工程师，他们的工作感觉如何：他们的反馈循环有多快，他们的工具增加了多少摩擦，他们多久能有一段不被打断的时间，以及他们有多满意。结果按团队和领域进行汇总，随时间进行比较，并与诸如构建时间之类的系统数据一起解读。关键在于决定接下来修复什么，并检查上一次的修复是否奏效。

## 别名

DevEx 调查（DevEx survey）、开发者满意度调查（developer satisfaction survey）、工程满意度调查（engineering satisfaction survey）。有些公司会给自己的调查起一个内部品牌名称；形式是一样的。

## 意图

度量[开发者生产力](https://en.wikipedia.org/wiki/Developer_productivity)中只有开发者才能报告的那些部分（摩擦、打断、信心、满意度），使在工具和流程上的投入能够用在消除最多痛苦的地方，并使你能够判断它是否做到了这一点。

## 问题

设想一个 400 人的工程组织，其中有一个[平台团队](../平台团队/)负责 CI（持续集成）、本地开发环境以及部署工具。领导层向平台团队提出了一个合理的问题：“下个季度我们应该在哪里投入，我们又如何知道它是否有帮助？”

平台团队有仪表盘。CI 的中位时长是十一分钟。部署频率很健康。拉取请求大约一天就能合并。按照这些数字，一切看起来都很好，而团队很想把这个季度花在一次它觉得很有意思的迁移上。

但这些数字遗漏了工程师们在走廊谈话中实际抱怨的东西：本地环境要花半天时间才能搭建起来，并且每次依赖更新之后都会坏掉；不稳定的端到端测试迫使人们重新运行，所以*体验到的* CI 时间更接近四十分钟；内部服务的文档分散各处；而移动团队要等两天才能得到一位超负荷的唯一评审者的代码评审。其中一些对遥测数据来说是不可见的，因为它们发生在笔记本电脑上或者人们的头脑中。另一些是可见的，但被平均值淹没了。而走廊里最响亮的声音并不是一个有代表性的样本：他们只是碰巧坐在平台团队附近的人。

你需要一种方式，以一种可以在团队之间和随时间进行比较的形式，一致地听到每一个人的声音，而又不把它变成一次绩效评估。

## 背景与制约因素

- **活动指标很容易收集，也很容易被误读。** 提交、拉取请求和代码行数几乎说明不了人们是否能够做出好的工作，而且正如[古德哈特定律](https://en.wikipedia.org/wiki/Goodhart%27s_law)所预测的那样，它们会招致投机取巧。
- **有些摩擦只有感受到它的人才能看到。** 认知负荷、打断以及令人困惑的文档，不会在系统日志中留下任何痕迹。
- **感知与系统数据会不一致，而两者都是有信息量的。** 一个工程师们不信任的快速构建仍然是一个问题。
- **诚实的回答需要安全感。** 如果人们担心被识别出来，他们就不会报告一位糟糕的经理或者一项令人厌恶的命令。
- **调查疲劳是真实存在的。** 冗长或频繁的调查会得到低回复率和草率的回答。
- **询问会带来一项义务。** 一个结果消失得无影无踪的调查会教会人们，回答是毫无意义的，而下一次的回复率会显示出这一点。

## 解决方案

开展一项简短的、定期的、保密的调查，其中有一组稳定的核心问题，按团队和开发者工作流程的领域对它进行分析，并通过公开地根据它所揭示的东西采取行动来闭合循环。

Forsgren 及其同事提出的 SPACE 框架（满意度与幸福感、绩效、活动、沟通与协作、效率与心流）认为，生产力无法用一个指标来衡量，而应当跨越好几个维度进行度量，把来自人的感知数据与来自工具的系统数据结合起来。Noda、Storey、Forsgren 和 Greiler 后来提出的 DevEx 框架，把调查的重点缩小到了开发者直接体验到的三个维度：**反馈循环**（你多快能知道某样东西是否可行）、**认知负荷**（为了完成工作你必须在头脑中记住多少东西），以及**心流状态**（你多久能不被打断地工作）。

参与者有：

- **调查负责人**：通常是一个平台团队、开发者生产力团队或[赋能团队](../赋能团队/)，并有一位工程领导层中的发起人。
- **调查问卷**：15 到 30 个问题，大多采用[李克特量表](https://en.wikipedia.org/wiki/Likert_scale)，每一个问题都对应于一个维度和一个工作流程领域（构建、测试、评审、部署、文档、值班），外加一两个开放式文本问题。核心问题保持固定，使趋势有意义。
- **受访者**：所有工程师，以一个可预测的节奏受邀，通常是每季度一次或每年两次。
- **保密层**：为了汇总而收集团队归属信息，但从不报告人数低于某个最小规模的群组，这个想法与 [k-匿名性](https://en.wikipedia.org/wiki/K-anonymity)相关。
- **分析**：按问题、按团队、按领域计算的好评度分数，与上一轮进行比较，并与系统指标（CI 时长、不稳定测试的比率、评审延迟）关联起来。
- **行动循环**：公布的结果、少数几项被承诺的改进，以及在下一轮中进行的跟进，以检查分数是否发生了变化。

这项调查是一种诊断，而不是一块记分牌。它告诉你该去哪里看，而后续的工作（访谈、遥测、对相关工具进行[自产自用](../自产自用/)）会告诉你该改变什么。

## 结构

```mermaid
flowchart LR
    Design["Stable question set\nmapped to dimensions and areas"] --> Run["Run survey\n(quarterly, confidential)"]
    Run --> Agg["Aggregate by team and area\n(suppress small groups)"]
    Telemetry["System data:\nCI time, flaky tests, review latency"] --> Agg
    Agg --> Pick["Pick top 2 or 3 friction points"]
    Pick --> Act["Improve tooling or process"]
    Act --> Share["Publish results and commitments"]
    Share --> Run
```

这个循环从一份稳定的问卷开始，使每一轮都可以与上一轮进行比较。回答在一个没有人能够被识别出来的层级上进行汇总，然后与同一领域的遥测数据关联起来。负责人选择少数几个要着手处理的摩擦点，公开地说明这一点，并在下一轮中检查这些分数是否有所改善。这个循环就是这个模式；一次性的调查只是一次民意测验。

## 示例

下面的 TypeScript 对一轮调查进行了建模：对应于 DevEx 维度和工作流程领域的问题、保密的回答、带有小群组屏蔽的按团队汇总、轮次之间的比较，以及一份把调查好评度与遥测数据关联起来的、排好序的摩擦点列表。

```typescript
type Dimension = "feedback-loops" | "cognitive-load" | "flow-state" | "satisfaction";
type Area = "local-dev" | "ci" | "code-review" | "deploy" | "docs" | "on-call";
type Likert = 1 | 2 | 3 | 4 | 5;

interface Question {
  id: string;
  text: string;
  dimension: Dimension;
  area: Area;
}

interface Response {
  respondentTeam: string; // no individual identifier is stored
  answers: Record<string, Likert | undefined>; // undefined means skipped
}

interface AreaTelemetry {
  area: Area;
  metric: string;
  value: number;
  unit: string;
}

interface Score {
  favorable: number; // share of 4s and 5s, 0..1
  responses: number;
}

const MIN_GROUP_SIZE = 5;

function score(values: readonly Likert[]): Score {
  const favorable = values.filter((v) => v >= 4).length;
  return { favorable: values.length ? favorable / values.length : 0, responses: values.length };
}

export class SurveyRound {
  constructor(
    public readonly id: string,
    private readonly questions: readonly Question[],
    private readonly responses: readonly Response[],
  ) {}

  private answersFor(questionId: string, team?: string): Likert[] {
    return this.responses
      .filter((r) => team === undefined || r.respondentTeam === team)
      .map((r) => r.answers[questionId])
      .filter((a): a is Likert => a !== undefined);
  }

  byQuestion(): Map<string, Score> {
    return new Map(this.questions.map((q) => [q.id, score(this.answersFor(q.id))]));
  }

  // Teams below the minimum size are reported as suppressed, never as numbers.
  byTeam(questionId: string): Map<string, Score | "suppressed"> {
    const teams = new Set(this.responses.map((r) => r.respondentTeam));
    const result = new Map<string, Score | "suppressed">();
    for (const team of teams) {
      const values = this.answersFor(questionId, team);
      result.set(team, values.length < MIN_GROUP_SIZE ? "suppressed" : score(values));
    }
    return result;
  }

  frictionRanking(previous: SurveyRound | undefined, telemetry: readonly AreaTelemetry[]) {
    const now = this.byQuestion();
    const before = previous?.byQuestion();
    return this.questions
      .map((q) => {
        const current = now.get(q.id)!;
        const prior = before?.get(q.id);
        return {
          question: q.text,
          area: q.area,
          dimension: q.dimension,
          favorable: Math.round(current.favorable * 100),
          change: prior ? Math.round((current.favorable - prior.favorable) * 100) : undefined,
          telemetry: telemetry.filter((t) => t.area === q.area).map((t) => `${t.metric}: ${t.value} ${t.unit}`),
        };
      })
      .sort((a, b) => a.favorable - b.favorable);
  }
}
```

下面是平台团队在花了一个季度处理不稳定测试之后，把第四季度的结果与第三季度放在一起解读。

```typescript
const questions: Question[] = [
  { id: "ci-trust", text: "I trust CI results without rerunning them", dimension: "feedback-loops", area: "ci" },
  { id: "local-setup", text: "I can get a working local environment quickly", dimension: "feedback-loops", area: "local-dev" },
  { id: "docs-find", text: "I can find documentation for services I depend on", dimension: "cognitive-load", area: "docs" },
  { id: "focus", text: "I regularly get two or more hours of uninterrupted focus time", dimension: "flow-state", area: "on-call" },
];

declare function loadResponses(roundId: string): Promise<Response[]>;
declare function loadTelemetry(): Promise<AreaTelemetry[]>;

const [q3Responses, q4Responses, telemetry] = await Promise.all([
  loadResponses("2026-Q3"),
  loadResponses("2026-Q4"),
  loadTelemetry(), // for example: { area: "ci", metric: "flaky rerun rate", value: 4, unit: "%" }
]);

const q3 = new SurveyRound("2026-Q3", questions, q3Responses);
const q4 = new SurveyRound("2026-Q4", questions, q4Responses);

for (const item of q4.frictionRanking(q3, telemetry)) {
  const delta = item.change === undefined ? "new" : `${item.change >= 0 ? "+" : ""}${item.change} pts`;
  console.log(`${item.favorable}% favorable (${delta}) ${item.question} [${item.telemetry.join("; ")}]`);
}

for (const [team, s] of q4.byTeam("focus")) {
  console.log(team, s === "suppressed" ? "too few responses to report" : `${Math.round(s.favorable * 100)}%`);
}
```

有三个设计选择比代码本身更重要。回答携带的是一个团队，而不是一个人，并且小团队会被屏蔽，所以一个三人团队的经理无法反推出谁回答了什么。每一个问题都与一个领域相关联，使调查分数能够落在同一部分工作流程的遥测数据旁边，而那正是有意思的分歧出现的地方。而排名报告的是自上一轮以来的变化，因为这项调查的职责是告诉你，处理不稳定测试的工作是否真的改变了“我信任 CI 的结果”，而不是给出一个单一的分数。

## 何时使用

- 你有（或者即将资助）一项平台、工具或开发者生产力方面的工作，并且需要选择并论证它的优先事项。
- 系统指标看起来很健康，但工程师们报告了摩擦，或者你怀疑如果问他们，他们会这样报告。
- 组织足够大（几十位工程师或更多），以至于走廊谈话已经无法触及每一个人。
- 你希望检查一项改进，例如一条新的[黄金路径](../黄金路径/)或一个更快的构建，是否真的改变了工作的感受。
- 你希望及早地得到关于[可持续节奏](../可持续节奏/)方面问题的警告，例如打断的增加或满意度的下降。

## 何时不使用

- 在一个小到一次[回顾会议](../回顾会议/)或一次直接的谈话就能覆盖每一个人的团队中；一项正式的调查会增加开销，并且无法让回答保持保密。
- 当没有人有能力或权限根据结果采取行动时。开展一项你会忽视的调查，对信任造成的损害比不去询问还要大。
- 作为一种个人绩效的衡量标准，或者用来给团队相互排名。人们会策略性地作答，而数据将不再诚实。
- 作为系统指标的替代品。可靠性和延迟方面的目标属于一个[服务等级目标](../服务等级目标/)；这项调查是对遥测数据的补充，而不是它的替代。
- 当你需要快速回答一个具体的问题时。改为访谈几位工程师，或者观察某个人使用这个工具。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 捕捉到遥测数据看不到的摩擦 | 自我报告的数据会受到[回答偏差](https://en.wikipedia.org/wiki/Response_bias)和情绪的影响 |
| 触及每一位工程师，而不仅仅是声音最大的那些 | 花费每个人的时间，并且存在调查疲劳的风险 |
| 给出一个可以随时间进行比较的趋势 | 趋势需要一份稳定的问卷，这限制了对问题的修改 |
| 帮助确定工具投入的优先级并为之提供论证 | 很容易被误用为针对团队或经理的记分牌 |
| 表明领导层关心工作的感受 | 没有被付诸行动的结果会侵蚀信任以及未来的回复率 |

核心矛盾在于度量与信任之间。结果越是被用来评判（团队、经理、平台团队自身），回答就会变得越不诚实。结果受到的保护越多（汇总、屏蔽、不排名），数据的粒度就越粗。以有利于信任的方式解决这个矛盾：在采取行动的层级上（工作流程的一个领域、一组团队）进行报告，永远不要在个人层面上报告，并把这项调查的信誉花在可见的改进上，而不是花在比较上。

## 实现要点

- **让它保持简短。** 最多十到十五分钟。你添加的每一个问题都会降低完成率和回答的质量。
- **冻结一组核心问题。** 每一轮可以轮换几个针对当前话题的可选问题，但要让核心问题至少在一年之内保持稳定。
- **询问体验，而不是对人的看法。** “我能找到我所依赖的服务的文档”是可以付诸行动的；“平台团队很有帮助”则会招致政治。
- **在几个星期之内公布结果**，同时说明你将着手处理的两三件事情，并为每一件事情指定一位负责人。
- **把分数与遥测数据和访谈结合起来。** 当调查说 CI 不值得信任、而仪表盘说 CI 没问题时，这个差距本身就是发现。
- **留意回复率。** 不断下降的回复率本身就是一个结果，它通常意味着人们不再相信回答会带来改变。
- **注意[霍桑效应](https://en.wikipedia.org/wiki/Hawthorne_effect)和季节性。** 在重组之后以及在赶工期间，分数会下降；要进行同类比较。
- **利用社区进行更深入的挖掘。** 一个针对测试或前端工作的[实践社区](../实践社区/)，是探究一个分数为什么很低的好地方。

## 已知应用

- Google 在它发表于 *IEEE Software* 上的“Developer Productivity for Humans”专栏中，描述了开展一项定期的工程满意度调查、并把它与基于日志的指标结合起来的做法。
- DORA（DevOps Research and Assessment）项目自 2014 年以来每年开展大规模的调查，以 State of DevOps 报告的形式发布，而 *Accelerate* 背后的研究就是基于调查的。
- SPACE 和 DevEx 框架是由来自 Microsoft、GitHub 和维多利亚大学等机构的研究人员提出的，两者都推荐把调查数据作为一项核心输入。
- 许多运营内部开发者平台的公司会发布季度开发者调查，作为平台路线图的主要输入。

## 相关模式

- [自产自用](../自产自用/)：构建者亲身感受体验；调查则从其他每一个人那里听到它。
- [平台团队](../平台团队/)：调查结果最常见的负责人和使用者。
- [黄金路径](../黄金路径/)：针对调查发现的一种常见回应，它的采用情况应当在下一轮中体现出来。
- [回顾会议](../回顾会议/)：团队层面的、对话式的反馈；调查是组织层面的、定量的对应物。
- [可持续节奏](../可持续节奏/)：当节奏变得不可持续时，心流和满意度分数是早期的警告。
- [赋能团队](../赋能团队/)：对于那些需要辅导而不是工具的发现，它是一个付诸行动的好载体。
- [实践社区](../实践社区/)：一个调查并修复某一门具体手艺中的低分的地方。
- [服务等级目标](../服务等级目标/)：补充感知性调查数据的系统层面的目标。

## 参考文献与延伸阅读

- Nicole Forsgren、Margaret-Anne Storey、Chandra Maddila、Thomas Zimmermann、Brian Houck 和 Jenna Butler，“The SPACE of Developer Productivity: There's more to it than you think”，载于 *ACM Queue*，第 19 卷第 1 期，2021 年。<https://doi.org/10.1145/3454122.3454124>
- Abi Noda、Margaret-Anne Storey、Nicole Forsgren 和 Michaela Greiler，“DevEx: What Actually Drives Productivity”，载于 *ACM Queue*，2023 年。<https://doi.org/10.1145/3595878>
- Michaela Greiler、Margaret-Anne Storey 和 Abi Noda，“An Actionable Framework for Understanding and Improving Developer Experience”，载于 *IEEE Transactions on Software Engineering*，2022 年。
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。<https://itrevolution.com/product/accelerate/>
- DORA，研究项目和 State of DevOps 报告。<https://dora.dev/research/>
- Ciera Jaspan 和 Collin Green，“Developer Productivity for Humans”专栏，载于 *IEEE Software*，2022 年起。
- Tim Cochran，“Maximizing Developer Effectiveness”，martinfowler.com，2021 年。<https://martinfowler.com/articles/developer-effectiveness.html>
- Robert M. Groves、Floyd J. Fowler Jr.、Mick P. Couper、James M. Lepkowski、Eleanor Singer 和 Roger Tourangeau，*Survey Methodology*，第 2 版，Wiley，2009 年。
- Wikipedia，“Developer experience”。<https://en.wikipedia.org/wiki/Developer_experience>
