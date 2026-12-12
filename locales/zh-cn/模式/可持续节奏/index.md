---
title: 可持续节奏
slug: 可持续节奏
category: organizational
kind: pattern
summary: 以团队可以无限期保持下去的节奏进行计划和工作，把经常性的加班当作一个计划问题的迹象，而不是它的解决方案。
aliases:
  - 每周 40 小时
  - 充满活力的工作
  - 恒定的节奏
  - 40-hour week
  - Energized work
  - Constant pace
tags:
  - agile
  - extreme-programming
  - planning
  - team-health
related:
  - 死亡行军
  - 英雄开发者
  - 在制品限制
  - 时间盒
  - 回顾会议
  - 为延期项目增加人手
  - 开发者体验调查
  - 错误预算
---
# 可持续节奏

## 概要

可持续节奏意味着团队只承诺它能够在正常工作时间内完成的工作，一周又一周，并把长时间工作当作一个需要调查的例外，而不是一根可以拉动的杠杆。疲惫的人会写出更多的缺陷，作出更糟糕的决定，并最终离开，所以从长远来看最快的节奏是稳定的节奏。这种实践来自极限编程，它最初的名字是“每周 40 小时”。

## 别名

每周 40 小时（40-hour week，*Extreme Programming Explained* 第一版中最初的名称）；充满活力的工作（energized work，第二版中的名称）；恒定的节奏（constant pace，来自敏捷宣言的原则）。

## 意图

通过把工作量控制在能让人们清晰地思考、学习、休息并留下来的限度之内，来最大化一个团队在数月和数年之间的交付，而不是在下一个截止日期之前的交付。

## 问题

一个金融科技团队距离一个已经向媒体宣布的发布日期还有三个星期。待办事项是能装下的工作的两倍。总监要求“最后冲刺一把”：直到发布之前，每天晚上加班，外加每个周末加一天班。第一周，产出明显上升了。第二周，缺陷率攀升；晚上 11 点，一个迁移脚本被运行在了错误的数据库上，花了一天时间才撤销。第三周，人们变得烦躁易怒，代码评审变成了橡皮图章，还有两位工程师病倒了。团队按时发布了，带着一长串已知的缺陷，以及一个充满了捷径的代码库。

发布之后，这次“临时的”突击并没有结束，因为那些缺陷和捷径现在需要修复，而下一个功能已经被承诺出去了。六个月之内，两位最有经验的工程师离开了。他们的接替者需要几个月才能变得高效。一年之后，团队的吞吐量比那次冲刺之前还要低，而没有人把这两件事情联系起来。

陷阱在于，加班会产生一个可见的短期收益和一个不可见的长期损失。经理们看到的是这个星期有更多的工时和更多的提交。他们看不到那些在以后到来、并被归咎于其他原因的缺陷、返工、知识流失和人员流失。

## 背景与制约因素

