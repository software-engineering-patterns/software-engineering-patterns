---
title: 分片
slug: 分片
category: cloud
kind: pattern
summary: 把一个大的数据集水平地拆分到好几个独立的数据库中，它们被称为分片，使存储、吞吐量和失败随着分片的数量而不是一台服务器的限制进行扩展。
aliases:
  - 水平分区
  - 分区
  - Horizontal Partitioning
  - Partitioning
tags:
  - data
  - scalability
  - partitioning
  - distributed-systems
related:
  - 固定分区
  - 键范围分区
  - 一致性哈希
  - 索引表
  - 部署标记
  - 混洗分片
  - 物化视图
  - 地理节点
---
# 分片

## 概要

分片把一个数据集划分为水平的分区，称为分片，并把每一个分区存储在一个单独的数据库中。每一个分片都有同样的模式，并持有行的一个不同的子集，由一个诸如租户 ID 或客户 ID 之类的分片键来选择。应用程序或一个路由层使用这个键把每一个请求发送到正确的分片，所以没有任何一台单独的服务器需要持有所有的数据或吸收所有的负载。

## 别名

水平分区（Horizontal partitioning）。许多数据库简单地称之为分区（partitioning）；Kleppmann 指出，同一个概念在 MongoDB、Elasticsearch 和 SolrCloud 中被称为分片（shard），在 HBase 中被称为区域（region），在 Bigtable 中被称为 tablet，而在 Cassandra 和 Riak 中被称为虚拟节点（vnode）。

## 意图

通过根据一个键把数据分布到独立的存储中，让一个数据存储扩展到超出一台单独服务器的存储、计算和网络容量，并限制失败的爆炸半径。

## 问题

一个企业对企业的开票平台从一台 PostgreSQL 服务器起步。五年后，它服务于 12,000 家公司，存储着 4 TB 的发票。云提供商所提供的最大实例类型已经在使用了，而数据库仍然在耗尽余量。

症状不断累积。月末，当每一位客户同时结账时，写入延迟会从 5 毫秒上升到超过一秒。清理（vacuum）和索引维护难以跟上数据的变动。备份需要九个小时，而恢复会需要更长的时间，所以一次灾难就意味着每一位客户都要停机一天。一位大客户的一个失控的报表会拖慢所有 12,000 家公司的开票。一次计划中的主版本升级已经被推迟了两次，因为它意味着整个业务都要有一个维护窗口。

只读副本对报表查询有所帮助，但每一次写入仍然去往一个主节点。纵向扩展已经触顶了。数据和写入负载需要被分散到不止一台机器上。

## 背景与制约因素

- **单台服务器有硬性的限制。** 存储、CPU、内存、IOPS（每秒输入/输出操作数）和网络带宽都有上限，而最大的机器贵得不成比例。
- **写入不会随着副本而扩展。** 复制会分散读取，但在一个单主的部署中，每一次写入仍然落在一个节点上。
- **大多数请求只触及一个实体。** 在许多系统中，一个请求只关乎一个租户、一位用户或一个订单，这为拆分数据提供了一个天然的键。
- **有些查询跨越所有东西。** 一旦数据被拆分，跨越所有客户的报表、搜索和唯一性检查就会变得更困难。
- **数据和负载是倾斜的。** 少数几个租户或键可能比其余的大得多或繁忙得多。
- **数据会增长和移动。** 分片会被填满，而在分片之间移动数据必须在线进行。
- **局部性与合规。** 有些数据必须留在一个特定的区域或司法管辖区之内。

## 解决方案

选择一个大多数请求都包含的分片键，定义一种把每一个键映射到一个分片的策略，并让每一个请求都经过那个映射进行路由。每一个分片都是一个完整的、独立的数据库，常常带有它自己的副本以保证可用性。Azure 的指南描述了三种策略：

- **查找。** 一个分片映射存储着哪个分片持有每一个键或每一组键。它提供了最大的控制：你可以把一个大租户放在它自己的分片上，或者移动一个租户，而无需对任何其他人重新进行哈希。代价是一次额外的查找（你会积极地缓存它），以及一个本身必须高可用的映射。
- **范围。** 键被保持在有序的范围中，而每一个范围位于一个分片上，就像在[键范围分区](../键范围分区/)中那样。对相邻键的范围扫描会留在一个分片上，这适合时间序列和有序的标识符。危险在于热点：如果新的键总是在增长，每一次新的写入都会打到最后一个分片上。
- **哈希。** 键的一个哈希决定了分片，这会把键均匀地分散开来。朴素的“哈希对分片数取模”会在你添加一个分片时迫使几乎每一个键都发生移动，所以实际的系统会哈希到一个大的、固定数量的虚拟桶中，并把桶映射到分片（[固定分区](../固定分区/)），或者使用[一致性哈希](../一致性哈希/)。

