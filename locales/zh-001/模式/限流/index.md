---
title: 限流
slug: 限流
category: resilience
kind: pattern
summary: 根据一项声明的策略，为每一个客户端在一个给定的时间段内可以发出多少请求设定上限，并拒绝或延迟超出的部分。
aliases:
  - 速率限制器
  - 请求配额
  - Rate limiter
  - Request quota
tags:
  - fault-tolerance
  - api-design
  - multi-tenancy
  - traffic-management
related:
  - 节流
  - 减载
  - 带抖动的指数退避
  - api-网关
  - 舱壁
  - 重试
  - 背压
  - 基于队列的负载均衡
---
# 限流

## 概要

限流对一个客户端可以多频繁地做某件事强制执行一项固定的策略：每个 API 密钥每秒 100 个请求、每个账户每分钟 5 次登录尝试、每个租户每天 1,000 封电子邮件。在限制之内的请求会通过；超出的部分会被拒绝（通常带有 `429 Too Many Requests`）或被延迟。限制是一个事先决定好的契约，而不是对系统此刻有多忙的一种反应，这正是它与[节流](../节流/)的区别所在。

## 别名

速率限制器（Rate limiter）、请求配额（request quota）、API 配额（API quota）。客户端一侧的变体，即一个调用者限制它自己的外发速率以保持在其他人的配额之下，有时会被单独描述，例如 Azure 架构中心的“Rate Limiting pattern”。

## 意图

保护一个共享的服务不被任何单一的客户端垄断，保持各个客户端之间使用的公平性，强制执行商业上的或防止滥用的限制，并给客户端一个关于它们可以发送多少的、可预测的、有文档记录的契约。

## 问题

你为一个物流平台运营一个公共 API。大多数客户每秒发送几个请求来创建面单和追踪包裹。一个星期一，一位客户的新集成有一个缺陷：在每一个 Webhook 上，它都会重新获取它所有 40,000 个未完成的发货，并且它是从 30 个工作进程中并行地这样做的。在几分钟之内，它每秒发送 3,000 个请求，比其他所有客户加起来还多。

你的 API 并没有宕机，但它的数据库 CPU 使用率达到了 95%，每一个人的延迟都增加到了三倍，而你最大的零售客户的面单打印在一个繁忙的仓库现场停滞了。与此同时，一次撞库攻击正在以每分钟数千个密码的速度尝试登录端点，而一个免费层用户正在抓取追踪端点以转售数据。

增加服务器只能治标，还要让你为这份特权付费。真正的问题在于，没有任何东西规定任何单一的客户端被允许使用多少，所以最重的客户端获胜，而其他所有人都输了。

## 背景与制约因素

- **容量是共享的。** 每一个客户端都在使用同样的服务器、数据库和下游配额。
- **客户端并不平等，有时还怀有敌意。** 缺陷、激进的批处理作业、抓取者和攻击者看起来都像是“更多的请求”。
- **突发是正常的。** 一个合法的客户端可能在一秒钟内发送 50 个请求，然后在一分钟内什么都不发送。惩罚所有的突发会惹恼好的客户。
- **限制是产品的一部分。** 层级、定价和服务水平协议常常是以速率来表达的。
- **强制执行必须廉价。** 限流器在每一个请求上运行，所以它的代价不能超过它所保护的工作。
- **分布式的强制执行是近似的。** 有了许多 API 服务器，一个精确的全局计数就需要共享的状态，而这会增加延迟和一个新的依赖。
- **客户端需要进行调整。** 一个没有信息的光秃秃的拒绝会导致盲目的重试。

## 解决方案

识别客户端，查找适用于它的限制，并把请求与一个代表最近使用情况的计数器进行比对。如果请求符合，就记录它并放行。如果不符合，就以一个清晰的信号拒绝它，或者扣住它直到它符合为止。

选择一种计数算法：

