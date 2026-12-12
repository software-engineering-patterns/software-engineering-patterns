---
title: 无主复制
slug: 无主复制
category: distributed-systems
kind: pattern
summary: 让客户端直接向好几个副本写入和从它们读取，没有领导者，并使用相互重叠的法定人数加上修复来让副本保持收敛。
aliases:
  - Dynamo 风格复制
  - 法定人数复制
  - Dynamo-Style Replication
  - Quorum Replication
tags:
  - replication
  - databases
  - high-availability
  - eventual-consistency
  - quorum
related:
  - 法定人数
  - 版本向量
  - 流言传播
  - 一致性哈希
  - 主从复制
  - 多主复制
  - 无冲突复制数据类型
  - 心跳
---
# 无主复制

## 概要

在无主复制中，每一个副本都接受读取和写入。一个客户端，或者一个代表它行事的协调者节点，把每一次写入都发送给一个键的所有 N 个副本，并等待其中 W 个确认；它把每一次读取都发送给副本，并等待 R 个回答。当 W + R > N 时，每一次读取都与最近一次成功的写入相互重叠，而后台修复会让滞后的副本追上最新状态。

## 别名

Dynamo 风格复制（Dynamo-style replication，得名于 Amazon 2007 年的 Dynamo 论文）、法定人数复制（quorum replication）。

## 意图

在单个节点宕机或变慢时保持对读取和写入的可用性，而没有一个其故障需要检测和故障转移的领导者，并让每一个操作选择它为多少一致性付出代价。

## 问题

一家在线零售商把每一位客户的购物车都保存在一个复制的存储中。购物车被不断地写入，而一个在促销期间无法接受“加入购物车”的购物车会损失真金白银。在[主从复制](../主从复制/)之下，每一次购物车写入都要经过每个分区的一个主节点。当那个主节点的主机死掉时，对它的购物车的写入会失败，直到故障检测注意到（几秒钟）并且一个副本被提升。在一个高峰期间，数千个购物车上几秒钟的写入失败意味着大量被放弃的结账。而一个只是变慢了的主节点，由于一次长时间的垃圾回收停顿或一个吵闹的邻居，比一个死掉的主节点更糟糕：它的慢还不足以触发故障转移，却又慢到足以伤害每一个请求。

零售商想要的是一个没有任何单一节点重要的存储，在其中只要有足够多的副本是可以访问的，一次写入就会成功，而一个缓慢的副本只会在投票中被压倒。

## 背景与制约因素

- **可用性高于严格的一致性。** 业务宁愿接受一次可能需要协调的写入，也不愿意拒绝它。
- **故障检测缓慢并且容易出错。** 领导者的故障转移依赖于超时，而超时要么太急切（错误的故障转移），要么太懒惰（漫长的中断）。
- **尾部延迟。** 等待 N 个副本中最快的 W 个可以隐藏一个缓慢的节点；等待一个特定的领导者则会让你暴露在它最糟糕的时刻之下。
- **并发的写入。** 没有一个单一的排序者，两个客户端可以并发地写入同一个键，而系统必须注意到并进行协调。
- **陈旧的副本。** 一个曾经宕机的节点错过了写入，并且必须在不阻塞读取的情况下追上进度。
- **可调的需求。** 有些操作想要快速而宽松；另一些想要更强的保证。一个固定的级别很少能适合所有的操作。

## 解决方案

