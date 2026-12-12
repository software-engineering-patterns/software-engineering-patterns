---
title: Actor 模型
slug: actor-模型
category: concurrency
kind: pattern
summary: 用 Actor 构建一个并发系统，每一个 Actor 都拥有私有的状态和一个邮箱，它们只通过相互发送异步消息进行交互，并一次处理一条消息。
aliases:
  - Actor
  - Actors
tags:
  - message-passing
  - isolation
  - distributed-systems
  - fault-tolerance
related:
  - 通信顺序进程
  - 主动对象
  - 任其崩溃
  - 监督树
  - 单一更新队列
  - 共享可变状态
  - future-与-promise
  - 事件溯源
---
# Actor 模型

## 概要

一个 Actor 是一个带有私有状态、一个地址和一个邮箱的计算单元。Actor 从不共享内存；它们相互发送异步消息，而每一个 Actor 一次一条地处理它的邮箱。因为只有 Actor 自己会触及它自己的状态，并且只是顺序地触及，所以一整类加锁的缺陷消失了，而同样的编程模型可以从一个进程延伸到一个机器集群。

## 别名

Actors。Erlang 和 Elixir 把它们称为进程，Microsoft Orleans 把它的变体称为“grain”或虚拟 Actor，而一些平台（Cloudflare Durable Objects、Dapr actors）以它们自己的名字提供类似 Actor 的单元。

## 意图

通过用孤立的、单线程的状态所有者取代[共享可变状态](../共享可变状态/)和锁，并让它们只通过消息进行通信，让并发变得安全，使系统可以自然地横向扩展并控制住失败。

## 问题

设想一个限时抢购期间的库存服务。每秒有数百个结账请求试图预留同样的几个 SKU。第一个版本是一个普通的异步函数：

```typescript
async function reserve(sku: string, quantity: number): Promise<boolean> {
  const stock = await db.getAvailable(sku);
  if (stock < quantity) return false;
  await db.setAvailable(sku, stock - quantity); // another request may have read the same stock
  return true;
}
```

