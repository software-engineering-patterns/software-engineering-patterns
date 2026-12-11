---
title: 请求等待列表
slug: 请求等待列表
category: distributed-systems
kind: pattern
summary: 把一个客户端请求连同它所等待的条件一起暂存起来，并在之后当来自其他节点的响应满足了那个条件或者一个超时到期时完成它。
aliases:
  - 炼狱
  - 待处理请求表
  - Purgatory
  - Pending request table
tags:
  - distributed-systems
  - replication
  - asynchronous-processing
  - consensus
related:
  - 法定人数
  - 高水位标记
  - 复制日志
  - 领导者与追随者
  - 单一更新队列
  - 请求管道
  - 关联标识符
  - 超时
---
# 请求等待列表

## 概要

请求等待列表持有那些还无法被回答的客户端请求，因为答案依赖于其他节点。每一个条目都记录了它所等待的键、回答客户端的回调以及一个截止时间。当追随者的确认或其他事件到达时，服务器检查哪些条目现在已被满足，并完成它们；一次定期的清扫会让那些等待太久的条目失败。处理请求的服务器线程永远不会被阻塞。

## 别名

炼狱（Purgatory，Apache Kafka 使用的名称）、待处理请求表（pending request table）、延迟操作（delayed operations）。

## 意图

让一台服务器只在足够多的其他节点已经对请求采取了行动之后才响应一个客户端，而在等待期间不占用一个线程或更新队列，也不会丢失对那些永远不会被满足的请求的追踪。

## 问题

一个三节点集群存储客户订单。写入去往领导者，领导者把它们追加到它的日志中，并把它们复制给两个追随者。只有当一个多数（[法定人数](../法定人数/)）的节点拥有一个订单时，它才是安全的，才可以被确认。所以领导者必须持有每一个客户端的响应，直到至少有一个追随者确认了这个条目。

第一个实现做了显而易见的事情。请求处理器追加条目，把它发送给追随者，并在回复之前等待确认。在一个每请求一线程的服务器上，现在每一次写入都要在一次完整的复制往返期间占用一个线程，而在负载之下，线程池会被耗尽。在一个事件循环或者一个[单一更新队列](../单一更新队列/)上，情况更糟：当处理器在等待追随者时，队列无法应用下一次写入，所以吞吐量崩溃到每次往返一次写入，而流水线化也变得毫无意义。

还有第二个问题。追随者确认的是日志中的位置，而不是单个的客户端请求。一次说“我拥有直到索引 1,042 的一切”的确认，满足了每一个条目位于那个索引或更低位置的客户端，可能有数百个之多。而一个已经崩溃的追随者永远不会确认任何东西，所以领导者需要一种停止等待的方式。

## 背景与制约因素

- **响应依赖于其他节点。** 在一个法定人数复制了一次写入之前，或者在数据到达某个位置之前，服务器无法作答。
- **线程和队列是宝贵的。** 为每一个待处理请求阻塞一个线程或单一更新工作者会摧毁吞吐量。
- **一个事件可以满足许多请求。** 确认是累积性的，所以完成逻辑必须按键进行清扫，而不是查找一个请求。
- **有些请求永远不会完成。** 节点会崩溃，分区会发生。每一个待处理的请求都需要一个截止时间。
- **客户端可能会重试。** 一个超时的客户端可能会重新发送，所以底层的写入必须可以安全地应用两次，或者被去重。
- **领导地位可能会改变。** 一个下台的领导者必须让它的待处理请求失败，因为它再也无法满足它们了。

## 解决方案

把请求处理拆分为两个阶段。在第一个阶段，服务器完成它的本地工作（追加到日志、发送给追随者），然后不进行等待，而是向等待列表添加一个条目并返回。在第二个阶段，每当一个相关的事件到达时运行，服务器要求等待列表完成每一个其条件现在已经成立的条目。

参与者有：

