---
title: 环形缓冲区
slug: 环形缓冲区
category: concurrency
kind: pattern
summary: 把一个有界队列存储在一个固定的、预先分配的数组中，它的读取位置和写入位置会回绕，使数据在生产者和消费者之间流动而无需分配或加锁。
aliases:
  - 循环缓冲区
  - 循环队列
  - Circular buffer
  - Circular queue
  - Cyclic buffer
tags:
  - concurrency
  - data-structures
  - low-latency
  - lock-free
related:
  - 生产者-消费者
  - 背压
  - 对象池模式
  - 基于队列的负载均衡
  - 减载
  - 分段日志
  - 事件循环
---
# 环形缓冲区

## 概要

一个环形缓冲区是一个被用作队列的固定大小的数组。一个写入位置和一个读取位置绕着数组相互追逐，当它们到达末尾时会回绕到开头。因为内存只分配一次，而每一个位置都只有一个所有者，所以一个环形缓冲区在一个生产者和一个消费者之间传递数据时不需要分配，不产生垃圾，并且在单生产者、单消费者的情况下不需要锁。

## 别名

循环缓冲区（circular buffer）、循环队列（circular queue）、cyclic buffer，以及在 LMAX Disruptor 中简单地称为“环”（the ring）。

## 意图

提供一个有界的先进先出（FIFO）通道，它的操作是常数时间的，内存使用是可预测的，并且写入的一方与读取的一方之间的协调最少。

## 问题

一个交易网关从一个交易所的数据源接收市场价格更新，每秒多达数十万条，并把它们交给一个在另一个线程上运行的风险引擎。第一个实现使用一个由互斥锁保护的链表队列。在负载之下，有三件事出了问题。

每一次更新都会分配一个链表节点，所以垃圾回收器不停地运行，并造成几十毫秒的停顿，这在交易中简直是永恒。互斥锁在每一次更新时都会发生竞争，所以生产者和消费者花在交接锁上的时间比花在工作上的还多。而且队列是无界的：当风险引擎在一次突发期间落后时，队列会一直增长，直到进程耗尽内存，而那时其中的数据早就已经没有用了。

同样的形态也会出现在更小的场景中。一个度量组件想要“最近的 1,000 个请求延迟”来进行百分位数计算。一个用 `push` 增长、用 `shift` 修剪的数组在每一次修剪时都会复制元素，而一个无界的列表会泄漏。

## 背景与制约因素

