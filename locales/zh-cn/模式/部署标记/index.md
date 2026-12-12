---
title: 部署标记
slug: 部署标记
category: cloud
kind: pattern
summary: 部署你整个应用程序技术栈的许多个独立的、完全相同的副本，每一个服务于租户或流量的一个子集，并把每一个请求路由到它的标记。
aliases:
  - 部署标记单元
  - 规模单元
  - 服务单元
  - Deployment Stamp
  - Scale Unit
  - Service Unit
tags:
  - scalability
  - multitenancy
  - fault-isolation
  - deployment
related:
  - 基于单元的架构
  - 地理节点
  - 分片
  - 多租户
  - 舱壁
  - 基础设施即代码
  - 金丝雀发布
  - 网关路由
---
# 部署标记

## 概要

一个部署标记是你的应用程序的一个完整的、自包含的副本：计算、数据存储、队列和缓存，都从同一个模板部署出来。你不是让一个巨大的部署不断增长，而是添加更多的标记，把每一个租户（或每一片流量）分配给其中一个标记，并在前面放置一个轻量的路由层，把每一个请求发送到正确的标记。标记是扩展的单元、部署的单元，也是大多数失败的边界。

## 别名

部署标记单元（Deployment stamp）、规模单元（scale unit）、服务单元（service unit）。有些供应商把他们的标记称为“单元”（cell）。与之相关但更侧重于隔离的风格被单独描述为[基于单元的架构](../基于单元的架构/)。

## 意图

通过重复一个已知良好的基础设施单元而不是拉伸一个单元，让一个多租户系统扩展到超出单个部署的限制，把失败和糟糕的发布遏制在一部分客户之内，并满足数据驻留或专用容量的要求。

## 问题

一家软件即服务公司向诊所销售一款排班产品。它从一个区域中的一个部署开始：一个 Web 层、一个 API 层、一个关系型数据库、一个缓存和一个队列。五年和四千家诊所之后，好几件事情同时出了问题。

数据库已经是提供商所销售的最大实例规格，而月末报表仍然会让它饱和。系统所依赖的一些云服务有着每账户或每资源的限制（连接数、吞吐量单位、存储账户），而团队不断地撞上这些限制。德国的一个医院集团要求它的数据留在欧盟之内；加拿大的一个省份要求在加拿大也同样如此。一位大客户希望在它的合同中有专用的容量。而去年春天，一个带有缺陷的迁移脚本把一张核心表锁住了四十分钟，让每一家诊所同时下线。

把单个部署做得更大已经不再是一个选项，而让它变得更有韧性也解决不了数据驻留或专用容量的问题。团队需要一种方式来让每一样东西都不止一份，而不必为每一种情况设计一个不同的系统。

## 背景与制约因素

- **硬性的扩展限制。** 每一个数据库、账户和托管服务都有纵向扩展无法逾越的上限。
- **爆炸半径。** 在单个部署中，一次糟糕的发布、一个毒租户或一个被耗尽的资源会影响到所有人。
- **数据驻留与合规。** 有些租户的数据必须留在一个特定的地理区域，或者在专用的基础设施上。
- **吵闹的租户。** 少数几个大客户可能会让许多小客户的服务降级。
- **运维的可重复性。** 每一个副本都必须完全相同，否则团队最终会运行着许多雪花服务器。
- **跨租户的功能。** 一旦租户位于不同的地方，任何跨越租户的东西（全局搜索、分析、计费）都会变得更困难。
- **最小单元的代价。** 每一个标记都带有固定成本，所以非常小的标记会浪费钱。

## 解决方案

把完整的技术栈定义为一个模板，通常使用[基础设施即代码](../基础设施即代码/)，并反复部署它。每一次部署都是一个有着已知容量的标记，例如“最多 500 家诊所或每秒 2,000 个请求”。保存一个**租户目录**，记录哪个标记托管着哪个租户。在前面放置一个**全局路由层**，为每一个请求查找租户，并把请求转发到那个标记。当标记接近容量时，部署一个新的标记，并把新的租户放在那里。对于数据驻留，在要求的区域中部署标记；对于专用容量，给一个租户它自己的标记。

参与者有：

