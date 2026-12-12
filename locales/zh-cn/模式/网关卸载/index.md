---
title: 网关卸载
slug: 网关卸载
category: cloud
kind: pattern
summary: 把诸如 TLS 终止、认证、压缩和限流之类的共享的、专门的关注点从每一个服务中移出来，放进一个网关，使服务可以专注于业务逻辑。
aliases:
  - 边缘卸载
  - TLS 卸载
  - Edge Offloading
  - TLS Offloading
tags:
  - cloud
  - microservices
  - cross-cutting-concerns
  - operations
related:
  - api-网关
  - 网关路由
  - 网关聚合
  - 边车模式
  - 大使模式
  - 守门人
  - 限流
  - 服务网格
---
# 网关卸载

## 概要

网关卸载把那些每一个服务否则都会为自己实现的功能（TLS 证书、令牌校验、响应压缩、限流、请求日志）拿出来，在服务前面的一个网关中只运行一次。服务收到的请求已经被解密、认证，并且在限制之内。这些关注点的配置位于一个地方，由专门从事它的人拥有。

## 别名

边缘卸载（Edge offloading）。当只有加密被移走时，人们会说 TLS 卸载或者 [TLS 终止](https://en.wikipedia.org/wiki/TLS_termination_proxy)，而较早的文献称之为 SSL 卸载。

## 意图

通过把共享的横切功能委托给一个作为单一单元来管理的网关，来简化服务，并减少重复的、容易出错的基础设施代码。

## 问题

假设一家物流公司在它的公共 API 后面运行着十二个服务：配送、费率、标签、取件、跟踪，等等。每一个团队都用适合它的技术栈构建了它的服务：两个 Node.js 服务、好几个 Java 服务、一个 Go 服务、一个 Python 服务。

它们中的每一个都会终止 TLS，所以每一个都需要证书。当证书过期时，十二个团队手忙脚乱地轮换它们，而有一个服务被遗忘了，并在一个星期六宕机了。每一个服务都会校验 JSON Web Token（JWT），使用了五个不同的库；其中一个由于一个过时的默认设置，会接受用 `none` 算法签名的令牌。限流存在于三个服务中，每一个都有着不同的语义。压缩在一些服务中被启用，而在另一些中没有。当安全部门询问“哪些服务仍然接受 TLS 1.0？”时，如果不阅读十二份配置，没有人能够回答。

这些都不是配送团队的专长，而所有这些在各个服务之间的意图都是相同的。然而它被实现了十二次，以十二种略有不同的方式。

## 背景与制约因素

- **横切关注点在所有地方都是一样的。** 每一个公共服务都需要 TLS、认证和请求限制，而规则应当是一致的。
- **专门的技能是稀缺的。** 一个产品团队中很少有开发者了解密码套件、证书轮换或令牌校验边界情况的细节。
- **重复会造成漂移。** 十二个实现会在版本、配置和正确性上出现分歧。
- **多语言技术栈让共享库变得困难。** 一个库只能帮助那些用它的语言编写的服务。
- **集中化会造成耦合。** 把太多东西放进网关，每一次变更都要等待网关团队。
- **信任边界会转移。** 一旦 TLS 在网关处终止，它后面的流量就是明文的，除非你再次对它进行加密，而服务必须信任网关告诉它们的东西。

## 解决方案

选择那些真正共享的、技术性的关注点，并在网关而不是服务中实现它们：

- **TLS 终止**：网关持有证书，与客户端协商加密，并通过一个私有网络把流量转发给服务（在策略要求时重新加密）。
- **认证**：网关根据身份提供者的密钥校验令牌，并把经过验证的身份作为受信任的头或一个重新签发的内部令牌传递给服务。
- **限流和配额**：按客户端或按密钥的限制在请求到达任何服务之前就被强制执行。
- **压缩和缓存**：响应压缩，以及对公共的、可缓存的响应进行缓存。
- **可观测性**：每一个请求的访问日志、请求 ID 和指标，采用一种格式。
- **协议转换**：面向客户端使用 HTTP/2 或 HTTP/3，面向服务使用 HTTP/1.1 或 gRPC。

参与者有：

- **客户端**，它们看到一个一致的边缘。
- **卸载网关**，一个配置了共享策略的反向代理或 API 网关。
- **服务**，它们信任网关，并收到经过规范化、预先检查过的请求。
- **平台团队**，它把网关配置作为一个产品来拥有。

留在服务中的是所有依赖于业务含义的东西。网关可以检查一个令牌是有效的，并且具有 `shipments:write` 范围。只有配送服务才能决定这位客户是否可以取消这一个特定的配送。

## 结构

```mermaid
flowchart LR
    C[Clients] -->|HTTPS, JWT| G
    subgraph G[Offloading gateway]
      direction TB
      T[TLS termination] --> A[Token validation]
      A --> RL[Rate limiting]
      RL --> L[Logging, request IDs]
    end
    G -->|internal network,<br/>verified identity headers| S1[Shipments]
    G --> S2[Rates]
    G --> S3[Tracking]
```

每一个请求都按顺序经过网关的共享关注点管道。一个在任何一步失败的请求都会在边缘被拒绝。一个通过了的请求到达服务时已经被解密、认证、计数，并被打上了一个请求 ID 的标签。服务中不包含任何那样的代码；它们读取网关所保证的一小组头。

## 示例

卸载通常是一个反向代理中的配置，而不是应用程序代码。不过，应用程序一侧会以一种富有启发性的方式发生变化：服务丢掉了它们自己的令牌处理，并从网关读取一个经过验证的身份。下面的草图展示了一个由可组合的中间件构建的最小 TypeScript 网关管道，然后是一个依赖于它的服务。

```typescript
type Handler = (request: Request) => Promise<Response>;
type Middleware = (next: Handler) => Handler;

const compose = (...layers: Middleware[]) => (final: Handler): Handler =>
  layers.reduceRight((next, layer) => layer(next), final);

interface VerifiedToken { sub: string; tenant: string; scopes: string[] }
declare function verifyJwt(token: string): Promise<VerifiedToken | null>; // checks signature, issuer, audience, expiry

const requestId: Middleware = (next) => async (request) => {
  const id = crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set("x-request-id", id);
  const upstream = await next(new Request(request, { headers }));
  const response = new Response(upstream.body, upstream); // fetched headers are immutable, so copy
  response.headers.set("x-request-id", id);
  return response;
};

const authenticate: Middleware = (next) => async (request) => {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? await verifyJwt(header.slice(7)) : null;
  if (!token) return new Response("unauthorized", { status: 401, headers: { "www-authenticate": "Bearer" } });

  const headers = new Headers(request.headers);
  headers.delete("authorization");
  for (const name of [...headers.keys()]) if (name.startsWith("x-auth-")) headers.delete(name); // never trust client copies
  headers.set("x-auth-subject", token.sub);
  headers.set("x-auth-tenant", token.tenant);
  headers.set("x-auth-scopes", token.scopes.join(" "));
  return next(new Request(request, { headers }));
};

function rateLimit(limitPerMinute: number): Middleware {
  const windows = new Map<string, { start: number; count: number }>();
  return (next) => async (request) => {
    const key = request.headers.get("x-auth-tenant") ?? "anonymous";
    const now = Date.now();
    const window = windows.get(key);
    if (!window || now - window.start >= 60_000) windows.set(key, { start: now, count: 1 });
    else if (++window.count > limitPerMinute) {
      const retryAfter = Math.ceil((window.start + 60_000 - now) / 1000);
      return new Response("too many requests", { status: 429, headers: { "retry-after": String(retryAfter) } });
    }
    return next(request);
  };
}

const forwardTo = (baseUrl: string): Handler => async (request) => {
  const url = new URL(request.url);
  return fetch(new URL(url.pathname + url.search, baseUrl), {
    method: request.method,
    headers: request.headers,
    body: request.body,
    duplex: "half", // required by Node.js when streaming a request body
  } as RequestInit);
};

export const shipmentsEdge = compose(requestId, authenticate, rateLimit(600))(forwardTo("http://shipments.internal:8080"));
```

配送服务现在不包含任何 JWT 库，也不包含任何证书。它读取网关验证过的身份：

```typescript
interface Identity { subject: string; tenant: string; scopes: Set<string> }

function identityFrom(request: Request): Identity {
  const subject = request.headers.get("x-auth-subject");
  const tenant = request.headers.get("x-auth-tenant");
  if (!subject || !tenant) throw new Error("request did not come through the gateway");
  return { subject, tenant, scopes: new Set((request.headers.get("x-auth-scopes") ?? "").split(" ")) };
}

declare const shipments: { cancel(tenant: string, shipmentId: string, by: string): Promise<"canceled" | "too-late"> };

export async function cancelShipment(request: Request, shipmentId: string): Promise<Response> {
  const identity = identityFrom(request);
  if (!identity.scopes.has("shipments:write")) return new Response("forbidden", { status: 403 });
  // Business authorization stays here: only the service knows whether cancellation is still possible.
  const outcome = await shipments.cancel(identity.tenant, shipmentId, identity.subject);
  return outcome === "canceled" ? new Response(null, { status: 204 }) : new Response("already dispatched", { status: 409 });
}
```

内存中的限流器只适用于单个网关实例；一个集群需要一个共享的计数器存储，或者一个带有分布式限制的网关产品。在生产环境中，你会把第一个代码清单中几乎所有的东西都表达为 Envoy、NGINX、一个托管的 API 网关或者一个 Kubernetes Gateway API 实现中的配置。重要的部分是契约：网关剥离客户端提供的 `x-auth-*` 头，设置它自己的头，而网络确保服务只能通过网关被访问到。

## 何时使用

- 好几个服务需要同样的技术能力（TLS、令牌校验、限流、压缩），而你希望有一个一致的实现。
- 证书管理和其他安全配置应当由专家拥有，而不是由每一个产品团队重复去做。
- 你用好几种语言运行服务，所以一个共享库无法覆盖所有服务。
- 你需要一些服务根本无法提供的边缘功能，例如面向客户端的 HTTP/3，或者只会说普通 HTTP 的遗留服务。
- 你需要一次性地在所有服务上应用一次策略变更（禁用一个旧的 TLS 版本、轮换一个签名密钥）。

## 何时不使用

- 对于业务规则或领域授权。“这位客户可以取消这个配送吗？”属于服务；把它移进网关会把网关与每一个领域耦合在一起。
- 当你只有一两个服务，以及一个已经为你终止 TLS 的托管平台时。额外的组件目前还不值得。
- 当法规或一个[零信任架构](../零信任架构/)要求在每一跳都进行端到端的加密和认证时。你仍然可以在边缘进行卸载，但服务也必须进行验证；考虑一个带有双向 TLS 的[服务网格](../服务网格/)。
- 当网关团队跟不上变更请求时。如果每一条新的路由或策略都要等待好几周，团队就会绕过网关，而你就会两头落空。
- 对于那些更适合与每一个服务放在一起的每实例关注点，例如对一个数据库的本地重试。转而使用一个[边车模式](../边车模式/)或[大使模式](../大使模式/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个共享关注点只有一个实现，并被一致地配置 | 网关变成了关键的基础设施，以及一个潜在的单点故障 |
| 服务更小，并专注于领域 | 服务必须信任网关，而网络必须防止绕过它 |
| 专家拥有对安全敏感的配置 | 共享的所有权可能会拖慢需要网关变更的团队 |
| 跨语言和框架都能工作 | 额外的一跳增加了延迟，以及一个错误配置会影响所有东西的地方 |
| 策略变更会一次性地在所有地方推出 | 除非重新加密，否则网关后面的流量是未加密的 |

核心矛盾在于集中化与自主权之间。把技术关注点集中起来可以消除重复，并让它们更加正确，因为专家维护着一份副本。集中太多会让网关变成一个每一个团队都必须与之协商的共享依赖。以含义为界划线：卸载那些对每一个服务都相同、并且独立于领域的东西，保留所有需要知道一个订单或配送是什么的东西。

## 实现要点

- **防止绕过。** 信任网关头的服务必须只能通过网关被访问到。在网关与服务之间使用私有网络、网络策略或者双向 TLS。
- **先剥离再设置。** 移除任何由客户端提供的受信任头的副本，然后添加你自己的。忘记这一点会让一个客户端可以声称任何身份。
- **为了强有力的保证，优先使用签名的内部令牌。** 网关可以签发一个服务能够廉价地进行验证的短期内部令牌，而不是普通的头，它在意外暴露时更能经受住考验。
- **以冗余的方式运行网关。** 多个实例、健康检查和容量余量，因为每一个请求都依赖于它。分布式限流需要一个共享存储，或者一个近似的每实例预算。
- **把配置当作代码。** 对网关配置进行版本控制，评审它，在一个预发布环境中测试它，并逐步推出它。
- **保持可观测性的一致。** 在网关处输出请求 ID 和 W3C Trace Context，使服务的日志可以被关联起来。
- **知道卸载在哪里结束。** 边缘卸载处理的是南北向流量（客户端到服务）。服务之间的东西向流量需要它自己的控制，通常是一个[服务网格](../服务网格/)。

## 已知应用

- 诸如 NGINX、HAProxy 和 Envoy 之类的反向代理被广泛地部署在应用服务器前面，用于 TLS 终止、压缩和限流。
- 诸如 Azure Application Gateway、Azure API Management、Amazon API Gateway 和 Google Cloud 的 API Gateway 之类的托管网关会卸载 TLS、令牌校验和配额。
- Kubernetes Ingress 控制器和 Kubernetes Gateway API 的实现为集群服务终止 TLS，常常使用由 cert-manager 自动签发的证书。
- 内容分发网络在网络边缘卸载 TLS、缓存和压缩。

## 相关模式

- [API 网关](../api-网关/)：通常承载被卸载的关注点以及路由和聚合的组件。
- [网关路由](../网关路由/)：把请求引导到服务；常常与卸载配置在同一个网关中。
- [网关聚合](../网关聚合/)：组合好几次后端调用；同一个网关可能承担的一项单独职责。
- [边车模式](../边车模式/)：按服务实例而不是在一个中央边缘卸载横切关注点。
- [大使模式](../大使模式/)：一个用于服务出站调用的进程外辅助程序；卸载在客户端一侧的近亲。
- [守门人](../守门人/)：为了安全而把校验隔离在一个单独的主机中，而卸载是为了简单而把关注点集中起来。
- [限流](../限流/)：最常被卸载的关注点之一。
- [服务网格](../服务网格/)：通过在所有地方使用双向 TLS 和策略，把卸载扩展到服务到服务的流量上。

## 参考文献与延伸阅读

- Microsoft，“Gateway Offloading pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-offloading>
- Microsoft，“Sidecar pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar>
- Chris Richardson，“Pattern: API Gateway / Backends for Frontends”，microservices.io。<https://microservices.io/patterns/apigateway.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年。
- E. Rescorla，“The Transport Layer Security (TLS) Protocol Version 1.3”，RFC 8446，IETF，2018 年。<https://www.rfc-editor.org/rfc/rfc8446>
- M. Jones、J. Bradley 和 N. Sakimura，“JSON Web Token (JWT)”，RFC 7519，IETF，2015 年。<https://www.rfc-editor.org/rfc/rfc7519>
- Kubernetes，“Gateway API”文档。<https://gateway-api.sigs.k8s.io/>
- Envoy Proxy 文档。<https://www.envoyproxy.io/docs>
- Wikipedia，“Reverse proxy”。<https://en.wikipedia.org/wiki/Reverse_proxy>
