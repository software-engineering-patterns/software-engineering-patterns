---
title: 通信顺序进程
slug: 通信顺序进程
category: concurrency
kind: pattern
summary: 把一个并发程序组织为独立的顺序进程，它们不共享任何状态，只通过在通道上发送值来进行协调。
aliases:
  - CSP
  - 通道
  - 通过通信来共享内存
  - Channels
  - Share memory by communicating
tags:
  - message-passing
  - channels
  - pipelines
  - process-calculus
related:
  - actor-模型
  - 生产者-消费者
  - 背压
  - 管道与过滤器
  - 结构化并发
  - 共享可变状态
  - future-与-promise
  - 竞争消费者
---
# 通信顺序进程

## 概要

通信顺序进程（CSP）用一些从不共享内存的小的顺序进程来构建一个并发程序。它们通过在通道上发送值来进行协调：一次发送会等待，直到一个接收者取走这个值（或者直到一个有界的缓冲区有了空间），而一次接收会等待，直到一个值到达。通道成为了同步的单位，所以流水线、扇出和扇入都可以从少数几个简单的部件中自然得出。

## 别名

CSP；在日常的编程交谈中称为“通道”。Go 社区把这种风格概括为“不要通过共享内存来通信；而要通过通信来共享内存。”

## 意图

用显式的通信取代共享数据周围的锁，使每一段并发代码都是一个普通的顺序循环，而各段之间的每一次交互都作为一个具名通道上的一次发送或接收而清晰可见。

## 问题

一个订单处理服务从一个 HTTP 端点接收订单，把每一个订单发送给一个欺诈评分 API，然后要么发货，要么把它扣留下来进行人工审核。接收是突发的：一封营销邮件可能会在一分钟内带来 2,000 个订单。欺诈 API 很慢（每次调用大约 300 毫秒），而合同最多允许四个并发调用。

第一个版本把订单推入一个共享的数组，而一组定时器轮询这个数组，检查一个进行中欺诈调用的计数器，并把结果推入第二个数组以进行履约。代码在平静的日子里是有效的。在突发期间，第一个数组无限制地增长，因为没有任何东西告诉接收方要慢下来。两个轮询者偶尔会拿到同一个订单，因为“从数组中取出”这一步与“标记为已取出”这一步被一个 `await` 分隔开了。关闭则全凭猜测：进程等待五秒钟，并寄希望于数组已经空了。这些缺陷中的每一个都存在于协调代码中，而不是业务逻辑中，而协调代码散布在三个模块之中。

## 背景与制约因素

- **各阶段以不同的速度运行。** 一个为缓慢的消费者提供输入的快速生产者需要一种慢下来的方式，否则就要由内存来弥补差额。
- **并发必须受到限制。** 外部 API、数据库和 CPU 都有你必须遵守的容量限制。
- **共享的队列需要谨慎的加锁。** 每当好几个工作者共享一个可变结构时，“先检查再取出”的竞争就会出现。
- **关闭必须是有序的。** 每一个进行中的项都应当完成，而每一个阶段都应当得知不会再有输入到来。
- **顺序代码易于阅读。** 一个接收、处理和发送的循环是团队中任何人都能看懂的东西。
- **协调应当是可见的。** 你希望看到系统的通信结构，而不是从标志和计数器中把它重建出来。

## 解决方案

