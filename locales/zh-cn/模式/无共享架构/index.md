---
title: 无共享架构
slug: 无共享架构
category: architecture
kind: pattern
summary: 用彼此独立的节点来构建一个系统，每一个节点都拥有自己的处理器、内存和存储，把数据分区分配给它们，并让它们只通过传递消息来进行协调。
aliases:
  - 无共享
  - SN 架构
  - Shared nothing
  - SN architecture
tags:
  - scalability
  - distributed-systems
  - partitioning
  - databases
related:
  - 分片
  - 一致性哈希
  - 基于空间的架构
  - 基于单元的架构
  - 每服务一个数据库
  - 分散-聚集
  - saga-模式
  - 两阶段提交
---
# 无共享架构

## 概要

在一个无共享架构中，每一个节点都是自给自足的：它有它自己的 CPU、内存和磁盘，并完全拥有数据的一个分区。没有任何两个节点共享内存或存储，所以没有可供争用的中央资源。节点之间只通过在网络上发送消息来进行协作，这让系统可以通过增加节点来扩展，并在其中一个节点失败时限制损害的范围。

## 别名

无共享（Shared nothing），或 SN。Michael Stonebraker 在“The Case for Shared Nothing”（1986 年）中命名并论证了这种方法，并把它与共享内存和共享磁盘的设计进行了对比。

## 意图

通过消除每一个节点原本会争用的共享资源，来实现接近线性的可扩展性和独立的失败，使增加一个节点就能增加容量，而不会增加协调。

## 问题

假设你在一台大型数据库服务器上运行着一个订单服务。随着业务的增长，你买了一台更大的机器，然后又买了一台更大的，直到再也没有更大的可买了。你尝试在一个共享的存储阵列之前放置好几台应用服务器，但现在每一台服务器都在争用同样的磁盘、同一个锁管理器，以及同样的缓冲区缓存一致性流量。增加第五台服务器所带来的吞吐量，只是第二台的一小部分。而当存储阵列度过一个糟糕的下午时，每一台服务器都会随之宕掉。