把每一个键分配给 N 个副本，通常是通过围绕一个环的[一致性哈希](../一致性哈希/)。任何节点都可以协调一个请求。对于一次写入，协调者把标记着版本元数据的新值发送给所有 N 个副本，并在 W 个确认之后报告成功。对于一次读取，它询问副本，并在 R 个作答之后返回，从中选择最新的版本。当 W + R > N 时，确认了上一次写入的节点集合与回答了读取的节点集合必然至少共享一个节点，这就是核心的[法定人数](https://en.wikipedia.org/wiki/Quorum_(distributed_computing))论证。一个常见的选择是 N = 3、W = 2、R = 2。

有三种机制让副本保持收敛：

- **读修复。** 当一次读取看到一些副本返回了一个更旧的版本时，协调者把最新的版本写回给它们。
- **反熵。** 一个后台进程比较副本，常常使用[默克尔树](https://en.wikipedia.org/wiki/Merkle_tree)，使只有不同的范围才会被交换，并复制缺失的数据。
- **提示移交。** 当一个目标副本宕机时，另一个节点会带着一个“提示”代表它接受写入，并在目标恢复时转发它。与一个“宽松法定人数”（把那些替身节点计入 W）结合起来，这让写入在故障期间保持可用，代价是失去了 W + R > N 的重叠保证。

并发的写入通过每个键的因果元数据来检测，通常是一个[版本向量](../版本向量/)。当两个版本是并发的时，存储要么把两者都作为兄弟版本保留下来供客户端合并，要么按时间戳挑选一个（最后写入者获胜），要么使用一个[无冲突复制数据类型](../无冲突复制数据类型/)自动地合并它们。

参与者有：

- **副本**：负责每一个键的 N 个节点；都接受读取和写入。
- **协调者**：把一个请求扇出并对响应进行计数的节点或客户端库。
- **法定人数参数**：N、W 和 R，可能按每一个请求进行选择。
- **版本元数据**：附加在每一个值上的版本向量或时间戳。
- **修复过程**：读修复、反熵和提示移交。
- **成员关系**：哪些节点存在并且存活，常常通过[流言传播](../流言传播/)和[心跳](../心跳/)传播。

## 结构

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant A as Replica A
    participant B as Replica B
    participant D as Replica C
    C->>A: write cart v7
    C->>B: write cart v7
    C-xD: write cart v7 (node down)
    A-->>C: ack
    B-->>C: ack
    Note over C: W=2 reached, success
    C->>B: read cart
    C->>D: read cart
    B-->>C: v7
    D-->>C: v6 (stale)
    Note over C: R=2 reached, return v7
    C->>D: read repair: v7
```

在 N = 3 和 W = 2 的情况下，写入在副本 C 宕机时成功了。之后，C 恢复了，但是是陈旧的。一次 R = 2 的读取恰好到达了 B 和 C。因为写法定人数与读法定人数相互重叠（B），协调者看到了 v7，返回它，并顺带修复了 C。

## 示例

这个 TypeScript 协调者实现了带有读修复的法定人数写入和读取。每一个值都携带着一个版本向量，所以并发的写入会变成兄弟版本，而不是悄无声息地相互覆盖。网络调用通过一个小的 `ReplicaClient` 接口进行。

```typescript
type VersionVector = Record<string, number>;

interface Versioned<T> { value: T; vector: VersionVector }

interface ReplicaClient {
  readonly nodeId: string;
  put<T>(key: string, item: Versioned<T>, signal: AbortSignal): Promise<void>;
  get<T>(key: string, signal: AbortSignal): Promise<Versioned<T>[]>; // siblings, possibly empty
}

export class QuorumNotReachedError extends Error {
  constructor(op: string, needed: number, got: number) {
    super(`${op} quorum not reached: needed ${needed}, got ${got}`);
  }
}

function dominates(a: VersionVector, b: VersionVector): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let strictlyGreater = false;
  for (const k of keys) {
    if ((a[k] ?? 0) < (b[k] ?? 0)) return false;
    if ((a[k] ?? 0) > (b[k] ?? 0)) strictlyGreater = true;
  }
  return strictlyGreater;
}

function sameVector(a: VersionVector, b: VersionVector): boolean {
  return !dominates(a, b) && !dominates(b, a) &&
    Object.keys({ ...a, ...b }).every((k) => (a[k] ?? 0) === (b[k] ?? 0));
}

/** Keep only versions not dominated by another; concurrent versions survive as siblings. */
function reconcile<T>(versions: Versioned<T>[]): Versioned<T>[] {
  const survivors: Versioned<T>[] = [];
  for (const v of versions) {
    if (versions.some((o) => dominates(o.vector, v.vector))) continue;
    if (survivors.some((s) => sameVector(s.vector, v.vector))) continue;
    survivors.push(v);
  }
  return survivors;
}

/** Resolves once `needed` promises fulfill; rejects with the failure count once that becomes impossible. */
function firstN<T>(promises: Promise<T>[], needed: number): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const results: T[] = [];
    let failures = 0;
    for (const p of promises) {
      p.then(
        (r) => { results.push(r); if (results.length === needed) resolve([...results]); },
        () => { failures++; if (promises.length - failures < needed) reject(failures); },
      );
    }
  });
}

export class QuorumCoordinator {
  constructor(
    private readonly preferenceList: (key: string) => ReplicaClient[], // N replicas for this key
    private readonly w: number,
    private readonly r: number,
    private readonly timeoutMs = 500,
  ) {}