- **固定窗口**：按日历时间间隔（每分钟）对请求进行计数。简单，但在一个窗口边界两侧最多允许两倍于限制的请求。
- **滑动窗口日志**：存储每一个请求的时间戳，并对最近一个时间间隔之内的那些进行计数。精确，但内存会随着限制增长。
- **滑动窗口计数器**：按照已经过去的比例混合当前和前一个固定窗口。一个使用常量内存的良好近似。
- **[令牌桶](https://en.wikipedia.org/wiki/Token_bucket)**：一个桶最多可以容纳 *capacity* 个令牌，并以每秒 *rate* 个令牌的速度补充；每一个请求花费一个令牌。允许最多达到容量的突发，以及等于补充速率的持续速率。这是 API 最常见的选择。
- **[漏桶](https://en.wikipedia.org/wiki/Leaky_bucket)**：请求进入一个以固定速率排空的队列。完全平滑了输出，代价是排队延迟。通用信元速率算法（GCRA）通过追踪一个理论到达时间，在没有队列的情况下实现了同样的思想。

参与者有：

- **客户端身份**：限制所适用的键（API 密钥、用户、租户、IP 地址，或者与端点的一种组合）。
- **策略**：每一个键的限制，常常是分层的，常常同时有好几个（每秒和每天）。
- **限流器状态**：计数器或桶，位于内存中或者一个共享的存储中。
- **强制执行点**：一个检查每一个请求的[API 网关](../api-网关/)、代理或中间件。
- **拒绝响应**：带有 `Retry-After` 和限制头的 `429 Too Many Requests`，在 RFC 6585 和 RFC 9110 中定义。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Enforcement point
    participant L as Limiter state
    participant A as API handler
    C->>G: request (API key)
    G->>L: take 1 token for key
    alt tokens available
        L-->>G: allowed, 41 left
        G->>A: forward
        A-->>C: 200 OK, RateLimit headers
    else bucket empty
        L-->>G: denied, retry in 350 ms
        G-->>C: 429 Too Many Requests, Retry-After: 1
    end
```

强制执行点识别客户端，询问限流器这个请求是否符合，然后要么转发它，要么在任何昂贵的工作发生之前拒绝它。无论哪种情况，响应都会告诉客户端它所处的位置，所以一个行为良好的客户端可以在撞墙之前放慢速度。

## 示例

下面的限流器是一个每键一个的令牌桶，带有惰性补充（没有计时器）、一个可注入的时钟，以及一个携带着 HTTP 层为它的头所需要的一切的结果。

```typescript
export interface RateLimitPolicy {
  capacity: number;        // maximum burst
  refillPerSecond: number; // sustained rate
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
  limit: number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export class TokenBucketLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly now: () => number = Date.now) {}

  take(key: string, policy: RateLimitPolicy, cost = 1): RateLimitDecision {
    const now = this.now();
    const bucket = this.buckets.get(key) ?? { tokens: policy.capacity, updatedAt: now };

    const elapsedSeconds = (now - bucket.updatedAt) / 1000;
    bucket.tokens = Math.min(policy.capacity, bucket.tokens + elapsedSeconds * policy.refillPerSecond);
    bucket.updatedAt = now;
    this.buckets.set(key, bucket);

    if (bucket.tokens >= cost) {
      bucket.tokens -= cost;
      return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfterMs: 0, limit: policy.capacity };
    }
    const deficit = cost - bucket.tokens;
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.ceil((deficit / policy.refillPerSecond) * 1000),
      limit: policy.capacity,
    };
  }

  /** Drop buckets that have been full for a while, to bound memory. */
  sweep(idleMs: number): void {
    const cutoff = this.now() - idleMs;
    for (const [key, bucket] of this.buckets) {
      if (bucket.updatedAt < cutoff) this.buckets.delete(key);
    }
  }
}
```

物流 API 针对每一个 API 密钥应用分层的限制，再加上对每一个账户登录尝试的一个严格得多的限制，并使用标准的 Fetch API `Request` 和 `Response` 对象，使处理器可以在任何现代的 JavaScript 服务器运行时上运行。

```typescript
type Tier = "free" | "standard" | "enterprise";

const TIER_POLICIES: Record<Tier, RateLimitPolicy> = {
  free: { capacity: 20, refillPerSecond: 2 },
  standard: { capacity: 100, refillPerSecond: 25 },
  enterprise: { capacity: 500, refillPerSecond: 200 },
};
const LOGIN_POLICY: RateLimitPolicy = { capacity: 5, refillPerSecond: 5 / 60 }; // 5 per minute

declare function lookupApiKey(key: string): Promise<{ accountId: string; tier: Tier } | undefined>;
declare function routeRequest(request: Request, accountId: string): Promise<Response>;

const limiter = new TokenBucketLimiter();
setInterval(() => limiter.sweep(10 * 60_000), 60_000);

