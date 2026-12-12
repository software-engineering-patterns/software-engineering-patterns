---
title: 特性团队
slug: 特性团队
category: organizational
kind: pattern
summary: 一个长期存在的跨职能团队，它领取完整的客户功能，并修改该功能所涉及的每一个组件，而不是拥有一个组件并等待其他团队。
aliases:
  - 跨组件团队
  - Cross-Component Team
tags:
  - team-organization
  - large-scale-agile
  - less
  - flow
related:
  - 跨职能团队
  - 两个披萨团队
  - 流对齐团队
  - 复杂子系统团队
  - 集体代码所有权
  - 康威定律
  - 平台团队
  - 垂直切片架构
---
# 特性团队

## 概要

特性团队是一个稳定的跨职能团队，它从待办事项列表中领取一个以客户为中心的功能，并端到端地交付它，修改该功能所需要的任何组件、层次和代码仓库。它的对立面是组件团队，后者拥有一个模块，并为每一个功能贡献其中的一部分。特性团队以对单一组件的深度所有权，换取了少得多的交接，以及从构想到客户之间更短的路径。

## 别名

跨组件团队（Cross-Component Team）。对这个想法论述最为详尽的 Craig Larman 和 Bas Vodde，把特性团队描述为长期存在的、跨职能的和跨组件的。

## 意图

围绕客户所看重的工作（功能）而不是围绕架构（组件）来组织团队，使一个单一的团队可以完成一个有价值的工作项，而无需排在其他团队之后。

## 问题

一家旅行预订公司有五个组件团队：Web 界面、移动界面、预订 API、定价引擎和支付。产品部门要求实现“分三期付款”。这项工作被拆分为五个任务，每个团队一个。每一个团队都有自己的待办事项列表和自己的优先级。定价团队在第一个冲刺中完成了它的那一部分。支付团队正忙于一项监管方面的变更，在第三个冲刺中才领取了这个任务。Web 界面团队基于一个模拟的支付响应进行构建，而这个响应后来被证明是错误的。移动团队在第四个冲刺中完成了它的那一部分。集成暴露出了两个没有人负责的误解。这个功能在三个月之后才发布，尽管实际工作的总量大约只有三个星期。

没有人是慢的。每一个团队都在优化自己的组件和自己的待办事项列表。这个功能一生中的大部分时间都在团队之间的队列中等待，而唯一看到整个功能的人，是产品经理和一位全职工作变成了跟踪依赖关系的项目经理。这就是组件团队的陷阱：组织的结构映射出了架构，正如[康威定律](../康威定律/)所预测的那样，所以每一次客户可见的变化都必须跨越这个结构。

## 背景与制约因素

- **客户功能会横跨多个组件。** 几乎每一次有价值的变化都会涉及好几个层次：界面、API、领域逻辑、存储。
- **交接是昂贵的。** 每一次交接都会增加等待时间、丢失上下文，并产生集成风险。
- **专家是真实存在的。** 有些组件（一个定价引擎、一个支付集成）需要花几个月才能获得的深厚知识。
- **代码质量需要呵护。** 当任何人都可以修改任何组件时，除非有共享的标准和管护，否则设计可能会受到侵蚀。
- **优先级会碎片化。** 在组件团队之下，功能的优先级是五份待办事项列表中的最小值；没有人能够单独让它变快。
- **学习需要时间。** 涉及许多组件的团队必须学习这些组件，而最初的几个功能会更慢。

## 解决方案

组建由五到九个人组成的稳定团队，具备交付大多数功能所需要的技能组合（前端、后端、测试、运维、设计）。给每一个团队一个以客户为中心的专注领域，并让它修改功能所需要的任何组件。用让共享代码保持健康的实践来支撑这种安排：[集体代码所有权](../集体代码所有权/)、持续集成、共享的编码标准，以及负责指导而不是把关的组件守护者。

参与者有：