- **标记**：应用程序及其数据存储的一个完整副本，位于一个区域之中，按照一个规定的容量来确定规模。标记在请求路径上不会相互调用。
- **标记模板**：每一个标记都由之创建的基础设施和应用程序定义。所有的标记都运行同一个版本，或者在一次推出期间最多相差一个发布。
- **租户目录**：一个小的、高可用的存储，把租户标识符映射到标记，外加每一个标记的区域、容量和状态。
- **全局路由器**：一个边缘组件（一个全局负载均衡器、一个 API 网关或者 DNS），它解析出租户并转发到标记。参见[网关路由](../网关路由/)。
- **控制平面**：创建标记、分配租户、在标记之间移动租户，并逐个标记推出发布的流程。

把它与目录中的相邻模式进行比较。[分片](../分片/)只对数据进行分区；计算是共享的。一个标记对所有东西进行分区。一个[地理节点](../地理节点/)也部署完整的副本，但每一个地理节点都可以针对全局复制的数据服务于任何用户，而一个租户只存在于恰好一个标记之中。[基于单元的架构](../基于单元的架构/)使用同样的结构，但更加强调故障隔离以及一个被有意做得最小化的路由器；在实践中，一个构建良好的标记设计就是一个单元设计。

## 结构

```mermaid
flowchart TB
    U["Clients"] --> R["Global router"]
    R --> CAT[("Tenant catalog")]
    R --> S1
    R --> S2
    R --> S3
    subgraph S1["Stamp 1 (US East)"]
        A1["API"] --> D1[("Database")]
        A1 --> Q1["Queue"]
    end
    subgraph S2["Stamp 2 (US East)"]
        A2["API"] --> D2[("Database")]
        A2 --> Q2["Queue"]
    end
    subgraph S3["Stamp 3 (EU West, residency)"]
        A3["API"] --> D3[("Database")]
        A3 --> Q3["Queue"]
    end
    CP["Control plane"] -.->|deploy, assign, migrate| S1
    CP -.-> S2
    CP -.-> S3
    CP -.-> CAT
```

一个请求到达全局路由器，路由器识别出租户（从主机名、一个令牌声明或一个路径段），在目录中查找它的标记（通常通过一个缓存），并转发请求。在标记之内，所有东西都是本地的：API、数据库和队列只属于那个标记。控制平面位于请求路径之外。如果标记 2 失败了，标记 1 和标记 3 上的租户不会察觉到。

## 示例

应用程序一侧有三项工作：放置新的租户、路由请求，以及分批次地在各个标记中推出发布。基础设施的创建本身会存在于由控制平面调用的模板（Bicep、Terraform、CloudFormation 或类似的工具）之中。

```typescript
type Region = "us-east" | "eu-west" | "ca-central";

interface Stamp {
  id: string;
  region: Region;
  baseUrl: string;
  capacityTenants: number;
  assignedTenants: number;
  status: "provisioning" | "active" | "draining" | "unhealthy";
  dedicatedTo?: string; // tenant id for dedicated stamps
  version: string;
}

interface TenantPlacement {
  tenantId: string;
  stampId: string;
}

interface TenantCatalog {
  stamps(): Promise<Stamp[]>;
  placementOf(tenantId: string): Promise<TenantPlacement | undefined>;
  assign(tenantId: string, stampId: string): Promise<void>; // must be atomic with the capacity count
}

class NoCapacityError extends Error {
  constructor(region: Region) {
    super(`No active stamp with capacity in ${region}; provision a new stamp`);
    this.name = "NoCapacityError";
  }
}

class StampPlacementService {
  constructor(private readonly catalog: TenantCatalog, private readonly targetFill = 0.8) {}

  async placeTenant(tenantId: string, residency: Region, dedicated = false): Promise<Stamp> {
    const existing = await this.catalog.placementOf(tenantId);
    if (existing) return this.stampById(existing.stampId);

    const stamps = await this.catalog.stamps();
    const candidates = stamps
      .filter((s) => s.status === "active" && s.region === residency)
      .filter((s) => (dedicated ? s.dedicatedTo === tenantId : s.dedicatedTo === undefined))
      .filter((s) => s.assignedTenants < s.capacityTenants * this.targetFill)
      // Fill the emptiest stamp first to spread risk and load.
      .sort((a, b) => a.assignedTenants / a.capacityTenants - b.assignedTenants / b.capacityTenants);

    const chosen = candidates[0];
    if (!chosen) throw new NoCapacityError(residency);
    await this.catalog.assign(tenantId, chosen.id);
    return chosen;
  }

  private async stampById(id: string): Promise<Stamp> {
    const stamp = (await this.catalog.stamps()).find((s) => s.id === id);
    if (!stamp) throw new Error(`Unknown stamp ${id}`);
    return stamp;
  }
}
```

