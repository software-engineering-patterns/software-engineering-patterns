---
title: 第三方注册
slug: 第三方注册
category: microservices
kind: pattern
summary: 一个单独的注册器组件（而不是服务本身）在服务实例启动时把它们记录到服务注册表中，并在它们停止时移除它们。
aliases:
  - 注册器
  - 外部注册
  - Registrar
  - External Registration
tags:
  - service-discovery
  - microservices
  - deployment
  - distributed-systems
related:
  - 服务注册表
  - 自注册
  - 客户端发现
  - 服务端发现
  - 健康端点监控
  - 微服务底座
  - 每容器一个服务
  - 边车模式
---
# 第三方注册

## 概要

使用第三方注册时，一个位于你的服务之外的组件（称为注册器）会注意到服务的实例何时启动和停止，并代表它们更新服务注册表。服务代码对注册表一无所知。注册器通常存在于部署平台中，所以注册对每一个服务都以一致的方式进行，无论它是用什么语言编写的。

## 别名

注册器（Registrar）、外部注册（external registration）。Kubernetes 用户很少会给它起名字，因为平台的端点控制器替他们做了这件事。

## 意图

通过把这项工作交给一个监视运行时环境、并对实例进行注册、健康检查和注销的组件，在不把注册逻辑放进每一个服务的情况下让[服务注册表](../服务注册表/)保持准确。

## 问题

设想一个库存服务作为十二个容器运行在一个集群中。调度器一整天都在移动它们：一个节点为了打补丁而被排空，一个自动扩缩容器在午餐时间添加了四个实例，一次部署一个实例一个实例地推出一个新版本。每一个实例在每次启动时都会得到一个新的 IP 地址和端口。想要访问库存服务的调用方需要一个关于它在哪里运行的最新列表，而这正是一个注册表所提供的。

总得有人把这些地址写进注册表中。显而易见的答案是让每一个实例在启动时注册自己，并在关闭时注销，这就是[自注册](../自注册/)。这是可行的，直到你审视你的集群。库存服务是用 TypeScript 编写的，定价服务是用 Go 编写的，一个遗留的报表作业是用 Java 8 编写的，还有一个你完全无法修改的供应商的欺诈评分容器。现在，它们中的每一个都需要一个注册表客户端、心跳逻辑、重试处理以及一个正确的关闭钩子。当一个实例被 `SIGKILL` 杀死或者它的节点断电时，不会有任何关闭钩子运行，而注册表会继续宣传一个死亡的地址，直到某个超时到期。

你最终会在每一种语言中都有重复的注册代码，团队之间的行为不一致，并且每当一个进程以糟糕的方式死亡时都会有陈旧的条目。更糟糕的是，服务实际上并不知道调用方应当使用的地址：在网络地址转换后面或者在一个覆盖网络中，它为自己看到的地址可能并不是其他任何人能够访问的地址。

## 背景与制约因素

- **实例是短暂的。** 地址会随着每一次部署、扩缩容事件和节点失败而改变。注册表必须快速地跟上。
- **多语言的集群。** 每种语言一个注册表客户端意味着同一个棘手逻辑的许多种实现，每一个都有它自己的缺陷。
- **你无法修改的代码。** 第三方镜像、遗留的二进制文件和托管的组件无法被教会注册它们自己。
- **进程会毫无预警地死亡。** 一个崩溃的实例无法注销它自己；必须由它之外的某个东西来注意到这一点。
- **平台已经知道了。** 启动容器的调度器知道它的地址、它的标签，以及它何时停止。
- **与平台的耦合。** 把注册移到平台中会把你的发现绑定到那个平台的能力上。
- **又多了一个活动部件。** 注册器本身必须是高可用的，否则注册会对每一个人都停止。

## 解决方案

运行一个注册器，它订阅部署环境的生命周期事件或轮询其状态，并据此对注册表进行调和。当一个实例启动并通过它的健康检查时，注册器添加它。当一个实例停止、健康检查失败或者从平台的视图中消失时，注册器移除它。

参与者有：

