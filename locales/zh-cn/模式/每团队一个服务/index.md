---
title: 每团队一个服务
slug: 每团队一个服务
category: microservices
kind: pattern
summary: 给每一个团队对一个服务（或一小组服务）的唯一所有权，这个服务实现一项业务能力，使团队可以在不与其他团队协调的情况下变更和部署它。
aliases:
  - 团队拥有的服务
  - 谁构建谁运行
  - Team-Owned Service
  - You Build It
  - You Run It
tags:
  - microservices
  - organization
  - team-topology
  - ownership
related:
  - 康威定律
  - 逆康威策略
  - 两个披萨团队
  - 按业务能力分解
  - 按子域分解
  - 消费者驱动契约
  - 微服务架构
  - 模块化单体
---
# 每团队一个服务

## 概要

每团队一个服务是指每一个服务都恰好由一个团队拥有，而每一个团队拥有一个与一项业务能力或子域对齐的服务（或者一小簇服务）。团队设计、构建、部署和运维它的服务，而其他团队只通过它的 API 与它交互。要点在于自主性：一个团队可以把一项变更从想法交付到生产环境，而无需等待任何其他人。

## 别名

团队拥有的服务（team-owned service）。“谁构建，谁运行”（you build it, you run it），这是 Werner Vogels 在 2006 年一次关于 Amazon 实践的访谈中使用的说法，概括了这个思想在运维方面的那一半。

## 意图

让服务边界与团队边界保持一致，使负责业务某一部分的团队控制着与之相关的所有代码和数据，而团队之间的协调通过稳定的 API 进行，而不是通过共享的代码和联合发布。

## 问题

一家支付公司有 80 位工程师在十二个服务上工作。所有权是模糊的。结账服务在上个季度有来自九个团队的提交。欺诈团队修改了一个共享的校验库，导致三个服务在生产环境中出了问题。当账本服务在凌晨 3 点发出告警时，来自平台团队的值班工程师从来没有读过它的代码。每一次发布都需要一次协调会议，因为没有人确定谁的变更在哪个服务中。

把单体拆分为服务本应让团队可以独立地前进。相反，团队仍然必须进行同步，因为这些服务并不特别地属于任何人。一个由五个团队编辑的微服务就是一个带有网络调用的单体。

## 背景与制约因素

- **团队自主性。** 当团队可以在无需其他团队许可的情况下变更、测试和部署时，它们前进得最快。
- **认知负荷。** 一个团队只能很好地理解和运维有限数量的软件。
- **[康威定律](../康威定律/)。** 系统结构往往会映射组织的沟通结构，无论你是否为此做了规划。
- **问责。** 必须有人为每一个服务的可靠性、安全和演进负责。
- **不均匀的工作。** 业务需求并不是均匀分布的；有些能力在这个季度需要三个团队的工作量，而在下个季度几乎什么都不需要。
- **跨边界的协作。** 跨越服务的功能仍然需要团队就 API 和时间安排达成一致。

## 解决方案

给每一个服务指定一个拥有者团队，并塑造服务，使每一个团队的所有权都关乎一个业务领域。一个团队通常拥有一个服务；它也可以拥有几个密切相关的服务，但一个服务永远不会有两个拥有者。

所有权意味着团队：

- 决定服务的内部设计、语言和数据存储；
- 持有对它的仓库和流水线的提交和部署权限；
- 在生产环境中运行服务，并为它值班；
- 发布服务的 API 并对它进行版本化，并为消费者保持它的向后兼容。

需要一项变更的其他团队提出请求，或者通过一个由拥有者审查的拉取请求进行贡献，就像你为一个开源项目做贡献那样。

参与者有：

- **团队**：一个长期存在的、跨职能的群体，小到足以轻松地沟通。[两个披萨团队](../两个披萨团队/)的经验法则设定了规模。
- **服务**：团队所拥有的可部署单元，由[按业务能力分解](../按业务能力分解/)或[按子域分解](../按子域分解/)划定。
- **API 契约**：其他团队使用这个服务的唯一受支持的方式；常常由[消费者驱动契约](../消费者驱动契约/)加以保护。
- **所有权记录**：一个服务目录条目，说明谁拥有什么，用于访问控制、告警路由和问题咨询。

它与相邻模式的区别：[康威定律](../康威定律/)是一个观察，即组织会产生形状与其自身相似的系统。[逆康威策略](../逆康威策略/)是一种通过重塑团队来获得你想要的架构的策略。两个披萨团队关乎的是团队规模。每团队一个服务则是把一个团队与它所控制的代码联系起来的具体所有权规则。

## 结构

```mermaid
flowchart LR
    subgraph T1[Checkout team]
        S1[Checkout service]
    end
    subgraph T2[Ledger team]
        S2[Ledger service]
    end
    subgraph T3[Fraud team]
        S3[Fraud scoring service]
        S3b[Fraud rules admin]
    end
    S1 -- API --> S2
    S1 -- API --> S3
    S3b -- events --> S3
```

