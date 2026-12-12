---
title: 实践社区
slug: 实践社区
category: organizational
kind: pattern
summary: 一个自愿的、跨团队的群体，由共享同一门手艺的人组成，他们定期聚会，相互学习，并发展出不属于任何单一团队的共享实践。
aliases:
  - CoP
  - 公会
  - 分会
  - Guild
  - Chapter
tags:
  - knowledge-sharing
  - team-structure
  - learning
  - engineering-culture
related:
  - 赋能团队
  - 内部开源
  - 黄金路径
  - 流对齐团队
  - 架构决策记录
  - 征求意见流程
  - 回顾会议
  - 平台团队
---
# 实践社区

## 概要

实践社区是一群来自不同团队、共享同一门手艺的人，例如前端工程、测试或数据库运维，他们定期聚会，一起把这门手艺做得更好。它没有交付待办事项列表，也没有汇报关系。它的产出是共享的知识：得到解答的问题、商定好的约定、可复用的示例，以及知道该去问谁的人。

## 别名

CoP。Spotify 的工程模型让“公会”（guild）这个说法流行了起来，用来指称一个全公司范围的、成员开放的社区，而“分会”（chapter）则指公司某一个领域之内具有同一技能的一个较小的群体。有些组织会说“实践”（practice）、“圈子”（circle）或“兴趣小组”（interest group）。

## 意图

把在不同团队中做同一类工作的人们联系起来，使知识在组织中横向流动，在趋同有益的地方让实践趋于一致，并且没有人需要独自去解决一个已经被解决了的问题。

## 问题

设想一家公司有十二个围绕客户旅程组织起来的产品团队：搜索、结账、账户、履约等等。每一个团队都是跨职能的，并端到端地拥有自己的服务，这恰恰是你为了交付速度所希望的。每一个团队都有一两个非常关心无障碍访问的人，而其他人都不关心。

在一年里，结账团队在一次客户投诉之后，通过艰难的方式学会了如何让它的支付表单与屏幕阅读器协同工作。三个月之后，账户团队在它的注册表单上遇到了同样的问题，并花了两个冲刺重新发现了同样的修复方法。与此同时，搜索团队为无障碍访问采用了一个不同的测试工具，履约团队编写了自己的代码检查规则，而没有人知道有四个团队各自构建了一个完成了一半的颜色对比度检查器。当账户团队中那位唯一关心无障碍访问的工程师离开时，这些知识也随之离开了。

