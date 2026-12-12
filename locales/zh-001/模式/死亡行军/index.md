---
title: 死亡行军
slug: 死亡行军
category: anti-patterns
kind: anti-pattern
summary: 一个每个人都能看出注定要失败的项目，继续朝着一个不可能实现的截止日期行进，靠加班而不是靠计划维系着。
aliases:
  - 死亡行军
  - 不可能的任务项目
  - 赶工
  - Mission Impossible Project
  - Crunch
tags:
  - project-management
  - estimation
  - sustainable-pace
  - team-health
  - scheduling
related:
  - 可持续节奏
  - 为延期项目增加人手
  - 英雄开发者
  - 时间盒
  - 最小可行产品
  - 在制品限制
  - 大爆炸式重写
  - 蘑菇管理
---
# 死亡行军

## 概要

死亡行军是这样一个项目：它的进度、预算、人员配置或范围与现实相差如此之远，以至于参与其中的人都知道它会失败，然而它仍在继续。组织没有重新协商计划，而是要求更多的工作时间：晚上、周末、取消的假期。项目要么延期交付并且质量糟糕，要么彻底崩溃，而且它通常会拖垮团队中的很大一部分人。

## 别名

Edward Yourdon 在 *Death March*（1997 年）中为这个术语命名并使其广为流传，这本书至今仍是关于这个主题的标准论述。游戏行业把同样的动态称为“赶工”（crunch）或[赶工期](https://en.wikipedia.org/wiki/Crunch_(video_games))。你还会听到“不可能的任务项目”（mission impossible project）、“向大海进军”（a march to the sea），或者干脆就是“吞掉了去年一整年的那个项目”。

## 症状

死亡行军很少会自我宣告。下面这些迹象组合在一起，就是警告：

- **截止日期先于计划出现。** 一个日期是由一个销售承诺、一次展会、一位监管者或一位高管确定的，然后估算被倒推回去以适应它。没有人能指出是哪一份预测得出了这个日期。
- **数字严重偏离。** Yourdon 的工作定义是一个其参数超出正常水平 50% 或更多的项目：只有一个合理估算所需时间的一半、人员的一半、预算的一半，或者功能或性能目标是正常的两倍。
- **加班是计划，而不是例外。** 每周六十小时的工作时间出现在人员配置的电子表格中。“我们会在周末补回来”在计划会议上被一本正经地说出来。
- **在日期被冻结的同时，范围也被冻结了。** [项目管理三角](https://en.wikipedia.org/wiki/Project_management_triangle)中的每一个约束都是固定的，所以唯一剩下的变量就是团队的健康和产品的质量。
- **状态报告一直是绿色，直到它变成红色。** 里程碑在几个月里一直被报告为“按计划进行”，然后项目直接跳到“危急”。这常常源自于[蘑菇管理](../蘑菇管理/)，在那种情况下，做工作的人和作出承诺的人之间不进行交流。
- **测试和设计首先被砍掉。** 代码评审变成了橡皮图章，自动化测试是“发布之后再说”，而缺陷积压的增长速度超过了功能清单的缩减速度。
- **人们悄悄地离开。** 辞职、病假和调岗申请增多。留下来的人常常是项目现在所依赖的[英雄开发者](../英雄开发者/)。

## 成因

- **政治凌驾于算术之上。** 承诺是为了赢得一份合同、满足董事会或者压过一个竞争对手而作出的。Yourdon 把政治列为最常见的根本原因：项目的真正目标并不总是它所宣称的那个。
- **天真的乐观主义。** 团队和经理会系统性地低估。[计划谬误](https://en.wikipedia.org/wiki/Planning_fallacy)有着充分的文献记录，而新技术、新领域和新团队都会扩大这个差距。
- **相信压力能产生产出。** 那些曾经看到过一次短暂的冲刺挽救了一次发布的经理，会把它推广到六个月。DeMarco 和 Lister 在 *Peopleware* 中指出，处于时间压力之下的人并不会思考得更快；他们会偷工减料。
- **沉没成本。** 在投入了一年之后，停下来感觉像是承认失败，所以组织继续付钱。这是项目规模上的[沉没成本](https://en.wikipedia.org/wiki/Sunk_cost)陷阱。
- **没有传递坏消息的机制。** 如果报告一次延误会受到惩罚，延误就会被隐瞒，直到再也瞒不住为止。项目在暗中积累着进度债务。
- **大爆炸式的范围。** 一次[大爆炸式重写](../大爆炸式重写/)或一个“在第四季度之前替换一切”的计划没有中间版本，所以没有任何关于计划是错误的早期反馈。
- **把员工当作可以互换的。** 那些以为在后期雇佣更多人就能挽回时间的领导者，会一头撞上[布鲁克斯定律](https://en.wikipedia.org/wiki/Brooks%27s_law)，这在[为延期项目增加人手](../为延期项目增加人手/)中有所描述。

## 后果

- **质量崩溃。** 疲惫的人会犯更多的错误，而那些捕捉错误的保障措施（测试、评审、设计）是最先被砍掉的东西。发布之后的缺陷数量所花费的成本，常常高于节省下来的时间。
- **生产力下降而不是上升。** 持续的加班在几周之内就不再增加产出，然后通过返工、错误和疲劳减少产出。额外的工作时间出现在考勤表上，而不是出现在产品中。
- **知识流失了。** 最了解系统的工程师通常是最先精疲力竭或离开的人，这把一个延期的项目变成了一个无法维护的项目。
- **信任在两个方向上都被侵蚀。** 团队了解到估算会被忽视；管理层则了解到团队的估算“总是错的”。未来的计划会变得更糟，因为没有人相信这些数字。
- **组织会重蹈覆辙。** 如果一次死亡行军最终交付了，无论交付得多么糟糕，领导层常常会得出结论，认为这种方法奏效了。Yourdon 指出，有些组织把死亡行军当作它们正常的运作模式。
- **人的代价。** 健康问题、紧张的家庭关系和职业倦怠是真实的结果，而不是副作用。2004 年关于一家大型游戏工作室赶工问题的“EA Spouse”公开信，恰恰引起了公众对此的关注。

## 示例

开启一次死亡行军的决定通常是一张电子表格。下面是其背后的逻辑，以一个计划工具可能会使用的 TypeScript 代码的形式写出。它从一个固定的发布日期开始，然后计算人们必须工作多少个小时才能赶上它。

```typescript
interface Epic { name: string; estimatedDays: number }
interface Team { engineers: number; workdaysUntil(date: Date): number }

// "Plan" that fits the work to the date by inflating hours.
export function planToDeadline(epics: Epic[], team: Team, launch: Date) {
  const totalDays = epics.reduce((sum, e) => sum + e.estimatedDays, 0);
  const capacityAtEightHours = team.engineers * team.workdaysUntil(launch);
  const requiredHoursPerDay = (totalDays / capacityAtEightHours) * 8;

  return {
    launch,
    scope: epics.map((e) => e.name), // all of it, non-negotiable
    requiredHoursPerDay: Math.round(requiredHoursPerDay * 10) / 10,
    status: "on track" as const, // by definition
  };
}

const plan = planToDeadline(
  [
    { name: "Checkout rewrite", estimatedDays: 220 },
    { name: "New payment provider", estimatedDays: 140 },
    { name: "Loyalty program", estimatedDays: 160 },
    { name: "Mobile parity", estimatedDays: 180 },
  ],
  { engineers: 6, workdaysUntil: () => 90 },
  new Date("2027-03-15"),
);
console.log(plan.requiredHoursPerDay); // 10.4, so the plan says "work 10.4 hours a day"
```

这个函数中的每一个数字都是一个单点值。估算被当作是确定的，截止日期是固定的，范围是固定的，而唯一可以变动的输出是 `requiredHoursPerDay`。这个函数无法返回“这放不下”，所以它从来不会这样做。真实的计划也已经假设了人们能在四个半月里每天工作 10 小时并保持高效，没有生病，没有人员流失，也没有返工，而这些都不是真的。

## 重构后的方案

走出死亡行军的方法是把变量放回去。时间、范围、人员和质量不可能全都是固定的，而工作时长也不是一个免费的第四个杠杆。一个健康的计划根据证据进行预测，保持一种[可持续节奏](../可持续节奏/)，并让范围成为那个可以伸缩的东西。

具体来说：

1. **根据历史而不是希望进行预测。** 使用团队经过测量的吞吐量（每周完成的条目数），并模拟结果的范围，而不是给出一个单一的日期。
2. **让范围成为变量。** 按照价值对工作进行排序，并询问在业务部门能够接受的置信度之下，哪一部分能在截止日期之前完成。首先发布一个[最小可行产品](../最小可行产品/)。
3. **使用时间盒。** [时间盒](../时间盒/)固定时间而让范围让步，这正是死亡行军等式的反面。
4. **限制在制品。** 一个[在制品限制](../在制品限制/)让更少的事情更早地完成，所以如果日期提前到来，业务部门手里也有可以发布的东西。
5. **报告概率，而不是状态颜色。** “我们有 30% 的机会在 3 月 15 日之前完成全部四个史诗，有 85% 的机会完成前两个”是一场对话；“绿色”则不是。

```typescript
interface BacklogItem { name: string; priority: number; sizeInItems: number }

interface Forecast {
  item: string;
  cumulativeItems: number;
  probabilityByDeadline: number;
}

// Monte Carlo forecast from the last N weeks of measured throughput.
export function forecastScope(
  backlog: BacklogItem[],
  weeklyThroughputHistory: number[],
  weeksUntilDeadline: number,
  trials = 10_000,
  random: () => number = Math.random,
): Forecast[] {
  if (weeklyThroughputHistory.length === 0) throw new Error("Need throughput history");

  const outcomes: number[] = [];
  for (let t = 0; t < trials; t++) {
    let done = 0;
    for (let w = 0; w < weeksUntilDeadline; w++) {
      const sample = weeklyThroughputHistory[Math.floor(random() * weeklyThroughputHistory.length)];
      done += sample ?? 0;
    }
    outcomes.push(done);
  }

  const ranked = [...backlog].sort((a, b) => a.priority - b.priority);
  let cumulative = 0;
  return ranked.map((item) => {
    cumulative += item.sizeInItems;
    const hits = outcomes.filter((o) => o >= cumulative).length;
    return { item: item.name, cumulativeItems: cumulative, probabilityByDeadline: hits / trials };
  });
}

// Usage: ask what fits, at a stated confidence, at a sustainable pace.
const forecast = forecastScope(
  [
    { name: "New payment provider", priority: 1, sizeInItems: 28 },
    { name: "Checkout rewrite", priority: 2, sizeInItems: 44 },
    { name: "Loyalty program", priority: 3, sizeInItems: 32 },
    { name: "Mobile parity", priority: 4, sizeInItems: 36 },
  ],
  [5, 7, 4, 6, 8, 5, 6, 3, 7, 6], // finished items per week, last ten weeks
  18,
);

const committed = forecast.filter((f) => f.probabilityByDeadline >= 0.85).map((f) => f.item);
console.table(forecast);
console.log("Commit to:", committed); // likely only the first one or two epics
```

这段代码能够说不。它把“我们能赶上 3 月 15 日吗？”变成了“在 3 月 15 日之前我们能有把握地交付什么？”，而答案是一个带有概率的排序列表，产品负责人可以据此进行取舍。它假设的是正常的工作时间，因为吞吐量的历史数据是在正常的工作时间下测得的。如果答案仍然无法接受，对话就会转向那些真正有效的杠杆：削减范围、推迟日期，或者减少工作量（购买而不是构建、放弃一个平台），而不是转向工作时长。

如果你已经身处一场死亡行军之中，Yourdon 的实用建议仍然适用：尽早并反复地协商范围，无情地把功能分为必须、应该和可以三类，保护团队免受不必要的流程之扰，并亲自决定这个项目是否值得你付出健康。有时候，你所能做的最专业的事情，就是让概率变得可见，并让那些承担风险的人作出决定。

## 何时使用

没有任何好的理由去计划一场死亡行军，但一次短暂的、有边界的冲刺偶尔是一个合理的、有意为之的选择：

- **一个带有真实后果的硬性外部截止日期。** 一个监管合规日期，一个针对正在被积极利用的漏洞的安全补丁，或者一次合同规定的上线，错过它的代价远远高于几个疲惫的星期。即使在这种情况下，也要把它限制在几天或者几周之内。
- **一次真正的紧急情况。** 一次生产故障或数据丢失事故，值得全员投入。把它当作一次事故来对待，带有轮换和休息，而不是当作一个进度计划。
- **一次有明确终点的自愿冲刺。** 一个小团队在充分了解信息并真正同意的情况下，选择为一个发布窗口而冲刺，并在之后得到休假。
- **一个被明确定性为希望渺茫的项目。** Yourdon 描述了一些“神风”项目，团队在知道胜算很低的情况下加入它们，为了经验或者为了事业。如果每个人都知情并且同意，那它就是一场赌博，而不是一场欺骗。

## 何时不使用

- **当截止日期是任意的时。** 如果日期来自一张幻灯片、一个季度边界或一个愿望，就去协商它；不要为了它而配置人员。
- **当冲刺会持续超过几周时。** 持续加班的产出会降到正常产出以下，所以长时间的赶工不仅更残酷，而且更慢。
- **当发布之后的质量很重要时。** 在死亡行军中构建的系统会背负它的缺陷和捷径好几年。如果你必须维护它，你会连本带利地为这次赶工付出代价。
- **当团队没有发言权时。** 被假定而不是被同意的加班，正是组织失去它们最优秀的人的方式。
- **当增加人手是所提议的修复方法时。** 后期增加人员通常会让事情更加延期；参见[为延期项目增加人手](../为延期项目增加人手/)。
- **当组织每年都这样做时。** 反复出现的死亡行军是一个计划和文化问题，而修复它的地方在于承诺是如何作出的，而不在于人们工作得有多努力。

## 相关模式

- [可持续节奏](../可持续节奏/)：死亡行军所抛弃的实践，也是任何诚实的预测所假设的基线。
- [为延期项目增加人手](../为延期项目增加人手/)：一旦死亡行军明显延期，最常见的错误补救措施。
- [英雄开发者](../英雄开发者/)：死亡行军制造并依赖英雄，然后让他们精疲力竭。
- [蘑菇管理](../蘑菇管理/)：让一个注定失败的计划在几个月里保持“绿色”的信息鸿沟。
- [大爆炸式重写](../大爆炸式重写/)：死亡行军的一个常见来源，因为在一切都完成之前没有任何可以发布的结果。
- [时间盒](../时间盒/)：固定时间而让范围伸缩，这在结构上是死亡行军的反面。
- [最小可行产品](../最小可行产品/)：当完整的范围放不下时，给业务部门一些真正可以发布的东西。
- [在制品限制](../在制品限制/)：按价值顺序完成工作，使部分交付成为可能。

## 参考文献与延伸阅读

- Edward Yourdon，*Death March: The Complete Software Developer's Guide to Surviving "Mission Impossible" Projects*，Prentice Hall，1997 年。第 2 版以 *Death March* 为名出版，Prentice Hall，2003 年。关于这个主题的定义性著作。
- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，Addison-Wesley，1975 年；纪念版 1995 年。布鲁克斯定律的出处，以及关于延期的项目为何会更加延期的经典分析。
- Tom DeMarco 和 Timothy Lister，*Peopleware: Productive Projects and Teams*，Dorset House，1987 年；第 3 版，Addison-Wesley，2013 年。论加班、压力，以及为什么处于时间压力之下的人并不会工作得更好。
- Tom DeMarco，*Slack: Getting Past Burnout, Busywork, and the Myth of Total Efficiency*，Broadway Books，2001 年。主张组织需要储备能力以便适应变化。
- Kent Beck，*Extreme Programming Explained: Embrace Change*，Addison-Wesley，1999 年；第 2 版与 Cynthia Andres 合著，2004 年。引入了每周 40 小时工作制的实践，即如今大多数团队所说的可持续节奏。
- Steve McConnell，*Software Estimation: Demystifying the Black Art*，Microsoft Press，2006 年。如何把估算、目标和承诺区分开来。
- Daniel S. Vacanti，*Actionable Agile Metrics for Predictability*，ActionableAgile Press，2015 年。基于吞吐量的预测以及针对交付日期的蒙特卡洛模拟。
- Wikipedia，“Death march (project management)”。<https://en.wikipedia.org/wiki/Death_march_(project_management)>
- Wikipedia，“Crunch (video games)”。<https://en.wikipedia.org/wiki/Crunch_(video_games)>
