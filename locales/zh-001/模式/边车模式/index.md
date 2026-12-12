---
title: 边车模式
slug: 边车模式
category: cloud
kind: pattern
summary: 在一个应用程序的每一个实例旁边部署一个支持进程，与它共享生命周期、主机和资源，使横切能力可以在不改变应用程序本身的情况下被添加进来。
aliases:
  - 边车容器
  - 跟班
  - Sidecar Container
  - Sidekick
tags:
  - containers
  - kubernetes
  - distributed-systems
  - cross-cutting-concerns
related:
  - 大使模式
  - 适配器容器
  - 服务网格
  - 外部化配置
  - 日志聚合
  - 微服务底座
  - 装饰器模式
  - 关注点分离
---
# 边车模式

## 概要

边车是一个在你的应用程序旁边运行的辅助进程，每一个应用程序实例配一个辅助进程，位于同一个调度单元之中。它共享应用程序的主机、网络和存储，与它一起启动和停止，并添加一项应用程序不想拥有的能力：传送日志、同步配置、终止 TLS、刷新凭据。应用程序保持专注于它的工作，而辅助进程可以用另一种语言编写，由另一个团队拥有，并按照它自己的时间表升级。

## 别名

边车容器（Sidecar container）、跟班（sidekick）。这个名字来自摩托车的边车：它连在摩托车上，摩托车去哪里它就去哪里，但它是一个单独的座位。

## 意图

通过把支持性的功能放在一个与应用程序位于同一位置、共享其生命周期的单独进程或容器中，来扩展和增强一个应用程序，同时让这些功能保持隔离、可重用并且可以独立部署。

## 问题

假设你的定价服务需要它的配置：每个区域的税率、有效的折扣码、货币的舍入规则。这些值存在于一个中央配置服务中，每天会变化好几次，并且必须在一分钟之内到达每一个正在运行的实例。定价团队把轮询代码、缓存、校验和重新加载的逻辑写进了服务中。然后，用 Python 编写的搜索服务也需要同样的东西，而它的团队又把它写了一遍。用 Java 编写的结账服务第三次做了这件事，并带有一个微妙的缺陷：当进程在更新的中途被杀死时，会在磁盘上留下写了一半的文件。

与此同时，运维团队希望每一个服务都以同样的格式把日志传送到中央存储，并且希望在不重新部署的情况下轮换 TLS 证书。这些中的每一项都是一个每个服务都需要、而没有任何服务的业务逻辑关心的横切关注点。把它们放进每一个应用程序中，就把它们与那个应用程序的语言、发布周期和资源预算绑在了一起，并且意味着对配置加载器的一次修复需要公司中每一个服务的一次发布。

把它们移到一个共享的、中央的服务器上也行不通：配置加载和日志收集需要对实例的文件和网络进行本地访问，而一个中央组件会变成一个瓶颈和一个共享的故障点。

## 背景与制约因素

- **横切关注点会重复。** 日志、配置、证书和代理在各个服务之间看起来都一样，但会按语言被重新实现。
- **需要局部性。** 许多辅助进程需要应用程序的本地磁盘、环回网络或进程命名空间，所以它们必须在同一台主机上运行。
- **团队和发布周期各不相同。** 平台团队拥有日志传送；产品团队拥有定价。把它们的发布耦合在一起会让双方都变慢。
- **资源应当被单独核算。** 你希望辅助进程的 CPU 和内存受到限制，使它无法让应用程序陷入饥饿，反之亦然。
- **失败应当被遏制。** 一个崩溃的日志传送程序不应当把 Web 服务器也一起拖垮。
- **每一个辅助进程都有代价。** 每个实例多一个进程，在几百个 Pod 上相乘，就变成了真实的内存、CPU 和运维开销。

## 解决方案

把支持性的能力打包成它自己的进程（在实践中是它自己的容器镜像），并在应用程序的每一个实例旁边、在同一个原子调度组之内部署它的一个副本。在 [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) 中，那个组是一个 Pod；在虚拟机上，它是一个一同安装的守护进程。一个 Pod 中的容器共享一个网络命名空间，所以它们可以通过 `localhost` 相互访问，并且它们可以共享卷，所以它们可以交换文件。

参与者有：

