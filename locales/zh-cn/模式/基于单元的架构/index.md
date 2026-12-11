---
title: 基于单元的架构
slug: 基于单元的架构
category: architecture
kind: pattern
summary: 运行一个工作负载的许多个完整的、独立的副本，称为单元，每一个单元在一个轻薄的路由器之后服务一个固定的客户子集，使任何一次失败或糟糕的部署都只影响一个单元。
aliases:
  - 蜂窝架构
  - 单元架构
  - Cellular architecture
  - Cell architecture
tags:
  - resilience
  - blast-radius
  - scalability
  - multitenancy
related:
  - 舱壁
  - 混洗分片
  - 部署标记
  - 静态稳定性
  - 无共享架构
  - 多租户
  - 吵闹的邻居
  - 分片
---
# 基于单元的架构

## 概要

基于单元的架构把一个服务拆分为许多个相同的、完全独立的实例，称为单元。每一个单元都运行着整个技术栈（计算、存储、队列），并且只服务于分配给它的客户，而一个刻意保持简单的单元路由器把每一个请求发送到正确的单元。这样，一个缺陷、一次过载、一个毒请求或者一次糟糕的部署，最多只能拖垮一个单元，所以爆炸半径是你的客户中的一小部分，而不是全部。

## 别名

蜂窝架构、单元架构。AWS 在它的 Well-Architected 指南中使用“基于单元的架构”这一说法。Microsoft 的[部署标记](../部署标记/)是一个与之很接近的亲戚，只是侧重点不同（见下文）。不要把它与 WSO2 的“基于单元的参考架构”相混淆，后者用“单元”指代位于一个网关之后的一组微服务。

## 意图

把任何一次单个失败的影响遏制在工作负载中一个有界的、可预测的部分之内，并通过增加已知的、经过测试的规模的单元来进行扩展，而不是让一个部署变得越来越大。

## 问题

设想一个支付 API，从一个区域部署为 20,000 个商户提供服务：一个负载均衡器、一组应用服务器、一个数据库集群、一个队列。它经过了水平扩展，并且跨可用区冗余，所以一台服务器宕掉根本不算事。然后，一个商户开始发送一个格式错误的批次，触发了一个病态的查询。数据库的 CPU 被打满，每一个商户的延迟都急剧上升，整个区域都宕掉了。下一个月，一次推送到整组机器的配置修改中有一个拼写错误，又一次，每一个商户都同时受到了影响。

冗余保护了你免受硬件故障的影响，却没有保护你免受那些在大规模下真正占主导的故障的影响：糟糕的部署、配置错误、毒输入，以及一个租户的负载伤害了其他所有人。这些都是相关联的故障。它们会击中每一个副本，因为每一个副本都运行着同样的代码、同样的配置，并共享同一个数据存储。而部署还在不断增长，所以下一次故障会比上一次更大，而你正运行在一个你从未测试过的规模上。

## 背景与制约因素

- **相关联的故障占主导。** 造成大多数大型停机的是代码和配置的修改，而不是磁盘崩溃。
- **共享的组件会传播故障。** 任何一个被所有客户使用的数据库、缓存或队列，都是一个问题到达每一个人的路径。
- **超出测试极限的规模是有风险的。** 系统在没有人进行过负载测试的规模下会表现得不同。
- **客户的规模差异很大。** 少数几个重量级租户可能会在一个共享的部署中占据主导（[吵闹的邻居](../吵闹的邻居/)问题）。
- **有些数据和功能是全局的。** 账户查找、计费和身份认证可能无法被干净地分区。
- **每一个额外的副本都要花费金钱和运维精力。** 许多个小单元会浪费容量；少数几个大单元提供的隔离很少。

## 解决方案

按照一个分区键，通常是客户、租户或账户 ID，对工作负载进行分区，并把每一个键分配给恰好一个单元。每一个单元都是服务的一个完整的、自给自足的部署，有它自己的数据存储。单元之间在运行时什么也不共享，也不会相互调用。在前面放一个单元路由器，它为每一个请求查找单元并转发请求，除此之外什么也不做。

参与者有：

