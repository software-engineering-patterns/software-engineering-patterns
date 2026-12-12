---
title: 结对编程
slug: 结对编程
category: organizational
kind: pattern
summary: 两位开发者在同一时间编写同一份代码，一人打字，一人引导，并经常交换角色，使设计、评审和知识分享持续地发生，而不是在事后才发生。
aliases:
  - 结对
  - Pairing
tags:
  - extreme-programming
  - collaboration
  - knowledge-sharing
  - code-quality
related:
  - 群体编程
  - 代码评审
  - 测试驱动开发
  - 集体代码所有权
  - 英雄开发者
  - 可持续节奏
  - 持续集成
  - 基于主干的开发
---
# 结对编程

## 概要

在结对编程中，两位开发者在一个工作站（或一个共享的编辑器）上一起完成一项任务。驾驶员负责打字，并思考手头的这一行代码；领航员负责观察、提前思考，并捕捉错误。他们经常交换角色。结对在每项任务上花费的人工时比单独工作更多，作为回报，你会得到持续的评审、更快的知识传播，以及更少流入后续阶段的缺陷。

## 别名

结对（Pairing）。常见的风格有它们自己的名称：乒乓结对（ping-pong pairing，用测试轮流进行）、强风格结对（strong-style pairing，想法必须经过另一个人的双手），以及驾驶员-领航员结对（driver-navigator pairing，经典的形式）。

## 意图

通过让两个人实时地一起解决每一个问题，使评审、设计讨论和教学在编写代码的同时发生，从而提高代码和设计的质量，并在团队中传播知识。

## 问题

一家物流公司有一个路线优化服务。它的大部分是由一位资深开发者 Grace 编写的。每当其中的任何东西发生变化时，都由 Grace 来评审拉取请求，常常是在几天之后，因为她是那个领域里所有东西的评审者。评审以长长的评论串的形式到来，讨论的是一些在代码写好之后改起来代价很高的方案。新的团队成员需要几个月的时间才能有信心地进行修改。当 Grace 休了三个星期的假时，路线调度中的一个生产问题一直悬而未决了四天，因为没有其他人理解时间窗口的逻辑。

