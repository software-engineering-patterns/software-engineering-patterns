---
title: 回顾会议
slug: 回顾会议
category: organizational
kind: pattern
summary: 以一个固定的节奏，团队停下来审视自己一直以来的工作方式，就少数几项具体的改进达成一致，并对它们进行跟进。
aliases:
  - 回顾
  - 冲刺回顾
  - 心跳式回顾
  - Retro
  - Sprint retrospective
  - Heartbeat retrospective
tags:
  - agile
  - continuous-improvement
  - team-practices
  - scrum
related:
  - 无责事后复盘
  - 每日站会
  - 可持续节奏
  - 时间盒
  - 完成的定义
  - 开发者体验调查
  - 在制品限制
---
# 回顾会议

## 概要

回顾会议是一个固定的、有时间盒的会议，在其中一个团队审视自己最近的工作方式，找出哪些有帮助、哪些造成了伤害，并承诺接下来尝试一两个具体的实验。它把“我们真的应该在某一天修复那个问题”变成了一个有负责人、有检查日期的行动。每个迭代或每几个星期举行一次，它是一个团队持续改进的引擎。

## 别名

回顾（retro）；冲刺回顾（sprint retrospective，在 Scrum 中）；心跳式回顾（heartbeat retrospective，Derby 和 Larsen 对简短而频繁的那种回顾的称呼，与项目结束时的回顾相对）。

## 意图

给团队一段受保护的、反复出现的时间来检查它的流程、关系和工具，并以小的、可以检验的步骤来调整它们，使团队的工作方式像产品一样稳步地得到改进。

## 问题

一个支付团队一年来每两个星期发布一次。同样的抱怨不断地出现在走廊闲谈中：预发布环境在星期一总是坏的，代码评审要搁置两天，值班轮换不公平，而且没有人知道谁负责那个不稳定的对账测试。每个人都同意这些是问题。没有人有时间去修复它们，因为修复它们不是任何人的职责，而每一个冲刺都塞满了功能。

偶尔会有一场危机迫使人们作出改变。在一次严重的故障之后，管理层召开了一次会议，以暗示的方式追究责任，并宣布增加一个新的审批步骤。这个审批步骤让每个人都慢了下来，最初的原因却丝毫未动，而人们学会了在下一次会议上保持沉默。改进只会通过痛苦发生，而它所产生的改变常常是错误的。

所缺少的，是一种例行的、低风险的方式，让做这项工作的人们注意到摩擦，安全地谈论它，并一次改变一件事情。

## 背景与制约因素

