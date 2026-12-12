---
title: 跨职能团队
slug: 跨职能团队
category: organizational
kind: pattern
summary: 把把一个想法变成正在运行、得到支持的软件所需要的每一项技能（产品、设计、开发、测试、运维）都放进一个团队中，使工作无需交接给其他部门就能流动。
aliases:
  - 多学科团队
  - 完整团队
  - Multidisciplinary Team
  - Whole Team
tags:
  - team-organization
  - devops
  - agile
  - flow
related:
  - 两个披萨团队
  - 特性团队
  - 流对齐团队
  - 赋能团队
  - 平台团队
  - 完成的定义
  - 英雄开发者
  - 康威定律
---
# 跨职能团队

## 概要

跨职能团队包含把一项工作从构想带到生产环境并让它持续运行所需要的全部技能：产品思维、设计、开发、测试、数据和运维。工作不再在设计部门、开发部门、QA 部门和运维部门之间传递，而是由一个团队一起完成。目标并不是每个人都能做所有的事情，而是团队作为一个整体能够做到。

## 别名

多学科团队（Multidisciplinary Team）、完整团队（Whole Team）。极限编程（XP）用“完整团队”来指把客户、测试人员和开发者包含在一个团队中的实践。DevOps 的说法“谁构建，谁运行”（you build it, you run it）描述的是同一个想法的运维那一面。

## 意图

通过给予一个团队完整的技能组合以及交付和运维其工作的权力，消除职能部门之间的交接，使反馈循环变短，并使责任不被分割。

## 问题

一家健康保险公司按照职能进行组织。业务分析师编写需求文档。一个用户体验部门制作原型。开发者进行构建。一个单独的 QA 部门进行测试。一个数据库管理（DBA）小组审批模式变更。一个运维小组在每个月的第二个星期二进行部署，并在出现故障时被呼叫。

一位产品负责人想要添加一个“将你的理赔历史下载为 PDF”的按钮。分析师的文档花了两个星期。用户体验部门的日程排满了三个星期。开发花了四天，但添加一个索引的 DBA 工单花了一个星期。QA 发现 PDF 在名字很长时会出错，就把它退了回去，而修复要等待下一个 QA 周期。运维在每月一次的窗口中部署了它，发现 PDF 库需要在服务器上安装一个字体包，于是进行了回滚。这个只花了四天构建的功能，在十一个星期之后才到达客户手中。

按照各自的衡量标准，每一个部门都把自己的工作做得很好。然而，每一次交接都增加了一个队列，丢失了一些上下文，并让问题的发现离能够修复它们的人更远了。当 PDF 在凌晨 2 点于生产环境中失败时，被呼叫的人从来没有见过这段代码，而编写它的人在一个星期之后才从一张工单中得知这次失败。

## 背景与制约因素

