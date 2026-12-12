---
title: 法定人数
slug: 法定人数
category: distributed-systems
kind: pattern
summary: 要求最少数量的副本确认一个决定，系统才把它视为已做出，而这个数量的选择要使任意两个这样的组都会相互重叠。
aliases:
  - 多数法定人数
  - 法定人数共识
  - Majority quorum
  - Quorum consensus
tags:
  - replication
  - consistency
  - fault-tolerance
  - distributed-systems
related:
  - 无主复制
  - 领导者与追随者
  - paxos
  - 复制日志
  - 领导者选举
  - 高水位标记
  - 版本化值
  - 两阶段提交
---
# 法定人数

## 概要

法定人数是在一个集群根据一个决定采取行动之前，必须达成一致的最少节点数，它的大小要使任意两个法定人数至少共享一个节点。经典的选择是多数：对于五个副本，一次写入必须有三个副本确认才算数，而任何之后的多数都保证至少包含一个看到过它的节点。法定人数让一个复制系统可以在一些节点宕机时继续工作，同时仍然防止一个被分区的集群的两半做出相互冲突的决定。

## 别名

多数法定人数（Majority quorum）、法定人数共识（Quorum consensus）。当副本拥有不同数量的选票时，Gifford 最初的名称是加权投票（weighted voting）。

## 意图

在不等待每一个副本的情况下，让一个决定变得持久，并对之后的每一个决定可见，并保证两组相互断开的节点永远不会都相信自己有权做出决定。

## 问题

假设你把仓库的库存水平存储在三个可用区中的三个副本上，使丢失一个可用区不会丢失数据。最简单的规则“写入全部三个副本并等待全部三个”意味着一个缓慢或失败的可用区就会阻止每一次写入。相反的规则“写入任意一个然后返回”既快又总是可用，但一个恰好询问了另一个副本的读取者会看到旧的库存数量，而在一次网络分区之后，两边都会继续接受相互矛盾的写入。一个把最后一件商品卖了两次的仓库遇到的是一个客户服务问题，而不是一个理论问题。

