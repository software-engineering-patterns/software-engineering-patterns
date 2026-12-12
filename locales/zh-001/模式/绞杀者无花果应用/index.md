---
title: 绞杀者无花果应用
slug: 绞杀者无花果应用
category: architecture
kind: pattern
summary: 在一个共享的入口点之后，一次把一项能力路由到新的代码上，逐步替换一个遗留系统，直到旧系统可以被关闭为止。
aliases:
  - 绞杀者无花果
  - 绞杀者应用
  - 绞杀者模式
  - Strangler Fig
  - Strangler Application
  - Strangler Pattern
tags:
  - legacy-modernization
  - migration
  - refactoring
  - routing
related:
  - 抽象分支
  - 并行运行
  - 大爆炸式重写
  - 防腐层
  - 网关路由
  - 功能开关
  - 扩展与收缩
  - 变更数据捕获
---
# 绞杀者无花果应用

## 概要

绞杀者无花果应用一块一块地替换一个遗留系统。你在旧系统之前放置一个路由层，为单个的能力构建新的实现，并在每一项能力准备就绪之后，把该能力的流量重定向到新代码上。遗留系统继续运行尚未被替换的部分，随着时间的推移逐渐缩小，并最终退役。每一步都会交付价值，并且可以撤销，这让迁移的风险远远小于一次重写。

## 别名

绞杀者无花果（Strangler Fig）、绞杀者应用（Strangler Application）、绞杀者模式（Strangler Pattern）。Martin Fowler 在 2004 年把它命名为“Strangler Application”，并在 2019 年把它改名为“Strangler Fig Application”，以使植物学上的隐喻更加明确。

## 意图

渐进地从一个遗留系统迁移出去，使业务能尽早从新代码中获得价值，风险每一次只局限在一个小切片上，并且永远不会有一次单一的、高风险的切换。

## 问题

一家零售商的电子商务网站运行在一个有十二年历史的单体之上。它在一个代码库和一个数据库中处理商品目录、搜索、购物车、结账、订单、退货和客户账户。在一次为期两周的冻结之后，每月部署一次。很少有人理解订单管理的代码，而最初的作者们已经离开了。

领导团队批准了一次重写。计划是在旧平台旁边花十八个月构建新平台，然后在一个周末进行切换。一年过去了，新平台覆盖了 60% 的特性，而旧平台一直在变化，因为业务等不起（所以目标一直在移动），没有人能说清剩下的 40% 什么时候能完成。周末切换看起来一个月比一个月更可怕，因为它意味着要一次性迁移每一个客户、每一个未完成的订单和每一个集成，而如果某个细微的地方出了错，就没有回头路。这就是经典的[大爆炸式重写](../大爆炸式重写/)，也是许多现代化改造工作失败的方式。

团队需要一种从单体迁移出去的方式：每隔几周就在生产环境中产出能够工作的软件，让他们可以在任何时刻停下来，并且手中的系统比开始时更好，而且永远不把业务押在一次切换上。

## 背景与制约因素

- **遗留系统能够工作并且在赚钱。** 为了一次漫长的重写而停止它的演进，很少是可以接受的。
- **知识被埋在旧代码之中。** 没有人记录过的规则必须被发现并保留下来，常常是一条一条地进行。
- **大型的切换是有风险的。** 风险随着变更的规模以及距上一次真实反馈的时间而增长。
- **渐进式迁移有持有成本。** 运行两个系统、保持它们的数据一致以及维护一个路由层，都需要付出努力。
- **接缝是参差不齐的。** 有些能力很容易分离；另一些则与其他一切共享数据表和事务。
- **势头很重要。** 半途停滞的迁移会让你永远拥有两个系统。

## 解决方案

在客户端与遗留系统之间放置一个拦截层，常被称为外观或代理。一开始，它原封不动地转发一切。然后重复一个简单的循环：

1. **挑选一项能力**，它有清晰的边界和真实的价值，例如商品目录的读取。
2. **重新构建它**，采用新的架构，并在可能的情况下拥有它自己的数据。
3. **同步数据**，即两个系统仍然都需要的数据，使用事件、[变更数据捕获](../变更数据捕获/)，或者通过一个[防腐层](../防腐层/)回调遗留系统，使遗留的概念不会泄漏进新的模型。
4. **重定向流量**，在拦截层为该能力重定向流量，如果可能的话逐步进行，并保留一条快速的回退路径。
5. **移除旧代码**，一旦没有任何东西再调用该能力的旧代码，就移除它。

