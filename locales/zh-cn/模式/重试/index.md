---
title: 重试
slug: 重试
category: resilience
kind: pattern
summary: 当一次调用因为一个很可能会消失的原因而失败时，在安全的前提下，带着延迟重新尝试它有限的次数。
aliases:
  - 带退避的重试
  - 自动重试
  - Retry with backoff
  - Automatic retry
tags:
  - fault-tolerance
  - distributed-systems
  - transient-faults
related:
  - 带抖动的指数退避
  - 超时
  - 断路器
  - 幂等键
  - 重试风暴
  - 对冲请求
  - 回退
  - 截止时间传播
---
# 重试

## 概要

重试会重新发起一个因为一个瞬时故障而失败的操作，赌下一次尝试会成功。一个好的重试策略会决定哪些失败值得重复、要进行多少次尝试、在两次尝试之间等待多久，以及何时放弃。做得好，它会隐藏每一个分布式系统都会有的短暂抖动；做得不好，它会把一次小的中断变成一次大的中断。

## 别名

带退避的重试（Retry with backoff）、自动重试（automatic retry）。许多客户端库把这种配置称为“重试策略”（retry policy 或 retry strategy）。

## 意图

让一个应用程序在远程调用中的短暂失败（被断开的连接、短暂的不可用、瞬间的限流）之下存活下来，而不把它们暴露给用户，同时把重试所增加的额外负载和延迟牢牢地控制住。

## 问题

你的订单服务把每一个新订单写入一个托管数据库，然后向一个消息代理发布一个“订单已下达”事件。大多数日子里，这都能正常工作。然而，每小时会有几次，一次调用会失败：代理前面的负载均衡器回收了一个连接，数据库故障转移到一个副本并在两秒钟内拒绝连接，或者代理在重新平衡分区时应答 `503 Service Unavailable`。每一次失败持续不到几秒钟，而片刻之后一次完全相同的调用就会成功。

没有重试，那些抖动中的每一次都会变成一次失败的结账和一张支持工单。显而易见的解决办法是一个再试一次的循环。然而，朴素的循环有它自己的问题。它会重试一个将会永远失败的 `400 Bad Request`。它会立即重试，所以它连续三次落入同一个两秒钟的故障转移窗口中。它会重试一次实际上已经在服务器上成功、只是响应丢失了的支付扣款，并让客户被扣款两次。而当代理真的宕机时，每一个服务的每一个实例都会同时进行重试，让冲击一个已经在挣扎的系统的流量成倍增加。

所以问题在于如何在重复失败的调用有帮助时，并且只在那时，重复它们。

## 背景与制约因素

