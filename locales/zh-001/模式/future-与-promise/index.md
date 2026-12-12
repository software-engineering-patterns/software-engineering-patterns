---
title: Future 与 Promise
slug: future-与-promise
category: concurrency
kind: pattern
summary: 把一个尚不存在的结果表示为一个普通的值，你可以传递它、组合它并等待它，而由一个单独的写入方恰好一次地填入它。
aliases:
  - Future
  - Promise
  - Deferred
  - Task
  - Eventual
tags:
  - asynchrony
  - async-await
  - composition
  - non-blocking
related:
  - 回调地狱
  - 异步完成令牌
  - 异步请求-应答
  - 事件循环
  - 结构化并发
  - 主动对象
  - 请求合并
  - 单子
---
# Future 与 Promise

## 概要

一个 future 是一个占位符，代表某个并发计算稍后将会产生的一个值；一个 promise 是可写的那一方，它恰好一次地交付那个值或者一个错误。因为占位符是一个普通的值，所以你可以在结果存在之前就返回它、存储它、把它交给其他代码，并把它与其他占位符组合起来。在 TypeScript 中，`Promise<T>` 同时扮演这两个角色，而 [async/await](https://en.wikipedia.org/wiki/Async/await) 是构建在它之上的语法。

## 别名

Future、Promise、Deferred（jQuery、Twisted）、Task（.NET）、`CompletableFuture`（Java），以及“eventual”（E 语言）。这些词的用法并不一致。在 Java、C++ 和 Scala 中，*future* 是读取方，而 *promise* 是写入方。在 JavaScript 中，一个叫作 `Promise` 的单一对象是读取方，而交给它的执行器的 `resolve` 和 `reject` 函数是写入方。

## 意图

把启动一个计算与使用它的结果分离开来，使调用方可以继续工作、并行地启动其他操作，并在不嵌套回调、也不在等待时占住一个线程的情况下组合结果。

## 问题

设想一个结账页面，它在能够渲染之前需要三样东西：来自定价服务的一个报价、来自库存的库存水平，以及一个运费估算。每一次调用大约需要 150 毫秒。使用[回调](https://en.wikipedia.org/wiki/Callback_(computer_programming))时，编写它的自然方式是把它们嵌套起来：调用定价，在它的回调中调用库存，再在那个回调中调用运输。现在页面需要 450 毫秒而不是 150 毫秒，因为没有任何东西是并行运行的。错误处理被复制到了每一个回调中。而当产品经理要求“等待全部三个，但如果运输那个失败了，就在没有运费的情况下显示页面”时，嵌套就变成了一个带着计数器和标志的手工状态机。代码库就是这样滑向[回调地狱](../回调地狱/)的。

相反的做法，为每一次调用阻塞一个线程，读起来很舒服，但每一个进行中的请求都要耗费一个线程栈，并且在像 Node.js 或浏览器这样的单线程运行时中根本就不存在。

在这之下还隐藏着第二个更不起眼的问题。假设这些服务是通过一条多路复用请求的 WebSocket 连接访问的。应答以任意的顺序在一个单独的 `message` 处理器上返回。在结账流程深处某个地方发送了“报价 SKU 42”的代码，需要的是*它自己的*应答，而不是下一个应答。如果没有一个代表“这个特定请求的答案”的一等句柄，每一个调用方都必须在某张共享的表中注册一个延续，而处理超时和断开连接的逻辑会分散在所有调用方之中。

## 背景与制约因素

- **等待占主导。** 服务代码中经过的大部分时间都花在等待网络或磁盘上，而不是计算上。
- **调用方希望让工作重叠。** 一次启动三个独立的调用应当与启动一个调用一样容易。
- **错误必须与结果一起传递。** 一个后台计算中的失败必须带着它的调用栈和上下文到达想要这个值的代码，而不是消失在一个日志中。
- **一个结果只产生一次。** 一个应答、一行数据库记录或一个计算出的价格只会到达一次；之后试图覆盖它的尝试都是缺陷。
- **看起来是顺序的代码更容易阅读。** 开发人员对“获取价格，然后检查库存”的推理要好于对一张回调之网的推理。
- **时间不是免费的。** 你需要超时和取消，而基本的抽象并不提供它们。
- **一个值，而不是一个流。** 有些源会随时间产生许多值；一个单次赋值的占位符并不适合它们。

## 解决方案

把结果拆分为一个共享的、只写一次的单元之上的两种能力：

- **future**（读取方）让任何持有它的人注册当值到达时应当发生什么，或者暂挂直到值到达（`then`、`await`）。广泛地共享它是安全的，因为持有它并不会赋予改变结果的权力。
- **promise**（写入方，或者兑现器）让生产者恰好一次地用一个值或一个错误来敲定这个单元。之后的任何尝试都会被忽略。

单元从*待定*转移到*已兑现*或*已拒绝*，而一旦敲定，它就永远不会改变。在敲定之前注册的延续会在它敲定时运行；在敲定之后注册的延续会立即用存储的结果运行。这一条规则消除了一整类竞争：消费者是在生产者完成之前还是之后订阅的，都无关紧要。

在这个核心之上是**组合子**：转换一个结果（`then`），从一个错误中恢复（`catch`），等待好几个 future 全部完成（`Promise.all`），取最先敲定的那一个（`Promise.race`），或者收集每一个结果而不快速失败（`Promise.allSettled`）。用 `then` 进行链接让 future 像一个[单子](../单子/)那样组合，而这正是 `async`/`await` 去语法糖之后的样子。

参与者有：

- **生产者**：启动工作并持有兑现器。
- **Promise（兑现器）**：只写一次的能力。
- **Future**：返回给调用方的只读句柄。
- **消费者**：等待 future 或者附加延续。
- **组合子**：从现有的 future 构建新 future 的函数。

这个思想很古老。Daniel Friedman 和 David Wise 在 1976 年使用了“promise”这个术语，Henry Baker 和 Carl Hewitt 在 1977 年描述了“future”，而 Robert Halstead 在 1985 年把它们内置到了 Multilisp 中。Barbara Liskov 和 Liuba Shrira 1988 年的论文为异步远程调用引入了带类型的 promise，并展示了它们如何让一个程序流式地发出许多调用而无需等待每一个应答，这仍然是这个模式在分布式系统中之所以重要的原因。

## 结构

```mermaid
sequenceDiagram
    participant C as Consumer
    participant P as Producer
    participant R as Remote service
    C->>P: call("pricing.quote")
    P->>R: send request (id 7)
    P-->>C: future (pending)
    C->>C: start other calls, keep working
    R-->>P: reply (id 7)
    P->>P: resolver.resolve(value)
    P-->>C: future fulfilled, continuation runs
```

消费者立即得到一个返回的 future，此时远程服务还什么都没有做。它可以启动更多的工作，或者把 future 传递下去。当带有匹配标识符的应答到达时，生产者查找那个标识符的兑现器并敲定它，然后消费者的延续会在[事件循环](../事件循环/)的下一轮中运行。用来找到正确的兑现器的标识符是一个[异步完成令牌](../异步完成令牌/)。

## 示例

这个 RPC 客户端在一个 WebSocket 上多路复用调用。每一次调用都用 `Promise.withResolvers`（ES2024）创建一个 promise，把写入方归档在一个新的请求标识符之下，并返回读取方。消息处理器敲定应答所属的那个 promise。超时和连接丢失会拒绝待定的 future，所以没有调用方会永远等待。

```typescript
type RpcResponse =
  | { id: string; ok: true; result: unknown }
  | { id: string; ok: false; error: string };

export class RpcTimeoutError extends Error {
  constructor(public readonly method: string, public readonly timeoutMs: number) {
    super(`RPC ${method} timed out after ${timeoutMs} ms`);
    this.name = "RpcTimeoutError";
  }
}

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class RpcClient {
  private readonly pending = new Map<string, PendingCall>();

  constructor(private readonly socket: WebSocket) {
    socket.addEventListener("message", (event) => this.onMessage(String(event.data)));
    socket.addEventListener("close", () => this.failAll(new Error("connection closed")));
  }

  call<T>(method: string, params: unknown, timeoutMs = 2_000): Promise<T> {
    const id = crypto.randomUUID();
    const { promise, resolve, reject } = Promise.withResolvers<unknown>();
    const timer = setTimeout(() => {
      this.pending.delete(id);
      reject(new RpcTimeoutError(method, timeoutMs));
    }, timeoutMs);
    this.pending.set(id, { resolve, reject, timer });
    this.socket.send(JSON.stringify({ id, method, params }));
    return promise as Promise<T>; // the caller only ever sees the read side
  }

  private onMessage(raw: string): void {
    const message = JSON.parse(raw) as RpcResponse;
    const entry = this.pending.get(message.id);
    if (!entry) return; // a late reply after a timeout: nobody is waiting
    this.pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.ok) entry.resolve(message.result);
    else entry.reject(new Error(message.error));
  }

  private failAll(reason: Error): void {
    for (const [id, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(reason);
      this.pending.delete(id);
    }
  }
}
```

结账代码在等待任何一个调用之前就启动了全部三个调用。价格和库存是必需的，所以如果其中任何一个失败，它就快速失败。运费是可选的，所以它的结果用 `allSettled` 收集，并且那个处理器被立即附加上去，使一次运输失败永远不会在代码仍在等待另外两个调用时表现为一个未处理的拒绝。

```typescript
interface PriceQuote { sku: string; unitPriceCents: number }
interface Availability { sku: string; inStock: number }
interface ShippingEstimate { carrier: string; days: number; costCents: number }

interface CheckoutSummary {
  sku: string;
  quantity: number;
  available: boolean;
  subtotalCents: number;
  shipping: ShippingEstimate | null;
}

async function buildCheckoutSummary(
  rpc: RpcClient,
  sku: string,
  quantity: number,
  postalCode: string,
): Promise<CheckoutSummary> {
  // Start everything first: each call returns a pending future immediately.
  const priceF = rpc.call<PriceQuote>("pricing.quote", { sku, quantity });
  const stockF = rpc.call<Availability>("inventory.check", { sku });
  const shippingF = Promise.allSettled([
    rpc.call<ShippingEstimate>("shipping.estimate", { sku, quantity, postalCode }, 800),
  ]);

  const [price, stock] = await Promise.all([priceF, stockF]);
  const [shipping] = await shippingF;

  return {
    sku,
    quantity,
    available: stock.inStock >= quantity,
    subtotalCents: price.unitPriceCents * quantity,
    shipping: shipping.status === "fulfilled" ? shipping.value : null,
  };
}
```

使用 future 时最常见的错误，是在发起每一个调用时就等待它，这会悄无声息地把并行的工作变回顺序的工作：

```typescript
// Sequential by accident: inventory is not asked until pricing has answered.
const price = await rpc.call<PriceQuote>("pricing.quote", { sku, quantity });
const stock = await rpc.call<Availability>("inventory.check", { sku });
```

因为一个 future 是一个值，你也可以缓存它。存储进行中的 future 而不是最终的结果，意味着对同一个 SKU 的十个同时发生的请求会共享一次网络调用。这是[请求合并](../请求合并/)的核心：

```typescript
const inFlight = new Map<string, Promise<PriceQuote>>();

function quoteOnce(rpc: RpcClient, sku: string): Promise<PriceQuote> {
  let future = inFlight.get(sku);
  if (!future) {
    future = rpc
      .call<PriceQuote>("pricing.quote", { sku, quantity: 1 })
      .finally(() => inFlight.delete(sku));
    inFlight.set(sku, future);
  }
  return future;
}
```

## 何时使用

- 你调用远程服务、数据库或文件系统，并希望让等待重叠而不是串行化它们。
- 你需要组合好几个异步结果：它们全部、它们中的第一个，或者不论失败与否的每一个结果。
- 应答在一个共享的通道上到达，并且必须被路由回发出请求的调用方，就像在基于 WebSocket、消息队列或工作者线程的 RPC 中那样。
- 你把工作交给另一个线程、工作者或[主动对象](../主动对象/)，并希望有一个指向它最终答案的句柄。
- 你希望通过共享一个进行中的结果，对针对同一个键的并发请求进行去重。
- 你处于一个根本不能选择阻塞的单线程运行时中。

## 何时不使用

- 操作会随时间产生许多值（价格变动、日志行、分页的查询行）。使用一个异步迭代器、一个流或一个 observable，而不是为每一项使用一个 future。
- 工作很快、同步并且是 CPU 密集型的。把它包装在一个 promise 中只会增加一次微任务跳转，而不会带来任何并行性。
- 你需要把取消作为一个一等的操作。一个普通的 future 无法停止它背后的工作；把它与一个 `AbortSignal` 或一个来自[结构化并发](../结构化并发/)的作用域配对，或者选择一个其任务可以被取消的库。
- 调用方完全不能等待，并且不关心结果。通过一个队列发出后就不管，比一个没有人读取的 future 更诚实地表达了这一点。
- 这个“稍后”是几分钟或几个小时之后，并且必须在一次重启之后存续下来。内存中的 future 会随着进程一起死去；使用带有一个状态端点的[异步请求-应答](../异步请求-应答/)或者一个持久化的工作流。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 启动和组合并行的工作简短而可读 | 很容易因为一个过早的 `await` 而意外地把工作串行化 |
| 错误像异常一样沿着链传播 | 被遗忘的 future 会把失败变成未处理的拒绝或无声的丢失 |
| 只写一次的语义消除了先订阅还是后订阅的竞争 | 没有内置的取消；被放弃的工作会继续运行 |
| Future 是值：可缓存、可存储、可传递 | 隐藏了它背后运行的东西的代价；一个看起来廉价的 `await` 可能是一次网络往返 |
| `async`/`await` 让异步代码读起来像顺序代码 | 函数着色：一旦一个函数返回一个 future，它的调用方通常也必须如此 |

核心矛盾在于便利性与可见性之间。Future 让并发看起来像普通的顺序代码，这是它们的伟大馈赠，而同样的流畅性也隐藏了等待发生在哪里、哪些工作在并行运行，以及没有人再等待的工作会发生什么。保留这份馈赠并恢复可见性的方法是：有意识地把独立的调用一起启动，给每一个 future 一个会等待它或者显式地忽略它的所有者，并给任何跨越网络的东西附加一个超时或中止信号。

## 实现要点

- **急切与惰性。** JavaScript 的 promise 和 Java 的 `CompletableFuture` 在被创建时就开始工作。Rust 的 future 以及许多效果库是惰性的，在被轮询或运行之前什么也不做。在你构建一个“留待以后用”的列表之前，要知道你拥有的是哪一种。
- **绝不要让一个拒绝无人观察。** Node.js 默认会在一个未处理的拒绝发生时终止进程。在你创建一个打算稍后等待的 future 时就立即附加处理器，就像上面的 `allSettled` 调用所做的那样。
- **恰好敲定一次。** 如果你编写自己的兑现器逻辑，要防范重复的敲定；内置的 promise 会悄无声息地忽略它，这可能会隐藏一个两条代码路径都认为自己拥有结果的缺陷。
- **超时属于调用点。** 用一个截止时间包装远程调用（对于 `fetch` 使用 `AbortSignal.timeout`），并参见[截止时间传播](../截止时间传播/)，了解如何把剩余的预算传递到下游。
- **在每一条路径上进行清理。** 在示例中，一次超时会删除待定的条目，而一个应答会清除定时器。一张关联表中泄漏的条目是一种缓慢的内存泄漏。
- **Promise 流水线。** Liskov 和 Shrira，以及后来的 E 语言和 Cap'n Proto，让一个调用方可以向一个尚未返回的调用的结果发送一个调用，从而节省往返。普通的 JavaScript promise 不会跨越网络这样做。
- **测试。** 注入传输和一个伪时钟，使测试可以以任意的顺序敲定 future，并推进时间来触发超时而无需睡眠。

## 已知应用

- JavaScript 的 `Promise`（在 ECMAScript 2015 中标准化，基于社区的 Promises/A+ 规范）以及 `async`/`await`（ECMAScript 2017）。
- Java 的 `Future`（Java 5）和 `CompletableFuture`（Java 8），后者把完成与使用分离开来。
- .NET 的 `Task<T>`，以 `TaskCompletionSource<T>` 作为写入方，以及构建在它们之上的基于任务的异步模式。
- C++ 的 `std::future` 和 `std::promise`（C++11）。
- 标准库中的 Scala `Future` 和 `Promise`。
- Python 的 `asyncio.Future` 和 `concurrent.futures.Future`。
- Rust 的 `Future` trait，`async fn` 背后的惰性的、基于轮询的变体。

## 相关模式

- [回调地狱](../回调地狱/)：future 在很大程度上就是为了摆脱它而发明的反模式。
- [异步完成令牌](../异步完成令牌/)：把一个应答路由到正确的兑现器的标识符，就像示例中的请求 ID 那样。
- [异步请求-应答](../异步请求-应答/)：跨越服务边界和长持续时间的同一个思想，用一个持久化的状态资源代替一个内存中的单元。
- [事件循环](../事件循环/)：在 JavaScript 中运行 promise 延续的调度器。
- [主动对象](../主动对象/)：为在它自己的线程上执行的方法调用返回 future。
- [结构化并发](../结构化并发/)：给 future 以所有者和作用域，使它们中没有一个会被放弃或者一直运行下去。
- [请求合并](../请求合并/)：在许多调用方之间共享一个进行中的 future。
- [单子](../单子/)：`then` 链接背后的代数结构。
- [Actor 模型](../actor-模型/)：Actor 常常通过完成一个由请求者持有的 future 来应答一个请求。

## 参考文献与延伸阅读

- Barbara Liskov 和 Liuba Shrira，“Promises: Linguistic Support for Efficient Asynchronous Procedure Calls in Distributed Systems”，载于 ACM SIGPLAN Conference on Programming Language Design and Implementation（PLDI）会议论文集，1988 年。<https://doi.org/10.1145/53990.54016>
- Henry G. Baker Jr. 和 Carl Hewitt，“The Incremental Garbage Collection of Processes”，载于 Symposium on Artificial Intelligence and Programming Languages 会议论文集，ACM，1977 年。
- Daniel P. Friedman 和 David S. Wise，“The Impact of Applicative Programming on Multiprocessing”，International Conference on Parallel Processing，1976 年。
- Robert H. Halstead Jr.，“Multilisp: A Language for Concurrent Symbolic Computation”，*ACM Transactions on Programming Languages and Systems*，1985 年。
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年。
- Promises/A+ 规范。<https://promisesaplus.com/>
- MDN Web Docs，“Promise”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise>
- Microsoft，“Task-based asynchronous pattern (TAP) in .NET”。<https://learn.microsoft.com/en-us/dotnet/standard/asynchronous-programming-patterns/task-based-asynchronous-pattern-tap>
- Wikipedia，“Futures and promises”。<https://en.wikipedia.org/wiki/Futures_and_promises>
