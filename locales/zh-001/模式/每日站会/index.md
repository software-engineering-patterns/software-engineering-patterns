---
title: 每日站会
slug: 每日站会
category: organizational
kind: pattern
summary: 每天在同一时间举行的一个简短会议，团队在会上检查朝向目标的进展，发现阻碍，并一起重新计划下一天的工作。
aliases:
  - 每日 Scrum
  - 每日碰头会
  - 站立会议
  - Daily Scrum
  - Daily huddle
  - Stand-up meeting
tags:
  - agile
  - scrum
  - extreme-programming
  - team-practices
  - coordination
related:
  - 回顾会议
  - 时间盒
  - 在制品限制
  - 用户故事
  - 结对编程
  - 跨职能团队
  - 蘑菇管理
---
# 每日站会

## 概要

每日站会是一个最多 15 分钟的会议，在每一个工作日的同一时间举行，做这项工作的人们在会上查看他们朝向当前目标的进展，并就接下来做什么达成一致。它的目的是同伴之间的协调，而不是向一位经理汇报。问题在站会上被指出，然后在站会之后由需要参与的少数几个人立即解决。

## 别名

每日 Scrum（Daily Scrum，Scrum 指南中的名称）；每日碰头会（daily huddle）；[站立会议](https://en.wikipedia.org/wiki/Stand-up_meeting)（stand-up meeting）。这个名称来自站着开会的习惯，这会让会议保持简短，因为没有人愿意站很久。

## 意图

让一个团队日复一日地围绕一个共同的目标保持一致，在阻碍出现之后的一天之内就把它们暴露出来，并让团队频繁地重新计划自己的工作，同时花费尽可能少的时间。

## 问题

一个六人团队正在为一家网上商店构建一个新的退货流程。每一位开发者都挑了一张工单，戴着耳机埋头工作。星期一，Aisha 发现她所依赖的退款 API 返回的金额所使用的货币单位与预期不同。她以为平台团队会修复它，于是绕过了这个问题。星期三，Ben 完成了标签打印界面，开始做一件新的事情，却不知道 Chen 已经卡了两天，在等待标签的格式，而这是一个 Ben 一分钟就能回答的问题。星期四，经理要求更新状态，每个人都在聊天中写了一段话，而没有人去读别人写的。

到了星期五，有三个人以另一位队友本可以帮忙解除的方式被阻塞着，有两个人构建了同一个辅助函数的互不兼容的版本，而冲刺目标岌岌可危。没有人做错任何事情。团队只是没有一个固定的时刻来一起查看工作。

## 背景与制约因素

- **问题在出现的那一天解决起来最便宜。** 在第一天发现的一个阻碍要花一个小时；在第四天发现，就要花掉整个迭代。
- **只有当团队共享一幅图景时，它才能自组织。** 为了决定谁应当接手什么，每个人都需要看到整块看板。
- **会议是昂贵的。** 六个人开 30 分钟的会，每天就是三个人时，每周几乎是两天。
- **打断会破坏专注。** 一个安排在上午中间的会议会把它分成两个较短的、不那么有用的时间块。
- **状态汇报会挤占协作。** 当人们对着一位经理讲话时，他们会为自己的时间辩护，而不是寻求帮助。
- **远程和分布式团队会失去环境感知。** 没有一个共享的房间，就没有人会无意中听到一位同事被卡住了。

## 解决方案

每一个工作日在同一时间、同一地点（或视频通话）举行一个简短的、有时间盒的会议，参加者是正在朝向一个共同目标做这项工作的人。即使团队很大，也要把它控制在 15 分钟之内。让它聚焦于工作和目标，而不是个人的活动。

来自早期 Scrum 的经典形式是让每个人回答三个问题：我昨天做了什么帮助我们朝向目标前进的事情，我今天将做什么，以及有什么挡住了我的路。2020 年版的 Scrum 指南去掉了这些强制性的问题，只是陈述了目的：检查朝向冲刺目标的进展，并调整计划。许多有经验的团队更喜欢**走查看板**：从最右边的一列（最接近完成的）开始向左逐一查看工作项，询问每一个工作项需要什么才能向前推进。走查看板让注意力保持在完成工作上，而不是每个人忙于做什么上，并且它会暴露出没有人碰过的工作项。

参与者有：

- **开发者**：朝向目标做这项工作的每一个人，包括一个[跨职能团队](../跨职能团队/)中的测试人员和设计师。他们拥有这个会议。
- **引导者**：一开始常常是一位 Scrum Master 或团队负责人，之后进行轮换。让会议保持在时间盒之内，并把冗长的讨论移到会议之后。
- **看板**：实体的或数字的，显示每一个进行中的工作项及其状态。它就是议程。
- **旁听者**：产品负责人、经理和利益相关方可以旁听，但这个会议不是为他们准备的。

唯一最有用的规则是：**现在指出，事后解决**。当一个话题需要超过一两句话时，就有人说“我们会后再谈这个”，然后只有相关的人留下来。站会是路由表；后续的谈话才是完成工作的地方。

把这与一个[回顾会议](../回顾会议/)进行对比，后者每个迭代举行一次，审视的是团队如何工作。站会只审视工作本身，并且只向前看一天。

## 结构

```mermaid
sequenceDiagram
    participant T as Team
    participant B as Board
    participant F as Facilitator
    F->>T: Start on time (15 min timebox)
    loop Each column, right to left
        T->>B: What does this item need to move?
        B-->>T: Blocked, aging, or unowned items stand out
        T->>F: "Take it after" for longer topics
    end
    F->>T: Recap the goal, blockers, and follow-ups
    Note over T: Stand-up ends
    T->>T: Small follow-up huddles with only the people involved
```

无论谁缺席，引导者都准时开始。团队从最接近完成的工作项开始走查看板，因为完成工作比开始工作更有价值。被阻塞的工作项、在一列中停留太久的工作项以及没有负责人的工作项会凸显出来，并得到一个指定了负责人的下一步。任何需要讨论的事情都会被暂存，留待会后的碰头。会议以一个对目标以及谁在帮助谁的简短回顾结束。

## 示例

会议本身不需要任何代码，但许多团队会从他们的跟踪系统中生成一个“看板走查”视图来为它做准备。这个 TypeScript 脚本读取工作项，按照一次看板走查的方式对它们排序，并突出显示值得关注的东西：被阻塞的工作项、存在时间已经超过团队通常周期时间的工作项，以及超出了其[在制品限制](../在制品限制/)的列。

```typescript
type Column = "Ready" | "In progress" | "In review" | "Testing" | "Done";

interface WorkItem {
  key: string;
  title: string;
  column: Column;
  assignees: string[];
  enteredColumnAt: Date;
  blockedReason?: string;
}

interface BoardPolicy {
  columnOrder: Column[]; // left to right
  wipLimits: Partial<Record<Column, number>>;
  agingThresholdDays: Partial<Record<Column, number>>;
}

interface WalkLine {
  key: string;
  column: Column;
  flags: string[];
  prompt: string;
}

const DAY_MS = 86_400_000;

export function prepareBoardWalk(items: WorkItem[], policy: BoardPolicy, now = new Date()): {
  lines: WalkLine[];
  columnWarnings: string[];
} {
  const active = items.filter((i) => i.column !== "Done");
  const rightToLeft = [...policy.columnOrder].reverse();

  const columnWarnings = rightToLeft.flatMap((column) => {
    const limit = policy.wipLimits[column];
    const count = active.filter((i) => i.column === column).length;
    return limit !== undefined && count > limit
      ? [`${column} has ${count} items (limit ${limit}): who can help finish one before starting more?`]
      : [];
  });

  const lines = rightToLeft.flatMap((column) =>
    active
      .filter((i) => i.column === column)
      .sort((a, b) => a.enteredColumnAt.getTime() - b.enteredColumnAt.getTime())
      .map((item): WalkLine => {
        const flags: string[] = [];
        const ageDays = Math.floor((now.getTime() - item.enteredColumnAt.getTime()) / DAY_MS);
        const threshold = policy.agingThresholdDays[column];
        if (item.blockedReason) flags.push(`BLOCKED: ${item.blockedReason}`);
        if (threshold !== undefined && ageDays > threshold) flags.push(`AGING: ${ageDays}d in ${column}`);
        if (item.assignees.length === 0 && column !== "Ready") flags.push("NO OWNER");
        const prompt = item.blockedReason
          ? "Who can unblock this today?"
          : flags.length > 0
            ? "What is the next step, and does anyone need to pair on it?"
            : "Anything needed to move this right?";
        return { key: item.key, column, flags, prompt };
      }),
  );

  return { lines, columnWarnings };
}
```

团队负责人，或者团队聊天中的一个机器人，会在站会之前几分钟运行它：

```typescript
const now = new Date("2026-03-12T09:20:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * DAY_MS);

const policy: BoardPolicy = {
  columnOrder: ["Ready", "In progress", "In review", "Testing", "Done"],
  wipLimits: { "In progress": 3, "In review": 2 },
  agingThresholdDays: { "In progress": 3, "In review": 1, Testing: 2 },
};

const items: WorkItem[] = [
  { key: "RET-41", title: "Print return label", column: "Testing", assignees: ["Ben"], enteredColumnAt: daysAgo(1) },
  { key: "RET-38", title: "Refund to original payment", column: "In review", assignees: ["Aisha"], enteredColumnAt: daysAgo(2) },
  { key: "RET-44", title: "Return reason picker", column: "In progress", assignees: ["Chen"], enteredColumnAt: daysAgo(4),
    blockedReason: "waiting on label format" },
  { key: "RET-45", title: "Email confirmation", column: "In progress", assignees: [], enteredColumnAt: daysAgo(1) },
  { key: "RET-46", title: "Restocking rules", column: "In progress", assignees: ["Dana"], enteredColumnAt: daysAgo(0) },
  { key: "RET-47", title: "Admin returns list", column: "In progress", assignees: ["Eli"], enteredColumnAt: daysAgo(0) },
];

const walk = prepareBoardWalk(items, policy, now);
walk.columnWarnings.forEach((w) => console.log(`! ${w}`));
for (const line of walk.lines) {
  console.log(`${line.column.padEnd(12)} ${line.key}  ${line.flags.join(", ") || "-"}  -> ${line.prompt}`);
}
// ! In progress has 4 items (limit 3): who can help finish one before starting more?
// Testing      RET-41  -  -> Anything needed to move this right?
// In review    RET-38  AGING: 2d in In review  -> What is the next step, and does anyone need to pair on it?
// In progress  RET-44  BLOCKED: waiting on label format, AGING: 4d in In progress  -> Who can unblock this today?
// In progress  RET-45  NO OWNER  -> What is the next step, and does anyone need to pair on it?
// In progress  RET-46  -  -> Anything needed to move this right?
// In progress  RET-47  -  -> Anything needed to move this right?
```

在会议上，这份输出完成了那三个问题原本要完成的工作，而且完成得更好。Ben 看到 Chen 被阻塞在他刚刚完成的标签格式上，于是他们约好会后立即谈一谈。在任何人开始新的事情之前，有人接手了那个已经等了两天的评审。那个没有负责人的电子邮件工作项要么被认领，要么被移回“就绪”。整个走查用了不到十分钟，而且没有人需要背诵昨天的活动。

## 何时使用

- 一个大约三到十人的团队在接下来的几天或几个星期里共享一个目标，并且相互依赖彼此的工作。
- 工作项足够小，使一天的进展是可见的。
- 团队被期望进行自组织：在他们自己之间决定接下来谁做什么。
- 团队是分布式的，缺乏一个共享房间所带来的环境感知。
- 团队是新组建的，或者工作是易变的，所以计划每天都在变化。

## 何时不使用

- 这个“团队”是一群做着互不相关的事情的人。一个每日会议只会产生状态背诵；一个每周同步或一次异步更新就足够了。
- 管理层想要一份每日状态报告。使用一个仪表盘；把站会变成汇报会摧毁它的目的，并教会人们说“没有阻碍”。
- 团队已经在持续地协作，例如以[结对编程](../结对编程/)轮换或全职群体编程的方式，并在一个房间里共享一块看板。一个站会可能不会增加多少东西；试试一个更短的站会，或者取消它，看看是否会漏掉什么。
- 时区使得一个共享的时间段变得不可能，除非有人在夜里参加。使用一次异步的书面签到，并减少同步会议的频率。
- 会议经常持续 30 分钟或更长，而没有人会强制执行时间盒。先解决这个问题，否则成本就会超过收益。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 阻碍在一天之内就会浮现出来 | 每天都会打断专注的工作，而且常常是在一个糟糕的时间 |
| 让每个人都围绕共同的目标保持一致 | 很容易退化为向一位经理进行的状态汇报 |
| 让团队频繁地重新计划自己的工作 | 对于进展缓慢的工作来说，每日的节奏可能过于频繁 |
| 培养团队寻求帮助和提供帮助的习惯 | 冗长的讨论会悄悄地混进来，突破时间盒 |
| 控制在 15 分钟之内时成本很低 | 跨时区时很尴尬；总有人会感到不便 |

核心矛盾在于一致与专注之间。一个每日的接触点是让一个团队保持同步的最廉价的方式，而它的每一分钟都是每个人注意力中的一分钟。只有当这个会议保持简短、聚焦于工作，并在会后引发真正的协作时，它才物有所值。如果人们离开站会时没有学到任何他们需要的东西，那么在判定这种实践不奏效之前，先改变形式（走查看板，取消轮流发言）。

## 实现要点

- **同一时间，同一地点，准时开始。** 可预测性让人们可以围绕它来安排专注的时间。迟到的人会后再补上。
- **有意识地选择时间。** 就在午饭之前或者就在一次自然的休息之后，比安排在上午中间造成的打断要少。
- **对着团队讲话，而不是对着负责人。** 一位站在一旁的引导者，或者一位轮换的引导者，有助于打破向上汇报的习惯。
- **走查看板。** 从右到左，一个工作项接一个工作项，再配合一个让“先帮忙完成再开始”成为默认做法的[在制品限制](../在制品限制/)。
- **把一切冗长的东西都暂存起来。** 维护一份可见的后续事项清单，并在会后立即只与相关的人一起处理它们。
- **当心每天都是“没有阻碍”。** 这通常意味着人们觉得提出问题不安全，或者会议太公开了。在下一次[回顾会议](../回顾会议/)上提出这个问题。
- **把它保持在[时间盒](../时间盒/)的纪律之内。** 如果 15 分钟不够，那么团队可能太大了，或者工作项太大了；考虑拆分其中之一。
- **异步的变体**在书面更新简短、与看板上的工作项相关联并且确实有人阅读时，对分布式团队是可行的。它们失去了快速的来回交流，所以要每周几次与一次实时通话相配合。

## 已知应用

- Scrum 指南把每日 Scrum 定义为 Scrum 团队的开发者们的一个 15 分钟的事件。
- 极限编程团队很早就采用了每日站会，而它至今仍然是大多数 XP 和 Scrum 团队日常的一个标准组成部分。
- 看板团队通常会举行一个以看板及其流动而不是以个人为中心的每日站会。
- Jason Yip 在 martinfowler.com 上发表的那篇被广泛引用的文章，整理了从许多团队中收集来的站会的模式和反模式。

## 相关模式

- [回顾会议](../回顾会议/)：每个迭代检查一次团队如何工作；站会每天检查工作本身。
- [时间盒](../时间盒/)：15 分钟的限制正是让站会保持廉价的原因。
- [在制品限制](../在制品限制/)：让看板走查问的是“谁能帮忙完成这个”，而不是“你将开始什么”。
- [用户故事](../用户故事/)：小的故事让每天的进展足够可见，值得讨论。
- [结对编程](../结对编程/)：站会是一个决定或轮换结对的自然时机。
- [跨职能团队](../跨职能团队/)：一种无需离开房间就能解决大多数阻碍的团队形态。
- [蘑菇管理](../蘑菇管理/)：一个健康的站会所要对抗的、信息匮乏的反模式。

## 参考文献与延伸阅读

- Ken Schwaber 和 Jeff Sutherland，*The Scrum Guide*，2020 年。参见“Daily Scrum”。<https://scrumguides.org/scrum-guide.html>
- Jason Yip，“It's Not Just Standing Up: Patterns for Daily Standup Meetings”，martinfowler.com，2016 年。<https://martinfowler.com/articles/itsNotJustStandingUp.html>
- Kent Beck 和 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。
- Ken Schwaber 和 Mike Beedle，*Agile Software Development with Scrum*，Prentice Hall，2001 年。
- David J. Anderson，*Kanban: Successful Evolutionary Change for Your Technology Business*，Blue Hole Press，2010 年。
- Wikipedia，“Stand-up meeting”。<https://en.wikipedia.org/wiki/Stand-up_meeting>
- Wikipedia，“Scrum (software development)”。<https://en.wikipedia.org/wiki/Scrum_(software_development)>
