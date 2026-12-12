---
title: 线程池
slug: 线程池
category: concurrency
kind: pattern
summary: 保持一组固定的、长期存在的工作者线程，它们从一个共享的队列中获取任务，使工作并发地运行，而无需为每一个任务付出创建一个线程的代价，也不会让线程数量无限制地增长。
aliases:
  - 工作者池
  - 工作者线程
  - 复制工作者
  - 执行器
  - Worker Pool
  - Worker Thread
  - Replicated Workers
  - Executor
tags:
  - concurrency
  - scheduling
  - resource-management
  - throughput
related:
  - 生产者-消费者
  - 对象池模式
  - 舱壁
  - 分叉-合并
  - 工作窃取
  - 领导者-追随者
  - 半同步-半异步
  - 主动对象
---
# 线程池

## 概要

一个线程池是一小组固定的（或有界的）工作者线程，再加上一个任务队列。有工作要做的代码提交一个任务，并得到一个指向它的结果的句柄；任何一个空闲的工作者从队列中取出下一个任务并运行它。线程只创建一次并被重用，同时运行的数量是有上限的，而队列吸收突发。几乎每一个服务器、运行时和批处理系统都是以这种方式运行并发工作的。

## 别名

工作者池（Worker Pool）、工作者线程（Worker Thread）、复制工作者（Replicated Workers）、执行器（Executor，这是 Java 中把任务提交给一个池的抽象的名字）。参见 Wikipedia 上关于[线程池](https://en.wikipedia.org/wiki/Thread_pool)的文章。

## 意图

把提交一个任务与运行它的线程解耦，在许多任务之间重用线程以避免创建的代价，并为并发运行的任务数量设定上限，使系统在负载之下以可预测的方式降级。

## 问题

在月末，一个计费服务为 20,000 名客户生成 PDF 发票，而客户也可以按需下载任何一张发票。渲染一个 PDF（排版表格、嵌入字体、压缩图像）需要大约 150 毫秒的纯 CPU 时间。

服务运行在 Node.js 上。在第一个版本中，渲染发生在主线程上。在月末运行期间，其他每一个请求（登录、下载端点、健康检查）都要排在正在渲染的发票后面等待。[事件循环](../事件循环/)被阻塞了，延迟从 20 毫秒跃升到好几秒，而编排器在批处理进行到一半时重启了这个“不健康”的实例。

第二个版本为每一张发票启动一个新的工作者线程。每一个线程都要耗费一个全新的 JavaScript 引擎实例、几兆字节的内存以及几十毫秒的启动时间。一次启动 20,000 个线程，远在 CPU 变得繁忙之前就会耗尽内存。即使一次只启动几百个，也会让机器忙于在线程之间进行上下文切换，而不是渲染。

你希望把 CPU 繁重的工作移出主线程，在你拥有的尽可能多的核心上运行，对存在多少线程设定一个坚定的上限，并为工作到达的速度超过核心的处理能力时会发生什么给出一个明确的答案。

## 背景与制约因素

- **线程的创建代价很高**，并且会为它们的栈（或者在 JavaScript 中，为一整个隔离的引擎实例）消耗内存。
- **对于 CPU 密集型的工作，线程多于核心并不意味着更高的吞吐量**；超过某个点之后，它意味着更多的上下文切换和缓存未命中。
- **I/O 密集型的工作需要多于核心的线程**，因为线程把大部分时间花在等待上。
- **负载是突发的。** 一个队列吸收一次突发；一个无界的队列会把一次长时间的突发变成一次内存不足的崩溃或者无界的延迟。
- **调用方想要结果**，而不仅仅是发出后就不管，而且失败必须传达到调用方。
- **任务会失败。** 一个崩溃的工作者绝不能让池瘫痪，也绝不能丢失它正在运行的任务的踪迹。

## 解决方案

预先创建工作者，并从一个队列为它们提供输入：

1. **提交**：调用方把一个任务交给池，并收到一个用于它的结果的 [Future 与 Promise](../future-与-promise/)。
2. **排队**：如果所有的工作者都在忙，任务就在一个有界队列中等待。当队列已满时，一个**拒绝策略**决定会发生什么：带着一个错误拒绝、在调用方的线程中运行这个任务、丢弃最旧的任务，或者阻塞调用方。
3. **执行**：一个空闲的工作者取出下一个任务，运行它，并用结果或错误完成调用方的 future。
4. **重用**：工作者回去继续获取任务。如果它崩溃了，池会替换它。
5. **关闭**：停止接受任务，让排队中的和正在运行的任务完成（或者取消它们），然后停止工作者。

参与者有：

- **客户端**：提交任务并等待结果。
- **任务**：一个带有其输入的、自成一体的工作单元。
- **任务队列**：客户端与工作者之间的一个有界的[生产者-消费者](../生产者-消费者/)缓冲区。
- **工作者**：循环执行“获取一个任务，运行它”的长期存在的线程。
- **池管理器**：创建和替换工作者，应用拒绝策略，并处理关闭。

根据工作来确定池的大小。对于 CPU 密集型的任务，从每个核心一个工作者开始（如果主线程也需要一个核心，就减去一个）。对于混合的工作，*Java Concurrency in Practice* 给出了一个著名的经验法则：线程数 = 核心数 × 目标 CPU 利用率 × (1 + 等待时间 / 计算时间)。然后进行度量。

## 结构

```mermaid
flowchart LR
    C1[Download endpoint] -->|submit| Q[(Bounded task queue)]
    C2[Month-end batch] -->|submit| Q
    Q -->|full| X[Rejection policy: 503 or wait]
    Q --> W1[Worker 1]
    Q --> W2[Worker 2]
    Q --> W3[Worker 3]
    W1 -->|result or error| F[Caller's promise]
    W2 --> F
    W3 --> F
```

客户端从不直接与工作者通信。它们提交到队列中，并收到一个 promise。每一个工作者一次取出一个任务，并完成相应的 promise。当队列已满时，拒绝策略会立即应答客户端，所以过载变成了一个快速的、明确的“现在不行”，而不是无界的内存增长。决定工作可以消耗多少 CPU 的是工作者的数量，而不是请求的数量。

## 示例

Node.js 在一个线程上运行 JavaScript，但 `worker_threads` 给了你真正的并行线程。这个池保持着一组固定的线程，把任务排队到一个限度，超出限度就拒绝，替换崩溃的工作者，并优雅地关闭。

```typescript
// worker-pool.ts
import { Worker } from "node:worker_threads";

export class PoolSaturatedError extends Error {
  constructor(public readonly queued: number) {
    super(`worker pool saturated: ${queued} tasks queued`);
    this.name = "PoolSaturatedError";
  }
}

type Reply<O> = { ok: true; value: O } | { ok: false; error: string };
interface Task<I, O> { input: I; resolve: (value: O) => void; reject: (error: Error) => void }

export class WorkerPool<I, O> {
  private readonly idle: Worker[] = [];
  private readonly running = new Map<Worker, Task<I, O>>();
  private readonly queue: Task<I, O>[] = [];
  private accepting = true;
  private onDrained: (() => void) | undefined;

  constructor(
    private readonly script: URL,
    private readonly options: { size: number; maxQueue: number },
  ) {
    for (let i = 0; i < options.size; i++) this.idle.push(this.spawn());
  }

  run(input: I): Promise<O> {
    if (!this.accepting) return Promise.reject(new Error("worker pool is shutting down"));
    if (this.queue.length >= this.options.maxQueue) {
      return Promise.reject(new PoolSaturatedError(this.queue.length)); // rejection policy
    }
    return new Promise<O>((resolve, reject) => {
      this.queue.push({ input, resolve, reject });
      this.dispatch();
    });
  }

  get stats() {
    return { idle: this.idle.length, busy: this.running.size, queued: this.queue.length };
  }

  async shutdown(): Promise<void> {
    this.accepting = false;
    if (this.queue.length > 0 || this.running.size > 0) {
      await new Promise<void>((resolve) => (this.onDrained = resolve));
    }
    await Promise.all(this.idle.splice(0).map((worker) => worker.terminate()));
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop()!;
      const task = this.queue.shift()!;
      this.running.set(worker, task);
      worker.postMessage(task.input);
    }
    if (this.queue.length === 0 && this.running.size === 0) this.onDrained?.();
  }

  private spawn(): Worker {
    const worker = new Worker(this.script);
    worker.on("message", (reply: Reply<O>) => {
      const task = this.running.get(worker);
      this.running.delete(worker);
      if (reply.ok) task?.resolve(reply.value);
      else task?.reject(new Error(reply.error));
      this.idle.push(worker);
      this.dispatch();
    });
    worker.on("error", (error: Error) => {
      this.running.get(worker)?.reject(error); // uncaught error: worker is about to exit
      this.running.delete(worker);
    });
    worker.on("exit", () => {
      const task = this.running.get(worker);
      this.running.delete(worker);
      task?.reject(new Error("worker exited while running a task"));
      const index = this.idle.indexOf(worker);
      if (index >= 0) this.idle.splice(index, 1);
      if (this.accepting || this.queue.length > 0) this.idle.push(this.spawn()); // replace it
      this.dispatch();
    });
    return worker;
  }
}
```

工作者脚本在每一个线程内部运行。它自己捕获任务错误并把它们作为数据报告，所以一次普通的渲染失败不会损失一个线程。

```typescript
// invoice-worker.ts
import { parentPort } from "node:worker_threads";
import { renderInvoicePdf, type InvoiceData } from "./invoice-renderer.js";

parentPort?.on("message", async (invoice: InvoiceData) => {
  try {
    const pdf = await renderInvoicePdf(invoice); // CPU-heavy, runs off the main thread
    parentPort?.postMessage({ ok: true, value: pdf });
  } catch (error) {
    parentPort?.postMessage({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});
```

应用程序在下载端点和月末批处理之间共享一个池。端点把饱和转换为一个带有 `Retry-After` 头的 `503 Service Unavailable`；批处理限制它自己的提交，使它永远不会触发拒绝策略。

```typescript
// invoices.ts
import { availableParallelism } from "node:os";
import { WorkerPool, PoolSaturatedError } from "./worker-pool.js";
import type { InvoiceData } from "./invoice-renderer.js";

const pdfPool = new WorkerPool<InvoiceData, Uint8Array>(
  new URL("./invoice-worker.js", import.meta.url),
  { size: Math.max(1, availableParallelism() - 1), maxQueue: 200 },
);

export async function handleInvoiceDownload(invoiceId: string) {
  const invoice = await loadInvoice(invoiceId);
  try {
    const pdf = await pdfPool.run(invoice);
    return { status: 200, headers: { "content-type": "application/pdf" }, body: pdf };
  } catch (error) {
    if (error instanceof PoolSaturatedError) {
      return { status: 503, headers: { "retry-after": "5" }, body: "Busy generating invoices, try again shortly." };
    }
    throw error;
  }
}

export async function runMonthEndBilling(customerIds: string[]): Promise<string[]> {
  const failed: string[] = [];
  const inFlight = new Set<Promise<void>>();
  for (const customerId of customerIds) {
    const job: Promise<void> = (async () => {
      const invoice = await createInvoice(customerId);
      const pdf = await pdfPool.run(invoice);
      await storeAndEmail(invoice, pdf);
    })()
      .catch(() => void failed.push(customerId)) // retried in the next run
      .finally(() => inFlight.delete(job));
    inFlight.add(job);
    if (inFlight.size >= 50) await Promise.race(inFlight); // leave queue room for downloads
  }
  await Promise.all(inFlight);
  return failed;
}

process.once("SIGTERM", () => void pdfPool.shutdown());

declare function loadInvoice(id: string): Promise<InvoiceData>;
declare function createInvoice(customerId: string): Promise<InvoiceData>;
declare function storeAndEmail(invoice: InvoiceData, pdf: Uint8Array): Promise<void>;
```

主线程现在只进行协调。在一台八核的机器上，七个工作者并行地渲染，登录和健康检查的延迟在运行期间保持平稳，而内存的上限是七个引擎实例加上最多 200 张排队中的发票。

## 何时使用

- 你有许多独立的、短到中等长度的任务，而为每一个任务创建一个线程太慢或者使用了太多的内存。
- CPU 繁重的工作否则会阻塞一个事件循环或一个请求线程。
- 你需要对并发设定一个硬性的上限，以保护 CPU、内存或一个下游资源。
- 一个服务器接受请求的速度快于它能处理的速度，并且需要一个明确的过载行为。
- 你希望有一个地方来观察和调优并发：队列深度、繁忙的工作者、拒绝计数。

## 何时不使用

- 工作是 I/O 密集型的，而你的运行时已经是异步的。在 Node.js 中，网络和数据库调用不需要工作者线程；事件循环可以处理成千上万个这样的调用。
- 任务是长期存在的（几个小时，或者实际上是永远，例如一个连接监听器）。给它们专用的线程，而不是永久地占用池中的工作者。
- 任务会阻塞等待同一个池中的其他任务。对于一个有界的池，这会产生线程饥饿死锁；使用单独的池，或者使用[分叉-合并](../分叉-合并/)，它的[工作窃取](../工作窃取/)调度器是为递归的子任务而设计的。
- 你想要重用昂贵的对象（连接、解析器），而不是运行任务。那是[对象池模式](../对象池模式/)；一个线程池执行工作，一个对象池借出资源。
- 任务需要跨越提交的顺序保证。多个工作者以任意的顺序完成；使用一个单工作者的执行器或者一个[单一更新队列](../单一更新队列/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 重用线程，消除了每个任务的创建代价 | 池的大小和队列的大小需要调优，而正确的值会随着工作负载而变化 |
| 为并发设定上限，提供了可预测的资源使用 | 相互阻塞的任务可能会让一个有界的池死锁 |
| 队列吸收突发；拒绝让过载变得明确 | 排队的任务增加了延迟，而调用方直到它变得很大时才会看到 |
| 把任务提交与执行策略分离开来 | 线程局部状态会在共享一个工作者的任务之间泄漏 |
| 度量、命名和错误处理的集中所在 | 一个共享的池让一个吵闹的工作负载可以让另一个饥饿 |

核心矛盾在于吞吐量与隔离之间。一个单一的、大的共享池能高效地使用硬件，但一个缓慢的或泛滥的工作负载可能会占用每一个工作者，并让其他一切饥饿。为每一个工作负载设置单独的池（[舱壁](../舱壁/)模式）能控制住损害，代价是每一个池中的闲置容量。队列也有它自己版本的矛盾：一个长队列避免了拒绝工作，但会把过载转换为延迟，这常常比一次诚实的拒绝更糟。让队列保持足够短，使一个排队的任务仍然能在调用方的耐心之内完成。

## 实现要点

- **为队列设定上限并选择一个拒绝策略。** Java 的 `Executors.newFixedThreadPool` 使用一个无界的队列；在持续的过载之下，它会一直增长，直到内存耗尽。用一个有界队列和一个显式的 `RejectedExecutionHandler` 构造一个 `ThreadPoolExecutor`。
- **根据度量确定大小。** CPU 密集型：大约每个核心一个工作者。在阻塞的运行时中的 I/O 密集型：使用核心数-利用率-等待的公式，并用负载测试加以验证。[利特尔法则](https://en.wikipedia.org/wiki/Little%27s_law)把队列长度、吞吐量和延迟联系在一起。
- **隔离工作负载。** 给关键的工作和批量的工作分别设置池，或者一个优先级队列，使一个批处理作业无法让交互式的请求饥饿。示例中的批处理出于同样的原因限制了它自己的进行中数量。
- **处理工作者的死亡。** 替换崩溃的工作者，并让它们正在运行的任务失败，就像示例中的 `exit` 处理器所做的那样。
- **避免嵌套的等待。** 一个把子任务提交到同一个池并等待它的任务，可能会在所有的工作者都这样做时死锁。
- **清理线程局部状态。** 一个任务存储在线程局部存储中的任何东西，都会存续到那个工作者上的下一个任务中。
- **在 Node.js 中，在线程之间转移而不是复制大的缓冲区**，方法是在缓冲区没有与任何其他东西共享时，向 `postMessage` 传入一个转移列表。
- **在终止信号到来时优雅地关闭**：停止接受，排空，然后终止。
- **为线程命名并导出度量**：池的大小、繁忙数量、队列深度、拒绝次数，以及拆分为等待时间和运行时间的任务延迟。

## 已知应用

- Java 的 `ExecutorService` 和 `ThreadPoolExecutor`，以及并行流背后的 `ForkJoinPool`。
- .NET 的托管线程池，被 `Task.Run` 以及大部分异步基础设施所使用。
- libuv，Node.js 底层的库，在一个线程池上运行文件系统操作、DNS 查询和某些加密操作，这个线程池的大小默认为 4，并可以通过 `UV_THREADPOOL_SIZE` 进行修改。
- Python 的 `concurrent.futures.ThreadPoolExecutor` 和 `ProcessPoolExecutor`。
- 诸如 Apache Tomcat 之类的 Servlet 容器在一个由 `maxThreads` 配置的有界池中的一个工作者上运行每一个请求。
- Piscina，一个被广泛使用的 Node.js 工作者线程池库。

## 相关模式

- [生产者-消费者](../生产者-消费者/)：每一个线程池核心处的任务队列。
- [对象池模式](../对象池模式/)：池化调用方借用的可重用对象；一个线程池为你运行任务。
- [舱壁](../舱壁/)：为每一个依赖或工作负载设置单独的池，以控制住失败和过载。
- [分叉-合并](../分叉-合并/)：在一个为递归而设计的池上把一个大任务拆分为子任务。
- [工作窃取](../工作窃取/)：一种调度策略，其中空闲的工作者从繁忙的工作者的队列中拿取任务。
- [领导者-追随者](../领导者-追随者/)：一种池的变体，其中线程轮流等待事件，避免了一个交接队列。
- [半同步-半异步](../半同步-半异步/)：一种架构，其中一个异步层为一个同步的池把工作放入队列。
- [主动对象](../主动对象/)：把方法调用放入队列，以便在它自己的线程或池上执行，并返回 future。

## 参考文献与延伸阅读

- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年，第 6 章“Task Execution”和第 8 章“Applying Thread Pools”。<https://jcip.net/>
- Douglas Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。介绍了领导者/追随者和半同步/半异步这两种基于池的服务器架构。
- Oracle，“ThreadPoolExecutor”，Java SE 21 API 文档。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html>
- Microsoft，“The managed thread pool”，.NET 文档。<https://learn.microsoft.com/en-us/dotnet/standard/threading/the-managed-thread-pool>
- Node.js 文档，“Worker threads”。<https://nodejs.org/api/worker_threads.html>
- libuv 文档，“Thread pool work scheduling”。<https://docs.libuv.org/en/v1.x/threadpool.html>
- Python 文档，“concurrent.futures: Launching parallel tasks”。<https://docs.python.org/3/library/concurrent.futures.html>
- Wikipedia，“Thread pool”。<https://en.wikipedia.org/wiki/Thread_pool>
