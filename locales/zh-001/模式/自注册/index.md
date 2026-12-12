---
title: 自注册
slug: 自注册
category: microservices
kind: pattern
summary: 每一个服务实例在启动时向服务注册表注册自己，用心跳让它的注册保持存活，并在关闭时注销。
aliases:
  - 自我注册
  - Self-Registration
tags:
  - microservices
  - service-discovery
  - distributed-systems
  - lifecycle
related:
  - 服务注册表
  - 第三方注册
  - 客户端发现
  - 服务端发现
  - 心跳
  - 租约
  - 微服务底座
  - 健康端点监控
---
# 自注册

## 概要

使用自注册时，一个服务实例负责它自己在[服务注册表](../服务注册表/)中的条目。当它准备好提供服务时，它注册自己的名称和地址；在它运行期间，它定期续期那个注册；当它关闭时，它移除这个注册。如果实例没有道别就死亡了，注册会自行过期。

## 别名

自我注册（Self-Registration），或者自注册模式。与之对应的是[第三方注册](../第三方注册/)，在那里由一个单独的注册器来完成这项工作。

## 意图

通过让最清楚一个实例何时就绪、何时健康以及何时即将停止的那个组件（实例本身）直接报告这些事实，来让注册表保持准确。

## 问题

一家物流公司在一组由它自己的脚本管理的虚拟机上运行着它的追踪服务，没有容器编排器。其他服务通过一个 Consul 注册表、使用[客户端发现](../客户端发现/)来找到追踪服务的实例。

总得有人把每一个新的追踪服务实例放进注册表中。部署脚本可以做这件事，但它们只知道一个进程被启动了，而不知道它已经完成了加载它的路线缓存并连接到它的数据库，这大约需要四十秒。过早地注册会把流量发送给一个返回错误的实例。脚本也完全不知道一个实例在凌晨 3 点崩溃了。基础设施中没有任何东西知道实例真实的生命周期，而平台也没有任何用于注册器的钩子。然而，实例本身确切地知道它何时就绪、何时降级，以及何时被要求停止。

## 背景与制约因素

- **实例最了解它自己的状态**：它何时就绪，何时正在关闭，它有什么版本和能力。
- **崩溃不会自我宣告。** 一个死亡的实例无法注销，所以注册必须在没有续期时过期。
- **平台可能帮不上忙。** 普通的虚拟机、裸机或较旧的调度器可能不提供用于第三方注册的钩子。
- **与注册表的耦合。** 注册代码把每一个服务都绑定到一个特定注册表的 API 上。
- **每一种语言都需要它。** 如果服务是用好几种语言编写的，每一种都需要一个正确的注册客户端。
- **优雅关闭很重要。** 在停止之前注销可以避免把流量发送给一个即将离开的实例。

## 解决方案

把注册构建到服务的生命周期中，通常通过一个共享库或一个[微服务底座](../微服务底座/)：

1. **就绪时**：在实例完成启动之后（连接已打开、缓存已预热、迁移已检查），向注册表注册。包括一个唯一的实例 ID、服务名称、地址、端口，以及诸如版本和可用区之类的元数据。
2. **运行期间**：按一个定时器续期注册，这是一个延长有时限的[租约](../租约/)的[心跳](../心跳/)。或者，注册一个由注册表探测的健康检查 URL。如果一次续期发现注册表不再认识这个实例（例如在一次注册表重启之后），就重新注册。
3. **关闭时**：当实例收到一个终止信号时，先注销，短暂地等待消费者看到这个变化，完成进行中的请求，然后退出。
4. **崩溃时**：什么都不做，因为什么都做不了。租约会过期，而注册表会移除这个条目。

参与者有：

- **服务实例**：把注册逻辑作为它的生命周期的一部分来运行。
- **注册客户端**：调用注册表的 API 并运行心跳定时器的库。
- **服务注册表**：存储注册，并让那些没有被续期的注册过期。
- **消费者**：读取注册表的客户端或路由器。

自注册回答的是“由谁写入注册表？”。它没有说由谁来读取注册表，所以它可以与[客户端发现](../客户端发现/)或[服务端发现](../服务端发现/)中的任何一个结合使用。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Starting
    Starting --> Registered: ready, register(ttl)
    Registered --> Registered: heartbeat renews lease
    Registered --> Draining: SIGTERM, deregister
    Draining --> [*]: in-flight requests done
    Registered --> Expired: crash, heartbeats stop
    Expired --> [*]: registry removes entry after TTL