根本问题在于对共享资源的争用。任何一个每个节点在每次请求时都会触及的资源，无论是内存、一个磁盘阵列、一张锁表还是一个单一的数据库，都会同时成为吞吐量的上限和[单点故障](https://en.wikipedia.org/wiki/Single_point_of_failure)。

## 背景与制约因素

- **垂直扩展是有尽头的。** 更大的机器的成本会不成比例地增加，并且最终根本不存在。
- **共享资源需要协调。** 共享内存需要缓存一致性；共享磁盘需要分布式锁管理器。随着节点的增加，两者的扩展性都很差。
- **大多数工作只触及一小片数据。** 单个客户的订单、单个账户、单台设备的遥测数据。
- **有些工作跨越许多片数据。** 报表、全局唯一性、账户之间的转账。
- **失败应当是局部的。** 失去一台机器应当只影响那台机器所拥有的数据。
- **网络比内存总线更慢，也更不可靠。** 每一次跨节点的交互都是有代价的。

## 解决方案

把数据划分为若干分区，并把每一个分区交给恰好一个节点，由它把分区保存在自己的本地存储上，并用自己的内存和 CPU 为它提供服务。把每一个请求路由到拥有它所需数据的那个节点。让节点之间对彼此的内部一无所知；当工作必须跨越多个分区时，节点之间交换消息。

参与者有：

- **节点**：一个完整的、独立的计算、内存和存储单元。它运行着与其对等节点相同的软件，但持有数据的不同的一片。
- **分区函数**：把一个键，例如一个客户 ID，映射到拥有它的分区。常见的选择有哈希分区、范围分区和[一致性哈希](../一致性哈希/)。
- **路由器或协调者**：把每一个请求发送到拥有它的节点。它可以是一个单独的层、一个智能的客户端库，或者任何一个会转发它不拥有的请求的节点。
- **副本**（通常会有）：每一个分区在其他节点上的副本，为了可用性而保留。副本是被拥有的副本，而不是共享的存储：每一个节点写的都是它自己的磁盘。
- **跨分区协议**：完成多分区工作的方式，例如分散-聚集查询、[两阶段提交](../两阶段提交/)或 [Saga 模式](../saga-模式/)。

关键的设计动作是选择一个分区键，使大多数操作都恰好只触及一个分区。当这一点成立时，节点之间在热点路径上完全不需要交谈，而吞吐量会随着节点的数量增长。

## 结构

```mermaid
flowchart TB
    C[Clients] --> R[Router: partition = hash of key]
    R --> N1
    R --> N2
    R --> N3
    subgraph N1[Node 1]
      CPU1[CPU + memory] --- D1[(Local disk:<br/>partitions 0-3)]
    end
    subgraph N2[Node 2]
      CPU2[CPU + memory] --- D2[(Local disk:<br/>partitions 4-7)]
    end
    subgraph N3[Node 3]
      CPU3[CPU + memory] --- D3[(Local disk:<br/>partitions 8-11)]
    end
    N1 <-. messages .-> N2
    N2 <-. messages .-> N3
```

路由器为每一个请求计算分区，并把它转发给拥有该分区的节点。每一个节点只使用它自己的处理器、内存和磁盘来完成它的工作。虚线是唯一的耦合：用于复制、再平衡以及偶尔的跨分区操作的消息。把这与共享磁盘的设计进行比较，在那里每一个节点都会指向同一个存储盒；或者与共享内存的设计进行比较，在那里每一个处理器都会指向同一块内存。

## 示例

下面的 TypeScript 为一个按客户分区的订单分类账建模。每一个节点拥有它自己的存储；集群把单客户的操作路由到一个节点，并把那一个需要每个节点参与的查询分发出去。在生产环境中，节点会是单独的进程或机器，而 `OrderNode` 会是一个网络客户端，但路由和边界是一样的。

```typescript
import { createHash } from "node:crypto";

interface Order {
  orderId: string;
  customerId: string;
  totalCents: number;
  placedAt: string;
}

// A node: its own storage, nothing shared with peers.
class OrderNode {
  private readonly ordersByCustomer = new Map<string, Order[]>();

  constructor(public readonly nodeId: string) {}

  async placeOrder(order: Order): Promise<void> {
    const list = this.ordersByCustomer.get(order.customerId) ?? [];
    if (list.some((o) => o.orderId === order.orderId)) return; // idempotent
    list.push(order);
    this.ordersByCustomer.set(order.customerId, list);
  }

  async ordersFor(customerId: string): Promise<Order[]> {
    return [...(this.ordersByCustomer.get(customerId) ?? [])];
  }

  // Local partial aggregate; the coordinator merges the partials.
  async revenueSince(since: string): Promise<number> {
    let sum = 0;
    for (const orders of this.ordersByCustomer.values()) {
      for (const o of orders) if (o.placedAt >= since) sum += o.totalCents;
    }
    return sum;
  }
}

class OrderCluster {
  constructor(
    private readonly nodes: readonly OrderNode[],
    private readonly partitionCount = 64,
  ) {
    if (nodes.length === 0) throw new Error("cluster needs at least one node");
  }

  private partitionOf(customerId: string): number {
    const digest = createHash("sha256").update(customerId).digest();
    return digest.readUInt32BE(0) % this.partitionCount;
  }

  // Fixed partitions assigned round-robin; rebalancing moves whole partitions.
  private nodeFor(customerId: string): OrderNode {
    return this.nodes[this.partitionOf(customerId) % this.nodes.length]!;
  }

  // Single-partition: touches exactly one node.
  placeOrder(order: Order): Promise<void> {
    return this.nodeFor(order.customerId).placeOrder(order);
  }

  ordersFor(customerId: string): Promise<Order[]> {
    return this.nodeFor(customerId).ordersFor(customerId);
  }

  // Cross-partition: scatter to all nodes, gather partial results.
  async revenueSince(since: string): Promise<number> {
    const partials = await Promise.all(this.nodes.map((n) => n.revenueSince(since)));
    return partials.reduce((a, b) => a + b, 0);
  }
}

// Usage
const cluster = new OrderCluster([new OrderNode("a"), new OrderNode("b"), new OrderNode("c")]);

await cluster.placeOrder({ orderId: "o-1001", customerId: "cust-42", totalCents: 4_999, placedAt: "2026-03-01T10:00:00Z" });
await cluster.placeOrder({ orderId: "o-1002", customerId: "cust-7", totalCents: 12_500, placedAt: "2026-03-01T10:05:00Z" });
await cluster.placeOrder({ orderId: "o-1003", customerId: "cust-42", totalCents: 1_250, placedAt: "2026-03-02T09:00:00Z" });

console.log(await cluster.ordersFor("cust-42"));                // one node answers
console.log(await cluster.revenueSince("2026-03-01T00:00:00Z")); // all nodes answer
```

注意分区键给你带来了什么。下一个订单和列出一个客户的订单，只涉及一个节点，并且不需要任何协调。收入报表是一个例外：它要访问每一个节点，所以它的延迟由最慢的节点决定，而它的成本会随着集群的增长而增长。像“把店铺储值从一个客户转移到另一个客户”这样的事情还要更糟，因为它要写入两个可能住在不同节点上的分区，并且需要一个跨分区协议。

## 何时使用

- 数据量或写入吞吐量已经超出了一台机器的能力，并且还会继续增长。
- 工作负载有一个天然的分区键（客户、租户、账户、设备、地区），并且大多数操作只触及一个键。
- 你希望失败只影响一部分数据，而不是全部数据。
- 你在为大规模分析构建或选择一个数据平台，在那里对分区数据进行大规模并行扫描是核心的工作负载。
- 你希望通过增加普通的商用机器来扩展，而不是购买越来越大的机器。

## 何时不使用

- 数据可以宽裕地放在一台配置良好的数据库服务器上，并且还有余量。单个节点更简单、更便宜，并且可以自由地支持事务和连接查询。
- 大多数操作跨越许多分区：全局的连接查询、频繁的多实体事务，或者没有局部性的图遍历。
- 没有好的分区键，所以任何选择都会造成单个节点无法应对的热点（一个名人账户、一个巨型租户）。
- 你的团队还无法运维分布式数据：再平衡、副本修复和部分失败现在都成了日常工作。
- 强的、跨实体的一致性至关重要，而分布式事务的代价会占据主导。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对于单分区的工作，接近线性的扩展，因为节点之间没有争用 | 跨分区的查询和事务很慢、很复杂，或者两者兼而有之 |
| 没有会成为瓶颈或单点故障的共享资源 | 分区键的选择很难撤销，而一个糟糕的选择会造成热点 |
| 失败被遏制在一个节点所拥有的分区之内 | 在增加或移除节点时对数据进行再平衡既昂贵又有风险 |
| 可以运行在普通的商用硬件上 | 运维的复杂性：许多台机器、复制、监控、部分失败 |
| 每一个节点都很简单：本地存储、本地锁、本地缓存 | 全局约束（在所有客户中唯一的电子邮件）需要额外的机制 |

核心矛盾在于独立与协作之间。无共享系统之所以快，恰恰是因为节点之间不需要彼此，而每一个跨越分区边界的操作都要付出分布的全部代价。通过围绕分区键进行建模来解决它：把一起变化的数据放在同一个分区上，在跨分区读取原本会很常见的地方进行反规范化，并对那些确实跨越分区的少数操作接受异步的或最终一致的方法。

## 实现要点

- **使用比节点多得多的分区。** 固定的分区（如示例中那样）让你可以通过移动整个分区来进行再平衡，而不必重新对每一个键进行哈希。参见[固定分区](../固定分区/)和[键范围分区](../键范围分区/)。
- **为了可用性而复制，而不是为了共享。** 每一个副本都住在另一个节点自己的磁盘上，并通过消息进行更新，通常采用[领导者与追随者](../领导者与追随者/)。
- **警惕热键。** 监控每一个分区的负载，并准备好拆分一个热门的分区，或者给一个体量过大的租户分配它自己的节点。
- **让跨分区的工作变得显式。** 把它作为一条独立的、更慢的代码路径（分散-聚集、Saga）暴露出来，使没有人会意外地添加一个跨分区操作。
- **不要把无共享与无状态混为一谈。** 位于一个共享数据库之前的无状态应用服务器，无论你运行多少台，在数据层上都恰恰是无共享的反面。

## 已知应用

- Teradata，最早的商用大规模并行处理数据库之一，是一种无共享的设计。
- Google 的 MapReduce 和 Bigtable，以及诸如 Apache Hadoop 和 Apache HBase 之类的开源后继者，都依赖于由普通商用机器构成的无共享集群。
- Apache Cassandra、CockroachDB、面向 MySQL 的 Vitess 以及面向 PostgreSQL 的 Citus，都把数据分区到各自拥有自己存储的节点上。
- VoltDB（基于 H-Store 研究项目）把分区分配给什么也不共享的单线程执行站点。

## 相关模式

- [分片](../分片/)：无共享系统所使用的数据分区技术；无共享描述的是整个节点，而不仅仅是数据。
- [一致性哈希](../一致性哈希/)：一种在节点加入或离开时减少数据移动的分区函数。
- [基于空间的架构](../基于空间的架构/)：通过一个经过复制的内存网格共享数据来进行扩展，这是在数据层上相反的选择。
- [基于单元的架构](../基于单元的架构/)：把无共享的思路应用于整个服务栈，以限制故障的爆炸半径。
- [每服务一个数据库](../每服务一个数据库/)：同样的“拥有你自己的数据”的规则，应用于服务之间，而不是节点之间。
- [分散-聚集](../分散-聚集/)：回答一个跨越多个分区的查询的标准方式。
- [Saga 模式](../saga-模式/)和[两阶段提交](../两阶段提交/)：协调一次跨越分区的变更的两种方式。

## 参考文献与延伸阅读

- Michael Stonebraker，“The Case for Shared Nothing”，*IEEE Database Engineering Bulletin* 9(1)，1986 年。<https://dsf.berkeley.edu/papers/hpts85-nothing.pdf>
- David DeWitt 和 Jim Gray，“Parallel Database Systems: The Future of High Performance Database Systems”，*Communications of the ACM* 35(6)，1992 年。<https://doi.org/10.1145/129888.129894>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 6 章，“Partitioning”。<https://dataintensive.net/>
- Jeffrey Dean 和 Sanjay Ghemawat，“MapReduce: Simplified Data Processing on Large Clusters”，OSDI，2004 年。
- Robert Kallman 等，“H-Store: A High-Performance, Distributed Main Memory Transaction Processing System”，*Proceedings of the VLDB Endowment* 1(2)，2008 年。
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。
- Wikipedia，“Shared-nothing architecture”。<https://en.wikipedia.org/wiki/Shared-nothing_architecture>