- **软件交付需要许多技能。** 设计、构建、测试、保障安全、部署和运维都是必需的，而很少有人能精通所有这些。
- **交接会产生队列。** 每一个职能边界都是一次带有等待时间和上下文丢失的[交接](https://en.wikipedia.org/wiki/Hand-off)。
- **反馈必须快速。** 由编写代码的人在当天发现的缺陷是廉价的。由其他人在几个星期之后发现的缺陷是昂贵的。
- **专家需要同行。** 一个产品团队中孤零零的一位测试人员或设计师可能会感到孤立，并停止职业上的成长。
- **有些技能是稀缺的。** 可能没有足够的安全工程师或数据科学家可以在每一个团队中都安排一位。
- **责任不应当被分割。** 当质量属于 QA、正常运行时间属于运维时，开发者就对两者都不负责了。

## 解决方案

围绕一个产品、一个功能领域或一条价值流来组建每一个团队，并为它配备那项工作在大多数时候所需要的技能。让团队对结果负责，从探索到运维。使用一个包括经过测试、已部署和受到监控在内的共享的[完成的定义](../完成的定义/)，使“完成”无法在一个职能边界处被宣布。

参与者有：

- **团队**：通常由五到九个人组成（参见[两个披萨团队](../两个披萨团队/)），其组合例如一位产品负责人、一位设计师、几位开发者、一位擅长测试的人，以及一位擅长运维的人。每个人都有一项主要的专长，并发展次要的技能，这常常被描述为“T 型”人才。
- **共享的目标**：一个由整个团队拥有的产品结果，而不是一个诸如“需求已签字确认”或“测试已通过”之类的职能交付物。
- **支持团队**：提供自助式基础设施的[平台团队](../平台团队/)，以及针对诸如安全或性能之类的稀缺技能、以指导而不是接手工作的方式提供帮助的[赋能团队](../赋能团队/)。
- **分会或实践社区**：跨团队的小组，专家（测试人员、设计师）在其中跨团队地分享技艺和标准。

[跨职能团队](https://en.wikipedia.org/wiki/Cross-functional_team)是一个宽泛的管理学术语；在软件领域，它是更具体的形态的基础。一个[特性团队](../特性团队/)是一个同时跨越所有组件进行工作的跨职能团队。一个[流对齐团队](../流对齐团队/)是一个与一条业务变化流对齐的跨职能团队。两个披萨规则增加了一个规模限制。你通常希望同时具备所有这些特性，但消除部门之间交接的，是跨职能这一特性。

## 结构

```mermaid
flowchart LR
    subgraph Before["Functional silos"]
        direction LR
        A[Analysis] --> UX[Design] --> D[Development] --> Q[QA] --> O[Operations]
    end
    subgraph After["Cross-functional team"]
        direction TB
        PO[Product] --- DS[Design]
        DS --- DEV[Developers]
        DEV --- TQ[Testing]
        TQ --- OPS[Operations]
        OPS --- PO
    end
    Before -. reorganize .-> After
```

在左边，工作依次在各个部门之间移动，而每一个箭头都是一个队列。在右边，同样的技能位于一个团队中，并在同一时间针对同一个工作项一起工作。这些连接形成了一个环，因为反馈会朝着每一个方向流动：运维数据会影响产品决策，而测试设计在探索期间就开始了。

## 示例

一个跨职能团队需要覆盖度（每一项必需的技能都有人会）和深度（不止一个人会，使团队能够挺过一次休假）。下面的 TypeScript 对照团队的工作所需要的技能来检查一份团队名单，并报告缺口和单点故障，这是[巴士因子](https://en.wikipedia.org/wiki/Bus_factor)的团队级别版本。团队在有人加入或离开时，于计划期间运行它。

```typescript
type Skill = "product" | "ux-design" | "frontend" | "backend" | "testing" | "operations" | "data" | "security";
type Level = 1 | 2 | 3; // 1 = can help, 2 = can work alone, 3 = can teach

interface Member {
  name: string;
  skills: Partial<Record<Skill, Level>>;
  availability: number; // fraction of time on this team, 0..1
}

interface SkillRequirement {
  skill: Skill;
  minimumPeopleAtLevel2: number;
  canBeBorrowed: boolean; // true if an enabling team can supply it
}

interface CoverageReport {
  missing: Skill[];        // nobody at level 2 or above, and not borrowable
  borrowed: Skill[];       // provided by an enabling or platform team
  singlePointsOfFailure: { skill: Skill; person: string }[];
  learningPairs: { skill: Skill; expert: string; learner: string }[];
}

export function assessCoverage(members: readonly Member[], needs: readonly SkillRequirement[]): CoverageReport {
  const report: CoverageReport = { missing: [], borrowed: [], singlePointsOfFailure: [], learningPairs: [] };

  for (const need of needs) {
    const capable = members.filter((m) => (m.skills[need.skill] ?? 0) >= 2 && m.availability >= 0.5);
    if (capable.length === 0) {
      (need.canBeBorrowed ? report.borrowed : report.missing).push(need.skill);
      continue;
    }
    if (capable.length < need.minimumPeopleAtLevel2) {
      const expert = capable[0]!;
      report.singlePointsOfFailure.push({ skill: need.skill, person: expert.name });
      const learner = members.find((m) => m !== expert && (m.skills[need.skill] ?? 0) === 1);
      if (learner && (expert.skills[need.skill] ?? 0) === 3) {
        report.learningPairs.push({ skill: need.skill, expert: expert.name, learner: learner.name });
      }
    }
  }
  return report;
}
```

下面是问题一节中那个理赔团队在重组之后的情况：

```typescript
const claimsTeam: Member[] = [
  { name: "Priya", availability: 1, skills: { product: 3, data: 1 } },
  { name: "Marco", availability: 1, skills: { "ux-design": 3, frontend: 1 } },
  { name: "Hana", availability: 1, skills: { frontend: 3, backend: 2, testing: 2 } },
  { name: "Diego", availability: 1, skills: { backend: 3, operations: 3, data: 2 } },
  { name: "Sofia", availability: 1, skills: { testing: 3, backend: 1, operations: 1 } },
  { name: "Ken", availability: 0.3, skills: { backend: 2, frontend: 2 } },
];

const claimsNeeds: SkillRequirement[] = [
  { skill: "product", minimumPeopleAtLevel2: 1, canBeBorrowed: false },
  { skill: "ux-design", minimumPeopleAtLevel2: 1, canBeBorrowed: false },
  { skill: "frontend", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "backend", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "testing", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "operations", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "security", minimumPeopleAtLevel2: 1, canBeBorrowed: true },
];

console.log(assessCoverage(claimsTeam, claimsNeeds));
// {
//   missing: [],
//   borrowed: ["security"],
//   singlePointsOfFailure: [{ skill: "frontend", person: "Hana" }, { skill: "operations", person: "Diego" }],
//   learningPairs: [{ skill: "frontend", expert: "Hana", learner: "Marco" }, { skill: "operations", expert: "Diego", learner: "Sofia" }],
// }
```

报告显示，这个团队是跨职能的（没有缺少任何东西），在安全方面依赖于一个赋能团队，并有两个薄弱点。Ken 的前端技能不算数，因为他只有 30% 的时间在这个团队中，而这正是一张共享的组织结构图所隐藏的那种隐性脆弱性。建议的学习搭档是一种廉价的补救措施：Marco 在前端工作上与 Hana 结对，Sofia 加入 Diego 的值班班次。

## 何时使用

- 工作经常在部门之间（分析、设计、开发、QA、运维、DBA）的队列中等待。
- 缺陷被发现得很晚，并且是由引入它们的人之外的其他人发现的。
- 你希望团队对结果负责，包括生产环境的可靠性，而不是对职能交付物负责。
- 你正在采用 [DevOps](https://en.wikipedia.org/wiki/DevOps)、持续交付或者一个诸如 Scrum 之类的敏捷框架，所有这些都假定使用跨职能团队。
- 产品可以被划分为若干个领域，每一个都可以由一个五到九个人的单一团队拥有。

## 何时不使用

- 一项技能稀缺到把它分散到各个团队中，每一个团队都只能分到一个人的一小部分。把它集中在一个[赋能团队](../赋能团队/)或一个专业团队中，而不是假装每一个团队都具备它。
- 工作是一个深厚而狭窄的专业领域，例如一个编译器后端或一个数值求解器，在那里团队出于必要，大部分都是同一类的专家。
- 法规要求独立的验证，例如在构建的人与批准发布的人之间进行职责分离。你仍然可以是跨职能的，但要让所要求的独立性保持显式。
- 你只是在改名字。把一位测试人员放在团队的名单上，而他们的优先级仍然来自一位 QA 经理，这并不是跨职能。
- 组织只是一个单一的小团队。它出于必要已经是跨职能的了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了部门之间的交接及其队列 | 没有一个归属学科，专家可能会感到孤立 |
| 快速的反馈：构建的团队同时也测试和运行 | 稀缺的技能无法被安排到每一个团队中 |
| 对质量和可靠性负有不被分割的责任 | 没有实践社区，各个团队之间的标准可能会漂移 |
| 鼓励 T 型技能和共同的理解 | 有些人抗拒做自己专长之外的工作 |
| 让团队能够拥有结果，而不是任务 | 在纸面上，每一位专家的利用率可能看起来更低 |

核心矛盾在于流动效率与资源效率之间。职能部门让每一位专家都保持忙碌，并让他们与同行一起深化自己的技艺，这在一份利用率报告上看起来很高效。跨职能团队有时会让一位设计师或测试人员的工作量不饱和，但工作会在团队中不经等待地流动，而这才是客户所注意到的。解决的方式是：让团队保持跨职能，并通过分会或实践社区让专家保持联系，使技艺仍然可以在团队之间共享。

## 实现要点

- **把完成定义为真正的完成。** “完成”必须意味着已经发布并且可观测，而不是“已经交给 QA”。一个包括部署和监控在内的[完成的定义](../完成的定义/)会迫使团队拥有整个流程。
- **给团队它自己的优先级。** 如果团队成员仍然从职能经理那里接受优先级，那么这个团队就只是一个会议，而不是一个团队。
- **有意地培养 T 型技能。** 使用[结对编程](../结对编程/)和[群体编程](../群体编程/)在团队内部传播测试、运维和前端方面的技能。
- **提供平台，而不是工单。** 如果每一次环境修改都需要向另一个小组提交一张工单，团队就无法拥有运维。来自一个[平台团队](../平台团队/)的自助式基础设施让跨职能变得切实可行。
- **让专家保持联系。** 一个[实践社区](../实践社区/)给测试人员、设计师和站点可靠性工程师提供了一个跨团队分享技术和标准的地方。
- **当心英雄。** 一个只有一个人能够部署的跨职能团队，已经在团队内部重新造出了一个孤岛。参见[英雄开发者](../英雄开发者/)。
- **度量流动，而不是利用率。** 前置时间、部署频率和变更失败率（由 *Accelerate* 推广的指标）能显示出这次变化是否有所帮助。

## 已知应用

- Scrum 要求跨职能团队；Scrum 指南指出，Scrum 团队是跨职能的，具备在每一个冲刺中创造价值所需的全部技能。
- 极限编程的“完整团队”实践把客户、测试人员和程序员放在一个团队中。
- 亚马逊的“谁构建，谁运行”原则，由 Werner Vogels 在 2006 年 ACM Queue 的一次访谈中进行了描述，它让开发团队负责运维自己的服务。
- 竹内弘高（Hirotaka Takeuchi）和野中郁次郎（Ikujiro Nonaka）在 1986 年对本田、佳能和富士施乐等公司的产品开发进行的研究，描述了在重叠的阶段中工作的多学科团队，正是这篇论文给了 Scrum 它的名字。

## 相关模式

- [两个披萨团队](../两个披萨团队/)：让一个跨职能团队能够进行非正式协调的规模限制。
- [特性团队](../特性团队/)：一个同时跨越所有组件进行工作的跨职能团队。
- [流对齐团队](../流对齐团队/)：一个与一条业务变化流对齐的跨职能团队。
- [赋能团队](../赋能团队/)：以指导而不是接手工作的方式提供稀缺的技能。
- [平台团队](../平台团队/)：提供自助式基础设施，使团队可以拥有运维。
- [完成的定义](../完成的定义/)：阻止工作在一个职能边界处就被宣布“完成”的共同协议。
- [英雄开发者](../英雄开发者/)：如果技能没有被共享，一个跨职能团队可能会滑入的反模式。
- [康威定律](../康威定律/)：职能孤岛产生分层的系统；跨职能团队产生按能力切分的系统。

## 参考文献与延伸阅读

- Wikipedia，“Cross-functional team”。<https://en.wikipedia.org/wiki/Cross-functional_team>
- Hirotaka Takeuchi 和 Ikujiro Nonaka，“The New New Product Development Game”，*Harvard Business Review*，1986 年 1 月。
- Ken Schwaber 和 Jeff Sutherland，*The Scrum Guide*，2020 年。<https://scrumguides.org/scrum-guide.html>
- Kent Beck 和 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。<https://itrevolution.com/product/accelerate/>
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- Gene Kim、Jez Humble、Patrick Debois 和 John Willis，*The DevOps Handbook*，IT Revolution，2016 年。
- Jim Gray，“A Conversation with Werner Vogels”，*ACM Queue*，第 4 卷，第 4 期，2006 年。
