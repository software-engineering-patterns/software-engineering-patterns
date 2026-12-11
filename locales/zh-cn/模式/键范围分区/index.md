---
title: 键范围分区
slug: 键范围分区
category: distributed-systems
kind: pattern
summary: 按连续的、有序的键范围对数据进行分区，使范围扫描保持高效，并在范围增长、缩小或变热时拆分或合并它们。
aliases:
  - 范围分区
  - 范围分片
  - Range Partitioning
  - Range Sharding
tags:
  - partitioning
  - sharding
  - range-queries
  - distributed-systems
related:
  - 固定分区
  - 一致性哈希
  - 领导者与追随者
  - 复制日志
  - 心跳
  - 租约
---
# 键范围分区

## 概要

键范围分区给每一个分区分配有序键空间中的一个连续片段，例如“从 `customer#4000` 到（但不包括）`customer#7000` 的每一个键”。因为相邻的键存放在一起，一次范围扫描只会接触到与这个范围重叠的少数几个分区。当分区变得太大或太繁忙时，它们会被拆分，所以布局会适应数据，而不是被预先固定。

## 别名

范围分区（range partitioning）、范围分片（range sharding）。Bigtable 把分区称为 tablet；HBase 把它们称为 region；CockroachDB 把它们称为 range。

## 意图

让键在整个集群中保持有序，使范围查询变得廉价，同时通过在选定的拆分点处划分键空间，并在数据变化时调整那些拆分点，仍然把数据和负载分散到许多节点上。

## 问题

设想一个订单历史服务。它的主要查询是“显示这位客户最近 90 天的订单”，而自然的键是 `customerId#orderDate#orderId`。如果你像在[固定分区](../固定分区/)中那样对这个键进行哈希来放置它，这位客户的每一个订单都会落在一个任意的分区上。提供一页历史意味着询问集群中的每一个分区并合并答案。在 200 个分区的情况下，单个客户界面就需要 200 个请求，而其中最慢的那个决定了你的延迟。

你想要的是让一位客户的所有订单按日期排序、彼此相邻地位于一个分区上，使查询变成一次定位和一次顺序读取。这要求按照键的顺序而不是按照哈希来放置数据。按照键的顺序放置数据会引出它自己的问题。当你还完全不知道键会如何分布时，边界应该放在哪里？当一位客户，或者某一天，得到的流量远远多于其余部分时，会发生什么？

## 背景与制约因素

- **范围查询很重要。** 前缀扫描、时间窗口和分页列表会读取许多相邻的键。哈希放置会把它们之中的每一个都变成一次跨集群的分散-聚集。
- **键的分布是未知的，并且会变化。** 一个在上线时选定的边界（“A 到 M，N 到 Z”）很少会与一年之后的真实数据相匹配。
- **热点是真实存在的。** 有序的放置让相似的键聚在一起，这也让相似的负载聚在一起。单调递增的键，例如时间戳，会把每一次写入都发送到最后一个范围。
- **分区必须保持可移动。** 一个无限增长的分区最终会变得太大，无法复制、恢复或再平衡。
- **路由必须保持廉价。** 客户端需要把一个键映射到它的分区，而无需在每一个请求上都查询一个中央服务。
- **拆分的决定需要达成一致。** 两个以不同方式拆分同一个范围的节点会破坏路由元数据。

## 解决方案