- **主应用程序**：交付业务价值的服务。它像平常那样读取文件、监听端口和写入日志。
- **边车**：辅助进程。它读取或写入共享卷，代理本地流量，或者看守着应用程序，并替它与外部世界对话。
- **共享资源**：网络命名空间、共享卷，有时还有进程命名空间，它们是两者之间的通道。
- **调度单元**：确保这一对被放置在一起、一起启动和一起停止的 Pod 或主机组。

在 2016 年为容器描述了这个模式的 Brendan Burns 和 David Oppenheimer 列出了把辅助进程放进它自己的容器的五个好处：它是一个单独的资源核算单元，一个单独的打包单元（所以可以由一个不同的团队拥有它），一个重用单元（一个日志传送程序可以服务于任何写日志的应用程序），一个故障遏制边界，以及一个可以被独立地升级和回滚的部署单元。他们也指出了最后那个好处的代价：测试矩阵必须覆盖可能出现在生产环境中的每一种版本组合。

边车是通用的模式。有两种专门化有它们自己的名字：[大使模式](../大使模式/)把应用程序的出站调用代理到外部世界，而[适配器容器](../适配器容器/)把应用程序的输出翻译成一种面向外部世界的标准形态。其他任何增强应用程序的东西，例如配置同步、证书轮换或日志传送，就只是一个边车。

## 结构

```mermaid
flowchart LR
    Src[("Configuration service")]
    subgraph Pod["Pod (shared network and volumes)"]
        Side["Config-sync sidecar"] -- "atomic write" --> Vol[("Shared volume /shared/config")]
        Vol -- "watch and reload" --> App["Pricing service"]
    end
    Src -- "poll with ETag" --> Side
    Client["Callers"] --> App
```

边车轮询配置服务，校验它所收到的东西，并把它原子地写入一个两个容器都挂载的卷中。定价服务监视着那个文件，并在它变化时重新加载它在内存中的设置。服务从不与配置服务对话，从不处理它的认证，也从不需要知道它是如何被轮询的。如果边车失败了，应用程序会继续依靠最后一份良好的文件运行，而平台会重启边车。

## 示例

下面的边车把一份 JSON 配置文档从一个中央服务同步到一个共享卷上。它使用 HTTP 条件请求（带有一个 `ETag` 的 `If-None-Match`）来避免重新下载没有变化的数据，拒绝发布格式错误的 JSON，并通过一个临时文件加上 `rename` 进行写入，使应用程序永远不会读到一个写了一半的文件。

```typescript
// config-sync-sidecar.ts: a reusable sidecar, configured per application through environment variables.
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCE_URL = process.env.CONFIG_SOURCE_URL ?? "https://config.internal.example.com/v1/apps/pricing";
const TARGET_FILE = process.env.CONFIG_TARGET_FILE ?? "/shared/config/pricing.json";
const INTERVAL_MS = Number(process.env.SYNC_INTERVAL_MS ?? 15_000);

let lastEtag: string | undefined;

async function syncOnce(): Promise<"updated" | "unchanged"> {
  const response = await fetch(SOURCE_URL, {
    headers: lastEtag ? { "if-none-match": lastEtag } : {},
    signal: AbortSignal.timeout(5_000),
  });
  if (response.status === 304) return "unchanged";
  if (!response.ok) throw new Error(`Config source answered ${response.status}`);

  const text = await response.text();
  JSON.parse(text); // never publish a document the application cannot parse

  await mkdir(path.dirname(TARGET_FILE), { recursive: true });
  const tempFile = `${TARGET_FILE}.${process.pid}.tmp`;
  await writeFile(tempFile, text, "utf-8");
  await rename(tempFile, TARGET_FILE); // atomic within one filesystem
  lastEtag = response.headers.get("etag") ?? undefined;
  return "updated";
}

for (;;) {
  try {
    if ((await syncOnce()) === "updated") console.log(JSON.stringify({ event: "config-updated", file: TARGET_FILE }));
  } catch (error) {
    // Keep the last good file; the application keeps serving.
    console.error(JSON.stringify({ event: "config-sync-failed", error: String(error) }));
  }
  await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
}
```

