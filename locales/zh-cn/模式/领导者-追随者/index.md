---
title: 领导者/追随者
slug: 领导者-追随者
category: concurrency
kind: pattern
summary: 一个线程池中的线程轮流担任那个等待下一个事件的唯一领导者；领导者在自己处理事件之前把领导权交给一个追随者，所以既没有队列，也没有线程之间的交接。
aliases:
  - 领导者/追随者
  - Leader/Follower
tags:
  - concurrency
  - posa2
  - thread-pool
  - networking
  - performance
related:
  - 半同步-半异步
  - 反应器
  - 线程池
  - 前摄器
  - 生产者-消费者
  - 工作窃取
  - 监视器对象
---
# 领导者/追随者

## 概要

领导者/追随者是一种用于从一组共享事件源中读取事件的服务器的并发模型。一个线程池中的线程轮流行事：恰好一个线程，即领导者，在事件源上等待。当一个事件到达时，领导者把正在等待的追随者之一提升为新的领导者，然后自己处理这个事件。因为检测到一个事件的线程也就是处理它的线程，所以它们之间没有队列，也没有数据在线程之间传递。

## 别名

领导者/追随者（Leader/Follower）。在这个目录中，它的 slug 带有一个 `-concurrency` 后缀，以便把它与分布式数据库中使用的领导者与追随者复制方案区分开来，后者与它同名，但解决的是一个不同的问题。

## 意图

