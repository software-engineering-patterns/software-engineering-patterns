---
title: 逆康威策略
slug: 逆康威策略
category: organizational
kind: pattern
summary: 设计你的团队结构，使之与你想要的软件架构相匹配，从而让康威定律把系统拉向那个架构，而不是让它远离那个架构。
aliases:
  - 反向康威策略
  - 逆康威
  - Reverse Conway Maneuver
  - Inverse Conway
tags:
  - organization
  - architecture
  - team-topology
  - socio-technical
related:
  - 康威定律
  - 流对齐团队
  - 每团队一个服务
  - 限界上下文
  - 按子域分解
  - 微服务架构
  - 架构适应度函数
  - 分布式单体
---
# 逆康威策略

## 概要

逆康威策略把[康威定律](../康威定律/)从一个观察变成了一个工具。你不再让当前的团队决定架构，而是先决定你想要哪种架构，然后塑造团队、所有权和沟通路径来与之相匹配。组织成为了设计的第一份草稿。

## 别名

反向康威策略（Reverse Conway Maneuver），或者简称为“逆康威”（inverse Conway）。Thoughtworks 技术雷达在 2015 年 1 月把它放在了“试验”（Trial）环中，而 Matthew Skelton 和 Manuel Pais 的 *Team Topologies* 让它成为了团队设计的一个核心思想。

## 意图

通过首先建立能自然地产生目标架构的团队结构来得到这个架构，然后在两者演进的过程中让团队边界与系统边界保持对齐。

## 问题

一家物流公司运行着一个单一的运输平台。它的工程部门是按照技术层次组织的：一个前端团队、一个 API 团队、一个数据团队和一个运维团队。领导层希望把平台拆分为报价、预订、跟踪和计费几个服务，使业务的每一个部分都可以按照自己的节奏前进。

架构师们发布了一张漂亮的目标图，上面有四个服务，每一个都拥有自己的数据。然后就没有发生什么事情了。API 团队把它的代码拆分到了四个文件夹中，但它仍然把它们一起发布，因为它是一个只有一份待办事项列表的团队。数据团队保留了一个共享的模式，因为它是一个团队，而这就是它能够管理这些工作的方式。前端团队保留了一个单一的应用，通过一个共享的客户端调用全部四个“服务”。每一个功能仍然需要每一个团队。十八个月之后，出现了四个必须一起发布并共享一个数据库的可部署单元：一个[分布式单体](../分布式单体/)。

架构之所以失败，是因为组织的形状仍然与旧的一样。康威定律每一天、在每一次计划会议和每一次交接中都在与这个计划作对，而没有任何一张图能够在投票中胜过它。

## 背景与制约因素

- **沟通塑造设计。** 团队在他们必须协调的地方构建接口，而在他们不必协调的地方合并代码。
- **架构计划是弱的，团队结构是强的。** 人们追随的是他们的待办事项列表、他们的经理和他们的值班轮换，而不是一张维基上的图。
- **重组的代价很高。** 它会扰乱人际关系、职业发展和交付。因为第一次尝试是错的而重组两次就更糟糕了。
- **已有的代码会抗拒新的团队。** 新的团队继承了一个由旧团队划出接缝的代码库，所以在一段时间内，所有权会是混乱的。
- **认知负荷是有限的。** 一个团队在质量下降之前，只能拥有一定数量的领域和技术。目标边界必须适合一个团队能够在脑子里装下的东西。
- **业务在不断前进。** 在结构发生变化的同时，你必须继续交付功能。

## 解决方案

从你想要的架构倒推出能够产生它的团队。

