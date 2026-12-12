---
title: 生产者-消费者
slug: 生产者-消费者
category: concurrency
kind: pattern
summary: 用一个有界缓冲区把创建工作的代码与处理工作的代码解耦，使每一方都按自己的节奏运行，而快的一方在缓冲区已满或为空时等待。
aliases:
  - 有界缓冲区
  - 生产者-消费者队列
  - Bounded Buffer
  - Producer-Consumer Queue
tags:
  - concurrency
  - queues
  - backpressure
  - throughput
related:
  - 保护性暂挂
  - 背压
  - 竞争消费者
  - 基于队列的负载均衡
  - 线程池
  - 管道与过滤器
  - 环形缓冲区
  - 通信顺序进程
---
# 生产者-消费者

## 概要

生产者-消费者在创建工作项的活动与处理工作项的活动之间放置一个缓冲区。生产者把工作项加入缓冲区；消费者把它们取出来。一个*有界*缓冲区让生产者在它已满时等待，让消费者在它为空时等待，所以两方以不同的速度并发地运行，而任何一方都不会压垮另一方或者空转。它是并发编程中最古老的模式之一，至今仍然是线程池、日志流水线和数据导入的支柱。

## 别名

有界缓冲区（Bounded Buffer）、生产者-消费者队列（Producer-Consumer Queue）。Edsger Dijkstra 在 20 世纪 60 年代用它来说明引入[信号量](https://en.wikipedia.org/wiki/Semaphore_(programming))的动机，而它的教科书版本就是[生产者-消费者问题](https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem)。

## 意图

把工作的生产与它的消费分离开来，使两者都可以并发地、以它们自己的速率进行，并由一个有界缓冲区平滑短暂的突发，并在一方落后时施加背压。

## 问题

每天夜里，你的订单服务从一个市场合作伙伴那里导入前一天的订单。合作伙伴的 API 以每页 200 个的形式返回订单。每一个订单都必须被校验、映射到你的领域模型，并写入你的数据库，每个订单大约需要 15 毫秒。

第一个实现是一个简单的循环：获取一页，一个接一个地写入它的 200 个订单，获取下一页。在数据库工作时网络是空闲的，而在网络工作时数据库是空闲的。一次 400,000 个订单的导入需要将近两个小时。

第二个实现以它能达到的最快速度获取每一页，并为每一个订单发起一次数据库写入而不等待。导入在一分钟内很快，然后内存攀升到几千兆字节的待处理写入，数据库连接池被耗尽，而进程在中途因为内存不足错误而死掉，留下了导入了一半的一天的数据。

你需要获取与写入重叠进行，需要好几次写入并行地运行，还需要某个上限，限制获取者可以领先写入者多远。

## 背景与制约因素

- **生产与消费以不同的速率运行**，而且速率会随时间变化：一个缓慢的页面、一次数据库检查点、一批大订单的突发。
- **让两者重叠可以提高吞吐量**，因为任何一方都不必在另一方工作时空闲。
- **无界的缓冲是一个等待着某个缓慢日子的内存泄漏。** 如果生产者超过消费者的时间足够长，一个无界的队列会一直增长，直到进程死掉。
- **消费者可能需要独立地扩展**：一个生产者，许多消费者，或者反过来。
- **关闭必须是有序的。** 消费者需要知道何时不会再有工作项到来，而任何一方的一个错误都必须让另一方停止。
- **顺序可能重要，也可能不重要。** 多个消费者处理工作项的顺序相对于彼此是乱序的。

## 解决方案

引入一个有着固定容量的共享缓冲区，以及两个阻塞的操作：

- **put(item)**：如果缓冲区有空间，就加入这个工作项；如果它已满，就暂挂生产者，直到一个消费者移除了某个东西。
- **take()**：如果缓冲区中有工作项，就移除一个；如果它为空，就暂挂消费者，直到一个生产者加入了某个东西，或者直到缓冲区被关闭并被排空。

两个操作都是[保护性暂挂](../保护性暂挂/)：“未满”守卫着 `put`，“非空”守卫着 `take`。添加一个 **close** 操作，使生产者可以发出流结束的信号；消费者完成已被缓冲的内容，然后停止。

参与者有：

- **生产者**：创建工作项并 `put` 它们。它们对谁来消费一无所知。
- **有界缓冲区**：队列、它的容量以及等待逻辑。常常被实现为一个[循环缓冲区](https://en.wikipedia.org/wiki/Circular_buffer)。
- **消费者**：`take` 工作项并处理它们。它们对谁生产了它们一无所知。
- **协调者**：启动两方，在生产结束时关闭缓冲区，并传播失败。

容量是关键的调优旋钮。它决定了缓冲区可以吸收多大的突发性以及它可以持有多少内存，而且它正是一个缓慢的消费者让一个快速的生产者慢下来的机制：最简单形式的[背压](../背压/)。

## 结构

```mermaid
flowchart LR
    P[Producer: fetch partner pages] -->|put, waits when full| B[(Bounded buffer, capacity 500)]
    B -->|take, waits when empty| C1[Consumer 1: write order]
    B -->|take, waits when empty| C2[Consumer 2: write order]
    B -->|take, waits when empty| C3[Consumer 3: write order]
    B -->|take, waits when empty| C4[Consumer 4: write order]
    P -.->|close when done| B
```

生产者获取页面并把订单放入缓冲区，直到它容纳了 500 个；然后 `put` 暂挂生产者，直到消费者赶上来。四个消费者并发地取出订单，并把它们写入数据库。当生产者完成时，它关闭缓冲区。消费者排空剩下的内容，然后看到流的结束并退出。无论数据库变得多慢，在任何时刻都不会有超过 500 个订单在内存中等待。

## 示例

这个有界通道用大约 60 行代码实现了整个模式。当有一个正在等待的消费者时，它把工作项直接交给它，缓冲到它的容量为止，并在超出容量时暂挂生产者。

```typescript
export class ChannelClosedError extends Error {
  constructor(message = "channel is closed") {
    super(message);
    this.name = "ChannelClosedError";
  }
}

type PendingPut<T> = { item: T; resolve: () => void; reject: (error: Error) => void };

export class BoundedChannel<T> implements AsyncIterable<T> {
  private readonly buffer: T[] = [];
  private readonly takers: Array<(result: IteratorResult<T, undefined>) => void> = [];
  private readonly putters: PendingPut<T>[] = [];
  private closeReason: Error | undefined;
  private closed = false;

  constructor(private readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError("capacity must be >= 1");
  }

  put(item: T): Promise<void> {
    if (this.closed) return Promise.reject(this.closeReason ?? new ChannelClosedError());
    const taker = this.takers.shift();
    if (taker) {
      taker({ value: item, done: false }); // hand off directly to a waiting consumer
      return Promise.resolve();
    }
    if (this.buffer.length < this.capacity) {
      this.buffer.push(item);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => this.putters.push({ item, resolve, reject }));
  }

  take(): Promise<IteratorResult<T, undefined>> {
    if (this.buffer.length > 0) {
      const value = this.buffer.shift()!;
      const putter = this.putters.shift(); // room freed: admit one waiting producer
      if (putter) {
        this.buffer.push(putter.item);
        putter.resolve();
      }
      return Promise.resolve({ value, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.takers.push(resolve));
  }

  /** No more puts. Consumers drain the buffer, then finish. A reason marks an abnormal stop. */
  close(reason?: Error): void {
    if (this.closed) return;
    this.closed = true;
    this.closeReason = reason;
    for (const putter of this.putters.splice(0)) putter.reject(reason ?? new ChannelClosedError());
    for (const taker of this.takers.splice(0)) taker({ value: undefined, done: true });
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    for (;;) {
      const result = await this.take();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

夜间导入把一个生产者连接到四个消费者。如果一个消费者失败了，它会带着它的错误关闭通道，这会在生产者下一次 `put` 时让它停止，并揭示出真正的原因。

```typescript
interface PartnerOrder { externalId: string; placedAt: string; lines: { sku: string; qty: number }[] }
interface PartnerApi { pages(since: Date): AsyncIterable<{ orders: PartnerOrder[] }> }
interface OrderRepository { upsertFromPartner(order: PartnerOrder): Promise<void> }

export async function importPartnerOrders(
  partner: PartnerApi,
  orders: OrderRepository,
  since: Date,
  { consumers = 4, bufferSize = 500 } = {},
): Promise<{ imported: number }> {
  const channel = new BoundedChannel<PartnerOrder>(bufferSize);

  const produce = async (): Promise<void> => {
    try {
      for await (const page of partner.pages(since)) {
        for (const order of page.orders) await channel.put(order); // waits when the buffer is full
      }
      channel.close();
    } catch (error) {
      channel.close(error as Error);
      throw error;
    }
  };

  const consume = async (): Promise<number> => {
    let count = 0;
    try {
      for await (const order of channel) {
        await orders.upsertFromPartner(order); // idempotent on externalId, so a rerun is safe
        count++;
      }
    } catch (error) {
      channel.close(error as Error);
      throw error;
    }
    return count;
  };

  const [, ...counts] = await Promise.all([
    produce(),
    ...Array.from({ length: consumers }, () => consume()),
  ]);
  return { imported: counts.reduce((sum, n) => sum + n, 0) };
}

const result = await importPartnerOrders(partnerClient, orderRepository, startOfYesterday());
console.info(`imported ${result.imported} partner orders`);

declare const partnerClient: PartnerApi;
declare const orderRepository: OrderRepository;
declare function startOfYesterday(): Date;
```

有了四个消费者，数据库工作以四路并行运行，获取与写入重叠，而内存稳定在大约 500 个已缓冲的订单。过去需要两个小时的同一次导入，现在大约半个小时就能完成，受限于数据库而不是空闲时间。

## 何时使用

- 工作的两个阶段以不同的或可变的速度运行，而你希望它们重叠。
- 一方必须被独立地扩展：一个读取者为许多写入者提供输入，或者许多请求处理器为一个日志写入者提供输入。
- 你需要对进行中的工作设定一个硬性的限制，以保护内存或一个下游资源。
- 你希望平滑突发：一次短暂的生产高峰应当被吸收，而不是被丢弃或拒绝。
- 生产者不应当知道或在乎工作项是如何被处理的，或者由多少个工作者来处理。

## 何时不使用

- 生产者和消费者总是以相同的节奏运行，而工作很小。一次直接的函数调用更简单也更快。
- 工作项必须严格按顺序处理，而工作无法被分区。多个消费者会破坏顺序；一个单独的消费者可能比一个循环没有任何收益。（参见[单一更新队列](../单一更新队列/)，它是用于有序状态更新的单消费者变体。）
- 生产者和消费者位于不同的进程或服务中。使用一个带有[竞争消费者](../竞争消费者/)和[基于队列的负载均衡](../基于队列的负载均衡/)的消息代理；一个内存中的缓冲区会在崩溃时丢失一切。
- 工作必须在重启之后存续下来。内存中的缓冲区不是持久化的；使用一个持久化的队列或者[事务发件箱](../事务发件箱/)。
- 生产者绝不能等待，例如一条对延迟至关重要的请求路径。这时一个已满的缓冲区必须丢弃、拒绝或者削减，而不是阻塞；明确地决定那个策略。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让生产与消费重叠，提高了吞吐量 | 增加了一个组件、一个需要调优的容量以及关闭逻辑 |
| 有界的容量限制了内存并施加背压 | 一个已满的缓冲区会阻塞生产者，这可能会让上游的调用方感到意外 |
| 生产者和消费者独立地扩展和演进 | 多个消费者会丢失工作项之间的顺序 |
| 吸收短暂的突发而不丢弃工作 | 已被缓冲的工作项会在崩溃时丢失 |
| 简单、被充分理解，并且在每一个标准库中都可用 | 两方之间的错误传播需要深思熟虑的设计 |

核心矛盾在于缓冲区的大小。一个小的缓冲区让内存保持在低水平、让延迟可以预测，但它把两方紧密地耦合在一起，所以一方的任何小故障都会让另一方停滞。一个大的缓冲区让它们解耦并吸收长时间的突发，但它会把一个永久性地太慢的消费者隐藏起来，直到缓冲区满了为止，而且它会增加在崩溃时丢失的工作量以及工作项等待的时间。[利特尔法则](https://en.wikipedia.org/wiki/Little%27s_law)会有所帮助：缓冲区中工作项的平均数量等于到达速率乘以平均等待时间，所以根据你想要吸收的突发来选择容量，并把一个总是满的缓冲区当作你需要更多消费者、而不是更大缓冲区的信号。

## 实现要点

- **总是为缓冲区设定上限。** “无界”是这个模式中最常见的生产缺陷。Java 的 `LinkedBlockingQueue` 默认是无界的；传入一个容量。
- **决定缓冲区已满时的策略。** 阻塞生产者（就像这里一样），丢弃最新的，丢弃最旧的，或者带着一个错误拒绝。日志流水线常常会丢弃；财务导入会阻塞。
- **显式地发出结束信号。** 关闭通道，或者为每一个消费者放入一个“毒丸”哨兵，告诉消费者退出。没有它，它们会永远等待下去。
- **在两个方向上传播失败。** 一个失败的消费者必须让生产者停止，而一个失败的生产者必须让消费者停止。示例带着错误关闭通道，使每一方都看到同一个原因。
- **让消费者是幂等的。** 如果你重新运行一次失败的导入，在失败之前已被处理的工作项会再次到达；[幂等接收者](../幂等接收者/)让这变得无害。
- **关注队列深度。** 把缓冲区大小和生产者等待时间导出为度量；一个固定在容量上的缓冲区意味着消费者是瓶颈。
- **当你有线程时，使用库的版本。** Java 的 `BlockingQueue`、.NET 的 `System.Threading.Channels`、Go 的带缓冲通道以及 Python 的 `queue.Queue` 都正确地实现了这个模式。

## 已知应用

- Java 的 `java.util.concurrent.BlockingQueue` 实现（`ArrayBlockingQueue`、`LinkedBlockingQueue`）以及构建在它们之上的执行器。
- .NET 的 `System.Threading.Channels`，带有有界通道和可配置的已满模式策略。
- Go 的带缓冲通道，它按照[通信顺序进程](../通信顺序进程/)的传统，让生产者-消费者成为了一个语言原语。
- 带有 `maxsize` 的 Python `queue.Queue`。
- LMAX Disruptor，一个在生产者和消费者之间取代了队列的高性能[环形缓冲区](../环形缓冲区/)。
- 日志库的异步追加器，它们为一个后台写入线程缓冲日志事件。

## 相关模式

- [保护性暂挂](../保护性暂挂/)：`put` 和 `take` 背后的等待机制。
- [背压](../背压/)：通用的原则；一个有界缓冲区是它最简单的进程内形式。
- [线程池](../线程池/)：一个由任务组成的、带有一组固定的工作者消费者的生产者-消费者队列。
- [竞争消费者](../竞争消费者/)：跨进程的同一种形态，使用一个消息代理。
- [基于队列的负载均衡](../基于队列的负载均衡/)：一个保护服务免受负载高峰影响的持久化队列。
- [管道与过滤器](../管道与过滤器/)：把好几个生产者-消费者阶段串成一条流水线。
- [环形缓冲区](../环形缓冲区/)：一种固定大小的、常常是无锁的缓冲区实现。
- [通信顺序进程](../通信顺序进程/)：完全把并发建模为通过通道进行通信的进程。

## 参考文献与延伸阅读

- Edsger W. Dijkstra，“Cooperating Sequential Processes”，EWD 123，1965 年。<https://www.cs.utexas.edu/~EWD/transcriptions/EWD01xx/EWD123.html>
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年，第 5 章“Building Blocks”，关于阻塞队列和生产者-消费者模式。<https://jcip.net/>
- Doug Lea，*Concurrent Programming in Java: Design Principles and Patterns*，第 2 版，Addison-Wesley，1999 年。
- Oracle，“BlockingQueue”，Java SE 21 API 文档。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/BlockingQueue.html>
- Microsoft，“System.Threading.Channels library”，.NET 文档。<https://learn.microsoft.com/en-us/dotnet/core/extensions/channels>
- Python 文档，“queue: A synchronized queue class”。<https://docs.python.org/3/library/queue.html>
- Wikipedia，“Producer-consumer problem”。<https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
