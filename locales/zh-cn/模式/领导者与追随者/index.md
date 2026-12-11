---
title: 领导者与追随者
slug: 领导者与追随者
category: distributed-systems
kind: pattern
summary: 让集群中的一个节点接受并排序所有的更新，并让其他节点复制它的决定，使集群保持一份单一的、一致的历史。
aliases:
  - 领导者-追随者
  - 单主
  - Leader-Follower
  - Single Leader
tags:
  - replication
  - consensus
  - coordination
  - distributed-systems
related:
  - 领导者选举
  - 复制日志
  - 高水位标记
  - 心跳
  - 代时钟
  - 法定人数
  - 主从复制
  - 追随者读取
---
# 领导者与追随者

## 概要

在一个必须对一个更新序列达成一致的集群中，有一个节点被选为领导者。它是唯一接受写入的节点；它在自己的日志中对写入进行排序，并把它们流式传输给其他节点，即追随者，而追随者以同样的顺序应用它们。当领导者失败时，追随者会注意到，并选出一个新的领导者。结果是兼具一个决策者的简单性和多份副本的韧性。

## 别名

领导者-追随者（Leader-Follower）、单主（Single Leader）。数据库文献常常对同样的角色使用主（primary）和从（secondary，或副本 replica）的说法。不要把它与 *Pattern-Oriented Software Architecture, Volume 2* 中的 Leader/Followers 并发模式混为一谈，在后者中，一个池中的线程轮流等待 I/O 事件：名字相同，问题却毫不相关。

## 意图

给一个复制系统恰好一个对相互冲突的更新进行排序的地方，同时保留足够多的数据副本，使丢失任何单个节点，包括领导者，都不会丢失任何已确认的东西。

## 问题

一个订单管理集群运行在三个节点上，使其中一个节点可以失败而不会造成停机。两位客户在同一时刻试图购买一款限量版夹克的最后一件。客户 A 的请求落在节点 1 上；客户 B 的请求落在节点 3 上。每一个节点都检查它的本地副本，看到还剩一件，并接受了订单。几毫秒之后，它们交换了更新，发现这件夹克被卖了两次。

你可以让每一个节点在接受一次写入之前询问其他每一个节点，但那会成倍地增加消息，而且它并不能解决当两个节点同时询问时会发生什么。你可以在前面放一个锁服务，但那样一来锁服务本身就需要复制和故障转移。集群需要的是让每一个更新都经过一个决定顺序的点，并且这个点在它失败时是可以替换的。

## 背景与制约因素

- **相互冲突的写入需要一个单一的顺序。** 两次“预留最后一件夹克”只有在有人决定哪一个先发生时才能得到解决。
- **每一个节点都可能失败。** 包括正在做决定的那个节点。
- **网络会分区。** 一个无法访问其他节点的节点可能仍然在运行，并且仍然相信它是负责人。
- **延迟很重要。** 与每一个节点协调每一次写入是缓慢的；与一个多数进行协调是保证安全的实际最低要求。
- **读取比写入更频繁。** 从任意节点提供读取服务很诱人，这就引出了关于陈旧性的问题。
- **简单性很重要。** 多主和无主的设计是存在的，但它们把冲突解决推给了应用程序。

## 解决方案

通过[领导者选举](../领导者选举/)选出一个节点作为领导者。所有其他节点都是追随者。然后：

1. **客户端把写入发送给领导者。** 一个收到写入的追随者会拒绝它，并告诉客户端谁是领导者，或者转发它。
2. **领导者把写入追加到它的[预写日志](../预写日志/)中**，带上下一个索引和当前的代（任期或纪元）。
3. **领导者把条目复制给它的追随者。** 每一个追随者检查条目来自当前代或者更新一代的领导者，检查它自己的日志直到前一个索引为止都与领导者的日志相匹配，然后进行追加。
4. **一旦一个[法定人数](../法定人数/)拥有了这个条目，它就被提交了。** 领导者推进它的[高水位标记](../高水位标记/)，应用这个条目，并应答客户端。
5. **领导者发送定期的[心跳](../心跳/)消息**，通常是同样携带着高水位标记的空复制请求。
6. **在一个选举超时时间内错过了心跳的追随者会为下一代发起一次选举。** 一个听说了更高一代的领导者会立即下台。

参与者有：

- **领导者**：接受写入，对它们进行排序，复制它们，并决定它们何时被提交。
- **追随者**：存储并应用领导者的日志，监视它的心跳，并重定向客户端。
- **代**：一个随着每一个新领导者而增加的数字，附加在每一条消息上，使陈旧的领导者可以被识别并被忽略。参见[代时钟](../代时钟/)。
- **客户端**：找到领导者，在被重定向或者失败时到别处重试。

