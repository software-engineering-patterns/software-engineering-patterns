---
title: 网关路由
slug: 网关路由
category: cloud
kind: pattern
summary: 在一个单一的端点后面暴露许多个服务，或者一个服务的许多个版本，并让一个网关根据每一个请求的路径、主机、头或其他属性把它路由到正确的后端。
aliases:
  - 第 7 层路由
  - 请求路由
  - Layer 7 Routing
  - Request Routing
tags:
  - cloud
  - microservices
  - routing
  - deployment
related:
  - api-网关
  - 网关聚合
  - 网关卸载
  - 基于内容的路由器
  - 绞杀者无花果应用
  - 金丝雀发布
  - 蓝绿部署
  - 服务端发现
---
# 网关路由

## 概要

网关路由在一个公共端点处放置一个网关，并让它使用匹配路径、主机名、HTTP 方法、头或查询参数的规则，把每一个请求转发到合适的后端服务。客户端只知道一个地址；从那个地址到服务的映射存在于网关配置之中。这种间接性让你可以拆分、合并、移动服务并对它们进行版本控制，而无需告诉客户端。

## 别名

第 7 层路由（Layer 7 routing，得名于 [OSI 模型](https://en.wikipedia.org/wiki/OSI_model)的应用层）、请求路由（request routing）、基于路径或基于主机的路由。

## 意图

通过一个把请求映射到正确的后端服务或版本的单一端点来路由请求，从而把客户端所使用的地址与你的服务的拓扑解耦开来。

## 问题

一家旅行预订公司从位于 `api.example.com` 的一个应用程序起步。在两年的时间里，它把应用程序拆分为服务：机票、酒店、租车、支付和用户资料。每一个服务都得到了它自己的主机名和端口。Web 前端、iOS 应用、Android 应用和三个合作伙伴集成现在各自都携带着一个包含五个基础 URL 的列表。

然后酒店服务被拆分为搜索和预订。每一个客户端都必须了解第六个地址。支付团队想要迁移到一个新的区域，这改变了它的主机名。一个合作伙伴在一个他们每年只更新两次的系统中硬编码了旧的机票 URL。每一次基础设施变更都变成了一次跨越团队和公司的协调发布。

同样的问题也出现在版本上。为了推出一个新的机票定价引擎，你希望 5% 的流量去往版本 2，而 95% 留在版本 1。如果由客户端挑选地址，你就无法控制这种拆分；如果每一个客户端都必须实现这种拆分，你就会有六个这种拆分的实现。

## 背景与制约因素

- **客户端应当依赖于一个稳定的契约。** 随着你的内部结构而改变的地址，会强迫客户端进行你无法控制的变更。
- **服务的边界会演进。** 拆分、合并和迁移服务是一个健康的微服务架构的正常组成部分。
- **部署需要流量控制。** 金丝雀发布、蓝绿切换和 A/B 测试需要有人为每一个请求决定由哪个版本作答。
- **一个单一的入口是一个单点故障。** 网关必须是高可用的，并且是快速的。
- **路由规则会不断累积。** 没有所有权和测试，一个网关的路由表会增长成一个由相互重叠的正则表达式组成的、无法阅读的列表。
- **每一跳都有延迟代价。** 路由给每一个请求增加了一个虽小但真实存在的开销。

## 解决方案

在单一的公共端点处部署一个网关，通常是一个反向代理。配置一组有序的路由规则。每一条规则有：

- **一个匹配条件**：路径前缀、精确路径、主机名、方法、头的值、查询参数，或者一次加权的随机选择。
- **一个目的地**：一个后端服务，通常通过经由[服务端发现](../服务端发现/)或一个负载均衡器解析的逻辑名称来指定。
- **可选的重写**：剥离一个路径前缀、添加一个头、改变主机。

网关针对规则评估每一个请求，并把它转发到第一个匹配项（或者最具体的匹配项，取决于产品）。它不会改变请求的含义，也不会组合响应。

参与者有：

- **客户端**：使用一个基础 URL。
- **路由网关**：持有路由表并转发请求。
- **后端服务和版本**：每一个都被注册为一个目的地。
- **路由表的所有者**：一个平台团队，或者一个每一个服务团队都在其中贡献它自己的路由的 GitOps 仓库。

这是三个 Azure 网关模式中最狭窄的一个。[网关聚合](../网关聚合/)把一个请求发送到许多服务，并合并结果。[网关卸载](../网关卸载/)把诸如 TLS 之类的共享关注点移进网关。路由只回答“这个请求去往哪里？”与企业集成中的[基于内容的路由器](../基于内容的路由器/)相比，后者为一个通道上的消息而不是为同步的 HTTP 请求做出同样的决定；与 Martin Fowler 的[网关](../网关/)相比，后者是一个在你的代码之内包装对一个外部系统的访问的对象。

## 结构

```mermaid
flowchart LR
    C[Clients] --> G{Routing gateway<br/>api.example.com}
    G -->|/flights/*, 95%| F1[Flights v1]
    G -->|/flights/*, 5%| F2[Flights v2]
    G -->|/hotels/search/*| HS[Hotel search]
    G -->|/hotels/bookings/*| HB[Hotel booking]
    G -->|/payments/*| P[Payments]
    G -->|anything else| L[Legacy monolith]
```

每一个请求都从一个地址进入。网关把路径与它的路由表进行匹配，挑选一个目的地（按权重拆分机票流量），然后转发请求。最后那条兜底路由会把任何没有匹配上的东西发送到遗留的单体，而这恰恰是[绞杀者无花果应用](../绞杀者无花果应用/)迁移的工作方式：路由一条接一条地从兜底规则移到新的服务上。

## 示例

下面的 TypeScript 路由器支持路径前缀和头的匹配、用于金丝雀的加权目的地、前缀剥离，以及一个粘性键，使一位给定的用户在一次金丝雀发布期间始终看到同一个版本。

```typescript
interface WeightedTarget { url: string; weight: number }

interface RouteRule {
  name: string;
  pathPrefix: string;
  methods?: ReadonlyArray<string>;
  header?: { name: string; equals: string };
  stripPrefix?: string; // remove this leading path before forwarding
  targets: ReadonlyArray<WeightedTarget>;
}

// Stable hash in [0, 1) so the same user lands on the same canary bucket.
function bucket(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) / 2 ** 32;
}

function chooseTarget(targets: ReadonlyArray<WeightedTarget>, stickyKey: string | null): WeightedTarget {
  const total = targets.reduce((sum, t) => sum + t.weight, 0);
  let point = (stickyKey ? bucket(stickyKey) : Math.random()) * total;
  for (const target of targets) {
    if ((point -= target.weight) < 0) return target;
  }
  return targets[targets.length - 1]!;
}

export class RoutingGateway {
  // Longest prefix first, so /hotels/search wins over /hotels.
  private readonly rules: RouteRule[];

  constructor(rules: RouteRule[], private readonly fallback: string) {
    this.rules = [...rules].sort((a, b) => b.pathPrefix.length - a.pathPrefix.length);
  }

  resolve(request: Request): { rule: string; target: URL } {
    const url = new URL(request.url);
    const rule = this.rules.find(
      (r) =>
        (url.pathname === r.pathPrefix || url.pathname.startsWith(r.pathPrefix + "/")) &&
        (!r.methods || r.methods.includes(request.method)) &&
        (!r.header || request.headers.get(r.header.name) === r.header.equals),
    );
    if (!rule) return { rule: "fallback", target: new URL(url.pathname + url.search, this.fallback) };

    const chosen = chooseTarget(rule.targets, request.headers.get("x-user-id"));
    const path = rule.stripPrefix && url.pathname.startsWith(rule.stripPrefix)
      ? url.pathname.slice(rule.stripPrefix.length) || "/"
      : url.pathname;
    return { rule: rule.name, target: new URL(path + url.search, chosen.url) };
  }

  async handle(request: Request): Promise<Response> {
    const { rule, target } = this.resolve(request);
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", new URL(request.url).host);
    headers.set("x-route", rule);
    return fetch(target, {
      method: request.method,
      headers,
      body: request.body,
      duplex: "half",
      redirect: "manual", // let the client see backend redirects
    } as RequestInit);
  }
}
```

路由表是数据，而这正是让路由的变更变得廉价的东西：

```typescript
const gateway = new RoutingGateway(
  [
    {
      name: "flights",
      pathPrefix: "/flights",
      stripPrefix: "/flights",
      targets: [
        { url: "http://flights-v1.internal", weight: 95 },
        { url: "http://flights-v2.internal", weight: 5 }, // canary
      ],
    },
    {
      name: "flights-beta-testers",
      pathPrefix: "/flights/quotes",
      header: { name: "x-beta", equals: "pricing-v2" },
      stripPrefix: "/flights",
      targets: [{ url: "http://flights-v2.internal", weight: 1 }],
    },
    { name: "hotel-search", pathPrefix: "/hotels/search", targets: [{ url: "http://hotel-search.internal", weight: 1 }] },
    { name: "hotel-booking", pathPrefix: "/hotels/bookings", methods: ["GET", "POST", "DELETE"], targets: [{ url: "http://hotel-booking.internal", weight: 1 }] },
    { name: "payments", pathPrefix: "/payments", targets: [{ url: "http://payments.eu-west.internal", weight: 1 }] },
  ],
  "http://legacy-monolith.internal", // strangler fig: everything not yet migrated
);

const decision = gateway.resolve(new Request("https://api.example.com/flights/quotes?from=SEA&to=JFK", {
  headers: { "x-beta": "pricing-v2" },
}));
console.log(decision.rule, decision.target.href); // flights-beta-testers http://flights-v2.internal/quotes?from=SEA&to=JFK
```

beta 规则在那个请求上胜出，因为它有着更长的前缀，并且它的头是匹配的。一位没有这个头的用户会落入加权的 `flights` 规则，在那里由他们的 `x-user-id` 稳定地决定他们是否会落入 5% 的金丝雀之中。前缀剥离和基础路径处理是路由错误最常见的来源，所以一个路由表值得拥有像这样断言确切的目标 URL（包括查询字符串）的单元测试。

## 何时使用

- 客户端必须访问好几个服务，而你希望它们使用一个能够在内部重组中存活下来的基础 URL。
- 你同时运行着一个服务的好几个版本，并且需要为一次[金丝雀发布](../金丝雀发布/)、[蓝绿部署](../蓝绿部署/)或 A/B 测试拆分流量。
- 你正在用一种[绞杀者无花果应用](../绞杀者无花果应用/)方法从一个单体迁移出来，并且需要一次移动一个端点。
- 你希望把公共端点合并到一个域名后面，以简化 TLS、DNS 和防火墙规则。
- 不同的租户或区域应当由不同的后端提供服务，同时共享一个公共地址。

## 何时不使用

- 一个只有单一版本的单一服务：一个负载均衡器就足够了。
- 一个已经有服务发现和一个[服务网格](../服务网格/)的集群之内的服务到服务的调用；把它们送回一个边缘网关会增加延迟和一个瓶颈。
- 当客户端需要在一个响应中获得来自好几个服务的数据时。路由无法组合响应；那是[网关聚合](../网关聚合/)。
- 当路由决策需要业务数据时，例如基于一次数据库查找“把高级客户发送到快速集群”。让网关保持无状态，并把那个决策放在一个服务中，或者把这个属性编码在一个网关可以读取的签名令牌声明中。
- 当非常高吞吐量或非常低延迟的流量，例如流媒体，会在每一个字节上都要付出网关的开销时。转而在 DNS 或负载均衡器层面进行路由。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端看到一个稳定的端点 | 除非被复制，否则网关是一个单点故障 |
| 服务可以在客户端无需变更的情况下拆分、合并或移动 | 给每一个请求增加了一次网络跳转和一些延迟 |
| 流量拆分使金丝雀、蓝绿和 A/B 测试成为可能 | 没有纪律，路由表会变得复杂并相互重叠 |
| 简化了 TLS、DNS 和防火墙配置 | 一条错误配置的路由可能会同时破坏许多服务 |
| 支持从单体进行渐进式迁移 | 除非你记录下来，否则可能会隐藏到底是哪个服务处理了一个请求 |

核心矛盾在于间接性与透明性之间。网关的价值来自于隐藏请求去往何处，而同样的隐藏也让失败更难诊断，让错误的路由更难被发现。保留间接性，但让它变得可观测：为每一个请求记录匹配的规则和目的地，暴露路由表，并像测试代码一样测试它。

## 实现要点

- **优先使用最长前缀或显式的优先级。** 模糊的顺序是经典的路由缺陷。让优先级规则变得显式，并测试它。
- **注意路径边界。** 一个 `/pay` 的前缀也会匹配 `/payments`，除非你像示例那样在段边界上进行匹配。
- **测试路由表。** 为有代表性的请求断言确切的目标 URL，包括前缀剥离和查询字符串。
- **让金丝雀具有粘性。** 对一个稳定的键（用户 ID、会话 ID）进行哈希，使一位用户不会在每一个请求上都在版本之间来回切换。
- **记录决策。** 在每一个请求上记录匹配的规则和目标，并在非生产环境中把它作为一个响应头添加进来。
- **分散所有权。** 让服务团队在一个带有评审的共享配置仓库中拥有它们自己的路由，或者使用一种像 Kubernetes Gateway API 那样的模型，在其中应用团队把路由附加到一个由平台团队运行的网关上。
- **让健康检查参与其中。** 只路由到健康的后端；与[健康端点监控](../健康端点监控/)结合起来。
- **有意识地进行版本控制。** 基于路径（`/v2/`）和基于头的版本控制都可以通过路由来实现；挑选一种并一致地应用它。

## 已知应用

- NGINX、HAProxy、Envoy 和 Traefik 在无数的 Web 应用程序前面按主机和路径进行路由。
- Kubernetes Ingress 资源以及 Kubernetes Gateway API 的 `HTTPRoute` 以声明式的方式表达路径、头和加权路由。
- Azure Application Gateway、Azure Front Door、Amazon API Gateway 以及 AWS Application Load Balancer 的监听器规则提供了托管的路径和主机路由。
- Netflix Zuul 曾作为 Netflix API 的路由边缘，并通过路由一部分流量来支持金丝雀和压力测试。

## 相关模式

- [API 网关](../api-网关/)：更广泛的入口模式；路由是它最基本的职责。
- [网关聚合](../网关聚合/)：把一个请求扇出到许多服务，而路由把它发送到一个服务。
- [网关卸载](../网关卸载/)：把横切关注点集中起来，通常在同一个网关中。
- [基于内容的路由器](../基于内容的路由器/)：消息传递中的等价物，根据消息内容选择一个通道。
- [绞杀者无花果应用](../绞杀者无花果应用/)：使用一个路由层，一次一条路由地把功能从一个遗留系统中移出来。
- [金丝雀发布](../金丝雀发布/)：依赖于加权路由，把一个新版本暴露给一小部分用户。
- [蓝绿部署](../蓝绿部署/)：通过一次路由变更在两个环境之间切换所有的流量。
- [服务端发现](../服务端发现/)：解析路由规则所指定的逻辑目的地。

## 参考文献与延伸阅读

- Microsoft，“Gateway Routing pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing>
- Microsoft，“Strangler Fig pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Chris Richardson，“Pattern: API Gateway / Backends for Frontends”，microservices.io。<https://microservices.io/patterns/apigateway.html>
- Martin Fowler，“StranglerFigApplication”，martinfowler.com，2004 年。<https://martinfowler.com/bliki/StranglerFigApplication.html>
- Danilo Sato，“CanaryRelease”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/CanaryRelease.html>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。参见“Content-Based Router”。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Kubernetes，“Gateway API”文档。<https://gateway-api.sigs.k8s.io/>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年。
