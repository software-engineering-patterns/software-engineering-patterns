---
title: 微服务底座
slug: 微服务底座
category: microservices
kind: pattern
summary: 把每一个服务都需要的横切管道（配置、日志、健康检查、指标、追踪、关闭）放进一个共享的框架中，使服务代码可以专注于业务逻辑。
aliases:
  - 服务底座
  - 服务默认值
  - Service Chassis
  - Service Defaults
tags:
  - microservices
  - cross-cutting-concerns
  - observability
  - platform-engineering
related:
  - 服务模板
  - 外部化配置
  - 健康端点监控
  - 分布式追踪
  - 日志聚合
  - 应用指标
  - 边车模式
  - 服务网格
---
# 微服务底座

## 概要

微服务底座是一个每一个服务都构建于其上的库或框架，它处理所有服务共有的[横切关注点](https://en.wikipedia.org/wiki/Cross-cutting_concern)：加载配置、结构化日志、健康检查、指标、追踪传播以及优雅关闭。团队编写业务逻辑；底座作为一个普通的依赖，一致地、可升级地提供管道。

## 别名

服务底座（Service Chassis）。有些平台把同样的思想称为“服务默认值”（service defaults，例如 .NET Aspire 的 ServiceDefaults 项目）。

## 意图

通过把重复的基础设施代码打包一次，让启动和运维一个新的服务变得廉价而统一，使每一个服务都获得同样的运维行为，而改进通过一次版本升级就能到达所有服务。

## 问题

你的公司有 40 个服务，并且每个月都会增加几个。每一个服务在能够进入生产环境之前都需要同样的几样东西：从环境变量和一个密钥存储中读取配置，记录带有请求 ID 的 JSON 日志，暴露 `/health/live` 和 `/health/ready`，发布请求计数和延迟，把追踪头传递给下游调用，以及在关闭时排空进行中的请求。

没有共享的代码，每一个团队都要自己编写这些。你最终会有 40 种略有不同的日志格式，所以你的日志平台中的查询需要特殊处理。一半的服务忘记了传播追踪头，所以追踪会在中途断开。三个服务在收到 `SIGTERM` 时没有完成请求就崩溃了，而每一次部署都会产生一阵错误。当安全团队要求你停止记录授权头时，你要打开 40 个拉取请求。

代价不仅仅是重复的劳动。而是你的整个集群的运维行为只能和它最不谨慎的服务一样好，而改进它是一个项目，而不是一次依赖更新。

## 背景与制约因素

- **每一个服务都需要同样的管道。** 关注点的列表很长，而把每一项都做对需要真正的知识（信号处理、追踪上下文格式、指标命名）。
- **一致性在整个集群中都有价值。** 统一的日志、指标和健康端点让仪表板、告警和值班工作变得容易得多。
- **团队希望拥有自主性。** 一个沉重的、固执己见的框架可能会让人感觉像是一个笼子，并拖慢团队。
- **共享的代码会耦合服务。** 一次破坏性的底座发布可能会迫使进行协调的升级，而这正是微服务本应避免的。
- **多语言的集群会成倍地增加工作量。** 一个底座是按语言划分的；三种语言意味着要构建和维护三个底座。
- **有些关注点可以移到进程外。** 一个[边车模式](../边车模式/)或[服务网格](../服务网格/)可以在完全不需要任何库的情况下处理流量层面的关注点。

## 解决方案

为每一种语言构建（或采用）一个框架，每一个服务都把它作为自己的基础。底座拥有启动和关闭，并为那些变化的部分暴露小的、命名良好的钩子：路由、用于就绪检查的依赖，以及特定于服务的配置。

典型的参与者：

- **底座库**：被版本化并发布到你的软件包仓库。它提供配置加载、一个日志记录器、一个指标注册表、追踪、健康端点、错误处理以及生命周期管理。
- **服务代码**：注册路由和就绪检查，并读取有类型的配置。它从不自己解析环境变量或安装信号处理器。
- **平台约定**：底座编码了与平台的约定，例如监听哪个端口、健康端点的路径、日志字段名称，以及关闭的宽限期。

Chris Richardson 把典型的关注点列为[外部化配置](../外部化配置/)、日志、健康检查、指标、[分布式追踪](../分布式追踪/)以及服务发现。在实践中，一个底座常常是一个现有的框架（Spring Boot、Micronaut、Quarkus、Go kit）加上一个设置你的默认值的薄薄的公司层。

## 结构

```mermaid
flowchart TB
    subgraph svc["Inventory service process"]
        code["Business logic: routes, domain code"]
        subgraph chassis["Chassis library (versioned dependency)"]
            cfg["Typed configuration"]
            log["Structured logger + request context"]
            met["Metrics registry"]
            hc["Health endpoints"]
            life["Startup and graceful shutdown"]
        end
        code --> chassis
    end
    chassis --> logs[(Log platform)]
    chassis --> mon[(Metrics backend)]
    lb[Load balancer / orchestrator] --> hc
```

服务代码位于底座之上，并调用底座。底座代表服务与外部世界通信：它发送日志和指标，应答编排器的健康探测，并处理终止信号。升级底座的版本会改变所有这些行为，而无需触及业务代码。

## 示例

下面是一个用于 Node.js 服务的紧凑的底座，只使用标准库编写。它加载并校验配置，创建一个通过 `AsyncLocalStorage` 自动包含请求 ID 的 JSON 日志记录器，对请求进行计数，提供健康端点，并在收到 `SIGTERM` 时排空连接。

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

type Level = "debug" | "info" | "warn" | "error";
const requestContext = new AsyncLocalStorage<{ requestId: string }>();

export interface Logger {
  log(level: Level, message: string, fields?: Record<string, unknown>): void;
}

function createLogger(service: string, version: string): Logger {
  return {
    log(level, message, fields = {}) {
      const ctx = requestContext.getStore();
      process.stdout.write(
        JSON.stringify({ ts: new Date().toISOString(), level, service, version, requestId: ctx?.requestId, message, ...fields }) + "\n",
      );
    },
  };
}

export type ConfigSpec<T> = { [K in keyof T]: (raw: string | undefined) => T[K] };

export const env = {
  string: (fallback?: string) => (raw: string | undefined): string => {
    const value = raw ?? fallback;
    if (value === undefined) throw new Error("missing required setting");
    return value;
  },
  int: (fallback?: number) => (raw: string | undefined): number => {
    const value = raw === undefined ? fallback : Number.parseInt(raw, 10);
    if (value === undefined || Number.isNaN(value)) throw new Error("expected an integer");
    return value;
  },
};

function loadConfig<T>(spec: ConfigSpec<T>): T {
  const result = {} as T;
  const errors: string[] = [];
  for (const key of Object.keys(spec) as (keyof T & string)[]) {
    const envName = key.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
    try {
      result[key] = spec[key](process.env[envName]);
    } catch (error) {
      errors.push(`${envName}: ${(error as Error).message}`);
    }
  }
  if (errors.length > 0) throw new Error(`Invalid configuration: ${errors.join("; ")}`);
  return result;
}

export type Handler<C> = (req: IncomingMessage, ctx: { config: C; logger: Logger }) => Promise<{ status: number; body: unknown }>;

export interface ServiceDefinition<C> {
  name: string;
  version: string;
  config: ConfigSpec<C>;
  routes: Record<string, Handler<C>>; // key: "GET /path"
  readinessChecks?: Record<string, () => Promise<void>>;
  shutdownGraceMs?: number;
}

export async function startService<C extends { port: number }>(def: ServiceDefinition<C>): Promise<void> {
  const logger = createLogger(def.name, def.version);
  const config = loadConfig(def.config);
  const counts = new Map<string, number>();
  let draining = false;

  const send = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  };

  const server = createServer((req, res) => {
    const requestId = req.headers["x-request-id"]?.toString() ?? randomUUID();
    res.setHeader("x-request-id", requestId);
    requestContext.run({ requestId }, async () => {
      const path = (req.url ?? "/").split("?")[0];
      if (path === "/health/live") return send(res, 200, { status: "up" });
      if (path === "/health/ready") {
        if (draining) return send(res, 503, { status: "draining" });
        const results = await Promise.allSettled(
          Object.entries(def.readinessChecks ?? {}).map(async ([n, check]) => { await check(); return n; }),
        );
        const failed = results.filter((r) => r.status === "rejected").length;
        return send(res, failed ? 503 : 200, { status: failed ? "down" : "up" });
      }
      if (path === "/metrics") return send(res, 200, Object.fromEntries(counts));

      const key = `${req.method} ${path}`;
      const handler = def.routes[key];
      const started = performance.now();
      try {
        const result = handler ? await handler(req, { config, logger }) : { status: 404, body: { error: "not found" } };
        send(res, result.status, result.body);
        counts.set(`${key} ${result.status}`, (counts.get(`${key} ${result.status}`) ?? 0) + 1);
      } catch (error) {
        logger.log("error", "unhandled error", { route: key, error: (error as Error).message });
        send(res, 500, { error: "internal error", requestId });
      } finally {
        logger.log("info", "request", { route: key, ms: Math.round(performance.now() - started) });
      }
    });
  });

  const shutdown = (signal: string) => {
    if (draining) return;
    draining = true;
    logger.log("info", "shutting down", { signal });
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(1), def.shutdownGraceMs ?? 20_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  await new Promise<void>((resolve) => server.listen(config.port, resolve));
  logger.log("info", "started", { port: config.port });
}
```

一个构建在底座之上的服务几乎只包含它自己的逻辑：

```typescript
import { startService, env } from "@acme/service-chassis";
import { Pool } from "./db.js"; // the service's own data access

interface InventoryConfig { port: number; databaseUrl: string; lowStockThreshold: number }

// Created before startService runs; the chassis still validates DATABASE_URL at startup.
const pool = new Pool(process.env.DATABASE_URL ?? "");

await startService<InventoryConfig>({
  name: "inventory",
  version: process.env.APP_VERSION ?? "dev",
  config: { port: env.int(8080), databaseUrl: env.string(), lowStockThreshold: env.int(5) },
  readinessChecks: { database: () => pool.ping() },
  routes: {
    "GET /stock/low": async (_req, { config, logger }) => {
      const rows = await pool.query<{ sku: string; onHand: number }>(
        "select sku, on_hand as \"onHand\" from stock where on_hand < $1",
        [config.lowStockThreshold],
      );
      logger.log("debug", "low stock query", { count: rows.length });
      return { status: 200, body: rows };
    },
  },
});
```

当平台团队之后把指标切换到 OpenTelemetry，或者增加对敏感日志字段的编辑时，库存团队只需升级 `@acme/service-chassis` 并重新部署。路由没有任何改动。

## 何时使用

- 你运行着、或者计划运行超过少数几个使用同一种语言的服务。
- 你的运维团队依赖于整个集群中统一的日志、指标和健康端点。
- 新的服务被创建得足够频繁，以至于设置时间变得很重要。
- 你有、或者能够资助一个平台团队，他们会把底座作为一个产品来负责，带有发布说明和支持。
- 诸如配置校验、请求上下文和优雅关闭之类的关注点存在于进程之内，无法委托给基础设施。

## 何时不使用

- 你只有两三个服务。复制几十行代码比维护一个框架更廉价。
- 你的服务是用许多种语言编写的，而没有人能为每一种语言维护一个底座。改为用一个[边车模式](../边车模式/)或[服务网格](../服务网格/)把关注点推到进程外，并让进程内的部分保持最小。
- 底座会开始携带领域逻辑、共享的数据模型或者其他团队的服务的客户端库。这会把它变成一个分布式单体的共享内核。
- 一个成熟的框架已经以合理的默认值覆盖了你的需要。轻量地包装它，而不是构建一个平行的框架。
- 你无法承诺向后兼容。一个频繁出现破坏性变更的底座会迫使各个团队步调一致地升级。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 新的服务带着可用于生产的管道快速启动 | 每种语言一个底座；多语言的集群要付出好几倍的代价 |
| 整个集群中统一的日志、指标、健康检查和关闭 | 共享的依赖耦合了各个服务的升级时间表 |
| 修复和改进通过一次版本升级推出 | 有成长为一个臃肿的、固执己见的框架的风险 |
| 一次性地编码来之不易的运维知识 | 团队可能不理解底座为他们做了什么 |
| 减少了对例行代码的审查负担 | 升级仍然需要每一个服务重新构建和重新部署 |

核心矛盾在于杠杆与耦合之间。一个底座给了平台团队巨大的杠杆：一次变更，每一个服务都得到了改进。同样的机制也把每一个服务都耦合到了那个团队的发布决策上。让底座专注于基础设施，严格地遵循[语义化版本](https://en.wikipedia.org/wiki/Semantic_versioning)，同时支持至少两个主版本，并且永远不要把业务概念放进其中。

## 实现要点

- **底座与模板。** 一个底座是一个你会升级的依赖；一个[服务模板](../服务模板/)是你复制一次的源代码。两者都使用：模板创建一个已经依赖于底座的新服务。
- **让默认值可以被覆盖。** 每一个观点（端口、宽限期、日志级别）都应当有一个合理的默认值和一个逃生舱口。
- **让它保持很小。** 用服务代码需要了解它的程度有多少来衡量底座。避免引入大量的传递依赖。
- **自动化升级。** 依赖更新机器人以及一个显示哪些服务运行着哪个底座版本的集群仪表板，能把升级变成例行的工作。
- **测试契约，而不是内部实现。** 一个启动一个示例服务并检查健康路径、日志字段和关闭行为的测试套件，能在回归到达 40 个服务之前捕捉到它们。
- **决定哪些东西要移到进程外。** 重试、双向 TLS 和流量指标常常更适合放在一个网格中；配置类型化、请求上下文和领域指标需要保留在底座中。

## 已知应用

- Spring Boot 和 Spring Cloud 是典型的 Java 底座，通过 Actuator 提供外部化配置、健康检查和指标，以及服务发现集成。
- Go kit 把自己描述为一个用于 Go 中的微服务的工具包，涵盖日志、指标、追踪和传输方面的关注点。
- Micronaut、Quarkus 和 Dropwizard 在 Java 生态系统中扮演着同样的角色。
- .NET Aspire 生成一个 ServiceDefaults 项目，把共享的遥测、健康检查和弹性默认值应用到每一个服务上。

## 相关模式

- [服务模板](../服务模板/)：被复制一次来启动一个服务；底座是那个模板所引入的依赖。
- [外部化配置](../外部化配置/)：一个底座所提供的核心功能之一。
- [健康端点监控](../健康端点监控/)：底座以一种全集群统一的格式暴露健康端点。
- [分布式追踪](../分布式追踪/)、[日志聚合](../日志聚合/)和[应用指标](../应用指标/)：底座一致地实现的可观测性关注点。
- [边车模式](../边车模式/)：把一些底座关注点移到一个单独的进程中，这可以跨语言工作。
- [服务网格](../服务网格/)：一组接管了网络层面关注点的边车，缩小了底座必须做的事情。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns: With examples in Java*，Manning，2018 年，第 11 章“Developing production-ready services”。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Microservice chassis”，microservices.io。<https://microservices.io/patterns/microservice-chassis.html>
- Chris Richardson，“Pattern: Externalized configuration”，microservices.io。<https://microservices.io/patterns/externalized-configuration.html>
- Sam Newman，*Building Microservices: Designing Fine-Grained Systems*，第 2 版，O'Reilly，2021 年。
- Adam Wiggins，“The Twelve-Factor App”。<https://12factor.net/>
- Spring，“Spring Boot”项目页面。<https://spring.io/projects/spring-boot>
- Go kit 文档。<https://gokit.io/>
- Microsoft，“.NET Aspire service defaults”。<https://aspire.dev/fundamentals/service-defaults/>
- Node.js 文档，“Asynchronous context tracking”。<https://nodejs.org/api/async_context.html>
