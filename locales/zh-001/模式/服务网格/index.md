---
title: 服务网格
slug: 服务网格
category: cloud
kind: pattern
summary: 一个由代理组成的专用基础设施层，由一个中央控制平面管理，它在你的应用程序代码之外处理服务到服务的流量（加密、身份、重试、超时、路由和遥测）。
aliases:
  - 网格
  - Mesh
tags:
  - microservices
  - networking
  - security
  - observability
  - kubernetes
related:
  - 边车模式
  - 大使模式
  - api-网关
  - 微服务底座
  - 服务端发现
  - 断路器
  - 分布式追踪
  - 金丝雀发布
---
# 服务网格

## 概要

一个[服务网格](https://en.wikipedia.org/wiki/Service_mesh)在每一个服务实例旁边放置一个小的代理，并让服务之间的所有流量都经过这些代理进行路由。一个控制平面集中地配置这些代理，使加密、服务身份、重试、超时、负载均衡、流量拆分和指标对于每一个服务都以同样的方式工作，无论它是用什么语言编写的。你的服务相互之间发送普通的请求；网格让这些请求变得安全、可观测并且有弹性。

## 别名

网格（Mesh）。产品把这两半描述为数据平面（代理）和控制平面（配置它们的组件）。

## 意图

把服务到服务通信的横切关注点从每一个应用程序中移出，放进一个统一的、集中管理的基础设施层，使平台团队可以在不改变或重新部署应用程序代码的情况下改变网络策略。

## 问题

一家物流公司运行着 70 个微服务。大多数是用 TypeScript 编写的，有几个是用 Go 编写的，而路线优化是用 Python 编写的。每一个团队都曾在某个时候从另一个团队那里复制了一个“有弹性的 HTTP 客户端”，所以现在有九个带着不同重试规则的变体。有些会对 `POST` 进行重试，有些永远不会超时，而有一个会在没有退避的情况下重试五次，这在上个季度把一次短暂的数据库抖动变成了一场重试风暴。

安全团队要求对每一个内部调用进行加密和认证。这意味着每一个服务中都要有证书，每一个服务中都要有轮换，并且要用三种语言编写验证代码。运维团队希望获得整个调用图中每一条路由的延迟和错误率，而这在今天取决于每一个团队是否记得添加指标。产品团队希望把 5% 的流量发送到定价服务的一个新版本上。这些中的每一项都是一次库的变更，乘以 70 个服务和三种语言，然后是 70 次部署。

通信逻辑在各处都是一样的。它只是放错了地方。

## 背景与制约因素

- **许多服务，许多语言。** 一个共享库只适用于它所支持的语言，并且只有在每一个团队都升级它时才有效。
- **统一的策略。** 安全和可靠性规则应当在各处都是一样的，并且可以被证明如此。
- **变更速度。** 平台团队希望在不等待 70 列发布火车的情况下调整超时、路由和证书。
- **零信任网络。** 在集群之内，网络位置不是一种凭据；每一个调用都应当携带一个可验证的工作负载身份。
- **可观测性。** 每一跳都需要一致的黄金信号指标（延迟、流量、错误、饱和度）。
- **开销。** 每一个额外的代理跳都会增加延迟、内存和 CPU，而网格本身就是一个需要运行的复杂的分布式系统。
- **应用知识。** 有些弹性决策（这个调用是幂等的吗？回退方案是什么？）需要一个代理所缺乏的业务背景。

## 解决方案

为每一个工作负载部署一个代理，通常是作为同一个 Pod 中的一个[边车模式](../边车模式/)容器，或者在“无边车”的设计中作为一个每节点代理。透明地把工作负载的入站和出站流量重定向到它上面。运行一个控制平面，它知道每一个服务及其端点，为每一个工作负载签发一个加密身份，并把路由、安全和弹性配置推送给代理。

参与者：

- **数据平面代理**：拦截每一个请求，与对端代理建立双向 TLS（[相互认证](https://en.wikipedia.org/wiki/Mutual_authentication)），应用超时、重试和负载均衡，强制执行授权，并输出指标和追踪 span。Envoy 和 Linkerd 代理是常见的实现。
- **控制平面**：监视服务注册表（常常是 Kubernetes API），分发端点列表和策略，并充当工作负载身份的证书颁发机构，常常采用 SPIFFE 格式。
- **服务**：通过普通的 HTTP 或 gRPC 以逻辑名称相互通信，传播追踪上下文头，并暴露健康端点。
- **运维人员**：把策略（流量拆分、重试预算、授权规则）声明为配置而不是代码。

一个网格通常提供：

- **安全**：自动的双向 TLS、证书轮换，以及服务之间基于身份的授权。
- **可靠性**：超时、带预算的重试、驱逐不健康端点的异常值检测（一种类似断路器的行为），以及感知延迟的负载均衡。
- **流量管理**：加权拆分、基于头的路由、镜像和故障注入。
- **可观测性**：每一跳的按路由请求指标、访问日志和追踪 span。

## 结构

```mermaid
flowchart LR
    subgraph CP[Control plane]
        CA[Certificate authority]
        CFG[Config and service discovery]
    end
    subgraph PodA[Orders pod]
        A[Orders service] <--> PA[Proxy]
    end
    subgraph PodB[Inventory pod]
        PB[Proxy] <--> B[Inventory service]
    end
    PA <-->|mutual TLS| PB
    CFG -.->|routes, policy, endpoints| PA
    CFG -.->|routes, policy, endpoints| PB
    CA -.->|workload certificates| PA
    CA -.->|workload certificates| PB
    PA -.->|metrics and spans| OBS[(Telemetry backend)]
    PB -.->|metrics and spans| OBS
```

订单服务向 `http://inventory` 发送一个普通的请求。它的本地代理挑选一个健康的库存端点，使用来自控制平面的证书打开一个到那个端点的代理的双向 TLS 连接，应用配置好的超时和重试策略，并记录这次调用。接收方的代理在转发到 localhost 上的库存服务之前，根据授权策略检查调用者的身份。两个服务都不需要为这一跳处理证书、重试或指标。控制平面不在请求路径上；如果它宕机了，代理会继续使用它们最后已知的配置工作。

## 示例

网格本身是用 YAML 或者通过一个平台 API 来配置的，所以值得展示的 TypeScript 是应用程序中发生了什么变化。在网格之前，每一个服务都携带着它自己的重试、超时、TLS 和指标代码。有了网格，客户端变得更小了，而应用程序只保留代理所无法知道的东西：来自用户请求的截止时间、追踪上下文，以及业务层面的回退方案。

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

// Trace headers the proxies emit spans for. The app must copy them from inbound to outbound requests,
// because the proxy cannot tell which outbound call belongs to which inbound one.
const PROPAGATED_HEADERS = ["traceparent", "tracestate", "baggage", "x-request-id"] as const;

interface RequestContext {
  headers: Record<string, string>;
  deadline: number; // epoch ms after which the user no longer cares
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

export class ServiceUnavailableError extends Error {
  constructor(public readonly service: string, public readonly status: number) {
    super(`${service} answered HTTP ${status}`);
  }
}

// No TLS, retries, or metrics here: the sidecar owns them. Plain HTTP to a logical name.
export async function callService<T>(service: string, path: string, init: RequestInit = {}): Promise<T> {
  const ctx = requestContext.getStore();
  const headers = new Headers(init.headers);
  for (const name of PROPAGATED_HEADERS) {
    const value = ctx?.headers[name];
    if (value) headers.set(name, value);
  }

  // Respect the caller's remaining time budget; the mesh timeout is only an upper bound.
  const remaining = ctx ? ctx.deadline - Date.now() : 5_000;
  if (remaining <= 0) throw new ServiceUnavailableError(service, 504);

  const response = await fetch(`http://${service}${path}`, {
    ...init,
    headers,
    signal: AbortSignal.timeout(remaining),
  });
  if (!response.ok) throw new ServiceUnavailableError(service, response.status);
  return (await response.json()) as T;
}
```

服务在每一个入站请求中绑定一次上下文，然后像网络很简单一样调用其他服务。

```typescript
import { createServer, type IncomingMessage } from "node:http";

interface StockLevel { sku: string; available: number }

function contextFrom(req: IncomingMessage): RequestContext {
  const headers: Record<string, string> = {};
  for (const name of PROPAGATED_HEADERS) {
    const value = req.headers[name];
    if (typeof value === "string") headers[name] = value;
  }
  return { headers, deadline: Date.now() + 2_000 };
}

const server = createServer((req, res) => {
  requestContext.run(contextFrom(req), async () => {
    const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
    try {
      const stock = await callService<StockLevel>("inventory", `/stock/${encodeURIComponent(sku)}`);
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ sku, inStock: stock.available > 0 }));
    } catch (error) {
      // Business fallback the mesh cannot choose for us: show "availability unknown" instead of failing the page.
      const status = error instanceof ServiceUnavailableError ? error.status : 500;
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ sku, inStock: null, degraded: status }));
    }
  });
});

