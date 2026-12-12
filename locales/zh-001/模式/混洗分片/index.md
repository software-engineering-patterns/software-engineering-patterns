---
title: 混洗分片
slug: 混洗分片
category: resilience
kind: pattern
summary: 从一个共享的池中给每一个客户一个属于它自己的、小的、伪随机选出的工作者组合，使由一个客户引起的问题只影响那几个组合与它完全重叠的其他客户。
aliases:
  - 混洗分片集
  - Shuffle Shards
tags:
  - fault-isolation
  - multi-tenancy
  - availability
  - cloud
related:
  - 分片
  - 舱壁
  - 基于单元的架构
  - 一致性哈希
  - 节流
  - 限流
  - 重试
  - 隔离区
---
# 混洗分片

## 概要

混洗分片把每一个客户（租户、域名、账户）分配到一个共享集群中工作者的一个小子集上，其选择方式使不同的客户得到不同的组合。当一个客户发送的流量使它的工作者崩溃或不堪重负时，只有那些子集与这个坏客户完全重叠的客户会失去服务，而只要有足够多的工作者，那只是极小的一部分。客户端会在它们自己子集中的工作者之间进行重试，所以部分的重叠代价很小。

## 别名

混洗分片集（Shuffle shards）。这项技术由 Amazon Web Services 的工程师公开描述，尤其是 Colm MacCárthaigh，他在 Amazon Route 53 中使用了它。

## 意图

在不给每一个客户专用硬件的情况下，把一个多租户集群中由单个客户引起的失败的爆炸半径缩小到远低于普通分片所能达到的程度。

## 问题

一个软件即服务平台在一个由八台相同的服务器组成、位于一个负载均衡器后面的集群上，为几千个商家运行一个订单摄取 API。一个商家的集成开始发送一个格式错误的批量请求，它触发了一个解析器缺陷，并让收到它的任何一台服务器崩溃。客户端当然会进行重试。在一分钟之内，这个请求已经访问了每一台服务器，所有八台都在循环崩溃，而每一个商家都宕机了。一个客户的坏输入变成了所有人的中断，因为在一个完全共享的集群中，每一个客户都与其他每一个客户命运与共。

经典的解决办法是[分片](../分片/)：把集群拆分为四个分片，每个分片两台服务器，并把每一个商家分配到一个分片上。现在毒请求只会拖垮一个分片，而爆炸半径从 100% 的商家下降到 25%。这样更好了，但它仍然是你四分之一的客户。为了让它更低，你需要更多、更小的分片，这意味着每个商家的冗余更少，或者更多的服务器，这意味着要花钱。混洗分片能用同样的八台服务器得到一个小得多的爆炸半径。

## 背景与制约因素