你需要一条介于两者之间的规则：等待足够多的副本，使一个读取者保证能找到最新的写入；同时又要足够少，使一两次故障不会让系统停止。你还需要这条规则来解决领导地位的争端：在一次[网络分区](https://en.wikipedia.org/wiki/Network_partition)期间，最多只有一边可以选举出一个领导者，否则你就会陷入[脑裂](https://en.wikipedia.org/wiki/Split-brain_(computing))，有两个领导者都在接受写入。

## 背景与制约因素

- **可用性想要小的组。** 你等待的确认越少，你能容忍的故障就越多，你的延迟也就越低。
- **一致性想要重叠。** 只有当一次读取所询问的节点集合与确认了写入的节点集合相交时，它才能找到最新的写入。
- **尾部延迟由你所等待的最慢的成员决定。** 等待最快的多数可以隐藏一个缓慢的副本；等待全部则会暴露它。
- **分区是不可避免的。** 任何规则在集群一分为二时都必须仍然给出一个单一的答案。
- **集群的大小是要花钱的。** 容忍更多的故障需要更多的副本：用多数挺过 `f` 次崩溃故障需要 `2f + 1` 个节点。
- **读取和写入有不同的比例。** 一个读多写少的工作负载可能更喜欢小的读法定人数和大的写法定人数，反之亦然。

## 解决方案

为每一个操作分配一个法定人数大小，并且只在有那么多个不同的节点确认了它之后，才把它视为已完成。对于 `N` 个副本、一个写法定人数 `W` 和一个读法定人数 `R`，选择这些大小，使：

- `W + R > N`：每一个读法定人数都与每一个写法定人数重叠，所以一次读取至少能看到最新的已确认写入的一份副本。
- `W > N / 2`：任意两个写法定人数都会重叠，所以两次相互冲突的写入不可能都被确认，而其中一个却对另一个不可见。

一个多数，即 `floor(N / 2) + 1`，对于读取和写入都满足这两个条件，这就是为什么诸如 [Paxos](../paxos/) 和 Raft 之类的共识协议把它用于领导者选举和日志复制。这种重叠是[鸽巢原理](https://en.wikipedia.org/wiki/Pigeonhole_principle)的一个直接应用：两个都大于 `N` 的一半的组，不可能在不共享一个节点的情况下放进 `N` 个节点之中。

参与者有：

- **副本**：存储数据或者投出选票的节点。
- **协调者**：把一个请求发送给副本并对响应进行计数的客户端库、代理或领导者。
- **法定人数策略**：`N`、`R` 和 `W` 的值（或者选票权重），以及挑选要询问哪些副本的规则。
- **版本**：每一个存储的值都携带着一个版本，使协调者可以分辨出它收到的响应中哪一个是最新的。参见[版本化值](../版本化值/)。

法定人数是一个构建块，而不是一个完整的协议。在[领导者与追随者](../领导者与追随者/)中，领导者对追随者的确认进行计数来决定一个条目何时被提交，并据此推进它的[高水位标记](../高水位标记/)。在[无主复制](../无主复制/)中，客户端或协调者直接对副本的响应进行计数。在[领导者选举](../领导者选举/)中，一个候选者需要来自一个法定人数的选票才能获胜。

## 结构

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant A as Replica A
    participant B as Replica B
    participant D as Replica C (slow)
    C->>A: put(sku-42, 17, v8)
    C->>B: put(sku-42, 17, v8)
    C->>D: put(sku-42, 17, v8)
    A-->>C: ack
    B-->>C: ack
    Note over C: W = 2 reached, write succeeds
    D-->>C: ack (late, ignored)
    C->>A: get(sku-42)
    C->>D: get(sku-42)
    A-->>C: 17 @ v8
    D-->>C: 17 @ v8
    Note over C: R = 2 reached, return newest version
```

在 `N = 3`、`W = 2` 和 `R = 2` 的情况下，协调者把每一个请求发送给所有的副本，并在足够多的副本应答之后立即返回。一旦 A 和 B 确认了写入，它就成功了。之后一次恰好到达 A 和 C 的读取仍然包含 A，而 A 持有版本 8，所以协调者返回它。如果 C 用一个更旧的版本作答，协调者还会把版本 8 写回 C（读修复）。

## 示例

这个示例是一个在三个可用区之间复制的库存水平的协调者。它的核心是一个辅助函数，它在 `needed` 次调用成功时立即兑现，并在一个法定人数已经变得不可能时立即失败。

```typescript
interface Versioned<T> {
  value: T;
  version: number; // assigned by the writer, for example from a Lamport or hybrid clock
}

interface Replica<T> {
  readonly id: string;
  put(key: string, entry: Versioned<T>): Promise<void>;
  get(key: string): Promise<Versioned<T> | undefined>;
}

export class QuorumNotReachedError extends Error {
  constructor(
    readonly needed: number,
    readonly succeeded: number,
    readonly failures: readonly unknown[],
  ) {
    super(`quorum not reached: needed ${needed}, got ${succeeded}`);
    this.name = "QuorumNotReachedError";
  }
}

function awaitQuorum<T>(calls: Promise<T>[], needed: number, timeoutMs: number): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const results: T[] = [];
    const failures: unknown[] = [];
    let done = false;

    const finish = (error?: Error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve([...results]);
    };
    const timer = setTimeout(
      () => finish(new QuorumNotReachedError(needed, results.length, failures)),
      timeoutMs,
    );

    for (const call of calls) {
      call.then(
        (result) => {
          results.push(result);
          if (results.length >= needed) finish();
        },
        (error: unknown) => {
          failures.push(error);
          if (calls.length - failures.length < needed) {
            finish(new QuorumNotReachedError(needed, results.length, failures));
          }
        },
      );
    }
  });
}

interface QuorumPolicy {
  writeQuorum: number;
  readQuorum: number;
  timeoutMs: number;
}

export class QuorumStore<T> {
  constructor(
    private readonly replicas: readonly Replica<T>[],
    private readonly policy: QuorumPolicy,
  ) {
    const n = replicas.length;
    if (policy.writeQuorum + policy.readQuorum <= n) throw new Error("R + W must exceed N");
    if (policy.writeQuorum * 2 <= n) throw new Error("W must be a majority of N");
  }

  async write(key: string, entry: Versioned<T>): Promise<void> {
    const calls = this.replicas.map((r) => r.put(key, entry));
    await awaitQuorum(calls, this.policy.writeQuorum, this.policy.timeoutMs);
  }

  async read(key: string): Promise<Versioned<T> | undefined> {
    const calls = this.replicas.map(async (replica) => ({ replica, entry: await replica.get(key) }));
    const responses = await awaitQuorum(calls, this.policy.readQuorum, this.policy.timeoutMs);

    let newest: Versioned<T> | undefined;
    for (const { entry } of responses) {
      if (entry && (!newest || entry.version > newest.version)) newest = entry;
    }
    if (newest) this.repair(key, newest, responses);
    return newest;
  }