路由器在每一个请求上解析一次租户，并缓存放置信息，因为目录绝不能变成一个瓶颈或单点故障。

```typescript
class StampRouter {
  private readonly cache = new Map<string, { stamp: Stamp; expiresAt: number }>();

  constructor(private readonly catalog: TenantCatalog, private readonly ttlMs = 60_000) {}

  async resolve(tenantId: string): Promise<Stamp> {
    const hit = this.cache.get(tenantId);
    if (hit && hit.expiresAt > Date.now()) return hit.stamp;

    const placement = await this.catalog.placementOf(tenantId);
    if (!placement) throw new Error(`Tenant ${tenantId} is not provisioned`);
    const stamp = (await this.catalog.stamps()).find((s) => s.id === placement.stampId);
    if (!stamp) throw new Error(`Tenant ${tenantId} points at missing stamp ${placement.stampId}`);

    this.cache.set(tenantId, { stamp, expiresAt: Date.now() + this.ttlMs });
    return stamp;
  }

  async forward(request: Request): Promise<Response> {
    const tenantId = new URL(request.url).hostname.split(".")[0]; // acme.clinicbook.example
    const stamp = await this.resolve(tenantId);
    if (stamp.status === "unhealthy") {
      return new Response("Service temporarily unavailable", { status: 503, headers: { "retry-after": "30" } });
    }
    const target = new URL(new URL(request.url).pathname + new URL(request.url).search, stamp.baseUrl);
    return fetch(target, {
      method: request.method,
      headers: request.headers,
      body: request.body,
      // Required by Node's fetch when streaming a request body.
      duplex: "half",
    } as RequestInit);
  }
}
```

发布逐个标记地推出。一个金丝雀标记最先得到新版本，然后是逐渐增大的批次，每两个批次之间有一道健康关卡。

```typescript
async function rollOut(
  version: string,
  stamps: Stamp[],
  deploy: (stamp: Stamp, version: string) => Promise<void>,
  healthy: (stamp: Stamp) => Promise<boolean>,
): Promise<void> {
  const ordered = [...stamps].sort((a, b) => a.assignedTenants - b.assignedTenants); // smallest first
  const waves = [ordered.slice(0, 1), ordered.slice(1, 3), ordered.slice(3)];

  for (const [index, wave] of waves.entries()) {
    if (wave.length === 0) continue;
    await Promise.all(wave.map((s) => deploy(s, version)));
    await new Promise((r) => setTimeout(r, 15 * 60_000)); // bake time
    const results = await Promise.all(wave.map(healthy));
    if (results.includes(false)) {
      throw new Error(`Wave ${index + 1} unhealthy on ${version}; halting rollout`);
    }
  }
}
```

一次像问题陈述中那样的糟糕迁移，现在会在第一个、最小的标记处停下来，影响的可能只是几十家诊所，而不是四千家。

## 何时使用

- 你已经撞上了，或者很快就会撞上，单个部署或者它所依赖的托管服务的扩展限制。
- 你服务于许多租户，并希望限制失败、吵闹的租户和糟糕的发布的爆炸半径。
- 有些租户按照合同需要在特定区域中的数据驻留或者专用的基础设施。
- 租户的工作负载大体上是相互独立的，所以很少有请求需要来自不止一个租户的数据。
- 你可以把完整的技术栈定义为代码，并可重复地部署它。
- 你希望把渐进的、逐个标记的推出作为一种发布安全机制。

## 何时不使用

- 一个部署可以轻松地处理你的负载，并且很可能在好几年之内都是如此。标记会让固定成本和运维工作成倍增加。
- 用户经常需要实时地跨租户获取数据，例如一个任何用户都可以与任何其他用户交互的社交网络。转而考虑一个[地理节点](../地理节点/)或者数据层面的[分片](../分片/)。
- 你的基础设施仍然是手工构建的。没有自动化的标记会变成不断漂移的雪花服务器。
- 唯一的问题是一个太大的数据库。先对数据进行分区；一个完整的标记可能超出了你的需要。
- 你负担不起一个标记的最小规模，例如因为每一个标记都需要一个昂贵的专用数据库集群，而你的租户却很少。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通过添加标记实现近乎线性的扩展 | 每个标记都有固定成本；小的标记效率低下 |
| 失败和糟糕的发布被遏制在一个标记之内 | 跨租户的查询、报表和搜索需要单独的管道 |
| 天然适合数据驻留和专用租户 | 租户目录和路由器是关键的全局组件 |
| 按标记进行安全的、渐进的推出 | 在标记之间移动一个租户是一个困难的数据迁移问题 |
| 吵闹的租户只会影响它们在同一标记中的邻居 | 更多需要监控、打补丁并保持版本同步的部署 |
| 每一个标记都保持在经过测试的、已知的限制之内 | 每个标记的容量规划和重新平衡需要持续的投入 |