- **多租户是高效的。** 在许多客户之间共享一个集群能让利用率保持在高水平，并让成本保持在低水平。为每一个客户提供专用的容量通常是负担不起的。
- **有些失败会跟随客户。** 毒请求、滥用流量、一次针对一个域名的[拒绝服务攻击](https://en.wikipedia.org/wiki/Denial-of-service_attack)，或者一个租户的病态查询：这些会跟随那个客户的流量去往任何地方，包括在重试时。
- **重试会扩散损害。** 一个在另一台服务器上进行重试的客户端，对于随机的故障来说是一件好事，而对于客户特定的故障来说是一件坏事。
- **每个客户的冗余仍然很重要。** 每一个客户都需要不止一个工作者，使普通的单服务器失败不会影响到它。
- **集群的规模由成本决定。** 你想要在不购买更多服务器的情况下获得更好的隔离。
- **路由必须是廉价而一致的。** 每一个路由器、客户端或 DNS 响应都必须在热路径上无需一次查找就对每一个客户的工作者达成一致。

## 解决方案

不是把集群切分成少数几个不相交的分片，而是给每一个客户一个*混洗分片*：从集群的 n 个工作者中选出的 k 个工作者的一个组合。不同的客户得到不同的组合。因为可能的组合数是[二项式系数](https://en.wikipedia.org/wiki/Binomial_coefficient)“从 n 中选 k”，所以即使是一个小的集群也能产生许多不同的分片。在 n = 8、k = 2 的情况下，有 28 种组合，而不是四个不相交的分片。

现在再追踪一次毒请求。它拖垮了商家 A 的混洗分片中的两个工作者。另一个商家只有在它的组合恰好是同一对工作者时才会失去它的*所有*工作者，对于一次随机的分配来说，这发生的概率是 28 分之 1（大约 3.6%），而普通分片则是 25%。大约一半的商家与这两个工作者之一共享，但它们仍然有一个健康的第二个工作者，而一个在它的分片之内进行重试的客户端会继续正常工作。随着规模的增长，这个算术结果会迅速改善：Route 53 从 2,048 个虚拟名称服务器中为每一个托管区域分配四个名称服务器，这给出了大约 7,300 亿种组合。

参与者有：

- **工作者池**：n 个可以互换的工作者（服务器、队列、分区、名称服务器）。
- **分片分配**：一个从客户身份到 k 个工作者的确定性函数，通常是基于哈希的，使每一个路由器无需协调就能计算出同样的答案；或者是一个被存储下来的分配，它保证任意两个客户之间的最大重叠。
- **感知分片的路由器或客户端**：只把每一个客户的请求发送给它的 k 个工作者，并在它们之间进行重试。
- **容错的客户端行为**：在失败时，尝试同一个分片中的另一个工作者；永远不要溢出到分片之外的工作者，否则隔离就不复存在了。

混洗分片与它的近亲在它所隔离的东西上有所不同。[分片](../分片/)对*数据*进行分区，使每一个项目只存在于一个地方；混洗分片则是关于在无状态的或被复制的容量上隔离*客户的命运*。一个[舱壁](../舱壁/)把资源切分成固定的隔间；混洗分片创造出相互重叠的隔间，数量远多于物理资源所能允许的。[基于单元的架构](../基于单元的架构/)构建一个技术栈的完整的、不相交的副本；混洗分片常常在一个单元*之内*运行，或者跨越一个单元的主机运行。[一致性哈希](../一致性哈希/)在节点变化时以最少的移动放置键；它的一个近亲可以实现一个混洗分片的分配，正如下面的示例所做的那样。

## 结构

```mermaid
flowchart LR
    A[Merchant A] --> W1
    A --> W4
    B[Merchant B] --> W1
    B --> W6
    C[Merchant C] --> W3
    C --> W4
    D[Merchant D] --> W2
    D --> W7
    subgraph Pool[Worker pool, n = 8, k = 2]
        W1[w1]
        W2[w2]
        W3[w3]
        W4[w4]
        W5[w5]
        W6[w6]
        W7[w7]
        W8[w8]
    end
```

如果商家 A 的毒请求杀死了 w1 和 w4，商家 B 仍然有 w6，商家 C 仍然有 w3，而商家 D 不受影响。只有一个恰好被分配到 {w1, w4} 的商家才会完全宕机。每一个商家的客户端都知道它自己的两个工作者，并在它们之间进行重试。

## 示例

分配使用了[会合哈希](https://en.wikipedia.org/wiki/Rendezvous_hashing)（rendezvous hashing）：通过把每一个工作者与商家 ID 一起进行哈希来给它打分，并取得分最高的 k 个。每一个路由器无需共享状态就能计算出同样的分片，而当一个工作者被添加或移除时，只有那些前 k 名集合中包含了它的商家会发生变化。

```typescript
import { createHash } from "node:crypto";

function score(customerId: string, workerId: string): bigint {
  return createHash("sha256").update(`${customerId}|${workerId}`).digest().readBigUInt64BE(0);
}

/** Deterministically picks shardSize workers for a customer (top-k rendezvous hashing). */
export function shuffleShard(customerId: string, workerIds: readonly string[], shardSize: number): string[] {
  if (shardSize < 1 || shardSize > workerIds.length) {
    throw new RangeError(`shard size ${shardSize} invalid for ${workerIds.length} workers`);
  }
  return workerIds
    .map((id) => ({ id, score: score(customerId, id) }))
    .sort((a, b) => (a.score === b.score ? 0 : a.score > b.score ? -1 : 1))
    .slice(0, shardSize)
    .map((entry) => entry.id);
}

function choose(n: number, k: number): number {
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return Math.round(result);
}

/** Odds that a random other customer shares all, or at least one, of a shard's workers. */
export function overlapOdds(workers: number, shardSize: number) {
  const shards = choose(workers, shardSize);
  return {
    distinctShards: shards,
    fullOverlap: 1 / shards,
    anyOverlap: 1 - choose(workers - shardSize, shardSize) / shards,
  };
}

console.log(overlapOdds(8, 2));   // { distinctShards: 28, fullOverlap: ~0.036, anyOverlap: ~0.46 }
console.log(overlapOdds(100, 5)); // 75,287,520 shards; full overlap about 1 in 75 million
```

路由器只把每一个商家的请求发送到它的分片。它从分片之内的一个随机工作者开始以分散负载，并在一次失败时尝试同一个分片中的下一个工作者。它永远不会逃出分片，因为逃出分片恰恰是让一个毒请求拖垮整个集群的原因。

```typescript
export interface OrderBatch {
  merchantId: string;
  orders: { externalId: string; totalCents: number }[];
}

export interface IngestionWorker {
  readonly id: string;
  ingest(batch: OrderBatch, signal: AbortSignal): Promise<{ accepted: number }>;
}

export class ShardExhaustedError extends Error {
  constructor(merchantId: string, public readonly causes: unknown[]) {
    super(`all workers in the shard for merchant ${merchantId} failed`);
    this.name = "ShardExhaustedError";
  }
}

export class ShuffleShardRouter {
  private readonly workers: Map<string, IngestionWorker>;

  constructor(workers: IngestionWorker[], private readonly shardSize: number, private readonly timeoutMs = 2_000) {
    this.workers = new Map(workers.map((worker) => [worker.id, worker]));
  }

  shardFor(merchantId: string): string[] {
    return shuffleShard(merchantId, [...this.workers.keys()], this.shardSize);
  }

  async ingest(batch: OrderBatch): Promise<{ accepted: number; workerId: string }> {
    const shard = this.shardFor(batch.merchantId);
    const start = Math.floor(Math.random() * shard.length);
    const causes: unknown[] = [];

    for (let attempt = 0; attempt < shard.length; attempt++) {
      const workerId = shard[(start + attempt) % shard.length]!;
      const worker = this.workers.get(workerId)!;
      try {
        const result = await worker.ingest(batch, AbortSignal.timeout(this.timeoutMs));
        return { ...result, workerId };
      } catch (error) {
        causes.push(error); // try the next worker in this shard, never outside it
      }
    }
    throw new ShardExhaustedError(batch.merchantId, causes);
  }
}
```

用法很普通。注意分片的大小是一个产品决策：k = 2 能为每一个商家容忍一次普通的工作者失败；k = 3 能容忍两次，代价是有更多的商家共享每一个工作者。

```typescript
declare function connectWorker(id: string): IngestionWorker;

const fleet = ["w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8"].map(connectWorker);
const router = new ShuffleShardRouter(fleet, 2);

console.log(router.shardFor("merchant-acme")); // for example [ 'w3', 'w7' ]

const receipt = await router.ingest({
  merchantId: "merchant-acme",
  orders: [{ externalId: "A-1001", totalCents: 4_599 }],
});
console.log(`accepted ${receipt.accepted} orders on ${receipt.workerId}`);
```

## 何时使用

- 一个由可以互换的工作者组成的多租户集群，在那里有些失败是由一个特定的客户触发并跟随着它的：毒请求、滥用负载、有针对性的攻击。
- 你已经在进行分片，而一个分片的爆炸半径仍然太大。
- 为每一个客户提供专用的容量太昂贵了，但你想要它的大部分隔离效果。
- 客户端或路由器可以被做成感知分片的，并在一个固定的工作者集合之内进行重试（DNS 名称服务器集合、客户端库、一个路由层）。
- 集群足够大，使“从 n 中选 k”很大；隔离效果会随着 n 的增长而急剧改善。

## 何时不使用

- 失败与客户无关，例如一次共享的数据库中断，或者一次对每一个工作者的糟糕部署。混洗分片对这些毫无作用；使用[基于单元的架构](../基于单元的架构/)和分阶段部署。
- 工作者是有状态的，而每一个客户的数据都必须存在于一个地方。为数据使用普通的[分片](../分片/)，并且只为前面的无状态层考虑混洗分片。
- 集群很小（三四个工作者）。组合太少，无关紧要。
- 你无法控制路由或客户端的重试行为，所以请求无论如何都会溢出到任何工作者上。
- 少数几个客户如此之大，以至于它们需要集群的大部分。转而给它们专用的容量。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一次由客户触发的失败的爆炸半径从 1/分片数下降到大约 1/(从 n 中选 k) | 每一个客户只得到 k 个工作者，这限制了它的峰值吞吐量 |
| 使用与普通分片同样的硬件 | 路由和客户端必须感知分片，并正确地进行重试 |
| 分配可以被确定性地计算出来，无需一个查找服务 | 集群的变化会把一些客户在工作者之间移动；缓存和连接会被重置 |
| 借助分片之内的重试，部分的重叠是可以存活下来的 | 除非你进行检查，否则随机的分配仍然可能给两个客户完全相同的分片 |
| 可以与单元、节流和隔离区很好地结合 | 比“客户 X 在分片 3 上”更难解释和调试 |

核心矛盾在于每个客户的容量与隔离之间。一个更大的 k 给每一个客户更多的冗余和更多的吞吐量，但会有更多的客户共享每一个工作者。一个更小的 k 隔离得更好，但会让每一个客户只有更少的工作者。根据每一个客户所需要的冗余（通常是二到四个）选择 k，然后增加 n 来换取隔离。混洗分片也只是遏制一次失败，而不是防止它，所以把它与每客户的[节流](../节流/)或[限流](../限流/)搭配使用，以让触发事件变得更罕见。

## 实现要点

- **只在分片之内重试。** 最常见的一个错误是一个会回退到“任何健康的工作者”的客户端或负载均衡器。这会重新把每一个客户的命运连在一起。
- **检查完全相同的分片。** 基于哈希的分配在罕见的情况下可能会给两个大客户同样的组合。AWS 的开源 Infima 库包含了一个有状态的混洗分片器，它会避免分发与已经分配出去的分片重叠太多的分片；你也可以存储分配，并拒绝一个与现有的大租户重叠太多的新分配。
- **保持分配的稳定。** 会合哈希或一致性哈希会限制集群变化时的重新洗牌。在一个列表上进行的普通的带种子的洗牌会在列表变化时重新洗牌所有人。
- **与隔离区结合起来。** 一旦你知道是哪个客户在触发失败，就把它移到一个隔离的池中（[隔离区](../隔离区/)）或者阻断毒请求，使它的工作者可以恢复。
- **在每一层都进行分片。** 隔离的效果取决于分片最少的那一层。如果每一个客户仍然共享一个队列或一个数据库连接池，那就是爆炸半径。
- **留意每个工作者的热点。** 在 n 很小的情况下，随机的分配可能会把好几个重度客户放到一个工作者上。监控每个工作者的负载，并为离群的客户调整分配。
- **进行模拟。** 在推出之前，针对你真实的客户列表计算重叠统计数据，并通过为一个客户注入一个毒请求、度量有多少其他客户失去服务来进行测试。

## 已知应用

- Amazon Route 53 为每一个托管区域分配一组从一个大池中抽取出来的四个名称服务器，使一次针对一个域名的拒绝服务攻击不会拖垮其他域名的 DNS。
- AWS 在 Amazon Builders' Library 中把混洗分片描述为一种跨越好几个服务的工作负载隔离技术。
- AWS Labs 的开源 Infima 库（Java）提供了简单的和有状态的混洗分片器，以及用于感知可用区的分片的实用工具。
- Grafana Mimir 和 Grafana Loki 支持在摄取器和其他组件之间对租户进行混洗分片，以隔离吵闹的租户。

## 相关模式

- [分片](../分片/)：把数据划分为不相交的分片；混洗分片给每一个客户一个相互重叠的工作者组合。
- [舱壁](../舱壁/)：固定的资源隔间；混洗分片是许多相互重叠的隔间。
- [基于单元的架构](../基于单元的架构/)：隔离整个技术栈；混洗分片常常在一个单元之内运作。
- [一致性哈希](../一致性哈希/)：一种在工作者集合变化时计算稳定分配的方式。
- [节流](../节流/)和[限流](../限流/)：降低一个客户让它的分片过载的可能性。
- [重试](../重试/)：必须被限定在分片之内，隔离才能成立。
- [隔离区](../隔离区/)：把一个被识别出来的肇事者移出共享的池。

## 参考文献与延伸阅读

- Colm MacCárthaigh，“Workload isolation using shuffle-sharding”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Colm MacCárthaigh，“Shuffle Sharding: Massive and Magical Fault Isolation”，AWS Architecture 博客，2014 年。<https://aws.amazon.com/blogs/architecture/shuffle-sharding-massive-and-magical-fault-isolation/>
- AWS Labs，Route 53 Infima 库。<https://github.com/awslabs/route53-infima>
- Amazon Web Services，*AWS Fault Isolation Boundaries* 白皮书。
- David G. Thaler 和 Chinya V. Ravishankar，“Using name-based mappings to increase hit rates”，*IEEE/ACM Transactions on Networking*，1998 年。对会合哈希的原始描述。
- Wikipedia，“Rendezvous hashing”。<https://en.wikipedia.org/wiki/Rendezvous_hashing>
- Microsoft，“Sharding pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