- **特性团队**：一个从待办事项列表中领取完整功能的[跨职能团队](../跨职能团队/)。
- **需求领域**（在规模较大时可选）：一组以客户为中心的功能，例如“行程规划”或“预订后变更”，由少数几个特性团队专注于其上，使它们可以积累领域知识。
- **单一的产品待办事项列表**：功能在一个地方排定优先级，而不是被拆分为按组件划分的任务。
- **组件守护者或实践社区**：经验丰富的开发者，他们审查对一个组件的有风险的修改、教导其他人，并保持其设计的连贯性，而不拥有一份单独的待办事项列表。
- **共享的工程基础设施**：在整个代码库中都能工作的构建、测试和部署，常常由一个[平台团队](../平台团队/)提供。

它与[流对齐团队](../流对齐团队/)的区别主要在于侧重点的不同。来自 *Team Topologies* 的流对齐团队与一条业务变化流对齐，通常拥有一组有边界的服务。来自大规模 Scrum（LeSS）的特性团队，则是由它们在一个共享代码库中跨越所有组件进行工作的自由来定义的。许多组织最终会采用介于两者之间的某种形式。

## 结构

```mermaid
flowchart TB
    B[Single product backlog] --> T1[Feature team Red]
    B --> T2[Feature team Blue]
    T1 --> UI[Web and mobile UI]
    T1 --> API[Booking API]
    T1 --> PR[Pricing engine]
    T2 --> UI
    T2 --> API
    T2 --> PAY[Payments]
    G[Component guardians] -. review and coach .-> PR
    G -. review and coach .-> PAY
```

功能从一份待办事项列表流向一个团队。团队修改功能所需要的任何组件，所以箭头是从团队向组件散开的，而不是从组件向任务散开的。守护者用虚线表示，因为他们提供建议和审查；他们并不是工作必须经过的一个单独的队列。

## 示例

你可以用你已经拥有的数据让组件团队的代价变得可见。下面的 TypeScript 接受最近的待办事项（以及每一项所涉及的组件，这是从提交历史中推导出来的），并针对一种给定的团队布局，计算每一个功能必须经过多少个团队。把当前的组件团队布局与一个提议的特性团队布局进行比较，可以为你将要消除的交接给出一个具体的数字。

```typescript
type Component = "web-ui" | "mobile-ui" | "booking-api" | "pricing-engine" | "payments";

interface BacklogItem {
  id: string;
  title: string;
  components: readonly Component[];
  requirementArea: string;
}

interface TeamLayout {
  name: string;
  // Returns the teams needed to deliver the item.
  teamsFor(item: BacklogItem): ReadonlySet<string>;
}

interface HandoffReport {
  layout: string;
  averageTeamsPerItem: number;
  itemsNeedingThreeOrMoreTeams: string[];
  handoffs: number; // sum over items of (teams - 1)
}

function analyze(items: readonly BacklogItem[], layout: TeamLayout): HandoffReport {
  let totalTeams = 0;
  let handoffs = 0;
  const heavy: string[] = [];
  for (const item of items) {
    const teams = layout.teamsFor(item);
    totalTeams += teams.size;
    handoffs += Math.max(0, teams.size - 1);
    if (teams.size >= 3) heavy.push(item.id);
  }
  return {
    layout: layout.name,
    averageTeamsPerItem: Number((totalTeams / items.length).toFixed(2)),
    itemsNeedingThreeOrMoreTeams: heavy,
    handoffs,
  };
}

const componentOwners: Record<Component, string> = {
  "web-ui": "web-team",
  "mobile-ui": "mobile-team",
  "booking-api": "booking-team",
  "pricing-engine": "pricing-team",
  payments: "payments-team",
};

const componentTeams: TeamLayout = {
  name: "component teams",
  teamsFor: (item) => new Set(item.components.map((c) => componentOwners[c])),
};

const featureTeamsByArea: Record<string, string> = {
  "trip-planning": "team-red",
  "checkout": "team-blue",
  "post-booking": "team-green",
};

const featureTeams: TeamLayout = {
  name: "feature teams",
  teamsFor: (item) => {
    const team = featureTeamsByArea[item.requirementArea];
    if (!team) throw new Error(`No team for requirement area ${item.requirementArea}`);
    return new Set([team]);
  },
};
```