- **单元**：工作负载的一个完整的、独立的实例，有一个固定的最大规模。单元在代码和配置上是相同的（除了它们的身份），并且一次部署一个。
- **分区键**：用来拆分工作的维度，选择它是为了让几乎每一个请求都恰好只触及一个键。
- **单元路由器**：尽可能轻薄的一层，它把一个分区键映射到一个单元，并转发请求。它不持有任何业务逻辑，因为它是剩下的唯一一个共享组件，而它的失败会影响每一个单元。
- **控制平面**：为新的键决定单元的放置，创建和退役单元，在单元之间迁移键，并发布路由器所读取的映射。它不在请求路径上。
- **单元映射**：从分区键到单元的映射表，由路由器缓存，使得即使控制平面宕掉了，请求也能继续流动。

逐个单元地部署修改，从一个低流量的金丝雀单元开始，并在各个批次之间等待。这样，一次糟糕的修改只会伤害一个单元，并在到达其他单元之前被回滚。通过增加单元来增长，永远不要让一个单元超出你所测试过的规模。

## 结构

```mermaid
flowchart TB
    C[Clients] --> RT[Cell router<br/>key to cell lookup]
    CP[Control plane<br/>placement, migration] -. publishes mapping .-> RT
    RT --> C1
    RT --> C2
    RT --> C3
    subgraph C1[Cell 1: merchants A]
      A1[API] --> Q1[Queue] --> W1[Workers]
      A1 --> D1[(Database)]
      W1 --> D1
    end
    subgraph C2[Cell 2: merchants B]
      A2[API] --> Q2[Queue] --> W2[Workers]
      A2 --> D2[(Database)]
      W2 --> D2
    end
    subgraph C3[Cell 3: merchants C]
      A3[API] --> Q3[Queue] --> W3[Workers]
      A3 --> D3[(Database)]
      W3 --> D3
    end
```

一个请求到达路由器，由路由器在它缓存的映射中查找该商户的单元，并转发请求。在单元内部，请求所触及的一切都属于那个单元。控制平面在放置新的商户或移动现有的商户时更新映射，但如果控制平面不可用，路由器会继续根据它最后已知的映射来工作。如果单元 2 失败了，单元 1 和单元 3 中的商户根本不会察觉。

## 示例

这个 TypeScript 单元路由器运行在一个支付 API 的边缘。它保存着单元映射的一份本地副本，在后台刷新它，并在刷新失败时继续根据最后一份正确的副本提供服务（这是一种[静态稳定性](../静态稳定性/)）。它还处理了控制平面协调中的一个环节：正在单元之间迁移的商户的写入会被短暂地暂停。

```typescript
interface Cell {
  id: string;
  baseUrl: string;
}

type Placement =
  | { state: "active"; cellId: string }
  | { state: "migrating"; fromCellId: string; toCellId: string };

interface CellMapping {
  version: number;
  cells: Record<string, Cell>;
  merchants: Record<string, Placement>;
}

export class UnknownMerchantError extends Error {}
export class MerchantMigratingError extends Error {}

export class CellRouter {
  private mapping: CellMapping | undefined;

  constructor(
    private readonly loadMapping: () => Promise<CellMapping>,
    private readonly onRefreshError: (error: unknown) => void = console.error,
  ) {}

  async start(refreshMs = 15_000): Promise<void> {
    this.mapping = await this.loadMapping(); // must succeed once at boot
    setInterval(() => void this.refresh(), refreshMs).unref?.();
  }

  private async refresh(): Promise<void> {
    try {
      const next = await this.loadMapping();
      if (!this.mapping || next.version > this.mapping.version) this.mapping = next;
    } catch (error) {
      this.onRefreshError(error); // keep routing with the last known mapping
    }
  }

  resolve(merchantId: string, isWrite: boolean): Cell {
    const mapping = this.mapping;
    if (!mapping) throw new Error("router not started");
    const placement = mapping.merchants[merchantId];
    if (!placement) throw new UnknownMerchantError(merchantId);

    if (placement.state === "migrating") {
      if (isWrite) throw new MerchantMigratingError(merchantId);
      return mapping.cells[placement.fromCellId]!; // reads stay on the source until cut-over
    }
    return mapping.cells[placement.cellId]!;
  }

  async forward(request: Request): Promise<Response> {
    const merchantId = request.headers.get("x-merchant-id");
    if (!merchantId) return new Response("missing x-merchant-id", { status: 400 });

    const isWrite = !["GET", "HEAD", "OPTIONS"].includes(request.method);
    try {
      const cell = this.resolve(merchantId, isWrite);
      const url = new URL(request.url);
      const target = new URL(url.pathname + url.search, cell.baseUrl);
      const init: RequestInit & { duplex?: "half" } = {
        method: request.method,
        headers: request.headers,
        body: isWrite ? request.body : undefined,
        duplex: isWrite ? "half" : undefined,
        signal: AbortSignal.timeout(5_000),
      };
      const response = await fetch(target, init);
      const headers = new Headers(response.headers);
      headers.set("x-served-by-cell", cell.id);
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      if (error instanceof UnknownMerchantError) return new Response("unknown merchant", { status: 404 });
      if (error instanceof MerchantMigratingError) {
        return new Response("temporarily unavailable", { status: 503, headers: { "retry-after": "5" } });
      }
      throw error;
    }
  }
}
```