1. **选择目标边界。** 基于业务能力或子域来确定它们（参见[按子域分解](../按子域分解/)和[限界上下文](../限界上下文/)），并确定合适的大小，使一个团队可以拥有其中的每一个。
2. **围绕这些边界设计团队。** 组建长期存在的、跨职能的团队，通常是[流对齐团队](../流对齐团队/)，每一个都端到端地拥有一个边界：用户界面、逻辑、数据和运维。
3. **分配显式的所有权。** 每一个模块、服务、流水线和数据库都恰好有一个拥有它的团队。对一个组件的共享所有权会悄悄地重新建立起旧的沟通路径。
4. **塑造沟通路径。** 决定哪些团队应当经常交谈（他们在一个正在形成的接口上进行协作），以及哪些团队应当只通过一个稳定的 API 进行交互。让第二种成为默认情况。
5. **把代码移向团队。** 逐步地进行重构，常常使用一个[绞杀者无花果应用](../绞杀者无花果应用/)，使每一个团队的代码都可以被单独地构建和部署。
6. **守护边界。** 使用[架构适应度函数](../架构适应度函数/)，当代码以其发布的接口之外的方式跨越一个团队边界时让构建失败。

参与者有：

- **目标架构**：你想要的边界，以领域或服务的形式表达。
- **团队**：长期存在的小组，每一个都拥有一个或多个边界。
- **所有权映射**：关于哪一个团队拥有什么的权威记录。
- **交互模式**：团队之间被期望如何协作（用 *Team Topologies* 的术语来说，就是协作、消费一个服务、促进）。
- **护栏**：让代码与所有权映射保持对齐的自动化检查。

## 结构

```mermaid
flowchart TB
    T[Target architecture: quoting, booking, tracking, billing] --> O[Design teams around target boundaries]
    O --> Q[Quoting team]
    O --> B[Booking team]
    O --> K[Tracking team]
    O --> L[Billing team]
    Q --> QS[Quoting service and data]
    B --> BS[Booking service and data]
    K --> KS[Tracking service and data]
    L --> LS[Billing service and data]
    QS -- published API --> BS
    BS -- events --> KS
    BS -- events --> LS
    G[Fitness functions] -. enforce .-> QS
    G -. enforce .-> BS
    G -. enforce .-> KS
    G -. enforce .-> LS
```

这个序列自上而下地进行。目标架构排在第一位，团队根据它来设计，然后每一个团队构建并拥有其中的一部分。服务之间的接口对应于团队之间计划好的交互路径。当截止日期诱使某个人走一条跨越边界的捷径时，适应度函数会让代码保持诚实。

## 示例

这个策略主要是组织层面的，但护栏是代码。这个 TypeScript 检查在持续集成中针对一个单一代码仓库运行。它读取编码了目标团队结构的所有权映射，并在一个团队的代码导入了另一个团队的内部实现、而不是它的公共入口点时失败。诸如单独的部署流水线和数据库权限之类的基础设施会在运行时强制执行同样的规则。

```typescript
type Team = "quoting" | "booking" | "tracking" | "billing" | "platform";

interface Boundary {
  team: Team;
  root: string;      // directory the team owns
  publicApi: string; // the only file other teams may import
}

interface ImportEdge {
  file: string;      // importing file
  specifier: string; // resolved path of the imported module
}

interface Violation {
  file: string;
  imported: string;
  fromTeam: Team;
  toTeam: Team;
  reason: string;
}

// The target organization, expressed as code. Changing a team boundary is a reviewed change here.
const boundaries: readonly Boundary[] = [
  { team: "quoting", root: "domains/quoting/", publicApi: "domains/quoting/index.ts" },
  { team: "booking", root: "domains/booking/", publicApi: "domains/booking/index.ts" },
  { team: "tracking", root: "domains/tracking/", publicApi: "domains/tracking/index.ts" },
  { team: "billing", root: "domains/billing/", publicApi: "domains/billing/index.ts" },
  { team: "platform", root: "platform/", publicApi: "platform/index.ts" },
];

// Allowed team-to-team dependencies. Anything else needs a conversation, not just a pull request.
const allowed: ReadonlyMap<Team, ReadonlySet<Team>> = new Map([
  ["quoting", new Set<Team>(["platform"])],
  ["booking", new Set<Team>(["quoting", "platform"])],
  ["tracking", new Set<Team>(["platform"])], // learns about bookings through events only
  ["billing", new Set<Team>(["platform"])],
  ["platform", new Set<Team>()],
]);

function boundaryOf(path: string): Boundary | undefined {
  return boundaries.find((b) => path.startsWith(b.root));
}

export function checkTeamBoundaries(edges: readonly ImportEdge[]): Violation[] {
  const violations: Violation[] = [];

  for (const { file, specifier } of edges) {
    const from = boundaryOf(file);
    const to = boundaryOf(specifier);
    if (!from || !to || from.team === to.team) continue;

    if (!allowed.get(from.team)?.has(to.team)) {
      violations.push({
        file, imported: specifier, fromTeam: from.team, toTeam: to.team,
        reason: `${from.team} may not depend on ${to.team}; agree an interaction mode first`,
      });
    } else if (specifier !== to.publicApi) {
      violations.push({
        file, imported: specifier, fromTeam: from.team, toTeam: to.team,
        reason: `import ${to.publicApi} instead of ${to.team} internals`,
      });
    }
  }
  return violations;
}
```