- **服务实例**：完成它的业务工作，并暴露一个健康端点。它不包含任何注册表代码。
- **部署平台**：启动和停止实例、并能报告正在运行什么的调度器或编排器（Kubernetes、Nomad、一个自动扩缩容组）。
- **注册器**：监视平台，对实例进行健康检查，并写入注册表。它就是那个“第三方”。
- **服务注册表**：可用实例的数据库，由客户端（[客户端发现](../客户端发现/)）或者由一个路由器或负载均衡器（[服务端发现](../服务端发现/)）读取。

关键的设计选择是让注册器进行**调和**，而不仅仅是作出反应。事件会丢失，注册器会重启，网络会分区。一个定期比较“平台说什么正在运行并且是健康的”与“注册表说了什么”并修复差异的注册器，可以从所有这些情况中恢复，而无需特殊处理。这与 Kubernetes 控制器所使用的电平触发的控制回路是一样的。

## 结构

```mermaid
flowchart LR
    Platform[Deployment platform] -- lifecycle events --> Registrar
    Registrar -- health checks --> A[Inventory instance A]
    Registrar -- health checks --> B[Inventory instance B]
    Registrar -- register / deregister --> Registry[(Service registry)]
    Client[Order service] -- lookup --> Registry
    Client -- request --> A
    Platform -- starts / stops --> A
    Platform -- starts / stops --> B
```

平台启动和停止实例，并把这些告诉注册器。注册器在注册每一个实例之前确认它是健康的，持续地进行检查，并在它停止或变得不健康时移除它。客户端或者代表它们的一个路由器在注册表中查找实例并直接调用它们。客户端和实例都从不与注册器通信。

## 示例

下面的注册器监视一个平台的实例事件，对候选实例进行健康检查，并每隔几秒钟对注册表进行一次调和。平台和注册表都是接口，所以同一个注册器可以针对 Kubernetes、Nomad 或一个云 API 工作，而测试可以使用内存中的假实现。

```typescript
export interface Instance {
  id: string;
  service: string;
  host: string;
  port: number;
  healthPath: string;
  labels: Record<string, string>;
}

export type PlatformEvent =
  | { type: "started"; instance: Instance }
  | { type: "stopped"; instanceId: string };

export interface DeploymentPlatform {
  listRunning(): Promise<Instance[]>;
  watch(signal: AbortSignal): AsyncIterable<PlatformEvent>;
}

export interface ServiceRegistry {
  register(instance: Instance): Promise<void>;
  deregister(instanceId: string): Promise<void>;
  listRegistered(): Promise<Instance[]>;
}

export interface RegistrarOptions {
  reconcileIntervalMs: number;
  healthTimeoutMs: number;
  unhealthyThreshold: number; // consecutive failures before removal
  registerOnly?: (instance: Instance) => boolean;
}

export class Registrar {
  private readonly failures = new Map<string, number>();

  constructor(
    private readonly platform: DeploymentPlatform,
    private readonly registry: ServiceRegistry,
    private readonly options: RegistrarOptions,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const timer = setInterval(() => {
      this.reconcile().catch((error) => console.error("reconcile failed", error));
    }, this.options.reconcileIntervalMs);
    signal.addEventListener("abort", () => clearInterval(timer), { once: true });

    await this.reconcile();
    for await (const event of this.platform.watch(signal)) {
      // Events make the registry fast; reconciliation makes it correct.
      if (event.type === "started") await this.consider(event.instance);
      else await this.remove(event.instanceId);
    }
  }

  async reconcile(): Promise<void> {
    const [running, registered] = await Promise.all([
      this.platform.listRunning(),
      this.registry.listRegistered(),
    ]);
    const runningIds = new Set(running.map((i) => i.id));

    for (const stale of registered.filter((i) => !runningIds.has(i.id))) {
      await this.remove(stale.id);
    }
    await Promise.all(running.map((instance) => this.consider(instance)));
  }

  private async consider(instance: Instance): Promise<void> {
    if (this.options.registerOnly && !this.options.registerOnly(instance)) return;

    if (await this.isHealthy(instance)) {
      this.failures.delete(instance.id);
      await this.registry.register(instance); // must be idempotent
      return;
    }
    const count = (this.failures.get(instance.id) ?? 0) + 1;
    this.failures.set(instance.id, count);
    if (count >= this.options.unhealthyThreshold) {
      await this.registry.deregister(instance.id);
    }
  }

  private async remove(instanceId: string): Promise<void> {
    this.failures.delete(instanceId);
    await this.registry.deregister(instanceId);
  }

  private async isHealthy(instance: Instance): Promise<boolean> {
    const url = `http://${instance.host}:${instance.port}${instance.healthPath}`;
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(this.options.healthTimeoutMs),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