每一个团队方框只包含它所拥有的服务，而每一个服务恰好位于一个方框中。箭头只通过已发布的 API 或事件跨越团队边界。欺诈团队拥有两个密切相关的服务；这没有问题，只要没有其他人拥有它们的一部分。

## 示例

所有权必须是机器可读的，才能保持真实。这个目录检查在持续集成中针对每一个服务的元数据文件运行。它强制执行单一所有权，限制一个团队拥有的数量，并从同一条记录中推导出告警路由和必需的审查者。

```typescript
export interface ServiceRecord {
  name: string;
  owner: string;            // exactly one team
  capability: string;
  tier: 1 | 2 | 3;          // 1 = customer-facing, paged 24x7
  repository: string;
}

export interface Team {
  name: string;
  members: readonly string[];
  onCallSchedule: string;
  maxServices: number;      // agreed cognitive-load budget
}

export class OwnershipCatalog {
  private readonly teams: Map<string, Team>;

  constructor(teams: readonly Team[], private readonly services: readonly ServiceRecord[]) {
    this.teams = new Map(teams.map((t) => [t.name, t]));
  }

  validate(): string[] {
    const problems: string[] = [];
    const seen = new Map<string, string>();

    for (const service of this.services) {
      const previous = seen.get(service.name);
      if (previous) problems.push(`${service.name} is claimed by both ${previous} and ${service.owner}`);
      seen.set(service.name, service.owner);

      const team = this.teams.get(service.owner);
      if (!team) problems.push(`${service.name} is owned by unknown team "${service.owner}"`);
      else if (team.members.length > 10) problems.push(`${team.name} has ${team.members.length} members; split the team`);
    }

    for (const team of this.teams.values()) {
      const owned = this.services.filter((s) => s.owner === team.name);
      if (owned.length > team.maxServices) {
        problems.push(`${team.name} owns ${owned.length} services, budget is ${team.maxServices}`);
      }
      const capabilities = new Set(owned.map((s) => s.capability));
      if (capabilities.size > 1) {
        problems.push(`${team.name} spans capabilities: ${[...capabilities].join(", ")}`);
      }
    }
    return problems;
  }

  ownerOf(serviceName: string): Team {
    const record = this.services.find((s) => s.name === serviceName);
    const team = record && this.teams.get(record.owner);
    if (!team) throw new Error(`no owner for ${serviceName}`);
    return team;
  }

  alertRoute(serviceName: string): { schedule: string; urgent: boolean } {
    const record = this.services.find((s) => s.name === serviceName);
    return { schedule: this.ownerOf(serviceName).onCallSchedule, urgent: record?.tier === 1 };
  }
}

// Usage in CI and in the alerting pipeline.
const catalog = new OwnershipCatalog(
  [
    { name: "checkout", members: ["ana", "bo", "chen", "dev", "eli"], onCallSchedule: "checkout-primary", maxServices: 2 },
    { name: "ledger", members: ["fay", "gus", "hana", "ivo"], onCallSchedule: "ledger-primary", maxServices: 2 },
    { name: "fraud", members: ["jo", "kai", "lena", "mo", "nia"], onCallSchedule: "fraud-primary", maxServices: 3 },
  ],
  [
    { name: "checkout-service", owner: "checkout", capability: "checkout", tier: 1, repository: "git@example.com:pay/checkout.git" },
    { name: "ledger-service", owner: "ledger", capability: "accounting", tier: 1, repository: "git@example.com:pay/ledger.git" },
    { name: "fraud-scoring", owner: "fraud", capability: "fraud", tier: 1, repository: "git@example.com:pay/fraud-scoring.git" },
    { name: "fraud-rules-admin", owner: "fraud", capability: "fraud", tier: 3, repository: "git@example.com:pay/fraud-rules.git" },
  ],
);

const problems = catalog.validate();
if (problems.length > 0) throw new Error(`Ownership check failed:\n${problems.join("\n")}`);

console.log(catalog.alertRoute("ledger-service")); // { schedule: "ledger-primary", urgent: true }
```

这个目录是刻意设计得很平淡的。一旦它存在了，同样的数据就会驱动仓库权限（只有拥有者团队才能合并）、一个 CODEOWNERS 文件、告警路由，以及“关于账本 API 我该问谁？”的答案。能力检查捕捉到了一种常见的漂移：一个团队因为有空闲的产能而悄悄地接手了一个不相关的服务，这会慢慢地稀释它的专注度。

## 何时使用

- 你有好几个团队（大约五个或更多）在一个产品上工作，并且相互拖慢了对方。
- 服务边界已经与能力或子域对齐，或者你即将划定它们。
- 你希望团队负责生产运维，而不是把服务交给一个单独的运维团队。
- 频繁的、独立的部署是一个目标，而联合发布火车是瓶颈。
- 如今，对事故和安全修复的问责并不清晰。

## 何时不使用

