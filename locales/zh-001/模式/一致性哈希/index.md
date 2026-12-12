---
title: 一致性哈希
slug: 一致性哈希
category: distributed-systems
kind: pattern
summary: 把键和服务器映射到同一个哈希环上，使添加或移除一台服务器只会移动与它相邻的键，而不是重新洗牌几乎所有的键。
aliases:
  - 哈希环
  - 环哈希
  - Hash Ring
  - Ring Hashing
tags:
  - distributed-systems
  - partitioning
  - sharding
  - caching
  - load-balancing
related:
  - 固定分区
  - 键范围分区
  - 无主复制
  - 流言传播
  - 混洗分片
  - 直读缓存
  - 多租户
---
# 一致性哈希

## 概要

一致性哈希把服务器和键都放置在一个环形哈希空间中的某些位置上，并把每一个键分配给从键的位置开始顺时针行走时找到的第一台服务器。当一台服务器加入或离开时，只有与它相邻的那段弧中的键会更换拥有者，大约是 1/N 的键，而其他每一个键都保持不动。虚拟节点让每一台服务器在环上占据许多位置，从而让负载变得平滑。

## 别名

哈希环（Hash Ring）、环哈希（Ring Hashing）。会合哈希（rendezvous hashing，即最高随机权重）和跳跃一致性哈希（jump consistent hash）用不同的机制解决同样的问题，并且常常被归在同一个名称之下。

## 意图

在一个不断变化的服务器集合上分布键，使负载是均衡的，并使成员关系的变化移动尽可能少的键，而不需要一个每一个客户端都必须查询的中央查找表。

## 问题

假设你的会话服务把购物车缓存在八台缓存服务器上。客户端库用 `hash(cartId) % 8` 挑选一台服务器。它快速、简单而且均衡。

然后黑色星期五到来了，你增加了第九台服务器。现在公式是 `hash(cartId) % 9`，而对于几乎每一个键，答案都改变了：大约九分之八的键会移动。每一次缓存查找都同时未命中，每一次未命中都落到数据库上，而已经承受着节日负载的数据库就倒下了。当一台缓存服务器崩溃时，同样的事情会反过来发生：模数缩小，几乎每一个键都被重新映射，所以一次单一的故障就会清空整个缓存。

问题在于取模哈希让每一个键的放置都依赖于服务器的总数。你需要一条放置规则，在其中一个键的服务器只依赖于这个键以及它在某个固定空间中的邻居，使变化保持在局部。

## 背景与制约因素

- **成员关系的变化是例行公事。** 服务器会为了容量而被添加、为了维护而被移除、因为故障而丢失，常常一天好几次。
- **移动数据是昂贵的。** 每一个被移动的键都是一次缓存未命中、一次网络复制，或者一个与实时流量争抢资源的再平衡流。
- **负载应当是均匀的。** 一个让一台服务器拥有另一台两倍键数的方案会浪费容量并制造热点。
- **客户端想要无需询问就能路由。** 在每一个请求上查询一个查找服务会增加延迟和一个依赖。
- **服务器的大小各不相同。** 一台新机器的内存可能是一台旧机器的两倍，并且应当按比例拥有更多的键。
- **复制需要不同的服务器。** 如果两份副本落在同一台机器上，存储三份副本就毫无意义。

## 解决方案

