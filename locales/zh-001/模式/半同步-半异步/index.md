---
title: 半同步/半异步
slug: 半同步-半异步
category: concurrency
kind: pattern
summary: 把一个并发系统拆分为一个高效处理 I/O 事件的异步层和一个由简单的阻塞代码完成实际工作的同步层，两者通过一个队列连接。
aliases: []
tags:
  - concurrency
  - architecture
  - posa2
  - queues
  - worker-threads
related:
  - 反应器
  - 前摄器
  - 主动对象
  - 生产者-消费者
  - 线程池
  - 领导者-追随者
  - 事件循环
  - 基于队列的负载均衡
---
# 半同步/半异步

## 概要

半同步/半异步是一个架构模式，它把一个并发系统拆分为两个层，每一层都使用它所擅长的编程模型。一个异步层在不阻塞的情况下响应 I/O 事件，一个同步层在它自己的线程上运行直截了当的、阻塞风格的代码，而它们之间的一个排队层把请求从一个层交给另一个层。你得到了事件驱动 I/O 的效率和顺序代码的简单性，代价是一个队列和一次线程跳转。

## 意图

在一个并发系统中把异步和同步的服务处理解耦，使两者都可以用它们自然的风格进行编程，而不会让一方降低另一方的性能，并让它们通过一个定义良好的排队层进行通信。

## 问题

一个支付平台以 webhook 的形式接收来自卡组织的清算文件。每一个 webhook 投递一批几千笔交易。服务必须快速地确认 webhook（卡组织会在几秒钟之后重试），然后解析这个批次，把每一笔交易与一个订单进行匹配，计算手续费和货币兑换，并产生一份对账报告。

