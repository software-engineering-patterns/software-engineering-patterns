---
title: 截止时间传播
slug: 截止时间传播
category: resilience
kind: pattern
summary: 在一个请求进入系统的地方设定一个截止时间，并随每一次下游调用传递剩余的时间，使没有任何服务会继续为一个没有人在等待的答案工作。
aliases:
  - 截止时间传递
  - 超时传播
  - 时间预算传播
  - Deadline Passing
  - Timeout Propagation
  - Time Budget Propagation
tags:
  - timeouts
  - distributed-systems
  - microservices
  - cancellation
related:
  - 超时
  - 重试
  - 对冲请求
  - 断路器
  - 减载
  - 快速失败
  - 结构化并发
---
# 截止时间传播

## 概要

截止时间传播在系统的边缘为一个请求设定一个单一的截止时间，并把它剩下的部分传递给这个请求所接触的每一个服务。每一跳只给它的下游调用剩余的时间，在开始昂贵的工作之前检查截止时间，并在它到期时停止。那些已经无法到达一个正在等待的客户端的工作会被取消，而不是被完成。

## 别名

截止时间传递（Deadline Passing）、超时传播（Timeout Propagation）和时间预算传播（Time Budget Propagation）。在 gRPC 中，它被简单地称为“截止时间”（deadlines），而 Go 标准库用 `context.WithDeadline` 实现了它。

## 意图

给每一个请求一个在它所访问的所有服务之间共享的单一时间预算，使下游的工作在原始调用者放弃之后立即停止，并使没有任何一跳等待的时间超过整个请求实际拥有的时间。

## 问题

一个移动应用以一个 2 秒的超时调用结账 API。结账以它自己的 5 秒超时调用库存，而库存以一个 10 秒的查询超时调用仓库数据库。每一个数字在选择它的团队看来都是合理的。

现在数据库变慢了。在 2 秒的时候，应用放弃了，并显示“出了点问题，请重试。”然而，结账仍然在等待库存，而库存仍然在等待数据库。查询在 7 秒时完成了，库存在 7.1 秒时返回，结账在 7.2 秒时计算出一个总额，并把响应写入一个五秒钟之前就已经关闭了的套接字。所有这些工作都是浪费。