选择一个输出空间很大的[哈希函数](https://en.wikipedia.org/wiki/Hash_function)，例如 32 位，并把那个空间当作一个圆。对每一台服务器的标识符进行哈希，把它放置在圆上。要找到一个键的拥有者，就对这个键进行哈希，并顺时针行走，直到碰到一台服务器。

当一台服务器被添加时，它只接管它的位置与它逆时针方向上的邻居之间的那段弧；那些键从邻居移动到新的服务器，而其他什么都不会改变。当一台服务器被移除时，它的弧会交给它顺时针方向上的后继者。在期望意义上，N 台服务器中有一台发生变化，大约会移动 1/N 的键，这是可能的最小值。

如果每台服务器只有一个位置，弧的长度就会相差很大，所以负载是不均匀的。标准的解决办法是**虚拟节点**：对每一台服务器进行多次哈希（`cache-3#0`、`cache-3#1`，依此类推），使它拥有许多分散在环上各处的小弧。在每台服务器有 100 到 200 个虚拟节点的情况下，负载会变得均匀，而当一台服务器离开时，它的键会分散到许多后继者身上，而不是全部落到一个后继者身上。加权也就自然而然了：给一台更大的服务器更多的虚拟节点。

参与者有：

- **环**：一个由（位置，服务器）对组成的有序数组，用二分查找进行搜索。
- **哈希函数**：把键和虚拟节点标签都映射到位置上；它必须在不同的进程和语言之间保持稳定，所以永远不要使用一门语言内置的、按进程随机化的哈希。
- **成员关系来源**：告诉每一个客户端存在哪些服务器，例如配置、一个注册中心，或者[流言传播](../流言传播/)。
- **优先列表**：为了复制，从键开始顺时针行走时找到的前 R 台不同的物理服务器。

## 结构

```mermaid
flowchart LR
    K1([key cart:981]) -->|hash, walk clockwise| V1[cache-2 vnode 17]
    K2([key cart:442]) -->|hash, walk clockwise| V2[cache-1 vnode 3]
    V1 --> S2[(cache-2)]
    V2 --> S1[(cache-1)]
    subgraph Ring[Sorted ring of virtual node positions]
        V2 --> V3[cache-3 vnode 40] --> V1 --> V4[cache-1 vnode 88] --> V2
    end
```

环上的位置是有序的。一个键的哈希落在两个位置之间，而顺时针方向上的下一个位置指明了它的虚拟节点，这个虚拟节点属于一台物理服务器。添加一台服务器会在分散的位置上插入它的虚拟节点；每一次插入都会从一个邻居那里偷走一小片。

## 示例

示例实现了一个带有加权虚拟节点的环、一个查找所属服务器的方法，以及一个用于复制的优先列表。它使用 Node 内置的 `crypto` 模块来获得一个稳定的哈希。

```typescript
import { createHash } from "node:crypto";

interface RingEntry { position: number; server: string }

function hash32(value: string): number {
  // First 4 bytes of MD5: stable everywhere and well distributed. Not used for security.
  return createHash("md5").update(value).digest().readUInt32BE(0);
}

export class HashRing {
  private entries: RingEntry[] = [];
  private readonly weights = new Map<string, number>();

  constructor(private readonly vnodesPerWeight = 160) {}

  addServer(server: string, weight = 1): void {
    if (this.weights.has(server)) throw new Error(`${server} already on ring`);
    this.weights.set(server, weight);
    const count = Math.round(weight * this.vnodesPerWeight);
    for (let i = 0; i < count; i++) {
      this.entries.push({ position: hash32(`${server}#${i}`), server });
    }
    this.entries.sort((a, b) => a.position - b.position || a.server.localeCompare(b.server));
  }

  removeServer(server: string): void {
    if (!this.weights.delete(server)) return;
    this.entries = this.entries.filter((e) => e.server !== server);
  }

  serverFor(key: string): string {
    const [first] = this.preferenceList(key, 1);
    if (!first) throw new Error("ring is empty");
    return first;
  }

  // The first `count` distinct physical servers clockwise from the key.
  preferenceList(key: string, count: number): string[] {
    if (this.entries.length === 0) return [];
    const wanted = Math.min(count, this.weights.size);
    const result: string[] = [];
    let index = this.firstAtOrAfter(hash32(key));
    while (result.length < wanted) {
      const { server } = this.entries[index % this.entries.length]!;
      if (!result.includes(server)) result.push(server);
      index++;
    }
    return result;
  }

  private firstAtOrAfter(position: number): number {
    let lo = 0;
    let hi = this.entries.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.entries[mid]!.position < position) lo = mid + 1;
      else hi = mid;
    }
    return lo === this.entries.length ? 0 : lo; // wrap around the circle
  }
}
```

一个购物车缓存客户端使用这个环来路由每一个请求，并把每一个购物车存储在两台服务器上，使一次单一的故障不会丢失它：

```typescript
interface CacheConnection {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

class CartCache {
  constructor(
    private readonly ring: HashRing,
    private readonly connections: ReadonlyMap<string, CacheConnection>,
  ) {}