复制可以是基于推送的（由领导者发送条目，就像在 Raft 中那样），也可以是基于拉取的（由追随者从领导者那里获取，就像在 Kafka 中那样）。无论哪种方式，模式都是一样的：一个节点做决定，其余的节点跟随。

## 结构

```mermaid
flowchart LR
    C1[Client A] -->|write| L
    C2[Client B] -->|write| F2
    F2 -.->|"redirect: leader is node-1"| C2
    subgraph Cluster, generation 5
      L["node-1<br/>leader"]
      F1["node-2<br/>follower"]
      F2["node-3<br/>follower"]
    end
    L -->|append entries + high-water mark| F1
    L -->|append entries + high-water mark| F2
    F1 -.->|ack| L
    F2 -.->|ack| L
```

客户端 A 直接向领导者写入。客户端 B 到达了一个追随者，后者把它重定向到 node-1。领导者把条目和心跳复制给两个追随者，并对确认进行计数；对于三个节点，一个追随者的确认加上领导者自己的副本就是一个多数。如果 node-1 沉默了，node-2 或 node-3 会为第 6 代发起一次选举。

## 示例

这个节点为一个订单服务同时处理两种角色。当它是一个追随者时，它重定向写入；当它是领导者时，它带着代的检查进行复制；当心跳停止时，它调用一个选举模块。选举本身在[领导者选举](../领导者选举/)中讲述。

```typescript
export type OrderCommand =
  | { type: "place-order"; orderId: string; sku: string; quantity: number }
  | { type: "cancel-order"; orderId: string };

export interface LogEntry {
  index: number;
  generation: number;
  command: OrderCommand;
}

export interface AppendRequest {
  generation: number;
  leaderId: string;
  prevIndex: number;
  prevGeneration: number;
  entries: LogEntry[];
  highWaterMark: number;
}

export interface AppendResponse {
  generation: number;
  success: boolean;
  matchIndex: number;
}

export interface PeerTransport {
  append(peerId: string, request: AppendRequest): Promise<AppendResponse>;
}

export class NotLeaderError extends Error {
  constructor(readonly leaderHint: string | undefined) {
    super("Not the leader" + (leaderHint ? "; try " + leaderHint : ""));
    this.name = "NotLeaderError";
  }
}

export class ClusterNode {
  role: "leader" | "follower" = "follower";
  generation = 0;
  leaderId: string | undefined;
  highWaterMark = 0;
  private readonly log: LogEntry[] = [];
  private readonly matchIndex = new Map<string, number>();
  private lastHeartbeatAt: number;

  constructor(
    readonly id: string,
    private readonly peers: readonly string[],
    private readonly transport: PeerTransport,
    private readonly electionTimeoutMs: number,
    private readonly startElection: (nextGeneration: number) => void,
    private readonly now: () => number = Date.now,
  ) {
    this.lastHeartbeatAt = now();
  }

  /** Client entry point for writes. */
  async submit(command: OrderCommand): Promise<LogEntry> {
    if (this.role !== "leader") throw new NotLeaderError(this.leaderId);
    const entry: LogEntry = { index: this.log.length + 1, generation: this.generation, command };
    this.log.push(entry); // a real node appends durably here
    await this.replicateUntilMajority(entry.index);
    return entry;
  }

  /** Called by the election module once this node has won. */
  becomeLeader(generation: number): void {
    this.role = "leader";
    this.generation = generation;
    this.leaderId = this.id;
    for (const peer of this.peers) this.matchIndex.set(peer, 0);
  }

  /** Follower side of replication and heartbeats. */
  handleAppend(request: AppendRequest): AppendResponse {
    if (request.generation < this.generation) {
      return { generation: this.generation, success: false, matchIndex: 0 }; // stale leader
    }
    this.generation = request.generation;
    this.role = "follower";
    this.leaderId = request.leaderId;
    this.lastHeartbeatAt = this.now();

    const prev = this.log[request.prevIndex - 1];
    if (request.prevIndex > 0 && prev?.generation !== request.prevGeneration) {
      return { generation: this.generation, success: false, matchIndex: Math.min(this.log.length, request.prevIndex - 1) };
    }
    for (const entry of request.entries) {
      const existing = this.log[entry.index - 1];
      if (existing?.generation === entry.generation) continue; // already have it
      if (existing) this.log.length = entry.index - 1; // conflicting suffix from an old leader
      this.log.push(entry);
    }
    const lastNew = request.prevIndex + request.entries.length;
    this.highWaterMark = Math.max(this.highWaterMark, Math.min(request.highWaterMark, lastNew));
    return { generation: this.generation, success: true, matchIndex: lastNew };
  }

  /** Called on a timer: leaders send heartbeats, followers watch for silence. */
  tick(): void {
    if (this.role === "leader") {
      void this.replicateUntilMajority(this.log.length).catch(() => undefined);
    } else if (this.now() - this.lastHeartbeatAt > this.electionTimeoutMs) {
      this.lastHeartbeatAt = this.now();
      this.startElection(this.generation + 1);
    }
  }

  private replicateUntilMajority(index: number): Promise<void> {
    const needed = Math.floor((this.peers.length + 1) / 2); // acks needed besides our own
    if (needed === 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let acks = 0;
      let failures = 0;
      for (const peer of this.peers) {
        this.replicateTo(peer)
          .then((matched) => {
            if (matched >= index && ++acks === needed) {
              this.highWaterMark = Math.max(this.highWaterMark, index);
              resolve();
            } else if (matched < index && ++failures > this.peers.length - needed) {
              reject(new Error("Could not reach a majority for entry " + index));
            }
          })
          .catch((error: unknown) => {
            if (++failures > this.peers.length - needed) reject(error);
          });
      }
    });
  }

  private async replicateTo(peer: string): Promise<number> {
    const from = this.matchIndex.get(peer) ?? 0;
    const response = await this.transport.append(peer, {
      generation: this.generation,
      leaderId: this.id,
      prevIndex: from,
      prevGeneration: this.log[from - 1]?.generation ?? 0,
      entries: this.log.slice(from),
      highWaterMark: this.highWaterMark,
    });
    if (response.generation > this.generation) {
      this.role = "follower"; // a newer leader exists: step down
      this.generation = response.generation;
      this.leaderId = undefined;
      throw new NotLeaderError(undefined);
    }
    this.matchIndex.set(peer, response.matchIndex);
    return response.success ? response.matchIndex : -1;
  }
}
```