一个 CI 步骤向它提供解析好的导入图（来自 TypeScript 编译器 API 或者诸如 dependency-cruiser 之类的工具），并在出现任何违规时失败：

```typescript
const edges: ImportEdge[] = [
  { file: "domains/booking/createBooking.ts", specifier: "domains/quoting/index.ts" },
  { file: "domains/booking/createBooking.ts", specifier: "domains/quoting/pricing/surcharges.ts" },
  { file: "domains/tracking/eta.ts", specifier: "domains/booking/repository.ts" },
  { file: "domains/billing/invoice.ts", specifier: "platform/index.ts" },
];

const violations = checkTeamBoundaries(edges);
for (const v of violations) {
  console.error(`${v.file} -> ${v.imported}: ${v.reason}`);
}
if (violations.length > 0) {
  throw new Error(`${violations.length} team boundary violation(s)`);
}
// booking reaches into quoting internals; tracking reads booking's repository directly.
```

有趣的部分是 `allowed` 映射。它编码了计划好的沟通结构。当跟踪团队想要直接读取预订数据时，检查就会失败，而修复的方式是团队之间的一个决定（发布一个事件、添加一个 API），而不是一条悄悄的捷径。这道护栏把康威定律变成了一个可审查、有版本的产物。

## 何时使用

- 你有一个当前的团队结构无法产生的目标架构，例如基于层次的团队，以及基于能力的服务这一目标。
- 你正在启动一个大型的新产品，并且可以在代码存在之前就设计团队，这是代价最低的时刻。
- 一次向微服务或一个[模块化单体](../模块化单体/)的迁移不断停滞，因为每一次修改都需要好几个团队。
- 团队不断地相互等待，而分析显示这些等待是沿着团队边界而不是领域边界发生的。
- 你的规模正在增长到每个人都无法再非正式地进行协调的地步，大致是超过两三个团队的时候。

## 何时不使用

- 你对领域的了解还不足以挑选出稳定的边界。围绕猜测进行重组会把这些猜测固化下来；从一个[模块化单体](../模块化单体/)开始，并进行学习。
- 组织只是一个单一的团队。没有团队之间的沟通结构可以改变。
- 真正的约束在别处，例如缓慢的手工测试或者一个发布审批委员会。新的团队并不能解决这些问题。
- 你实际上无法改变团队结构、汇报关系或所有权。在没有权力去做的情况下宣布这个策略，只会产生一次纸面上的重组。
- 作为一项年度仪式。频繁的重组会摧毁让长期存在的团队变得有效的信任和领域知识。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把康威定律用作一股支持架构而不是对抗架构的力量 | 需要真正的组织权力，而不仅仅是架构方面的影响力 |
| 一旦团队拥有了完整的能力，就会减少大多数修改所需的协调 | 在过渡期间会扰乱人员、人际关系和交付 |
| 让所有权变得显式，这改善了运维和问责 | 错误的边界很难撤销，因为它们现在既是代码也是人 |
| 给架构师和管理者一套共享的词汇 | 一些专业技能会被分散到许多团队中而变得单薄 |
| 与自动化的边界检查搭配得很好 | 已有的共享组件和数据库会在很长时间里保持混乱 |