- **截止日期是真实的。** 有些日期（一项监管变更、一次展会、一份合同）是无法移动的，而团队需要某种方式来满足它们。
- **工时不等于产出。** 知识工作依赖于专注和判断，而这两者都会随着疲劳而下降，远在人们注意到之前就开始了。
- **加班会掩盖计划错误。** 如果计划只有在每周工作 60 小时的情况下才行得通，那么计划就是错误的，而加班会阻止任何人发现这一点。
- **影响是延迟的。** 缺陷、[技术债务](https://en.wikipedia.org/wiki/Technical_debt)和人员离职，会在造成它们的长时间工作之后的几个星期或几个月才显现出来。
- **英雄主义会得到奖励。** 组织常常会表扬那个熬了一整夜来修复故障的人，这教会了每一个人：精疲力竭是受到重视的。
- **个体是有差异的。** 照护者、有健康问题的人以及身处其他时区的人，会为一种永远在线的文化付出更高的代价。

## 解决方案

让正常的工作时间成为计划的约束条件，并用显式的实践来保护它：

- **根据度量出来的产能而不是希望来进行计划。** 使用团队最近实际的吞吐量（速度，或者每周完成的条目数）来决定承诺多少。为打断、支持和学习留出余量。按照理论工时的 100% 来进行计划，就等于保证了会加班。
- **削减范围，而不是削减睡眠。** 当工作装不下时，就协商范围或日期。产品负责人对待办事项列表重新排序，使最有价值的工作最先完成，而在截止日期时剩下的就是最没有价值的。
- **允许加班一个星期，但绝不能是两个星期。** Beck 在 *Extreme Programming Explained* 第一版中的规则是，你可以加班一个星期，但连续的第二个星期就是一个信号，表明存在一个加班无法解决的问题。
- **限制在制品。** 一个[在制品限制](../在制品限制/)会阻止团队开始超过它能够完成的工作，而这是导致每个人永远都很忙、却什么也没有完成的最常见的途径。
- **让超负荷变得可见。** 跟踪团队层面的信号（下班后的呼叫、周末的部署、从一个迭代结转到下一个迭代的工作），并在[回顾会议](../回顾会议/)中讨论它们。
- **分摊负荷。** 公平地轮换值班，避免知识的单点，并且不要让一个[英雄开发者](../英雄开发者/)吸收掉每一个紧急情况。

参与者有：

- **团队**：承诺它能够完成的东西，并在它被超负荷使用时发出警报。
- **产品负责人或经理**：负责范围与日期之间的权衡，并保护团队免受那些未经它参与就作出的承诺的影响。
- **领导层**：塑造文化。如果领导者表扬英雄主义并在午夜发送消息，那么任何政策都无法存活下来。
- **信号**：让节奏变得可见的数据，在团队层面上进行汇总。

可持续节奏并不等同于慢慢地工作或者逃避截止日期。一个处于可持续节奏的团队在白天是专注而快速的；它只是不会为了在今天看起来很忙而预支明天的精力。

## 结构

```mermaid
flowchart TD
    Throughput[Measured throughput] --> Plan[Plan iteration to capacity with slack]
    Plan --> Work[Work in normal hours with WIP limits]
    Work --> Signals[Team-level signals: after-hours work, carry-over, pages]
    Signals --> Check{Overload this iteration?}
    Check -->|no| Throughput
    Check -->|yes, first time| Retro[Name it in the retrospective]
    Retro --> Adjust[Cut scope, move date, fix causes]
    Adjust --> Throughput
    Check -->|yes, two in a row| Escalate[Escalate: the plan is wrong]
    Escalate --> Adjust
```

计划从团队实际交付了什么开始，而不是从它希望能够交付什么开始。在迭代期间，团队在正常的工作时间内工作，并对在制品加以限制。在结束时，团队层面的信号会显示节奏是否得以保持。一个超负荷的迭代会被记录下来，并讨论其原因；连续两个超负荷的迭代则意味着计划或承诺是错误的，而解决方法是改变范围或日期，而不是更多的工时。

## 示例

代码无法让一个团队休息，但它可以让计划变得诚实，让超负荷变得可见。第一个模块把度量出来的吞吐量转化为一个基于产能的、带有显式余量的承诺。第二个模块根据团队已经在记录的事件（例如呼叫、部署和提交）计算出团队层面的超负荷信号，而不会单独挑出个人。

```typescript
export interface IterationHistory {
  iteration: number;
  committedPoints: number;
  completedPoints: number;
}

export interface CapacityPlan {
  forecastPoints: number;
  commitPoints: number;
  slackPoints: number;
  note: string;
}

export function planCapacity(
  history: IterationHistory[],
  availabilityRatio: number, // e.g. 0.8 when one of five people is on vacation
  slackRatio = 0.2,          // reserved for support, interruptions, and learning
): CapacityPlan {
  const recent = history.slice(-4);
  if (recent.length === 0) throw new Error("Need at least one completed iteration to plan");

  const completed = recent.map((h) => h.completedPoints).sort((a, b) => a - b);
  const median = completed.length % 2 === 1
    ? completed[(completed.length - 1) / 2]
    : (completed[completed.length / 2 - 1] + completed[completed.length / 2]) / 2;

  const forecast = median * availabilityRatio;
  const commit = Math.floor(forecast * (1 - slackRatio));
  const overcommitted = recent.filter((h) => h.completedPoints < h.committedPoints * 0.8).length;

  return {
    forecastPoints: Math.round(forecast),
    commitPoints: commit,
    slackPoints: Math.round(forecast) - commit,
    note: overcommitted >= 2
      ? `Carried over more than 20% in ${overcommitted} of the last ${recent.length} iterations: commit less, not longer hours`
      : "Commitment is within recent capacity",
  };
}
```

第二部分寻找发生在团队商定的工作时间之外的工作。它使用每一个事件在团队所在时区中的本地时间，并且只报告汇总数据：

```typescript
export interface WorkEvent {
  kind: "page" | "deploy" | "commit";
  at: Date;
}

export interface WorkingHours {
  timeZone: string;   // IANA name, e.g. "America/Chicago"
  startHour: number;  // inclusive, local time
  endHour: number;    // exclusive, local time
  workdays: number[]; // 1 = Monday ... 7 = Sunday
}

const WEEKDAY: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

function isOutsideHours(at: Date, hours: WorkingHours): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: hours.timeZone,
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(at);
  const weekday = WEEKDAY[parts.find((p) => p.type === "weekday")?.value ?? ""];
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  return !hours.workdays.includes(weekday) || hour < hours.startHour || hour >= hours.endHour;
}

export function overloadSignals(events: WorkEvent[], hours: WorkingHours) {
  const byKind = new Map<WorkEvent["kind"], { total: number; outside: number }>();
  for (const e of events) {
    const entry = byKind.get(e.kind) ?? { total: 0, outside: 0 };
    entry.total++;
    if (isOutsideHours(e.at, hours)) entry.outside++;
    byKind.set(e.kind, entry);
  }
  return [...byKind].map(([kind, { total, outside }]) => ({
    kind,
    total,
    outsideHoursShare: total === 0 ? 0 : Math.round((outside / total) * 100) / 100,
  }));
}
```

在迭代计划会和回顾会议上，团队会同时查看这两者：

```typescript
const plan = planCapacity(
  [
    { iteration: 21, committedPoints: 40, completedPoints: 31 },
    { iteration: 22, committedPoints: 38, completedPoints: 29 },
    { iteration: 23, committedPoints: 34, completedPoints: 32 },
    { iteration: 24, committedPoints: 36, completedPoints: 30 },
  ],
  0.8,
);
console.log(plan);
// { forecastPoints: 24, commitPoints: 19, slackPoints: 5,
//   note: "Carried over more than 20% in 2 of the last 4 iterations: commit less, not longer hours" }

const signals = overloadSignals(
  [
    { kind: "page", at: new Date("2026-03-10T07:45:00Z") },  // 02:45 local
    { kind: "page", at: new Date("2026-03-10T15:10:00Z") },  // 10:10 local
    { kind: "deploy", at: new Date("2026-03-14T17:00:00Z") }, // Saturday
    { kind: "deploy", at: new Date("2026-03-12T16:30:00Z") },
  ],
  { timeZone: "America/Chicago", startHour: 9, endHour: 18, workdays: [1, 2, 3, 4, 5] },
);
console.log(signals);
// [ { kind: "page", total: 2, outsideHoursShare: 0.5 },
//   { kind: "deploy", total: 2, outsideHoursShare: 0.5 } ]
```

这个计划是有意让人不舒服的：团队一直以来承诺的是 36 到 40 点，而完成的大约是 30 点，而在有一个人缺席的情况下，诚实的承诺是 19 点。其中的差距就是旧计划悄悄假定的加班。一半的呼叫在夜间到来，是一个需要修复的可靠性问题，或许可以通过收紧一项[错误预算](../错误预算/)政策来解决，而不是一个生活中的既定事实。

谨慎地使用这样的信号。在团队层面上进行汇总，首先与团队分享它们，并且永远不要用它们来给个人排名。一旦它们变成了一种监视工具，人们就会绕开它们，而你会同时失去数据和信任。

## 何时使用

- 总是如此，作为任何预计要一起工作超过几个星期的团队的默认做法。
- 当一个团队经常把未完成的工作从一个迭代结转到下一个迭代时。
- 当缺陷率、事故或人员流失正在上升，而没有人能说出原因时。
- 当计划是由团队之外的人制定、并以固定的范围和固定的日期交下来时。
- 当值班或支持的负荷不均匀，而少数几个人承担了其中的大部分时。

## 何时不使用

- 没有任何理由放弃这个原则，但存在一些狭窄的情况，可以作出一个简短的、有意识的例外：一个真正的紧急情况，例如一次安全漏洞或一次生产故障，处理几天，之后再安排恢复的时间。
- 一个对业务很重要的、真正固定的外部截止日期，可能值得付出一个星期的额外努力，这由团队自己选择，并且范围已经被削减到了极限。如果需要的不止这些，那么计划就已经失败了，而加班也救不了它。
- 不要把它当作一个上限，去限制有积极性的个人选择在自己的时间里学习或探索什么；目标是保护团队的工作节奏，而不是管控私人的热情。
- 不要把它当作逃避承诺或忽视紧迫性的理由。可持续节奏是一个稳定而快速的节奏，而不是一个缓慢的节奏。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通过更少的缺陷和更少的返工实现更高的长期吞吐量 | 短期产出看起来比加班时要低 |
| 更低的人员流失保留了知识和团队凝聚力 | 需要对有权势的利益相关方说“不”，或者说“那个日期不行” |
| 清晰的思考会带来更好的设计和运维决策 | 需要诚实的度量，而一些组织会抵制这一点 |
| 超负荷变成了一个可见的计划信号，而不是一项隐藏的成本 | 在计算工时的旁观者看来，余量可能像是闲置 |
| 对有照护或健康方面限制的人更具包容性 | 有些危机确实需要一阵额外的努力 |

核心矛盾在于可见的短期产出与不可见的长期产能之间。加班之所以有吸引力，是因为它的收益在这个星期就显现出来了，而它的成本要到下个季度才显现，并且出现在别人的预算中。可持续节奏要求经理们信任延迟出现的证据：更低的缺陷率、更稳定的交付，以及留下来的人。用简单的团队层面的度量让这些证据变得可见，并把每一个“就这一次”的请求都当作一个关于范围而不是工时的问题。

## 实现要点

- **根据数据作出承诺。** 根据最近完成的工作进行计划，根据人员可用情况进行调整，再减去余量。如果利益相关方的日期装不下，就展示这些数字，并协商范围。
- **把所有的工作都算进去。** 支持、值班、面试和会议都会消耗产能。只计算功能工作的计划，总是会过度承诺。
- **当心[死亡行军](../死亡行军/)。** 一个从一开始就假定持续加班的项目计划就是一场死亡行军，而在后期增加人手通常会让它变得更糟（[为延期项目增加人手](../为延期项目增加人手/)）。
- **使用[时间盒](../时间盒/)。** 范围可变的固定迭代会迫使人们及早地进行关于范围的对话。
- **把英雄主义当作一种坏味道。** 当有人在凌晨 2 点力挽狂澜时，感谢他们，然后在[回顾会议](../回顾会议/)中问一问，为什么这个系统需要被拯救。
- **对团队进行调查。** 一次定期的[开发者体验调查](../开发者体验调查/)能够捕捉到指标所遗漏的疲劳和挫败感。
- **保护恢复的时间。** 在一次无法避免的突击之后，明确地把时间还回去。一个从不恢复的团队会滑向长期的[职业倦怠](https://en.wikipedia.org/wiki/Occupational_burnout)。

## 已知应用

- 极限编程把每周 40 小时作为它最初的十二项实践之一，后来又把它重新表述为充满活力的工作。
- 敏捷宣言的原则指出，敏捷过程倡导可持续的开发，而发起人、开发者和用户应当能够无限期地保持一个恒定的节奏。
- 电子游戏行业长期存在的“crunch”（赶工）历史，在媒体和 [Wikipedia](https://en.wikipedia.org/wiki/Crunch_(video_games)) 上都有大量的记录，可以作为一个警示性的反例。
- DORA 研究项目（在 *Accelerate* 中有所总结）报告说，与高交付绩效相关联的实践，也与更少的倦怠相关联。

## 相关模式

- [死亡行军](../死亡行军/)：围绕持续加班来计划一个项目的反模式。
- [英雄开发者](../英雄开发者/)：一个人的长时间工作掩盖了系统性问题的反模式。
- [在制品限制](../在制品限制/)：限制并发的工作，使团队去完成工作而不是在工作之间周旋。
- [时间盒](../时间盒/)：固定时间并改变范围，这是可持续计划的核心动作。
- [回顾会议](../回顾会议/)：团队定期检查它的节奏是否得以保持的地方。
- [为延期项目增加人手](../为延期项目增加人手/)：对一个过度承诺的计划的另一种诱人的非解决方案。
- [错误预算](../错误预算/)：限制运维苦差和呼叫负荷，这是加班的一个常见的隐藏来源。
- [开发者体验调查](../开发者体验调查/)：直接度量疲劳和摩擦。

## 参考文献与延伸阅读

- Kent Beck，*Extreme Programming Explained: Embrace Change*，Addison-Wesley，1999 年。引入了每周 40 小时的实践。
- Kent Beck 和 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。把它重新表述为充满活力的工作。
- Kent Beck 等，“Principles behind the Agile Manifesto”，2001 年。<https://agilemanifesto.org/principles.html>
- Tom DeMarco 和 Timothy Lister，*Peopleware: Productive Projects and Teams*，第 3 版，Addison-Wesley，2013 年。
- Tom DeMarco，*Slack: Getting Past Burnout, Busywork, and the Myth of Total Efficiency*，Broadway Books，2001 年。
- Edward Yourdon，*Death March*，第 2 版，Prentice Hall，2003 年。
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。<https://itrevolution.com/product/accelerate/>
- Wikipedia，“Extreme programming practices”。<https://en.wikipedia.org/wiki/Extreme_programming_practices>