  private repair(
    key: string,
    newest: Versioned<T>,
    responses: { replica: Replica<T>; entry: Versioned<T> | undefined }[],
  ): void {
    for (const { replica, entry } of responses) {
      if (!entry || entry.version < newest.version) {
        replica.put(key, newest).catch(() => undefined); // best effort; anti-entropy catches the rest
      }
    }
  }
}
```

把它用于库存水平看起来是这样的。副本在 `put` 时比较版本并保留较高的那一个，所以一次迟到的或重复的写入无法覆盖更新的数据。

```typescript
interface StockLevel { sku: string; onHand: number; warehouse: string }

declare function replicaClient(zone: string): Replica<StockLevel>;
declare function nextVersion(): number; // from a hybrid logical clock in practice

const stock = new QuorumStore<StockLevel>(
  [replicaClient("us-east-1a"), replicaClient("us-east-1b"), replicaClient("us-east-1c")],
  { writeQuorum: 2, readQuorum: 2, timeoutMs: 250 },
);

export async function recordPick(sku: string, quantity: number): Promise<StockLevel> {
  const current = await stock.read(sku);
  const onHand = (current?.value.onHand ?? 0) - quantity;
  if (onHand < 0) throw new Error(`insufficient stock for ${sku}`);
  const next = { sku, onHand, warehouse: "reno-1" };
  await stock.write(sku, { value: next, version: nextVersion() });
  return next;
}
```

要对这段代码保证了什么保持诚实。法定人数读写保证一次在一次写入完成之后开始的读取会看到那次写入。它们并不能让 `recordPick` 在两个拣货员并发运行它时变得安全：两者都可能读到 5，两者都可能写入 4。读-改-写需要一次条件写入（比较你读到的版本）、每个键一个单一的领导者，或者共识。这就是为什么大多数需要强保证的系统会在一个基于领导者的协议内部使用法定人数，而不是单独使用它们。

## 何时使用

- 你在故障域之间复制数据，并希望在少数副本宕机时写入可以继续。
- 你选举一个领导者或者授予一个锁，并且必须保证最多只有一个候选者获胜，即使在一次分区期间也是如此。
- 你在一个复制日志中提交条目，并需要一条关于一个条目何时是持久的规则。
- 你想通过在最快的多数应答之后就返回，来隐藏一个缓慢副本的尾部延迟。
- 你需要每个操作可调的一致性，在读写法定人数的大小与延迟之间进行权衡。

## 何时不使用

- 单个节点，或者一个带有异步备份的主节点，已经满足了你的持久性需求，而额外的往返什么也换不来。
- 你只有两个副本。二的多数就是二，所以一个法定人数不能容忍任何故障；增加第三个节点或者一个轻量级的见证者。
- 你需要跨不同数据集的原子提交，其中每一个都必须同意；那是[两阶段提交](../两阶段提交/)，在那里每一个参与者都要投票，而不是副本的一个多数。
- 节点可能会撒谎或者被攻破。崩溃故障法定人数假设节点是诚实的；[拜占庭故障](https://en.wikipedia.org/wiki/Byzantine_fault)容错需要更大的法定人数（通常是 `3f + 1` 个节点）。
- 你的写入天然就是无冲突的，而你把可用性置于一切之上；一个采用“写入任意副本”的[无冲突复制数据类型](../无冲突复制数据类型/)可能更合适。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 可以容忍少数节点的故障而不丢失数据或可用性 | 挺过 `f` 次故障需要 `2f + 1` 个副本，提高了硬件成本 |
| 防止脑裂：一次分区中只有一边可以构成一个多数 | 一次分区中处于少数的一边无法进行写入 |
| 延迟跟随最快的法定人数，隐藏了一个缓慢的副本 | 每一个操作都要联系好几个节点，增加了网络负载 |
| 可调：`R` 和 `W` 在读延迟与写延迟之间进行权衡 | 仅凭法定人数的重叠并不能提供线性一致性或安全的读-改-写 |
| 简单而在数学上清晰的安全性论证 | 更大的集群会变慢：九的多数是五次往返 |

核心矛盾在于可用性与达成一致之间。[CAP 定理](https://en.wikipedia.org/wiki/CAP_theorem)说，在一次分区期间你必须做出选择，而一个法定人数是一种精确的选择方式：多数的一边保持一致和可用，而少数的一边停止。对于元数据、领导地位和金钱来说，这通常正是你想要的。对于那些在所有地方保持可写比达成一致更重要的数据，放宽法定人数（宽松法定人数、提示移交），并在之后用[版本向量](../版本向量/)或 CRDT 解决冲突。

## 实现要点

- **使用奇数的集群大小。** 四个节点能容忍一次故障，与三个节点相同，代价却更高。
- **对不同的节点而不是响应进行计数。** 一个被同一个副本应答了两次的重试请求只算一票。
- **为一切标注版本。** 没有版本，协调者就无法分辨哪一个响应是最新的。使用一个[兰波特时钟](../兰波特时钟/)、一个[混合逻辑时钟](../混合逻辑时钟/)，或者一个由领导者分配的索引。
- **灵活的法定人数。** Howard、Malkhi 和 Spiegelman 表明，Paxos 只需要领导者选举法定人数与复制法定人数相交，而不需要复制法定人数彼此相交。这让你可以缩小常见情况下的写法定人数。
- **宽松的法定人数。** Dynamo 风格的存储在故障期间会在替代节点上接受写入，并在之后把它们移交回去。可用性提高了；在提示尚未处理完毕时，重叠的保证并不成立。
- **加权的选票。** Gifford 的方案给副本不同的权重，使一个连接良好的数据中心可以比一个远程的数据中心算得更多。相交规则适用于权重之和。
- **成员关系的变更是危险的。** 在有操作正在进行时改变 `N`，可能会产生两个不相互重叠的法定人数。Raft 的联合共识和单服务器变更就是为了处理这个问题而存在的。
- **测试分区。** 在一个五节点集群中模拟一次 2-3 分裂，并验证只有三节点的一边接受写入。

## 已知应用

- 诸如 etcd、Consul 和 CockroachDB 之类基于 Raft 的存储在一个多数的副本拥有日志条目之后就提交它们。
- Apache ZooKeeper 的 Zab 协议在领导者选举和提交更新时都需要一个多数。
- Apache Cassandra 提供了诸如 `QUORUM` 和 `LOCAL_QUORUM` 之类的按请求一致性级别。
- Amazon 的 Dynamo 论文描述了可配置的 `N`、`R` 和 `W`，以及宽松的法定人数和提示移交；Riak 暴露了同样的调节旋钮。
- Apache Kafka 的 KRaft 控制器法定人数对集群元数据使用多数投票。

## 相关模式

- [无主复制](../无主复制/)：直接应用读写法定人数，路径中没有领导者。
- [领导者与追随者](../领导者与追随者/)：领导者根据一个法定人数对追随者的确认进行计数，以决定什么已被提交。
- [Paxos](../paxos/)：一个其安全性建立在各阶段之间相交的法定人数之上的共识协议。
- [复制日志](../复制日志/)：在一个法定人数持有每一个日志条目之后提交它。
- [领导者选举](../领导者选举/)：一个候选者只有获得来自一个法定人数的选票才能成为领导者。
- [高水位标记](../高水位标记/)：标记出一个法定人数已经确认的最后一个日志索引。
- [版本化值](../版本化值/)：让一个协调者可以从好几个法定人数响应中挑选出最新的那一个。
- [两阶段提交](../两阶段提交/)：需要来自不同参与者的一致同意，而不是副本的一个多数。

## 参考文献与延伸阅读

- David K. Gifford，“Weighted Voting for Replicated Data”，Proceedings of the 7th ACM Symposium on Operating Systems Principles（SOSP），1979 年。
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“Quorum”一章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Quorum”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/quorum.html>
- Giuseppe DeCandia 及其同事，“Dynamo: Amazon's Highly Available Key-value Store”，SOSP，2007 年。<https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Heidi Howard、Dahlia Malkhi 和 Alexander Spiegelman，“Flexible Paxos: Quorum intersection revisited”，2016 年。<https://arxiv.org/abs/1608.06696>
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，USENIX Annual Technical Conference，2014 年。<https://raft.github.io/raft.pdf>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 5 章“Replication”。<https://dataintensive.net/>
- Apache Cassandra 文档，“Dynamo”。<https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Wikipedia，“Quorum (distributed computing)”。<https://en.wikipedia.org/wiki/Quorum_(distributed_computing)>