定价服务只知道它的配置是一个文件。它自己校验内容（边车检查语法；只有应用程序知道模式），并且如果一个新的版本无效，就保留之前的版本。

```typescript
// pricing-config.ts, inside the pricing service
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

export interface PricingConfig {
  currency: string;
  vatRateByRegion: Record<string, number>;
  discountPercentByCode: Record<string, number>;
}

function parsePricingConfig(text: string): PricingConfig {
  const value = JSON.parse(text) as Partial<PricingConfig>;
  if (typeof value.currency !== "string" || !value.vatRateByRegion || !value.discountPercentByCode) {
    throw new Error("Pricing config is missing required fields");
  }
  return value as PricingConfig;
}

export class PricingConfigStore {
  private constructor(private readonly filePath: string, private current: PricingConfig) {}

  static async open(filePath: string): Promise<PricingConfigStore> {
    const store = new PricingConfigStore(filePath, parsePricingConfig(await readFile(filePath, "utf-8")));
    // Watch the directory: rename swaps the file, which ends a watch on the old one.
    watch(path.dirname(filePath), (_event, name) => {
      if (name === path.basename(filePath)) void store.reload();
    });
    return store;
  }

  get config(): PricingConfig {
    return this.current;
  }

  private async reload(): Promise<void> {
    try {
      this.current = parsePricingConfig(await readFile(this.filePath, "utf-8"));
      console.log("Pricing config reloaded");
    } catch (error) {
      console.error("Rejected new pricing config, keeping previous version", error);
    }
  }
}

const store = await PricingConfigStore.open("/shared/config/pricing.json");

export function priceWithVat(netCents: number, region: string, discountCode?: string): number {
  const { vatRateByRegion, discountPercentByCode } = store.config;
  const discount = discountCode ? (discountPercentByCode[discountCode] ?? 0) : 0;
  const discounted = Math.round(netCents * (1 - discount / 100));
  return Math.round(discounted * (1 + (vatRateByRegion[region] ?? 0)));
}
```

在部署中，Pod 列出了两个容器，以及一个在每个容器中都被挂载在 `/shared/config` 的 `emptyDir` 卷。边车得到配置服务的 URL 和凭据；定价服务两者都得不到。把边车声明为一个原生边车容器（一个带有 `restartPolicy: Always` 的初始化容器，在 Kubernetes 1.28 中引入，从 1.29 起默认启用）可以保证它在定价服务之前启动，所以当 `PricingConfigStore.open` 运行时，第一个文件已经存在了。在较旧的集群上，添加一个就绪门控，或者让应用程序短暂地等待那个文件。

## 何时使用

- 好几个使用不同语言的服务需要同样的支持性能力，而你希望只有一个实现。
- 这项能力需要对应用程序的本地访问：它的文件、它的环回网络或者它的进程。
- 一个不同的团队拥有这项能力，并希望独立地发布它。
- 你需要给一个你无法修改的应用程序添加行为，例如一个第三方的二进制程序或者一个遗留服务。
- 你希望辅助进程的资源使用和失败与应用程序的相互隔离。

## 何时不使用

