---
title: 蓝绿部署
slug: 蓝绿部署
category: devops
kind: pattern
summary: 运行两个完全相同的生产环境，把新版本部署到空闲的那一个，然后一次性地把所有流量切换到它上面，同时让旧的那一个随时准备好进行即时回滚。
aliases:
  - 蓝/绿发布
  - 红黑部署
  - Blue/Green Release
  - Red-Black Deployment
tags:
  - deployment
  - release-engineering
  - zero-downtime
  - rollback
related:
  - 金丝雀发布
  - 滚动部署
  - 功能开关
  - 持续交付
  - 不可变基础设施
  - 健康端点监控
  - 暗发布
  - 部署流水线
---
# 蓝绿部署

## 概要

蓝绿部署保留两个尽你所能做到完全相同的生产环境。一个（比如说蓝色）为所有的实时流量提供服务，而另一个（绿色）接收新的发布，在原地进行测试，然后通过一次路由器切换接管所有的流量。如果出了任何问题，你就切换回去，而旧的版本仍然在那里，处于预热状态，并且没有被动过。

## 别名

蓝/绿发布（Blue/Green Release）。Netflix 在它的 Spinnaker 工具中让“红/黑”这个名称在同一个思想上流行开来；有些团队也说“A/B 环境”，这很容易与 [a-b-测试](../a-b-测试/)相混淆，最好避免使用。

## 意图

