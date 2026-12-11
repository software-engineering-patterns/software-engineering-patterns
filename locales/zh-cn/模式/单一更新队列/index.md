---
title: 单一更新队列
slug: 单一更新队列
category: distributed-systems
kind: pattern
summary: 让对一份状态的每一个变更都经过一个由单一工作者处理的队列，使更新一次一个地、按顺序地发生，而无需锁。
aliases:
  - 单线程更新队列
  - 单一写入者
  - Single-threaded update queue
  - Single writer
tags:
  - distributed-systems
  - concurrency
  - ordering
  - state-management
related:
  - actor-模型
  - 事件循环
  - 主动对象
  - 生产者-消费者
  - 预写日志
  - 请求批处理
  - 请求等待列表
  - 背压
---
# 单一更新队列

## 概要

单一更新队列通过把对某个状态的所有变更放到一个恰好由一个工作者消费的队列上，来让它们串行化。许多客户端可以并发地提交更新，但工作者按照提交顺序一个接一个地应用它们，并在每一个客户端的更新完成时完成它的 future。你得到了一个锁的安全性和一个可预测的顺序，而不会阻塞调用者，也没有锁争用。

## 别名

单线程更新队列（Single-threaded update queue）、单一写入者（single writer）。Joshi 的目录把它称为 Singular Update Queue。Martin Thompson 所描述的单一写入者原则是从性能的角度看待的同一个思想。

## 意图

通过在一条执行路径上依次处理更新，让对共享状态的更新变得安全而有序，同时让调用者可以异步地提交工作，并让调用线程（或事件循环）保持空闲。

## 问题

一个钱包服务把客户余额保存在内存中，并通过在确认每一个变更之前把它追加到一个[预写日志](../预写日志/)中来让它变得持久。一次扣款的处理器看起来是这样的：读取余额，检查它是否足以支付这个金额，向日志追加一条“已扣款”记录，然后更新余额。

这个服务运行在 Node.js 上，而 Node.js 是单线程的，所以团队以为不可能存在竞争。但确实存在一个竞争。日志追加是异步的，而当一次扣款在等待它的磁盘写入时，事件循环会运行针对同一个钱包的另一次扣款。两者都读到了 100 的余额，两者都判定一次 80 的扣款没有问题，两者都进行了追加，而钱包最终变成了负 60。在一个多线程的服务器中，同样的缺陷无需任何 `await` 就会出现，只是因为两个线程相互交错。

通常的解决办法是每个钱包一个锁。锁是有效的，但它们带来了它们自己的麻烦：调用者会被阻塞，或者必须自己排队；在磁盘 I/O 期间持有一个锁会延长争用；以不同顺序获取的两个锁会死锁；而正在等待的调用者获取锁的顺序常常是未指定的。与此同时，日志需要条目处于一个明确定义的顺序中，使在一次崩溃之后重放它能够重建完全相同的余额。

## 背景与制约因素

- **并发的生产者。** 请求同时从许多连接、线程或异步任务上到达。
- **不变式横跨读取和写入。** “余额永远不会变为负数”要求检查和写入在中间没有任何其他东西的情况下发生。
- **顺序必须是确定性的。** 一个预写日志、一个复制状态机或者一份审计跟踪需要更新的一个单一全序。
- **调用者不应当被阻塞。** 在一个事件循环中，阻塞会让一切停滞；在一个线程池中，被阻塞的线程是被浪费的容量。
- **锁很难用对。** 锁的顺序、锁的粒度以及跨越异步边界的锁的范围是缺陷的经典来源。
- **一个工作者是一个吞吐量上限。** 顺序处理把吞吐量限制在一个工作者所能做到的程度，所以每一个更新都必须很短，或者缓慢的部分必须被批处理。

## 解决方案

给状态一个拥有者：一个工作者，它是唯一被允许修改状态的代码。每一个想要改变状态的调用者都把这个变更包装成一个请求，把它放到拥有者的队列上，并收到一个代表结果的 future（在 TypeScript 中是一个 `Promise`）。工作者一次一个地从队列中取出请求，把每一个请求应用到状态上，并完成它的 future。

参与者有：

