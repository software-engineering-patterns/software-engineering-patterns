---
title: 康威定律
slug: 康威定律
category: organizational
kind: pattern
summary: 一个组织所设计的系统往往会映射出设计它们的团队的沟通结构，所以无论你是否有意为之，团队边界都会变成软件边界。
aliases:
  - 镜像假说
  - 同态力
  - Mirroring Hypothesis
  - Homomorphic Force
tags:
  - organization
  - architecture
  - team-topology
  - socio-technical
related:
  - 逆康威策略
  - 流对齐团队
  - 每团队一个服务
  - 限界上下文
  - 微服务架构
  - 分布式单体
  - 大泥球
  - 特性团队
---
# 康威定律

## 概要

康威定律观察到，一个系统的结构映射出了构建它的那个组织的沟通结构。如果三个团队构建一个产品，你往往会得到三个主要的组件，并在团队之间相互交流的地方连接起来。把它当作一种设计力量来对待：你可以顺应它，可以付出代价去对抗它，也可以被它弄得措手不及。

## 别名

管理学研究中的[镜像假说](https://en.wikipedia.org/wiki/Mirroring_hypothesis)（mirroring hypothesis），它以实证的方式检验了同一个想法。Mel Conway 自己的论文描述了组织与系统之间的一种“同态”（homomorphism）。有意地运用这条定律来塑造架构，有它自己的条目：[逆康威策略](../逆康威策略/)。

## 意图

认识到人们被分组的方式以及他们沟通的方式，会约束他们所能产生的设计，并在你选择团队边界、解读一个已有的架构，或者计划对两者之一进行变化时运用这一认识。

## 问题

设想一家网上零售商，它有一个 Web 团队、一个移动团队、一个“后端”团队，以及一个数据库管理（DBA）小组。产品部门希望在购物车上增加一个“稍后购买”功能。Web 团队构建了按钮，移动团队构建了它自己的按钮，后端团队添加了一个端点，而 DBA 小组添加了一张表和一个存储过程，因为在这家公司里，所有的模式变更都要经过他们。

六个月之后，架构图看起来就像组织结构图一样。有一个 Web 客户端，一个业务规则略有不同的移动客户端，一个每一个功能都要经过的庞大的共享后端，以及一个共享数据库，其中的存储过程承载着其他任何人都不敢碰的逻辑。每一个功能都需要四个团队、四份待办事项列表，以及一列发布火车来协调它们。没有人在一次架构审查中选择了这种设计。它是从谁坐在一起、谁必须向谁提交工单中生长出来的。

然后，公司决定“转向微服务”。一位架构师围绕业务能力画出了十二个服务。四个团队保持原样。一年之后，这十二个服务确实存在了，但它们被一起部署，它们共享数据库，而对结账的一次修改仍然会涉及 Web 团队、移动团队、后端团队和 DBA。这个组织产生了一个[分布式单体](../分布式单体/)，因为沟通结构从未改变。

## 背景与制约因素

- **跨越边界的沟通是昂贵的。** 一个团队内部的人会持续而廉价地交谈。在团队之间，他们使用工单、会议和文档，这些都很慢。
- **接口会沿着沟通路径形成。** 在两个小组必须达成一致的地方，他们会协商出一个接口。在一个小组拥有两边的地方，边界就会消失。
- **设计是由可用的人做出来的。** 一个需要组织所不支持的协作的设计，会退化成一个组织所支持的设计。
- **组织会因为与软件无关的原因而发生变化。** 预算、汇报关系、收购和办公地点会移动团队的边界，而软件会随之漂移。
- **架构比重组活得更久。** 由去年的团队塑造的代码，会约束今年的团队。
- **协调的增长比人数的增长更快。** 在一个 _n_ 个人的群体中，可能的沟通路径的数量是 _n(n-1)/2_，这正是 Fred Brooks 在[《人月神话》](https://en.wikipedia.org/wiki/The_Mythical_Man-Month)中的那些观察背后的算术。

## 解决方案

你无法关掉康威定律，所以要让它为你所用。由它可以得出三个实用的做法。

1. **透过组织来解读架构。** 当一个系统有一个别扭的边界时，去寻找造成它的那个团队边界。当一个组件是一个每个人都要碰的“上帝服务”时，去寻找每一个功能都必须经过的那个团队。
2. **让团队边界与你想要的边界对齐。** 如果你想要围绕业务能力的、可以独立部署的服务，你就需要端到端地拥有这些能力的团队。这就是[逆康威策略](../逆康威策略/)，而[流对齐团队](../流对齐团队/)通常就是由此产生的团队形态。
3. **随着时间的推移让两者保持同步。** 度量代码依赖在哪里跨越了团队的界线，并把一个不断增长的不匹配当作一个需要修复的设计问题，无论是在代码中修复还是在团队中修复。

参与者有：

- **组织**：团队、它们的成员以及它们的汇报关系。
- **沟通结构**：谁实际上会频繁而廉价地与谁交谈。这常常与组织结构图不同。
- **系统设计**：组件、它们之间的接口，以及跨越这些接口的依赖。
- **同态**：Conway 所描述的、从沟通路径到接口的映射。

## 结构

```mermaid
flowchart LR
    subgraph Organization
        W[Web team]
        M[Mobile team]
        B[Backend team]
        D[DBA group]
    end
    subgraph System
        WC[Web client]
        MC[Mobile client]
        API[Shared backend API]
        DB[(Shared database)]
    end
    W -- builds --> WC
    M -- builds --> MC
    B -- builds --> API
    D -- builds --> DB
    W -. tickets .-> B
    M -. tickets .-> B
    B -. tickets .-> D
    WC --> API
    MC --> API
    API --> DB
```

虚线是团队之间的沟通路径，大多是工单和会议。右边的实线是运行时的依赖。它们具有相同的形状。每一个团队都变成了一层，而团队之间的每一次交接都变成了层与层之间的一个接口。如果你希望右边的系统看起来不一样，左边的组织就必须先看起来不一样。

## 示例

康威定律是关于人的，但你可以在代码中观察到它。一个有用的做法是把谁拥有每一个模块与哪些模块相互依赖进行比较。研究把这称为社会技术一致性（socio-technical congruence）。下面的脚本读取一份所有权映射（与一个 `CODEOWNERS` 文件所保存的数据相同）和一张导入图，然后报告哪些依赖跨越了团队的界线，以及一个团队的代码中的修改有多频繁地迫使另一个团队采取行动。

```typescript
type TeamId = string;
type ModulePath = string;

interface Dependency {
  from: ModulePath;
  to: ModulePath;
}

interface CoChange {
  modules: ModulePath[]; // modules touched together in one commit
}

interface CrossTeamEdge {
  fromTeam: TeamId;
  toTeam: TeamId;
  dependencies: number;
  coChanges: number;
}

export function ownerOf(path: ModulePath, owners: ReadonlyMap<ModulePath, TeamId>): TeamId {
  // Longest matching prefix wins, as in a CODEOWNERS file.
  let best: { prefix: string; team: TeamId } | undefined;
  for (const [prefix, team] of owners) {
    if (path.startsWith(prefix) && (!best || prefix.length > best.prefix.length)) {
      best = { prefix, team };
    }
  }
  return best?.team ?? "unowned";
}

export function crossTeamCoupling(
  dependencies: readonly Dependency[],
  history: readonly CoChange[],
  owners: ReadonlyMap<ModulePath, TeamId>,
): CrossTeamEdge[] {
  const edges = new Map<string, CrossTeamEdge>();
  const edge = (a: TeamId, b: TeamId): CrossTeamEdge => {
    const key = `${a}->${b}`;
    let found = edges.get(key);
    if (!found) {
      found = { fromTeam: a, toTeam: b, dependencies: 0, coChanges: 0 };
      edges.set(key, found);
    }
    return found;
  };

  for (const { from, to } of dependencies) {
    const a = ownerOf(from, owners);
    const b = ownerOf(to, owners);
    if (a !== b) edge(a, b).dependencies++;
  }

  for (const commit of history) {
    const teams = [...new Set(commit.modules.map((m) => ownerOf(m, owners)))].sort();
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) edge(teams[i], teams[j]).coChanges++;
    }
  }

  return [...edges.values()].sort(
    (x, y) => y.coChanges - x.coChanges || y.dependencies - x.dependencies,
  );
}

export function congruence(history: readonly CoChange[], owners: ReadonlyMap<ModulePath, TeamId>): number {
  // Share of commits that stayed inside one team. 1.0 means teams never had to coordinate.
  if (history.length === 0) return 1;
  const singleTeam = history.filter(
    (c) => new Set(c.modules.map((m) => ownerOf(m, owners))).size === 1,
  ).length;
  return singleTeam / history.length;
}
```

下面把它应用于问题一节中的那家零售商。在实践中，依赖来自一个打包工具或一个静态分析工具，而历史来自 `git log --name-only`。

```typescript
const owners = new Map<ModulePath, TeamId>([
  ["apps/web/", "web"],
  ["apps/mobile/", "mobile"],
  ["services/backend/", "backend"],
  ["db/procedures/", "dba"],
]);

const dependencies: Dependency[] = [
  { from: "apps/web/cart/SaveForLater.tsx", to: "services/backend/cart/routes.ts" },
  { from: "apps/mobile/cart/SaveForLater.tsx", to: "services/backend/cart/routes.ts" },
  { from: "services/backend/cart/repository.ts", to: "db/procedures/save_cart_item.sql" },
];

const history: CoChange[] = [
  { modules: ["apps/web/cart/SaveForLater.tsx", "services/backend/cart/routes.ts"] },
  { modules: ["services/backend/cart/repository.ts", "db/procedures/save_cart_item.sql"] },
  { modules: ["apps/mobile/cart/SaveForLater.tsx", "services/backend/cart/routes.ts"] },
  { modules: ["apps/web/catalog/ProductPage.tsx"] },
];

for (const e of crossTeamCoupling(dependencies, history, owners)) {
  console.log(`${e.fromTeam} <-> ${e.toTeam}: ${e.coChanges} joint changes, ${e.dependencies} dependencies`);
}
console.log(`congruence: ${(congruence(history, owners) * 100).toFixed(0)}%`); // 25%
```

只有四分之一的修改停留在单一的团队之内。这个数字就是康威定律被显现出来的代价：每四次修改中就有三次需要团队之间的一次对话。在重组为一个共同拥有 Web 组件、移动组件、端点和表的“购物车”团队之后再运行同样的脚本，同样的历史得分会接近 100%。代码没有变化；变化的是边界。

## 何时使用

康威定律始终在起作用。在以下这些情况下有意地运用它：

- 你正在计划一次重组，并希望预测它会对架构产生什么影响。
- 你正在设计一个新的系统，并要选择由多少个团队来构建它以及如何拆分工作。
- 你正在诊断为什么一个“简单的”功能需要四个团队和一列发布火车。
- 你正在迁移到微服务或一个[模块化单体](../模块化单体/)，并需要模块边界保持住。
- 你正在一次收购之后合并组织，并必须决定谁的系统能够存活下来，以及它们将如何集成。
- 你正在审查一个架构，并希望知道哪些边界是真实的，哪些只存在于图上。

## 何时不使用

- 作为每当架构感觉别扭时就进行重组的理由。重组是昂贵而具有破坏性的；有时一次代码修改或一个更清晰的接口就足够了。
- 作为逃避设计工作的决定论借口（“是组织逼我们这样做的”）。这条定律描述的是一种强大的拉力，而不是一条铁律。
- 对于非常小的组织，例如一个由五个人组成的单一团队，在那里每一个人都与每一个人沟通，这条定律几乎告诉不了你什么。
- 作为一个精确的预测工具。它预测的是一个设计的形状，而不是它的质量，而且还有许多其他的力量（遗留代码、供应商、监管）也在塑造系统。
- 为了与一张已有的组织结构图相匹配，就把一个内聚的领域拆分到多个团队之间。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 解释了许多仅靠技术分析会遗漏的架构问题 | 很容易被误用为一句为任何重组辩护的口号 |
| 提供了一个大规模改变架构的杠杆（团队设计） | 改变团队比改变代码更慢，也更具政治性 |
| 鼓励让所有权与边界对齐，这减少了协调 | 完美的对齐可能会让本应在以后移动的边界变得僵化 |
| 通过所有权和共同变化的数据让协调成本变得可以度量 | 正式的组织结构图常常与真实的沟通不同，所以天真的分析会产生误导 |
| 把架构决策与人员配置和资金决策联系起来 | 组织会因为非技术的原因而变化，所以对齐会衰减 |

核心矛盾在于你所拥有的组织与你所想要的架构之间。因为两者相互塑造，所以哪一个都无法被单独设计。把团队边界当作一个架构决策，并把架构边界当作一个关于团队将如何沟通的主张。当两者不一致时，有意地决定应当移动哪一个。

## 实现要点

- **绘制出真实的沟通结构。** 组织结构图只是一个起点。去问人们实际上会去哪里寻求决定、哪些 Slack 频道最繁忙，以及哪些团队相互阻塞。非正式的路径与正式的路径一样会塑造设计。
- **查看共同变化的数据。** 版本控制的历史会告诉你哪些代码会一起变化。如果由不同团队拥有的模块总是一起变化，那么要么边界是错的，要么所有权是错的。
- **当心位于中间的共享团队。** 一个每一个功能都必须经过的单一团队（一个共享的后端团队、一个 DBA 小组、一个集成团队）会变成一层，并成为一个瓶颈。
- **距离也很重要。** Conway 指出，组织的沟通结构包括物理距离和时区距离。远程和分布式的团队以不同的方式沟通，而它们之间的接口往往更加正式。
- **不要矫枉过正。** 团队之间的一些沟通是健康的。目标是让那些频繁的、高带宽的对话发生在一个团队内部，而让团队之间的对话围绕稳定的接口展开。
- **在重组之后重新审视。** 一次重组会悄悄地改变作用于你的架构的力量。检查哪些服务现在的所有权被拆分了，或者根本没有所有者了。

## 已知应用

- Melvin Conway 在 *Harvard Business Review* 拒绝了这篇论文之后，于 1968 年在 *Datamation* 上发表了这个想法。Fred Brooks 在 *The Mythical Man-Month*（1975 年）中把它命名为“康威定律”。
- Eric S. Raymond 的 *The New Hacker's Dictionary* 给出了一个著名的例子：如果四个小组开发一个编译器，你就会得到一个四遍扫描的编译器。
- Microsoft Research 发现，在预测 Windows Vista 组件的故障倾向方面，组织指标比许多代码指标更准确（Nagappan、Murphy 和 Basili，2008 年）。
- 哈佛商学院的研究人员比较了商业产品和开源产品，发现松散耦合的组织往往会产生更加模块化的软件，这支持了镜像假说（MacCormack、Rusnak 和 Baldwin）。
- James Lewis 和 Martin Fowler 把康威定律列为微服务围绕业务能力进行组织、并由跨职能团队拥有每一个服务的一个核心原因。
- 亚马逊的两个披萨团队以及服务所有权模型，常常被描述为在公司规模上对这条定律的一次应用。

## 相关模式

- [逆康威策略](../逆康威策略/)：有意地运用这条定律，先改变团队，以得到你想要的架构。
- [流对齐团队](../流对齐团队/)：能产生与业务流对齐的系统的团队形态。
- [每团队一个服务](../每团队一个服务/)：通过让服务所有权与团队边界相同，直接应用这条定律。
- [限界上下文](../限界上下文/)：一个在由一个团队拥有时效果最好的领域边界。
- [微服务架构](../微服务架构/)：一种依赖于与团队结构相匹配才能成功的架构。
- [分布式单体](../分布式单体/)：在拆分服务而不拆分团队时的一个常见结果。
- [大泥球](../大泥球/)：当没有人拥有边界、每个人都修改一切时你会得到的东西。
- [特性团队](../特性团队/)：一种横跨各个组件的团队形态，对架构有不同的影响。

## 参考文献与延伸阅读

- Melvin E. Conway，“How Do Committees Invent?”，*Datamation*，1968 年 4 月。<https://www.melconway.com/Home/Committees_Paper.html>
- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，Addison-Wesley，1975 年（1995 年纪念版）。
- Martin Fowler，“Conway's Law”，martinfowler.com。<https://martinfowler.com/bliki/ConwaysLaw.html>
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservices.html>
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- Alan MacCormack、John Rusnak 和 Carliss Baldwin，“Exploring the Duality between Product and Organizational Architectures: A Test of the 'Mirroring' Hypothesis”，*Research Policy*，2012 年。
- Nachiappan Nagappan、Brendan Murphy 和 Victor Basili，“The Influence of Organizational Structure on Software Quality: An Empirical Case Study”，International Conference on Software Engineering (ICSE)，2008 年。
- James D. Herbsleb 和 Rebecca E. Grinter，“Splitting the Organization and Integrating the Code: Conway's Law Revisited”，International Conference on Software Engineering (ICSE)，1999 年。
- Marcelo Cataldo、James D. Herbsleb 和 Kathleen M. Carley，“Socio-Technical Congruence: A Framework for Assessing the Impact of Technical and Work Dependencies on Software Development Productivity”，Empirical Software Engineering and Measurement (ESEM)，2008 年。
- Wikipedia，“Conway's law”。<https://en.wikipedia.org/wiki/Conway%27s_law>