- **吞吐量和延迟都很紧张。** 在高速率下，每一项的代价，包括分配和锁的交接，占据了主导。
- **内存必须是有界的。** 一个可以无限制增长的队列会把一个缓慢的消费者变成一次故障。
- **速率在突发中会有差异。** 生产者和消费者以大致相同的平均速率运行，但不是在同一时刻，所以需要一些缓冲。
- **竞争代价很高。** 共享的计数器和锁会让缓存行在处理器核心之间来回弹跳，而由此产生的[缓存一致性](https://en.wikipedia.org/wiki/Cache_coherence)流量会让两方都变慢。
- **溢出需要一个策略。** 当缓冲区已满时，必须有人决定是等待、丢弃最新的项，还是覆盖最旧的项。
- **硬件会奖励顺序访问。** 遍历一个连续的数组，对缓存和预取器来说远比追逐链表指针友好。

## 解决方案

一次性地分配一个固定容量的数组。保存两个计数器：`head`，即曾经写入过的项的数量，以及 `tail`，即曾经读取过的项的数量。一个计数器值所对应的槽是 `counter mod capacity`。当容量是[2 的幂](https://en.wikipedia.org/wiki/Power_of_two)时，这只是与 `capacity - 1` 进行一次按位与运算。

- 当 `head === tail` 时为**空**。
- 当 `head - tail === capacity` 时为**满**。
- **写入**：如果未满，就存储到槽 `head & mask` 中，然后推进 `head`。
- **读取**：如果非空，就从槽 `tail & mask` 中加载，然后推进 `tail`。

使用不断增长的计数器，而不是会回绕的索引，避免了经典的歧义，即 `head === tail` 既可能意味着空也可能意味着满，并且不会浪费任何槽。

参与者有：

- **存储**：预先分配的槽数组，理想情况下持有的是值或可重用的记录，而不是新分配的对象。
- **生产者**：`head` 唯一的写入者（在单生产者的情况下）。
- **消费者**：`tail` 唯一的写入者（在单消费者的情况下）。
- **溢出策略**：阻塞、拒绝或者覆盖最旧的条目。

在单生产者、单消费者（SPSC）的情况下，每一个计数器都恰好只有一个写入者，所以不需要锁。生产者先写入槽，然后用一次释放存储发布新的 `head`；消费者在读取槽之前用一次获取加载读取 `head`。多个生产者或消费者需要一个原子的占用步骤，例如在计数器上进行比较并交换，这正是 LMAX Disruptor 的多生产者序列器所做的事情。

一个环形缓冲区是实现一个有界队列的数据结构。它是单个进程中[生产者-消费者](../生产者-消费者/)设计内部最常见的引擎，而[基于队列的负载均衡](../基于队列的负载均衡/)则用一个持久化的消息代理在服务之间应用同样的缓冲思想。

## 结构

```mermaid
flowchart LR
    S0[slot 0] --> S1[slot 1] --> S2[slot 2] --> S3[slot 3]
    S3 --> S4[slot 4] --> S5[slot 5] --> S6[slot 6] --> S7[slot 7]
    S7 -- wraps --> S0
    Consumer([consumer reads at tail]) -.-> S2
    Producer([producer writes at head]) -.-> S6
```

八个槽形成一个环。槽 2 到 5 持有未读的项：消费者接下来将读取槽 2，而生产者接下来将写入槽 6。两者都按顺时针方向移动。当生产者从后面追上消费者时，缓冲区已满，溢出策略开始生效；当消费者追上生产者时，缓冲区为空。

## 示例

第一个示例是一个可以选择溢出策略的通用环形缓冲区。在这里，它为百分位数报告保存一个最近结账延迟的滑动窗口，并在已满时覆盖最旧的样本。

```typescript
type OverflowPolicy = "reject" | "overwrite-oldest";

export class RingBuffer<T> {
  private readonly slots: (T | undefined)[];
  private readonly mask: number;
  private head = 0; // total writes
  private tail = 0; // total reads

  constructor(capacity: number, private readonly policy: OverflowPolicy = "reject") {
    if (!Number.isInteger(capacity) || capacity < 1 || (capacity & (capacity - 1)) !== 0) {
      throw new RangeError("capacity must be a positive power of two");
    }
    this.slots = new Array<T | undefined>(capacity);
    this.mask = capacity - 1;
  }

  get size(): number { return this.head - this.tail; }
  get capacity(): number { return this.mask + 1; }

  push(item: T): boolean {
    if (this.size === this.capacity) {
      if (this.policy === "reject") return false;
      this.tail++; // drop the oldest to make room
    }
    this.slots[this.head & this.mask] = item;
    this.head++;
    return true;
  }

  shift(): T | undefined {
    if (this.size === 0) return undefined;
    const index = this.tail & this.mask;
    const item = this.slots[index];
    this.slots[index] = undefined; // let the garbage collector reclaim it
    this.tail++;
    return item;
  }

  *[Symbol.iterator](): IterableIterator<T> {
    for (let i = this.tail; i < this.head; i++) yield this.slots[i & this.mask] as T;
  }
}

const checkoutLatencyMs = new RingBuffer<number>(1024, "overwrite-oldest");

export function recordCheckoutLatency(ms: number): void {
  checkoutLatencyMs.push(ms);
}

export function latencyPercentile(p: number): number | undefined {
  const sorted = [...checkoutLatencyMs].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : undefined;
}
```

JavaScript 的数字在 2^53 以内都是精确的整数，所以这里普通的计数器在实践中不会溢出。

第二个示例是交易的场景：一个位于 `SharedArrayBuffer` 中的无锁 SPSC 环，在读取交易所数据源的主线程与运行风险检查的一个工作者线程之间共享。每一个槽都是一个由四个数字组成的固定记录，所以每一次价格变动都不会分配任何东西。计数器是 32 位的并且会回绕，这是安全的，因为差值 `head - tail` 是用 32 位算术计算的，而容量远远低于 2^31。

```typescript
// tick-ring.ts
const HEAD = 0;
const TAIL = 1;
const FIELDS = 4; // instrumentId, price, quantity, timestampMs

export interface Tick { instrumentId: number; price: number; quantity: number; timestampMs: number }

export class TickRing {
  private readonly indices: Int32Array;
  private readonly data: Float64Array;
  private readonly mask: number;

  static allocate(capacity: number): SharedArrayBuffer {
    if ((capacity & (capacity - 1)) !== 0) throw new RangeError("capacity must be a power of two");
    // 8 bytes of counters, padded to 64 so the data starts on its own cache line.
    return new SharedArrayBuffer(64 + capacity * FIELDS * Float64Array.BYTES_PER_ELEMENT);
  }

  constructor(buffer: SharedArrayBuffer) {
    this.indices = new Int32Array(buffer, 0, 2);
    this.data = new Float64Array(buffer, 64);
    this.mask = this.data.length / FIELDS - 1;
  }

  /** Producer side only. Returns false when full, so the caller chooses the overflow policy. */
  tryPush(tick: Tick): boolean {
    const head = Atomics.load(this.indices, HEAD);
    const tail = Atomics.load(this.indices, TAIL);
    if (((head - tail) | 0) > this.mask) return false;
    const base = (head & this.mask) * FIELDS;
    this.data[base] = tick.instrumentId;
    this.data[base + 1] = tick.price;
    this.data[base + 2] = tick.quantity;
    this.data[base + 3] = tick.timestampMs;
    Atomics.store(this.indices, HEAD, (head + 1) | 0); // publish only after the slot is written
    Atomics.notify(this.indices, HEAD);
    return true;
  }

  /** Consumer side only. Fills `out` to avoid allocating. */
  tryPop(out: Tick): boolean {
    const tail = Atomics.load(this.indices, TAIL);
    if (Atomics.load(this.indices, HEAD) === tail) return false;
    const base = (tail & this.mask) * FIELDS;
    out.instrumentId = this.data[base]!;
    out.price = this.data[base + 1]!;
    out.quantity = this.data[base + 2]!;
    out.timestampMs = this.data[base + 3]!;
    Atomics.store(this.indices, TAIL, (tail + 1) | 0); // hand the slot back to the producer
    return true;
  }

  /** Consumer side, worker threads only: sleep until the producer publishes. */
  waitForData(timeoutMs: number): void {
    Atomics.wait(this.indices, HEAD, Atomics.load(this.indices, TAIL), timeoutMs);
  }
}
```

```typescript
// main.ts: the producer
import { Worker } from "node:worker_threads";
import { TickRing, type Tick } from "./tick-ring.js";

const buffer = TickRing.allocate(65_536);
const ring = new TickRing(buffer);
const risk = new Worker(new URL("./risk-worker.js", import.meta.url), { workerData: buffer });
let dropped = 0;

export function onExchangeTick(tick: Tick): void {
  if (!ring.tryPush(tick)) dropped++; // shed load; stale prices are worthless anyway
}

risk.on("error", (error) => console.error("risk worker failed", error, { dropped }));
```

```typescript
// risk-worker.ts: the consumer
import { workerData } from "node:worker_threads";
import { TickRing, type Tick } from "./tick-ring.js";

const ring = new TickRing(workerData as SharedArrayBuffer);
const tick: Tick = { instrumentId: 0, price: 0, quantity: 0, timestampMs: 0 };

for (;;) {
  while (ring.tryPop(tick)) checkExposure(tick);
  ring.waitForData(50);
}

declare function checkExposure(tick: Tick): void;
```

缓冲区已满时的策略是一个业务决策。对于市场数据，丢弃一次价格变动并对它进行计数，比阻塞数据源读取者更好。对于订单，你会改为阻塞，或者对发送方应用[背压](../背压/)。

## 何时使用

- 一个生产者与一个消费者之间的有界 FIFO，尤其是跨越线程时，在那里分配和加锁的代价很重要。
- 最近数据的滑动窗口：最近 N 行日志、度量样本或撤销步骤。
- 流式 I/O，例如音频样本、网络数据包和串口字节，其中一个设备和一个程序以不同的节奏运行。
- 必须通过重用预先分配的槽来避免垃圾回收停顿的低延迟系统。
- 通过共享内存在内核与用户空间之间，或者在硬件与驱动程序之间进行的通信。

## 何时不使用

- 队列必须是无界的，或者它的大小是不可预测的，并且每一项都必须被保留。一个环形缓冲区会强制你做出一个缓冲区已满时的决定。
- 项必须在一次崩溃之后存续下来，或者在不同机器上的进程之间共享。使用一个持久化的日志或消息代理；参见[分段日志](../分段日志/)和[基于队列的负载均衡](../基于队列的负载均衡/)。
- 项需要优先级排序或者随机移除。一个环形缓冲区是严格的 FIFO。
- 吞吐量适中，而一个标准库的并发队列已经满足了你的需要。一个手工构建的无锁环是需要你去掌管的微妙代码。
- 许多生产者和许多消费者在同一个环上竞争。没有一个精心设计的序列器，占用步骤就会成为瓶颈。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| O(1) 的压入和弹出，在设置之后没有分配 | 固定的容量必须预先选定 |
| 有界的内存把过载变成一个明确的决定 | 已满的缓冲区强制要求阻塞、丢弃或覆盖 |
| 在 SPSC 的情况下是无锁的 | 多生产者或多消费者的版本要难写对得多 |
| 对缓存友好的顺序访问 | 内存顺序缺陷很微妙，并且依赖于平台 |
| 简单的、被充分理解的数据结构 | 规模过大会浪费内存并隐藏缓慢的消费者；规模过小会丢失数据 |

核心矛盾在于容量与诚实之间。一个更大的环能吸收更长的突发，但会推迟一个缓慢的消费者变得可见的时刻，并为在其中等待的每一项增加延迟。一个更小的环让延迟保持在低水平，并能快速地暴露过载，代价是更频繁的溢出决策。根据你预期的突发而不是你能想象到的最坏突发来确定环的大小，并把一个已满的缓冲区当作应用[减载](../减载/)或背压的信号，而不是当作一个需要隐藏的错误。

## 实现要点

- **使用 2 的幂。** 掩码取代了除法，而计数器可以自然地回绕。
- **在写入之后发布。** 生产者必须在推进 `head` 之前写入槽，并使用释放顺序；消费者必须在读取槽之前用获取顺序读取 `head`。在 JavaScript 中，`Atomics.load` 和 `Atomics.store` 提供了这一点。
- **避免伪共享。** 在可以控制布局的语言中，把 `head` 和 `tail` 放在不同的缓存行上，使生产者和消费者不会让彼此的缓存失效。Disruptor 出于这个原因对它的序列计数器进行了填充；参见[伪共享](https://en.wikipedia.org/wiki/False_sharing)。
- **缓存另一方的计数器。** 一个生产者可以记住它最后一次看到的 `tail`，并只在环看起来已满时才重新加载它，从而节省跨核心的流量。
- **优先使用可重用的记录。** 在槽中存储预先分配的记录，就像 Disruptor 所做的那样，避免了为每一项创建一个新的对象。
- **选择一种等待策略。** 忙等待提供最低的延迟，但会耗尽一个核心；睡眠或阻塞节省电力，但会增加唤醒延迟。
- **测试回绕。** 在测试中让计数器从接近它们最大值的地方开始，以测试回绕，并运行检查序列号的长时间生产者-消费者压力测试。

## 已知应用

- LMAX Disruptor，一个来自 LMAX 交易所的 Java 库，使用一个由预先分配的事件组成的、带有填充的序列计数器的环形缓冲区；Apache Log4j 2 把它用于异步日志记录器。
- Linux `io_uring` 通过共享的提交环和完成环在应用程序与内核之间进行通信。
- Linux 内核提供了 `kfifo`，并为驱动程序记录了循环缓冲区的约定。
- 网络接口卡为发送和接收队列使用描述符环。
- 音频系统通过环形缓冲区在音频回调与应用程序之间传递样本数据。

## 相关模式

- [生产者-消费者](../生产者-消费者/)：协调模式；一个环形缓冲区是实现它的一种常见的有界队列。
- [背压](../背压/)：对于不能丢失的数据，一个已满的环通常应当触发的东西。
- [减载](../减载/)：当陈旧的数据毫无价值时，替代的溢出策略。
- [对象池模式](../对象池模式/)：共享了预先分配和重用内存、而不是为每一项进行分配的思想。
- [基于队列的负载均衡](../基于队列的负载均衡/)：在服务之间使用持久化队列的同一个缓冲思想。
- [分段日志](../分段日志/)：当项必须被保留和重放时，一个持久化的、只追加的替代方案。
- [事件循环](../事件循环/)：常常是一个环的消费者一方，在其他工作之间成批地排空它。

## 参考文献与延伸阅读

- Martin Thompson、Dave Farley、Michael Barker、Patricia Gee 和 Andrew Stewart，“Disruptor: High performance alternative to bounded queues for exchanging data between concurrent threads”，LMAX，2011 年。<https://lmax-exchange.github.io/disruptor/disruptor.html>
- LMAX Disruptor 项目网站。<https://lmax-exchange.github.io/disruptor/>
- Martin Fowler，“The LMAX Architecture”，martinfowler.com，2011 年。<https://martinfowler.com/articles/lmax.html>
- Linux 内核文档，“Circular Buffers”。<https://www.kernel.org/doc/html/latest/core-api/circular-buffers.html>
- Leslie Lamport，“Specifying Concurrent Program Modules”，*ACM Transactions on Programming Languages and Systems*，5(2)，1983 年。包含了经典的单生产者、单消费者循环队列。
- Maurice Herlihy 和 Nir Shavit，*The Art of Multiprocessor Programming*，Morgan Kaufmann，2008 年。介绍了有界队列和无锁队列。
- MDN Web Docs，“Atomics”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics>
- Wikipedia，“Circular buffer”。<https://en.wikipedia.org/wiki/Circular_buffer>