  async save(cartId: string, cartJson: string): Promise<void> {
    const targets = this.ring.preferenceList(`cart:${cartId}`, 2);
    await Promise.all(targets.map((s) => this.connections.get(s)!.set(`cart:${cartId}`, cartJson, 3_600)));
  }

  async load(cartId: string): Promise<string | undefined> {
    for (const server of this.ring.preferenceList(`cart:${cartId}`, 2)) {
      try {
        const value = await this.connections.get(server)!.get(`cart:${cartId}`);
        if (value !== undefined) return value;
      } catch {
        // fall through to the replica
      }
    }
    return undefined;
  }
}
```

你可以直接检验核心的承诺。添加第九台服务器，并统计 100,000 个键中有多少个更换了拥有者：

```typescript
const ring = new HashRing();
for (let i = 1; i <= 8; i++) ring.addServer(`cache-${i}`);

const keys = Array.from({ length: 100_000 }, (_, i) => `cart:${i}`);
const before = new Map(keys.map((k) => [k, ring.serverFor(k)]));

ring.addServer("cache-9", 2); // a bigger machine takes a double share
const moved = keys.filter((k) => ring.serverFor(k) !== before.get(k)).length;

console.log(`${((moved / keys.length) * 100).toFixed(1)}% of keys moved`);
// Roughly 20% (2 of 10 weight units), and every moved key went to cache-9.
// With hash % 9 it would be close to 89%.
```

## 何时使用

- 键必须分布在一个随时间变化的服务器集合上：缓存集群、分片的键值存储、分区的队列。
- 每一个客户端都应当根据一份共享的成员列表在本地计算放置，请求路径上没有查找服务。
- 移动数据的代价很高，所以一次成员关系的变化应当干扰尽可能少的键。
- 你需要在一个负载均衡器中进行粘性路由，使针对同一个用户或会话的请求倾向于到达同一个后端，即使后端在扩缩容。
- 服务器有不同的容量，并且应当拥有按比例的份额。

## 何时不使用

- 在数据的整个生命期内，服务器集合是固定的。普通的取模哈希更简单，并且完全均衡。
- 你需要对有序的键进行范围扫描。哈希会破坏顺序；使用[键范围分区](../键范围分区/)。
- 你想要显式的、由运维人员控制的放置，以及移动整个分区的能力。带有一张映射表的[固定分区](../固定分区/)可以给你这些，而许多数据库正是出于这个原因从纯粹的环转向了固定的分区数量。
- 少数几个键极其热门。一致性哈希均衡的是键的数量，而不是请求的速率，所以一个名人键仍然会落在一台服务器上。
- 你的目标是限制一个吵闹的租户的影响范围。[混洗分片](../混洗分片/)为每一个租户分配一个随机的服务器子集以实现隔离，而一个环做不到这一点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一次成员关系的变化大约移动 1/N 的键 | 没有许多虚拟节点，负载会明显地不均匀 |
| 没有中央目录；客户端在本地进行路由 | 每一个客户端都必须看到同样的成员关系，否则键会去往不同的地方 |
| 按容量加权很简单直接 | 虚拟节点会消耗内存，并让查找变成一次二分查找 |
| 位于不同服务器上的副本自然地来自于优先列表 | 对热键毫无帮助 |
| 适用于任何稳定的哈希和任何服务器标识符 | 基于顺序的查询是不可能的 |

核心矛盾在于变化的局部性与控制之间。一致性哈希让再平衡变得自动并且最小化，但它把放置交给了一个哈希函数，所以你无法轻易地说“把这些键移动到那里”，也无法保证一台特定服务器的份额恰好是正确的。需要运维控制的系统常常保留其精神（把键哈希到一个固定的空间中），并用一个由协调者分配给服务器的固定数量的分区来取代环。

## 实现要点

- **在成员关系上达成一致。** 两个服务器列表不同的客户端会把同一个键路由到不同的服务器。通过一个来源分发成员关系，并在变化期间容忍短暂的不一致。
- **使用一个稳定的哈希。** MD5、MurmurHash、xxHash 和 CRC32 都很常见。无论你选择哪一个，每一种语言中的每一个客户端都必须计算出相同的值。
- **调整虚拟节点的数量。** 每台服务器大约 100 到 200 个会带来百分之几的不均衡；用你真实的服务器数量进行测量。
- **确定性地打破平局。** 两个虚拟节点可能会哈希到同一个位置；也按服务器名称进行排序，就像示例中那样。
- **规划数据移动。** 环告诉你现在谁拥有一个键。对于有状态的存储，你仍然需要在切换读取之前，把被移动的弧以流的方式传送给它们的新拥有者。
- **考虑替代方案。** 会合哈希针对每一个键给每一台服务器打分，并挑选最高的那一台；它不需要环，并且能干净利落地处理权重，每次查找的代价是 O(N)。跳跃一致性哈希根本不需要内存，但只支持添加或移除编号最高的桶。

## 已知应用

- Karger 及其同事在 1997 年为分布 Web 缓存引入了一致性哈希，而这项工作成为了 Akamai 内容分发网络的基础。
- 如其 2007 年的论文所描述的，Amazon 的 Dynamo 在一个带有虚拟节点的一致性哈希环上对数据进行分区，并从中构建优先列表。
- Apache Cassandra 在一个环上分配令牌范围，每台服务器有多个虚拟节点（vnodes）。
- Chord 分布式哈希表用一个一致性哈希环来定位键。
- Envoy 提供了环哈希和 Maglev 负载均衡策略，用于粘性路由。
- memcached 客户端中的 ketama 算法让一致性哈希在缓存集群中流行开来。

## 相关模式

- [固定分区](../固定分区/)：把键哈希到固定数量的分区中，并显式地把分区映射到服务器；控制更多，自动化更少。
- [键范围分区](../键范围分区/)：按有序的键范围进行分区，使范围扫描仍然可行。
- [无主复制](../无主复制/)：Dynamo 风格的存储使用环的优先列表来挑选副本。
- [流言传播](../流言传播/)：一种告诉每一个节点哪些服务器拥有哪些位置的常见方式。
- [混洗分片](../混洗分片/)：为每一个客户分配一个随机的服务器子集以隔离故障，这是一个与均衡键不同的目标。
- [直读缓存](../直读缓存/)：最常位于一个一致性哈希缓存集群之上的缓存模式。
- [多租户](../多租户/)：跨分片放置租户是哈希方案的一个常见用途。

## 参考文献与延伸阅读

- David Karger、Eric Lehman、Tom Leighton、Rina Panigrahy、Matthew Levine 和 Daniel Lewin，“Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web”，*Proceedings of the 29th ACM Symposium on Theory of Computing*（STOC），1997 年。<https://doi.org/10.1145/258533.258660>
- Giuseppe DeCandia 及其同事，“Dynamo: Amazon's Highly Available Key-value Store”，SOSP，2007 年。<https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- John Lamping 和 Eric Veach，“A Fast, Minimal Memory, Consistent Hash Algorithm”，2014 年。<https://arxiv.org/abs/1406.2294>
- David G. Thaler 和 Chinya V. Ravishankar，“Using Name-Based Mappings to Increase Hit Rates”，*IEEE/ACM Transactions on Networking*，1998 年。会合哈希的论文。
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。参见 Fixed Partitions，它是许多数据存储中哈希环的主要替代方案。<https://martinfowler.com/articles/patterns-of-distributed-systems/fixed-partitions.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 6 章“Partitioning”。<https://dataintensive.net/>
- Apache Cassandra 文档，“Dynamo”。<https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Wikipedia，“Consistent hashing”。<https://en.wikipedia.org/wiki/Consistent_hashing>
- Wikipedia，“Rendezvous hashing”。<https://en.wikipedia.org/wiki/Rendezvous_hashing>
