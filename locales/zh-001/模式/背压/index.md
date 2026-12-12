---
title: 背压
slug: 背压
category: resilience
kind: pattern
summary: 通过有界的缓冲区和需求信号，让一个缓慢的消费者向一个快速的生产者施加反向压力，使生产者放慢速度，而不是压垮它。
aliases:
  - 反压
  - 流量控制
  - Back Pressure
  - Flow Control
tags:
  - flow-control
  - streaming
  - reactive
  - overload
related:
  - 减载
  - 节流
  - 限流
  - 基于队列的负载均衡
  - 生产者-消费者
  - 响应式系统
  - 流处理
---
# 背压

## 概要

背压是一个从消费者向上游传递到生产者的反馈信号，它说的是“放慢速度，我跟不上了”。它们之间的每一个缓冲区都是有界的，而当一个缓冲区满了时，生产者会等待（或者被告知请求更少），而不是堆积更多的工作。这样系统就会以它最慢的阶段的速度运行，而不会耗尽内存或悄无声息地丢弃数据。

## 别名

反压（Back pressure）、[流量控制](https://en.wikipedia.org/wiki/Flow_control_(data))（flow control）、需求信号（demand signaling）。Nygard 的 *Release It!* 把它称为 Create Back Pressure（制造背压）。

## 意图

当一个生产者生成工作的速度可以快于一个消费者处理它的速度时，通过为每一个队列设定边界，并把消费者的限制向回传播给生产者，让一条管道保持稳定。

## 问题

一个库存服务导入一家供应商的夜间产品数据源：一个 4 GB 的文件，大约有 1,200 万行。第一个版本以磁盘允许的最快速度读取文件，并在不等待的情况下为每一行调用 `saveProduct`。读取的速度大约是每秒 200,000 行。数据库每秒大约接受 3,000 次更新插入。

在几秒钟之内，就有了数以百万计的待处理 Promise，每一个都持有一个被解析的产品对象，以及一个正在等待一个连接的数据库请求。内存增长到超过 6 GB，进程被操作系统杀死了。重试从头开始，并以同样的方式失败。

通常的第一个解决办法，“在中间加一个更大的队列”，只是转移了问题。在一个快速的生产者和一个缓慢的消费者之间的一个无界队列总是会增长，直到有什么东西崩溃为止，因为两个速率之间的差距永远不会消失。同样的失败也会出现在以快于写入数据库的速度从一个消息代理读取消息的服务中、为缓慢的移动客户端缓冲消息的 WebSocket 服务器中，以及向一个更慢的邻居扇出请求的微服务中。

## 背景与制约因素

- **速率各不相同，并且会波动。** 生产者和消费者很少以同样的速度运行，而消费者的速度会随着它自己的依赖上的负载而变化。
- **内存是有限的。** 每一个被缓冲的项目都要耗费内存；在持续的过载之下，一个无界的缓冲区就是一次缓慢的内存泄漏。
- **缓冲区会掩盖问题。** 一个大的缓冲区能很好地吸收突发，然后增加巨大的延迟，网络领域把这个问题称为[缓冲区膨胀](https://en.wikipedia.org/wiki/Bufferbloat)（bufferbloat）。
- **有些生产者可以等待，有些不能。** 一个文件读取器可以无限期地暂停；一个发出遥测数据的传感器或者一个点击按钮的用户则不能。
- **信号必须跨越边界。** 在一个进程之内，等待一个 Promise 就足够了。跨越一个网络，放慢速度的信号必须是协议的一部分。
- **吞吐量仍然很重要。** 过于激进地让生产者放慢速度，会让消费者闲置。

## 解决方案

用一个有界的交接取代每一个无界的交接，并让边界能够进行沟通。有两种主要的风格：

- **阻塞式或等待式推送。** 生产者推送到一个有界的缓冲区中。当缓冲区满了时，推送直到有空间被释放出来才会完成。在异步代码中，`await channel.send(item)` 只是需要更长的时间。生产者在没有任何显式协议的情况下放慢了速度。
- **拉取式或需求驱动式。** 消费者告诉生产者它准备好接收多少个项目（“给我发 64 个”），而生产者发送的永远不能超过未完成的需求。这是 [Reactive Streams](https://en.wikipedia.org/wiki/Reactive_Streams) 的模型，其中一个订阅者调用 `request(n)`，也是 TCP 和 HTTP/2 中基于信用的窗口的模型。

参与者有：

- **生产者**：生成工作，并通过等待或者只发送被请求的东西来尊重信号。
- **有界缓冲区**：持有有限数量的项目，以平滑短暂的突发。
- **消费者**：以它自然的节奏处理项目，并发出容量信号，要么通过排空缓冲区隐式地发出，要么通过需求显式地发出。
- **溢出策略**：当一个生产者无法放慢速度时会发生什么。选项有丢弃（最新的或最老的）、采样、聚合或失败。显式地选择它是这个模式的一部分。

背压与它的相邻模式的区别在于决策位于何处，以及工作会发生什么。在[减载](../减载/)中，一个过载的服务器会丢弃请求；有了背压，工作会被保留，而生产者会被放慢。[限流](../限流/)和[节流](../节流/)施加一个事先选定的固定预算；背压则跟随消费者实际的、不断变化的容量。[基于队列的负载均衡](../基于队列的负载均衡/)在一个持久的队列中吸收突发，并且只有当那个队列被按照自己的节奏拉取的消费者排空时才能很好地工作，而这正是应用在消费者一侧的背压。

## 结构

```mermaid
sequenceDiagram
    participant P as Producer
    participant B as Bounded buffer (capacity 3)
    participant C as Consumer
    P->>B: send(item 1..3)
    Note over B: buffer full
    P->>B: send(item 4)
    Note over P: send awaits
    C->>B: take()
    B-->>C: item 1
    B-->>P: send(item 4) completes
    C->>B: request more when ready
```

生产者填充缓冲区，直到它满了为止。它的下一次发送不会完成。只有当消费者取走一个项目时，空间才会被释放出来，而正在等待的发送才会完成。生产者的速度现在由消费者的速度所支配，而缓冲区在两者之间吸收短暂的突发。

## 示例

下面的通道是一个用于异步 TypeScript 的小型有界缓冲区。`send` 只有在有空间时才会解决，而 `take` 只有在有一个项目时才会解决。关闭通道让消费者可以干净地结束。

```typescript
export class ChannelClosedError extends Error {
  constructor() {
    super("Channel is closed");
    this.name = "ChannelClosedError";
  }
}

export class BoundedChannel<T> {
  private readonly items: T[] = [];
  private readonly waitingSenders: Array<() => void> = [];
  private readonly waitingTakers: Array<(result: IteratorResult<T>) => void> = [];
  private closed = false;

  constructor(private readonly capacity: number) {
    if (capacity < 1) throw new RangeError("capacity must be at least 1");
  }

  get size(): number {
    return this.items.length;
  }

  async send(item: T): Promise<void> {
    while (this.items.length >= this.capacity && !this.closed) {
      await new Promise<void>((resolve) => this.waitingSenders.push(resolve));
    }
    if (this.closed) throw new ChannelClosedError();

    const taker = this.waitingTakers.shift();
    if (taker) taker({ value: item, done: false });
    else this.items.push(item);
  }

  take(): Promise<IteratorResult<T>> {
    const item = this.items.shift();
    if (item !== undefined) {
      this.waitingSenders.shift()?.(); // one slot freed, wake one sender
      return Promise.resolve({ value: item, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.waitingTakers.push(resolve));
  }

  close(): void {
    this.closed = true;
    for (const wake of this.waitingSenders.splice(0)) wake();
    for (const taker of this.waitingTakers.splice(0)) taker({ value: undefined, done: true });
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    while (true) {
      const result = await this.take();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

现在来看问题中的产品导入。文件读取器是生产者；固定数量的数据库写入者是消费者。因为 `readline` 惰性地迭代文件流，所以等待 `send` 也会暂停读取，于是背压一直延伸到了磁盘。

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

interface ProductRow {
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
}

function parseLine(line: string): ProductRow {
  const [sku, name, price, stock] = line.split("\t");
  return { sku, name, priceCents: Math.round(Number(price) * 100), stock: Number(stock) };
}

async function importFeed(path: string, writers = 8): Promise<number> {
  const channel = new BoundedChannel<ProductRow[]>(16); // at most 16 batches in memory
  let imported = 0;

  const producer = (async () => {
    const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
    let batch: ProductRow[] = [];
    try {
      for await (const line of lines) {
        batch.push(parseLine(line));
        if (batch.length === 500) {
          await channel.send(batch); // waits while the writers are behind
          batch = [];
        }
      }
      if (batch.length > 0) await channel.send(batch);
    } finally {
      channel.close();
    }
  })();

  const consumers = Array.from({ length: writers }, async () => {
    for await (const batch of channel) {
      await upsertProducts(batch); // about 3,000 rows per second across all writers
      imported += batch.length;
    }
  });

  await Promise.all([producer, ...consumers]);
  return imported;
}

const count = await importFeed("/data/feeds/supplier-2024-06-01.tsv");
console.log(`Imported ${count} products`);

declare function upsertProducts(rows: ProductRow[]): Promise<void>;
```

内存现在保持平稳：最多缓冲 16 批、每批 500 行，再加上正在被写入的 8 批。导入所花的时间与数据库所需要的一样长，不会更长，而数据库永远不会看到超过 8 个并发的写入。调优就是选择缓冲区的大小（突发容忍度）和写入者的数量（消费者吞吐量）。

跨越一个网络，同样的思想需要协议的支持。在一个消息消费者中，这意味着设定一个预取限制，使代理发送的未确认消息不会超过你能够处理的数量。在一个 HTTP 服务中，这意味着返回带有 `Retry-After` 的 `429` 或 `503`，使调用者放慢速度，在这一点上，背压与减载相遇了。

## 何时使用

- 一个生产者生成数据的速度可以快于一个消费者处理它的速度，哪怕只是偶尔如此。
- 你以流的方式处理大的输入：文件、数据库导出、变更源、媒体。
- 一个消费者依赖于一个有着硬性限制的资源，例如一个数据库连接池或一个第三方 API 配额。
- 你构建由多个阶段组成的管道，其中每一个阶段都有不同的吞吐量。
- 生产者等得起，或者它们之间的协议支持需求信号。

## 何时不使用

- 当生产者无法被放慢时，例如一旦迟到就毫无价值的实时遥测或市场数据。选择一个显式的溢出策略（丢弃、采样或聚合），或者[减载](../减载/)。
- 当来源不可信、而暂停它会让资源保持打开时，例如一个公共端点上的匿名客户端。迅速拒绝多余的工作，而不是让缓慢的客户端占住连接。
- 对于能轻松装进内存的、短小的、有界的工作负载。对 200 个项目执行一次普通的 `Promise.all` 并不需要一个通道。
- 当真正的问题是永久性的容量不足时。背压会在系统落后时保持它的稳定，但积压仍然会在源头增长。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 管道之内有界的内存和可预测的延迟 | 吞吐量被最慢的阶段封顶 |
| 没有悄无声息的数据丢失：工作被延迟，而不是被丢弃 | 把等待推向上游，在那里它可能会以超时的形式出现在用户面前 |
| 自动适应消费者真实的容量 | 跨越进程边界需要协议的支持 |
| 让瓶颈变得可见：谁在等待，谁就指向了它 | 更难推理；阶段之间存在循环时可能会发生死锁 |
| 在每一种规模上都适用，从进程内的流到 TCP 窗口 | 必须在突发容忍度与延迟之间调优缓冲区的大小 |

核心矛盾在于吸收与拒绝之间。大的缓冲区吸收突发，并让每一个人都保持忙碌，但它们会延迟放慢速度的信号，并增加延迟；小的缓冲区会立即传播信号，但会让各个阶段在突发之间闲置。一个好的默认值是一个最多能覆盖几秒钟正常吞吐量的缓冲区，并带有关于它有多满的指标。当一个缓冲区一直是满的时，你就有了一个容量问题，而背压只是让它变得可见而已。

## 实现要点

- **找出每一个无界的队列。** 线程池队列、内存中的数组、无界的 `Promise.all` 扇出以及默认的客户端缓冲区是常见的罪魁祸首。
- **使用平台所提供的东西。** Node.js 的流通过 `write()` 的返回值和 `drain` 事件发出背压信号，而 `stream.pipeline` 会为你把它连接起来。WHATWG 的流使用一个 `highWaterMark` 和 `desiredSize`。消息代理提供预取或最大在途数量的设置。
- **尊重信号。** 忽略 `write()` 返回 `false` 并照样写入，会在看起来正确的同时完全禁用背压。
- **既要限制空间，也要限制时间。** 把等待式的发送与一个[超时](../超时/)或取消结合起来，使一个卡住的消费者不会永远冻结生产者。
- **留意循环。** 如果阶段 A 等待 B，而 B 等待 A，有界的缓冲区就可能会死锁。让管道保持无环，或者给反馈路径它们自己的容量。
- **度量缓冲区的占用。** 一个关于每一个缓冲区有多满的仪表能显示瓶颈在哪里，以及它何时发生了转移。

## 已知应用

- TCP 的滑动接收窗口，它让一个接收者可以限制一个发送者可以传输多少未确认的数据。
- HTTP/2 和 gRPC 每个流和每个连接的流量控制窗口。
- Reactive Streams 规范，由 Project Reactor、RxJava 和 Akka Streams 实现，并作为 `java.util.concurrent.Flow` 被包含在 Java 9 中。
- Node.js 的流，以及在浏览器和现代 JavaScript 运行时中使用的 WHATWG Streams 标准。
- Go 的带缓冲通道，它会在满了时阻塞发送者。
- Kafka 和 RabbitMQ 的消费者通过拉取大小和预取限制来控制接收量。

## 相关模式

- [减载](../减载/)：当生产者无法或不应当被放慢时，丢弃多余的工作。
- [节流](../节流/)：应用一个固定的预算，而不是跟随消费者实时的容量。
- [限流](../限流/)：每客户端的配额，常常是背压在一个 API 边界上的表达方式。
- [基于队列的负载均衡](../基于队列的负载均衡/)：一个由消费者按照它们自己的节奏排空的持久缓冲区。
- [生产者-消费者](../生产者-消费者/)：背压让它在持续的过载之下变得安全的并发模式。
- [响应式系统](../响应式系统/)：把背压当作一项核心属性的架构风格。
- [流处理](../流处理/)：算子之间的背压至关重要的管道。

## 参考文献与延伸阅读

- Jonas Bonér、Dave Farley、Roland Kuhn 和 Martin Thompson，“The Reactive Manifesto”，2.0 版，2014 年，及其关于 back-pressure 的术语表条目。<https://www.reactivemanifesto.org/glossary>
- Roland Kuhn、Brian Hanafee 和 Jamie Allen，*Reactive Design Patterns*，Manning，2017 年。第 16 章介绍了包括 Pull、Managed Queue 和 Drop 在内的流量控制模式。<https://www.manning.com/books/reactive-design-patterns>
- Reactive Streams 规范。<https://www.reactive-streams.org/>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Node.js 文档，“Backpressuring in Streams”。<https://nodejs.org/en/learn/modules/backpressuring-in-streams>
- WHATWG，“Streams Standard”。<https://streams.spec.whatwg.org/>
- David Yanacek，“Avoiding insurmountable queue backlogs”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- Microsoft，“Queue-Based Load Leveling pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Wikipedia，“Flow control (data)”。<https://en.wikipedia.org/wiki/Flow_control_(data)>
