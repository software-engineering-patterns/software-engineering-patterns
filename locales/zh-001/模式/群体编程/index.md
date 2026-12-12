---
title: 群体编程
slug: 群体编程
category: organizational
kind: pattern
summary: 整个团队在同一时间、在一台电脑前做同一件事情，由一个人打字，其余的人领航，并每隔几分钟轮换一次打字的人。
aliases:
  - 软件组队
  - 合奏编程
  - 群体编程
  - Software Teaming
  - Ensemble Programming
  - Mobbing
tags:
  - collaboration
  - knowledge-sharing
  - flow
  - extreme-programming
related:
  - 结对编程
  - 代码评审
  - 集体代码所有权
  - 跨职能团队
  - 在制品限制
  - 时间盒
  - 回顾会议
  - 英雄开发者
---
# 群体编程

## 概要

在群体编程中，整个团队（通常是三到六个人，有时包括测试人员、设计师和产品人员）一起完成一项任务。一个人，即驾驶员，负责打字；其他所有人负责领航，共同决定代码应当做什么。驾驶员按照一个很短的计时器进行轮换，常常是每隔几分钟一次。这听起来很浪费，而实践它的团队报告的却恰恰相反：几乎没有等待，决策迅速，而知识由每一个人共享。

## 别名

软件组队（Software Teaming，Woody Zuill 现在更喜欢的名称）、合奏编程（Ensemble Programming，被 Emily Bache 以及其他希望使用一个听起来不那么具有攻击性的词的人所使用）、群体编程（Mobbing）。“民团编程”（posse programming）是一个更早的、类似的想法。

## 意图

把团队所有的知识和技能同时投入到最重要的那一项工作上，使问题能够立即得到回答，决策不必等待会议或评审，并使每一位团队成员都了解正在编写的代码。

## 问题

一个由五个人组成的团队维护着一个保险报价系统。每一位开发者都领取一张不同的工单。典型的一天是这样的：Ana 被阻塞，等待 Jun 回答一个关于费率表的问题。Jun 正深陷于他自己的工单中，两个小时之后才回答。Kofi 打开了一个拉取请求，它搁置了一天才有人评审，然后又需要根据一次本应在他开始之前就进行的设计讨论进行修改。Lea 发现她的工单与 Ana 的修改相冲突，两人花了一个下午来理清一次合并。产品负责人询问状态更新，得到了五个各自不完整的回答。

每个人都很忙，但在制品有五项之多，每一项都在等待其他人，而团队真正的吞吐量很低。知识是孤立的：只有 Jun 理解费率表，只有 Kofi 理解 PDF 生成。团队的每日站会主要是在讨论谁被谁阻塞了。

## 背景与制约因素

- **等待主导了前置时间。** 一张工单生命中的大部分时间都花在等待回答、评审、合并或决策上，而不是在被处理。
- **大量的在制品会隐藏问题。** 五项并行的工作看起来每一项都很忙，却没有一项能够完成。
- **知识的分布是不均匀的。** 每一位专家都会成为他们那个领域的瓶颈。
- **利用率看起来很糟糕。** 五个人共用一个键盘，看起来只能产出五分之一的产量。
- **并不是每个人都能在群体中如鱼得水。** 持续的协作可能会让内向的人精疲力竭，而强势的声音可能会占据主导。
- **有些工作在本质上就是并行的。** 独立的、被充分理解的任务并不能从五个头脑中受益。

## 解决方案

让团队聚集在一个共享的屏幕周围（在一个房间里使用一台大显示器和投影仪，或者远程使用屏幕共享），并处理一项工作，直到它完成为止。使用以下这些角色和规则：

- **驾驶员**：坐在键盘前的人。在常见的强风格形式中，驾驶员并不决定写什么；他们把领航员的意图转化为代码。这能让每一个想法都在群体中流动。
- **领航员**：其他所有人。他们讨论并决定接下来要做什么，使用驾驶员能够据以行动的最高抽象层次（“把这个提取成一个函数”，而不是口述每一次按键）。
- **指定领航员**（可选）：在某一个时刻代表群体发言的一个人，在规模较大的群体中很有用。
- **计时器和轮换**：驾驶员每隔几分钟（通常是四到十五分钟）更换一次。每个人轮流驾驶，使所有人都保持投入。
- **休息和回顾**：频繁的短暂休息，以及在每一天或每一次会话结束时进行一次简短的[回顾会议](../回顾会议/)。

