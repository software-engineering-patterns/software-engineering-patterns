---
title: API 网关
slug: api-网关
category: microservices
kind: pattern
summary: 在你的微服务前面放置一个单一的入口点，由它来路由、组合和保护客户端的请求，使客户端永远不会直接与内部服务通信。
aliases:
  - 边缘服务
  - 边缘网关
  - Edge Service
  - Edge Gateway
tags:
  - microservices
  - api
  - routing
  - security
  - distributed-systems
related:
  - 网关路由
  - 网关聚合
  - 网关卸载
  - 服务于前端的后端
  - api-组合
  - 服务端发现
  - 限流
  - 外观模式
---
# API 网关

## 概要

API 网关是一台位于外部客户端与你的微服务之间的服务器。客户端把每一个请求都发送给网关，由网关对它进行认证，把它路由到正确的服务，有时还会把它扇出到好几个服务并合并答案。这样，内部的服务格局就可以自由地变化，而公共 API 保持稳定。

## 别名

边缘服务（Edge Service）、边缘网关（Edge Gateway）。Microsoft 的 Azure 架构中心把这些职责拆分为三个具名的模式：[网关路由](../网关路由/)、[网关聚合](../网关聚合/)和[网关卸载](../网关卸载/)。

## 意图

给每一种客户端一个稳定的、粗粒度的、受保护的入口点，并向它隐藏系统是如何被划分为服务的、这些服务在哪里运行，以及它们在内部使用哪些协议。

## 问题

一家外卖公司有一个移动应用，它的订单界面显示订单状态、骑手的位置、餐厅的详情、带价格的订单行，以及获得的任何积分。在幕后，那是五个服务：订单、配送、餐厅、定价和积分。