  async write<T>(key: string, item: Versioned<T>): Promise<void> {
    const replicas = this.preferenceList(key);
    const signal = AbortSignal.timeout(this.timeoutMs);
    await firstN(replicas.map((rep) => rep.put(key, item, signal)), this.w).catch((failures: number) => {
      throw new QuorumNotReachedError("write", this.w, replicas.length - failures);
    });
  }

  async read<T>(key: string): Promise<Versioned<T>[]> {
    const replicas = this.preferenceList(key);
    const signal = AbortSignal.timeout(this.timeoutMs);
    const responses = await firstN(
      replicas.map(async (rep) => ({ rep, versions: await rep.get<T>(key, signal) })),
      this.r,
    ).catch((failures: number) => {
      throw new QuorumNotReachedError("read", this.r, replicas.length - failures);
    });

    const latest = reconcile(responses.flatMap((resp) => resp.versions));

    // Read repair: push the reconciled versions to any responder that lacked one of them.
    for (const { rep, versions } of responses) {
      const missing = latest.filter((l) => !versions.some((v) => sameVector(v.vector, l.vector)));
      for (const m of missing) void rep.put(key, m, AbortSignal.timeout(this.timeoutMs)).catch(() => {});
    }
    return latest;
  }
}
```

把它用于购物车，在那里兄弟版本通过取商品的并集来合并，这与 Dynamo 论文为 Amazon 的购物车所描述的策略相同：

```typescript
interface Cart { items: Record<string, number> } // sku -> quantity

declare const ring: { replicasFor(key: string): ReplicaClient[] };
const carts = new QuorumCoordinator((key) => ring.replicasFor(key), 2, 2);

function mergeCarts(siblings: Versioned<Cart>[], writer: string): Versioned<Cart> {
  const items: Record<string, number> = {};
  const vector: VersionVector = {};
  for (const s of siblings) {
    for (const [sku, qty] of Object.entries(s.value.items)) items[sku] = Math.max(items[sku] ?? 0, qty);
    for (const [node, n] of Object.entries(s.vector)) vector[node] = Math.max(vector[node] ?? 0, n);
  }
  vector[writer] = (vector[writer] ?? 0) + 1;
  return { value: { items }, vector };
}

