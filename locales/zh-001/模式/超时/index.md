---
title: 超时
slug: 超时
category: resilience
kind: pattern
summary: 为任何调用等待一个响应的时长设定一个上限，并把时间耗尽当作一种普通的、可处理的失败。
aliases:
  - 时间限制
  - 时间限制器
  - Time limit
  - Time limiter
tags:
  - fault-tolerance
  - distributed-systems
  - latency
  - stability
related:
  - 截止时间传播
  - 重试
  - 断路器
  - 舱壁
  - 回退
  - 对冲请求
  - 快速失败
---
# 超时

## 概要

超时限制了一个调用者等待一个操作完成的时长。当超过这个限制时，调用者停止等待，释放它所持有的东西，并把结果当作一次失败来处理。超时是分布式系统中最基本的稳定性机制，因为没有它们，一个单一的挂起的依赖就可能永远占用调用者中的每一个线程、连接和请求。

## 别名

时间限制（Time limit）、时间限制器（time limiter，Resilience4j 的名称）。当限制被表达为一个绝对的时间点、并在服务之间传递时，它通常被称为截止时间（deadline）；参见[截止时间传播](../截止时间传播/)。

## 意图

保证没有任何调用者会无限期地等待一个远程资源，使缓慢的或无响应的依赖只消耗有限的资源，并产生系统其余部分可以作出反应的显式失败。

## 问题

你的库存服务为店面回答“这件商品有多少件可用？”。为了做到这一点，它查询它自己的数据库，并调用一个仓库服务。一天夜里，一次网络变更让仓库服务虽然可以访问、却变成了一个黑洞：TCP 连接打开了，请求被发送了，而响应永远不会回来。没有错误，没有重置，只有沉默。

库存服务中的 HTTP 客户端没有配置请求超时。现在每一个店面请求都在等待一个永远不会返回数据的套接字。默认的操作系统 TCP 设置可能会让这种等待持续许多分钟。在一分钟之内，客户端连接池中的每一个连接都被卡住了。新的请求排队等待一个连接。店面自己对库存的调用在它们后面堆积起来，店面的工作者被占满，而首页停止加载。仓库服务只是一个页面的一个次要功能，而它拖垮了整个网站。

根本原因并不是网络变更。而是链条中没有任何东西愿意停止等待。Michael Nygard 的 *Release It!* 把集成点单独列为系统的头号杀手，而一个没有超时的调用就是一个毫无防御的集成点。

## 背景与制约因素

- **远程调用可能会挂起。** 丢失的数据包、不发送重置的死亡主机、卡住的垃圾回收、死锁的服务器以及满了的队列，在调用者看来都是沉默。
- **等待会占用资源。** 每一次待处理的调用都会持有一个套接字、一个池槽位、内存，并且常常在另一端还有一个用户。
- **默认值是危险的。** 许多客户端在发布时没有超时，或者带有非常长的超时，而不同的层（连接、读取、总请求）的默认值各不相同。
- **太短也是一种失败。** 一个低于依赖正常尾部延迟的超时，会把健康但缓慢的响应变成错误，并招致增加负载的重试。
- **超时并不会撤销工作。** 服务器可能会在调用者放弃之后完成这个操作，所以一次超时的写入有着一个未知的结果。
- **嵌套的调用共享同一个时钟。** 一个有着 2 秒预算、扇出到三个服务的用户请求，无法给每一个服务 2 秒。

## 解决方案

给每一个跨越进程边界的调用一个显式的时间限制，并让到期成为一个调用者审慎处理的错误。

1. **根据数据设定限制。** 把它建立在依赖被观察到的延迟分布之上，通常略高于成功调用的一个高百分位（例如第 99 或第 99.9 百分位），并低于调用者自己的预算。
2. **覆盖每一个阶段。** 为连接建立、完整的请求（包括读取主体）以及从池中获取设定边界。仅仅一个读取超时并不能阻止一个每隔几秒钟才慢慢地传送一个字节的服务器。
3. **取消，而不仅仅是放弃。** 当超过限制时，中止底层的 I/O，使套接字和内存被释放，并把取消传播给代表调用者启动的工作。
4. **显式地处理超时。** 针对每一次调用决定是重试（只有当它是幂等的时）、回退，还是以一个清晰的错误让请求失败。
5. **跨层进行预算。** 内层的超时必须比外层的更短，并且理想情况下应当从整个请求的剩余时间中派生出来。

