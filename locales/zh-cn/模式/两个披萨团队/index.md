---
title: 两个披萨团队
slug: 两个披萨团队
category: organizational
kind: pattern
summary: 让每一个团队保持足够小，小到两个披萨就能喂饱，并给予它对产品中一个定义明确的部分的完整所有权，使它无需请求许可就能前进。
aliases:
  - 两个披萨规则
  - 小型自主团队
  - Two-Pizza Rule
  - Small Autonomous Team
tags:
  - team-size
  - team-organization
  - autonomy
  - ownership
related:
  - 流对齐团队
  - 跨职能团队
  - 特性团队
  - 康威定律
  - 逆康威策略
  - 每团队一个服务
  - 微服务架构
  - 为延期项目增加人手
---
# 两个披萨团队

## 概要

两个披萨团队小到两个披萨就能喂饱，在实践中意味着大约五到十个人。规模是令人印象深刻的那一部分，但只有当这个小团队同时端到端地拥有某样东西时，这个模式才会奏效：一个服务、一项业务能力或者产品的一个切片，并拥有修改、发布和运维它的权力。小规模让沟通保持廉价；所有权让团队无需请求许可。

## 别名

两个披萨规则（Two-Pizza Rule）、小型自主团队（Small Autonomous Team）。亚马逊后来以“单线程领导者”（single-threaded leader）团队的名义描述了这个想法的一次演进，其重点从人数转移到了让一位领导者和一个团队完全专注于一件事情上。

## 意图

限制团队的规模，使协调保持在团队内部并保持廉价，并把这种限制与清晰的所有权边界搭配起来，使大多数工作都可以由一个团队完成，而无需等待其他团队。

## 问题

设想一家网上零售商，它的结账、商品目录和订单历史都位于一个由一个 28 名工程师组成的单一“Web 团队”所维护的代码库中。每个星期一都有一个两小时的计划会议，大多数人都只是默默地坐着。对促销引擎的一次修改需要三位资深工程师的签字，而他们每个人的日程都排满了好几天。两位开发者花了一个星期构建了同一个折扣计算的重叠版本，因为两人都不知道对方已经开始做了。发布每三个星期进行一次，因为没有人能够有把握地说这 28 个人的修改不会相互破坏。

