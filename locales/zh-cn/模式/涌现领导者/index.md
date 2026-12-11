---
title: 涌现领导者
slug: 涌现领导者
category: distributed-systems
kind: pattern
summary: 按年龄对集群成员进行排序，并把最老的存活成员视为领导者，使一个领导者无需运行一次显式的选举就能从共享的成员关系数据中涌现出来。
aliases:
  - 最老成员作为领导者
  - 基于年龄的领导者
  - Oldest Member as Leader
  - Age-Based Leader
tags:
  - leadership
  - membership
  - coordination
  - distributed-systems
related:
  - 领导者选举
  - 心跳
  - 流言传播
  - 固定分区
  - 代时钟
  - 法定人数
  - 领导者与追随者
  - 租约
---
# 涌现领导者

## 概要

涌现领导者避免了一个单独的选举协议。每一个节点都保存同样的成员列表，按照每一个成员加入集群的时间排序。仍然存活的最老成员就是领导者。当它故障时，每一个节点都把它从列表中移除，而下一个最老的成员会自行成为领导者，因为每一个节点都对同样的数据应用同样的规则。

## 别名

最老成员作为领导者（Oldest member as leader）、基于年龄的领导者（age-based leader）。Hazelcast 把这个节点称为主节点（master，或最老成员）；Akka Cluster 把它称为领导者（leader）。

## 意图

通过从集群已经在维护的成员关系信息中确定性地推导出领导地位，在不运行一个投票协议的情况下，给一个对等集群一个用于集群范围决定（例如接纳成员或分配分区）的单一协调者。

## 问题

你运行着一个十二节点的内存缓存集群。这些节点是对等的：它们之中的任何一个都为它所拥有的分区提供读取和写入。然而，有些决定必须恰好由一个节点做出。当一个节点加入时，必须有人在成员列表中给它分配一个位置，并把分区交给它。当一个节点死掉时，必须有人把它的分区重新分配给幸存者。如果每一个节点都独立地做这件事，两个节点可能会把同一个分区移动到不同的地方。

教科书式的答案是带有一个共识算法的[领导者选举](../领导者选举/)，它在每一个任期都需要一个多数[法定人数](../法定人数/)，并增加了一个你的团队必须理解和运维的协议。对于一个缓存来说，这是很多的机制。集群已经在追踪它的成员是谁、谁在什么时候加入的，以及谁已经停止发送心跳了。它能不能干脆通过规则而不是投票，同意让它们之中的一个来领导？

## 背景与制约因素