参与者有：

- **调用者**：启动操作，并拥有时间预算。
- **计时器**：在预算用完时触发。
- **取消信号**：把“现在停止”传递给 I/O 层以及任何嵌套的工作（在 TypeScript 中，是一个 `AbortSignal`）。
- **操作**：远程调用，它必须遵守信号。
- **超时处理器**：把到期映射为一次重试、一个[回退](../回退/)或一个错误。

## 结构

```mermaid
sequenceDiagram
    participant C as Caller
    participant T as Timer
    participant S as Remote service
    C->>T: start (limit 800 ms)
    C->>S: request (with cancellation signal)
    Note over S: no response
    T-->>C: limit reached
    C->>S: abort (close socket)
    C->>C: handle TimeoutError: fallback, retry, or fail
```

调用者在请求旁边启动一个计时器，并把计时器连接到一个取消信号上。如果响应先到达，计时器会被清除。如果计时器先触发，信号会中止请求，连接会被释放，而调用者会收到一个特有的超时错误，它可以把这个错误与一个服务器错误区分开来。

## 示例

下面的库存服务设定了一个总体的请求预算，从剩余的预算中派生出每一次调用的超时，并在仓库服务太慢时回退到一个缓存的估计值。它使用了 `AbortSignal.timeout` 和 `AbortSignal.any`，它们在现代浏览器以及 Node.js 20 及更高版本中都是可用的。

```typescript
export class TimeoutError extends Error {
  constructor(public readonly operation: string, public readonly limitMs: number) {
    super(`${operation} timed out after ${limitMs} ms`);
    this.name = "TimeoutError";
  }
}

/** A request-scoped time budget that nested calls draw from. */
export class Deadline {
  private readonly expiresAt: number;

  constructor(budgetMs: number, private readonly now: () => number = Date.now) {
    this.expiresAt = now() + budgetMs;
  }

  remainingMs(): number {
    return Math.max(0, this.expiresAt - this.now());
  }

  /** The smaller of a per-call limit and what is left of the overall budget. */
  limitFor(perCallMs: number): number {
    return Math.min(perCallMs, this.remainingMs());
  }
}

export async function withTimeout<T>(
  operation: string,
  limitMs: number,
  run: (signal: AbortSignal) => Promise<T>,
  parent?: AbortSignal,
): Promise<T> {
  if (limitMs <= 0) throw new TimeoutError(operation, 0);
  const timer = AbortSignal.timeout(limitMs);
  const signal = parent ? AbortSignal.any([parent, timer]) : timer;
  try {
    return await run(signal);
  } catch (error) {
    if (timer.aborted) throw new TimeoutError(operation, limitMs);
    throw error;
  }
}
```

在可用性端点中的用法：

```typescript
interface Availability {
  sku: string;
  available: number;
  source: "live" | "cached";
}

declare const db: {
  query<R>(sql: string, params: unknown[], options: { signal: AbortSignal }): Promise<R[]>;
};
declare const availabilityCache: {
  get(sku: string): number | undefined;
  set(sku: string, value: number): void;
};

async function fetchWarehouseStock(sku: string, signal: AbortSignal): Promise<number> {
  const response = await fetch(`https://warehouse.internal.example.com/v1/stock/${encodeURIComponent(sku)}`, {
    signal,
  });
  if (!response.ok) throw new Error(`warehouse returned HTTP ${response.status}`);
  const body = (await response.json()) as { onHand: number };
  return body.onHand;
}

