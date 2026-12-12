---
title: 结构化并发
slug: 结构化并发
category: concurrency
kind: pattern
summary: 把每一个并发任务绑定到一个词法作用域，这个作用域在它的所有任务都完成之前无法退出，使错误和取消沿着调用树流动。
aliases:
  - 托儿所
  - 任务组
  - 任务作用域
  - Nurseries
  - Task groups
  - Task scopes
tags:
  - concurrency
  - cancellation
  - error-handling
  - async
related:
  - 分叉-合并
  - future-与-promise
  - 截止时间传播
  - 超时
  - 资源获取即初始化
  - 任其崩溃
  - 对冲请求
  - 线程池
---
# 结构化并发

## 概要

结构化并发认为，并发的任务就像普通的函数调用一样，必须有一个明确的父级和一个明确的结束。你在一个作用域之内启动任务，而这个作用域在它启动的每一个任务都完成之前不会返回。如果一个任务失败了，作用域会取消它的兄弟任务，等待它们停止，并把错误报告给调用方，所以没有任何任务会比它的父级活得更久，也没有任何失败会被忽视。

## 别名

托儿所（nurseries，这是 Trio 中的名字）、任务组（Python `asyncio`、Swift）、任务作用域（Java 的 `StructuredTaskScope`）以及协程作用域（Kotlin）。

## 意图

让并发工作的生命周期遵循代码的结构，使取消、错误传播和资源清理对任务的作用方式，与它们对嵌套的函数调用的作用方式相同。

## 问题

你的商品页面处理器并行地加载三样东西：商品目录详情、库存水平和评论。第一个版本看起来像这样：启动三个 promise，然后一个接一个地 `await` 它们。它很快，并且在演示中是有效的。

然后库存服务宕机了。对库存的 `await` 抛出了异常，处理器返回了一个 503 错误，请求结束了。只是它并没有真正结束：商品目录和评论调用仍在运行。没有人取消它们，所以它们会在它们完成的时候才完成，同时占用着套接字和连接池的槽位。如果评论调用随后也失败了，它的拒绝已经没有处理器了，而 Node.js 会根据设置记录一个未处理的拒绝或者让进程崩溃。在库存服务出问题的一次流量高峰之下，孤儿调用的堆积速度比它们被排空的速度还要快。

