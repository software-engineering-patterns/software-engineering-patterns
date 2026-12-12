---
title: 高水位标记
slug: 高水位标记
category: distributed-systems
kind: pattern
summary: 追踪已被副本的一个法定人数存储的最高日志索引，并只把直到那个索引为止的条目视为已提交和可见的。
aliases:
  - 提交索引
  - 高水位线
  - Commit Index
  - High Watermark
tags:
  - replication
  - consistency
  - consensus
  - distributed-systems
related:
  - 复制日志
  - 法定人数
  - 领导者与追随者
  - 低水位标记
  - 预写日志
  - 代时钟
  - 追随者读取
  - 请求等待列表
---
# 高水位标记

## 概要

在一个复制日志中，领导者在追随者拥有条目之前就在本地追加了它们。高水位标记是已被副本的一个[法定人数](https://en.wikipedia.org/wiki/Quorum_(distributed_computing))持久存储的最后一个条目的索引。位于标记处或标记之下的条目是已提交的：它们可以挺过任何少数节点的丢失，所以它们可以被应用、向客户端确认，并展示给读取者。高于它的条目仍然是临时的。

## 别名

提交索引（Commit Index，Raft 中的术语）、高水位线（High Watermark，Apache Kafka 中的术语），在某些数据库中称为多数提交点。不要把它与 Node.js 流中被称为 `highWaterMark` 的缓冲区大小阈值混为一谈，后者关乎背压，而不是复制。

## 意图

在一个复制日志中，在安全的东西与不安全的东西之间画出一条清晰的界线，使任何人，无论是客户端还是副本，都不会根据一个领导者故障仍然可能抹去的条目采取行动。

## 问题

以一个由三个节点组成的账本集群为例。领导者收到“给账户 42 入账 500 美元”，把它作为条目 108 追加到它自己的[预写日志](../预写日志/)中，并开始把它发送给两个追随者。一个读取者向领导者询问账户 42 的余额。领导者的日志中有条目 108，所以它很想把这 500 美元包含进去。

现在，在任何一个追随者收到条目 108 之前，领导者的网线被拔掉了。追随者们选举出一个新的领导者，而它从未听说过这笔入账。读取者已经看到了 500 美元，而这笔钱已经不存在于集群所能触及的任何地方。如果读取者是一个让客户花掉了那笔钱的支付界面，你现在就有了一笔真实的损失。

同样的问题也会出现在追随者上。一个已经从旧领导者那里收到了条目 106 到 110 的追随者，无法知道整个集群会保留其中的哪些条目。如果它把它们全都应用到它的状态中并提供读取服务，它可能会暴露出那些新的领导者之后会覆盖掉的条目。

你需要一条每一个节点都可以在本地应用的规则：直到这个索引为止，日志是最终的，而超出它的任何东西都不应当可见。

## 背景与制约因素

- **复制不是瞬间完成的。** 总是有一个时间窗口，在其中领导者拥有追随者所缺少的条目。
- **任何少数节点都可能失败。** 一个存储在多数节点上的条目会出现在任何未来的多数节点中的至少一个节点上，所以一个被正确选举出来的新领导者会拥有它。一个位于少数节点上的条目则没有这样的保证。
- **客户端想要快速的确认。** 等待每一个副本会让最慢的节点决定延迟；等待一个多数是保证安全的最低要求。
- **追随者在设计上就是落后的。** 它们在领导者之后才得知提交，通常是在下一条复制消息或心跳中。
- **领导者会更换。** 一个新的领导者可能持有来自一个更早的领导者、其提交状态未知的条目，而它绝不能天真地对这些条目的副本进行计数。

## 解决方案

领导者为每一个追随者追踪那个追随者已经确认过的最高日志索引（它的匹配索引）。在每一次确认之后，它计算出存在于一个多数节点（包括它自己）上的最高索引。如果那个索引高于当前的标记，它就成为新的高水位标记。

然后领导者：

- 按顺序把已提交的条目应用到它的状态机；
- 完成那些在等待这些条目的客户端请求（一个[请求等待列表](../请求等待列表/)）；
- 在每一个发给追随者的复制请求和心跳中包含当前的高水位标记。

每一个追随者只把条目应用到它最后收到的高水位标记为止，并且只从那个已应用的状态提供读取服务（如果它提供任何读取服务的话）。

有两条规则保证标记的安全：

- **它永远不会后退。** 一旦一个条目被提交了，它就保持已提交的状态。
- **一个领导者只通过对它自己任期的条目进行计数来推进它。** 在 Raft 中，一个新的领导者不会仅仅因为一个旧的条目现在被一个多数节点所持有，就宣布它已提交；它会提交一个属于它自己这一代的条目，这会隐式地提交它之前的一切。这正是一个[代时钟](../代时钟/)发挥作用的地方。

参与者有领导者的复制追踪器（匹配索引和标记）、待定客户端请求的等待列表、存储条目并得知标记的追随者，以及每一个节点上只应用已提交条目的状态机。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant L as Leader
    participant F1 as Follower 1
    participant F2 as Follower 2
    C->>L: credit acc-42 $500
    L->>L: append entry 108
    par replicate
      L->>F1: append 108 (high-water mark 107)
      L->>F2: append 108 (high-water mark 107)
    end
    F1-->>L: ack, match index 108
    L->>L: 108 is on 2 of 3 nodes: high-water mark = 108
    L->>L: apply 108
    L-->>C: committed
    L->>F1: heartbeat (high-water mark 108)
    L->>F2: heartbeat (high-water mark 108)
    F1->>F1: apply up to 108
```

对于三个节点，领导者加上一个追随者就是一个多数。一旦追随者 1 确认了条目 108，领导者就可以提高标记、应用这个条目并应答客户端，而无需等待较慢的追随者 2。追随者在下一条消息中得知新的标记，并应用到它为止。

## 示例

下面的追踪器运行在一个账本集群的领导者内部。它根据匹配索引计算标记，拒绝通过对来自更早一代的条目进行计数来提交，并在客户端请求的条目被提交之后兑现等待中的请求。

```typescript
export class CommitTimeoutError extends Error {
  constructor(readonly index: number) {
    super("Entry " + index + " was not committed in time");
    this.name = "CommitTimeoutError";
  }
}

interface Waiter {
  index: number;
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class HighWaterMarkTracker {
  private highWaterMark = 0;
  private readonly matchIndex = new Map<string, number>();
  private waiters: Waiter[] = [];

  constructor(
    private readonly followerIds: readonly string[],
    private readonly currentGeneration: number,
    private readonly generationOf: (index: number) => number,
    private readonly onCommit: (upTo: number) => void,
  ) {
    for (const id of followerIds) this.matchIndex.set(id, 0);
  }

  get current(): number {
    return this.highWaterMark;
  }

  /** Called after the leader durably appends locally and after each follower ack. */
  update(leaderLastIndex: number, followerId?: string, followerMatchIndex?: number): void {
    if (followerId !== undefined && followerMatchIndex !== undefined) {
      const previous = this.matchIndex.get(followerId) ?? 0;
      this.matchIndex.set(followerId, Math.max(previous, followerMatchIndex));
    }

    const indexes = [leaderLastIndex, ...this.matchIndex.values()].sort((a, b) => b - a);
    const majority = Math.floor(indexes.length / 2) + 1;
    const candidate = indexes[majority - 1] ?? 0;

    if (candidate <= this.highWaterMark) return; // never move backward
    if (this.generationOf(candidate) !== this.currentGeneration) return; // see Raft section 5.4.2

    this.highWaterMark = candidate;
    this.onCommit(candidate);
    this.releaseWaiters();
  }

  waitForCommit(index: number, timeoutMs: number): Promise<void> {
    if (index <= this.highWaterMark) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const waiter: Waiter = {
        index,
        resolve,
        reject,
        timer: setTimeout(() => {
          this.waiters = this.waiters.filter((w) => w !== waiter);
          reject(new CommitTimeoutError(index));
        }, timeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  /** Fails all pending requests, for example when this node stops being leader. */
  abandon(reason: Error): void {
    for (const w of this.waiters) {
      clearTimeout(w.timer);
      w.reject(reason);
    }
    this.waiters = [];
  }

  private releaseWaiters(): void {
    const ready = this.waiters.filter((w) => w.index <= this.highWaterMark);
    this.waiters = this.waiters.filter((w) => w.index > this.highWaterMark);
    for (const w of ready) {
      clearTimeout(w.timer);
      w.resolve();
    }
  }
}
```

领导者把追踪器连接到它的写入路径和它的复制响应中。注意，客户端只在提交之后才会得到应答，而读取是从已应用的状态提供的，它永远不会跑在标记之前。

```typescript
interface LedgerEntry {
  index: number;
  generation: number;
  accountId: string;
  deltaCents: number;
}

declare function appendDurably(entry: LedgerEntry): Promise<void>;
declare function replicateToFollowers(entry: LedgerEntry, highWaterMark: number): void;

const GENERATION = 7;
const log: LedgerEntry[] = [];
const balances = new Map<string, number>();
let appliedIndex = 0;

const tracker = new HighWaterMarkTracker(
  ["ledger-2", "ledger-3"],
  GENERATION,
  (index) => log[index - 1]?.generation ?? -1,
  (upTo) => {
    for (; appliedIndex < upTo; appliedIndex++) {
      const entry = log[appliedIndex]!;
      balances.set(entry.accountId, (balances.get(entry.accountId) ?? 0) + entry.deltaCents);
    }
  },
);

export async function credit(accountId: string, deltaCents: number): Promise<number> {
  const entry: LedgerEntry = { index: log.length + 1, generation: GENERATION, accountId, deltaCents };
  log.push(entry);
  await appendDurably(entry);
  replicateToFollowers(entry, tracker.current);
  tracker.update(log.length);
  await tracker.waitForCommit(entry.index, 2_000);
  return balances.get(accountId) ?? 0;
}

// Called by the replication layer when a follower acknowledges.
export function onFollowerAck(followerId: string, matchIndex: number): void {
  tracker.update(log.length, followerId, matchIndex);
}

export function readBalance(accountId: string): number {
  return balances.get(accountId) ?? 0; // only committed entries are ever applied
}
```

如果领导者在条目 108 到达一个追随者之前失去了它的地位，`waitForCommit` 会超时或者 `abandon` 会拒绝它，而客户端收到的是一个错误，而不是一个虚假的“完成”。然后客户端应当带着一个幂等键进行重试，因为这个条目仍然可能在新的领导者之下被提交。

## 何时使用

- 你用[领导者与追随者](../领导者与追随者/)在节点之间复制一个日志，并在每一个副本都拥有写入之前就确认它们。
- 客户端或下游的消费者绝不能观察到一次故障转移可能会回滚的数据。
- 追随者把日志应用到一个状态机，并且可能提供读取服务。
- 你需要一个单一的数字来描述复制的进度，用于监控以及决定消费者可以读取什么。

## 何时不使用

- 复制在设计上就是异步的，而你接受在故障转移时丢失最近的写入，就像在许多主从数据库设置中那样。没有法定人数可供计算；参见[主从复制](../主从复制/)。
- 你使用带有按请求读写法定人数的[无主复制](../无主复制/)。每一个操作决定它自己的一致性；没有一个单一的日志位置可供标记。
- 你在决定什么可以被删除。那是位于日志另一端的[低水位标记](../低水位标记/)。
- 你在一个流处理器中追踪事件时间的进度。那里的“水位线”指的是一个不相关的东西。
- 单个节点持有数据。它自己已刷新的日志就已经是提交点了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端只看到能挺过任何少数节点故障的数据 | 写入延迟至少包括一次到一个追随者的往返 |
| 快速的追随者承载着提交；缓慢的追随者不会拖累它 | 追随者比领导者晚一条消息才看到提交 |
| 一个单调的数字就能刻画复制的安全性 | 需要在领导者更换时进行谨慎的处理 |
| 天然地驱动应用循环和客户端确认 | 一个被分区的领导者会继续接受可能永远不会被提交的条目 |
| 易于以最后一个索引与标记之间的差距进行监控 | 从追随者读取，相对于领导者可能是陈旧的 |

核心矛盾在于延迟与安全之间。用一个多数而不是所有的副本来推进标记，可以防止一个缓慢的节点拖住集群，同时保持已提交的条目能挺过故障转移这一保证。代价是在任何时刻都可能有少数副本落后，而当你从它们那里读取时，这一点就很重要：[追随者读取](../追随者读取/)必须要么接受这种陈旧性，要么先向领导者询问当前的标记。

## 实现要点

- **代的检查很重要。** 经典的缺陷是一个新的领导者因为一个来自旧任期的条目现在位于一个多数节点上而提交了它，之后一个更晚被选举出来的不同节点覆盖了它。Raft 的论文详细地讲解了这个案例；只提交来自当前这一代的条目，并让它们带上更早的条目。
- **追随者可能会截断。** 在一次领导者更换时，一个追随者可能拥有与新领导者的日志相冲突的未提交条目。在重启时截断高于高水位标记的一切是 Kafka 最初的做法，而在它被证明在某些故障序列中会丢失数据或者产生分歧之后，KIP-101 用基于领导者纪元（leader epoch）的截断取代了它。
- **持久化你所需要的东西。** Raft 并不要求持久化提交索引，因为它可以被重新计算；尽管如此，许多实现还是会持久化它以加快重启。
- **把它暴露给消费者。** 在 Kafka 中，消费者只能读取到高水位线为止，这防止了它们处理那些可能会消失的消息。
- **留意差距。** 当领导者的最后一个索引与标记之间的距离增长时发出告警：这意味着追随者很慢或者无法访问，而写入即将开始超时。

## 已知应用

- Raft 在每一个服务器上维护一个 `commitIndex`；诸如 etcd、HashiCorp Consul 和 CockroachDB 之类的实现都建立在它之上。
- Apache Kafka 为每一个分区追踪一个高水位线，当所有同步副本都拥有一个偏移量时推进它，并且只让消费者读取低于它的内容。
- Apache ZooKeeper 的 Zab 协议在追随者的一个法定人数确认了一个提案之后就提交它。
- MongoDB 副本集追踪一个多数提交点，它支撑着写关注为“majority”的写入以及读关注为“majority”的读取。

## 相关模式

- [复制日志](../复制日志/)：这个模式定义了其提交点的那个日志。
- [法定人数](../法定人数/)：决定一个条目何时是安全的多数规则。
- [领导者与追随者](../领导者与追随者/)：领导者计算标记并分发它。
- [低水位标记](../低水位标记/)：位于日志另一端的丢弃点。
- [预写日志](../预写日志/)：每一个节点上条目的本地持久副本。
- [代时钟](../代时钟/)：防止一个新的领导者仅仅通过计数来提交旧的条目。
- [请求等待列表](../请求等待列表/)：保存客户端请求，直到标记越过它们的条目。
- [追随者读取](../追随者读取/)：追随者只从位于它们所知道的标记处或标记之下的状态提供读取服务。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“High-Water Mark”一章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“High-Water Mark”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/high-watermark.html>
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，USENIX Annual Technical Conference，2014 年。<https://raft.github.io/raft.pdf>
- Apache Kafka，“KIP-101: Alter Replication Protocol to use Leader Epoch rather than High Watermark for Truncation”。<https://cwiki.apache.org/confluence/display/KAFKA/KIP-101+-+Alter+Replication+Protocol+to+use+Leader+Epoch+rather+than+High+Watermark+for+Truncation>
- Apache Kafka 文档，“Replication”设计一节。<https://kafka.apache.org/documentation/>
- Flavio Junqueira、Benjamin Reed 和 Marco Serafini，“Zab: High-performance broadcast for primary-backup systems”，IEEE/IFIP International Conference on Dependable Systems and Networks（DSN），2011 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 5 章和第 9 章。<https://dataintensive.net/>
- MongoDB 文档，“Write Concern”。<https://www.mongodb.com/docs/manual/reference/write-concern/>
