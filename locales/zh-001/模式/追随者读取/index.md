---
title: 追随者读取
slug: 追随者读取
category: distributed-systems
kind: pattern
summary: 从追随者副本而不是领导者提供读取请求，以分散负载并缩短延迟，同时控制答案可以陈旧到什么程度。
aliases:
  - 副本读取
  - 从追随者读取
  - Replica reads
  - Read from followers
tags:
  - distributed-systems
  - replication
  - consistency
  - latency
related:
  - 领导者与追随者
  - 主从复制
  - 高水位标记
  - 版本化值
  - 混合逻辑时钟
  - 租约
  - 命令查询职责分离
  - 法定人数
---
# 追随者读取

## 概要

追随者读取让客户端可以从追随者副本读取，而不是总是去找领导者。追随者已经持有数据的副本，所以把它们用于读取可以在集群中分散负载，并让位于遥远区域的客户端从一份就近的副本读取。代价是一个追随者可能落后于领导者，所以这个模式总是伴随着一条关于一次读取可以陈旧到什么程度的规则，并且常常伴随着一种让客户端可以读到自己写入的机制。

## 别名

副本读取（Replica reads）、从追随者读取（read from followers）、从次级节点读取（read from secondaries）。MongoDB 把它作为读偏好（read preference）暴露出来；CockroachDB 把它称为追随者读取（follower reads）。

## 意图

利用追随者副本的读取容量和地理分布，同时给每一个客户端一个它可以依赖的一致性保证，例如有界陈旧性或读己之写。

## 问题

一个产品目录运行在一个使用[领导者与追随者](../领导者与追随者/)复制的集群上：一个领导者位于弗吉尼亚，追随者位于法兰克福和新加坡。每一次读取和写入都去往领导者，因为领导者总是拥有最新的数据。

有两件事情令人头疼。第一，领导者已经饱和了。目录每处理一次写入就要处理大约一百次读取，而它们全都打到一个节点上，而追随者几乎处于闲置状态，持有着同样的数据。第二，新加坡的购物者每一次查找产品都要等待超过 200 毫秒，因为每一次查找都要横跨太平洋去往弗吉尼亚再返回，即使目录的一份完整副本就位于购物者所在的同一个区域中。

把读取发送给最近的追随者解决了这两个问题，却引入了第三个问题。新加坡的一位商家更新了一个价格，写入去往了领导者，而页面在复制追上之前从新加坡的追随者重新加载，商家看到的是旧的价格。他们以为第一次尝试失败了，又更新了一次。现在日志中有了两次价格变更。没有人丢失数据，但系统违反了一个用户认为理所当然的保证：你能看到你刚刚写入的东西。

## 背景与制约因素

- **读取的数量通常超过写入**，常常多出一到两个数量级，所以领导者早在成为一个写入瓶颈之前就会成为一个读取瓶颈。
- **延迟随距离而变化。** 一个位于客户端所在区域的副本的回答速度，远远快于一个位于另一个大洲的领导者。
- **复制是异步的，或者会滞后。** 即使采用同步的法定人数复制，一些追随者也会落后于领导者，在负载之下或在一次网络抖动期间有时会落后好几秒。
- **不同的读取需要不同的保证。** 一个产品列表可以是几秒钟之前的。一个用户自己的设置页面必须反映他们最后一次保存。一个用于授权一笔支付的账户余额必须是最新的。
- **单调的行为很重要。** 如果一个追随者落后于另一个追随者，一个在追随者之间切换的客户端可能会看到数据出现然后又消失。
- **故障转移必须仍然有效。** 一个提供读取的追随者还必须知道它何时已经落后太多，或者与领导者失去了联系。

## 解决方案

让追随者回答读取请求，并给每一次读取附加一个一致性要求，使一个追随者可以决定它是否被允许作答。

参与者有：