用一个全序对键空间进行排序，通常是按字节的[字典序](https://en.wikipedia.org/wiki/Lexicographic_order)，并把它划分为半开区间 `[start, end)`，这些区间合在一起覆盖了每一个可能的键，没有缺口也没有重叠。第一个范围从空键开始，而最后一个范围在顶端是无界的。每一个范围都是一个分区，由一个节点拥有（并且通常被复制）。

一张**范围表**（有时是存储在数据库自身之中的一个元范围）按顺序列出范围。要找到一个键的分区，就在表中二分查找起始键小于或等于这个键的最后一个范围。要提供一次[范围查询](https://en.wikipedia.org/wiki/Range_query_(database))，就找到与请求的区间重叠的每一个范围，并按顺序从每一个范围读取。

范围不是静态的。当一个范围超过一个大小或负载阈值时，它的拥有者会挑选一个拆分键（常常是中位数键，或者按大小靠近中间的一个键），而协调者会用两个范围取代一个范围。拆分是廉价的，因为两半最初都留在同一个节点上；只有元数据会改变。之后，协调者可能会把其中一半移动到一个不那么繁忙的节点。小的相邻范围可以被合并。

参与者有：

- **范围表**：带有它们的拥有者和一个版本号的有序范围列表。
- **协调者**：决定拆分、合并和移动，并发布范围表的新版本。通常是一个强一致的存储，或者一个小型集群的领导者。
- **范围拥有者**：为它们的范围提供读取和写入的存储节点，追踪范围的大小和负载，并拒绝位于它们范围之外的键。
- **客户端或路由器**：缓存范围表，路由单键请求和范围扫描，并在被告知它们的表已经陈旧时刷新。

## 结构

```mermaid
flowchart TB
    Client["Client"] -->|"scan customer#4512 orders"| Router["Router with cached range table"]
    Router -->|"customer#4000 to customer#7000"| R2["Range 2 on node B"]
    Coordinator["Coordinator"] -->|"split range 2 at customer#5500"| R2
    Coordinator -->|"publish table v8"| Router
    subgraph Ranges["Sorted key space"]
        R1["Range 1: empty to customer#4000"]
        R2
        R3["Range 3: customer#7000 to end"]
    end
```

路由器在它缓存的表中进行二分查找，并把这位客户的扫描发送给包含这位客户的键前缀的那个单一范围。与此同时，范围 2 的拥有者报告说这个范围已经增长到超过了它的大小限制。协调者选择一个拆分键，在原来只有一个范围的地方记录两个范围，并发布一个新的表版本。仍然持有旧版本的路由器会在它们的下一个请求上收到一个“范围已移动或已拆分”的回复，并进行刷新。

## 示例

下面的范围表让范围按起始键保持有序，用二分查找路由点查找和扫描，并就地拆分一个范围。JavaScript 按 UTF-16 码元比较字符串，对于像这些这样的 ASCII 键，这与字节顺序相一致；关于二进制键，请参见实现要点。

```typescript
export type NodeId = string;

export interface KeyRange {
  readonly id: string;
  readonly start: string;        // inclusive; "" is the smallest key
  readonly end: string | null;   // exclusive; null means unbounded
  readonly owner: NodeId;
  readonly approxBytes: number;
}

export class RangeTable {
  private ranges: KeyRange[];
  private nextId = 1;

  constructor(initialOwner: NodeId, public version = 1) {
    this.ranges = [{ id: "r0", start: "", end: null, owner: initialOwner, approxBytes: 0 }];
  }

  all(): readonly KeyRange[] {
    return this.ranges;
  }

  /** Index of the last range whose start is <= key. */
  private indexFor(key: string): number {
    let lo = 0;
    let hi = this.ranges.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.ranges[mid].start <= key) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  rangeFor(key: string): KeyRange {
    return this.ranges[this.indexFor(key)];
  }

  /** Every range that overlaps [from, to). */
  rangesFor(from: string, to: string): KeyRange[] {
    const result: KeyRange[] = [];
    for (let i = this.indexFor(from); i < this.ranges.length; i++) {
      const range = this.ranges[i];
      if (range.start >= to) break;
      result.push(range);
    }
    return result;
  }

  split(rangeId: string, splitKey: string, newOwner?: NodeId): [KeyRange, KeyRange] {
    const i = this.ranges.findIndex((r) => r.id === rangeId);
    if (i < 0) throw new Error(`unknown range ${rangeId}`);
    const range = this.ranges[i];
    const insideRange = splitKey > range.start && (range.end === null || splitKey < range.end);
    if (!insideRange) throw new Error(`split key ${splitKey} is not inside range ${rangeId}`);

    const half = Math.floor(range.approxBytes / 2);
    const left: KeyRange = { ...range, end: splitKey, approxBytes: half };
    const right: KeyRange = {
      id: `r${this.nextId++}`,
      start: splitKey,
      end: range.end,
      owner: newOwner ?? range.owner,
      approxBytes: range.approxBytes - half,
    };
    this.ranges.splice(i, 1, left, right);
    this.version++;
    return [left, right];
  }

  recordWrite(key: string, bytes: number): KeyRange {
    const i = this.indexFor(key);
    const range = this.ranges[i];
    this.ranges[i] = { ...range, approxBytes: range.approxBytes + bytes };
    return this.ranges[i];
  }
}
```

一个小型的拆分策略监视范围的大小，并向拥有者索要一个拆分键。在这里，拥有者用它的键的一个样本的中位数作答。

```typescript
const MAX_RANGE_BYTES = 64 * 1024 * 1024;

interface RangeOwnerClient {
  sampleMedianKey(rangeId: string): Promise<string | undefined>;
}

export async function splitIfTooLarge(
  table: RangeTable,
  range: KeyRange,
  owners: RangeOwnerClient,
): Promise<boolean> {
  if (range.approxBytes < MAX_RANGE_BYTES) return false;
  const splitKey = await owners.sampleMedianKey(range.id);
  if (splitKey === undefined || splitKey === range.start) return false; // one huge key: cannot split
  table.split(range.id, splitKey);
  return true;
}

function orderKey(customerId: string, isoDate: string, orderId: string): string {
  return `customer#${customerId.padStart(8, "0")}#${isoDate}#${orderId}`;
}

// Usage: an order-history store.
const table = new RangeTable("history-a");
table.split("r0", orderKey("00004000", "", ""), "history-b");
table.split("r1", orderKey("00007000", "", ""), "history-c");

const key = orderKey("4512", "2026-11-28", "ord-99121");
console.log(table.rangeFor(key).owner); // "history-b"

const from = orderKey("4512", "2026-09-01", "");
const to = orderKey("4512", "2026-12-01", "");
console.log(table.rangesFor(from, to).map((r) => r.owner)); // ["history-b"]: one partition serves the scan

const fakeOwners: RangeOwnerClient = {
  sampleMedianKey: async () => orderKey("00005500", "", ""),
};
const hot = table.recordWrite(key, 70 * 1024 * 1024);
console.log(await splitIfTooLarge(table, hot, fakeOwners), table.all().length, table.version); // true 4 4
```

注意键是如何设计的：对客户 ID 进行零填充让字典序与数值顺序相一致，而把客户放在最前面让每一位客户的历史保持连续。键的设计是这个模式的一半。

## 何时使用

- 你的主要查询读取连续的键：每位客户的历史、一个实体之内的时间窗口、前缀查找、分页的有序列表。
- 你无法预先预测键的分布，并希望布局通过拆分自动地进行适应。
- 数据量在没有已知上限的情况下增长，所以分区必须通过拆分保持足够小，以便可以移动。
- 你希望相关的记录按键前缀放置在一起，使对它们的多行操作只接触一个分区。
- 你运行（或购买）一个带有用于范围元数据的可靠协调者的系统，例如一个把它的范围表存储在它自己的复制元范围之中的数据库。

## 何时不使用

- 访问几乎完全是通过确切的键进行的，而你从不扫描。使用[固定分区](../固定分区/)或[一致性哈希](../一致性哈希/)的哈希放置可以用更少的机制更均匀地分散负载。
- 你的键是单调递增的（时间戳、序列号），而你无法重新设计它们。每一次写入都会去往最后一个范围，而拆分只会把热点移动到一个新的最后范围。
- 你没有一个用于范围表的强一致存储。并发的、未经协调的拆分会破坏路由。
- 数据集可以轻松地放在一个主节点上。一个带有有序索引的单一节点完全不需要分区就能为你提供范围扫描。
- 你需要为一个以追加为主的事件流实现均匀的写入分布，而整个流上的顺序并不重要。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 范围扫描只接触与查询重叠的范围 | 有序的放置会集中负载：顺序的键会制造热点 |
| 布局通过拆分和合并适应数据 | 拆分、合并和移动需要一个协调者和谨慎的元数据更新 |
| 分区保持足够小，可以被迅速地移动和恢复 | 路由需要一张有序表和二分查找，而客户端必须处理陈旧的表 |
| 相关的记录按键前缀放置在一起 | 良好的性能在很大程度上依赖于键的设计 |
| 可以通过在已知边界上进行预拆分，在任何数据存在之前就开始拆分 | 除非你进行预拆分，否则在一张空表上的初始加载会打到一个单一的范围 |

核心矛盾在于局部性与均衡之间。让相邻的键保持在一起是让扫描变快的原因，而这也是让一个繁忙的邻域压垮一个节点的原因。哈希分区具有相反的特征。你主要通过键的设计（把一个高基数的、被均匀访问的部分放在最前面，把可排序的部分放在第二位）以及基于负载的拆分来解决这个矛盾，并且接受一个单一的、真正热门的键是根本无法被拆分的。

## 实现要点

- **比较字节，而不是区域设置字符串。** 真实的系统把键作为无符号字节数组进行排序。在 TypeScript 中，如果键可能包含非 ASCII 或二进制数据，就把键存储为 `Uint8Array` 并逐字节进行比较；永远不要把 `localeCompare` 用于路由。
- **为批量加载进行预拆分。** 如果你知道边界（客户 ID 桶、租户 ID），就在加载之前创建范围，使最初的几个小时不会猛烈冲击一个单一的节点。
- **既按大小也按负载进行拆分。** 一个小的范围仍然可能是最繁忙的。追踪每一个范围的每秒查询数，并在一个均衡负载而不是字节的键处拆分热门的范围。
- **避免单调的前导键。** 给按时间排序的键加上一个桶或实体 ID 作为前缀，或者接受为尾部准备一条专用的写入路径。Bigtable 和 HBase 的文档都警告过以时间戳开头的行键。
- **让拆分只涉及元数据。** 先就地拆分，然后再单独地移动其中一半。这让昂贵的部分（复制数据）与路由的变化解耦。
- **在路由上使用版本检查。** 拥有者必须拒绝位于它们当前范围之外的键，并返回更新的表版本，使客户端进行刷新。
- **用租约保护归属。** 系统常常给每一个范围一个租约持有者，使在任何时候都只有一个副本为它提供一致的读取；参见[租约](../租约/)。
- **测试边界。** 大多数缺陷都存在于范围的边缘：确切的拆分键、空的起始键，以及无界的末端。

## 已知应用

- Google Bigtable 按行键范围把每一张表划分为 tablet，并在 tablet 增长时拆分它们。
- 以 Bigtable 为蓝本的 Apache HBase 把表存储为带有起始和结束行键的 region，自动地拆分 region，并支持预拆分。
- CockroachDB 把它的有序键空间划分为 range，按大小和负载拆分它们，并通过元 range 找到它们。
- Google Spanner 把数据分片为键范围拆分，并为了负载均衡在服务器之间移动它们。
- MongoDB 支持范围分片，其中 chunk 覆盖分片键的连续范围，与哈希分片并存。
- YugabyteDB 和 TiDB（TiKV 的 region）也按键范围进行分区。

## 相关模式

- [固定分区](../固定分区/)：带有固定分区数量的基于哈希的替代方案；分布更好，没有高效的范围扫描。
- [一致性哈希](../一致性哈希/)：另一种基于哈希的放置方案，根据成员关系而不是一张范围表计算出来。
- [领导者与追随者](../领导者与追随者/)：每一个范围通常都是一个带有领导者的复制组。
- [复制日志](../复制日志/)：范围副本和范围元数据保持一致的方式。
- [租约](../租约/)：范围的租约持有者无需一轮共识就能提供读取。
- [心跳](../心跳/)：让协调者注意到故障的拥有者并重新分配它们的范围。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi，“Key-Range Partitions”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/key-range-partitions.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 6 章“Partitioning”。<https://dataintensive.net/>
- Fay Chang 等，“Bigtable: A Distributed Storage System for Structured Data”，OSDI 2006。<https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- James C. Corbett 等，“Spanner: Google's Globally-Distributed Database”，OSDI 2012。<https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Cockroach Labs，“Distribution Layer”，CockroachDB 文档。<https://www.cockroachlabs.com/docs/stable/architecture/distribution-layer>
- Wikipedia，“Partition (database)”。<https://en.wikipedia.org/wiki/Partition_(database)>
