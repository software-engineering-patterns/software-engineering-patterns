---
title: 无责事后复盘
slug: 无责事后复盘
category: devops
kind: pattern
summary: 在一次事故之后，写下发生了什么，以及为什么当时那样做是合理的，把重点放在系统和条件上，而不是放在该责怪谁上，并把教训转化为被跟踪的行动项。
aliases:
  - 无责事后审查
  - 事后审查
  - 学习审查
  - Blameless Post-Incident Review
  - Post-Incident Review
  - Learning Review
tags:
  - incident-management
  - site-reliability-engineering
  - culture
  - learning
related:
  - 事件指挥
  - 演练日
  - 运行手册
  - 错误预算
  - 服务等级目标
  - 回顾会议
  - 英雄开发者
---
# 无责事后复盘

## 概要

无责事后复盘是对一次事故的书面审查，它解释发生了什么、人们在每一个时刻知道什么和做了什么，以及系统中的哪些条件让失败得以发生。它假定每一个人在他们所能看到的情况下都采取了合理的行动，使人们可以毫无顾忌地讲出完整的故事，而不用担心受到惩罚。它的产出是一份关于这次事故的共同叙述，以及一份简短的、有所有者的、被跟踪的行动项列表，这些行动项能让下一次事故不那么可能发生，或者不那么有害。

## 别名

无责事后审查（Blameless Post-Incident Review）、事后审查（Post-Incident Review，PIR）、学习审查（Learning Review）、事故回顾（Incident Retrospective）。有些组织避免使用“验尸”（postmortem）这个词，因为并没有人死去；实践本身是一样的。

## 意图

通过让最接近失败的人能够安全地分享他们所看到的、所想的和所做的，从每一次失败中尽可能多地学习，然后把这种理解转化为对系统的变化，而不是对个人的训斥。

## 问题

一个星期二的 14:05，一位工程师运行了一次数据库迁移，为 `orders` 表添加了一个索引。迁移工具在没有“concurrently”选项的情况下运行了它，表被锁定了十一分钟，每一位顾客的结账都失败了。收入损失了，社交媒体注意到了，一位高管问道：“这是谁干的？”

显而易见的答案是运行了这次迁移的那位工程师。你可以在报告中写下“人为失误”，告诉他们以后要更加小心，然后继续前进。但请注意这样做没有触及的东西：默认使用锁定式索引构建的迁移工具，没有发现这个问题的代码审查，只有一百行数据、锁只持续了几毫秒的预发布数据库，缺失的关于锁等待时间的警报，以及在流量高峰期间运行模式变更的部署流水线。下一位同样小心的工程师，也会掉进同一个陷阱。

更糟糕的是，每一个旁观的人都学到了一个你本无意传授的教训：当某个东西坏掉的时候，保持沉默。下一次当有人注意到自己部署了某个奇怪的东西时，他们会犹豫是否要在事故频道中说出来，而中断会持续得更久。随着时间的推移，组织恰恰在最需要的时候获得了更少的关于其失败的信息。这就是这个模式所要解决的核心问题：责怪感觉像是问责，然而它摧毁了真正的问责所依赖的信息流。

## 背景与制约因素

