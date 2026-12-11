---
title: 微服务架构
slug: 微服务架构
category: architecture
kind: pattern
summary: 把一个应用程序构建为一套小型服务，每一个服务都拥有一项业务能力及其自己的数据，各个团队可以独立地部署它们。
aliases:
  - 微服务
  - Microservices
tags:
  - architecture-style
  - distributed-systems
  - independent-deployment
  - team-topology
related:
  - 模块化单体
  - 单体架构
  - 面向服务架构
  - 每服务一个数据库
  - api-网关
  - 按业务能力分解
  - 分布式单体
  - 绞杀者无花果应用
---
# 微服务架构

## 概要

微服务架构把一个应用程序拆分为一组小型服务，每一个服务都围绕一项业务能力构建，拥有它自己的数据，并且可以单独部署。服务之间通过定义良好的 API 或事件在网络上进行通信，并且每一个服务通常由一个团队拥有。你获得了按能力进行的独立交付和扩展；为此付出的代价是一个分布式系统的全部成本。

## 别名

微服务（Microservices）。James Lewis 和 Martin Fowler 在 2014 年的文章让这个术语及其通常的特征流行开来。

## 意图

通过围绕业务能力划定坚硬的边界，并让网络成为跨越这些边界的唯一途径，来让好几个团队独立地开发、部署和扩展一个产品的各个部分。

## 问题

一家网上零售商起步时只有一个应用程序和一个数据库。五年之后，有了八十名工程师，这个应用程序已经成长为十二个团队份量的代码。每两周才发布一次，因为协调十二个团队的变更、运行一套 90 分钟的测试套件以及获得签字批准，就需要这么长的时间。推荐功能代码中的一个缺陷曾经拖垮了结账。搜索团队想要把它耗费 CPU 的索引功能与订单管道分开扩展，却做不到，因为它们作为一个进程一起发布。支付团队必须通过一项比其他所有人都更严格的合规审计，而整个代码库都落入了审计范围。

这些团队并不缺乏技能。他们缺乏的是独立性。每一个团队的发布都依赖于其他每一个团队的发布，每一个组件都共享同一个故障域，而每一个扩展决策都要针对整个应用程序一次性做出。把代码拆分为模块有助于可读性（参见[模块化单体](../模块化单体/)），但对发布、扩展或爆炸半径没有帮助。

## 背景与制约因素

