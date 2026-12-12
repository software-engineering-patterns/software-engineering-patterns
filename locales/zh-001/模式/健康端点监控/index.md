---
title: 健康端点监控
slug: 健康端点监控
category: resilience
kind: pattern
summary: 暴露专门的端点来报告一个服务实例是否存活和就绪，使负载均衡器、编排器和监控系统可以根据它的健康状况采取行动。
aliases:
  - 健康检查 API
  - 健康检查
  - Health Check API
  - Health Check
tags:
  - observability
  - operations
  - microservices
  - cloud
related:
  - 心跳
  - 合成监控
  - 断路器
  - 优雅降级
  - 减载
  - 故障转移
  - 看门狗定时器
  - 黄金信号
---
# 健康端点监控

## 概要

一个健康端点是一个服务所暴露的小型 URL，例如 `/health/ready`，使它之外的某个东西可以询问“你还好吗？”。负载均衡器用这个答案来路由流量，编排器用它来重启或替换实例，而监控系统用它来发出告警。这个模式起步很简单，却出人意料地容易做错，因为一个设计糟糕的检查可能会把一个小问题变成一次波及整个集群的中断。

## 别名

健康检查 API（Health Check API，Chris Richardson 在 microservices.io 上使用的名称）、健康检查（health check）、存活探针和就绪探针（liveness and readiness probes）。

## 意图

通过让每一个实例以一种廉价的、定义明确的、机器可读的方式报告它自己的健康状况，让基础设施和运维人员可以快速地、自动地检测出不健康的服务实例。

## 问题

一个库存服务作为十二个实例运行在一个负载均衡器后面。在一次网络抖动之后，一个实例失去了它的数据库连接池：现在每一个请求都会在等待 5 秒之后失败，但进程仍在运行，端口仍然是打开的。负载均衡器的默认检查是一次 TCP 连接，而它成功了，所以这个实例继续接收着十二分之一的流量。大约 8% 的库存请求失败了两个小时，直到有人在日志中注意到这个规律。

团队添加了一个 `/health` 端点，它会查询数据库、缓存、定价服务和消息代理，并在其中任何一个失败时返回 `500`。一周之后，定价服务发生了一次短暂的中断。现在每一个库存实例都在同一时刻没有通过它的健康检查。负载均衡器移除了全部十二个实例，而编排器开始循环地重启它们。库存完全宕机了，就因为一个它本可以不依赖的依赖短暂地不可用了。

这两次失败都来自同一个缺口：对于这个实例来说，“健康”意味着什么，以及谁应当根据这个答案采取行动，都没有一个清晰的定义。

## 背景与制约因素

- **在运行并不等同于在工作。** 一个进程可以是存活的、正在监听的，却毫无用处。
- **不同的消费者问的是不同的问题。** 一个编排器想知道是否要重启进程。一个负载均衡器想知道是否要给它发送流量。一个人想要细节。
- **共享的依赖会同时对所有人失败。** 一个包含了一个共享依赖的检查，可能会同时让整个集群退出轮换。
- **检查会持续不断地运行。** 来自好几个负载均衡器、每隔几秒钟一次的探测会增加真实的负载，尤其是当每一次探测都查询一个数据库时。
- **健康检查可能在两个方向上撒谎。** 太浅了，它们会错过真正的失败；太深了，它们会把健康的实例报告为坏的。
- **健康数据可能会泄露信息。** 版本号、主机名和依赖的细节对攻击者很有用。

## 解决方案

暴露回答不同问题的不同端点，并让每一个端点都廉价而具体。

- **存活（Liveness）**（`/health/live`）：“这个进程能够取得进展吗？”它只检查进程内的条件：事件循环是有响应的，没有记录任何致命的内部错误。它从不检查依赖。如果它失败了，编排器会重启进程。
- **就绪（Readiness）**（`/health/ready`）：“这个实例现在应当接收流量吗？”它检查这个实例为了服务请求所需要的东西：启动已经完成、配置已经加载、它自己的连接池可用、没有正在关闭。它检查硬性的、实例本地的依赖，并避开共享的、软性的依赖。如果它失败了，负载均衡器会停止向这个实例路由，但没有任何东西会重启它。
- **启动（Startup）**（可选）：“初始化完成了吗？”它在存活检查开始之前给启动缓慢的服务留出时间。
- **详细健康状况**（`/health`，受保护）：一份关于每一个组件和依赖的完整报告，供仪表板和人使用，永远不用于路由决策。