团队每次从待办事项列表中领取一项工作。这是一种极端的[在制品限制](../在制品限制/)：每个团队的在制品为一项。问题会立即得到回答，因为了解情况的人就在房间里。评审是持续进行的，所以没有拉取请求的队列。因为每个人都要驾驶，所以没有人能够躲在其他人的专业知识后面，而团队通过实际动手建立起了[集体代码所有权](../集体代码所有权/)。

群体编程是扩展到整个团队的[结对编程](../结对编程/)。结对每次在两个人之间传播知识，需要轮换搭档才能覆盖整个团队；群体编程则一次就能覆盖所有人。两者都是异步[代码评审](../代码评审/)的同步替代方案。

## 结构

```mermaid
flowchart LR
    subgraph Mob["One shared screen, one task"]
        D[Driver at keyboard]
        N1[Navigator] --> D
        N2[Navigator] --> D
        N3[Navigator] --> D
    end
    T((Timer)) -- "every few minutes" --> R[Rotate: driver joins navigators, next navigator drives]
    R --> D
    Mob --> B[Break and short retrospective]
```

领航员把意图传达给驾驶员，由驾驶员把它转化为代码。一个计时器强制进行轮换，所以驾驶员加入领航员的行列，而下一个人坐下来。在几次轮换之后，群体会休息一下，并在会话结束时反思协作进行得如何。远程群体遵循同样的循环，只是用一次版本控制交接（提交进行中的工作，下一位驾驶员拉取它）取代了物理上的键盘交换。

## 示例

一个群体的核心工具是轮换计时器。下面的 TypeScript 是一个小型的计时器和会话跟踪器，团队可以在一个终端或一个共享的网页中运行它。它按照固定的顺序轮换驾驶员，在一定次数的轮换之后安排休息，跳过暂时离开的人，并记录谁驾驶过，使团队可以在回顾中检查驾驶时间是否被公平地分配了。

```typescript
interface MobSettings {
  rotationMinutes: number;     // driver turn length
  rotationsBeforeBreak: number;
  breakMinutes: number;
}

type MobEvent =
  | { kind: "drive"; driver: string; nextDriver: string; endsAt: Date }
  | { kind: "break"; endsAt: Date }
  | { kind: "idle"; reason: string };

export class MobSession {
  private order: string[];
  private away = new Set<string>();
  private lastDriver: string | null = null;
  private rotationsSinceBreak = 0;
  private readonly driveMinutes = new Map<string, number>();

  constructor(
    members: readonly string[],
    private readonly settings: MobSettings,
    private readonly now: () => Date = () => new Date(),
  ) {
    if (members.length < 3) throw new Error("A mob needs at least three people; with two, pair instead.");
    this.order = [...members];
  }

  join(name: string): void {
    this.away.delete(name);
    if (!this.order.includes(name)) this.order.push(name);
  }

  stepOut(name: string): void {
    this.away.add(name);
  }

  private presentCount(): number {
    return this.order.filter((n) => !this.away.has(n)).length;
  }

  /** The first present member after `name` in seating order, wrapping around. */
  private presentAfter(name: string | null): string {
    const start = name === null ? 0 : this.order.indexOf(name) + 1;
    for (let i = 0; i < this.order.length; i++) {
      const candidate = this.order[(start + i) % this.order.length]!;
      if (!this.away.has(candidate)) return candidate;
    }
    throw new Error("nobody present");
  }

  /** Call when the timer fires. Returns what the mob should do next. */
  next(): MobEvent {
    if (this.presentCount() < 2) return { kind: "idle", reason: "not enough people present" };

    if (this.rotationsSinceBreak >= this.settings.rotationsBeforeBreak) {
      this.rotationsSinceBreak = 0;
      return { kind: "break", endsAt: this.minutesFromNow(this.settings.breakMinutes) };
    }

    const driver = this.presentAfter(this.lastDriver);
    const nextDriver = this.presentAfter(driver);
    this.lastDriver = driver;
    this.rotationsSinceBreak++;
    this.driveMinutes.set(driver, (this.driveMinutes.get(driver) ?? 0) + this.settings.rotationMinutes);
    return { kind: "drive", driver, nextDriver, endsAt: this.minutesFromNow(this.settings.rotationMinutes) };
  }

  /** Summary for the retrospective. */
  drivingSummary(): Record<string, number> {
    return Object.fromEntries(this.order.map((n) => [n, this.driveMinutes.get(n) ?? 0]));
  }

  private minutesFromNow(minutes: number): Date {
    return new Date(this.now().getTime() + minutes * 60_000);
  }
}
```