export async function getAvailability(sku: string, requestSignal: AbortSignal): Promise<Availability> {
  const deadline = new Deadline(1_000); // the storefront expects an answer within 1 s

  const [{ reserved }] = await withTimeout(
    "reservations query",
    deadline.limitFor(300),
    (signal) =>
      db.query<{ reserved: number }>(
        "SELECT coalesce(sum(quantity), 0) AS reserved FROM reservations WHERE sku = $1",
        [sku],
        { signal },
      ),
    requestSignal,
  );

  try {
    const onHand = await withTimeout(
      "warehouse stock",
      deadline.limitFor(600),
      (signal) => fetchWarehouseStock(sku, signal),
      requestSignal,
    );
    availabilityCache.set(sku, onHand);
    return { sku, available: Math.max(0, onHand - reserved), source: "live" };
  } catch (error) {
    const cached = availabilityCache.get(sku);
    if (error instanceof TimeoutError && cached !== undefined) {
      console.warn(error.message, { sku });
      return { sku, available: Math.max(0, cached - reserved), source: "cached" };
    }
    throw error;
  }
}
```

有三个细节很重要。每一次调用的限制（300 毫秒和 600 毫秒）来自每一个依赖的延迟概况，但当总体预算即将用完时，`limitFor` 会缩小它们，所以端点永远不会超出它 1 秒的承诺。超时会中止实际的 `fetch` 和查询，而不仅仅是忽略它们的结果，所以套接字会被释放。而 `TimeoutError` 是一个特有的类型，所以回退只适用于缓慢，而不适用于比如说一个针对未知商品的 `404`。

## 何时使用

- 每一次网络调用：HTTP、gRPC、数据库查询、缓存查找、消息代理发布、DNS 查找。
- 获取稀缺的共享资源：从连接池中借出连接、锁、信号量。
- 等待有着已知延迟承诺的面向用户的操作，例如一次页面渲染或一个 API 服务水平目标。
- 扇出请求，在那里一个缓慢的分支否则会拖住整个响应。
- 调用第三方的后台作业，使一个挂起的供应商不会永远冻结一个工作者。

## 何时不使用

- 无法被中断的纯粹 CPU 密集型的进程内工作。一个计时器无法停止同一个线程上的一个紧密循环；把工作移到一个工作者中并转而终止它，或者限制输入的大小。
- 持续时间理所当然地没有上限、更适合用进度来表达的操作，例如一次大文件上传。使用一个空闲超时（N 秒内没有字节），而不是一个总的限制。
- 作为一种取消非幂等的写入并假定它们没有发生的方式。一次超时并不会告诉你服务器是否完成了；进行对账，或者使用一个[幂等键](../幂等键/)。
- 到处复制同一个常量。一个单一的全局“30 秒”是一个没有任何人选择过的策略；为每一个依赖设定限制。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 限制了任何缓慢的依赖可以占用的资源 | 太短的限制会让健康的请求失败，并抬高错误率 |
| 把无声的挂起变成显式的、可观察的错误 | 一次超时的写入的结果是未知的 |
| 让你对自己的调用者作出的延迟承诺可以被强制执行 | 需要针对每一个依赖进行调优，而它会随着系统的变化而漂移 |
| 为断路器和重试提供一个它们可以据以行动的信号 | 被放弃的工作可能会继续在服务器上运行，并浪费容量 |
| 用现代的取消原语实现起来很廉价 | 没有协调的嵌套超时会相互矛盾 |

核心矛盾在于给一个缓慢但健康的依赖足够的时间，与保护你自己免受一个永远不会应答的依赖的影响之间。把限制设得太高，一次挂起仍然会耗尽你的资源，只是更慢一些。把它设得太低，你就会把普通的尾部延迟变成错误，而这些错误随后又会触发增加负载的重试。出路在于度量：了解每一个依赖的延迟百分位，把限制设定在刚好高于你愿意等待的尾部，并确保嵌套限制的总和能装进最外层的预算之中。

## 实现要点

- **检查默认值。** 审计每一个客户端库。有些根本没有总的请求超时；另一些只限制了连接建立。例如，Node.js 的 `fetch` 实现只在等待头和主体时限制不活动的时间（默认是几分钟），并且除非你传入一个信号，否则没有总的请求限制。
- **也要限制主体。** 一个覆盖了头但没有覆盖主体流式传输的超时，会让一个缓慢的服务器无限期地慢慢传送数据。
- **超时加上重试需要一个预算。** 三次尝试，每一次都带有一个 2 秒的超时，在退避之前最坏情况就是 6 秒。确保这能符合调用者的限制，或者让[截止时间传播](../截止时间传播/)缩短之后的尝试。
- **把超时放在断路器之内。** 一个[断路器](../断路器/)只有在一个超时转换了缓慢的调用时，才会把它们看作失败。
- **与一个舱壁搭配使用。** 超时限制了每一次调用持有一个资源多长时间；一个[舱壁](../舱壁/)限制了同时有多少次调用持有一个资源。你两者都需要，因为一个高的请求速率乘以一个适度的超时仍然可能填满一个池（这就是[利特尔法则](https://en.wikipedia.org/wiki/Little%27s_law)：并发数等于到达速率乘以在系统中的时间）。
- **也要设定服务器端的限制。** 数据库语句超时和服务器请求超时会阻止被放弃的工作在客户端放弃之后继续运行。
- **为尾部延迟考虑对冲。** 如果一小部分请求非常慢，[对冲请求](../对冲请求/)可以胜过一次超时之后再加一次重试。
- **用延迟注入进行测试。** 在预发布环境中添加人为的延迟和黑洞连接，并断言调用者会在它的预算之内失败。

## 已知应用

- gRPC 要求客户端以截止时间来思考；一个没有截止时间的调用会无限期地等待，而 gRPC 的文档建议总是设定一个。
- Resilience4j 的 TimeLimiter 和 Polly 的超时策略在 Java 和 .NET 中用时间限制包装调用。
- PostgreSQL 的 `statement_timeout` 和 `lock_timeout` 设置会中止运行太久的查询和锁等待。
- Envoy 和其他代理应用每条路由的请求超时和空闲超时。
- Netflix Hystrix 默认用一个超时包装每一个依赖调用。

## 相关模式

- [截止时间传播](../截止时间传播/)：把剩余的时间预算传递给下游服务，使嵌套的超时保持一致。
- [重试](../重试/)：常常是一个幂等调用超时之后的下一步。
- [断路器](../断路器/)：把超时算作失败，并停止调用一个不断超时的依赖。
- [舱壁](../舱壁/)：在超时限制时长的地方限制并发数。
- [回退](../回退/)：当时间耗尽时要返回的东西。
- [对冲请求](../对冲请求/)：无需等待一次超时就能降低尾部延迟。
- [快速失败](../快速失败/)：尽早报告失败而不是挂起的更广泛的原则。

## 参考文献与延伸阅读

- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。超时是它的核心稳定性模式之一。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Marc Brooker，“Timeouts, retries, and backoff with jitter”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- gRPC，“gRPC and Deadlines”，gRPC 博客。<https://grpc.io/blog/deadlines/>
- Jeffrey Dean 和 Luiz André Barroso，“The Tail at Scale”，*Communications of the ACM* 56(2)，2013 年。<https://doi.org/10.1145/2408776.2408794>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 22 章“Addressing Cascading Failures”。<https://sre.google/sre-book/addressing-cascading-failures/>
- MDN Web 文档，“AbortSignal: timeout() static method”。<https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static>
- Polly 文档，“Timeout resilience strategy”。<https://www.pollydocs.org/strategies/timeout.html>
- Resilience4j 文档，“TimeLimiter”。<https://resilience4j.readme.io/docs/timeout>
- PostgreSQL 文档，“Client Connection Defaults”（`statement_timeout`、`lock_timeout`）。<https://www.postgresql.org/docs/current/runtime-config-client.html>
- Wikipedia，“Timeout (computing)”。<https://en.wikipedia.org/wiki/Timeout_(computing)>