异步的代码评审能捕获一些问题，但捕获得很晚，而且它传播知识的速度很慢：阅读一份差异只会告诉你改变了什么，而不会告诉你作者为什么否决了另外三种方案。团队最重要的服务的[巴士因子](https://en.wikipedia.org/wiki/Bus_factor)为一，而 Grace 在评审和帮助两方面都是瓶颈。

## 背景与制约因素

- **评审在早期最有价值。** 在打字时发现的一个设计问题只需要花几秒钟；在一个拉取请求中发现的同样的问题则需要一次重写。
- **知识是通过动手而不是阅读来传播的。** 人们通过与一个理解代码库的人一起修改它来学习它。
- **两个人比一个人花费更多。** 结对大致会让键盘前的人工时翻倍，而管理者首先看到的就是这项成本。
- **专注是脆弱的。** 一个单独工作的开发者会不知不觉地转去处理电子邮件和聊天；一对结对者会让彼此保持专注于任务，但整天结对是很累的。
- **人与人是不同的。** 有些开发者觉得持续的协作令人精疲力竭，而不匹配的搭档可能会令人沮丧。
- **有些任务是琐碎的。** 重命名一个配置键并不能从两个头脑中受益。

## 解决方案

两个人坐在一台机器前（或者远程共享一个编辑器），并完成一项任务。分配角色并进行轮换：

- **驾驶员**：掌握键盘，编写代码，讲述自己正在做什么，并专注于眼前的这一步。
- **领航员**：在每一行出现时对它进行评审，把握更大的图景（下一个测试、设计、边界情况），并提出方向上的建议。除非有意地使用强风格，否则领航员不会口述每一次按键。

至少每 15 到 30 分钟交换一次角色，或者在诸如一个测试通过之类的自然节点上交换。每一两天在整个团队中轮换搭档，使知识传播到一对搭档之外。要休息。有好几种风格效果都很好：

- **乒乓结对**：与[测试驱动开发](../测试驱动开发/)结合使用。一个人编写一个失败的测试，另一个人让它通过并编写下一个失败的测试，如此往复。
- **强风格结对**：由 Llewellyn Falco 描述。想法必须经过另一个人的双手，所以有想法的那个人担任领航员，而另一个人担任驾驶员。它尤其适合教学，因为专家需要进行解释，而不是自己打字。
- **导游**：一种非结构化的模式，由一个人带另一个人四处看看；在新人上手时短暂地使用会很有用，但它会滑向一个人在旁观看。

结对编程是[极限编程](https://en.wikipedia.org/wiki/Extreme_programming)（XP）的核心实践之一，Kent Beck 把它描述为一种让所有生产代码在编写时就得到评审的方式。它与[代码评审](../代码评审/)的区别在于时机（在编写期间，而不是之后），与[群体编程](../群体编程/)的区别在于规模（两个人，而不是整个团队）。

## 结构

```mermaid
stateDiagram-v2
    [*] --> AliceDrives
    AliceDrives --> BobDrives: switch (timer or green test)
    BobDrives --> AliceDrives: switch
    AliceDrives --> Break: after about an hour
    BobDrives --> Break: after about an hour
    Break --> RotatePairs: end of day or story
    Break --> AliceDrives: continue
    RotatePairs --> [*]
```

在一次会话之内，角色以一个很短的周期交替：一个计时器，或者一个诸如测试变绿之类的自然交接点。休息会定期地打断会话，因为结对是高强度的。在一个更长的节奏上，搭档会进行轮换，使一个人把一个故事的上下文延续下去，而一位新的搭档带来新的视角并了解这个领域。

## 示例

有两种日常工具能让结对变得更加顺畅：一个在整个团队中分散结对、同时保留故事上下文的轮换计划器，以及记录两位作者的提交元数据。下面的 TypeScript 规划明天的搭档。它在每一个进行中的故事上保留一个人（“锚”），使上下文不会丢失，把他们与最长时间没有结对过的人配对，并且优先让一个对某个领域不熟悉的人与一个在该领域有经验的人结对。

```typescript
interface Developer {
  name: string;
  available: boolean;
  knownAreas: ReadonlySet<string>;
}

interface Story {
  id: string;
  area: string;
  currentPair: readonly [string, string] | null;
}

interface Pairing {
  storyId: string;
  anchor: string;
  partner: string;
}

type History = Map<string, number>; // "a|b" -> days since last paired

const key = (a: string, b: string) => [a, b].sort().join("|");

export function planPairs(
  developers: readonly Developer[],
  stories: readonly Story[],
  history: History,
): { pairings: Pairing[]; unpaired: string[] } {
  const free = new Set(developers.filter((d) => d.available).map((d) => d.name));
  const byName = new Map(developers.map((d) => [d.name, d]));
  const pairings: Pairing[] = [];

  for (const story of stories) {
    // Keep one person from the current pair as anchor, if available.
    const anchor = story.currentPair?.find((n) => free.has(n));
    if (!anchor) continue;
    free.delete(anchor);

    const candidates = [...free].filter((n) => !story.currentPair?.includes(n));
    if (candidates.length === 0) {
      free.add(anchor);
      continue;
    }

    const score = (name: string): number => {
      const daysApart = history.get(key(anchor, name)) ?? 30; // never paired counts as long ago
      const learnsArea = byName.get(name)?.knownAreas.has(story.area) ? 0 : 5;
      return daysApart + learnsArea;
    };
    const partner = candidates.reduce((best, n) => (score(n) > score(best) ? n : best));
    free.delete(partner);
    pairings.push({ storyId: story.id, anchor, partner });
  }
  return { pairings, unpaired: [...free] };
}

export function coAuthorTrailers(pair: Pairing, emails: ReadonlyMap<string, string>): string {
  // Git hosts such as GitHub and GitLab credit every "Co-authored-by" trailer.
  return [pair.anchor, pair.partner]
    .map((n) => `Co-authored-by: ${n} <${emails.get(n) ?? `${n.toLowerCase()}@example.com`}>`)
    .join("\n");
}
```

规划路线优化团队的第二天：

```typescript
const team: Developer[] = [
  { name: "Grace", available: true, knownAreas: new Set(["routing", "time-windows", "billing"]) },
  { name: "Omar", available: true, knownAreas: new Set(["billing"]) },
  { name: "Lena", available: true, knownAreas: new Set(["routing"]) },
  { name: "Tariq", available: true, knownAreas: new Set<string>() }, // joined last week
  { name: "Mei", available: false, knownAreas: new Set(["routing", "billing"]) },
];

const inProgress: Story[] = [
  { id: "RT-212", area: "time-windows", currentPair: ["Grace", "Lena"] },
  { id: "BL-88", area: "billing", currentPair: ["Omar", "Mei"] },
];

const history: History = new Map([
  [key("Grace", "Tariq"), 30],
  [key("Grace", "Omar"), 2],
  [key("Omar", "Tariq"), 1],
  [key("Omar", "Lena"), 9],
]);

const plan = planPairs(team, inProgress, history);
console.log(plan);
// { pairings: [ { storyId: "RT-212", anchor: "Grace", partner: "Tariq" },
//               { storyId: "BL-88", anchor: "Omar", partner: "Lena" } ],
//   unpaired: [] }
```

Grace 留在她最熟悉的时间窗口故事上，而从未与她结对过、也不了解这个领域的 Tariq 加入了她。这正是团队最需要的知识传递。Omar 在 Mei 不在的时候保留计费故事，并与他一个多星期没有结对过的 Lena 搭档。如果你把这与强风格结对结合起来，就由 Tariq 担任驾驶员，Grace 担任领航员，使时间窗口的逻辑流经 Tariq 的双手，进入他的脑海。

## 何时使用

- 代码复杂、有风险或者没有被充分理解，例如并发、金钱处理、安全，或者一个测试很少的遗留模块。
- 知识集中在一两个人身上，而你希望提高巴士因子。
- 让新的团队成员上手，尤其是采用强风格、由一位有经验的人担任领航员。
- 设计决策是在编写代码的过程中作出的，而一旦出错，撤销的代价会很高。
- 异步评审是一个瓶颈，而你希望用编写时的评审取代其中的一部分。
- 调试一个困难的生产问题，在那里第二个人的提问常常能打破一种思维定势（与[小黄鸭调试法](https://en.wikipedia.org/wiki/Rubber_duck_debugging)的效果相同，只不过这只鸭子会回答）。

## 何时不使用

- 任务是例行的、被充分理解的：依赖升级、文案修改、机械的重命名。
- 工作是开放式的研究或阅读，在那里两个人无法有效地共享一个屏幕；改为在结果上进行结对。
- 作为一项管理命令，人们被违背意愿地结对。被强迫的、不轮换的、整天的结对会产生怨恨和倦怠。尊重[可持续节奏](../可持续节奏/)。
- 时区或工具让实时协作变得很痛苦，并且没有好的共享编辑器或屏幕共享设置。
- 整个团队需要同时就一个设计达成一致或学习一项技术。[群体编程](../群体编程/)比一连串的结对传播得更快。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 持续的评审能及早地捕获缺陷和设计缺陷 | 每项任务所花费的人工时比单独工作更多 |
| 知识传播得很快；单点故障更少 | 很累；整天结对对大多数人来说是不可持续的 |
| 结对者会保持专注，并更少走捷径 | 性格和技能上的不匹配会造成摩擦 |
| 新的团队成员上手很快 | 很难度量个人的贡献，而有些奖励制度需要这一点 |
| 可以取代异步评审队列中的很大一部分 | 远程结对需要好的工具和重叠的工作时间 |

核心矛盾在于每项任务的成本与整个系统的成本之间。结对显而易见地在一项任务上花费了两个人。回报则不那么显而易见：从未到达评审或生产环境的缺陷、不需要返工的设计，以及一个在某个人不在时不再停滞的团队。研究反映了这种喜忧参半的情况。Cockburn 和 Williams 报告说，人工时有适度的增加，而缺陷更少；Hannay 等人在 2009 年进行的元分析发现了小到中等的效应，其方向取决于任务的复杂性和程序员的专业水平。在复杂性或知识集中度很高的地方进行结对，在任务是例行的地方单独工作，并通过前置时间和逃逸缺陷而不是所花费的时间来评判结对。

## 实现要点

- **经常交换角色。** 如果一个人打了一个小时的字，另一个人就变成了观众。使用一个计时器，或者用测试进行乒乓结对。
- **轮换搭档。** 每天或每隔几天进行一次。在每一个故事上保留一个锚，使上下文得以延续，并轮换另一个位置。
- **要休息。** 大约每小时休息一小会儿是正常的。每天安排一些独处的时间，用于处理电子邮件、阅读和思考。
- **持续地交谈。** 驾驶员进行讲述；领航员提出问题。沉默通常意味着有一个人已经走神了。
- **注意权力动态。** 一位抢键盘的资深开发者，比一位担任领航员的资深开发者教得更少。强风格会有所帮助。
- **为远程工作做好准备。** 使用一个共享的编辑器，或者一个带有快速交接机制的屏幕共享；诸如 mob.sh 之类的群体编程工具同样适用于结对。如果这对搭档觉得有帮助，就开着摄像头。
- **记录两位作者。** 在提交中添加共同作者尾注，使历史和指标能够反映出这对搭档。
- **调整评审策略。** 一次结对完成的修改已经由第二个人评审过了。许多团队会对结对完成的工作放宽或跳过正式的[代码评审](../代码评审/)，这让[基于主干的开发](../基于主干的开发/)变得切实可行。

## 已知应用

- 极限编程在 20 世纪 90 年代末把结对作为一项核心实践，始于克莱斯勒综合薪酬（C3）项目。
- Pivotal Labs（后来的 VMware Tanzu Labs）以与其客户在几乎所有的生产代码上进行结对而闻名。
- Thoughtworks 的顾问们就结对进行了大量的写作和演讲；Birgitta Böckeler 和 Nina Siessegger 在 martinfowler.com 上发表的文章是一份被广泛引用的实用指南。
- Laurie Williams 于 20 世纪 90 年代末在犹他大学进行的实验，是最早关于结对的实证研究之一。

## 相关模式

- [群体编程](../群体编程/)：同样的想法扩展到整个团队共用一个键盘。
- [代码评审](../代码评审/)：事后的异步评审；结对则在编写期间进行评审。
- [测试驱动开发](../测试驱动开发/)：以乒乓风格与结对自然地搭配在一起。
- [集体代码所有权](../集体代码所有权/)：结对和轮换正是一个团队获得集体所有权所需的共享知识的方式。
- [英雄开发者](../英雄开发者/)：结对通过传播知识来帮助消解的反模式。
- [可持续节奏](../可持续节奏/)：结对是高强度的；让它保持在可持续的工作时间之内。
- [持续集成](../持续集成/)：已经经过评审的结对工作可以被频繁地集成。
- [基于主干的开发](../基于主干的开发/)：结对减少了对长期存在的评审分支的需要。

## 参考文献与延伸阅读

- Kent Beck 和 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。
- Laurie Williams 和 Robert Kessler，*Pair Programming Illuminated*，Addison-Wesley，2002 年。
- Laurie Williams、Robert R. Kessler、Ward Cunningham 和 Ron Jeffries，“Strengthening the Case for Pair Programming”，*IEEE Software*，第 17 卷，第 4 期，2000 年。
- Alistair Cockburn 和 Laurie Williams，“The Costs and Benefits of Pair Programming”，载于 *Extreme Programming Examined*，Addison-Wesley，2001 年。
- Jo E. Hannay、Tore Dybå、Erik Arisholm 和 Dag I. K. Sjøberg，“The effectiveness of pair programming: A meta-analysis”，*Information and Software Technology*，第 51 卷，第 7 期，2009 年。
- Birgitta Böckeler 和 Nina Siessegger，“On Pair Programming”，martinfowler.com，2020 年。<https://martinfowler.com/articles/on-pair-programming.html>
- Wikipedia，“Pair programming”。<https://en.wikipedia.org/wiki/Pair_programming>