async function addToCart(customerId: string, sku: string, qty: number, writer: string) {
  const key = `cart:${customerId}`;
  const siblings = await carts.read<Cart>(key);
  const merged = mergeCarts(siblings.length ? siblings : [{ value: { items: {} }, vector: {} }], writer);
  merged.value.items[sku] = (merged.value.items[sku] ?? 0) + qty;
  await carts.write(key, merged);
}
```

并集合并有一个已知的缺陷，Dynamo 的作者接受了它：一个在一边被移除、在另一边被保留的商品可能会重新出现。对于一个购物车来说，这比丢失一个被添加的商品是一种更好的失败方式。如果移除很重要，就使用来自[无冲突复制数据类型](../无冲突复制数据类型/)家族的一个观察-移除集合（observed-remove set）。

## 何时使用

- 高写入可用性比读到最新的值更重要，例如购物车、会话存储、传感器数据和活动信息流。
- 你想要在完全没有故障转移步骤的情况下容忍节点故障和缓慢的节点。
- 尾部延迟很重要，而从最快的 W 或 R 个副本作答会有所帮助。
- 你需要按每一个操作调整一致性，例如对遥测使用 W = 1，对配置使用 W = N。
- 你的值具有合并语义，或者最后写入者获胜对它们来说确实是可以接受的。

## 何时不使用

- 你需要[线性一致性](https://en.wikipedia.org/wiki/Linearizability)、唯一性约束或者跨键的事务。即使使用严格的法定人数，边界情况（并发的写入、部分失败的写入、宽松的法定人数）也会打破这些保证。使用共识或一个单一的领导者。
- 你的团队无法在应用程序代码中处理兄弟版本和合并，而最后写入者获胜会丢失重要的写入。
- 数据可以轻松地放在一个带有副本的主节点上，而故障转移的时间是可以接受的；[主从复制](../主从复制/)更简单。
- 读-改-写序列，例如余额更新，必须是原子的。法定人数在并发的客户端之间不提供任何隔离。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有领导者、没有故障转移、没有选举 | 更弱的一致性；即使使用法定人数，在边界情况下也可能出现陈旧的读取 |
| 在最多 N - W 个副本宕机时，写入仍然可用 | 并发的写入会产生应用程序必须解决的冲突 |
| 缓慢的副本会在投票中被压倒，改善尾部延迟 | 每一个请求都要扇出到 N 个节点，使网络流量成倍增加 |
| 一致性可以通过 W 和 R 按每一个请求进行调整 | 修复过程（读修复、反熵、提示）增加了运维负载 |
| 借助一致性哈希可以水平扩展 | 推理正确性比使用一个有序日志更困难 |

核心矛盾在于，移除了领导者的那种自由，也移除了写入的单一顺序。一个领导者免费给你一段历史；没有它，你会得到好几段必须被合并的局部历史。法定人数的重叠缩小了这个差距，所以大多数读取会看到最新的写入，但它不提供事务或线性一致性。当你的数据可以被合理地合并，而你的业务把“总是可写”看得比“总是最新”更重要时，无主复制就会物有所值。

## 实现要点

- **W + R > N 是必要的，而不是充分的。** 宽松的法定人数、在少于 W 个节点上成功但未被回滚的写入，以及并发的写入，仍然可能产生陈旧的或出人意料的读取。
- **除非丢失写入是可以接受的，否则不要使用基于挂钟的最后写入者获胜。** 时钟偏差会悄无声息地丢弃并发的更新。Cassandra 使用每个单元格的时间戳；要了解这对你的数据意味着什么。
- **删除需要墓碑**，并且要保留足够长的时间，使每一个副本都能看到它们；否则反熵会让被删除的数据复活。
- **限制版本向量。** 使用以副本（而不是以客户端）为键的向量，否则向量会无限增长。
- **监视修复。** 监控提示移交的积压和反熵的进度；一个从不修复的副本会偏离得越来越远。
- **用故障注入进行测试。** 在写入期间杀死节点，对网络进行分区，并检查读取会收敛。

## 已知应用

- Amazon 内部的 Dynamo 键值存储，在 2007 年的 SOSP 论文中有所描述。
- Apache Cassandra，带有诸如 ONE、QUORUM 和 ALL 之类的可调一致性级别。
- Riak，它保留兄弟版本并提供 CRDT 数据类型。
- ScyllaDB，它遵循 Cassandra 的复制模型。
- Project Voldemort，LinkedIn 受 Dynamo 启发的存储。

## 相关模式

- [法定人数](../法定人数/)：支撑 W 和 R 的多数和重叠规则。
- [版本向量](../版本向量/)：检测对同一个键的并发写入。
- [一致性哈希](../一致性哈希/)：把每一个键分配给它的 N 个副本。
- [流言传播](../流言传播/)：无需一个中央协调者就能传播成员关系和故障信息。
- [心跳](../心跳/)：为提示移交的决定告诉节点哪些对等节点是存活的。
- [主从复制](../主从复制/)：一个领导者对写入进行排序；更简单也更强，但可用性更低。
- [多主复制](../多主复制/)：少数几个领导者接受写入并进行协调；类似的冲突处理，不同的拓扑。
- [无冲突复制数据类型](../无冲突复制数据类型/)：能够自动并正确地合并兄弟版本的值。

## 参考文献与延伸阅读

- Giuseppe DeCandia、Deniz Hastorun、Madan Jampani、Gunavardhan Kakulapati、Avinash Lakshman、Alex Pilchin、Swaminathan Sivasubramanian、Peter Vosshall 和 Werner Vogels，“Dynamo: Amazon's Highly Available Key-value Store”，Proceedings of the 21st ACM Symposium on Operating Systems Principles（SOSP），2007 年。<https://doi.org/10.1145/1294261.1294281>
- Werner Vogels，“Amazon's Dynamo”，All Things Distributed，2007 年。<https://www.allthingsdistributed.com/2007/10/amazons_dynamo.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 5 章“Replication”，“Leaderless Replication”一节。<https://dataintensive.net/>
- Avinash Lakshman 和 Prashant Malik，“Cassandra: A Decentralized Structured Storage System”，ACM SIGOPS Operating Systems Review 44(2)，2010 年。<https://doi.org/10.1145/1773912.1773922>
- Apache Cassandra，“Dynamo”，Cassandra 架构文档。<https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年；“Quorum”模式可以在 martinfowler.com 上在线阅读。<https://martinfowler.com/articles/patterns-of-distributed-systems/quorum.html>
- Peter Bailis 和 Ali Ghodsi，“Eventual Consistency Today: Limitations, Extensions, and Beyond”，ACM Queue 11(3)，2013 年。
- Wikipedia，“Dynamo (storage system)”。<https://en.wikipedia.org/wiki/Dynamo_(storage_system)>
- Wikipedia，“Eventual consistency”。<https://en.wikipedia.org/wiki/Eventual_consistency>