- **团队自治。** 许多团队希望按照自己的时间表发布，而无需一列发布火车。[康威定律](https://en.wikipedia.org/wiki/Conway%27s_law)说，无论如何，你的架构都会映射出你的沟通结构。
- **不同的扩展和可靠性需求。** 搜索、结账和报表有着截然不同的负载和可用性特征。
- **故障隔离。** 一项能力中的内存泄漏不应当拖垮另一项能力。
- **技术适配。** 偶尔会有某项能力从一种不同的语言、运行时或数据存储中获益。
- **分布是昂贵的。** 网络调用会失败，会增加延迟，并且无法共享一个数据库事务。[分布式计算的谬误](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing)全部适用。
- **运维成熟度。** 几十个可部署单元需要自动化的部署、监控、追踪以及值班的所有权。

## 解决方案

按业务能力或者按领域驱动设计的子域来分解应用程序（参见[按业务能力分解](../按业务能力分解/)和[按子域分解](../按子域分解/)），并让每一块都成为一个可以单独部署的服务。Lewis 和 Fowler 列出了这些常见的特征：

- **通过服务实现组件化。** 组合的单元是服务，而不是库，所以它们可以被独立地替换和部署。
- **围绕业务能力组织。** 每一个服务对于它的能力来说都是端到端的，从 API 到存储，并由一个跨职能的团队拥有。
- **是产品，而不是项目。** 构建一个服务的团队也负责运行它。
- **智能端点和哑管道。** 业务逻辑住在服务中；通信使用简单的 HTTP 或一个轻量的消息代理，而不是一条智能的总线。
- **去中心化的治理和数据管理。** 每一个服务挑选适合它自己的东西，并拥有它自己的数据（[每服务一个数据库](../每服务一个数据库/)）。
- **基础设施自动化。** 持续交付是一个前提条件，而不是事后的补充。
- **为失败而设计。** 每一次远程调用都可能失败，所以超时、重试和[断路器](../断路器/)都是标准配备。
- **演进式设计。** 服务预期会被拆分、合并和替换。

参与者有：

- **服务**：每一个都是一个可部署的进程，有它自己的 API 和私有的数据存储。
- **API 网关**或[服务于前端的后端](../服务于前端的后端/)：一个为客户端进行路由和聚合的单一入口（参见 [API 网关](../api-网关/)）。
- **通信通道**：用于查询的同步 HTTP 或 gRPC，以及用于传播变化的异步事件（参见[事件驱动架构](../事件驱动架构/)）。
- **平台**：服务发现、配置、部署管道、可观测性，常常还有一个[服务网格](../服务网格/)。

它与[面向服务架构](../面向服务架构/)的关键区别在于范围和意图。SOA 为了复用而集成一个企业的各个系统，常常借助中央的基础设施和共享的模型。微服务为了独立的可部署性而分解一个产品，把逻辑推向端点，并拒绝共享数据库。它与[模块化单体](../模块化单体/)的关键区别在于，模块的边界由进程和网络的边界来强制执行，这换来了独立部署和隔离，而代价是分布所带来的一切。

## 结构

```mermaid
flowchart LR
    Client[Web and mobile clients] --> GW[API gateway]
    GW --> Cat[Catalog service]
    GW --> Ord[Order service]
    GW --> Pay[Payment service]
    Cat --> CatDB[(Catalog DB)]
    Ord --> OrdDB[(Order DB)]
    Pay --> PayDB[(Payment DB)]
    Ord -- HTTP: reserve stock --> Inv[Inventory service]
    Inv --> InvDB[(Inventory DB)]
    Ord -- OrderPlaced event --> Bus[(Event broker)]
    Bus --> Pay
    Bus --> Ship[Shipping service]
    Ship --> ShipDB[(Shipping DB)]
```

客户端与网关交谈，由网关路由到各个服务。每一个服务拥有它自己的数据库，没有任何服务读取另一个服务的数据表。订单服务在现在就需要一个答案时（我能预留这批库存吗？）进行一次同步调用，而在宣布一个事实时（一个订单被下达了）发布一个事件。支付和发货按照它们自己的时间表对事件作出反应。每一个方框都是一个单独构建和部署的产物，通常以负载均衡器之后的多个实例的形式运行。

## 示例

这段 TypeScript 展示了订单服务这一侧：它自己的数据，一个针对库存服务的带类型的客户端，带有超时和幂等键，以及一个通过发件箱发布的事件。为了保持框架中立，它只使用了 Node.js 的内置功能。

```typescript
import { randomUUID } from "node:crypto";

// --- Inventory service client: the only way into another service's data ---
export class InventoryUnavailableError extends Error {}
export class OutOfStockError extends Error {
  constructor(public readonly sku: string) { super(`Out of stock: ${sku}`); }
}

interface ReserveRequest { reservationId: string; lines: { sku: string; quantity: number }[] }

class InventoryClient {
  constructor(private readonly baseUrl: string) {}

  async reserve(request: ReserveRequest, deadline: AbortSignal): Promise<void> {
    let response: Response;
    try {
      response = await fetch(new URL("/v1/reservations", this.baseUrl), {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": request.reservationId },
        body: JSON.stringify(request),
        signal: AbortSignal.any([deadline, AbortSignal.timeout(800)]),
      });
    } catch (cause) {
      throw new InventoryUnavailableError("inventory did not respond", { cause });
    }
    if (response.status === 409) {
      const body = (await response.json()) as { sku: string };
      throw new OutOfStockError(body.sku);
    }
    if (!response.ok) throw new InventoryUnavailableError(`inventory returned ${response.status}`);
  }
}

// --- The order service's own persistence ---
interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  status: "pending" | "confirmed" | "rejected";
}

interface OrderStore {
  // Saves the order and an outbox row atomically in the order service's database.
  saveWithEvent(order: Order, event: { type: string; payload: unknown }): Promise<void>;
}

// --- Application service ---
export class PlaceOrder {
  constructor(private readonly store: OrderStore, private readonly inventory: InventoryClient) {}

  async execute(customerId: string, lines: Order["lines"], deadline: AbortSignal): Promise<Order> {
    const order: Order = { id: randomUUID(), customerId, lines, status: "pending" };

    await this.inventory.reserve(
      { reservationId: order.id, lines: lines.map(({ sku, quantity }) => ({ sku, quantity })) },
      deadline,
    );

    const confirmed: Order = { ...order, status: "confirmed" };
    await this.store.saveWithEvent(confirmed, {
      type: "OrderPlaced",
      payload: {
        orderId: confirmed.id,
        customerId,
        totalCents: lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0),
      },
    });
    return confirmed;
  }
}
```

服务的 HTTP 边缘把领域错误映射为状态码，并强制执行一个请求截止时间：

```typescript
import { createServer } from "node:http";

declare const store: OrderStore;
const placeOrder = new PlaceOrder(store, new InventoryClient(process.env.INVENTORY_URL ?? "http://inventory:8080"));

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/v1/orders") {
    res.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const { customerId, lines } = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
    customerId: string;
    lines: Order["lines"];
  };

  try {
    const order = await placeOrder.execute(customerId, lines, AbortSignal.timeout(2_000));
    res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify(order));
  } catch (error) {
    if (error instanceof OutOfStockError) {
      res.writeHead(409, { "content-type": "application/json" }).end(JSON.stringify({ sku: error.sku }));
    } else if (error instanceof InventoryUnavailableError) {
      res.writeHead(503, { "retry-after": "5" }).end();
    } else {
      res.writeHead(500).end();
    }
  }
}).listen(8080);
```

注意这段代码没有做的事情。它没有与库存数据表进行连接查询，因为它做不到：那些表住在另一个团队所拥有的另一个数据库中。它没有调用支付或发货，它们会对 `OrderPlaced` 作出反应。而且它没有假定库存调用一定会成功。如果在库存已经被预留之后，订单的写入失败了，那么这次预留需要过期，或者通过一个补偿动作来释放，这就是为什么跨越多个服务的工作流通常会变成一个 [Saga 模式](../saga-模式/)。

## 何时使用

- 好几个团队（作为一个粗略的参考，多于两到三个）在一个产品上工作，并被共享的发布拖慢了速度。
- 系统的各个部分有着明显不同的扩展、可用性、安全或合规需求。
- 领域边界已经被很好地理解，最好已经作为一个单体中的模块得到了验证。
- 你拥有、或者将会构建这样的平台：自动化的部署、集中式的日志和指标、[分布式追踪](../分布式追踪/)，以及每个服务的值班所有权。
- 你在渐进地替换一个遗留系统，并且可以用一个[绞杀者无花果应用](../绞杀者无花果应用/)一次切出一项能力。

## 何时不使用

- 一个小团队、一个新产品或者一个未经验证的领域。Fowler 的“单体优先”和“微服务溢价”论点适用于此：在系统复杂到需要它之前，开销会占据主导。
- 边界不清晰。错误的边界在网络之间移动比在模块之间移动要昂贵得多，并且它们会产生一个[分布式单体](../分布式单体/)。
- 大多数操作都需要在原本会成为好几个服务的范围内保持强一致性。拆分它们会把 Saga 和最终一致性强加到一些用单个事务就能解决的问题上。
- 你缺乏运维成熟度。没有自动化的部署和可观测性，二十个服务就意味着二十倍的苦工。
- 目标仅仅是组织代码。一个[模块化单体](../模块化单体/)可以在没有网络的情况下给你边界。
- 你忍不住为了小而把服务做得很小；这会导致[纳米服务](../纳米服务/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 团队可以独立地、频繁地进行部署 | 到处都是网络延迟、部分失败和重试 |
| 每一个服务都可以独立地扩展和确定规模 | 没有跨服务的事务；只有最终一致性和 Saga |
| 在有弹性模式的前提下，失败被隔离在一个服务之内 | 在平台和运维上需要大量投入 |
| 清晰的所有权；小的代码库更容易理解 | 横切性的修改要跨越多个代码仓库、团队和发布 |
| 可以自由地为每一个服务挑选技术 | 端到端的测试和调试要困难得多 |
| 服务可以被单独地重写或替换 | 要管理数据重复、契约版本控制和服务发现 |

核心矛盾在于自治与分布的成本之间。每一项好处都来自进程边界：独立部署、独立扩展、故障隔离。每一项成本也都来自它：网络缓慢、不可靠，而且没有事务。当组织的规模让协调成为瓶颈时，微服务才会有回报，而这既是一个人的问题，也是一个技术问题。在那之前，“微服务溢价”纯粹是开销。从分离良好的模块开始，当某一条具体的边界有一个具体的理由需要独立时，再把一个服务提取出来，并衡量前置时间是否真的有所改善。

## 实现要点

- **先把边界弄对。** 使用[限界上下文](../限界上下文/)和业务能力，而不是技术层次。一个“数据库服务”或“校验服务”是切分错误的迹象。
- **拥有你自己的数据。** 不共享数据表。通过 API 和事件共享数据；在需要的地方接受重复，并使用[事件携带状态转移](../事件携带状态转移/)让副本保持新鲜。
- **偏爱异步的协作。** 长长的同步调用链会让延迟成倍增加，并让可用性耦合在一起。在必须进行同步调用的地方，使用[超时](../超时/)、[重试](../重试/)和[断路器](../断路器/)，并传播截止时间。
- **可靠地发布。** 使用[事务发件箱](../事务发件箱/)，使一次数据库写入与它的事件不会出现分歧。
- **为契约标注版本并测试它们。** [消费者驱动契约](../消费者驱动契约/)会在部署之前捕获破坏性的变更；[容错读取者](../容错读取者/)让消费者不会因为新增的内容而出错。
- **把枯燥的部分标准化。** 一个[微服务底座](../微服务底座/)或[服务模板](../服务模板/)以同样的方式为每一个服务提供日志、指标、健康检查和配置。
- **警惕分布式单体。** 如果服务必须一起发布、共享一个数据库，或者为每一个请求都相互进行同步调用，那么你就承担了两种风格的成本，却得不到任何一种的好处。

## 已知应用

- Amazon、Netflix 和 Uber 都在公开演讲和工程博客中描述过各自大规模的面向服务或微服务架构。
- Netflix 开源了它早期的许多微服务工具，包括用于服务发现的 Eureka 和用于网关路由的 Zuul。
- Amazon Prime Video 在 2023 年的一篇工程文章中，描述了把一个监控服务从分布式的无服务器组件迁回单个进程，从而降低了成本，这是一个有用的提醒：这种风格是针对每个系统的一种选择。
- Kubernetes、诸如 Istio 和 Linkerd 之类的服务网格，以及诸如 OpenTelemetry 之类的追踪工具，构成了如今常见的微服务平台的大部分。

## 相关模式

- [单体架构](../单体架构/)：单一可部署单元的替代方案，也是通常的起点。
- [模块化单体](../模块化单体/)：有模块边界而没有网络边界；一个常见的垫脚石。
- [面向服务架构](../面向服务架构/)：企业集成的祖先，有着中央的基础设施和共享的模型。
- [每服务一个数据库](../每服务一个数据库/)：这种风格核心的数据所有权规则。
- [API 网关](../api-网关/)：向客户端隐藏服务拓扑的单一入口。
- [按业务能力分解](../按业务能力分解/)：找到服务边界的一项主要技术。
- [分布式单体](../分布式单体/)：服务无法独立变化的反模式。
- [绞杀者无花果应用](../绞杀者无花果应用/)：大多数团队迁移到微服务的方式。

## 参考文献与延伸阅读

- James Lewis 和 Martin Fowler，“Microservices: a definition of this new architectural term”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservices.html>
- Sam Newman，*Building Microservices: Designing Fine-Grained Systems*，第 2 版，O'Reilly Media，2021 年。<https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Chris Richardson，*Microservices Patterns: With Examples in Java*，Manning，2018 年。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Microservice Architecture”，microservices.io。<https://microservices.io/patterns/microservices.html>
- Martin Fowler，“MicroservicePremium”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/MicroservicePremium.html>
- Martin Fowler，“Microservice Trade-Offs”，martinfowler.com，2015 年。<https://martinfowler.com/articles/microservice-trade-offs.html>
- Martin Fowler，“MonolithFirst”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/MonolithFirst.html>
- Microsoft，“Microservices architecture style”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/microservices>
- Wikipedia，“Microservices”。<https://en.wikipedia.org/wiki/Microservices>
