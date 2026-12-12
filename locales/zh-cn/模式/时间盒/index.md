---
title: 时间盒
slug: 时间盒
category: organizational
kind: pattern
summary: 事先固定一项活动所允许的时间，永远不延长它，并让完成的范围灵活地调整以适应它。
aliases:
  - 时间盒
  - 固定时间
  - 可变范围
  - Timebox
  - Time-boxing
  - Fixed Time
  - Variable Scope
tags:
  - agile
  - scrum
  - planning
  - scope-management
related:
  - 探针
  - 在制品限制
  - 完成的定义
  - 可持续节奏
  - 回顾会议
  - 每日站会
  - 死亡行军
  - 超时
---
# 时间盒

## 概要

时间盒为一项活动分配一段固定的、最长的时间，并把这个上限当作不可移动的。当时间用完时，活动就停止，而已经完成的东西就是你所得到的；未完成的工作会被退回去重新排定优先级。通过固定时间并让范围变化，团队把开放式的工作变成了一种稳定的决策和交付节奏。

## 别名

时间盒（timebox、time-boxing）、固定时间与可变范围（fixed time and variable scope）。Barry Boehm 和 Richard Turner 把这种计划方法称为“把进度作为自变量”（schedule as independent variable，SAIV）。在个人层面上，[番茄工作法](https://en.wikipedia.org/wiki/Pomodoro_Technique)就是一种时间盒。

## 意图

限制一项活动的成本，迫使人们及早地确定什么最重要，并创造一个固定的时间点，让团队在这个点上检查结果并决定下一步做什么，而不是让工作无限期地扩张下去。

## 问题

一个团队正在为一个电子商务网站构建一个新的退货流程。计划中列出了十二个功能。没有人确定过一个日期，只有一个目标：“准备好了的时候”。三个月之后，九个功能“基本完成”，没有一个已经发布，而每个星期都会冒出一个新的边界情况。每周的计划会议经常开上两个小时，因为每一次讨论都被允许进行到底。一位开发者已经花了十一天“调查”一个标签打印库。

这就是[帕金森定律](https://en.wikipedia.org/wiki/Parkinson%27s_law)在起作用：工作会不断扩张，直到填满可用于完成它的时间。没有一个固定的终点，就没有一种迫使人们在功能之间作出选择的力量，没有一个发布部分成果的自然节点，也没有一个停下来问一问当前的方法是否奏效的提示。每一项活动单独来看都是合理的；而它们加起来就是一个永远不会收敛的项目。

大多数组织所采用的替代方案，即固定范围加固定日期，会以不同的方式失败。当日期临近而范围仍在时，人们会加班、悄悄地降低质量，或者两者兼而有之。在后期增加人手往往会让事情变得更糟，正如 Fred Brooks 在[《人月神话》](https://en.wikipedia.org/wiki/The_Mythical_Man-Month)中所观察到的那样。

## 背景与制约因素

- **估算是不确定的。** 你很少能事先确切地知道工作需要多长时间，所以固定的范围和固定的日期无法同时得到兑现。
- **时间是你唯一无法收回的资源。** 资金和范围可以重新协商；一个错过的季度却不行。
- **反馈需要一个节奏。** 利益相关方、用户以及团队本身都在定期的检查点上学得最好。
- **确定优先级是令人不舒服的。** 没有一个约束，团队就会回避选择什么不做。
- **质量不应当是那个变量。** 如果必须有所让步，让步的应当是范围，而不是测试或代码健康。
- **人们需要可预测性。** 一个已知的节奏支持[可持续节奏](../可持续节奏/)；无休止的赶工则不然。

## 解决方案

选择一个时长，在开始之前就对它作出承诺，并在时间用完时结束这项活动，无论完成了多少。[项目管理三角](https://en.wikipedia.org/wiki/Project_management_triangle)指出，时间、成本和范围之间是相互权衡的。时间盒固定了时间（通常也固定了成本，因为团队是固定的），这就让范围成为了那个变量。只有当工作按照价值排序，使掉到末尾的是最不重要的条目时，这种做法才会奏效。

参与者有：

- **时间盒**：一个有着明确开始和结束的固定时间段，例如一个两周的迭代、一个一天的[探针](../探针/)，或者一次十五分钟的会议。
- **一个确定了优先级的范围**：一份有序的工作列表，常常使用 [MoSCoW 方法](https://en.wikipedia.org/wiki/MoSCoW_method)（必须有、应该有、可以有、这次不会有）进行分类，使必需的部分能够宽松地装进去，而较低的优先级则吸收不确定性。
- **一个目标**：一句说明这个时间盒是为了什么的话，它指导着时间盒之内的权衡。
- **一个质量标准**：通常是[完成的定义](../完成的定义/)，它在范围变化的时候保持固定。
- **时间盒结束时的评审**：对已完成内容的一次检查，之后未完成的条目会被退回到待办事项列表中重新排定优先级，而不是被自动地带入下一个时间盒。

[Scrum](https://en.wikipedia.org/wiki/Scrum_(project_management)) 框架就是建立在时间盒之上的。2020 年版的 Scrum 指南把冲刺描述为长度固定、不超过一个月的事件，把一个月的冲刺的冲刺计划会限定在最多八个小时，冲刺评审会限定在四个小时，冲刺回顾会限定在三个小时，较短的冲刺则相应地有更短的上限，并把每日 Scrum 规定为一个十五分钟的事件。动态系统开发方法（DSDM）把时间盒与 MoSCoW 优先级搭配在一起。Basecamp 的 *Shape Up* 使用六周的周期，用一个固定的“胃口”（appetite）来代替估算。

### 它与它的邻居有何不同

时间盒限制的是你在某件事情上工作*多长时间*。一个[在制品限制](../在制品限制/)限制的是你同时处理*多少件*事情。两者可以很好地结合，而看板团队常常在完全没有迭代的情况下使用在制品限制。一个[超时](../超时/)是运行时层面的近亲：一个程序在一段固定的延迟之后放弃一次调用。时间盒把同样的想法应用于人的工作。一场[死亡行军](../死亡行军/)是当截止日期固定、而范围不允许变动时所发生的事情；时间盒恰恰通过让范围让步来避免它。

## 结构

```mermaid
flowchart LR
    B[Ordered backlog] --> P[Plan: fit musts within capacity, add shoulds and coulds]
    P --> W[Work within the box]
    W --> E{Time is up}
    E --> D[Done items: release or demo]
    E --> U[Unfinished items: back to backlog]
    D --> R[Review and retrospective]
    U --> B
    R --> B
```

计划从有序的待办事项列表中选取工作并填满时间盒，使必须有的部分只占用一部分产能，为估算误差留出余地。工作一直进行到结束时间，而不是直到计划完成为止。在边界处，已完成的条目被发布或演示，未完成的条目回到待办事项列表中，在那里与其他一切重新竞争，而[回顾会议](../回顾会议/)会把教训输入到下一个计划中。

## 示例

这段 TypeScript 对一个交付团队的两周时间盒进行了建模。计划使用 MoSCoW 优先级根据产能来安排工作，并有一条规则规定必须有的部分最多只能占用 60% 的产能。关闭时间盒时永远不会延长它；它会对工作进行划分，并把其余的部分退回去。

```typescript
type Priority = "must" | "should" | "could";

interface WorkItem {
  id: string;
  title: string;
  priority: Priority;
  estimateDays: number;
  status: "todo" | "in-progress" | "done";
}

interface Timebox {
  goal: string;
  startsOn: Date;
  endsOn: Date;
  capacityDays: number;
  items: WorkItem[];
}

const MUST_SHARE_LIMIT = 0.6;
const rank: Record<Priority, number> = { must: 0, should: 1, could: 2 };

export function planTimebox(
  goal: string,
  startsOn: Date,
  lengthDays: number,
  capacityDays: number,
  backlog: readonly WorkItem[],
): { timebox: Timebox; deferred: WorkItem[] } {
  const ordered = [...backlog].sort((a, b) => rank[a.priority] - rank[b.priority]);
  const mustDays = ordered.filter((i) => i.priority === "must").reduce((s, i) => s + i.estimateDays, 0);
  if (mustDays > capacityDays * MUST_SHARE_LIMIT) {
    throw new Error(
      `Must-haves need ${mustDays} days but only ${capacityDays * MUST_SHARE_LIMIT} fit safely; cut scope, not time.`,
    );
  }

  const items: WorkItem[] = [];
  const deferred: WorkItem[] = [];
  let used = 0;
  for (const item of ordered) {
    if (used + item.estimateDays <= capacityDays) {
      items.push({ ...item, status: "todo" });
      used += item.estimateDays;
    } else {
      deferred.push(item);
    }
  }

  const endsOn = new Date(startsOn);
  endsOn.setDate(endsOn.getDate() + lengthDays);
  return { timebox: { goal, startsOn, endsOn, capacityDays, items }, deferred };
}

export interface TimeboxOutcome {
  goal: string;
  delivered: WorkItem[];
  returnedToBacklog: WorkItem[];
  goalMet: boolean;
}

export function closeTimebox(box: Timebox, now: Date): TimeboxOutcome {
  if (now < box.endsOn) throw new Error("A timebox closes at its end time, not when the plan is finished.");
  const delivered = box.items.filter((i) => i.status === "done");
  // Unfinished work is not carried over automatically; it is reprioritized with everything else.
  const returnedToBacklog = box.items
    .filter((i) => i.status !== "done")
    .map((i) => ({ ...i, status: "todo" as const }));
  const goalMet = box.items.filter((i) => i.priority === "must").every((i) => i.status === "done");
  return { goal: box.goal, delivered, returnedToBacklog, goalMet };
}
```

下面是它在退货流程中的使用情况。在扣除了一个公共假日和值班职责之后，团队在这两周里有 16 个开发者人日的产能。

```typescript
const backlog: WorkItem[] = [
  { id: "RET-1", title: "Start a return from order history", priority: "must", estimateDays: 4, status: "todo" },
  { id: "RET-2", title: "Generate prepaid return label", priority: "must", estimateDays: 5, status: "todo" },
  { id: "RET-3", title: "Email return confirmation", priority: "should", estimateDays: 2, status: "todo" },
  { id: "RET-4", title: "Refund to original payment method", priority: "should", estimateDays: 4, status: "todo" },
  { id: "RET-5", title: "Choose drop-off point on a map", priority: "could", estimateDays: 3, status: "todo" },
];

const { timebox, deferred } = planTimebox(
  "Customers can start a return and print a label without contacting support",
  new Date("2026-11-30"),
  14,
  16,
  backlog,
);
console.log(timebox.items.map((i) => i.id), deferred.map((i) => i.id));
// [ 'RET-1', 'RET-2', 'RET-3', 'RET-4' ] [ 'RET-5' ]

// Two weeks later: the label vendor's sandbox was down for two days, so the refund work did not finish.
for (const item of timebox.items) item.status = item.id === "RET-4" ? "in-progress" : "done";

const outcome = closeTimebox(timebox, new Date("2026-12-14"));
console.log(outcome.goalMet, outcome.returnedToBacklog.map((i) => i.id));
// true [ 'RET-4' ]
```

目标达成了，因为必须有的部分装进去之后还绰绰有余。退款方面的工作回到了待办事项列表中，产品负责人下一次可能会把它排在第一位，也可能会认为流失地图现在更重要。没有人把时间盒“再延长两天”，也没有人为了把退款功能挤进去而跳过测试。

## 何时使用

- 工作是开放式的（研究、设计、探索），可能会无限制地扩张。
- 你需要一个固定的计划、评审和利益相关方反馈的节奏，例如迭代或发布火车。
- 会议习惯性地超时或跑题：设定一个时间盒和一份议程。
- 一个团队难以确定优先级；一个固定的边界会迫使人们讨论什么最重要。
- 个人的专注工作，在那里一个短的时间盒能帮助你有意识地开始和停止。

## 何时不使用

- 范围确实是固定的、不可分割的，例如一项除非完整否则就毫无用处的监管变更。如果你愿意，可以为各个步骤设定时间盒，但要诚实地承认交付物是由范围驱动的。
- 工作持续不断地、不可预测地到来，例如运维或支持。一个带有[在制品限制](../在制品限制/)的拉动系统通常比迭代更合适。
- 时间盒短到计划和评审的开销占据了工作的主导地位。
- 领导层会把每一个时间盒都当作对完整范围的承诺。那时时间盒就变成了一场带有日程表的[死亡行军](../死亡行军/)。
- 在中途停止是不安全的活动，例如一次事故响应或一次正在进行的数据库迁移。改为使用检查点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 限制了任何活动的成本，包括研究 | 一些有价值的工作在完成之前就被截断了 |
| 迫使人们确定优先级，并及早地交付最重要的条目 | 鼓励拆分工作，这需要付出努力，并且可能是人为的 |
| 为反馈和计划创造了一个可预测的节奏 | 时间盒结束时的压力可能会诱使团队削减质量而不是范围 |
| 在每一个边界处让延误及早地显现出来 | 迭代边界会增加计划和评审的开销 |
| 用节奏取代开放式的赶工，从而支持可持续节奏 | 固定的时间盒可能与基于流动的、由中断驱动的工作不太契合 |

核心矛盾在于尊重时间盒与完成那件事情之间。延长一次时间盒感觉无伤大雅，但它会摧毁时间盒的价值：如果终点可以移动，它就不再能迫使人们作出任何决定。另一方面，严厉地削减范围可能会让构建了一半的功能散落在各个迭代之中。解决之道在于你往时间盒里放什么：按照价值对工作排序，让必须有的部分远低于产能，把条目拆分得足够小以便能够完成，并通过一个共享的[完成的定义](../完成的定义/)保持质量不变。这样，时间盒就可以保持固定，而工作不会变得支离破碎。

## 实现要点

- **在开始之前决定长度，并保持它不变。** 一致的迭代长度让吞吐量可以随着时间进行比较。
- **陈述一个目标。** 一个目标让团队在出现意外时能够在时间盒之内作出合理的权衡。
- **让必须有的部分低于产能。** DSDM 的指南通常把必须有的部分控制在工作量的 60% 左右；确切的数字远没有留出余地重要。
- **不要自动带入未完成的工作。** 把它退回到待办事项列表中并重新排定优先级；在时间盒期间情况已经发生了变化。
- **保持质量固定。** 永远不要让“时间盒快结束了”成为跳过测试或评审的理由。
- **在会议中使用可见的时钟。** 只有当有人留意时间时，一次站会的时间盒才会奏效，就像在[每日站会](../每日站会/)中那样。
- **显式地为研究设定时间盒。** 每一个[探针](../探针/)都应当有一个在开始之前就商定好的时间盒。

## 相关模式

- [探针](../探针/)：一个有时间盒的实验；正是这个盒子防止了它变成一个项目。
- [在制品限制](../在制品限制/)：限制的是并发而不是时长；两者是互补的。
- [完成的定义](../完成的定义/)：固定的质量标准，让范围而不是质量成为那个变量。
- [可持续节奏](../可持续节奏/)：时间盒通过用节奏取代开放式的赶工来支持它。
- [回顾会议](../回顾会议/)和[每日站会](../每日站会/)：大多数敏捷节奏中有时间盒的事件。
- [死亡行军](../死亡行军/)：同时固定时间和范围的结果。
- [超时](../超时/)：同样的想法在运行时应用于一次单独的远程调用。

## 参考文献与延伸阅读

- Ken Schwaber 和 Jeff Sutherland，*The Scrum Guide*，2020 年。<https://scrumguides.org/scrum-guide.html>
- Barry Boehm 和 Richard Turner，*Balancing Agility and Discipline: A Guide for the Perplexed*，Addison-Wesley，2004 年。讨论了把进度作为自变量。
- Ryan Singer，*Shape Up: Stop Running in Circles and Ship Work that Matters*，Basecamp，2019 年。<https://basecamp.com/shapeup>
- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，纪念版，Addison-Wesley，1995 年。
- C. Northcote Parkinson，*Parkinson's Law, and Other Studies in Administration*，Houghton Mifflin，1957 年。
- Francesco Cirillo，*The Pomodoro Technique*，Currency，2018 年。
- Agile Alliance，“Timebox”，Agile Glossary。<https://agilealliance.org/glossary/timebox/>
- Wikipedia，“Timeboxing”。<https://en.wikipedia.org/wiki/Timeboxing>