客户端保留一个关于当前领导者的提示，并遵循重定向。有限的尝试次数可以防止一个正处于选举之中的集群变成一个无限循环。

```typescript
type NodeDirectory = Map<string, Pick<ClusterNode, "submit">>;

export async function placeOrder(
  nodes: NodeDirectory,
  command: OrderCommand,
  startWith: string,
): Promise<LogEntry> {
  let target: string | undefined = startWith;
  for (let attempt = 0; attempt < 5; attempt++) {
    const node = target ? nodes.get(target) : undefined;
    const candidate = node ?? [...nodes.values()][attempt % nodes.size]!;
    try {
      return await candidate.submit(command);
    } catch (error) {
      if (!(error instanceof NotLeaderError)) throw error;
      target = error.leaderHint;
      await new Promise((r) => setTimeout(r, 50 * 2 ** attempt)); // election may be in progress
    }
  }
  throw new Error("No leader available for order " + command.orderId);
}
```

示例省略了持久存储、对单个追随者的重试，以及把已提交的条目应用到订单状态，它们中的每一项都有自己的目录条目。它的要点在于形态：写入经过一个节点，每一条消息都携带着一个代，而来自更老一代的任何东西都会被拒绝。

## 何时使用

- 好几个节点持有同一份数据的副本，而更新可能会冲突，所以它们需要一个单一的顺序。
- 你在构建一个必须在故障中保持一致的协调服务、元数据存储或复制状态机。
- 你对数据进行分区，并且每个分区需要一个权威，就像 Kafka 对每一个主题分区所做的那样。
- 写入量适中，并且可以通过一个节点（每个分区）汇集而不会成为瓶颈。
- 你希望客户端看到线性一致的写入，而无需在应用程序代码中解决冲突。

## 何时不使用

- 节点必须在彼此断开连接时接受写入，就像在多区域双活或离线优先的应用程序中那样。使用[多主复制](../多主复制/)或者一个[无冲突复制数据类型](../无冲突复制数据类型/)。
- 分区下的可用性比一个单一的顺序更重要，并且按键的冲突是可以接受的：[无主复制](../无主复制/)完全避免了故障转移的停顿。
- 你只需要一个数据库的、带有异步复制以及手动或工具驱动的故障转移的只读副本。那是[主从复制](../主从复制/)，一种更狭窄的、特定于数据库的安排，没有法定人数提交。
- 只应当有一个实例运行一项任务，并且没有数据被复制。仅仅使用[领导者选举](../领导者选举/)就足够了。
- 写入量超出了一个节点所能处理的范围。先进行分区，然后对每一个分区应用这个模式。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 由一个节点对写入进行排序，所以冲突不会出现 | 领导者是写入的吞吐量瓶颈 |
| 已提交的数据可以挺过任何少数节点的丢失 | 在一次选举期间不接受任何写入，通常持续一秒或更长 |
| 对于客户端和运维人员来说，心智模型很简单 | 客户端需要发现领导者并处理重定向 |
| 追随者提供冗余，并且可以提供读取服务 | 除非采取额外的步骤，否则追随者读取可能是陈旧的 |
| 代让陈旧的领导者变得无害 | 需要一个多数是可达的；一次分区中处于少数的一侧会停止 |