把它连接起来的代码很短，这正是关键所在：路由器没有业务逻辑，几乎也没有依赖。

```typescript
const router = new CellRouter(async () => {
  // In production: a versioned object in highly available storage, written by the control plane.
  const res = await fetch("https://control-plane.internal/cell-mapping.json", { signal: AbortSignal.timeout(2_000) });
  if (!res.ok) throw new Error("mapping fetch failed: " + res.status);
  return (await res.json()) as CellMapping;
});

await router.start();

export default { fetch: (request: Request) => router.forward(request) };
```

有两个决定比代码更重要。映射是由路由器缓存的静态数据，所以一次控制平面的停机会阻止新的放置和迁移，但不会阻止流量。而路由器会拒绝一个正在迁移中的商户的写入，而不是冒险写入两个单元，用一个商户几秒钟的不可用来换取正确性。

## 何时使用

- 你在运行一个多租户服务，在那里一次同时影响所有客户的停机是不可接受的，而部分停机是可以挺过去的。
- 请求可以按照客户、租户、账户或类似的键被干净地分区，而跨键的操作很少见。
- 你已经超出了你能够有信心地进行测试的规模，并希望通过增加已知规模的单位来增长。
- 糟糕的部署和毒请求在过去曾经造成过波及整组机器的事故。
- 少数几个大型租户威胁到了其他所有人的体验，而你希望把它们隔离在它们自己的单元中。

## 何时不使用

- 工作负载足够小，一个单一的、冗余良好的部署就可以宽裕地覆盖它。单元会让运维成本成倍增加。
- 没有好的分区键，或者大多数请求必须触及来自许多键的数据（社交图谱、全局搜索、让任何买家与任何卖家相匹配的交易市场）。
- 你的部署自动化还无法安全地推送到许多个相同的技术栈。没有自动化的单元会变成雪花服务器。
- 你需要在一个服务的各个组件之间进行细粒度的、进程内的隔离。一个[舱壁](../舱壁/)更便宜。
- 团队很小，而主要的风险在于交付，而不是爆炸半径。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 失败和糟糕的部署只影响一个单元，即已知比例的客户 | 每一个组件的许多份副本提高了成本和运维负担 |
| 通过增加经过测试的单元来扩展，而不是让一个规模未知的系统不断增长 | 跨单元的特性（全局搜索、报表、账户迁移）很困难 |
| 为安全的、分批次的部署提供了天然的金丝雀单位 | 单元路由器和映射是关键的共享组件，必须保持极小 |
| 重量级租户可以被隔离在专用的单元中 | 单元迁移很复杂，必须经过演练 |
| 每一个单元都小到可以在完整规模上进行推理和测试 | 容量是碎片化的；一个单元中的富余空间无法帮助另一个单元 |