- **客户端**：提交更新请求并等待它们的结果。它们从不直接接触状态。
- **队列**：一个先进先出的请求缓冲区，它是有界的，使大量涌入的请求变成[背压](../背压/)，而不是无限的内存增长。
- **工作者**：唯一的消费者。它按顺序为每一个请求运行更新处理器。只有工作者会修改状态。
- **状态**：被保护的数据，例如内存中的余额、一个日志或者集群元数据。
- **完成**：每个请求一个 future 或回调，由工作者用结果来兑现。

因为只有一个工作者接触状态，所以没有任何更新能够观察到另一个更新完成了一半的状态，而队列的顺序就是更新的顺序。这是恰好有一个消费者的[生产者-消费者](https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem)安排，而同样的思想是一个[Actor 模型](../actor-模型/)邮箱和一个[事件循环](../事件循环/)的基础。

一个有用的改进是让工作者排空当前排队的所有东西，应用它们，然后为整个组执行一次昂贵的步骤（一次日志刷写），之后再完成它们所有的 future。那就是服务器端的[请求批处理](../请求批处理/)，也被称为组提交。

## 结构

```mermaid
flowchart LR
    C1[Client 1] -->|submit| Q[(Bounded FIFO queue)]
    C2[Client 2] -->|submit| Q
    C3[Client 3] -->|submit| Q
    Q -->|take one at a time| W[Single worker]
    W -->|apply| S[(State and write-ahead log)]
    W -.->|resolve future| C1
    W -.->|resolve future| C2
    W -.->|resolve future| C3
```

客户端并发地提交，并立即得到一个 future。队列确定了一个顺序。单一的工作者把每一个请求应用到状态上，包括任何持久化写入，然后兑现相匹配的 future。客户端之间从不相互争用，因为它们之中没有一个会接触状态。

## 示例

下面的队列对异步处理器进行串行化。它是通用的、有界的，并按组排空请求，使处理器可以每组只刷写一次日志。

```typescript
export class QueueFullError extends Error {
  constructor() {
    super("update queue is full");
    this.name = "QueueFullError";
  }
}

interface Item<Req, Res> {
  request: Req;
  resolve: (result: Res) => void;
  reject: (error: Error) => void;
}

export class SingularUpdateQueue<Req, Res> {
  private readonly items: Item<Req, Res>[] = [];
  private running = false;

  constructor(
    // Applies a group of requests in order and returns one outcome per request.
    private readonly handleGroup: (requests: Req[]) => Promise<(Res | Error)[]>,
    private readonly capacity = 10_000,
    private readonly maxGroupSize = 256,
  ) {}

  submit(request: Req): Promise<Res> {
    if (this.items.length >= this.capacity) return Promise.reject(new QueueFullError());
    return new Promise<Res>((resolve, reject) => {
      this.items.push({ request, resolve, reject });
      if (!this.running) void this.run();
    });
  }

  private async run(): Promise<void> {
    this.running = true;
    try {
      while (this.items.length > 0) {
        const group = this.items.splice(0, this.maxGroupSize);
        try {
          const outcomes = await this.handleGroup(group.map((i) => i.request));
          group.forEach((item, n) => {
            const outcome = outcomes[n];
            if (outcome instanceof Error) item.reject(outcome);
            else item.resolve(outcome as Res);
          });
        } catch (error) {
          const reason = error instanceof Error ? error : new Error(String(error));
          for (const item of group) item.reject(reason);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
```

钱包服务通过队列拥有它的余额。处理器根据已经被同一组中更早的请求改变过的余额来检查每一次扣款，追加所有被接受的记录，刷写一次，然后才发布新的余额。