核心矛盾在于故障下的一致性与可用性之间，这正是 [CAP 定理](https://en.wikipedia.org/wiki/CAP_theorem)所指出的权衡。让写入经过一个需要一个多数的领导者，给了你一份单一的、线性一致的历史，而代价是每当领导者正在被替换或者多数节点不可达时，你就失去了写入的可用性。调整选举超时，让这个窗口保持简短，同时又不会在每一次网络抖动时都触发选举，并对数据进行分区，使一个领导者的失败只影响其中的一小部分。

## 实现要点

- **把代附加到一切东西上。** 请求、响应和存储的条目。一个看到更高一代的节点会采用它并下台；一个看到更低一代的节点会拒绝这条消息。
- **检查日志的一致性，而不仅仅是代。** `prevIndex` 和 `prevGeneration` 检查正是保证追随者的日志是领导者日志的前缀的东西。
- **让选举超时随机化。** Raft 使用随机化的超时，使追随者不会全都同时发起选举而分散选票。
- **领导者可能会误以为自己是领导者。** 一个被分区的领导者可能会继续接受它永远无法提交的写入。除非它最近已经与一个多数确认了它的领导地位，或者持有一个[租约](../租约/)，否则它绝不能把来自它自己状态的读取当作是最新的来应答。
- **进行批处理和流水线化。** 每个请求发送好几个条目，并且不要等待一次往返完成之后才开始下一次；参见目录中的 Request Batch 和 Request Pipeline 条目。
- **用故障注入进行测试。** 对领导者进行分区，用一个调试器或 `SIGSTOP` 暂停它，然后在之后恢复它。诸如 Jepsen 之类的工具通过这种方式在许多生产系统中发现了真正的缺陷。

## 已知应用

- 诸如 etcd、HashiCorp Consul、CockroachDB 和 TiKV 之类基于 Raft 的系统为每一个组选举一个领导者，并把它的日志复制给追随者。
- Apache ZooKeeper 的集合（ensemble）有一个通过 Zab 协议对所有写入进行排序的领导者。
- Apache Kafka 为每一个分区选举一个领导者副本；追随者从它那里获取数据，而控制器追踪哪些副本处于同步状态。在 KRaft 模式下，控制器本身构成一个 Raft 风格的法定人数。
- MongoDB 副本集有一个接受写入的主节点，以及复制它的操作日志的从节点。

## 相关模式

- [领导者选举](../领导者选举/)：领导者如何被选出和替换。
- [复制日志](../复制日志/)：被复制到追随者的领导者日志，在其之上加上共识规则。
- [高水位标记](../高水位标记/)：领导者如何决定一个条目已被提交并告知追随者。
- [心跳](../心跳/)：追随者如何知道领导者还活着。
- [代时钟](../代时钟/)：区分当前的领导者与陈旧的领导者。
- [法定人数](../法定人数/)：在一个条目被算数之前必须持有它的那个多数。
- [主从复制](../主从复制/)：数据库复制中的亲戚，通常是异步的，并且没有法定人数提交。
- [追随者读取](../追随者读取/)：从追随者提供读取服务，以及这对一致性有什么影响。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“Leader and Followers”一章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Leader and Followers”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/leader-follower.html>
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，USENIX Annual Technical Conference，2014 年。<https://raft.github.io/raft.pdf>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 5 章“Replication”。<https://dataintensive.net/>
- Patrick Hunt、Mahadev Konar、Flavio Junqueira 和 Benjamin Reed，“ZooKeeper: Wait-free Coordination for Internet-scale Systems”，USENIX Annual Technical Conference，2010 年。<https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Flavio Junqueira、Benjamin Reed 和 Marco Serafini，“Zab: High-performance broadcast for primary-backup systems”，IEEE/IFIP International Conference on Dependable Systems and Networks（DSN），2011 年。
- Apache Kafka 文档，“Replication”设计一节。<https://kafka.apache.org/documentation/>
- MongoDB 文档，“Replication”。<https://www.mongodb.com/docs/manual/replication/>
- Douglas Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年（关于同名但不相关的并发模式）。