更糟糕的是，用户点击了“重试”。现在有两个结账请求在进行中，然后是三个。每一个被放弃的请求都在继续持有一个数据库连接、一个线程和内存，而这恰恰是在数据库正在挣扎的时候。相互独立的超时保证了系统会继续为已经离开的客户端做工作，而这是一个引发[级联故障](https://en.wikipedia.org/wiki/Cascading_failure)的可靠配方。

还有第二个更微妙的问题。即使没有任何东西变慢，结账也无法告诉库存它有多少时间。库存可能会以一个全新的 5 秒超时开始一次重试，而原来的 2 秒只剩下 300 毫秒了。这次重试不可能有帮助，但它仍然要付出代价。

## 背景与制约因素

- **每一跳只知道它自己的超时。** 没有额外的信息，一个服务无法判断它的调用者会等待 50 毫秒还是 50 秒。
- **被放弃的工作是昂贵的。** 调用者已经离开的请求仍然在消耗连接、CPU、锁和队列槽位。
- **重试需要一个预算。** 只有当还有时间让一次重试成功时，这次重试才值得进行。
- **时钟会不一致。** 机器的时钟会漂移，并且可能相差好几秒，所以在主机之间发送一个绝对的时间戳是有风险的。
- **网络和排队需要时间。** 在传输中或者在一个服务器的队列中等待所花的时间都会计入预算，尽管接收方的代码永远看不到它。
- **有些工作应当比请求存活得更久。** 审计日志或者一次为了一致性而必须完成的写入，可能会有意地在调用者的截止时间之后继续运行。

## 解决方案

在边缘处一次性地决定截止时间，作为一个绝对的时间点：“这个请求必须在 12:00:01.500 之前得到应答”。在请求的整个执行过程中携带着它，通常是放在一个上下文对象中。每当服务进行一次下游调用时，它会随请求一起发送剩余的时间，减去为它自己的后续处理保留的一小部分。接收方的服务会把那个剩余的时间按照它自己的时钟转换回一个绝对的截止时间，然后这个过程重复下去。

在每一跳，服务还会：

- **在开始工作之前进行检查。** 如果截止时间已经过去了，或者剩下的时间太少、工作已经不会有用了，它就会立即以一个“超过截止时间”的错误拒绝请求。
- **在到期时取消。** 当截止时间过去时，未完成的下游调用和查询会被取消，而不仅仅是被忽略。
- **把截止时间用作它自己的超时的上限。** 一个本地的[超时](../超时/)可以比剩余的截止时间更短，但永远不能更长。

参与者有：

- **边缘**：API 网关或第一个服务，它根据客户端的超时或者一个每端点的默认值选择总体的截止时间。
- **截止时间**：一个绝对的到期时间，保存在一个请求范围的上下文中。
- **传播载体**：跨网络携带剩余时间的头或元数据字段，例如 gRPC 的 `grpc-timeout`。
- **下游客户端**：包装外发调用，从截止时间派生出每一次调用的超时，并附加载体。
- **取消信号**：在截止时间过去时中断进行中的工作的机制。

发送一个相对的时长（剩余的毫秒数）而不是一个绝对的时间戳，可以避免机器之间的时钟偏差。每一跳都会损失一点精度，因为网络时间没有被减去，所以截止时间会随着每一跳略微向后漂移，而这偏向于不过早地切断工作的那一侧。

Google 的 SRE 书直白地给出了这个算术：如果服务器 A 选择了一个 30 秒的截止时间，并在调用服务器 B 之前花了 7 秒，那么对 B 的调用就得到一个 23 秒的截止时间，依此类推，沿着调用树往下走。

## 结构

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant GW as API gateway
    participant CO as Checkout
    participant INV as Inventory
    participant DB as Database
    App->>GW: POST /checkout (client timeout 2 s)
    Note over GW: deadline = now + 1900 ms
    GW->>CO: x-deadline-ms: 1880
    Note over CO: 200 ms of local work
    CO->>INV: x-deadline-ms: 1630 (keeps 50 ms reserve)
    INV->>DB: query with statement timeout 1600 ms
    Note over DB: slow; deadline passes
    INV--xDB: cancel query
    INV-->>CO: 504 deadline exceeded
    CO-->>GW: 504 deadline exceeded
    GW-->>App: 504 within 2 s
```

网关把客户端的 2 秒超时转换为一个绝对的截止时间，并为它自己的开销保留 100 毫秒。每一跳都把剩余的时间减去它自己的保留量后发送给下一跳。当数据库太慢时，库存会在它的截止时间过去的那一刻取消查询，而错误会迅速地传回上游。在应用放弃之后，没有任何东西会继续运行。

## 示例

这段 TypeScript 代码为使用 HTTP 通信的 Node.js 服务实现了截止时间。截止时间存放在 `AsyncLocalStorage` 中，所以任何在一个请求之内运行的代码都可以找到它，而无需在每一个函数之间传递一个参数。

```typescript
import { AsyncLocalStorage } from "node:async_hooks";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export const DEADLINE_HEADER = "x-deadline-ms";

export class DeadlineExceededError extends Error {
  constructor(public readonly stage: string) {
    super(`deadline exceeded before ${stage}`);
    this.name = "DeadlineExceededError";
  }
}

export class Deadline {
  private constructor(public readonly expiresAt: number) {}

  static after(ms: number): Deadline {
    return new Deadline(performance.now() + ms);
  }

  /** Parse a relative budget from a header, clamped to this service's own limit. */
  static fromHeader(value: string | undefined, defaultMs: number, maxMs: number): Deadline {
    const parsed = value === undefined ? Number.NaN : Number.parseInt(value, 10);
    const ms = Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, maxMs) : defaultMs;
    return Deadline.after(ms);
  }

  remainingMs(): number {
    return Math.max(0, this.expiresAt - performance.now());
  }

  /** A tighter deadline for a downstream call, keeping a reserve for our own work afterward. */
  child(reserveMs: number, capMs = Number.POSITIVE_INFINITY): Deadline {
    return Deadline.after(Math.min(capMs, Math.max(0, this.remainingMs() - reserveMs)));
  }

  ensure(minUsefulMs: number, stage: string): void {
    if (this.remainingMs() < minUsefulMs) throw new DeadlineExceededError(stage);
  }

  signal(): AbortSignal {
    return AbortSignal.timeout(Math.ceil(this.remainingMs()));
  }

  toHeader(): string {
    return String(Math.floor(this.remainingMs()));
  }
}

const requestDeadline = new AsyncLocalStorage<Deadline>();

export function currentDeadline(): Deadline {
  return requestDeadline.getStore() ?? Deadline.after(5_000); // background work gets a default
}

export async function callService<T>(
  url: string,
  init: RequestInit & { reserveMs?: number; perCallCapMs?: number; minUsefulMs?: number } = {},
): Promise<T> {
  const { reserveMs = 20, perCallCapMs, minUsefulMs = 10, ...requestInit } = init;
  const deadline = currentDeadline().child(reserveMs, perCallCapMs);
  deadline.ensure(minUsefulMs, `call to ${new URL(url).host}`);

  const headers = new Headers(requestInit.headers);
  headers.set(DEADLINE_HEADER, deadline.toHeader());

  const response = await fetch(url, { ...requestInit, headers, signal: deadline.signal() });
  if (response.status === 504) throw new DeadlineExceededError(`response from ${url}`);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return (await response.json()) as T;
}