通过让多个线程轮流检测、分解、分派和处理事件，让它们高效地共享一组事件源，同时避免把事件从一个线程交给另一个线程所带来的同步、数据复制和[上下文切换](https://en.wikipedia.org/wiki/Context_switch)。

## 问题

一家券商的订单网关通过几条长期存在的 TCP 连接接收来自交易台的订单。每一个订单都必须被解码，根据风险限额进行检查，并在一个严格的延迟预算之内被路由到一个交易所，这个预算在中位数上以微秒计，在尾部以几毫秒计。

第一个设计是很自然的：一个 I/O 线程从套接字中读取帧并把它们放进一个队列，而一个工作者线程池把它们取出来进行处理。这就是[半同步-半异步](../半同步-半异步/)，而且它是有效的。但性能分析显示，每一个订单的延迟中有很大一部分花在了队列本身上：锁住它，分配一个队列节点，唤醒一个正在睡眠的工作者，并把 CPU 切换到那个工作者上，而那个工作者随后又要把帧的字节调入它自己的 CPU 缓存，因为它们是在另一个核心上被读取的。

另一个显而易见的设计，让每一个工作者都直接在套接字上调用 `read`，会以另一种方式失败。两个读取同一个 TCP 流的线程会让字节交错，而当许多线程阻塞在同一个句柄上时，一个单独的事件可能会唤醒所有的线程（[惊群问题](https://en.wikipedia.org/wiki/Thundering_herd_problem)），而除了一个之外的所有线程又都会回去睡眠。

你需要一种方法，让许多线程在它们之间没有队列、并且不让它们相互践踏的情况下共享一组事件源。

## 背景与制约因素

- **交接会耗费延迟。** 一个事件每一次从一个线程传到另一个线程，都会增加加锁、分配、一次唤醒以及丢失的 [CPU 缓存](https://en.wikipedia.org/wiki/CPU_cache)局部性。
- **事件源常常不能被并发地读取。** 一个分帧的流、一个诸如 `select` 或 `epoll` 之类的多路分解器，或者一个消息代理会话，在同一时刻可能只能有一个读取者。
- **处理应当并行地运行。** 一旦一个事件被读取了，处理它不应当阻止下一个事件被读取。
- **为一个事件唤醒所有线程会浪费 CPU。** 在任何时刻都应当只有一个线程在事件源上等待。
- **线程的数量应当是有界的**，与连接的数量无关。

## 解决方案

保持一个固定的线程池，并给每一个线程三种可能的角色：

- **领导者**：唯一在句柄集合上等待的线程。当一个事件到达时，它取走这个事件，把一个追随者提升为领导者，然后变成一个处理者。
- **追随者**：等待成为领导者的线程。它们不触及事件源。
- **处理中**：一个正在处理它作为领导者时读取到的事件的线程。当它完成时，它会重新加入追随者（或者如果没有领导者，就立即成为领导者）。

其他的参与者有：

- **句柄集合**：领导者在其上等待的事件源（套接字、一个多路分解器、一个帧读取器）。
- **事件处理器**：处理一个事件的应用程序代码。
- **线程集合**：跟踪谁是领导者并让追随者等待提升的同步机制。它本质上是句柄集合上的一把锁，领导者一拿到一个事件就释放它，而不是在处理之后才释放。

关键的一步在于操作的顺序：检测事件，提升下一个领导者，然后进行处理。在处理之前进行提升，正是让下一个事件可以在这个事件被处理的同时被读取的原因；而在同一个线程中进行处理，正是去掉队列的原因。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Follower
    Follower --> Leader: promoted
    Leader --> Processing: event detected, promote a follower
    Processing --> Follower: done, a leader exists
    Processing --> Leader: done, no leader exists
```

每一个线程都在这三种状态之间循环。在任何时刻最多只有一个领导者。追随者排队等待提升。当领导者看到一个事件时，它提升下一个追随者并开始处理；如果事件已经处理完毕，而当前没有其他线程是领导者，这个线程可以立即接过领导权。

## 示例

这个 TypeScript 草图用共享一个长度前缀的 TCP 数据源的异步工作者实现了这个协议。帧读取器绝不能有两个并发的读取者，否则帧就会交错。领导权保护着读取器，并在一个帧被读取的那一刻就被释放，使路由一个订单永远不会推迟读取下一个订单。

```typescript
import { connect, type Socket } from "node:net";

interface FrameSource {
  readFrame(): Promise<Buffer | null>; // null means the stream ended
}

// Length-prefixed frames over TCP. Not safe for concurrent readers.
class SocketFrameSource implements FrameSource {
  private buffered = Buffer.alloc(0);
  private readonly chunks: AsyncIterator<Buffer>;

  constructor(socket: Socket) {
    this.chunks = socket[Symbol.asyncIterator]();
  }

  async readFrame(): Promise<Buffer | null> {
    for (;;) {
      if (this.buffered.length >= 4) {
        const length = this.buffered.readUInt32BE(0);
        if (this.buffered.length >= 4 + length) {
          const frame = this.buffered.subarray(4, 4 + length);
          this.buffered = this.buffered.subarray(4 + length);
          return frame;
        }
      }
      const { value, done } = await this.chunks.next();
      if (done) return null;
      this.buffered = Buffer.concat([this.buffered, value]);
    }
  }
}

type Handler<E> = (event: E, workerId: number) => Promise<void>;

export class LeaderFollowersPool {
  private leaderTaken = false;
  private readonly followers: Array<() => void> = [];
  private stopping = false;

  constructor(
    private readonly source: FrameSource,
    private readonly handler: Handler<Buffer>,
    private readonly size: number,
  ) {}

  run(): Promise<void> {
    const workers = Array.from({ length: this.size }, (_, id) => this.work(id));
    return Promise.all(workers).then(() => undefined);
  }

  private async becomeLeader(): Promise<void> {
    if (!this.leaderTaken) {
      this.leaderTaken = true;
      return;
    }
    await new Promise<void>((resolve) => this.followers.push(resolve)); // wait as a follower
  }

  // Hand leadership directly to the next follower so no one can slip in between.
  private promoteNewLeader(): void {
    const next = this.followers.shift();
    if (next) next();
    else this.leaderTaken = false;
  }

  private async work(workerId: number): Promise<void> {
    while (true) {
      await this.becomeLeader();
      if (this.stopping) {
        this.promoteNewLeader(); // pass the shutdown along the line
        return;
      }

      let frame: Buffer | null;
      try {
        frame = await this.source.readFrame();
      } catch (error) {
        console.error("feed read failed", error);
        frame = null;
      }
      if (frame === null) this.stopping = true;
      this.promoteNewLeader(); // before processing: the next frame can be read now
      if (frame === null) return;

      try {
        await this.handler(frame, workerId); // processed by the thread that read it
      } catch (error) {
        console.error(`worker ${workerId}: order failed`, error);
      }
    }
  }
}
```

为订单网关使用这个池：

```typescript
interface Order { clientOrderId: string; symbol: string; side: "buy" | "sell"; quantity: number; limitPrice: number }

declare const riskLimits: { check(order: Order): Promise<void> };
declare const exchangeRouter: { route(order: Order): Promise<string> };

const feed = connect({ host: "desk-feed.internal", port: 9400 });
await new Promise<void>((resolve, reject) => feed.once("connect", resolve).once("error", reject));

const pool = new LeaderFollowersPool(
  new SocketFrameSource(feed),
  async (frame, workerId) => {
    const order = JSON.parse(frame.toString("utf8")) as Order;
    await riskLimits.check(order);
    const venueOrderId = await exchangeRouter.route(order);
    console.log(`worker ${workerId}: ${order.clientOrderId} -> ${venueOrderId}`);
  },
  8,
);

await pool.run(); // resolves when the feed closes and every worker has finished
```

关于这个示例展示了什么、没有展示什么的说明。在一个单一的 JavaScript 事件循环上，“线程”是异步任务，所以协议是正确的（同一时刻只有一个读取者，处理与读取重叠，没有帧的队列），但主要的好处，即避免操作系统线程之间的交接并让数据保持在一个核心的缓存中，需要真正的线程。在 Java、C++、Rust 或 Go 中，同样的结构使用一个互斥锁和条件变量来实现 `becomeLeader` 和 `promoteNewLeader`，而领导者会阻塞在 `epoll_wait` 或 `select` 中，而不是 `readFrame` 中。

## 何时使用

- 一个带有真正的操作系统线程的服务器处理许多短的请求，而性能分析显示 I/O 线程与工作者线程之间的队列占了延迟中可度量的一部分。
- 事件源必须在同一时刻只由一个线程读取或分解，但处理可以并行地运行。
- 你希望有一个有界数量的线程，并且在热路径上没有每个事件的分配。
- 事件是相互独立的，可以由接收到它们的任何线程处理到完成。

## 何时不使用

- 请求很长或者是 CPU 繁重的。这时交接的代价只是噪声，而[半同步-半异步](../半同步-半异步/)更易于构建、观察和调优。
- 你需要在读取与处理之间进行缓冲，例如为了吸收突发或应用优先级。领导者/追随者没有可以用来缓冲的队列。
- 一个连接上的事件必须按顺序处理。两个连续的帧可能会被不同的线程并发地处理；你需要在此之上再加上按连接的串行化。
- 你的运行时是一个带有非阻塞 I/O 的单一事件循环。一个[反应器](../反应器/)能以更少的机制完成这项工作。
- 操作系统已经会把每一个事件交给恰好一个正在等待的线程，就像完成端口那样。一个基于那种机制的[前摄器](../前摄器/)可以免费地获得同样的好处。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每个事件都没有队列、没有分配，也没有线程交接 | 比一个由队列供给的线程池更难以正确地实现 |
| 事件数据保持在读取它的那个线程的 CPU 缓存中 | 没有缓冲，所以没有优先级排序或突发平滑 |
| 避免了惊群：只有领导者在事件源上等待 | 一个事件源上的事件之间的顺序会丢失 |
| 有界的线程数量，与连接数量无关 | 提升本身需要同步，这可能会变成一个热点 |
| 适用于任何只允许一个等待者的多路分解器 | 更难观察：没有可以绘制图表的队列深度 |

核心矛盾在于原始效率与灵活性之间。去掉队列去掉了它的代价，也去掉了它的好处：吸收突发的缓冲区、度量积压的地方，以及让两半可以被分别调优的解耦。当你已经度量出交接很重要时，选择领导者/追随者；否则就选择半同步/半异步。

## 实现要点

- **总是在处理之前进行提升。** 如果领导者先进行处理，这个模式就会退化为一个线程完成所有的工作。
- **直接移交领导权。** 在 `promoteNewLeader` 内部把新的领导者标记为已选定，就像示例通过保持 `leaderTaken` 被设置所做的那样。否则，一个刚完成工作的线程可能会在那个空隙中抢走领导权，而你就会有两个领导者。
- **在处理期间停用句柄。** 当句柄集合是一个覆盖许多套接字的多路分解器时，领导者必须暂停它正在服务的那个套接字（例如使用 `EPOLLONESHOT`），使新的领导者不会再次看到同一个就绪事件，然后在处理之后重新激活它。
- **通过传递接力棒来关闭。** 一个停止标志加上提升，让每一个正在等待的追随者醒来，看到这个标志，提升下一个，然后退出。
- **有意识地为池设定上限。** 如果每一个线程都在处理，就没有人在领导，也就没有事件被读取。确定池的大小，使在峰值时通常至少有一个线程是空闲的。

## 已知应用

- TAO 实时 CORBA 对象请求代理和 ACE 框架提供了领导者/追随者线程池；ACE 提供了一个把这个模式应用于一个反应器的 `ACE_TP_Reactor`。
- 最初的领导者/追随者论文用一个高吞吐量的联机事务处理（OLTP）系统的前端通信服务器来说明这个模式的动机，这与上面的订单网关是同样的形态。
- 许多在工作者线程之间共享一个 `epoll` 实例的高性能网络服务器，使用了一种领导者/追随者风格的交接，有时是通过 `EPOLLEXCLUSIVE` 或 `EPOLLONESHOT` 隐式地实现的。

## 相关模式

- [半同步-半异步](../半同步-半异步/)：基于队列的替代方案；更简单、更灵活，每个事件都有一次交接的代价。
- [反应器](../反应器/)：在一个线程中分解和分派事件；领导者/追随者让好几个线程轮流共享一个反应器的句柄集合。
- [前摄器](../前摄器/)：使用完成端口时，操作系统完成了领导者的工作，把每一次完成交给一个线程。
- [线程池](../线程池/)：领导者/追随者是一个线程池，在其中线程自己获取工作，而不是从一个队列中取得工作。
- [生产者-消费者](../生产者-消费者/)：领导者/追随者刻意避免的那种形态。
- [工作窃取](../工作窃取/)：另一种减少队列竞争的方式，通过给每一个线程它自己的队列。
- [监视器对象](../监视器对象/)：用真正的线程实现提升协议的通常方式。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> 第 5 章介绍了领导者/追随者。
- Douglas C. Schmidt、Carlos O'Ryan、Michael Kircher、Irfan Pyarali 和 Frank Buschmann，“Leader/Followers: A Design Pattern for Efficient Multi-threaded I/O Demultiplexing and Dispatching”，Pattern Languages of Programs 会议（PLoP），2000 年。<https://www.dre.vanderbilt.edu/~schmidt/PDF/lf.pdf>
- Douglas C. Schmidt 和 Stephen D. Huston，*C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*，Addison-Wesley，2002 年。
- Dan Kegel，“The C10K problem”。<http://www.kegel.com/c10k.html>
- Linux man-pages 项目，“epoll(7)”。<https://man7.org/linux/man-pages/man7/epoll.7.html>
- Wikipedia，“Thundering herd problem”。<https://en.wikipedia.org/wiki/Thundering_herd_problem>