团队把它构建在 Node.js 上，因为 HTTP 一侧需要廉价地应付数百个缓慢的连接，而一个[事件循环](https://en.wikipedia.org/wiki/Event_loop)很擅长这一点。然后，对账代码落在了同一个线程上。对于一个大批次，匹配和手续费计算需要几百毫秒的纯 CPU 时间。在一个批次运行期间，事件循环无法接受连接、应答健康检查或确认其他的 webhook，所以卡组织会超时并重新发送，这让积压变得更糟。

把对账重写为一串让出给事件循环的微小异步步骤，可以修复延迟问题，但会把可读的业务逻辑变成一个由回调和分块组成的迷宫。把一切都移到阻塞线程上会让对账变得容易，但会在每一个空闲的连接上浪费一个线程。没有任何一种风格适合整个系统。你希望问题的每一半都使用适合它的风格。

## 背景与制约因素

- **I/O 天生就是异步的。** 网卡、磁盘和操作系统在事件发生时投递它们，而事件驱动的代码用很少的线程就能处理许多连接。
- **业务逻辑以同步方式编写更容易。** 带有局部变量、循环和异常的顺序代码比状态机或回调链更容易编写、审查和调试。
- **长时间的计算会阻塞事件循环。** 异步一侧的任何 CPU 繁重或阻塞的步骤都会让其他每一个事件停滞。
- **线程不是免费的。** 当连接很多并且大部分都处于空闲状态时，每个连接一个线程会耗费内存和[上下文切换](https://en.wikipedia.org/wiki/Context_switch)。
- **两侧以不同的速度运行**，所以必须有某个东西来吸收它们之间的突发，并在缓慢的一侧落后时施加反压。

## 解决方案

把系统划分为三个层。

- **异步服务层**：在不阻塞的情况下处理底层的 I/O 事件。在一个操作系统中，这是中断处理程序；在一个应用程序中，这是一个[反应器](../反应器/)或[前摄器](../前摄器/)事件循环。它只做最少的事情：读取字节，校验信封，把一条消息放入队列，进行确认。
- **排队层**：两半之间的一个缓冲区。它把异步事件转换为同步服务可以消费的消息，在同步一侧落后时提供流量控制，并且是两个层唯一接触的地方。
- **同步服务层**：一个或多个以阻塞的、顺序的风格运行更高层服务的线程（或进程）。每一个从队列中取出一条消息，从头到尾地处理它，并且可以在一个数据库或一个文件上阻塞而不会伤害任何其他人。
- **外部事件源**：产生异步层所处理的事件的网络、设备或定时器。

通信可以双向流动。来自同步一侧的结果通过第二个队列（或者一条完成消息）返回，由异步一侧写出。

## 结构

```mermaid
flowchart TB
    subgraph Sync["Synchronous service layer"]
        W1["Worker thread 1"]
        W2["Worker thread 2"]
        W3["Worker thread 3"]
    end
    subgraph Queue["Queueing layer"]
        Q[("Bounded job queue")]
    end
    subgraph Async["Asynchronous service layer"]
        L["Event loop: HTTP server"]
    end
    N["Card network webhooks"] --> L
    L -- "enqueue batch" --> Q
    Q -- "dequeue" --> W1
    Q -- "dequeue" --> W2
    Q -- "dequeue" --> W3
    W1 -. "result message" .-> L
```

Webhook 到达事件循环，事件循环解析请求，把批次放入队列，并在几毫秒之内进行确认。同步层中的工作者线程从队列中拉取批次，并把对账作为普通的顺序代码来运行。当一个工作者完成时，它投递一条结果消息，而事件循环把它当作又一个普通的事件来接收。

## 示例

在 Node.js 中，异步层是主线程的事件循环，同步层是一个 `worker_threads` 池，而排队层是主线程中的一个有界队列，它通过 `postMessage` 为空闲的工作者提供输入。首先是同步的那一半。它是普通的阻塞代码，可以花它所需要的任意长的时间。

```typescript
// reconcile-worker.ts: the synchronous service layer
import { parentPort } from "node:worker_threads";

export interface SettlementLine { txId: string; orderId: string; amountMinor: number; currency: string }
export interface SettlementBatch { batchId: string; network: string; lines: SettlementLine[] }
export interface ReconciliationReport { batchId: string; matched: number; unmatched: string[]; feesMinor: number }

const FEE_BASIS_POINTS: Record<string, number> = { visa: 14, mastercard: 15, amex: 25 };

function reconcile(batch: SettlementBatch): ReconciliationReport {
  const unmatched: string[] = [];
  let matched = 0;
  let feesMinor = 0;
  const rate = FEE_BASIS_POINTS[batch.network] ?? 20;
  for (const line of batch.lines) {
    if (!/^ORD-\d+$/.test(line.orderId)) {
      unmatched.push(line.txId);
      continue;
    }
    matched++;
    feesMinor += Math.round((line.amountMinor * rate) / 10_000);
  }
  return { batchId: batch.batchId, matched, unmatched, feesMinor };
}

parentPort!.on("message", (batch: SettlementBatch) => {
  parentPort!.postMessage({ ok: true, report: reconcile(batch) });
});
```

接下来是排队层。它是有界的，使大量涌入的 webhook 变成快速的拒绝，而不是无限制的内存增长。

```typescript
// reconcile-pool.ts: the queueing layer
import { Worker } from "node:worker_threads";
import type { SettlementBatch, ReconciliationReport } from "./reconcile-worker.js";

interface Job {
  batch: SettlementBatch;
  resolve: (report: ReconciliationReport) => void;
  reject: (error: unknown) => void;
}

export class QueueFullError extends Error {}

export class ReconcilePool {
  private readonly idle: Worker[] = [];
  private readonly queue: Job[] = [];
  private readonly busy = new Map<Worker, Job>();

  constructor(size: number, private readonly maxQueued: number) {
    for (let i = 0; i < size; i++) this.idle.push(this.spawn());
  }

  // Throws synchronously when full, so the caller can push back before acknowledging.
  submit(batch: SettlementBatch): Promise<ReconciliationReport> {
    if (this.queue.length >= this.maxQueued) {
      throw new QueueFullError(`queue full (${this.maxQueued})`);
    }
    return new Promise((resolve, reject) => {
      this.queue.push({ batch, resolve, reject });
      this.dispatch();
    });
  }

  get depth(): number {
    return this.queue.length;
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop()!;
      const job = this.queue.shift()!;
      this.busy.set(worker, job);
      worker.postMessage(job.batch);
    }
  }

  private spawn(): Worker {
    const worker = new Worker(new URL("./reconcile-worker.js", import.meta.url));
    worker.on("message", (msg: { ok: true; report: ReconciliationReport }) => {
      const job = this.busy.get(worker);
      this.busy.delete(worker);
      this.idle.push(worker);
      job?.resolve(msg.report);
      this.dispatch();
    });
    worker.on("error", (error) => {
      this.busy.get(worker)?.reject(error);
      this.busy.delete(worker);
      this.idle.push(this.spawn()); // replace the crashed worker
      this.dispatch();
    });
    return worker;
  }
}
```

最后是异步层：一个自己从不做繁重工作的 HTTP 服务器。

```typescript
// server.ts: the asynchronous service layer
import { createServer } from "node:http";
import { availableParallelism } from "node:os";
import { ReconcilePool, QueueFullError } from "./reconcile-pool.js";
import type { SettlementBatch } from "./reconcile-worker.js";

const pool = new ReconcilePool(Math.max(1, availableParallelism() - 1), 200);

declare function saveReport(report: unknown): Promise<void>;

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/webhooks/settlements") {
    res.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const batch = JSON.parse(Buffer.concat(chunks).toString("utf8")) as SettlementBatch;

  let work: Promise<unknown>;
  try {
    work = pool.submit(batch);
  } catch (error) {
    if (!(error instanceof QueueFullError)) throw error;
    res.writeHead(503, { "retry-after": "30" }).end(); // tell the network to retry later
    return;
  }

  work
    .then(saveReport)
    .catch((error) => console.error(`batch ${batch.batchId} failed`, error));

  res.writeHead(202, { "content-type": "application/json" });
  res.end(JSON.stringify({ accepted: batch.batchId, queued: pool.depth }));
}).listen(8080);
```

一旦批次进入了队列，处理器就以 `202 Accepted` 进行确认。如果队列已满，`submit` 会立即抛出异常，而处理器会以一个带有 `Retry-After` 头的 `503` 进行应答，这就是用 HTTP 表达的流量控制。工作者中的对账代码永远看不到一个套接字，而服务器代码永远看不到一张手续费表。

## 何时使用

- 你的系统必须高效地处理许多并发的 I/O 源，同时还要对每一个请求进行大量的处理。
- 处理是 CPU 繁重的，或者会调用会让一个事件循环停滞的阻塞库（图像处理、PDF 渲染、遗留的数据库驱动、压缩）。
- 你希望应用程序开发人员编写顺序代码，而无需学习底层的事件驱动框架。
- 输入以突发的形式到达，而处理一侧无法以全速吸收它们，所以你需要一个缓冲区和一个反压点。

## 何时不使用

- 每一个请求都只需要很少的 CPU，而 I/O 库已经是非阻塞的。一个普通的[事件循环](../事件循环/)更简单也更快。
- 与在线程之间进行一次队列跳转和复制数据的代价相比，每条消息的工作量很小。这时这个模式只会白白增加延迟。
- 延迟至关重要，而额外的交接、缓存未命中和上下文切换都很重要。[领导者-追随者](../领导者-追随者/)通过让检测到一个事件的线程同时处理它来避免队列。
- 工作必须在一次进程重启之后存续下来。一个内存中的队列会在崩溃时丢失一切；改为把一个持久化的代理与[基于队列的负载均衡](../基于队列的负载均衡/)一起使用。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一层都使用适合它的编程模型 | 每一个请求上的一次队列跳转增加了延迟和复制 |
| 长时间的或阻塞的工作不再让 I/O 停滞 | 跨越边界的数据必须被序列化，或者被谨慎地共享 |
| 顺序的业务逻辑易于编写和测试 | 更多的活动部件：池大小、队列限制、工作者崩溃处理 |
| 队列提供了一个天然的反压点和可观测点 | 层之间的上下文切换以及丢失的 CPU 缓存局部性 |
| 各层可以被独立地扩展和调优 | 调试要跨越线程；调用栈在队列处就中断了 |

核心矛盾在于效率与简单性之间。一个纯异步的系统很精简，但难以编程；一个纯同步的系统易于编程，但在面对空闲连接时扩展性很差。半同步/半异步为每一个请求付出一笔固定的代价（交接）来同时买到两者。当每一个请求的工作量远远超过这笔代价时，它是值得的；否则就是一种浪费。

## 实现要点

- **为队列设定上限并暴露它的深度。** 队列深度是同步层规模不足的唯一最佳指标。对它发出告警。
- **根据工作来确定工作者池的大小。** 对于 CPU 密集型的工作，大约每个核心一个工作者，并为事件循环留出一个。对于阻塞的 I/O，更多的工作者，受限于下游系统所能容忍的程度。
- **让异步层保持精简。** 如果一个解析步骤变得繁重（比如说，对一个非常大的请求体进行 `JSON.parse`），也把它移到边界的另一侧。
- **复制还是共享。** `postMessage` 使用结构化克隆；对于大的二进制负载，转移一个 `ArrayBuffer` 而不是复制它。
- **处理工作者崩溃。** 拒绝进行中的作业，替换这个工作者，并继续分发，就像 `spawn` 在 `error` 时所做的那样。
- **变体。** 当同步一侧是一个单一的串行化服务时，排队层可以是一个[主动对象](../主动对象/)；当作业相互独立时，可以是一个[线程池](../线程池/)。异步一侧可以是一个反应器（就绪事件）或一个前摄器（已完成的操作）。

## 已知应用

- 操作系统内核，这是 POSA2 中最初的例子：中断处理程序构成异步层，发起阻塞系统调用的用户进程构成同步层，而诸如套接字队列之类的内核缓冲区位于它们之间。
- Node.js 在一个事件循环上运行 JavaScript，同时 libuv 在一个单独的线程池上执行阻塞的文件系统、DNS 和加密操作。
- 诸如 Tomcat 之类的 Java servlet 容器用 NIO 选择器接受连接，然后把每一个请求分发给一个运行阻塞 servlet 的工作者线程。
- Matt Welsh 及其同事的 SEDA（分阶段事件驱动架构）研究把这个思想推广为由队列连接起来的一连串事件驱动阶段。

## 相关模式

- [反应器](../反应器/)：异步层的一种常见实现，由就绪事件驱动。
- [前摄器](../前摄器/)：一种替代的异步层，由完成事件驱动。
- [主动对象](../主动对象/)：可以充当只有一个同步消费者的排队层。
- [线程池](../线程池/)：同步层的通常形态。
- [生产者-消费者](../生产者-消费者/)：排队层是一个生产者-消费者缓冲区。
- [领导者-追随者](../领导者-追随者/)：一种延迟更低的替代方案，它去掉了检测事件与处理事件之间的队列。
- [事件循环](../事件循环/)：异步层之下的运行时机制。
- [基于队列的负载均衡](../基于队列的负载均衡/)：在分布式服务规模上的同一个思想，以一个持久化的代理作为队列。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> 第 5 章介绍了半同步/半异步。
- Douglas C. Schmidt 和 Charles D. Cranor，“Half-Sync/Half-Async: An Architectural Pattern for Efficient and Well-structured Concurrent I/O”，载于 *Pattern Languages of Program Design 2*，John Vlissides、James Coplien 和 Norman Kerth（编），Addison-Wesley，1996 年。
- Douglas C. Schmidt，“Half Sync/Half Async”，POSA2 章节草稿。<https://www.dre.vanderbilt.edu/~schmidt/PDF/HS-HA.pdf>
- Matt Welsh、David Culler 和 Eric Brewer，“SEDA: An Architecture for Well-Conditioned, Scalable Internet Services”，载于 *Proceedings of the 18th ACM Symposium on Operating Systems Principles*（SOSP），2001 年。
- libuv 文档，“Design overview”。<https://docs.libuv.org/en/v1.x/design.html>
- Node.js 文档，“Worker threads”。<https://nodejs.org/api/worker_threads.html>
- Node.js，“The Node.js Event Loop”。<https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- Wikipedia，“Staged event-driven architecture”。<https://en.wikipedia.org/wiki/Staged_event-driven_architecture>