核心矛盾在于隔离与效率之间。更小的单元意味着更小的爆炸半径和更容易的测试，但也意味着更多的副本、更多的碎片化和更多的成本。更大的单元能更好地利用容量，却把你试图摆脱的风险又带了回来。根据负载测试挑选一个最大的单元规模，选择单元的数量，使一个单元的失败成为一次可以容忍的事故，并抵制“只是为了方便”而增加共享服务的诱惑，因为每一个共享服务都会悄悄地把单元重新连接起来。

## 实现要点

- **让路由器保持哑。** 它应当只做查找和转发。不调用身份认证服务，不做聚合，没有特性逻辑。AWS 的指南强调要让这一层尽可能地轻薄。
- **让映射具有静态稳定性。** 在路由器中缓存它，为它标注版本，并且永远不要让一次控制平面的停机阻塞数据平面。
- **决定什么是全局的。** 有些功能（注册、按电子邮件查找账户）需要一个全局索引来找到单元。让这个索引保持小巧、以读为主，并且经过复制。
- **演练迁移。** 在单元之间移动一个租户涉及复制数据、追赶变更、一次短暂的写入冻结以及一次映射切换。把它自动化，并例行地运行它，而不仅仅是在紧急情况下。
- **分批次部署。** 先是一个金丝雀单元，然后是一小部分，然后是其余的，并在告警时自动回滚。
- **在适当的地方与混洗分片相结合。** [混洗分片](../混洗分片/)把每一个客户分配给工作者的一个随机组合，使两个客户很少共享同一组工作者，这在单元之内或跨单元进一步降低了相关联的影响。
- **按单元进行监控。** 每个单元的仪表盘和告警，让某一个单元不健康这件事一目了然，而不是把问题平均掉。

## 已知应用

- AWS 在它的许多服务中使用了基于单元的设计，并在它的 Well-Architected 白皮书中记录了这种方法；Physalia，即 Amazon EBS 背后的配置存储，把单元隔离推向了极致，有着数百万个微小的单元。
- Slack 把它最关键的面向用户的服务迁移到了一种与可用区对齐的蜂窝架构上，正如它在 2023 年的工程博客中所描述的那样。
- Salesforce 把客户组织划分到一个个运行着完整技术栈的“pod”中，这是一个被广泛引用的类似单元的设计。
- Microsoft 的 Azure Architecture Center 记录了与之密切相关的部署标记模式。

## 相关模式

- [部署标记](../部署标记/)：非常接近；标记强调可重复的规模单位和租户的放置，而单元强调遏制爆炸半径以及一个最小化的路由器。
- [舱壁](../舱壁/)：在一个进程或服务之内的同一种隔离思想；单元把它应用于整个技术栈。
- [混洗分片](../混洗分片/)：降低两个客户命运与共的频率；常常与单元一起使用。
- [静态稳定性](../静态稳定性/)：路由器在控制平面失败时为了继续工作所需要具备的特性。
- [无共享架构](../无共享架构/)：单元是在整个部署层面上的无共享。
- [分片](../分片/)：对数据进行分区；而单元对一切进行分区，数据和计算一起。
- [多租户](../多租户/)：单元是在共享基础设施上安排租户的一种方式。
- [吵闹的邻居](../吵闹的邻居/)：单元所遏制的反模式。

## 参考文献与延伸阅读

- Amazon Web Services，“Reducing the Scope of Impact with Cell-Based Architecture”，AWS Well-Architected whitepaper，2023 年。<https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html>
- Marc Brooker、Tao Chen 和 Fan Ping，“Millions of Tiny Databases”，第 17 届 USENIX 网络系统设计与实现研讨会（NSDI），2020 年。<https://www.usenix.org/conference/nsdi20/presentation/brooker>
- Peter Vosshall，“How AWS Minimizes the Blast Radius of Failures”（ARC338），AWS re:Invent，2018 年。
- Colm MacCárthaigh，“Workload isolation using shuffle-sharding”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Amazon Web Services，“Static stability using Availability Zones”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/static-stability-using-availability-zones/>
- Microsoft，“Deployment Stamps pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp>
- Slack Engineering，“Slack's Migration to a Cellular Architecture”，Slack Engineering blog，2023 年。<https://slack.engineering/slacks-migration-to-a-cellular-architecture/>
