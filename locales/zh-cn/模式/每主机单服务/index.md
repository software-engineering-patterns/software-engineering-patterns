---
title: 每主机单服务
slug: 每主机单服务
category: microservices
kind: pattern
summary: 把每一个服务实例部署在它自己的主机（物理的或虚拟的）上，使它与其他服务的资源使用、依赖和失败完全隔离。
aliases:
  - 每主机单服务实例
  - 每虚拟机一个服务实例
  - Single Service Instance per Host
  - Service Instance per VM
tags:
  - microservices
  - deployment
  - isolation
  - infrastructure
related:
  - 每容器一个服务
  - 不可变基础设施
  - 舱壁
  - 吵闹的邻居
  - 计算资源整合
  - 无服务器架构
  - 健康端点监控
---
# 每主机单服务

## 概要

每主机单服务把恰好一个服务实例部署到每一台主机上，无论那台主机是一台[裸机服务器](https://en.wikipedia.org/wiki/Bare-metal_server)还是一台[虚拟机](https://en.wikipedia.org/wiki/Virtual_machine)。实例独享整个操作系统、CPU、内存、磁盘和网络。你买到的是强隔离以及每台主机简单的运维，而代价是比把好几个服务打包在一起更低的利用率和更慢的配置速度。

## 别名

每主机单服务实例（Single Service Instance per Host）。当主机是从一个按服务划分的镜像构建出来的虚拟机时，Chris Richardson 把这个变体称为每虚拟机一个服务实例（Service Instance per VM）。

## 意图

在主机层面把每一个服务实例与所有其他实例隔离开来，使一个服务的资源消耗、库版本、配置和崩溃无法影响另一个服务。

## 问题

一家支付公司在一组大型共享服务器上运行着它的服务。欺诈评分服务、账本服务和对账单生成器在每一台机器上并排运行。每个月月底，对账单生成器会渲染数百万份 PDF，并让 CPU 达到饱和；欺诈评分的延迟翻倍，交易开始超时。一周之后，账本服务的数据库驱动所需要的一个操作系统补丁破坏了欺诈评分服务所依赖的一个原生库。然后，对账单生成器中的一个内存泄漏触发了内核的内存不足杀手，而它选中了账本进程。

每一次事故都有一个不同的根本原因，而它们都有一个共同点：不相关的服务在争夺同一台主机。如果不知道碰巧被调度在一个服务旁边的还有什么，你就无法推理这个服务的容量、依赖或失败模式。这就是最直接的[吵闹的邻居](../吵闹的邻居/)问题。

## 背景与制约因素

- **服务有着不同的资源特征。** 当被放在一起时，CPU 密集型的批处理工作与对延迟敏感的请求处理会严重地相互干扰。
- **依赖会冲突。** 不同的服务可能需要不同的运行时版本、操作系统软件包或内核设置。
- **失败应当被控制在局部。** 一个服务中的崩溃、泄漏或被攻破不应当波及另一个服务。
- **利用率要花钱。** 专用的主机常常没有被充分利用，尤其是对于小的服务。
- **配置速度很重要。** 启动一台虚拟机需要几十秒到几分钟；扩缩容和部署比使用更轻量的单元更慢。
- **运维应当简单。** 每台主机一个服务意味着监控、容量规划和调试会一对一地映射到机器上。

## 解决方案

给每一个服务实例它自己的主机。为每一个服务版本构建一个主机镜像（常常是一个内置了服务、它的运行时以及它的配置代理的虚拟机镜像），为每一个实例启动一台主机，并通过添加或移除主机来进行扩缩容。一个负载均衡器把流量分散到一个服务的各台主机上。

参与者有：

- **服务主机**：一台恰好运行一个服务实例及其支持代理（日志发送器、指标代理）的物理服务器或虚拟机。
- **主机镜像**：一个包含操作系统、运行时和服务构建产物的[机器镜像](https://en.wikipedia.org/wiki/Virtual_machine_image)。为每一次发布构建一个新的镜像，并替换主机而不是给它们打补丁，这就是[不可变基础设施](../不可变基础设施/)。
- **扩缩容组**：一个服务的主机集合，由一个自动扩缩容策略来确定规模。
- **负载均衡器**：使用服务的健康端点，把请求路由到健康的主机。

因为实例拥有主机，服务可以根据机器来确定自己的规模：根据 CPU 的数量确定工作者的数量，根据总内存确定堆和缓存的大小，等等。这是这个模式在应用程序一侧的主要影响。

## 结构

```mermaid
flowchart TB
    lb[Load balancer]
    subgraph fraud["Fraud Scoring scaling group"]
        h1["VM 1: fraud-scoring v42"]
        h2["VM 2: fraud-scoring v42"]
    end
    subgraph ledger["Ledger scaling group"]
        h3["VM 3: ledger v17"]
        h4["VM 4: ledger v17"]
    end
    img1[(Image: fraud-scoring v42)] -.launches.-> h1
    img1 -.launches.-> h2
    img2[(Image: ledger v17)] -.launches.-> h3
    img2 -.launches.-> h4
    lb --> h1
    lb --> h2
    lb --> h3
    lb --> h4
```

每一个服务都有它自己的镜像和它自己的一组主机。一次发布构建一个新的镜像，并把主机滚动切换到它上面。没有任何主机会运行两个服务，所以容量和失败在构造上就是按服务划分的。

## 示例

这个模式在应用程序一侧的代码关乎的是拥有这台机器。下面的引导程序在一台专用的虚拟机上运行欺诈评分服务。它用 Node 的 `cluster` 模块为每一个可用的 CPU 派生一个工作者，根据主机内存确定一个内存中模型缓存的大小，为负载均衡器暴露一个健康端点，并在自动扩缩容组终止这台主机时干净地进行排空。

```typescript
import cluster from "node:cluster";
import { availableParallelism, totalmem, hostname } from "node:os";
import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 8080);
const DRAIN_MS = 25_000; // shorter than the scaling group's termination timeout

interface Transaction { id: string; amountCents: number; merchantCategory: string; country: string }
interface FraudModel { score(txn: Transaction): number }

class ModelCache {
  private models = new Map<string, { model: FraudModel; bytes: number }>();
  private used = 0;
  constructor(private readonly budgetBytes: number) {}

  async get(category: string): Promise<FraudModel> {
    const hit = this.models.get(category);
    if (hit) {
      this.models.delete(category); // refresh recency
      this.models.set(category, hit);
      return hit.model;
    }
    const loaded = await loadModel(category);
    while (this.used + loaded.bytes > this.budgetBytes && this.models.size > 0) {
      const [oldest, entry] = this.models.entries().next().value as [string, { bytes: number }];
      this.models.delete(oldest);
      this.used -= entry.bytes;
    }
    this.models.set(category, loaded);
    this.used += loaded.bytes;
    return loaded.model;
  }
}

declare function loadModel(category: string): Promise<{ model: FraudModel; bytes: number }>;

if (cluster.isPrimary) {
  // We own the host: use every CPU, leave one for agents on larger machines.
  const cpus = availableParallelism();
  const workers = cpus > 4 ? cpus - 1 : cpus;
  console.log(JSON.stringify({ msg: "starting", host: hostname(), workers }));
  for (let i = 0; i < workers; i++) cluster.fork({ WORKER_COUNT: String(workers) });

  let stopping = false;
  cluster.on("exit", (worker, code) => {
    if (!stopping) {
      console.error(JSON.stringify({ msg: "worker died, replacing", pid: worker.process.pid, code }));
      cluster.fork({ WORKER_COUNT: String(workers) });
    }
  });

  process.on("SIGTERM", () => {
    stopping = true;
    for (const worker of Object.values(cluster.workers ?? {})) worker?.send("drain");
    setTimeout(() => process.exit(0), DRAIN_MS).unref();
  });
} else {
  // Give each worker an equal share of roughly half the host's memory for model caching.
  const workerCount = Number(process.env.WORKER_COUNT ?? availableParallelism());
  const cacheBudgetBytes = Math.floor((totalmem() * 0.5) / workerCount);
  const modelCache = new ModelCache(cacheBudgetBytes);
  let draining = false;

  const server = createServer(async (req, res) => {
    if (req.url === "/health") {
      res.writeHead(draining ? 503 : 200).end(draining ? "draining" : "ok");
      return;
    }
    if (req.method === "POST" && req.url === "/score") {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const txn = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Transaction;
      const model = await modelCache.get(txn.merchantCategory);
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ score: model.score(txn) }));
      return;
    }
    res.writeHead(404).end();
  });
  server.listen(PORT); // workers share the port through the primary

  const drain = () => {
    if (draining) return;
    draining = true; // health check fails, load balancer stops sending traffic
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  };
  process.on("message", (msg) => { if (msg === "drain") drain(); });
  process.on("SIGTERM", drain); // some supervisors signal every process in the group
}
```

在一台共享的主机上，这些规模决策没有一个是安全的：三个服务都各自假定它们可以使用一半的内存，这正是内存不足杀手被卷进来的方式。在一台专用的主机上，它们只是对你所付费的东西的良好利用。

基础设施一侧存在于 TypeScript 之外。一条流水线使用一个诸如 HashiCorp Packer 之类的工具烘焙出一个机器镜像，其中包含操作系统、Node.js、构建好的服务以及日志和指标代理。一次部署创建一个指向新镜像的新启动配置，并逐步替换扩缩容组中的主机，由负载均衡器的健康检查把关每一步。

## 何时使用

- 服务有着非常不同或非常繁重的资源特征，在被放在一起时会相互干扰。
- 你出于安全或合规的原因需要强隔离，例如把持卡人数据处理与其他一切分开。
- 一个服务需要主机级别的定制：内核参数、诸如 GPU 之类的特殊硬件，或者一个特定的操作系统。
- 你只有少数几个相对较大的服务，所以利用率的损失很小。
- 你还没有运行一个容器平台，并且希望在虚拟机上使用一个简单的、被充分理解的部署模型。

## 何时不使用

- 你运行着许多小的服务。为每一个服务专门分配一台虚拟机是浪费钱；[每容器一个服务](../每容器一个服务/)能把它们打包得密集得多，同时仍然隔离它们。
- 你需要在几秒钟之内横向扩展。虚拟机的启动时间让吸收突发流量的代价变得很高。
- 你的工作负载是尖峰式的、事件驱动的。[无服务器架构](../无服务器架构/)可能会更合适。
- 成本占主导地位，而服务是轻量级的。[计算资源整合](../计算资源整合/)刻意地走了相反的方向。
- 你的组织缺乏镜像构建和集群自动化。手工管理的专用主机很快就会变成雪花服务器。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 服务之间最强的实际隔离 | 利用率低；许多主机大部分时间都处于闲置状态 |
| 服务之间没有依赖或内核冲突 | 与容器相比，配置、部署和扩缩容都很慢 |
| 容量规划和监控直接映射到主机上 | 更多需要打补丁、监控和付费的主机 |
| 服务可以根据整台机器来调整自己 | 按服务划分的镜像可能很大，构建起来也很慢 |
| 用于运维和调试的简单的心智模型 | 小的服务浪费了它们最小主机规格的大部分 |

核心矛盾在于隔离与效率之间。每一个服务都得到了一整台机器，这消除了一整类的干扰，并让每一个实例的行为都是可预测的。代价是闲置的容量和更慢的运维。在容器成熟之前的时代，这个交换很容易做出；如今，容器能以一小部分的开销提供大部分的隔离，所以专用主机最好留给那些其隔离、硬件或调优需求足以证明其合理性的服务。

## 实现要点

- **烘焙，而不是配置。** 为每一次发布构建一个镜像并替换主机，就像 Kief Morris 的 Immutable Server 和 Martin Fowler 的 Phoenix Server 笔记所描述的那样。“完全相同”的主机之间的配置漂移是典型的失败方式。
- **选择能够容纳它的最小的主机**，并在实例系列变化时重新审视规格；未被充分利用的主机是这个模式的主要代价。
- **有意识地让应用程序的规模与主机相适应。** 在启动时读取 CPU 数量和内存，而不是硬编码它们，使主机规格的变化不需要代码的变化。
- **在终止之前排空。** 先让健康检查失败，然后停止接受连接，然后退出，所有这些都要在扩缩容组的终止超时之内完成。
- **与[舱壁](../舱壁/)的思维方式结合起来。** 每个服务、可能还有每个可用区分开的扩缩容组，让失败保持在局部。
- **轻量级的虚拟机**，例如 Firecracker 微虚拟机，在保持硬件虚拟化隔离的同时，缩小了在启动时间和密度上与容器之间的差距。

## 已知应用

- Netflix 在 Amazon EC2 上运行服务，每一个 Amazon 机器镜像一个应用程序，并用它的开源工具 Aminator 烘焙镜像。
- AWS Lambda 在 Firecracker 微虚拟机内部运行函数，这是每个工作负载一台专用虚拟主机的一种轻量级形式。
- 许多受监管的系统，例如支付处理环境，把敏感的服务放在专用的主机上以简化审计。

## 相关模式

- [每容器一个服务](../每容器一个服务/)：更轻量的替代方案；通过共享主机上的容器而不是单独的机器来实现隔离。
- [不可变基础设施](../不可变基础设施/)：为每一次发布构建一个新的镜像并替换主机，这是把这个模式运行好的通常方式。
- [吵闹的邻居](../吵闹的邻居/)：专用主机所消除的问题。
- [舱壁](../舱壁/)：隔离资源使一次失败无法拖垮一切的一般性原则。
- [计算资源整合](../计算资源整合/)：相反的交换，把工作打包到更少的主机上以节省成本。
- [无服务器架构](../无服务器架构/)：把主机管理完全交给平台。
- [健康端点监控](../健康端点监控/)：让负载均衡器和扩缩容组可以判断每一台主机。

## 参考文献与延伸阅读

- Chris Richardson，“Pattern: Single Service Instance per Host”，microservices.io。<https://microservices.io/patterns/deployment/single-service-per-host.html>
- Chris Richardson，“Pattern: Service Instance per VM”，microservices.io。<https://microservices.io/patterns/deployment/service-per-vm.html>
- Chris Richardson，“Pattern: Multiple service instances per host”，microservices.io。<https://microservices.io/patterns/deployment/multiple-services-per-host.html>
- Chris Richardson，*Microservices Patterns: With examples in Java*，Manning，2018 年，第 12 章“Deploying microservices”。<https://www.manning.com/books/microservices-patterns>
- Kief Morris，“ImmutableServer”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler，“PhoenixServer”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/PhoenixServer.html>
- Alexandru Agache 等，“Firecracker: Lightweight Virtualization for Serverless Applications”，NSDI 2020。<https://www.usenix.org/conference/nsdi20/presentation/agache>
- Netflix，Aminator。<https://github.com/Netflix/aminator>
- HashiCorp，Packer 文档。<https://developer.hashicorp.com/packer>
