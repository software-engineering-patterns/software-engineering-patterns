---
title: 每容器一个服务
slug: 每容器一个服务
category: microservices
kind: pattern
summary: 把每一个服务打包为一个容器镜像，并把每一个服务实例作为它自己的容器来运行，使实例是隔离的、可复现的、启动迅速的，同时许多实例共享一台主机。
aliases:
  - 每容器一个服务实例
  - 每容器一个进程
  - Service Instance per Container
  - One Process per Container
tags:
  - microservices
  - deployment
  - containers
  - infrastructure
related:
  - 每主机单服务
  - 边车模式
  - 不可变基础设施
  - 外部化配置
  - 健康端点监控
  - 日志聚合
  - 无服务器架构
  - 微服务底座
---
# 每容器一个服务

## 概要

每容器一个服务把每一个服务连同它的运行时和依赖打包进一个容器镜像中，并把每一个服务实例作为一个容器来运行。容器使用[操作系统级虚拟化](https://en.wikipedia.org/wiki/OS-level_virtualization)把实例相互隔离开来，同时共享主机内核，所以你能以一小部分的成本和启动时间获得专用主机的大部分隔离。一个诸如 Kubernetes 之类的编排器决定容器在哪里运行。

## 别名

每容器一个服务实例（Service Instance per Container）。容器方面的指南常常把同样的规则表述为“每个容器一个进程（或一个关注点）”。

## 意图

让每一个服务实例都成为一个自包含的、不可变的、能够快速启动的单元，带有它自己声明的资源限制，使服务可以被密集地打包到共享的主机上而不会相互干扰。

## 问题

一家在线生鲜公司有 60 个服务。像在[每主机单服务](../每主机单服务/)中那样把每一个服务都运行在它自己的虚拟机上，代价是一笔巨款：大多数机器的 CPU 只有 5%。部署很慢，因为每一次发布都要烘焙并启动新的机器镜像，而为周六早上的高峰进行扩容，每个实例都需要好几分钟。

团队尝试过相反的做法：把好几个服务作为普通的进程放在共享的机器上。这又带回了专用主机已经解决的每一个问题。目录服务需要一个比购物篮服务更新的 Node.js。定价服务中的一个失控的报表吃光了一台主机上的所有内存，并把结账服务也一起拖垮了。没有人能说清楚哪台机器上有哪些库的哪些版本。

他们需要一种部署单元，它像一个机器镜像一样隔离和可复现，但像一个进程一样廉价和快速。

## 背景与制约因素

- **隔离仍然很重要。** 服务需要分开的依赖、文件系统和资源限制。
- **密度能省钱。** 把许多小的服务打包到共享的主机上，可以利用闲置的容量。
- **快速启动使弹性成为可能。** 启动一个新实例只需要几秒钟而不是几分钟，让自动扩缩容和滚动部署变得可行。
- **可复现性。** 你测试过的工件应当与你运行的工件逐字节相同。
- **容器共享一个内核。** 隔离比使用硬件虚拟化时更弱；一个内核漏洞利用可能会跨越容器边界。
- **编排本身就是一个平台。** 大规模地运行容器意味着调度、网络、服务发现和密钥，这是真正的运维投入。

## 解决方案

为每一个服务版本构建一个容器镜像。镜像包含服务的构建输出、它的语言运行时以及它的操作系统依赖，除此之外别无他物。把每一个服务实例作为一个单独的容器来运行，带有由 [cgroups](https://en.wikipedia.org/wiki/Cgroups) 强制执行的显式 CPU 和内存限制，以及由 [Linux 命名空间](https://en.wikipedia.org/wiki/Linux_namespaces)提供的对进程、网络和文件系统的隔离视图。一个编排器把容器调度到一个主机集群上，在它们失败时重启它们，并把它们连接到负载均衡器和服务发现。

参与者有：

- **容器镜像**：一个不可变的、有版本的工件，通常采用开放容器倡议（OCI）格式，由 CI 构建并存储在一个镜像仓库中。
- **容器**：服务的一个正在运行的实例，带有声明的资源请求和限制。
- **容器编排器**：把容器放置到主机上（一个[装箱问题](https://en.wikipedia.org/wiki/Bin_packing_problem)），重启失败的容器，执行滚动更新，并探测健康状况。
- **服务代码**：被编写成一个良好的容器公民：从环境中获取配置，把日志写到标准输出，快速启动，在收到 `SIGTERM` 时优雅关闭，并尊重它的资源限制。

“每容器一个服务”并不禁止在它旁边有其他的容器。Kubernetes 把容器分组为 Pod，而一个 Pod 可以包含一个服务容器加上一个用于代理或日志发送的[边车模式](../边车模式/)。规则是每一个容器都只有一项工作，而服务本身永远不会与另一个服务捆绑在同一个容器中。

## 结构

```mermaid
flowchart TB
    ci[CI pipeline] -->|build and push| reg[(Image registry)]
    orch[Container orchestrator] -->|pull images| reg
    orch -->|schedule| n1
    orch -->|schedule| n2
    subgraph n1["Host A"]
        c1["catalog:3.4.1<br/>limit 512 MiB"]
        c2["basket:1.9.0<br/>limit 256 MiB"]
        c3["pricing:7.2.0<br/>limit 1 GiB"]
    end
    subgraph n2["Host B"]
        c4["catalog:3.4.1<br/>limit 512 MiB"]
        c5["checkout:5.0.3<br/>limit 512 MiB"]
    end
    lb[Load balancer / service discovery] --> c1
    lb --> c4
```

CI 为每一个服务版本构建一个镜像，并把它推送到一个镜像仓库。编排器拉取镜像，并把容器放置在任何有空间的主机上，自由地混合各种服务。每一个容器的限制阻止它让它的邻居陷入饥饿，而负载均衡器把流量路由到健康的实例，无论它们落在了哪里。

## 示例

服务一侧的工作是在一个容器内部表现良好。下面的目录搜索服务从 cgroup 文件系统中读取它的内存限制来确定它的缓存大小（在一个容器内部，主机的总内存是无关的，并且具有误导性），从环境变量中获取配置，把 JSON 行日志写到标准输出，把存活与就绪分开，并在编排器发送 `SIGTERM` 时优雅地关闭。

```typescript
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { totalmem } from "node:os";

const config = {
  port: Number(process.env.PORT ?? 8080),
  searchIndexUrl: process.env.SEARCH_INDEX_URL ?? "http://search-index:9200",
  // Kubernetes removes the pod from endpoints asynchronously; keep serving briefly.
  shutdownDelayMs: Number(process.env.SHUTDOWN_DELAY_MS ?? 5_000),
};

const log = (level: "info" | "warn" | "error", msg: string, fields: Record<string, unknown> = {}) =>
  process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...fields }) + "\n");

/** Memory limit from cgroup v2 (or v1), falling back to host memory outside a container. */
async function containerMemoryLimitBytes(): Promise<number> {
  for (const file of ["/sys/fs/cgroup/memory.max", "/sys/fs/cgroup/memory/memory.limit_in_bytes"]) {
    try {
      const raw = (await readFile(file, "utf8")).trim();
      const value = Number(raw);
      if (raw !== "max" && Number.isFinite(value) && value < totalmem()) return value;
    } catch {
      // File absent: try the next location.
    }
  }
  return totalmem();
}

class ProductCache {
  private entries = new Map<string, { json: string; expiresAt: number }>();
  private bytes = 0;
  constructor(private readonly maxBytes: number, private readonly ttlMs = 60_000) {}

  get(key: string): string | undefined {
    const hit = this.entries.get(key);
    if (!hit || hit.expiresAt < Date.now()) return undefined;
    return hit.json;
  }

  set(key: string, json: string): void {
    const previous = this.entries.get(key);
    if (previous) {
      this.entries.delete(key);
      this.bytes -= previous.json.length * 2;
    }
    const size = json.length * 2; // rough UTF-16 size
    while (this.bytes + size > this.maxBytes && this.entries.size > 0) {
      const [oldestKey, oldest] = this.entries.entries().next().value as [string, { json: string }];
      this.entries.delete(oldestKey);
      this.bytes -= oldest.json.length * 2;
    }
    this.entries.set(key, { json, expiresAt: Date.now() + this.ttlMs });
    this.bytes += size;
  }
}

const limit = await containerMemoryLimitBytes();
const cache = new ProductCache(Math.floor(limit * 0.25)); // leave room for heap and buffers
let ready = false;
let shuttingDown = false;

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/livez") return void res.writeHead(200).end("ok");
  if (url.pathname === "/readyz") return void res.writeHead(ready && !shuttingDown ? 200 : 503).end();

  if (req.method === "GET" && url.pathname === "/products/search") {
    const q = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
    if (q.length < 2) return void res.writeHead(400).end(JSON.stringify({ error: "query too short" }));
    let json = cache.get(q);
    if (!json) {
      const upstream = await fetch(`${config.searchIndexUrl}/products/_search?q=${encodeURIComponent(q)}`, {
        signal: AbortSignal.timeout(1_500),
      });
      if (!upstream.ok) return void res.writeHead(502).end(JSON.stringify({ error: "search unavailable" }));
      json = await upstream.text();
      cache.set(q, json);
    }
    return void res.writeHead(200, { "content-type": "application/json" }).end(json);
  }
  res.writeHead(404).end();
});

process.on("SIGTERM", () => {
  shuttingDown = true; // readiness fails first
  log("info", "SIGTERM received, draining", { delayMs: config.shutdownDelayMs });
  setTimeout(() => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  }, config.shutdownDelayMs);
});

server.listen(config.port, "0.0.0.0", () => {
  ready = true;
  log("info", "listening", { port: config.port, memoryLimitBytes: limit, cacheBytes: Math.floor(limit * 0.25) });
});
```

周围的基础设施是声明式的。一个多阶段的 Dockerfile 在一个构建阶段中编译 TypeScript，并只把输出和生产依赖复制到一个以非 root 用户运行的精简运行时镜像中，以 `node dist/main.js` 作为入口点，使 Node.js 进程直接接收信号。部署清单设置了一个内存请求和限制，把存活探测指向 `/livez`，把就绪探测指向 `/readyz`，并给出一个比关闭延迟加上最长请求更长的终止宽限期。

## 何时使用

- 你运行着许多服务，尤其是小的服务，并希望把它们密集地打包到共享的主机上。
- 你希望有快速的、可重复的部署，以及以秒计的自动扩缩容。
- 服务使用不同的语言、运行时或库版本，而它们绝不能相互冲突。
- 你希望有一个不可变的工件，它在笔记本电脑上、在 CI 中以及在生产环境中都以同样的方式运行。
- 你能够投资于或者购买一个托管的容器平台。

## 何时不使用

- 一个服务出于安全或合规的原因需要硬件级别的隔离，或者需要直接访问平台无法共享的特殊硬件。考虑[每主机单服务](../每主机单服务/)或轻量级虚拟机。
- 工作负载很少出现、呈尖峰式并且是短期的。[无服务器架构](../无服务器架构/)可以完全去掉平台方面的工作。
- 你只有两个服务，并且没有容器经验。一个平台即服务或普通的虚拟机可能需要更少的关注。
- 服务是一个有着苛刻的存储和故障转移需求的有状态数据库，而你的团队缺乏在一个编排器上运行它的经验。
- 你很想为了省事而把好几个服务放进一个容器中。这会失去独立的扩缩容、部署和失败隔离，而那正是全部的意义所在。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对依赖、文件系统和资源的隔离 | 共享的内核提供的隔离比虚拟机更弱 |
| 高密度和更低的基础设施成本 | 编排器是运行和学习起来都很复杂的平台 |
| 几秒钟就能启动；使快速的扩缩容和推出成为可能 | 资源限制必须为每一个服务设置和调整 |
| 从开发到生产使用同一个不可变的镜像 | 镜像需要持续的打补丁和漏洞扫描 |
| 与语言和运行时无关的部署单元 | 网络、存储和调试多了新的层次 |

核心矛盾在于效率与隔离强度和平台复杂性之间。容器以好得多的密度和速度给了你专用主机的大部分隔离，这就是为什么它们成为了微服务的默认部署单元。代价从闲置的机器转移到了一个必须有人来运行、保护和理解的复杂平台上。在可以的时候使用一个托管的编排器，并把专用的虚拟机留给少数需要更坚固的墙的工作负载。

## 实现要点

- **尊重容器的限制，而不是主机的限制。** 运行时越来越多地会自动读取 cgroup 限制，但你自己代码中的缓存、线程池和堆设置可能不会。
- **作为 PID 1 处理 `SIGTERM`。** 把服务作为容器的主进程来运行（或者在一个很小的 init 之下），而不是在一个会吞掉信号的 shell 后面。
- **在关闭之前让就绪检查失败。** 负载均衡器和端点列表是异步更新的；一个短暂的延迟可以防止推出期间的连接错误。
- **把日志写到标准输出**，并让平台发送日志，就像十二要素应用所建议的那样；参见[日志聚合](../日志聚合/)。
- **使用[外部化配置](../外部化配置/)。** 同一个镜像必须能在每一个环境中运行。
- **让镜像保持很小，并经常重新构建。** 多阶段构建、最小化的基础镜像和定期的重新构建能减少攻击面和补丁滞后。
- **使用不可变的标签。** 按镜像摘要或一个唯一的版本标签进行部署，永远不要使用一个诸如 `latest` 之类会移动的标签，这与[不可变基础设施](../不可变基础设施/)保持一致。

## 已知应用

- Kubernetes，它源自 Google 在 Borg 集群管理器方面的经验，把服务作为分组在 Pod 中的容器来运行。
- Amazon Elastic Container Service、Google Cloud Run 和 Azure Container Apps 在托管的基础设施上把每一个服务实例作为一个容器来运行。
- Google 曾描述过，在 Kubernetes 出现之前的十多年里，它一直在 Borg 之下以容器运行它的内部工作负载。
- Docker 让容器镜像成为了标准的打包格式，后来由开放容器倡议进行了标准化。

## 相关模式

- [每主机单服务](../每主机单服务/)：通过专用机器实现隔离；更坚固的墙，更低的密度，扩缩容更慢。
- [边车模式](../边车模式/)：一个部署在服务容器旁边的辅助容器；它扩展一个服务，而不是第二个服务。
- [不可变基础设施](../不可变基础设施/)：容器是它最常见的形式；替换，而永远不在原地打补丁。
- [外部化配置](../外部化配置/)：让一个镜像在各个环境中都保持有效。
- [健康端点监控](../健康端点监控/)：存活和就绪探测是编排器判断容器的方式。
- [日志聚合](../日志聚合/)：收集数以千计的短期容器的标准输出。
- [无服务器架构](../无服务器架构/)：把容器和主机完全隐藏在平台后面。
- [微服务底座](../微服务底座/)：一次性地实现对容器友好的默认值的好地方。

## 参考文献与延伸阅读

- Chris Richardson，“Pattern: Service instance per container”，microservices.io。<https://microservices.io/patterns/deployment/service-per-container.html>
- Chris Richardson，*Microservices Patterns: With examples in Java*，Manning，2018 年，第 12 章“Deploying microservices”。<https://www.manning.com/books/microservices-patterns>
- Brendan Burns 和 David Oppenheimer，“Design Patterns for Container-based Distributed Systems”，HotCloud 2016。<https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns、Brian Grant、David Oppenheimer、Eric Brewer 和 John Wilkes，“Borg, Omega, and Kubernetes”，*ACM Queue*，第 14 卷第 1 期，2016 年。
- Abhishek Verma 等，“Large-scale cluster management at Google with Borg”，EuroSys 2015。<https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/>
- Kubernetes 文档，“Pods”。<https://kubernetes.io/docs/concepts/workloads/pods/>
- Kubernetes 文档，“Pod Lifecycle”。<https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>
- Kubernetes 文档，“Resource Management for Pods and Containers”。<https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/>
- Docker 文档，“Building best practices”。<https://docs.docker.com/build/building/best-practices/>
- Adam Wiggins，“The Twelve-Factor App”。<https://12factor.net/>