- **复杂的系统会以复杂的方式失败。** 大多数重大事故都有好几个恰好排成一线的促成因素，就像[瑞士奶酪模型](https://en.wikipedia.org/wiki/Swiss_cheese_model)中那样。一个单一的“根本原因”通常是一种简化。
- **[后见之明偏差](https://en.wikipedia.org/wiki/Hindsight_bias)的力量很强大。** 事后看来，正确的操作显得显而易见。而在当时，在信息不完整、警报不断触发的情况下，它并非如此。
- **人们会隐藏受到惩罚的东西。** 如果承认一个错误会让你失去奖金，你就会更少地承认错误。
- **问责仍然很重要。** 客户、监管者和领导者希望知道有人对修复负责。无责并不意味着没有人对任何事情负责。
- **写作需要时间。** 一次彻底的审查会与功能工作争夺时间，而处于压力之下的团队会跳过它。
- **行动项会腐烂。** 一次产出了二十个模糊的行动项、却没有一个被跟踪的审查，什么都不会改变，并会让人们认为审查只是一场表演。

## 解决方案

把每一次重大事故都当作一个了解系统的机会，并在显式的无责基本规则之下进行一次结构化的书面审查。这个想法来自诸如航空和医疗保健之类的安全关键领域，在那里，一种[公正文化](https://en.wikipedia.org/wiki/Just_culture)把诚实的错误（它们被视为关于系统的信号）与鲁莽或恶意的行为（这种情况很少见，并且会被单独处理）区分开来。John Allspaw 在 2012 年发表于 Etsy 的文章把这个想法带入了 Web 运维领域，而 Google 的 *Site Reliability Engineering* 一书让它成为了标准实践。

核心步骤是：

1. **根据明确的标准触发。** 事先决定什么需要进行一次审查：超过某个阈值的用户可见停机、数据丢失、一次需要干预的值班呼叫、一次大量的[错误预算](../错误预算/)消耗，或者任何有人要求审查的事故。
2. **先构建时间线。** 在任何人发表意见之前，根据聊天记录、警报、部署历史和仪表盘重建事件。记录下每一个人在每一个时刻知道些什么。
3. **问“如何”和“什么”，而不是“谁”和“你为什么没有”。** “是什么让在 14:05 运行这次迁移看起来是安全的？”会带来信息。“你为什么没有检查？”只会带来防御心态。
4. **识别促成因素，要用复数。** 审视工具、默认设置、监控、文档、人员配置和激励。用那些让错误变得容易、让其影响变得巨大的条件，来取代“人为失误”。
5. **商定少量有所有者的行动项。** 每一个行动项都有一个所有者、一个优先级和一个截止日期，并与产品工作放在同一个跟踪系统中。
6. **审查并发布。** 一位资深审查者检查分析的深度和质量，然后文档会被广泛地分享。阅读其他团队的事后复盘，是最廉价的学习方式之一。

参与者有：

- **作者**：通常是参与了这次事故的某个人，常常是[事件指挥](../事件指挥/)中的事件指挥官，负责起草文档。
- **主持人**：主持审查会议，确保使用无责的语言，并让讨论聚焦在系统上。
- **响应人员和利益相关方**：贡献他们对时间线的看法，并审查草稿。
- **行动项所有者**：对每一个后续事项承担责任。
- **审查者或批准者**：确认分析是可靠的，并且行动项针对了那些促成因素。

## 结构

```mermaid
flowchart LR
    A[Incident resolved] --> B{Meets review criteria?}
    B -- no --> Z[Note in incident log]
    B -- yes --> C[Draft timeline from logs, chat, alerts]
    C --> D[Review meeting with blameless ground rules]
    D --> E[Contributing factors]
    E --> F[Owned, prioritized actions]
    F --> G[Approval and publication]
    G --> H[Actions tracked to completion]
    H --> I[Trends across postmortems]
```

一次事故结束了，团队对照审查标准对它进行检查。如果它符合标准，作者会在会议之前根据客观的来源起草一条时间线，使讨论从事实出发。会议补充人们当时知道什么、以及为什么他们的操作在当时是合理的，然后提炼出促成因素以及一份简短的行动项列表。在获得批准之后，文档会被发布，行动项会像任何其他工作一样被跟踪，并且会定期有人通读许多份事后复盘，以发现反复出现的主题。

## 示例

这里有用的软件很小：一份结构化的事后复盘记录，一个在发布之前拒绝带有责怪色彩的语言和未被跟踪的行动项的检查，以及一份关于逾期行动项的报告。这段 TypeScript 为一个把事后复盘作为数据与其事件跟踪系统存放在一起的团队，对这样的工具进行了建模。

```typescript
type Severity = "SEV1" | "SEV2" | "SEV3";

interface TimelineEntry {
  at: Date;
  actor: string; // a role, such as "on-call engineer", not a name
  event: string;
  knownAtTheTime?: string;
}

interface ActionItem {
  id: string;
  description: string;
  owner: string;
  kind: "prevent" | "detect" | "mitigate" | "process";
  priority: "P0" | "P1" | "P2";
  dueDate: Date;
  trackerUrl: string;
  done: boolean;
}

interface Postmortem {
  incidentId: string;
  title: string;
  severity: Severity;
  startedAt: Date;
  resolvedAt: Date;
  customerImpact: string;
  timeline: TimelineEntry[];
  contributingFactors: string[];
  whatWentWell: string[];
  actions: ActionItem[];
}

const BLAME_PHRASES: RegExp[] = [
  /human error/i,
  /should have known/i,
  /careless(ly|ness)?/i,
  /failed to/i,
  /why didn'?t (he|she|they|you)/i,
];

export interface ReviewFinding {
  field: string;
  message: string;
}

export function reviewDraft(pm: Postmortem, now = new Date()): ReviewFinding[] {
  const findings: ReviewFinding[] = [];
  const prose: [string, string][] = [
    ["customerImpact", pm.customerImpact],
    ...pm.contributingFactors.map((f, i): [string, string] => [`contributingFactors[${i}]`, f]),
    ...pm.timeline.map((t, i): [string, string] => [`timeline[${i}]`, t.event]),
  ];

  for (const [field, text] of prose) {
    for (const phrase of BLAME_PHRASES) {
      if (phrase.test(text)) {
        findings.push({ field, message: `Rephrase "${text.match(phrase)?.[0]}" as a condition in the system.` });
      }
    }
  }

  if (pm.timeline.length < 3) {
    findings.push({ field: "timeline", message: "Timeline is too thin to support the analysis." });
  }
  if (pm.contributingFactors.length < 2) {
    findings.push({ field: "contributingFactors", message: "Look for more than one contributing factor." });
  }
  if (pm.actions.length === 0) {
    findings.push({ field: "actions", message: "A postmortem with no actions needs an explicit justification." });
  }
  if (pm.actions.length > 8) {
    findings.push({ field: "actions", message: "Too many actions; keep the ones you will actually do." });
  }
  for (const a of pm.actions) {
    if (!a.owner.trim()) findings.push({ field: `actions.${a.id}`, message: "Every action needs one owner." });
    if (!a.trackerUrl.startsWith("https://")) {
      findings.push({ field: `actions.${a.id}`, message: "Link the action to the work tracker." });
    }
    if (a.dueDate <= now) findings.push({ field: `actions.${a.id}`, message: "Due date is already in the past." });
  }
  return findings;
}

export function overdueActions(all: Postmortem[], now = new Date()): Array<ActionItem & { incidentId: string }> {
  return all
    .flatMap((pm) => pm.actions.map((a) => ({ ...a, incidentId: pm.incidentId })))
    .filter((a) => !a.done && a.dueDate < now)
    .sort((a, b) => a.priority.localeCompare(b.priority) || a.dueDate.getTime() - b.dueDate.getTime());
}

// Usage
const draft: Postmortem = {
  incidentId: "INC-2291",
  title: "Checkout unavailable for 11 minutes during index migration",
  severity: "SEV1",
  startedAt: new Date("2026-03-10T14:05:00Z"),
  resolvedAt: new Date("2026-03-10T14:16:00Z"),
  customerImpact: "All checkout attempts failed with HTTP 503 for 11 minutes.",
  timeline: [
    { at: new Date("2026-03-10T14:05:00Z"), actor: "deploy pipeline", event: "Migration 0142 started on orders table." },
    {
      at: new Date("2026-03-10T14:07:00Z"),
      actor: "on-call engineer",
      event: "Paged for checkout error rate above 5%.",
      knownAtTheTime: "Dashboards showed database CPU normal; lock waits were not graphed.",
    },
    { at: new Date("2026-03-10T14:16:00Z"), actor: "database", event: "Index build finished and the lock released." },
  ],
  contributingFactors: [
    "Migration tool builds indexes with a table lock unless told otherwise.",
    "Staging data is too small for lock duration to show up.",
    "No alert or dashboard for lock wait time.",
    "Schema migrations run automatically during peak hours.",
  ],
  whatWentWell: ["Page fired within two minutes.", "Status page updated within five minutes."],
  actions: [
    {
      id: "A1",
      description: "Make non-locking index builds the default in the migration linter.",
      owner: "platform-team",
      kind: "prevent",
      priority: "P0",
      dueDate: new Date("2026-03-24T00:00:00Z"),
      trackerUrl: "https://tracker.example.com/PLAT-881",
      done: false,
    },
    {
      id: "A2",
      description: "Graph and alert on lock wait time for the orders database.",
      owner: "data-platform",
      kind: "detect",
      priority: "P1",
      dueDate: new Date("2026-03-31T00:00:00Z"),
      trackerUrl: "https://tracker.example.com/DATA-412",
      done: false,
    },
  ],
};

const findings = reviewDraft(draft, new Date("2026-03-11T09:00:00Z"));
console.log(findings.length === 0 ? "Ready for review" : findings);
```

请注意这段代码编码了什么。时间线使用的是角色而不是姓名，并有一个字段记录当时已知的情况，这促使作者从情境内部来描述情况。代码检查器会把作者从“人为失误”和“未能”引导到条件上。行动项检查强制要求一个所有者和一个跟踪系统链接，因为未被跟踪的行动项是事后复盘未能改变任何东西的最常见方式。一个工具无法让一种文化变得无责，但它可以让无责的格式成为最容易走的那条路。

## 何时使用

- 在任何一次带有用户可见影响、数据丢失或安全暴露的事故之后。
- 在一次本会很严重的险情之后，例如一个错误的配置在推出之前几秒钟侥幸被发现。
- 当一次事故消耗了一个[服务等级目标](../服务等级目标/)的很大一部分错误预算时。
- 当同一种事故已经发生了不止一次，而你希望理解其中的规律时。
- 在一次揭示了令人意外的行为的[演练日](../演练日/)之后，用同样的格式来记录教训。

## 何时不使用

- 对于一份[运行手册](../运行手册/)已经能够处理的、琐碎而被充分理解的警报；记录它们并观察趋势，而不是为每一条警报都写一份文档。
- 当有证据表明存在蓄意破坏或恶意行为时；那是一次规则不同的安全或人力资源调查，把它称为无责是不诚实的。
- 作为绩效评估的替代品。如果管理者阅读事后复盘是为了给人打分，那么这个格式就已经被破坏了。
- 当领导层不会兑现无责的承诺时。一个虚假的无责流程比没有流程更糟糕，因为它会让人们认为坦诚是一个陷阱。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 人们会分享真正发生的事情，所以分析更加准确。 | 在每一次事故之后，都会占用响应人员和审查者实实在在的时间。 |
| 修复针对的是系统和默认设置，这保护了每一个人，而不仅仅是当事人。 | 可能会滑向含糊地责怪“系统”，而没有任何具体的行动。 |
| 在各个团队之间建立起一个可搜索的失败知识库。 | 需要领导层持续的支持；一次公开的训斥就会抹去多年积累的信任。 |
| 减少了恐惧，这会缩短未来的事故，因为人们会更早地说出来。 | 行动项会与路线图工作争夺时间，并且在没有跟踪的情况下常常会过时。 |
| 共享的文档把教训传播到发生事故的那个团队之外。 | 把复杂的事故写好是一项许多工程师一开始并不具备的技能。 |

核心矛盾在于问责与坦诚之间。组织需要表明有人对结果负责，而这样做的本能方式就是点出一个罪魁祸首。无责的方法把问责从“是谁造成的”转移到“谁负责把它变得更好”，并从个人转移到系统。只有当领导者明显地保护那些报告自己错误的人时，这种方法才会奏效。文档格式是容易的部分；你真正在建立的是它背后的信任。

## 实现要点

- **尽快地写。** 在几天之内起草，趁着聊天记录和记忆还很新鲜。在事故关闭时就安排好审查会议。
- **使用一个模板。** 一个一致的结构（摘要、影响、时间线、促成因素、哪些地方做得好、哪些地方是侥幸、行动项）能让事后复盘写起来更快，比较起来更容易。
- **包括“我们在哪里走了运”。** 限制了损害的运气是一个隐藏的促成因素；下一次它就不会在那里了。
- **小心使用[五个为什么](https://en.wikipedia.org/wiki/Five_whys)。** 反复地问“为什么”可能会有帮助，但一条单一的链条往往会终止于一个人。分叉成好几条链条，并优先使用“如何”类的问题。
- **把[根本原因分析](https://en.wikipedia.org/wiki/Root_cause_analysis)与学习区分开来。** 许多从业者现在都避免使用“根本原因”这个说法，因为它暗示只有一个原因。“促成因素”更加诚实。
- **像跟踪产品工作那样跟踪行动项。** 把它们放入主要的跟踪系统中，并赋予优先级。在一个定期的运维会议上审查逾期的事后复盘行动项。
- **通读各份事后复盘。** 每个季度寻找诸如配置变更、证书过期或缺失的警报之类的主题。最大的投入正是从这里产生的。
- **表彰好的事后复盘。** 有些团队会评选一份“本月事后复盘”。奖励坦诚是这种文化得以传播的方式。

## 已知应用

- Etsy 在 2012 年发表了 John Allspaw 的“Blameless PostMortems and a Just Culture”，并围绕它建立了自己的运维文化。
- Google 的 SRE 实践要求对满足既定标准的事故进行事后复盘，并在 *Site Reliability Engineering* 的第 15 章中描述了这个过程。
- PagerDuty 把它内部的事后复盘流程和模板作为一份开放指南发布出来。
- Atlassian 的 Incident Management Handbook 把无责事后复盘描述为重大事故之后的一个必要步骤。
- 许多公司会为重大中断发布公开的、无责的事故报告，这种做法也能建立客户的信任。

## 相关模式

- [事件指挥](../事件指挥/)：在事故期间协调响应；事后复盘则在之后从中学习。
- [演练日](../演练日/)：有意地演练失败；其发现会以同样无责的方式写下来。
- [运行手册](../运行手册/)：事后复盘的一个常见产出就是一份新的或经过改进的运行手册。
- [错误预算](../错误预算/)：预算消耗是触发审查的一个常见条件，也是为其行动项排定优先级的一种方式。
- [服务等级目标](../服务等级目标/)：为审查标准定义了“用户可见的影响”意味着什么。
- [回顾会议](../回顾会议/)：团队流程方面的近亲；回顾会议审查的是一个团队在一次迭代中是如何工作的，事后复盘则深入地审查一次事故。
- [英雄开发者](../英雄开发者/)：责怪文化所助长的反模式，其中一个人默默地修补一切，而系统从未得到改进。

## 参考文献与延伸阅读

- John Allspaw，“Blameless PostMortems and a Just Culture”，Etsy Code as Craft，2012 年。<https://www.etsy.com/codeascraft/blameless-postmortems>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 15 章，“Postmortem Culture: Learning from Failure”。<https://sre.google/sre-book/postmortem-culture/>
- Betsy Beyer、Niall Richard Murphy、David K. Rensin、Kent Kawahara 和 Stephen Thorne（编），*The Site Reliability Workbook*，O'Reilly，2018 年，第 10 章，“Postmortem Culture: Learning from Failure”。<https://sre.google/workbook/postmortem-culture/>
- Sidney Dekker，*The Field Guide to Understanding 'Human Error'*，第 3 版，CRC Press，2014 年。<https://www.routledge.com/The-Field-Guide-to-Understanding-Human-Error/Dekker/p/book/9781472439055>
- PagerDuty，“Postmortem Best Practices”（PagerDuty Postmortem Documentation）。<https://docs.pagerduty.com/ops-guides/postmortem-best-practices>
- Atlassian，“Blameless postmortems”，Incident Management 指南。<https://www.atlassian.com/incident-management/postmortem/blameless>
- Jesse Robbins、Kripa Krishnan、John Allspaw 和 Tom Limoncelli，“Resilience Engineering: Learning to Embrace Failure”，ACM Queue，第 10 卷，第 9 期，2012 年。<https://queue.acm.org/detail.cfm?id=2371297>
- Wikipedia，“Just culture”。<https://en.wikipedia.org/wiki/Just_culture>
- Wikipedia，“Postmortem documentation”。<https://en.wikipedia.org/wiki/Postmortem_documentation>
