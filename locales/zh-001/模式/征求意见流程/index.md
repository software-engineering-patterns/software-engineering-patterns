---
title: 征求意见流程
slug: 征求意见流程
category: organizational
kind: pattern
summary: 把重要的变化以书面文档的形式提出，让任何受到影响的人都可以在作出决定之前的一段设定时间里阅读并发表意见。
aliases:
  - RFC 流程
  - 征求讨论
  - 设计文档评审
  - RFC Process
  - Request for Discussion
  - Design Document Review
tags:
  - decision-making
  - documentation
  - architecture
  - collaboration
related:
  - 架构决策记录
  - 架构师也写代码
  - 代码评审
  - 内部开源
  - 委员会设计
  - 自行车棚效应
  - 分析瘫痪
  - 实践社区
---
# 征求意见流程

## 概要

征求意见（RFC）流程要求任何提出一项重要变化的人都把它写成一份文档，分发给每一个可能受到影响的人，并在作出决定之前的一段规定时间里收集意见。它的名字和精神借鉴自自 1969 年以来一直塑造着互联网的[征求意见](https://en.wikipedia.org/wiki/Request_for_Comments)（Request for Comments）系列文档。如果做得好，它能让一个不断成长的组织以公开的、异步的方式作出跨领域的决定，并留下书面的记录。

## 别名

RFC 流程（RFC Process）；在 Oxide Computer Company 被称为征求讨论（Request for Discussion，RFD）；在许多公司被称为设计文档或设计评审；在开源领域被称为增强提案（Python 的 PEP、Kubernetes 的 KEP）。

## 意图

在一项重要的决定被锁定之前，把散布在整个组织中的知识、反对意见和替代方案揭示出来，并让决策变得透明、包容和异步，而不是取决于谁参加了一次会议。

## 问题

一家电子商务公司已经从三个团队成长到了十五个团队。上个季度，结账团队决定为订单事件采用一种新的消息代理。他们在一次与自己的技术负责人和一位架构师进行的两小时会议中选定了它，然后就开始构建了。六个星期之后，仓储团队在被要求消费这些新事件时才发现了这个决定。他们已经把另一种代理作为标准，拥有针对它的运维运行手册，以及一个对它非常熟悉的值班轮换。数据平台团队在那之后又过了一个月才发现，当时他们的摄取作业无法读取新的格式。

没有人怀有恶意。结账团队与房间里的人一起作出了一个合理的决定。但这个房间太小了，而房间之外没有人知道正在作出一个决定。协调两种代理的代价长达好几个月。

相反的失败也同样常见：每一项跨团队的决定都要提交给一个每周召开一次的架构委员会，在那里少数几个日程繁忙的人成为了瓶颈，而决策的速度只能和委员会开会的频率一样快。

## 背景与制约因素

- **知识是分散的。** 了解某个约束的人，常常并不是作出决定的人。
- **会议无法扩展。** 同步的评审需要每个人同时有空，并且不会留下关于理由的书面记录。
- **写作能理清思路。** 许多提案在它们的作者把它们写下来的过程中就发生了变化，或者被放弃了。
- **开放会招来噪声。** 更多的评审者意味着更多的意见，包括离题的意见以及关于琐事的争论。
- **决策需要一个终点。** 没有截止日期或决策者的讨论会滑向[分析瘫痪](../分析瘫痪/)。
- **自主很重要。** 团队不应当为每一个选择都需要获得许可；只有影响到其他人的决策才应当经过一个更广泛的流程。

## 解决方案

为跨越团队边界或难以撤销的决策建立一个轻量级的书面流程：

1. **编写。** 提议者根据一个模板编写一份 RFC：问题、目标和非目标、提议的设计、已考虑的替代方案、风险、推出计划以及悬而未决的问题。
2. **发布。** RFC 被放到每个人都能找到的地方，通常是一个代码仓库（作为一个拉取请求）或一个共享的文档空间，并通知那些可能受到影响的人。
3. **讨论。** 任何人都可以在一个规定的评审期内发表意见。作者进行回答、修订，并记录下改变了什么。
4. **决定。** 一位被明确指定的决策者（在建议流程之下是作者本人，或者一个由少数几位批准者组成的小组，或者一个维护者团队）接受、拒绝或推迟这份提案。有些流程会增加一个最终意见期：一个被明确宣布的、简短的最后窗口，在那之后决定就会生效。
5. **记录。** RFC 的最终状态会被保留下来，而决策常常会被提炼为一份[架构决策记录](../架构决策记录/)。

参与者有：

- **作者**：拥有提案，推动讨论，并修订它。
- **评审者**：任何受到影响或者有相关知识的人；他们发表意见、提出顾虑并建议替代方案。
- **决策者**：对结果负责的人或小组，事先被指定。
- **引导人**（可选）：一位帮助作者应对流程、并让讨论保持在正轨上的资深人士。
- **RFC 代码仓库**：所有提案及其状态的可搜索的归宿。

互联网工程任务组（IETF）的流程记录在 RFC 2026 中，它表明这个想法可以扩展到数千名参与者。它的决策基于[粗略共识](https://en.wikipedia.org/wiki/Consensus_decision-making)而不是全体一致，正如 RFC 7282 所解释的那样：问题不在于是否每个人都同意，而在于是否每一个反对意见都被听取并得到了处理。企业中的 RFC 流程要轻量得多，但核心思想是相通的。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Draft: author writes from template
    Draft --> InReview: published and announced
    InReview --> InReview: comments and revisions
    InReview --> FinalComment: decider signals intent
    FinalComment --> Accepted: no new blocking concerns
    FinalComment --> InReview: new concern raised
    InReview --> Rejected
    InReview --> Postponed
    Accepted --> Implemented
    Implemented --> [*]
    Rejected --> [*]
    Postponed --> Draft: revisited later
```

一份草稿在被宣布时变为公开。评审是迭代的和异步的。当决策者认为讨论已经趋于一致时，他们会宣布一个带有提议结果的最终意见期。在那个窗口期间保持沉默就意味着确认决定；一个真正新的顾虑则会重新开启评审。被拒绝和被推迟的 RFC 会留在代码仓库中，这能让未来的作者不必重复旧的讨论。

## 示例

当有一个机器人来执行那些枯燥的部分时，流程规则会更容易被遵守。这个 TypeScript 模块对一份 RFC 的生命周期以及一个代码仓库机器人定期运行的检查进行了建模：督促停滞的评审，并自动关闭最终意见期。

```typescript
type RfcStatus = "draft" | "in-review" | "final-comment" | "accepted" | "rejected" | "postponed";

interface Rfc {
  id: number;
  title: string;
  author: string;
  deciders: string[];
  status: RfcStatus;
  statusChangedAt: Date;
  lastActivityAt: Date;
  proposedOutcome?: "accepted" | "rejected" | "postponed";
  blockingConcerns: { by: string; resolved: boolean }[];
}

interface ProcessPolicy {
  minReviewDays: number;
  finalCommentDays: number;
  staleAfterDays: number;
}

type BotAction =
  | { kind: "close-final-comment"; rfcId: number; outcome: NonNullable<Rfc["proposedOutcome"]> }
  | { kind: "reopen-review"; rfcId: number; reason: string }
  | { kind: "nudge"; rfcId: number; who: string[]; message: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const daysSince = (from: Date, now: Date) => (now.getTime() - from.getTime()) / DAY_MS;

export function startFinalComment(rfc: Rfc, outcome: NonNullable<Rfc["proposedOutcome"]>, policy: ProcessPolicy, now: Date): Rfc {
  if (rfc.status !== "in-review") throw new Error(`RFC ${rfc.id} is not in review`);
  if (daysSince(rfc.statusChangedAt, now) < policy.minReviewDays) {
    throw new Error(`RFC ${rfc.id} needs at least ${policy.minReviewDays} days of review first`);
  }
  if (rfc.blockingConcerns.some((c) => !c.resolved)) {
    throw new Error(`RFC ${rfc.id} has unresolved blocking concerns`);
  }
  return { ...rfc, status: "final-comment", proposedOutcome: outcome, statusChangedAt: now };
}

export function reviewTick(rfcs: Rfc[], policy: ProcessPolicy, now: Date): BotAction[] {
  const actions: BotAction[] = [];
  for (const rfc of rfcs) {
    if (rfc.status === "final-comment" && rfc.proposedOutcome) {
      const open = rfc.blockingConcerns.filter((c) => !c.resolved);
      if (open.length > 0) {
        actions.push({ kind: "reopen-review", rfcId: rfc.id, reason: `New blocking concern from ${open[0]!.by}` });
      } else if (daysSince(rfc.statusChangedAt, now) >= policy.finalCommentDays) {
        actions.push({ kind: "close-final-comment", rfcId: rfc.id, outcome: rfc.proposedOutcome });
      }
    } else if (rfc.status === "in-review" && daysSince(rfc.lastActivityAt, now) >= policy.staleAfterDays) {
      actions.push({
        kind: "nudge",
        rfcId: rfc.id,
        who: rfc.deciders,
        message: `"${rfc.title}" has had no activity for ${policy.staleAfterDays} days. Decide, postpone, or ask for specific input.`,
      });
    }
  }
  return actions;
}

// Usage: a scheduled job loads open RFCs from the repository and applies the actions.
const policy: ProcessPolicy = { minReviewDays: 7, finalCommentDays: 5, staleAfterDays: 14 };
const now = new Date("2026-06-15T09:00:00Z");

const brokerRfc: Rfc = {
  id: 42,
  title: "Standardize on one message broker for domain events",
  author: "checkout-team",
  deciders: ["architecture-guild"],
  status: "in-review",
  statusChangedAt: new Date("2026-06-01T09:00:00Z"),
  lastActivityAt: new Date("2026-06-12T16:30:00Z"),
  blockingConcerns: [{ by: "warehouse-team", resolved: true }],
};

const inFinalComment = startFinalComment(brokerRfc, "accepted", policy, new Date("2026-06-09T09:00:00Z"));
for (const action of reviewTick([inFinalComment], policy, now)) {
  console.log(action); // { kind: "close-final-comment", rfcId: 42, outcome: "accepted" }
}
```

这段代码编码了三项比代码本身更重要的流程决策：一个最短的评审期，使身处其他时区和正在休假的人都能得到一个公平的机会；一条规则，即未解决的阻塞性顾虑会阻止关闭；以及当一份 RFC 停滞时去督促被指定的决策者（而不是作者），因为停滞的 RFC 几乎总是在等待一个决定，而不是在等待更多的意见。

## 何时使用

- 一项决策影响到不止一个团队：共享的基础设施、跨服务的契约、平台的选择、组织范围的约定。
- 组织足够大或足够分散，使合适的评审者无法全部出现在一次会议中，或者他们跨越多个时区工作。
- 你希望有一份可以搜索的历史，记录重要的变化为什么被作出，以及哪些替代方案被拒绝了。
- 一个开源项目需要一种公平而透明的方式，让外部贡献者提出重大的变化。
- 你希望用一个能够扩展的流程，取代一个成为瓶颈的架构评审委员会。

## 何时不使用

- 决策局限于一个团队，并且很容易撤销。让团队自己决定；在那里要求一份 RFC 只会拖慢他们。
- 这个问题更需要快速的实验，而不是讨论。先构建一个[探针](../探针/)，如果仍然需要的话，再把证据带到一份 RFC 中。
- 组织足够小，每一个受到影响的人每天都已经在交谈了。一次对话加上一份 ADR 就足够了。
- 组织文化会惩罚异议。书面意见要么是沉默的，要么是政治性的，而流程会变成一场表演。
- 一次紧急情况需要立即采取行动。先决定、先行动，然后再编写 RFC 或 ADR 来记录理由。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在作出承诺之前从整个组织中收集知识 | 比在一个房间里作出的决定更慢 |
| 异步：可以跨越时区和日程进行 | 写好一份 RFC 需要实实在在的努力 |
| 留下一份关于理由和替代方案的、持久的、可搜索的记录 | 会招致对容易讨论的细节进行[自行车棚效应](../自行车棚效应/) |
| 给每个人而不仅仅是资深人员一种提出变化的途径 | 如果没有一个明确的决策者，可能会滑向[委员会设计](../委员会设计/) |
| 写作会在任何人构建之前暴露出薄弱的提案 | 没有截止日期的话，评审会拖延，提案会停滞 |

核心矛盾在于包容性与果断性之间。你邀请的人越多，你收集到的知识就越多，而达成一致也就越难。成功的 RFC 流程通过把意见与决定分开来解决这个问题：任何人都可以发表意见，由一个指定的人或小组作出决定，并且评审期有一个终点。没有决策者的开放会产生瘫痪；没有开放的决策者则会重新造出那个会议室。

## 实现要点

- **定义门槛。** 写下哪些决策需要一份 RFC（例如，新的生产数据存储、公共 API 的修改、任何影响到不止一个团队的事情）。其他一切都是团队的决定。
- **事先指定决策者。** 每一份 RFC 都要说明由谁来决定。在建议流程之下，由作者在征求了每一个受到影响的人的建议之后作出决定；Andrew Harmel-Law 所描述的方法把这与 ADR 搭配在一起。
- **使用一个模板，并保持简短。** 问题、提案、替代方案、风险、推出。明确地要求写出非目标；它们能防止关于范围的争论。
- **把阻塞性的顾虑与建议区分开来。** 让评审者把一条意见标记为阻塞性的。只有阻塞性的顾虑才必须在接受之前得到解决。
- **为评审设定时间限制。** 一到两个星期是常见的，再加上一个更短的最终意见期。清楚地宣布两者。
- **让档案可以被搜索。** 为 RFC 编号，并把它们存放在一个代码仓库或一个有索引的空间中。旧的、被拒绝的 RFC 是有价值的。
- **记录决定。** 一旦被接受，就在一份[架构决策记录](../架构决策记录/)中总结它，使结果很容易被找到，而无需重新阅读整个讨论。
- **把它与实践联系起来。** 以可工作的代码为基础的提案，常常来自[架构师也写代码](../架构师也写代码/)式的工作，会得到更好、更快的评审。

## 已知应用

- IETF 按照 RFC 2026 中定义的流程，把互联网标准作为 RFC 发布。这个系列始于 1969 年 Steve Crocker 的 RFC 1“Host Software”。
- Rust 项目通过 `rust-lang/rfcs` 代码仓库中的 RFC 来决定重大的语言和库变化，其中包括一个最终意见期。
- Python 使用 Python 增强提案（PEP），在 PEP 1 中进行了描述。
- Kubernetes 在 `kubernetes/enhancements` 代码仓库中使用 Kubernetes 增强提案（KEP）。
- Oxide Computer Company 以征求讨论（RFD）的形式运行它的内部流程，在 RFD 1 中进行了公开描述。
- 许多公司在重大工作开始之前使用经过同行评审的设计文档；Malte Ubl 描述过 Google 的做法。

## 相关模式

- [架构决策记录](../架构决策记录/)：一份 RFC 所达成的决策的简洁记录；RFC 承载讨论，ADR 承载结果。
- [架构师也写代码](../架构师也写代码/)：让提案以真实的代码为基础，这能提高 RFC 的质量。
- [代码评审](../代码评审/)：同样的异步书面评审，只是应用于代码而不是提案。
- [内部开源](../内部开源/)：跨团队的开放协作，常常对较大的贡献使用 RFC。
- [实践社区](../实践社区/)：评审关于共同关切的 RFC 的一个天然论坛。
- [委员会设计](../委员会设计/)：一个 RFC 流程在没有明确决策者的情况下可能会陷入的反模式。
- [自行车棚效应](../自行车棚效应/)：对琐碎细节投入不成比例的关注，这是开放评审中的一个常见危险。
- [分析瘫痪](../分析瘫痪/)：当评审期永远不会结束时所发生的事情。

## 参考文献与延伸阅读

- Scott Bradner，RFC 2026，“The Internet Standards Process -- Revision 3”，IETF，1996 年。<https://www.rfc-editor.org/rfc/rfc2026>
- Steve Crocker，RFC 1，“Host Software”，1969 年。<https://www.rfc-editor.org/rfc/rfc1>
- Pete Resnick，RFC 7282，“On Consensus and Humming in the IETF”，2014 年。<https://www.rfc-editor.org/rfc/rfc7282>
- Oxide Computer Company，“RFD 1: Requests for Discussion”。<https://rfd.shared.oxide.computer/rfd/0001>
- The Rust RFC Book 及其代码仓库。<https://rust-lang.github.io/rfcs/>
- Python Software Foundation，“PEP 1: PEP Purpose and Guidelines”。<https://peps.python.org/pep-0001/>
- Kubernetes Enhancement Proposals 代码仓库。<https://github.com/kubernetes/enhancements>
- Malte Ubl，“Design Docs at Google”，Industrial Empathy，2020 年。<https://www.industrialempathy.com/posts/design-docs-at-google/>
- Gergely Orosz，“Scaling Engineering Teams via RFCs: Writing Things Down”，The Pragmatic Engineer。<https://blog.pragmaticengineer.com/scaling-engineering-teams-via-writing-things-down-rfcs/>
- Andrew Harmel-Law，“Scaling the Practice of Architecture, Conversationally”，martinfowler.com，2021 年。<https://martinfowler.com/articles/scaling-architecture-conversationally.html>