function tooManyRequests(decision: RateLimitDecision): Response {
  return new Response(JSON.stringify({ error: "rate_limited", retryAfterMs: decision.retryAfterMs }), {
    status: 429,
    headers: {
      "content-type": "application/json",
      "retry-after": String(Math.ceil(decision.retryAfterMs / 1000)),
      "x-ratelimit-limit": String(decision.limit),
      "x-ratelimit-remaining": "0",
    },
  });
}

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/v1/login" && request.method === "POST") {
    const { email } = (await request.clone().json()) as { email: string };
    const decision = limiter.take(`login:${email.toLowerCase()}`, LOGIN_POLICY);
    if (!decision.allowed) return tooManyRequests(decision);
    return routeRequest(request, "anonymous");
  }

  const apiKey = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const account = apiKey ? await lookupApiKey(apiKey) : undefined;
  if (!account) return new Response("unauthorized", { status: 401 });

  // Bulk endpoints cost more tokens than single lookups.
  const cost = url.pathname.startsWith("/v1/shipments/bulk") ? 10 : 1;
  const decision = limiter.take(`key:${account.accountId}`, TIER_POLICIES[account.tier], cost);
  if (!decision.allowed) return tooManyRequests(decision);

  const upstream = await routeRequest(request, account.accountId);
  const response = new Response(upstream.body, upstream); // copy so headers are mutable
  response.headers.set("x-ratelimit-limit", String(decision.limit));
  response.headers.set("x-ratelimit-remaining", String(decision.remaining));
  return response;
}
```

问题中那个有缺陷的集成现在会得到它最初的 100 个请求，然后是稳定的每秒 25 个，而其他每一个请求都会得到一个廉价的 `429` 应答。其他客户看不到任何变化。把批量调用的代价定为 10 个令牌，使得当一个请求做了十倍的工作时，限制仍然有意义。

内存中的映射适用于一个单一的实例。有了位于一个负载均衡器后面的好几个 API 服务器，要么保持每实例的限制（用策略除以实例数，这是近似的，但不需要协调），要么把桶移到一个诸如 Redis 之类的共享存储中，并用一个脚本原子地更新它。许多团队会把两者结合起来：一个本地限流器用于快速保护，一个共享的限流器用于契约规定的配额。

## 何时使用

- 公共或合作伙伴 API，在那里客户端不在你的控制之下，而限制是契约的一部分。
- 多租户服务，用来阻止一个租户消耗本应属于所有租户的容量。
- 容易被滥用的端点：登录、密码重置、注册、搜索、任何会发送电子邮件或短信的东西。
- 你对其他人有速率限制的 API 发出的调用，在那里一个客户端一侧的限流器让你保持在他们的配额之下，而不是通过 `429` 响应才发现它。
- 需要一个每用户预算的昂贵操作，例如报表生成或 AI 推理。

## 何时不使用

- 作为你唯一的过载保护。一个每客户端的限制并不能阻止许多行为良好的客户端集体地超出容量；那需要[节流](../节流/)或[减载](../减载/)。
- 用来限制针对一个缓慢的依赖同时有多少请求在进行中。那是一个并发问题；使用一个[舱壁](../舱壁/)。
- 有着可信的、大小合适的调用者的内部服务间调用，在那里限制主要会在合法的峰值期间造成意外的中断。
- 当你无法可靠地识别客户端时。仅按 IP 地址进行限制，会惩罚位于一个共享的企业或移动运营商地址后面的每一个人。
- 当工作可以直接等待时。[基于队列的负载均衡](../基于队列的负载均衡/)可以在不拒绝任何东西的情况下吸收突发。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 防止任何单一的客户端垄断容量 | 如果限制很紧，会在真正的突发期间拒绝合法的流量 |
| 让各个租户之间的使用公平和可预测 | 准确的全局限制需要共享的状态，并会增加延迟 |
| 廉价的拒绝保护了昂贵的后端 | 客户端必须正确地处理 `429`，而许多客户端并没有 |
| 支持产品分层和防止滥用 | 选择身份键是困难的（IP、用户、租户、端点） |
| 给客户端一个有文档记录的、可测试的契约 | 静态的限制不会在系统健康或挣扎时进行调整 |

核心矛盾在于公平与灵活之间。无论你的服务器是空闲还是着火，一个速率限制都会以同样的方式对待一个客户端，这让它可预测并且易于记录，也意味着它会拒绝那些你本可以在凌晨 3 点处理的请求，并在一次事故期间准入那些你承受不起的请求。这就是为什么限流通常会与感知负载的机制搭配使用：速率限制保护租户免受彼此的影响，而节流或减载保护系统免受所有人的影响。

## 实现要点

- **返回有用的头。** 在每一个 `429` 上发送 `Retry-After`，并在每一个响应上发送剩余量和限制头。IETF HTTPAPI 工作组的草案“RateLimit header fields for HTTP”对这些进行了标准化；如今许多 API 使用 `X-RateLimit-*` 变体。
- **对限制进行分层。** 把一个短窗口的突发限制（每秒）与一个长窗口的配额（每天）结合起来，并加上一个每端点的全局限制作为兜底。
- **审慎地选择失败时放行还是拒绝。** 如果共享的限流器存储无法访问，决定是允许流量（冒着过载的风险）还是拒绝它（造成一次中断）。大多数 API 会在失败时放行，并使用一个本地的后备限流器。
- **计算代价，而不仅仅是请求。** 对昂贵的端点进行加权，或者按返回的行数或计算时间进行计量。
- **在昂贵的工作之前进行限制。** 廉价地进行认证并尽早进行限制，理想情况下在网关处，使被拒绝的请求几乎不花费任何代价。
- **留意时钟和边界效应。** 固定窗口会在边界处允许双倍的突发；当这一点很重要时，使用令牌桶或滑动窗口。
- **帮助客户端。** 记录限制，并建议在 `429` 上使用[带抖动的指数退避](../带抖动的指数退避/)和[重试](../重试/)，同时遵守 `Retry-After`。
- **用一个注入的时钟进行测试。** 示例中的 `now` 参数让测试可以推进时间，并精确地检查补充。

## 已知应用

- Stripe 在它的 API 上使用了好几层限流器，包括请求速率限流器和并发请求限流器，这在它的工程博客上有所描述。
- GitHub 的 REST API 强制执行每用户和每应用的每小时限制，并在响应头中报告它们。
- NGINX 的 `limit_req` 模块实现了按键的漏桶限流。
- Envoy 支持本地和全局限流，后者通过一个外部的限流服务实现。
- Amazon API Gateway 按账户、阶段和使用计划应用令牌桶节流。

## 相关模式

- [节流](../节流/)：根据当前的负载和容量进行调整；限流则不管负载如何都强制执行一项固定的每客户端策略。
- [减载](../减载/)：当服务器本身过载时丢弃工作，不管是谁发送的。
- [带抖动的指数退避](../带抖动的指数退避/)：客户端应当如何应对一个 `429`。
- [API 网关](../api-网关/)：API 速率限制通常的强制执行点。
- [舱壁](../舱壁/)：限制的是并发数而不是速率。
- [重试](../重试/)：客户端重试被限流的请求，理想情况下只在 `Retry-After` 之后。
- [背压](../背压/)：让一个消费者发信号让生产者放慢速度，这是一个系统之内的合作性替代方案。
- [基于队列的负载均衡](../基于队列的负载均衡/)：在一个队列中吸收突发，而不是拒绝它们。

## 参考文献与延伸阅读

- Microsoft，“Rate Limiting pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern>
- Paul Tarjan，“Scaling your API with rate limiters”，Stripe 博客，2017 年。<https://stripe.com/blog/rate-limiters>
- Mark Nottingham 和 Roy T. Fielding，“Additional HTTP Status Codes”，RFC 6585，IETF，2012 年。定义了 `429 Too Many Requests`。<https://www.rfc-editor.org/rfc/rfc6585>
- Roy T. Fielding、Mark Nottingham 和 Julian Reschke（编），“HTTP Semantics”，RFC 9110，IETF，2022 年。定义了 `Retry-After`。<https://www.rfc-editor.org/rfc/rfc9110>
- IETF HTTPAPI 工作组，“RateLimit header fields for HTTP”，互联网草案。<https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/>
- Amazon Builders' Library，“Fairness in multi-tenant systems”。<https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- NGINX 文档，“Module ngx_http_limit_req_module”。<https://nginx.org/en/docs/http/ngx_http_limit_req_module.html>
- GitHub 文档，“Rate limits for the REST API”。<https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api>
- Envoy 文档，“Global rate limiting”。<https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/other_features/global_rate_limiting>
- Wikipedia，“Rate limiting”。<https://en.wikipedia.org/wiki/Rate_limiting>