- **团队在运行自己的流程时看不到它。** 日复一日，注意力都放在工作上，而不是放在工作是如何完成的上面。
- **小的烦恼会不断累积。** 两天的评审延迟或者一个坏掉的环境，每天花费一点点，每个季度就会花费很多。
- **人们需要安全感才能开口。** 只有当人们不害怕被指责时，关于错误和摩擦的诚实讨论才会发生。这就是[心理安全](https://en.wikipedia.org/wiki/Psychological_safety)。
- **会议是要花费时间的。** 八个人开一个小时的会就是一整个工作日，所以会议必须产出一些东西。
- **改变需要有人负责。** 没有负责人和日期的洞见，到下一个冲刺时就会烟消云散。
- **仪式会衰退。** 每两个星期都采用同样的形式会变得乏味，而感到乏味的团队就不再提出真正的问题了。

## 解决方案

以一个固定的节奏举行回顾会议，通常是在每一个迭代结束时，并设定一个固定的时间盒（对于一个两周的迭代，常常是 45 到 90 分钟）。遵循一种从数据走向决定的结构。Esther Derby 和 Diana Larsen 描述了五个阶段：

1. **营造氛围。** 说明目标和时间盒，并进行签到，使每个人都能及早发言。许多团队会朗读 Norm Kerth 的最高指导原则（Prime Directive），它要求每个人都假定，在当时所知道的信息、所具备的技能、可用的资源以及所处的情境之下，人们已经尽其所能地做到了最好。
2. **收集数据。** 建立一幅关于发生了什么的共同图景：一条时间线、一些指标，或者诸如“进展顺利 / 令我们困惑 / 进展不佳”之类的简单提示。先讲事实，后作解读。
3. **产生洞见。** 寻找模式和原因。诸如[五个为什么](https://en.wikipedia.org/wiki/Five_whys)或鱼骨图之类的技术，有助于从症状走向原因。
4. **决定做什么。** 挑选一到三个实验，每一个都有一位负责人、一个具体的第一步，以及一种判断它是否奏效的方式。
5. **结束回顾。** 总结所作出的决定，并简短地问一问回顾会议本身可以如何改进。

参与者有：

- **团队**：做这项工作的每一个人。经理们受邀才参加，因为他们的在场可能会改变人们愿意说的话。
- **引导者**：掌控时间，挑选活动，并确保较为安静的声音也能被听到。轮换这个角色，或者从另一个团队借一位引导者，可以防止引导者操纵结果。
- **行动项**：产出。它们会被放到团队的看板或待办事项列表上，与功能工作放在一起，使它们公开地竞争时间。
- **之前的行动**：在每一次回顾会议开始时进行审视。一个从未推进过的行动本身也是数据。

回顾会议不是[无责事后复盘](../无责事后复盘/)。事后复盘会深入地调查一个事件，通常是在它发生后不久，并且可能涉及许多团队。回顾会议审视的是一个团队一段时期的日常工作，按照日程进行，无论是否出了什么问题。两者共享一种不追究责任的精神，并相互补充：一次事后复盘的教训常常会作为回顾会议的议题出现。

## 结构

```mermaid
flowchart LR
    Work[Iteration of work] --> Stage[1. Set the stage]
    Stage --> Data[2. Gather data]
    Data --> Insight[3. Generate insights]
    Insight --> Decide[4. Decide what to do]
    Decide --> Close[5. Close]
    Close --> Actions[(Action items with owners)]
    Actions --> Work
    Actions -->|reviewed first| Stage
```

每一个工作迭代都以这五个阶段结束。产出是一份简短的、有负责人的行动清单，它会作为真正的工作流回到下一个迭代中。下一次回顾会议从审视这些行动开始，于是循环闭合了：团队了解到的是它的实验是否奏效，而不仅仅是它是否有好的想法。

## 示例

回顾会议是一场对话，但团队常常会维护一个小工具，防止行动悄无声息地消失。这个 TypeScript 模块跨迭代地跟踪回顾行动，标记出陈旧的行动，并为下一份议程构建开场的“审视上一次的行动”部分，以及一份针对这五个阶段的有时间盒的计划。

```typescript
type ActionStatus = "open" | "done" | "dropped";

export interface RetroAction {
  id: string;
  createdInSprint: number;
  description: string;
  owner: string;
  successSignal: string; // how we will know it worked
  status: ActionStatus;
  outcome?: string;
}

export interface AgendaItem {
  stage: "Set the stage" | "Gather data" | "Generate insights" | "Decide what to do" | "Close";
  minutes: number;
  activity: string;
}

const STAGE_WEIGHTS: ReadonlyArray<[AgendaItem["stage"], number]> = [
  ["Set the stage", 0.1],
  ["Gather data", 0.3],
  ["Generate insights", 0.3],
  ["Decide what to do", 0.2],
  ["Close", 0.1],
];

export class RetroLog {
  private readonly actions = new Map<string, RetroAction>();

  add(action: Omit<RetroAction, "status">): void {
    if (!action.owner.trim()) throw new Error(`Action ${action.id} needs an owner`);
    if (!action.successSignal.trim()) throw new Error(`Action ${action.id} needs a success signal`);
    this.actions.set(action.id, { ...action, status: "open" });
  }

  resolve(id: string, status: Exclude<ActionStatus, "open">, outcome: string): void {
    const action = this.actions.get(id);
    if (!action) throw new Error(`Unknown action ${id}`);
    this.actions.set(id, { ...action, status, outcome });
  }

  open(): RetroAction[] {
    return [...this.actions.values()].filter((a) => a.status === "open");
  }

  stale(currentSprint: number, maxAgeSprints = 2): RetroAction[] {
    return this.open().filter((a) => currentSprint - a.createdInSprint >= maxAgeSprints);
  }

  agenda(currentSprint: number, totalMinutes: number, gatherActivity: string): AgendaItem[] {
    const activities: Record<AgendaItem["stage"], string> = {
      "Set the stage": "Read the Prime Directive; one-word check-in",
      "Gather data": gatherActivity,
      "Generate insights": "Dot-vote the top themes; Five Whys on the top one",
      "Decide what to do": "Pick at most 2 experiments, each with an owner and a success signal",
      Close: "Summarize decisions; quick return-on-time-invested vote",
    };
    const plan = STAGE_WEIGHTS.map(([stage, weight]) => ({
      stage,
      minutes: Math.round(totalMinutes * weight),
      activity: activities[stage],
    }));

    const open = this.open();
    if (open.length > 0) {
      const stale = new Set(this.stale(currentSprint).map((a) => a.id));
      const review = open
        .map((a) => `${a.id} (${a.owner})${stale.has(a.id) ? " STALE: finish, re-plan, or drop" : ""}`)
        .join("; ");
      plan[0] = { ...plan[0], activity: `${plan[0].activity}. Review open actions: ${review}` };
    }
    return plan;
  }
}
```

下面是一个团队在三个冲刺中如何使用它：

```typescript
const log = new RetroLog();

// Sprint 14 retrospective
log.add({
  id: "R14-1",
  createdInSprint: 14,
  description: "Reset the staging database automatically every Sunday night",
  owner: "Priya",
  successSignal: "No 'staging is broken' messages on Monday mornings for two weeks",
});
log.add({
  id: "R14-2",
  createdInSprint: 14,
  description: "Agree that reviews are picked up within 4 working hours",
  owner: "Marco",
  successSignal: "Median time to first review under 4 hours on the team dashboard",
});

// Sprint 15 retrospective: one experiment worked
log.resolve("R14-1", "done", "Zero Monday breakages in sprint 15");

// Sprint 16 retrospective agenda, 60 minutes
for (const item of log.agenda(16, 60, "Timeline of sprint 16 with incident and deploy markers")) {
  console.log(`${item.minutes.toString().padStart(2)} min  ${item.stage}: ${item.activity}`);
}
//  6 min  Set the stage: Read the Prime Directive; one-word check-in. Review open actions: R14-2 (Marco) STALE: finish, re-plan, or drop
// 18 min  Gather data: Timeline of sprint 16 with incident and deploy markers
// 18 min  Generate insights: Dot-vote the top themes; Five Whys on the top one
// 12 min  Decide what to do: Pick at most 2 experiments, each with an owner and a success signal
//  6 min  Close: Summarize decisions; quick return-on-time-invested vote
```

两个设计选择承载着其中的教训。每一个行动都需要一位负责人和一个成功信号，因为“改进评审”是一个愿望，而“首次评审的中位时间少于 4 小时”是一个实验。而陈旧的行动会在一开始就被摆出来，使团队必须明确地完成它们、重新计划它们或者放弃它们，而不是让这份清单变成一片墓地。

## 何时使用

- 团队以迭代的方式或在一个持续的流动中工作，并且每两到四个星期可以抽出一个小时。
- 同样的挫败感不断地以非正式的方式出现，却从来没有得到修复。
- 团队是新组建的，成员发生了变化，或者采用了一项新的实践并需要对它进行调整。
- 在一次发布、一个里程碑或一段艰难时期之后，作为一次涵盖整个项目的、更长更深入的会议。
- 你希望改进的想法来自做这项工作的人，而不是从外部强加。

## 何时不使用

- 在一次严重的生产事故之后立即举行，作为一次正式调查的替代品。先进行一次[无责事后复盘](../无责事后复盘/)；回顾会议可以接续它的主题。
- 当没有心理安全、而这个会议会被用来追究责任时。在举行回顾会议之前先修复安全问题（常常是通过改变谁参加以及谁来引导），否则它们会教会人们保持沉默。
- 当团队无权改变它所讨论的任何东西时。只产生抱怨的回顾会议会滋生犬儒主义；扩大团队的权限，或者系统性地向上反映。
- 当节奏频繁到自上一次以来什么都没有改变时。延长间隔，而不是举行一个空洞的仪式。
- 作为对个人的绩效评估。对一个人的反馈应当在一次私下的谈话中进行。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让改进成为例行公事，而不是由危机驱动 | 每一个周期都要花费整个团队一个小时或更多的时间 |
| 在问题修复起来还很廉价时就及早地把它们暴露出来 | 重复的形式会变得机械，不再暴露真正的问题 |
| 建立对团队流程的共同所有权 | 行动常常超出团队的权限，导致挫败感 |
| 小的实验尝试起来很安全，也很容易撤销 | 如果没有良好的引导，强势的声音可能会操纵结果 |
| 创建了一份关于团队尝试过什么、学到了什么的记录 | 如果没有跟进，行动会堆积起来，而会议会失去信誉 |

核心矛盾在于谈论与改变之间。举行一次回顾会议很容易，让它产生实际意义却很难。价值完全在于团队实际完成的那少数几个行动，所以一次只有一个完成了的实验的简短回顾，胜过一次有十个被遗忘了的想法的冗长回顾。让行动清单保持极小，把行动放在与功能工作相同的看板上，并在每一次回顾会议开始时检查上一次的行动怎么样了。

## 实现要点

- **变换活动。** 轮换各种形式（时间线、帆船、海星、愤怒/悲伤/高兴、指标审视），使会议不会变得陈旧。Derby 和 Larsen 的书以及 Retromat 网站是丰富的来源。
- **带上数据。** 周期时间、部署频率、事故数量以及[开发者体验调查](../开发者体验调查/)的结果，会把对话锚定在事实上，而不是记忆上。
- **对改进也要限制在制品。** 每次回顾最多两个行动，是一个合理的[在制品限制](../在制品限制/)。
- **严格地设定时间盒。** 一种[时间盒](../时间盒/)的纪律让会议保持足够简短，使人们愿意再来。
- **系统性地向上反映。** 为团队控制范围之外的问题维护一份单独的清单，并把它交给一个能够对其采取行动的人，附上日期。
- **远程团队**可以使用一块共享的在线看板，但仍然应当让摄像头是可选的，并为敏感话题提供匿名输入。
- **观察趋势。** 如果同一个主题连续三次回顾会议都出现，那么要么是实验太小了，要么是原因在团队之外。无论哪种情况，都要说出来。
- **检查工作量。** 回顾会议是一个自然的场合，可以注意到团队已经偏离了[可持续节奏](../可持续节奏/)。

## 已知应用

- Scrum 指南把冲刺回顾会定义为 Scrum 的事件之一，在每一个冲刺结束时举行。
- 敏捷宣言的第十二条原则要求团队定期反思如何变得更加有效，并相应地进行调整。
- 美国陆军的[行动后评估](https://en.wikipedia.org/wiki/After-action_review)是一种更古老的、密切相关的实践，它影响了软件领域的回顾会议。
- Norm Kerth 在他 2001 年的书中所描述的项目回顾，是在大型项目结束时举行的为期数天的会议；敏捷团队把它们缩短为频繁的心跳式形式。

## 相关模式

- [无责事后复盘](../无责事后复盘/)：针对特定事件的调查；回顾会议是按照日程进行的、通用的对应物。
- [每日站会](../每日站会/)：对工作的每日检查；回顾会议检查的是团队如何工作。
- [可持续节奏](../可持续节奏/)：回顾会议是超负荷最常被指出并得到处理的地方。
- [时间盒](../时间盒/)：让回顾会议及其各个阶段保持在界限之内。
- [完成的定义](../完成的定义/)：当质量问题反复出现时，常常会作为一个回顾行动而得到完善。
- [在制品限制](../在制品限制/)：既适用于功能，也同样适用于改进行动。
- [开发者体验调查](../开发者体验调查/)：为收集数据阶段提供数据。

## 参考文献与延伸阅读

- Norman L. Kerth，*Project Retrospectives: A Handbook for Team Reviews*，Dorset House，2001 年。最高指导原则的出处。
- Esther Derby 和 Diana Larsen，*Agile Retrospectives: Making Good Teams Great*，Pragmatic Bookshelf，2006 年。<https://pragprog.com/titles/dlret/agile-retrospectives/>
- Esther Derby、Diana Larsen 和 David Horowitz，*Agile Retrospectives, Second Edition: A Practical Guide for Catalyzing Team Learning and Improvement*，Pragmatic Bookshelf，2024 年。<https://pragprog.com/titles/dlret2/agile-retrospectives-second-edition/>
- Ken Schwaber 和 Jeff Sutherland，*The Scrum Guide*，2020 年。参见“Sprint Retrospective”。<https://scrumguides.org/scrum-guide.html>
- Kent Beck 等，“Principles behind the Agile Manifesto”，2001 年。<https://agilemanifesto.org/principles.html>
- Retrospective Wiki，“The Prime Directive”。<https://retrospectivewiki.org/index.php?title=The_Prime_Directive>
- Amy C. Edmondson，*The Fearless Organization*，Wiley，2018 年。关于团队中的心理安全。
- Wikipedia，“Retrospective”。<https://en.wikipedia.org/wiki/Retrospective>