真实的系统常常组合使用这些策略：把键哈希到几千个桶中，然后使用一个查找映射把桶分配给物理分片，这既提供了均匀的分布，又提供了一次移动一个桶的自由。

参与者有：

- **分片键**：决定放置位置的属性。它应当出现在大多数查询中，有着高基数，并能均匀地分散负载。
- **分片映射或函数**：把键映射到分片。
- **分片**：有着完全相同的模式的独立数据库。
- **路由器**：使用映射把每一个查询发送到正确分片的应用程序库、代理或数据库层。
- **重新平衡器**：随着分片的增长在分片之间移动数据，并且不会停机。

分片关乎的是分布，而不是冗余。它通常与复制结合使用，所以每一个分片都有它自己的主节点和副本。[Wikipedia 上关于分片的文章](https://en.wikipedia.org/wiki/Shard_(database_architecture))以及更广泛的[数据库分区](https://en.wikipedia.org/wiki/Partition_(database))主题介绍了相关的术语。

## 结构

```mermaid
flowchart LR
    App[Invoicing API] --> Router[Shard router]
    Router -->|lookup tenant| Map[(Shard map, cached)]
    Router -->|tenants in buckets 0-1023| S1[(Shard 1)]
    Router -->|tenants in buckets 1024-2047| S2[(Shard 2)]
    Router -->|tenants in buckets 2048-4095| S3[(Shard 3)]
    Router -->|dedicated tenant| S4[(Shard 4: large tenant)]
    Report[Cross-tenant report] -.->|fan-out| S1
    Report -.-> S2
    Report -.-> S3
    Report -.-> S4
```

API 随每一个请求传递租户 ID。路由器首先检查分片映射中是否有一个显式的放置位置（那个非常大的租户有它自己的分片）；否则，它会把租户哈希到 4,096 个桶之一，并查找哪个分片拥有那个桶。单租户的请求会恰好去往一个分片。偶尔的跨租户报表会扇出到每一个分片并合并结果，这会更慢，并且最好由一个单独的[物化视图](../物化视图/)或分析存储来提供。

## 示例

这个 TypeScript 路由器把哈希桶与一个查找映射结合起来，支持把租户固定到专用的分片上，并拒绝对正在移动中的桶进行写入。

```typescript
import { createHash } from "node:crypto";

interface ShardConnection {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface ShardMap {
  version: number;
  bucketCount: number;                       // fixed forever, for example 4096
  bucketToShard: string[];                   // index = bucket, value = shard ID
  pinnedTenants: Record<string, string>;     // tenant ID -> shard ID
  movingBuckets: number[];                   // buckets being migrated right now
}

export class ShardMovingError extends Error {
  constructor(public readonly tenantId: string) {
    super(`Tenant ${tenantId} is being moved; retry shortly`);
  }
}

export class ShardRouter {
  constructor(
    private map: ShardMap,
    private readonly connections: Map<string, ShardConnection>,
  ) {}

  updateMap(next: ShardMap): void {
    if (next.version > this.map.version) this.map = next; // ignore stale map pushes
  }

  bucketFor(tenantId: string): number {
    const digest = createHash("sha256").update(tenantId).digest();
    return digest.readUInt32BE(0) % this.map.bucketCount;
  }

  shardIdFor(tenantId: string): string {
    return this.map.pinnedTenants[tenantId] ?? this.map.bucketToShard[this.bucketFor(tenantId)];
  }

  forTenant(tenantId: string, intent: "read" | "write"): ShardConnection {
    const pinned = this.map.pinnedTenants[tenantId];
    if (!pinned && intent === "write" && this.map.movingBuckets.includes(this.bucketFor(tenantId))) {
      throw new ShardMovingError(tenantId);
    }
    const shardId = pinned ?? this.map.bucketToShard[this.bucketFor(tenantId)];
    const connection = this.connections.get(shardId);
    if (!connection) throw new Error(`No connection configured for shard ${shardId}`);
    return connection;
  }

  // Cross-shard queries are explicit and visibly more expensive.
  async fanOut<T>(sql: string, params: unknown[]): Promise<T[]> {
    const shardIds = new Set([...this.map.bucketToShard, ...Object.values(this.map.pinnedTenants)]);
    const results = await Promise.all(
      [...shardIds].map((id) => this.connections.get(id)!.query<T>(sql, params)),
    );
    return results.flat();
  }
}
```

存储库层总是经过路由器，而每一个查询即使在分片之内也会包含租户 ID，这可以防止路由缺陷把一个租户的数据泄漏给另一个租户：

```typescript
interface Invoice { id: string; tenantId: string; customerName: string; totalCents: number; dueDate: string; status: "draft" | "sent" | "paid" }

export class InvoiceRepository {
  constructor(private readonly router: ShardRouter) {}

  async create(invoice: Invoice): Promise<void> {
    const db = this.router.forTenant(invoice.tenantId, "write");
    await db.query(
      "INSERT INTO invoices (id, tenant_id, customer_name, total_cents, due_date, status) VALUES ($1, $2, $3, $4, $5, $6)",
      [invoice.id, invoice.tenantId, invoice.customerName, invoice.totalCents, invoice.dueDate, invoice.status],
    );
  }

  async listOverdue(tenantId: string, today: string): Promise<Invoice[]> {
    const db = this.router.forTenant(tenantId, "read");
    return db.query<Invoice>(
      "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'sent' AND due_date < $2 ORDER BY due_date",
      [tenantId, today],
    );
  }

  // Platform-wide total for the operations dashboard: touches every shard.
  async totalOutstandingCents(): Promise<number> {
    const rows = await this.router.fanOut<{ total: string | null }>(
      "SELECT SUM(total_cents)::text AS total FROM invoices WHERE status = 'sent'",
      [],
    );
    return rows.reduce((sum, row) => sum + Number(row.total ?? 0), 0);
  }
}

declare const initialMap: ShardMap;
declare const connections: Map<string, ShardConnection>;

const router = new ShardRouter(initialMap, connections);
const invoices = new InvoiceRepository(router);
const overdue = await invoices.listOverdue("tenant-8812", "2026-12-11");
console.log(`${overdue.length} overdue invoices`);
```

这个设计中的两个选择会在之后带来回报。桶的数量是固定的并且很大，所以添加一个分片意味着重新分配一些桶，而不是对每一个租户重新进行哈希。并且移动是按桶进行的：重新平衡器把一个桶标记为正在移动，复制它的行，翻转映射条目，然后清除标志，所以只有那一个桶中的租户会看到一次短暂的写入暂停。

## 何时使用

- 一台数据库服务器无法持有数据或承受写入负载，即使是在你愿意为之付费的最大规格下。
- 大多数操作天然地包含一个键，例如一个租户、用户或账户，并且很少一次需要来自许多键的数据。
- 你希望把失败、维护和吵闹的租户的爆炸半径限制在你的一部分客户之内。
- 出于延迟或数据驻留的考虑，你必须把一些数据放在特定的区域中，而分片键可以表达这一点。
- 一个大数据库的备份、恢复和升级时间已经变成了运维风险。

## 何时不使用

- 一个经过良好调优的单一数据库，配合只读副本、更好的索引或者对旧数据的归档，仍然可以满足你的需要。分片很难撤销；把它推迟到数字迫使你这样做的时候。
- 大多数重要的查询会跨越所有的键进行连接或聚合。你将一辈子都在编写扇出查询，并与跨分片的一致性作斗争。
- 没有好的分片键：没有任何属性既出现在大多数查询中，又能均匀地分散负载。
- 你需要在任意的键之间进行带有强一致性的多实体事务。跨分片的分布式事务既缓慢又复杂。
- 你可以使用一个会自动进行分区的托管分布式数据库。让它来处理放置和重新平衡。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 存储和写入吞吐量随着分片的数量横向扩展 | 跨分片的查询、连接和事务会变得缓慢或者不可用 |
| 一次失败或维护事件只影响一个分片的键 | 一个选择不当的分片键会造成热分片，并且改变它的代价非常高 |
| 更小的数据库备份、恢复和升级得更快 | 在线重新平衡数据既复杂又有风险 |
| 吵闹的租户可以被隔离在专用的分片上 | 唯一约束和序列必须是全局的，或者被重新设计 |
| 数据可以被放置在靠近用户的地方，或者在要求的司法管辖区之内 | 更多需要监控、打补丁、保护和付费的数据库 |

核心矛盾在于独立性与内聚性之间。每一个分片越能独立地服务请求，分片的扩展和失败遏制效果就越好。你的查询和不变量跨越的分片越多，你在扇出延迟、分布式协调和运维复杂性上付出的代价就越大。分片键正是你解决这个矛盾的地方：选择它，使你最关心的那些操作以及必须是原子的那些事务都保持在一个单一的分片之内。预期那些不适合的工作，例如分析和全局搜索，会转移到单独的、派生的存储中。

## 实现要点

- **根据你的访问模式选择键。** 写下你最重要的十个查询和事务；分片键必须出现在几乎所有这些之中。
- **为倾斜做好规划。** 监控每一个键的大小和负载，并保留一种给一个巨鲸租户它自己的分片的方式，就像固定租户映射所做的那样。
- **在范围分片中避免单调递增的键。** 时间戳和自增 ID 会把每一次插入都发送到最后一个分片。对它们进行哈希，或者给它们加上一个分布更好的值作为前缀。
- **生成全局唯一的 ID。** 使用 UUID 或者一个嵌入了分片或桶的方案，而不是会发生冲突的每分片序列。
- **让共享的参考数据保持很小并被复制。** 国家代码和税率可以被复制到每一个分片上；不要为了它们而跨分片进行连接。
- **缓存分片映射，对它进行版本控制，并处理陈旧性。** 一个带着旧映射的路由器必须得到一个清晰的“错误的分片”或“正在移动”的信号，而不是悄无声息地写入旧的位置。
- **演练重新平衡。** 移动一个桶涉及复制、追上变更、一次短暂的写入冻结以及一次映射切换。把它自动化，并在你需要它之前进行演练。
- **用基于属性的测试来测试路由。** 生成许多键，并断言每一个键在一次模拟的重新平衡之前和之后都恰好映射到一个分片。

## 已知应用

- Vitess，最初在 YouTube 构建，在一个路由代理后面对 MySQL 进行分片。
- Citus 扩展了 PostgreSQL，提供按一个分布列进行分片的分布式表。
- MongoDB 分片集群按一个分片键把集合拆分为块，并在各个分片之间进行平衡。
- Azure SQL Database 提供了带有一个分片映射管理器和数据依赖路由的弹性数据库工具。
- Amazon DynamoDB 和 Azure Cosmos DB 按照由应用程序选择的一个分区键自动对数据进行分区。
- Google Bigtable 和 Apache HBase 把表拆分为称为 tablet 和 region 的键范围。

## 相关模式

- [固定分区](../固定分区/)：固定数量的逻辑分区被映射到节点上，这是示例中的桶背后的技术。
- [键范围分区](../键范围分区/)：范围策略，有着它在扫描方面的优势以及热点的风险。
- [一致性哈希](../一致性哈希/)：一种在添加或移除节点时只移动很少的键的哈希策略。
- [索引表](../索引表/)：提供按分片键之外的属性进行的查找，而无需扇出到每一个分片。
- [部署标记](../部署标记/)：为每一组租户复制整个应用程序技术栈；分片只拆分数据层。
- [混洗分片](../混洗分片/)：给每一位客户分配一个随机的资源组合以遏制失败；尽管名字如此，它关乎的是隔离，而不是数据放置。
- [物化视图](../物化视图/)：从一份预先计算好的、为查询而塑造的副本中提供跨分片的查询。
- [地理节点](../地理节点/)：在许多区域中部署完整的后端；它常常依赖于按地理位置分片或复制的数据。

## 参考文献与延伸阅读

- Microsoft，“Sharding pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
- Microsoft，“Data partitioning guidance”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/data-partitioning>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 6 章“Partitioning”。<https://dataintensive.net/>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。参见“Fixed Partitions”和“Key-Range Partitions”。<https://martinfowler.com/articles/patterns-of-distributed-systems/>
- David Karger、Eric Lehman、Tom Leighton、Rina Panigrahy、Matthew Levine 和 Daniel Lewin，“Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web”，载于 *Proceedings of the 29th Annual ACM Symposium on Theory of Computing*，ACM，1997 年。<https://doi.org/10.1145/258533.258660>
- Giuseppe DeCandia 等，“Dynamo: Amazon's Highly Available Key-value Store”，载于 *Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP)*，2007 年。<https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Fay Chang 等，“Bigtable: A Distributed Storage System for Structured Data”，*7th USENIX Symposium on Operating Systems Design and Implementation (OSDI)*，2006 年。<https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- Microsoft，“Scaling out with Azure SQL Database”，Azure SQL 文档。<https://learn.microsoft.com/en-us/azure/azure-sql/database/elastic-scale-introduction>
- Wikipedia，“Shard (database architecture)”。<https://en.wikipedia.org/wiki/Shard_(database_architecture)>