报价团队的一次上午会话。时钟是被注入的，所以下面的运行是确定性的，这与你用来测试计时器的技术相同：

```typescript
let clock = new Date("2026-03-02T09:00:00Z");
const session = new MobSession(
  ["Ana", "Jun", "Kofi", "Lea", "Sam"],
  { rotationMinutes: 7, rotationsBeforeBreak: 6, breakMinutes: 10 },
  () => clock,
);

const announce = (e: MobEvent): void => {
  if (e.kind === "drive") console.log(`${e.driver} drives until ${e.endsAt.toISOString().slice(11, 16)}; ${e.nextDriver} is next`);
  else if (e.kind === "break") console.log(`Break until ${e.endsAt.toISOString().slice(11, 16)}`);
  else console.log(`Paused: ${e.reason}`);
};

for (let turn = 0; turn < 8; turn++) {
  if (turn === 3) session.stepOut("Lea"); // customer call
  if (turn === 5) session.join("Lea");
  const event = session.next();
  announce(event);
  clock = event.kind === "idle" ? clock : event.endsAt;
}
console.log(session.drivingSummary());
// Ana drives until 09:07; Jun is next
// Jun drives until 09:14; Kofi is next
// Kofi drives until 09:21; Lea is next
// Sam drives until 09:28; Ana is next
// Ana drives until 09:35; Jun is next
// Jun drives until 09:42; Kofi is next
// Break until 09:52
// Kofi drives until 09:59; Lea is next
// { Ana: 14, Jun: 14, Kofi: 14, Lea: 0, Sam: 7 }
```

Lea 在轮到她之前刚好出去接一个客户电话，所以轮换跳过了她，转到了 Sam，并保持了座位顺序中的位置。当她回来时，她重新加入了领航员的行列，并在休息之后成为下一位驾驶员。在六次轮换之后，会话宣布休息。驾驶情况的汇总会提供给回顾：在这里它显示了 Lea 为什么还没有驾驶过，而在一个星期的时间里，它会显示是否有人的驾驶时间总是远少于其他人（迟到、开会，或者悄悄地回避键盘）。诸如 mob.sh 之类的工具在此之上增加了远程交接：`mob next` 会把进行中的工作提交并推送到一个共享的分支，使下一位驾驶员可以拉取它。

## 何时使用

- 团队有大量的在制品、许多被阻塞的工单，以及对回答和评审的漫长等待。
- 知识是孤立的，而你希望每个人都能够在系统的每一个部分中工作。
- 工作很复杂、风险很高，或者对每个人来说都是新的，例如一次困难的生产事故、一个新的架构或一项不熟悉的技术。
- 一次让好几个人上手，或者让测试人员、设计师或领域专家更贴近代码。
- 团队需要就约定、设计或一项新技术达成一致，而一起完成它比把它写下来再进行辩论更快。
- 异步的代码评审是你的交付流程中的瓶颈。

## 何时不使用