- 你只有一两个团队。一个带有模块所有权的[模块化单体](../模块化单体/)能以少得多的基础设施提供大部分的自主性。
- 工作主要是每个季度都会触及每一个服务的横切性举措。固定的所有权会造成排队；先重新审视边界。
- 团队太小或太初级，无法运行生产服务，并且没有平台团队来让这件事变得容易。
- 组织每隔几个月就在团队之间重新分配人员。所有权需要长期存在的团队才有意义。
- 你很想为每一位工程师创建一个服务来“给每个人所有权”。这会让服务的数量远远超出团队所能运维的范围。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 团队独立地变更和部署 | 跨越好几个服务的功能需要跨团队的规划 |
| 对可靠性、安全和路线图有着清晰的问责 | 繁忙的团队会成为依赖它们的每一个人的瓶颈 |
| 每一个团队中都会积累深厚的专业知识 | 知识孤岛：团队之外很少有人理解这个服务 |
| 更少的合并冲突和协调会议 | 团队之间的重复劳动（类似的工具、库、实践） |
| 团队边界和服务边界通过康威定律相互强化 | 重组会变得代价高昂，因为它们也会转移服务的所有权 |

核心矛盾在于自主性与工作流动之间。固定的所有权让每一个团队在它的边界之内快速前进，但业务需求并不尊重边界。当一项能力需要的工作超过了它的团队所能完成的程度时，其他团队要么等待，要么会忍不住去编辑一个它们并不拥有的服务。有意识地处理这个问题：一种内部开源的贡献模型，即由外部人员提交、由拥有者审查的变更，在保持单一所有权的同时，不会让拥有者成为一个硬性的瓶颈。如果一条边界持续地造成这种摩擦，那么分解就是错误的，而修复方法是移动边界，而不是放弃所有权。

## 实现要点

- **把所有权写下来。** 使用一个服务目录（Backstage 是一个常见的开源选择），并把它保存在版本控制中。
- **用工具强制执行它。** 仓库权限、CODEOWNERS 文件和部署流水线都应当从同一份所有权数据中读取。
- **为认知负荷做好预算。** 就一个团队能够很好地拥有多少个服务达成一致。Skelton 和 Pais 的 Team Topologies 把认知负荷当作首要的规模约束。
- **投资于一个平台。** 只有当部署、可观测性和值班工具都是自助式的时候，团队才能运行它们自己的服务。一个平台团队让每团队一个服务变得负担得起。
- **用契约保护 API。** 消费者驱动的契约测试让拥有者可以自由地改变内部实现，同时在发布之前捕捉到破坏性的 API 变更。
- **为孤儿服务做好规划。** 当一个团队被解散时，显式地重新分配它的服务。生产环境中一个没有拥有者的服务就是一个等待发生的事故。

## 已知应用

- Amazon 的两个披萨团队端到端地拥有服务；Werner Vogels 在 2006 年与 Jim Gray 的一次 ACM Queue 访谈中描述了“谁构建，谁运行”的实践。
- Spotify 被广泛讨论的小队模型给了每一个小队对产品某些部分的长期所有权，而 Spotify 创建了它的开发者门户 Backstage，部分原因就是为了记录和展示这种所有权。
- Chris Richardson 的 microservices.io 目录把每团队一个服务列为一个模式，与那些产生供团队拥有的服务的分解模式并列。

## 相关模式

- [康威定律](../康威定律/)：这个模式顺应而不是对抗的那种力量。
- [逆康威策略](../逆康威策略/)：重塑团队以产生一个期望的架构；每团队一个服务常常是其结果。
- [两个披萨团队](../两个披萨团队/)：设定拥有每一个服务的团队的规模。
- [按业务能力分解](../按业务能力分解/)和[按子域分解](../按子域分解/)：产生团队所拥有的服务边界。
- [消费者驱动契约](../消费者驱动契约/)：在没有协调会议的情况下让跨团队的 API 保持稳定。
- [微服务架构](../微服务架构/)：这种所有权模型所支持的架构风格。
- [模块化单体](../模块化单体/)：在一个可部署单元之内应用同样的团队到模块的所有权。

## 参考文献与延伸阅读

- Chris Richardson，“Pattern: Service per team”，microservices.io。<https://microservices.io/patterns/decomposition/service-per-team.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 1 章。<https://www.manning.com/books/microservices-patterns>
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- Melvin E. Conway，“How Do Committees Invent?”，*Datamation*，1968 年 4 月。
- Martin Fowler，“Conway's Law”，martinfowler.com。<https://martinfowler.com/bliki/ConwaysLaw.html>
- Martin Fowler，“Two Pizza Team”，martinfowler.com。<https://martinfowler.com/bliki/TwoPizzaTeam.html>
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservices.html>
- Jim Gray，“A Conversation with Werner Vogels”，*ACM Queue*，第 4 卷第 4 期，2006 年。
- Thoughtworks 技术雷达，“Inverse Conway Maneuver”。<https://www.thoughtworks.com/radar/techniques/inverse-conway-maneuver>
- Wikipedia，“Conway's law”。<https://en.wikipedia.org/wiki/Conway%27s_law>