- **等待列表**：一个待处理条目的集合，按照它们所等待的东西作为键，例如一个日志索引。
- **条目**：键、一个用来完成客户端请求的回调或 promise、它被创建的时间，以及它的截止时间。
- **完成条件**：决定一个条目是否可以完成。对于法定人数写入，它是“法定人数确认的索引（[高水位标记](../高水位标记/)）已经达到了我的索引”。
- **事件源**：追随者的确认、复制的进度，或者新到达的数据。
- **过期清扫器**：定期地让那些截止时间已过的条目失败，使列表无法无限增长。

因为条目是按一个诸如日志索引之类的有序值作为键的，所以完成就是一次清扫：移除每一个键处于新的高水位标记或以下的条目。客户端的连接，或者一个[请求管道](../请求管道/)上的[关联标识符](../关联标识符/)，告诉回调把响应发送到哪里。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant L as Leader
    participant W as Waiting list
    participant F1 as Follower 1
    participant F2 as Follower 2
    C->>L: write order (entry at index 7)
    L->>L: append to local log
    L->>F1: replicate up to 7
    L->>F2: replicate up to 7
    L->>W: park request, key 7, deadline now + 2 s
    Note over L: handler returns, leader serves other requests
    F1-->>L: acknowledged up to 7
    L->>L: quorum index advances to 7
    L->>W: complete all keys up to 7
    W-->>C: write acknowledged
```

领导者完成它的本地工作，并暂存请求。当追随者 1 的确认到达时，领导者重新计算一个多数所持有的索引。三个节点中有两个现在拥有索引 7，所以领导者要求等待列表完成 7 或以下的一切，这回答了这个客户端以及任何其他暂存在更低索引处的客户端。追随者 2 的确认到来时，已经没有什么需要完成的了。

## 示例

下面的等待列表按日志索引作为键。它按照索引顺序完成条目，通过一个定时器让过期的条目失败，并且可以在节点失去领导地位时一次性让所有条目失败。

```typescript
export class RequestTimeoutError extends Error {
  constructor(public readonly key: number) {
    super(`request waiting for index ${key} timed out`);
    this.name = "RequestTimeoutError";
  }
}

interface WaitingEntry<T> {
  key: number;
  deadline: number;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

export class RequestWaitingList<T> {
  // Sorted by key; appends are usually in key order because log indexes grow.
  private entries: WaitingEntry<T>[] = [];
  private readonly sweeper: ReturnType<typeof setInterval>;

  constructor(
    private readonly timeoutMs: number,
    sweepIntervalMs = 100,
    private readonly now: () => number = Date.now,
  ) {
    this.sweeper = setInterval(() => this.expire(), sweepIntervalMs);
  }

  wait(key: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const entry = { key, deadline: this.now() + this.timeoutMs, resolve, reject };
      const last = this.entries.at(-1);
      if (!last || last.key <= key) {
        this.entries.push(entry);
      } else {
        const at = this.entries.findIndex((e) => e.key > key);
        this.entries.splice(at, 0, entry);
      }
    });
  }

  completeUpTo(key: number, valueFor: (entryKey: number) => T): number {
    let count = 0;
    while (this.entries.length > 0 && this.entries[0]!.key <= key) {
      const entry = this.entries.shift()!;
      entry.resolve(valueFor(entry.key));
      count++;
    }
    return count;
  }

  failAll(reason: Error): void {
    for (const entry of this.entries.splice(0)) entry.reject(reason);
  }

  get size(): number {
    return this.entries.length;
  }

  close(reason = new Error("waiting list closed")): void {
    clearInterval(this.sweeper);
    this.failAll(reason);
  }

  private expire(): void {
    const now = this.now();
    const kept: WaitingEntry<T>[] = [];
    for (const entry of this.entries) {
      if (entry.deadline <= now) entry.reject(new RequestTimeoutError(entry.key));
      else kept.push(entry);
    }
    this.entries = kept;
  }
}
```

领导者使用它，只在集群的一个多数拥有订单写入时才确认它们。

```typescript
interface PlaceOrder { orderId: string; customerId: string; totalCents: number }
interface WriteAck { orderId: string; logIndex: number }