参与者有：

- **服务实例**：托管端点和检查。
- **健康检查**：每一个测试一个组件的小函数，带有一个超时，以及通过、警告或失败的结果。
- **健康聚合器**：运行检查，短暂地缓存结果，并把它们组合成一个总体状态。
- **探测者**：负载均衡器、诸如 Kubernetes 之类的编排器，以及外部监控。
- **响应者**：根据结果通过路由、重启或告警采取行动的系统。

这个模式是关于一个实例在被询问时报告它自己的状态。[心跳](../心跳/)是基于推送的近亲，在其中一个节点会定期宣告它是存活的。[合成监控](../合成监控/)从外部运行真实的用户旅程，测试的是整个系统而不是一个实例。一个[看门狗定时器](../看门狗定时器/)会重启一个停止发出进展信号的组件，而这正是一个存活探针加上一个编排器所实现的东西。

## 结构

```mermaid
flowchart LR
    LB[Load balancer] -->|GET /health/ready every 5s| S[Service instance]
    O[Orchestrator] -->|GET /health/live every 10s| S
    M[Monitoring] -->|GET /health with token| S
    S --> A[Health aggregator]
    A --> C1[Event loop check]
    A --> C2[DB pool check]
    A --> C3[Cache check]
    A --> C4[Pricing service check]
```

每一个探测者都问它自己的问题。聚合器在后台运行检查，或者带着一个短暂的缓存按需运行，所以探测是廉价的。存活只看进程内的状态。就绪加上了实例自己的数据库连接池。详细的端点包括了一切，包括定价服务，并把它报告为一个警告，而不是一次失败，因为库存在没有最新价格的情况下也可以服务请求。

## 示例

下面的聚合器带着超时并行地运行已注册的检查，缓存结果使频繁的探测保持廉价，并暴露三个有着不同语义的端点。响应格式遵循 IETF 互联网草案“Health Check Response Format for HTTP APIs”中的 `application/health+json` 结构。

```typescript
import { createServer, type ServerResponse } from "node:http";
import { monitorEventLoopDelay } from "node:perf_hooks";

type Status = "pass" | "warn" | "fail";
type Scope = "liveness" | "readiness" | "detail";

interface CheckResult {
  status: Status;
  observedValue?: number;
  observedUnit?: string;
  output?: string;
  time: string;
}

interface HealthCheck {
  name: string;
  scope: Scope; // the narrowest endpoint this check belongs to
  critical: boolean; // fail versus warn when the check does not pass
  timeoutMs: number;
  run: () => Promise<Omit<CheckResult, "time">>;
}

const SCOPE_ORDER: Record<Scope, number> = { liveness: 0, readiness: 1, detail: 2 };

export class HealthAggregator {
  private readonly checks: HealthCheck[] = [];
  private cache = new Map<string, { result: CheckResult; at: number }>();
  private shuttingDown = false;

  constructor(private readonly cacheTtlMs = 2_000) {}

  register(check: HealthCheck): this {
    this.checks.push(check);
    return this;
  }

  beginShutdown(): void {
    this.shuttingDown = true; // readiness fails first, so traffic drains before exit
  }

  async evaluate(scope: Scope): Promise<{ status: Status; checks: Record<string, CheckResult[]> }> {
    const selected = this.checks.filter((c) => SCOPE_ORDER[c.scope] <= SCOPE_ORDER[scope]);
    const results = await Promise.all(selected.map(async (c) => [c, await this.runCached(c)] as const));

    let status: Status = "pass";
    if (scope !== "liveness" && this.shuttingDown) status = "fail";
    for (const [check, result] of results) {
      if (result.status === "fail" && check.critical) status = "fail";
      else if (result.status !== "pass" && status === "pass") status = "warn";
    }
    const checks = Object.fromEntries(results.map(([c, r]) => [c.name, [r]]));
    return { status, checks };
  }

  private async runCached(check: HealthCheck): Promise<CheckResult> {
    const hit = this.cache.get(check.name);
    if (hit && Date.now() - hit.at < this.cacheTtlMs) return hit.result;

    let result: CheckResult;
    try {
      const outcome = await Promise.race([
        check.run(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`timed out after ${check.timeoutMs} ms`)), check.timeoutMs),
        ),
      ]);
      result = { ...outcome, status: outcome.status === "fail" && !check.critical ? "warn" : outcome.status, time: new Date().toISOString() };
    } catch (error) {
      result = { status: check.critical ? "fail" : "warn", output: String(error), time: new Date().toISOString() };
    }
    this.cache.set(check.name, { result, at: Date.now() });
    return result;
  }
}
```