```typescript
type WalletCommand =
  | { type: "credit"; walletId: string; amountCents: number }
  | { type: "debit"; walletId: string; amountCents: number };

interface LedgerRecord { walletId: string; deltaCents: number; at: string }

interface DurableLog {
  append(records: LedgerRecord[]): Promise<void>; // writes and fsyncs
}

class InsufficientFundsError extends Error {}

export class WalletService {
  private readonly balances = new Map<string, number>();
  private readonly updates: SingularUpdateQueue<WalletCommand, number>;

  constructor(private readonly log: DurableLog) {
    this.updates = new SingularUpdateQueue((commands) => this.apply(commands));
  }

  credit(walletId: string, amountCents: number): Promise<number> {
    return this.updates.submit({ type: "credit", walletId, amountCents });
  }

  debit(walletId: string, amountCents: number): Promise<number> {
    return this.updates.submit({ type: "debit", walletId, amountCents });
  }

  balanceOf(walletId: string): number {
    return this.balances.get(walletId) ?? 0;
  }

  private async apply(commands: WalletCommand[]): Promise<(number | Error)[]> {
    const working = new Map<string, number>();
    const records: LedgerRecord[] = [];
    const outcomes: (number | Error)[] = [];
    const at = new Date().toISOString();

    for (const command of commands) {
      const current = working.get(command.walletId) ?? this.balanceOf(command.walletId);
      const delta = command.type === "credit" ? command.amountCents : -command.amountCents;
      if (current + delta < 0) {
        outcomes.push(new InsufficientFundsError(`wallet ${command.walletId} has ${current}`));
        continue;
      }
      working.set(command.walletId, current + delta);
      records.push({ walletId: command.walletId, deltaCents: delta, at });
      outcomes.push(current + delta);
    }

    await this.log.append(records); // one flush for the whole group
    for (const [walletId, balance] of working) this.balances.set(walletId, balance);
    return outcomes;
  }
}

declare const ledgerLog: DurableLog;
const wallets = new WalletService(ledgerLog);
await wallets.credit("w-17", 100_00);

const results = await Promise.allSettled([
  wallets.debit("w-17", 80_00),
  wallets.debit("w-17", 80_00), // rejected: the first debit already took the funds
]);
console.log(results.map((r) => r.status)); // [ "fulfilled", "rejected" ]
```

两次扣款完全像问题中那样相互竞争，但现在它们无法相互交错了。第二次扣款看到的是第一次扣款留下的余额，而日志按照它们被应用的顺序持有这些记录。如果日志追加抛出异常，没有任何余额会改变，组中的每一个请求都会被拒绝，所以内存和磁盘永远不会不一致。

## 何时使用

- 许多并发的请求修改同一个状态，而不变式涉及先读取再写入它。
- 更新必须以一个确定性的顺序被应用和记录，就像在一个预写日志或一个复制状态机中那样。
- 你想避免细粒度的加锁，尤其是在跨越异步 I/O 时，在那里持有一个锁是很别扭的。
- 每一个更新都很短，或者缓慢的部分（一次磁盘刷写、一次网络发送）可以被一组更新共享。
- 你在构建集群元数据管理、一个日志追加器、一个共识状态机或者一个每实体的 actor。

## 何时不使用

- 更新是相互独立的，并且接触的是不相交的数据，所以并行处理会是安全的，并且更快。对状态进行分区，并给每一个分区它自己的队列，而不是为一切使用一个队列。
- 单个更新很慢并且无法被批处理，所以一个工作者成为瓶颈，而队列延迟会爆炸式增长。
- 工作主要是读取。让读取经过写入者只会增加延迟，而在安全性上没有任何收益；让读取者看到一个由工作者发布的不可变快照。
- 一个数据库事务已经提供了你所需要的隔离，而状态存在于那个数据库中，而不是你的进程中。
- 你需要在调用者之间实现优先级或公平性。一个普通的先进先出队列两者都不提供。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在被保护的状态上没有锁、没有死锁、没有丢失的更新 | 吞吐量受限于一个工作者 |
| 一个单一的、确定性的更新顺序 | 一个缓慢的更新会延迟它之后的每一个更新 |
| 调用者保持非阻塞，并得到一个 future | 在负载之下，队列深度会增加延迟；需要限制和监控 |
| 组提交和批处理的一个天然位置 | 如果不按每一项进行处理，工作者中的一个错误会影响排在它后面的一切 |
| 易于推理，也易于进行确定性的测试 | 需要最新状态的读取要么必须排队，要么必须接受一个略微陈旧的快照 |