interface ReplicatedLog {
  append(command: PlaceOrder): number; // returns the new entry's index
  replicateToFollowers(): void;        // sends new entries, does not wait
}

export class OrderLeader {
  private readonly matchIndex = new Map<string, number>(); // follower id -> acknowledged index
  private readonly pending = new RequestWaitingList<number>(2_000);
  private highWaterMark = 0;

  constructor(
    private readonly log: ReplicatedLog,
    private readonly followerIds: string[],
  ) {}

  async placeOrder(command: PlaceOrder): Promise<WriteAck> {
    const index = this.log.append(command);
    this.log.replicateToFollowers();
    const committedIndex = await this.pending.wait(index); // parked, not blocking
    return { orderId: command.orderId, logIndex: committedIndex };
  }

  // Called by the network layer when a follower acknowledges replication.
  onFollowerAck(followerId: string, acknowledgedIndex: number, leaderLastIndex: number): void {
    this.matchIndex.set(followerId, Math.max(this.matchIndex.get(followerId) ?? 0, acknowledgedIndex));
    const indexes = [leaderLastIndex, ...this.followerIds.map((id) => this.matchIndex.get(id) ?? 0)]
      .sort((a, b) => b - a);
    const quorumIndex = indexes[Math.floor(indexes.length / 2)]!;
    if (quorumIndex > this.highWaterMark) {
      this.highWaterMark = quorumIndex;
      this.pending.completeUpTo(quorumIndex, (entryIndex) => entryIndex);
    }
  }

