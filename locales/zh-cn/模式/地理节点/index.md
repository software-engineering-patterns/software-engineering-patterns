---
title: 地理节点
slug: 地理节点
category: cloud
kind: pattern
summary: 在好几个地理区域中部署你的后端的完整副本，每一个都能够针对全局复制的数据服务于任何用户和任何请求，并把用户路由到最近的健康副本。
aliases:
  - 地理节点集
  - 地理节点部署
  - 主-主多区域
  - Geodes
  - Geographical Node
  - Active-active Multi-region
tags:
  - cloud
  - availability
  - latency
  - multi-region
related:
  - 部署标记
  - 多主复制
  - 无冲突复制数据类型
  - 故障转移
  - 静态稳定性
  - 网关路由
  - 健康端点监控
  - 分片
---
# 地理节点

## 概要

地理节点模式部署一组地理节点（geode），每一个都是你的应用程序计算部分的一个完整副本，分布在世界各地的好几个区域中。任何一个地理节点都可以服务于来自任何用户的任何请求，因为它们背后的数据在所有区域之间被复制。一个全局路由器把每一位用户发送到最近的健康地理节点，所以用户在正常时期得到低延迟，并且在一整个区域失败时也能继续工作。

## 别名

地理节点集（Geodes，Microsoft 为这个模式使用的复数名称）、地理节点（geographical node）、主-主多区域部署（active-active multi-region deployment）。

## 意图

通过在一个全局复制的数据存储之上、在许多区域中运行可以互换的、活跃的后端，而不是一个单一的主区域加上被动的备用节点，来为一个全球分布的用户群降低延迟，并在区域性中断中存活下来。

## 问题

考虑一家航空公司的会员积分计划。会员在飞行时赚取积分，并在悉尼、圣保罗、法兰克福和芝加哥的机场自助服务终端以及移动应用中兑换积分以获得升舱。后端运行在美国东部的一个区域中，并在美国西部有一个温备节点。

悉尼的会员在任何工作开始之前，每一个请求都要等待 250 毫秒或更多，而一次发起三个顺序调用的积分余额查询需要超过一秒钟。自助服务终端的供应商抱怨不已。然后，主区域发生了一次网络事故。故障转移到备用节点需要四十分钟的运维手册步骤、DNS 变更和数据库提升，在此期间，任何地方都没有人能够兑换积分。你每个月都要为之付费的备用区域，在那一刻之前一直闲置着，结果发现它的配置已经过时了。

在亚洲添加一个只读副本对读取有帮助，但对写入没有帮助，而每一次兑换都是一次写入。你想要的是悉尼的用户由悉尼提供服务，写入也在那里被接受，并且一次区域性中断无足轻重，因为其他区域已经在服务流量了。

## 背景与制约因素