现在库存服务把它接入进来。事件循环检查是唯一的存活检查。数据库连接池是一个关键的就绪检查。定价服务只出现在详细报告中，作为一个非关键的警告。

```typescript
const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

const health = new HealthAggregator()
  .register({
    name: "eventloop:delay",
    scope: "liveness",
    critical: true,
    timeoutMs: 100,
    run: async () => {
      const p99Ms = loopDelay.percentile(99) / 1e6;
      loopDelay.reset();
      return { status: p99Ms < 2_000 ? "pass" : "fail", observedValue: p99Ms, observedUnit: "ms" };
    },
  })
  .register({
    name: "postgres:connections",
    scope: "readiness",
    critical: true,
    timeoutMs: 500,
    run: async () => {
      await db.query("SELECT 1");
      return { status: "pass", observedValue: db.idleCount, observedUnit: "idle connections" };
    },
  })
  .register({
    name: "pricing:responseTime",
    scope: "detail",
    critical: false,
    timeoutMs: 1_000,
    run: async () => {
      const started = performance.now();
      const response = await fetch("https://pricing.internal/health/ready");
      return { status: response.ok ? "pass" : "fail", observedValue: performance.now() - started, observedUnit: "ms" };
    },
  });

function send(res: ServerResponse, body: { status: Status } & Record<string, unknown>): void {
  res.writeHead(body.status === "fail" ? 503 : 200, {
    "content-type": "application/health+json",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

createServer(async (req, res) => {
  switch (req.url) {
    case "/health/live":
      return send(res, { status: (await health.evaluate("liveness")).status });
    case "/health/ready":
      return send(res, { status: (await health.evaluate("readiness")).status });
    case "/health":
      if (req.headers.authorization !== `Bearer ${process.env.HEALTH_TOKEN}`) {
        res.writeHead(401).end();
        return;
      }
      return send(res, { ...(await health.evaluate("detail")), version: "1", releaseId: process.env.RELEASE_ID });
    default:
      res.writeHead(404).end();
  }
}).listen(8081);

process.on("SIGTERM", () => {
  health.beginShutdown();
  setTimeout(() => process.exit(0), 15_000); // let the load balancer notice and drain
});

declare const db: { query(sql: string): Promise<unknown>; idleCount: number };
```

有几个细节承载着这个设计。一次定价中断会把详细报告变为 `warn`，但永远不会影响就绪，所以集群保持在轮换中。公共的探测端点只返回一个状态，而完整的报告需要一个令牌。而在关闭时，就绪会先失败，而存活保持绿色，所以负载均衡器会在进程退出之前排空连接。

在 Kubernetes 中，你把一个 `livenessProbe` 指向 `/health/live`，并带有一个宽松的失败阈值，把一个 `readinessProbe` 指向 `/health/ready`，并带有一个更紧的阈值。云负载均衡器把就绪路径作为它们的目标健康检查。

## 何时使用

- 实例运行在一个可以绕过不健康实例进行路由的负载均衡器或服务网格之后。
- 一个编排器管理着你的进程，并且可以重启或替换它们。
- 一个进程可能是存活的却无法提供服务，例如在失去一个连接池或陷入一次死锁之后。
- 你需要一个关于实例和依赖健康状况的、一致的、机器可读的视图，用于仪表板和告警。
- 你使用滚动或蓝绿策略进行部署，而这些策略会等待新的实例就绪。

## 何时不使用

- 作为你唯一的监控。健康端点从内部看到的是一个实例；[合成监控](../合成监控/)和[黄金信号](../黄金信号/)显示的是用户所体验到的东西。
- 用就绪或存活探针检查共享的、软性的依赖。这会把一次依赖抖动变成一次波及整个集群的中断。
- 对于短时间运行的批处理作业或无服务器函数，在那里平台已经在追踪调用的成功情况，并且没有需要路由的流量。
- 在每一次探测上进行昂贵的检查，例如针对一张大表运行一次真实的查询。缓存结果，或者转而检查更廉价的代理指标。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 不健康的实例会被自动移除或重启 | 范围划定得不好的检查可能会移除健康的实例，或者一次性移除所有实例 |
| 支持安全的滚动部署和优雅关闭 | 探测会增加负载，并且本身就可能是一个失败的来源 |
| 给出一个标准的、机器可读的健康视图 | 浅的检查可能会在用户看到错误时报告健康 |
| 把“重启我”与“不要给我发送流量”分离开来 | 如果被公开暴露，详细的端点可能会泄露内部信息 |
| 有框架支持时添加起来很廉价 | 调优间隔和阈值需要细心和真实的事故经验 |