- **大多数远程失败是瞬时的。** 连接重置、领导者选举、故障转移以及限流响应通常会在几毫秒到几秒之内消失。
- **有些失败是永久的。** 校验错误、授权失败以及“未找到”永远不会在重试时成功。
- **有些失败是模棱两可的。** 一次超时或一个被断开的连接并不会告诉你服务器是否执行了这个操作。只有当操作是[幂等的](https://en.wikipedia.org/wiki/Idempotence)时，重复它才是安全的。
- **重试会成倍增加负载。** 如果三层中的每一层都重试三次，一个用户请求就可能变成对最底层的 27 次调用。
- **用户有一个延迟预算。** 对一个用户在 5 秒之后就放弃了的请求重试 90 秒，对谁都没有帮助。
- **同步的重试会发生碰撞。** 一起失败、并按照同样的时间表进行重试的客户端，会再次一起失败。

## 解决方案

把远程调用包装在一个显式地回答四个问题的重试策略之中：

1. **这个失败是可重试的吗？** 对结果进行分类。连接错误、幂等调用上的超时、`408`、`429 Too Many Requests`、`502`、`503` 和 `504` 通常是可重试的。其他的 `4xx` 响应则不是。
2. **这个操作重复起来安全吗？** 读取和天然幂等的写入（`PUT` 一个完整的资源、`DELETE`）是安全的。非幂等的写入只有在带有一个服务器会遵守的[幂等键](../幂等键/)时才是安全的。
3. **要等待多久？** 使用一个在两次尝试之间不断增长的延迟，通常是[带抖动的指数退避](../带抖动的指数退避/)。当存在一个由服务器提供的 `Retry-After` 头时，遵守它。
4. **何时停止？** 同时为尝试次数和总的经过时间设置上限，并尊重调用者的截止时间和取消。

参与者有：

- **调用者**：需要结果的代码。
- **重试策略**：分类器、尝试次数限制、延迟时间表以及总体预算。
- **操作**：远程调用，理想情况下带有它自己的每次尝试的[超时](../超时/)。
- **时钟和休眠器**：可注入的，使测试不必真正等待。

重试属于栈中的某一层，通常是离面向用户的请求最近、并且仍然能看到整个预算的那一层，或者如果客户端库已经进行重试，就是离失败的依赖最近的那一层。选择一层，并在其他地方关闭重试。

## 结构

```mermaid
sequenceDiagram
    participant C as Caller
    participant P as Retry policy
    participant S as Remote service
    C->>P: execute(operation)
    P->>S: attempt 1
    S-->>P: 503 Service Unavailable
    P->>P: retryable? budget left? wait with backoff
    P->>S: attempt 2
    S-->>P: connection reset
    P->>P: retryable? budget left? wait longer
    P->>S: attempt 3
    S-->>P: 200 OK
    P-->>C: result
```

调用者把操作交给策略，并收到要么一个结果、要么最后一个错误。在两次尝试之间，策略会问两个问题：这个错误值得重试吗，以及还有预算剩下吗（尝试次数、经过的时间、调用者的截止时间）？如果任何一个答案是否定的，策略就会停止并重新抛出。否则，它会休眠一段不断增长的、随机化的延迟，然后再试一次。

## 示例

这个策略对错误进行分类，遵守 `Retry-After`，使用带全抖动的有上限的指数退避，同时强制执行一个尝试次数限制和一个经过时间预算，并在调用者的 `AbortSignal` 触发时停止。

```typescript
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly retryAfterMs?: number,
  ) {
    super(`HTTP ${status}`);
    this.name = "HttpError";
  }
}

export interface RetryOptions {
  maxAttempts: number;     // including the first attempt
  baseDelayMs: number;
  maxDelayMs: number;
  totalBudgetMs: number;   // give up once this much time has passed
  isRetryable?: (error: unknown) => boolean;
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
  signal?: AbortSignal;
  now?: () => number;
  random?: () => number;
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);

export function defaultIsRetryable(error: unknown): boolean {
  if (error instanceof HttpError) return RETRYABLE_STATUS.has(error.status);
  if (error instanceof DOMException && error.name === "TimeoutError") return true;
  return error instanceof TypeError; // fetch reports network failures as TypeError
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const now = options.now ?? Date.now;
  const random = options.random ?? Math.random;
  const isRetryable = options.isRetryable ?? defaultIsRetryable;
  const startedAt = now();

  for (let attempt = 1; ; attempt++) {
    options.signal?.throwIfAborted();
    try {
      return await operation(attempt);
    } catch (error) {
      if (attempt >= options.maxAttempts || !isRetryable(error)) throw error;

      const ceiling = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** (attempt - 1));
      let delayMs = Math.floor(random() * ceiling); // full jitter
      if (error instanceof HttpError && error.retryAfterMs !== undefined) {
        delayMs = Math.max(delayMs, error.retryAfterMs);
      }
      if (now() - startedAt + delayMs > options.totalBudgetMs) throw error;

      options.onRetry?.(attempt, delayMs, error);
      await sleep(delayMs, options.signal);
    }
  }
}
```

现在订单服务使用它来发布一个事件。发布携带着一个从订单派生出来的幂等键，所以在一次模棱两可的失败之后进行的重试无法产生一个重复的事件。

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  totalCents: number;
}