- **用户无处不在。** 光速给跨大陆的往返设定了几十到几百毫秒的下限。
- **区域会失败。** 云提供商会公布区域性的中断；一个单区域的设计会继承所有这些中断。
- **被动的备用节点会腐化。** 不服务任何流量的容量很昂贵，而且在你终于需要它时，它往往是坏掉的。
- **在所有地方写入意味着冲突。** 如果两个区域同时接受对同一条记录的写入，就必须有人决定结果是什么。
- **一致性要耗费延迟。** 强的、全局一致的写入需要跨区域的协调，而这又重新引入了你试图消除的延迟（这种权衡由 [CAP 定理](https://en.wikipedia.org/wiki/CAP_theorem)及其关注延迟的扩展 PACELC 加以形式化）。
- **成本会成倍增加。** 每一个地理节点都运行一个完整的技术栈，而区域之间的复制流量是要计费的。

## 解决方案

把每一个地理节点构建为你的计算层的一个完整的、无状态的部署：同样的代码、同样的配置、同样的 API。把数据放在一个在所有地理节点区域之间进行复制、并在每一个区域中接受读取（最好也接受写入）的存储中。在前面放置一个全局路由器。

参与者有：

- **地理节点**：完整后端的一个区域性部署。它在服务请求方面是自给自足的，不依赖于任何其他区域处于运行状态。
- **全局复制的数据存储**：一个带有本地读取以及本地或多区域写入、外加一个冲突解决策略的多区域数据库。托管的例子包括启用了多区域写入的 Azure Cosmos DB、Amazon DynamoDB 全局表，以及带有多个数据中心的 Apache Cassandra。
- **全局路由器**：基于 DNS 的延迟路由、一个[任播](https://en.wikipedia.org/wiki/Anycast)前门，或者一个全局负载均衡器，它把每一位用户发送到最近的健康地理节点，并停止向一个不健康的地理节点发送流量。
- **健康信号**：每一个地理节点都暴露一个健康端点，路由器用它来做出判断。

有两个设计选择占主导地位。首先，决定哪些操作可以容忍[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency)，并把它们设计为会收敛的，例如使用只追加的记录或者[无冲突复制数据类型](../无冲突复制数据类型/)。其次，对于那少数几个无法容忍在不同区域中进行并发写入的操作，为每一个实体把它们固定到一个单一的归属区域，或者使用一个为那个子集提供强一致性写入的存储。

地理节点不同于[部署标记](../部署标记/)，后者也运行技术栈的许多副本。一个标记服务于一个固定的租户子集，并有它自己的数据，所以用户必须去往*他们的*标记。一个地理节点服务于*任何人*，因为每一个地理节点看到的都是同样的数据。标记横向扩展的是租户；地理节点横向扩展的是地理范围。

## 结构

```mermaid
flowchart TB
    U1[Users in Asia-Pacific] --> R{Global router<br/>latency + health}
    U2[Users in Europe] --> R
    U3[Users in the Americas] --> R
    R --> G1[Geode: Australia East]
    R --> G2[Geode: West Europe]
    R --> G3[Geode: East US]
    G1 --> D1[(Data replica)]
    G2 --> D2[(Data replica)]
    G3 --> D3[(Data replica)]
    D1 <-.->|multi-region replication| D2
    D2 <-.-> D3
    D3 <-.-> D1
```

每一位用户都到达延迟最低的地理节点。那个地理节点读取和写入它的本地副本，而存储在后台把变更传播到其他区域。如果西欧宕机了，路由器会看到它的健康检查失败，并把欧洲的用户发送到次近的地理节点，而那个节点已经拥有（几乎）所有的数据，并且已经在热运行。

## 示例

下面的会员积分服务在每一个地理节点中原封不动地运行。赚取积分会追加一条带有一个全局唯一 ID 的不可变账本条目，所以不同区域中的并发写入可以无冲突地合并。兑换是危险的情况（两个大洲上的两台自助服务终端可能会花掉同样的积分），所以它被路由到会员的归属区域，由那里对那位会员的兑换进行串行化。

```typescript
interface LedgerEntry {
  id: string;            // globally unique; replication is idempotent on this key
  memberId: string;
  points: number;        // positive for earn, negative for redeem
  reason: string;
  region: string;        // geode that accepted the write
  createdAt: string;
}

interface Member { id: string; homeRegion: string; tier: "blue" | "silver" | "gold" }

// Implemented on a multi-region store; reads and writes hit the local replica.
interface RegionalStore {
  appendEntry(entry: LedgerEntry): Promise<void>;
  entriesFor(memberId: string): Promise<LedgerEntry[]>;
  member(memberId: string): Promise<Member | null>;
  replicationLagMs(): Promise<number>;
}

export class RedirectToHomeRegion extends Error {
  constructor(public readonly region: string) {
    super(`redemptions for this member are handled in ${region}`);
  }
}

export class InsufficientPoints extends Error {}

export class LoyaltyGeode {
  constructor(private readonly region: string, private readonly store: RegionalStore) {}

  async balance(memberId: string): Promise<number> {
    const entries = await this.store.entriesFor(memberId);
    return entries.reduce((sum, e) => sum + e.points, 0);
  }

  // Safe in any geode: appends commute, and duplicates collapse on id.
  async earn(memberId: string, flightNumber: string, points: number, idempotencyKey: string): Promise<LedgerEntry> {
    const entry: LedgerEntry = {
      id: `earn:${idempotencyKey}`,
      memberId,
      points,
      reason: `flight ${flightNumber}`,
      region: this.region,
      createdAt: new Date().toISOString(),
    };
    await this.store.appendEntry(entry);
    return entry;
  }

  // Not safe everywhere: concurrent redemptions in two regions could overspend.
  async redeem(memberId: string, points: number, idempotencyKey: string): Promise<LedgerEntry> {
    const member = await this.store.member(memberId);
    if (!member) throw new Error("unknown member");
    if (member.homeRegion !== this.region) throw new RedirectToHomeRegion(member.homeRegion);

    const available = await this.balance(memberId);
    if (available < points) throw new InsufficientPoints(`balance ${available} < ${points}`);

    const entry: LedgerEntry = {
      id: `redeem:${idempotencyKey}`,
      memberId,
      points: -points,
      reason: "upgrade",
      region: this.region,
      createdAt: new Date().toISOString(),
    };
    await this.store.appendEntry(entry);
    return entry;
  }

  // The global router probes this; a geode that cannot reach its own replica must say so.
  async health(): Promise<{ status: "healthy" | "degraded" | "unhealthy"; region: string; lagMs: number }> {
    try {
      const lagMs = await this.store.replicationLagMs();
      return { status: lagMs < 5_000 ? "healthy" : "degraded", region: this.region, lagMs };
    } catch {
      return { status: "unhealthy", region: this.region, lagMs: Number.POSITIVE_INFINITY };
    }
  }
}
```

HTTP 层把重定向翻译成客户端和路由器能够理解的东西：

```typescript
declare const geode: LoyaltyGeode;
declare const regionEndpoints: Record<string, string>; // for example { "westeurope": "https://weu.loyalty.example.com" }

export async function handleRedeem(request: Request, memberId: string): Promise<Response> {
  const { points } = (await request.json()) as { points: number };
  const key = request.headers.get("idempotency-key");
  if (!key || !Number.isInteger(points) || points <= 0) return new Response("bad request", { status: 400 });

  try {
    const entry = await geode.redeem(memberId, points, key);
    return Response.json(entry, { status: 201 });
  } catch (error) {
    if (error instanceof RedirectToHomeRegion) {
      const target = regionEndpoints[error.region];
      // 307 preserves method and body, so the client can replay the same POST.
      if (target) return new Response(null, { status: 307, headers: { location: target + new URL(request.url).pathname } });
      return new Response("home region unavailable", { status: 503, headers: { "retry-after": "30" } });
    }
    if (error instanceof InsufficientPoints) return new Response(error.message, { status: 409 });
    throw error;
  }
}
```

一位会员在一个非归属地理节点中看到的余额可能会落后几秒钟，对于显示来说这没有问题。而绝不能超支的兑换，只在那位会员的写入被串行化的地方运行。如果归属区域宕机了，那些会员的兑换会暂停（或者通过一个有意的、经过审计的步骤故障转移到一个新的归属区域），而其他每一个操作都会在最近的地理节点中继续进行。这种拆分，即大多数操作在任何地方运行、少数几个操作在一个地方运行，是真实的地理节点设计的典型特征。

## 何时使用

- 你的用户分布在各个大洲，而到一个单一区域的延迟损害了体验。
- 你需要在失去一整个云区域的情况下继续提供服务，以秒而不是一次手动故障转移来衡量恢复时间。
- 你的大多数操作都是读取，或者是可以被设计为会合并的写入（追加、计数器、集合，以及在可以接受的情况下最后写入者获胜的字段）。
- 你已经依赖于，或者可以采用，一个带有多区域复制和一个有文档记录的冲突解决模型的托管数据库。
- 你的计算层是无状态的，并且在各个区域之间完全相同，所以把它部署许多次的自动化成本很低。

## 何时不使用

- 你的用户集中在一个地理区域；一个带有可用区的单一区域能以一小部分的成本提供大部分的韧性。
- 你的核心操作要求所有写入之间的强一致性，例如一个每一次转账都必须看到之前每一次转账的银行账本。无论如何，你最终都会通过一个区域进行串行化。
- 数据驻留规则禁止把某些数据复制到它的归属司法管辖区之外。转而用[分片](../分片/)或[部署标记](../部署标记/)按区域对那些数据进行分区。
- 你的团队还不能很好地运维一个区域。多区域的主-主会让运维的复杂性成倍增加；先掌握单区域的可靠性。
- 预算很紧张。运行 N 个完整的技术栈外加跨区域复制，其成本可能是一个单区域部署的好几倍。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 所有地方的用户都能获得低延迟 | 不同区域中的并发写入可能会发生冲突 |
| 无需故障转移运维手册就能在区域性中断中存活下来 | 复制滞后会在各个区域之间显示出陈旧的数据 |
| 没有闲置的备用容量；每一个区域都在服务流量 | N 个完整技术栈以及跨区域数据传输的成本 |
| 可以为了维护而在区域之间转移流量 | 测试更困难：分区、滞后和冲突都很难重现 |
| 每一个地理节点都完全相同，这简化了部署自动化 | 有些操作仍然需要一个单一的归属区域，这让路由变得复杂 |

核心矛盾在于局部性与一致性之间。你允许在本地完成的每一个操作都是快速的，并能在中断中存活下来，而每一个这样的操作也都可能与另一个大洲上的一个并发操作不一致。当你诚实地对操作进行分类时，地理节点才能奏效：让那许多可以收敛的操作真正地收敛，并把那少数几个不能收敛的操作路由到每个实体的一个单一所有者。假装所有的写入都可以是本地的会导致重复花费；假装没有任何写入可以是本地的，则会把你的地理节点变回一个多了几个步骤的单一区域。

## 实现要点

- **让地理节点做到[静态稳定性](../静态稳定性/)。** 一个地理节点绝不能为了服务一个请求而调用另一个区域。如果它这样做了，一次远程的中断就会变成一次本地的中断。
- **为故障转移的负载进行配置。** 当一个区域失败时，它的用户会落到其他区域上。确定每一个地理节点的规模（或者它的自动扩缩容限制），以吸收那次激增。
- **为幂等性而设计。** 客户端会在一次区域性故障转移之后进行重试，可能是针对一个不同的地理节点。变成记录 ID 的幂等键，会让被复制的重试坍缩成一次写入。
- **显式地选择冲突解决方式。** 最后写入者获胜会悄无声息地丢掉更新；只追加的数据和 CRDT 会无损地收敛；自定义的合并过程很灵活，但很难测试。
- **健康检查必须是有意义的。** 当地理节点无法访问它的本地数据副本时报告不健康，而不仅仅是在进程处于运行状态时报告健康。参见[健康端点监控](../健康端点监控/)。
- **定期演练故障转移。** 在工作时间于生产环境中有意地排空一个区域。未经演练的故障转移路径会失败。
- **注意对时钟的假设。** 来自不同区域的时间戳无法精确到毫秒地进行比较；不要依赖它们来对并发写入进行排序，除非你的存储提供了混合逻辑时钟或类似的东西。

## 已知应用

- Microsoft 在 Azure 架构中心中记录了地理节点模式，它基于用于全局路由的 Azure Front Door 和用于数据的启用了多区域写入的 Azure Cosmos DB 构建。
- Amazon DynamoDB 全局表提供了带有最后写入者获胜冲突解决的多区域、多活跃复制，这是 AWS 上地理节点风格设计的一个常见基础。
- Apache Cassandra 带有本地一致性级别（例如 `LOCAL_QUORUM`）的多数据中心复制，支持每一个区域由它自己的数据中心提供服务。
- 全局内容分发和边缘计算平台把同样的思想应用于无状态的代码，在任播路由后面的许多位置运行它。

## 相关模式

- [部署标记](../部署标记/)：技术栈的许多副本，每一个都为一个租户子集持有它自己的数据；地理节点共享数据并服务于任何人。
- [多主复制](../多主复制/)：让在任何地方写入的地理节点成为可能的复制模型，也带有它的冲突问题。
- [无冲突复制数据类型](../无冲突复制数据类型/)：让并发的区域性写入自动收敛的数据结构。
- [故障转移](../故障转移/)：传统的主动-被动替代方案，地理节点用主-主取代了它。
- [静态稳定性](../静态稳定性/)：每一个地理节点都需要的属性，使其他区域的失败不会影响到它。
- [网关路由](../网关路由/)：在一个应用程序之内路由请求；一个地理节点部署的全局路由器则在区域之间进行路由。
- [健康端点监控](../健康端点监控/)：提供全局路由器用来避开不健康地理节点的信号。
- [分片](../分片/)：当在所有地方复制所有东西不可能或不被允许时，按键或区域对数据进行分区。

## 参考文献与延伸阅读

- Microsoft，“Geode pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes>
- Microsoft，“Distribute data globally with Azure Cosmos DB”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/cosmos-db/distribute-data-globally>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 5 章介绍了多主复制和冲突处理。<https://dataintensive.net/>
- Giuseppe DeCandia 等，“Dynamo: Amazon's Highly Available Key-value Store”，载于 *Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP)*，2007 年。
- Werner Vogels，“Eventually Consistent”，*Communications of the ACM*，2009 年。
- Marc Shapiro、Nuno Preguiça、Carlos Baquero 和 Marek Zawirski，“Conflict-Free Replicated Data Types”，载于 *Stabilization, Safety, and Security of Distributed Systems (SSS)*，2011 年。
- Eric Brewer，“CAP Twelve Years Later: How the 'Rules' Have Changed”，*IEEE Computer*，2012 年。
- Daniel Abadi，“Consistency Tradeoffs in Modern Distributed Database System Design”，*IEEE Computer*，2012 年。引入了 PACELC。
- Amazon Web Services，“Global tables: multi-Region replication for DynamoDB”，Amazon DynamoDB 开发人员指南。<https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html>