参与者有：

- **拦截层**：一个 API 网关、反向代理、消息路由器，或者用户界面内部的一个路由组件。它拥有决定由哪个系统为每一个请求提供服务的路由表，很像[网关路由](../网关路由/)。
- **遗留系统**：继续为一切尚未迁移的东西提供服务；它应当尽可能少地变化。
- **新组件**：替代品，被独立地构建和部署。
- **数据同步**：在过渡期间，在两个方向上保持共享数据的一致。
- **路由控制**：按路由设置的开关和百分比，常常由一个[功能开关](../功能开关/)系统驱动，用于逐步推出和快速回滚。

这个模式很容易与三个近亲相混淆。[抽象分支](../抽象分支/)在一个代码库*内部*、在一个接口之后进行同样的逐步替换，适用于你要替换的东西没有可供拦截的外部入口点的情况。[并行运行](../并行运行/)把同一个请求同时发送给旧的和新的实现，并在信任新实现之前比较它们的结果；它是绞杀者迁移之中一个有用的验证步骤，而不是它的替代品。[扩展与收缩](../扩展与收缩/)针对数据库模式或 API 契约处理同样的问题。一次真实的迁移通常会用上全部四个。

这个名字来自绞杀榕，Fowler 在昆士兰的雨林中见到过它们。一株[绞杀榕](https://en.wikipedia.org/wiki/Strangler_fig)在一棵宿主树的高处枝干上发芽，把根向下伸到地面，并逐渐包围宿主，直到宿主死去，而这株无花果树独自挺立。

## 结构

```mermaid
flowchart LR
    C[Clients] --> F[Interception layer / routing table]
    F -->|catalog, search: 100%| N1[New catalog service]
    F -->|orders: 25% of customers| N2[New order service]
    F -->|everything else| L[Legacy monolith]
    L <-->|events, change data capture| N1
    L <-->|anti-corruption layer| N2
```

客户端只看到一个入口点，并不知道是哪个系统在为它们服务。路由表把完全迁移了的能力发送给新服务，把部分迁移了的能力为一部分用户发送给新服务，而把其他一切发送给单体。数据通过同步通道在旧系统与新系统之间流动，直到遗留一侧不再需要它为止。随着时间的推移，遗留的方框处理的东西越来越少，而最后一步就是删除它，并且如果到那时拦截层已经不再增加任何价值，也一并删除它。

## 示例

这个路由层是这家零售商的绞杀者迁移的核心。每一条规则都把一个方法和路径前缀映射到一个目标，并带有一个推出百分比。客户通过对其 ID 进行哈希被分配到一个桶中，所以对于一项给定的能力，每一个客户始终看到同一个系统，当两个系统保持着稍有不同的状态时，这一点很重要。

```typescript
type Target = "legacy" | "modern";

interface RouteRule {
  name: string;
  methods: readonly string[]; // empty means all methods
  pathPrefix: string;
  modernUpstream: string;
  rolloutPercent: number; // 0..100 share of customers sent to the modern service
  fallbackToLegacyOnError: boolean; // only for safe, idempotent reads
}

function bucketOf(customerId: string): number {
  let hash = 2166136261; // FNV-1a, stable across processes and deploys
  for (let i = 0; i < customerId.length; i++) {
    hash ^= customerId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
}

export class StranglerRouter {
  constructor(
    private readonly rules: readonly RouteRule[],
    private readonly legacyUpstream: string,
    private readonly log: (entry: Record<string, unknown>) => void = console.log,
  ) {}

  decide(method: string, path: string, customerId: string | undefined): { target: Target; rule?: RouteRule } {
    const rule = this.rules.find(
      (r) => path.startsWith(r.pathPrefix) && (r.methods.length === 0 || r.methods.includes(method)),
    );
    if (!rule || rule.rolloutPercent <= 0) return { target: "legacy", rule };
    if (rule.rolloutPercent >= 100) return { target: "modern", rule };
    const inRollout = customerId !== undefined && bucketOf(customerId) < rule.rolloutPercent;
    return { target: inRollout ? "modern" : "legacy", rule };
  }

  async handle(request: Request, customerId: string | undefined): Promise<Response> {
    const url = new URL(request.url);
    const { target, rule } = this.decide(request.method, url.pathname, customerId);
    const upstream = target === "modern" && rule ? rule.modernUpstream : this.legacyUpstream;
    const started = Date.now();
    const canFallBack = target === "modern" && rule?.fallbackToLegacyOnError === true && request.method === "GET";

    try {
      const response = await this.forward(request, upstream, url);
      if (canFallBack && response.status >= 500) {
        this.log({ route: rule?.name, event: "fallback", status: response.status });
        return this.forward(request, this.legacyUpstream, url);
      }
      this.log({ route: rule?.name ?? "unmatched", target, status: response.status, ms: Date.now() - started });
      return response;
    } catch (error) {
      if (!canFallBack) throw error;
      this.log({ route: rule?.name, event: "fallback", error: String(error) });
      return this.forward(request, this.legacyUpstream, url);
    }
  }

  private forward(request: Request, upstream: string, url: URL): Promise<Response> {
    const destination = new URL(url.pathname + url.search, upstream);
    return fetch(destination, {
      method: request.method,
      headers: request.headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.clone().body,
      // Node's fetch requires this when streaming a request body.
      duplex: "half",
      signal: AbortSignal.timeout(5_000),
    } as RequestInit);
  }
}
```

路由表就是被写下来的迁移计划。修改一个百分比是一次配置修改，而不是对任何一个系统的部署，而把它设为零就是回滚。

```typescript
const router = new StranglerRouter(
  [
    {
      name: "catalog-reads",
      methods: ["GET"],
      pathPrefix: "/api/catalog/",
      modernUpstream: "https://catalog.internal.example.com",
      rolloutPercent: 100,
      fallbackToLegacyOnError: true,
    },
    {
      name: "order-history",
      methods: ["GET"],
      pathPrefix: "/api/orders/",
      modernUpstream: "https://orders.internal.example.com",
      rolloutPercent: 25,
      fallbackToLegacyOnError: true,
    },
    // Checkout stays on the monolith until the new order service owns order writes.
  ],
  "https://legacy.internal.example.com",
);

declare function customerIdFromSession(request: Request): string | undefined;

export async function onRequest(request: Request): Promise<Response> {
  return router.handle(request, customerIdFromSession(request));
}
```

注意那些有意设置的限制。只有读取会在出错时回退到遗留系统，因为针对第二个系统重放一次写入可能会让一张卡被扣款两次。结账还完全没有被路由，因为订单的写入仍然属于单体的数据库；迁移它们是后面的一个步骤，需要新的订单服务拥有订单数据，并发布单体仍然依赖的变更。而按路由和目标进行的日志记录，正是让你在提高一个百分比之前可以比较新旧系统之间的错误率和延迟的东西。

## 何时使用

- 一个仍然在交付价值的遗留系统必须被替换，而业务无法为了一次漫长的重写而暂停它。
- 请求通过一个可以被拦截的入口点到达系统：HTTP、一个消息队列、一个用户界面外壳或者一个文件投放点。
- 系统可以被划分为能够一次迁移一项的能力，即使有些接缝需要先做一些工作。
- 你希望在迁移期间持续地向生产环境交付改进，并保留停下来的选项。
- 从一个单体迁移到服务，从一种平台或语言迁移到另一种，或者从本地部署迁移到云端。

## 何时不使用

- 遗留系统足够小，可以在几周之内重写并切换，并且风险很低。拦截层和双系统运行的代价会比它们节省的更多。
- 没有办法拦截调用，例如一个没有共享后端的桌面应用程序。考虑改为在代码库内部使用[抽象分支](../抽象分支/)。
- 数据模型纠缠得如此之深，以至于不迁移几乎全部数据就无法分离出任何一项能力。先投入精力理清数据，否则“渐进式”的迁移就会变成一次伪装起来的大爆炸。
- 当没有人愿意承诺完成它时。一次半途而废的绞杀者迁移，会让你无限期地运行两个系统和一个路由器。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 价值很早并且持续地到达生产环境 | 在整个过渡期间要运行两个系统，并为它们付费 |
| 风险每一次只局限在一项能力上，并且可以快速回滚 | 新旧系统之间的数据同步常常是最困难的部分 |
| 遗留的行为被渐进地发现并保留下来 | 拦截层增加了延迟、一个故障点以及运维工作 |
| 迁移可以暂停或停止，手中的系统比之前更好 | 在过渡期间，横切性的修改必须在两个系统中都进行 |
| 从早期切片中学到的东西会改进后面的切片 | 迁移可能会停滞，留下一个永久的混合体 |

核心矛盾在于小步前进的安全与处于中间状态的成本之间。每一个切片的风险都很低，但在混合状态中度过的每一个月都要耗费金钱、注意力和重复的努力。成功的迁移会挑选那些能交付可见价值、并能教会团队困难部分（尤其是数据同步）的早期切片，保留一份关于剩余工作的可见计划，并在每一个切片完成之后尽快删除遗留代码，使这个混合体持续缩小。

## 实现要点

- **从只有拦截层开始。** 把它放在遗留系统之前，并首先把一切都路由到遗留系统。这在零功能变更的情况下验证了路由、日志记录和性能。
- **为了学习和价值而选择早期的切片。** 以读取为主的、低风险的、边界清晰的能力是很好的首批候选；最纠缠不清的核心通常不是。
- **为每一个切片决定数据的所有权。** 在任何时刻，每一块数据都应当恰好由一个系统拥有。把副本同步到另一侧，并显式地转移所有权。
- **保护新的模型**，在任何它必须与遗留代码或数据交谈的地方使用一个[防腐层](../防腐层/)。
- **在切换之前进行验证。** 对于有风险的能力，使用[并行运行](../并行运行/)或影子流量来比较输出，并按百分比推出。
- **按路由进行测量。** 按路由和按目标追踪错误率、延迟和业务指标，并为提高一个推出百分比设定清晰的标准。
- **积极地删除。** 一旦迁移了的代码路径和数据表不再被使用，就尽快从遗留系统中移除它们。死去的遗留代码会招致意外的使用，并掩盖还剩下多少工作。
- **记住事件拦截。** 对于由消息或批处理文件驱动的系统，拦截层是一个消息路由器或文件拆分器，而不是一个 HTTP 代理，同样的循环依然适用。

## 已知应用

- Fowler 最初的文章描述了来自 Thoughtworks 项目的这种方法，而这家公司后来的“Patterns of Legacy Displacement”系列把它与相关的技术一起编入了目录。
- Sam Newman 的 *Monolith to Microservices* 用一整章来讲解这个模式，包括 HTTP 代理、消息拦截和用户界面组合等变体。
- Microsoft 在 Azure Architecture Center 中把它记录为绞杀者无花果模式，而 AWS 在其关于现代化改造遗留应用程序的规范性指导中描述了它。
- 诸如 NGINX、Envoy 之类的 API 网关和反向代理，以及云上的 API 网关服务，常被用作拦截层。

## 相关模式

- [抽象分支](../抽象分支/)：代码库内部的对应物，在没有外部接缝时在一个接口之后替换一个组件。
- [并行运行](../并行运行/)：让新旧系统并排运行并比较结果，是绞杀者迁移之中的一个验证步骤。
- [大爆炸式重写](../大爆炸式重写/)：这个模式之所以存在就是为了避免的反模式。
- [防腐层](../防腐层/)：在两个系统共存期间，让遗留模型远离新代码。
- [网关路由](../网关路由/)：大多数绞杀者拦截层所依托的路由机制。
- [功能开关](../功能开关/)：驱动按路由的开关和百分比推出。
- [扩展与收缩](../扩展与收缩/)：以兼容的步骤迁移模式和契约，常常需要与之一起使用。
- [变更数据捕获](../变更数据捕获/)：在过渡期间把遗留数据库的变更流式传输给新服务。

## 参考文献与延伸阅读

- Martin Fowler，“Strangler Fig Application”，martinfowler.com，2004 年（2019 年更名）。<https://martinfowler.com/bliki/StranglerFigApplication.html>
- Ian Cartwright、Rob Horn 和 James Lewis，“Patterns of Legacy Displacement”，martinfowler.com。<https://martinfowler.com/articles/patterns-legacy-displacement/>
- Microsoft，“Strangler Fig pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Chris Richardson，“Pattern: Strangler application”，microservices.io。<https://microservices.io/patterns/refactoring/strangler-application.html>
- Sam Newman，*Monolith to Microservices*，O'Reilly，2019 年。第 3 章讲解了绞杀者无花果模式及其变体。
- Michael Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。在遗留代码中寻找接缝的技术。
- Wikipedia，“Strangler fig pattern”。<https://en.wikipedia.org/wiki/Strangler_fig_pattern>