- **对等节点想要简洁。** 运行一个共识协议或者一个单独的协调服务，会消耗运维精力和延迟。
- **必须有人进行协调。** 接纳成员和分配分区在任何时候都需要一个决策者。
- **成员关系已经是共享的。** 节点无论如何都会交换成员列表和心跳，所以一条作用于那个列表之上的确定性规则几乎不需要任何成本。
- **故障转移应当是快速的。** 当协调者死掉时，下一个协调者应当在故障被检测到时立即接管，无需一轮选举。
- **网络会分区。** 没有一条多数规则，一次[网络分区](https://en.wikipedia.org/wiki/Network_partition)的两边可能会各自挑选一个领导者。
- **稳定性很重要。** 当普通成员加入或离开时，领导地位不应当移动，因为每一次变化都会消耗工作。

## 解决方案

维护一个成员列表，其中每一个成员都携带着一个**年龄**：一个在它加入时被分配的数字，随着每一次加入而增加。按年龄排序给了每一个节点一个相同的、成员的全序。领导者就是那个顺序中第一个存活的成员，即最老的那一个。

这个协议有几个活动的部分：

1. **引导。** 第一个节点以年龄 1 启动集群，因此它就是领导者。
2. **加入。** 一个新的节点联系一个已知的种子节点，种子节点把请求转发给当前的领导者。领导者分配下一个年龄，追加这个成员，提升列表的版本号，并把新的列表发送给每一个成员。
3. **就列表达成一致。** 成员只接受一个版本比它们的更新的成员列表，所以陈旧的更新无法让任何人回滚。列表可以由领导者推送，也可以用[流言传播](../流言传播/)传播。
4. **故障检测。** 成员之间交换[心跳](../心跳/)。当领导者检测到一个成员已经故障时，它移除这个成员，提升版本，并进行广播。
5. **领导者故障。** 当成员们检测到领导者本身已经故障时，它们之中的每一个都把它从自己的本地列表中移除。下一个最老的成员现在看到自己位于列表的首位，于是接管，并以一个更高的版本发布更新后的列表。

领导地位之所以是“涌现”出来的，是因为没有对任何东西进行投票。每一个节点都对同样的数据运行同一个确定性的函数“最老的存活成员”。领导地位只有在领导者离开时才会改变，因为新的成员总是更年轻。

参与者有：

- **成员**：一个带有一个 ID、一个地址和一个年龄的节点。
- **成员列表**：按年龄排序的成员加上一个版本号。
- **故障检测器**：追踪心跳，把成员标记为可疑或已故障。
- **领导者**：最老的存活成员；接纳新的成员，移除已故障的成员，并执行诸如分区分配之类的集群范围任务。
- **种子节点**：新节点用来找到集群的众所周知的地址。

## 结构

```mermaid
flowchart LR
    subgraph List["Membership list v7 ordered by age"]
        A["cache-a age 1 (leader)"] --> B["cache-b age 2"] --> C["cache-c age 3"] --> D["cache-d age 4"]
    end
    New["cache-e"] -->|"join via seed"| B
    B -->|"forward join"| A
    A -->|"v8: add cache-e age 5"| C
    A -->|"v8"| D
    A -->|"v8"| B
```

cache-a 是最老的成员，因此是领导者。一个新的节点请求作为种子的 cache-b 让它加入；cache-b 把请求转发给 cache-a，后者分配年龄 5 并广播列表的第 8 版。如果 cache-a 停止发送心跳，每一个成员都会把它从列表中删除，而现在最老的 cache-b 会发布第 9 版，并开始作为领导者行事。

## 示例

这个模型在一个进程中运行一个小型的缓存集群。网络是一个节点的映射，心跳是时间戳，而领导者在成员关系每次发生变化时，按年龄顺序在成员之间轮流分配[固定分区](../固定分区/)。

```typescript
export interface Member {
  readonly id: string;
  readonly address: string;
  readonly age: number;
}

export interface MembershipList {
  readonly version: number;
  readonly members: readonly Member[]; // always sorted by age
}

interface Network {
  send(to: string, list: MembershipList): void;
  forwardJoin(to: string, joiner: Omit<Member, "age">): MembershipList;
}

const PARTITIONS = 12;

export class CacheNode {
  private membership: MembershipList = { version: 0, members: [] };
  private readonly lastHeard = new Map<string, number>();
  partitionOwners: string[] = [];

  constructor(
    readonly id: string,
    readonly address: string,
    private readonly network: Network,
    private readonly failureTimeoutMs = 3_000,
  ) {}

  get members(): readonly Member[] {
    return this.membership.members;
  }

  leader(): Member | undefined {
    return this.membership.members[0]; // oldest first
  }

  isLeader(): boolean {
    return this.leader()?.id === this.id;
  }

  bootstrap(): void {
    this.publish([{ id: this.id, address: this.address, age: 1 }]);
  }

  join(seedId: string): void {
    this.accept(this.network.forwardJoin(seedId, { id: this.id, address: this.address }));
  }

  handleJoin(joiner: Omit<Member, "age">): MembershipList {
    if (!this.isLeader()) return this.network.forwardJoin(this.leader()!.id, joiner);
    const nextAge = Math.max(...this.membership.members.map((m) => m.age)) + 1;
    this.publish([...this.membership.members, { ...joiner, age: nextAge }]);
    return this.membership;
  }

  accept(list: MembershipList): void {
    if (list.version <= this.membership.version) return; // stale or duplicate
    this.membership = list;
    for (const m of list.members) if (!this.lastHeard.has(m.id)) this.lastHeard.set(m.id, Date.now());
    this.partitionOwners = assignPartitions(list.members);
  }

  heartbeatFrom(memberId: string, at = Date.now()): void {
    this.lastHeard.set(memberId, at);
  }

  /** Run periodically: drop silent members; whoever is oldest afterward publishes. */
  detectFailures(now = Date.now()): void {
    const alive = this.membership.members.filter(
      (m) => m.id === this.id || now - (this.lastHeard.get(m.id) ?? 0) < this.failureTimeoutMs,
    );
    if (alive.length === this.membership.members.length) return;
    if (alive[0]?.id === this.id) this.publish(alive); // I am now the oldest live member
  }

  private publish(members: Member[]): void {
    const list: MembershipList = {
      version: this.membership.version + 1,
      members: [...members].sort((a, b) => a.age - b.age),
    };
    this.accept(list);
    for (const m of list.members) if (m.id !== this.id) this.network.send(m.id, list);
  }
}

function assignPartitions(members: readonly Member[]): string[] {
  return Array.from({ length: PARTITIONS }, (_, p) => members[p % members.length].id);
}
```

把三个节点连接在一起，展示了一次加入、一次领导者崩溃，以及下一个最老的成员在没有任何投票的情况下接管。

```typescript
const nodes = new Map<string, CacheNode>();
const network: Network = {
  send: (to, list) => nodes.get(to)?.accept(list),
  forwardJoin: (to, joiner) => nodes.get(to)!.handleJoin(joiner),
};

for (const [id, address] of [["cache-a", "10.0.3.1"], ["cache-b", "10.0.3.2"], ["cache-c", "10.0.3.3"]]) {
  nodes.set(id, new CacheNode(id, address, network));
}
const [a, b, c] = [...nodes.values()];

a.bootstrap();
b.join("cache-a");
c.join("cache-b"); // cache-b is not the leader, so it forwards to cache-a

console.log(c.leader()?.id, c.members.map((m) => `${m.id}:${m.age}`)); // cache-a ["cache-a:1", "cache-b:2", "cache-c:3"]
console.log(b.partitionOwners.filter((o) => o === "cache-c").length);     // 4 of 12 partitions

// cache-a crashes. Survivors keep hearing from each other but not from cache-a.
nodes.delete("cache-a");
const later = Date.now() + 5_000;
for (const node of [b, c]) {
  for (const peer of [b, c]) node.heartbeatFrom(peer.id, later);
}
c.detectFailures(later); // cache-c is not the oldest survivor, so it waits for the update
b.detectFailures(later); // cache-b is now the oldest and publishes version 4

console.log(c.leader()?.id, b.isLeader(), c.partitionOwners.slice(0, 4)); // cache-b true [b, c, b, c]
```

一个生产环境的实现会加上真实的网络、定期的心跳发送，以及在宣布一个成员死亡之前的怀疑阶段，但核心保持不变：领导地位是共享的、带版本的成员列表的一个纯函数。

## 何时使用

- 你运行着一个已经在维护一个成员列表和心跳的对等集群（缓存、数据网格、actor 系统）。
- 领导地位被用于协调任务，例如接纳成员和分配分区，这些任务在两个领导者短暂重叠时可以安全地重新运行。
- 你希望在普通成员来来去去时领导地位保持不变，使再平衡和协调工作不会在每一次变化时重新开始。
- 集群是中小规模的，并位于一个网络之内，在那里分区是罕见而短暂的。
- 你想要快速的接管：在当前的领导者故障之前，下一个领导者就已经是已知的了。

## 何时不使用

- 两个同时存在的领导者会损坏数据，例如一个在一个[复制日志](../复制日志/)中对写入进行排序的领导者。转而使用带有一个多数法定人数的[领导者选举](../领导者选举/)。
- 集群横跨不可靠的链路或多个区域，在那里网络分区很可能发生；每一边都会把它自己的最老成员推上王位。
- 成员列表在节点之间并不可靠地一致。这条规则只有在每个人都看到同一个列表时才有效。
- 你已经在运行一个一致的协调服务（etcd、ZooKeeper、Consul）。在那里获取一个[租约](../租约/)比自己发明成员关系逻辑更简单，也更安全。
- 非常大的集群，一个领导者无法跟上加入、故障处理和广播；转而按分区拆分协调工作。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有选举协议：领导地位来自于已经共享的数据 | 没有多数规则，所以网络分区可能会产生两个领导者（脑裂） |
| 一旦检测到故障，接管就是即时的 | 正确性依赖于所有节点都收敛到同一个成员列表 |
| 领导地位是稳定的：新的成员永远不会取代领导者 | 最老的节点可能位于最弱的硬件或最繁忙的主机上 |
| 易于解释、测试和调试 | 领导者的工作（加入、再平衡）集中在一个节点上 |
| 在没有单独协调服务的集群中运作良好 | 错误的故障检测会移除一个健康的领导者，并造成不必要的变动 |

核心矛盾在于简洁性与分区之下的安全性之间。一次基于共识的选举以每一次变化都需要一个法定人数为代价，保证每个任期最多只有一个领导者；涌现领导者放弃了法定人数而获得了简洁性，但一次[脑裂](https://en.wikipedia.org/wiki/Split-brain_(computing))分区可能会产生两个都认为自己说了算的领导者。你可以通过把领导者限制在能够容忍这种情况的任务上、通过在行动之前加入一次法定人数检查（一个无法看到最后已知成员中的一个多数的领导者会让位），或者通过在你的平台提供的情况下使用脑裂保护功能，来让这变得可以接受。

## 实现要点

- **集中地分配年龄。** 只有领导者才会分发年龄，并且它以递增的顺序分发它们，所以永远不会出现平局。如果年龄可能发生冲突，就确定性地打破平局（按节点 ID）。
- **为成员列表标注版本。** 每一次变化都会提升版本，而节点会忽略更低的版本。这与应用于成员关系的一个[代时钟](../代时钟/)是同样的思想。
- **在行动之前等待收敛。** Akka Cluster 的领导者只有在流言已经收敛时，即所有成员都已经看到当前状态时，才会履行它的职责。这防止了一个领导者根据其他成员还没有收到的列表采取行动。
- **把怀疑与故障分开处理。** 一次错过的心跳应当首先把一个成员标记为可疑的。过于急切地宣布一个节点已故障，会让领导地位在负载或垃圾回收停顿之下来回摆动。
- **防范脑裂。** 在一个新的领导者采取行动之前，检查它能否访问到最后一次达成一致的成员关系中的一个多数，或者要求一个最小的集群规模。Hazelcast 和 Akka 都出于这个原因提供了脑裂处理功能。
- **让重新加入的节点以年轻的身份回来。** 一个重启的节点必须作为一个带有一个新年龄的新成员加入。如果它保留了它的旧年龄，它会把领导地位抢回来，并触发不必要的再平衡。
- **让领导者的任务是幂等的。** 像示例中那样，把分区分配作为成员列表的一个纯函数来计算，无论由哪一个领导者来计算，都会得到同样的答案。

## 已知应用

- Akka Cluster 根据已收敛的成员关系状态来确定它的领导者：领导者是能够承担这个角色的成员的一个有序排列中的第一个成员，没有选举。
- Hazelcast 把集群中最老的成员视为管理成员关系和分区分配的主节点；当它离开时，下一个最老的成员会接管。
- Apache Ignite 在它的发现协议中选出最老的服务器节点作为协调者。

## 相关模式

- [领导者选举](../领导者选举/)：显式的、基于投票的领导地位，保证更强，机制也更多。
- [心跳](../心跳/)：决定最老的成员何时已经消失的故障检测。
- [流言传播](../流言传播/)：一种传播成员列表、使每一个节点都计算出同一个领导者的方式。
- [固定分区](../固定分区/)：涌现出来的领导者通常会计算并发布分区分配。
- [代时钟](../代时钟/)：为成员列表标注版本，防止陈旧的更新让成员回滚。
- [法定人数](../法定人数/)：加入一次多数检查是防范脑裂的常见手段。
- [领导者与追随者](../领导者与追随者/)：带有一个单一领导者的复制；涌现领导地位是选择由谁来协调的一种方式，尽管数据复制通常需要一次基于法定人数的选举。
- [租约](../租约/)：当有一个一致的协调服务可用时的替代方案。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi，“Emergent Leader”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/emergent-leader.html>
- Akka 文档，“Cluster Specification”（成员关系、流言收敛和领导者）。<https://doc.akka.io/libraries/akka-core/current/typed/cluster-concepts.html>
- Hazelcast 文档，“Data Partitioning”。<https://docs.hazelcast.com/hazelcast/latest/architecture/data-partitioning>
- Abhinandan Das、Indranil Gupta 和 Ashish Motivala，“SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol”，International Conference on Dependable Systems and Networks（DSN），2002 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 8 章“The Trouble with Distributed Systems”。<https://dataintensive.net/>
- Wikipedia，“Leader election”。<https://en.wikipedia.org/wiki/Leader_election>
- Wikipedia，“Split-brain (computing)”。<https://en.wikipedia.org/wiki/Split-brain_(computing)>
