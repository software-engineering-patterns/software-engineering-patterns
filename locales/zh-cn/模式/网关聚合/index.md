---
title: 网关聚合
slug: 网关聚合
category: cloud
kind: pattern
summary: 让一个网关接受一个客户端请求，把它扇出到好几个后端服务，并返回一个单一的组合响应，使客户端不再为许多次往返付出代价。
aliases:
  - 聚合网关
  - API 聚合
  - Aggregation Gateway
  - API Aggregation
tags:
  - cloud
  - microservices
  - api-design
  - latency
related:
  - api-网关
  - api-组合
  - 服务于前端的后端
  - 网关路由
  - 网关卸载
  - 频繁-i-o
  - 分散-聚集
  - 断路器
---
# 网关聚合

## 概要

网关聚合在客户端与你的后端服务之间放置一个网关，并让一个客户端请求触发好几个后端请求。网关调用这些服务，通常是并行地调用，组合它们的结果，并发回一个单一的响应。处于缓慢的或高延迟网络上的客户端只需进行一次往返，而不是五次。

## 别名

聚合网关（Aggregation gateway）、API 聚合（API aggregation）。当网关是一个组合来自好几个服务的数据的通用 API 层时，Chris Richardson 的目录把这种技术称为[API 组合](../api-组合/)。

## 意图

通过在一个靠近服务的网关处把好几个后端请求聚合成一个，来减少一个客户端必须进行的调用次数，并隐藏后端的细粒度分解。

## 问题

考虑一家零售商的移动应用中的订单详情屏幕。为了渲染它，应用需要来自订单服务的订单本身、来自客户服务的客户姓名和会员等级、来自配送服务的实时跟踪信息，以及来自推荐服务的“你可能还喜欢”的商品。那是从一部手机发出的四次 HTTPS 调用。

