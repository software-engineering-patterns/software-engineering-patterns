---
title: 固定分区
slug: 固定分区
category: distributed-systems
kind: pattern
summary: 预先把键空间拆分为一个固定的、充裕的分区数量，按哈希把键映射到分区，并在集群变化时在节点之间移动整个分区。
aliases:
  - 虚拟分区
  - 虚拟桶
  - 预拆分哈希分区
  - Virtual Partitions
  - Virtual Buckets
  - Pre-Split Hash Partitioning
tags:
  - partitioning
  - sharding
  - scalability
  - distributed-systems
related:
  - 键范围分区
  - 一致性哈希
  - 领导者与追随者
  - 流言传播
  - 心跳
  - 主从复制
  - 复制日志
---
# 固定分区

## 概要

固定分区把数据划分为比你拥有的节点多得多的逻辑分区，并在集群的整个生命期内固定这个数量。一个键总是哈希到同一个分区，所以键到分区的映射永远不会改变。当节点加入或离开时，集群在节点之间移动整个分区并更新一张小的分区表，而不是对单个的键重新哈希和重新洗牌。

## 别名

虚拟分区（virtual partitions）、虚拟桶（virtual buckets，Couchbase 把它们称为 vBuckets）、槽（slots，Redis Cluster 的 16,384 个哈希槽），或者预拆分哈希分区（pre-split hash partitioning）。

## 意图

让从一个键到它的分区的映射永远保持稳定，使扩缩集群只会改变哪一个节点拥有每一个分区，并使在再平衡期间必须移动的数据是有界的、可预测的，并且以大的、可管理的单元进行移动。

## 问题

假设你在三个节点上运行一个订单存储，并用一个显而易见的公式挑选节点：对订单 ID 进行哈希，然后用结果对节点数量取模。它在第一天是可行的。然后黑色星期五临近了，你增加了第四个节点，而公式从 `hash % 3` 变成了 `hash % 4`。大约四分之三的键现在映射到了一个不同的节点。每一个节点都开始把它的大部分数据以流的方式传送给其他每一个节点，缓存变冷了，而在迁移所需的那几个小时里，集群无法确定地说出任何一个给定的订单位于哪里。

根本原因在于节点数量位于键放置公式之内。集群规模的任何变化都会改变大多数键的答案。你想要一种放置方案，在其中从四个节点增加一个节点只会移动大约四分之一的数据，并且全部移动到新的节点，而“哪一个节点持有订单 81723？”这个问题由一次在一张会原子地变化的小表中的查找来回答。

## 背景与制约因素

- **集群会改变规模。** 节点会为了容量而被添加、为了成本而被移除、因为故障而丢失。放置必须挺过这三种情况。
- **数据移动是昂贵的。** 复制数据会消耗网络、磁盘和 CPU，并且会与实时流量相互竞争。你希望移动得尽可能少，并且以你可以追踪的单元进行移动。
- **路由必须是廉价的。** 每一个请求都需要找到正确的节点。一张很小的、可缓存的表比一个每键的目录更廉价。
- **负载必须保持均匀。** 分区应当均匀地分布在节点之间，即使节点的数量随着时间而变化。
- **一些元数据必须达成一致。** 每一个客户端和节点都需要对谁拥有什么有着相同的看法，否则请求会去往错误的地方。
- **分区数量之后很难改变。** 选得太低会限制你的增长；选得高得离谱会浪费每个分区的开销。

## 解决方案

