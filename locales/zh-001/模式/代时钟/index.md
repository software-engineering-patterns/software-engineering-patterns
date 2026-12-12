---
title: 代时钟
slug: 代时钟
category: distributed-systems
kind: pattern
summary: 用一个单调递增的代为每一个领导期编号，持久化它，并把它附加到每一条消息上，使节点可以拒绝来自一个已经被替换的领导者的请求。
aliases:
  - 纪元
  - 任期
  - 领导者纪元
  - Epoch
  - Term
  - Leader epoch
tags:
  - leadership
  - consensus
  - distributed-systems
  - split-brain
related:
  - 领导者选举
  - 领导者与追随者
  - 防护令牌
  - 租约
  - 心跳
  - 兰波特时钟
  - 复制日志
  - 法定人数
---
# 代时钟

## 概要

代时钟是一个单一的计数器，每当一个集群有了一个新的领导者时，它就加一。领导者用它的代给它发送的每一个请求盖上戳记，而其他每一个节点都记住它所看到过的最高的代，并拒绝任何更旧的东西。于是，一个被暂停了、被分区了或者只是迟迟没有注意到自己已被替换的领导者就变得无害了：一旦它开口说话，它陈旧的代就会暴露它，而集群会告诉它下台。

## 别名

纪元（Epoch，ZooKeeper 的 Zab、Kafka 的控制器纪元和领导者纪元）、任期（Term，Raft）、选票编号或提案编号（Paxos，扮演着相关的角色）。“Generation Clock”这个名称来自 Unmesh Joshi 的目录。

## 意图

通过给每一个领导期一个唯一的、有序的身份，所有节点都可以廉价地比较它，并且它可以挺过重启，来检测并消除陈旧领导者的影响。

## 问题