export function withDeadline(
  handler: (req: IncomingMessage, res: ServerResponse) => Promise<void>,
  options: { defaultMs: number; maxMs: number },
) {
  return (req: IncomingMessage, res: ServerResponse) => {
    const header = req.headers[DEADLINE_HEADER];
    const deadline = Deadline.fromHeader(
      Array.isArray(header) ? header[0] : header,
      options.defaultMs,
      options.maxMs,
    );

    requestDeadline.run(deadline, async () => {
      try {
        deadline.ensure(1, "handler start"); // reject work that expired in a queue
        await handler(req, res);
      } catch (error) {
        const expired =
          error instanceof DeadlineExceededError ||
          (error instanceof DOMException && error.name === "TimeoutError");
        if (!res.headersSent) {
          res.writeHead(expired ? 504 : 500, { "content-type": "application/json" });
        }
        res.end(JSON.stringify({ error: expired ? "deadline_exceeded" : "internal" }));
      }
    });
  };
}
```

这里是一个基于这些辅助函数构建的结账服务。它在每一个阶段之前检查截止时间，并为可选的推荐调用设定上限，使一个缓慢的推荐器无法吃掉库存和定价所需要的预算。

```typescript
interface Reservation { reservationId: string }
interface Quote { totalCents: number; currency: string }
interface Recommendation { sku: string }

const checkout = withDeadline(
  async (req, res) => {
    const cart = (await readJson(req)) as { cartId: string; items: { sku: string; qty: number }[] };

    const [reservation, quote] = await Promise.all([
      callService<Reservation>("http://inventory.internal/v1/reservations", {
        method: "POST",
        body: JSON.stringify(cart.items),
        headers: { "content-type": "application/json", "idempotency-key": cart.cartId },
      }),
      callService<Quote>(`http://pricing.internal/v1/quotes/${cart.cartId}`),
    ]);

    // Optional: at most 150 ms, and skipped entirely if time is short.
    let recommendations: Recommendation[] = [];
    if (currentDeadline().remainingMs() > 300) {
      recommendations = await callService<Recommendation[]>(
        `http://recommender.internal/v1/for-cart/${cart.cartId}`,
        { perCallCapMs: 150 },
      ).catch(() => []);
    }

    currentDeadline().ensure(5, "writing response");
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ reservation, quote, recommendations }));
  },
  { defaultMs: 2_000, maxMs: 10_000 },
);