核心矛盾在于隔离与全局一致性之间。每一项让标记变得有吸引力的属性（独立性、遏制、局部性），都会让任何跨越租户的东西变得更困难：全局的管理视图、跨租户的分析、属于好几个租户的用户账户，以及租户的迁移。及早决定哪些功能是真正全局的，把它们构建为由所有标记馈送的单独的、异步的服务，并让请求路径严格地保持在一个标记之内。

## 实现要点

- **让路由器保持轻量和静态。** 全局路由器应当只进行查找和转发。缓存放置信息，并把它设计为在目录不可用时能依靠它的缓存继续工作，秉持[静态稳定性](../静态稳定性/)的精神。
- **按经过测试的限制来确定标记的规模。** 对一个标记进行负载测试以找到它真实的上限，然后把它的容量设定在远低于那个上限的位置。在达到一个目标填充率（例如 80%）时停止放置租户。
- **从第一天起就规划租户的迁移。** 大租户会增长。在你需要它之前就构建一条迁移路径（复制数据、双写或冻结、切换目录条目、排空）。
- **版本偏差是正常的。** 在一次推出期间，各个标记运行着不同的版本。共享的契约（目录模式、路由器协议、发送给全局服务的事件）必须在相邻的版本之间都能工作。
- **用标记 ID 为所有遥测数据打上标签。** 仪表板和告警应当显示每个标记的健康状况，使一个糟糕的标记是可见的，而不会被平均掉。
- **把标记用作推出环。** 通过先部署到一个内部的或低风险的标记，与[金丝雀发布](../金丝雀发布/)结合起来。
- **不要让标记同步地相互调用。** 请求路径上的任何跨标记调用都会重新引入你试图消除的共同命运。

## 已知应用

- Microsoft 在 Azure 架构中心中记录了部署标记模式，而它的多租户指南把标记作为 SaaS 产品的一种主要扩展方法。
- Microsoft 的 Azure 关键任务指南把区域性的、可以独立部署的“标记”作为它的核心韧性构建块。
- Slack 描述了把它最关键的面向用户的服务迁移到一个围绕可用区组织的单元化架构上，以限制可用区失败的影响。
- AWS 把基于单元的架构记录为一种缩小影响范围的方式，并提供了关于单元规模、路由和迁移的指南。

## 相关模式

- [基于单元的架构](../基于单元的架构/)：围绕故障隔离来框定的同样的结构；标记和单元是近亲。
- [地理节点](../地理节点/)：技术栈的完整副本，每一个都可以服务于任何用户，而不是拥有一个固定的租户集合。
- [分片](../分片/)：只对数据进行分区；标记对整个技术栈进行分区。
- [多租户](../多租户/)：标记是托管许多租户的一种方式，介于“所有东西都共享”与“每个租户一个部署”之间。
- [舱壁](../舱壁/)：单独隔间的一般思想，在这里被应用于整个部署的层面。
- [基础设施即代码](../基础设施即代码/)：让完全相同的、可重复的标记变得可行的东西。
- [金丝雀发布](../金丝雀发布/)：标记构成了天然的金丝雀环。
- [网关路由](../网关路由/)：标记前面的路由层。
- [混洗分片](../混洗分片/)：一种改进，给每一个租户分配一个资源组合，以进一步缩小共同命运。

## 参考文献与延伸阅读

- Microsoft，“Deployment Stamps pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp>
- Microsoft，“Architectural approaches for a multitenant solution”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/overview>
- Microsoft，“Application design of mission-critical workloads on Azure”，Azure Well-Architected Framework。<https://learn.microsoft.com/en-us/azure/well-architected/mission-critical/mission-critical-application-design>
- Microsoft，“Geode pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes>
- AWS，“Reducing the Scope of Impact with Cell-Based Architecture”，AWS Well-Architected 白皮书。<https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html>
- Slack Engineering，“Slack's Migration to a Cellular Architecture”。<https://slack.engineering/slacks-migration-to-a-cellular-architecture/>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。关于舱壁和限制共同命运的背景知识。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Kief Morris，*Infrastructure as Code*，第 2 版，O'Reilly，2020 年。