核心矛盾在于深度与爆炸半径之间。一个深的检查能捕获更多真正的问题，而它所包含的每一个依赖，都是整个集群可能同时没有通过检查的又一个理由。Amazon 的指南是失败时放行：当一个组中的每一个实例看起来都不健康时，负载均衡器应当继续向所有实例而不是不向任何实例路由，因为一次普遍的失败更有可能是一个糟糕的检查，而不是一次普遍的中断。让路由决策基于本地的、实例特定的信号，并把依赖的健康状况推送到仪表板和告警中，在那里一个人或者一个[断路器](../断路器/)可以带着更多的上下文对它采取行动。

## 实现要点

- **永远不要因为一个依赖失败而重启。** 因为一个进程的数据库宕机而重启它，只会给数据库增加启动负载。
- **使用宽松的存活阈值。** 一个在负载之下很忙的进程并没有死。在一次尖峰期间重启它，会在你最需要容量的时候减少容量，并且可能会引发级联。
- **让探测不受减载的影响。** 在[减载](../减载/)中把探测请求当作关键的，或者在一个单独的端口上提供它们，使一个繁忙的实例看起来不会像是死了。
- **单独报告降级。** 一个处于[优雅降级](../优雅降级/)模式中的服务仍然在提供服务；报告 `warn`，而不是 `fail`。
- **缓存并限制检查。** 给每一个检查一个超时，并把结果缓存一两秒钟。
- **保护详细的端点。** 要求认证，或者把它绑定到一个内部网络上。
- **测试失败场景。** 在预发布环境中弄坏一个依赖，并确认哪些端点发生了变化，以及基础设施接下来会做什么。

## 已知应用

- Kubernetes 的存活、就绪和启动探针。
- Spring Boot Actuator 的 `health` 端点，带有存活和就绪分组。
- ASP.NET Core 的健康检查中间件，带有基于标签的过滤，用于分离不同的端点。
- gRPC 健康检查协议 `grpc.health.v1.Health`。
- 诸如 AWS Elastic Load Balancing 和 Azure Load Balancer 之类的云负载均衡器，它们只向通过了所配置的健康检查的目标进行路由。

## 相关模式

- [心跳](../心跳/)：基于推送的存活信号，常常在集群内部代替轮询使用。
- [合成监控](../合成监控/)：从外部测试用户旅程，补充实例层面的检查。
- [断路器](../断路器/)：在调用时对依赖的失败作出反应；在详细报告中发布它的状态。
- [优雅降级](../优雅降级/)：降级的实例应当报告 `warn` 并保持在轮换中。
- [减载](../减载/)：绝不能卸载那些让实例保持在轮换中的探测。
- [故障转移](../故障转移/)：通常是由健康检查触发的。
- [看门狗定时器](../看门狗定时器/)：重启一个停止取得进展的组件，这是一个存活探针所扮演的角色。
- [黄金信号](../黄金信号/)：健康检查无法取代的面向用户的指标。

## 参考文献与延伸阅读

- Microsoft，“Health Endpoint Monitoring pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Chris Richardson，“Pattern: Health Check API”，microservices.io。<https://microservices.io/patterns/observability/health-check-api.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。<https://www.manning.com/books/microservices-patterns>
- David Yanacek，“Implementing health checks”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/implementing-health-checks/>
- Kubernetes 文档，“Configure Liveness, Readiness and Startup Probes”。<https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Irakli Nadareishvili，“Health Check Response Format for HTTP APIs”，IETF 互联网草案（已过期，不是 RFC）。<https://datatracker.ietf.org/doc/draft-inadarei-api-health-check/>
- gRPC 文档，“Health Checking”。<https://grpc.io/docs/guides/health-checking/>
- Microsoft，“Health checks in ASP.NET Core”。<https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/health-checks>
- Spring Boot 参考文档，“Endpoints”（Actuator）。<https://docs.spring.io/spring-boot/reference/actuator/endpoints.html>
