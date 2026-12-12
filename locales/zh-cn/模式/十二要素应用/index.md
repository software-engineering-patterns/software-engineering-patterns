---
title: 十二要素应用
slug: 十二要素应用
category: cloud
kind: pattern
summary: 用于构建能够干净地部署到云平台上的服务的十二项实践：把配置保存在环境中，让进程保持无状态且可丢弃，让后端服务可以替换，并把构建与发布分开。
aliases:
  - 12 要素应用
  - 十二要素
  - 12-Factor App
  - The Twelve Factors
tags:
  - cloud-native
  - deployment
  - configuration
  - operations
  - portability
related:
  - 外部化配置
  - 一次构建-多次部署
  - 不可变基础设施
  - 自动扩缩容
  - 日志聚合
  - 结构化日志
  - 微服务底座
  - 密钥管理
---
# 十二要素应用

## 概要

[十二要素应用](https://en.wikipedia.org/wiki/Twelve-Factor_App_methodology)是一组十二项实践，由 Adam Wiggins 和他在 Heroku 的同事们于 2011 年写下，用于构建平台可以在没有特殊处理的情况下构建、配置、运行、扩展和替换的网络服务。它的核心做法是：每个应用一个代码库，显式的依赖，配置存放在环境中，后端服务作为附加的资源，严格分离构建、发布和运行，无状态且可丢弃的进程，以及把日志作为事件流。“云原生”在实践中的大部分含义都可以追溯到它。

## 别名

12 要素应用（12-Factor App）、十二要素（the twelve factors）。Kevin Hoffman 的 *Beyond the Twelve-Factor App* 把这个列表扩展到了十五项，增加了 API 优先、遥测以及认证和授权。

## 意图

通过移除对一台特定的机器、一个特定的配置文件或一个特定实例的内存的每一个隐藏的依赖，让一个应用程序可以在环境和提供商之间移植，可以安全地持续部署，并且能够通过运行更多的副本来进行扩展。

## 问题

一个订阅计费服务最初运行在两台手工搭建的虚拟机上。它能工作，但每一次变更都是一次大事。配置存放在 `config/production.json` 中，连同数据库密码一起被提交到了仓库里。预发布环境使用一个不同的文件，由某个人在服务器上手工编辑。这个服务把发票写到本地磁盘上的 `/var/app/invoices`，并把日志写到 `/var/log/billing.log`，由一个 cron 作业进行轮转。用户会话被保存在进程内存中，所以负载均衡器需要粘性会话。一个夜间清理任务只作为服务器 1 上的一个 cron 作业运行，来自一个不在仓库中的脚本。

团队希望迁移到容器，并在一个负载均衡器后面运行五个实例。这些习惯中的每一个都会因此失效：镜像不能包含生产环境的密钥，在一个实例上写入的发票对其他实例是不可见的，日志会在一个容器被替换时消失，会话会在一个实例被横向收缩时丢失，而没有人能说清楚清理作业运行的是哪段代码。这个应用程序并不糟糕；它只是假定自己拥有一台特定的、长期存在的机器。

## 背景与制约因素

- **平台会随意地替换进程。** 编排器和[自动扩缩容](../自动扩缩容/)会在任何时候启动、停止和移动实例。
- **同一个构建必须在各处运行。** 开发、预发布和生产环境之间应当只在配置上有所不同。
- **密钥绝不能存放在代码中。** 仓库会被复制、派生和泄露。
- **团队频繁地部署。** 每一次部署都应当是例行的、可撤销的，并且在机制上是完全相同的。
- **开发人员希望本地环境保持一致。** 只因为生产环境使用了一个不同的数据库或队列才出现的缺陷，代价是很高的。
- **真实的系统是有状态的。** 总得有某个东西来持有会话、文件和数据；问题在于放在哪里。
- **这些要素是来自一个平台的观点。** 其中有些，例如一切都使用环境变量，在大规模下会显得吃力。

## 解决方案

把这十二个要素作为设计约束来应用：

1. **代码库**：每个应用一个代码库，在版本控制中跟踪，并被部署许多次。共享的代码变成一个库。
2. **依赖**：显式地声明所有的依赖（一个锁文件）并隔离它们；永远不要依赖系统范围的软件包。
3. **配置**：把部署之间变化的所有东西存放在环境中，而不是代码中。
4. **后端服务**：把数据库、队列、缓存和邮件服务视为由 URL 标识的附加资源，无需改动代码即可替换。
5. **构建、发布、运行**：一次性构建一个工件，把它与配置结合起来形成一个不可变的、有编号的发布，然后运行发布；永远不要在运行时给代码打补丁。
6. **进程**：把应用作为不共享任何东西的无状态进程来运行；持久的状态进入后端服务。
7. **端口绑定**：应用是自包含的，并通过绑定到一个端口来导出它的服务。
8. **并发**：通过运行更多的进程来横向扩展，为不同的工作负载使用不同的进程类型（Web、工作者）。
9. **易处理**：快速启动，在收到 `SIGTERM` 时优雅地关闭，并能容忍突然死亡。
10. **开发/生产一致**：在时间、人员和工具上让开发、预发布和生产环境尽可能地相似。
11. **日志**：把日志作为一个无缓冲的事件流写到标准输出；由环境来路由和存储它们。
12. **管理进程**：把一次性的任务（迁移、清理）作为与应用来自同一个发布和配置的进程来运行。

参与者有应用程序、运行它的平台（它提供配置并路由日志）、它所附加的后端服务，以及把提交转变为发布的部署流水线。

## 结构

```mermaid
flowchart LR
    Repo[(Codebase)] --> Build[Build: artifact v42]
    Build --> Release[Release 118 = artifact v42 + config]
    Config[Environment config] --> Release
    Release --> Web1[web process]
    Release --> Web2[web process]
    Release --> Worker[worker process]
    Release --> Admin[one-off admin process]
    Web1 & Web2 & Worker & Admin -->|URLs from config| BS[(Backing services: database, queue, object storage)]
    Web1 & Web2 & Worker & Admin -->|stdout| Logs[Log router]
```

一次提交产生一个构建工件。把它与一个环境的配置结合起来就得到了一个发布，这个发布是不可变的，并有一个你可以回滚到的标识符。平台根据需要从那个发布运行每一种类型的任意多个进程。每一个进程都通过配置找到它的后端服务，不在本地保存任何重要的东西，并把日志写到标准输出供平台收集。管理任务作为同一个发布的短期进程运行，所以它们看到的代码和配置与应用是一样的。

## 示例

下面是围绕着对代码影响最大的那些要素重新改造后的计费服务：配置（III）、后端服务（IV）、进程和端口绑定（VI、VII）、易处理（IX）、日志（XI）以及管理进程（XII）。首先，配置在启动时从环境中读取一次并进行校验，而失败是立即的、响亮的。

```typescript
export interface Config {
  port: number;
  databaseUrl: URL;
  queueUrl: URL;
  invoiceBucketUrl: URL;
  logLevel: "debug" | "info" | "warn" | "error";
  shutdownGraceMs: number;
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const logLevel = env.LOG_LEVEL ?? "info";
  if (!["debug", "info", "warn", "error"].includes(logLevel)) throw new Error(`Invalid LOG_LEVEL ${logLevel}`);
  return {
    port: Number.parseInt(env.PORT ?? "8080", 10),
    databaseUrl: new URL(required(env, "DATABASE_URL")),
    queueUrl: new URL(required(env, "QUEUE_URL")),
    invoiceBucketUrl: new URL(required(env, "INVOICE_BUCKET_URL")),
    logLevel: logLevel as Config["logLevel"],
    shutdownGraceMs: Number.parseInt(env.SHUTDOWN_GRACE_MS ?? "10000", 10),
  };
}

// Factor XI: one JSON event per line on stdout. Routing and retention are the platform's job.
export function log(level: Config["logLevel"], message: string, fields: Record<string, unknown> = {}): void {
  process.stdout.write(JSON.stringify({ time: new Date().toISOString(), level, message, release: process.env.RELEASE_ID, ...fields }) + "\n");
}
```

Web 进程绑定它自己的端口，不在本地保存任何会话或文件状态，并在收到 `SIGTERM` 时进行排空。发票进入对象存储，会话进入数据库，两者都通过来自配置的 URL 访问，所以任何实例都可以服务任何请求。

```typescript
import { createServer } from "node:http";

export interface InvoiceStore { put(invoiceId: string, pdf: Uint8Array): Promise<void> }
export interface BillingDb {
  createInvoice(customerId: string, amountCents: number): Promise<{ id: string; pdf: Uint8Array }>;
  close(): Promise<void>;
}

export async function startWeb(config: Config, db: BillingDb, invoices: InvoiceStore): Promise<void> {
  const server = createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/healthz") return void res.writeHead(200).end("ok");
    if (req.method === "POST" && req.url?.startsWith("/customers/") && req.url.endsWith("/invoices")) {
      const customerId = req.url.split("/")[2] ?? "";
      try {
        const invoice = await db.createInvoice(customerId, 4_900);
        await invoices.put(invoice.id, invoice.pdf); // never the local disk
        log("info", "invoice created", { customerId, invoiceId: invoice.id });
        return void res.writeHead(201, { "Content-Type": "application/json" }).end(JSON.stringify({ id: invoice.id }));
      } catch (error) {
        log("error", "invoice failed", { customerId, error: String(error) });
        return void res.writeHead(500).end();
      }
    }
    res.writeHead(404).end();
  });

  server.listen(config.port, () => log("info", "listening", { port: config.port }));

  // Factor IX: stop accepting work, finish in-flight requests, release resources, exit.
  process.once("SIGTERM", () => {
    log("info", "shutting down");
    const forceExit = setTimeout(() => process.exit(1), config.shutdownGraceMs);
    server.close(async () => {
      await db.close();
      clearTimeout(forceExit);
      process.exit(0);
    });
  });
}
```

过去作为一台服务器上的一个 cron 脚本的清理任务，变成了同一个代码库中的一个管理进程。平台从当前的发布运行它，例如作为一个以不同的命令启动同一个镜像的计划作业。

```typescript
// bin/purge-drafts.ts, run as: node dist/bin/purge-drafts.js --older-than-days=30
import { parseArgs } from "node:util";

export async function purgeDrafts(db: { deleteDraftsBefore(cutoff: Date): Promise<number> }): Promise<void> {
  const { values } = parseArgs({ options: { "older-than-days": { type: "string", default: "30" } } });
  const days = Number.parseInt(values["older-than-days"] ?? "30", 10);
  const cutoff = new Date(Date.now() - days * 86_400_000);
  const deleted = await db.deleteDraftsBefore(cutoff);
  log("info", "purged draft invoices", { deleted, cutoff: cutoff.toISOString() });
}
```

在代码之外，流水线为每一次提交构建一个容器镜像（要素 I、II、V），平台为每一个环境注入 `DATABASE_URL` 及类似的变量，而开发人员在本地的容器中运行同样的数据库和队列引擎（要素 X）。

## 何时使用

- 你构建的是将运行在一个平台即服务、一个容器编排器或无服务器函数上的 Web 服务、API 或工作者。
- 你希望水平扩展，并让平台随意地替换实例。
- 你频繁地部署，并且需要每一个环境都运行带有不同配置的完全相同的工件。
- 你正在把一个长期存在的、手工配置的应用程序迁移到容器，并且需要一份会出问题的地方的检查清单。
- 有好几个团队构建由一个单一的平台团队运营的服务，而你希望它们的行为是可预测的。

## 何时不使用

- 软件不是一个网络服务：桌面应用程序、移动应用、嵌入式固件和库有着不同的部署模型。
- 系统在进程层面天生就是有状态的，例如一个数据库引擎、一个持有一场进行中比赛的游戏服务器，或者一个带有本地状态存储的流处理器；有选择地应用这些要素。
- 配置很大、是结构化的，或者在运行时会改变；扁平的环境变量会变得难以管理，而一个配合[外部化配置](../外部化配置/)的配置服务会更合适。
- 密钥策略禁止使用环境变量（它们可能通过崩溃转储、子进程和诊断信息泄露）；改为把密钥挂载为文件，或者从一个[密钥管理](../密钥管理/)服务中获取它们。
- 你为了遵从而遵从，把这个列表当作一份合规检查清单；一个解决不了你的任何问题的要素只是形式主义。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 同一个工件在每一个环境中运行，所以部署是可预测的 | 扁平的环境变量是一种表达复杂配置的薄弱格式 |
| 无状态的、可丢弃的进程让扩展和恢复成为例行公事 | 把所有的状态都推进后端服务，而它们变成了关键的依赖 |
| 可以在提供商和平台之间移植 | 假定有一个能够处理日志、配置注入和进程管理的平台 |
| 开发人员与运维人员之间有着清晰的契约 | 写于 2011 年；对可观测性、安全或 API 着墨不多 |
| 入门容易：一位新的开发人员只需要仓库和几个变量 | 字面上的遵从（例如“每个应用一个代码库”）与单体仓库相冲突 |

核心矛盾在于可移植性与丰富性之间。这些要素通过让一个应用程序与外部世界的契约保持非常小，使任何平台都能很容易地运行它：输入是环境变量，输出是一个端口和标准输出，以及指向后端服务的 URL。这个小的契约正是让这种方法经久不衰的原因，也正是它在系统增长时显得单薄的原因：环境变量无法表达结构化的或动态的配置，标准输出承载日志但不承载指标或追踪，而无状态只是把状态移到了别处。把这些要素当作你有意识地偏离的默认值，即使字面上的规定改变了，也要保留其精神（没有隐藏的机器依赖、不可变的发布、可丢弃的进程）。

## 实现要点

- **在启动时校验配置。** 在进程报告就绪之前，对缺失的或格式错误的变量快速失败。把配置一次性地读入一个有类型的对象中，而不是在整个代码中到处读取 `process.env`。
- **在可以的时候，让密钥远离普通的环境变量。** 许多平台让你把密钥挂载为文件，或者从一个保险库中注入它们；这个要素的原则（配置在代码之外）仍然成立。
- **只构建一次。** 按提交给工件打上标签，并在各个环境之间推广同一个工件，就像[一次构建-多次部署](../一次构建-多次部署/)中所描述的那样。
- **记录结构化的事件。** 在标准输出上每行一个 JSON 对象，由[日志聚合](../日志聚合/)收集。参见[结构化日志](../结构化日志/)。
- **正确地处理 `SIGTERM`。** 停止接收新的工作，完成或交还进行中的工作，关闭连接，并在平台的宽限期之内退出。让工作是幂等的，使突然死亡可以被承受。
- **不要使用粘性会话。** 把会话保存在一个共享的存储中，或者放在签名的令牌中。
- **把迁移作为管理进程来运行。** 使用与发布相同的镜像和配置，并让迁移保持向后兼容，使旧的和新的进程可以在一次滚动部署期间并行运行。
- **使用容器来保持一致。** 在本地运行真实的数据库和队列引擎，而不是轻量级的替代品。
- **把契约固化下来。** 一个[微服务底座](../微服务底座/)或服务模板可以把配置加载、日志、健康检查和关闭处理内置到每一个新的服务中。

## 已知应用

- Heroku，这个方法论就是在那里被写下来的，而它的平台强制执行了其中的许多要素。
- Cloud Foundry、Google App Engine、Azure App Service 和 Google Cloud Run，它们遵循同样的模型：通过环境进行配置、端口绑定以及可丢弃的实例。
- Kubernetes 部署，它的 ConfigMap、Secret、滚动更新以及先 `SIGTERM` 后强制终止的关闭顺序，与这些要素紧密契合。
- 诸如 Spring Boot 之类的框架以及许多 Node.js 服务模板，它们默认从环境变量中读取配置，并把日志写到标准输出。

## 相关模式

- [外部化配置](../外部化配置/)：要素 III 背后的一般性模式，包括超越了环境变量的配置服务器。
- [一次构建-多次部署](../一次构建-多次部署/)：要素 V 使之成为可能的交付实践。
- [不可变基础设施](../不可变基础设施/)：把不可变发布的思想同时应用于服务器和代码。
- [自动扩缩容](../自动扩缩容/)：依赖于要素 VI、VIII 和 IX 来安全地添加和移除进程。
- [日志聚合](../日志聚合/)：要素 XI 的平台一侧。
- [结构化日志](../结构化日志/)：让来自要素 XI 的日志流变得可以搜索。
- [微服务底座](../微服务底座/)：把十二要素的行为打包成一个用于新服务的可复用基础。
- [密钥管理](../密钥管理/)：配置中最敏感的那部分的更安全的归宿。

## 参考文献与延伸阅读

- Adam Wiggins，“The Twelve-Factor App”，2011 年。<https://12factor.net/>
- Adam Wiggins，“III. Config”，The Twelve-Factor App。<https://12factor.net/config>
- Kevin Hoffman，*Beyond the Twelve-Factor App*，O'Reilly，2016 年。
- Martin Fowler 和 James Lewis，“Microservices”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservices.html>
- Chris Richardson，“Pattern: Microservice chassis”，microservices.io。<https://microservices.io/patterns/microservice-chassis.html>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。介绍了只构建一次并推广同样的二进制文件，这是要素 V 所依赖的。
- Wikipedia，“Twelve-Factor App methodology”。<https://en.wikipedia.org/wiki/Twelve-Factor_App_methodology>