在一个良好的 Wi-Fi 连接上，屏幕的加载速度可以接受。在一个拥堵的蜂窝网络上，每一次[往返](https://en.wikipedia.org/wiki/Round-trip_delay)要耗费 200 到 400 毫秒，而应用只有有限数量的并发连接可用。更糟糕的是，有些调用相互依赖：应用在从订单中读取到配送 ID 之前，无法请求跟踪信息。屏幕需要两秒钟才能绘制出来，耗电，并且当四次调用中的一次超时时，会以令人困惑的方式失败。

后端团队也有一个问题。因为应用知道所有四个服务，所以每当他们拆分、合并或重命名一个服务时，他们都必须发布一个新的应用版本，并等待几个月让用户进行升级。服务的边界泄漏到了客户端之中。这是被拉伸到公共互联网上的[频繁-i-o](../频繁-i-o/)反模式。

## 背景与制约因素

- **客户端与数据中心之间的网络延迟占主导地位。** 数据中心之内的调用需要一两毫秒；从一部手机发出的调用需要几百毫秒。
- **微服务是有意被做成细粒度的。** 你不希望仅仅因为一个屏幕需要来自其中四个服务的数据，就把服务合并起来。
- **客户端很难更新。** 移动应用、嵌入式设备和合作伙伴集成变化得很慢，所以你希望它们与一个稳定的契约而不是你的内部拓扑耦合。
- **部分失败是正常的。** 有四个后端时，在任何时刻至少有一个缓慢或宕机的可能性，要远远高于任何单独一个。
- **网关绝不能变成一个单体。** 每一个聚合端点都是某个人所拥有的代码；把足够多的聚合端点堆进一个共享的网关中，你就重建了你曾经拆分开来的那个瓶颈。
- **扇出会放大负载。** 一个客户端请求变成了好几个后端请求，所以一次流量尖峰会成倍增加。

## 解决方案

给一个在后端服务附近运行的网关添加一个聚合端点。客户端调用那个端点一次。网关：

1. 对请求进行认证和解析。
2. 发起后端调用，在它们相互独立的地方并行地发起，在一个调用需要另一个调用的输出的地方按顺序发起。
3. 对每一次后端调用以及整个聚合应用一个超时。
4. 把结果组合成一个为客户端而塑造的响应，丢弃客户端不需要的字段。
5. 决定当一个部分失败时要做什么：对于必需的部分，让整个请求失败；对于可选的部分，省略它们或使用默认值，并在响应中说明。

参与者有：

- **客户端**：发起一个请求，并收到一个响应。
- **聚合网关**：拥有每一个端点的扇出、组合和失败策略。
- **后端服务**：不知道聚合的存在；它们暴露它们正常的 API。

网关聚合关乎的是*组合响应*。决定由哪一个单一的后端接收一个请求的是[网关路由](../网关路由/)，而把诸如 TLS 和认证之类的共享关注点移到网关的是[网关卸载](../网关卸载/)。真实的网关通常三者都做，但这些模式解决的是不同的问题。

## 结构

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant GW as Aggregating gateway
    participant O as Order service
    participant Cu as Customer service
    participant Sh as Shipping service
    participant Re as Recommendation service
    App->>GW: GET /screens/order-details/ord_123
    GW->>O: GET /orders/ord_123
    O-->>GW: order (customerId, shipmentId)
    par independent calls
        GW->>Cu: GET /customers/{customerId}
        GW->>Sh: GET /shipments/{shipmentId}
        GW->>Re: GET /recommendations?order=ord_123
    end
    Cu-->>GW: customer
    Sh-->>GW: tracking
    Re--xGW: timeout
    GW-->>App: one combined response (recommendations omitted)
```

网关首先获取订单，因为其他调用需要来自它的 ID。然后它一次性地扇出三个相互独立的调用。推荐服务超时了，所以网关返回了没有推荐的屏幕，并标记出这个缺口，而不是让整个响应失败。应用在缓慢的网络上等待一次往返；四次后端调用则发生在快速的内部网络上。

## 示例

这个 TypeScript 聚合处理器构建订单详情屏幕。必需的部分会让请求失败；可选的部分会降级。每一次后端调用都有它自己的超时，而整个聚合有一个总的截止时间。

```typescript
interface Order { id: string; customerId: string; shipmentId: string | null; totalCents: number; status: string }
interface Customer { id: string; displayName: string; loyaltyTier: "standard" | "gold" | "platinum" }
interface Tracking { carrier: string; status: string; estimatedDelivery: string | null }
interface Recommendation { sku: string; title: string; priceCents: number }

interface OrderDetailsScreen {
  order: Pick<Order, "id" | "status" | "totalCents">;
  customer: Pick<Customer, "displayName" | "loyaltyTier">;
  tracking: Tracking | null;
  recommendations: Recommendation[];
  degraded: string[]; // names of optional parts that could not be loaded
}

class UpstreamError extends Error {
  constructor(public readonly service: string, public readonly status: number) {
    super(`${service} responded ${status}`);
  }
}

async function getJson<T>(service: string, url: string, timeoutMs: number, deadline: AbortSignal): Promise<T> {
  const signal = AbortSignal.any([deadline, AbortSignal.timeout(timeoutMs)]);
  const response = await fetch(url, { signal, headers: { accept: "application/json" } });
  if (!response.ok) throw new UpstreamError(service, response.status);
  return (await response.json()) as T;
}

const services = {
  orders: "http://orders.internal",
  customers: "http://customers.internal",
  shipping: "http://shipping.internal",
  recommendations: "http://recommendations.internal",
} as const;

export async function orderDetailsScreen(orderId: string): Promise<OrderDetailsScreen> {
  const deadline = AbortSignal.timeout(1_500); // the whole screen must answer within 1.5 s

  // Step 1: mandatory, and the other calls depend on it.
  const order = await getJson<Order>("orders", `${services.orders}/orders/${encodeURIComponent(orderId)}`, 500, deadline);

  // Step 2: fan out the independent calls.
  const [customer, tracking, recommendations] = await Promise.allSettled([
    getJson<Customer>("customers", `${services.customers}/customers/${order.customerId}`, 400, deadline),
    order.shipmentId
      ? getJson<Tracking>("shipping", `${services.shipping}/shipments/${order.shipmentId}`, 400, deadline)
      : Promise.resolve(null),
    getJson<Recommendation[]>("recommendations", `${services.recommendations}/recommendations?order=${order.id}&limit=4`, 250, deadline),
  ]);

  // Customer is mandatory: without a name the screen is wrong, not just incomplete.
  if (customer.status === "rejected") throw customer.reason;

  const degraded: string[] = [];
  if (tracking.status === "rejected") degraded.push("tracking");
  if (recommendations.status === "rejected") degraded.push("recommendations");

  return {
    order: { id: order.id, status: order.status, totalCents: order.totalCents },
    customer: { displayName: customer.value.displayName, loyaltyTier: customer.value.loyaltyTier },
    tracking: tracking.status === "fulfilled" ? tracking.value : null,
    recommendations: recommendations.status === "fulfilled" ? recommendations.value : [],
    degraded,
  };
}
```

以及暴露它的网关端点：

```typescript
export async function handleOrderDetails(request: Request): Promise<Response> {
  const orderId = new URL(request.url).pathname.split("/").at(-1) ?? "";
  if (!/^ord_[a-z0-9]+$/.test(orderId)) return Response.json({ error: "invalid order id" }, { status: 400 });
  try {
    const screen = await orderDetailsScreen(orderId);
    return Response.json(screen, { headers: { "cache-control": "private, max-age=5" } });
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) return Response.json({ error: "not found" }, { status: 404 });
    return Response.json({ error: "temporarily unavailable" }, { status: 503 });
  }
}
```

注意对每一个部分是必需的还是可选的所做的显式分类。那个决定属于产品，而不属于网关框架，而按端点把它写下来就是大部分的工作。`degraded` 列表让应用可以显示“跟踪信息不可用”，而不是悄无声息地渲染出一个空框。`AbortSignal.any` 需要 Node.js 20.3 或更高版本。

## 何时使用

- 客户端通过高延迟或按流量计费的网络（移动、卫星、远程站点）访问你的服务，并需要来自好几个服务的数据来渲染一个视图。
- 一个用户动作需要调用好几个服务，而你希望这些调用经由快速的内部网络而不是缓慢的外部网络进行。
- 你希望对客户端隐藏你的服务分解，使你可以在不强迫客户端进行发布的情况下重构后端。
- 不同类型的客户端需要同样数据的不同组合；把聚合与[服务于前端的后端](../服务于前端的后端/)搭配使用，使每一个客户端都得到它自己的聚合器。
- 你正在从一个单体迁移出来，并希望在一个旧的、粗粒度的端点背后的数据被移到单独的服务中时，让这个端点继续工作。

## 何时不使用

- 客户端和服务已经位于同一个数据中心，所以往返很廉价，而聚合只会增加一跳而节省不了什么。
- 客户端在每一次交互中确实只需要一个服务。用[网关路由](../网关路由/)把请求路由到它。
- 组合起来的操作必须跨服务是原子的。聚合读取是可以的；聚合那些必须一起成功或一起失败的写入则需要一个[Saga 模式](../saga-模式/)，而不是一个只能寄希望于最好结果的网关。
- 聚合需要在大型数据集之间进行繁重的连接、排序或过滤。用一个[物化视图](../物化视图/)预先计算它，而不是在请求时进行连接。
- 当一个共享的网关团队会拥有每一个客户端的每一个聚合时。那会重新造出一个中央瓶颈；把聚合推进每个客户端的 BFF 或者拥有数据的服务中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一次客户端往返，而不是许多次 | 网关的延迟是最慢的必需调用加上开销 |
| 后端调用在快速的内部网络上并行运行 | 扇出会让每个客户端请求的后端负载成倍增加 |
| 客户端与服务边界解耦 | 聚合代码与好几个服务的契约耦合在一起 |
| 部分失败策略和响应塑形有一个集中的地方 | 一个共享的聚合层可能会变成一个新的单体 |
| 更小的、为客户端而塑造的负载 | 没有分布式追踪，错误会变得更难诊断 |

核心矛盾在于客户端的简单性与网关的职责之间。你添加的每一个聚合都会让客户端更简单、更快，而每一个也都会把关于多个服务的知识移进一个组件中，而这个组件在它们中的任何一个发生变化时都必须随之变化。让聚合保持轻量（调用、组合、塑形），给每一个聚合分配一个明确的所有者，并抵制把业务规则放在那里的诱惑。当逻辑开始对订单做出决策，而不仅仅是组合它们时，它就属于一个服务了。

## 实现要点

- **并行化相互独立的调用，只对真正的依赖进行排序。** 端点的延迟是最长的依赖链的长度，所以让依赖链保持很短。
- **给每一次后端调用一个超时，外加一个总的截止时间。** 没有它们，最慢的服务会决定每一个屏幕的延迟。为每一个后端搭配一个[断路器](../断路器/)，使一个死掉的服务会被快速地跳过。
- **按字段决定必需还是可选。** 为可选的部分返回带有一个显式标记的部分结果，而不是让所有东西都失败。
- **避免在一个紧张的截止时间之内进行重试。** 在一个 1.5 秒的预算之内重试一次 250 毫秒的调用，一次是负担得起的；跨越各层的嵌套重试会相乘成为一场重试风暴。
- **传播追踪上下文。** 把 W3C Trace Context 头传递给每一个后端，使一个客户端请求显示为一条追踪。
- **谨慎地进行缓存。** 在网关中缓存稳定的部分（目录数据、客户等级）；永远不要在一个共享的键下缓存一个混合了每个用户的数据的组合响应。
- **考虑 GraphQL。** 一个 GraphQL 服务器是一个通用化的聚合器，在其中由客户端描述组合。它用模式设计和查询代价控制换取了按端点编写的代码。
- **测试失败的组合。** 使用可以独立地变慢、失败或返回 404 的伪造对象，并针对每一种失败组合对响应进行断言。

## 已知应用

- Netflix 围绕把许多后端调用组合成特定于设备的响应的服务器端适配器重新设计了它的 API，Daniel Jacobson 在 Netflix 技术博客上对此进行了描述。
- Spring Cloud Gateway、Kong 和 Azure API Management 可以在自定义的过滤器、插件或策略中承载聚合逻辑（Azure API Management 的 `send-request` 策略会在一个请求之内发起额外的后端调用）。
- GraphQL 服务器，包括诸如 Apollo Federation 之类的联邦式部署，充当了许多服务之上的聚合网关。
- Ocelot，一个开源的 .NET API 网关，有一个内建的“聚合”功能，可以合并来自好几条路由的响应。

## 相关模式

- [API 网关](../api-网关/)：更广泛的单一入口模式；聚合是它的职责之一。
- [API 组合](../api-组合/)：同一个思想，被框定为微服务的一种查询策略，它可以在一个网关或一个服务中运行。
- [服务于前端的后端](../服务于前端的后端/)：每一类客户端一个聚合网关，使每一个都可以塑造它自己的响应。
- [网关路由](../网关路由/)：把一个请求发送到一个后端；聚合则把它发送到好几个后端并组合答案。
- [网关卸载](../网关卸载/)：把共享的关注点移进网关；常常被部署在同一个组件中。
- [频繁-i-o](../频繁-i-o/)：聚合在网络边界上所修复的那个反模式。
- [分散-聚集](../分散-聚集/)：用于广播一个请求并组合应答的消息传递模式，聚合是它的一种同步形式。
- [断路器](../断路器/)：保护聚合器免受缓慢后端的影响，使一次失败不会拖住每一个响应。

## 参考文献与延伸阅读

- Microsoft，“Gateway Aggregation pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft，“Backends for Frontends pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。第 8 章介绍了 API 网关和 API 组合。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: API Composition”，microservices.io。<https://microservices.io/patterns/data/api-composition.html>
- Chris Richardson，“Pattern: API Gateway / Backends for Frontends”，microservices.io。<https://microservices.io/patterns/apigateway.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年。
- Sam Newman，“Pattern: Backends For Frontends”，samnewman.io，2015 年。<https://samnewman.io/patterns/architectural/bff/>
- Daniel Jacobson，“Embracing the Differences: Inside the Netflix API Redesign”，Netflix 技术博客，2012 年。
- Wikipedia，“API management”。<https://en.wikipedia.org/wiki/API_management>
