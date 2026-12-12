---
title: 平台团队
slug: 平台团队
category: organizational
kind: pattern
summary: 一个把内部平台当作产品来构建和运行的团队，它提供自助式的能力，让流对齐团队无需深厚的基础设施专业知识就能完成交付。
aliases:
  - 内部平台团队
  - 平台工程团队
  - Internal Platform Team
  - Platform Engineering Team
tags:
  - organization
  - team-topology
  - platform-engineering
  - developer-experience
related:
  - 流对齐团队
  - 赋能团队
  - 复杂子系统团队
  - 黄金路径
  - 微服务底座
  - 内部平台效应
  - 开发者体验调查
  - 自产自用
---
# 平台团队

## 概要

平台团队提供其他团队通过自助式接口来消费的内部服务（部署、运行时、数据存储、可观测性、身份）。它把这些服务当作一个产品来对待，而流对齐团队就是它的客户。它的目的是减轻流对齐团队的认知负荷，使它们可以把时间花在自己的业务流上。

## 别名

内部平台团队（internal platform team）或平台工程团队（platform engineering team）。它所构建的产品常常被称为[内部开发者平台](https://en.wikipedia.org/wiki/Internal_developer_platform)。更广泛的学科是[平台工程](https://en.wikipedia.org/wiki/Platform_engineering)。

## 意图

通过提供可靠的、文档完善的、自助式的能力，从流对齐团队那里移除无差别的技术工作，使每一个流对齐团队把自己的工作推进到生产环境时需要更少的专业知识和更少的交接。

## 问题

一家旅行预订公司有十二个产品团队。每一个团队都在云中运行自己的服务。每一个团队都编写了自己的部署脚本、自己的数据库 Terraform 模块、自己的日志设置，以及自己处理密钥的方式。其中三个团队使用不同的指标工具。当一份安全公告要求每一个服务都轮换凭据并修补一个基础镜像时，这件事花了两个月，因为十二个团队都必须各自了解这个问题，找到自己那一份问题副本，并用自己的方式修复它。

新的工程师在他们的第一个月里学习的是团队的基础设施，而不是预订领域。每一个团队中的资深工程师都被拉进了基础设施工作中。这些团队名义上是自主的，但这种自主是昂贵的：针对同样的、不能带来差异化的问题，有十二个略有不同的解决方案。

相反的失败也很常见。公司创建了一个拥有所有云资源的“基础设施团队”。产品团队现在要为一个数据库提交工单，并等待两个星期。基础设施团队被请求压得喘不过气来，自己制定优先级，并构建没有人要求的工具。团队开始绕过它。那是一个集中式的运维队列，而不是一个平台。

## 背景与制约因素

- **基础设施是必要的，也是无差别的。** 每一个团队都需要部署、监控和数据存储，但没有一个团队是通过这些东西来赢得客户的。
- **认知负荷限制了流对齐团队。** 一个团队必须掌握的每一个额外的工具，都会占用它在业务领域上的注意力。
- **工单会产生队列。** 基于工单的资源供应会重新引入那些创建流对齐团队本来要消除的交接。
- **一致性是有价值的。** 在安全、可观测性和合规方面的共享默认设置，会让整个资产更安全，也更容易运维。
- **过多的一致性会扼杀活力。** 一个不适合某个团队需求的强制性平台，会迫使人们绕道而行，或者阻碍正当的选择。
- **平台往往会不断膨胀。** 如果没有产品方面的纪律，一个平台会积累起没有人使用的功能，并变成一个负担。

## 解决方案

创建一个团队，它的产品就是平台，它的客户就是内部的团队。

- **以自助的方式提供能力。** 团队应当能够通过一个 API、一个命令行工具、一个门户网站或一个配置文件来创建一个服务、一个数据库或一个仪表盘，而无需提交工单。*Team Topologies* 对这种交互的术语是 X 即服务（X-as-a-Service）。
- **把它当作一个产品来运营。** 拥有一位产品经理或产品负责人、一份路线图、针对消费团队的用户研究、文档、发布说明，以及针对平台本身的服务等级目标。
- **从最薄的可行平台开始。** *Team Topologies* 强调能够切实地让团队加速的最小能力集合。有时，那只是一个描述一组标准云服务的维基页面。只有在需求明确的时候才构建更多。
- **让铺好的道路具有吸引力，而不是强制性的。** 一条明显比其他选择更容易的[黄金路径](../黄金路径/)，会凭借它自身的优点赢得采用。
- **组合，而不是重新发明。** 把云服务和开源工具包装在一个一致的接口之后，而不是从零开始构建它们。这能让你远离[内部平台效应](../内部平台效应/)。

参与者有：

- **平台团队**：构建、运行并演进平台。
- **平台**：一组经过精心挑选的、带有清晰接口和文档的自助式能力。
- **流对齐团队**：平台的客户，它们把能力当作服务来消费。
- **底层提供方**：平台所组合的云服务、开源工具以及其他内部团队。

## 结构

```mermaid
flowchart TB
    subgraph Consumers
        S1[Booking team]
        S2[Search team]
        S3[Payments team]
    end
    subgraph Platform[Internal platform]
        API[Self-service API, CLI, portal]
        D[Deployment]
        DB[Managed databases]
        O[Observability]
        SEC[Secrets and identity]
    end
    PT[Platform team] -- builds and runs --> Platform
    S1 -- X-as-a-Service --> API
    S2 -- X-as-a-Service --> API
    S3 -- X-as-a-Service --> API
    API --> D
    API --> DB
    API --> O
    API --> SEC
    D --> C[(Cloud provider)]
    DB --> C
```

流对齐团队通过一个单一的自助式界面与平台进行交互。对于例行的工作，它们不会与平台团队交谈。在这个界面之后，平台组合了云提供商的服务和工具。平台团队与它的客户讨论的是路线图，而不是单独的请求。

## 示例

自助服务常常看起来就像一个团队提交到自己代码仓库中的一份有类型的规格。平台团队拥有模式、验证，以及把规格转化为基础设施的控制器。这段 TypeScript 是平台的库，作为一个内部包发布。它验证一份服务定义，应用安全的默认设置，并把它提交给平台的资源供应 API。

```typescript
// @acme/platform: owned by the platform team.
export type Tier = "critical" | "standard" | "experimental";

export interface ServiceSpec {
  name: string;
  owner: string; // owning team, used for routing alerts
  tier: Tier;
  runtime: { image: string; port: number; minReplicas?: number; maxReplicas?: number };
  database?: { engine: "postgres"; sizeGb: number };
  slo?: { availability: number; p99LatencyMs: number };
}

export interface ResolvedSpec extends Required<Omit<ServiceSpec, "database" | "slo">> {
  database?: ServiceSpec["database"] & { backups: "daily" | "hourly"; encrypted: true };
  slo: NonNullable<ServiceSpec["slo"]>;
  runtime: Required<ServiceSpec["runtime"]>;
}

export class SpecError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid service spec:\n- ${problems.join("\n- ")}`);
    this.name = "SpecError";
  }
}