```

一个实例在启动期间是不可见的，只有在就绪之后才可见，由心跳保持可见，并在一次优雅关闭期间被显式地移除，或者在一次崩溃之后、它的租约耗尽时被隐式地移除。

## 示例

这个示例使用 HashiCorp Consul 的 agent HTTP API 注册一个追踪服务实例，使用一个由实例按定时器通过的[生存时间](https://en.wikipedia.org/wiki/Time_to_live)（TTL）检查。它只在启动工作完成之后才注册，在 Consul 忘记它时重新注册，并在收到 `SIGTERM` 时先注销再排空。

```typescript
import { createServer } from "node:http";
import { hostname } from "node:os";

interface Registration {
  serviceName: string;
  instanceId: string;
  address: string;
  port: number;
  tags: string[];
  meta: Record<string, string>;
}

export class ConsulSelfRegistration {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly reg: Registration,
    private readonly consulUrl = "http://127.0.0.1:8500",
    private readonly ttlSeconds = 15,
  ) {}

  private async put(path: string, body?: unknown): Promise<Response> {
    return fetch(this.consulUrl + path, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(2_000),
    });
  }

  private async register(): Promise<void> {
    const res = await this.put("/v1/agent/service/register", {
      ID: this.reg.instanceId,
      Name: this.reg.serviceName,
      Address: this.reg.address,
      Port: this.reg.port,
      Tags: this.reg.tags,
      Meta: this.reg.meta,
      Check: {
        TTL: `${this.ttlSeconds}s`,
        DeregisterCriticalServiceAfter: "1m", // clean up after a crash
      },
    });
    if (!res.ok) throw new Error(`Consul registration failed: ${res.status}`);
    await this.heartbeat();
  }

  private async heartbeat(): Promise<void> {
    const res = await this.put(`/v1/agent/check/pass/service:${encodeURIComponent(this.reg.instanceId)}`);
    if (res.status === 404 || res.status === 500) {
      // Consul no longer knows this check, for example after an agent restart.
      await this.register();
    }
  }

  async start(): Promise<void> {
    await this.register();
    const intervalMs = (this.ttlSeconds * 1000) / 3; // renew well before the TTL runs out
    this.timer = setInterval(() => {
      this.heartbeat().catch((err) => console.warn("heartbeat failed", err));
    }, intervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.put(`/v1/agent/service/deregister/${encodeURIComponent(this.reg.instanceId)}`).catch(() => {
      // If this fails, the TTL check and DeregisterCriticalServiceAfter clean up.
    });
  }
}

// Usage: the Tracking service
declare function loadRouteCache(): Promise<void>;
declare function handleRequest(req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse): void;

const port = Number(process.env.PORT ?? 8080);
const server = createServer(handleRequest);

await loadRouteCache(); // slow startup work happens before registration
await new Promise<void>((resolve) => server.listen(port, resolve));

const registration = new ConsulSelfRegistration({
  serviceName: "tracking",
  instanceId: `tracking-${hostname()}-${port}`,
  address: process.env.HOST_IP ?? "127.0.0.1",
  port,
  tags: ["http"],
  meta: { version: process.env.APP_VERSION ?? "dev", zone: process.env.ZONE ?? "eu-west-1a" },
});
await registration.start();
console.log("tracking registered and serving");