让发布的那一刻成为一次廉价的、快速的、可逆的路由变化，而不是一次缓慢的原地升级，使你获得接近于零的[停机时间](https://en.wikipedia.org/wiki/Downtime)，以及一次只需几秒钟而不是需要重新部署的回滚。

## 问题

设想一个在星期二晚上进行部署的在线杂货服务。部署脚本在每一台服务器上停止订单服务，复制新的文件，运行一次[模式迁移](https://en.wikipedia.org/wiki/Schema_migration)，然后再次启动服务。在十分钟里，顾客看到的都是错误。然后，在某一个星期二，新的构建在结账总额中有一个缺陷，只有在真实的购物车中才会显现出来。团队决定回滚，这意味着要反向运行同样缓慢的流程：停止、复制旧的文件、启动。回滚又花了十五分钟，在此期间，一半的服务器运行一个版本，另一半运行另一个版本，而没有人确切地知道哪个是哪个。

这里有两件事情令人痛苦。发布本身造成了一次中断，而发布又无法被快速地撤销。两者都来自同一个根源：新版本被安装在旧版本之上，安装在正在为顾客提供服务的地方。从来没有一个时刻，新版本在顾客依赖于它之前已经完全运行起来并经过了验证；也从来没有一个时刻，在切换之后旧版本仍然完好无损。

## 背景与制约因素

- **用户期望服务保持在线。** 对于全球性的产品，凌晨 2 点的维护窗口越来越难以被接受。
- **回滚的速度比回滚的优雅更重要。** 当结账坏掉时，每一分钟都在花钱。“重新部署上一个版本”太慢了。
- **生产环境是唯一真正的测试。** 预发布环境从来都不能完全匹配生产环境的配置、数据或网络，所以你希望在顾客访问之前，在真实的环境中测试新的构建。
- **基础设施要花钱。** 两个完整的生产环境在一次发布期间会让计算账单大致翻倍，如果你让两者都一直运行，则是永久性地翻倍。
- **状态不容易复制。** 无状态的应用服务器很容易克隆。数据库、缓存、队列和用户会话则由两个环境共享，并且必须同时与两个版本一起工作。
- **混合的版本令人困惑。** 一次原地升级会留下一段时期，其中一些服务器运行旧的代码，一些运行新的代码；许多团队更喜欢一次单一的、原子性的切换。

## 解决方案

为系统的无状态部分配置两个完整的环境：应用服务器、工作进程以及它们的配置。在它们之前放置一个路由器：一个[负载均衡器](https://en.wikipedia.org/wiki/Load_balancing_(computing))、一个[反向代理](https://en.wikipedia.org/wiki/Reverse_proxy)、一条 DNS 记录，或者一条服务网格路由。在任何时刻，恰好有一个环境是在线的。

一次发布是这样进行的：

1. 把新版本部署到空闲的环境（绿色）中。没有顾客流量会到达它。
2. 预热它并验证它：健康检查、冒烟测试，也许还有通过一个请求头路由到它上面的内部用户。
3. 切换路由器，使所有新的流量都流向绿色。蓝色停止接收新的请求，并完成那些正在处理中的请求。
4. 观察指标。如果出了问题，把路由器切换回蓝色。
5. 一旦你有了信心，蓝色就变成了空闲的环境，以及下一次发布的目标。

参与者有：

- **两个环境**：可以互换的技术栈，由同样的镜像和配置构建而成，只在版本上有所不同。
- **路由器**：决定哪一个环境在线的那一个开关。
- **切换控制器**：验证空闲环境并切换路由器的自动化（通常是一个[部署流水线](../部署流水线/)阶段）。
- **共享状态**：两个环境都使用的数据库和其他存储，与两个版本都保持兼容。

与[滚动部署](../滚动部署/)的关键区别在于，新版本在任何顾客看到它之前就已经是完整的并且经过了验证，而切换是一次性完成的。与[金丝雀发布](../金丝雀发布/)的关键区别在于，蓝绿部署一步就移动 100% 的流量；而金丝雀先移动一小部分并进行观察。许多团队会把它们结合起来：部署到绿色，把 5% 的流量发送到那里，然后再切换剩下的部分。

## 结构

```mermaid
flowchart LR
    Users[Users] --> Router{Router}
    Router -- live --> Blue[Blue environment v1]
    Router -. idle .-> Green[Green environment v2]
    Pipeline[Cutover controller] -- deploy and verify --> Green
    Pipeline -- flip --> Router
    Blue --> DB[(Shared database)]
    Green --> DB
```

用户始终与路由器交谈。切换控制器在蓝色提供流量服务的同时把 v2 部署到绿色，直接验证绿色（绕过路由器或者使用一条私有路由），然后切换路由器。两个环境读写同一个数据库，这就是为什么模式的变化必须与两个版本都兼容。在切换之后，蓝色变为空闲，成为回滚的目标，之后又成为下一次发布的目标。

## 示例

应用这一侧需要两样东西：一个报告它的版本、并在预热完成之前拒绝流量的就绪端点，以及优雅的关闭，使正在处理中的请求在路由器移走时能够完成。切换控制器是一个由流水线运行的小型 TypeScript 程序。

```typescript
import { createServer } from "node:http";

const version = process.env.APP_VERSION ?? "unknown";
const color = process.env.ENV_COLOR ?? "unknown"; // "blue" or "green"
let ready = false;
let draining = false;

async function warmUp(): Promise<void> {
  await loadPriceCatalogIntoCache(); // avoid cold-cache latency right after cutover
  await openDatabasePool();
  ready = true;
}

const server = createServer((req, res) => {
  if (req.url === "/healthz/ready") {
    const ok = ready && !draining;
    res.writeHead(ok ? 200 : 503, { "content-type": "application/json" });
    res.end(JSON.stringify({ version, color, ready: ok }));
    return;
  }
  handleOrderRequest(req, res);
});

process.on("SIGTERM", () => {
  draining = true; // router health checks now fail, so no new requests arrive
  server.close(() => process.exit(0)); // in-flight requests finish first
  setTimeout(() => process.exit(1), 30_000).unref();
});

server.listen(8080, () => void warmUp());

declare function loadPriceCatalogIntoCache(): Promise<void>;
declare function openDatabasePool(): Promise<void>;
declare function handleOrderRequest(req: unknown, res: unknown): void;
```

控制器验证空闲的环境，切换路由器，在几分钟之内观察错误率，并在它上升时自动地切换回去。

```typescript
type Color = "blue" | "green";

interface Router {
  liveColor(): Promise<Color>;
  pointTo(color: Color): Promise<void>; // for example, swap a load balancer target group
}

interface Metrics {
  errorRate(color: Color, windowSeconds: number): Promise<number>; // 0..1
}

interface CutoverOptions {
  expectedVersion: string;
  baseUrl: Record<Color, string>; // private URLs that bypass the router
  smokeTests: Array<(baseUrl: string) => Promise<void>>;
  maxErrorRate: number;
  watchMinutes: number;
}

const other = (c: Color): Color => (c === "blue" ? "green" : "blue");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function blueGreenCutover(router: Router, metrics: Metrics, opts: CutoverOptions): Promise<Color> {
  const live = await router.liveColor();
  const idle = other(live);
  const idleUrl = opts.baseUrl[idle];

  const health = await fetch(`${idleUrl}/healthz/ready`, { signal: AbortSignal.timeout(5_000) });
  const body = (await health.json()) as { version: string; ready: boolean };
  if (!health.ok || !body.ready || body.version !== opts.expectedVersion) {
    throw new Error(`${idle} is not ready with ${opts.expectedVersion} (reports ${body.version})`);
  }
  for (const test of opts.smokeTests) await test(idleUrl);

  await router.pointTo(idle);
  console.info(`cutover: ${live} -> ${idle} (${opts.expectedVersion})`);

  for (let minute = 0; minute < opts.watchMinutes; minute++) {
    await sleep(60_000);
    const rate = await metrics.errorRate(idle, 60);
    if (rate > opts.maxErrorRate) {
      await router.pointTo(live); // the old version is still running, so this is instant
      throw new Error(`rolled back to ${live}: error rate ${(rate * 100).toFixed(2)}%`);
    }
  }
  return idle;
}

// Usage in a pipeline step
const smokeTests = [
  async (url: string) => {
    const res = await fetch(`${url}/api/catalog/items?limit=1`);
    if (!res.ok) throw new Error(`catalog smoke test failed: ${res.status}`);
  },
  async (url: string) => {
    const res = await fetch(`${url}/api/carts/quote`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-synthetic": "true" },
      body: JSON.stringify({ items: [{ sku: "APPLE-1KG", quantity: 2 }] }),
    });
    if (!res.ok) throw new Error(`quote smoke test failed: ${res.status}`);
  },
];

declare const loadBalancerRouter: Router;
declare const prometheusMetrics: Metrics;

await blueGreenCutover(loadBalancerRouter, prometheusMetrics, {
  expectedVersion: "2026.12.11-3",
  baseUrl: { blue: "http://orders-blue.internal", green: "http://orders-green.internal" },
  smokeTests,
  maxErrorRate: 0.01,
  watchMinutes: 10,
});
```

`Router` 背后的基础设施各不相同。在一个云负载均衡器上，它通常是一条交换目标组的监听器规则。在 Kubernetes 中，它可以是一个 Service，其标签选择器从 `color: blue` 变为 `color: green`。使用 DNS 时，它是一次记录的变化，这是最慢的选项，因为客户端和解析器会在记录的生存时间内缓存答案。

## 何时使用

- 你需要具有接近于零的停机时间、并且回滚以秒来计量的发布。
- 你的应用层是无状态的，或者它的状态位于能够同时为两个版本提供服务的共享存储中。
- 你希望在顾客到来之前针对真实的生产环境运行冒烟测试。
- 你更喜欢一次性的切换，而不是一段混合版本的时期，例如因为两个版本在一个你无法使之兼容的协议细节上存在分歧。
- 你负担得起（或者可以临时租用）应用层的第二个副本。

## 何时不使用

- 当一个模式或数据的变化无法做到向后兼容时。两个环境共享数据库，所以旧的版本在迁移之后必须继续工作，否则回滚就是一句空话。
- 当系统主要是有状态的时候：大量的内存状态、具有黏性的长期连接，或者无法快速克隆的本地磁盘。
- 当容量翻倍负担不起，并且没有可以借用的弹性容量时。[滚动部署](../滚动部署/)只需很少的备用容量就能原地升级。
- 当你需要把一次糟糕发布的影响范围限制在一小部分用户上时。蓝绿部署会一次性地暴露所有人；使用[金丝雀发布](../金丝雀发布/)。
- 当风险在于一个功能，而不在于二进制文件时。打开和关闭一个功能是[功能开关](../功能开关/)的工作，根本不需要切换环境。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 接近于零停机时间的切换 | 在发布期间需要多达两倍的基础设施 |
| 回滚是一次路由器切换，而不是一次重新部署 | 数据库和其他共享状态必须支持两个版本 |
| 新版本在用户到来之前就在生产环境中经过了验证 | 如果验证漏掉了一次糟糕的发布，每一个用户都会同时受到影响 |
| 没有一段由混合版本为用户提供服务的时期 | 长期连接和会话必须被排空或迁移 |
| 简单的心智模型：一个开关，两种状态 | 如果不是每一次都重新构建，空闲环境可能会与在线环境产生偏离 |

核心矛盾在于回滚的速度与暴露的范围之间。蓝绿部署给了你尽可能快的撤销手段，但切换会把所有用户同时暴露给新版本，所以一个冒烟测试漏掉的缺陷会影响每一个人，直到有人注意到为止。答案通常是缩短注意到问题所需的时间：在切换之后自动地观察指标，就像示例中那样，而在风险更高的系统中，在完全切换之前，在绿色上进行一个简短的金丝雀阶段。

## 实现要点

- **单独对待数据库。** 使用 Danilo Sato 称之为[并行变更](https://martinfowler.com/bliki/ParallelChange.html)（parallel change）的扩展与收缩方法：先添加新的列和表，部署能够同时处理两种形状的代码，进行切换，并且只在后来的一次发布中、在不再需要回滚之后，才移除旧的结构。
- **排空连接。** 在切换之后，旧的环境应当让它的就绪检查失败，停止接受新的连接，并完成正在处理中的工作。WebSocket 和长轮询需要一种显式的重新连接策略。
- **不要让空闲环境腐烂。** 在每一次发布时从同样的镜像重新构建它（参见[不可变基础设施](../不可变基础设施/)）。一个闲置了一个月并被手工调整过的环境，不是一个安全的回滚目标。
- **把会话保存在环境之外。** 把会话存储在一个共享的存储中，或者使用签名的令牌；否则切换会让每个人都被登出。
- **注意后台工作进程。** 两个环境中的队列消费者会很乐意处理同一个队列。要么在切换之前停止空闲环境的工作进程，要么确保两个版本以同样的方式处理消息。
- **在可能的情况下，避免使用 DNS 进行切换。** 忽略生存时间的客户端会在几分钟甚至几个小时里继续访问旧的环境。
- **测试回滚的路径。** 在一次预发布演练中来回切换；一次从来没有被演练过的回滚，恰恰会在你需要它的时候失败。

## 已知应用

- AWS 发布了一份关于蓝/绿部署的白皮书，而 AWS CodeDeploy 和 Elastic Beanstalk 都支持蓝/绿部署类型。
- Azure App Service 的部署槽让你可以部署到一个预发布槽，然后把它与生产环境交换。
- Spinnaker 的“红/黑”部署策略为云服务器组实现了这个模式。
- Argo Rollouts 为 Kubernetes 提供了一种带有预览 Service 和活动 Service 的蓝绿策略。
- Cloud Foundry 的文档描述了使用两个应用之间的路由映射进行的蓝绿部署。

## 相关模式

- [金丝雀发布](../金丝雀发布/)：先移动一小部分流量，而不是一次性全部移动；常常与蓝绿部署结合使用。
- [滚动部署](../滚动部署/)：原地逐批地替换实例，需要的备用容量更少，回滚也更慢。
- [功能开关](../功能开关/)：把发布一个功能与部署代码分离开来；蓝绿部署则把部署代码与暴露它分离开来。
- [暗发布](../暗发布/)：在生产环境中运行新的代码路径，而用户看不到结果。
- [不可变基础设施](../不可变基础设施/)：让每一个环境都成为一次全新的、可重现的构建，这让蓝色和绿色保持真正的相同。
- [健康端点监控](../健康端点监控/)：提供切换所依赖的就绪信号。
- [持续交付](../持续交付/)：蓝绿部署在其中被描述为一种核心发布技术的实践。
- [部署流水线](../部署流水线/)：承载切换和回滚的自动化。

## 参考文献与延伸阅读

- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。它对部署和发布应用的讨论把这个模式介绍给了广大的读者。<https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Martin Fowler，“BlueGreenDeployment”，martinfowler.com，2010 年。<https://martinfowler.com/bliki/BlueGreenDeployment.html>
- Danilo Sato，“ParallelChange”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/ParallelChange.html>
- Amazon Web Services，“Blue/Green Deployments on AWS”，AWS 白皮书。<https://docs.aws.amazon.com/whitepapers/latest/blue-green-deployments/welcome.html>
- Microsoft，“Set up staging environments in Azure App Service”。<https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots>
- Argo Rollouts 文档。<https://argo-rollouts.readthedocs.io/en/stable/>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。讨论了零停机部署和模式兼容性。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia，“Blue–green deployment”。<https://en.wikipedia.org/wiki/Blue-green_deployment>