这里没有任何东西是通常意义上的管理失败。这些团队是与价值流对齐的，它们本来就应该这样，而这种对齐让纵向的联系很强，横向的联系很弱。关于一门手艺的知识存在于分散在各个团队中的个人头脑之中。其中大部分是从来不会被写进维基的[隐性知识](https://en.wikipedia.org/wiki/Tacit_knowledge)：哪个工具真正好用，哪种方法看起来不错却失败了，在一次代码评审中“好”是什么样子。你需要一种方式，让这些分散的人们找到彼此并持续地一起学习，而无需再次围绕技能重组公司。

## 背景与制约因素

- **团队是为了流动而不是为了手艺而组织的。** 一个[流对齐团队](../流对齐团队/)有意地混合了各种技能，所以专家们最终会与他们的同行相隔离。
- **知识大多是隐性的。** 文档记录的是结论，而不是判断。判断是通过交谈、结对以及观察别人工作来传播的。
- **自主与一致朝着相反的方向拉扯。** 团队希望选择自己的工具；组织则要为每一个分歧的选择在入职、安全评审和维护上付出代价。
- **时间是稀缺的。** 在一次社区会议上花的每一个小时，都是没有花在团队路线图上的一个小时，而产品经理们会注意到这一点。
- **命令会扼杀参与。** 人们参与一个社区，是因为它对他们有帮助，而不是因为一位经理把它放进了他们的日程表。
- **专业水平是参差不齐的。** 新人需要一种安全的方式向专家学习；专家需要一个继续露面的理由。

## 解决方案

围绕一个跨越团队边界的共享实践领域，建立一个常设的、自愿参加的群体，并给它恰好足够的结构和支持，使它能够存活下去。

Etienne Wenger 描述了每一个实践社区都需要的三个要素，它们是一份有用的检查清单：

- **领域**：定义成员资格的共享能力范围，例如“构建无障碍的 Web 界面”或“在生产环境中运行 PostgreSQL”。一个清晰的领域会让社区保持专注；一个模糊的领域（“卓越工程”）则会滑向一个泛泛的兴趣俱乐部。
- **社区**：让人们愿意提出幼稚的问题并分享失败的人际关系。这是通过定期的互动、而不是通过一个邮件列表建立起来的。
- **实践**：社区随着时间推移所发展出来的共享的全部技能和资源：模式、工具、检查清单、故事、代码示例以及一套词汇。

参与者有：

- **成员**：来自许多团队的实践者。大多数人在边缘参与，阅读，偶尔提问。Lave 和 Wenger 把这称为[合法的边缘性参与](https://en.wikipedia.org/wiki/Legitimate_peripheral_participation)，而这是一个特点：边缘正是新人学习的方式，也是社区触及每一个团队的方式。
- **核心小组**：少数几位活跃的成员，他们组织会议，整理共享的材料，并留意社区接下来需要什么。
- **协调者**：一两个人，常常是轮换的，负责维持节奏：预订房间，收集话题，督促演讲者。这个角色是引导，而不是权威。
- **发起人**：一位保护时间（例如，每位活跃成员每月几个小时）、为偶尔举办的工作坊提供资金、并抵制住指导议程的诱惑的领导者。
- **共享的产物**：一个聊天频道、一个存放示例或指南的代码仓库、一个录像档案，有时还有一组[架构决策记录](../架构决策记录/)，用于记录社区商定要推荐的约定。

社区并不拥有交付，也不应当变成一道关卡。它提出建议；团队作出决定。当一项建议成熟为许多团队都依赖的东西时，它就会毕业：变成一条由一个[平台团队](../平台团队/)维护的[黄金路径](../黄金路径/)，变成一个通过[内部开源](../内部开源/)维护的共享库，或者变成一份经过[征求意见流程](../征求意见流程/)的提案。

## 结构

```mermaid
flowchart LR
    subgraph Teams["Stream-aligned teams"]
        A["Search team"]
        B["Checkout team"]
        C["Accounts team"]
    end
    A -- "member" --> CoP
    B -- "member" --> CoP
    C -- "member" --> CoP
    CoP["Community of practice\n(core group + coordinator)"] --> Art["Shared artifacts:\nguides, examples, recordings"]
    Art -- "adopted voluntarily" --> Teams
    Sponsor["Sponsor"] -. "protected time, budget" .-> CoP
    Art -- "mature practice graduates" --> GP["Golden path / shared library"]
```

成员们的归属仍然在一个交付团队之中，同时也属于这个社区。社区的工作会变成一些产物，团队在发现它们有用时会把它们拉进来。发起人提供时间和适度的预算，而不进行操控。当一项实践变得被广泛依赖时，所有权就会从社区转移到一个能够妥善地维护它的团队。

## 示例

实践社区是社会结构，所以支持它们的代码是很简单的。尽管如此，一点点工具可以帮助一位协调者回答两个实际的问题：社区是否真的触及了每一个团队，以及人们在问哪些话题？下面的 TypeScript 对一个社区的成员和活动进行了建模，计算触及范围和参与健康度，并根据从社区聊天频道中收集来的问题构建一份会议议程。

```typescript
type ParticipationLevel = "core" | "active" | "peripheral";

interface Member {
  id: string;
  name: string;
  team: string;
}

interface ActivityEvent {
  memberId: string;
  kind: "attended" | "presented" | "asked" | "answered" | "contributed-guide";
  at: Date;
}

interface Question {
  id: string;
  askedBy: string;
  text: string;
  votes: number;
  answered: boolean;
  askedAt: Date;
}

interface CommunityHealth {
  teamsReached: number;
  teamsWithoutMembers: string[];
  levels: Record<ParticipationLevel, number>;
  busFactor: number; // core members who would have to leave before the community stalls
}

export class Community {
  private readonly members = new Map<string, Member>();
  private readonly events: ActivityEvent[] = [];
  private readonly questions: Question[] = [];

  constructor(
    public readonly domain: string,
    private readonly allTeams: readonly string[],
    private readonly now: () => Date = () => new Date(),
  ) {}

  join(member: Member): void {
    this.members.set(member.id, member);
  }

  record(event: ActivityEvent): void {
    if (!this.members.has(event.memberId)) throw new Error(`Unknown member ${event.memberId}`);
    this.events.push(event);
  }

  ask(question: Omit<Question, "votes" | "answered">): void {
    this.questions.push({ ...question, votes: 0, answered: false });
  }

  upvote(questionId: string): void {
    const q = this.questions.find((x) => x.id === questionId);
    if (q) q.votes++;
  }

  levelOf(memberId: string, windowDays = 90): ParticipationLevel {
    const since = this.now().getTime() - windowDays * 86_400_000;
    const recent = this.events.filter((e) => e.memberId === memberId && e.at.getTime() >= since);
    const leads = recent.filter((e) => e.kind === "presented" || e.kind === "contributed-guide").length;
    if (leads >= 2) return "core";
    if (recent.length >= 3) return "active";
    return "peripheral"; // still a legitimate, valuable way to belong
  }

  health(): CommunityHealth {
    const levels: Record<ParticipationLevel, number> = { core: 0, active: 0, peripheral: 0 };
    const teams = new Set<string>();
    for (const m of this.members.values()) {
      levels[this.levelOf(m.id)]++;
      teams.add(m.team);
    }
    return {
      teamsReached: teams.size,
      teamsWithoutMembers: this.allTeams.filter((t) => !teams.has(t)),
      levels,
      busFactor: levels.core,
    };
  }

  // Most-wanted open questions first; older questions break ties so nothing starves.
  nextAgenda(slots: number): Question[] {
    return this.questions
      .filter((q) => !q.answered)
      .sort((a, b) => b.votes - a.votes || a.askedAt.getTime() - b.askedAt.getTime())
      .slice(0, slots);
  }

  // Rotate facilitation among core and active members to spread the load.
  nextFacilitator(previous: readonly string[]): Member | undefined {
    const eligible = [...this.members.values()].filter((m) => this.levelOf(m.id) !== "peripheral");
    const recentlyServed = new Set(previous.slice(-eligible.length + 1));
    return eligible.find((m) => !recentlyServed.has(m.id)) ?? eligible[0];
  }
}
```

下面是一位协调者在准备每月一次的无障碍访问会议。

```typescript
const a11y = new Community("Accessible web interfaces", [
  "search", "checkout", "accounts", "fulfillment", "returns", "loyalty",
]);

a11y.join({ id: "u1", name: "Priya", team: "checkout" });
a11y.join({ id: "u2", name: "Marcus", team: "accounts" });
a11y.join({ id: "u3", name: "Lena", team: "search" });
a11y.join({ id: "u4", name: "Tomás", team: "fulfillment" });

const day = (d: number) => new Date(Date.UTC(2026, 10, d));
a11y.record({ memberId: "u1", kind: "presented", at: day(3) });
a11y.record({ memberId: "u1", kind: "contributed-guide", at: day(10) });
a11y.record({ memberId: "u2", kind: "asked", at: day(4) });
a11y.record({ memberId: "u2", kind: "attended", at: day(3) });
a11y.record({ memberId: "u2", kind: "answered", at: day(12) });

a11y.ask({ id: "q1", askedBy: "u2", text: "How do we test focus order in modal dialogs?", askedAt: day(5) });
a11y.ask({ id: "q2", askedBy: "u3", text: "Which contrast checker should we standardize on?", askedAt: day(6) });
a11y.upvote("q2");
a11y.upvote("q2");
a11y.upvote("q1");

const health = a11y.health();
console.log(`Reaching ${health.teamsReached} of 6 teams; missing: ${health.teamsWithoutMembers.join(", ")}`);
console.log(`Core members: ${health.busFactor}`); // 1 means the community depends on Priya alone

for (const q of a11y.nextAgenda(2)) console.log(`Agenda: ${q.text} (${q.votes} votes)`);
console.log(`Facilitator: ${a11y.nextFacilitator(["u1"])?.name ?? "nobody yet"}`);
```

有意思的输出不是议程，而是健康报告。有两个团队没有任何成员，这告诉了协调者该去哪里进行联络。[巴士因子](https://en.wikipedia.org/wiki/Bus_factor)为一，说明这个社区实际上只是一个热情的人，而这是实践社区消亡最常见的方式。把这些数字当作对话的开场白，而永远不要当作目标：因为“做了多少次演讲”而奖励人们，只会产生演讲，而不会产生学习。

## 何时使用

- 同一项技能稀疏地分布在许多团队之中，所以专家们在自己的团队中缺乏同行。
- 你不断地看到同一个问题在不同的团队中被解决了好几次，或者为同一项工作采用了好几个互不相同的工具。
- 学习一门手艺（例如，编写可靠的端到端测试）的入门过程很慢，因为相关的诀窍没有文档记录并且分散各处。
- 你希望一致性来自实践者之间的共识，而不是来自一个中央的命令。
- 一项新技术即将到来（一门新的语言、一项新的云服务、一项新的安全要求），而各个团队中的早期采用者应当汇集他们所学到的东西。

## 何时不使用

- 当这项工作需要专门的产能和问责时：如果团队需要持续的、亲力亲为的帮助来采用一项能力，那就资助一个[赋能团队](../赋能团队/)，而不是指望志愿者能挤出时间。
- 当你需要在某个日期之前作出一个决定时。社区提出建议；它们不擅长应对截止日期。使用一个[征求意见流程](../征求意见流程/)或者一位明确的负责人。
- 当这个“领域”实际上是一个需要维护的共享组件时。那是一个产品，它需要一个拥有它的团队，或者一个带有指定维护者的[内部开源](../内部开源/)模式。
- 当领导层想要一个控制机制时。一个被变成审批委员会的社区会失去自愿的参与，并变成一个瓶颈。
- 当整个组织中只有两三个实践者时；一个共享的聊天频道或者定期的结对就足够了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 跨越团队边界传播隐性知识 | 花费的时间会与路线图上的工作相竞争 |
| 减少了重复的工作和互不相同的工具 | 依赖于少数几位热心人；当他们离开或精疲力竭时就会衰落 |
| 给孤立的专家提供了同行、导师以及一个职业上的信号 | 成果是分散的，难以度量，所以很容易成为预算削减的对象 |
| 让一致性通过共识而不是命令产生 | 可能会滑向一个对实际做法毫无影响的清谈俱乐部 |
| 通过边缘性参与为新人创造了一条安全的入门途径 | 存在变成一个回音室或者一个非正式的、无需问责的权威的风险 |

核心矛盾在于自愿的能量与组织的支持之间。一个社区依靠内在的动机而存活，而管理层的重度介入（跟踪出勤、强制规定产出、自上而下地设定议程）会很快耗尽这种动机。然而，一个完全没有支持的社区是脆弱的，因为它依靠的是无偿的晚上时间，以及一位终究会离开的协调者的善意。可行的中间道路是：受保护的时间、适度的预算、在绩效谈话中得到认可，以及一位问“你们需要什么？”而不是问“你们交付了什么？”的发起人。

## 实现要点

- **从一个清晰的领域和一个真实的痛点开始。** “我们那些不稳定的测试”会吸引人；“质量”则不会。
- **保持稳定的节奏。** 一个可预测的节奏（例如，每两周一次会议，外加一个始终在线的聊天频道）比任何一次精彩的会议都更重要。
- **让边缘参与者感到受欢迎。** 录制会议，撰写简短的总结，并公开地回答问题，使从不参加会议的人也能从中受益。
- **轮换协调者。** 轮换可以分摊负担，并防止社区变成一个人的项目。
- **产出小的产物。** 一个放在代码仓库中的实例胜过一份冗长的幻灯片。Wenger 和他的合著者强调，正是共享的技能和资源，让一个社区成为一个实践社区，而不是一个社交俱乐部。
- **让成熟的东西毕业。** 当一项被推荐的实践变成了团队所依赖的东西时，就把它交给一位负责人：一个平台团队、一个内部开源维护者小组，或者一份 ADR（架构决策记录）。
- **让已经完成使命的社区退休。** 一个围绕一次迁移而成立的社区，应当在迁移结束时结束。庆祝结束要比任由它逐渐消失更健康。
- **把它与团队回顾会议区分开来。** 一次[回顾会议](../回顾会议/)改进的是一个团队的工作方式；一个实践社区改进的是跨越许多团队的一门手艺。

## 已知应用

- Xerox 的现场服务技术人员以非正式的方式分享维修知识；Xerox 后来把这一做法正式化为 Eureka 知识库，这是实践社区文献中经常被引用的一个例子。
- Spotify 的“Scaling Agile”白皮书把公会和分会描述为连接各个自治小队中的专家的横向结构。
- *Team Topologies* 推荐把实践社区作为其四种团队类型的补充，但也提醒说它们是自愿的，并不能取代赋能团队。
- 许多大型工程组织都设有前端、安全、测试和站点可靠性方面的公会，通常有聊天频道、录制的演讲和共享的代码仓库作为支持。

## 相关模式

- [赋能团队](../赋能团队/)：一个有资金支持、以帮助其他人采用一项能力为使命的团队；社区是它的自愿的、兼职的对应物。
- [内部开源](../内部开源/)：跨团队维护的共享代码；社区常常会催生内部开源项目。
- [黄金路径](../黄金路径/)：当一个平台团队把一个社区的建议产品化时，这些建议的归宿。
- [平台团队](../平台团队/)：从社区毕业的实践的常见负责人。
- [流对齐团队](../流对齐团队/)：其专家最需要一个社区的团队类型。
- [架构决策记录](../架构决策记录/)：记录一个社区所推荐的约定的一种持久方式。
- [征求意见流程](../征求意见流程/)：用于需要截止日期和明确负责人的决定。
- [回顾会议](../回顾会议/)：在一个团队之内的学习，而一个社区是跨团队地学习。

## 参考文献与延伸阅读

- Jean Lave 和 Etienne Wenger，*Situated Learning: Legitimate Peripheral Participation*，Cambridge University Press，1991 年。引入了这个术语的那本书。
- Etienne Wenger，*Communities of Practice: Learning, Meaning, and Identity*，Cambridge University Press，1998 年。关于领域、社区和实践的奠基性理论。
- Etienne Wenger、Richard McDermott 和 William M. Snyder，*Cultivating Communities of Practice: A Guide to Managing Knowledge*，Harvard Business School Press，2002 年。面向组织的实用指南。
- Etienne Wenger-Trayner 和 Beverly Wenger-Trayner，“Introduction to communities of practice”。<https://www.wenger-trayner.com/introduction-to-communities-of-practice/>
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- Henrik Kniberg 和 Anders Ivarsson，“Scaling Agile @ Spotify with Tribes, Squads, Chapters & Guilds”，白皮书，2012 年。
- Emily Webber，*Building Successful Communities of Practice*，2016 年。
- Wikipedia，“Community of practice”。<https://en.wikipedia.org/wiki/Community_of_practice>