const TIER_DEFAULTS: Record<Tier, { minReplicas: number; availability: number; backups: "daily" | "hourly" }> = {
  critical: { minReplicas: 3, availability: 0.999, backups: "hourly" },
  standard: { minReplicas: 2, availability: 0.995, backups: "daily" },
  experimental: { minReplicas: 1, availability: 0.99, backups: "daily" },
};

export function defineService(spec: ServiceSpec): ResolvedSpec {
  const problems: string[] = [];
  if (!/^[a-z][a-z0-9-]{2,39}$/.test(spec.name)) problems.push("name must be 3-40 lowercase letters, digits, or hyphens");
  if (!spec.owner) problems.push("owner is required so alerts reach a team");
  if (!spec.runtime.image.includes("@sha256:")) problems.push("runtime.image must be pinned by digest");
  if (spec.database && spec.database.sizeGb > 500) problems.push("databases over 500 GB need a capacity review");
  if (problems.length > 0) throw new SpecError(problems);

  const defaults = TIER_DEFAULTS[spec.tier];
  const minReplicas = spec.runtime.minReplicas ?? defaults.minReplicas;
  return {
    name: spec.name,
    owner: spec.owner,
    tier: spec.tier,
    runtime: { ...spec.runtime, minReplicas, maxReplicas: spec.runtime.maxReplicas ?? minReplicas * 4 },
    database: spec.database && { ...spec.database, backups: defaults.backups, encrypted: true },
    slo: spec.slo ?? { availability: defaults.availability, p99LatencyMs: 500 },
  };
}

