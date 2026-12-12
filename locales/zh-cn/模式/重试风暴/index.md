---
title: 重试风暴
slug: 重试风暴
category: anti-patterns
kind: anti-pattern
summary: 客户端如此激进地重试失败的请求，以至于额外的流量让一个正在挣扎的服务无法恢复。
aliases:
  - 重试风暴
  - 重试放大
  - 重试雪崩
  - Retry Amplification
  - Retry Avalanche
tags:
  - resilience
  - performance
  - distributed-systems
  - overload
related:
  - 重试
  - 带抖动的指数退避
  - 断路器
  - 减载
  - 超时
  - 截止时间传播
  - 背压
  - 幂等键
---
# 重试风暴

## 概要

重试风暴发生在这样的情况下：许多客户端通过立即地、反复地重试来应对一个服务的失败，于是这个服务恰恰在它最没有能力处理的时刻，收到了好几倍于正常的负载。本意是掩盖一次短暂故障的重试，反而把一次短暂的变慢变成了一次漫长的故障。这个问题在很深的调用链中会叠加，在那里每一层都独立地进行重试，而倍增效应随着深度呈指数增长。

## 别名

Microsoft 的 Azure 性能反模式目录把它称为重试风暴（Retry Storm）。相关的术语包括表示跨层倍增的“重试放大”，以及表示许多客户端步调一致地行动的[惊群问题](https://en.wikipedia.org/wiki/Thundering_herd_problem)。关于[亚稳态失败](https://www.usenix.org/conference/osdi22/presentation/huang-lexiang)的研究把重试认定为一种经典的维持效应：即使最初的触发因素已经消失，系统仍然处于宕机状态。

## 症状

- **错误上升时请求率也上升。** 传入请求的图表和错误率的图表一起移动。一个健康的系统看到的需求大致是恒定的，与它自己的错误率无关。
- **故障比它的原因持续得更久。** 一次数据库故障切换需要 20 秒，但在数据库恢复之后，服务仍然过载了 20 分钟。
- **事故期间的大部分流量都是重试。** 日志显示同样的请求标识符或者同样的幂等键一次又一次地到达。
- **同步的尖峰。** 负载以固定的间隔（每 1 秒、每 5 秒）成波地到达，因为客户端使用了相同的、没有抖动的重试延迟。
- **只有在客户端停下来之后才能恢复。** 当有人阻断了流量、重启了调用方，或者部署了一个禁用重试的配置修改时，服务才恢复。
- **每一跳都有重试的很深的调用链。** 网关、面向前端的后端、领域服务和数据库驱动程序各自都有自己的重试策略。

## 成因

- **对每一种错误都进行重试。** 重试一个来自过载服务的 `503 Service Unavailable` 或一次超时，会给那个恰恰已经过载的东西增加负载。
- **没有延迟，或者是固定的延迟。** 立即的重试，或者每一个客户端都以同样的固定间隔进行的重试，会同步成一阵阵的突发。
- **无限的或者很宽裕的尝试次数。** “一直重试直到成功”的循环永远不会放弃。
- **多个层次上的重试。** 如果三个层次中的每一个都最多进行 4 次尝试，那么一个用户请求就可能变成对最底层服务的 4 × 4 × 4 = 64 次调用。
- **比工作本身更短的超时。** 一个在 1 秒后超时并重试的客户端，面对一个在负载之下需要 2 秒的服务，会放弃服务器仍在进行的工作，并增加更多的工作。
- **复制粘贴的韧性默认值。** 库让添加一个重试策略变得很容易，而团队在没有考虑整个系统的情况下到处添加它。

## 后果

- **负载放大。** 在一次事故期间，服务看到的是它真实需求的好几倍，这常常足以把它从降级推向宕机。
- **漫长的故障。** 即使根本原因已经被修复，积压的重试仍然让服务处于饱和状态。这是一次由它自己的客户端所维持的[级联故障](https://en.wikipedia.org/wiki/Cascading_failure)。
- **浪费的工作。** 服务器处理那些调用方早已放弃并进行了重试的请求，所以即使总工作量在上升，有用的吞吐量却在下降。
- **重复的副作用。** 重试非幂等的操作会创建重复的订单、扣款或消息。
- **嘈杂而令人困惑的遥测。** 请求数被夸大了，错误率看起来比真实的用户影响更糟，而这会拖慢诊断。

## 示例

一个移动应用调用一个 API 网关，网关调用一个订单服务，订单服务调用一个库存服务。每一层都是由不同的团队编写的，而每一个团队都添加了自己的“安全的”重试循环：对任何错误都重试三次，固定暂停 100 毫秒。

```typescript
async function withRetry<T>(operation: () => Promise<T>, retries = 3): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= retries) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100)); // fixed delay, no jitter
    }
  }
}

// Order service: reserves stock for each line, retrying every failure.
export async function reserveStock(orderId: string, sku: string, quantity: number): Promise<void> {
  await withRetry(async () => {
    const response = await fetch("https://inventory.internal/reservations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId, sku, quantity }),
      signal: AbortSignal.timeout(1_000),
    });
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
  });
}
```

网关用同样的 `withRetry` 包装了它对订单服务的调用，而移动应用也会进行重试。有一天，库存数据库变慢了，预留开始需要 1.5 秒。现在每一次调用都会在 1 秒时超时，所以每一个用户请求都会对订单服务产生 4 次尝试，而其中每一次都会对库存服务进行 4 次尝试：每一次网关尝试 16 次库存调用，应用中的每一次点击 64 次。库存流量在一分钟之内跃升了十倍以上，数据库变得更慢，而系统锁定在一种几乎所有的工作都是对已被放弃的请求进行重试的状态之中。在重试被清空之前，修复数据库毫无帮助。

## 重构后的方案

重试是有用的；不受控制的重试才是问题所在。重构后的客户端同时应用了好几项控制：

1. **只重试那些很可能是瞬时的错误**，并且永远不重试除了 `408` 和 `429` 以外的 `4xx` 响应。
2. **使用[带抖动的指数退避](../带抖动的指数退避/)**，使重试分散开来，而不是成波地到达。
3. **在服务器发送 `Retry-After` 时遵守它。**
4. **使用一个重试预算**，把每个客户端的重试限制在正常流量的一个比例之内。当依赖大范围失败时，预算会耗尽，而客户端会快速失败，而不是放大负载。
5. **遵守调用方的截止时间**，使任何重试都不会在调用方已经放弃之后才开始（参见[截止时间传播](../截止时间传播/)）。
6. **只在一个层次上进行重试**，并标记响应，使上游的层次知道不要再次重试。

```typescript
// Token-bucket retry budget: each success earns a fraction of a token; each retry spends one.
export class RetryBudget {
  private tokens: number;

  constructor(private readonly maxTokens = 10, private readonly tokenRatio = 0.1) {
    this.tokens = maxTokens;
  }

  onSuccess(): void {
    this.tokens = Math.min(this.maxTokens, this.tokens + this.tokenRatio);
  }

  tryAcquire(): boolean {
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

class HttpError extends Error {
  constructor(public readonly status: number, public readonly retryAfterMs?: number) {
    super(`HTTP ${status}`);
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);

function isRetryable(error: unknown): boolean {
  if (error instanceof HttpError) return RETRYABLE_STATUS.has(error.status);
  return error instanceof TypeError || (error instanceof DOMException && error.name === "TimeoutError");
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1_000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

interface RetryOptions {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  deadline: number; // epoch milliseconds by which the caller needs an answer
  budget: RetryBudget;
}

export async function callWithRetry<T>(operation: (signal: AbortSignal) => Promise<T>, options: RetryOptions): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const remaining = options.deadline - Date.now();
    if (remaining <= 0) throw new Error("deadline exceeded");
    try {
      const result = await operation(AbortSignal.timeout(remaining));
      options.budget.onSuccess();
      return result;
    } catch (error) {
      if (!isRetryable(error) || attempt >= options.maxAttempts || !options.budget.tryAcquire()) throw error;
      const backoff = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** (attempt - 1));
      const serverHint = error instanceof HttpError ? error.retryAfterMs : undefined;
      const delay = Math.max(serverHint ?? 0, Math.random() * backoff); // full jitter, never sooner than Retry-After
      if (Date.now() + delay >= options.deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
```

现在，订单服务拥有针对库存调用的唯一的重试策略。它通过返回带有一个 `Retry-After` 头的 `503` 来告诉它自己的调用方不要重试，而网关和应用被配置为只在从未到达订单服务的连接失败时才进行重试。

```typescript
const inventoryBudget = new RetryBudget(10, 0.1); // retries limited to roughly 10% of successful traffic

export async function reserveStock(orderId: string, sku: string, quantity: number, deadline: number): Promise<void> {
  await callWithRetry(
    async (signal) => {
      const response = await fetch("https://inventory.internal/reservations", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": `${orderId}:${sku}` },
        body: JSON.stringify({ orderId, sku, quantity }),
        signal,
      });
      if (!response.ok) throw new HttpError(response.status, parseRetryAfter(response.headers.get("retry-after")));
    },
    { maxAttempts: 3, baseDelayMs: 100, maxDelayMs: 2_000, deadline, budget: inventoryBudget },
  );
}
```

有了这些修改，在同样的变慢期间，最坏的情况是每个用户请求大约 1.1 次库存调用，而不是 64 次。幂等键让对一个有副作用的调用的重试变得安全（参见[幂等键](../幂等键/)），而截止时间防止了那些用户永远看不到的重试。

对于持续的失败，在依赖前面添加一个[断路器](../断路器/)：重试预算限制了放大，而熔断器会完全停止调用，直到探测成功为止。在服务器一侧，[减载](../减载/)以低成本尽早地拒绝过多的工作，这能让服务器保持足够的健康，来回答它所接受的请求。要清楚地区分这些概念：[重试](../重试/)是从短暂故障中恢复的客户端模式；重试风暴是重试在没有预算、退避和分层纪律的情况下变成的样子；熔断器和减载则是两侧的安全阀。

更多的实现建议：

- **在你的指标中对重试进行计数。** 为首次尝试和重试分别发出计数器。一个不断上升的比率是一个早期警告。
- **用故障注入进行测试。** 在一个预发布环境中让一个依赖变慢，并测量请求量如何变化。如果它上升了，你就有了一场正在等待发生的风暴。
- **给一切周期性的东西都加上抖动。** 重连循环、缓存刷新和 cron 风格的作业也会同步。
- **让超时与调用链保持一致。** 内层的超时必须比外层的短，否则外层会去重试内层仍在进行的工作。

## 何时使用

在一些狭窄的情况下，激进的重试可以是一个可以接受的、有意为之的选择：

- **一个单独的客户端调用一个有着巨大空闲容量的服务。** 一个命令行工具把一次下载重试几次，不可能让一个内容分发网络过载。
- **针对独立副本的重试。** 发送到一个不同副本的对冲请求或重试请求，在严格的预算之下，可以降低尾部延迟，而不会放大任何一台服务器上的负载（参见[对冲请求](../对冲请求/)）。
- **从未到达服务器的建立连接失败。** 把一次失败的 DNS 查找或被拒绝的连接重试几次，几乎不会增加服务器的负载。
- **带有退避的离线优先客户端。** 一个在后台进行同步的移动应用可以无限期地重试，只要它退避到很长的间隔并加上抖动。

## 何时不使用

- **当许多客户端共享一个依赖时。** 它们的重试会累加起来，而依赖看到的是总和。
- **当错误表示过载时。** `503`、`429` 和超时常常意味着“少发一点”，而不是“再发一次”。
- **当好几个层次已经在重试时。** 挑选一个层次，并移除其余的。
- **当操作不是幂等的时。** 没有一个幂等键，重试会产生重复的副作用。
- **当调用方的截止时间已经过去时。** 一次没有人会等待的重试纯属浪费。

## 相关模式

- [重试](../重试/)：这个反模式所败坏的正当模式。
- [带抖动的指数退避](../带抖动的指数退避/)：让重试在时间上分散开来，使客户端不会同步。
- [断路器](../断路器/)：在持续失败期间完全停止调用，从源头上结束风暴。
- [减载](../减载/)：以低成本拒绝过多工作的服务器端保护。
- [超时](../超时/)：为每一次尝试设定边界；层次之间不匹配的超时是一个常见的触发因素。
- [截止时间传播](../截止时间传播/)：把剩余的时间预算沿着调用链向下传递，使任何层次都不会在它过去之后还进行重试。
- [背压](../背压/)：示意生产者放慢速度，而不是更努力地重试。
- [幂等键](../幂等键/)：让对有副作用的操作的重试变得安全。

## 参考文献与延伸阅读

- Microsoft，“Retry Storm antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/retry-storm/>
- Microsoft，“Retry pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Marc Brooker，“Timeouts, retries, and backoff with jitter”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 22 章“Addressing Cascading Failures”，其中讨论了重试预算和每个请求的重试限制。<https://sre.google/sre-book/addressing-cascading-failures/>
- Lexiang Huang 及其同事，“Metastable Failures in the Wild”，载于第 16 届 USENIX 操作系统设计与实现研讨会（OSDI），2022 年。<https://www.usenix.org/conference/osdi22/presentation/huang-lexiang>
- Nathan Bronson 及其同事，“Metastable Failures in Distributed Systems”，载于操作系统热点话题研讨会（HotOS），2021 年。
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- R. Fielding、M. Nottingham 和 J. Reschke（编），“HTTP Semantics”，RFC 9110，IETF，2022 年，其中定义了 `Retry-After` 头和 `503` 状态码。`429` 状态码来自 RFC 6585。<https://www.rfc-editor.org/rfc/rfc9110>
- Wikipedia，“Thundering herd problem”。<https://en.wikipedia.org/wiki/Thundering_herd_problem>