process.once("SIGTERM", async () => {
  await registration.stop(); // 1. stop new traffic
  await new Promise((r) => setTimeout(r, 5_000)); // 2. let consumers' caches catch up
  server.close(() => process.exit(0)); // 3. finish in-flight requests, then exit
});
```

操作的顺序承载了大部分的价值。在 `loadRouteCache` 之后注册意味着消费者永远不会看到一个启动了一半的实例。在 `server.close` 之前注销意味着消费者会停止挑选这个实例，而它仍然能够应答那些已经在路上的请求。TTL 检查加上 `DeregisterCriticalServiceAfter` 覆盖了代码无法处理的情况：一次崩溃。

## 何时使用

- 部署平台不提供注册器或钩子，例如普通的虚拟机、裸机或一个自定义的调度器。
- 实例的就绪状态依赖于一个外部注册器无法很好地观察到的内部状态。
- 你有一个已经提供了注册功能的[微服务底座](../微服务底座/)或框架，例如配合 Eureka 或 Consul 的 Spring Cloud，所以每个服务的成本只是几行配置。
- 服务是用一两种语言编写的，所以维护注册库是可以管理的。
- 实例希望发布丰富的、自描述的元数据（API 版本、支持的功能、分片范围）。

## 何时不使用

- 你的平台已经知道实例在哪里运行，并为你注册它们，就像 Kubernetes 对 Service 端点所做的、或者一个云提供商对负载均衡器目标组所做的那样。使用[第三方注册](../第三方注册/)，并让服务保持与注册表无关。
- 服务是用许多种语言编写的，或者包括你无法修改的供应商软件。
- 你希望之后在不触及每一个服务的情况下更换注册表技术。
- 你运行着一个[服务网格](../服务网格/)，它的控制平面已经从平台中发现了工作负载。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 实例恰好在它就绪时注册，并恰好在它停止时注销 | 每一个服务都被耦合到注册表的 API 和客户端库上 |
| 没有需要部署和运维的额外注册器组件 | 注册逻辑必须用你所使用的每一种语言实现 |
| 实例可以发布关于它们自己的详细元数据 | 一个有缺陷的实例可能会在无法服务真实请求的同时继续发送心跳 |
| 适用于没有发现支持的平台 | 崩溃会留下陈旧的条目，直到租约过期 |

核心矛盾在于知识与耦合之间。实例精确地知道它自己的生命周期，这让它的注册在重要的时刻是准确的：启动和优雅关闭。但这份知识的代价是把每一个服务都绑定到注册表基础设施上，而这恰恰是平台如今在应用程序之外处理的那类关注点。在一个现代的编排器上，配合就绪探测的第三方注册能在没有耦合的情况下给你大部分的准确性。

## 实现要点

- **在就绪时注册，而不是在进程启动时。** 把注册挂接到服务真正能够提供服务的那个时间点上。
- **从一条反映健康状况的路径发送心跳。** 一个在数据库连接池已经耗尽时仍然触发的定时器，会报告一个每一个请求都在失败的实例是健康的；让心跳基于一个真正的就绪检查，或者改为让注册表探测一个[健康端点监控](../健康端点监控/)。
- **使用一个稳定的、唯一的实例 ID**，使一次注册表重启之后的重新注册会替换旧的条目，而不是重复它。
- **在续期被拒绝时重新注册。** 注册表会在重启或故障转移之后丢失状态；把“未知的实例”当作一个重新注册的信号。
- **处理终止信号。** 注销，等待大约一个消费者缓存刷新间隔，排空，然后退出。容器平台会发送 `SIGTERM`，并在 `SIGKILL` 之前等待一个宽限期。
- **注册正确的地址。** 在 NAT（网络地址转换）后面或者在容器中，进程所看到的地址可能不是消费者能够访问的地址；从环境中传入它。
- **测试。** 在一个集成测试中用 `SIGKILL` 杀死进程，并确认条目在 TTL 之内消失；重启注册表，并确认实例回来了。

## 已知应用

Netflix Eureka 客户端在启动时注册它们自己，并默认每 30 秒续期它们的租约；Spring Cloud Netflix 让这对 Spring Boot 应用程序来说是自动的。Spring Cloud Consul 在启动时向 Consul 注册应用程序，并在关闭时注销它们。基于 Apache ZooKeeper 的系统常常使用临时节点作为一种自注册机制，这种节点由一个进程为它自己创建，并在它的会话结束时消失。

## 相关模式

- [服务注册表](../服务注册表/)：存储注册的地方。
- [第三方注册](../第三方注册/)：替代方案，在那里一个单独的注册器监视平台并注册实例。
- [客户端发现](../客户端发现/)和[服务端发现](../服务端发现/)：发现的读取一侧；两者都可以与自注册一起工作。
- [心跳](../心跳/)和[租约](../租约/)：移除崩溃实例的存活机制。
- [健康端点监控](../健康端点监控/)：心跳的一种替代或补充，在那里由注册表探测实例。
- [微服务底座](../微服务底座/)：在服务之间共享的注册代码的天然归宿。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns: With Examples in Java*，Manning，2018 年，第 3 章。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Self Registration”，microservices.io。<https://microservices.io/patterns/self-registration.html>
- Chris Richardson，“Pattern: 3rd Party Registration”，microservices.io。<https://microservices.io/patterns/3rd-party-registration.html>
- HashiCorp，Consul API 文档，“Service - Agent HTTP API”。<https://developer.hashicorp.com/consul/api-docs/agent/service>
- Netflix，Eureka 项目及其 wiki。<https://github.com/Netflix/eureka>
- Spring Cloud Netflix 参考文档。<https://docs.spring.io/spring-cloud-netflix/reference/spring-cloud-netflix.html>
- Kubernetes 文档，“Pod Lifecycle”，关于终止和宽限期。<https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>
- Patrick Hunt、Mahadev Konar、Flavio P. Junqueira 和 Benjamin Reed，“ZooKeeper: Wait-free coordination for Internet-scale systems”，USENIX ATC 2010。
- Wikipedia，“Service discovery”。<https://en.wikipedia.org/wiki/Service_discovery>
