---
title: 客户端发现
slug: 客户端发现
category: microservices
kind: pattern
summary: 调用方服务自己查询一个服务注册表，并使用它自己的负载均衡逻辑选择要调用哪个实例。
aliases:
  - 客户端服务发现
  - 客户端负载均衡
  - Client-Side Service Discovery
  - Client-Side Load Balancing
tags:
  - microservices
  - service-discovery
  - load-balancing
  - distributed-systems
related:
  - 服务注册表
  - 服务端发现
  - 自注册
  - 断路器
  - 重试
  - 微服务底座
  - 服务网格
---
# 客户端发现

## 概要

在客户端发现中，想要发起一个请求的服务在一个[服务注册表](../服务注册表/)中查找目标的可用实例，用一种[负载均衡](https://en.wikipedia.org/wiki/Load_balancing_(computing))算法挑选其中一个，然后直接调用它。请求路径上没有路由器或负载均衡器。智能存在于每一个客户端内部的一个库中。

## 别名

客户端服务发现（Client-Side Service Discovery）。负载均衡的那一半常常被称为客户端负载均衡（client-side load balancing），例如 Netflix Ribbon 或 gRPC 的客户端负载均衡策略。

## 意图

让一个服务可以在没有中间跳的情况下找到并调用另一个服务的健康实例，同时让调用方完全控制它如何在这些实例之间进行选择。

## 问题

一个运输服务调用一个运费服务来为包裹定价，在峰值时每秒大约 2,000 次。运费服务运行着十二个实例，分布在三个可用区中，而集群在每一次部署期间都会发生变化。

在它们之间放置一个负载均衡器会增加一个网络跳，以及又一个需要配置和付费的组件，而那个负载均衡器仍然需要得知存在哪些运费服务实例。它还会替调用方做出每一个决策：它无法知道这个特定的运输服务实例更愿意留在它自己的可用区之内以避免跨可用区的数据传输费用，或者它应当避开一个已经连续三次向这个调用方返回错误的实例。运输团队希望尽可能直接地调用运费服务，带有智能的实例选择，并且仍然能应对实例的出现和消失。

## 背景与制约因素

- **实例会移动。** 地址会随着扩缩容和部署而改变，所以必须在运行时查找它们。
- **每一跳都有代价。** 一个中间层会增加延迟、容量规划和一个故障点。
- **调用方知道一个中心均衡器所不知道的东西**：它们自己的可用区、它们最近在每一个实例上的错误率、请求亲和键。
- **每一个客户端都需要这个逻辑。** 每一个服务中的发现代码意味着每种语言一个库，以及协调的升级。
- **与注册表的耦合。** 与注册表通信的客户端会被绑定到它的 API 和可用性上。

## 解决方案

在每一个调用方服务中嵌入一个发现客户端。它做四件事：

1. **解析**：向注册表查询目标服务的健康实例，按诸如版本或可用区之类的元数据进行过滤。
2. **缓存与刷新**：把实例列表保存在内存中，并通过轮询或监视通知来更新它，使查找不会在每一次调用时都打到注册表上。
3. **选择**：用一种负载均衡策略为每一个请求选择一个实例：轮询、随机、最少未完成请求、“两个随机选择的力量”（power of two choices）、可用区优先，或者为了亲和性而使用[一致性哈希](../一致性哈希/)。
4. **反馈**：跟踪每一个实例的失败，暂时跳过行为异常的实例（异常值驱逐），并在安全的时候在一个不同的实例上重试请求。

实例本身通过[自注册](../自注册/)或[第三方注册](../第三方注册/)进入注册表；客户端发现只是查找的那一侧。

参与者有：

- **服务注册表**：实例位置的来源。
- **发现客户端**：调用方中缓存列表并监视变更的库。
- **负载均衡器（进程内）**：选择策略。
- **调用方**：业务代码，它请求“rates”并得到一个具体的地址。
- **服务实例**：被直接调用的目标。

与[服务端发现](../服务端发现/)的区别在于这个逻辑的位置。在这里，它在每一个客户端进程内部运行。在那里，它在一个客户端通过固定地址调用的路由器或负载均衡器中运行。

## 结构

```mermaid
flowchart LR
    subgraph Shipping["Shipping service instance"]
        BL[Business code] --> DC[Discovery client<br/>cache + load balancer]
    end
    REG[(Service registry)]
    DC -- "watch(rates)" --> REG
    R1[Rates 10.0.1.5]
    R2[Rates 10.0.2.9]
    R3[Rates 10.0.3.4]
    R1 -. register .-> REG
    R2 -. register .-> REG
    R3 -. register .-> REG
    DC -- "direct HTTP call" --> R2
```

实例向注册表注册。运输服务中的发现客户端保存着一份被缓存、被监视的运费服务实例副本。对于每一次调用，它在本地选择一个实例，并把请求直接发送给它。注册表是在后台被查询的，而不在请求路径上。

## 示例

这个发现客户端缓存来自注册表的实例，优先选择调用方自己的可用区，基于进行中的请求使用“两个随机选择的力量”策略，在连续失败之后驱逐实例，并在一个不同的实例上重试幂等的请求。

```typescript
interface Instance {
  id: string;
  url: string; // e.g. "http://10.0.2.9:8080"
  zone: string;
}

interface RegistryClient {
  // Long-polls until the list changes after knownIndex; returns the new list and index.
  watch(service: string, knownIndex: number): Promise<{ instances: Instance[]; index: number }>;
}

interface InstanceStats {
  inFlight: number;
  consecutiveFailures: number;
  ejectedUntil: number;
}

export class NoInstanceAvailableError extends Error {
  constructor(service: string) {
    super(`No available instance of ${service}`);
    this.name = "NoInstanceAvailableError";
  }
}

export class DiscoveryClient {
  private instances: Instance[] = [];
  private readonly stats = new Map<string, InstanceStats>();
  private ready: Promise<void>;
  private stopped = false;

  constructor(
    private readonly registry: RegistryClient,
    private readonly service: string,
    private readonly localZone: string,
    private readonly maxFailures = 3,
    private readonly ejectionMs = 30_000,
  ) {
    this.ready = this.refreshLoop();
  }

  private refreshLoop(): Promise<void> {
    let index = -1;
    let resolveReady!: () => void;
    const firstLoad = new Promise<void>((r) => (resolveReady = r));
    void (async () => {
      while (!this.stopped) {
        try {
          const result = await this.registry.watch(this.service, index);
          this.instances = result.instances; // keep the old list if the registry fails
          index = result.index;
          resolveReady();
        } catch {
          await new Promise((r) => setTimeout(r, 2_000));
        }
      }
    })();
    return firstLoad;
  }

  private statsFor(id: string): InstanceStats {
    let s = this.stats.get(id);
    if (!s) this.stats.set(id, (s = { inFlight: 0, consecutiveFailures: 0, ejectedUntil: 0 }));
    return s;
  }

  private choose(exclude: Set<string>): Instance {
    const now = Date.now();
    const usable = this.instances.filter((i) => !exclude.has(i.id) && this.statsFor(i.id).ejectedUntil <= now);
    const local = usable.filter((i) => i.zone === this.localZone);
    const pool = local.length > 0 ? local : usable;
    if (pool.length === 0) throw new NoInstanceAvailableError(this.service);

    // Power of two choices: sample two, take the one with fewer requests in flight.
    const a = pool[Math.floor(Math.random() * pool.length)]!;
    const b = pool[Math.floor(Math.random() * pool.length)]!;
    return this.statsFor(a.id).inFlight <= this.statsFor(b.id).inFlight ? a : b;
  }

  async request(path: string, init: RequestInit = {}, attempts = 2): Promise<Response> {
    await this.ready;
    const idempotent = ["GET", "HEAD", "PUT", "DELETE"].includes(init.method ?? "GET");
    const tried = new Set<string>();
    let lastError: unknown;

    for (let attempt = 0; attempt < (idempotent ? attempts : 1); attempt++) {
      const instance = this.choose(tried);
      tried.add(instance.id);
      const s = this.statsFor(instance.id);
      s.inFlight++;
      try {
        const res = await fetch(instance.url + path, { ...init, signal: AbortSignal.timeout(1_000) });
        if (res.status >= 500) throw new Error(`${instance.id} returned ${res.status}`);
        s.consecutiveFailures = 0;
        return res;
      } catch (err) {
        lastError = err;
        if (++s.consecutiveFailures >= this.maxFailures) {
          s.ejectedUntil = Date.now() + this.ejectionMs;
          s.consecutiveFailures = 0;
        }
      } finally {
        s.inFlight--;
      }
    }
    throw lastError;
  }

  stop(): void {
    this.stopped = true;
  }
}

// Usage inside the Shipping service
declare const registry: RegistryClient;
const rates = new DiscoveryClient(registry, "rates", process.env.ZONE ?? "us-east-1a");

const res = await rates.request("/quotes?from=10115&to=80331&weightGrams=2300");
const quote = (await res.json()) as { carrier: string; priceCents: number };
console.log(`Cheapest: ${quote.carrier} at ${quote.priceCents / 100} EUR`);
```

业务代码请求“rates”和一个路径；其他一切都是库的工作。注册表永远不在请求路径上，而如果它变得无法访问，客户端会继续使用它最后已知的列表。一个真实的系统会把这与每个实例或每个服务的一个[断路器](../断路器/)以及重试之间的退避搭配使用。

## 何时使用

- 服务之间的延迟和吞吐量重要到一个额外的代理跳是不受欢迎的。
- 调用方能从做出它们自己的路由决策中获益：可用区亲和、按键的粘性路由、按调用方的异常值检测。
- 你的服务是用一两种语言编写的，所以一个共享的发现库（或者一个[微服务底座](../微服务底座/)）是可行的。
- 你已经运行着一个诸如 Eureka 或 Consul 之类的注册表，以及一个与之集成的框架，例如 Spring Cloud。
- 你使用带有长连接的 gRPC，在那里在一个代理处进行按连接的负载均衡会很差地分散负载。

## 何时不使用

- 服务是用许多种语言编写的；为每一种语言维护等价的、经过良好测试的发现库代价很高。
- 你的平台已经给了你[服务端发现](../服务端发现/)，例如 Kubernetes Service 或一个云负载均衡器，并且它的行为已经足够好了。
- 你运行着一个[服务网格](../服务网格/)。边车代理在进程外完成发现和均衡，所以应用程序应当使用一个普通的本地地址。
- 客户端不在你的控制之下（浏览器、移动应用、合作伙伴）；它们应当调用一个诸如[API 网关](../api-网关/)之类的稳定端点。
- 你希望安全团队集中地控制流量策略，而不是信任每一个客户端库都会强制执行它们。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有额外的网络跳，也没有需要运行的代理 | 发现逻辑必须存在于每一个客户端中，以每一种语言实现 |
| 调用方做出智能的、感知上下文的负载均衡决策 | 客户端被耦合到注册表的 API 和语义上 |
| 没有中心负载均衡器的瓶颈 | 库的升级需要重新部署每一个调用方 |
| 与诸如 gRPC 之类的长连接配合良好 | 策略（超时、重试、TLS）分散在许多服务中 |

核心矛盾在于控制与统一性之间。把发现放在客户端中给了每一个调用方最多的信息和最短的路径，但它也把一块基础设施变成了每一个团队都要携带、每一种语言都要重新实现的应用程序代码。许多从客户端库起步的组织后来都把这个逻辑移到了边车代理中，这既保留了直接的路径，又把代码从应用程序中拿了出来。

## 实现要点

- **永远不要在每一个请求上都进行解析。** 缓存列表并通过监视来刷新它；注册表应当只看到每个客户端少数几个请求，而不是每次调用一个。
- **在注册表中断时存活下来。** 继续从缓存的列表提供服务。一次注册表中断应当阻塞部署，而不是流量。
- **把列表当作一个提示。** 它可能会陈旧几秒钟，所以要把发现与超时以及在另一个实例上的重试结合起来。
- **只重试幂等的操作**，或者使用一个幂等键，使一次超时之后的重试不会向客户收两次费。
- **有意识地挑选策略。** 对于均匀的请求，轮询就很好；最少未完成请求或“两个随机选择的力量”能好得多地处理不均匀的请求成本。
- **留意惊群效应。** 当一个新的实例出现时，全都偏好负载最低的实例的客户端可能会同时涌向它；慢启动爬升会有所帮助。
- **测试。** 用一个假的注册表和假的时钟对选择逻辑进行单元测试；用在请求中途被杀死的实例进行集成测试。

## 已知应用

Netflix Eureka 配合 Ribbon 客户端负载均衡器是规范的实现；Spring Cloud 现在提供了 Spring Cloud LoadBalancer 来担当同样的角色。gRPC 客户端支持名称解析器和诸如 `round_robin` 之类的负载均衡策略，包括通过来自一个控制平面的 xDS 进行解析。Finagle，Twitter 的 RPC 库，基于来自一个服务发现系统的地址进行客户端负载均衡。Consul 客户端可以直接查询它的 HTTP API 来获取健康的实例。

## 相关模式

- [服务注册表](../服务注册表/)：这个模式所查询的数据库。
- [服务端发现](../服务端发现/)：替代方案，在那里由一个路由器进行查找和选择。
- [自注册](../自注册/)和[第三方注册](../第三方注册/)：实例最初是如何进入注册表的。
- [断路器](../断路器/)和[重试](../重试/)：一个发现客户端应当与之结合的弹性模式。
- [微服务底座](../微服务底座/)：发现客户端库的一个常见归宿。
- [服务网格](../服务网格/)：把客户端发现移到一个边车代理中，移出应用程序。
- [一致性哈希](../一致性哈希/)：一种让同一个键的请求保持在同一个实例上的选择策略。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns: With Examples in Java*，Manning，2018 年，第 3 章。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Client-side service discovery”，microservices.io。<https://microservices.io/patterns/client-side-discovery.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年。<https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Netflix，Ribbon 项目。<https://github.com/Netflix/ribbon>
- Spring Cloud Commons 文档，“Spring Cloud LoadBalancer”。<https://docs.spring.io/spring-cloud-commons/reference/spring-cloud-commons/loadbalancer.html>
- gRPC 文档，“Load Balancing in gRPC”。<https://github.com/grpc/grpc/blob/master/doc/load-balancing.md>
- Michael Mitzenmacher，“The Power of Two Choices in Randomized Load Balancing”，IEEE Transactions on Parallel and Distributed Systems，2001 年。
- Wikipedia，“Service discovery”。<https://en.wikipedia.org/wiki/Service_discovery>