针对上个季度的工作项运行它：

```typescript
const lastQuarter: BacklogItem[] = [
  { id: "TRV-101", title: "Pay in three installments", requirementArea: "checkout",
    components: ["web-ui", "mobile-ui", "booking-api", "pricing-engine", "payments"] },
  { id: "TRV-117", title: "Show fare rules before booking", requirementArea: "trip-planning",
    components: ["web-ui", "mobile-ui", "pricing-engine"] },
  { id: "TRV-122", title: "Change seat after booking", requirementArea: "post-booking",
    components: ["web-ui", "booking-api"] },
  { id: "TRV-130", title: "Fix rounding in tax line", requirementArea: "checkout",
    components: ["pricing-engine"] },
];

for (const layout of [componentTeams, featureTeams]) {
  console.log(analyze(lastQuarter, layout));
}
// { layout: "component teams", averageTeamsPerItem: 2.75, itemsNeedingThreeOrMoreTeams: ["TRV-101", "TRV-117"], handoffs: 7 }
// { layout: "feature teams", averageTeamsPerItem: 1, itemsNeedingThreeOrMoreTeams: [], handoffs: 0 }
```

第二行是理想化的；在现实中，一个特性团队仍然会请一位守护者审查一次有风险的定价修改，而且有些工作项会跨越多个需求领域。即便如此，同样的工作从七次交接减少到大约零次，这就是用一张表格表达的论据。每一个工作项的组件列表可以很廉价地从你的版本控制历史中获得，所以你可以在重组任何人之前就进行这项分析。

## 何时使用

- 大多数有价值的待办事项都会涉及三个或更多的组件，而前置时间主要由团队之间的等待所决定。
- 好几个团队在一个产品上工作，使用一个共享的代码库或一个单一代码仓库，而你希望有一份单一的产品待办事项列表。
- 项目经理或项目群经理整天都在为普通的功能跟踪跨团队的依赖关系。
- 集成问题被发现得很晚，因为没有任何一个团队能够端到端地看到一个功能正常工作。
- 你正在采用一个诸如大规模 Scrum（LeSS）之类的大规模敏捷框架，它假定使用特性团队。

## 何时不使用

- 一个组件需要罕见的专业知识，并且很少变化，例如一个编解码器、一个密码学模块或一个定价求解器。为它保留一个小型的专业[复杂子系统团队](../复杂子系统团队/)。
- 组件是拥有自己的客户、发布周期和契约的独立产品（一个内部开发者平台、一个公共 API）。把它们当作由一个[平台团队](../平台团队/)拥有的产品来对待。
- 你的构建、测试和部署工具无法应对许多团队修改同一份代码。先修复持续集成，否则特性团队会把时间花在合并冲突上。
- 监管或合同要求有一位指定的所有者批准对一个组件的每一次修改，而这种批准无法委托给一个守护者模型。
- 组织只是一个单一的团队。特性团队解决的是好几个团队之间的协调问题。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个功能的交接少得多，前置时间也更短 | 每一个团队都必须学习许多组件；一开始会更慢 |
| 一个团队就能看到并测试整个功能 | 在没有守护者和标准的情况下，组件设计可能会受到侵蚀 |
| 单一的产品待办事项列表让优先级变得清晰 | 深厚的专业知识会被摊薄 |
| 团队可以在需求领域之间调动，而无需重组代码 | 需要强大的持续集成和共享的工具 |
| 减少了跟踪依赖关系的项目管理开销 | 好几个团队同时修改同一个组件会产生冲突 |

核心矛盾在于流动与深度之间。组件团队对自己的组件了如指掌，并让它保持整洁，但每一个功能都要在它们的队列中等待。特性团队能快速地交付功能，但没有人整天待在一个单一的组件中，所以它的设计依赖于共享的实践，而不是一位所有者的悉心照料。Larman 和 Vodde 的答案是，通过实践社区和守护者来保持深度，并接受一段学习期以换取流动。如果你无法在这种学习和这些实践上进行投入，那么一种混合模式（特性团队加上少数几个专业团队）是一个合理的停留点。