  stepDown(): void {
    this.pending.failAll(new Error("no longer leader; retry against the new leader"));
  }
}
```

在三个节点的情况下，排好序的列表持有三个索引，而中间的那个就是至少两个节点拥有的最高索引。当它向前推进时，每一个暂存在它或以下位置的写入都会同时完成。一次其追随者从不作答的写入会在两秒之后以 `RequestTimeoutError` 失败；客户端可以用同一个订单 ID 重试，而订单处理器应当对它进行去重。

## 何时使用

- 一个领导者必须只在一个法定人数的追随者复制了写入之后才确认它们。
- 一个请求必须等待，直到数据到达某个位置，例如一个长轮询的获取请求，它在新的记录到达或者积累了一个最小数量时返回。
- 一台服务器在好几个其他节点之间协调一个请求，并且必须在作答之前收集它们的回复，而不阻塞一个线程。
- 服务器使用一个[单一更新队列](../单一更新队列/)或者一个事件循环，在那里在处理器之内等待会让所有其他工作停滞。
- 完成由能够同时满足许多请求的累积性事件（一个索引或偏移量的推进）触发。

## 何时不使用

- 服务器可以立即根据本地状态作答。一个等待列表只会增加簿记工作。
- 响应来自一个单一的下游调用，而你的运行时已经可以在不阻塞任何东西的情况下等待它，并且没有累积性的完成。一个带有[超时](../超时/)的普通 promise 就足够了。
- 应当由客户端而不是服务器来等待，例如对于需要花费几分钟的作业。转而返回一个状态 URL，就像在[异步请求-应答](../异步请求-应答/)中那样。
- 你需要在一个消息系统中把来自好几个回复的内容组合成一条消息。那是一个[聚合器](../聚合器/)或[分散-聚集](../分散-聚集/)，它们在消息层面而不是在一台服务器之内工作。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 服务器线程和更新队列永远不会因为其他节点而阻塞 | 需要管理额外的状态：条目、截止时间、清扫器 |
| 一次确认就能高效地完成许多请求 | 超时是模棱两可的：在客户端放弃之后，写入仍然可能提交 |
| 一个强制执行截止时间并限制内存的天然位置 | 在领导地位改变或关闭时，必须正确地让所有条目失败 |
| 可以与流水线化一起工作，因为请求的完成与到达无关 | 按键清扫需要一个有序的结构；朴素的列表插入代价为 O(n) |
| 让待处理的工作变得可观察（大小、存在时长），便于监控 | 客户端必须准备好重试，所以写入必须是幂等的 |

核心矛盾在于响应性与确定性之间。等待列表让服务器在等待的同时继续提供服务，而截止时间让客户端不必永远等待，但一次超时并不意味着“没有写入”。它意味着“没有及时确认”。条目可能在片刻之后仍然到达一个法定人数。为这种模棱两可进行设计：给每一次写入一个幂等的身份，让客户端可以安全地重试，并在文档中说明一次超时意味着“结果未知”，而不是“失败”。

## 实现要点

- **键的选择。** 对于法定人数写入，按日志索引作为键，并用[高水位标记](../高水位标记/)来完成。对于写后读或获取请求，按偏移量作为键。对于多节点读取，按请求 ID 作为键，并按每一个条目对回复进行计数。
- **数据结构。** 日志索引是增长的，所以追加通常发生在末尾，而完成从前端移除，一个双端队列可以在常数时间内处理这一点。对于任意的键，使用一个有序映射或一个优先级队列。Kafka 使用分层时间轮来廉价地管理数百万个延迟操作。
- **过期。** 当列表很大时，定期地进行清扫，而不是为每一个条目创建一个定时器。把存在时长和大小报告为指标；一个不断增长的列表常常是一个追随者正在滞后的第一个迹象。
- **领导地位的变化。** 当一个领导者下台时，用一个告诉客户端针对新的领导者重试的错误让每一个待处理的条目失败，就像示例中的 `stepDown` 所做的那样。一个[代时钟](../代时钟/)有助于检测节点已经不再是领导者。
- **响应的顺序。** 在一条流水线化的连接上，响应可能需要按照请求顺序发出。如果条目乱序地完成，就按每一条连接缓冲响应，直到更早的响应完成。
- **测试。** 注入一个时钟。断言确认恰好完成了正确的条目，过期的条目会被拒绝，以及 `failAll` 会让列表变为空。

## 已知应用

- Apache Kafka 代理把带有 `acks=all` 的生产请求和带有最小字节数的获取请求暂存在“炼狱”中，直到它们可以被满足或者超时。
- 诸如 etcd 之类基于 Raft 的系统会持有客户端的提案，直到相应的条目被提交，然后再作出响应。
- Apache ZooKeeper 的领导者只在一个法定人数的追随者确认了提案之后才响应一个客户端写入。

## 相关模式

- [法定人数](../法定人数/)：定义了多少次确认可以完成一个请求。
- [高水位标记](../高水位标记/)：当它推进时，会完成正在等待的写入的那个索引。
- [复制日志](../复制日志/)和[领导者与追随者](../领导者与追随者/)：等待复制的常见场景。
- [单一更新队列](../单一更新队列/)：在请求于列表中等待的同时继续处理。
- [请求管道](../请求管道/)：每条连接上有许多请求，每一个都在准备好时由等待列表完成。
- [关联标识符](../关联标识符/)：把最终的响应路由给正确的调用者。
- [超时](../超时/)：每一个正在等待的条目都需要一个。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Request Waiting List”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/request-waiting-list.html>
- Yasuhiro Matsuda，“Apache Kafka, Purgatory, and Hierarchical Timing Wheels”，Confluent 博客，2015 年。<https://www.confluent.io/blog/apache-kafka-purgatory-hierarchical-timing-wheels/>
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，USENIX Annual Technical Conference，2014 年。<https://raft.github.io/raft.pdf>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。<https://dataintensive.net/>
- Apache Kafka 文档，生产者 `acks` 和消费者 `fetch.min.bytes` 配置。<https://kafka.apache.org/documentation/>
- George Varghese 和 Tony Lauck，“Hashed and Hierarchical Timing Wheels: Data Structures for the Efficient Implementation of a Timer Facility”，ACM Symposium on Operating Systems Principles，1987 年。
- Wikipedia，“Quorum (distributed computing)”。<https://en.wikipedia.org/wiki/Quorum_(distributed_computing)>
