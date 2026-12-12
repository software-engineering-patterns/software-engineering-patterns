---
title: 为延期项目增加人手
slug: 为延期项目增加人手
category: anti-patterns
kind: anti-pattern
summary: 用增加开发者来应对一个不断延误的软件进度，而由于熟悉期、重新划分工作和沟通的成本，这通常会让项目更加延期。
aliases:
  - 向延期项目增加人手
  - 布鲁克斯定律
  - 人海战术
  - Brooks's law
  - Throwing people at the problem
tags:
  - project-management
  - estimation
  - team-dynamics
  - staffing
related:
  - 死亡行军
  - 英雄开发者
  - 两个披萨团队
  - 康威定律
  - 时间盒
  - 流对齐团队
  - 结对编程
  - 第二系统效应
---
# 为延期项目增加人手

## 概要

当一个软件项目落后时，条件反射式的做法是增加开发者。Fred Brooks 观察到，这通常会适得其反，并把它表述为[布鲁克斯定律](https://en.wikipedia.org/wiki/Brooks%27s_law)：“向一个延期的软件项目增加人手，只会让它更加延期。”新人需要已经落后的那些人来培训，工作必须被重新划分，而每多一个人就会增加更多的沟通路径。修复的办法是改变范围、日期或计划，并且只在早期、为真正能够拆分的工作增加人手。

## 别名

布鲁克斯定律，来自《[人月神话](https://en.wikipedia.org/wiki/The_Mythical_Man-Month)》的第 2 章。非正式的说法有：“人海战术”、“九个女人无法在一个月内生出一个孩子”（这是对 Brooks 关于某些任务无法被划分这一观点的流行转述），或者就是“人月神话”本身，指的是人和月份可以互换这一错误的假设。

## 症状

- **人员数量是唯一被讨论的杠杆。** 状态会议从“我们落后了六周”直接转到“我们能找到多少个外包人员？”
- **新人一到，速度就下降。** 原来的团队整天都在回答问题、评审不熟悉的代码以及解释设计决定。
- **工作沿着随意的界线被拆分。** 为了让新人有事可做，拆分出来的任务与正在进行中的工作紧密耦合，所以合并和集成变得更加困难。
- **会议成倍增加。** 更多的人意味着更多的站会、更多的子团队之间的同步，以及更多的状态汇报。
- **计划仍然假设线性扩展。** 修订后的估算把剩余的工作量除以新的人员数量。

## 成因

- **人月谬误。** Brooks 的核心观点是：只有对于那些可以在工作者之间无需任何沟通就能划分的工作，人和月份才是可以互换的。软件在很大程度上不是那样的。
- **在压力下采取可见的行动。** 招聘或重新分配人员是一个管理者今天就能作出并向上汇报的决定。削减范围则需要与利益相关者进行更艰难的对话。
- **被低估的熟悉期。** 即使是有经验的开发者，也需要几周时间来学习一个领域、代码库、工具链和团队约定，然后他们产出的东西才会多于他们消耗的东西。
- **忽视了沟通开销。** 有 *n* 个人时，可能的两两沟通渠道的数量是 n(n-1)/2。从 5 个人增加到 10 个人，会让你从 10 个渠道增加到 45 个。
- **乐观的原始估算。** 项目之所以延期，是因为估算是错误的。然后，同样的估算习惯又产生了一个同样乐观的恢复计划，这是[计划谬误](https://en.wikipedia.org/wiki/Planning_fallacy)的一个例子。

## 后果

- **项目变得更加延期。** 生产率在熟悉期内下降，而如果截止日期临近，新人永远也无法偿还他们的入职成本。
- **质量下降。** 不熟悉的开发者在耦合的代码上工作会引入缺陷，而有经验的开发者忙于指导，无暇仔细评审。
- **原来的团队精疲力竭。** 同时进行教学、评审和交付，会把核心团队推向[死亡行军](../死亡行军/)。
- **对英雄的依赖加剧。** 少数理解这个系统的人成为了每一个问题的瓶颈，这就是[英雄开发者](../英雄开发者/)中描述的模式。
- **臃肿的结构持续存在。** 为一场危机而扩大的团队之后很少会缩小，而根据[康威定律](../康威定律/)，系统的设计开始反映那些仓促组建起来的子团队。

## 示例

一位交付经理在一个仓储管理版本上还剩十二周，而进度已经延误了六周。电子表格给出的答案是把团队从四个人翻倍到八个人。一个简单的模型让隐藏的成本变得可见。它不是一个精确的预测，但它的形状与 Brooks 的论证以及后来的模拟研究相吻合。

```typescript
interface TeamPlan {
  veterans: number;          // people already productive on the project
  newcomers: number;         // people added at week 0
  remainingWork: number;     // in veteran-weeks of effort
  rampUpWeeks: number;       // weeks until a newcomer is fully productive
  mentoringCost: number;     // fraction of a veteran's week each newcomer consumes while ramping
  overheadPerChannel: number // fraction of a person-week lost per communication channel
}

export function weeksToFinish(plan: TeamPlan, maxWeeks = 104): number {
  let remaining = plan.remainingWork;
  const people = plan.veterans + plan.newcomers;
  const channels = (people * (people - 1)) / 2;

  for (let week = 1; week <= maxWeeks; week++) {
    const ramp = Math.min(1, week / plan.rampUpWeeks);
    const newcomerOutput = plan.newcomers * ramp;
    const mentoring = plan.newcomers * (1 - ramp) * plan.mentoringCost;
    const overhead = channels * plan.overheadPerChannel;
    const output = Math.max(0, plan.veterans - mentoring + newcomerOutput - overhead);
    remaining -= output;
    if (remaining <= 0) return week;
  }
  return Number.POSITIVE_INFINITY;
}

const base = { veterans: 4, remainingWork: 64, rampUpWeeks: 12, mentoringCost: 0.75, overheadPerChannel: 0.05 };
console.log("Stay at 4:", weeksToFinish({ ...base, newcomers: 0 }));  // 18
console.log("Grow to 8:", weeksToFinish({ ...base, newcomers: 4 }));  // 16, not the 9 the spreadsheet promised
console.log("Grow to 12:", weeksToFinish({ ...base, newcomers: 8 })); // 16: overhead eats the extra people
```

电子表格承诺，把团队翻倍会让剩余的时间减半，并让这个版本在十二周的截止日期之前完成。对于一个复杂领域中的熟悉期、指导和协调，取一些合理的数值，翻倍只节省了两周，仍然比日期晚了四周，而把团队扩大到三倍并不能再节省任何时间。稍微调整一下数字，收益就可能变成负数，而这正是 Brooks 对一个已经延期的项目所作的断言：当截止日期到来时，新人仍然是一项净成本。这个模型还遗漏了一些在实践中会让事情变得更糟的效应，例如重新划分工作所需的时间，以及来自不熟悉的代码的额外缺陷。

## 重构后的方案

把延期当作关于估算和范围的信息，并使用那些能立即生效的杠杆。

1. **诚实地重新估算。** 如果最初的里程碑延误了，就假设估算的其余部分也以同样的方式过于乐观；Brooks 在他的重新排期分析中恰好讲解了这种情况。不要计划去“弥补”这次延误。
2. **削减或推迟范围。** 按价值对剩余的功能进行排序，并发布那些能装得下的功能。一个按时发布的更小的版本，通常比一个较晚发布的完整版本更有价值。
3. **移动日期。** 如果范围无法缩小，就尽早说出来，并一次性地、留有余量地移动日期，而不是一再地延误。
4. **为现有团队清除障碍。** 取消非必要的会议，保护专注时间，并把运维上的打扰从关键路径上移走。
5. **只在工作能够干净地拆分的地方增加人手。** 一个有着清晰接口的独立部分（一个数据迁移脚本、一个报表导出、测试自动化）可以吸纳一位有经验的人，而几乎不产生耦合。当你确实增加了某个人时，通过[结对编程](../结对编程/)让新人与老手结对，可以加快熟悉过程。

范围这个杠杆很容易变得具体：

```typescript
interface Feature { id: string; title: string; effortWeeks: number; value: number; mustHave: boolean }

export function planRelease(features: Feature[], capacityWeeks: number) {
  const ranked = [...features].sort((a, b) =>
    Number(b.mustHave) - Number(a.mustHave) || b.value / b.effortWeeks - a.value / a.effortWeeks);

  const included: Feature[] = [];
  const deferred: Feature[] = [];
  let used = 0;
  for (const feature of ranked) {
    if (used + feature.effortWeeks <= capacityWeeks) { included.push(feature); used += feature.effortWeeks; }
    else deferred.push(feature);
  }
  const missingMustHaves = deferred.filter((f) => f.mustHave).map((f) => f.id);
  return { included, deferred, usedWeeks: used, missingMustHaves };
}

// Usage: 4 people x 12 weeks, minus 20% for meetings and support.
const capacity = 4 * 12 * 0.8;
const release = planRelease([
  { id: "WMS-1", title: "Pick-list generation", effortWeeks: 14, value: 10, mustHave: true },
  { id: "WMS-2", title: "Barcode scanning", effortWeeks: 12, value: 9, mustHave: true },
  { id: "WMS-3", title: "Cycle counting", effortWeeks: 10, value: 6, mustHave: false },
  { id: "WMS-4", title: "Custom label designer", effortWeeks: 16, value: 3, mustHave: false },
  { id: "WMS-5", title: "Returns workflow", effortWeeks: 9, value: 7, mustHave: false },
], capacity);

console.log(release.included.map((f) => f.id), release.deferred.map((f) => f.id), release.missingMustHaves);
```

输出为与利益相关者的对话提供了一个具体的形状：这些功能在这个日期发布，这些功能移到下一个版本，而没有任何必备功能处于风险之中。如果 `missingMustHaves` 不为空，诚实的回答就是一个新的日期，而这样的对话最好在第一周进行，而不是在第十一周。

布鲁克斯定律有一些值得了解的局限。Steve McConnell 指出，在一个项目的早期，或者为能够很好地划分的工作增加人手，是可以有帮助的；这条定律在项目的后期以及在紧密耦合的工作上影响最大。那些发展得很好的组织，是通过增加完整的、有着清晰所有权的小团队来做到这一点的，就像[两个披萨团队](../两个披萨团队/)和[流对齐团队](../流对齐团队/)那样，而不是通过把一个团队不断扩大。

## 何时使用

在以下情况下，向一个延期的项目增加人手可以是一个合理的、有意为之的选择：

- **增加的工作是真正独立的**，例如一次独立的数据迁移，或者一个只使用一个稳定 API 的新客户端，并且新人在这类工作上很有经验。
- **新人已经了解这个代码库**，例如从另一个团队回来的、曾经构建过其中一部分的工程师，所以熟悉期很短。
- **截止日期足够远**，使熟悉期的成本能够被绰绰有余地偿还。
- **瓶颈是一项狭窄的、定义明确的技能**（无障碍审计、性能剖析、一个特定的数据库），一位专家可以运用它，而无需加入整个团队的工作流程。

## 何时不使用

- **当截止日期只剩几周时。** 熟悉期不会及时结束。
- **当剩余的工作紧密耦合时**，例如集成、一个核心领域模型或者一次横切的重构。
- **当团队已经因为支持工作和会议而不堪重负时**；新人首先会增加这份负担。
- **当真正的问题是一个不切实际的范围或估算时。** 改为修复那个问题。
- **当仅有的几位专家已经是瓶颈时。** 更多的人意味着同样的几个人要回答更多的问题。

## 相关模式

- [死亡行军](../死亡行军/)：一个不顾不可能的约束而被强行推进的项目；增加人手是一种常见的、失败的挽救它的尝试。
- [英雄开发者](../英雄开发者/)：有新人加入的延期项目会让专家变得更加核心、更加超负荷。
- [两个披萨团队](../两个披萨团队/)：小团队限制了沟通路径，也就是布鲁克斯定律所描述的成本。
- [流对齐团队](../流对齐团队/)：通过增加有着清晰所有权的团队来扩展，而不是扩大一个团队。
- [康威定律](../康威定律/)：仓促组建的子团队会塑造它们所工作的架构。
- [时间盒](../时间盒/)：固定时间而改变范围是主要的替代杠杆。
- [结对编程](../结对编程/)：当你确实增加了某个人时，它能加快入职过程。
- [第二系统效应](../第二系统效应/)：Brooks 的另一个警告，常常是项目一开始就延期的原因。

## 参考文献与延伸阅读

- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，Addison-Wesley，1975 年；纪念版，1995 年。第 2 章“The Mythical Man-Month”阐述了布鲁克斯定律；纪念版对它进行了重新审视。<https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- Wikipedia，“Brooks's law”。<https://en.wikipedia.org/wiki/Brooks%27s_law>
- Steve McConnell，*Rapid Development: Taming Wild Software Schedules*，Microsoft Press，1996 年。把向延期项目增加人手列为经典错误之一。
- Steve McConnell，“Brooks' Law Repealed?”，载于 *IEEE Software*，1999 年。讨论了增加人手何时能够、何时不能提供帮助。
- Tarek Abdel-Hamid 和 Stuart Madnick，*Software Project Dynamics: An Integrated Approach*，Prentice Hall，1991 年。人员配置与进度的系统动力学模型，包括布鲁克斯定律。
- Tom DeMarco 和 Timothy Lister，*Peopleware: Productive Projects and Teams*，Dorset House，1987 年。关于团队的形成，以及为什么团队不是可以互换的零件。
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。关于团队规模、认知负荷以及通过团队结构进行扩展。<https://teamtopologies.com/book>
- Wikipedia，“Planning fallacy”。<https://en.wikipedia.org/wiki/Planning_fallacy>
