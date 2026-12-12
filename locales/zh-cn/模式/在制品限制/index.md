---
title: 在制品限制
slug: 在制品限制
category: organizational
kind: pattern
summary: 限制一个工作流的每一个阶段中同一时间可以存在多少个工作项，使团队在开始更多工作之前先完成工作，让流动变得更快、更可预测。
aliases:
  - WIP 限制
  - 看板限制
  - 列限制
  - WIP Limit
  - Kanban Limit
  - Column Limit
tags:
  - kanban
  - lean
  - flow
  - process
related:
  - 时间盒
  - 完成的定义
  - 背压
  - 舱壁
  - 限流
  - 可持续节奏
  - 持续交付
  - 英雄开发者
---
# 在制品限制

## 概要

在制品（WIP）限制是对一个工作流的某一个阶段（或整个工作流）中同一时间所允许的工作项数量的一个显式上限。当一个阶段满了的时候，没有人会把新的工作拉进去；人们会帮助完成那里已有的工作，或者为其解除阻塞。WIP 限制是面向知识工作的[看板方法](https://en.wikipedia.org/wiki/Kanban_(development))的标志性实践，它把一个推动系统（工作一到达就被分配出去）变成了一个拉动系统（只有在有能力完成工作的时候才开始它）。

## 别名

WIP 限制（WIP limit）、看板限制（Kanban limit）、列限制（column limit），以及（在一些看板工具中的）列约束（column constraint）。

## 意图

通过限制并发工作的数量来缩短前置时间、暴露瓶颈并提高可预测性，使团队把精力花在完成工作项上，而不是在它们之间来回周旋。

## 问题

一个由六位开发者组成的团队支持着一个仓库管理系统。看板上显示有 31 张卡片处于“进行中”，14 张处于“评审中”，9 张处于“等待 QA”。每一位开发者手上都有四五件事情开着。当被问到某一个修复什么时候能发布时，没有人能说得出来；诚实的回答是“三天到六个星期之间的某个时候”。

这些症状很常见。代码评审要等上好几天，因为每个人都忙于开始新的工作。拉取请求变得陈旧，并且相互冲突。上下文切换吞噬了大量的时间：一位开发者在一个星期之后回到一个分支上，要花一个上午才能想起它是做什么用的。唯一的那位测试人员被淹没了，所以已完成的代码在她面前堆积起来，等待测试，而开发者们还在不断地生产更多的代码。紧急的条目插队，把其他一切都推到了更后面。每一个人都被充分利用了，然而团队的交付却很慢。

根本原因不在于努力或技能。而在于这个系统接纳的工作多于它所能完成的，而流程中没有任何东西在说“停止开始”。

## 背景与制约因素

- **更多的并发工作意味着更长的等待。** [利特尔法则](https://en.wikipedia.org/wiki/Little%27s_law)指出，在一个稳定的系统中，平均在制品数等于平均吞吐量乘以平均前置时间。在吞吐量大致固定的情况下，更多的 WIP 意味着每一个工作项都要花更长的时间。
- **利用率让人感觉很有成效。** 让每个人都保持忙碌看起来很高效，但正如[排队论](https://en.wikipedia.org/wiki/Queueing_theory)所预测的那样，当利用率接近 100% 时，队列会急剧增长。
- **切换的成本是真实的。** [人类的多任务处理](https://en.wikipedia.org/wiki/Human_multitasking)会降低表现；在任务之间切换需要花时间重建上下文。
- **瓶颈藏身于充裕之中。** 当每一个阶段都超负荷时，你就看不出是哪一个阶段制约着整个系统。
- **空闲的时间让人不舒服。** 一个满了的阶段意味着有些人无法开始新的工作，他们必须找到其他的方式来提供帮助。
- **紧急程度的分布是不均匀的。** 有些工作确实必须加急，而一个僵硬的限制可能会阻挡它。

## 解决方案

把工作流可视化为一块看板，每一个阶段一列，然后给每一列标上一个数字：它所能容纳的卡片的最大数量。工作的移动方式是，当一个阶段有空间时被*拉*进这个阶段，而永远不是因为上一个阶段完成了就被推进去。当一个阶段达到它的限制时，上游的人们会停止开始新的工作，转而帮助下游：进行评审、测试、在一个被阻塞的工作项上结对，或者修复造成阻塞的原因。已完成的工作由一个共享的[完成的定义](../完成的定义/)来定义，使一张卡片无法为了腾出空间而在半完成的状态下溜出一个阶段。

David J. Anderson 的 *Kanban* 描述了 Microsoft 和 Corbis 的团队如何在现有的流程上引入限制，并看到前置时间下降、交付变得可以预测。这种方法的口号是“停止开始，开始完成”。

参与者有：

- **工作流阶段**：看板上的列，反映的是今天工作实际上是如何流动的，而不是一个理想的流程。
- **限制**：按阶段、按人，或者针对整个系统。一个常见的起点是比当前在该阶段工作的人数稍高一点，然后再向下调整。
- **拉动信号**：低于限制的一个空位，就是新的工作可以进入的信号。
- **服务类别**：针对不同类型的工作的策略，例如一条限制为一的加急通道，它让紧急的条目可以通过，而无需废除这些限制。
- **流动指标**：前置时间、吞吐量以及随时间变化的 WIP，常常显示在一张[累积流图](https://en.wikipedia.org/wiki/Cumulative_flow_diagram)中。

### 它与它的邻居有何不同

WIP 限制约束的是有*多少个*工作项正在进行中；[时间盒](../时间盒/)约束的是一项活动进行*多长时间*。Scrum 通过固定什么进入一个冲刺来间接地限制 WIP；看板则在没有迭代的情况下，按阶段直接地限制它。在软件系统中，同样的想法表现为[舱壁](../舱壁/)（每一个依赖的并发上限）、[背压](../背压/)（一个下游阶段发出它已满的信号，使上游放慢速度），以及[限流](../限流/)（对单位时间内到达量的上限，而不是对并发工作项的上限）。WIP 限制是背压在人类流程中的类比物。

## 结构

```mermaid
flowchart LR
    BL[Backlog, no limit] -->|pull when room| DEV["Develop (limit 4)"]
    DEV -->|pull when room| REV["Review (limit 2)"]
    REV -->|pull when room| QA["Test (limit 2)"]
    QA --> DONE[Done]
    EXP["Expedite lane (limit 1)"] --> DEV
    QA -. full: stop starting, help test .-> DEV
```

只有当“开发”中的工作项少于四个时，卡片才会进入这一列。当“测试”满了时，完成了一个工作项的开发者无法把它向前推；评审列和开发列会被填满，而看板会让瓶颈变得显而易见。正确的反应是一起涌向测试，或者修复让测试变慢的任何原因，而这恰恰是限制的存在所要引发的那场对话。加急通道让一个紧急的条目可以绕过排序，而无需为每个人暂停这些限制。

## 示例

下面的 TypeScript 对一块强制执行限制并报告流动指标的团队看板进行了建模。看板工具实现的是同样的规则；把它们写成代码，会让这些策略变得显式并且可以测试。

```typescript
type Stage = "backlog" | "develop" | "review" | "test" | "done";
type ServiceClass = "standard" | "expedite";

interface Card {
  id: string;
  title: string;
  serviceClass: ServiceClass;
  stage: Stage;
  startedAt?: Date;
  finishedAt?: Date;
  blockedReason?: string;
}

type PullResult =
  | { ok: true; card: Card }
  | { ok: false; reason: string; suggestion: string };

const FLOW: Stage[] = ["backlog", "develop", "review", "test", "done"];

export class KanbanBoard {
  private readonly cards = new Map<string, Card>();

  constructor(
    private readonly limits: Partial<Record<Stage, number>>,
    private readonly expediteLimit = 1,
    private readonly now: () => Date = () => new Date(),
  ) {}

  add(card: Omit<Card, "stage">): void {
    this.cards.set(card.id, { ...card, stage: "backlog" });
  }

  countIn(stage: Stage): number {
    return [...this.cards.values()].filter((c) => c.stage === stage).length;
  }

  pull(cardId: string): PullResult {
    const card = this.cards.get(cardId);
    if (!card) return { ok: false, reason: `unknown card ${cardId}`, suggestion: "check the id" };
    const next = FLOW[FLOW.indexOf(card.stage) + 1];
    if (!next) return { ok: false, reason: "card is already done", suggestion: "pick another card" };
    if (card.blockedReason) {
      return { ok: false, reason: `blocked: ${card.blockedReason}`, suggestion: "swarm on the blocker" };
    }

    if (card.serviceClass === "expedite") {
      const expediting = [...this.cards.values()].filter(
        (c) => c.serviceClass === "expedite" && c.stage !== "backlog" && c.stage !== "done",
      ).length;
      if (card.stage === "backlog" && expediting >= this.expediteLimit) {
        return { ok: false, reason: "expedite lane is full", suggestion: "finish the current expedite item first" };
      }
    } else {
      const limit = this.limits[next];
      if (limit !== undefined && this.countIn(next) >= limit) {
        return {
          ok: false,
          reason: `${next} is at its limit of ${limit}`,
          suggestion: `stop starting; help clear ${next}`,
        };
      }
    }

    card.stage = next;
    if (next === "develop") card.startedAt ??= this.now();
    if (next === "done") card.finishedAt = this.now();
    return { ok: true, card };
  }

  // Little's law: average lead time = average WIP / average throughput.
  flowMetrics(windowDays: number): { wip: number; throughputPerDay: number; forecastLeadTimeDays: number } {
    const since = this.now().getTime() - windowDays * 86_400_000;
    const finished = [...this.cards.values()].filter((c) => c.finishedAt && c.finishedAt.getTime() >= since);
    const wip = [...this.cards.values()].filter((c) => c.stage !== "backlog" && c.stage !== "done").length;
    const throughputPerDay = finished.length / windowDays;
    return {
      wip,
      throughputPerDay,
      forecastLeadTimeDays: throughputPerDay > 0 ? wip / throughputPerDay : Number.POSITIVE_INFINITY,
    };
  }
}
```

在使用中，当评审满了的时候，看板会拒绝让一位开发者开始一张新的工单，并说明原因。

```typescript
const board = new KanbanBoard({ develop: 4, review: 2, test: 2 });

board.add({ id: "WMS-210", title: "Pick list ignores bin priority", serviceClass: "standard" });
board.add({ id: "WMS-214", title: "Cycle count export times out", serviceClass: "standard" });
board.add({ id: "WMS-219", title: "Barcode scanner double-submits", serviceClass: "standard" });
board.add({ id: "WMS-231", title: "Dock door assignment crashes", serviceClass: "expedite" });

for (const id of ["WMS-210", "WMS-214", "WMS-219"]) board.pull(id); // into develop
board.pull("WMS-210"); // develop -> review
board.pull("WMS-214"); // develop -> review, review is now full

const attempt = board.pull("WMS-219");
if (!attempt.ok) console.log(`${attempt.reason}; ${attempt.suggestion}`);
// review is at its limit of 2; stop starting; help clear review

console.log(board.pull("WMS-231").ok); // true: the expedite lane bypasses ordering, limit 1
console.log(board.flowMetrics(14));
```

持有 WMS-219 的那位开发者现在去评审两个等待中的拉取请求中的一个。在几个星期里，团队看到评审是那个约束，于是对复杂的修改采用[结对编程](../结对编程/)来缩短评审时间，并把开发列的限制从四降到了三。正如利特尔法则所预测的那样，`flowMetrics` 所预测的前置时间随着 WIP 一起下降。

## 何时使用

- 工作持续不断地到达，例如在维护、支持、平台或运维团队中，那里迭代并不太合适。
- 前置时间很长且不可预测，而人们同时开着许多工作项。
- 工作堆积在某一个阶段（评审、测试、部署审批）之前，而你希望让瓶颈变得可见。
- 你希望逐步地改进一个现有的流程，而无需首先重组角色。Anderson 的方法从你现在所做的事情开始。
- 已经在使用迭代的团队，仍然看到每一个迭代中开始的太多、完成的太少。

## 何时不使用

- 一个人独自工作，一次只做一件事情。限制已经是一了；把它正式化不会增加任何东西。
- 工作流没有可重复的阶段，例如一次一次性的研究工作。一种[时间盒](../时间盒/)的方法更合适。
- 管理层会把空闲的产能视为浪费，并因为人们没有开始新的工作而惩罚他们。限制会被悄悄地忽略；先修复那种文化。
- 约束完全在团队之外，例如一个每月一次的发布窗口。限制会展示出队列，但单靠它们无法缩短队列；去处理那个外部约束，例如采用[持续交付](../持续交付/)。
- 作为说“不”的替代品。WIP 限制控制的是系统内部的流动；它并不决定什么应当进入待办事项列表。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 更短的、更可预测的前置时间 | 人们有时没有“属于自己的”事情可以开始，这让人感觉没有成效 |
| 瓶颈变得可见，而不是隐藏在队列之中 | 限制设得太低会导致饥饿和频繁的空闲 |
| 更少的上下文切换和更少的陈旧分支 | 限制设得太高则什么也不会改变，并带来虚假的安慰 |
| 鼓励协作，并一起涌向被阻塞的工作 | 需要纪律；在压力之下，限制会悄悄地被侵蚀 |
| 让根据吞吐量数据进行预测成为可能 | 加急策略可能会被滥用，直到一切都变得紧急 |

核心矛盾在于资源效率与流动效率之间。传统的管理以让每一个人都保持忙碌为优化目标，这最大化了局部的利用率，却拉长了队列。WIP 限制则以让每一个工作项快速地从开始走到完成为优化目标，这有时会让一个人没有新的工作可以开始。团队通过重新定义“忙碌”来解决这个问题：当你的那一列满了的时候，你能做的最有成效的事情，就是帮助完成下游的某件事情、改进一个工具，或者消除一个反复出现的阻塞的原因。接受人员上的一些余量，是换取系统速度的代价。

## 实现要点

- **首先描绘出真实的工作流。** 列应当反映今天工作实际上是如何移动的，包括像“等待评审”这样的等待状态。
- **从宽松开始，然后逐步收紧。** 从接近当前 WIP 的地方开始，随着团队的适应一步一步地降低限制；一开始就设定激进的限制会引起反抗。
- **把被阻塞的工作项计入限制。** 否则，阻塞就会变成一种腾出空间的方式，而没有任何东西会推动任何人去解除阻塞。
- **也要限制队列。** “等待测试”也算数。不受限制的缓冲列会悄悄地抵消掉整个实践。
- **当心英雄主义。** 一个人为了“帮忙”而扛着好几个工作项，是[英雄开发者](../英雄开发者/)模式的一个迹象，并且会让限制失效。
- **进行度量。** 跟踪前置时间、吞吐量以及一张累积流图。限制是一个假设；数据会告诉你它们是否有帮助。
- **与一个你能够维持的节奏相配合。** 更低的 WIP 减少了那种会破坏[可持续节奏](../可持续节奏/)的疯狂多任务处理。

## 已知应用

- 丰田生产方式使用实体的看板卡片来限制各个制造工位之间的库存；这种软件实践改编了那个想法。
- Anderson 的 *Kanban* 报告了它在 Microsoft 的 XIT 持续工程团队以及在 Corbis 的应用。
- 常见的看板工具，包括 Jira 和 Azure Boards，都支持按列设置 WIP 限制。

## 相关模式

- [时间盒](../时间盒/)：限制的是时长而不是数量；许多团队两者都使用。
- [完成的定义](../完成的定义/)：定义了一个工作项何时可以离开系统并释放一个位置。
- [背压](../背压/)：运行时的对应物，一个已满的消费者会让它的生产者放慢速度。
- [舱壁](../舱壁/)：限制对一个依赖的并发调用，是针对软件资源的 WIP 限制。
- [限流](../限流/)：限制的是每个时间窗口内的到达量，而不是进行中的工作项。
- [持续交付](../持续交付/)：消除了 WIP 限制常常会暴露出来的部署队列。
- [可持续节奏](../可持续节奏/)：更少的多任务处理和更稳定的流动支持着它。
- [英雄开发者](../英雄开发者/)：一种通过个人超负荷来破坏限制的反模式。

## 参考文献与延伸阅读

- David J. Anderson，*Kanban: Successful Evolutionary Change for Your Technology Business*，Blue Hole Press，2010 年。
- Donald G. Reinertsen，*The Principles of Product Development Flow: Second Generation Lean Product Development*，Celeritas Publishing，2009 年。
- John D. C. Little，“A Proof for the Queuing Formula: L = λW”，载于 *Operations Research*，9(3)，1961 年。<https://doi.org/10.1287/opre.9.3.383>
- Eliyahu M. Goldratt 和 Jeff Cox，*The Goal: A Process of Ongoing Improvement*，North River Press，1984 年。
- Dominica DeGrandis，*Making Work Visible: Exposing Time Theft to Optimize Work and Flow*，IT Revolution，2017 年。
- Mary Poppendieck 和 Tom Poppendieck，*Lean Software Development: An Agile Toolkit*，Addison-Wesley，2003 年。
- Agile Alliance，“Kanban”，Agile Glossary。<https://agilealliance.org/glossary/kanban/>
- Wikipedia，“Kanban (development)”。<https://en.wikipedia.org/wiki/Kanban_(development)>
- Wikipedia，“Little's law”。<https://en.wikipedia.org/wiki/Little%27s_law>