createServer(checkout).listen(8080);

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
```

注意其中的设计选择。服务把传入的预算钳制到 `maxMs`，所以一个调用者无法要求它把资源持有一个小时。每一次外发调用都保留 20 毫秒，使结账仍然可以组装并发送一个错误或响应。`AbortSignal.timeout` 会在截止时间到达时取消 `fetch`，这会关闭连接，并告诉下游服务（如果它在监视断开的话）它的工作已经不再被需要了。

## 何时使用

- 横跨好几个服务的请求树，在那里一个用户或上游调用者有一个硬性的时间限制。
- 被放弃的工作已经造成或可能造成过载的系统，尤其是当用户会重试时。
- 在内部对请求进行排队的服务；一个截止时间让它们可以丢弃陈旧的工作，而不是延迟地提供服务。
- 已经支持截止时间的 RPC 框架，例如 gRPC，在那里启用传播主要是一件配置的事情。
- 任何你进行重试或对冲的地方，因为那些决策需要知道还剩下多少时间。

## 何时不使用

- 没有正在等待的调用者的异步作业，例如夜间批处理或队列消费者。一个普通的每任务超时更合适。
- 不管调用者如何都必须完成的工作，例如提交一笔已经被授权的支付。有意地把它从请求的截止时间中分离出来，并记录原因。
- 对忽略你的头的第三方的调用。你仍然可以从截止时间派生出你自己的客户端超时，但远程一方不会停止工作。
- 一个没有下游调用的单一进程，在那里一个普通的超时已经覆盖了一切。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一旦调用者放弃就停止被浪费的工作 | 每一个服务、客户端库和队列都必须参与其中 |
| 让重试和对冲保持在一个现实的预算之内 | 太紧的截止时间会在栈的深处导致虚假的失败 |
| 当时间已经很短时快速失败，释放资源 | 调试“超过截止时间”需要追踪，才能找出是哪一跳花掉了时间 |
| 消除了跨团队协调超时的需要 | 不可信的调用者可以发送巨大的预算，除非你对它进行钳制 |
| 给队列一个丢弃陈旧请求的清晰规则 | 网络和排队的延迟没有被减去，所以预算会向后漂移 |

核心矛盾在于完成工作与浪费工作之间。一个被传播的截止时间是一个契约，它说的是：“在时间 T 之后，没有人会使用这个答案。”严格地遵守它会在一次事故期间释放资源，但这也意味着一些本可能勉强通过的请求会在最后一跳失败。根据真实的客户端行为（应用实际使用的是什么超时？）选择边缘的截止时间，在每一跳保留少量的余量，并追踪预算花在了哪里，使你可以区分一个缓慢的服务与一个吝啬的预算。

## 实现要点

- **传播剩余的时间，而不是时间戳。** 相对的时长可以避免主机之间的时钟偏差。gRPC 用 `grpc-timeout` 头做到了这一点，它编码了一个值和一个单位。
- **对你收到的东西进行钳制。** 把传入的预算当作一个来自不可信来源的上限，并把它限制在你自己的最大值之内。
- **在队列出口处进行检查。** 一个在一个工作队列中等待了 3 秒、而截止时间只有 2 秒的请求，应当在出队时被丢弃，而不是被处理。这是一种廉价而有效的[减载](../减载/)形式。
- **把剩余的预算交给重试。** 当下一次尝试无法在截止时间之前完成时，一个[重试](../重试/)循环应当停止。对冲也是一样：参见[对冲请求](../对冲请求/)。
- **把取消一路向下传递。** 在 Node.js 中，把信号传递给 `fetch` 以及接受它的数据库驱动程序。在 Go 中，把 `context.Context` 传递给每一次调用。一个没有人检查的截止时间只是装饰品。
- **区分截止时间错误与失败。** 来自一次下游调用的“超过截止时间”通常意味着调用者的时间用完了，而不是依赖坏掉了。考虑不把它计入一个[断路器](../断路器/)的失败率，或者单独对它进行计数。
- **有意地进行分离。** 对于必须比请求存活得更久的工作，用一个全新的截止时间启动它，并让这一点在代码中可见，而不是一个意外。
- **把它与结构化并发联系起来。** 截止时间和取消是[结构化并发](../结构化并发/)的天然伙伴，在其中子任务无法比启动它们的作用域存活得更久。
- **用一个极小的预算进行测试。** 发送带有 `x-deadline-ms: 5` 的请求，并验证每一个服务都会迅速地拒绝或取消，并且在截止时间之后没有任何东西写入数据库。

## 已知应用

- gRPC 让客户端可以设定一个截止时间，在 `grpc-timeout` 头中发送剩余的时间，并且在诸如 Go 和 Java 之类的语言中，当服务器把传入的上下文传递给外发调用时，它会自动地进行传播。
- Go 的 `context` 包在调用链中携带截止时间和取消；标准的 `net/http` 和 `database/sql` 包会遵守它们。
- Google 的 SRE 书把截止时间传播描述为在 Google 的 RPC 系统中避免级联故障的标准做法。
- Twitter 的 RPC 系统 Finagle 在它的请求上下文中跨服务传播截止时间。
- Envoy 和其他代理可以读取和调整超时头，例如 Envoy 的 `x-envoy-expected-rq-timeout-ms`，它告诉上游服务调用者会等待多久。

## 相关模式

- [超时](../超时/)：在本地限制一次调用；截止时间传播则在整个请求树之间协调超时。
- [重试](../重试/)：只应当在被传播的截止时间还留有空间进行另一次尝试时运行。
- [对冲请求](../对冲请求/)：需要剩余的预算来决定一次对冲是否仍然能够有帮助。
- [快速失败](../快速失败/)：在开始工作之前检查截止时间是快速失败的一种直接应用。
- [减载](../减载/)：丢弃那些在排队时截止时间已经过去的请求，是一种廉价的减载形式。
- [断路器](../断路器/)：应当以不同于依赖失败的方式对待由调用者导致的截止时间到期。
- [结构化并发](../结构化并发/)：以截止时间限定时间的同样方式，限定子任务及其取消的范围。

## 参考文献与延伸阅读

- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 22 章“Addressing Cascading Failures”，关于截止时间和截止时间传播的各节。<https://sre.google/sre-book/addressing-cascading-failures/>
- gRPC，“Deadlines”指南。<https://grpc.io/docs/guides/deadlines/>
- Gráinne Sheerin，“gRPC and Deadlines”，gRPC 博客，2018 年。<https://grpc.io/blog/deadlines/>
- gRPC，“gRPC over HTTP2”协议规范，其中定义了 `grpc-timeout` 头。<https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md>
- Sameer Ajmani，“Go Concurrency Patterns: Context”，The Go Blog，2014 年。<https://go.dev/blog/context>
- Go 标准库，`context` 包。<https://pkg.go.dev/context>
- MDN Web 文档，“AbortSignal: timeout() static method”。<https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static>
- Marc Brooker，“Timeouts, retries, and backoff with jitter”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年，关于超时和集成点。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