管理层的应对方式是招聘。六位新的工程师加入了。速度反而下降了。这就是[布鲁克斯法则](https://en.wikipedia.org/wiki/Brooks%27s_law)在起作用：每一个新的人都会增加沟通路径、上手成本和协调开销。28 个人之间有 378 种可能的两两对话；34 个人之间则有 561 种。没有人会进行这些对话，所以知识会碎片化，而人们会基于过时的假设作出决定。

问题并不在于工程师很慢。而在于工作的单元（团队）太大了，无法进行非正式的协调，又太纠缠了，无法进行正式的协调。

## 背景与制约因素

- **沟通成本的增长比人数更快。** 两两之间的沟通渠道数量是 n(n-1)/2，所以团队规模翻一番，路径大约会翻两番。
- **个人的努力在大群体中会下降。** [林格曼效应](https://en.wikipedia.org/wiki/Ringelmann_effect)和[社会惰化](https://en.wikipedia.org/wiki/Social_loafing)描述了当人们的贡献更难被看到时，他们会如何贡献得更少。
- **小团队无法包揽一切。** 一个六个人的团队无法拥有一整个电子商务平台。必须拆分某些东西，而拆分会产生边界。
- **边界会产生依赖。** 每一次拆分都会在团队之间引入接口，而放错位置的边界会变成跨团队请求的队列。
- **自主需要所有权。** 一个在发布之前必须询问一个数据库小组、一个发布小组和一个架构委员会的小团队，虽然小，却并不快。
- **团队需要足够的冗余。** 太小的话，一次休假或一次离职就会让团队停滞。

## 解决方案

把团队规模的上限设定在每一个人都能通过对话保持知情的那个点上：两个披萨是民间的衡量标准，而五到九个人是常见的实际范围。然后把系统切分开来，使每一个团队都拥有它的一个连贯的部分，并有一个面向组织其余部分的公开接口。

参与者有：

- **团队**：五到九个人，具备构建、测试、发布和运行他们所拥有的东西的技能。这通常使它成为一个[跨职能团队](../跨职能团队/)。
- **所拥有的范围**：一个服务、一组服务，或者一项诸如“定价”或“退货”之类的业务能力。所有权包括值班、待办事项列表和路线图。
- **接口**：其他团队通过它来消费这个范围的一个 API、事件流或书面契约。团队之间通过接口交流的频率要远远高于通过会议。
- **优先级的唯一所有者**：一位设定团队优先级的领导者或产品负责人，使团队不会侍奉好几个主人。
- **一个适应度指标**：一个关于团队自身结果的度量（结账的转化率、退货的退款延迟），团队可以在不依赖其他人的情况下改变它。

结构上的关键做法是沿着业务能力而不是技术层次进行拆分。一个小的“数据库团队”或“前端团队”在每一个功能上仍然依赖于其他每一个团队。[康威定律](../康威定律/)预测你的架构将映射出这些团队边界，所以[逆康威策略](../逆康威策略/)建议把团队边界画在你希望架构边界所在的地方。

## 结构

```mermaid
flowchart LR
    subgraph Checkout["Checkout team (6)"]
        C[checkout-service]
    end
    subgraph Pricing["Pricing team (7)"]
        P[pricing-service]
        PR[promotions-service]
    end
    subgraph Catalog["Catalog team (5)"]
        CA[catalog-service]
    end
    C -- "GET /prices" --> P
    C -- "GET /products" --> CA
    PR -- "price-changed events" --> CA
```

每一个方框都是一个人数在上限之内的团队，并且每一个都完全拥有自己的服务。箭头是接口，而不是会议：结账团队通过一个 API 消费定价，只要它遵守契约，就可以按照自己的时间表发布。当两个团队之间的箭头变得繁重时（大量的调用、频繁的联合修改），这就是边界放错了地方的一个迹象。

## 示例

组织模式不是用代码实现的，但可以用代码来检查。许多公司都维护着一份服务目录（Backstage 以及类似的工具），记录着哪一个团队拥有哪一个组件。下面的 TypeScript 是一个在持续集成中运行的目录检查器。它会标出超过规模上限的团队、没有所有者或有多个所有者的服务，以及已经成为跨团队依赖中心的团队，这通常意味着一个边界放错了地方。

```typescript
interface Team {
  id: string;
  members: readonly string[];
  productOwner: string;
}

interface Service {
  name: string;
  owners: readonly string[];   // team ids
  dependsOn: readonly string[]; // service names
}

interface Finding {
  severity: "error" | "warning";
  subject: string;
  message: string;
}

interface CatalogPolicy {
  maxTeamSize: number;           // the two-pizza limit
  minTeamSize: number;           // below this, one absence stalls the team
  maxCrossTeamDependencies: number;
}

const pairwiseChannels = (size: number): number => (size * (size - 1)) / 2;

export function lintCatalog(
  teams: readonly Team[],
  services: readonly Service[],
  policy: CatalogPolicy,
): Finding[] {
  const findings: Finding[] = [];
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const ownerOf = new Map<string, string>();

  for (const team of teams) {
    const size = team.members.length;
    if (size > policy.maxTeamSize) {
      findings.push({
        severity: "error",
        subject: team.id,
        message: `${size} members (${pairwiseChannels(size)} channels); split along a business capability`,
      });
    } else if (size < policy.minTeamSize) {
      findings.push({ severity: "warning", subject: team.id, message: `only ${size} members; fragile to absence` });
    }
  }

  for (const service of services) {
    const known = service.owners.filter((id) => teamById.has(id));
    if (known.length === 0) {
      findings.push({ severity: "error", subject: service.name, message: "no owning team" });
    } else if (known.length > 1) {
      findings.push({
        severity: "error",
        subject: service.name,
        message: `shared by ${known.join(", ")}; shared ownership means nobody owns it`,
      });
    } else {
      ownerOf.set(service.name, known[0]!);
    }
  }

  const crossTeamEdges = new Map<string, Set<string>>();
  for (const service of services) {
    const from = ownerOf.get(service.name);
    if (!from) continue;
    for (const dep of service.dependsOn) {
      const to = ownerOf.get(dep);
      if (to && to !== from) {
        const set = crossTeamEdges.get(from) ?? new Set<string>();
        set.add(to);
        crossTeamEdges.set(from, set);
      }
    }
  }
  for (const [teamId, others] of crossTeamEdges) {
    if (others.size > policy.maxCrossTeamDependencies) {
      findings.push({
        severity: "warning",
        subject: teamId,
        message: `depends on ${others.size} other teams (${[...others].join(", ")}); review boundaries`,
      });
    }
  }
  return findings;
}
```

下面是它的使用方式，作为拥有目录代码仓库的流水线中的一个步骤：

```typescript
const teams: Team[] = [
  { id: "checkout", productOwner: "amara", members: ["amara", "li", "jo", "sam", "ravi", "eve"] },
  { id: "pricing", productOwner: "nico", members: ["nico", "ana", "tom", "kai", "mia", "ben", "zoe", "lee", "ida", "max", "ola"] },
  { id: "catalog", productOwner: "uma", members: ["uma", "raj", "ivy"] },
];

const services: Service[] = [
  { name: "checkout-service", owners: ["checkout"], dependsOn: ["pricing-service", "catalog-service", "tax-service"] },
  { name: "pricing-service", owners: ["pricing"], dependsOn: [] },
  { name: "promotions-service", owners: ["pricing", "catalog"], dependsOn: ["catalog-service"] },
  { name: "catalog-service", owners: ["catalog"], dependsOn: [] },
  { name: "tax-service", owners: [], dependsOn: [] },
];

const findings = lintCatalog(teams, services, { maxTeamSize: 9, minTeamSize: 4, maxCrossTeamDependencies: 3 });
for (const f of findings) console.log(`[${f.severity}] ${f.subject}: ${f.message}`);
// [error] pricing: 11 members (55 channels); split along a business capability
// [warning] catalog: only 3 members; fragile to absence
// [error] promotions-service: shared by pricing, catalog; shared ownership means nobody owns it
// [error] tax-service: no owning team
if (findings.some((f) => f.severity === "error")) throw new Error("catalog policy violated");
```

输出是一个对话的开端，而不是一份判决。一个 11 人的定价团队可能会拆分为“基础定价”和“促销”，这也解决了 `promotions-service` 的共享所有权问题。把规则放入代码中的意义在于，组织会在漂移发生的那一周就注意到它，而不是一年之后。

## 何时使用

- 一个团队已经增长到超过大约十个人，而会议、计划和代码评审已经明显变慢了。
- 你正在走向可以独立部署的服务，并需要每一个服务都恰好有一个负责的所有者。
- 产品可以拆分为因为不同原因而变化的业务能力（搜索、结账、退货、通知）。
- 你希望团队拥有结果（一个指标），而不是产出（一份工单列表）。
- 你正在扩展一个工程组织，并希望增长是通过增加团队而不是扩大现有的团队来实现的。

## 何时不使用

- 整个产品小到一个团队就足够了。把一家十个人的公司拆分为两个五个人的团队，只会增加一个边界，而什么也换不来。
- 工作还无法被划分，例如在一个领域模型每周都在变化的早期原型中。保持一个团队，直到稳定的接缝出现为止。
- 你打算缩小团队，却不给予它们所有权、发布权或运维权限。小而依赖他人的团队比一个大团队更糟糕，因为现在每一个功能都需要一次跨团队的谈判。
- 工作需要深厚而罕见的专业知识，无法分散到好几个小团队中。考虑使用一个[复杂子系统团队](../复杂子系统团队/)，而不是把这种专业知识强行塞进每一个团队。
- 你把团队规模当作一种控制人数或削减成本的手段。这个模式关乎的是流动，而把它当作一条预算规则来应用，会产生人手不足却承担全部范围的团队。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 沟通渠道很少；决定在对话中作出 | 更多的团队意味着更多需要设计、版本控制和维护的接口 |
| 每一个组件都有清晰的所有权和问责 | 跨越多个能力的工作需要跨团队的协调 |
| 团队可以按照自己的时间表发布 | 团队之间很可能出现重复（类似的工具、类似的代码） |
| 增长会增加团队，而不是拖慢现有的团队 | 小团队对缺勤和人员流动很敏感 |
| 团队的指标让它的影响变得可见 | 根据康威定律，糟糕的边界会把糟糕的架构固化下来 |

核心矛盾在于局部的速度与全局的连贯性之间。小而自主的团队在自己的边界之内行动迅速，而代价是在边界处付出的：集成工作、API 契约，以及一种持续的重复诱惑。当边界与业务实际变化的方式相匹配，使大多数工作都停留在一个团队之内时，这个模式就会带来回报。当大多数功能都跨越三个团队时，组织就是优化了每一个团队却拖慢了整体，而修复的方法是重新划定边界，而不是增加协调会议。

## 实现要点

- **规模是一个上限，而不是一个目标。** 五到七个人是一个舒适的范围。少于四个人，团队就无法消化缺勤；超过九个人，小团体就会自发地开始形成。
- **拥有运行，而不仅仅是构建。** 一个把代码扔过墙给运维的团队是不自主的。给每一个团队它自己的部署流水线、仪表盘和值班轮换。
- **一份待办事项列表，一位优先级所有者。** 如果两位产品经理都可以各自添加最高优先级的工作，那么这个团队实际上就是两个半团队。
- **按能力拆分，而不是按层次拆分。** 一个小的前端团队和一个小的后端团队，是两个在每一个功能上都必须进行协调的团队。优先使用[特性团队](../特性团队/)或[流对齐团队](../流对齐团队/)的边界。
- **观察依赖图。** 跟踪哪些团队阻塞了其他哪些团队。一个出现在每一条依赖链中的团队，要么是一个平台（让它成为一个带有自助式接口的[平台团队](../平台团队/)），要么是一个边界放错了地方的迹象。
- **让团队保持稳定。** 每个季度都在团队之间调动人员，会摧毁让小团队变得有效的共享上下文。把工作转移给团队，而不是把团队转移到工作上。
- **预计会有重复，并轻度地管理它。** 一定程度的重叠是自主的代价；共享的库和一条[黄金路径](../黄金路径/)能在不重新引入集中审批的情况下减少重复。

## 已知应用

- 亚马逊让这条规则流行开来。它的 AWS 白皮书“Introduction to DevOps on AWS”引用了 Jeff Bezos 的话：“我们努力创建的团队，规模不超过两个披萨所能喂饱的人数。”Brad Stone 关于这家公司的历史著作，以及两位亚马逊前高管所写的 *Working Backwards* 一书，描述了这条规则是如何发展起来的，以及它后来是如何向单线程领导者演进的。
- Scrum 指南建议 Scrum 团队的人数通常为 10 人或更少。
- *Team Topologies* 建议团队大约由五到九个人组成，其依据是关于群体规模的研究，例如[邓巴数](https://en.wikipedia.org/wiki/Dunbar%27s_number)。
- Spotify 的小队模型，由 Henrik Kniberg 和 Anders Ivarsson 在 2012 年进行了描述，使用了具有端到端责任的、小而自主的小队。

## 相关模式

- [跨职能团队](../跨职能团队/)：让一个小团队无需交接就能完成工作的技能组合。
- [特性团队](../特性团队/)：一种划定边界的方式，使一个小团队可以交付完整的客户功能。
- [流对齐团队](../流对齐团队/)：*Team Topologies* 对一个与业务变化流对齐的小团队的称呼。
- [康威定律](../康威定律/)：解释了为什么团队边界会变成系统边界。
- [逆康威策略](../逆康威策略/)：有意地塑造团队，以得到你想要的架构。
- [每团队一个服务](../每团队一个服务/)：微服务这一侧的每个组件一个所有者的版本。
- [微服务架构](../微服务架构/)：常常与小型自主团队相伴的架构风格。
- [为延期项目增加人手](../为延期项目增加人手/)：扩大团队而不是增加团队所招致的反模式。

## 参考文献与延伸阅读

- Martin Fowler，“Two Pizza Team”，martinfowler.com，2023 年。<https://martinfowler.com/bliki/TwoPizzaTeam.html>
- Amazon Web Services，“Introduction to DevOps on AWS”，AWS 白皮书，“Communication and collaboration”一节。<https://docs.aws.amazon.com/whitepapers/latest/introduction-devops-aws/communication-collaboration.html>
- Colin Bryar 和 Bill Carr，*Working Backwards: Insights, Stories, and Secrets from Inside Amazon*，St. Martin's Press，2021 年。
- Brad Stone，*The Everything Store: Jeff Bezos and the Age of Amazon*，Little, Brown and Company，2013 年。
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，纪念版，Addison-Wesley，1995 年。<https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- J. Richard Hackman，*Leading Teams: Setting the Stage for Great Performances*，Harvard Business School Press，2002 年。
- Ken Schwaber 和 Jeff Sutherland，*The Scrum Guide*，2020 年。<https://scrumguides.org/scrum-guide.html>
- Henrik Kniberg 和 Anders Ivarsson，“Scaling Agile @ Spotify with Tribes, Squads, Chapters and Guilds”，2012 年。