核心矛盾在于承诺与学习之间。这个策略之所以有效，是因为团队边界具有黏性，而同样的黏性也让错误的代价变得很高。围绕稳定的业务能力，挑选你有信心的边界，并把不确定的领域留在一个团队之内，直到你理解它们为止。把所有权映射当作一份活的文档，它通过一个有意的、经过审查的流程而不是一次突然的重组来发生变化。

## 实现要点

- **从所有权开始，而不是从组织结构图开始。** 在汇报关系改变之前，团队就可以被重新指向新的边界。代码和服务的清晰所有权才是改变沟通结构的那一部分。
- **为团队的认知负荷做预算。** *Team Topologies* 建议根据一个团队能够理解和运维的范围来确定它的职责大小。如果一个边界对于一个团队来说太大了，就拆分领域，或者把无差别的工作转移给一个[平台团队](../平台团队/)。
- **单独处理困难的专业领域。** 一个需要深厚专业知识的领域（定价优化、视频编码）可能更适合一个[复杂子系统团队](../复杂子系统团队/)，而不是被强行塞进一个流对齐团队中。
- **计划好过渡。** 把代码转移给新的所有者需要几个月的时间。使用一块显式的迁移看板，列出每一个组件、它当前的所有者以及它的目标所有者。
- **帮助团队掌握新的技能。** 一个突然拥有了自己的数据库和值班的团队需要指导。一个[赋能团队](../赋能团队/)可以在一段时间里弥合这个差距。
- **度量效果。** 在之前和之后跟踪有多少修改涉及不止一个团队、修改的前置时间以及部署频率。如果跨团队的修改没有减少，那么边界就是错的。
- **预计非正式的网络会滞后。** 人们会继续向他们的老队友寻求帮助。这在一段时间里是没有问题的，但要注意旧的路径变成隐藏的依赖。

## 已知应用

- Thoughtworks 技术雷达在 2015 年 1 月把逆康威策略作为一项值得试验的技术进行了推荐。
- James Lewis 和 Martin Fowler 在 2014 年的“Microservices”一文中描述了围绕业务能力组织团队，使由此产生的服务遵循这些能力。
- 亚马逊由小型的、拥有服务的团队组成的实践，常常被概括为“谁构建，谁运行”（you build it, you run it），它是一个被广泛引用的、通过设计团队来产生服务边界的例子。
- *Team Topologies*（2019 年）围绕有意地应用这个策略来构建它的团队类型和交互模式。

## 相关模式

- [康威定律](../康威定律/)：这个策略所利用的那个观察。
- [流对齐团队](../流对齐团队/)：这个策略最常创建的团队类型。
- [每团队一个服务](../每团队一个服务/)：当这个策略以微服务为目标时所产生的所有权规则。
- [限界上下文](../限界上下文/)：团队边界的一个很好的候选。
- [按子域分解](../按子域分解/)：一种选择目标边界的方法。
- [微服务架构](../微服务架构/)：一个常见的目标架构。
- [架构适应度函数](../架构适应度函数/)：让代码与团队边界保持对齐的自动化检查。
- [分布式单体](../分布式单体/)：当你拆分了代码却没有拆分团队时所得到的东西。

## 参考文献与延伸阅读

- Thoughtworks，“Inverse Conway Maneuver”，Technology Radar，2015 年 1 月。<https://www.thoughtworks.com/radar/techniques/inverse-conway-maneuver>
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- Melvin E. Conway，“How Do Committees Invent?”，*Datamation*，1968 年 4 月。<https://www.melconway.com/Home/Committees_Paper.html>
- Martin Fowler，“Conway's Law”，martinfowler.com。<https://martinfowler.com/bliki/ConwaysLaw.html>
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservices.html>
- Martin Fowler，“Team Topologies”，martinfowler.com，2023 年。<https://martinfowler.com/bliki/TeamTopologies.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年。
- Neal Ford、Rebecca Parsons 和 Patrick Kua，*Building Evolutionary Architectures*，O'Reilly，2017 年。
- Wikipedia，“Conway's law”。<https://en.wikipedia.org/wiki/Conway%27s_law>