设想一个由三个节点组成的复制订单事件日志。节点 A 是领导者，它把每一个新订单复制给 B 和 C。一次长时间的[垃圾回收](https://en.wikipedia.org/wiki/Garbage_collection_(computer_science))停顿让 A 冻结了十二秒。B 和 C 不再收到[心跳](../心跳/)，断定 A 已经死了，并选举 B 作为新的领导者。B 开始接受订单。

然后 A 醒来了。从 A 的角度看，什么也没有发生：它的最后一条指令是“把订单 9001 复制给追随者”，于是它照做了。C 收到了来自 A 的一个追加请求，以及来自 B 的、针对同一个日志位置的一个追加请求。它应当接受哪一个？

没有额外的信息，C 无法分辨。两者都声称自己是领导者。如果 C 接受了 A 的写入，它可能会覆盖掉一个 B 已经向一位客户确认过的订单。通过时间戳来询问“谁是领导者？”也无济于事：A 和 B 的挂钟并不一致，而 A 的时钟在它暂停期间并没有停止。C 需要的是一个说明哪一个领导者更新的值，它独立于时钟，也独立于任何一个节点对它自己的看法。

## 背景与制约因素

- **领导者可能在不知情的情况下被替换。** 停顿、分区和缓慢的网络会让一个旧的领导者在集群已经向前推进之后仍然继续行动。
- **挂钟无法为领导地位排序。** [时钟漂移](https://en.wikipedia.org/wiki/Clock_drift)和时间同步调整让时间戳在这方面不可靠。
- **检查必须是廉价的。** 它会在一个追随者收到的每一个请求上运行。
- **重启绝不能重置历史。** 一个重启之后忘记了当前代的节点可能会再次接受一个陈旧的领导者。
- **这里只有领导地位的变化才重要。** 你不需要对每一个事件进行排序，只需要把一个领导期与下一个区分开来。

## 解决方案

在每一个节点上保存一个整数，即代，并把它持久地存储起来。每当一个节点发起一次选举或者成为领导者时，它都把代增加到超过它所看到过的任何值，并在使用它之前持久化这个新值。因此，一个通过一个[法定人数](../法定人数/)的选票赢得选举的节点所持有的代，是任何更早的领导者都从未拥有过的。

来自一个领导者的每一条消息都携带着它的代。每一个接收者都应用三条规则：

1. **低于我的**：拒绝，并用我当前的代作答，使发送者得知它是陈旧的。
2. **高于我的**：采用新的代，持久化它，并且如果我曾是一个领导者或候选者，就下台成为追随者。
3. **等于我的**：正常处理。

被废黜的领导者在收到一个携带着更高代的拒绝时会立即下台。被日志写入的数据也可以标注上产生它的那个代，这有助于追随者找到并截断那些由一个从未让它们被提交的领导者所写入的条目。

参与者有：

- **代**：一个单调递增的整数，持久地存储在每一个节点上。
- **领导者**：在当选时获得一个新的代，并把它附加到每一个请求上。
- **追随者**：把传入的代与它们自己的进行比较，并拒绝陈旧的代。
- **选举机制**：决定哪一个节点得到新的代；参见[领导者选举](../领导者选举/)。

代时钟是[兰波特时钟](../兰波特时钟/)的一个狭义的近亲。两者都是在没有挂钟时间的情况下对事物进行排序的逻辑计数器，但一个兰波特时钟在每一个事件上都会走动，以对所有事件进行排序，而一个代只在领导地位改变时才会走动，以对领导者进行排序。

## 结构

```mermaid
sequenceDiagram
    participant A as Node A (old leader)
    participant B as Node B
    participant C as Node C
    Note over A,C: generation 4, A is leader
    Note over A: long GC pause
    B->>C: request vote, generation 5
    C-->>B: vote granted, C now at generation 5
    Note over B: B is leader in generation 5
    B->>C: append(order 9001), generation 5
    C-->>B: ok
    Note over A: A resumes
    A->>C: append(order 9001), generation 4
    C-->>A: rejected, current generation is 5
    Note over A: A steps down to follower
```

B 的选举把集群推进到第 5 代。C 在投票之后立即持久化了 5。当 A 醒来并发送一个来自第 4 代的请求时，C 拒绝了它，并告诉 A 当前的代。A 得知它已经被替换，并成为一个追随者，而无需任何节点去查询一个时钟。

## 示例

示例展示了订单事件日志的一个副本。代在启动时从持久存储中加载，并在被使用之前保存，所以一次崩溃无法让节点忘记它。

```typescript
interface OrderEvent {
  orderId: string;
  type: "placed" | "paid" | "shipped";
  generation: number; // the leadership period that wrote this entry
}

interface GenerationStore {
  load(): Promise<number>;
  save(generation: number): Promise<void>; // must be durable (fsync) before resolving
}

interface AppendRequest {
  leaderId: string;
  generation: number;
  entries: Omit<OrderEvent, "generation">[];
}

type AppendResponse =
  | { ok: true; generation: number }
  | { ok: false; generation: number; reason: "stale-generation" };

export class StaleLeaderError extends Error {
  constructor(readonly currentGeneration: number) {
    super(`leadership lost: cluster is at generation ${currentGeneration}`);
    this.name = "StaleLeaderError";
  }
}

export class OrderLogReplica {
  private role: "leader" | "follower" = "follower";
  private readonly log: OrderEvent[] = [];

  private constructor(
    readonly id: string,
    private generation: number,
    private readonly store: GenerationStore,
  ) {}

  static async open(id: string, store: GenerationStore): Promise<OrderLogReplica> {
    return new OrderLogReplica(id, await store.load(), store);
  }

  get currentGeneration(): number {
    return this.generation;
  }

  // Called when this node starts an election; votes are collected elsewhere.
  async nextGenerationForElection(): Promise<number> {
    const next = this.generation + 1;
    await this.store.save(next);
    this.generation = next;
    return next;
  }

  becomeLeader(wonGeneration: number): void {
    if (wonGeneration !== this.generation) throw new StaleLeaderError(this.generation);
    this.role = "leader";
  }

  async handleAppend(request: AppendRequest): Promise<AppendResponse> {
    if (request.generation < this.generation) {
      return { ok: false, generation: this.generation, reason: "stale-generation" };
    }
    if (request.generation > this.generation) {
      await this.adopt(request.generation);
    }
    for (const entry of request.entries) this.log.push({ ...entry, generation: request.generation });
    return { ok: true, generation: this.generation };
  }

  async replicate(
    entries: Omit<OrderEvent, "generation">[],
    followers: { send(request: AppendRequest): Promise<AppendResponse> }[],
  ): Promise<void> {
    if (this.role !== "leader") throw new StaleLeaderError(this.generation);
    const request: AppendRequest = { leaderId: this.id, generation: this.generation, entries };
    const responses = await Promise.allSettled(followers.map((f) => f.send(request)));

    for (const result of responses) {
      if (result.status === "fulfilled" && !result.value.ok && result.value.generation > this.generation) {
        await this.adopt(result.value.generation);
        throw new StaleLeaderError(result.value.generation);
      }
    }
    for (const entry of entries) this.log.push({ ...entry, generation: this.generation });
  }

  private async adopt(generation: number): Promise<void> {
    await this.store.save(generation); // persist before acting on it
    this.generation = generation;
    this.role = "follower";
  }
}
```

这里是问题中的场景，针对这个类演示一遍。一个真实的系统还会在提交之前等待一个法定人数的确认，这个示例把那部分留给了[领导者与追随者](../领导者与追随者/)。

```typescript
declare function fileStore(path: string): GenerationStore;

const c = await OrderLogReplica.open("node-c", fileStore("/var/lib/orders/c/generation"));

// B won the election for generation 5 and replicates first.
const fromB = await c.handleAppend({
  leaderId: "node-b",
  generation: 5,
  entries: [{ orderId: "9001", type: "placed" }],
});
console.log(fromB); // { ok: true, generation: 5 }

// A wakes from its pause, still believing it leads generation 4.
const fromA = await c.handleAppend({
  leaderId: "node-a",
  generation: 4,
  entries: [{ orderId: "9001", type: "paid" }],
});
console.log(fromA); // { ok: false, generation: 5, reason: "stale-generation" }
```

当 A 的 `replicate` 调用看到那个响应时，它会采用第 5 代，成为一个追随者，并抛出 `StaleLeaderError`，而它的请求处理器会把这个异常变成一个给客户端的“不是领导者，请针对 node-b 重试”的回复。

## 何时使用

- 一个集群会选举一个领导者，而一个旧的领导者可能会在它被替换之后继续行动。
- 追随者必须针对每一条消息决定是否服从发送者。
- 你在复制一个日志，并需要把在一个领导者之下写入的条目与在另一个领导者之下写入的条目区分开来，以便在故障转移之后截断相互冲突的条目。
- 控制器或协调者分派任务（分区、分片、作业），而来自一个被废黜的控制器的分派必须被忽略。
- 客户端缓存了“谁是领导者”，并需要一种廉价的方式来得知它们的缓存是陈旧的。

## 何时不使用

- 没有领导者。在任何地方都接受写入的对等系统需要每个副本的历史，例如一个[版本向量](../版本向量/)，而不是一个单一的领导地位计数器。
- 你需要对普通的事件而不是领导期进行排序；那是一个[兰波特时钟](../兰波特时钟/)或[混合逻辑时钟](../混合逻辑时钟/)。
- 被保护的资源位于集群之外（一个文件存储、一个支付 API），并且不理解你的代编号。把这个编号作为一个[防护令牌](../防护令牌/)传递，并让资源检查它。
- 你无法持久地存储计数器。一个在重启时会被重置的代会破坏这个保证；先修复存储。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需信任任何时钟就能检测到陈旧的领导者 | 每一次代的变化都需要一次持久化写入 |
| 每条消息只需一次整数比较，廉价并且易于记录 | 只能保护那些会检查代的组件 |
| 被废黜的领导者会迅速得知并自行下台 | 一个被分区的旧领导者在收到集群的消息之前仍然可以提供陈旧的读取 |
| 给数据标注代简化了故障转移之后的日志协调 | 不断失败的选举会消耗代，并可能掩盖不稳定性 |
| 适用于任何选举机制 | 无法对一个代之内的事件进行排序 |

核心矛盾在于，一个代时钟纯粹是被动的。它无法阻止一个旧的领导者采取行动；它只能确保每一个收到旧领导者消息的节点都会忽略它。旧的领导者在不联系一个知道新的代的节点的情况下所做的任何事情（从本地状态提供读取、调用一个外部 API）都会漏网。通过把代与一个旧的领导者必须持有才能提供读取的[租约](../租约/)结合起来，并在外部资源处使用防护令牌，来弥补这个缺口。

## 实现要点

- **先持久化，再使用。** 在发送任何携带一个新代的消息之前，以及在确认一个提高了代的请求之前，持久地保存这个新的代。
- **在拒绝时用你的代作答。** 这就是一个陈旧的领导者得知它是陈旧的方式。
- **追随者从任何消息中采用更高的代，** 包括投票和心跳，而不仅仅是追加请求。
- **给日志条目打上标签。** Raft 在每一个条目中存储任期；在发生冲突时，一个追随者会截断那些任期与领导者的任期不匹配的条目。
- **代是按组划分的。** 在一个分区的系统中，每一个分区的副本组都有它自己的代；Kafka 为每一个分区保存一个领导者纪元，并为控制器保存一个单独的控制器纪元。
- **客户端也可以携带它。** 在对客户端可见的元数据中包含代，可以让客户端检测到一次领导者更换并刷新它们的路由。
- **用注入的停顿进行测试。** 在一个测试集群中冻结领导者的进程，并确认它的写入在它恢复时会被拒绝。

## 已知应用

- Raft 把代称为“任期”；每一个 RPC 都携带着它，而一个看到更高任期的节点会恢复为追随者。etcd、Consul 和 TiKV 都使用 Raft。
- Apache ZooKeeper 的 Zab 协议使用一个纪元，它被嵌入在每一个事务 ID（zxid）的高 32 位中。
- Apache Kafka 使用一个控制器纪元来拒绝来自一个陈旧控制器的命令，并使用一个按分区的领导者纪元在领导者更换之后协调副本日志。
- Paxos 的提议者使用选票编号，使接受者可以拒绝来自已被取代的轮次的提案。

## 相关模式

- [领导者选举](../领导者选举/)：决定谁来领导；代时钟告诉每个人哪一次选举是最近的。
- [领导者与追随者](../领导者与追随者/)：其消息携带着代的复制结构。
- [防护令牌](../防护令牌/)：在一个外部资源处应用的同样的思想，通常由一个锁服务签发。
- [租约](../租约/)：限定一个领导者在没有确认的情况下可以行动多长时间；补充了代的事后拒绝。
- [心跳](../心跳/)：领导者的心跳携带着代，这常常是一个陈旧的领导者得知自己已被替换的方式。
- [兰波特时钟](../兰波特时钟/)：一个用于所有事件而不是领导地位变化的逻辑时钟。
- [复制日志](../复制日志/)：给每一个条目标注它的代，以在故障转移之后解决冲突。
- [法定人数](../法定人数/)：保证只有一个候选者可以赢得一个给定的代。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“Generation Clock”一章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Generation Clock”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/generation.html>
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，USENIX Annual Technical Conference，2014 年。第 5.1 节介绍了任期。<https://raft.github.io/raft.pdf>
- Leslie Lamport，“Paxos Made Simple”，*ACM SIGACT News* 32(4)，2001 年。
- Flavio P. Junqueira、Benjamin C. Reed 和 Marco Serafini，“Zab: High-performance broadcast for primary-backup systems”，Proceedings of the IEEE/IFIP International Conference on Dependable Systems and Networks（DSN），2011 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 8 章和第 9 章关于防护令牌和纪元编号的内容。<https://dataintensive.net/>
- Apache Kafka 文档。<https://kafka.apache.org/documentation/>
- Wikipedia，“Raft (algorithm)”。<https://en.wikipedia.org/wiki/Raft_(algorithm)>