如果应用直接调用每一个服务，好几件事会同时出错。手机要通过一条缓慢的蜂窝链路进行五次往返，所以界面需要好几秒才能加载出来。每一个服务都需要一个公共地址、一个 TLS 证书，以及它自己的一份令牌校验和限流的副本。应用硬编码了服务的拆分方式：当团队之后把定价合并到订单中时，每一份已安装的应用都会出问题，而应用商店的发布需要好几天才能推送出去。有些服务使用 [gRPC](https://en.wikipedia.org/wiki/GRPC) 或者消费消息，而浏览器无法轻易地调用它们。并且，现在的攻击面是每一个内部服务，而不是一扇经过加固的门。

## 背景与制约因素

- **细粒度的服务，粗粒度的客户端。** 服务按业务能力进行拆分；一个界面需要来自其中许多服务的数据。
- **网络成本因客户端而异。** 在一个数据中心之内，往返是廉价的；而在移动网络上则代价高昂。
- **客户端更新得很慢。** 移动应用和第三方集成无法与服务的重构步调一致地改变。
- **横切关注点会重复。** 认证、TLS 终止、限流、请求日志和 CORS（跨源资源共享）否则就要在每一个服务中重新实现。
- **协议是多样的。** 内部服务可能使用 gRPC、消息传递，或者带有仅限内部的约定的 HTTP。
- **一个中心组件是一种风险。** 任何每一个请求都要经过的东西都可能变成一个瓶颈、一个单点故障，以及一个组织上的咽喉要道。

## 解决方案

在边缘引入一个网关服务。客户端只知道网关的地址。网关执行以下三项工作的某种组合：

- **路由**：把一个外部路径（例如 `/api/orders/*`）映射到一个内部服务并转发请求，其最简单的形式就是一个[反向代理](https://en.wikipedia.org/wiki/Reverse_proxy)。
- **组合**：通过调用好几个服务（常常是并发地）来处理一个客户端请求，并组装出一个响应。这就是托管在边缘的[API 组合](../api-组合/)。
- **卸载**：在请求到达任何服务之前一次性地执行横切的工作：TLS 终止、校验一个[访问令牌](../访问令牌/)、[限流](../限流/)、缓存、压缩以及请求日志。

网关还会在公共协议与内部协议之间进行转换，并且它常常通过[服务端发现](../服务端发现/)或一个[服务注册表](../服务注册表/)找到服务实例。

当不同的客户端需要非常不同的 API 时，你为每一种客户端类型运行一个网关，而不是一个共享的网关。这个变体就是[服务于前端的后端](../服务于前端的后端/)：一个移动后端、一个 Web 后端，以及一个面向合作伙伴的公共 API，每一个都由构建那个客户端的团队拥有。

参与者有：

- **客户端**：浏览器、移动应用、合作伙伴系统。
- **API 网关**：单一的入口点，持有路由表、组合处理器和边缘策略。
- **后端服务**：完成实际工作的微服务，只能从网络内部访问。
- **身份提供者**：签发网关所校验的令牌。
- **服务注册表或负载均衡器**：告诉网关健康的实例在哪里。

## 结构

```mermaid
flowchart LR
    M[Mobile app] --> GW
    W[Web app] --> GW
    P[Partner system] --> GW
    subgraph Edge
        GW[API gateway<br/>auth, rate limits, routing, composition]
    end
    subgraph Internal["Internal network"]
        O[Order service]
        D[Delivery service]
        R[Restaurant service]
        L[Loyalty service]
    end
    GW -->|/api/orders/*| O
    GW -->|/api/deliveries/*| D
    GW -->|"GET /api/order-details/:id (fan-out)"| O
    GW --> D
    GW --> R
    GW --> L
```

简单的路径被转发到一个服务。订单详情端点是一个组合：网关首先调用订单服务，然后使用来自订单的标识符并行地调用配送、餐厅和积分服务，并返回一个文档。每一个请求在任何东西到达内部网络之前都要经过边缘策略。

## 示例

这个网关使用 Web 标准的 `Request` 和 `Response` 类型（在 Node.js 18 及更高版本、Deno 和 Bun 中可用）。它对一个 bearer 令牌进行一次校验，应用一个按客户端的限流，路由普通的路径，并在可选的服务失败时以部分结果组合出订单详情界面。

```typescript
type Handler = (req: Request, ctx: RequestContext) => Promise<Response>;

interface RequestContext {
  userId: string;
  requestId: string;
}

interface TokenVerifier {
  verify(token: string): Promise<{ sub: string } | null>;
}

interface RateLimiter {
  tryAcquire(key: string): boolean;
}

const SERVICES = {
  orders: "http://orders.internal:8080",
  deliveries: "http://deliveries.internal:8080",
  restaurants: "http://restaurants.internal:8080",
  loyalty: "http://loyalty.internal:8080",
} as const;

async function callService<T>(base: string, path: string, ctx: RequestContext, timeoutMs = 800): Promise<T> {
  const res = await fetch(base + path, {
    headers: { "x-user-id": ctx.userId, "x-request-id": ctx.requestId },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${base}${path} returned ${res.status}`);
  return (await res.json()) as T;
}

// Plain routing: forward the request to one service, keeping method and body.
function forwardTo(base: string): Handler {
  return async (req, ctx) => {
    const url = new URL(req.url);
    const headers = new Headers(req.headers);
    headers.delete("authorization"); // services trust the gateway, not raw client tokens
    headers.set("x-user-id", ctx.userId);
    headers.set("x-request-id", ctx.requestId);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    return fetch(base + url.pathname.replace(/^\/api/, "") + url.search, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
      signal: AbortSignal.timeout(2000),
    });
  };
}

interface Order { id: string; restaurantId: string; deliveryId: string; status: string; totalCents: number }

