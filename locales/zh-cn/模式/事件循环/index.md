---
title: 事件循环
slug: 事件循环
category: concurrency
kind: pattern
summary: 通过反复地等待下一个事件并把它的处理器运行到完成，在一个线程上运行许多并发的活动。
aliases:
  - 消息循环
  - 运行循环
  - 主循环
  - Message loop
  - Run loop
  - Main loop
tags:
  - concurrency
  - asynchronous-io
  - single-threaded
  - nodejs
related:
  - 反应器
  - 前摄器
  - 半同步-半异步
  - 线程池
  - future-与-promise
  - actor-模型
  - 背压
  - 主动对象
---
# 事件循环

## 概要

一个事件循环是一个单独的线程，它反复地等待某件事情发生（一个套接字变为可读、一个定时器触发、一个用户点击），挑选为那个事件注册的回调，并在处理下一个事件之前把它运行到完成。因为一次只有一个回调在运行，所以处理器之间永远不会为共享的内存而竞争，并且成千上万个缓慢的操作可以在不需要成千上万个线程的情况下处于进行中。

## 别名

消息循环或消息泵（Windows GUI 编程）、运行循环（Apple 平台）、主循环（GLib、游戏引擎）以及事件分派器。

## 意图

通过把每一个活动变成一系列短小的、非阻塞的、在其输入就绪时才被调度的步骤，在一个线程上处理大量并发的、大部分时间都在等待的活动。

## 问题

假设你为一家在线商店运行一个 API 网关。每一个请求会向后端服务发起三次调用，并把它生命周期的 95% 都花在等待网络上。在每个请求一个操作系统线程的情况下，10,000 个并发的购物者意味着 10,000 个线程，每一个都有它自己的栈（默认通常预留 1 MB），每一个都需要由内核进行调度。内存会耗尽，上下文切换会吃掉 CPU，而每一份共享的状态，例如一个缓存或一个连接池，都需要锁。这就是 Dan Kegel 在 1999 年描述的“C10K 问题”。

线程在大部分时间里什么也没做。它们之所以存在，只是为了记住每一个请求在开始等待时处于什么位置。如果你可以把那个“我刚才在哪里”存储在一个小对象中，而不是一整个线程栈中，并让一个线程在这 10,000 次等待中的任何一次完成时做出反应，你所需要的内存会少得多，而且根本不需要锁。

## 背景与制约因素