更深层的问题在于，“启动一个任务”就是一个 `goto`。Nathaniel J. Smith 在他 2018 年关于这个主题的文章中提出了这个论点：一个发出后就不管的 `spawn`、`go` 语句或者未被等待的 promise，会让控制流跳入虚空，而无法保证它会回来。就像[结构化编程](https://en.wikipedia.org/wiki/Structured_programming)通过坚持每一个块只有一个入口和一个出口来驯服跳转一样，结构化并发通过坚持每一个任务都在启动它的那个块的末尾汇合回来，来驯服任务的派生。

## 背景与制约因素

- **并行节省了延迟。** 独立的调用应当同时运行。
- **错误绝不能消失。** 任何子任务中的一个失败都应当到达一个能够处理它的调用方。
- **被放弃的工作会浪费资源。** 当结果不再被需要时，工作应当停止。
- **清理必须是可靠的。** 为一块工作打开一个资源的代码，期望在这个块退出之后没有任何东西会使用它。
- **取消必须是协作式的。** 大多数运行时无法安全地杀死一个任务；它必须注意到一个信号，并在一个安全点停止。
- **有些工作确实应当比请求活得更久。** 后台作业、缓存和服务器循环都是存在的，并且需要一个经过深思熟虑的归宿。

## 解决方案

引入一个作用域对象（一个托儿所或任务组），并让它成为启动并发工作的唯一方式。

1. 打开一个作用域。它拥有一个由它的所有任务共享的取消令牌，而它本身是调用方的取消令牌的一个子级。
2. 把任务派生到作用域中。每一个任务都会收到作用域的取消令牌。
3. 当任何一个任务失败时，作用域记录这个错误，并取消其他每一个任务。
4. 在块的末尾，作用域等待每一个任务完成，无论是成功地完成、带着一个错误完成，还是通过确认取消而完成。
5. 只有在那之后，作用域才会返回它的结果或者重新抛出错误（或者一组错误）。

参与者有：

- **作用域**：拥有任务、取消令牌以及收集到的错误。它是汇合点。
- **子任务**：观察取消令牌的并发工作单元。
- **取消令牌**：在 JavaScript 中是一个 `AbortSignal`；它从父作用域链接到子作用域。
- **主体**：作用域之内派生任务、并通常组合它们的结果的代码。

结果是一棵与调用树相对应的任务树。取消一个节点会取消它的子树，一个叶子上的错误会向上传播到最近的处理器，而当一个函数返回时，你知道它没有留下任何仍在运行的东西。最后这个性质正是让这个模式可以组合的原因：一个在内部使用并发的函数，从外部看起来与一个不使用并发的函数完全一样。

结构化并发是凌驾于其他机制之上的一种纪律。[Future 与 Promise](../future-与-promise/)是一个结果的句柄；[分叉-合并](../分叉-合并/)是一种把计算拆分为并行的部分并汇合它们的策略。结构化并发增加了关于生命周期、失败和取消的规则，让它们中的任何一个都可以在各处安全地使用。

## 结构

```mermaid
flowchart TD
    Caller[caller with request signal] --> Scope[task group scope]
    Scope --> A[task: load product]
    Scope --> B[task: load stock]
    Scope --> C[task: load reviews]
    B -. fails .-> Scope
    Scope -. cancels .-> A
    Scope -. cancels .-> C
    Scope --> Join{all tasks settled?}
    Join -- yes --> Result[return value or rethrow error to caller]
```

调用方打开一个继承了它的取消信号的作用域。作用域启动三个任务。当库存任务失败时，作用域取消另外两个任务，然后在汇合点等待，直到所有三个任务都真正停止了。只有在那之后，控制才会带着库存错误返回给调用方。如果调用方自己的信号先触发了，例如因为 HTTP 客户端断开了连接，取消会通过作用域向下流向每一个任务。

## 示例

JavaScript 没有内置的任务组，但 `AbortController` 和 promise 足以构建一个。这个版本收集真正的失败，忽略它自己引起的取消错误，并链接到一个可选的父信号。

```typescript
export class TaskGroup {
  private readonly controller = new AbortController();
  private readonly running = new Set<Promise<void>>();
  private readonly errors: unknown[] = [];
  private readonly detachParent: () => void;
  private closed = false;

  constructor(parent?: AbortSignal) {
    const onParentAbort = () => this.cancel(parent?.reason);
    if (parent?.aborted) onParentAbort();
    else parent?.addEventListener("abort", onParentAbort, { once: true });
    this.detachParent = () => parent?.removeEventListener("abort", onParentAbort);
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  spawn<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (this.closed) throw new Error("cannot spawn into a closed task group");
    const result = (async () => task(this.signal))();
    const settled = result.then(
      () => undefined,
      (error: unknown) => {
        if (this.isCancellation(error)) return;
        this.errors.push(error);
        this.cancel(error); // first real failure cancels the siblings
      },
    );
    this.running.add(settled);
    void settled.finally(() => this.running.delete(settled));
    return result;
  }

  cancel(reason: unknown = new Error("task group canceled")): void {
    if (!this.controller.signal.aborted) this.controller.abort(reason);
  }

  async drain(): Promise<unknown[]> {
    while (this.running.size > 0) await Promise.all(this.running); // tasks may spawn tasks
    this.closed = true;
    this.detachParent();
    return this.errors;
  }

  private isCancellation(error: unknown): boolean {
    const signal = this.controller.signal;
    return signal.aborted && (error === signal.reason || (error instanceof Error && error.name === "AbortError"));
  }
}

export async function withTaskGroup<T>(
  body: (group: TaskGroup) => Promise<T>,
  parent?: AbortSignal,
): Promise<T> {
  const group = new TaskGroup(parent);
  let outcome: { ok: true; value: T } | { ok: false; error: unknown };
  try {
    outcome = { ok: true, value: await body(group) };
  } catch (error) {
    outcome = { ok: false, error };
    group.cancel(error);
  }
  const childErrors = await group.drain(); // never return while children run
  if (childErrors.length === 1) throw childErrors[0];
  if (childErrors.length > 1) throw new AggregateError(childErrors, "several tasks failed");
  if (!outcome.ok) throw outcome.error;
  return outcome.value;
}
```

下面是用它重写的商品页面处理器。评论是可选的，所以那个任务把它自己的失败转换为一个空列表，但当失败是一次取消时，它仍然会重新抛出。

```typescript
interface Product { sku: string; name: string; priceCents: number }
interface StockLevel { sku: string; available: number }
interface Review { author: string; rating: number; body: string }
interface ProductPage { product: Product; stock: StockLevel; reviews: Review[] }

async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(new URL(path, "https://internal.example.com"), { signal });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return (await response.json()) as T;
}

export function loadProductPage(sku: string, signal: AbortSignal): Promise<ProductPage> {
  return withTaskGroup(async (group) => {
    const product = group.spawn((s) => getJson<Product>(`/catalog/${sku}`, s));
    const stock = group.spawn((s) => getJson<StockLevel>(`/inventory/${sku}`, s));
    const reviews = group.spawn(async (s) => {
      try {
        return await getJson<Review[]>(`/reviews/${sku}?limit=20`, s);
      } catch (error) {
        if (s.aborted) throw error; // cancellation is not ours to swallow
        return []; // reviews are optional
      }
    });
    return { product: await product, stock: await stock, reviews: await reviews };
  }, signal);
}

// In the HTTP handler: one deadline for the whole tree of work.
const page = await loadProductPage("KB-101", AbortSignal.timeout(800));
```

如果库存调用失败了，商品目录和评论请求会被中止，`loadProductPage` 会等待它们停止，然后调用方收到库存错误。如果 800 毫秒的截止时间过去了，所有三个任务会被一起中止。在这两种情况下，当函数返回时，它启动的任何东西都不再运行了。

## 何时使用

- 扇出到好几个服务并组合结果的请求处理器。
- 任何启动任务、并且需要那些任务中的失败到达一个调用方的代码。
- 当用户导航离开、客户端断开连接或者一个截止时间过去时应当停止的工作。
- 竞速或对冲：启动好几次尝试，取第一个好的答案，并取消其余的（参见[对冲请求](../对冲请求/)）。
- 在内部使用并发、但希望在它们的调用方看来就像普通函数的库。

## 何时不使用

- 真正长期存在的后台工作，例如一个服务器的接受循环或一个缓存刷新器。它仍然属于一个作用域，但那个作用域是应用程序的生命周期，而不是请求的生命周期；不要强行把它放进一个请求作用域。
- 必须在请求之后存续下来的发出后就不管的副作用，例如在结账之后发送一封收据邮件。把它们交给一个持久化的队列，而不是一个任务。
- 忽略取消的运行时或库。一个等待一个无法取消的任务的作用域就只能干等；先修复取消的支持，或者把这个调用隔离开来。
- 单一的顺序操作。一个只有一个任务的作用域只会增加繁文缛节，别无其他。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有孤儿任务：一个函数的并发在它返回时就结束了 | 作用域要等待最慢的子任务确认取消 |
| 错误总是会到达一个调用方，而永远不会成为一个未处理的拒绝 | 要求一路向下都是协作式的取消 |
| 取消和截止时间沿着树自动向下传播 | 后台工作需要一个显式的、存活更久的作用域 |
| 清理是可靠的，因为资源比使用它们的每一个任务活得更久 | 多个并发的失败需要聚合，例如 `AggregateError` |
| 并发代码像顺序代码一样可以组合 | 对于习惯了随意派生的团队来说不熟悉；有些 API 会与之对抗 |

核心矛盾在于控制与便利之间。非结构化的派生很容易编写，也很容易出错，因为每一个任务的生命周期都是一份没有人强制执行的私下约定。结构化并发强制执行这份约定，这偶尔会让你等待一次缓慢的取消，或者为真正的后台工作创建一个应用程序级别的作用域。与调试一个已经“完成”、而它的任务却还在向一条已关闭的数据库连接写入的请求相比，这个代价是很小的。

## 实现要点

- **到处传递信号。** 一个任务之内的每一次 I/O 调用都应当接受这个任务的 `AbortSignal`。一个忽略它的调用会让整个作用域一直等待。
- **把取消与失败分开。** 只有当错误不是取消时，在一个任务中吞掉错误才是可以的，就像评论任务所展示的那样。否则你就把“停止”变成了“继续”。
- **把截止时间放在顶层。** 外层信号上的一个截止时间会到达每一个任务，这是[截止时间传播](../截止时间传播/)在进程内的那一半。单个的任务可以添加一个更紧的[超时](../超时/)。
- **决定错误策略。** “在第一个错误时失败，取消其余的”是常见的默认做法。有些作用域则会收集所有的结果，或者在第一个成功时就成功；Java 的结构化任务作用域把这些作为汇合器策略提供。
- **用作用域进行清理。** 把一个任务组与[资源获取即初始化](../资源获取即初始化/)风格的清理结合起来，例如 `try`/`finally` 或 `await using`，使资源只在它们的任务完成之后才关闭。
- **用 lint 检查松散的 promise。** 诸如 `@typescript-eslint/no-floating-promises` 之类的规则会发现在任何作用域之外启动的任务。

## 已知应用

- Trio，那个 Python 异步库，引入了托儿所，而 Python 3.11 沿着同样的思路添加了 `asyncio.TaskGroup`。
- Kotlin 协程要求每一个协程都在一个 `CoroutineScope` 中启动，而一个父级会等待它的子级。
- Swift 并发提供了 `withTaskGroup` 和 `async let`，带有对子任务的自动取消。
- Java 把 `StructuredTaskScope` 作为一个预览 API 添加进来，首先是在 JDK 21 中（JEP 453），并在之后的版本中进行了修订。
- Rust 中的 Tokio 提供了 `JoinSet`，它在被丢弃时会中止它的任务。
- Martin Sústrik 的 libdill，一个 C 库，是 2016 年使用这个术语的一个早期实现。

## 相关模式

- [分叉-合并](../分叉-合并/)：一种并行分解策略；结构化并发提供了分叉和合并周围的生命周期和失败规则。
- [Future 与 Promise](../future-与-promise/)：每一个子任务结果的句柄；单就它本身而言，它不说明谁会等待它。
- [截止时间传播](../截止时间传播/)：跨越服务边界携带截止时间，就像取消信号跨越任务树携带它们一样。
- [超时](../超时/)：一个任务上的局部界限，常常与作用域的整体截止时间结合使用。
- [资源获取即初始化](../资源获取即初始化/)：同样的绑定到作用域的生命周期思想，应用于资源而不是任务。
- [任其崩溃](../任其崩溃/)：Erlang 的监督树也在一个层次结构中链接任务的生命周期，但会重启失败的子级，而不是让父级失败。
- [对冲请求](../对冲请求/)：一次结构化的竞速，其中失败者会被取消。
- [线程池](../线程池/)：一个任务的执行器；无论哪一个池在运行任务，结构化并发都会管理任务的生命周期。

## 参考文献与延伸阅读

- Nathaniel J. Smith，“Notes on structured concurrency, or: Go statement considered harmful”，2018 年。<https://vorpus.org/blog/notes-on-structured-concurrency-or-go-statement-considered-harmful/>
- Martin Sústrik，“Structured Concurrency”，250bpm，2016 年。<https://250bpm.com/p/structured-concurrency>
- Wikipedia，“Structured concurrency”。<https://en.wikipedia.org/wiki/Structured_concurrency>
- OpenJDK，“JEP 453: Structured Concurrency (Preview)”。<https://openjdk.org/jeps/453>
- Python 文档，“Coroutines and Tasks”，“Task Groups”一节。<https://docs.python.org/3/library/asyncio-task.html>
- Trio 文档，“Trio's core functionality”。<https://trio.readthedocs.io/en/stable/reference-core.html>
- Kotlin 文档，“Coroutines basics”。<https://kotlinlang.org/docs/coroutines-basics.html>
- Apple Developer 文档，“TaskGroup”。<https://developer.apple.com/documentation/swift/taskgroup>
- Edsger W. Dijkstra，“Go To Statement Considered Harmful”，*Communications of the ACM*，11(3)，1968 年。结构化并发把这个论点延伸到了任务上。