server.listen(8080);
```

与此同时，平台团队声明了其余的部分。用 Istio 的术语来说，一个针对 `inventory` 的 `VirtualService` 设置了一个 1.5 秒的超时，以及在连接失败和 `503` 响应时最多两次的重试，并在版本 `v1` 和 `v2` 之间按 95 比 5 拆分流量。一个 `DestinationRule` 启用了异常值检测，而一个处于 `STRICT` 模式的 `PeerAuthentication` 策略要求这个命名空间使用双向 TLS。Linkerd 用它自己的资源表达类似的意图。这些都不会触及 TypeScript。

## 何时使用

- 你运行着许多服务，使用好几种语言，并且需要在它们之间获得一致的安全、可靠性和遥测。
- 安全要求服务到服务的流量是加密的、相互认证的，而为每一个服务管理证书是不现实的。
- 你需要在许多服务之间进行细粒度的流量控制（金丝雀、基于头的路由、镜像），而无需改动代码。
- 存在或者计划存在一个平台团队，他们有技能和时间把网格作为一个产品来为其他团队运营。
- 你已经运行在一个诸如 Kubernetes 之类的容器编排器上，大多数网格都以此为前提。

## 何时不使用

- 你只有少数几个使用一种语言的服务；一个维护良好的共享库或者[微服务底座](../微服务底座/)能以一小部分的成本提供大部分的好处。
- 延迟预算紧张到每次调用额外的两个代理跳都很重要，例如在某些交易或实时系统中。
- 没有人能负责网格。升级、证书颁发机构的健康以及代理配置的调试都是持续进行的工作，而一个无人负责的网格会变成中断本身。
- 你的主要需求是管理从外部客户端进入系统的流量；那是一个[API 网关](../api-网关/)的工作。
- 你希望网格能修复一个[分布式单体](../分布式单体/)；它会让频繁的、紧密耦合的调用变得更可观测，而不是更少耦合。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需改动应用程序即可获得统一的双向 TLS 和工作负载身份 | 每一跳上的代理带来了额外的延迟和资源消耗 |
| 每一个调用都有一致的指标、日志和追踪 span | 一个需要安装、升级和调试的复杂的分布式系统 |
| 无需重新部署服务即可改变策略（超时、路由、授权） | 失败可能更难诊断：是应用程序、代理还是配置的问题？ |
| 与语言无关：对每一种运行时都以同样的方式工作 | 通用的重试对于非幂等的或受截止时间约束的调用可能是错误的 |
| 在平台层面实现金丝雀、镜像和故障注入 | 团队可能会失去对他们自己的网络调用如何表现的理解 |

核心矛盾在于统一性与背景之间。网格廉价而可靠地对每一个调用应用同样的规则，因为它对这些调用的含义一无所知。这恰恰就是为什么它无法决定一个 `POST /payments` 是否可以安全地重试、一个可接受的回退方案是什么，或者用户的截止时间还剩下多少。把网格用于机制（加密、身份、连接层面的重试、路由、遥测），而把含义（幂等性、截止时间、回退方案）保留在应用程序中。把所有东西都推进网格的团队，会得到配有更好仪表板的重试风暴。

## 实现要点

- **传播追踪头。** 代理会输出 span，但只有应用程序能把一个入站请求与它的出站调用联系起来。没有传播，[分布式追踪](../分布式追踪/)显示的就是互不相连的片段。
- **谨慎地重试，只重试一次。** 如果应用程序和网格都进行重试，尝试次数会在每一层成倍增加。为每一条调用路径选择一个负责者，只重试幂等的操作，并使用重试预算。
- **把截止时间保留在应用中。** 一个网格超时是按跳计算的；用户的截止时间则跨越多跳。参见[截止时间传播](../截止时间传播/)。
- **逐步推出。** 从宽松的双向 TLS 和仅可观测性开始，然后逐个命名空间地强制执行严格模式。
- **留意启动和关闭的顺序。** 一个在它的边车就绪之前就开始发起调用的应用程序，或者一个在应用程序完成排空之前就退出的边车，会造成虚假的失败。较新的 Kubernetes 版本支持原生的边车容器，它们在主容器之前启动，并在其之后停止。
- **考虑无边车模式。** Istio 的 ambient 模式以及其他每节点的设计降低了每个 Pod 的开销，但带有不同的隔离权衡。
- **为资源做好预算。** 代理的 CPU 和内存会在数百个 Pod 之间累加起来；度量它们并设置限制。
- **用故障注入进行测试。** 使用网格的延迟和中止注入来验证应用程序的回退方案确实有效。

## 已知应用

- Istio，构建在 Envoy 代理之上，带有边车和 ambient（无边车）两种数据平面。
- Linkerd，由 Buoyant 创建，带有它自己的轻量级 Rust 代理；这个项目让“服务网格”这个术语流行了起来。
- HashiCorp 的 Consul 服务网格，可以在 Kubernetes 和虚拟机上使用。
- Cilium 服务网格，它在内核中使用 eBPF，并为第 7 层功能使用一个每节点的 Envoy。
- 托管的产品，例如 Azure Kubernetes Service 的基于 Istio 的服务网格插件以及 Google Cloud Service Mesh。

## 相关模式

- [边车模式](../边车模式/)：大多数网格所使用的部署机制；一个网格就是一组边车再加上一个控制平面。
- [大使模式](../大使模式/)：一个用于一个服务的出站调用的进程外代理；网格把它推广到每一个服务，并加上集中管理。
- [API 网关](../api-网关/)：处理来自外部客户端的南北向流量；网格处理服务之间的东西向流量。许多系统两者都在运行。
- [微服务底座](../微服务底座/)：进程内的替代方案，把同样的关注点放进每种语言的一个共享库中。
- [服务端发现](../服务端发现/)：网格代理充当把逻辑名称解析为端点的路由器。
- [断路器](../断路器/)：网格用异常值检测和连接限制来近似实现它；应用层面的断路器仍然负责回退方案。
- [分布式追踪](../分布式追踪/)：网格输出 span，应用程序传播上下文。
- [金丝雀发布](../金丝雀发布/)：网格中的加权路由是运行一次金丝雀发布的一种常见方式。

## 参考文献与延伸阅读

- William Morgan，“What's a service mesh? And why do I need one?”，Buoyant 博客，2017 年。为大多数从业者定义了这个术语的文章。
- Buoyant，“What is a service mesh?”。<https://buoyant.io/what-is-a-service-mesh>
- Linkerd 文档，“What is a service mesh?”。<https://linkerd.io/what-is-a-service-mesh/>
- Istio 文档，“The Istio service mesh”。<https://istio.io/latest/about/service-mesh/>
- Envoy 文档，“What is Envoy”。<https://www.envoyproxy.io/docs/envoy/latest/intro/what_is_envoy>
- Chris Richardson，“Pattern: Service mesh”，microservices.io。<https://microservices.io/patterns/deployment/service-mesh.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年。讨论了服务网格以及何时值得采用它们。
- SPIFFE，Secure Production Identity Framework for Everyone。<https://spiffe.io/>
- Wikipedia，“Service mesh”。<https://en.wikipedia.org/wiki/Service_mesh>