- 这项能力与应用程序逻辑紧密绑定，或者需要进程内的数据；一个库或框架模块更简单也更快。
- 进程间通信会在一条热路径上增加应用程序无法承受的延迟。
- 应用程序很小，只用一种语言，并由一个团队维护；一个共享的库或者一个[微服务底座](../微服务底座/)能以更少的活动部件提供同样的重用。
- 辅助进程必须独立于应用程序进行扩展（例如，一个重型的批量翻译器）。转而把它作为它自己的服务来运行。
- 你将要在每个 Pod 中运行几十个边车。到了那个地步，内存开销和启动协调通常会要求一个节点级的代理（Kubernetes 中的一个 DaemonSet）或者一个[服务网格](../服务网格/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 横切的功能只编写一次，并跨语言重用 | 每个实例多一个进程，并在整个集群中相乘 |
| 独立的发布、回滚和所有权 | 应用程序与边车的版本组合会让测试矩阵成倍增加 |
| 资源限制和失败按容器隔离 | 启动和关闭的顺序需要被显式地处理 |
| 适用于你无法改变的应用程序 | 通过文件或环回进行的通信比一次函数调用更慢 |
| 让应用程序代码保持专注于业务逻辑 | 调试要跨越两个进程、两个日志流和两个镜像 |

核心矛盾在于隔离与开销之间。每一个边车都为你买来了一条清晰的接缝：单独的代码、单独的团队、单独的部署、单独的失败。每一条接缝也都要耗费内存、延迟和协调，而这些代价会乘以 Pod 的数量。为那些真正横切许多服务并且需要局部性的关注点选择边车，并让应用程序与边车之间的接口保持狭窄而稳定：一种文件格式、一个本地端口、一个日志路径。

## 实现要点

- **设计一个狭窄的契约。** 共享卷的路径、文件格式或者本地端口就是一个 API。像对待 API 那样对它进行版本控制。
- **显式地处理生命周期。** 在可用的地方使用原生边车支持，使边车最先启动、最后停止。对于批处理作业，确保一个长期运行的边车不会阻止作业完成。
- **为每一个容器设置资源请求和限制。** 一个贪婪的边车可能会让应用程序陷入饥饿，而它的限制应当反映它真实的峰值，而不是一个猜测。
- **优雅地降级。** 当边车失败时，应用程序应当继续依靠最后一份良好的状态运行，正如上面的示例那样。
- **对于节点范围的工作，优先选择节点级的代理。** 从一台主机上的每一个容器收集日志，用每个节点一个代理常常比每个 Pod 一个边车更便宜。
- **既单独测试，也一起测试。** 针对一个桩来源测试边车，针对一个静态文件测试应用程序，然后为你将要部署的那一对版本运行一次组合的冒烟测试。

## 已知应用

- Burns 和 Oppenheimer 描述了 Google 常用的两种边车：一个把 Web 服务器的本地日志流式传输到集群存储的“logsaver”，以及一个从一个 git 仓库或内容管理系统填充 Web 服务器磁盘的内容同步器。Kubernetes 项目的 git-sync 镜像是第二种的一个公开的例子。
- 当节点级的收集不可行时，Fluent Bit 和 Fluentd 常常被部署为日志边车。
- Istio 和 Linkerd 向每一个 Pod 注入一个代理边车，以形成一个[服务网格](../服务网格/)。
- Dapr 为每一个应用程序运行一个边车，通过本地的 HTTP 和 gRPC 暴露状态管理、发布/订阅和服务调用。
- OpenTelemetry Collector 可以作为一个边车运行，在本地从应用程序接收遥测数据并将其导出。

## 相关模式

- [大使模式](../大使模式/)：一个专门把出站连接代理到远程服务的边车。
- [适配器容器](../适配器容器/)：一个专门以一种标准格式呈现应用程序输出的边车。
- [服务网格](../服务网格/)：每一个 Pod 中都有代理边车，由一个中央控制平面进行管理。
- [外部化配置](../外部化配置/)：把配置保持在构建之外；一个配置同步边车是交付它的一种方式。
- [日志聚合](../日志聚合/)：一个日志传送边车所馈送的目的地。
- [微服务底座](../微服务底座/)：进程内的替代方案，一个在每一个服务之内提供同样的横切功能的共享框架。
- [装饰器模式](../装饰器模式/)：对象层面的类比，包装一个组件以在不改变它的情况下添加行为。
- [关注点分离](../关注点分离/)：边车在进程层面所应用的原则。

## 参考文献与延伸阅读

- Brendan Burns 和 David Oppenheimer，“Design patterns for container-based distributed systems”，第 8 届 USENIX 云计算热点研讨会（HotCloud 16），2016 年。<https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns，*Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*，O'Reilly Media，2018 年，第 2 章“The Sidecar Pattern”。
- Microsoft，“Sidecar pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar>
- Brendan Burns，“The Distributed System ToolKit: Patterns for Composite Containers”，Kubernetes 博客，2015 年。<https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Kubernetes 文档，“Sidecar Containers”。<https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/>
- Kubernetes 文档，“Pods”。<https://kubernetes.io/docs/concepts/workloads/pods/>
- Chris Richardson，“Pattern: Sidecar”，microservices.io。<https://microservices.io/patterns/deployment/sidecar.html>
- Istio 文档，“Architecture”。<https://istio.io/latest/docs/ops/deployment/architecture/>