两个请求在同一时刻读到“还剩 3 个”，都判定它们可以继续进行，然后都写入“还剩 2 个”。商店现在卖出了四个它并没有的水壶。这是一次[丢失更新](https://en.wikipedia.org/wiki/Lost_update)，而它甚至在单线程的 Node.js 中也会发生，因为每一个 `await` 都是另一个请求可以运行的地方。

通常的修复方法都有代价。一个数据库行锁会把请求串行化，但每一个正在等待的请求都要占用一条连接，并且当一个订单以与另一个订单相反的顺序预留两个 SKU 时会死锁。一个分布式锁增加了一次网络往返和一种新的失败模式。乐观的重试恰恰会在限时抢购所造成的那种竞争之下颠簸。而这些都无助于下一个需求：为了速度把每一个 SKU 的预留保存在内存中，分布到好几台机器上，并在其中一台崩溃时存续下来。

## 背景与制约因素

- **状态是热的并且竞争激烈。** 少数几个实体（一个热门的 SKU、一个聊天室、一个游戏大厅、一个银行账户）接收了大部分的流量。
- **锁很难组合。** 获取两把锁的代码可能会死锁，而忘记一把锁的代码会破坏数据。
- **顺序代码易于推理。** 当没有其他东西能在中间运行时，开发人员能把“先检查，再行动”写对。
- **系统会超出一台机器的承载。** 无论另一方是在同一个进程中还是在另一个节点上，你都希望使用同一个模型，这就是[位置透明性](https://en.wikipedia.org/wiki/Location_transparency)。
- **失败应当保持局部。** 一个由某个客户的订单触发的缺陷，不应当让其他每一个客户的状态都瘫痪。
- **消息是异步的。** 一个等待每一个应答的发送者会失去大部分好处，然而许多交互天然就是请求-应答式的。

## 解决方案

把系统建模为一群 Actor。Carl Hewitt、Peter Bishop 和 Richard Steiger 在 1973 年引入了这个模型，而 Gul Agha 1986 年的书为它提供了一个形式化的基础。在响应一条消息时，一个 Actor 只能做三件事：

1. 向它知道地址的 Actor 发送有限数量的消息。
2. 创建有限数量的新 Actor。
3. 决定它将如何处理下一条消息，在实践中这意味着更新它的私有状态。

其他的一切都源自这条规则。一个 Actor 的状态只能通过它的邮箱到达，而 Actor 一次处理一条消息，所以在它内部永远不会有第二个线程或第二个进行中的请求。互斥来自于结构，而不是来自于锁。发送者不会等待：`tell` 把消息放进邮箱然后返回。当需要一个应答时，请求会携带一个应答地址，而调用方通常会把它包装在一个 [Future 与 Promise](../future-与-promise/) 中，这个辅助函数常常被称为 `ask`。

参与者有：

- **Actor**：私有状态加上一个处理一条消息的行为。
- **邮箱**：一个等待着 Actor 的消息队列。
- **Actor 引用（地址）**：其他代码所拥有的唯一句柄；它支持发送，除此之外什么也不支持。
- **Actor 系统（运行时）**：创建 Actor，把它们调度到线程上，路由消息，并且在分布式运行时中，把 Actor 放置到节点上。
- **监督者**：一个父 Actor 或运行时策略，它决定当一个 Actor 失败时会发生什么，通常是用全新的状态重启它，就像在[任其崩溃](../任其崩溃/)和[监督树](../监督树/)中那样。

典型的运行时保证从一个发送者到一个接收者的消息按照发送的顺序到达，而不会有更强的保证。机器之间的投递是最多一次的，除非你自己添加确认和重试。

## 结构

```mermaid
flowchart LR
    C1[Checkout request A] -- reserve --> MB
    C2[Checkout request B] -- reserve --> MB
    C3[Restock job] -- restock --> MB
    subgraph A[Actor: inventory/KETTLE-01]
        MB[(Mailbox)] --> B[Behavior: one message at a time]
        B --> S[(Private state: available, reservations)]
    end
    B -- reply --> C1
    B -- reply --> C2
    SUP[Supervisor] -. restarts on failure .-> A
```

许多发送者并发地把消息放进一个邮箱，而这是唯一共享的结构。Actor 顺序地排空邮箱，读写它的私有状态，并通过发送回消息来进行应答。如果处理一条消息时抛出了异常，监督者会用一个全新的实例取代 Actor 的状态，而不是让一个更新到一半的状态去服务下一条消息。

## 示例

下面这个最小的 Actor 运行时足以展示要点：地址、邮箱、即使跨越 `await` 也是顺序的处理、带有一条死信路径的有界邮箱、一个失败时重启的监督策略，以及一个用于请求-应答的 `ask` 辅助函数。

```typescript
export interface ActorRef<M> {
  readonly address: string;
  tell(message: M): void;
}

export interface Actor<M> {
  receive(message: M, self: ActorRef<M>): void | Promise<void>;
}

class Mailbox<M> implements ActorRef<M> {
  private readonly queue: M[] = [];
  private draining = false;
  private actor: Actor<M>;

  constructor(
    readonly address: string,
    private readonly create: () => Actor<M>,
    private readonly system: ActorSystem,
    private readonly capacity: number,
  ) {
    this.actor = create();
  }

  tell(message: M): void {
    if (this.queue.length >= this.capacity) {
      this.system.deadLetter(this.address, message);
      return;
    }
    this.queue.push(message);
    if (!this.draining) {
      this.draining = true;
      queueMicrotask(() => void this.drain());
    }
  }

  private async drain(): Promise<void> {
    while (this.queue.length > 0) {
      const message = this.queue.shift() as M;
      try {
        await this.actor.receive(message, this); // the next message waits, even across awaits
      } catch (error) {
        this.system.reportFailure(this.address, error);
        this.actor = this.create(); // supervision: discard possibly corrupt state
      }
    }
    this.draining = false;
  }
}

export class ActorSystem {
  private readonly actors = new Map<string, ActorRef<unknown>>();

  spawn<M>(address: string, create: () => Actor<M>, capacity = 10_000): ActorRef<M> {
    if (this.actors.has(address)) throw new Error(`Actor ${address} already exists`);
    const ref = new Mailbox<M>(address, create, this, capacity);
    this.actors.set(address, ref);
    return ref;
  }

  lookup<M>(address: string): ActorRef<M> | undefined {
    return this.actors.get(address) as ActorRef<M> | undefined;
  }

  deadLetter(address: string, message: unknown): void {
    console.warn(`dead letter for ${address}`, message);
  }

  reportFailure(address: string, error: unknown): void {
    console.error(`actor ${address} failed; restarting`, error);
  }
}

export type ReplyTo<R> = (reply: R) => void;

export function ask<M, R>(target: ActorRef<M>, build: (replyTo: ReplyTo<R>) => M, timeoutMs = 1_000): Promise<R> {
  const { promise, resolve, reject } = Promise.withResolvers<R>();
  const timer = setTimeout(() => reject(new Error(`ask to ${target.address} timed out`)), timeoutMs);
  target.tell(build((reply) => {
    clearTimeout(timer);
    resolve(reply);
  }));
  return promise;
}
```

现在是库存 Actor。注意它在一次预留的中途等待一次持久化的日志写入，这恰恰是上面那个普通函数出错的地方。邮箱保证了在写入完成、状态被更新之前，不会处理针对这个 SKU 的任何其他消息。

```typescript
type ReserveResult =
  | { ok: true; remaining: number }
  | { ok: false; reason: "insufficient-stock" | "duplicate-order" };

type InventoryMessage =
  | { type: "reserve"; orderId: string; quantity: number; replyTo: ReplyTo<ReserveResult> }
  | { type: "release"; orderId: string }
  | { type: "restock"; quantity: number };

interface ReservationJournal {
  append(entry: { sku: string; orderId: string; delta: number }): Promise<void>;
}

class SkuInventory implements Actor<InventoryMessage> {
  private readonly reservations = new Map<string, number>();

  constructor(
    private readonly sku: string,
    private available: number,
    private readonly journal: ReservationJournal,
  ) {}

  async receive(message: InventoryMessage): Promise<void> {
    switch (message.type) {
      case "reserve": {
        if (this.reservations.has(message.orderId)) {
          return message.replyTo({ ok: false, reason: "duplicate-order" });
        }
        if (this.available < message.quantity) {
          return message.replyTo({ ok: false, reason: "insufficient-stock" });
        }
        await this.journal.append({ sku: this.sku, orderId: message.orderId, delta: -message.quantity });
        this.available -= message.quantity;
        this.reservations.set(message.orderId, message.quantity);
        return message.replyTo({ ok: true, remaining: this.available });
      }
      case "release": {
        const quantity = this.reservations.get(message.orderId);
        if (quantity === undefined) return;
        await this.journal.append({ sku: this.sku, orderId: message.orderId, delta: quantity });
        this.reservations.delete(message.orderId);
        this.available += quantity;
        return;
      }
      case "restock":
        this.available += message.quantity;
        return;
    }
  }
}
```

五个购物者争抢三个水壶。任何地方都没有出现锁，而恰好有三次预留成功：

```typescript
declare const journal: ReservationJournal;
declare function loadAvailable(sku: string): number; // from the last snapshot plus journal

const system = new ActorSystem();
const kettle = system.spawn<InventoryMessage>(
  "inventory/KETTLE-01",
  () => new SkuInventory("KETTLE-01", loadAvailable("KETTLE-01"), journal),
);

const results = await Promise.all(
  ["o-101", "o-102", "o-103", "o-104", "o-105"].map((orderId) =>
    ask<InventoryMessage, ReserveResult>(kettle, (replyTo) => ({ type: "reserve", orderId, quantity: 1, replyTo })),
  ),
);

console.log(results.filter((r) => r.ok).length); // 3
```

传给 `spawn` 的工厂也是恢复的路径：当 Actor 失败时，运行时会再次调用它，而新的实例会从日志中重新加载它的状态，这正是 Actor 与[事件溯源](../事件溯源/)自然地契合在一起的地方。

## 何时使用

- 许多独立的实体（账户、购物车、设备、游戏会话、聊天室）各自接收一连串的命令，并且需要一致的每实体状态。
- 竞争集中在少数几个热门实体上，而你希望按实体进行串行化，而不需要一把全局锁。
- 系统必须跨机器扩展，而你希望在本地和远程使用同样的编程模型。
- 失败应当被隔离，并通过重启受影响的组件来自动恢复。
- 工作负载天然是事件驱动的：来自用户、设备或其他服务的消息触发状态变化和进一步的消息。

## 何时不使用

- 问题是在一个大数组或数据集上的数据并行。使用[分叉-合并](../分叉-合并/)或一个并行集合；Actor 会增加消息传递的开销而没有任何帮助。
- 一个操作需要跨越许多实体的原子变更。Actor 只提供每个 Actor 的一致性；跨 Actor 的不变量需要一个[Saga 模式](../saga-模式/)或一个事务性的存储。
- 你的系统是一个直截了当的、基于一个已经能很好地处理并发的数据库的请求-响应式 CRUD 服务。
- 你在各处都需要严格的请求-应答。如果每一条消息后面都跟着一个阻塞调用方的 `ask`，你就构建了带着额外步骤的缓慢远程过程调用。
- 团队无法投入异步消息流所要求的调试和可观测性工具。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| Actor 状态周围没有锁；在那个状态上的竞争从构造上就是不可能的 | 每一个 Actor 都是一个串行化点，并且可能会成为一个瓶颈 |
| 从单个进程到一个集群都是同一个模型 | 异步的流比调用栈更难追踪和调试 |
| 失败被控制住，并由监督者进行恢复 | 没有全局一致性；多 Actor 的不变量需要额外的协议 |
| 天然适合为了速度而保存在内存中的每实体状态 | 无界的邮箱会隐藏过载，直到内存耗尽 |
| 每实体的吞吐量易于估算，因为一个 Actor 一次处理一条消息 | 消息顺序只在每一对发送者-接收者之间得到保证 |

核心矛盾在于隔离与协调之间。隔离正是让 Actor 安全而可扩展的东西：每一个 Actor 都是一个带有它自己状态的小的顺序程序。每一个跨越 Actor 的需求都会把方向拉向另一边，并且必须用显式的协议来满足，例如请求-应答、saga 或共识。当你沿着你的领域中已经具有独立一致性的那些界线来选择 Actor 的边界时，Actor 的效果最好，通常是每个聚合或实体一个 Actor，使大多数消息只需要一个 Actor 就能保证正确。

## 实现要点

- **为邮箱设定上限。** 一个无界的邮箱会把过载转换为内存增长和延迟。为它设定上限，并决定当它已满时会发生什么：丢入死信、拒绝发送者，或者应用[背压](../背压/)。
- **绝不要在一个 Actor 内部阻塞。** 一次同步的睡眠或者一次阻塞的 I/O 调用会让排在它后面的每一条消息停滞。在把许多 Actor 调度到少数几个线程上的运行时中，它也会让其他的 Actor 停滞。
- **小心对待 await。** 示例在跨越 `await` 时让 Actor 保持忙碌，这是安全的默认做法。有些运行时则让一个 Actor 在等待期间处理其他消息（“可重入性”）；这提高了吞吐量，也重新引入了你必须推理的交错。
- **发送不可变的消息。** 如果一条消息携带着一个发送者还在不断改变的可变对象，你就又有了共享状态。
- **让消息是幂等的。** 分布式的 Actor 运行时可能会最多一次或至少一次地投递；携带一个订单或请求标识符，就像上面的 `orderId` 那样，使重试变得无害。
- **谨慎地选择标识。** 诸如 Orleans 之类的虚拟 Actor 运行时会按标识按需激活一个 Actor，这消除了显式的生命周期管理。经典的运行时要求你自己创建、定位和停止 Actor。
- **把 Actor 当作状态机来测试。** 向单个 Actor 实例输入一系列消息，并对应答和状态进行断言；顺序的保证让这些测试是确定性的。

## 已知应用

- BEAM 虚拟机上的 Erlang 和 Elixir，其中轻量级进程、邮箱、链接以及 OTP 监督者是语言的核心。爱立信在它之上构建了电信交换机，而 WhatsApp 在 Erlang 之上构建了它的消息后端。
- Akka，用于 JVM 的 Actor 工具包，被用于 Scala 和 Java 服务。
- Microsoft Orleans，它为 .NET 引入了虚拟 Actor，并被用于 Halo 的在线服务。
- 用于 Go、.NET 和 Kotlin 的 Proto.Actor，以及 Dapr 的 Actor 构建块。
- Ray，它为有状态的分布式 Python 工作负载提供了 Actor。
- Cloudflare Durable Objects，按标识寻址的单线程有状态对象。

## 相关模式

- [通信顺序进程](../通信顺序进程/)：同样是消息传递，但进程是匿名的，并通过具名的通道进行通信，通常是同步的交接；Actor 是具名的，并异步地向邮箱发送。
- [主动对象](../主动对象/)：一个对象，它的方法调用被放入队列并在它自己的线程上执行，并返回 future；它是单个 Actor 的一个面向对象的亲戚。
- [任其崩溃](../任其崩溃/)：Actor 监督使之变得切实可行的错误处理理念。
- [监督树](../监督树/)：把 Actor 组织成会重启失败的子节点的层次结构。
- [单一更新队列](../单一更新队列/)：一个队列和一个线程更新状态，这是应用于单个组件的同一个思想。
- [共享可变状态](../共享可变状态/)：Actor 所消除的问题。
- [Future 与 Promise](../future-与-promise/)：等待一个 Actor 的应答的通常方式。
- [事件溯源](../事件溯源/)：一个持久化的日志，一个重启的 Actor 从中重建它的状态。

## 参考文献与延伸阅读

- Carl Hewitt、Peter Bishop 和 Richard Steiger，“A Universal Modular ACTOR Formalism for Artificial Intelligence”，载于第 3 届 International Joint Conference on Artificial Intelligence（IJCAI）会议论文集，1973 年。
- Gul Agha，*Actors: A Model of Concurrent Computation in Distributed Systems*，MIT Press，1986 年。
- Joe Armstrong，“Making reliable distributed systems in the presence of software errors”，博士论文，皇家理工学院（KTH），斯德哥尔摩，2003 年。
- Joe Armstrong，*Programming Erlang: Software for a Concurrent World*，第 2 版，Pragmatic Bookshelf，2013 年。
- Vaughn Vernon，*Reactive Messaging Patterns with the Actor Model*，Addison-Wesley，2015 年。
- Philip A. Bernstein、Sergey Bykov、Alan Geller、Gabriel Kliot 和 Jorgen Thelin，“Orleans: Distributed Virtual Actors for Programmability and Scalability”，Microsoft Research 技术报告 MSR-TR-2014-41，2014 年。
- Microsoft，“Microsoft Orleans overview”。<https://learn.microsoft.com/en-us/dotnet/orleans/overview>
- Erlang/OTP 文档，“Design Principles”。<https://www.erlang.org/doc/system/design_principles.html>
- Akka 文档，“Introduction to Actors”。<https://doc.akka.io/libraries/akka-core/current/typed/actors.html>
- Wikipedia，“Actor model”。<https://en.wikipedia.org/wiki/Actor_model>