// Composition: one client call, four service calls, one response.
const orderDetails: Handler = async (req, ctx) => {
  const orderId = new URL(req.url).pathname.split("/").pop()!;
  const order = await callService<Order>(SERVICES.orders, `/orders/${orderId}`, ctx);

  const [delivery, restaurant, loyalty] = await Promise.allSettled([
    callService(SERVICES.deliveries, `/deliveries/${order.deliveryId}`, ctx),
    callService(SERVICES.restaurants, `/restaurants/${order.restaurantId}`, ctx),
    callService(SERVICES.loyalty, `/points?orderId=${orderId}`, ctx, 300),
  ]);

  const value = (r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? r.value : null);
  return Response.json({
    order,
    delivery: value(delivery),
    restaurant: value(restaurant),
    loyalty: value(loyalty), // optional: the screen hides the badge when null
  });
};

const routes: Array<[RegExp, Handler]> = [
  [/^\/api\/order-details\/[\w-]+$/, orderDetails],
  [/^\/api\/orders(\/|$)/, forwardTo(SERVICES.orders)],
  [/^\/api\/deliveries(\/|$)/, forwardTo(SERVICES.deliveries)],
];

export function createGateway(tokens: TokenVerifier, limiter: RateLimiter) {
  return async (req: Request): Promise<Response> => {
    const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
    const claims = token ? await tokens.verify(token) : null;
    if (!claims) return new Response("Unauthorized", { status: 401 });
    if (!limiter.tryAcquire(claims.sub)) {
      return new Response("Too Many Requests", { status: 429, headers: { "retry-after": "1" } });
    }

    const path = new URL(req.url).pathname;
    const route = routes.find(([pattern]) => pattern.test(path));
    if (!route) return new Response("Not Found", { status: 404 });

    try {
      return await route[1](req, { userId: claims.sub, requestId });
    } catch (err) {
      console.error(JSON.stringify({ requestId, path, error: String(err) }));
      return new Response("Bad Gateway", { status: 502 });
    }
  };
}