## 实现要点

- **从待办事项列表开始，而不是从组织结构图开始。** 在重组之前，把待办事项改写为以客户为中心的功能。待办事项列表中的组件任务会把团队拉回到组件思维中。
- **在规模较大时使用需求领域。** 当团队数量超过八个左右时，把功能分组到以客户为中心的领域中，使每一个团队可以积累领域知识，而不是什么都碰。
- **让守护者成为教师。** 一位守护者审查有风险的修改，并在不熟悉的代码上与团队结对。如果守护者变成了一个强制性的审批队列，你就重新建立了一个组件团队。
- **投资于持续集成。** 只有当每个人都频繁地集成到主干并且构建很快时，许多团队修改共享代码才是安全的。参见[持续集成](../持续集成/)和[基于主干的开发](../基于主干的开发/)。
- **有意地传播知识。** 跨越组件边界的[结对编程](../结对编程/)和[群体编程](../群体编程/)会缩短学习曲线。
- **让团队保持稳定。** 特性团队是长期存在的。为每一个功能组建一个新的团队，那是一个项目团队，它每一次都会丢失所学到的东西。
- **度量前置时间。** 在之前和之后跟踪每一个功能从“开始”到“进入生产环境”的时间。告诉你这次变化是否奏效的，是这个数字，而不是每一个团队所涉及的组件数量。

## 已知应用

- 大规模 Scrum（LeSS）把特性团队当作一条核心的结构性规则，并在 less.works 上记录了它的指导。
- Larman 和 Vodde 的指导来自于对大型产品团队（包括电信产品开发）的指导经验，他们的书中包含了来自这些实践的案例材料。
- 2012 年所描述的 Spotify 的小队，是对一个功能领域负有端到端责任的小团队，在精神上与特性团队很接近。
- Mike Cohn 的 *Succeeding with Agile* 讨论了在特性团队和组件团队之间的选择，并建议优先选择特性团队。

## 相关模式

- [跨职能团队](../跨职能团队/)：一个特性团队所需要的技能组合。
- [两个披萨团队](../两个披萨团队/)：特性团队通常会遵守的规模约束。
- [流对齐团队](../流对齐团队/)：*Team Topologies* 中的对应物，与一条变化流对齐，通常拥有一组有边界的服务。
- [复杂子系统团队](../复杂子系统团队/)：针对需要罕见专业知识的组件的有意例外。
- [集体代码所有权](../集体代码所有权/)：让跨组件工作变得安全的代码实践。
- [康威定律](../康威定律/)：解释了为什么组件团队会产生组件形态的交付。
- [平台团队](../平台团队/)：提供共享的基础设施，使特性团队可以保持专注于功能。
- [垂直切片架构](../垂直切片架构/)：一种通过围绕功能来组织代码，从而与特性团队的工作方式相匹配的架构。

## 参考文献与延伸阅读

- Craig Larman 和 Bas Vodde，*Scaling Lean & Agile Development: Thinking and Organizational Tools for Large-Scale Scrum*，Addison-Wesley，2008 年。关于特性团队的那一章是权威的论述。
- Craig Larman 和 Bas Vodde，*Practices for Scaling Lean & Agile Development: Large, Multisite, and Offshore Product Development with Large-Scale Scrum*，Addison-Wesley，2010 年。
- LeSS Company，“Feature Teams”，less.works。<https://less.works/less/structure/feature-teams>
- Mike Cohn，*Succeeding with Agile: Software Development Using Scrum*，Addison-Wesley，2009 年。
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- Henrik Kniberg 和 Anders Ivarsson，“Scaling Agile @ Spotify with Tribes, Squads, Chapters and Guilds”，2012 年。
- Melvin E. Conway，“How Do Committees Invent?”，*Datamation*，1968 年。<https://en.wikipedia.org/wiki/Conway%27s_law>
- Wikipedia，“Large-Scale Scrum”。<https://en.wikipedia.org/wiki/Large-Scale_Scrum>