function parseRetryAfter(header: string | null): number | undefined {
  if (header === null) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

export async function publishOrderPlaced(event: OrderPlaced, signal: AbortSignal): Promise<void> {
  await withRetry(
    async () => {
      const response = await fetch("https://events.internal.example.com/v1/topics/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": `order-placed-${event.orderId}`,
        },
        body: JSON.stringify(event),
        signal: AbortSignal.any([signal, AbortSignal.timeout(1_500)]),
      });
      if (!response.ok) {
        throw new HttpError(response.status, parseRetryAfter(response.headers.get("retry-after")));
      }
    },
    {
      maxAttempts: 4,
      baseDelayMs: 100,
      maxDelayMs: 2_000,
      totalBudgetMs: 5_000,
      signal,
      onRetry: (attempt, delayMs, error) =>
        console.warn(`publish retry ${attempt} in ${delayMs} ms`, { orderId: event.orderId, error }),
    },
  );
}
```

这里有几样东西在发挥真正的作用。每一次尝试都有它自己的 1.5 秒超时，并与调用者的信号结合起来，所以一次挂起的尝试无法吃掉整个预算。`totalBudgetMs` 检查会拒绝开始一次会超出预算的休眠。而 `onRetry` 会记录每一次重试，因为一个上升的重试率常常是一个依赖陷入麻烦的第一个可见症状。

## 何时使用

- 对那些记录了瞬时故障模式（故障转移、限流、滚动部署）的远程服务、数据库、队列或云 API 的调用。
- 幂等的操作，或者受到一个幂等键或一次服务器端去重检查保护的非幂等操作。
- 后台和批处理工作，在那里几秒钟的额外延迟代价很小，而一个失败的作业代价很大。
- 明确邀请进行一次重试的响应，例如带有一个 `Retry-After` 头的 `429` 或 `503`。
- 建立连接，在那里一个新的连接常常会落到一个健康的主机上。

## 何时不使用

- 不会因为重复而改变的错误：校验失败、`401`、`403`、`404`、需要一个人或一个不同请求的 `409` 冲突。
- 没有去重的非幂等操作，例如“追加一条分类账条目”或“发送一封电子邮件”，在那里一个重复比一次失败更糟糕。
- 当一个更低的层已经在进行重试时。叠加的重试会成倍增加；禁用其中一个。
- 当依赖明显在一段持续的时间内宕机时。转而让一个[断路器](../断路器/)快速失败。
- 延迟预算已经用完的交互式请求。返回一个错误，或者使用一个[回退](../回退/)。
- 作为对一个确定性缺陷或一个容量问题的修复。重试一个过载的服务只会让它更加过载。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 掩盖了否则会到达用户的瞬时故障 | 给每一个先失败后重试的请求增加了延迟 |
| 添加起来很廉价，尤其是通过一个库 | 让一个正在挣扎的依赖上的负载成倍增加 |
| 提高了后台和批处理工作的成功率 | 在非幂等的操作上有产生重复副作用的风险 |
| 可以与诸如 `Retry-After` 之类的服务器提示一起工作 | 除非对重试进行度量，否则可能会掩盖真正的问题 |
| 可以与超时、断路器和退避组合使用 | 跨层叠加的重试会呈指数级放大 |

核心矛盾在于坚持与克制之间。每一次重试都会提高这一个请求成功的机会，而每一次重试都恰好在依赖最无力吸收它的时刻增加负载。当失败是罕见的和独立的时，重试几乎是免费的，并且非常有效。当失败是相关的（一次真正的中断）时，来自成千上万个客户端的重试就会变成一场[重试风暴](../重试风暴/)。好的策略通过少量重试、快速退避、为总的重试流量设置上限，以及把持续的失败交给一个断路器来化解这一点。

## 实现要点

- **使用一个重试预算。** 除了每个请求的尝试次数限制之外，还要把重试限制为总流量的一个比例（例如，重试最多只能让请求量增加 10%）。有些服务网格以及 Amazon Web Services（AWS）的软件开发工具包（SDK）为此使用了一个令牌桶，所以当大多数调用失败时，重试会自动停止。
- **在一层进行重试。** 在一条服务链中，在边缘处或在依赖客户端处进行重试，而不是在两处都重试。用[截止时间传播](../截止时间传播/)把剩余的截止时间向下传递，使内部的层不会越过它进行重试。
- **先让操作变得幂等。** 没有幂等性的重试就是一个重复副作用的生成器。在第一次尝试之前生成一次键，并在每一次尝试中重用它。
- **区分读取和写入上的超时。** 一次超时的读取总是可以安全地重试。一次超时的写入只有在有去重的情况下才是安全的。
- **不要在一个你即将回滚的事务之内进行重试。** 重试整个工作单元，而不是它中间的一条语句。
- **记录并统计重试。** 为每一个尝试序号输出一个指标。一个健康的系统几乎所有的成功都发生在第 1 次尝试上。
- **用故障注入进行测试。** 在测试中注入 `503`、连接重置和缓慢的响应，并使用一个可注入的时钟和随机源，使测试可以即时地、确定性地运行。
- **变体：对冲。** 不是等待一次失败，而是由[对冲请求](../对冲请求/)在一段短暂的延迟之后发送第二个副本，并采用最先到达的那个答案。这用额外的负载换取了更低的尾部延迟。

## 已知应用

- AWS SDK 实现了标准和自适应两种重试模式，带有指数退避、抖动以及一个客户端的重试配额。
- Google Cloud 客户端库针对 Cloud Storage 和其他服务遵循一个有文档记录的重试策略。
- Polly（.NET）和 Resilience4j（Java）提供了可配置的重试策略。
- gRPC 支持在服务配置中声明的重试策略，并带有用于限制负载的重试限流。
- 诸如 Istio 和 Linkerd 之类的服务网格在代理处重试失败的请求，其中 Linkerd 使用了重试预算。

## 相关模式

- [带抖动的指数退避](../带抖动的指数退避/)：大多数重试策略都应当使用的延迟时间表。
- [超时](../超时/)：为每一次尝试设定边界，使重试得以发生。
- [断路器](../断路器/)：当一个故障是持续的而不是瞬时的时，停止重试。
- [幂等键](../幂等键/)：让非幂等的操作可以安全地被重复。
- [重试风暴](../重试风暴/)：不受控制的重试所产生的反模式。
- [对冲请求](../对冲请求/)：一个主动的近亲，在第一次尝试失败之前就发送一个副本。
- [回退](../回退/)：当重试用尽时要做的事情。
- [截止时间传播](../截止时间传播/)：让重试保持在调用者的总体时间预算之内。

## 参考文献与延伸阅读

- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Microsoft，“Retry pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Microsoft，“Transient fault handling”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/transient-faults>
- Microsoft，“Retry Storm antipattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/retry-storm/>
- Marc Brooker，“Timeouts, retries, and backoff with jitter”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 22 章“Addressing Cascading Failures”。<https://sre.google/sre-book/addressing-cascading-failures/>
- AWS，“Retry behavior”，AWS SDKs and Tools Reference Guide。<https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html>
- gRPC，“Retry”指南。<https://grpc.io/docs/guides/retry/>
- Polly 文档，“Retry resilience strategy”。<https://www.pollydocs.org/strategies/retry.html>
- Brandur Leach，“Designing robust and predictable APIs with idempotency”，Stripe 博客，2017 年。<https://stripe.com/blog/idempotency>