// Usage (Node.js with a fetch-style server adapter, or Deno.serve / Bun.serve)
declare const verifier: TokenVerifier;
declare const limiter: RateLimiter;
const gateway = createGateway(verifier, limiter);
const res = await gateway(
  new Request("https://api.example.com/api/order-details/ord-981", {
    headers: { authorization: "Bearer eyJhbGciOi..." },
  }),
);
console.log(res.status, await res.json());
```

订单本身是必需的，所以它的失败会变成一个 `502`。配送、餐厅和积分数据是有用的但不是必不可少的，所以 `Promise.allSettled` 让界面可以用现有的数据进行渲染，而积分调用得到了一个更紧的[超时](../超时/)，因为它是最不重要的。内部服务接收的是一个受信任的 `x-user-id` 头，而不是原始的令牌，这很常见，但意味着内部网络绝不能从外部访问。

## 何时使用

- 外部客户端否则就要调用许多细粒度的服务来渲染一个界面。
- 你需要在不破坏移动应用或合作伙伴集成的情况下重构服务边界。
- 好几个服务需要同样的边缘策略：认证、TLS、限流、CORS、请求日志。
- 内部服务使用客户端无法使用或不应使用的协议。
- 你希望有一个地方来观察、版本化和记录你的公共 API。

## 何时不使用

- 你有一个单体，或者少数几个位于一个负载均衡器后面的服务；一个带有路由规则的反向代理就足够了。
- 流量是你的网络之内服务到服务的流量。诸如双向 TLS 和重试之类的东西向关注点属于一个[服务网格](../服务网格/)或一个库，而不是一个边缘网关。
- 不同的客户端需要非常不同的 API，而一个团队最终会拥有所有人的组合逻辑；改为使用[服务于前端的后端](../服务于前端的后端/)。
- 你很想把业务规则、工作流或数据所有权放进网关中。那些逻辑属于服务。
- 延迟预算紧张到一个额外的网络跳是不可接受的，而客户端是受信任的内部系统。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端看到一个稳定的 API，不受拆分方式变化的影响 | 又一个需要构建、部署、扩展并保持高可用的组件 |
| 为频繁交互的界面减少往返次数 | 每一个请求上都多了一个网络跳 |
| 横切策略只实现一次 | 存在一个每一个团队都必须修改的共享瓶颈的风险 |
| 更小的攻击面；内部服务保持私有 | 组合代码可能会成长为一个充满业务逻辑的“智能”层 |
| 在公共 API 与内部 API 之间进行协议转换 | 组合中的部分失败处理很容易出错 |

核心矛盾在于集中化与自主性之间。把边缘关注点放在一个地方消除了重复并保护了客户端，但现在每一个团队都依赖于网关的代码、配置和发布周期。让网关保持精简：路由、策略和简单的组合。当网关变成了每一个功能都要排队等待的地方时，按客户端类型或按领域拆分它。

## 实现要点

- **对路由和策略优先使用配置。** 诸如 Kong、NGINX、Envoy、AWS API Gateway 和 Azure API Management 之类的产品以声明式的方式处理路由、认证和限流；只为组合编写代码。
- **让网关是非阻塞的。** 它把大部分时间花在等待下游服务上。一个异步的运行时和连接池比原始的 CPU 更重要。
- **保护每一个下游调用**，使用超时、一个[断路器](../断路器/)，以及一个关于部分结果的清晰策略。
- **传播上下文。** 转发一个请求 ID 和追踪头（例如 W3C Trace Context），使你可以跨服务跟踪一个请求。
- **把边缘认证与授权分开。** 网关检查一个令牌是有效的；服务仍然要决定这位用户是否可以对这个资源做这件事。
- **在网关处对公共 API 进行版本化**，并在那里把旧的版本映射到新的服务 API，使服务不必永远背负着遗留的端点。
- **区分限流与节流。** 网关强制执行按客户端的配额（[限流](../限流/)）；通过让所有人都慢下来来保护一个吃力的后端，则是[节流](../节流/)。
- **测试。** 针对每一条路由所调用的服务对它进行契约测试，并运行一个下游服务缓慢或宕机时的故障注入测试。

## 已知应用

Netflix 构建了它的 API 层，并在之后构建了 Zuul 网关，为许多设备类型提供一个通往它的服务的入口点。Amazon API Gateway、Azure API Management、Google Cloud 的 Apigee、Kong、Tyk 和 Spring Cloud Gateway 是被广泛使用的网关产品。Envoy 常常被部署为一个边缘代理，而 Kubernetes 通过 Gateway API 对边缘路由进行了标准化。

## 相关模式

- [网关路由](../网关路由/)、[网关聚合](../网关聚合/)、[网关卸载](../网关卸载/)：一个 API 网关的三项职责，被分别描述。
- [服务于前端的后端](../服务于前端的后端/)：每一种客户端类型一个网关，由客户端团队拥有。
- [API 组合](../api-组合/)：一个网关用来连接来自好几个服务的数据的查询技术。
- [服务端发现](../服务端发现/)：充当一个路由器的网关如何找到服务实例。
- [外观模式](../外观模式/)：对象层面的祖先；一个网关就是一组服务之上的一个外观。
- [服务网格](../服务网格/)：处理服务到服务（东西向）的流量，而网关处理客户端到服务（南北向）的流量。
- [限流](../限流/)和[访问令牌](../访问令牌/)：通常在网关处强制执行的策略。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns: With Examples in Java*，Manning，2018 年，第 8 章“External API patterns”。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: API Gateway / Backends for Frontends”，microservices.io。<https://microservices.io/patterns/apigateway.html>
- Microsoft，“API gateways”，Azure 架构中心，微服务设计指南。<https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway>
- Microsoft，“Gateway Routing pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing>
- Microsoft，“Gateway Aggregation pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft，“Gateway Offloading pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-offloading>
- Sam Newman，“Pattern: Backends For Frontends”，samnewman.io，2015 年。<https://samnewman.io/patterns/architectural/bff/>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年。<https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Kubernetes Gateway API 文档。<https://gateway-api.sigs.k8s.io/>
