---
title: 服务端发现
slug: 服务端发现
category: microservices
kind: pattern
summary: 客户端把请求发送到位于一个众所周知的地址上的路由器或负载均衡器，由那个路由器查找服务注册表，并把每一个请求转发给一个健康的实例。
aliases:
  - 服务端服务发现
  - Server-Side Service Discovery
tags:
  - microservices
  - service-discovery
  - load-balancing
  - distributed-systems
  - infrastructure
related:
  - 服务注册表
  - 客户端发现
  - 第三方注册
  - api-网关
  - 服务网格
  - 边车模式
  - 健康端点监控
---
# 服务端发现

## 概要

在服务端发现中，一个客户端通过一个位于稳定地址上的路由器（常常是一个[负载均衡器](https://en.wikipedia.org/wiki/Load_balancing_(computing))）调用一个服务。路由器查阅[服务注册表](../服务注册表/)，选择一个健康的实例，并转发请求。客户端完全不包含任何发现逻辑：它们只是调用一个名称。

## 别名

服务端服务发现（Server-Side Service Discovery）。在实践中，它以产品的名称出现：一个 Kubernetes Service、一个云负载均衡器目标组，或者一个带有动态上游的代理。

## 意图

通过把发现和负载均衡放在共享的基础设施中，让它们远离客户端代码，使任何语言的任何客户端都可以通过一个固定的地址访问任何服务。

## 问题

一家保险公司运行着用 Java、Python、Go 和 Node.js 编写的服务，外加几个它无法修改的供应商产品。报价服务需要调用核保服务；一个 Python 批处理作业需要调用保单服务；一个打包的理赔产品需要调用文档服务。

这些服务中的每一个的实例都在来来去去。使用[客户端发现](../客户端发现/)时，这些调用方中的每一个都需要一个发现库，它要使用注册表的协议进行通信、缓存实例列表、均衡负载并驱逐失败的实例，要用四种语言实现、保持一致，而对于供应商产品来说则是不可能的。平台团队希望每一个调用方都能说 `http://underwriting/`，并让请求落在一个健康的实例上，而逻辑只在恰好一个地方维护。

## 背景与制约因素

- **异构的客户端。** 使用许多种语言的服务，以及一些你无法修改的代码。
- **实例是动态的。** 健康实例的集合在不断地变化。
- **集中控制很有吸引力。** 一个用于负载均衡策略、TLS、连接限制和指标的地方。
- **每一跳都有代价。** 路径上的一个路由器会增加延迟，并且必须随着流量而扩展。
- **路由器必须是高可用的。** 如果它失败了，那个服务的每一个客户端都会失败。
- **平台已经提供了路由器。** 容器编排器和云都包含与它们自己的注册表集成的负载均衡器。

## 解决方案

在客户端与服务实例之间放置一个路由器。路由器为每一个服务或每一组服务提供一个稳定的地址，通常是一个 DNS 名称或虚拟 IP。客户端把请求发送到那个地址。路由器保持着一个最新的健康实例视图，这个视图从服务注册表或者直接从部署平台获得，并使用它的负载均衡策略把每一个请求（或每一个新连接）转发给其中一个实例。

路由器可以位于不同的地方：

- **一个专用的负载均衡器**，每个服务一个或者由许多服务共享，例如一个云应用负载均衡器。
- **一个节点级别的代理**，位于每一台主机上，例如 Kubernetes 的 kube-proxy，它对内核进行编程，把一个服务的虚拟 IP 转换为一个 Pod IP。
- **一个边车代理**，位于每一个实例旁边，就像在一个[服务网格](../服务网格/)中那样。应用程序调用 localhost，而[边车模式](../边车模式/)在进程外完成发现和均衡。

实例通常通过[第三方注册](../第三方注册/)进入注册表，因为启动它们的平台已经知道它们的地址。[自注册](../自注册/)也是可行的。

参与者有：

- **客户端**：任何进程，不知道实例的存在，调用一个稳定的地址。
- **路由器或负载均衡器**：把服务解析为实例并转发流量。
- **服务注册表**：实例位置和健康状况的来源。
- **服务实例**：目标。
- **健康检查器**：常常是路由器的一部分，移除探测失败的实例。

与[客户端发现](../客户端发现/)的区别在于查找和选择发生在哪里：在共享的基础设施中，而不是在每一个客户端中。与一个[API 网关](../api-网关/)的区别在于目的：一个网关是一个公共的入口点，它还要为外部客户端进行认证、组合和转换 API，而服务端发现关乎的是把任何请求（通常是内部的）路由到一个实例。一个网关常常使用服务端发现来访问后端。

## 结构

```mermaid
flowchart LR
    C1[Quotes service<br/>Java] --> LB
    C2[Batch job<br/>Python] --> LB
    LB["Router / load balancer<br/>underwriting.internal"]
    REG[(Service registry)]
    LB -- "watch(underwriting)" --> REG
    LB --> U1[Underwriting 10.0.1.12]
    LB --> U2[Underwriting 10.0.2.40]
    LB --> U3[Underwriting 10.0.3.7]
    U1 -. registered by platform .-> REG
    U2 -. registered by platform .-> REG
    U3 -. registered by platform .-> REG
```

客户端只知道 `underwriting.internal`。路由器监视注册表，保存健康实例列表，并把请求分散到它们上面。当一个实例死亡时，路由器停止向它发送流量；客户端除了可能有一个失败的请求之外，什么都不会注意到。

## 示例

大多数团队使用一个现有的路由器（一个云负载均衡器、kube-proxy、Envoy、NGINX、HAProxy），而不是自己编写一个。下面的路由器被刻意地写得很小，以展示其机制：它监视注册表，自己对实例进行健康检查，并以轮询的方式代理 HTTP 请求。最后的客户端代码展示了这个模式的要点：它不包含任何关于发现的东西。

```typescript
interface Instance {
  id: string;
  url: string;
}

interface RegistryClient {
  watch(service: string, knownIndex: number): Promise<{ instances: Instance[]; index: number }>;
}

class UpstreamPool {
  private instances: Instance[] = [];
  private readonly unhealthy = new Set<string>();
  private next = 0;

  constructor(
    private readonly service: string,
    private readonly registry: RegistryClient,
  ) {}

  async start(): Promise<void> {
    void this.watchRegistry();
    setInterval(() => void this.probeAll(), 5_000);
  }

  private async watchRegistry(): Promise<void> {
    let index = -1;
    for (;;) {
      try {
        const result = await this.registry.watch(this.service, index);
        this.instances = result.instances;
        index = result.index;
      } catch {
        await new Promise((r) => setTimeout(r, 2_000)); // keep the last known list
      }
    }
  }

  // Active health checks, independent of what the registry says.
  private async probeAll(): Promise<void> {
    await Promise.all(
      this.instances.map(async (i) => {
        try {
          const res = await fetch(`${i.url}/health/ready`, { signal: AbortSignal.timeout(1_000) });
          if (res.ok) this.unhealthy.delete(i.id);
          else this.unhealthy.add(i.id);
        } catch {
          this.unhealthy.add(i.id);
        }
      }),
    );
  }

  pick(): Instance | undefined {
    const healthy = this.instances.filter((i) => !this.unhealthy.has(i.id));
    if (healthy.length === 0) return undefined;
    return healthy[this.next++ % healthy.length];
  }
}

export function createRouter(pools: Map<string, UpstreamPool>) {
  // The service name comes from the Host header, e.g. "underwriting.internal".
  return async (req: Request): Promise<Response> => {
    const host = (req.headers.get("host") ?? "").split(":")[0]!;
    const pool = pools.get(host.replace(/\.internal$/, ""));
    if (!pool) return new Response(`Unknown service ${host}`, { status: 404 });

    const instance = pool.pick();
    if (!instance) return new Response("No healthy upstream", { status: 503 });

    const url = new URL(req.url);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    const headers = new Headers(req.headers);
    headers.delete("host"); // the upstream gets its own Host header
    headers.set("x-forwarded-host", host);
    try {
      return await fetch(instance.url + url.pathname + url.search, {
        method: req.method,
        headers,
        body: hasBody ? await req.arrayBuffer() : undefined,
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      return new Response("Upstream unavailable", { status: 502 });
    }
  };
}

// Router startup
declare const registry: RegistryClient;
const pools = new Map<string, UpstreamPool>();
for (const service of ["underwriting", "policies", "documents"]) {
  const pool = new UpstreamPool(service, registry);
  await pool.start();
  pools.set(service, pool);
}
export const route = createRouter(pools);

// Client code in the Quotes service: no registry, no load balancer, just a name.
interface RiskAssessment { riskClass: "A" | "B" | "C"; premiumFactor: number }

export async function assessRisk(applicantId: string): Promise<RiskAssessment> {
  const res = await fetch("http://underwriting.internal/assessments", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ applicantId, product: "home-contents" }),
    signal: AbortSignal.timeout(3_000),
  });
  if (!res.ok) throw new Error(`Underwriting returned ${res.status}`);
  return (await res.json()) as RiskAssessment;
}
```

路由器结合了两个事实来源：注册表告诉它哪些实例存在，而它自己的探测告诉它哪些实例此刻已经就绪。这种组合在生产环境的负载均衡器中也很常见，因为一个注册表条目可能会过时几秒钟，而一次失败的探测是当前的。`assessRisk` 函数在 Python、Go 或一个用 URL 配置的供应商产品中都是完全一样的，这就是支持这个模式的全部论据。

## 何时使用

- 客户端是用许多种语言编写的，或者包括你无法修改的软件。
- 你的平台已经提供了它：Kubernetes Service、与自动扩缩容组集成的云负载均衡器，或者一个服务网格。
- 你希望负载均衡、TLS 和连接策略由一个平台团队集中管理。
- 你希望应用程序代码保持简单，只依赖于一个来自配置的 DNS 名称或 URL。

## 何时不使用

- 每一毫秒都很重要，而你负担得起少数几种语言的一个发现库；[客户端发现](../客户端发现/)去掉了额外的那一跳。
- 调用方需要只有它们自己才能做出的路由决策，例如按调用方的异常值检测或亲和性，而路由器无法表达这些。
- 你将不得不自己构建、扩展和运维路由器，而你的平台中没有任何东西提供路由器。
- 流量是经过一个连接级别（第 4 层）均衡器的长连接 gRPC 或 HTTP/2：连接会固定到一个实例上，而负载分散得很差。改为使用一个请求级别的代理或客户端均衡。
- 外部客户端需要一个带有认证和组合的公共 API；那是一个[API 网关](../api-网关/)的工作，它可能会在内部使用服务端发现。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端不包含任何发现代码，无论使用什么语言 | 每一个请求上都多了一个网络跳（除非路由器是一个本地边车或内核规则） |
| 策略、健康检查和指标是集中的 | 路由器是又一个需要运行和扩展的高可用组件 |
| 常常随平台免费提供（Kubernetes、云负载均衡器） | 客户端失去了对实例选择的细粒度控制 |
| 无需重新部署客户端就可以很容易地改变均衡策略 | 连接级别的均衡器对长连接处理得很差 |

核心矛盾在于客户端的简单性与路径上的一个额外组件之间。服务端发现是大多数现代平台上的默认选择，因为它让常见的情况变得微不足道：调用一个名称。它的代价是那一跳以及对路由器可用性的依赖，而服务网格之所以存在，在很大程度上就是为了把两者都缩小，方法是把路由器放在一个本地边车中，使那一跳保持在同一台主机上。

## 实现要点

- **均衡请求，而不仅仅是连接。** 对于 HTTP/2 和 gRPC，使用一个第 7 层（应用层）代理，把单独的请求分散到各个实例上。
- **把注册表数据与主动或被动的健康检查结合起来**，使路由器的反应比注册表的 TTL 更快。
- **让路由器是冗余的。** 在 DNS 或一个虚拟 IP 后面运行好几个实例；一个单独的路由器就是一个单点故障。
- **留意 DNS 缓存。** 当稳定的地址是一个 DNS 名称时，永远缓存 DNS 的客户端会错过路由器的变化；尊重 TTL。
- **在部署时排空连接。** 在停止一个实例之前把它从路由器中移除，并给进行中的请求时间来完成。
- **留意在两个地方的重试。** 如果客户端和路由器都进行重试，一次失败的调用可能会成倍增加；决定由哪一层负责[重试](../重试/)。
- **测试。** 运行在负载期间杀死实例的混沌测试，并检查在路由器收敛期间错误率保持在你的预算之内。

## 已知应用

Kubernetes Service 给每一个服务一个稳定的虚拟 IP 和 DNS 名称；kube-proxy 或一个等价的数据平面把流量转发到服务端点中所列出的 Pod。AWS Elastic Load Balancing 注册来自自动扩缩容组和容器服务的目标，并路由到健康的目标。Envoy，Istio 和其他网格中的代理，通过它的 xDS API 从一个控制平面接收端点。Consul 可以通过 Consul Template 根据它的目录渲染 NGINX 或 HAProxy 的配置。

## 相关模式

- [服务注册表](../服务注册表/)：路由器的实例位置来源。
- [客户端发现](../客户端发现/)：替代方案，在那里每一个客户端查询注册表并选择一个实例。
- [第三方注册](../第三方注册/)：当平台提供路由器时，注册实例的通常方式。
- [自注册](../自注册/)：另一种注册风格，同样与一个路由器兼容。
- [API 网关](../api-网关/)：一个增加了认证和组合的公共入口点，通常依赖于服务端发现。
- [服务网格](../服务网格/)和[边车模式](../边车模式/)：把路由器移到每一个实例旁边的服务端发现。
- [健康端点监控](../健康端点监控/)：路由器用来停止向不健康的实例发送流量的探测。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns: With Examples in Java*，Manning，2018 年，第 3 章。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Server-side service discovery”，microservices.io。<https://microservices.io/patterns/server-side-discovery.html>
- Kubernetes 文档，“Service”。<https://kubernetes.io/docs/concepts/services-networking/service/>
- Kubernetes 文档，“Virtual IPs and Service Proxies”。<https://kubernetes.io/docs/reference/networking/virtual-ips/>
- Kubernetes 文档，“DNS for Services and Pods”。<https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/>
- Envoy 文档，“Service discovery”。<https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/service_discovery>
- Amazon Web Services，“What is an Application Load Balancer?”，Elastic Load Balancing 文档。<https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年。<https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Wikipedia，“Load balancing (computing)”。<https://en.wikipedia.org/wiki/Load_balancing_(computing)>