- 工作可以拆分为不需要任何讨论的、独立的、被充分理解的任务，例如一批例行的升级。
- 团队太大了，无法围坐在一个屏幕周围；超过大约六到八个人，投入度就会下降。拆分为两个群体或若干对结对。
- 成员无法共享工作时间，因为时区或日程没有足够的重叠。
- 团队的[心理安全感](https://en.wikipedia.org/wiki/Psychological_safety)很低，而一个公开的屏幕会让人们变得防御。先在结对中建立信任。
- 管理层打算把群体编程当作一种监视员工的方式。这种实践依赖于团队自己选择它并对它进行调整。
- 一项单一的专业任务需要深度的独自专注，例如阅读一份冗长的规格说明。让一个人进行研究，然后把结果带回群体中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对回答、评审和决策的等待几乎为零 | 用利用率指标来看显得很浪费；很难向一些管理者证明其合理性 |
| 在制品限制为一：工作会完成，而不是堆积起来 | 很累；需要休息和一种可持续的节奏 |
| 知识一次就传播到整个团队 | 没有引导的话，强势的声音可能会占据主导 |
| 没有拉取请求的队列；代码在编写时就得到了评审 | 需要共享的工作时间，远程团队还需要好的工具 |
| 新人上手和交叉技能培养作为副产品自然发生 | 可以并行的例行工作会比拆分开来更慢 |

核心矛盾在于资源效率与流动效率之间。五个人做一项任务，是你在白板上所能画出的资源效率最低的安排。但在许多团队中，真正的约束并不是打字速度：而是等待知识、决策和评审，以及集成已经分道扬镳的工作。群体编程几乎完全消除了这些等待，所以工作项会从头到尾全速推进。尝试过它的团队常常会发现，他们的吞吐量保持稳定甚至上升，而缺陷和返工则下降了。把它当作一次实验：进行两个星期的群体编程，度量前置时间和逃逸缺陷，然后用数据来作出决定。

## 实现要点

- **严格地按照计时器进行轮换。** 短的轮次能让每个人都保持投入。跳过计时器，最自信的那个人就会驾驶一整个上午。
- **使用强风格。** 驾驶员写下领航员所决定的东西。专家负责领航和解释；新手负责驾驶和学习。
- **在最高的有用层次上交谈。** 对一位有经验的驾驶员说“为一个过期的保单添加一个测试”；对一个新人则给出更多的细节。
- **要休息。** 大约每小时休息十分钟是很常见的。每一天都毫无休息地进行一整天的群体编程，会导致疲劳。
- **每天进行回顾。** 一次五分钟的日终反思就足以及早地解决大多数摩擦。
- **让远程交接变得快速。** 在每一次轮换时把进行中的工作提交到一个共享的分支（mob.sh 会自动完成这件事），并在合并到主干之前进行压缩。
- **允许人们暂时离开。** 当任何人都可以不经请示就离开去接一个电话或恢复精力时，群体的效果最好；轮换会自动适应。
- **如有需要，选择性地进行群体编程。** 有些团队在新的、有风险的或不清晰的工作上进行群体编程，而在例行的工作上拆分为结对。这是一个合理的实验结果。

## 已知应用

- Woody Zuill 在 Hunter Industries 的团队在 21 世纪 10 年代初开始以这种方式工作，并在 Agile 2014 大会上的一份经验报告中对此进行了描述。
- 远程群体编程由 Simon Harrer、Jochen Christ 和 Martin Huber 进行了记录，他们还构建了开源工具 mob.sh，用于通过 Git 进行快速交接。
- Maaret Pyhäjärvi 和 Llewellyn Falco 编写了 *Mob Programming Guidebook*，它被广泛用于组织最初的几次会话。
- Emily Bache 的 Samman 技术指导方法把合奏会话作为它主要的教学形式。

## 相关模式

- [结对编程](../结对编程/)：两人版本；群体编程把它扩展到了整个团队。
- [代码评审](../代码评审/)：群体编程在很大程度上取代了的异步替代方案。
- [集体代码所有权](../集体代码所有权/)：群体编程建立起了让集体所有权变得真实的共享知识。
- [跨职能团队](../跨职能团队/)：群体常常包括测试人员、设计师和产品人员，这让团队的全部技能组合得到了共同的锻炼。
- [在制品限制](../在制品限制/)：一个群体就是一个全团队范围内、在制品为一的限制。
- [时间盒](../时间盒/)：轮换计时器和休息安排都是时间盒。
- [回顾会议](../回顾会议/)：简短而频繁的反思让一个群体保持健康。
- [英雄开发者](../英雄开发者/)：群体通过共享代码的每一个领域来消解的反模式。

## 参考文献与延伸阅读

- Woody Zuill 和 Kevin Meadows，*Mob Programming: A Whole Team Approach*，Leanpub，2016 年。<https://leanpub.com/mobprogramming>
- Woody Zuill，“Mob Programming: A Whole Team Approach”，Agile 2014 Conference Experience Reports，Agile Alliance，2014 年。
- Simon Harrer、Jochen Christ 和 Martin Huber，*Remote Mob Programming*，Leanpub。<https://www.remotemobprogramming.org/>
- Maaret Pyhäjärvi 和 Llewellyn Falco，*Mob Programming Guidebook*，Leanpub。
- Emily Bache，*Technical Agile Coaching with the Samman Method*，Leanpub，2021 年。
- mob.sh，一个用于在远程群体编程中进行快速 Git 交接的工具。<https://mob.sh/>
- Wikipedia，“Mob programming”。<https://en.wikipedia.org/wiki/Mob_programming>