预先选择一个比你预期的节点数量大得多的分区数量，例如 271、1,024 或 16,384，并且永远不改变它。用一个稳定的[哈希函数](https://en.wikipedia.org/wiki/Hash_function)把一个键映射到一个分区：`partition = hash(key) % partitionCount`。因为 `partitionCount` 是常量，所以一个键的分区也是常量。

另外，保存一张**分区表**，把每一个分区分配给一个节点。这张表是集群变化时唯一会改变的东西。当一个节点加入时，集群从最繁忙的节点中挑选一些分区，把它们复制到新的节点，然后在表中翻转归属。当一个节点死掉时，它的分区被重新分配给幸存者（通常是那些已经持有它们副本的节点）。

参与者有：

- **分区函数**：一个从键到分区 ID 的确定性哈希。它必须在客户端的各种语言和版本之间保持一致，所以要挑选一个有明确规范的哈希，而不是一个运行时内置的哈希。
- **分区表**：把每一个分区 ID 映射到它的拥有者（以及，在有复制的情况下，它的追随者）。它携带着一个版本号，使陈旧的副本可以被检测出来。
- **协调者**：计算分配并发布新的表版本的组件。在许多系统中，这是一个小型的、强一致的集群（Joshi 把它称为一致性核心，Consistent Core），或者一个被选举出来的领导者。
- **存储节点**：持有它们所拥有的分区的数据，并拒绝针对它们不拥有的分区的请求。
- **客户端或路由器**：缓存分区表，并把每一个请求直接路由给拥有者，在一个节点说“不是我的”时刷新这张表。

这就是[分区](https://en.wikipedia.org/wiki/Partition_(database))，常常被称为[分片](https://en.wikipedia.org/wiki/Shard_(database_architecture))，只是多了一层间接。这一层的代价是一次表查找，换来的是稳定的键放置。

## 结构

```mermaid
flowchart LR
    Client["Client or router"] -->|"hash(key) % 1024"| PID["Partition ID"]
    PID -->|"lookup"| Table["Partition table v42"]
    Table -->|"partition 17 owned by node B"| NodeB["Node B"]
    Coordinator["Coordinator"] -->|"publishes new versions"| Table
    Coordinator -->|"move partition 17 to node D"| NodeB
    NodeB -->|"copy partition data"| NodeD["Node D"]
```

客户端从不在请求路径上询问协调者一个键位于哪里。它对键进行哈希，在它缓存的表中查找分区，并把请求发送给那个节点。协调者只在成员关系发生变化时才参与进来：它决定哪些分区要移动，编排复制过程，并发布一个新的表版本。一个收到针对它已不再拥有的分区的请求的节点，会用一个携带着它的更新表版本的错误作答，而客户端会刷新并重试。

## 示例

分区函数使用 FNV-1a，一个简单的哈希，很容易在任何语言中完全一致地重现。再平衡器让每一个分区保持原位，除非它的拥有者已经消失，或者超过了它的公平份额，这让移动保持在最小限度。

```typescript
export type NodeId = string;

export const PARTITION_COUNT = 1024;

export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(input)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0; // unsigned 32-bit
}

export function partitionFor(key: string, partitionCount = PARTITION_COUNT): number {
  return fnv1a32(key) % partitionCount;
}

export interface PartitionTable {
  readonly version: number;
  readonly owners: readonly NodeId[]; // index is the partition ID
}

export interface PartitionMove {
  partition: number;
  from: NodeId | undefined;
  to: NodeId;
}

function quotas(nodes: readonly NodeId[], partitionCount: number): Map<NodeId, number> {
  const sorted = [...nodes].sort();
  const base = Math.floor(partitionCount / sorted.length);
  const remainder = partitionCount % sorted.length;
  return new Map(sorted.map((node, i) => [node, base + (i < remainder ? 1 : 0)]));
}

export function rebalance(
  current: PartitionTable | undefined,
  nodes: readonly NodeId[],
  partitionCount = PARTITION_COUNT,
): { table: PartitionTable; moves: PartitionMove[] } {
  if (nodes.length === 0) throw new Error("cannot assign partitions to an empty cluster");
  const quota = quotas(nodes, partitionCount);
  const counts = new Map<NodeId, number>(nodes.map((n) => [n, 0]));
  const owners: (NodeId | undefined)[] = new Array(partitionCount).fill(undefined);
  const orphans: number[] = [];

  // Pass 1: keep partitions on live owners that are within their quota.
  for (let p = 0; p < partitionCount; p++) {
    const owner = current?.owners[p];
    if (owner !== undefined && quota.has(owner) && counts.get(owner)! < quota.get(owner)!) {
      owners[p] = owner;
      counts.set(owner, counts.get(owner)! + 1);
    } else {
      orphans.push(p);
    }
  }

  // Pass 2: hand orphaned or excess partitions to nodes below quota.
  const moves: PartitionMove[] = [];
  const underloaded = [...quota.keys()];
  for (const p of orphans) {
    const target = underloaded.find((n) => counts.get(n)! < quota.get(n)!)!;
    owners[p] = target;
    counts.set(target, counts.get(target)! + 1);
    moves.push({ partition: p, from: current?.owners[p], to: target });
  }

  return {
    table: { version: (current?.version ?? 0) + 1, owners: owners as NodeId[] },
    moves,
  };
}
```

路由器缓存一张表，并在一个节点报告一个更新的版本时刷新它。

```typescript
export class WrongOwnerError extends Error {
  constructor(public readonly partition: number, public readonly latestVersion: number) {
    super(`partition ${partition} has moved; table version ${latestVersion}`);
  }
}

interface NodeClient {
  get(node: NodeId, partition: number, key: string): Promise<string | undefined>;
}

export class PartitionRouter {
  constructor(
    private table: PartitionTable,
    private readonly fetchTable: () => Promise<PartitionTable>,
    private readonly nodes: NodeClient,
  ) {}

  async get(key: string): Promise<string | undefined> {
    const partition = partitionFor(key);
    for (let attempt = 0; attempt < 3; attempt++) {
      const owner = this.table.owners[partition];
      try {
        return await this.nodes.get(owner, partition, key);
      } catch (error) {
        if (!(error instanceof WrongOwnerError)) throw error;
        if (error.latestVersion > this.table.version) this.table = await this.fetchTable();
      }
    }
    throw new Error(`could not reach the owner of partition ${partition}`);
  }
}

// Growing an order store from three nodes to four.
const { table: v1 } = rebalance(undefined, ["orders-a", "orders-b", "orders-c"]);
const { table: v2, moves } = rebalance(v1, ["orders-a", "orders-b", "orders-c", "orders-d"]);

console.log(partitionFor("order-81723"));                  // stable forever
console.log(moves.length);                                 // 256 of 1024 partitions move
console.log(moves.every((m) => m.to === "orders-d"));      // true: only the new node receives data
console.log(v2.version);                                   // 2
```

把这与按节点数量取模的放置相比较，在那种方式下，从三个节点变成四个节点会移动大约 768 个分区的键，并且同时向所有方向移动。在这里，恰好四分之一的数据会移动，并且全部移动到有容量的那个节点。

数据复制本身属于基础设施，这里没有展示。一个典型的顺序是：新的拥有者开始作为一个副本追随分区的日志，追上进度，协调者发布让它成为拥有者的表版本，然后旧的拥有者在进行中的请求排空之后删除它的副本。

## 何时使用

- 你按哈希进行分区，因为访问是通过确切的键进行的（按 ID 访问订单、按令牌访问会话、按用户访问购物车），而你很少需要范围扫描。
- 集群会随着时间增长和缩小，而你希望再平衡移动一个可预测的、有界的数据量。
- 你可以估计最大的集群规模，所以你可以选择一个留有余量的分区数量（一条常见的规则是，在你预见到的最大规模下，每个节点至少有十个分区）。
- 你已经拥有，或者可以运行，一个强一致的地方来存储分区表。
- 你想要运维单元：移动、复制、备份或限流“分区 17”，比移动一个模糊的键集合更容易推理。

## 何时不使用

- 你的工作负载依赖于对有序键的范围查询（时间序列、按字母顺序的列表、按前缀扫描）。哈希会把相邻的键分散到不同的分区中；转而使用[键范围分区](../键范围分区/)。
- 你完全无法预测增长，而每个分区的数据最终可能会变得太大而无法移动。键范围分区可以动态地拆分分区；固定分区则无法做到，除非进行一次破坏性的重新分区。
- 数据集足够小，适合一个单一的节点，或者一个带有副本的单一主节点。分区会增加你并不需要的路由和运维成本。
- 你没有一个可靠的地方来就分区表达成一致。没有一致，两个节点可能都相信自己拥有一个分区。
- 你需要没有任何中央表的对等放置。[一致性哈希](../一致性哈希/)让每一个节点可以仅凭成员关系就计算出放置。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一个键的分区永远不会改变，所以路由逻辑简单而稳定 | 分区数量是固定的；改变它意味着一次完整的重新分区 |
| 再平衡移动的是整个分区，所以只有必须移动的数据才会移动 | 分区太少会限制增长；太多会增加每个分区的内存、文件和复制开销 |
| 分区是复制、备份和限流的天然单元 | 需要一张强一致的分区表以及管理它的角色 |
| 跨节点的均匀分布很容易计算和验证 | 哈希会破坏键的顺序，所以范围扫描会打到每一个分区 |
| 客户端可以用一张小的缓存表直接路由到拥有者 | 一个热键仍然落在一个分区上；更多的分区并不能分散它 |

核心矛盾在于分区数量的选择。一个更大的数量给你更细粒度的均衡和增长的空间，但每一个分区都带有固定的成本：打开的文件、复制流、元数据条目，以及如果每一个分区都是一个复制组的话，还有领导者选举。一个更小的数量运行起来很廉价，但会限制能够有效参与的节点数量，并让每一次移动变得更大。根据你可预见的最大集群来选择数量，再乘以一个余量系数，并接受这个选择几乎是永久性的。

## 实现要点

- **挑选一个可移植的哈希。** 语言运行时常常会随机化它们内置的字符串哈希，或者在不同版本之间改变它。使用一个公开的算法（FNV-1a、MurmurHash3、CRC32、xxHash），并测试每一个客户端对一份固定的键列表都产生相同的分区。
- **对键的正确部分进行哈希。** 如果相关的记录必须存放在一起（一个订单和它的明细项），就只对共享的前缀进行哈希，例如客户 ID。Redis Cluster 的哈希标签就是这个思想的一个例子。
- **为表标注版本。** 节点应当拒绝针对它们不拥有的分区的请求，并包含它们所知道的最新表版本。看到一个更新版本的客户端会刷新。这避免了为表设置一个单独的推送通道。
- **分阶段移动分区。** 复制、追赶、切换归属，然后删除。在新的表版本被提交、并且新的拥有者已经确认它正在提供服务之前，永远不要删除源。
- **对迁移进行限流。** 限制同时移动的分区数量，使再平衡不会让实时流量陷入饥饿。
- **与复制结合起来。** 每一个分区通常都有一个领导者和追随者（[领导者与追随者](../领导者与追随者/)）。当一个节点故障时，提升现有的追随者，而不是从头开始复制数据。
- **谨慎地传播成员关系的变化。** 在没有中央协调者的集群中，分区表可以用[流言传播](../流言传播/)来传播，但这时你需要一种方式来解决相互冲突的版本。

## 已知应用

- Apache Kafka 在创建时固定每个主题的分区数量，并按哈希把记录键映射到分区；之后增加它会改变带键记录的映射，这就是为什么这个数量要被谨慎地选择。
- Hazelcast 默认把数据分布在 271 个分区上，并在成员加入或离开时迁移整个分区。
- Couchbase Server 把键映射到 1,024 个 vBucket，并在再平衡期间在节点之间移动 vBucket。
- Redis Cluster 把键空间划分为 16,384 个哈希槽，并在节点之间迁移槽。
- Riak 使用一个在集群创建时选定的、固定大小的分区环（虚拟节点）。
- Amazon 的 Dynamo 论文把一种带有 Q 个等大小分区的变体描述为具有最佳均衡和引导特性的策略。

## 相关模式

- [键范围分区](../键范围分区/)：当你需要有序扫描时的替代方案；分区按键范围拆分和合并，而不是被预先固定。
- [一致性哈希](../一致性哈希/)：通过哈希到一个节点环上来放置键，使放置无需一张中央表就能计算出来；固定分区用这一点换来了一张显式的、可控的表。
- [领导者与追随者](../领导者与追随者/)：每一个分区通常都用一个领导者和追随者进行复制。
- [主从复制](../主从复制/)：大多数固定分区存储在每个分区上使用的复制模型。
- [复制日志](../复制日志/)：拥有分区表的协调者常常是一个复制一个日志的小型集群。
- [心跳](../心跳/)：协调者得知一个节点已经死掉、而它的分区需要新拥有者的方式。
- [流言传播](../流言传播/)：一种无需中央服务器就能传播成员关系和分区表更新的方式。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi，“Fixed Partitions”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/fixed-partitions.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 6 章“Partitioning”。<https://dataintensive.net/>
- Giuseppe DeCandia 等，“Dynamo: Amazon's Highly Available Key-value Store”，SOSP 2007。<https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Hazelcast 文档，“Data Partitioning”。<https://docs.hazelcast.com/hazelcast/latest/architecture/data-partitioning>
- Apache Kafka 文档。<https://kafka.apache.org/documentation/>
- Wikipedia，“Shard (database architecture)”。<https://en.wikipedia.org/wiki/Shard_(database_architecture)>
- Wikipedia，“Partition (database)”。<https://en.wikipedia.org/wiki/Partition_(database)>