- **领导者**：接受所有的写入，为每一次写入分配一个在日志中的位置（一个索引或时间戳），并复制给追随者。
- **追随者**：按顺序应用日志，并追踪它们已经应用到了哪里，即它们的已应用索引，以及它们最近一次收到领导者消息是什么时候。
- **读取路由器**：在客户端或者在一个代理中，为每一次读取挑选一个副本，通常是最近的健康追随者。
- **一致性令牌**：客户端所知道的关于它自己历史的信息，通常是它最后一次写入的日志索引或[版本化值](../版本化值/)。
- **陈旧性规则**：决定一个追随者是否可以提供一次读取。常见的规则有：
  - **任何追随者（最终一致性）。** 立即作答。对于列表、推荐和分析来说没有问题。
  - **有界陈旧性。** 只有当已知追随者落后于领导者的程度不超过一个配置的时间间隔时才作答，使用心跳或基于时钟的时间戳。
  - **读己之写。** 只有当追随者的已应用索引至少等于客户端的令牌时才作答；否则短暂地等待，或者重定向到领导者。
  - **[线性一致](https://en.wikipedia.org/wiki/Linearizability)。** 去找领导者，或者让追随者在作答之前确认领导者当前的提交索引（Raft 的 ReadIndex 方法）。

读己之写是由 Terry 及其同事定义的会话保证之一，与单调读、写跟随读和单调写并列。让一个客户端在每个会话中固定于一个追随者，可以廉价地实现单调读；传递客户端所看到过的最高索引，则可以在跨追随者时也实现它。

## 结构

```mermaid
sequenceDiagram
    participant C as Client (Singapore)
    participant L as Leader (Virginia)
    participant F as Follower (Singapore)
    C->>L: update price of SKU-42
    L-->>C: ok, written at index 9001
    L->>F: replicate entries (in progress)
    C->>F: read SKU-42, min index 9001
    alt follower has applied 9001
        F-->>C: price as of 9001
    else follower behind
        F->>F: wait up to 50 ms for index 9001
        F-->>C: price, or redirect to leader
    end
```

客户端记住它的写入的日志索引，并随下一次读取发送它。如果附近的追随者已经应用了那个索引，它就直接提供这次读取。如果没有，它会等待一小段时间让复制追上，而如果那失败了，它就告诉客户端从领导者读取。没有令牌的读取，例如匿名的产品浏览，直接由追随者提供。

## 示例

下面的客户端按一致性级别路由读取，并为读己之写携带一个会话令牌。追随者在每一个响应中都暴露它们的已应用索引，所以客户端也可以维持单调读。

```typescript
type ReadConsistency =
  | { level: "eventual" }
  | { level: "bounded"; maxStalenessMs: number }
  | { level: "read-your-writes" }
  | { level: "strong" };

interface ReplicaReadResponse<T> {
  value: T | undefined;
  appliedIndex: number;
  stalenessMs: number; // time since this replica last heard from the leader
}

interface Replica {
  id: string;
  isLeader: boolean;
  latencyMs: number;
  read<T>(key: string, minIndex: number, waitMs: number): Promise<ReplicaReadResponse<T> | "behind">;
  write(key: string, value: unknown): Promise<{ index: number }>;
}

export class CatalogClient {
  private sessionIndex = 0; // highest log index this session has written or observed

  constructor(private readonly replicas: Replica[]) {}

  private get leader(): Replica {
    const leader = this.replicas.find((r) => r.isLeader);
    if (!leader) throw new Error("no known leader");
    return leader;
  }

  private nearestFollower(): Replica | undefined {
    return this.replicas
      .filter((r) => !r.isLeader)
      .sort((a, b) => a.latencyMs - b.latencyMs)[0];
  }

  async write(key: string, value: unknown): Promise<void> {
    const { index } = await this.leader.write(key, value);
    this.sessionIndex = Math.max(this.sessionIndex, index);
  }

  async read<T>(key: string, consistency: ReadConsistency): Promise<T | undefined> {
    const follower = this.nearestFollower();
    if (consistency.level === "strong" || !follower) return this.readFrom<T>(this.leader, key, 0);

    // Eventual and bounded reads still respect monotonic reads within the session.
    const minIndex = this.sessionIndex;
    const waitMs = consistency.level === "read-your-writes" ? 50 : 0;
    const response = await follower.read<T>(key, minIndex, waitMs);

    if (response === "behind") return this.readFrom<T>(this.leader, key, minIndex);
    if (consistency.level === "bounded" && response.stalenessMs > consistency.maxStalenessMs) {
      return this.readFrom<T>(this.leader, key, minIndex);
    }
    this.sessionIndex = Math.max(this.sessionIndex, response.appliedIndex);
    return response.value;
  }

  private async readFrom<T>(replica: Replica, key: string, minIndex: number): Promise<T | undefined> {
    const response = await replica.read<T>(key, minIndex, 0);
    if (response === "behind") throw new Error(`replica ${replica.id} cannot serve index ${minIndex}`);
    this.sessionIndex = Math.max(this.sessionIndex, response.appliedIndex);
    return response.value;
  }
}
```

商家仪表板和公共店面使用同一个客户端，但采用不同的保证。

```typescript
interface Product { sku: string; name: string; priceCents: number }
declare const replicas: Replica[];

const merchantSession = new CatalogClient(replicas);
await merchantSession.write("product:SKU-42", { sku: "SKU-42", name: "Trail Shoe", priceCents: 12_900 });
const updated = await merchantSession.read<Product>("product:SKU-42", { level: "read-your-writes" });
console.log(`merchant sees ${updated?.priceCents}`); // always 12900

const storefront = new CatalogClient(replicas);
const listing = await storefront.read<Product>("product:SKU-42", { level: "bounded", maxStalenessMs: 5_000 });
console.log(`shopper sees ${listing?.priceCents}`); // at most five seconds old
```

在追随者上，`read` 把 `minIndex` 与它的已应用索引进行比较。如果它落后了，它会最多等待 `waitMs`，让日志被应用（一个以索引为键的小型[请求等待列表](../请求等待列表/)很适合这一点），并在等待到期时返回 `"behind"`。在一个真实的服务中，会话索引会通过一个 cookie 或一个响应头传递，使它可以跨请求和服务器实例保留下来。

## 何时使用

- 读取的数量远远超过写入，而领导者是读取瓶颈。
- 客户端分布在各个区域，而一个追随者靠近它们之中的许多客户端。
- 许多读取可以容忍几秒钟之前的数据：目录、信息流、搜索结果、仪表板、报告。
- 你可以识别出那些需要更新鲜数据的读取，并给它们一条更强的规则（读己之写或领导者读取）。
- 你希望追随者在一次短暂的领导者选举期间继续提供读取，接受陈旧性而不是一次中断。

## 何时不使用

- 读取必须是线性一致的，例如在授权一笔支付之前检查余额，或者获取一个锁，而你没有 ReadIndex 或租约机制。从领导者读取。
- 相对于读取而言，写入量很高，所以追随者很少是最新的，而大多数读取最终无论如何都会被重定向。
- 应用程序无法携带一个会话令牌，而用户期望立即看到他们自己的变更。
- 你需要的是用于读取的一种不同的数据形态，而不仅仅是更多的副本。那需要带有一个单独读模型的[命令查询职责分离](../命令查询职责分离/)或者一个[物化视图](../物化视图/)。
- 一小组热门的、很少变化的键让领导者过载了。在它前面放一个[旁路缓存](../旁路缓存/)缓存，可能用更少的机制就能缓解负载。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在所有副本之间分散读取负载 | 读取可能会返回陈旧的数据 |
| 对于靠近一个追随者的客户端延迟更低 | 读己之写和单调读需要令牌或会话粘性 |
| 读取可以在一次领导者选举期间继续进行 | 陈旧性的界限依赖于心跳或时钟的精确度 |
| 利用了那些为了持久性本来就存在的副本 | 在滞后时重定向到领导者会增加延迟尖峰 |
| 可以按请求选择一致性级别 | 应用程序开发人员必须理解并正确地选择一致性级别 |

核心矛盾在于新鲜度与成本之间。每一个比“最终”更强的保证都要求追随者知道一些关于领导者进度的信息，无论是通过等待、通过检查还是通过信任时钟，而每一种方式都会付出延迟的代价或者增加假设。只对那些真正能够容忍陈旧性的读取把廉价的路径作为默认选项，并让更强的级别容易被请求。监控复制滞后，因为一个滞后的追随者会悄无声息地把有界陈旧性读取变成领导者读取，并把负载移回到它开始的地方。

## 实现要点

- **追随者读取与主从复制的对比。** [主从复制](../主从复制/)描述的是数据如何被复制。追随者读取是从那些副本提供读取的决定，以及让这样做变得安全的一致性规则。
- **追踪已应用的索引，而不是已接收的索引。** 一个追随者应当把令牌与它已经应用到它的状态上的索引进行比较，而不仅仅是写入到它的日志中的索引。在法定人数系统中，它还应当只暴露位于[高水位标记](../高水位标记/)或以下的条目，使一次读取永远不会返回可能仍会被回滚的数据。
- **基于时钟的有界陈旧性。** CockroachDB 和 Spanner 在一个略微过去的、追随者保证拥有的时间戳处提供读取，使用的是封闭时间戳（closed timestamps）或安全时间（safe time）。[混合逻辑时钟](../混合逻辑时钟/)时间戳让这一点在没有原子钟的情况下也变得可行。
- **从追随者进行线性一致的读取。** 在 Raft 中，一个追随者可以向领导者询问它的提交索引（ReadIndex），等待应用到那里，然后作答。一个持有[租约](../租约/)的领导者可以在本地回答读取，而无需一次往返。
- **版本令牌。** 如果值携带着版本，就像在[版本化值](../版本化值/)中那样，客户端可以传递它最后看到的版本，而追随者可以在那个版本或更新的版本处提供一次读取。
- **测试。** 通过暂停到一个追随者的复制来模拟滞后。断言读己之写的读取要么等待、要么重定向、要么返回新的值，并且永远不会返回一个更旧的值。

## 已知应用

- PostgreSQL 热备服务器在应用主服务器的 WAL 的同时回答只读查询。
- MongoDB 的读偏好（`primary`、`primaryPreferred`、`secondary`、`secondaryPreferred`、`nearest`）把读取路由到次级节点，并用 `maxStalenessSeconds` 实现有界陈旧性。
- CockroachDB 的追随者读取使用 `AS OF SYSTEM TIME` 从最近的副本提供略微陈旧的读取。
- Apache Kafka 自 2.4 版本起允许消费者从最近的副本获取数据（KIP-392）。
- Apache ZooKeeper 从客户端所连接的任何服务器提供读取，并为需要最新数据的客户端提供了 `sync`。
- Amazon RDS 只读副本和 Amazon Aurora 副本从异步更新的副本提供读取流量。

## 相关模式

- [领导者与追随者](../领导者与追随者/)：追随者读取所建立在其上的复制设置。
- [主从复制](../主从复制/)：复制机制；这个模式关注的是从副本读取。
- [高水位标记](../高水位标记/)：限制一个追随者可以向读取者暴露什么。
- [版本化值](../版本化值/)：给客户端一个用于在其处或之后读取的版本。
- [混合逻辑时钟](../混合逻辑时钟/)：让基于时间戳的有界陈旧性读取成为可能。
- [租约](../租约/)：让一个领导者无需一次法定人数往返就能提供线性一致的读取。
- [法定人数](../法定人数/)：当没有任何单一的追随者可以被信任为最新时，法定人数读取是替代方案。
- [命令查询职责分离](../命令查询职责分离/)：完全分离读模型，而不是从副本读取。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Follower Reads”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/follower-reads.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 5 章“Replication”。<https://dataintensive.net/>
- Douglas B. Terry、Alan J. Demers、Karin Petersen、Mike J. Spreitzer、Marvin M. Theimer 和 Brent B. Welch，“Session Guarantees for Weakly Consistent Replicated Data”，Parallel and Distributed Information Systems（PDIS），1994 年。
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，USENIX Annual Technical Conference，2014 年。<https://raft.github.io/raft.pdf>
- MongoDB 文档，“Read Preference”。<https://www.mongodb.com/docs/manual/core/read-preference/>
- CockroachDB 文档，“Follower Reads”。<https://www.cockroachlabs.com/docs/stable/follower-reads>
- PostgreSQL 文档，“Hot Standby”。<https://www.postgresql.org/docs/current/hot-standby.html>
- Wikipedia，“Eventual consistency”。<https://en.wikipedia.org/wiki/Eventual_consistency>