- **大部分工作都是在等待。** 网络服务、用户界面和文件服务器花在等待输入和输出（I/O）上的时间远远多于计算。
- **线程代价很高。** 每一个线程都要耗费栈内存、内核簿记以及上下文切换，而你能创建的数量是有限的。
- **共享的状态很难保护。** 抢占式的线程可能在任何地方交错，所以每一个共享的变量都需要同步，而每一把锁都会招致[死锁](https://en.wikipedia.org/wiki/Deadlock)。
- **操作系统提供了就绪通知。** 诸如 `epoll`、`kqueue` 和 I/O 完成端口之类的调用让一个线程可以同时在数千个源上等待。
- **延迟必须对每个人都保持在低水平。** 一个缓慢的处理器会推迟共享这个线程的其他每一个活动。
- **代码应当保持可读。** 把逻辑拆分为回调会让它分散开来；promise 和 `async`/`await` 的存在就是为了把它重新组合起来。

## 解决方案

专门用一个线程来运行一个包含以下步骤的循环：

1. 运行任何已经就绪的任务，一次一个，每一个都运行到完成。
2. 如果没有任何东西就绪，计算距离下一个定时器到期还有多久。
3. 在事件多路分解器中（例如 `epoll_wait`）最多阻塞那么长的时间，等待 I/O 就绪或完成。
4. 通过查找为每一个已到达的事件注册的回调，把它变成一个就绪的任务。
5. 重复，直到没有待处理的定时器、没有打开的 I/O 源，也没有排队的任务。

参与者有：

- **事件源**：套接字、文件、定时器、信号、用户输入，以及从其他线程投递过来的消息。
- **事件多路分解器**：同时在许多源上等待并报告哪些已经就绪的操作系统设施。
- **任务队列**：准备好运行的回调的有序列表。真实的循环常常有好几个带有优先级的队列。JavaScript 在每一个任务之后、取下一个任务之前，运行所有排队的微任务（promise 延续）。
- **定时器存储**：通常是一个按到期时间排序的最小堆。
- **处理器**：短小的、非阻塞的回调。一个需要等待的处理器会注册一个新的回调（或者进行 `await`，这做的是同一件事）然后返回。

黄金法则直接由此得出：永远不要阻塞循环。一个计算了 200 毫秒的处理器，或者进行了一次同步文件读取的处理器，会让其他每一个活动都停滞那么长的时间。

事件循环是目录中好几个模式之下的调度核心。[反应器](../反应器/)模式描述了一个循环如何对就绪事件进行多路分解并把它们分派给已注册的处理器；[前摄器](../前摄器/)模式描述了由操作系统执行 I/O、而循环分派完成事件的那种变体。事件循环本身是更宽泛的思想：一个线程，一个队列，运行到完成，无论事件源是什么。

## 结构

```mermaid
flowchart TD
    Start([loop start]) --> Ready{tasks ready?}
    Ready -- yes --> Run[run next task to completion]
    Run --> Micro[drain microtask queue]
    Micro --> Ready
    Ready -- no --> Alive{timers, I/O, or tasks pending?}
    Alive -- no --> Exit([exit])
    Alive -- yes --> Wait[block in demultiplexer until next timer or I/O event]
    Wait --> Enqueue[expired timers and I/O callbacks become ready tasks]
    Enqueue --> Ready
```

循环在两种模式之间交替。当有工作就绪时，它一个接一个地运行任务，在每一个任务之后排空微任务队列。当没有任何东西就绪时，它在多路分解器中睡眠，要么因为 I/O 到达，要么因为最早的定时器到期而醒来。每一次醒来都会把事件变成就绪的任务，然后循环继续。只有当没有任何东西可能再产生另一个事件时，循环才会退出。

## 示例

第一个示例是一个带有虚拟时间的小的、确定性的事件循环。它没有真正的 I/O，这让它在调度逻辑的测试中很有用，并且它展示了每一个活动部件：一个就绪队列、一个定时器堆、运行到完成，以及“睡眠到下一个定时器”这一步。

```typescript
type Task = () => void;

interface Timer {
  dueAt: number;
  task: Task;
  canceled: boolean;
}

export class VirtualEventLoop {
  private readonly ready: Task[] = [];
  private readonly timers: Timer[] = []; // kept sorted; fine for tests, use a heap in production
  private clock = 0;

  now(): number {
    return this.clock;
  }

  post(task: Task): void {
    this.ready.push(task);
  }

  setTimeout(task: Task, delayMs: number): () => void {
    const timer: Timer = { dueAt: this.clock + Math.max(0, delayMs), task, canceled: false };
    // Insert after timers with the same due time, so equal timers fire in FIFO order.
    const index = this.timers.findIndex((t) => t.dueAt > timer.dueAt);
    this.timers.splice(index === -1 ? this.timers.length : index, 0, timer);
    return () => { timer.canceled = true; };
  }

  run(): void {
    for (;;) {
      while (this.ready.length > 0) {
        const task = this.ready.shift()!;
        try {
          task(); // run to completion; nothing else interleaves
        } catch (error) {
          console.error("unhandled error in task", error);
        }
      }
      const next = this.timers.shift();
      if (!next) return; // nothing can produce more work
      if (next.canceled) continue;
      this.clock = next.dueAt; // "sleep" until the earliest timer
      this.ready.push(next.task);
    }
  }
}

// Usage: a reservation hold that expires unless payment arrives first.
const loop = new VirtualEventLoop();
const holds = new Map<string, () => void>();

function holdSeat(seatId: string): void {
  const cancel = loop.setTimeout(() => {
    holds.delete(seatId);
    console.log(`${loop.now()} ms: hold on ${seatId} expired`);
  }, 15 * 60_000);
  holds.set(seatId, cancel);
}

function paymentReceived(seatId: string): void {
  holds.get(seatId)?.();
  holds.delete(seatId);
  console.log(`${loop.now()} ms: ${seatId} paid`);
}

loop.post(() => holdSeat("12A"));
loop.post(() => holdSeat("12B"));
loop.setTimeout(() => paymentReceived("12A"), 4 * 60_000);
loop.run();
// 240000 ms: 12A paid
// 900000 ms: hold on 12B expired
```

注意 `holds` 是一个没有锁的普通 `Map`。每一个任务都是单独运行的，所以 `paymentReceived` 中的先读取后删除不可能被打断。

第二个示例是尊重循环的日常 Node.js 代码。为一个大型商品目录定价是 CPU 工作，所以这个函数在数据块之间让出给循环，让健康检查和其他请求得以通过。一个延迟直方图报告任务等待循环的时间有多长，这是判断这条规则是否被违反的唯一最佳度量。

```typescript
import { setImmediate as yieldToLoop } from "node:timers/promises";
import { monitorEventLoopDelay } from "node:perf_hooks";

interface Product { sku: string; baseCents: number; category: string }
interface PriceRule { category: string; multiplier: number }

export async function repriceCatalog(
  products: readonly Product[],
  rules: readonly PriceRule[],
  signal?: AbortSignal,
): Promise<Map<string, number>> {
  const bySku = new Map<string, number>();
  const multiplier = new Map(rules.map((r) => [r.category, r.multiplier]));
  const chunkSize = 5_000;

  for (let start = 0; start < products.length; start += chunkSize) {
    signal?.throwIfAborted();
    for (const p of products.slice(start, start + chunkSize)) {
      bySku.set(p.sku, Math.round(p.baseCents * (multiplier.get(p.category) ?? 1)));
    }
    await yieldToLoop(); // let queued I/O callbacks run before the next chunk
  }
  return bySku;
}

const lag = monitorEventLoopDelay({ resolution: 20 });
lag.enable();
setInterval(() => {
  const p99Ms = lag.percentile(99) / 1e6;
  if (p99Ms > 100) console.warn(`event loop p99 delay ${p99Ms.toFixed(1)} ms`);
  lag.reset();
}, 10_000).unref();
```

## 何时使用

- 其请求大部分都在等待网络、数据库或其他服务的服务器：API 网关、代理、聊天和通知服务器。
- 用户界面，其中一个线程必须拥有组件，并对输入、定时器和重绘请求做出反应。
- 需要许多并发的定时器、连接或订阅，但只需要很少的并行计算的程序。
- 受益于简单的共享状态的代码：没有锁的缓存、内存中的会话表和计数器。
- 线程稀缺或不可用的嵌入式和资源受限的系统。

## 何时不使用

- CPU 繁重的工作，例如图像处理、压缩或者大型报表生成。把它移到一个[线程池](../线程池/)或工作者进程中，并让循环只进行协调。
- 依赖于阻塞库的代码库，例如一个同步的数据库驱动。一次阻塞调用就会冻结整个循环。[半同步-半异步](../半同步-半异步/)模式在这两个世界之间架起了桥梁。
- 在一个进程中需要好几个核心、并且共享大量状态的工作负载。一个单独的循环只使用一个核心；横向扩展意味着多个进程或循环，每一个都有它自己的状态。
- 每个任务的硬性延迟保证。一个运行到完成的调度器无法抢占一个长时间的处理器。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 用很少的内存处理数万次并发的等待 | 一个阻塞的或缓慢的处理器会让一切停滞 |
| 同一个循环上的处理器之间没有数据竞争 | 每个循环使用一个核心；并行需要更多的进程或工作者 |
| 一个循环之内可预测的顺序让推理和测试变得更容易 | 即使有 `async`/`await`，逻辑也在每一个等待点被拆开 |
| 没有锁，所以没有由锁引起的死锁 | 不变量仍然可能在跨越 `await` 点时被破坏 |
| 创建一个新的并发活动非常廉价 | 无界的队列会隐藏过载，直到内存耗尽 |

核心矛盾在于简单性与隔离之间。一个事件循环让你在没有线程的情况下获得并发，这消除了一整类缺陷，但每一个活动都共享着同一个命运：最慢的处理器决定了每个人的延迟。你只有通过纪律才能保住这份好处：短小的处理器，各处都使用非阻塞的 API，把 CPU 工作卸载出去，并在生产中度量循环延迟。还要记住，“单线程”并不意味着“跨越 await 是原子的”。一次余额检查、一个 `await`，然后一次扣款，仍然可能与另一个请求的扣款交错进行。

## 实现要点

- **度量循环延迟。** Node 的 `monitorEventLoopDelay` 和浏览器的长任务观察器会告诉你处理器何时运行得太久了。根据高百分位数而不是平均值发出告警。
- **了解你的微任务。** 在 JavaScript 中，promise 回调在下一个定时器或 I/O 回调之前运行。一条递归的已兑现 promise 链可能会像一个忙循环那样让 I/O 饥饿。
- **为队列设定上限。** 如果没有任何东西进行反推，一个事件循环接受工作的速度会快于它完成工作的速度。应用[背压](../背压/)，例如暂停从一个套接字读取，直到可写的一侧排空。
- **先卸载，再重新汇合。** 把 CPU 工作发送给工作者线程，并把结果作为一个事件投递回来。那就是在循环边界上的[主动对象](../主动对象/)思想。
- **每个核心一个循环。** 在一个负载均衡器之后为每个核心运行一个进程，或者使用一个运行好几个循环、每一个循环都拥有它自己状态的运行时。
- **用虚拟时间进行测试。** 一个像第一个示例那样的确定性循环，或者你的测试运行器中的伪定时器，让超时逻辑可以在不睡眠的情况下进行测试。

## 已知应用

- Node.js 在一个由 libuv 提供的事件循环上运行 JavaScript，libuv 包装了 `epoll`、`kqueue` 和 I/O 完成端口。
- Web 浏览器在一个由 HTML Living Standard 定义的、带有任务队列和微任务队列的事件循环上运行每一个页面的 JavaScript。
- Python 的 `asyncio`、Rust 的 Tokio 运行时以及 Java 中的 Netty 都在事件循环之上构建它们的异步 I/O。
- nginx 和 Redis 用每个工作者一个的单线程事件循环来服务许多客户端。
- 桌面工具包使用运行循环：Win32 消息循环、Cocoa 的 `NSRunLoop`，以及 GTK 所使用的 GLib 主循环。

## 相关模式

- [反应器](../反应器/)：对就绪事件进行多路分解并把它们分派给处理器的特定设计；一个事件循环之内通常的引擎。
- [前摄器](../前摄器/)：为由操作系统异步执行的操作分派完成事件。
- [半同步-半异步](../半同步-半异步/)：把一个事件循环与一个阻塞的工作者池配对。
- [线程池](../线程池/)：CPU 繁重的或阻塞的工作的去处，使循环保持响应。
- [Future 与 Promise](../future-与-promise/)：让循环驱动的代码变得可读的抽象。
- [Actor 模型](../actor-模型/)：每一个 Actor 一次处理它邮箱中的一条消息，这就是每个 Actor 一个的微型事件循环。
- [背压](../背压/)：在负载之下让循环的队列保持有界。

## 参考文献与延伸阅读

- Wikipedia，“Event loop”。<https://en.wikipedia.org/wiki/Event_loop>
- Node.js 文档，“The Node.js Event Loop”。<https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- libuv 文档，“Design overview”。<https://docs.libuv.org/en/v1.x/design.html>
- WHATWG，HTML Living Standard，“Web application APIs”中的“Event loops”。<https://html.spec.whatwg.org/multipage/webappapis.html>
- MDN Web Docs，“JavaScript execution model”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model>
- Dan Kegel，“The C10K problem”。<http://www.kegel.com/c10k.html>
- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。介绍了反应器、前摄器和半同步/半异步。
- John Ousterhout，“Why Threads Are A Bad Idea (for most purposes)”，特邀报告，USENIX Annual Technical Conference，1996 年。