export async function deploy(spec: ResolvedSpec, token: string): Promise<{ url: string; dashboard: string }> {
  const response = await fetch("https://platform.internal.example.com/v1/services", {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(spec),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Platform rejected ${spec.name}: HTTP ${response.status}`);
  return (await response.json()) as { url: string; dashboard: string };
}
```

一个流对齐团队在自己的代码仓库中用几行代码来使用它。它的 CI 流水线在每一次合并到主分支时运行这个文件：

```typescript
// booking-service/platform.ts: owned by the booking team.
import { defineService, deploy } from "@acme/platform";

const spec = defineService({
  name: "booking-api",
  owner: "team-booking",
  tier: "critical",
  runtime: { image: "registry.example.com/booking-api@sha256:4f9c2e7a1b", port: 8080 },
  database: { engine: "postgres", sizeGb: 50 },
});

const token = process.env.PLATFORM_TOKEN;
if (!token) throw new Error("PLATFORM_TOKEN is not set");

const { url, dashboard } = await deploy(spec, token);
console.log(`booking-api deployed at ${url}; metrics at ${dashboard}`);
```

预订团队从来没有编写过一个 Terraform 模块，没有选择过一个备份计划，也没有配置过一个仪表盘。它得到了每小时一次的备份和三个副本，因为它声明了自己是关键的。当下一份安全公告到来时，平台团队只需修改一次默认设置和控制器，每一个服务就都会获得这个变化。预订团队的认知负荷下降了，而且没有任何人提交工单。

## 何时使用

- 好几个流对齐团队各自分别地、不一致地解决同样的基础设施问题。
- 流对齐团队把很大一部分时间花在了基础设施上，而不是它们的业务流上。
- 资源供应目前是通过拖慢交付的工单和队列来进行的。
- 你需要在许多服务之间保持一致的安全、合规或可观测性，并希望默认地提供它，而不是通过审计来实现。
- 组织足够大，可以为一个以其他团队为客户的团队提供资金，通常是在有了好几个流对齐团队之后。

## 何时不使用

- 你只有一两个产品团队。一份列出所选云服务的共享文档，或者一个小型的[微服务底座](../微服务底座/)库，就是一个更薄、更便宜的平台。
- 你打算通过给一个现有的、会继续通过工单工作的运维团队改名来组建平台团队。那是一次品牌重塑，而不是一个平台。
- 没有人能够担任平台的产品负责人。没有产品思维，平台就会长出没有人使用的功能。
- 你希望无论是否合适，都为所有团队强制规定一种工作方式。这会滋生绕道而行和怨恨。
- 这项能力是被一两条流所使用的专业知识，例如一个推荐模型。那适合一个[复杂子系统团队](../复杂子系统团队/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 减轻了流对齐团队的认知负荷 | 需要对一个不交付客户功能的团队进行持续的投入 |
| 通过自助服务消除了工单队列 | 一个糟糕的平台会变成每一个团队都依赖的瓶颈 |
| 默认提供一致的安全、合规和可观测性 | 抽象可能会隐藏团队偶尔需要的细节 |
| 一次性地修复横切问题，而不是在每一个团队中分别修复 | 有构建一个拙劣地重新发明云服务的内部平台的风险 |
| 通过标准的路径让新人上手更快 | 有特殊需求的团队可能会感到受限 |

核心矛盾在于标准化与自主性之间。当一个平台的标准路径方便到团队会主动选择它，同时在团队有真正的理由时仍然允许它们离开这条路径，这个平台就成功了。依赖于强制命令而不是实用性的平台，往往会偏离它们的客户所需要的东西。度量采用率、满意度，以及一个团队把一个新服务推进到生产环境所需的时间，并让这些数字驱动路线图。

## 实现要点

- **与你的客户交谈。** 定期与消费团队进行访谈和一次[开发者体验调查](../开发者体验调查/)。根据他们的痛点而不是技术兴趣来排定优先级。
- **使用你自己的平台。** [自产自用](../自产自用/)是发现一项能力很别扭的最快方式。
- **把文档当作产品的一部分。** 一项没有人能找到或理解的能力并不能减轻认知负荷。
- **公布服务等级。** 平台是一切东西的依赖。像任何生产服务一样，给它服务等级目标、状态页面和一个值班轮换。
- **短暂地协作，然后提供服务。** 在构建一项新能力时，在一段有限的时间里与一两个流对齐团队密切合作（协作模式），然后在接口稳定之后切换到 X 即服务。
- **优先使用组合。** 包装托管服务和成熟的工具，而不是编写你自己的调度器、数据库或 CI 引擎。
- **与赋能团队区分开来。** 平台团队构建一个团队持续使用的产品。一个[赋能团队](../赋能团队/)则在其他团队中培养技能，然后离开。有些组织两者都有，专注于同一种技术。
- **平台可以是分层的。** 一个大型的平台本身可能由好几个团队构建，其中一些与平台能力流对齐，并消费一个更低层次的平台。

## 已知应用

- *Team Topologies*（2019 年）把平台团队定义为四种基本团队类型之一，与流对齐团队、赋能团队和复杂子系统团队并列。
- Evan Bottcher 于 2018 年在 martinfowler.com 上发表的文章“What I Talk About When I Talk About Platforms”，把平台描述为被组织成一个有吸引力的内部产品的自助式 API、工具、服务、知识和支持。
- 云原生计算基金会（CNCF）的 TAG App Delivery 发布了一份 Platforms 白皮书，描述了用于云原生计算的内部平台的能力和属性。
- 由 Spotify 开源、现在是一个 CNCF 项目的 Backstage，常常被用作内部开发者平台的门户网站。

## 相关模式

- [流对齐团队](../流对齐团队/)：平台团队的客户。
- [赋能团队](../赋能团队/)：通过指导而不是提供一个产品，在其他团队中培养能力。
- [复杂子系统团队](../复杂子系统团队/)：拥有专业组件，而不是通用的基础设施。
- [黄金路径](../黄金路径/)：穿过平台的、受支持的推荐路线。
- [微服务底座](../微服务底座/)：一个可以成为平台最早的产品之一的共享库。
- [内部平台效应](../内部平台效应/)：重新构建底层系统而不是组合它们的反模式。
- [开发者体验调查](../开发者体验调查/)：一种倾听平台客户声音的方式。
- [自产自用](../自产自用/)：自己使用平台，以发现它的粗糙之处。

## 参考文献与延伸阅读

- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- Evan Bottcher，“What I Talk About When I Talk About Platforms”，martinfowler.com，2018 年。<https://martinfowler.com/articles/talk-about-platforms.html>
- CNCF TAG App Delivery，“Platforms White Paper”。<https://tag-app-delivery.cncf.io/whitepapers/platforms/>
- Martin Fowler，“Team Topologies”，martinfowler.com，2023 年。<https://martinfowler.com/bliki/TeamTopologies.html>
- Team Topologies，“Key Concepts”。<https://teamtopologies.com/key-concepts>
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。<https://itrevolution.com/product/accelerate/>
- Wikipedia，“Platform engineering”。<https://en.wikipedia.org/wiki/Platform_engineering>
- Wikipedia，“Internal developer platform”。<https://en.wikipedia.org/wiki/Internal_developer_platform>