// Usage: register every instance labeled for discovery.
const controller = new AbortController();
const registrar = new Registrar(platformClient, consulRegistry, {
  reconcileIntervalMs: 10_000,
  healthTimeoutMs: 2_000,
  unhealthyThreshold: 3,
  registerOnly: (instance) => instance.labels["discovery"] === "enabled",
});

process.on("SIGTERM", () => controller.abort());
await registrar.run(controller.signal);
```

`platformClient` 和 `consulRegistry` 代表围绕着你的编排器的 API 和你的注册表的 API 的适配器。注意库存服务本身包含了什么：什么都没有。它只需要诚实地提供 `/health`。`registerOnly` 谓词让团队可以用一个标签来选择加入，这正是诸如 Registrator 和 Kubernetes 端点机制之类的真实注册器决定发布什么的方式。

## 何时使用

- 你的服务运行在一个已经知道实例何时启动和停止的编排器或自动扩缩容平台上。
- 集群是多语言的，而你不希望在每一种语言中都有一个注册表客户端和心跳循环。
- 你运行着你无法修改的软件：供应商镜像、遗留的二进制文件、数据库或者托管的代理，它们仍然需要是可发现的。
- 实例常常突然死亡（竞价实例、可抢占的节点、内存不足导致的终止），而陈旧的注册表条目曾经造成过中断。
- 一个平台团队负责发现，并希望注册对每一个团队都表现得完全一样。

## 何时不使用

- 你的平台已经在做这件事了。在 Kubernetes 上，端点控制器就是一个第三方注册器；在它之上再构建一个通常是重复的。
- 你在固定的主机上有少数几个长期存在的实例。一个静态的配置文件或 DNS 记录比任何注册表都更简单。
- 实例必须发布只有进程自己才知道的、丰富的、特定于运行时的元数据（它们拥有哪些分区，它们加载了哪一组功能）。[自注册](../自注册/)把这些知识放在了它所在的地方。
- 你运行在一个没有可供监视的生命周期 API 的平台上。一个靠扫描端口来猜测的注册器是脆弱的。
- 你无法以高可用的方式运行注册器。一个崩溃的单一注册器会冻结注册表，这比每个服务自己注册更糟糕。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 服务不包含任何注册代码，并保持与平台无关 | 发现现在依赖于平台提供生命周期信息 |
| 适用于任何语言以及你无法修改的代码 | 注册器是又一个需要构建、运行和监控的高可用组件 |
| 崩溃的实例会被移除，即使它们无法清理自己 | 注册会稍微滞后于现实，取决于事件投递和检查间隔 |
| 注册策略（健康阈值、选择加入的标签）在各个团队之间是一致的 | 注册器只能看到它能观察到的东西：地址、标签和健康状况，而不是内部状态 |
| 注册器知道外部可访问的地址，而不是进程所看到的地址 | 调试“为什么我的实例没有被注册”要跨越两个组件和两个团队 |

核心矛盾在于关于一个实例的知识应当存在于哪里。平台对于那些对路由很重要的事实（地址、生命周期、健康状况）比进程本身更有权威，尤其是在一次崩溃之后。进程更详细地知道它自己的就绪状态和元数据。第三方注册押注的是平台的知识加上一个好的健康端点就足够了，这对于大多数无状态的请求-响应服务来说是成立的。当一个实例的可路由性依赖于内部状态时，把那个状态推入健康端点或平台标签中，而不是放弃这个模式。

## 实现要点

- **进行调和，而不仅仅是作出反应。** 把事件当作一种延迟优化，而把定期的调和当作正确性的来源。丢失的事件、注册器重启和分区都会由下一次调和处理。
- **让注册是幂等的。** 把同一个实例注册两次必须是无害的。用来自平台的一个稳定的实例 ID 作为注册表条目的键。
- **把存活与就绪分开。** 只在实例报告已经准备好提供服务时才注册，而不仅仅是它还活着。一个仍在预热的 JVM 是存活的，但还没有就绪。
- **在移除之前排空。** 在一次计划中的关闭时，先注销，等待客户端的缓存过期，然后让平台停止进程。Kubernetes 通过就绪状态的变化和一个停止前的延迟实现了这个顺序。
- **安全地运行多个注册器。** 要么选举一个领导者（参见[领导者选举](../领导者选举/)），要么让每一次写入都是幂等的，使两个注册器的结果一致。
- **把注册表一侧的过期作为一道后备防线。** 给条目一个由注册器刷新的生存时间。如果注册器死亡了，陈旧的条目最终仍然会老化消失。
- **用假实现进行测试。** 内存中的平台和注册表实现让你可以在快速的单元测试中模拟丢失的事件、反复变化的健康检查以及注册器重启。

## 已知应用

- Kubernetes：端点和 EndpointSlice 控制器监视 Pod，并为每一个 Service 记录就绪的 Pod 地址，kube-proxy 和服务网格随后把它们用于路由。
- Registrator，一个来自 Glider Labs 的开源工具，监视 Docker 守护进程，并在 Consul、etcd 或 SkyDNS 中注册容器。
- AWS Auto Scaling 组在 EC2 实例启动和终止时，在 Elastic Load Balancing 目标组中注册和注销它们。
- HashiCorp Consul 可以通过它的目录 API 注册外部服务，由 Consul ESM（External Service Monitor）执行它们的健康检查。
- Netflix Prana，一个向 Eureka 注册非 JVM 服务的边车，是一个早期的变体，在其中第三方运行在每一个实例旁边，而不是集中运行。

## 相关模式

- [服务注册表](../服务注册表/)：注册器所保持更新的数据库。
- [自注册](../自注册/)：替代方案，在那里每一个实例注册它自己。当实例持有平台无法看到的元数据时选择它。
- [客户端发现](../客户端发现/)和[服务端发现](../服务端发现/)：调用方消费注册器所写入内容的两种方式。
- [健康端点监控](../健康端点监控/)：注册器依赖它来决定谁是健康的端点。
- [边车模式](../边车模式/)：一个注册器可以作为每个实例的一个边车运行，而不是作为一个中心组件。
- [每容器一个服务](../每容器一个服务/)：容器编排器是一个第三方注册器的天然归宿。
- [微服务底座](../微服务底座/)：如果你改为选择自注册，那就是放置注册代码的地方。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 3 章“Interprocess communication in a microservice architecture”。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: 3rd Party Registration”，microservices.io。<https://microservices.io/patterns/3rd-party-registration.html>
- Chris Richardson，“Pattern: Self Registration”，microservices.io。<https://microservices.io/patterns/self-registration.html>
- Chris Richardson，“Pattern: Service registry”，microservices.io。<https://microservices.io/patterns/service-registry.html>
- Kubernetes 文档，“EndpointSlices”。<https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/>
- Kubernetes 文档，“Service”。<https://kubernetes.io/docs/concepts/services-networking/service/>
- Glider Labs，Registrator。<https://github.com/gliderlabs/registrator>
- Amazon Web Services，“Use Elastic Load Balancing to distribute incoming application traffic in your Auto Scaling group”，Amazon EC2 Auto Scaling 用户指南。<https://docs.aws.amazon.com/autoscaling/ec2/userguide/autoscaling-load-balancer.html>
- HashiCorp，“Register and monitor external services with Consul ESM”，Consul 教程。<https://developer.hashicorp.com/consul/tutorials/connect-services/service-registration-external-services>
- Wikipedia，“Service discovery”。<https://en.wikipedia.org/wiki/Service_discovery>