核心矛盾在于简洁性和顺序与并行性之间。一个工作者让正确性变得显而易见，并为你提供日志和副本所需要的顺序，但它给吞吐量设置了一个上限。通常的出路是分片：每个分区、每个账户或每个键范围一个队列，使每一个队列都保持简单，而系统作为一个整体并行运行。在一个队列之内，让每一个步骤都保持简短，并把缓慢的工作（I/O）移到一个每批运行一次的分组步骤中。

## 实现要点

- **单一更新队列与锁的对比。** 一个[监视器对象](../监视器对象/)通过让调用者等待一个锁来保护状态。队列通过让调用者交出工作来保护状态。后者避免了锁顺序的缺陷，并且适合异步代码。
- **单一更新队列与 Actor 模型和主动对象的对比。** 一个[Actor 模型](../actor-模型/)中的 actor 就是一个带有身份和邮箱的单一更新队列，规模可以扩展到数百万个实例。一个[主动对象](../主动对象/)把同样的队列放在一个方法调用接口之后。这个模式是两者都依赖的最小机制。
- **限制队列。** 一个无界的队列会隐藏过载，直到内存耗尽。当队列已满时，用一个清晰的错误拒绝，或者阻塞生产者。
- **不要在工作者之内等待其他节点。** 如果一个更新需要来自追随者的回复，就记录它，让工作者回到队列，并把客户端的 future 暂存在一个[请求等待列表](../请求等待列表/)中。否则一个缓慢的追随者会让每一个更新停滞。
- **为读取者发布不可变的快照。** 在每一组之后，工作者可以发布一份冻结的副本（或者一个持久化数据结构），读取者无需排队就可以使用它。
- **队列的流水线。** 更大的系统会把好几个单工作者阶段串联起来，每一个阶段都有它自己的队列：解析、应用、持久化、响应。ZooKeeper 的请求处理器链遵循这种形态。
- **测试。** 因为工作者是唯一的修改者，你可以通过输入一个请求序列并对结果和由此产生的状态进行断言来测试它，而没有竞争，也不需要休眠。

## 已知应用

- 如 Martin Fowler 所描述的，LMAX 架构在一个由 Disruptor 环形缓冲区供给的单一线程上运行它的业务逻辑。
- Redis 在一个单一的主线程上执行命令，这就是为什么每一条命令都是原子的。
- Apache ZooKeeper 通过一条请求处理器链来处理请求，每一个处理器都有它自己的队列和线程。
- 自从 Kafka 1.1 的重新设计以来，Apache Kafka 的控制器从一个单线程的事件队列中处理控制器事件。
- etcd 的 Raft 实现从一个通过通道接收提案和消息的 goroutine 中驱动 Raft 状态机。
- Node.js 的事件循环本身就是一个面向 JavaScript 代码的单一更新队列；问题中的缺陷表明了，一旦处理器会等待 I/O，为什么它就不够了。

## 相关模式

- [Actor 模型](../actor-模型/)：把这个思想推广到许多带有邮箱的、独立的单线程 actor。
- [主动对象](../主动对象/)：把一个单一更新队列隐藏在一个普通的对象接口之后。
- [事件循环](../事件循环/)：一个单线程的分发器；一个单一更新队列常常建立在它之上。
- [生产者-消费者](../生产者-消费者/)：通用的排队安排；在这里恰好有一个消费者。
- [预写日志](../预写日志/)：需要条目的一个单一顺序，而队列提供了这一点。
- [请求批处理](../请求批处理/)：工作者排空一个组并刷写一次，就是服务器端的批处理。
- [请求等待列表](../请求等待列表/)：暂存依赖于其他节点的响应，使工作者永远不需要等待。
- [背压](../背压/)：一个有界的队列就是工作者向生产者施加反压的方式。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Singular Update Queue”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/singular-update-queue.html>
- Martin Fowler，“The LMAX Architecture”，martinfowler.com，2011 年。<https://martinfowler.com/articles/lmax.html>
- LMAX，Disruptor 文档。<https://lmax-exchange.github.io/disruptor/>
- Martin Thompson，“Single Writer Principle”，Mechanical Sympathy 博客，2011 年。
- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。<https://dataintensive.net/>
- Wikipedia，“Producer-consumer problem”。<https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