Tony Hoare 1978 年的论文“Communicating Sequential Processes”提出，输入和输出是基本的编程原语，而顺序进程的并行组合是组织并发的根本方式。在那篇论文中，进程直接相互命名，而通信是一次同步的会合。后来的工作（Hoare 1985 年的书、occam 语言，以及最终的 Newsqueak、Limbo 和 Go）让通道成为了一个由进程共享的一等值，这是今天大多数开发人员所使用的形式。这个理论作为一种带有可以检查设计中死锁的工具的[进程演算](https://en.wikipedia.org/wiki/Process_calculus)延续了下来。

可行的模式有几条规则：

- **进程**是顺序代码：一个从某些通道接收、向其他通道发送的循环。它们持有自己的局部状态，并且不共享任何状态。
- **通道**在进程之间携带值。一个*无缓冲*的通道是一次会合：发送者会等待，直到一个接收者取走这个值。一个容量为 *n* 的*带缓冲*通道让发送者可以领先 *n* 项，然后阻塞它，这是内置的[背压](../背压/)。
- **关闭**一个通道会告诉接收者不会再有值到来。接收者排空已被缓冲的内容然后停止，这免费地给了你干净的关闭。
- **选择**（Go 的 `select`，继承自 Hoare 的守卫命令）让一个进程可以同时在好几个通道上等待，并继续处理最先就绪的那一个，这就是超时和取消的表达方式。

参与者是进程、它们之间的通道，以及创建通道、启动进程、并在为输出提供输入的进程完成时关闭输出的连接代码。

与[Actor 模型](../actor-模型/)的区别值得说清楚。一个 Actor 有一个标识和一个邮箱，任何拥有它的地址的人都可以异步地向它发送。一个 CSP 进程是匿名的；拥有标识的是通道，而许多进程可以从同一个通道读取或向它写入。Actor 强调*谁*来接收；CSP 强调*连接*以及它所隐含的同步。

## 结构

```mermaid
flowchart LR
    I[Intake process] -- "orders (capacity 100)" --> W1[Fraud scorer 1]
    I -- orders --> W2[Fraud scorer 2]
    I -- orders --> W3[Fraud scorer 3]
    I -- orders --> W4[Fraud scorer 4]
    W1 -- "scored (capacity 20)" --> F[Fulfillment process]
    W2 -- scored --> F
    W3 -- scored --> F
    W4 -- scored --> F
```

接收进程把每一个订单发送到一个带缓冲的 `orders` 通道中。四个评分进程从同一个通道接收，所以每一个订单恰好去往它们中的一个，这提供了扇出，而无需任何“标记为已取出”的步骤。所有的评分进程都发送到一个 `scored` 通道（扇入），由一个单独的履约进程排空它。当 API 很慢时，`scored` 和 `orders` 缓冲区会填满，而接收方的发送开始等待：减速会自行向上游传播。当接收方完成时，它关闭 `orders`；评分进程在缓冲区排空之后退出它们的循环；当所有的评分进程都完成时，连接代码关闭 `scored`，然后履约完成。

## 示例

JavaScript 没有内置的通道，但一个正确的通道一页就能写下。这个版本支持无缓冲和带缓冲的通道、关闭语义，以及 `for await` 迭代。

```typescript
export class ChannelClosedError extends Error {
  constructor() {
    super("send on closed channel");
    this.name = "ChannelClosedError";
  }
}

interface WaitingSender<T> {
  value: T;
  resolve: () => void;
  reject: (error: Error) => void;
}

export class Channel<T> implements AsyncIterable<T> {
  private readonly buffer: T[] = [];
  private readonly receivers: Array<(result: IteratorResult<T, undefined>) => void> = [];
  private readonly senders: WaitingSender<T>[] = [];
  private closed = false;

  constructor(private readonly capacity = 0) {}

  send(value: T): Promise<void> {
    if (this.closed) return Promise.reject(new ChannelClosedError());
    const receiver = this.receivers.shift();
    if (receiver) {
      receiver({ value, done: false }); // rendezvous: hand over directly
      return Promise.resolve();
    }
    if (this.buffer.length < this.capacity) {
      this.buffer.push(value);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => this.senders.push({ value, resolve, reject }));
  }

  receive(): Promise<IteratorResult<T, undefined>> {
    if (this.buffer.length > 0) {
      const value = this.buffer.shift() as T;
      const sender = this.senders.shift();
      if (sender) {
        this.buffer.push(sender.value); // a waiting sender takes the freed slot
        sender.resolve();
      }
      return Promise.resolve({ value, done: false });
    }
    const sender = this.senders.shift();
    if (sender) {
      sender.resolve();
      return Promise.resolve({ value: sender.value, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.receivers.push(resolve));
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const receiver of this.receivers.splice(0)) receiver({ value: undefined, done: true });
    for (const sender of this.senders.splice(0)) sender.reject(new ChannelClosedError());
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    for (;;) {
      const result = await this.receive();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

有了通道之后，订单流水线就是三个小的顺序循环加上几行连接代码。每一个循环读起来都像单线程的代码。

```typescript
interface Order { id: string; customerId: string; totalCents: number }
interface ScoredOrder extends Order { riskScore: number }

declare function scoreOrder(order: Order): Promise<number>; // calls the fraud API
declare function ship(order: ScoredOrder): Promise<void>;
declare function holdForReview(order: ScoredOrder): Promise<void>;

export async function runOrderPipeline(
  incoming: AsyncIterable<Order>,
  fraudWorkers = 4,
): Promise<{ shipped: number; held: number }> {
  const orders = new Channel<Order>(100);
  const scored = new Channel<ScoredOrder>(20);

  const intake = (async () => {
    try {
      for await (const order of incoming) await orders.send(order); // waits when the buffer is full
    } finally {
      orders.close();
    }
  })();

  const scorers = Array.from({ length: fraudWorkers }, async () => {
    for await (const order of orders) {
      const riskScore = await scoreOrder(order);
      await scored.send({ ...order, riskScore });
    }
  });
  const scoringDone = Promise.all(scorers).finally(() => scored.close());

  const fulfillment = (async () => {
    let shipped = 0;
    let held = 0;
    for await (const order of scored) {
      if (order.riskScore < 0.8) {
        await ship(order);
        shipped++;
      } else {
        await holdForReview(order);
        held++;
      }
    }
    return { shipped, held };
  })();

  await Promise.all([intake, scoringDone]);
  return fulfillment;
}
```

看看缺少了什么。没有“进行中”计数器，因为恰好存在四个评分循环，而每一个一次处理一个订单。没有轮询，因为接收会等待。没有关闭定时器，因为关闭会从接收方级联到履约。而无论突发有多大，内存都稳定在缓冲区中大约 120 个订单的上限。

## 何时使用

- 工作流经以不同速度运行、并且在它们之间需要有界缓冲区的各个阶段（解析、富化、评分、存储）。
- 你需要固定数量的并发工作者从一个共享的源拉取，每一项恰好被处理一次。
- 关闭和排空必须是可预测的：完成进行中的工作，然后停止。
- 你希望把超时、取消以及“谁先来就用谁”表达为在好几个通道上的等待。
- 你希望系统的通信结构足够明确，可以被画出来、被审查，甚至被模型检查。

## 何时不使用

- 每一份状态都有一个自然的所有者，许多不相关的方都必须按名字寻址它，例如每个客户一个购物车。[Actor 模型](../actor-模型/)更合适。
- 工作是一个扇出到几个调用然后汇合的单一请求；[Future 与 Promise](../future-与-promise/)组合子比通道更简单。
- 通信必须带着持久性跨越进程或机器边界。使用一个消息代理；内存中的通道会在崩溃时丢失一切。
- 共享的数据是一个以读取为主的缓存或一个计数器。一把锁、一个原子量或[写时复制](../写时复制/)比一个拥有计数器的进程代码更少。
- 设计需要许多带有复杂的相互交错等待的通道。无缓冲的通道让构建会死锁的环变得很容易。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个进程都是易于阅读和测试的顺序代码 | 通道的环可能会死锁，而运行时可能只有在一切都停止时才能检测到它 |
| 有界的通道无需额外的机制就提供了背压 | 太小的缓冲区会把各阶段串行化；太大的缓冲区会隐藏过载 |
| 关闭通道提供了干净的、级联的关闭 | 错误需要显式的通道或一个共享的取消信号；它们不会自行传播 |
| 扇出和扇入不需要锁或“已取出”标志 | goroutine 式的泄漏：一个进程永远阻塞在一个没有人读取的通道上 |
| 通信图是明确的，并且可以被形式化地分析 | 在许多通道上进行选择（`select`）在没有运行时支持的情况下很难实现好 |

核心矛盾在于显式的同步与隐藏的耦合之间。CSP 让每一个协调点都作为一次发送或接收而可见，这比散布在数据结构之中的锁前进了一大步。这种明确性也意味着一次被阻塞的发送是一次真正的等待，而一个被遗忘的接收者是一次真正的挂起。尽可能让图保持无环，给每一个通道恰好一个关闭者（拥有它的生产者的那个进程或连接代码），并把取消当作每一个循环的一等输入。

## 实现要点

- **每个通道一个关闭者。** 从生产的一方关闭一个通道，并且只在所有的生产者都完成之后，就像上面的 `scoringDone` 所做的那样。接收者绝不应当关闭通道。
- **有意识地传播错误。** 如果 `scoreOrder` 抛出了异常，那个评分进程会停止，而其他的会继续，而如果它们全部停止了，接收方会永远等待在一个已满的通道上。生产代码应当给每一个进程传入一个 `AbortSignal`，并在中止时关闭或排空通道，这正是[结构化并发](../结构化并发/)的作用域所自动完成的事情。
- **有意图地选择缓冲区大小。** 零意味着步调一致的交接。一个小的缓冲区平滑抖动。一个大的缓冲区就是一个队列，而队列需要监控。
- **选择需要小心。** 正确地实现 `select` 意味着在好几个通道上注册兴趣，并在其中一个触发之后从所有其他通道撤回。使用一个提供它的库或运行时，而不是让 promise 相互竞赛，那可能会丢失值。
- **优先传递所有权。** 发送一个值然后停止使用它。在带有共享堆的语言中，发送一个可变对象然后继续修改它，会重新引入数据竞争。
- **用极小的缓冲区进行测试。** 用容量为零或一来运行测试，会抖出那些被大缓冲区隐藏起来的顺序假设和死锁。

## 已知应用

- Go 的 goroutine、通道和 `select`，这是今天使用最广泛的 CSP 风格系统。
- occam 和 Inmos transputer，它在硬件链路中实现了 CSP 通道。
- Clojure 的 core.async 库，它把 Go 风格的通道带到了 JVM 和 ClojureScript 上。
- Kotlin 协程的 `Channel` 和 `select`。
- Rust 的 `std::sync::mpsc` 和 crossbeam-channel crate。
- FDR 精化检查器，它验证并发系统和安全关键系统的 CSP 模型。

## 相关模式

- [Actor 模型](../actor-模型/)：带有具名 Actor 和异步邮箱的消息传递，而 CSP 使用匿名进程和共享的通道。
- [生产者-消费者](../生产者-消费者/)：生产者与消费者之间的一个有界缓冲区；一个带缓冲的通道恰恰就是那个缓冲区。
- [背压](../背压/)：有界的通道通过阻塞发送者自然地实现了它。
- [管道与过滤器](../管道与过滤器/)：CSP 流水线在一个进程之内实现的那种架构风格。
- [竞争消费者](../竞争消费者/)：好几个评分进程读取一个通道的消息系统版本。
- [结构化并发](../结构化并发/)：把一条流水线中的每一个进程一起取消和汇合的作用域。
- [共享可变状态](../共享可变状态/)：CSP 被设计用来避免的替代方案。
- [Future 与 Promise](../future-与-promise/)：一次性的结果，而一个通道携带的是一个序列。

## 参考文献与延伸阅读

- C. A. R. Hoare，“Communicating Sequential Processes”，*Communications of the ACM*，21(8)，1978 年。<https://doi.org/10.1145/359576.359585>
- C. A. R. Hoare，*Communicating Sequential Processes*，Prentice Hall International，1985 年。
- A. W. Roscoe，*The Theory and Practice of Concurrency*，Prentice Hall，1997 年。
- Alan A. A. Donovan 和 Brian W. Kernighan，*The Go Programming Language*，Addison-Wesley，2015 年。第 8 章和第 9 章介绍了 goroutine、通道和共享变量。
- Andrew Gerrand，“Share Memory By Communicating”，The Go Blog，2010 年。<https://go.dev/blog/codelab-share>
- Go 作者们，“Effective Go”，“Concurrency”一节。<https://go.dev/doc/effective_go>
- Rob Pike，“Concurrency is not Parallelism”，Heroku Waza 上的演讲，2012 年。<https://go.dev/talks/2012/waza.slide>
- Wikipedia，“Communicating sequential processes”。<https://en.wikipedia.org/wiki/Communicating_sequential_processes>
